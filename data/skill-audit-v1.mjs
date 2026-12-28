import {CARDS_V3} from "./catalog-v3.mjs";
// Historical corrections from the 2012 skill/card list, 2013 skill tables,
// and corroborating 2014 Taiwan player descriptions. Keep previous profiles replayable.
import {SKILLS_PLAYER} from "./player-balance-v1.mjs";
export const SKILL_EFFECT_PROFILE="audit-2012-v1";
export const REVIEWED_SKILLS=JSON.parse(JSON.stringify(SKILLS_PLAYER));
const replace=(name,fields)=>{REVIEWED_SKILLS[name]={...REVIEWED_SKILLS[name],...fields};};
replace("威壓・改",{effects:[{type:"modify",stat:"attack",factor:.7},{type:"modify",stat:"strategy",factor:.7}],desc:"早期原版：削弱單一敵軍攻擊及策略；倍率待測"});
replace("石火矢",{condition:{captain:true},desc:"早期原版主將限定；直線物攻（後期版本有差異）"});
replace("宗三左文字",{selector:{...REVIEWED_SKILLS["宗三左文字"].selector,filter:{status:"taunted",statusFromActor:true}},desc:"只攻擊被自身挑釁的敵人"});
replace("陣太鼓",{trigger:"turn",chance:.5,selector:{team:"ally",mode:"area",range:0,radius:2,anchor:"self"},effects:[{type:"modify",stat:"ultimateCharge",add:1,duration:3}],priority:40,desc:"主動提高附近友軍的五輪奧義蓄積；倍率、範圍及持續為估值"});
replace("大膽無畏",{modifiers:REVIEWED_SKILLS["大膽無畏"].modifiers.map(m=>m.stat==="reactionChance"?{...m,stat:"guardReactionChance"}:m)});
replace("緩兵",{desc:"降低敵軍受到治療的回復量"});
replace("禁錮",{...REVIEWED_SKILLS["足止"],desc:"足止舊譯名；降速與移動（舊存檔相容）"});
// 2013's dedicated skill-5 table resolves ambiguity in shorter 2012/2014 summaries.
replace("伊賀流護身法",{effects:["attack","speed","strategy"].flatMap(stat=>[{type:"modify",stat,factor:1.12},{type:"modify",stat,factor:1.24,when:{jobs:["忍者","劍豪","剣豪"]}}]),desc:"主將限定，全我方火、風、空提高；忍者及劍豪幅度更高（倍率估值）",source:"detail2013-5"});
replace("鼓舞",{effects:[["火","attack"],["地","defense"],["風","speed"],["水","virtue"],["空","strategy"]].map(([element,stat])=>({type:"modify",stat,factor:1.1,when:{element}})),desc:"附近友軍各自擅長五輪提高；範圍等於技能等級（倍率估值）",source:"detail2013-5"});
const {filter:anchorCondition,...indokuSelector}=REVIEWED_SKILLS["陰德太平記"].selector;
replace("陰德太平記",{selector:{...indokuSelector,anchorFilter:anchorCondition},desc:"主將限定，以攻或策強化敵人為中心，周圍敵人一併弱化",source:"detail2013-5"});
replace("喝破",{effects:REVIEWED_SKILLS["喝破"].effects.map(e=>({...e,statOrder:["strategy","attack","speed","virtue","defense"]})),desc:"依空火風水地順序解除附近敵人一項強化",source:"detail2013-5"});
replace("傳令",{selector:{...REVIEWED_SKILLS["傳令"].selector,radius:6},desc:"解除附近友軍混亂、籠絡，範圍為技能等級加1",source:"detail2013-5"});
replace("本能寺之變",{selector:{...REVIEWED_SKILLS["本能寺之變"].selector,filter:{captain:false,anyPositive:["attack"]}},desc:"早期主將限定，使攻強化的敵人籠絡（後期條件不同）"});
export const SKILL_ALIASES={"禁錮":"足止"};
export const canonicalSkill=name=>SKILL_ALIASES[name]??name;
// 2014 Taiwan list corroborates early 2012 restrictions where specified;
// 4003 has conflicting documented native 奇襲, so restriction is on new transfer only.
const groups=[
 [["ranged"],"三段射擊 狙擊 援護射擊 早合 雨火繩 侍筒 八咫烏 石火矢 威嚇射擊 百發百中"],
 [["cavalry"],"突擊 一騎驅 川中島之激戰 馬沓 馬迴眾"],
 [["infantry"],"連擊 橫槍 十文字槍 新陰流無形 宗三左文字 奇襲 月影 二天一流"],
 [["infantry","cavalry"],"反擊 劍術指南 破瓶 劍豪將軍 燕歸來 蜻蜓切 與一之弓 拔刀術 地黃八幡 先驅"],
 [["infantry","ranged"],"暗殺術 伏兵 鬼半藏"]
];
export const SKILL_TRANSFER_RESTRICTIONS=Object.fromEntries(groups.flatMap(([types,names])=>names.split(" ").map(n=>[n,{types}])));
SKILL_TRANSFER_RESTRICTIONS["二天一流"].noTransfer=true;
SKILL_TRANSFER_RESTRICTIONS["表裏比興"]={element:"地"};
export const SKILL_AUDIT_SOURCES={cards:"https://dude531.pixnet.net/blog/posts/5044965331",learn:"https://dude531.pixnet.net/blog/posts/5044989547",taiwan2014:"https://nodamegumi.pixnet.net/blog/posts/7106882829",official:"https://www.gamecity.ne.jp/nobunyaga/news/body_0093.htm",details:"https://article.yeyou.com/other/51846/skill1.shtml"};
// Additional native Lv0 skills omitted by the 2012 list's stated scope.
// 2012–2013 player descriptions establish target/effect; all unmeasured amounts are priors.
Object.assign(REVIEWED_SKILLS,{"越後之龍":{"trigger":"turn","source":"historical-2012-2013","desc":"主將使用，全部我方貓將攻擊、防禦提升4回合；效果倍率估值。","chance":0.3,"selector":{"team":"ally","mode":"all","range":0,"radius":0},"effects":[{"type":"modify","stat":"attack","factor":1.3,"duration":4},{"type":"modify","stat":"defense","factor":1.3,"duration":4}],"condition":{"captain":true},"priority":35,"weight":15},"第六天魔王":{"trigger":"turn","source":"historical-2012-2013","desc":"早期版：主將使用，全體我方鐵砲攻、防、策提升4回合；效果倍率估值。","chance":0.15,"selector":{"team":"ally","mode":"all","range":0,"radius":0,"filter":{"type":"ranged"}},"effects":[{"type":"modify","stat":"attack","factor":1.3,"duration":4},{"type":"modify","stat":"defense","factor":1.3,"duration":4},{"type":"modify","stat":"strategy","factor":1.3,"duration":4}],"condition":{"captain":true},"priority":35,"weight":15},"鬼島津":{"trigger":"turn","source":"historical-2012-2013","desc":"早期版：主將提升自身及全部我方足輕攻、防、移動力5回合；數值估計。","chance":0.15,"selector":{"team":"ally","mode":"all","range":0,"radius":0},"effects":[{"type":"modify","stat":"attack","factor":1.3,"duration":5,"when":{"type":"infantry"}},{"type":"modify","stat":"defense","factor":1.3,"duration":5,"when":{"type":"infantry"}},{"type":"modify","stat":"move","add":1,"duration":5,"when":{"type":"infantry"}},{"type":"modify","stat":"attack","factor":1.3,"duration":5,"to":"self"},{"type":"modify","stat":"defense","factor":1.3,"duration":5,"to":"self"},{"type":"modify","stat":"move","add":1,"duration":5,"to":"self"}],"condition":{"captain":true},"priority":35,"weight":10},"神之恩惠":{"trigger":"passive","source":"historical-2012-2013","desc":"常駐德與策各加40%；2012攻略及2014實測一致。","modifiers":[{"type":"modify","stat":"virtue","factor":1.4},{"type":"modify","stat":"strategy","factor":1.4}],"weight":10},"美濃蝮蛇":{"trigger":"turn","source":"historical-2012-2013","desc":"主將使用，降低全敵策及抵抗策略技能的能力；時長、倍率與weight為估值。","chance":0.15,"selector":{"team":"enemy","mode":"all","range":0,"radius":0},"effects":[{"type":"modify","stat":"strategy","factor":0.78,"duration":4},{"type":"modify","stat":"statusTaken","factor":1.25,"duration":4}],"condition":{"captain":true},"priority":35,"weight":10,"partial":true},"甲斐之虎":{"trigger":"turn","source":"historical-2012-2013","desc":"騎馬主將使用，提升全部我方騎馬武將能力4回合。早期未明確能力項，攻防策採跨版參照、倍率估值。","chance":0.15,"selector":{"team":"ally","mode":"all","range":0,"radius":0,"filter":{"type":"cavalry"}},"effects":[{"type":"modify","stat":"attack","factor":1.3,"duration":4},{"type":"modify","stat":"defense","factor":1.3,"duration":4},{"type":"modify","stat":"strategy","factor":1.3,"duration":4}],"condition":{"captain":true,"type":"cavalry"},"priority":35,"weight":10,"partial":true}});
SKILL_TRANSFER_RESTRICTIONS["甲斐之虎"]={types:["cavalry"]};
SKILL_AUDIT_SOURCES["historical-2012-2013"]="https://papipo.pixnet.net/blog/posts/8024582207";
SKILL_AUDIT_SOURCES["detail2013-5"]="https://article.yeyou.com/other/51846/skill5.shtml";
SKILL_AUDIT_SOURCES.earlyBuff2012="https://papipo.pixnet.net/blog/posts/8024582207";
SKILL_AUDIT_SOURCES.healBuff2014="https://forum.gamer.com.tw/C.php?bsn=19881&snA=49713";

