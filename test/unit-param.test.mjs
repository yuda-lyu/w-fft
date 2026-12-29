/* eslint-disable no-new-wrappers, no-sparse-arrays */
//包裝物件(new Number等)與稀疏陣列為刻意之無效輸入, 故關閉上列規則
import assert from 'assert'
import vm from 'vm'
import wf from '../src/WFft.mjs'
import getOptReader from 'wsemi/src/getOptReader.mjs'
import { parseN2, chkNum } from '../src/_chkParam.mjs'
import expectInvalid from './tools/expectInvalid.mjs'
import assertClose from './tools/approx.mjs'


//規格: 跨套件之[輸入參數之檢測機制](輸入參數之檢測機制.md), 本檔為其§8測試矩陣之翻譯
//  N2有效數字(§3.2): 有限number與數字字串(§3.1)轉換後才使用(K4); 標記字串('-','NP','')、null、布林、NaN、Infinity、BigInt等皆無效(K5,K6), 不視為0
//  A1資料陣列(§3.6): 非陣列/空陣列/任一元素無效即throw, 訊息帶索引
//  B1布林(§3.3): 只收true/false
//  S3列舉字串、opt(§4): undefined與null取預設; opt本身給了而非一般物件(V4丙)、各鍵給了而無效(K3)皆視為未給, 取預設, 不throw
//    本套件之鍵(type,useOneTurn)為一般鍵, 無K3例外之嚴格鍵(rd.strict): 判準見sgud/rule/rulebook.md R-PARAM-01.6; 只讀自有屬性, 每鍵只讀一次(V11); opt.debug為true時輸出固定詞彙之警告(K9)
//  失敗通道(§5.1): 同步數值計算throw Error; 訊息(§6): `invalid <名稱>: must be <種類描述>`, 不回顯輸入值(K9)


//dft與pow2兩路徑對同一輸入須有一致之檢測與錯誤
let types = ['dft', 'pow2']


//非有效數字之輸入矩陣(spec §8 V24-1)
let badNums = [
    ['marker string -', '-'],
    ['marker string NP', 'NP'],
    ['empty string', ''],
    ['blank string', '  '],
    ['null', null],
    ['undefined', undefined],
    ['true', true],
    ['false', false],
    ['NaN', NaN],
    ['Infinity', Infinity],
    ['-Infinity', -Infinity],
    ['string Infinity', 'Infinity'],
    ['string -Infinity', '-Infinity'],
    ['string NaN', 'NaN'],
    ['hex string 0x10', '0x10'],
    ['binary string 0b11', '0b11'],
    ['octal string 0o7', '0o7'],
    ['thousands string 1,234', '1,234'],
    ['fullwidth string', '１２３'],
    ['overflow string 1e999', '1e999'],
    ['underflow string 1e-400', '1e-400'],
    ['underflow string 4.9e-325', '4.9e-325'],
    ['underflow string -1e-400', '-1e-400'],
    ['padded underflow string', ' 1e-400 '],
    ['underflow string 0.000001e-324', '0.000001e-324'],
    ['dangling exponent 1e', '1e'],
    ['double sign --1', '--1'],
    ['inner space 1 2', '1 2'],
    ['BigInt', 10n],
    ['object', {}],
    ['empty array', []],
    ['array [1]', [1]],
    ['Number object', new Number(1)],
    ['String object', new String('1')],
    ['Symbol', Symbol('x')],
    ['function', () => 1],
]


//有效之數字字串與其對應數值(含頭尾空白、科學記號、正負號、省略整數或小數部分)
let strVals = ['1', ' 2 ', '3e0', '+4.5', '.5', '-0.25', '1.2e-5', '1.']
let numVals = [1, 2, 3, 4.5, 0.5, -0.25, 1.2e-5, 1]


//各函數之資料形狀: 皆以8個數值組成, path(p)為第p個數值被替換時預期之訊息名稱
let shapes = {
    '1d': {
        data: 'arr',
        build: (v) => v.slice(),
        path: (p) => `arr[${p}]`,
    },
    '1dc': {
        data: 'arr',
        build: (v) => [[v[0], v[1]], [v[2], v[3]], [v[4], v[5]], [v[6], v[7]]],
        path: (p) => `arr[${Math.floor(p / 2)}][${p % 2}]`,
    },
    '2d': {
        data: 'mat',
        build: (v) => [v.slice(0, 4), v.slice(4, 8)],
        path: (p) => `mat[${Math.floor(p / 4)}][${p % 4}]`,
    },
    //spectrum2d須各軸至少4點(R-LEN-01): 4列×4行, 第0,1列為v之前後各4個數值, 第2,3列重複之; 第p(<8)個數值被替換時, 列優先掃描之第一個無效元素仍為第p個
    '2dq': {
        data: 'mat',
        build: (v) => [v.slice(0, 4), v.slice(4, 8), v.slice(0, 4), v.slice(4, 8)],
        path: (p) => `mat[${Math.floor(p / 4)}][${p % 4}]`,
    },
    '2dc': {
        data: 'mat',
        build: (v) => [[[v[0], v[1]], [v[2], v[3]]], [[v[4], v[5]], [v[6], v[7]]]],
        path: (p) => `mat[${Math.floor(p / 4)}][${Math.floor((p % 4) / 2)}][${p % 2}]`,
    },
}


//全部對外函數(src/WFft.mjs之8個); call(d, opt)以預設之dt=1與帶通0~0.3呼叫
let entries = [
    { name: 'fft1d', shape: '1d', call: (d, opt) => wf.fft1d(d, opt) },
    { name: 'ifft1d', shape: '1dc', call: (d, opt) => wf.ifft1d(d, opt) },
    { name: 'spectrum1d', shape: '1d', call: (d, opt) => wf.spectrum1d(d, 1, opt), hasDt: true, hasOneTurn: true },
    { name: 'filter1d', shape: '1d', call: (d, opt) => wf.filter1d(d, 1, 0, 0.3, opt), hasDt: true, hasHz: true, hasOneTurn: true },
    { name: 'fft2d', shape: '2d', call: (d, opt) => wf.fft2d(d, opt) },
    { name: 'ifft2d', shape: '2dc', call: (d, opt) => wf.ifft2d(d, opt) },
    { name: 'spectrum2d', shape: '2dq', call: (d, opt) => wf.spectrum2d(d, 1, opt), hasDt: true, hasOneTurn: true },
    { name: 'filter2d', shape: '2d', call: (d, opt) => wf.filter2d(d, 1, 0, 0.3, opt), hasDt: true, hasHz: true, hasOneTurn: true },
]


