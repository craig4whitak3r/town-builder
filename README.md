# Sunnyvale Town Builder

A cosy Township-style town builder that runs entirely in the browser — no
build step, no dependencies, no accounts.

## Stage 1: the map only

We're rebuilding the game **stage by stage with Craig**, starting from just
his painted map. Right now the page is only the map filling the screen —
no menu bar, no HUD, no buttons, no buildings, no text.

- **Drag** to pan around the map (a flick glides to a stop)
- **Pinch** or **scroll** to zoom; **double-tap** toggles zoom
- Zoomed right out, the map still exactly fills the screen, and panning
  stops at the map's edges — you can't lose it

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

Loaded now (Stage 1):

| File | What it does |
|---|---|
| `index.html` | Page shell: the map canvas and nothing else |
| `css/map.css` | Full-screen map styling |
| `js/map.js` | Map camera: drag pan with momentum, pinch/scroll/double-tap zoom, edge bounds |
| `js/ground-data-1.js`, `js/ground-data-2.js` | Craig's painted map, embedded as base64 WebP in two text files |
| `tests/map-stage.js` | Node checks for the Stage 1 map (boot, pan/zoom bounds, zero UI) |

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

## Tests

```sh
node tests/map-stage.js   # Stage 1 map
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

The ground is Craig's own painted map, embedded in
`js/ground-data-1.js` + `js/ground-data-2.js`. The built-in placeholder
building/item artwork is original vector art drawn in code (`js/art.js`) —
no emoji icons, nothing from any commercial game. Code is MIT licensed;
see `LICENSE` and `CREDITS.md`.
