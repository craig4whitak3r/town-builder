'use strict';
/* Artwork manifest — Craig's sprites drop in file-by-file.
   Put a transparent PNG (or WebP renamed .png) at the exact path listed and
   the game uses it automatically; anything missing falls back to the
   built-in vector art. No other code changes needed. See ASSETS.md. */
const ASSET_MANIFEST = {
  "buildings": {
    "cottage": {
      "file": "assets/buildings/cottage.png",
      "name": "Cottage",
      "w": 236,
      "h": 281
    },
    "family": {
      "file": "assets/buildings/family.png",
      "name": "Family House",
      "w": 264,
      "h": 302
    },
    "villa": {
      "file": "assets/buildings/villa.png",
      "name": "Villa",
      "w": 300,
      "h": 329
    },
    "field": {
      "file": "assets/buildings/field.png",
      "name": "Field",
      "w": 208,
      "h": 211
    },
    "coop": {
      "file": "assets/buildings/coop.png",
      "name": "Chicken Coop",
      "w": 256,
      "h": 270
    },
    "cowshed": {
      "file": "assets/buildings/cowshed.png",
      "name": "Cow Shed",
      "w": 284,
      "h": 292
    },
    "sheeppen": {
      "file": "assets/buildings/sheeppen.png",
      "name": "Sheep Pen",
      "w": 284,
      "h": 281
    },
    "bakery": {
      "file": "assets/buildings/bakery.png",
      "name": "Bakery",
      "w": 268,
      "h": 313
    },
    "dairy": {
      "file": "assets/buildings/dairy.png",
      "name": "Dairy",
      "w": 268,
      "h": 313
    },
    "jamshop": {
      "file": "assets/buildings/jamshop.png",
      "name": "Jam Kitchen",
      "w": 268,
      "h": 313
    },
    "textile": {
      "file": "assets/buildings/textile.png",
      "name": "Textile Mill",
      "w": 284,
      "h": 319
    },
    "townhall": {
      "file": "assets/buildings/townhall.png",
      "name": "Town Hall",
      "w": 312,
      "h": 373
    },
    "school": {
      "file": "assets/buildings/school.png",
      "name": "School",
      "w": 292,
      "h": 319
    },
    "market": {
      "file": "assets/buildings/market.png",
      "name": "Market",
      "w": 300,
      "h": 281
    },
    "cafe": {
      "file": "assets/buildings/cafe.png",
      "name": "Café",
      "w": 264,
      "h": 297
    },
    "oak": {
      "file": "assets/buildings/oak.png",
      "name": "Oak Tree",
      "w": 152,
      "h": 259
    },
    "pine": {
      "file": "assets/buildings/pine.png",
      "name": "Pine Tree",
      "w": 132,
      "h": 281
    },
    "flowers": {
      "file": "assets/buildings/flowers.png",
      "name": "Flower Bed",
      "w": 184,
      "h": 146
    },
    "fountain": {
      "file": "assets/buildings/fountain.png",
      "name": "Fountain",
      "w": 224,
      "h": 238
    },
    "lamp": {
      "file": "assets/buildings/lamp.png",
      "name": "Lamp Post",
      "w": 80,
      "h": 227
    },
    "bench": {
      "file": "assets/buildings/bench.png",
      "name": "Bench",
      "w": 152,
      "h": 130
    },
    "dirtpath": {
      "file": "assets/buildings/dirtpath.png",
      "name": "Dirt Path",
      "w": 168,
      "h": 140
    },
    "stonepath": {
      "file": "assets/buildings/stonepath.png",
      "name": "Stone Path",
      "w": 168,
      "h": 140
    }
  },
  "items": {
    "wheat": {
      "file": "assets/items/wheat.png",
      "name": "Wheat",
      "w": 128,
      "h": 128
    },
    "corn": {
      "file": "assets/items/corn.png",
      "name": "Corn",
      "w": 128,
      "h": 128
    },
    "carrot": {
      "file": "assets/items/carrot.png",
      "name": "Carrot",
      "w": 128,
      "h": 128
    },
    "tomato": {
      "file": "assets/items/tomato.png",
      "name": "Tomato",
      "w": 128,
      "h": 128
    },
    "strawberry": {
      "file": "assets/items/strawberry.png",
      "name": "Strawberry",
      "w": 128,
      "h": 128
    },
    "egg": {
      "file": "assets/items/egg.png",
      "name": "Egg",
      "w": 128,
      "h": 128
    },
    "milk": {
      "file": "assets/items/milk.png",
      "name": "Milk",
      "w": 128,
      "h": 128
    },
    "wool": {
      "file": "assets/items/wool.png",
      "name": "Wool",
      "w": 128,
      "h": 128
    },
    "bread": {
      "file": "assets/items/bread.png",
      "name": "Bread",
      "w": 128,
      "h": 128
    },
    "cheese": {
      "file": "assets/items/cheese.png",
      "name": "Cheese",
      "w": 128,
      "h": 128
    },
    "jam": {
      "file": "assets/items/jam.png",
      "name": "Jam",
      "w": 128,
      "h": 128
    },
    "sweater": {
      "file": "assets/items/sweater.png",
      "name": "Sweater",
      "w": 128,
      "h": 128
    },
    "cake": {
      "file": "assets/items/cake.png",
      "name": "Cake",
      "w": 128,
      "h": 128
    }
  },
  "terrain": {
    "ground": {
      "file": "assets/terrain/ground.png",
      "name": "Full map ground (overrides the embedded painting)",
      "w": 2600,
      "h": 1300
    }
  }
};
if (typeof module !== 'undefined') module.exports = ASSET_MANIFEST;
