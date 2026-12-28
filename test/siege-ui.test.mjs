import {test} from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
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

test("standalone battle page: choose attack side, change starting camp, move and play gate replay, reload, finish",()=>{
 const html=readFileSync("dist/index.html","utf8"),saved=new Map();let p=page(html,saved);
 p.get("navSiege").click();assert.equal(p.get("siegePane").hidden,false);assert.match(p.get("siegePane").textContent,/40虛擬分鐘/);
 tap(p,"開啟 安土城","siegePane");tap(p,"加入攻方","siegePane");tap(p,"切換一之陣","siegePane");
 const grid=find(p.get("siegePane"),n=>n.className==="siegeGrid");assert.equal(grid.children.length,72);
 assert.match(grid.children[64].textContent,/我方/);assert.ok(grid.children[46].disabled);assert.ok(!grid.children[55].disabled);
 grid.children[55].click();
 if(!p.get("battle").hidden&&p.get("board").innerHTML?.includes("iso-svg")){p.get("skip").click();p.get("back").click();}
 const challenge=button(p,"挑戰・觀看","siegePane");if(challenge&&!challenge.disabled){challenge.click();assert.match(p.get("board").innerHTML,/iso-svg/);p.get("skip").click();p.get("back").click();}
 const before=JSON.parse(saved.get("trustcat-campaign-v1"));assert.ok(before.modes.siege.match.minute>0);p=page(html,saved);p.get("navSiege").click();assert.match(p.get("siegePane").textContent,/今日參戰 1 \/ 3/);
 tap(p,"退出本陣","siegePane");assert.match(p.get("siegePane").textContent,/本陣結束：退出/);assert.equal(JSON.parse(saved.get("trustcat-campaign-v1")).modes.siege.rounds.length,1);
 p.get("navCampaign").click();assert.equal(p.get("siegePane").hidden,true);assert.match(p.get("campaignPane").textContent,/加入武田軍/);
});
