import {STORY_NAME,STORY_CHAPTERS,STORY_SOURCES,STORY_HISTORICAL_CHAPTER_REWARDS,STORY_HISTORICAL_SCORE_REWARDS} from "../data/story-v1.mjs";
import {ensure,numeric} from "./skill-schema-v3.mjs";
import {cardById,ownedById} from "./progression-v1.mjs";
import {ELEMENTS} from "../data/campaign-v1.mjs";
import {modeBattle,modeScenario,modeRice} from "./mode-battle-v1.mjs";

const int=(n,min,max,label)=>numeric(n,min,max,label,true);
const chapterCards={2:"3047",5:"3066",24:"2035",26:"3094"};
const rules={chapterCount:30,actsPerChapter:5,firstWinBonus:10,meritBonus:10,clearPoints:20,feverBattles:5,repeatHpFactor:.5};
const chapterCount=STORY_CHAPTERS.length;
const rewardFor=(historic,cardId=null)=>{
 if(cardId)return {gems:300,label:"寶石 ×300（代替原卡 "+cardById(cardId).name+"）"};
 const qty=Number(historic.match(/×\s*([\d,]+)$/)?.[1]?.replaceAll(",","")??1);
 if(historic.startsWith("NP"))return {np:qty,label:"NP ×"+qty};
 if(historic.startsWith("五輪玉全種"))return {orbs:qty,label:"各五輪玉 ×"+qty};
 if(historic.startsWith("兵糧"))return {rice:qty,label:"兵糧 ×"+qty};
 if(historic.startsWith("招財貓召喚"))return {tickets:qty,label:"招財貓券 ×"+qty};
 const gems=historic.includes("喵柴秀吉")?1500:historic.includes("喵籤．福")?300*qty:historic.includes("喵籤．吉")?100*qty:historic.includes("（極）")?500:historic.includes("（稀）")?300:100*qty;
 return {gems,label:"寶石 ×"+gems+"（代替原版卡片、籤或未實作道具）"};
};
const chapterRewards=STORY_HISTORICAL_CHAPTER_REWARDS.map((historical,i)=>({chapter:i+1,historical,...rewardFor(historical,chapterCards[i+1])}));
const scoreRewards=STORY_HISTORICAL_SCORE_REWARDS.map(([points,historical])=>({points,historical,...rewardFor(historical)}));
const companions=["4029","4024","4014","4064","4015","4030","4028","3047","4051","4056","4049","3014","3018","3015","3034","3002","3027","3046"];
const mapFor=a=>a.note.includes("平原")?"plain":a.note.includes("山岳")?"mountain":/山|溫泉|鄉|瀑|峠|嶺|高野/.test(a.place)?"mountain":/川|湖|池|灣|灘|河/.test(a.place)?"river":"plain";

// 2013 factual index and rewards recovered; troop rosters, maps, stat levels,
// HP, score and economy coefficients are research values, not historical claims.
export function storyStage(progress){
 if(progress.complete)return null;
 const chapter=STORY_CHAPTERS[progress.chapter-1],a=chapter.acts[progress.act-1],level=progress.chapter,act=progress.act;
 const count=level<=2?2:level<=7?3:level<=19?4:5;
 const captain=cardById(a.captain),ids=[a.captain],start=(level*7+act*3)%companions.length;
 let cost=captain.cost;
 for(let j=0;j<companions.length&&ids.length<count;j++){
  const id=companions[(start+j)%companions.length],c=cardById(id);
  if(!c||ids.some(x=>cardById(x).name===c.name)||cost+c.cost>10)continue;
  ids.push(id);cost+=c.cost;
 }
 const formation=act===5?"defense":level<=4?"offense":level%3===0?"raid":"defense";
 const map=mapFor(a),weather=map==="mountain"&&level%3===0?"rain":"clear";
 const specialty=Math.min(20,Math.max(0,Math.floor((level-1)*.59)+(act===5?2:0))),other=Math.max(0,Math.floor(specialty*.65));
 const hpBase=Math.min(1800,430+level*40+act*30+(act===5?170:0));
 const hp=Math.max(1,Math.floor(hpBase*(progress.lap>1?rules.repeatHpFactor:1)));
 // The captain is the known NPC. Extra guards are generic playable cards.
 // Cap enemy skills to keep the early game reachable and increase late.
 const skillSlots=level<=3?1:level<=10?2:3;
 return {...a,chapter:level,title:chapter.title,synopsis:chapter.synopsis,ids,captain:a.captain,formation,map,weather,specialty,other,hp,skillSlots,name:"貓戰記・"+a.historicalCaptain,enemyHp:Object.fromEntries(ids.map(id=>[id,progress.enemyHp?.[id]??hp])),boss:act===5};
}
export const STORY_CATALOG={name:STORY_NAME,chapters:STORY_CHAPTERS,chapterRewards,scoreRewards,rules,sources:STORY_SOURCES,
 historical:{enemyHpPersistence:true,bonusNames:["初回擊破","名將出擊"],secondLap:"敵軍初始兵力半減，積分不變",fever:"30分鐘雙倍積分；試玩轉為5次出征",ranking:"原版有名次報酬；單人無真實排行榜"}};
