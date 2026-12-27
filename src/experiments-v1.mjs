import {batchV3} from "./v3.mjs";
import {clone,ensure,numeric} from "./skill-schema-v3.mjs";
// Paired seeds reduce avoidable testing noise; divergence in action paths can
// still change subsequent random draws. Intervals are descriptive estimates.
const win=o=>Number(o.winner===0);
function interval(p,n){const z=1.96,d=1+z*z/n,c=(p+z*z/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;return [Math.max(0,c-h),Math.min(1,c+h)];}
function paired(a,b){const xs=b.map((v,i)=>win(v)-win(a[i])),n=xs.length,mean=xs.reduce((t,x)=>t+x,0)/n,variance=n>1?xs.reduce((t,x)=>t+(x-mean)**2,0)/(n-1):null,h=variance===null?null:1.96*Math.sqrt(variance/n);return {deltaWinRate:mean,approx95:h===null?null:[Math.max(-1,mean-h),Math.min(1,mean+h)],improved:xs.filter(x=>x>0).length,worsened:xs.filter(x=>x<0).length};}
function summarize(b){
 const sides=[0,1].map(side=>{const units=b.units.filter(u=>u.side===side);const sum=k=>units.reduce((n,u)=>n+u[k],0);const skills={};for(const u of units)for(const [k,n] of Object.entries(u.skillCounts))skills[k]=(skills[k]??0)+n;
 return {side,meanDamage:sum("damage")/b.count,meanHealing:sum("healing")/b.count,meanActions:sum("actions")/b.count,meanSkillActivations:sum("skillActivations")/b.count,meanSurvivors:sum("survives")/b.count,skills:Object.entries(skills).map(([name,n])=>({name,activations:n,perBattle:n/b.count})).sort((a,b)=>b.activations-a.activations),ultimates:b.ultimateCounts[side]};});
 return {wins:b.wins,draws:b.draws,winRates:b.winRates,drawRate:b.drawRate,win95:interval(b.winRates[0],b.count),meanRounds:b.meanRounds,sides,units:b.units.map(u=>({...u,meanActions:u.actions/b.count,activationsPerBattle:u.skillActivations/b.count}))};
}
export function runExperiment({variants,seed=1,count=100,mode="compare"}={}){
 ensure(["compare","matrix"].includes(mode),"實驗模式無效");ensure(Array.isArray(variants)&&variants.length>=2&&variants.length<=8,"需要 2–8 組情境");
 numeric(count,1,3000,"場數",true);numeric(seed,0,4294967295,"seed",true);ensure(count*variants.length<=6000,"每次實驗最多 6000 場");
 const names=new Set();const cases=variants.map(v=>{ensure(v&&typeof v.label==="string"&&v.label.length>0&&v.label.length<=100&&!names.has(v.label)&&v.scenario?.version===3,"情境名稱須唯一且 Scenario 必須 v3");names.add(v.label);const scenario=clone(v.scenario);const result=batchV3(scenario,{seed,count});return {label:v.label,scenario,result};});
 return {version:"experiment-v1",mode,seed,count,totalBattles:count*cases.length,baseline:cases[0].label,variants:cases.map(({label,scenario,result},i)=>({label,scenario,...summarize(result),...(mode==="compare"&&i?{paired:paired(cases[0].result.outcomes,result.outcomes)}:{}),outcomes:result.outcomes}))};
}
