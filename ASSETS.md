# Artwork guide — swapping in your own sprites

Every building and item can be replaced with your own artwork, **one file at
a time, with no code changes**. Drop a transparent PNG at the exact path
below (same name, same folder) and the game picks it up on next load.
Anything you haven't drawn yet keeps using the built-in art, so you can
replace them in any order, a few at a time.

## Rules for every sprite

- **Transparent background** (PNG or WebP saved with a .png name).
- **Size** = the pixels listed below (that's 2× the on-screen size, so it
  stays crisp when zoomed in). Bigger is fine if you keep the same shape.
- **Buildings:** draw the building centred left-to-right, with its **base
  near the bottom** of the canvas (the bottom ~12% is ground/shadow room —
  the game paints a dirt clearing and soft shadow underneath for you).
- **Items:** centre the item in the square.
- Same bright cartoon style across all of them looks best in the world.

## Buildings — `assets/buildings/`

| File | Building | Canvas size |
|---|---|---|
| `cottage.png` | Cottage | 236×281 |
| `family.png` | Family House | 264×302 |
| `villa.png` | Villa | 300×329 |
| `field.png` | Field | 208×211 |
| `coop.png` | Chicken Coop | 256×270 |
| `cowshed.png` | Cow Shed | 284×292 |
| `sheeppen.png` | Sheep Pen | 284×281 |
| `bakery.png` | Bakery | 268×313 |
| `dairy.png` | Dairy | 268×313 |
| `jamshop.png` | Jam Kitchen | 268×313 |
| `textile.png` | Textile Mill | 284×319 |
| `townhall.png` | Town Hall | 312×373 |
| `school.png` | School | 292×319 |
| `market.png` | Market | 300×281 |
| `cafe.png` | Café | 264×297 |
| `oak.png` | Oak Tree | 152×259 |
| `pine.png` | Pine Tree | 132×281 |
| `flowers.png` | Flower Bed | 184×146 |
| `fountain.png` | Fountain | 224×238 |
| `lamp.png` | Lamp Post | 80×227 |
| `bench.png` | Bench | 152×130 |
| `dirtpath.png` | Dirt Path | 168×140 |
| `stonepath.png` | Stone Path | 168×140 |

Notes: `field.png` is the empty soil plot — crops are drawn on top of it
automatically (using your item art when you supply it). Animal buildings
(`coop`, `cowshed`, `sheeppen`) should include the animals and fencing in
the one image.

**Market is already built in:** the blue shop with the red-and-white
awning is embedded in the game as `js/sprite-data-market.js` (base64
WebP, so it uploads as text) and shows automatically. Dropping your own
`assets/buildings/market.png` in still overrides it, same as any other
building.

**Sending new building artwork:** a transparent background is best, or
plain white, with the building filling the frame. Please avoid the
rounded-square app-icon background — it has to be keyed out by hand and
the edges never come out quite as clean.

## Items — `assets/items/`

Used in the barn, orders, recipes and the ready-bubbles over buildings.

| File | Item | Canvas size |
|---|---|---|
| `wheat.png` | Wheat | 128×128 |
| `corn.png` | Corn | 128×128 |
| `carrot.png` | Carrot | 128×128 |
| `tomato.png` | Tomato | 128×128 |
| `strawberry.png` | Strawberry | 128×128 |
| `egg.png` | Egg | 128×128 |
| `milk.png` | Milk | 128×128 |
| `wool.png` | Wool | 128×128 |
| `bread.png` | Bread | 128×128 |
| `cheese.png` | Cheese | 128×128 |
| `jam.png` | Jam | 128×128 |
| `sweater.png` | Sweater | 128×128 |
| `cake.png` | Cake | 128×128 |

## Terrain — your painted map is built in

The cleaner map painting (river and waterfall top-left, wide open grass
through the middle and right, beach and sea bottom-right, snowy corner
bottom-left, and just a few rock groups around the edges) now sits in
the middle of a bigger world, with matching meadows, forest, coast,
river and snow painted around it. The whole 4200×2200 world is embedded
in the game as `js/ground-data-1.js` … `js/ground-data-5.js` (base64
WebP, split so each file uploads as text). You don't need to do
anything — it just loads. Building placement follows the painting: no
building on the river, beach, sea, snow or the rock groups; the open
grass is yours. The surrounding land is locked scenery for now — future
expansion, not buildable yet.

| File | What | Canvas size |
|---|---|---|
| `assets/terrain/ground.png` | Optional replacement for the whole painted map | 4200×2200 |

Only supply `ground.png` if you want to repaint the entire ground; it
overrides the embedded painting, and buildings, locked-land shading and
signs are still drawn on top. Keep Craig's painting in the middle
(800,450 to 3400,1750 in world units — river top-left of it, beach/sea
bottom-right, snow bottom-left), or the placement rules won't match
the picture.

## The manifest

`js/assets.js` lists every sprite key, path and size. You never need to
edit it to swap art — it's there so the names stay documented in code.
