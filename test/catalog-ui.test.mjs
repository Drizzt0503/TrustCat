import {test} from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
const sqlite=await import("node:sqlite").catch(()=>null);
class El{
 constructor(tag="div"){this.tagName=tag;this.children=[];this.style={};this.classList={toggle(){}};this._text="";this._value="";this.hidden=false;}
 append(...items){this.children.push(...items);if(this.tagName==="select"&&this._value===""&&items[0]?.tagName==="option")this.value=items[0].value;}
 replaceChildren(...items){this.children=[];this.append(...items);}
 get textContent(){return this._text+this.children.map(n=>n.textContent??"").join("");}
 set textContent(x){this._text=String(x);this.children=[];}
 set value(v){this._value=String(v);}get value(){return this._value;}
 setAttribute(k,v){this[k]=v;}scrollIntoView(){} click(){if(!this.disabled)return this.onclick?.();}
}
const find=(n,p)=>p(n)?n:n.children.map(x=>find(x,p)).find(Boolean);
const button=(p,text,area="catalogPane")=>find(p.get(area),n=>n.tagName==="button"&&n.textContent===text);
function tap(p,text,area="catalogPane"){const b=button(p,text,area);assert.ok(b&&!b.disabled,text);return b.click();}
function set(p,label,v,area="catalogPane"){const x=find(p.get(area),n=>n["aria-label"]===label);assert.ok(x,label);x.value=v;x.onchange();}
function page(html,saved,base=null){
 const script=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1],byId=new Map();
 for(const [,tag,id] of html.matchAll(/<(\w+)\b[^<>]*\bid="([^"]+)"[^<>]*>/g))byId.set(id,new El(tag));
 for(const id of ["filter","rarityFilter","elementFilter","skillFilter"])byId.get(id).value="all";byId.get("sortCards").value="id";byId.get("balanceProfile").value="player-estimates-v1";byId.get("weather").value="clear";byId.get("speed").value="220";
 const ctx={document:{getElementById:id=>byId.get(id),createElement:t=>new El(t)},localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},setInterval:()=>1,clearInterval(){},setTimeout,confirm:()=>true,prompt:()=>null,console};
 if(base){ctx.window={location:{protocol:"http:"}};ctx.fetch=(url,opts)=>fetch(base+url,opts);}
 vm.runInNewContext(script,ctx);return byId;
}
const planForKey=(saved,key)=>JSON.parse(saved.get(key));
async function wait(fn){for(let i=0;i<120;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}assert.fail("UI timed out");}
test("standalone game entry: view uncollected card, 21-level evidence, edit and reload independent target without gameplay mutations",()=>{
 const html=readFileSync("dist/index.html","utf8"),saved=new Map();let p=page(html,saved);
 p.get("navCatalog").click();assert.equal(p.get("catalogPane").hidden,false);
 assert.match(p.get("catalogPane").textContent,/已收集 6 \/ 287/);
 assert.match(p.get("catalogPane").textContent,/287 張符合/);
 set(p,"收藏狀態","missing");assert.match(p.get("catalogPane").textContent,/281 張符合/);
 set(p,"姓名、原名、卡號","1001");
 assert.match(p.get("catalogPane").textContent,/1 張符合/);
 tap(p,"查看 #1001");assert.match(p.get("catalogPane").textContent,/Lv20/);assert.match(p.get("catalogPane").textContent,/越後之龍/);assert.match(p.get("catalogPane").textContent,/可傳授技能與來源武將/);
 tap(p,"加入目標 #1001");assert.match(p.get("catalogPane").textContent,/缺少 1 種卡/);
 set(p,"目標 火",20);set(p,"目標 地",15);
 assert.match(p.get("catalogPane").textContent,/尚需修練 35 級/);
 set(p,"新增技能目標","必殺");tap(p,"加入技能目標");set(p,"必殺 目標技能等級",5);tap(p,"加入 Active");
 set(p,"規劃名稱","目標測試");set(p,"目標陣型","attack");
 const key=[...saved.keys()].find(k=>k.startsWith("trustcat-catalog-plan-v1:"));
 assert.ok(key);const expected=planForKey(saved,key);assert.equal(expected.name,"目標測試");assert.equal(expected.members[0].training.地,15);assert.ok(expected.members[0].active.length===1);
 assert.equal(saved.get("trustcat-campaign-v1"),undefined,"planning before first play does not create a gameplay save");
 p=page(html,saved);p.get("navCatalog").click();assert.match(p.get("catalogPane").textContent,/上杉謙信/);assert.deepEqual(planForKey(saved,key),expected);
 p.get("navCampaign").click();tap(p,"加入武田軍","campaignPane");const before=saved.get("trustcat-campaign-v1");
 p.get("navCatalog").click();tap(p,"從目前出戰隊伍建立規劃");assert.match(p.get("catalogPane").textContent,/5\/5 名/);assert.equal(saved.get("trustcat-campaign-v1"),before);assert.equal(planForKey(saved,key).members.length,5);
 p.get("navGrowth").click();assert.equal(p.get("catalogPane").hidden,true);assert.equal(p.get("growthPane").hidden,false);
});
test("served account scope: online plans separate from local and other players", {skip:!sqlite,timeout:15000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),"trustcat-catalog-ui-")),child=spawn(process.execPath,["src/server.mjs","--port","18786","--player-db",join(dir,"players.sqlite")],{stdio:["ignore","pipe","pipe"]});
 t.after(async()=>{child.kill();await once(child,"exit");await rm(dir,{recursive:true,force:true});});await once(child.stdout,"data");
 const base="http://127.0.0.1:18786",html=await (await fetch(base)).text(),saved=new Map();let p=page(html,saved,base);
 p.get("navCatalog").click();tap(p,"加入目標 #1001");set(p,"規劃名稱","本地目標");const localKey=[...saved.keys()].find(k=>k.startsWith("trustcat-catalog-plan-v1:local:"));
 p.get("navDuel").click();await wait(()=>button(p,"建立新玩家","duelPane"));find(p.get("duelPane"),e=>e.placeholder==="玩家名稱").value="規劃測試";
 tap(p,"建立新玩家","duelPane");await wait(()=>button(p,"發布目前隊伍","duelPane")&&!button(p,"發布目前隊伍","duelPane").disabled);
 const token=saved.get("trustcat-player-token-v1"),me=async()=>await (await fetch(base+"/api/player-pvp/me",{headers:{Authorization:"Bearer "+token}})).json(),before=await me();
 p.get("navCatalog").click();assert.match(p.get("catalogPane").textContent,/0\/5 名/);
 tap(p,"從目前出戰隊伍建立規劃");set(p,"規劃名稱","伺服器目標");
 const playerKey=[...saved.keys()].find(k=>k.startsWith("trustcat-catalog-plan-v1:player:"));assert.ok(playerKey);assert.ok(!playerKey.includes(token));assert.equal(planForKey(saved,playerKey).name,"伺服器目標");
 assert.deepEqual(await me(),before);
 p.get("navDuel").click();tap(p,"登出回本機","duelPane");p.get("navCatalog").click();assert.equal(planForKey(saved,localKey).name,"本地目標");assert.match(p.get("catalogPane").textContent,/1\/5 名/);
});
