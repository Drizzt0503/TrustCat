/** Read-only encounter-design catalog. Distinguishes historical evidence from
 * proposed lineups; does not change the active PvE resolver or saved battles. */
import {STORY_CHAPTERS,STORY_SOURCES} from "../data/story-v1.mjs";
import {BANDIT_TIERS,PROMOTION_TIERS,BANDIT_SOURCES} from "../data/bandit-v1.mjs";
import {EXPLORATION_SECOND_TEAM,EXPLORE_SOURCES} from "../data/explore-v1.mjs";
import {storyStage} from "./story-v1.mjs";
import {cardById} from "./progression-v1.mjs";
export const PVE_SOURCE_EXTRAS={
 banditRules:"https://xm-game.yeyou.com/ziliao/xinshou_6.shtml",
 banditCounterplay:"https://forum.gamer.com.tw/Co.php?bsn=19881&sn=22194",
 originalContext:"https://gnn.gamer.com.tw/detail.php?sn=64983",
 chronicleLaunch:"https://tw.hehagame.com/html/news/a/20130220/54555.shtml",
 chronicleRules:"https://forum.gamer.com.tw/C.php?bsn=19881&snA=32466",
 chronicleLaterGuide:"https://kisekinobunyaga.blog.jp/archives/cat_899012.html"
};
const member=(id,evidence)=>({id,name:cardById(id).name,cost:cardById(id).cost,evidence});
const storyProposals=STORY_CHAPTERS.flatMap(chapter=>chapter.acts.map(a=>{
 const encounter=storyStage({chapter:chapter.chapter,act:a.act,lap:1,complete:false,enemyHp:null});
 const roster=[member(a.captain,"indexed-captain-"+a.match)];let cost=roster[0].cost;
 // Companion *proposal* from documented captains in the same chapter.
 // Prioritize same lord/location. Their presence in this exact battle is NOT verified.
 const candidates=chapter.acts.filter(x=>x.act!==a.act&&x.match!=="proxy")
  .sort((x,y)=>Number(y.lord===a.lord)-Number(x.lord===a.lord)||Number(y.place===a.place)-Number(x.place===a.place)||Math.abs(x.act-a.act)-Math.abs(y.act-a.act));
 const add=(id,tag)=>{
  const c=cardById(id);if(roster.length>=encounter.ids.length||cost+c.cost>10||roster.some(r=>r.name===c.name))return;
  roster.push(member(id,tag));cost+=c.cost;
 };
 for(const other of candidates)add(other.captain,"same-chapter-proposal");
 for(const id of encounter.ids)add(id,"legacy-placeholder");
 return {chapter:chapter.chapter,act:a.act,title:chapter.title,lord:a.lord,place:a.place,historicalCaptain:a.historicalCaptain,match:a.match,
  activeIds:encounter.ids,proposedRoster:roster,cost,formation:encounter.formation,hp:encounter.hp,
  formationHpEvidence:"current-design-not-recovered",source:STORY_SOURCES.chapters};
}));
export const PVE_ENCOUNTER_REFERENCE={
 schema:1,
 policy:{pvp:"player-published-snapshot",pve:"fixed-encounter-catalog",historical:"observed facts only",proposal:"design hypothesis; non-active until independently reviewed"},
 bandit:{
  sources:{...BANDIT_SOURCES,rules:PVE_SOURCE_EXTRAS.banditRules,counterplay:PVE_SOURCE_EXTRAS.banditCounterplay},
  facts:"原版賊兵隨親密度提升星級，升階敵軍需獨立擊敗；早期攻略依一至三星及地形建議不同反制隊伍。",
  limitation:"目前未找到逐星敵隊完整卡號、素質、技能或兵力表；保留原設計隊伍，禁止標為原版。",
  tiers:BANDIT_TIERS.map(t=>({star:t.star,formationEvidence:"designed",teams:t.groups.map(g=>({name:g.name,formation:g.formation,map:g.map,weather:g.weather,roster:g.ids.map(id=>member(id,"design-placeholder"))}))})),
  promotions:PROMOTION_TIERS.map((t,i)=>({star:i+1,formation:t.formation,roster:t.ids.map(id=>member(id,"design-placeholder"))}))
 },
 story:{sources:{...STORY_SOURCES,rulesCommunity:PVE_SOURCE_EXTRAS.chronicleRules,lateGuide:PVE_SOURCE_EXTRAS.chronicleLaterGuide},
  limitation:"關卡及隊長來自2013年表；同章其他隊長僅為陪將設計候選，不聲稱原敵軍編成。後期戰記特殊補正不能直接套到初版。",
  stages:storyProposals},
 exploration:{sources:EXPLORE_SOURCES,
  first:{star:4,status:"design-placeholder",note:"第一戰完整敵人表仍缺"},
  second:{star:7,status:"observed-partial",team:EXPLORATION_SECOND_TEAM,note:"原版五人、兵力與25項能力有2013年表；部分技能及卡片替代仍保留註記。"}}
};
