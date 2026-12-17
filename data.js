// ===== Aldvaren: Age of Crowns — static game data =====
var SPEED = 3;          // economy speed (3x server)
var TROOP_SPEED = 2;    // troop movement multiplier (3x servers run 2x troops)
var MAP_R = 100;        // map is -100..100 on both axes (201 x 201)
var PROTECTION_HOURS = 72;
var RES = ['wood', 'clay', 'iron', 'crop'];
var RES_NAME = ['Timber', 'Clay', 'Iron', 'Grain'];

// Aldvaren's own tables. Field output per hour at 1x: each level adds about 30% more than the last.
var FIELD_PROD = [4, 8, 14, 22, 33, 48, 68, 95, 130, 180, 245, 330, 440, 580, 760, 990, 1280, 1650, 2120, 2720, 3480];
// Free fields (Efraim, Dec 14): a village starts with 18 empty patches; you pick each patch's type when you first build on it.
// Every village earns this flat base income on its own (what a 4-4-4-6 village made at level 0); built patches add on top.
var VILLAGE_BASE = [16, 16, 16, 24];
// The first 4 patches are open; the other 14 are held by kobolds: patch 5 has 2, each later patch 1 more (15 on patch 18).
var PATCH_OPEN = 4;
function patchKobolds(i) { return i < PATCH_OPEN ? 0 : i - 2; }
// clearing a patch pays 150 of each resource on patch 5, +50 a patch (800 on patch 18), and 5 Honour per kobold
function patchReward(i) { return 150 + 50 * (i - PATCH_OPEN); }
var PATCH_HONOUR = 5;
// storage: 1,000 x 1.245^level, rounded to 100 (800 with no storehouse)
var STORE_CAP = (function () { var a = [800]; for (var l = 1; l <= 20; l++) a.push(Math.round(1000 * Math.pow(1.245, l) / 100) * 100); return a; })();
// hidden cellar: 120 per level plus 8 x level squared, rounded to 10
var CELLAR_CAP = (function () { var a = [0]; for (var l = 1; l <= 10; l++) a.push(Math.round((120 * l + 8 * l * l) / 10) * 10); return a; })();
var FIELD_K = 1.67, FIELD_TK = 1.55, FIELD_TK2 = 1.28; // field cost growth, time growth to level 10, time growth after

