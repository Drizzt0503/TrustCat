// Original vector artwork; presentation only. Coordinates and outcomes are read from replay.
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));
const tint=["#c69e75","#eee0c6","#c0c0b2","#b98159","#e5c8a8","#aaa4a2"];
const elementColor={火:"#e7a16e",地:"#c8b17b",風:"#a9d49a",水:"#7bc9e5",空:"#bba0e4"};
const key=(x,y)=>x+","+y;
const fmt=x=>Number(x.toFixed(2));
const n=v=>Number.isFinite(v)?v:0;
export function isoLayout(board){
 const w=board.width,h=board.height,tileW=74,tileH=37,hw=tileW/2,hh=tileH/2;
 const padding=32,top=93,width=(w+h)*hw+padding*2,height=(w+h)*hh+top+60;
 const project=(x,y)=>({x:padding+h*hw+(x-y)*hw,y:top+(x+y)*hh});
 return {width,height,hw,hh,project,tileW,tileH};
}
const poly=(pts,fill,extra="")=>'<polygon points="'+pts.map(p=>fmt(p.x)+','+fmt(p.y)).join(" ")+'" fill="'+fill+'" '+extra+'/>';
const anim=(type,values,dur,extra="")=>dur>0?'<animateTransform attributeName="transform" type="'+type+'" values="'+values+'" dur="'+dur+'ms" fill="freeze" '+extra+'/>':"";
const scalar=(attr,values,dur,extra="")=>dur>0?'<animate attributeName="'+attr+'" values="'+values+'" dur="'+dur+'ms" fill="freeze" '+extra+'/>':"";
const xy=p=>fmt(p.x)+" "+fmt(p.y);
const hash=(x,y)=>((x*1543+y*2017+733)>>>0)%31;
function diamond(p,hw,hh){return [{x:p.x,y:p.y-hh},{x:p.x+hw,y:p.y},{x:p.x,y:p.y+hh},{x:p.x-hw,y:p.y}];}
function terrainTile(p,x,y,kind,hw,hh,active,mountain){
 const t=hash(x,y),green=mountain?["#a3b27a","#a8b781","#96ac72","#aeb783"]:["#a3bc75","#adc780","#9cb66e","#b2c780"];
 const color=["water","pond","shallow"].includes(kind)?"url(#waterTile)":kind==="wasteland"?"#c6ad7c":kind==="horseFence"?"#bfbc8e":kind==="mountainGround"?"#a19b7f":kind==="rock"||kind==="blocked"?"#a49c7a":kind==="forest"?"#839e68":kind==="grass"?"#b7c990":green[t%4];
 const pts=diamond(p,hw,hh);let s=poly(pts,color,'stroke="#405e46" stroke-opacity=".19" stroke-width=".9"');
 if(["water","pond","shallow"].includes(kind)){s+='<g stroke="#c6f1df" stroke-opacity=".67" stroke-width="1.4" fill="none"><path d="M'+(p.x-17)+' '+(p.y-2)+'q8 -3 15 0t15 0"/><path d="M'+(p.x-11)+' '+(p.y+5)+'q8 -3 14 0t12 0"/></g>';}
 else if(kind!=="blocked"&&kind!=="rock"){for(let i=0;i<3;i++){const xx=p.x+(t+i*13)%30-15,yy=p.y+((t+i*5)%10)-5;s+='<path d="M'+xx+' '+yy+'l-2 -3m2 3 2 -4m-2 4 4 -1" stroke="#53744d" stroke-opacity=".37" stroke-width="1" fill="none"/>'}}
 if(active)s+=poly(pts,"#f5eab2",'fill-opacity=".48" stroke="#fff2a9" stroke-width="2"');
 return s;
}
function scenery(p,kind,t){
 if(kind==="horseFence")return '<g transform="translate('+xy(p)+')"><path d="M-23 5 L-23 -8 M-8 9 L-8 -4 M7 9 L7 -4 M22 5 L22 -8 M-26 -1 L24 3 M-26 3 L24 7" stroke="#725038" stroke-width="3" stroke-linecap="round"/></g>';
 if(kind==="forest")return '<g transform="translate('+xy(p)+')"><ellipse cx="0" cy="0" rx="24" ry="6" fill="#314a37" opacity=".24"/><path d="M-12 1v-23M11 0v-27" stroke="#6c5141" stroke-width="4"/><path d="M-31 -19Q-26 -40 -12 -45Q7 -41 8 -22Q7 -12 -12 -13Q-28 -11 -31 -19Z" fill="#4e7752" stroke="#3a5c44" stroke-width="1.3"/><path d="M-25 -25Q-18 -39 -7 -37L1 -25Q-11 -15 -25 -25" fill="#76945d"/><path d="M-7 -27Q-4 -53 12 -55Q25 -53 30 -28Q30 -17 12 -17Q-5 -16 -7 -27Z" fill="#4e7950" stroke="#3a5c44" stroke-width="1.3"/><path d="M1 -32Q5 -50 16 -48L24 -32Q13 -24 1 -32" fill="#91ad6d"/></g>';
 if(kind==="blocked"||kind==="rock")return '<g transform="translate('+xy(p)+')"><ellipse rx="24" ry="9" fill="#4b503b" opacity=".22"/><path d="M-25 -2 -20 -15 -10 -23 8 -27 20 -16 28 -2 12 8 -10 7Z" fill="#8a8b7a" stroke="#595e53" stroke-width="1.4"/><path d="M-20 -15 -10 -23 8 -27 20 -16 8 -9 -7 -7Z" fill="#bbbba7"/><path d="M8 -9 20 -16 28 -2 12 8Z" fill="#6c7168"/><path d="M-12 5 -7 -1 2 2 8 5" stroke="#a5b47b" stroke-width="2" fill="none"/></g>';
 return "";
}
function catSprite(u,face,dur,action){
 const side=u.side===1,accent=side?"#b64e44":"#346d9b",deep=side?"#702d31":"#244e72",trim=side?"#e2ae78":"#b4d3d3",fur=tint[(String(u.cardId??u.id).split("").reduce((a,c)=>a+c.charCodeAt(0),0))%tint.length];
 const armor='<path d="M-15 -24 -21 -9 -10 -2 0 -7 10 -2 21 -9 15 -24Z" fill="'+deep+'" stroke="#403d32" stroke-width="1.5"/><path d="M-13 -25Q0 -29 13 -25L16 -8Q0 -3 -16 -8Z" fill="'+accent+'" stroke="#3d4037" stroke-width="1.4"/><path d="M-12 -19H12M-14 -15H14M-15 -11H15" stroke="'+trim+'" stroke-width="1.4"/><path d="M-17 -23 -24 -17 -21 -9 -13 -13M17 -23 24 -17 21 -9 13 -13" fill="'+accent+'" stroke="#353d39" stroke-width="1.4"/>';
 const head='<path d="M-19 -34 -20 -53 -5 -44Q0 -47 6 -44L20 -53 19 -34Q22 -20 0 -19Q-22 -20 -19 -34Z" fill="'+fur+'" stroke="#403a32" stroke-width="1.5"/><path d="M-15 -45 -11 -39 -17 -39ZM15 -45 11 -39 17 -39Z" fill="#dba99a"/><path d="M-14 -39Q0 -52 14 -39L17 -32Q0 -39 -17 -32Z" fill="'+deep+'" stroke="#353b36" stroke-width="1.4"/><path d="M-12 -35Q0 -39 12 -35" stroke="'+trim+'" stroke-width="2" fill="none"/><path d="M-5 -41 0 -46 5 -41 0 -37Z" fill="#f5c969"/><path d="M-10 -30l5 1m10 -1 5 -1" stroke="#342f2d" stroke-width="2" stroke-linecap="round"/><path d="M-3 -25 0 -23 3 -25Z" fill="#694b43"/><path d="M-12 -25 -19 -27M-12 -22 -19 -21M12 -25 19 -27M12 -22 19 -21" stroke="#635247" stroke-width=".9"/>';
 const flag='<path d="M-17 -17V-56" stroke="#483b33" stroke-width="2"/><path d="M-18 -56 -33 -54 -33 -36 -18 -38Z" fill="'+deep+'" stroke="#efe4ae" stroke-width=".8"/><circle cx="-25.5" cy="-46" r="3.1" fill="'+trim+'"/>';
 const sword='<g transform="rotate(-21 18 -20)"><path d="M18 -12V-44" stroke="#d9e7e0" stroke-width="4" stroke-linecap="round"/><path d="M15 -18H21" stroke="#d1a23f" stroke-width="2.4"/><path d="M18 -12V-18" stroke="#684739" stroke-width="3"/></g>';
 const rifle='<g transform="rotate(17 10 -23)"><path d="M-12 -20H28" stroke="#624d38" stroke-width="5" stroke-linecap="round"/><path d="M7 -22H35" stroke="#49585c" stroke-width="3.8"/><path d="M-5 -18 0 -11" stroke="#493d2f" stroke-width="3"/></g>';
 const spear='<path d="M18 -7 29 -54" stroke="#6a4e36" stroke-width="2.6"/><path d="M29 -56 27 -65 32 -56 29 -51Z" fill="#e5e7d9" stroke="#56615c" stroke-width=".8"/>';
 const mount=u.type==="cavalry"?'<g transform="translate(0 9)"><path d="M-25 -11Q-21 -21 8 -17L21 -26 29 -24 31 -12 22 -7 18 5H-20Z" fill="#97714f" stroke="#4e4037" stroke-width="1.6"/><path d="M-24 -8Q-33 -3 -31 8" stroke="#594737" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M-17 0v12m10 -12v11M12 -1v13M20 -3v12" stroke="#624b39" stroke-width="4" stroke-linecap="round"/><path d="M20 -23 23 -32 27 -26" fill="#97714f" stroke="#4e4037" stroke-width="1.2"/><path d="M-7 -17 8 -17 8 -6 -7 -6Z" fill="'+accent+'"/><path d="M24 -18h2" stroke="#302a24" stroke-width="2"/></g>':'<path d="M-9 -8 -12 2M9 -8 12 2" stroke="#403c35" stroke-width="5" stroke-linecap="round"/>';
 // Only sprites flip horizontally; labels always face the camera.
 const bounce=action==="move"?anim("translate","0 0;0 -3;0 0;0 -3;0 0",dur):"";
 return '<g transform="scale('+face+' 1)"><g>'+bounce+flag+mount+armor+head+(u.type==="ranged"?rifle:u.type==="cavalry"?spear:sword)+(u.captain?'<path d="M-5 -48 -7 -58 -1 -54 0 -61 4 -54 9 -58 6 -48Z" fill="#f3cf72" stroke="#80532d" stroke-width="1.1"/>':"")+'</g></g>';
}
function unitMarkup(u,p,prev,ev,layout,dur,face){
 const dead=u.hp<=0,actor=ev?.actor===u.id,hit=ev?.target===u.id,action=actor?ev.kind:"",side=u.side===1,opacity=dead?.33:1;
 const target=ev?.target&&layout.state.find(z=>z.id===ev.target),dest=target?layout.project(target.x,target.y):null;
 let motion="",pose="";
 if(actor&&ev.kind==="move"&&ev.path?.length){
  const points=[ev.from??prev??u,...ev.path].map(q=>layout.project(q.x,q.y)).map(a=>({x:a.x-p.x,y:a.y-p.y}));
  motion=anim("translate",points.map(xy).join(";"),dur,'calcMode="linear"');
 } else if(actor&&ev.kind==="attack"&&dest&&u.type!=="ranged"){
  const dx=(dest.x-p.x)*.25,dy=(dest.y-p.y)*.25;pose=anim("translate","0 0;"+fmt(dx)+" "+fmt(dy)+";0 0",dur,'keyTimes="0;.36;1"');
 }else if(actor&&ev.kind==="intercept"&&dest){pose=anim("translate","0 0;"+fmt((dest.x-p.x)*.25)+" "+fmt((dest.y-p.y)*.25)+";0 0",dur);}
 else if(hit&&["attack","magic","miss"].includes(ev.kind)){pose=anim("translate","0 0;4 0;-3 0;0 0",dur);}
 const tintColor=side?"#b9413b":"#285e85", ratio=Math.max(0,Math.min(1,n(u.hp)/Math.max(1,n(u.maxHp))));
 const statuses=Object.keys(u.statuses??{}).slice(0,3),statusText=statuses.map(x=>({confused:"混",charmed:"魅",taunted:"挑",hidden:"隱"}[x]??"•")).join(" ");
 const ko=actor&&ev.kind==="ko";let s='<g class="iso-unit" data-unit="'+esc(u.id)+'" transform="translate('+xy(p)+')" aria-label="'+esc(u.name+' '+u.hp+'/'+u.maxHp)+'"><g>'+motion+'<ellipse rx="25" ry="9" fill="#223d2f" opacity=".24"/>';
 if(actor&&!dead)s+='<ellipse rx="26" ry="12" fill="#fff0a6" fill-opacity=".16" stroke="#fff0b1" stroke-width="2"/>';
 s+='<g opacity="'+opacity+'">'+(ko?scalar("opacity","1;.33",dur):"")+pose+'<g transform="scale(.84)">'+catSprite(u,face,dur,action)+'</g>';
 if(hit&&["attack","magic"].includes(ev.kind))s+='<circle cx="0" cy="-30" r="19" fill="#fff3bd" opacity="0">'+scalar("opacity","0;.7;0",dur)+'</circle>';
 s+='</g><g transform="translate(0 -56)"><rect x="-25" y="-4" width="50" height="5" rx="2.5" fill="#1d2b2c" opacity=".9"/><rect x="-24" y="-3" width="'+fmt(48*ratio)+'" height="3" rx="1.5" fill="'+(ratio<.3?"#f88b6a":side?"#f49579":"#a6dc97")+'"/>';
 if(actor||hit||u.captain)s+='<text class="iso-name" y="11" text-anchor="middle" font-size="10" font-weight="800" fill="#fff7dd" stroke="#25322e" stroke-width="2.8" paint-order="stroke">'+esc(u.captain?"★ ":"")+esc(u.name)+'</text>';
 if(statusText)s+='<text x="0" y="-9" font-size="10" font-weight="bold" text-anchor="middle" fill="#ffdba0" stroke="#28332b" stroke-width="2" paint-order="stroke">'+esc(statusText)+'</text>';
 return s+'</g></g></g>';
}
function fxMarkup(ev,state,layout,dur){
 if(!ev||!dur)return "";
 const actor=state.find(u=>u.id===ev.actor),target=state.find(u=>u.id===ev.target);
 const a=actor?layout.project(actor.x,actor.y):null,t=target?layout.project(target.x,target.y):null;
 let s="";
 if(ev.kind==="attack"||ev.kind==="magic"||ev.kind==="miss"){
  if(a&&t&&actor&&(actor.type==="ranged"||ev.kind==="magic")){
   const color=ev.kind==="magic"?"#c9a4fa":"#ffe0a4",r=ev.kind==="magic"?5:2.5;
   s+='<circle cx="'+a.x+'" cy="'+(a.y-30)+'" r="'+r+'" fill="'+color+'" stroke="#fff5cb" stroke-width="1.5">'+scalar("cx",a.x+";"+t.x,dur*.57)+scalar("cy",(a.y-30)+";"+(t.y-28),dur*.57)+scalar("opacity","1;1;0",dur)+'</circle>';
   if(actor.type==="ranged")s+='<circle cx="'+a.x+'" cy="'+(a.y-29)+'" r="15" fill="#fff5ae" opacity="0">'+scalar("opacity",".8;0",dur*.35)+'</circle>';
  }
  if(t&&ev.kind!=="miss")s+='<g transform="translate('+t.x+' '+(t.y-25)+')"><g opacity="0">'+scalar("opacity","0;1;0",dur)+'<path d="M-22 -8 19 8M-17 14 17 -14" stroke="#fff5c2" stroke-width="3.2" stroke-linecap="round"/><circle r="15" fill="none" stroke="#f8d58e" stroke-width="2">'+scalar("r","5;22",dur)+'</circle></g></g>';
 }
 if(t&&["heal","buff","debuff","status","dispel","intercept"].includes(ev.kind)){const c=ev.kind==="heal"?"#adf0ac":ev.kind==="debuff"||ev.kind==="status"?"#d7b6ff":"#fff2a4";s+='<g transform="translate('+xy(t)+')"><ellipse rx="15" ry="6" fill="none" stroke="'+c+'" stroke-width="3" opacity="0">'+scalar("opacity","0;1;0",dur)+scalar("rx","12;33",dur)+scalar("ry","5;15",dur)+'</ellipse><path d="M-10 -20v-18m10 24v-33m10 27v-18" stroke="'+c+'" stroke-width="2" stroke-linecap="round" opacity="0">'+scalar("opacity","0;1;0",dur)+'</path></g>';}
 const point=t??a;let label="",color="#fff2b3";
 if(ev.kind==="attack"||ev.kind==="magic"){label=(ev.critical?"暴擊 ":"")+"−"+n(ev.amount);color="#ffdb98";}
 else if(ev.kind==="heal"){label="+"+n(ev.amount);color="#bff6ac";}
 else if(ev.kind==="miss")label="迴避";
 else if(ev.kind==="intercept")label="護衛";
 else if(ev.kind==="ko"){label="退場";color="#edb5a2";}
 else if(ev.kind==="skill"||ev.kind==="ultimate"||ev.kind==="reaction")label=ev.skill??"";
 else if(ev.kind==="buff")label="強化";else if(ev.kind==="debuff")label="弱化";else if(ev.kind==="status")label="異常";else if(ev.kind==="dispel")label="解除";
 if(point&&label)s+='<g transform="translate('+point.x+' '+(point.y-47)+')"><text y="-21" text-anchor="middle" font-size="'+(["skill","ultimate"].includes(ev.kind)?15:18)+'" font-weight="900" fill="'+color+'" stroke="#382d26" stroke-width="3.5" paint-order="stroke" opacity="1">'+esc(label)+scalar("y","-21;-47",dur)+scalar("opacity","0;1;1;0",dur)+'</text></g>';
 return s;
}
export function isoBattleMarkup(state,board,event=null,{duration=0,weather="clear",previous=null}={}){
 const layout=isoLayout(board);layout.state=state;const {width,height,hw,hh,project}=layout,tiles=new Map(board.tiles.map(t=>[key(t.x,t.y),t.kind])),positions=new Map(state.map(u=>[u.id,u]));
 const p0=project(0,0),p1=project(board.width-1,0),p2=project(board.width-1,board.height-1),p3=project(0,board.height-1);
 const topPts=[{x:p0.x,y:p0.y-hh},{x:p1.x+hw,y:p1.y},{x:p2.x,y:p2.y+hh},{x:p3.x-hw,y:p3.y}],depth=18;
 let base='<svg class="iso-svg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="45度斜視戰場"><defs><linearGradient id="battleSky" x2="0" y2="1"><stop stop-color="'+(weather==="rain"?"#889fa8":"#a8cfcf")+'"/><stop offset="1" stop-color="#e6ead2"/></linearGradient><linearGradient id="waterTile" x2="0" y2="1"><stop stop-color="#8bbbc0"/><stop offset="1" stop-color="#609fae"/></linearGradient><linearGradient id="cliffLeft" x2="0" y2="1"><stop stop-color="#8b8a59"/><stop offset="1" stop-color="#575c43"/></linearGradient></defs><rect width="'+width+'" height="'+height+'" fill="url(#battleSky)"/>';
 // Soft distant mountain silhouettes and mist, no imported game art.
 base+='<path d="M0 94L'+width*.16+' 24 '+width*.24+' 62 '+width*.38+' 15 '+width*.54+' 74 '+width*.66+' 36 '+width*.8+' 84 '+width+' 25V'+height+'H0Z" fill="#789c8e" opacity=".42"/><path d="M0 122L'+width*.17+' 68 '+width*.28+' 105 '+width*.41+' 56 '+width*.62+' 116 '+width*.77+' 64 '+width+' 108V'+height+'H0Z" fill="#afbd9d" opacity=".68"/>';
 const [a,b,c,d]=topPts,down=p=>({x:p.x,y:p.y+depth});
 base+=poly(topPts.map(p=>({x:p.x,y:p.y+depth+8})),"#4a6559",'opacity=".19"')+poly([b,c,down(c),down(b)],"#6d7753",'stroke="#536549" stroke-width="1"')+poly([c,d,down(d),down(c)],"url(#cliffLeft)",'stroke="#536549" stroke-width="1"');
 const active=positions.get(event?.actor),dest=positions.get(event?.target),highlight=new Set((event?.path??[]).map(q=>key(q.x,q.y)));if(active)highlight.add(key(active.x,active.y));if(dest)highlight.add(key(dest.x,dest.y));
 let items=[];
 for(let y=0;y<board.height;y++)for(let x=0;x<board.width;x++){let kind=tiles.get(key(x,y))??"plain",p=project(x,y);base+=terrainTile(p,x,y,kind,hw,hh,highlight.has(key(x,y)),board.terrain==="mountain");const scene=scenery(p,kind,hash(x,y));if(scene)items.push({z:x+y-.15,html:scene});}
 const prevBy=new Map((previous??state).map(u=>[u.id,u]));
 for(const u of state){const p=project(u.x,u.y),prev=prevBy.get(u.id),focus=event?.actor===u.id?dest:null;let face=u.side===1?-1:1;if(focus){const delta=project(focus.x,focus.y).x-p.x;if(Math.abs(delta)>1)face=delta<0?-1:1;}else if(event?.kind==="move"&&event.actor===u.id&&prev){const delta=p.x-project(prev.x,prev.y).x;if(Math.abs(delta)>1)face=delta<0?-1:1;}
  items.push({z:u.x+u.y+(u.hp>0?.35:.1),html:unitMarkup(u,p,prev,event,layout,duration,face)});
 }
 base+=items.sort((a,b)=>a.z-b.z).map(x=>x.html).join("")+fxMarkup(event,state,layout,duration);
 if(weather==="rain"){base+='<g stroke="#d6eef0" stroke-opacity=".34" stroke-width="1.3">';for(let i=0;i<34;i++){const x=(i*79+14)%width,y=(i*53+59)%height;base+='<path d="M'+x+' '+y+'l-9 19"/>';}base+='</g>';}
 return base+'</svg>';
}
