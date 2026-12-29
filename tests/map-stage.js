'use strict';
/* Stage 1+2 checks: index.html loads only the map + money pill, and
   js/map.js boots headlessly (stub DOM/canvas) with pan/pinch/wheel zoom
   that can never lose the map. The world is bigger now: Craig's painting
   centred in painted surround; zooming right out fits the whole map
   (letterboxed, centred), zooming in goes to ~5x the old cover zoom.
   Stage 2 adds Craig's coin + a persisted 600 starting balance.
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
   'js/ground-data-4.js', 'js/ground-data-5.js', 'js/map.js',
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
let fakeNow = 0, rafQueue = [], draws = [], fills = [], handlers = {};
const ctx = {
  setTransform() {}, fillRect: (...a) => fills.push(a),
  createLinearGradient: () => ({ addColorStop() {} }),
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
  constructor() { imgInstance = this; this.naturalWidth = 3360; this.naturalHeight = 1760; }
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
   (webp.readUInt16LE(26) & 0x3fff) === 3360 &&
   (webp.readUInt16LE(28) & 0x3fff) === 1760,
  'ground data decodes to a real 3360x1760 WebP (' + webp.length + 'B)');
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
    d[1] + d[3] <= 3360.01 && d[2] + d[4] <= 1760.01 && d[3] > 0 && d[4] > 0;
}
let d = lastDraw();
ok(M.world.w === 4200 && M.world.h === 2200 &&
   M.painting.x === 800 && M.painting.y === 450,
  'world is 4200x2200 with the painting centred at 800,450');
ok(near(M.minZoom(), 390 / 4200) && near(M.coverZoom(), 844 / 1300) &&
   near(M.maxZoom(), M.coverZoom() * 5),
  'zoom range: fit whole map ' + M.minZoom().toFixed(3) +
  ' .. cover ' + M.coverZoom().toFixed(3) + ' .. max ' + M.maxZoom().toFixed(2));
ok(near(cam.z, M.coverZoom()),
  'starts at the old cover framing of the painting (z=' + cam.z.toFixed(3) + ')');
ok(near(d[5],0,0.5) && near(d[6],0,0.5) && near(d[7],390,0.5) && near(d[8],844,0.5),
  'map fills the whole 390x844 screen at opening');
ok(srcInBounds(d), 'opening slice inside the extended painting');
ok(fills.length > 0 && fills[fills.length - 1][2] === 390,
  'sea-gradient backdrop painted behind the map');

const fire = (type, ev) => (handlers[type] || []).forEach(fn =>
  fn(Object.assign({ preventDefault() {} }, ev)));
function pump(ms) {
  for (let t = 0; t <= ms; t += 16) {
    fakeNow += 16;
    const q = rafQueue; rafQueue = [];
    q.forEach(fn => fn(fakeNow));
  }
}

/* ---- drag pan, hard-bounded at the map edge ---- */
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
ok(near(cam.x, 4200 - hw, 0.5), 'pan stops exactly at the right edge, map not lost');
d = lastDraw();
ok(srcInBounds(d) && near(d[1] + d[3], 3360, 0.5), 'right edge of world flush with screen');

/* ---- pinch zoom in, then back out past the limit ---- */
fire('pointerdown', { pointerId: 1, clientX: 145, clientY: 422, timeStamp: 5000 });
fire('pointerdown', { pointerId: 2, clientX: 245, clientY: 422, timeStamp: 5010 });
fire('pointermove', { pointerId: 2, clientX: 345, clientY: 422, timeStamp: 5050 });
ok(cam.z > M.minZoom() * 1.8, 'pinch spreads zoom in (z=' + cam.z.toFixed(3) + ')');
ok(srcInBounds(lastDraw()), 'pinched view still inside the painting');
fire('pointermove', { pointerId: 2, clientX: 150, clientY: 422, timeStamp: 5100 });
ok(near(cam.z, M.minZoom()), 'pinch closed clamps at fit-the-whole-map zoom');
ok(near(cam.x, 2100, 0.5) && near(cam.y, 1100, 0.5),
  'at fit zoom the map is centred and cannot be panned away');
d = lastDraw();
ok(near(d[5], 0, 0.5) && near(d[7], 390, 0.5) &&
   near(d[8], 2200 * M.minZoom(), 0.5) &&
   near(d[6], (844 - d[8]) / 2, 0.5) && near(d[3], 3360, 0.5),
  'whole extended map visible, letterboxed top/bottom (' +
  Math.round(d[7]) + 'x' + Math.round(d[8]) + ' centred)');
