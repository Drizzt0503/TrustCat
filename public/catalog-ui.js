import {ELEMENTS,ATTRIBUTE} from "../data/campaign-v1.mjs";
import {FC2_SKILLS} from "../data/fc2-profile-v1.mjs";
import {cardById,unlocked,skillLevel,LEVEL_SKILLS} from "../src/progression-v1.mjs";
import {PLANNER_CATALOG,PROVENANCE_LABELS,catalogCards,catalogCard,blankPlan,validatePlan,memberFromCard,evaluatePlan} from "../src/catalog-planner-v1.mjs";
const unitTypes={infantry:"足輕",cavalry:"騎馬",ranged:"鐵砲"},statNames={火:"攻",地:"防",風:"速",水:"德",空:"策"},marks={J:"●",Z:"●",E:"△",C:"※"};
const orbLabel=values=>ELEMENTS.map(e=>e+" "+(values[e]??0)).join("／");
const node=(tag,label,cls)=>{const e=document.createElement(tag);if(label!==undefined)e.textContent=label;if(cls)e.className=cls;return e;};
const btn=(label,fn,disabled=false)=>{const b=node("button",label);b.type="button";b.onclick=fn;b.disabled=disabled;return b;};
const box=(title,parent)=>{const e=node("div",undefined,"campaignCard catalogCard");e.append(node("h3",title));parent.append(e);return e;};
const row=(parent,...items)=>{const e=node("div",undefined,"campaignRow");e.append(...items);parent.append(e);return e;};
const select=(label,options,value,change)=>{
 const el=node("select");el.setAttribute("aria-label",label);
 for(const [id,txt] of options){const o=node("option",txt);o.value=id;el.append(o);}
 el.value=value;el.onchange=()=>change(el.value);return el;
};
const input=(label,type,value,change)=>{const n=node("input");n.type=type;n.value=String(value);n.setAttribute("aria-label",label);n.onchange=()=>change(n.value);return n;};
const label=(txt,control)=>{const e=node("label",txt);e.append(control);return e;};
const skillRestriction=n=>{const r=n.restriction??{};return [r.types?"兵種："+r.types.map(t=>unitTypes[t]).join("／"):"",r.element?"擅長 "+r.element:"",n.captainOnly?"僅主將發動":""].filter(Boolean).join("；");};
export function mountCatalogUI({download}){
 let scope=null,plan=null,storageKey="",selected=null,planSelected=null,page=0,filters={},status="",transferName="",lastState=null,parent=null,detailTarget=null,plannerTarget=null,editorTarget=null;
 function load(s,key){
  if(scope===key)return;
  scope=key;storageKey="trustcat-catalog-plan-v1:"+key;plan=blankPlan();selected=null;planSelected=null;filters={};page=0;status="";transferName="";
  try{const v=localStorage.getItem(storageKey);if(v)plan=validatePlan(JSON.parse(v),s.rules);}catch{status="原目標隊伍讀取失敗，未變更遊戲存檔。";}
 }
 function persist(next){
  try{
   plan=validatePlan(next,lastState.rules);
   try{localStorage.setItem(storageKey,JSON.stringify(plan));status="目標規劃已儲存（未變更遊戲）。";}catch{status="瀏覽器無法儲存規劃，請匯出 JSON。";}
  }catch(e){status=e.message;}
  draw();
 }
 function mutate(fn){const next=JSON.parse(JSON.stringify(plan));fn(next);persist(next);}
 function add(cardId){
  const available=lastState.owned.filter(u=>u.cardId===cardId),best=available.slice().sort((a,b)=>Object.values(b.training).reduce((n,x)=>n+x,0)-Object.values(a.training).reduce((n,x)=>n+x,0))[0];
  const m=memberFromCard(lastState,cardId,best?.uid??null);
  const next=JSON.parse(JSON.stringify(plan));next.members.push(m);if(next.captain===null)next.captain=cardId;
  try{validatePlan(next,lastState.rules);planSelected=cardId;}catch{}
  persist(next);plannerTarget?.scrollIntoView({block:"start"});
 }
 function draw(){
  const s=lastState;parent.replaceChildren();detailTarget=null;plannerTarget=null;editorTarget=null;
  const title=box("武將圖鑑・養成規劃",parent);
  const owned=new Set(s.owned.map(u=>u.cardId));title.append(node("p","已收集 "+owned.size+" / "+PLANNER_CATALOG.cardCount+" 種卡號（持有 "+s.owned.length+" 張）；未持有也可建立目標。"),node("p","五輪值 ● 逐卡玩家資料觀測，△ 補缺推估，※ 抄錄異常修正。","meta"));
  title.append(node("p","目標隊伍獨立於實際隊伍與存檔，不會扣除資源、練技能或修改伺服器資料。","meta"),btn("前往目標隊伍",()=>plannerTarget?.scrollIntoView({block:"start"})));
  const notice=node("p",status,"catalogNotice");notice.setAttribute("role","status");title.append(notice);
  const listing=box("早期圖鑑",parent),listFilters=node("div",undefined,"catalogFilters");listing.append(listFilters);
  const search=input("姓名、原名、卡號","search",filters.query??"",v=>{filters.query=v;page=0;draw();});search.placeholder="例如 信長、1003";
  row(listFilters,label("搜尋武將",search),btn("搜尋",()=>{filters.query=search.value;page=0;draw();}));
  for(const [key,txt,opts] of [
   ["collection","收藏狀態",[["","全部"],["owned","已持有"],["missing","未持有"]]],
   ["rarity","稀有度",[["","全部"],...["極","稀","珍","普","寶"].map(x=>[x,x])]],
   ["element","擅長五輪",[["","全部"],...ELEMENTS.map(x=>[x,x])]],
   ["type","兵種",[["","全部"],...Object.entries(unitTypes)]]
  ])row(listFilters,label(txt,select(txt,opts,filters[key]??"",v=>{filters[key]=v;page=0;draw();})));
  row(listFilters,btn("清除篩選",()=>{filters={};page=0;draw();}));
  const cards=catalogCards(s,filters),perPage=20,maxPage=Math.max(0,Math.ceil(cards.length/perPage)-1);page=Math.max(0,Math.min(page,maxPage));
  const paging=()=>row(listing,node("span",cards.length+" 張符合｜第 "+(page+1)+"/"+(maxPage+1)+" 頁"),btn("上一頁",()=>{page--;draw();},page===0),btn("下一頁",()=>{page++;draw();},page===maxPage));
  paging();const list=node("div",undefined,"catalogGrid");listing.append(list);
  for(const c of cards.slice(page*perPage,(page+1)*perPage)){
   const item=node("div",undefined,"catalogTile");list.append(item);
   item.append(node("strong",c.rarity+"・"+c.name+" #"+c.id),node("p",(c.ownedCount?"已持有 "+c.ownedCount+" 張":"未持有")+"｜"+c.element+"・"+unitTypes[c.type]+"｜Cost "+c.cost));
   item.append(node("p","滿修 "+ELEMENTS.map(e=>statNames[e]+c.maxStats[e]+marks[c.maxEvidence[e]]).join(" "),"meta"));
   const planned=plan.members.some(m=>m.cardId===c.id),cost=plan.members.reduce((n,m)=>n+cardById(m.cardId).cost,0);
   const block=planned||plan.members.length>=5||cost+c.cost>10||plan.members.some(m=>cardById(m.cardId).name===c.name);
   row(item,btn("查看 #"+c.id,()=>{selected=c.id;draw();detailTarget?.scrollIntoView({block:"start"});}),btn(planned?"已在目標隊伍":"加入目標 #"+c.id,()=>add(c.id),block));
  }
  if(!cards.length)listing.append(node("p","沒有符合的武將。"));
  if(maxPage>0)paging();
  let detailPanel=null;
  if(selected){
   const d=catalogCard(selected,s),c=d.card;
   detailPanel=detailTarget=box(c.rarity+"・"+c.name+" #"+c.id+"｜"+c.taiwanName,parent);const panel=detailPanel;
   row(panel,btn("關閉武將詳情",()=>{selected=null;draw();}));
   panel.append(node("p","擅長 "+c.element+"｜"+unitTypes[c.type]+"｜"+c.job+"｜Cost "+c.cost+"｜已持有 "+d.owned.length+" 張｜單次抽卡 "+(d.drawProbability*100).toFixed(3)+"%"));
   const tableWrap=node("div",undefined,"catalogTableWrap"),t=node("table",undefined,"catalogTable"),thead=node("tr");tableWrap.append(t);t.append(thead);thead.append(node("th","等級"));
   for(const e of ELEMENTS)thead.append(node("th",e+"・"+statNames[e]));
   for(let lv=0;lv<=20;lv++){const tr=node("tr");tr.append(node("th","Lv"+lv));for(const e of ELEMENTS){const v=d.growth[e].levels[lv],td=node("td",v.value+" "+marks[v.evidence],v.evidence==="E"||v.evidence==="C"?"estimatedCell":"");td.setAttribute("title",PROVENANCE_LABELS[v.evidence]);td.setAttribute("aria-label",v.value+" "+PROVENANCE_LABELS[v.evidence]);tr.append(td);}t.append(tr);}
   panel.append(node("p","五輪原版資料 Lv0–20；● 逐卡玩家資料觀測、△ 成長模型補缺、※ 抄錄異常修正（後兩者為推估）。原版滿修五項不代表可同時練滿。","meta"),tableWrap);
   if(d.growth.火.source){const source=node("a","逐卡玩家 Wiki 存檔來源");source.href=d.growth.火.source;source.target="_blank";source.rel="noopener";panel.append(source);}
   const natives=box("原生技能與修練門檻",panel);
   for(const n of d.nativeSkills){
    const events=n.levelEvents?.map(e=>e.trainingElement+e.trainingLevel+" → 技能 Lv"+e.skillLevel+(e.relearn?"（再習得）":"")).join("／");
    natives.append(node("p",n.name+"｜"+(n.legacyOnly?"舊版記錄，現行不新授":n.status==="pending"?"未實作／條件待查":n.training||"門檻待查")+(events&&!n.legacyOnly?"｜"+events:"")+(n.captainOnly?"｜主將限定":"")+(n.transferable?"":"｜不可向此兵種／卡傳授")+"。"+n.description));
   }
   if(!d.nativeSkills.length)natives.append(node("p","尚未找到原生技能記錄。"));
   const trans=box("可傳授技能與來源武將",panel);
   trans.append(node("p","以下依現行兵種、擅長屬性與固有技能傳授限制篩選；不保證成功，師範需先習得、不能上陣，且會被消耗。"));
   if(!d.transfers.length)trans.append(node("p","目前沒有已知可傳授技能。"));else{
    if(!d.transfers.some(n=>n.name===transferName))transferName=d.transfers[0].name;
    trans.append(select("查詢傳授技能",d.transfers.map(n=>[n.name,n.name]),transferName,v=>{transferName=v;draw();}));
    const n=d.transfers.find(n=>n.name===transferName);trans.append(node("p",n.description+(skillRestriction(n)?"｜"+skillRestriction(n):"")+(n.partial?"｜部分係數待查":"")));
    const holders=s.owned.filter(u=>unlocked(u).includes(n.name));trans.append(node("p","已持有且已習得技能："+(holders.length?holders.map(u=>cardById(u.cardId).name+" #"+u.uid+" Lv"+skillLevel(u,n.name)+(s.army.ids.includes(u.uid)?"（上陣，不可做師範）":"")).join("、"):"無")));
    const details=node("details");details.append(node("summary","可原生習得的 "+n.mentors.length+" 張卡"));if(!n.mentors.length)details.append(node("p","現有卡池中尚無已確認原生師範，不一定可由新玩家取得。"));for(const m of n.mentors)details.append(node("p",m.rarity+"・"+m.name+" #"+m.cardId+"｜"+m.training));trans.append(details);
   }
  }
  const planner=plannerTarget=box("目標隊伍",parent),report=evaluatePlan(s,plan);
  row(planner,label("規劃名稱",input("規劃名稱","text",plan.name,v=>mutate(p=>{p.name=v.trim().slice(0,80);}))),label("目標陣型",select("目標陣型",PLANNER_CATALOG.formations.map(f=>[f.id,f.name]),plan.formation,v=>mutate(p=>{p.formation=v;}))));
  planner.append(node("p",report.summary.count+"/5 名｜Cost "+report.cost+"/10｜缺少 "+report.summary.missingCopies+" 種卡｜尚需修練 "+report.summary.trainingLevels+" 級｜總器量尚需增加 "+report.summary.capacityRequired));
  planner.append(node("p","預計修練耗玉："+orbLabel(report.summary.orbs)),node("p","按目前玉存量仍缺："+orbLabel(report.summary.shortfall)),node("p","修練完成可得 "+report.summary.trainingNP+" NP；不含抽卡、建設、器量及技能強化／傳授的機率性成本。","meta"));
  row(planner,btn("從目前出戰隊伍建立規劃",()=>{if(plan.members.length&&!confirm("取代目前目標規劃？不影響實際隊伍。"))return;const next=blankPlan();next.name=plan.name;next.formation=s.army.formation;next.members=s.army.ids.map(id=>{const u=s.owned.find(x=>x.uid===id);return memberFromCard(s,u.cardId,u.uid);});next.captain=s.owned.find(u=>u.uid===s.army.captain).cardId;planSelected=next.captain;persist(next);}),btn("匯出目標規劃",()=>download(plan,"trustcat-team-plan.json")),btn("匯入目標規劃",()=>{const raw=prompt("貼上目標規劃 JSON（不會匯入遊戲存檔）");if(raw!==null)try{persist(JSON.parse(raw));}catch(e){status=e.message;draw();}}),btn("清空目標規劃",()=>{if(confirm("清空目標規劃？實際隊伍不變。")){planSelected=null;persist(blankPlan());}},!plan.members.length));
  for(const m of plan.members){
   const c=cardById(m.cardId),r=report.members.find(x=>x.cardId===m.cardId),i=plan.members.indexOf(m);
   row(planner,node("strong",(m.cardId===plan.captain?"♛ ":"")+c.name+" #"+c.id+"｜Cost "+c.cost+"｜"+(r.ownedCount?"已持有":"未持有")),btn("編輯目標 #"+c.id,()=>{planSelected=c.id;draw();editorTarget?.scrollIntoView({block:"start"});}),btn("主將",()=>mutate(p=>{p.captain=c.id;}),plan.captain===c.id),btn("↑",()=>mutate(p=>{[p.members[i-1],p.members[i]]=[p.members[i],p.members[i-1]];}),i===0),btn("↓",()=>mutate(p=>{[p.members[i+1],p.members[i]]=[p.members[i],p.members[i+1]];}),i===plan.members.length-1),btn("移除 #"+c.id,()=>mutate(p=>{p.members=p.members.filter(x=>x.cardId!==c.id);if(p.captain===c.id)p.captain=p.members[0]?.cardId??null;if(planSelected===c.id)planSelected=p.members[0]?.cardId??null;})));
  }
  if(!plan.members.length)planner.append(node("p","從上方圖鑑加入武將，或者從目前出戰隊伍建立規劃。"));
  if(!plan.members.some(m=>m.cardId===planSelected))planSelected=plan.members[0]?.cardId??null;
  if(planSelected){
   const m=plan.members.find(m=>m.cardId===planSelected),c=cardById(m.cardId),r=report.members.find(x=>x.cardId===m.cardId),d=catalogCard(c.id,s),editor=editorTarget=box("編輯目標・"+c.name+" #"+c.id,planner);
   const update=fn=>mutate(p=>fn(p.members.find(x=>x.cardId===c.id)));
   const options=[["","從零規劃"],...d.owned.map(u=>[u.uid,u.uid+"｜修練 "+Object.values(u.training).reduce((a,b)=>a+b,0)+"/"+u.capacity])];
   if(m.ownedUid&&!d.owned.some(u=>u.uid===m.ownedUid))options.push([m.ownedUid,m.ownedUid+"（已不存在）"]);
   editor.append(label("養成基準卡",select("養成基準卡",options,m.ownedUid??"",v=>update(x=>{x.ownedUid=v||null;}))));
   row(editor,btn("以基準卡現況重設目標",()=>{if(confirm("重設此武將的目標修練及技能？"))update(x=>Object.assign(x,memberFromCard(s,c.id,r.ownedUid)));}));
   const levelGrid=node("div",undefined,"catalogLevelGrid");editor.append(levelGrid);
   for(const e of ELEMENTS){const control=input("目標 "+e,"number",m.training[e],v=>update(x=>{x.training[e]=Number(v);if(s.rules.specialtyLimit&&e!==c.element)x.training[c.element]=Math.max(x.training[c.element],Number(v));}));
    control.min="0";control.max=String(s.rules.maxTraining);control.step="1";
    const group=node("div",undefined,"catalogTile");group.append(label(e+"（"+statNames[e]+"）目標 Lv",control),node("p","現 Lv"+r.currentTraining[e]+" → Lv"+r.effectiveTarget[e]+"｜能力 "+r.stats[ATTRIBUTE[e]]+" "+marks[r.growthEvidence[e]]+"｜尚需 "+r.remainingLevels[e]+" 級","meta"));levelGrid.append(group);
   }
   editor.append(node("p","目標五輪基於現行規則。"+(s.rules.specialtyLimit?"其他五輪不得超過擅長屬性，提高其他五輪時會同步提高擅長屬性。":""),"meta"),node("p","能力預覽："+(r.growthProfile==="fc2-archive-v1"?"FC2 成長資料（含補缺推估）":"舊版估計成長"),"meta"),node("p","器量 "+r.capacity.required+"/"+r.capacity.current+"（最大 "+r.capacity.max+"）；此卡耗玉："+orbLabel(r.orbs)));
   for(const f of r.facilities)editor.append(node("p",f.element+" 修練場上限 "+f.currentCap+"；目標需設施 Lv"+f.requiredFacilityLevel,"meta"));
   editor.append(node("h4","永久技能目標 "+m.skillGoals.length+"/10 · Active "+m.active.length+"/3"),node("p","預計技能庫 "+r.book.projected.length+"/10（已習得與達標後原生技能不能刪除）；本頁只編輯目標。"));
   if(r.book.nativeAtTarget.length)editor.append(node("p","達標可原生習得："+r.book.nativeAtTarget.join("、"),"meta"));
   for(const g of r.skills){
    const line=row(editor,node("strong",g.name+"｜"+g.status+"｜已習得 Lv"+g.currentLevel+"／原生目標 Lv"+g.nativeLevel),label("目標等級",select(g.name+" 目標技能等級",Array.from({length:LEVEL_SKILLS.includes(g.name)?5:1},(_,j)=>[String(j+1),"Lv"+(j+1)]),String(g.desired),v=>update(x=>{x.skillGoals.find(y=>y.name===g.name).level=Number(v);}))),btn(g.active?"移出 Active":"加入 Active",()=>update(x=>{x.active=g.active?x.active.filter(n=>n!==g.name):[...x.active,g.name];}),!g.active&&m.active.length>=3),btn("移除技能目標",()=>update(x=>{x.skillGoals=x.skillGoals.filter(y=>y.name!==g.name);x.active=x.active.filter(n=>n!==g.name);})));
    if(g.heldMentors.length)line.append(node("span","可用已習得師範 "+g.heldMentors.length+" 名（強化相符 "+g.strengtheningMentors.length+"）","meta"));
    if(g.transferExample)line.append(node("span","以現有師範 #"+g.transferExample.uid+" 傳授可得 Lv"+g.transferExample.level+"，機率 "+(g.transferExample.chance*100).toFixed(1)+"%（估值）","meta"));
    if(g.missingNative.length)line.append(node("span","未達原生門檻 "+g.missingNative.map(([e,l])=>e+l).join("／"),"meta"));
    if(g.captainWarning)line.append(node("span","此技能限定主將","meta"));
   }
   const candidateNames=new Set([...d.nativeSkills.filter(n=>!n.legacyOnly&&n.status!=="pending").map(n=>n.name),...d.transfers.filter(n=>n.mentors.length||s.owned.some(u=>unlocked(u).includes(n.name))).map(n=>n.name),...r.book.existing]);
   const available=[...candidateNames].filter(n=>!m.skillGoals.some(g=>g.name===n)&&FC2_SKILLS[n]?.trigger!=="pending");
   if(available.length){const picker=select("新增技能目標",available.map(n=>[n,n]),available[0],()=>{});row(editor,picker,btn("加入技能目標",()=>update(x=>{x.skillGoals.push({name:picker.value,level:1});}),m.skillGoals.length>=10));}
   for(const w of r.warnings)editor.append(node("p",w,"catalogWarning"));
  }
  planner.append(node("p",report.note,"meta"));
 }
 return {render(s,root,key){load(s,key);lastState=s;parent=root;draw();}};
}
