//輸入參數之檢測(本套件內之小型輔助函數, 集中於本檔; 規格為跨套件之[輸入參數之檢測機制])
//種類: N2有效數字(含正數與非負數範圍子型), B1布林, S3列舉字串, A1資料陣列(元素為N2或[re,im]之N2對), O1一般物件(opt)
//種類之判定一律用wsemi之共用檢測函數(單一擁有者): 純量之N2用chkValue, 資料陣列元素之N2用isenum, B1用isbol, opt用getOptReader(S3列舉以rd.enum)
//訊息格式: `invalid <名稱>: must be <種類描述>`, 英文固定詞彙, 不帶輸入值; 資料與純量檢測失敗一律同步throw Error, opt依K3(給了而無效視為未給, 取預設, 不拋錯), 見sgud/rule/rulebook.md R-PARAM-01
import isenum from 'wsemi/src/isenum.mjs'
import isbol from 'wsemi/src/isbol.mjs'
import chkValue from 'wsemi/src/chkValue.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import get2n from './get2n.mjs'


//純量N2之範圍子型對應chkValue之範圍設定: 正數(大於0)與非負數(大於等於0), 訊息之種類描述由chkValue組成; 凍結之常數, 不於每次檢測配置物件
let specPositive = Object.freeze({ gt: 0 })
let specNonneg = Object.freeze({ min: 0 })


//資料陣列元素之N2判定與轉換, 回傳{ ok, v }(v為轉換後之數值)
//有效輸入(依wsemi isenum): 有限number, 數字字串(去頭尾空白後為十進位寫法,轉換後為有限數且未下溢); 其餘(含null,undefined,布林,NaN,Infinity,BigInt,物件,陣列,包裝物件,標記字串'-','NP','','1e-400')皆無效
//不拋錯, 不呼叫輸入值之方法; 判為有效後取值(檢測之值即使用之值, K4)
function parseN2(v) {
    if (isenum(v)) {
        return { ok: true, v: Number(v) }
    }
    return { ok: false, v: 0 }
}


//純量之N2檢測, range為undefined(有效數字),'positive'(正數)或'nonneg'(非負數), 回傳轉換後之數值; 有效值之定義與資料陣列元素相同
function chkNum(v, name, range) {
    let spec
    if (range === 'positive') {
        spec = specPositive
    }
    else if (range === 'nonneg') {
        spec = specNonneg
    }
    let r = chkValue(v, 'N2', name, spec)
    if (!r.ok) {
        throw new Error(r.msg)
    }
    return r.v
}


//資料陣列之單一元素, 須為N2
function chkElem(v, name) {
    let r = parseN2(v)
    if (!r.ok) {
        throw new Error(`invalid ${name}: must be a valid number`)
    }
    return r.v
}


//資料陣列之複數元素, 須為長度2之陣列[re,im], 且兩者皆為N2(不補0)
function chkPair(v, name) {
    if (!Array.isArray(v) || v.length !== 2) {
        throw new Error(`invalid ${name}: must be an array of 2 elements`)
    }
    return [chkElem(v[0], `${name}[0]`), chkElem(v[1], `${name}[1]`)]
}


//1D資料陣列(A1), 元素為N2; 空陣列與非陣列(含類陣列物件,TypedArray)無效; 任一元素無效即throw, 訊息帶索引; 回傳轉換後之新陣列
function chkArr(arr, name) {
    if (!Array.isArray(arr) || arr.length === 0) {
        throw new Error(`invalid ${name}: must be a non-empty array`)
    }
    let rs = new Array(arr.length)
    for (let i = 0; i < arr.length; i++) {
        rs[i] = chkElem(arr[i], `${name}[${i}]`)
    }
    return rs
}


//1D複數資料陣列(A1), 元素為[re,im]; 規則同chkArr, 訊息帶索引(如arr[3]或arr[3][1])
function chkArrCplx(arr, name) {
    if (!Array.isArray(arr) || arr.length === 0) {
        throw new Error(`invalid ${name}: must be a non-empty array`)
    }
    let rs = new Array(arr.length)
    for (let i = 0; i < arr.length; i++) {
        rs[i] = chkPair(arr[i], `${name}[${i}]`)
    }
    return rs
}


//2D矩陣(A1之A1), fn為單一元素之檢測; 須為矩形(各列為陣列且長度皆等於第0列, 不補0亦不截斷), 第0列不可為空; 訊息帶兩層索引
function chkMatBy(mat, name, fn) {
    if (!Array.isArray(mat) || mat.length === 0) {
        throw new Error(`invalid ${name}: must be a non-empty array`)
    }
    let m = mat.length
    let n = 0
    let rs = new Array(m)
    for (let i = 0; i < m; i++) {
        let row = mat[i]
        if (i === 0) {
            if (!Array.isArray(row) || row.length === 0) {
                throw new Error(`invalid ${name}[0]: must be a non-empty array`)
            }
            n = row.length
        }
        else if (!Array.isArray(row) || row.length !== n) {
            throw new Error(`invalid ${name}[${i}]: must be an array with the same length as ${name}[0]`)
        }
        let r = new Array(n)
        for (let j = 0; j < n; j++) {
            r[j] = fn(row[j], `${name}[${i}][${j}]`)
        }
        rs[i] = r
    }
    return rs
}


