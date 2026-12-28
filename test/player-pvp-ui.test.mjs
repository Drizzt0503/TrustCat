import {test} from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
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
 setAttribute(k,v){this[k]=v;} scrollIntoView(){} click(){if(!this.disabled)return this.onclick?.();}
}
const find=(n,p)=>p(n)?n:n.children.map(x=>find(x,p)).find(Boolean);
async function wait(fn){for(let i=0;i<100;i++){if(fn())return;await new Promise(r=>setTimeout(r,25));}assert.fail("UI condition timed out");}
test("served browser bundle: two distinct players publish, challenge, replay and resume without changing local save",{skip:!sqlite,timeout:15000},async t=>{
 const {PlayerPvpStore}=await import("../src/player-pvp-v1.mjs"),{runPopulation}=await import("../src/simulated-players-v1.mjs");
 const dir=await mkdtemp(join(tmpdir(),"trustcat-pvp-ui-")),db=join(dir,"players.sqlite");
 const store=new PlayerPvpStore(db);runPopulation(store,{pool:"ui",players:1,days:1});store.close();
 const child=spawn(process.execPath,["src/server.mjs","--port","18768","--player-db",db],{stdio:["ignore","pipe","pipe"]});
 t.after(async()=>{child.kill();await once(child,"exit");await rm(dir,{recursive:true,force:true});});
 await once(child.stdout,"data");const base="http://127.0.0.1:18768";
 const html=await (await fetch(base)).text(),script=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
 const page=saved=>{
  const byId=new Map();for(const [,tag,id] of html.matchAll(/<(\w+)\b[^<>]*\bid="([^"]+)"[^<>]*>/g))byId.set(id,new El(tag));
  for(const id of ["filter","rarityFilter","elementFilter","skillFilter"])byId.get(id).value="all";byId.get("sortCards").value="id";byId.get("balanceProfile").value="player-estimates-v1";byId.get("weather").value="clear";byId.get("speed").value="220";
  const ctx={window:{location:{protocol:"http:"}},fetch:(url,opts)=>fetch(base+url,opts),document:{getElementById:id=>byId.get(id),createElement:t=>new El(t)},localStorage:{getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},setInterval:()=>1,clearInterval(){},setTimeout,confirm:()=>true,prompt:()=>null,console};
  vm.runInNewContext(script,ctx);byId.get("navDuel").click();return byId;
 };
 const storedA=new Map(),storedB=new Map();let a=page(storedA),b=page(storedB);
 const button=(p,label,area="duelPane")=>find(p.get(area),n=>n.tagName==="button"&&n.textContent===label);
 const tap=(p,label,area)=>{const el=button(p,label,area);assert.ok(el&&!el.disabled,label);el.click();};
 async function register(p,name){await wait(()=>button(p,"建立新玩家"));find(p.get("duelPane"),e=>e.placeholder==="玩家名稱").value=name;tap(p,"建立新玩家");await wait(()=>button(p,"發布目前隊伍")&&!button(p,"發布目前隊伍").disabled);}
 await register(a,"進攻");await register(b,"防守");
 assert.match(a.get("duelPane").textContent,/模擬玩家 · balanced/);
 tap(a,"自動配對模擬玩家");await wait(()=>!a.get("battle").hidden&&a.get("resultline").textContent.includes("模擬 ui-001"));a.get("back").click();
 await wait(()=>button(a,"發布目前隊伍")&&!button(a,"發布目前隊伍").disabled);
 tap(b,"發布目前隊伍");
 await wait(()=>b.get("campaignNotice").textContent==="目前隊伍已發布");
 tap(a,"重新整理隊伍");await wait(()=>a.get("duelPane").textContent.includes("防守｜真實玩家")&&button(a,"挑戰・觀看")&&!button(a,"挑戰・觀看").disabled);
 tap(a,"挑戰・觀看");await wait(()=>!a.get("battle").hidden&&a.get("board").innerHTML?.includes("iso-svg"));
 a.get("skip").click();a.get("back").click();
 await wait(()=>button(a,"回放")&&!button(a,"回放").disabled);
 tap(a,"回放");await wait(()=>!a.get("battle").hidden);a.get("back").click();
 await wait(()=>button(a,"發布目前隊伍")&&!button(a,"發布目前隊伍").disabled);
 a.get("navGrowth").click();tap(a,"抽 1 張","growthPane");await wait(()=>a.get("campaignWallet").textContent.includes("寶石 900"));
 assert.equal(storedA.get("trustcat-campaign-v1"),undefined);
 a=page(storedA);await wait(()=>a.get("duelPane").textContent.includes("存檔版本 1"));
 tap(a,"登出回本機");assert.match(a.get("campaignWallet").textContent,/寶石 1000/);assert.equal(storedA.get("trustcat-player-token-v1"),undefined);
});
