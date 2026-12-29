import _fft1d from './_fft1d.mjs'
import { chkArrCplx, getOpt, optType } from './_chkParam.mjs'


/**
 * iFFT1D
 *
 * 輸入參數皆於入口先檢測(dft與pow2兩路徑一致)，無效時同步throw Error，訊息不帶輸入值(opt除外：opt與其鍵無效時視為未給，取預設，不throw)。
 *
 * @param {Array} arr 輸入數據陣列，種類為資料陣列(元素為[re,im]複數對)：陣列須非空，各元素須為長度2之陣列[re,im]，re與im須為有限數字或數字字串(如'2'、' 2 '、'1.2e-5')，數字字串轉換為數字後才運算，缺項不補0；非數字字串(含'-'、'NP'、'')、null、undefined、布林、NaN、Infinity、'0x10'、下溢字串'1e-400'等皆無效，不視為0或1；任一元素無效即throw Error，訊息帶索引(如`invalid arr[3]: must be an array of 2 elements`、`invalid arr[3][1]: must be a valid number`)；非陣列(含類陣列物件、TypedArray)與空陣列亦throw Error
 * @param {Object} [opt={}] 選項物件，種類為一般物件(只讀其自有屬性)，undefined、null或其他非一般物件(如陣列、函數、Date)皆視為未給，各鍵全部取預設，不throw Error
 * @param {String} [opt.type='dft'] 輸入計算方式字串，種類為列舉字串('dft'或'pow2')，undefined、null或給了而不在列舉內(含讀取拋錯)皆取預設'dft'，不throw Error(opt.debug為true時輸出警告)。'dft'為對任意n點做真實n點iDFT(不補零；2冪次長度以ml-fft之radix-2 FFT計算，其餘長度以Bluestein(Chirp-Z)化為2冪次摺積後用ml-fft計算)，數據品質最佳但非2冪次時較'pow2'慢；'pow2'為先補零至2冪次(最少4點)再使用ml-fft之radix-2 iFFT，速度極快適合前端即時繪圖，但輸出點數為補零後之2冪次，預設'dft'
 * @param {Boolean} [opt.debug=false] 輸入是否輸出警告布林值，須恰為true才生效；opt.type給了而無效因而改用預設時輸出警告(固定詞彙，不含輸入值)；同一函數之同一鍵於同一行程只警告一次，其後即使無效之原因不同或改用其他funLog亦不再輸出；預設false
 * @param {Function} [opt.funLog=null] 輸入警告輸出函數，格式為(msg, { fn, reason, key })=>{}，未給或非函數則用console.warn，預設null
 * @return {Array} 回傳轉換後之實數陣列，元素為數字而非[re,im]：只回反轉換之實部，虛部捨去；輸入之頻譜不具共軛對稱(原訊號非實數)時，捨去之虛部不為0且無法由回傳值得知
 * @example
 *
 * let arr
 * let res
 *
 * arr = [
 *     [120, 0],
 *     [-8, 40.21871593700678],
 *     [-8, 19.31370849898476],
 *     [-7.999999999999999, 11.972846101323913],
 *     [-8, 8],
 *     [-8, 5.345429103354391],
 *     [-8, 3.313708498984761],
 *     [-7.999999999999999, 1.5912989390372623],
 *     [-8, 0],
 *     [-7.999999999999999, -1.5912989390372623],
 *     [-8, -3.313708498984761],
 *     [-8, -5.345429103354391],
 *     [-8, -8],
 *     [-7.999999999999999, -11.972846101323913],
 *     [-8, -19.31370849898476],
 *     [-8, -40.21871593700678]
 * ]
 * res = wf.ifft1d(arr)
 * console.log(res)
 * // => [
 * //    0,                      1,
 * //    2, 3.0000000000000018,
 * //    4,  5.000000000000002,
 * //    6,                  7,
 * //    8,                  9,
 * //   10, 10.999999999999998,
 * //   12, 12.999999999999998,
 * //   14,                 15
 * // ]
 *
 * res = wf.ifft1d(arr, { type: 'pow2' })
 * console.log(res)
 * // => [
 * //    0,                  1,
 * //    2, 3.0000000000000018,
 * //    4,  5.000000000000002,
 * //    6,                  7,
 * //    8,                  9,
 * //   10, 10.999999999999998,
 * //   12, 12.999999999999998,
 * //   14,                 15
 * // ]
 *
 */
let ifft1d = (arr, opt = {}) => {

    //check arr, 元素為[re,im]之有效數字對, 轉換後才使用
    let vs = chkArrCplx(arr, 'arr')

    //check opt, 取得讀取器(opt非一般物件時各鍵視為未給, 全部取預設)
    let rd = getOpt('ifft1d', opt)

    //type
    let type = optType(rd)

    return _fft1d(vs, 'inv', type)
}


export default ifft1d
