import {test} from "node:test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {campaignStep,sortieRice} from "../src/campaign-v1.mjs";
import {cardById} from "../src/progression-v1.mjs";
import {leagueRice,themePass,leagueReward,leagueStandings} from "../src/league-v1.mjs";
import {LEAGUE_THEMES} from "../data/league-v1.mjs";
import {snapshotNamedSlot,DUEL_CATALOG} from "../src/duel-v1.mjs";
import {simulateV3} from "../src/v3.mjs";
import {snapshotEnemy} from "../src/snapshot-team-v1.mjs";
const sqlite=await import("node:sqlite").catch(()=>null);
const clone=structuredClone;
const startFixture=async(t,port,prepare)=>{
 const {PlayerPvpStore}=await import("../src/player-pvp-v1.mjs");
 const path=await mkdtemp(join(tmpdir(),"trustcat-formal-")),db=join(path,"players.sqlite"),store=new PlayerPvpStore(db);
 const fixture=prepare(store);store.close();let child;
 const stop=async()=>{if(child&&!child.killed){child.kill();await once(child,"exit");}};
 const start=async()=>{child=spawn(process.execPath,["src/server.mjs","--port",String(port),"--player-db",db],{stdio:["ignore","pipe","pipe"]});await once(child.stdout,"data");};
 t.after(async()=>{await stop();await rm(path,{recursive:true,force:true});});await start();
 const base="http://127.0.0.1:"+port+"/api/player-pvp/";
 const req=(p,path,body)=>fetch(base+path,{method:body===undefined?"GET":"POST",headers:{Authorization:"Bearer "+p.token,...(body===undefined?{}:{"Content-Type":"application/json"})},body:body===undefined?undefined:JSON.stringify(body)});
 const ok=async(p,path,body)=>{const r=await req(p,path,body),z=await r.json();assert.equal(r.status,200,JSON.stringify(z));return z;};
 const act=async(p,action,trace=true,extra={})=>{const z=await ok(p,"action",{revision:p.revision,action,trace,...extra});assert.equal(z.revision,p.revision+1);p.revision=z.revision;p.state=z.state;return z;};
 return {...fixture,start,stop,req,ok,act};
};
const hps=s=>s.owned.map(x=>[x.uid,x.hp]);
const merits=s=>s.owned.map(x=>[x.uid,x.merit]);
async function verifyReport(ok,p,z,snapshot,mode){
 assert.equal(z.snapshotReports.length,1);
 assert.equal(z.snapshotReports[0].defenderSnapshotId,snapshot.id);
 assert.equal(z.snapshotReports[0].mode,mode);
 assert.equal(z.battle.summary.opponentSnapshot.id,snapshot.id);
 const record=await ok(p,"replay/"+z.snapshotReports[0].id);
 assert.equal(record.mode,mode);assert.equal(record.attackerRevision,p.revision-1);
 assert.deepEqual(record.scenario,z.battle.scenario);
 assert.deepEqual(record.scenario.teams[1],snapshotEnemy(record.scenario,snapshot));
 assert.deepEqual(record.result,simulateV3(record.scenario,{seed:record.result.seed,trace:true}));
 assert.deepEqual(record.summary,z.battle.summary);
 return record;
}

