'use strict';
/* Sunnyvale Town Builder — game logic. Vanilla canvas, no build step.
   Timers run on timestamps, so progress continues while you're away.
   Every timer in the game is 5 minutes or less (see js/data.js). */
const $=s=>document.querySelector(s);
const canvas=$('#game'),ctx=canvas.getContext('2d');
const SAVE_KEY='sunnyvale-town-v1';
let uid=1;
const now=()=>Date.now();
const fmtSecs=s=>s>=60?Math.floor(s/60)+'m '+String(Math.ceil(s%60)).padStart(2,'0')+'s':Math.ceil(s)+'s';

function seedTown(){
  /* Spaced out on the open grass in the middle of Craig's cleaner
     painting, clear of the river and waterfall rocks (top-left). */
  const E=(type,x,y,extra)=>Object.assign({id:uid++,type,x:x+PAINTING.x,y:y+PAINTING.y},extra||{});
  return [
    E('townhall',1040,380),E('market',1360,400),E('cottage',700,400),E('family',700,660),
    E('cottage',1360,660),E('bakery',1360,880),
    E('field',400,640),E('field',400,760),E('field',400,880),
    E('field',530,640),E('field',530,760),E('field',530,880),
    E('coop',820,880),E('cowshed',1080,880),
    E('fountain',1020,640),E('oak',460,400),E('oak',1540,820),E('pine',1520,380),
    E('flowers',860,540),E('flowers',1180,540),E('lamp',920,730),E('lamp',1120,730),
    E('bench',940,810),E('bench',1100,810),E('oak',320,780),E('pine',1540,560),
  ];
}
function freshState(){
  uid=1;
  return {v:1,map:3,coins:700,gems:12,xp:0,lvl:1,barnCap:50,
    inv:{wheat:8,corn:6,egg:2},entities:seedTown(),zones:['home'],
    orders:[],goalsClaimed:[],stats:{harvests:0,collects:0,orders:0,builds:0},
    cam:{x:PAINTING.x+1010,y:PAINTING.y+580,z:.72},savedAt:now()};
}
/* Save migration to the bigger world (map:3, painting offset by
   PAINTING.x/y). map:2 saves (painting-only world) just gain the offset.
   Older saves from the 2600x1800 procedural map: squash y onto the
   painting, add the offset, then nudge anything that landed in the
   river, sea, snow, rocks, unowned land or on top of a neighbour to the
   nearest clear grass. Coins, inventory, timers, orders and bought
   land all carry over. */
function migrateToPaintedMap(){
  if(S.map===3)return;
  if(S.map===2){
    for(const e of S.entities){e.x+=PAINTING.x;e.y+=PAINTING.y;}
    if(S.cam){S.cam.x+=PAINTING.x;S.cam.y+=PAINTING.y;}
    S.map=3;return;
  }
  S.zones=(Array.isArray(S.zones)?S.zones:['home']).filter(id=>ZONES.some(z=>z.id===id));
  if(!S.zones.includes('home'))S.zones.push('home');
  const owned=ZONES.filter(z=>S.zones.includes(z.id));
  const placed=[];
  const clear=(type,x,y)=>{
    if(placementBlock(type,x,y))return false;
    const d=CATALOG[type];
    if(!footprintPoints(d,x,y).every(([px,py])=>owned.some(z=>pointInPoly(z.poly,px,py))))
      return false;
    return !placed.some(e=>{const o=CATALOG[e.type];
      return Math.abs(e.x-x)<(o.w+d.w)/2-14&&Math.abs(e.y-y)<(o.h+d.h)/2-10;});
  };
  for(const e of S.entities){
    if(!CATALOG[e.type])continue;
    e.y=Math.round(e.y*PAINTING.h/1800)+PAINTING.y;e.x+=PAINTING.x;
    if(!clear(e.type,e.x,e.y)){
      let best=null,bestD=1e18;
      for(let x=PAINTING.x+240;x<=PAINTING.x+2480;x+=20)for(let y=PAINTING.y+100;y<=PAINTING.y+1220;y+=20){
        const dist=(x-e.x)**2+(y-e.y)**2;
        if(dist<bestD&&clear(e.type,x,y)){best=[x,y];bestD=dist;}
      }
      if(best)[e.x,e.y]=best;
    }
    placed.push(e);
  }
  S.entities=S.entities.filter(e=>CATALOG[e.type]);
  if(S.cam){S.cam.x+=PAINTING.x;S.cam.y=Math.round(S.cam.y*PAINTING.h/1800)+PAINTING.y;}
  else S.cam={x:PAINTING.x+1010,y:PAINTING.y+580,z:.72};
  S.map=3;
}
let S;
try{const raw=localStorage.getItem(SAVE_KEY);S=raw?JSON.parse(raw):freshState();
  if(!S||S.v!==1||!Array.isArray(S.entities))S=freshState();
}catch(e){S=freshState();}
migrateToPaintedMap();
uid=S.entities.reduce((m,e)=>Math.max(m,e.id),0)+1;
if(!S.orders||!S.orders.length)S.orders=[makeOrder(),makeOrder(),makeOrder()];