// unit: a=attack, di=def vs infantry, dc=def vs cavalry, sp=speed (fields/h at 1x), cap=carry,
// cost, up=upkeep, t=train seconds at 1x, b=building, k=kind, req=research prerequisites
function U(id, name, a, di, dc, sp, cap, cost, up, t, b, k, req) {
  return { id: id, name: name, a: a, di: di, dc: dc, sp: sp, cap: cap, cost: cost, up: up, t: t, b: b, k: k, req: req || null };
}
// prodMul: income, forgeMul: how much each Forge level counts, mightPerPoint: champion fighting strength per Might point
// champ: the people's own champion bonus (never touched by skills)
var PEOPLES = {
  highmarch: {
    name: 'The Highmarch', wall: 'rampartWall', merchantCap: 650, merchantSpeed: 17, mightPerPoint: 100, loyaltyHit: [22, 28], prodMul: 1, forgeMul: 1,
    champ: 'might', champText: 'Royal Blood: the champion gains 100 fighting strength per Might point (others gain 80).',
    blurb: 'The best raiders. Three strong cavalry for attack, infantry to hold the walls. Expensive troops. The Stone Rampart gives the most defence (+3.5% a level) but rams break it easily.',
    units: [
      U('hm1', 'Shieldwarden', 55, 45, 40, 6, 45, [145, 120, 185, 50], 1, 1500, 'barracks', 'inf'),
      U('hm2', 'Citadel Guard', 20, 70, 60, 5, 20, [115, 135, 165, 60], 1, 1650, 'barracks', 'inf', { loreHall: 1, forgeHall: 1 }),
      U('hm3', 'Bladesworn Rider', 165, 30, 25, 15, 110, [430, 345, 325, 100], 2, 2300, 'stable', 'cav', { loreHall: 5, stable: 3 }),
      U('hm4', 'Outrider', 0, 20, 15, 17, 0, [160, 180, 30, 40], 2, 1400, 'stable', 'scout', { loreHall: 5, stable: 1 }),
      U('hm5', 'Lance Knight', 210, 45, 40, 14, 130, [605, 475, 360, 110], 3, 2900, 'stable', 'cav', { loreHall: 5, stable: 5 }),
      U('hm6', 'Knight of the Sun', 270, 70, 80, 11, 100, [650, 720, 900, 200], 4, 3700, 'stable', 'cav', { loreHall: 15, stable: 10 }),
      U('hm7', 'Iron Ram', 65, 30, 70, 4, 0, [1000, 420, 560, 80], 3, 4800, 'workshop', 'ram', { loreHall: 10, workshop: 1 }),
      U('hm8', 'Flame Engine', 80, 55, 10, 3, 0, [1080, 1500, 680, 100], 6, 9200, 'workshop', 'cat', { loreHall: 15, workshop: 10 }),
      U('hm9', 'Herald of the Crown', 50, 40, 30, 4, 0, [34000, 30500, 50000, 42000], 5, 92000, 'manor', 'chief', { loreHall: 20, musterField: 10 }),
      U('hm10', 'Settler Wagon', 0, 240, 240, 5, 9000, [16690, 13250, 20280, 14250], 3, 56000, 'manor', 'settler')
    ]
  },
  stoneborn: {
    name: 'Stoneborn Clans', wall: 'dykeWall', merchantCap: 800, merchantSpeed: 13, mightPerPoint: 80, loyaltyHit: [20, 24], prodMul: 1, forgeMul: 1.5,
    champ: 'smith', champText: 'Dwarf-forged: armour and weapons give the champion 20% more. Once their Dawnspire reaches level 80, contracts can also bring Runeforged items.',
    blurb: 'Dwarven clans. The strongest Forge (every level counts 1.5 times), cheap troops, but the slowest riders. The Earthen Dyke gives medium defence (+2.5% a level) and is the hardest wall to ram.',
    units: [
      U('sb1', 'Cudgeler', 40, 20, 10, 6, 40, [80, 65, 40, 35], 1, 750, 'barracks', 'inf'),
      U('sb2', 'Pikeward', 15, 40, 65, 6, 35, [120, 65, 75, 35], 1, 1150, 'barracks', 'inf', { barracks: 3, loreHall: 1 }),
      U('sb3', 'Axe Thane', 70, 35, 30, 6, 45, [115, 105, 150, 60], 1, 1250, 'barracks', 'inf', { loreHall: 3, forgeHall: 1 }),
      U('sb4', 'Tunnel Scout', 0, 15, 10, 9, 0, [135, 90, 45, 45], 1, 1150, 'barracks', 'scout', { loreHall: 1, main: 5 }),
      U('sb5', 'Crag Rider', 140, 105, 50, 12, 100, [320, 230, 250, 65], 2, 2500, 'stable', 'cav', { loreHall: 5, stable: 3 }),
      U('sb6', 'Ironclad Rider', 230, 55, 80, 11, 75, [390, 440, 410, 70], 3, 3000, 'stable', 'cav', { loreHall: 15, stable: 10 }),
      U('sb7', 'Battering Ram', 70, 35, 75, 3, 0, [850, 260, 300, 60], 3, 4300, 'workshop', 'ram', { loreHall: 10, workshop: 1 }),
      U('sb8', 'Stone Thrower', 60, 60, 10, 3, 0, [780, 1020, 510, 55], 6, 9200, 'workshop', 'cat', { loreHall: 15, workshop: 10 }),
      U('sb9', 'Clan Elder', 40, 60, 40, 4, 0, [30000, 22500, 21500, 23000], 4, 72000, 'manor', 'chief', { loreHall: 20, musterField: 5 }),
      U('sb10', 'Settler Wagon', 10, 240, 240, 5, 9000, [13670, 12085, 11350, 13990], 3, 60000, 'manor', 'settler')
    ]
  },
  eldwood: {
    name: 'Eldwood Kin', wall: 'thornWall', merchantCap: 600, merchantSpeed: 22, mightPerPoint: 80, loyaltyHit: [20, 25], prodMul: 1, forgeMul: 1,
    champ: 'stag', champText: 'Swift Stag: a mounted champion rides 3 fields an hour faster, and reviving costs 10% less.',
    blurb: 'The elves of the deep woods. The fastest infantry and cavalry, and strong defence, but only middling attack. The Thornwall gives +3% defence a level.',
    units: [
      U('ew1', 'Thornguard', 20, 45, 55, 8, 35, [105, 125, 60, 35], 1, 1050, 'barracks', 'inf'),
      U('ew2', 'Glade Blade', 60, 35, 25, 8, 45, [140, 150, 180, 60], 1, 1400, 'barracks', 'inf', { loreHall: 3, forgeHall: 1 }),
      U('ew3', 'Wayfinder', 0, 20, 10, 19, 0, [165, 145, 25, 40], 2, 1350, 'stable', 'scout', { loreHall: 5, stable: 1 }),
      U('ew4', 'Storm Rider', 140, 20, 30, 19, 70, [320, 400, 210, 60], 2, 2450, 'stable', 'cav', { loreHall: 5, stable: 3 }),
      U('ew5', 'Grove Warden', 130, 100, 100, 16, 35, [350, 320, 290, 110], 2, 2600, 'stable', 'cav', { loreHall: 5, stable: 5 }),
      U('ew6', 'Stag Knight', 190, 70, 150, 13, 60, [480, 580, 640, 160], 3, 3150, 'stable', 'cav', { loreHall: 15, stable: 10 }),
      U('ew7', 'Root Ram', 50, 35, 100, 4, 0, [920, 540, 340, 75], 3, 5000, 'workshop', 'ram', { loreHall: 10, workshop: 1 }),
      U('ew8', 'Trebuchet', 70, 50, 10, 3, 0, [950, 1400, 640, 90], 6, 9200, 'workshop', 'cat', { loreHall: 15, workshop: 10 }),
      U('ew9', 'Lorekeeper', 40, 50, 50, 5, 0, [31000, 43000, 30500, 36000], 4, 88000, 'manor', 'chief', { loreHall: 20, musterField: 10 }),
      U('ew10', 'Settler Wagon', 0, 240, 240, 5, 9000, [13415, 16375, 11315, 11630], 3, 46000, 'manor', 'settler')
    ]
  }
};

