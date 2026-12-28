import {runExperiment} from "./experiments-v1.mjs";
import {createCampaign,campaignStep} from "./campaign-v1.mjs";
import {parentPort,workerData} from "node:worker_threads";
import {runBattle as simulate,runBatch as batch} from "./dispatch.mjs";
const {mode,data}=workerData;
try {
  const options={seed:data.seed??1};
  const result=mode==="campaign-new"?createCampaign(data):mode==="campaign-formal-action"?campaignStep(data.state,data.action,{trace:true,formal:data.formal}):mode==="campaign-action"?campaignStep(data.state,data.action,{trace:data.trace??false}):mode==="experiment"?runExperiment(data):mode==="battle"?simulate(data.scenario,{...options,trace:data.trace??true}):batch(data.scenario,{...options,count:data.count??100});
  parentPort.postMessage({result});
}catch(e){parentPort.postMessage({error:e.message});}
