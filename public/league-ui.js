import {LEAGUE_RANKS,LEAGUE_THEMES,LEAGUE_RULES as R} from "../data/league-v1.mjs";
import {leagueActive,leagueEligible,leagueStandings,leagueRice,upcomingTheme,nextLeagueOpponent,previewLeague,leagueReward} from "../src/league-v1.mjs";
import {cardById} from "../src/progression-v1.mjs";
import {MAPS_V3} from "../data/catalog-v3.mjs";
import {ELEMENTS} from "../data/campaign-v1.mjs";
export function renderLeague({s,parent,act,node,btn,box,row,choice,research,online=false,formal=null}){
 const l=s.modes.league,active=leagueActive(s),theme=active?LEAGUE_THEMES.find(t=>t.id===l.theme):upcomingTheme(l);
 const head=box("貓場所・單人競技",parent);
 head.append(node("p","20 人（"+(online?"優先依主題鎖定19支玩家快照，不足由NPC補齊":"日版原型：19 名 NPC 加上我方")+"）競逐番付，初日／中日／千秋樂共三日。前5名升階、後5名降階，每日至少5戰才可領報酬。"),
  node("p","每戰以滿兵力出場、不保留傷害、不消耗已配置奧義；耗糧為一般出征的1/3。貓場所日程獨立於合戰。其餘18席的互戰分數仍由單人估值結算，不改變快照擁有者資料。","meta"),
  node("h4","目前番付："+LEAGUE_RANKS[l.rank]),
  node("p",(active?"本次":"下一次")+"主題："+theme.title+"（原版 "+theme.date+"）"));
 if(!active){
  const eligible=leagueEligible(s,theme);
  head.append(node("p",eligible?"目前軍團符合參賽條件。":"軍團不符合此主題，請先至隊伍編成調整。"));
  row(head,btn(l.status==="completed"?"報名下一回貓場所":"報名貓場所",()=>act({type:"leagueJoin"}),!eligible||!!s.sortie));
  if(l.settlements.length){
   const previous=box("上一回結算・第 "+l.event+" 回",parent);
   for(const z of l.settlements)previous.append(node("p","第 "+z.day+" 日・第 "+z.position+" 名・"+z.played+"戰／"+z.points+"分 | "+LEAGUE_RANKS[z.rankBefore]+" → "+LEAGUE_RANKS[z.rankAfter]+" | NP +"+z.reward.np+"、寶石 +"+z.reward.gems));
  }
  return;
 }
 const time=box("第 "+l.event+" 回・"+["初日","中日","千秋樂"][l.day-1]+" ("+l.day+" / 3)",parent);
 const eligible=leagueEligible(s),cost=leagueRice(s),ok=eligible&&s.wallet.rice>=cost&&!s.sortie&&l.today.played<R.maxDailyBattles;
 time.append(node("p","今日 "+l.today.wins+"勝／"+l.today.draws+"和／"+l.today.losses+"敗 ｜ "+l.today.played+" 戰 ｜ "+l.today.points+" 勝分"),
  node("p","獲獎門檻："+l.today.played+" / "+R.minBattles+" 場。"),node("p",eligible?"軍團符合主題。":"軍團不符合此主題，請返回編成調整。"));
 time.append(node("p",l.luckyCat.remaining>0?"招財貓加倍：剩 "+l.luckyCat.remaining+" 戰":l.luckyCat.used?"招財貓今日已出現。":"糧倉低於20%出陣時，可能觸發招財貓勝分加倍（試玩估計25%，3–5戰，每日最多一次）。","meta"));
 const o=nextLeagueOpponent(l),snapshot=online?formal?.league?.next:null,scout=box("下一場・"+(online&&!formal?.league?"讀取伺服器配對中":snapshot?snapshot.name:o.name),parent);
 if(online&&formal?.league)time.append(node("p",(formal.league.locked?"本回賽事鎖定 ":"舊賽事將於下一戰鎖定 ")+formal.league.slots.filter(Boolean).length+" 支符合主題的快照，其餘為 NPC 候補；鎖定後發布更新不改變本回名單。"));
 scout.append(node("p",MAPS_V3[o.map]?.name+"／"+(o.weather==="clear"?"晴":"雨")+" ｜ "+(online&&!formal?.league?"等待配對":snapshot?snapshot.team.units.map(u=>u.name).join("、")+"｜"+(snapshot.kind==="simulated"?"模擬玩家":"真實玩家")+"快照":o.ids.map(id=>cardById(id).name).join("、")+(online?"｜NPC 候補":""))),
  node("p","每戰糧 -"+cost+"，勝利 10、平手 5、戰敗 0；勝利另加原版已確認戰果得分。每戰依戰果給 NP，五輪玉與寶石於日結算發放。"));
 row(scout,btn("參賽・觀看",()=>act({type:"leagueFight"},true),!ok),btn("送入實驗室",()=>research?.(previewLeague(s,snapshot)),!ok||!research||(online&&!formal?.league)));
 const standings=leagueStandings(l,formal?.league?.slots),mine=standings.find(x=>x.id===0),list=box("當日番付順位（"+LEAGUE_RANKS[l.rank]+"）",parent);
 for(const v of standings){
  const zone=v.position<=R.promoteTop?"↑晉升區":v.position>R.participants-R.demoteBottom?"↓降級區":"";
  list.append(node("p",(v.id===0?"★ ":"")+v.position+"．"+v.name+" ｜ "+v.points+" 分 ｜ "+v.wins+"勝"+v.draws+"和"+v.losses+"敗 ｜ "+zone,v.id===0?"selected":"meta"));
 }
 const q=leagueReward(l.rank,mine.position,l.today.played,l.today.points,theme),reward=box("日結算預覽",parent);
 reward.append(node("p","目前名次："+mine.position+"；"+(q.eligible?"可領表中獎勵":"未達5戰，結算將不發每日獎勵。")),
  node("p","原版日獎勵NP "+q.raw.np+"（採10%）／吉 "+q.raw.tickets.吉+"／福 "+q.raw.tickets.福+"／限定卡 "+q.limitedCards+" 張；吉福與限定卡換算單一遊戲寶石，秘傳 Lv4 原始記錄保留。","meta"),
  node("p","試玩結算：NP +"+q.np+"、寶石 +"+q.gems+"、"+ELEMENTS.map(e=>e+"玉 +"+q.orbs[e]).join("／")));
 row(reward,btn("結算貓場所第 "+l.day+" 日"+(q.eligible?"":"（無每日獎勵）"),()=>act({type:"leagueSettleDay"}),!!s.sortie));
 if(l.last){const z=l.last,log=box("最近場所戰報",parent);log.append(node("p",z.enemy+"・"+z.title+" ｜ "+z.rounds+" 回合 ｜ 勝分 +"+z.addedPoints+(z.multiplier===2?"（招財貓×2）":"")+" ｜ 糧 -"+z.cost+" ｜ NP +"+z.rewards.np),node("p","戰果加分："+(z.bonus.labels.map(x=>x.label+" +"+x.points).join("、")||"無")));}
 if(l.settlements.length){const done=box("已結算日期",parent);for(const z of l.settlements)done.append(node("p","第 "+z.day+" 日：第 "+z.position+" 名・"+LEAGUE_RANKS[z.rankBefore]+" → "+LEAGUE_RANKS[z.rankAfter]+"・NP +"+z.reward.np+"、寶石 +"+z.reward.gems));}
}
