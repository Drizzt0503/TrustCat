import {CARDS_V3} from "../data/catalog-v3.mjs";
import {CAMPAIGN_NAME,FACTIONS,LANES,ELEMENTS,ATTRIBUTE,STARTER_CHOICES} from "../data/campaign-v1.mjs";
import {FORMATIONS} from "../data/cards.mjs";
import {createCampaign,validateCampaign,campaignStep,sortieRice,campaignScenario} from "../src/campaign-v1.mjs";
import {cardById,unlocked,sumTraining,trainingCost,trainingRequirement,effectiveStats,meritRank,growthInfo,skillLevel,transferQuote,affinityDistance,drawProbability} from "../src/progression-v1.mjs";
const node=(tag,label,cls)=>{const e=document.createElement(tag);if(label!==undefined)e.textContent=label;if(cls)e.className=cls;return e;};
const btn=(label,fn,disabled=false)=>{const b=node("button",label);b.type="button";b.onclick=fn;b.disabled=disabled;return b;};
const box=(title,parent)=>{const e=node("div",undefined,"campaignCard");e.append(node("h3",title));parent.append(e);return e;};
const row=(parent,...items)=>{const e=node("div",undefined,"campaignRow");e.append(...items);parent.append(e);return e;};
export function mountCampaignUI({replay,download}){
 const pane=document.getElementById("campaignPane"),growth=document.getElementById("growthPane"),wallet=document.getElementById("campaignWallet"),notice=document.getElementById("campaignNotice");
 const key="trustcat-campaign-v1";let s,selection="u1",last=null,message="",filter="",targetId="",donorId="",transferName="",replaceName="",starterId="3049";
 try{const raw=localStorage.getItem(key);s=raw?validateCampaign(JSON.parse(raw)):createCampaign({seed:Math.floor(Math.random()*4294967296)});}catch(e){s=createCampaign();message="舊存檔無法讀取，已開啟新局（"+e.message+"）。";}
 function save(){try{localStorage.setItem(key,JSON.stringify(s));}catch{message+="（瀏覽器無法儲存，請匯出存檔）";}}
 function act(a,animate=false){try{const z=campaignStep(s,a,{trace:animate});s=z.state;message=z.event;if(z.battle){last=animate?z.battle:null;}save();render();if(animate&&z.battle)replay(z.battle.scenario,z.battle.result);}catch(e){message=e.message;notice.textContent=message;}}
 const choice=(options,value,change)=>{const sel=node("select");for(const [id,text] of options){const o=node("option",text);o.value=id;sel.append(o);}sel.value=value;sel.onchange=()=>change(sel.value);return sel;};
 function newSave(starter){s=createCampaign({seed:Math.floor(Math.random()*4294967296),starter});last=null;selection="u1";message="新遊戲開始";save();render();}
 function cardLabel(u){const c=cardById(u.cardId);return c.rarity+"・"+c.name+"  Cost "+c.cost;}
 function render(){
  const c=s.campaign,r=s.rules,locked=!!s.sortie;
  wallet.textContent="糧 "+s.wallet.rice+"　NP "+s.wallet.np+"　福籤 "+s.wallet.tickets+"　"+ELEMENTS.map(e=>e+" "+s.wallet.orbs[e]).join("　");
  notice.textContent=message;
  pane.replaceChildren();growth.replaceChildren();
  const header=box(CAMPAIGN_NAME+" · 第 "+c.number+" 次合戰",pane);
  header.append(node("p","第 "+c.day+" / "+r.maxDays+" 日 ｜ "+(c.faction?FACTIONS[c.faction]:"未選陣營")+" ｜ 戰功 "+c.points+" ｜ "+s.stats.wins+" 勝 "+s.stats.losses+" 敗 "+s.stats.draws+" 和"));
  header.append(node("p","單人模擬合戰：NPC 與友軍在結算時自動推進三路。每次出征連戰，直到敗北、和局、資源不足或達連勝上限。"));
  if(!c.faction&&s.worldDay===1&&s.history.length===0){header.append(node("p","初始主將從三位原版早期新手候選選擇；另贈五隻普卡，初始修練從 0 開始。"));row(header,...STARTER_CHOICES.map(id=>btn("選擇 "+cardById(id).name,()=>newSave(id),s.owned[0].cardId===id)));}
  if(!c.faction)row(header,...Object.entries(FACTIONS).map(([id,n])=>btn("加入"+n,()=>act({type:"join",faction:id}))));
  if(c.status!=="open"){header.append(node("h3",({won:"合戰勝利！",lost:"合戰戰敗",draw:"合戰和局"})[c.status]));row(header,btn("下一輪合戰",()=>act({type:"newCampaign"})));}
  else if(c.faction){const lanes=node("div",undefined,"campaignLanes");for(const l of LANES){const v=c.lanes.find(x=>x.id===l.id),b=box(l.name,lanes);b.append(node("p",l.description),node("p","戰線 "+(v.progress>0?"+":"")+v.progress+" / ±"+r.frontLimit+" ｜ 今日貢獻 "+v.today),node("p","累積友軍 "+v.allied+"／敵軍 "+v.enemy+"；個人 "+v.mine));const meter=node("progress");meter.max=r.frontLimit*2;meter.value=v.progress+r.frontLimit;b.append(meter,btn(locked&&s.sortie.lane===l.id?"出征中":"前往此路",()=>act({type:"startSortie",lane:l.id}),locked));}pane.append(lanes);}
  const army=box("軍團",pane);army.append(node("p",s.army.ids.map(id=>{const u=s.owned.find(x=>x.uid===id);return (id===s.army.captain?"♛ ":"")+cardById(u.cardId).name+" "+u.hp+"/1000";}).join("　")),node("p","每戰糧食 "+sortieRice(s)+"；戰後兵力按功勳減輕損傷。"));
  row(army,btn("收成",()=>act({type:"harvest"}),locked||s.harvestDay===s.worldDay),btn("軍團補兵",()=>act({type:"rest"}),locked));
  if(locked){const b=box("出征中 · 連勝 "+s.sortie.wins+" / "+r.maxStreak,pane);try{const sc=campaignScenario(s);b.append(node("p","下一隊："+sc.teams[1].units.map(u=>u.name).join("、")));}catch(e){b.append(node("p",e.message));}
   row(b,btn("下一戰・觀看",()=>act({type:"battle"},true)),btn("連續自動出征",()=>act({type:"chain"},true)),btn("撤退回營",()=>act({type:"retreat"})));
  }else if(c.faction&&c.status==="open")row(pane,btn("結算今日・進入下一日",()=>act({type:"settleDay"})));
  const log=box("戰報與活動",pane);if(s.lastBattle)log.append(node("p",s.lastBattle.title+" ｜ "+s.lastBattle.rounds+" 回合 ｜ 戰功 +"+s.lastBattle.score+" ｜ 糧 -"+s.lastBattle.cost));if(last)log.append(btn("再次觀看最後一戰",()=>replay(last.scenario,last.result)));if(s.lastSortie)log.append(node("p","上一趟 "+s.lastSortie.wins+" 連勝 · "+s.lastSortie.reason));for(const h of s.history.slice(0,8))log.append(node("p",h));
  const recruit=box("招募武將",growth);recruit.append(node("p","普通籤 "+r.normalDrawCost+" NP／次；福籤只由遊戲獎勵獲得。機率為實驗初值，不是官方復刻。"),node("p","普通籤："+Object.entries(r.normalOdds).map(([k,v])=>k+" "+(v*100).toFixed(1)+"%").join("　")),node("p","福籤："+Object.entries(r.ticketOdds).map(([k,v])=>k+" "+(v*100).toFixed(1)+"%").join("　")));
  row(recruit,btn("今日免費普通籤",()=>act({type:"draw",pool:"daily"}),locked||s.freeDrawDay===s.worldDay),btn("抽 1 張",()=>act({type:"draw",count:1}),locked||s.wallet.np<r.normalDrawCost),btn("抽 10 張",()=>act({type:"draw",count:10}),locked||s.wallet.np<10*r.normalDrawCost),btn("使用福籤",()=>act({type:"draw",pool:"ticket"}),locked||s.wallet.tickets<1));
  const focus=choice(ELEMENTS.map(e=>[e,e+"屬性"]),"火",()=>{});row(recruit,focus,btn("五輪福籤（指定屬性）",()=>act({type:"draw",pool:"ticket",element:focus.value}),locked||s.wallet.tickets<1),btn("五輪改籤（"+r.specialDrawCost+" NP）",()=>act({type:"draw",pool:"special",element:focus.value}),locked||s.wallet.np<r.specialDrawCost));recruit.append(node("p","五輪福籤與改籤參考原版屬性籤及改籤形式；為取代交易所，以遊戲內 NP 或福籤抽取（非原版價格／機率），沒有付費。"));
  const goal=box("目標武將・抽卡查詢",growth);goal.append(node("p","選擇想收集的卡片，顯示單次概率與持有數；沒有保底或交易所，稀有卡可能需要大量抽卡。"));
  const search=node("input");search.placeholder="搜尋姓名、卡號";search.value=filter;search.onchange=()=>{filter=search.value;render();};goal.append(search);
  const matched=CARDS_V3.filter(c=>!filter||[c.name,c.taiwanName,c.id].some(t=>t.includes(filter)));
  if(!matched.some(c=>c.id===targetId))targetId=matched[0]?.id??"";
  if(matched.length){goal.append(choice(matched.map(c=>[c.id,c.rarity+"・"+c.name+" #"+c.id+" Cost "+c.cost]),targetId,v=>{targetId=v;render();}));const t=cardById(targetId);goal.append(node("p","已持有 "+s.owned.filter(u=>u.cardId===targetId).length+" 張；普通籤 "+(drawProbability(s,targetId)*100).toFixed(3)+"%、福籤 "+(drawProbability(s,targetId,"ticket")*100).toFixed(3)+"%、"+t.element+"屬性福籤 "+(drawProbability(s,targetId,"ticket",t.element)*100).toFixed(3)+"%／抽。"));}
  const exchange=box("樂市樂座・資源轉換",growth);const from=choice(ELEMENTS.map(e=>[e,e+"玉"]),"火",()=>{}),to=choice([["rice","兵糧"],...ELEMENTS.map(e=>[e,e+"玉"])],"rice",()=>{});row(exchange,from,to,btn("轉換 100 玉",()=>act({type:"convert",from:from.value,to:to.value,amount:100}),locked));exchange.append(node("p","參考原版滿級設施：100 玉 → "+Math.floor(100*r.convertOrbRice)+" 糧或 "+Math.floor(100*r.convertOrbOther)+" 其他玉（非玩家交易）。"));
  const lineup=box("隊伍編成（最多五名、Cost ≤10）",growth);const formation=node("select");for(const [id,f] of Object.entries(FORMATIONS)){const o=node("option",f.name);o.value=id;formation.append(o);}formation.value=s.army.formation;formation.disabled=locked;formation.onchange=()=>act({type:"setArmy",...s.army,formation:formation.value});lineup.append(formation,node("p","Cost "+s.army.ids.reduce((n,id)=>n+cardById(s.owned.find(u=>u.uid===id).cardId).cost,0)+" / 10"));
  const reorder=(id,delta)=>{const ids=[...s.army.ids],i=ids.indexOf(id),j=i+delta;if(j>=0&&j<ids.length){[ids[i],ids[j]]=[ids[j],ids[i]];setArmy(ids,s.army.captain);}};
  const setArmy=(ids,captain)=>act({type:"setArmy",ids,captain,formation:s.army.formation});
  for(const id of s.army.ids){const u=s.owned.find(x=>x.uid===id);row(lineup,node("span",cardLabel(u)+(id===s.army.captain?" ♛":"")),btn("主將",()=>setArmy(s.army.ids,id),locked||id===s.army.captain),btn("↑",()=>reorder(id,-1),locked||s.army.ids.indexOf(id)===0),btn("↓",()=>reorder(id,1),locked||s.army.ids.indexOf(id)===s.army.ids.length-1),btn("撤下",()=>{const ids=s.army.ids.filter(x=>x!==id);setArmy(ids,id===s.army.captain?ids[0]:s.army.captain);},locked||s.army.ids.length===1));}
  const train=box("持有武將・五輪修練 ("+s.owned.length+" / "+r.maxOwned+")",growth),select=node("select");
  for(const u of s.owned){const o=node("option",cardLabel(u)+" #"+u.uid+(s.army.ids.includes(u.uid)?"｜上陣":""));o.value=u.uid;select.append(o);}if(!s.owned.some(u=>u.uid===selection))selection=s.owned[0].uid;select.value=selection;select.onchange=()=>{selection=select.value;render();};train.append(select);
  const u=s.owned.find(x=>x.uid===selection),card=cardById(u.cardId),stats=effectiveStats(u,r);train.append(node("h3",cardLabel(u)),node("p","兵力 "+u.hp+"/1000 · 功勳 "+u.merit+"（"+meritRank(u.merit)[1]+"）· 修練 "+sumTraining(u)+"/"+u.capacity));
  row(train,btn("加入隊伍",()=>setArmy([...s.army.ids,u.uid],s.army.captain),locked||s.army.ids.length>=5||s.army.ids.includes(u.uid)),btn("個別補兵",()=>act({type:"rest",uid:u.uid}),locked||u.hp===1000));
  for(const e of ELEMENTS){const cost=trainingCost(s,u,e),next=stats[ATTRIBUTE[e]],g=growthInfo(card.id,e),maxLabel=g.source==="estimated-grade"?"級距推估":g.source==="mobile-proxy"?"跨版參考":"早期玩家資料";row(train,node("strong",e+" Lv."+u.training[e]+"/"+r.maxTraining+"　能力 "+next+" (初始 "+card[ATTRIBUTE[e]]+" → 滿修 "+g.max+"・"+maxLabel+")"),btn("修練 +1（"+cost+" 玉）",()=>act({type:"train",uid:u.uid,element:e}),locked||s.wallet.orbs[e]<cost||u.training[e]>=r.maxTraining||sumTraining(u)>=u.capacity||(r.specialtyLimit&&e!==card.element&&u.training[e]>=u.training[card.element])));}
  train.append(node("p","擅長屬性："+card.element+"；其他屬性不可超過擅長屬性。原版有修練時間，現階段採立即完成、耗玉及增加功勳。"),node("h4","技能（最多裝備 3 個）"));const learned=unlocked(u);for(const k of [...card.learnableSkills,...Object.keys(u.learnedExtra??{}).filter(n=>!card.learnableSkills.some(k=>k.name===n)).map(name=>({name,training:null}))]){const ready=learned.includes(k.name),label=node("label",undefined,"campaignSkill"),input=node("input");input.type="checkbox";input.checked=u.skills.includes(k.name);input.disabled=locked||!ready||(!input.checked&&u.skills.length===3);input.onchange=()=>act({type:"equip",uid:u.uid,skills:input.checked?[...u.skills,k.name]:u.skills.filter(x=>x!==k.name)});label.append(input,node("span",k.name+" · "+(trainingRequirement(k)?k.training:"條件未確認")+(ready?" · 已習得 Lv."+skillLevel(u,k.name):" · 未習得／未實作")));train.append(label);}
  const materials=s.owned.filter(x=>x.uid!==u.uid&&!s.army.ids.includes(x.uid));
  if(materials.length){const enhance=box("武將強化・使用師範",train);enhance.append(node("p","師範會被消耗，失敗亦消耗；原版成功率受功勳、稀有度與相性影響。目前使用公開玩家資料估計的機率，技能 Lv1–5 部分倍率待查。"));
   if(!materials.some(x=>x.uid===donorId))donorId=materials[0].uid;const d=materials.find(x=>x.uid===donorId);
   enhance.append(choice(materials.map(x=>[x.uid,cardLabel(x)+" #"+x.uid+" 功勳 "+x.merit]),donorId,v=>{donorId=v;transferName="";render();}),node("p","相性差："+(affinityDistance(u.cardId,d.cardId)??"未查證")));
   row(enhance,btn("磨練器量（"+r.capacityMaterialNP+" NP）",()=>{if(confirm("確定消耗師範？無論成功與否皆會消耗。"))act({type:"refineCapacity",uid:u.uid,donorUid:d.uid});},locked||u.capacity>=r.maxCapacity||s.wallet.np<r.capacityMaterialNP));
   if(d.skills.length){if(!d.skills.includes(transferName))transferName=d.skills[0];enhance.append(choice(d.skills.map(n=>[n,n+" Lv."+skillLevel(d,n)]),transferName,v=>{transferName=v;render();}));const mode=u.skills.includes(transferName)?"strengthen":"transfer";
    if(!u.skills.includes(replaceName))replaceName=u.skills[0]??"";if(mode==="transfer"&&u.skills.length>=3)enhance.append(node("p","選擇欲覆蓋的技能："),choice(u.skills.map(n=>[n,n]),replaceName,v=>{replaceName=v;render();}));
    try{const q=transferQuote(u,d,transferName,mode);enhance.append(btn((mode==="transfer"?"傳授":"強化")+" "+transferName+" → Lv."+q.level+"（"+(q.chance*100).toFixed(1)+"%・"+r.transferNP+" NP）",()=>{if(confirm("確定消耗師範？失敗不退還。"))act({type:"trainSkill",uid:u.uid,donorUid:d.uid,skill:transferName,mode,replace:replaceName});},locked||s.wallet.np<r.transferNP));}catch(e){enhance.append(node("p",e.message));}
   }else enhance.append(node("p","師範需先修練並裝備要傳授的技能。"));
  }
  row(train,btn("解僱武將（+"+r.dismissNP+" NP）",()=>{if(confirm("確定解僱？這張卡及其養成將消失。"))act({type:"dismiss",uid:u.uid});},locked||s.army.ids.includes(u.uid)));
  const savebox=box("存檔與研究",growth);savebox.append(choice([...STARTER_CHOICES.map(id=>[id,"開局："+cardById(id).name]),["tutorial","舊版練習隊"]],starterId,v=>{starterId=v;}));savebox.append(node("p","存於這台瀏覽器；匯出 JSON 可用於 headless／API。"));
  row(savebox,btn("匯出存檔",()=>download(s,"trustcat-campaign.json")),btn("匯入存檔",()=>{const v=prompt("貼上存檔 JSON");if(v===null)return;try{s=validateCampaign(JSON.parse(v));last=null;message="匯入成功";save();render();}catch(e){notice.textContent=e.message;}}),btn("開新存檔",()=>{if(confirm("確定重開？原有養成將清除，請先匯出。")){newSave(starterId);}}));
 }
 render();return {render};
}
