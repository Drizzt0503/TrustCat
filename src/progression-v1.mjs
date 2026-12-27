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
 return c.availableSkills.filter(n=>{const r=trainingRequirement(c.learnableSkills.find(k=>k.name===n));return !r||u.training[r[0]]>=r[1];});
}
export function createOwned(s,cardId,starter=false){
 const c=cardById(cardId);ensure(c,"未知卡號");const u={uid:"u"+s.nextUid++,cardId,training:emptyElements(),capacity:s.rules.initialCapacity,merit:0,hp:1000,skills:[]};
 if(starter)for(const n of c.skills){const r=trainingRequirement(c.learnableSkills.find(k=>k.name===n));if(r)u.training[r[0]]=Math.max(u.training[r[0]],r[1]);}
 ensure(sumTraining(u)<=u.capacity,"初始容量不足");u.skills=(starter?c.skills:unlocked(u)).slice(0,3);s.owned.push(u);return u;
}
export function effectiveStats(u,r=CAMPAIGN_RULES){
 const c=cardById(u.cardId);return Object.fromEntries(ELEMENTS.map(e=>{const stat=ATTRIBUTE[e],lv=u.training[e];return [stat,Math.min(1000,Math.round(c[stat]*(1+r.growthScale*lv)+r.growthFlat*lv))];}));
}
export function trainingCost(s,u,e,levels=1){return Array.from({length:levels},(_,i)=>s.rules.trainingCostBase+(u.training[e]+i)*s.rules.trainingCostStep).reduce((a,b)=>a+b,0);}
export function drawCards(s,pool,count){
 ensure(["normal","ticket"].includes(pool),"抽卡池無效");numeric(count,1,10,"抽卡數",true);ensure(s.owned.length+count<=s.rules.maxOwned,"武將欄已滿");
 const currency=pool==="normal"?"np":"tickets",cost=count*(pool==="normal"?s.rules.normalDrawCost:1);
 ensure(s.wallet[currency]>=cost,"資源不足");s.wallet[currency]-=cost;
 const odds=pool==="normal"?s.rules.normalOdds:s.rules.ticketOdds;
 return Array.from({length:count},()=>{let x=nextRandom(s,"drawRngState"),rarity=RARITIES.at(-1);for(const k of RARITIES){x-=odds[k];if(x<0){rarity=k;break;}}const cards=CARDS_V3.filter(c=>c.rarity===rarity);return createOwned(s,cards[Math.floor(nextRandom(s,"drawRngState")*cards.length)].id);});
}
