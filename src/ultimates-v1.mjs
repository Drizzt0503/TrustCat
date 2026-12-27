import {ULTIMATES,ULTIMATE_RULES} from "../data/ultimates-v1.mjs";
import {planAction,executePlan} from "./skill-effects-v3.mjs";
import {distance,living} from "./combat-state-v3.mjs";
// Each equipped type resolves at most once per side per battle. The same
// seeded turn planner/effect executor is shared with regular skills.
export function initUltimates(ctx){
 ctx.ultimateUses=[];
 ctx.ultimateSlots=ctx.s.teams.flatMap((team,side)=>(team.ultimates??[]).map(slot=>({...slot,side,charge:0,used:false})));
 ctx.ultimateRules={...ULTIMATE_RULES,...ctx.s.ultimateRules};
}
export function tryUltimate(ctx,u,positions){
 if(!ctx.ultimateSlots.length||ctx.hasStatus(u,"charmed")||ctx.hasStatus(u,"confused"))return false;
 const r=ctx.ultimateRules;
 for(const slot of ctx.ultimateSlots.filter(x=>!x.used&&x.side===u.side&&x.casterId===u.id)){
  const partner=ctx.byId(slot.linkerId);if(!partner||!living(partner)||ctx.hasStatus(partner,"confused")||ctx.hasStatus(partner,"charmed"))continue;
  slot.charge=Math.min(r.threshold,slot.charge+r.baseCharge+(slot.linkBonus??0)+Math.max(0,ctx.stat(u,"virtue"))*r.virtueCharge+Math.max(0,ctx.stat(partner,"virtue"))*r.linkCharge+ctx.stat(u,"ultimateCharge")*r.drumBonus);
  if(slot.charge<r.threshold)continue;
  const d=ULTIMATES[slot.name],k={name:slot.name,selector:d.selector,effects:d.effects};
  const plan=planAction(ctx,u,k,positions.filter(p=>distance(p,partner)<=r.linkRange));if(!plan||ctx.random()>=r.activationChance)continue;
  slot.used=true;ctx.ultimateUses.push({name:slot.name,side:u.side,casterId:u.id,linkerId:partner.id,round:ctx.round});
  ctx.emit("ultimate",u,{skill:slot.name,linker:partner.id,targets:plan.targets.map(t=>t.id),charge:slot.charge});
  executePlan(ctx,u,plan);return true;
 }
 return false;
}
