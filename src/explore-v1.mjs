import {EXPLORE_TERRITORIES,EXPLORE_LOCATIONS,EXPLORE_GEO_CLUES,EXPLORATION_SECOND_TEAM,EXPLORE_RULES,EXPLORE_SOURCES} from "../data/explore-v1.mjs";
import {BANDIT_TIERS,DAIMYO,INTIMACY} from "../data/bandit-v1.mjs";
import {ELEMENTS} from "../data/campaign-v1.mjs";
import {modeBattle,modeScenario,modeRice} from "./mode-battle-v1.mjs";
import {ensure,numeric} from "./skill-schema-v3.mjs";

const locs=new Map(EXPLORE_LOCATIONS.map(x=>[x.id,x])),domains=new Map(EXPLORE_TERRITORIES.map(x=>[x.id,x]));
const rules=EXPLORE_RULES,phases=["idle","searching","found","bonus","reward","complete"];
const int=(n,min,max,label)=>numeric(n,min,max,label,true);
const geo=EXPLORE_GEO_CLUES.map((c,i)=>({id:"geo-"+i,...c}));
const allClues=[
 ...["東","中央","西"].map(region=>({id:"region-"+region,label:"方位："+region,candidates:EXPLORE_LOCATIONS.filter(x=>x.region===region).map(x=>x.id)})),
 ...[...new Set(EXPLORE_LOCATIONS.map(x=>x.lineage))].map(lineage=>({id:"lineage-"+lineage,label:"大名出自："+lineage,candidates:EXPLORE_LOCATIONS.filter(x=>x.lineage===lineage).map(x=>x.id)})),
 ...geo,
 ...EXPLORE_TERRITORIES.map(x=>({id:"lord-"+x.id,label:"巫女提供追加提示：靠近"+x.castle,candidates:EXPLORE_LOCATIONS.filter(p=>p.daimyo===x.id).map(p=>p.id)})),
 ...EXPLORE_LOCATIONS.map(x=>({id:"landmark-"+x.id,label:"最後的提示："+x.name,candidates:[x.id]}))
];
const cluesById=new Map(allClues.map(c=>[c.id,c]));
export const EXPLORE_CATALOG={rules,sources:EXPLORE_SOURCES,territories:EXPLORE_TERRITORIES,locations:EXPLORE_LOCATIONS,clues:geo,secondTeam:EXPLORATION_SECOND_TEAM,
 notes:"2012官方規則、2013地點/線索與星級報酬；線索概率、額外戰概率、未收錄敵方技能及第一戰敵隊為試玩估計。"};
