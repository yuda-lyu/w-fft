# 規則帳本

本檔為套件設計與開發階段之規則帳本(藍圖),為要求程式碼須長成什麼樣,或由規格產出之測試(項目/說明/流程)有哪些,包含軸、單一擁有者、已知限制、破壞性變更紀錄,以及對應是哪些測試檔案或指令等,由agent自行編列、擴充與維護.當前已做到哪些記於`sgud/state/state.md`.過長時依類型拆為`rulebook_<類型>.md`,本檔只留索引.

## R-PARAM-01 輸入參數之檢測

**規格(單一來源)**:跨套件規格〈輸入參數之檢測機制〉(主控規格庫 `dspec/輸入參數之檢測機制.md`,2026-10-31 改寫;opt 之 §4 V4 於 2026-11-30 改為丙案;§3.1 數字字串於 wsemi `isenum` 實作時改為線性並加下溢判定).本節只記本套件如何套用,判準以該規格為準,不重抄.適用其中已確定之部分:N2、範圍子型、B1、S3、A1、O1、K3～K6、K9、V4 丙、V11、§5.1(同步數值計算 throw Error)、§6(訊息,不帶值).待確認之 Q1、Q2 與本套件無關(訊息一律不帶值).

**單一擁有者**:`src/_chkParam.mjs`(本套件內之輔助函數,集中於單一檔案).種類之判定用 wsemi 共用檢測函數(依賴 wsemi `^1.9.117`,深層匯入 `wsemi/src/<函數>.mjs`,建置時打包進 UMD):純量之 N2 用 `chkValue(v, 'N2', 名稱, …)`(範圍子型:正數 `{ gt: 0 }`、非負數 `{ min: 0 }`;訊息由其組成;回傳轉換後之值,檢測之值即使用之值)、資料陣列元素之 N2 用 `isenum`(轉換為 `Number(v)`,有效值之定義與 `chkValue` 相同)、B1 用 `isbol`、opt 本身與各鍵之讀取用 `getOptReader`(`rd`,寬鬆讀取)、S3(`type`)用 `rd.enum`.仍為本檔自寫者:A1 資料陣列之逐元素檢測(wsemi `chkValues` 改用案未採用、已裁定維持自寫,見下〈已知不處理〉)、複數對與矩形矩陣之結構檢測(wsemi 無對應)與最小長度檢查(`chkMinLen`／`chkMinShape`,FFT 特有,見 R-LEN-01).不得用 wsemi `cdbl`／`cint` 作判定(非數字回 0),不得用 `isnum`／`ispnum`／`isp0num`(收 `'0x10'`、`'Infinity'`,較規格寬).2026-12-06(第 951 項)起不再自寫數字正則(舊 `reNumStr`:`\d+\.?\d*` 於長串回溯 O(n²),且下溢字串 `'1e-400'` 靜默當 0)與 opt 判型(舊 `chkOpt`／`readOpt`).

### 規則

