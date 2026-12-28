import {LEAGUE_RULES as R,LEAGUE_RANKS,LEAGUE_THEMES,LEAGUE_REWARDS,LEAGUE_SOURCES} from "../data/league-v1.mjs";
import {FC2_CARDS} from "../data/fc2-profile-v1.mjs";
import {ELEMENTS} from "../data/campaign-v1.mjs";
import {cardById,ownedById} from "./progression-v1.mjs";
import {ensure,numeric} from "./skill-schema-v3.mjs";
import {modeBattle,modeScenario,modeRice,modeRandom} from "./mode-battle-v1.mjs";
import {battlePoints} from "./battle-points-v1.mjs";
import {villageStats} from "./village-v1.mjs";
export const LEAGUE_CATALOG={version:1,rules:R,ranks:LEAGUE_RANKS,themes:LEAGUE_THEMES,rewards:LEAGUE_REWARDS,sources:LEAGUE_SOURCES};
const isRecord=x=>x&&typeof x==="object"&&!Array.isArray(x);
const byTheme=new Map(LEAGUE_THEMES.map(t=>[t.id,t]));
const freshScore=()=>({points:0,played:0,wins:0,draws:0,losses:0});
const rivals=()=>Array.from({length:R.participants-1},(_,i)=>({id:i+1,...freshScore()}));
const int=(n,min,max,label)=>numeric(n,min,max,label,true);
const currentTheme=l=>byTheme.get(l.theme);
export const leagueActive=s=>s.modes?.league?.status==="active";
export function freshLeague(){return {version:1,status:"idle",event:0,rank:0,day:0,theme:null,eventSeed:0,today:null,rivals:[],settlements:[],last:null,luckyCat:{used:false,remaining:0}};}
function validateScore(o,lucky=false){
 ensure(isRecord(o),"貓場所戰績無效");int(o.played,0,R.maxDailyBattles,"對戰場數");for(const k of ["wins","draws","losses"])int(o[k],0,o.played,"戰績");
 ensure(o.played===o.wins+o.draws+o.losses,"貓場所戰績不一致");
 // Base score plus at most 5×10 verified bonus, no time-limited real-time fever.
 int(o.points,0,(lucky?120:60)*o.wins+(lucky?10:5)*o.draws,"貓場所勝分");
}
export function validateLeague(l){
 ensure(isRecord(l)&&l.version===1&&["idle","active","completed"].includes(l.status),"貓場所存檔無效");int(l.event,0,1e6,"貓場所場次");int(l.rank,0,LEAGUE_RANKS.length-1,"番付");int(l.eventSeed,0,4294967295,"場所種子");
 ensure(Array.isArray(l.rivals)&&Array.isArray(l.settlements),"貓場所排行資料無效");
 ensure(isRecord(l.luckyCat)&&typeof l.luckyCat.used==="boolean","招財貓狀態無效");int(l.luckyCat.remaining,0,R.luckyCat.maxBattles,"招財貓剩餘場數");ensure(l.luckyCat.used||l.luckyCat.remaining===0,"招財貓狀態不一致");
 if(l.status==="idle"){ensure(l.event===0&&l.day===0&&l.theme===null&&l.today===null&&l.rivals.length===0&&l.settlements.length===0&&l.last===null&&l.rank===0&&!l.luckyCat.used,"未參賽的貓場所狀態無效");return l;}
 int(l.day,1,R.days,"場所日");ensure(l.event>=1&&currentTheme(l)&&l.theme===LEAGUE_THEMES[(l.event-1)%LEAGUE_THEMES.length].id,"貓場所主題無效");
 validateScore(l.today,true);ensure(l.rivals.length===R.participants-1,"貓場所必須有19名NPC");
 l.rivals.forEach((o,i)=>{ensure(o.id===i+1,"對手ID無效");validateScore(o);ensure(o.played===l.today.played,"NPC與我方對戰週期不一致");});
 const total=[l.today,...l.rivals];ensure(total.reduce((n,o)=>n+o.wins-o.losses,0)===0&&total.reduce((n,o)=>n+o.draws,0)%2===0,"貓場所勝負場次不平衡");
 ensure(l.settlements.length===(l.status==="completed"?R.days:l.day-1),"結算記錄無效");if(l.status==="completed")ensure(l.day===R.days,"尚未完成三日");
 for(let i=0;i<l.settlements.length;i++){
  const z=l.settlements[i];ensure(isRecord(z)&&z.day===i+1&&isRecord(z.reward),"結算資料無效");
  int(z.position,1,R.participants,"排名");int(z.rankBefore,0,LEAGUE_RANKS.length-1,"原番付");int(z.rankAfter,0,LEAGUE_RANKS.length-1,"新番付");int(z.played,0,R.maxDailyBattles,"對戰場數");int(z.points,0,120*z.played,"勝分");
  ensure(z.rankAfter===adjustRank(z.rankBefore,z.position),"晉降級條件無效");
  ensure(z.eligible===(z.played>=R.minBattles),"獎勵資格無效");
  if(i)ensure(z.rankBefore===l.settlements[i-1].rankAfter,"歷日番付不連續");
  const q=leagueReward(z.rankBefore,z.position,z.played,z.points,currentTheme(l));
  ensure(z.reward.np===q.np&&z.reward.gems===q.gems&&ELEMENTS.every(e=>z.reward.orbs?.[e]===q.orbs[e]),"貓場所結算獎勵無效");
 }
 if(l.settlements.length)ensure(l.rank===l.settlements.at(-1).rankAfter,"目前番付不一致");
 if(l.last!==null){ensure(isRecord(l.last)&&["win","draw","loss"].includes(l.last.outcome)&&typeof l.last.enemy==="string"&&l.last.enemy.length<=100,"場所戰報無效");int(l.last.seed,0,4294967295,"戰報 seed");int(l.last.addedPoints,0,120,"戰報得分");int(l.last.opponent,1,R.participants-1,"對手編號");}
 return l;
}
const totalCost=cards=>cards.reduce((n,c)=>n+c.cost,0);
export function themePass(theme,cards,captain){
 if(!theme||!cards.length||cards.length>5||!captain||cards.some(c=>!c)||!cards.some(c=>c.id===captain.id)||new Set(cards.map(c=>c.name)).size!==cards.length||totalCost(cards)>10)return false;
 switch(theme.kind){
  case "rarity":return cards.every(c=>theme.allowed.includes(c.rarity));
  case "elementCount":return new Set(cards.map(c=>c.element)).size===theme.exact;
  case "troop":return cards.every(c=>theme.allowed.includes(c.type));
  case "captainCost":return captain.cost===theme.value;
  case "maxCardCost":return cards.every(c=>c.cost<=theme.value);
  case "notElement":return cards.every(c=>c.element!==theme.value);
  case "notTroop":return cards.every(c=>c.type!==theme.value);
  case "maxTeamCost":return totalCost(cards)<=theme.value;
  case "maxElements":return new Set(cards.map(c=>c.element)).size<=theme.value;
  default:return false;
 }
}
export function leagueEligible(s,theme=currentTheme(s.modes.league)){
 const u=s.army.ids.map(id=>ownedById(s,id)),cs=u.map(x=>cardById(x.cardId)),captain=cardById(ownedById(s,s.army.captain).cardId);
 return themePass(theme,cs,captain);
}
export const upcomingTheme=l=>LEAGUE_THEMES[l.event%LEAGUE_THEMES.length];
export const leagueRice=s=>Math.max(0,Math.ceil(modeRice(s)*R.riceFactor));
// Pure local seeded generator for NPC rosters and standings; never consumes
// the battle RNG on preview. No synthetic NPC card is added to player inventory.
function stream(seed){let x=seed>>>0;return ()=>((x=(Math.imul(1664525,x)+1013904223)>>>0)/4294967296);}
const seedFor=(l,n,salt=0)=>((l.eventSeed^Math.imul(l.day,0x9e3779b9)^Math.imul(l.rank+1,0x85ebca6b)^Math.imul(n+1,0x27d4eb2d)^salt)>>>0);
const bias=(c)=>c.attack+c.defense+c.speed+c.virtue+c.strategy;
function choose(rng,pool,rank){
 const byStrength=[...pool].sort((a,b)=>bias(a)-bias(b)||a.id.localeCompare(b.id));
 // At low ranks favor lower half, at high ranks allow stronger cards.
 const start=Math.floor(byStrength.length*rank/(LEAGUE_RANKS.length-1)*.3);
 const end=Math.max(start+1,Math.ceil(byStrength.length*(.68+.32*rank/(LEAGUE_RANKS.length-1))));
 return byStrength[start+Math.floor(rng()*(end-start))];
}
export function leagueOpponent(l,index){
 ensure(l.status!=="idle","尚未加入貓場所");int(index,1,R.participants-1,"對手編號");
 const t=currentTheme(l),rng=stream(seedFor(l,index)),rank=l.rank,cards=[];
 const pool=FC2_CARDS.filter(c=>{
  if(t.kind==="rarity")return t.allowed.includes(c.rarity);
  if(t.kind==="troop")return t.allowed.includes(c.type);
  if(t.kind==="notElement")return c.element!==t.value;
  if(t.kind==="notTroop")return c.type!==t.value;
  if(t.kind==="maxCardCost")return c.cost<=t.value;
  return true;
 });
 const wanted=t.kind==="elementCount"&&t.exact===5?5:rank===0&&index%3===0?3:rank<4&&index%2===0?4:5;
 const maxCost=t.kind==="maxTeamCost"?t.value:10,perCap=Math.min(2,maxCost/wanted);
 let es=[...ELEMENTS];if(t.kind==="elementCount"&&t.exact===1)es=[ELEMENTS[Math.floor(rng()*5)]];
 if(t.kind==="maxElements"){const a=Math.floor(rng()*5);es=[ELEMENTS[a],ELEMENTS[(a+1+Math.floor(rng()*4))%5]];}
 for(let i=0;i<wanted;i++){
  let avail=pool.filter(c=>c.cost<=perCap&&es.includes(c.element)&&!cards.some(x=>x.name===c.name));
  if(t.kind==="captainCost"&&i===0)avail=avail.filter(c=>c.cost===t.value);
  if(t.kind==="elementCount"&&t.exact===5)avail=avail.filter(c=>c.element===ELEMENTS[i]);
  ensure(avail.length>0,"此主題無合法NPC名單");
  cards.push(choose(rng,avail,rank));
 }
 ensure(themePass(t,cards,cards[0]),"NPC 主題資格無效");
 const spec=Math.min(20,Math.max(0,rank+Math.floor(index/5)-1)),other=Math.floor(spec*.55),map=["plain","river","mountain"][index%3],formation=["defense","offense","raid","protect","charge"][index%5];
 return {id:index,name:"NPC 力士"+String(index).padStart(2,"0"),ids:cards.map(c=>c.id),formation,map,weather:index%4===0?"rain":"clear",hp:1000,specialty:spec,other,skillSlots:3};
}
export const nextLeagueOpponent=l=>leagueOpponent(l,l.today.played%(R.participants-1)+1);
export function leagueConfig(s,enemySnapshot=null){
 const l=s.modes.league;ensure(leagueActive(s),"尚未加入貓場所");ensure(leagueEligible(s),"目前軍團不符合貓場所主題限制");
 return {...nextLeagueOpponent(l),...(enemySnapshot?{enemySnapshot,name:enemySnapshot.name}:{}),riceCost:leagueRice(s),useUltimates:true,consumeUltimates:false,persistHp:false,fullHp:true,merit:false,rewards:{},countRewards:false};
}
export const previewLeague=(s,snapshot=null)=>modeScenario(s,leagueConfig(s,snapshot));
export function leagueStandings(l,slots=null){
 if(!l.today)return [];
 // NPC ID ascending is deterministic tie-break; player last on exact ties
 // so an inactive entrant cannot promote merely from 0 points.
 return [{id:0,name:"我方",...l.today},...l.rivals.map(o=>({name:slots?.[o.id-1]?.name??"NPC 力士"+String(o.id).padStart(2,"0"),...o}))].sort((a,b)=>b.points-a.points||b.wins-a.wins||(a.id||R.participants)-(b.id||R.participants)).map((v,i)=>({...v,position:i+1}));
}
const adjustRank=(rank,position)=>Math.min(LEAGUE_RANKS.length-1,Math.max(0,rank+(position<=R.promoteTop?1:position>R.participants-R.demoteBottom?-1:0)));
export function leagueReward(rank,position,played,points,theme){
 const raw=LEAGUE_REWARDS[rank][position-1],eligible=played>=R.minBattles,orbs=Object.fromEntries(ELEMENTS.map(e=>[e,0]));
 const limitedCards=theme.prize?raw.limitedCards:0,extraTicket=rank>=6&&points>=1500?1:0;
 if(!eligible)return {eligible:false,np:0,gems:0,orbs,raw,limitedCards:0,extraTicket:0};
 for(const e of ELEMENTS)orbs[e]=Math.floor((raw.orbs[e]??raw.orbs["全種"]??0)*R.rewardScale);
 const gems=Object.entries(raw.tickets).reduce((n,[k,v])=>n+v*R.ticketGems[k],0)+extraTicket*R.ticketGems["吉"]+limitedCards*R.limitedCardGems;
 return {eligible:true,np:Math.floor(raw.np*R.rewardScale),gems,orbs,raw,limitedCards,extraTicket};
}
function addScore(o,outcome,bonus=0,multiplier=1){
 o.played++;o[{win:"wins",draw:"draws",loss:"losses"}[outcome]]++;
 o.points+=(R.points[outcome]+(outcome==="win"?bonus:0))*multiplier;
}
const opposite=outcome=>outcome==="win"?"loss":outcome==="loss"?"win":"draw";
// Approximate the other 9 matches in each simulated 20-player round. Each NPC
// fights once and all paired results balance; stronger NPCs are modestly favored.
// A single real engine match involves the player. NPC-vs-NPC scores are clearly
// modeled, not fabricated simulations presented as exact battle reports.
function settleRivals(l,opponent,outcome,opponentBonus){
 const rng=stream(seedFor(l,l.today.played,0x06b31c2f)),enemy=l.rivals[opponent-1];addScore(enemy,opposite(outcome),opponentBonus);
 const remaining=l.rivals.filter(r=>r.id!==opponent);
 for(let i=remaining.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[remaining[i],remaining[j]]=[remaining[j],remaining[i]];}
 for(let i=0;i<remaining.length;i+=2){
  const [a,b]=[remaining[i],remaining[i+1]],r=rng();
  const strength=(a.id-b.id)/80;
  if(r<.14){addScore(a,"draw");addScore(b,"draw");}
  else if(r<.57+strength){addScore(a,"win",5+Math.floor(rng()*8));addScore(b,"loss");}
  else {addScore(a,"loss");addScore(b,"win",5+Math.floor(rng()*8));}
 }
}
export function leagueStep(s,action,{trace=true,formal=null}={}){
 ensure(!s.sortie,"合戰出征中，請先撤退或結束出征");
 const l=s.modes.league;validateLeague(l);
 let event,battle;
 switch(action.type){
  case "leagueJoin":{
   ensure(!leagueActive(s),"已參加本次貓場所");
   const t=upcomingTheme(l);ensure(leagueEligible(s,t),"軍團不符合本次貓場所主題："+t.title);
   l.status="active";l.event++;l.day=1;l.theme=t.id;l.eventSeed=Math.floor(modeRandom(s)*4294967296);l.today=freshScore();l.rivals=rivals();l.settlements=[];l.last=null;l.luckyCat={used:false,remaining:0};
   event="報名第 "+l.event+" 回貓場所・"+t.title;break;
  }
  case "leagueFight":{
   ensure(leagueActive(s),"尚未加入貓場所");ensure(l.today.played<R.maxDailyBattles,"本日場所對戰已達安全上限，可結算");
   const q=leagueConfig(s,formal?.league?.[l.today.played%(R.participants-1)]??null);ensure(s.wallet.rice>=q.riceCost,"糧食不足");
   const lucky=R.luckyCat,c=l.luckyCat;let triggered=false;
   if(!c.used&&s.wallet.rice<villageStats(s).riceCap*lucky.threshold&&modeRandom(s)<lucky.chance){c.used=true;c.remaining=lucky.minBattles+Math.floor(modeRandom(s)*(lucky.maxBattles-lucky.minBattles+1));triggered=true;}
   const multiplier=c.remaining>0?lucky.multiplier:1;if(c.remaining>0)c.remaining--;
   battle=modeBattle(s,q,{trace:true});
   const z=battle.summary,our=battlePoints(battle.result,0),enemy=battlePoints(battle.result,1),score=(R.points[z.outcome]+(z.outcome==="win"?our.points:0))*multiplier;
   // Original per-match NP is the battle result bonus itself, not a generic
   // experience reward; daily prizes are separate. No five-wheel rewards per match.
   z.rewards.np=our.points;s.wallet.np+=our.points;
   addScore(l.today,z.outcome,our.points,multiplier);settleRivals(l,q.id,z.outcome,enemy.points);
   l.last={...z,opponent:q.id,addedPoints:score,bonus:our,multiplier,luckyTriggered:triggered};event=(triggered?"招財貓出現！ ":"")+z.title+"・"+q.name+" ｜ 勝分 +"+score+"、戰果NP +"+our.points;
   if(!trace){const {events,initial,board,...compact}=battle.result;battle.result=compact;}
   break;
  }
  case "leagueSettleDay":{
   ensure(leagueActive(s),"無進行中的貓場所");const position=leagueStandings(l).find(v=>v.id===0).position,rankBefore=l.rank,rankAfter=adjustRank(rankBefore,position),reward=leagueReward(rankBefore,position,l.today.played,l.today.points,currentTheme(l));
   s.wallet.np+=reward.np;s.wallet.gems+=reward.gems;for(const e of ELEMENTS)s.wallet.orbs[e]+=reward.orbs[e];
   l.settlements.push({day:l.day,rankBefore,rankAfter,position,played:l.today.played,points:l.today.points,eligible:reward.eligible,reward});l.rank=rankAfter;
   event="第 "+l.day+" 日結算・第 "+position+" 名｜"+LEAGUE_RANKS[rankBefore]+" → "+LEAGUE_RANKS[rankAfter]+(reward.eligible?"｜NP +"+reward.np+"、寶石 +"+reward.gems:"｜未滿5戰，無每日獎勵");
   if(l.day===R.days){l.status="completed";event+="｜本次貓場所結束";}
   else {l.day++;l.today=freshScore();l.rivals=rivals();l.last=null;l.luckyCat={used:false,remaining:0};}
   break;
  }
  default:throw new Error("未知貓場所行動 "+action.type);
 }
 validateLeague(l);return {event,...(battle?{battle}:{})};
}