describe(`chkNum`, function() {

    it(`should apply the positive and non-negative ranges and return the converted number`, async function() {
        //spec §3.2 N2範圍子型: 正數為大於0, 非負數為大於等於0; 數字字串轉換後才判定(K4: 回傳轉換後之數值)
        assert.strict.deepStrictEqual(chkNum(' 5e-1 ', 'dt', 'positive'), 0.5)
        expectInvalid(() => chkNum(0, 'dt', 'positive'), 'invalid dt: must be a positive number')
        expectInvalid(() => chkNum('0', 'dt', 'positive'), 'invalid dt: must be a positive number')
        expectInvalid(() => chkNum(-1, 'dt', 'positive'), 'invalid dt: must be a positive number')
        assert.strict.deepStrictEqual(chkNum('0', 'hzStart', 'nonneg'), 0)
        expectInvalid(() => chkNum('-1e-5', 'hzStart', 'nonneg'), 'invalid hzStart: must be a non-negative number')
        //下溢字串轉換後為0, 非負數亦不收
        expectInvalid(() => chkNum('1e-400', 'hzStart', 'nonneg'), 'invalid hzStart: must be a non-negative number')
        //-0與'-0'之邊界: positive拒(-0不大於0), nonneg收(-0大於等於0)且取值保留-0
        expectInvalid(() => chkNum(-0, 'dt', 'positive'), 'invalid dt: must be a positive number')
        expectInvalid(() => chkNum('-0', 'dt', 'positive'), 'invalid dt: must be a positive number')
        assert.strict.deepStrictEqual(chkNum(-0, 'hzEnd', 'nonneg'), -0)
        assert.strict.deepStrictEqual(chkNum('-0', 'hzEnd', 'nonneg'), -0)
    })

    it(`should accept any valid number when no range is given`, async function() {
        //spec §3.2 N2: 未限範圍時任意有效數字(含負數), 無效者之種類描述為a valid number
        assert.strict.deepStrictEqual(chkNum(' -2.5 ', 'x'), -2.5)
        expectInvalid(() => chkNum('NP', 'x'), 'invalid x: must be a valid number')
    })

})


describe(`parseN2`, function() {

    let goods = [
        ['1', 1], [' 2 ', 2], ['1e-5', 1e-5], ['.5', 0.5], ['1.', 1], ['+3', 3], ['-0.25', -0.25], ['0', 0], ['1E3', 1000], ['\t7\n', 7],
        [0, 0], [-1.5, -1.5], [1e300, 1e300],
        //未下溢之極小值與尾數全為0者(轉換後為0但非下溢)仍有效
        ['5e-324', 5e-324], ['1e-323', 1e-323], ['0e-400', 0], ['0.000', 0], ['0.0e5', 0],
    ]
    for (let [input, expected] of goods) {
        it(`should accept ${JSON.stringify(input)} as ${expected}`, async function() {
            //spec §3.1: 去頭尾空白後須為十進位寫法; 有限number
            assert.strict.deepStrictEqual({ ok: true, v: expected }, parseN2(input))
        })
    }

    for (let [label, v] of badNums) {
        it(`should reject ${label}`, async function() {
            //spec §3.2 N2之無效: 標記字串、null、布林、NaN、Infinity、BigInt、物件等
            assert.strict.deepStrictEqual(false, parseN2(v).ok)
        })
    }

    it(`should reject a long digit string followed by an invalid character in linear time`, async function() {
        //spec §3.1: 原式\d+\.?\d*於長串數字後接非法字元時為O(n^2)回溯(4萬位約數秒), 須為線性; 以上限守住(線性約0ms, 遠低於上限)
        let t0 = process.hrtime.bigint()
        for (let tail of ['x', '.1x']) {
            assert.strict.deepStrictEqual(false, parseN2('1'.repeat(40000) + tail).ok)
        }
        let ms = Number(process.hrtime.bigint() - t0) / 1e6
        assert.strict.ok(ms < 500, `long digit strings must be rejected in linear time (took ${ms} ms)`)
    })

    it(`should throw invalid at the entries in linear time for a long digit string followed by an invalid character`, async function() {
        //spec §3.1,§6: 資料元素、dt、hzStart之入口檢測同為線性, 訊息不帶值
        let s = '1'.repeat(40000) + 'x'
        let t0 = process.hrtime.bigint()
        expectInvalid(() => wf.fft1d([1, s, 3, 4]), 'invalid arr[1]: must be a valid number')
        expectInvalid(() => wf.spectrum1d(numVals, s), 'invalid dt: must be a positive number')
        expectInvalid(() => wf.filter1d(numVals, 1, s, 1), 'invalid hzStart: must be a non-negative number')
        let ms = Number(process.hrtime.bigint() - t0) / 1e6
        assert.strict.ok(ms < 500, `long digit strings must be rejected in linear time (took ${ms} ms)`)
    })

})


