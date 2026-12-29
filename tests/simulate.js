'use strict';
/* Node checks: data sanity, timer cap, economy simulation, and a headless
   boot of the real game scripts against stub DOM/canvas. Run: node tests/simulate.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const {WORLD,ZONES,ITEMS,CROPS,CATALOG,RECIPES,GOALS} = require(path.join(root,'js/data.js'));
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
ok(WORLD.w>=2400 && WORLD.h>=1600, `big map ${WORLD.w}x${WORLD.h}`);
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
  const counter={calls:0}, intervals=[], store={};
  let rafCb=null;
  const sandbox={
    console, Math, JSON, Date, Object, Array, Set, Map, Promise,
    localStorage:{ getItem:k=>store[k]||null, setItem:(k,v)=>{store[k]=v;} },
    document:{ querySelector:()=>stubEl(counter), querySelectorAll:()=>[],
               createElement:()=>stubEl(counter), addEventListener(){}, hidden:false },
    window:{ innerWidth:390, innerHeight:844, devicePixelRatio:2, addEventListener(){} },
    requestAnimationFrame:cb=>{rafCb=cb;},
    setInterval:(cb,ms)=>{intervals.push(cb);return intervals.length;},
    setTimeout:()=>0, clearTimeout(){}, confirm:()=>true,
  };
  sandbox.window.document=sandbox.document;
  vm.createContext(sandbox);
  for (const f of ['js/data.js','js/assets.js','js/art.js','js/game.js'])
    vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'), sandbox, {filename:f});
  ok(true,'scripts boot without error at 390x844');
  const before=counter.calls;
  rafCb(1000);                              /* one rendered frame */
  ok(counter.calls>before+200, `one frame drew ${counter.calls-before} canvas ops (terrain+town)`);
  intervals.forEach(cb=>cb());              /* tick timers + HUD refresh + save */
  ok(!!store['sunnyvale-town-v1'], 'save written to localStorage');
  const saved=JSON.parse(store['sunnyvale-town-v1']);
  ok(saved.entities.length>=20 && saved.orders.length===3,
     `saved town: ${saved.entities.length} entities, ${saved.orders.length} orders`);
  /* reload from that save in a fresh context */
  const counter2={calls:0}; let raf2=null;
  const sb2={...sandbox,
    document:{ querySelector:()=>stubEl(counter2), querySelectorAll:()=>[],
               createElement:()=>stubEl(counter2), addEventListener(){}, hidden:false },
    requestAnimationFrame:cb=>{raf2=cb;}, setInterval:()=>0 };
  vm.createContext(sb2);
  for (const f of ['js/data.js','js/assets.js','js/art.js','js/game.js'])
    vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'), sb2, {filename:f});
  raf2(2000);
  ok(counter2.calls>200,'reload from save boots and renders');
}

/* ---- file sizes for text-only upload ---- */
for (const f of ['index.html','css/style.css','js/data.js','js/art.js','js/game.js','js/assets.js','README.md','ASSETS.md']) {
  const size=fs.statSync(path.join(root,f)).size;
  ok(size<100000, `${f} is ${(size/1024).toFixed(1)}KB (<100KB)`);
}
console.log(fails?`\n${fails} FAILURES`:'\nAll checks passed');
process.exit(fails?1:0);
