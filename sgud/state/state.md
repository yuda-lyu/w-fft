# 狀態

本檔記載當前已開發功能之最新狀態(各功能做到哪裡、對應之規則帳本條目與測試檔、已知缺口與待辦、最近一次驗證或發布之版本),只記現況、不寫過程(過程寫入 `sgud/exp/experience.md`).規則帳本(`sgud/rule/rulebook.md`)為藍圖,兩者比對即知尚未做到者.過長時依功能類型拆為 `state_<類型>.md`,本檔只留索引.

## 功能現況

| 功能 | 狀態 | 規則帳本 | 測試檔 |
|---|---|---|---|
| `fft1d`、`ifft1d`(`type:'dft'` mathjs 真實 n 點、`'pow2'` 補零至 2 冪次) | 完成 | R-PARAM-01、R-DFT-01 | `test/fft1d.test.mjs`、`test/ifft1d.test.mjs`、`test/pow2.test.mjs`、`test/unit-param.test.mjs`、`test/unit-len1.test.mjs` |
| `fft2d`、`ifft2d` | 完成 | R-PARAM-01、R-DFT-01 | `test/fft2d.test.mjs`、`test/ifft2d.test.mjs`、`test/pow2.test.mjs`、`test/unit-param.test.mjs`、`test/unit-len1.test.mjs` |
| `spectrum1d`、`spectrum2d` | 完成 | R-PARAM-01、R-LEN-01 | `test/spectrum1d_*.test.mjs`、`test/spectrum2d.test.mjs`、`test/unit-param.test.mjs`、`test/unit-minlen.test.mjs` |
| `filter1d`、`filter2d`(帶通) | 完成 | R-PARAM-01、R-LEN-01 | `test/filter1d_*.test.mjs`、`test/filter2d.test.mjs`、`test/unit-param.test.mjs`、`test/unit-minlen.test.mjs` |
| 輸入參數檢測(全部 8 個對外函數,入口先檢、`dft`／`pow2` 一致、訊息不帶值) | 完成(1.0.34 已發布);opt 之一般物件判定改用 wsemi `isPlainObj`(2026-12-01,待發布) | R-PARAM-01 | `test/unit-param.test.mjs` |
| `type:'dft'` 長度 1 之 `fft1d`／`fft2d`(1D 長度 1、2D 1×1)回 `[[x,0]]`／`[[[x,0]]]`;`dft` 與 `pow2` 對長度 1、2 之一致性 | 完成(1.0.34 已發布) | R-DFT-01 | `test/unit-len1.test.mjs` |
| 最小輸入長度:`spectrum1d` 至少 4 點、`filter1d` 至少 2 點、`spectrum2d` 各軸至少 4 點、`filter2d` 各軸至少 2 點,不足入口拋錯(`dft`／`pow2` 一致,以輸入長度判定);`fft`／`ifft` 家族長度 1 不拒收 | 完成(1.0.35 已發布) | R-LEN-01 | `test/unit-minlen.test.mjs` |

- 輸入參數檢測之實作集中於 `src/_chkParam.mjs`;O1(opt 本身)之判定用 wsemi `isPlainObj`(依賴 wsemi `^1.9.91`,`src/` 唯一之 wsemi 引用);其餘種類(N2、B1、S3、A1)仍為本套件內之等價實作,**wsemi 共用檢測函數發布後改用之**(待辦,見 R-PARAM-01);最小長度檢查(`chkMinLen`／`chkMinShape`)為 FFT 特有,同檔保留.
- 驗證(2026-12-01,第 789 項):全部測試 1201 passing(原 1169 + `unit-param` 新增 opt 判型 4 組 × 8 函數 = 32 案;frozen 輸出測試 0 改變);opt 判型之變異 8 個全殺;eslint 對改動檔 0 問題;以 rollup 打包至暫存目錄之 UMD 可載入且行為與 src 一致(入版控之 `dist/` 未重建,發布時產製).`package.json` 之 version 1.0.78 為最近發布版;本輪改動待發布.

## 已知缺口與待辦

- 最小長度之數字為依演算法與「頻率軸至少 1 個非直流點」判準所定(R-LEN-01〈已知不處理 / 可調整處〉):`spectrum` 之 4 若改採「輸出非空」判準可降為 2,待主控裁示;`hzStart > hzEnd` 不報錯、輸出溢位不檢:見 R-PARAM-01〈已知不處理〉.
- 是否收 TypedArray(`Float64Array` 等)為資料陣列:規格 A1 只收 `Array.isArray`,現依規格視為無效(舊版碰巧可用);如需收,須先改規格.
- 規格 §4 V4 丙(2026-11-30 裁示)未套:opt 給了而非一般物件仍拒 `invalid opt: must be an object`(本套件無嚴格鍵,依丙應改為視為未給),鍵仍以 `opt[key]` 讀(含繼承之鍵,丙要求只讀自有屬性);另案改回,屆時改用 wsemi `getOptReader`(見 R-PARAM-01〈盤點指令〉之範圍外條).
