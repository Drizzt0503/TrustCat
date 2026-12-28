import {LEGACY_FREE_NATIVE} from "../data/legacy-native-free-v010.mjs";
import {CARDS_REVIEWED,SKILL_TRANSFER_RESTRICTIONS,canonicalSkill} from "../data/skill-audit-v1.mjs";
import {FC2_CARDS as CARDS_V3,FC2_SKILLS as REVIEWED_SKILLS} from "../data/fc2-profile-v1.mjs";
import {FC2_CURVES,FC2_AFFINITY,FC2_SPECIAL_AFFINITY} from "../data/fc2-card-data-v1.mjs";
import {trainFactor} from "./village-v1.mjs";
import {TRAIN_FACILITY} from "../data/village-v1.mjs";
import {TRAIN_COSTS,TRAIN_ORBS,SKILL_CLASS,DOJO_COSTS,DOJO_SECONDS} from "../data/historical-progression-v2.mjs";
import {LEVEL_SKILLS as LEVEL_SKILL_NAMES} from "./skill-growth-v1.mjs";
import {GROWTH_CURVE,MAX_STATS,AFFINITY} from "../data/growth-v1.mjs";
import {SKILLS_PLAYER} from "../data/player-balance-v1.mjs";
import {ELEMENTS,ATTRIBUTE,MERIT_RANKS,RARITIES,CAMPAIGN_RULES} from "../data/campaign-v1.mjs";
import {ensure,numeric} from "./skill-schema-v3.mjs";
export const cardById=id=>CARDS_V3.find(c=>c.id===id);
export const emptyElements=(n=0)=>Object.fromEntries(ELEMENTS.map(e=>[e,n]));
export const sumTraining=u=>ELEMENTS.reduce((n,e)=>n+u.training[e],0);
export const meritRank=n=>MERIT_RANKS.find(r=>n<=r[0])??MERIT_RANKS.at(-1);
export const nextRandom=(s,stream="rngState")=>{s[stream]=(Math.imul(1664525,s[stream])+1013904223)>>>0;return s[stream]/4294967296;};
export const ownedById=(s,id)=>{const u=s.owned.find(c=>c.uid===id);ensure(u,"找不到持有武將");return u;};
export function trainingRequirements(skill){const v=skill?.training??"";if(!/^(?:[火地風水空][0-9]+)+$/.test(v))return [];return [...v.matchAll(/([火地風水空])([0-9]+)/g)].map(m=>[m[1],Number(m[2])]);}
export function trainingRequirement(skill){return trainingRequirements(skill)[0]??null;}
export const SKILL_BOOK_LIMIT=10;
export function nativeAvailable(u,{includeUnknown=false}={}){
 const c=cardById(u.cardId);
 return [...new Set(c.availableSkills.filter(n=>{const req=trainingRequirements(c.learnableSkills.find(k=>k.name===n));return req.length?req.every(([e,lv])=>u.training[e]>=lv):includeUnknown;}))];
}
// Legacy saves contain implicit native skills + transferred extras. Snapshot them
// on migration; new slots persist so learning never replaces a previously learned skill.
export function unlocked(u){return u.skillBook??[...new Set([...nativeAvailable(u),...Object.keys(u.learnedExtra??{})])];}
const correctedWaterCards=new Set(["1013","2040","3031","4058","4069"]);
export function migrateLegacySkillBook(u){
 const oldBook=u.skillBook===undefined,oldExtras=u.learnedExtra??{},oldCatalog=u.nativeCatalogVersion!=="fc2-v1";
 const map=n=>n==="禁錮"&&correctedWaterCards.has(u.cardId)&&!Object.hasOwn(oldExtras,n)?"緩兵":canonicalSkill(n);
 const mapLevels=record=>{const out={};for(const [k,v] of Object.entries(record??{})){const n=map(k);out[n]=Math.max(out[n]??0,v);}return out;};
 const previousFree=oldBook?(LEGACY_FREE_NATIVE[u.cardId]??[]):[];
 const list=oldBook?[...nativeAvailable(u),...previousFree,...Object.keys(oldExtras),...(u.skills??[])]:u.skillBook;
 if(!Array.isArray(list)||!Array.isArray(u.skills))return u;
 // Preserve every legacy learned skill, including one previously granted by an
 // unknown threshold. Now-new cards only learn confirmed conditions.
 const book=[...new Set(list.map(map))],extra=mapLevels(oldExtras),native=new Set(nativeAvailable(u));
 const availableNames=new Set(cardById(u.cardId).learnableSkills.map(k=>k.name));
 const legacy=[...new Set([...(u.legacyNativeSkills??[]).map(map),...((oldBook||oldCatalog)?book.filter(n=>!native.has(n)&&!Object.hasOwn(extra,n)&&availableNames.has(n)):[])])];
 if(oldCatalog&&book.length<SKILL_BOOK_LIMIT)book.push(...nativeAvailable(u).filter(n=>!book.includes(n)).slice(0,SKILL_BOOK_LIMIT-book.length));
 const out={...u,nativeCatalogVersion:"fc2-v1",skills:[...new Set(u.skills.map(map))],skillBook:book};
 if(oldCatalog){const legacyCard=CARDS_REVIEWED.find(c=>c.id===u.cardId),levels=mapLevels(u.skillLevels);for(const n of book){const row=legacyCard?.learnableSkills.find(k=>canonicalSkill(k.name)===n),req=trainingRequirement(row);if(req&&LEVEL_SKILL_NAMES.includes(n)&&u.training[req[0]]>=req[1])levels[n]=Math.max(levels[n]??0,Math.min(3,1+Math.floor((u.training[req[0]]-req[1])/4)));}if(Object.keys(levels).length)out.skillLevels=levels;}
 if(u.learnedExtra!==undefined)out.learnedExtra=extra;
 if(u.skillLevels!==undefined&&!oldCatalog)out.skillLevels=mapLevels(u.skillLevels);
 if(legacy.length)out.legacyNativeSkills=legacy;
 if(oldBook&&book.length>SKILL_BOOK_LIMIT)out.legacySkillLimit=book.length;
 return out;
}
export function learnNative(u){
 const candidates=nativeAvailable(u).filter(n=>!u.skillBook.includes(n)),space=Math.max(0,SKILL_BOOK_LIMIT-u.skillBook.length);
 const learned=candidates.slice(0,space),blocked=candidates.slice(space);u.skillBook.push(...learned);return {learned,blocked};
}
export function createOwned(s,cardId,starter=false){
 const c=cardById(cardId);ensure(c,"未知卡號");const u={uid:"u"+s.nextUid++,nativeCatalogVersion:"fc2-v1",cardId,training:emptyElements(),capacity:s.rules.initialCapacity,merit:0,hp:1000,skills:[]};
 if(starter)for(const n of c.skills){for(const [e,lv] of trainingRequirements(c.learnableSkills.find(k=>k.name===n)))u.training[e]=Math.max(u.training[e],lv);}
 if(starter)u.training[c.element]=Math.max(...ELEMENTS.map(e=>u.training[e]));
 ensure(sumTraining(u)<=u.capacity,"初始容量不足");u.skillBook=nativeAvailable(u).slice(0,SKILL_BOOK_LIMIT);u.skills=(starter?c.skills.filter(n=>u.skillBook.includes(n)):u.skillBook).slice(0,3);s.owned.push(u);return u;
}
// Observed original max values preferred; mobile-only consistent values labelled as proxy.
// Missing gains use nearest comparable observed card/attribute by cost, rarity, specialty, base.
const attributes=Object.values(ATTRIBUTE),candidates=Object.entries(MAX_STATS).flatMap(([id,stats])=>Object.entries(stats).map(([stat,[max,source]])=>({c:cardById(id),stat,max,source})));
const growthCache=new Map();
export function growthInfo(cardId,e){
 const key=cardId+e;if(growthCache.has(key))return growthCache.get(key);
 const c=cardById(cardId),stat=ATTRIBUTE[e],values=FC2_CURVES[cardId][stat];let out={max:values.at(-1),gain:values.at(-1)-values[0],source:"fc2-archive"};
 growthCache.set(key,out);return out;
}
export function effectiveStats(u,r=CAMPAIGN_RULES){
 const c=cardById(u.cardId);return Object.fromEntries(ELEMENTS.map(e=>{const stat=ATTRIBUTE[e],lv=u.training[e];if(!r.historicalGrowth)return [stat,Math.min(1000,Math.round(c[stat]*(1+r.growthScale*lv)+r.growthFlat*lv))];return [stat,FC2_CURVES[c.id][stat][lv]];}));
}
export function affinityDistance(a,b){const x=FC2_AFFINITY[a],y=FC2_AFFINITY[b];if(x===undefined||y===undefined)return null;const d=Math.abs(x-y),special=FC2_SPECIAL_AFFINITY[[a,b].sort().join(":")]?.modifier??0;return Math.min(50,Math.max(0,Math.min(d,100-d)+special));}
export const LEVEL_SKILLS=LEVEL_SKILL_NAMES;
export function nativeLevel(u,name){if(!unlocked(u).includes(name))return 0;if(!LEVEL_SKILLS.includes(name))return 1;const row=cardById(u.cardId).learnableSkills.find(x=>x.name===name);if(row?.levelEvents&&!row.legacyOnly&&trainingRequirements(row).every(([e,lv])=>u.training[e]>=lv))return Math.max(1,...row.levelEvents.filter(x=>u.training[x.trainingElement]>=x.trainingLevel).map(x=>x.skillLevel));return 1;}
export function skillLevel(u,name){return Math.max(nativeLevel(u,name),u.skillLevels?.[name]??0,u.learnedExtra?.[name]??0);}
const COMMON_TRANSFER=["智勇兼備","信義仁","內助之功","策士","女英傑","侍筒","劍術指南","藥學知識","安宅船","明鏡止水","幻術","築城術"];
export function transferQuote(target,donor,name,mode,s=null){
 ensure(target.uid!==donor.uid&&unlocked(donor).includes(name)&&(name==="陣太鼓"||REVIEWED_SKILLS[name]?.trigger!=="pending"),"師範未習得此技能");
 const level=skillLevel(donor,name),current=skillLevel(target,name),rank=MERIT_RANKS.indexOf(meritRank(donor.merit)),distance=unitAffinityDistance(s,target,donor);
 const affinity=distance===null?1:distance<=9?1.2:distance<=25?1.05:.85;
 const c=cardById(donor.cardId),t=cardById(target.cardId),restriction=SKILL_TRANSFER_RESTRICTIONS[canonicalSkill(name)];
 if(mode==="transfer"){ensure(!restriction?.noTransfer,"此固有技能不可傳授");ensure(!restriction?.types||restriction.types.includes(t.type),"目標兵種不符合此技能傳授條件");ensure(!restriction?.element||restriction.element===t.element,"目標擅長五輪不符合傳授條件");}
 const rarity=({普:1,珍:1.1,稀:1.2,極:1.3,寶:1.1})[c.rarity],rankFactor=1+.06*rank;
 const historical=(s?.rules??CAMPAIGN_RULES).historicalProgression;
 if(historical){
  const d=SKILL_CLASS[canonicalSkill(name)],a=distance??25;
  // The FC2 wiki reports ranges rather than a full formula for skills.
  // These small influence factors are adjustable estimates, anchored on its values.
  const factor=(1+(25-a)*.006)*(1+donor.merit/255*.12)*(c.rarity==="寶"?1.15:1);
  if(mode==="strengthen"){
   ensure(LEVEL_SKILLS.includes(name)&&current>=1&&current<5&&unlocked(target).includes(name),"強化須為已習得且低於 Lv5 的等級技能");
   ensure(!d||d.element===c.element,"強化師範的擅長屬性必須和技能五輪相同");
   return {level:current+1,chance:Math.min(.8975,[.45,.23,.12,.06][current-1]*factor),source:"fc2-player-estimate"};
  }
  ensure(mode==="transfer"&&!unlocked(target).some(k=>canonicalSkill(k)===canonicalSkill(name)),"已有此技能，請選技能強化");
  ensure(unlocked(target).length<SKILL_BOOK_LIMIT,"技能庫已滿 10 個，不能再傳授");
  const base=LEVEL_SKILLS.includes(name)?[.45,.23,.145,.05,.03][Math.min(5,Math.max(1,level))-1]:COMMON_TRANSFER.includes(name) ? .145 : d?.captain ? .03 : .05;
  return {level:LEVEL_SKILLS.includes(name)?Math.max(1,level):1,chance:Math.min(.8975,base*factor),source:"fc2-player-estimate"};
 }
 if(mode==="strengthen"){ensure(LEVEL_SKILLS.includes(name)&&current>=1&&current<5&&unlocked(target).includes(name),"強化須為已習得且低於 Lv5 的等級技能");return {level:current+1,chance:Math.min(.95,.48*Math.pow(.72,current-1)*(1+.12*(level-1))*affinity*rankFactor*rarity)};}
 ensure(mode==="transfer"&&!unlocked(target).some(k=>canonicalSkill(k)===canonicalSkill(name)),"已有此技能，請選技能強化");
 ensure(unlocked(target).length<SKILL_BOOK_LIMIT,"技能庫已滿 10 個，不能再傳授");
 const base=LEVEL_SKILLS.includes(name)?.40:COMMON_TRANSFER.includes(name)?.15:.05;
 return {level:LEVEL_SKILLS.includes(name)?Math.max(level,current):1,chance:Math.min(.95,base*Math.pow(.8,level-1)*affinity*rankFactor*rarity)};
}
export function trainingFacilityCap(s,e){return s.rules.trainingFacilityLimit?Math.min(20,2+2*(s.village?.levels?.[TRAIN_FACILITY[e]]??1)):20;}
export function trainingQuote(s,u,e,levels=1){
 const orbs=emptyElements(),originalOrbs=emptyElements();
 if(!s.rules.historicalProgression){
  orbs[e]=Array.from({length:levels},(_,i)=>Math.ceil((s.rules.trainingCostBase+(u.training[e]+i)*s.rules.trainingCostStep)*trainFactor(s,e))).reduce((a,b)=>a+b,0);
  return {orbs,originalOrbs:{...orbs},seconds:null,np:0,cost:orbs[e],cap:trainingFacilityCap(s,e)};
 }
 let seconds=0,np=0;for(let i=0;i<levels;i++){const step=TRAIN_COSTS[u.training[e]+i];if(!step)break;for(let j=0;j<3;j++){const n=step[j],k=TRAIN_ORBS[e][j];originalOrbs[k]+=n;orbs[k]+=Math.ceil(n*s.rules.trainingCostScale);}seconds+=step[3];np+=step[4];}
 return {orbs,originalOrbs,seconds,np,cost:Object.values(orbs).reduce((a,b)=>a+b,0),cap:trainingFacilityCap(s,e)};
}
export const trainingCost=(s,u,e,levels=1)=>trainingQuote(s,u,e,levels).cost;
export const canAffordOrbs=(s,cost)=>ELEMENTS.every(e=>s.wallet.orbs[e]>=cost[e]);
export const spendOrbs=(s,cost)=>ELEMENTS.forEach(e=>s.wallet.orbs[e]-=cost[e]);
function pairKey(a,b){return [a,b].sort().join(":");}
export function unitAffinityDistance(s,a,b){const distance=affinityDistance(a.cardId,b.cardId);return distance===null?null:Math.max(0,distance-((s?.cooperation??[]).includes(pairKey(a.uid,b.uid))?25:0));}
export function coopQuote(s,a,b){ensure(a.uid!==b.uid,"須選兩個不同武將");const key=pairKey(a.uid,b.uid),pairs=s.cooperation??[];ensure(!pairs.includes(key),"這兩個武將已合作強化");ensure([a.uid,b.uid].every(uid=>pairs.filter(p=>p.split(":").includes(uid)).length<4),"每位武將最多合作強化4人");const lv=s.village.levels.dojo,price=Math.ceil(DOJO_COSTS[lv-1]*s.rules.trainingCostScale);return {key,orbs:emptyElements(price),originalOrbs:emptyElements(DOJO_COSTS[lv-1]),seconds:DOJO_SECONDS[lv-1],before:unitAffinityDistance(s,a,b),after:unitAffinityDistance(s,a,b)===null?null:Math.max(0,unitAffinityDistance(s,a,b)-25)};}
export function capacityQuote(s,target,donor){
 const distance=unitAffinityDistance(s,target,donor)??25,rarity=cardById(donor.cardId).rarity,merit=donor.merit;
 if(!s.rules.historicalProgression){const rank=MERIT_RANKS.indexOf(meritRank(merit));return {chance:Math.min(.95,(.35+.05*rank)*(distance<=9?1.15:1)*({普:1,珍:1.1,稀:1.2,極:1.3,寶:1.1})[rarity]),min:1,max:Math.min(5,1+Math.floor(merit/51)),legacy:true};}
 if(rarity==="寶")return {chance:.8975,min:4,max:5,source:"fc2-player-formula"};
 let pct=({普:17,珍:37,稀:57,極:77})[rarity]-distance/6+merit*.2/3;
 if(pct<20)pct+=(20-pct)*.2;
 return {chance:Math.min(.8975,Math.max(0,pct/100)),min:1,max:merit>=121?5:merit>=91?4:merit>=51?3:2,source:"fc2-player-formula"};
}
// Single game-earned gem pool: choose rarity first, then uniformly choose
// among all cards within that rarity. No paid, targeted or alternate pool.
export function drawProbability(s,cardId,pool="gem",element=null){
 const c=cardById(cardId);ensure(c&&pool==="gem"&&element===null,"僅支援單一寶石卡池");
 const n=CARDS_V3.filter(x=>x.rarity===c.rarity).length;
 return n?s.rules.gemOdds[c.rarity]/n:0;
}
export function drawCards(s,pool,count,element=null){
 ensure(pool==="gem"&&element===null,"僅支援單一寶石卡池");numeric(count,1,10,"抽卡數",true);ensure(s.owned.length+count<=s.rules.maxOwned,"武將欄已滿");
 const cost=count*s.rules.gemDrawCost;ensure(s.wallet.gems>=cost,"寶石不足");s.wallet.gems-=cost;
 const odds=s.rules.gemOdds,tiers=RARITIES.filter(r=>odds[r]>0);
 return Array.from({length:count},()=>{let x=nextRandom(s,"drawRngState"),rarity=tiers.at(-1);for(const k of tiers){x-=odds[k];if(x<0){rarity=k;break;}}const cards=CARDS_V3.filter(c=>c.rarity===rarity);return createOwned(s,cards[Math.floor(nextRandom(s,"drawRngState")*cards.length)].id);});
}