// Ashen Host (Efraim, Dec 13): orc warbands with ogre heavies, ruled by the Ashen King, an ogre overlord. Our own numbers.
// Ogres (ax3, ax7) are about twice a normal unit in stats and upkeep, so Ashen armies bring half as many of them.
var ASHEN_UNITS = [
  U('ax1', 'Cinder Spear', 25, 40, 45, 6, 0, [0, 0, 0, 0], 1, 0, null, 'inf'),
  U('ax2', 'Cleaver', 60, 25, 15, 7, 0, [0, 0, 0, 0], 1, 0, null, 'inf'),
  U('ax3', 'Ogre Brute', 200, 180, 140, 5, 0, [0, 0, 0, 0], 2, 0, null, 'inf'),
  U('ax4', 'Dust Outrider', 0, 12, 0, 24, 0, [0, 0, 0, 0], 1, 0, null, 'scout'),
  U('ax5', 'Cinderhorn Rider', 150, 75, 55, 14, 0, [0, 0, 0, 0], 2, 0, null, 'cav'),
  U('ax6', "King's Chosen", 175, 130, 90, 12, 0, [0, 0, 0, 0], 3, 0, null, 'cav'),
  U('ax7', 'Twinjaw', 520, 260, 300, 4, 0, [0, 0, 0, 0], 8, 0, null, 'cav'),
  U('ax8', 'Slag Catapult', 65, 40, 10, 3, 0, [0, 0, 0, 0], 5, 0, null, 'cat'),
  U('ax9', 'Gatecrusher', 55, 35, 80, 4, 0, [0, 0, 0, 0], 3, 0, null, 'ram'),
  // the Ashen King (Efraim, Dec 14): only ever one, the Host's own champion. His real strength is kingStr() in engine.js.
  U('ax10', 'Ashen King', 25000, 25000, 25000, 10, 0, [0, 0, 0, 0], 0, 0, null, 'king')
];
// Ogre units count double in an Ashen army mix: halve their share so total strength and upkeep stay the same.
var ASHEN_OGRE = { ax3: 1, ax7: 1 };
// wildland monsters: our own numbers. Mixed basic troops with Forge upgrades can clear all of them except the Wyvern.
var MONSTERS = [
  U('mo1', 'Kobold', 12, 22, 18, 20, 0, [0, 0, 0, 0], 1, 0, null, 'inf'),
  U('mo2', 'Great Spider', 22, 38, 32, 20, 0, [0, 0, 0, 0], 1, 0, null, 'inf'),
  U('mo3', 'Bog Wyrm', 55, 45, 55, 20, 0, [0, 0, 0, 0], 1, 0, null, 'inf'),
  U('mo4', 'Gloomwing', 75, 60, 55, 20, 0, [0, 0, 0, 0], 1, 0, null, 'inf'),
  U('mo5', 'Dire Boar', 45, 75, 40, 20, 0, [0, 0, 0, 0], 2, 0, null, 'inf'),
  U('mo6', 'Grave Hound', 95, 85, 75, 20, 0, [0, 0, 0, 0], 2, 0, null, 'inf'),
  U('mo7', 'Moss Troll', 230, 150, 190, 20, 0, [0, 0, 0, 0], 3, 0, null, 'inf'),
  U('mo8', 'Basilisk', 400, 250, 210, 20, 0, [0, 0, 0, 0], 3, 0, null, 'inf'),
  U('mo9', 'Shadow Stalker', 210, 180, 240, 20, 0, [0, 0, 0, 0], 3, 0, null, 'inf'),
  U('mo10', 'Wyvern', 700, 900, 900, 20, 0, [0, 0, 0, 0], 5, 0, null, 'inf')
];
var UNIT = {};
(function () {
  for (var tr in PEOPLES) PEOPLES[tr].units.forEach(function (u) { u.people = tr; UNIT[u.id] = u; });
  ASHEN_UNITS.forEach(function (u) { u.people = 'ashen'; UNIT[u.id] = u; });
  MONSTERS.forEach(function (u) { u.people = 'nature'; UNIT[u.id] = u; });
})();

// wild types: bonus = array of [resIndex, percent]; monsters = spawn table ids with weights
var WILD_TYPES = {
  w25: { name: 'Timber +25%', bonus: [[0, 25]], monsters: ['mo5', 'mo6', 'mo7'] },
  w25c: { name: 'Timber +25%, Grain +25%', bonus: [[0, 25], [3, 25]], monsters: ['mo5', 'mo6', 'mo7'] },
  c25: { name: 'Clay +25%', bonus: [[1, 25]], monsters: ['mo1', 'mo2', 'mo5'] },
  c25c: { name: 'Clay +25%, Grain +25%', bonus: [[1, 25], [3, 25]], monsters: ['mo1', 'mo2', 'mo5'] },
  i25: { name: 'Iron +25%', bonus: [[2, 25]], monsters: ['mo1', 'mo2', 'mo4'] },
  i25c: { name: 'Iron +25%, Grain +25%', bonus: [[2, 25], [3, 25]], monsters: ['mo1', 'mo2', 'mo4'] },
  k25: { name: 'Grain +25%', bonus: [[3, 25]], monsters: ['mo1', 'mo3', 'mo7', 'mo9'] },
  k50: { name: 'Grain +50%', bonus: [[3, 50]], monsters: ['mo1', 'mo3', 'mo9', 'mo8'] }
};