- **R-PARAM-01.1 入口先檢**:全部對外函數於入口、先於任何運算,依參數順序由左至右檢測(資料、`dt`、`hzStart`、`hzEnd`);opt 於其後以讀取器讀取,無效者取預設、不拋錯(見 R-PARAM-01.6);`type`='dft' 與 'pow2' 兩路徑對同一輸入有一致之檢測與錯誤,不交 ml-fft 原生處理.`spectrum*`／`filter*` 於資料檢測之後另檢最小長度,見 R-LEN-01;`dt` 與點數合併之判定須用到 opt,故於 opt 讀取之後、轉換之前,見 R-DT-01.
- **R-PARAM-01.2 資料陣列(A1,元素 N2)**:`Array.isArray` 且非空;各元素為有限 number 或數字字串(去頭尾空白後須為十進位寫法,可帶正負號、小數點、科學記號;不收 `'0x10'`、`'1,234'`、全形、`'Infinity'`、`'NaN'`、下溢字串〔非零而轉換後為 0,如 `'1e-400'`、`'4.9e-325'`;`'0e-400'`、`'5e-324'` 仍有效〕);標記字串(`'-'`、`'NP'`、`''`)、`null`、`undefined`、布林、`NaN`、`±Infinity`、BigInt、物件、包裝物件皆無效,不視為 0 或 1(K5);任一元素無效整體 throw,訊息帶索引.類陣列物件與 TypedArray 非陣列(A1),無效.
- **R-PARAM-01.3 二維**:`mat` 須為非空**矩形**陣列(各列為陣列且長度等於第 0 列,不補 0、不截斷);訊息帶兩層索引.`ifft1d`／`ifft2d` 之元素為 `[re,im]` 長度 2 之陣列,兩者皆 N2,缺項不補 0.
- **R-PARAM-01.4 K4 檢測之值即使用之值**:數字字串轉換後才進入運算(轉換結果寫入新陣列,不改寫呼叫端資料);`_fft1d`／`_fft2d` 以下之核心只收已轉換之數字.`filter1d`／`filter2d` 內部之 fft→ifft 以內部核心銜接,不對自產之中間值再檢.
- **R-PARAM-01.5 純量(N2 範圍子型)**:`dt` 為正數(其大小另須能得出頻率軸,見 R-DT-01);`hzStart`、`hzEnd` 為非負數;一律排除 `Infinity`;數字字串轉換後才使用;以 wsemi `chkValue` 之 `'N2'` 加 `{ gt: 0 }`／`{ min: 0 }` 判定(下溢字串無效;`-0` 不大於 0,但大於等於 0 且原樣回傳).
- **R-PARAM-01.6 opt**(2026-12-06,第 951 項改為規格 §4 V4 丙與 K3):入口以 wsemi `getOptReader('w-fft <函數名>', opt)`(本檔 `getOpt`)取得讀取器 `rd`,再以 `optType(rd)`、`optUseOneTurn(rd)` 讀鍵,**一律不拋錯**.①**opt 本身**:`undefined`／`null` 為未給;須為一般物件(判定同 wsemi `isPlainObj`:只看原型〔`Object.prototype`、`null`,或他 realm 之原生 `Object` 原型〕,不讀 `Symbol.toStringTag`,判型拋錯〔已撤銷之 Proxy、`getPrototypeOf` 陷阱拋錯〕為非一般物件,故 `arguments`、模組命名空間物件、帶 `Symbol.toStringTag` 之一般物件為一般物件);**給了而非一般物件(陣列、函數、`Date`、`Map`、類別實例、原始值)視為未給,各鍵全部取預設,其屬性不被讀取**.②**鍵**:只讀一般物件之**自有屬性**(繼承之鍵不讀),每鍵只讀一次(存取器只呼叫一次,V11);`undefined`／`null` 取預設,**給了而無效(不屬該鍵種類、讀取拋錯)視為未給,取預設**(K3);未宣告之鍵忽略(V7);不改寫呼叫端之 opt(V9).`opt.useOneTurn` 為 B1(`isbol`,只收 true／false,預設 true);`opt.type` 為 S3 列舉('dft'、'pow2',預設 'dft';以 `rd.enum` 讀取,警告之種類描述與預設值描述由其組成).③**各鍵之寬嚴裁定**(第 951 項,依規格 §11 K3 例外之判準:安全相關、影響下單數量、決定資料口徑或寫入目標):`type` 與 `useOneTurn` 皆為**一般鍵,非 K3 例外**——兩者只在『兩種皆有文件載明之數值定義』間選擇(`type`:n 點 DFT 或補零至 2 冪次之 FFT;`useOneTurn`:週期 `(n-1)*dt` 或 `n*dt`),不涉安全、數量或寫入目標,規格 §4 V4 亦載明本套件無嚴格鍵;故不用 `rd.strict`,給了而無效不拋錯(1.0.34 起拋錯者,現改取預設);待使用者裁示是否改列為例外,見 `sgud/state/state.md` 待辦.④`opt.debug` 恰為 `true` 時,無效之鍵另經 `opt.funLog`(函數,以 `(msg, { fn, reason, key })` 呼叫)或 `console.warn` 輸出固定詞彙警告 `[w-fft <函數名>] invalid opt.<鍵>: must be <種類描述>, using default <預設>`(K9:不含輸入值;同函數同鍵每行程一次,不分原因,換 `funLog` 亦同:此為 wsemi `getOptReader` 之共同行為,各套件一致,本套件不另處理,README 與 8 個函數之 JSDoc 於 `debug` 載明〔ff1803 主控裁定〕);opt 非一般物件時 `debug` 讀不到,不警告;不宣告 `known`(opt 常整份轉傳,V7).
- **R-PARAM-01.7 訊息**:`invalid <名稱>: must be <種類描述>`,英文固定詞彙,不帶輸入值(K9);種類描述:`a valid number`、`a positive number`、`a non-negative number`、`a non-empty array`、`an array of 2 elements`、`an array with the same length as mat[0]`、`a boolean`、`one of 'dft', 'pow2'`(後二者只用於 `opt.debug` 之警告,opt 與其鍵無效不拋錯,見 R-PARAM-01.6).失敗通道:同步 throw Error(§5.1).
- **R-PARAM-01.8 JSDoc**:每個參數與 opt 鍵以文字寫明種類名稱與處置(§8 V23),`{型別}` 欄只作說明.

### 種類對照(函數 × 參數 × 種類)

