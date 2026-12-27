import {makeScenarioV3} from "../src/v3.mjs";
import {runExperiment} from "../src/experiments-v1.mjs";
const scenario=makeScenarioV3(),candidate=structuredClone(scenario);
candidate.rules.normalDamageMultiplier*=1.15;
const r=runExperiment({variants:[{label:"A 基準",scenario},{label:"B 普攻倍率 +15%",scenario:candidate}],count:Number(process.argv[2]??1000),seed:42});
console.log(JSON.stringify({seed:r.seed,total:r.totalBattles,variants:r.variants.map(v=>({label:v.label,wins:v.wins,draws:v.draws,winRate:v.winRates[0],meanRounds:v.meanRounds,paired:v.paired,meanDamage:v.sides[0].meanDamage,meanHealing:v.sides[0].meanHealing}))},null,2));