// buildings: cost at level 1, k = cost multiplier, t = seconds at 1x for level 1, tk = time multiplier
// pop = population per level, renown = renown base (renown/day at level l = renown * (1 + 0.0925 l^2), so level 20 gives 38x)
// steep = from this level on each level costs a further 15% more (merged buildings, #42)
function B(id, name, cost, max, t, pop, renown, req, desc, extra) {
  var o = { id: id, name: name, cost: cost, k: 1.26, max: max, t: t, tk: 1.2, pop: pop, renown: renown, req: req || {}, desc: desc };
  if (extra) for (var k in extra) o[k] = extra[k];
  return o;
}
var BUILD = {
  main: B('main', 'Great Hall', [75, 35, 60, 20], 20, 2000, 3, 2, {}, 'Speeds up every construction in this village and opens new buildings as it grows.'),
  warehouse: B('warehouse', 'Storehouse', [120, 170, 85, 40], 20, 2000, 1, 1, { main: 2 }, 'Stores timber, clay and iron.', { multi: true }),
  granary: B('granary', 'Granary', [85, 105, 65, 20], 20, 1600, 1, 1, { main: 2 }, 'Stores grain.', { multi: true }),
  cellar: B('cellar', 'Hidden Cellar', [45, 45, 35, 10], 10, 750, 0, 0.5, {}, 'Hides resources from raiders.', { multi: true, notPeople: 'eldwood' }),
  musterField: B('musterField', 'Muster Field', [120, 145, 95, 65], 20, 2000, 1, 1, {}, 'Send troops. Level 10 lets catapults pick targets. Above level 10, each level makes trips longer than 20 fields 10% faster.', { fixed: 39, steep: 11 }),
  marketSquare: B('marketSquare', 'Market', [75, 75, 115, 75], 20, 1800, 4, 3, { main: 4, warehouse: 3 }, 'Merchants carry resources between your villages. One merchant per level, and each level adds 5% to what a merchant carries.', { steep: 11 }),
  barracks: B('barracks', 'Barracks', [220, 145, 240, 120], 20, 2000, 3, 1, { main: 2, musterField: 1 }, 'Trains infantry.'),
  loreHall: B('loreHall', 'Hall of Lore', [210, 150, 95, 40], 20, 2000, 5, 4, { main: 4, barracks: 2 }, 'Researches new troop types.'),
  forgeHall: B('forgeHall', 'Forge', [195, 230, 520, 150], 20, 2000, 4, 2, { main: 6, loreHall: 2 }, 'Upgrades attack and defence of your troops.'),
  stable: B('stable', 'Stables', [240, 150, 215, 105], 20, 2200, 3, 0.5, { main: 3, forgeHall: 3 }, 'Trains cavalry and scouts.'),
  workshop: B('workshop', 'Siege Yard', [480, 525, 550, 325], 20, 3000, 3, 0.5, { main: 8, forgeHall: 5, loreHall: 8 }, 'Builds rams and catapults.'),
  manor: B('manor', 'Manor', [555, 435, 375, 175], 20, 2000, 3, 2, { main: 6 }, 'Trains settler wagons and chiefs. Expansion slots at levels 10 and 20.', { excl: ['throneKeep'] }),
  throneKeep: B('throneKeep', 'Throne Keep', [590, 735, 780, 240], 20, 3000, 3, 2, { main: 12, mootHall: 5 }, 'Makes this village your capital (fields to 20). Expansion slots at 10, 15, 20. Each level also makes the capital\'s buildings 10% sturdier against catapults.', { excl: ['manor'], unique: true, steep: 11 }),
  mootHall: B('mootHall', 'Moot Hall', [1160, 1175, 1220, 635], 20, 4000, 5, 4, { main: 3 }, 'Hold feasts to raise morale above 100.', { steep: 11 }),
  champHall: B('champHall', "Champion's Hall", [7300, 6900, 6450, 2450], 20, 6000, 2, 0, { main: 10, musterField: 5 }, "One per empire. Posts 2 contracts of its own around this village, and each level raises the chance of Legendary (up to +15%) and Dawnspire (up to +5%) contracts.", { unique: true }),
  lodge: B('lodge', 'Workfolk Lodge', [575, 570, 640, 440], 10, 3000, 3, 1, { main: 8, fields: 5 }, 'Workfolk who tend every field: each level adds 2.5% timber, clay and iron and 5% grain.', { steep: 6 }),
  greatStore: B('greatStore', 'Great Storehouse', [695, 735, 470, 190], 20, 9000, 1, 1, { main: 12, warehouse: 15 }, 'Three times a storehouse. Only in a Dawnspire village.', { multi: true, spireOnly: true }),
  greatGranary: B('greatGranary', 'Great Granary', [370, 530, 340, 105], 20, 9000, 1, 1, { main: 12, granary: 15 }, 'Three times a granary. Only in a Dawnspire village.', { multi: true, spireOnly: true }),
  rampartWall: B('rampartWall', 'Stone Rampart', [75, 95, 155, 70], 20, 2000, 0, 1, {}, '+3.5% defence per level, the most of any wall, but rams break it 1.5 times as fast.', { fixed: 40, wallBonus: 1.035, ramMul: 1.5 }),
  dykeWall: B('dykeWall', 'Earthen Dyke', [115, 190, 0, 80], 20, 2000, 0, 1, {}, '+2.5% defence per level. The sturdiest wall: rams do only a quarter of their damage.', { fixed: 40, wallBonus: 1.025, ramMul: 0.25 }),
  thornWall: B('thornWall', 'Thornwall', [170, 90, 85, 55], 20, 2000, 0, 1, {}, '+3% defence per level.', { fixed: 40, wallBonus: 1.03, ramMul: 1 }),
  relicVault: B('relicVault', 'Relic Vault', [2680, 2905, 2505, 1050], 20, 4000, 5, 6, { main: 12, mootHall: 8 }, 'Runs one relic: level 10 for a Small relic, 15 for a Great one and 20 for a Unique one.'),
  deepForge: B('deepForge', 'Deep Forge', [2495, 2165, 3035, 920], 10, 8000, 4, 3, { main: 10, forgeHall: 20 }, 'Stoneborn masterwork forge under the mountain: every Stoneborn unit in your empire gets +1% attack and defence per level.', { capitalOnly: true, unique: true, people: 'stoneborn' }),
  heartTree: B('heartTree', 'Heart Tree', [180, 180, 140, 40], 10, 1500, 0, 1, {}, 'A living tree whose roots hide twice what a cellar hides, +10% more per level. Troops defending this village get +1% defence per level.', { people: 'eldwood' }),
  sunChapel: B('sunChapel', 'Sun Chapel', [1870, 2070, 1590, 230], 20, 3500, 2, 3, { main: 10, mootHall: 5 }, 'Blessed raiders: troops sent out from the capital carry 1% more loot per level.', { capitalOnly: true, unique: true, people: 'highmarch' }),
  dawnspire: B('dawnspire', 'The Dawnspire', [62030, 73195, 70035, 13990], 100, 18000, 1, 0, {}, 'Reach level 100 to win the game.', { fixed: 41, k: 1.0275, tk: 1.012, spireOnly: true })
};
// buildings removed in build 2026-12-10-12 (#26); old saves are converted on load
var REMOVED_BUILD = ['sawmill', 'brickyard', 'ironFoundry', 'grainMill', 'bakery', 'greatBarracks', 'greatStable', 'tradeOffice', 'tournament', 'embassy', 'stonemason', 'brewery', 'trapper', 'horseTrough'];
var FIELD_CP = [0.585, 0.585, 0.585, 0.49]; // renown base per field type, same curve as buildings
var FIELD_BASE = [
  { name: 'Woodcutter', cost: [45, 95, 55, 55], t: 240 },
  { name: 'Clay Pit', cost: [75, 45, 85, 45], t: 240 },
  { name: 'Iron Mine', cost: [95, 85, 35, 55], t: 420 },
  { name: 'Grain Field', cost: [75, 85, 65, 25], t: 180 }
];
// valley distributions: counts of [wood, clay, iron, crop]
var VALLEYS = [
  { d: [4, 4, 4, 6], w: 45 }, { d: [3, 5, 4, 6], w: 5 }, { d: [4, 3, 5, 6], w: 5 }, { d: [5, 4, 3, 6], w: 5 },
  { d: [3, 4, 5, 6], w: 5 }, { d: [4, 5, 3, 6], w: 5 }, { d: [5, 3, 4, 6], w: 5 },
  { d: [4, 4, 3, 7], w: 4 }, { d: [3, 4, 4, 7], w: 4 }, { d: [4, 3, 4, 7], w: 4 },
  { d: [3, 3, 3, 9], w: 9 }, { d: [1, 1, 1, 15], w: 4 }
];
// renown needed for village n: 540 x (n-1)^2.29 rounded to 100 (village 2 = 500, 3 = 2,600, 4 = 6,700, 10 = 82,700).
// Scaled for a 3x realm (Efraim, build 2026-12-11-02): renown production stays x SPEED, the needs are a third of a 1x realm.
var RENOWN_NEEDED = (function () { var a = [0, 0]; for (var n = 2; n <= 13; n++) a.push(Math.round(540 * Math.pow(n - 1, 2.29) / 100) * 100); return a; })();
// Feasts (Efraim, Dec 13): a feast raises the realm's morale; it no longer gives Honour. Only feasts can push morale above 100.
// Philosophy (+2% a level) and the Heartsong Harp make feasts give more. One feast at a time per village.
var FEAST_KINDS = {
  small: { name: 'Small feast', cost: [5800, 5400, 5300, 2100], hours: 40, morale: 25, th: 1 },
  great: { name: 'Great feast', cost: [27500, 28500, 28000, 9500], hours: 108, morale: 60, th: 10 }
};
// ---------- Honour, Charters and morale (Efraim, Dec 13) ----------
// Honour is earned by deeds (quests, contracts, monster and Ashen kills) and SPENT on a Charter for each new village.
// Charter for village n: CHARTER_K x (n-1)^0.9 rounded to 10 (Dec 13 sim fit: village 2 = 500, 10 = 3,610, 20 = 7,080, 40 = 13,520).
var CHARTER_K = 500, CHARTER_P = 0.9;
function charterBase(n) { return n < 2 ? 0 : Math.round(CHARTER_K * Math.pow(n - 1, CHARTER_P) / 10) * 10; }
var MORALE_START = 100, MORALE_SOFT = 100, MORALE_MAX = 200, MORALE_RELIC = 150;
var MORALE_REGEN = 2;       // per hour while below 100
var MORALE_FADE = 10;       // per day while above 100
var MORALE_HIT = 5, MORALE_HIT_DAY = 30; // a lost fight against hordes or the Ashen; at most 30 a day
var BANNER_HOURS = 6;       // a planted banner must be held this long to take the village