| 函數 | 參數 | 種類 | 無效時 |
|---|---|---|---|
| `fft1d` | `arr` | A1 資料陣列(元素 N2) | `invalid arr[i]: must be a valid number`／`invalid arr: must be a non-empty array` |
| `fft1d` | `opt`、`opt.type` | O1、S3 | 不拋錯,取預設(R-PARAM-01.6) |
| `ifft1d` | `arr` | A1(元素為 `[re,im]` 之 N2 對) | `invalid arr[i]: must be an array of 2 elements`／`invalid arr[i][k]: must be a valid number` |
| `ifft1d` | `opt`、`opt.type` | 同 `fft1d` | 同上 |
| `fft2d` | `mat` | A1 之 A1(矩形,元素 N2) | `invalid mat[i][j]: must be a valid number`／`invalid mat[i]: must be an array with the same length as mat[0]`／`invalid mat[0]: must be a non-empty array` |
| `fft2d` | `opt`、`opt.type` | 同 `fft1d` | 同上 |
| `ifft2d` | `mat` | A1 之 A1(矩形,元素 `[re,im]` 之 N2 對) | `invalid mat[i][j]: must be an array of 2 elements`／`invalid mat[i][j][k]: must be a valid number` 及上列矩形訊息 |
| `ifft2d` | `opt`、`opt.type` | 同 `fft1d` | 同上 |
| `spectrum1d` | `arr`;`dt`;`opt.useOneTurn`;`opt.type` | A1(N2);N2 正數;B1;S3 | 同上;`invalid dt: must be a positive number`(含 R-DT-01);`opt.type`／`opt.useOneTurn` 不拋錯,取預設 |
| `spectrum2d` | `mat`;`dt`;`opt.useOneTurn`;`opt.type` | A1 之 A1(N2);N2 正數;B1;S3 | 同上 |
| `filter1d` | `arr`;`dt`;`hzStart`、`hzEnd`;`opt.useOneTurn`;`opt.type` | A1(N2);N2 正數;N2 非負數;B1;S3 | 同上;`invalid hzStart: must be a non-negative number`、`invalid hzEnd: must be a non-negative number` |
| `filter2d` | `mat`;`dt`;`hzStart`、`hzEnd`;`opt.useOneTurn`;`opt.type` | A1 之 A1(N2);N2 正數;N2 非負數;B1;S3 | 同上 |

### 盤點指令與站點全集(可重跑,於套件根;`--untracked` 為使新檔亦被搜尋)

- 站點全集(對外函數,應為 8 行):`git grep --untracked -n -E "^    (fft|ifft|spectrum|filter)[12]d,$" -- src/WFft.mjs`
- 已套(各入口檢測呼叫,每檔 import 一行加呼叫):`git grep --untracked -c -E "chkArr\(|chkArrCplx\(|chkMat\(|chkMatCplx\(|chkNum\(|getOpt\(|optType\(|optUseOneTurn\(" -- "src/*.mjs"`;期望 8 個入口檔皆有命中(`fft1d`、`ifft1d`、`fft2d`、`ifft2d`、`spectrum1d`、`spectrum2d`、`filter1d`、`filter2d`).
- 殘留舊式(應為 0 筆):`git grep --untracked -n -E "get\(opt|ispnum|isp0num|cdbl|toString\.call|function isObj|chkOpt|readOpt|reNumStr" -- src`
- 引用 wsemi(應恰 4 筆,皆為 `_chkParam.mjs` 之深層匯入 `isenum`、`isbol`、`chkValue`、`getOptReader`;新增者須先於本帳本登錄):`git grep --untracked -n -E "from 'wsemi" -- src`
- `lodash-es` 由 `src/` 直接匯入而未列於 `package.json` 之 `dependencies`:刻意如此,跨套件規格〈自有套件之共用依賴宣告〉定為由自有套件(`wsemi`)帶入者免宣告,不視為缺漏.
- 判準:已套＝8 個入口於入口以 `_chkParam.mjs` 宣告種類並以其回傳值運算;刻意不套＝非匯出之內部核心(`_fft1d`、`_fft2d`、`_fft1dDft`、`_fft1dPow2`、`_fft2dDft`、`_fft2dPow2`、`get2n`,只收已檢測轉換之數字)與 `WFft.mjs` 之物件匯出;未套＝無.
- 已處理(2026-12-06,第 951 項):規格 §4 V4 丙(2026-11-30 裁示)之「opt 給了而非一般物件時,無嚴格鍵者視為未給、不報錯」與「只讀自有屬性」,見 R-PARAM-01.6;`chkOpt`／`readOpt` 已刪,改用 `getOptReader`.

### 已知不處理(本輪範圍外,現況保留)

