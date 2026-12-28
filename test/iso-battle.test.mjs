import {test} from "node:test";
import assert from "node:assert/strict";
import {isoLayout,isoBattleMarkup} from "../public/iso-battle.js";
import {makeScenarioV3,simulateV3} from "../src/v3.mjs";
const scenario=makeScenarioV3(),trace=simulateV3(scenario,{seed:42,trace:true});
test("isometric coordinate mapping preserves all tiles and opposite projected axes",()=>{
 const b=trace.board,l=isoLayout(b);const pts=[];
 for(let y=0;y<b.height;y++)for(let x=0;x<b.width;x++){const p=l.project(x,y);assert.ok(p.x>=0&&p.x<=l.width&&p.y>=0&&p.y<=l.height);pts.push(p.x+","+p.y)}
 assert.equal(new Set(pts).size,b.width*b.height);const p=l.project(0,0),a=l.project(1,0),c=l.project(0,1);assert.equal(a.x-p.x,p.x-c.x);assert.equal(a.y-p.y,c.y-p.y);
});
test("static view displays original unit ids, no animations on skip/reduced motion; never mutates state",()=>{
 const snapshot=structuredClone(trace.initial),svg=isoBattleMarkup(snapshot,trace.board);assert.match(svg,/viewBox="0 0 [0-9]+ [0-9.]+"/);
 assert.equal((svg.match(/class="iso-unit"/g)||[]).length,snapshot.length);for(const u of snapshot)assert.ok(svg.includes('data-unit="'+u.id+'"'));
 assert.doesNotMatch(svg,/<animate/);assert.deepEqual(snapshot,trace.initial);
});
test("render movement uses actual replay path ending at unit position",()=>{
 const e=trace.events.find(e=>e.kind==="move"),previous=trace.events[e.index-1]?.state??trace.initial;
 const svg=isoBattleMarkup(e.state,trace.board,e,{duration:800,previous});assert.match(svg,/<animateTransform attributeName="transform" type="translate" values="[^"]*;0 0" dur="800ms"/);assert.equal((svg.match(/class="iso-unit"/g)||[]).length,e.state.length);
});
test("all replay snapshots render without undefined/NaN; every combat event uses actual outcome",()=>{
 const stateBefore=structuredClone(trace);
 for(const e of trace.events){const p=trace.events[e.index-1]?.state??trace.initial,svg=isoBattleMarkup(e.state,trace.board,e,{duration:400,previous:p});
  assert.doesNotMatch(svg,/\b(?:NaN|undefined|Infinity)\b/);
  if(e.kind==="attack"||e.kind==="magic")assert.ok(svg.includes("−"+e.amount));
  if(e.kind==="heal")assert.ok(svg.includes("+"+e.amount));
  if(e.kind==="skill")assert.ok(svg.includes(e.skill.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]))));
  if(e.kind==="ko")assert.ok(svg.includes("退場"));
 }assert.deepEqual(trace,stateBefore);
});
test("terrain visual variants and safe custom scenario names",()=>{
 const b={width:4,height:4,terrain:"mountain",tiles:[{x:0,y:0,kind:"water"},{x:1,y:0,kind:"forest"},{x:0,y:1,kind:"rock"},{x:2,y:1,kind:"blocked"}]};
 const u={...trace.initial[0],x:1,y:1,id:'<test>',name:'<img onerror=bad()>',captain:true};const svg=isoBattleMarkup([u],b,{kind:"skill",actor:u.id,skill:'<unsafe>'},{duration:500,weather:"rain"});
 assert.match(svg,/url\(#waterTile\)/);assert.match(svg,/&lt;img onerror=bad\(\)&gt;/);assert.match(svg,/&lt;unsafe&gt;/);assert.doesNotMatch(svg,/<img|<unsafe>/);assert.match(svg,/\#d6eef0/);
});
