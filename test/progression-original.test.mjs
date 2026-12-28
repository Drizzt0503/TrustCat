import {test} from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {createCampaign,campaignStep,campaignScenario,validateCampaign} from "../src/campaign-v1.mjs";
import {cardById,effectiveStats,growthInfo,drawProbability,skillLevel} from "../src/progression-v1.mjs";
import {FC2_CARDS as CARDS_V3} from "../data/fc2-profile-v1.mjs";
import {GROWTH_CURVE,MAX_STATS,AFFINITY} from "../data/growth-v1.mjs";
import {makeScenarioV3,simulateV3} from "../src/v3.mjs";
const step=(s,type,opt={})=>campaignStep(s,{type,...opt},{trace:false}).state;
test("historical growth values, curves monotonic and early roster all in range",()=>{
 assert.equal(Object.keys(AFFINITY).length,270);assert.ok(Object.keys(MAX_STATS).length>=60);
 assert.equal(growthInfo("1003","火").max,186);assert.equal(growthInfo("4030","水").max,128);
 for(const c of CARDS_V3){let prev=null;for(let lv=0;lv<=20;lv++){let u={cardId:c.id,training:Object.fromEntries(["火","地","風","水","空"].map(e=>[e,lv]))};let v=effectiveStats(u);for(const [k,n] of Object.entries(v)){assert.ok(Number.isInteger(n)&&n>=c[k]&&n<=200);if(prev)assert.ok(n>=prev[k]);}prev=v;}}
 assert.equal(GROWTH_CURVE[20][13],100);
});
test("new player original starter options and specialty training constraint",()=>{
 for(const starter of ["3049","3027","3011"]){const s=createCampaign({starter});assert.equal(s.owned.length,6);assert.equal(s.owned[0].cardId,starter);assert.equal(s.owned[0].training[cardById(starter).element],0);}
 let s=createCampaign();assert.throws(()=>step(s,"train",{uid:"u1",element:"地"}));s=step(s,"train",{uid:"u1",element:"火",levels:4});s=step(s,"train",{uid:"u1",element:"地",levels:4});assert.equal(s.owned[0].merit,8);assert.throws(()=>step(s,"train",{uid:"u1",element:"地"}));
});
test("single gem pool, probabilities normalize and all cards have positive probability; old pools rejected",()=>{
 let s=createCampaign({seed:42});const before=structuredClone(s.wallet);s=step(s,"draw",{count:2});assert.equal(s.wallet.np,before.np);assert.equal(s.wallet.gems,before.gems-200);assert.deepEqual(s.wallet.orbs,before.orbs);
 assert.throws(()=>step(s,"draw",{pool:"daily"}));assert.throws(()=>step(s,"draw",{pool:"ticket",element:"水"}));assert.throws(()=>step(s,"draw",{element:"水"}));
 assert.ok(Math.abs(CARDS_V3.reduce((n,c)=>n+drawProbability(s,c.id),0)-1)<1e-9);for(const c of CARDS_V3)assert.ok(drawProbability(s,c.id)>0);
 const d=s.owned.at(-1);s=step(s,"dismiss",{uid:d.uid});assert.equal(s.wallet.np,525);assert.throws(()=>step(s,"dismiss",{uid:s.army.captain}));const rice=s.wallet.rice;s=step(s,"convert",{from:"火",to:"rice",amount:100});assert.equal(s.wallet.rice,rice+40);
});
test("round limit survivor count and legacy result unchanged",()=>{
 const sc=makeScenarioV3({team:["3049","4030","4014","4005","4064"],captain:"3049",formation:"defense"});sc.rules.maxRounds=1;
 const base=simulateV3(sc,{seed:1,trace:false});const modern=simulateV3({...sc,roundLimitResolution:"survivorCount"},{seed:1,trace:false});assert.equal(base.rounds,1);assert.equal(modern.rounds,1);
 if(base.reason==="round_limit"&&base.teams[0].survivors!==base.teams[1].survivors){assert.equal(modern.winner,base.teams[0].survivors>base.teams[1].survivors?0:1);assert.equal(modern.reason,"survivor_advantage");}
 const state=step(step(createCampaign(),"join",{faction:"takeda"}),"startSortie",{lane:"north"});assert.equal(campaignScenario(state).rules.maxRounds,10);
});
test("v0.6 save migration retains cards and resources, old rule explicitly switchable",()=>{
 let s=createCampaign({starter:"tutorial"});const old=structuredClone(s);delete old.freeDrawDay;delete old.enhanceRngState;delete old.wallet.gems;old.wallet.tickets=2;old.rules.normalOdds={普:.68,珍:.29,稀:.027,極:.003,寶:0};for(const k of ["historicalGrowth","specialtyLimit","trainingMerit","battleRounds","survivorDecision","gemDrawCost","transferNP","capacityMaterialNP","dismissNP","convertOrbRice","convertOrbOther"])delete old.rules[k];const valid=validateCampaign(old);assert.deepEqual(valid.owned,s.owned);assert.equal(valid.wallet.gems,600);assert.equal(valid.wallet.np,s.wallet.np);assert.deepEqual(valid.wallet.orbs,s.wallet.orbs);assert.equal(valid.wallet.tickets,undefined);assert.deepEqual(validateCampaign(valid),valid);assert.equal(valid.rules.battleRounds,10);
});
test("skill transfer consumes non-active trainer, actual success and failure seeded; transferred skill goes into combat",()=>{
 let successes=0,failures=0;
 for(let seed=0;seed<20000000;seed+=1000003){let s=createCampaign({seed});const donor=s.owned.find(u=>u.cardId==="4030"),target=s.owned[0];s=step(s,"setArmy",{ids:s.army.ids.filter(id=>id!==donor.uid),captain:target.uid,formation:"defense"});s=step(s,"train",{uid:donor.uid,element:"水"});const before=s;let result=campaignStep(s,{type:"trainSkill",mode:"transfer",uid:target.uid,donorUid:donor.uid,skill:"治療"},{trace:false});s=result.state;assert.equal(s.wallet.np,before.wallet.np-90+(result.event.includes("成功")?0:15));assert.ok(!s.owned.some(u=>u.uid===donor.uid));
  if(result.event.includes("成功")){successes++;assert.ok(s.owned[0].skillBook.includes("治療"));assert.deepEqual(s.owned[0].skills,before.owned[0].skills);assert.equal(skillLevel(s.owned[0],"治療"),1);s=step(s,"equip",{uid:s.owned[0].uid,skills:["治療"]});s=step(s,"join",{faction:"takeda"});s=step(s,"startSortie",{lane:"north"});assert.ok(campaignScenario(s).teams[0].units[0].skills.includes("治療"));assert.doesNotThrow(()=>step(s,"battle"));}else failures++;
  if(successes&&failures)break;
 }
 assert.ok(successes&&failures,"both deterministic outcomes");
});
test("entire new player journey: target chosen beforehand, drawn, trained, replaces starter and fights",()=>{
 const r=JSON.parse(execFileSync(process.execPath,["examples/player-journey.mjs","42"],{encoding:"utf8"}));assert.equal(r.target,"愛姬");assert.equal(r.acquired,true);assert.equal(r.trained.水,8);assert.ok(r.skills.includes("陣中見舞"));assert.ok(r.after.virtue>r.before.virtue);assert.ok(r.nextBattle.targetParticipated&&r.nextBattle.targetHealing>0);assert.ok(r.stats.wins>0&&r.stats.losses>0);assert.ok(r.nextBattle.rounds<=10);
});
test("generic capacity refinement consumes a non-identical trainer and uses independent RNG; never exceeds 80",()=>{
 let s=createCampaign({seed:1000003});const target=s.owned[0],source=s.owned.find(u=>!s.army.ids.includes(u.uid));assert.notEqual(target.cardId,source.cardId);const prev=s.drawRngState;
 s=step(s,"refineCapacity",{uid:target.uid,donorUid:source.uid});assert.equal(s.wallet.np,s.owned[0].capacity>50?410:425);assert.ok(!s.owned.some(u=>u.uid===source.uid));assert.ok(s.owned[0].capacity>=50&&s.owned[0].capacity<=55);assert.equal(s.drawRngState,prev);
});