- (已處理,2026-10-31)資料長度 1 之頻譜與週期:原列於此之退化結果(`spectrum*` 回空、`filter*` 回 0)改為入口拋錯,見 R-LEN-01.
- `hzStart` 大於 `hzEnd`:不報錯,無頻率通過,輸出全 0;規格未定跨參數關係.
- 輸出溢位:有限之大數輸入(如 1e308)使轉換之輸出(`real`、`imag`)為 `NaN` 或 `Infinity`,不另檢查輸出;`real`、`imag` 皆有限時 `ampl` 之提早溢位已處理,見 R-NORM-01.
- A1 資料陣列(`chkArr`)改用 wsemi `chkValues`(`{ nonEmpty: true }`):2026-12-19 以 wsemi 1.9.118 評估,全程耗時增幅逾 10%,未採用、已裁定維持自寫(量測與改用門檻見 `sgud/state/state.md`).現行自寫檢測與 `chkValues` 之收拒,於一般陣列之數字、數字字串、各類無效元素、空洞(原型鏈無值)、空陣列、TypedArray、非陣列、透明 Proxy 相同;差異僅下列:①存取器元素:現行呼叫並收其回傳值(拋錯則原生錯誤外洩),`chkValues` 不呼叫、報 `invalid arr[i]: must be a readable value`;②空洞而原型鏈上有值:現行收原型值,`chkValues` 視為 `undefined` 而拒;③陣列 Proxy:`get` 陷阱改值者現行收改後之值、`chkValues` 收底層之值(數值結果不同);`get` 陷阱對索引拋錯者現行拋原生錯誤、`chkValues` 收;僅有 `get` 陷阱之虛擬元素、`getOwnPropertyDescriptor`／`ownKeys` 陷阱拋錯、`length` 不可信(NaN、-1、少報、拋錯)、已撤銷之 Proxy,`chkValues` 拒收(`must be a valid number`／`invalid arr: must be a readable array`),現行分別收下、靜默截斷或拋原生錯誤.改用時屬行為變更,須記入〈破壞性變更紀錄〉與 README.

### 破壞性變更紀錄

- 2026-12-30(ff1803,晚於 1.0.105):過大或過小而算不出頻率軸之 `dt`,`spectrum*`／`filter*` 由回傳空陣列、只有直流點、`NaN` 頻率、全 0 或全通改為拋 `invalid dt: must be a positive number`,見 R-DT-01;極大、極小值之 `ampl` 與 `filter2d` 徑向頻率由 `Infinity`、0 改為正確值,見 R-NORM-01.一般輸入之結果逐位不變(4568 組對拍).詳 README〈Breaking changes〉.
- 2026-12-06(第 951 項,1.0.87 起):①opt 本身給了而非一般物件(原 `invalid opt: must be an object`)改為視為未給,各鍵取預設,其屬性不被讀取;②`opt.type` 給了而不在列舉內(原 `invalid opt.type: must be one of 'dft', 'pow2'`)、`opt.useOneTurn` 給了而非布林(原 `invalid opt.useOneTurn: must be a boolean`)、讀取拋錯者,改為取預設('dft'、true),不拋錯;`opt.debug` 為 true 時改輸出固定詞彙警告;③opt 之鍵只讀自有屬性(原 `opt[key]` 讀繼承之鍵),存取器只呼叫一次;④數字字串之下溢(`'1e-400'`、`'4.9e-325'`,非零而轉換後為 0)由有效(靜默當 0)改為無效:資料元素拋 `invalid arr[i]: must be a valid number`,`hzStart`／`hzEnd` 拋 `invalid <名稱>: must be a non-negative number`(`dt` 原即拋);⑤長串數字後接非法字元之字串由 O(n²) 回溯改為線性(4 萬位約 3 秒 → 0 毫秒).有效輸入之數值結果逐位不變(13770 筆對拍).詳 README〈Breaking changes〉.
- 2026-12-01(第 789 項,1.0.79 起):opt 本身之一般物件判定改用 wsemi `isPlainObj`(訊息不變).改為接受(原 `invalid opt: must be an object`):帶 `Symbol.toStringTag` 之一般物件(含其存取器拋錯者)、`arguments` 物件、模組命名空間物件、get 陷阱對 Symbol 鍵拋錯之 Proxy(包裝一般物件者);改為拒收(原接受):原型為手造之無原型物件者(如 `Object.create(Object.create(null))`).連帶:包裝一般物件而每次讀鍵皆拋錯之 Proxy,由 `invalid opt: must be an object` 改報第一個讀取之鍵(`opt.useOneTurn` 或 `opt.type`).不變:他 realm 之一般物件、`Object.create(null)`、陣列、函數、`Date`、`Map`、類別實例、已撤銷之 Proxy.詳 README〈Breaking changes〉.
- 長度不足之 `spectrum*`／`filter*` 入口拋錯:見 R-LEN-01.
- 2026-10-31(本規則首次套用):全部對外函數入口檢測,詳 README〈Breaking changes〉:資料元素為 N2、非陣列／空陣列／非矩形／缺項補 0／截斷皆報錯、`dt`／`hzStart`／`hzEnd` 排除 `Infinity` 與 `'0x10'`、opt 非一般物件報錯、`opt.useOneTurn` 非布林報錯(原以真值判定)、`opt.type` 為 `null` 取預設(原報錯)、訊息改為不帶值之新格式(原 `invalid type[abc]`、`dt[x] is not a positive number`).

### 測試對應

