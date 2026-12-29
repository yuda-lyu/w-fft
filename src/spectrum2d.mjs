import get from 'lodash-es/get.js'
import size from 'lodash-es/size.js'
import _fft2d from './_fft2d.mjs'
import _norm2 from './_norm2.mjs'
import { chkMat, chkMinShape, chkNum, chkDf, getOpt, optType, optUseOneTurn } from './_chkParam.mjs'


/**
 * 振幅頻譜2D
 *
 * 輸入參數皆於入口先檢測(dft與pow2兩路徑一致)，依參數順序由左至右，無效時同步throw Error，訊息不帶輸入值(opt除外：opt與其鍵無效時視為未給，取預設，不throw)。
 *
 * @param {Array} mat 輸入二維實數矩陣，種類為二維資料陣列(元素為有效數字)：須為非空之矩形陣列(各列皆為陣列且長度等於第0列，第0列不可為空，不補0亦不截斷)，各元素須為有限數字或數字字串(如'2'、' 2 '、'1.2e-5')，數字字串轉換為數字後才運算；非數字字串(含'-'、'NP'、'')、null、undefined、布林、NaN、Infinity、'0x10'、下溢字串'1e-400'等皆無效，不視為0或1；任一元素無效即throw Error，訊息帶兩層索引(如`invalid mat[1][2]: must be a valid number`)；非陣列(含類陣列物件、TypedArray)、空陣列與非矩形亦throw Error。列數與行數(各軸)皆須至少4點(以dft計，輸出為正頻半象限floor(m/2)×floor(n/2)點，任一軸不足4點則該軸之頻率恆為0、無該軸之頻率資訊，長度1則為空)，不足throw Error，列數不足為`invalid mat: must be an array with at least 4 rows`，行數(mat[0]之長度)不足為`invalid mat[0]: must be an array with at least 4 columns`，兩者皆不足時先報列；dft與pow2一致，以輸入長度判定而非補零後點數；此檢查於元素檢測之後、dt之前
 * @param {Number} dt 時間間隔，單位s，種類為有效數字(正數)：有限數字或數字字串(轉換後才使用)且須大於0，未給、非數字、0、負數、Infinity、'0x10'、下溢字串'1e-400'等throw Error(`invalid dt: must be a positive number`)。dt過大或過小而算不出頻率軸者視為無效，throw相同之Error：各軸之頻率間隔df(為1/((len-1)*dt)或1/(len*dt)，見opt.useOneTurn)與df*(len-1)皆須為有限正數，len為該軸點數('pow2'以補零後計)，兩軸各自判定，即dt約須介於5.6e-309與1.8e308/len之間；此檢查須用到點數與opt，故於其餘參數與opt讀取之後
 * @param {Object} [opt={}] 選項物件，種類為一般物件(只讀其自有屬性)，undefined、null或其他非一般物件(如陣列、函數、Date)皆視為未給，各鍵全部取預設，不throw Error
 * @param {Boolean} [opt.useOneTurn=true] true=各軸視為一個完整週期(頭尾重複)，週期(len-1)*dt；false=標準DFT，週期len*dt。種類為布林(只收true或false)，undefined、null或給了而非布林(如'n'、'false'、0、1，含讀取拋錯)皆取預設true，不throw Error(opt.debug為true時輸出警告)，不以真值判定
 * @param {String} [opt.type='dft'] 輸入計算方式字串，種類為列舉字串('dft'或'pow2')，undefined、null或給了而不在列舉內(含讀取拋錯)皆取預設'dft'，不throw Error(opt.debug為true時輸出警告)。'dft'為對任意m×n點做真實m×n點DFT(不補零；先逐列再逐行轉換，各軸2冪次長度以ml-fft之radix-2 FFT計算，其餘長度以Bluestein(Chirp-Z)化為2冪次摺積後用ml-fft計算)，數據品質最佳但非2冪次時較'pow2'慢；'pow2'為兩軸各自先補零至2冪次(最少4點)再使用ml-fft之radix-2 FFT，速度極快適合前端即時繪圖，但頻譜尺寸與各軸頻率解析度df係以補零後之2冪次點數計算，預設'dft'
 * @param {Boolean} [opt.debug=false] 輸入是否輸出警告布林值，須恰為true才生效；opt.type或opt.useOneTurn給了而無效因而改用預設時輸出警告(固定詞彙，不含輸入值)；同一函數之同一鍵於同一行程只警告一次，其後即使無效之原因不同或改用其他funLog亦不再輸出；預設false
 * @param {Function} [opt.funLog=null] 輸入警告輸出函數，格式為(msg, { fn, reason, key })=>{}，未給或非函數則用console.warn，預設null
 * @return {Array} 回傳二維[{freqRow,freqCol,real,imag,ampl},...]頻譜矩陣(僅正頻半象限)
 * @example
 *
 * let mat
 * let res
 *
 * mat = [[0,1,2,3],[1,2,3,4],[2,3,4,5],[3,4,5,6]]
 * res = wf.spectrum2d(mat, 0.5)
 * console.log(res)
 * // => [
 * //   [
 * //     { freqRow: 0, freqCol: 0, real: 48, imag: 0, ampl: 48 },
 * //     { freqRow: 0, freqCol: 0.6666666666666666, real: -8, imag: 8, ampl: 11.313708498984761 }
 * //   ],
 * //   [
 * //     { freqRow: 0.6666666666666666, freqCol: 0, real: -8, imag: 8, ampl: 11.313708498984761 },
 * //     { freqRow: 0.6666666666666666, freqCol: 0.6666666666666666, real: 0, imag: 0, ampl: 0 }
 * //   ]
 * // ]
 *
 */
