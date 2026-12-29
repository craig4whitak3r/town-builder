'use strict';
/* Node checks: data sanity, timer cap, economy simulation, and a headless
   boot of the real game scripts against stub DOM/canvas. Run: node tests/simulate.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const {WORLD,PAINTING,ZONES,FUTURE_ZONES,ITEMS,CROPS,CATALOG,RECIPES,GOALS,
  pointInPoly,zoneAtPoint,blockedAt,footprintPoints,placementBlock} = require(path.join(root,'js/data.js'));
let fails = 0;
const ok = (cond,msg)=>{ console.log((cond?'PASS':'FAIL')+'  '+msg); if(!cond) fails++; };

/* ---- timers: everything <= 300s ---- */
const timers = [
  ...Object.values(CROPS).map(c=>c.secs),
  ...Object.values(CATALOG).filter(d=>d.secs).map(d=>d.secs),
  ...Object.values(RECIPES).flat().map(r=>r.secs),
  180, /* civic coin timer in game.js */
];
ok(Math.max(...timers) <= 300, `all ${timers.length} timers <= 300s (max ${Math.max(...timers)}s)`);
ok(Math.min(...timers) >= 5, `shortest timer ${Math.min(...timers)}s`);

/* ---- data integrity ---- */
ok(Object.keys(CATALOG).length >= 20, `catalog has ${Object.keys(CATALOG).length} buildables`);
for (const [type,recipes] of Object.entries(RECIPES)) {
  ok(!!CATALOG[type], `recipe owner ${type} exists`);
  for (const r of recipes) {
    ok(!!ITEMS[r.out], `${type} output ${r.out} is a real item`);
    for (const k of Object.keys(r.needs)) ok(!!ITEMS[k], `${type} ingredient ${k} is a real item`);
  }
}
for (const [k,c] of Object.entries(CROPS)) ok(!!ITEMS[k] && c.yield>0, `crop ${k} yields an item`);
for (const d of Object.values(CATALOG)) {
  if (d.kind==='animal') ok(!!ITEMS[d.feed] && !!ITEMS[d.gives], `${d.name} feed/output are real items`);
  ok(d.cost>0 && d.w>0 && d.h>0, `${d.name} has cost + footprint`);
}
ok(ZONES[0].cost===0 && ZONES.length===4, 'home zone free + 3 expansions');
ok(WORLD.w===4200 && WORLD.h===2200 && PAINTING.x===800 && PAINTING.y===450 &&
   PAINTING.w===2600 && PAINTING.h===1300,
   `bigger world ${WORLD.w}x${WORLD.h}, painting centred at ${PAINTING.x},${PAINTING.y}`);
ok(FUTURE_ZONES.length===4 && FUTURE_ZONES.every(z=>!ZONES.some(o=>o.id===z.id)),
   'surround named as future expansion, not purchasable zones yet');
for (const z of ZONES)
  ok(z.poly.length>=4 && pointInPoly(z.poly,z.label[0],z.label[1]) && !blockedAt(z.label[0],z.label[1]),
     `${z.name} is a grass polygon with a clear sign spot`);
ok(GOALS.length>=6, `${GOALS.length} goals`);

/* ---- artwork manifest: every sprite replaceable by file name ---- */
{
  const M=require(path.join(root,'js/assets.js'));
  for (const [k,d] of Object.entries(CATALOG)) {
    const a=M.buildings[k];
    ok(!!a && a.file===`assets/buildings/${k}.png` && a.w===d.w*2 && a.h===Math.round(d.h*1.35*2),
       `sprite slot buildings/${k}.png (${a?a.w+'x'+a.h:'missing'})`);
  }
  for (const k of Object.keys(ITEMS)) {
    const a=M.items[k];
    ok(!!a && a.file===`assets/items/${k}.png` && a.w===128 && a.h===128,
       `sprite slot items/${k}.png`);
  }
  ok(M.terrain.ground.file==='assets/terrain/ground.png','sprite slot terrain/ground.png');
  const guide=fs.readFileSync(path.join(root,'ASSETS.md'),'utf8');
  ok(Object.keys(CATALOG).every(k=>guide.includes(k+'.png')) &&
     Object.keys(ITEMS).every(k=>guide.includes(k+'.png')),
     'ASSETS.md lists every sprite name');
}