- 測試檔:`test/unit-param.test.mjs`(規格 §8 V24 矩陣之翻譯:數字類 36 種無效輸入〔含下溢字串〕× 8 個函數 × 兩路徑;K4 數字字串輸入之結果與數值相同;資料陣列結構與索引;`chkNum` 之正數／非負數／未限範圍與訊息(含 `-0` 邊界)、`parseN2` 之有效／無效值、長串數字後接非法字元為線性時間〔上限 500 毫秒,修前約數秒〕;opt:非一般物件 11 種視為未給取預設、非一般物件之自有鍵不被讀、`null`／`{}`／無原型物件、各鍵無效值取預設、存取器拋錯取預設且只呼叫一次、凍結之 opt;opt 只依原型判定〔不讀 `Symbol.toStringTag`、`arguments`、模組命名空間〕、他 realm 與 Proxy、只讀自有屬性〔他 realm 之 `Object.prototype` 被加鍵者不讀〕、原型非 `Object.prototype`／`null` 者視為未給;以上各以『`type:'pow2'` 標記 × 非 2 冪次資料』使鍵之讀取與否可由輸出分辨〔前提以斷言守住〕;`opt.debug` 警告之固定詞彙、reason、不含輸入值〔K9〕;`useOneTurn` 之判別以『true／false 輸出不同』之資料守住;各 × 8 個函數)、`test/pow2.test.mjs` 之 type 無效取預設案(警告不帶值)、`test/unit-minlen.test.mjs` 之順序案(無效 opt 不報錯).
- 全套:`npm test`;單檔:`node node_modules/mocha/bin/mocha.js --no-parallel test/unit-param.test.mjs --timeout 180000`.
- 品質:變異測試 44 個變異殺死 42,存活 2 皆為等價變異(見 `sgud/exp/experience.md`);opt 判型(2026-12-01)另 8 個變異全殺(還原舊判定、只看 `typeof`、不檢、只看 toString 標籤、不收他 realm、原型之原型為 null 即收、判型不捕捉例外、舊判定去掉標籤),其中「不收他 realm」只有他 realm 之案抓得到.2026-12-06(第 951 項):機械變異檢查(基準為 `HEAD` 之 `src/`)17 個變異全殺、存活 0;改前版跑新測試 354 案紅(下溢與長串耗時 67、非一般物件 opt 124、無效 type 80、無效 useOneTurn 68、debug 警告 12、其餘 3),改後全綠;原始碼層另 3 個變異(預設 type 改 pow2、預設 useOneTurn 改 false、數字字串不轉換)於 L3 對拍語料各得 1738～4481 筆差異.第 1368 項(純量改 `chkValue`、`type` 改 `rd.enum`):機械變異檢查 20 個變異全殺、存活 0.

## R-LEN-01 輸入長度不足以產生有意義之頻譜或濾波結果時,入口即拋錯

**規則**:`spectrum1d`、`spectrum2d`、`filter1d`、`filter2d` 於入口、資料檢測(R-PARAM-01.2／.3)之後、`dt` 檢測之前,檢輸入長度;不足即同步 throw `Error`,與 R-PARAM-01 同通道、不回顯值.`fft1d`、`ifft1d`、`fft2d`、`ifft2d` 長度 1 為正確之 1 點 DFT(R-DFT-01),**不套本規則**.

**單一擁有者**:`src/_chkParam.mjs` 之 `chkMinLen`(1D)與 `chkMinShape`(2D,先列後行);各函數之最小長度數字寫在該函數入口之呼叫(`git grep` 可盤點),JSDoc 與測試鎖定同一數字.本規則為 FFT 特有(非通用種類檢測),wsemi 共用檢測函數發布後本檔兩函數仍保留.

| 函數 | 最小長度 | 訊息(逐字,不帶值) |
|---|---|---|
| `spectrum1d` | `arr` 4 點 | `invalid arr: must be an array with at least 4 elements` |
| `filter1d` | `arr` 2 點 | `invalid arr: must be an array with at least 2 elements` |
| `spectrum2d` | `mat` 4 列且 4 行 | `invalid mat: must be an array with at least 4 rows`;`invalid mat[0]: must be an array with at least 4 columns` |
| `filter2d` | `mat` 2 列且 2 行 | `invalid mat: must be an array with at least 2 rows`;`invalid mat[0]: must be an array with at least 2 columns` |

- **R-LEN-01.1 判定長度為輸入長度**:`dft` 與 `pow2` 一致,以呼叫端給之長度判定,不看 `pow2` 補零後點數(補零後之點數與頻率軸是補零之產物,不是資料之資訊量).
- **R-LEN-01.2 順序**:資料容器、結構與元素(空陣列、非矩形、無效元素)→ 長度(2D:先列後行)→ `dt` → `hzStart` → `hzEnd` → opt.元素無效者仍報 `invalid arr[i]: must be a valid number`,空陣列仍報 `invalid arr: must be a non-empty array`.
- **R-LEN-01.3 訊息**:`invalid <名稱>: must be an array with at least N elements|rows|columns`,依 R-PARAM-01.7 之 `must be <描述>` 寫法;2D 以名稱區分維度(列為 `mat`、行為 `mat[0]`)並於描述寫明 rows／columns.
- **R-LEN-01.4 失敗無副作用**:不改寫呼叫端資料.

