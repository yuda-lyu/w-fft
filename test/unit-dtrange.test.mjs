import assert from 'assert'
import wf from '../src/WFft.mjs'
import expectInvalid from './tools/expectInvalid.mjs'


//規格: 本套件規則帳本R-DT-01(dt須使頻率軸可計算), 適用spectrum1d、spectrum2d、filter1d、filter2d
//  各方向之頻率間隔 df=1/(dt*(n-1))(useOneTurn為true)或1/(dt*n)(false), n為該方向轉換後之點數('pow2'為補零後之2冪次)
//  df與df*(n-1)皆須為有限正數, 否則dt視為無效, 與其他無效之dt相同: 同步throw Error(`invalid dt: must be a positive number`); 二維之兩個方向各自判定
//  此判定須用到點數與opt, 故於各參數與opt讀取之後
//界線(由上式推得, 不經被測函數): 週期倍數q為n-1或n; 上界dt=MAX/q(超過則週期溢位, df為0), 下界dt=(n-1)/q*2^-1024(低於則df*(n-1)溢位)


let msgDt = 'invalid dt: must be a positive number'
let types = ['dft', 'pow2']
let oneTurns = [true, false]
let MAX = Number.MAX_VALUE


//padTo, 2冪次補零後長度(最少4)
let padTo = (n) => Math.max(4, 2 ** Math.ceil(Math.log2(n)))


//axis, 單一方向之點數N、週期倍數q、dt之上下界
function axis(n, type, useOneTurn) {
    let N = type === 'pow2' ? padTo(n) : n
    let q = useOneTurn ? N - 1 : N
    return { N, q, hi: MAX / q, lo: (N - 1) / q * 2 ** -1024 }
}


//輸入資料: 元素相異且平均不為0
let mkArr = (n) => Array.from({ length: n }, (_, i) => 2 * i + 3)
let mkMat = (m, n) => Array.from({ length: m }, (_, i) => Array.from({ length: n }, (_, j) => (i + 1) * 10 + j + 1.5))


//assertAxis, 頻率軸fs須為floor(N/2)點, 首點為0, 其後為k*df且皆為有限數
function assertAxis(fs, ax, dt, label) {
    assert.strict.deepStrictEqual(fs.length, Math.floor(ax.N / 2), `${label}: number of points`)
    let df = 1 / (dt * ax.q)
    for (let k = 0; k < fs.length; k++) {
        assert.strict.ok(Number.isFinite(fs[k]) && Math.abs(fs[k] - k * df) <= 1e-9 * k * df, `${label}: freq[${k}]=${fs[k]}, expected ${k * df}`)
    }
}


//案例: call(dt, opt)為呼叫, axes(type, useOneTurn)為各方向之界線, check(dt, opt)為有效時對輸出之斷言
let cases = []

for (let n of [4, 5, 8, 101]) {
    let arr = mkArr(n)
    let axes = (type, useOneTurn) => [axis(n, type, useOneTurn)]
    cases.push({
        label: `spectrum1d n=${n}`,
        axes,
        call: (dt, opt) => wf.spectrum1d(arr, dt, opt),
        check: (dt, opt, label) => {
            //spec: 輸出為正頻半部floor(n/2)點; real,imag,ampl與dt無關
            let res = wf.spectrum1d(arr, dt, opt)
            assertAxis(res.map((v) => v.freq), axes(opt.type, opt.useOneTurn)[0], dt, label)
            let vs = (r) => r.map(({ real, imag, ampl }) => [real, imag, ampl])
            assert.strict.deepStrictEqual(vs(res), vs(wf.spectrum1d(arr, 1, opt)), label)
        },
    })
}

for (let [m, n] of [[4, 4], [4, 9], [9, 4]]) {
    let mat = mkMat(m, n)
    let axes = (type, useOneTurn) => [axis(m, type, useOneTurn), axis(n, type, useOneTurn)]
    cases.push({
        label: `spectrum2d ${m}x${n}`,
        axes,
        call: (dt, opt) => wf.spectrum2d(mat, dt, opt),
        check: (dt, opt, label) => {
            //spec: 輸出為正頻半象限floor(m/2)×floor(n/2)點, 兩軸頻率各自計算; real,imag,ampl與dt無關
            let res = wf.spectrum2d(mat, dt, opt)
            let [axRow, axCol] = axes(opt.type, opt.useOneTurn)
            assertAxis(res.map((row) => row[0].freqRow), axRow, dt, `${label} row`)
            for (let row of res) {
                assertAxis(row.map((v) => v.freqCol), axCol, dt, `${label} col`)
            }
            let vs = (r) => r.map((row) => row.map(({ real, imag, ampl }) => [real, imag, ampl]))
            assert.strict.deepStrictEqual(vs(res), vs(wf.spectrum2d(mat, 1, opt)), label)
        },
    })
}

//meanPad, 補零後之平均
let meanPad = (vs, count) => vs.reduce((s, v) => s + v, 0) / count

