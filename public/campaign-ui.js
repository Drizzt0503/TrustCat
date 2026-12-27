import {CAMPAIGN_NAME,FACTIONS,LANES,ELEMENTS,ATTRIBUTE} from "../data/campaign-v1.mjs";
import {FORMATIONS} from "../data/cards.mjs";
import {createCampaign,validateCampaign,campaignStep,sortieRice,campaignScenario} from "../src/campaign-v1.mjs";
import {cardById,unlocked,sumTraining,trainingCost,trainingRequirement,effectiveStats,meritRank} from "../src/progression-v1.mjs";
const node=(tag,label,cls)=>{const e=document.createElement(tag);if(label!==undefined)e.textContent=label;if(cls)e.className=cls;return e;};
const btn=(label,fn,disabled=false)=>{const b=node("button",label);b.type="button";b.onclick=fn;b.disabled=disabled;return b;};
const box=(title,parent)=>{const e=node("div",undefined,"campaignCard");e.append(node("h3",title));parent.append(e);return e;};
const row=(parent,...items)=>{const e=node("div",undefined,"campaignRow");e.append(...items);parent.append(e);return e;};
export function mountCampaignUI({replay,download}){
 const pane=document.getElementById("campaignPane"),growth=document.getElementById("growthPane"),wallet=document.getElementById("campaignWallet"),notice=document.getElementById("campaignNotice");
 const key="trustcat-campaign-v1";let s,selection="u1",last=null,message="";
 try{const raw=localStorage.getItem(key);s=raw?validateCampaign(JSON.parse(raw)):createCampaign({seed:Math.floor(Math.random()*4294967296)});}catch(e){s=createCampaign();message="舊存檔無法讀取，已開啟新局（"+e.message+"）。";}
 function save(){try{localStorage.setItem(key,JSON.stringify(s));}catch{message+="（瀏覽器無法儲存，請匯出存檔）";}}
 function act(a,animate=false){try{const z=campaignStep(s,a,{trace:animate});s=z.state;message=z.event;if(z.battle){last=animate?z.battle:null;}save();render();if(animate&&z.battle)replay(z.battle.scenario,z.battle.result);}catch(e){message=e.message;notice.textContent=message;}}
 function cardLabel(u){const c=cardById(u.cardId);return c.rarity+"・"+c.name+"  Cost "+c.cost;}
 function render(){
  const c=s.campaign,r=s.rules,locked=!!s.sortie;
  wallet.textContent="糧 "+s.wallet.rice+"　NP "+s.wallet.np+"　福籤 "+s.wallet.tickets+"　"+ELEMENTS.map(e=>e+" "+s.wallet.orbs[e]).join("　");
  notice.textContent=message;
  pane.replaceChildren();growth.replaceChildren();
  const header=box(CAMPAIGN_NAME+" · 第 "+c.number+" 次合戰",pane);
  header.append(node("p","第 "+c.day+" / "+r.maxDays+" 日 ｜ "+(c.faction?FACTIONS[c.faction]:"未選陣營")+" ｜ 戰功 "+c.points+" ｜ "+s.stats.wins+" 勝 "+s.stats.losses+" 敗 "+s.stats.draws+" 和"));
  header.append(node("p","單人模擬合戰：NPC 與友軍在結算時自動推進三路。每次出征連戰，直到敗北、和局、資源不足或達連勝上限。"));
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
  row(recruit,btn("抽 1 張",()=>act({type:"draw",count:1}),locked||s.wallet.np<r.normalDrawCost),btn("抽 10 張",()=>act({type:"draw",count:10}),locked||s.wallet.np<10*r.normalDrawCost),btn("使用福籤",()=>act({type:"draw",pool:"ticket"}),locked||s.wallet.tickets<1));
  const lineup=box("隊伍編成（最多五名、Cost ≤10）",growth);const formation=node("select");for(const [id,f] of Object.entries(FORMATIONS)){const o=node("option",f.name);o.value=id;formation.append(o);}formation.value=s.army.formation;formation.disabled=locked;formation.onchange=()=>act({type:"setArmy",...s.army,formation:formation.value});lineup.append(formation,node("p","Cost "+s.army.ids.reduce((n,id)=>n+cardById(s.owned.find(u=>u.uid===id).cardId).cost,0)+" / 10"));
  const setArmy=(ids,captain)=>act({type:"setArmy",ids,captain,formation:s.army.formation});
  for(const id of s.army.ids){const u=s.owned.find(x=>x.uid===id);row(lineup,node("span",cardLabel(u)+(id===s.army.captain?" ♛":"")),btn("主將",()=>setArmy(s.army.ids,id),locked||id===s.army.captain),btn("撤下",()=>{const ids=s.army.ids.filter(x=>x!==id);setArmy(ids,id===s.army.captain?ids[0]:s.army.captain);},locked||s.army.ids.length===1));}
  const train=box("持有武將・五輪修練 ("+s.owned.length+" / "+r.maxOwned+")",growth),select=node("select");
  for(const u of s.owned){const o=node("option",cardLabel(u)+" #"+u.uid+(s.army.ids.includes(u.uid)?"｜上陣":""));o.value=u.uid;select.append(o);}if(!s.owned.some(u=>u.uid===selection))selection=s.owned[0].uid;select.value=selection;select.onchange=()=>{selection=select.value;render();};train.append(select);
  const u=s.owned.find(x=>x.uid===selection),card=cardById(u.cardId),stats=effectiveStats(u,r);train.append(node("h3",cardLabel(u)),node("p","兵力 "+u.hp+"/1000 · 功勳 "+u.merit+"（"+meritRank(u.merit)[1]+"）· 修練 "+sumTraining(u)+"/"+u.capacity));
  row(train,btn("加入隊伍",()=>setArmy([...s.army.ids,u.uid],s.army.captain),locked||s.army.ids.length>=5||s.army.ids.includes(u.uid)),btn("個別補兵",()=>act({type:"rest",uid:u.uid}),locked||u.hp===1000));
  for(const e of ELEMENTS){const cost=trainingCost(s,u,e),next=stats[ATTRIBUTE[e]];row(train,node("strong",e+" Lv."+u.training[e]+"/"+r.maxTraining+"　能力 "+next+" (初始 "+card[ATTRIBUTE[e]]+")"),btn("修練 +1（"+cost+" 玉）",()=>act({type:"train",uid:u.uid,element:e}),locked||s.wallet.orbs[e]<cost||u.training[e]>=r.maxTraining||sumTraining(u)>=u.capacity));}
  train.append(node("h4","技能（最多裝備 3 個）"));const learned=unlocked(u);for(const k of card.learnableSkills){const ready=learned.includes(k.name),label=node("label",undefined,"campaignSkill"),input=node("input");input.type="checkbox";input.checked=u.skills.includes(k.name);input.disabled=locked||!ready||(!input.checked&&u.skills.length===3);input.onchange=()=>act({type:"equip",uid:u.uid,skills:input.checked?[...u.skills,k.name]:u.skills.filter(x=>x!==k.name)});label.append(input,node("span",k.name+" · "+(trainingRequirement(k)?k.training:"條件未確認")+(ready?" · 已習得":" · 未習得／未實作")));train.append(label);}
  const duplicate=s.owned.find(x=>x.uid!==u.uid&&x.cardId===u.cardId&&!s.army.ids.includes(x.uid)&&sumTraining(x)===0&&x.merit===0&&x.capacity===r.initialCapacity);
  if(duplicate)row(train,btn("消耗同卡 "+duplicate.uid+" + "+r.capacityNP+" NP，擴充容量",()=>{if(confirm("確定消耗這張重複卡？"))act({type:"expandCapacity",uid:u.uid,duplicateUid:duplicate.uid});},locked||u.capacity>=r.maxCapacity||s.wallet.np<r.capacityNP));
  const savebox=box("存檔與研究",growth);savebox.append(node("p","存於這台瀏覽器；匯出 JSON 可用於 headless／API。"));
  row(savebox,btn("匯出存檔",()=>download(s,"trustcat-campaign.json")),btn("匯入存檔",()=>{const v=prompt("貼上存檔 JSON");if(v===null)return;try{s=validateCampaign(JSON.parse(v));last=null;message="匯入成功";save();render();}catch(e){notice.textContent=e.message;}}),btn("開新存檔",()=>{if(confirm("確定重開？原有養成將清除，請先匯出。")){s=createCampaign({seed:Math.floor(Math.random()*4294967296)});last=null;message="新遊戲開始";save();render();}}));
 }
 render();return {render};
}
