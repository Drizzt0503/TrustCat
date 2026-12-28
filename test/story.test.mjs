import test from "node:test";
import assert from "node:assert/strict";
import {createCampaign,campaignStep,validateCampaign} from "../src/campaign-v1.mjs";
import {STORY_CATALOG,freshStory,storyStage,storyScenario,storyPendingRewards,validateStory} from "../src/story-v1.mjs";
import {validateV3} from "../src/skill-schema-v3.mjs";
import {cardById,nativeAvailable} from "../src/progression-v1.mjs";
import {ELEMENTS} from "../data/campaign-v1.mjs";

const step=(s,a,trace=false)=>campaignStep(s,a,{trace});
test("original first chronicle archive has 30 chapters, 150 numbered acts, all legal enemy scenarios",()=>{
 const s=createCampaign({starter:"tutorial",seed:21});
 assert.equal(STORY_CATALOG.chapters.length,30);
 assert.equal(STORY_CATALOG.chapters[0].title,"桶狹間之戰");
 assert.equal(STORY_CATALOG.chapters[29].title,"虛幻無常");
 assert.equal(STORY_CATALOG.chapters[0].acts[0].historicalCaptain,"酒井喵次");
 let stages=0;
 for(const chapter of STORY_CATALOG.chapters){
  assert.equal(chapter.acts.length,5);
  for(const act of chapter.acts){
   const p={...freshStory(),chapter:chapter.chapter,act:act.act};s.modes.story=p;
   const q=storyStage(p),sc=validateV3(storyScenario(s));
   assert.ok(q.ids.length>=1&&q.ids.length<=5);
   assert.ok(q.ids.reduce((acc,id)=>acc+cardById(id).cost,0)<=10);
   assert.equal(sc.teams[1].units.filter(u=>u.captain).length,1);
   assert.ok(q.ids.every(id=>cardById(id)));
   const repeat=storyStage({...p,lap:2});assert.equal(repeat.hp,Math.floor(q.hp/2));stages++;
  }
 }
 assert.equal(stages,150);
});
test("campaign entrypoint plays first act using shared rice/army and leaves war state and war RNG untouched",()=>{
 const s=createCampaign({starter:"tutorial",seed:21}),snapshot=JSON.stringify(s),q=storyStage(s.modes.story);
 const {state,battle}=step(s,{type:"storyBattle"},true);
 assert.equal(JSON.stringify(s),snapshot);
 assert.equal(battle.result.winner,0);assert.ok(battle.result.events.length>0);
 assert.equal(state.modes.story.act,2);assert.equal(state.modes.story.totalBattles,1);
 assert.equal(state.modes.story.score,30);assert.ok(state.modes.story.last.bonus.includes("初回擊破"));
 assert.equal(state.wallet.rice,s.wallet.rice-battle.summary.cost);
 for(const key of ["campaign","sortie","stats","lastBattle","rngState","drawRngState","frontRngState","enhanceRngState"])assert.deepEqual(state[key],s[key]);
 assert.equal(battle.scenario.teams[1].units.find(u=>u.captain).cardId,q.captain);
 assert.deepEqual(validateCampaign(JSON.parse(JSON.stringify(state))).modes.story,state.modes.story);
});
test("a failed late act preserves exact enemy HP across retry and save/load, no first-win score on retry",()=>{
 const s=createCampaign({seed:1});s.army.ids=[s.army.ids[0]];s.army.captain=s.army.ids[0];s.wallet.rice=99999;s.modes.story.chapter=20;s.modes.story.act=5;
 const q=storyStage(s.modes.story),z=step(s,{type:"storyBattle"});
 const p=z.state.modes.story;assert.equal(z.battle.result.winner,1);
 assert.equal(p.attempts,1);assert.equal(p.chapter,20);assert.equal(p.act,5);assert.equal(p.score,0);
 for(const m of z.battle.result.metrics.filter(x=>x.side===1))assert.equal(p.enemyHp[m.cardId],m.hp);
 assert.ok(q.ids.some(id=>p.enemyHp[id]<q.hp));
 const saved=validateCampaign(JSON.parse(JSON.stringify(z.state)));assert.deepEqual(saved.modes.story.enemyHp,p.enemyHp);
 const rest=step(saved,{type:"rest"}).state;
 assert.deepEqual(rest.modes.story.enemyHp,p.enemyHp);
 const retry=step(rest,{type:"storyBattle"});
 for(const u of retry.battle.scenario.teams[1].units)assert.equal(u.initialHp,p.enemyHp[u.cardId]);
 assert.equal(retry.state.modes.story.totalBattles,2);
 assert.ok(!retry.state.modes.story.last.bonus.includes("初回擊破"));
});
test("chapter and score rewards are one-time, eligible only, single gem pool remains sole acquisition path",()=>{
 let s=createCampaign({starter:"tutorial",seed:21});
 assert.throws(()=>step(s,{type:"storyClaim",kind:"chapter",index:1}),/未達成/);
 assert.throws(()=>step(s,{type:"storyClaim",kind:"score",index:50}),/未達成/);
 assert.throws(()=>step(s,{type:"storyRestart"}),/尚未完全讀破/);
 s.modes.story.chapter=3;s.modes.story.score=150;
 const originalOwned=s.owned.length;const first=step(s,{type:"storyClaim",kind:"chapter",index:1}).state;
 assert.equal(first.wallet.gems,s.wallet.gems+100);
 const cardReward=step(first,{type:"storyClaim",kind:"chapter",index:2}).state;
 assert.equal(cardReward.owned.length,originalOwned);assert.equal(cardReward.wallet.gems,first.wallet.gems+300);
 const np=step(cardReward,{type:"storyClaim",kind:"score",index:50}).state;assert.equal(np.wallet.np,cardReward.wallet.np+100);
 const fever=step(np,{type:"storyClaim",kind:"score",index:100}).state;assert.equal(fever.modes.story.feverTickets,1);
 assert.throws(()=>step(fever,{type:"storyClaim",kind:"score",index:100}),/已領取/);
 assert.throws(()=>step(fever,{type:"storyClaim",kind:"chapter",index:2}),/已領取/);
 assert.ok(storyPendingRewards(fever.modes.story).some(x=>x.kind==="score"&&x.index===150));
});
test("fever consumes tickets, doubles clear score, and complete/restart does not reset reward receipts",()=>{
 let s=createCampaign({starter:"tutorial",seed:21});s.modes.story.feverTickets=1;s.army.ids.forEach(id=>s.owned.find(u=>u.uid===id).merit=255);s.wallet.rice=99999;
 s=step(s,{type:"storyFever"}).state;assert.equal(s.modes.story.feverRemaining,5);
 const z=step(s,{type:"storyBattle"});assert.equal(z.state.modes.story.feverRemaining,4);assert.equal(z.state.modes.story.score,80);assert.ok(z.state.modes.story.last.bonus.includes("名將出擊"));
 let completed=createCampaign({starter:"tutorial",seed:5});Object.assign(completed.modes.story,{chapter:30,act:5,score:5000,complete:true,claimedChapters:[1],claimedScores:[50]});
 const award=step(completed,{type:"storyClaim",kind:"chapter",index:30}).state;assert.equal(award.wallet.gems,completed.wallet.gems+1500);
 assert.throws(()=>step(award,{type:"storyBattle"}),/完全讀破/);
 const r=step(award,{type:"storyRestart"}).state;assert.equal(r.modes.story.lap,2);assert.equal(r.modes.story.chapter,1);assert.equal(r.modes.story.act,1);assert.equal(r.modes.story.score,5000);
 assert.ok(r.modes.story.claimedChapters.includes(30));assert.ok(r.modes.story.claimedScores.includes(50));assert.throws(()=>step(r,{type:"storyClaim",kind:"chapter",index:30}),/已領取/);
 assert.equal(storyStage(r.modes.story).hp,Math.floor(storyStage(freshStory()).hp/2));
});
test("story state rejects inconsistent HP, false completion, duplicate and unearned reward receipts",()=>{
 for(const bad of [{enemyHp:{"3034":0}}, {complete:true}, {attempts:1}, {claimedChapters:[1]}, {claimedScores:[50,50]}])assert.throws(()=>validateStory({...freshStory(),...bad}));
});

