import {FC2_CARDS,FC2_SKILLS} from "../data/fc2-profile-v1.mjs";
import {FC2_CURVES,FC2_CARD_SOURCES} from "../data/fc2-card-data-v1.mjs";
import {FC2_GROWTH_PROVENANCE} from "../data/fc2-growth-provenance-v1.mjs";
import {FC2_FORMATIONS} from "../data/fc2-battle-v1.mjs";
import {SKILL_TRANSFER_RESTRICTIONS,canonicalSkill} from "../data/skill-audit-v1.mjs";
import {ELEMENTS,ATTRIBUTE,CAMPAIGN_RULES} from "../data/campaign-v1.mjs";
import {FORMATIONS} from "../data/cards.mjs";
import {SKILL_CLASS} from "../data/historical-progression-v2.mjs";
import {ensure,numeric,clone} from "./skill-schema-v3.mjs";
import {cardById,emptyElements,sumTraining,nativeAvailable,unlocked,skillLevel,trainingRequirements,trainingQuote,trainingFacilityCap,effectiveStats,drawProbability,transferQuote,LEVEL_SKILLS,SKILL_BOOK_LIMIT} from "./progression-v1.mjs";
export const PLANNER_VERSION=1;
export const PROVENANCE_LABELS={J:"日文逐卡頁觀測",Z:"中文逐卡頁觀測",E:"成長模型補缺・推估",C:"抄錄異常修正・推估"};
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
const maxSkillLevel=name=>LEVEL_SKILLS.includes(name)?5:1;
const playable=name=>Object.hasOwn(FC2_SKILLS,name)&&canonicalSkill(name)===name&&FC2_SKILLS[name].trigger!=="pending";
const listSkills=Object.keys(FC2_SKILLS).filter(playable);
const mentors=new Map(listSkills.map(n=>[n,FC2_CARDS.flatMap(c=>c.availableSkills.includes(n)?[{cardId:c.id,name:c.name,rarity:c.rarity,element:c.element,training:c.learnableSkills.find(k=>k.name===n).training}]:[])]));
const matchingCard=(c,query)=>[c.id,c.name,c.taiwanName,c.japanName].some(v=>String(v??"").toLowerCase().includes(query));
const restrictionFor=name=>SKILL_TRANSFER_RESTRICTIONS[name]??{};
export function transferableTo(cardId,name){
 const c=cardById(cardId),r=restrictionFor(name);
 return !!c&&playable(name)&&!r.noTransfer&&(!r.types||r.types.includes(c.type))&&(!r.element||r.element===c.element);
}
export function cardGrowth(cardId){
 ensure(cardById(cardId),"未知卡號");
 return Object.fromEntries(ELEMENTS.map(e=>{
  const stat=ATTRIBUTE[e],values=FC2_CURVES[cardId][stat],marks=FC2_GROWTH_PROVENANCE[cardId][stat];
  return [e,{stat,initial:values[0],max:values[20],levels:values.map((value,level)=>({level,value,evidence:marks[level]})),source:FC2_CARD_SOURCES[cardId]}];
 }));
}
export function catalogCards(state=null,filters={}){
 const owned=new Map();
 for(const u of state?.owned??[])owned.set(u.cardId,(owned.get(u.cardId)??0)+1);
 const query=String(filters.query??"").trim().toLowerCase();
 return FC2_CARDS.filter(c=>matchingCard(c,query)&&(!filters.rarity||filters.rarity===c.rarity)&&(!filters.element||filters.element===c.element)&&(!filters.type||filters.type===c.type)&&(!filters.collection||filters.collection==="owned"&&owned.has(c.id)||filters.collection==="missing"&&!owned.has(c.id))).map(c=>({
  id:c.id,name:c.name,taiwanName:c.taiwanName,japanName:c.japanName,rarity:c.rarity,element:c.element,type:c.type,job:c.job,cost:c.cost,
  ownedCount:state?owned.get(c.id)??0:null,maxStats:Object.fromEntries(ELEMENTS.map(e=>[e,FC2_CURVES[c.id][ATTRIBUTE[e]][20]])),maxEvidence:Object.fromEntries(ELEMENTS.map(e=>[e,FC2_GROWTH_PROVENANCE[c.id][ATTRIBUTE[e]][20]]))
 }));
}
export function catalogCard(cardId,state=null){
 const c=cardById(cardId);ensure(c,"未知卡號");
 const nativeSkills=c.learnableSkills.map(k=>({...clone(k),description:FC2_SKILLS[k.name]?.desc??"效果資料未確認",transferable:transferableTo(c.id,k.name),maxLevel:maxSkillLevel(k.name),source:k.source??"unknown",captainOnly:!!FC2_SKILLS[k.name]?.condition?.captain}));
 const transfers=listSkills.filter(name=>transferableTo(c.id,name)).map(name=>({name,maxLevel:maxSkillLevel(name),description:FC2_SKILLS[name].desc,partial:!!FC2_SKILLS[name].partial,captainOnly:!!FC2_SKILLS[name].condition?.captain,restriction:clone(restrictionFor(name)),mentors:clone(mentors.get(name))}));
 return {card:clone(c),growth:cardGrowth(c.id),nativeSkills,transfers,owned:state?.owned.filter(u=>u.cardId===c.id).map(u=>({uid:u.uid,training:clone(u.training),capacity:u.capacity,skills:unlocked(u).map(name=>({name,level:skillLevel(u,name)})),active:[...u.skills]}))??[],drawProbability:state?drawProbability(state,c.id):null};
}
export function blankPlan(){return {version:PLANNER_VERSION,name:"我的目標隊伍",formation:"defense",captain:null,members:[]};}
export function validatePlan(raw,rules=CAMPAIGN_RULES){
 ensure(object(raw)&&raw.version===PLANNER_VERSION,"規劃版本無效");
 ensure(typeof raw.name==="string"&&raw.name.length<=80,"規劃名稱最多 80 字");
 ensure(Object.hasOwn(FORMATIONS,raw.formation),"陣型無效");
 ensure(Array.isArray(raw.members)&&raw.members.length<=5,"最多五名武將");
 const members=raw.members.map(m=>{
  ensure(object(m)&&typeof m.cardId==="string"&&cardById(m.cardId),"未知卡號");
  const c=cardById(m.cardId);
  ensure(m.ownedUid===null||typeof m.ownedUid==="string"&&/^u[1-9][0-9]*$/.test(m.ownedUid),"持有卡識別碼無效");
  ensure(object(m.training),"五輪目標無效");
  const training=Object.fromEntries(ELEMENTS.map(e=>{numeric(m.training[e],0,rules.maxTraining,"修練目標",true);return [e,m.training[e]];}));
  ensure(sumTraining({training})<=rules.maxCapacity,"目標修練總量不可超過最大器量 "+rules.maxCapacity);
  ensure(!rules.specialtyLimit||ELEMENTS.every(e=>training[e]<=training[c.element]),"其他五輪不得超過擅長屬性");
  ensure(Array.isArray(m.skillGoals)&&m.skillGoals.length<=SKILL_BOOK_LIMIT,"最多10個目標技能");
  const skillGoals=m.skillGoals.map(g=>{ensure(object(g)&&playable(g.name),"未知或未實作技能");numeric(g.level,1,maxSkillLevel(g.name),"技能目標等級",true);return {name:g.name,level:g.level};});
  const names=new Set(skillGoals.map(g=>g.name));ensure(names.size===skillGoals.length,"技能目標不能重複");
  ensure(Array.isArray(m.active)&&m.active.length<=3&&new Set(m.active).size===m.active.length&&m.active.every(n=>names.has(n)),"Active 最多3個且必須為目標技能");
  return {cardId:m.cardId,ownedUid:m.ownedUid,training,skillGoals,active:[...m.active]};
 });
 const cards=members.map(m=>cardById(m.cardId));
 ensure(new Set(cards.map(c=>c.name)).size===cards.length,"同名武將不能同時出戰");
 ensure(cards.reduce((n,c)=>n+c.cost,0)<=10,"Cost 不得超過 10");
 ensure(members.length?members.some(m=>m.cardId===raw.captain):raw.captain===null,"主將不在隊伍中");
 return {version:PLANNER_VERSION,name:raw.name,formation:raw.formation,captain:raw.captain,members};
}
export function memberFromCard(state,cardId,ownedUid=null){
 const c=cardById(cardId);ensure(c,"未知卡號");
 const u=ownedUid===null?null:state.owned.find(x=>x.uid===ownedUid&&x.cardId===cardId);
 ensure(ownedUid===null||u,"指定持有卡不存在");
 const training=u?clone(u.training):emptyElements(),skillGoals=(u?unlocked(u):nativeAvailable({cardId,training})).slice(0,SKILL_BOOK_LIMIT).map(name=>({name,level:u?skillLevel(u,name):1}));
 const goals=new Set(skillGoals.map(g=>g.name));
 return {cardId,ownedUid,training,skillGoals,active:u?[...u.skills.filter(n=>goals.has(n))]:[]};
}
const addOrbs=(a,b)=>{for(const e of ELEMENTS)a[e]+=b[e];};
const missingOrbs=(wallet,cost)=>Object.fromEntries(ELEMENTS.map(e=>[e,Math.max(0,cost[e]-wallet[e])]));
function nativeMaxAt(cardId,training,name){const u={cardId,training,skillBook:[name]};return skillLevel(u,name);}
function projectedTraining(state,m,u,c){
 const start=u?.training??emptyElements(),target=Object.fromEntries(ELEMENTS.map(e=>[e,Math.max(start[e],m.training[e])]));
 // A prior save may already exceed this goal. No downgrade is possible.
 if(state.rules.specialtyLimit)target[c.element]=Math.max(...Object.values(target));
 return {start,target};
}
export function evaluatePlan(state,raw){
 const plan=validatePlan(raw,state.rules),totalOrbs=emptyElements(),totalOriginal=emptyElements(),excluded=new Set(plan.members.map(m=>m.ownedUid).filter(Boolean));
 let totalNP=0,totalTraining=0,missingCopies=0,capacityRequired=0;
 const members=plan.members.map(m=>{
  const c=cardById(m.cardId),held=state.owned.filter(u=>u.cardId===m.cardId),u=held.find(x=>x.uid===m.ownedUid),warnings=[];
  if(!u){missingCopies+=held.length===0?1:0;warnings.push(held.length?"從零規劃，尚未指定已持有的卡":"尚未持有此卡，先收集卡片");if(m.ownedUid)warnings.push("先前指定的卡片已不存在，改以從零試算");}
  const {start,target}=projectedTraining(state,m,u,c);
  if(ELEMENTS.some(e=>target[e]!==m.training[e]))warnings.push("現有修練不可降級；以現況與目標逐項較高值計算");
  const orbs=emptyElements(),originalOrbs=emptyElements(),facilities=[],remainingLevels=emptyElements();
  let np=0,seconds=0;
  for(const e of ELEMENTS){
   const n=target[e]-start[e];remainingLevels[e]=n;
   if(n>0){const q=trainingQuote(state,{training:start},e,n);addOrbs(orbs,q.orbs);addOrbs(originalOrbs,q.originalOrbs);np+=q.np;if(q.seconds!==null)seconds+=q.seconds;}
   if(target[e]>trainingFacilityCap(state,e)&&target[e]>start[e])facilities.push({element:e,currentCap:trainingFacilityCap(state,e),target:target[e],requiredFacilityLevel:Math.max(1,Math.ceil((target[e]-2)/2))});
  }
  if(facilities.length)warnings.push("部分目標需先升級修練場");
  const used=sumTraining({training:target}),capacity=u?.capacity??state.rules.initialCapacity,needed=Math.max(0,used-capacity);
  if(used>state.rules.maxCapacity)warnings.push("目前養成與目標合併後超過最大器量，需修改目標");
  else if(needed)warnings.push("需再磨練器量 +"+needed+"；師範、成功機率與實際花費不列入五輪玉試算");
  const existing=new Set(u?unlocked(u):[]),native=nativeAvailable({cardId:m.cardId,training:target}),union=new Set([...existing,...native,...m.skillGoals.map(g=>g.name)]),skillBookOver=union.size>SKILL_BOOK_LIMIT;
  if(skillBookOver)warnings.push("技能庫預計需 "+union.size+"/10；固有技能可能因容量不足未能習得，請安排先後或改規劃（永久技能不能刪除）");
  const goals=m.skillGoals.map(g=>{
   const row=c.learnableSkills.find(x=>x.name===g.name&&!x.legacyOnly),current=u?skillLevel(u,g.name):0,nativeReached=native.includes(g.name),nativeLevel=nativeReached?nativeMaxAt(c.id,target,g.name):0;
   const needTransfer=!current&&!nativeReached,allowed=transferableTo(c.id,g.name),sources=mentors.get(g.name)??[];
   const missingNative=row&&!nativeReached?trainingRequirements(row).filter(([e,l])=>target[e]<l):[];
   const materialPool=state.owned.filter(d=>d.uid!==u?.uid&&!state.army.ids.includes(d.uid)&&!excluded.has(d.uid)&&unlocked(d).includes(g.name));
   const mentorHeld=materialPool.map(d=>({uid:d.uid,cardId:d.cardId,name:cardById(d.cardId).name,level:skillLevel(d,g.name)}));
   const strengtheningSources=materialPool.filter(d=>!state.rules.historicalProgression||!SKILL_CLASS[g.name]||SKILL_CLASS[g.name].element===cardById(d.cardId).element).map(d=>d.uid);
   let transferExample=null;
   if(needTransfer&&allowed&&materialPool.length&&u&&existing.size<SKILL_BOOK_LIMIT){
    try{const d=materialPool[0];transferExample={uid:d.uid,...transferQuote(u,d,g.name,"transfer",state)};}catch{}
   }
   let status=current>=g.level?"已達標":Math.max(current,nativeLevel)>=g.level?"預計原生達成":needTransfer?"需要傳授":"需要強化";
   if(needTransfer&&(!allowed||!sources.length&&!materialPool.length))status=row?"需達成原生門檻":"缺可用傳授途徑";
   if(skillBookOver&&!current)status+="・技能庫可能不足";
   return {name:g.name,desired:g.level,currentLevel:current,nativeLevel,active:m.active.includes(g.name),status,missingNative,transferable:allowed,mentorCandidates:sources.length,heldMentors:mentorHeld,strengtheningMentors:strengtheningSources,transferExample,captainWarning:!!FC2_SKILLS[g.name].condition?.captain&&m.active.includes(g.name)&&m.cardId!==plan.captain};
  });
  if(goals.some(g=>g.captainWarning))warnings.push("部分 Active 技能限定主將，但此武將不是主將");
  if(goals.some(g=>g.status.startsWith("缺可用")||g.status.startsWith("需達成原生")))warnings.push("部分技能目標需要調整修練門檻或選擇其他技能");
  addOrbs(totalOrbs,orbs);addOrbs(totalOriginal,originalOrbs);totalNP+=np;totalTraining+=Object.values(remainingLevels).reduce((a,b)=>a+b,0);capacityRequired+=needed;
  return {cardId:m.cardId,name:c.name,cost:c.cost,ownedCount:held.length,ownedUid:u?.uid??null,plannedTraining:clone(m.training),currentTraining:clone(start),effectiveTarget:target,remainingLevels,stats:effectiveStats({cardId:c.id,training:target},state.rules),growthProfile:state.rules.historicalGrowth?"fc2-archive-v1":"legacy-estimated",growthEvidence:Object.fromEntries(ELEMENTS.map(e=>[e,state.rules.historicalGrowth?FC2_GROWTH_PROVENANCE[c.id][ATTRIBUTE[e]][target[e]]:"E"])),orbs,originalOrbs,shortfall:missingOrbs(state.wallet.orbs,orbs),trainingNP:np,originalSeconds:state.rules.historicalProgression?seconds:null,facilities,capacity:{current:capacity,required:used,additional:needed,max:state.rules.maxCapacity},book:{existing:[...existing],nativeAtTarget:native,projected:[...union],limit:SKILL_BOOK_LIMIT,overLimit:skillBookOver},skills:goals,warnings};
 });
 return {plan,formation:FC2_FORMATIONS[plan.formation]?.name??FORMATIONS[plan.formation].name,cost:members.reduce((n,m)=>n+m.cost,0),members,summary:{count:members.length,missingCopies,trainingLevels:totalTraining,capacityRequired,orbs:totalOrbs,originalOrbs:totalOriginal,shortfall:missingOrbs(state.wallet.orbs,totalOrbs),trainingNP:totalNP},note:"僅養成目標及修練試算；不變更持有卡、隊伍、資源或伺服器存檔。不含建設、抽卡、師範、傳授／強化與器量磨練的機率性成本。"};
}
export const PLANNER_CATALOG={version:PLANNER_VERSION,cardCount:FC2_CARDS.length,provenanceLabels:PROVENANCE_LABELS,limits:{members:5,cost:10,active:3,skillBook:SKILL_BOOK_LIMIT},formations:Object.entries(FORMATIONS).map(([id,f])=>({id,name:FC2_FORMATIONS[id]?.name??f.name})),cards:catalogCards()};
