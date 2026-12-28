// Restored early cards using archived individual player wiki pages (2013–2017).
// Keep old v0.11 profile/replay definitions intact. Exact coefficients that
// are not observed are intentionally labeled estimates.
import {REVIEWED_SKILLS,CARDS_REVIEWED,canonicalSkill} from "./skill-audit-v1.mjs";
import {FC2_CURVES,FC2_NATIVE_EVENTS,FC2_CARD_SOURCES} from "./fc2-card-data-v1.mjs";
export const FC2_PROFILE="fc2-archive-v1";
export const FC2_SKILLS=JSON.parse(JSON.stringify(REVIEWED_SKILLS));
const hit=(n,p,h)=>{for(const e of FC2_SKILLS[n].effects)if(e.type==="damage"){e.power=p;if(h!==undefined)e.hits=h;}};
hit("劍豪將軍",1.2,3);hit("燕歸來",1.2,2);hit("破瓶",2.4);hit("與一之弓",1.6);hit("地黃八幡",1.6);hit("潑沙",1.2);
for(const e of FC2_SKILLS["潑沙"].effects)for(const m of e.onHit??[])m.duration=1;
FC2_SKILLS["緩兵"].effects.forEach(e=>{if(e.type==="modify")e.stat="receivedHealing";});
FC2_SKILLS["威壓・改"].effects.find(e=>e.stat==="attack").factor=.1;FC2_SKILLS["威壓・改"].effects.forEach(e=>e.duration=2);FC2_SKILLS["威壓・改"].desc="原版玩家表：攻降至10%（Lv5），策略降幅待查，持續2回合；未實測其他級數。";
FC2_SKILLS["突擊"].condition={tile:["wasteland"]};
FC2_SKILLS["三段射擊"].condition={tile:["horseFence"]};delete FC2_SKILLS["三段射擊"].partial;FC2_SKILLS["三段射擊"].desc="只在拒馬格發動三連射，對騎兵增傷（倍率估值）";
FC2_SKILLS["陣太鼓"].effects.forEach(e=>e.duration=2);
for(const n of ["劍豪將軍","燕歸來","破瓶","與一之弓","地黃八幡","潑沙","威壓・改"])FC2_SKILLS[n].source="fc2-2013-player-bonuses";
Object.assign(FC2_SKILLS,{"相模的獅子":{trigger:"turn",chance:.15,selector:{team:"enemy",mode:"area",range:3,radius:2},condition:{captain:true},effects:[{type:"status",status:"taunted",duration:3},{type:"modify",stat:"defense",factor:1.3,to:"self",duration:3}],priority:40,weight:10,desc:"主將限定：範圍2的複數敵軍挑釁，並提高自己的防禦。射程、時長、倍率與發動率為估值。",source:"early2012-guide"}});

export const FC2_CARDS=CARDS_REVIEWED.map(old=>{
 const initial=Object.fromEntries(Object.entries(FC2_CURVES[old.id]).map(([stat,values])=>[stat,values[0]]));
 const events=FC2_NATIVE_EVENTS[old.id],names=[...new Set(events.map(e=>canonicalSkill(e.name)))];
 const rows=names.map(name=>{
  const levels=events.filter(e=>canonicalSkill(e.name)===name).sort((a,b)=>a.skillLevel-b.skillLevel||a.trainingLevel-b.trainingLevel);
  const first=levels[0],previous=old.learnableSkills.find(k=>canonicalSkill(k.name)===name);
  // Early Taiwanese 5009 report explicitly requires 火4空4. The FC2 page
  // shows 火4 and the card specialty 空; preserve both explicit conditions.
  const training=old.id==="5009"&&name==="侍筒"?"火4空4":first.trainingElement+first.trainingLevel;
  return {...previous,name,training,source:"fc2-individual",sourceUrl:FC2_CARD_SOURCES[old.id],unlockSkillLevel:first.skillLevel,levelEvents:levels.map(({trainingElement,trainingLevel,skillLevel,relearn})=>({trainingElement,trainingLevel,skillLevel,relearn})),status:FC2_SKILLS[name]?.partial?"partial":FC2_SKILLS[name]?.trigger&&FC2_SKILLS[name].trigger!=="pending"?"implemented":"pending"};
 });
 // Retain discrepant historical-list skills only for migrating owned v0.11
 // cards; not granted anew by the FC2 individual-page profile.
 for(const r of old.learnableSkills)if(!names.includes(canonicalSkill(r.name)))rows.push({...r,legacyOnly:true});
 const availableSkills=rows.filter(k=>!k.legacyOnly&&k.status!=="pending").map(k=>k.name);
 return {...old,...initial,learnableSkills:rows,availableSkills,skills:old.skills.map(canonicalSkill).filter(n=>availableSkills.includes(n))};
});
export const FC2_CATALOG={version:"0.12.0",cards:FC2_CARDS.length,distinctKnownSkills:new Set(FC2_CARDS.flatMap(c=>c.learnableSkills.filter(k=>!k.legacyOnly).map(k=>k.name))).size,skillsImplemented:Object.keys(FC2_SKILLS).filter(n=>canonicalSkill(n)===n&&FC2_SKILLS[n].trigger!=="pending").length,skillsPartial:Object.keys(FC2_SKILLS).filter(n=>canonicalSkill(n)===n&&FC2_SKILLS[n].partial).length,cardsWithKnownSkills:FC2_CARDS.length,cardsWithPlayableSkills:FC2_CARDS.filter(c=>c.availableSkills.length).length,scope:"287張早期卡，FC2逐卡修練與技能取得記錄，技能效果以早期資料優先。"};
