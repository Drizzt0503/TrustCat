import {DUEL_CATALOG,duelLeaderboard,nationalAvailable,duelScenario} from "../src/duel-v1.mjs";
import {cardById} from "../src/progression-v1.mjs";
export function renderDuel({s,parent,act,node,btn,box,row,research,online=false,formal=null}){
 const d=s.modes.duel,r=DUEL_CATALOG.rules,list=DUEL_CATALOG.opponents,scout=list.find(o=>o.id===d.next),unavailable=s.wallet.rice<r.riceCost||!!s.sortie;
 const info=box("里門・全國對戰／指名對戰",parent);const rank=duelLeaderboard(d).find(x=>x.id==="player").rank;
 info.append(node("p","名聲 "+d.fame+"｜NPC模擬名次 "+rank+" / "+(list.length+1)+"｜全國 "+d.national.wins+" 勝 "+d.national.losses+" 敗 "+d.national.draws+" 和｜指名 "+d.named.wins+" 勝 "+d.named.losses+" 敗 "+d.named.draws+" 和"));
 info.append(node("p","原版模擬戰：每戰固定50兵糧、雙方滿兵力1000、使用奧義不扣庫存、不扣持有兵力。全國對戰僅得NP及名聲；早期版功勳增長，指名沒有名聲或報酬。名聲與非戰友費率為實驗初值。"+(online?"登入後全國對戰優先配對玩家快照，排行榜仍是獨立模擬席位，非跨帳號實時排名。":"本機版以NPC鏡像模擬。")+"","meta"));
 const n=box("全國對戰・下一位對手",parent),snapshot=online?formal?.national:null;
 if(online&&!formal)n.append(node("p","正在讀取伺服器配對…"));
 else if(snapshot)n.append(node("p",snapshot.name+"｜"+(snapshot.kind==="simulated"?"模擬玩家":"真實玩家")+"快照（本地名聲席位）"),node("p",snapshot.team.units.map(u=>u.name+(u.captain?" ♛":"")).join("、")));
 else n.append(node("p",scout.name+" ｜ 名聲 "+d.opponentFame[scout.id]+"｜"+scout.hint),node("p",scout.ids.map(id=>cardById(id).name).join("、")+"｜修練 "+scout.specialty+"/"+scout.other+(online?"（NPC 候補）":"（NPC快照）")));
 if(!nationalAvailable(s))n.append(node("p","貓場所進行中，原版規則暫停全國對戰。"));
 row(n,btn("全國對戰・觀看",()=>act({type:"duelNational"},true),unavailable||!nationalAvailable(s)),btn("送入實驗室",()=>research?.(duelScenario(s,scout.id,snapshot)),!!s.sortie||(online&&!formal)));
 const named=box("指名對戰・訪問其他里（NPC）",parent);
 for(const o of list){const cost=o.friend?0:o.titleLevel*r.nonfriendNPPerTitle;row(named,node("span",o.name+"｜"+(o.friend?"戰友":"非戰友")+"｜名聲 "+d.opponentFame[o.id]+"｜稱號 Lv."+o.titleLevel+"｜"+o.ids.map(id=>cardById(id).name).join("、")),btn("挑戰 50糧"+(cost?"＋"+cost+"NP":""),()=>act({type:"duelNamed",opponent:o.id},true),unavailable||s.wallet.np<cost),btn("實驗室",()=>research?.(duelScenario(s,o.id)),!!s.sortie));}
 const standings=box("全國名聲榜・模擬",parent);for(const o of duelLeaderboard(d))standings.append(node("p",o.rank+". "+o.name+"　"+o.fame+(o.npc?"":"　◀ 我方")));
 if(d.last){const p=d.last,log=box("最近對戰報告",parent);log.append(node("p",(p.enemy??list.find(o=>o.id===p.opponent).name)+"・"+{win:"勝利",draw:"和局",loss:"戰敗"}[p.outcome]+"｜"+p.rounds+"回合｜糧 -"+p.rice+"｜NP "+(p.npReward-p.npCost)+"｜名聲 "+p.fameChange));if(p.labels?.length)log.append(node("p","戰果："+p.labels.map(x=>x.label+" +"+x.points).join("、")));}
}
