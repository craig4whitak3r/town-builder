'use strict';
/* Sunnyvale Town Builder — game data. Every timer is <= 300 seconds. */
const WORLD = { w: 2600, h: 1800 };
/* Unlockable land. Start area first; expansions bought with coins. */
const ZONES = [
  { id:'home',  name:'Sunnyvale',    x:180,  y:180,  w:1420, h:1080, cost:0 },
  { id:'east',  name:'East Meadow',  x:1600, y:180,  w:560,  h:760,  cost:900 },
  { id:'south', name:'South Woods',  x:180,  y:1260, w:1420, h:380,  cost:1400 },
  { id:'lake',  name:'Lakeside',     x:1600, y:940,  w:560,  h:700,  cost:2200 },
];
const ITEMS = {
  wheat:{name:'Wheat',price:3}, corn:{name:'Corn',price:5}, carrot:{name:'Carrot',price:7},
  tomato:{name:'Tomato',price:10}, strawberry:{name:'Strawberry',price:14},
  egg:{name:'Egg',price:8}, milk:{name:'Milk',price:11}, wool:{name:'Wool',price:13},
  bread:{name:'Bread',price:16}, cheese:{name:'Cheese',price:24},
  jam:{name:'Jam',price:30}, sweater:{name:'Sweater',price:34}, cake:{name:'Cake',price:42},
};
const CROPS = {
  wheat:     {name:'Wheat',     secs:15,  cost:1, xp:1, yield:2, lvl:1},
  corn:      {name:'Corn',      secs:30,  cost:2, xp:2, yield:2, lvl:1},
  carrot:    {name:'Carrot',    secs:45,  cost:3, xp:3, yield:2, lvl:2},
  tomato:    {name:'Tomato',    secs:75,  cost:5, xp:4, yield:2, lvl:3},
  strawberry:{name:'Strawberry',secs:120, cost:8, xp:6, yield:2, lvl:4},
};
/* cat: houses | farming | factories | community | decor | paths
   kind drives behaviour; w/h = footprint in world units. */
