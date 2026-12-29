# w-fft
A tool for FFT.

![language](https://img.shields.io/badge/language-JavaScript-orange.svg) 
[![npm version](http://img.shields.io/npm/v/w-fft.svg?style=flat)](https://npmjs.org/package/w-fft) 
[![license](https://img.shields.io/npm/l/w-fft.svg?style=flat)](https://npmjs.org/package/w-fft) 
[![npm download](https://img.shields.io/npm/dt/w-fft.svg)](https://npmjs.org/package/w-fft) 
[![npm download](https://img.shields.io/npm/dm/w-fft.svg)](https://npmjs.org/package/w-fft) 
[![jsdelivr download](https://img.shields.io/jsdelivr/npm/hm/w-fft.svg)](https://www.jsdelivr.com/package/npm/w-fft)

## 定位
一維與二維快速傅立葉轉換、頻譜分析與濾波工具

## 何時用 / 不適用
- 適用:對等間隔取樣之一維訊號或二維矩陣做 FFT 與反轉換
- 適用:由時間序列或矩陣計算振幅頻譜(`spectrum1d`、`spectrum2d`;`opt.useOneTurn` 預設 `true` 即週期取 `(n-1)*dt`,要標準 DFT 之頻率軸給 `false`)
- 適用:依頻率上下限做帶通濾波(`filter1d`、`filter2d`)
- 不適用:直接繪製頻譜圖(本套件只回傳數值,繪圖另接 `w-highcharts-vue`、`w-echarts-vue` 等)
- 不適用:統計分析與迴歸請用 `w-statistic`

## API 一覽
<!-- wpt:api:start files=fft1d.mjs,ifft1d.mjs,fft2d.mjs,ifft2d.mjs,spectrum1d.mjs,spectrum2d.mjs,filter1d.mjs,filter2d.mjs -->

| 名稱 | 參數 | 說明 |
| --- | --- | --- |
| fft1d | arr, [opt], [opt.type], [opt.debug], [opt.funLog] | FFT1D |
| ifft1d | arr, [opt], [opt.type], [opt.debug], [opt.funLog] | iFFT1D |
| fft2d | mat, [opt], [opt.type], [opt.debug], [opt.funLog] | FFT2D |
| ifft2d | mat, [opt], [opt.type], [opt.debug], [opt.funLog] | iFFT2D |
| spectrum1d | arr, dt, [opt], [opt.useOneTurn], [opt.type], [opt.debug], [opt.funLog] | 振幅頻譜1D |
| spectrum2d | mat, dt, [opt], [opt.useOneTurn], [opt.type], [opt.debug], [opt.funLog] | 振幅頻譜2D |
| filter1d | arr, dt, hzStart, hzEnd, [opt], [opt.useOneTurn], [opt.type], [opt.debug], [opt.funLog] | FFT1D Filter |
| filter2d | mat, dt, hzStart, hzEnd, [opt], [opt.useOneTurn], [opt.type], [opt.debug], [opt.funLog] | FFT2D 帶通濾波 |

<!-- wpt:api:end -->

## Example
To view some examples for more understanding, visit examples:
> **spectrum1d:** [ex-spectrum1d.html](https://yuda-lyu.github.io/w-fft/examples/ex-spectrum1d.html) [[source code](https://github.com/yuda-lyu/w-fft/blob/master/docs/examples/ex-spectrum1d.html)]

## Installation

### Using npm(ES6 module):
```alias
npm i w-fft
```

#### Example for FFT1D and iFFT1D:
> **Link:** [[dev source code](https://github.com/yuda-lyu/w-cluster/blob/master/g-fft1d.mjs)]
```alias

let arr
let res

arr = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
res = wf.fft1d(arr)
console.log(res)
// => [
//   [ 120, 0 ],
//   [ -8, 40.21871593700678 ],
//   [ -8, 19.31370849898476 ],
//   [ -7.999999999999999, 11.972846101323913 ],
//   [ -8, 8 ],
//   [ -8, 5.345429103354391 ],
//   [ -8, 3.313708498984761 ],
//   [ -7.999999999999999, 1.5912989390372623 ],
//   [ -8, 0 ],
//   [ -7.999999999999999, -1.5912989390372623 ],
//   [ -8, -3.313708498984761 ],
//   [ -8, -5.345429103354391 ],
//   [ -8, -8 ],
//   [ -7.999999999999999, -11.972846101323913 ],
//   [ -8, -19.31370849898476 ],
//   [ -8, -40.21871593700678 ]
// ]

arr = [
    [120, 0],
    [-8, 40.21871593700678],
    [-8, 19.31370849898476],
    [-7.999999999999999, 11.972846101323913],
    [-8, 8],
    [-8, 5.345429103354391],
    [-8, 3.313708498984761],
    [-7.999999999999999, 1.5912989390372623],
    [-8, 0],
    [-7.999999999999999, -1.5912989390372623],
    [-8, -3.313708498984761],
    [-8, -5.345429103354391],
    [-8, -8],
    [-7.999999999999999, -11.972846101323913],
    [-8, -19.31370849898476],
    [-8, -40.21871593700678]
]
res = wf.ifft1d(arr)
console.log(res)
// => [
//                    0,                  1,
//                    2, 3.0000000000000018,
//                    4,  5.000000000000002,
//                    6,                  7,
//                    8,                  9,
//                   10, 10.999999999999998,
//                   12, 12.999999999999998,
//                   14,                 15
// ]

```

### In a browser(UMD module):

Add script for w-fft.
```alias
<script src="https://yuda-lyu.github.io/w-fft/dist/w-fft.umd.js"></script>

```

## 用法
呼叫方式參考 `g-fft1d.mjs`、`g-spectrum1d-128p.mjs`(資料改短)。各函數可給 `opt.type`:`'dft'`(預設,真實 n 點)或 `'pow2'`(補零至 2 冪次,較快)。
```alias
import wf from 'w-fft'

//一維FFT與反轉換: fft1d輸出各頻率點之[實部, 虛部]; ifft1d只輸出實部之數字陣列, 虛部捨去(fft2d與ifft2d亦同)
let spec = wf.fft1d([0, 1, 2, 3, 4, 5, 6, 7])
console.log(spec[0])
// => [ 28, 0 ]
console.log(wf.ifft1d(spec).map((v) => Math.round(v)))
// => [ 0, 1, 2, 3, 4, 5, 6, 7 ]

//振幅頻譜: 第2個參數dt為取樣間隔(秒); useOneTurn為false即標準DFT(週期n*dt)
let r = wf.spectrum1d([1, 0, -1, 0, 1, 0, -1, 0], 0.125, { useOneTurn: false })
console.log(r.map((v) => `${v.freq}Hz:${Math.round(v.ampl)}`).slice(0, 4))
// => [ '0Hz:0', '1Hz:0', '2Hz:4', '3Hz:0' ]
```

## Breaking changes

### A `dt` that gives no usable frequency axis is invalid; amplitudes no longer overflow or underflow early (later than 1.0.105)
Only extreme values are affected. For ordinary input every result is unchanged bit for bit (4,568 calls compared over all 8 functions, lengths 1 to 257, both `type` values and both `useOneTurn` values).

- **`dt` too large or too small now throws `invalid dt: must be a positive number`** in `spectrum1d`, `spectrum2d`, `filter1d` and `filter2d`, the same error as for `0` or a negative `dt`. The frequency step `df`, which is `1/((n-1)*dt)` with `useOneTurn: true` (the default) or `1/(n*dt)` with `useOneTurn: false`, and `df*(n-1)` must both be finite positive numbers; `n` is the number of points (after zero padding for `type: 'pow2'`), and in 2D the rows and the columns are each checked. A `dt` of at least about 5.6e-309 with `n*dt` of at most about 1.8e308 always meets this.
  - Before: a too-large `dt` (such as `1e308`) gave an empty array in `spectrum1d`, all frequencies 0 in `spectrum2d`, and a `[0, 0]` band that passed everything in `filter1d` and `filter2d`; a too-small `dt` (such as `5e-324`) gave a spectrum with only the DC point or with `NaN` frequencies, and an all-zero filter output. Just below the lower limit (such as `5e-309` with `useOneTurn: true`) some calls did return usable values, and they now throw too.
  - What to do: pass `dt` in a unit that fits the data. Rescaling `dt` by a factor divides the frequencies by the same factor, so scale `hzStart` and `hzEnd` accordingly.
  - The check needs the number of points and `opt`, so it runs after the checks of `arr`/`mat`, `dt`, `hzStart` and `hzEnd` and after `opt` is read.
- **`ampl` of `spectrum1d` and `spectrum2d`** is now correct when the square of `real` or `imag` leaves the range of a number: before, components above about 1.3e154 gave `Infinity`, and components below about 1.5e-154 gave 0 or lost digits. The radial frequency compared with `hzStart` and `hzEnd` in `filter2d` had the same problem and is corrected the same way, so `filter2d` selects the same frequencies as `filter1d` for very large and very small frequencies.

### `type: 'dft'` is computed with ml-fft instead of mathjs (later than 1.0.102)
`type: 'dft'` (the default) is still the true n-point (m×n-point) DFT of any length, without zero padding. Only the implementation changed: lengths that are powers of 2 use the radix-2 FFT of `ml-fft`, other lengths use Bluestein (chirp-z) on top of the same FFT, and 2D transforms rows and then columns. `mathjs` is no longer a dependency. On one test machine (Node 26), `fft2d` of 512×512 went from about 6 s to about 25 ms, `fft1d` of 65536 points from about 1.2 s to under 10 ms, and of 65537 points from about 15 s to about 0.1 s.

- **Values differ from earlier versions in the last digits**, so compare stored results with a tolerance, not bit for bit. Against a direct evaluation of the definition, the relative error (to the largest output) stays below 1e-13 for every tested length (1 to 4099, 2D up to 101×64) and on sampled frequency bins up to 524287 points.
- **The difference between old and new results can exceed 1e-13** on lengths that are not powers of 2, because the earlier implementation was less accurate there (about 6e-12 at 4099 points). On large powers of 2 (65536 points) the earlier implementation was slightly more accurate (about 6e-16 against 9e-15); both are far below 1e-13.
- **Not changed**: function names, parameters, defaults, error messages, output shapes, and every `type: 'pow2'` result (compared bit for bit).

### Invalid `opt` and invalid `opt` keys fall back to the defaults; underflow strings are no longer numbers (1.0.87)
`opt` is now read with wsemi `getOptReader`, and inputs are judged with the wsemi shared checks of the cross-package input-check rule: numbers with `isenum` (elements of `arr`/`mat`) and `chkValue` (`dt`, `hzStart`, `hzEnd`), which share one definition of a number, and `useOneTurn` with `isbol`. Data (`arr`, `mat`), `dt`, `hzStart` and `hzEnd` are required parameters and still throw when invalid; `opt` and its keys are optional, so an unexpected value is treated as not given and the default is used.

- **`opt` given but not a plain object** (a number, string, boolean, array, function, `Date`, `Map`, class instance, revoked `Proxy`, ...) used to throw `invalid opt: must be an object`. It is now treated as not given: every key takes its default and nothing is thrown, and no key of such an object is read (a class instance with its own `type: 'pow2'` still gives `type: 'dft'`). `undefined` and `null` are unchanged (not given).
- **`opt.type` and `opt.useOneTurn` given but invalid** (`type` not `'dft'` or `'pow2'`, `useOneTurn` not `true` or `false`, or reading the key throws) used to throw `invalid opt.type: must be one of 'dft', 'pow2'` or `invalid opt.useOneTurn: must be a boolean`. They now take their defaults (`'dft'` and `true`) and nothing is thrown, for all 8 functions (`fft*`/`ifft*` read only `type`). Both are ordinary keys, not exceptions to the fall-back rule: they are neither security related nor a choice of what is written or deleted; they select between two documented numerical definitions of the same result. Pass `opt.debug: true` (and optionally `opt.funLog`) to get a fixed-text warning that names the function, the key and the default used and never contains the value, for example `[w-fft fft1d] invalid opt.type: must be one of 'dft', 'pow2', using default 'dft'`. The warning is printed once per process for each function and key: a later invalid value of the same key is not reported again, even when the reason is different or another `opt.funLog` is given.
- **Only own properties of a plain `opt` are read, each once.** An inherited key (for example a polluted `Object.prototype.type`) is ignored; an accessor is called once, and an accessor that throws means the key is not given (before, `opt[key]` read inherited keys, and a throwing accessor threw `invalid opt.type: ...`).
- **Numeric strings that underflow are no longer numbers.** A string such as `'1e-400'` or `'4.9e-325'` is non-zero but converts to 0; it used to be read silently as 0. Now an element of `arr`/`mat` throws `invalid arr[3]: must be a valid number`, and `hzStart`/`hzEnd` throw `invalid hzStart: must be a non-negative number` (`dt` already threw, since 0 is not positive). Strings such as `'0e-400'`, `'0.000'` and `'5e-324'` stay valid numbers (as a `dt`, a value this small is invalid from the version after 1.0.105, see the first section above). The decimal notation accepted is unchanged.
- **Long digit strings are rejected in linear time.** A string of tens of thousands of digits followed by an invalid character used to take seconds (quadratic regular-expression backtracking, about 3 seconds for 40,000 digits); it is now rejected immediately.
- **Not changed**: the numeric results for valid input (compared bit for bit on 13,770 calls over all 8 functions, both `type` values, both `useOneTurn` values, number and numeric-string input), the public signatures, and the messages for invalid data, `dt`, `hzStart` and `hzEnd`.

### Plain-object check of `opt` (1.0.79)

*Superseded in part by the section above: a non-plain-object `opt` is no longer rejected (it is treated as not given), and invalid `opt.type` / `opt.useOneTurn` no longer throw. The prototype-only judgement of a plain object described here is unchanged.*

Whether `opt` is a plain object is now judged only by its prototype (`Object.prototype`, `null`, or the native `Object.prototype` of another realm), with wsemi `isPlainObj`; `Symbol.toStringTag` is no longer read and no accessor is called. The message is unchanged (`invalid opt: must be an object`), and `undefined` and `null` still mean no options.

- **Now accepted** (threw `invalid opt: must be an object` before): a plain object with a `Symbol.toStringTag` (also one whose getter throws), an `arguments` object, a module namespace object, and a `Proxy` of a plain object whose `get` trap throws for symbol keys.
- **Now rejected** (accepted before): an object whose prototype is a hand-made prototype-less object, such as `Object.create(Object.create(null))`.
- **Knock-on**: a `Proxy` of a plain object whose `get` trap always throws is now a plain object, so the first key read reports the error (`invalid opt.useOneTurn: must be a boolean` for `spectrum*`/`filter*`, `invalid opt.type: must be one of 'dft', 'pow2'` for `fft*`/`ifft*`) instead of `invalid opt: must be an object`.
- **Not changed**: plain objects from another realm (such as `vm.runInNewContext('({})')`) and `Object.create(null)` are accepted; arrays, functions, `Date`, `Map`, class instances, a revoked `Proxy` and a `Proxy` whose `getPrototypeOf` trap throws are rejected.

### Too-short input to `spectrum1d`, `spectrum2d`, `filter1d` and `filter2d` (1.0.35)
An input too short to give a meaningful spectrum or filter result now throws a synchronous `Error` at the entry, identically for `type: 'dft'` and `type: 'pow2'` and for both values of `opt.useOneTurn`. Before, such inputs returned degenerate results (an empty array, a spectrum with only the DC point, an all-zero output) without any error. The length checked is the length of the input, not the zero-padded length of `type: 'pow2'`. The message never contains the input value.

| Function | Minimum length | Message |
|---|---|---|
| `spectrum1d(arr, ...)` | `arr`: 4 | `invalid arr: must be an array with at least 4 elements` |
| `filter1d(arr, ...)` | `arr`: 2 | `invalid arr: must be an array with at least 2 elements` |
| `spectrum2d(mat, ...)` | `mat`: 4 rows and 4 columns | `invalid mat: must be an array with at least 4 rows`, `invalid mat[0]: must be an array with at least 4 columns` |
| `filter2d(mat, ...)` | `mat`: 2 rows and 2 columns | `invalid mat: must be an array with at least 2 rows`, `invalid mat[0]: must be an array with at least 2 columns` |

- **Why 4 for the spectrum**: the spectrum is the positive-frequency half, `floor(n/2)` points. Length 1 returned `[]` (in 2D, an empty array or rows of empty arrays such as `[[], []]` for a 5×1 matrix) and lengths 2 and 3 returned only the DC point, so at least 4 points are needed to get one non-DC frequency. In 2D each axis needs them: with fewer, the frequency of that axis is always 0.
- **Why 2 for the filter**: the pass band separates the DC bin from the other bins, so there must be a non-DC bin. With `useOneTurn: true` (the default) a length-1 axis has the period `(n-1)*dt` = 0, its frequencies are `NaN`, and the output was all 0 (in 2D this happened whenever either axis had length 1, even if the other axis was long). With `useOneTurn: false` a length-1 axis has only the DC bin, so no band can be defined (a 1×N or N×1 matrix was just a 1D filter in disguise: call `filter1d` for a single row or column).
- **Order of checks**: the data content (container, structure, elements) comes first, then the length (2D: rows before columns), then `dt`, `hzStart`, `hzEnd` and `opt`; so an invalid element is still reported as `invalid arr[3]: must be a valid number`, and an empty array as `invalid arr: must be a non-empty array`.
- **Not changed**: `fft1d`, `ifft1d`, `fft2d` and `ifft2d` accept length 1 (the true 1-point DFT).

### Length-1 input with `type: 'dft'` (1.0.34)
`fft1d([5])` and `fft2d([[5]])` with `type: 'dft'` (the default) used to return `[[undefined, undefined]]` and `[[[undefined, undefined]]]` (shown as `null` in JSON): mathjs `fft` hands back the single element as a plain number instead of a complex object, and the `.re`/`.im` of a number are `undefined`. They now return the true 1-point DFT, `[[5, 0]]` and `[[[5, 0]]]`; `type: 'pow2'` was already correct (zero-padded to 4 points, every bin equals 5). Knock-on: `filter1d` and `filter2d` with `useOneTurn: false` on a length-1 input used to return `0` and now return the input (`filter1d([5], 1, 0, 1, { useOneTurn: false })` is `[5]`). `ifft1d`/`ifft2d` were already correct for length 1. In 1.0.34, unchanged for `type: 'dft'` (these inputs throw from 1.0.35, see above): `spectrum1d`/`spectrum2d` return no spectrum points for a length-1 input (an empty array; in 2D, when either axis has length 1, an empty array or rows of empty arrays such as `[[], []]` for a 5×1 matrix), because the positive-frequency half has `floor(n/2) = 0` points; and with `useOneTurn: true` (the default) `filter1d`/`filter2d` return 0 for a length-1 input, because its period `(n-1)*dt` is 0.

### Input validation (1.0.34)
Every public function (`fft1d`, `ifft1d`, `fft2d`, `ifft2d`, `spectrum1d`, `spectrum2d`, `filter1d`, `filter2d`) now validates all inputs at the entry, identically for `type: 'dft'` and `type: 'pow2'`. Invalid input throws a synchronous `Error` with the message `invalid <name>: must be <description>`; the message never contains the input value. Inputs that were silently accepted, coerced or replaced by defaults before now throw:

- **Data elements must be valid numbers**: a finite number or a numeric string (decimal notation such as `'12'`, `' 12 '`, `'1.2e-5'`), converted to a number before computing. `'-'`, `'NP'`, `''`, `null`, `undefined`, booleans, `NaN`, `±Infinity`, `'Infinity'`, `'0x10'`, BigInt, objects and arrays throw `invalid arr[3]: must be a valid number` (2D: `invalid mat[1][2]: must be a valid number`); none of them is treated as 0 or 1. Before, `type: 'pow2'` concatenated numeric strings (`fft1d([1, '2', 3, 4], { type: 'pow2' })` had DC component 28 instead of 10) and treated `''`, `null` as 0 and `true` as 1, `type: 'dft'` leaked mathjs errors such as `Cannot convert "-" to Complex`, and `NaN` or `Infinity` turned the whole output into `NaN`.
- **Data containers**: `arr` and `mat` must be non-empty arrays (empty arrays, non-arrays, array-like objects and typed arrays such as `Float64Array` throw `invalid arr: must be a non-empty array`). A matrix must be rectangular: every row an array as long as row 0 (before, shorter rows were padded with 0 and longer rows truncated). For `ifft1d` and `ifft2d` every element must be a `[re, im]` pair of valid numbers (before, a missing `im` or a plain number was read as 0, so `ifft1d([1, 2, 3, 4])` returned zeros).
- **`dt`, `hzStart`, `hzEnd`**: valid numbers (numeric strings are converted); `dt` must be positive, `hzStart` and `hzEnd` non-negative. `Infinity`, `'Infinity'` and `'0x10'` are no longer accepted (give a large finite `hzEnd`, such as `1e9`, to pass all high frequencies). Messages changed from `dt[x] is not a positive number` to `invalid dt: must be a positive number`.
- **`opt`**: must be a plain object, `undefined` or `null`; other values (numbers, strings, arrays, functions...) used to be ignored and now throw `invalid opt: must be an object`. Keys that are `undefined` or `null` take their defaults; keys that are given but invalid throw instead of silently falling back to the default.
- **`opt.useOneTurn`** (`spectrum1d`, `spectrum2d`, `filter1d`, `filter2d`) must be `true` or `false`. Before, any truthy value was read as `true` (`'n'`, `'false'`, `1`...). **`opt.type`** must be `'dft'` or `'pow2'` (`null` now selects the default; before it threw); the message changed from `invalid type[abc]` to `invalid opt.type: must be one of 'dft', 'pow2'`.

## Documentation
To view documentation or get support, visit [docs](https://yuda-lyu.github.io/w-fft/global.html).
