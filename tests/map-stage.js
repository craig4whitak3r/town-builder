'use strict';
/* Stage 1+2 checks: index.html loads only the map + money pill, and
   js/map.js boots headlessly (stub DOM/canvas) with pan/pinch/wheel/
   double-tap zoom from the whole painting letterboxed on a sea/sky
   gradient (fit) through screen-filling cover to 5x cover, never losing
   the map. Stage 2 adds Craig's coin + a persisted 600 starting balance.
   Run: node tests/map-stage.js */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'PASS' : 'FAIL') + '  ' + msg); if (!cond) fails++; };
const near = (a, b, eps) => Math.abs(a - b) <= (eps || 0.001);

/* ---- index.html: map + money pill, no other UI ---- */
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
ok(JSON.stringify(scripts) === JSON.stringify(
  ['js/ground-data-1.js', 'js/ground-data-2.js', 'js/ground-data-3.js',
   'js/ground-data-4.js', 'js/map.js',
   'js/sprite-data-coin.js', 'js/money.js']),
  'index.html loads ground data + map + coin + money only: ' + scripts.join(', '));
ok(/<link rel="stylesheet" href="css\/map\.css">/.test(html) &&
   !/href="css\/style\.css"/.test(html), 'index.html loads css/map.css only');
ok(!/<(button|header|nav|section|h1|p)[\s>]/.test(html),
  'no menu/buttons/text elements in index.html');
ok((html.match(/<div[\s>]/g) || []).length === 1 &&
   /<div id="money"[^>]*><img id="money-coin"[^>]*><span id="money-amount">600<\/span><\/div>/.test(html),
  'the only UI element is the money pill (coin + 600)');
const bodyText = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, '');
ok(bodyText === 'SunnyvaleTownBuilder600',
  'only text is the tab title and the starting balance');
for (const f of ['js/data.js', 'js/assets.js', 'js/art.js', 'js/game.js',
                 'js/sprite-data-market.js', 'css/style.css', 'ASSETS.md'])
  ok(fs.existsSync(path.join(root, f)), 'dormant file kept: ' + f);

const mapCss = fs.readFileSync(path.join(root, 'css/map.css'), 'utf8');
ok(/#money\{[^}]*position:fixed/.test(mapCss) &&
   /safe-area-inset-top/.test(mapCss) && /safe-area-inset-left/.test(mapCss),
  'money pill is fixed top-left, safe-area aware');
ok(/#money\{[^}]*pointer-events:none/.test(mapCss),
  'money pill never blocks map dragging (pointer-events:none)');
ok(/background:linear-gradient\(180deg,#b9e6fb/.test(mapCss) &&
   /#0a639f 100%/.test(mapCss) && !/background:#000/.test(mapCss),
  'letterbox backdrop is a sea/sky gradient, no black bars');

/* ---- every file stays upload-sized ---- */
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '.git') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else ok(fs.statSync(p).size < 100000,
      path.relative(root, p) + ' < 100KB (' + fs.statSync(p).size + 'B)');
  }
})(root);

/* ---- headless boot at phone size ---- */
let fakeNow = 0, rafQueue = [], draws = [], handlers = {};
let fills = [], strokes = [], gradientStops = [];
const ctx = {
  setTransform() {},
  fillRect: (...a) => fills.push(a),
  strokeRect: (...a) => strokes.push(a),
  createLinearGradient: () => ({ addColorStop: (o, c) => gradientStops.push([o, c]) }),
  drawImage: (...a) => draws.push(a),
};
const canvas = {
  width: 0, height: 0,
  getContext: () => ctx,
  setPointerCapture() {},
  addEventListener: (type, fn) => { (handlers[type] = handlers[type] || []).push(fn); },
};
let imgInstance = null;
class FakeImage {
  constructor() { imgInstance = this; this.naturalWidth = 2600; this.naturalHeight = 1300; }
}
const moneyEls = {};
for (const id of ['money', 'money-amount', 'money-coin'])
  moneyEls[id] = { textContent: '', src: '', attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; } };
