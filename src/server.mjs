import {PLANNER_CATALOG,catalogCard,evaluatePlan} from "./catalog-planner-v1.mjs";
import {validateCampaign} from "./campaign-v1.mjs";
import {PVE_ENCOUNTER_REFERENCE} from "./pve-encounter-reference.mjs";
import {GAME_MODE_CATALOG} from "./game-modes-v1.mjs";
import {FC2_CURVES,FC2_CARD_SOURCES,FC2_AFFINITY,FC2_SPECIAL_AFFINITY} from "../data/fc2-card-data-v1.mjs";
import {TRAIN_COSTS,TRAIN_ORBS,SKILL_CLASS,HISTORICAL_PROGRESSION_SOURCES} from "../data/historical-progression-v2.mjs";
import {FC2_FORMATIONS} from "../data/fc2-battle-v1.mjs";
import {SKILL_TRANSFER_RESTRICTIONS,SKILL_AUDIT_SOURCES} from "../data/skill-audit-v1.mjs";
import {FC2_SKILLS as REVIEWED_SKILLS,FC2_PROFILE as SKILL_EFFECT_PROFILE,FC2_CATALOG as CATALOG_REVIEWED,FC2_CARDS as CARDS_REVIEWED} from "../data/fc2-profile-v1.mjs";
import {LEVEL_SKILLS} from "./skill-growth-v1.mjs";
import {SKILL_BOOK_LIMIT} from "./progression-v1.mjs";
import {ULTIMATES,ULTIMATE_RULES,ULTIMATE_SOURCES} from "../data/ultimates-v1.mjs";
import {FACILITIES,VILLAGE_RULES} from "../data/village-v1.mjs";
import {NPC_STYLES,NPC_TIER_RULES} from "../data/opponents-v1.mjs";
import {GROWTH_SOURCES,MAX_STATS,AFFINITY,GROWTH_CURVE} from "../data/growth-v1.mjs";
import {CAMPAIGN_RULES,LANES,FACTIONS,MERIT_RANKS,CAMPAIGN_SOURCES} from "../data/campaign-v1.mjs";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {Worker} from "node:worker_threads";
import {VERSION as ENGINE_VERSION,makeScenario} from "./dispatch.mjs";
import {FORMATIONS,ENEMIES,SOURCES} from "../data/cards.mjs";
import {CARDS_V3 as CARDS,MAPS_V3 as MAPS} from "../data/catalog-v3.mjs";
import {SKILLS_PLAYER as SKILLS,CATALOG_PLAYER as CATALOG_SUMMARY,PLAYER_PROFILE,PROTOTYPE_PROFILE,BALANCE_SOURCES,SKILL_EVIDENCE,RULE_EVIDENCE,PLAYER_RULES} from "../data/player-balance-v1.mjs";
const flag=name=>{const i=process.argv.indexOf(name);return i<0?undefined:process.argv[i+1];};
const root=new URL("../",import.meta.url),port=Number(flag("--port")??process.env.PORT??8080),host=flag("--host")??process.env.HOST??"127.0.0.1";
const dbPath=flag("--player-db")??process.env.TRUSTCAT_PLAYER_DB;
const pvpModule=dbPath?await import("./player-pvp-v1.mjs"):null;
const playerStore=pvpModule?new pvpModule.PlayerPvpStore(dbPath):null;
const example=makeScenario({skillEffectProfile:SKILL_EFFECT_PROFILE,skillGrowthProfile:"growth-v2"});
const assets={"/":["dist/index.html","text/html; charset=utf-8"],"/app.js":["dist/app.js","text/javascript; charset=utf-8"],"/style.css":["dist/style.css","text/css; charset=utf-8"],"/src/v2.mjs":["src/v2.mjs","text/javascript; charset=utf-8"],"/data/cards.mjs":["data/cards.mjs","text/javascript; charset=utf-8"],"/data/roster-2012.mjs":["data/roster-2012.mjs","text/javascript; charset=utf-8"]};
for(const p of ["src/v3.mjs","src/skill-schema-v3.mjs","src/combat-state-v3.mjs","src/skill-effects-v3.mjs","data/catalog-v3.mjs","data/skills-v3.mjs","data/player-balance-v1.mjs","src/numeric-model-v3.mjs","data/fc2-battle-v1.mjs","data/fc2-card-data-v1.mjs","data/fc2-profile-v1.mjs","data/historical-progression-v2.mjs","data/skill-audit-v1.mjs","src/skill-growth-v1.mjs"])assets["/"+p]=[p,"text/javascript; charset=utf-8"];
function json(res,status,data){res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});res.end(JSON.stringify(data));}
let active=0;
function compute(mode,data){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL("./worker.mjs",import.meta.url),{workerData:{mode,data}});
    const timer=setTimeout(()=>{worker.terminate();reject(new Error("simulation time limit exceeded"));},30000);
    worker.once("message",m=>{clearTimeout(timer);m.error?reject(new Error(m.error)):resolve(m.result);});
    worker.once("error",e=>{clearTimeout(timer);reject(e);});
    worker.once("exit",code=>{clearTimeout(timer);if(code!==0)reject(new Error("simulation worker exited"));});
  });
}
createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,"http://localhost"),path=url.pathname;
    if(path.startsWith("/api/player-pvp/")){
      if(path==="/api/player-pvp/status"&&req.method==="GET")return json(res,200,{enabled:!!playerStore});
      if(!playerStore)return json(res,503,{error:"玩家快照資料庫未啟用"});
      if(!["GET","POST"].includes(req.method))return json(res,405,{error:"method not allowed"});
      if(active>=2)return json(res,429,{error:"simulation busy; retry later"});
      let data={};
      if(req.method==="POST"){
        let size=0;const chunks=[];
        for await(const chunk of req){size+=chunk.length;if(size>65536)return json(res,413,{error:"request too large"});chunks.push(chunk);}
        data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if(!data||typeof data!=="object"||Array.isArray(data))return json(res,400,{error:"invalid body"});
      }
      if(active>=2)return json(res,429,{error:"simulation busy; retry later"});
      active++;
      try{return json(res,200,await pvpModule.routePlayerPvp({store:playerStore,method:req.method,url,authorization:req.headers.authorization,data,compute}));}
      finally{active--;}
    }
    if(req.method==="GET"){
      if(path==="/api/catalog/planner")return json(res,200,PLANNER_CATALOG);
      if(path.startsWith("/api/catalog/planner/"))return json(res,200,catalogCard(path.slice("/api/catalog/planner/".length)));
      if(path==="/api/pve/encounter-references")return json(res,200,PVE_ENCOUNTER_REFERENCE);
      if(path==="/api/modes/catalog")return json(res,200,GAME_MODE_CATALOG);
      if(path==="/api/campaign/catalog")return json(res,200,{skillBookLimit:SKILL_BOOK_LIMIT,activeSkillLimit:3,rules:CAMPAIGN_RULES,lanes:LANES,factions:FACTIONS,merit:MERIT_RANKS,sources:{...CAMPAIGN_SOURCES,...HISTORICAL_PROGRESSION_SOURCES},training:{costs:TRAIN_COSTS,orbTypes:TRAIN_ORBS,facilityCaps:[4,6,8,10,12,14,16,18,20]},formations:FC2_FORMATIONS,ultimates:ULTIMATES,ultimateRules:ULTIMATE_RULES,ultimateSources:ULTIMATE_SOURCES,village:{facilities:FACILITIES,rules:VILLAGE_RULES},opponents:{styles:NPC_STYLES,tiers:NPC_TIER_RULES},growth:{profile:"fc2-archive-v1",sources:FC2_CARD_SOURCES,values:Object.fromEntries(Object.entries(FC2_CURVES).map(([id,stats])=>[id,Object.fromEntries(Object.entries(stats).map(([stat,curve])=>[stat,[curve.at(-1),"fc2-archive"]]))])),curves:FC2_CURVES,affinity:FC2_AFFINITY,specialAffinity:FC2_SPECIAL_AFFINITY,legacy:{sources:GROWTH_SOURCES,values:MAX_STATS,curve:GROWTH_CURVE,affinity:AFFINITY}}});
      if(path==="/api/health")return json(res,200,{status:"ok",engineVersion:ENGINE_VERSION});
      if(path==="/api/scenario")return json(res,200,example);
      if(path==="/api/catalog")return json(res,200,{catalog:CATALOG_REVIEWED,legacyCatalog:CATALOG_SUMMARY,sources:{...SOURCES,...SKILL_AUDIT_SOURCES},cards:CARDS_REVIEWED,skills:REVIEWED_SKILLS,legacySkills:SKILLS,skillAudit:{profile:SKILL_EFFECT_PROFILE,sources:{...SKILL_AUDIT_SOURCES,...HISTORICAL_PROGRESSION_SOURCES},transferRestrictions:SKILL_TRANSFER_RESTRICTIONS,levelSkills:LEVEL_SKILLS,categories:SKILL_CLASS,formationEvidence:FC2_FORMATIONS},maps:MAPS,formations:FORMATIONS,enemies:ENEMIES,balance:{profiles:[PLAYER_PROFILE,PROTOTYPE_PROFILE],sources:BALANCE_SOURCES,skillEvidence:SKILL_EVIDENCE,ruleEvidence:RULE_EVIDENCE,defaultRules:PLAYER_RULES}});
      if(assets[path]){
        const [file,type]=assets[path];res.writeHead(200,{"Content-Type":type});return res.end(await readFile(new URL(file,root)));
      }
      return json(res,404,{error:"not found"});
    }
    if(req.method!=="POST"||!["/api/battle","/api/batch","/api/experiment","/api/campaign/new","/api/campaign/action","/api/modes/action","/api/catalog/plan"].includes(path))return json(res,404,{error:"not found"});
    if(active>=2)return json(res,429,{error:"simulation busy; retry later"});
    let size=0;const chunks=[];
    for await(const chunk of req){size+=chunk.length;if(size>(["/api/experiment","/api/catalog/plan"].includes(path)?1024:256)*1024){return json(res,413,{error:"request too large"});}chunks.push(chunk);}
    const data=JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if(path==="/api/catalog/plan"){
      if(!data||typeof data!=="object"||!data.state||!data.plan)throw new Error("request.state and request.plan required");
      return json(res,200,evaluatePlan(validateCampaign(data.state),data.plan));
    }
    if(!data||typeof data!=="object"||Array.isArray(data)||(!path.startsWith("/api/campaign/")&&path!=="/api/modes/action"&&path!=="/api/experiment"&&!data.scenario))throw new Error("request.scenario is required");
    if(active>=2)return json(res,429,{error:"simulation busy; retry later"});
    active++;
    try{const result=await compute(path==="/api/campaign/new"?"campaign-new":(path==="/api/campaign/action"||path==="/api/modes/action")?"campaign-action":path==="/api/battle"?"battle":path==="/api/experiment"?"experiment":"batch",data);json(res,200,result);}finally{active--;}
  }catch(e){if(!res.headersSent)json(res,e.status??400,{error:e.message});else res.end();}
}).listen(port,host,()=>console.log("TrustCat "+ENGINE_VERSION+" http://"+host+":"+port));
