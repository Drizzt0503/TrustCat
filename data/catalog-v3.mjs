import {CARDS,CATALOG_SUMMARY,MAPS} from "./cards.mjs";
import {SKILLS_V3} from "./skills-v3.mjs";
export const CARDS_V3=CARDS.map(c=>{
 const learnableSkills=c.learnableSkills.map(s=>({...s,status:!SKILLS_V3[s.name]||SKILLS_V3[s.name].trigger==="pending"?"pending":SKILLS_V3[s.name].partial?"partial":"implemented"}));
 const availableSkills=[...new Set(learnableSkills.filter(s=>s.status!=="pending").map(s=>s.name))];
 const rank=n=>{const d=SKILLS_V3[n];return d.trigger==="turn"?(d.effects.some(e=>e.type==="heal")?0:d.effects.some(e=>e.type==="damage")?1:5):d.trigger==="beforeHit"?2:d.trigger==="passive"?3:4;};
 // Preserve legacy defaults if present; fill empty slots for cards that previously had no working skill.
 const skills=[...new Set([...c.skills.filter(n=>availableSkills.includes(n)),...availableSkills.sort((a,b)=>rank(a)-rank(b))])].slice(0,3);
 return {...c,learnableSkills,availableSkills,skills};
});
export const CATALOG_V3={...CATALOG_SUMMARY,version:"0.4.0",
 skillsImplemented:Object.values(SKILLS_V3).filter(s=>s.trigger!=="pending").length,
 skillsPartial:Object.values(SKILLS_V3).filter(s=>s.partial).length,
 skillsPending:Object.values(SKILLS_V3).filter(s=>s.trigger==="pending").length,
 cardsWithPlayableSkills:CARDS_V3.filter(c=>c.availableSkills.length).length};

export const MAPS_V3={...MAPS,river:{name:"淺灘渡河",terrain:"plain",width:9,height:7,tiles:[{x:4,y:0,kind:"blocked"},{x:4,y:6,kind:"blocked"},...[1,2,4,5].map(y=>({x:4,y,kind:"water"})),{x:3,y:2,kind:"grass"},{x:5,y:4,kind:"rock"}]}};
// Extra engine-wide v3 parameters, distinct from per-skill definitions.
export const RULES_V3={strategyChanceFactor:.001,skillStrategyDamageFactor:.25,windHitBonus:.05,windCritBonus:.05,voidSkillChanceBonus:.06,waterHealChanceBonus:.08,confusionAccuracyPenalty:.25,guardVulnerableMultiplier:1.5,mountainCavalryMovePenalty:2,windMoveBonus:1,actionMovePenalty:.08,maxCritChance:.9,coverHpThreshold:.4};