for (let n of [2, 3, 5, 8, 101]) {
    let arr = mkArr(n)
    let axes = (type, useOneTurn) => [axis(n, type, useOneTurn)]
    cases.push({
        label: `filter1d n=${n}`,
        axes,
        call: (dt, opt) => wf.filter1d(arr, dt, 0, 0, opt),
        check: (dt, opt, label) => {
            //spec: 帶通[0,0]只通過直流, 輸出各點皆為(補零後之)平均; 帶通涵蓋全部頻率時輸出等於(補零後之)輸入
            let N = axes(opt.type, opt.useOneTurn)[0].N
            let mean = meanPad(arr, N)
            let rDc = wf.filter1d(arr, dt, 0, 0, opt)
            assert.strict.deepStrictEqual(rDc.length, N, label)
            assert.strict.ok(rDc.every((v) => Math.abs(v - mean) < 1e-9), `${label}: DC only`)
            let rAll = wf.filter1d(arr, dt, 0, MAX, opt)
            assert.strict.deepStrictEqual(rAll.length, N, label)
            assert.strict.ok(rAll.every((v, i) => Math.abs(v - (i < n ? arr[i] : 0)) < 1e-9), `${label}: all pass`)
        },
    })
}

for (let [m, n] of [[2, 2], [2, 5], [5, 2], [4, 9], [9, 4]]) {
    let mat = mkMat(m, n)
    let axes = (type, useOneTurn) => [axis(m, type, useOneTurn), axis(n, type, useOneTurn)]
    cases.push({
        label: `filter2d ${m}x${n}`,
        axes,
        call: (dt, opt) => wf.filter2d(mat, dt, 0, 0, opt),
        check: (dt, opt, label) => {
            //spec: 徑向帶通[0,0]只通過直流, 輸出各格皆為(補零後之)平均; 排除直流之帶通[最小頻率之半,MAX]不含平均
            let [axRow, axCol] = axes(opt.type, opt.useOneTurn)
            let mean = meanPad(mat.flat(), axRow.N * axCol.N)
            let rDc = wf.filter2d(mat, dt, 0, 0, opt)
            assert.strict.deepStrictEqual(rDc.map((row) => row.length), new Array(axRow.N).fill(axCol.N), label)
            assert.strict.ok(rDc.flat().every((v) => Math.abs(v - mean) < 1e-9), `${label}: DC only`)
        },
    })
}


