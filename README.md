# Sunnyvale Town Builder

A cosy Township-style town builder that runs entirely in the browser — no
build step, no dependencies, no accounts. Plant crops, feed animals, run
factories, fill helicopter orders and grow your town across a big scrolling
map with unlockable land.

**Every timer is 5 minutes or less** (most are seconds), and progress keeps
running while you're away.

## Play

Open `index.html` in any modern browser, or host the folder anywhere static.

- **Drag** to look around, **pinch / scroll** to zoom
- **Tap a field** to plant; **drag across ripe fields** to harvest
- **Tap animals and factories** to feed, queue recipes and collect
- **Build** houses, farms, factories, community buildings, decor and paths —
  drag the ghost to place, tap a building and choose **Move** to rearrange
- **Orders** pay coins, XP and the odd gem; **Goals** pay bonuses
- Buy the East Meadow, South Meadow and Seaside to expand across the grass
- Your town saves automatically in `localStorage` on the device

## Deploy on GitHub Pages

1. Create a new GitHub repository.
2. Upload every file in this folder (keep the folder structure:
   `css/`, `js/`, `tests/`).
3. In the repo, go to **Settings → Pages**, choose **Deploy from a branch**,
   pick `main` and `/ (root)`, and save.
4. Your game appears at `https://<username>.github.io/<repo>/` within a
   minute or two.

## Project layout

| File | What it does |
|---|---|
| `index.html` | Page shell, HUD and bottom navigation |
| `css/style.css` | All UI styling (phone-first, fits 390px) |
| `js/data.js` | Catalog, crops, recipes, goals, land zones — all timers live here |
| `js/assets.js` | Artwork manifest: every sprite key, file path and canvas size |
| `ASSETS.md` | How to swap in your own sprites, with the full name/size list |
| `assets/` | Drop your PNGs in `buildings/`, `items/`, `terrain/` |
| `js/ground-data-1.js`, `js/ground-data-2.js` | The painted map, embedded as base64 WebP in two text files |
| `js/art.js` | Built-in vector art + sprite loading/fallback |
| `js/game.js` | Game loop, input, economy, orders, saving |
| `tests/simulate.js` | Node checks: timers, catalog sanity, economy simulation |

## Tests

```sh
node tests/simulate.js
```

## Your own artwork

Every building and item sprite is replaceable file-by-file with **no code
changes**: drop a transparent PNG into `assets/buildings/` or
`assets/items/` with the exact name listed in **[ASSETS.md](ASSETS.md)**
(e.g. `assets/buildings/cottage.png`, `assets/items/wheat.png`) and the
game uses it automatically. Anything not yet drawn keeps the built-in art.
`js/assets.js` is the manifest of every sprite key, path and canvas size.

## Art & licence

The ground is Craig's own painted map, embedded in
`js/ground-data-1.js` + `js/ground-data-2.js`. The built-in placeholder
building/item artwork is original vector art drawn in code (`js/art.js`) —
no emoji icons, nothing from any commercial game. Code is MIT licensed;
see `LICENSE` and `CREDITS.md`.
