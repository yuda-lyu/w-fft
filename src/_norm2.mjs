//最小正規數, 平方和小於此值時為次正規數或0, 已失去精度
let minNormal = 2 ** -1022


//兩分量之平方和開根號sqrt(a²+b²), 供頻譜振幅(實部,虛部)與filter2d之徑向頻率(列,行)共用
//一般範圍照原式計算; 平方和溢位為Infinity, 或小到失去精度而兩分量不全為0時, 改以Math.hypot計算, 使分量之有效範圍不因平方而減半
//不全面改用Math.hypot: 其末位捨入與原式不同, 會改變一般輸入之結果, 見sgud/rule/rulebook.md R-NORM-01
function _norm2(a, b) {
    let s = a ** 2 + b ** 2
    if (s === Infinity || (s < minNormal && (a !== 0 || b !== 0))) {
        return Math.hypot(a, b)
    }
    return Math.sqrt(s)
}


export default _norm2
