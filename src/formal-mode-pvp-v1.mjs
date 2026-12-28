/** Server-only opponent selection. Existing local mode reducers and economy
 * remain authoritative. Caller-supplied teams never enter this module. */
import {LANES} from "../data/campaign-v1.mjs";
import {LEAGUE_RULES,LEAGUE_THEMES} from "../data/league-v1.mjs";
import {buildOpponent} from "./opponents-v1.mjs";
import {leagueOpponent,themePass} from "./league-v1.mjs";
import {duelConfig} from "./duel-v1.mjs";
import {modeScenario} from "./mode-battle-v1.mjs";
import {cardById} from "./progression-v1.mjs";
import {snapshotPower} from "./snapshot-team-v1.mjs";

const bump=x=>(Math.imul(1664525,x)+1013904223)>>>0;
const choose=(pool,power,seed)=>{
 const rank=pool.map(x=>({x,distance:Math.abs(snapshotPower(x.team)-power)})).sort((a,b)=>a.distance-b.distance||a.x.id.localeCompare(b.x.id));
 return rank.length?rank[seed%Math.min(5,rank.length)].x:null;
};
const pickUnique=(pool,used,power,seed)=>{
 const x=choose(pool.filter(x=>!used.has(x.playerId)),power,seed);
 if(x)used.add(x.playerId);return x;
};
function warScope(s){const t=s.sortie;return t?`${s.campaign.number}:${s.campaign.day}:${t.lane}`:null;}
const leagueScope=s=>String(s.modes.league.event);
function eligibleForLeague(s,snapshot){
 const theme=LEAGUE_THEMES.find(t=>t.id===s.modes.league.theme),units=snapshot.team.units;
 return themePass(theme,units.map(u=>cardById(u.cardId)),cardById(units.find(u=>u.captain).cardId));
}
function planWar(s,pool){
 const t=s.sortie,lane=LANES.find(l=>l.id===t.lane),used=new Set(),slots=Array(s.rules.maxStreak).fill(null);
 if(!pool.some(x=>x.team.units.length>=2))return slots;
 let n=t.seed,rng=s.rngState;
 // Same seed/tier progression as a successful chain, without consuming RNG.
 for(let i=t.wins;i<slots.length;i++){
  const future={...s,sortie:{...t,wins:i,seed:n}};
  slots[i]=pickUnique(pool.filter(x=>x.team.units.length>=2),used,snapshotPower(buildOpponent(future,lane)),n);
  rng=bump(rng);n=rng;
 }
 return slots;
}
function planLeague(s,pool){
 const l=s.modes.league,used=new Set(),eligible=pool.filter(x=>eligibleForLeague(s,x)),sim={...s,sortie:null};
 if(!eligible.length)return Array(LEAGUE_RULES.participants-1).fill(null);
 return Array.from({length:LEAGUE_RULES.participants-1},(_,i)=>{
  const q=leagueOpponent(l,i+1),foe=modeScenario(sim,{...q,fullHp:true}).teams[1];
  return pickUnique(eligible,used,snapshotPower(foe),(l.eventSeed^Math.imul(i+1,0x27d4eb2d))>>>0);
 });
}
function nationalOpponent(s,pool){
 if(!pool.length)return null;
 const q=duelConfig(s),foe=modeScenario(s,{...q,fullHp:true}).teams[1];
 return choose(pool,snapshotPower(foe),s.modes.rngState);
}
const lock=(store,player,mode,s,pool)=>{
 const scope=mode==="war"?warScope(s):leagueScope(s);
 const current=store.roster(player.id,mode,scope);
 if(current)return {mode,scope,slots:current,create:false};
 return {mode,scope,slots:mode==="war"?planWar(s,pool):planLeague(s,pool),create:true};
};
const formalKind=type=>({battle:"war",chain:"war",leagueFight:"league",duelNational:"national",duelNamed:"named"}[type]);

export function formalPreview(store,player){
 const s=player.state,pool=store.published(player);
 const war=s.sortie?lock(store,player,"war",s,pool):null;
 const league=s.modes.league.status==="active"?lock(store,player,"league",s,pool):null;
 return {war:war?{slots:war.slots,next:war.slots[s.sortie.wins]??null,locked:!war.create}:null,
  league:league?{slots:league.slots,next:league.slots[s.modes.league.today.played%(LEAGUE_RULES.participants-1)]??null,locked:!league.create}:null,
  national:!s.sortie&&s.modes.league.status!=="active"?nationalOpponent(s,pool):null,publishedCount:pool.length};
}

