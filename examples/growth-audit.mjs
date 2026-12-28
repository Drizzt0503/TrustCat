import {CARDS_V3} from "../data/catalog-v3.mjs";
import {ELEMENTS,ATTRIBUTE} from "../data/campaign-v1.mjs";
import {growthInfo,effectiveStats,emptyElements,trainingCost,drawProbability} from "../src/progression-v1.mjs";
import {createCampaign} from "../src/campaign-v1.mjs";
const s=createCampaign(),increments=[],gains=[],sources={};let failures=[];
for(const c of CARDS_V3)for(const e of ELEMENTS){
 const g=growthInfo(c.id,e),stat=ATTRIBUTE[e];gains.push(g.gain);sources[g.source]=(sources[g.source]??0)+1;
 let prev=c[stat];for(let lv=1;lv<=20;lv++){const v=effectiveStats({cardId:c.id,training:{...emptyElements(),[e]:lv}})[stat],delta=v-prev;increments.push(delta);if(!Number.isInteger(v)||delta<=0||v>200)failures.push({id:c.id,e,lv,v,delta});prev=v;}
 if(prev!==g.max)failures.push({id:c.id,e,reason:"max mismatch"});
}
const summary=a=>({min:Math.min(...a),mean:a.reduce((n,v)=>n+v,0)/a.length,max:Math.max(...a)});
const costs=[1,5,10,15,20].map(lv=>({lv,step:s.rules.trainingCostBase+(lv-1)*s.rules.trainingCostStep,cumulative:trainingCost(s,s.owned[0],"火",lv)}));
console.log(JSON.stringify({cards:CARDS_V3.length,attributes:gains.length,levelSteps:increments.length,sources,levelGain:summary(increments),totalGain:summary(gains),costs,failures,probabilitySum:CARDS_V3.reduce((v,c)=>v+drawProbability(s,c.id),0)},null,2));if(failures.length)process.exitCode=1;
