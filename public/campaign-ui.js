import {renderSiege} from "./siege-ui.js";
import {siegeActive} from "../src/siege-v1.mjs";
import {mountCatalogUI} from "./catalog-ui.js";
import {renderLeague} from "./league-ui.js";
import {snapshotNamedSlot,DUEL_CATALOG} from "../src/duel-v1.mjs";
import {renderDuel} from "./duel-ui.js";
import {renderExplore} from "./explore-ui.js";
import {renderBandit} from "./bandit-ui.js";
import {renderStory} from "./story-ui.js";
import {FC2_FORMATIONS} from "../data/fc2-battle-v1.mjs";
import {scoutOpponent} from "../src/opponents-v1.mjs";
import {FACILITIES} from "../data/village-v1.mjs";
import {villageStats,upgradeQuote,craftCost} from "../src/village-v1.mjs";
import {ULTIMATES} from "../data/ultimates-v1.mjs";
import {skillAtLevel,LEVEL_SKILLS} from "../src/skill-growth-v1.mjs";
import {FC2_SKILLS as SKILLS_PLAYER,FC2_CARDS as CARDS_V3} from "../data/fc2-profile-v1.mjs";

import {CAMPAIGN_NAME,FACTIONS,LANES,ELEMENTS,ATTRIBUTE,STARTER_CHOICES} from "../data/campaign-v1.mjs";
import {FORMATIONS} from "../data/cards.mjs";
import {createCampaign,validateCampaign,campaignStep,sortieRice,campaignScenario} from "../src/campaign-v1.mjs";
import {cardById,unlocked,sumTraining,trainingQuote,canAffordOrbs,trainingFacilityCap,coopQuote,capacityQuote,unitAffinityDistance,trainingRequirement,effectiveStats,meritRank,growthInfo,skillLevel,transferQuote,affinityDistance,drawProbability,SKILL_BOOK_LIMIT,nativeAvailable} from "../src/progression-v1.mjs";
const node=(tag,label,cls)=>{const e=document.createElement(tag);if(label!==undefined)e.textContent=label;if(cls)e.className=cls;return e;};
const makeBtn=(label,fn,disabled=false)=>{const b=node("button",label);b.type="button";b.onclick=fn;b.disabled=disabled;return b;};
const box=(title,parent)=>{const e=node("div",undefined,"campaignCard");e.append(node("h3",title));parent.append(e);return e;};
const row=(parent,...items)=>{const e=node("div",undefined,"campaignRow");e.append(...items);parent.append(e);return e;};
export function mountCampaignUI({replay,download,research}){
 const catalogUI=mountCatalogUI({download});
 const pane=document.getElementById("campaignPane"),growth=document.getElementById("growthPane"),wallet=document.getElementById("campaignWallet"),notice=document.getElementById("campaignNotice");
 const key="trustcat-campaign-v1";let activeMode="campaign",lastByMode={},s,selection="u1",last=null,message="",filter="",targetId="",donorId="",transferName="",starterId="3049",newCostScale=0.10,ultimateName="醫心方",casterId="",linkerId="";
 try{
  const raw=localStorage.getItem(key);
  if(raw)s=validateCampaign(JSON.parse(raw));
  else{
   // The initial state is not a played save yet; preserve its seed separately
   // so plans made before the first gameplay action survive a page reload.
   const seedKey="trustcat-initial-seed-v1",stored=localStorage.getItem(seedKey);
   const seed=stored!==null&&/^\d+$/.test(stored)&&Number(stored)<4294967296?Number(stored):Math.floor(Math.random()*4294967296);
   try{localStorage.setItem(seedKey,String(seed));}catch{}
   s=createCampaign({seed});
  }
 }catch(e){s=createCampaign();message="舊存檔無法讀取，已開啟新局（"+e.message+"）。";}
 function save(){if(online)return;try{localStorage.setItem(key,JSON.stringify(s));}catch{message+="（瀏覽器無法儲存，請匯出存檔）";}}
 const authKey="trustcat-player-token-v1";
 let networkEnabled=false,online=null,onlineBusy=false,localState=null,opponents=[],offset=0,history=[],formal=null;
 const btn=(label,fn,disabled=false)=>makeBtn(label,fn,disabled||onlineBusy);
 const api=async(path,body,token=online?.token)=>{
  const headers={};if(token)headers.Authorization="Bearer "+token;if(body!==undefined)headers["Content-Type"]="application/json";
  const response=await fetch("/api/player-pvp/"+path,{method:body===undefined?"GET":"POST",headers,body:body===undefined?undefined:JSON.stringify(body),cache:"no-store"});
  const result=await response.json();if(!response.ok){const error=new Error(result.error??"伺服器錯誤");error.status=response.status;throw error;}return result;
 };
 async function networkTask(task){
  if(onlineBusy)return;onlineBusy=true;render();
  try{await task();}catch(e){
   message=e.message;
   if(e.status===409&&online){try{const latest=await api("me");s=validateCampaign(latest.state);online.revision=latest.revision;formal=null;await refreshFormal();}catch{}}
  }finally{onlineBusy=false;render();}
 }
 async function refreshFormal(){formal=await api("formal");}
 async function refreshOpponents(nextOffset=0){const data=await api("teams?limit=20&offset="+nextOffset);opponents=data.teams;offset=nextOffset;history=(await api("history")).battles;await refreshFormal();}
 async function connectPlayer(record,token){
  localState=s;s=validateCampaign(record.state);online={id:record.id,name:record.name,revision:record.revision,token};lastByMode={};last=null;
  try{localStorage.setItem(authKey,token);}catch{}
  message="已登入伺服器玩家 "+online.name;await refreshOpponents();
 }
 function offline(){if(onlineBusy)return;online=null;s=localState;localState=null;opponents=[];history=[];formal=null;lastByMode={};last=null;try{localStorage.removeItem(authKey);}catch{}message="已回到原本的本機存檔";render();}
 function applyAction(z,animate,mode){s=z.state;message=z.event;if(z.battle)lastByMode[mode]=animate?z.battle:null;save();render();if(animate&&z.battle)replay(z.battle.scenario,z.battle.result);}
 function act(a,animate=false){
  if(onlineBusy)return;
  if(online){const mode=activeMode;return networkTask(async()=>{const z=await api("action",{revision:online.revision,action:a,trace:animate});online.revision=z.revision;formal=null;applyAction(z,animate,mode);await refreshFormal();if(z.snapshotReports?.length)history=(await api("history")).battles;});}
  try{applyAction(campaignStep(s,a,{trace:animate}),animate,activeMode);}catch(e){message=e.message;notice.textContent=message;}
 }
 function renderNetwork(parent){
  if(!networkEnabled)return;
  const panel=box("玩家快照對戰",parent);
  panel.append(node("p","非同步練習戰：取出其他玩家已發布的隊伍，雙方滿兵力、不扣糧或奧義、不給獎勵及排名。正式里戰、貓場所與貓合戰則依各自規則扣資源、結算獎勵。"));
  if(!online){
   panel.append(node("p","伺服器養成與原本本機存檔分離；不接受本機修改的存檔。登入後所有養成操作由伺服器儲存。"));
   const name=node("input");name.placeholder="玩家名稱";name.maxLength=30;
   const token=node("input");token.placeholder="既有登入金鑰";token.type="password";
   row(panel,name,btn("建立新玩家",()=>networkTask(async()=>{const record=await api("players",{name:name.value,starter:starterId});await connectPlayer(record,record.token);}),onlineBusy));
   row(panel,token,btn("登入",()=>networkTask(async()=>{const value=token.value.trim();await connectPlayer(await api("me",undefined,value),value);}),onlineBusy));return;
  }
  panel.append(node("p","玩家 "+online.name+" · 存檔版本 "+online.revision+"。可在養成頁配置隊伍後回此發布；更新養成不會自動變更已發布快照；停止發布不影響已鎖定的出征或場所。"));
  row(panel,btn("發布目前隊伍",()=>networkTask(async()=>{await api("publish",{revision:online.revision});message="目前隊伍已發布";await refreshOpponents();}),onlineBusy||!!s.sortie),btn("停止發布",()=>networkTask(async()=>{await api("withdraw",{});message="已停止發布";await refreshOpponents(offset);}),onlineBusy),btn("重新整理隊伍",()=>networkTask(()=>refreshOpponents()),onlineBusy),btn("顯示登入金鑰",()=>prompt("保存此登入金鑰；勿給其他人",online.token),onlineBusy),btn("登出回本機",offline,onlineBusy));
  row(panel,btn("自動配對模擬玩家",()=>networkTask(async()=>{const match=await api("match?kind=simulated");if(!match.team){message="尚無模擬玩家已發布隊伍";return;}const battle=await api("challenge",{revision:online.revision,snapshotId:match.team.id});lastByMode.duel=battle;message="模擬玩家練習戰："+({0:"勝利",1:"戰敗"}[battle.result.winner]??"和局");replay(battle.scenario,battle.result);await refreshOpponents(offset);}),onlineBusy||!!s.sortie));
  if(!opponents.length)panel.append(node("p","目前這一頁沒有其他玩家已發布隊伍。可用另一個玩家帳號發布隊伍供測試。"));
  for(const opponent of opponents){
   const label=opponent.name+"｜"+(opponent.kind==="simulated"?"模擬玩家 · "+opponent.strategy:"真實玩家")+"｜"+(FC2_FORMATIONS[opponent.team.formation]?.name??opponent.team.formation)+"｜"+opponent.team.units.map(u=>u.name+(u.captain?" ♛":"")+"（"+u.skills.join("／")+"）").join("、");
   const slot=snapshotNamedSlot(opponent.playerId),npCost=slot.titleLevel*DUEL_CATALOG.rules.nonfriendNPPerTitle;
   row(panel,node("span",label),btn("挑戰・觀看",()=>networkTask(async()=>{const battle=await api("challenge",{revision:online.revision,snapshotId:opponent.id});lastByMode.duel=battle;message="快照練習戰："+({0:"勝利",1:"戰敗"}[battle.result.winner]??"和局");replay(battle.scenario,battle.result);await refreshOpponents(offset);}),onlineBusy||!!s.sortie),
    btn("正式指名・50糧＋"+npCost+"NP",()=>act({type:"duelNamed",snapshotId:opponent.id},true),onlineBusy||!!s.sortie||s.wallet.rice<DUEL_CATALOG.rules.riceCost||s.wallet.np<npCost));

  }
  row(panel,btn("上一頁",()=>networkTask(()=>refreshOpponents(Math.max(0,offset-20))),onlineBusy||offset===0),btn("下一頁",()=>networkTask(()=>refreshOpponents(offset+20)),onlineBusy||opponents.length<20));
  for(const entry of history.slice(0,10))row(panel,node("span",entry.created_at+"｜"+({practice:"練習",war:"貓合戰",league:"貓場所",national:"全國",named:"指名",siege:"攻城戰"}[entry.mode]??"練習")+"｜"+(entry.attacker_id===online.id?"進攻":"防守")+"｜"+(entry.winner===null?"和局":(entry.winner===0)===(entry.attacker_id===online.id)?"勝利":"戰敗")),btn("回放",()=>networkTask(async()=>{const b=await api("replay/"+entry.id);replay(b.scenario,b.result);}),onlineBusy));
 }
 const orbLabel=cost=>ELEMENTS.filter(e=>cost[e]).map(e=>e+" "+cost[e]).join("／")||"0 玉";
 const durationLabel=secs=>secs===null?"":secs>=3600?(secs/3600).toFixed(1)+" 小時":(secs/60).toFixed(1)+" 分鐘";
 const choice=(options,value,change)=>{const sel=node("select");for(const [id,text] of options){const o=node("option",text);o.value=id;sel.append(o);}sel.value=value;sel.onchange=()=>change(sel.value);return sel;};
 function newSave(starter){if(online||onlineBusy){notice.textContent="請登出伺服器玩家再開新本機存檔";return;}s=createCampaign({seed:Math.floor(Math.random()*4294967296),starter,rules:{trainingCostScale:newCostScale}});last=null;lastByMode={};selection="u1";message="新遊戲開始";save();render();}
 function cardLabel(u){const c=cardById(u.cardId);return c.rarity+"・"+c.name+"  Cost "+c.cost;}
 function render(next=activeMode){
  activeMode=next;last=lastByMode[activeMode]??null;
  const c=s.campaign,r=s.rules,locked=!!s.sortie;
  wallet.textContent="糧 "+s.wallet.rice+"　NP "+s.wallet.np+"　寶石 "+s.wallet.gems+"　"+ELEMENTS.map(e=>e+" "+s.wallet.orbs[e]).join("　");
  notice.textContent=message;
  if(siegeActive(s)&&!["siege","catalog"].includes(activeMode)){const dest=document.getElementById(activeMode+"Pane");if(dest){dest.replaceChildren();const panel=box("攻城戰進行中",dest);panel.append(node("p","請返回攻城戰，完成本陣或退出後才能進行其他養成／戰鬥。"));}return;}
  if(activeMode==="catalog"){catalogUI.render(s,document.getElementById("catalogPane"),online?"player:"+online.id:"local:"+s.seed);return;}
  const modeViews={bandit:renderBandit,story:renderStory,league:renderLeague,duel:renderDuel,explore:renderExplore,siege:renderSiege};
  if(Object.hasOwn(modeViews,activeMode)){
   const parent=document.getElementById(activeMode+"Pane");
   parent.replaceChildren();
   const common=box("軍團與資源 · 世界第 "+s.worldDay+" 日",parent);
   common.append(node("p",s.army.ids.map(id=>{const u=s.owned.find(x=>x.uid===id);return (id===s.army.captain?"♛ ":"")+cardById(u.cardId).name+" "+u.hp+"/1000";}).join("　")));
   row(common,btn("收成",()=>act({type:"harvest"}),locked||siegeActive(s)||s.harvestDay===s.worldDay),btn("軍團補兵",()=>act({type:"rest"}),locked||siegeActive(s)),btn("進入下一日",()=>act({type:c.faction&&c.status==="open"?"settleDay":"advanceWorldDay"}),locked||siegeActive(s)));
   if(locked){common.append(node("p","合戰出征中，先返回貓合戰完成或撤退。"));return;}
   if(activeMode==="duel")renderNetwork(parent);
   modeViews[activeMode]({s,parent,act,node,btn,box,row,choice,research,download,online:!!online,formal});
   if(last)row(common,btn("再次觀看最後一戰",()=>replay(last.scenario,last.result)));
   return;
  }

  pane.replaceChildren();growth.replaceChildren();
  const header=box(CAMPAIGN_NAME+" · 第 "+c.number+" 次合戰",pane);
  header.append(node("p","第 "+c.day+" / "+r.maxDays+" 日 ｜ "+(c.faction?FACTIONS[c.faction]:"未選陣營")+" ｜ 戰功 "+c.points+" ｜ "+s.stats.wins+" 勝 "+s.stats.losses+" 敗 "+s.stats.draws+" 和"));
  header.append(node("p",(online?"伺服器合戰：出征時鎖定玩家快照，依戰線敵軍強度選擇，不足的席位由原 NPC 補齊。":"單人模擬合戰：NPC 敵軍。")+"友軍與敵軍戰線在結算時自動推進三路。每次出征連戰，直到敗北、和局、資源不足或達連勝上限。"));
  if(!online&&!c.faction&&s.worldDay===1&&s.history.length===0){header.append(node("p","初始主將從三位原版早期新手候選選擇；另贈五隻普卡，初始修練從 0 開始。"));row(header,...STARTER_CHOICES.map(id=>btn("選擇 "+cardById(id).name,()=>newSave(id),s.owned[0].cardId===id)));}
  if(!c.faction)row(header,...Object.entries(FACTIONS).map(([id,n])=>btn("加入"+n,()=>act({type:"join",faction:id}))));
  if(c.status!=="open"){header.append(node("h3",({won:"合戰勝利！",lost:"合戰戰敗",draw:"合戰和局"})[c.status]));row(header,btn("下一輪合戰",()=>act({type:"newCampaign"})));}
  else if(c.faction){const lanes=node("div",undefined,"campaignLanes");for(const l of LANES){const v=c.lanes.find(x=>x.id===l.id),b=box(l.name,lanes);const scout=scoutOpponent(s,l.id,{wins:locked&&s.sortie.lane===l.id?s.sortie.wins:0,seed:locked&&s.sortie.lane===l.id?s.sortie.seed:((Math.imul(1664525,s.rngState)+1013904223)>>>0)});b.append(node("p",l.description+(r.historicalCampaign&&v.progress<0?"｜防守陣，勝利戰功、五輪玉加成":"")),node("p",online?"敵情：出征後鎖定快照或 NPC 候補":s.rules.opponentStyles?"敵情："+scout.style.label+" · "+scout.style.hint+"｜"+["先遣","本隊","精銳"][scout.tier]:"舊版敵軍"),node("p","戰線 "+(v.progress>0?"+":"")+v.progress+" / ±"+r.frontLimit+" ｜ 今日貢獻 "+v.today),node("p","累積友軍 "+v.allied+"／敵軍 "+v.enemy+"；個人 "+v.mine));const meter=node("progress");meter.max=r.frontLimit*2;meter.value=v.progress+r.frontLimit;b.append(meter,btn(locked&&s.sortie.lane===l.id?"出征中":"前往此路",()=>act({type:"startSortie",lane:l.id}),locked));}pane.append(lanes);}
  const army=box("軍團",pane);army.append(node("p",s.army.ids.map(id=>{const u=s.owned.find(x=>x.uid===id);return (id===s.army.captain?"♛ ":"")+cardById(u.cardId).name+" "+u.hp+"/1000";}).join("　")),node("p","每戰糧食 "+sortieRice(s)+"；戰後兵力按功勳減輕損傷。"));
  row(army,btn("收成",()=>act({type:"harvest"}),locked||siegeActive(s)||s.harvestDay===s.worldDay),btn("軍團補兵",()=>act({type:"rest"}),locked||siegeActive(s)));
  if(locked){const b=box("出征中 · 連勝 "+s.sortie.wins+" / "+r.maxStreak,pane),defender=online?formal?.war?.next:null;
   try{if(online&&!formal?.war)b.append(node("p","正在讀取伺服器對手…"));else{const sc=campaignScenario(s,defender);b.append(node("p","下一隊："+sc.teams[1].name+"｜"+sc.teams[1].units.map(u=>u.name).join("、")+(online?defender?"｜"+(defender.kind==="simulated"?"模擬玩家":"真實玩家")+"快照":"｜NPC 候補":"")));if(online&&formal.war)b.append(node("p",(formal.war.locked?"本次出征鎖定 ":"舊出征將於下一戰鎖定 ")+formal.war.slots.filter(Boolean).length+" 支快照，其餘為 NPC 候補"));}}catch(e){b.append(node("p",e.message));}
   row(b,btn("下一戰・觀看",()=>act({type:"battle"},true)),btn("連續自動出征",()=>act({type:"chain"},true)),btn("撤退回營",()=>act({type:"retreat"})),btn("將本場送入實驗室",()=>research?.(campaignScenario(s,defender)),!!online&&!formal?.war));
  }else if(c.faction&&c.status==="open")row(pane,btn("結算今日・進入下一日",()=>act({type:"settleDay"})));
  const log=box("戰報與活動",pane);if(s.lastBattle)log.append(node("p",s.lastBattle.title+" ｜ "+s.lastBattle.enemy+(s.lastBattle.opponentSnapshot?"（玩家快照）":"")+" ｜ "+s.lastBattle.rounds+" 回合 ｜ 戰功 +"+s.lastBattle.score+" ｜ 糧 -"+s.lastBattle.cost+" ｜ 寶石 +"+(s.lastBattle.gems??0)));if(last)log.append(btn("再次觀看最後一戰",()=>replay(last.scenario,last.result)));if(s.lastSortie)log.append(node("p","上一趟 "+s.lastSortie.wins+" 連勝 · "+s.lastSortie.reason));for(const h of s.history.slice(0,8))log.append(node("p",h));
  const village=box("里建設・設施",growth),vs=villageStats(s);village.append(node("p","水田每日 +" +vs.riceHarvest+" 糧；收成上限 "+vs.riceCap+" 糧／各 "+vs.orbCap+" 玉；每日恢復 "+vs.recovery+" 兵力。升級耗資源，下一日完工。戰利品不會因超過收成上限而消失。"));
 if(s.village.building)village.append(node("p",FACILITIES[s.village.building.id].name+" 建設中 · 第 "+s.village.building.readyDay+" 日完工"));
 for(const [id,d] of Object.entries(FACILITIES)){let q=null;try{q=upgradeQuote(s,id);}catch{}row(village,node("strong",d.name+" Lv."+s.village.levels[id]),node("span",["fire","earth","wind","water","void"].includes(id)&&r.trainingFacilityLimit?"修練上限 Lv."+Math.min(20,2+2*s.village.levels[id]):d.desc),btn(q?"升級 "+q.np+" NP／"+q.orbs+" "+q.element+"玉":"暫不可升級",()=>act({type:"upgradeVillage",id}),locked||!q||s.wallet.np<q.np||s.wallet.orbs[q.element]<q.orbs));}
 const recruit=box("招募武將・單一大卡池",growth);recruit.append(node("p","全部 "+CARDS_V3.length+" 張卡共用同一個卡池。每抽 "+r.gemDrawCost+" 寶石；寶石僅由遊戲取得，不使用 NP、福籤或五輪玉。"),node("p","稀有度："+Object.entries(r.gemOdds).map(([k,v])=>k+" "+(v*100).toFixed(1)+"%（"+CARDS_V3.filter(c=>c.rarity===k).length+" 張）").join("　")),node("p","先按稀有度抽選，再在該稀有度內等機率抽一張；新手 "+r.startGems+" 寶石、每日收成 "+r.harvestGems+"，貓合戰單場勝 "+r.winGems+"／和 "+r.drawGems+"／敗 "+r.lossGems+"，合戰結算勝利另 "+r.endWinGems+"。其他模式依各自報酬規則取得寶石。"));
  row(recruit,btn("抽 1 張",()=>act({type:"draw",count:1}),locked||s.wallet.gems<r.gemDrawCost||s.owned.length>=r.maxOwned),btn("抽 10 張",()=>act({type:"draw",count:10}),locked||s.wallet.gems<10*r.gemDrawCost||s.owned.length+10>r.maxOwned));
  const goal=box("目標武將・抽卡查詢",growth);goal.append(node("p","選擇想收集的卡片，顯示單次概率與持有數；沒有保底或交易所，稀有卡可能需要大量抽卡。"));
  const search=node("input");search.placeholder="搜尋姓名、卡號";search.value=filter;search.onchange=()=>{filter=search.value;render();};goal.append(search);
  const matched=CARDS_V3.filter(c=>!filter||[c.name,c.taiwanName,c.id].some(t=>t.includes(filter)));
  if(!matched.some(c=>c.id===targetId))targetId=matched[0]?.id??"";
  if(matched.length){goal.append(choice(matched.map(c=>[c.id,c.rarity+"・"+c.name+" #"+c.id+" Cost "+c.cost]),targetId,v=>{targetId=v;render();}));goal.append(node("p","已持有 "+s.owned.filter(u=>u.cardId===targetId).length+" 張；單一大卡池 "+(drawProbability(s,targetId)*100).toFixed(3)+"%／抽。"));}
  const exchange=box("樂市樂座・資源轉換",growth);const from=choice(ELEMENTS.map(e=>[e,e+"玉"]),"火",()=>{}),to=choice([["rice","兵糧"],...ELEMENTS.map(e=>[e,e+"玉"])],"rice",()=>{});row(exchange,from,to,btn("轉換 100 玉",()=>act({type:"convert",from:from.value,to:to.value,amount:100}),locked));exchange.append(node("p","參考原版滿級設施：100 玉 → "+Math.floor(100*r.convertOrbRice)+" 糧或 "+Math.floor(100*r.convertOrbOther)+" 其他玉（非玩家交易）。"));
  const lineup=box("隊伍編成（最多五名、Cost ≤10）",growth);const formation=node("select");for(const [id,f] of Object.entries(FORMATIONS)){const o=node("option",FC2_FORMATIONS[id]?.name??f.name);o.value=id;formation.append(o);}formation.value=s.army.formation;formation.disabled=locked;formation.onchange=()=>act({type:"setArmy",...s.army,formation:formation.value});lineup.append(formation,node("p","原版6種基本陣型，另4種有稱號解鎖；目前為研究試玩全部開放。陣位按隊員排序改變，技能與主／副陣位相符較易發動。"),node("p","Cost "+s.army.ids.reduce((n,id)=>n+cardById(s.owned.find(u=>u.uid===id).cardId).cost,0)+" / 10"));
  const reorder=(id,delta)=>{const ids=[...s.army.ids],i=ids.indexOf(id),j=i+delta;if(j>=0&&j<ids.length){[ids[i],ids[j]]=[ids[j],ids[i]];setArmy(ids,s.army.captain);}};
  const setArmy=(ids,captain)=>act({type:"setArmy",ids,captain,formation:s.army.formation});
  for(const id of s.army.ids){const u=s.owned.find(x=>x.uid===id);row(lineup,node("span",cardLabel(u)+(id===s.army.captain?" ♛":"")),btn("主將",()=>setArmy(s.army.ids,id),locked||id===s.army.captain),btn("↑",()=>reorder(id,-1),locked||s.army.ids.indexOf(id)===0),btn("↓",()=>reorder(id,1),locked||s.army.ids.indexOf(id)===s.army.ids.length-1),btn("撤下",()=>{const ids=s.army.ids.filter(x=>x!==id);setArmy(ids,id===s.army.captain?ids[0]:s.army.captain);},locked||s.army.ids.length===1));}
  const ult=box("五輪奧義・開發與配置",growth);ult.append(node("p","裝備最多三種；每種每戰最多發動一次。指定施展者及連攜者，德影響蓄積，發動後才消耗。未公開的係數為實驗初值。"));
 const info=ULTIMATES[ultimateName];ult.append(choice(Object.entries(ULTIMATES).map(([n,d])=>[n,n+"・"+d.element+" "+craftCost(s,d)+" 玉"]),ultimateName,v=>{ultimateName=v;render();}),node("p",info.desc+"｜庫存 "+(s.ultimateStock[ultimateName]??0)));
 row(ult,btn("開發 1 個",()=>act({type:"craftUltimate",name:ultimateName}),locked||s.village.levels.ultimateLab<info.level||s.wallet.orbs[info.element]<craftCost(s,info)),btn("開發 5 個",()=>act({type:"craftUltimate",name:ultimateName,count:5}),locked||s.village.levels.ultimateLab<info.level||s.wallet.orbs[info.element]<craftCost(s,info)*5));
 if(!s.army.ids.includes(casterId))casterId=s.army.captain;
 if(!s.army.ids.includes(linkerId)||casterId===linkerId)linkerId=s.army.ids.find(id=>id!==casterId)??"";
 const roster=s.army.ids.map(id=>[id,cardLabel(s.owned.find(u=>u.uid===id))]);if(roster.length>=2){row(ult,node("span","施展者"),choice(roster,casterId,v=>{casterId=v;render();}),node("span","連攜者"),choice(roster.filter(([id])=>id!==casterId),linkerId,v=>{linkerId=v;render();}),btn("裝備／更新",()=>act({type:"equipUltimate",name:ultimateName,caster:casterId,linker:linkerId}),locked||!s.ultimateStock[ultimateName]));}
 for(const a of s.ultimateLoadout)row(ult,node("span",a.name+" ×"+(s.ultimateStock[a.name]??0)+"："+cardById(s.owned.find(u=>u.uid===a.caster).cardId).name+" ＋ "+cardById(s.owned.find(u=>u.uid===a.linker).cardId).name),btn("卸下",()=>act({type:"unequipUltimate",name:a.name}),locked));
 const train=box("持有武將・五輪修練 ("+s.owned.length+" / "+r.maxOwned+")",growth),select=node("select");
  for(const u of s.owned){const o=node("option",cardLabel(u)+" #"+u.uid+(s.army.ids.includes(u.uid)?"｜上陣":""));o.value=u.uid;select.append(o);}if(!s.owned.some(u=>u.uid===selection))selection=s.owned[0].uid;select.value=selection;select.onchange=()=>{selection=select.value;render();};train.append(select);
  const u=s.owned.find(x=>x.uid===selection),card=cardById(u.cardId),stats=effectiveStats(u,r);train.append(node("h3",cardLabel(u)),node("p","兵力 "+u.hp+"/1000 · 功勳 "+u.merit+"（"+meritRank(u.merit)[1]+"）· 修練 "+sumTraining(u)+"/"+u.capacity+"（五輪等級加總）"));
  const currentCards=s.army.ids.map(id=>cardById(s.owned.find(x=>x.uid===id).cardId)),totalCost=currentCards.reduce((n,c)=>n+c.cost,0);
  const joinBlock=locked?"出征中，請先撤退":s.army.ids.includes(u.uid)?"此武將已上陣":s.army.ids.length>=5?"隊伍已滿五名":currentCards.some(c=>c.name===card.name)?"同名武將不能同時出戰":totalCost+card.cost>10?"加入後 Cost "+(totalCost+card.cost)+"，不得超過 10":"";
  row(train,btn("加入隊伍",()=>setArmy([...s.army.ids,u.uid],s.army.captain),!!joinBlock),btn("個別補兵",()=>act({type:"rest",uid:u.uid}),locked||u.hp===1000));
  if(joinBlock)train.append(node("p",joinBlock,"meta"));
  for(const e of ELEMENTS){const q=trainingQuote(s,u,e),next=stats[ATTRIBUTE[e]],nextStat=u.training[e]<r.maxTraining?effectiveStats({...u,training:{...u.training,[e]:u.training[e]+1}},r)[ATTRIBUTE[e]]:next,g=growthInfo(card.id,e),maxLabel=g.source==="fc2-archive"?"FC2逐卡資料":g.source==="estimated-grade"?"級距推估":g.source==="mobile-proxy"?"跨版參考":"早期玩家資料";row(train,node("strong",e+" Lv."+u.training[e]+"/"+r.maxTraining+"（修練場上限 "+trainingFacilityCap(s,e)+"）"+"　能力 "+next+" (初始 "+card[ATTRIBUTE[e]]+" → 滿修 "+g.max+"・"+maxLabel+")"),btn("修練 +1（"+orbLabel(q.orbs)+" 玉，能力 +"+(nextStat-next)+"）",()=>act({type:"train",uid:u.uid,element:e}),locked||!canAffordOrbs(s,q.orbs)||u.training[e]>=trainingFacilityCap(s,e)||u.training[e]>=r.maxTraining||sumTraining(u)>=u.capacity||(r.specialtyLimit&&e!==card.element&&u.training[e]>=u.training[card.element])));}
  train.append(node("p","擅長屬性："+card.element+"；其他屬性不可超過擅長屬性。"+(r.historicalProgression?"每次修練使用兩或三種五輪玉。原版修練場 Lv1 可練至4，其後每級+2。現採立即完成，原版耗玉倍率 "+(r.trainingCostScale*100).toFixed(0)+"%（單人節奏）。每級增加1功勳，並按原表給予NP；寶石只用於抽卡。":"舊版單一屬性玉修練耗費。")+""),node("h4","技能庫 "+unlocked(u).length+"/"+SKILL_BOOK_LIMIT+" · 出戰 Active "+u.skills.length+"/3"));const learned=unlocked(u);
  train.append(node("p","技能永久保留；從已習得的技能選最多3項帶進戰鬥。傳授只加入技能庫，滿10個時不能新增，但可強化既有技能。"));
  if(learned.length>=SKILL_BOOK_LIMIT)train.append(node("p","技能庫已滿；其他尚未習得的技能不可新增，既有技能不會被覆蓋。"));
  else {const remain=card.availableSkills.filter(n=>!learned.includes(n)).length;if(remain)train.append(node("p","尚有 "+remain+" 項內建技能可習得；傳授時請為想要的內建技能保留空間。","meta"));}
  for(let i=0;i<3;i++){const options=[["","（空格）"],...learned.filter(n=>!u.skills.includes(n)||n===u.skills[i]).map(n=>[n,n+" Lv."+skillLevel(u,n)])];const active=choice(options,u.skills[i]??"",v=>{const out=[...u.skills];if(v)out[i]=v;else out.splice(i,1);act({type:"equip",uid:u.uid,skills:out.filter(Boolean)});});active.disabled=locked;active.setAttribute("aria-label","Active "+(i+1));row(train,node("strong","Active "+(i+1)),active);}
  for(const k of [...card.learnableSkills.filter(k=>!k.legacyOnly||learned.includes(k.name)),...Object.keys(u.learnedExtra??{}).filter(n=>!card.learnableSkills.some(k=>k.name===n)).map(name=>({name,training:null}))]){const ready=learned.includes(k.name),label=node("div",undefined,"campaignSkill");label.append(node("span",(u.skills.includes(k.name)?"● Active　":ready?"○ 已持有　":"· ")+k.name+" · "+(k.levelEvents?.length?k.levelEvents.map(x=>"Lv"+x.skillLevel+" "+x.trainingElement+x.trainingLevel).join("／"):(trainingRequirement(k)?k.training:"傳授／條件未確認"))+(ready?" · Lv."+skillLevel(u,k.name):nativeAvailable(u).includes(k.name)?" · 條件達成但技能庫已滿":" · 未習得／未實作")));train.append(label);if(ready&&LEVEL_SKILLS.includes(k.name)){const lv=skillLevel(u,k.name),def=SKILLS_PLAYER[k.name],current=skillAtLevel(k.name,def,lv,{modern:!!r.skillGrowth,fc2:true}),next=lv<5?skillAtLevel(k.name,def,lv+1,{modern:!!r.skillGrowth,fc2:true}):null;const fmt=d=>[d.chance!==undefined?"基礎發動 "+Math.round(d.chance*100)+"%":"",d.selector?.radius?"範圍 "+d.selector.radius:"",...((d.modifiers??d.effects??d.reaction?.effects??[]).map(x=>x.power!==undefined?x.type+" ×"+x.power.toFixed(2):x.factor!==undefined?x.stat+" ×"+x.factor.toFixed(2):x.add!==undefined?x.stat+" +"+x.add.toFixed(2):"")),d.weight!==undefined?"行動重量 "+d.weight:""].filter(Boolean).join("、");train.append(node("p","Lv."+lv+" "+fmt(current)+(next?" → Lv."+(lv+1)+" "+fmt(next):" · 已滿級"),"meta"));}}
  const partners=s.owned.filter(x=>x.uid!==u.uid);
  if(r.historicalProgression&&partners.length){const co=box("合作道場・武將相性",train);co.append(node("p","每名武將最多與4名武將合作。已合作的兩名武將相性差減少25；材料卡消失時解除。原版耗時與玉數留作研究，現採立即完成。"));const ps=choice(partners.map(x=>[x.uid,cardLabel(x)+" #"+x.uid]),partners[0].uid,()=>renderCoop());co.append(ps);const details=node("p"),actionBtn=btn("合作強化",()=>act({type:"cooperate",uid:u.uid,partnerUid:ps.value}));co.append(details,actionBtn);function renderCoop(){const b=s.owned.find(x=>x.uid===ps.value);try{const q=coopQuote(s,u,b);details.textContent="相性 "+(q.before??"未知")+" → "+(q.after??"未知")+"；"+orbLabel(q.orbs)+"（原版 "+durationLabel(q.seconds)+"）";actionBtn.disabled=locked||!canAffordOrbs(s,q.orbs);}catch(e){details.textContent=e.message;actionBtn.disabled=true;}}renderCoop();}
  const materials=s.owned.filter(x=>x.uid!==u.uid&&!s.army.ids.includes(x.uid));
  if(materials.length){const enhance=box("武將強化・使用師範",train);enhance.append(node("p","師範會被消耗，失敗亦消耗；原版失敗退還15 NP。原版成功率受功勳、稀有度與相性影響。目前使用公開玩家資料估計的機率，已加入 Lv1–5 數值差異與升級預覽；未查得的倍率採可替換推估曲線。"));
   if(!materials.some(x=>x.uid===donorId))donorId=materials[0].uid;const d=materials.find(x=>x.uid===donorId);
   enhance.append(choice(materials.map(x=>[x.uid,cardLabel(x)+" #"+x.uid+" 功勳 "+x.merit]),donorId,v=>{donorId=v;transferName="";render();}),node("p","相性差："+(unitAffinityDistance(s,u,d)??"未查證")));
   row(enhance,btn("磨練器量（"+(capacityQuote(s,u,d).chance*100).toFixed(1)+"%，"+r.capacityMaterialNP+" NP）",()=>{if(confirm("確定消耗師範？無論成功與否皆會消耗。"))act({type:"refineCapacity",uid:u.uid,donorUid:d.uid});},locked||u.capacity>=r.maxCapacity||s.wallet.np<r.capacityMaterialNP));
   const donorBook=unlocked(d);if(donorBook.length){if(!donorBook.includes(transferName))transferName=donorBook[0];enhance.append(choice(donorBook.map(n=>[n,n+" Lv."+skillLevel(d,n)]),transferName,v=>{transferName=v;render();}));const mode=learned.includes(transferName)?"strengthen":"transfer";
    try{const q=transferQuote(u,d,transferName,mode,s);enhance.append(btn((mode==="transfer"?"傳授":"強化")+" "+transferName+" → Lv."+q.level+"（"+(q.chance*100).toFixed(1)+"%・"+r.transferNP+" NP）",()=>{if(confirm("確定消耗師範？失敗也消耗師範。"))act({type:"trainSkill",uid:u.uid,donorUid:d.uid,skill:transferName,mode});},locked||s.wallet.np<r.transferNP));}catch(e){enhance.append(node("p",e.message));}
   }else enhance.append(node("p","師範需先習得要傳授的技能，不需要配置為 Active。"));
  }
  row(train,btn("解僱武將（+"+r.dismissNP+" NP）",()=>{if(confirm("確定解僱？這張卡及其養成將消失。"))act({type:"dismiss",uid:u.uid});},locked||s.army.ids.includes(u.uid)));
  const savebox=box("存檔與研究",growth);if(online){savebox.append(node("p","伺服器存檔由伺服器管理；前往里戰可登出回本機模式。"),btn("匯出研究用副本",()=>download(s,"trustcat-campaign.json")));return;}savebox.append(choice([...STARTER_CHOICES.map(id=>[id,"開局："+cardById(id).name]),["tutorial","舊版練習隊"]],starterId,v=>{starterId=v;}));savebox.append(choice([["0.1","新局：單人加速玉耗（原版10%）"],["1","新局：原版修練耗玉100%"]],String(newCostScale),v=>{newCostScale=Number(v);}),node("p","存於這台瀏覽器；匯出 JSON 可用於 headless／API。"));
  row(savebox,btn("匯出存檔",()=>download(s,"trustcat-campaign.json")),btn("匯入存檔",()=>{const v=prompt("貼上存檔 JSON");if(v===null)return;try{s=validateCampaign(JSON.parse(v));last=null;lastByMode={};message="匯入成功";save();render();}catch(e){notice.textContent=e.message;}}),btn("開新存檔",()=>{if(confirm("確定重開？原有養成將清除，請先匯出。")){newSave(starterId);}}));
 }
 render();
 if(typeof window!=="undefined"&&/^https?:$/.test(window.location.protocol)){
  api("status",undefined,null).then(async status=>{
   if(!status.enabled)return;networkEnabled=true;
   let token=null;try{token=localStorage.getItem(authKey);}catch{}
   if(token)await networkTask(async()=>connectPlayer(await api("me",undefined,token),token));else render();
  }).catch(()=>{});
 }
 return {render};
}
