import {test} from "node:test";
import assert from "node:assert/strict";
import {PVE_ENCOUNTER_REFERENCE as ref} from "../src/pve-encounter-reference.mjs";
import {storyStage} from "../src/story-v1.mjs";
import {STORY_CHAPTERS} from "../data/story-v1.mjs";
test("fixed PvE source catalog separates recovered facts, proposals, and legacy enemies",()=>{
 assert.equal(ref.story.stages.length,150);assert.equal(ref.bandit.tiers.length,7);
 let proposals=0;
 for(const x of ref.story.stages){
  const act=STORY_CHAPTERS[x.chapter-1].acts[x.act-1],base=storyStage({chapter:x.chapter,act:x.act,lap:1});
  assert.deepEqual(x.activeIds,base.ids);
  assert.equal(x.proposedRoster[0].id,act.captain);
  assert.equal(x.proposedRoster[0].evidence,"indexed-captain-"+act.match);
  assert.equal(x.proposedRoster.length<=x.activeIds.length,true);
  assert.equal(x.cost,x.proposedRoster.reduce((n,u)=>n+u.cost,0));assert.ok(x.cost<=10);
  assert.equal(new Set(x.proposedRoster.map(u=>u.name)).size,x.proposedRoster.length);
  for(const u of x.proposedRoster.slice(1)){
   assert.ok(["same-chapter-proposal","legacy-placeholder"].includes(u.evidence));
   if(u.evidence==="same-chapter-proposal"){proposals++;assert.ok(STORY_CHAPTERS[x.chapter-1].acts.some(a=>a.captain===u.id&&a.match!=="proxy"));}
  }
 }
 assert.ok(proposals>100);
 assert.ok(ref.bandit.tiers.every(t=>t.teams.every(x=>x.roster.every(u=>u.evidence==="design-placeholder"))));
 assert.equal(ref.exploration.second.team.members.length,5);
 assert.equal(ref.exploration.second.team.hp,1200);
 assert.equal(ref.exploration.first.status,"design-placeholder");
});
