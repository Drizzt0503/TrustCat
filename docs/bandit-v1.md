# 討伐賊兵、大名親密度 v1

独立單人模式，使用現有 FC2 battle engine、軍團、技能、養成、功勳、糧食、兵力、五輪玉與單一寶石卡池。原有貓合戰與其亂數序列不變。玩家選擇領地，挑戰該領地可見賊兵星級；勝利累積委託進度，達標後出現獨立敵軍戰。**僅勝過敵軍才升親密度**，普通賊兵勝利不直接升級。失敗及和局保留進度，可補兵、修練或移動後重試。不同大名的進度與設施許可互不覆蓋。

## 歷史資料和估值分界

- [光榮原版介紹](https://www.gamecity.ne.jp/nobunyaga/niconico/nobunyaga.html) 確認討伐賊兵與大名親密度是原版流程。
- [2012年中文 FC2 親密度表](https://web.archive.org/web/20170409014712id_/http://nobunyagafb.wiki.fc2.com/wiki/%E5%A4%A7%E5%90%8D%E8%A6%AA%E5%AF%86%E5%BA%A6)：七階親密度，敵軍分星逐階提升，建築許可。
- [2017年日文 FC2 親密度表](https://web.archive.org/web/20171214165825id_/http://nobunyaganoyabo.wiki.fc2.com/wiki/%E5%A4%A7%E5%90%8D%E3%81%A8%E3%81%AE%E8%A6%AA%E5%AF%86%E5%BA%A6)：各階可見賊兵星數（1；1–2；1–3；1–4；2–5；3–6；1–7），疏遠3場觸發敵軍、認識10場。 [2012 玩家教學](https://www.ptt.cc/bbs/Koei/M.1334684500.A.266.html) 記為首階4場，本模式採2012初始節奏：4、10，後四階12、15、18、20為估值，並非史料確定數字。
- [官方2011年修正](https://www.gamecity.ne.jp/nobunyaga/news/body_0150.htm) 在親密度信賴時降低平均出現賊兵難度。[2012玩家實戰](https://nodamegumi.pixnet.net/blog/posts/7089631387) 確認信賴後回到以低星為主；本模式以同時可選1–7星代替原版隨機地圖，確保不因強敵全堵路。
- [原版16家地圖城市](https://xm-game.yeyou.com/news/06132013/153946900.shtml)：東6家、中央4家、西6家（原版城市名稱）。[2012玩家資料](https://www.ptt.cc/bbs/nobunyaga/M.1353041916.A.205.html) 證實移動可刷新任務、各地進度獨立。
- 野賊、忍者眾、一向眾和海賊等原版敵軍類別見[2011試玩](https://www.ptt.cc/bbs/ONLINE/M.1298468073.A.10D.html) 和玩家經驗。完整原版 NPC 卡列、原有星級確切數值、獎勵與生成機率未取得；使用歷史卡片構成各星級估算隊伍。這些隊伍是戰力代理，並非將史實人物判定為賊兵、也不是原作敵軍復刻。寶石為 TrustCat 單一卡池獨有資源；設計為低於合戰單場獎勵。
- [2012年中文大名設施表](https://web.archive.org/web/20170409014717id_/http://nobunyagafb.wiki.fc2.com/wiki/%E5%A4%A7%E5%90%8D%E8%A8%AD%E6%96%BD) 每家信賴後許可固定 Lv1 大名設施（各222玉、72小時）；指定屬性玉 +10%，或建設時間少量下降。 [日文設施表](https://web.archive.org/web/20171122191448id_/http://nobunyaganoyabo.wiki.fc2.com/wiki/%E5%A4%A7%E5%90%8D%E6%96%BD%E8%A8%AD) 玩家例證支持縮時10%。本模式以虛擬日完成（精確保留小數天數，日結算才可使用），加成按已完成設施相加，僅作用於討伐獎勵及新的大名設施建設，不修改其他模式的既有里系統。原版其他許可僅顯示、不逆向限制舊存檔；不加入交易所、付費或即時等待。
- [官方原版新手指引](https://xm-game.yeyou.com/ziliao/xinshou_all.shtml) 提及移動親密條件，單人版移動全部免費即時，避免將新玩家鎖在領地。所選賊兵只反映本領地合法星級，不做原版區域路線耗時。

## API / headless / save

共用 campaign state transition：
- `banditTravel` (`daimyo` ID)：移動，不觸發戰鬥。
- `banditFight` (`star` 1–7 整數，須符合所選領地親密度)：單場。勝利才累積討伐進度。
- `banditEnemy`：敵軍出現後才允許，勝利升親密度一階，進度歸零。未出現時拒絕。和/敗可重試。
- `banditBuild` (`daimyo` 可省略，預設所在地)：親密度信賴且各222玉；每家只能蓋一次，按虛擬時間生效。
- `previewBandit(s,star,kind)` 取得研究場景，沒有狀態或 RNG 副作用。
- 共用 `modeBattle` 使用獨立 `s.modes.rngState`。所有操作拒絕在合戰出征中進行。Bandit state 可存檔/匯入；輪級、進度、設施許可與勝負計數驗證完備。

調校：`data/bandit-v1.mjs` 的 INTIMACY、BANDIT_TIERS、PROMOTION_TIERS、BANDIT_RULES。可檢視 /api/modes/catalog 的 bandit 欄。原版資料與實驗估值皆保留來源。
