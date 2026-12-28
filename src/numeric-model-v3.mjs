// Experimental player-estimated formula. 2013 ordinary attack fit, 2014 skill
// multiplier curves, 2014-2016 order observations. No official source code.
export function playerPhysicalBase(attack,defense,r,terrain=1){
 const a=Math.max(0,attack),actual=a<=r.attackKnee?r.attackIntercept+r.attackLowSlope*a:r.attackIntercept+r.attackLowSlope*r.attackKnee+r.attackHighSlope*(a-r.attackKnee);
 // 2013 player's non-break-defense expression uses an ambiguous term; using
 // diminished attack as "base" makes both branches equal at the threshold.
 const reduction=defense<=0?1:Math.min(1,actual/(defense*r.defenseRatio));
 return actual*reduction*r.normalDamageMultiplier*terrain*r.attackTrainingFactor*r.defenseTrainingFactor;
}
export function interpolateCurve(points,x){
 if(x<=points[0][0])return points[0][1];for(let i=1;i<points.length;i++){const [hi,y]=points[i],[lo,z]=points[i-1];if(x<=hi)return z+(y-z)*(x-lo)/(hi-lo);}
 return points.at(-1)[1];
}
export function playerSkillMultiplier(effect,delta,element,r){
 if(effect.strategyCurve)return effect.power*interpolateCurve(element==="火"?effect.strategyCurve.fire:effect.strategyCurve.other,delta);
 return effect.power*Math.min(r.physicalSkillMax,Math.max(element==="火"?r.physicalSkillFireMin:r.physicalSkillMin,1+delta*r.physicalSkillSlope));
}
export function playerHealRaw(virtue,strategy,targetVirtue,power,r){
 const base=virtue+Math.min(strategy,r.healStrategyCap)+r.healTargetVirtueFactor*(targetVirtue-virtue);
 return Math.max(0,base*power);
}
export function playerInitiative(speed,type,element,weights,side,r){
 const b={cavalry:r.initiativeCavalry,infantry:r.initiativeInfantry,ranged:r.initiativeRanged}[type];
 const e={"風":r.initiativeWind,"水":r.initiativeWater,"空":r.initiativeVoid,"火":r.initiativeFire,"地":r.initiativeEarth}[element];
 return Math.floor((speed+b+e)/r.initiativeDivisor)-weights-(side===0?r.attackerTiePenalty:0);
}
