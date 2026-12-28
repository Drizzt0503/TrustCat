// No resource or save edits. Fixed seed, normal player actions only.
import assert from "node:assert/strict";
import {createCampaign,campaignStep,sortieRice} from "../src/campaign-v1.mjs";
import {cardById} from "../src/progression-v1.mjs";
import {modeRice} from "../src/mode-battle-v1.mjs";
import {leagueRice} from "../src/league-v1.mjs";
import {DUEL_CATALOG} from "../src/duel-v1.mjs";
let s=createCampaign({seed:Number(process.argv[2]??42)}),actions=0;
const act=(type,extra={})=>{const z=campaignStep(s,{type,...extra},{trace:false});s=z.state;actions++;return z;};
const ensureRice=n=>{for(let tries=0;s.wallet.rice<n&&tries<30;tries++){if(s.harvestDay===s.worldDay)act(!s.campaign.faction||s.campaign.status!=="open"?"advanceWorldDay":"settleDay");act("harvest");}assert.ok(s.wallet.rice>=n,"rice cap too small");};
const recover=()=>{const missing=s.owned.filter(u=>s.army.ids.includes(u.uid)).reduce((n,u)=>n+1000-u.hp,0);if(missing){ensureRice(Math.ceil(missing/s.rules.restHpPerRice));act("rest");}};
const battle=(type,extras={})=>{recover();ensureRice(modeRice(s));return act(type,extras).battle.summary;};
act("harvest");let fights=0;while(s.modes.bandit.territories.oda.intimacy===0&&fights++<20){const t=s.modes.bandit.territories.oda;battle(t.progress>=4?"banditEnemy":"banditFight",{star:1});}
assert.ok(s.modes.bandit.territories.oda.intimacy>=1);
const card=s.owned[0];act("train",{uid:card.uid,element:cardById(card.cardId).element});act("draw",{count:1});
act("leagueJoin");for(let day=1;day<=3;day++){for(let k=0;k<5;k++){ensureRice(leagueRice(s));act("leagueFight");}act("leagueSettleDay");}
assert.equal(s.modes.league.status,"completed");
ensureRice(50);act("duelNational");ensureRice(50);act("duelNamed",{opponent:DUEL_CATALOG.opponents.find(o=>o.friend).id});
fights=0;while(s.modes.story.chapter===1&&fights++<20)battle("storyBattle");assert.equal(s.modes.story.chapter,2);
act("storyClaim",{kind:"chapter",index:1});
recover();ensureRice(sortieRice(s));act("join",{faction:"takeda"});act("startSortie",{lane:"north"});const war=act("battle").battle.summary;if(s.sortie)act("retreat");act("settleDay");
console.log(JSON.stringify({seed:s.seed,actions,worldDay:s.worldDay,owned:s.owned.length,training:s.owned[0].training,bandit:s.modes.bandit.territories.oda,league:s.modes.league.settlements.map(x=>({day:x.day,played:x.played,rank:x.position})),duel:s.modes.duel.national,named:s.modes.duel.named,story:s.modes.story.chapter,war:{outcome:war.title,points:s.campaign.points},wallet:s.wallet},null,2));
