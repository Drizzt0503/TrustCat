// Compare unchanged existing paths against a v0.12 checkout passed as argv[2].
// Run before releasing new modes. Modes are stripped only from the new save.
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {resolve} from "node:path";
import {createCampaign,campaignStep} from "../src/campaign-v1.mjs";
const root=process.argv[2];if(!root)throw new Error("Supply a v0.12 checkout");
const old=await import(pathToFileURL(resolve(root,"src/campaign-v1.mjs")));
const strip=s=>{const {modes,...rest}=s;return rest;};
const steps=[{type:"harvest"},{type:"draw",count:3},{type:"upgradeVillage",id:"hall"},{type:"join",faction:"takeda"},{type:"startSortie",lane:"north"},{type:"battle"}];
let comparisons=0;
for(let seed=1;seed<=20;seed++){
 let a=old.createCampaign({seed,starter:"tutorial"}),b=createCampaign({seed,starter:"tutorial"});
 assert.deepEqual(strip(b),a);comparisons++;
 const apply=action=>{const x=old.campaignStep(a,action,{trace:false}),y=campaignStep(b,action,{trace:false});assert.deepEqual({...y,state:strip(y.state)},x);a=x.state;b=y.state;comparisons++;};
 for(const action of steps)apply(action);
 if(a.sortie)apply({type:"retreat"});
 apply({type:"settleDay"});apply({type:"rest"});
}
console.log(JSON.stringify({seeds:20,comparisons,result:"identical old state and battle request outputs, excluding added modes field"}));
