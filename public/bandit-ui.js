import {DAIMYO,INTIMACY,BANDIT_RULES} from "../data/bandit-v1.mjs";
import {availableBanditStars,banditConfig,previewBandit,promotionReady,territoryState,unlockedPermits,facilityStatus,facilityBonuses} from "../src/bandit-v1.mjs";
import {cardById} from "../src/progression-v1.mjs";
import {modeRice} from "../src/mode-battle-v1.mjs";
import {ELEMENTS} from "../data/campaign-v1.mjs";
import {MAPS_V3} from "../data/catalog-v3.mjs";
export function renderBandit({s,parent,act,node,btn,box,row,choice,research}){
 const b=s.modes.bandit,t=territoryState(s),d=DAIMYO.find(x=>x.id===b.location),rank=INTIMACY[t.intimacy],cost=modeRice(s),cannotFight=!!s.sortie||s.wallet.rice<cost||s.army.ids.some(id=>s.owned.find(u=>u.uid===id).hp===0);
 const head=box("討伐賊兵・大名親密度",parent);
 head.append(node("p","原版玩法：在各大名家討伐賊兵，累積委託進度，引出敵軍；擊退敵軍後親密度提升。16 家各自記錄。"),node("p","地圖與親密度級距參考原版；敵軍戰力、獎勵及後段討伐次數為可調的單人初值。即時移動，不鎖其他已開放養成功能。","meta"));
 const world=box("全國地圖・選擇大名領地",parent);
 for(const region of ["東","中央","西"]){
  world.append(node("h4",region+"部"));
  row(world,...DAIMYO.filter(x=>x.region===region).map(x=>btn(x.name+"｜"+INTIMACY[b.territories[x.id].intimacy].name,()=>act({type:"banditTravel",daimyo:x.id}),x.id===d.id||!!s.sortie)));
 }
 const current=box(d.name+" ・ "+d.castle,parent);
 current.append(node("p","親密度："+rank.name+"（"+t.intimacy+" / 6） ｜ 賊兵 "+t.wins+" 勝 ｜ 敵軍 "+t.enemyWins+" 勝 ｜ "+t.losses+" 敗／"+t.draws+" 和"));
 if(rank.required!==null){
  const progress=node("progress");progress.max=rank.required;progress.value=t.progress;
  current.append(node("p","討伐進度 "+t.progress+" / "+rank.required+"；下一階 "+INTIMACY[t.intimacy+1].name),progress);
 }else current.append(node("p","已達信賴；可建造大名專屬設施，仍可挑戰 ☆1–7 賊兵。"));
 current.append(node("p","全國親密度合計："+Object.values(b.territories).reduce((n,v)=>n+v.intimacy,0)+" / 96；每場糧食 "+cost));
 const permits=unlockedPermits(b);current.append(node("p","原版累計設施許可："+(permits.join("、")||"未取得")+"。既有里建設不因新增此玩法反向鎖定。","meta"));
 const enemies=box("領地委託",parent);
 if(cannotFight)enemies.append(node("p","目前糧食或軍團兵力不足，請先收成或補兵。"));
 const scout=(star,kind)=>{
  const q=banditConfig(s,star,kind),f=box((kind==="enemy"?"升階敵軍":"賊兵")+" ☆"+(kind==="enemy"?t.intimacy+1:star)+" ・ "+q.name.split("・").at(-1).replace(/ ☆\d$/,""),enemies);
  f.append(node("p",MAPS_V3[q.map]?.name+"／"+(q.weather==="clear"?"晴":"雨")+" ｜ "+q.ids.length+" 名・初始兵力 "+q.hp+" ｜ "+q.ids.map(id=>cardById(id).name).join("、")),
   node("p","勝利：約 NP "+q.rewards.win.np+"、寶石 "+q.rewards.win.gems+"，五輪玉按功勳及實際技能／奧義結算。","meta"));
  const action=kind==="enemy"?{type:"banditEnemy"}:{type:"banditFight",star};
  row(f,btn(kind==="enemy"?"挑戰敵軍・提升親密度":"出陣討伐・觀看",()=>act(action,true),cannotFight),
   btn("送入實驗室",()=>research?.(previewBandit(s,star,kind)),cannotFight||!research));
 };
 if(promotionReady(s))scout(t.intimacy+1,"enemy");
 for(const star of availableBanditStars(s))scout(star,"bandit");
 const builds=box("大名固有設施",parent);
 builds.append(node("p","達到信賴才能建造。原版 Lv1 固定、各222五輪玉、72小時。現在以虛擬日完成；增益只作用於本討伐玩法。"));
 const bonuses=facilityBonuses(s);builds.append(node("p","現行討伐玉加成："+ELEMENTS.map(e=>e+" +"+Math.round(bonuses[e]*100)+"%").join("　")+" ｜ 大名設施縮時 "+Math.round(bonuses.buildTime*100)+"%"));
 for(const a of DAIMYO.filter(x=>x.id===d.id||b.facilities[x.id]||b.territories[x.id].intimacy===6)){
  const status=facilityStatus(s,a.id),label=status==="built"?"已完成":status==="building"?"建設中（第 "+Math.ceil(b.facilities[a.id].readyDay)+" 日完工）":status==="available"?"可建造":"須親密度信賴";
  const power=a.bonus==="buildTime"?"其他大名設施耗時 -10%":a.bonus+"玉獎勵 +10%";
  row(builds,node("span",a.name+"・"+a.facility+" ｜ "+power+" ｜ "+label),btn("建造",()=>act({type:"banditBuild",daimyo:a.id}),status!=="available"||!!s.sortie||ELEMENTS.some(e=>s.wallet.orbs[e]<BANDIT_RULES.facilityCost)));
 }
 if(b.last){
  const z=b.last,log=box("最近討伐戰報",parent);
  log.append(node("p",z.enemy+"・"+z.title+" ｜ "+z.rounds+" 回合 ｜ 糧 -"+z.cost),
   node("p","NP +"+z.rewards.np+"　寶石 +"+z.rewards.gems+"　"+ELEMENTS.map(e=>e+" +"+z.rewards.orbs[e]).join("　")));
 }
}
