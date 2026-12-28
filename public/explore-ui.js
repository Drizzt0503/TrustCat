import {EXPLORE_CATALOG,exploreCanAccept,exploreClues,exploreCandidates,exploreScenario} from "../src/explore-v1.mjs";
import {INTIMACY} from "../data/bandit-v1.mjs";
import {modeRice} from "../src/mode-battle-v1.mjs";
import {cardById} from "../src/progression-v1.mjs";
export function renderExplore({s,parent,act,node,btn,box,row,choice,research}){
 const e=s.modes.explore,c=EXPLORE_CATALOG,loc=s.modes.bandit.location;
 const territory=c.territories.find(t=>t.id===loc);
 const locked=!!s.sortie||!!(s.campaign.faction&&s.campaign.status==="open")||s.modes.league?.status==="active",stale=e.day!==s.worldDay;
 const now=exploreCanAccept(s),b=box("名將探索・躲貓貓",parent);
 b.append(node("p","原版16個大名、80處地點。請向巫女接取委託，擊退賊兵後收集提示，移動至指定領地搜尋滯留的名將。"),node("p","今日第 "+s.worldDay+" 日｜已完成 "+e.finished+" 次｜所在地："+territory.name+"・"+territory.castle));
 if(now.ok)row(b,btn("接受今日委託",()=>act({type:"exploreAccept"})));
 else if(e.phase==="idle"||e.phase==="complete"||stale)b.append(node("p",now.reason,"meta"));
 const statusText={idle:"尚未接受委託",searching:"搜尋中",found:"已發現躲貓貓隊 ☆4",bonus:"追加挑戰 ☆7",reward:"可領取報酬",complete:"本次完成"};
 b.append(node("h3",statusText[e.phase]));
 if(stale&&["searching","found"].includes(e.phase))b.append(node("p","前日委託已逾期，今日可以重新接取。"));
 if(["searching","found","bonus"].includes(e.phase)&&!stale){
  const travel=box("全國地圖・巫女線索",b);
  const select=choice(c.territories.map(x=>[x.id,x.region+"・"+x.name+"／"+x.castle]),loc,()=>{});
  row(travel,select,btn("前往該領地",()=>act({type:"exploreTravel",daimyo:select.value}),locked));
  travel.append(node("p","目前 "+territory.name+" 親密度："+INTIMACY[s.modes.bandit.territories[loc].intimacy].name+"；討伐賊兵與探索共用所在地。"));
  if(e.phase==="searching"){
   const clues=exploreClues(e);travel.append(node("p",clues.length?"已取得 "+clues.length+" 條線索：":"尚無線索，請前往討伐賊兵。"));
   for(const text of clues)travel.append(node("p","• "+text));
   const candidates=new Set(exploreCandidates(e).map(p=>p.id));
   // Display all known places, mark hypotheses that don't fit the current clues.
   for(const p of c.locations.filter(x=>x.daimyo===loc))row(travel,node("span",p.name+(e.searched.includes(p.id)?" · 搜尋過":clues.length&&!candidates.has(p.id)?" · 線索不符":"")),btn("搜尋",()=>act({type:"exploreSearch",place:p.id}),locked));
   if(clues.length)travel.append(node("p","依現有線索、已搜尋地點推測："+candidates.size+" 個候補。","meta"));
   const star=INTIMACY[s.modes.bandit.territories[loc].intimacy].min,canFight=!locked&&s.wallet.rice>=modeRice(s)&&s.army.ids.every(id=>s.owned.find(u=>u.uid===id).hp>0);
   row(travel,btn("在此地討伐賊兵 ☆"+star+"・找線索",()=>act({type:"banditFight",star},true),!canFight));
  }else{
   const ready=!locked&&s.wallet.rice>=modeRice(s)&&s.army.ids.every(id=>s.owned.find(u=>u.uid===id).hp>0);
   const target=c.locations.find(p=>p.id===e.target);
   travel.append(node("p","目標出現於 "+target.name+"（"+c.territories.find(t=>t.id===target.daimyo).name+"）"));
   if(e.phase==="bonus"){travel.append(node("p","原版 FC2 明智隊5名各1,200兵及25項五維，熙子使用同屬性馬兵姬暫代，部分技能及奧義不完整。","meta"));
    for(const m of c.secondTeam.members)travel.append(node("p",m.name+" ["+m.stats.join("/") +"] "+(m.note??"")));
   }
   row(travel,btn("出征・觀看 "+(e.phase==="found"?"☆4":"☆7"),()=>act({type:"exploreBattle"},true),!ready||loc!==target.daimyo),
    btn("送入戰鬥實驗室",()=>research?.(exploreScenario(s)),!ready||loc!==target.daimyo||!research));
   if(!ready)travel.append(node("p","出征糧 "+modeRice(s)+"；需有充足兵力，請先收成或修整。"));
  }
 }
 if(e.phase==="bonus")row(b,btn("不打追加戰・領取首戰報酬",()=>act({type:"exploreDecline"})));
 if(e.phase==="reward"){
  const rewardBox=box("名將探索報酬（各擇一）",b);
  if(e.claimedMain===null)row(rewardBox,...c.rules.baseReward.map(r=>btn("首戰："+r.label,()=>act({type:"exploreClaim",kind:"main",reward:r.id}))));
  if(e.bonusWon&&e.claimedBonus===null)row(rewardBox,...c.rules.bonusReward.map(r=>btn("追加："+r.label,()=>act({type:"exploreClaim",kind:"bonus",reward:r.id}))));
 }
 if(e.last)b.append(node("p","上次戰鬥：☆"+e.last.star+" "+e.last.title));
 const reference=box("原版規則與單人試玩差異",b);
 reference.append(node("p","每日一任務，需至少一大名友好，合戰／貓場所期間不能接取；未領報酬跨日仍會占用當日機會。原版需在23時前承接，本試玩以虛擬日取代時鐘。地圖旅行不需等待。線索與追加戰機率未公開，本作為試玩估值，避免連續多場無線索。"),node("p","第一戰敵隊未完整查得。第二戰復原玩家記載；吉籤換作寶石，仍由單一卡池取得武將。","meta"));
}
