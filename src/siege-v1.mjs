import {SIEGE_RULES as R,SIEGE_MAPS,SIEGE_SOURCES} from "../data/siege-v1.mjs";
import {LANES} from "../data/campaign-v1.mjs";
import {ensure,numeric,clone} from "./skill-schema-v3.mjs";
import {modeBattle,modeScenario,modeRice,modeRandom} from "./mode-battle-v1.mjs";
import {cardById,ownedById,meritRank} from "./progression-v1.mjs";
import {villageStats} from "./village-v1.mjs";
import {snapshotEnemy,snapshotReference} from "./snapshot-team-v1.mjs";
import {simulateV3} from "./v3.mjs";
export const SIEGE_CATALOG={version:1,rules:R,maps:SIEGE_MAPS,sources:SIEGE_SOURCES};
const int=(x,a,b,n)=>numeric(x,a,b,n,true),isRecord=o=>o&&typeof o==="object"&&!Array.isArray(o);
const mapOf=m=>SIEGE_MAPS.find(x=>x.id===m.castle),width=9,height=8;
const idx=(x,y)=>y*width+x,xy=i=>[i%width,Math.floor(i/width)];
const START=[idx(1,7),idx(4,7),idx(7,7)],DEF=idx(4,0);
const char=(m,i)=>mapOf(m).tiles[Math.floor(i/width)]?.[i%width]??"#";
const gateId=c=>({g:"g1",G:"g2",j:"g3",H:"main"}[c]??null);
const rear=c=>({r:["g1"],R:["g1","g2"],s:["g3"]}[c]??[]);
const neighbors=i=>{const [x,y]=xy(i);return [[x-1,y],[x+1,y],[x,y-1],[x,y+1]].filter(([a,b])=>a>=0&&a<width&&b>=0&&b<height).map(([a,b])=>idx(a,b));};
const gateCells=(m,id)=>Array.from({length:width*height},(_,i)=>i).filter(i=>gateId(char(m,i))===id);
const zone=(m,i)=>{const [x,y]=xy(i);if(y>=6)return "attack";if(y<=3)return "main";return x<=2?"g1":x>=6?"g3":"g2";};
const occupied=(m,i)=>zone(m,i)==="attack"||!!m.gates[zone(m,i)]?.captured;
const open=(m,i,side)=>{const c=char(m,i),g=gateId(c);return c!=="#"&&c!=="t"&&(side==="defend"||(!g||m.gates[g].captured)&&rear(c).every(id=>m.gates[id].captured));};
const visible=(m,side,b)=>b.side===side||b.revealedUntil>=m.minute||(side==="attack"?occupied(m,b.pos):!occupied(m,b.pos));
const adjacent=(a,b)=>a===b||neighbors(a).includes(b);
const activeBot=b=>b.cooldown===0;
const army=s=>s.army.ids.map(id=>ownedById(s,id));
const ready=s=>army(s).every(u=>u.hp>0);
const sideHome=b=>b.side==="attack"?b.home:DEF;
const hpTotal=o=>Object.values(o.hp).reduce((a,b)=>a+b,0);
const bump=x=>(Math.imul(1664525,x)+1013904223)>>>0;
function rnd(m){m.rng=bump(m.rng);return m.rng;}
export function freshSiege(){return {version:1,status:"idle",event:0,day:0,played:0,totalPoints:0,wins:0,rounds:[],rivals:{},eventReward:null,castle:null,match:null};}
export const siegeActive=s=>!!s.modes?.siege?.match&&s.modes.siege.match.status==="active";
export function validateSiege(v){
 ensure(isRecord(v)&&v.version===1&&["idle","active","completed"].includes(v.status),"攻城戰存檔無效");int(v.event,0,1e6,"攻城戰期數");int(v.day,0,R.days,"攻城戰日期");int(v.played,0,R.perDay,"今日場次");int(v.totalPoints,0,1e6,"總戰功");int(v.wins,0,R.days*R.perDay,"勝場");
 ensure(Array.isArray(v.rounds)&&v.rounds.length<=R.days*R.perDay&&isRecord(v.rivals)&&Object.keys(v.rivals).length<=R.days*R.perDay*19,"攻城戰紀錄無效");
 for(const r of Object.values(v.rivals)){ensure(typeof r.name==="string","戰功榜名稱錯誤");int(r.points,0,1e6,"戰功榜分數");}
 if(v.status==="idle"){ensure(v.event===0&&v.day===0&&v.played===0&&v.castle===null&&v.match===null,"未報名狀態錯誤");return v;}
 ensure(v.event>0&&v.day>=1&&SIEGE_MAPS.some(x=>x.id===v.castle),"攻城戰期數或地圖無效");
 ensure(v.rounds.every((r,i)=>isRecord(r)&&r.day>=1&&r.day<=v.day&&i<R.days*R.perDay&&["attack","defend"].includes(r.side)&&["attack","defend","abandoned"].includes(r.winner)&&Number.isSafeInteger(r.points)&&r.points>=0),"攻城戰結算無效");
 ensure(v.totalPoints===v.rounds.reduce((n,r)=>n+r.points,0)&&v.wins===v.rounds.filter(r=>r.winner===r.side).length,"攻城戰累計不符");
 const m=v.match;if(!m)return v;ensure(m.castle===v.castle&&["active","finished"].includes(m.status)&&["attack","defend"].includes(m.side),"本陣狀態錯誤");
 int(m.minute,0,R.minutes,"攻城時間");int(m.rng,0,4294967295,"攻城種子");int(m.playerPos,0,width*height-1,"隊伍位置");int(m.playerHome,0,width*height-1,"出發陣");int(m.points,0,1e6,"本陣戰功");int(m.delay,0,1,"伏兵停滯");ensure(open(m,m.playerPos,m.side),"玩家位置不可通行");
 ensure(isRecord(m.gates)&&Object.keys(m.gates).length===4,"城門資料錯誤");
 for(const [k,g] of Object.entries(m.gates)){const cfg=mapOf(m).gates[k];ensure(cfg&&typeof g.captured==="boolean"&&isRecord(g.hp)&&Object.keys(g.hp).length===cfg.ids.length,"城門資料錯誤");cfg.ids.forEach((id,i)=>int(g.hp[id],0,cfg.hp[i],"城門兵力"));ensure(g.hp[cfg.ids[0]]!==0||g.captured,"城門攻陷不一致");}
 ensure(Array.isArray(m.bots)&&m.bots.length===19&&m.bots.filter(b=>b.side===m.side).length===9&&new Set(m.bots.map(b=>b.id)).size===19,"攻守人數錯誤");
 for(const b of m.bots){ensure(["attack","defend"].includes(b.side)&&typeof b.name==="string"&&Array.isArray(b.team?.units)&&b.team.units.length>=1&&b.team.units.length<=5&&b.team.units.some(u=>u.captain),"隊伍資料錯誤");int(b.pos,0,width*height-1,"隊伍位置");int(b.home,0,width*height-1,"出發位置");int(b.cooldown,0,R.respawnMinutes,"回營時間");int(b.delay,0,1,"伏兵停滯");int(b.points,0,1e6,"隊伍戰功");for(const u of b.team.units)int(b.hp[u.cardId],0,u.maxHp,"隊伍兵力");ensure(b.cooldown>0||b.hp[b.team.units.find(u=>u.captain).cardId]>0,"已敗退隊伍必須先整補");}
 ensure(Array.isArray(m.traps)&&m.traps.filter(t=>t.owner==="human").length<=R.ambushLimit&&m.traps.length<=R.ambushLimit+6&&Array.isArray(m.cooldowns)&&m.cooldowns.length<=R.ambushLimit*2,"伏兵資料錯誤");
 for(const t of m.traps){int(t.pos,0,width*height-1,"伏兵位置");ensure(["infantry","cavalry","ranged"].includes(t.type)&&["human","ai"].includes(t.owner),"伏兵兵種錯誤");}
 ensure(Array.isArray(m.log)&&m.log.length<=35,"攻城日誌錯誤");return v;
}
function path(m,from,targets,side){const want=new Set(targets),prev=new Map([[from,null]]),q=[from];for(let h=0;h<q.length;h++){const p=q[h];if(want.has(p)){const out=[];for(let n=p;n!==from;n=prev.get(n))out.unshift(n);return out;}for(const n of neighbors(p))if(!prev.has(n)&&open(m,n,side)){prev.set(n,p);q.push(n);}}return null;}
export const siegePath=(m,to)=>path(m,m.playerPos,[to],m.side);
export const siegeRice=s=>s.modes.siege.match?.side==="defend"?Math.ceil(modeRice(s)*R.defenseRiceFactor):R.attackRice;
const note=(m,text)=>{m.log=[`第 ${m.minute} 分 · ${text}`,...m.log].slice(0,35);};
function fromEnemy(team,boardWidth){const a=clone(team);for(const u of a.units){u.id="a"+u.cardId;u.x=boardWidth-1-u.x;}for(const x of a.ultimates??[]){x.casterId="a"+x.casterId.slice(1);x.linkerId="a"+x.linkerId.slice(1);}return a;}
function npcTeam(s,n,side){const lane=LANES[n%3],group=lane.opponents[Math.floor(n/3)%2],ids=group[n%group.length],name=(side==="attack"?"攻方":"守方")+"NPC "+String(n+1).padStart(2,"0"),sc=modeScenario(s,{ids,name,formation:["defense","offense","raid"][n%3],specialty:5+n%4,other:3,fullHp:true});return fromEnemy(sc.teams[1],sc.board.width);}
function gateTeam(s,m,id){const q=mapOf(m).gates[id],sc=modeScenario(s,{ids:q.ids,name:q.name,formation:"defense",specialty:q.specialty,other:q.other,enemyStats:Object.fromEntries(q.ids.map((c,i)=>[c,{hp:q.hp[i]}])),fullHp:true});return fromEnemy(sc.teams[1],sc.board.width);}
function fullHp(team){return Object.fromEntries(team.units.map(u=>[u.cardId,u.maxHp]));}
function liveTeam(team,hp){const t=clone(team);t.units=t.units.filter(u=>hp[u.cardId]>0).map(u=>({...u,initialHp:hp[u.cardId]}));t.ultimates=(t.ultimates??[]).filter(x=>t.units.some(u=>u.id===x.casterId)&&t.units.some(u=>u.id===x.linkerId));return t;}
function setHp(obj,result,side){for(const u of result.metrics.filter(x=>x.side===side))obj.hp[u.cardId]=u.hp;}
function retreat(b){b.pos=sideHome(b);b.cooldown=R.respawnMinutes;b.delay=0;}
function recover(b){b.hp=fullHp(b.team);b.cooldown=0;}
function logGate(m,id){const g=m.gates[id];g.captured=true;m.traps=m.traps.filter(t=>!occupied(m,t.pos));note(m,mapOf(m).gates[id].name+"陷落");}
function cfgFor(s,m){return {ids:army(s).map(u=>u.cardId),name:"攻城戰",fullHp:true,useUltimates:false,map:"plain"};}
function makeMatch(s,v,side,start,slots){
 const m={castle:v.castle,status:"active",side,minute:0,rng:Math.floor(modeRandom(s)*4294967296),playerPos:side==="attack"?START[start]:DEF,playerHome:side==="attack"?START[start]:DEF,points:0,delay:0,gates:{},bots:[],traps:[],cooldowns:[],log:[],winner:null};
 for(const [k,g] of Object.entries(mapOf(m).gates))m.gates[k]={captured:false,hp:Object.fromEntries(g.ids.map((id,i)=>[id,g.hp[i]]))};
 for(const group of ["attack","defend"])for(let i=0;i<10-(side===group?1:0);i++){const n=m.bots.length,snap=slots?.[n]??null,team=snap?clone(snap.team):npcTeam(s,i,group),home=group==="attack"?START[i%3]:DEF;m.bots.push({id:"b"+n,name:team.name,side:group,home,pos:home,points:0,delay:0,cooldown:0,revealedUntil:-1,team,hp:fullHp(team),snapshot:snap?snapshotReference(snap):null});}
 // AI defender ambushes are prototype; player can place their own up to total cap.
 for(let j=0;j<6;j++){const pos=[idx(1,4),idx(4,4),idx(7,4),idx(0,4),idx(8,4),idx(4,2)][j],type=j===3||j===4?"ranged":j%2?"infantry":"cavalry";m.traps.push({pos,type,owner:"ai",uid:null});}
 note(m,"雙方各十隊，開戰！");return m;
}
function targets(m,id){return gateCells(m,id).flatMap(p=>neighbors(p)).filter(p=>open(m,p,"attack"));}
function nextGate(m,pos){let best=null;for(const id of Object.keys(m.gates)){if(m.gates[id].captured)continue;const route=path(m,pos,targets(m,id),"attack");if(route&&(best===null||route.length<best.route.length))best={id,route};}return best;}
function trapAt(m,pos){return m.traps.filter(t=>t.type==="ranged"?neighbors(t.pos).includes(pos):t.pos===pos);}
function triggerTraps(s,m,pos,b=null){
 if(b?b.side!=="attack":m.side!=="attack")return;
 for(const t of trapAt(m,pos)){
  m.traps=m.traps.filter(x=>x!==t);m.cooldowns.push({pos:t.pos,type:t.type,until:m.minute+R.ambushCooldown});if(t.owner==="human")m.points+=R.ambushPoints;
  if(t.type==="infantry"){if(b)b.delay=R.infantryDelay;else m.delay=R.infantryDelay;}
  else{const damage=R.trapDamage[t.type];if(b){for(const id of Object.keys(b.hp))b.hp[id]=Math.max(b.hp[id]?1:0,b.hp[id]-damage);}else for(const u of army(s))u.hp=Math.max(u.hp?1:0,u.hp-damage);}
  if(b)b.revealedUntil=m.minute+1;note(m,(b?.name??"我方")+"遭"+({ranged:"鐵砲",cavalry:"騎馬",infantry:"足輕"}[t.type])+"伏兵");
 }
}
function playerRetreat(s,m){m.playerPos=m.playerHome;m.delay=0;}
function battlePlayer(s,m,{gate=null,bot=null},trace){
 if(!ready(s)||s.wallet.rice<siegeRice(s))return null;
 let team,enemyHp,snap;
 if(gate){team=gateTeam(s,m,gate);enemyHp=m.gates[gate].hp;snap={team:liveTeam(team,enemyHp),name:team.name};}
 else{team=bot.team;enemyHp=bot.hp;snap={...(bot.snapshot??{}),name:bot.name,team:liveTeam(team,enemyHp)};}
 const b=modeBattle(s,{...cfgFor(s,m),enemySnapshot:snap,siegeGate:!!gate,name:team.name,useUltimates:true,consumeUltimates:true,fullHp:false,persistHp:true,riceCost:siegeRice(s),rewards:{},countRewards:false},{trace});
 if(!bot?.snapshot)delete b.summary.opponentSnapshot;
 const win=b.summary.outcome==="win",foeCaptain=team.units.find(u=>u.captain);if(gate){setHp(m.gates[gate],b.result,1);m.points+=R.gateFightPoints;if(win||m.gates[gate].hp[foeCaptain.cardId]===0){logGate(m,gate);m.points+=R.gateCapturePoints;}if(!win)playerRetreat(s,m);}
 else{setHp(bot,b.result,1);m.points+=R.pvpPoints[b.summary.outcome];bot.points+=R.pvpPoints[win?"loss":b.summary.outcome==="loss"?"win":"draw"];bot.revealedUntil=m.minute+1;if(win||bot.hp[foeCaptain.cardId]===0)retreat(bot);if(!win)playerRetreat(s,m);}
 if(!ready(s))playerRetreat(s,m);
 note(m,"我方 "+b.summary.title+"・"+team.name);b.summary.siege={minute:m.minute,gate,points:m.points};return b;
}
function botBattle(s,m,attacker,defender=null,gate=null){
 const a=liveTeam(attacker.team,attacker.hp),enemy=gate?gateTeam(s,m,gate):defender.team,holder=gate?m.gates[gate]:defender;
 const d=liveTeam(enemy,holder.hp),sc=modeScenario(s,{...cfgFor(s,m),enemySnapshot:{team:d},siegeGate:!!gate});sc.teams[0]=a;const z=simulateV3(sc,{seed:rnd(m),trace:false});setHp(attacker,z,0);setHp(holder,z,1);
 const ca=attacker.team.units.find(u=>u.captain).cardId,cd=enemy.units.find(u=>u.captain).cardId;
 if(gate){attacker.points+=R.gateFightPoints;if(z.winner===0||holder.hp[cd]===0){logGate(m,gate);attacker.points+=R.gateCapturePoints;}if(z.winner!==0||attacker.hp[ca]===0)retreat(attacker);}
 else{const out=z.winner===0?"win":z.winner===1?"loss":"draw";attacker.points+=R.pvpPoints[out];defender.points+=R.pvpPoints[out==="win"?"loss":out==="loss"?"win":"draw"];attacker.revealedUntil=defender.revealedUntil=m.minute+1;if(z.winner!==0||attacker.hp[ca]===0)retreat(attacker);if(z.winner!==1||defender.hp[cd]===0)retreat(defender);}
}
function settle(s,v,winner,abandon=false){
 const m=v.match,points=abandon?0:m.points,won=winner===m.side&&!abandon,np=points*R.settlement.npPerPoint,gems=Math.floor(points*R.settlement.gemsPerPoint)+(won&&points>=R.settlement.minWinPoints?R.settlement.winGems:0);
 s.wallet.np+=np;s.wallet.gems+=gems;m.status="finished";m.winner=winner;const ranking=[m.points,...m.bots.map(x=>x.points)].filter(x=>x>m.points).length+1;v.totalPoints+=points;v.wins+=won?1:0;if(!abandon)for(const b of m.bots){const key=b.snapshot?.playerId??("npc:"+b.name),r=v.rivals[key]??={name:b.name,points:0};r.points+=b.points;}v.rounds.push({day:v.day,side:m.side,winner,points,minute:m.minute,ranking,np,gems});note(m,(winner==="attack"?"攻方攻陷本丸":winner==="defend"?"守方守住本丸":"退出本陣")+"・NP +"+np+" 寶石 +"+gems);return m.log[0];
}
function checkEnd(s,v){const m=v.match;if(m.gates.main.captured)return settle(s,v,"attack");if(m.minute>=R.minutes)return settle(s,v,"defend");return null;}
function playerCollision(s,m,trace,fought){
 if(!ready(s)||s.wallet.rice<siegeRice(s))return null;
 const rival=m.bots.find(b=>b.side!==m.side&&activeBot(b)&&!fought.has(b.id)&&adjacent(b.pos,m.playerPos));
 if(!rival)return null;
 const battle=battlePlayer(s,m,{bot:rival},trace);
 if(battle)fought.add(rival.id);
 return battle;
}
function tick(s,v,trace,beforeMove=null){
 const m=v.match;m.minute++;m.cooldowns=m.cooldowns.filter(t=>t.until>m.minute);
 // Player-initiated collisions and gate challenges occur in this minute,
 // before background movement. Share one engagement set with AI encounters.
 const fought=new Set();let battle=beforeMove?.(fought)??null;
 if(m.gates.main.captured||m.minute>=R.minutes){checkEnd(s,v);return battle;}
 for(const b of m.bots){if(b.cooldown){if(!fought.has(b.id)){b.cooldown--;if(!b.cooldown)recover(b);}continue;}if(b.delay){b.delay--;continue;}
  if(b.side==="attack"){const n=nextGate(m,b.pos);if(n?.route.length){b.pos=n.route[0];triggerTraps(s,m,b.pos,b);}}
  else{const targets=m.bots.filter(a=>a.side==="attack"&&activeBot(a)&&visible(m,"defend",a)).map(a=>a.pos);if(m.side==="attack"&&!occupied(m,m.playerPos))targets.push(m.playerPos);
   const p=targets.length?path(m,b.pos,targets,"defend"):path(m,b.pos,[idx(4,2)],"defend");if(p?.length)b.pos=p[0];}
 }
 // At most one player engagement per action. Every AI regiment, including
 // the player's opponent, may engage at most once in the same minute.
 if(!battle)battle=playerCollision(s,m,trace,fought);
 for(const a of m.bots.filter(b=>b.side==="attack"&&activeBot(b))){
  if(fought.has(a.id))continue;
  const d=m.bots.find(b=>b.side==="defend"&&activeBot(b)&&!fought.has(b.id)&&adjacent(a.pos,b.pos));
  if(d){botBattle(s,m,a,d);fought.add(a.id);fought.add(d.id);continue;}
  const n=nextGate(m,a.pos);if(n&&n.route.length===0){botBattle(s,m,a,null,n.id);fought.add(a.id);if(m.gates.main.captured)break;}
 }
 checkEnd(s,v);return battle;
}
export function siegeTrapQuote(s,uid,pos){const m=s.modes.siege.match,u=ownedById(s,uid),type=cardById(u.cardId).type;
 ensure(m?.status==="active"&&m.side==="defend","只有守方可放置伏兵");int(pos,0,width*height-1,"伏兵位置");ensure(!s.army.ids.includes(uid),"伏兵須為未出戰的養成武將");
 ensure(!occupied(m,pos)&&((type==="ranged"&&char(m,pos)==="t")||(type!=="ranged"&&char(m,pos)===".")),"此格不可配置該兵種");
 ensure(m.traps.filter(t=>t.owner==="human").length<R.ambushLimit&&!m.traps.some(t=>t.pos===pos&&t.type===type||t.uid===uid)&&!m.cooldowns.some(t=>t.pos===pos&&t.type===type),"伏兵已配置或冷卻中");
 return {type,cost:Math.ceil(meritRank(u.merit)[3]*R.defenseRiceFactor)};
}
export function siegeView(s){const m=s.modes.siege.match;if(!m)return null;return {width,height,tiles:Array.from({length:width*height},(_,i)=>({id:i,type:char(m,i),region:zone(m,i),open:open(m,i,m.side),captured:occupied(m,i),gate:gateId(char(m,i)),path:m.status==="active"?siegePath(m,i)?.length??null:null,units:m.bots.filter(b=>b.pos===i&&visible(m,m.side,b)).map(b=>({id:b.id,name:b.name,side:b.side,source:b.snapshot?.kind??"npc",hp:hpTotal(b)})),traps:m.traps.filter(t=>t.pos===i&&(m.side==="defend"||occupied(m,i))).map(t=>t.type)})),gates:Object.entries(m.gates).map(([id,g])=>({id,name:mapOf(m).gates[id].name,captured:g.captured,hp:hpTotal(g),units:mapOf(m).gates[id].ids.map(c=>({name:cardById(c).name,hp:g.hp[c]})),attackable:m.side==="attack"&&!g.captured&&targets(m,id).includes(m.playerPos)})),visibleCount:m.bots.filter(b=>visible(m,m.side,b)).length,standings:[{name:"我方",points:m.points,side:m.side},...m.bots.map(b=>({name:b.name,points:b.points,side:b.side}))].sort((a,b)=>b.points-a.points)};
}
export function siegeStep(s,a,{trace=true,formal=null}={}){
 const v=s.modes.siege,m=v.match;
 switch(a.type){
 case "siegeOpen":ensure(v.status!=="active"&&SIEGE_MAPS.some(x=>x.id===a.castle),"攻城戰尚未結束或地圖不存在");Object.assign(v,freshSiege(),{status:"active",event:v.event+1,day:1,castle:a.castle});return {event:"攻城戰開始 · "+mapOf({castle:a.castle}).name};
 case "siegeStart":{ensure(v.status==="active"&&(!m||m.status==="finished")&&v.played<R.perDay,"今日參戰次數已達上限或本陣未結束");ensure(["attack","defend","random"].includes(a.side)&&ready(s)&&s.army.ids.length>=2,"選擇攻守及補足軍團兵力");const start=a.start??1;int(start,0,2,"起始陣");const side=a.side==="random"?(modeRandom(s)<.5?"attack":"defend"):a.side;v.match=makeMatch(s,v,side,start,formal?.siege??[]);v.played++;return {event:"已報名"+(side==="attack"?"攻方":"守方")+"，本日第 "+v.played+" 陣"};}
 case "siegeNextDay":ensure(v.status==="active"&&(!m||m.status==="finished"),"先完成本陣");if(v.day===R.days){v.status="completed";v.match=null;const rank=1+Object.values(v.rivals).filter(r=>r.points>=v.totalPoints).length,gems=v.totalPoints>=R.settlement.eventMinPoints?(R.settlement.eventTopGems[rank]??0):0;s.wallet.gems+=gems;v.eventReward={rank,gems,certificate:gems>0};return {event:"三日攻城戰結束・總戰功 "+v.totalPoints+"・模擬排名 "+rank+(gems?"・軍忠狀及寶石 +"+gems:"")};}v.day++;v.played=0;v.match=null;return {event:"攻城戰第 "+v.day+" 日"};
 }
 ensure(m?.status==="active","尚未進入進行中的攻城戰");let battle=null,event="";
 switch(a.type){
 case "siegeChooseStart":int(a.start,0,2,"起始陣");ensure(m.side==="attack"&&START.includes(m.playerPos),"只能從起始陣切換");m.playerPos=m.playerHome=START[a.start];event="變更起始陣";break;
 case "siegeMove":{int(a.to,0,width*height-1,"目的地");const route=siegePath(m,a.to);ensure(route?.length>0,"該格無可通行路線");ensure(ready(s),"先補充兵力");if(m.delay){m.delay=0;battle=tick(s,v,trace);event="解除伏兵停滯";break;}
  for(const p of route){if(m.status!=="active")break;battle=tick(s,v,trace,fought=>{m.playerPos=p;triggerTraps(s,m,p);return playerCollision(s,m,trace,fought);});if(battle||m.delay)break;}
  event="進軍至 "+xy(m.playerPos).join(",")+"・第 "+m.minute+" 分";break;}
 case "siegeGate":ensure(m.side==="attack"&&Object.hasOwn(m.gates,a.gate)&&!m.gates[a.gate].captured&&targets(m,a.gate).includes(m.playerPos),"必須接近未攻陷的城門");ensure(!m.delay&&ready(s),"先解除伏兵或補兵");battle=tick(s,v,trace,()=>{const b=battlePlayer(s,m,{gate:a.gate},trace);ensure(b,"兵力或糧食不足");return b;});event=battle.summary.title+"・"+mapOf(m).gates[a.gate].name;break;
 case "siegeWait":{const n=a.minutes??1;int(n,1,5,"等待分鐘");m.delay=0;for(let i=0;i<n&&m.status==="active";i++){battle=tick(s,v,trace);if(battle)break;}event="等待・第 "+m.minute+" 分";break;}
 case "siegeHeal":{const us=army(s),cost=Math.ceil(us.reduce((n,u)=>n+1000-u.hp,0)/s.rules.restHpPerRice*villageStats(s).restFactor);ensure(cost>0&&s.wallet.rice>=cost,"無須補兵或糧食不足");s.wallet.rice-=cost;for(const u of us)u.hp=1000;battle=tick(s,v,trace);event="補充兵力，糧 -"+cost;break;}
 case "siegeTrap":{const q=siegeTrapQuote(s,a.uid,a.pos);ensure(s.wallet.rice>=q.cost,"糧食不足");s.wallet.rice-=q.cost;m.traps.push({pos:a.pos,type:q.type,uid:a.uid,owner:"human"});battle=tick(s,v,trace);event="伏兵配置完成，糧 -"+q.cost;break;}
 case "siegeAbandon":event=settle(s,v,"abandoned",true);break;
 default:throw Error("未知攻城行動 "+a.type);
 }
 if(m.status==="finished"&&a.type!=="siegeAbandon")event+=" ｜ "+m.log[0];return {event,...(battle?{battle}:{})};
}
