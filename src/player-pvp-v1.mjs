/** Server-only, opt-in asynchronous PvP. Browser saves remain independent. */
import {DatabaseSync} from "node:sqlite";
import {createHash,randomBytes,randomUUID} from "node:crypto";
import {createCampaign,validateCampaign} from "./campaign-v1.mjs";
import {modeScenario} from "./mode-battle-v1.mjs";
export const SNAPSHOT_SCHEMA=1;
const hash=x=>createHash("sha256").update(x).digest("hex");
const seed=()=>randomBytes(4).readUInt32BE();
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const check=(condition,status,message)=>{if(!condition)fail(status,message);};
const encode=JSON.stringify, decode=JSON.parse;
const tokenPattern=/^[0-9a-f]{64}$/;
const pub=row=>({kind:row.strategy?"simulated":"human",strategy:row.strategy??null,id:row.id,playerId:row.player_id,name:row.name,revision:row.revision,createdAt:row.created_at,schema:row.schema_version,team:decode(row.team_json)});
function combatScenario(state,name){
 const s=validateCampaign(state);
 const ids=s.army.ids.map(id=>s.owned.find(u=>u.uid===id).cardId);
 // The existing mode adapter materializes exactly the current trained stats,
 // active skills and eligible ultimate links. Its dummy opponent is discarded.
 const sc=modeScenario(s,{ids,formation:s.army.formation,map:"plain",weather:"clear",fullHp:true});
 sc.teams[0].name=name;
 return sc;
}
export function snapshotScenario(attacker,defender){
 const scenario=combatScenario(attacker.state,attacker.name),team=structuredClone(defender.team);
 for(const u of team.units){u.id="b"+u.cardId;u.x=scenario.board.width-1-u.x;}
 for(const ult of team.ultimates??[]){ult.casterId="b"+ult.casterId.slice(1);ult.linkerId="b"+ult.linkerId.slice(1);}
 scenario.teams[1]=team;
 return scenario;
}
export class PlayerPvpStore{
 constructor(path){
  this.db=new DatabaseSync(path);this.db.exec(`
   PRAGMA foreign_keys=ON;
   PRAGMA journal_mode=WAL;
   PRAGMA busy_timeout=5000;
   CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE,
    revision INTEGER NOT NULL, state_json TEXT NOT NULL, created_at TEXT NOT NULL
   );
   CREATE TABLE IF NOT EXISTS simulated_players (
    player_id TEXT PRIMARY KEY REFERENCES players(id),
    pool TEXT NOT NULL, slot INTEGER NOT NULL, strategy TEXT NOT NULL,
    initial_seed INTEGER NOT NULL, starter TEXT NOT NULL,
    policy_seed INTEGER NOT NULL, UNIQUE(pool,slot)
   );
   CREATE TABLE IF NOT EXISTS simulated_actions (
    player_id TEXT NOT NULL REFERENCES simulated_players(player_id),
    revision INTEGER NOT NULL, day INTEGER NOT NULL, action_json TEXT NOT NULL,
    event TEXT NOT NULL, battle_outcome TEXT, PRIMARY KEY(player_id,revision)
   );
   CREATE TABLE IF NOT EXISTS team_snapshots (
    id TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id),
    name TEXT NOT NULL, revision INTEGER NOT NULL, schema_version INTEGER NOT NULL,
    team_json TEXT NOT NULL, content_hash TEXT NOT NULL, created_at TEXT NOT NULL
   );
   CREATE TABLE IF NOT EXISTS published_teams (
    player_id TEXT PRIMARY KEY REFERENCES players(id),
    snapshot_id TEXT NOT NULL REFERENCES team_snapshots(id)
   );
   CREATE INDEX IF NOT EXISTS snapshots_player ON team_snapshots(player_id, created_at);
   CREATE TABLE IF NOT EXISTS snapshot_battles (
    id TEXT PRIMARY KEY, attacker_id TEXT NOT NULL REFERENCES players(id),
    defender_id TEXT NOT NULL REFERENCES players(id),
    defender_snapshot_id TEXT NOT NULL REFERENCES team_snapshots(id),
    attacker_revision INTEGER NOT NULL, seed INTEGER NOT NULL,
    scenario_json TEXT NOT NULL, result_json TEXT NOT NULL, created_at TEXT NOT NULL
   );
   CREATE INDEX IF NOT EXISTS battles_attacker ON snapshot_battles(attacker_id,created_at);
   CREATE INDEX IF NOT EXISTS battles_defender ON snapshot_battles(defender_id,created_at);
  `);
 }
 close(){this.db.close();}
 transaction(fn){this.db.exec("BEGIN IMMEDIATE");try{const out=fn();this.db.exec("COMMIT");return out;}catch(e){this.db.exec("ROLLBACK");throw e;}}
 create({name,starter}={},trustedSeed=seed()){
  check(typeof name==="string"&&name.trim().length>=1&&name.trim().length<=30&&!/[\u0000-\u001f\u007f]/.test(name),400,"玩家名稱須為1–30字");
  name=name.trim(); const state=createCampaign({seed:trustedSeed,starter}),id=randomUUID(),token=randomBytes(32).toString("hex");
  this.db.prepare("INSERT INTO players VALUES(?,?,?,?,?,?)").run(id,name,hash(token),0,encode(state),new Date().toISOString());
  return {id,name,revision:0,state,token};
 }
 simulatedPlayer(pool,slot){
  const row=this.db.prepare("SELECT p.id,p.name,p.revision,p.state_json,s.pool,s.slot,s.strategy,s.initial_seed,s.starter,s.policy_seed FROM simulated_players s JOIN players p ON p.id=s.player_id WHERE s.pool=? AND s.slot=?").get(pool,slot);
  return row?{id:row.id,name:row.name,revision:row.revision,state:decode(row.state_json),pool:row.pool,slot:row.slot,strategy:row.strategy,initialSeed:row.initial_seed,starter:row.starter,policySeed:row.policy_seed}:null;
 }
 createSimulated({pool,slot,strategy,initialSeed,starter,policySeed}){
  return this.transaction(()=>{
   check(!this.simulatedPlayer(pool,slot),409,"模擬玩家已存在");
   const {id}=this.create({name:"模擬 "+pool+"-"+String(slot).padStart(3,"0"),starter},initialSeed);
   this.db.prepare("INSERT INTO simulated_players VALUES(?,?,?,?,?,?,?)").run(id,pool,slot,strategy,initialSeed,starter,policySeed);
   return this.simulatedPlayer(pool,slot);
  });
 }
 applySimulated(player,action,z){
  check(this.db.prepare("SELECT 1 FROM simulated_players WHERE player_id=?").get(player.id),403,"只能自動操作模擬玩家");
  const revision=this.update(player,player.revision,z.state);
  this.db.prepare("INSERT INTO simulated_actions VALUES(?,?,?,?,?,?)").run(player.id,revision,player.state.worldDay,encode(action),z.event,z.battle?({0:"win",1:"loss"}[z.battle.result.winner]??"draw"):null);
  return {...player,revision,state:z.state};
 }
 snapshot(id){return this.db.prepare("SELECT s.*,sim.strategy FROM team_snapshots s LEFT JOIN simulated_players sim ON sim.player_id=s.player_id WHERE s.id=?").get(id);}
 authenticate(header){
  const token=typeof header==="string"&&header.startsWith("Bearer ")?header.slice(7):"";
  check(tokenPattern.test(token),401,"請先登入玩家帳號");
  const row=this.db.prepare("SELECT id,name,revision,state_json FROM players WHERE token_hash=?").get(hash(token));
  check(row,401,"登入金鑰無效");
  return {id:row.id,name:row.name,revision:row.revision,state:decode(row.state_json)};
 }
 checkRevision(player,revision){check(Number.isSafeInteger(revision)&&revision===player.revision,409,"存檔版本已變更，請重新讀取");}
 update(player,revision,state){
  this.checkRevision(player,revision);
  const change=this.db.prepare("UPDATE players SET state_json=?,revision=revision+1 WHERE id=? AND revision=?").run(encode(state),player.id,revision);
  check(change.changes===1,409,"存檔版本已變更，請重新讀取");
  return revision+1;
 }
 publish(player,revision){
  this.checkRevision(player,revision);
  return this.transaction(()=>{
   const current=this.db.prepare("SELECT revision FROM players WHERE id=?").get(player.id);
   check(current?.revision===revision,409,"存檔版本已變更，請重新讀取");
   const team=combatScenario(player.state,player.name).teams[0],body=encode(team),digest=hash(encode([SNAPSHOT_SCHEMA,body]));
   const previous=this.db.prepare("SELECT s.*,sim.strategy FROM published_teams p JOIN team_snapshots s ON s.id=p.snapshot_id LEFT JOIN simulated_players sim ON sim.player_id=s.player_id WHERE p.player_id=?").get(player.id);
   if(previous?.content_hash===digest)return pub(previous);
   const id=randomUUID(),date=new Date().toISOString();
   this.db.prepare("INSERT INTO team_snapshots VALUES(?,?,?,?,?,?,?,?)").run(id,player.id,player.name,revision,SNAPSHOT_SCHEMA,body,digest,date);
   this.db.prepare("INSERT INTO published_teams VALUES(?,?) ON CONFLICT(player_id) DO UPDATE SET snapshot_id=excluded.snapshot_id").run(player.id,id);
   return pub(this.snapshot(id));
  });
 }
 list(player,{limit=50,offset=0}={}){
  check(Number.isSafeInteger(limit)&&limit>=1&&limit<=100&&Number.isSafeInteger(offset)&&offset>=0&&offset<=1000000,400,"分頁無效");
  const rows=this.db.prepare("SELECT s.*,sim.strategy FROM published_teams p JOIN team_snapshots s ON s.id=p.snapshot_id LEFT JOIN simulated_players sim ON sim.player_id=s.player_id WHERE p.player_id<>? AND s.schema_version=? ORDER BY s.created_at DESC,s.id LIMIT ? OFFSET ?").all(player.id,SNAPSHOT_SCHEMA,limit,offset);
  return rows.map(pub);
 }
 match(player,kind="any"){
  check(["any","simulated","human"].includes(kind),400,"隊伍來源無效");
  const own=combatScenario(player.state,player.name).teams[0];
  const power=t=>t.units.reduce((n,u)=>n+u.attack+u.defense+u.speed+u.virtue+u.strategy+u.skills.reduce((a,k)=>a+12+5*(u.skillLevels?.[k]??1),0),0);
  const strength=power(own),rows=this.db.prepare("SELECT s.*,sim.strategy FROM published_teams p JOIN team_snapshots s ON s.id=p.snapshot_id LEFT JOIN simulated_players sim ON sim.player_id=s.player_id WHERE p.player_id<>? AND s.schema_version=?").all(player.id,SNAPSHOT_SCHEMA);
  const candidates=rows.map(pub).filter(x=>kind==="any"||x.kind===kind).map(x=>({team:x,difference:Math.abs(power(x.team)-strength)})).sort((a,b)=>a.difference-b.difference||a.team.id.localeCompare(b.team.id));
  if(!candidates.length)return {team:null};
  return candidates[seed()%Math.min(5,candidates.length)];
 }
 opponent(player,id){
  const row=this.db.prepare("SELECT s.*,sim.strategy FROM published_teams p JOIN team_snapshots s ON s.id=p.snapshot_id LEFT JOIN simulated_players sim ON sim.player_id=s.player_id WHERE s.id=? AND s.schema_version=?").get(id,SNAPSHOT_SCHEMA);
  check(row,404,"此隊伍未發布或已更新，請重新整理");
  check(row.player_id!==player.id,400,"不可對戰自己的快照");
  return pub(row);
 }
 withdraw(player){this.db.prepare("DELETE FROM published_teams WHERE player_id=?").run(player.id);}
 record(attacker,defender,scenario,result){
  const id=randomUUID(),createdAt=new Date().toISOString();
  this.db.prepare("INSERT INTO snapshot_battles VALUES(?,?,?,?,?,?,?,?,?)").run(id,attacker.id,defender.playerId,defender.id,attacker.revision,result.seed,encode(scenario),encode(result),createdAt);
  return {id,createdAt,attackerId:attacker.id,defenderId:defender.playerId,defenderSnapshotId:defender.id,attackerRevision:attacker.revision,scenario,result};
 }
 replay(player,id){
  const row=this.db.prepare("SELECT * FROM snapshot_battles WHERE id=? AND (attacker_id=? OR defender_id=?)").get(id,player.id,player.id);
  check(row,404,"找不到戰報");
  return {id,createdAt:row.created_at,attackerId:row.attacker_id,defenderId:row.defender_id,defenderSnapshotId:row.defender_snapshot_id,attackerRevision:row.attacker_revision,scenario:decode(row.scenario_json),result:decode(row.result_json)};
 }
 history(player){
  return this.db.prepare("SELECT id,attacker_id,defender_id,defender_snapshot_id,seed,created_at,json_extract(result_json,'$.winner') AS winner FROM snapshot_battles WHERE attacker_id=? OR defender_id=? ORDER BY created_at DESC,id LIMIT 50").all(player.id,player.id);
 }
}
export async function routePlayerPvp({store,method,url,authorization,data,compute}){
 const path=url.pathname;
 if(path==="/api/player-pvp/status"&&method==="GET")return {enabled:!!store,schema:SNAPSHOT_SCHEMA};
 check(store,503,"玩家快照資料庫未啟用");
 if(path==="/api/player-pvp/players"&&method==="POST")return store.create({name:data.name,starter:data.starter});
 const player=store.authenticate(authorization);
 if(path==="/api/player-pvp/me"&&method==="GET")return player;
 if(path==="/api/player-pvp/action"&&method==="POST"){
  store.checkRevision(player,data.revision);
  const z=await compute("campaign-action",{state:player.state,action:data.action,trace:data.trace??false});
  return {...z,revision:store.update(player,data.revision,z.state)};
 }
 if(path==="/api/player-pvp/publish"&&method==="POST")return store.publish(player,data.revision);
 if(path==="/api/player-pvp/withdraw"&&method==="POST"){store.withdraw(player);return {ok:true};}
 if(path==="/api/player-pvp/teams"&&method==="GET")return {teams:store.list(player,{limit:Number(url.searchParams.get("limit")??50),offset:Number(url.searchParams.get("offset")??0)})};
 if(path==="/api/player-pvp/match"&&method==="GET")return store.match(player,url.searchParams.get("kind")??"any");
 if(path==="/api/player-pvp/challenge"&&method==="POST"){
  store.checkRevision(player,data.revision);
  check(typeof data.snapshotId==="string",400,"請選擇已發布隊伍");
  const defender=store.opponent(player,data.snapshotId),scenario=snapshotScenario(player,defender);
  const result=await compute("battle",{scenario,seed:seed(),trace:true});
  return store.record(player,defender,scenario,result);
 }
 if(path==="/api/player-pvp/history"&&method==="GET")return {battles:store.history(player)};
 if(path.startsWith("/api/player-pvp/replay/")&&method==="GET")return store.replay(player,path.slice("/api/player-pvp/replay/".length));
 fail(404,"not found");
}
