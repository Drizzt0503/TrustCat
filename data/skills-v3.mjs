// 112 early-catalog skills; effect descriptions are original summaries of historical sources.
// Numeric coefficients, reach, duration and AI priority are TrustCat experimental defaults.
const source="taiwanSkills", early="skills2012";
const t=(team,mode,range,radius=0,extra={})=>({team,mode,range,radius,...extra});
const enemy=(range="weapon",extra={})=>t("enemy","single",range,0,extra);
const area=(range="weapon",radius=1,extra={})=>t("enemy","area",range,radius,extra);
const near=(radius=2,extra={})=>t("ally","area",0,radius,{anchor:"self",...extra});
const all=(team,extra={})=>t(team,"all",0,0,extra);
const self=t("self","single",0);
const ally=(range=2)=>t("ally","single",range);
const e=(type,props={})=>({type,...props});
const mod=(stat,factor,props={})=>e("modify",{stat,factor,...props});
const add=(stat,amount,props={})=>e("modify",{stat,add:amount,...props});
const status=(name,props={})=>e("status",{status:name,...props});
const clear=(props)=>e("dispel",props);
const dmg=(power,props={})=>e("damage",{mode:"physical",power,...props});
const magic=(power,props={})=>e("damage",{mode:"magic",power,...props});
const heal=(power,props={})=>e("heal",{power,...props});
const A=(chance,selector,effects,desc,extra={})=>({trigger:"turn",chance,selector,effects,desc,source,...extra});
const P=(modifiers,desc,extra={})=>({trigger:"passive",modifiers,desc,source,...extra});
const R=(trigger,chance,reaction,desc,extra={})=>({trigger,chance,reaction,desc,source,...extra});
const support=(selector,effects,desc,extra={})=>A(.38,selector,effects,desc,{priority:35,...extra});
const debuff=(selector,effects,desc,extra={})=>A(.36,selector,effects,desc,{priority:40,...extra});
const H=(power,selector,desc,extra=[],props={})=>A(.68,selector,[heal(power),...extra],desc,{priority:80,...props});
const guard=(chance,factor,desc,extra={})=>R("beforeHit",chance,{range:1,hpBelow:.95,factor,...extra},desc);
const captain={captain:true};
const low={hpBelow:.3};
const hitSelf=(...effects)=>effects.map(x=>({...x,to:"self"}));
export const SKILLS_V3={
 "三段射擊":A(.35,enemy(),[dmg(.64,{hits:3,vsType:"cavalry",vsMultiplier:1.25})],"三連射、對騎兵增傷；馬柵條件暫未建模",{partial:true}),
 "突擊":A(.32,area(),[dmg(1.22,{bypassGuard:true})],"平原衝擊範圍敵軍，無視護衛",{condition:{terrain:"plain"}}),
 "渾身":A(.35,enemy(),[dmg(1.65,{accuracy:-.14})],"高威力、較低命中"),
 "狙擊":A(.35,enemy(3),[dmg(1.35)],"遠距單體射擊"),
 "連擊":A(.35,enemy(),[dmg(.84,{hits:2})],"二連物理攻擊"),
 "必中":A(.35,enemy(),[dmg(1.12,{sure:true,bypassGuard:true})],"必定命中並無視守護"),
 "焙烙玉":A(.38,area(3),[magic(1.4)],"範圍術攻"),
 "守護":guard(.50,.82,"機率替鄰近受攻友軍承傷"),
 "信義仁":{...guard(.58,.78,"增防並替友軍承傷"),modifiers:[mod("defense",1.1)]},
 "援護射擊":R("afterHit",.25,{range:2,hpBelow:.4,effects:[dmg(.65)]},"友軍低兵力受擊後還射",{source:early}),
 "治療":H(1.9,ally(),"治療受傷友軍"),
 "內助之功":H(1.45,near(2),"回復自己及附近的友軍"),
 "陣中見舞":H(1.65,near(2),"回復自己及附近的友軍"),
 "小豆袋":H(1.25,all("ally"),"全隊治療並增策",[mod("strategy",1.12)]),
 "活法":P([mod("healing",1.25)],"增加施展治療的回復量"),
 "必殺":P([mod("critDamage",1.25)],"暴擊時提高傷害，而非暴擊率"),
 "迅速":P([mod("speed",1.15)],"行動速度提升"),
 "早合":P([mod("attack",1.08),mod("speed",1.08)],"增攻、加速"),
 "雨火繩":P([add("rainSafe",1)],"減免鐵砲雨天劣勢"),
 "智勇兼備":P([mod("attack",1.12),mod("strategy",1.12)],"攻擊與策略提升"),
 "真田丸":P([mod("defense",1.12),mod("attack",1.12,{when:{hpBelow:.6}}),mod("attack",1.24,{when:low})],"增防、低兵力時攻擊提高"),
 "底力":P([mod("defense",1.15,{when:{hpBelow:.6}}),mod("defense",1.25,{when:low})],"低兵力時提高防禦",{source:early}),
 "一騎驅":support(self,[mod("attack",1.25),mod("damageTaken",.82,{against:{type:"infantry"}})],"強化自身攻擊，降低足輕對自身傷害",{source:early}),
 "爪磨":support(self,[mod("attack",1.22)],"短期提升自我攻擊",{source:early}),
 "鼓舞":support(near(2),["attack","defense","speed","virtue","strategy"].map(f=>mod(f,1.1)),"附近友軍五維提升"),
 "軍配":support(self,[mod("strategy",1.23)],"自身短期增策"),
 "反擊":R("onMiss",.28,{range:1,effects:[dmg(.7)]},"閃避鄰近敵方物攻後機率還擊"),
 "魅惑":P([mod("strategy",1.13),add("skillChance",.05)],"提升策及技能成功率，異性額外效果未建模",{partial:true}),
 "明鏡止水":P([mod("virtue",1.15),mod("statusTaken",.65)],"增德並抵抗混亂、籠絡等異常"),
 "橫槍":A(.34,enemy(),[dmg(1.25,{onHit:[mod("defense",.82)]})],"單體槍擊，命中降防"),
 "女英傑":P([mod("attack",1.12)],"提高攻擊"),
 "侍筒":P([mod("attack",1.10),add("rainSafe",1)],"增攻及減免雨天劣勢"),
 "陣羽織":support(self,[mod("defense",1.2)],"暫時自我增防"),
 "築城術":support(self,[mod("defense",1.26)],"暫時自我增防"),
 "劍術指南":support(ally(2),[mod("attack",1.18)],"提升單一友軍攻擊"),
 "策士":P([mod("strategy",1.16),add("skillChance",.05)],"提高策與技能成功率"),
 "藥學知識":P([mod("strategy",1.10),mod("healing",1.20)],"增策及治療量"),
 "軍師的智謀":support(self,[mod("strategy",1.24)],"自我增策"),
 "小荷馱":H(1.8,ally(5),"遠距單體回復"),
 "茶之湯":H(2.0,ally(2),"治療一位友軍並提高其德",[mod("virtue",1.16)],{source:early}),
 "破瓶":A(.34,enemy(),[dmg(1.55)],"強力單體近戰"),
 "劍豪將軍":A(.35,enemy(),[dmg(1.58)],"單體近戰"),
 "八咫烏":A(.33,enemy(4),[dmg(1.48)],"遠距單體攻擊"),
 "十文字槍":A(.35,enemy(),[dmg(1.30,{vsType:"cavalry",vsMultiplier:1.35})],"單體槍擊，對騎馬增傷"),
 "投石":A(.35,enemy(3),[dmg(1.18,{onHit:[status("confused",{chance:.45})]})],"遠距物攻，機率造成混亂"),
 "川中島之激戰":A(.31,area(),[dmg(1.2)],"範圍物理攻擊"),
 "甲州流兵法":A(.33,area(3),[magic(1.17,{onHit:[mod("defense",.8,{chance:.65})]})],"範圍術攻，機率降防"),
 "河越之夜襲":A(.33,area(3),[magic(1.18,{onHit:[mod("attack",.82),mod("defense",.82)]})],"範圍術攻，降攻降防"),
 "鬼若子":A(.33,area(3),[magic(1.2,{onHit:[mod("virtue",.8),mod("strategy",.8)]})],"範圍術攻，降德降策"),
 "二天一流":P([mod("attack",1.18),add("evasion",.16,{when:low}),add("critChance",.15,{when:low})],"增攻，低兵力時提高迴避及暴擊率"),
 "燕歸來":A(.36,enemy(),[dmg(.88,{hits:2,onHit:hitSelf(mod("speed",1.2))})],"二連擊；命中後自身加速"),
 "肥前之熊":support(near(2),[mod("attack",1.2)],"附近友軍增攻"),
 "海道一弓取":support(near(2),[mod("defense",1.15),mod("strategy",1.15)],"附近友軍增防增策",{source:early}),
 "馬沓":P([add("move",1)],"增加移動格數"),
 "伏兵看破":A(.65,t("enemy","area",0,4,{anchor:"self",includeHidden:true,filter:{status:"hidden"}}),[clear({statuses:["hidden"]})],"解除附近敵軍的伏兵",{priority:95}),
 "馬迴眾":P([mod("defense",1.15,{when:{captain:false}})],"非主將時增防"),
 "威壓":debuff(enemy(3),[mod("attack",.8)],"降低單一敵人的攻擊"),
 "德之心":support(near(2),[mod("virtue",1.2)],"附近友軍增德"),
 "貓足":P([add("evasion",.12)],"提升迴避"),
 "刀狩":debuff(area(3),[mod("attack",.75),...hitSelf(mod("speed",1.2))],"削弱複數敵人攻擊，自身加速"),
 "逗貓":debuff(enemy(3),[status("taunted")],"挑釁單體敵人，迫使其攻擊自己"),
 "禁錮":debuff(enemy(3),[mod("speed",.68),mod("move",.5)],"單體降速並限制移動"),
 "慈愛之心":support(all("ally"),[mod("defense",1.2),mod("virtue",1.2),mod("strategy",1.2)],"主將限定，全隊增防德策",{condition:captain,source:early}),
 "傳令":A(.72,near(3,{filter:{anyStatus:["confused","charmed"]}}),[clear({statuses:["confused","charmed"]})],"解除附近友軍混亂與籠絡",{priority:100}),
 "新陰流無形":{...R("onMiss",.24,{range:1,effects:[dmg(.8)]},"提升迴避，低兵力更易反擊"),modifiers:[add("evasion",.15),add("reactionChance",.25,{when:low})]},
 "石火矢":A(.35,t("enemy","line",4),[dmg(1.35)],"打擊同一直線上的敵軍"),
 "緩兵":debuff(area(3),[mod("healing",.6)],"削弱複數敵人的治療能力"),
 "熟練":P([add("accuracy",.12)],"提高物理命中率"),
 "本能寺之變":debuff(all("enemy",{filter:{anyPositive:["attack","defense"]}}),[status("charmed",{chance:.7})],"主將限定，使攻防強化中的敵人籠絡",{condition:captain}),
 "暗殺術":A(.64,enemy(),[dmg(2.0)],"伏兵中的高威力攻擊",{condition:{status:"hidden"}}),
 "貓餌":H(2.1,self,"自我回復"),
 "伏兵":support(self,[status("hidden",{duration:3})],"藏匿行蹤，不能成為普通單體敵方技能目標",{priority:55}),
 "伊賀流護身法":support(all("ally"),[mod("defense",1.12),mod("speed",1.12),add("evasion",.08),mod("speed",1.24,{when:{jobs:["忍者","劍豪","剣豪"]}}),add("evasion",.16,{when:{jobs:["忍者","劍豪","剣豪"]}})],"主將限定，全隊複數能力提高，忍者劍豪效果更大",{condition:captain}),
 "威壓・改":debuff(enemy(3),[mod("attack",.7)],"較強的單體攻擊弱化"),
 "陰德太平記":debuff(all("enemy",{filter:{anyPositive:["attack","strategy"]}}),[mod("attack",.78),mod("defense",.82),mod("strategy",.82)],"主將限定，削弱攻或策強化的敵人",{condition:captain}),
 "蝮蛇的睥睨":debuff(all("enemy"),[mod("attack",.78),mod("move",.65),add("evasion",-.12)],"主將限定，全體敵軍降攻、移動與迴避",{condition:captain}),
 "喝破":A(.65,t("enemy","area",0,3,{anchor:"self",filter:{positive:true}}),[clear({positive:true,limit:1})],"去除近旁敵人一種強化",{priority:90}),
 "貓柳":debuff(area(3),[status("taunted")],"挑釁複數敵人"),
 "宗三左文字":A(.52,enemy("weapon",{filter:{status:"taunted"}}),[dmg(1.7)],"對受挑釁的敵人進行強力攻擊"),
 "三日天下":support(self,[mod("attack",1.55,{duration:2}),mod("defense",1.5,{duration:2})],"短期大幅增攻增防"),
 "大一大萬大吉":support(near(2),[mod("defense",1.2),mod("virtue",1.2)],"周圍友軍防禦及德提高"),
 "奇襲":A(.4,enemy(),[dmg(1.8,{bypassGuard:true})],"草地/岩地近戰重擊，無視守護",{condition:{tile:["forest","grass","rock"]}}),
 "直江狀":debuff(enemy(3),[status("taunted"),mod("attack",.8),...hitSelf(mod("strategy",1.25))],"引誘單一敵人並降攻，自己增策"),
 "安宅船":P([add("waterWalk",1)],"允許穿越水域"),
 "木天蓼":debuff(enemy(3),[status("confused",{chance:.75})],"機率混亂單一敵人"),
 "竹束":P([mod("damageTaken",.75,{against:{type:"ranged",mode:"physical"}})],"降低鐵砲物攻傷害"),
 "天下大盜":support(near(2),[mod("speed",1.2),add("accuracy",.1),add("evasion",.1)],"附近友軍速度、命中與迴避加強"),
 "陣太鼓":{trigger:"pending",desc:"提高五輪奧義發動機會；奧義系統尚未實作",source},
 "鬼半藏":support(self,[status("hidden"),add("move",2)],"伏兵狀態下提高自身移動力",{priority:55}),
 "蜻蜓切":A(.36,enemy(),[dmg(1.36,{onHit:hitSelf(mod("attack",1.2))})],"擊中敵人後自身增攻"),
 "威嚇射擊":debuff(area(4),[status("confused",{chance:.6})],"範圍混亂"),
 "與一之弓":A(.36,enemy(3),[dmg(1.45,{bypassGuard:true})],"遠距單體射擊，無視守護"),
 "拔刀術":A(.36,enemy(),[dmg(1.38,{bypassGuard:true})],"無視守護的物攻"),
 "軍神":A(.36,enemy(),[dmg(1.6,{bypassGuard:true})],"強力單體物攻，無視守護"),
 "夢見鳥":support(all("ally"),[mod("strategy",1.22),mod("statusTaken",.8),add("enemySkillChance",-.12)],"主將限定，整隊增策並抑制敵方技能成功",{condition:captain}),
 "火攻":A(.35,area(3),[magic(1.3)],"範圍術攻"),
 "表裏比興":debuff(area(3),[mod("defense",.82),status("guardVulnerable")],"削弱一群敵人防禦，遭護衛時承受更大傷害"),
 "百發百中":A(.35,enemy(4),[dmg(1.38,{sure:true,bypassGuard:true})],"遠距必中且無視護衛"),
 "幻術":debuff(area(3),[status("confused",{chance:.65})],"機率使複數敵軍混亂"),
 "空蟬之術":guard(.55,.78,"機率掩護遭遠距物攻的友軍",{minDistance:2}),
 "地黃八幡":A(.36,enemy(),[dmg(1.37,{onHit:hitSelf(mod("attack",1.16),mod("speed",1.16))})],"命中後自身增攻加速"),
 "潑沙":A(.35,enemy(),[dmg(1.1,{onHit:[add("accuracy",-.22)]})],"物理攻擊；降低受擊者命中"),
 "月影":A(.35,enemy(),[dmg(1.38,{sameElementMultiplier:1.35})],"對同五輪屬性的敵人額外增傷"),
 "貓叫聲":debuff(enemy(3),[status("charmed",{chance:.7})],"機率籠絡敵方單體"),
 "大膽無畏":P([mod("defense",1.15),add("reactionChance",.13)],"增防，防備反應更容易發動"),
 "先驅":P([add("move",1),add("accuracy",.1)],"提高移動力與命中率"),
 "豬武士":A(.37,enemy(),[dmg(1.35,{onHit:hitSelf(mod("attack",1.10,{stack:4,duration:99}))})],"每次命中增加自身攻擊，設計上限四層"),
 "大無雙":support(near(2),[mod("attack",1.15),mod("defense",1.15),mod("speed",1.15),...hitSelf(add("critChance",.13))],"近旁友軍複數能力增加，自身提高暴擊率",{source:early}),
 "姊川之結束":support(all("ally"),[mod("defense",1.2),mod("virtue",1.2),...hitSelf(mod("attack",1.22))],"全隊增防增德，自身增攻",{source:early}),
 "加護":support(ally(),[mod("defense",1.2),mod("virtue",1.2)],"單體友軍增防增德",{source:early}),
 "兩兵衛的采配":debuff(area(3),[mod("strategy",.78),status("confused",{chance:.5})],"複數敵軍降策並可能混亂",{source:early}),
 "足止":debuff(enemy(3),[mod("speed",.7),mod("move",.55)],"敵方單體速度與移動力下降",{source:early}),
};
