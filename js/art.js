'use strict';
/* Sunnyvale art: every sprite is original vector art drawn in code, in one
   shared style — same palette, soft brown outlines, top-left light, contact
   shadows and ground blending — so buildings sit IN the painted world
   instead of looking pasted on. No emoji, no third-party assets. */
const ART = (() => {
const OL = '#6b4423';               // shared outline
function rng(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function P(c,pts,fill,stroke,lw){c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw||3;c.lineJoin='round';c.stroke();}}
function E(c,x,y,rx,ry,fill,stroke,lw){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw||3;c.stroke();}}
function C(c,x,y,r,fill,stroke,lw){E(c,x,y,r,r,fill,stroke,lw);}
function R(c,x,y,w,h,r,fill,stroke,lw){c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw||3;c.stroke();}}
function L(c,x1,y1,x2,y2,col,lw){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=col;c.lineWidth=lw;c.lineCap='round';c.stroke();}
function shade(hex,f){const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;r=Math.min(255,Math.max(0,Math.round(r*f)));g=Math.min(255,Math.max(0,Math.round(g*f)));b=Math.min(255,Math.max(0,Math.round(b*f)));return `rgb(${r},${g},${b})`;}

/* ---- replaceable artwork (see ASSETS.md / js/assets.js) ----
   Craig's sprites live at assets/buildings/<key>.png and
   assets/items/<key>.png. Each file that exists replaces the built-in
   vector art for that key automatically; missing files fall back. */
const sprites={buildings:{},items:{},terrain:{}};
let onSpriteLoad=null;
(function preloadSprites(){
  if(typeof Image==='undefined'||typeof ASSET_MANIFEST==='undefined')return;
  for(const group of['buildings','items','terrain'])
    for(const[key,info]of Object.entries(ASSET_MANIFEST[group]||{})){
      const img=new Image();
      img.onload=()=>{sprites[group][key]=img;if(onSpriteLoad)onSpriteLoad(group,key);};
      img.onerror=()=>{}; /* not drawn yet — vector fallback stays */
      img.src=info.file;
    }
})();
const sprite=(group,key)=>sprites[group][key]||null;
function drawSpriteBox(c,img,x,y,w,h){ /* base sits at y+h*.35, canvas is w × 1.35h */
  c.drawImage(img,x-w/2,y+h*.35-h*1.35,w,h*1.35);}

/* ---------------- terrain (pre-rendered once) ---------------- */
const RIVER = [[2080,-60],[2220,300],[2380,650],[2300,1050],[2050,1400],[1900,1860]];
function riverPath(c){c.beginPath();c.moveTo(RIVER[0][0],RIVER[0][1]);for(let i=1;i<RIVER.length-1;i++){const mx=(RIVER[i][0]+RIVER[i+1][0])/2,my=(RIVER[i][1]+RIVER[i+1][1])/2;c.quadraticCurveTo(RIVER[i][0],RIVER[i][1],mx,my);}c.lineTo(RIVER[RIVER.length-1][0],RIVER[RIVER.length-1][1]);}
function distToRiver(x,y){let d=1e9;for(let i=0;i<RIVER.length-1;i++){const[a,b]=[RIVER[i],RIVER[i+1]];const dx=b[0]-a[0],dy=b[1]-a[1];const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)));d=Math.min(d,Math.hypot(x-(a[0]+dx*t),y-(a[1]+dy*t)));}return d;}
function inWater(x,y){return distToRiver(x,y)<105 || ((x-430)**2/(215**2)+(y-350)**2/(125**2)<1);}

function tuft(c,x,y,s,col){c.strokeStyle=col||'#4d9c33';c.lineWidth=2.4*s;c.lineCap='round';for(const a of[-0.5,-0.18,0.15,0.48]){c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+Math.sin(a)*7*s,y-8*s,x+Math.sin(a)*12*s,y-13*s);c.stroke();}}
function flowerDot(c,x,y,col){for(let i=0;i<5;i++){const a=i/5*Math.PI*2;C(c,x+Math.cos(a)*3.4,y+Math.sin(a)*3.4,2.8,col);}C(c,x,y,2.2,'#ffdf5e');}

