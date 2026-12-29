'use strict';
/* Stage 1: the map only.
   Craig's cleaner painted map (js/ground-data-1.js + js/ground-data-2.js) filling
   the screen, with drag pan and pinch/scroll zoom. Nothing else is loaded:
   no HUD, no menu, no buildings. The rest of the game (js/data.js,
   js/assets.js, js/art.js, js/game.js, js/sprite-data-market.js,
   css/style.css) stays in the repo dormant, to be re-added stage by stage.

   World units match the dormant game data (2600x1300, the painting's 2:1
   aspect) so later stages line up with this camera unchanged. */
(function () {
  var WORLD = { w: 2600, h: 1300 };
  var canvas = document.getElementById('map');
  var ctx = canvas.getContext('2d');

  var VW = 0, VH = 0, DPR = 1;
  /* Camera: centre of the view in world units + zoom (screen px per unit).
     Opens on the home meadow — river top-left, snow bottom-left, open
     grass in the middle — rather than the painting's empty centre. */
  var cam = { x: 800, y: WORLD.h / 2, z: 1 };
  var img = null;              /* the painting, once decoded */
  var vel = { x: 0, y: 0 };    /* pan momentum, world units per ms */
  var anim = null;             /* double-tap zoom animation */
  var rafId = 0, lastT = 0;

  /* Zoomed right out, the map still exactly fills the screen (cover), so
     there is never empty space around it and it can't be lost. */
  function minZoom() { return Math.max(VW / WORLD.w, VH / WORLD.h); }
  function maxZoom() { return Math.max(minZoom() * 3.5, 1.6); }

  function clampCam() {
    cam.z = Math.max(minZoom(), Math.min(maxZoom(), cam.z));
    var hw = VW / (2 * cam.z), hh = VH / (2 * cam.z);
    cam.x = hw >= WORLD.w / 2 ? WORLD.w / 2
      : Math.max(hw, Math.min(WORLD.w - hw, cam.x));
    cam.y = hh >= WORLD.h / 2 ? WORLD.h / 2
      : Math.max(hh, Math.min(WORLD.h - hh, cam.y));
  }

  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (!img) {
      /* While the painting decodes: plain grass-to-sea wash, no text. */
      var g = ctx.createLinearGradient(0, 0, 0, VH);
      g.addColorStop(0, '#7cc94a'); g.addColorStop(0.72, '#6fbf3f');
      g.addColorStop(1, '#1a7fc4');
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
      return;
    }
    /* Draw only the visible slice of the painting. */
    var hw = VW / (2 * cam.z), hh = VH / (2 * cam.z);
    var sx = (cam.x - hw) / WORLD.w * img.naturalWidth;
    var sy = (cam.y - hh) / WORLD.h * img.naturalHeight;
    var sw = VW / cam.z / WORLD.w * img.naturalWidth;
    var sh = VH / cam.z / WORLD.h * img.naturalHeight;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, VW, VH);
  }

  function frame(t) {
    rafId = 0;
    var dt = Math.min(50, t - lastT || 16); lastT = t;
    var busy = false;
    if (anim) {
      var k = Math.min(1, (t - anim.t0) / anim.ms);
      var e = 1 - Math.pow(1 - k, 3);           /* ease-out cubic */
      cam.x = anim.x0 + (anim.x1 - anim.x0) * e;
      cam.y = anim.y0 + (anim.y1 - anim.y0) * e;
      cam.z = anim.z0 * Math.pow(anim.z1 / anim.z0, e);
      if (k >= 1) anim = null; else busy = true;
    } else if (vel.x || vel.y) {
      cam.x += vel.x * dt; cam.y += vel.y * dt;
      var keep = Math.pow(0.9, dt / 16.7);      /* friction */
      vel.x *= keep; vel.y *= keep;
      if (Math.abs(vel.x) < 0.002 && Math.abs(vel.y) < 0.002) vel.x = vel.y = 0;
      else busy = true;
    }
    clampCam(); draw();
    if (busy) rafId = requestAnimationFrame(frame);
  }
  function kick() { if (!rafId) { lastT = 0; rafId = requestAnimationFrame(frame); } }

  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    VW = window.innerWidth; VH = window.innerHeight;
    canvas.width = Math.round(VW * DPR);
    canvas.height = Math.round(VH * DPR);
    clampCam(); draw();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', resize);

  /* Zoom keeping the world point under (px,py) pinned to that pixel. */
  function zoomAt(px, py, z) {
    z = Math.max(minZoom(), Math.min(maxZoom(), z));
    var wx = cam.x + (px - VW / 2) / cam.z;
    var wy = cam.y + (py - VH / 2) / cam.z;
    cam.z = z;
    cam.x = wx - (px - VW / 2) / z;
    cam.y = wy - (py - VH / 2) / z;
    clampCam(); draw();
  }

  /* ---- input: one finger/mouse drags, two fingers pinch ---- */
  var pointers = new Map();
  var drag = null;    /* {x,y,cx,cy,t,moved} last drag sample */
  var pinch = null;   /* {d,z,mx,my} */
  var lastTap = { t: 0, x: 0, y: 0 };

  canvas.addEventListener('pointerdown', function (ev) {
    canvas.setPointerCapture(ev.pointerId);
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    vel.x = vel.y = 0; anim = null;
    if (pointers.size === 2) {
      var p = Array.from(pointers.values());
      pinch = { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), z: cam.z,
                mx: (p[0].x + p[1].x) / 2, my: (p[0].y + p[1].y) / 2 };
      drag = null;
    } else if (pointers.size === 1) {
      drag = { x: ev.clientX, y: ev.clientY, t: ev.timeStamp, moved: 0 };
    }
  });

  canvas.addEventListener('pointermove', function (ev) {
    if (!pointers.has(ev.pointerId)) return;
    pointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pinch && pointers.size >= 2) {
      var p = Array.from(pointers.values());
      var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      var mx = (p[0].x + p[1].x) / 2, my = (p[0].y + p[1].y) / 2;
      cam.x -= (mx - pinch.mx) / cam.z;         /* two-finger pan */
      cam.y -= (my - pinch.my) / cam.z;
      pinch.mx = mx; pinch.my = my;
      if (d > 0 && pinch.d > 0) zoomAt(mx, my, pinch.z * d / pinch.d);
      else { clampCam(); draw(); }
      return;
    }
    if (!drag) return;
    var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    cam.x -= dx / cam.z; cam.y -= dy / cam.z;
    var dt = Math.max(1, ev.timeStamp - drag.t);
    /* Track release velocity (smoothed) for momentum. */
    vel.x = vel.x * 0.7 + (-dx / cam.z / dt) * 0.3;
    vel.y = vel.y * 0.7 + (-dy / cam.z / dt) * 0.3;
    var sp = Math.hypot(vel.x, vel.y);
    if (sp > 1.8) { vel.x *= 1.8 / sp; vel.y *= 1.8 / sp; }
    drag.x = ev.clientX; drag.y = ev.clientY; drag.t = ev.timeStamp;
    clampCam(); draw();
  });

  function endPointer(ev) {
    var wasDrag = drag && pointers.size === 1;
    pointers.delete(ev.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 1) {
      /* One finger left after a pinch: restart the drag from it, no jump. */
      var p = Array.from(pointers.values())[0];
      drag = { x: p.x, y: p.y, t: ev.timeStamp, moved: 99 };
      vel.x = vel.y = 0;
      return;
    }
    if (pointers.size > 0) return;
    if (wasDrag && drag.moved < 8) {
      /* A tap: check for a double-tap zoom toggle. */
      vel.x = vel.y = 0;
      var now = ev.timeStamp;
      if (now - lastTap.t < 320 &&
          Math.hypot(ev.clientX - lastTap.x, ev.clientY - lastTap.y) < 48) {
        lastTap.t = 0;
        var target = cam.z > minZoom() * 1.15 ? minZoom()
          : Math.min(maxZoom(), minZoom() * 2.2);
        var wx = cam.x + (ev.clientX - VW / 2) / cam.z;
        var wy = cam.y + (ev.clientY - VH / 2) / cam.z;
        anim = { t0: performance.now(), ms: 320,
                 x0: cam.x, y0: cam.y, z0: cam.z, z1: target,
                 x1: wx - (ev.clientX - VW / 2) / target,
                 y1: wy - (ev.clientY - VH / 2) / target };
        kick();
      } else {
        lastTap = { t: now, x: ev.clientX, y: ev.clientY };
      }
    } else if (wasDrag) {
      kick();   /* let momentum glide to a stop */
    }
    drag = null;
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  canvas.addEventListener('wheel', function (ev) {
    ev.preventDefault();
    vel.x = vel.y = 0; anim = null;
    var step = ev.deltaMode === 1 ? ev.deltaY * 33 : ev.deltaY;
    zoomAt(ev.clientX, ev.clientY, cam.z * Math.exp(-step * 0.0016));
  }, { passive: false });

  /* ---- load Craig's painting from the embedded data ---- */
  resize();   /* wash + bounds straight away, before the image decodes */
  cam.z = minZoom(); clampCam(); draw();
  var parts = window.GROUND_DATA_PARTS;
  if (parts && parts.length) {
    var image = new Image();
    image.onload = function () { img = image; draw(); };
    image.onerror = function () { /* wash stays; nothing else to show */ };
    image.src = 'data:image/webp;base64,' + parts.join('');
  }

  /* Small handle for tests and later stages. */
  window.TownMap = {
    world: WORLD, camera: cam,
    minZoom: minZoom, maxZoom: maxZoom, clampCam: clampCam,
    zoomAt: zoomAt, draw: draw,
    ready: function () { return !!img; }
  };
})();
