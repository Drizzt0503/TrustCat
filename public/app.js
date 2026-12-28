import {SKILL_AUDIT_SOURCES} from "../data/skill-audit-v1.mjs";
import {FC2_SKILLS as SKILLS,FC2_PROFILE as SKILL_EFFECT_PROFILE,FC2_CARDS as CARDS,FC2_CATALOG as CATALOG_SUMMARY} from "../data/fc2-profile-v1.mjs";
import {runExperiment} from "../src/experiments-v1.mjs";
import {isoBattleMarkup} from "./iso-battle.js";
import {mountCampaignUI} from "./campaign-ui.js";
import {TYPES,FORMATIONS,ENEMIES,DEFAULT_TEAM,SOURCES} from "../data/cards.mjs";
import {CARDS_V3 as LEGACY_CARDS,MAPS_V3 as MAPS} from "../data/catalog-v3.mjs";
import {SKILLS_V3 as LEGACY_SKILLS} from "../data/skills-v3.mjs";
import {BALANCE_SOURCES,SKILL_EVIDENCE,PLAYER_PROFILE,PROTOTYPE_PROFILE} from "../data/player-balance-v1.mjs";
import {simulateV2,batchV2} from "../src/v2.mjs";
import {makeScenarioV3 as makeScenario,simulateV3,batchV3} from "../src/v3.mjs";
let experimentBaseline=null;
const simulateBattle=(s,o)=>s.version===2?simulateV2(s,o):simulateV3(s,o),batchBattle=(s,o)=>s.version===2?batchV2(s,o):batchV3(s,o);
const $=id=>document.getElementById(id),elem=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const lookup=id=>CARDS.find(c=>c.id===id),costOf=ids=>ids.reduce((n,id)=>n+lookup(id).cost,0);
let mode="campaign",battleView="iso";
let team=[...DEFAULT_TEAM],captain=team[0],loadouts={},placements={},stationId=null,detailId=null,result=null,lastResult=null,battleScenario=null,index=0,timer=null,counted=false,busy=false,record={wins:0,losses:0,draws:0};
try{const saved=JSON.parse(localStorage.getItem("trustcat-v5-record")??"null");if(saved)record=saved;}catch{}
function drawRecord(){$("record").textContent="戰績 "+record.wins+"勝 "+record.losses+"敗 "+record.draws+"和";}drawRecord();
function say(t,error=false){$("message").textContent=t;$("message").classList.toggle("error",error);}
function face(c){const el=elem("div","face");const color={"火":"#d58d69","地":"#b0a97c","風":"#a7c0ab","水":"#92b9d4","空":"#d2b7dc"}[c.element]??"#c8c6b0";el.innerHTML='<svg viewBox="0 0 64 54" aria-hidden="true"><path d="M10 23 7 3 25 15 Q32 12 39 15 L57 3 54 23 Q63 46 45 51 Q32 54 19 51 Q1 46 10 23Z" fill="'+color+'" stroke="#202b27" stroke-width="2"/><path d="M9 25 Q32 13 55 25 L52 32 Q32 23 12 32Z" fill="#25332f"/><path d="M15 32 23 34 M41 34 49 32" stroke="#26312a" stroke-width="2.8" stroke-linecap="round"/><path d="M30 40 34 40 32 43Z" fill="#37433b"/><path d="M26 45 Q29 48 32 44 Q35 48 38 45" fill="none" stroke="#37433b" stroke-width="1.5" stroke-linecap="round"/><circle cx="32" cy="22" r="4" fill="#e2c079"/></svg>';return el;}
function button(t,fn,cls=""){const b=elem("button",cls,t);b.type="button";b.onclick=fn;return b;}
function choices(select,arr){for(const [value,label] of arr){const o=elem("option","",label);o.value=value;select.append(o);}}
choices($("stage"),ENEMIES.map((e,i)=>[i,e.name]));choices($("map"),Object.entries(MAPS).map(([id,m])=>[id,m.name]));choices($("formation"),Object.entries(FORMATIONS).map(([id,f])=>[id,f.name]));$("formation").value="defense";
function current(){const s=makeScenario({team,captain,enemy:Number($("stage").value),formation:$("formation").value,balanceProfile:$("balanceProfile").value,...($("balanceProfile").value===PLAYER_PROFILE?{skillEffectProfile:SKILL_EFFECT_PROFILE}:{}),map:$("map").value||undefined,weather:$("weather").value,loadouts});for(const u of s.teams[0].units)if(placements[u.cardId])Object.assign(u,placements[u.cardId]);return s;}
function resetPositions(){placements={};stationId=null;}
function renderDeployment(){
 const grid=$("setupBoard");grid.replaceChildren();
 if(!team.length){grid.append(elem("p","","加入武將後可以配置站位。"));return;}
 const s=current(),b=s.board;grid.style.gridTemplateColumns="repeat("+b.width+",minmax(0,1fr))";
 const us=s.teams.flatMap((t,side)=>t.units.map(u=>({...u,side,hp:u.maxHp})));
 for(let y=0;y<b.height;y++)for(let x=0;x<b.width;x++){
  const u=us.find(u=>u.x===x&&u.y===y),kind=b.tiles.find(t=>t.x===x&&t.y===y)?.kind??"";
  const c=elem("button","cell "+kind+(x<=2&&kind!=="blocked"?" deploy":"")+(u?.cardId===stationId&&u?.side===0?" selected":""));c.type="button";
  c.setAttribute("aria-label",u?(u.side?"敵方 ":"我方 ")+u.name:"座標 "+x+","+y);
  if(u){const t=elem("div","token "+(u.side?"red":""));t.append(face(u),elem("b","",(u.captain?"♛":"")+u.name));c.append(t);}
  c.disabled=kind==="blocked"||x>2||u?.side===1;
  c.onclick=()=>{
   if(!stationId){if(u?.side===0)stationId=u.cardId;renderDeployment();return;}
   const selected=s.teams[0].units.find(z=>z.cardId===stationId);
   if(u?.id===selected.id){stationId=null;renderDeployment();return;}
   if(u?.side===0)placements[u.cardId]={x:selected.x,y:selected.y};
   placements[stationId]={x,y};stationId=null;renderDeployment();syncJSON();say("已更新站位，可用相同 seed 重新挑戰。");
  };
  grid.append(c);
 }
 $("stationHint").textContent=stationId?"已選擇 "+lookup(stationId).name+" · 點選目的格":"請選擇我方武將。";
}
function syncJSON(){try{$("scenario").value=JSON.stringify(current(),null,2);}catch{}}
function pct(n){return (100*n).toFixed(1)+"%";}
function enemyInfo(){const e=ENEMIES[Number($("stage").value)];$("enemy").textContent=e.name+"｜"+MAPS[$("map").value||e.map].name+"｜敵方 "+e.ids.map(id=>lookup(id).name).join("、")+"｜Cost "+costOf(e.ids);}
function renderTeam(){
 $("cost").textContent="Cost "+costOf(team)+" / 10";
 $("team").replaceChildren();
 for(let i=0;i<5;i++){
  const order=captain?[captain,...team.filter(t=>t!==captain)]:team; const id=order[i],c=lookup(id);const slot=elem("div","slot"+(!c?" empty":captain===id?" captain":""));
  if(!c){slot.append(elem("span","","＋ 空位"));$("team").append(slot);continue;}
  const f=face(c);f.onclick=()=>showDetails(id);slot.append(f,elem("b","",(captain===id?"♛ ":"")+c.name),elem("span","meta",c.element+" · "+TYPES[c.type].name+" · "+c.cost+" · #"+c.id));
  const row=elem("div","buttons");const cap=button(captain===id?"主將":"設主將",()=>{captain=id;resetPositions();renderSetup();});cap.disabled=captain===id;const del=button("移除",()=>remove(id));row.append(cap,del,button("技能",()=>showDetails(id)));slot.append(row);$("team").append(slot);
 }
 $("fight").disabled=!team.length||costOf(team)>10||busy;
}
function remove(id){team=team.filter(x=>x!==id);resetPositions();if(captain===id)captain=team[0];if(detailId===id)closeDetails();renderSetup();say("已移除 "+lookup(id).name);}
function add(id){if(team.includes(id))return;if(team.length>=5){say("隊伍已滿，先移除一名。",true);return;}if(costOf(team)+lookup(id).cost>10){say("超過 Cost 10，請先移除其他武將。",true);return;}team.push(id);captain??=id;resetPositions();renderSetup();say("已加入 "+lookup(id).name);}
let rosterPage=0;
const PAGE_SIZE=24;
function rosterMatches(c){
 const q=$("searchCard").value.trim().toLowerCase();
 return (!q||[c.name,c.taiwanName,c.japanName,c.id].some(x=>x.toLowerCase().includes(q)))&&
 ($("filter").value==="all"||c.type===$("filter").value)&&
 ($("rarityFilter").value==="all"||c.rarity===$("rarityFilter").value)&&
 ($("elementFilter").value==="all"||c.element===$("elementFilter").value)&&
 ($("skillFilter").value==="all"||($("skillFilter").value==="playable"?c.availableSkills.length>0:c.availableSkills.length===0||c.learnableSkills.some(s=>s.status==="pending")));
}
function renderRoster(){
 const by=$("sortCards").value;
 const list=CARDS.filter(rosterMatches).sort((a,b)=>(by==="id"?0:by==="cost"?a.cost-b.cost:b[by]-a[by])||Number(a.id)-Number(b.id));
 const pages=Math.max(1,Math.ceil(list.length/PAGE_SIZE));rosterPage=Math.min(rosterPage,pages-1);
 $("rosterCount").textContent="· "+CARDS.length+" 張";
 $("catalogCoverage").textContent=CATALOG_SUMMARY.cardsWithKnownSkills+" 張有技能資料 · "+CATALOG_SUMMARY.cardsWithPlayableSkills+" 張有可用技能 · "+CATALOG_SUMMARY.skillsImplemented+" / "+CATALOG_SUMMARY.distinctKnownSkills+" 種技能可執行（"+CATALOG_SUMMARY.skillsPartial+" 種部分實作）。非最終版全集。";
 $("rosterPage").textContent=list.length?"符合 "+list.length+" 張 · 第 "+(rosterPage+1)+" / "+pages+" 頁":"沒有符合的武將";
 $("rosterPrev").disabled=rosterPage===0;$("rosterNext").disabled=rosterPage>=pages-1;
 $("roster").replaceChildren();
 for(const c of list.slice(rosterPage*PAGE_SIZE,(rosterPage+1)*PAGE_SIZE)){
  const card=elem("article","card"+(team.includes(c.id)?" inTeam":""));const top=elem("div","cardTop"),title=elem("div");title.append(elem("div","name",c.name),elem("div","meta","#"+c.id+" · "+c.rarity+" · "+c.element+" · "+TYPES[c.type].name+" · "+c.cost));top.append(face(c),title);card.append(top);
  const pent=elem("div","pent");for(const [k,l] of [["attack","攻"],["defense","防"],["speed","速"],["virtue","德"],["strategy","策"]]){const n=elem("span","",l);n.append(elem("b","",c[k]));pent.append(n);}card.append(pent,elem("div","skills",c.availableSkills.length?c.availableSkills.join(" · "):c.learnableSkills.length?"技能待實作（可普攻）":"技能待考證（可普攻）"));
  const bs=elem("div","cardButtons"),joined=team.includes(c.id);bs.append(button("詳情",()=>showDetails(c.id)),button(joined?"移除":"加入",()=>joined?remove(c.id):add(c.id)));card.append(bs);$("roster").append(card);
 }
}
function renderSetup(){renderTeam();renderRoster();enemyInfo();renderDeployment();syncJSON();}
function closeDetails(){detailId=null;$("detailPanel").hidden=true;}
function showDetails(id){
 detailId=id;const c=lookup(id),chosen=loadouts[id]??c.skills;
 $("detailName").textContent=c.name+" · #"+c.id+" · "+c.rarity+" "+c.element+" · Cost "+c.cost;
 $("detailStats").textContent=[c.taiwanName,c.job].filter(Boolean).join(" · ")+"｜ 攻 "+c.attack+" / 防 "+c.defense+" / 速 "+c.speed+" / 德 "+c.virtue+" / 策 "+c.strategy;
 const container=$("detailSkills");container.replaceChildren();
 container.append(elem("p","", "已選 "+chosen.length+" / 3。可在已實作技能中自由配置；修練等級僅供查閱。數值與技能效果為研究原型。"));
 for(const info of c.learnableSkills){
  const n=info.name,row=elem("div","skillRow"),input=elem("input");const isPlayer=$("balanceProfile").value===PLAYER_PROFILE,definition=(isPlayer?SKILLS:LEGACY_SKILLS)[n];input.type="checkbox";input.checked=chosen.includes(n);input.disabled=!definition||definition.trigger==="pending"||(isPlayer?!c.availableSkills.includes(n):!LEGACY_CARDS.find(x=>x.id===id)?.availableSkills.includes(n));input.setAttribute("aria-label",n);
  input.onchange=()=>{
   const v=new Set(loadouts[id]??c.skills);
   if(input.checked&&v.size>=3){input.checked=false;say("最多配置 3 個技能。",true);return;}
   if(input.checked)v.add(n);else v.delete(n);
   loadouts[id]=[...v];syncJSON();say("已更新 "+c.name+" 的技能配置。");showDetails(id);
  };
  const label=elem("label"),desc=elem("div");label.append(input,elem("strong","",n));
  const status=info.legacyOnly&&isPlayer?"舊資料異議（FC2 不再原生習得）":!definition||definition.trigger==="pending"?"待實作":definition.partial?"部分實作":"可用";
  desc.append(label,elem("p","",(info.training?"修練 "+info.training+" · ":"")+status+" · "+(definition?.desc??"尚未建立可信的戰鬥行為定義。")));
  for(const [key,title] of [[info.source,"習得來源"],[definition?.source,"效果來源"]]){const url=title==="習得來源"&&info.sourceUrl?info.sourceUrl:key==="fc2-2013-player-bonuses"?"https://web.archive.org/web/20170409131949id_/http://nobunyagafb.wiki.fc2.com/wiki/%E7%89%B9%E6%8A%80%E5%8A%A0%E6%88%90":key==="early2012-guide"?"https://papipo.pixnet.net/blog/posts/8024582207":SOURCES[key]??SKILL_AUDIT_SOURCES[key];if(url){const a=elem("a","sourceLink",title);a.href=url;a.target="_blank";a.rel="noopener";desc.append(a);}}
  if(isPlayer&&definition){const meta=elem("p","meta","行動重量 "+definition.weight+(definition.chance!==undefined?" · 基礎發動 "+pct(definition.chance):"")+"（來源見下）");desc.append(meta);
   const changes=SKILL_EVIDENCE[n]??[];if(changes.length){const details=elem("details","skillEvidence"),summary=elem("summary","","舊玩家推估基線（與新版效果校訂分開） · "+changes.length+" 項");details.append(summary);const names={"player-fit":"玩家擬合／驗證","player-estimate":"玩家數值","qualitative-prior":"定性資料轉估值","prior":"未測暫定"};
   for(const c of changes){const line=elem("p","meta",c.field+" = "+JSON.stringify(c.value)+" · "+names[c.kind]+(c.note?" · "+c.note:""));const link=BALANCE_SOURCES[c.source];if(link){const anchor=elem("a","sourceLink"," 查來源");anchor.href=link;anchor.target="_blank";anchor.rel="noopener";line.append(anchor);}details.append(line);}
   desc.append(details);}
  }
  row.append(desc);container.append(row);
 }
 if(!c.learnableSkills.length)container.append(elem("p","", "這張卡的初始五維與 Cost 已核對；原版技能尚缺來源，暫時只進行普通攻擊。"));
 $("detailPanel").hidden=false;$("detailPanel").scrollIntoView({block:"start",behavior:"smooth"});
}

