import assert from 'assert'
import _norm2 from '../src/_norm2.mjs'
import { mkRnd } from './tools/dftCases.mjs'


//規格: 本套件規則帳本R-NORM-01, 內部函數_norm2(a,b)為sqrt(a²+b²)
//  一般範圍(平方和為有限數且不小於2^-1022)照原式計算, 與Math.sqrt(a**2+b**2)逐位相同
//  平方和為Infinity, 或小於2^-1022(失去精度)而兩分量不全為0時, 改以Math.hypot計算


describe(`_norm2`, function() {

    //val, 指數為e之亂數, 帶正負號
    let mkVal = (rnd) => (e) => (rnd() < 0 ? -1 : 1) * (1.5 + rnd()) * 2 ** e

    it(`should be bit-identical to Math.sqrt(a**2+b**2) when the sum of squares is finite and not below 2^-1022`, async function() {

        //spec R-NORM-01: 一般範圍之結果逐位不變; 指數涵蓋整個範圍, 並於兩端界線附近加密
        let val = mkVal(mkRnd(1803))
        let n = 0
        for (let e = -512; e <= 511; e += (e < -505 || e > 505 ? 1 : 8)) {
            for (let k = 0; k < 200; k++) {
                let a = val(e)
                let b = val(e - (k % 5))
                let s = a ** 2 + b ** 2
                if (s >= 2 ** -1022 && s < Infinity) {
                    n++
                    assert.strict.ok(_norm2(a, b) === Math.sqrt(s), `a=${a}, b=${b}`)
                }
            }
        }
        assert.strict.ok(n > 20000, `number of compared pairs: ${n}`)
    })

    it(`should still use the original formula when the sum of squares is exactly 2^-1022`, async function() {

        //spec R-NORM-01.1: 界線2^-1022本身屬一般範圍; a略小於2^-511而b之平方為最小次正規數, 兩者平方和恰為2^-1022
        let a = 2 ** -511 * (1 - 2 ** -53)
        let b = 2 ** -537
        assert.strict.ok(a < 2 ** -511 && a ** 2 + b ** 2 === 2 ** -1022, 'premise')
        assert.strict.deepStrictEqual([_norm2(a, b), _norm2(b, -a)], [2 ** -511, 2 ** -511])
    })

    it(`should return |v| exactly for a single non-zero component of any magnitude`, async function() {

        //spec R-NORM-01: sqrt(v²+0²)=|v|; 含平方溢位、下溢與次正規數
        let val = mkVal(mkRnd(1804))
        for (let e = -1074; e <= 1022; e++) {
            for (let k = 0; k < 20; k++) {
                let v = val(e)
                assert.strict.ok(_norm2(v, 0) === Math.abs(v), `(${v}, 0)`)
                assert.strict.ok(_norm2(0, v) === Math.abs(v), `(0, ${v})`)
            }
        }
        for (let v of [5e-324, Number.MAX_VALUE, 2 ** -511, 2 ** 512]) {
            assert.strict.deepStrictEqual([_norm2(v, 0), _norm2(0, -v)], [v, v])
        }
    })

    it(`should return 5u for (3u, 4u) at any scale u`, async function() {

        //spec R-NORM-01: 3-4-5三角形, 相對誤差至多數個末位
        for (let e = -1060; e <= 1020; e++) {
            let u = 2 ** e
            let r = _norm2(3 * u, -4 * u)
            assert.strict.ok(Math.abs(r / (5 * u) - 1) < 1e-15, `u=2^${e}: ${r}`)
        }
    })

    it(`should return 0 for two zeros, Infinity when the modulus is beyond the range, and leave NaN and Infinity as before`, async function() {

        //spec R-NORM-01: 皆為0者為0; 模超出浮點範圍者為Infinity; 含NaN者仍為NaN(同原式)
        assert.strict.deepStrictEqual([_norm2(0, 0), _norm2(-0, 0), _norm2(-0, -0)], [0, 0, 0])
        assert.strict.deepStrictEqual(_norm2(1.7e308, 1.7e308), Infinity)
        for (let [a, b] of [[NaN, 0], [0, NaN], [NaN, 1e200], [Infinity, NaN], [Infinity, 1], [1, -Infinity]]) {
            assert.strict.deepStrictEqual(_norm2(a, b), Math.sqrt(a ** 2 + b ** 2), `(${a}, ${b})`)
        }
    })

})
