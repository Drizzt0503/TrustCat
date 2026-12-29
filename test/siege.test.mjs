import {test} from "node:test";
import assert from "node:assert/strict";
import {createCampaign,campaignStep,validateCampaign} from "../src/campaign-v1.mjs";
import {siegeView,siegeRice,siegeTrapQuote,SIEGE_CATALOG} from "../src/siege-v1.mjs";
import {simulateV3} from "../src/v3.mjs";
import {validateV3} from "../src/skill-schema-v3.mjs";
import {cardById} from "../src/progression-v1.mjs";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const sqlite=await import("node:sqlite").catch(()=>null);
const doStep=(s,type,extras={},trace=true)=>campaignStep(s,{type,...extras},{trace});
function begin(side="attack",castle="azuchi",seed=42){let s=createCampaign({seed,starter:"tutorial",rules:{startRice:20000}});s=doStep(s,"siegeOpen",{castle}).state;return doStep(s,"siegeStart",{side,start:0}).state;}
test("siege migration and 10v10, fixed duration, three days and 3/9 participation cap",()=>{
 const old=createCampaign({seed:12});delete old.modes.siege;const next=validateCampaign(old);assert.equal(next.modes.siege.status,"idle");
 let s=doStep(next,"siegeOpen",{castle:"odawara"}).state;
 for(let day=1;day<=3;day++){for(let i=0;i<3;i++){
  s=doStep(s,"siegeStart",{side:i%2?"defend":"attack"}).state;const m=s.modes.siege.match;
  assert.equal(m.bots.length,19);assert.equal(m.bots.filter(b=>b.side===m.side).length,9);
  assert.throws(()=>doStep(s,"siegeStart",{side:"attack"}),/未結束/);assert.throws(()=>doStep(s,"draw"),/攻城戰進行中/);
  assert.throws(()=>doStep(s,"siegeNextDay"),/先完成/);s=doStep(s,"siegeAbandon").state;
 }assert.throws(()=>doStep(s,"siegeStart",{side:"attack"}),/上限/);s=doStep(s,"siegeNextDay").state;}
 assert.equal(s.modes.siege.status,"completed");assert.equal(s.modes.siege.rounds.length,9);assert.equal(s.modes.siege.totalPoints,0);assert.equal(s.modes.siege.eventReward.gems,0);assert.throws(()=>doStep(s,"siegeNextDay"),/先完成/);
});
test("movement uses shortest legal grid, start teleport, adjacent gate, actual persistent HP and no attack rice; trace parity",()=>{
 let s=begin();const m=s.modes.siege.match;assert.equal(m.playerPos,64);assert.throws(()=>doStep(s,"siegeGate",{gate:"g1"}),/接近/);
 assert.throws(()=>doStep(s,"siegeMove",{to:46}),/路線/); // closed g1
 s=doStep(s,"siegeChooseStart",{start:2}).state;assert.equal(s.modes.siege.match.playerPos,70);assert.equal(s.modes.siege.match.minute,0);s=doStep(s,"siegeChooseStart",{start:0}).state;
 // Controlled isolated player encounter: bots are recovering, match roster still 10v10.
 s.modes.siege.match.bots.forEach(b=>b.cooldown=2);
 s=doStep(s,"siegeMove",{to:55}).state;const before=structuredClone(s);
 assert.equal(s.modes.siege.match.minute,1);assert.ok(siegeView(s).gates.find(g=>g.id==="g1").attackable);
 const a=doStep(s,"siegeGate",{gate:"g1"}),b=doStep(s,"siegeGate",{gate:"g1"},false);
 assert.deepEqual(a.state,b.state);assert.deepEqual(a.battle.summary,b.battle.summary);assert.deepEqual(a.battle.result,simulateV3(a.battle.scenario,{seed:a.battle.result.seed,trace:true}));
 assert.equal(a.battle.summary.cost,0);assert.equal(a.state.wallet.rice,before.wallet.rice);
 for(const u of a.battle.result.metrics.filter(x=>x.side===1))assert.equal(a.state.modes.siege.match.gates.g1.hp[u.cardId],u.hp);
});
test("main gate keeps observed 12000/8000 HP, NPC cost exception is confined to v3 siege; victory ends immediately",()=>{
 let s=begin();const m=s.modes.siege.match;for(const k of ["g1","g2","g3"])m.gates[k].captured=true;
 m.playerPos=22;m.bots.forEach(b=>b.cooldown=2);const z=doStep(s,"siegeGate",{gate:"main"});
 assert.equal(z.battle.scenario.teams[1].units[0].maxHp,12000);assert.equal(z.battle.scenario.teams[1].units.reduce((n,u)=>n+u.cost,0),11);
 const outside=structuredClone(z.battle.scenario);delete outside.siegeGate;assert.throws(()=>validateV3(outside),/maxHp|Cost/);
 // Near-defeated boss fixture tests victory and one-time credit independently of balance.
 s=begin();const h=s.modes.siege.match;for(const k of ["g1","g2","g3"])h.gates[k].captured=true;
 h.playerPos=22;h.bots.forEach(b=>b.cooldown=2);h.gates.main.hp=Object.fromEntries(Object.keys(h.gates.main.hp).map(id=>[id,id==="1003"?1:0]));
 const a=doStep(s,"siegeGate",{gate:"main"});assert.equal(a.state.modes.siege.match.winner,"attack");assert.equal(a.state.modes.siege.match.status,"finished");assert.equal(a.state.modes.siege.rounds.length,1);assert.equal(a.state.modes.siege.match.gates.main.captured,true);
 assert.throws(()=>doStep(a.state,"siegeWait"),/尚未/);
});
test("defend costs one-third, traps use reserve type/merit, time-out means defender victory",()=>{
 let s=begin("defend");const m=s.modes.siege.match;const reserve=s.owned.find(u=>!s.army.ids.includes(u.uid)&&cardById(u.cardId).type==="infantry");
 assert.ok(reserve);assert.throws(()=>siegeTrapQuote(s,reserve.uid,46),/不可/);assert.throws(()=>siegeTrapQuote(s,s.army.ids[0],39),/未出戰/);
 const pos=38,q=siegeTrapQuote(s,reserve.uid,pos),rice=s.wallet.rice;s=doStep(s,"siegeTrap",{uid:reserve.uid,pos}).state;assert.equal(s.wallet.rice,rice-q.cost);assert.throws(()=>siegeTrapQuote(s,reserve.uid,pos),/配置|冷卻/);
 const x=s.modes.siege.match;x.playerPos=58;x.bots.forEach(b=>{b.cooldown=2;if(b.side==="attack"&&b.home===67){b.cooldown=0;b.pos=58;b.hp=Object.fromEntries(b.team.units.map(u=>[u.cardId,u.maxHp]));}});
 const cost=siegeRice(s),prev=s.wallet.rice,b=doStep(s,"siegeWait");assert.ok(b.battle);assert.equal(b.battle.summary.cost,cost);assert.equal(b.state.wallet.rice,prev-cost);
 s=b.state;s.modes.siege.match.minute=39;s.modes.siege.match.gates.main.captured=false;
 const a=doStep(s,"siegeWait");assert.equal(a.state.modes.siege.match.minute,40);assert.equal(a.state.modes.siege.match.winner,"defend");
});
// Regression: an AI regiment that has just defeated the player must not
// fight again in the same minute. Use the real engine, not mocked outcomes.
for(const side of ["attack","defend"])for(const action of ["siegeWait","siegeMove"]){
 test(`one engagement per regiment per minute: ${side} ${action}`,()=>{
  let s=begin(side),m=s.modes.siege.match;m.minute=10;m.traps=[];
  const moving=action==="siegeMove",to=side==="attack"?55:56;
  m.playerPos=moving?(side==="attack"?64:57):to;
  for(const u of s.owned.filter(u=>s.army.ids.includes(u.uid)))u.hp=1;
  for(const b of m.bots)b.cooldown=2;
  const a=m.bots.find(b=>b.side==="attack"),d=m.bots.find(b=>b.side==="defend");
  a.cooldown=0;a.pos=55;d.cooldown=0;d.pos=side==="attack"?55:56;
  const rival=side==="attack"?d:a;
  const z=doStep(s,action,moving?{to}:{}),after=z.state.modes.siege.match,
   foe=after.bots.find(b=>b.id===rival.id),other=after.bots.find(b=>b.id===(side==="attack"?a:d).id);
  assert.equal(after.minute,11);assert.equal(z.battle.summary.siege.minute,after.minute);
  assert.equal(z.battle.summary.outcome,"loss");assert.equal(after.points,10);
  assert.equal(foe.points,30);assert.equal(foe.cooldown,0);
  assert.equal(other.points,side==="attack"?10:0);
  for(const u of z.battle.result.metrics.filter(x=>x.side===1))assert.equal(foe.hp[u.cardId],u.hp);
  assert.ok(foe.hp[foe.team.units.find(u=>u.captain).cardId]>0);
  assert.deepEqual(z.battle.result,simulateV3(z.battle.scenario,{seed:z.battle.result.seed,trace:true}));
  assert.deepEqual(z.state,doStep(s,action,moving?{to}:{},false).state);
  // A new minute clears the engagement set: the surviving attacker
  // can fight the gate or another defender again.
  if(side==="defend"){
   const next=doStep(z.state,"siegeWait").state.modes.siege.match;
   assert.equal(next.minute,12);assert.ok(next.bots.find(b=>b.id===foe.id).points>foe.points);
  }
 });
}
test("actual SQLite HTTP: 19 distinct locked snapshots, formal player collision replay, no defender state mutations",{skip:!sqlite,timeout:30000},async t=>{
 const {PlayerPvpStore}=await import("../src/player-pvp-v1.mjs");const dir=await mkdtemp(join(tmpdir(),"trustcat-siege-")),db=join(dir,"players.sqlite"),store=new PlayerPvpStore(db),p=store.create({name:"攻城實測"},42);
 const defenders=[];for(let i=0;i<19;i++){const a=store.create({name:"快照 "+i},i+1);store.publish(a,a.revision);defenders.push(a);}store.close();
 const child=spawn(process.execPath,["src/server.mjs","--player-db",db,"--port","18783"],{stdio:["ignore","pipe","pipe"]});t.after(async()=>{child.kill();await once(child,"exit");await rm(dir,{recursive:true,force:true});});await once(child.stdout,"data");
 const base="http://127.0.0.1:18783/api",api=async(path,body,token=p.token)=>{const r=await fetch(base+path,{method:body===undefined?"GET":"POST",headers:{Authorization:"Bearer "+token,...(body===undefined?{}:{"Content-Type":"application/json"})},body:body===undefined?undefined:JSON.stringify(body)});const z=await r.json();assert.ok(r.ok,JSON.stringify(z));return z;};
 const catalog=await api("/modes/catalog");assert.equal(catalog.siege.rules.minutes,40);
 let revision=0,state=p.state;async function action(type,extra={},trace=false){const z=await api("/player-pvp/action",{revision,action:{type,...extra},trace});revision=z.revision;state=z.state;return z;}
 await action("siegeOpen",{castle:"azuchi"});await action("siegeStart",{side:"defend"});const m=state.modes.siege.match;
 assert.equal(m.bots.length,19);assert.equal(new Set(m.bots.map(b=>b.snapshot.playerId)).size,19);assert.ok(m.bots.every(b=>b.snapshot.playerId!==p.id));
 // Withdrawal leaves the live match's materialized snapshot unchanged.
 await api("/player-pvp/withdraw",{},defenders[0].token);
 let z=await action("siegeMove",{to:58});for(let i=0;i<12&&!z.snapshotReports?.length&&state.modes.siege.match.status==="active";i++){
  const mm=state.modes.siege.match;if(state.army.ids.some(id=>state.owned.find(u=>u.uid===id).hp<100)){z=await action("siegeHeal");}
  else if(mm.playerPos!==58){z=await action("siegeMove",{to:58});}else z=await action("siegeWait",{minutes:1});
 }
 assert.ok(z.snapshotReports?.length,JSON.stringify(z.event));const report=await api("/player-pvp/replay/"+z.snapshotReports[0].id);assert.equal(report.mode,"siege");assert.ok(report.result.events.length>0);assert.deepEqual(report.result,simulateV3(report.scenario,{seed:report.result.seed,trace:true}));
 for(const d of defenders){const actual=await api("/player-pvp/me",undefined,d.token);assert.equal(actual.revision,d.revision);assert.deepEqual(actual.state,d.state);}
});