**最小長度之依據(實測,`type:'dft'`;探測腳本輸出見 2026-10-31 修正報告)**:
- `spectrum`:輸出為正頻半部 `floor(n/2)` 點.n=1 回空;n=2、3 只有直流點(頻率軸無非直流點);n≥4 才含非直流頻率點.2D 各軸各自如此(任一軸不足 4 點,該軸頻率恆為 0;軸長 1 則為空).故 `spectrum1d` 為 4、`spectrum2d` 各軸 4.
- `filter`:全部 n 個 bin 皆參與遮罩,帶通須能區分直流與非直流 bin.n=1:`useOneTurn:true` 週期 `(n-1)*dt` 為 0、頻率 `0*Infinity` 為 `NaN`、輸出恆 0(2D 為任一軸長 1 即全 0,另一軸再長亦然);`useOneTurn:false` 只有直流 bin,頻帶無從界定(2D 退化為 1D).n=2 起有非直流 bin,`filter1d([3,5],1,0,0.01)` 為 `[4,4]`、`filter1d([3,5],1,0.01,1e6)` 為 `[-1,1]`.故 `filter1d` 為 2、`filter2d` 各軸 2.
- `pow2` 補零至 4 點,故修前長度 1～3 於 `pow2` 有輸出(補零之產物);仍依 R-LEN-01.1 以輸入長度拒收.

**已知不處理 / 可調整處**:
- 最小長度為依演算法與「頻率軸至少 1 個非直流點」之判準所定(原則 3 歧義收嚴);若改採「輸出非空」判準,`spectrum1d` 降為 2、`spectrum2d` 各軸降為 2,只需改入口之數字與 JSDoc、測試之 `min`.
- `spectrum` 之奇數 n 因取 `floor(n/2)` 而不含第 `(n-1)/2` 個正頻 bin(如 n=3 不含 bin 1、n=5 不含 bin 2):既有行為,frozen 輸出測試(101 點)鎖定,不在本規則範圍.
- `spectrum2d` 之 2×N、3×N 等長度 2、3 之軸亦拒收(各軸 4);若認為只需「輸出含非直流點」(2×4 即有),另案裁示.

- 盤點指令(於套件根):`git grep --untracked -n -E "chkMinLen\(|chkMinShape\(" -- "src/*.mjs"`;期望 `_chkParam.mjs` 之 2 個定義與 `spectrum1d`／`filter1d`(`chkMinLen`)、`spectrum2d`／`filter2d`(`chkMinShape`)各 1 個呼叫.
- 站點全集(8 個對外函數):已套＝`spectrum1d`、`spectrum2d`、`filter1d`、`filter2d`;刻意不套＝`fft1d`、`ifft1d`、`fft2d`、`ifft2d`(長度 1 為正確之 1 點 DFT).
- 測試:`test/unit-minlen.test.mjs`(82 案:各函數長度不足之各形態〔1D 長度 1..min-1、2D 形狀 1..5×1..5〕× `dft`/`pow2` × `useOneTurn` 真偽與未給 opt、恰為最小長度不拋與其值依 DFT 定義、順序、`fft` 家族長度 1 不拒收);單檔:`node node_modules/mocha/bin/mocha.js --no-parallel test/unit-minlen.test.mjs --timeout 180000`;全套 `npm test`.輔助:`test/tools/expectInvalid.mjs`(同步 throw 且訊息全文相符,`unit-param` 與 `unit-minlen` 共用).
- 品質:變異測試 31 個全殺(還原修正之 M01～M04 只有 `unit-minlen` 抓得到;過嚴之 M30、M31〔`fft1d`/`fft2d` 加最小長度〕被 `unit-minlen` 與 `unit-len1` 抓到).
- 破壞性變更(2026-10-31):長度不足者由回傳退化結果改為拋錯,詳 README〈Breaking changes〉.原 `unit-len1` 中對長度 1 之 `filter`／`spectrum` 斷言(全通帶回原值、頻譜欄位有限)隨規則廢止,改由 `unit-minlen` 斷言拋錯;`unit-param` 之 `spectrum2d` 基準資料由 2×4 改為 4×4(`2dq` 形狀).

## R-DT-01 `dt` 須能得出頻率軸

**規則**:`spectrum1d`、`spectrum2d`、`filter1d`、`filter2d` 之 `dt` 除為正數外(R-PARAM-01.5),該方向算得之頻率間隔 `df` 與最高頻率 `df*(n-1)` 皆須為有限正數;不符者視同無效之 `dt`,同步 throw 同一訊息 `invalid dt: must be a positive number`,不另立訊息.

**單一擁有者**:`src/_chkParam.mjs` 之 `chkDf(dt, len, useOneTurn, type)`,判定並回傳 `df`;各函數以其回傳值運算,不自行再算 `df`.

