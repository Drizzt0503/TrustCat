import {test} from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createCampaign,campaignStep,campaignScenario,validateCampaign} from "../src/campaign-v1.mjs";
import {makeScenarioV3,simulateV3} from "../src/v3.mjs";
import {runExperiment} from "../src/experiments-v1.mjs";
import {skillAtLevel,LEVEL_SKILLS} from "../src/skill-growth-v1.mjs";
import {REVIEWED_SKILLS} from "../data/skill-audit-v1.mjs";
import {SKILLS_PLAYER} from "../data/player-balance-v1.mjs";
import {ULTIMATES,ULTIMATE_DRUM} from "../data/ultimates-v1.mjs";
import {villageStats,craftCost,upgradeQuote} from "../src/village-v1.mjs";
import {scoutOpponent} from "../src/opponents-v1.mjs";
import {trainingCost,cardById,unlocked,skillLevel,transferQuote} from "../src/progression-v1.mjs";
import {validateV3,validateSkillV3} from "../src/skill-schema-v3.mjs";
import {LANES} from "../data/campaign-v1.mjs";
const step=(s,type,opts={})=>campaignStep(s,{type,...opts},{trace:false}).state;
test("49 level-skill names have distinct Lv1 and Lv5, valid executable definitions; legacy still available",()=>{
 for(const n of LEVEL_SKILLS){const d=REVIEWED_SKILLS[n],a=skillAtLevel(n,d,1,{modern:true}),b=skillAtLevel(n,d,5,{modern:true});assert.notDeepEqual(a,b,n);for(const lv of [1,2,3,4,5])validateSkillV3(n,skillAtLevel(n,d,lv,{modern:true}));assert.deepEqual(d,REVIEWED_SKILLS[n]);}
 validateSkillV3("陣太鼓",ULTIMATE_DRUM);assert.equal(skillAtLevel("守護",SKILLS_PLAYER["守護"],5,{modern:true}).chance,.5);
});
test("skill Lv5 produces more actual healing than Lv1 independently of initial skill chance",()=>{
 const s=makeScenarioV3({team:["3014","3027"],captain:"3027"});s.skillGrowthProfile="growth-v1";s.rules.maxRounds=1;
 const u=s.teams[0].units.find(x=>x.cardId==="3014");u.skills=["治療"];u.skillLevels={治療:1};s.skillDefinitions["治療"].chance=1;
 for(const a of s.teams[0].units){a.initialHp=300;a.x=1;a.y=a.cardId==="3014"?2:3;}
 for(const e of s.teams[1].units){e.attack=0;e.speed=0;e.skills=[];}
 u.speed=900;const a=simulateV3(s,{seed:12,trace:true});u.skillLevels.治療=5;const b=simulateV3(s,{seed:12,trace:true});assert.ok(b.metrics.find(x=>x.id===u.id).healing>a.metrics.find(x=>x.id===u.id).healing);
});
test("all six scrolls can be activated, same type once per side; trace and headless uses match",()=>{
 for(const name of Object.keys(ULTIMATES)){
  const s=makeScenarioV3({team:["1003","3014"],captain:"1003"});s.ultimateRules={threshold:1,baseCharge:1,linkRange:20,activationChance:1};s.rules.maxRounds=5;
  const [a,b]=s.teams[0].units;a.initialHp=400;b.initialHp=400;a.speed=999;a.skills=[];b.skills=[];a.x=3;a.y=3;b.x=2;b.y=3;const foe=s.teams[1].units[0];foe.x=4;foe.y=3;foe.skills=[];s.teams[1].units=[foe];s.teams[0].ultimates=[{name,casterId:a.id,linkerId:b.id}];
  const trace=simulateV3(s,{seed:1,trace:true}),headless=simulateV3(s,{seed:1,trace:false});
  assert.equal(trace.ultimateUses.length,1,name);assert.deepEqual(trace.ultimateUses,headless.ultimateUses);assert.ok(trace.events.some(e=>e.kind==="ultimate"&&e.skill===name));assert.deepEqual(trace.metrics,headless.metrics);
  s.teams[0].ultimates.push({...s.teams[0].ultimates[0]});assert.throws(()=>validateV3(s));
 }
});
test("campaign scroll inventory spent only when activated; cannot craft advanced before upgrade or equip same member twice",()=>{
 let s=createCampaign({seed:42,starter:"tutorial"});assert.throws(()=>step(s,"craftUltimate",{name:"風林火山"}));assert.throws(()=>step(s,"craftUltimate",{name:"constructor"}));
 s=step(s,"craftUltimate",{name:"醫心方",count:5});assert.equal(s.wallet.orbs.水,150);assert.throws(()=>step(s,"equipUltimate",{name:"醫心方",caster:"u1",linker:"u1"}));
 s=step(s,"equipUltimate",{name:"醫心方",caster:"u3",linker:"u1"});s=step(s,"join",{faction:"takeda"});s=step(s,"startSortie",{lane:"north"});s.owned[0].hp=350;s.owned[2].hp=300;
 const a=campaignStep(s,{type:"battle"},{trace:true}),b=campaignStep(s,{type:"battle"},{trace:false});
 const used=(a.battle.result.ultimateUses??[]).filter(x=>x.side===0&&x.name==="醫心方").length;assert.equal(a.state.ultimateStock.醫心方,5-used);assert.deepEqual(a.state,b.state);assert.ok(used<=1);
 assert.throws(()=>validateCampaign({...s,ultimateStock:{醫心方:-1}}));
});
test("village upgrades spend resources, finish next day, elevate real production, training and crafting",()=>{
 let s=createCampaign({seed:42,rules:{startNP:5000,startOrbs:1000,startRice:900}});s=step(s,"join",{faction:"takeda"});
 const initial=villageStats(s),q=upgradeQuote(s,"rice");s=step(s,"upgradeVillage",{id:"rice"});assert.equal(s.wallet.np,5000-q.np);assert.equal(s.village.levels.rice,1);assert.throws(()=>step(s,"upgradeVillage",{id:"rice"}));s=step(s,"settleDay");assert.equal(s.village.levels.rice,2);assert.equal(villageStats(s).riceHarvest,initial.riceHarvest+90);
 const rice=s.wallet.rice;s=step(s,"harvest");assert.equal(s.wallet.rice,rice+540);
 const cost=trainingCost(s,s.owned[0],"火");s=step(s,"upgradeVillage",{id:"fire"});s=step(s,"settleDay");assert.ok(trainingCost(s,s.owned[0],"火",5)<5*cost+40);assert.ok(trainingCost(s,s.owned[0],"火")<=cost);
 s=step(s,"upgradeVillage",{id:"ultimateLab"});s=step(s,"settleDay");assert.equal(s.village.levels.ultimateLab,2);const p=craftCost(s,ULTIMATES.風林火山);const before=s.wallet.orbs.空;s=step(s,"craftUltimate",{name:"風林火山"});assert.equal(s.wallet.orbs.空,before-p);
 const old=structuredClone(s);delete old.village;delete old.ultimateStock;delete old.ultimateLoadout;assert.equal(validateCampaign(old).village.levels.rice,1);
});
test("18 opponent configurations on three routes, legal varied formations, scouting matches battle, difficulty fixed not rubberbanded",()=>{
 const seen=new Set();for(const lane of LANES)for(const day of [1,3,5])for(const seed of [0,1]){
  let s=step(createCampaign({seed}),"join",{faction:"takeda"});s.campaign.day=day;s=step(s,"startSortie",{lane:lane.id});s.sortie.seed=seed;
  const scout=scoutOpponent(s,lane.id),sc=campaignScenario(s);assert.equal(sc.teams[1].formation,scout.style.formation);assert.match(sc.teams[1].name,new RegExp(scout.style.label));validateV3(sc);seen.add(sc.teams[1].name);
  const a=simulateV3(sc,{seed,trace:false});assert.equal(a.metrics.length,sc.teams.flatMap(t=>t.units).length);
 }assert.equal(seen.size,18);
});
test("same seed paired experiment deterministic, counts and confidence intervals correct, matrix no paired delta",()=>{
 const a=makeScenarioV3(),b=structuredClone(a);b.rules.normalDamageMultiplier=1.2;
 const data={variants:[{label:"A",scenario:a},{label:"B",scenario:b}],seed:9,count:12};const r=runExperiment(data);assert.deepEqual(r,runExperiment(data));assert.equal(r.totalBattles,24);assert.equal(r.variants[1].paired.deltaWinRate,r.variants[1].winRates[0]-r.variants[0].winRates[0]);
 for(const v of r.variants){assert.ok(v.win95[0]<=v.winRates[0]&&v.win95[1]>=v.winRates[0]);assert.equal(v.wins[0]+v.wins[1]+v.draws,12);assert.equal(v.outcomes.length,12);assert.ok(v.sides[0].meanDamage>=0);}
 assert.equal(runExperiment({...data,mode:"matrix"}).variants[1].paired,undefined);assert.throws(()=>runExperiment({...data,count:3001}));
 const same=runExperiment({...data,variants:[{label:"A",scenario:a},{label:"A copy",scenario:a}]});assert.equal(same.variants[1].paired.deltaWinRate,0);
});