//2D實數矩陣, 元素為N2
function chkMat(mat, name) {
    return chkMatBy(mat, name, chkElem)
}


//2D複數矩陣, 元素為[re,im]
function chkMatCplx(mat, name) {
    return chkMatBy(mat, name, chkPair)
}


//1D資料陣列之最小長度, 於chkArr之後呼叫(資料結構與元素先於長度); 長度不足以產生有意義之頻譜或濾波結果, 入口即throw, 訊息不帶值
//最小長度依各函數演算法而定(見sgud/rule/rulebook.md R-LEN-01), 由呼叫端傳入
function chkMinLen(vs, name, min) {
    if (vs.length < min) {
        throw new Error(`invalid ${name}: must be an array with at least ${min} elements`)
    }
}


//2D資料矩陣之各軸最小長度, 於chkMat之後呼叫(vs為矩形, 第0列非空); 先列後行, 訊息寫明哪一維(列為name, 行為name[0]), 不帶值
function chkMinShape(vs, name, minRows, minCols) {
    if (vs.length < minRows) {
        throw new Error(`invalid ${name}: must be an array with at least ${minRows} rows`)
    }
    if (vs[0].length < minCols) {
        throw new Error(`invalid ${name}[0]: must be an array with at least ${minCols} columns`)
    }
}


//由dt計算單一方向之頻率間隔df, 並判定dt是否可用(spectrum1d,spectrum2d,filter1d,filter2d共用之唯一判準, 二維之兩個方向各呼叫一次), 回傳df
//len為該方向之輸入點數; n為轉換後之點數('pow2'為補零後之2冪次); 週期useOneTurn為true時取dt*(n-1), 為false時取dt*n
//dt為有限正數但過大時, 週期溢位而df為0; 過小時, df或最高頻率df*(n-1)溢位為Infinity; 兩者皆無從得出頻率軸, 視同無效之dt, 同步throw相同訊息
//df*(n-1)為有限數即表示df亦為有限數(n至少2, 已由chkMinLen,chkMinShape保證)
//此判定須用到點數與opt, 於各參數檢測與opt讀取之後、轉換之前呼叫, 見sgud/rule/rulebook.md R-DT-01
function chkDf(dt, len, useOneTurn, type) {
    let n = type === 'pow2' ? get2n(len) : len
    let df = 1 / (dt * (useOneTurn ? n - 1 : n))
    if (!(df > 0 && df * (n - 1) < Infinity)) {
        throw new Error('invalid dt: must be a positive number')
    }
    return df
}


//opt之讀取器(wsemi getOptReader; 規格V4丙, K3, V11): name為函數名(警告訊息之前綴), opt為呼叫端之opt, 不改寫
//opt須為一般物件(只看原型: Object.prototype, null, 或他realm之原生Object原型; 不讀Symbol.toStringTag), 只讀其自有屬性, 每鍵只取一次(存取器只呼叫一次)
//opt為undefined或null視為未給; 給了而非一般物件(陣列,函數,Date,Map,類別實例,原始值)或判型拋錯(已撤銷之Proxy等)時, 各鍵視為未給, 全部取預設, 不報錯
//本套件之鍵(type,useOneTurn)皆為一般鍵, 無K3例外之嚴格鍵(rd.strict), 見sgud/rule/rulebook.md R-PARAM-01.6; 給了而無效(讀取拋錯,不屬該鍵種類)視為未給, 取預設, 不報錯; opt.debug為true時另輸出警告(固定詞彙, 不含輸入值)
function getOpt(name, opt) {
    return getOptReader(`w-fft ${name}`, opt)
}


//opt.type, S3列舉字串'dft'或'pow2', 預設'dft'; undefined,null,不在列舉內,讀取拋錯皆取預設
function optType(rd) {
    return rd.enum('type', 'dft', ['dft', 'pow2'])
}


//opt.useOneTurn, B1布林, 預設true; undefined,null,非true/false(含'true','n',1,0),讀取拋錯皆取預設
function optUseOneTurn(rd) {
    return rd('useOneTurn', true, isbol, 'a boolean', 'true')
}


export { parseN2, chkNum, chkArr, chkArrCplx, chkMat, chkMatCplx, chkMinLen, chkMinShape, chkDf, getOpt, optType, optUseOneTurn }
