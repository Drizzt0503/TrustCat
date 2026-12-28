import {LEGACY_FREE_NATIVE} from "../data/legacy-native-free-v010.mjs";
import {CARDS_REVIEWED as CARDS_V3,SKILL_TRANSFER_RESTRICTIONS,REVIEWED_SKILLS,canonicalSkill} from "../data/skill-audit-v1.mjs";
import {trainFactor} from "./village-v1.mjs";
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
 const oldBook=u.skillBook===undefined,oldExtras=u.learnedExtra??{};
 const map=n=>n==="禁錮"&&correctedWaterCards.has(u.cardId)&&!Object.hasOwn(oldExtras,n)?"緩兵":canonicalSkill(n);
 const mapLevels=record=>{const out={};for(const [k,v] of Object.entries(record??{})){const n=map(k);out[n]=Math.max(out[n]??0,v);}return out;};
 const previousFree=oldBook?(LEGACY_FREE_NATIVE[u.cardId]??[]):[];
 const list=oldBook?[...nativeAvailable(u),...previousFree,...Object.keys(oldExtras),...(u.skills??[])]:u.skillBook;
 if(!Array.isArray(list)||!Array.isArray(u.skills))return u;
 // Preserve every legacy learned skill, including one previously granted by an
 // unknown threshold. Now-new cards only learn confirmed conditions.
 const book=[...new Set(list.map(map))],extra=mapLevels(oldExtras),native=new Set(nativeAvailable(u));
 const availableNames=new Set(cardById(u.cardId).learnableSkills.map(k=>k.name));
 const legacy=[...new Set([...(u.legacyNativeSkills??[]).map(map),...(oldBook?book.filter(n=>!native.has(n)&&!Object.hasOwn(extra,n)&&availableNames.has(n)):[])])];
 const out={...u,skills:[...new Set(u.skills.map(map))],skillBook:book};
 if(u.learnedExtra!==undefined)out.learnedExtra=extra;
 if(u.skillLevels!==undefined)out.skillLevels=mapLevels(u.skillLevels);
 if(legacy.length)out.legacyNativeSkills=legacy;
 if(oldBook&&book.length>SKILL_BOOK_LIMIT)out.legacySkillLimit=book.length;
 return out;
}
export function learnNative(u){
 const candidates=nativeAvailable(u).filter(n=>!u.skillBook.includes(n)),space=Math.max(0,SKILL_BOOK_LIMIT-u.skillBook.length);
 const learned=candidates.slice(0,space),blocked=candidates.slice(space);u.skillBook.push(...learned);return {learned,blocked};
}
export function createOwned(s,cardId,starter=false){
 const c=cardById(cardId);ensure(c,"未知卡號");const u={uid:"u"+s.nextUid++,cardId,training:emptyElements(),capacity:s.rules.initialCapacity,merit:0,hp:1000,skills:[]};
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
 const c=cardById(cardId),stat=ATTRIBUTE[e],v=MAX_STATS[cardId]?.[stat];let out;
 if(v)out={max:v[0],gain:v[0]-c[stat],source:v[1]};
 else {const ranked=candidates.filter(x=>x.stat===stat).map(x=>({gain:x.max-x.c[stat],d:Math.abs(x.c[stat]-c[stat])/15+Math.abs(x.c.cost-c.cost)*1.5+(x.c.rarity===c.rarity?0:1.5)+((x.c.element===e)===(c.element===e)?0:3)+(x.source==="mobile-proxy"?.5:0)})).sort((a,b)=>a.d-b.d).slice(0,5);const avg=ranked.reduce((n,x)=>n+x.gain/(1+x.d),0)/ranked.reduce((n,x)=>n+1/(1+x.d),0),gain=Math.max(35,Math.min(100,Math.round(avg/5)*5,Math.floor((200-c[stat])/5)*5));out={max:c[stat]+gain,gain,source:"estimated-grade"};}
 growthCache.set(key,out);return out;
}
export function effectiveStats(u,r=CAMPAIGN_RULES){
 const c=cardById(u.cardId);return Object.fromEntries(ELEMENTS.map(e=>{const stat=ATTRIBUTE[e],lv=u.training[e];if(!r.historicalGrowth)return [stat,Math.min(1000,Math.round(c[stat]*(1+r.growthScale*lv)+r.growthFlat*lv))];const g=growthInfo(c.id,e);return [stat,c[stat]+GROWTH_CURVE[lv][(g.gain-35)/5]];}));
}
export function affinityDistance(a,b){const x=AFFINITY[a],y=AFFINITY[b];if(x===undefined||y===undefined)return null;const d=Math.abs(x-y);return Math.min(d,100-d);}
export const LEVEL_SKILLS=LEVEL_SKILL_NAMES;
export function nativeLevel(u,name){if(!unlocked(u).includes(name))return 0;if(!LEVEL_SKILLS.includes(name))return 1;const row=cardById(u.cardId).learnableSkills.find(x=>x.name===name),req=trainingRequirement(row);return req?Math.min(3,1+Math.floor(Math.max(0,u.training[req[0]]-req[1])/4)):1;}
export function skillLevel(u,name){return Math.max(nativeLevel(u,name),u.skillLevels?.[name]??0,u.learnedExtra?.[name]??0);}
const COMMON_TRANSFER=["智勇兼備","信義仁","內助之功","策士","女英傑","侍筒","劍術指南","藥學知識","安宅船","明鏡止水","幻術","築城術"];
export function transferQuote(target,donor,name,mode){
 ensure(target.uid!==donor.uid&&unlocked(donor).includes(name)&&(name==="陣太鼓"||REVIEWED_SKILLS[name]?.trigger!=="pending"),"師範未習得此技能");
 const level=skillLevel(donor,name),current=skillLevel(target,name),rank=MERIT_RANKS.indexOf(meritRank(donor.merit)),distance=affinityDistance(target.cardId,donor.cardId);
 const affinity=distance===null?1:distance<=9?1.2:distance<=25?1.05:.85;
 const c=cardById(donor.cardId),t=cardById(target.cardId),restriction=SKILL_TRANSFER_RESTRICTIONS[canonicalSkill(name)];
 if(mode==="transfer"){ensure(!restriction?.noTransfer,"此固有技能不可傳授");ensure(!restriction?.types||restriction.types.includes(t.type),"目標兵種不符合此技能傳授條件");ensure(!restriction?.element||restriction.element===t.element,"目標擅長五輪不符合傳授條件");}
 const rarity=({普:1,珍:1.1,稀:1.2,極:1.3,寶:1.1})[c.rarity],rankFactor=1+.06*rank;
 if(mode==="strengthen"){ensure(LEVEL_SKILLS.includes(name)&&current>=1&&current<5&&unlocked(target).includes(name),"強化須為已習得且低於 Lv5 的等級技能");return {level:current+1,chance:Math.min(.95,.48*Math.pow(.72,current-1)*(1+.12*(level-1))*affinity*rankFactor*rarity)};}
 ensure(mode==="transfer"&&!unlocked(target).some(k=>canonicalSkill(k)===canonicalSkill(name)),"已有此技能，請選技能強化");
 ensure(unlocked(target).length<SKILL_BOOK_LIMIT,"技能庫已滿 10 個，不能再傳授");
 const base=LEVEL_SKILLS.includes(name)?.40:COMMON_TRANSFER.includes(name)?.15:.05;
 return {level:LEVEL_SKILLS.includes(name)?Math.max(level,current):1,chance:Math.min(.95,base*Math.pow(.8,level-1)*affinity*rankFactor*rarity)};
}
export function trainingCost(s,u,e,levels=1){return Array.from({length:levels},(_,i)=>Math.ceil((s.rules.trainingCostBase+(u.training[e]+i)*s.rules.trainingCostStep)*trainFactor(s,e))).reduce((a,b)=>a+b,0);}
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
