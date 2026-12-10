// ===== Aldvaren: Age of Crowns — static game data =====
var SPEED = 3;          // economy speed (3x server)
var TROOP_SPEED = 2;    // troop movement multiplier (3x servers run 2x troops)
var MAP_R = 100;        // map is -100..100 on both axes (201 x 201)
var PROTECTION_HOURS = 72;
var RES = ['wood', 'clay', 'iron', 'crop'];
var RES_NAME = ['Timber', 'Clay', 'Iron', 'Grain'];

// Aldvaren's own tables. Field output per hour at 1x: each level adds about 30% more than the last.
var FIELD_PROD = [4, 8, 14, 22, 33, 48, 68, 95, 130, 180, 245, 330, 440, 580, 760, 990, 1280, 1650, 2120, 2720, 3480];
// storage: 1,000 x 1.245^level, rounded to 100 (800 with no storehouse)
var STORE_CAP = (function () { var a = [800]; for (var l = 1; l <= 20; l++) a.push(Math.round(1000 * Math.pow(1.245, l) / 100) * 100); return a; })();
// hidden cellar: 120 per level plus 8 x level squared, rounded to 10
var CRANNY_CAP = (function () { var a = [0]; for (var l = 1; l <= 10; l++) a.push(Math.round((120 * l + 8 * l * l) / 10) * 10); return a; })();
var FIELD_K = 1.58, FIELD_TK = 1.55, FIELD_TK2 = 1.28; // field cost growth, time growth to level 10, time growth after

