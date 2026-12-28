import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
// Lightweight DOM harness: exercises the exact standalone bundle without a browser dependency.
class El{
 constructor(tag="div"){this.tagName=tag;this.children=[];this.style={};this.classList={toggle(){}};this._text="";this._value="";this.hidden=false;}
 append(...items){this.children.push(...items);if(this.tagName==="select"&&this._value===""&&items[0]?.tagName==="option")this.value=items[0].value;}
 replaceChildren(...items){this.children=[];this.append(...items);}
 get textContent(){return this._text+this.children.map(n=>n.textContent??"").join("");}
 set textContent(x){this._text=String(x);this.children=[];}
 set value(v){this._value=String(v);}get value(){return this._value;}
 setAttribute(k,v){this[k]=v;} scrollIntoView(){} click(){this.onclick?.();}
}
const find=(n,p)=>p(n)?n:n.children.map(x=>find(x,p)).find(Boolean);
test("built UI executes campaign, training, battle replay, day settlement, reload and old lab",{timeout:15000},async()=>{
 const html=readFileSync("dist/index.html","utf8"),script=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1],saved=new Map();
 const newPage=()=>{const byId=new Map();for(const [,tag,id] of html.matchAll(/<(\w+)\b[^<>]*\bid="([^"]+)"[^<>]*>/g))byId.set(id,new El(tag));
 for(const id of ["filter","rarityFilter","elementFilter","skillFilter"])byId.get(id).value="all";byId.get("sortCards").value="id";byId.get("balanceProfile").value="player-estimates-v1";byId.get("weather").value="clear";byId.get("speed").value="220";
 const ctx={document:{getElementById:id=>byId.get(id),createElement:t=>new El(t)},localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)},setInterval:()=>1,clearInterval(){},setTimeout,confirm:()=>true,prompt:()=>null,console};vm.runInNewContext(script,ctx);return byId;};
 let p=newPage();
 const tap=(parent,label)=>{const b=find(p.get(parent),n=>n.tagName==="button"&&n.textContent===label);assert.ok(b,label);assert.ok(!b.disabled,label);b.click();};
 const state=()=>JSON.parse(saved.get("trustcat-campaign-v1"));
 tap("campaignPane","加入武田軍");tap("campaignPane","收成");p.get("navGrowth").click();tap("growthPane","抽 1 張");assert.equal(state().wallet.gems,1000);assert.equal(state().wallet.np,560);assert.match(p.get("growthPane").textContent,/單一大卡池/);assert.equal(find(p.get("growthPane"),n=>n.tagName==="button"&&n.textContent==="使用福籤"),undefined);tap("growthPane","開發 5 個");assert.equal(state().ultimateStock.醫心方,5);tap("growthPane","裝備／更新");assert.equal(state().ultimateLoadout.length,1);assert.equal(state().owned.length,7);const old=state().owned[0].training.火;
 const train=find(p.get("growthPane"),n=>n.tagName==="button"&&/^修練 \+1/.test(n.textContent)&&!n.disabled);assert.ok(train);train.click();assert.equal(state().owned[0].training.火,old+1);
 const up=find(p.get("growthPane"),n=>n.tagName==="button"&&/^升級/.test(n.textContent)&&!n.disabled);assert.ok(up);up.click();assert.ok(state().village.building);
 p.get("navCampaign").click();tap("campaignPane","前往此路");tap("campaignPane","下一戰・觀看");const after=state();assert.equal(after.stats.wins+after.stats.losses+after.stats.draws,1);assert.match(p.get("board").innerHTML,/class="iso-svg"/);p.get("viewFlat").click();assert.equal(p.get("board").className,"board");p.get("viewIso").click();assert.match(p.get("board").innerHTML,/class="iso-svg"/);p.get("next").click();p.get("prev").click();p.get("skip").click();assert.deepEqual(state(),after);p.get("back").click();if(state().sortie)tap("campaignPane","撤退回營");tap("campaignPane","結算今日・進入下一日");assert.equal(state().worldDay,2);assert.equal(state().village.building,null);assert.equal(state().village.levels.hall,2);p=newPage();assert.match(p.get("campaignPane").textContent,/第 2 \/ 5 日/);
 p.get("navLab").click();p.get("fight").click();p.get("skip").click();assert.ok(["大勝！","戰敗","和局"].includes(p.get("battleTitle").textContent));
 p.get("navLab").click();p.get("captureBaseline").click();p.get("count").value="3";p.get("seed").value="42";p.get("compareExperiment").click();await new Promise(r=>setTimeout(r,600));assert.match(p.get("experimentResult").textContent,/完成 6 場/);assert.match(p.get("experimentDetails").textContent,/勝率差/);
 p.get("matrixExperiment").click();await new Promise(r=>setTimeout(r,600));assert.match(p.get("experimentResult").textContent,/完成 12 場/);
 const prev=state(),u=prev.owned[0];u.learnedExtra={...u.learnedExtra,活法:1,守護:1,早合:1,治療:1};u.skillBook=[...new Set([...u.skillBook,"活法","守護","早合","治療"])];u.skills=["活法","守護","早合"];saved.set("trustcat-campaign-v1",JSON.stringify(prev));p=newPage();p.get("navGrowth").click();
 const active=find(p.get("growthPane"),n=>n.tagName==="select"&&n["aria-label"]==="Active 3");assert.ok(active);active.value="治療";active.onchange();assert.deepEqual(state().owned[0].skills,["活法","守護","治療"]);assert.ok(state().owned[0].skillBook.includes("早合"));assert.equal(state().wallet.np,prev.wallet.np);
 // Old-format player save with ongoing campaign; new modes must start fresh
 // and not rewrite the war. Replay goes back to the tab that launched it.
 const legacy=state();delete legacy.modes;legacy.wallet.rice=2000;legacy.owned.forEach(u=>u.hp=1000);saved.set("trustcat-campaign-v1",JSON.stringify(legacy));p=newPage();
 p.get("navBandit").click();assert.match(p.get("banditPane").textContent,/大名親密度/);tap("banditPane","出陣討伐・觀看");assert.match(p.get("board").innerHTML,/class="iso-svg"/);p.get("skip").click();p.get("back").click();assert.equal(p.get("banditPane").hidden,false);
 const afterBandit=state();assert.deepEqual(afterBandit.campaign,legacy.campaign);assert.deepEqual(afterBandit.stats,legacy.stats);assert.equal(afterBandit.modes.stats.wins+afterBandit.modes.stats.losses+afterBandit.modes.stats.draws,1);
 p.get("navStory").click();assert.match(p.get("storyPane").textContent,/150 幕/);const launch=find(p.get("storyPane"),n=>n.tagName==="button"&&n.textContent.endsWith("・出征觀看"));assert.ok(launch&&!launch.disabled);launch.click();
 p.get("skip").click();p.get("back").click();assert.equal(p.get("storyPane").hidden,false);assert.equal(state().modes.story.totalBattles,1);assert.deepEqual(state().campaign,legacy.campaign);
 p=newPage();p.get("navStory").click();assert.match(p.get("storyPane").textContent,/1 次出征/);
 // Second-phase modes share only permitted resources, and keep v0.13 progress.
 p.get("navDuel").click();tap("duelPane","全國對戰・觀看");p.get("skip").click();p.get("back").click();assert.equal(p.get("duelPane").hidden,false);
 assert.equal(Object.values(state().modes.duel.national).reduce((a,b)=>a+b,0),1);
 p.get("navLeague").click();tap("leaguePane","報名貓場所");tap("leaguePane","參賽・觀看");p.get("skip").click();p.get("back").click();assert.equal(p.get("leaguePane").hidden,false);
 assert.equal(state().modes.league.today.played,1);
 p.get("navDuel").click();const national=find(p.get("duelPane"),n=>n.tagName==="button"&&n.textContent==="全國對戰・觀看");assert.equal(national.disabled,true);
 p.get("navLeague").click();for(let i=1;i<=3;i++){const settle=find(p.get("leaguePane"),n=>n.tagName==="button"&&n.textContent.startsWith("結算貓場所第 "+i+" 日"));assert.ok(settle);settle.click();}assert.equal(state().modes.league.status,"completed");
 assert.deepEqual(state().campaign,legacy.campaign);assert.equal(state().modes.story.totalBattles,1);
 // Eligible historical exploration fixture. No live player's save is touched.
 const ex=state();ex.campaign.faction=null;ex.wallet.rice=10000;ex.owned.forEach(u=>u.hp=1000);ex.modes.bandit.location="date";ex.modes.bandit.territories.oda={intimacy:4,progress:0,wins:41,losses:0,draws:0,enemyWins:4,encounters:45};saved.set("trustcat-campaign-v1",JSON.stringify(ex));p=newPage();
 p.get("navExplore").click();tap("explorePane","接受今日委託");assert.equal(state().modes.explore.phase,"searching");
 for(let j=0;j<3&&!state().modes.explore.clues.length;j++){const fight=find(p.get("explorePane"),n=>n.tagName==="button"&&n.textContent.includes("找線索"));assert.ok(fight&&!fight.disabled);fight.click();p.get("skip").click();p.get("back").click();assert.equal(p.get("explorePane").hidden,false);}
 assert.ok(state().modes.explore.clues.length>=1);
 p=newPage();p.get("navExplore").click();assert.match(p.get("explorePane").textContent,/已取得/);


});