for (let en of entries) {

    let sh = shapes[en.shape]
    let dn = sh.data

    describe(`${en.name}: ${dn} elements`, function() {

        for (let [label, bad] of badNums) {
            it(`should throw invalid ${dn}[...] for ${label} in both dft and pow2`, async function() {
                //spec §3.2 N2資料陣列: 任一元素無效即整體失敗, 訊息帶索引(§6 V19)
                let vals = numVals.slice()
                vals[5] = bad
                let msg = `invalid ${sh.path(5)}: must be a valid number`
                for (let type of types) {
                    expectInvalid(() => en.call(sh.build(vals), { type }), msg)
                }
                expectInvalid(() => en.call(sh.build(vals)), msg)
            })
        }

        it(`should report the index of the invalid element at every position`, async function() {
            //spec §3.2: 訊息帶索引, 每個位置皆須被檢測(含首尾)
            for (let p = 0; p < 8; p++) {
                let vals = numVals.slice()
                vals[p] = '-'
                for (let type of types) {
                    expectInvalid(() => en.call(sh.build(vals), { type }), `invalid ${sh.path(p)}: must be a valid number`)
                }
            }
        })

        it(`should report the first invalid element when several are invalid`, async function() {
            //spec §3.6: 第一個無效元素之訊息帶索引
            let vals = numVals.slice()
            vals[2] = 'NP'
            vals[6] = null
            expectInvalid(() => en.call(sh.build(vals)), `invalid ${sh.path(2)}: must be a valid number`)
        })

        it(`should give the same result for numeric strings as for numbers in both dft and pow2`, async function() {
            //spec §2 K4: 檢測之值即使用之值, 數字字串輸入之結果須與數值輸入相同(§8 V24-6)
            for (let type of types) {
                let rn = en.call(sh.build(numVals), { type })
                let rs = en.call(sh.build(strVals), { type })
                assert.strict.deepStrictEqual(rn, rs)
            }
        })

        it(`should not modify the input data`, async function() {
            //spec §4 V9之同理: 轉換結果寫入新陣列, 不改寫呼叫端之資料
            let d = sh.build(strVals)
            let snap = JSON.stringify(d)
            en.call(d, { type: 'pow2' })
            en.call(d, { type: 'dft' })
            assert.strict.deepStrictEqual(snap, JSON.stringify(d))
        })

    })

    describe(`${en.name}: ${dn} structure`, function() {

        let nonArrays = [
            ['undefined', undefined],
            ['null', null],
            ['string', 'abc'],
            ['number', 123],
            ['true', true],
            ['plain object', {}],
            ['array-like object', { length: 4, 0: 1, 1: 2, 2: 3, 3: 4 }],
            ['Float64Array', new Float64Array([1, 2, 3, 4])],
            ['function', () => 1],
            ['empty array', []],
        ]
        for (let [label, v] of nonArrays) {
            it(`should throw invalid ${dn} for ${label} in both dft and pow2`, async function() {
                //spec §3.6 A1: 非陣列(含類陣列物件)與空陣列無效
                for (let type of types) {
                    expectInvalid(() => en.call(v, { type }), `invalid ${dn}: must be a non-empty array`)
                }
            })
        }

    })

}


describe(`ifft1d: complex element structure`, function() {

    let cases = [
        ['real number array', [1, 2, 3, 4], 'invalid arr[0]: must be an array of 2 elements'],
        ['number in the middle', [[1, 0], 2, [3, 0]], 'invalid arr[1]: must be an array of 2 elements'],
        ['missing imaginary part', [[1, 0], [3]], 'invalid arr[1]: must be an array of 2 elements'],
        ['extra element', [[1, 0], [3, 0, 5]], 'invalid arr[1]: must be an array of 2 elements'],
        ['string of length 2', [[1, 0], 'ab'], 'invalid arr[1]: must be an array of 2 elements'],
        ['null element', [[1, 0], null], 'invalid arr[1]: must be an array of 2 elements'],
        ['hole', [[1, 0], , [3, 0]], 'invalid arr[1]: must be an array of 2 elements'],
        ['invalid real part', [[1, 0], ['NP', 0]], 'invalid arr[1][0]: must be a valid number'],
        ['invalid imaginary part', [[1, 0], [2, null]], 'invalid arr[1][1]: must be a valid number'],
    ]
    for (let [label, v, msg] of cases) {
        it(`should throw '${msg}' for ${label} in both dft and pow2`, async function() {
            //spec §3.6 A1: 元素種類須宣告([re,im]之N2對), 缺項不補0; 訊息帶索引
            for (let type of types) {
                expectInvalid(() => wf.ifft1d(v, { type }), msg)
            }
        })
    }

})


describe(`ifft2d: complex element structure`, function() {

    let cases = [
        ['real matrix', [[1, 2], [3, 4]], 'invalid mat[0][0]: must be an array of 2 elements'],
        ['missing imaginary part', [[[1, 0], [2, 0]], [[3, 0], [4]]], 'invalid mat[1][1]: must be an array of 2 elements'],
        ['invalid real part', [[[1, 0], [2, 0]], [[3, 0], ['-', 0]]], 'invalid mat[1][1][0]: must be a valid number'],
        ['invalid imaginary part', [[[1, 0], [2, 0]], [[3, true], [4, 0]]], 'invalid mat[1][0][1]: must be a valid number'],
    ]
    for (let [label, v, msg] of cases) {
        it(`should throw '${msg}' for ${label} in both dft and pow2`, async function() {
            //spec §3.6 A1 + 帶兩層(以上)索引
            for (let type of types) {
                expectInvalid(() => wf.ifft2d(v, { type }), msg)
            }
        })
    }

})


describe(`2D matrix structure`, function() {

    let names = ['fft2d', 'spectrum2d', 'filter2d']
    let cases = [
        ['empty first row', [[]], 'invalid mat[0]: must be a non-empty array'],
        ['rows are numbers', [1, 2], 'invalid mat[0]: must be a non-empty array'],
        ['second row is a number', [[1, 2], 3], 'invalid mat[1]: must be an array with the same length as mat[0]'],
        ['shorter second row', [[1, 2, 3], [4, 5]], 'invalid mat[1]: must be an array with the same length as mat[0]'],
        ['longer second row', [[1, 2], [3, 4, 5]], 'invalid mat[1]: must be an array with the same length as mat[0]'],
        ['undefined third row', [[1, 2], [3, 4], undefined], 'invalid mat[2]: must be an array with the same length as mat[0]'],
    ]
    let call = (name, d, opt) => {
        if (name === 'fft2d') return wf.fft2d(d, opt)
        if (name === 'spectrum2d') return wf.spectrum2d(d, 1, opt)
        return wf.filter2d(d, 1, 0, 0.3, opt)
    }
    for (let name of names) {
        for (let [label, v, msg] of cases) {
            it(`should throw '${msg}' for ${label} when ${name} in both dft and pow2`, async function() {
                //spec §3.6 A1: 矩形(各列長度同第0列), 缺項不補0、多出者不截斷, 訊息帶列索引
                for (let type of types) {
                    expectInvalid(() => call(name, v, { type }), msg)
                }
            })
        }
    }

    it(`should throw for ragged matrix when ifft2d in both dft and pow2`, async function() {
        let v = [[[1, 0], [2, 0]], [[3, 0]]]
        for (let type of types) {
            expectInvalid(() => wf.ifft2d(v, { type }), 'invalid mat[1]: must be an array with the same length as mat[0]')
        }
    })

})


