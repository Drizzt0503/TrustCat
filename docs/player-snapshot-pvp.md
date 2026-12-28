# 非同步 PvP：玩家隊伍快照資料庫（第一階段）

## 設計目標

玩家 A 使用目前自己控制的軍團，挑戰玩家 B 曾自主發布的防守軍團；B 不必在線。雙方仍走原本的 v3 戰鬥引擎，無需另外實作一套 PvP 戰鬥公式。先驗證資料保存、隊伍讀取及戰鬥回放；不引入排名、資源獎勵、跨玩家物品轉移或平衡改動。

## 資料模型

使用 SQLite（Node.js 22.13+ 內建 `node:sqlite`，無新增套件依賴），資料庫與原本前端存檔分離。

| Table | 目的 |
|---|---|
| `players` | UUID、顯示名稱、金鑰 SHA-256、伺服器養成存檔 JSON、遞增 revision |
| `team_snapshots` | 不可變的快照 UUID、擁有人、發布時 revision、schema_version、戰鬥資料 JSON、內容雜湊、發布時間 |
| `published_teams` | 每玩家目前已發布的快照指標；撤回後不再出現在配對清單 |
| `snapshot_battles` | 進攻者、對手、固定快照 ID、進攻版本、seed、完整 scenario/result、時間；雙方均可回放 |

快照包括武將卡號、順序、主將、陣形、兵種、職業、已計算的五項能力、已裝備技能及技能等級、可使用的奧義與連攜配置。**不包含**玩家完整技能庫、其他卡片、資源、帳號金鑰或整份存檔。相同內容重複發布不製造新快照；隊伍修練或換裝後需重新發布才更新防守版本。

## 流程

1. 伺服器建立玩家、產生隨機金鑰，使用既有 `createCampaign` 初始化。僅由伺服器執行既有 `campaignStep`，以 revision 比對避免重複扣資源或覆寫其他裝置的進度。本機試玩存檔不可直接發布，以避免偽造數值。
2. B 在軍團配置完成後按「發布目前隊伍」。伺服器使用 `modeScenario` 將實際養成狀態轉為戰鬥資料，固定版本存入 SQLite。
3. A 查詢其他已發布隊伍，選定 snapshot ID 後發出挑戰。伺服器在請求時讀取 A 的目前存檔，讀取 B 的不可變快照，鏡射陣位及單位 ID（包含奧義施展者與連攜者），使用相同地圖、天候、規則和引擎計算。
4. 由伺服器決定 seed，保存完整 scenario/result 供攻守雙方回播。B 的後續修練不會影響舊戰報。如果 B 剛更新或撤回隊伍，A 選擇的舊 ID 不再接受新挑戰，需重新整理。已接受的挑戰使用當時讀取的快照。
5. 第一階段僅練習：平原、晴天、雙方滿兵力 1000、無糧食及奧義消耗、無功勳/資源/名聲增益；不改變任何一方養成狀態，也不改現有里戰 NPC 規則。

## 啟動、網頁及 API

```sh
npm run build
mkdir -p runtime
npm start -- --player-db runtime/players.sqlite
# 或 TRUSTCAT_PLAYER_DB=runtime/players.sqlite npm start
```

瀏覽 `http://127.0.0.1:8080` → 里戰 → 玩家快照對戰。可建立玩家、用金鑰登入、改用伺服器養成、發布／撤回、挑戰及播放雙方戰報、登出切回原有本機存檔。新帳號和本機存檔分離；**請保存金鑰**。金鑰毋須提供給其他玩家。現有無資料庫模式和 GitHub Pages 的離線試玩仍可運作，但純靜態 GitHub Pages 不能執行 SQLite，因此該頁沒有共享玩家快照。

除 `status` 和建立玩家外，所有下列路徑均需 `Authorization: Bearer <token>`；JSON POST 請求。

| 方法 | 路徑（前綴 /api/player-pvp） | 請求與用途 |
|---|---|---|
| GET | /status | 是否啟用 DB |
| POST | /players | `{name,starter?}`；回傳 id/token/revision/state |
| GET | /me | 自己的存檔及 revision |
| POST | /action | `{revision,action,trace?}`；既有所有養成 action，回傳新 state/revision |
| POST | /publish | `{revision}`；從目前存檔產生或沿用快照 |
| POST | /withdraw | `{}`；停止供新挑戰 |
| GET | /teams?limit=20&offset=0 | 其他玩家已發布的隊伍（標記 simulated/human） |
| GET | /match?kind=simulated | 簡單實力距離配對，供練習用（v0.15.1） |
| POST | /challenge | `{revision,snapshotId}`；回傳戰報 ID、scenario/result |
| GET | /history | 自己參與的最近 50 戰 |
| GET | /replay/:id | 僅參戰雙方讀取戰報 |

## 之後的擴展（尚未實作）

- 里戰：正式匹配區間、MMR、每日對戰限制、反覆刷同一帳號的防護，排名與糧食規則在此層處理。
- 貓場所：報名時固定快照版本，先篩選主題與階級，再分組。
- 貓合戰：陣營／戰線抽樣敵隊，伺服器記錄攻方戰功，不扣離線防守方的資源。
- 多人公開部署前：TLS、帳號恢復／金鑰輪替、請求速率及註冊限制、快照版本遷移與戰報留存清理、備份及監控。SQLite 適合先單機驗證；多節點需共用資料庫（如 PostgreSQL）和一致性策略。
- 不把研究用途的任意 `/api/battle`、本機存檔或修改規則後的結果當成正式 PvP 戰績。

## 驗證

`node --test test/player-pvp.test.mjs` 驗證實際 HTTP API、伺服器養成、固定快照、對手查詢、完整重播、存檔隔離、無副作用、權限檢查、並行 revision 保護、撤回，以及程序重啟之後的 SQLite 持久性。