export function freshExplore(){return {version:1,rngState:null,day:0,phase:"idle",target:null,clues:[],searched:[],winsSinceClue:0,firstAttempts:0,secondAttempts:0,bonusWon:false,claimedMain:null,claimedBonus:null,finished:0,last:null};}
function random(s){
 const x=s.modes.explore;if(x.rngState===null)x.rngState=(s.seed^0xe31b54c7)>>>0;
 x.rngState=(Math.imul(1664525,x.rngState)+1013904223)>>>0;
 return x.rngState/4294967296;
}
const choose=(s,list)=>list[Math.min(list.length-1,Math.floor(random(s)*list.length))];
const blocked=s=>!!s.sortie||!!(s.campaign.faction&&s.campaign.status==="open")||s.modes.league?.status==="active";
export const exploreFriendly=s=>Object.values(s.modes.bandit.territories).some(t=>t.intimacy>=rules.friendlyRank);
export function exploreCanAccept(s){
 const e=s.modes.explore;
 if(blocked(s))return {ok:false,reason:"合戰／貓場所進行中，不能接受名將探索"};
 if(!exploreFriendly(s))return {ok:false,reason:"至少與一大名達到友好（討伐賊兵及敵軍提升親密度）"};
 if(e.phase==="reward"||e.phase==="bonus")return {ok:false,reason:"先完成上一個追加任務或領取報酬"};
 if(e.day>=s.worldDay)return {ok:false,reason:"每日僅能接受一次，請等待下一日"};
 return {ok:true,reason:""};
}
export function validateExplore(e){
 ensure(e&&typeof e==="object"&&!Array.isArray(e)&&e.version===1&&phases.includes(e.phase),"名將探索存檔無效");
 if(e.rngState!==null)int(e.rngState,0,4294967295,"探索 seed");
 int(e.day,0,1e6,"探索日");int(e.finished,0,1e9,"探索完成數");int(e.winsSinceClue,0,rules.pityWins-1,"連勝線索計數");
 for(const k of ["firstAttempts","secondAttempts"])int(e[k],0,1e9,k);
 ensure(typeof e.bonusWon==="boolean"&&(!e.bonusWon||e.secondAttempts>0),"追加任務紀錄無效");
 ensure(Array.isArray(e.clues)&&e.clues.length<=5&&new Set(e.clues).size===e.clues.length,"探索線索無效");
 ensure(Array.isArray(e.searched)&&e.searched.length<=80&&new Set(e.searched).size===e.searched.length&&e.searched.every(x=>locs.has(x)),"探索地點紀錄無效");
 if(e.phase==="idle"){ensure(e.day===0&&e.target===null&&e.clues.length===0&&e.searched.length===0&&e.firstAttempts===0&&e.secondAttempts===0&&!e.bonusWon&&e.claimedMain===null&&e.claimedBonus===null,"未承接任務狀態無效");}
 else{
  ensure(e.day>0&&locs.has(e.target)&&e.clues.every(id=>cluesById.get(id)?.candidates.includes(e.target)),"探索目標／線索不符");
  if(["found","bonus","reward","complete"].includes(e.phase))ensure(e.clues.length>0&&e.searched.includes(e.target),"沒有發現目標");
  if(["bonus","reward","complete"].includes(e.phase))ensure(e.firstAttempts>0,"尚未擊破首戰");
  if(["searching","found","bonus"].includes(e.phase))ensure(e.claimedMain===null&&e.claimedBonus===null,"過早領取獎勵");
  if(e.phase==="searching")ensure(e.firstAttempts===0&&e.secondAttempts===0,"過早出征");
 }
 ensure(e.claimedMain===null||rules.baseReward.some(r=>r.id===e.claimedMain),"主獎勵無效");
 ensure(e.claimedBonus===null||(e.bonusWon&&rules.bonusReward.some(r=>r.id===e.claimedBonus)),"追加獎勵無效");
 if(e.phase==="complete")ensure(e.claimedMain!==null&&(!e.bonusWon||e.claimedBonus!==null),"尚未領完獎");
 if(e.phase==="reward")ensure(!(e.claimedMain!==null&&(!e.bonusWon||e.claimedBonus!==null)),"獎勵已領完");
 ensure(e.last===null||(e.last&&["win","draw","loss"].includes(e.last.outcome)&&[4,7].includes(e.last.star)&&typeof e.last.title==="string"),"探索戰報無效");
 return e;
}
function nextClue(s){
 const e=s.modes.explore,t=locs.get(e.target);
 const first="region-"+t.region,eligible=geo.filter(c=>c.candidates.includes(t.id)),sameRegion=eligible.filter(c=>c.label.startsWith(t.region)),second=sameRegion.length?sameRegion:eligible,third="lineage-"+t.lineage,fourth="lord-"+t.daimyo,fifth="landmark-"+t.id;
 if(e.clues.length===0)return first;
 if(e.clues.length===1)return choose(s,second).id;
 if(e.clues.length===2)return third;
 if(e.clues.length===3)return fourth;
 if(e.clues.length===4)return fifth;
 return null;
}
export function exploreClues(e){return e.clues.map(id=>cluesById.get(id)?.label).filter(Boolean);}
export function exploreCandidates(e){
 return EXPLORE_LOCATIONS.filter(p=>e.clues.every(id=>cluesById.get(id).candidates.includes(p.id))&&!e.searched.includes(p.id));
}
// Called only after ordinary bandit victory. No state mutation if the current
// quest is absent, stale, already found, or the player is elsewhere busy.
// All clue rolls are independent of modeBattle and the bandit RNG.
export function onBanditWin(s,battle){
 const e=s.modes?.explore;
 if(!e||e.phase!=="searching"||e.day!==s.worldDay||blocked(s)||e.clues.length>=5||battle?.summary?.outcome!=="win")return "";
 e.winsSinceClue++;
 if(random(s)>=rules.clueChance&&e.winsSinceClue<rules.pityWins)return "";
 e.winsSinceClue=0;const next=nextClue(s);if(!next)return "";
 e.clues.push(next);
 // If a blind visit happened earlier, the game's icon now becomes available.
 if(e.searched.includes(e.target))e.searched=e.searched.filter(x=>x!==e.target);
 return "名將探索新提示："+cluesById.get(next).label;
}
const mapFor=p=>/山|溫泉|鄉|瀑|峠|嶺|谷|岳/.test(p.name)?"mountain":/川|湖|池|灣|灘|河|海|港|島/.test(p.name)?"river":"plain";
function battleConfig(s,star){
 const e=s.modes.explore,p=locs.get(e.target),map=mapFor(p),index=EXPLORE_LOCATIONS.indexOf(p);
 if(star===4){
  const d=BANDIT_TIERS[3],g=d.groups[index%d.groups.length];
  return {...g,name:"躲貓貓隊 ☆4",map,weather:"clear",hp:d.hp,specialty:d.specialty,other:d.other,skillSlots:d.skillSlots,riceCost:modeRice(s),rewards:{},consumeUltimates:true};
 }
 const squad=EXPLORATION_SECOND_TEAM;
 const enemyStats=Object.fromEntries(squad.members.map(m=>[m.id,{hp:1200,job:m.job,...Object.fromEntries(["attack","defense","speed","virtue","strategy"].map((name,i)=>[name,m.stats[i]])),skills:m.skills,skillLevels:m.skillLevels}]));
 return {ids:squad.members.map(m=>m.id),captain:squad.members[0].id,formation:squad.formation,map,weather:"clear",hp:1200,specialty:20,other:15,skillSlots:3,name:"明智喵秀隊 ☆7",enemyStats,
 enemyUltimates:[{name:"陷阱",casterId:"b2001",linkerId:"b4061"}],riceCost:modeRice(s),rewards:{},consumeUltimates:true};
}
function active(s){ensure(!blocked(s),"合戰／貓場所進行中，請結束後繼續探索");ensure(s.modes.explore.day===s.worldDay,"本日搜尋已逾期，請重新承接");}
function here(s,e){ensure(s.modes.bandit.location===locs.get(e.target).daimyo,"請前往已找到的目標大名家");}
export function exploreScenario(s){
 const e=s.modes.explore;ensure(["found","bonus"].includes(e.phase),"未發現可出征的敵軍");active(s);here(s,e);return modeScenario(s,battleConfig(s,e.phase==="found"?4:7));
}
export function exploreStep(s,a,{trace=true}={}){
 const e=validateExplore(s.modes.explore);ensure(!s.sortie,"合戰出征中，請先撤退");
 switch(a.type){
 case "exploreAccept":{
  const q=exploreCanAccept(s);ensure(q.ok,q.reason);
  const target=choose(s,EXPLORE_LOCATIONS),rngState=e.rngState,finished=e.finished;
  Object.assign(e,freshExplore(),{rngState,finished,day:s.worldDay,phase:"searching",target:target.id});
  return {event:"接受巫女名將探索的委託，擊退賊兵尋找線索"};
 }
 case "exploreTravel":{
  active(s);ensure(["searching","found","bonus"].includes(e.phase),"尚無探索任務");
  ensure(domains.has(a.daimyo),"未知大名領地");s.modes.bandit.location=a.daimyo;
  return {event:"移動至"+domains.get(a.daimyo).name+"・"+domains.get(a.daimyo).castle};
 }
 case "exploreSearch":{
  active(s);ensure(e.phase==="searching","目前不可搜尋");
  const p=locs.get(a.place);ensure(p?.daimyo===s.modes.bandit.location,"請先前往指定地點的大名領地");
  if(!e.searched.includes(p.id))e.searched.push(p.id);
  if(p.id===e.target&&e.clues.length){e.phase="found";return {event:"發現躲貓貓隊！可出征 ☆4"};}
  if(!e.clues.length)return {event:"尚未找到可信線索。請先討伐賊兵再搜尋"};
  return {event:p.name+" 沒有發現躲貓貓隊，請依線索再找"};
 }
 case "exploreBattle":{
  active(s);ensure(["found","bonus"].includes(e.phase),"尚未找到躲貓貓隊");here(s,e);
  const star=e.phase==="found"?4:7,battle=modeBattle(s,battleConfig(s,star),{trace});
  if(star===4)e.firstAttempts++;else e.secondAttempts++;
  if(battle.summary.outcome==="win"){
   if(star===4)e.phase=random(s)<rules.bonusChance?"bonus":"reward";
   else{e.phase="reward";e.bonusWon=true;}
  }
  e.last={outcome:battle.summary.outcome,star,title:battle.summary.title};
  battle.summary={...battle.summary,mode:"explore",star};
  return {event:battle.summary.title+"・躲貓貓隊 ☆"+star+(e.phase==="bonus"&&star===4?"｜追加邀請 ☆7，可選擇挑戰或領取首獎":e.phase==="reward"?"｜可領取報酬":battle.summary.outcome!=="win"?"｜可再挑戰":""),
   battle};
 }
 case "exploreDecline":{
  ensure(e.phase==="bonus","沒有可放棄的追加挑戰");e.phase="reward";return {event:"不參加追加挑戰，可領取首戰報酬"};
 }
 case "exploreClaim":{
  ensure(e.phase==="reward","尚未完成領獎條件");
  ensure(["main","bonus"].includes(a.kind),"未知探索報酬");
  const extra=a.kind==="bonus";ensure(extra?e.bonusWon&&e.claimedBonus===null:e.claimedMain===null,"未取得或已領取");
  const reward=(extra?rules.bonusReward:rules.baseReward).find(x=>x.id===a.reward);ensure(reward,"未知探索報酬");
  for(const k of ["np","gems"])if(reward[k])s.wallet[k]+=reward[k];
  if(reward.orbs)for(const el of ELEMENTS)s.wallet.orbs[el]+=reward.orbs;
  if(extra)e.claimedBonus=reward.id;else e.claimedMain=reward.id;
  if(e.claimedMain!==null&&(!e.bonusWon||e.claimedBonus!==null)){e.phase="complete";e.day=Math.max(e.day,s.worldDay);e.finished++;}
  return {event:"名將探索："+reward.label+(e.phase==="complete"?"｜委託完成":"")};
 }
 default:throw new Error("未知名將探索行動");
 }
}
