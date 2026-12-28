import {FC2_PROFILE} from "../data/fc2-profile-v1.mjs";
import {FC2_MOVE_COST,FC2_FORMATION_CHANCE} from "../data/fc2-battle-v1.mjs";
import {SKILL_CLASS} from "../data/historical-progression-v2.mjs";
import {skillAtLevel,SKILL_GROWTH_PROFILE,LEGACY_SKILL_GROWTH_PROFILE} from "./skill-growth-v1.mjs";
import {PLAYER_PROFILE} from "../data/player-balance-v1.mjs";
import {playerInitiative} from "./numeric-model-v3.mjs";
import {TYPES} from "../data/cards.mjs";
import {clone} from "./skill-schema-v3.mjs";
export const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const cellKey=(x,y)=>x+","+y;
export const living=u=>u.hp>0;
export const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
export const stable=(a,b)=>a<b?-1:a>b?1:0;
export function seededRandom(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
const baseStats=new Set(["attack","defense","speed","virtue","strategy","move"]);
const lowGood=new Set(["damageTaken","statusTaken","enemySkillChance"]);
const factorOf=m=>(m.factor??1)**(m.layers??1);
const addOf=m=>(m.add??0)*(m.layers??1);
export const beneficial=m=>lowGood.has(m.stat)?(m.factor!==undefined?m.factor<1:m.add<0):(m.factor!==undefined?m.factor>1:m.add>0);
export function createCombatState(s,seed,trace){
 const r=s.rules,b=s.board,player=s.balanceProfile===PLAYER_PROFILE,fc2=s.skillEffectProfile===FC2_PROFILE,random=seededRandom(seed),tiles=new Map(b.tiles.map(t=>[cellKey(t.x,t.y),t.kind]));
 const units=s.teams.flatMap((t,side)=>t.units.map(u=>({...u,side,hp:u.initialHp??u.maxHp,modifiers:[],statuses:{},damage:0,healing:0,actions:0,moves:0,intercepts:0,misses:0,skillActivations:0,skillCounts:{},statusApplied:0,cleanses:0})));
 const events=trace?[]:undefined;
 const state={s,r,b,player,fc2,units,events,random,round:0,turns:0};
 const snap=()=>units.map(({id,cardId,side,name,type,element,captain,x,y,hp,maxHp,modifiers,statuses})=>({id,cardId,side,name,type,element,captain,x,y,hp,maxHp,buffs:clone(modifiers),statuses:clone(statuses)}));
 const emit=(kind,a,extra={})=>{if(trace)events.push({index:events.length,round:state.round,kind,actor:a?.id??null,...clone(extra),state:snap()});};
 const tile=p=>tiles.get(cellKey(p.x,p.y))??(fc2&&b.terrain==="mountain"?"mountainGround":"plain");
 const captain=side=>units.find(u=>u.side===side&&u.captain);
 const ended=()=>!living(captain(0))||!living(captain(1));
 const byId=id=>units.find(u=>u.id===id);
 const hasStatus=(u,n)=>!!u.statuses?.[n];
 const effectiveSide=u=>hasStatus(u,"charmed")?1-u.side:u.side;
 const pools=(u,team,{actual=false}={})=>team==="self"?[u].filter(living):units.filter(t=>living(t)&&(team==="ally"?t.side===(actual?u.side:effectiveSide(u)):t.side!==(actual?u.side:effectiveSide(u))));
 function condition(u,c={},context={}){
  if(c.captain!==undefined&&u.captain!==c.captain)return false;
  if(c.hpBelow!==undefined&&u.hp/u.maxHp>=c.hpBelow)return false;
  if(c.status&&!hasStatus(u,c.status))return false;
  if(c.statusFromActor&&u.statuses[c.status]?.source!==context.actor?.id)return false;
  if(c.anyStatus&&!c.anyStatus.some(n=>hasStatus(u,n)))return false;
  if(c.terrain&&b.terrain!==c.terrain)return false;
  if(c.tile&&!c.tile.includes(tile(context.position??u)))return false;
  if(c.jobs&&!c.jobs.includes(u.job))return false;
  if(c.anyPositive&&!u.modifiers?.some(m=>beneficial(m)&&c.anyPositive.includes(m.stat)))return false;
  if(c.positive!==undefined&&!!u.modifiers?.some(beneficial)!==c.positive)return false;
  if(c.type&&u.type!==c.type)return false;
  if(c.element&&u.element!==c.element)return false;
  if(c.mode&&context.mode!==c.mode)return false;
  return true;
 }
 const skills=(u,trigger)=>u.skills.map(name=>skillAtLevel(name,{name,...s.skillDefinitions[name]},u.skillLevels?.[name],{modern:[SKILL_GROWTH_PROFILE,LEGACY_SKILL_GROWTH_PROFILE].includes(s.skillGrowthProfile),audited:s.skillGrowthProfile===SKILL_GROWTH_PROFILE,fc2})).filter(k=>!trigger||k.trigger===trigger);
 function stat(u,name,context={}){
  let v=baseStats.has(name)?u[name]:["healing","receivedHealing","critDamage","statusTaken","damageTaken"].includes(name)?1:0;
  const pass=skills(u).filter(k=>k.modifiers&&condition(u,k.condition,context)).flatMap(k=>k.modifiers.filter(m=>m.stat===name&&condition(u,m.when,context)&&(!m.against||(context.opponent&&condition(context.opponent,m.against,context)))).map(m=>({...m,skill:k.name})));
  const temporary=u.modifiers.filter(m=>m.stat===name&&(!m.against||(context.opponent&&condition(context.opponent,m.against,context))));
  // Equal-stat passives: attack bonus adds, other overlapping passive factors use strongest per direction.
  // Timed effects: strongest raise and strongest reduction, not repeated multiplication.
  function combine(ms,stackAttack=false){
   const fs=ms.filter(m=>m.factor!==undefined).map(factorOf),as=ms.filter(m=>m.add!==undefined).map(addOf);
   return {factor:stackAttack?(1+fs.reduce((sum,f)=>sum+f-1,0)):Math.max(1,...fs)*Math.min(1,...fs),add:Math.max(0,...as)+Math.min(0,...as)};
  }
  let passUsed=pass;
  if(player&&name==="attack"){const groups=new Map();for(const m of pass){const key=m.skill+":"+beneficial(m)+":"+(m.factor!==undefined?"factor":"add");const old=groups.get(key);if(!old||Math.abs(factorOf(m)-1)+Math.abs(addOf(m))>Math.abs(factorOf(old)-1)+Math.abs(addOf(old)))groups.set(key,m);}passUsed=[...groups.values()];}
  const p=combine(passUsed,name==="attack"),q=combine(temporary);
  v=(v*Math.max(.05,p.factor)*q.factor)+p.add+q.add;
  if(name==="attack")v*=s.teams[u.side].attackMultiplier??1;
  if(name==="defense")v*=s.teams[u.side].defenseMultiplier??1;
  if(fc2&&["speed","virtue","strategy"].includes(name))v*=s.teams[u.side][name+"Multiplier"]??1;
  if(name==="accuracy"&&hasStatus(u,"confused"))v-=r.confusionAccuracyPenalty;
  if(name==="move"&&hasStatus(u,"confused"))v=0;
  return v;
 }
 function chance(u,k,{reaction=false}={}){
  if(k.chance===0||k.chance===1)return k.chance;
  const base=player&&reaction?k.reaction?.chanceByHp?.find(([threshold])=>u.hp/u.maxHp<threshold)?.[1]??k.chance:k.chance;
  const suppression=Math.min(0,...units.filter(t=>living(t)&&t.side!==effectiveSide(u)).map(t=>stat(t,"enemySkillChance")));
  let p=base+(stat(u,"strategy")-65)*r.strategyChanceFactor+stat(u,"skillChance")+(u.element==="空"?r.voidSkillChanceBonus:0)+(reaction?stat(u,"reactionChance")+(["beforeHit","afterHit"].includes(k.trigger)?stat(u,"guardReactionChance"):0):0)+(k.effects?.some(x=>x.type==="heal")&&u.element==="水"&&u.cost>=2?r.waterHealChanceBonus:0)+suppression;
  if(fc2){const d=SKILL_CLASS[k.name];if(d&&u.role)p*=d.role===u.role?FC2_FORMATION_CHANCE.primary:d.role===u.secondaryRole?FC2_FORMATION_CHANCE.secondary:FC2_FORMATION_CHANCE.mismatch;if(d?.element===u.element)p*=1.05;}
  return cap(p,0,1);
 }
 function use(u,k,targets=[]){u.skillActivations++;u.skillCounts[k.name]=(u.skillCounts[k.name]??0)+1;emit("skill",u,{skill:k.name,targets:targets.map(t=>t.id)});}
 function modifierUseful(u,m,k,a){if(!condition(u,m.when))return false;const own=u.modifiers.find(x=>x.skill===k.name&&x.source===a.id&&x.stat===m.stat&&beneficial(x)===beneficial(m));if(m.stack&&(!own||own.layers<m.stack))return true;
  const relevant=u.modifiers.filter(x=>x.stat===m.stat&&beneficial(x)===beneficial(m)&&JSON.stringify(x.against??null)===JSON.stringify(m.against??null));
  const f=factorOf(m),ad=addOf(m);return !relevant.some(x=>x.expires>state.round+1&&(m.factor!==undefined?Math.abs(factorOf(x)-1)>=Math.abs(f-1):Math.abs(addOf(x))>=Math.abs(ad)));
 }
 function addModifier(u,m,a,k){
  if(!condition(u,m.when))return false;
  const key=x=>x.skill===k.name&&x.source===a.id&&x.stat===m.stat&&beneficial(x)===beneficial(m)&&JSON.stringify(x.against??null)===JSON.stringify(m.against??null);
  const old=u.modifiers.find(key),layers=m.stack?Math.min(m.stack,(old?.layers??0)+1):1;
  const row={stat:m.stat,factor:m.factor,add:m.add,against:m.against,source:a.id,skill:k.name,layers,expires:state.round+(m.duration??r.buffTurns)};
  if(old)u.modifiers.splice(u.modifiers.indexOf(old),1,row);else u.modifiers.push(row);
  emit(beneficial(row)?"buff":"debuff",a,{target:u.id,skill:k.name,fields:[m.stat],factor:m.factor,add:m.add,layers,expires:row.expires});return true;
 }
 function applyStatus(u,e,a,k){
  if(!living(u))return false;
  if(e.chance===0)return false;
  if(e.status==="hidden"&&e.chance!==undefined&&e.chance!==1&&random()>=e.chance)return false;
  if(e.status!=="hidden"&&e.chance!==1&&random()>=cap((e.chance??1)*stat(u,"statusTaken")+(stat(a,"strategy")-stat(u,"strategy"))*r.strategyChanceFactor+(player?stat(a,"statusChance"):0),0,1)){emit("resist",u,{skill:k.name,status:e.status,source:a.id});return false;}
  u.statuses[e.status]={source:a.id,expires:state.round+(e.duration??r.buffTurns)};
  a.statusApplied++;emit("status",a,{target:u.id,skill:k.name,status:e.status,expires:u.statuses[e.status].expires});return true;
 }
 function dispelUseful(u,e){return (e.statuses??[]).some(n=>hasStatus(u,n))||u.modifiers.some(m=>e.positive&&beneficial(m)||e.negative&&!beneficial(m));}
 function dispel(u,e,a,k){
  let remaining=e.limit??99;const removed=[];
  for(const n of e.statuses??[])if(remaining>0&&hasStatus(u,n)){delete u.statuses[n];remaining--;removed.push(n);}
  // A limit of one removes one stat category (all sources), not one arbitrary source row.
  const order=e.statOrder??[],priority=m=>order.includes(m.stat)?order.indexOf(m.stat):order.length;
  for(const m of [...u.modifiers].sort((x,y)=>priority(x)-priority(y)))if(remaining>0&&u.modifiers.includes(m)&&((e.positive&&beneficial(m))||(e.negative&&!beneficial(m)))){
   u.modifiers=u.modifiers.filter(x=>!(x.stat===m.stat&&beneficial(x)===beneficial(m)));removed.push(m.stat);remaining--;
  }
  if(removed.length){a.cleanses+=removed.length;emit("dispel",a,{target:u.id,skill:k.name,removed});}return removed.length;
 }
 function reveal(u,reason){if(hasStatus(u,"hidden")){delete u.statuses.hidden;emit("dispel",u,{target:u.id,removed:["hidden"],reason});}}
 function expire(){for(const u of units){for(const n of Object.keys(u.statuses))if(u.statuses[n].expires<=state.round){delete u.statuses[n];emit("expire",u,{status:n});}const old=u.modifiers;u.modifiers=old.filter(m=>m.expires>state.round);if(old.length!==u.modifiers.length)emit("expire",u,{fields:[...new Set(old.filter(m=>m.expires<=state.round).map(m=>m.stat))]});if(u.statuses.taunted&&!living(byId(u.statuses.taunted.source)??{hp:0}))delete u.statuses.taunted;}}
 function moveBudget(u){const base=stat(u,"move");if(fc2)return base<=0?0:cap(Math.floor(base+(u.element==="風"?r.windMoveBonus:0)+(u.type==="cavalry"?Math.floor(Math.max(0,stat(u,"speed")-1)/100):0)),1,10);return base<=0?0:cap(Math.floor(base-(u.type==="cavalry"&&b.terrain==="mountain"?r.mountainCavalryMovePenalty:0)+(u.element==="風"?r.windMoveBonus:0)),1,10);}
 function moveCost(u,p){const k=tile(p);if(k==="blocked")return Infinity;if(["water","pond","shallow"].includes(k)&&stat(u,"waterWalk")>0)return 1;return (u.type==="cavalry"?FC2_MOVE_COST.cavalry:FC2_MOVE_COST.other)[k]??1;}
 function trimPath(u,path,budget){if(!fc2)return path.slice(0,budget);let used=0;return path.filter(p=>{used+=moveCost(u,p);return used<=budget;});}
 function directCaptain(u){return u.role==="attack"&&["raid","wings"].includes(s.teams[u.side].formation);}

 function reachable(u,limit=moveBudget(u)){
  if(fc2){
   const occupied=new Set(units.filter(x=>living(x)&&x.id!==u.id).map(x=>cellKey(x.x,x.y))),queue=[{x:u.x,y:u.y,path:[],cost:0}],best=new Map([[cellKey(u.x,u.y),0]]),out=[];
   while(queue.length){queue.sort((a,b)=>a.cost-b.cost);const p=queue.shift();if(p.cost!==best.get(cellKey(p.x,p.y)))continue;out.push(p);for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){const x=p.x+dx,y=p.y+dy,key=cellKey(x,y);if(x<0||y<0||x>=b.width||y>=b.height||occupied.has(key))continue;const cost=p.cost+moveCost(u,{x,y});if(cost>limit||cost>=(best.get(key)??Infinity))continue;best.set(key,cost);queue.push({x,y,cost,path:[...p.path,{x,y}]});}}
   return out;
  }
  const occupied=new Set(units.filter(x=>living(x)&&x.id!==u.id).map(x=>cellKey(x.x,x.y))),queue=[{x:u.x,y:u.y,path:[]}],seen=new Set([cellKey(u.x,u.y)]),water=stat(u,"waterWalk")>0;
  for(let i=0;i<queue.length;i++){const p=queue[i];if(p.path.length>=limit)continue;for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
   const x=p.x+dx,y=p.y+dy,key=cellKey(x,y),kind=tiles.get(key);if(x<0||y<0||x>=b.width||y>=b.height||seen.has(key)||occupied.has(key)||kind==="blocked"||(kind==="water"&&!water))continue;
   seen.add(key);queue.push({x,y,path:[...p.path,{x,y}]});
  }}return queue;
 }
 function move(u,p){if(!p.path.length)return;const from={x:u.x,y:u.y};u.x=p.x;u.y=p.y;u.moves+=p.path.length;emit("move",u,{from,path:p.path});}
 function terrain(u){if(u.type==="cavalry"&&b.terrain==="plain")return r.plainCavalry;if(u.type==="infantry"&&b.terrain==="mountain")return r.mountainInfantry;if(u.type==="ranged"){const safe=stat(u,"rainSafe");if(s.weather==="clear")return r.clearRanged;if(s.skillGrowthProfile===SKILL_GROWTH_PROFILE)return r.rainRanged+Math.min(1,Math.max(0,safe))*((player?r.rainSafeFactor:1)-r.rainRanged);return safe>0?(player?r.rainSafeFactor:1):r.rainRanged;}return 1;}
 function initiative(u){if(player)return playerInitiative(stat(u,"speed"),u.type,u.element,skills(u).reduce((sum,k)=>sum+(k.weight??r.defaultSkillWeight),0),u.side,r);return TYPES[u.type].initiative+stat(u,"speed")+({"風":25,"空":15,"水":0,"火":-10,"地":-20}[u.element]);}
 Object.assign(state,{snap,emit,tile,captain,ended,byId,hasStatus,effectiveSide,pools,condition,skills,stat,chance,use,modifierUseful,addModifier,applyStatus,dispelUseful,dispel,reveal,expire,moveBudget,moveCost,trimPath,directCaptain,reachable,move,terrain,initiative});return state;
}