/* ---- Craig's painted map: embedded ground + placement rules ---- */
{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const parts=[1,2,3,4,5].map(i=>`js/ground-data-${i}.js`);
  /* Stage 1 loads the map only (art.js dormant); once a later stage loads
     art.js again, the ground parts must come before it. */
  const loadsArt=html.includes('src="js/art.js"');
  ok(parts.every(f=>html.includes(`src="${f}"`)) &&
     (!loadsArt || html.indexOf(parts[4])<html.indexOf('src="js/art.js"')),
     loadsArt ? 'index.html loads all ground parts before art.js'
              : 'Stage 1: index.html loads all ground parts (art.js dormant)');
  const sandbox={}; vm.createContext(sandbox);
  for (const f of parts) {
    const size=fs.statSync(path.join(root,f)).size;
    ok(size<95000, `${f} is ${(size/1024).toFixed(1)}KB (<95KB text upload)`);
    vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'), sandbox, {filename:f});
  }
  const webp=Buffer.from(sandbox.GROUND_DATA_PARTS.join(''),'base64');
  ok(webp.slice(0,4).toString()==='RIFF' && webp.slice(8,12).toString()==='WEBP',
     `embedded ground decodes to WebP (${(webp.length/1024).toFixed(0)}KB)`);
  ok(webp.length<600000, 'embedded ground well under 600KB');
  ok(webp.slice(12,16).toString()==='VP8 ' &&
     (webp.readUInt16LE(26)&0x3fff)===3360 &&
     (webp.readUInt16LE(28)&0x3fff)===1760,
     'embedded ground is 3360x1760 (painting upscaled from Craig\'s 960x480, surround painted round it)');
}
/* ---- Craig's Market building: embedded sprite, file swap still wins ---- */
{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  /* Stage 1: market sprite dormant with the rest of the game; once art.js
     is loaded again, the sprite must come before it. */
  const loadsArt=html.includes('src="js/art.js"');
  ok(loadsArt
       ? html.includes('src="js/sprite-data-market.js"') &&
         html.indexOf('js/sprite-data-market.js')<html.indexOf('src="js/art.js"')
       : !html.includes('src="js/sprite-data-market.js"'),
     loadsArt ? 'index.html loads the market sprite before art.js'
              : 'Stage 1: market sprite kept dormant, not loaded');
  const f='js/sprite-data-market.js', size=fs.statSync(path.join(root,f)).size;
  ok(size<95000, `${f} is ${(size/1024).toFixed(1)}KB (<95KB text upload)`);
  const sandbox={}; vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'), sandbox, {filename:f});
  const webp=Buffer.from(sandbox.SPRITE_DATA.market,'base64');
  const M=require(path.join(root,'js/assets.js'));
  ok(webp.slice(0,4).toString()==='RIFF' && webp.slice(8,12).toString()==='WEBP' &&
     webp.readUIntLE(24,3)+1===M.buildings.market.w &&
     webp.readUIntLE(27,3)+1===M.buildings.market.h,
     `embedded market decodes to ${M.buildings.market.w}x${M.buildings.market.h} WebP (${(webp.length/1024).toFixed(0)}KB)`);
  /* precedence: embedded art draws until a real market.png is supplied */
  const drawn=[];
  const ctx=new Proxy({},{get:(o,k)=>{
    if(k==='createLinearGradient'||k==='createRadialGradient')return()=>({addColorStop(){}});
    return (...a)=>{ if(k==='drawImage') drawn.push(a[0].src); };
  },set:()=>true});
  const bootArt=fileLoads=>{
    drawn.length=0; const imgs=[];
    class Img{ set src(v){ this._src=v; imgs.push(this); } get src(){ return this._src; } }
    const sb={console,Image:Img,__ctx:ctx}; vm.createContext(sb);
    for(const f2 of ['js/assets.js','js/sprite-data-market.js','js/art.js'])
      vm.runInContext(fs.readFileSync(path.join(root,f2),'utf8'), sb, {filename:f2});
    for(const img of imgs)
      if(img.src.startsWith('data:image/webp') ||
         (fileLoads && img.src==='assets/buildings/market.png')) img.onload&&img.onload();
      else img.onerror&&img.onerror();
    vm.runInContext("ART.drawBuilding(__ctx,'market',0,0,150,104,null,0)", sb);
    return drawn.slice();
  };
  ok(bootArt(false).some(s=>s.startsWith('data:image/webp;base64,')),
     'embedded market sprite draws when no market.png is supplied');
  const withFile=bootArt(true);
  ok(withFile.includes('assets/buildings/market.png') &&
     !withFile.some(s=>s.startsWith('data:image/webp')),
     'supplied assets/buildings/market.png overrides the embedded market');
}
ok(blockedAt(1100,700)==='Too wet there', 'river is blocked');
ok(blockedAt(3100,1550)==='On the beach', 'sea is blocked');
ok(blockedAt(2400,1570)==='On the beach', 'sand is blocked');
ok(blockedAt(1000,1600)==='Too snowy there', 'snowy corner is blocked');
ok(blockedAt(3150,510)==='Rocks in the way', 'top-right rocks are blocked');
ok(blockedAt(1000,530)==='Rocks in the way', 'waterfall rocks are blocked');
ok(blockedAt(2800,570)===null && blockedAt(3200,850)===null &&
   blockedAt(1300,750)===null,
   'cleaner map: former tree clusters are open grass now');
