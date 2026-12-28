import {test} from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const sqlite=await import("node:sqlite").catch(()=>null);
// Execute the built HTML bundle and actual network calls; no graphical browser
// is required in CI. The fake DOM exposes visible text, controls and battle SVG.
class El{
 constructor(tag="div"){this.tagName=tag;this.children=[];this.style={};this.classList={toggle(){}};this._text="";this._value="";this.hidden=false;}
 append(...items){this.children.push(...items);if(this.tagName==="select"&&this._value===""&&items[0]?.tagName==="option")this.value=items[0].value;}
 replaceChildren(...items){this.children=[];this.append(...items);}
 get textContent(){return this._text+this.children.map(n=>n.textContent??"").join("");}
 set textContent(x){this._text=String(x);this.children=[];}
 set value(v){this._value=String(v);}get value(){return this._value;}
 setAttribute(k,v){this[k]=v;} scrollIntoView(){} click(){if(!this.disabled)return this.onclick?.();}
}
const find=(n,p)=>p(n)?n:n.children.map(x=>find(x,p)).find(Boolean);
async function wait(fn){for(let i=0;i<150;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}assert.fail("UI condition timed out");}
test("served browser bundle uses formal snapshot controls in all three modes and reads mode-tagged replays",{skip:!sqlite,timeout:25000},async t=>{
 const {PlayerPvpStore}=await import("../src/player-pvp-v1.mjs");
 const dir=await mkdtemp(join(tmpdir(),"trustcat-formal-ui-")),db=join(dir,"players.sqlite"),store=new PlayerPvpStore(db);
 const attacker=store.create({name:"畫面攻方"},42);
 for(let i=1;i<=3;i++){const p=store.create({name:"畫面快照"+i},i);store.publish(p,p.revision);}store.close();
 const child=spawn(process.execPath,["src/server.mjs","--port","18776","--player-db",db],{stdio:["ignore","pipe","pipe"]});
 t.after(async()=>{child.kill();await once(child,"exit");await rm(dir,{recursive:true,force:true});});await once(child.stdout,"data");
 const base="http://127.0.0.1:18776",html=await (await fetch(base)).text(),script=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
 const byId=new Map();for(const [,tag,id] of html.matchAll(/<(\w+)\b[^<>]*\bid="([^"]+)"/g))byId.set(id,new El(tag));
 for(const id of ["filter","rarityFilter","elementFilter","skillFilter"])byId.get(id).value="all";byId.get("sortCards").value="id";byId.get("balanceProfile").value="player-estimates-v1";byId.get("weather").value="clear";byId.get("speed").value="220";
 const stored=new Map([["trustcat-player-token-v1",attacker.token]]),ctx={window:{location:{protocol:"http:"}},fetch:(url,opts)=>fetch(base+url,opts),document:{getElementById:id=>byId.get(id),createElement:t=>new El(t)},localStorage:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},setInterval:()=>1,clearInterval(){},setTimeout,confirm:()=>true,prompt:()=>null,console};
 vm.runInNewContext(script,ctx);byId.get("navDuel").click();
 const text=area=>byId.get(area).textContent,button=(area,label)=>find(byId.get(area),n=>n.tagName==="button"&&(label instanceof RegExp?label.test(n.textContent):n.textContent===label));
 const click=async(area,label)=>{await wait(()=>{const b=button(area,label);return !!b&&!b.disabled;});button(area,label).click();};
 const battle=async()=>{await wait(()=>!byId.get("battle").hidden&&byId.get("board").innerHTML?.includes("iso-svg"));assert.match(byId.get("resultline").textContent,/畫面快照/);byId.get("skip").click();byId.get("back").click();};
 const ready=()=>button("duelPane","發布目前隊伍")&&!button("duelPane","發布目前隊伍").disabled;
 await wait(()=>ready()&&text("duelPane").includes("快照（本地名聲席位）"));
 await click("duelPane","全國對戰・觀看");await battle();await wait(()=>ready()&&text("duelPane").includes("｜全國｜"));
 await click("duelPane",/^正式指名・50糧＋/);await battle();await wait(()=>ready()&&text("duelPane").includes("｜指名｜"));
 byId.get("navLeague").click();await click("leaguePane","報名貓場所");await wait(()=>text("leaguePane").includes("本回賽事鎖定 3 支符合主題的快照"));
 await click("leaguePane","參賽・觀看");await battle();await wait(()=>text("leaguePane").includes("獲獎門檻：1 / 5 場"));
 // War can use the same snapshot pool, but uses independent sortie locks.
 byId.get("navCampaign").click();await click("campaignPane","加入武田軍");await wait(()=>button("campaignPane","前往此路"));
 await click("campaignPane","前往此路");await wait(()=>text("campaignPane").includes("本次出征鎖定 3 支快照"));
 await click("campaignPane","下一戰・觀看");await battle();await wait(()=>text("campaignPane").includes("玩家快照"));
 const retreat=button("campaignPane","撤退回營");if(retreat){await click("campaignPane","撤退回營");await wait(()=>!button("campaignPane","撤退回營"));}
 byId.get("navDuel").click();await wait(()=>ready()&&text("duelPane").includes("｜貓合戰｜")&&text("duelPane").includes("｜貓場所｜"));
 assert.equal(stored.get("trustcat-campaign-v1"),undefined);
});
