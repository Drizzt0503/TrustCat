import {siegeActive} from "./siege-v1.mjs";
import {snapshotEnemy,snapshotReference} from "./snapshot-team-v1.mjs";
import {freshModes,validateModes,dispatchMode} from "./game-modes-v1.mjs";
import {canonicalSkill} from "../data/skill-audit-v1.mjs";
import {FC2_PROFILE as SKILL_EFFECT_PROFILE,FC2_SKILLS as SKILLS_PLAYER} from "../data/fc2-profile-v1.mjs";
import {SKILL_GROWTH_PROFILE} from "./skill-growth-v1.mjs";
import {buildOpponent} from "./opponents-v1.mjs";
import {freshVillage,validateVillage,villageStats,upgradeQuote,craftCost,settleVillage} from "./village-v1.mjs";
import {ULTIMATES} from "../data/ultimates-v1.mjs";
import {CAMPAIGN_VERSION,ELEMENTS,FACTIONS,STARTER_CARDS,STARTER_CHOICES,HISTORICAL_STARTERS,RESERVE_CARDS,CAMPAIGN_RULES,LANES,RARITIES,MERIT_RANKS} from "../data/campaign-v1.mjs";
import {FORMATIONS} from "../data/cards.mjs";
import {SKILL_CLASS} from "../data/historical-progression-v2.mjs";
import {makeScenarioV3,simulateV3} from "./v3.mjs";
import {ensure,numeric,clone} from "./skill-schema-v3.mjs";
import {cardById,emptyElements,sumTraining,meritRank,nextRandom,ownedById,unlocked,createOwned,effectiveStats,trainingQuote,trainingFacilityCap,canAffordOrbs,spendOrbs,coopQuote,capacityQuote,drawCards,transferQuote,skillLevel,unitAffinityDistance,LEVEL_SKILLS,SKILL_BOOK_LIMIT,nativeAvailable,learnNative,migrateLegacySkillBook} from "./progression-v1.mjs";
const legacyGachaRules=new Set(["normalDrawCost","specialDrawCost","normalOdds","ticketOdds","startTickets"]);
const checkInt=(n,min,max,label)=>numeric(n,min,max,label,true);
const freshCampaign=number=>({number,faction:null,day:1,status:"open",lanes:LANES.map(l=>({id:l.id,progress:0,today:0,mine:0,allied:0,enemy:0})),points:0});
function checkedRules(raw={}){
 ensure(raw&&typeof raw==="object"&&!Array.isArray(raw),"規則無效");const r=clone(CAMPAIGN_RULES);
 for(const [k,v] of Object.entries(raw)){
  ensure(Object.hasOwn(r,k),"未知規則 "+k);
  if(k.endsWith("Odds")){ensure(v&&Object.keys(v).length===5,"機率欄位無效");for(const e of RARITIES)numeric(v[e],0,1,k+e);ensure(Math.abs(RARITIES.reduce((a,e)=>a+v[e],0)-1)<1e-8,"機率總和必須為 1");}
  else numeric(v,["maxDays","maxStreak","maxOwned","maxTraining","initialCapacity","maxCapacity","capacityStep","restHpPerRice","gemDrawCost","frontLimit"].includes(k)?1:0,["maxDays","maxStreak"].includes(k)?10:k==="maxOwned"?400:k==="maxTraining"?20:["initialCapacity","maxCapacity"].includes(k)?80:["growthScale","growthFlat","riceScale","convertOrbRice","convertOrbOther","trainingCostScale"].includes(k)?10:100000,k,!["growthScale","growthFlat","riceScale","convertOrbRice","convertOrbOther","trainingCostScale"].includes(k));
  r[k]=clone(v);
 }
 ensure([0,1].includes(r.historicalProgression)&&[0,1].includes(r.trainingFacilityLimit)&&[0,1].includes(r.historicalCampaign)&&r.trainingCostScale>0&&r.trainingCostScale<=1,"原版養成規則無效");
 ensure(r.battleRounds>=1&&r.battleRounds<=100&&[0,1].includes(r.opponentStyles)&&[0,1].includes(r.skillGrowth)&&[0,1].includes(r.historicalGrowth)&&[0,1].includes(r.specialtyLimit)&&[0,1].includes(r.survivorDecision)&&r.convertOrbRice<=1&&r.convertOrbOther<=1,"新規則範圍無效");
 ensure(r.maxOwned>=7&&r.initialCapacity>=50&&r.maxCapacity>=r.initialCapacity&&r.maxTraining===20&&r.allyMin<=r.allyMax&&r.rivalMin<=r.rivalMax&&r.maxStreak<=10,"規則範圍不相容");return r;
}
export function createCampaign({seed=1,rules={},starter="3049"}={}){
 checkInt(seed,0,4294967295,"seed");const r=checkedRules(rules),s={version:CAMPAIGN_VERSION,seed,rngState:seed,drawRngState:(seed^0x9e3779b9)>>>0,frontRngState:(seed^0x85ebca6b)>>>0,enhanceRngState:(seed^0xc2b2ae35)>>>0,rules:r,nextUid:1,owned:[],wallet:{rice:r.startRice,np:r.startNP,gems:r.startGems,orbs:emptyElements(r.startOrbs)},worldDay:1,harvestDay:0,campaign:freshCampaign(1),sortie:null,army:{ids:[],captain:null,formation:"defense"},village:freshVillage(),cooperation:[],ultimateStock:{},ultimateLoadout:[],modes:freshModes(seed),history:[],lastBattle:null,lastSortie:null,stats:{wins:0,losses:0,draws:0}};
 ensure(starter==="tutorial"||STARTER_CHOICES.includes(starter),"開局武將選擇無效");
 if(starter==="tutorial"){s.army.ids=STARTER_CARDS.map(id=>createOwned(s,id,true).uid);RESERVE_CARDS.forEach(id=>createOwned(s,id));}
 else {const head=createOwned(s,starter);const others=HISTORICAL_STARTERS.map(id=>createOwned(s,id));s.army.ids=[head.uid,...others.filter(u=>u.cardId!=="4015").map(u=>u.uid)];}
 s.army.captain=s.army.ids[0];return s;
}
function validateArmy(s,a){
 ensure(a&&Array.isArray(a.ids)&&a.ids.length>=1&&a.ids.length<=5&&a.ids.includes(a.captain)&&Object.hasOwn(FORMATIONS,a.formation),"隊伍無效");
 const units=a.ids.map(id=>ownedById(s,id));ensure(new Set(units.map(u=>cardById(u.cardId).name)).size===units.length,"同名武將不能同時出戰");ensure(units.reduce((n,u)=>n+cardById(u.cardId).cost,0)<=10,"Cost 不得超過 10");return units;
}
export function validateCampaign(s){
 ensure(s&&s.version===CAMPAIGN_VERSION,"存檔版本無效");ensure(s.rules&&typeof s.rules==="object","缺少規則欄位");const oldRules=Object.fromEntries(Object.entries(s.rules).filter(([k])=>!legacyGachaRules.has(k)));if(oldRules.historicalProgression===undefined){if(oldRules.winMerit===4)oldRules.winMerit=1;if(oldRules.drawMerit===2)oldRules.drawMerit=1;}const rules=checkedRules(oldRules);
 ensure(s.wallet&&typeof s.wallet==="object"&&!Array.isArray(s.wallet),"資源格式無效");
 const wallet={...s.wallet};if(wallet.gems===undefined){checkInt(wallet.tickets??0,0,Math.floor(1e9/Math.max(1,rules.legacyTicketGems)),"舊福籤");wallet.gems=(wallet.tickets??0)*rules.legacyTicketGems;}delete wallet.tickets;
 s={...s,wallet,modes:validateModes(s.modes,s.seed,s.worldDay),cooperation:s.cooperation??[],village:s.village??freshVillage(),ultimateStock:s.ultimateStock??{},ultimateLoadout:s.ultimateLoadout??[],enhanceRngState:s.enhanceRngState??((s.seed^0xc2b2ae35)>>>0),rules};checkInt(s.seed,0,4294967295,"seed");for(const k of ["rngState","drawRngState","frontRngState","enhanceRngState"])checkInt(s[k],0,4294967295,k);checkInt(s.nextUid,1,1000000000,"nextUid");checkInt(s.worldDay,1,1000000,"worldDay");checkInt(s.harvestDay,0,s.worldDay,"harvestDay");delete s.freeDrawDay;validateVillage(s.village,s.worldDay);
 ensure(Array.isArray(s.owned)&&s.owned.length>=1&&s.owned.length<=s.rules.maxOwned,"持有武將無效");const ids=new Set();s.owned=s.owned.map(u=>({...u}));
 for(const u of s.owned){ensure(typeof u.uid==="string"&&/^u[1-9][0-9]*$/.test(u.uid)&&Number(u.uid.slice(1))<s.nextUid&&!ids.has(u.uid)&&cardById(u.cardId),"武將資料無效");ids.add(u.uid);checkInt(u.capacity,s.rules.initialCapacity,s.rules.maxCapacity,"容量");for(const e of ELEMENTS)checkInt(u.training?.[e],0,s.rules.maxTraining,"修練");ensure(sumTraining(u)<=u.capacity,"修練超過容量");checkInt(u.hp,0,1000,"兵力");checkInt(u.merit,0,255,"功勳");Object.assign(u,migrateLegacySkillBook(u));for(const [name,lv] of Object.entries(u.learnedExtra??{})){ensure(Object.hasOwn(SKILLS_PLAYER,name)&&(name==="陣太鼓"||SKILLS_PLAYER[name].trigger!=="pending"),"無效傳授技能");checkInt(lv,1,LEVEL_SKILLS.includes(name)?5:1,"技能等級");}
  const legacy=u.legacyNativeSkills??[];ensure(Array.isArray(legacy)&&legacy.every(n=>cardById(u.cardId).learnableSkills.some(k=>k.name===n)&&u.skillBook.includes(n)),"舊原生技能資料無效");
 const available=new Set([...nativeAvailable(u),...Object.keys(u.learnedExtra??{}),...legacy]);
 ensure(Array.isArray(u.skillBook)&&new Set(u.skillBook).size===u.skillBook.length&&u.skillBook.every(n=>available.has(n))&&Object.keys(u.learnedExtra??{}).every(n=>u.skillBook.includes(n)),"技能庫資料無效");
 if(u.legacySkillLimit!==undefined){checkInt(u.legacySkillLimit,SKILL_BOOK_LIMIT+1,Object.keys(SKILLS_PLAYER).length,"舊技能庫");ensure(u.skillBook.length===u.legacySkillLimit,"舊超限技能庫必須保留");}
 else ensure(u.skillBook.length<=SKILL_BOOK_LIMIT,"每將最多習得10個技能");
 for(const [name,lv] of Object.entries(u.skillLevels??{})){ensure(unlocked(u).includes(name)&&LEVEL_SKILLS.includes(name),"無效強化技能");checkInt(lv,1,5,"技能等級");}
 ensure(Array.isArray(u.skills)&&u.skills.length<=3&&new Set(u.skills).size===u.skills.length&&u.skills.every(n=>unlocked(u).includes(n)),"技能未習得");}
 ensure(Array.isArray(s.cooperation)&&new Set(s.cooperation).size===s.cooperation.length,"合作道場資料無效");
 const partners=new Map();for(const key of s.cooperation){ensure(typeof key==="string","合作配對無效");const [a,b,...rest]=key.split(":");ensure(!rest.length&&a<b&&ids.has(a)&&ids.has(b),"合作配對無效");for(const id of [a,b])partners.set(id,(partners.get(id)??0)+1);}ensure([...partners.values()].every(x=>x<=4),"合作最多4人");
 for(const k of ["rice","np","gems"])checkInt(s.wallet?.[k],0,1e9,k);for(const e of ELEMENTS)checkInt(s.wallet?.orbs?.[e],0,1e9,e);validateArmy(s,s.army);
 ensure(s.ultimateStock&&typeof s.ultimateStock==="object"&&!Array.isArray(s.ultimateStock),"奧義庫存格式無效");
 for(const [name,n] of Object.entries(s.ultimateStock)){ensure(Object.hasOwn(ULTIMATES,name),"未知奧義");checkInt(n,0,9999,"奧義庫存");}
 ensure(Array.isArray(s.ultimateLoadout)&&s.ultimateLoadout.length<=3&&new Set(s.ultimateLoadout.map(x=>x.name)).size===s.ultimateLoadout.length,"最多三種奧義");
 for(const a of s.ultimateLoadout)ensure(Object.hasOwn(ULTIMATES,a.name)&&s.army.ids.includes(a.caster)&&s.army.ids.includes(a.linker)&&a.caster!==a.linker,"奧義隊員無效");
 const c=s.campaign;ensure(c&&(c.faction===null||Object.hasOwn(FACTIONS,c.faction))&&["open","won","lost","draw"].includes(c.status),"合戰狀態無效");checkInt(c.number,1,1000000,"合戰編號");checkInt(c.day,1,s.rules.maxDays,"日期");checkInt(c.points,0,1e9,"戰功");ensure(Array.isArray(c.lanes)&&c.lanes.length===LANES.length,"戰線無效");for(let i=0;i<LANES.length;i++){const l=c.lanes[i];ensure(l.id===LANES[i].id,"戰線順序無效");checkInt(l.progress,-s.rules.frontLimit,s.rules.frontLimit,"戰線");for(const k of ["today","mine","allied","enemy"])checkInt(l[k],0,1e9,k);}
 if(s.sortie){const t=s.sortie;ensure(c.faction&&c.status==="open"&&LANES.some(l=>l.id===t.lane),"出征無效");validateArmy(s,t);ensure(JSON.stringify(t.ids)===JSON.stringify(s.army.ids)&&t.captain===s.army.captain&&t.formation===s.army.formation,"出征隊伍已變更");checkInt(t.wins,0,s.rules.maxStreak-1,"連勝");checkInt(t.seed,0,4294967295,"戰鬥 seed");}
 ensure(Array.isArray(s.history)&&s.history.length<=40&&s.history.every(h=>typeof h==="string"&&h.length<=500),"歷史紀錄無效");for(const k of ["wins","losses","draws"])checkInt(s.stats?.[k],0,1e9,k);
 return s;
}
export function sortieRice(s,army=s.army){const us=validateArmy(s,army);return Math.ceil(us.reduce((n,u)=>n+meritRank(u.merit)[3],0)/us.length*s.rules.riceScale);}
function removeOwned(s,uid){s.owned=s.owned.filter(x=>x.uid!==uid);s.cooperation=s.cooperation.filter(p=>!p.split(":").includes(uid));}
function requireIdle(s){ensure(!s.sortie,"出征中不能變更隊伍或養成");}
function stopSortie(s,reason){s.lastSortie={lane:s.sortie.lane,wins:s.sortie.wins,reason};s.sortie=null;}
function laneOf(s,id){const l=s.campaign.lanes.find(l=>l.id===id);ensure(l,"戰線不存在");return l;}
export function campaignScenario(s,defender=null){
 ensure(s.sortie,"尚未出征");const t=s.sortie,l=LANES.find(l=>l.id===t.lane),us=validateArmy(s,t),ids=us.map(u=>u.cardId),captain=ownedById(s,t.captain).cardId;
 const scenario=makeScenarioV3({skillEffectProfile:SKILL_EFFECT_PROFILE,team:ids,captain,formation:t.formation,map:l.map,weather:l.weather,loadouts:Object.fromEntries(us.map(u=>[u.cardId,u.skills.filter(n=>cardById(u.cardId).availableSkills.includes(n))]))});
 if(s.rules.skillGrowth)scenario.skillGrowthProfile=SKILL_GROWTH_PROFILE;
 scenario.rules.maxRounds=s.rules.battleRounds;scenario.roundLimitResolution=s.rules.survivorDecision?"survivorCount":"draw";
 scenario.teams[0].name=FACTIONS[s.campaign.faction]+"・我方";
 for(const u of scenario.teams[0].units){const own=us.find(c=>c.cardId===u.cardId);Object.assign(u,effectiveStats(own,s.rules));u.initialHp=own.hp;u.skills=[...own.skills];u.skillLevels=Object.fromEntries(u.skills.filter(n=>LEVEL_SKILLS.includes(n)).map(n=>[n,skillLevel(own,n)]));}
 scenario.teams[0].ultimates=s.ultimateLoadout.filter(a=>s.ultimateStock[a.name]>0).map(a=>({name:a.name,casterId:"a"+ownedById(s,a.caster).cardId,linkerId:"a"+ownedById(s,a.linker).cardId,linkBonus:villageStats(s).linkBonus+(s.rules.historicalProgression&&s.cooperation.includes([a.caster,a.linker].sort().join(":"))?5:0)}));
 const foe=buildOpponent(s,l);for(const u of foe.units)u.x=scenario.board.width-1-u.x;
 scenario.teams[1]=defender?snapshotEnemy(scenario,defender):foe;return scenario;
}
export const defenseBonus=progress=>progress<=-2?{score:1.4,orbs:1.5}:progress===-1?{score:1.2,orbs:1.2}:{score:1,orbs:1};
function battleOnce(s,trace,defender=null){
 ensure(s.sortie,"尚未出征");const t=s.sortie,cost=sortieRice(s,t),us=validateArmy(s,t);ensure(s.wallet.rice>=cost&&us.every(u=>u.hp>0),"糧食或兵力不足");const scenario=campaignScenario(s,defender),seed=t.seed;
 const result=simulateV3(scenario,{seed,trace});s.wallet.rice-=cost;const r=s.rules,outcome=result.winner===0?"win":result.winner===1?"loss":"draw";
 s.stats[outcome==="win"?"wins":outcome==="loss"?"losses":"draws"]++;
 const title=outcome==="win"?"勝利":outcome==="loss"?"戰敗":"和局",l=laneOf(s,t.lane),defense=r.historicalCampaign&&outcome==="win"?defenseBonus(l.progress):{score:1,orbs:1},score=Math.round((r[outcome+"Score"]+(outcome==="win"?t.wins*r.streakScore:0))*defense.score);l.today+=score;l.mine+=score;s.campaign.points+=score;s.wallet.np+=r[outcome+"NP"];s.wallet.gems+=r[outcome+"Gems"];
 for(const u of us){const m=result.metrics.find(m=>m.side===0&&m.cardId===u.cardId),rank=meritRank(u.merit);u.hp=Math.max(0,Math.min(1000,Math.round(u.hp-Math.max(0,u.hp-m.hp)*rank[4]+Math.max(0,m.hp-u.hp))));u.merit=Math.min(255,u.merit+r[outcome+"Merit"]);const primary=cardById(u.cardId).element;s.wallet.orbs[primary]+=Math.round(r[outcome+"Orbs"]*rank[2]*defense.orbs);
 if(r.historicalProgression){for(const [name,n] of Object.entries(m.skillCounts))if(scenario.skillDefinitions[name]?.trigger==="turn")s.wallet.orbs[SKILL_CLASS[name]?.element??primary]+=Math.round(r.skillOrbBonus*n*defense.orbs);}
 else s.wallet.orbs[primary]+=r.skillOrbBonus*(r.skillGrowth?Object.entries(m.skillCounts).reduce((n,[k,v])=>n+(scenario.skillDefinitions[k]?.trigger==="turn"?v:0),0):m.skillActivations);}
 for(const a of result.ultimateUses??[]){if(a.side!==0)continue;const d=ULTIMATES[a.name],caster=us.find(u=>"a"+u.cardId===a.casterId),linker=us.find(u=>"a"+u.cardId===a.linkerId);s.ultimateStock[a.name]--;if(outcome==="win"){s.wallet.orbs[d.element]+=Math.round(d.reward*meritRank(caster.merit)[2]*defense.orbs);s.wallet.orbs[cardById(linker.cardId).element]+=Math.round(10*defense.orbs);}}
 if(outcome==="win")t.wins++;
 s.lastBattle={title,seed,lane:t.lane,rounds:result.rounds,winner:result.winner,score,cost,gems:r[outcome+"Gems"],enemy:scenario.teams[1].name,sequence:s.stats.wins+s.stats.losses+s.stats.draws,...(defender?{opponentSnapshot:snapshotReference(defender)}:{})};
 if(outcome!=="win"||t.wins>=r.maxStreak||us.some(u=>u.hp===0)||s.wallet.rice<sortieRice(s,t))stopSortie(s,outcome!=="win"?title:t.wins>=r.maxStreak?"連勝上限":"兵力／糧食不足");
 else t.seed=Math.floor(nextRandom(s)*4294967296);
 return {scenario,result,summary:s.lastBattle};
}
export function campaignStep(raw,action,{trace=true,formal=null}={}){
 raw=validateCampaign(raw);ensure(action&&typeof action.type==="string"&&typeof trace==="boolean","行動無效");ensure(!siegeActive(raw)||action.type.startsWith("siege"),"攻城戰進行中，請先完成本陣或退出");const s=clone(raw),r=s.rules,c=s.campaign;let event="",battle=null,drawn=null;
 const formalBattles=[],remember=b=>{if(b?.summary.opponentSnapshot)formalBattles.push(b);};
 const warBattle=()=>battleOnce(s,trace,formal?.war?.[s.sortie?.wins]??null);
 switch(action.type){
 case "join":ensure(c.status==="open"&&!c.faction&&Object.hasOwn(FACTIONS,action.faction),"本合戰已選邊或已結束");c.faction=action.faction;event="加入"+FACTIONS[c.faction];break;
 case "setArmy":requireIdle(s);{const a={ids:action.ids,captain:action.captain,formation:action.formation};validateArmy(s,a);s.army=clone(a);s.ultimateLoadout=s.ultimateLoadout.filter(x=>a.ids.includes(x.caster)&&a.ids.includes(x.linker));event="已更新出戰隊伍";}break;
 case "harvest":requireIdle(s);ensure(s.harvestDay!==s.worldDay,"今天已收成");{const v=villageStats(s),rice=Math.min(v.riceHarvest,Math.max(0,v.riceCap-s.wallet.rice));s.harvestDay=s.worldDay;s.wallet.rice+=rice;s.wallet.np+=r.harvestNP;s.wallet.gems+=r.harvestGems;for(const e of ELEMENTS)s.wallet.orbs[e]+=Math.min(r.harvestOrbs,Math.max(0,v.orbCap-s.wallet.orbs[e]));event="收成：糧 "+rice+"、NP "+r.harvestNP+"、寶石 "+r.harvestGems+"、五輪玉（依寶物庫空間）";}break;
 case "upgradeVillage":requireIdle(s);{const q=upgradeQuote(s,action.id);ensure(s.wallet.np>=q.np&&s.wallet.orbs[q.element]>=q.orbs,"建設資源不足");s.wallet.np-=q.np;s.wallet.orbs[q.element]-=q.orbs;s.village.building={id:action.id,readyDay:q.readyDay};event="開始建設，下一日完工";}break;
 case "craftUltimate":requireIdle(s);{const d=ULTIMATES[action.name],n=action.count??1;ensure(Object.hasOwn(ULTIMATES,action.name)&&d,"未知奧義");checkInt(n,1,20,"製作數");ensure(s.village.levels.ultimateLab>=d.level,"先升級奧義開發所");const price=craftCost(s,d);ensure(s.wallet.orbs[d.element]>=price*n,"五輪玉不足");ensure((s.ultimateStock[action.name]??0)+n<=9999,"奧義庫存上限");s.wallet.orbs[d.element]-=price*n;s.ultimateStock[action.name]=(s.ultimateStock[action.name]??0)+n;event="開發 "+action.name+" ×"+n;}break;
 case "equipUltimate":requireIdle(s);{const a={name:action.name,caster:action.caster,linker:action.linker};ensure(Object.hasOwn(ULTIMATES,a.name)&&s.army.ids.includes(a.caster)&&s.army.ids.includes(a.linker)&&a.caster!==a.linker&&s.ultimateStock[a.name]>0,"奧義配置無效");const list=s.ultimateLoadout.filter(x=>x.name!==a.name);ensure(list.length<3,"最多三種奧義");s.ultimateLoadout=[...list,a];event="已配置 "+a.name;}break;
 case "unequipUltimate":requireIdle(s);s.ultimateLoadout=s.ultimateLoadout.filter(x=>x.name!==action.name);event="卸下 "+action.name;break;
 case "draw":requireIdle(s);drawn=drawCards(s,action.pool??"gem",action.count??1,action.element??null);event="招募："+drawn.map(u=>cardById(u.cardId).name+"("+cardById(u.cardId).rarity+")").join("、");break;
 case "train":requireIdle(s);{const u=ownedById(s,action.uid),e=action.element,n=action.levels??1;ensure(ELEMENTS.includes(e),"五輪無效");checkInt(n,1,20,"修練次數");ensure(u.training[e]+n<=r.maxTraining&&sumTraining(u)+n<=u.capacity,"已達修練上限");const specialty=cardById(u.cardId).element;ensure(!r.specialtyLimit||e===specialty||u.training[e]+n<=u.training[specialty],"其他五輪不能超過武將擅長屬性");const q=trainingQuote(s,u,e,n);ensure(u.training[e]+n<=trainingFacilityCap(s,e),"修練場等級不足，先升級設施");ensure(canAffordOrbs(s,q.orbs),"五輪玉不足");spendOrbs(s,q.orbs);s.wallet.np+=q.np;u.training[e]+=n;u.merit=Math.min(255,u.merit+n*r.trainingMerit);const {learned:newly,blocked}=learnNative(u);u.skills.push(...newly.slice(0,3-u.skills.length));event=cardById(u.cardId).name+" "+e+" Lv."+u.training[e]+(newly.length?"・習得 "+newly.join("、"):"")+(blocked.length?"・技能庫滿，尚未習得 "+blocked.join("、"):"");}break;
 case "equip":requireIdle(s);{const u=ownedById(s,action.uid);ensure(Array.isArray(action.skills)&&action.skills.length<=3&&new Set(action.skills).size===action.skills.length&&action.skills.every(n=>unlocked(u).includes(n)),"最多三個已習得技能");u.skills=[...action.skills];event="已更新出戰技能（技能庫不變）";}break;
 case "expandCapacity":requireIdle(s);{const u=ownedById(s,action.uid),d=ownedById(s,action.duplicateUid);ensure(u!==d&&u.cardId===d.cardId&&!s.army.ids.includes(d.uid)&&sumTraining(d)===0&&d.merit===0&&d.capacity===r.initialCapacity,"材料須為同卡、未養成且未上陣");ensure(u.capacity<r.maxCapacity&&s.wallet.np>=r.capacityNP,"容量已滿或 NP 不足");s.wallet.np-=r.capacityNP;u.capacity=Math.min(r.maxCapacity,u.capacity+r.capacityStep);removeOwned(s,d.uid);event="修練容量擴充至 "+u.capacity;}break;
 case "dismiss":requireIdle(s);{const u=ownedById(s,action.uid);ensure(!s.army.ids.includes(u.uid),"先撤下武將才能解僱");removeOwned(s,u.uid);s.wallet.np+=r.dismissNP;event="解僱 "+cardById(u.cardId).name+"，NP +"+r.dismissNP;}break;
 case "convert":requireIdle(s);{const from=action.from,to=action.to,amount=action.amount??100;ensure(ELEMENTS.includes(from)&&(to==="rice"||ELEMENTS.includes(to))&&from!==to,"轉換資源無效");checkInt(amount,1,100000,"轉換數量");ensure(s.wallet.orbs[from]>=amount,"五輪玉不足");const gain=Math.floor(amount*(to==="rice"?r.convertOrbRice:r.convertOrbOther));ensure(gain>0,"轉換數量太少");s.wallet.orbs[from]-=amount;if(to==="rice")s.wallet.rice+=gain;else s.wallet.orbs[to]+=gain;event=from+"玉 -"+amount+"，"+to+" +"+gain;}break;
 case "trainSkill":requireIdle(s);{const u=ownedById(s,action.uid),d=ownedById(s,action.donorUid),name=canonicalSkill(action.skill),mode=action.mode??"transfer";ensure(!s.army.ids.includes(d.uid),"師範不能是上陣武將");const quote=transferQuote(u,d,name,mode,s);ensure(s.wallet.np>=r.transferNP,"NP 不足");s.wallet.np-=r.transferNP;removeOwned(s,d.uid);const success=nextRandom(s,"enhanceRngState")<quote.chance;if(!success&&r.historicalProgression)s.wallet.np+=Math.min(15,r.transferNP);if(success){if(mode==="transfer"){u.skillBook.push(name);u.learnedExtra={...u.learnedExtra,[name]:quote.level};}else u.skillLevels={...u.skillLevels,[name]:quote.level};}event=(mode==="transfer"?"傳授":"強化")+" "+name+(success?" 成功 Lv."+quote.level:" 失敗")+"（"+(quote.chance*100).toFixed(1)+"%）";}break;
 case "refineCapacity":requireIdle(s);{const u=ownedById(s,action.uid),d=ownedById(s,action.donorUid);ensure(u!==d&&!s.army.ids.includes(d.uid)&&u.capacity<r.maxCapacity,"器量材料或上限不符");ensure(s.wallet.np>=r.capacityMaterialNP,"NP 不足");const q=capacityQuote(s,u,d);s.wallet.np-=r.capacityMaterialNP;removeOwned(s,d.uid);const success=nextRandom(s,"enhanceRngState")<q.chance;if(success){const gain=q.legacy?q.max:q.min+Math.floor(nextRandom(s,"enhanceRngState")*(q.max-q.min+1));u.capacity=Math.min(r.maxCapacity,u.capacity+gain);}else if(r.historicalProgression)s.wallet.np+=Math.min(15,r.capacityMaterialNP);event="器量磨練"+(success?"成功，容量 "+u.capacity:"失敗")+ "（"+(100*q.chance).toFixed(1)+"%）";}break;
 case "cooperate":requireIdle(s);{const a=ownedById(s,action.uid),b=ownedById(s,action.partnerUid),q=coopQuote(s,a,b);ensure(canAffordOrbs(s,q.orbs),"五輪玉不足");spendOrbs(s,q.orbs);s.cooperation.push(q.key);for(const u of [a,b])u.merit=Math.min(255,u.merit+1);event="合作強化完成：相性距離 "+(q.before??"未知")+" → "+(q.after??"未知");}break;
 case "rest":requireIdle(s);{const us=action.uid?[ownedById(s,action.uid)]:validateArmy(s,s.army);const cost=Math.ceil(us.reduce((n,u)=>n+1000-u.hp,0)/r.restHpPerRice*villageStats(s).restFactor);ensure(s.wallet.rice>=cost,"糧食不足");s.wallet.rice-=cost;us.forEach(u=>u.hp=1000);event="修整完成，消耗糧 "+cost;}break;
 case "startSortie":requireIdle(s);ensure(c.status==="open"&&c.faction,"先選擇參戰陣營");laneOf(s,action.lane);ensure(s.army.ids.length>=2&&validateArmy(s,s.army).every(u=>u.hp>0)&&s.wallet.rice>=sortieRice(s),"兵力或糧食不足");s.sortie={...clone(s.army),lane:action.lane,wins:0,seed:Math.floor(nextRandom(s)*4294967296)};event="出征，準備交鋒";break;
 case "battle":battle=warBattle();remember(battle);event=battle.summary.title+"・戰功 +"+battle.summary.score;break;
 case "chain":{ensure(s.sortie,"尚未出征");let n=0;while(s.sortie&&n<r.maxStreak){battle=warBattle();remember(battle);n++;}event="連續出征 "+n+" 場，"+s.lastSortie?.reason;}break;
 case "retreat":ensure(s.sortie,"尚未出征");s.wallet.rice=Math.max(0,s.wallet.rice-r.retreatRice);stopSortie(s,"撤退");event="撤退回營";break;
 case "settleDay":requireIdle(s);ensure(c.status==="open"&&c.faction,"無進行中的合戰");{let played=false;for(const l of c.lanes){played||=l.today>0;const a=r.allyMin+Math.floor(nextRandom(s,"frontRngState")*(r.allyMax-r.allyMin+1))+l.today,b=r.rivalMin+Math.floor(nextRandom(s,"frontRngState")*(r.rivalMax-r.rivalMin+1));l.allied+=a;l.enemy+=b;l.progress=Math.max(-r.frontLimit,Math.min(r.frontLimit,l.progress+Math.sign(a-b)));l.today=0;}
 const total=c.lanes.reduce((n,l)=>n+l.progress,0),advance=c.lanes.filter(l=>l.progress===r.frontLimit).length,fall=c.lanes.filter(l=>l.progress===-r.frontLimit).length;
 if(played)s.wallet.np+=r.dayRewardNP;if(r.historicalCampaign&&(advance||fall)&&advance!==fall)c.status=advance>fall?"won":"lost";else if(!r.historicalCampaign&&advance>=2)c.status="won";else if(!r.historicalCampaign&&fall>=2)c.status="lost";else if(c.day>=r.maxDays)c.status=total>0?"won":total<0?"lost":"draw";else c.day++;
 s.worldDay++;const complete=settleVillage(s);s.owned.forEach(u=>u.hp=Math.min(1000,u.hp+villageStats(s).recovery));if(c.status!=="open"&&c.points>0){s.wallet.np+=r[c.status==="won"?"endWinNP":c.status==="lost"?"endLossNP":"endDrawNP"];if(c.status==="won")s.wallet.gems+=r.endWinGems;}event=c.status==="open"?"新的一日：第 "+c.day+" 日":"合戰結束："+({won:"勝利",lost:"戰敗",draw:"和局"}[c.status]);if(complete)event+="・"+complete;}break;
 case "advanceWorldDay":requireIdle(s);ensure(!c.faction||c.status!=="open","進行中的合戰請使用結算今日");{s.worldDay++;const complete=settleVillage(s);s.owned.forEach(u=>u.hp=Math.min(1000,u.hp+villageStats(s).recovery));event="新的一日：第 "+s.worldDay+" 日"+(complete?"・"+complete:"");}break;
 case "newCampaign":requireIdle(s);ensure(c.status!=="open","合戰尚未結束");s.campaign=freshCampaign(c.number+1);event="新一輪川中島之戰";break;
 default:{const z=dispatchMode(s,action,{trace,formal});event=z.event;battle=z.battle??null;remember(battle);}
 }
 s.history=[event.slice(0,500),...s.history].slice(0,40);validateCampaign(s);return {state:s,event,...(battle?{battle}:{}),...(drawn?{drawn:clone(drawn)}:{}),...(formalBattles.length?{formalBattles}:{})};
}
