# 累積經驗

本檔為執行工作時特有之累積經驗,留給後續之嘗試、執行與判斷,由agent自行編列、擴充與維護.過長時抽出舊者為`experience_<年月日>.md`,並於本檔註明何時抽出.

## 輸入參數檢測(2026-10-31,R-PARAM-01)

- **lodash `get(arr, i, 0)` 會靜默掩蓋缺值與無效值**:預設值只在結果為 `undefined` 時生效,`get(1, '0', 0)` 為 0,故 `ifft1d([1,2,3,4])`(元素非 `[re,im]`)舊版回全 0 而不報錯;`get(opt, 'type', 'dft')` 對非物件之 opt 亦靜默回預設.檢測改於入口以顯式迴圈逐元素進行,不再用 `get` 取資料.
- **兩條路徑對同一壞輸入之行為完全不同**:`pow2`(ml-fft)直接對原值做 `+`,`'2'` 與數字串接成字串(直流分量 28 而非 10),`''`／`null` 當 0、`true` 當 1、`'0x10'` 當 16;`dft`(mathjs)拋 `Cannot convert "-" to Complex` 等原生錯誤,且把 `undefined` 當 0.故入口須先檢並轉換,核心只收已轉換之 number.
- **mathjs 15.2.0 之 `fft` 對長度 1 之結果(已於 R-DFT-01 修正,見下節)**:先前誤記為 `NaN`,實為 `[[undefined, undefined]]`(JSON 顯示 `null`).
- **內部串接不對自產中間值再檢**:`filter1d`／`filter2d` 之 fft→遮罩→ifft 以內部 `_fft1d`／`_fft2d` 銜接;若改用公開之 `ifft1d`,輸出溢位成 `Infinity`/`NaN` 時會以 `invalid arr[...]` 誤指呼叫端之 `arr`.
- **本輪新增之 `type` 保護網與入口檢測重複**:`_fft1d`／`_fft2d` 保留 mode／type 之防呼叫端誤用,訊息已改為不帶值;入口之 `optType` 先擋,故保護網為防禦性,變異測試中「入口收任何字串」(M23)因保護網同訊息而為等價變異.
- **變異測試之做法**:把 `src/` 與要驗之測試檔複製到 `./tmp/fft/mut/<編號>/`(只複製檔,不建目錄連結),Node 之 `node_modules` 解析會沿父目錄上溯至套件根,免做連結;腳本內逐一以字串取代植入變異並斷言「取代點存在」(M44 首輪因取代字串寫錯而 NOT-APPLIED,須檢查此狀態);一次取測試鎖合併跑.存活者逐一判是否等價:M44(`filter1d` 之 ifft 忽略 type)為數學等價(2 冪次長度之 dft 與 pow2 逆轉換結果僅差浮點末位),不為其寫位元比對.
- **eslint**:`.eslintrc.js` 有 `no-new-wrappers`、`no-sparse-arrays`;測試以包裝物件(`new Number(1)`)與稀疏陣列為刻意之無效輸入,於測試檔頂以 `/* eslint-disable ... */` 並註明理由.
- **單檔跑 mocha**:`node node_modules/mocha/bin/mocha.js --no-parallel test/unit-param.test.mjs --timeout 180000`;全套 `npm test`(`--parallel`).兩者皆經 `quiet-run --lock`.
- **測試規模**:新矩陣測試 1020 案(全套 1046 案)、全套約 3 秒;表驅動逐值一案,失敗時標題即指出是哪個函數、哪個無效值.

## 最小輸入長度(2026-10-31,R-LEN-01)