function spectrum2d(mat, dt, opt = {}) {

    //check mat, 元素為有效數字, 轉換後才使用
    let vs = chkMat(mat, 'mat')

    //check 各軸長度, 列數與行數皆至少4點(輸出floor(m/2)×floor(n/2)點, 各軸需含非直流點才有該軸頻率), 不足throw, 先列後行
    chkMinShape(vs, 'mat', 4, 4)

    //check dt, 有效數字(正數), 轉換後才使用
    dt = chkNum(dt, 'dt', 'positive')

    //check opt, 取得讀取器(opt非一般物件時各鍵視為未給, 全部取預設)
    let rd = getOpt('spectrum2d', opt)

    //useOneTurn: true(預設)=各軸視為一個完整週期(頭尾重複), 週期(len-1)*dt; false=標準DFT, 週期len*dt
    let useOneTurn = optUseOneTurn(rd)

    //type: 'dft'(預設)=真實m×n點DFT(不補零); 'pow2'=兩軸補零至2冪次後用ml-fft, 速度極快
    let type = optType(rd)

    //check dt與各軸點數, 兩軸之df各自以該軸點數計算且須可計算(過大或過小之dt視為無效), 不符throw
    let dfRow = chkDf(dt, vs.length, useOneTurn, type)
    let dfCol = chkDf(dt, vs[0].length, useOneTurn, type)

    //fft2d, vs已檢測並轉換, 回傳m×n之[re,im]
    let rm = _fft2d(vs, 'norm', type)

    //m, n (列數, 行數)
    let m = size(rm)
    let n = size(get(rm, 0, []))

    //取正頻半象限 floor(m/2) × floor(n/2)(與1D取floor(n/2)一致)
    let mHalf = Math.floor(m / 2)
    let nHalf = Math.floor(n / 2)

    //rs, 每格{freqRow, freqCol, real, imag, ampl}
    let rs = []
    for (let i = 0; i < mHalf; i++) {
        let row = []
        for (let j = 0; j < nHalf; j++) {
            let real = rm[i][j][0]
            let imag = rm[i][j][1]
            let ampl = _norm2(real, imag)
            row.push({
                freqRow: i * dfRow,
                freqCol: j * dfCol,
                real,
                imag,
                ampl,
            })
        }
        rs.push(row)
    }

    return rs
}


export default spectrum2d
