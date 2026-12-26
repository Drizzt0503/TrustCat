import {simulate,batch} from "./engine.mjs";
import {simulateV2,batchV2} from "./v2.mjs";
import {simulateV3,batchV3,makeScenarioV3,ENGINE_VERSION_V3} from "./v3.mjs";
export const VERSION=ENGINE_VERSION_V3;
export const makeScenario=makeScenarioV3;
export const runBattle=(s,o)=>s?.version===3?simulateV3(s,o):s?.version===2?simulateV2(s,o):simulate(s,o);
export const runBatch=(s,o)=>s?.version===3?batchV3(s,o):s?.version===2?batchV2(s,o):batch(s,o);
