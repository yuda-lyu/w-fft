import _dftLines from './_dftLines.mjs'


//對任意m×n矩陣做真實2D DFT(對齊MATLAB fft2), 不補零至2冪次: 先對各列做n點, 再對各行做m點; 轉換核心見_dftLines.mjs
//mat須已由入口檢測並轉換(實數為number矩陣, inv為[re,im]之number對矩陣, 皆非空矩形)
function _fft2dDft(mat, mode = 'norm') {

    //m, n (列數, 行數)
    let m = mat.length
    let n = mat[0].length

    //re, im, 各為m列n行
    let re = []
    let im = []
    for (let i = 0; i < m; i++) {
        let rowRe = new Array(n)
        let rowIm = new Array(n)
        for (let j = 0; j < n; j++) {
            if (mode === 'norm') {
                rowRe[j] = mat[i][j] //實數輸入矩陣(虛部視為0)
                rowIm[j] = 0
            }
            else {
                rowRe[j] = mat[i][j][0] //反轉換: 對conj(X)做正轉換, 只取實部故外層共軛不影響
                rowIm[j] = -mat[i][j][1]
            }
        }
        re.push(rowRe)
        im.push(rowIm)
    }

    //列方向, 各列共用n點之旋轉因子
    _dftLines(re, im)

    //行方向, 轉置後各行共用m點之旋轉因子
    let cre = []
    let cim = []
    for (let j = 0; j < n; j++) {
        let colRe = new Array(m)
        let colIm = new Array(m)
        for (let i = 0; i < m; i++) {
            colRe[i] = re[i][j]
            colIm[i] = im[i][j]
        }
        cre.push(colRe)
        cim.push(colIm)
    }
    _dftLines(cre, cim)

    //res
    let res = []
    for (let i = 0; i < m; i++) {
        let row = []
        for (let j = 0; j < n; j++) {
            if (mode === 'norm') {
                row.push([cre[j][i], cim[j][i]])
            }
            else {
                //ifft已正規化(除以m*n), round-trip可還原原矩陣; 只取實部
                row.push(cre[j][i] / (m * n))
            }
        }
        res.push(row)
    }

    return res
}


export default _fft2dDft