- **最小長度要以「輸出裡有沒有非直流點」實測,不憑推論**:`spectrum` 輸出 `floor(n/2)` 點,故 n=2、3 只有直流點(n=2 之 Nyquist bin 與 n=3 之 bin 1 皆被 `floor` 截掉),n≥4 才有非直流點;`filter` 遮罩涵蓋全部 n 個 bin,n≥2 即有非直流 bin.兩者最小值不同(4 對 2)是演算法差異,不是不一致.探測腳本逐 (函數 × 長度 × 路徑 × `useOneTurn`) 印輸出,以自訂序列化區分 `undefined`/`NaN`/`Infinity`(`JSON.stringify` 全顯示 `null`),修前後各跑一次並以比對腳本斷言「有效長度之輸出逐字相同、不足者皆為預期訊息」(152 行不變、180 行拋預期訊息、0 行例外).
- **2D 之 `filter` 任一軸長 1 且 `useOneTurn:true` 時全 0**:該軸 `df = 1/(0*dt) = Infinity`,頻率 `min(0,1)*Infinity = NaN`,徑向頻率 `NaN`,`hzStart <= NaN` 為 false 而全部清零——即使另一軸很長;`useOneTurn:false` 則退化為 1D(與對應之 `filter1d` 同值).
- **`pow2` 長度 1～3 修前有輸出,是補零之產物**:補零至 4 點後頻率軸與點數由 4 決定,與資料之資訊量無關;故長度檢查以輸入長度判定(R-PARAM-01.1 兩路徑一致).
- **長度檢查之位置**:放在資料檢測(`chkArr`/`chkMat`)之後、`dt` 之前.若放在元素檢測之前(以原始 `arr.length` 判),`undefined`／`null` 輸入會在取 `.length` 時拋 TypeError 而非 `invalid arr: must be a non-empty array`,且元素無效者會被誤報為長度問題(變異 M28 被 `unit-minlen`、`unit-param` 抓到).
- **訊息寫法**:派工例為 `must have at least N elements`,但規格 V19 與本套件既有訊息(`must be an array with the same length as mat[0]`)皆為 `must be <描述>`,故採 `must be an array with at least N elements|rows|columns`(含例之關鍵詞 `at least N elements`);2D 以名稱區分維度(列 `mat`、行 `mat[0]`)並於描述寫 rows／columns.
- **既有測試之基準資料要跟著檢**:`unit-param` 之 `spectrum2d` 基準為 2×4,新規則下會拋最小長度錯誤(元素無效類測試因元素檢測先於長度而照樣綠,有效資料類測試才紅),改為 4×4 之 `2dq` 形狀(第 2、3 列重複第 0、1 列,使列優先掃描之第一個無效元素仍為第 p 個).`unit-len1` 之長度 1 `filter`/`spectrum` 斷言隨規則廢止,改由 `unit-minlen` 斷言拋錯,不放寬規則去保舊測試.
- **本套件 4 個函數檔為 CRLF,`_chkParam.mjs` 等為 LF**:變異腳本以字串取代植入變異時,須先把讀入之內容 `replace(/\r\n/g, '\n')`,否則多行 `from` 字串不吻合(`NOT-APPLIED`).測試輔助 `expectInvalid` 抽至 `test/tools/`,`unit-param` 與 `unit-minlen` 共用(同一 helper 只定義一次).
- **下游**:盤本機之自有套件庫根(120 個套件,以 node 遞迴走訪、不跟進連結,sanity 為 111 個 package.json 依賴 wsemi)無任何 `package.json` 依賴 `w-fft`,原始碼亦無呼叫四函數者.

## `dft` 長度 1(2026-10-31,R-DFT-01)

