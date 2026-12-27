# v0.6 貓合戰與隊伍養成原型
## 目標
同一個純 JavaScript 狀態轉移函數供瀏覽器、REST 與 headless 使用，讓研究者以同一 seed、隊伍及經濟政策反覆實驗。沒有交易所、付費抽卡、網路多人、登入服務或伺服器存檔。單人試玩以 NPC 和虛擬日期模擬陣營合戰。
## 原版參考與實驗初值
- [台版官方指南](https://gvo.wasabii.com.tw/notice/noticeContent.aspx?K=17583)：大名陣營、三路戰線、出征消耗。
- [2013 遊戲指南](https://xm-game.yeyou.com/ziliao/yxts_all.shtml)：陣營鎖定、多日合戰、連戰最多十勝、日結、獎勵。原版多人和現實時間改成單人可立即結算日；戰線推進、NPC 編隊、勝負條件均為本作設計。
- [2011 玩家戰功表](https://forum.gamer.com.tw/C.php?bsn=19881&snA=1394)：功勳階級、五輪獎勵倍率、糧食消耗及傷兵保留比例；歷史版本後來有變動。此處以隊伍平均糧食消耗、每人自身功勳傷兵比例實作。
- [玩家系統指南](https://forum.gamer.com.tw/C.php?bsn=19881&snA=1835)：五輪各至 20、總修練容量 50 逐步增加到 80、三技能。卡片已知習得門檻沿用早期資料；未知門檻的已實作技能暫視為可習得，不聲稱原版條件。
- [玩家抽卡紀錄](https://forum.gamer.com.tw/Co.php?bsn=19881&sn=22148)：普通抽籤 NP 100。稀有度等機率為明示的實驗假設，不是原版官方公布值。
資料與經濟設定：`data/campaign-v1.mjs`。普通籤機率 普68%/珍29%/稀2.7%/極0.3%；福籤 珍60%/稀30%/極7%/寶3%。同稀有度均勻抽。抽到相同卡號仍是獨立武將；只能一個同卡號上陣，未養成未上陣同卡 + 100 NP 可擴充容量 5（本作設定）。
武將正式初始屬性保留；每屬修練 L 增長暫定 `round(base*(1+0.045*L)+0.5*L)`，不是歷史官方成長公式。開局贈送七隻，推薦五隻已預修練至原生預設技能已知門檻，避免一開始無技能。其餘從 Lv0 起步。技能現用 v0.5 代表效果，不含技能等級 1–5 的倍率差異或傳授。
## 狀態轉移
- `createCampaign({seed,rules})` 建立可序列化狀態。
- `campaignStep(state,{type,...},{trace:false})` 傳回新 state/event，戰鬥行動另外回傳 scenario/result；不修改輸入，不使用系統時間、不依賴 DOM。seed 固定，抽卡、戰鬥、友軍戰線三種 RNG 流分開，避免抽卡本身改變同樣陣容的下一場戰鬥。
- `join` faction=takeda/uesugi；`setArmy` ids/captain/formation；`harvest`；`draw` pool=normal/ticket、count；`train` uid/element/levels；`equip` uid/skills；`expandCapacity` uid/duplicateUid；`rest` uid 可省略；`startSortie` lane=north/center/south；`battle`；`chain`；`retreat`；`settleDay`；`newCampaign`。
- NPC 戰力隨日期與連勝提升，三路關卡分平原、河流、山岳雨天；原版戰鬥規則仍由現有 v3 核心處理。初始兵力與最大兵力分開，不把傷兵當作上限。出征鎖定編成、技能、抽卡與養成，戰鬥結算只修改一次狀態。
- 日結可立即進行，當天收成只一次，休息恢復兵力；勝利可獲福籤。貓合戰結束後可重開，持有卡與資源延續。
- REST：`GET /api/campaign/catalog`, `POST /api/campaign/new` (seed/rules), `POST /api/campaign/action` (state/action/trace)。GitHub Pages 是靜態網站；REST 由本機 Node server 提供。
- CLI：`node src/cli.mjs campaign-new 42 > save.json`；將 `{"state":...,"action":{"type":"join","faction":"takeda"},"trace":false}` 存成 step.json 後執行 `node src/cli.mjs campaign-step step.json`。
- 瀏覽器存檔 localStorage；里頁可匯出和匯入 JSON。重播不重算獎勵。存檔為實驗資料，沒有反作弊或跨裝置雲端同步。
## 下一階段規劃（依相依順序）
1. **本次：基礎經濟與養成**：收成、戰鬥資源、NP 普通籤／獎勵福籤、獨立卡實例、原生技能門檻、修練容量、功勳、三路合戰。
2. **完整武將養成**：查證各卡成長至 Lv20、修練時間與玉需求，技能 Lv1–5、技能傳授及強化成功率，加入技能材料消耗與可重現的培養成本模型。尚不做交易所。
3. **里與資源產出**：施設等級、糧田、五輪設施、練兵場與升級策略。以虛擬時鐘＋離線收益模型驗證日常循環，避免實際等待限制研究。
4. **體驗與數值最佳化**：以相同 seed 對比不同策略（先練主將／平均練／先抽卡），衡量新手前五日勝率、資源耗盡率、取得稀卡成本、隊伍多樣性、戰局長度、連勝分布，先做可重現的 baseline 再調整參數。
5. **後續**：五輪奧義、更多卡與深度技能；有了穩定經濟後再考慮異步 PvP 或跨玩家陣營戰。交易所明確排除本階段。

快速基準政策比較：\`node examples/campaign-sweep.mjs 20\`（三組政策各 20 seeds）。抽卡政策未換隊，作為 RNG 與經濟基準，不代表抽卡帶來戰鬥優勢。