export function freshStory(){
 return {lap:1,chapter:1,act:1,complete:false,attempts:0,totalBattles:0,score:0,enemyHp:null,feverTickets:0,feverRemaining:0,claimedChapters:[],claimedScores:[],last:null};
}
const unlockedChapter=(p)=>p.complete||p.lap>1?chapterCount:p.chapter-1;
export function validateStory(p){
 ensure(p&&typeof p==="object"&&!Array.isArray(p),"貓戰記存檔無效");
 int(p.lap,1,1000000,"戰記周目");int(p.chapter,1,chapterCount,"戰記章");int(p.act,1,5,"戰記幕");
 ensure(typeof p.complete==="boolean"&&(!p.complete||(p.chapter===chapterCount&&p.act===5)),"讀破狀態無效");
 int(p.attempts,0,1e9,"本幕出征");int(p.totalBattles,0,1e9,"戰記戰鬥數");int(p.score,0,1e9,"戰記積分");int(p.feverTickets,0,1e6,"招財貓券");int(p.feverRemaining,0,1e6,"招財貓剩餘出征");
 ensure(p.attempts<=p.totalBattles,"本幕次數超出總數");
 ensure((p.enemyHp===null)===(p.attempts===0),"本幕敵兵狀態失配");
 if(p.enemyHp!==null){
  const q=storyStage({...p,enemyHp:null});
  ensure(q&&p.enemyHp&&typeof p.enemyHp==="object"&&!Array.isArray(p.enemyHp)&&Object.keys(p.enemyHp).length===q.ids.length,"戰記敵軍資料無效");
  for(const id of q.ids){ensure(Object.hasOwn(p.enemyHp,id),"未知戰記敵軍");int(p.enemyHp[id],0,Math.max(q.hp,1000),"敵軍兵力");}
  ensure(p.enemyHp[q.captain]>0,"已擊破敵主將不可重打");
 }
 if(p.complete)ensure(p.enemyHp===null&&p.attempts===0,"讀破後不得保留戰鬥進度");
 for(const [key,available] of [["claimedChapters",chapterRewards.filter(x=>x.chapter<=unlockedChapter(p)).map(x=>x.chapter)],["claimedScores",scoreRewards.filter(x=>x.points<=p.score).map(x=>x.points)]]){
  const value=p[key];ensure(Array.isArray(value)&&new Set(value).size===value.length&&value.every(x=>available.includes(x)),"貓戰記報酬紀錄無效");
 }
 ensure(p.last===null||(p.last&&typeof p.last==="object"&&["win","draw","loss"].includes(p.last.outcome)&&typeof p.last.cleared==="boolean"&&Number.isSafeInteger(p.last.points)&&p.last.points>=0&&p.last.points<=80),"戰記上次戰報無效");
 return p;
}
function give(s,p,reward){
 for(const key of ["rice","np","gems"])if(reward[key])s.wallet[key]+=reward[key];
 if(reward.orbs)for(const e of ELEMENTS)s.wallet.orbs[e]+=reward.orbs;
 if(reward.tickets)p.feverTickets+=reward.tickets;
}
export function storyStep(s,action,{trace=true}={}){
 ensure(!s.sortie,"合戰出征中，請先結束出征");
 const p=validateStory(s.modes.story);
 switch(action.type){
 case "storyFever":
  ensure(!p.complete,"請先開始下一周目");ensure(p.feverTickets>0,"沒有招財貓券");
  p.feverTickets--;p.feverRemaining+=rules.feverBattles;return {event:"招財貓加倍已開啟，剩餘 "+p.feverRemaining+" 次出征"};
 case "storyRestart":
  ensure(p.complete,"尚未完全讀破");p.complete=false;p.lap++;p.chapter=1;p.act=1;p.attempts=0;p.enemyHp=null;p.last=null;return {event:"開始第 "+p.lap+" 周目，敵兵減半，已領取報酬不重置"};
 case "storyClaim":{
  ensure(["chapter","score"].includes(action.kind),"未知戰記報酬種類");const isChapter=action.kind==="chapter",list=isChapter?chapterRewards:scoreRewards,key=isChapter?"chapter":"points",claimed=isChapter?p.claimedChapters:p.claimedScores;
  const r=list.find(x=>x[key]===action.index);ensure(r&&action.index<=(isChapter?unlockedChapter(p):p.score)&&!claimed.includes(action.index),"未達成條件或已領取");
  give(s,p,r);claimed.push(action.index);claimed.sort((a,b)=>a-b);return {event:"領取戰記報酬："+r.label};
 }
 case "storyBattle":{
  ensure(!p.complete,"完全讀破，請領取報酬或開始下一周目");
  const q=storyStage(p),elite=s.army.ids.every(id=>ownedById(s,id).merit===255),first=p.attempts===0,fever=p.feverRemaining>0;
  const battle=modeBattle(s,{...q,riceCost:modeRice(s),rewards:{win:{np:15,gems:10,orbs:5,skillOrbs:true},draw:{np:0,gems:0,orbs:0},loss:{np:0,gems:0,orbs:0}}},{trace});
  p.totalBattles++;p.attempts++;if(fever)p.feverRemaining--;
  // In this recreation, a battle-engine victory clears the objective.
  // Otherwise persist each NPC's real remaining HP; zero-unit slots remain
  // absent on retry and enemy fields are never refilled by world-day changes.
  const cleared=battle.result.winner===0;
  let points=0,bonus=[];
  if(cleared){
   points=rules.clearPoints;
   if(first){points+=rules.firstWinBonus;bonus.push("初回擊破");}
   if(elite){points+=rules.meritBonus;bonus.push("名將出擊");}
   if(fever){points*=2;bonus.push("招財貓×2");}
   p.score+=points;p.attempts=0;p.enemyHp=null;
   if(p.act<5)p.act++;
   else if(p.chapter<chapterCount){p.chapter++;p.act=1;}
   else p.complete=true;
  }else{
   p.enemyHp={...q.enemyHp};
   for(const m of battle.result.metrics)if(m.side===1&&Object.hasOwn(p.enemyHp,m.cardId))p.enemyHp[m.cardId]=m.hp;
  }
  p.last={outcome:battle.summary.outcome,chapter:q.chapter,act:q.act,cleared,points,bonus};
  battle.summary={...battle.summary,mode:"story",chapter:q.chapter,act:q.act,points,score:p.score,cleared,bonus};
  const event=q.chapter+"章 "+q.act+"幕・"+battle.summary.title+(cleared?"，推進故事＋"+points+"分"+(bonus.length?"（"+bonus.join("、")+"）":""):"，敵軍殘餘兵力保留，下次可繼續挑戰")+(p.complete?"｜完全讀破！":"");
  return {event,battle};
 }
 default:throw new Error("未知貓戰記行動");
 }
}
export function storyPendingRewards(p){
 const ch=chapterRewards.filter(x=>x.chapter<=unlockedChapter(p)&&!p.claimedChapters.includes(x.chapter));
 const score=scoreRewards.filter(x=>x.points<=p.score&&!p.claimedScores.includes(x.points));
 return [...ch.map(x=>({...x,kind:"chapter",index:x.chapter})),...score.map(x=>({...x,kind:"score",index:x.points}))];
}
export function storyScenario(s){const p=validateStory(s.modes.story),q=storyStage(p);ensure(q,"完全讀破");return modeScenario(s,q);}
