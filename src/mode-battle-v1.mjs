/** Shared battle adapter for non-campaign modes. Deliberately leaves the war,
 * its RNG streams, and original battleOnce path untouched. All effects apply
 * to a cloned campaign state; callers own mode-specific rewards/progression. */
import {FC2_PROFILE} from "../data/fc2-profile-v1.mjs";
import {SKILL_GROWTH_PROFILE} from "./skill-growth-v1.mjs";
import {ELEMENTS} from "../data/campaign-v1.mjs";
import {SKILL_CLASS} from "../data/historical-progression-v2.mjs";
import {ULTIMATES} from "../data/ultimates-v1.mjs";
import {cardById,ownedById,effectiveStats,nativeAvailable,skillLevel,LEVEL_SKILLS,meritRank} from "./progression-v1.mjs";
import {villageStats} from "./village-v1.mjs";
import {makeScenarioV3,simulateV3} from "./v3.mjs";
import {snapshotEnemy,snapshotReference} from "./snapshot-team-v1.mjs";
import {ensure,numeric} from "./skill-schema-v3.mjs";

export function modeRandom(s){
 s.modes.rngState=(Math.imul(1664525,s.modes.rngState)+1013904223)>>>0;return s.modes.rngState/4294967296;
}
export function modeRice(s){const us=s.army.ids.map(id=>ownedById(s,id));return Math.ceil(us.reduce((n,u)=>n+meritRank(u.merit)[3],0)/us.length*s.rules.riceScale);}
export function modeScenario(s,{
 ids,captain=ids?.[0],formation="defense",map="plain",weather="clear",specialty=0,other=0,hp=1000,skillSlots=3,name="敵方",useUltimates=true,fullHp=false,enemyStats={},enemyHp={},enemyUltimates=[],enemySnapshot=null,siegeGate=false
}={}){
 ensure(!s.sortie,"合戰出征中，請先結束出征");
 ensure(Array.isArray(ids)&&ids.length>=1&&ids.length<=5&&ids.includes(captain),"敵方隊伍無效");
 const r=s.rules,us=s.army.ids.map(id=>ownedById(s,id)),team=us.map(u=>u.cardId),leader=ownedById(s,s.army.captain).cardId;
 ensure(fullHp||us.every(u=>u.hp>0),"先補充軍團兵力");
 const sc=makeScenarioV3({skillEffectProfile:FC2_PROFILE,team,captain:leader,formation:s.army.formation,map,weather});if(siegeGate)sc.siegeGate=true;
 if(r.skillGrowth)sc.skillGrowthProfile=SKILL_GROWTH_PROFILE;
 sc.rules.maxRounds=r.battleRounds;sc.roundLimitResolution=r.survivorDecision?"survivorCount":"draw";sc.teams[0].name="我方";
 for(const u of sc.teams[0].units){const own=us.find(x=>x.cardId===u.cardId);Object.assign(u,effectiveStats(own,r));u.initialHp=fullHp?1000:own.hp;u.skills=[...own.skills];u.skillLevels=Object.fromEntries(u.skills.filter(n=>LEVEL_SKILLS.includes(n)).map(n=>[n,skillLevel(own,n)]));}
 sc.teams[0].ultimates=useUltimates?s.ultimateLoadout.filter(a=>s.ultimateStock[a.name]>0).map(a=>({name:a.name,casterId:"a"+ownedById(s,a.caster).cardId,linkerId:"a"+ownedById(s,a.linker).cardId,linkBonus:villageStats(s).linkBonus+(r.historicalProgression&&s.cooperation.includes([a.caster,a.linker].sort().join(":"))?5:0)})):[];
 const foe=makeScenarioV3({skillEffectProfile:FC2_PROFILE,team:ids,captain,formation,map,weather}).teams[0];foe.name=name;
 for(const u of foe.units){
  const c=cardById(u.cardId),own={cardId:c.id,training:Object.fromEntries(ELEMENTS.map(e=>[e,e===c.element?specialty:Math.min(other,specialty)]))};
  const override=enemyStats[u.cardId]??{};u.x=sc.board.width-1-u.x;u.id="b"+u.cardId;
  Object.assign(u,effectiveStats(own,r));for(const k of ["attack","defense","speed","virtue","strategy","job"])if(override[k]!==undefined)u[k]=override[k];
  const hit=override.hp??hp;u.maxHp=Math.max(1000,hit);u.initialHp=enemyHp[u.cardId]??hit;
  const learned=nativeAvailable(own);own.skillBook=learned;u.skills=[...new Set([...c.skills.filter(n=>learned.includes(n)),...learned])].slice(0,skillSlots);
  if(override.skills!==undefined)u.skills=[...override.skills];u.skillLevels=Object.fromEntries(u.skills.filter(n=>LEVEL_SKILLS.includes(n)).map(n=>[n,override.skillLevels?.[n]??Math.max(1,skillLevel(own,n))]));
 }
 foe.units=foe.units.filter(u=>u.initialHp!==0);ensure(foe.units.some(u=>u.captain),"敵主將已擊破");if(enemyUltimates.length)foe.ultimates=enemyUltimates.filter(a=>foe.units.some(u=>u.id===a.casterId)&&foe.units.some(u=>u.id===a.linkerId));sc.teams[1]=enemySnapshot?snapshotEnemy(sc,enemySnapshot):foe;return sc;
}
export function modeBattle(s,config,{trace=true}={}){
 const {riceCost=modeRice(s),merit=true,rewards={},useUltimates=true,consumeUltimates=useUltimates,persistHp=true,trackStats=true,countRewards=true,fullHp=!persistHp}=config;
 numeric(riceCost,0,100000,"糧食",true);ensure(s.wallet.rice>=riceCost,"糧食不足");
 const scenario=modeScenario(s,{...config,useUltimates,fullHp}),seed=Math.floor(modeRandom(s)*4294967296),result=simulateV3(scenario,{seed,trace});
 const r=s.rules,outcome=result.winner===0?"win":result.winner===1?"loss":"draw",title={win:"勝利",loss:"戰敗",draw:"和局"}[outcome],reward=countRewards?(rewards[outcome]??{}):{};
 const us=s.army.ids.map(id=>ownedById(s,id));s.wallet.rice-=riceCost;if(trackStats)s.modes.stats[{win:"wins",loss:"losses",draw:"draws"}[outcome]]++;
 const gains={np:reward.np??0,gems:reward.gems??0,orbs:Object.fromEntries(ELEMENTS.map(e=>[e,0]))};
 for(const u of us){
  const m=result.metrics.find(m=>m.side===0&&m.cardId===u.cardId),rank=meritRank(u.merit),primary=cardById(u.cardId).element;
  if(persistHp)u.hp=Math.max(0,Math.min(1000,Math.round(u.hp-Math.max(0,u.hp-m.hp)*rank[4]+Math.max(0,m.hp-u.hp))));
  if(merit)u.merit=Math.min(255,u.merit+r[outcome+"Merit"]);
  if(typeof reward.orbs==="number")gains.orbs[primary]+=Math.round(reward.orbs*rank[2]);
  if(reward.skillOrbs)for(const [name,n] of Object.entries(m.skillCounts))if(scenario.skillDefinitions[name]?.trigger==="turn")gains.orbs[SKILL_CLASS[name]?.element??primary]+=Math.round(r.skillOrbBonus*n);
 }
 if(reward.orbs&&typeof reward.orbs==="object")for(const e of ELEMENTS)gains.orbs[e]+=reward.orbs[e]??0;
 if(consumeUltimates&&useUltimates)for(const a of result.ultimateUses??[]){if(a.side!==0)continue;s.ultimateStock[a.name]--;if(outcome==="win"&&countRewards&&reward.skillOrbs){const d=ULTIMATES[a.name],caster=us.find(u=>"a"+u.cardId===a.casterId),linker=us.find(u=>"a"+u.cardId===a.linkerId);gains.orbs[d.element]+=Math.round(d.reward*meritRank(caster.merit)[2]);gains.orbs[cardById(linker.cardId).element]+=10;}}
 for(const k of ["np","gems"])s.wallet[k]+=gains[k];for(const e of ELEMENTS)s.wallet.orbs[e]+=gains.orbs[e];
 const summary={title,outcome,seed,rounds:result.rounds,winner:result.winner,cost:riceCost,enemy:scenario.teams[1].name,gems:gains.gems,rewards:gains,...(config.enemySnapshot?{opponentSnapshot:snapshotReference(config.enemySnapshot)}:{})};
 return {scenario,result,summary};
}