const CATALOG = {
  cottage:  {name:'Cottage',      cat:'houses',    kind:'house',   cost:120,  lvl:1, pop:5,  w:118,h:104, blurb:'+5 townsfolk'},
  family:   {name:'Family House', cat:'houses',    kind:'house',   cost:320,  lvl:2, pop:12, w:132,h:112, blurb:'+12 townsfolk'},
  villa:    {name:'Villa',        cat:'houses',    kind:'house',   cost:750,  lvl:4, pop:25, w:150,h:122, blurb:'+25 townsfolk'},
  field:    {name:'Field',        cat:'farming',   kind:'field',   cost:25,   lvl:1, w:104,h:78,  blurb:'Grow crops'},
  coop:     {name:'Chicken Coop', cat:'farming',   kind:'animal',  cost:150,  lvl:1, w:128,h:100, blurb:'Feed wheat, collect eggs', feed:'wheat', gives:'egg',  secs:40, yield:3, xp:4},
  cowshed:  {name:'Cow Shed',     cat:'farming',   kind:'animal',  cost:380,  lvl:2, w:142,h:108, blurb:'Feed corn, collect milk',  feed:'corn',  gives:'milk', secs:70, yield:3, xp:6},
  sheeppen: {name:'Sheep Pen',    cat:'farming',   kind:'animal',  cost:520,  lvl:3, w:142,h:104, blurb:'Feed wheat, collect wool', feed:'wheat', gives:'wool', secs:90, yield:2, xp:8},
  bakery:   {name:'Bakery',       cat:'factories', kind:'factory', cost:300,  lvl:1, w:134,h:116, blurb:'Bakes bread & cake'},
  dairy:    {name:'Dairy',        cat:'factories', kind:'factory', cost:550,  lvl:2, w:134,h:116, blurb:'Makes cheese'},
  jamshop:  {name:'Jam Kitchen',  cat:'factories', kind:'factory', cost:700,  lvl:4, w:134,h:116, blurb:'Makes strawberry jam'},
  textile:  {name:'Textile Mill', cat:'factories', kind:'factory', cost:850,  lvl:3, w:142,h:118, blurb:'Knits sweaters'},
  townhall: {name:'Town Hall',    cat:'community', kind:'civic',   cost:600,  lvl:1, w:156,h:138, blurb:'Heart of town'},
  school:   {name:'School',       cat:'community', kind:'civic',   cost:450,  lvl:2, w:146,h:118, blurb:'Happy families'},
  market:   {name:'Market',       cat:'community', kind:'civic',   cost:400,  lvl:2, w:150,h:104, blurb:'Sell spare goods'},
  cafe:     {name:'Café',         cat:'community', kind:'civic',   cost:500,  lvl:3, w:132,h:110, blurb:'Coffee & cake'},
  oak:      {name:'Oak Tree',     cat:'decor',     kind:'decor',   cost:40,   lvl:1, w:76, h:96,  blurb:'Shady & green'},
  pine:     {name:'Pine Tree',    cat:'decor',     kind:'decor',   cost:40,   lvl:1, w:66, h:104, blurb:'Tall & fresh'},
  flowers:  {name:'Flower Bed',   cat:'decor',     kind:'decor',   cost:30,   lvl:1, w:92, h:54,  blurb:'Bright blooms'},
  fountain: {name:'Fountain',     cat:'decor',     kind:'decor',   cost:350,  lvl:2, w:112,h:88,  blurb:'Splashy centrepiece'},
  lamp:     {name:'Lamp Post',    cat:'decor',     kind:'decor',   cost:35,   lvl:1, w:40, h:84,  blurb:'Warm glow'},
  bench:    {name:'Bench',        cat:'decor',     kind:'decor',   cost:30,   lvl:1, w:76, h:48,  blurb:'Take a seat'},
  dirtpath: {name:'Dirt Path',    cat:'paths',     kind:'path',    cost:5,    lvl:1, w:84, h:52,  blurb:'Worn earth path'},
  stonepath:{name:'Stone Path',   cat:'paths',     kind:'path',    cost:12,   lvl:1, w:84, h:52,  blurb:'Neat cobbles'},
};
const RECIPES = {
  bakery:  [ {out:'bread',   secs:45,  needs:{wheat:2},              xp:5},
             {out:'cake',    secs:150, needs:{wheat:2,egg:2,milk:1}, xp:14} ],
  dairy:   [ {out:'cheese',  secs:90,  needs:{milk:2},               xp:9} ],
  jamshop: [ {out:'jam',     secs:120, needs:{strawberry:2},         xp:12} ],
  textile: [ {out:'sweater', secs:110, needs:{wool:2},               xp:11} ],
};
const GOALS = [
  {id:'g1', text:'Harvest 6 crops',            metric:'harvests', target:6,  coins:60,  xp:10},
  {id:'g2', text:'Collect from animals 3 times',metric:'collects',target:3,  coins:80,  xp:12},
  {id:'g3', text:'Deliver 3 helicopter orders', metric:'orders',  target:3,  coins:150, xp:20},
  {id:'g4', text:'Build 2 new buildings',       metric:'builds',  target:2,  coins:150, xp:20},
  {id:'g5', text:'Reach 40 townsfolk',          metric:'pop',     target:40, coins:300, xp:35},
  {id:'g6', text:'Harvest 40 crops',            metric:'harvests',target:40, coins:350, xp:40},
  {id:'g7', text:'Deliver 12 helicopter orders',metric:'orders',  target:12, coins:600, xp:60},
  {id:'g8', text:'Reach 90 townsfolk',          metric:'pop',     target:90, coins:900, xp:90},
];
const CATS = [ ['houses','Houses'],['farming','Farming'],['factories','Factories'],
               ['community','Community'],['decor','Decor'],['paths','Paths'] ];
if (typeof module !== 'undefined') module.exports = {WORLD,ZONES,ITEMS,CROPS,CATALOG,RECIPES,GOALS,CATS};