// unit: a=attack, di=def vs infantry, dc=def vs cavalry, sp=speed (fields/h at 1x), cap=carry,
// cost, up=upkeep, t=train seconds at 1x, b=building, k=kind, req=research prerequisites
function U(id, name, a, di, dc, sp, cap, cost, up, t, b, k, req) {
  return { id: id, name: name, a: a, di: di, dc: dc, sp: sp, cap: cap, cost: cost, up: up, t: t, b: b, k: k, req: req || null };
}
// prodMul: income, forgeMul: how much each Forge level counts, mightPerPoint: champion fighting strength per Might point
// champ: the people's own champion bonus (never touched by skills)
var TRIBES = {
  romans: {
    name: 'The Highmarch', wall: 'cityWall', merchantCap: 650, merchantSpeed: 17, mightPerPoint: 100, loyaltyHit: [22, 28], prodMul: 1.1, forgeMul: 1,
    champ: 'might', champText: 'Royal Blood: the champion gains 100 fighting strength per Might point (others gain 80).',
    blurb: 'The best raiders. Three strong cavalry for attack, infantry to hold the walls. Rich lands (+10% income) but expensive troops. The Stone Rampart gives the most defence (+3.5% a level) but rams break it easily.',
    units: [
      U('r1', 'Shieldwarden', 55, 45, 40, 6, 45, [120, 100, 150, 40], 1, 1500, 'barracks', 'inf'),
      U('r2', 'Citadel Guard', 20, 70, 60, 5, 20, [115, 135, 165, 60], 1, 1650, 'barracks', 'inf', { academy: 1, smithy: 1 }),
      U('r3', 'Bladesworn Rider', 165, 30, 25, 15, 110, [400, 320, 300, 90], 2, 2300, 'stable', 'cav', { academy: 5, stable: 3 }),
      U('r4', 'Outrider', 0, 20, 15, 17, 0, [160, 180, 30, 40], 2, 1400, 'stable', 'scout', { academy: 5, stable: 1 }),
      U('r5', 'Lance Knight', 210, 45, 40, 14, 130, [560, 440, 330, 100], 3, 2900, 'stable', 'cav', { academy: 5, stable: 5 }),
      U('r6', 'Knight of the Sun', 270, 70, 80, 11, 100, [650, 720, 900, 200], 4, 3700, 'stable', 'cav', { academy: 15, stable: 10 }),
      U('r7', 'Iron Ram', 65, 30, 70, 4, 0, [1000, 420, 560, 80], 3, 4800, 'workshop', 'ram', { academy: 10, workshop: 1 }),
      U('r8', 'Flame Engine', 80, 55, 10, 3, 0, [1080, 1500, 680, 100], 6, 9200, 'workshop', 'cat', { academy: 15, workshop: 10 }),
      U('r9', 'Herald of the Crown', 50, 40, 30, 4, 0, [34000, 30500, 50000, 42000], 5, 92000, 'residence', 'chief', { academy: 20, rally: 10 }),
      U('r10', 'Settler', 0, 80, 80, 5, 3000, [5200, 4800, 6500, 5000], 1, 28000, 'residence', 'settler')
    ]
  },
  teutons: {
    name: 'Stoneborn Clans', wall: 'earthWall', merchantCap: 800, merchantSpeed: 13, mightPerPoint: 80, loyaltyHit: [20, 24], prodMul: 0.9, forgeMul: 1.5,
    champ: 'smith', champText: 'Dwarf-forged: armour, shields and weapons give the champion 20% more. Once their Dawnspire reaches level 80, adventures can also bring Runeforged items.',
    blurb: 'Dwarven clans. The strongest Forge (every level counts 1.5 times), cheap troops, but poorer lands (-10% income). The Earthen Dyke gives medium defence (+2.5% a level) and is the hardest wall to ram.',
    units: [
      U('t1', 'Cudgeler', 40, 20, 10, 6, 40, [80, 65, 40, 35], 1, 750, 'barracks', 'inf'),
      U('t2', 'Pikeward', 15, 40, 65, 6, 35, [120, 65, 75, 35], 1, 1150, 'barracks', 'inf', { barracks: 3, academy: 1 }),
      U('t3', 'Axe Thane', 70, 35, 30, 6, 45, [115, 105, 150, 60], 1, 1250, 'barracks', 'inf', { academy: 3, smithy: 1 }),
      U('t4', 'Tunnel Scout', 0, 15, 10, 9, 0, [135, 90, 45, 45], 1, 1150, 'barracks', 'scout', { academy: 1, main: 5 }),
      U('t5', 'Crag Rider', 155, 105, 50, 12, 100, [320, 230, 250, 65], 2, 2500, 'stable', 'cav', { academy: 5, stable: 3 }),
      U('t6', 'Ironclad Rider', 250, 55, 80, 11, 75, [390, 440, 410, 70], 3, 3000, 'stable', 'cav', { academy: 15, stable: 10 }),
      U('t7', 'Battering Ram', 70, 35, 75, 3, 0, [850, 260, 300, 60], 3, 4300, 'workshop', 'ram', { academy: 10, workshop: 1 }),
      U('t8', 'Stone Thrower', 60, 60, 10, 3, 0, [780, 1020, 510, 55], 6, 9200, 'workshop', 'cat', { academy: 15, workshop: 10 }),
      U('t9', 'Clan Elder', 40, 60, 40, 4, 0, [30000, 22500, 21500, 23000], 4, 72000, 'residence', 'chief', { academy: 20, rally: 5 }),
      U('t10', 'Settler', 10, 80, 80, 5, 3000, [4900, 3800, 3900, 4400], 1, 30000, 'residence', 'settler')
    ]
  },
  gauls: {
    name: 'Eldwood Kin', wall: 'palisade', merchantCap: 600, merchantSpeed: 22, mightPerPoint: 80, loyaltyHit: [20, 25], prodMul: 1.1, forgeMul: 1,
    champ: 'stag', champText: 'Swift Stag: a mounted champion rides 3 fields an hour faster, and reviving costs 10% less.',
    blurb: 'The elves of the deep woods. The fastest infantry and cavalry, rich lands (+10% income) and strong defence, but only middling attack. The Thornwall gives +3% defence a level.',
    units: [
      U('g1', 'Thornguard', 20, 45, 55, 8, 35, [105, 125, 60, 35], 1, 1050, 'barracks', 'inf'),
      U('g2', 'Glade Blade', 60, 35, 25, 8, 45, [140, 150, 180, 60], 1, 1400, 'barracks', 'inf', { academy: 3, smithy: 1 }),
      U('g3', 'Wayfinder', 0, 20, 10, 19, 0, [165, 145, 25, 40], 2, 1350, 'stable', 'scout', { academy: 5, stable: 1 }),
      U('g4', 'Storm Rider', 140, 20, 30, 20, 70, [320, 400, 210, 60], 2, 2450, 'stable', 'cav', { academy: 5, stable: 3 }),
      U('g5', 'Grove Warden', 110, 100, 100, 17, 35, [350, 320, 290, 110], 2, 2600, 'stable', 'cav', { academy: 5, stable: 5 }),
      U('g6', 'Stag Knight', 210, 70, 150, 15, 60, [480, 580, 640, 160], 3, 3150, 'stable', 'cav', { academy: 15, stable: 10 }),
      U('g7', 'Root Ram', 50, 35, 100, 4, 0, [920, 540, 340, 75], 3, 5000, 'workshop', 'ram', { academy: 10, workshop: 1 }),
      U('g8', 'Trebuchet', 70, 50, 10, 3, 0, [950, 1400, 640, 90], 6, 9200, 'workshop', 'cat', { academy: 15, workshop: 10 }),
      U('g9', 'Lorekeeper', 40, 50, 50, 5, 0, [31000, 43000, 30500, 36000], 4, 88000, 'residence', 'chief', { academy: 20, rally: 10 }),
      U('g10', 'Settler', 0, 80, 80, 5, 3000, [4300, 5300, 4100, 3800], 1, 23000, 'residence', 'settler')
    ]
  }
};