- **根因要讀 mathjs 原始碼才準**:`node_modules/mathjs/lib/esm/function/matrix/fft.js` 之 `_fft` 於 `len === 1` 回 `[arr[0]]`(原元素,輸入為 number 即回 number),其餘長度之輸出皆為 Complex(`addScalar`／`multiplyScalar` 與 Complex 運算).故 `out[i].re` 為 `undefined`(序列化成 `null`),並非 `NaN`;先前之記載(`NaN`)來自 JSON 顯示,以 `JSON.stringify` 看輸出會把 `undefined` 與 `NaN` 都顯示成 `null`,探測時須用 `console.log` 或 `typeof`.
- **只有 1D 長度 1 與 2D 1×1 會踩**:2D 之 1×n、n×1(n≥2)因另一軸之運算產生 Complex 而正常(實測 1×1～5×5 共 25 形狀,僅 1×1 出錯);反向(ifft)因輸入皆為 `complex()` 建構之 Complex 而不踩.
- **修正位置選讀出端**:讀出時 `complex(out[i])`(Complex 會被複製,number 轉為虛部 0),不改餵給 mathjs 之輸入,故長度 2 以上之數值不受影響(既有 1046 案 0 改變).另一可行做法是把輸入改為 `complex(x,0)`(mathjs 對長度 1 即回 Complex):實測(隨機資料 n=1..64,`Object.is` 比對含有號零)兩種輸入之輸出逐位元相同,故兩者等價,擇讀出端是因改動點與根因(輸出型別不一致)同處、且不改變餵給 mathjs 之資料.
- **測試預言獨立於被測物**:以樸素 O(n²) DFT(依定義)當預言,對 1D n=1..9、2D 1..5×1..5 全形狀比對,不以 `pow2` 或 mathjs 互驗(兩者之一有誤時互驗會掩蓋).`dft` 與 `pow2` 之一致性須先推導關係(n 整除補零後之 N 時 `pow2` bin `k*N/n` 等於 `dft` bin k;ifft 輸出總和為頻譜直流分量之實部)再寫斷言,不可直接比整個輸出(點數本來就不同).
- **`filter` 之全通帶驗證**:`useOneTurn:false`、`hzStart:0`、`hzEnd:1e6`(`hzEnd` 排除 `Infinity`)時輸出應等於輸入,是檢驗 fft→遮罩→ifft 鏈對長度 1 是否正確之簡單不變式;修前 `dft` 回 0(實測;依程式,頻譜為 `[undefined, undefined]`,反向填值之 `get(arr,'0.0',0)` 遇 `undefined` 取預設 0),修後回原值.
- **變異測試**:14 個變異(還原修正、僅 n>1 才轉換之變體、re/im 對調、共軛、虛部恆 0、反向取虛部、`get2n` 最小值改 2、`type` 恆走 dft、`filter` 排除直流等)全殺;還原修正之 4 個(M01～M04)只有新測試抓得到,印證舊測試對此缺陷無覆蓋.變異腳本逐檔記錄 `byFile`(哪些測試檔抓到)以分辨新舊測試之貢獻.

## opt 之一般物件判定改用 wsemi `isPlainObj`(2026-12-01,第 789 項,R-PARAM-01.6)

- **換前逐案比對新舊判定**:舊自寫判定以 `Object.prototype.toString.call(o) === '[object Object]'` 加「原型為 null 或原型之原型為 null」;與 wsemi `isPlainObj`(只看原型)之差異只在邊界:帶 `Symbol.toStringTag` 者、`arguments`、模組命名空間、get 陷阱對 Symbol 鍵拋錯之 Proxy 由拒改收;原型為手造無原型物件者由收改拒.他 realm(`vm.runInNewContext`)、`Object.create(null)`、已撤銷之 Proxy、`getPrototypeOf` 陷阱拋錯者兩者相同.逐子案比對(舊函數抄自 HEAD)比只看整案紅綠可靠:一案內多個子斷言時,修前紅只證明第一個子斷言有鑑別力.
- **「不呼叫存取器」要用計數斷言**:`Symbol.toStringTag` 之存取器回 `'Object'` 時,舊判定也判為一般物件(結果相同),只有斷言「存取器呼叫 0 次」才分得出.
- **判型改寬之連帶**:包裝一般物件而 get 陷阱一律拋錯之 Proxy,舊判定在讀標籤時即拋而拒;新判定收下後由第一個讀取之鍵(`useOneTurn` 或 `type`)報錯.訊息改變處須補測試並寫入 README.
- **建置**:`src/` 首次引用 wsemi(深層匯入 `wsemi/src/isPlainObj.mjs`),rollup 無 external 而打包進 UMD(約增 300 位元組);驗證時以 `rollupFiles` 輸出至暫存目錄,不重建入版控之 `dist/`.
- **變異**:8 個(還原舊判定、只看 `typeof`、不檢、只看 toString 標籤、不收他 realm、原型之原型為 null 即收、不捕捉判型例外、舊判定去掉標籤)全殺;「不收他 realm」只被他 realm 之案(修前亦綠之鎖定案)抓到,故鎖定案不可因「修前即綠」而省略.

