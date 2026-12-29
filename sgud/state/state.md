# 狀態

本檔記載當前已開發功能之最新狀態(各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本),只記現況、不寫過程(過程寫入 `sgud/exp/experience.md`).規則帳本(`sgud/rule/rulebook.md`)為藍圖,兩者比對即知尚未做到者.過長時依功能類型拆為 `state_<類型>.md`,本檔只留索引.

## 功能現況

| 功能 | 狀態 | 規則帳本 | 測試檔 |
|---|---|---|---|
| `fft1d`、`ifft1d`(`type:'dft'` 任意長度之真實 n 點 DFT〔ml-fft;非 2 冪次走 Bluestein〕、`'pow2'` 補零至 2 冪次) | 完成(`dft` 以 ml-fft 計算、不依賴 mathjs:晚於 1.0.102) | R-PARAM-01、R-DFT-01 | `test/fft1d.test.mjs`、`test/ifft1d.test.mjs`、`test/pow2.test.mjs`、`test/unit-dftcore.test.mjs`、`test/unit-param.test.mjs`、`test/unit-len1.test.mjs` |
| `fft2d`、`ifft2d` | 完成(同上) | R-PARAM-01、R-DFT-01 | `test/fft2d.test.mjs`、`test/ifft2d.test.mjs`、`test/pow2.test.mjs`、`test/unit-dftcore.test.mjs`、`test/unit-param.test.mjs`、`test/unit-len1.test.mjs` |
| `spectrum1d`、`spectrum2d` | 完成 | R-PARAM-01、R-LEN-01、R-DT-01、R-NORM-01 | `test/spectrum1d_*.test.mjs`、`test/spectrum2d.test.mjs`、`test/unit-param.test.mjs`、`test/unit-minlen.test.mjs`、`test/unit-dtrange.test.mjs`、`test/unit-magnitude.test.mjs` |
| `filter1d`、`filter2d`(帶通) | 完成 | R-PARAM-01、R-LEN-01、R-DT-01、R-NORM-01(`filter2d`) | `test/filter1d_*.test.mjs`、`test/filter2d.test.mjs`、`test/unit-param.test.mjs`、`test/unit-minlen.test.mjs`、`test/unit-dtrange.test.mjs`、`test/unit-magnitude.test.mjs` |
| `dt` 過大或過小而算不出頻率軸者,`spectrum*`／`filter*` 拋 `invalid dt: must be a positive number`(單一判準 `chkDf`,二維兩個方向各自判定) | 完成(晚於 1.0.105) | R-DT-01 | `test/unit-dtrange.test.mjs` |
| `ampl` 與 `filter2d` 徑向頻率於極大、極小值不提早溢位或下溢(`src/_norm2.mjs`) | 完成(晚於 1.0.105) | R-NORM-01 | `test/unit-norm2.test.mjs`、`test/unit-magnitude.test.mjs` |
| 輸入參數檢測(全部 8 個對外函數,入口先檢、`dft`／`pow2` 一致、訊息不帶值) | 完成(1.0.34 已發布);opt 判型只看原型(1.0.79 起);opt 與其鍵無效取預設不拋錯、下溢字串無效(1.0.87 起);純量改用 wsemi `chkValue`、`opt.type` 改用 `rd.enum`(第 1368 項,晚於 1.0.97;收拒與訊息不變) | R-PARAM-01 | `test/unit-param.test.mjs` |
| `type:'dft'` 長度 1 之 `fft1d`／`fft2d`(1D 長度 1、2D 1×1)回 `[[x,0]]`／`[[[x,0]]]`;`dft` 與 `pow2` 對長度 1、2 之一致性 | 完成(1.0.34 已發布) | R-DFT-01 | `test/unit-len1.test.mjs` |
| 最小輸入長度:`spectrum1d` 至少 4 點、`filter1d` 至少 2 點、`spectrum2d` 各軸至少 4 點、`filter2d` 各軸至少 2 點,不足入口拋錯(`dft`／`pow2` 一致,以輸入長度判定);`fft`／`ifft` 家族長度 1 不拒收 | 完成(1.0.35 已發布) | R-LEN-01 | `test/unit-minlen.test.mjs` |

