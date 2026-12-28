# 里門：全國對戰及指名對戰（v0.14）

## 歷史證據

- [FC2 台版里門，存檔 2018-04-15](https://web.archive.org/web/20180415031603id_/http://nobunyagafb.wiki.fc2.com/wiki/%E9%87%8C%E9%96%80) 與 [FC2 日版里門，存檔 2017-11-16](https://web.archive.org/web/20171116192616id_/http://nobunyaganoyabo.wiki.fc2.com/wiki/%E9%87%8C%E9%96%80) 均記載全國對戰固定 50 糧、模擬滿兵力、奧義不減少、單場 NP 依戰果、名聲隨勝敗變動，原版等待 1 分鐘。原版貓場所舉辦期間暫停全國對戰。
- [2012-08-31 日版官方公告](https://www.gamecity.ne.jp/nobunyaga/news/body_0296.htm) 加入指名對戰，非戰友費用依對手綜合稱號，戰友不需 NP。
- [2013-04-24 頁遊官方合作資料](https://xm-game.yeyou.com/ziliao/yxts_all.shtml) 指名雙方 1000 兵、50 糧、奧義不消耗、無戰鬥報酬或名聲變動，敵方最後出戰全國對戰的編制。後期日版 FC2 表則列指名戰果 NP；本原型採 2013 無報酬規則。
- [2012 台版玩家攻略](https://forum.gamer.com.tw/C.php?bsn=19881&snA=1835) 及 [2014 台版編年史](https://forum.gamer.com.tw/C.php?bsn=19881&snA=52336) 顯示早期全國對戰可提升功勳，後續版本曾取消，2016 開始活動再出現功勳加倍。採早期功勳規則。精確名聲加減、非好友稱號費率未取得原始表。

## 單人實作

18 個固定 NPC 快照均採 287 卡目錄的合法編制、Cost ≤10、同名不可重複。各隊滿兵 1000，訓練與技能採 FC2 成長表，強敵配一個已配置奧義。無實際玩家、伺服器帳號、賽季或聯網排名；對手不依玩家實力作弊。

- `duelNational`：固定 50 糧、下一位對手由已存的模式 seed 切換（不重複相同對手）、按共用戰果表計 NP、名聲 +10 勝／0 和／−5 敗、名聲榜含 18 NPC。非原版公開數值均為試玩參數。貓場所 active 時不許全國對戰。早期功勳 +1（沿用規則值），不傷兵、不消耗奧義，不產生玉或寶石。
- `duelNamed` + `opponent`：任選已知 NPC 的最後出戰快照；固定 50 糧，戰友免 NP、非戰友稱號級數×10 NP（推估）；無功勳、NP報酬、名聲變動或戰利品。三位預設 NPC 戰友僅供單人練習，不操作真實玩家帳號。
- 兩種模式均不改合戰進度、原 RNG、原戰績與戰報，使用 `modes.duel` 保存名聲、NPC名聲、勝敗及最近結果。出戰使用原本45°動態戰鬥重播，可將對手快照送到自由演武做A/B與批次測試。聯網玩家對戰是未來版本。
- Headless / HTTP： `GET /api/modes/catalog`；`POST /api/modes/action` 傳入 `{state,action:{type:"duelNational"},trace:false}`。也可用 `node src/cli.mjs mode-step request.json`。計分需要事件，內部完整模擬、headless 回傳時移除事件；不影響固定 seed 結果。