const storage = new Map();
const sandbox = {
  console, Map, Math, JSON,
  localStorage: {
    getItem: k => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
  },
  document: { getElementById: id => (id === 'map' ? canvas : moneyEls[id]) },
  Image: FakeImage,
  performance: { now: () => fakeNow },
  requestAnimationFrame: fn => { rafQueue.push(fn); return rafQueue.length; },
  innerWidth: 390, innerHeight: 844, devicePixelRatio: 2,
  winHandlers: {},
  addEventListener(type, fn) {
    (this.winHandlers[type] = this.winHandlers[type] || []).push(fn);
  },
};
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const f of scripts)
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });

const M = sandbox.TownMap, cam = M.camera;
ok(!!M, 'map.js boots without errors');
ok(imgInstance && imgInstance.src.startsWith('data:image/webp;base64,UklGR'),
  'embedded painting handed to Image as WebP data URI');
const webp = Buffer.from(imgInstance.src.split(',')[1], 'base64');
ok(webp.slice(0, 4).toString() === 'RIFF' && webp.slice(8, 12).toString() === 'WEBP' &&
   webp.slice(12, 16).toString() === 'VP8 ' &&
   (webp.readUInt16LE(26) & 0x3fff) === 2600 &&
   (webp.readUInt16LE(28) & 0x3fff) === 1300,
  'ground data decodes to a real 2600x1300 WebP (' + webp.length + 'B)');
for (const f of ['js/ground-data-1.js', 'js/ground-data-2.js',
                 'js/ground-data-3.js', 'js/ground-data-4.js'])
  ok(fs.statSync(path.join(root, f)).size < 95000,
    f + ' < 95KB (' + fs.statSync(path.join(root, f)).size + 'B)');
imgInstance.onload();
ok(M.ready(), 'map ready after image load');

/* ---- Stage 2: money pill ---- */
const TM = sandbox.TownMoney;
ok(!!TM, 'money.js boots without errors');
ok(TM.balance() === 600 && moneyEls['money-amount'].textContent === '600',
  'starting balance shows 600');
ok(storage.get(TM.key) === '600',
  'starting balance persisted to localStorage (' + TM.key + ')');
ok(moneyEls.money.attrs['aria-label'] === 'Money: 600', 'pill aria-label reads the balance');
ok(moneyEls['money-coin'].src.startsWith('data:image/webp;base64,UklGR'),
  'coin icon handed to the pill as WebP data URI');
const coinWebp = Buffer.from(moneyEls['money-coin'].src.split(',')[1], 'base64');
ok(coinWebp.slice(0, 4).toString() === 'RIFF' &&
   coinWebp.slice(8, 12).toString() === 'WEBP' &&
   coinWebp.slice(12, 16).toString() === 'VP8X' &&
   coinWebp.readUIntLE(24, 3) + 1 === 128 && coinWebp.readUIntLE(27, 3) + 1 === 128,
  'coin sprite decodes to a 128x128 WebP (' + coinWebp.length + 'B)');
ok(fs.statSync(path.join(root, 'js/sprite-data-coin.js')).size < 95000,
  'sprite-data-coin.js < 95KB (' +
  fs.statSync(path.join(root, 'js/sprite-data-coin.js')).size + 'B)');
ok(TM.format(600) === '600' && TM.format(1250) === '1,250' &&
   TM.format(1234567) === '1,234,567', 'amounts format with commas');
TM.set(1250);
ok(moneyEls['money-amount'].textContent === '1,250' && storage.get(TM.key) === '1250',
  'set(1250) updates the pill and persists');
ok(TM.add(-2000) === 0 && moneyEls['money-amount'].textContent === '0',
  'balance never goes below zero');

/* a fresh boot with the same storage keeps the saved balance;
   corrupt or negative storage falls back to the 600 start */
function bootMoney(store) {
  const els = {};
  for (const id of ['money', 'money-amount', 'money-coin'])
    els[id] = { textContent: '', src: '', attrs: {},
      setAttribute(k, v) { this.attrs[k] = v; } };
  const sb = { console, document: { getElementById: id => els[id] },
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null),
                    setItem: (k, v) => store.set(k, String(v)) } };
  sb.window = sb; vm.createContext(sb);
  for (const f of ['js/sprite-data-coin.js', 'js/money.js'])
    vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sb, { filename: f });
  return { sb, els };
}
storage.set(TM.key, '4321');
let reboot = bootMoney(storage);
ok(reboot.sb.TownMoney.balance() === 4321 &&
   reboot.els['money-amount'].textContent === '4,321',
  'saved balance survives a reload (4,321, not reset to 600)');
