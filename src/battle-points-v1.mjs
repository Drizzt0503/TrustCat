// FC2 original battle points: https://web.archive.org/web/20171129133928id_/http://nobunyaganoyabo.wiki.fc2.com/wiki/%E6%94%BB%E7%95%A5%E3%83%A1%E3%83%A2
// One highest verified bonus per category; missing conditions are not invented.
// Use a traced result even for a headless request when attack/captain counts are needed.
export function battlePoints(result,side=0){
 const labels=[],other=1-side,win=result.winner===side;
 const add=(label,points)=>labels.push({label,points});
 const us=result.metrics.filter(m=>m.side===side),them=result.metrics.filter(m=>m.side===other);
 const alive=a=>a.filter(m=>m.hp>0).length;
 if(win&&alive(us)===us.length&&them.length-alive(them)===1)add("最小犧牲",10);
 else if(alive(us)===us.length)add("全員生還",5);
 else if(alive(us)>alive(them))add("兵力優勢",1);
 if(Array.isArray(result.events)){
  const actorSide=new Map(result.metrics.map(m=>[m.id,m.side]));
  const attempts=result.events.filter(e=>["attack","magic","miss"].includes(e.kind));
  const ourAtk=attempts.filter(e=>actorSide.get(e.actor)===side).length,oppAtk=attempts.filter(e=>actorSide.get(e.actor)===other).length;
  if(ourAtk>oppAtk&&ourAtk>=3*Math.max(1,oppAtk))add("怒濤攻擊",10);
  else if(ourAtk>oppAtk&&ourAtk>=2*Math.max(1,oppAtk))add("攻擊猛攻",5);
  else if(ourAtk>oppAtk)add("攻擊優勢",1);
  const headOf=k=>result.initial?.find?.(u=>u.side===k&&u.captain)?.id;
  // initial array is the engine's snapshot; side/captain metadata is retained.
  const ours=headOf(side),theirs=headOf(other);
  if(ours&&theirs){
   const against=id=>attempts.filter(a=>a.target===id&&actorSide.get(a.actor)!==actorSide.get(id));
   const mine=against(ours),theirsAttacked=against(theirs),enemyHead=them.find(m=>m.id===theirs);
   const theirHits=theirsAttacked.filter(a=>a.kind!=="miss"),ourHits=mine.filter(a=>a.kind!=="miss");
   if(win&&enemyHead?.hp===0&&theirHits.length===1)add("一擊必殺",10);
   else if(win&&ourHits.length===0)add("完全防衛",5);
   else if(theirsAttacked.length>mine.length)add("總大將攻擊優勢",1);
  }
 }
 const ownSkills=us.reduce((n,m)=>n+(m.skillActivations??0),0),oppSkills=them.reduce((n,m)=>n+(m.skillActivations??0),0);
 // Source gives example own 0 / enemy 10, not the full hidden inverse formula.
 if(win&&ownSkills===0&&oppSkills>=10)add("不利逆轉",10);
 else if(ownSkills>oppSkills)add("特技優勢",1);
 const uses=result.ultimateUses??[],ourUltimate=uses.filter(x=>x.side===side).length,theirUltimate=uses.filter(x=>x.side===other).length;
 if(win&&ourUltimate>=5&&theirUltimate>=5)add("激戰制霸",10);
 else if(ourUltimate>=3)add("奧義猛攻",5);
 else if(ourUltimate>theirUltimate)add("奧義優勢",1);
 return {points:labels.reduce((n,x)=>n+x.points,0),labels};
}
