import {FC2_FORMATIONS} from "./fc2-battle-v1.mjs";
import {EARLY_ROSTER} from "./roster-2012.mjs";
// Factual early browser-version card values, from the 2012 player compilation.
// Stats stored unchanged in attack, defense, speed, virtue, strategy order.
// Historical card names used as references; no original card artwork/text is included.
export const SOURCES={
 cards:"https://dude531.pixnet.net/blog/posts/5044965331",
 skills:"https://dude531.pixnet.net/blog/posts/5044989547",
 "card-1007-unique":"https://www.pttweb.cc/bbs/nobunyaga/M.1351259137.A.664",
 "card-1008-unique":"https://www.pttweb.cc/bbs/nobunyaga/M.1351259137.A.664",
 "detail2013-5":"https://article.yeyou.com/other/51846/skill5.shtml",
 skills2012:"https://dude531.pixnet.net/blog/posts/5044989547",
 "card-2008":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=3599",
 "card-2050":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=3590",
 "card-3010":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=16230",
 "card-3071":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=17112",
 "card-3079":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=19164",
 "card-3098":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=23680&tnum=1",
 "card-3102":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=15323",
 "card-3104":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=51035&tnum=1",
 "card-3109":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=10692",
 "card-4006":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=1453",
 "card-4008":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=19951",
 "card-4081":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=16140",
 "card-4095":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=4355&tnum=1",
 "card-5007":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=34810",
 "card-5009":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=55152",
 "card-5009-samurai":"https://forum.gamer.com.tw/C.php?bsn=19881&snA=12381",
 cardNames:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=50992",
 gan2012:"https://gnn.gamer.com.tw/detail.php?sn=70333",
 chronicle2012:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=52336",
 ...Object.fromEntries([1,2,3,4,5].map(n=>["material2013-"+n,"https://xm-game.yeyou.com/news/05032013/114330631_"+n+".shtml"])),
 taiwanSkills:"https://nodamegumi.pixnet.net/blog/posts/7106882829",
 mechanics:"https://www.ptt.cc/bbs/nobunyaga/M.1353041916.A.205.html",
 damageNotes:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=341",
 rules:"https://gvo.wasabii.com.tw/notice/noticeContent.aspx?K=17583",
 update:"https://www.gamecity.ne.jp/nobunyaga/news/body_0238.htm",
 names:"https://www.gamecity.ne.jp/nobunyaga/char.html",
}
const CORE_CARDS=[
 [1001,"上杉謙信","極","火","cavalry",3,[97,75,84,77,91],["必殺","一騎驅","鼓舞"]],
 [1002,"阿市","極","水","infantry",3,[74,84,82,98,73],["小豆袋","活法","迅速"]],
 [1003,"織田信長","極","火","ranged",3,[96,91,87,62,83],["三段射擊","必殺","雨火繩"]],
 [1004,"真田幸村","極","火","cavalry",2.5,[94,70,72,75,80],["突擊","真田丸","信義仁"]],
 [1005,"島津義弘","極","地","cavalry",3,[90,93,79,81,82],["渾身","底力","鼓舞"]],
 [1006,"武田信玄","極","空","cavalry",3,[91,86,83,81,98],["軍配","突擊","必殺"]],
 [1007,"伊達政宗","極","風","ranged",3,[91,73,92,85,78],["狙擊","迅速","雨火繩"]],
 [1010,"濃姬","極","水","ranged",2.5,[81,73,80,84,71],["內助之功","三段射擊","援護射擊"]],
 [1011,"前田慶次","極","風","infantry",3,[96,82,97,78,67],["連擊","爪磨","反擊"]],
 [1012,"淺井長政","極","地","cavalry",3,[90,94,83,85,75],["守護","必中","鼓舞"]],
 [2002,"石田三成","稀","地","ranged",2.5,[67,84,72,63,80],["守護","早合"]],
 [2003,"雜賀孫市","稀","火","ranged",3,[97,84,75,72,81],["三段射擊","援護射擊","雨火繩"]],
 [2019,"黑田官兵衛","稀","空","ranged",2.5,[74,62,75,49,92],["焙烙玉"]],
 [3002,"吉川元春","珍","火","cavalry",1.5,[71,41,43,37,67],["突擊","智勇兼備"]],
 [3013,"鍋島直茂","珍","地","ranged",2.5,[80,85,75,60,76],["三段射擊","智勇兼備","守護"]],
 [3014,"寧寧","珍","水","ranged",1.5,[45,45,46,70,50],["內助之功","雨火繩","早合"]],
 [3015,"森蘭丸","珍","水","infantry",2,[65,47,72,76,70],["治療","信義仁","活法"]],
 [3027,"片倉小十郎","珍","地","cavalry",2,[67,82,37,60,61],["信義仁"]],
 [3034,"酒井忠次","珍","地","ranged",2,[61,77,60,55,66],["守護","底力"]],
 [3038,"陶晴賢","珍","地","cavalry",2,[71,79,69,41,74],["焙烙玉","底力"]],
 [3046,"丹羽長秀","珍","水","infantry",2,[58,74,54,81,56],["陣中見舞","活法"]],
].map(([id,name,rarity,element,type,cost,stats,skills])=>({id:String(id),name,rarity,element,type,cost,attack:stats[0],defense:stats[1],speed:stats[2],virtue:stats[3],strategy:stats[4],skills}));
// Effects paraphrase historical descriptions. All probabilities, coefficients, duration,
// ranges not specifically documented are provisional TrustCat parameters, not KOEI's formulas.
export const SKILLS={
 "三段射擊":{kind:"hit",chance:.35,power:.64,hits:3,vsCavalry:1.25,desc:"三次遠程攻擊，對騎馬有利"},
 "突擊":{kind:"area",chance:.32,power:1.22,radius:1,fieldOnly:true,desc:"平原衝鋒，打擊附近敵人"},
 "渾身":{kind:"hit",chance:.35,power:1.65,hits:1,accuracy:-.14,desc:"高傷害，命中率稍低"},
 "狙擊":{kind:"hit",chance:.35,power:1.35,hits:1,range:3,desc:"遠距離重擊"},
 "連擊":{kind:"hit",chance:.35,power:.84,hits:2,desc:"連續兩次物理攻擊"},
 "必中":{kind:"hit",chance:.35,power:1.12,hits:1,sure:true,desc:"不可閃避的物理攻擊"},
 "焙烙玉":{kind:"magic",chance:.38,power:1.4,range:3,radius:1,desc:"依策計算的範圍術攻"},
 "守護":{kind:"guard",chance:.50,range:1,mult:.82,desc:"有機率替鄰近友軍承傷"},
 "信義仁":{kind:"guard",chance:.58,range:1,mult:.78,defense:1.1,desc:"增防並替鄰近友軍承傷"},
 "援護射擊":{kind:"cover",chance:.25,range:2,power:.65,desc:"有機率對攻擊低兵力友軍的敵人還擊"},
 "治療":{kind:"heal",chance:.72,power:1.9,range:2,desc:"回復一名友軍"},
 "內助之功":{kind:"heal",chance:.68,power:1.45,range:2,radius:1,desc:"回復自身與鄰近友軍"},
 "陣中見舞":{kind:"heal",chance:.68,power:1.65,range:2,radius:1,desc:"回復附近友軍"},
 "小豆袋":{kind:"heal",chance:.66,power:1.25,range:9,all:true,strategyBuff:1.12,desc:"全隊回復兵力並短暫增策"},
 "活法":{kind:"passive",heal:1.25,desc:"增加回復量"},
 "必殺":{kind:"passive",crit:.12,desc:"提高暴擊威力與機會（本版採機率）"},
 "迅速":{kind:"passive",speed:1.15,desc:"提升行動速度"},
 "早合":{kind:"passive",attack:1.08,speed:1.08,desc:"提高攻擊與速度"},
 "雨火繩":{kind:"passive",rain:true,desc:"減少鐵砲雨天劣勢"},
 "智勇兼備":{kind:"passive",attack:1.12,strategy:1.12,desc:"增攻與增策"},
 "真田丸":{kind:"passive",attack:1.12,defense:1.12,desc:"增攻與增防"},
 "底力":{kind:"passive",lowDefense:1.25,desc:"兵力低時提升防禦"},
 "一騎驅":{kind:"buff",chance:.46,self:true,attack:1.25,defense:1.1,desc:"暫時增攻，降低足輕對自身傷害（本版近似增防）"},
 "爪磨":{kind:"buff",chance:.45,self:true,attack:1.22,desc:"暫時提高自身攻擊"},
 "鼓舞":{kind:"buff",chance:.35,range:2,attack:1.12,defense:1.1,strategy:1.1,desc:"提升鄰近友軍能力"},
 "軍配":{kind:"buff",chance:.40,range:2,strategy:1.23,desc:"短暫增策（本版近似）"},
 "反擊":{kind:"counter",chance:.28,power:.7,desc:"近戰受擊後機率反擊"},

// Additional skills use only existing v2 effect categories. Partial effects are explicit.
 "魅惑":{kind:"passive",strategy:1.13,desc:"增加策略及由現有策略公式影響的技能發動率；性別特效未實作",partial:true},
 "明鏡止水":{kind:"passive",virtue:1.15,desc:"增加德；狀態異常抗性未實作",partial:true},
 "橫槍":{kind:"hit",chance:.34,power:1.25,hits:1,desc:"單體攻擊；降低對方防禦尚未實作",partial:true},
 "女英傑":{kind:"passive",attack:1.12,desc:"提升攻擊力"},
 "侍筒":{kind:"passive",attack:1.10,rain:true,desc:"提升攻擊力並降低雨天的鐵砲劣勢"},
 "陣羽織":{kind:"buff",chance:.42,self:true,defense:1.20,desc:"短暫強化自身防禦"},
 "築城術":{kind:"buff",chance:.42,self:true,defense:1.26,desc:"短暫強化自身防禦"},
 "劍術指南":{kind:"buff",chance:.37,range:1,attack:1.18,desc:"強化近旁友軍攻擊（原作單體，本版近似小範圍）",partial:true},
 "策士":{kind:"passive",strategy:1.16,desc:"提升策略；發動率由現有策略公式影響"},
 "藥學知識":{kind:"passive",strategy:1.10,heal:1.20,desc:"提升策略及回復量"},
 "軍師的智謀":{kind:"buff",chance:.40,self:true,strategy:1.24,desc:"短暫提升自身策略"},
 "小荷馱":{kind:"heal",chance:.66,power:1.8,range:5,desc:"遠距離回復單一友軍"},
 "茶之湯":{kind:"heal",chance:.65,power:2.0,range:2,desc:"治療單一友軍；原作增德效果尚未實作",partial:true},
 "破瓶":{kind:"hit",chance:.34,power:1.55,hits:1,desc:"強力近戰單體攻擊"},
 "劍豪將軍":{kind:"hit",chance:.35,power:1.58,hits:1,desc:"近戰單體攻擊"},
 "八咫烏":{kind:"hit",chance:.33,power:1.48,range:4,hits:1,desc:"較遠距離的單體攻擊"},
 "十文字槍":{kind:"hit",chance:.35,power:1.30,hits:1,vsCavalry:1.35,desc:"單體槍擊，對騎馬有利"},
 "投石":{kind:"hit",chance:.35,power:1.18,hits:1,range:3,desc:"遠距離物理攻擊；混亂效果尚未實作",partial:true},
 "川中島之激戰":{kind:"area",chance:.31,power:1.20,radius:1,desc:"攻擊目標周圍的敵軍"},
 "甲州流兵法":{kind:"area",chance:.33,power:1.17,radius:1,desc:"範圍攻擊；降防效果尚未實作",partial:true},
 "河越之夜襲":{kind:"area",chance:.33,power:1.18,radius:1,desc:"範圍攻擊；攻防弱化尚未實作",partial:true},
 "鬼若子":{kind:"area",chance:.33,power:1.20,radius:1,desc:"範圍攻擊；降德、降策尚未實作",partial:true},
 "二天一流":{kind:"passive",attack:1.18,desc:"增加攻擊；瀕死時的額外迴避及必殺率尚未實作",partial:true},
 "燕歸來":{kind:"hit",chance:.36,power:.88,hits:2,desc:"連擊兩次；命中後加速尚未實作",partial:true},
 "肥前之熊":{kind:"buff",chance:.38,range:2,attack:1.20,desc:"短暫提升周圍友軍的攻擊力"},
 "海道一弓取":{kind:"buff",chance:.35,range:2,defense:1.15,strategy:1.15,desc:"提升鄰近友軍防禦與策略"},
};
export const CATALOG_VERSION="0.3.0";
const coreById=new Map(CORE_CARDS.map(c=>[c.id,c]));
export const CARDS=EARLY_ROSTER.map(([id,name,rarity,element,type,cost,stats,job,taiwanName,japanName,learnable])=>{
 const base={id,name,rarity,element,type,cost,attack:stats[0],defense:stats[1],speed:stats[2],virtue:stats[3],strategy:stats[4],job,taiwanName,japanName};
 const core=coreById.get(id);
 const learnableSkills=learnable.map(([name,training,source])=>({name,training,source,status:SKILLS[name]?(SKILLS[name].partial?"partial":"implemented"):"pending"}));
 // Preserve every v0.2 card's known default loadout and numeric values.
 if(core)for(const skill of core.skills)if(!learnableSkills.some(x=>x.name===skill))learnableSkills.push({name:skill,training:null,source:"skills2012",status:"implemented"});
 const availableSkills=[...new Set(learnableSkills.filter(x=>x.status!=="pending").map(x=>x.name))];
 const priority=n=>({heal:0,hit:1,area:1,magic:1,guard:2,cover:3,counter:3,passive:4,buff:5}[SKILLS[n].kind]??6)+(SKILLS[n].partial?0.6:0);
 const skills=core?[...core.skills]:[...availableSkills].sort((a,b)=>priority(a)-priority(b)).slice(0,3);
 return {...base,...(core??{}),skills,availableSkills,learnableSkills,cardSource:"cards",skillDataStatus:learnableSkills.length?"documented":"missing"};
});
export const CATALOG_SUMMARY={version:CATALOG_VERSION,cards:CARDS.length,skillsImplemented:Object.keys(SKILLS).length,
 cardsWithKnownSkills:CARDS.filter(c=>c.learnableSkills.length).length,
 cardsWithPlayableSkills:CARDS.filter(c=>c.availableSkills.length).length,
 cardsMissingSkillData:CARDS.filter(c=>!c.learnableSkills.length).length,
 distinctKnownSkills:new Set(CARDS.flatMap(c=>c.learnableSkills.map(x=>x.name))).size,
 scope:"2012 early base-stat snapshot; selected 2013 skill references; not final 2021 catalog"};