- **R-DT-01.1 公式**:`df = 1 / (dt * (n-1))`(`useOneTurn:true`)或 `1 / (dt * n)`(false);`n` 為轉換後之點數(`pow2` 為補零後).不改寫成 `(1/dt)/(n-1)` 等同義式:會使一般輸入之末位改變.
- **R-DT-01.2 二維**:列、行兩個方向各自以該方向之點數判定,任一不符即拋錯.
- **R-DT-01.3 順序**:資料 → 最小長度 → `dt` 之種類 → `hzStart` → `hzEnd` → opt → 本判定 → 轉換(判定須用到點數、`type` 與 `useOneTurn`).
- **R-DT-01.4 界線**:`dt` 不小於約 5.6e-309 且 `n*dt` 不大於約 1.8e308 者必通過.

**why**:`dt*(n-1)` 溢位時 `df` 為 0,`spectrum1d` 回空陣列、`filter*` 之 `[0,0]` 帶變成全通;`df` 溢位時 `0*df` 為 `NaN`,直流分量被濾掉而輸出全 0.兩者皆不報錯而結果錯誤.

- 盤點指令(於套件根):
  - 呼叫站點(期望 7 行:1 定義;`spectrum1d`、`filter1d` 各 1;`spectrum2d`、`filter2d` 各 2):`git grep --untracked -n -F "chkDf(" -- src`
  - 自行由 `dt` 計算者(期望只有 `_chkParam.mjs` 之 1 行;註解以外):`git grep --untracked -n -E "^[^/*]*= 1 / " -- src`
- 站點全集(收 `dt` 之對外函數):已套＝上列 4 個;刻意不套＝`fft1d`、`ifft1d`、`fft2d`、`ifft2d`(不收 `dt`).
- 測試:`test/unit-dtrange.test.mjs`(4 個函數 × 長度與形狀 × `type` × `useOneTurn` 之上下界兩側、二維僅一個方向不符、`pow2` 以補零後點數判定、順序、不改寫輸入).

## R-NORM-01 兩分量之平方和開根號不得提早溢位或下溢

**規則**:由兩個有限分量求長度(`spectrum1d`、`spectrum2d` 之 `ampl`,`filter2d` 之徑向頻率)一律經 `src/_norm2.mjs` 之 `_norm2(a, b)`,不直接寫 `Math.sqrt(a ** 2 + b ** 2)`.

- **R-NORM-01.1 一般範圍照原式**:以 `Math.sqrt(a ** 2 + b ** 2)` 計算,只有平方和為無限大,或平方和小於 `2 ** -1022` 而兩分量不全為 0 時,才改以 `Math.hypot`.不一律用 `Math.hypot`:它與原式於一般輸入之末位可能不同,會改變既有結果.
- **R-NORM-01.2 界線**:分量約大於 1.3e154 或小於 1.5e-154 時才會走 `Math.hypot`.

**why**:分量之平方超出數值範圍時,原式得 `Infinity` 或 0(或失去位數),而長度本身仍可表示;`filter2d` 因此對極大、極小之頻率選到與 `filter1d` 不同之頻格.

- 盤點指令(於套件根):
  - 呼叫站點(期望 4 行:1 定義、`spectrum1d`、`spectrum2d`、`filter2d` 各 1):`git grep --untracked -n -F "_norm2(" -- src`
  - 直接寫平方和者(期望只有 `_norm2.mjs` 之 2 行;註解以外):`git grep --untracked -n -E "^[^/]*(Math\.sqrt\(|\*\* 2( |$))" -- src`
- 站點全集:已套＝上列 3 處;刻意不套＝無(`filter1d` 之頻率為單一分量,不求長度).
- 測試:`test/unit-norm2.test.mjs`(函數本身:一般範圍逐位同原式、界線兩側、單一分量、`NaN` 與 `Infinity`)、`test/unit-magnitude.test.mjs`(經對外函數).

## R-DFT-01 `type:'dft'` 之轉換核心(任意長度之真實 DFT,以 ml-fft 計算)

**規則**:

- **R-DFT-01.1 定義**:`type:'dft'` 為真實 n 點(m×n 點)DFT,任意長度、不補零;反轉換除以點數且只取實部(`ifft1d` 回數字陣列、`ifft2d` 回數字矩陣,虛部捨去;`pow2` 亦同,JSDoc 與 README 載明);長度 1 與 1×1 回 `[[x,0]]`／`[[[x,0]]]`(只限 `dft`;`pow2` 先補零,回 4 個與 4×4 個 `[x,0]`).
- **R-DFT-01.2 單一核心**:一維複數轉換只有一支 `_dftLines(res, ims)`(擁有者 `src/_dftLines.mjs`;吃多條同長度之實部、虛部數值陣列,原地轉換),`_fft1dDft`／`_fft2dDft` 只做取值、共軛、轉置與組輸出,不自寫轉換;反轉換以「輸入取共軛後做正轉換再除以點數」實現.
- **R-DFT-01.3 長度分支**:n=1 不動;n=2 自行做蝶形(ml-fft 之 n=2 旋轉因子表有誤);其他 2 冪次用 ml-fft `FFT.fft`;非 2 冪次用 Bluestein,摺積長度 `get2n(2n-1)`,chirp 角度以 `(j*j) % (2n)` 整數化簡並平移至 (-n,n] 後才取三角函數(大 j 之 `j*j` 直接乘 π 會累積角度誤差).
- **R-DFT-01.4 全域狀態**:ml-fft `FFT.init(n)` 為模組層全域狀態(`pow2` 路徑共用),每一趟呼叫前皆重新設定,不得快取「上次之 n」.
- **R-DFT-01.5 二維**:先逐列、轉置後逐行,各一次呼叫 `_dftLines`,使同長度之線共用一組旋轉因子與卷積核.
- **R-DFT-01.6 取值與相依**:核心以直接索引取值,不以字串路徑(lodash `get`)逐元素讀取;不依賴 mathjs.
- **精度**:對依定義之 O(n²) 參考解,相對誤差(分母為輸出最大絕對值)≤ 1e-13,適用測試所列長度(1～4099)與形狀(至 101×64).

