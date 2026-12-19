# 狀態

本檔記載當前已開發功能之最新狀態(各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本),只記現況、不寫過程(過程寫入 `sgud/exp/experience.md`).規則帳本(`sgud/rule/rulebook.md`)為藍圖,兩者比對即知尚未做到者.過長時依功能類型拆為 `state_<類型>.md`,本檔只留索引.

## 功能現況

| 功能 | 狀態 | 規則帳本 | 測試檔 |
|---|---|---|---|
| `fft1d`、`ifft1d`(`type:'dft'` mathjs 真實 n 點、`'pow2'` 補零至 2 冪次) | 完成 | R-PARAM-01、R-DFT-01 | `test/fft1d.test.mjs`、`test/ifft1d.test.mjs`、`test/pow2.test.mjs`、`test/unit-param.test.mjs`、`test/unit-len1.test.mjs` |
| `fft2d`、`ifft2d` | 完成 | R-PARAM-01、R-DFT-01 | `test/fft2d.test.mjs`、`test/ifft2d.test.mjs`、`test/pow2.test.mjs`、`test/unit-param.test.mjs`、`test/unit-len1.test.mjs` |
| `spectrum1d`、`spectrum2d` | 完成 | R-PARAM-01、R-LEN-01 | `test/spectrum1d_*.test.mjs`、`test/spectrum2d.test.mjs`、`test/unit-param.test.mjs`、`test/unit-minlen.test.mjs` |
| `filter1d`、`filter2d`(帶通) | 完成 | R-PARAM-01、R-LEN-01 | `test/filter1d_*.test.mjs`、`test/filter2d.test.mjs`、`test/unit-param.test.mjs`、`test/unit-minlen.test.mjs` |
| 輸入參數檢測(全部 8 個對外函數,入口先檢、`dft`／`pow2` 一致、訊息不帶值) | 完成(1.0.34 已發布);opt 判型只看原型(1.0.79 起);opt 與其鍵無效取預設不拋錯、下溢字串無效(1.0.87 起);純量改用 wsemi `chkValue`、`opt.type` 改用 `rd.enum`(第 1368 項,晚於 1.0.97;收拒與訊息不變) | R-PARAM-01 | `test/unit-param.test.mjs` |
| `type:'dft'` 長度 1 之 `fft1d`／`fft2d`(1D 長度 1、2D 1×1)回 `[[x,0]]`／`[[[x,0]]]`;`dft` 與 `pow2` 對長度 1、2 之一致性 | 完成(1.0.34 已發布) | R-DFT-01 | `test/unit-len1.test.mjs` |
| 最小輸入長度:`spectrum1d` 至少 4 點、`filter1d` 至少 2 點、`spectrum2d` 各軸至少 4 點、`filter2d` 各軸至少 2 點,不足入口拋錯(`dft`／`pow2` 一致,以輸入長度判定);`fft`／`ifft` 家族長度 1 不拒收 | 完成(1.0.35 已發布) | R-LEN-01 | `test/unit-minlen.test.mjs` |

- 輸入參數檢測之實作集中於 `src/_chkParam.mjs`(`src/` 之 wsemi 引用恰 4 筆:`isenum`、`isbol`、`chkValue`、`getOptReader`,依賴 wsemi `^1.9.117`):純量 `dt`／`hzStart`／`hzEnd` 用 `chkValue`('N2',`gt:0`／`min:0`)、資料陣列元素用 `isenum`、B1 用 `isbol`、opt 本身與各鍵用 `getOptReader`(`getOpt`、`optType`〔`rd.enum`〕、`optUseOneTurn`);A1 資料陣列之逐元素檢測仍為本檔自寫:wsemi `chkValues` 已發布(1.9.108),但大型陣列之檢測耗時大增,**待其加快路徑(排程第 1369 項)後改用**;複數對與矩形矩陣之結構檢測無 wsemi 對應,保留;最小長度檢查(`chkMinLen`／`chkMinShape`)為 FFT 特有,同檔保留.
- `opt.type` 與 `opt.useOneTurn` 判為一般鍵(非 K3 例外,R-PARAM-01.6 ③):給了而無效取預設('dft'、true),不拋錯;`opt.debug` 為 true 時輸出固定詞彙警告.
- 最近一次驗證(2026-12-19,第 1368 項):全部測試 1319 passing(frozen 輸出測試 0 改變);純量與 `opt.type` 之收拒、訊息、警告與結果改前改後相同(src 2727 案、UMD 2472 案皆 0 差異);機械變異檢查 20／20 全殺;eslint 於 `src/` 與本輪改動檔 0 問題(他處有 7 筆既有之 `no-unused-vars`:`g-spectrum1d-101p.mjs`、`g-spectrum1d-128p.mjs`、`test/spectrum1d_101p.test.mjs`、`test/spectrum1d_128p.test.mjs`、`toolg/gDistRollup.mjs`);UMD 體積由 217852 增至 226722 位元組(+8870,`chkValue` 之依賴;入版控之 `dist/` 未重建,發布時產製).`package.json` 之 version 為 1.0.97;本輪改動待發布.

## 已知缺口與待辦

- 最小長度之數字為依演算法與「頻率軸至少 1 個非直流點」判準所定(R-LEN-01〈已知不處理 / 可調整處〉):`spectrum` 之 4 若改採「輸出非空」判準可降為 2,待主控裁示;`hzStart > hzEnd` 不報錯、輸出溢位不檢:見 R-PARAM-01〈已知不處理〉.
- 是否收 TypedArray(`Float64Array` 等)為資料陣列:規格 A1 只收 `Array.isArray`,現依規格視為無效(舊版碰巧可用);如需收,須先改規格.
- 待使用者確認:`opt.type`／`opt.useOneTurn` 判為一般鍵(R-PARAM-01.6 ③,第 951 項依規格 §4 V4 載明本套件無嚴格鍵之裁定).若改列 K3 例外(`rd.strict`),則給了而無效改為拋錯,且 8 個函數(皆讀 `type`)對非一般物件之 opt 改拒 `invalid opt: must be a readable object`.
