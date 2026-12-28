# v0.9：養成、五輪奧義、里建設、合戰對手、數值實驗室

此版按指定的五項順序建立，保留 v0.8 斜視戰場、戰報動畫、舊 v2/v3 自由演武情境與瀏覽器存檔。不是原版官方數值復刻；所有非歷史已知資料均是明確可修改的研究初值。

## 1. 技能養成

- 原有師範消耗、NP、功勳／相性／稀有度機率、三格技能配置及 Lv5 上限保留。不允許消耗師範重複傳授已習得但未裝備的技能，強化時需先裝備。
- `src/skill-growth-v1.mjs` 集中 22 種已知等級技能的等級效果。守護每級基礎 +10% 發動、早合每級 +5% 攻擊與 -5 行動重量、活法每級 +8% 回復為前版玩家錨點的插值；陣中見舞半徑隨等級提高。其他倍率、反應機率、範圍等按明確的線性級距推估，並在 UI 顯示當級與下一級的差異。未查得的原版升級門檻依前版估值，並非正式 Lv 各級資料。
- 新合戰用 `skillGrowth:1`（Scenario `skillGrowthProfile:"growth-v1"`）。未配置此欄位的舊自由演武照原有公式。既有玩家推估技效在 Lv5 取既有倍率；若資料沒有標註等級，這只是一個實驗錨點。

參考：[早期技能表](https://dude531.pixnet.net/blog/posts/5044989547)、[2012 武將強化及玩法](https://forum.gamer.com.tw/C.php?bsn=19881&snA=1835)、[2012 玩家討論](https://forum.gamer.com.tw/C.php?bsn=19881&snA=1933)、[早合等玩家配平](player-balance-v1.md)。技能等級、相性與消耗有原作依據，機率及未測各級效果並非官方公式。

## 2. 五輪奧義

`data/ultimates-v1.mjs`：侍魂、陷阱、辛若舞、醫心方、設下伏兵、風林火山；前五種對應五輪、風林火山是高階術攻。技能表描述/名字來源與自訂數值分開。每軍出征配置最多三種（此版設計），各指定施展者和連攜者，兩者必須存活並處於連攜範圍。施展者行動時按德值、連攜者德及陣太鼓蓄積，達閾值且有合理目標才發動，取代該次通常行動。同類每側每戰最多一次。未發動不耗卷，連勝時用剩餘庫存。勝利後依施展者功勳給主屬性玉及連攜者屬性玉；獎勵基數參考玩家報告，戰敗回饋尚未實測，此版不回饋。
- 庫存由 `craftUltimate`、`equipUltimate`、`unequipUltimate` 操作。
- Scenario team 可選 `ultimates:[{name:"醫心方",casterId:"a3014",linkerId:"a1003",linkBonus:0}]`。 參數 `ultimateRules` 可覆寫蓄積、範圍、機率、陣太鼓增幅。合戰會自動轉換武將 UID 為戰場 ID。
- 奧義事件與後續技能、傷害、治療事件共用同一戰報動畫。純 headless 也回傳 ultimateUses；不因動畫多扣資源。合戰模式陣太鼓已啟用；舊自由演武仍維持 pending，研究者可匯入合戰情境測試。
- 遊戲史料：[2012 台版發行商介紹](https://gnn.gamer.com.tw/detail.php?sn=64983)，[2011 官方同種奧義每戰一次](https://www.gamecity.ne.jp/nobunyaga/news/body_0093.htm)，[玩家戰報五輪獎勵](https://forum.gamer.com.tw/C.php?bsn=19881&snA=13402)。特別是蓄積公式、範圍、倍率、配置上限和部分未查得的效果是研究估值，非官方數值。

## 3. 里建設

12 種設施：館、水田、米倉、寶物庫、溫泉、奧義開發所、連攜道場及五輪修練場。每種 Lv1–9，每次可排一個建設，下一虛擬日完工。進合戰結算推進虛擬日，不要求等待真實小時。升級以 NP 與相應玉付費；水田增產，米倉/寶物庫提升收成空間，溫泉節省補兵成本、提高日回復；修練場/奧義開發所降低生產成本；開發所 Lv2 解鎖風林火山；連攜道場加快奧義蓄積。戰利品不因超過收成空間而消失，避免舊存檔資源被刪除。設施初始全為 Lv1，與原型舊經濟相容。
資料： [Koei 官方原版說明](https://www.gamecity.ne.jp/nobunyaga/niconico/nobunyaga.html)，[2012 建築玩家指南](https://forum.gamer.com.tw/C.php?bsn=19881&snA=3198)。建造時間、成本、折扣、容量和一日回復為本作虛擬日近似值，非官方表。NPC 模式尚無戰友互訪、多里、地塊佈局；沒有交易所。
`upgradeVillage` 及 `harvest`／`settleDay`；模組 `src/village-v1.mjs` 和 `data/village-v1.mjs`。

## 4. 合戰

三路、三難度、每級兩個對手編成共 18 組。北路騎兵突擊／指揮、中央遠射／狙擊、南路遊擊／反擊／治療。戰前偵察列出下一組隊型與提示，與實際 deterministic seed 匹配。級別取決於合戰日期、連勝數，不根據玩家隊伍強度暗中補正。由 `data/opponents-v1.mjs` 指定陣型、兵力、技能等級和修練級數，使用同一成長與戰鬥規則，精銳可能帶一種奧義。 `opponentStyles:0` 可復原 v0.8 對手配置。
這是手工設計的 NPC 玩法，沒有宣稱是原版實際玩家隊伍或精確合戰配對算法。

## 5. 實驗室

- 自由演武中的單場、批次、保存基準 JSON、調整候選、A/B 和對手矩陣。合戰出征中也可將實際養成隊伍送進實驗室，不消耗資源或推進正式戰績。
- `runExperiment({variants:[{label,scenario},...],seed,count,mode:"compare"|"matrix"})` 為純函式；每組相同 seed 序列，回傳勝率、和局、Wilson 95% 區間、平均回合、傷害、治療、生存、武將與技能統計、逐 seed 結果、配對勝率差與描述性區間。技能每場平均次數，不是條件觸發機率。
- HTTP `POST /api/experiment` 與 CLI `node src/cli.mjs experiment input.json`，每組 1–3000、總場數 ≤6000，網頁每組 ≤1000。HTTP worker 30 秒時限；可在 CLI 分批。保留每組完整 scenario，便於重現；同 seed 並非完全固定兩邊亂數路徑。原版公式未公開，不該把模擬樣本勝率當作復刻完成證據。

## 驗證方式
```sh
npm run build
npm test
node examples/player-journey.mjs 42
node examples/expansion-journey.mjs
node examples/experiment-sweep.mjs 1000
```
