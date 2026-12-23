import assert from 'assert'
import { spawnSync } from 'child_process'
import ml from 'ml-fft'
import wf from '../src/WFft.mjs'
import { refDft, refDft2, refImpulse } from './tools/dftRef.mjs'
import { lens1d, shapes2d, mkRnd, cases1d, cases2d } from './tools/dftCases.mjs'


//'dft'核心(_dftLines, 經公開函數呼叫)之驗證
//spec(fft1d/fft2d/ifft1d/ifft2d JSDoc opt.type): 'dft'為對任意n點(m×n點)做真實DFT, 不補零; ifft已正規化(除以點數), 只取實部
//參考解: test/tools/dftRef.mjs, 直接依定義之O(n²) DFT(整數取餘化簡角度, 補償加總), 不經任何FFT函式庫
//誤差: 輸出各元素差之最大模, 除以參考解輸出之最大模(相對誤差), 須<=1e-13


//tol, 相對誤差上限
let tol = 1e-13


//errCplx, got為[[re,im],...], ref為[reArr,imArr], 回傳相對誤差; 長度不符或有非有限數時回傳Infinity
function errCplx(got, ref) {
    let [er, ei] = ref
    if (!Array.isArray(got) || got.length !== er.length) {
        return Infinity
    }
    let d = 0
    let s = 0
    for (let k = 0; k < er.length; k++) {
        if (got[k].length !== 2 || !Number.isFinite(got[k][0]) || !Number.isFinite(got[k][1])) {
            return Infinity
        }
        d = Math.max(d, Math.hypot(got[k][0] - er[k], got[k][1] - ei[k]))
        s = Math.max(s, Math.hypot(er[k], ei[k]))
    }
    return s === 0 ? d : d / s
}


//errReal, got與ref皆為number陣列, 回傳相對誤差
function errReal(got, ref) {
    if (!Array.isArray(got) || got.length !== ref.length) {
        return Infinity
    }
    let d = 0
    let s = 0
    for (let k = 0; k < ref.length; k++) {
        if (!Number.isFinite(got[k])) {
            return Infinity
        }
        d = Math.max(d, Math.abs(got[k] - ref[k]))
        s = Math.max(s, Math.abs(ref[k]))
    }
    return s === 0 ? d : d / s
}


//flat2, m×n之[re,im]矩陣攤平為n個[re,im]; flatRef, [reMat,imMat]攤平為[reArr,imArr]
let flat2 = (mat) => mat.flat()
let flatRef = ([er, ei]) => [er.flat(), ei.flat()]


//assertShape2, 二維輸出須為m列, 各列n個元素
function assertShape2(got, m, n) {
    assert.strict.deepStrictEqual(got.length, m)
    for (let row of got) {
        assert.strict.deepStrictEqual(row.length, n)
    }
}


let num = (mat) => mat.map((row) => row.map(Number))
let zeros = (m, n) => Array.from({ length: m }, () => new Array(n).fill(0))


//refSep2, 二維參考解之可分離形式(逐列再逐行套refDft), 供大形狀使用(直接依定義之refDft2為O(m²n²))
function refSep2(re, im, sign = -1) {
    let m = re.length
    let n = re[0].length
    let rows = re.map((r, i) => refDft(r, im[i], sign))
    let cols = Array.from({ length: n }, (_, j) => refDft(rows.map((r) => r[0][j]), rows.map((r) => r[1][j]), sign))
    let mk = (k) => Array.from({ length: m }, (_, i) => Array.from({ length: n }, (_, j) => cols[j][k][i]))
    return [mk(0), mk(1)]
}


//ref2, 二維參考解: 元素數不大者直接依定義, 大者用可分離形式
let ref2 = (re, im, sign) => (re.length * re[0].length <= 600 ? refDft2(re, im, sign) : refSep2(re, im, sign))


//expected1d, 一維案例之參考解: 脈衝用解析解, 其餘依定義
function expected1d(name, x) {
    if (name.startsWith('impulse@')) {
        let p = Number(name.slice(8))
        return refImpulse(x.length, p, 3)
    }
    return refDft(x.map(Number), new Array(x.length).fill(0))
}