function save(){S.savedAt=now();try{localStorage.setItem(SAVE_KEY,JSON.stringify(S));}catch(e){}}
const ent=id=>S.entities.find(e=>e.id===id);
const pop=()=>S.entities.reduce((n,e)=>n+(CATALOG[e.type].pop||0),0);
const barnUsed=()=>Object.values(S.inv).reduce((a,b)=>a+b,0);
const have=item=>S.inv[item]||0;
function toast(msg){const t=$('#toast');t.textContent=msg;t.hidden=false;
  clearTimeout(toast._t);toast._t=setTimeout(()=>t.hidden=true,2400);}
const floaters=[];
function floater(x,y,text,col){floaters.push({x,y,text,col:col||'#fff',t:now()});}

function gainXp(n){S.xp+=n;let need=40*S.lvl;
  while(S.xp>=need){S.xp-=need;S.lvl++;S.gems+=2;need=40*S.lvl;
    toast('Level '+S.lvl+'! +2 gems');}
}
function addItem(item,n,x,y){
  if(barnUsed()+n>S.barnCap){toast('Barn is full — sell or upgrade');return false;}
  S.inv[item]=have(item)+n;
  if(x!==undefined)floater(x,y,'+'+n+' '+ITEMS[item].name,'#eaffd0');
  return true;
}
function takeItems(needs){for(const[k,v]of Object.entries(needs))if(have(k)<v)return false;
  for(const[k,v]of Object.entries(needs))S.inv[k]-=v;return true;}

/* ---------------- orders & goals ---------------- */
function orderPool(){
  const pool=['wheat','corn','egg'];
  if(S.lvl>=2)pool.push('carrot','milk','bread');
  if(S.lvl>=3)pool.push('tomato','wool','cheese');
  if(S.lvl>=4)pool.push('strawberry','sweater','jam');
  if(S.lvl>=5)pool.push('cake');
  return pool;
}
function makeOrder(){
  const pool=orderPool(),needs={},kinds=1+Math.floor(Math.random()*Math.min(3,1+S.lvl/2));
  for(let i=0;i<kinds;i++){const it=pool[Math.floor(Math.random()*pool.length)];
    needs[it]=(needs[it]||0)+1+Math.floor(Math.random()*3);}
  const value=Object.entries(needs).reduce((a,[k,v])=>a+ITEMS[k].price*v,0);
  return {needs,coins:Math.round(value*2.2)+15,xp:6+Math.round(value/3),
          gem:Math.random()<.22?1:0};
}
function goalProgress(g){return g.metric==='pop'?pop():(S.stats[g.metric]||0);}
function goalReady(g){return !S.goalsClaimed.includes(g.id)&&goalProgress(g)>=g.target;}

/* ---------------- timers (timestamp based, offline-safe) ---------------- */
function tickTimers(){
  const t=now();let changed=false;
  for(const e of S.entities){
    const def=CATALOG[e.type];
    if(def.kind==='factory'&&e.queue&&e.queue.length){
      e.done=e.done||[];
      while(e.queue.length&&e.queue[0].endAt<=t){
        const job=e.queue.shift();e.done.push(job.out);changed=true;
        if(e.queue.length&&!e.queue[0].endAt)e.queue[0].endAt=job.endAt+e.queue[0].secs*1000;
      }
    }
    if(def.kind==='civic'&&!e.endAt){e.endAt=t+180000;e.secs=180;}
  }
  if(changed)save();
}
const isReady=e=>{const d=CATALOG[e.type];
  if(d.kind==='field')return !!(e.crop&&e.endAt&&now()>=e.endAt);
  if(d.kind==='animal')return !!(e.endAt&&now()>=e.endAt);
  if(d.kind==='factory')return !!(e.done&&e.done.length);
  if(d.kind==='civic')return !!(e.endAt&&now()>=e.endAt);
  return false;};
const readyItem=e=>{const d=CATALOG[e.type];
  return d.kind==='field'?e.crop:d.kind==='animal'?d.gives:
         d.kind==='factory'?(e.done&&e.done[0]):null;};

/* ---------------- actions ---------------- */
function harvest(e){
  const crop=CROPS[e.crop];
  if(!addItem(e.crop,crop.yield,e.x,e.y-60))return false;
  gainXp(crop.xp);S.stats.harvests++;e.crop=null;e.endAt=null;save();refreshHud();return true;
}
function collectAnimal(e){
  const d=CATALOG[e.type];
  if(!addItem(d.gives,d.yield,e.x,e.y-70))return false;
  gainXp(d.xp);S.stats.collects++;e.endAt=null;save();refreshHud();return true;
}
function collectFactory(e){
  let n=0;e.done=e.done||[];
  while(e.done.length&&barnUsed()<S.barnCap){const it=e.done.shift();S.inv[it]=have(it)+1;n++;
    floater(e.x,e.y-80,'+1 '+ITEMS[it].name,'#eaffd0');}
  if(!n){toast('Barn is full — sell or upgrade');return false;}
  S.stats.collects++;save();refreshHud();return true;
}
function collectCivic(e){
  const coins=15+Math.round(pop()/2)+({townhall:25,market:20,cafe:18,school:12}[e.type]||10);
  S.coins+=coins;gainXp(4);e.endAt=now()+180000;e.secs=180;
  floater(e.x,e.y-90,'+'+coins+' coins','#ffe98a');save();refreshHud();return true;
}
function tapReady(e){
  const k=CATALOG[e.type].kind;
  if(k==='field')return harvest(e);
  if(k==='animal')return collectAnimal(e);
  if(k==='factory')return collectFactory(e);
  if(k==='civic')return collectCivic(e);
  return false;
}

