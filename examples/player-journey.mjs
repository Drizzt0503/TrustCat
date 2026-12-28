// No save edits, no free debug resources, no trades. All changes through campaignStep.
import {createCampaign,campaignStep,sortieRice} from "../src/campaign-v1.mjs";
import {cardById,trainingQuote,trainingFacilityCap,canAffordOrbs,effectiveStats} from "../src/progression-v1.mjs";
const target="3074",seed=Number(process.argv[2]??42),maxDays=Number(process.argv[3]??100);
let s=createCampaign({seed}),draws=0,days=0,trace=[];
function run(type,opt={}){const x=campaignStep(s,{type,...opt},{trace:false});s=x.state;return x;}
while(days<maxDays&&!s.owned.some(u=>u.cardId===target)){
 if(s.campaign.status!=="open")run("newCampaign");if(!s.campaign.faction)run("join",{faction:"takeda"});
 run("harvest");
 while(s.wallet.gems>=s.rules.gemDrawCost&&!s.owned.some(u=>u.cardId===target)){
   if(s.owned.length>=s.rules.maxOwned){const spare=s.owned.find(u=>!s.army.ids.includes(u.uid)&&u.cardId!==target);if(!spare)break;run("dismiss",{uid:spare.uid});}
   run("draw",{count:1});draws++;
 }
 const head=s.owned.find(u=>u.uid===s.army.captain);if(head.training.火<trainingFacilityCap(s,"火")&&canAffordOrbs(s,trainingQuote(s,head,"火").orbs))run("train",{uid:head.uid,element:"火"});
 try{run("rest");run("startSortie",{lane:["north","center","south"][days%3]});run("chain");}catch(e){if(!/糧食|兵力/.test(e.message))throw e;}
 trace.push({day:days+1,stats:{...s.stats},np:s.wallet.np,gems:s.wallet.gems,owned:s.owned.length});run("settleDay");days++;
}
const wanted=s.owned.find(u=>u.cardId===target);
if(!wanted){console.log(JSON.stringify({seed,target,days,draws,acquired:false,trace}));process.exitCode=1;}
else{
 const before=effectiveStats(wanted,s.rules);run("setArmy",{ids:[...s.army.ids.slice(0,4),wanted.uid],captain:s.army.captain,formation:"defense"});
 function day(){if(s.campaign.status!=="open")run("newCampaign");if(!s.campaign.faction)run("join",{faction:"takeda"});run("settleDay");if(s.campaign.status!=="open")run("newCampaign");if(!s.campaign.faction)run("join",{faction:"takeda"});run("harvest");}
 // Train the target via the actual village facility gate. No injected resources.
 while(s.village.levels.water<3){if(s.campaign.status!=="open")run("newCampaign");if(!s.campaign.faction)run("join",{faction:"takeda"});const id=s.village.levels.water>=s.village.levels.hall+1?"hall":"water";run("upgradeVillage",{id});day();}
 for(let i=0;i<8;i++){const u=s.owned.find(u=>u.uid===wanted.uid);if(!canAffordOrbs(s,trainingQuote(s,u,"水").orbs))day();run("train",{uid:wanted.uid,element:"水"});}
 const trained=s.owned.find(u=>u.uid===wanted.uid),after=effectiveStats(trained,s.rules);if(s.campaign.status!=="open")run("newCampaign");if(!s.campaign.faction)run("join",{faction:"takeda"});
 let z,attempts=0;
 for(;attempts<5;attempts++){
  if(s.sortie)run("retreat");if(s.campaign.status!=="open")run("newCampaign");if(!s.campaign.faction)run("join",{faction:"takeda"});
  if(s.harvestDay!==s.worldDay)run("harvest");run("rest");
  while(s.wallet.rice<sortieRice(s)){const e=["火","地","風","空","水"].find(e=>s.wallet.orbs[e]>=100);if(e)run("convert",{from:e,to:"rice",amount:100});else{run("settleDay");if(s.campaign.status!=="open")run("newCampaign");if(!s.campaign.faction)run("join",{faction:"takeda"});run("harvest");}}
  run("startSortie",{lane:["center","north","south"][attempts%3]});z=run("battle");
  if(z.battle.result.metrics.find(m=>m.side===0&&m.cardId===target)?.healing>0)break;
  if(s.sortie)run("retreat");run("settleDay");
 }
 console.log(JSON.stringify({seed,target:cardById(target).name,days,draws,acquired:true,trained:trained.training,skills:trained.skills,before,after,team:s.army.ids.map(id=>cardById(s.owned.find(u=>u.uid===id).cardId).name),nextBattle:{attempts:Math.min(5,attempts+1),winner:z.battle.result.winner,rounds:z.battle.result.rounds,reason:z.battle.result.reason,targetParticipated:z.battle.result.metrics.some(m=>m.side===0&&m.cardId===target),targetHealing:z.battle.result.metrics.find(m=>m.side===0&&m.cardId===target)?.healing},stats:s.stats,trace},null,2));
}
