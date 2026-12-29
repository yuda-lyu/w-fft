import assert from 'assert'
import wf from '../src/WFft.mjs'


//規格: 本套件規則帳本R-NORM-01(兩分量之平方和開根號)
//  spectrum1d,spectrum2d之ampl為複數模sqrt(real²+imag²); filter2d以徑向頻率sqrt(fRow²+fCol²)判斷是否通過
//  平方之中間值溢位或下溢時, 結果仍須為該模之值(模本身超出浮點範圍者才為Infinity)
//下列期望值皆由定義推得, 不經被測函數: 4點[v,w,-v,-w]之X[1]=2v-2w*i, 故其模為2*sqrt(v²+w²)


//u為尺度; 平方溢位之界線為分量2^512, 平方失去精度之界線為分量2^-511, 各取界線兩側
let scales = [
    ['1e155 (square overflows)', 1e155],
    ['1e-200 (square underflows to 0)', 1e-200],
    ['1e300', 1e300],
    ['1e-300', 1e-300],
    ['2^511 (2^512 after the transform, just above the upper limit)', 2 ** 511],
    ['2^510 (just below the upper limit)', 2 ** 510],
    ['2^-513 (2^-512 after the transform, just below the lower limit)', 2 ** -513],
    ['2^-511 (just above the lower limit)', 2 ** -511],
    ['1', 1],
]


describe(`ampl keeps the full floating-point range (spectrum1d, spectrum2d)`, function() {

    for (let [label, u] of scales) {
        for (let type of ['dft', 'pow2']) {

            it(`should return ampl 2|v| for [v,0,-v,0] and 10u for [3u,4u,-3u,-4u] when spectrum1d at scale ${label} (type=${type})`, async function() {

                //spec: ampl=sqrt(real²+imag²); 單一分量者即其絕對值, 逐位相等
                for (let v of [u, -u]) {
                    let r = wf.spectrum1d([v, 0, -v, 0], 1, { type })
                    assert.strict.deepStrictEqual(r.length, 2)
                    assert.strict.deepStrictEqual([r[1].real, Math.abs(r[1].imag), r[1].ampl], [2 * v, 0, 2 * u])
                    let q = wf.spectrum1d([0, v, 0, -v], 1, { type })
                    assert.strict.deepStrictEqual([Math.abs(q[1].real), q[1].imag, q[1].ampl], [0, -2 * v, 2 * u])
                }

                //兩分量皆非0: 3-4-5三角形
                let t = wf.spectrum1d([3 * u, 4 * u, -3 * u, -4 * u], 1, { type })
                assert.strict.deepStrictEqual([t[1].real, t[1].imag], [6 * u, -8 * u])
                assert.strict.ok(Math.abs(t[1].ampl / (10 * u) - 1) < 1e-15, `ampl=${t[1].ampl}`)
            })

            it(`should return ampl 8|v| and 40u in both directions when spectrum2d at scale ${label} (type=${type})`, async function() {

                //spec: 各列相同之4×4矩陣, X[0][1]為4倍之一維X[1]; 轉置後為X[1][0]
                let rows = (x) => [x, x, x, x].map((row) => row.slice())
                let trans = (mat) => mat[0].map((_, j) => mat.map((row) => row[j]))
                let a = rows([u, 0, -u, 0])
                let b = rows([3 * u, 4 * u, -3 * u, -4 * u])
                for (let [mat, i, j] of [[a, 0, 1], [trans(a), 1, 0]]) {
                    let r = wf.spectrum2d(mat, 1, { type })
                    assert.strict.deepStrictEqual(r.map((row) => row.length), [2, 2])
                    assert.strict.deepStrictEqual([r[i][j].real, r[i][j].ampl], [8 * u, 8 * u])
                }
                for (let [mat, i, j] of [[b, 0, 1], [trans(b), 1, 0]]) {
                    let r = wf.spectrum2d(mat, 1, { type })
                    assert.strict.ok(Math.abs(r[i][j].ampl / (40 * u) - 1) < 1e-15, `ampl=${r[i][j].ampl}`)
                }
            })

        }
    }

    it(`should return Infinity only when the modulus itself is beyond the floating-point range, and 0 for a zero bin`, async function() {

        //spec: real與imag皆為有限數而模超出範圍者為Infinity; 全0輸入之模為0
        let r = wf.spectrum1d([8e307, 8e307, -8e307, -8e307], 1)
        assert.strict.deepStrictEqual([r[1].real, r[1].imag, r[1].ampl], [1.6e308, -1.6e308, Infinity])
        let z = wf.spectrum1d([0, 0, 0, 0], 1)
        assert.strict.deepStrictEqual(z.map((v) => v.ampl), [0, 0])
    })

})