describe(`dt, hzStart and hzEnd`, function() {

    let arr = numVals
    let mat = shapes['2dq'].build(numVals)
    let calls = {
        spectrum1d: (dt, hs, he, opt) => wf.spectrum1d(arr, dt, opt),
        filter1d: (dt, hs, he, opt) => wf.filter1d(arr, dt, hs, he, opt),
        spectrum2d: (dt, hs, he, opt) => wf.spectrum2d(mat, dt, opt),
        filter2d: (dt, hs, he, opt) => wf.filter2d(mat, dt, hs, he, opt),
    }

    let badDt = badNums.concat([['zero', 0], ['negative', -1], ['string 0', '0'], ['string -1', '-1'], ['padded negative', ' -1 ']])
    let badHz = badNums.concat([['negative', -1], ['string -1', '-1'], ['padded negative', ' -1 ']])

    for (let name of Object.keys(calls)) {
        let f = calls[name]

        for (let [label, bad] of badDt) {
            it(`should throw invalid dt for ${label} when ${name} in both dft and pow2`, async function() {
                //spec §3.7: dt為N2正數(排除Infinity); 無效時throw, 訊息不帶值
                for (let type of types) {
                    expectInvalid(() => f(bad, 0, 0.3, { type }), 'invalid dt: must be a positive number')
                }
            })
        }

        it(`should give the same result for numeric string dt as for number dt when ${name} in both dft and pow2`, async function() {
            //spec §2 K4: 數字字串轉換後才使用, 結果須與數值相同
            for (let type of types) {
                let rn = f(0.5, 0, 0.3, { type })
                for (let s of ['0.5', ' 0.5 ', '5e-1', '+.5', '.5']) {
                    assert.strict.deepStrictEqual(rn, f(s, 0, 0.3, { type }))
                }
            }
        })

    }

    for (let name of ['filter1d', 'filter2d']) {
        let f = calls[name]

        for (let key of ['hzStart', 'hzEnd']) {
            for (let [label, bad] of badHz) {
                it(`should throw invalid ${key} for ${label} when ${name} in both dft and pow2`, async function() {
                    //spec §3.7: 頻率為N2非負數(排除Infinity); 無效時throw, 訊息不帶值
                    for (let type of types) {
                        if (key === 'hzStart') {
                            expectInvalid(() => f(1, bad, 0.3, { type }), 'invalid hzStart: must be a non-negative number')
                        }
                        else {
                            expectInvalid(() => f(1, 0, bad, { type }), 'invalid hzEnd: must be a non-negative number')
                        }
                    }
                })
            }
        }

        it(`should give the same result for numeric string hzStart and hzEnd as for numbers when ${name} in both dft and pow2`, async function() {
            //spec §2 K4
            for (let type of types) {
                let rn = f(1, 0.1, 0.3, { type })
                assert.strict.deepStrictEqual(rn, f(1, '0.1', '0.3', { type }))
                assert.strict.deepStrictEqual(rn, f(1, ' 1e-1 ', ' 3E-1 ', { type }))
            }
        })

        it(`should accept zero for hzStart and hzEnd when ${name}`, async function() {
            //spec §3.2 非負數: 0有效(直流濾波), 輸出與輸入同形狀, 各值皆為輸入之平均
            let r0 = f(1, 0, 0, {})
            assert.strict.deepStrictEqual(r0, f(1, '0', '0', {}))
            let d = name === 'filter1d' ? arr : mat
            let mean = d.flat().reduce((s, v) => s + v, 0) / d.flat().length
            assertClose(r0, name === 'filter1d' ? arr.map(() => mean) : mat.map((row) => row.map(() => mean)), 1e-9)
        })

    }

    it(`should accept a large finite hzEnd as passthrough when filter1d`, async function() {
        //spec §3.2: 有限大數有效(Infinity無效); 以1e9代替無上限
        let res = wf.filter1d([1, 2, 3, 4, 5, 6, 7, 8], 1, 0, 1e9)
        assertClose(res, [1, 2, 3, 4, 5, 6, 7, 8], 1e-9)
    })

})