function tree(c,x,y,s,pine,apples){
  E(c,x+6*s,y+2*s,30*s,9*s,'rgba(46,90,30,.35)');
  P(c,[[x-5*s,y],[x+5*s,y],[x+3*s,y-30*s],[x-3*s,y-30*s]],'#8a5a33',OL,2.5*s);
  if(pine){
    for(let i=0;i<3;i++){const w=(40-i*9)*s,ty=y-(26+i*26)*s;P(c,[[x-w,ty],[x+w,ty],[x,ty-46*s]],i%2?'#2f8f57':'#37a365',OL,2.5*s);}
    P(c,[[x,y-118*s],[x+13*s,y-88*s],[x,y-92*s]],'rgba(255,255,255,.18)');
  }else{
    const blobs=[[0,-62,34],[-26,-46,25],[26,-46,25],[-13,-78,24],[15,-80,23],[0,-44,27]];
    for(const[bx,by,r]of blobs)C(c,x+bx*s,y+by*s,r*s,'#3f9e3f',OL,2.5*s);
    for(const[bx,by,r]of blobs)C(c,x+(bx-7)*s,y+(by-8)*s,r*.55*s,'rgba(140,220,90,.55)');
    if(apples){const r=rng(x*7+y);for(let i=0;i<7;i++)C(c,x+(r()*56-28)*s,y-(40+r()*48)*s,4*s,'#e83a2e',OL,1.5*s);}
  }
}
function rock(c,x,y,s){P(c,[[x-20*s,y],[x-12*s,y-14*s],[x+4*s,y-20*s],[x+20*s,y-8*s],[x+16*s,y]],'#b9c2c9',OL,2.5*s);P(c,[[x-12*s,y-14*s],[x+4*s,y-20*s],[x+2*s,y-6*s],[x-8*s,y-4*s]],'rgba(255,255,255,.45)');}
function pathStroke(c,pts,w){
  c.lineCap='round';c.lineJoin='round';
  for(const[col,ww]of[['#c8a15e',w+10],['#e3c284',w],['#eed09a',w-14]]){
    c.beginPath();c.moveTo(pts[0][0],pts[0][1]);
    for(let i=1;i<pts.length-1;i++){const mx=(pts[i][0]+pts[i+1][0])/2,my=(pts[i][1]+pts[i+1][1])/2;
      c.quadraticCurveTo(pts[i][0],pts[i][1],mx,my);}
    c.lineTo(pts[pts.length-1][0],pts[pts.length-1][1]);
    c.strokeStyle=col;c.lineWidth=ww;c.stroke();}
  const r=rng(pts[0][0]+pts[0][1]);
  for(let i=0;i<pts.length-1;i++){const[a,b]=[pts[i],pts[i+1]];const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
    for(let d=14;d<len;d+=26){const t=d/len;E(c,a[0]+(b[0]-a[0])*t+(r()*16-8),a[1]+(b[1]-a[1])*t+(r()*12-6),5+r()*4,3.5,'rgba(180,140,80,.5)');}}
}
function drawTerrain(c,W,H){
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#93dc62');g.addColorStop(.55,'#74c94c');g.addColorStop(1,'#57b23c');
  c.fillStyle=g;c.fillRect(0,0,W,H);
  const r=rng(12345);
  /* mown stripes + meadow patches */
  c.save();c.globalAlpha=.06;c.fillStyle='#ffffff';
  for(let x=-H;x<W;x+=180){c.beginPath();c.moveTo(x,0);c.lineTo(x+90,0);c.lineTo(x+90+H,H);c.lineTo(x+H,H);c.fill();}
  c.restore();
  const patchCols=['rgba(160,230,100,.35)','rgba(90,180,60,.30)','rgba(200,240,130,.28)','rgba(70,160,55,.25)'];
  for(let i=0;i<260;i++)E(c,r()*W,r()*H,60+r()*190,34+r()*90,patchCols[i%4]);
  /* river + pond with sandy banks */
  c.lineCap='round';
  riverPath(c);c.strokeStyle='#eed9a4';c.lineWidth=196;c.stroke();
  riverPath(c);c.strokeStyle='#45b8e6';c.lineWidth=168;c.stroke();
  riverPath(c);c.strokeStyle='#6fd2f2';c.lineWidth=118;c.stroke();
  riverPath(c);c.strokeStyle='rgba(255,255,255,.35)';c.lineWidth=34;c.setLineDash([70,90]);c.stroke();c.setLineDash([]);
  E(c,430,350,238,146,'#eed9a4');E(c,430,350,215,125,'#45b8e6');E(c,430,344,188,104,'#6fd2f2');
  E(c,370,316,90,34,'rgba(255,255,255,.35)');
  for(let i=0;i<26;i++){const a=r()*Math.PI*2;tuft(c,430+Math.cos(a)*228,350+Math.sin(a)*136,1.1,'#3f9e4d');}
  /* dirt road network */
  pathStroke(c,[[120,780],[900,780],[1620,780]],52);
  pathStroke(c,[[900,240],[900,780],[900,1300],[900,1700]],52);
  pathStroke(c,[[420,780],[420,1120],[900,1120]],40);
  pathStroke(c,[[900,470],[1330,470],[1330,780]],40);
  pathStroke(c,[[1620,780],[2050,700]],44);
  pathStroke(c,[[420,1120],[420,1450],[900,1450]],40);
  /* flower meadows + grass detail */
  const fcols=['#ff8fb3','#ffffff','#ffd94d','#c39bf5','#ff9a6a'];
  for(let i=0;i<900;i++){const x=r()*W,y=r()*H;if(inWater(x,y))continue;
    if(i%3===0)flowerDot(c,x,y,fcols[i%5]);else tuft(c,x,y,.8+r()*.7);}
  for(let i=0;i<60;i++){const x=r()*W,y=r()*H;if(!inWater(x,y))rock(c,x,y,.6+r()*.9);}
  /* forest edges + scattered trees (kept off roads/pond) */
  const spots=[];
  for(let x=40;x<W;x+=95){spots.push([x+r()*40,86+r()*40]);spots.push([x+r()*40,H-60-r()*40]);}
  for(let y=120;y<H;y+=95){spots.push([70+r()*40,y]);spots.push([W-70-r()*40,y]);}
  for(let i=0;i<150;i++)spots.push([r()*W,r()*H]);
  spots.sort((a,b)=>a[1]-b[1]);
  for(const[x,y]of spots){
    if(inWater(x,y))continue;
    if(Math.abs(y-780)<70&&x<1700)continue;
    if(Math.abs(x-900)<70)continue;
    const edge=x<190||y<200||x>W-190||y>H-190;
    if(!edge&&r()<.72)continue;               /* keep the town meadow open */
    tree(c,x,y,.85+r()*.55,r()<.38,r()<.25);
  }
}

