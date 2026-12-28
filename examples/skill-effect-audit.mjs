import {FC2_SKILLS,FC2_PROFILE} from '../data/fc2-profile-v1.mjs';
import {REVIEWED_SKILLS as OLD_SKILLS,SKILL_EFFECT_PROFILE as OLD_PROFILE,canonicalSkill} from '../data/skill-audit-v1.mjs';
import {PLAYER_PROFILE} from '../data/player-balance-v1.mjs';
import {initUltimates} from '../src/ultimates-v1.mjs';
import {makeScenarioV3} from '../src/v3.mjs';
import {validateV3,clone} from '../src/skill-schema-v3.mjs';
import {createCombatState} from '../src/combat-state-v3.mjs';
import {planAction,executePlan,NORMAL_ATTACK} from '../src/skill-effects-v3.mjs';
const fc2=process.argv.includes("--fc2"),REVIEWED_SKILLS=fc2?FC2_SKILLS:OLD_SKILLS,SKILL_EFFECT_PROFILE=fc2?FC2_PROFILE:OLD_PROFILE;
const fixture=()=>{const s=makeScenarioV3({team:["1003","3015","3002"],enemy:0,formation:"offense",balanceProfile:PLAYER_PROFILE,skillEffectProfile:SKILL_EFFECT_PROFILE});s.teams[1].units=s.teams[1].units.slice(0,3);s.board.tiles=[{x:2,y:3,kind:"grass"}];let i=0;const pos=[[2,3],[1,3],[2,4],[3,3],[4,3],[3,4]];for(const u of s.teams.flatMap(t=>t.units)){Object.assign(u,{x:pos[i][0],y:pos[i++][1],skills:[],move:0,maxHp:10000});}s.rules={...s.rules,baseHit:1,minHit:1,maxHit:1,critChance:0,windCritBonus:0,variance:0,maxRounds:5};return s;};
const at=u=>[{x:u.x,y:u.y,path:[]}];
const forceEffects=es=>es.map(e=>({...e,...(e.chance!==undefined||e.type==="status"?{chance:1}:{}),...(e.onHit?{onHit:forceEffects(e.onHit)}:{})}));
const state=s=>{const ctx=createCombatState(validateV3(s),11,true);ctx.round=1;initUltimates(ctx);return ctx;};
const results=[];
for(const [name,orig] of Object.entries(REVIEWED_SKILLS).filter(([name])=>canonicalSkill(name)===name)){
 try{
  let s=fixture(),def=clone(orig);if(def.trigger==='turn')def={...def,chance:1,effects:forceEffects(def.effects)};
  if(def.trigger==='beforeHit'||def.trigger==='onMiss'||def.trigger==='afterHit')def.chance=1;
  s.skillDefinitions[name]=def;if(def.condition?.tile)s.board.tiles=[{x:2,y:3,kind:def.condition.tile[0]}];
  if(def.trigger==="beforeHit"||def.trigger==="afterHit")s.teams[1].units[1].skills=[name];
  else if(def.trigger==="onMiss"){s.teams[1].units[0].skills=[name];s.rules.baseHit=0;s.rules.minHit=0;s.rules.maxHit=0;}
  else s.teams[0].units[0].skills=[name];
  const ctx=state(s),[a,f1,f2,b,b1,b2]=ctx.units;for(const u of ctx.units){u.hp=5500;u.job='忍者';}
  let checks=[];
  const record=(label,ok,why='')=>checks.push({label,ok:!!ok,why});
  if(def.trigger==='turn'){
   if(def.condition?.type)a.type=def.condition.type;
   if(name==="陣太鼓"||name==="三河的老狸貓")ctx.ultimateSlots=[{name:"醫心方",casterId:f1.id,linkerId:a.id,side:0,charge:0,used:false}];
   if(def.condition?.status)a.statuses[def.condition.status]={source:a.id,expires:4};
   if(def.selector.filter?.status)b.statuses[def.selector.filter.status]={source:a.id,expires:4};
   if(def.selector.filter?.anyStatus)for(const n of def.selector.filter.anyStatus)f1.statuses[n]={source:b.id,expires:4};
   if(def.selector.filter?.anyPositive||def.selector.filter?.positive||def.selector.anchorFilter?.anyPositive){ctx.addModifier(b,{stat:'attack',factor:1.25},b,{name:'testBuff'});ctx.addModifier(b1,{stat:'attack',factor:1.25},b1,{name:'testBuff'});}
   const k=ctx.skills(a,'turn')[0],before=ctx.events.length,plan=planAction(ctx,a,k,at(a));record('可找到合規目標',!!plan);
   if(plan){
    executePlan(ctx,a,plan);const es=ctx.events.slice(before);
    record('發動事件',a.skillCounts[name]===1);
    const checkEffect=(e,targets,trace)=>{
     const ts=e.to==='self'?[a]:targets;
     for(const t of ts){
      if(!ctx.condition(t,e.when))continue;
      const by=(k)=>trace.filter(x=>x.kind===k&&x.target===t.id&&x.skill===name);
      switch(e.type){
       case 'damage':{const hits=by(e.mode==='physical'?'attack':'magic');record('damage:'+t.id,hits.length===(e.hits??1)&&hits.every(x=>x.amount>0));if(e.onHit)for(const x of e.onHit)checkEffect(x,[t],trace);break;}
       case 'heal':record('heal:'+t.id,by('heal').some(x=>x.amount>0));break;
       case 'modify':{const matching=trace.filter(x=>['buff','debuff'].includes(x.kind)&&x.target===t.id&&x.skill===name&&x.fields?.includes(e.stat));record('mod:'+e.stat+':'+t.id,matching.some(x=>e.factor!==undefined?x.factor===e.factor:x.add===e.add));break;}
       case 'status':record('status:'+e.status+':'+t.id,by('status').some(x=>x.status===e.status));break;
       case 'dispel':{
        // A target in fixture's filtered pool is guaranteed to carry the relevant state.
        const dis=by('dispel');record('dispel:'+t.id,dis.some(x=>x.removed.length>0));break;
       }
      }
     }
    };
    for(const e of k.effects)checkEffect(e,plan.targets,es);
   }
  }else {
   if(def.trigger==='beforeHit'){b.x=4;b.y=3;b1.x=5;b1.y=3;b.hp=5000; executePlan(ctx,a,{k:NORMAL_ATTACK,p:at(a)[0],targets:[b]});record('護衛者攔截',b1.intercepts===1&&b.hp===5000);record('護衛承傷',b1.hp<5500);}
   else if(def.trigger==='afterHit'){b.hp=250;b1.x=3;b1.y=2;a.attack=10; // avoid KO of captain
     b.hp=300; b.defense=200; executePlan(ctx,a,{k:NORMAL_ATTACK,p:at(a)[0],targets:[b]});record('反擊事件',b1.skillCounts[name]===1);}
   else if(def.trigger==='onMiss'){executePlan(ctx,a,{k:NORMAL_ATTACK,p:at(a)[0],targets:[b]});record('反擊事件',b.skillCounts[name]===1);}
   const owner=def.trigger==='beforeHit'||def.trigger==='afterHit'?b1:def.trigger==='onMiss'?b:a;
   for(const m of def.modifiers??[]){
    owner.hp=1000;if(m.when?.captain!==undefined)owner.captain=m.when.captain;
    if(m.against?.type)b.type=m.against.type;
    const c={opponent:b,mode:m.against?.mode??"physical"};
    // Repeated modifiers test modifier family direction at an eligible HP (same-skill strongest bound).
    const modified=ctx.stat(owner,m.stat,c),saved=owner.skills;owner.skills=[];const baseline=ctx.stat(owner,m.stat,c);owner.skills=saved;
    const factor=m.factor??1,add=m.add??0,positive=factor>1||add>0;
    record('passive:'+m.stat,positive?modified>baseline:modified<baseline,'effective '+modified+' vs '+baseline);
   }
   if(name==='迅速'||name==='早合'){const withSkill=ctx.initiative(owner),saved=owner.skills;owner.skills=[];const without=ctx.initiative(owner);owner.skills=saved;record('initiative',withSkill>without);}
  }
  results.push({skill:name,trigger:def.trigger,total:checks.length,passed:checks.filter(x=>x.ok).length,checks});
 }catch(e){results.push({skill:name,trigger:orig.trigger,total:1,passed:0,checks:[{label:'exception',ok:false,why:e.message}]});}
}
console.log(JSON.stringify({skills:results.length,total:results.reduce((n,r)=>n+r.total,0),passed:results.reduce((n,r)=>n+r.passed,0),results},null,2));if(results.some(r=>r.passed!==r.total))process.exitCode=1;