function seed(){const str=$("seed").value;return str===""?Math.floor(Math.random()*4294967296):Number(str);}
function name(id){return battleScenario?.teams.flatMap(t=>t.units).find(u=>u.id===id)?.name??id??"";}
const statusLabels={hidden:"伏兵",confused:"混亂",charmed:"籠絡",taunted:"挑釁",guardVulnerable:"護衛弱化",attack:"攻",defense:"防",speed:"速",virtue:"德",strategy:"策",move:"移動",accuracy:"命中",evasion:"迴避",healing:"治療"};
const labelEffect=n=>statusLabels[n]??n;
function describe(e){
 if(!e)return "部隊就位。";
 const a=name(e.actor),t=name(e.target);
 switch(e.kind){case"round":return "第 "+e.round+" 回合";case"move":return a+" 移動";case"ultimate":return a+" 與 "+name(e.linker)+" 發動五輪奧義【"+e.skill+"】";case"skill":return a+" 發動【"+e.skill+"】";case"attack":return a+" → "+t+"　"+(e.critical?"暴擊！ ":"")+"-"+e.amount;case"magic":return a+" 術攻 "+t+"　-"+e.amount;case"heal":return a+" 治療 "+t+"　+"+e.amount;case"intercept":return a+" 替 "+t+" 擋下攻擊";case"buff":return (t||a)+" 強化 "+(e.fields??[]).map(labelEffect).join("、");case"debuff":return t+" 弱化 "+(e.fields??[]).map(labelEffect).join("、");case"status":return t+" 陷入／進入【"+labelEffect(e.status)+"】";case"dispel":return t+" 解除 "+(e.removed??[]).map(labelEffect).join("、");case"expire":return a+" 的 "+(e.status?labelEffect(e.status):(e.fields??[]).map(labelEffect).join("、"))+" 到期";case"resist":return a+" 抵抗 "+labelEffect(e.status);case"reaction":return a+" 反應【"+e.skill+"】";case"miss":return t+" 閃避了 "+a+" 的攻擊";case"ko":return a+" 退場！";case"wait":return a+" 等待";case"end":if(e.reason==="survivor_advantage")return e.winner===0?"勝利！存活武將較多":"戰敗：敵方存活武將較多";return e.winner===0?"勝利！敵方主將退場":e.winner===1?"戰敗！我方主將退場":"平手 · 回合上限";default:return e.kind;}
}
function flatBoard(state,board,active){
 const grid=$("board");grid.style.gridTemplateColumns="repeat("+board.width+",minmax(0,1fr))";grid.replaceChildren();
 for(let y=0;y<board.height;y++)for(let x=0;x<board.width;x++){
  const at=state.filter(u=>u.x===x&&u.y===y),u=at.find(u=>u.hp>0)??at[0],kind=board.tiles.find(t=>t.x===x&&t.y===y)?.kind??"";
  const c=elem("div","cell "+kind+(u?.id===active?" active":""));if(u){const tk=elem("div","token "+(u.side?"red":"")+(u.hp?"":" dead"));tk.append(face(u),elem("b","",(u.captain?"♛":"")+u.name));const hp=elem("div","hp"),i=elem("i");i.style.width=(100*u.hp/u.maxHp)+"%";hp.append(i);tk.append(hp,elem("small","",u.hp+"/"+u.maxHp));const labels=[...Object.keys(u.statuses??{}).map(labelEffect),...(Array.isArray(u.buffs)?[...new Set(u.buffs.map(m=>labelEffect(m.stat)))]:[])];if(labels.length)tk.append(elem("small","effectBadge",labels.join("·")));c.append(tk);c.setAttribute("aria-label",u.name+" 兵力 "+u.hp+(labels.length?" "+labels.join("、"):""));}
  grid.append(c);
 }
}
function renderArmy(state,e){
 for(const [side,id,panel] of [[0,"leftScore","leftArmy"],[1,"rightScore","rightArmy"]]){
  const us=state.filter(u=>u.side===side),target=$(panel);$(id).textContent=(side===0?"我方":"敵方")+" "+us.filter(u=>u.hp>0).length+" 人 · "+us.reduce((n,u)=>n+u.hp,0)+"兵";
  target.replaceChildren();for(const u of us){const item=elem("div","battle-unit-card"+(u.hp<=0?" fallen":"")+(u.id===e?.actor?" acting":"")+(u.id===e?.target?" targeted":""));
   const portrait=face(u),detail=elem("div","battle-unit-info");detail.append(elem("b","", (u.captain?"★ ":"")+u.name));const hp=elem("div","battle-unit-hp"),fill=elem("i");fill.style.width=Math.max(0,Math.min(100,100*u.hp/u.maxHp))+"%";hp.append(fill);detail.append(hp,elem("small","",u.hp+"/"+u.maxHp));item.append(portrait,detail);target.append(item);
  }
 }
}
function replayBoard(state,e,previous,animate){
 const grid=$("board");grid.className=battleView==="iso"?"iso-board":"board";if(battleView==="iso"){grid.style.gridTemplateColumns="";const reduced=typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
 grid.innerHTML=isoBattleMarkup(state,result.board,e,{duration:animate&&!reduced?Math.max(0,Number($("speed").value)*.88):0,weather:battleScenario?.weather??"clear",previous});}
 else flatBoard(state,result.board,e?.actor);
 renderArmy(state,e);$("viewIso").classList.toggle("primary",battleView==="iso");$("viewFlat").classList.toggle("primary",battleView==="flat");
}
function pause(){clearInterval(timer);timer=null;$("play").textContent="播放";$("board").querySelector?.("svg")?.pauseAnimations?.();}
function play(){if(!result)return;if(index>=result.events.length){index=0;renderReplay(false);}else $("board").querySelector?.("svg")?.unpauseAnimations?.();$("play").textContent="暫停";timer=setInterval(()=>{if(index>=result.events.length){pause();return;}index++;renderReplay(true);},Number($("speed").value));}
function table(rows){const wrap=elem("div","tableWrap"),t=elem("table"),h=elem("tr");for(const n of ["武將","兵力","傷害","治療","技能","護衛","狀態","解除"])h.append(elem("th","",n));t.append(h);for(const m of rows){const tr=elem("tr");for(const v of [m.name,m.hp+"/"+m.maxHp,m.damage,m.healing,m.skillActivations,m.intercepts,m.statusApplied??0,m.cleanses??0])tr.append(elem("td","",String(v)));t.append(tr);}wrap.append(t);return wrap;}
function renderReplay(animate=true){
 const e=index?result.events[index-1]:null,final=index===result.events.length;
 const previous=index>1?result.events[index-2].state:result.initial;replayBoard(e?e.state:result.initial,e,previous,animate);$("seek").value=index;$("round").textContent="回合 "+(e?.round??0)+" · "+index+"/"+result.events.length;$("event").textContent=describe(e);
 $("battleSummary").hidden=!final;
 if(final){pause();$("battleTitle").textContent=result.winner===0?"大勝！":result.winner===1?"戰敗":"和局";$("summary").replaceChildren(table(result.metrics));if(!counted){counted=true;record[result.winner===0?"wins":result.winner===1?"losses":"draws"]++;try{localStorage.setItem("trustcat-v5-record",JSON.stringify(record));}catch{}drawRecord();}}
 else $("battleTitle").textContent="交鋒中";
}
function showBattle(s,r,campaign=false){
 pause();try{const v=r.seed;result=r;battleScenario=s;lastResult=result;counted=campaign;index=0;$("campaignPane").hidden=true;$("growthPane").hidden=true;$("banditPane").hidden=true;$("storyPane").hidden=true;$("leaguePane").hidden=true;$("duelPane").hidden=true;$("explorePane").hidden=true;$("siegePane").hidden=true;$("catalogPane").hidden=true;$("rematch").hidden=campaign;$("back").textContent=campaign?({campaign:"返回合戰",bandit:"返回討伐",story:"返回貓戰記",league:"返回貓場所",duel:"返回里門",explore:"返回名將探索",siege:"返回攻城戰"}[mode]??"返回玩法"):"重新布陣";$("exportResult").disabled=false;
 $("battle").hidden=false;$("setup").hidden=true;$("rosterPanel").hidden=true;closeDetails();$("seek").max=result.events.length;$("resultline").textContent=s.teams[1].name+" · "+(s.weather==="rain"?"雨天":"晴天")+" · Seed "+v;$("log").replaceChildren();for(const e of result.events){const n=elem("div","",String(e.index+1)+". "+describe(e));n.onclick=()=>{pause();index=e.index+1;renderReplay(false);};$("log").append(n);}
 renderReplay();$("battle").scrollIntoView({block:"start"});play();
 }catch(e){say(e.message,true);$("batchResult").textContent=e.message;}
}
function battle(s){try{showBattle(s,simulateBattle(s,{seed:seed(),trace:true}));}catch(e){say(e.message,true);}}
function goBack(){switchMode(mode);}
function switchMode(next){pause();mode=next;$("battle").hidden=true;for(const id of ["setup","rosterPanel","researchPanel"])$(id).hidden=next!=="lab";closeDetails();$("campaignHud").hidden=next==="lab";$("campaignPane").hidden=next!=="campaign";$("growthPane").hidden=next!=="growth";$("banditPane").hidden=next!=="bandit";$("storyPane").hidden=next!=="story";$("leaguePane").hidden=next!=="league";$("duelPane").hidden=next!=="duel";$("explorePane").hidden=next!=="explore";$("siegePane").hidden=next!=="siege";$("catalogPane").hidden=next!=="catalog";for(const [id,m] of [["navCampaign","campaign"],["navBandit","bandit"],["navStory","story"],["navLeague","league"],["navDuel","duel"],["navExplore","explore"],["navSiege","siege"],["navGrowth","growth"],["navCatalog","catalog"],["navLab","lab"]])$(id).classList.toggle("primary",m===next);if(next==="lab")renderSetup();else campaignUI.render(next);}

