import {DUEL_OPPONENTS,DUEL_RULES,DUEL_SOURCES} from "../data/duel-v1.mjs";
import {modeBattle,modeScenario,modeRandom} from "./mode-battle-v1.mjs";
import {ensure,numeric} from "./skill-schema-v3.mjs";
import {battlePoints} from "./battle-points-v1.mjs";
const list=[...DUEL_OPPONENTS].sort((a,b)=>a.baseFame-b.baseFame);
const opponents=new Map(list.map(o=>[o.id,o])),r=DUEL_RULES;
export const DUEL_CATALOG={version:1,rules:r,opponents:list,sources:DUEL_SOURCES,limitations:"單人固定NPC鏡像；名聲加減及非戰友NP費率是可調推估。2013指名規則採無報酬；後期日文資料有差異。"};
export function freshDuel(){return {version:1,fame:r.initialFame,opponentFame:Object.fromEntries(list.map(o=>[o.id,o.baseFame])),next:list[0].id,national:{wins:0,losses:0,draws:0},named:{wins:0,losses:0,draws:0},last:null};}
export function validateDuel(d){
 ensure(d&&typeof d==="object"&&d.version===1&&opponents.has(d.next),"里戰存檔無效");
 numeric(d.fame,0,1e9,"名聲",true);ensure(d.opponentFame&&Object.keys(d.opponentFame).length===list.length,"NPC排名無效");
 for(const o of list)numeric(d.opponentFame[o.id],0,1e9,"NPC名聲",true);
 for(const t of ["national","named"])for(const k of ["wins","losses","draws"])numeric(d[t]?.[k],0,1e9,"里戰紀錄",true);
 if(d.last!==null){ensure(d.last&&["national","named"].includes(d.last.kind)&&opponents.has(d.last.opponent)&&["win","loss","draw"].includes(d.last.outcome),"里戰戰報無效");for(const k of ["rice","npCost","npReward","rounds","seed"])numeric(d.last[k],0,4294967295,"里戰戰報",true);numeric(d.last.fameChange,-1e9,1e9,"名聲變化",true);ensure(Array.isArray(d.last.labels)&&d.last.labels.length<=5&&d.last.labels.every(x=>x&&typeof x.label==="string"&&x.label.length<=50&&[1,5,10].includes(x.points)),"戰果紀錄無效");}
 return d;
}
export function duelLeaderboard(d){return [...list.map(o=>({id:o.id,name:o.name,fame:d.opponentFame[o.id],npc:true})),{id:"player",name:"我方",fame:d.fame,npc:false}].sort((a,b)=>b.fame-a.fame||String(a.id).localeCompare(String(b.id))).map((e,i)=>({...e,rank:i+1}));}
export const nationalAvailable=s=>s.modes.league?.status!=="active";
export function duelConfig(s,id=s.modes.duel.next){
 const o=opponents.get(id);ensure(o,"對手不存在");return {...o,name:o.name,formation:o.formation,riceCost:r.riceCost,persistHp:false,useUltimates:true,consumeUltimates:false,merit:false,trackStats:false,countRewards:false};
}
export function duelScenario(s,id,snapshot=null){return modeScenario(s,{...duelConfig(s,id),fullHp:true,enemySnapshot:snapshot});}
// Snapshot owners are non-friends unless real social relationships exist.
// A stable virtual NPC title/field slot supplies the pre-existing named fee.
export function snapshotNamedSlot(playerId){
 const eligible=list.filter(o=>!o.friend);
 let key=0;for(const ch of playerId)key=(Math.imul(key,31)+ch.charCodeAt(0))>>>0;
 return eligible[key%eligible.length];
}
export function duelStep(s,a,{trace=true,formal=null}={}){
 ensure(!s.sortie,"合戰出征中，先結束出征");const d=validateDuel(s.modes.duel);
 const named=a.type==="duelNamed";ensure(named||a.type==="duelNational","未知里戰行動");
 ensure(named||nationalAvailable(s),"貓場所舉辦中，暫停全國對戰");
 const snapshot=named?formal?.named??null:formal?.national??null;
 const id=named?(snapshot?snapshotNamedSlot(snapshot.playerId).id:a.opponent):d.next,o=opponents.get(id);ensure(o,"對手不存在");
 const npCost=named&&!o.friend?o.titleLevel*r.nonfriendNPPerTitle:0;
 ensure(s.wallet.np>=npCost,"指名對戰NP不足");
 const config={...duelConfig(s,id),enemySnapshot:snapshot};
 // Score computation uses the same verified battle achievement labels as the
 // league; traces are collected for both headless and UI then stripped on demand.
 const battle=modeBattle(s,{...config,merit:!named&&r.meritNational},{trace:true}),outcome=battle.summary.outcome;
 const kind=named?"named":"national";d[kind][{win:"wins",loss:"losses",draw:"draws"}[outcome]]++;
 let npReward=0,fameChange=0,labels=[];
 if(!named){
  const score=battlePoints(battle.result);npReward=score.points;labels=score.labels;
  const before=d.fame,delta={win:r.fameWin,draw:r.fameDraw,loss:r.fameLoss}[outcome];
  d.fame=Math.max(0,d.fame+delta);fameChange=d.fame-before;
  d.opponentFame[id]=Math.max(0,d.opponentFame[id]+(outcome==="win"?r.fameLoss:outcome==="loss"?r.fameWin:0));
  const available=list.filter(x=>x.id!==id);d.next=available[Math.floor(modeRandom(s)*available.length)].id;
 }
 s.wallet.np+=npReward-npCost;
 d.last={kind,opponent:id,outcome,rice:r.riceCost,npCost,npReward,fameChange,rounds:battle.result.rounds,seed:battle.result.seed,labels,...(snapshot?{enemy:snapshot.name,opponentSnapshot:battle.summary.opponentSnapshot}:{})};
 battle.summary={...battle.summary,rewards:{...battle.summary.rewards,np:npReward},mode:"duel",kind,npReward,npCost,fameChange,labels};if(!trace){delete battle.result.initial;delete battle.result.events;delete battle.result.board;}
 validateDuel(d);
 return {event:(named?"指名對戰":"全國對戰")+"："+(snapshot?.name??o.name)+"・"+battle.summary.title+"｜糧 -"+r.riceCost+(named?"、NP -"+npCost:"、名聲 "+(fameChange>=0?"+":"")+fameChange+"、NP +"+npReward),battle};
}
