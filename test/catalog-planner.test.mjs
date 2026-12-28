import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {FC2_CARDS,FC2_SKILLS} from "../data/fc2-profile-v1.mjs";
import {FC2_CURVES} from "../data/fc2-card-data-v1.mjs";
import {ELEMENTS,ATTRIBUTE} from "../data/campaign-v1.mjs";
import {createCampaign,validateCampaign,campaignStep} from "../src/campaign-v1.mjs";
import {trainingQuote,cardById,LEVEL_SKILLS,createOwned} from "../src/progression-v1.mjs";
import {catalogCards,catalogCard,cardGrowth,blankPlan,memberFromCard,validatePlan,evaluatePlan,transferableTo} from "../src/catalog-planner-v1.mjs";
const make=(s,id,uid=null)=>{const p=blankPlan();p.members=[memberFromCard(s,id,uid)];p.captain=id;return p;};
test("all 287 archived growth tables show exact per-cell provenance, not false certainty",()=>{
 const evidence=JSON.parse(readFileSync("docs/audits/fc2-v012/growth-curves.json","utf8"));
 const counts={J:0,Z:0,E:0,C:0},keys={J:"jp-individual-observed",Z:"zh-individual-observed",C:"corrected-large-transcription-outlier"};
 assert.equal(catalogCards().length,287);
 for(const c of FC2_CARDS){const growth=cardGrowth(c.id);for(const e of ELEMENTS){
  const g=growth[e],src=evidence[c.id][ATTRIBUTE[e]];assert.deepEqual(g.levels.map(x=>x.value),FC2_CURVES[c.id][ATTRIBUTE[e]]);assert.equal(g.max,g.levels.at(-1).value);
  for(const x of g.levels){counts[x.evidence]++;assert.equal(x.value,src.observedPreferredLevels[x.level]);if(x.evidence==="E")assert.match(src.observedPreferredProvenance[x.level],/^inferred-from-common-growth-model/);else assert.equal(src.observedPreferredProvenance[x.level],keys[x.evidence]);}
 }}
 assert.deepEqual(counts,{J:26782,Z:80,E:3268,C:5});
});
test("collection filters distinguish same name card editions and missing cards",()=>{
 const s=createCampaign({seed:42}),owned=catalogCards(s,{collection:"owned"}),missing=catalogCards(s,{collection:"missing"});
 assert.equal(owned.length,new Set(s.owned.map(u=>u.cardId)).size);
 assert.equal(owned.length+missing.length,287);
 assert.ok(owned.every(c=>c.ownedCount>0)&&missing.every(c=>c.ownedCount===0));
 assert.equal(catalogCards(s,{query:"1001"})[0].id,"1001");
 assert.equal(catalogCard("5009",s).nativeSkills.find(n=>n.name==="侍筒").training,"火4空4");
 assert.equal(catalogCard("1001",s).owned.length,0);
 assert.equal(transferableTo("1001","侍筒"),false);assert.equal(transferableTo("5009","侍筒"),true);assert.equal(transferableTo("5009","二天一流"),false);
 assert.ok(catalogCard("1001").transfers.every(n=>transferableTo("1001",n.name)));
});
test("goal boundaries, cost, captain, no overwriting or invalid levels",()=>{
 const s=createCampaign(),p=make(s,"1001");
 assert.deepEqual(validatePlan(p),p);
 const invalid=(f,pattern)=>{const q=structuredClone(p);f(q);assert.throws(()=>validatePlan(q),pattern);};
 invalid(q=>q.members[0].training.地=4,/擅長/);
 invalid(q=>q.members[0].training=Object.fromEntries(ELEMENTS.map(e=>[e,20])),/器量/);
 invalid(q=>q.members[0].training.火=21,/數值/);
 invalid(q=>q.captain="1002",/主將/);
 invalid(q=>q.members.push(memberFromCard(s,"1001")),/同名/);
 const dup=FC2_CARDS.find(c=>FC2_CARDS.some(x=>x.name===c.name&&x.id!==c.id)),dup2=FC2_CARDS.find(c=>c.name===dup.name&&c.id!==dup.id);
 const same=make(s,dup.id);same.members.push(memberFromCard(s,dup2.id));assert.throws(()=>validatePlan(same),/同名/);
 invalid(q=>q.members.push(...["1002","1003","1004"].map(id=>memberFromCard(s,id))),/Cost/);
 invalid(q=>q.members.push(...["3001","3002","3003","3004","3005"].map(id=>memberFromCard(s,id))),/五名/);
 invalid(q=>q.members[0].skillGoals=[{name:"越後之龍",level:2}],/等級/);
 invalid(q=>q.members[0].skillGoals=Array.from({length:11},()=>({name:"必殺",level:1})),/10個/);
 invalid(q=>q.members[0].active=["守護"],/Active/);
 invalid(q=>{q.members[0].skillGoals=["守護","治療","活法","必殺"].map(name=>({name,level:1}));q.members[0].active=q.members[0].skillGoals.map(g=>g.name);},/Active/);
});
test("training estimate matches core training costs, prospective skill capacity, shortages and facility gates without state mutation",()=>{
 let s=createCampaign({seed:42});
 const u=s.owned[0],c=cardById(u.cardId);
 const p=make(s,c.id,u.uid);
 p.members[0].training={火:0,地:0,風:0,水:0,空:0};p.members[0].training[c.element]=20;
 const before=structuredClone(s);
 const r=evaluatePlan(s,p),quote=trainingQuote(s,u,c.element,20);
 assert.deepEqual(s,before);
 assert.deepEqual(r.summary.orbs,quote.orbs);assert.deepEqual(r.summary.originalOrbs,quote.originalOrbs);assert.equal(r.summary.trainingNP,quote.np);
 assert.equal(r.members[0].facilities[0].requiredFacilityLevel,9);
 assert.ok(Object.values(r.summary.shortfall).some(n=>n>0));
 let q=make(s,"1001");q.members[0].training={火:20,地:20,風:20,水:10,空:10};
 let m=evaluatePlan(s,q).members[0];assert.equal(m.capacity.required,80);assert.equal(m.capacity.additional,30);assert.equal(m.ownedCount,0);
 const transfer=make(s,"5009");transfer.members[0].skillGoals=[{name:"侍筒",level:1}];transfer.members[0].active=["侍筒"];transfer.members[0].training={火:4,地:0,風:0,水:0,空:4};
 m=evaluatePlan(s,transfer).members[0];assert.equal(m.skills[0].nativeLevel,1);assert.match(m.skills[0].status,/預計原生達成/);
 transfer.members[0].training.火=0;m=evaluatePlan(s,transfer).members[0];assert.equal(m.skills[0].nativeLevel,0);assert.match(m.skills[0].status,/需要傳授/);assert.deepEqual(m.skills[0].missingNative,[["火",4]]);
 // A valid 10-item desired skill list still may collide with permanent existing and auto-native learning.
 const taught=s.owned[0];taught.learnedExtra={...taught.learnedExtra};
 const names=Object.keys(FC2_SKILLS).filter(n=>n!=="禁錮"&&FC2_SKILLS[n].trigger!=="pending"&&!taught.skillBook.includes(n)).slice(0,8);
 for(const n of names){taught.learnedExtra[n]=1;taught.skillBook.push(n);}
 s=validateCampaign(s);
 const current=s.owned[0],plan=make(s,current.cardId,current.uid);
 plan.members[0].skillGoals=Object.keys(FC2_SKILLS).filter(n=>n!=="禁錮"&&FC2_SKILLS[n].trigger!=="pending"&&!current.skillBook.includes(n)).slice(0,10).map(name=>({name,level:1}));plan.members[0].active=[];
 m=evaluatePlan(s,plan).members[0];assert.equal(m.book.overLimit,true);assert.ok(m.warnings.some(w=>w.includes("技能庫")));
});
test("verified exact actual cost for sequential legal training and remaining estimate after real action",()=>{
 let s=createCampaign({seed:17});const unit=s.owned[0],e=cardById(unit.cardId).element,plan=make(s,unit.cardId,unit.uid);plan.members[0].training[e]=3;
 const before=evaluatePlan(s,plan),next=campaignStep(s,{type:"train",uid:unit.uid,element:e}).state,after=evaluatePlan(next,plan);
 for(const k of ELEMENTS)assert.equal(before.summary.orbs[k]-after.summary.orbs[k],s.wallet.orbs[k]-next.wallet.orbs[k]);
 assert.equal(before.summary.trainingNP-after.summary.trainingNP,next.wallet.np-s.wallet.np);
 assert.equal(after.summary.trainingLevels,2);
});
test("actual HTTP planner catalog and pure plan quote endpoints", {timeout:15000},async t=>{
 const child=spawn(process.execPath,["src/server.mjs","--port","18785"],{stdio:["ignore","pipe","pipe"]});
 t.after(async()=>{child.kill();await once(child,"exit");});await once(child.stdout,"data");
 const base="http://127.0.0.1:18785";
 const get=async path=>{const r=await fetch(base+path);assert.equal(r.status,200);return r.json();};
 const post=body=>fetch(base+"/api/catalog/plan",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
 const cat=await get("/api/catalog/planner");assert.equal(cat.cards.length,287);
 const card=await get("/api/catalog/planner/1001");assert.equal(card.growth.火.levels.length,21);assert.equal(card.drawProbability,null);
 assert.equal((await fetch(base+"/api/catalog/planner/fake")).status,400);
 const state=createCampaign({seed:10}),plan=make(state,"1001"),r=await post({state,plan});
 assert.equal(r.status,200);assert.deepEqual(await r.json(),evaluatePlan(state,plan));
 assert.equal((await post({state,plan:{...plan,captain:null}})).status,400);
});
