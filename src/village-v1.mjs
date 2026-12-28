import {FACILITIES,VILLAGE_RULES,TRAIN_FACILITY} from "../data/village-v1.mjs";
import {ensure,numeric} from "./skill-schema-v3.mjs";
export const freshVillage=()=>({levels:Object.fromEntries(Object.keys(FACILITIES).map(k=>[k,1])),building:null});
export function validateVillage(v,day){
 ensure(v&&v.levels&&Object.keys(v.levels).length===Object.keys(FACILITIES).length,"里設施無效");
 for(const k of Object.keys(FACILITIES))numeric(v.levels[k],1,9,"設施等級",true);
 if(v.building){const b=v.building;ensure(Object.hasOwn(FACILITIES,b.id)&&v.levels[b.id]<9&&(b.id==="hall"||v.levels[b.id]<=v.levels.hall),"建設無效");numeric(b.readyDay,day+1,day+1,"建設完成日",true);}
 return v;
}
export function villageStats(s){
 const l=s.village?.levels??freshVillage().levels,r=VILLAGE_RULES;
 return {riceHarvest:s.rules.harvestRice+(l.rice-1)*r.riceGain,riceCap:r.riceCap+(l.granary-1)*r.riceSpace,orbCap:r.orbCap+(l.treasury-1)*r.orbSpace,recovery:s.rules.dailyRecovery+(l.hotSpring-1)*r.recoveryGain,restFactor:1-(l.hotSpring-1)*r.restDiscount,linkBonus:(l.dojo-1)*r.linkCharge};
}
export const trainFactor=(s,e)=>1-((s.village?.levels[TRAIN_FACILITY[e]]??1)-1)*VILLAGE_RULES.trainDiscount;
export const craftCost=(s,d)=>Math.max(1,Math.ceil(d.cost*(1-((s.village?.levels.ultimateLab??1)-1)*VILLAGE_RULES.craftDiscount)));
export function upgradeQuote(s,id){
 ensure(Object.hasOwn(FACILITIES,id),"未知設施");const l=s.village.levels,n=l[id]+1;
 ensure(!s.village.building&&n<=9&&(id==="hall"||n<=l.hall+1),"已有建設中、達上限或須先升級館");
 return {np:VILLAGE_RULES.upgradeNP*n,orbs:VILLAGE_RULES.upgradeOrbs*n,element:FACILITIES[id].element,readyDay:s.worldDay+1};
}
export function settleVillage(s){if(s.village.building?.readyDay===s.worldDay){const {id}=s.village.building;s.village.levels[id]++;s.village.building=null;return FACILITIES[id].name+" Lv."+s.village.levels[id]+" 完工";}return "";}