## 參數檢測收斂:isenum／isbol／getOptReader(2026-12-06,第 951 項,R-PARAM-01)

- **換共用判定函數前,先以舊新逐類比對語意差集**:`isenum` 與舊 `parseN2` 之差只有下溢字串(舊:轉為 0 而有效;新:無效)與正則回溯;`use:'positive'`／`'nonnegative'` 與舊 `> 0`／`>= 0` 在 `-0`、`'0'`、`'-0'` 上一致;取值用 `Number(v)`(`Number()` 之空白集合與 `trim` 相同,故與 `isenum` 之去空白一致).
- **opt 改 `getOptReader` 後,舊測試之「結果等於預設」斷言失去鑑別力**:非一般物件視為未給後,『沒讀到鍵』與『讀到預設值』之輸出相同.要以標記資料使讀取與否可由輸出分辨:資料長度取非 2 冪次(`type:'pow2'` 補零,輸出點數與 `'dft'` 不同),並於測試內以斷言守住前提(兩種輸出 `JSON.stringify` 不同);`useOneTurn` 要另選帶通上限(1D 取 0.27、2D 取 0.3 之 4×4)使 true／false 輸出不同——`entries` 預設之 0.3 於 8 點 1D 下兩者輸出相同,直接沿用會得無鑑別力之案.
- **只讀自有屬性之測法**:`vm.runInNewContext("Object.prototype.type = 'pow2'; ({})")` 得他 realm 之一般物件而帶繼承之鍵,污染只在該 realm 內;舊 `opt[key]` 讀得到繼承之鍵,新版不讀.模組命名空間物件取自有鍵,用 `await import('data:text/javascript,export const type = "pow2"')`(不需另建檔).
- **`opt.debug` 警告之測試**:去重表為行程級(同函數名前綴同鍵一次),每案前須 `getOptReader.resetWarned()`;`funLog` 之第二參數為 `{ fn, reason, key }`,`reason` 為 `invalid`(不屬該鍵種類)或 `unreadable`(讀取拋錯);警告不含輸入值,測試以含 `SECRET` 字樣之輸入驗之.opt 非一般物件時 `debug` 與 `funLog` 讀不到,不警告.
- **長串回溯實測(Node v24.22.1)**:舊正則 1 萬位 139 ms、2 萬位 629 ms、4 萬位 2819 ms(平方成長);新式 100 萬位 3 ms.測試以 4 萬位加上限 500 毫秒守住(修前約 4.7 秒紅、修後約 0 毫秒).
- **打包體積代價**:採 `getOptReader` 後,其依賴(`iseint`、`cint`、`_numOpt` 等)被 rollup 一併打包,UMD 由 204914 增至 261540 位元組(+55.3 KB,+27.6%;以同法打包改前 `src/` 得 204914,與入版控之 `dist/` 同).瀏覽器端使用者有此代價,已列回饋(wsemi 可否使 `getOptReader` 之整數與數值讀取按需載入).
- **對拍(L3)與其自檢**:語料 13770 筆呼叫(8 函數 × 資料長度 1～128 與 2D 十種形狀 × 數字／數字字串／混合／特殊值〔`-0`、`5e-324`、`0e-400`、`.5`、`1.`、`00012`、`1E3`〕× 15 種 opt 形態 × dt 與帶通組合),逐位比對(number 以 IEEE754 位元,區分 `-0`);工具自檢以「多一筆」「少一筆」「改一個數字 +1 ulp」三種變異皆判為不同;語料之鑑別力以原始碼層 3 個變異驗(預設 type 改 pow2、預設 useOneTurn 改 false、數字字串不轉換),各得 3903、1738、4481 筆差異.
- **機械變異工具之涵蓋範圍**:`mutcheck` 只在改動行之語法點產生變異,本輪僅 17 個(皆在 `_chkParam.mjs`),8 個入口檔之改動行(`getOpt(函數名, opt)` 之函數名字面值)不產生變異;函數名是否與入口相符改由 `unit-param` 之警告案(逐入口斷言前綴)守住.

