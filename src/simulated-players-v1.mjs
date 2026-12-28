/** Local research population. No fake stats: every mutation uses campaignStep. */
import {createHash} from "node:crypto";
import {isDeepStrictEqual} from "node:util";
import {createCampaign,campaignStep,sortieRice} from "./campaign-v1.mjs";
import {cardById,effectiveStats,skillLevel,unlocked,sumTraining,trainingQuote,trainingFacilityCap,canAffordOrbs,transferQuote} from "./progression-v1.mjs";
import {availableBanditStars,promotionReady} from "./bandit-v1.mjs";
import {modeRice,modeScenario} from "./mode-battle-v1.mjs";
import {upgradeQuote,villageStats,craftCost} from "./village-v1.mjs";
import {ELEMENTS,ATTRIBUTE,STARTER_CHOICES} from "../data/campaign-v1.mjs";
import {TRAIN_FACILITY} from "../data/village-v1.mjs";
import {SKILL_CLASS} from "../data/historical-progression-v2.mjs";
import {FC2_SKILLS} from "../data/fc2-profile-v1.mjs";
import {ULTIMATES} from "../data/ultimates-v1.mjs";

const profile=(weights,formation,lane,role,ultimate,mode,rarity=7)=>({weights,formation,lane,role,ultimate,mode,rarity});
export const PLAYER_POLICIES={
 balanced:profile([1,1,1,1,1],"adaptive","center","support",["醫心方","侍魂"],"mixed"),
 assault:profile([2.1,.9,1.3,.45,.7],"offense","north","attack",["侍魂","辛若舞"],"war"),
 guardian:profile([.85,2.1,.65,1.15,.8],"protect","south","defense",["陷阱","醫心方"],"bandit"),
 healer:profile([.7,1.1,.65,2.1,.8],"defense","center","heal",["醫心方","陷阱"],"bandit"),
 tactics:profile([.6,.8,1.15,.8,2.2],"raid","south","support",["風林火山","設下伏兵"],"mixed"),
 mobile:profile([1.25,.7,2.25,.45,.7],"charge","north","attack",["辛若舞","侍魂"],"war"),
 collector:profile([1,.95,.85,.85,1.35],"wings","center","support",["風林火山","侍魂"],"mixed",34)
};
const roles={attack:"attack",defense:"defense",heal:"heal",support:"support"};
const rarity={普:0,珍:1,稀:2,極:3,寶:1};
const hashInt=(...args)=>createHash("sha256").update(JSON.stringify(args)).digest().readUInt32LE();
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function skillValue(s,u,n,p){
 const d=FC2_SKILLS[n],cls=SKILL_CLASS[n],level=skillLevel(u,n);
 if(!d||!level)return 0;
 let bonus=cls?.role===roles[p.role]?13:4;
 if(d.trigger==="passive"||d.trigger==="beforeHit")bonus+=6;
 if(cls?.captain)bonus+=3;
 return 8+bonus+level*5;
}
function activeSkills(s,u,p,captain){
 return unlocked(u).filter(n=>FC2_SKILLS[n]&&FC2_SKILLS[n].trigger!=="pending")
  .sort((a,b)=>(skillValue(s,u,b,p)+(captain&&SKILL_CLASS[b]?.captain?20:0))-(skillValue(s,u,a,p)+(captain&&SKILL_CLASS[a]?.captain?20:0))||a.localeCompare(b)).slice(0,3);
}
function unitScore(s,u,p,policySeed){
 const c=cardById(u.cardId),v=effectiveStats(u,s.rules);
 // This is a selection heuristic, never modifies battle stats.
 return 30+ELEMENTS.reduce((n,e,i)=>n+v[ATTRIBUTE[e]]*p.weights[i]/5,0)
   +activeSkills(s,u,p,false).reduce((n,k)=>n+skillValue(s,u,k,p)*.55,0)
   +p.rarity*rarity[c.rarity]+sumTraining(u)*.5+(s.army.ids.includes(u.uid)?5:0)
   +(hashInt(policySeed,c.id)%1500)/100;
}
export function chooseSimulatedArmy(s,p,policySeed){
 // Group by historical character name, then bounded knapsack (half-Cost units).
 // Distinct names, at most five cards, total Cost <=10, no fixed card ids.
 const groups=new Map();
 for(const u of s.owned){const c=cardById(u.cardId),entry={u,c,score:unitScore(s,u,p,policySeed)};
  if(!groups.has(c.name))groups.set(c.name,[]);groups.get(c.name).push(entry);}
 let dp=new Map([["0:0",{cost:0,count:0,score:0,units:[]}]]);
 for(const group of groups.values()){
  const options=new Map();for(const e of group){const cost=Math.round(e.c.cost*2);if(!options.has(cost)||options.get(cost).score<e.score)options.set(cost,e);}
  const next=new Map(dp);
  for(const v of dp.values())for(const [cost,e] of options){const c=v.cost+cost,n=v.count+1;if(c>20||n>5)continue;
   const k=c+":"+n,score=v.score+e.score;if(!next.has(k)||next.get(k).score<score)next.set(k,{cost:c,count:n,score,units:[...v.units,e]});}
  dp=next;
 }
 const ordered=[...dp.values()].filter(v=>v.count>=2).sort((a,b)=>b.score-a.score||b.count-a.count||b.cost-a.cost);
 const best=ordered[0]??[...dp.values()].sort((a,b)=>b.score-a.score)[0];
 const captainScore=e=>{const v=effectiveStats(e.u,s.rules);return v.defense*.65+v.virtue*.35+v.strategy*.4+e.score*.3+unlocked(e.u).filter(n=>SKILL_CLASS[n]?.captain).length*25;};
 const members=[...best.units].sort((a,b)=>captainScore(b)-captainScore(a)||a.u.uid.localeCompare(b.u.uid));
 return {ids:members.map(e=>e.u.uid),captain:members[0].u.uid,formation:p.formation};
}

