// Recovered 2012-2013 rules; numbers with no direct historical evidence are
// explicit prototype parameters, never claimed as Koei's original formulas.
export const SIEGE_RULES={days:3,perDay:3,participants:10,minutes:40,moveMinutes:1,battleMinutes:1,respawnMinutes:2,ambushLimit:20,ambushCooldown:3,
 attackRice:0,defenseRiceFactor:1/3,pvpPoints:{win:30,loss:10,draw:15},gateFightPoints:10,gateCapturePoints:30,ambushPoints:5,
 trapDamage:{cavalry:90,ranged:180},infantryDelay:1,settlement:{npPerPoint:1,gemsPerPoint:.25,winGems:50,minWinPoints:30,eventMinPoints:300,eventTopGems:{1:300,2:200,3:100}}};
export const SIEGE_SOURCES={
 launch:"https://www.gamer.ne.jp/news/201209280044/",taiwan:"https://n.yam.com/Article/20130604532645",official:"https://www.gamecity.ne.jp/nobunyaga/news/body_0489.htm",
 manual:"https://xm-game.yeyou.com/news/08082013/105044534_all.shtml",attack:"https://xm-game.yeyou.com/news/08082013/105044534_3.shtml",defend:"https://xm-game.yeyou.com/news/08082013/105044534_4.shtml",
 duration:"https://gamebiz.jp/news/112231",player:"https://www.ptt.cc/bbs/nobunyaga/M.1350734870.A.351.html",later:"https://gamebiz.jp/news/242066"};
// Original geometry not recovered: designed grid with original tile semantics.
// All rows must have width=9; each 'G' shares one giant-gate g2 instance.
const tiles=["####D####","####H####","#.......#","##r#R#s##","t.......t","#g##GG#j#","#.......#","#A##B##C#"];
export const SIEGE_MAPS=[
 {id:"azuchi",name:"安土城",historical:true,geometry:"prototype",tiles,
 gates:{
  g1:{name:"一之門",ids:["3005","3046","3040","4025"],hp:[2600,1800,1800,1800],specialty:6,other:3},
  g2:{name:"二之巨大門",ids:["2001","4052","3059","3047"],hp:[3200,2000,2000,2000],specialty:8,other:4},
  g3:{name:"三之門",ids:["3099","3101","3100","3047"],hp:[2600,1800,1800,1800],specialty:6,other:3},
  main:{name:"本丸門",ids:["1003","2050","3067","3028","3015"],hp:[12000,8000,8000,8000,8000],specialty:14,other:10,source:"2012玩家觀察：陣容姓名及兵力；九鬼/蒲生卡別用現庫早期同名"} }},
 {id:"odawara",name:"小田原城",historical:true,geometry:"prototype",tiles:["####D####","####H####","#.......#","#r##R##s#","t.......t","#g#GG##j#","#.......#","#A##B##C#"],
 gates:{
  g1:{name:"一之門",ids:["3049","4071","4072"],hp:[2600,1800,1800],specialty:6,other:3},
  g2:{name:"二之巨大門",ids:["2007","3049","4072","4071"],hp:[3200,2000,2000,2000],specialty:8,other:4},
  g3:{name:"三之門",ids:["3048","4072","4071"],hp:[2600,1800,1800],specialty:6,other:3},
  main:{name:"本丸門",ids:["1017","3049","4071","4072"],hp:[12000,8000,8000,8000],specialty:14,other:10,source:"歷史家臣編成候選；全數估計"} }}
];