## 純量改 chkValue、opt.type 改 rd.enum(2026-12-19,第 1368 項,R-PARAM-01)

- **純量與陣列元素用不同之 wsemi 函數是刻意的**:`dt`／`hzStart`／`hzEnd` 每次呼叫只檢 1～3 次,用 `chkValue`(訊息由 wsemi 組成);陣列元素以百萬計,維持 `isenum`(`chkValues` 較慢,待其加快路徑).兩者對有效數字之定義相同.
- **「收拒與訊息不變」之對照法**:同一腳本分別匯入改前副本與改後之 `src/`,把 85 個值 × 3 範圍、8 個公開函數 × 51 種 opt ×〔無 debug／funLog／console.warn〕之回傳值(區分 `-0`)、訊息、警告、被測值方法之呼叫次數寫成逐列 JSONL 再比;另以同法比兩版打包之 UMD(公開函數).採信 0 差異前先以 3 個改壞之副本(界值、訊息、列舉)驗工具,各得數百列以上差異.
- **打包體積**:`chkValue` 會帶入 `_chkKind`(全部種類之判定),UMD 增 8870 位元組(217852 → 226722);只用 'N2' 亦然.
- **README／帳本之「哪一版起」**:以各提交之 `package.json` 版號加上該提交之 `dist/` 實呼該行為(vm 內載入 UMD,比對提交前後)即可確定,不必連網查套件庫.

## `chkValues` 改用評估(2026-12-19,第 1370 項下游,R-PARAM-01)

- **全程增幅的大頭在小陣列與瀏覽器,不在百萬點**:`pow2` 1024 點之 `fft1d` 約 0.07 ms,檢測固定成本(9.5→33 µs)即佔 25% 以上;瀏覽器無 `util.types`,`chkValues` 走一般路徑(`Object.keys` 加逐元素 `getOwnPropertyDescriptor`),百萬點檢測 17→90 ms.只量百萬點之 Node 全程(+2～7%)會得出相反結論.
- **同一行程內交錯量新舊版雜訊大**:首輪得 1024 點 `fft1d` +89% 而檢測差僅 29 µs;改為每版各開一行程再量,才得可信之增幅.宣告「增幅逾門檻」前以分離行程複量.
- **代入逐元素檢測不划算**:`chkMat` 逐列呼叫 `chkValues` 慢約 3 倍(百萬元素 13→35 ms),`ifft` 之複數對逐對呼叫慢約 13 倍(43→577 ms),且存取器元素之處置不同;複數對與矩形結構檢測維持自寫.
- **`git archive` 取改前版會帶 CRLF**(`core.autocrlf=true`):本套件 `src/_chkParam.mjs` 與 `test/unit-param.test.mjs` 之工作樹原為 LF,以副本覆蓋還原後須轉回 LF,並以 `git ls-files --eol` 與 `git diff --quiet HEAD` 回驗.
- **體積量測**:以發布腳本同一打包設定建置至暫存目錄再比,不動 `dist/`;`chkValues` 令 UMD 增 2017 位元組(gzip +504),其 `_chkKind` 已因 `chkValue` 而打包.

## `type:'dft'` 改以 ml-fft 計算、移除 mathjs(2026-12-22,ft1478,R-DFT-01)

