import {playerPhysicalBase,playerSkillMultiplier,playerHealRaw} from "./numeric-model-v3.mjs";
import {distance,cap,living,stable,beneficial} from "./combat-state-v3.mjs";
export const NORMAL_ATTACK={name:null,trigger:"turn",chance:1,selector:{team:"enemy",mode:"single",range:"weapon",radius:0},effects:[{type:"damage",mode:"physical",power:1}]};
const cannotReact=(ctx,u)=>ctx.hasStatus(u,"confused")||ctx.hasStatus(u,"charmed")||ctx.hasStatus(u,"hidden");
function statusUseful(ctx,u,e,a){
 const old=u.statuses[e.status];return !old||old.expires<=ctx.round+1||(e.status==="taunted"&&old.source!==a.id);
}
function effectValue(ctx,a,k,e,u){
 const t=e.to==="self"?a:u;
 if(!living(t)||!ctx.condition(t,e.when))return 0;
 switch(e.type){
 case "damage":return 1+Math.min(1,(1-t.hp/t.maxHp))*.3;
 case "heal":return t.hp/t.maxHp<ctx.r.healThreshold?(1-t.hp/t.maxHp)*3:0;
 case "modify":if(e.stat==="ultimateCharge"&&!ctx.ultimateSlots?.some(x=>x.casterId===t.id&&!x.used))return 0;return ctx.modifierUseful(t,e,k,a)?.6:0;
 case "status":return statusUseful(ctx,t,e,a)?1:0;
 case "dispel":return ctx.dispelUseful(t,e)?1.6:0;
 default:return 0;
 }
}
function selectorTargets(ctx,a,k,p){
 const q=k.selector,range=q.range==="weapon"?a.range:q.range,areaDistance=q.shape==="square"?(x,y)=>Math.max(Math.abs(x.x-y.x),Math.abs(x.y-y.y)):distance;
 // Simulated position substitutes for actor in distance calculations.
 const pos=u=>u.id===a.id?p:u;
 const hidden=u=>ctx.hasStatus(u,"hidden");
 const pool=ctx.pools(a,q.team).filter(u=>ctx.condition(u,q.filter,{actor:a}));
 const isEnemy=q.team==="enemy";
 let selectable=pool.filter(u=>(!isEnemy||q.includeHidden||!hidden(u))&&ctx.condition(u,q.anchorFilter,{actor:a}));
 const taunt=isEnemy&&a.statuses.taunted?ctx.byId(a.statuses.taunted.source):null;
 if(taunt&&living(taunt)&&pool.includes(taunt)&&!hidden(taunt))selectable=selectable.filter(u=>u===taunt);
 if(q.team==="self")return [[a]];
 if(q.mode==="all")return [isEnemy&&taunt&&living(taunt)&&selectable.includes(taunt)?[taunt]:pool];
 if(q.mode==="area"&&q.anchor==="self")return [pool.filter(u=>areaDistance(p,pos(u))<=q.radius)];
 if(q.mode==="line"){
  const groups=[];for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const targets=[];for(let i=1;i<=range;i++){const x=p.x+dx*i,y=p.y+dy*i;if(x<0||y<0||x>=ctx.b.width||y>=ctx.b.height||ctx.tile({x,y})==="blocked")break;
    const u=pool.find(t=>t.x===x&&t.y===y);if(u)targets.push(u);
   }
   if(targets.some(u=>selectable.includes(u)))groups.push(targets);
  }return groups;
 }
 const anchors=selectable.filter(u=>distance(p,pos(u))<=range).sort((x,y)=>distance(p,pos(x))-distance(p,pos(y))||x.hp-y.hp||stable(x.id,y.id));
 if(q.mode==="single")return anchors.map(u=>[u]);
 // Hidden units may be collateral damage of an AOE anchored to a visible target.
 return anchors.map(anchor=>pool.filter(u=>areaDistance(pos(u),pos(anchor))<=q.radius));
}
export function planAction(ctx,a,k,positions){
 let best=null;
 for(const p of positions){
  if(!ctx.condition(a,k.condition,{position:p}))continue;
  for(const targets of selectorTargets(ctx,a,k,p)){
   if(!targets.length)continue;
   let score=0,nonSelfUseful=false;
   for(const e of k.effects){
    if(e.to==="self"){score+=effectValue(ctx,a,k,e,a);continue;}
    for(const t of targets){const v=effectValue(ctx,a,k,e,t);score+=v;if(v>0)nonSelfUseful=true;}
   }
   // No offensive target, no pointless self-buff from an enemy-only skill.
   if(!score||(!nonSelfUseful&&k.selector.team==="enemy"))continue;
   // Prefer a useful action without unnecessary movement. Tie-break by stable scan order.
   score-=(p.cost??p.path.length)*ctx.r.actionMovePenalty;if(ctx.fc2&&ctx.directCaptain(a)&&k.selector.team==="enemy"&&targets.some(t=>t.captain))score+=.5;
   if(!best||score>best.score+1e-9)best={k,p,targets,score};
  }
 }
 return best;
}
function runNonDamage(ctx,a,k,e,t){
 if(!living(t)||!ctx.condition(t,e.when))return;
 if(e.type!=="status"&&e.chance!==undefined&&e.chance!==1&&ctx.random()>=e.chance)return;
 if(e.type==="heal"){
  const raw=ctx.fc2&&k.name==="陣中見舞"?(ctx.stat(a,"virtue")+1.4*Math.min(ctx.stat(a,"strategy"),140)+ctx.r.healTargetVirtueFactor*(ctx.stat(t,"virtue")-ctx.stat(a,"virtue")))*(e.power/1.2)*ctx.stat(t,"receivedHealing"):ctx.player?playerHealRaw(ctx.stat(a,"virtue"),ctx.stat(a,"strategy"),ctx.stat(t,"virtue"),e.power,ctx.r)*ctx.stat(t,"receivedHealing"):ctx.stat(a,"virtue")*e.power*(1+ctx.stat(a,"strategy")/300);
  const amount=Math.max(0,Math.min(t.maxHp-t.hp,Math.round(raw*ctx.stat(a,"healing"))));
  if(amount>0){t.hp+=amount;a.healing+=amount;ctx.emit("heal",a,{target:t.id,skill:k.name,amount});}
 }else if(e.type==="modify")ctx.addModifier(t,e,a,k);
 else if(e.type==="status")ctx.applyStatus(t,e,a,k);
 else if(e.type==="dispel")ctx.dispel(t,e,a,k);
}
function reactionCandidates(ctx,u,trigger){
 if(cannotReact(ctx,u))return [];
 return ctx.skills(u,trigger).filter(k=>ctx.condition(u,k.condition)).sort((x,y)=>y.chance-x.chance||stable(x.name,y.name));
}
// A reaction may execute one effect chain, but cannot trigger another reaction chain.
function react(ctx,reactor,attacker,k){
 ctx.use(reactor,k,[attacker]);ctx.emit("reaction",reactor,{target:attacker.id,skill:k.name,trigger:k.trigger});
 executeEffects(ctx,reactor,k,k.reaction.effects,[attacker],{reaction:true});
}
function dealDamage(ctx,a,intended,e,k,{reaction=false,area=false,targetCount=1}={}){
 const {r}=ctx;if(!living(a)||!living(intended)||ctx.ended())return null;
 const physical=e.mode==="physical";
 const atkContext={opponent:intended,mode:e.mode},defContext={opponent:a,mode:e.mode};
 if(physical&&!e.sure){
  const hit=cap(r.baseHit+(ctx.stat(a,"speed")-ctx.stat(intended,"speed"))*r.speedHitFactor+(a.element==="風"?r.windHitBonus:0)-(intended.element==="風"?r.windHitBonus:0)+ctx.stat(a,"accuracy",atkContext)-ctx.stat(intended,"evasion",defContext)+(e.accuracy??0),r.minHit,r.maxHit);
  if(ctx.random()>=hit){
   a.misses++;ctx.emit("miss",a,{target:intended.id,skill:k.name});
   if(!reaction&&!ctx.ended()){const c=reactionCandidates(ctx,intended,"onMiss").find(x=>distance(a,intended)<=x.reaction.range&&ctx.random()<ctx.chance(intended,x,{reaction:true}));if(c)react(ctx,intended,a,c);}
   return null;
  }
 }
 let target=intended,guardSkill=null;
 if(physical&&!reaction&&!area&&!e.bypassGuard){
  for(const g of ctx.pools(intended,"ally",{actual:true}).filter(u=>u.id!==intended.id&&u.id!==a.id).sort((x,y)=>distance(x,intended)-distance(y,intended)||stable(x.id,y.id))){
   const candidates=reactionCandidates(ctx,g,"beforeHit").filter(x=>distance(g,intended)<=x.reaction.range&&distance(a,intended)>=(x.reaction.minDistance??1)&&intended.hp/intended.maxHp<=(x.reaction.hpBelow??r.guardHpThreshold));
   // Comparable guard skills don't compound activation rolls; take highest chance eligible.
   const gs=candidates[0];
   if(gs&&ctx.random()<ctx.chance(g,gs,{reaction:true})){guardSkill=gs;target=g;g.intercepts++;ctx.use(g,gs,[intended]);ctx.emit("intercept",g,{target:intended.id,attacker:a.id,skill:gs.name});break;}
  }
 }
 const attackCtx={opponent:target,mode:e.mode},defenseCtx={opponent:a,mode:e.mode};
 let base=physical?(ctx.player?playerPhysicalBase(ctx.stat(a,"attack",attackCtx),ctx.stat(target,"defense",defenseCtx)*(e.defenseFactor??1),r,ctx.terrain(a)):ctx.stat(a,"attack",attackCtx)*r.damageScale*ctx.terrain(a)-ctx.stat(target,"defense",defenseCtx)*r.defenseScale):ctx.stat(a,"strategy",attackCtx)*r.magicScale-ctx.stat(target,"strategy",defenseCtx)*r.magicDefense;
 const delta=ctx.stat(a,"strategy")-ctx.stat(target,"strategy");
 if(physical&&k.name&&!ctx.player)base+=delta*r.skillStrategyDamageFactor;
 const power=physical&&k.name&&ctx.player?playerSkillMultiplier(e,delta,a.element,r):e.power;
 if(ctx.player&&e.multiTargetDecay)base/=1+e.multiTargetDecay*(targetCount-1);
 let amount=Math.max(r.minDamage,base*power*(target.type===e.vsType?(e.vsMultiplier??1):1)*(a.element===target.element?(e.sameElementMultiplier??1):1));
 const critical=physical&&ctx.random()<cap(r.critChance+(a.element==="風"?r.windCritBonus:0)+ctx.stat(a,"critChance",attackCtx),0,r.maxCritChance);
 if(critical)amount*=r.critMultiplier*ctx.stat(a,"critDamage",attackCtx);
 amount*=1+(ctx.random()*2-1)*r.variance;
 if(ctx.tile(target)==="forest")amount*=r.forestDamage;
 if(guardSkill)amount*=guardSkill.reaction.factor*(ctx.hasStatus(target,"guardVulnerable")?r.guardVulnerableMultiplier:1);
 amount*=ctx.stat(target,"damageTaken",defenseCtx);
 amount=Math.min(target.hp,Math.max(r.minDamage,Math.round(amount)));target.hp-=amount;a.damage+=amount;
 ctx.emit(physical?"attack":"magic",a,{target:target.id,intended:intended.id,amount,skill:k.name,critical});
 if(!living(target))ctx.emit("ko",target,{attacker:a.id});
 // The actual interposing unit receives any on-hit abnormal statuses.
 if(!ctx.ended())for(const x of e.onHit??[]){const t=x.to==="self"?a:target;runNonDamage(ctx,a,k,x,t);}
 if(!reaction&&!ctx.ended()&&living(a)&&(ctx.player?physical:intended.hp/intended.maxHp<r.coverHpThreshold)){
  for(const g of ctx.pools(intended,"ally",{actual:true}).filter(u=>u.id!==intended.id&&u.id!==a.id).sort((x,y)=>distance(x,a)-distance(y,a)||stable(x.id,y.id))){
   const c=reactionCandidates(ctx,g,"afterHit").find(x=>distance(g,a)<=x.reaction.range&&(ctx.player?(x.reaction.hpAtMost!==undefined?intended.hp<=x.reaction.hpAtMost:intended.hp/intended.maxHp<=(x.reaction.hpBelow??r.coverHpThreshold)):intended.hp/intended.maxHp<(x.reaction.hpBelow??r.coverHpThreshold))&&ctx.random()<ctx.chance(g,x,{reaction:true}));
   if(c){react(ctx,g,a,c);break;}
  }
 }
 return target;
}
function executeEffects(ctx,a,k,effects,targets,{reaction=false}={}){
 for(const e of effects){
  if(!living(a)||ctx.ended())break;
  if(e.type!=="damage"){const ts=e.to==="self"?[a]:targets;for(const t of ts)runNonDamage(ctx,a,k,e,t);continue;}
  ctx.reveal(a,"attack");
  const multi=k.selector?.mode==="area"||k.selector?.mode==="all"||k.selector?.mode==="line";
  for(const t of targets){for(let hit=0;hit<(e.hits??1);hit++){
    if(!living(a)||!living(t)||ctx.ended())break;
    dealDamage(ctx,a,t,e,k,{reaction,area:multi,targetCount:targets.length});
   }if(ctx.ended()||!living(a))break;}
 }
}
export function executePlan(ctx,a,plan){
 const {k,p,targets}=plan;ctx.move(a,p);
 if(k.name)ctx.use(a,k,targets);
 executeEffects(ctx,a,k,k.effects,targets);
}