// champion items (Efraim, Dec 16: our own original set): v = value per tier (1..3); Runeforged (4) = Masterwork x1.4
// slots: weapon, armour, cloak, two keepsakes (never two of the same kind), mount
var ITEMS = {
  wBlade: { slot: 'weapon', kind: 'blade', v: [10, 15, 20], d: function (x) { return '+' + x + '% champion strength in contract and patch fights'; } },
  wHeavy: { slot: 'weapon', kind: 'heavy', v: [10, 15, 20], d: function (x) { return '+' + x + '% attack against the Ashen Host for the army he leads'; } },
  wPole: { slot: 'weapon', kind: 'pole', v: [3, 4, 5], d: function (x) { return '+' + x + '% attack for the army he leads'; } },
  wHunt: { slot: 'weapon', kind: 'hunt', v: [15, 25, 35], d: function (x) { return '+' + x + '% monster bounty and Honour from monster kills'; } },
  arGambeson: { slot: 'armour', name: 'Quilted Gambeson', v: [10, 15, 20], d: function (x) { return '+' + x + ' health per day'; } },
  arBrig: { slot: 'armour', name: 'Brigandine', v: [15, 25, 35], d: function (x) { return 'Loses ' + x + '% less health on contracts and kobold patches'; } },
  arPlate: { slot: 'armour', name: 'Plate Harness', v: [500, 1000, 1500], d: function (x) { return '+' + x + ' fighting strength'; } },
  clRider: { slot: 'cloak', name: 'Rider\'s Cloak', v: [10, 15, 20], d: function (x) { return 'Rides ' + x + '% faster to and from contracts'; } },
  clSurvey: { slot: 'cloak', name: 'Surveyor\'s Mantle', v: [20, 30, 40], d: function (x) { return 'Clearing land takes ' + x + '% less time; outposts cost ' + Math.round(x / 2) + '% less Honour'; } },
  clHerald: { slot: 'cloak', name: 'Herald\'s Tabard', v: [10, 15, 20], d: function (x) { return 'Troops guarding a banner he planted get +' + x + '% defence'; } },
  kLaurel: { slot: 'keep', name: 'Victor\'s Laurel', v: [5, 10, 15], d: function (x) { return '+' + x + '% Honour from contracts'; } },
  kJournal: { slot: 'keep', name: 'Campaign Journal', v: [10, 15, 20], d: function (x) { return '+' + x + '% champion experience'; } },
  kGoblet: { slot: 'keep', name: 'Feast Goblet', v: [5, 10, 15], d: function (x) { return 'Feasts give ' + x + '% more morale'; } },
  kQuill: { slot: 'keep', name: 'Lorekeeper\'s Quill', v: [5, 10, 15], d: function (x) { return x + '% chance of a Lore Book page on danger-2 contracts'; } },
  kPlumb: { slot: 'keep', name: 'Mason\'s Plumb Line', v: [0.5, 1, 1.5], d: function (x) { return '+' + x + '% chance a contract is a Dawnspire contract (once the Ashen wake)'; } },
  kWarden: { slot: 'keep', name: 'Warden\'s Seal', v: [5, 10, 15], d: function (x) { return 'Troops defending your Dawnspire against the Ashen get +' + x + '% defence'; } },
  horse: { slot: 'horse', name: 'Horse', v: [14, 17, 20], d: function (x) { return 'Champion rides at ' + x + ' fields per hour'; } }
};
var WEAPON_STR = [300, 600, 900]; // every weapon also adds this much fighting strength
var ITEM_TIER = ['', 'Small', 'Fine', 'Masterwork', 'Runeforged']; // Runeforged: Stoneborn only, after their Dawnspire reaches level 80
var HORSE_NAMES = ['', 'Palfrey', 'Courser', 'Destrier'];
// each people rides its own mount: Highmarch horses, Stoneborn mountain goats, Eldwood stags
var MOUNT_NAMES = { highmarch: HORSE_NAMES, stoneborn: ['', 'Mountain Goat', 'Ram Goat', 'Iron-horned Goat', 'Runeforged Goat'], eldwood: ['', 'Young Stag', 'Swift Stag', 'Great Stag'] };
// every people has all four weapon kinds in its own style: [name, picture]
var WEAPONS = {
  highmarch: { wBlade: ['Longsword', 'longsword'], wHeavy: ['War Mace', 'mace'], wPole: ['Halberd', 'halberd'], wHunt: ['Crossbow', 'crossbow'] },
  stoneborn: { wBlade: ['Broad Seax', 'seax'], wHeavy: ['Warhammer', 'hammer'], wPole: ['Pike', 'pike'], wHunt: ['Throwing Axes', 'axe'] },
  eldwood: { wBlade: ['Leaf-bladed Sword', 'sword'], wHeavy: ['Thorn Maul', 'club'], wPole: ['Glaive', 'glaive'], wHunt: ['Longbow', 'bow'] }
};
var SLOTS = [['weapon', 'Weapon'], ['armour', 'Armour'], ['cloak', 'Cloak'], ['keep1', 'Keepsake'], ['keep2', 'Keepsake'], ['horse', 'Mount']];
var CONSUMABLES = {
  dressing: { name: 'Field Dressings', d: 'Heals 1% health each.' },
  snare: { name: 'Beast Snare', d: 'Catches one wildland monster each when the champion attacks a wildland; caught monsters guard the village.' },
  orders: { name: 'Sealed Orders', d: 'Raises one Common contract on the board to Rare, or a Rare one to Epic.' },
  kit: { name: 'Barber-Surgeon\'s Kit', d: 'Halves the time left on a revive.' },
  manual: { name: 'Old Master\'s Manual', d: 'Returns all attribute points so you can spend them again (skills stay).' }
};