ok(blockedAt(1800,1050)===null, 'open grass is clear');
ok(placementBlock('cottage',1800,1050)===null, 'cottage fits on open grass');
ok(placementBlock('cottage',1100,700)==='Too wet there', 'cottage cannot sit in the river');
ok(!!placementBlock('cottage',2900,1410), 'cottage cannot straddle the beach');
ok(placementBlock('dirtpath',1800,1050)===null && !!placementBlock('dirtpath',3100,1550),
   'paths paint on grass but not in the sea');
ok(zoneAtPoint(1800,1050).id==='home' && zoneAtPoint(2800,880).id==='east' &&
   zoneAtPoint(1810,1515).id==='south' && zoneAtPoint(2800,1285).id==='lake',
   'land zones sit on the grass (home/east/south/seaside), offset with the painting');
ok(blockedAt(2100,200)==='Locked land' && blockedAt(300,1100)==='Locked land' &&
   blockedAt(3900,900)==='Locked land' && blockedAt(2100,2000)==='Locked land' &&
   placementBlock('cottage',2100,200)==='Locked land',
   'painted surround is locked scenery, not buildable yet');

/* ---- economy simulation: wheat -> bread -> order, 30 in-game minutes ---- */
{
  let coins=700, inv={wheat:8,corn:6,egg:2}, t=0, harvests=0, orders=0;
  const fields=6;
  while (t < 1800) {                       /* 30 simulated minutes */
    t += CROPS.wheat.secs;                 /* one wheat cycle */
    for (let i=0;i<fields;i++){ if(coins>=1){coins-=1; inv.wheat+=2; harvests++;} }
    while (inv.wheat>=2 && coins>=0){ inv.wheat-=2; inv.bread=(inv.bread||0)+1; } /* bakery */
    if ((inv.bread||0)>=2 && inv.egg>=0){ inv.bread-=2; coins+=70; orders++; }   /* order */
    if (inv.wheat>40){ coins+=inv.wheat*ITEMS.wheat.price; inv.wheat=0; }        /* sell spare */
  }
  ok(harvests>100 && orders>10 && coins>700,
     `economy grows: ${harvests} harvests, ${orders} orders, coins 700 -> ${coins}`);
}

