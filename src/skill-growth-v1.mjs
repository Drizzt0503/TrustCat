// Lv5 anchors are player estimates; unmeasured level curves are experimental.
// Keep standalone v3 scenarios without skillGrowthProfile exactly reproducible.
export const LEGACY_SKILL_GROWTH_PROFILE="growth-v1";
export const SKILL_GROWTH_PROFILE="growth-v2";
const LEGACY_LEVEL_SKILLS=["守護","陣中見舞","活法","早合","治療","德之心","必殺","熟練","連擊","狙擊","反擊","貓足","竹束","馬沓","迅速","伏兵看破","馬迴眾","鼓舞","投石","傳令","底力","援護射擊"];
export const LEVEL_SKILLS=[...LEGACY_LEVEL_SKILLS,...("三段射擊 突擊 渾身 必中 焙烙玉 雨火繩 一騎驅 爪磨 軍配 橫槍 陣羽織 小荷馱 威壓 逗貓 禁錮 緩兵 貓餌 伏兵 威壓・改 喝破 貓柳 奇襲 木天蓼 陣太鼓 威嚇射擊 貓叫聲 足止").split(" ")];
const ratio=lv=>.6+.08*lv;
const scaledEffect=(e,lv)=>({...e,...(e.power!==undefined?{power:e.power*ratio(lv)}:{}),...(e.factor!==undefined?{factor:1+(e.factor-1)*lv/5}:{}),...(e.add!==undefined?{add:e.stat==="move"?e.add:e.add*lv/5}:{}),...(e.onHit?{onHit:e.onHit.map(x=>x.chance!==undefined?{...x,chance:x.chance*ratio(lv)}:{...x})}:{})});
export function skillAtLevel(name,d,lv,{modern=false,audited=modern,fc2=false}={}){
 if(!lv)return d;
 if(name==="早合"){d={...d,weight:-5*lv,modifiers:d.modifiers.map(m=>({...m,factor:1+.05*lv}))};}
 else if(name==="活法")d={...d,modifiers:d.modifiers.map(m=>({...m,factor:1+.08*lv}))};
 else if(name==="守護")d={...d,chance:.1*lv};
 else if(name==="陣中見舞")d={...d,selector:{...d.selector,radius:Math.ceil(lv/2)},...(modern?{effects:d.effects.map(e=>scaledEffect(e,lv))}:{})};
 else if(modern&&(audited?LEVEL_SKILLS:LEGACY_LEVEL_SKILLS).includes(name)){
  d={...d,...(d.modifiers?{modifiers:d.modifiers.map(m=>scaledEffect(m,lv))}:{}),...(d.effects?{effects:d.effects.map(e=>scaledEffect(e,lv))}:{}),...(d.reaction?.effects?{reaction:{...d.reaction,effects:d.reaction.effects.map(e=>scaledEffect(e,lv))},chance:d.chance*ratio(lv)}:{})};
  if(audited&&!LEGACY_LEVEL_SKILLS.includes(name)&&d.trigger==="turn"){d.chance*=ratio(lv);if(name==="威壓・改")d.chance=lv===1?.20:lv===2?.15:.10;}
  if(audited&&name==="陣太鼓")d.effects=d.effects?.map(x=>x.stat==="ultimateCharge"?{...x,add:lv/5}:x);
  if(name==="迅速"||name==="馬沓")d.weight=Math.round(d.weight*lv/5);
  if(audited&&name==="傳令")d.selector={...d.selector,radius:lv+1};else if(name==="傳令"||name==="伏兵看破")d.selector={...d.selector,radius:Math.max(1,Math.floor(d.selector.radius*ratio(lv)))};
  if(audited&&name==="鼓舞")d.selector={...d.selector,radius:lv};
 }
 if(fc2&&name==="馬沓")d.modifiers=d.modifiers.map(m=>m.stat==="move"?{...m,add:lv===5?2:1}:m);
 return d;
}