var NATAR_UNITS = [
  U('n1', 'Ash Pikeman', 20, 35, 50, 6, 0, [0, 0, 0, 0], 1, 0, null, 'inf'),
  U('n2', 'Cinderblade', 65, 30, 10, 7, 0, [0, 0, 0, 0], 1, 0, null, 'inf'),
  U('n3', 'Hollow Guard', 100, 90, 75, 6, 0, [0, 0, 0, 0], 1, 0, null, 'inf'),
  U('n4', 'Carrion Crows', 0, 10, 0, 25, 0, [0, 0, 0, 0], 1, 0, null, 'scout'),
  U('n5', 'Dire Wolf Rider', 155, 80, 50, 14, 0, [0, 0, 0, 0], 2, 0, null, 'cav'),
  U('n6', 'Ashen Knight', 170, 140, 80, 12, 0, [0, 0, 0, 0], 3, 0, null, 'cav'),
  U('n7', 'War Mammoth', 250, 120, 150, 5, 0, [0, 0, 0, 0], 4, 0, null, 'cav'),
  U('n8', 'Ballista', 60, 45, 10, 3, 0, [0, 0, 0, 0], 5, 0, null, 'cat')
];
// wildland monsters: our own numbers. Mixed basic troops with Forge upgrades can clear all of them except the Wyvern.
var ANIMALS = [
  U('a1', 'Kobold', 12, 22, 18, 20, 0, [0, 0, 0, 0], 1, 0, null, 'inf'),
  U('a2', 'Great Spider', 22, 38, 32, 20, 0, [0, 0, 0, 0], 1, 0, null, 'inf'),
  U('a3', 'Bog Wyrm', 55, 45, 55, 20, 0, [0, 0, 0, 0], 1, 0, null, 'inf'),
  U('a4', 'Gloomwing', 75, 60, 55, 20, 0, [0, 0, 0, 0], 1, 0, null, 'inf'),
  U('a5', 'Dire Boar', 45, 75, 40, 20, 0, [0, 0, 0, 0], 2, 0, null, 'inf'),
  U('a6', 'Grave Hound', 95, 85, 75, 20, 0, [0, 0, 0, 0], 2, 0, null, 'inf'),
  U('a7', 'Moss Troll', 230, 150, 190, 20, 0, [0, 0, 0, 0], 3, 0, null, 'inf'),
  U('a8', 'Basilisk', 400, 250, 210, 20, 0, [0, 0, 0, 0], 3, 0, null, 'inf'),
  U('a9', 'Shadow Stalker', 210, 180, 240, 20, 0, [0, 0, 0, 0], 3, 0, null, 'inf'),
  U('a10', 'Wyvern', 700, 900, 900, 20, 0, [0, 0, 0, 0], 5, 0, null, 'inf')
];
var UNIT = {};
(function () {
  for (var tr in TRIBES) TRIBES[tr].units.forEach(function (u) { u.tribe = tr; UNIT[u.id] = u; });
  NATAR_UNITS.forEach(function (u) { u.tribe = 'natars'; UNIT[u.id] = u; });
  ANIMALS.forEach(function (u) { u.tribe = 'nature'; UNIT[u.id] = u; });
})();

// oasis types: bonus = array of [resIndex, percent]; monsters = spawn table ids with weights
var OASIS_TYPES = {
  w25: { name: 'Timber +25%', bonus: [[0, 25]], animals: ['a5', 'a6', 'a7'] },
  w25c: { name: 'Timber +25%, Grain +25%', bonus: [[0, 25], [3, 25]], animals: ['a5', 'a6', 'a7'] },
  c25: { name: 'Clay +25%', bonus: [[1, 25]], animals: ['a1', 'a2', 'a5'] },
  c25c: { name: 'Clay +25%, Grain +25%', bonus: [[1, 25], [3, 25]], animals: ['a1', 'a2', 'a5'] },
  i25: { name: 'Iron +25%', bonus: [[2, 25]], animals: ['a1', 'a2', 'a4'] },
  i25c: { name: 'Iron +25%, Grain +25%', bonus: [[2, 25], [3, 25]], animals: ['a1', 'a2', 'a4'] },
  k25: { name: 'Grain +25%', bonus: [[3, 25]], animals: ['a1', 'a3', 'a7', 'a9'] },
  k50: { name: 'Grain +50%', bonus: [[3, 50]], animals: ['a1', 'a3', 'a9', 'a8'] }
};

