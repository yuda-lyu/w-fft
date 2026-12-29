import _fft2d from './_fft2d.mjs'
import { chkMat, getOpt, optType } from './_chkParam.mjs'


/**
 * FFT2D
 *
 * 輸入參數皆於入口先檢測(dft與pow2兩路徑一致)，無效時同步throw Error，訊息不帶輸入值(opt除外：opt與其鍵無效時視為未給，取預設，不throw)。
 *
 * @param {Array} mat 輸入二維實數矩陣，種類為二維資料陣列(元素為有效數字)：須為非空之矩形陣列(各列皆為陣列且長度等於第0列，第0列不可為空，不補0亦不截斷)，各元素須為有限數字或數字字串(如'2'、' 2 '、'1.2e-5')，數字字串轉換為數字後才運算；非數字字串(含'-'、'NP'、'')、null、undefined、布林、NaN、Infinity、'0x10'、下溢字串'1e-400'等皆無效，不視為0或1；任一元素無效即throw Error，訊息帶兩層索引(如`invalid mat[1][2]: must be a valid number`)；非陣列(含類陣列物件、TypedArray)、空陣列與非矩形亦throw Error
 * @param {Object} [opt={}] 選項物件，種類為一般物件(只讀其自有屬性)，undefined、null或其他非一般物件(如陣列、函數、Date)皆視為未給，各鍵全部取預設，不throw Error
 * @param {String} [opt.type='dft'] 輸入計算方式字串，種類為列舉字串('dft'或'pow2')，undefined、null或給了而不在列舉內(含讀取拋錯)皆取預設'dft'，不throw Error(opt.debug為true時輸出警告)。'dft'為對任意m×n點做真實m×n點DFT(不補零；先逐列再逐行轉換，各軸2冪次長度以ml-fft之radix-2 FFT計算，其餘長度以Bluestein(Chirp-Z)化為2冪次摺積後用ml-fft計算)，數據品質最佳但非2冪次時較'pow2'慢；'pow2'為兩軸各自先補零至2冪次(最少4點)再使用ml-fft之radix-2 FFT，速度極快適合前端即時繪圖，但輸出尺寸為補零後之2冪次，且非2冪次輸入時頻率bin為DTFT插值而非真實m×n點DFT，預設'dft'
 * @param {Boolean} [opt.debug=false] 輸入是否輸出警告布林值，須恰為true才生效；opt.type給了而無效因而改用預設時輸出警告(固定詞彙，不含輸入值)；同一函數之同一鍵於同一行程只警告一次，其後即使無效之原因不同或改用其他funLog亦不再輸出；預設false
 * @param {Function} [opt.funLog=null] 輸入警告輸出函數，格式為(msg, { fn, reason, key })=>{}，未給或非函數則用console.warn，預設null
 * @return {Array} 回傳二維[re,im]複數矩陣；輸入為1×1(值為x)時，'dft'為真實1×1點DFT，回傳[[[x,0]]]，'pow2'為補零至4×4，回傳4×4矩陣且各元素皆為[x,0]
 * @example
 *
 * let mat
 * let res
 *
 * mat = [[1, 2, 3], [4, 5, 6]]
 * res = wf.fft2d(mat)
 * console.log(res)
 * // => [
 * //   [ [ 21, 6.661338147750939e-16 ], [ -2.9999999999999973, 1.7320508075688767 ], [ -3.000000000000002, -1.7320508075688725 ] ],
 * //   [ [ -9, 0 ], [ -1.9984014443252818e-15, 0 ], [ 1.7763568394002505e-15, -2.886579864025407e-15 ] ]
 * // ]
 *
 * //type='pow2'時兩軸各自補零至2冪次(2×3補至4×4), 輸出尺寸與'dft'不同
 * res = wf.fft2d(mat, { type: 'pow2' })
 * console.log(res)
 * // => [
 * //   [ [ 21, 0 ], [ -4, -7 ], [ 7, 0 ], [ -4, 7 ] ],
 * //   [ [ 6, -15 ], [ -7, 0 ], [ 2, -5 ], [ 3, 4 ] ],
 * //   [ [ -9, 0 ], [ 0, 3 ], [ -3, 0 ], [ 0, -3 ] ],
 * //   [ [ 6, 15 ], [ 3, -4 ], [ 2, 5 ], [ -7, 0 ] ]
 * // ]
 *
 * //輸入為1×1時, 'dft'為真實1×1點DFT, X[0][0]=x[0][0]
 * res = wf.fft2d([[5]])
 * console.log(res)
 * // => [ [ [ 5, 0 ] ] ]
 *
 */
let fft2d = (mat, opt = {}) => {

    //check mat, 元素為有效數字, 轉換後才使用
    let vs = chkMat(mat, 'mat')

    //check opt, 取得讀取器(opt非一般物件時各鍵視為未給, 全部取預設)
    let rd = getOpt('fft2d', opt)

    //type
    let type = optType(rd)

    return _fft2d(vs, 'norm', type)
}


export default fft2d
