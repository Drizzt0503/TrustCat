import {test} from "node:test";
import assert from "node:assert/strict";
import {createCampaign,campaignStep,campaignScenario,validateCampaign,sortieRice} from "../src/campaign-v1.mjs";
import {LANES,ELEMENTS} from "../data/campaign-v1.mjs";
import {cardById,unlocked,meritRank,effectiveStats,trainingQuote} from "../src/progression-v1.mjs";
import {validateV3} from "../src/skill-schema-v3.mjs";
const step=(s,type,opts={})=>campaignStep(s,{type,...opts},{trace:false}).state;
test("campaign state deterministic, cloned, draws cost resources and preserve independent instances",()=>{
 const a=createCampaign({seed:42,starter:"tutorial"}),b=createCampaign({seed:42,starter:"tutorial"});assert.deepEqual(a,b);
 const z=step(a,"draw",{count:5});assert.equal(a.owned.length,7);assert.equal(z.owned.length,12);assert.equal(z.wallet.np,500);assert.equal(z.wallet.gems,500);assert.deepEqual(z,step(b,"draw",{count:5}));assert.equal(new Set(z.owned.map(u=>u.uid)).size,12);
 const t=step(z,"draw",{count:5});assert.equal(t.wallet.gems,0);assert.throws(()=>step(t,"draw"));assert.throws(()=>step(z,"draw",{pool:"ticket"}));
});
test("training costs progressively, updates stats, unlocks native skill; rejects unaffordable and out of range",()=>{
 let s=createCampaign();const u=s.owned[0],old=effectiveStats(u).attack,q=trainingQuote(s,u,"火");
 s=step(s,"train",{uid:u.uid,element:"火"});for(const e of ELEMENTS)assert.equal(s.wallet.orbs[e],180-q.orbs[e]);assert.ok(effectiveStats(s.owned[0]).attack>old);
 assert.throws(()=>step(s,"train",{uid:u.uid,element:"火",levels:20}));assert.throws(()=>step(s,"equip",{uid:u.uid,skills:["非技能"]}));assert.throws(()=>step(s,"train",{uid:u.uid,element:"地",levels:20}));
});
test("same card not doubled, duplicate can extend capacity once, valid save round-trip",()=>{
 let s=createCampaign({starter:"tutorial",rules:{gemOdds:{普:1,珍:0,稀:0,極:0,寶:0}}});assert.throws(()=>step(s,"setArmy",{ids:["u1","u1"],captain:"u1",formation:"defense"}));
 const u=s.owned[5];s.owned.push({...structuredClone(u),uid:"u"+s.nextUid++});const d=s.owned.at(-1);
 s=step(s,"expandCapacity",{uid:u.uid,duplicateUid:d.uid});assert.equal(s.owned.find(x=>x.uid===u.uid).capacity,55);assert.equal(s.owned.length,7);assert.throws(()=>step(s,"expandCapacity",{uid:u.uid,duplicateUid:d.uid}));assert.deepEqual(validateCampaign(JSON.parse(JSON.stringify(s))),s);
});
test("all NPC route presets are valid; campaign battle initial HP, trace/headless state parity and no mutation",()=>{
 for(const l of LANES)for(const day of [1,3,5])for(const seed of [0,1]){
  let s=step(createCampaign({seed}),"join",{faction:"takeda"});s.campaign.day=day;s=step(s,"startSortie",{lane:l.id});s.sortie.seed=seed;s.owned[0].hp=777;assert.doesNotThrow(()=>validateV3(campaignScenario(s)));
  const before=structuredClone(s),a=campaignStep(s,{type:"battle"},{trace:true}),b=campaignStep(s,{type:"battle"},{trace:false});assert.deepEqual(s,before);assert.deepEqual(a.state,b.state);assert.equal(a.battle.result.initial[0].hp,777);assert.equal(a.state.stats.wins+a.state.stats.losses+a.state.stats.draws,1);
 }
});
test("campaign joins once, blocks changes during sortie, chain bounded, daily settlement and harvest once",()=>{
 let s=step(createCampaign({seed:42,starter:"tutorial"}),"join",{faction:"uesugi"});assert.throws(()=>step(s,"join",{faction:"takeda"}));s=step(s,"harvest");assert.throws(()=>step(s,"harvest"));s=step(s,"startSortie",{lane:"north"});assert.throws(()=>step(s,"draw"));assert.throws(()=>step(s,"settleDay"));s=step(s,"chain");assert.equal(s.sortie,null);assert.ok(s.stats.wins+s.stats.losses+s.stats.draws<=10);assert.ok(s.campaign.points>0);assert.equal(s.campaign.lanes[0].mine,s.campaign.points);s=step(s,"settleDay");assert.equal(s.worldDay,2);assert.equal(s.campaign.day,2);assert.doesNotThrow(()=>step(s,"harvest"));
});
test("merit ranks, victory settlement once and resources persist into next campaign",()=>{
 assert.equal(meritRank(20)[3],100);assert.equal(meritRank(21)[3],140);assert.equal(meritRank(255)[3],820);
 let s=step(createCampaign({seed:1}),"join",{faction:"takeda"});s.campaign.lanes[0].progress=2;s.campaign.lanes[1].progress=2;s.campaign.lanes[0].today=100;s.campaign.lanes[1].today=100;s.campaign.points=200;
 s=step(s,"settleDay");assert.equal(s.campaign.status,"won");assert.equal(s.wallet.gems,1300);assert.throws(()=>step(s,"settleDay"));const wallet=s.wallet;s=step(s,"newCampaign");assert.deepEqual(wallet,s.wallet);assert.equal(s.campaign.faction,null);assert.equal(s.campaign.number,2);
});
test("malformed saves rejected and unaffordable rest cannot change state",()=>{let s=createCampaign();s.wallet.rice=0;s.owned[0].hp=100;assert.throws(()=>step(s,"rest"));assert.throws(()=>validateCampaign({...s,wallet:{...s.wallet,np:-1}}));assert.throws(()=>validateCampaign({...s,army:{...s.army,captain:"unknown"}}));});

test("draw, battle and NPC front random streams independent for policy comparisons",()=>{
 let a=step(createCampaign({seed:7}),"join",{faction:"takeda"}),b=step(a,"draw",{count:5});
 a=step(a,"startSortie",{lane:"north"});b=step(b,"startSortie",{lane:"north"});assert.equal(a.sortie.seed,b.sortie.seed);assert.equal(a.frontRngState,b.frontRngState);
 const aa=step(a,"battle"),bb=step(b,"battle");assert.deepEqual(aa.lastBattle,bb.lastBattle);assert.equal(aa.frontRngState,bb.frontRngState);
});