describe(`opt`, function() {

    let nonObjects = [
        ['number', 123],
        ['string', 'x'],
        ['true', true],
        ['false', false],
        ['BigInt', 10n],
        ['Symbol', Symbol('s')],
        ['array', []],
        ['function', () => 1],
        ['Date', new Date(0)],
        ['Map', new Map()],
        ['class instance', new (class A {})()],
    ]

    //判別用資料(長度非2冪次): type='dft'輸出n點, 'pow2'補零至2冪次, 兩者輸出必不同, 故opt之type有無被讀取可由結果分辨; 各函數之尺寸皆滿足最小長度(R-LEN-01)
    let mkOdd = (m, n) => Array.from({ length: m }, (_, i) => Array.from({ length: n }, (__, j) => i * n + j + 0.5 * ((i + j) % 3)))
    let oddBuilds = {
        '1d': () => numVals.slice(0, 6),
        '1dc': () => [[1, 2], [3, 4.5], [0.5, -0.25], [7, 8], [9, 10], [-2, 0.75]],
        '2d': () => mkOdd(3, 5),
        '2dq': () => mkOdd(5, 6),
        '2dc': () => mkOdd(3, 5).map((row) => row.map((v, j) => [v, j - 2])),
    }
    let mark = (en) => {
        let d = oddBuilds[en.shape]()
        let rDft = en.call(d, { type: 'dft' })
        let rPow2 = en.call(d, { type: 'pow2' })
        //前提: 兩種type之輸出不同, 否則以結果無法分辨opt之type是否被讀取
        assert.strict.ok(JSON.stringify(rDft) !== JSON.stringify(rPow2), 'discriminating data: dft and pow2 outputs must differ')
        return { d, rDft, rPow2 }
    }

    for (let en of entries) {

        for (let [label, v] of nonObjects) {
            it(`should treat ${label} as not given and use the defaults when ${en.name}`, async function() {
                //spec §4 V4丙: opt給了而非一般物件, 無嚴格鍵者視為未給, 全部取預設, 不報錯
                let m = mark(en)
                assert.strict.deepStrictEqual(en.call(m.d, v), m.rDft)
            })
        }

        it(`should use defaults for undefined, null, {} and null-prototype object when ${en.name}`, async function() {
            //spec §4 V4,V5: undefined與null取預設
            let m = mark(en)
            assert.strict.deepStrictEqual(en.call(m.d), m.rDft)
            assert.strict.deepStrictEqual(en.call(m.d, undefined), m.rDft)
            assert.strict.deepStrictEqual(en.call(m.d, null), m.rDft)
            assert.strict.deepStrictEqual(en.call(m.d, {}), m.rDft)
            assert.strict.deepStrictEqual(en.call(m.d, Object.create(null)), m.rDft)
        })

        it(`should read no key of a non-plain opt even when it has own keys when ${en.name}`, async function() {
            //spec §4 V4丙: opt給了而非一般物件時各鍵視為未給(不讀其屬性), 取預設
            let m = mark(en)
            let withKeys = (o) => Object.assign(o, { type: 'pow2', useOneTurn: false })
            let cases = [
                ['class instance', withKeys(new (class A {})())],
                ['array', withKeys([])],
                ['function', withKeys(() => 1)],
                ['Date', withKeys(new Date(0))],
                ['Map', withKeys(new Map())],
                ['object whose prototype is a hand-made prototype-less object', withKeys(Object.create(Object.create(null)))],
            ]
            for (let [label, o] of cases) {
                assert.strict.deepStrictEqual(en.call(m.d, o), m.rDft, label)
            }

            //存取器亦不被呼叫(讀了再丟棄亦不可): 非一般物件之opt各鍵(含debug與funLog)皆不讀取
            let nGet = 0
            let withGetters = (o) => {
                for (let k of ['type', 'useOneTurn', 'debug', 'funLog']) {
                    Object.defineProperty(o, k, {
                        get() {
                            nGet++
                            throw new Error('internal boom')
                        },
                        enumerable: true,
                        configurable: true,
                    })
                }
                return o
            }
            for (let [label, o] of [['class instance', new (class A {})()], ['array', []], ['function', () => 1]]) {
                assert.strict.deepStrictEqual(en.call(m.d, withGetters(o)), m.rDft, label)
            }
            assert.strict.deepStrictEqual(nGet, 0, 'no accessor of a non-plain opt may be called')
        })

        it(`should read opt.type of a plain object and give a different result for each enum value when ${en.name}`, async function() {
            //spec §3.4 S3: 列舉值'dft'與'pow2'皆為有效輸入, 且其結果不同(opt之鍵確實被讀取)
            let m = mark(en)
            assert.strict.deepStrictEqual(en.call(m.d, { type: 'dft' }), m.rDft)
            assert.strict.deepStrictEqual(en.call(m.d, { type: 'pow2' }), m.rPow2)
        })

        it(`should judge opt only by its prototype, not by Symbol.toStringTag, and still read its keys when ${en.name}`, async function() {
            //spec §4 V4: opt須為一般物件(原型為Object.prototype或null; 不讀Symbol.toStringTag); §3.6 O1
            let m = mark(en)

            //偽稱他種類之標籤: 原型為Object.prototype, 仍為一般物件, 其鍵照常讀取
            assert.strict.deepStrictEqual(en.call(m.d, { type: 'pow2', [Symbol.toStringTag]: 'Array' }), m.rPow2)

            //標籤之存取器不被呼叫(判型不讀Symbol.toStringTag)
            let nTag = 0
            let optTagGetter = {
                type: 'pow2',
                get [Symbol.toStringTag]() {
                    nTag++
                    return 'Object'
                },
            }
            assert.strict.deepStrictEqual(en.call(m.d, optTagGetter), m.rPow2)
            assert.strict.ok(nTag === 0, 'Symbol.toStringTag of opt must not be read')

            //標籤之存取器拋錯亦不影響(不讀即不拋)
            let optTagThrow = {
                type: 'pow2',
                get [Symbol.toStringTag]() {
                    throw new Error('internal boom')
                },
            }
            assert.strict.deepStrictEqual(en.call(m.d, optTagThrow), m.rPow2)

            //包裝一般物件之Proxy, 其get陷阱對Symbol鍵拋錯: 判型只依getPrototypeOf, 鍵只讀自有屬性描述子
            let optProxyTag = new Proxy({ type: 'pow2' }, {
                get(t, k, rcv) {
                    if (typeof k === 'symbol') {
                        throw new Error('internal boom')
                    }
                    return Reflect.get(t, k, rcv)
                },
            })
            assert.strict.deepStrictEqual(en.call(m.d, optProxyTag), m.rPow2)

            //arguments物件之原型為Object.prototype, 為一般物件
            let optArgs = (function() {
                return arguments
            })()
            optArgs.type = 'pow2'
            assert.strict.deepStrictEqual(en.call(m.d, optArgs), m.rPow2)

            //模組命名空間物件之原型為null, 為一般物件(以data URL模組取得自有鍵type)
            let optNs = await import('data:text/javascript,export const type = "pow2"')
            assert.strict.deepStrictEqual(en.call(m.d, optNs), m.rPow2)
        })

        it(`should accept plain objects of another realm and plain Proxies as opt, and ignore inherited keys, when ${en.name}`, async function() {
            //spec §4 V4: 他realm(vm新context)之一般物件亦為一般物件, 其鍵照常讀取; 只讀自有屬性(繼承之鍵不讀)
            let m = mark(en)
            assert.strict.deepStrictEqual(en.call(m.d, vm.runInNewContext(`({ type: 'pow2' })`)), m.rPow2)
            assert.strict.deepStrictEqual(en.call(m.d, vm.runInNewContext('Object.create(null)')), m.rDft)
            assert.strict.deepStrictEqual(en.call(m.d, new Proxy({ type: 'pow2' }, {})), m.rPow2)
            //他realm之Object.prototype帶有type: 一般物件繼承而來之鍵不被讀
            assert.strict.deepStrictEqual(en.call(m.d, vm.runInNewContext(`Object.prototype.type = 'pow2'; ({})`)), m.rDft)
        })

        it(`should treat objects whose prototype is neither Object.prototype nor null, and unreadable ones, as not given when ${en.name}`, async function() {
            //spec §4 V4,§3.6 O1: 原型非Object.prototype或null者非一般物件; 判型即拋錯(已撤銷之Proxy、getPrototypeOf陷阱拋錯)亦然; 皆視為未給, 其鍵不被讀
            let m = mark(en)
            let withType = (o) => Object.assign(o, { type: 'pow2' })

            //原型為手造之無原型物件(非他realm之原生Object原型)
            assert.strict.deepStrictEqual(en.call(m.d, withType(Object.create(Object.create(null)))), m.rDft)
            let protoFake = Object.create(null)
            protoFake.constructor = function Foo() {}
            assert.strict.deepStrictEqual(en.call(m.d, withType(Object.create(protoFake))), m.rDft)
            //原型為類別實例
            assert.strict.deepStrictEqual(en.call(m.d, withType(Object.create(new (class A {})()))), m.rDft)
            //已撤銷之Proxy
            let pr = Proxy.revocable({ type: 'pow2' }, {})
            pr.revoke()
            assert.strict.deepStrictEqual(en.call(m.d, pr.proxy), m.rDft)
            //getPrototypeOf陷阱拋錯
            let optProtoThrow = new Proxy({ type: 'pow2' }, {
                getPrototypeOf() {
                    throw new Error('internal boom')
                },
            })
            assert.strict.deepStrictEqual(en.call(m.d, optProtoThrow), m.rDft)
        })

        it(`should use the defaults when reading a key throws, and read each key only once, when ${en.name}`, async function() {
            //spec §4 V4,V11: 每個鍵只讀一次; 讀取拋錯(存取器、陷阱)之鍵視為未給, 取預設, 不報錯
            let m = mark(en)

            //存取器拋錯
            let optGetThrow = {
                get type() {
                    throw new Error('internal boom')
                },
            }
            assert.strict.deepStrictEqual(en.call(m.d, optGetThrow), m.rDft)

            //getOwnPropertyDescriptor陷阱拋錯之Proxy: 各鍵讀取拋錯, 全部取預設
            let optAllThrow = new Proxy({ type: 'pow2', useOneTurn: false }, {
                getOwnPropertyDescriptor() {
                    throw new Error('internal boom')
                },
            })
            assert.strict.deepStrictEqual(en.call(m.d, optAllThrow), m.rDft)

            //get陷阱拋錯者不影響(鍵不經get陷阱讀取)
            let optGetTrapThrow = new Proxy({ type: 'pow2' }, {
                get() {
                    throw new Error('internal boom')
                },
            })
            assert.strict.deepStrictEqual(en.call(m.d, optGetTrapThrow), m.rPow2)

            //存取器只被呼叫一次
            let n = 0
            let optOnce = {
                get type() {
                    n++
                    return 'pow2'
                },
            }
            assert.strict.deepStrictEqual(en.call(m.d, optOnce), m.rPow2)
            assert.strict.deepStrictEqual(n, 1)
        })

        let badTypes = [
            ['uppercase DFT', 'DFT'],
            ['abc', 'abc'],
            ['empty string', ''],
            ['number', 1],
            ['true', true],
            ['array', []],
            ['object', {}],
            ['String object', new String('dft')],
            ['Symbol', Symbol('t')],
            ['inherited name toString', 'toString'],
        ]
        for (let [label, v] of badTypes) {
            it(`should use the default dft for opt.type ${label} when ${en.name}`, async function() {
                //spec §2 K3,§3.4 S3: 給了而不在列舉內視為未給, 改用預設'dft'(type為一般鍵, 非K3例外之嚴格鍵), 不報錯
                let m = mark(en)
                assert.strict.deepStrictEqual(en.call(m.d, { type: v }), m.rDft)
            })
        }

        it(`should treat opt.type null and undefined as the default when ${en.name}`, async function() {
            //spec §4 V5: 鍵為undefined或null取預設
            let m = mark(en)
            assert.strict.deepStrictEqual(en.call(m.d, { type: null }), m.rDft)
            assert.strict.deepStrictEqual(en.call(m.d, { type: undefined }), m.rDft)
        })

        it(`should neither modify opt nor fail on a frozen opt when ${en.name}`, async function() {
            //spec §4 V9: 不改寫呼叫端之opt
            let m = mark(en)
            let opt = Object.freeze({ type: 'pow2' })
            assert.strict.deepStrictEqual(en.call(m.d, opt), m.rPow2)
            assert.strict.deepStrictEqual({ type: 'pow2' }, opt)
        })

        it(`should ignore undeclared opt keys when ${en.name}`, async function() {
            //spec §4 V7: 未宣告之鍵忽略(opt常整份轉傳)
            let m = mark(en)
            assert.strict.deepStrictEqual(en.call(m.d, { foo: 'bar' }), m.rDft)
        })

        it(`should output fixed-text warnings only when opt.debug is true when ${en.name}`, async function() {
            //spec §2 K3(opt.debug)與K9: debug須恰為true才警告; 警告為固定詞彙, 只含函數名、鍵名、種類描述與預設, 不含輸入值
            getOptReader.resetWarned()
            let m = mark(en)
            let msgs = []
            let funLog = (msg, info) => {
                msgs.push([msg, info])
            }
            let tag = `w-fft ${en.name}`

            //debug未給、非布林: 不警告
            assert.strict.deepStrictEqual(en.call(m.d, { type: 'SECRET-abc', funLog }), m.rDft)
            assert.strict.deepStrictEqual(en.call(m.d, { type: 'SECRET-abc', funLog, debug: 'true' }), m.rDft)
            assert.strict.deepStrictEqual(en.call(m.d, { type: 'SECRET-abc', funLog, debug: 1 }), m.rDft)
            assert.strict.deepStrictEqual(msgs, [])

            //debug為true: 警告一則(給了而無效, 改用預設)
            assert.strict.deepStrictEqual(en.call(m.d, { type: 'SECRET-abc', funLog, debug: true }), m.rDft)
            assert.strict.deepStrictEqual(msgs, [[`[${tag}] invalid opt.type: must be one of 'dft', 'pow2', using default 'dft'`, { fn: tag, reason: 'invalid', key: 'type' }]])
            assert.strict.ok(!msgs[0][0].includes('SECRET'), 'warning must not echo the input value')

            //讀取拋錯: reason為unreadable
            getOptReader.resetWarned()
            msgs.length = 0
            let optGetThrow = {
                debug: true,
                funLog,
                get type() {
                    throw new Error('SECRET-boom')
                },
            }
            assert.strict.deepStrictEqual(en.call(m.d, optGetThrow), m.rDft)
            assert.strict.deepStrictEqual(msgs, [[`[${tag}] invalid opt.type: must be one of 'dft', 'pow2', using default 'dft'`, { fn: tag, reason: 'unreadable', key: 'type' }]])
            assert.strict.ok(!msgs[0][0].includes('SECRET'))

            //有效值、未給、null: 不警告
            getOptReader.resetWarned()
            msgs.length = 0
            en.call(m.d, { type: 'pow2', funLog, debug: true })
            en.call(m.d, { funLog, debug: true })
            en.call(m.d, { type: null, funLog, debug: true })
            assert.strict.deepStrictEqual(msgs, [])

            //opt非一般物件: debug與funLog皆不被讀(其鍵視為未給), 不警告
            getOptReader.resetWarned()
            let optInst = Object.assign(new (class A {})(), { type: 'SECRET-abc', funLog, debug: true })
            assert.strict.deepStrictEqual(en.call(m.d, optInst), m.rDft)
            assert.strict.deepStrictEqual(msgs, [])
        })

        it(`should warn only once per process for the same key, whatever the reason or the funLog, when ${en.name}`, async function() {
            //spec(JSDoc opt.debug): 同一函數之同一鍵於同一行程只警告一次, 其後即使無效之原因不同或改用其他funLog亦不再輸出; 結果不受影響
            getOptReader.resetWarned()
            let m = mark(en)
            let l1 = []
            let l2 = []
            let optGetThrow = {
                debug: true,
                funLog: (msg, info) => l1.push(info.reason),
                get type() {
                    throw new Error('boom')
                },
            }
            assert.strict.deepStrictEqual(en.call(m.d, optGetThrow), m.rDft)
            assert.strict.deepStrictEqual(en.call(m.d, { debug: true, funLog: (msg, info) => l2.push(info.reason), type: 'abc' }), m.rDft)
            assert.strict.deepStrictEqual([l1, l2], [['unreadable'], []])
            getOptReader.resetWarned()
        })

    }

    for (let name of ['fft1d', 'ifft1d', 'fft2d', 'ifft2d']) {
        it(`should ignore opt.useOneTurn when ${name}`, async function() {
            //spec §4 V7: useOneTurn非此函數宣告之鍵, 忽略(不檢測)
            let en = entries.find((v) => v.name === name)
            let d = shapes[en.shape].build(numVals)
            assert.strict.deepStrictEqual(en.call(d), en.call(d, { useOneTurn: 'n' }))
        })
    }

})