//expected2d, 二維案例之參考解: 脈衝用解析解(兩軸解析解之積), 其餘依定義
function expected2d(name, x) {
    let m = x.length
    let n = x[0].length
    if (name.startsWith('impulse@')) {
        let [pi, pj] = name.slice(8).split(',').map(Number)
        let [ar, ai] = refImpulse(m, pi, 3)
        let [br, bi] = refImpulse(n, pj, 1)
        return [
            ar.map((v, i) => br.map((w, j) => v * w - ai[i] * bi[j])),
            ar.map((v, i) => br.map((w, j) => v * bi[j] + ai[i] * w)),
        ]
    }
    return ref2(num(x), zeros(m, n))
}


describe(`dft core (type='dft') against the definition`, function() {

    describe(`reference solution self-check`, function() {

        it(`should give the known 4-point DFT of [1,2,3,4] from refDft`, async function() {

            //spec(定義): X[k]=Σ x[j]*exp(-i*2πjk/n), [1,2,3,4]之X=[10, -2+2i, -2, -2-2i]
            let [er, ei] = refDft([1, 2, 3, 4], [0, 0, 0, 0])
            assert.strict.ok(errReal(er, [10, -2, -2, -2]) < 1e-15)
            assert.strict.ok(errReal(ei, [0, 2, 0, -2]) < 1e-15)
        })

        it(`should agree between refDft2 (direct) and the separable form for a 7x11 matrix`, async function() {

            //spec(定義): 二維DFT可分離, 兩種參考解須一致
            let rnd = mkRnd(5)
            let re = Array.from({ length: 7 }, () => Array.from({ length: 11 }, () => rnd()))
            let a = flatRef(refDft2(re, zeros(7, 11)))
            let b = flatRef(refSep2(re, zeros(7, 11)))
            assert.strict.ok(errReal(a[0], b[0]) < 1e-14)
            assert.strict.ok(errReal(a[1], b[1]) < 1e-14)
        })

    })

    describe(`fft1d with every listed length and input type`, function() {

        for (let n of lens1d) {
            it(`should equal the definition of the ${n}-point DFT for constant, impulse, frequency, alternating, huge-tiny, numeric-string and random inputs`, async function() {

                //spec: 'dft'為真實n點DFT(不補零), 任意長度
                for (let { name, x } of cases1d(n)) {
                    let r = wf.fft1d(x)
                    let e = errCplx(r, expected1d(name, x))
                    assert.strict.ok(e <= tol, `n=${n} ${name}: relative error ${e}`)
                }
            })
        }

    })

    describe(`ifft1d with every listed length`, function() {

        for (let n of lens1d) {
            it(`should equal the real part of the definition of the ${n}-point inverse DFT`, async function() {

                //spec: x[j]=(1/n)Σ X[k]*exp(+i*2πjk/n)之實部; X為不具共軛對稱之複數亂數, 故實部非自明
                for (let seed of [21, 22]) {
                    let rnd = mkRnd(seed * 101 + n)
                    let Xr = Array.from({ length: n }, () => rnd())
                    let Xi = Array.from({ length: n }, () => rnd())
                    let r = wf.ifft1d(Xr.map((v, k) => [v, Xi[k]]))
                    let [er] = refDft(Xr, Xi, 1)
                    let e = errReal(r, er.map((v) => v / n))
                    assert.strict.ok(e <= tol, `n=${n} seed=${seed}: relative error ${e}`)
                }
            })

            it(`should restore x when ifft1d(fft1d(x)) for every input type of length ${n}`, async function() {

                //spec: ifft已正規化(除以點數), round-trip可還原原訊號
                for (let { name, x } of cases1d(n)) {
                    let r = wf.ifft1d(wf.fft1d(x))
                    let e = errReal(r, x.map(Number))
                    assert.strict.ok(e <= tol, `n=${n} ${name}: relative error ${e}`)
                }
            })
        }

    })

    describe(`fft2d / ifft2d with every listed shape and input type`, function() {

        for (let [m, n] of shapes2d) {
            it(`should equal the definition of the ${m}x${n} DFT for constant, impulse, frequency, alternating, huge-tiny, numeric-string and random inputs`, async function() {

                //spec: 'dft'為真實m×n點DFT(對齊MATLAB fft2), 不補零, 輸出尺寸同輸入
                for (let { name, x } of cases2d(m, n)) {
                    let r = wf.fft2d(x)
                    assertShape2(r, m, n)
                    let e = errCplx(flat2(r), flatRef(expected2d(name, x)))
                    assert.strict.ok(e <= tol, `${m}x${n} ${name}: relative error ${e}`)
                }
            })

            it(`should equal the real part of the definition of the ${m}x${n} inverse DFT`, async function() {

                //spec: x[i][j]=(1/(mn))Σ X[p][q]*exp(+i*2π(ip/m+jq/n))之實部
                let rnd = mkRnd(31 * m + n)
                let Xr = Array.from({ length: m }, () => Array.from({ length: n }, () => rnd()))
                let Xi = Array.from({ length: m }, () => Array.from({ length: n }, () => rnd()))
                let r = wf.ifft2d(Xr.map((row, i) => row.map((v, j) => [v, Xi[i][j]])))
                assertShape2(r, m, n)
                let [er] = ref2(Xr, Xi, 1)
                let e = errReal(r.flat(), er.flat().map((v) => v / (m * n)))
                assert.strict.ok(e <= tol, `${m}x${n}: relative error ${e}`)
            })

            it(`should restore x when ifft2d(fft2d(x)) for every input type of shape ${m}x${n}`, async function() {

                //spec: ifft已正規化, round-trip可還原原矩陣
                for (let { name, x } of cases2d(m, n)) {
                    let r = wf.ifft2d(wf.fft2d(x))
                    assertShape2(r, m, n)
                    let e = errReal(r.flat(), num(x).flat())
                    assert.strict.ok(e <= tol, `${m}x${n} ${name}: relative error ${e}`)
                }
            })
        }

        it(`should treat numeric strings the same as the numbers for 1D and 2D input`, async function() {

            //spec(輸入參數之檢測機制 K4): 數字字串轉換後才使用, 結果與數值輸入逐位相同
            let x = cases1d(101).find((c) => c.name === 'strings').x
            assert.strict.deepStrictEqual(wf.fft1d(x), wf.fft1d(x.map(Number)))
            let mat = cases2d(7, 11).find((c) => c.name === 'strings').x
            assert.strict.deepStrictEqual(wf.fft2d(mat), wf.fft2d(num(mat)))
        })

    })

    describe(`invariants of the 1D transform`, function() {

        let rndArr = (seed, n) => {
            let rnd = mkRnd(seed)
            return Array.from({ length: n }, () => rnd())
        }
        let toRef = (X) => [X.map((v) => v[0]), X.map((v) => v[1])]

        for (let n of lens1d) {
            it(`should be linear, keep Parseval, have conjugate symmetry and only change phase under circular shift for n=${n}`, async function() {

                let x = rndArr(301 + n, n)
                let y = rndArr(907 + n, n)
                let X = wf.fft1d(x)
                let Y = wf.fft1d(y)

                //線性: DFT(2.5x-3y)=2.5*DFT(x)-3*DFT(y)
                let Z = wf.fft1d(x.map((v, j) => 2.5 * v - 3 * y[j]))
                let eLin = errCplx(Z, toRef(X.map((v, k) => [2.5 * v[0] - 3 * Y[k][0], 2.5 * v[1] - 3 * Y[k][1]])))
                assert.strict.ok(eLin <= tol, `linearity n=${n}: ${eLin}`)

                //Parseval: Σ|x|²=(1/n)Σ|X|²
                let a = x.reduce((s, v) => s + v * v, 0)
                let b = X.reduce((s, v) => s + v[0] * v[0] + v[1] * v[1], 0) / n
                assert.strict.ok(Math.abs(a - b) <= tol * a, `Parseval n=${n}: ${a} vs ${b}`)

                //實數輸入之共軛對稱: X[(n-k) mod n]=conj(X[k])
                let eSym = errCplx(X, toRef(X.map((v, k) => [X[(n - k) % n][0], -X[(n - k) % n][1]])))
                assert.strict.ok(eSym <= tol, `symmetry n=${n}: ${eSym}`)

                //循環平移只改相位: y[j]=x[(j-s) mod n] => Y[k]=X[k]*exp(-i*2πsk/n), 故|Y[k]|=|X[k]|
                let s = Math.floor(n / 3) + 1
                let S = wf.fft1d(x.map((v, j) => x[((j - s) % n + n) % n]))
                let ph = X.map((v, k) => {
                    let ang = -2 * Math.PI * ((s * k) % n) / n
                    let c = Math.cos(ang)
                    let d = Math.sin(ang)
                    return [v[0] * c - v[1] * d, v[0] * d + v[1] * c]
                })
                let eShift = errCplx(S, toRef(ph))
                assert.strict.ok(eShift <= tol, `circular shift n=${n}: ${eShift}`)
                let eAbs = errReal(S.map((v) => Math.hypot(v[0], v[1])), X.map((v) => Math.hypot(v[0], v[1])))
                assert.strict.ok(eAbs <= tol, `circular shift magnitude n=${n}: ${eAbs}`)
            })
        }

    })

    describe(`invariants of the 2D transform`, function() {

        for (let [m, n] of shapes2d) {
            it(`should be linear, keep Parseval, have conjugate symmetry and only change phase under circular shift for ${m}x${n}`, async function() {

                let rnd = mkRnd(401 + m * 57 + n)
                let mk = () => Array.from({ length: m }, () => Array.from({ length: n }, () => rnd()))
                let x = mk()
                let y = mk()
                let X = wf.fft2d(x)
                let Y = wf.fft2d(y)
                let toRef = (mat) => [mat.flat().map((v) => v[0]), mat.flat().map((v) => v[1])]

                //線性
                let Z = wf.fft2d(x.map((row, i) => row.map((v, j) => 2.5 * v - 3 * y[i][j])))
                let eLin = errCplx(Z.flat(), toRef(X.map((row, i) => row.map((v, j) => [2.5 * v[0] - 3 * Y[i][j][0], 2.5 * v[1] - 3 * Y[i][j][1]]))))
                assert.strict.ok(eLin <= tol, `linearity: ${eLin}`)

                //Parseval: Σ|x|²=(1/(mn))Σ|X|²
                let a = x.flat().reduce((s, v) => s + v * v, 0)
                let b = X.flat().reduce((s, v) => s + v[0] * v[0] + v[1] * v[1], 0) / (m * n)
                assert.strict.ok(Math.abs(a - b) <= tol * a, `Parseval: ${a} vs ${b}`)

                //實數輸入之共軛對稱: X[(m-p) mod m][(n-q) mod n]=conj(X[p][q])
                let eSym = errCplx(X.flat(), toRef(X.map((row, p) => row.map((v, q) => {
                    let w = X[(m - p) % m][(n - q) % n]
                    return [w[0], -w[1]]
                }))))
                assert.strict.ok(eSym <= tol, `symmetry: ${eSym}`)

                //循環平移只改相位
                let si = Math.floor(m / 3) + 1
                let sj = Math.floor(n / 3) + 1
                let S = wf.fft2d(x.map((row, i) => row.map((v, j) => x[((i - si) % m + m) % m][((j - sj) % n + n) % n])))
                let ph = X.map((row, p) => row.map((v, q) => {
                    let ang = -2 * Math.PI * (((si * p) % m) / m + ((sj * q) % n) / n)
                    let c = Math.cos(ang)
                    let d = Math.sin(ang)
                    return [v[0] * c - v[1] * d, v[0] * d + v[1] * c]
                }))
                let eShift = errCplx(S.flat(), toRef(ph))
                assert.strict.ok(eShift <= tol, `circular shift: ${eShift}`)
            })
        }

    })

    describe(`no leaking of ml-fft global state between calls`, function() {

        //ml-fft之FFT.init(n)為模組層全域狀態(pow2路徑與'dft'核心共用), 連續以不同長度呼叫之結果須與單獨呼叫逐位相同
        let arr = (n) => {
            let rnd = mkRnd(77 + n)
            return Array.from({ length: n }, () => rnd())
        }
        let mat = (m, n) => {
            let rnd = mkRnd(88 + m * 31 + n)
            return Array.from({ length: m }, () => Array.from({ length: n }, () => rnd()))
        }

        //calls, [函數名, 輸入, opt]; 依序呼叫, 含2冪次與非2冪次、1D與2D、'dft'與'pow2'
        let calls = [
            ['fft1d', arr(128)],
            ['fft1d', arr(101)],
            ['fft1d', arr(8)],
            ['fft1d', arr(128)],
            ['fft1d', arr(101), { type: 'pow2' }],
            ['fft2d', mat(16, 16)],
            ['fft2d', mat(7, 11)],
            ['ifft1d', arr(101).map((v) => [v, -v])],
            ['fft1d', arr(4)],
            ['fft2d', mat(17, 32)],
            ['fft2d', mat(5, 3), { type: 'pow2' }],
            ['fft1d', arr(101)],
        ]

        //runAlone, 於全新之node行程內只呼叫一次, 回傳其結果之JSON字串
        let runAlone = ([fn, x, opt]) => {
            //依本測試檔之位置定位受測入口, 與本行程所匯入者恆為同一檔, 不隨工作目錄改變
            let code = `import wf from ${JSON.stringify(new URL('../src/WFft.mjs', import.meta.url).href)}
let [fn, x, opt] = JSON.parse(await new Promise((resolve) => { let s = ''; process.stdin.on('data', (d) => { s += d }); process.stdin.on('end', () => resolve(s)) }))
process.stdout.write(JSON.stringify(opt === null ? wf[fn](x) : wf[fn](x, opt)))`
            let r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { input: JSON.stringify([fn, x, opt === undefined ? null : opt]), encoding: 'utf8', windowsHide: true, timeout: 30000 })
            assert.strict.deepStrictEqual(r.status, 0, r.stderr)
            return r.stdout
        }

        it(`should give results bit-identical to each call made alone when lengths change from call to call (128 -> 101 -> 8 -> 128 ...)`, async function() {

            //spec: 新核心連續以不同長度呼叫, 結果與單獨呼叫相同
            let got = calls.map(([fn, x, opt]) => JSON.stringify(wf[fn](x, opt)))
            for (let i = 0; i < calls.length; i++) {
                assert.strict.ok(got[i] === runAlone(calls[i]), `call #${i} ${calls[i][0]} differs from the same call made alone`)
            }
        })

        it(`should not depend on the length ml-fft was last initialized with by other code`, async function() {

            //spec: ml-fft之FFT.init(n)為模組層全域狀態, 每趟前設定, 不假定前一次之值
            let xs = [calls[0], calls[1], calls[2], calls[5], calls[6]]
            let base = xs.map(([fn, x]) => JSON.stringify(wf[fn](x)))
            for (let k of [8, 256, 4096]) {
                for (let i = 0; i < xs.length; i++) {
                    ml.FFT.init(k)
                    let [fn, x] = xs[i]
                    assert.strict.ok(JSON.stringify(wf[fn](x)) === base[i], `${fn} #${i} depends on the earlier FFT.init(${k})`)
                }
            }
        })

    })

})


