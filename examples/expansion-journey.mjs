// No synthetic resources/save edits: actual single-player actions.
import {createCampaign,campaignStep,campaignScenario} from "../src/campaign-v1.mjs";
import {cardById,trainingCost,skillLevel} from "../src/progression-v1.mjs";
import {runExperiment} from "../src/experiments-v1.mjs";
let state=createCampaign({seed:42}),log=[];
const act=(type,p={})=>{const r=campaignStep(state,{type,...p},{trace:false});state=r.state;log.push(r.event);return r;};
act("join",{faction:"takeda"});act("harvest");act("upgradeVillage",{id:"rice"});act("draw",{pool:"daily"});act("craftUltimate",{name:"醫心方",count:3});
const healer=state.owned.find(u=>u.cardId==="4030"),captain=state.army.captain;
act("train",{uid:healer.uid,element:"水"});act("equipUltimate",{name:"醫心方",caster:healer.uid,linker:captain});
act("startSortie",{lane:"north"});const sc=campaignScenario(state);
const first=act("battle");if(state.sortie)act("retreat");act("settleDay");act("harvest");
const c=structuredClone(sc);c.rules.normalDamageMultiplier*=1.15;
const analysis=runExperiment({variants:[{label:"A",scenario:sc},{label:"B",scenario:c}],seed:42,count:20});
console.log(JSON.stringify({events:log,owned:state.owned.length,healer:cardById(healer.cardId).name,skill:skillLevel(state.owned.find(u=>u.uid===healer.uid),"治療"),village:state.village.levels.rice,ultimateStock:state.ultimateStock,ultimateUses:first.battle.result.ultimateUses??[],battle:first.battle.summary,experiment:analysis.variants.map(v=>({label:v.label,winRate:v.winRates[0],paired:v.paired}))},null,2));