function download(data,file){const a=elem("a"),URLobj=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));a.href=URLobj;a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(URLobj),1000);}
$("fight").onclick=()=>{try{battle(current());}catch(e){say(e.message,true);}};
$("quick").onclick=()=>{team=[...DEFAULT_TEAM];captain=team[0];loadouts={};resetPositions();closeDetails();renderSetup();say("已還原推薦隊。");};
$("stage").onchange=()=>{$("weather").value=ENEMIES[Number($("stage").value)].weather;resetPositions();renderSetup();};$("formation").onchange=()=>{resetPositions();renderSetup();};$("map").onchange=()=>{resetPositions();renderSetup();};$("weather").onchange=syncJSON;$("balanceProfile").onchange=()=>{for(const id of Object.keys(loadouts))loadouts[id]=loadouts[id].filter(n=>($("balanceProfile").value===PROTOTYPE_PROFILE?LEGACY_CARDS:CARDS).find(c=>c.id===id)?.availableSkills.includes(n));renderSetup();if(detailId)showDetails(detailId);say("已切換數值方案，可用相同 seed 對照。");};const applyRosterFilter=()=>{rosterPage=0;renderRoster();};
for(const id of ["filter","rarityFilter","elementFilter","sortCards","skillFilter"])$(id).onchange=applyRosterFilter;
$("searchCard").oninput=applyRosterFilter;
$("rosterPrev").onclick=()=>{rosterPage--;renderRoster();};
$("rosterNext").onclick=()=>{rosterPage++;renderRoster();};
$("resetFilters").onclick=()=>{for(const id of ["filter","rarityFilter","elementFilter","skillFilter"])$(id).value="all";$("sortCards").value="id";$("searchCard").value="";applyRosterFilter();};$("closeDetail").onclick=closeDetails;
$("back").onclick=goBack;$("rematch").onclick=()=>battle(battleScenario);$("play").onclick=()=>timer?pause():play();$("prev").onclick=()=>{pause();index=Math.max(0,index-1);renderReplay(false);};$("next").onclick=()=>{pause();index=Math.min(result.events.length,index+1);renderReplay();};$("skip").onclick=()=>{pause();index=result.events.length;renderReplay(false);};$("seek").oninput=()=>{pause();index=Number($("seek").value);renderReplay(false);};$("speed").onchange=()=>{if(timer){pause();play();}};
$("viewIso").onclick=()=>{battleView="iso";if(result)renderReplay(false);};$("viewFlat").onclick=()=>{battleView="flat";if(result)renderReplay(false);};
$("refresh").onclick=syncJSON;$("custom").onclick=()=>{try{battle(JSON.parse($("scenario").value));}catch(e){$("batchResult").textContent=e.message;}};
$("batch").onclick=()=>{if(busy)return;busy=true;$("batch").disabled=true;$("batchResult").textContent="模擬中…";setTimeout(()=>{try{const count=Number($("count").value);if(!Number.isInteger(count)||count<1||count>1000)throw new Error("請輸入 1–1000 場");const b=batchBattle(JSON.parse($("scenario").value),{seed:seed(),count});lastResult=b;renderBatchDetails(b,$("batchDetails"));$("exportResult").disabled=false;$("batchResult").textContent="完成 "+b.count+" 場 · 我方勝 "+pct(b.winRates[0])+" · 敵方勝 "+pct(b.winRates[1])+" · 和局 "+pct(b.drawRate)+" · 平均 "+b.meanRounds.toFixed(1)+" 回合";}catch(e){$("batchResult").textContent=e.message;}finally{busy=false;$("batch").disabled=false;}},30);};

