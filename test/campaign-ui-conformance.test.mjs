import {test} from "node:test";
import assert from "node:assert/strict";
import {createCampaign,campaignStep} from "../src/campaign-v1.mjs";
import {cardById} from "../src/progression-v1.mjs";
import {mountCampaignUI} from "../public/campaign-ui.js";

class El{
 constructor(tag="div"){this.tagName=tag;this.children=[];this.style={};this.classList={toggle(){}};this._text="";this._value="";this.hidden=false;}
 append(...items){this.children.push(...items);if(this.tagName==="select"&&this._value===""&&items[0]?.tagName==="option")this.value=items[0].value;}
 replaceChildren(...items){this.children=[];this.append(...items);}
 get textContent(){return this._text+this.children.map(n=>n.textContent??"").join("");}
 set textContent(x){this._text=String(x);this.children=[];}
 set value(v){this._value=String(v);} get value(){return this._value;}
 setAttribute(k,v){this[k]=v;}
 click(){if(!this.disabled)this.onclick?.();}
}
const find=(n,p)=>p(n)?n:n.children.map(x=>find(x,p)).find(Boolean);
test("player-facing lineup rejects over-Cost and duplicate names before click; exact Cost 10 works",()=>{
 let state=campaignStep(createCampaign({seed:40}),{type:"draw",count:10}).state;
 const ids=["u1","u7","u8","u10"];state=campaignStep(state,{type:"setArmy",ids,captain:"u1",formation:"defense"}).state;
 assert.equal(ids.reduce((n,id)=>n+cardById(state.owned.find(u=>u.uid===id).cardId).cost,0),8);
 const stored=new Map([["trustcat-campaign-v1",JSON.stringify(state)]]),els=new Map();
 globalThis.document={getElementById:id=>{if(!els.has(id))els.set(id,new El());return els.get(id);},createElement:t=>new El(t)};
 globalThis.localStorage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v)};
 globalThis.confirm=()=>true;
 const ui=mountCampaignUI({replay(){},download(){},research(){}});ui.render("growth");
 const growth=els.get("growthPane"),snapshot=()=>stored.get("trustcat-campaign-v1");
 const select=id=>{const sel=find(growth,e=>e.tagName==="select"&&e.children.some(o=>o.value===id)&&e.children.length===state.owned.length);assert.ok(sel,id);sel.value=id;sel.onchange();return find(growth,e=>e.tagName==="button"&&e.textContent==="加入隊伍");};
 assert.match(growth.textContent,/貓合戰單場勝 100／和 60／敗 40/);
 assert.match(growth.textContent,/其他模式依各自報酬規則取得寶石/);
 const before=snapshot(),tooMuch=select("u12");assert.equal(tooMuch.disabled,true);assert.match(growth.textContent,/加入後 Cost 10.5，不得超過 10/);tooMuch.click();assert.equal(snapshot(),before);
 const dup=select("u14");assert.equal(dup.disabled,true);assert.match(growth.textContent,/同名武將不能同時出戰/);dup.click();assert.equal(snapshot(),before);
 const current=select("u1");assert.equal(current.disabled,true);assert.match(growth.textContent,/此武將已上陣/);
 const valid=select("u15");assert.equal(valid.disabled,false);valid.click();const after=JSON.parse(snapshot());assert.deepEqual(after.army.ids,[...ids,"u15"]);assert.equal(after.army.ids.reduce((n,id)=>n+cardById(after.owned.find(u=>u.uid===id).cardId).cost,0),10);
 assert.equal(select("u12").disabled,true);assert.match(growth.textContent,/隊伍已滿五名/);
});
