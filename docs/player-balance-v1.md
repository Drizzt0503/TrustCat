# v0.5 初始數值：玩家推估方案 player-estimates-v1

**目的**：以可考證的原版網頁遊戲玩家實測為起點，並把缺乏證據的參數明確保留為先驗值，不將其包裝為官方數值。這是跨 2011–2016 年台、日版與陸版玩家資料的研究混合方案；不是宣稱精確還原任一歷史版本。原 287 張武將的初始五維不變。

網頁「數值方案」可切換玩家推估／v0.4 原始初值，使用相同隊伍與 seed 做對照。舊情境 version:3 未設 balanceProfile 時使用舊版，v2/更舊格式亦不變。新預設包含 `balanceProfile:"player-estimates-v1"`；API 的 `GET /api/catalog` 回傳 112 項技能的初始資料及 `balance.skillEvidence`、`balance.ruleEvidence`、來源 URL。調整 scenario JSON 後以 API、CLI、網頁共用相同計算。舊欄位 damageScale、defenseScale 和 skillStrategyDamageFactor 保留供相容，但玩家推估模式的物理攻擊使用 attackLowSlope、defenseRatio、normalDamageMultiplier 等新欄位。

## 主要來源及採用方式

| 來源 | 採用 | 限制 |
|---|---|---|
| [冰づ岚，2013 普攻實測](https://xm-game.yeyou.com/news/11192013/103411283.shtml) | 攻擊衰減、2.43 破防比、基礎傷害倍數 | 測試範圍與版本有限；低防分支的「基礎攻擊值」解讀見下 |
| [渊献亥，2014 物理技策差實測](https://xm-game.yeyou.com/news/07292014/165652796.shtml) | 連擊、百發百中分段線性倍率 | 其他技能無個別曲線；非火連擊最低值僅作者回憶 |
| [巴哈行動序逐技能驗證](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385) | 兵種、屬性、挑戰者同序修正，105 技能重量 | 對應來源「已有驗證報告」，異譯見資料註記；部分為較晚版本 |
| [被動資料作者整理](https://forum.gamer.com.tw/C.php?bsn=19881&snA=49192) 與 [原公開數值表](https://docs.google.com/spreadsheets/d/19NlFeYlUkwy4oN10VE4qiDZvz7wZ9os11tdhtUL0NKc/edit) | 攻策、德、防禦與迴避等被動加成 | 保留問號及互相矛盾數據，不把其視為實測 |
| [火](https://article.yeyou.com/other/51846/skill1.shtml)／[地](https://article.yeyou.com/other/51846/skill2.shtml)／[風](https://article.yeyou.com/other/51846/skill3.shtml)／[水](https://article.yeyou.com/other/51846/skill4.shtml)／[空](https://article.yeyou.com/other/51846/skill5.shtml)（dwtardis，2013） | 技能射程、範圍、持續、被動數字及發動率分類 | 一般技能等級以 Lv5 參考；不是初始武將已練滿技能的宣稱 |
| [2011 傷害推導](https://forum.gamer.com.tw/C.php?bsn=19881&snA=341) | 暴擊 +60%、早期地形天候交叉核對 | 2011 作者明言改版後防禦公式失效，因此不混用舊防禦公式 |
| [治療與活法討論](https://forum.gamer.com.tw/C.php?bsn=19881&snA=49713)、[2012 wiki 翻譯](https://forum.gamer.com.tw/Co.php?bsn=19881&sn=37721) | 活法40%、藥學25%治療/15%策、明鏡30%德；自補量近似式及策140上限 | 受回復者德與技能系數未知，補量公式僅近似 |
| [術攻實戰筆記](https://koeicat.pixnet.net/blog/posts/9058321864) | 河越以自身為中心4格、約30%發動；技能威力相對順序、焙烙玉的範圍衰減 | 未有公式，術攻個別倍率仍是理據化估值 |

## 全局模型
以加成後的有效攻擊 A、有效防禦 D 為輸入：
- A≤240：實際攻擊 B=44+0.75×A；A>240：B=224+0.37×(A−240)。
- 普攻近似為 2×B×min(1, B/(2.43×D))×地形/天候×訓練補正。D=0 時防禦修正為1。原文低於破防門檻分支用「基礎攻擊值」一詞不夠清楚，這裡採 B 以保持兩支接合。訓練兩方倍數暫設1（可改）。
- 暴擊採2011玩家+60%；傷害抖動±2%是保守估計，非實測。命中、暴擊發生率和術攻整體公式仍沿用可調原型。
- 取 2013 同篇原始圖表 13 個正規化、無防禦樣本重算：MAE 1.24、最大絕對誤差3.8，相較 v0.4 線性攻×2.8 模型 MAE78.85。這只是同資料復算，不是獨立驗證或一般防禦情境精度。
- 物理特技：策差曲線按技能宣告。百發百中非火貓在 -70/-50/+20 策差達 .77/1.01/1.43；火貓曲線低值約1.01；連擊火貓在 -60/+20 達1.51/2.37（兩次皆中）。原報告單中約全中55%，目前逐擊以50%接近處理；非火貓低點1.2為原作者不確定意見。其他特技使用可調通用斜率 .003 與上下限，屬先驗，不冒稱各技實測。
- 行動序：floor((風+兵種補正+屬性補正)/5)−各技能重量；馬200、足100、砲0；風100、水/空50、火/地0。挑戰側減0.5，僅能影響整數同序對手間排序。迅速-30、早合-25、馬沓-15採Lv5，不能再次乘速度以免重複計加速。
- 回復：以玩家自補近似式 德+min(策,140) 為底，乘技能及被動；受回復者德影響的係數 .15 以及每招補量倍率尚未實測。活法與藥學治療效果取強者，不乘法疊。
- 明確資料如智勇攻策+30%、女英傑攻+30%、早合5攻+25%、馬迴眾5防+40%、真田丸防+70及血量階梯、大膽無畏防+60、信義仁防+15%與守護範圍3、援護射擊300兵以下，均已入核心。信義仁45%（另一玩家表40%）、馬迴眾40%（另一來源同列45%）保留歧義註記。
- 一般技能經驗等級標為高／中／低者，暫映射成 .50/.30/.15 基礎施放率（79種），**不是**玩家測到百分比。原表有明確數字的守護5、威壓改5、鼓舞、本能寺之變另設，不套用分級。發動率仍受引擎策略/類型等修改；有效施放率需另測。
- 105/112 已有對應行動重量，7無資料以10暫代；共有109項技能有至少一個玩家實測或公開數值欄位（多數只是重量），342條參數／來源記錄。其他沒查到的係數、射程、持續時間從 v0.4 原型繼承，皆視為先驗。陣太鼓仍因奧義系統未開發而不能裝配。

## 可重現驗證與初次對照
- `npm test` 測試來源圖表、曲線端點、行動序、血量階梯及補量上限；82主動技能於新舊配置受控發動；287武將可headless；API/CLI/trace/批次一致。
- `node src/cli.mjs batch examples/skills-v3.json 1 1000` 舊版本（結果與 v0.4 保存的1000場逐場輸出完全一致）。
- `node src/cli.mjs batch examples/player-estimates.json 1 1000` 新版。
- 同初始推薦隊對同關卡，seed 1–1000：v0.4 836勝/71敗/93和、8.146回合；玩家推估498勝/499敗/3和、8.766回合。這是樣本結果，非已達全卡池平衡，也不該用它反推只有一套公式。

另見 [全技能架構](skill-engine-v3.md)。下面是供逐項檢查的初值索引；完整逐變更欄位、來源、原值、現值與可信程度以 `data/player-balance-v1.mjs` 和 API 為準。

| 技能 | 行動重量 | 施放率初值 | 數值來源 |
|---|---:|---:|---|
| 三段射擊 | 30 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 突擊 | 15 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 渾身 | 15 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 狙擊 | 20 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 連擊 | 15 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml)、[physical2014](https://xm-game.yeyou.com/news/07292014/165652796.shtml) |
| 必中 | 10 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail3](https://article.yeyou.com/other/51846/skill3.shtml) |
| 焙烙玉 | 25 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml)、[magic2013](https://koeicat.pixnet.net/blog/posts/9058321864) |
| 守護 | 10 | 50% | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml) |
| 信義仁 | 10 | 45% | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml) |
| 援護射擊 | 20 | 25%（舊估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml) |
| 治療 | 15 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail4](https://article.yeyou.com/other/51846/skill4.shtml)、[heal](https://forum.gamer.com.tw/C.php?bsn=19881&snA=49713) |
| 內助之功 | 15 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail4](https://article.yeyou.com/other/51846/skill4.shtml)、[heal](https://forum.gamer.com.tw/C.php?bsn=19881&snA=49713) |
| 陣中見舞 | 20 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail4](https://article.yeyou.com/other/51846/skill4.shtml)、[heal](https://forum.gamer.com.tw/C.php?bsn=19881&snA=49713) |
| 小豆袋 | 15 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail4](https://article.yeyou.com/other/51846/skill4.shtml)、[heal](https://forum.gamer.com.tw/C.php?bsn=19881&snA=49713) |
| 活法 | 10 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail4](https://article.yeyou.com/other/51846/skill4.shtml) |
| 必殺 | 10 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385) |
| 迅速 | -30 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385) |
| 早合 | -25 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[samuraiGun](https://forum.gamer.com.tw/C.php?bsn=19881&snA=12381) |
| 雨火繩 | 15 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385) |
| 智勇兼備 | 10 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 真田丸 | 15 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 底力 | 10 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml) |
| 一騎驅 | 10 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 爪磨 | 10 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 鼓舞 | 10 | 15% | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 軍配 | 10 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 反擊 | 10 | 28%（舊估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385) |
| 魅惑 | 10 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385) |
| 明鏡止水 | 25 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 橫槍 | 10 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml) |
| 女英傑 | 10 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 侍筒 | 20 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 陣羽織 | 10 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml) |
| 築城術 | 15 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml) |
| 劍術指南 | 10 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 策士 | 15 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 藥學知識 | 15 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail4](https://article.yeyou.com/other/51846/skill4.shtml) |
| 軍師的智謀 | 10 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 小荷馱 | 25 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail4](https://article.yeyou.com/other/51846/skill4.shtml)、[heal](https://forum.gamer.com.tw/C.php?bsn=19881&snA=49713) |
| 茶之湯 | 10 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail4](https://article.yeyou.com/other/51846/skill4.shtml)、[heal](https://forum.gamer.com.tw/C.php?bsn=19881&snA=49713) |
| 破瓶 | 20 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 劍豪將軍 | 15 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 八咫烏 | 30 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 十文字槍 | 15 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 投石 | 20 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml) |
| 川中島之激戰 | 15 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 甲州流兵法 | 20 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml)、[magic2013](https://koeicat.pixnet.net/blog/posts/9058321864) |
| 河越之夜襲 | 15 | 30% | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml)、[magic2013](https://koeicat.pixnet.net/blog/posts/9058321864) |
| 鬼若子 | 15 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail4](https://article.yeyou.com/other/51846/skill4.shtml)、[magic2013](https://koeicat.pixnet.net/blog/posts/9058321864) |
| 二天一流 | 10 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385) |
| 燕歸來 | 10 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 肥前之熊 | 30 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 海道一弓取 | 10（暫） | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml) |
| 馬沓 | -15 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385) |
| 伏兵看破 | 5 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 馬迴眾 | 10 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[passives](https://docs.google.com/spreadsheets/d/19NlFeYlUkwy4oN10VE4qiDZvz7wZ9os11tdhtUL0NKc/edit) |
| 威壓 | 15 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 德之心 | 10 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail4](https://article.yeyou.com/other/51846/skill4.shtml) |
| 貓足 | 5 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385) |
| 刀狩 | 10 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail3](https://article.yeyou.com/other/51846/skill3.shtml) |
| 逗貓 | 10 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml) |
| 禁錮 | 5 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail3](https://article.yeyou.com/other/51846/skill3.shtml) |
| 慈愛之心 | 10 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail4](https://article.yeyou.com/other/51846/skill4.shtml) |
| 傳令 | 10 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 新陰流無形 | 5 | 24%（舊估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 石火矢 | 10（暫） | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 緩兵 | 15 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail4](https://article.yeyou.com/other/51846/skill4.shtml) |
| 熟練 | 5 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385) |
| 本能寺之變 | 30 | 50% | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 暗殺術 | 10 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail3](https://article.yeyou.com/other/51846/skill3.shtml) |
| 貓餌 | 15 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail4](https://article.yeyou.com/other/51846/skill4.shtml)、[heal](https://forum.gamer.com.tw/C.php?bsn=19881&snA=49713) |
| 伏兵 | 20 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 伊賀流護身法 | 10 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 威壓・改 | 20 | 10% | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 陰德太平記 | 20 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 蝮蛇的睥睨 | 5 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 喝破 | 10 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 貓柳 | 10 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml) |
| 宗三左文字 | 20 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml) |
| 三日天下 | 5 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 大一大萬大吉 | 10 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml) |
| 奇襲 | 15 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 直江狀 | 10 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 安宅船 | 30 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385) |
| 木天蓼 | 15 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 竹束 | 10 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385) |
| 天下大盜 | 10 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail3](https://article.yeyou.com/other/51846/skill3.shtml) |
| 陣太鼓 | 10 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385) |
| 鬼半藏 | 10（暫） | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 蜻蜓切 | 10（暫） | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 威嚇射擊 | 20 | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 與一之弓 | 15 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 拔刀術 | 15 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 軍神 | 15 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail3](https://article.yeyou.com/other/51846/skill3.shtml) |
| 夢見鳥 | 15 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 火攻 | 25 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml)、[magic2013](https://koeicat.pixnet.net/blog/posts/9058321864) |
| 表裏比興 | 15 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml) |
| 百發百中 | 25 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail3](https://article.yeyou.com/other/51846/skill3.shtml)、[physical2014](https://xm-game.yeyou.com/news/07292014/165652796.shtml) |
| 幻術 | 20 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 空蟬之術 | 20 | 55%（舊估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385) |
| 地黃八幡 | 15 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 潑沙 | 10 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail3](https://article.yeyou.com/other/51846/skill3.shtml) |
| 月影 | 10 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 貓叫聲 | 25 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 大膽無畏 | 10 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[passives](https://docs.google.com/spreadsheets/d/19NlFeYlUkwy4oN10VE4qiDZvz7wZ9os11tdhtUL0NKc/edit) |
| 先驅 | 0 | — | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385) |
| 豬武士 | 10（暫） | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail1](https://article.yeyou.com/other/51846/skill1.shtml) |
| 大無雙 | 10 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail3](https://article.yeyou.com/other/51846/skill3.shtml) |
| 姊川之結束 | 10 | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail2](https://article.yeyou.com/other/51846/skill2.shtml) |
| 加護 | 10（暫） | 30%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail4](https://article.yeyou.com/other/51846/skill4.shtml) |
| 兩兵衛的采配 | 15 | 15%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail5](https://article.yeyou.com/other/51846/skill5.shtml) |
| 足止 | 10（暫） | 50%（估） | [weights](https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385)、[detail3](https://article.yeyou.com/other/51846/skill3.shtml) |
