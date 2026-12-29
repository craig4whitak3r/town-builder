'use strict';
/* Sunnyvale Town Builder — game data. Every timer is <= 300 seconds. */
/* The world matches Craig's painted map (js/ground-data-*.js): 2:1, with the
   river + waterfall top-left, open grass through the middle, beach and sea
   bottom-right, and a snowy corner bottom-left. */
const WORLD = { w: 2600, h: 1300 };
/* Unlockable land, as polygons traced over the open grass in the artwork.
   Start area first; expansions bought with coins. Zone ids are unchanged
   from the old map so existing saves keep the land they bought. */
const ZONES = [
  { id:'home',  name:'Sunnyvale',    cost:0,    label:[930,520],
    poly:[[260,80],[1600,80],[1600,940],[300,940],[210,720],[230,480]] },
  { id:'east',  name:'East Meadow',  cost:900,  label:[1990,430],
    poly:[[1600,80],[2380,80],[2380,700],[1600,700]] },
  { id:'south', name:'South Meadow', cost:1400, label:[1010,1065],
    poly:[[300,940],[1600,940],[1520,1050],[1180,1220],[760,1220],[560,1080],[420,990]] },
  { id:'lake',  name:'Seaside',      cost:2200, label:[2000,835],
    poly:[[1600,700],[2380,700],[2480,800],[2150,900],[1820,980],[1600,1010]] },
];
/* Painted scenery nothing can be built on: river, sea/beach, snow, and the
   dense tree/rock clusters around the edges. Polygons are approximate,
   traced from the artwork in world units. Small bushes and flower patches
   in the open grass are deliberately not blocked. */
const MAP_BLOCKED = [
  { why:'Too wet there', poly:[[0,0],[791,0],[677,81],[569,168],[447,238],[325,303],[203,379],[95,466],[0,528]] }, /* river + waterfall */
  { why:'On the beach',  poly:[[1056,1300],[1273,1213],[1503,1143],[1747,1070],[2018,1008],[2261,915],[2492,845],[2600,813],[2600,1300]] }, /* sand + sea */
  { why:'Too snowy there', poly:[[0,905],[190,950],[330,1040],[460,1140],[590,1300],[0,1300]] }, /* snowy corner */
  { why:'Too snowy there', poly:[[569,1178],[799,1178],[799,1300],[569,1300]] }, /* snowy pines */
  { why:'Trees in the way', poly:[[420,200],[650,200],[650,340],[520,350],[430,300]] }, /* river-bend trees */
  { why:'Trees in the way', poly:[[772,0],[989,0],[989,140],[850,165],[772,110]] }, /* top trees */
  { why:'Trees in the way', poly:[[1408,0],[1557,0],[1557,95],[1408,95]] }, /* top rocks */
  { why:'Trees in the way', poly:[[1557,162],[1774,162],[1774,303],[1600,320],[1557,250]] }, /* lone cluster */
  { why:'Trees in the way', poly:[[1666,0],[2397,0],[2397,200],[2250,270],[2050,230],[1850,260],[1700,180]] }, /* top-right forest */
  { why:'Trees in the way', poly:[[2505,40],[2600,20],[2600,220],[2520,200]] }, /* far top-right tree */
  { why:'Trees in the way', poly:[[0,465],[340,465],[340,620],[0,620]] }, /* left trees */
  { why:'Trees in the way', poly:[[0,772],[135,772],[135,948],[0,948]] }, /* left pine */
  { why:'Trees in the way', poly:[[2316,311],[2600,311],[2600,555],[2420,520],[2316,430]] }, /* right trees */
  { why:'Trees in the way', poly:[[2234,555],[2600,555],[2600,826],[2450,800],[2234,700]] }, /* right-mid trees + palms */
  { why:'Trees in the way', poly:[[2072,826],[2234,826],[2234,962],[2072,962]] }, /* beach palms */
  { why:'Trees in the way', poly:[[1770,950],[1940,950],[1940,1080],[1770,1080]] }, /* beach palms */
  { why:'Trees in the way', poly:[[1273,1056],[1422,1056],[1422,1246],[1273,1246]] }, /* pine by the beach */
];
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
   cannot straddle the river, beach, snow or a tree cluster. */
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
if (typeof module !== 'undefined') module.exports = {WORLD,ZONES,MAP_BLOCKED,ITEMS,CROPS,CATALOG,RECIPES,GOALS,CATS,
  pointInPoly,zoneAtPoint,blockedAt,footprintPoints,placementBlock};
