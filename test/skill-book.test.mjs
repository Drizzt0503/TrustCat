import {test} from "node:test";
import assert from "node:assert/strict";
import {createCampaign,campaignStep,campaignScenario,validateCampaign} from "../src/campaign-v1.mjs";
import {cardById,unlocked,skillLevel,nativeAvailable,SKILL_BOOK_LIMIT} from "../src/progression-v1.mjs";
const act=(s,type,opts={})=>campaignStep(s,{type,...opts},{trace:false});
function fixture(names=["活法","守護","早合"]){
 const s=createCampaign({seed:42,rules:{startNP:10000,startOrbs:10000,trainingFacilityLimit:0}}),u=s.owned[0],d=s.owned.find(x=>!s.army.ids.includes(x.uid));
 u.learnedExtra=Object.fromEntries(names.map(n=>[n,1]));u.skillBook=[...names];u.skills=names.slice(0,3);
 d.learnedExtra={治療:1};d.skillBook=["治療"];d.skills=[];s.enhanceRngState=0;
 return {s:validateCampaign(s),uid:u.uid,donorUid:d.uid};
}
test("transfer learns a fourth skill without replacing full active slots; inactive donor eligible; free repeated swaps",()=>{
 const {s,uid,donorUid}=fixture(),old=[...s.owned[0].skills],z=act(s,"trainSkill",{uid,donorUid,skill:"治療",mode:"transfer",replace:old[0]});
 assert.match(z.event,/成功/);const u=z.state.owned[0];assert.deepEqual(u.skills,old);assert.deepEqual(u.skillBook,[...old,"治療"]);assert.equal(skillLevel(u,"治療"),1);assert.equal(z.state.wallet.np,s.wallet.np-s.rules.transferNP);
 let a=act(z.state,"equip",{uid,skills:[old[0],old[1],"治療"]}).state;a=act(a,"equip",{uid,skills:old}).state;assert.deepEqual(a.owned[0].skillBook,[...old,"治療"]);assert.deepEqual(a.owned[0].skills,old);assert.equal(a.wallet.np,z.state.wallet.np);
 assert.throws(()=>act(a,"equip",{uid,skills:[...old,"治療"]}));a=act(a,"join",{faction:"takeda"}).state;a=act(a,"startSortie",{lane:"north"}).state;assert.deepEqual(campaignScenario(a).teams[0].units.find(x=>x.cardId===u.cardId).skills,old);
});
test("book full denies transfer before consuming NP/donor/seed; inactive learned skill can still strengthen",()=>{
 const names=["活法","守護","早合","必殺","熟練","連擊","貓足","反擊","底力","德之心"];
 const {s,uid,donorUid}=fixture(names),before=structuredClone(s);assert.equal(unlocked(s.owned[0]).length,SKILL_BOOK_LIMIT);
 assert.throws(()=>act(s,"trainSkill",{uid,donorUid,skill:"治療",mode:"transfer"}),/技能庫已滿/);assert.deepEqual(s,before);
 const donor=s.owned.find(x=>x.uid===donorUid);donor.cardId="3002";donor.learnedExtra={必殺:1};donor.skillBook=["必殺"];const z=act(s,"trainSkill",{uid,donorUid,skill:"必殺",mode:"strengthen"});assert.match(z.event,/成功/);assert.equal(skillLevel(z.state.owned[0],"必殺"),2);assert.deepEqual(z.state.owned[0].skillBook,names);assert.deepEqual(z.state.owned[0].skills,names.slice(0,3));
});
test("ten permanent skills cannot be displaced by later native unlock, training still raises level",()=>{
 const names=["活法","守護","早合","必殺","熟練","連擊","貓足","反擊","底力","德之心"];
 const {s,uid}=fixture(names);const e=cardById(s.owned[0].cardId).element;
 const z=act(s,"train",{uid,element:e,levels:20});
 assert.equal(z.state.owned[0].training[e],20);assert.deepEqual(z.state.owned[0].skillBook,names);assert.deepEqual(z.state.owned[0].skills,names.slice(0,3));assert.match(z.event,/技能庫滿/);
});
test("a tenth skill may be learned; legacy migration preserves all prior skills and active order",()=>{
 const names=["活法","守護","早合","必殺","熟練","連擊","貓足","反擊","底力"];const {s,uid,donorUid}=fixture(names);
 const z=act(s,"trainSkill",{uid,donorUid,skill:"治療",mode:"transfer"}).state;assert.equal(z.owned[0].skillBook.length,10);assert.ok(z.owned[0].skillBook.includes("治療"));
 const legacy=structuredClone(z);for(const u of legacy.owned)delete u.skillBook;const m=validateCampaign(legacy);assert.deepEqual(m.owned[0].skillBook,z.owned[0].skillBook);assert.deepEqual(m.owned[0].skills,z.owned[0].skills);
 const old=structuredClone(legacy);old.owned[0].learnedExtra.德之心=1;const grand=validateCampaign(old);assert.equal(grand.owned[0].skillBook.length,11);assert.equal(grand.owned[0].legacySkillLimit,11);assert.deepEqual(validateCampaign(grand),grand);
 const bad=structuredClone(z);bad.owned[0].skillBook.push("德之心");bad.owned[0].learnedExtra.德之心=1;assert.throws(()=>validateCampaign(bad),/10/);
});
