import {test} from "node:test";
import assert from "node:assert/strict";
import {makeScenario,simulateV2,batchV2,validate} from "../src/v2.mjs";
import {CARDS,SKILLS,TYPES,CATALOG_SUMMARY,SOURCES} from "../data/cards.mjs";
test("early roster cards, all equipped skills implemented, original cost/values retained",()=>{
 assert.equal(CARDS.length,287);assert.ok(Object.keys(SKILLS).length>=50);
 for(const c of CARDS)for(const k of c.skills)assert.ok(SKILLS[k]);
 const c=CARDS.find(x=>x.id==="1003");assert.deepEqual([c.attack,c.defense,c.speed,c.virtue,c.strategy,c.cost],[96,91,87,62,83,3]);
 const s=makeScenario();assert.equal(s.teams[0].units.reduce((n,u)=>n+u.cost,0),10);assert.equal(TYPES.cavalry.move,4);assert.equal(TYPES.ranged.range,2);
});
test("v2 pure deterministic trace and headless parity",()=>{
 const s=makeScenario({enemy:2}),before=JSON.stringify(s);
 const r=simulateV2(s,{seed:42});assert.deepEqual(r,simulateV2(s,{seed:42}));assert.equal(JSON.stringify(s),before);
 const {events,initial,board,...summary}=r;assert.deepEqual(summary,simulateV2(s,{seed:42,trace:false}));assert.equal(events.at(-1).kind,"end");
});
test("fixed seed real play outcomes and formation order matters",()=>{
 assert.equal(simulateV2(makeScenario(),{seed:42,trace:false}).winner,0);
 assert.equal(simulateV2(makeScenario({enemy:2}),{seed:42,trace:false}).winner,1);
 const s=makeScenario({enemy:2,formation:"offense",team:["1003","3015","2003","3034"]});
 assert.equal(simulateV2(s,{seed:42,trace:false}).winner,1);
 const t=makeScenario({enemy:2,formation:"offense",team:["1003","2003","3034","3015"]});
 assert.equal(simulateV2(t,{seed:42,trace:false}).winner,0);
});
test("valid movement, no live overlap, HP bounds across 4 stages and 10 seeds",()=>{
 for(let enemy=0;enemy<4;enemy++)for(let seed=0;seed<10;seed++){
  const s=makeScenario({enemy}),r=simulateV2(s,{seed});const blocked=new Set(s.board.tiles.filter(t=>t.kind==="blocked").map(t=>t.x+","+t.y));
  for(const e of r.events){const cells=new Set();for(const u of e.state){assert.ok(u.hp>=0&&u.hp<=u.maxHp);if(u.hp>0){const k=u.x+","+u.y;assert.ok(!cells.has(k)&&!blocked.has(k));cells.add(k);}}
   if(e.kind==="move"){let p=e.from;for(const n of e.path){assert.equal(Math.abs(n.x-p.x)+Math.abs(n.y-p.y),1);assert.ok(!blocked.has(n.x+","+n.y));p=n;}}
  }
 }
});
test("batch parity, cost and invalid position validation",()=>{
 const s=makeScenario(),b=batchV2(s,{seed:10,count:15});for(const o of b.outcomes)assert.equal(o.winner,simulateV2(s,{seed:o.seed,trace:false}).winner);
 assert.equal(b.wins[0]+b.wins[1]+b.draws,b.count);
 const t=makeScenario();t.teams[0].units[0].cost=9;assert.throws(()=>validate(t),/Cost/);
 const z=makeScenario();Object.assign(z.teams[0].units[0],{x:z.teams[0].units[1].x,y:z.teams[0].units[1].y});assert.throws(()=>validate(z),/起點/);
});
test("skill probability=0 disables active skills, 1 forces eligible skills",()=>{
 const s=makeScenario();
 for(const def of Object.values(s.skillDefinitions))if(def.chance!==undefined)def.chance=0;
 const a=simulateV2(s,{seed:42,trace:false});assert.equal(a.metrics.reduce((n,m)=>n+m.skillActivations,0),0);
 s.skillDefinitions["三段射擊"].chance=1;
 const b=simulateV2(s,{seed:42,trace:false});assert.ok(b.metrics.find(m=>m.cardId==="1003").skillCounts["三段射擊"]>0);
});

test("entire early catalog valid with unique IDs and explicit source coverage",()=>{
 assert.equal(new Set(CARDS.map(c=>c.id)).size,287);
 assert.equal(CARDS.filter(c=>c.rarity==="極").length,23);
 assert.deepEqual(CARDS.reduce((m,c)=>(m[c.rarity]=(m[c.rarity]??0)+1,m),{}),{"極":23,"稀":53,"珍":109,"普":91,"寶":11});
 assert.equal(CATALOG_SUMMARY.cardsWithKnownSkills,CARDS.length);assert.equal(CATALOG_SUMMARY.cardsMissingSkillData,0);
 for(const c of CARDS){
  assert.ok(c.cost>=1&&c.cost<=4);assert.ok(c.skills.length<=3);
  for(const k of c.skills)assert.ok(c.availableSkills.includes(k));
  for(const k of c.learnableSkills){assert.ok(SOURCES[k.source],c.id+" "+k.source);assert.equal(k.status==="pending",!SKILLS[k.name]);}
  if(!c.learnableSkills.length)assert.equal(c.skills.length,0);
 }
 const m=CARDS.find(c=>c.id==="1021");assert.deepEqual([m.attack,m.defense,m.speed,m.virtue,m.strategy,m.cost],[100,90,94,94,92,4]);
 const f=CARDS.find(c=>c.id==="4002");assert.equal(f.name,"井伊直政");
});
test("all 287 cards actually play headlessly; 4 stages sampled with seeded replay parity",()=>{
 for(let i=0;i<CARDS.length;i++){
  const c=CARDS[i],s=makeScenario({team:[c.id],enemy:i%4});
  assert.equal(s.teams[0].units[0].cardId,c.id);
  const r=simulateV2(s,{seed:i+1,trace:false});
  assert.ok(r.metrics.some(m=>m.id==="a"+c.id));assert.ok([null,0,1].includes(r.winner));
  if(i%50===0){const {events,initial,board,...only}=simulateV2(s,{seed:i+1});assert.deepEqual(only,r);}
 }
});
test("new selectable learned skills respect 3-slot cap; pending skills are rejected",()=>{
 const c=CARDS.find(c=>c.availableSkills.length>3);
 assert.ok(c);
 const extra=c.availableSkills.find(n=>!c.skills.includes(n));
 const s=makeScenario({team:[c.id],loadouts:{[c.id]:[extra]}});
 assert.deepEqual(s.teams[0].units[0].skills,[extra]);
 assert.throws(()=>makeScenario({team:[c.id],loadouts:{[c.id]:c.availableSkills.slice(0,4)}}),/技能/);
 assert.throws(()=>makeScenario({team:[c.id],loadouts:{[c.id]:["伏兵"]}}),/技能/);
});