describe(`dt must give a computable frequency axis (spectrum1d, spectrum2d, filter1d, filter2d)`, function() {

    for (let c of cases) {
        for (let type of types) {
            for (let useOneTurn of oneTurns) {

                let opt = { type, useOneTurn }
                let axs = c.axes(type, useOneTurn)

                //各方向各自判定, 故整體上界取較小者, 下界取較大者
                let hi = Math.min(...axs.map((v) => v.hi))
                let lo = Math.max(...axs.map((v) => v.lo))

                it(`should accept dt just inside both limits and give the documented output when ${c.label} (type=${type}, useOneTurn=${useOneTurn})`, async function() {

                    //spec R-DT-01: df與df*(n-1)皆為有限正數者有效, 輸出如同一般之dt
                    c.check(hi * (1 - 1e-3), opt, 'below the upper limit')
                    c.check(lo * (1 + 1e-3), opt, 'above the lower limit')
                })

                it(`should throw invalid dt just outside both limits when ${c.label} (type=${type}, useOneTurn=${useOneTurn})`, async function() {

                    //spec R-DT-01: 週期溢位(df為0)或df*(n-1)溢位者, dt視為無效
                    expectInvalid(() => c.call(lo * (1 - 1e-3), opt), msgDt)
                    let dtOver = hi * (1 + 1e-3)
                    if (Number.isFinite(dtOver)) {
                        expectInvalid(() => c.call(dtOver, opt), msgDt)
                    }
                    else {
                        c.check(MAX, opt, 'the period of one interval never overflows') //週期倍數為1時任何有限之dt皆不使週期溢位
                    }
                })

            }
        }
    }

    it(`should throw invalid dt for the smallest positive number, given as a number or a numeric string, in all four functions`, async function() {

        //spec R-DT-01: 5e-324為有效之正數, 但頻率間隔溢位為Infinity, 不得輸出全0、NaN頻率或點數不足之頻譜
        for (let dt of [5e-324, '5e-324', 1e-309]) {
            for (let opt of [undefined, { useOneTurn: false }, { type: 'pow2' }]) {
                expectInvalid(() => wf.spectrum1d([1, 2, 3, 4], dt, opt), msgDt)
                expectInvalid(() => wf.spectrum2d(mkMat(4, 4), dt, opt), msgDt)
                expectInvalid(() => wf.filter1d([3, 5], dt, 0, 1e9, opt), msgDt)
                expectInvalid(() => wf.filter2d([[1, 2], [3, 4]], dt, 0, 1e9, opt), msgDt)
            }
        }
    })

    it(`should throw invalid dt when the period overflows, given as a number or a numeric string, in all four functions`, async function() {

        //spec R-DT-01: 週期溢位時頻率間隔為0, 不得輸出空陣列、全0之頻率軸或使[0,0]成為全通
        for (let dt of [1e308, '1e308', MAX]) {
            for (let opt of [undefined, { useOneTurn: false }, { type: 'pow2' }]) {
                expectInvalid(() => wf.spectrum1d([1, 2, 3, 4], dt, opt), msgDt)
                expectInvalid(() => wf.spectrum2d(mkMat(4, 4), dt, opt), msgDt)
                expectInvalid(() => wf.filter1d([1, 2, 3, 4], dt, 0, 0, opt), msgDt)
                expectInvalid(() => wf.filter2d(mkMat(4, 4), dt, 0, 0, opt), msgDt)
            }
        }
        expectInvalid(() => wf.spectrum1d(mkArr(1000), 1e306), msgDt)
        expectInvalid(() => wf.filter1d(mkArr(1000), 1e306, 0, 0), msgDt)
    })

    it(`should judge the two directions of a matrix separately`, async function() {

        //spec R-DT-01: 任一方向不符即無效. 2列×9行: 行方向之週期為8*dt, 列方向為1*dt; 9列×2行反之
        let dtBig = MAX / 4
        expectInvalid(() => wf.filter2d(mkMat(2, 9), dtBig, 0, 0), msgDt)
        expectInvalid(() => wf.filter2d(mkMat(9, 2), dtBig, 0, 0), msgDt)
        assert.strict.deepStrictEqual(wf.filter2d(mkMat(2, 2), dtBig, 0, 0).map((row) => row.length), [2, 2])

        //useOneTurn為false時下界為(n-1)/n*2^-1024, 2點為0.5倍, 9點為0.889倍; 取0.7倍: 2點之方向有效, 9點之方向無效
        let dtSmall = 0.7 * 2 ** -1024
        let opt = { useOneTurn: false }
        expectInvalid(() => wf.filter2d(mkMat(2, 9), dtSmall, 0, 0, opt), msgDt)
        expectInvalid(() => wf.filter2d(mkMat(9, 2), dtSmall, 0, 0, opt), msgDt)
        assert.strict.deepStrictEqual(wf.filter2d(mkMat(2, 2), dtSmall, 0, 0, opt).map((row) => row.length), [2, 2])
    })

    it(`should use the number of points after zero padding when type='pow2'`, async function() {

        //spec R-DT-01: 5點之'dft'週期為4*dt, 'pow2'補零為8點, 週期為7*dt; dt=MAX/5只有'pow2'溢位
        let arr = mkArr(5)
        assert.strict.deepStrictEqual(wf.spectrum1d(arr, MAX / 5).length, 2)
        expectInvalid(() => wf.spectrum1d(arr, MAX / 5, { type: 'pow2' }), msgDt)
        assert.strict.deepStrictEqual(wf.filter1d(arr, MAX / 5, 0, 0).length, 5)
        expectInvalid(() => wf.filter1d(arr, MAX / 5, 0, 0, { type: 'pow2' }), msgDt)
    })

    it(`should report the data, its length, hzStart and hzEnd before an unusable but positive dt, and fall back to the defaults for an invalid opt`, async function() {

        //spec R-DT-01(順序): 判定須用到點數與opt, 於各參數與opt讀取之後
        expectInvalid(() => wf.spectrum1d([1, 'x', 3, 4], 1e308), 'invalid arr[1]: must be a valid number')
        expectInvalid(() => wf.spectrum1d([1, 2, 3], 1e308), 'invalid arr: must be an array with at least 4 elements')
        expectInvalid(() => wf.filter1d([1, 2, 3, 4], 1e308, 'y', 0), 'invalid hzStart: must be a non-negative number')
        expectInvalid(() => wf.filter1d([1, 2, 3, 4], 1e308, 0, 'z'), 'invalid hzEnd: must be a non-negative number')
        expectInvalid(() => wf.filter2d(mkMat(4, 4), 1e308, 0, 'z'), 'invalid hzEnd: must be a non-negative number')

        //4點, dt=MAX/3.5: useOneTurn為true(預設)之週期3*dt不溢位, false之4*dt溢位; 無效之useOneTurn取預設true而不拋錯
        assert.strict.deepStrictEqual(wf.spectrum1d([1, 2, 3, 4], MAX / 3.5, { useOneTurn: 'n' }).length, 2)
        expectInvalid(() => wf.spectrum1d([1, 2, 3, 4], MAX / 3.5, { useOneTurn: false }), msgDt)
    })

    it(`should not modify the input data when dt is unusable`, async function() {

        //spec: 失敗無副作用
        let arr = ['1', ' 2 ', 3, 4]
        let mat = [['1', 2], [3, ' 4 ']]
        let sa = JSON.stringify(arr)
        let sm = JSON.stringify(mat)
        expectInvalid(() => wf.filter1d(arr, 1e308, 0, 0), msgDt)
        expectInvalid(() => wf.filter2d(mat, 5e-324, 0, 0), msgDt)
        assert.strict.deepStrictEqual(JSON.stringify(arr), sa)
        assert.strict.deepStrictEqual(JSON.stringify(mat), sm)
    })

})
