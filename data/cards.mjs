// Factual early browser-version card values, from the 2012 player compilation.
// Stats stored unchanged in attack, defense, speed, virtue, strategy order.
// Historical card names used as references; no original card artwork/text is included.
export const SOURCES={
 cards:"https://dude531.pixnet.net/blog/posts/5044965331",
 skills:"https://dude531.pixnet.net/blog/posts/5044989547",
 taiwanSkills:"https://nodamegumi.pixnet.net/blog/posts/7106882829",
 mechanics:"https://www.ptt.cc/bbs/nobunyaga/M.1353041916.A.205.html",
 damageNotes:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=341",
 rules:"https://gvo.wasabii.com.tw/notice/noticeContent.aspx?K=17583",
 update:"https://www.gamecity.ne.jp/nobunyaga/news/body_0238.htm",
 names:"https://www.gamecity.ne.jp/nobunyaga/char.html",
}
export const CARDS=[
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
};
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
export const ENEMIES=[
 {name:"入門・山道賊兵",ids:["3002","3015","3034","3046","3014"],formation:"offense",map:"plain",weather:"clear"},
 {name:"中級・足輕守備",ids:["1011","3015","3034","3046"],formation:"defense",map:"mountain",weather:"rain"},
 {name:"進階・鐵砲隊",ids:["1003","3013","3027","3014"],formation:"offense",map:"plain",weather:"clear"},
 {name:"進階・騎馬隊",ids:["1006","1004","3027","3046"],formation:"raid",map:"plain",weather:"rain"},
];
export const DEFAULT_TEAM=["1003","3027","3014","3002","3015"];
export const DEFAULT_RULES_V2={hp:1000,maxRounds:18,damageScale:2.8,defenseScale:1.15,magicScale:2.4,magicDefense:0.7,minDamage:15,variance:.12,baseHit:.88,minHit:.55,maxHit:.98,speedHitFactor:.004,critChance:.08,critMultiplier:1.5,guardHpThreshold:.95,healThreshold:.76,buffTurns:3,plainCavalry:1.2,mountainInfantry:1.2,clearRanged:1.2,rainRanged:.85,forestDamage:.85};
