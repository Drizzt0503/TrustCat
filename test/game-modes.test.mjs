import {test} from "node:test";
import assert from "node:assert/strict";
import {createCampaign,validateCampaign,campaignStep} from "../src/campaign-v1.mjs";
import {modeBattle,modeScenario} from "../src/mode-battle-v1.mjs";
import {LANES} from "../data/campaign-v1.mjs";
const step=(s,type,extra={})=>campaignStep(s,{type,...extra},{trace:false}).state;
const cfg={ids:LANES[0].opponents[0][0],hp:600,skillSlots:1,riceCost:50,rewards:{win:{np:10,gems:1,orbs:2},loss:{np:5},draw:{np:8}}};
test("legacy save migration adds modes without touching existing campaign, army, streams or resources",()=>{
 const old=createCampaign({seed:4,starter:"tutorial"});delete old.modes;
 const next=validateCampaign(structuredClone(old));assert.equal(next.modes.version,1);
 const {modes,...rest}=next;assert.deepEqual(rest,old);assert.deepEqual(validateCampaign(next),next);
 assert.throws(()=>validateCampaign({...next,modes:{...modes,rngState:-1}}));
});
test("non-war adapter deterministic and isolated; trace changes presentation only",()=>{
 const a=createCampaign({seed:33,starter:"tutorial"}),b=structuredClone(a),before=structuredClone(a);
 const x=modeBattle(a,cfg,{trace:true}),y=modeBattle(b,cfg,{trace:false});
 assert.deepEqual(a,b);assert.deepEqual(x.summary,y.summary);assert.ok(x.result.events.length>0);assert.equal(y.result.events,undefined);
 for(const k of ["campaign","sortie","rngState","drawRngState","enhanceRngState","frontRngState","lastBattle","lastSortie","stats"])assert.deepEqual(a[k],before[k],k);
 assert.equal(a.wallet.rice,before.wallet.rice-50);assert.notEqual(a.modes.rngState,before.modes.rngState);
 assert.deepEqual(validateCampaign(a),a);
});
test("practice with full soldiers: no persistent wounds, merit, rewards or ultimate consumption",()=>{
 const s=createCampaign({seed:9,starter:"tutorial"});s.owned[0].hp=0;s.ultimateStock.醫心方=1;
 s.ultimateLoadout=[{name:"醫心方",caster:s.army.ids[0],linker:s.army.ids[1]}];const before=structuredClone(s);
 const x=modeBattle(s,{...cfg,persistHp:false,merit:false,countRewards:false,trackStats:false,useUltimates:false},{trace:true});
 assert.equal(x.result.initial.find(u=>u.side===0&&u.captain).hp,1000);
 for(const k of ["owned","ultimateStock","stats"])assert.deepEqual(s[k],before[k]);assert.equal(s.wallet.np,before.wallet.np);assert.equal(s.wallet.rice,before.wallet.rice-50);
});
test("persistent enemies keep positions and remaining HP; removed enemies do not resurrect",()=>{
 const s=createCampaign({starter:"tutorial"});const ids=cfg.ids,sc=modeScenario(s,{...cfg,hp:1200,enemyHp:{[ids[1]]:0,[ids[2]]:379}});
 assert.equal(sc.teams[1].units.length,ids.length-1);assert.ok(!sc.teams[1].units.some(u=>u.cardId===ids[1]));const u=sc.teams[1].units.find(u=>u.cardId===ids[2]);assert.equal(u.initialHp,379);assert.equal(u.maxHp,1200);
});
test("world day can progress without joining war; joined war cannot be bypassed",()=>{
 let s=createCampaign({seed:2});s=step(s,"upgradeVillage",{id:"hall"});s=step(s,"advanceWorldDay");assert.equal(s.worldDay,2);assert.equal(s.campaign.day,1);assert.equal(s.village.levels.hall,2);
 s=step(s,"join",{faction:"takeda"});assert.throws(()=>step(s,"advanceWorldDay"),/合戰/);s=step(s,"settleDay");assert.equal(s.worldDay,3);
});
