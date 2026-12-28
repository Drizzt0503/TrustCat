import {test} from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createCampaign,campaignStep,validateCampaign} from "../src/campaign-v1.mjs";
import {cardById} from "../src/progression-v1.mjs";
import {simulateV3} from "../src/v3.mjs";
import {runPopulation,PLAYER_POLICIES,verifyPopulation} from "../src/simulated-players-v1.mjs";
const sqlite=await import("node:sqlite").catch(()=>null);
test("automatic population uses only reproducible normal player actions; restart, source labels, match and challenge", {skip:!sqlite,timeout:30000},async t=>{
 const {PlayerPvpStore,routePlayerPvp}=await import("../src/player-pvp-v1.mjs");
 const dir=await mkdtemp(join(tmpdir(),"trustcat-population-")),path=join(dir,"population.sqlite");
 let store=new PlayerPvpStore(path);t.after(async()=>{store.close();await rm(dir,{recursive:true,force:true});});
 const human=store.create({name:"真人研究者"});
 const run=runPopulation(store,{pool:"test",players:7,days:5,seed:12,publishEvery:2,spread:true});
 assert.equal(run.players,7);
 assert.equal(new Set(run.teams.map(t=>t.strategy)).size,Object.keys(PLAYER_POLICIES).length);
 assert.equal(new Set(run.teams.map(t=>t.ids.join(","))).size,7);
 assert.deepEqual(run.teams.map(t=>t.day),[2,3,4,5,6,2,3]);
 assert.ok(run.teams.every(t=>t.training>0&&t.owned>=6&&t.skills>0));
 const published=store.list(human);
 assert.equal(published.length,7);assert.ok(published.every(t=>t.kind==="simulated"&&PLAYER_POLICIES[t.strategy]));
 assert.deepEqual(store.authenticate("Bearer "+human.token).state,human.state);
 const replayAll=()=>{
  for(let i=1;i<=7;i++){
   const bot=store.simulatedPlayer("test",i);
   const logs=store.db.prepare("SELECT * FROM simulated_actions WHERE player_id=? ORDER BY revision").all(bot.id);
   let state=createCampaign({seed:bot.initialSeed,starter:bot.starter});
   assert.equal(logs.length,bot.revision);
   for(const [ix,row] of logs.entries()){
    assert.equal(row.revision,ix+1);
    const z=campaignStep(state,JSON.parse(row.action_json),{trace:false});assert.equal(z.event,row.event);
    assert.equal(z.battle?({0:"win",1:"loss"}[z.battle.result.winner]??"draw"):null,row.battle_outcome);state=z.state;
   }
   assert.deepEqual(state,bot.state);validateCampaign(state);
   const cards=state.army.ids.map(uid=>cardById(state.owned.find(u=>u.uid===uid).cardId));
   assert.equal(new Set(cards.map(c=>c.name)).size,cards.length);assert.ok(cards.length<=5&&cards.reduce((n,c)=>n+c.cost,0)<=10);
  }
 };
 replayAll();
 const firstIds=run.teams.map(t=>t.playerId);
 store.close();store=new PlayerPvpStore(path);
 const resumed=runPopulation(store,{pool:"test",players:7,days:1,seed:12});
 assert.deepEqual(resumed.teams.map(t=>t.playerId),firstIds);
 assert.deepEqual(resumed.teams.map(t=>t.day),[3,4,5,6,7,3,4]);replayAll();assert.equal(verifyPopulation(store,"test").players,7);
 assert.throws(()=>runPopulation(store,{pool:"test",players:7,days:0,seed:13}),/seed/);
 const req=(p,method="GET",data={})=>routePlayerPvp({store,method,url:new URL("http://localhost/api/player-pvp/"+p),authorization:"Bearer "+human.token,data,compute:async(mode,d)=>{assert.equal(mode,"battle");return simulateV3(d.scenario,{seed:d.seed,trace:d.trace});}});
 const matching=await req("match?kind=simulated");assert.equal(matching.team.kind,"simulated");assert.ok(matching.difference>=0);
 const z=await req("challenge","POST",{revision:0,snapshotId:matching.team.id});
 assert.equal(z.defenderSnapshotId,matching.team.id);
 assert.deepEqual(z.result,simulateV3(z.scenario,{seed:z.result.seed,trace:true}));
 assert.deepEqual(store.authenticate("Bearer "+human.token).state,human.state);
 assert.equal((await req("match?kind=human")).team,null);
});