- 輸入參數檢測之實作集中於 `src/_chkParam.mjs`(`src/` 之 wsemi 引用恰 4 筆:`isenum`、`isbol`、`chkValue`、`getOptReader`,依賴 wsemi `^1.9.122`):純量 `dt`／`hzStart`／`hzEnd` 用 `chkValue`('N2',`gt:0`／`min:0`)、資料陣列元素用 `isenum`、B1 用 `isbol`、opt 本身與各鍵用 `getOptReader`(`getOpt`、`optType`〔`rd.enum`〕、`optUseOneTurn`);A1 資料陣列之逐元素檢測仍為本檔自寫:改用 wsemi `chkValues` **已評估而未採用,已裁定維持自寫**(見〈已知缺口與待辦〉);複數對與矩形矩陣之結構檢測無 wsemi 對應(以 `chkValues` 代其逐元素檢測則語意不同且較慢),保留;最小長度檢查(`chkMinLen`／`chkMinShape`)為 FFT 特有,同檔保留;`dt` 與點數合併之判定(`chkDf`)亦為 FFT 特有,同檔.
- `opt.type` 與 `opt.useOneTurn` 判為一般鍵(非 K3 例外,R-PARAM-01.6 ③):給了而無效取預設('dft'、true),不拋錯;`opt.debug` 為 true 時輸出固定詞彙警告.
- 最近一次驗證(ff1803,2026-12-30:極端之 `dt`、平方之溢位與下溢、文件與測試形狀):全部測試 1684 passing、0 failing;一般輸入 4568 組新舊逐位相同;改動行機械變異 88 項,存活與逾時共 7 項:1 項補案後被殺,6 項判功能等價;eslint 於 `src`、`test` 0 錯誤.`package.json` 之 version 為 1.0.105,上列「晚於 1.0.105」者尚不在該版內;入版控之 `dist/`、`docs/` 未重建.
- UMD 體積之最近量測:43444 位元組(gzip 15512;1.0.102 之後改 ml-fft 時,以發布腳本同一打包設定建置至暫存目錄).`toolg/gDistRollup.mjs` 有 1 筆 eslint `no-unused-vars`,依跨套件規格〈自有套件之發布與建置腳本〉之標準寫法,不改.

## 已知缺口與待辦

- **已裁定:維持自寫檢測(主控 2026-12-19 裁 A;第 1370 項下游)**:A1 資料陣列檢測改用 wsemi `chkValues`(1.9.118)未採用,續於主控排程第 1385 項(wsemi 1.9.119 之改善:Node 快 3～19%、瀏覽器 3～6%,瀏覽器無法安全判定 Proxy 而快路徑不啟用;門檻:全程增幅 ≤ 10% 才改用,屆時以 ff1370 之 patch 重量測).當時之量測——全程耗時增幅逾 10%:Node v24 `type:'pow2'` 1024 點 `fft1d` +25%、`spectrum1d` +34%(65536 點以上之 `fft1d`／`spectrum1d` 增幅 -3～+7%;`filter1d` 65536 點 +15%,而檢測增量僅約 1 ms,推測含量測雜訊);瀏覽器(headless,載入 UMD)`pow2` `fft1d`／`spectrum1d` 於 1024～1048576 點 +33～86%.檢測本身(1024／1048576 點)Node 9.5→33 µs／19→36 ms、瀏覽器 7.6→58 µs／17→90 ms(瀏覽器無 `util.types`,走一般路徑).UMD 增 2017 位元組(gzip +504).改用時之行為差異見 `sgud/rule/rulebook.md` R-PARAM-01〈已知不處理〉.上列百分比之分母為改核心(ft1478)之前之耗時,其後 `pow2` 已快數倍,重量測以現行碼為基準.
- `type:'dft'` 之精度界線(R-DFT-01):長度 ≥ 4096 之 2 冪次其誤差大於改前之 mathjs(ml-fft 以遞推求旋轉因子;65536 點單一頻格相對誤差約 9e-15、`ifft(fft(x))` 約 4e-14),非 2 冪次則遠小於改前;65537 點之 `ifft(fft(x))` 約 2.4e-13.
- 最小長度之數字為依演算法與「頻率軸至少 1 個非直流點」判準所定(R-LEN-01〈已知不處理 / 可調整處〉):`spectrum` 之 4 若改採「輸出非空」判準可降為 2,待主控裁示;`hzStart > hzEnd` 不報錯、輸出溢位不檢:見 R-PARAM-01〈已知不處理〉.
- 是否收 TypedArray(`Float64Array` 等)為資料陣列:規格 A1 只收 `Array.isArray`,現依規格視為無效(舊版碰巧可用);如需收,須先改規格.
- 待使用者確認:`opt.type`／`opt.useOneTurn` 判為一般鍵(R-PARAM-01.6 ③,第 951 項依規格 §4 V4 載明本套件無嚴格鍵之裁定).若改列 K3 例外(`rd.strict`),則給了而無效改為拋錯,且 8 個函數(皆讀 `type`)對非一般物件之 opt 改拒 `invalid opt: must be a readable object`.
