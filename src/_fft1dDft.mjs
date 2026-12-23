import _dftLines from './_dftLines.mjs'


//直接對任意n點做真實n點DFT(對齊MATLAB fft), 不補零至2冪次; 轉換核心見_dftLines.mjs
//arr須已由入口檢測並轉換(實數為number陣列, inv為[re,im]之number對陣列)
function _fft1dDft(arr, mode = 'norm') {

    //n
    let n = arr.length

    //re, im
    let re = new Array(n)
    let im = new Array(n)
    if (mode === 'norm') {
        for (let i = 0; i < n; i++) {
            re[i] = arr[i]
            im[i] = 0
        }
    }
    else {
        //反轉換: x=conj(DFT(conj(X)))/n, 只取實部故外層共軛不影響
        for (let i = 0; i < n; i++) {
            re[i] = arr[i][0]
            im[i] = -arr[i][1]
        }
    }

    _dftLines([re], [im])

    //res
    let res = []
    if (mode === 'norm') {
        for (let i = 0; i < n; i++) {
            res.push([re[i], im[i]])
        }
    }
    else {
        //ifft已正規化(除以n), round-trip可還原原訊號; 只取實部
        for (let i = 0; i < n; i++) {
            res.push(re[i] / n)
        }
    }

    return res
}


export default _fft1dDft
