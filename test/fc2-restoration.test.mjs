import {test} from "node:test";
import assert from "node:assert/strict";
import {FC2_CARDS,FC2_PROFILE,FC2_SKILLS} from "../data/fc2-profile-v1.mjs";
import {FC2_CURVES,FC2_NATIVE_EVENTS,FC2_SPECIAL_AFFINITY} from "../data/fc2-card-data-v1.mjs";
import {FC2_FORMATIONS} from "../data/fc2-battle-v1.mjs";
import {createCampaign,campaignStep,campaignScenario,validateCampaign,defenseBonus} from "../src/campaign-v1.mjs";
import {makeScenarioV3,simulateV3} from "../src/v3.mjs";
import {validateV3} from "../src/skill-schema-v3.mjs";
import {createCombatState} from "../src/combat-state-v3.mjs";
import {planAction,executePlan} from "../src/skill-effects-v3.mjs";
import {trainingQuote,capacityQuote,coopQuote,unitAffinityDistance,trainingFacilityCap,transferQuote,createOwned,nativeAvailable,skillLevel,affinityDistance} from "../src/progression-v1.mjs";
const step=(s,type,opts={})=>campaignStep(s,{type,...opts},{trace:false}).state;
test("FC2 every card and native skill event executable and on its recorded training level",()=>{
 let events=0;for(const c of FC2_CARDS){assert.equal(Object.keys(FC2_CURVES[c.id]).length,5);for(const e of FC2_NATIVE_EVENTS[c.id]){
  assert.ok(c.availableSkills.includes(e.name),c.id+" "+e.name);const u={cardId:c.id,skillBook:[e.name],training:{火:20,地:20,風:20,水:20,空:20,[e.trainingElement]:e.trainingLevel}};
  assert.ok(nativeAvailable(u).includes(e.name),c.id+" "+JSON.stringify(e));assert.ok(skillLevel(u,e.name)>=e.skillLevel,c.id+" "+JSON.stringify(e));events++;
 }}assert.equal(events,2032);
 const u={cardId:"1001",training:{火:10,地:0,風:0,水:0,空:0},skillBook:["必殺","一騎驅"]};assert.equal(skillLevel(u,"必殺"),2);assert.equal(skillLevel({...u,training:{...u.training,火:11}},"必殺"),3);
 assert.ok(FC2_CARDS.find(c=>c.id==="1007").learnableSkills.some(k=>k.name==="獨眼龍"&&k.training==="風0"));
 assert.equal(FC2_CARDS.find(c=>c.id==="4066").defense,56);assert.equal(FC2_CARDS.find(c=>c.id==="4082").strategy,68);
});
test("exact archive training resource table + optional compressed pacing, facility gates, NP rewards",()=>{
 const s=createCampaign({rules:{trainingCostScale:1,startOrbs:20000}}),u=s.owned[0],q=trainingQuote(s,u,"火",20);
 assert.deepEqual(q.orbs,{火:9202,地:813,風:0,水:0,空:2292});assert.equal(q.seconds,393880);
 assert.equal(trainingFacilityCap(s,"火"),4);assert.throws(()=>step(s,"train",{uid:u.uid,element:"火",levels:5}),/修練場/);
 const a=step(s,"train",{uid:u.uid,element:"火",levels:4});assert.equal(a.wallet.orbs.火,s.wallet.orbs.火-82);assert.equal(a.wallet.orbs.空,s.wallet.orbs.空-19);assert.equal(a.wallet.np,s.wallet.np+2);
 const fast=createCampaign();assert.equal(trainingQuote(fast,fast.owned[0],"火",1).orbs.火,1);assert.equal(trainingQuote(fast,fast.owned[0],"火",1).orbs.空,1);
});
test("documented capacity probability with capped premium material, real affinity, cooperation and refund",()=>{
 let s=createCampaign({rules:{startOrbs:10000,startNP:1000}});const a=createOwned(s,"3014"),b=createOwned(s,"3065");a.merit=255;
 const q=capacityQuote(s,b,a);assert.equal(q.chance,(37-affinityDistance(a.cardId,b.cardId)/6+17)/100);assert.equal(q.max,5);assert.equal(capacityQuote(s,b,createOwned(s,"5000")).chance,.8975);
 const before=unitAffinityDistance(s,a,b),co=coopQuote(s,a,b);assert.equal(co.orbs.火,28);s=step(s,"cooperate",{uid:a.uid,partnerUid:b.uid});assert.equal(unitAffinityDistance(s,s.owned.find(x=>x.uid===a.uid),s.owned.find(x=>x.uid===b.uid)),Math.max(0,before-25));assert.throws(()=>step(s,"cooperate",{uid:a.uid,partnerUid:b.uid}));
 assert.equal(FC2_SPECIAL_AFFINITY["1002:1003"].modifier,-10);assert.equal(affinityDistance("1002","1003"),4);
 const state=step(s,"dismiss",{uid:a.uid});assert.ok(!state.cooperation.some(x=>x.split(":").includes(a.uid)));
});
test("one enemy rear line breakthrough ends campaign; middle/rear bonuses and no attack-side boost",()=>{
 assert.deepEqual(defenseBonus(-1),{score:1.2,orbs:1.2});assert.deepEqual(defenseBonus(-2),{score:1.4,orbs:1.5});assert.deepEqual(defenseBonus(2),{score:1,orbs:1});
 let s=step(createCampaign({rules:{allyMin:22,allyMax:22,rivalMin:1,rivalMax:1}}),"join",{faction:"takeda"});s.campaign.day=3;s.campaign.lanes[0].progress=2;s.campaign.points=1;const z=step(s,"settleDay");assert.equal(z.campaign.status,"won");
});
test("ten original formations set distinct documented multipliers and valid role slots",()=>{
 for(const [id,f] of Object.entries(FC2_FORMATIONS)){const s=makeScenarioV3({skillEffectProfile:FC2_PROFILE,formation:id});assert.equal(s.teams[0].strategyMultiplier,f.strategy);assert.equal(s.teams[0].speedMultiplier,f.speed);assert.equal(s.teams[0].virtueMultiplier,f.virtue);assert.equal(s.teams[0].defenseMultiplier,f.defense);assert.equal(new Set(s.teams[0].units.map(u=>u.x+":"+u.y)).size,5);assert.ok(s.teams[0].units.every(u=>u.role));assert.doesNotThrow(()=>simulateV3(s,{trace:false}));}
 assert.equal(Object.keys(FC2_FORMATIONS).length,10);
 const s=makeScenarioV3({skillEffectProfile:FC2_PROFILE,formation:"offense"}),ctx=createCombatState(validateV3(s),1,false),u=ctx.units[0],k=FC2_SKILLS["渾身"];const def={...k,name:"渾身"};u.role="attack";const p=ctx.chance(u,def);u.role="defense";u.secondaryRole="attack";const secondary=ctx.chance(u,def);delete u.secondaryRole;assert.ok(p>secondary&&secondary>ctx.chance(u,def));
});
test("FC2 cavalry weighted movement reserves cost across shallow, fence cannot be crossed",()=>{
 const s=makeScenarioV3({team:["1006"],captain:"1006",skillEffectProfile:FC2_PROFILE,map:"plain"});s.teams[0].units[0].x=1;s.teams[0].units[0].y=3;s.teams[0].units[0].speed=100;s.board.tiles=[{x:2,y:3,kind:"shallow"},{x:3,y:3,kind:"horseFence"}];s.teams[0].units[0].skills=[];
 const ctx=createCombatState(validateV3(s),3,false),u=ctx.units[0];assert.equal(ctx.moveCost(u,{x:2,y:3}),3);assert.equal(ctx.moveCost(u,{x:3,y:3}),Infinity);assert.equal(ctx.moveBudget(u),4);assert.ok(ctx.reachable(u).every(p=>p.cost<=4&&p.path.every(x=>ctx.moveCost(u,x)!==Infinity)));assert.equal(ctx.trimPath(u,[{x:2,y:3},{x:2,y:4},{x:2,y:5}],4).length,2);
});
test("popular 2013 healing anchor: self virtue100 strategy140 陣中見舞Lv5 = 296, 活法 adds40%",()=>{
 for(const active of [false,true]){const s=makeScenarioV3({team:["3074"],captain:"3074",skillEffectProfile:FC2_PROFILE,skillGrowthProfile:"growth-v2",formation:"offense"}),u=s.teams[0].units[0];Object.assign(u,{virtue:100,strategy:140,skills:active?["陣中見舞","活法"]:["陣中見舞"],skillLevels:active?{"陣中見舞":5,"活法":5}:{"陣中見舞":5},initialHp:500});const ctx=createCombatState(validateV3(s),4,true);ctx.round=1;const a=ctx.units[0],k=ctx.skills(a,"turn")[0],p=planAction(ctx,a,k,[{x:a.x,y:a.y,path:[]}]);assert.ok(p);executePlan(ctx,a,p);assert.equal(a.healing,active?414:296);}
});
test("every FC2 card can enter a deterministic headless battle",()=>{
 for(const c of FC2_CARDS){const s=makeScenarioV3({team:[c.id],captain:c.id,skillEffectProfile:FC2_PROFILE});s.rules.maxRounds=3;assert.doesNotThrow(()=>simulateV3(s,{seed:12,trace:false}),c.id);}
});
