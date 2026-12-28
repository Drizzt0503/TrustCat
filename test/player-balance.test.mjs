import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {BALANCE_STATS,SKILLS_PLAYER,PLAYER_PROFILE,PROTOTYPE_PROFILE,PLAYER_RULES,SKILL_EVIDENCE,BALANCE_SOURCES} from "../data/player-balance-v1.mjs";
import {makeScenarioV3,simulateV3,batchV3} from "../src/v3.mjs";
import {validateV3,validateSkillV3} from "../src/skill-schema-v3.mjs";
import {createCombatState} from "../src/combat-state-v3.mjs";
import {playerPhysicalBase,playerSkillMultiplier,playerHealRaw,playerInitiative} from "../src/numeric-model-v3.mjs";
const close=(actual,wanted,tol=1e-8)=>assert.ok(Math.abs(actual-wanted)<=tol,actual+" != "+wanted);
test("2013 ordinary damage fit on source chart independently transcribed normalized samples",()=>{
 // Factual pairs from the source chart: attack with formation/passives, damage normalized by terrain/training.
 const observed=[[60,179.7],[63,182.9],[70,193.9],[80,209.1],[89,222.7],[95,230.9],[106,243.2],[113,257.6],[156,323],[180,360],[198,386.7],[216,413.3],[221,420]];
 const errors=observed.map(([a,d])=>Math.abs(playerPhysicalBase(a,0,PLAYER_RULES)-d));
 const mae=errors.reduce((a,b)=>a+b,0)/errors.length;assert.ok(mae<2.5,"MAE "+mae);
 close(playerPhysicalBase(240,0,PLAYER_RULES),448);
 close(playerPhysicalBase(340,0,PLAYER_RULES),522);
 close(playerPhysicalBase(80,100,PLAYER_RULES),208*104/243);
 close(playerPhysicalBase(80,100,PLAYER_RULES,1.2),208*104/243*1.2);
});
test("2014 clamped curves at measured endpoints and strategy interpolation, total-vs-hit explicit",()=>{
 const combo=SKILLS_PLAYER["連擊"].effects[0],sure=SKILLS_PLAYER["百發百中"].effects[0];
 close(playerSkillMultiplier(combo,-60,"火",PLAYER_RULES)*2,1.51);
 close(playerSkillMultiplier(combo,20,"火",PLAYER_RULES)*2,2.37);
 close(playerSkillMultiplier(combo,-100,"風",PLAYER_RULES)*2,1.2);
 close(playerSkillMultiplier(sure,-70,"風",PLAYER_RULES),.77);
 close(playerSkillMultiplier(sure,-50,"風",PLAYER_RULES),1.01);
 close(playerSkillMultiplier(sure,20,"風",PLAYER_RULES),1.43);
 close(playerSkillMultiplier(sure,-100,"火",PLAYER_RULES),1.01);
 close(playerSkillMultiplier(sure,0,"風",PLAYER_RULES),1.31);
});
test("documented order scores, speed skills and attacker tie",()=>{
 close(playerInitiative(44,"infantry","火",10,1,PLAYER_RULES),18);
 close(playerInitiative(44,"infantry","火",10,0,PLAYER_RULES),17.5);
 close(playerInitiative(119,"ranged","火",-25+10+20,1,PLAYER_RULES),18);
 assert.equal(SKILLS_PLAYER["迅速"].weight,-30);assert.equal(SKILLS_PLAYER["早合"].weight,-25);
});
test("heal cap and passive stack handling; strong blood thresholds don't add together",()=>{
 close(playerHealRaw(212,151,212,1,PLAYER_RULES)*1.4,492.8);
 const s=makeScenarioV3({team:["1004"]});s.teams[0].units[0].skills=["真田丸","智勇兼備","女英傑"];const ctx=createCombatState(validateV3(s),1,false),a=ctx.units[0];
 const attack=a.attack*(s.teams[0].attackMultiplier??1);a.hp=190;
 close(ctx.stat(a,"attack"),attack*(1+1.2+.3+.3));
 close(ctx.stat(a,"defense"),(a.defense+70)*(s.teams[0].defenseMultiplier??1));
 a.hp=800;close(ctx.stat(a,"attack"),attack*1.6);
 a.skills=["活法","藥學知識"];close(ctx.stat(a,"healing"),1.4);
});
test("all 112 skills carry evidence or fallback statuses and valid numerical definitions",()=>{
 assert.equal(BALANCE_STATS.skills,112);assert.equal(BALANCE_STATS.measuredWeights,105);assert.equal(BALANCE_STATS.fallbackWeights,7);assert.equal(BALANCE_STATS.qualitativeChances,79);
 for(const [name,def] of Object.entries(SKILLS_PLAYER)){validateSkillV3(name,def);const e=SKILL_EVIDENCE[name];assert.ok(e.some(x=>x.field==="weight"));assert.ok(e.every(x=>BALANCE_SOURCES[x.source]));if(def.trigger==="turn")assert.ok(e.some(x=>x.field==="chance"));}
 assert.equal(SKILLS_PLAYER["守護"].reaction.range,3);assert.equal(SKILLS_PLAYER["信義仁"].chance,.45);assert.equal(SKILLS_PLAYER["援護射擊"].reaction.hpAtMost,300);
 assert.equal(SKILLS_PLAYER["真田丸"].modifiers[0].add,70);assert.equal(SKILLS_PLAYER["威壓・改"].chance,.1);assert.equal(SKILLS_PLAYER["鬼若子"].selector.radius,3);
});
test("old scenario profile stays old; player scheme is default and can be compared with same seed",()=>{
 const original=JSON.parse(readFileSync("examples/skills-v3.json","utf8")),old=makeScenarioV3({balanceProfile:PROTOTYPE_PROFILE});
 assert.deepEqual(old,original);assert.equal(simulateV3(old,{seed:42,trace:false}).engineVersion,"0.3.0");
 const latest=makeScenarioV3();assert.equal(latest.balanceProfile,PLAYER_PROFILE);const r=simulateV3(latest,{seed:42,trace:false});assert.equal(r.balanceProfile,PLAYER_PROFILE);assert.notDeepEqual(r.metrics,simulateV3(old,{seed:42,trace:false}).metrics);
 const b=batchV3(latest,{seed:42,count:10});for(const o of b.outcomes)assert.equal(o.winner,simulateV3(latest,{seed:o.seed,trace:false}).winner);
 const bad=makeScenarioV3();bad.rules.defenseRatio=0;assert.throws(()=>validateV3(bad),/defenseRatio/);
 const invalidCurve=makeScenarioV3();invalidCurve.skillDefinitions["連擊"].effects[0].strategyCurve.fire=[[20,2],[-60,1]];assert.throws(()=>validateV3(invalidCurve),/遞增/);
});
