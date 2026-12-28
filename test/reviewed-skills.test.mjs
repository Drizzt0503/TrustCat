import {test} from "node:test";
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {CARDS_REVIEWED,CATALOG_REVIEWED,REVIEWED_SKILLS,SKILL_EFFECT_PROFILE,canonicalSkill} from "../data/skill-audit-v1.mjs";
import {LEVEL_SKILLS,SKILL_GROWTH_PROFILE,skillAtLevel} from "../src/skill-growth-v1.mjs";
import {makeScenarioV3,simulateV3} from "../src/v3.mjs";
import {validateV3,validateSkillV3,clone} from "../src/skill-schema-v3.mjs";
import {createCombatState} from "../src/combat-state-v3.mjs";
import {initUltimates,tryUltimate} from "../src/ultimates-v1.mjs";
import {planAction,executePlan} from "../src/skill-effects-v3.mjs";
import {createCampaign,campaignStep,validateCampaign} from "../src/campaign-v1.mjs";
import {nativeAvailable,createOwned,unlocked,transferQuote,cardById} from "../src/progression-v1.mjs";
function scenario(){
 const s=makeScenarioV3({team:["1003","3015","3002"],enemy:0,formation:"offense",skillEffectProfile:SKILL_EFFECT_PROFILE,skillGrowthProfile:SKILL_GROWTH_PROFILE});
 s.teams[1].units=s.teams[1].units.slice(0,3);s.board.tiles=[];const positions=[[2,3],[1,3],[2,4],[3,3],[4,3],[3,4]];let i=0;
 for(const u of s.teams.flatMap(t=>t.units))Object.assign(u,{x:positions[i][0],y:positions[i++][1],skills:[],move:0,maxHp:10000});
 s.rules={...s.rules,baseHit:1,minHit:1,maxHit:1,critChance:0,variance:0,maxRounds:5};return s;
}
const at=u=>[{x:u.x,y:u.y,path:[]}],state=s=>{const ctx=createCombatState(validateV3(s),11,true);ctx.round=1;initUltimates(ctx);return ctx;};
const use=(ctx,a,k)=>{const plan=planAction(ctx,a,k,at(a));assert.ok(plan,k.name);executePlan(ctx,a,plan);return plan;};
test("reviewed roster coverage, canonical alias, six rediscovered native skills, all schema valid",()=>{
 const names=new Set(CARDS_REVIEWED.flatMap(c=>c.learnableSkills.map(k=>canonicalSkill(k.name))));
 assert.equal(CATALOG_REVIEWED.distinctKnownSkills,120);assert.equal(CATALOG_REVIEWED.skillsImplemented,120);assert.equal(CATALOG_REVIEWED.skillsPartial,4);assert.equal(names.size,120);
 assert.equal(Object.keys(REVIEWED_SKILLS).length,121);assert.equal(new Set(LEVEL_SKILLS.map(canonicalSkill)).size,48);
 for(const [n,d] of Object.entries(REVIEWED_SKILLS))validateSkillV3(n,d);
 for(const c of CARDS_REVIEWED)for(const k of c.learnableSkills)assert.ok(REVIEWED_SKILLS[k.name]&&k.status!=="pending");
 for(const [id,n] of [["1001","越後之龍"],["1003","第六天魔王"],["1005","鬼島津"],["2015","神之恩惠"],["2020","美濃蝮蛇"],["1006","甲斐之虎"]]){const s=createCampaign(),u=createOwned(s,id);assert.ok(unlocked(u).includes(n),id+n);}
 for(const id of ["1013","2040","3031","4058","4069"]){const c=cardById(id);assert.ok(c.learnableSkills.some(k=>k.name==="緩兵"));assert.ok(!c.learnableSkills.some(k=>k.name==="禁錮"));}
});
test("corrected debuff and self-source taunt, captain requirement, guard-only activation, drum team support",()=>{
 const s=scenario(),a0=s.teams[0].units[0],b0=s.teams[1].units[0];a0.skills=["威壓・改","宗三左文字","石火矢"];const ctx=state(s),[a,f1,f2,b]=ctx.units;
 let w=ctx.skills(a).find(k=>k.name==="威壓・改");let before=[ctx.stat(b,"attack"),ctx.stat(b,"strategy")];use(ctx,a,w);assert.ok(ctx.stat(b,"attack")<before[0]&&ctx.stat(b,"strategy")<before[1]);
 let z=ctx.skills(a).find(k=>k.name==="宗三左文字");b.statuses.taunted={source:f1.id,expires:4};assert.equal(planAction(ctx,a,z,at(a)),null);b.statuses.taunted.source=a.id;assert.ok(planAction(ctx,a,z,at(a)));
 let k=ctx.skills(a).find(k=>k.name==="石火矢");a.captain=false;assert.equal(planAction(ctx,a,k,at(a)),null);a.captain=true;assert.ok(planAction(ctx,a,k,at(a)));
 a.skills=["大膽無畏"];const guard={name:"守護",chance:.5,trigger:"beforeHit"},react={name:"反擊",chance:.5,trigger:"onMiss"};const g=ctx.chance(a,guard,{reaction:true}),r=ctx.chance(a,react,{reaction:true});a.skills=[];assert.ok(g>ctx.chance(a,guard,{reaction:true}));assert.equal(r,ctx.chance(a,react,{reaction:true}));
 a.skills=["陣太鼓"];k=ctx.skills(a)[0];assert.equal(planAction(ctx,a,k,at(a)),null);ctx.ultimateSlots=[{name:"醫心方",side:0,casterId:f1.id,linkerId:a.id,charge:0,used:false}];use(ctx,a,k);assert.ok(ctx.stat(f1,"ultimateCharge")>0);
});
test("new original buffs affect only correct recipient types; 神之恩惠 matches +40%; old scenarios preserved",()=>{
 let s=scenario();const ctx=state(s),[a,f1,f2,b]=ctx.units;a.skills=["第六天魔王"];a.type="ranged";f1.type="infantry";f2.type="cavalry";const before=[ctx.stat(a,"attack"),ctx.stat(f1,"attack"),ctx.stat(f2,"attack")];use(ctx,a,ctx.skills(a)[0]);assert.ok(ctx.stat(a,"attack")>before[0]);assert.equal(ctx.stat(f1,"attack"),before[1]);assert.equal(ctx.stat(f2,"attack"),before[2]);
 const c2=state(s),[capt,inf,cav]=c2.units;capt.type="cavalry";inf.type="infantry";cav.type="cavalry";capt.skills=["鬼島津"];const values=[capt,inf,cav].map(u=>ctx.stat(u,"defense"));use(c2,capt,c2.skills(capt)[0]);assert.ok(c2.stat(capt,"defense")>values[0]&&c2.stat(inf,"defense")>values[1]);assert.equal(c2.stat(cav,"defense"),values[2]);
 const c3=state(s),u=c3.units[0],v=c3.stat(u,"virtue"),q=c3.stat(u,"strategy");u.skills=["神之恩惠"];assert.ok(Math.abs(c3.stat(u,"virtue")-v*1.4)<1e-8);assert.ok(Math.abs(c3.stat(u,"strategy")-q*1.4)<1e-8);
 const old=makeScenarioV3();assert.equal(old.skillDefinitions["陣太鼓"].trigger,"pending");assert.equal(old.skillDefinitions["威壓・改"].effects.length,1);
});
test("native unknown not granted for new card; legacy migration preserves prior skills; restrictions block new transfer without changing resources",()=>{
 const s=createCampaign({rules:{startNP:10000}}),x=createOwned(s,"5009");assert.ok(!x.skillBook.includes("侍筒"));assert.ok(!nativeAvailable(x).includes("侍筒"));x.training.火=4;assert.ok(!nativeAvailable(x).includes("侍筒"));x.training.空=4;assert.ok(nativeAvailable(x).includes("侍筒"));x.training.火=x.training.空=0;
 const old=structuredClone(s);delete old.owned.at(-1).skillBook;old.owned.at(-1).skills=["侍筒"];const m=validateCampaign(old);assert.ok(unlocked(m.owned.at(-1)).includes("侍筒"));assert.ok(m.owned.at(-1).legacyNativeSkills.includes("侍筒"));
 const target=s.owned[0],donor=createOwned(s,"1003");donor.learnedExtra={早合:1};donor.skillBook.push("早合");assert.throws(()=>transferQuote(target,donor,"早合","transfer"),/兵種/);
 const musashi=createOwned(s,"1021");musashi.learnedExtra={二天一流:1};musashi.skillBook.push("二天一流");assert.throws(()=>transferQuote(target,musashi,"二天一流","transfer"),/不可傳授/);
});
test("all 287 cards execute in new reviewed scenario; trace/headless deterministic",()=>{
 for(const c of CARDS_REVIEWED){const s=makeScenarioV3({team:[c.id],captain:c.id,skillEffectProfile:SKILL_EFFECT_PROFILE,skillGrowthProfile:SKILL_GROWTH_PROFILE});s.rules.maxRounds=3;assert.doesNotThrow(()=>simulateV3(s,{seed:Number(c.id),trace:false}),c.id);}
 const s=scenario();let a=simulateV3(s,{seed:42,trace:true}),b=simulateV3(s,{seed:42,trace:false});assert.deepEqual(a.metrics,b.metrics);assert.equal(a.winner,b.winner);
});
test("鼓舞 only each recipient's own element, 陰德 anchor includes non-buffed collateral, 喝破 priority, 伊賀 correct three dimensions",()=>{
 const s=scenario(),ctx=state(s),[a,f1,f2,b,b1,b2]=ctx.units;
 a.skills=["鼓舞"];a.element="火";f1.element="水";f2.element="地";const fields=["attack","defense","speed","virtue","strategy"],start=new Map([a,f1,f2].map(u=>[u.id,fields.map(k=>ctx.stat(u,k))]));
 use(ctx,a,ctx.skills(a)[0]);for(const [u,ix] of [[a,0],[f1,3],[f2,1]])for(let i=0;i<fields.length;i++){const v=ctx.stat(u,fields[i]);if(i===ix)assert.ok(v>start.get(u.id)[i]);else assert.equal(v,start.get(u.id)[i]);}
 const c2=state(s),[caster,,,anchor,collateral]=c2.units;caster.skills=["陰德太平記"];const k=c2.skills(caster)[0];assert.equal(planAction(c2,caster,k,at(caster)),null);c2.addModifier(anchor,{stat:"attack",factor:1.2},anchor,{name:"test"});const plan=use(c2,caster,k);assert.ok(plan.targets.includes(collateral));assert.ok(c2.stat(collateral,"strategy")<collateral.strategy);
 const c3=state(s),[caster3,,,target]=c3.units;caster3.skills=["喝破"];c3.addModifier(target,{stat:"attack",factor:1.2},target,{name:"test"});c3.addModifier(target,{stat:"strategy",factor:1.2},target,{name:"test"});use(c3,caster3,c3.skills(caster3)[0]);assert.equal(c3.stat(target,"strategy"),target.strategy);assert.ok(c3.stat(target,"attack")>target.attack);
 const c4=state(s),[caster4,normal,ninja]=c4.units;caster4.skills=["伊賀流護身法"];normal.job="武士";ninja.job="忍者";const a4=c4.stat(normal,"attack"),n4=c4.stat(ninja,"attack"),d4=c4.stat(normal,"defense");use(c4,caster4,c4.skills(caster4)[0]);assert.ok(c4.stat(normal,"attack")/a4>1);assert.ok(c4.stat(ninja,"attack")/n4>c4.stat(normal,"attack")/a4);assert.equal(c4.stat(normal,"defense"),d4);
});

test("all 120 canonical reviewed skill effects independently run through 523+ assertions",()=>{const r=JSON.parse(execFileSync(process.execPath,["examples/skill-effect-audit.mjs"],{encoding:"utf8"}));assert.equal(r.skills,120);assert.ok(r.total>=523);assert.equal(r.passed,r.total);});
test("old mistranslated native 緩兵 migrates without losing equipped skill",()=>{const s=createCampaign(),u=createOwned(s,"1013");u.training.水=1;delete u.skillBook;u.skills=["禁錮"];const z=validateCampaign(s).owned.find(v=>v.uid===u.uid);assert.deepEqual(z.skills,["緩兵"]);assert.ok(z.skillBook.includes("緩兵"));assert.ok(!z.skillBook.includes("禁錮"));});
