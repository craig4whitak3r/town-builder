'use strict';
/* Sunnyvale Town Builder — game data. Every timer is <= 300 seconds. */
/* The world is bigger than Craig's painting now (js/ground-data-*.js):
   his cleaner painted map (2600x1300 — river + waterfall top-left, wide
   open grass, beach and sea bottom-right, snowy corner bottom-left)
   sits in the middle at 800,450, with matching meadows, forest edges,
   coast/sea, river and snow painted around it in a 4200x2200 world.
   Zone and blocked polygons below are traced in painting coordinates
   and offset by PAINTING at load, so their shape is unchanged; saves
   from the painting-only map (map:2) migrate by adding the offset
   (see js/game.js). The surrounding land is future expansion scenery:
   locked in MAP_BLOCKED for now, named in FUTURE_ZONES. */
const WORLD = { w: 4200, h: 2200 };
const PAINTING = { x: 800, y: 450, w: 2600, h: 1300 };
const offsetPoly = poly => poly.map(([x, y]) => [x + PAINTING.x, y + PAINTING.y]);
/* Unlockable land, as polygons traced over the open grass in the artwork.
   Start area first; expansions bought with coins. Zone ids are unchanged
   from the old map so existing saves keep the land they bought. With the
   cleaner artwork the zones run right up to the river, snow and beach. */
const ZONES_PAINTING = [
  { id:'home',  name:'Sunnyvale',    cost:0,    label:[930,520],
    poly:[[850,0],[1600,0],[1600,940],[180,940],[90,760],[60,580],
          [120,500],[220,430],[300,360],[340,290],[330,220],[430,185],
          [620,140],[720,70]] },
  { id:'east',  name:'East Meadow',  cost:900,  label:[1990,430],
    poly:[[1600,0],[2600,0],[2600,700],[1600,700]] },
  { id:'south', name:'South Meadow', cost:1400, label:[1010,1065],
    poly:[[180,940],[1600,940],[1600,1080],[1480,1120],[1380,1180],
          [1200,1240],[1080,1300],[580,1300],[540,1240],[470,1180],
          [380,1130],[300,1080],[230,1060],[170,1010],[110,1000]] },
  { id:'lake',  name:'Seaside',      cost:2200, label:[2000,835],
    poly:[[1600,700],[2600,700],[2600,735],[2450,770],[2300,830],
          [2180,860],[2080,900],[2020,980],[1900,1030],[1750,1065],
          [1600,1080]] },
];
const ZONES = ZONES_PAINTING.map(z => ({ ...z,
  label: [z.label[0] + PAINTING.x, z.label[1] + PAINTING.y],
  poly: offsetPoly(z.poly) }));
/* Future expansion land in the painted surround — scenery for now, not
   purchasable and not in ZONES. When a later stage opens one, move it
   into ZONES (with a cost) and drop the matching locked frame below. */
const FUTURE_ZONES = [
  { id:'north', name:'North Meadow', poly:[[800,0],[3400,0],[3400,450],[800,450]] },
  { id:'west',  name:'West Woods',   poly:[[0,0],[800,0],[800,1750],[0,1750]] },
  { id:'east2', name:'East Coast',   poly:[[3400,0],[4200,0],[4200,1750],[3400,1750]] },
  { id:'south2',name:'South Meadow', poly:[[0,1750],[4200,1750],[4200,2200],[0,2200]] },
];
/* Painted scenery nothing can be built on: the river, beach/sea, snow,
   and the rock groups around the edges. Polygons are approximate, traced
   from the cleaner artwork in world units. The small flower patches and
   dry-grass spots in the open grass are deliberately not blocked. */
const MAP_BLOCKED_PAINTING = [
  { why:'Too wet there', poly:[[650,0],[830,0],[720,70],[640,140],[520,175],
      [380,190],[315,240],[340,300],[270,365],[160,425],[100,505],[0,515],
      [0,395],[90,355],[190,295],[235,235],[210,185],[260,135],[420,125],
      [560,75]] }, /* river channel */
  { why:'Rocks in the way', poly:[[0,0],[380,0],[390,70],[340,110],[370,150],
      [300,165],[250,130],[220,190],[130,210],[90,170],[0,190]] }, /* waterfall rocks */
  { why:'On the beach',  poly:[[1080,1300],[1200,1240],[1380,1180],[1480,1120],
      [1600,1080],[1750,1065],[1900,1030],[2020,980],[2080,900],[2180,860],
      [2300,830],[2450,770],[2600,735],[2600,1300]] }, /* sand + sea */
  { why:'Too snowy there', poly:[[0,930],[70,930],[110,1000],[170,1010],
      [230,1060],[300,1080],[380,1130],[470,1180],[540,1240],[580,1300],
      [0,1300]] }, /* snowy corner */
  { why:'Rocks in the way', poly:[[760,0],[920,0],[920,45],[760,45]] }, /* top rocks */
  { why:'Rocks in the way', poly:[[2080,0],[2500,0],[2500,90],[2420,140],
      [2320,125],[2240,145],[2160,90],[2080,60]] }, /* top-right rocks */
  { why:'Rocks in the way', poly:[[2490,150],[2600,140],[2600,220],
      [2520,215]] }, /* far top-right rock */
  { why:'Rocks in the way', poly:[[0,485],[95,485],[110,540],[0,565]] }, /* river-mouth rocks */
  { why:'Rocks in the way', poly:[[2470,675],[2600,675],[2600,740],
      [2470,740]] }, /* beach-edge rocks */
];
const MAP_BLOCKED = MAP_BLOCKED_PAINTING.map(b => ({ ...b, poly: offsetPoly(b.poly) }))
  .concat(FUTURE_ZONES.map(z => ({ why: 'Locked land', poly: z.poly })));
function pointInPoly(poly,x,y){
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const[xi,yi]=poly[i],[xj,yj]=poly[j];
    if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;
  }
  return inside;
}
const zoneAtPoint=(x,y)=>ZONES.find(z=>pointInPoly(z.poly,x,y))||null;
function blockedAt(x,y){
  for(const b of MAP_BLOCKED)if(pointInPoly(b.poly,x,y))return b.why;
  return null;
}
/* Footprint sample points: centre plus inset corners/edges, so a building
   cannot straddle the river, beach, snow or a rock group. */
function footprintPoints(d,x,y){
  const pts=[[x,y]];
  for(const fx of[-.38,0,.38])for(const fy of[-.32,.32])
    pts.push([x+fx*d.w,y+fy*d.h]);
  return pts;
}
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
/* Why this footprint cannot sit on the painted scenery, or null if the
   ground is clear. Land ownership and overlap are checked in game.js. */
function placementBlock(type,x,y){
  for(const[px,py]of footprintPoints(CATALOG[type],x,y)){
    const why=blockedAt(px,py);
    if(why)return why;
  }
  return null;
}
if (typeof module !== 'undefined') module.exports = {WORLD,PAINTING,ZONES,FUTURE_ZONES,MAP_BLOCKED,ITEMS,CROPS,CATALOG,RECIPES,GOALS,CATS,
  pointInPoly,zoneAtPoint,blockedAt,footprintPoints,placementBlock};
