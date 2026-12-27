// Lv5 anchors are player estimates; unmeasured level curves are experimental.
// Keep standalone v3 scenarios without skillGrowthProfile exactly reproducible.
export const SKILL_GROWTH_PROFILE="growth-v1";
export const LEVEL_SKILLS=["守護","陣中見舞","活法","早合","治療","德之心","必殺","熟練","連擊","狙擊","反擊","貓足","竹束","馬沓","迅速","伏兵看破","馬迴眾","鼓舞","投石","傳令","底力","援護射擊"];
const ratio=lv=>.6+.08*lv;
const scaledEffect=(e,lv)=>({...e,...(e.power!==undefined?{power:e.power*ratio(lv)}:{}),...(e.factor!==undefined?{factor:1+(e.factor-1)*lv/5}:{}),...(e.add!==undefined?{add:e.stat==="move"?e.add:e.add*lv/5}:{}),...(e.onHit?{onHit:e.onHit.map(x=>x.chance!==undefined?{...x,chance:x.chance*ratio(lv)}:{...x})}:{})});
export function skillAtLevel(name,d,lv,{modern=false}={}){
 if(!lv)return d;
 if(name==="早合"){d={...d,weight:-5*lv,modifiers:d.modifiers.map(m=>({...m,factor:1+.05*lv}))};}
 else if(name==="活法")d={...d,modifiers:d.modifiers.map(m=>({...m,factor:1+.08*lv}))};
 else if(name==="守護")d={...d,chance:.1*lv};
 else if(name==="陣中見舞")d={...d,selector:{...d.selector,radius:Math.ceil(lv/2)},...(modern?{effects:d.effects.map(e=>scaledEffect(e,lv))}:{})};
 else if(modern&&LEVEL_SKILLS.includes(name)){
  d={...d,...(d.modifiers?{modifiers:d.modifiers.map(m=>scaledEffect(m,lv))}:{}),...(d.effects?{effects:d.effects.map(e=>scaledEffect(e,lv))}:{}),...(d.reaction?.effects?{reaction:{...d.reaction,effects:d.reaction.effects.map(e=>scaledEffect(e,lv))},chance:d.chance*ratio(lv)}:{})};
  if(name==="迅速"||name==="馬沓")d.weight=Math.round(d.weight*lv/5);
  if(name==="傳令"||name==="伏兵看破")d.selector={...d.selector,radius:Math.max(1,Math.floor(d.selector.radius*ratio(lv)))};
 }
 return d;
}