describe(`opt.useOneTurn`, function() {

    let ens = entries.filter((v) => v.hasOneTurn)

    //判別用呼叫: 此組資料與帶通下useOneTurn為true與false之結果不同(週期(n-1)*dt與n*dt), 故opt之useOneTurn有無被讀取可由結果分辨
    let arr8 = [1, 2, 3, 4, 5, 6, 7, 8]
    let mat44 = [
        [0, 1, 2, 3],
        [1, 2, 3, 4],
        [2, 3, 4, 5],
        [3, 4, 5, 6],
    ]
    let ots = {
        spectrum1d: (opt) => wf.spectrum1d(arr8, 1, opt),
        spectrum2d: (opt) => wf.spectrum2d(mat44, 1, opt),
        filter1d: (opt) => wf.filter1d(arr8, 1, 0, 0.27, opt),
        filter2d: (opt) => wf.filter2d(mat44, 1, 0, 0.3, opt),
    }
    let markOt = (name) => {
        let f = ots[name]
        let rTrue = f({ useOneTurn: true })
        let rFalse = f({ useOneTurn: false })
        //前提: true與false之輸出不同, 否則以結果無法分辨opt之useOneTurn是否被讀取
        assert.strict.ok(JSON.stringify(rTrue) !== JSON.stringify(rFalse), 'discriminating data: useOneTurn true and false outputs must differ')
        return { f, rTrue, rFalse }
    }

    //spec §3.3 B1: 只收true/false; 給了而無效視為未給, 改用預設true(K3; useOneTurn為一般鍵, 非K3例外之嚴格鍵; 舊版以真值判定, 'n'等同true, 1.0.34起拋錯, 本版起取預設)
    let badBools = [
        ['string true', 'true'],
        ['string false', 'false'],
        ['string TRUE', 'TRUE'],
        ['string n', 'n'],
        ['string y', 'y'],
        ['string 1', '1'],
        ['string 0', '0'],
        ['empty string', ''],
        ['number 1', 1],
        ['number 0', 0],
        ['NaN', NaN],
        ['empty array', []],
        ['object', {}],
        ['BigInt', 10n],
        ['Boolean object', new Boolean(false)],
        ['Symbol', Symbol('b')],
        ['function', () => true],
    ]

    for (let en of ens) {

        let d = shapes[en.shape].build(numVals)

        for (let [label, v] of badBools) {
            it(`should use the default true for opt.useOneTurn ${label} when ${en.name} in both dft and pow2`, async function() {
                let m = markOt(en.name)
                for (let type of types) {
                    let rDef = en.call(d, { type })
                    assert.strict.deepStrictEqual(en.call(d, { type, useOneTurn: v }), rDef)
                    assert.strict.deepStrictEqual(en.call(d, { type, useOneTurn: true }), rDef)
                }
                assert.strict.deepStrictEqual(m.f({ useOneTurn: v }), m.rTrue)
            })
        }

        it(`should treat opt.useOneTurn null and undefined as the default true when ${en.name}`, async function() {
            //spec §4 V5: 鍵為undefined或null取預設(true)
            let m = markOt(en.name)
            assert.strict.deepStrictEqual(m.f(), m.rTrue)
            assert.strict.deepStrictEqual(m.f({ useOneTurn: null }), m.rTrue)
            assert.strict.deepStrictEqual(m.f({ useOneTurn: undefined }), m.rTrue)
        })

        it(`should accept true and false for opt.useOneTurn and give different results when ${en.name}`, async function() {
            let m = markOt(en.name)
            assert.strict.deepStrictEqual(m.f({ useOneTurn: true }), m.rTrue)
            assert.strict.deepStrictEqual(m.f({ useOneTurn: false }), m.rFalse)
        })

        it(`should read no useOneTurn from a non-plain opt, and use the default when reading throws, when ${en.name}`, async function() {
            //spec §4 V4丙,V11: 非一般物件之opt各鍵視為未給; 讀取拋錯之鍵視為未給, 取預設; 每鍵只讀一次
            let m = markOt(en.name)
            assert.strict.deepStrictEqual(m.f(Object.assign(new (class A {})(), { useOneTurn: false })), m.rTrue)
            assert.strict.deepStrictEqual(m.f(Object.assign([], { useOneTurn: false })), m.rTrue)
            assert.strict.deepStrictEqual(m.f(vm.runInNewContext(`({ useOneTurn: false })`)), m.rFalse)
            assert.strict.deepStrictEqual(m.f(vm.runInNewContext(`Object.prototype.useOneTurn = false; ({})`)), m.rTrue)
            assert.strict.deepStrictEqual(m.f({
                get useOneTurn() {
                    throw new Error('internal boom')
                },
            }), m.rTrue)
            let n = 0
            let optOnce = {
                get useOneTurn() {
                    n++
                    return false
                },
            }
            assert.strict.deepStrictEqual(m.f(optOnce), m.rFalse)
            assert.strict.deepStrictEqual(n, 1)
        })

        it(`should output a fixed-text warning for an invalid opt.useOneTurn only when opt.debug is true when ${en.name}`, async function() {
            //spec §2 K3(opt.debug)與K9: 警告為固定詞彙, 不含輸入值
            getOptReader.resetWarned()
            let m = markOt(en.name)
            let msgs = []
            let funLog = (msg, info) => {
                msgs.push([msg, info])
            }
            let tag = `w-fft ${en.name}`
            assert.strict.deepStrictEqual(m.f({ useOneTurn: 'SECRET-n', funLog }), m.rTrue)
            assert.strict.deepStrictEqual(msgs, [])
            assert.strict.deepStrictEqual(m.f({ useOneTurn: 'SECRET-n', funLog, debug: true }), m.rTrue)
            assert.strict.deepStrictEqual(msgs, [[`[${tag}] invalid opt.useOneTurn: must be a boolean, using default true`, { fn: tag, reason: 'invalid', key: 'useOneTurn' }]])
            assert.strict.ok(!msgs[0][0].includes('SECRET'), 'warning must not echo the input value')
            getOptReader.resetWarned()
            msgs.length = 0
            m.f({ useOneTurn: false, funLog, debug: true })
            m.f({ useOneTurn: null, funLog, debug: true })
            assert.strict.deepStrictEqual(msgs, [])
        })

    }

    it(`should use period (n-1)*dt for true and n*dt for false when spectrum1d`, async function() {
        //spec: useOneTurn=true週期(n-1)*dt, false週期n*dt; 8點, dt=2 => df=1/14 或 1/16
        let arr = [1, 2, 3, 4, 5, 6, 7, 8]
        let rt = wf.spectrum1d(arr, 2, { useOneTurn: true })
        let rf = wf.spectrum1d(arr, 2, { useOneTurn: false })
        assert.strict.deepStrictEqual(1 / 14, rt[1].freq)
        assert.strict.deepStrictEqual(1 / 16, rf[1].freq)
    })

    it(`should use period (len-1)*dt for true and len*dt for false when spectrum2d`, async function() {
        //spec: 各軸點數m=4,n=4, dt=1 => true: dfRow=1/3, dfCol=1/3; false: dfRow=1/4, dfCol=1/4
        let mat = shapes['2dq'].build(numVals)
        let rt = wf.spectrum2d(mat, 1, { useOneTurn: true })
        let rf = wf.spectrum2d(mat, 1, { useOneTurn: false })
        assert.strict.deepStrictEqual(1 / 3, rt[0][1].freqCol)
        assert.strict.deepStrictEqual(1 / 4, rf[0][1].freqCol)
        assert.strict.deepStrictEqual(1 / 3, rt[1][0].freqRow)
        assert.strict.deepStrictEqual(1 / 4, rf[1][0].freqRow)
    })

    it(`should change the passband mask between true and false when filter1d`, async function() {
        //spec: 8點, dt=1, 帶通0~0.27: true時bin2頻率2/7=0.2857>0.27被濾除, false時bin2頻率2/8=0.25通過
        let arr = [1, 2, 3, 4, 5, 6, 7, 8]
        let rt = wf.filter1d(arr, 1, 0, 0.27, { useOneTurn: true })
        let rf = wf.filter1d(arr, 1, 0, 0.27, { useOneTurn: false })
        let maxdiff = Math.max(...rt.map((v, i) => Math.abs(v - rf[i])))
        assert.strict.ok(maxdiff > 0.1)
    })

    it(`should change the passband mask between true and false when filter2d`, async function() {
        //spec: 4x4, dt=1, 徑向帶通0~0.3: true時df=1/3, bin(1,0)頻率0.333>0.3被濾除, 只剩直流=全矩陣平均3; false時df=1/4, bin(1,0)頻率0.25通過, 輸出不再恆為3
        let mat = [
            [0, 1, 2, 3],
            [1, 2, 3, 4],
            [2, 3, 4, 5],
            [3, 4, 5, 6],
        ]
        let rt = wf.filter2d(mat, 1, 0, 0.3, { useOneTurn: true })
        let rf = wf.filter2d(mat, 1, 0, 0.3, { useOneTurn: false })
        assertClose(rt, mat.map((row) => row.map(() => 3)), 1e-9)
        assert.strict.deepStrictEqual(rf.map((row) => row.length), [4, 4, 4, 4])
        assert.strict.ok(rf.some((row) => row.some((v) => Math.abs(v - 3) > 0.5)))
    })

})


