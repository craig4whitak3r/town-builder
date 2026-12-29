# Sunnyvale Town Builder

A cosy Township-style town builder that runs entirely in the browser — no
build step, no dependencies, no accounts.

## Stage 2: the map + your money

We're rebuilding the game **stage by stage with Craig**. Stage 1 was just
his painted map filling the screen (now his cleaner version, with far
more open grass). The map is **bigger now**: Craig's painting sits in
the middle of a larger world with matching meadows, forest edges, coast
and sea, river and snow painted around it — more land to explore, and
room to grow into later. Stage 2 adds one thing: a **money pill** in
the top-left corner — Craig's gold coin next to your balance.
You start with **600**, and the balance is saved on your device, so it's
still there when you come back. Nothing spends or earns yet, and there's
still no menu bar, no buttons and no buildings.

- **Drag** to pan around the map (a flick glides to a stop) — even
  starting the drag on the money pill
- **Pinch** or **scroll** to zoom; **double-tap** toggles zoom
- Zoomed right out, the **whole map fits on screen**, centred on a sea
  backdrop; zooming in goes much closer than before, and panning stops
  at the map's edges — you can't lose it

The rest of the game built so far (buildings, crops, orders, economy,
saving, sprite swapping) is **kept in the repo but dormant**: `index.html`
doesn't load it. Later stages re-add it piece by piece at Craig's
direction. Nothing has been deleted.

## Play

Open `index.html` in any modern browser, or host the folder anywhere static.

## Deploy on GitHub Pages

1. Create a new GitHub repository.
2. Upload every file in this folder (keep the folder structure:
   `css/`, `js/`, `tests/`).
3. In the repo, go to **Settings → Pages**, choose **Deploy from a branch**,
   pick `main` and `/ (root)`, and save.
4. Your game appears at `https://<username>.github.io/<repo>/` within a
   minute or two.

## Project layout

Loaded now (Stages 1–2):

| File | What it does |
|---|---|
| `index.html` | Page shell: the map canvas and the money pill |
| `css/map.css` | Full-screen map styling + the money pill |
| `js/map.js` | Map camera: drag pan with momentum, pinch/scroll/double-tap zoom, edge bounds |
| `js/ground-data-1.js` … `js/ground-data-5.js` | The bigger map (Craig's painting + painted surround, 3360×1760), embedded as base64 WebP in five text files |
| `js/sprite-data-coin.js` | Craig's gold coin, embedded as base64 WebP (128×128, transparent) |
| `js/money.js` | Money pill: 600 starting balance, saved in localStorage (`sunnyvale-town-money-v1`) |
| `tests/map-stage.js` | Node checks for Stages 1–2 (boot, pan/zoom bounds, money pill, persistence) |

Dormant until later stages (kept, not loaded):

| File | What it does |
|---|---|
| `css/style.css` | Full UI styling (HUD, menu, sheets; phone-first, fits 390px) |
| `js/data.js` | Catalog, crops, recipes, goals, land zones — all timers live here |
| `js/assets.js` | Artwork manifest: every sprite key, file path and canvas size |
| `js/sprite-data-market.js` | Craig's blue shop, embedded as the Market sprite |
| `js/art.js` | Built-in vector art + sprite loading/fallback |
| `js/game.js` | Game loop, input, economy, orders, saving |
| `ASSETS.md` | How to swap in your own sprites, with the full name/size list |
| `assets/` | Drop your PNGs in `buildings/`, `items/`, `terrain/` |
| `tests/simulate.js` | Node checks for the dormant game: timers, catalog, economy |
| `tools/extend-map.py` | Regenerates the painted surround around Craig's painting (not loaded by the game) |

## Tests

```sh
node tests/map-stage.js   # Stages 1-2: map + money
node tests/simulate.js    # dormant game systems
```

## Your own artwork

For later stages: every building and item sprite is replaceable file-by-file
with **no code changes** — drop a transparent PNG into `assets/buildings/`
or `assets/items/` with the exact name listed in **[ASSETS.md](ASSETS.md)**
(e.g. `assets/buildings/cottage.png`, `assets/items/wheat.png`) and the
game uses it automatically once that stage is switched back on. Anything not
yet drawn keeps the built-in art. `js/assets.js` is the manifest of every
sprite key, path and canvas size.

## Art & licence

The ground is Craig's own cleaner painted map with a matching surround
painted around it in code (`tools/extend-map.py`), embedded in
`js/ground-data-1.js` … `js/ground-data-5.js`, and the money coin is
Craig's own artwork too, embedded in `js/sprite-data-coin.js`. The built-in placeholder
building/item artwork is original vector art drawn in code (`js/art.js`) —
no emoji icons, nothing from any commercial game. Code is MIT licensed;
see `LICENSE` and `CREDITS.md`.
