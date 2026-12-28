import {SKILLS_V3} from "./skills-v3.mjs";
import {CATALOG_V3} from "./catalog-v3.mjs";
export const PLAYER_PROFILE="player-estimates-v1";
export const PROTOTYPE_PROFILE="prototype-v0.4";
export const BALANCE_SOURCES={
 normal2013:"https://xm-game.yeyou.com/news/11192013/103411283.shtml",
 physical2014:"https://xm-game.yeyou.com/news/07292014/165652796.shtml",
 critical2011:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=341",
 weights:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=50385",
 passives:"https://docs.google.com/spreadsheets/d/19NlFeYlUkwy4oN10VE4qiDZvz7wZ9os11tdhtUL0NKc/edit",
 passivesThread:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=49192",
 heal:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=49713",
 mechanics:"https://www.ptt.cc/bbs/nobunyaga/M.1353041916.A.205.html",
 combatNotes:"https://forum.gamer.com.tw/Co.php?bsn=19881&sn=37721",
 samuraiGun:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=12381",
 magic2013:"https://koeicat.pixnet.net/blog/posts/9058321864",
 generalAttack:"https://forum.gamer.com.tw/Co.php?bsn=19881&sn=37356&subbsn=3",
 ...Object.fromEntries([1,2,3,4,5].map(n=>["detail"+n,"https://article.yeyou.com/other/51846/skill"+n+".shtml"])),
};
// All new global knobs are editable in scenario.rules. Only the choices with
// primary numerical evidence are called player estimates; other knobs are priors.
export const PLAYER_RULES={
 attackKnee:240, attackIntercept:44, attackLowSlope:.75, attackHighSlope:.37,
 defenseRatio:2.43, normalDamageMultiplier:2, attackTrainingFactor:1, defenseTrainingFactor:1,
 initiativeDivisor:5, initiativeCavalry:200, initiativeInfantry:100, initiativeRanged:0,
 initiativeWind:100,initiativeWater:50,initiativeVoid:50,initiativeFire:0,initiativeEarth:0,
 attackerTiePenalty:.5, defaultSkillWeight:10,
 healStrategyCap:140, healTargetVirtueFactor:.15,
 physicalSkillSlope:.003,physicalSkillMin:.72,physicalSkillFireMin:.85,physicalSkillMax:1.25,
 rainSafeFactor:.95,critMultiplier:1.6,variance:.02,coverHpThreshold:.3,
};
export const RULE_EVIDENCE={
 attackKnee:["normal2013","player-fit"],attackIntercept:["normal2013","player-fit"],attackLowSlope:["normal2013","player-fit"],attackHighSlope:["normal2013","player-fit"],defenseRatio:["normal2013","player-fit"],normalDamageMultiplier:["normal2013","player-fit"],
 attackTrainingFactor:["normal2013","prior"],defenseTrainingFactor:["normal2013","prior"],
 initiativeDivisor:["weights","player-fit"],initiativeCavalry:["weights","player-fit"],initiativeInfantry:["weights","player-fit"],initiativeRanged:["weights","player-fit"],initiativeWind:["weights","player-fit"],initiativeWater:["weights","player-fit"],initiativeVoid:["weights","player-fit"],initiativeFire:["weights","player-fit"],initiativeEarth:["weights","player-fit"],attackerTiePenalty:["weights","player-fit"],defaultSkillWeight:["weights","prior"],
 healStrategyCap:["heal","player-estimate"],healTargetVirtueFactor:["combatNotes","prior"],
 physicalSkillSlope:["physical2014","prior"],physicalSkillMin:["physical2014","prior"],physicalSkillFireMin:["physical2014","prior"],physicalSkillMax:["physical2014","prior"],
 rainSafeFactor:["samuraiGun","player-estimate"],critMultiplier:["critical2011","player-fit"],variance:["normal2013","prior"],coverHpThreshold:["detail2","player-estimate"],
};
const copy=x=>JSON.parse(JSON.stringify(x));
export const SKILLS_PLAYER=copy(SKILLS_V3);
export const SKILL_EVIDENCE={};
const mark=(name,field,value,source,kind,note="")=>{
 const d=SKILLS_PLAYER[name];if(!d)throw new Error("Unknown skill "+name);
 const path=field.split(".");let target=d;for(const p of path.slice(0,-1))target=target[p];
 const key=path.at(-1),before=target[key]===undefined?null:copy(target[key]);target[key]=copy(value);
 (SKILL_EVIDENCE[name]??=[]).push({field,before,value:copy(value),source,kind,note});
};
function set(name,field,value,source,kind="player-estimate",note=""){mark(name,field,value,source,kind,note);}
// Measured list from the verified section of 50385. The source defines weight
// in order-score units (each unit corresponds to 5 Wind points), not raw Wind.
const weights={
 "連擊":15,"智勇兼備":10,"女英傑":10,"必殺":10,"狙擊":20,"新陰流無形":5,"二天一流":10,"與一之弓":15,"真田丸":15,"渾身":15,"地黃八幡":15,"侍筒":20,"燕歸來":10,"蝮蛇的睥睨":5,"劍豪將軍":15,"火攻":25,"破瓶":20,"拔刀術":15,"劍術指南":10,"三段射擊":30,"威壓・改":20,"肥前之熊":30,"一騎驅":10,"爪磨":10,"川中島之激戰":15,"威壓":15,"突擊":15,"奇襲":15,"月影":10,
 "守護":10,"貓柳":10,"信義仁":10,"投石":20,"大膽無畏":10,"河越之夜襲":15,"援護射擊":20,"甲州流兵法":20,"底力":10,"逗貓":10,"宗三左文字":20,"竹束":10,"表裏比興":15,"大一大萬大吉":10,"馬迴眾":10,"姊川之結束":10,"陣羽織":10,"橫槍":10,"築城術":15,
 "貓足":5,"熟練":5,"必中":10,"先驅":0,"反擊":10,"空蟬之術":20,"天下大盜":10,"百發百中":25,"軍神":15,"潑沙":10,"禁錮":5,"暗殺術":10,"刀狩":10,
 "陣中見舞":20,"活法":10,"德之心":10,"內助之功":15,"藥學知識":15,"小豆袋":15,"慈愛之心":10,"安宅船":30,"陣太鼓":10,"鬼若子":15,"茶之湯":10,"治療":15,"貓餌":15,"雨火繩":15,"緩兵":15,
 "策士":15,"魅惑":10,"喝破":10,"傳令":10,"十文字槍":15,"本能寺之變":30,"伏兵":20,"幻術":20,"焙烙玉":25,"夢見鳥":15,"貓叫聲":25,"陰德太平記":20,"伊賀流護身法":10,"明鏡止水":25,"三日天下":5,"兩兵衛的采配":15,"威嚇射擊":20,"軍配":10,"鼓舞":10,"木天蓼":15,"直江狀":10,"軍師的智謀":10,
 "迅速":-30,"早合":-25,"馬沓":-15,"伏兵看破":5,"小荷馱":25,"八咫烏":30,"大無雙":10,
};
const aliases={"茶之湯":"品茗","一騎驅":"單騎闖陣","爪磨":"磨爪","底力":"潛力","援護射擊":"掩護射擊","姊川之結束":"姊川之團結","兩兵衛的采配":"兩兵衛的指揮","八咫烏":"八咫鳥","大無雙":"大不便者","小荷馱":"小荷駄"};
for(const name of Object.keys(SKILLS_PLAYER)){
 if(Object.hasOwn(weights,name))set(name,"weight",weights[name],"weights","player-fit",aliases[name]?"同一技能異譯："+aliases[name]:["迅速","早合","馬沓","伏兵看破"].includes(name)?"Lv5 參考":"已列為驗證報告");
 else set(name,"weight",PLAYER_RULES.defaultSkillWeight,"weights","prior","未找到同名驗證數值，暫用一般技能重量");
}
// 2013 guide reports HIGH/MEDIUM/LOW only; mapping to 50/30/15 percent is OUR prior,
// not the author's measured percentage. Exact percentages below supersede these.
const tierChance={high:.50,mid:.30,low:.15};
const tierGroups=[
 [1,"high","奇襲 連擊 突擊 三段射擊 狙擊 渾身 爪磨 一騎驅 威壓 川中島之激戰"],
 [1,"mid","豬武士 月影 燕歸來 火攻 蝮蛇的睥睨 劍術指南"],
 [1,"low","石火矢 破瓶 劍豪將軍 地黃八幡 蜻蜓切 拔刀術 八咫烏 與一之弓 肥前之熊"],
 [2,"high","投石 橫槍 陣羽織 逗貓 貓柳"],
 [2,"mid","宗三左文字 河越之夜襲 表裏比興 築城術 姊川之結束"],
 [2,"low","甲州流兵法 海道一弓取 大一大萬大吉"],
 [3,"high","必中 禁錮 足止"],
 [3,"mid","暗殺術 潑沙 百發百中 刀狩 大無雙"],
 [3,"low","軍神 天下大盜"],
 [4,"high","貓餌 治療 小荷馱 陣中見舞 緩兵 德之心"],
 [4,"mid","鬼若子 加護 內助之功"],
 [4,"low","茶之湯 小豆袋 慈愛之心"],
 [5,"high","焙烙玉 木天蓼 威嚇射擊 伏兵看破 軍配 傳令"],
 [5,"mid","喝破 貓叫聲 陰德太平記 幻術 伊賀流護身法 軍師的智謀 夢見鳥"],
 [5,"low","伏兵 十文字槍 直江狀 兩兵衛的采配 鬼半藏 三日天下"],
];
for(const [n,tier,names] of tierGroups)for(const name of names.split(" "))set(name,"chance",tierChance[tier],"detail"+n,"qualitative-prior","原表僅標示 "+({high:"高",mid:"中",low:"低"}[tier])+"；映射為研究初值");
set("威壓・改","chance",.10,"detail1","player-estimate","Lv1 20%、Lv2 15%、其餘 10%；本方案參考 Lv5");
set("鼓舞","chance",.15,"detail5","player-estimate","發動率欄 15，按百分比解讀");
set("本能寺之變","chance",.50,"detail5","player-estimate","發動率欄 50，按百分比解讀");
set("河越之夜襲","chance",.30,"magic2013","player-estimate","玩家估約30%");
const mods=(name,list,src,note="")=>set(name,"modifiers",list,src,"player-estimate",note);
const M=(stat,factor,more={})=>({type:"modify",stat,factor,...more});
const N=(stat,add,more={})=>({type:"modify",stat,add,...more});
mods("智勇兼備",[M("attack",1.3),M("strategy",1.3)],"detail1","多來源一致，攻策各+30%");
mods("女英傑",[M("attack",1.3)],"detail1");
mods("侍筒",[M("attack",1.15),N("rainSafe",1)],"detail1","雨天減傷改善10個百分點，另由全局雨火繩參數控制");
mods("早合",[M("attack",1.25)],"samuraiGun","Lv5攻+25%；行動序加速已由重量 -25 處理，不重複加速");
mods("迅速",[],"weights","Lv5 行動序 +30，已由重量處理");
mods("明鏡止水",[M("virtue",1.3),M("statusTaken",.65)],"detail5","德+30%；異常抗性係數仍為舊估計");
mods("活法",[M("healing",1.4)],"detail4","Lv5 治療量+40%");
mods("藥學知識",[M("strategy",1.15),M("healing",1.25)],"detail4");
mods("策士",[M("strategy",1.45),N("statusChance",.20)],"detail5","策略+45%，敵方狀態類成功率+20%；對其他特技的成功率仍未定");
mods("馬迴眾",[M("defense",1.4,{when:{captain:false}})],"passives","Lv5採+40%；2013攻略同時稱每級+8%與共+45%，有矛盾");
mods("信義仁",[M("defense",1.15)],"detail2","表列+15%，早期論壇曾估+20%，後期表格與此一致");
mods("真田丸",[N("defense",70),M("attack",1.6,{when:{hpBelow:.7}}),M("attack",2,{when:{hpBelow:.4}}),M("attack",2.2,{when:{hpBelow:.2}})],"detail1","防禦+70；同技能血量階梯取最強，不相加");
mods("大膽無畏",[N("defense",60),N("reactionChance",.13)],"passives","防禦+60；反應加成仍舊估計");
mods("新陰流無形",[N("evasion",.30)],"detail1","攻略彙整與被動表一致，迴避+30%");
set("新陰流無形","reaction.chanceByHp",[[.15,.90],[.30,.75],[.50,.60],[.70,.40]],"detail1","player-estimate","低兵力反擊率階梯；滿血率仍為舊估計");
set("守護","chance",.50,"detail2","player-estimate","Lv5 50%；2012 玩家亦提相同估值");
set("信義仁","chance",.45,"detail2","player-estimate","攻略45%；被動彙整表40%，保留差異");
for(const n of ["守護","信義仁"]){set(n,"reaction.range",3,"detail2");set(n,"reaction.hpBelow",1,"detail2","qualitative-prior","未見必須受傷才守護的限制，上限改為全兵力");}
set("援護射擊","reaction.hpBelow",.3,"detail2","player-estimate","以1000兵力換算300兵以下");
set("援護射擊","reaction.hpAtMost",300,"detail2");
set("底力","modifiers",[M("defense",1.15,{when:{hpBelow:.5}}),M("defense",1.25,{when:{hpBelow:.2}})],"detail2","player-estimate","50%及20%閾值有來源；加防倍率仍舊估計");
const select=(n,field,value,src,note="")=>set(n,"selector."+field,value,src,"player-estimate",note);
const damageParam=(n,key,val,src,note="")=>set(n,"effects.0."+key,val,src,"player-estimate",note);
const duration=(n,turns,src)=>{SKILLS_PLAYER[n].effects.forEach((e,i)=>{if(["modify","status"].includes(e.type))set(n,"effects."+i+".duration",turns,src);(e.onHit??[]).forEach((x,j)=>{if(["modify","status"].includes(x.type))set(n,"effects."+i+".onHit."+j+".duration",turns,src);});});};
for(const n of ["奇襲","渾身","突擊","川中島之激戰","蜻蜓切","八咫烏","暗殺術"])damageParam(n,"defenseFactor",.8,n==="暗殺術"?"detail3":"detail1","攻擊當下視對方防禦為80%，非永久降防");
damageParam("三段射擊","vsMultiplier",1.5,"detail1");
damageParam("十文字槍","vsMultiplier",1.5,"detail5");
select("狙擊","range",5,"detail1","Lv5");
select("渾身","range",1,"detail1");
select("奇襲","range",1,"detail1");
select("連擊","range",1,"detail1");
select("突擊","range",3,"detail1","Lv5");select("突擊","radius",1,"detail1");
select("川中島之激戰","range",2,"detail1");select("川中島之激戰","radius",1,"detail1");
for(const n of ["破瓶","劍豪將軍","地黃八幡","月影","燕歸來","蜻蜓切","拔刀術"])select(n,"range",1,"detail1");
select("八咫烏","range",5,"detail1","遠距離單體，原表寫範圍5，解讀為射程");
select("與一之弓","range",4,"detail1");
select("劍術指南","range",3,"detail1");
select("肥前之熊","radius",2,"detail1");
select("逗貓","range",5,"detail2","Lv5");
select("甲州流兵法","range",3,"detail2");select("甲州流兵法","radius",2,"detail2");
select("河越之夜襲","range",0,"magic2013");select("河越之夜襲","radius",4,"magic2013");select("河越之夜襲","anchor","self","magic2013","術者為中心四格");
select("表裏比興","range",4,"detail2");select("表裏比興","radius",3,"detail2");
select("海道一弓取","radius",2,"detail2");select("大一大萬大吉","radius",2,"detail2");
select("刀狩","radius",3,"detail3");select("天下大盜","radius",2,"detail3");
select("陣中見舞","radius",3,"detail4","Lv5；Lv1-2 1格，Lv3-4 2格");
select("內助之功","radius",2,"detail4");
select("鬼若子","range",4,"detail4");select("鬼若子","radius",3,"detail4");
select("加護","range",3,"detail4");
select("火攻","range",3,"detail1");select("火攻","radius",2,"detail1");
select("喝破","radius",5,"detail5","Lv5＝5格");select("鼓舞","radius",5,"detail5","Lv5＝5格");
select("直江狀","range",5,"detail5");set("直江狀","effects.0.chance",1,"detail5","player-estimate","狀態成功率必中，施放率仍低");
select("幻術","radius",2,"detail5");select("兩兵衛的采配","radius",2,"detail5");
set("本能寺之變","selector",{team:"enemy",mode:"area",anchor:"self",range:0,radius:4,filter:{captain:false,anyPositive:["attack","defense"]}},"detail5","player-estimate","範圍4，不籠絡敵方主將；2014台表另有地強化條件，保留此前效果");
select("陰德太平記","mode","area","detail5");select("陰德太平記","range",3,"detail5");select("陰德太平記","radius",2,"detail5");
set("鬼半藏","effects.1.add",1,"detail5");
for(const n of ["爪磨","一騎驅","劍術指南"])duration(n,3,"detail1");for(const n of ["地黃八幡","蜻蜓切","肥前之熊"])duration(n,4,"detail1");
duration("陣羽織",3,"detail2");duration("甲州流兵法",2,"detail2");for(const n of ["築城術","海道一弓取","姊川之結束","大一大萬大吉"])duration(n,4,"detail2");
duration("刀狩",2,"detail3");duration("大無雙",2,"detail3");duration("天下大盜",4,"detail3");
duration("德之心",3,"detail4");duration("加護",4,"detail4");duration("慈愛之心",4,"detail4");
duration("軍配",2,"detail5");duration("幻術",2,"detail5");duration("直江狀",4,"detail5");duration("本能寺之變",2,"detail5");duration("兩兵衛的采配",3,"detail5");duration("軍師的智謀",4,"detail5");duration("三日天下",2,"detail5");
// 2014 controlled player curves. Coordinates are strategy delta, total multiplier.
// The fire curve for 百發百中 used the horizontal ~1.01 floor from the chart.
// Single successful hit in 連擊 ≈55% of total; equal per-hit split here is a marked approximation.
damageParam("百發百中","power",1,"physical2014");
set("百發百中","effects.0.strategyCurve",{fire:[[-50,1.01],[20,1.43]],other:[[-70,.77],[-50,1.01],[20,1.43]]},"physical2014","player-fit","由文章與曲線估讀，火貓低策差下限約1.01");
damageParam("連擊","power",.5,"physical2014","兩次逐擊判定，先用全中倍率的一半/擊");
set("連擊","effects.0.strategyCurve",{fire:[[-60,1.51],[20,2.37]],other:[[-90,1.2],[-60,1.51],[20,2.37]]},"physical2014","player-fit","火貓區間為實測；非火低策1.2是作者回憶，-90轉折為研究近似");
set("緩兵","effects.0.stat","receivedHealing","detail4","player-estimate","減少敵方被回復量，而非施放治療量");
// Formula and potency extrapolations: separate from measured skill-level values.
for(const [n,p] of Object.entries({"治療":1,"小荷馱":1.2,"陣中見舞":1.2,"內助之功":1.1,"茶之湯":1.45,"小豆袋":1.05,"貓餌":1}))set(n,"effects.0.power",p,"heal","qualitative-prior","依自補近似式和技能相對強弱映射；個別倍率未實測");
select("焙烙玉","range",0,"magic2013","Lv5 示意圖以術者為中心");select("焙烙玉","anchor","self","magic2013");select("焙烙玉","radius",3,"magic2013","Lv5示意圖約3格");
for(const [n,p] of Object.entries({"火攻":1.5,"鬼若子":1.45,"甲州流兵法":1.35,"焙烙玉":1.2,"河越之夜襲":1.05}))set(n,"effects.0.power",p,"magic2013","qualitative-prior","參考玩家相對傷害序，非實測倍率");
set("焙烙玉","effects.0.multiTargetDecay",.20,"magic2013","qualitative-prior","玩家記錄多目標威力遞減；衰減率暫設20%");
export const BALANCE_STATS={
 skills:Object.keys(SKILLS_PLAYER).length,
 measuredWeights:Object.keys(weights).length,
 fallbackWeights:Object.keys(SKILLS_PLAYER).length-Object.keys(weights).length,
 numericSkills:Object.values(SKILL_EVIDENCE).filter(es=>es.some(e=>e.kind==="player-fit"||e.kind==="player-estimate")).length,
 qualitativeChances:Object.values(SKILL_EVIDENCE).filter(es=>es.some(e=>e.field==="chance"&&e.kind==="qualitative-prior")).length,
};
export const CATALOG_PLAYER={...CATALOG_V3,version:"0.5.0",balanceProfile:PLAYER_PROFILE,balance:BALANCE_STATS};
