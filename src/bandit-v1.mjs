// Isolated single-player territory PvE. Only this mode's progression changes;
// the common battle adapter handles economy, merit, HP and RNG.
import {DAIMYO,INTIMACY,BANDIT_RULES,BANDIT_TIERS,PROMOTION_TIERS,BANDIT_SOURCES} from "../data/bandit-v1.mjs";
import {ELEMENTS} from "../data/campaign-v1.mjs";
import {ensure,numeric} from "./skill-schema-v3.mjs";
import {modeBattle,modeScenario,modeRice} from "./mode-battle-v1.mjs";
export const BANDIT_CATALOG={version:1,daimyo:DAIMYO,intimacy:INTIMACY,rules:BANDIT_RULES,tiers:BANDIT_TIERS,promotions:PROMOTION_TIERS,sources:BANDIT_SOURCES};
const daimyos=new Map(DAIMYO.map(d=>[d.id,d]));
const maps=["plain","river","mountain"];
const count=(n,label)=>numeric(n,0,1e9,label,true);
const freshTerritory=()=>({intimacy:0,progress:0,wins:0,losses:0,draws:0,enemyWins:0,encounters:0});
const isRecord=x=>x&&typeof x==="object"&&!Array.isArray(x);
export function freshBandit(){
 return {version:1,location:"oda",territories:Object.fromEntries(DAIMYO.map(d=>[d.id,freshTerritory()])),facilities:{},last:null};
}
export function validateBandit(b){
 ensure(isRecord(b)&&b.version===1&&daimyos.has(b.location)&&isRecord(b.territories)&&Object.keys(b.territories).length===DAIMYO.length,"討伐存檔格式無效");
 for(const d of DAIMYO){
  const t=b.territories[d.id];ensure(isRecord(t),"缺少大名領地");
  numeric(t.intimacy,0,INTIMACY.length-1,"大名親密度",true);
  numeric(t.progress,0,INTIMACY[t.intimacy].required??0,"討伐進度",true);
  for(const k of ["wins","losses","draws","enemyWins","encounters"])count(t[k],"討伐 "+k);
  ensure(t.enemyWins===t.intimacy&&t.encounters===t.wins+t.losses+t.draws+t.enemyWins,"討伐計數不一致");
  // A promotion can never progress beyond the corresponding number of wins.
  const minWins=INTIMACY.slice(0,t.intimacy).reduce((n,x)=>n+x.required,0)+t.progress;
  ensure(t.wins>=minWins,"親密度與討伐勝數不一致");
 }
 ensure(isRecord(b.facilities)&&Object.keys(b.facilities).length<=DAIMYO.length,"大名設施資料無效");
 for(const [id,f] of Object.entries(b.facilities)){
  ensure(daimyos.has(id)&&b.territories[id].intimacy===6&&isRecord(f),"大名設施許可無效");
  numeric(f.startedDay,1,1e6,"設施開始日",true);numeric(f.readyDay,f.startedDay+2,f.startedDay+BANDIT_RULES.facilityDays,"設施完工時間");
 }
 if(b.last!==null){
  ensure(isRecord(b.last)&&daimyos.has(b.last.daimyo)&&["bandit","enemy"].includes(b.last.kind)&&["win","draw","loss"].includes(b.last.outcome),"討伐戰報無效");
  numeric(b.last.star,1,7,"戰報星數",true);numeric(b.last.cost,0,100000,"戰報糧食",true);numeric(b.last.seed,0,4294967295,"戰報種子",true);
  ensure(typeof b.last.title==="string"&&b.last.title.length<=100&&typeof b.last.enemy==="string"&&b.last.enemy.length<=100,"討伐戰報文字無效");
  numeric(b.last.rounds,1,100,"戰報回合",true);
  ensure(isRecord(b.last.rewards)&&isRecord(b.last.rewards.orbs),"討伐戰報獎勵無效");for(const k of ["np","gems"])count(b.last.rewards[k],"獎勵");for(const e of ELEMENTS)count(b.last.rewards.orbs[e],"獎勵五輪玉");
 }
 return b;
}
export const territoryState=s=>s.modes.bandit.territories[s.modes.bandit.location];
export const unlockedPermits=b=>INTIMACY.filter((x,i)=>x.permit&&Object.values(b.territories).some(t=>t.intimacy>=i)).map(x=>x.permit);
export function facilityStatus(s,id){
 const b=s.modes.bandit,f=b.facilities[id];if(!f)return b.territories[id].intimacy===6?"available":"locked";
 return s.worldDay>=f.readyDay?"built":"building";
}
export function facilityBonuses(s){
 const out={fire:0,earth:0,wind:0,water:0,void:0,buildTime:0,...Object.fromEntries(ELEMENTS.map(e=>[e,0]))};
 for(const d of DAIMYO)if(facilityStatus(s,d.id)==="built")out[d.bonus]+=(d.bonus==="buildTime"?BANDIT_RULES.buildSpeedBonus:BANDIT_RULES.orbBonus);
 return out;
}
export function availableBanditStars(s){const rank=INTIMACY[territoryState(s).intimacy];return Array.from({length:rank.max-rank.min+1},(_,i)=>rank.min+i);}
export const promotionReady=s=>territoryState(s).intimacy<6&&territoryState(s).progress>=INTIMACY[territoryState(s).intimacy].required;
export function banditConfig(s,star,kind="bandit"){
 const b=s.modes.bandit,t=territoryState(s),d=daimyos.get(b.location),index=DAIMYO.indexOf(d);
 let tier,group;
 if(kind==="enemy"){
  ensure(promotionReady(s),"尚未出現敵軍，先完成此地討伐委託");
  star=t.intimacy+1;tier={...BANDIT_TIERS[star-1],...PROMOTION_TIERS[star-1]};
  group={...PROMOTION_TIERS[star-1],map:maps[(index+star-1)%maps.length],weather:star>=3&&index%3===1?"rain":"clear",name:"敵軍"};
 }else{
  ensure(kind==="bandit"&&availableBanditStars(s).includes(star),"此大名尚無該難度的賊兵");
  tier=BANDIT_TIERS[star-1];group=tier.groups[(index+t.encounters)%tier.groups.length];
 }
 const promotion=kind==="enemy",mul=promotion?1.5:1;
 const config={...group,specialty:tier.specialty,other:tier.other,hp:tier.hp,skillSlots:tier.skillSlots,
  name:d.name+"・"+group.name+" ☆"+star,riceCost:modeRice(s),rewards:{
   win:{np:Math.round(tier.winNP*mul),gems:Math.round(tier.winGems*mul),orbs:Math.round(tier.winOrbs*mul),skillOrbs:true},
   draw:{np:Math.floor(tier.winNP/4),gems:5,orbs:Math.floor(tier.winOrbs/3),skillOrbs:true},
   loss:{np:0,gems:0,orbs:0}
  }};
 return config;
}
export function previewBandit(s,star,kind="bandit"){return modeScenario(s,banditConfig(s,star,kind));}
export function banditStep(s,action,{trace=true}={}){
 ensure(!s.sortie,"合戰出征中，請先撤退或結束出征");const b=s.modes.bandit;
 validateBandit(b);let event,battle;
 switch(action.type){
  case "banditTravel":{
   ensure(daimyos.has(action.daimyo),"大名領地不存在");b.location=action.daimyo;
   const d=daimyos.get(b.location);event="移動至"+d.name+" · "+d.castle;break;
  }
  case "banditBuild":{
   const id=action.daimyo??b.location,d=daimyos.get(id);ensure(d&&b.territories[id].intimacy===6,"親密度須達信賴才能建造大名設施");
   ensure(!b.facilities[id],"此大名設施已建或建設中");
   ensure(ELEMENTS.every(e=>s.wallet.orbs[e]>=BANDIT_RULES.facilityCost),"大名設施需各五輪玉 "+BANDIT_RULES.facilityCost);
   const duration=BANDIT_RULES.facilityDays*(1-facilityBonuses(s).buildTime);for(const e of ELEMENTS)s.wallet.orbs[e]-=BANDIT_RULES.facilityCost;
   const readyDay=Math.round((s.worldDay+duration)*100)/100;b.facilities[id]={startedDay:s.worldDay,readyDay};
   event="開始建造 "+d.facility+"（預計第 "+Math.ceil(readyDay)+" 日完成；原版建造時間72小時）";break;
  }
  case "banditFight":
  case "banditEnemy":{
   const t=territoryState(s),d=daimyos.get(b.location),kind=action.type==="banditEnemy"?"enemy":"bandit",star=kind==="enemy"?t.intimacy+1:action.star;
   battle=modeBattle(s,banditConfig(s,star,kind),{trace});
   const z=battle.summary;t.encounters++;
   if(z.outcome==="win"){
    if(kind==="enemy"){t.enemyWins++;t.intimacy++;t.progress=0;}
    else {t.wins++;const required=INTIMACY[t.intimacy].required;if(required!==null)t.progress=Math.min(required,t.progress+1);}
   }else if(z.outcome==="draw")t.draws++;else t.losses++;
   // Orb effects apply only to this independent mode, including skill/ultimate
   // orb rewards. They do not rewrite the existing campaign reward system.
   const bonuses=facilityBonuses(s);
   for(const e of ELEMENTS){const bonus=Math.floor(z.rewards.orbs[e]*bonuses[e]+1e-9);z.rewards.orbs[e]+=bonus;s.wallet.orbs[e]+=bonus;}
   b.last={daimyo:d.id,kind,star,...z};event=z.title+"・"+z.enemy+" ｜ NP +"+z.rewards.np+"、寶石 +"+z.rewards.gems;
   if(kind==="enemy"&&z.outcome==="win"){
    const rank=INTIMACY[t.intimacy];event+=" ｜ "+d.name+"親密度→"+rank.name+(rank.permit?"（許可："+rank.permit+"）":"");
   }else if(kind==="bandit"&&promotionReady(s))event+=" ｜ 敵軍已出現，可挑戰升親密度";
   break;
  }
  default:throw new Error("未知討伐行動 "+action.type);
 }
 validateBandit(b);return {event,...(battle?{battle}:{})};
}