export const TYPES={infantry:{name:"足輕",move:2,range:1,initiative:0},cavalry:{name:"騎馬",move:4,range:1,initiative:200},ranged:{name:"鐵砲",move:2,range:2,initiative:-200}};
export const MAPS={
 plain:{name:"平原",terrain:"plain",width:9,height:7,tiles:[{x:4,y:0,kind:"blocked"},{x:4,y:6,kind:"blocked"}]},
 mountain:{name:"山岳",terrain:"mountain",width:9,height:7,tiles:[{x:4,y:0,kind:"blocked"},{x:4,y:1,kind:"blocked"},{x:3,y:2,kind:"forest"},{x:5,y:4,kind:"forest"},{x:4,y:5,kind:"blocked"},{x:4,y:6,kind:"blocked"}]},
};
export const FORMATIONS={
 offense:{name:"攻擊陣",attack:1.1,defense:1,positions:[[1,3],[2,2],[2,4],[1,1],[1,5]]},
 defense:{name:"守備陣",attack:1,defense:1.1,positions:[[0,3],[1,3],[1,2],[1,4],[2,3]]},
 raid:{name:"奇襲陣",attack:1,defense:1,positions:[[1,3],[2,1],[2,5],[0,2],[0,4]]},
};
for(const [id,f] of Object.entries(FC2_FORMATIONS))if(!FORMATIONS[id])FORMATIONS[id]={name:f.name,attack:f.attack,defense:f.defense,positions:f.slots.map(p=>[p.x,p.y])};
export const ENEMIES=[
 {name:"入門・山道賊兵",ids:["3002","3015","3034","3046","3014"],formation:"offense",map:"plain",weather:"clear"},
 {name:"中級・足輕守備",ids:["1011","3015","3034","3046"],formation:"defense",map:"mountain",weather:"rain"},
 {name:"進階・鐵砲隊",ids:["1003","3013","3027","3014"],formation:"offense",map:"plain",weather:"clear"},
 {name:"進階・騎馬隊",ids:["1006","1004","3027","3046"],formation:"raid",map:"plain",weather:"rain"},
];
export const DEFAULT_TEAM=["1003","3027","3014","3002","3015"];
export const DEFAULT_RULES_V2={hp:1000,maxRounds:18,damageScale:2.8,defenseScale:1.15,magicScale:2.4,magicDefense:0.7,minDamage:15,variance:.12,baseHit:.88,minHit:.55,maxHit:.98,speedHitFactor:.004,critChance:.08,critMultiplier:1.5,guardHpThreshold:.95,healThreshold:.76,buffTurns:3,plainCavalry:1.2,mountainInfantry:1.2,clearRanged:1.2,rainRanged:.85,forestDamage:.85};