// Relics (Efraim, Dec 13): found in parts on Legendary contracts, never taken from the Ashen.
// 1 part = Small (its village only, full strength), 2 = Great (whole empire, 60%), 3 = Unique (whole empire, 120%, own name).
// A relic works while it sits in a Relic Vault of high enough level (10 / 15 / 20) and the realm's morale is above 150.
// base = the Small relic's effect; up = true raises a value, false lowers it.
var RELIC_TYPES = {
  horn: { name: 'Stormstride Horn', uniq: 'The Horn of the First Gale', base: 1, up: true, d: function (x) { return 'Troops march ' + (Math.round(x * 100) / 100) + 'x as fast'; } },
  drum: { name: "Drillmaster's Drum", uniq: 'The Drum of a Thousand Marches', base: 0.5, up: false, d: function (x) { return 'Troops train ' + Math.round((1 - x) * 100) + '% faster'; } },
  moon: { name: "Hunter's Moon", uniq: 'The Blood Moon of Greyfen', base: 0.5, up: true, d: function (x) { return '+' + Math.round((x - 1) * 100) + '% Honour and bounty from monsters'; } },
  oath: { name: 'Oathstone', uniq: 'The Stone of the First Oaths', base: 0, up: true, d: function (x, sz) { return '+' + [0, 2, 1, 2][sz] + ' contract slots' + (sz === 3 ? ' and +20% contract rewards' : ''); } },
  harp: { name: 'Heartsong Harp', uniq: 'The Harp of the Long Night', base: 0.5, up: true, d: function (x) { return 'Feasts give ' + Math.round((x - 1) * 100) + '% more morale and morale fades slower'; } },
  seal: { name: "Founder's Seal", uniq: 'The Seal of the First Crown', base: 0.25, up: false, d: function (x) { return 'Charters cost ' + Math.round((1 - x) * 100) + '% less Honour'; } },
  storage: { name: "Stonewright's Codex", uniq: 'The Codex of the Deep Halls', base: 0.2, up: true, d: function (x, sz) { return 'Lets ' + (sz === 1 ? 'its village' : 'every village') + ' build the Great Storehouse and Great Granary' + (sz === 3 ? ', and all storage holds 20% more' : ''); } },
  crest: { name: "Champion's Crest", uniq: 'The Crest of the Undying', base: 0.5, up: true, d: function (x) { return 'Champion gains ' + Math.round((x - 1) * 100) + '% more experience and revives ' + Math.round((1 - 1 / x) * 100) + '% faster'; } }
};
var RELIC_STR = [0, 1, 0.6, 1.2];               // strength by parts: Small, Great, Unique
var RELIC_PART = ['', 'Small', 'Great', 'Unique'];
var RELIC_VAULT = [0, 10, 15, 20];              // Relic Vault level a relic of that many parts needs
var RELIC_SCOPE = ['', 'its village', 'the whole empire', 'the whole empire'];