/* ---------------- buildings ---------------- */
const STYLE={
  cottage:{wall:'#fff3d6',roof:'#e8533f',trim:'#4a90d9'}, family:{wall:'#ffe3c2',roof:'#3d92d6',trim:'#e86a92'},
  villa:{wall:'#fff8ec',roof:'#8a5fc0',trim:'#f5a623'}, bakery:{wall:'#fff0d9',roof:'#d94f3d',trim:'#e86a92'},
  dairy:{wall:'#eaf6ff',roof:'#3d92d6',trim:'#54b8e6'}, jamshop:{wall:'#ffe9f0',roof:'#c0397a',trim:'#e83a6e'},
  textile:{wall:'#f3e2c7',roof:'#7a6a53',trim:'#57ac33'}, townhall:{wall:'#fff6e0',roof:'#2e8f7a',trim:'#f5a623'},
  school:{wall:'#ffe9c9',roof:'#e8833a',trim:'#3d92d6'}, cafe:{wall:'#fff3d6',roof:'#57ac33',trim:'#e8533f'},
  coop:{wall:'#f7d9a8',roof:'#c65b39',trim:'#e8533f'}, cowshed:{wall:'#d94f3d',roof:'#8a5a33',trim:'#ffffff'},
  sheeppen:{wall:'#f0e2c8',roof:'#57ac33',trim:'#8a5a33'},
};
function window_(c,x,y,w,h,trim){R(c,x-w/2,y-h/2,w,h,4,'#bfe9f7',OL,2.6);L(c,x,y-h/2,x,y+h/2,OL,2);L(c,x-w/2,y,x+w/2,y,OL,2);
  P(c,[[x-w/2,y-h/2],[x,y-h/2],[x-w/2,y]],'rgba(255,255,255,.55)');
  R(c,x-w/2-2,y+h/2,w+4,7,3,trim||'#e86a92',OL,2);
  for(let i=-1;i<=1;i++)C(c,x+i*w/3,y+h/2+2,3.4,i?'#ff8fb3':'#ffd94d');}
function door(c,x,y,w,h,col){c.beginPath();c.moveTo(x-w/2,y);c.lineTo(x-w/2,y-h+w/2);c.arc(x,y-h+w/2,w/2,Math.PI,0);c.lineTo(x+w/2,y);c.closePath();
  c.fillStyle=col;c.fill();c.strokeStyle=OL;c.lineWidth=2.8;c.stroke();C(c,x+w/4,y-h/2,2.6,'#ffd94d',OL,1.4);}
function awning(c,x,y,w,colA,colB){const n=6,sw=w/n;
  for(let i=0;i<n;i++)P(c,[[x-w/2+i*sw,y],[x-w/2+(i+1)*sw,y],[x-w/2+(i+1)*sw+5,y+16],[x-w/2+i*sw+5,y+16]],i%2?colA:colB,OL,1.8);
  for(let i=0;i<n;i++){c.beginPath();c.arc(x-w/2+i*sw+sw/2+5,y+16,sw/2,0,Math.PI);c.fillStyle=i%2?colA:colB;c.fill();c.strokeStyle=OL;c.lineWidth=1.6;c.stroke();}}
function bush(c,x,y,s){for(const[bx,r]of[[-14,13],[0,17],[14,13]])C(c,x+bx*s,y-r*.5*s,r*s,'#3f9e3f',OL,2.2*s);
  C(c,x-6*s,y-14*s,7*s,'rgba(140,220,90,.6)');for(let i=0;i<4;i++)C(c,x+(i*9-14)*s,y-(6+(i%2)*8)*s,2.8*s,'#ff8fb3');}