/* ---- headless boot of the real scripts ---- */
function stubCtx(counter){
  const grad={addColorStop(){}};
  return new Proxy({}, { get:(o,k)=>{
    if (k==='createLinearGradient'||k==='createRadialGradient') return ()=>grad;
    if (k==='canvas') return {};
    return (...a)=>{ counter.calls++; };
  }, set:()=>true });
}
function stubEl(counter){
  return { style:{}, dataset:{}, children:[], hidden:false, textContent:'', innerHTML:'',
    width:300, height:300, classList:{add(){},remove(){},toggle(){}},
    addEventListener(){}, setPointerCapture(){},
    querySelector:()=>stubEl(counter), querySelectorAll:()=>[],
    getContext:()=>stubCtx(counter) };
}
{
  const counter={calls:0}, intervals=[], store={}, imgSrcs=[];
  let rafCb=null;
  class FakeImage{ set src(v){ imgSrcs.push(v);
    if(v.startsWith('data:image/webp')) this.onload&&this.onload();
    else this.onerror&&this.onerror(); } }
  const sandbox={
    console, Math, JSON, Date, Object, Array, Set, Map, Promise,
    localStorage:{ getItem:k=>store[k]||null, setItem:(k,v)=>{store[k]=v;} },
    document:{ querySelector:()=>stubEl(counter), querySelectorAll:()=>[],
               createElement:()=>stubEl(counter), addEventListener(){}, hidden:false },
    window:{ innerWidth:390, innerHeight:844, devicePixelRatio:2, addEventListener(){} },
    requestAnimationFrame:cb=>{rafCb=cb;},
    setInterval:(cb,ms)=>{intervals.push(cb);return intervals.length;},
    setTimeout:()=>0, clearTimeout(){}, confirm:()=>true, Image:FakeImage,
  };
  sandbox.window.document=sandbox.document;
  vm.createContext(sandbox);
  for (const f of ['js/data.js','js/ground-data-1.js','js/ground-data-2.js','js/ground-data-3.js','js/ground-data-4.js','js/ground-data-5.js','js/assets.js','js/sprite-data-market.js','js/art.js','js/game.js'])
    vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'), sandbox, {filename:f});
  ok(true,'scripts boot without error at 390x844');
  ok(imgSrcs.filter(v=>v.startsWith('data:image/webp;base64,')).length>=2,
     'embedded painted ground + market sprite loaded as WebP data URIs');
  const before=counter.calls;
  rafCb(1000);                              /* one rendered frame */
  ok(counter.calls>before+200, `one frame drew ${counter.calls-before} canvas ops (terrain+town)`);
  intervals.forEach(cb=>cb());              /* tick timers + HUD refresh + save */
  ok(!!store['sunnyvale-town-v1'], 'save written to localStorage');
  const saved=JSON.parse(store['sunnyvale-town-v1']);
  ok(saved.entities.length>=20 && saved.orders.length===3,
     `saved town: ${saved.entities.length} entities, ${saved.orders.length} orders`);
  ok(saved.map===3, 'save is on the bigger map (map:3)');
  const home=ZONES[0];
  ok(saved.entities.every(e=>!placementBlock(e.type,e.x,e.y) &&
       footprintPoints(CATALOG[e.type],e.x,e.y).every(([px,py])=>pointInPoly(home.poly,px,py))),
     'starting town sits spaced on clear home grass');
  ok(saved.entities.every((e,i)=>saved.entities.every((o,j)=>i===j||
       Math.abs(e.x-o.x)>=(CATALOG[e.type].w+CATALOG[o.type].w)/2-14 ||
       Math.abs(e.y-o.y)>=(CATALOG[e.type].h+CATALOG[o.type].h)/2-10)),
     'starting town has no overlapping buildings');
  /* reload from that save in a fresh context */
  const counter2={calls:0}; let raf2=null;
  const sb2={...sandbox,
    document:{ querySelector:()=>stubEl(counter2), querySelectorAll:()=>[],
               createElement:()=>stubEl(counter2), addEventListener(){}, hidden:false },
    requestAnimationFrame:cb=>{raf2=cb;}, setInterval:()=>0 };
  vm.createContext(sb2);
  for (const f of ['js/data.js','js/ground-data-1.js','js/ground-data-2.js','js/ground-data-3.js','js/ground-data-4.js','js/ground-data-5.js','js/assets.js','js/sprite-data-market.js','js/art.js','js/game.js'])
    vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'), sb2, {filename:f});
  raf2(2000);
  ok(counter2.calls>200,'reload from save boots and renders');
}

