//參考解: 直接依定義之O(n²) DFT, 供驗證'dft'核心用, 不經任何FFT函式庫
//旋轉因子角度以整數取餘化簡(大k無角度誤差), 加總用Neumaier補償加總


//twiddles, 長度n之旋轉因子表, tr[r]+i*ti[r]=exp(sign*i*2πr/n), r取(-n/2,n/2]以縮小角度
function twiddles(n, sign) {
    let tr = new Float64Array(n)
    let ti = new Float64Array(n)
    for (let r = 0; r < n; r++) {
        let s = r > n / 2 ? r - n : r
        let a = 2 * Math.PI * s / n
        tr[r] = Math.cos(a)
        ti[r] = sign * Math.sin(a)
    }
    return [tr, ti]
}


//sumComp, Neumaier補償加總
function mkSum() {
    let s = 0
    let c = 0
    return {
        add(a) {
            let t = s + a
            c += Math.abs(s) >= Math.abs(a) ? (s - t) + a : (a - t) + s
            s = t
        },
        get() {
            return s + c
        },
    }
}


//refDft, 一維: X[k]=Σ x[j]*exp(sign*i*2πjk/n), sign=-1為正轉換; re, im為長度n之實虛部陣列, 回傳[re,im]
function refDft(re, im, sign = -1) {
    let n = re.length
    let [tr, ti] = twiddles(n, sign)
    let outRe = new Array(n)
    let outIm = new Array(n)
    for (let k = 0; k < n; k++) {
        let sr = mkSum()
        let si = mkSum()
        for (let j = 0; j < n; j++) {
            let t = (j * k) % n
            sr.add(re[j] * tr[t])
            sr.add(-im[j] * ti[t])
            si.add(re[j] * ti[t])
            si.add(im[j] * tr[t])
        }
        outRe[k] = sr.get()
        outIm[k] = si.get()
    }
    return [outRe, outIm]
}


//refDft2, 二維: X[p][q]=Σ x[i][j]*exp(sign*i*2π(ip/m+jq/n)); 角度合併為(i*p*n+j*q*m)對m*n取餘
//re, im為m×n之實虛部矩陣, 回傳[re,im]
function refDft2(re, im, sign = -1) {
    let m = re.length
    let n = re[0].length
    let mn = m * n
    let [tr, ti] = twiddles(mn, sign)
    let outRe = []
    let outIm = []
    for (let p = 0; p < m; p++) {
        let rowRe = new Array(n)
        let rowIm = new Array(n)
        for (let q = 0; q < n; q++) {
            let sr = mkSum()
            let si = mkSum()
            for (let i = 0; i < m; i++) {
                let ri = re[i]
                let ii = im[i]
                let base = (i * p * n) % mn
                for (let j = 0; j < n; j++) {
                    let t = (base + j * q * m) % mn
                    sr.add(ri[j] * tr[t])
                    sr.add(-ii[j] * ti[t])
                    si.add(ri[j] * ti[t])
                    si.add(ii[j] * tr[t])
                }
            }
            rowRe[q] = sr.get()
            rowIm[q] = si.get()
        }
        outRe.push(rowRe)
        outIm.push(rowIm)
    }
    return [outRe, outIm]
}


//refImpulse, 脈衝(位置p, 值v)之解析解: X[k]=v*exp(-i*2πpk/n)
function refImpulse(n, p, v = 1) {
    let [tr, ti] = twiddles(n, -1)
    let outRe = new Array(n)
    let outIm = new Array(n)
    for (let k = 0; k < n; k++) {
        let t = (p * k) % n
        outRe[k] = v * tr[t]
        outIm[k] = v * ti[t]
    }
    return [outRe, outIm]
}


export { refDft, refDft2, refImpulse }