**why**:原以 mathjs `fft` 計算,時間耗在型別分派與逐元素建立 Complex 物件(512×512 約 6 秒),且非 2 冪次長度之誤差隨長度快速增大(4099 點約 6e-12).Bluestein 為自寫:既有相依 ml-fft 只有 2 冪次長度之 FFT,任意長度無對應函數;只為此新增相依不採(第 1478 項定案).

- 盤點指令(於套件根):
  - 核心呼叫(期望 4 行:1 定義、`_fft1dDft` 1、`_fft2dDft` 2):`git grep --untracked -n -E "_dftLines\(" -- src`
  - 全域狀態設定(期望 5 個呼叫:`_dftLines` 2、`_fft1dPow2` 1、`_fft2dPow2` 2;另 `_dftLines.mjs`、`get2n.mjs` 之註解各 1):`git grep --untracked -n -F "FFT.init(" -- src`
  - 核心檔之字串路徑取值與 lodash(期望 0):`git grep --untracked -n -E "lodash-es|\bget\(" -- src/_dftLines.mjs src/_fft1d.mjs src/_fft1dDft.mjs src/_fft1dPow2.mjs src/_fft2d.mjs src/_fft2dDft.mjs src/_fft2dPow2.mjs`
  - mathjs 殘留(期望 0):`git grep --untracked -n -w mathjs -- src package.json package-lock.json`
- 站點全集(經 `_dftLines` 者):`_fft1dDft`(正、反)、`_fft2dDft`(正、反,列與行);刻意不套:`_fft1dPow2`／`_fft2dPow2`(補零至 2 冪次後直接呼叫 ml-fft,行為凍結,輸出逐位不變).
- 一致性關係(`dft` 與 `pow2` 對長度 1、2):`pow2` 補零至 N 點(最少 4 點),n 整除 N 時 `pow2` 之 bin `k*N/n` 等於 `dft` 之 bin k(1D;2D 兩軸各自);`ifft` 之輸出總和等於頻譜直流分量之實部(兩路徑皆然);`ifft(fft(x))` 之前 n 點為 x(`pow2` 其後為補零之 0);全通帶(`useOneTurn:false`、`hzStart:0`、大 `hzEnd`)之 `filter` 輸出等於輸入(`filter` 長度 1 依 R-LEN-01 入口拋錯,本關係只適用長度 2 以上).
- 測試:`test/unit-dftcore.test.mjs`(152 案:各列長度與形狀 × 常數/脈衝/頻率/交替/極大極小/數字字串/亂數之參考解比對、反轉換與往返、線性/Parseval/共軛對稱/循環平移、ml-fft 全域狀態不外漏、`pow2` 補零)、`test/unit-len1.test.mjs`(44 案,長度 1、2;`pow2` 之長度 1 與 1×1 各回補零後之 4 點與 4×4 點;反轉換只回實部);參考解 `test/tools/dftRef.mjs`(整數取餘角度、Neumaier 補償加總,不經任何 FFT 函式庫)、案例 `test/tools/dftCases.mjs`;單檔:`node node_modules/mocha/bin/mocha.js test/unit-dftcore.test.mjs --timeout 180000`;全套 `npm test`.
- 已知限制:ml-fft 以遞推產生旋轉因子,大 2 冪次長度(65536)之誤差約 9e-15(較直接計算大數倍,仍遠低於 1e-13);`ifft(fft(x))` 之往返誤差於 65537 點約 2.4e-13(兩次轉換累積),不在上列 1e-13 之適用範圍.
- 破壞性變更(晚於 1.0.102):`type:'dft'` 之值末位不同(非 2 冪次大長度與舊版之差可超過 1e-13,因舊版誤差較大),形狀、訊息與 `pow2` 輸出不變;詳 README〈Breaking changes〉.
- 破壞性變更(2026-10-31):`type:'dft'` 長度 1 之 `fft1d`／`fft2d` 由 `[[undefined,undefined]]` 改為 `[[x,0]]`;`useOneTurn:false` 之 `filter1d`／`filter2d` 對長度 1 由回 0 改為回原值(1.0.34;其後 R-LEN-01 將長度 1 之 `filter`／`spectrum` 改為入口拋錯);詳 README〈Breaking changes〉.
