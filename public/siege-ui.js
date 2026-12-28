import {SIEGE_CATALOG,siegeView,siegeRice,siegeTrapQuote} from "../src/siege-v1.mjs";
import {cardById,ownedById} from "../src/progression-v1.mjs";
import {villageStats} from "../src/village-v1.mjs";
const R=SIEGE_CATALOG.rules,sideName={attack:"攻方",defend:"守方",abandoned:"退出"},tileLabel={"#":"城牆","H":"本丸門","D":"本丸","g":"一之門","G":"巨大門","j":"三之門","r":"里門","R":"多重里門","s":"里門","A":"一之陣","B":"二之陣","C":"三之陣","t":"鐵砲席",".":"道路"};
let trapUid="",trapPos="";
export function renderSiege({s,parent,act,node,btn,box,row,choice,online}){
 const v=s.modes.siege,m=v.match,active=m?.status==="active";
 const top=box("攻城戰 · "+(v.castle?SIEGE_CATALOG.maps.find(x=>x.id===v.castle).name:"選擇城池"),parent);
 top.append(node("p","三日、每日最多三陣，雙方各10支軍團。每陣40虛擬分鐘，攻破本丸門即攻方勝；時間到守方勝。"+(online?"其他玩家由已發表快照補足，不足用NPC。":"單人戰役以NPC隊伍模擬其他參戰者。")));
 top.append(node("p","第 "+v.day+" / "+R.days+" 日 · 今日參戰 "+v.played+" / "+R.perDay+" · 累計戰功 "+v.totalPoints+" · 勝場 "+v.wins));
 if(v.status!=="active"){row(top,...SIEGE_CATALOG.maps.map(x=>btn("開啟 "+x.name,()=>act({type:"siegeOpen",castle:x.id}))));}
 else if(!active){
  top.append(node("p","選擇攻方（每戰不扣糧，突破城門）或守方（每戰一般糧耗1/3，迎擊及伏兵）。"));
  row(top,btn("加入攻方",()=>act({type:"siegeStart",side:"attack",start:1}),v.played>=R.perDay||s.army.ids.length<2||s.army.ids.some(id=>ownedById(s,id).hp===0)),btn("加入守方",()=>act({type:"siegeStart",side:"defend"}),v.played>=R.perDay||s.army.ids.length<2||s.army.ids.some(id=>ownedById(s,id).hp===0)),btn("隨機分配",()=>act({type:"siegeStart",side:"random"}),v.played>=R.perDay||s.army.ids.length<2||s.army.ids.some(id=>ownedById(s,id).hp===0)),btn(v.day===R.days?"結束三日攻城戰":"攻城戰下一日",()=>act({type:"siegeNextDay"})));
 }
 if(m){
  const view=siegeView(s),healthy=s.army.ids.every(id=>ownedById(s,id).hp>0),healCost=Math.ceil(s.army.ids.reduce((n,id)=>n+1000-ownedById(s,id).hp,0)/s.rules.restHpPerRice*villageStats(s).restFactor);
  const status=box(sideName[m.side]+"・第 "+m.minute+" / 40 分・戰功 "+m.points,parent);
  status.append(node("p",active?"現在每場糧耗 "+siegeRice(s)+"。點格子移動（最短可通行路線）；遭遇敵軍時自動戰鬥。備大將兵力會保留。":"本陣結束："+sideName[m.winner]+(m.winner==="abandoned"?"":"勝利")));
  if(active){
   if(m.side==="attack"&&["A","B","C"].includes(view.tiles[m.playerPos].type))row(status,...[0,1,2].map((i)=>btn("切換"+["一","二","三"][i]+"之陣",()=>act({type:"siegeChooseStart",start:i}))));
   row(status,btn("等待 1 分",()=>act({type:"siegeWait",minutes:1},true)),btn("等待最多 5 分",()=>act({type:"siegeWait",minutes:5},true)),btn("士兵完全恢復（"+healCost+"糧）",()=>act({type:"siegeHeal"},true),healCost===0||s.wallet.rice<healCost),btn("退出本陣",()=>{if(confirm("退出此陣不給報酬，仍計入每日參戰次數。"))act({type:"siegeAbandon"});}));
  }
  const map=box("城池大地圖（復原規則示意，非原版逐格地圖）",parent),grid=node("div",undefined,"siegeGrid");
  for(const t of view.tiles){const allies=t.units.filter(u=>u.side===m.side).length,enemies=t.units.length-allies,current=t.id===m.playerPos,cls="siegeTile "+(!t.open?"siegeBlocked":t.captured?"siegeCaptured":"siegeDefended")+(current?" siegeCurrent":"");const label=tileLabel[t.type],b=btn(label+(current?"\n我方":"")+(allies?"\n友"+allies:"")+(enemies?" 敵"+enemies:"")+(t.traps.length?"\n伏"+t.traps.length:""),()=>act({type:"siegeMove",to:t.id},true),!active||!healthy||t.path===null||t.path===0);
   b.className=cls;b.title=label+(t.path!==null?" · 移動 "+t.path+" 格":"")+(t.units.length?" · "+t.units.map(u=>u.name+" "+u.hp).join("、"):"");grid.append(b);}
  map.append(grid,node("p","綠色：攻方已控制區域；米色：守方區域；深色：不可通行。敵隊依原版區域視野規則隱藏。"));
  const gs=box("城門與備大將",parent);
  for(const g of view.gates){const line=node("div",undefined,"siegeGate");line.append(node("strong",g.name+" · "+(g.captured?"已攻陷":"剩餘兵力 "+g.hp)),node("p",g.units.map(u=>u.name+" "+u.hp).join("、")));if(active&&g.attackable)line.append(btn("挑戰・觀看",()=>act({type:"siegeGate",gate:g.id},true),!healthy||!!m.delay));gs.append(line);}
  if(active&&m.side==="defend"){
   const traps=box("伏兵配置 · "+m.traps.filter(t=>t.owner==="human").length+" / "+R.ambushLimit,parent),reserves=s.owned.filter(u=>!s.army.ids.includes(u.uid));
   traps.append(node("p","使用未上陣武將。足輕延遲，騎馬小傷害，鐵砲專用席狙擊鄰格；所需糧食按功勳估算。已攻陷區域不可設置。"));
   if(!reserves.length)traps.append(node("p","沒有可用後備武將。"));
   else{if(!reserves.some(u=>u.uid===trapUid))trapUid=reserves[0].uid;const tiles=view.tiles.filter(t=>t.type==="."||t.type==="t");if(!tiles.some(t=>String(t.id)===trapPos))trapPos=String(tiles[0].id);
    const u=choice(reserves.map(u=>[u.uid,cardById(u.cardId).name+"・功勳 "+u.merit]),trapUid,id=>{trapUid=id;update();}),p=choice(tiles.map(t=>[String(t.id),"格 "+t.id+" "+tileLabel[t.type]+(t.captured?"（攻方）":"")]),trapPos,id=>{trapPos=id;update();});
    const cost=node("span"),submit=btn("配置伏兵",()=>act({type:"siegeTrap",uid:trapUid,pos:Number(trapPos)},true));const wasBusy=submit.disabled;
    function update(){let q=null,error="";try{q=siegeTrapQuote(s,trapUid,Number(trapPos));}catch(e){error=e.message;}cost.textContent=q?"糧 "+q.cost:error;submit.disabled=wasBusy||!q||s.wallet.rice<q.cost;}update();row(traps,u,p,cost,submit);}
  }
  const log=box("本陣戰況",parent);for(const line of m.log.slice(0,12))log.append(node("p",line));
  const roster=box("本陣戰功榜 · 模擬20隊",parent);for(const [i,r] of view.standings.entries())roster.append(node("p",(i+1)+". "+r.name+" "+sideName[r.side]+" ｜ "+r.points));
 }
 if(v.eventReward)top.append(node("p","三日模擬排名 "+v.eventReward.rank+"，"+(v.eventReward.certificate?"獲軍忠狀與寶石 +"+v.eventReward.gems:"未取得排名獎勵")+"；排名及寶石換算為單機原型。"));
 if(v.rounds.length){const history=box("三日參戰結算",parent);for(const z of v.rounds)history.append(node("p","第 "+z.day+" 日｜"+sideName[z.side]+"｜"+sideName[z.winner]+(z.winner==="abandoned"?"":"勝")+"｜戰功 "+z.points+"｜第 "+z.ranking+" 名｜NP +"+z.np+" 寶石 +"+z.gems));}
}
