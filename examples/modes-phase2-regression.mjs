import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {createCampaign,campaignStep,validateCampaign} from "../src/campaign-v1.mjs";
const root=process.argv[2];if(!root)throw new Error("Supply a v0.13 checkout");
const old=await import(pathToFileURL(resolve(root,"src/campaign-v1.mjs")));
const project=s=>{const {league,duel,explore,...modes}=s.modes;return {...s,modes};};
let comparisons=0;
for(let seed=1;seed<=20;seed++){
 let a=old.createCampaign({seed}),b=validateCampaign(structuredClone(a));assert.deepEqual(project(b),a);comparisons++;
 const apply=action=>{const x=old.campaignStep(a,action,{trace:false}),y=campaignStep(b,action,{trace:false});assert.deepEqual({...y,state:project(y.state)},x);a=x.state;b=y.state;comparisons++;};
 for(const action of [{type:"banditTravel",daimyo:"date"},{type:"banditFight",star:1},{type:"rest"},{type:"storyBattle"},{type:"rest"},{type:"storyBattle"},{type:"advanceWorldDay"},{type:"harvest"},{type:"draw",count:1}])apply(action);
}
console.log(JSON.stringify({seeds:20,comparisons,result:"v0.13 bandit, story, training economy and RNG exact parity excluding added mode substate"}));