function statsTable(headers,rows){const w=elem("div","tableWrap"),t=elem("table"),h=elem("tr");for(const n of headers)h.append(elem("th","",n));t.append(h);for(const row of rows){const tr=elem("tr");for(const value of row)tr.append(elem("td","",String(value)));t.append(tr);}w.append(t);return w;}
const fmt=n=>Number(n??0).toFixed(2);
function renderBatchDetails(b,el){
 el.replaceChildren(statsTable(["武將","平均傷害","平均治療","生存率","技能／場"],b.units.map(u=>[(u.side?"敵 ":"我 ")+u.name,fmt(u.meanDamage),fmt(u.meanHealing),pct(u.survivalRate),fmt(u.skillActivations/b.count)])));
 for(const u of b.units){const skills=Object.entries(u.skillCounts).sort((a,b)=>b[1]-a[1]);if(skills.length)el.append(elem("p","",u.name+"："+skills.map(([k,n])=>k+" "+fmt(n/b.count)+"/場").join("、")));}
}
function capture(s){if(s.version!==3)throw new Error("實驗需要 v3 情境");experimentBaseline=JSON.parse(JSON.stringify(s));$("baselineStatus").textContent="A 組已保存："+s.teams[0].name+" vs "+s.teams[1].name;}
$("captureBaseline").onclick=()=>{try{capture(JSON.parse($("scenario").value));}catch(e){$("baselineStatus").textContent=e.message;}};
$("restoreBaseline").onclick=()=>{if(experimentBaseline)$("scenario").value=JSON.stringify(experimentBaseline,null,2);};
function executeExperiment(mode){
 if(busy)return;busy=true;$("compareExperiment").disabled=$("matrixExperiment").disabled=true;$("experimentResult").textContent="模擬中…";$("experimentDetails").replaceChildren();
 setTimeout(()=>{try{const count=Number($("count").value);if(!Number.isInteger(count)||count<1||count>1000)throw new Error("網頁版每組限 1–1000 場");
 const a=experimentBaseline??JSON.parse($("scenario").value);if(mode==="compare"&&!experimentBaseline)throw new Error("先保存 A 組，再修改目前 JSON");
 const variants=mode==="compare"?[{label:"A 基準",scenario:a},{label:"B 候選",scenario:JSON.parse($("scenario").value)}]:ENEMIES.map((enemy,i)=>{const sc=JSON.parse(JSON.stringify(a));const foe=makeScenario({enemy:i,map:"plain",weather:sc.weather}).teams[1];for(const u of foe.units)u.x=sc.board.width-1-(8-u.x);sc.teams[1]=foe;return {label:enemy.name,scenario:sc};});
 const result=runExperiment({variants,seed:seed(),count,mode});lastResult=result;$("exportResult").disabled=false;$("experimentResult").textContent="完成 "+result.totalBattles+" 場 · Seed "+result.seed+" · 每組 "+count+" 場";
 const details=$("experimentDetails");details.append(statsTable(["情境","我勝率","和局","勝率 95% 區間","平均回合","我方傷害","我方治療","勝率差"],result.variants.map(v=>[v.label,pct(v.winRates[0]),pct(v.drawRate),v.win95.map(pct).join("–"),fmt(v.meanRounds),fmt(v.sides[0].meanDamage),fmt(v.sides[0].meanHealing),v.paired?(v.paired.deltaWinRate>=0?"+":"")+(100*v.paired.deltaWinRate).toFixed(1)+" pp":"—"])));
 for(const v of result.variants){const d=elem("details"),summary=elem("summary","",v.label+"・武將技能統計");d.append(summary);const inner=elem("div");renderBatchDetails({units:v.units,count},inner);d.append(inner);details.append(d);}
 details.append(elem("p","","技能次數／場並非符合觸發條件時的機率。A/B 使用同一組 seed；差異不是原版公式的證明。"));
 }catch(e){$("experimentResult").textContent=e.message;}finally{busy=false;$("compareExperiment").disabled=$("matrixExperiment").disabled=false;}},30);
}
$("compareExperiment").onclick=()=>executeExperiment("compare");$("matrixExperiment").onclick=()=>executeExperiment("matrix");
$("exportScenario").onclick=()=>{try{download(JSON.parse($("scenario").value),"trustcat-scenario.json");}catch(e){$("batchResult").textContent=e.message;}};
$("exportResult").onclick=()=>{if(lastResult)download(lastResult,"trustcat-result.json");};
$("resetPosition").onclick=()=>{resetPositions();renderDeployment();syncJSON();say("站位已恢復陣形預設。");};
$("clearRecord").onclick=()=>{record={wins:0,losses:0,draws:0};try{localStorage.setItem("trustcat-v5-record",JSON.stringify(record));}catch{}drawRecord();};
renderSetup();

const campaignUI=mountCampaignUI({replay:(s,r)=>showBattle(s,r,true),download,research:s=>{switchMode("lab");$("scenario").value=JSON.stringify(s,null,2);capture(s);$("researchPanel").scrollIntoView({block:"start"});}});
$("navCampaign").onclick=()=>switchMode("campaign");$("navBandit").onclick=()=>switchMode("bandit");$("navStory").onclick=()=>switchMode("story");$("navLeague").onclick=()=>switchMode("league");$("navDuel").onclick=()=>switchMode("duel");$("navExplore").onclick=()=>switchMode("explore");$("navSiege").onclick=()=>switchMode("siege");$("navGrowth").onclick=()=>switchMode("growth");$("navCatalog").onclick=()=>switchMode("catalog");$("navLab").onclick=()=>switchMode("lab");switchMode("campaign");