/* ---------------- placement ---------------- */
function zoneAt(x,y){return zoneAtPoint(x,y);}
function canPlace(type,x,y,ignoreId){
  const d=CATALOG[type];
  const why=placementBlock(type,x,y);   /* river, beach, snow, rocks */
  if(why)return why;
  const owned=ZONES.filter(z=>S.zones.includes(z.id));
  if(!footprintPoints(d,x,y).every(([px,py])=>owned.some(z=>pointInPoly(z.poly,px,py))))
    return zoneAt(x,y)?'Buy that land first':'Outside your land';
  for(const e of S.entities){if(e.id===ignoreId)continue;const o=CATALOG[e.type];
    if(Math.abs(e.x-x)<(o.w+d.w)/2-14&&Math.abs(e.y-y)<(o.h+d.h)/2-10)
      return 'No room there';}
  return null;
}
let placing=null; /* {type,x,y,moveId?,origX,origY} */
function startPlacing(type,moveId){
  const e=moveId?ent(moveId):null;
  placing={type,x:e?e.x:S.cam.x,y:e?e.y:S.cam.y,moveId:moveId||null,
           origX:e?e.x:null,origY:e?e.y:null};
  closeSheet();updatePlaceBar();
}
function updatePlaceBar(){
  const bar=$('#placeBar');
  if(!placing){bar.hidden=true;return;}
  bar.hidden=false;
  const d=CATALOG[placing.type],err=canPlace(placing.type,placing.x,placing.y,placing.moveId);
  $('#placeInfo').textContent=placing.moveId?'Move '+d.name:
    d.name+' · '+d.cost+' coins';
  $('#placeInfo').style.color=err?'#c0392b':'';
  $('#placeOk').style.opacity=err?.45:1;
}
$('#placeCancel').onclick=()=>{placing=null;updatePlaceBar();};
$('#placeOk').onclick=()=>{
  if(!placing)return;
  const err=canPlace(placing.type,placing.x,placing.y,placing.moveId);
  if(err){toast(err);return;}
  if(placing.moveId){const e=ent(placing.moveId);e.x=placing.x;e.y=placing.y;toast('Moved');}
  else{
    const d=CATALOG[placing.type];
    if(S.coins<d.cost){toast('Not enough coins');return;}
    S.coins-=d.cost;
    S.entities.push({id:uid++,type:placing.type,x:placing.x,y:placing.y});
    S.stats.builds++;gainXp(5);toast(d.name+' built');
  }
  placing=null;updatePlaceBar();save();refreshHud();
};