// buildings: cost at level 1, k = cost multiplier, t = seconds at 1x for level 1, tk = time multiplier
// pop = population per level, cp = culture base, req = prerequisites
function B(id, name, cost, max, t, pop, cp, req, desc, extra) {
  var o = { id: id, name: name, cost: cost, k: 1.26, max: max, t: t, tk: 1.2, pop: pop, cp: cp, req: req || {}, desc: desc };
  if (extra) for (var k in extra) o[k] = extra[k];
  return o;
}
var BUILD = {
  main: B('main', 'Great Hall', [70, 40, 60, 20], 20, 2000, 2, 2, {}, 'Speeds up every construction in this village.'),
  warehouse: B('warehouse', 'Storehouse', [130, 160, 90, 40], 20, 2000, 1, 1, { main: 1 }, 'Stores timber, clay and iron.', { multi: true }),
  granary: B('granary', 'Granary', [80, 100, 70, 20], 20, 1600, 1, 1, { main: 1 }, 'Stores grain.', { multi: true }),
  cranny: B('cranny', 'Hidden Cellar', [40, 50, 30, 10], 10, 750, 0, 1, {}, 'Hides resources from raiders.', { multi: true }),
  rally: B('rally', 'Muster Field', [110, 160, 90, 70], 20, 2000, 1, 1, {}, 'Send troops. Level 10 lets catapults pick targets.', { fixed: 39 }),
  marketplace: B('marketplace', 'Market', [80, 70, 120, 70], 20, 1800, 4, 3, { main: 3, warehouse: 1, granary: 1 }, 'Merchants carry resources between your villages. One merchant per level.'),
  barracks: B('barracks', 'Barracks', [210, 140, 260, 120], 20, 2000, 4, 1, { main: 3, rally: 1 }, 'Trains infantry.'),
  academy: B('academy', 'Hall of Lore', [220, 160, 90, 40], 20, 2000, 4, 4, { main: 3, barracks: 3 }, 'Researches new troop types.'),
  smithy: B('smithy', 'Forge', [180, 250, 500, 160], 20, 2000, 4, 2, { main: 3, academy: 1 }, 'Upgrades attack and defence of your troops.'),
  stable: B('stable', 'Stables', [260, 140, 220, 100], 20, 2200, 5, 2, { academy: 5, smithy: 3 }, 'Trains cavalry and scouts.'),
  workshop: B('workshop', 'Siege Yard', [460, 510, 600, 320], 20, 3000, 3, 4, { academy: 10, main: 5 }, 'Builds rams and catapults.'),
  residence: B('residence', 'Manor', [580, 460, 350, 180], 20, 2000, 1, 2, { main: 5 }, 'Trains settlers and chiefs. Expansion slots at levels 10 and 20.', { excl: ['palace'] }),
  palace: B('palace', 'Throne Keep', [550, 800, 750, 250], 20, 3000, 1, 5, { main: 5, embassy: 1 }, 'Makes this village your capital (fields to 20). Expansion slots at 10, 15, 20.', { excl: ['residence'], unique: true }),
  townhall: B('townhall', 'Moot Hall', [1250, 1110, 1260, 600], 20, 4000, 4, 5, { main: 10, academy: 10 }, 'Hold feasts for renown.'),
  heroMansion: B('heroMansion', "Champion's Hall", [700, 670, 700, 240], 20, 2300, 2, 2, { main: 3, rally: 1 }, 'Revives your champion. Annex wildlands at levels 10, 15 and 20.'),
  sawmill: B('sawmill', 'Sawmill', [520, 380, 290, 90], 5, 3000, 4, 1, { main: 5, field0: 10 }, '+5% timber per level.'),
  brickyard: B('brickyard', 'Brickyard', [440, 480, 320, 50], 5, 2240, 3, 1, { main: 5, field1: 10 }, '+5% clay per level.'),
  ironFoundry: B('ironFoundry', 'Smeltery', [200, 450, 510, 120], 5, 3200, 6, 1, { main: 5, field2: 10 }, '+5% iron per level.'),
  grainMill: B('grainMill', 'Grain Mill', [500, 440, 380, 1240], 5, 1840, 3, 1, { field3: 5 }, '+5% grain per level.'),
  bakery: B('bakery', 'Bakery', [1200, 1480, 870, 1600], 5, 3200, 4, 1, { main: 5, field3: 10, grainMill: 5 }, 'Another +5% grain per level.'),
  greatWarehouse: B('greatWarehouse', 'Great Storehouse', [650, 800, 450, 200], 20, 9000, 1, 1, { main: 10 }, 'Three times a storehouse. Only in a Dawnspire village.', { multi: true, wwOnly: true }),
  greatGranary: B('greatGranary', 'Great Granary', [400, 500, 350, 100], 20, 9000, 1, 1, { main: 10 }, 'Three times a granary. Only in a Dawnspire village.', { multi: true, wwOnly: true }),
  cityWall: B('cityWall', 'Stone Rampart', [70, 90, 170, 70], 20, 2000, 0, 1, {}, '+3.5% defence per level, the most of any wall, but rams break it 1.5 times as fast.', { fixed: 40, wallBonus: 1.035, ramMul: 1.5 }),
  earthWall: B('earthWall', 'Earthen Dyke', [120, 200, 0, 80], 20, 2000, 0, 1, {}, '+2.5% defence per level. The sturdiest wall: rams do only a quarter of their damage.', { fixed: 40, wallBonus: 1.025, ramMul: 0.25 }),
  palisade: B('palisade', 'Thornwall', [160, 100, 80, 60], 20, 2000, 0, 1, {}, '+3% defence per level.', { fixed: 40, wallBonus: 1.03, ramMul: 1 }),
  embassy: B('embassy', "Envoys' Hall", [180, 130, 150, 80], 20, 2000, 3, 4, { main: 1 }, 'Diplomatic hall. Needed before a Throne Keep.'),
  tournament: B('tournament', 'Training Grounds', [1750, 2250, 1530, 240], 20, 3500, 1, 1, { rally: 15 }, 'Troops march 10% faster per level on any trip longer than 20 fields.'),
  treasury: B('treasury', 'Relic Vault', [2880, 2740, 2580, 990], 20, 4000, 4, 7, { main: 10 }, 'Construction plans only count while you own a Relic Vault at level 10.'),
  tradeOffice: B('tradeOffice', 'Guild House', [1400, 1330, 1200, 400], 20, 3000, 3, 3, { marketplace: 20, stable: 10 }, 'Each merchant carries 10% more per level.'),
  greatBarracks: B('greatBarracks', 'Grand Barracks', [630, 420, 780, 360], 20, 2000, 4, 1, { barracks: 20 }, 'Trains infantry alongside the barracks, at 3x the cost.', { notCapital: true }),
  greatStable: B('greatStable', 'Grand Stables', [780, 420, 660, 300], 20, 2200, 5, 2, { stable: 20 }, 'Trains cavalry alongside the stable, at 3x the cost.', { notCapital: true }),
  stonemason: B('stonemason', "Masons' Guild", [155, 130, 125, 70], 20, 2200, 2, 1, { palace: 3, main: 5 }, 'Buildings in the capital are 10% sturdier against catapults per level.', { capitalOnly: true }),
  brewery: B('brewery', 'Mead Hall', [1460, 930, 1250, 1740], 10, 8000, 6, 4, { granary: 20, rally: 10 }, 'Brews mead for festivals. While a mead festival runs, all your attacking troops get +1% attack per level, but chiefs persuade only half as well.', { capitalOnly: true, tribe: 'teutons' }),
  trapper: B('trapper', 'Snare Lodge', [80, 120, 70, 90], 20, 2000, 4, 1, { rally: 1 }, 'Lays 10 traps per level that catch attackers before the battle.', { tribe: 'gauls' }),
  horseTrough: B('horseTrough', 'Royal Stud', [780, 420, 660, 540], 20, 5000, 5, 1, { rally: 10, stable: 20 }, 'Stables train 1% faster per level; cavalry eat less at levels 10, 15 and 20.', { tribe: 'romans' }),
  wonder: B('wonder', 'The Dawnspire', [66700, 69050, 72200, 13200], 100, 18000, 1, 0, {}, 'Reach level 100 to win the game.', { fixed: 41, k: 1.0275, tk: 1.012, wwOnly: true })
};
var FIELD_BASE = [
  { name: 'Woodcutter', cost: [45, 95, 55, 55], t: 240 },
  { name: 'Clay Pit', cost: [85, 45, 75, 55], t: 240 },
  { name: 'Iron Mine', cost: [95, 85, 40, 55], t: 420 },
  { name: 'Grain Field', cost: [75, 85, 75, 25], t: 180 }
];
// valley distributions: counts of [wood, clay, iron, crop]
var VALLEYS = [
  { d: [4, 4, 4, 6], w: 45 }, { d: [3, 5, 4, 6], w: 5 }, { d: [4, 3, 5, 6], w: 5 }, { d: [5, 4, 3, 6], w: 5 },
  { d: [3, 4, 5, 6], w: 5 }, { d: [4, 5, 3, 6], w: 5 }, { d: [5, 3, 4, 6], w: 5 },
  { d: [4, 4, 3, 7], w: 4 }, { d: [3, 4, 4, 7], w: 4 }, { d: [4, 3, 4, 7], w: 4 },
  { d: [3, 3, 3, 9], w: 9 }, { d: [1, 1, 1, 15], w: 4 }
];
// renown needed for village n: 700 x (n-1)^2.1 rounded to 100 (village 2 at 600)
var CP_NEEDED = (function () { var a = [0, 0, 600]; for (var n = 3; n <= 13; n++) a.push(Math.round(700 * Math.pow(n - 1, 2.1) / 100) * 100); return a; })();
var CELEBRATIONS = {
  small: { name: 'Small feast', cost: [5500, 6000, 5000, 2000], hours: 20, cp: 450, th: 1 },
  great: { name: 'Great feast', cost: [26000, 30000, 27000, 9000], hours: 54, cp: 1800, th: 10 }
};