for (const bad of ['banana', '-50', '']) {
  const store = new Map([[TM.key, bad]]);
  ok(bootMoney(store).sb.TownMoney.balance() === 600,
    'corrupt stored balance ' + JSON.stringify(bad) + ' falls back to 600');
}

function lastDraw() { return draws[draws.length - 1]; }
function srcInBounds(d) {
  return d[1] >= -0.01 && d[2] >= -0.01 &&
    d[1] + d[3] <= 2600.01 && d[2] + d[4] <= 1300.01 && d[3] > 0 && d[4] > 0;
}
const COVER = 844 / 1300, FIT = 390 / 2600;   /* 390x844 portrait */
let d = lastDraw();
ok(near(M.coverZoom(), COVER) && near(M.fitZoom(), FIT) &&
   near(M.minZoom(), FIT) && near(M.maxZoom(), COVER * 5),
  'zoom range: fit ' + FIT.toFixed(3) + ' (whole map) to max ' +
  (COVER * 5).toFixed(2) + ' (5x cover ' + COVER.toFixed(3) + ')');
ok(near(cam.z, COVER), 'starts at cover, filling the screen (z=' + cam.z.toFixed(3) + ')');
ok(near(d[5], 0, 0.01) && near(d[6], 0, 0.01) &&
   near(d[7], 390, 0.01) && near(d[8], 844, 0.01),
  'map fills the whole 390x844 screen at cover');
ok(srcInBounds(d) && near(d[4], 1300, 0.5),
  'full map height visible, slice inside the painting');
ok(ctx.imageSmoothingQuality === 'high', 'high-quality smoothing for close zoom');

const fire = (type, ev) => (handlers[type] || []).forEach(fn =>
  fn(Object.assign({ preventDefault() {} }, ev)));
function pump(ms) {
  for (let t = 0; t <= ms; t += 16) {
    fakeNow += 16;
    const q = rafQueue; rafQueue = [];
    q.forEach(fn => fn(fakeNow));
  }
}
function setCam(x, y, z) { cam.x = x; cam.y = y; cam.z = z; M.clampCam(); M.draw(); }

/* ---- drag pan at cover, hard-bounded at the map edge ---- */
const startX = cam.x;
fire('pointerdown', { pointerId: 1, clientX: 300, clientY: 400, timeStamp: 0 });
fire('pointermove', { pointerId: 1, clientX: 200, clientY: 400, timeStamp: 50 });
ok(near(cam.x, startX + 100 / cam.z, 1),
  'dragging left pans the map 1:1 with the finger (cam.x=' + Math.round(cam.x) + ')');
for (let i = 1; i <= 20; i++)
  fire('pointermove', { pointerId: 1, clientX: 200 - i * 100, clientY: 400, timeStamp: 50 + i * 50 });
fire('pointerup', { pointerId: 1, clientX: -1800, clientY: 400, timeStamp: 1100 });
pump(3000);
const hw = 390 / (2 * cam.z);
ok(near(cam.x, 2600 - hw, 0.5), 'pan stops exactly at the right edge, map not lost');
d = lastDraw();
ok(srcInBounds(d) && near(d[1] + d[3], 2600, 0.5), 'right edge of painting flush with screen');

/* ---- pinch in, then pinch right out to the whole map ---- */
setCam(1300, 650, COVER);
fire('pointerdown', { pointerId: 1, clientX: 145, clientY: 422, timeStamp: 5000 });
fire('pointerdown', { pointerId: 2, clientX: 245, clientY: 422, timeStamp: 5010 });
fire('pointermove', { pointerId: 2, clientX: 345, clientY: 422, timeStamp: 5050 });
ok(cam.z > COVER * 1.8, 'pinch spreads zoom in (z=' + cam.z.toFixed(3) + ')');
ok(srcInBounds(lastDraw()), 'pinched view still inside the painting');
fills = []; gradientStops = []; strokes = [];
fire('pointermove', { pointerId: 2, clientX: 150, clientY: 422, timeStamp: 5100 });
fire('pointermove', { pointerId: 2, clientX: 146, clientY: 422, timeStamp: 5120 });
ok(near(cam.z, FIT) && near(cam.x, 1300) && near(cam.y, 650),
  'pinch closed clamps at fit, whole map centred');
