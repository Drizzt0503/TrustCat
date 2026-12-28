import {freshBandit,validateBandit,banditStep,BANDIT_CATALOG} from "./bandit-v1.mjs";
import {freshStory,validateStory,storyStep,STORY_CATALOG} from "./story-v1.mjs";
import {ensure,numeric} from "./skill-schema-v3.mjs";
const modes={bandit:{fresh:freshBandit,validate:validateBandit,step:banditStep,BANDIT_CATALOG},story:{fresh:freshStory,validate:validateStory,step:storyStep,STORY_CATALOG}};
export const GAME_MODE_CATALOG={bandit:BANDIT_CATALOG,story:STORY_CATALOG};
export const GAME_MODE_NAMES=Object.keys(modes);
export function freshModes(seed){return {version:1,stats:{wins:0,losses:0,draws:0},rngState:(seed^0x165667b1)>>>0,...Object.fromEntries(Object.entries(modes).map(([k,v])=>[k,v.fresh()]))};}
export function validateModes(raw,seed){
 const m=raw??freshModes(seed);ensure(m&&typeof m==="object"&&!Array.isArray(m)&&m.version===1,"玩法存檔版本無效");
 numeric(m.rngState,0,4294967295,"玩法 seed",true);
 const out={...m,stats:m.stats??{wins:0,losses:0,draws:0}};for(const k of ["wins","losses","draws"])numeric(out.stats[k],0,1e9,"玩法戰績 "+k,true);for(const [k,v] of Object.entries(modes)){out[k]=m[k]??v.fresh();v.validate(out[k]);}
 return out;
}
export function dispatchMode(s,a,options){
 const k=GAME_MODE_NAMES.find(k=>a.type.startsWith(k));ensure(k,"未知行動 "+a.type);ensure(!s.sortie,"合戰出征中，請先撤退或結束出征");
 const z=modes[k].step(s,a,options);ensure(z&&typeof z.event==="string","玩法行動結果無效");return z;
}