fire('pointerup', { pointerId: 2, clientX: 150, clientY: 422, timeStamp: 5150 });
fire('pointerup', { pointerId: 1, clientX: 145, clientY: 422, timeStamp: 5160 });

/* two fingers sliding together pan the map with them */
cam.x = 2100; cam.y = 1100; cam.z = M.coverZoom(); M.clampCam();
fire('pointerdown', { pointerId: 1, clientX: 145, clientY: 422, timeStamp: 6000 });
fire('pointerdown', { pointerId: 2, clientX: 245, clientY: 422, timeStamp: 6010 });
fire('pointermove', { pointerId: 1, clientX: 205, clientY: 422, timeStamp: 6050 });
fire('pointermove', { pointerId: 2, clientX: 305, clientY: 422, timeStamp: 6060 });
ok(near(cam.x, 2100 - 60 / M.coverZoom(), 2) && near(cam.z, M.coverZoom()),
  'two-finger slide pans without zooming');
fire('pointerup', { pointerId: 2, clientX: 305, clientY: 422, timeStamp: 6100 });
fire('pointerup', { pointerId: 1, clientX: 205, clientY: 422, timeStamp: 6110 });

/* ---- wheel zoom keeps the point under the cursor ---- */
const before = { x: cam.x + (195 - 195) / cam.z, y: cam.y };
fire('wheel', { clientX: 195, clientY: 422, deltaY: -240, deltaMode: 0 });
ok(cam.z > M.minZoom() && near(cam.x, before.x, 0.5) && near(cam.y, before.y, 0.5),
  'wheel zooms about the cursor');
for (let i = 0; i < 30; i++)
  fire('wheel', { clientX: 195, clientY: 422, deltaY: -240, deltaMode: 0 });
ok(near(cam.z, M.maxZoom()), 'wheel zoom clamps at max (z=' + cam.z.toFixed(2) + ')');
ok(srcInBounds(lastDraw()), 'max-zoom view inside the painting');

/* ---- momentum glides, then settles in bounds ---- */
cam.x = 2100; cam.y = 1100; cam.z = M.coverZoom(); M.clampCam(); M.draw();
fire('pointerdown', { pointerId: 1, clientX: 300, clientY: 400, timeStamp: 9000 });
for (let i = 1; i <= 5; i++)
  fire('pointermove', { pointerId: 1, clientX: 300 - i * 24, clientY: 400, timeStamp: 9000 + i * 16 });
const atRelease = cam.x;
fire('pointerup', { pointerId: 1, clientX: 180, clientY: 400, timeStamp: 9100 });
pump(4000);
ok(cam.x > atRelease + 20, 'flick keeps gliding after release (+' +
  Math.round(cam.x - atRelease) + ' units)');
ok(rafQueue.length === 0 && srcInBounds(lastDraw()), 'glide settles, still in bounds');

/* ---- double-tap toggles zoom ---- */
cam.x = 2100; cam.y = 1100; cam.z = M.coverZoom(); M.clampCam();
const tap = t => {
  fire('pointerdown', { pointerId: 1, clientX: 195, clientY: 422, timeStamp: t });
  fire('pointerup', { pointerId: 1, clientX: 195, clientY: 422, timeStamp: t + 60 });
};
fakeNow = 20000; tap(20000); tap(20200); pump(600);
ok(cam.z > M.coverZoom() * 2, 'double-tap zooms in (z=' + cam.z.toFixed(3) + ')');
tap(22000); tap(22200); pump(600);
ok(near(cam.z, M.minZoom(), 0.01) && near(cam.x, 2100, 1),
  'double-tap again zooms right out to the whole map, centred');

/* ---- rotate to landscape: still filling, still bounded ---- */
sandbox.innerWidth = 844; sandbox.innerHeight = 390;
cam.x = 4200; cam.y = 2200; cam.z = 99;
(sandbox.winHandlers.resize || []).forEach(fn => fn());
d = lastDraw();
ok(cam.z <= M.maxZoom() && near(d[7],844,0.5) && near(d[8],390,0.5) && srcInBounds(d),
  'landscape resize: map fills 844x390, view bounded');
/* rotating while zoomed right out keeps the whole map fitted */
cam.z = M.minZoom(); M.clampCam();
sandbox.innerWidth = 390; sandbox.innerHeight = 844;
(sandbox.winHandlers.resize || []).forEach(fn => fn());
d = lastDraw();
ok(near(cam.z, M.minZoom()) && near(d[7], 390, 0.5) && near(d[3], 3360, 0.5),
  'rotate back to portrait: whole map still fitted');

console.log(fails ? '\n' + fails + ' FAILURES' : '\nAll Stage 1+2 map/money checks passed.');
process.exit(fails ? 1 : 0);