// hero items: v = value per tier (1..3)
var ITEMS = {
  helmXp: { slot: 'helmet', name: 'Circlet of Insight', v: [15, 20, 25], d: function (x) { return '+' + x + '% experience'; } },
  helmRegen: { slot: 'helmet', name: 'Helmet of Regeneration', v: [10, 15, 20], d: function (x) { return '+' + x + ' health per day'; } },
  helmMerc: { slot: 'helmet', name: 'Helmet of the Mercenary', v: [10, 15, 20], d: function (x) { return 'Barracks train ' + x + '% faster where the champion stays'; } },
  helmKnight: { slot: 'helmet', name: 'Helmet of the Knight', v: [10, 15, 20], d: function (x) { return 'Stables train ' + x + '% faster where the champion stays'; } },
  bodyRegen: { slot: 'body', name: 'Armour of Regeneration', v: [20, 30, 40], d: function (x) { return '+' + x + ' health per day'; } },
  bodyPlate: { slot: 'body', name: 'Breastplate', v: [500, 1000, 1500], d: function (x) { return '+' + x + ' fighting strength'; } },
  bodyScale: { slot: 'body', name: 'Scale Armour', v: [4, 6, 8], d: function (x) { return 'Takes ' + x + ' less damage per fight'; } },
  weapon: { slot: 'right', name: 'Weapon', v: [3, 4, 5], d: function (x, it) { return '+' + x + ' attack and defence for every ' + (UNIT[it.uid] ? UNIT[it.uid].name : 'unit') + ' with the champion'; } },
  leftMap: { slot: 'left', name: 'Map', v: [30, 40, 50], d: function (x) { return 'Armies with the champion return ' + x + '% faster'; } },
  leftPennant: { slot: 'left', name: 'Pennant', v: [30, 40, 50], d: function (x) { return x + '% faster between your own villages'; } },
  leftShield: { slot: 'left', name: 'Shield', v: [500, 1000, 1500], d: function (x) { return '+' + x + ' fighting strength'; } },
  leftHorn: { slot: 'left', name: 'Ashbane Horn', v: [20, 25, 30], d: function (x) { return '+' + x + '% attack against the Ashen Host'; } },
  shoeRegen: { slot: 'shoes', name: 'Boots of Regeneration', v: [10, 15, 20], d: function (x) { return '+' + x + ' health per day'; } },
  shoeSpurs: { slot: 'shoes', name: 'Spurs', v: [3, 4, 5], d: function (x) { return '+' + x + ' champion speed when riding'; } },
  horse: { slot: 'horse', name: 'Horse', v: [14, 17, 20], d: function (x) { return 'Champion rides at ' + x + ' fields per hour'; } }
};
var ITEM_TIER = ['', 'Small', 'Fine', 'Masterwork', 'Runeforged']; // Runeforged: Stoneborn only, after their Dawnspire reaches level 80
var HORSE_NAMES = ['', 'Palfrey', 'Courser', 'Destrier'];
// each people rides its own mount: Highmarch horses, Stoneborn mountain goats, Eldwood stags
var MOUNT_NAMES = { romans: HORSE_NAMES, teutons: ['', 'Mountain Goat', 'Ram Goat', 'Iron-horned Goat', 'Runeforged Goat'], gauls: ['', 'Young Stag', 'Swift Stag', 'Great Stag'] };
// the champion's weapon for each troop type: [name, picture]
var WEAPONS = {
  r1: ['Arming Sword', 'sword'], r2: ['Halberd', 'halberd'], r3: ['Longsword', 'longsword'], r5: ['Knight\'s Lance', 'lance'], r6: ['Sunblade', 'sunblade'],
  t1: ['Iron Cudgel', 'club'], t2: ['Pike', 'pike'], t3: ['War Axe', 'axe'], t5: ['Horned Spear', 'spear'], t6: ['Warhammer', 'hammer'],
  g1: ['Thorn Spear', 'spear'], g2: ['Glaive', 'glaive'], g4: ['Longbow', 'bow'], g5: ['Oak Staff', 'staff'], g6: ['Antler Lance', 'lance']
};
var SLOTS = [['helmet', 'Helmet'], ['body', 'Armour'], ['right', 'Weapon'], ['left', 'Left hand'], ['shoes', 'Boots'], ['horse', 'Mount']];
var CONSUMABLES = {
  ointment: { name: 'Ointment', d: 'Heals 1% health each.' },
  cage: { name: 'Cage', d: 'Catches one wildland monster each when the champion attacks a wildland.' },
  scroll: { name: 'Scroll', d: '+10 experience each.' },
  bucket: { name: 'Bucket of Water', d: 'Revives a dead champion instantly.' },
  book: { name: 'Book of Wisdom', d: 'Returns all attribute and skill points so you can spend them again.' }
};

