import {test} from "node:test";
import assert from "node:assert/strict";
import {CARDS_V3,CATALOG_V3} from "../data/catalog-v3.mjs";
import {SKILLS_V3} from "../data/skills-v3.mjs";
import {SKILLS_PLAYER,PLAYER_PROFILE,PROTOTYPE_PROFILE} from "../data/player-balance-v1.mjs";
import {makeScenarioV3,simulateV3,batchV3} from "../src/v3.mjs";
import {validateV3,validateSkillV3,clone} from "../src/skill-schema-v3.mjs";
import {createCombatState,distance} from "../src/combat-state-v3.mjs";
import {planAction,executePlan,NORMAL_ATTACK} from "../src/skill-effects-v3.mjs";
function fixture(balanceProfile="prototype-v0.4"){
 const s=makeScenarioV3({team:["1003","3015","3002"],enemy:0,formation:"offense",balanceProfile});
 s.teams[1].units=s.teams[1].units.slice(0,3);s.board.tiles=[{x:2,y:3,kind:"grass"}];
 const pos=[[2,3],[1,3],[2,4],[3,3],[4,3],[3,4]];
 let i=0;
 for(const u of s.teams.flatMap(t=>t.units)){Object.assign(u,{x:pos[i][0],y:pos[i][1],skills:[],move:0});i++;}
 s.rules={...s.rules,baseHit:1,minHit:1,maxHit:1,critChance:0,variance:0,maxRounds:5};
 return s;
}
const state=s=>{const ctx=createCombatState(validateV3(s),11,true);ctx.round=1;return ctx;};
const at=u=>[{x:u.x,y:u.y,path:[]}];
const forceEffects=es=>es.map(e=>({...e,...(e.chance!==undefined||e.type==="status"?{chance:1}:{}),...(e.onHit?{onHit:forceEffects(e.onHit)}:{})}));
test("legacy catalog: 111 canonical skills plus old alias; legacy drum remains pending",()=>{
 const names=new Set(CARDS_V3.flatMap(c=>c.learnableSkills.map(x=>x.name)));
 assert.equal(names.size,120);assert.deepEqual([...names].filter(n=>SKILLS_V3[n]).concat("禁錮").sort(),Object.keys(SKILLS_V3).sort());
 assert.equal(CATALOG_V3.skillsImplemented,111);assert.equal(CATALOG_V3.skillsPartial,2);assert.equal(CATALOG_V3.skillsPending,1);assert.equal(CATALOG_V3.cardsWithPlayableSkills,287);
 for(const [name,k] of Object.entries(SKILLS_V3))validateSkillV3(name,k);
 for(const c of CARDS_V3){assert.ok(c.skills.length<=3);assert.ok(c.skills.every(n=>c.availableSkills.includes(n)&&SKILLS_V3[n].trigger!=="pending"));}
});
test("all active skill definitions have an eligible executable battle effect under controlled conditions",()=>{
 let n=0;
 for(const [profile,definitions] of [[PROTOTYPE_PROFILE,SKILLS_V3],[PLAYER_PROFILE,SKILLS_PLAYER]])for(const [name,orig] of Object.entries(definitions)){
  if(orig.trigger!=="turn")continue;n++;
  const s=fixture(profile),def={...clone(orig),chance:1,effects:forceEffects(orig.effects)};s.skillDefinitions[name]=def;s.teams[0].units[0].skills=[name];
  const ctx=state(s),[a,f1,f2,b,b1,b2]=ctx.units;for(const u of ctx.units)u.hp=550;
  if(def.condition?.status)a.statuses[def.condition.status]={source:a.id,expires:4};
  if(def.selector.filter?.status){b.statuses[def.selector.filter.status]={source:a.id,expires:4};}
  if(def.selector.filter?.anyStatus)f1.statuses[def.selector.filter.anyStatus[0]]={source:b.id,expires:4};
  if(def.selector.filter?.anyPositive||def.selector.filter?.positive){ctx.addModifier(b,{stat:"attack",factor:1.25},b,{name:"testBuff"});ctx.addModifier(b1,{stat:"attack",factor:1.25},b1,{name:"testBuff"});}
  const k=ctx.skills(a,"turn")[0],before=ctx.events.length,plan=planAction(ctx,a,k,at(a));
  assert.ok(plan,name+" could not plan");executePlan(ctx,a,plan);
  assert.equal(a.skillCounts[name],1,name);assert.ok(ctx.events.slice(before).some(e=>["attack","magic","heal","buff","debuff","status","dispel"].includes(e.kind)),name+" no effect");
 }
 assert.equal(n,164);
});
test("every passive and reaction modifier influences declared stat, with conditions and type checks",()=>{
 let n=0;
 for(const [name,k] of Object.entries(SKILLS_V3))for(const m of k.modifiers??[]){
  n++;const s=fixture();s.teams[0].units[0].skills=[name];const ctx=state(s),[a,,,b]=ctx.units;
  a.hp=200; if(m.when?.captain!==undefined)a.captain=m.when.captain;
  if(m.against?.type)b.type=m.against.type;
  const c={opponent:b,mode:m.against?.mode??"physical"},modified=ctx.stat(a,m.stat,c);a.skills=[];const base=ctx.stat(a,m.stat,c);
  // Some fixture base values are 0 (e.g. extra movement); additive passives still take effect.
  assert.notEqual(modified,base,name+" / "+m.stat);
 }
 assert.ok(n>=27);
});
test("guard interception, guard bypass, ranged-only guard, after-hit support, and dodge-triggered counter",()=>{
 for(const guardName of ["守護","信義仁","空蟬之術"]){
  const s=fixture();const a=s.teams[0].units[0],b=s.teams[1].units[0],g=s.teams[1].units[1];Object.assign(b,{x:4,y:3});Object.assign(g,{x:5,y:3,skills:[guardName]});s.skillDefinitions[guardName].chance=1;
  const ctx=state(s),[actor,,,target,guard]=ctx.units;target.hp=500;
  executePlan(ctx,actor,{k:NORMAL_ATTACK,p:at(actor)[0],targets:[target]});
  assert.equal(guard.intercepts,1,guardName);assert.equal(target.hp,500);
  const bypass={...NORMAL_ATTACK,name:"必中",effects:[{type:"damage",mode:"physical",power:1,sure:true,bypassGuard:true}]};executePlan(ctx,actor,{k:bypass,p:at(actor)[0],targets:[target]});
  assert.equal(guard.intercepts,1);assert.ok(target.hp<500);
 }
 let ctx,a,b;for(const counter of ["反擊","新陰流無形"]){const s=fixture();s.rules.baseHit=0;s.rules.minHit=0;s.rules.maxHit=0;s.teams[1].units[0].skills=[counter];s.skillDefinitions[counter].chance=1;ctx=state(s);[a,,,b]=ctx.units;executePlan(ctx,a,{k:NORMAL_ATTACK,p:at(a)[0],targets:[b]});assert.equal(b.skillCounts[counter],1);assert.ok(ctx.events.some(e=>e.kind==="reaction"&&e.trigger==="onMiss"));}
 const hit=fixture();hit.teams[1].units[1].skills=["援護射擊"];hit.skillDefinitions["援護射擊"].chance=1;hit.teams[0].units[0].attack=10;
 ctx=state(hit);[a,,,b]=ctx.units;b.hp=350;executePlan(ctx,a,{k:NORMAL_ATTACK,p:at(a)[0],targets:[b]});assert.equal(ctx.units[4].skillCounts["援護射擊"],1);
});
test("target-aware selection: forced unusable short-range skill falls back to normal shot",()=>{
 const s=fixture();s.teams[0].units=s.teams[0].units.slice(0,1);s.teams[1].units=s.teams[1].units.slice(0,1);
 const [a,b]=s.teams.map(t=>t.units[0]);Object.assign(b,{x:a.x+2,y:a.y});a.skills=["short"];s.skillDefinitions.short={...clone(SKILLS_V3["必中"]),chance:1,selector:{team:"enemy",mode:"single",range:1,radius:0}};s.rules.maxRounds=1;
 const result=simulateV3(s,{seed:1});assert.ok(result.events.some(e=>e.actor===a.id&&e.kind==="attack"&&e.skill===null));assert.ok(!result.events.some(e=>e.actor===a.id&&e.kind==="wait"));
});
test("magic debuff applied to correct target; strongest modifier and expiration; clear one category",()=>{
 const s=fixture(),a=s.teams[0].units[0];a.skills=["河越之夜襲"];s.skillDefinitions["河越之夜襲"].chance=1;
 const ctx=state(s),[u,,,b]=ctx.units;const initial=ctx.stat(b,"defense");const k=ctx.skills(u,"turn")[0];executePlan(ctx,u,planAction(ctx,u,k,at(u)));
 assert.ok(ctx.events.some(e=>e.kind==="magic"));assert.ok(ctx.stat(b,"defense")<initial);
 ctx.addModifier(b,{stat:"attack",factor:1.2},b,{name:"boost1"});ctx.addModifier(b,{stat:"attack",factor:1.4},b,{name:"boost2"});
 const boosted=ctx.stat(b,"attack");ctx.dispel(b,{positive:true,limit:1},u,{name:"喝破"});assert.ok(ctx.stat(b,"attack")<boosted);assert.ok(!b.modifiers.some(m=>m.factor>1&&m.stat==="attack"));assert.ok(b.modifiers.some(m=>m.factor<1&&m.stat==="attack"));
 ctx.round=4;ctx.expire();assert.equal(ctx.stat(b,"defense"),initial);
});
test("state conditions: hidden target not directly attackable, detection, charm switches allies, confusion prevents moving",()=>{
 const s=fixture();const ctx=state(s),[a,f1,f2,b,b1,b2]=ctx.units;
 b.statuses.hidden={source:b.id,expires:4};
 assert.ok(!planAction(ctx,a,NORMAL_ATTACK,at(a)).targets.includes(b));
 const reveal={...SKILLS_V3["伏兵看破"],name:"伏兵看破",chance:1};executePlan(ctx,a,planAction(ctx,a,reveal,at(a)));assert.ok(!b.statuses.hidden);
 a.statuses.charmed={source:b.id,expires:3};assert.ok(ctx.pools(a,"enemy").includes(f1));assert.ok(ctx.pools(a,"ally").includes(b));
 a.statuses.confused={source:b.id,expires:3};a.move=4;assert.equal(ctx.moveBudget(a),0);
 const cleanse={...SKILLS_V3["傳令"],name:"傳令",chance:1};executePlan(ctx,f1,planAction(ctx,f1,cleanse,at(f1)));assert.ok(!a.statuses.charmed&&!a.statuses.confused);
});
test("water navigation requires 安宅船; no occupied or blocked traversal; stacked attack bounded",()=>{
 const s=fixture();s.board.tiles=[{x:2,y:2,kind:"water"},{x:3,y:2,kind:"blocked"}];s.teams[0].units[0].move=3;
 const ctx=state(s),[a]=ctx.units;assert.ok(!ctx.reachable(a).some(p=>p.path.some(q=>q.x===2&&q.y===2)));
 a.skills=["安宅船"];assert.ok(ctx.reachable(a).some(p=>p.path.some(q=>q.x===2&&q.y===2)));assert.ok(!ctx.reachable(a).some(p=>p.path.some(q=>q.x===3&&q.y===2)));
 const m={stat:"attack",factor:1.1,stack:4,duration:99};for(let j=0;j<12;j++)ctx.addModifier(a,m,a,{name:"豬武士"});assert.equal(a.modifiers.find(x=>x.skill==="豬武士").layers,4);
});
test("v3 deterministic trace/headless and batch parity; versioned reference rules immutable",()=>{
 const s=makeScenarioV3({enemy:2,map:"river"}),before=JSON.stringify(s);const r=simulateV3(s,{seed:42});assert.deepEqual(r,simulateV3(s,{seed:42}));
 const {events,initial,board,...only}=r;assert.deepEqual(only,simulateV3(s,{seed:42,trace:false}));assert.equal(JSON.stringify(s),before);
 const many=batchV3(s,{seed:1,count:10});for(const o of many.outcomes)assert.equal(o.winner,simulateV3(s,{seed:o.seed,trace:false}).winner);
});
test("287 roster cards all execute v3; sampled trace movement/HP integrity and parity",()=>{
 for(let i=0;i<CARDS_V3.length;i++){const c=CARDS_V3[i],s=makeScenarioV3({team:[c.id],enemy:i%4}),r=simulateV3(s,{seed:i+1,trace:false});assert.ok(r.metrics.some(m=>m.cardId===c.id&&m.side===0));if(i%40===0){const {events,initial,board,...other}=simulateV3(s,{seed:i+1});assert.deepEqual(other,r);for(const e of events){const positions=new Set();for(const u of e.state){assert.ok(u.hp>=0&&u.hp<=u.maxHp);if(u.hp>0){const k=u.x+","+u.y;assert.ok(!positions.has(k));positions.add(k);}}if(e.kind==="move"){let last=e.from;for(const p of e.path){assert.equal(distance(last,p),1);last=p;}}}}}
});
test("reject malformed effect, unknown skill, pending skill and invalid board",()=>{
 const s=fixture();s.skillDefinitions["貓足"].modifiers[0].add="bad";assert.throws(()=>validateV3(s),/無效/);
 const p=fixture();p.teams[0].units[0].skills=["陣太鼓"];assert.throws(()=>validateV3(p),/技能/);
 const q=fixture();q.skillDefinitions["投石"].effects[0].onHit[0].status="invalid";assert.throws(()=>validateV3(q),/status/);
 const z=fixture();z.board.tiles.push({x:2,y:3,kind:"water"});assert.throws(()=>validateV3(z),/重複/);
});