/* ---------------- rendering ---------------- */
let terrain=null;
function buildTerrain(){
  terrain=document.createElement('canvas');terrain.width=WORLD.w;terrain.height=WORLD.h;
  const c=terrain.getContext('2d'),img=ART.terrainImage();
  if(img)c.drawImage(img,0,0,WORLD.w,WORLD.h);   /* Craig's painted map */
  else ART.drawTerrain(c,WORLD.w,WORLD.h);
}
ART.setOnSpriteLoad(group=>{if(group==='terrain')buildTerrain();});
let VW=0,VH=0,DPR=1;
function resize(){
  DPR=Math.min(2,window.devicePixelRatio||1);
  VW=window.innerWidth;VH=window.innerHeight;
  canvas.width=VW*DPR;canvas.height=VH*DPR;
}
window.addEventListener('resize',resize);resize();buildTerrain();
const toWorld=(sx,sy)=>({x:S.cam.x+(sx-VW/2)/S.cam.z,y:S.cam.y+(sy-VH/2)/S.cam.z});
function clampCam(){
  /* Same bounds as js/map.js: fit-the-whole-map out, ~5x cover in,
     centred when the map is smaller than the screen. */
  const fit=Math.min(VW/WORLD.w,VH/WORLD.h);
  const cover=Math.max(VW/PAINTING.w,VH/PAINTING.h);
  S.cam.z=Math.max(fit,Math.min(Math.max(cover*5,1.6),S.cam.z));
  const hw=VW/(2*S.cam.z),hh=VH/(2*S.cam.z);
  S.cam.x=hw>=WORLD.w/2?WORLD.w/2:Math.max(hw,Math.min(WORLD.w-hw,S.cam.x));
  S.cam.y=hh>=WORLD.h/2?WORLD.h/2:Math.max(hh,Math.min(WORLD.h-hh,S.cam.y));
}
function drawSign(c,x,y,lines){
  c.save();c.translate(x,y);
  c.fillStyle='rgba(46,90,30,.3)';c.beginPath();c.ellipse(4,34,42,10,0,0,7);c.fill();
  c.fillStyle='#8a5a33';c.fillRect(-5,-6,10,42);
  c.beginPath();c.roundRect(-64,-58,128,56,12);c.fillStyle='#fff6df';c.fill();
  c.strokeStyle='#a9743f';c.lineWidth=4;c.stroke();
  c.fillStyle='#6b3d10';c.textAlign='center';c.font='900 17px system-ui';
  c.fillText(lines[0],0,-34);c.font='800 15px system-ui';c.fillStyle='#57ac33';
  c.fillText(lines[1],0,-13);c.restore();
}
function render(){
  const t=Date.now(); /* epoch ms: crop growth compares against endAt */
  clampCam();
  ctx.setTransform(DPR,0,0,DPR,0,0);
  /* beyond the painting: grass green up top, sea blue below */
  const bg=ctx.createLinearGradient(0,0,0,VH);
  bg.addColorStop(0,'#7cc94a');bg.addColorStop(.72,'#6fbf3f');bg.addColorStop(1,'#1a7fc4');
  ctx.fillStyle=bg;ctx.fillRect(0,0,VW,VH);
  ctx.translate(VW/2,VH/2);ctx.scale(S.cam.z,S.cam.z);ctx.translate(-S.cam.x,-S.cam.y);
  ctx.drawImage(terrain,0,0);
  /* locked land */
  for(const z of ZONES){if(S.zones.includes(z.id))continue;
    ctx.beginPath();ctx.moveTo(z.poly[0][0],z.poly[0][1]);
    for(let i=1;i<z.poly.length;i++)ctx.lineTo(z.poly[i][0],z.poly[i][1]);
    ctx.closePath();
    ctx.fillStyle='rgba(38,84,44,.34)';ctx.fill();
    ctx.strokeStyle='rgba(255,246,223,.85)';ctx.lineWidth=4;ctx.setLineDash([18,14]);
    ctx.stroke();ctx.setLineDash([]);
    drawSign(ctx,z.label[0],z.label[1],[z.name,z.cost+' coins']);
  }
  const sorted=[...S.entities].sort((a,b)=>(a.y+CATALOG[a.type].h/2)-(b.y+CATALOG[b.type].h/2));
  for(const e of sorted){
    if(placing&&placing.moveId===e.id)continue;
    const d=CATALOG[e.type];
    if(selectedId===e.id){ctx.beginPath();ctx.ellipse(e.x,e.y+d.h*.32,d.w*.58,d.h*.24,0,0,7);
      ctx.strokeStyle='#ffd94d';ctx.lineWidth=5;ctx.setLineDash([14,10]);ctx.stroke();ctx.setLineDash([]);}
    ART.drawBuilding(ctx,e.type,e.x,e.y,d.w,d.h,e,t);
    if(d.kind==='factory'&&e.queue&&e.queue.length)ART.smoke(ctx,e.x+d.w*.18,e.y-d.h*.62,t);
    if(isReady(e)){const it=readyItem(e);
      if(it)ART.bubble(ctx,e.x,e.y-d.h*.72,it,t);
      else{ /* coin bubble for civic */
        const bob=Math.sin(t/320)*4;
        ctx.beginPath();ctx.arc(e.x,e.y-d.h*.72+bob,21,0,7);
        ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#6b4423';ctx.lineWidth=3;ctx.stroke();
        ctx.beginPath();ctx.arc(e.x,e.y-d.h*.72+bob,12,0,7);
        ctx.fillStyle='#ffcf3f';ctx.fill();ctx.strokeStyle='#d9930d';ctx.lineWidth=2.4;ctx.stroke();
        ctx.beginPath();ctx.arc(e.x,e.y-d.h*.72+bob,6,0,7);ctx.stroke();
      }
    }
  }
  if(placing){
    const d=CATALOG[placing.type],err=canPlace(placing.type,placing.x,placing.y,placing.moveId);
    ctx.beginPath();ctx.ellipse(placing.x,placing.y+d.h*.3,d.w*.58,d.h*.26,0,0,7);
    ctx.fillStyle=err?'rgba(232,58,46,.35)':'rgba(120,230,90,.4)';ctx.fill();
    ctx.strokeStyle=err?'#e83a2e':'#57ac33';ctx.lineWidth=4;ctx.stroke();
    ctx.globalAlpha=.88;
    ART.drawBuilding(ctx,placing.type,placing.x,placing.y,d.w,d.h,
      placing.type==='field'?{crop:'wheat',endAt:0,secs:15}:null,t);
    ctx.globalAlpha=1;
  }
  /* floaters */
  ctx.textAlign='center';ctx.font='900 21px system-ui';
  for(let i=floaters.length-1;i>=0;i--){const f=floaters[i],age=(now()-f.t)/1600;
    if(age>1){floaters.splice(i,1);continue;}
    ctx.globalAlpha=1-age;ctx.lineWidth=4;ctx.strokeStyle='rgba(74,47,27,.8)';
    ctx.strokeText(f.text,f.x,f.y-age*56);ctx.fillStyle=f.col;ctx.fillText(f.text,f.x,f.y-age*56);}
  ctx.globalAlpha=1;
  requestAnimationFrame(render);
}

