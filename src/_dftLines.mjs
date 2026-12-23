import ml from 'ml-fft'
import get2n from './get2n.mjs'


//https://github.com/mljs/fft
let FFT = ml.FFT


//一維複數DFT, 'dft'路徑之共用核心: X[k]=Σ x[j]*exp(-i*2πjk/n), n為任意長度, 不補零
//res, ims為多條同長度n之線(實部、虛部各一數值陣列), 原地轉換; 各線共用同一組旋轉因子
//長度2冪次者以ml-fft之radix-2 FFT計算, 其中1、2自行處理(ml-fft之n=2旋轉因子表有誤); 其餘長度以Bluestein(Chirp-Z)化為2冪次之摺積
//ml-fft之FFT.init(n)為模組層全域狀態, 故每一趟(本函數之每次呼叫)皆重新設定, 不假定前一次之值
function _dftLines(res, ims) {

    //n, 各線長度相同
    let n = res[0].length

    if (n <= 2) {
        if (n === 2) {
            for (let s = 0; s < res.length; s++) {
                let re = res[s]
                let im = ims[s]
                let a = re[0]
                let b = re[1]
                re[0] = a + b
                re[1] = a - b
                let c = im[0]
                let d = im[1]
                im[0] = c + d
                im[1] = c - d
            }
        }
        return
    }

    if ((n & (n - 1)) === 0) {
        FFT.init(n)
        for (let s = 0; s < res.length; s++) {
            FFT.fft(res[s], ims[s])
        }
        return
    }

    bluestein(res, ims, n)

}


//Bluestein: jk=(j²+k²-(k-j)²)/2, 故X[k]=w[k]*Σ(x[j]w[j])*conj(w[k-j]), w[j]=exp(-iπj²/n), 右側為x*w與conj(w)之摺積
function bluestein(res, ims, n) {

    //m, 摺積長度, 須>=2n-1且為2冪次
    let m = get2n(2 * n - 1)

    //chirp w[j], 角度以j² mod 2n之整數化簡後再取三角函數(大j之j²直接乘π會累積角度誤差), 並平移至(-π,π]
    let cr = new Float64Array(n)
    let ci = new Float64Array(n)
    for (let j = 0; j < n; j++) {
        let r = (j * j) % (2 * n)
        if (r > n) {
            r -= 2 * n
        }
        let a = Math.PI * r / n
        cr[j] = Math.cos(a)
        ci[j] = -Math.sin(a)
    }

    FFT.init(m)

    //卷積核conj(w), 依循環摺積擺放(負索引放在尾端), 轉頻域後除以m, 使回轉用不除以點數之反轉換, 中間值不超出輸出量級
    let br = new Float64Array(m)
    let bi = new Float64Array(m)
    br[0] = cr[0]
    bi[0] = -ci[0]
    for (let j = 1; j < n; j++) {
        br[j] = cr[j]
        bi[j] = -ci[j]
        br[m - j] = cr[j]
        bi[m - j] = -ci[j]
    }
    FFT.fft(br, bi)
    for (let k = 0; k < m; k++) {
        br[k] /= m
        bi[k] /= m
    }

    //ar, ai, 各線共用之工作陣列
    let ar = new Float64Array(m)
    let ai = new Float64Array(m)
    for (let s = 0; s < res.length; s++) {
        let re = res[s]
        let im = ims[s]

        //x[j]*w[j], 其後補0至m點
        ar.fill(0)
        ai.fill(0)
        for (let j = 0; j < n; j++) {
            ar[j] = re[j] * cr[j] - im[j] * ci[j]
            ai[j] = re[j] * ci[j] + im[j] * cr[j]
        }

        //摺積: 轉頻域, 逐點乘卷積核, 轉回
        FFT.fft(ar, ai)
        for (let k = 0; k < m; k++) {
            let p = ar[k] * br[k] - ai[k] * bi[k]
            ai[k] = ar[k] * bi[k] + ai[k] * br[k]
            ar[k] = p
        }
        FFT.bt(ar, ai)

        //乘w[k]得X[k]
        for (let k = 0; k < n; k++) {
            re[k] = ar[k] * cr[k] - ai[k] * ci[k]
            im[k] = ar[k] * ci[k] + ai[k] * cr[k]
        }

    }

}


export default _dftLines
