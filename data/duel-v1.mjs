import {LANES} from "./campaign-v1.mjs";
import {NPC_STYLES} from "./opponents-v1.mjs";
// NPC last-national-battle snapshots. These are fixed, legal synthetic lineups;
// no claim is made that these are online user accounts or historic opponents.
const grades=[{specialty:2,other:1,skillSlots:2},{specialty:8,other:5,skillSlots:3},{specialty:16,other:12,skillSlots:3}];
export const DUEL_OPPONENTS=LANES.flatMap((lane,l)=>lane.opponents.flatMap((groups,tier)=>groups.map((ids,i)=>{
 const style=NPC_STYLES[lane.id][tier][i],n=tier*6+l*2+i;
 return {id:lane.id+"-"+tier+"-"+i,name:"NPC・"+style.label,friend:tier===0&&i===0,titleLevel:3+tier*3+i,
 baseFame:n*20,ids,formation:style.formation,map:lane.map,weather:lane.weather,hp:1000,...grades[tier],enemyUltimates:tier===2?[{name:"醫心方",casterId:"b"+ids[0],linkerId:"b"+ids[1]}]:[],hint:style.hint};
})));
export const DUEL_RULES={riceCost:50,friendNP:0,nonfriendNPPerTitle:10,fameWin:10,fameDraw:0,fameLoss:-5,initialFame:0,meritNational:true,meritNamed:false};
export const DUEL_SOURCES={
 official:"https://www.gamecity.ne.jp/nobunyaga/niconico/nobunyaga.html",
 namedRelease:"https://www.gamecity.ne.jp/nobunyaga/news/body_0296.htm",
 manual2013:"https://xm-game.yeyou.com/ziliao/yxts_all.shtml",
 gateJp:"https://web.archive.org/web/20171116192616id_/http://nobunyaganoyabo.wiki.fc2.com/wiki/%E9%87%8C%E9%96%80",
 gateZh:"https://web.archive.org/web/20180415031603id_/http://nobunyagafb.wiki.fc2.com/wiki/%E9%87%8C%E9%96%80",
 earlyPlayer:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=1835",
 patchHistory:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=52336"
};