/* ---------------- input: pan / pinch / tap / drag-harvest ---------------- */
const pointers=new Map();let drag=null,pinch=null,harvesting=false;
let selectedId=null;
function hitEntity(wx,wy){
  const sorted=[...S.entities].sort((a,b)=>(b.y+CATALOG[b.type].h/2)-(a.y+CATALOG[a.type].h/2));
  for(const e of sorted){const d=CATALOG[e.type];
    if(Math.abs(wx-e.x)<d.w*.55&&wy>e.y-d.h*.85&&wy<e.y+d.h*.5)return e;}
  return null;
}
canvas.addEventListener('pointerdown',ev=>{
  canvas.setPointerCapture(ev.pointerId);
  pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
  const w=toWorld(ev.clientX,ev.clientY);
  if(pointers.size===2){const p=[...pointers.values()];
    pinch={d:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y),z:S.cam.z};drag=null;return;}
  if(placing){drag={mode:'place',sx:ev.clientX,sy:ev.clientY,ox:placing.x,oy:placing.y};return;}
  const hit=hitEntity(w.x,w.y);
  if(hit&&CATALOG[hit.type].kind==='field'&&isReady(hit)){
    harvesting=true;harvest(hit);drag={mode:'harvest'};return;}
  drag={mode:'pan',sx:ev.clientX,sy:ev.clientY,cx:S.cam.x,cy:S.cam.y,t:now(),moved:false};
});
canvas.addEventListener('pointermove',ev=>{
  if(!pointers.has(ev.pointerId))return;
  pointers.set(ev.pointerId,{x:ev.clientX,y:ev.clientY});
  if(pinch&&pointers.size===2){const p=[...pointers.values()];
    S.cam.z=pinch.z*Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)/pinch.d;clampCam();return;}
  if(!drag)return;
  const w=toWorld(ev.clientX,ev.clientY);
  if(drag.mode==='harvest'){const hit=hitEntity(w.x,w.y);
    if(hit&&CATALOG[hit.type].kind==='field'&&isReady(hit))harvest(hit);return;}
  if(drag.mode==='place'){
    placing.x=Math.round((drag.ox+(ev.clientX-drag.sx)/S.cam.z)/10)*10;
    placing.y=Math.round((drag.oy+(ev.clientY-drag.sy)/S.cam.z)/10)*10;
    updatePlaceBar();return;}
  const dx=ev.clientX-drag.sx,dy=ev.clientY-drag.sy;
  if(Math.hypot(dx,dy)>7)drag.moved=true;
  if(drag.moved){S.cam.x=drag.cx-dx/S.cam.z;S.cam.y=drag.cy-dy/S.cam.z;clampCam();}
});
function endPointer(ev){
  pointers.delete(ev.pointerId);
  if(pointers.size<2)pinch=null;
  if(harvesting){harvesting=false;drag=null;save();return;}
  if(drag&&drag.mode==='pan'&&!drag.moved&&now()-drag.t<400){
    const w=toWorld(ev.clientX,ev.clientY);
    const hit=hitEntity(w.x,w.y);
    if(hit){selectedId=hit.id;
      if(isReady(hit)&&CATALOG[hit.type].kind!=='field')tapReady(hit);
      openEntity(hit);
    }else{
      selectedId=null;
      const z=zoneAt(w.x,w.y);
      if(z&&!S.zones.includes(z.id))openZone(z);else closeSheet();
    }
  }
  if(drag&&drag.mode==='pan')save();
  drag=null;
}
canvas.addEventListener('pointerup',endPointer);
canvas.addEventListener('pointercancel',endPointer);
canvas.addEventListener('wheel',ev=>{ev.preventDefault();
  S.cam.z*=ev.deltaY<0?1.1:.9;clampCam();},{passive:false});

/* ---------------- HUD & sheets ---------------- */
function refreshHud(){
  $('#coins').textContent=S.coins;$('#gems').textContent=S.gems;
  $('#pop').textContent=pop();$('#barnCap').textContent=barnUsed()+'/'+S.barnCap;
  $('#lvlBadge').textContent=S.lvl;
  $('#xpFill').style.width=Math.min(100,S.xp/(40*S.lvl)*100)+'%';
  $('#orderDot').hidden=!S.orders.some(o=>Object.entries(o.needs).every(([k,v])=>have(k)>=v));
  $('#goalDot').hidden=!GOALS.some(goalReady);
}
let sheetKind=null;
function openSheet(title,html,kind){
  sheetKind=kind||null;
  $('#sheetTitle').textContent=title;$('#sheetBody').innerHTML=html;
  $('#sheet').hidden=false;paintIcons($('#sheetBody'));
}
function closeSheet(){$('#sheet').hidden=true;sheetKind=null;selectedId=null;}
$('#sheetClose').onclick=closeSheet;
function paintIcons(root){
  root.querySelectorAll('canvas[data-icon]').forEach(cv=>{
    const type=cv.dataset.icon,d=CATALOG[type],c=cv.getContext('2d');
    const sc=Math.min(cv.width/(d.w*1.25),cv.height/(d.h*1.3));
    c.translate(cv.width/2,cv.height*.58);c.scale(sc,sc);
    ART.drawBuilding(c,type,0,0,d.w,d.h,type==='field'?{crop:'wheat',endAt:0,secs:15}:null,0);
  });
  root.querySelectorAll('canvas[data-item]').forEach(cv=>{
    ART.drawItem(cv.getContext('2d'),cv.dataset.item,cv.width/2,cv.height/2,Math.min(cv.width,cv.height)*.92);
  });
}
const needsHtml=needs=>Object.entries(needs).map(([k,v])=>
  `<span class="need${have(k)<v?' short':''}"><canvas data-item="${k}" width="40" height="40"></canvas>${have(k)}/${v}</span>`).join('');