describe(`filter2d judges the radial frequency over the full floating-point range`, function() {

    //2×2, useOneTurn為false: df=1/(2*dt); bin(1,0)與(0,1)之徑向頻率為df, bin(1,1)為sqrt(2)*df
    //mat=[[1,2],[3,5]]之X=[[11,-3],[-5,1]], 平均11/4
    let opt = { useOneTurn: false }
    let mat = [[1, 2], [3, 5]]
    let dc = [[2.75, 2.75], [2.75, 2.75]]
    let noDiag = [[0.75, 2.25], [3.25, 4.75]] //只濾除bin(1,1): 減去[[1,-1],[-1,1]]/4

    let assertMat = (got, exp) => {
        assert.strict.deepStrictEqual(got.map((row) => row.length), [2, 2])
        assert.strict.ok(got.every((row, i) => row.every((v, j) => Math.abs(v - exp[i][j]) < 1e-12)), JSON.stringify(got))
    }

    for (let [label, df] of [
        ['5e154 (square overflows)', 5e154],
        ['5e-166 (square underflows to 0)', 5e-166],
        ['2^512 (just above the upper limit)', 2 ** 512],
        ['2^511 (just below the upper limit)', 2 ** 511],
        ['2^-512 (just below the lower limit)', 2 ** -512],
        ['2^-511 (at the lower limit)', 2 ** -511],
        ['1.3*2^-537 (square keeps less than one significant bit)', 1.3 * 2 ** -537],
        ['1', 1],
    ]) {
        for (let type of ['dft', 'pow2']) {
            it(`should pass exactly the bins inside the band when df=${label} (type=${type})`, async function() {

                //spec: hzStart<=徑向頻率<=hzEnd者通過; 'pow2'補零為4×4, 此處以4×4之資料使兩種type同點數
                let dt = 1 / df / 2
                if (type === 'dft') {
                    assertMat(wf.filter2d(mat, dt, 0, 0, opt), dc)
                    assertMat(wf.filter2d(mat, dt, 0, 1.03 * df, opt), noDiag)
                    assertMat(wf.filter2d(mat, dt, 0, 1.5 * df, opt), mat)
                    assertMat(wf.filter2d(mat, dt, 0.97 * df, 1.5 * df, opt), mat.map((row, i) => row.map((v, j) => v - dc[i][j])))
                    return
                }
                let m4 = [[1, 2, 0, 4], [3, 5, 1, 0], [2, 2, 7, 1], [0, 1, 1, 6]]
                let mean = m4.flat().reduce((s, v) => s + v, 0) / 16
                let o = { useOneTurn: false, type }
                let r0 = wf.filter2d(m4, dt / 2, 0, 0, o)
                assert.strict.deepStrictEqual(r0.map((row) => row.length), [4, 4, 4, 4])
                assert.strict.ok(r0.flat().every((v) => Math.abs(v - mean) < 1e-12), 'DC only')
                let r1 = wf.filter2d(m4, dt / 2, 0, 3 * df, o) //最大徑向頻率為sqrt(8)*df
                assert.strict.ok(r1.flat().every((v, i) => Math.abs(v - m4.flat()[i]) < 1e-12), 'all pass')
            })
        }
    }

    it(`should agree with filter1d when the frequencies are the same`, async function() {

        //spec: 同一dt與帶通下, 只沿一個方向變化之矩陣與一維之結果相同
        for (let [dt, hzEnd] of [[1e-155, 1e156], [1e165, 0]]) {
            let r1 = wf.filter1d([1, 2], dt, 0, hzEnd, opt)
            let r2 = wf.filter2d([[1, 2], [1, 2]], dt, 0, hzEnd, opt)
            assertMat(r2, [r1, r1])
        }
        assert.strict.deepStrictEqual(wf.filter1d([1, 2], 1e-155, 0, 1e156, opt), [1, 2])
        assert.strict.deepStrictEqual(wf.filter1d([1, 2], 1e165, 0, 0, opt), [1.5, 1.5])
    })

    it(`should filter out a bin whose radial frequency is beyond the floating-point range`, async function() {

        //spec: df約1.7e308時, bin(1,0)與(0,1)之頻率仍為有限數而通過; bin(1,1)約2.4e308, 大於任何有限之hzEnd, 不通過
        let res = wf.filter2d(mat, 1 / 1.7e308, 0, Number.MAX_VALUE)
        assertMat(res, noDiag)
    })

})
