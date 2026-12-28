import test from "node:test";
import assert from "node:assert/strict";
import {createCampaign,campaignStep,validateCampaign} from "../src/campaign-v1.mjs";
import {freshLeague,validateLeague,leagueActive,leagueEligible,leagueRice,leagueOpponent,leagueStandings,leagueReward,previewLeague,themePass} from "../src/league-v1.mjs";
import {LEAGUE_RULES as R,LEAGUE_THEMES as themes,LEAGUE_REWARDS as rewards} from "../data/league-v1.mjs";
import {ELEMENTS} from "../data/campaign-v1.mjs";
import {cardById} from "../src/progression-v1.mjs";
import {battlePoints} from "../src/battle-points-v1.mjs";
import {villageStats} from "../src/village-v1.mjs";
const step=(s,type,trace=false)=>campaignStep(s,{type},{trace});
const enrolled=(seed=42)=>step(createCampaign({seed}),"leagueJoin").state;
test("原版16番付×20名次獎勵逐項換算，未滿五戰零獎勵",()=>{
 assert.equal(rewards.length,16);
 assert.equal(rewards[0][0].np,1000);assert.equal(rewards[15][0].np,6000);assert.equal(rewards[15][0].orbs.全種,4000);
 for(let rank=0;rank<16;rank++){
  assert.equal(rewards[rank].length,20);
  for(let pos=1;pos<=20;pos++){
   const raw=rewards[rank][pos-1];assert.equal(raw.position,pos);
   const a=leagueReward(rank,pos,5,1500,themes[4]),b=leagueReward(rank,pos,4,1500,themes[4]);
   assert.equal(a.np,Math.floor(raw.np*.1));assert.equal(b.np+b.gems,0);assert.ok(ELEMENTS.every(e=>b.orbs[e]===0));
   assert.equal(a.gems,raw.tickets.吉*100+raw.tickets.福*300+raw.limitedCards*100+(rank>=6?100:0));
   for(const e of ELEMENTS)assert.equal(a.orbs[e],Math.floor((raw.orbs[e]??raw.orbs.全種??0)*.1));
  }
 }
 assert.equal(leagueReward(15,1,5,1500,themes[0]).limitedCards,0);
});
test("全部13主題、16番付、19對手，共3952組敵軍遵守原版資格與COST",()=>{
 for(const [i,t] of themes.entries())for(let rank=0;rank<16;rank++)for(let id=1;id<=19;id++){
  const l={...freshLeague(),status:"active",event:i+1,day:1,theme:t.id,rank,eventSeed:42};
  const o=leagueOpponent(l,id),cards=o.ids.map(cardById);assert.ok(themePass(t,cards,cards[0]),t.id+" "+rank+" "+id);
 }
});
test("滿兵力不保留傷害、不消耗配置奧義、糧1/3、共用戰果NP、headless parity",()=>{
 let s=enrolled();s.wallet.rice=900;for(const o of s.owned)o.hp=50;
 s.ultimateStock.醫心方=3;s.ultimateLoadout=[{name:"醫心方",caster:s.army.ids[0],linker:s.army.ids[1]}];
 const before=structuredClone(s),p=previewLeague(s);assert.deepEqual(s,before);assert.ok(p.teams[0].units.every(u=>u.initialHp===1000));assert.equal(p.teams[0].ultimates.length,1);
 const z=step(s,"leagueFight",true),compact=step(s,"leagueFight",false);assert.deepEqual(z.state,compact.state);assert.deepEqual(z.battle.summary,compact.battle.summary);
 assert.equal(z.state.wallet.rice,before.wallet.rice-leagueRice(before));assert.deepEqual(z.state.owned,before.owned);assert.deepEqual(z.state.ultimateStock,before.ultimateStock);assert.deepEqual(z.state.wallet.orbs,before.wallet.orbs);
 assert.equal(z.state.wallet.np,before.wallet.np+battlePoints(z.battle.result).points);assert.equal(z.battle.summary.rewards.np,battlePoints(z.battle.result).points);
 assert.deepEqual(z.state.stats,before.stats);assert.deepEqual(z.state.campaign,before.campaign);assert.equal(z.state.worldDay,before.worldDay);
 for(const k of ["rngState","drawRngState","frontRngState","enhanceRngState"])assert.equal(z.state[k],before[k]);
 assert.equal(z.state.modes.league.today.played,1);assert.equal(leagueStandings(z.state.modes.league).length,20);
 assert.equal(z.state.modes.league.rivals.filter(r=>r.played===1).length,19);
});
test("19名NPC逐一真實出戰並輪替；醫心方實際發動但不扣庫存",()=>{
 let s=enrolled();for(const u of s.owned)u.hp=50;
 s.ultimateStock.醫心方=3;s.ultimateLoadout=[{name:"醫心方",caster:s.army.ids[0],linker:s.army.ids[1]}];
 let ultUses=0;
 for(let i=1;i<=20;i++){
  s.wallet.rice=900;
  const z=step(s,"leagueFight",true);s=z.state;
  assert.equal(s.modes.league.last.opponent,(i-1)%19+1);
  ultUses+=z.battle.result.ultimateUses.filter(u=>u.side===0&&u.name==="醫心方").length;
  assert.equal(s.ultimateStock.醫心方,3);assert.ok(s.owned.every(u=>u.hp===50));
 }
 assert.ok(ultUses>0);assert.equal(s.modes.league.today.played,20);
});
test("實際完成三日各五戰，日結算僅一次且次回切換主題",()=>{
 let s=enrolled(),initialWorld=s.worldDay;assert.ok(leagueActive(s));assert.ok(leagueEligible(s));assert.throws(()=>step(s,"leagueJoin"),/已參加/);
 let fights=0;
 for(let day=1;day<=3;day++){
  // Refill via ordinary resource economy, not event-day clock.
  s.wallet.rice=900;
  for(let j=0;j<5;j++){const z=step(s,"leagueFight");fights++;s=z.state;}
  const l=s.modes.league,position=leagueStandings(l).find(v=>v.id===0).position,q=leagueReward(l.rank,position,l.today.played,l.today.points,themes[0]),old=structuredClone(s.wallet);
  s=step(s,"leagueSettleDay").state;assert.equal(s.wallet.np,old.np+q.np);assert.equal(s.wallet.gems,old.gems+q.gems);
  for(const e of ELEMENTS)assert.equal(s.wallet.orbs[e],old.orbs[e]+q.orbs[e]);assert.equal(s.modes.league.settlements.length,day);
  assert.equal(s.worldDay,initialWorld);assert.equal(s.modes.league.rank,Math.max(0,Math.min(15,l.rank+(position<=5?1:position>15?-1:0))));
  s=validateCampaign(JSON.parse(JSON.stringify(s)));
 }
 assert.equal(fights,15);assert.equal(s.modes.league.status,"completed");assert.equal(leagueActive(s),false);
 assert.throws(()=>step(s,"leagueSettleDay"),/無進行中/);assert.throws(()=>step(s,"leagueFight"),/尚未加入/);
 // The starter doesn't necessarily field all five elements. Ensure theme gate rejects an illegal team.
 s.army.ids=[s.army.ids[0]];s.army.captain=s.army.ids[0];assert.throws(()=>step(s,"leagueJoin"),/不符合/);
});
test("不足五戰不領獎、無糧或出征鎖定、排名不能竄改",()=>{
 let s=enrolled();const old=structuredClone(s.wallet);s=step(s,"leagueSettleDay").state;assert.deepEqual(s.wallet,old);
 assert.equal(s.modes.league.day,2);assert.equal(s.modes.league.settlements[0].eligible,false);
 s.wallet.rice=0;assert.throws(()=>step(s,"leagueFight"),/糧食不足/);
 const bad=structuredClone(s.modes.league);bad.settlements[0].reward.gems=999;assert.throws(()=>validateLeague(bad),/獎勵無效/);
 const b=structuredClone(s.modes.league);b.rivals.pop();assert.throws(()=>validateLeague(b),/19名NPC/);
});
test("低糧招財貓觸發、3–5次雙倍、每日一次、NP不倍增",()=>{
 let s=enrolled();s.wallet.rice=Math.floor(villageStats(s).riceCap*.19);s.modes.rngState=1972;
 // Find seed whose first RNG draw triggers; direct mode RNG only used for this test.
 let seed=0;while(((Math.imul(1664525,seed)+1013904223)>>>0)/4294967296>=.25)seed++;
 s.modes.rngState=seed;let z=step(s,"leagueFight",true);s=z.state;let l=s.modes.league;
 assert.equal(l.luckyCat.used,true);assert.equal(l.last.luckyTriggered,true);assert.equal(l.last.multiplier,2);assert.ok(l.luckyCat.remaining>=2&&l.luckyCat.remaining<=4);
 let n=l.luckyCat.remaining+1;assert.equal(l.last.addedPoints,2*(R.points[l.last.outcome]+(l.last.outcome==="win"?l.last.bonus.points:0)));assert.equal(l.last.rewards.np,l.last.bonus.points);
 for(let i=1;i<n;i++){s.wallet.rice=900;s=step(s,"leagueFight").state;assert.equal(s.modes.league.last.multiplier,2);}
 assert.equal(s.modes.league.luckyCat.remaining,0);s.wallet.rice=Math.floor(villageStats(s).riceCap*.19);s.modes.rngState=seed;
 s=step(s,"leagueFight").state;assert.equal(s.modes.league.last.multiplier,1);assert.equal(s.modes.league.last.luckyTriggered,false);
 s=step(s,"leagueSettleDay").state;assert.deepEqual(s.modes.league.luckyCat,{used:false,remaining:0});
});
test("共用原版戰果得分：各分類只給最高一級，五類獨立",()=>{
 const events=[{kind:"attack",actor:"a",target:"b"},{kind:"attack",actor:"c",target:"d"},{kind:"attack",actor:"c",target:"d"},{kind:"attack",actor:"d",target:"c"}];
 const r={winner:0,events,initial:[{id:"a",side:0,captain:true},{id:"b",side:1,captain:true}],metrics:[{id:"a",side:0,hp:100,skillActivations:1},{id:"c",side:0,hp:100,skillActivations:0},{id:"b",side:1,hp:0,skillActivations:0},{id:"d",side:1,hp:100,skillActivations:0}],ultimateUses:[{side:0}]};
 const q=battlePoints(r);assert.deepEqual(q.labels.map(x=>x.points),[10,10,10,1,1]);assert.equal(q.points,32);
});
test("舊存檔沒有mode欄位可正常遷移，預覽與玩家操作結果可重現",()=>{
 const old=createCampaign({seed:42});delete old.modes;const s=validateCampaign(old);assert.deepEqual(s.modes.league,freshLeague());
 const a=step(s,"leagueJoin").state,b=step(s,"leagueJoin").state;assert.deepEqual(a,b);
 const z=step(a,"leagueFight",true);assert.ok(z.battle.result.events.length);
 const r=step(b,"leagueFight",true);assert.deepEqual(z,r);
});
