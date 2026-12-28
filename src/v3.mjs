import {FC2_FORMATIONS} from "../data/fc2-battle-v1.mjs";
import {FC2_SKILLS,FC2_PROFILE,FC2_CARDS} from "../data/fc2-profile-v1.mjs";
import {REVIEWED_SKILLS,SKILL_EFFECT_PROFILE,CARDS_REVIEWED} from "../data/skill-audit-v1.mjs";
import {initUltimates,tryUltimate} from "./ultimates-v1.mjs";
import {makeScenario as makeScenarioV2} from "./v2.mjs";
import {CARDS_V3,MAPS_V3,RULES_V3} from "../data/catalog-v3.mjs";
import {PLAYER_PROFILE,PROTOTYPE_PROFILE,PLAYER_RULES,SKILLS_PLAYER} from "../data/player-balance-v1.mjs";
import {SKILLS_V3} from "../data/skills-v3.mjs";
import {clone,ensure,numeric,validateV3} from "./skill-schema-v3.mjs";
import {createCombatState,distance,living,stable} from "./combat-state-v3.mjs";
import {NORMAL_ATTACK,planAction,executePlan} from "./skill-effects-v3.mjs";
export const ENGINE_VERSION_V3="0.3.1";
export function makeScenarioV3(options={}){
 const s=makeScenarioV2({...options,loadouts:{},map:options.map==="river"?"plain":options.map});
 const profile=options.balanceProfile??PLAYER_PROFILE;ensure([PLAYER_PROFILE,PROTOTYPE_PROFILE].includes(profile),"未知 balanceProfile");
 s.version=3;s.rules={...s.rules,...RULES_V3,...(profile===PLAYER_PROFILE?PLAYER_RULES:{})};s.skillDefinitions=clone(profile===PLAYER_PROFILE?SKILLS_PLAYER:SKILLS_V3);if(profile===PLAYER_PROFILE)s.balanceProfile=profile;
 if(options.skillEffectProfile!==undefined){ensure([SKILL_EFFECT_PROFILE,FC2_PROFILE].includes(options.skillEffectProfile),"技能效果方案無效");s.skillEffectProfile=options.skillEffectProfile;s.skillDefinitions=clone(s.skillEffectProfile===FC2_PROFILE?FC2_SKILLS:REVIEWED_SKILLS);}
 if(options.skillGrowthProfile!==undefined)s.skillGrowthProfile=options.skillGrowthProfile;
 if(options.map==="river")s.board=clone(MAPS_V3.river);
 if(s.skillEffectProfile===FC2_PROFILE){
  const b=s.board;
  // Prototype maps (not reconstructed maps); original terrain categories.
  b.tiles=b.tiles.map(t=>({...t,kind:t.kind==="water"?(t.y===2||t.y===4?"shallow":"pond"):t.kind==="forest"?"mountainGround":t.kind}));
  for(const tile of [{x:3,y:3,kind:"wasteland"},{x:5,y:3,kind:"wasteland"},{x:3,y:4,kind:"horseFence"},{x:5,y:2,kind:"horseFence"}])if(!b.tiles.some(t=>t.x===tile.x&&t.y===tile.y))b.tiles.push(tile);
  if(b.terrain==="mountain")for(const tile of [{x:3,y:1,kind:"mountainGround"},{x:5,y:5,kind:"mountainGround"}])if(!b.tiles.some(t=>t.x===tile.x&&t.y===tile.y))b.tiles.push(tile);
  s.teams.forEach((t,side)=>{const f=FC2_FORMATIONS[t.formation];if(!f)return;Object.assign(t,{attackMultiplier:f.attack,defenseMultiplier:f.defense,speedMultiplier:f.speed,virtueMultiplier:f.virtue,strategyMultiplier:f.strategy});t.units.forEach((u,i)=>{const p=f.slots[i];u.x=side?b.width-1-p.x:p.x;u.y=p.y;u.role=p.primary;if(p.secondary)u.secondaryRole=p.secondary;});});
 }
 for(const t of s.teams)for(const u of t.units){
  const c=(s.skillEffectProfile===FC2_PROFILE?FC2_CARDS:s.skillEffectProfile===SKILL_EFFECT_PROFILE?CARDS_REVIEWED:CARDS_V3).find(c=>c.id===u.cardId);
  const selected=u.id.startsWith("a")?(options.loadouts?.[u.cardId]??c.skills):c.skills;
  ensure(Array.isArray(selected)&&selected.length<=3&&new Set(selected).size===selected.length&&selected.every(n=>c.availableSkills.includes(n)||(s.skillEffectProfile===SKILL_EFFECT_PROFILE&&n==="陣太鼓"&&c.learnableSkills.some(k=>k.name===n))),"技能未在該武將可執行資料");
  u.skills=[...selected];u.job=c.job;if(s.skillEffectProfile===FC2_PROFILE)for(const stat of ["attack","defense","speed","virtue","strategy"])u[stat]=c[stat];
 }
 return s;
}
function advance(ctx,u,positions,guarding){
 const home=ctx.captain(u.side);
 if(guarding){const p=[...positions].sort((a,b)=>distance(a,home)-distance(b,home)||a.path.length-b.path.length)[0];if(p?.path.length){ctx.move(u,p);return true;}return false;}
 const budget=ctx.moveBudget(u);if(!budget)return false;
 const enemies=ctx.pools(u,"enemy").filter(t=>!ctx.hasStatus(t,"hidden")).sort((a,b)=>distance(u,a)-distance(u,b)||a.hp-b.hp||stable(a.id,b.id));
 const taunt=u.statuses.taunted&&ctx.byId(u.statuses.taunted.source);const direct=ctx.fc2&&ctx.directCaptain(u),enemyHead=ctx.captain(1-u.side);const eligible=taunt&&enemies.includes(taunt)?[taunt]:direct&&enemies.includes(enemyHead)?[enemyHead]:enemies;
 if(!eligible.length)return false;
 const full=ctx.reachable(u,ctx.b.width*ctx.b.height*(ctx.fc2?3:1));
 // Choose shortest legal path toward any attackable enemy, even when this turn cannot get there.
 const target=full.find(p=>eligible.some(t=>distance(p,t)<=u.range));
 if(!target?.path.length)return false;
 const path=ctx.trimPath?ctx.trimPath(u,target.path,budget):target.path.slice(0,budget);if(!path.length)return false;const p={...path.at(-1),path};ctx.move(u,p);return true;
}
function turn(ctx,u){
 u.actions++;
 const allPositions=ctx.reachable(u);
 const guarding=ctx.s.teams[u.side].formation==="defense"&&!u.captain&&ctx.skills(u,"beforeHit").length>0&&!ctx.hasStatus(u,"charmed");
 const home=ctx.captain(u.side);
 let positions=allPositions;
 if(guarding){const near=allPositions.filter(p=>distance(p,home)<=1);positions=near.length?near:allPositions.filter(p=>distance(p,home)<=distance(u,home));}
 if(tryUltimate(ctx,u,positions))return;
 const active=ctx.skills(u,"turn").filter(k=>!ctx.hasStatus(u,"confused")||k.effects.some(e=>e.type==="heal"));
 // Plan then test activation. A selected-but-unreachable short-range skill never consumes a turn.
 const plans=active.map(k=>planAction(ctx,u,k,positions)).filter(Boolean).sort((a,b)=>(b.k.priority??10)-(a.k.priority??10)||b.score-a.score||stable(a.k.name,b.k.name));
 for(const p of plans)if(ctx.random()<ctx.chance(u,p.k)){executePlan(ctx,u,p);return;}
 const normal=planAction(ctx,u,NORMAL_ATTACK,positions);
 if(normal){executePlan(ctx,u,normal);return;}
 if(!advance(ctx,u,allPositions,guarding))ctx.emit("wait",u,{reason:ctx.hasStatus(u,"confused")?"confused_no_target":"no_legal_target"});
}
function simulateValidated(s,seed,trace){
 const ctx=createCombatState(s,seed,trace),initial=trace?ctx.snap():undefined;initUltimates(ctx);
 let winner=null,reason="round_limit";
 for(ctx.round=1;ctx.round<=ctx.r.maxRounds;ctx.round++){
  ctx.expire();
  const order=ctx.units.filter(living).map(u=>({u,tie:ctx.random(),priority:ctx.initiative(u)})).sort((a,b)=>b.priority-a.priority||a.tie-b.tie||stable(a.u.id,b.u.id));
  ctx.emit("round",null,{order:order.map(x=>x.u.id)});
  for(const {u} of order){if(!living(u))continue;ctx.turns++;turn(ctx,u);if(ctx.ended()){winner=living(ctx.captain(0))?0:living(ctx.captain(1))?1:null;reason="captain_ko";break;}}
  if(reason!=="round_limit")break;
 }
 if(reason==="round_limit"&&s.roundLimitResolution==="survivorCount"){const counts=[0,1].map(side=>ctx.units.filter(u=>u.side===side&&living(u)).length);if(counts[0]!==counts[1]){winner=counts[0]>counts[1]?0:1;reason="survivor_advantage";}}
 ctx.round=Math.min(ctx.round,ctx.r.maxRounds);ctx.emit("end",null,{winner,reason});
 return {engineVersion:s.balanceProfile===PLAYER_PROFILE?ENGINE_VERSION_V3:"0.3.0",...(s.balanceProfile?{balanceProfile:s.balanceProfile}:{}),seed,winner,reason,rounds:ctx.round,turns:ctx.turns,weather:s.weather,...(ctx.ultimateSlots.length?{ultimateUses:ctx.ultimateUses}:{}),teams:s.teams.map((t,side)=>({name:t.name,survivors:ctx.units.filter(u=>u.side===side&&living(u)).length,remainingHp:ctx.units.filter(u=>u.side===side).reduce((sum,u)=>sum+u.hp,0)})),metrics:ctx.units.map(({id,cardId,side,name,hp,maxHp,damage,healing,actions,moves,intercepts,misses,skillActivations,skillCounts,statusApplied,cleanses})=>({id,cardId,side,name,hp,maxHp,damage,healing,actions,moves,intercepts,misses,skillActivations,skillCounts,statusApplied,cleanses})),...(trace?{initial,events:ctx.events,board:ctx.b}:{})};
}
export function simulateV3(raw,{seed=1,trace=true}={}){numeric(seed,0,4294967295,"seed",true);ensure(typeof trace==="boolean","trace 無效");return simulateValidated(validateV3(raw),seed,trace);}
export function batchV3(raw,{seed=1,count=100}={}){
 numeric(seed,0,4294967295,"seed",true);numeric(count,1,10000,"count",true);const s=validateV3(raw),wins=[0,0],outcomes=[];let draws=0,rounds=0;
 const fields=["damage","healing","actions","moves","intercepts","misses","skillActivations","statusApplied","cleanses"];const ultimateCounts=[{},{}];
 const totals=s.teams.flatMap((t,side)=>t.units.map(u=>({id:u.id,side,name:u.name,...Object.fromEntries(fields.map(f=>[f,0])),survives:0,skillCounts:{}})));
 for(let i=0;i<count;i++){
  const a=simulateValidated(s,(seed+i)>>>0,false);if(a.winner===null)draws++;else wins[a.winner]++;rounds+=a.rounds;outcomes.push({seed:a.seed,winner:a.winner,rounds:a.rounds,reason:a.reason});
  for(const u of a.ultimateUses??[])ultimateCounts[u.side][u.name]=(ultimateCounts[u.side][u.name]??0)+1;
  a.metrics.forEach((m,j)=>{const t=totals[j];for(const f of fields)t[f]+=m[f];t.survives+=Number(m.hp>0);for(const [k,n] of Object.entries(m.skillCounts))t.skillCounts[k]=(t.skillCounts[k]??0)+n;});
 }
 return {engineVersion:s.balanceProfile===PLAYER_PROFILE?ENGINE_VERSION_V3:"0.3.0",...(s.balanceProfile?{balanceProfile:s.balanceProfile}:{}),seed,count,wins,draws,winRates:wins.map(n=>n/count),drawRate:draws/count,meanRounds:rounds/count,ultimateCounts,units:totals.map(t=>({...t,meanDamage:t.damage/count,meanHealing:t.healing/count,survivalRate:t.survives/count})),outcomes};
}