export async function formalModeAction({store,player,data,compute}){
 const s=player.state,a=data.action;
 const fail=message=>{throw Object.assign(new Error(message),{status:400});};
 if(!a||typeof a.type!=="string"||typeof (data.trace??false)!=="boolean")fail("行動無效");
 if(a.snapshotId!==undefined&&a.type!=="duelNamed")fail("只有指名對戰可自行指定快照");
 const type=a.type,kind=type.startsWith("siege")?"siege":formalKind(type),formal={},locks=[];
 let pool;
 const available=()=>pool??=(store.published(player));
 if(type==="siegeStart"){
  const own=modeScenario(s,{ids:s.army.ids.map(id=>s.owned.find(u=>u.uid===id).cardId),fullHp:true}).teams[0],strength=snapshotPower(own);
  const sorted=available().filter(x=>x.team.units.length>=2).sort((a,b)=>Math.abs(snapshotPower(a.team)-strength)-Math.abs(snapshotPower(b.team)-strength)||a.id.localeCompare(b.id));
  const bracket=sorted.slice(0,35),offset=bracket.length?((s.modes.rngState^(s.modes.siege?.event??0)^(s.modes.siege?.played??0))>>>0)%bracket.length:0;
  formal.siege=[...bracket.slice(offset),...bracket.slice(0,offset)].slice(0,19);
 }
 if(kind==="siege"&&type!=="siegeStart"&&s.modes.siege?.match?.bots.some(b=>b.snapshot))formal.siege=true;
 if(kind==="war"&&s.sortie){const l=lock(store,player,"war",s,available());formal.war=l.slots;if(l.create)locks.push(l);}
 if(kind==="league"&&!s.sortie&&s.modes.league.status==="active"){const l=lock(store,player,"league",s,available());formal.league=l.slots;if(l.create)locks.push(l);}
 if(kind==="national"&&!s.sortie&&s.modes.league.status!=="active")formal.national=nationalOpponent(s,available());
 if(kind==="named"&&a.snapshotId!==undefined){
  if(typeof a.snapshotId!=="string")fail("請指定已發布的快照");
  formal.named=store.opponent(player,a.snapshotId);
 }
 const targeted=Object.values(formal).some(x=>Array.isArray(x)?x.some(Boolean):!!x);
 const z=await compute(targeted?"campaign-formal-action":"campaign-action",{state:s,action:a,trace:data.trace??false,...(targeted?{formal}:{})});
 // Start a new lock at entry, after normal reducer eligibility is verified.
 // Old in-progress saves acquire their missing lock on their next legal battle.
 if(type==="startSortie")locks.push({mode:"war",scope:warScope(z.state),slots:planWar(z.state,available())});
 if(type==="leagueJoin")locks.push({mode:"league",scope:leagueScope(z.state),slots:planLeague(z.state,available())});
 const records=z.formalBattles??[];delete z.formalBattles;
 return store.transaction(()=>{
  // CAS, roster locks and ALL chain battle reports commit atomically.
  const revision=store.update(player,data.revision,z.state);
  for(const l of locks)store.saveRoster(player.id,l.mode,l.scope,l.slots);
  if(!z.state.sortie&&s.sortie)store.clearRoster(player.id,"war");
  if(z.state.modes.league.status!=="active"&&s.modes.league.status==="active")store.clearRoster(player.id,"league");
  const reports=records.map(b=>{
   const snapshot=store.snapshotPublic(b.summary.opponentSnapshot.id);
   const saved=store.record(player,snapshot,b.scenario,b.result,{mode:kind,summary:b.summary});
   return {id:saved.id,mode:kind,defenderSnapshotId:saved.defenderSnapshotId,summary:b.summary};
  });
  if(!data.trace&&z.battle){delete z.battle.result.events;delete z.battle.result.initial;delete z.battle.result.board;}
  return {...z,revision,...(reports.length?{snapshotReports:reports}:{})};
 });
}