const progHtml=e=>{if(!e.endAt)return'';const left=Math.max(0,(e.endAt-now())/1000);
  const pct=e.secs?Math.min(100,(1-left/e.secs)*100):0;
  return `<div class="bar"><i data-prog="${e.id}" style="width:${pct}%"></i></div>
          <p data-left="${e.id}">${left>0?'Ready in '+fmtSecs(left):'Ready!'}</p>`;};

function openBuild(cat){
  cat=cat||'houses';
  const tabs=CATS.map(([id,label])=>`<button data-cat="${id}" class="${id===cat?'on':''}">${label}</button>`).join('');
  const cards=Object.entries(CATALOG).filter(([,d])=>d.cat===cat).map(([type,d])=>{
    const locked=S.lvl<d.lvl,afford=S.coins>=d.cost;
    return `<div class="card${locked?' locked':''}">
      <canvas data-icon="${type}" width="152" height="124"></canvas>
      <h3>${d.name}</h3><p>${locked?'Level '+d.lvl:d.blurb}</p>
      <button class="buy" data-build="${type}" ${locked||!afford?'disabled':''}>
        <span class="coinDot"></span>${d.cost}</button></div>`;}).join('');
  openSheet('Build',`<div class="tabs">${tabs}</div><div class="grid">${cards}</div>`,'build');
  $('#sheetBody').querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>openBuild(b.dataset.cat));
  $('#sheetBody').querySelectorAll('[data-build]').forEach(b=>b.onclick=()=>startPlacing(b.dataset.build));
}
function openOrders(){
  const rows=S.orders.map((o,i)=>{
    const can=Object.entries(o.needs).every(([k,v])=>have(k)>=v);
    return `<div class="row"><div class="grow"><h3>Helicopter order</h3>
      <div>${needsHtml(o.needs)}</div>
      <p><span class="coinDot"></span> ${o.coins} coins · ${o.xp} XP${o.gem?' · 1 gem':''}</p></div>
      <button class="buy" data-deliver="${i}" ${can?'':'disabled'}>Deliver</button></div>`;}).join('');
  openSheet('Orders',rows+`<p class="note">Fill orders for coins and XP. New orders arrive as you deliver.</p>`,'orders');
  $('#sheetBody').querySelectorAll('[data-deliver]').forEach(b=>b.onclick=()=>{
    const o=S.orders[+b.dataset.deliver];
    if(!takeItems(o.needs))return;
    S.coins+=o.coins;S.gems+=o.gem;gainXp(o.xp);S.stats.orders++;
    S.orders[+b.dataset.deliver]=makeOrder();
    toast('+'+o.coins+' coins');save();refreshHud();openOrders();});
}
function openBarn(){
  const items=Object.entries(S.inv).filter(([,n])=>n>0);
  const rows=items.length?items.map(([k,n])=>`<div class="row">
      <canvas data-item="${k}" width="88" height="88"></canvas>
      <div class="grow"><h3>${ITEMS[k].name} × ${n}</h3><p>Sells for ${ITEMS[k].price} coins each</p></div>
      <button class="buy" data-sell="${k}">Sell</button></div>`).join('')
    :'<p class="note">Your barn is empty. Plant some crops to get started.</p>';
  const upCost=150+Math.round((S.barnCap-50)*4);
  openSheet('Barn · '+barnUsed()+'/'+S.barnCap,rows+
    `<div class="btnRow"><button class="bigBtn" id="barnUp" ${S.coins<upCost?'disabled':''}>
     Upgrade barn +25 · ${upCost} coins</button></div>`,'barn');
  $('#sheetBody').querySelectorAll('[data-sell]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.sell;if(have(k)<1)return;S.inv[k]--;S.coins+=ITEMS[k].price;
    save();refreshHud();openBarn();});
  const up=$('#barnUp');if(up)up.onclick=()=>{if(S.coins<upCost)return;
    S.coins-=upCost;S.barnCap+=25;toast('Barn upgraded');save();refreshHud();openBarn();};
}
function openGoals(){
  const rows=GOALS.map(g=>{
    const done=S.goalsClaimed.includes(g.id),ready=goalReady(g);
    const p=Math.min(goalProgress(g),g.target);
    return `<div class="row"><div class="grow"><h3>${g.text}</h3>
      <div class="bar"><i style="width:${p/g.target*100}%"></i></div>
      <p>${p}/${g.target} · <span class="coinDot"></span> ${g.coins} · ${g.xp} XP</p></div>
      ${done?'<b>Done</b>':`<button class="buy" data-claim="${g.id}" ${ready?'':'disabled'}>Claim</button>`}
      </div>`;}).join('');
  openSheet('Goals',rows,'goals');
  $('#sheetBody').querySelectorAll('[data-claim]').forEach(b=>b.onclick=()=>{
    const g=GOALS.find(x=>x.id===b.dataset.claim);
    if(!goalReady(g))return;S.goalsClaimed.push(g.id);
    S.coins+=g.coins;gainXp(g.xp);toast('+'+g.coins+' coins');
    save();refreshHud();openGoals();});
}
function openTown(){
  const zones=ZONES.filter(z=>z.cost>0).map(z=>{
    const owned=S.zones.includes(z.id);
    return `<div class="row"><div class="grow"><h3>${z.name}</h3>
      <p>${owned?'Yours to build on':'More room for your town'}</p></div>
      ${owned?'<b>Owned</b>':`<button class="buy" data-zone="${z.id}" ${S.coins<z.cost?'disabled':''}>
        <span class="coinDot"></span>${z.cost}</button>`}</div>`;}).join('');
  openSheet('Sunnyvale',`
    <div class="row"><div class="grow"><h3>Level ${S.lvl}</h3>
      <div class="bar"><i style="width:${S.xp/(40*S.lvl)*100}%"></i></div>
      <p>${pop()} townsfolk · barn ${barnUsed()}/${S.barnCap}</p></div></div>
    <h3 style="margin:12px 2px 8px">Land</h3>${zones}
    <p class="note">Drag to look around, pinch to zoom. Tap a building to use it,
    drag across ripe fields to harvest. Everything saves on this device.</p>
    <div class="btnRow"><button class="bigBtn warn" id="resetBtn">Start a new town</button></div>`,'town');
  $('#sheetBody').querySelectorAll('[data-zone]').forEach(b=>b.onclick=()=>{
    const z=ZONES.find(x=>x.id===b.dataset.zone);buyZone(z);openTown();});
  $('#resetBtn').onclick=()=>{if(confirm('Start a brand new town? This clears your save.')){
    S=freshState();S.orders=[makeOrder(),makeOrder(),makeOrder()];
    uid=S.entities.reduce((m,e)=>Math.max(m,e.id),0)+1;
    save();refreshHud();closeSheet();toast('Welcome to Sunnyvale');}};
}
function buyZone(z){
  if(S.zones.includes(z.id)||S.coins<z.cost){if(S.coins<z.cost)toast('Not enough coins');return false;}
  S.coins-=z.cost;S.zones.push(z.id);gainXp(15);
  toast(z.name+' is yours');save();refreshHud();return true;
}
function openZone(z){
  openSheet(z.name,`<p class="note">A big new patch of land for houses, farms and factories.</p>
    <div class="btnRow"><button class="bigBtn" id="buyZone" ${S.coins<z.cost?'disabled':''}>
    Buy for ${z.cost} coins</button></div>`,'zone');
  $('#buyZone').onclick=()=>{if(buyZone(z))closeSheet();};
}
function moveSellHtml(e){
  return `<div class="btnRow">
    <button class="bigBtn alt" id="moveBtn">Move</button>
    ${e.type!=='townhall'?`<button class="bigBtn warn" id="sellBtn">Sell · ${Math.floor(CATALOG[e.type].cost/2)}</button>`:''}
    </div>`;
}
function wireMoveSell(e){
  const mv=$('#moveBtn');if(mv)mv.onclick=()=>startPlacing(e.type,e.id);
  const sl=$('#sellBtn');if(sl)sl.onclick=()=>{
    S.coins+=Math.floor(CATALOG[e.type].cost/2);
    S.entities=S.entities.filter(x=>x.id!==e.id);
    toast('Sold');save();refreshHud();closeSheet();};
}
function openEntity(e){
  const d=CATALOG[e.type];
  if(d.kind==='field'){
    if(e.crop){
      const ready=isReady(e);
      openSheet(CROPS[e.crop].name+' field',
        `<div class="row"><canvas data-item="${e.crop}" width="88" height="88"></canvas>
         <div class="grow"><h3>${CROPS[e.crop].name}</h3>${progHtml(e)}</div></div>
         <div class="btnRow">${ready
           ?'<button class="bigBtn" id="harvestBtn">Harvest</button>'
           :`<button class="bigBtn alt" id="speedBtn" ${S.gems<1?'disabled':''}>Finish now · 1 gem</button>`}
         </div>`+moveSellHtml(e),'entity');
      const hb=$('#harvestBtn');if(hb)hb.onclick=()=>{if(harvest(e))openEntity(e);};
      const sb=$('#speedBtn');if(sb)sb.onclick=()=>{if(S.gems<1)return;S.gems--;e.endAt=now();
        save();refreshHud();openEntity(e);};
    }else{
      const cards=Object.entries(CROPS).map(([k,crop])=>{
        const locked=S.lvl<crop.lvl;
        return `<div class="card${locked?' locked':''}">
          <canvas data-item="${k}" width="100" height="100" style="width:56px;height:56px"></canvas>
          <h3>${crop.name}</h3><p>${locked?'Level '+crop.lvl:fmtSecs(crop.secs)+' · yields '+crop.yield}</p>
          <button class="buy" data-plant="${k}" ${locked||S.coins<crop.cost?'disabled':''}>
          <span class="coinDot"></span>${crop.cost}</button></div>`;}).join('');
      openSheet('Plant a crop',`<div class="grid">${cards}</div>`+moveSellHtml(e),'entity');
      $('#sheetBody').querySelectorAll('[data-plant]').forEach(b=>b.onclick=()=>{
        const crop=CROPS[b.dataset.plant];
        if(S.coins<crop.cost)return;S.coins-=crop.cost;
        e.crop=b.dataset.plant;e.secs=crop.secs;e.endAt=now()+crop.secs*1000;
        save();refreshHud();openEntity(e);});
    }
  }else if(d.kind==='animal'){
    const ready=isReady(e),working=e.endAt&&!ready;
    openSheet(d.name,`<div class="row"><canvas data-icon="${e.type}" width="152" height="124"></canvas>
      <div class="grow"><h3>${d.blurb}</h3>
      ${working?progHtml(e):ready?'<p>Ready to collect</p>':
        `<div>${needsHtml({[d.feed]:1})}</div><p>Then ready in ${fmtSecs(d.secs)}</p>`}</div></div>
      <div class="btnRow">${ready?'<button class="bigBtn" id="collectBtn">Collect</button>'
        :working?`<button class="bigBtn alt" id="speedBtn" ${S.gems<1?'disabled':''}>Finish now · 1 gem</button>`
        :`<button class="bigBtn" id="feedBtn" ${have(d.feed)<1?'disabled':''}>Feed ${ITEMS[d.feed].name}</button>`}
      </div>`+moveSellHtml(e),'entity');
    const cb=$('#collectBtn');if(cb)cb.onclick=()=>{if(collectAnimal(e))openEntity(e);};
    const fb=$('#feedBtn');if(fb)fb.onclick=()=>{if(!takeItems({[d.feed]:1}))return;
      e.secs=d.secs;e.endAt=now()+d.secs*1000;save();refreshHud();openEntity(e);};
    const sb=$('#speedBtn');if(sb)sb.onclick=()=>{if(S.gems<1)return;S.gems--;e.endAt=now();
      save();refreshHud();openEntity(e);};
  }else if(d.kind==='factory'){
    e.queue=e.queue||[];e.done=e.done||[];
    const slots=[0,1,2].map(i=>{const job=e.queue[i];
      return `<div class="qslot${job?' full':''}">${job?`<canvas data-item="${job.out}" width="72" height="72"></canvas>`:''}</div>`;}).join('');
    const doneSlots=e.done.map(it=>`<div class="qslot full"><canvas data-item="${it}" width="72" height="72"></canvas></div>`).join('');
    const recipes=RECIPES[e.type].map((r,i)=>{
      const can=Object.entries(r.needs).every(([k,v])=>have(k)>=v)&&e.queue.length<3;
      return `<div class="row"><canvas data-item="${r.out}" width="88" height="88"></canvas>
        <div class="grow"><h3>${ITEMS[r.out].name}</h3><div>${needsHtml(r.needs)}</div>
        <p>${fmtSecs(r.secs)}</p></div>
        <button class="buy" data-make="${i}" ${can?'':'disabled'}>Make</button></div>`;}).join('');
    const cur=e.queue[0];
    openSheet(d.name,`<p class="note" style="margin-top:0">Queue</p><div class="queue">${slots}</div>
      ${cur?progHtml({id:e.id,endAt:cur.endAt,secs:cur.secs}):''}
      ${e.done.length?`<p class="note">Ready in the barn door</p><div class="queue">${doneSlots}</div>
        <div class="btnRow"><button class="bigBtn" id="collectBtn">Collect</button></div>`:''}
      ${recipes}`+moveSellHtml(e),'entity');
    $('#sheetBody').querySelectorAll('[data-make]').forEach(b=>b.onclick=()=>{
      const r=RECIPES[e.type][+b.dataset.make];
      if(e.queue.length>=3||!takeItems(r.needs))return;
      const last=e.queue[e.queue.length-1];
      e.queue.push({out:r.out,secs:r.secs,xp:r.xp,
        endAt:last?last.endAt+r.secs*1000:now()+r.secs*1000});
      gainXp(1);save();refreshHud();openEntity(e);});
    const cb=$('#collectBtn');if(cb)cb.onclick=()=>{if(collectFactory(e))openEntity(e);};
  }else{
    const extra=d.kind==='house'?`<p>${d.pop} townsfolk live here.</p>`
      :d.kind==='civic'?`<p>Coins to collect every 3 minutes.</p>${progHtml(e)}`
      :`<p>${d.blurb}</p>`;
    openSheet(d.name,`<div class="row"><canvas data-icon="${e.type}" width="152" height="124"></canvas>
      <div class="grow"><h3>${d.name}</h3>${extra}</div></div>`+moveSellHtml(e),'entity');
  }
  wireMoveSell(e);
}
document.querySelectorAll('#nav button').forEach(b=>b.onclick=()=>{
  const act=b.dataset.act;
  if(act==='build')openBuild();else if(act==='orders')openOrders();
  else if(act==='barn')openBarn();else if(act==='goals')openGoals();
  else openTown();
});

/* live progress text inside an open sheet */
setInterval(()=>{
  tickTimers();refreshHud();
  document.querySelectorAll('[data-left]').forEach(el=>{
    const e=ent(+el.dataset.left);if(!e)return;
    const endAt=CATALOG[e.type].kind==='factory'?(e.queue&&e.queue[0]&&e.queue[0].endAt):e.endAt;
    if(!endAt)return;const left=Math.max(0,(endAt-now())/1000);
    el.textContent=left>0?'Ready in '+fmtSecs(left):'Ready!';
    const bar=document.querySelector(`[data-prog="${e.id}"]`);
    const secs=CATALOG[e.type].kind==='factory'?(e.queue[0]&&e.queue[0].secs):e.secs;
    if(bar&&secs)bar.style.width=Math.min(100,(1-left/secs)*100)+'%';
  });
},500);
setInterval(save,5000);
document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});

tickTimers();refreshHud();clampCam();
requestAnimationFrame(render);
setTimeout(()=>toast('Welcome to Sunnyvale — tap a field to plant'),600);
