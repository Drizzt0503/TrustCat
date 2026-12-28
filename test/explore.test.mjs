import test from "node:test";
import assert from "node:assert/strict";
import {createCampaign,campaignStep,validateCampaign} from "../src/campaign-v1.mjs";
import {EXPLORE_CATALOG,freshExplore,exploreCanAccept,exploreClues,exploreCandidates,exploreScenario,onBanditWin,validateExplore} from "../src/explore-v1.mjs";
import {DAIMYO,INTIMACY} from "../data/bandit-v1.mjs";
import {promotionReady,availableBanditStars} from "../src/bandit-v1.mjs";
import {cardById,nativeAvailable} from "../src/progression-v1.mjs";
import {ELEMENTS} from "../data/campaign-v1.mjs";
import {validateV3} from "../src/skill-schema-v3.mjs";

const step=(s,a,trace=false)=>campaignStep(s,a,{trace});
const friend=s=>{
 const t=s.modes.bandit.territories.oda,r=4,wins=INTIMACY.slice(0,r).reduce((sum,x)=>sum+x.required,0);
 Object.assign(t,{intimacy:r,progress:0,wins,enemyWins:r,encounters:wins+r});
 return s;
};
const mature=(seed=21)=>{const s=friend(createCampaign({starter:"tutorial",seed}));s.wallet.rice=100000;
 for(const u of s.owned.filter(x=>s.army.ids.includes(x.uid))){const c=cardById(u.cardId);u.capacity=80;
  u.training=Object.fromEntries(ELEMENTS.map(e=>[e,e===c.element?20:15]));u.skillBook=nativeAvailable(u).slice(0,10);
  u.skills=[...new Set([...u.skills.filter(n=>u.skillBook.includes(n)),...u.skillBook])].slice(0,3);
 }
 return validateCampaign(s);
};
const target=e=>EXPLORE_CATALOG.locations.find(p=>p.id===e.target);
test("2013 original location catalog covers all 16 domains, 80 destinations and verified geo clues",()=>{
 const c=EXPLORE_CATALOG;
 assert.equal(c.territories.length,DAIMYO.length);assert.equal(c.locations.length,80);
 assert.equal(new Set(c.locations.map(x=>x.id)).size,80);
 assert.equal(new Set(c.clues.flatMap(x=>x.candidates)).size,80);
 for(const x of c.locations){assert.ok(DAIMYO.some(d=>d.id===x.daimyo));assert.ok(c.clues.some(g=>g.candidates.includes(x.id)));}
});
test("friendship and event limits, one daily mission, stale search may renew only next virtual day",()=>{
 const fresh=createCampaign({seed:9});
 assert.equal(exploreCanAccept(fresh).ok,false);assert.throws(()=>step(fresh,{type:"exploreAccept"}),/友好/);
 let s=friend(fresh),a=step(s,{type:"exploreAccept"}).state;
 assert.equal(a.modes.explore.day,a.worldDay);assert.ok(a.modes.explore.target);assert.throws(()=>step(a,{type:"exploreAccept"}),/每日/);
 const b=step(a,{type:"advanceWorldDay"}).state;
 assert.throws(()=>step(b,{type:"exploreSearch",place:target(a.modes.explore).id}),/逾期/);
 const next=step(b,{type:"exploreAccept"}).state;assert.equal(next.modes.explore.day,2);
 const war=step(friend(createCampaign({seed:9})),{type:"join",faction:"takeda"}).state;
 assert.throws(()=>step(war,{type:"exploreAccept"}),/合戰/);
 const active=mature();active.modes.league.status="active";assert.equal(exploreCanAccept(active).ok,false);
});
test("real bandit wins provide deterministic truthful narrowing clues without changing battle RNG",()=>{
 let s=mature(21),a=step(s,{type:"exploreAccept"}).state;
 a=step(a,{type:"exploreTravel",daimyo:"date"}).state;
 const plain=JSON.parse(JSON.stringify(a));plain.modes.explore=freshExplore();
 const first=step(a,{type:"banditFight",star:1}),noQuest=step(plain,{type:"banditFight",star:1});
 assert.equal(first.battle.result.winner,0);assert.deepEqual(first.battle.result,noQuest.battle.result);
 assert.equal(first.state.modes.rngState,noQuest.state.modes.rngState);assert.deepEqual(first.state.modes.bandit,noQuest.state.modes.bandit);
 assert.deepEqual(noQuest.state.modes.explore,freshExplore());
 a=first.state;
 for(let i=1;i<3&&!a.modes.explore.clues.length;i++){a=step(a,{type:"rest"}).state;const z=step(a,{type:"banditFight",star:1});assert.equal(z.battle.result.winner,0);a=z.state;}
 assert.ok(a.modes.explore.clues.length>0);assert.ok(exploreClues(a.modes.explore)[0].includes(target(a.modes.explore).region));
 assert.ok(exploreCandidates(a.modes.explore).some(x=>x.id===a.modes.explore.target));assert.ok(exploreCandidates(a.modes.explore).length<80);
 assert.equal(validateCampaign(JSON.parse(JSON.stringify(a))).modes.explore.target,a.modes.explore.target);
});
test("travel and discovery: wrong castle rejected, blind search has no icon, clue resolves hidden target",()=>{
 let s=step(mature(21),{type:"exploreAccept"}).state;
 const t=target(s.modes.explore);
 if(s.modes.bandit.location!==t.daimyo)assert.throws(()=>step(s,{type:"exploreSearch",place:t.id}),/領地/);
 s=step(s,{type:"exploreTravel",daimyo:t.daimyo}).state;
 assert.equal(s.modes.bandit.location,t.daimyo);
 s=step(s,{type:"exploreSearch",place:t.id}).state;assert.equal(s.modes.explore.phase,"searching");
 // Hook has already been tested through dispatch with actual battles; here
 // deterministic synthetic win events exercise exact clue-state transitions.
 for(let i=0;i<3&&!s.modes.explore.clues.length;i++)onBanditWin(s,{summary:{outcome:"win"}});
 assert.ok(s.modes.explore.clues.length>0);assert.ok(!s.modes.explore.searched.includes(t.id));
 const wrong=EXPLORE_CATALOG.locations.find(x=>x.daimyo===t.daimyo&&x.id!==t.id);
 s=step(s,{type:"exploreSearch",place:wrong.id}).state;assert.equal(s.modes.explore.phase,"searching");
 s=step(s,{type:"exploreSearch",place:t.id}).state;assert.equal(s.modes.explore.phase,"found");
 const z=step(s,{type:"exploreBattle"},true);assert.equal(z.battle.summary.star,4);assert.equal(z.battle.result.winner,0);assert.ok(z.battle.result.events.length);
 assert.ok(["bonus","reward"].includes(z.state.modes.explore.phase));assert.deepEqual(z.state.campaign,s.campaign);assert.deepEqual(z.state.stats,s.stats);
 let done=z.state;if(done.modes.explore.phase==="bonus")done=step(done,{type:"exploreDecline"}).state;
 const reward=step(done,{type:"exploreClaim",kind:"main",reward:"orbs"}).state;
 for(const k of ELEMENTS)assert.equal(reward.wallet.orbs[k],done.wallet.orbs[k]+300);
 assert.equal(reward.modes.explore.phase,"complete");assert.equal(reward.owned.length,done.owned.length);
 assert.throws(()=>step(reward,{type:"exploreClaim",kind:"main",reward:"np"}),/領獎/);
});
test("optional historical second battle reproduces all 25 enemy stats and 1200HP; both rewards are one-time",()=>{
 // Fixture at optional invitation; actual level-seven battle is not mocked.
 const s=mature(3);s.modes.explore={...freshExplore(),rngState:123,day:1,phase:"bonus",target:"oda-1",clues:["region-中央"],searched:["oda-1"],firstAttempts:1};
 const sc=validateV3(exploreScenario(s));
 for(const m of EXPLORE_CATALOG.secondTeam.members){const u=sc.teams[1].units.find(x=>x.cardId===m.id);
  assert.equal(u.initialHp,1200);assert.equal(u.maxHp,1200);
  assert.deepEqual([u.attack,u.defense,u.speed,u.virtue,u.strategy],m.stats);
  assert.deepEqual(u.skills,m.skills);assert.equal(u.job,m.job);}
 assert.equal(sc.teams[1].ultimates[0].name,"陷阱");
 const z=step(s,{type:"exploreBattle"},true);assert.equal(z.battle.summary.star,7);assert.equal(z.battle.result.winner,0);
 let a=z.state;assert.equal(a.modes.explore.bonusWon,true);assert.equal(a.modes.explore.secondAttempts,1);
 a=step(a,{type:"exploreClaim",kind:"bonus",reward:"gems3"}).state;assert.equal(a.wallet.gems,z.state.wallet.gems+300);assert.equal(a.modes.explore.phase,"reward");
 assert.throws(()=>step(a,{type:"exploreClaim",kind:"bonus",reward:"np"}),/已領取/);
 a=step(a,{type:"exploreClaim",kind:"main",reward:"np"}).state;assert.equal(a.wallet.np,z.state.wallet.np+300);assert.equal(a.modes.explore.phase,"complete");
 assert.equal(a.modes.explore.finished,1);assert.equal(a.owned.length,s.owned.length);
});
test("unclaimed rewards survive midnight, claiming blocks that day and no stale clue RNG mutation",()=>{
 let s=mature(6);s.modes.explore={...freshExplore(),rngState:7,day:1,phase:"reward",target:"oda-1",clues:["region-中央"],searched:["oda-1"],firstAttempts:1};
 s=step(s,{type:"advanceWorldDay"}).state;assert.throws(()=>step(s,{type:"exploreAccept"}),/領取/);
 const saved=JSON.stringify(s.modes.explore);assert.equal(onBanditWin(s,{summary:{outcome:"win"}}),"");assert.equal(JSON.stringify(s.modes.explore),saved);
 s=step(s,{type:"exploreClaim",kind:"main",reward:"gems"}).state;assert.equal(s.modes.explore.day,2);assert.throws(()=>step(s,{type:"exploreAccept"}),/每日/);
 s=step(s,{type:"advanceWorldDay"}).state;assert.equal(exploreCanAccept(s).ok,true);
});
test("validate rejects impossible target clues, phase transitions, reward receipts and future day",()=>{
 assert.throws(()=>validateExplore({...freshExplore(),phase:"searching",day:1,target:"oda-1",clues:["region-東"]}));
 assert.throws(()=>validateExplore({...freshExplore(),phase:"bonus",day:1,target:"oda-1",clues:["region-中央"],searched:["oda-1"]}));
 assert.throws(()=>validateExplore({...freshExplore(),claimedMain:"np"}));
 let s=mature();s.modes.explore={...freshExplore(),phase:"searching",target:"oda-1",day:2};assert.throws(()=>validateCampaign(s),/未來日/);
});

