import {NPC_STYLES,NPC_TIER_RULES} from "../data/opponents-v1.mjs";
import {LANES,ELEMENTS} from "../data/campaign-v1.mjs";
import {cardById,effectiveStats,nativeAvailable,skillLevel,LEVEL_SKILLS} from "./progression-v1.mjs";
import {FC2_PROFILE} from "../data/fc2-profile-v1.mjs";
import {makeScenarioV3} from "./v3.mjs";
export function scoutOpponent(s,laneId,{seed=s.sortie?.seed??((Math.imul(1664525,s.rngState)+1013904223)>>>0),wins=s.sortie?.wins??0}={}){
 const lane=LANES.find(l=>l.id===laneId);if(!lane)throw new Error("戰線無效");
 const tier=Math.min(2,Math.floor((s.campaign.day-1)/2)+Math.floor(wins/3)),index=seed%lane.opponents[tier].length,ids=lane.opponents[tier][index],style=NPC_STYLES[lane.id][tier][index],grade=NPC_TIER_RULES[tier];
 return {tier,index,ids,style,grade,seed};
}
export function buildOpponent(s,lane){
 const {tier,ids,style,grade,index}=scoutOpponent(s,lane.id);const modern=s.rules.opponentStyles===1;
 const foe=makeScenarioV3({skillEffectProfile:FC2_PROFILE,team:ids,captain:ids[0],formation:modern?style.formation:"defense",map:lane.map,weather:lane.weather}).teams[0];
 foe.name="敵方"+["先遣隊","本隊","精銳隊"][tier]+(modern?"・"+style.label:"");
 // V0.7–0.8 baseline remains selectable. Enhanced NPCs use the same growth data,
 // legal Cost and existing skills; no bonuses based on the player's strength.
 for(const u of foe.units){u.id="b"+u.cardId;if(tier===0){u.initialHp=650;u.skills=u.skills.slice(0,1);}else if(tier===1)u.skills=u.skills.slice(0,2);
  if(modern){const card=cardById(u.cardId),own={cardId:card.id,training:Object.fromEntries(ELEMENTS.map(e=>[e,e===card.element?grade.specialty:grade.other]))};u.initialHp=grade.hp;Object.assign(u,effectiveStats(own,s.rules));const learned=nativeAvailable(own);own.skillBook=learned;u.skills=[...new Set([...card.skills.filter(n=>learned.includes(n)),...learned])].slice(0,grade.skillSlots);u.skillLevels=Object.fromEntries(u.skills.filter(n=>LEVEL_SKILLS.includes(n)).map(n=>[n,skillLevel(own,n)]));}}
 // Elite teams come with one finite simulated scroll, opposing the player's plans.
 if(modern&&tier===2&&foe.units.length>=2){const healer=foe.units.find(u=>u.element==="水");const caster=healer??foe.units[0],link=foe.units.find(u=>u.id!==caster.id);foe.ultimates=[{name:healer?"醫心方":index===0?"風林火山":"侍魂",casterId:caster.id,linkerId:link.id}];}
 return foe;
}