test("a trained legal tutorial team traverses all 150 acts through the real campaign API",()=>{
 // Synthetic mature army fixture, not a simulated economic/training journey.
 let s=createCampaign({starter:"tutorial",seed:21});s.wallet.rice=10000000;
 for(const u of s.owned.filter(x=>s.army.ids.includes(x.uid))){
  const c=cardById(u.cardId);u.capacity=80;u.merit=200;
  u.training=Object.fromEntries(ELEMENTS.map(e=>[e,e===c.element?20:15]));
  u.skillBook=nativeAvailable(u).slice(0,10);
  u.skills=[...new Set([...u.skills.filter(n=>u.skillBook.includes(n)),...u.skillBook])].slice(0,3);
 }
 let clears=0,tries=0;
 while(!s.modes.story.complete&&tries<350){
  if(s.owned.some(u=>s.army.ids.includes(u.uid)&&u.hp<1000))s=step(s,{type:"rest"}).state;
  const z=step(s,{type:"storyBattle"});s=z.state;tries++;
  if(z.battle.summary.cleared)clears++;
 }
 assert.ok(s.modes.story.complete,"trained team should reach complete reading");
 assert.equal(clears,150);assert.equal(s.modes.story.act,5);assert.equal(s.modes.story.chapter,30);
 assert.equal(s.modes.story.totalBattles,tries);assert.ok(storyPendingRewards(s.modes.story).some(x=>x.kind==="chapter"&&x.index===30));
});