var MEAD = { cost: [12000, 8000, 10000, 16000], hours: 72 };

// ===== lore: one short line for every unit, building and relic =====
var LORE = {
  hm1: 'The first wall of the Highmarch is a line of shields.', hm2: 'Sworn to the citadel gates; they have never yielded one.', hm3: 'Oathbound riders who strike first and ask later.',
  hm4: 'Fast riders who read the land like a letter.', hm5: 'Their charge is a single gleaming line of steel.', hm6: 'Knights in sun-gilded armour, last heirs of the Old Kings.',
  hm7: 'An iron-capped trunk swung by twenty strong arms.', hm8: 'Hurls pots of burning pitch over any wall.', hm9: 'Speaks with the authority of the Crown; towns listen.', hm10: 'Families carrying the Highmarch banner to new land.',
  sb1: 'Clan youths with heavy cudgels and lighter purses.', sb2: 'Long pikes planted in stone ground do not move.', sb3: 'Thanes swear by their axes, and their axes keep the oath.',
  sb4: 'Lantern-bearers who know every tunnel under the hills.', sb5: 'Mountain goats climb where no horse dares.', sb6: 'Iron-plated riders on iron-horned goats.',
  sb7: 'A log, a bronze cap and a clan song to keep time.', sb8: 'Throws boulders the size of a clan elder.', sb9: 'Grey-bearded elders whose word binds a whole clan.', sb10: 'Clanfolk who carry their forge fire to a new hall.',
  ew1: 'Spears of thornwood, hardened in the sacred groves.', ew2: 'Twin-bladed glaives that dance between the trees.', ew3: 'Stag riders who leave no tracks and miss nothing.',
  ew4: 'Mounted archers who strike like a summer storm.', ew5: 'Keepers of the old groves who heal as they ride.', ew6: 'The pride of the Eldwood, lances lowered and antlers high.',
  ew7: 'A root-wrapped ram grown, not built.', ew8: 'A great counterweight engine made of living wood.', ew9: 'They remember every oath ever spoken in the Eldwood.', ew10: 'Wanderers who plant a seedling where they settle.',
  ax1: 'Soot-scarred orcs who hold a wall of spears and never sing.', ax2: 'Hooked blades for hooking loot; Cleavers raid first and ask nothing.', ax3: 'Ogres bred for the heaviest forge work, now wrapped in the iron they once hauled.', ax4: 'Orc outriders on steppe ponies, each with a hooded gloomwing that flies the report home by dusk.',
  ax5: 'Orcs on ash rhinos that charge through fences, walls and anyone behind them.', ax6: 'The Ashen King\'s own orc riders, in soot-black plate on bog wyrms broken to the saddle.', ax7: 'A two-headed giant ogre. Both heads are hungry, and they argue only about who eats first.', ax8: 'Orc crews hurl molten slag that eats through stone.', ax9: 'An iron-snouted ram on chains, swung by a dozen orcs to the beat of a war drum.', ax10: 'The ogre overlord who wears the broken crowns of the kings who once chained his kind. He flies to war on a scarred wyvern, and he cannot die while one Ashen stronghold stands.',
  mo1: 'Small, sly and armed with stolen spears.', mo2: 'Spins its webs between the old ruins.', mo3: 'A wingless wyrm that sleeps in the bog until something steps too close.', mo4: 'A shrieking cloud of leathery wings at dusk.',
  mo5: 'Tusked, scarred and always angry.', mo6: 'Hounds that hunt among old graves, eyes like coals.', mo7: 'Moss grows on its back; it has not moved in years, until it does.', mo8: 'Its stare turns the brave to stone-cold fear.',
  mo9: 'A shadow with claws that never makes a sound.', mo10: 'A young dragon-kin of the high peaks; the rarest prize of the wildlands.',
  main: 'Where the village lord sits and every plan begins.', warehouse: 'Timber, clay and iron, stacked to the rafters.', granary: 'Grain for the long winters and longer sieges.',
  cellar: 'A secret cellar no raider has ever found.', musterField: 'Where banners gather before a march.', marketSquare: 'Merchants, gossip and a fair price, mostly.',
  barracks: 'The sound of drills from dawn until dusk.', loreHall: 'Scholars copy the old war-books of the Old Kings.', forgeHall: 'The anvil rings all night before a war.',
  stable: 'Mounts are fed, shod and readied here.', workshop: 'Rams and engines take shape among the sawdust.', manor: 'Home of the village steward.',
  throneKeep: 'A seat of power fit for a ruler.', mootHall: 'Feasts, songs and the telling of old tales.', champHall: 'Your champion rests here between quests.',
  sawmill: 'Turns rough trunks into straight timber.', brickyard: 'Kilns that never go cold.', ironFoundry: 'Ore goes in grey and comes out shining.',
  grainMill: 'The great stones grind day and night.', bakery: 'Warm bread keeps an army marching.', greatStore: 'Built to feed the raising of the Dawnspire.',
  greatGranary: 'Grain enough for an age.', rampartWall: 'Pale stone walls that have never fallen.', dykeWall: 'Earth and stone heaped by a hundred clans.',
  thornWall: 'A living wall of thorns that grows back.', embassy: 'Envoys from far realms wait here.', tournament: 'Troops train for long marches here.',
  relicVault: 'A vault built to hold the Crown Relics.', tradeOffice: 'The guild that rules every road.', greatBarracks: 'A second barracks for a greater war.',
  greatStable: 'Stables for a kingdom\'s riders.', stonemason: 'Masons who make the capital stronger every year.', brewery: 'Clan mead, strong enough to start a war.',
  trapper: 'Snares hidden among the roots.', horseTrough: 'The finest bloodlines of the Highmarch.', dawnspire: 'A tower of light that will seal the Ash forever.',
  lodge: 'Woodcutters, potters, smelters and millers share one long table here.', deepForge: 'Fires deep under the mountain, hot enough to wake old runes.', heartTree: 'The oldest tree of the grove keeps the village\'s secrets in its roots.', sunChapel: 'Riders kneel here before the dawn and ride out blessed.',
  architect: 'The seal of the first master builder.', boots: 'Boots that carried a king across the realm in a night.', eyes: 'A lantern that shows what is hidden.',
  diet: 'It never runs dry.', trainer: 'Soldiers who rally to it fight like veterans.', storage: 'Plans for storehouses vast enough for the Dawnspire.',
  confusion: 'A mist that hides every cellar.', fool: 'Nobody knows which way it will land.'
};