// Further early fixed unique skills; the last two have verified identity but
// uncertain native-learning level, so the campaign never assumes Lv0.
REVIEWED_SKILLS["謀將"]={trigger:"turn",chance:.15,selector:{team:"ally",mode:"all",range:0,radius:0},effects:[{type:"modify",stat:"strategy",factor:1.3,duration:4}],condition:{captain:true},priority:35,weight:10,desc:"主將限定全隊提高策4回合；倍率/機率估值",source:"detail2013-5"};
REVIEWED_SKILLS["獨眼龍"]={trigger:"turn",chance:.15,selector:{team:"enemy",mode:"area",range:4,radius:1,shape:"square"},effects:[{type:"damage",mode:"physical",power:1.8,defenseFactor:.8}],condition:{captain:true,type:"ranged"},priority:40,weight:10,desc:"主將鐵砲遠距離3×3範圍強攻，目標防禦×0.8；射程與基礎倍率待測",source:"historical-2012-2013"};
REVIEWED_SKILLS["三河的老狸貓"]={trigger:"turn",chance:.50,selector:{team:"ally",mode:"all",range:0,radius:0},effects:[{type:"modify",stat:"virtue",factor:1.3,duration:4},{type:"modify",stat:"strategy",factor:1.3,duration:4},{type:"modify",stat:"ultimateCharge",add:1,duration:4}],condition:{captain:true},priority:40,weight:10,desc:"主將全隊德、策與奧義蓄積提高4回合；增幅估值",source:"historical-2012-2013"};
SKILL_TRANSFER_RESTRICTIONS["獨眼龍"]={types:["ranged"]};
export const CARDS_REVIEWED=CARDS_V3.map(c=>{const learnableSkills=c.learnableSkills.map(k=>({...k,status:!REVIEWED_SKILLS[k.name]||REVIEWED_SKILLS[k.name].trigger==="pending"?"pending":REVIEWED_SKILLS[k.name].partial?"partial":"implemented"}));const availableSkills=[...new Set(learnableSkills.filter(k=>k.status!=="pending").map(k=>k.name))];return {...c,learnableSkills,availableSkills,skills:c.skills.filter(n=>availableSkills.includes(n))};});
export const CATALOG_REVIEWED={version:"0.11.0",cards:CARDS_REVIEWED.length,distinctKnownSkills:new Set(CARDS_REVIEWED.flatMap(c=>c.learnableSkills.map(k=>canonicalSkill(k.name)))).size,skillsImplemented:Object.entries(REVIEWED_SKILLS).filter(([n,k])=>canonicalSkill(n)===n&&k.trigger!=="pending").length,skillsPartial:Object.entries(REVIEWED_SKILLS).filter(([n,k])=>canonicalSkill(n)===n&&k.partial).length,cardsWithKnownSkills:CARDS_REVIEWED.filter(c=>c.learnableSkills.length).length,cardsWithPlayableSkills:CARDS_REVIEWED.filter(c=>c.availableSkills.length).length,scope:"2012早期武將與已核對2013補充技能；非全營運期"};