describe(`numeric string input equals numeric input (K4 headline)`, function() {

    it(`should return DC component 10 when fft1d([1,'2',3,4]) with type='pow2'`, async function() {
        //spec §2 K4: 舊版pow2以字串串接, 直流分量為28, 正解為10
        let res = wf.fft1d([1, '2', 3, 4], { type: 'pow2' })
        assert.strict.deepStrictEqual([10, 0], res[0])
        assert.strict.deepStrictEqual(wf.fft1d([1, 2, 3, 4], { type: 'pow2' }), res)
    })

    it(`should return DC component 10 when fft1d([1,'2',3,4]) with type='dft'`, async function() {
        let res = wf.fft1d([1, '2', 3, 4])
        assert.strict.deepStrictEqual([10, 0], res[0])
        assert.strict.deepStrictEqual(wf.fft1d([1, 2, 3, 4]), res)
    })

    it(`should not treat '', null, true as 0 or 1 when fft1d with type='pow2'`, async function() {
        //spec §2 K5與§3.2 N2: 舊版pow2把''、null當0、true當1; 現須throw
        for (let v of ['', null, true]) {
            expectInvalid(() => wf.fft1d([1, v, 3, 4], { type: 'pow2' }), 'invalid arr[1]: must be a valid number')
        }
    })

})