function trainChoice(s,u,p){
 if(sumTraining(u)>=u.capacity)return null;
 const primary=cardById(u.cardId).element;
 const candidates=ELEMENTS.map((e,i)=>({e,score:p.weights[i]*3+(e===primary?3:0)-u.training[e]*.42}));
 for(const {e} of candidates.sort((a,b)=>b.score-a.score)){
  const max=Math.min(20,trainingFacilityCap(s,e),e===primary?20:u.training[primary]);
  for(let levels=Math.min(3,max-u.training[e],u.capacity-sumTraining(u));levels>0;levels--){
   if(canAffordOrbs(s,trainingQuote(s,u,e,levels).orbs))return {type:"train",uid:u.uid,element:e,levels};
  }
 }
 return null;
}
function buildChoice(s,p){
 if(s.village.building)return null;
 const trainFacilities=ELEMENTS.map((e,i)=>({id:TRAIN_FACILITY[e],weight:p.weights[i]})).sort((a,b)=>(s.village.levels[a.id]-s.village.levels[b.id])+.2*(b.weight-a.weight));
 const support=[{id:"rice",weight:2},{id:"granary",weight:.8},{id:"ultimateLab",weight:1},{id:"hotSpring",weight:.7}];
 const candidates=[...trainFacilities,...support].sort((a,b)=>(s.village.levels[a.id]-s.village.levels[b.id])+.2*(b.weight-a.weight));
 if(s.worldDay%3===1)candidates.unshift({id:"hall"});
 for(const {id} of candidates){try{const q=upgradeQuote(s,id);if(s.wallet.np>=q.np&&s.wallet.orbs[q.element]>=q.orbs)return {type:"upgradeVillage",id};}catch{}}
 return null;
}
const restQuote=s=>Math.ceil(s.army.ids.reduce((n,id)=>n+1000-s.owned.find(u=>u.uid===id).hp,0)/s.rules.restHpPerRice*villageStats(s).restFactor);
const affordableRest=(s,battleRice)=>s.wallet.rice>=restQuote(s)+battleRice;
function skillTransfer(s,p){
 if(s.wallet.np<s.rules.transferNP+100)return null;
 const reserves=s.owned.filter(u=>!s.army.ids.includes(u.uid)&&["普","珍"].includes(cardById(u.cardId).rarity));
 if(reserves.length<4)return null;
 const choices=[];
 for(const id of s.army.ids){const u=s.owned.find(x=>x.uid===id);
  for(const d of reserves)for(const skill of unlocked(d)){
   const mode=unlocked(u).includes(skill)?"strengthen":"transfer";
   try{const q=transferQuote(u,d,skill,mode,s);
    const gain=(mode==="strengthen"?18:skillValue(s,d,skill,p))*q.chance-(sumTraining(d)*.5);
    choices.push({gain,action:{type:"trainSkill",uid:id,donorUid:d.uid,skill,mode}});
   }catch{}
  }
 }
 return choices.sort((a,b)=>b.gain-a.gain)[0]?.action??null;
}
export function evolveSimulatedDay(store,player){
 const p=PLAYER_POLICIES[player.strategy];if(!p)throw Error("unknown simulated policy");
 return store.transaction(()=>{
  let current=store.simulatedPlayer(player.pool,player.slot);if(!current||current.id!==player.id||current.revision!==player.revision)throw Error("simulated revision conflict");
  const get=()=>current.state,act=a=>{const z=campaignStep(get(),a,{trace:false});current=store.applySimulated(current,a,z);return z;};
  const day=get().worldDay;
  if(get().sortie)act({type:"retreat"});
  if(get().harvestDay!==day)act({type:"harvest"});
  // Preserve owned cap with ordinary dismiss action only.
  if(get().owned.length>=get().rules.maxOwned-10){
   const d=get().owned.filter(u=>!get().army.ids.includes(u.uid)&&sumTraining(u)===0&&cardById(u.cardId).rarity==="普").sort((a,b)=>unitScore(get(),a,p,current.policySeed)-unitScore(get(),b,p,current.policySeed))[0];
   if(d)act({type:"dismiss",uid:d.uid});
  }
  const count=Math.min(10,Math.floor(get().wallet.gems/get().rules.gemDrawCost),get().rules.maxOwned-get().owned.length);
  if(count>0)act({type:"draw",count});
  const lineup=chooseSimulatedArmy(get(),p,current.policySeed);
  if(!same(lineup,get().army))act({type:"setArmy",...lineup});
  // Train multiple legal wheel increments for every member; no direct edits.
  for(let pass=0;pass<2;pass++)for(const id of get().army.ids){
   const u=get().owned.find(x=>x.uid===id),action=trainChoice(get(),u,p);if(action)act(action);
  }
  if(day%3===0){
   const units=get().army.ids.map(id=>get().owned.find(u=>u.uid===id));
   for(const u of units){const donor=get().owned.find(d=>d.cardId===u.cardId&&d.uid!==u.uid&&!get().army.ids.includes(d.uid)&&sumTraining(d)===0&&d.merit===0&&d.capacity===get().rules.initialCapacity);
    if(donor&&sumTraining(u)>=u.capacity-8&&u.capacity<get().rules.maxCapacity&&get().wallet.np>=get().rules.capacityNP+100){act({type:"expandCapacity",uid:u.uid,duplicateUid:donor.uid});break;}}
   const a=skillTransfer(get(),p);if(a)act(a);
   else{const donor=get().owned.find(u=>!get().army.ids.includes(u.uid)&&cardById(u.cardId).rarity==="普"&&unlocked(u).length===0);
    if(donor){const q=trainChoice(get(),donor,p);if(q)act(q);}}
  }
  for(const id of get().army.ids){
   const u=get().owned.find(x=>x.uid===id),skills=activeSkills(get(),u,p,id===get().army.captain);
   if(!same(skills,u.skills))act({type:"equip",uid:id,skills});
  }
  const build=buildChoice(get(),p);if(build)act(build);
  if(get().army.ids.length>=2)for(const name of p.ultimate){
   const d=ULTIMATES[name],caster=get().army.captain,linker=get().army.ids.find(id=>id!==caster);
   if(get().village.levels.ultimateLab<d.level)continue;
   if(!get().ultimateStock[name]&&get().wallet.orbs[d.element]>=craftCost(get(),d))act({type:"craftUltimate",name});
   if(get().ultimateStock[name]&&!get().ultimateLoadout.some(a=>a.name===name)&&get().ultimateLoadout.length<3)act({type:"equipUltimate",name,caster,linker});
  }
  const war=p.mode==="war"||(p.mode==="mixed"&&day%2===0);
  if(war){
   if(get().campaign.status!=="open")act({type:"newCampaign"});
   if(!get().campaign.faction)act({type:"join",faction:current.policySeed%2?"takeda":"uesugi"});
   if(get().army.ids.length>=2&&affordableRest(get(),sortieRice(get()))){
    if(restQuote(get()))act({type:"rest"});
    act({type:"startSortie",lane:p.lane});
    for(let i=0;i<2&&get().sortie;i++)act({type:"battle"});
    if(get().sortie)act({type:"retreat"});
   }
  }else{
   for(let i=0;i<2;i++){
    if(!affordableRest(get(),modeRice(get())))break;
    if(restQuote(get()))act({type:"rest"});
    if(promotionReady(get()))act({type:"banditEnemy"});
    else{const stars=availableBanditStars(get()),index=Math.min(stars.length-1,Math.floor(day/8));act({type:"banditFight",star:stars[index]});}
   }
  }
  act({type:get().campaign.faction&&get().campaign.status==="open"?"settleDay":"advanceWorldDay"});
  return current;
 });
}
export function runPopulation(store,{pool="research",players=100,days=10,seed=42,publishEvery=3,spread=false,onProgress=()=>{}}={}){
 if(typeof pool!=="string"||!/^[-A-Za-z0-9_]{1,16}$/.test(pool))throw Error("pool 必須為1–16位英數、底線或短橫");
 for(const [k,v,min,max] of [["players",players,1,1000],["days",days,0,365],["seed",seed,0,4294967295],["publishEvery",publishEvery,1,365]])if(!Number.isInteger(v)||v<min||v>max)throw Error("invalid "+k);
 const profiles=Object.keys(PLAYER_POLICIES),out=[];
 for(let slot=1;slot<=players;slot++){
  const policySeed=hashInt(seed,pool,slot,"policy"),initialSeed=hashInt(seed,pool,slot,"game"),strategy=profiles[(slot-1)%profiles.length],starter=STARTER_CHOICES[policySeed%STARTER_CHOICES.length];
  let player=store.simulatedPlayer(pool,slot);
  if(player){if(player.initialSeed!==initialSeed||player.policySeed!==policySeed||player.strategy!==strategy||player.starter!==starter)throw Error("既有 pool/slot 的 seed 或策略不同；使用不同 pool 名稱");}
  else player=store.createSimulated({pool,slot,strategy,initialSeed,starter,policySeed});
  const startRevision=player.revision,n=spread&&days?1+(slot-1)%days:days;
  if(!player.state.sortie)store.publish(player,player.revision);
  for(let i=0;i<n;i++){
   player=evolveSimulatedDay(store,player);
   if((player.state.worldDay-1)%publishEvery===0||i===n-1)store.publish(player,player.revision);
  }
  const stats=player.state.army.ids.map(id=>player.state.owned.find(u=>u.uid===id));
  const z={playerId:player.id,strategy,day:player.state.worldDay,actions:player.revision-startRevision,revision:player.revision,owned:player.state.owned.length,formation:player.state.army.formation,ids:stats.map(u=>u.cardId),training:stats.reduce((n,u)=>n+sumTraining(u),0),skills:stats.reduce((n,u)=>n+u.skills.length,0)};
  out.push(z);onProgress(z,slot,players);
 }
 return {pool,seed,players:out.length,advancedActions:out.reduce((n,p)=>n+p.actions,0),teams:out};
}