test("formal HTTP national/named and league: trusted selection, unchanged economy, eligible locked roster survives republish and restart",{skip:!sqlite,timeout:45000},async t=>{
 const {a,b,c,other,start,stop,req,ok,act}=await startFixture(t,18773,store=>({
  a:store.create({name:"玩家A"},42),b:store.create({name:"場所合格"},1),c:store.create({name:"場所不合格"},2),other:store.create({name:"旁觀"},7)
 }));
 const bo=b.state.owned[0],e=cardById(bo.cardId).element;
 await act(b,{type:"train",uid:bo.uid,element:e,levels:4});
 await act(b,{type:"craftUltimate",name:"醫心方",count:1});
 await act(b,{type:"equipUltimate",name:"醫心方",caster:bo.uid,linker:b.state.army.ids[1]});
 const eligible=await ok(b,"publish",{revision:b.revision});
 await act(c,{type:"draw",count:10});const rare=c.state.owned.find(u=>cardById(u.cardId).rarity==="極");assert.ok(rare);
 const second=c.state.owned[0];await act(c,{type:"setArmy",ids:[rare.uid,second.uid],captain:rare.uid,formation:"offense"});
 const ineligible=await ok(c,"publish",{revision:c.revision});
 await ok(a,"publish",{revision:a.revision}); // own snapshot must never be selected
 const ownBefore=clone(a.state),bBefore=await ok(b,"me"),cBefore=await ok(c,"me");
 const preview=await ok(a,"formal");assert.ok([eligible.id,ineligible.id].includes(preview.national.id));
 assert.equal((await req(a,"action",{revision:a.revision,action:{type:"duelNational",snapshotId:eligible.id}})).status,400);
 const national=await act(a,{type:"duelNational"},false,{formal:{national:{team:{units:[]}}},state:{wallet:{gems:99999}}});
 const actual=preview.national;
 assert.equal(national.battle.result.events,undefined);assert.deepEqual(hps(a.state),hps(ownBefore));assert.deepEqual(a.state.ultimateStock,ownBefore.ultimateStock);
 assert.equal(a.state.wallet.rice,ownBefore.wallet.rice-50);assert.equal(a.state.wallet.gems,ownBefore.wallet.gems);
 assert.equal(a.state.wallet.np,ownBefore.wallet.np+national.battle.summary.npReward);
 assert.equal(a.state.modes.duel.fame,ownBefore.modes.duel.fame+national.battle.summary.fameChange);
 const nationRecord=await verifyReport(ok,a,national,actual,"national");
 assert.equal((await req(other,"replay/"+nationRecord.id)).status,404);
 assert.deepEqual(await ok(b,"me"),bBefore);assert.deepEqual(await ok(c,"me"),cBefore);
 const beforeNamed=clone(a.state),namedFee=snapshotNamedSlot(eligible.playerId).titleLevel*DUEL_CATALOG.rules.nonfriendNPPerTitle;
 const named=await act(a,{type:"duelNamed",snapshotId:eligible.id,opponent:DUEL_CATALOG.opponents.find(o=>o.friend).id});
 assert.equal(named.battle.summary.npCost,namedFee);assert.equal(a.state.wallet.np,beforeNamed.wallet.np-namedFee);assert.equal(a.state.wallet.rice,beforeNamed.wallet.rice-50);
 assert.equal(a.state.modes.duel.fame,beforeNamed.modes.duel.fame);assert.deepEqual(hps(a.state),hps(beforeNamed));assert.deepEqual(merits(a.state),merits(beforeNamed));
 await verifyReport(ok,a,named,eligible,"named");
 // PVE unaffected even with a nonempty pool.
 const beforeBandit=clone(a.state),localBandit=campaignStep(beforeBandit,{type:"banditFight",star:1},{trace:true});
 const bandit=await act(a,{type:"banditFight",star:1});assert.equal(bandit.snapshotReports,undefined);assert.deepEqual(bandit.state,localBandit.state);assert.deepEqual(bandit.battle,localBandit.battle);
 await act(a,{type:"harvest"});await act(a,{type:"leagueJoin"});
 const league=await ok(a,"formal"),slots=league.league.slots;assert.equal(slots.length,19);assert.equal(slots.filter(Boolean).length,1);assert.equal(slots[0].id,eligible.id);assert.equal(league.league.locked,true);
 for(const x of slots.filter(Boolean))assert.ok(themePass(LEAGUE_THEMES[0],x.team.units.map(u=>cardById(u.cardId)),cardById(x.team.units.find(u=>u.captain).cardId)));
 assert.equal((await req(a,"action",{revision:a.revision,action:{type:"duelNational"}})).status,400);
 // A withdrawal applies to future rosters. Existing three-day contest retains frozen team.
 await ok(b,"withdraw",{});await stop();await start();
 assert.deepEqual((await ok(a,"formal")).league.slots,slots);
 for(let day=1;day<=3;day++){
  for(let fight=0;fight<5;fight++){
   const old=clone(a.state),cost=leagueRice(old);
   if(old.wallet.rice<cost){await act(a,{type:"advanceWorldDay"});await act(a,{type:"harvest"});}
   const b0=clone(a.state),z=await act(a,{type:"leagueFight"});
   assert.equal(a.state.wallet.rice,b0.wallet.rice-leagueRice(b0));assert.deepEqual(hps(a.state),hps(b0));assert.deepEqual(merits(a.state),merits(b0));
   assert.deepEqual(a.state.ultimateStock,b0.ultimateStock);assert.equal(a.state.modes.league.today.played,fight+1);
   if(fight===0)await verifyReport(ok,a,z,eligible,"league");else{assert.equal(z.snapshotReports,undefined);assert.match(z.battle.summary.enemy,/NPC 力士/);}
  }
  const l=a.state.modes.league,mine=leagueStandings(l).find(x=>x.id===0),reward=leagueReward(l.rank,mine.position,l.today.played,l.today.points,LEAGUE_THEMES[0]),wallet=clone(a.state.wallet);
  await act(a,{type:"leagueSettleDay"});assert.equal(a.state.wallet.gems,wallet.gems+reward.gems);assert.equal(a.state.wallet.np,wallet.np+reward.np);
  if(day<3)assert.deepEqual((await ok(a,"formal")).league.slots,slots);
 }
 assert.equal(a.state.modes.league.status,"completed");assert.equal((await ok(a,"formal")).league,null);
 assert.deepEqual(await ok(b,"me"),bBefore);assert.deepEqual(await ok(c,"me"),cBefore);
 const history=(await ok(a,"history")).battles;assert.equal(history.filter(x=>x.mode==="league").length,3);assert.equal(history.filter(x=>x.mode==="national").length,1);assert.equal(history.filter(x=>x.mode==="named").length,1);
 // Old immutable named/league replays remain after withdrawal.
 assert.equal((await req(a,"action",{revision:a.revision,action:{type:"duelNamed",snapshotId:eligible.id}})).status,404);
 assert.deepEqual(await ok(a,"replay/"+nationRecord.id),nationRecord);
});

