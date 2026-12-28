import {test} from "node:test";
import assert from "node:assert/strict";
import {createCampaign,campaignStep,validateCampaign} from "../src/campaign-v1.mjs";
import {FC2_CARDS as CARDS_V3} from "../data/fc2-profile-v1.mjs";
import {ELEMENTS,ATTRIBUTE,RARITIES} from "../data/campaign-v1.mjs";
import {cardById,drawCards,drawProbability,trainingCost,trainingQuote,effectiveStats,emptyElements,growthInfo} from "../src/progression-v1.mjs";
const act=(s,type,opt={})=>campaignStep(s,{type,...opt},{trace:false});
test("all 287 cards in gem pool, rarity totals exact; 100k deterministic draws match configured rates",()=>{
 const state=createCampaign({seed:42,rules:{startGems:1000,gemDrawCost:1}}),counts=Object.fromEntries(RARITIES.map(k=>[k,0])),ids=new Set();
 for(const k of RARITIES){const expected=state.rules.gemOdds[k],sum=CARDS_V3.filter(c=>c.rarity===k).reduce((n,c)=>n+drawProbability(state,c.id),0);assert.ok(Math.abs(sum-expected)<1e-12);}
 const n=100000;
 for(let i=0;i<n/10;i++){state.wallet.gems=10;const drawn=drawCards(state,"gem",10);for(const u of drawn){counts[cardById(u.cardId).rarity]++;ids.add(u.cardId);}state.owned=[];}
 for(const k of RARITIES){const p=state.rules.gemOdds[k],sigma=Math.sqrt(n*p*(1-p));assert.ok(Math.abs(counts[k]-n*p)<5*sigma,k+":"+counts[k]);}
 assert.equal(ids.size,287);
});
test("gems only pay for recruitment, NP and orbs unchanged; earn from harvest and actual campaign battle",()=>{
 let s=createCampaign({seed:42});const before=structuredClone(s.wallet);s=act(s,"draw",{count:10}).state;assert.equal(s.wallet.gems,0);assert.equal(s.wallet.np,before.np);assert.deepEqual(s.wallet.orbs,before.orbs);assert.throws(()=>act(s,"draw"));
 s=act(s,"harvest").state;assert.equal(s.wallet.gems,100);assert.throws(()=>act(s,"harvest"));
 s=act(s,"join",{faction:"takeda"}).state;s=act(s,"startSortie",{lane:"north"}).state;const z=act(s,"battle");const winner=z.battle.result.winner,outcome=winner===0?"win":winner===1?"loss":"draw";assert.equal(z.state.wallet.gems,s.wallet.gems+s.rules[outcome+"Gems"]);
 assert.equal(z.battle.summary.gems,s.rules[outcome+"Gems"]);assert.throws(()=>validateCampaign({...z.state,wallet:{...z.state.wallet,gems:-1}}));
});
test("level-1–20 numeric and resource audit: 1435 curves, nondecreasing with observed transcription evidence, max matches source",()=>{
 let s=createCampaign(),steps=0;
 for(const c of CARDS_V3)for(const e of ELEMENTS){let prev=c[ATTRIBUTE[e]];for(let lv=1;lv<=20;lv++){const n=effectiveStats({cardId:c.id,training:{...emptyElements(),[e]:lv}})[ATTRIBUTE[e]];assert.ok(Number.isInteger(n)&&n>=prev&&n<=200,c.id+e+lv);prev=n;steps++;}assert.equal(prev,growthInfo(c.id,e).max);}
 assert.equal(steps,28700);assert.equal(trainingQuote(s,s.owned[0],"火",20).originalOrbs.火,9202);
 s=createCampaign({rules:{startOrbs:4000,trainingFacilityLimit:0}});const before=s.wallet.gems,q=trainingQuote(s,s.owned[0],"火",20);s=act(s,"train",{uid:"u1",element:"火",levels:20}).state;for(const e of ELEMENTS)assert.equal(s.wallet.orbs[e],4000-q.orbs[e]);assert.equal(s.wallet.gems,before);assert.equal(s.owned[0].training.火,20);assert.throws(()=>act(s,"train",{uid:"u1",element:"火"}));
 s=act(s,"train",{uid:"u1",element:"地",levels:20}).state;s=act(s,"train",{uid:"u1",element:"風",levels:10}).state;assert.throws(()=>act(s,"train",{uid:"u1",element:"風"}));
});
