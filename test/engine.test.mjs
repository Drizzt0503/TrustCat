import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {simulate,batch,validateScenario} from "../src/engine.mjs";
const example=()=>JSON.parse(readFileSync(new URL("../examples/skirmish.json",import.meta.url),"utf8"));
const unit=(id,x,y,more={})=>({id,name:id,x,y,cost:1,captain:false,type:"infantry",maxHp:10,attack:4,defense:0,speed:1,move:0,range:1,skill:{kind:"none"},...more});
const fixture=()=>({board:{width:5,height:5,tiles:[]},rules:{maxRounds:2,damageVariance:0,defenseScale:0,guardMultiplier:1},teams:[{name:"A",units:[unit("cap",1,1,{captain:true,maxHp:6,attack:0}),unit("guard",1,2,{maxHp:8,skill:{kind:"guard"}}),unit("striker",3,2,{attack:3,range:2,speed:2})]},{name:"B",units:[unit("enemy",3,1,{captain:true,maxHp:6,attack:4,range:3,speed:3,priority:"captain"})]}]});
test("deterministic replay; trace does not change battle result; input immutable",()=>{
  const s=example(),before=JSON.stringify(s),a=simulate(s,{seed:42}),b=simulate(s,{seed:42}),c=simulate(s,{seed:42,trace:false});
  assert.deepEqual(a,b);assert.equal(JSON.stringify(s),before);
  const {initial,events,board,...summary}=a;assert.deepEqual(summary,c);
  assert.equal(events.at(-1).kind,"end");assert.equal(events.at(-1).winner,a.winner);
});
test("adjacent guard intercepts; same team shifted away loses",()=>{
  const s=fixture();let a=simulate(s,{seed:1});assert.equal(a.winner,0);assert.ok(a.events.some(e=>e.kind==="intercept"));
  s.teams[0].units[1].x=0;s.teams[0].units[1].y=4;
  a=simulate(s,{seed:1});assert.equal(a.winner,1);assert.ok(!a.events.some(e=>e.kind==="intercept"));
});
test("blocked squares, occupied squares, HP bounds, and movement budget respected across seeds",()=>{
  const s=example(),map=new Map(s.teams.flatMap(t=>t.units.map(u=>[u.id,u]))),blocked=new Set(s.board.tiles.filter(t=>t.kind==="blocked").map(t=>t.x+","+t.y));
  for(let seed=0;seed<20;seed++){
    const r=simulate(s,{seed});let moved=new Set();
    for(const e of r.events){if(e.kind==="round")moved=new Set();if(e.kind==="move"){
      assert.ok(e.path.length<=map.get(e.actor).move);assert.ok(!moved.has(e.actor));moved.add(e.actor);
      let p=e.from;for(const step of e.path){assert.equal(Math.abs(p.x-step.x)+Math.abs(p.y-step.y),1);assert.ok(!blocked.has(step.x+","+step.y));p=step;}
    }
      const occupied=new Set();for(const u of e.state){assert.ok(u.hp>=0&&u.hp<=u.maxHp);if(u.hp>0){const k=u.x+","+u.y;assert.ok(!occupied.has(k)&&!blocked.has(k));occupied.add(k);}}
    }
  }
});
test("batch equals independent headless runs",()=>{
 const s=example(),b=batch(s,{seed:5,count:12});const wins=[0,0];let draws=0;
 for(let i=0;i<12;i++){const a=simulate(s,{seed:i+5,trace:false});assert.equal(b.outcomes[i].winner,a.winner);if(a.winner===null)draws++;else wins[a.winner]++;}
 assert.deepEqual(b.wins,wins);assert.equal(b.draws,draws);assert.equal(b.wins.reduce((n,v)=>n+v,draws),12);
});
test("round limit yields draw, unreachable opponents cannot move through barriers",()=>{
 const s={board:{width:5,height:3,tiles:[0,1,2].map(y=>({x:2,y,kind:"blocked"}))},rules:{maxRounds:3},teams:[{name:"A",units:[unit("a",0,1,{captain:true,move:3})]},{name:"B",units:[unit("b",4,1,{captain:true,move:3})]}]};
 const r=simulate(s);assert.equal(r.reason,"round_limit");assert.equal(r.winner,null);assert.equal(r.rounds,3);assert.equal(r.metrics[0].moves,0);
});
test("invalid scenarios and execution options rejected",()=>{
 const s=example();s.teams[1].units[0].x=1;s.teams[1].units[0].y=3;assert.throws(()=>validateScenario(s),/occupied/);
 const t=example();t.teams[0].units[0].cost=10;assert.throws(()=>validateScenario(t),/cost/);
 assert.throws(()=>simulate(example(),{seed:-1}),/seed/);
 assert.throws(()=>batch(example(),{count:10001}),/count/);
});
