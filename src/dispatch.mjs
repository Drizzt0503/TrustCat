import {simulate,batch} from "./engine.mjs";
import {simulateV2,batchV2,makeScenario,VERSION} from "./v2.mjs";
export {makeScenario,VERSION};
export const runBattle=(s,o)=>s?.version===2?simulateV2(s,o):simulate(s,o);
export const runBatch=(s,o)=>s?.version===2?batchV2(s,o):batch(s,o);