- **耗時在函式庫之型別分派,不在 FFT**:mathjs 之 512×512 約 6 秒,改 ml-fft＋Bluestein 約 25 ms;`pow2` 路徑原以 `get(mat, `${i}.${j}`)` 逐元素取值,改直接索引即由 207 ms 降為 27 ms(演算法未變).
- **ml-fft 之三個性質**:①`FFT.init(2)` 之旋轉因子表有誤(n=1、4 以上正確);②`init(n)` 為模組層全域狀態,跨路徑共用,每趟都要重設;③旋轉因子以遞推產生,大 n 之誤差緩增(65536 約 9e-15,直接計算約 6e-16),要更準須自寫 radix-2,本輪依指定沿用.
- **Bluestein 之角度**:`(j*j) % (2n)` 再平移至 (-n,n] 使小 n 誤差約減半(n=7:1.1e-15 → 4.6e-16).非 2 冪次時 `get2n(2n-1)`、`get2n(2n)`、`get2n(2n+1)` 恆相等(3～100000 全驗),故此處 ±1 之變異為等價.
- **與舊實作比精度要看基準**:以依定義之補償加總為參考(另以 double-double 互驗);逐案比「新 ≤ 2× 舊」在舊值近乎精確(脈衝、常數,1e-18 對 1e-16)時無意義,按長度取最大值才可讀.
- **「與舊版之差在 X 以內」不等於「誤差在 X 以內」**:舊實作於非 2 冪次大長度本身誤差就大(4099 約 6e-12),對外文件要寫對定義之誤差,不寫對舊版之差.
- **逐位相等釘住第三方捨入之測試**:換實作時 8 檔 12 案紅,改容差 1e-12(`test/tools/approx.mjs`);以錯誤 DFT 之變異驗容差仍抓得到(只跑該 8 檔,13 種刻意做錯之轉換含 1e-9 相對偏差全數轉紅).
- **變異存活多為無作用之改法**:`Float64Array` 之 `[-1]`、`[n]` 寫入無作用、`new Array(undefined)` 隨後被整段賦值,故迴圈界線 ±1 與配置引數之變異逐位相同(25 列存活中 21 列);判等價用「把變異套到 `src` 複本逐位對拍」比逐列推演省事.
- **摺積長度其實只須 ≥ 2n−2**(卷積核為偶函數,下標差 ±(n−1) 重合處同值):只影響 n=2^k+1(65537 之 m 減半、較快較準),本輪依定案沿用 `2n−1`,未改.

## 極端之 `dt` 與平方之溢位、下溢(2026-12-30,ff1803,R-DT-01、R-NORM-01)

- **lodash `range` 會夾值,不因無限大之終點拋錯**:`range(0, Infinity, df)` 之終點被夾為 `Number.MAX_VALUE`,故極小 `dt` 時 `spectrum1d` 不拋 `RangeError`,而是回看似正常之少數幾點.單憑讀碼推測之拋錯要實跑才算數;靜默之錯誤比拋錯更難發現.
- **四個函數之症狀各異而根因同一**:同一個 `df` 為 0 或無限大,在 `spectrum1d` 是空陣列,`spectrum2d` 是全 0 或 `NaN` 頻率,`filter*` 是全通或全 0.在算 `df` 之處判定一次即可,不必逐症狀處理.
- **先判 `df*(n-1)` 即涵蓋 `df`**:點數至少 2(R-LEN-01 保證),`df*(n-1)` 有限則 `df` 必有限,判準只需 `df > 0` 與 `df*(n-1) < Infinity` 兩項.
- **不一律改用 `Math.hypot`**:它與 `Math.sqrt(a**2+b**2)` 於一般輸入之末位常不同,只在平方和溢位或小於 `2**-1022` 時改用,既有結果才逐位不變.
- **下溢之界線在 `2**-1022`,不在 0**:平方和落入次正規數時仍不為 0,但已失去位數(分量約 1e-162 時只剩一個有效位元);只測「變成 0」會漏掉這一段.
- **界線 `<` 與 `<=` 之分別要用特製之值**:平方和恰為 `2**-1022` 而兩種算法末位不同者,須取略小於 `2**-511` 之分量加上平方恰為最小次正規數之分量(`2**-537`);只取單一分量 `2**-511` 時兩種算法同值,分不出來.
- **以 `res.length` 為迴圈界之測試,對空陣列恆為綠**:`filter2d` 回 `[]` 時「直流帶等於平均」一案零次斷言而通過.逐格比對前先斷言形狀;以「回空陣列、回空列、少一列、多一行」四種變異各跑一次改前與改後之測試,列出改前仍綠而改後轉紅者,即知補了什麼.