// artefacts: v = effect value per size. small works in its village, large and unique across the empire
var ART_TYPES = {
  architect: { name: "Mason's Seal", v: { small: 4, large: 3, unique: 5 }, d: function (x) { return 'Buildings are ' + x + 'x sturdier against catapults'; } },
  boots: { name: 'Windwalker Boots', v: { small: 2, large: 1.5, unique: 3 }, d: function (x) { return 'Troops march ' + x + 'x as fast'; } },
  eyes: { name: "Seer's Lantern", v: { small: 5, large: 3, unique: 10 }, d: function (x) { return 'Scouts are ' + x + 'x stronger'; } },
  diet: { name: 'Horn of Plenty', v: { small: 0.5, large: 0.75, unique: 0.5 }, d: function (x) { return 'Troops eat ' + Math.round((1 - x) * 100) + '% less grain'; } },
  trainer: { name: "Warmaster's Banner", v: { small: 0.5, large: 0.75, unique: 0.5 }, d: function (x) { return 'Troops train ' + Math.round((1 - x) * 100) + '% faster'; } },
  storage: { name: "Builder's Codex", v: { small: 1, large: 1 }, d: function () { return 'Lets you build the Great Storehouse and Great Granary'; } },
  confusion: { name: 'Veil of Mists', v: { small: 3, large: 2, unique: 5 }, d: function (x) { return 'Hidden cellars hide ' + x + 'x as much'; } },
  fool: { name: "Trickster's Coin", v: { small: 1, unique: 1 }, d: function () { return 'A random effect, good or bad, that changes every 8 hours'; } }
};
var ART_SIZE = { small: { name: 'Small', scope: 'this village', treasury: 10, def: 0.9, min: 400 }, large: { name: 'Large', scope: 'all your villages', treasury: 20, def: 2.2, min: 1200 }, unique: { name: 'Unique', scope: 'all your villages', treasury: 20, def: 4, min: 2500 } };
var FOOL_FX = { architect: [4, 0.5], boots: [2, 0.5], eyes: [5, 0.2], diet: [0.5, 1.5], trainer: [0.5, 1.5], confusion: [3, 0.5] };