test("mature army earns friendship via actual bandit wins, then solves a mission without reading target",()=>{
 // Synthetic mature combat team but all intimacy and mission progress earned through real actions.
 let s=mature(21);
 const virgin=createCampaign({seed:21,starter:"tutorial"}).modes.bandit;
 s.modes.bandit=virgin;
 let fights=0;
 const apply=a=>{const z=step(s,a);s=z.state;return z};
 const rest=()=>{if(s.army.ids.some(id=>s.owned.find(u=>u.uid===id).hp<1000))apply({type:"rest"})};
 while(!exploreCanAccept(s).ok&&fights<100){rest();apply(promotionReady(s)?{type:"banditEnemy"}:{type:"banditFight",star:Math.min(...availableBanditStars(s))});fights++}
 assert.ok(exploreCanAccept(s).ok);assert.equal(s.modes.bandit.territories.oda.intimacy,4);
 assert.equal(s.modes.bandit.territories.oda.enemyWins,4);
 apply({type:"exploreAccept"});let clueBattles=0;
 while(s.modes.explore.clues.length<5&&clueBattles<20){rest();apply({type:"banditFight",star:Math.min(...availableBanditStars(s))});clueBattles++}
 const candidates=exploreCandidates(s.modes.explore);assert.equal(candidates.length,1);
 apply({type:"exploreTravel",daimyo:candidates[0].daimyo});apply({type:"exploreSearch",place:candidates[0].id});rest();
 assert.equal(apply({type:"exploreBattle"}).battle.result.winner,0);
 if(s.modes.explore.phase==="bonus")apply({type:"exploreDecline"});
 apply({type:"exploreClaim",kind:"main",reward:"orbs"});assert.equal(s.modes.explore.phase,"complete");
});
