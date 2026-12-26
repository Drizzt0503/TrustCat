# TrustCat v0.2 — 戰國貓武將
非官方的原創戰術研究原型。主要目標：先有可以正常遊玩的戰鬥介面，同時保留純函式、REST API 及 headless 大量模擬，供下一階段研究數值與主觀遊戲體驗。

## 網頁遊玩入口
[公開試玩（GitHub Pages）](https://drizzta007.github.io/TrustCat-playtest/)；也可直接用瀏覽器開啟 `dist/index.html`。單一 HTML 含同一套 v0.2 戰鬥引擎、資料與 UI，不需要 Node.js、API、網路或帳號。瀏覽器記錄僅保存本機戰績。
- 選戰場、天候、攻擊/守備/奇襲陣型。
- 圖鑑加入武將、移除武將、指定主將，Cost 上限 10、隊伍最多 5 位。
- 站位格：點我方棋子，再點可部署的格子，或另外一名我方棋子交換。變更組隊或陣形時恢復預設位置。
- 技能詳情可啟用或停用該卡已選錄的最多 3 項技能。
- 點「出征」後全自動模擬；可暫停、逐步、跳到結果或改速度，不影響模擬結果。
- 進階區可固定 seed、匯出配置/結果、編輯任意數值與批次測試（瀏覽器單次 1000 場上限）。
如果 Android 檔案預覽器不執行 JavaScript，請下載並以支援本機 HTML 的桌面瀏覽器開啟。
公開試玩由 [獨立部署 repo](https://github.com/drizztA007/TrustCat-playtest) 提供；僅部署靜態 HTML，不提供遠端 REST API。原始碼與測試維護在本 repo。

## 開發與 API（Node.js 20+）
無第三方套件。
```sh
npm run build
npm start
# http://127.0.0.1:8080
npm test
node src/cli.mjs battle examples/historical.json 42
node src/cli.mjs battle examples/historical.json 42 --no-trace
node src/cli.mjs batch examples/historical.json 1 1000 > result.json
```
`src/v2.mjs` export `makeScenario`, `validate`, `simulateV2`, `batchV2`; `src/dispatch.mjs` 選擇 version=2 或 v0.1 格式（舊核心與例檔保留）。引擎沒有 Node 或 DOM 相依，build 將同一份模組嵌入單一 HTML。網頁直接執行該引擎，本機 REST API 同一引擎透過 worker thread 運算；不會因畫面播放速度而變更結果。

| HTTP | 路徑 | 內容 |
|---|---|---|
| GET | /api/health | 版本 |
| GET | /api/catalog | 武將、技能、陣形、戰場和關卡 |
| GET | /api/scenario | 完整預設 v2 scenario |
| POST | /api/battle | {scenario,seed,trace:true} |
| POST | /api/batch | {scenario,seed,count:100} |

API 預設只綁本機；勿直接公開無驗證的開發伺服器。HTTP 批次最多 10000 場、兩個運算工作、30 秒上限；大實驗建議 CLI 分批。請保存完整 scenario 及 seed，不依賴目前畫面狀態。批次 seed 為 seed+i，32-bit unsigned。結果含勝負、回合、行動、HP、傷害、治療、護衛、閃避、技能使用次數及每場結果。trace 模式包含每個事件及當下棋盤狀態。

## 原版參考資料與重現範圍

- [台版發行商 2012 年進階指南](https://gvo.wasabii.com.tw/notice/noticeContent.aspx?K=17583)：戰前依天候、地形、兵種和陣形調整策略；攻擊與守備陣形參考 10% 數值（原作亦有角色站位行為差異）。
- [日本官方 2012 年 4 月更新](https://www.gamecity.ne.jp/nobunyaga/news/body_0238.htm)：屬性特性、策略與物理傷害、Cost 及防守行為有關。實際歷代平衡曾改動。
- [2012 年玩家整理的武將數值](https://dude531.pixnet.net/blog/posts/5044965331) 與 [技能及習得條件表](https://dude531.pixnet.net/blog/posts/5044989547)：採用早期 21 個卡 ID，五維及 Cost 照錄其早期基礎欄位，不混入 Lv20 滿值或後期覺醒。僅選錄原卡可習得的部分技能，不等於完整原版技能庫。武將名稱使用真實歷史人物名稱，棋子與 UI 原創。各卡與技能資料、來源在 `data/cards.mjs`。
- [台灣玩家的原版兵種與五輪攻略](https://www.ptt.cc/bbs/nobunyaga/M.1353041916.A.205.html)（2012，社群資料，不是官方公式）：足輕移動 2 射程 1、騎馬移動 4 射程 1、鐵砲移動 2 射程 2；平原騎馬攻擊 +20%、山岳足輕 +20%；晴天鐵砲 +20%、雨天 -15%。本版採此資料，山岳騎馬移動減 2 是暫定值，風屬性移動 +1 也是暫定。
- [玩家傷害公式推導討論](https://forum.gamer.com.tw/C.php?bsn=19881&snA=341) 與 [技能知識](https://forum.gamer.com.tw/Co.php?bsn=19881&snA=37721) 反映歷次調整及測試誤差。不把社群推論或未知係數當作官方原始程式。

### 數值約定
21 名、27 種實作技能，例：織田信長 1003 為極卡火鐵砲 Cost3，攻96 防91 速87 德62 策83，原版參考可習得三段射擊、必殺、雨火繩等；阿市 1002 為極卡水足輕 Cost3，攻74 防84 速82 德98 策73。本版對應技能作用：連擊、三段射擊、突擊（範圍）、焙烙玉（術攻）、治療／內助／小豆袋、守護／信義仁、援護、反擊、被動及暫時增益。
每人初始兵力 1000（早期最大兵力的簡化設定）；暫定 18 回合上限、主將退場判勝、超時平手。未知的精確傷害公式、技能機率、倍率、範圍/持續時間及行動 AI 都是明確可編輯的近似參數。尚無訓練曲線、技能等級、傳授、五輪奧義、完整狀態異常或後期卡片。未做平衡最佳化。
物理傷害基礎值採攻×damageScale×兵種/地形/天候倍率 − 防×defenseScale；術攻採策×magicScale − 對方策×magicDefense。之後技能、暴擊、閃避、地形、護衛、亂數及最低傷害影響結果。技能發動依技能 chance、策及屬性計算；所有常數在 JSON。暫定數值不是逆向證實的原作公式。

## 試玩記錄
瀏覽器實際用一般遊戲入口，不靠 API 直接操控：
- 同 seed 42，推薦守備陣對入門：3 回合勝利。
- 推薦守備陣對進階鐵砲隊：9 回合戰敗。
- 改成織田、森蘭丸、雜賀、酒井四人攻擊陣：5 回合戰敗。
- 不換任何武將，只換配置順序為織田、雜賀、酒井、森蘭丸：5 回合勝利；森蘭丸治療 892、護衛 3 次。
- 新增直覺的戰前站位格後，實際將片倉小十郎移到 (2,2)，確認配置 JSON 同步，從網頁跑 100 場並得到完整統計，之後恢復預設。
同一個進階鐵砲關卡 seeds=1..100，推薦守備陣 17勝83負，改成同隊攻擊陣 54勝46負；雙鐵砲配置（上面最後一組）93勝7負。這些是原型試玩數字，非原版遊戲勝率或正式平衡驗證。
13 個自動化測試通過（舊版核心、歷史卡資料、固定種子、headless、HTTP/CLI、位置、技能機率及單場/批次一致性）。實際瀏覽器完成出征、跳結果、換武將、陣型、站位與批次測試；未完成實機手機測試。

## 後續
先改善戰報中 AI 決策原因、技能價值與站位可讀性，再收集不同種子、對局、隊伍與數值的受控實驗資料。不要在資料量不足時直接調平衡。
