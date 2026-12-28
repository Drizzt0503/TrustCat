# 武將圖鑑與養成規劃 v1（v0.16）
## 玩家使用
在主選單選「圖鑑／規劃」。圖鑑涵蓋 **287 張早期卡**，同名的不同卡號獨立收錄，依實際存檔顯示目前仍持有的卡片及數量（不是歷次曾抽到的圖鑑解鎖紀錄）。支援姓名、日文原名、台版名稱、卡號、稀有度、擅長五輪、兵種及已持有／未持有篩選。點「查看」可看 Lv0–20 各級數值、原生技及其實際修練事件、傳授限制和可原生取得的師範卡。

數值來源：直接採現有 FC2 曲線；逐格辨識日文逐卡觀測（26,782 格）、中文逐卡觀測（80 格）、補缺推估（3,268 格）、抄錄錯誤修正（5 格），共 30,135 格。以 `data/fc2-growth-provenance-v1.mjs` 保存每格標記 J/Z/E/C，從 `docs/audits/fc2-v012/growth-curves.json` 的 `observedPreferredProvenance` 壓縮；單元測試逐格驗證其值與稽核資料完全相符。逐卡玩家資料不是原版官方程式真值，未公開技能係數仍為既有暫定方案。

目標隊伍可直接加入未持有武將，或「從目前出戰隊伍建立規劃」，最多 5 名、Cost 不超過 10、同名武將不可並存，可指定主將、陣型及隊員順序。每個武將可選：
- 從零規劃，或指定實際持有的卡片 UID 為養成基準；預設使用同卡號中總修練最高的卡。若基準卡被消耗／解僱，改從零試算並明示。
- 五輪 Lv0–20，不得超過規則最大器量；現行擅長屬性限制保持。提高其他五輪時同步提高擅長屬性，現有養成高於目標時不假設可降級，以逐項較高值試算。
- 目標技能最多 10、Active 最多 3。以本版原生門檻試算可自然取得的技能，既有永久技能與目標技能的聯集不可視為能自由刪換；若預計超過 10 就警示需要安排傳授先後或改目標。技能 Lv1–5 只適用對應等級技能；主將專用技能配置於非主將會提醒。未達原生門檻、可傳授／強化需求、實際已習得可用師範都明示。
- 每卡／全隊剩餘修練級數、五輪玉總量及資源缺口，試算由同一 `trainingQuote` 產生；若需升級修練場或增加器量，明示目前及要求數值。修練 NP 是完成後所得，不作為扣除。抽卡、設施、器量、技能師範／傳授／強化等另需成本；沒有臆測必然成功或完整總花費。

瀏覽器保存目標規劃使用獨立 localStorage 鍵 `trustcat-catalog-plan-v1:local:<seed>` 或 `trustcat-catalog-plan-v1:player:<id>`，登入／登出切換時使用對應持有資料與規劃，不含登入 token。初始未玩存檔用獨立初始 seed 持久化，避免首項規劃在重整後消失。可匯出／匯入 JSON，或清空規劃，不會匯入或改寫遊戲存檔。規劃只在本瀏覽器保存，不跨裝置同步，沒有自動執行訓練、抽卡或隊伍裝備。

## Headless 與 HTTP
`src/catalog-planner-v1.mjs` 提供純函數 `catalogCards(state, filters)`、`catalogCard(id,state)`、`cardGrowth(id)`、`blankPlan()`、`memberFromCard(state,id,ownedUid)`、`validatePlan(plan,rules)`、`evaluatePlan(state,plan)`。所有函數只讀實際玩家狀態；回傳規劃及計算結果，不執行任何 `campaignStep`。規劃範例：

```js
import {createCampaign} from "./src/campaign-v1.mjs";
import {blankPlan, memberFromCard, evaluatePlan} from "./src/catalog-planner-v1.mjs";
const state=createCampaign({seed:42});
const plan=blankPlan();
plan.members.push(memberFromCard(state,"1001")); // 未持有也可設定
plan.captain="1001";
plan.members[0].training.火=20;
console.log(evaluatePlan(state,plan));
```

- GET `/api/catalog/planner`：圖鑑 287 張摘要、陣型、規劃規則及證據標記字典。
- GET `/api/catalog/planner/1001`：公開卡片細節、每級標記、技能與來源師範。此端點不查玩家資料庫，持有數及抽率不返回私人資料。
- POST `/api/catalog/plan`：`{state,plan}`，驗證 caller 自己提供的存檔後執行純試算；沒有登入、沒有讀寫資料庫、沒有任何遊戲狀態變更。可用本地匯出資料作計算；伺服器玩家瀏覽器直接使用已授權登入取得的自己的狀態，避免將存檔再傳送到額外接口。

v0.15.1 離線及網路正式模式的戰鬥、養成、技能、抽卡、資源與獎勵完全不變。來源與試算規則沿用舊版。