// ===== champion skill tree: 1 point every 5 levels, 4 branches x 5 skills x 3 ranks =====
// The last skill of a branch needs 6 points spent in that branch. Skills never touch a people's own champion bonus.
var SKILL_BRANCHES = [
  { id: 'reaver', name: 'Reaver', d: 'Raiding and plunder', skills: [
    { id: 'plunder', name: 'Plunder', d: function (r) { return '+' + 5 * r + '% carry on raids'; } },
    { id: 'swift', name: 'Swift Raids', d: function (r) { return 'Raids march ' + 5 * r + '% faster'; } },
    { id: 'scavenger', name: 'Scavenger', d: function (r) { return '+' + 5 * r + '% resources from defeated monsters'; } },
    { id: 'tamer', name: 'Beast Tamer', d: function (r) { return 'Each cage holds ' + (1 + r) + ' monsters'; } },
    { id: 'pillage', name: 'Pillage', d: function (r) { return '+' + 10 * r + '% carry against the Ashen Host'; }, cap: true }] },
  { id: 'warlord', name: 'Warlord', d: 'Battle', skills: [
    { id: 'battleCry', name: 'Battle Cry', d: function (r) { return '+' + 2 * r + '% attack for armies with the champion'; } },
    { id: 'shieldWall', name: 'Shield Wall', d: function (r) { return '+' + 2 * r + '% defence where the champion stays'; } },
    { id: 'veteran', name: 'Veteran', d: function (r) { return '+' + 10 * r + '% experience from battles'; } },
    { id: 'siege', name: 'Siegemaster', d: function (r) { return '+' + 5 * r + '% ram and catapult damage'; } },
    { id: 'ashbane', name: 'Ashbane', d: function (r) { return '+' + 5 * r + '% attack against the Ashen Host'; }, cap: true }] },
  { id: 'steward', name: 'Steward', d: 'Economy', skills: [
    { id: 'harvest', name: 'Harvest', d: function (r) { return '+' + r + '% production where the champion stays'; } },
    { id: 'builder', name: 'Master Builder', d: function (r) { return '-' + 2 * r + '% build time where the champion stays'; } },
    { id: 'trader', name: 'Trader', d: function (r) { return '+' + 10 * r + '% merchant carry'; } },
    { id: 'feast', name: 'Feastmaster', d: function (r) { return 'Morale fades ' + 5 * r + '% slower'; } },
    { id: 'provisioner', name: 'Provisioner', d: function (r) { return '-' + 3 * r + '% troop grain upkeep'; }, cap: true }] },
  { id: 'wayfarer', name: 'Wayfarer', d: 'Contracts', skills: [
    { id: 'secondWind', name: 'Second Wind', d: function (r) { return 'Reviving takes ' + 10 * r + '% less time'; } },
    { id: 'fortune', name: 'Fortune', d: function (r) { return '+' + 10 * r + '% contract rewards'; } },
    { id: 'mender', name: 'Mender', d: function (r) { return '+' + 5 * r + ' health per day'; } },
    { id: 'treasure', name: 'Treasure Hunter', d: function (r) { return '+' + 10 * r + '% lucky item finds on contracts'; } },
    { id: 'relicSeeker', name: 'Relic Seeker', d: function (r) { return '+' + r + '% chance of Legendary contracts'; }, cap: true }] }
];
var SKILL_MAX = 3, SKILL_CAP_NEED = 6, SKILL_EVERY = 20, SKILL_START = 100; // skill points: at champion level 100 and every 20 after, kept between games