d = lastDraw();
ok(near(d[1], 0, 0.5) && near(d[2], 0, 0.5) && near(d[3], 2600, 0.5) &&
   near(d[4], 1300, 0.5), 'whole painting drawn at fit');
ok(near(d[5], 0, 0.5) && near(d[6], (844 - 195) / 2, 0.5) &&
   near(d[7], 390, 0.5) && near(d[8], 195, 0.5),
  'whole map letterboxed: 390x195 centred on the 390x844 screen');
ok(fills.some(f => f[0] === 0 && f[1] === 0 && f[2] === 390 && f[3] === 844) &&
   gradientStops.length >= 4 && gradientStops[0][1] === '#b9e6fb' &&
   gradientStops[gradientStops.length - 1][1] === '#0a639f',
  'sea/sky gradient painted behind the letterbox (sky top, sea bottom)');
fire('pointerup', { pointerId: 2, clientX: 146, clientY: 422, timeStamp: 5150 });
fire('pointerup', { pointerId: 1, clientX: 145, clientY: 422, timeStamp: 5160 });

/* at fit the map cannot be dragged away from centre */
fire('pointerdown', { pointerId: 1, clientX: 300, clientY: 422, timeStamp: 5300 });
fire('pointermove', { pointerId: 1, clientX: 60, clientY: 200, timeStamp: 5350 });
fire('pointerup', { pointerId: 1, clientX: 60, clientY: 200, timeStamp: 5400 });
pump(2000);
ok(near(cam.z, FIT) && near(cam.x, 1300) && near(cam.y, 650),
  'dragging at fit leaves the whole map centred');

/* between fit and cover: filled axis pans, letterboxed axis centred */
setCam(1300, 9999, 0.3);
d = lastDraw();
ok(near(cam.y, 650) && near(d[5], 0, 0.5) && near(d[7], 390, 0.5) &&
   near(d[6], (844 - 390) / 2, 0.5) && near(d[8], 390, 0.5),
  'mid zoom: visible slice fills width, letterboxed top/bottom, y centred');
setCam(9999, 650, 0.3);
ok(near(cam.x, 2600 - 390 / (2 * 0.3), 0.5) && near(cam.y, 650),
  'mid zoom: x pan bounded at the painting edge, y stays centred');

/* two fingers sliding together pan the map with them (at cover) */
setCam(1300, 650, COVER);
fire('pointerdown', { pointerId: 1, clientX: 145, clientY: 422, timeStamp: 6000 });
fire('pointerdown', { pointerId: 2, clientX: 245, clientY: 422, timeStamp: 6010 });
fire('pointermove', { pointerId: 1, clientX: 205, clientY: 422, timeStamp: 6050 });
fire('pointermove', { pointerId: 2, clientX: 305, clientY: 422, timeStamp: 6060 });
ok(near(cam.x, 1300 - 60 / COVER, 2) && near(cam.z, COVER),
  'two-finger slide pans without zooming');
fire('pointerup', { pointerId: 2, clientX: 305, clientY: 422, timeStamp: 6100 });
fire('pointerup', { pointerId: 1, clientX: 205, clientY: 422, timeStamp: 6110 });

/* ---- wheel zoom about the cursor, out to fit and in to 5x cover ---- */
setCam(1300, 650, COVER);
fire('wheel', { clientX: 195, clientY: 422, deltaY: -240, deltaMode: 0 });
ok(cam.z > COVER && near(cam.x, 1300, 0.5) && near(cam.y, 650, 0.5),
  'wheel zooms about the cursor');
for (let i = 0; i < 40; i++)
  fire('wheel', { clientX: 195, clientY: 422, deltaY: -240, deltaMode: 0 });
d = lastDraw();
ok(near(cam.z, COVER * 5) && near(d[5], 0, 0.01) && near(d[6], 0, 0.01) &&
   near(d[7], 390, 0.01) && near(d[8], 844, 0.01) &&
   srcInBounds(d) && near(d[3], 120, 1),
  'wheel zoom clamps at 5x cover, ~120px-wide slice fills the screen');
