// Pure, synchronous simulation. No browser, clock, persistence or network dependency.
export const ENGINE_VERSION = "0.1.0";
const clone = x => JSON.parse(JSON.stringify(x));
const key = (x,y) => x + "," + y;
const dist = (a,b) => Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const alive = u => u.hp > 0;
const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const sortBy = (xs, fn) => [...xs].sort(fn);
const bounded = (v,lo,hi) => Number.isFinite(v) && v>=lo && v<=hi;
function requireValue(ok, message) { if (!ok) throw new Error(message); }
function int(v,lo,hi,name){requireValue(Number.isInteger(v)&&bounded(v,lo,hi),name+" must be an integer in ["+lo+","+hi+"]");}
function num(v,lo,hi,name){requireValue(bounded(v,lo,hi),name+" must be in ["+lo+","+hi+"]");}
function rng(seed){
  let s=seed>>>0;
  return () => { s=(s+0x6D2B79F5)>>>0; let t=s; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; };
}
export const DEFAULT_RULES=Object.freeze({maxRounds:30,maxTeamSize:5,maxTeamCost:10,damageScale:1,defenseScale:0.65,damageVariance:0.15,minDamage:1,forestDamageMultiplier:0.8,healThreshold:0.65,guardMultiplier:0.85,skillDamageMultiplier:1.5});
export function validateScenario(raw) {
  requireValue(raw && typeof raw==="object" && !Array.isArray(raw),"scenario must be an object");
  const s=clone(raw), rules={...DEFAULT_RULES,...s.rules};
  for(const k of Object.keys(s.rules??{})) requireValue(k in DEFAULT_RULES,"unknown rule: "+k);
  int(rules.maxRounds,1,120,"maxRounds");int(rules.maxTeamSize,1,5,"maxTeamSize");
  num(rules.maxTeamCost,1,50,"maxTeamCost");
  for(const k of ["damageScale","defenseScale","guardMultiplier","skillDamageMultiplier","forestDamageMultiplier"]) num(rules[k],0,10,k);
  num(rules.damageVariance,0,0.99,"damageVariance");num(rules.healThreshold,0,1,"healThreshold");int(rules.minDamage,1,100,"minDamage");
  requireValue(s.board && Array.isArray(s.board.tiles),"board.tiles is required");
  int(s.board.width,3,20,"board.width");int(s.board.height,3,20,"board.height");
  const inside=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<s.board.width&&y<s.board.height;
  const tileMap=new Map();
  for(const t of s.board.tiles){
    requireValue(t && inside(t.x,t.y)&&["forest","blocked"].includes(t.kind),"invalid tile");
    requireValue(!tileMap.has(key(t.x,t.y)),"duplicate tile");tileMap.set(key(t.x,t.y),t.kind);
  }
  requireValue(Array.isArray(s.teams)&&s.teams.length===2,"exactly two teams required");
  const ids=new Set(), coords=new Set();
  for(let side=0;side<2;side++){
    const team=s.teams[side];
    requireValue(team && Array.isArray(team.units)&&team.units.length>=1&&team.units.length<=rules.maxTeamSize,"invalid team size");
    requireValue(typeof team.name==="string"&&team.name.length<=60,"invalid team name");
    let cost=0, captains=0;
    for(const u of team.units){
      requireValue(u && typeof u.id==="string"&&/^[A-Za-z0-9_-]{1,40}$/.test(u.id)&&!ids.has(u.id),"invalid/duplicate unit id");ids.add(u.id);
      requireValue(typeof u.name==="string"&&u.name.length<=60,"invalid unit name");
      requireValue(typeof u.captain==="boolean","captain must be boolean");captains+=Number(u.captain);
      requireValue(["infantry","cavalry","ranged","support"].includes(u.type),"invalid unit type");
      requireValue(["nearest","captain","weakest"].includes(u.priority??"nearest"),"invalid priority");u.priority??="nearest";
      num(u.cost,0.5,10,"cost");cost+=u.cost;
      int(u.maxHp,1,10000,"maxHp");int(u.attack,0,1000,"attack");int(u.defense,0,1000,"defense");int(u.speed,0,1000,"speed");
      int(u.move,0,10,"move");int(u.range,1,10,"range");
      requireValue(inside(u.x,u.y)&&tileMap.get(key(u.x,u.y))!=="blocked"&&!coords.has(key(u.x,u.y)),"invalid/occupied starting position");coords.add(key(u.x,u.y));
      const skill=u.skill??{kind:"none"};
      requireValue(["none","strike","heal","guard"].includes(skill.kind),"invalid skill");
      if(skill.kind==="strike") num(skill.chance,0,1,"skill.chance");
      if(skill.kind==="heal"){int(skill.power,1,10000,"skill.power");int(skill.range,1,10,"skill.range");}
      u.skill=skill;
    }
    requireValue(cost<=rules.maxTeamCost+1e-9,"team cost exceeds limit");requireValue(captains===1,"each team must have exactly one captain");
  }
  s.rules=rules;
  return s;
}
function pathTo(actor, units, board, tiles, goal) {
  const occupied=new Set(units.filter(u=>alive(u)&&u.id!==actor.id).map(u=>key(u.x,u.y)));
  const start={x:actor.x,y:actor.y,path:[]};
  const queue=[start], seen=new Set([key(start.x,start.y)]);
  for(let i=0;i<queue.length;i++){
    const p=queue[i]; if(goal(p)) return p.path;
    for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
      const x=p.x+dx,y=p.y+dy,k=key(x,y);
      if(x<0||y<0||x>=board.width||y>=board.height||seen.has(k)||occupied.has(k)||tiles.get(k)==="blocked") continue;
      seen.add(k);queue.push({x,y,path:[...p.path,{x,y}]});
    }
  }
  return null;
}
const snapshot=units=>units.map(({id,side,name,type,captain,x,y,hp,maxHp})=>({id,side,name,type,captain,x,y,hp,maxHp}));
export function simulate(raw,{seed=1,trace=true}={}){
  int(seed,0,4294967295,"seed"); requireValue(typeof trace==="boolean","trace must be boolean");
  return runValidated(validateScenario(raw),seed,trace);
}
function runValidated(s,seed,trace){
  const {rules:r,board}=s,random=rng(seed),tiles=new Map(board.tiles.map(t=>[key(t.x,t.y),t.kind]));
  const units=s.teams.flatMap((t,side)=>t.units.map(u=>({...u,side,hp:u.maxHp,damage:0,healing:0,intercepts:0,skillActivations:0,actions:0,moves:0})));
  const initial=trace?snapshot(units):undefined,events=trace?[]:undefined;
  let round=0,turns=0,winner=null,reason="round_limit";
  const emit=(kind,actor,details={})=>{if(trace)events.push({index:events.length,round,kind,actor:actor?.id??null,...details,state:snapshot(units)});};
  const captain = side=>units.find(u=>u.side===side&&u.captain);
  const enemies=a=>units.filter(u=>alive(u)&&a.side!==u.side);
  const allies=a=>units.filter(u=>alive(u)&&a.side===u.side);
  function prefer(a,candidates){
    return sortBy(candidates,(b,c)=>{
      if(a.priority==="captain"&&b.captain!==c.captain)return Number(c.captain)-Number(b.captain);
      if(a.priority==="weakest"&&b.hp!==c.hp)return b.hp-c.hp;
      return dist(a,b)-dist(a,c)||b.hp-c.hp||cmp(b.id,c.id);
    });
  }
  function moveToward(a,go){
    if(!a.move||a.movedThisTurn) return false;
    const route=pathTo(a,units,board,tiles,go);
    if(!route?.length)return false;
    const steps=route.slice(0,a.move),from={x:a.x,y:a.y};Object.assign(a,steps.at(-1));a.moves+=steps.length;a.movedThisTurn=true;
    emit("move",a,{from,path:steps});return true;
  }
  function healTarget(a){
    return sortBy(allies(a).filter(u=>u.hp/u.maxHp<r.healThreshold),(b,c)=>b.hp/b.maxHp-c.hp/c.maxHp||dist(a,b)-dist(a,c)||cmp(b.id,c.id))[0];
  }
  function act(a){
    a.actions++;
    const skill=a.skill;
    // Healing or captain protection has priority over normal attack.
    if(skill.kind==="heal"){
      const target=healTarget(a);
      if(target){
        if(dist(a,target)>skill.range)moveToward(a,p=>dist(p,target)<=skill.range);
        if(dist(a,target)<=skill.range){
          const amount=Math.min(target.maxHp-target.hp,skill.power);
          target.hp+=amount;a.healing+=amount;a.skillActivations++;
          emit("heal",a,{target:target.id,amount});return;
        }
      }
    }
    if(skill.kind==="guard"){
      const c=captain(a.side);
      if(c.id!==a.id&&alive(c)&&dist(a,c)>1)moveToward(a,p=>dist(p,c)===1);
    }
    const opponents=prefer(a,enemies(a));
    let target=opponents.find(u=>dist(a,u)<=a.range);
    if(!target&&!(skill.kind==="guard"&&a.id!==captain(a.side).id&&dist(a,captain(a.side))===1)){
      // Pick first reachable preferred opponent; move only once per action.
      for(const candidate of opponents){
        const route=pathTo(a,units,board,tiles,p=>dist(p,candidate)<=a.range);
        if(route!==null){ target=candidate;break; }
      }
      // A heal/guard attempt may already have moved; prevent a second move.
      if(target&&dist(a,target)>a.range&&!a.movedThisTurn)moveToward(a,p=>dist(p,target)<=a.range);
    }
    if(!target||dist(a,target)>a.range){emit("wait",a,{reason:"no_target_in_range"});return;}
    const intended=target;
    const guard=target.captain?sortBy(allies(target).filter(u=>u.id!==target.id&&u.skill.kind==="guard"&&dist(u,target)===1),(b,c)=>cmp(b.id,c.id))[0]:null;
    if(guard){target=guard;guard.intercepts++;guard.skillActivations++;emit("intercept",guard,{target:intended.id,attacker:a.id});}
    const proc=skill.kind==="strike"&&random()<skill.chance;
    if(proc)a.skillActivations++;
    let damage=(a.attack*r.damageScale-target.defense*r.defenseScale)*(proc?r.skillDamageMultiplier:1);
    damage=Math.max(r.minDamage,damage);
    damage*=1+(random()*2-1)*r.damageVariance;
    if(tiles.get(key(target.x,target.y))==="forest")damage*=r.forestDamageMultiplier;
    if(guard)damage*=r.guardMultiplier;
    const amount=Math.min(target.hp,Math.max(r.minDamage,Math.round(damage)));
    target.hp-=amount;a.damage+=amount;
    emit(proc?"skill_hit":"attack",a,{target:target.id,intended:intended.id,amount});
    if(!alive(target))emit("ko",target,{attacker:a.id});
  }
  for(round=1;round<=r.maxRounds;round++){
    const order=units.filter(alive).map(u=>({u,tie:random()})).sort((a,b)=>b.u.speed-a.u.speed||a.tie-b.tie||cmp(a.u.id,b.u.id));
    emit("round",null,{order:order.map(x=>x.u.id)});
    for(const {u} of order){
      if(!alive(u))continue;
      u.movedThisTurn=false;turns++;
      act(u);
      if(!alive(captain(0))||!alive(captain(1))){winner=alive(captain(0))?0:1;reason="captain_ko";break;}
    }
    if(winner!==null)break;
  }
  round=Math.min(round,r.maxRounds);
  emit("end",null,{winner,reason});
  const metrics=units.map(({id,side,name,hp,maxHp,damage,healing,intercepts,skillActivations,actions,moves})=>({id,side,name,hp,maxHp,damage,healing,intercepts,skillActivations,actions,moves}));
  return {engineVersion:ENGINE_VERSION,seed,winner,reason,rounds:round,turns,teams:s.teams.map((t,side)=>({name:t.name,remainingHp:units.filter(u=>u.side===side).reduce((sum,u)=>sum+u.hp,0),survivors:units.filter(u=>u.side===side&&alive(u)).length})),metrics,...(trace?{board,initial,events}:{})};
}
export function batch(raw,{seed=1,count=100}={}){
  int(seed,0,4294967295,"seed");int(count,1,10000,"count");
  const s=validateScenario(raw);
  const wins=[0,0],totals={rounds:0,turns:0},units=s.teams.flatMap((t,side)=>t.units.map(u=>({id:u.id,side,name:u.name,damage:0,healing:0,intercepts:0,skillActivations:0,actions:0,moves:0,survived:0,remainingHp:0})));
  const outcomes=[];let draws=0;
  for(let i=0;i<count;i++){
    const result=runValidated(s,(seed+i)>>>0,false);
    if(result.winner===null)draws++;else wins[result.winner]++;
    totals.rounds+=result.rounds;totals.turns+=result.turns;
    for(let j=0;j<units.length;j++){const t=units[j],m=result.metrics[j];for(const k of ["damage","healing","intercepts","skillActivations","actions","moves"])t[k]+=m[k];t.survived+=Number(m.hp>0);t.remainingHp+=m.hp;}
    outcomes.push({seed:result.seed,winner:result.winner,rounds:result.rounds,turns:result.turns,reason:result.reason});
  }
  return {engineVersion:ENGINE_VERSION,seed,count,wins,draws,winRates:wins.map(w=>w/count),drawRate:draws/count,meanRounds:totals.rounds/count,meanTurns:totals.turns/count,units:units.map(u=>({id:u.id,side:u.side,name:u.name,...Object.fromEntries(Object.entries(u).filter(([k])=>!["id","side","name"].includes(k)).map(([k,v])=>[k==="survived"?"survivalRate":"mean"+k[0].toUpperCase()+k.slice(1),v/count]))})),outcomes};
}
