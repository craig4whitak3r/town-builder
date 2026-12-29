#!/usr/bin/env python3
"""Extend Craig's 960x480 painting into a 4200x2200 world (painting at
800,450, 2600x1300) with matching procedural surround, at 0.8 px/unit.
Usage: python3 tools/extend-map.py <painting.jpg> <out.png>
Then encode WebP q80 and split base64 into js/ground-data-1..5.js.
Not loaded by the game; kept so the surround can be regenerated."""
import math, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

random.seed(20261229); np.random.seed(20261229)
S = 0.8
W, H = 4200, 2200
OX, OY, PW, PH = 800, 450, 2600, 1300
IW, IH = int(W*S), int(H*S)
SRC = sys.argv[1] if len(sys.argv) > 1 else "painting.jpg"
def X(v): return v*S
def pts(p): return [(x*S, y*S) for x, y in p]

def spline(p, per=26):
    """Catmull-Rom through points p."""
    p = [p[0]] + list(p) + [p[-1]]; out = []
    for i in range(1, len(p)-2):
        p0, p1, p2, p3 = p[i-1], p[i], p[i+1], p[i+2]
        for k in range(per):
            t = k/per; t2, t3 = t*t, t*t*t
            out.append(tuple(0.5*((2*p1[j]) + (-p0[j]+p2[j])*t +
                             (2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t2 +
                             (-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t3) for j in (0, 1)))
    out.append(p[-2]); return out

def ribbon(path, widths):
    """Polygon ribbon around path; widths = half-width fn(i, n)."""
    left, right = [], []
    n = len(path)
    for i, (x, y) in enumerate(path):
        x0, y0 = path[max(0, i-1)]; x1, y1 = path[min(n-1, i+1)]
        dx, dy = x1-x0, y1-y0; ln = math.hypot(dx, dy) or 1
        nx, ny = -dy/ln, dx/ln; w = widths(i, n)
        left.append((x+nx*w, y+ny*w)); right.append((x-nx*w, y-ny*w))
    return left + right[::-1]

def blob(cx, cy, rx, ry, wob=0.16, n=42, seed=0):
    rnd = random.Random(seed); ph = [rnd.uniform(0, 6.28) for _ in range(3)]
    out = []
    for i in range(n):
        a = i/n*math.tau
        r = 1 + wob*0.6*math.sin(3*a+ph[0]) + wob*0.4*math.sin(5*a+ph[1])
        out.append((cx+math.cos(a)*rx*r, cy+math.sin(a)*ry*r))
    return out

# ---------- base meadow: flat painting grass + fine streak texture ----------
yy, xx = np.mgrid[0:IH, 0:IW].astype(np.float32)
base = np.zeros((IH, IW, 3), np.float32); base[:] = [108, 182, 2]
mottle = np.random.rand(IH//30+2, IW//30+2).astype(np.float32)
mottle = np.asarray(Image.fromarray((mottle*255).astype(np.uint8)).resize((IW, IH), Image.BICUBIC), np.float32)/255
base += ((mottle-0.5)*5)[..., None] * np.array([0.6, 1.0, 0.1], np.float32)
streak = np.random.rand(IH//22+2, IW//3+2)   # wide thin = horizontal streaks like the painting.astype(np.float32)   # tall thin = vertical streaks
streak = np.asarray(Image.fromarray((streak*255).astype(np.uint8)).resize((IW, IH), Image.BICUBIC), np.float32)/255
base += ((streak-0.5)*7)[..., None] * np.array([0.5, 1.0, 0.1], np.float32)
base += (np.random.rand(IH, IW, 1).astype(np.float32)-0.5)*4
img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))

def soft_ellipse(cx, cy, rx, ry, colour, alpha, blur=14):
    """Local-layer soft ellipse (fast)."""
    x0, y0 = int(X(cx-rx))-blur*2, int(X(cy-ry))-blur*2
    x1, y1 = int(X(cx+rx))+blur*2, int(X(cy+ry))+blur*2
    layer = Image.new('RGBA', (max(2, x1-x0), max(2, y1-y0)), (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse([blur*2, blur*2, layer.width-blur*2, layer.height-blur*2],
                                  fill=colour+(alpha,))
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    img.paste(Image.alpha_composite(img.crop((x0, y0, x1, y1)).convert('RGBA'), layer).convert('RGB'), (x0, y0))

for _ in range(46):   # very gentle meadow light patches, surround only
    cx, cy = random.uniform(0, W), random.uniform(0, H)
    if OX-80 < cx < OX+PW+80 and OY-80 < cy < OY+PH+80: continue
    soft_ellipse(cx, cy, random.uniform(160, 420), random.uniform(70, 170),
                 random.choice([(128, 198, 30), (96, 168, 4)]), random.randint(8, 20), blur=26)
d = ImageDraw.Draw(img, 'RGBA')

# ---------- snowfield SW, patchy fade ----------
snow_poly = spline([(-80, 1560), (240, 1480), (540, 1465), (810, 1410)], 18) + \
            [(810, 1750), (1330, 1750)] + spline([(1330, 1750), (1420, 1940), (1500, 2260)], 18) + \
            [(-80, 2260)]
snow_mask = Image.new('L', (IW, IH), 0)
ImageDraw.Draw(snow_mask).polygon(pts(snow_poly), fill=255)
snow_mask = snow_mask.filter(ImageFilter.GaussianBlur(7))
snow = Image.new('RGB', (IW, IH), (231, 242, 251))
sd = ImageDraw.Draw(snow, 'RGBA')
for _ in range(46):
    cx, cy = random.uniform(0, 1400), random.uniform(1450, H)
    sd.ellipse([X(cx-150), X(cy-36), X(cx+150), X(cy+36)], fill=(202, 226, 247, 80))
img.paste(snow.filter(ImageFilter.GaussianBlur(4)), (0, 0), snow_mask)
# melt patches: grass showing through near the edge (sharper, small)
for _ in range(20):
    if random.random() < 0.55: cx, cy = random.uniform(-20, 800), random.uniform(1400, 1600)
    else: cx, cy = random.uniform(1300, 1520), random.uniform(1880, 2140)
    soft_ellipse(cx, cy, random.uniform(28, 72), random.uniform(12, 30), (185, 224, 168),
                 random.randint(45, 90), blur=6)
d = ImageDraw.Draw(img, 'RGBA')

# ---------- coast ----------
shore_ctrl = [(1830, 2280), (1895, 2030), (1975, 1880), (2065, 1752), (2260, 1662),
              (2520, 1568), (2790, 1478), (3040, 1388), (3260, 1308), (3402, 1278),
              (3660, 1198), (3930, 1088), (4280, 960)]
shore = spline(shore_ctrl, 30)
# sand: ribbon landward of the waterline (offset along normals in ribbon())
sand = ribbon(shore, lambda i, n: 62 + 20*math.sin(i/n*22))
d.polygon(pts(sand), fill=(251, 212, 86, 255))
for _ in range(200):   # sand shading speckle
    i = random.randrange(len(shore)); cx, cy = shore[i]
    cx += random.uniform(-70, 10); cy += random.uniform(-58, 6)
    r = random.uniform(3, 8)
    d.ellipse([X(cx-r), X(cy-r*0.55), X(cx+r), X(cy+r*0.55)], fill=(240, 194, 72, 110))
# sea
sea_mask = Image.new('L', (IW, IH), 0)
ImageDraw.Draw(sea_mask).polygon(pts(shore + [(4280, 2280), (1830, 2280)]), fill=255)
sea_arr = np.zeros((IH, IW, 3), np.float32)
shore_px = np.interp(np.arange(IW)/S, [p[0] for p in shore], [p[1] for p in shore])
depth = np.clip((yy/S - shore_px[None, :])/620, 0, 1)[..., None]
sea_arr[:] = np.array([8, 132, 194], np.float32)*(1-depth) + np.array([0, 88, 160], np.float32)*depth
sea_streak = np.random.rand(IH//20+2, IW//3+2).astype(np.float32)
sea_streak = np.asarray(Image.fromarray((sea_streak*255).astype(np.uint8)).resize((IW, IH), Image.BICUBIC), np.float32)/255
sea_arr += ((sea_streak-0.5)*13)[..., None] * np.array([0.15, 0.75, 1.0], np.float32)
sea_arr += (np.random.rand(IH, IW, 1).astype(np.float32)-0.5)*5
img.paste(Image.fromarray(np.clip(sea_arr, 0, 255).astype(np.uint8)), (0, 0), sea_mask)
d = ImageDraw.Draw(img, 'RGBA')
d.line(pts(shore), fill=(178, 228, 250, 170), width=int(20*S), joint='curve')
d.line(pts(shore), fill=(255, 255, 255, 225), width=int(7*S), joint='curve')
def shore_y(x):
    for i in range(len(shore)-1):
        (x0, y0), (x1, y1) = shore[i], shore[i+1]
        if x0 <= x <= x1: return y0 + (y1-y0)*(x-x0)/max(1, x1-x0)
    return shore[-1][1]
for _ in range(430):
    cx, cy = random.uniform(1780, W), random.uniform(920, H)
    if cy < shore_y(cx)+30: continue
    ln = random.uniform(15, 40)
    d.arc([X(cx-ln), X(cy-ln*0.3), X(cx+ln), X(cy+ln*0.3)], 15, 165,
          fill=(172, 224, 250, random.randint(60, 130)), width=max(2, int(3.2*S)))

# ---------- river + lake (smooth ribbons) ----------
def river(ctrl, half, taper_end=False):
    path = spline(ctrl, 30)
    wfun = lambda i, n: half*(0.45+0.55*i/n) if taper_end else half
    d.polygon(pts(ribbon(path, lambda i, n: wfun(i, n)+11)), fill=(238, 203, 108, 255))
    d.polygon(pts(ribbon(path, wfun)), fill=(5, 122, 190, 255))
    d.polygon(pts(ribbon(path, lambda i, n: wfun(i, n)*0.6)), fill=(24, 148, 214, 255))
    d.line(pts(path), fill=(120, 208, 248, 42), width=max(2, int(half*0.5*S)), joint='curve')
    for _ in range(14):   # foam flecks
        i = random.randrange(len(path)); cx, cy = path[i]
        cx += random.uniform(-half, half)*0.6; cy += random.uniform(-half, half)*0.6
        ln = random.uniform(9, 22)
        d.arc([X(cx-ln), X(cy-ln*0.3), X(cx+ln), X(cy+ln*0.3)], 15, 165,
              fill=(205, 240, 255, random.randint(90, 170)), width=3)
river([(1395, 640), (1372, 345), (1265, 225), (1075, 152), (895, 118), (735, 72), (665, -50)], 52)
river([(930, 640), (918, 430), (888, 300), (845, 190), (812, 90), (800, -10)], 27)
river([(980, 845), (640, 878), (465, 952), (355, 1062), (315, 1175)], 52)
lx, ly, lrx, lry = 290, 1310, 258, 178
d.polygon(pts(blob(lx, ly, lrx+11, lry+8, 0.13, seed=7)), fill=(251, 212, 86, 255))
d.polygon(pts(blob(lx, ly, lrx, lry, 0.13, seed=7)), fill=(6, 126, 194, 255))
d.polygon(pts(blob(lx, ly, lrx*0.8, lry*0.78, 0.13, seed=7)), fill=(24, 148, 214, 255))
lake_edge = blob(lx, ly, lrx, lry, 0.13, seed=7)
d.line(pts(lake_edge + [lake_edge[0]]), fill=(255, 255, 255, 190), width=int(6*S), joint='curve')
for _ in range(46):
    cx, cy = lx+random.uniform(-lrx, lrx)*0.82, ly+random.uniform(-lry, lry)*0.76
    ln = random.uniform(11, 30)
    d.arc([X(cx-ln), X(cy-ln*0.3), X(cx+ln), X(cy+ln*0.3)], 15, 165,
          fill=(175, 226, 252, random.randint(70, 140)), width=3)

# ---------- rocks ----------
def rock(cx, cy, s, snowcap=False):
    d.ellipse([X(cx-s*1.05), X(cy+s*0.34), X(cx+s*1.05), X(cy+s*0.62)], fill=(60, 110, 40, 64))
    by = cy + s*0.5
    poly = [(cx-s, by), (cx-s*0.72, cy-s*0.28), (cx-s*0.25, cy-s*0.72),
            (cx+s*0.38, cy-s*0.62), (cx+s*0.85, cy-s*0.12), (cx+s, by)]
    d.polygon(pts(poly), fill=(216, 190, 148, 255))
    d.polygon(pts([(cx-s*0.25, cy-s*0.72), (cx+s*0.38, cy-s*0.62), (cx+s*0.2, cy+s*0.05),
                   (cx-s*0.35, cy+s*0.1)]), fill=(233, 211, 171, 255))
    d.polygon(pts([(cx+s*0.38, cy-s*0.62), (cx+s*0.85, cy-s*0.12), (cx+s, by),
                   (cx+s*0.2, cy+s*0.05)]), fill=(187, 159, 117, 255))
    d.line(pts(poly+[poly[0]]), fill=(150, 122, 84, 150), width=max(2, int(3*S)))
    if snowcap:
        d.polygon(pts([(cx-s*0.72, cy-s*0.3), (cx-s*0.25, cy-s*0.74), (cx+s*0.38, cy-s*0.64),
                       (cx+s*0.55, cy-s*0.38), (cx+s*0.15, cy-s*0.3), (cx-s*0.2, cy-s*0.42),
                       (cx-s*0.5, cy-s*0.28)]), fill=(240, 248, 255, 255))
def rock_cluster(cx, cy, s, n=4, snowcap=False):
    for _ in range(n):
        rock(cx+random.uniform(-s, s)*1.15, cy+random.uniform(-s, s)*0.42,
             s*random.uniform(0.42, 0.8), snowcap)
rock_cluster(720, 95, 88, 6); rock_cluster(1150, 140, 62, 4)
rock_cluster(2150, 105, 72, 5); rock_cluster(3420, 300, 88, 6)
rock_cluster(4020, 600, 68, 4); rock_cluster(3620, 1105, 48, 3)
rock_cluster(430, 735, 58, 4)
rock_cluster(160, 2060, 100, 6, True); rock_cluster(640, 1990, 88, 5, True)
rock_cluster(1080, 2090, 74, 4, True); rock_cluster(95, 1640, 72, 4, True)

# ---------- trees in copses, varied, clear of a wobbly buffer round the painting ----------
def oak(cx, cy, s, hue):
    d.ellipse([X(cx-s*0.95), X(cy+s*0.55), X(cx+s*0.95), X(cy+s*0.95)], fill=(52, 105, 36, 80))
    d.polygon(pts([(cx-s*0.11, cy+s*0.72), (cx+s*0.11, cy+s*0.72), (cx+s*0.06, cy+s*0.05),
                   (cx-s*0.06, cy+s*0.05)]), fill=(138, 90, 51, 255))
    dark = (40+hue, 132+hue, 50); mid = (62+hue, 164+hue, 58); lite = (112+hue, 202, 84)
    blobs = [(0, -0.42, 0.78), (-0.52, -0.12, 0.55), (0.52, -0.12, 0.55),
             (-0.3, -0.68, 0.52), (0.32, -0.66, 0.5), (0, -0.08, 0.6)]
    for (bx, by, br) in blobs:
        d.ellipse([X(cx+(bx-br)*s), X(cy+(by-br)*s), X(cx+(bx+br)*s), X(cy+(by+br)*s)], fill=dark+(255,))
    for (bx, by, br) in blobs:
        d.ellipse([X(cx+(bx-br*0.72)*s), X(cy+(by-br*0.95)*s), X(cx+(bx+br*0.55)*s),
                   X(cy+(by+br*0.35)*s)], fill=mid+(255,))
    for _ in range(6):
        hx, hy = cx+random.uniform(-0.6, 0.6)*s, cy+random.uniform(-0.95, -0.25)*s
        r = s*random.uniform(0.07, 0.12)
        d.ellipse([X(hx-r), X(hy-r), X(hx+r), X(hy+r)], fill=lite+(190,))
def pine(cx, cy, s, snow=False):
    d.ellipse([X(cx-s*0.8), X(cy+s*0.62), X(cx+s*0.8), X(cy+s*0.95)], fill=(52, 105, 36, 80))
    d.polygon(pts([(cx-s*0.09, cy+s*0.8), (cx+s*0.09, cy+s*0.8), (cx+s*0.05, cy+s*0.3),
                   (cx-s*0.05, cy+s*0.3)]), fill=(122, 78, 44, 255))
    for i in range(3):
        wdt = s*(0.82-i*0.2); topy = cy - s*(0.25+i*0.42); boty = cy + s*(0.45-i*0.38)
        d.polygon(pts([(cx-wdt, boty), (cx+wdt, boty), (cx, topy)]),
                  fill=(34, 128, 78, 255) if i % 2 else (42, 146, 86, 255))
        d.polygon(pts([(cx, topy), (cx+wdt*0.45, boty), (cx, boty)]), fill=(28, 110, 66, 110))
    if snow:
        d.polygon(pts([(cx-s*0.3, cy-s*0.78), (cx+s*0.3, cy-s*0.78), (cx, cy-s*1.12)]),
                  fill=(240, 248, 255, 255))
        for i in range(2):
            wdt = s*(0.6-i*0.18); yy2 = cy + s*(0.12-i*0.4)
            d.polygon(pts([(cx-wdt, yy2), (cx+wdt, yy2), (cx, yy2-s*0.3)]), fill=(235, 246, 255, 165))

def dist_to_painting(x, y):
    dx = max(OX-x, 0, x-(OX+PW)); dy = max(OY-y, 0, y-(OY+PH))
    return math.hypot(dx, dy)
trees = []
def tree_ok(x, y):
    # wobbly buffer so the clearing edge isn't a rectangle
    buf = 95 + 85*math.sin(x*0.004+1.7) * math.cos(y*0.005)
    if dist_to_painting(x, y) < buf: return False
    if x > 1750 and y > shore_y(x)-170: return False
    if math.hypot((x-lx)/1.25, y-ly) < 345: return False
    if any(math.hypot(x-a, y-b) < 92 for a, b in trees): return False
    return True
def copse(cx, cy, spread, n, snow=False):
    placed = tries = 0
    while placed < n and tries < n*40:
        tries += 1
        x = cx + random.gauss(0, spread); y = cy + random.gauss(0, spread*0.55)
        if not (30 < x < W-30 and 40 < y < H-30) or not tree_ok(x, y): continue
        trees.append((x, y)); placed += 1
        s = random.uniform(40, 66)
        if snow or random.random() < 0.3: pine(x, y, s*1.18, snow=snow)
        else: oak(x, y, s, random.randint(-8, 14))
# north edge copses with meadow gaps
for cx in (1750, 2250, 2780, 3300, 3820): copse(cx, 165, 230, 7)
copse(3980, 520, 190, 8); copse(4050, 860, 150, 5)          # east woods
copse(300, 260, 220, 8); copse(180, 640, 170, 6)            # NW / west
copse(2400, 1980, 260, 4); copse(3050, 2050, 200, 3)        # south meadow
copse(3720, 980, 150, 3)                                    # above east beach
for cx in (260, 720, 1150): copse(cx, 1900, 230, 6, snow=True)  # snowy SW
copse(150, 1620, 140, 3, snow=True)

rock_cluster(745, 1520, 62, 4, True); rock_cluster(700, 1700, 70, 4, True)
pine(655, 1585, 62, snow=True); pine(770, 1830, 58, snow=True)
# ---------- meadow detail (painting-scale: small) ----------
def detail(x, y, over_painting=False):
    if not over_painting and dist_to_painting(x, y) < 4: return
    if x > 1700 and y > shore_y(x)-95: return
    if math.hypot((x-lx)/1.25, y-ly) < 305: return
    if x < 1450 and y > 1500: return
    r = random.random()
    if r < 0.3:
        soft_ellipse(x, y, random.uniform(34, 66), random.uniform(13, 25),
                     (206, 206, 72), random.randint(45, 80), blur=6)
    elif r < 0.58:
        dd = ImageDraw.Draw(img, 'RGBA')
        for _ in range(random.randint(4, 7)):
            fx, fy = x+random.uniform(-34, 34), y+random.uniform(-13, 13)
            col = random.choice([(255, 255, 255), (255, 242, 170), (255, 210, 230)])
            for k in range(5):
                a = k/5*math.tau
                dd.ellipse([X(fx+math.cos(a)*3-2.6), X(fy+math.sin(a)*2.4-2.6),
                            X(fx+math.cos(a)*3+2.6), X(fy+math.sin(a)*2.4+2.6)], fill=col+(230,))
            dd.ellipse([X(fx-2), X(fy-2), X(fx+2), X(fy+2)], fill=(255, 200, 40, 255))
    else:
        dd = ImageDraw.Draw(img, 'RGBA')
        for a in (-0.5, -0.18, 0.15, 0.48):
            dd.line([X(x), X(y), X(x+math.sin(a)*14), X(y-16)], fill=(76, 162, 30, 180),
                    width=max(2, int(3.2*S)))
for _ in range(150):
    detail(random.uniform(20, W-20), random.uniform(20, H-20))

# ---------- paste Craig's painting ----------
paint = Image.open(SRC).convert('RGB').resize((int(PW*S), int(PH*S)), Image.LANCZOS)
paint = paint.filter(ImageFilter.UnsharpMask(radius=2.0, percent=80, threshold=2))
# feather the painting's edges (its border rows are darkened) into the
# surround over ~55 world units, so no rectangle seam shows
pw_px, ph_px = paint.size
feather = 64
fx = np.minimum(np.arange(pw_px), np.arange(pw_px)[::-1])
fy = np.minimum(np.arange(ph_px), np.arange(ph_px)[::-1])
dist = np.minimum(fx[None, :], fy[:, None]).astype(np.float32)
alpha = np.clip(dist/feather, 0, 1); alpha = alpha*alpha*(3-2*alpha)
img.paste(paint, (int(OX*S), int(OY*S)),
          Image.fromarray((alpha*255).astype(np.uint8)))

d = ImageDraw.Draw(img, 'RGBA')
px = img.load()
for _ in range(240):   # wave flecks across the whole sea, painting included
    cx, cy = random.uniform(1900, W), random.uniform(1000, H)
    r, g, b = px[min(IW-1, int(cx*S)), min(IH-1, int(cy*S))]
    if not (b > r+60 and b > 110): continue
    ln = random.uniform(15, 40)
    d.arc([X(cx-ln), X(cy-ln*0.3), X(cx+ln), X(cy+ln*0.3)], 15, 165,
          fill=(172, 224, 250, random.randint(55, 120)), width=max(2, int(3.2*S)))
rock_cluster(980, 1845, 66, 4, True); rock_cluster(1210, 1880, 58, 3, True)
rock_cluster(745, 1560, 54, 3, True)
# no seam band (colours match); just a few tiny tufts near the edge
for _ in range(46):
    side = random.randrange(4)
    if side == 0: x, y = random.uniform(OX+200, OX+PW-100), OY + random.uniform(-30, 30)
    elif side == 1: x, y = random.uniform(OX+100, OX+PW-700), OY+PH + random.uniform(-30, 30)
    elif side == 2: x, y = OX + random.uniform(-30, 30), random.uniform(OY+620, OY+PH-420)
    else: x, y = OX+PW + random.uniform(-30, 30), random.uniform(OY+80, OY+PH-620)
    dd = ImageDraw.Draw(img, 'RGBA')
    for a in (-0.5, -0.18, 0.15, 0.48):
        dd.line([X(x), X(y), X(x+math.sin(a)*13), X(y-15)], fill=(76, 162, 30, 150),
                width=max(2, int(3*S)))
img.save(sys.argv[2] if len(sys.argv) > 2 else 'extended.png')
print('extended', img.size, 'trees', len(trees))