for (let i = 0; i < 60; i++)
  fire('wheel', { clientX: 195, clientY: 422, deltaY: 240, deltaMode: 0 });
ok(near(cam.z, FIT) && near(cam.x, 1300) && near(cam.y, 650),
  'wheel out clamps at fit, whole map centred');

/* ---- momentum glides, then settles in bounds ---- */
setCam(1300, 650, COVER);
fire('pointerdown', { pointerId: 1, clientX: 300, clientY: 400, timeStamp: 9000 });
for (let i = 1; i <= 5; i++)
  fire('pointermove', { pointerId: 1, clientX: 300 - i * 24, clientY: 400, timeStamp: 9000 + i * 16 });
const atRelease = cam.x;
fire('pointerup', { pointerId: 1, clientX: 180, clientY: 400, timeStamp: 9100 });
pump(4000);
ok(cam.x > atRelease + 20, 'flick keeps gliding after release (+' +
  Math.round(cam.x - atRelease) + ' units)');
ok(rafQueue.length === 0 && srcInBounds(lastDraw()), 'glide settles, still in bounds');

/* ---- double-tap: in closer, again out to the whole map ---- */
setCam(1300, 650, COVER);
const tap = (t, x, y) => {
  fire('pointerdown', { pointerId: 1, clientX: x || 195, clientY: y || 422, timeStamp: t });
  fire('pointerup', { pointerId: 1, clientX: x || 195, clientY: y || 422, timeStamp: t + 60 });
};
fakeNow = 20000; tap(20000); tap(20200); pump(600);
ok(near(cam.z, COVER * 2.2, 0.01),
  'double-tap from cover zooms in closer (z=' + cam.z.toFixed(3) + ')');
tap(22000); tap(22200); pump(600);
d = lastDraw();
ok(near(cam.z, FIT, 0.001) && near(cam.x, 1300) && near(cam.y, 650) &&
   near(d[7], 390, 0.5) && near(d[8], 195, 0.5),
  'double-tap again zooms right out to the whole map');
tap(24000); tap(24200); pump(600);
ok(near(cam.z, COVER * 2.2, 0.01), 'double-tap from whole map zooms back in');
tap(26000); tap(26200); pump(600);
tap(28000, 195, 100); tap(28200, 195, 100); pump(600);
ok(near(cam.z, COVER * 2.2, 0.01) && cam.y < 650 && srcInBounds(lastDraw()),
  'double-tap on the sky letterbox zooms to the nearest map edge');

/* ---- rotation keeps the whole map fitted, both ways ---- */
setCam(1300, 650, FIT);
sandbox.innerWidth = 844; sandbox.innerHeight = 390;
(sandbox.winHandlers.resize || []).forEach(fn => fn());
d = lastDraw();
ok(near(cam.z, 390 / 1300) && near(cam.x, 1300) && near(cam.y, 650) &&
   near(d[5], (844 - 780) / 2, 0.5) && near(d[6], 0, 0.5) &&
   near(d[7], 780, 0.5) && near(d[8], 390, 0.5),
  'rotate to landscape at fit: whole map 780x390 centred, side letterbox');
sandbox.innerWidth = 390; sandbox.innerHeight = 844;
(sandbox.winHandlers.resize || []).forEach(fn => fn());
d = lastDraw();
ok(near(cam.z, FIT) && near(d[6], (844 - 195) / 2, 0.5) && near(d[8], 195, 0.5),
  'rotate back to portrait at fit: whole map fitted again, not cropped');

/* landscape at close zoom: still filling, still bounded */
sandbox.innerWidth = 844; sandbox.innerHeight = 390;
cam.x = 2600; cam.y = 1300; cam.z = 99;
(sandbox.winHandlers.resize || []).forEach(fn => fn());
d = lastDraw();
ok(near(cam.z, M.maxZoom()) && near(M.maxZoom(), M.coverZoom() * 5) &&
   near(d[7], 844, 0.01) && near(d[8], 390, 0.01) && srcInBounds(d),
  'landscape resize: zoom clamps at 5x landscape cover, map fills 844x390');

console.log(fails ? '\n' + fails + ' FAILURES' : '\nAll Stage 1+2 map/money checks passed.');
process.exit(fails ? 1 : 0);
