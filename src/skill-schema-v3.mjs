import {FC2_TILES} from "../data/fc2-battle-v1.mjs";
import {FC2_SKILLS,FC2_PROFILE} from "../data/fc2-profile-v1.mjs";
import {REVIEWED_SKILLS,SKILL_EFFECT_PROFILE} from "../data/skill-audit-v1.mjs";
import {ULTIMATES,ULTIMATE_RULES} from "../data/ultimates-v1.mjs";
import {validate as validateV2} from "./v2.mjs";
import {RULES_V3} from "../data/catalog-v3.mjs";
import {PLAYER_PROFILE,PLAYER_RULES,SKILLS_PLAYER} from "../data/player-balance-v1.mjs";
import {SKILLS_V3} from "../data/skills-v3.mjs";
export const STATS=["attack","defense","speed","virtue","strategy","move","healing","receivedHealing","statusChance","accuracy","evasion","critChance","critDamage","skillChance","reactionChance","statusTaken","damageTaken","rainSafe","waterWalk","enemySkillChance","ultimateCharge","guardReactionChance"];
export const STATUS_NAMES=["hidden","taunted","confused","charmed","guardVulnerable"];
export const clone=x=>JSON.parse(JSON.stringify(x));
export function ensure(ok,msg){if(!ok)throw new Error(msg);}
export function numeric(v,min,max,label,int=false){ensure(Number.isFinite(v)&&v>=min&&v<=max&&(!int||Number.isInteger(v)),label+" 數值無效");}
const obj=(x,label)=>ensure(x&&typeof x==="object"&&!Array.isArray(x),label+" 必須為物件");
const keys=(x,allowed,label)=>{obj(x,label);for(const k of Object.keys(x))ensure(allowed.includes(k),label+" 未知欄位 "+k);};
const optNum=(o,k,min,max,int=false)=>{if(o[k]!==undefined)numeric(o[k],min,max,k,int);};
const bool=(o,k)=>{if(o[k]!==undefined)ensure(typeof o[k]==="boolean",k+" 必須 boolean");};
const inList=(v,list,label)=>ensure(list.includes(v),label+" 無效");
const strings=(v,list,label)=>ensure(Array.isArray(v)&&v.length>0&&v.every(x=>list?list.includes(x):typeof x==="string"),label+" 無效");
function cond(c){
 keys(c,["captain","hpBelow","status","statusFromActor","anyStatus","terrain","tile","jobs","anyPositive","positive","type","element","mode"],"條件");
 bool(c,"captain");bool(c,"positive");bool(c,"statusFromActor");if(c.statusFromActor)ensure(c.status!==undefined,"來源條件需要 status");optNum(c,"hpBelow",0,1);
 if(c.status!==undefined)inList(c.status,STATUS_NAMES,"status");
 if(c.anyStatus!==undefined)strings(c.anyStatus,STATUS_NAMES,"anyStatus");
 if(c.terrain!==undefined)inList(c.terrain,["plain","mountain"],"terrain");
 if(c.tile!==undefined)strings(c.tile,[...FC2_TILES,"plain"],"tile");
 if(c.jobs!==undefined)strings(c.jobs,null,"jobs");
 if(c.anyPositive!==undefined)strings(c.anyPositive,STATS,"anyPositive");
 if(c.element!==undefined)inList(c.element,["火","地","風","水","空"],"element");
 if(c.type!==undefined)inList(c.type,["infantry","cavalry","ranged"],"type");
 if(c.mode!==undefined)inList(c.mode,["physical","magic"],"mode");
}
function effect(x,nested=false){
 const common=["type","to","when","chance"];
 obj(x,"effect");if(x.to!==undefined)inList(x.to,["self","targets"],"to");
 if(x.when!==undefined)cond(x.when);optNum(x,"chance",0,1);
 switch(x.type){
 case "modify":
  keys(x,[...common,"stat","factor","add","duration","stack","against"],"modify");
  inList(x.stat,STATS,"stat");ensure((x.factor!==undefined)!==(x.add!==undefined),"modify 需要 factor 或 add");
  optNum(x,"factor",.05,5);optNum(x,"add",["attack","defense","speed","virtue","strategy"].includes(x.stat)?-1000:-10,["attack","defense","speed","virtue","strategy"].includes(x.stat)?1000:10);optNum(x,"duration",1,100,true);optNum(x,"stack",1,10,true);
  if(x.against!==undefined)cond(x.against);break;
 case "damage":
  ensure(!nested,"onHit 不可遞迴傷害");
  keys(x,[...common,"mode","power","hits","accuracy","sure","bypassGuard","vsType","vsMultiplier","sameElementMultiplier","onHit","strategyCurve","defenseFactor","multiTargetDecay"],"damage");
  inList(x.mode,["physical","magic"],"mode");numeric(x.power,0,10,"power");optNum(x,"hits",1,10,true);optNum(x,"accuracy",-1,1);bool(x,"sure");bool(x,"bypassGuard");if(x.vsType!==undefined)inList(x.vsType,["infantry","cavalry","ranged"],"vsType");optNum(x,"vsMultiplier",0,10);optNum(x,"sameElementMultiplier",0,10);optNum(x,"defenseFactor",0,5);optNum(x,"multiTargetDecay",0,1);
  if(x.strategyCurve!==undefined){keys(x.strategyCurve,["fire","other"],"strategyCurve");for(const points of [x.strategyCurve.fire,x.strategyCurve.other]){ensure(Array.isArray(points)&&points.length>=2&&points.length<=12,"strategyCurve 點數無效");let last=-Infinity;for(const p of points){ensure(Array.isArray(p)&&p.length===2,"curve point 無效");numeric(p[0],-1000,1000,"strategy delta");numeric(p[1],0,10,"multiplier");ensure(p[0]>last,"strategyCurve 必須遞增");last=p[0];}}}
  if(x.onHit!==undefined){ensure(Array.isArray(x.onHit)&&x.onHit.length<=12,"onHit 無效");x.onHit.forEach(y=>effect(y,true));}break;
 case "heal":
  keys(x,[...common,"power"],"heal");numeric(x.power,0,10,"power");break;
 case "status":
  keys(x,[...common,"status","duration"],"status");inList(x.status,STATUS_NAMES,"status");optNum(x,"duration",1,100,true);break;
 case "dispel":
  keys(x,[...common,"statuses","positive","negative","limit","statOrder"],"dispel");bool(x,"positive");bool(x,"negative");if(x.statuses!==undefined)strings(x.statuses,STATUS_NAMES,"statuses");optNum(x,"limit",1,30,true);if(x.statOrder!==undefined)strings(x.statOrder,STATS,"statOrder");ensure(x.positive||x.negative||x.statuses,"dispel 需要目標");break;
 default:throw new Error("未知 effect type "+x.type);
 }
}
function effects(es){ensure(Array.isArray(es)&&es.length>=1&&es.length<=16,"effects 長度無效");es.forEach(e=>effect(e));}
export function validateSkillV3(name,s){
 keys(s,["trigger","desc","source","partial","condition","chance","selector","effects","priority","modifiers","reaction","weight"],name);
 inList(s.trigger,["turn","passive","beforeHit","onMiss","afterHit","pending"],"trigger");
 ensure(typeof s.desc==="string"&&typeof s.source==="string",name+" 缺說明或來源");
 bool(s,"partial");optNum(s,"weight",-100,100,true);if(s.condition!==undefined)cond(s.condition);
 if(s.modifiers!==undefined){if(s.modifiers.length||s.trigger!=="passive"||s.weight===undefined)effects(s.modifiers);ensure(s.modifiers.every(x=>x.type==="modify"&&!x.to&&!x.chance&&!x.duration&&!x.stack),"passive 僅支援能力修正");}
 if(s.trigger==="pending"){ensure(!s.effects&&!s.modifiers&&!s.reaction,"pending 不能執行");return;}
 if(s.trigger==="passive"){ensure(s.modifiers?.length||s.weight!==undefined,"passive 需要 modifiers 或行動重量");return;}
 numeric(s.chance,0,1,name+" chance");
 if(s.trigger==="turn"){
  keys(s.selector,["team","mode","range","radius","anchor","includeHidden","filter","anchorFilter","shape"],"selector");
  const t=s.selector;if(t.shape!==undefined)inList(t.shape,["diamond","square"],"shape");inList(t.team,["ally","enemy","self"],"team");inList(t.mode,["single","area","all","line"],"mode");
  if(t.range!=="weapon")numeric(t.range,0,20,"range",true);numeric(t.radius,0,20,"radius",true);
  if(t.anchor!==undefined)inList(t.anchor,["self","target"],"anchor");bool(t,"includeHidden");if(t.filter!==undefined)cond(t.filter);if(t.anchorFilter!==undefined){ensure(t.mode==="area"&&t.anchor!=="self","anchorFilter 需目標中心範圍");cond(t.anchorFilter);}
  if(t.mode==="line")ensure(t.team==="enemy"&&!t.anchor,"line 需要敵方目標");
  effects(s.effects);optNum(s,"priority",0,100,true);
 }else{
  const r=s.reaction;keys(r,["range","hpBelow","factor","minDistance","effects","hpAtMost","chanceByHp"],"reaction");numeric(r.range,1,20,"range",true);
  optNum(r,"hpBelow",0,1);optNum(r,"factor",.05,5);optNum(r,"minDistance",1,20,true);optNum(r,"hpAtMost",1,10000,true);
  if(r.chanceByHp!==undefined){ensure(Array.isArray(r.chanceByHp)&&r.chanceByHp.length<=10,"chanceByHp 無效");let prev=-1;for(const p of r.chanceByHp){ensure(Array.isArray(p)&&p.length===2,"chanceByHp 格式錯誤");numeric(p[0],0,1,"hp threshold");numeric(p[1],0,1,"chance");ensure(p[0]>prev,"hp threshold 需遞增");prev=p[0];}}
  if(s.trigger==="beforeHit")numeric(r.factor,.05,5,"factor");else effects(r.effects);
 }
}
export function validateV3(raw){
 ensure(raw&&raw.version===3,"需要 scenario version:3");const s=clone(raw);ensure(s.balanceProfile===undefined||s.balanceProfile===PLAYER_PROFILE,"未知 balanceProfile");const player=s.balanceProfile===PLAYER_PROFILE;
 ensure(s.skillEffectProfile===undefined||[SKILL_EFFECT_PROFILE,FC2_PROFILE].includes(s.skillEffectProfile),"技能效果方案無效");
 ensure(s.skillGrowthProfile===undefined||["growth-v1","growth-v2"].includes(s.skillGrowthProfile),"技能成長方案無效");
 ensure(s.roundLimitResolution===undefined||["draw","survivorCount"].includes(s.roundLimitResolution),"勝負判定無效");
 ensure(s.board&&Array.isArray(s.board.tiles),"地圖無效");
 const extra=s.board.tiles.filter(t=>!["blocked","forest"].includes(t.kind));
 const baseline=clone(s);baseline.version=2;baseline.board.tiles=baseline.board.tiles.filter(t=>["blocked","forest"].includes(t.kind));baseline.skillDefinitions={};for(const t of baseline.teams??[])for(const u of t.units??[])u.skills=[];
 ensure(s.siegeGate===undefined||s.siegeGate===true,"攻城備大將標記無效");
 const checked=validateV2(baseline,{siegeGate:s.siegeGate===true});
 if(s.ultimateRules!==undefined){obj(s.ultimateRules,"ultimateRules");for(const [k,v] of Object.entries(s.ultimateRules)){ensure(Object.hasOwn(ULTIMATE_RULES,k),"未知奧義規則");numeric(v,k==="threshold"?1:0,k==="activationChance"?1:k==="linkRange"?20:1000,k);}}
 for(const t of s.teams){for(const k of ["speedMultiplier","virtueMultiplier","strategyMultiplier"])if(t[k]!==undefined)numeric(t[k],0,10,k);}
 for(const t of s.teams)if(t.ultimates!==undefined){ensure(Array.isArray(t.ultimates)&&t.ultimates.length<=3,"最多三種奧義");const used=new Set(),ids=t.units.map(u=>u.id);for(const a of t.ultimates){keys(a,["name","casterId","linkerId","linkBonus"],"ultimates");ensure(Object.hasOwn(ULTIMATES,a.name)&&!used.has(a.name)&&ids.includes(a.casterId)&&ids.includes(a.linkerId)&&a.casterId!==a.linkerId,"奧義配置無效");if(a.linkBonus!==undefined)numeric(a.linkBonus,0,100,"連攜加成");used.add(a.name);}}s.rules={...checked.rules,...RULES_V3,...(player?PLAYER_RULES:{}),...s.rules};
 if(player){for(const k of ["attackKnee","attackIntercept","healStrategyCap"])numeric(s.rules[k],0,1000,k);for(const k of ["attackLowSlope","attackHighSlope","defenseRatio","normalDamageMultiplier","attackTrainingFactor","defenseTrainingFactor","physicalSkillMin","physicalSkillFireMin","physicalSkillMax","rainSafeFactor"])numeric(s.rules[k],k==="defenseRatio"?.001:0,10,k);for(const k of ["initiativeCavalry","initiativeInfantry","initiativeRanged","initiativeWind","initiativeWater","initiativeVoid","initiativeFire","initiativeEarth"])numeric(s.rules[k],-1000,1000,k);numeric(s.rules.initiativeDivisor,1,100,"initiativeDivisor");numeric(s.rules.attackerTiePenalty,0,.99,"attackerTiePenalty");numeric(s.rules.defaultSkillWeight,-100,100,"defaultSkillWeight",true);numeric(s.rules.healTargetVirtueFactor,0,1,"healTargetVirtueFactor");numeric(s.rules.physicalSkillSlope,0,1,"physicalSkillSlope");ensure(s.rules.physicalSkillMin<=s.rules.physicalSkillMax&&s.rules.physicalSkillFireMin<=s.rules.physicalSkillMax,"skill multiplier bounds");}
 for(const k of ["strategyChanceFactor","windHitBonus","windCritBonus","voidSkillChanceBonus","waterHealChanceBonus","confusionAccuracyPenalty","actionMovePenalty","maxCritChance","coverHpThreshold"])numeric(s.rules[k],0,1,k);
 for(const k of ["skillStrategyDamageFactor","guardVulnerableMultiplier"])numeric(s.rules[k],0,10,k);
 for(const k of ["mountainCavalryMovePenalty","windMoveBonus"])numeric(s.rules[k],0,10,k,true);
 const locations=new Set();for(const t of s.board.tiles){numeric(t.x,0,s.board.width-1,"tile x",true);numeric(t.y,0,s.board.height-1,"tile y",true);inList(t.kind,s.skillEffectProfile===FC2_PROFILE?FC2_TILES:["blocked","forest","water","grass","rock"],"tile.kind");const k=t.x+","+t.y;ensure(!locations.has(k),"地圖格重複");locations.add(k);}
 if(s.skillDefinitions!==undefined)obj(s.skillDefinitions,"skillDefinitions");
 s.skillDefinitions={...clone(s.skillEffectProfile===FC2_PROFILE?FC2_SKILLS:s.skillEffectProfile===SKILL_EFFECT_PROFILE?REVIEWED_SKILLS:player?SKILLS_PLAYER:SKILLS_V3),...s.skillDefinitions};ensure(Object.keys(s.skillDefinitions).length<=512,"技能定義過多");
 for(const [name,k] of Object.entries(s.skillDefinitions))validateSkillV3(name,k);
 for(let i=0;i<s.teams.length;i++)for(let j=0;j<s.teams[i].units.length;j++){
  const u=s.teams[i].units[j];u.maxHp=checked.teams[i].units[j].maxHp;if(u.initialHp!==undefined)numeric(u.initialHp,1,u.maxHp,"initialHp",true);
  ensure(Array.isArray(u.skills)&&u.skills.length<=3&&new Set(u.skills).size===u.skills.length&&u.skills.every(n=>Object.hasOwn(s.skillDefinitions,n)&&s.skillDefinitions[n].trigger!=="pending"),"只能配置 0–3 個不同可執行技能");
  if(u.skillLevels!==undefined){obj(u.skillLevels,"skillLevels");for(const [n,l] of Object.entries(u.skillLevels)){ensure(u.skills.includes(n),"技能等級需對應配置");numeric(l,1,5,"skillLevel",true);}}
  if(u.job!==undefined)ensure(typeof u.job==="string","job 無效");for(const k of ["role","secondaryRole"])if(u[k]!==undefined)inList(u[k],["attack","defense","heal","support"],k);
  if(extra.some(t=>t.kind==="water"&&t.x===u.x&&t.y===u.y))ensure(u.skills.some(n=>s.skillDefinitions[n].modifiers?.some(m=>m.stat==="waterWalk"&&m.add>0&&!m.when)),"起點在水域但沒有水上移動能力");
 }
 return s;
}
