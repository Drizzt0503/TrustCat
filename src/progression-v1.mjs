import {trainFactor} from "./village-v1.mjs";
import {LEVEL_SKILLS as LEVEL_SKILL_NAMES} from "./skill-growth-v1.mjs";
import {GROWTH_CURVE,MAX_STATS,AFFINITY} from "../data/growth-v1.mjs";
import {SKILLS_PLAYER} from "../data/player-balance-v1.mjs";
import {CARDS_V3} from "../data/catalog-v3.mjs";
import {ELEMENTS,ATTRIBUTE,MERIT_RANKS,RARITIES,CAMPAIGN_RULES} from "../data/campaign-v1.mjs";
import {ensure,numeric} from "./skill-schema-v3.mjs";
export const cardById=id=>CARDS_V3.find(c=>c.id===id);
export const emptyElements=(n=0)=>Object.fromEntries(ELEMENTS.map(e=>[e,n]));
export const sumTraining=u=>ELEMENTS.reduce((n,e)=>n+u.training[e],0);
export const meritRank=n=>MERIT_RANKS.find(r=>n<=r[0])??MERIT_RANKS.at(-1);
export const nextRandom=(s,stream="rngState")=>{s[stream]=(Math.imul(1664525,s[stream])+1013904223)>>>0;return s[stream]/4294967296;};
export const ownedById=(s,id)=>{const u=s.owned.find(c=>c.uid===id);ensure(u,"找不到持有武將");return u;};
export function trainingRequirement(skill){const m=/^([火地風水空])([0-9]+)$/.exec(skill?.training??"");return m?[m[1],Number(m[2])]:null;}
export function unlocked(u){
 const c=cardById(u.cardId);
 return [...new Set([...[...c.availableSkills,...(c.learnableSkills.some(k=>k.name==="陣太鼓")?["陣太鼓"]:[])].filter(n=>{const r=trainingRequirement(c.learnableSkills.find(k=>k.name===n));return !r||u.training[r[0]]>=r[1];}),...Object.keys(u.learnedExtra??{})])];
}
export function createOwned(s,cardId,starter=false){
 const c=cardById(cardId);ensure(c,"未知卡號");const u={uid:"u"+s.nextUid++,cardId,training:emptyElements(),capacity:s.rules.initialCapacity,merit:0,hp:1000,skills:[]};
 if(starter)for(const n of c.skills){const r=trainingRequirement(c.learnableSkills.find(k=>k.name===n));if(r)u.training[r[0]]=Math.max(u.training[r[0]],r[1]);}
 if(starter)u.training[c.element]=Math.max(...ELEMENTS.map(e=>u.training[e]));
 ensure(sumTraining(u)<=u.capacity,"初始容量不足");u.skills=(starter?c.skills:unlocked(u)).slice(0,3);s.owned.push(u);return u;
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
 ensure(target.uid!==donor.uid&&donor.skills.includes(name)&&(name==="陣太鼓"||SKILLS_PLAYER[name]?.trigger!=="pending"),"材料技能未裝備");
 const level=skillLevel(donor,name),current=skillLevel(target,name),rank=MERIT_RANKS.indexOf(meritRank(donor.merit)),distance=affinityDistance(target.cardId,donor.cardId);
 const affinity=distance===null?1:distance<=9?1.2:distance<=25?1.05:.85;
 const c=cardById(donor.cardId),t=cardById(target.cardId),restricted=["雨火繩","三段射擊","狙擊","援護射擊","侍筒","石火矢"].includes(name);
 ensure(!restricted||t.type==="ranged","鐵砲專用技能不可傳授給其他兵種");
 const rarity=({普:1,珍:1.1,稀:1.2,極:1.3,寶:1.1})[c.rarity],rankFactor=1+.06*rank;
 if(mode==="strengthen"){ensure(LEVEL_SKILLS.includes(name)&&current>=1&&current<5&&target.skills.includes(name),"強化須為已裝備且低於 Lv5 的等級技能");return {level:current+1,chance:Math.min(.95,.48*Math.pow(.72,current-1)*(1+.12*(level-1))*affinity*rankFactor*rarity)};}
 ensure(mode==="transfer"&&!unlocked(target).includes(name),"已有此技能，請選技能強化");
 const base=LEVEL_SKILLS.includes(name)?.40:COMMON_TRANSFER.includes(name)?.15:.05;
 return {level:LEVEL_SKILLS.includes(name)?Math.max(level,current):1,chance:Math.min(.95,base*Math.pow(.8,level-1)*affinity*rankFactor*rarity)};
}
export function trainingCost(s,u,e,levels=1){return Array.from({length:levels},(_,i)=>Math.ceil((s.rules.trainingCostBase+(u.training[e]+i)*s.rules.trainingCostStep)*trainFactor(s,e))).reduce((a,b)=>a+b,0);}
export function drawProbability(s,cardId,pool="normal",element=null){
 const c=cardById(cardId);ensure(c&&(!element||ELEMENTS.includes(element)),"抽卡條件無效");if(element&&c.element!==element)return 0;
 const odds=["ticket","special"].includes(pool)?s.rules.ticketOdds:s.rules.normalOdds,poolCards=CARDS_V3.filter(x=>!element||x.element===element);
 const n=poolCards.filter(x=>x.rarity===c.rarity).length,total=RARITIES.reduce((sum,r)=>sum+(poolCards.some(x=>x.rarity===r)?odds[r]:0),0);return n&&total?odds[c.rarity]/total/n:0;
}
export function drawCards(s,pool,count,element=null){
 ensure(["normal","ticket","daily","special"].includes(pool)&&(!element||(["ticket","special"].includes(pool)&&ELEMENTS.includes(element))),"抽卡池無效");numeric(count,1,10,"抽卡數",true);ensure(s.owned.length+count<=s.rules.maxOwned,"武將欄已滿");
 if(pool==="daily"){ensure(count===1&&s.freeDrawDay!==s.worldDay,"今日已抽免費普通籤");s.freeDrawDay=s.worldDay;}
 else {const currency=pool==="ticket"?"tickets":"np",cost=count*(pool==="normal"?s.rules.normalDrawCost:pool==="special"?s.rules.specialDrawCost:1);ensure(s.wallet[currency]>=cost,"資源不足");s.wallet[currency]-=cost;}
 const odds=["ticket","special"].includes(pool)?s.rules.ticketOdds:s.rules.normalOdds,eligible=CARDS_V3.filter(c=>!element||c.element===element),tiers=RARITIES.filter(r=>eligible.some(c=>c.rarity===r)&&odds[r]>0),total=tiers.reduce((n,r)=>n+odds[r],0);ensure(total>0,"抽卡池沒有可抽取卡片");
 return Array.from({length:count},()=>{let x=nextRandom(s,"drawRngState")*total,rarity=tiers.at(-1);for(const k of tiers){x-=odds[k];if(x<0){rarity=k;break;}}const cards=eligible.filter(c=>c.rarity===rarity);return createOwned(s,cards[Math.floor(nextRandom(s,"drawRngState")*cards.length)].id);});
}