//'pow2'路徑本輪改為直接索引取值, 此處釘住其補零行為(超過原長度者為0), 以依定義之參考解驗證補零後之DFT
describe(`type='pow2' zero padding with direct indexing`, function() {

    //padTo, 2冪次補零後長度(最少4)
    let padTo = (n) => Math.max(4, 2 ** Math.ceil(Math.log2(n)))

    for (let n of [3, 5, 6, 9]) {
        it(`should zero-pad fft1d and ifft1d of length ${n} to the next power of 2`, async function() {

            //spec: 'pow2'先補零至2冪次(最少4點)再做FFT, 輸出點數為補零後之點數
            let N = padTo(n)
            let rnd = mkRnd(61 + n)
            let x = Array.from({ length: n }, () => rnd())
            let xi = Array.from({ length: n }, () => rnd())
            let pad = (a) => Array.from({ length: N }, (_, i) => (i < n ? a[i] : 0))
            let r = wf.fft1d(x, { type: 'pow2' })
            assert.strict.ok(errCplx(r, refDft(pad(x), new Array(N).fill(0))) <= tol)
            let ri = wf.ifft1d(x.map((v, k) => [v, xi[k]]), { type: 'pow2' })
            let [er] = refDft(pad(x), pad(xi), 1)
            assert.strict.ok(errReal(ri, er.map((v) => v / N)) <= tol)
        })
    }

    for (let [m, n] of [[3, 5], [5, 3], [6, 9]]) {
        it(`should zero-pad fft2d and ifft2d of shape ${m}x${n} to the next powers of 2`, async function() {

            //spec: 'pow2'兩軸各自補零至2冪次(最少4點)
            let M = padTo(m)
            let N = padTo(n)
            let rnd = mkRnd(71 + m * 13 + n)
            let mk = () => Array.from({ length: m }, () => Array.from({ length: n }, () => rnd()))
            let x = mk()
            let xi = mk()
            let pad = (a) => Array.from({ length: M }, (_, i) => Array.from({ length: N }, (_, j) => (i < m && j < n ? a[i][j] : 0)))
            let r = wf.fft2d(x, { type: 'pow2' })
            assertShape2(r, M, N)
            assert.strict.ok(errCplx(flat2(r), flatRef(refDft2(pad(x), zeros(M, N)))) <= tol)
            let ri = wf.ifft2d(x.map((row, i) => row.map((v, j) => [v, xi[i][j]])), { type: 'pow2' })
            assertShape2(ri, M, N)
            let [er] = refDft2(pad(x), pad(xi), 1)
            assert.strict.ok(errReal(ri.flat(), er.flat().map((v) => v / (M * N))) <= tol)
        })
    }

})