/* ---- old-map save migrates onto the painting ---- */
{
  const counter={calls:0}, store={};
  const old={v:1,coins:1234,gems:3,xp:10,lvl:2,barnCap:50,inv:{wheat:5},
    entities:[{id:1,type:'townhall',x:900,y:600},{id:2,type:'cottage',x:2300,y:1500},
              {id:3,type:'field',x:300,y:350,crop:'wheat',secs:15,endAt:Date.now()+10000},
              {id:4,type:'bakery',x:1480,y:620}],
    zones:['home','east'],orders:[],goalsClaimed:[],
    stats:{harvests:0,collects:0,orders:0,builds:0},cam:{x:900,y:760,z:.68}};
  store['sunnyvale-town-v1']=JSON.stringify(old);
  const intervals=[];
  const sandbox={ console, Math, JSON, Date, Object, Array, Set, Map, Promise,
    localStorage:{ getItem:k=>store[k]||null, setItem:(k,v)=>{store[k]=v;} },
    document:{ querySelector:()=>stubEl(counter), querySelectorAll:()=>[],
               createElement:()=>stubEl(counter), addEventListener(){}, hidden:false },
    window:{ innerWidth:390, innerHeight:844, devicePixelRatio:2, addEventListener(){} },
    requestAnimationFrame:()=>{}, setInterval:(cb)=>{intervals.push(cb);return 1;},
    setTimeout:()=>0, clearTimeout(){}, confirm:()=>true };
  vm.createContext(sandbox);
  for (const f of ['js/data.js','js/ground-data-1.js','js/ground-data-2.js','js/ground-data-3.js','js/ground-data-4.js','js/ground-data-5.js','js/assets.js','js/sprite-data-market.js','js/art.js','js/game.js'])
    vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'), sandbox, {filename:f});
  intervals.forEach(cb=>cb());
  const saved=JSON.parse(store['sunnyvale-town-v1']);
  const owned=ZONES.filter(z=>saved.zones.includes(z.id));
  ok(saved.map===3 && saved.coins===1234 && saved.zones.includes('east'),
     'migration keeps coins and bought land');
  ok(saved.entities.length===4 && saved.entities.every(e=>!placementBlock(e.type,e.x,e.y) &&
       footprintPoints(CATALOG[e.type],e.x,e.y).every(([px,py])=>owned.some(z=>pointInPoly(z.poly,px,py)))),
     'migrated buildings all land on clear owned grass (sea/river ones nudged)');
}

/* ---- painting-only save (map:2) gains the offset ---- */
{
  const counter={calls:0}, store={};
  const old={v:1,map:2,coins:999,gems:1,xp:0,lvl:1,barnCap:50,inv:{wheat:3},
    entities:[{id:1,type:'townhall',x:1040,y:380},{id:2,type:'cottage',x:700,y:400}],
    zones:['home'],orders:[],goalsClaimed:[],
    stats:{harvests:0,collects:0,orders:0,builds:0},cam:{x:1010,y:580,z:.72}};
  store['sunnyvale-town-v1']=JSON.stringify(old);
  const intervals=[];
  const sandbox={ console, Math, JSON, Date, Object, Array, Set, Map, Promise,
    localStorage:{ getItem:k=>store[k]||null, setItem:(k,v)=>{store[k]=v;} },
    document:{ querySelector:()=>stubEl(counter), querySelectorAll:()=>[],
               createElement:()=>stubEl(counter), addEventListener(){}, hidden:false },
    window:{ innerWidth:390, innerHeight:844, devicePixelRatio:2, addEventListener(){} },
    requestAnimationFrame:()=>{}, setInterval:(cb)=>{intervals.push(cb);return 1;},
    setTimeout:()=>0, clearTimeout(){}, confirm:()=>true };
  vm.createContext(sandbox);
  for (const f of ['js/data.js','js/ground-data-1.js','js/ground-data-2.js','js/ground-data-3.js','js/ground-data-4.js','js/ground-data-5.js','js/assets.js','js/sprite-data-market.js','js/art.js','js/game.js'])
    vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'), sandbox, {filename:f});
  intervals.forEach(cb=>cb());
  const saved=JSON.parse(store['sunnyvale-town-v1']);
  ok(saved.map===3 && saved.coins===999 &&
     saved.entities[0].x===1840 && saved.entities[0].y===830 &&
     saved.entities[1].x===1500 && saved.entities[1].y===850 &&
     saved.cam.x===1810 && saved.cam.y===1030,
     'map:2 save migrates by the painting offset, town unmoved relative to the painting');
}

/* ---- file sizes for text-only upload ---- */
for (const f of ['index.html','css/style.css','js/data.js','js/art.js','js/game.js','js/assets.js','README.md','ASSETS.md']) {
  const size=fs.statSync(path.join(root,f)).size;
  ok(size<100000, `${f} is ${(size/1024).toFixed(1)}KB (<100KB)`);
}
console.log(fails?`\n${fails} FAILURES`:'\nAll checks passed');
process.exit(fails?1:0);
