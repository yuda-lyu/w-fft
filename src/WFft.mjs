import fft1d from './fft1d.mjs'
import ifft1d from './ifft1d.mjs'
import fft2d from './fft2d.mjs'
import ifft2d from './ifft2d.mjs'
import spectrum1d from './spectrum1d.mjs'
import spectrum2d from './spectrum2d.mjs'
import filter1d from './filter1d.mjs'
import filter2d from './filter2d.mjs'


/**
 * FFT與iFFT
 *
 * 各函數皆可傳入opt.type指定計算方式:
 * 'dft'(預設)為使用mathjs對任意n點做真實n點DFT(2冪次走Cooley-Tukey、其餘走Chirp-Z)，數據品質最佳但非2冪次時較慢；
 * 'pow2'為先補零至2冪次(最少4點)再使用ml-fft之radix-2 FFT，速度極快適合前端即時繪圖，但輸出點數為補零後之2冪次，且非2冪次輸入時頻率bin為DTFT插值而非真實n點DFT。
 *
 * 輸入參數檢測：各函數之必要參數(數據、dt、hzStart、hzEnd)皆於入口先檢測(dft與pow2兩路徑一致)，無效時同步throw Error，訊息格式為`invalid <名稱>: must be <種類描述>`且不帶輸入值。
 * 數據陣列(含二維矩陣)之元素種類為有效數字：有限數字或數字字串(轉換為數字後才運算)，非數字(含'-'、'NP'、''、null、布林、NaN、Infinity、下溢字串'1e-400')一律無效，不視為0；
 * dt、hzStart、hzEnd為有效數字(dt須為正數，頻率須為非負數)。
 * opt為選填：opt須為一般物件(只讀其自有屬性)，opt.useOneTurn為布林(只收true或false)，opt.type為列舉字串('dft'或'pow2')；
 * opt未給(undefined或null)、給了而非一般物件、或其鍵給了而無效(含讀取拋錯)時，視為未給而取預設，不throw Error；opt.debug為true時另輸出不含輸入值之警告。詳見各函數說明。
 *
 * 最小輸入長度：輸入長度不足以產生有意義之頻譜或濾波結果時，入口即throw Error(`invalid arr: must be an array with at least N elements`；二維為`invalid mat: must be an array with at least N rows`或`invalid mat[0]: must be an array with at least N columns`)，dft與pow2一致，以輸入長度判定而非補零後點數。
 * spectrum1d至少4點、spectrum2d列數與行數各至少4點(須含非直流頻率點)；filter1d至少2點、filter2d列數與行數各至少2點(須含非直流bin)；fft1d、ifft1d、fft2d、ifft2d長度1為正確之1點DFT，不拒絕。
 *
 * @returns {Array} 回傳數據陣列
 * @example
 *
 * let arr
 * let res
 *
 * arr = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
 * res = wf.fft1d(arr)
 * console.log(res)
 * // => [
 * //   [ 120, 0 ],
 * //   [ -8, 40.21871593700678 ],
 * //   [ -8, 19.31370849898476 ],
 * //   [ -8.000000000000002, 11.972846101323912 ],
 * //   [ -8, 8 ],
 * //   [ -7.999999999999999, 5.345429103354391 ],
 * //   [ -8, 3.3137084989847594 ],
 * //   [ -8.000000000000002, 1.5912989390372623 ],
 * //   [ -8, 0 ],
 * //   [ -8, -1.5912989390372623 ],
 * //   [ -7.999999999999999, -3.3137084989847594 ],
 * //   [ -7.999999999999998, -5.345429103354393 ],
 * //   [ -7.999999999999999, -8 ],
 * //   [ -7.999999999999999, -11.97284610132391 ],
 * //   [ -7.999999999999997, -19.31370849898476 ],
 * //   [ -7.999999999999993, -40.21871593700678 ]
 * // ]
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
 * //    2.0000000000000004, 3.0000000000000013,
 * //    4,                  5.000000000000002,
 * //    6,                  7.000000000000001,
 * //    8,                  9,
 * //   10,                 10.999999999999998,
 * //   12,                 12.999999999999998,
 * //   14,                 15
 * // ]
 *
 */
let WFft = {

    fft1d,
    ifft1d,

    fft2d,
    ifft2d,

    spectrum1d,
    spectrum2d,

    filter1d,
    filter2d,

}


export default WFft
