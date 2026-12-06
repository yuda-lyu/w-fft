# 狀態

本檔記載當前已開發功能之最新狀態(各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本),只記現況、不寫過程(過程寫入 `sgud/exp/experience.md`).規則帳本(`sgud/rule/rulebook.md`)為藍圖,兩者比對即知尚未做到者.過長時依功能類型拆為 `state_<類型>.md`,本檔只留索引.

## 功能現況

| 功能 | 狀態 | 規則帳本 | 測試檔 |
|---|---|---|---|
| `fft1d`、`ifft1d`(`type:'dft'` mathjs 真實 n 點、`'pow2'` 補零至 2 冪次) | 完成 | R-PARAM-01、R-DFT-01 | `test/fft1d.test.mjs`、`test/ifft1d.test.mjs`、`test/pow2.test.mjs`、`test/unit-param.test.mjs`、`test/unit-len1.test.mjs` |
| `fft2d`、`ifft2d` | 完成 | R-PARAM-01、R-DFT-01 | `test/fft2d.test.mjs`、`test/ifft2d.test.mjs`、`test/pow2.test.mjs`、`test/unit-param.test.mjs`、`test/unit-len1.test.mjs` |
| `spectrum1d`、`spectrum2d` | 完成 | R-PARAM-01、R-LEN-01 | `test/spectrum1d_*.test.mjs`、`test/spectrum2d.test.mjs`、`test/unit-param.test.mjs`、`test/unit-minlen.test.mjs` |
| `filter1d`、`filter2d`(帶通) | 完成 | R-PARAM-01、R-LEN-01 | `test/filter1d_*.test.mjs`、`test/filter2d.test.mjs`、`test/unit-param.test.mjs`、`test/unit-minlen.test.mjs` |
| 輸入參數檢測(全部 8 個對外函數,入口先檢、`dft`／`pow2` 一致、訊息不帶值) | 完成(1.0.34 已發布);2026-12-01 起 opt 判型用 wsemi `isPlainObj`;2026-12-06(第 951 項)起 N2 用 wsemi `isenum`、B1 用 `isbol`、opt 用 `getOptReader`(opt 與其鍵無效取預設不拋錯,下溢字串無效,待發布) | R-PARAM-01 | `test/unit-param.test.mjs` |
| `type:'dft'` 長度 1 之 `fft1d`／`fft2d`(1D 長度 1、2D 1×1)回 `[[x,0]]`／`[[[x,0]]]`;`dft` 與 `pow2` 對長度 1、2 之一致性 | 完成(1.0.34 已發布) | R-DFT-01 | `test/unit-len1.test.mjs` |
| 最小輸入長度:`spectrum1d` 至少 4 點、`filter1d` 至少 2 點、`spectrum2d` 各軸至少 4 點、`filter2d` 各軸至少 2 點,不足入口拋錯(`dft`／`pow2` 一致,以輸入長度判定);`fft`／`ifft` 家族長度 1 不拒收 | 完成(1.0.35 已發布) | R-LEN-01 | `test/unit-minlen.test.mjs` |

- 輸入參數檢測之實作集中於 `src/_chkParam.mjs`(`src/` 之 wsemi 引用恰 3 筆:`isenum`、`isbol`、`getOptReader`,依賴 wsemi `^1.9.104`):N2 用 `isenum`(`use:'positive'`／`'nonnegative'`)、B1 用 `isbol`、opt 本身與各鍵用 `getOptReader`(`getOpt`、`optType`、`optUseOneTurn`);A1 資料陣列、複數對、矩形矩陣之結構檢測無 wsemi 共用函數(規格 §7 之共用資料檢測尚未實作),仍為本檔自寫,**wsemi 共用資料檢測函數發布後改用之**(待辦,見 R-PARAM-01);最小長度檢查(`chkMinLen`／`chkMinShape`)為 FFT 特有,同檔保留.
- `opt.type` 與 `opt.useOneTurn` 判為一般鍵(非 K3 例外,R-PARAM-01.6 ③):給了而無效取預設('dft'、true),不拋錯;`opt.debug` 為 true 時輸出固定詞彙警告.
- 驗證(2026-12-06,第 951 項):全部測試 1318 passing(前輪 1201;`unit-param` 之 opt 與數字類案改寫並新增,見 R-PARAM-01 測試對應;frozen 輸出測試 0 改變);改前版(`HEAD` 之 `src/`)跑新測試 907 passing／354 failing(下溢與長串耗時 67、非一般物件 opt 124、無效 type 80、無效 useOneTurn 68、debug 警告 12、其餘 3),改後 0 failing;有效輸入之 FFT、頻譜、濾波結果改前改後逐位相同(一次性 L3 對拍 13770 筆呼叫,工具自檢三種變異皆判為不同;原始碼層 3 個變異各得 1738～4481 筆差異);機械變異檢查 17／17 全殺、存活 0;eslint 對改動檔 0 問題;以 rollup 打包至暫存目錄之 UMD 可載入且行為與 src 一致,體積由 204914 增至 261540 位元組(+55.3 KB,為 `getOptReader` 之依賴被一併打包;入版控之 `dist/` 未重建,發布時產製).`package.json` 之 version 為 1.0.86;本輪改動待發布.

## 已知缺口與待辦

- 最小長度之數字為依演算法與「頻率軸至少 1 個非直流點」判準所定(R-LEN-01〈已知不處理 / 可調整處〉):`spectrum` 之 4 若改採「輸出非空」判準可降為 2,待主控裁示;`hzStart > hzEnd` 不報錯、輸出溢位不檢:見 R-PARAM-01〈已知不處理〉.
- 是否收 TypedArray(`Float64Array` 等)為資料陣列:規格 A1 只收 `Array.isArray`,現依規格視為無效(舊版碰巧可用);如需收,須先改規格.
- 待使用者確認:`opt.type`／`opt.useOneTurn` 判為一般鍵(R-PARAM-01.6 ③,第 951 項依規格 §4 V4 載明本套件無嚴格鍵之裁定).若改列 K3 例外(`rd.strict`),則給了而無效改為拋錯,且 8 個函數(皆讀 `type`)對非一般物件之 opt 改拒 `invalid opt: must be a readable object`.