test("formal HTTP war chain: locks snapshots per sortie, records each fight, CAS atomically prevents duplicate settlement",{skip:!sqlite,timeout:30000},async t=>{
 const {a,defenders,ok,act,req,start,stop}=await startFixture(t,18774,store=>({
  a:store.create({name:"合戰進攻"},42),
  defenders:Array.from({length:3},(_,i)=>store.create({name:"合戰防守"+i},30+i))
 }));
 for(const p of defenders){await act(p,{type:"setArmy",ids:p.state.army.ids.slice(0,2),captain:p.state.army.ids[0],formation:"defense"});await ok(p,"publish",{revision:p.revision});}
 const beforeDefenders=await Promise.all(defenders.map(p=>ok(p,"me")));
 await act(a,{type:"join",faction:"takeda"});await act(a,{type:"harvest"});await act(a,{type:"startSortie",lane:"north"});
 const f=(await ok(a,"formal")).war;assert.equal(f.locked,true);assert.equal(f.slots.filter(Boolean).length,3);assert.equal(f.slots.length,a.state.rules.maxStreak);
 for(const p of defenders)await ok(p,"withdraw",{});
 await stop();await start();
 assert.deepEqual((await ok(a,"formal")).war,f);
 const old=clone(a.state),expected=campaignStep(old,{type:"chain"},{trace:true,formal:{war:f.slots}});assert.ok(expected.formalBattles.length>=2,"fixture exercises multiple snapshot fights");
 const requests=await Promise.all([req(a,"action",{revision:a.revision,action:{type:"chain"},trace:false}),req(a,"action",{revision:a.revision,action:{type:"chain"},trace:true})]);
 assert.deepEqual(requests.map(x=>x.status).sort(),[200,409]);const z=await requests.find(x=>x.ok).json();
 assert.equal(z.revision,a.revision+1);assert.deepEqual(z.state,expected.state);assert.equal(z.snapshotReports.length,expected.formalBattles.length);assert.ok(z.snapshotReports.length>=2);
 assert.ok(z.state.wallet.rice<old.wallet.rice);assert.equal(z.state.sortie,null);
 for(let i=0;i<z.snapshotReports.length;i++){
  const row=z.snapshotReports[i],actual=await ok(a,"replay/"+row.id),e=expected.formalBattles[i];
  assert.equal(row.mode,"war");assert.deepEqual(actual.scenario,e.scenario);assert.deepEqual(actual.result,e.result);assert.deepEqual(actual.summary,e.summary);
  assert.equal(actual.attackerRevision,a.revision);
  assert.equal(actual.summary.cost,sortieRice(i===0?old:{...old,owned:old.owned.map(u=>({...u,merit:u.merit+i*old.rules.winMerit}))}));
 }
 assert.deepEqual(await Promise.all(defenders.map(p=>ok(p,"me"))),beforeDefenders);
 assert.equal((await ok(a,"history")).battles.filter(x=>x.mode==="war").length,z.snapshotReports.length);
 assert.equal((await ok(a,"formal")).war,null);
});

test("formal empty pool uses original NPC results; untrusted ordinary API cannot inject formal context",{skip:!sqlite,timeout:15000},async t=>{
 const {a,act,ok}=await startFixture(t,18775,store=>({a:store.create({name:"空資料庫"},42)}));
 assert.equal((await ok(a,"formal")).national,null);
 const old=clone(a.state),expected=campaignStep(old,{type:"duelNational"},{trace:true});
 const z=await act(a,{type:"duelNational"},true,{formal:{national:{team:{units:[]}}}});assert.deepEqual(z.state,expected.state);assert.deepEqual(z.battle,expected.battle);assert.equal(z.snapshotReports,undefined);
 const response=await fetch("http://127.0.0.1:18775/api/campaign/action",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({state:old,action:{type:"duelNational"},trace:true,formal:{national:{team:{units:[]}}}})});
 assert.equal(response.status,200);assert.deepEqual(await response.json(),expected);
});