// Independent deterministic replay of every persisted action and published
// team, from a clean createCampaign using each bot's original seed.
export function verifyPopulation(store,pool){
 const slots=store.db.prepare("SELECT slot FROM simulated_players WHERE pool=? ORDER BY slot").all(pool);
 if(!slots.length)throw Error("模擬玩家池不存在");
 let actions=0,snapshots=0,battles=0;
 for(const {slot} of slots){
  const player=store.simulatedPlayer(pool,slot);
  const logs=store.db.prepare("SELECT * FROM simulated_actions WHERE player_id=? ORDER BY revision").all(player.id);
  const saved=store.db.prepare("SELECT revision,team_json FROM team_snapshots WHERE player_id=? ORDER BY revision").all(player.id),byRevision=new Map();
  for(const row of saved){if(!byRevision.has(row.revision))byRevision.set(row.revision,[]);byRevision.get(row.revision).push(JSON.parse(row.team_json));}
  let state=createCampaign({seed:player.initialSeed,starter:player.starter});const snapshotStart=snapshots;
  const check=(ok,where)=>{if(!ok)throw Error("population replay mismatch "+slot+" "+where);};
  const verifySnapshot=revision=>{
   const stored=byRevision.get(revision);if(!stored)return;
   const ids=state.army.ids.map(id=>state.owned.find(u=>u.uid===id).cardId),team=modeScenario(state,{ids,formation:state.army.formation,map:"plain",weather:"clear",fullHp:true}).teams[0];team.name=player.name;
   for(const expected of stored){check(isDeepStrictEqual(expected,team),"snapshot "+revision);snapshots++;}
  };
  verifySnapshot(0);
  for(const [i,row] of logs.entries()){
   check(row.revision===i+1&&row.day===state.worldDay,"revision/day "+row.revision);
   const z=campaignStep(state,JSON.parse(row.action_json),{trace:false}),outcome=z.battle?({0:"win",1:"loss"}[z.battle.result.winner]??"draw"):null;
   check(row.event===z.event&&row.battle_outcome===outcome,"event "+row.revision);
   if(z.battle)battles++;state=z.state;actions++;verifySnapshot(row.revision);
  }
  check(player.revision===logs.length&&isDeepStrictEqual(state,player.state),"final");
  check(snapshots-snapshotStart===saved.length,"snapshot count");
 }
 return {pool,players:slots.length,actions,snapshots,battles,verified:true};
}