var MEAD = { cost: [12000, 8000, 10000, 16000], hours: 72 };

// ===== lore: one short line for every unit, building and relic =====
var LORE = {
  r1: 'The first wall of the Highmarch is a line of shields.', r2: 'Sworn to the citadel gates; they have never yielded one.', r3: 'Oathbound riders who strike first and ask later.',
  r4: 'Fast riders who read the land like a letter.', r5: 'Their charge is a single gleaming line of steel.', r6: 'Knights in sun-gilded armour, last heirs of the Old Kings.',
  r7: 'An iron-capped trunk swung by twenty strong arms.', r8: 'Hurls pots of burning pitch over any wall.', r9: 'Speaks with the authority of the Crown; towns listen.', r10: 'Families carrying the Highmarch banner to new land.',
  t1: 'Clan youths with heavy cudgels and lighter purses.', t2: 'Long pikes planted in stone ground do not move.', t3: 'Thanes swear by their axes, and their axes keep the oath.',
  t4: 'Lantern-bearers who know every tunnel under the hills.', t5: 'Mountain goats climb where no horse dares.', t6: 'Iron-plated riders on iron-horned goats.',
  t7: 'A log, a bronze cap and a clan song to keep time.', t8: 'Throws boulders the size of a clan elder.', t9: 'Grey-bearded elders whose word binds a whole clan.', t10: 'Clanfolk who carry their forge fire to a new hall.',
  g1: 'Spears of thornwood, hardened in the sacred groves.', g2: 'Twin-bladed glaives that dance between the trees.', g3: 'Stag riders who leave no tracks and miss nothing.',
  g4: 'Mounted archers who strike like a summer storm.', g5: 'Keepers of the old groves who heal as they ride.', g6: 'The pride of the Eldwood, lances lowered and antlers high.',
  g7: 'A root-wrapped ram grown, not built.', g8: 'A great counterweight engine made of living wood.', g9: 'They remember every oath ever spoken in the Eldwood.', g10: 'Wanderers who plant a seedling where they settle.',
  n1: 'Grey soldiers who march without rest or song.', n2: 'Their blades still smoulder from the old burning.', n3: 'Hollow helms; no one has seen a face beneath.', n4: 'Ash-black crows, the eyes of the Ashen King.',
  n5: 'Dire wolves bred in the ash wastes, ridden by cruel hands.', n6: 'The Ashen King\'s chosen, armoured in cinder-black plate.', n7: 'Mammoths driven mad with ember-light.', n8: 'Siege engines that never tire.',
  a1: 'Small, sly and armed with stolen spears.', a2: 'Spins its webs between the old ruins.', a3: 'A wingless wyrm that sleeps in the bog until something steps too close.', a4: 'A shrieking cloud of leathery wings at dusk.',
  a5: 'Tusked, scarred and always angry.', a6: 'Hounds that hunt among old graves, eyes like coals.', a7: 'Moss grows on its back; it has not moved in years, until it does.', a8: 'Its stare turns the brave to stone-cold fear.',
  a9: 'A shadow with claws that never makes a sound.', a10: 'A young dragon-kin of the high peaks; the rarest prize of the wildlands.',
  main: 'Where the village lord sits and every plan begins.', warehouse: 'Timber, clay and iron, stacked to the rafters.', granary: 'Grain for the long winters and longer sieges.',
  cranny: 'A secret cellar no raider has ever found.', rally: 'Where banners gather before a march.', marketplace: 'Merchants, gossip and a fair price, mostly.',
  barracks: 'The sound of drills from dawn until dusk.', academy: 'Scholars copy the old war-books of the Old Kings.', smithy: 'The anvil rings all night before a war.',
  stable: 'Mounts are fed, shod and readied here.', workshop: 'Rams and engines take shape among the sawdust.', residence: 'Home of the village steward.',
  palace: 'A seat of power fit for a ruler.', townhall: 'Feasts, songs and the telling of old tales.', heroMansion: 'Your champion rests here between quests.',
  sawmill: 'Turns rough trunks into straight timber.', brickyard: 'Kilns that never go cold.', ironFoundry: 'Ore goes in grey and comes out shining.',
  grainMill: 'The great stones grind day and night.', bakery: 'Warm bread keeps an army marching.', greatWarehouse: 'Built to feed the raising of the Dawnspire.',
  greatGranary: 'Grain enough for an age.', cityWall: 'Pale stone walls that have never fallen.', earthWall: 'Earth and stone heaped by a hundred clans.',
  palisade: 'A living wall of thorns that grows back.', embassy: 'Envoys from far realms wait here.', tournament: 'Troops train for long marches here.',
  treasury: 'A vault built to hold the Crown Relics.', tradeOffice: 'The guild that rules every road.', greatBarracks: 'A second barracks for a greater war.',
  greatStable: 'Stables for a kingdom\'s riders.', stonemason: 'Masons who make the capital stronger every year.', brewery: 'Clan mead, strong enough to start a war.',
  trapper: 'Snares hidden among the roots.', horseTrough: 'The finest bloodlines of the Highmarch.', wonder: 'A tower of light that will seal the Ash forever.',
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
    { id: 'feast', name: 'Feastmaster', d: function (r) { return '+' + 5 * r + '% renown'; } },
    { id: 'provisioner', name: 'Provisioner', d: function (r) { return '-' + 3 * r + '% troop grain upkeep'; }, cap: true }] },
  { id: 'wayfarer', name: 'Wayfarer', d: 'Adventures', skills: [
    { id: 'secondWind', name: 'Second Wind', d: function (r) { return 'Reviving takes ' + 10 * r + '% less time'; } },
    { id: 'fortune', name: 'Fortune', d: function (r) { return '+' + 10 * r + '% adventure rewards'; } },
    { id: 'mender', name: 'Mender', d: function (r) { return '+' + 5 * r + ' health per day'; } },
    { id: 'treasure', name: 'Treasure Hunter', d: function (r) { return '+' + 10 * r + '% item finds on adventures'; } },
    { id: 'relicSeeker', name: 'Relic Seeker', d: function (r) { return 'Captured relics wake ' + 20 * r + '% faster'; }, cap: true }] }
];
var SKILL_MAX = 3, SKILL_CAP_NEED = 6, SKILL_EVERY = 20, SKILL_START = 100; // skill points: at champion level 100 and every 20 after, kept between games