function fence(c,x,y,w){c.strokeStyle='#a9743f';c.lineWidth=4;c.lineCap='round';
  L(c,x-w/2,y-12,x+w/2,y-12,'#c08a4e',4);L(c,x-w/2,y-24,x+w/2,y-24,'#c08a4e',4);
  for(let px=x-w/2;px<=x+w/2;px+=22){P(c,[[px-4,y],[px-4,y-32],[px,y-38],[px+4,y-32],[px+4,y]],'#e8c284',OL,1.8);}}
function chicken(c,x,y,s,flip){c.save();c.translate(x,y);c.scale(flip?-s:s,s);
  E(c,0,-9,13,10,'#ffffff',OL,2.2);C(c,11,-18,6.5,'#ffffff',OL,2.2);
  P(c,[[16,-18],[23,-15],[16,-13]],'#f5a623',OL,1.6);C(c,10,-25,3.6,'#e83a2e');C(c,14,-24,3,'#e83a2e');
  E(c,-3,-10,7,5,'#f0e6d2',OL,1.6);L(c,-3,0,-3,5,'#f5a623',2.4);L(c,4,0,4,5,'#f5a623',2.4);c.restore();}
function cow(c,x,y,s){c.save();c.translate(x,y);c.scale(s,s);
  E(c,0,-20,24,15,'#ffffff',OL,2.6);C(c,-8,-24,8,'#5b4632');C(c,10,-16,6,'#5b4632');
  R(c,16,-36,17,20,7,'#ffffff',OL,2.6);E(c,25,-19,8,6,'#ffb3c2',OL,2);
  C(c,21,-30,2.2,'#333');P(c,[[17,-36],[13,-43],[20,-40]],'#f0e6d2',OL,1.8);P(c,[[30,-36],[35,-43],[28,-40]],'#f0e6d2',OL,1.8);
  for(const lx of[-16,-6,10,18])R(c,lx-3,-12,6,12,2,'#ffffff',OL,2);c.restore();}
function sheep(c,x,y,s){c.save();c.translate(x,y);c.scale(s,s);
  for(const[bx,by,r]of[[-14,-18,11],[0,-24,14],[14,-18,11],[0,-13,13]])C(c,bx,by,r,'#fffaf0',OL,2.2);
  E(c,22,-20,8,7,'#5b4632',OL,2);C(c,24,-22,1.8,'#fff');
  for(const lx of[-12,8])L(c,lx,-4,lx,3,'#5b4632',3.4);c.restore();}

