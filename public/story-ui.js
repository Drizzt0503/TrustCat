import {STORY_CATALOG,storyStage,storyPendingRewards,storyScenario} from "../src/story-v1.mjs";
import {cardById} from "../src/progression-v1.mjs";
import {modeRice} from "../src/mode-battle-v1.mjs";
const mapLabels={plain:"平原",river:"渡河",mountain:"山岳"};
export function renderStory({s,parent,act,node,btn,box,row,research}){
 const p=s.modes.story,c=STORY_CATALOG,locked=!!s.sortie,army=s.army.ids.map(id=>s.owned.find(u=>u.uid===id));
 const ready=!locked&&s.wallet.rice>=modeRice(s)&&army.every(u=>u.hp>0);
 const b=box("貓戰記 · "+c.name,parent);
 const done=p.complete?150:(p.chapter-1)*5+p.act-1;
 b.append(node("p","第 "+p.lap+" 周目 ｜ "+done+" / 150 幕 ｜ 累積 "+p.score+" 分 ｜ "+p.totalBattles+" 次出征"));
 const meter=node("progress");meter.max=150;meter.value=done;b.append(meter);
 b.append(node("p","初回貓戰記 30 章 × 5 幕；還原原版章節、地名與敵大將索引，敵陣和數值為試玩估計。原版移動等待已縮短，不需要骰子。","meta"));
 if(locked)b.append(node("p","目前合戰出征中，先返回軍團。"));
 if(p.complete){b.append(node("h3","完全讀破！"),node("p","可重讀全部故事；第二次起初始敵兵減半，得分條件相同，已領取的章節與得分報酬不重置。"));
  row(b,btn("開始下一周目",()=>act({type:"storyRestart"}),locked));
 }else{
  const q=storyStage(p),chapter=c.chapters[p.chapter-1],next=chapter.acts[p.act];
  b.append(node("h3","第 "+q.chapter+" 章｜"+q.title+"　"+q.act+"/5 幕"+(q.boss?"・章末決戰":"")),node("p",q.synopsis),node("p","目的地："+q.place+"（"+q.lord+"）｜"+(mapLabels[q.map]??q.map)+"・"+(q.weather==="rain"?"雨天":"晴天")+"｜敵方大將："+q.historicalCaptain));
  if(q.match!=="name"&&q.match!=="same")b.append(node("p","原版牌型尚未收錄，暫由 "+cardById(q.captain).name+(q.match==="variant"?" 的已收錄版本":" 擔任模擬對手")+"。","meta"));
  const list=node("div",undefined,"campaignRow");
  for(const id of q.ids){const hp=q.enemyHp[id];list.append(node("span",(id===q.captain?"♛ ":"")+cardById(id).name+" "+hp+(hp===0?"（已擊破）":" 兵")));}
  b.append(list,node("p","出征消耗糧 "+modeRice(s)+"；本幕已出征 "+p.attempts+" 次。未勝時保留每一名敵武將的兵力，下次繼續攻打。"));
  if(next)b.append(node("p","下一幕："+next.place+"／"+next.historicalCaptain,"meta"));
  row(b,btn("前往"+q.place+"・出征觀看",()=>act({type:"storyBattle"},true),!ready),btn("送入戰鬥實驗室",()=>research?.(storyScenario(s)),!ready||!research));
  if(!ready&&!locked)b.append(node("p","請先收成、軍團補兵或調整隊伍。"));
 }
 b.append(node("h4","招財貓・積分加倍"),node("p","招財貓券 "+p.feverTickets+" 張；剩餘 "+p.feverRemaining+" 次出征雙倍積分。原版 30 分鐘，單人試玩換為每券 5 戰；初次擊破及全隊功勳255另有加分。"));
 row(b,btn("使用招財貓券",()=>act({type:"storyFever"}),locked||p.complete||!p.feverTickets));
 const rewards=box("戰記報酬",b),pending=storyPendingRewards(p);
 if(!pending.length)rewards.append(node("p","目前沒有尚未領取的報酬。"));
 for(const r of pending)row(rewards,node("span",(r.kind==="chapter"?"第 "+r.index+" 章":"得分 "+r.index)+"："+r.label+"（原版："+r.historical+"）"),btn("領取",()=>act({type:"storyClaim",kind:r.kind,index:r.index}),locked));
 const nextScore=c.scoreRewards.find(r=>r.points>p.score);if(nextScore)rewards.append(node("p","下一個得分報酬 "+nextScore.points+" 分："+nextScore.label));
 rewards.append(node("p","原版故事報酬及得分報酬；卡片、籤、未實作道具轉為寶石，武將一律由既有單一卡池獲得。單人版不模擬真實玩家名次。","meta"));
 if(p.last)b.append(node("p","上一戰：第 "+p.last.chapter+" 章 "+p.last.act+" 幕，"+({win:"勝利",draw:"和局",loss:"戰敗"})[p.last.outcome]+"，+"+p.last.points+" 分"+(p.last.bonus?.length?"（"+p.last.bonus.join("、")+"）":"")));
 const history=box("已讀章節",b);
 const unlocked=p.lap>1||p.complete?30:p.chapter-1;
 if(!unlocked)history.append(node("p","完成第一章後可回顧。"));
 for(const ch of c.chapters.slice(0,unlocked)){const details=node("details");details.append(node("summary","第 "+ch.chapter+" 章　"+ch.title),node("p",ch.synopsis));history.append(details);}
}
