// Historical names, elements and basic effects; numeric coefficients/conditions
// are explicit prototypes, not a recovered official formula.
const ally=(radius)=>({team:"ally",mode:"area",anchor:"self",range:0,radius});
const enemy=(range,radius=0)=>({team:"enemy",mode:radius?"area":"single",range,radius});
export const ULTIMATES={
 "侍魂":{element:"火",cost:6,reward:20,level:1,selector:enemy(2),effects:[{type:"damage",mode:"physical",power:1.35}],desc:"單體強攻"},
 "陷阱":{element:"地",cost:6,reward:20,level:1,selector:enemy(3),effects:[{type:"status",status:"confused",chance:.8,duration:2}],desc:"混亂控制"},
 "辛若舞":{element:"風",cost:6,reward:21,level:1,selector:ally(2),effects:[{type:"modify",stat:"speed",factor:1.3,duration:3},{type:"modify",stat:"evasion",add:.1,duration:3}],desc:"速度與迴避強化（暫定）"},
 "醫心方":{element:"水",cost:6,reward:21,level:1,selector:ally(2),effects:[{type:"heal",power:1.6}],desc:"自己與附近友軍回復"},
 "設下伏兵":{element:"空",cost:6,reward:21,level:1,selector:ally(1),effects:[{type:"status",status:"hidden",chance:1,duration:2}],desc:"附近友軍隱藏"},
 "風林火山":{element:"空",cost:22,reward:33,level:2,selector:enemy(4,2),effects:[{type:"damage",mode:"magic",power:1.65}],desc:"範圍術攻"},
};
export const ULTIMATE_RULES={threshold:100,baseCharge:12,virtueCharge:.22,linkCharge:.12,linkRange:4,activationChance:1,drumBonus:12};
export const ULTIMATE_DRUM={trigger:"passive",desc:"加速五輪奧義蓄積（暫定）",source:"historical-ultimate-v1",weight:10,modifiers:[{type:"modify",stat:"ultimateCharge",add:1}]};
export const ULTIMATE_SOURCES={official:"https://gnn.gamer.com.tw/detail.php?sn=64983",once:"https://www.gamecity.ne.jp/nobunyaga/news/body_0093.htm",rewards:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=13402",craft:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=2097"};
