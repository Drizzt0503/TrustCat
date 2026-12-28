import {test} from "node:test";
import assert from "node:assert/strict";
import {createCampaign,campaignStep,validateCampaign} from "../src/campaign-v1.mjs";
import {DUEL_CATALOG,duelLeaderboard,duelScenario} from "../src/duel-v1.mjs";
import {simulateV3} from "../src/v3.mjs";
const step=(s,type,extra={},trace=false)=>campaignStep(s,{type,...extra},{trace});
test("all 18 fixed national battle team snapshots legal, full strength, original catalog",()=>{
 const s=createCampaign({seed:5});assert.equal(DUEL_CATALOG.opponents.length,18);
 for(const o of DUEL_CATALOG.opponents){const sc=duelScenario(s,o.id);assert.equal(sc.teams[1].units.every(u=>u.initialHp===1000),true);assert.doesNotThrow(()=>simulateV3(sc,{seed:42,trace:false}));}
});
test("national full HP, score NP only, fame ranking, no war/HP/ultimate change, trace parity",()=>{
 const s=createCampaign({seed:5});s.owned[0].hp=0;s.ultimateStock.醫心方=1;s.ultimateLoadout=[{name:"醫心方",caster:s.army.ids[0],linker:s.army.ids[1]}];
 const before=structuredClone(s),a=step(s,"duelNational",{},true),b=step(s,"duelNational");
 assert.deepEqual(s,before);assert.deepEqual(a.state,b.state);assert.deepEqual(a.battle.summary,b.battle.summary);assert.equal(b.battle.result.events,undefined);
 assert.ok(a.battle.result.initial.filter(u=>u.side===0).every(u=>u.hp===1000));
 for(const key of ["campaign","sortie","stats","lastBattle","rngState","drawRngState","frontRngState","enhanceRngState","ultimateStock"])assert.deepEqual(a.state[key],s[key],key);
 assert.equal(a.state.owned[0].hp,0);assert.equal(a.state.wallet.rice,s.wallet.rice-50);assert.equal(a.state.wallet.np,s.wallet.np+a.battle.summary.npReward);assert.equal(a.state.wallet.gems,s.wallet.gems);assert.deepEqual(a.state.wallet.orbs,s.wallet.orbs);
 assert.notEqual(a.state.modes.duel.next,s.modes.duel.next);assert.equal(duelLeaderboard(a.state.modes.duel).length,19);assert.deepEqual(validateCampaign(a.state),a.state);
});
test("named friend 50 rice only; nonfriend NP fee; no fame, merit, rewards or campaign change",()=>{
 const s=createCampaign({seed:7}),friend=DUEL_CATALOG.opponents.find(o=>o.friend),outsider=DUEL_CATALOG.opponents.find(o=>!o.friend);
 const x=step(s,"duelNamed",{opponent:friend.id}).state;assert.equal(x.wallet.np,s.wallet.np);assert.equal(x.wallet.rice,s.wallet.rice-50);assert.deepEqual(x.owned,s.owned);assert.deepEqual(x.modes.duel.national,s.modes.duel.national);assert.equal(x.modes.duel.fame,s.modes.duel.fame);
 const y=step(x,"duelNamed",{opponent:outsider.id}).state;assert.equal(y.wallet.np,x.wallet.np-outsider.titleLevel*DUEL_CATALOG.rules.nonfriendNPPerTitle);assert.deepEqual(y.modes.duel.opponentFame,s.modes.duel.opponentFame);assert.deepEqual(y.campaign,s.campaign);assert.equal(y.modes.duel.named.wins+y.modes.duel.named.losses+y.modes.duel.named.draws,2);
 const poor=structuredClone(s);poor.wallet.np=0;assert.throws(()=>step(poor,"duelNamed",{opponent:outsider.id}),/NP不足/);assert.throws(()=>step(s,"duelNamed",{opponent:"fake"}),/對手/);
});
test("national blocked during league, named still permitted; war sortie blocks both",()=>{
 let s=createCampaign();s=step(s,"leagueJoin").state;assert.throws(()=>step(s,"duelNational"),/貓場所/);
 const named=DUEL_CATALOG.opponents.find(o=>o.friend);assert.doesNotThrow(()=>step(s,"duelNamed",{opponent:named.id}));
 s=step(s,"join",{faction:"takeda"}).state;s=step(s,"startSortie",{lane:"north"}).state;assert.throws(()=>step(s,"duelNamed",{opponent:named.id}),/出征/);
});
