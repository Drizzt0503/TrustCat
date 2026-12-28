import test from "node:test";
import assert from "node:assert/strict";
import {freshBandit,validateBandit,banditStep,banditConfig,previewBandit,availableBanditStars,promotionReady,facilityStatus,facilityBonuses,unlockedPermits,BANDIT_CATALOG} from "../src/bandit-v1.mjs";
import {DAIMYO,INTIMACY,BANDIT_TIERS,PROMOTION_TIERS} from "../data/bandit-v1.mjs";
import {CAMPAIGN_RULES,HISTORICAL_STARTERS,ELEMENTS} from "../data/campaign-v1.mjs";
import {createOwned,emptyElements,cardById} from "../src/progression-v1.mjs";
import {freshVillage} from "../src/village-v1.mjs";
function fixture(seed=42){
 const s={seed,rules:structuredClone(CAMPAIGN_RULES),nextUid:1,worldDay:1,owned:[],wallet:{rice:900,np:500,gems:1000,orbs:emptyElements(180)},army:{ids:[],captain:null,formation:"defense"},village:freshVillage(),cooperation:[],ultimateLoadout:[],ultimateStock:{},rngState:seed,drawRngState:67,frontRngState:98,enhanceRngState:99,modes:{rngState:seed,stats:{wins:0,losses:0,draws:0},bandit:freshBandit()},stats:{wins:0,losses:0,draws:0},campaign:{number:1,points:0,status:"open",day:1,faction:null}};
 const us=["3049",...HISTORICAL_STARTERS.filter(id=>id!=="4015")].map(id=>createOwned(s,id));s.army.ids=us.map(u=>u.uid);s.army.captain=us[0].uid;
 return s;
}
const step=(s,a,trace=false)=>banditStep(s,a,{trace});
const rankTo=(s,id,n,progress=0)=>{const w=INTIMACY.slice(0,n).reduce((a,x)=>a+x.required,0)+progress;s.modes.bandit.territories[id]={intimacy:n,progress,wins:w,losses:0,draws:0,enemyWins:n,encounters:w+n};};
test("原版16家與親密度七階，所有代理敵軍遵守 catalog id / cost",()=>{
 assert.equal(DAIMYO.length,16);assert.equal(INTIMACY.length,7);assert.equal(BANDIT_CATALOG.sources.ranksZh.includes("web.archive.org"),true);
 for(const group of [...BANDIT_TIERS.flatMap(t=>t.groups),...PROMOTION_TIERS]){
  const cards=group.ids.map(cardById);assert.ok(cards.every(Boolean));assert.ok(cards.reduce((n,c)=>n+c.cost,0)<=10);assert.equal(new Set(cards.map(c=>c.name)).size,cards.length);
 }
 assert.deepEqual(DAIMYO.map(d=>d.region).reduce((n,k)=>(n[k]=(n[k]??0)+1,n),{}),{東:6,中央:4,西:6});
});
test("新手由4次實際勝利引出敵軍，再戰才升階；糧、寶石及NP正確",()=>{
 const s=fixture(),before=structuredClone(s);let b=s.modes.bandit;
 assert.deepEqual(availableBanditStars(s),[1]);assert.throws(()=>step(s,{type:"banditEnemy"}),/尚未出現/);assert.throws(()=>step(s,{type:"banditFight",star:2}),/尚無該難度/);
 for(let i=0;i<4;i++){const z=step(s,{type:"banditFight",star:1});assert.equal(z.battle.summary.outcome,"win");assert.equal(b.territories.oda.intimacy,0);assert.equal(b.territories.oda.progress,i+1);}
 assert.equal(promotionReady(s),true);
 const z=step(s,{type:"banditEnemy"},true);assert.ok(z.battle.result.events.length>0);assert.equal(z.battle.summary.outcome,"win");
 assert.equal(b.territories.oda.intimacy,1);assert.equal(b.territories.oda.progress,0);assert.equal(b.territories.oda.enemyWins,1);assert.deepEqual(availableBanditStars(s),[1,2]);assert.ok(unlockedPermits(b).includes("樂市樂座"));
 assert.equal(s.wallet.rice,before.wallet.rice-500);assert.equal(s.wallet.gems,before.wallet.gems+35*4+53);
 assert.equal(s.wallet.np,before.wallet.np+12*4+18);assert.ok(ELEMENTS.some(e=>s.wallet.orbs[e]>before.wallet.orbs[e]));assert.ok(s.owned.some(u=>u.merit>0));assert.deepEqual(s.campaign,before.campaign);
 for(const k of ["rngState","drawRngState","frontRngState","enhanceRngState"])assert.equal(s[k],before[k]);
 assert.notEqual(s.modes.rngState,before.modes.rngState);assert.deepEqual(s.stats,before.stats);assert.equal(s.modes.stats.wins,5);validateBandit(JSON.parse(JSON.stringify(b)));
});
test("各領地獨立、選星級與預覽無 RNG 副作用",()=>{
 const s=fixture();step(s,{type:"banditFight",star:1});
 const oda=structuredClone(s.modes.bandit.territories.oda);step(s,{type:"banditTravel",daimyo:"takeda"});
 assert.equal(s.modes.bandit.territories.takeda.progress,0);const old=structuredClone(s);const a=previewBandit(s,1),b=previewBandit(s,1);assert.deepEqual(a,b);assert.deepEqual(s,old);
 step(s,{type:"banditTravel",daimyo:"oda"});assert.deepEqual(s.modes.bandit.territories.oda,oda);
 assert.throws(()=>step(s,{type:"banditTravel",daimyo:"__proto__"}),/不存在/);
});
test("合法星級依親密度；40多個敵軍場景可建構且Promotion不越界",()=>{
 const s=fixture();
 for(const d of DAIMYO)for(let n=0;n<7;n++){s.modes.bandit.location=d.id;rankTo(s,d.id,n,INTIMACY[n].required??0);
  assert.equal(promotionReady(s),n<6);assert.deepEqual(availableBanditStars(s),Array.from({length:INTIMACY[n].max-INTIMACY[n].min+1},(_,i)=>INTIMACY[n].min+i));
  for(const star of availableBanditStars(s))assert.ok(banditConfig(s,star).ids.length);
  if(n<6)assert.ok(previewBandit(s,n+1,"enemy").teams[1].units.length);
 }
 validateBandit(s.modes.bandit);
});
test("挑戰失敗不提升親密度／不重置進度、糧食與出征檢查",()=>{
 const s=fixture();s.army.ids=[s.army.ids[0]];s.army.captain=s.army.ids[0];s.owned[0].hp=1;rankTo(s,"oda",5,INTIMACY[5].required);
 const t=s.modes.bandit.territories.oda,old=structuredClone(t);
 const z=step(s,{type:"banditEnemy"});assert.notEqual(z.battle.summary.outcome,"win");assert.equal(t.intimacy,old.intimacy);assert.equal(t.progress,old.progress);
 s.wallet.rice=0;assert.throws(()=>step(s,{type:"banditFight",star:3}),/糧食不足/);s.sortie={};assert.throws(()=>step(s,{type:"banditTravel",daimyo:"date"}),/合戰出征中/);
});
test("信賴設施限建一次、各222玉、完工後同屬性+10%；加成不碰合戰",()=>{
 const s=fixture();assert.throws(()=>step(s,{type:"banditBuild"}),/信賴/);rankTo(s,"oda",6);assert.throws(()=>step(s,{type:"banditBuild"}),/各五輪玉/);
 s.wallet.orbs=emptyElements(1000);step(s,{type:"banditBuild"});
 assert.equal(facilityStatus(s,"oda"),"building");assert.equal(facilityBonuses(s).火,0);assert.ok(ELEMENTS.every(e=>s.wallet.orbs[e]===778));
 assert.throws(()=>step(s,{type:"banditBuild"}),/已建/);s.worldDay=4;assert.equal(facilityStatus(s,"oda"),"built");assert.equal(facilityBonuses(s).火,.1);
 const reference=structuredClone(s);reference.modes.bandit.facilities={};const z=step(s,{type:"banditFight",star:1}),base=step(reference,{type:"banditFight",star:1});
 assert.equal(z.battle.summary.seed,base.battle.summary.seed);assert.deepEqual(z.battle.result,base.battle.result);
 const extra=Math.floor(base.battle.summary.rewards.orbs.火*.1+1e-9);assert.equal(z.battle.summary.rewards.orbs.火,base.battle.summary.rewards.orbs.火+extra);
 assert.equal(s.wallet.orbs.火,reference.wallet.orbs.火+extra);
 for(const e of ELEMENTS.filter(e=>e!=="火"))assert.equal(s.wallet.orbs[e],reference.wallet.orbs[e]);
 rankTo(s,"mogami",6);rankTo(s,"takeda",6);step(s,{type:"banditBuild",daimyo:"mogami"});s.worldDay+=3;
 step(s,{type:"banditBuild",daimyo:"takeda"});assert.equal(s.modes.bandit.facilities.takeda.readyDay,s.worldDay+2.7);validateBandit(s.modes.bandit);
});
test("拒絕被篡改的討伐存檔：假親密度、過多進度及非法施設",()=>{
 const bad=freshBandit();bad.territories.oda.intimacy=6;assert.throws(()=>validateBandit(bad),/計數不一致/);
 const b=freshBandit();b.territories.oda.progress=5;assert.throws(()=>validateBandit(b),/進度/);
 const c=freshBandit();c.facilities.oda={startedDay:1,readyDay:4};assert.throws(()=>validateBandit(c),/許可/);
});
test("campaignStep真實入口、舊存檔遷移與遊戲存檔往返",async()=>{
 const {createCampaign,campaignStep,validateCampaign}=await import("../src/campaign-v1.mjs");
 let s=createCampaign({seed:42});const baseline=structuredClone(s);delete s.modes;s=validateCampaign(s);
 assert.equal(s.modes.bandit.location,"oda");assert.deepEqual(s.modes.bandit,freshBandit());
 for(let i=0;i<4;i++){const z=campaignStep(s,{type:"banditFight",star:1},{trace:false});assert.equal(z.battle.summary.outcome,"win");s=z.state;}
 const z=campaignStep(s,{type:"banditEnemy"},{trace:true});s=z.state;assert.equal(z.battle.summary.outcome,"win");
 assert.ok(z.battle.result.events.length);assert.ok(z.event.includes("認識"));assert.equal(s.modes.stats.wins,5);
 assert.deepEqual(s.stats,baseline.stats);assert.deepEqual(s.campaign,baseline.campaign);assert.deepEqual(s.modes.story,baseline.modes.story);
 const loaded=validateCampaign(JSON.parse(JSON.stringify(s)));assert.deepEqual(loaded.modes.bandit,s.modes.bandit);
 const replay=campaignStep(loaded,{type:"banditFight",star:1},{trace:false}),same=campaignStep(s,{type:"banditFight",star:1},{trace:false});
 assert.deepEqual(replay.state,same.state);assert.deepEqual(replay.battle,same.battle);
});