function houseBody(c,x,y,w,h,st,opts={}){
  const bw=w*.68,bh=h*.52,base=y+h*.30,top=base-bh,dx=w*.17,dy=-h*.13;
  /* side wall + front wall */
  P(c,[[x+bw/2,top],[x+bw/2+dx,top+dy],[x+bw/2+dx,base+dy],[x+bw/2,base]],shade(st.wall,.82),OL,3);
  R(c,x-bw/2,top,bw,bh,3,st.wall,OL,3);
  P(c,[[x-bw/2,top],[x-bw/2+bw*.22,top],[x-bw/2+bw*.22,base],[x-bw/2,base]],'rgba(255,255,255,.28)');
  /* roof: ridge, side slope, then front slope with tile lines */
  const ry=top-h*.30,rl=x-bw*.20,rr=x+bw*.20;
  P(c,[[rr,ry],[rr+dx,ry+dy],[x+bw/2+dx+8,top+dy+4],[x+bw/2+8,top+4]],shade(st.roof,.78),OL,3);
  P(c,[[x-bw/2-10,top+4],[rl,ry],[rr,ry],[x+bw/2+8,top+4]],st.roof,OL,3);
  c.save();c.beginPath();c.moveTo(x-bw/2-10,top+4);c.lineTo(rl,ry);c.lineTo(rr,ry);c.lineTo(x+bw/2+8,top+4);c.closePath();c.clip();
  c.strokeStyle='rgba(0,0,0,.14)';c.lineWidth=3;
  for(let i=1;i<4;i++){const yy=ry+(top+4-ry)*i/4;L(c,x-bw/2-12,yy,x+bw/2+12,yy,'rgba(0,0,0,.14)',3);}
  P(c,[[x-bw/2-10,top+4],[rl,ry],[x-bw*.05,top+4]],'rgba(255,255,255,.20)');c.restore();
  L(c,rl,ry,rr,ry,shade(st.roof,.65),6);L(c,rr,ry,rr+dx,ry+dy,shade(st.roof,.65),6);
  if(opts.chimney){const cx=x+bw*.26,cy=ry+(top-ry)*.35;R(c,cx-8,cy-26,16,28,2,'#c96a52',OL,2.6);R(c,cx-11,cy-31,22,8,2,'#a34a36',OL,2.4);}
  door(c,x-bw*.20,base,26,bh*.62,st.trim);
  window_(c,x+bw*.24,top+bh*.42,26,30,st.trim);
  if(bw>86)window_(c,x-bw*.36,top+bh*.40,20,24,st.trim);
  if(opts.awning)awning(c,x,top+bh*.16,bw*.96,st.trim,'#ffffff');
  bush(c,x-bw/2-4,base,0.9);bush(c,x+bw/2+dx*.6,base+dy*.4,0.8);
  return {base,top,bw,bh,dx,dy,ry};
}
function clearing(c,x,y,w,h){
  E(c,x+8,y+h*.34,w*.58,h*.20,'rgba(46,90,30,.30)');                 /* contact shadow */
  E(c,x,y+h*.32,w*.52,h*.185,'#cfe89a');                               /* worn grass */
  E(c,x,y+h*.32,w*.44,h*.155,'#e6d49a');                               /* dirt apron */
  const r=rng(Math.round(x+y));
  for(let i=0;i<10;i++){const a=r()*Math.PI*2;tuft(c,x+Math.cos(a)*w*.52,y+h*.32+Math.sin(a)*h*.19,.85);}
  for(let i=0;i<5;i++)flowerDot(c,x+(r()-.5)*w*1.02,y+h*.32+(r()-.5)*h*.34,['#ff8fb3','#fff','#ffd94d'][i%3]);
}
function fieldDraw(c,x,y,w,h,ent,time){
  E(c,x+6,y+h*.36,w*.56,h*.22,'rgba(46,90,30,.30)');
  const img=sprite('buildings','field');
  if(img){drawSpriteBox(c,img,x,y,w,h);}
  else{
    const pts=[[x-w/2,y],[x-w*.36,y-h*.34],[x+w*.36,y-h*.34],[x+w/2,y],[x+w*.36,y+h*.34],[x-w*.36,y+h*.34]];
    P(c,pts,'#8a5a33',OL,3);
    P(c,[[x-w/2+7,y],[x-w*.34,y-h*.27],[x+w*.34,y-h*.27],[x+w/2-7,y],[x+w*.34,y+h*.27],[x-w*.34,y+h*.27]],'#a06a3c');
    for(let i=-2;i<=2;i++)L(c,x-w*.38,y+i*h*.12,x+w*.38,y+i*h*.12,'rgba(90,55,25,.55)',4);
    fence(c,x-w*.30,y+h*.40,44);fence(c,x+w*.32,y+h*.40,44);
  }
  if(!ent||!ent.crop)return;
  const ready=ent.endAt&&time>=ent.endAt;
  const prog=ent.endAt?Math.max(0,Math.min(1,1-(ent.endAt-time)/(ent.secs*1000))):0;
  const col={wheat:'#f5c93f',corn:'#ffd94d',carrot:'#ee7f2e',tomato:'#e83a2e',strawberry:'#e83a6e'}[ent.crop];
  for(let row=-2;row<=2;row++)for(let i=0;i<6;i++){
    const px=x-w*.34+i*w*.135+(row%2)*5,py=y+row*h*.12+4,s=.6+prog*.95;
    tuft(c,px,py,s,ready?shade(col,.9):'#4d9c33');
    const cropImg=prog>.45?sprite('items',ent.crop):null;
    if(cropImg){const cs=17*s;c.drawImage(cropImg,px-cs/2,py-cs,cs,cs);}
    else if(prog>.45){C(c,px,py-13*s,5.2*s,col,OL,1.4);
      if(ready)C(c,px+6,py-9*s,3.8*s,col,OL,1.2);}
  }
}
function penDraw(c,x,y,w,h,type){
  clearing(c,x,y,w,h);
  E(c,x,y+h*.18,w*.46,h*.30,'#b7e08a');
  const st=STYLE[type];
  /* little barn at back-left */
  const bx=x-w*.26,by=y-h*.02,bw=w*.42,bh=h*.44;
  P(c,[[bx+bw/2,by-bh],[bx+bw/2+16,by-bh-12],[bx+bw/2+16,by-12],[bx+bw/2,by]],shade(st.wall,.82),OL,3);
  R(c,bx-bw/2,by-bh,bw,bh,3,st.wall,OL,3);
  P(c,[[bx-bw/2-7,by-bh+3],[bx-bw*.22,by-bh-h*.24],[bx+bw*.22,by-bh-h*.24],[bx+bw/2+7,by-bh+3]],st.roof,OL,3);
  door(c,bx,by,24,bh*.66,st.trim==='#ffffff'?'#8a5a33':st.trim);
  window_(c,bx,by-bh*.72,18,18,st.trim);
  fence(c,x+w*.16,y+h*.34,w*.62);fence(c,x-w*.34,y+h*.34,w*.30);
  if(type==='coop'){chicken(c,x+w*.10,y+h*.22,1);chicken(c,x+w*.30,y+h*.30,.85,true);chicken(c,x+w*.02,y+h*.34,.8);}
  if(type==='cowshed'){cow(c,x+w*.16,y+h*.30,1);cow(c,x-w*.02,y+h*.38,.8);}
  if(type==='sheeppen'){sheep(c,x+w*.14,y+h*.28,1);sheep(c,x-w*.04,y+h*.38,.85);}
  bush(c,x-w*.46,y+h*.30,.8);
}
function drawBuilding(c,type,x,y,w,h,ent,time){
  time=time||0;
  if(type==='field'){fieldDraw(c,x,y,w,h,ent,time);return;}
  const img=sprite('buildings',type);
  if(img){ /* Craig's artwork: clearing/shadow underneath so it sits in the world */
    if(type!=='dirtpath'&&type!=='stonepath')clearing(c,x,y,w,h);
    drawSpriteBox(c,img,x,y,w,h);return;}
  if(type==='dirtpath'||type==='stonepath'){
    E(c,x,y,w*.52,h*.52,type==='dirtpath'?'#e3c284':'#cfd6da',type==='dirtpath'?'#c8a15e':'#9aa6ad',3);
    const r=rng(Math.round(x*3+y));
    for(let i=0;i<8;i++)E(c,x+(r()-.5)*w*.8,y+(r()-.5)*h*.7,7+r()*6,4.5,type==='dirtpath'?'rgba(180,140,80,.55)':'rgba(255,255,255,.5)');
    return;}
  if(type==='oak'){clearing(c,x,y,w,h*.5);tree(c,x,y+h*.34,1.25,false,true);return;}
  if(type==='pine'){clearing(c,x,y,w,h*.5);tree(c,x,y+h*.36,1.15,true,false);return;}
  if(type==='flowers'){E(c,x+4,y+h*.3,w*.52,h*.3,'rgba(46,90,30,.3)');E(c,x,y+h*.16,w*.5,h*.42,'#7a4a26',OL,3);
    E(c,x,y+h*.10,w*.44,h*.34,'#4d9c33');
    const r=rng(Math.round(x+y));for(let i=0;i<16;i++)flowerDot(c,x+(r()-.5)*w*.82,y+h*.1+(r()-.5)*h*.55,['#ff8fb3','#ffd94d','#fff','#c39bf5','#ff9a6a'][i%5]);return;}
  if(type==='lamp'){E(c,x+3,y+h*.4,16,6,'rgba(46,90,30,.3)');L(c,x,y+h*.4,x,y-h*.34,'#3f5a4a',6);
    C(c,x,y-h*.42,13,'#fff3b0',OL,3);C(c,x-4,y-h*.47,4,'#ffffff');P(c,[[x-15,y-h*.5],[x+15,y-h*.5],[x,y-h*.68]],'#3f5a4a',OL,2.4);return;}
  if(type==='bench'){E(c,x+4,y+h*.34,w*.5,h*.24,'rgba(46,90,30,.3)');
    for(let i=0;i<3;i++)R(c,x-w*.44,y-h*.28+i*11,w*.88,8,4,'#c08a4e',OL,2.2);
    R(c,x-w*.44,y+h*.02,w*.88,9,4,'#a9743f',OL,2.2);
    L(c,x-w*.36,y+h*.1,x-w*.36,y+h*.34,'#5b4632',6);L(c,x+w*.36,y+h*.1,x+w*.36,y+h*.34,'#5b4632',6);return;}
  if(type==='fountain'){clearing(c,x,y,w,h);
    E(c,x,y+h*.18,w*.48,h*.30,'#d9e2e8',OL,3);E(c,x,y+h*.15,w*.41,h*.24,'#54c8ee');
    E(c,x,y+h*.12,w*.30,h*.16,'#8fe0f7');
    R(c,x-7,y-h*.30,14,h*.42,5,'#c3ced6',OL,2.6);E(c,x,y-h*.30,w*.20,h*.11,'#d9e2e8',OL,2.6);E(c,x,y-h*.32,w*.15,h*.07,'#54c8ee');
    c.strokeStyle='rgba(190,240,255,.9)';c.lineWidth=3.4;c.lineCap='round';
    for(const s of[-1,1]){c.beginPath();c.moveTo(x,y-h*.40);c.quadraticCurveTo(x+s*w*.20,y-h*.34+Math.sin(time/280+s)*2,x+s*w*.24,y+h*.10);c.stroke();}
    C(c,x,y-h*.44,6,'#e8f6ff',OL,2.2);return;}
  if(type==='coop'||type==='cowshed'||type==='sheeppen'){penDraw(c,x,y,w,h,type);return;}
  if(type==='market'){clearing(c,x,y,w,h);
    for(const[ox,col]of[[-w*.24,'#e8533f'],[w*.24,'#3d92d6']]){
      R(c,x+ox-30,y-h*.02,60,h*.32,3,'#c08a4e',OL,3);
      L(c,x+ox-32,y+h*.3,x+ox-32,y-h*.22,OL,4);L(c,x+ox+32,y+h*.3,x+ox+32,y-h*.22,OL,4);
      awning(c,x+ox,y-h*.30,76,col,'#ffffff');
      for(let i=0;i<4;i++)C(c,x+ox-18+i*12,y+h*.06,6,['#e83a2e','#f5a623','#57ac33','#ffd94d'][i],OL,1.8);
      R(c,x+ox-24,y+h*.14,48,16,3,'#a9743f',OL,2.4);}
    bush(c,x-w*.5,y+h*.3,.8);bush(c,x+w*.5,y+h*.3,.8);return;}
  /* houses / factories / civic share the painted house body */
  clearing(c,x,y,w,h);
  const st=STYLE[type]||STYLE.cottage;
  const o={chimney:['cottage','family','villa','bakery','textile','cafe'].includes(type),
           awning:['bakery','cafe','jamshop'].includes(type)};
  const b=houseBody(c,x,y,w,h,st,o);
  if(type==='townhall'){
    R(c,x-17,b.ry-58,34,64,4,st.wall,OL,3);
    P(c,[[x-24,b.ry-56],[x,b.ry-92],[x+24,b.ry-56]],st.roof,OL,3);
    C(c,x,b.ry-34,13,'#ffffff',OL,3);L(c,x,b.ry-34,x,b.ry-43,OL,2.6);L(c,x,b.ry-34,x+7,b.ry-31,OL,2.6);
    L(c,x,b.ry-92,x,b.ry-112,OL,3);P(c,[[x,b.ry-112],[x+24,b.ry-105],[x,b.ry-98]],'#e8533f',OL,2);
  }
  if(type==='school'){L(c,x+b.bw*.3,b.ry-6,x+b.bw*.3,b.ry-40,OL,3);
    P(c,[[x+b.bw*.3,b.ry-40],[x+b.bw*.3+22,b.ry-34],[x+b.bw*.3,b.ry-27]],'#3d92d6',OL,2);}
  if(type==='dairy'){const sx=x+b.bw/2+b.dx*.55,sy=b.base+b.dy*.5;
    R(c,sx-15,sy-h*.78,30,h*.78,8,'#dfe9ef',OL,3);E(c,sx,sy-h*.78,15,8,'#b9c9d4',OL,2.6);
    L(c,sx-15,sy-h*.5,sx+15,sy-h*.5,'#9fb4c2',3);L(c,sx-15,sy-h*.26,sx+15,sy-h*.26,'#9fb4c2',3);}
  if(type==='bakery'||type==='jamshop'||type==='cafe'){
    const item=type==='bakery'?'bread':type==='jamshop'?'jam':'cake';
    R(c,x+b.bw*.24-15,b.top+b.bh*.66,30,30,7,'#fffaf0',OL,2.6);drawItem(c,item,x+b.bw*.24,b.top+b.bh*.66+15,22);
  }
  if(type==='textile'){const sx=x-b.bw*.34;R(c,sx-9,b.ry-34,18,44,3,'#b05a44',OL,2.6);R(c,sx-12,b.ry-40,24,9,2,'#8f4230',OL,2.4);}
  if(type==='villa'){for(const px of[-.36,0,.36])R(c,x+b.bw*px-4,b.top+b.bh*.55,8,b.bh*.45,3,'#ffffff',OL,2);}
  if(type==='cafe'){const ux=x+w*.42,uy=b.base+6;L(c,ux,uy,ux,uy-42,OL,4);
    P(c,[[ux-34,uy-40],[ux,uy-66],[ux+34,uy-40]],'#e86a92',OL,2.6);E(c,ux,uy-8,17,6,'#ffffff',OL,2.4);}
}
/* smoke puffs for working factories */
function smoke(c,x,y,time){for(let i=0;i<3;i++){const t=((time/1400)+i/3)%1;
  C(c,x+Math.sin(t*5+i)*6,y-t*54,6+t*13,`rgba(255,255,255,${.75*(1-t)})`);}}

