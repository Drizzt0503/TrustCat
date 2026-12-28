// Reproducible baseline for progression experiments. No browser or server needed.
import {createCampaign,campaignStep,sortieRice} from "../src/campaign-v1.mjs";
import {LANES} from "../data/campaign-v1.mjs";
const count=Number(process.argv[2]??20);
if(!Number.isInteger(count)||count<1||count>1000)throw Error("count must be 1–1000");
const all=[];
for(const policy of ["baseline","captain-fire","draw-first"]){
 let total={policy,campaigns:count,campaignWins:0,campaignLosses:0,campaignDraws:0,wins:0,losses:0,draws:0,points:0,np:0,rice:0,owned:0,blockedSorties:0};
 for(let seed=0;seed<count;seed++){
  let s=createCampaign({seed});const run=(type,opts={})=>{s=campaignStep(s,{type,...opts},{trace:false}).state;};
  run("join",{faction:"takeda"});
  if(policy==="draw-first")run("draw",{count:5});
  for(let day=0;day<5&&s.campaign.status==="open";day++){
   run("harvest");
   if(policy==="captain-fire"){try{run("train",{uid:s.army.captain,element:"火"});}catch{}}
   try{run("rest");if(s.wallet.rice<sortieRice(s))throw Error("rice");run("startSortie",{lane:LANES[(seed+day)%3].id});run("chain");}catch(e){if(!/糧食|兵力|rice/.test(e.message))throw e;total.blockedSorties++;}
   run("settleDay");
  }
  total.campaignWins+=Number(s.campaign.status==="won");total.campaignLosses+=Number(s.campaign.status==="lost");total.campaignDraws+=Number(s.campaign.status==="draw");for(const k of ["wins","losses","draws"])total[k]+=s.stats[k];total.points+=s.campaign.points;total.np+=s.wallet.np;total.rice+=s.wallet.rice;total.owned+=s.owned.length;
 }
 all.push({...total,meanPoints:total.points/count,meanNP:total.np/count,meanRice:total.rice/count,meanOwned:total.owned/count});
}
console.log(JSON.stringify(all,null,2));
