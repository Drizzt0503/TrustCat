import {CARDS,SKILLS,TYPES,MAPS,FORMATIONS,ENEMIES,DEFAULT_TEAM,DEFAULT_RULES_V2} from "../data/cards.mjs";
export const VERSION="0.2.0";
const copy=x=>JSON.parse(JSON.stringify(x));
const d=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y), clamp=(x,a,b)=>Math.min(b,Math.max(a,x)), key=(x,y)=>x+","+y, alive=u=>u.hp>0, cmp=(a,b)=>a<b?-1:a>b?1:0;
function check(ok,msg){if(!ok)throw new Error(msg);}
function number(v,lo,hi,label,int=false){check(Number.isFinite(v)&&v>=lo&&v<=hi&&(!int||Number.isInteger(v)),label+" 數值無效");}
function rng(seed){let s=seed>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
export function makeScenario({team=DEFAULT_TEAM,enemy=0,captain=team[0],formation="defense",map,weather,loadouts={},seed}={}){
 const foe=ENEMIES[enemy];check(foe,"關卡不存在");check(FORMATIONS[formation],"陣形不存在");check(Array.isArray(team)&&team.includes(captain),"主將必須在隊伍裡");
 const board=copy(MAPS[map??foe.map]);check(board,"地圖不存在");
 function makeTeam(ids,side,captainId,formation,name){
  const f=FORMATIONS[formation];const order=[captainId,...ids.filter(id=>id!==captainId)];check(new Set(ids).size===ids.length,"同卡不可重複");
  return {name,formation,attackMultiplier:f.attack,defenseMultiplier:f.defense,units:order.map((id,i)=>{
   const c=CARDS.find(c=>c.id===id);check(c,"武將不存在: "+id);const [x,y]=f.positions[i]??[];
   const selected=side===0?(loadouts[id]??c.skills):c.skills;
   check(Array.isArray(selected)&&selected.length<=3&&new Set(selected).size===selected.length&&selected.every(s=>c.availableSkills.includes(s)),"技能未在該武將資料");
   const {job,taiwanName,japanName,availableSkills,learnableSkills,cardSource,skillDataStatus,...combatCard}=c;
   return {...copy(combatCard),cardId:c.id,id:(side===0?"a":"b")+c.id,captain:id===captainId,x:side===0?x:board.width-1-x,y,skills:[...selected],move:TYPES[c.type].move,range:TYPES[c.type].range,maxHp:1000};
  })};
 }
 return {version:2,board,weather:weather??foe.weather,rules:copy(DEFAULT_RULES_V2),skillDefinitions:copy(SKILLS),teams:[makeTeam(team,0,captain,formation,"我方"),makeTeam(foe.ids,1,foe.ids[0],foe.formation,foe.name)]};
}
export function validate(s,{siegeGate=false}={}){
 check(s&&s.version===2,"需要 version:2 的 scenario");
 s=copy(s);const r=s.rules={...DEFAULT_RULES_V2,...s.rules},b=s.board;check(b&&["plain","mountain"].includes(b.terrain)&&Array.isArray(b.tiles),"地圖無效");
 number(b.width,3,20,"width",true);number(b.height,3,20,"height",true);
 check(["clear","rain"].includes(s.weather),"天氣無效");
 for(const k of ["hp","maxRounds","minDamage","buffTurns"])number(r[k],1,k==="hp"?10000:k==="maxRounds"?100:1000,k,true);
 for(const k of ["damageScale","defenseScale","magicScale","magicDefense","critMultiplier","plainCavalry","mountainInfantry","clearRanged","rainRanged","forestDamage"])number(r[k],0,10,k);
 for(const k of ["variance","baseHit","minHit","maxHit","critChance","guardHpThreshold","healThreshold","speedHitFactor"])number(r[k],0,1,k);
 check(r.minHit<=r.maxHit,"命中率上限小於下限");const tiles=new Map();
 for(const t of b.tiles){number(t.x,0,b.width-1,"tile x",true);number(t.y,0,b.height-1,"tile y",true);check(["blocked","forest"].includes(t.kind)&&!tiles.has(key(t.x,t.y)),"地形無效或重複");tiles.set(key(t.x,t.y),t.kind);}
 s.skillDefinitions={...copy(SKILLS),...s.skillDefinitions};const defs=s.skillDefinitions;
 check(typeof defs==="object","技能定義無效");
 for(const [name,k] of Object.entries(defs)){
  check(k&&["hit","area","magic","guard","cover","heal","passive","buff","counter"].includes(k.kind),"技能種類無效: "+name);
  if(k.kind!=="passive")number(k.chance,0,1,name+" chance");
  for(const p of ["power","defense","attack","strategy","speed","heal","lowDefense","mult","vsCavalry","strategyBuff"])if(k[p]!==undefined)number(k[p],0,10,name+" "+p);
  for(const p of ["range","radius","hits"])if(k[p]!==undefined)number(k[p],p==="radius"?0:1,20,name+" "+p,true);
  if(k.accuracy!==undefined)number(k.accuracy,-1,1,name+" accuracy");
  if(k.crit!==undefined)number(k.crit,0,1,name+" crit");
  if(["hit","area","magic","heal","cover","counter"].includes(k.kind))check(k.power!==undefined,name+" 需要 power");
 }
 check(Array.isArray(s.teams)&&s.teams.length===2,"必須兩隊");
 const ids=new Set(),locations=new Set();
 for(const t of s.teams){
  check(typeof t.name==="string"&&Array.isArray(t.units)&&t.units.length>=1&&t.units.length<=5,"隊伍必須 1–5 名");
  number(t.attackMultiplier??1,0,10,"陣型攻擊倍率");number(t.defenseMultiplier??1,0,10,"陣型防禦倍率");
  const cardIds=new Set();let cost=0,heads=0;
  for(const u of t.units){
   check(typeof u.id==="string"&&typeof u.name==="string"&&!ids.has(u.id),"武將 ID 重複");ids.add(u.id);
   check(!cardIds.has(u.cardId??u.id),"同卡不可重複");cardIds.add(u.cardId??u.id);
   check(TYPES[u.type]&&["火","地","風","水","空"].includes(u.element),"兵種或屬性無效");
   check(typeof u.captain==="boolean","主將標記無效");heads+=Number(u.captain);number(u.cost,.5,10,"cost");cost+=u.cost;
   for(const stat of ["attack","defense","speed","virtue","strategy"])number(u[stat],0,1000,stat,true);
   u.maxHp??=r.hp;number(u.maxHp,1,siegeGate&&t===s.teams[1]?12000:10000,"maxHp",true);number(u.move,0,10,"move",true);number(u.range,1,10,"range",true);
   number(u.x,0,b.width-1,"x",true);number(u.y,0,b.height-1,"y",true);
   check(!locations.has(key(u.x,u.y))&&tiles.get(key(u.x,u.y))!=="blocked","起點重複或阻擋");locations.add(key(u.x,u.y));
   check(Array.isArray(u.skills)&&u.skills.length<=3&&new Set(u.skills).size===u.skills.length&&u.skills.every(n=>Object.hasOwn(defs,n)),"只能配置 0–3 個不同已定義技能");
  }
  check(cost<=(siegeGate&&t===s.teams[1]?15:10)&&heads===1,"Cost 不超過 10 且恰好一位主將");
 }
 return s;
}
function path(actor,units,board,tiles,goal){
 const occupied=new Set(units.filter(u=>alive(u)&&u.id!==actor.id).map(u=>key(u.x,u.y))),queue=[{x:actor.x,y:actor.y,path:[]}],seen=new Set([key(actor.x,actor.y)]);
 for(let i=0;i<queue.length;i++){const p=queue[i];if(goal(p))return p.path;for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
  const x=p.x+dx,y=p.y+dy,k=key(x,y);if(x<0||y<0||x>=board.width||y>=board.height||seen.has(k)||occupied.has(k)||tiles.get(k)==="blocked")continue;seen.add(k);queue.push({x,y,path:[...p.path,{x,y}]});
 }}return null;
}
export function simulateV2(raw,{seed=1,trace=true}={}){number(seed,0,4294967295,"seed",true);check(typeof trace==="boolean","trace 無效");return run(validate(raw),seed,trace);}
function run(s,seed,trace){
 const r=s.rules,b=s.board,random=rng(seed),tiles=new Map(b.tiles.map(t=>[key(t.x,t.y),t.kind])),defs=s.skillDefinitions;
 const units=s.teams.flatMap((t,side)=>t.units.map(u=>({...u,side,hp:u.maxHp,buffs:{},damage:0,healing:0,actions:0,moves:0,intercepts:0,misses:0,skillActivations:0,skillCounts:{}})));
 const events=trace?[]:undefined;
 const snap=()=>units.map(({id,cardId,side,name,type,element,captain,x,y,hp,maxHp,buffs})=>({id,cardId,side,name,type,element,captain,x,y,hp,maxHp,buffs:copy(buffs)}));
 const initial=trace?snap():undefined;
 let round=0,turns=0,winner=null,reason="round_limit";
 const emit=(kind,a,extra={})=>{if(trace)events.push({index:events.length,round,kind,actor:a?.id??null,...extra,state:snap()});};
 const friends=a=>units.filter(u=>alive(u)&&u.side===a.side), foes=a=>units.filter(u=>alive(u)&&u.side!==a.side);
 const captain=side=>units.find(u=>u.side===side&&u.captain);
 const skills=(a,kind)=>a.skills.map(name=>({name,...defs[name]})).filter(k=>k.kind===kind);
 function stat(a,name){let v=a[name];for(const k of skills(a,"passive"))v*=k[name]??1;for(const k of skills(a,"guard"))v*=k[name]??1;if(name==="attack")v*=s.teams[a.side].attackMultiplier??1;if(name==="defense"){v*=s.teams[a.side].defenseMultiplier??1;if(a.hp/a.maxHp<.3)for(const k of skills(a,"passive"))v*=k.lowDefense??1;}if(a.buffs[name])v*=a.buffs[name].factor;return v;}
 function chance(a,k){if(k.chance===0||k.chance===1)return k.chance;return clamp(k.chance+(stat(a,"strategy")-65)*.001+(a.element==="空"?.06:0)+(k.kind==="heal"&&a.element==="水"&&a.cost>=2?.08:0),0,1);}
 function use(a,k){a.skillActivations++;a.skillCounts[k.name]=(a.skillCounts[k.name]??0)+1;emit("skill",a,{skill:k.name??null});}
 function buff(a,name,factor){if(factor)a.buffs[name]={factor,expires:round+r.buffTurns};}
 function move(a,goal){if(a.moved||!a.move)return false;const p=path(a,units,b,tiles,goal);const steps=p?.slice(0,Math.max(1,a.type==="cavalry"&&b.terrain==="mountain"?a.move-2:a.move)+(a.element==="風"?1:0));if(!steps?.length)return false;const from={x:a.x,y:a.y};Object.assign(a,steps.at(-1));a.moves+=steps.length;a.moved=true;emit("move",a,{from,path:steps});return true;}
 function terrain(a){if(a.type==="cavalry"&&b.terrain==="plain")return r.plainCavalry;if(a.type==="infantry"&&b.terrain==="mountain")return r.mountainInfantry;if(a.type==="ranged"){if(s.weather==="clear")return r.clearRanged;if(skills(a,"passive").some(k=>k.rain))return 1;return r.rainRanged;}return 1;}
 function damage(a,target,k={},reaction=false){
  if(!alive(a)||!alive(target))return;
  const physical=k.kind!=="magic";
  if(physical&&!k.sure){let hit=clamp(r.baseHit+(stat(a,"speed")-stat(target,"speed"))*r.speedHitFactor+(a.element==="風"?.05:0)-(target.element==="風"?.05:0)+(k.accuracy??0),r.minHit,r.maxHit);if(random()>=hit){a.misses++;emit("miss",a,{target:target.id,skill:k.name??null});return;}}
  const intended=target;let guard=null;
  if(physical&&!reaction&&k.kind!=="area"){
   for(const g of friends(target).filter(u=>u.id!==target.id).sort((x,y)=>d(x,target)-d(y,target)||cmp(x.id,y.id))){
    const gs=skills(g,"guard").find(sk=>d(g,target)<=(sk.range??1));
    if(gs&&target.hp/target.maxHp<=r.guardHpThreshold&&random()<chance(g,gs)){guard=gs;target=g;g.intercepts++;use(g,gs);emit("intercept",g,{target:intended.id,attacker:a.id});break;}
   }
  }
  let base=physical?stat(a,"attack")*r.damageScale*terrain(a)-stat(target,"defense")*r.defenseScale:stat(a,"strategy")*r.magicScale-stat(target,"strategy")*r.magicDefense;
  if(physical&&k.name)base+=(stat(a,"strategy")-stat(target,"strategy"))*.25;
  let amount=Math.max(r.minDamage,base*(k.power??1)*(target.type==="cavalry"?(k.vsCavalry??1):1));
  let critical=physical&&random()<clamp(r.critChance+(a.element==="風"?.05:0)+skills(a,"passive").reduce((sum,x)=>sum+(x.crit??0),0),0,.75);
  if(critical)amount*=r.critMultiplier;
  amount*=1+(random()*2-1)*r.variance;
  if(tiles.get(key(target.x,target.y))==="forest")amount*=r.forestDamage;
  if(guard)amount*=guard.mult??1;
  amount=Math.min(target.hp,Math.max(r.minDamage,Math.round(amount)));target.hp-=amount;a.damage+=amount;
  emit(physical?"attack":"magic",a,{target:target.id,intended:intended.id,amount,skill:k.name??null,critical});
  if(!alive(target))emit("ko",target,{attacker:a.id});
  // Reactions are single-layer; captain KO ends immediately, no chain reactions.
  if(reaction||!alive(captain(0))||!alive(captain(1))||!alive(target))return;
  if(d(a,target)===1){const c=skills(target,"counter").find(x=>random()<chance(target,x));if(c){use(target,c);damage(target,a,c,true);}}
  if(!alive(a)||!alive(captain(0))||!alive(captain(1)))return;
  if(intended.hp/intended.maxHp<.4){for(const g of friends(intended).filter(x=>x.id!==intended.id)){
   const c=skills(g,"cover").find(x=>d(g,a)<=(x.range??2)&&random()<chance(g,x));if(c){use(g,c);damage(g,a,c,true);break;}
  }}
 }
 function act(a){
  a.actions++;a.moved=false;
  // Heal first, but do not waste a turn when no healing target is available.
  const hurt=()=>friends(a).filter(x=>x.hp/x.maxHp<r.healThreshold).sort((x,y)=>x.hp/x.maxHp-y.hp/y.maxHp||cmp(x.id,y.id));
  for(const k of skills(a,"heal")){
   if(!hurt().length||random()>=chance(a,k))continue;
   const best=hurt()[0];if(!k.all&&d(a,best)>(k.range??2))move(a,p=>d(p,best)<=(k.range??2));
   if(!k.all&&d(a,best)>(k.range??2))continue;
   const targets=k.all?friends(a):k.radius!==undefined?friends(a).filter(u=>d(u,a)<=(k.range??2)): [best];
   if(!targets.some(t=>t.hp<t.maxHp))continue;
   use(a,k);for(const t of targets){const amount=Math.min(t.maxHp-t.hp,Math.round(stat(a,"virtue")*k.power*(1+stat(a,"strategy")/300)*skills(a,"passive").reduce((v,x)=>v*(x.heal??1),1)));if(amount>0){t.hp+=amount;a.healing+=amount;emit("heal",a,{target:t.id,amount,skill:k.name??null});}if(k.strategyBuff)buff(t,"strategy",k.strategyBuff);}return;
  }
  for(const k of skills(a,"buff")){
   if(random()>=chance(a,k))continue;
   const ts=k.self?[a]:friends(a).filter(t=>d(a,t)<=(k.range??2));
   const fields=["attack","defense","strategy"].filter(field=>k[field]!==undefined);
   if(!ts.some(t=>fields.some(f=>!t.buffs[f])))continue;
   use(a,k);for(const t of ts)for(const field of fields)buff(t,field,k[field]);emit("buff",a,{targets:ts.map(t=>t.id),skill:k.name??null,fields});return;
  }
  // A defensive guard attempts to stay near the captain; other formations advance normally.
  const guarding=skills(a,"guard").length&&s.teams[a.side].formation==="defense"&&!a.captain;
  if(guarding&&d(a,captain(a.side))>1)move(a,p=>d(p,captain(a.side))===1);
  const opponents=foes(a).sort((x,y)=>d(a,x)-d(a,y)||x.hp-y.hp||cmp(x.id,y.id));
  let k=a.skills.map(name=>({name,...defs[name]})).find(sk=>["hit","area","magic"].includes(sk.kind)&&(!sk.fieldOnly||b.terrain==="plain")&&random()<chance(a,sk));
  let range=k?.range??a.range;
  let target=opponents.find(t=>d(a,t)<=range);
  if(!target&&!guarding){
   for(const t of opponents){if(path(a,units,b,tiles,p=>d(p,t)<=range)!==null){move(a,p=>d(p,t)<=range);break;}}
   target=foes(a).filter(t=>d(a,t)<=range).sort((x,y)=>d(a,x)-d(a,y)||x.hp-y.hp||cmp(x.id,y.id))[0];
  }
  if(!target){emit("wait",a,{reason:"no_target"});return;}
  if(k){use(a,k);if(k.kind==="magic"||k.kind==="area"){for(const t of foes(a).filter(u=>d(u,target)<=(k.radius??1))){damage(a,t,k);if(!alive(captain(0))||!alive(captain(1))||!alive(a))break;}}else for(let n=0;n<(k.hits??1)&&alive(target)&&alive(a)&&alive(captain(0))&&alive(captain(1));n++)damage(a,target,k);}
  else damage(a,target);
 }
 for(round=1;round<=r.maxRounds;round++){
  for(const u of units)for(const [name,v] of Object.entries(u.buffs))if(v.expires<=round)delete u.buffs[name];
  const order=units.filter(alive).map(u=>({u,tie:random(),priority:TYPES[u.type].initiative+stat(u,"speed")+({"風":25,"空":15,"水":0,"火":-10,"地":-20}[u.element])})).sort((a,b)=>b.priority-a.priority||a.tie-b.tie||cmp(a.u.id,b.u.id));
  emit("round",null,{order:order.map(x=>x.u.id)});
  for(const {u} of order){if(!alive(u))continue;turns++;act(u);if(!alive(captain(0))||!alive(captain(1))){winner=alive(captain(0))?0:alive(captain(1))?1:null;reason="captain_ko";break;}}
  if(reason!=="round_limit")break;
 }
 round=Math.min(round,r.maxRounds);emit("end",null,{winner,reason});
 return {engineVersion:VERSION,seed,winner,reason,rounds:round,turns,weather:s.weather,teams:s.teams.map((t,side)=>({name:t.name,survivors:units.filter(u=>u.side===side&&alive(u)).length,remainingHp:units.filter(u=>u.side===side).reduce((sum,u)=>sum+u.hp,0)})),metrics:units.map(({id,cardId,side,name,hp,maxHp,damage,healing,actions,moves,intercepts,misses,skillActivations,skillCounts})=>({id,cardId,side,name,hp,maxHp,damage,healing,actions,moves,intercepts,misses,skillActivations,skillCounts})),...(trace?{initial,events,board:b}:{})};
}
export function batchV2(raw,{seed=1,count=100}={}){
 number(seed,0,4294967295,"seed",true);number(count,1,10000,"count",true);const s=validate(raw),wins=[0,0],outcomes=[];let draws=0,rounds=0;
 const totals=s.teams.flatMap((t,side)=>t.units.map(u=>({id:u.id,side,name:u.name,damage:0,healing:0,intercepts:0,misses:0,skillActivations:0,survives:0,skillCounts:{}})));
 for(let i=0;i<count;i++){const a=run(s,(seed+i)>>>0,false);if(a.winner===null)draws++;else wins[a.winner]++;rounds+=a.rounds;outcomes.push({seed:a.seed,winner:a.winner,rounds:a.rounds,reason:a.reason});
  a.metrics.forEach((m,j)=>{const t=totals[j];for(const f of ["damage","healing","intercepts","misses","skillActivations"])t[f]+=m[f];t.survives+=Number(m.hp>0);for(const [k,n] of Object.entries(m.skillCounts))t.skillCounts[k]=(t.skillCounts[k]??0)+n;});
 }
 return {engineVersion:VERSION,seed,count,wins,draws,winRates:wins.map(n=>n/count),drawRate:draws/count,meanRounds:rounds/count,units:totals.map(t=>({...t,meanDamage:t.damage/count,meanHealing:t.healing/count,survivalRate:t.survives/count})),outcomes};
}