/* ---------------- item icons (drawn, never emoji) ---------------- */
function drawItem(c,item,x,y,s){
  const img=sprite('items',item);
  if(img){c.drawImage(img,x-s/2,y-s/2,s,s);return;}
  c.save();c.translate(x,y);const u=s/40;c.scale(u,u);c.lineJoin='round';
  switch(item){
    case 'wheat':L(c,0,16,0,-14,'#d9a41e',3.4);
      for(let i=0;i<4;i++){E(c,-6,-4-i*6,5,8,'#f5c93f',OL,1.8);E(c,6,-7-i*6,5,8,'#ffd94d',OL,1.8);}break;
    case 'corn':E(c,0,0,9,16,'#ffd94d',OL,2.2);
      for(let i=-1;i<=1;i++)L(c,i*5,-13,i*5,13,'rgba(200,140,20,.6)',2);
      P(c,[[-8,14],[-16,2],[-6,4]],'#57ac33',OL,1.8);P(c,[[8,14],[16,2],[6,4]],'#57ac33',OL,1.8);break;
    case 'carrot':P(c,[[-8,-6],[8,-6],[0,18]],'#ee7f2e',OL,2.2);
      L(c,-4,0,3,0,'rgba(160,80,20,.7)',2.4);L(c,-2,7,2,7,'rgba(160,80,20,.7)',2.4);
      for(const a of[-.6,0,.6])L(c,0,-6,Math.sin(a)*12,-18,'#3f9e3f',3.6);break;
    case 'tomato':C(c,0,3,14,'#e83a2e',OL,2.4);C(c,-5,-2,4.5,'rgba(255,255,255,.5)');
      P(c,[[-9,-9],[0,-13],[9,-9],[4,-6],[-4,-6]],'#3f9e3f',OL,1.8);L(c,0,-12,2,-17,'#2f7d2f',3);break;
    case 'strawberry':P(c,[[-11,-6],[11,-6],[6,8],[0,17],[-6,8]],'#e83a6e',OL,2.4);
      for(const[dx,dy]of[[-5,0],[4,2],[0,8],[-2,-4]])C(c,dx,dy,1.6,'#ffe3ec');
      P(c,[[-10,-7],[0,-12],[10,-7],[4,-5],[-4,-5]],'#3f9e3f',OL,1.8);break;
    case 'egg':E(c,0,1,11,14,'#fff6e8',OL,2.4);E(c,-4,-4,4,6,'rgba(240,210,170,.7)');break;
    case 'milk':R(c,-8,-6,16,24,4,'#ffffff',OL,2.4);R(c,-5,-15,10,9,2,'#3d92d6',OL,2.2);
      R(c,-8,2,16,9,2,'#bfe9f7');break;
    case 'wool':for(const[bx,by,r]of[[-8,4,9],[0,-4,11],[9,4,9],[0,7,10]])C(c,bx,by,r,'#fffaf0',OL,2.2);break;
    case 'bread':E(c,0,3,16,11,'#e8a84e',OL,2.4);E(c,0,-2,13,8,'#f5c06a');
      for(const dx of[-7,0,7])L(c,dx-3,-6,dx+2,-1,'#c07f2e',2.6);break;
    case 'cheese':P(c,[[-16,10],[16,10],[16,-4],[-16,4]],'#ffd94d',OL,2.4);
      C(c,-6,4,3.6,'#f0b81e');C(c,7,6,2.8,'#f0b81e');C(c,10,-1,2.2,'#f0b81e');break;
    case 'jam':R(c,-10,-6,20,23,5,'#d92b5c',OL,2.4);R(c,-11,-14,22,9,3,'#f5c93f',OL,2.2);
      C(c,0,5,5,'#ff8fb3');break;
    case 'sweater':P(c,[[-7,-14],[7,-14],[16,-6],[11,2],[8,-1],[8,15],[-8,15],[-8,-1],[-11,2],[-16,-6]],'#3d92d6',OL,2.4);
      L(c,-8,9,8,9,'#ffffff',3);L(c,-8,13,8,13,'#e86a92',3);break;
    case 'cake':R(c,-15,-2,30,16,3,'#fff3d6',OL,2.4);R(c,-15,-9,30,9,4,'#ff8fb3',OL,2.2);
      C(c,0,-14,5,'#e83a2e',OL,2);L(c,0,-18,3,-22,'#2f7d2f',2.4);break;
    default:C(c,0,0,12,'#ffd94d',OL,2.4);
  }
  c.restore();
}
function bubble(c,x,y,item,time){
  const bob=Math.sin(time/320)*4;
  E(c,x,y+26+bob,15,5,'rgba(46,90,30,.28)');
  C(c,x,y+bob,21,'#ffffff',OL,3);
  P(c,[[x-7,y+16+bob],[x+7,y+16+bob],[x,y+27+bob]],'#ffffff',OL,2.4);
  drawItem(c,item,x,y+bob,30);
}
return {drawTerrain,drawBuilding,drawItem,bubble,smoke,tree,inWater,clearing,
  terrainImage:()=>sprite('terrain','ground'),
  setOnSpriteLoad:cb=>{onSpriteLoad=cb;}};
})();
if (typeof module !== 'undefined') module.exports = ART;
