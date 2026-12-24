// ===== Aldvaren: Age of Crowns — game engine =====
var S = null;            // the whole game state (saved as JSON)
var HOUR = 3600000, MIN = 60000, DAY = 24 * HOUR;
var TICK = 15 * MIN;

// ---------- small helpers ----------
function r5(n) { return Math.round(n / 5) * 5; }
function rnd(a, b) { return a + Math.random() * (b - a); }
function rint(a, b) { return Math.floor(rnd(a, b + 1)); }
function key(x, y) { return x + ',' + y; }
function dist(ax, ay, bx, by) { return Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by)); }
function sumUnits(u) { var s = 0; for (var k in u) s += u[k] || 0; return s; }
function addUnits(a, b) { for (var k in b) if (b[k] > 0) a[k] = (a[k] || 0) + b[k]; return a; }
function cleanUnits(u) { for (var k in u) if (!(u[k] > 0)) delete u[k]; return u; }
function copy(o) { return JSON.parse(JSON.stringify(o)); }
function seeded(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash2(seed, x, y) { return seeded(seed * 31 + (x + 100) * 977 + (y + 100) * 7919)(); }
function people() { return PEOPLES[S.people]; }
function myUnits() { return people().units; }
function vById(id) { for (var i = 0; i < S.villages.length; i++) if (S.villages[i].id === id) return S.villages[i]; return null; }
function tileAt(x, y) { return S.tiles[key(x, y)] || null; }
function inMap(x, y) { return Math.abs(x) <= MAP_R && Math.abs(y) <= MAP_R; }
function nid() { return ++S.nextId; }

// ---------- terrain and valleys ----------
// every map square has a terrain: 0 forest (timber), 1 hills (clay), 2 mountains (iron), 3 plains (grain).
// A village's 18 fields follow the land around it: 3 of each plus 5 grain, and 4 more by the 5x5 terrain around it.
// Pure plains give 9 grain fields; a rare fertile vale deep in the plains gives 15.
var TERRAIN = ['Forest', 'Hills', 'Mountains', 'Plains'];
var TER = { seed: null, t: null, v: null };
function noiseGrid(seed, cell) { // random values on a coarse lattice, smoothed in between
  var n = Math.ceil(2 * MAP_R / cell) + 3, g = new Float32Array(n * n), rng = seeded(seed);
  for (var i = 0; i < n * n; i++) g[i] = rng();
  return { n: n, g: g, cell: cell };
}
function smoothNoise(L, x, y) {
  var px = (x + MAP_R) / L.cell, py = (y + MAP_R) / L.cell, gx = Math.floor(px), gy = Math.floor(py), fx = px - gx, fy = py - gy, n = L.n, g = L.g;
  var a = g[gx * n + gy], b = g[(gx + 1) * n + gy], c = g[gx * n + gy + 1], d = g[(gx + 1) * n + gy + 1];
  var sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
var TER_W = [1, 1, 0.98, 1.0]; // small tilt so the four lands are about equally common
function terrainAt(x, y) {
  if (TER.seed !== S.seed) { TER.seed = S.seed; TER.t = null; TER.v = null; }
  if (!TER.t) {
    var side = 2 * MAP_R + 1, arr = new Int8Array(side * side), big = [], small = [];
    for (var k = 0; k < 4; k++) { big.push(noiseGrid(S.seed + 101 * (k + 1), 7)); small.push(noiseGrid(S.seed + 701 * (k + 1), 3)); }
    for (var xx = -MAP_R; xx <= MAP_R; xx++) for (var yy = -MAP_R; yy <= MAP_R; yy++) {
      var best = 0, bv = -1;
      for (var k2 = 0; k2 < 4; k2++) {
        var v = (smoothNoise(big[k2], xx, yy) * 0.65 + smoothNoise(small[k2], xx, yy) * 0.35) * TER_W[k2];
        if (v > bv) { bv = v; best = k2; }
      }
      arr[(xx + MAP_R) * side + (yy + MAP_R)] = best;
    }
    TER.t = arr;
  }
  if (!inMap(x, y)) return 3;
  return TER.t[(x + MAP_R) * (2 * MAP_R + 1) + (y + MAP_R)];
}
function terrainShare(x, y) {
  terrainAt(0, 0);
  var c = [0, 0, 0, 0], n = 0, side = 2 * MAP_R + 1, T = TER.t;
  for (var dx = -2; dx <= 2; dx++) {
    var xx = x + dx; if (xx < -MAP_R || xx > MAP_R) continue;
    for (var dy = -2; dy <= 2; dy++) { var yy = y + dy; if (yy < -MAP_R || yy > MAP_R) continue; c[T[(xx + MAP_R) * side + yy + MAP_R]]++; n++; }
  }
  return [c[0] / n, c[1] / n, c[2] / n, c[3] / n];
}
var DIST_LIST = [], DIST_IDX = {};
function distId(d) { var k = d.join('-'); if (DIST_IDX[k] == null) { DIST_IDX[k] = DIST_LIST.length; DIST_LIST.push(d); } return DIST_IDX[k]; }
function valleyDist(x, y) {
  terrainAt(0, 0);
  var side = 2 * MAP_R + 1;
  if (!TER.v) TER.v = new Int16Array(side * side).fill(-1);
  var i = (x + MAP_R) * side + (y + MAP_R);
  if (!inMap(x, y)) return [4, 4, 4, 6];
  if (TER.v[i] >= 0) return DIST_LIST[TER.v[i]];
  var sh = terrainShare(x, y), d;
  if (sh[3] >= 0.9 && hash2(S.seed + 9, x, y) < 0.25) d = [1, 1, 1, 15];
  else {
    d = [3, 3, 3, 5];
    var want = sh.map(function (v) { return v * 4; }), base = want.map(Math.floor), left = 4 - base.reduce(function (a, b) { return a + b; }, 0);
    var order = [0, 1, 2, 3].sort(function (a, b) { return (want[b] - base[b]) - (want[a] - base[a]) || a - b; });
    for (var j = 0; j < left; j++) base[order[j]]++;
    for (var r = 0; r < 4; r++) d[r] += base[r];
  }
  TER.v[i] = distId(d);
  return DIST_LIST[TER.v[i]];
}
function fieldTypes(d, x, y) {
  var arr = [];
  for (var t = 0; t < 4; t++) for (var i = 0; i < d[t]; i++) arr.push(t);
  var rng = seeded(S.seed + x * 131 + y * 17);
  for (var j = arr.length - 1; j > 0; j--) { var k = Math.floor(rng() * (j + 1)); var tmp = arr[j]; arr[j] = arr[k]; arr[k] = tmp; }
  return arr;
}

// ---------- free fields (Efraim, Dec 14) ----------
// a patch is empty (ft -1) until you first build on it; kob[i] kobolds hold it until cleared
function kobAt(v, i) { return (v.kob && v.kob[i]) || 0; }
function fieldMax(v) { return isCapital(v) ? 20 : 10; }
function patchesBuilt(v) { var n = 0; for (var i = 0; i < 18; i++) if (v.f[i] > 0) n++; return n; }
function patchesCleared(v) { var n = 0; for (var i = PATCH_OPEN; i < 18; i++) if (patchKobolds(i) && !kobAt(v, i)) n++; return v.kob ? n : 0; }
function patchClearing(v, i) { return (v.clr || []).find(function (c) { return c.slot === i; }) || null; }
// changing a built patch to another type: the new type's price and time for the patch's next level (its current level at the top)
function changeInfo(v, slot, to) {
  var l = v.f[slot], from = v.ft[slot];
  if (!(l > 0) || !(from >= 0)) return { ok: false, why: 'Build this patch first' };
  if (!(to >= 0 && to <= 3) || to === from) return { ok: false, why: 'Pick another type' };
  var lvl = Math.min(l + 1, fieldMax(v)), res = { ok: true, why: '', lvl: l, to: to, cost: buildCost('f', to, lvl), time: buildTime(v, 'f', to, lvl) };
  if (queuedLevels(v, 'f', slot) || queuedLevels(v, 'fc', slot)) { res.ok = false; res.why = 'Wait for the work on this patch to finish'; return res; }
  var cap = capacity(v);
  for (var r = 0; r < 4; r++) if (res.cost[r] > cap[r]) { res.ok = false; res.why = 'Upgrade your ' + (r === 3 ? 'granary' : 'warehouse') + ' first'; return res; }
  if (v.queue.length >= maxQueue()) { res.ok = false; res.why = 'Build queue is full'; return res; }
  if (!canAfford(v, res.cost)) { res.ok = false; res.why = 'Not enough resources'; }
  return res;
}
function changeField(v, slot, to) {
  var info = changeInfo(v, slot, to); if (!info.ok) return info.why;
  pay(v, info.cost);
  var ln = lane('f'), start = S.now;
  v.queue.forEach(function (q) { if (q.lane === ln && q.end > start) start = q.end; });
  var q = { id: nid(), kind: 'fc', slot: slot, lvl: info.lvl, to: to, lane: ln, start: start, end: start + info.time, cost: info.cost, name: FIELD_BASE[v.ft[slot]].name + ' to ' + FIELD_BASE[to].name };
  v.queue.push(q);
  addEvent({ t: q.end, type: 'build', vid: v.id, qid: q.id });
  return null;
}
// clearing a kobold-held patch: the champion and/or troops of this village fight there; about 5 minutes, no march on the map
var PATCH_FIGHT_MS = 5 * 60000;
function clearPatch(v, i, units, withChampion) {
  units = cleanUnits(copy(units || {}));
  if (!kobAt(v, i)) return 'No kobolds hold this patch';
  if (patchClearing(v, i)) return 'A fight for this patch is already under way';
  for (var id in units) { if ((v.units[id] || 0) < units[id]) return 'Not enough ' + UNIT[id].name; if (UNIT[id].people === 'nature') return 'Captured monsters cannot leave the village'; }
  if (withChampion && !championAt(v.id)) return 'Your champion is not in this village';
  if (!sumUnits(units) && !withChampion) return 'Send your champion or some troops';
  for (var id2 in units) v.units[id2] -= units[id2];
  cleanUnits(v.units);
  if (withChampion) S.champion.status = 'moving';
  if (!v.clr) v.clr = [];
  var c = { id: nid(), slot: i, units: units, champion: !!withChampion, start: S.now, end: S.now + PATCH_FIGHT_MS };
  v.clr.push(c);
  addEvent({ t: c.end, type: 'patchFight', vid: v.id, cid: c.id });
  return null;
}
function onPatchFight(e) {
  var v = vById(e.vid); if (!v || !v.clr) return;
  var c = v.clr.find(function (x) { return x.id === e.cid; }); if (!c) return;
  v.clr = v.clr.filter(function (x) { return x !== c; });
  var n = kobAt(v, c.slot), notes = [], label = 'patch ' + (c.slot + 1) + ' of ' + v.name;
  var champ = c.champion && S.champion && S.champion.alive;
  var kob = { mo1: n }, kobBefore = copy(kob), attBefore = copy(c.units);
  var cside = champ ? championSide() : null; if (cside) cside.str = contractStrength();
  var res = n ? battle({ units: c.units, smith: v.smith, champion: cside }, [{ units: kob }], { raid: false, wall: 0, baseDef: 0 }) : { win: true, attLoss: 0, defLoss: 1 };
  var attLost = applyLoss(c.units, res.attLoss, res.win), kobLost = applyLoss(kob, res.defLoss, !res.win);
  var killed = kobLost.mo1 || 0;
  v.kob[c.slot] = res.win ? 0 : n - killed;
  if (killed) { stat('monsters', killed); var hon = addHonour(killed * PATCH_HONOUR); if (hon) notes.push('+' + fmt4(hon) + ' Honour for the kobolds killed.'); }
  var alive = champ ? championHit(res.attLoss, notes, true) : false;
  if (champ) championXp(Math.round(upkeepOf(kobLost) * (1 + 0.1 * sk('veteran'))));
  if (res.win) {
    var r = Math.round(patchReward(c.slot) * championRewardMul()); stashAdd([r, r, r, r]);
    notes.push('The patch is clear. Build on it whenever you like.');
    notes.push('The kobolds\' hoard: ' + fmt4(r * 4) + ' resources (' + r + ' of each). They wait in the champion\'s resources.');
  } else notes.push(v.kob[c.slot] + ' kobolds still hold the patch.');
  addUnits(v.units, c.units);
  if (champ && alive) { S.champion.status = 'home'; S.champion.vid = v.id; }
  report({ kind: 'attack', color: res.win ? 'g' : 'r', title: (res.win ? 'You cleared ' : 'Kobolds held ') + label, att: { name: v.name, units: attBefore, lost: attLost, champion: c.champion }, def: [{ name: 'Kobolds', units: kobBefore, lost: kobLost }], notes: notes });
}

// ---------- events ----------
function addEvent(e) {
  var a = S.events, lo = 0, hi = a.length;
  while (lo < hi) { var m = (lo + hi) >> 1; if (a[m].t <= e.t) lo = m + 1; else hi = m; }
  a.splice(lo, 0, e);
  return e;
}
function removeEvents(pred) { S.events = S.events.filter(function (e) { return !pred(e); }); }

// ---------- reports ----------
// ---------- the Chronicle: the kingdom's great moments, told as a saga ----------
function chron(text, t) {
  if (!S.chronicle) S.chronicle = [];
  S.chronicle.unshift({ t: t || S.now, text: text });
  if (S.chronicle.length > 400) S.chronicle.length = 400;
}
function chronFromReport(r) {
  var m, title = r.title || '';
  if ((m = /^You founded (.+)$/.exec(title))) chron('Settlers raised the banner of ' + PEOPLES[S.people].name.replace(/^The /, 'the ') + ' at ' + m[1] + '.');
  else if ((m = /^Your champion reached level (\d+)$/.exec(title)) && +m[1] % 10 === 0) chron('The champion grew in renown and reached level ' + m[1] + '.');
  else if (/^Relics have appeared/.test(title)) chron('The Crown Relics of the Old Kings were found in the Ashen relic vaults.');
  else if (/^The Ashen Host have awakened/.test(title)) chron('The Ashen Host awoke, and the King rode to his Cinder Citadel.');
  else if ((m = /^Dawnspire reached level (\d+)$/.exec(title)) && +m[1] % 10 === 0) chron('The Dawnspire rose to level ' + m[1] + '.');
  else if (/^Victory! The Ashen Host is purged/.test(title)) chron('The last Ashen stronghold fell. The Host was purged from the realm, and a new age began.');
  else if (/^Victory/.test(title)) chron('The Dawnspire was completed. Its light sealed the Ash, and a new age began.');
}
// Efraim (Dec 16): small news (research, champion level, morale warnings, Dawnspire level, daily bonus) is a fading banner, not a report
function notice(n) { if (typeof onNotice === 'function') onNotice(n); }
// report backdrop ids (art: img/repbg-<id>.webp); wildland type -> picture
var WILD_BG = { w25: 'wild-timber', w25c: 'wild-timber-grain', c25: 'wild-clay', c25c: 'wild-clay-grain', i25: 'wild-iron', i25c: 'wild-iron-grain', k25: 'wild-grain', k50: 'wild-grain50' };
function report(r) {
  r.id = nid(); r.t = r.t || S.now; r.read = false;
  S.reports.unshift(r);
  try { chronFromReport(r); } catch (e) { }
  var farm = 0;
  for (var i = 0; i < S.reports.length; i++) if (S.reports[i].kind === 'farm' && ++farm > 120) { S.reports.splice(i, 1); i--; }
  if (S.reports.length > 300) S.reports.length = 300;
  if (typeof onReport === 'function') onReport(r);
  return r;
}

// ---------- village economy ----------
function bLevel(v, id) {
  var best = 0;
  for (var s in v.b) if (v.b[s].id === id && v.b[s].lvl > best) best = v.b[s].lvl;
  return best;
}
function hasBuilding(v, id) { for (var s in v.b) if (v.b[s].id === id) return true; return false; }
function fieldMaxLevel(v, type) { var m = 0; for (var i = 0; i < 18; i++) if (v.ft[i] === type && v.f[i] > m) m = v.f[i]; return m; }
function isCapital(v) { return bLevel(v, 'throneKeep') > 0; }
// a Throne Keep finished in a new village moves the capital: the old Keep and every capital-only building there are torn down
function capitalLosses(v) { var c = capitalV(); if (!c || c === v) return []; var out = []; for (var s in c.b) { var d = BUILD[c.b[s].id]; if (c.b[s].id === 'throneKeep' || d.capitalOnly) out.push(d.name); } return out; }
function moveCapital(v) {
  S.villages.forEach(function (o) {
    if (o === v) return;
    var lost = [];
    for (var s in o.b) { var d = BUILD[o.b[s].id]; if (o.b[s].id === 'throneKeep' || d.capitalOnly) { lost.push(d.name); delete o.b[s]; } }
    if (lost.length) { o.queue = o.queue.filter(function (q) { return q.kind !== 'b' || o.b[q.slot]; }); chron(v.name + ' became the capital. In ' + o.name + ' these were torn down: ' + lost.join(', ') + '.'); }
  });
}
function capitalV() { for (var i = 0; i < S.villages.length; i++) if (isCapital(S.villages[i])) return S.villages[i]; return null; }
// #45 signature buildings
function deepForgeLvl() { if (S.people !== 'stoneborn') return 0; var c = capitalV(); return c ? bLevel(c, 'deepForge') : 0; }
function sunChapelLvl(v) { return S.people === 'highmarch' && v && isCapital(v) ? bLevel(v, 'sunChapel') : 0; }
function heartTreeDef(v) { return S.people === 'eldwood' && v ? bLevel(v, 'heartTree') * 0.01 : 0; }
// #26: the Muster Field took over the Training Grounds: above level 10 each level speeds long trips by 10%
function longTripLvl(v) { return Math.max(0, bLevel(v, 'musterField') - 10); }
function capacity(v) {
  var wh = 0, gr = 0, any1 = false, any2 = false;
  for (var s in v.b) {
    var b = v.b[s];
    if (b.id === 'warehouse' && b.lvl > 0) { wh += STORE_CAP[b.lvl]; any1 = true; }
    if (b.id === 'greatStore' && b.lvl > 0) { wh += STORE_CAP[b.lvl] * 3; any1 = true; }
    if (b.id === 'granary' && b.lvl > 0) { gr += STORE_CAP[b.lvl]; any2 = true; }
    if (b.id === 'greatGranary' && b.lvl > 0) { gr += STORE_CAP[b.lvl] * 3; any2 = true; }
  }
  if (!any1) wh = 800; if (!any2) gr = 800;
  return [wh, wh, wh, gr];
}
function cellarCap(v) {
  var c = 0;
  for (var s in v.b) {
    var b = v.b[s];
    if (b.id === 'cellar') c += CELLAR_CAP[b.lvl];
    if (b.id === 'heartTree' && b.lvl > 0) c += Math.round(CELLAR_CAP[b.lvl] * (2 + 0.1 * (b.lvl - 1)));
  }
  return Math.round(c * relicVal('confusion', v));
}
// ---------- relics (Efraim, Dec 13): found in parts on Legendary contracts ----------
// S.relics entries: { id, type, parts 1..3, vid (village whose Relic Vault holds it) or null }
function vaultTier(v) { var l = v ? bLevel(v, 'relicVault') : 0; return l >= 20 ? 3 : l >= 15 ? 2 : l >= 10 ? 1 : 0; }
function moraleOk() { return S && (S.morale == null ? MORALE_START : S.morale) > MORALE_RELIC; }
// how many parts of a relic are working right now (0 = asleep): limited by its vault's level and by morale
function relicPower(a) { if (!a || !a.vid || !RELIC_TYPES[a.type] || !moraleOk()) return 0; var v = vById(a.vid); return v ? Math.min(a.parts || 1, vaultTier(v)) : 0; }
function relicActive(a) { return relicPower(a) > 0; }
function relicApplies(a, v) { var p = relicPower(a); return p > 1 || (p === 1 && v && a.vid === v.id); }
function relicOf(type) { return (S.relics || []).find(function (a) { return a.type === type; }) || null; }
// combined multiplier of a relic effect that reaches village v (1 when none); old effect names give 1
function relicVal(type, v) {
  if (!S || !S.relics) return 1;
  var a = relicOf(type), T = RELIC_TYPES[type]; if (!a || !T || !relicApplies(a, v)) return 1;
  var str = RELIC_STR[relicPower(a)]; return T.up ? 1 + T.base * str : 1 - T.base * str;
}
// empire-wide reading: Great/Unique relics, or a Small one in any village (for realm-wide effects like Honour, morale and contracts)
function relicValAny(type) {
  var a = relicOf(type), T = RELIC_TYPES[type]; if (!a || !T) return 1; var p = relicPower(a); if (!p) return 1;
  var str = RELIC_STR[p]; return T.up ? 1 + T.base * str : 1 - T.base * str;
}
function relicHas(type, v) { var a = relicOf(type); return !!a && relicApplies(a, v); }
function relicName(a) { var T = RELIC_TYPES[a.type]; if (!T) return 'Old relic'; return (a.parts || 1) >= 3 ? T.uniq : RELIC_PART[a.parts || 1] + ' ' + T.name; }
function relicEffectText(a, parts) { var T = RELIC_TYPES[a.type]; if (!T) return ''; var n = parts || a.parts || 1, str = RELIC_STR[n]; return T.d(T.up ? 1 + T.base * str : 1 - T.base * str, n) + ' (' + RELIC_SCOPE[n] + ')'; }
function heldRelic(v) { return (S.relics || []).find(function (a) { return a.vid === v.id; }) || null; }
// put a relic into a village's Relic Vault (one relic per vault); vid null takes it out
function placeRelic(aid, vid) {
  var a = (S.relics || []).find(function (x) { return x.id === aid; }); if (!a) return 'No such relic';
  if (vid == null) { a.vid = null; return null; }
  var v = vById(vid); if (!v) return 'No such village';
  var t = vaultTier(v); if (t < 1) return v.name + ' needs a Relic Vault at level 10';
  var other = heldRelic(v); if (other && other !== a) return v.name + '\'s Relic Vault already holds the ' + relicName(other);
  a.vid = v.id; return null;
}
// a Legendary contract brings one relic part: a new relic or the next part of one you have (never a duplicate)
function relicPartChoices() { var c = []; Object.keys(RELIC_TYPES).forEach(function (t) { var a = relicOf(t); if (!a || (a.parts || 1) < 3) c.push(t); }); return c; }
function giveRelicPart(notes) {
  var c = relicPartChoices(); if (!c.length) return false;
  var t = c[rint(0, c.length - 1)], a = relicOf(t);
  if (a) a.parts = (a.parts || 1) + 1;
  else { a = { id: nid(), type: t, parts: 1, vid: null }; S.relics.push(a); var free = S.villages.find(function (v) { return vaultTier(v) >= 1 && !heldRelic(v); }); if (free) a.vid = free.id; }
  notes.push('Found a relic part: now the ' + relicName(a) + ' (' + a.parts + ' of 3 parts). ' + relicEffectText(a) + '.' + (a.vid ? '' : ' Put it in a Relic Vault (level ' + RELIC_VAULT[a.parts] + ') on the Relics page.'));
  chron('The champion brought home a part of the ' + RELIC_TYPES[t].name + '.');
  return true;
}
function population(v) {
  var p = 0;
  for (var i = 0; i < 18; i++) p += v.f[i];
  for (var s in v.b) { var d = BUILD[v.b[s].id]; p += d.pop * v.b[s].lvl; }
  return Math.max(2, p);
}
function totalPop() { var p = 0; S.villages.forEach(function (v) { p += population(v); }); return p; }
function championAt(vid) { return S.champion && S.champion.alive && S.champion.status === 'home' && S.champion.vid === vid; }
function ensureChampion() {
  var h = S.champion; if (!h) return;
  h.items = h.items || {};
  ['dressing', 'snare', 'orders', 'kit', 'manual'].forEach(function (k) { if (h.items[k] == null) h.items[k] = 0; });
  h.bag = h.bag || []; h.eq = h.eq || {};
  if (!h.stash) h.stash = [0, 0, 0, 0];
}
function eqItem(slot) { var h = S.champion; return h && h.eq ? h.eq[slot] || null : null; }
// value of an equipped item of kind k, or 0
function heq(k) { var h = S.champion; if (!h || !h.eq) return 0; for (var s in h.eq) { var it = h.eq[s]; if (it && it.k === k) return itemVal(k, it.tier); } return 0; }
// item value by tier; Runeforged (tier 4) is 40% above Masterwork
function itemVal(k, tier) { var v = ITEMS[k].v; return tier <= 3 ? v[tier - 1] : Math.round(v[2] * 1.4); }
function smithGear() { return people().champ === 'smith' ? 1.2 : 1; }
// the equipped weapon's own fighting strength (every weapon kind adds it)
function weaponStr() { var it = eqItem('weapon'); if (!it) return 0; return it.tier <= 3 ? WEAPON_STR[it.tier - 1] : Math.round(WEAPON_STR[2] * 1.4); }
function championStrength() { return 100 + S.champion.pts.str * people().mightPerPoint + S.champion.level * 10 + (heq('arPlate') + weaponStr()) * smithGear(); }
// strength in contract and kobold-patch fights: a blade adds its share
function contractStrength() { return championStrength() * (1 + heq('wBlade') / 100); }
// share of health a Brigandine saves on contracts and patch fights
function brigMul() { return 1 - heq('arBrig') / 100; }
function championSpeed() { var h = heq('horse'); return h ? h + (people().champ === 'stag' ? 3 : 0) : 7; }
// Legends: fixed base heal (10%/day x speed = 30% on 3x); only regeneration items add to it
// ---------- champion skills ----------
// skills are the champion's legacy: points and ranks live in S.legacy and carry over to every new game
function leg() { if (!S.legacy) S.legacy = { earned: 0, skills: {} }; if (!S.legacy.skills) S.legacy.skills = {}; return S.legacy; }
function sk(id) { return (S && S.legacy && S.legacy.skills && S.legacy.skills[id]) || 0; }
function skillPtsForLevel(l) { return l >= SKILL_START ? Math.floor((l - SKILL_START) / SKILL_EVERY) + 1 : 0; }
// add the points this game's champion has reached; returns how many were new
function legacyCatchUp() { var want = skillPtsForLevel((S.champion && S.champion.level) || 0), got = S.legGot || 0; if (want <= got) return 0; leg().earned += want - got; S.legGot = want; return want - got; }
function championHere(v) { return !!(S.champion && S.champion.alive && v && S.champion.vid === v.id); }
function skillBranchOf(id) { for (var i = 0; i < SKILL_BRANCHES.length; i++) for (var j = 0; j < SKILL_BRANCHES[i].skills.length; j++) if (SKILL_BRANCHES[i].skills[j].id === id) return SKILL_BRANCHES[i]; return null; }
function skillPointsEarned() { return (S.legacy && S.legacy.earned) || 0; }
function skillPointsSpent() { var n = 0, s = (S.legacy && S.legacy.skills) || {}; for (var k in s) n += s[k]; return n; }
function skillPointsFree() { return Math.max(0, skillPointsEarned() - skillPointsSpent()); }
function branchSpent(b) { var n = 0; b.skills.forEach(function (x) { n += sk(x.id); }); return n; }
function canLearn(id) {
  var b = skillBranchOf(id); if (!b) return 'Unknown skill';
  var def = b.skills.find(function (x) { return x.id === id; });
  if (sk(id) >= SKILL_MAX) return 'Already at the highest rank';
  if (skillPointsFree() < 1) return 'No skill points left (one at champion level ' + SKILL_START + ' and every ' + SKILL_EVERY + ' after)';
  if (def.cap && branchSpent(b) - sk(id) < SKILL_CAP_NEED) return 'Needs ' + SKILL_CAP_NEED + ' points in ' + b.name + ' first';
  return null;
}
function learnSkill(id) { var why = canLearn(id); if (why) return why; leg().skills[id] = sk(id) + 1; return null; }
function championRegen() { return 10 + heq('arGambeson') + 5 * sk('mender'); }
function championWeapon() { return null; } // Dec 16: weapons no longer add per-troop bonuses
function championUpkeep(vid) { return S.champion && S.champion.alive && S.champion.vid === vid ? 6 : 0; }
function upkeepOf(units) { var c = 0; for (var k in units) c += (units[k] || 0) * UNIT[k].up; return c; }
function upkeep(v) {
  var c = upkeepOf(v.units);
  S.villages.forEach(function (o) { if (o.support && o.support[v.id]) c += upkeepOf(o.support[v.id]); });
  S.moves.forEach(function (m) { if (m.owner === 'p' && m.from === v.id && m.units) c += upkeepOf(m.units); });
  return Math.round(c * relicVal('diet', v) * (1 - 0.03 * sk('provisioner'))) + championUpkeep(v.id);
}
function ownedUnits(v) {
  var all = copy(v.units);
  S.villages.forEach(function (o) { if (o.support && o.support[v.id]) addUnits(all, o.support[v.id]); });
  S.moves.forEach(function (m) { if (m.owner === 'p' && m.from === v.id && m.units) addUnits(all, m.units); });
  return all;
}
function wildBonus(v) {
  var b = [0, 0, 0, 0], list = wildList || findWilds();
  for (var i = 0; i < list.length; i++) {
    var t = list[i];
    if (t.t === 'wild' && t.owner === v.id) WILD_TYPES[t.ot].bonus.forEach(function (x) { b[x[0]] += x[1]; });
  }
  return b;
}
// advance() keeps this list while it runs: scanning the whole map for every village on every event made a long catch-up take minutes
var wildList = null;
function findWilds() { var a = []; for (var k in S.tiles) if (S.tiles[k].t === 'wild') a.push(S.tiles[k]); return a; }
function production(v) {
  var base = VILLAGE_BASE.slice(); // flat village income (Dec 14); only built patches (level 1+) add their output
  for (var i = 0; i < 18; i++) if (v.ft[i] >= 0 && v.f[i] > 0) base[v.ft[i]] += FIELD_PROD[v.f[i]];
  var ob = wildBonus(v);
  var wl = bLevel(v, 'lodge'), bb = [wl * 2.5, wl * 2.5, wl * 2.5, wl * 5];
  var p = [];
  for (var r = 0; r < 4; r++) p[r] = base[r] * (1 + (ob[r] + bb[r]) / 100) * people().prodMul * SPEED * (bonusOn(r) ? 1.25 : 1);
  if (championHere(v) && sk('harvest')) for (var rh = 0; rh < 4; rh++) p[rh] *= 1 + 0.01 * sk('harvest');
  if (S.champion && S.champion.alive && S.champion.vid === v.id) {
    var hp = S.champion.pts.res;
    if (S.champion.resType === 'all') for (var r2 = 0; r2 < 4; r2++) p[r2] += hp * 3 * SPEED;
    else p[S.champion.resType] += hp * 10 * SPEED;
  }
  var pop = population(v), up = upkeep(v);
  return { gross: p, use: pop + up, net: [p[0], p[1], p[2], p[3] - pop - up], pop: pop, up: up };
}
// ---------- Honour (Efraim, Dec 13): earned by deeds, spent on Charters; buildings give population only ----------
function honour() { return Math.floor(S.honour || 0); }
function honourQuestMul() { return 1; } // tuning knob for quest and chest Honour
function addHonour(n) { n = Math.round(n || 0); if (n > 0) { S.honour = (S.honour || 0) + n; stat('honour', n); } return n > 0 ? n : 0; }
// one battle: full Honour up to 900 upkeep killed, then 30 x the square root (a million killed gives 30,000)
function battleHonour(u) { return u > 0 ? Math.round(Math.min(u, 30 * Math.sqrt(u))) : 0; }
// Honour for monsters or Ashen troops killed in one fight (grain upkeep of each: a Kobold 1, a Wyvern 5)
function killHonour(lost) {
  var mon = 0, ash = 0; for (var k in lost) { var u = (lost[k] || 0) * UNIT[k].up; if (UNIT[k].people === 'nature') mon += u; else if (UNIT[k].people === 'ashen') ash += u; }
  var tot = mon + ash; if (!tot) return 0;
  var h = battleHonour(tot); if (mon) h = Math.round(h * (ash + mon * relicValAny('moon') * (1 + heq('wHunt') / 100)) / tot);
  return addHonour(h);
}
// Charter for the next village (or village n): base price, cheaper with the Founder's Seal
function charterCost(n) { n = n || S.villages.length + 1; return Math.round(charterBase(n) * relicValAny('seal') / 10) * 10; }
function charterBlock() { var c = charterCost(); return honour() >= c ? null : 'Not enough Honour for a Charter (' + fmt4(honour()) + ' / ' + fmt4(c) + ')'; }
function payCharter() { var c = charterCost(); S.honour = Math.max(0, (S.honour || 0) - c); stat('charters', 1); return c; }
// kept for old callers: how many villages the Honour allows right now
function villagesAllowed() { return S.villages.length + (charterBlock() ? 0 : 1); }
// ---------- Morale (Efraim, Dec 13): 100 at rest, only feasts push it above 100 (max 200); relics need more than 150 ----------
function moraleNow() { return S.morale == null ? MORALE_START : S.morale; }
function moraleFade() { return MORALE_FADE * (1 - 0.05 * sk('feast')) / relicValAny('harp'); } // per day above 100
function moraleAdd(n) { var before = moraleNow(); S.morale = Math.min(MORALE_MAX, before + n); if (S.morale - MORALE_RELIC > moraleFade() / 24 * 1.5) S.moraleWarn = false; relicWatch(); return Math.round(S.morale - before); }
function moraleHit() {
  var day = Math.floor(S.now / DAY); if (!S.moraleLoss || S.moraleLoss.d !== day) S.moraleLoss = { d: day, n: 0 };
  var hit = Math.min(MORALE_HIT, MORALE_HIT_DAY - S.moraleLoss.n); if (hit <= 0) return 0;
  S.moraleLoss.n += hit; S.morale = Math.max(0, moraleNow() - hit); relicWatch(); return hit;
}
function placedRelics() { return (S.relics || []).filter(function (a) { return a.vid && RELIC_TYPES[a.type]; }); }
// tells the player when relics wake up or fall asleep because of morale
function relicWatch() {
  var on = moraleOk(); if (S.relicOn == null) S.relicOn = on;
  if (on !== S.relicOn) { S.relicOn = on; if (placedRelics().length) notice({ icon: 'morale', color: on ? 'g' : 'r', title: on ? 'Morale above ' + MORALE_RELIC + ': relics awake' : 'Morale ' + Math.floor(moraleNow()) + ': relics asleep', go: 'relicsTab' }); }
}
function updateMorale(t) {
  var last = S.moraleT || t; S.moraleT = t; var dt = (t - last) / HOUR; if (dt <= 0) return;
  var m = moraleNow();
  if (m < MORALE_SOFT) m = Math.min(MORALE_SOFT, m + MORALE_REGEN * dt);
  else if (m > MORALE_SOFT) m = Math.max(MORALE_SOFT, m - moraleFade() * dt / 24);
  S.morale = m;
  if (m > MORALE_RELIC && placedRelics().length) {
    var hrs = (m - MORALE_RELIC) / (moraleFade() / 24);
    if (hrs <= 1 && !S.moraleWarn) { S.moraleWarn = true; notice({ icon: 'morale', color: 'y', title: 'Morale under ' + MORALE_RELIC + ' within the hour', go: 'relicsTab' }); }
  }
  relicWatch();
}
function slotsTotal(v) {
  var r = bLevel(v, 'manor'), p = bLevel(v, 'throneKeep');
  return (r >= 10 ? 1 : 0) + (r >= 20 ? 1 : 0) + (p >= 10 ? 1 : 0) + (p >= 15 ? 1 : 0) + (p >= 20 ? 1 : 0);
}
// ---------- Outposts (Efraim, Dec 13): replace annexing; up to 3 per village on cleared wildlands within 3 fields ----------
var OUTPOST_MAX = 3, OUTPOST_COST = [1400, 1500, 1300, 1200], OUTPOST_HON = 25;
function wildSlots(v) { return OUTPOST_MAX; }
function outpostName(t) { var ot = WILD_TYPES[t.ot], r = ot && ot.bonus.length ? ot.bonus[0][0] : 3; return ['Lumber Camp', 'Quarry', 'Mine', 'Farmstead'][r]; }
function outpostsTotal() { var n = 0; for (var k in S.tiles) if (S.tiles[k].t === 'wild' && S.tiles[k].owner) n++; return n; }
function outpostCost(v) { var n = wildsOwned(v); return { res: OUTPOST_COST.map(function (c) { return c * (n + 1); }), hon: Math.round(OUTPOST_HON * (outpostsTotal() + 1) * (1 - heq('clSurvey') / 200)) }; }
function outpostBlock(v, x, y) {
  var t = tileAt(x, y); if (!t || t.t !== 'wild') return 'Only a wildland can take an outpost';
  if (t.owner) return 'This wildland already has an outpost';
  if (Math.abs(x - v.x) > 3 || Math.abs(y - v.y) > 3) return 'Too far: an outpost must be within 3 fields of ' + v.name;
  updateTile(t, S.now); if (sumUnits(t.an)) return 'Clear the monsters first';
  if (wildsOwned(v) >= OUTPOST_MAX) return v.name + ' already has ' + OUTPOST_MAX + ' outposts';
  var c = outpostCost(v); if (!canAfford(v, c.res)) return 'Not enough resources in ' + v.name;
  if (honour() < c.hon) return 'Not enough Honour (' + fmt4(honour()) + ' / ' + fmt4(c.hon) + ')';
  return null;
}
function buildOutpost(v, x, y) {
  var why = outpostBlock(v, x, y); if (why) return why;
  var t = tileAt(x, y), c = outpostCost(v);
  pay(v, c.res); S.honour -= c.hon; t.owner = v.id; t.res = [0, 0, 0, 0];
  report({ kind: 'info', color: 'g', title: v.name + ' built a ' + outpostName(t) + ' at (' + x + ', ' + y + ')', notes: [WILD_TYPES[t.ot].name + ' for ' + v.name + '.'] });
  stat('outposts', 1);
  return null;
}
function wildsOwned(v) { var n = 0; for (var k in S.tiles) if (S.tiles[k].t === 'wild' && S.tiles[k].owner === v.id) n++; return n; }

function processTraining(v, t) {
  for (var i = 0; i < v.train.length; i++) {
    var q = v.train[i];
    var done = Math.min(q.n, Math.max(0, Math.floor((t - q.start) / q.each)));
    if (done > q.done) { v.units[q.uid] = (v.units[q.uid] || 0) + done - q.done; q.done = done; }
  }
  v.train = v.train.filter(function (q) { return q.done < q.n; });
}
function starve(v) {
  // kill units until crop production is no longer negative
  var guard = 0;
  while (production(v).net[3] < 0 && guard++ < 5000) {
    var ids = Object.keys(v.units).filter(function (k) { return v.units[k] > 0; });
    if (!ids.length) break;
    ids.sort(function (a, b) { return UNIT[b].up - UNIT[a].up; });
    var id = ids[0], need = Math.ceil(-production(v).net[3] / UNIT[id].up);
    var kill = Math.min(v.units[id], Math.max(1, need));
    v.units[id] -= kill; cleanUnits(v.units);
    report({ kind: 'info', color: 'r', title: v.name + ': ' + kill + ' ' + UNIT[id].name + ' starved', notes: ['Your granary ran empty while grain production was negative.'] });
  }
}
function updateVillage(v, t) {
  if (t <= v.last) return;
  processTraining(v, t);
  var dt = (t - v.last) / HOUR, pr = production(v), cap = capacity(v);
  for (var r = 0; r < 4; r++) v.res[r] = Math.min(cap[r], v.res[r] + pr.net[r] * dt);
  if (v.res[3] < 0) { v.res[3] = 0; starve(v); }
  if (v.loyalty < 100) v.loyalty = Math.min(100, v.loyalty + dt * SPEED);
  v.last = t;
}
function updateChampion(t) {
  var h = S.champion; if (!h) return;
  var dt = (t - h.last) / HOUR;
  if (h.alive && h.health < 100) h.health = Math.min(100, h.health + dt * championRegen() / 24 * SPEED);
  h.last = t;
}
function updateAll(t) { S.villages.forEach(function (v) { updateVillage(v, t); }); updateChampion(t); updateMorale(t); }

// remote tiles (wilds, abandoned villages, Ashen) accumulate resources lazily
function tileProd(t) {
  // 3x speed: 30/h of every resource, the bonus resource 120/h (+25%) or 240/h (+50%)
  if (t.t === 'wild') { var p = [10, 10, 10, 10]; WILD_TYPES[t.ot].bonus.forEach(function (x) { p[x[0]] = x[1] / 25 * 40; }); return p.map(function (x) { return x * SPEED; }); }
  return [t.prod * SPEED, t.prod * SPEED, t.prod * SPEED, t.prod * SPEED];
}
function tileCap(t) { return t.t === 'wild' ? 3000 : t.cap; }
function wildCleared(t) {
  if (t.t !== 'wild' || sumUnits(t.an)) return;
  t.clearAt = S.now; // G: monsters stay away 24h after each clear, then return about one an hour
  if (!t.cleared) { t.cleared = true; t.last = S.now; }
}
function updateTile(t, now) {
  if (!t.res || t.owner) return;
  if (t.t === 'wild' && !t.cleared) { t.last = now; return; } // no production until its first monsters are cleared
  var dt = (now - t.last) / HOUR; if (dt <= 0) return;
  var p = tileProd(t), c = tileCap(t);
  for (var r = 0; r < 4; r++) t.res[r] = Math.min(c, t.res[r] + p[r] * dt);
  if (t.loyalty != null && t.loyalty < 100) t.loyalty = Math.min(100, t.loyalty + dt * SPEED);
  t.last = now;
}

// ---------- construction ----------
function buildCost(kind, id, lvl) {
  var base, k;
  if (kind === 'f') { base = FIELD_BASE[id].cost; k = FIELD_K; }
  else { base = BUILD[id].cost; k = BUILD[id].k; }
  var st = kind === 'b' && BUILD[id].steep && lvl >= BUILD[id].steep ? Math.pow(1.15, lvl - BUILD[id].steep + 1) : 1;
  return base.map(function (c) { return r5(c * Math.pow(k, lvl - 1) * st); });
}
function buildTime(v, kind, id, lvl) {
  var t;
  if (kind === 'f') { var b = FIELD_BASE[id].t; t = lvl <= 10 ? b * Math.pow(FIELD_TK, lvl - 1) : b * Math.pow(FIELD_TK, 9) * Math.pow(FIELD_TK2, lvl - 10); }
  else t = BUILD[id].t * Math.pow(BUILD[id].tk, lvl - 1);
  var mb = Math.max(1, bLevel(v, 'main'));
  return Math.max(5, Math.round(t / SPEED * hallSpeed(mb) * (championHere(v) ? 1 - 0.02 * sk('builder') : 1))) * 1000;
}
function queuedLevels(v, kind, slot) { return v.queue.filter(function (q) { return q.kind === kind && q.slot === slot; }).length; }
function lane(kind) { return 'all'; }
function maxQueue() { return 5; }
// a building level speeds its work: level 20 does it in about half the time
function hallSpeed(l) { return 1 / (1 + 0.05 * (Math.max(1, l) - 1)); }
function canAfford(v, cost) { for (var r = 0; r < 4; r++) if (v.res[r] < cost[r]) return false; return true; }
function pay(v, cost, mult) { mult = mult || 1; for (var r = 0; r < 4; r++) v.res[r] -= cost[r] * mult; }
// Dawnspire shards (Efraim, Dec 13): each shard opens a band of 10 levels. A band whose line the Ashen break (the Dawnspire falls
// below its first level) loses its shard, and a new shard is needed to build past it again.
function dsBands() { return S.dsBands || 0; }
function spireMax() { return Math.min(100, (dsBands() + (S.shards || 0)) * 10); }
function dsBandLoss(lvl) { var keep = Math.floor(lvl / 10) + 1; if (dsBands() > keep) { var lost = dsBands() - keep; S.dsBands = keep; return lost; } return 0; }
function reqMet(v, id) {
  var d = BUILD[id], miss = [];
  for (var r in d.req) {
    var need = d.req[r], have;
    if (r === 'fields') { have = Math.min.apply(null, v.f); if (have < need) miss.push('every field at level ' + need); }
    else if (r.indexOf('field') === 0) { have = fieldMaxLevel(v, +r.slice(5)); if (have < need) miss.push(FIELD_BASE[+r.slice(5)].name + ' ' + need); }
    else { have = bLevel(v, r); if (have < need) miss.push(BUILD[r].name + ' ' + need); }
  }
  [].concat(d.excl || []).forEach(function (x) { if (hasBuilding(v, x)) miss.push('not with ' + BUILD[x].name); });
  if (d.people && d.people !== S.people) miss.push(PEOPLES[d.people].name + ' only');
  if (d.notPeople && d.notPeople === S.people) miss.push('not for the ' + PEOPLES[d.notPeople].name);
  if (d.capitalOnly && !isCapital(v)) miss.push('capital only');
  if (d.notCapital && isCapital(v)) miss.push('not in the capital');
  if (d.unique && id !== 'throneKeep' && S.villages.some(function (o) { return o !== v && hasBuilding(o, id); })) miss.push('only one per empire');
  if (id === 'throneKeep' && S.villages.some(function (o) { return o !== v && hasBuilding(o, id) && bLevel(o, id) === 0; })) miss.push('another Throne Keep is already being raised');
  if (d.spireOnly && !v.spire && !(id !== 'dawnspire' && relicHas('storage', v))) miss.push(id === 'dawnspire' ? 'Dawnspire village only' : 'Dawnspire village or a Stonewright\'s Codex relic');
  if (d.multi && hasBuilding(v, id)) {
    var allMax = true; for (var s in v.b) if (v.b[s].id === id && v.b[s].lvl < d.max) allMax = false;
    if (!allMax) miss.push('the existing one at level ' + d.max);
  } else if (!d.multi && hasBuilding(v, id)) miss.push('already built');
  return miss;
}
// returns {ok, why, cost, time, lvl}
function upgradeInfo(v, kind, slot, ptype) {
  var cur, id, max;
  if (kind === 'f') {
    cur = v.f[slot]; id = v.ft[slot] >= 0 ? v.ft[slot] : ptype; max = fieldMax(v);
    if (kobAt(v, slot)) return { ok: false, why: 'Kobolds hold this patch: clear them first' };
    if (id == null || !(id >= 0 && id <= 3)) return { ok: false, why: 'Pick what to build on this patch' };
    if (queuedLevels(v, 'fc', slot)) return { ok: false, why: 'This patch is being changed' };
  }
  else { var b = v.b[slot]; if (!b) return { ok: false, why: 'empty' }; cur = b.lvl; id = b.id; max = BUILD[id].max; if (id === 'dawnspire') max = Math.min(max, spireMax()); }
  var lvl = cur + queuedLevels(v, kind, slot) + 1;
  var res = { lvl: lvl, cost: null, time: 0, ok: true, why: '' };
  if (lvl > max) { res.ok = false; res.why = id === 'dawnspire' ? 'Needs a Dawn Shard (from Dawnspire contracts) to build past level ' + (lvl - 1) : 'Maximum level reached'; return res; }
  res.cost = buildCost(kind, id, lvl); res.time = buildTime(v, kind, id, lvl);
  var cap = capacity(v);
  for (var r = 0; r < 4; r++) if (res.cost[r] > cap[r]) { res.ok = false; res.why = 'Upgrade your ' + (r === 3 ? 'granary' : 'warehouse') + ' first'; return res; }
  if (v.queue.length >= maxQueue()) { res.ok = false; res.why = 'Build queue is full'; return res; }
  if (!canAfford(v, res.cost)) { res.ok = false; res.why = 'Not enough resources'; }
  return res;
}
function enqueue(v, kind, slot, newId) {
  if (kind === 'f') { // newId = the patch type (0-3) when building on an empty patch
    var empty = !(v.ft[slot] >= 0), fi = upgradeInfo(v, 'f', slot, newId);
    if (!fi.ok) return fi.why;
    if (empty) v.ft[slot] = newId;
    newId = null;
  } else if (newId) {
    if (v.b[slot]) return 'Slot taken';
    var miss = reqMet(v, newId); if (miss.length) return 'Requires ' + miss.join(', ');
    v.b[slot] = { id: newId, lvl: 0 };
  }
  var info = upgradeInfo(v, kind, slot);
  if (!info.ok) { if (newId && v.b[slot].lvl === 0 && !queuedLevels(v, kind, slot)) delete v.b[slot]; return info.why; }
  pay(v, info.cost);
  if (kind === 'b' && v.b[slot].id === 'dawnspire') { var band = Math.ceil(info.lvl / 10); while (dsBands() < band && (S.shards || 0) > 0) { S.shards--; S.dsBands = dsBands() + 1; } }
  var ln = lane(kind), start = S.now;
  v.queue.forEach(function (q) { if (q.lane === ln && q.end > start) start = q.end; });
  var q = { id: nid(), kind: kind, slot: slot, lvl: info.lvl, lane: ln, start: start, end: start + info.time, cost: info.cost };
  q.name = kind === 'f' ? FIELD_BASE[v.ft[slot]].name : BUILD[v.b[slot].id].name;
  v.queue.push(q);
  addEvent({ t: q.end, type: 'build', vid: v.id, qid: q.id });
  return null;
}
function cancelBuild(v, qid) {
  var q = v.queue.find(function (x) { return x.id === qid; }); if (!q) return;
  var later = v.queue.some(function (x) { return x.lane === q.lane && x.start >= q.end; });
  if (later) return 'Cancel the later item in this queue first';
  v.queue = v.queue.filter(function (x) { return x !== q; });
  for (var r = 0; r < 4; r++) v.res[r] = Math.min(capacity(v)[r], v.res[r] + q.cost[r]);
  removeEvents(function (e) { return e.type === 'build' && e.qid === qid; });
  if (q.kind === 'b' && v.b[q.slot] && v.b[q.slot].lvl === 0 && !queuedLevels(v, 'b', q.slot) && v.b[q.slot].id !== 'dawnspire') delete v.b[q.slot];
  if (q.kind === 'f' && !v.f[q.slot] && !queuedLevels(v, 'f', q.slot)) v.ft[q.slot] = -1; // an unbuilt patch goes back to empty
  return null;
}
function onBuild(e) {
  var v = vById(e.vid); if (!v) return;
  var q = v.queue.find(function (x) { return x.id === e.qid; }); if (!q) return;
  v.queue = v.queue.filter(function (x) { return x !== q; });
  if (typeof onBuildDone === 'function') onBuildDone(v, q, e.t);
  if (q.kind === 'fc') { v.ft[q.slot] = q.to; return; } // a patch changed type: same level, new resource
  if (q.kind === 'f') v.f[q.slot] = q.lvl; else if (v.b[q.slot]) v.b[q.slot].lvl = v.b[q.slot].id === 'dawnspire' ? Math.min(q.lvl, v.b[q.slot].lvl + 1) : q.lvl; // a Dawnspire knocked down by ballistae only gains one level per finished construction
  stat('levels', 1);
  if (q.kind === 'b' && q.lvl === 1 && v.b[q.slot] && v.b[q.slot].id === 'throneKeep') moveCapital(v);
  if (q.kind === 'b' && v.b[q.slot] && v.b[q.slot].id !== 'dawnspire') { var bd = BUILD[v.b[q.slot].id]; if (bd && bd.max >= 10 && q.lvl === bd.max) chron('The ' + bd.name + ' of ' + v.name + ' was completed to its full height.'); }
  if (q.kind === 'b' && v.b[q.slot] && v.b[q.slot].id === 'dawnspire') {
    notice({ icon: 'spire', color: 'b', title: 'Dawnspire level ' + q.lvl, go: 'village' }); if (q.lvl % 10 === 0) chron('The Dawnspire rose to level ' + q.lvl + '.');
    if (q.lvl >= 100 && !S.won) { S.won = S.now; S.wonBy = 'dawnspire'; report({ kind: 'info', color: 'g', title: 'Victory! Your Dawnspire is complete.' }); }
    else if (q.lvl === 99 && !S.lastStand) { S.lastStand = S.now; ashenFinal(v); }
    else if (q.lvl % 10 === 0) { // Efraim (Dec 14): each finished stage of 10 levels brings an Ashen siege about 12 hours later
      S.siege = { vid: v.id, lvl: q.lvl, at: S.now + SIEGE_DELAY };
      report({ kind: 'info', color: 'r', title: 'Stage ' + (q.lvl / 10) + ' of the Dawnspire is finished. The Ashen are gathering a siege', notes: ['In about 12 hours an Ashen siege sets out against ' + v.name + '. Hold it and you earn ' + fmt4(siegeHonour(q.lvl / 10)) + ' Honour; if it breaks through, the Dawnspire loses levels.'] });
    }
  }
}

// ---------- troops: research, forgeHall, training ----------
function researched(v, uid) { var u = UNIT[uid]; return !u.req || v.research.indexOf(uid) >= 0; }
function reqMissing(v, uid) {
  var u = UNIT[uid], miss = [];
  if (!u.req) return miss;
  for (var b in u.req) if (bLevel(v, b) < u.req[b]) miss.push(BUILD[b].name + ' ' + u.req[b]);
  return miss;
}
function researchCost(uid) { return UNIT[uid].cost.map(function (c) { return r5(c * 3.5); }); }
function researchTime(v, uid) { return Math.round(UNIT[uid].t * 2.5 / SPEED * hallSpeed(bLevel(v, 'loreHall'))) * 1000; }
function startResearch(v, uid) {
  if (v.researching) return 'Already researching';
  if (researched(v, uid)) return 'Already researched';
  if (reqMissing(v, uid).length) return 'Requires ' + reqMissing(v, uid).join(', ');
  var c = researchCost(uid); if (!canAfford(v, c)) return 'Not enough resources';
  pay(v, c);
  v.researching = { uid: uid, end: S.now + researchTime(v, uid) };
  addEvent({ t: v.researching.end, type: 'research', vid: v.id });
  return null;
}
function smithCost(uid, lvl) { return UNIT[uid].cost.map(function (c) { return r5(c * (2 + lvl) * Math.pow(1.06, lvl)); }); }
function smithTime(v, uid, lvl) { return Math.round(UNIT[uid].t * 1.4 * Math.pow(1.11, lvl) / SPEED * hallSpeed(bLevel(v, 'forgeHall'))) * 1000; }
function startSmith(v, uid) {
  if (v.smithing) return 'Forge is busy';
  var lvl = v.smith[uid] || 0;
  if (lvl >= bLevel(v, 'forgeHall')) return 'Upgrade the forge first';
  if (!researched(v, uid)) return 'Research it first';
  var c = smithCost(uid, lvl); if (!canAfford(v, c)) return 'Not enough resources';
  pay(v, c);
  v.smithing = { uid: uid, lvl: lvl + 1, end: S.now + smithTime(v, uid, lvl) };
  addEvent({ t: v.smithing.end, type: 'smith', vid: v.id });
  return null;
}
function greatOf(b) { return null; } // the Grand Barracks and Grand Stables were removed in #26
function trainLane(u, great) { return great ? greatOf(u.b) : u.b; }
function trainBuildingLevel(v, u, great) {
  if (great) return bLevel(v, greatOf(u.b));
  if (u.b === 'manor') return Math.max(bLevel(v, 'manor'), bLevel(v, 'throneKeep'));
  return bLevel(v, u.b);
}
function expansionCapacity(v, kind) {
  var free = slotsTotal(v) - v.slotsUsed;
  if (free <= 0) return 0;
  var have = 0;
  myUnits().forEach(function (u) {
    if (u.k !== 'settler' && u.k !== 'chief') return;
    // one settler wagon or one chief per free slot (Dec 13: a wagon replaces the old three settlers)
    have += (v.units[u.id] || 0);
    v.train.forEach(function (q) { if (q.uid === u.id) have += (q.n - q.done); });
    S.moves.forEach(function (m) { if (m.owner === 'p' && m.from === v.id && m.units && m.units[u.id]) have += m.units[u.id]; });
  });
  return Math.max(0, free - have);
}
function maxTrainable(v, uid, great) {
  var u = UNIT[uid], m = Infinity, mul = great ? 3 : 1;
  for (var r = 0; r < 4; r++) m = Math.min(m, Math.floor(v.res[r] / (u.cost[r] * mul)));
  if (u.k === 'settler' || u.k === 'chief') m = Math.min(m, expansionCapacity(v, u.k));
  return Math.max(0, m);
}
function canTrain(v, uid, great) {
  var u = UNIT[uid];
  if (trainBuildingLevel(v, u, great) < 1) return 'Needs ' + BUILD[great ? greatOf(u.b) : u.b].name;
  if (!researched(v, uid)) return 'Research in the Hall of Lore first';
  return null;
}
function trainTime(v, u, great) {
  var f = 1;
  if (championAt(v.id)) f -= influenceTrain(); // Efraim (Dec 16): Influence speeds up training where the champion stays
  return Math.max(1000, Math.round(u.t / SPEED / (1 + 0.2 * (trainBuildingLevel(v, u, great) - 1)) * f * relicVal('drum', v) / ebMul('rec') * 1000));
}
function train(v, uid, n, great) {
  n = Math.floor(n); if (!(n > 0)) return 'Enter an amount';
  var u = UNIT[uid], why = canTrain(v, uid, great); if (why) return why;
  if (n > maxTrainable(v, uid, great)) return 'Not enough resources' + (u.k === 'settler' || u.k === 'chief' ? ' or expansion slots' : '');
  pay(v, u.cost, n * (great ? 3 : 1));
  var ln = trainLane(u, great), start = S.now;
  v.train.forEach(function (q) { if (q.lane === ln) start = Math.max(start, q.start + q.each * q.n); });
  v.train.push({ lane: ln, uid: uid, n: n, done: 0, each: trainTime(v, u, great), start: start, at: S.now, g: great ? 1 : 0 });
  stat('trained', n);
  return null;
}
// Efraim (Dec 12): a training order can be cancelled for 10 seconds after it is placed, with a full refund of the units not yet trained
var TRAIN_UNDO_MS = 10000;
function trainUndoLeft(q) { return q && q.at ? Math.max(0, q.at + TRAIN_UNDO_MS - S.now) : 0; }
function cancelTrain(v, i) {
  var q = v.train[i]; if (!q) return 'Not found';
  if (!trainUndoLeft(q)) return 'Too late to cancel this order';
  processTraining(v, S.now); if (v.train[i] !== q) return 'Already trained';
  var left = q.n - q.done, u = UNIT[q.uid], cap = capacity(v), mul = q.g ? 3 : 1;
  for (var r = 0; r < 4; r++) v.res[r] = Math.min(Math.max(cap[r], v.res[r]), v.res[r] + u.cost[r] * mul * left);
  v.train.splice(i, 1);
  // later orders in the same lane move up
  var cursor = Math.max(S.now, q.start);
  v.train.filter(function (x) { return x.lane === q.lane && x.start > q.start; }).sort(function (a, b) { return a.start - b.start; }).forEach(function (x) { if (!x.done && x.start > cursor) x.start = cursor; cursor = x.start + x.each * x.n; });
  stat('trained', -left);
  return null;
}

// ---------- combat ----------
// each Forge level adds 2% (Stoneborn 3%)
function smithMul(smith, id) { return (1 + 0.02 * ((smith && smith[id]) || 0) * (smith ? people().forgeMul : 1)) * (smith ? ebMul('met') * (1 + 0.01 * deepForgeLvl()) : 1); } // smith is only set for your own troops
// side: {units, smith, champion: {str, bonus} }
function battle(att, defs, opt) {
  var Ai = 0, Ac = 0, N = 0;
  for (var id in att.units) {
    var u = UNIT[id], n = att.units[id]; N += n;
    var a = u.a * n * smithMul(att.smith, id);
    if (u.k === 'cav') Ac += a; else Ai += a;
  }
  if (att.champion) {
    if (att.champion.cav) Ac += att.champion.str; else Ai += att.champion.str; N += 1;
    var w = att.champion.wpn;
    if (w && att.units[w.uid]) { var add = w.b * att.units[w.uid]; if (UNIT[w.uid].k === 'cav') Ac += add; else Ai += add; }
  }
  var bonus = (att.champion ? 1 + att.champion.bonus : 1) * (opt.attMul || 1);
  Ai *= bonus; Ac *= bonus;
  var A = Ai + Ac;
  var fi = A > 0 ? Ai / A : 1, fc = A > 0 ? Ac / A : 0;
  var D = 0;
  defs.forEach(function (d) {
    var dd = 0;
    for (var id in d.units) {
      var u = UNIT[id], n = d.units[id]; N += n;
      dd += n * (u.di * fi + u.dc * fc) * smithMul(d.smith, id);
    }
    if (d.dbonus) dd *= 1 + d.dbonus;
    if (d.champion) { dd += d.champion.str; N += 1; if (d.champion.wpn && d.units[d.champion.wpn.uid]) dd += d.champion.wpn.b * d.units[d.champion.wpn.uid]; dd *= 1 + d.champion.bonus; }
    D += dd;
  });
  D = (D + (opt.baseDef || 0)) * Math.pow(opt.wallBonus || 1, opt.wall || 0);
  // loss curve: 1.5 for small fights, easing to 1.3 for huge ones (100,000 fighters)
  var K = Math.max(1.3, 1.5 - 0.04 * Math.log10(Math.max(N, 1)));
  var res = { A: A, D: D };
  if (A > 0 && A === D) { // equal strength: each side loses half, rounded down per unit type, so a lone unit lives and 1 of 2 dies; the attack does not win
    res.win = false; res.tie = true; res.attLoss = 0.5; res.defLoss = 0.5;
  } else if (A > D) {
    var x = D > 0 ? Math.pow(D / A, K) : 0;
    res.win = true;
    if (opt.raid) { res.attLoss = x / (1 + x); res.defLoss = 1 / (1 + x); } else { res.attLoss = x; res.defLoss = 1; }
  } else {
    var y = D > 0 ? Math.pow(A / D, K) : 0;
    res.win = false;
    if (opt.raid) { res.attLoss = 1 / (1 + y); res.defLoss = y / (1 + y); } else { res.attLoss = 1; res.defLoss = y; }
  }
  return res;
}
// won = this side won the fight (Efraim, Dec 11): a troop only dies when it is overpowered, so the
// winner's losses round DOWN (1 rider of 165 beats 164 and lives); other losses round to nearest, an exact half rounds down.
function applyLoss(units, frac, won) {
  var lost = {};
  for (var id in units) {
    var l = Math.min(units[id], won ? Math.floor(units[id] * frac + 1e-9) : Math.ceil(units[id] * frac - 0.5 - 1e-9));
    if (l > 0) { lost[id] = l; units[id] -= l; }
  }
  cleanUnits(units);
  return lost;
}
function demolishCost(l) { return Math.round(3 + l * 1.6 + 0.1 * l * l); }
function demolish(lvl, power) {
  var down = 0;
  while (lvl > 0 && power >= demolishCost(lvl)) { power -= demolishCost(lvl); lvl--; down++; }
  return { lvl: lvl, down: down };
}
function lootFrom(store, hidden, capacity) {
  var avail = store.map(function (x, i) { return Math.max(0, Math.floor(x - hidden[i])); });
  var take = [0, 0, 0, 0], left = capacity, open = [0, 1, 2, 3];
  while (left > 0.5 && open.length) {
    var share = left / open.length, next = [];
    open.forEach(function (r) {
      var can = avail[r] - take[r], t = Math.min(can, share);
      take[r] += t; left -= t;
      if (avail[r] - take[r] > 0.5) next.push(r);
    });
    open = next;
    if (share < 1) break;
  }
  return take.map(Math.floor);
}
function carryOf(units) { var c = 0; for (var id in units) c += UNIT[id].cap * units[id]; return c; }
function slowest(units, champion) {
  var s = Infinity;
  for (var id in units) if (units[id] > 0) s = Math.min(s, UNIT[id].sp);
  if (champion && s !== Infinity) s *= commandMul(); // Command: units with the champion march faster
  if (champion) s = Math.min(s, championSpeed());
  return s === Infinity ? 7 : s;
}
function travelMs(fx, fy, x, y, sp, ts) {
  var d = dist(fx, fy, x, y), v = sp * TROOP_SPEED, h;
  if (ts && d > 20) h = 20 / v + (d - 20) / (v * (1 + 0.1 * ts)); else h = d / v;
  return Math.max(1000, Math.round(h * HOUR));
}

// ---------- sending troops ----------
function sendTroops(v, x, y, units, type, opt) {
  opt = opt || {};
  units = cleanUnits(copy(units || {}));
  if (bLevel(v, 'musterField') < 1) return 'Build a Muster Field first';
  for (var id in units) if ((v.units[id] || 0) < units[id]) return 'Not enough ' + UNIT[id].name;
  for (var id2 in units) if (UNIT[id2].people === 'nature') return 'Captured monsters cannot leave the village';
  var withChampion = !!opt.champion;
  if (withChampion && !championAt(v.id)) return 'Your champion is not in this village';
  if (!sumUnits(units) && !withChampion) return 'Select some troops';
  if (!inMap(x, y)) return 'Outside the map';
  if (x === v.x && y === v.y) return 'That is this village';
  var t = tileAt(x, y);
  if (type === 'settle') {
    var sid = myUnits()[9].id;
    if ((units[sid] || 0) !== 1 || sumUnits(units) !== 1 || withChampion) return 'Send exactly 1 settler wagon';
    if (t) return 'That tile is not an empty valley';
    if (!isClaimed(x, y)) return 'Claim this land first: your champion must clear it (Claim this land on the map)';
    if (S.moves.some(function (mv) { return mv.owner === 'p' && mv.type === 'settle'; })) return 'Only one founding at a time: a wagon is already on the road';
    var cb = charterBlock(); if (cb) return cb;
  } else if (type === 'reinforce') {
    if (!t || t.t !== 'village') return 'You can only reinforce your own villages';
  } else if (type === 'adventure') {
    // validated by caller
  } else {
    if (!t) return 'Nothing to attack there';
    if (t.t === 'village') return 'That is your own village';
    if (t.t === 'wild' && t.owner) return 'That wildland is already yours';
    var pb = attackBlocked(t); if (pb) return pb;
    if (type === 'scout') { for (var s in units) if (UNIT[s].k !== 'scout') return 'Scouting uses scouts only'; if (withChampion) return 'Scouting uses scouts only'; }
  }
  for (var id3 in units) { v.units[id3] -= units[id3]; }
  cleanUnits(v.units);
  if (withChampion) S.champion.status = 'moving';
  var ms = travelMs(v.x, v.y, x, y, slowest(units, withChampion) * relicVal('horn', v), longTripLvl(v));
  if (withChampion && type === 'adventure' && heq('clRider')) ms = Math.round(ms / (1 + heq('clRider') / 100));
  if (withChampion && type === 'adventure' && opt.ct && opt.ct.claim && heq('clSurvey')) ms = Math.round(ms * (1 - heq('clSurvey') / 100));
  if (type === 'raid' && sk('swift')) ms = Math.round(ms / (1 + 0.05 * sk('swift')));
  var arrive = S.now + ms;
  var m = { id: nid(), type: type, owner: 'p', from: v.id, fx: v.x, fy: v.y, x: x, y: y, units: units, champion: withChampion, start: S.now, arrive: arrive };
  if (opt.cats) m.cats = opt.cats;
  if (opt.fe) m.fe = opt.fe;
  if (opt.adv) m.adv = opt.adv;
  if (opt.ct) m.ct = opt.ct;
  if (withChampion && opt.cages) m.cages = Math.min(opt.cages, S.champion.items.snare || 0);
  if (m.cages) S.champion.items.snare -= m.cages;
  S.moves.push(m);
  addEvent({ t: arrive, type: 'arrive', mid: m.id });
  if (type === 'raid' || type === 'attack') stat('raids', 1);
  return null;
}
function sendReturn(m, units, extra) {
  var v = vById(m.from);
  if (!v) return;
  var hasChampion = extra && extra.champion;
  if (!sumUnits(units) && !hasChampion && !(extra && extra.carry)) return;
  var ms = travelMs(m.x, m.y, v.x, v.y, slowest(units, hasChampion) * relicVal('horn', v), longTripLvl(v));
  if (hasChampion && m.type === 'adventure' && heq('clRider')) ms = Math.round(ms / (1 + heq('clRider') / 100));
  if (hasChampion && m.type === 'adventure' && m.ct && m.ct.claim && heq('clSurvey')) ms = Math.round(ms * (1 - heq('clSurvey') / 100));
  var arrive = S.now + ms;
  var r = { id: nid(), type: 'return', owner: 'p', from: m.from, fx: m.x, fy: m.y, x: v.x, y: v.y, units: units, champion: hasChampion, start: S.now, arrive: arrive, loot: (extra && extra.loot) || null, plan: extra && extra.plan, art: extra && extra.art, fe: m.fe };
  S.moves.push(r);
  addEvent({ t: arrive, type: 'arrive', mid: r.id });
}
function championSide() {
  return { str: championStrength(), bonus: commandMul() - 1 + 0.02 * sk('battleCry') + heq('wPole') / 100, wpn: championWeapon(), cav: !!heq('horse') };
}
function championDefSide() { return { str: championStrength(), bonus: commandMul() - 1 + 0.02 * sk('shieldWall'), wpn: championWeapon() }; }
// Command: units with the champion get +0.2% to every stat per point. Influence: faster training where he stays.
function commandMul() { return 1 + (S.champion ? S.champion.pts.off : 0) * 0.002; }
function influenceMul() { return 1; } // Dec 16: Influence no longer shortens banners
// Influence (Efraim, Dec 16): troops train 0.2% faster per point in the village where the champion stays (20% at 100)
function influenceTrain() { return (S.champion ? S.champion.pts.def : 0) * 0.002; }
function meadOn() { return false; } // the Mead Hall was removed in #26
function startMead(v) {
  var lvl = bLevel(v, 'brewery'); if (!lvl) return 'Needs a Mead Hall';
  if (meadOn()) return 'A mead festival is already running';
  if (!canAfford(v, MEAD.cost)) return 'Not enough resources';
  pay(v, MEAD.cost);
  S.mead = S.now + Math.round(MEAD.hours * HOUR / SPEED);
  addEvent({ t: S.mead, type: 'meadEnd' });
  return null;
}
function maxBrewery() { return 0; }
function attackMul(t) {
  var m = 1;
  if (meadOn()) m *= 1 + maxBrewery() / 100;
  return m;
}
function championHit(frac, reportNotes, patch) {
  var h = S.champion;
  var dmg = Math.round(frac * 100);
  if (frac >= 0.9) dmg = 100; else if (patch) dmg = Math.round(dmg * brigMul());
  h.health -= dmg;
  if (h.health <= 0) { h.health = 0; h.alive = false; h.status = 'dead'; reportNotes.push('Your champion fell in battle.'); return false; }
  if (dmg > 0) reportNotes.push('Your champion lost ' + dmg + ' health.');
  return true;
}
// Efraim (Dec 12): the champion always gains experience, even while dead; levelling up does not revive him
function championXp(xp) {
  var h = S.champion; if (!h || !(xp > 0)) return;
  h.xp += Math.round(xp * (1 + heq('kJournal') / 100) * relicVal('crest', vById(h.vid)));
  while (h.xp >= xpFor(h.level + 1)) {
    h.level++; if (h.alive) h.health = 100;
    var note;
    if (h.level >= CHAMPION_MAX_LEVEL) {
      var full = h.pts.str >= 100 && h.pts.off >= 100 && h.pts.def >= 100 && h.pts.res >= 100;
      h.pts.str = h.pts.off = h.pts.def = h.pts.res = 100; h.free = 0;
      note = (h.alive ? 'Fully healed. ' : 'Still dead: revive him to fight again. ') + (full ? 'All attributes are already at their maximum.' : 'Every attribute is now at its maximum of 100.');
    } else { h.free += 4; note = (h.alive ? 'Fully healed. ' : 'Still dead: revive him to fight again. ') + '4 new attribute points to spend.'; }
    var sp = legacyCatchUp(); notice({ icon: 'level', color: 'b', title: 'Champion level ' + h.level + (h.free ? ' · ' + h.free + ' points to spend' : '') + (sp ? ' · new skill point' : ''), go: 'champion' }); if (h.level % 10 === 0) chron('The champion grew in renown and reached level ' + h.level + '.'); void note;
  }
}
function xpFor(l) { return 25 * l * (l + 1); }
var CHAMPION_MAX_LEVEL = 100;
// rewards grow with the champion: 100% at level 0, +2% per level
function championRewardMul() { return 1 + 0.02 * ((S.champion && S.champion.level) || 0); }
function defenderSmith(t) { return null; }

function onArrive(e) {
  var m = S.moves.find(function (x) { return x.id === e.mid; });
  if (!m) return;
  S.moves = S.moves.filter(function (x) { return x !== m; });
  if (m.owner === 'n') return ashenArrive(m);
  var v = vById(m.from);
  var t = tileAt(m.x, m.y);
  if (m.type === 'return') return arriveHome(m);
  if (m.type === 'trade') return tradeArrive(m);
  if (m.type === 'tradeback') return;
  if (m.type === 'reinforce') {
    var tv = t && t.t === 'village' ? vById(t.vid) : null;
    if (!tv) return sendReturn(m, m.units, { champion: m.champion });
    if (sumUnits(m.units)) { tv.support[m.from] = addUnits(tv.support[m.from] || {}, m.units); }
    if (m.champion) { S.champion.vid = tv.id; S.champion.status = 'home'; }
    report({ kind: 'info', color: 'b', title: 'Reinforcements arrived at ' + tv.name, att: { name: v ? v.name : '', units: m.units, champion: m.champion } });
    return;
  }
  if (m.type === 'settle') return settleArrive(m, v, t);
  if (m.type === 'adventure') return adventureArrive(m);
  if (m.type === 'scout') return scoutArrive(m, v, t);
  return attackArrive(m, v, t);
}
function arriveHome(m) {
  var v = vById(m.from);
  if (!v) return;
  addUnits(v.units, m.units);
  if (m.champion && S.champion.alive) { S.champion.status = 'home'; S.champion.vid = v.id; }
  if (m.loot) { var cap = capacity(v); for (var r = 0; r < 4; r++) v.res[r] = Math.min(cap[r], v.res[r] + m.loot[r]); if (m.type === 'return' && sumUnits(m.units)) stat('loot', m.loot[0] + m.loot[1] + m.loot[2] + m.loot[3]); }
}
function tileDefenders(t) {
  if (t.t === 'wild') return t.an;
  return t.units || {};
}
function tileLabel(t, x, y) {
  if (!t) return 'Valley (' + x + ', ' + y + ')';
  if (t.t === 'wild') return (t.owner ? 'Your wildland' : 'Unoccupied wildland') + ' (' + x + ', ' + y + ')';
  if (t.t === 'village') { var v = vById(t.vid); return (v ? v.name : 'Village') + ' (' + x + ', ' + y + ')'; }
  return t.name + ' (' + x + ', ' + y + ')';
}
function attackArrive(m, v, t) {
  var raid = m.type === 'raid';
  var notes = [];
  var label = tileLabel(t, m.x, m.y);
  if (!t || t.t === 'village' || (t.t === 'wild' && t.owner)) {
    notes.push('There was nothing to fight.');
    report({ kind: raid ? 'raid' : 'attack', color: 'y', title: (v ? v.name : 'Troops') + ' found nothing at ' + label, notes: notes });
    return sendReturn(m, m.units, { champion: m.champion });
  }
  updateTile(t, S.now);
  // champion with Beast Snares captures monsters without a fight
  if (t.t === 'wild' && m.champion && m.cages && sumUnits(t.an)) {
    var per = 1 + sk('tamer'), caught = {}, left = m.cages * per;
    var ids = Object.keys(t.an).sort(function (a, b) { return UNIT[b].di - UNIT[a].di; });
    ids.forEach(function (id) { var c = Math.min(left, t.an[id]); if (c > 0) { caught[id] = c; t.an[id] -= c; left -= c; } });
    cleanUnits(t.an); S.champion.items.snare = (S.champion.items.snare || 0) + Math.floor(left / per); wildCleared(t);
    report({ kind: 'attack', color: 'g', title: 'Your champion snared monsters at ' + label, def: [{ name: 'Captured', units: caught, lost: {} }], notes: ['Captured monsters will defend ' + (v ? v.name : 'your village') + '.'] });
    var back = addUnits(copy(m.units), caught);
    return sendReturn(m, back, { champion: true });
  }
  var defUnits = tileDefenders(t);
  var defBefore = copy(defUnits);
  var attBefore = copy(m.units);
  var wall = t.wall || 0;
  var ashenT = t.t === 'ashen' || t.t === 'spire' || t.t === 'plan' || t.t === 'art';
  var kingHere = ashenT && kingAt(key(m.x, m.y));
  if (kingHere) notes.push('The Ashen King himself defended ' + t.name + ' (+' + fmtNum(kingStr()) + ' defence, +' + Math.round(KING_BONUS * 100) + '% to the garrison).');
  var res = battle({ units: m.units, smith: v ? v.smith : null, champion: m.champion ? championSide() : null }, [{ units: defUnits, champion: kingHere ? kingSide() : null }],
    { raid: raid, wall: wall, wallBonus: t.people ? BUILD[PEOPLES[t.people].wall].wallBonus : 1.025, baseDef: t.t === 'wild' ? 0 : 10, attMul: attackMul() * (ashenT && m.champion ? 1 + heq('wHeavy') / 100 : 1) * (ashenT ? 1 + 0.05 * sk('ashbane') : 1) });
  var attLost = applyLoss(m.units, res.attLoss, res.win);
  var defLost = applyLoss(defUnits, res.defLoss, !res.win);
  if (res.tie) notes.push('Equal strength: each side lost half of every troop type, rounded down (a lone unit lives), and the attack did not win.');
  if (t.t === 'wild') { stat('monsters', sumUnits(defLost)); cleanUnits(t.an); wildCleared(t); }
  var honGot = (t.t === 'wild' || ashenT) ? killHonour(defLost) : 0;
  if (honGot) notes.push('+' + fmt4(honGot) + ' Honour for the ' + (t.t === 'wild' ? 'monsters' : 'Ashen troops') + ' killed.');
  if (ashenT && !res.win) { var mh = moraleHit(); if (mh) notes.push('The defeat cost ' + mh + ' morale.'); }
  var championAlive = m.champion ? championHit(res.attLoss, notes) : false;
  if (t.t === 'wild' && !(m.champion && championAlive) && sumUnits(defLost) && sumUnits(m.units) > 0) { // soldiers without the champion: same bounty into the champion's pouch, no experience
    var sb = Math.round(monsterBounty(defLost) * (1 + 0.05 * sk('scavenger'))); stashAdd([sb, sb, sb, sb]);
    notes.push('Your soldiers collected ' + fmt4(sb * 4) + ' resources (' + sb + ' of each) from the defeated monsters. They wait in the champion\'s resources.');
  }
  if (t.t === 'wild' && m.champion && championAlive && sumUnits(defLost)) {
    var bounty = Math.round(monsterBounty(defLost) * (1 + 0.05 * sk('scavenger'))); stashAdd([bounty, bounty, bounty, bounty]);
    notes.push('Your champion collected ' + fmt4(bounty * 4) + ' resources (' + bounty + ' of each) from the defeated monsters. They wait in the champion\'s resources.');
  }
  if (m.champion) championXp(Math.round(upkeepOf(defLost) * (1 + 0.1 * sk('veteran')))); // XP even if he fell
  var survivors = m.units;
  var won = res.win;
  var loot = null, carryCap = 0;
  if (won || raid) {
    carryCap = Math.floor(carryOf(survivors) * (1 + 0.01 * sunChapelLvl(vById(m.from))) * (m.champion && championAlive ? commandMul() : 1) * (raid ? 1 + 0.05 * sk('plunder') : 1) * (ashenT ? 1 + 0.1 * sk('pillage') : 1));
    if (t.res && carryCap > 0) {
      var hidden = [0, 0, 0, 0].map(function () { return t.cellar || 0; });
      loot = lootFrom(t.res, hidden, carryCap);
      for (var r = 0; r < 4; r++) t.res[r] -= loot[r];
    }
  }
  var extra = { champion: m.champion && championAlive, loot: loot };
  // siege, conquest, wild and plans need a winning normal attack
  if (won && !raid) {
    var rams = 0, cats = 0, chiefs = 0, chiefId = null;
    for (var id in survivors) { var k = UNIT[id].k; if (k === 'ram') rams += survivors[id]; if (k === 'cat') cats += survivors[id]; if (k === 'chief') { chiefs += survivors[id]; chiefId = id; } }
    if (rams && t.wall) { var d = demolish(t.wall, rams * (t.people ? BUILD[PEOPLES[t.people].wall].ramMul : 1) * (1 + 0.05 * sk('siege'))); if (d.down) notes.push('Rams knocked the wall down ' + d.down + ' level' + (d.down > 1 ? 's' : '') + ' (now ' + d.lvl + ').'); t.wall = d.lvl; }
    if (cats && t.pop) {
      var dp = demolish(Math.min(20, Math.round(t.pop / 40)), cats * (1 + 0.05 * sk('siege'))), razable = !raid && (t.t === 'ashen' || t.t === 'spire');
      if (dp.down) {
        t.pop = Math.max(razable ? 0 : 5, t.pop - dp.down * 25);
        if (razable && t.pop <= 0) { delete S.tiles[key(m.x, m.y)]; stat('razed', 1); notes.push('Catapults razed ' + t.name + ' to the ground. Only an empty valley is left.'); chron(t.name + ' was razed to the ground.'); ashenRegroup(); checkPurge(); }
        else notes.push('Catapults damaged buildings; population now ' + t.pop + '.');
      }
    }
    if (t.t === 'wild' && !sumUnits(t.an)) notes.push('The wildland is clear. Within 3 fields of a village you can build an outpost here (see the map).');
    if (chiefs && (t.t === 'inactive' || t.t === 'ashen' || t.t === 'spire')) {
      // Dec 13: a chief plants a banner; the troops that won stay to guard it, and holding it for the full time takes the village
      var bwhy = t.banner ? 'a banner already flies here' : conquerBlock(v);
      if (bwhy) notes.push('Could not plant a banner: ' + bwhy + '.');
      else { plantBanner(t, m.x, m.y, v, survivors, defBefore, m.champion && championAlive, notes); for (var gk in survivors) delete survivors[gk]; }
    }
  }
  t.lastRaid = S.now;
  if (t.t !== 'wild') S.intel[key(m.x, m.y)] = { t: S.now, units: copy(defUnits), wall: t.wall || 0, king: !!kingHere };
  var color = !won ? 'r' : (sumUnits(attLost) || (m.champion && !championAlive) ? 'y' : 'g');
  var full = loot && carryCap > 0 && (loot[0] + loot[1] + loot[2] + loot[3]) >= carryCap * 0.95;
  // always say why units were lost
  var lostN = sumUnits(attLost);
  if (lostN || (m.champion && !championAlive)) {
    var defTxt = Object.keys(defBefore).filter(function (k) { return defBefore[k] > 0; }).map(function (k) { return Math.round(defBefore[k]) + ' ' + UNIT[k].name; }).join(', ') || 'no troops';
    var why = (lostN ? lostN + ' of your ' + sumUnits(attBefore) + ' troops died ' : 'Your champion died ') + (won ? 'winning the fight against ' : 'and lost the fight against ') + defTxt + (wall ? ' behind a level ' + wall + ' wall' : '') + '.';
    if (!won) why += ' The defenders were stronger: send more troops (use Needed in the patrol) or the Simulator first.';
    else if (raid) why += ' A raid always loses some units when the defenders are strong; send more troops so fewer die.';
    notes.unshift('Why: ' + why);
  }
  // farm-list raids that went perfectly make no report; anything with losses is a normal report
  var ffl = m.fe ? patrolListOf(m.fe) : null;
  if (m.fe && color === 'g' && (!ffl || ffl.lossOnly !== false)) { markFarm(m.fe, color, loot, full, false); return sendReturn(m, survivors, extra); }
  report({
    kind: m.fe && color === 'g' ? 'farm' : (raid ? 'raid' : 'attack'), farm: !!m.fe, color: color, x: m.x, y: m.y, vid: v ? v.id : null, bg: t.t === 'wild' ? WILD_BG[t.ot] : ashenT ? 'ashen-stronghold' : 'village', bgp: t.people || null, title: (v ? v.name : 'Your troops') + (raid ? ' raids ' : ' attacks ') + label + (m.fe && lostN ? ' (patrol, ' + lostN + ' lost)' : ''),
    att: { name: v ? v.name : '', units: attBefore, lost: attLost, champion: m.champion },
    def: [{ name: t.t === 'wild' ? 'Wildland monsters' : (t.name || 'Defenders'), units: defBefore, lost: defLost }], loot: loot, cap: carryCap, notes: notes
  });
  if (m.fe) markFarm(m.fe, color, loot, full, !sumUnits(survivors) && !(m.champion && championAlive));
  sendReturn(m, survivors, extra);
}
function patrolListOf(feId) { return S.patrolLists.find(function (fl) { return fl.entries.some(function (e) { return e.id === feId; }); }) || null; }
function markFarm(feId, color, loot, full, wiped) {
  S.farmStat = S.farmStat || { sent: 0, loot: 0 };
  if (loot) S.farmStat.loot += loot.reduce(function (a, b) { return a + b; }, 0);
  S.patrolLists.forEach(function (fl) { fl.entries.forEach(function (en) {
    if (en.id !== feId) return;
    en.last = { t: S.now, c: color, loot: loot ? loot.reduce(function (a, b) { return a + b; }, 0) : 0, full: !!full };
    en.tot = (en.tot || 0) + en.last.loot; en.n = (en.n || 0) + 1; fl.tot = (fl.tot || 0) + en.last.loot;
    // stop sending to a target that wiped out the whole raid (can be switched off per list)
    if (wiped && fl.stopOnLoss !== false && !en.off) { en.off = true; en.lost = S.now; report({ kind: 'info', color: 'r', title: 'Patrol "' + fl.name + '": a target was paused', notes: ['Every unit in the last raid on (' + en.x + ', ' + en.y + ') died, so the list will skip it until you enable it again.'] }); }
  }); });
}
function scoutArrive(m, v, t) {
  var label = tileLabel(t, m.x, m.y);
  var mine = sumUnits(m.units), defScouts = 0;
  var defs = t ? tileDefenders(t) : {};
  for (var id in defs) if (UNIT[id].k === 'scout') defScouts += defs[id];
  var frac = defScouts ? Math.min(1, Math.pow((defScouts * 20 * Math.pow(1.025, (t && t.wall) || 0)) / (mine * 35 * relicVal('eyes', v)), 1.5)) : 0;
  var lost = applyLoss(m.units, frac);
  stat('scouts', 1);
  var notes = [];
  if (sumUnits(m.units) && t) {
    updateTile(t, S.now);
    if (t.t !== 'wild') S.intel[key(m.x, m.y)] = { t: S.now, units: copy(defs), wall: t.wall || 0, king: kingAt(key(m.x, m.y)) };
    if (t.res) notes.push('Resources: ' + t.res.map(function (x, i) { return RES_NAME[i] + ' ' + Math.floor(x); }).join(', ') + (t.cellar ? ' (hidden cellar hides ' + t.cellar + ' each)' : ''));
    if (t.wall) notes.push('Wall level ' + t.wall);
    if (kingAt(key(m.x, m.y))) notes.push('The Ashen King is here himself: he adds ' + fmtNum(kingStr()) + ' defence and +' + Math.round(KING_BONUS * 100) + '% to the garrison.');
    if (t.banner) notes.push('Your banner flies here until ' + clockTxt(t.banner.until));
  } else if (!t) notes.push('An empty valley.');
  else notes.push('All your scouts were caught.');
  report({ kind: 'scout', color: sumUnits(m.units) ? (sumUnits(lost) ? 'y' : 'g') : 'r', title: (v ? v.name : 'Scouts') + ' scouts ' + label,
    att: { name: v ? v.name : '', units: copy(addUnits(copy(m.units), lost)), lost: lost }, def: sumUnits(m.units) && t ? [{ name: t.name || 'Defenders', units: copy(defs), lost: {} }] : [], notes: notes });
  sendReturn(m, m.units, {});
}
// ---------- Banners (Efraim, Dec 13): conquest by holding a planted banner instead of loyalty ----------
function bannerHoldMs(withChamp) { return Math.round(BANNER_HOURS * HOUR); }
function plantBanner(t, x, y, fromV, guard, defBefore, withChamp, notes) {
  var hold = bannerHoldMs(withChamp), until = S.now + hold, k = key(x, y);
  t.banner = { from: fromV.id, guard: copy(guard), until: until, x: x, y: y, tabard: withChamp ? heq('clHerald') : 0 };
  var ashen = t.t === 'ashen' || t.t === 'spire', base = Math.max(ashen ? 60 : 0, sumUnits(defBefore) * (ashen ? 0.35 : 0.25)), waves = ashen ? 2 : 1;
  for (var i = 0; i < waves && base > 0; i++) {
    var at = S.now + Math.round(hold * (0.3 + 0.55 * i / Math.max(1, waves - 1) + rnd(-0.1, 0.1)));
    var units = ashen ? mixUnits(base, { ax1: 0.3, ax2: 0.3, ax3: 0.2, ax5: 0.2 }) : (function () { var u = {}; for (var id in defBefore) { var n = Math.round(defBefore[id] * 0.25); if (n > 0) u[id] = n; } return u; })();
    if (sumUnits(units)) addEvent({ t: Math.min(until - 60000, at), type: 'bannerHit', k: k, units: units });
  }
  addEvent({ t: until, type: 'banner', k: k });
  notes.push('Your chief planted a banner! Hold it for ' + Math.round(hold / HOUR * 10) / 10 + ' hours to take the village. The troops that won stay to guard it' + (ashen ? '; the Ashen will try to tear it down.' : '.'));
  chron('A banner of ' + S.player + ' flies over ' + t.name + '.');
}
function bannerHit(e) {
  var t = S.tiles[e.k]; if (!t || !t.banner) return;
  var b = t.banner, gBefore = copy(b.guard), aBefore = copy(e.units), notes = [], ashen = t.t === 'ashen' || t.t === 'spire';
  var res = battle({ units: e.units, smith: null, champion: null }, [{ units: b.guard, smith: (vById(b.from) || {}).smith, dbonus: (b.tabard || 0) / 100 }], { raid: false, wall: t.wall || 0, wallBonus: 1.025, baseDef: 10 });
  var aLost = applyLoss(e.units, res.attLoss, res.win), gLost = applyLoss(b.guard, res.defLoss, !res.win);
  var hon = killHonour(aLost); if (hon) notes.push('+' + fmt4(hon) + ' Honour for the attackers killed.');
  var chief = myUnits().filter(function (u) { return u.k === 'chief'; })[0];
  if (res.win || !(chief && b.guard[chief.id] > 0)) {
    delete t.banner; removeEvents(function (x) { return (x.type === 'banner' || x.type === 'bannerHit') && x.k === e.k; });
    if (ashen) { var mh = moraleHit(); if (mh) notes.push('Losing the banner cost ' + mh + ' morale.'); }
    report({ kind: 'defense', color: 'r', title: 'Your banner over ' + t.name + ' was torn down', att: { name: ashen ? 'Ashen Host' : t.name, units: aBefore, lost: aLost }, def: [{ name: 'Banner guard', units: gBefore, lost: gLost }], notes: notes.concat(['The guard is gone. Plant a new banner with another chief.']) });
    return;
  }
  report({ kind: 'defense', color: sumUnits(gLost) ? 'y' : 'g', title: 'Your banner over ' + t.name + ' held', att: { name: ashen ? 'Ashen Host' : t.name, units: aBefore, lost: aLost }, def: [{ name: 'Banner guard', units: gBefore, lost: gLost }], notes: notes.concat(['Hold until ' + clockTxt(b.until) + ' to take the village.']) });
}
function clockTxt(t) { var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function bannerEnd(e) {
  var t = S.tiles[e.k]; if (!t || !t.banner) return;
  var b = t.banner, fromV = vById(b.from), why = conquerBlock(fromV), chief = myUnits().filter(function (u) { return u.k === 'chief'; })[0];
  delete t.banner;
  if (why || !fromV) {
    if (fromV) S.moves.push({ id: nid(), type: 'return', owner: 'p', from: fromV.id, fx: b.x, fy: b.y, x: fromV.x, y: fromV.y, units: b.guard, start: S.now, arrive: S.now + travelMs(b.x, b.y, fromV.x, fromV.y, slowest(b.guard)) }), addEvent({ t: S.moves[S.moves.length - 1].arrive, type: 'arrive', mid: S.moves[S.moves.length - 1].id });
    report({ kind: 'info', color: 'r', title: 'The banner over ' + t.name + ' was held, but the village could not be taken', notes: ['Reason: ' + (why || 'no home village') + '. The guard is marching home.'] });
    return;
  }
  var guard = b.guard; if (chief && guard[chief.id]) { guard[chief.id]--; cleanUnits(guard); }
  var wasAshen = t.t === 'ashen' || t.t === 'spire', nm = t.name;
  var nv = conquer(t, b.x, b.y, fromV); addUnits(nv.units, guard);
  report({ kind: 'info', color: 'g', title: 'You took ' + nv.name + '!', notes: ['Your banner over ' + nm + ' held for the full time. The guard now defends the new village.', 'The Charter cost ' + fmt4(charterCost(S.villages.length)) + ' Honour.'] });
  chron(nv.name + ' was won under the banner of ' + S.player + '.');
  if (wasAshen) ashenRegroup(); checkPurge();
}
function conquerBlock(v) {
  if (!v) return 'no home village';
  if (slotsTotal(v) - v.slotsUsed <= 0) return 'no free expansion slot in ' + v.name;
  var cb = charterBlock(); if (cb) return cb.charAt(0).toLowerCase() + cb.slice(1);
  return null;
}
function makeVillage(x, y, name, ft) {
  var free = !ft; if (free) ft = new Array(18).fill(-1); // free fields (Dec 14): no ft = 18 empty patches, 14 held by kobolds
  var v = { id: nid(), name: name, x: x, y: y, ft: ft, f: new Array(18).fill(0), kob: free ? ft.map(function (_, i) { return patchKobolds(i); }) : new Array(18).fill(0), b: {}, res: [750, 750, 750, 750], last: S.now, units: {}, support: {},
    research: [], smith: {}, queue: [], train: [], loyalty: 100, slotsUsed: 0, spire: false, founded: S.now };
  v.b[19] = { id: 'main', lvl: 1 };
  S.villages.push(v);
  S.tiles[key(x, y)] = { t: 'village', vid: v.id };
  return v;
}
function conquer(t, x, y, fromV) {
  var lv = Math.min(10, Math.max(1, Math.round((t.pop || 100) / 60)));
  var v = makeVillage(x, y, t.t === 'spire' ? 'Dawnspire ' + S.villages.length : 'New village ' + S.villages.length, fieldTypes(valleyDist(x, y), x, y));
  for (var i = 0; i < 18; i++) v.f[i] = Math.max(0, lv - rint(0, 2));
  v.b[19] = { id: 'main', lvl: Math.min(15, lv + 2) };
  v.b[20] = { id: 'warehouse', lvl: Math.min(15, lv + 1) };
  v.b[21] = { id: 'granary', lvl: Math.min(15, lv + 1) };
  if (t.wall) v.b[40] = { id: people().wall, lvl: t.wall };
  if (t.res) v.res = t.res.slice();
  v.loyalty = 25;
  if (t.t === 'spire') { v.spire = true; v.b[41] = { id: 'dawnspire', lvl: 0 }; v.b[22] = { id: 'greatStore', lvl: 5 }; v.b[23] = { id: 'greatGranary', lvl: 5 }; }
  fromV.slotsUsed++; payCharter();
  stat('conquered', 1);
  return v;
}
function settleArrive(m, v, t) {
  var why = null;
  if (t) why = 'the valley is taken';
  else if (charterBlock()) why = charterBlock().toLowerCase();
  else if (!v || slotsTotal(v) - v.slotsUsed <= 0) why = 'no free expansion slot';
  if (why) {
    report({ kind: 'info', color: 'r', title: 'Settlers could not found a village', notes: ['Reason: ' + why + '. They are heading home.'] });
    return sendReturn(m, m.units, {});
  }
  var paid = payCharter();
  var nv = makeVillage(m.x, m.y, 'New village ' + (S.villages.length + 1), null); // starts with empty patches (Dec 14)
  v.slotsUsed++; if (S.claims) delete S.claims[key(m.x, m.y)];
  report({ kind: 'info', color: 'g', title: 'You founded ' + nv.name + ' (' + m.x + ', ' + m.y + ')', notes: ['The Charter cost ' + fmt4(paid) + ' Honour. The next one costs ' + fmt4(charterCost()) + '.'] });
}

function recallSupport(host, fromVid) {
  var units = host.support[fromVid]; if (!units) return;
  delete host.support[fromVid];
  var home = vById(fromVid); if (!home) return;
  var r = { id: nid(), type: 'return', owner: 'p', from: fromVid, fx: host.x, fy: host.y, x: home.x, y: home.y, units: units, start: S.now, arrive: S.now + travelMs(host.x, host.y, home.x, home.y, slowest(units)) };
  S.moves.push(r); addEvent({ t: r.arrive, type: 'arrive', mid: r.id });
}

// ---------- marketSquare ----------
function merchantsTotal(v) { return bLevel(v, 'marketSquare'); }
function merchantCap(v) { return Math.round(people().merchantCap * (1 + bLevel(v, 'marketSquare') * 0.05) * ebMul('com') * (1 + 0.1 * sk('trader'))); }
function merchantsBusy(v) { var n = 0; S.moves.forEach(function (m) { if ((m.type === 'trade' || m.type === 'tradeback') && m.from === v.id) n += m.merchants; }); return n; }
function sendResources(v, target, amounts) {
  amounts = amounts.map(function (a) { return Math.max(0, Math.floor(a || 0)); });
  var total = amounts.reduce(function (a, b) { return a + b; }, 0);
  if (!total) return 'Enter amounts';
  if (target === v) return 'Choose another village';
  for (var r = 0; r < 4; r++) if (v.res[r] < amounts[r]) return 'Not enough ' + RES_NAME[r];
  var need = Math.ceil(total / merchantCap(v)), free = merchantsTotal(v) - merchantsBusy(v);
  if (need > free) return 'Needs ' + need + ' merchants, ' + free + ' free';
  pay(v, amounts);
  var ms = travelMs(v.x, v.y, target.x, target.y, people().merchantSpeed);
  var m = { id: nid(), type: 'trade', owner: 'p', from: v.id, to: target.id, fx: v.x, fy: v.y, x: target.x, y: target.y, res: amounts, merchants: need, start: S.now, arrive: S.now + ms };
  S.moves.push(m); addEvent({ t: m.arrive, type: 'arrive', mid: m.id });
  return null;
}
function tradeArrive(m) {
  var tv = vById(m.to);
  if (tv) { var cap = capacity(tv); for (var r = 0; r < 4; r++) tv.res[r] = Math.min(cap[r], tv.res[r] + m.res[r]); }
  var back = { id: nid(), type: 'tradeback', owner: 'p', from: m.from, fx: m.x, fy: m.y, x: m.fx, y: m.fy, merchants: m.merchants, start: S.now, arrive: S.now + (m.arrive - m.start) };
  S.moves.push(back); addEvent({ t: back.arrive, type: 'arrive', mid: back.id });
  // Dec 12: deliveries get their own (already read) report, listed under the Trades filter
  var fv = vById(m.from), rr = { kind: 'trade', color: 'b', title: (fv ? fv.name : 'Merchants') + ' → ' + (tv ? tv.name : '?') + ': ' + fmtNum(m.res.reduce(function (a, b) { return a + b; }, 0)) + ' resources delivered', notes: [['timber', 'clay', 'iron', 'grain'].map(function (n, r) { return fmtNum(m.res[r]) + ' ' + n; }).join(', ')] };
  report(rr); rr.read = true;
}
function barterTrade(v, target) {
  var have = v.res.reduce(function (a, b) { return a + b; }, 0), want = target.reduce(function (a, b) { return a + b; }, 0);
  if (Math.abs(have - want) > 2) return 'The totals must match';
  var cap = capacity(v);
  for (var r = 0; r < 4; r++) if (target[r] < 0 || target[r] > cap[r]) return 'Exceeds storage';
  var g = spendGold(GOLD_BARTER); if (g) return g;
  v.res = target.slice();
  return null;
}

// BARTER merchant for one purchase: rearrange resources so the cost is covered, spreading the rest evenly
function barterCovers(v, cost, mult) {
  mult = mult || 1;
  var need = cost.map(function (c) { return c * mult; }), cap = capacity(v);
  if (canAfford(v, need)) return false;
  for (var r = 0; r < 4; r++) if (need[r] > cap[r]) return false;
  var have = v.res.reduce(function (a, b) { return a + Math.floor(b); }, 0), want = need.reduce(function (a, b) { return a + b; }, 0);
  return have >= want;
}
function barterTargetFor(v, need) {
  var cap = capacity(v), have = Math.floor(v.res.reduce(function (a, b) { return a + b; }, 0));
  var t = need.slice(), left = have - need.reduce(function (a, b) { return a + b; }, 0), open = [0, 1, 2, 3];
  while (left > 0 && open.length) {
    var share = Math.max(1, Math.floor(left / open.length)), next = [];
    open.forEach(function (r) { var add = Math.min(share, cap[r] - t[r], left); t[r] += add; left -= add; if (cap[r] - t[r] > 0) next.push(r); });
    if (next.length === open.length && share === 1 && left > 0 && left < open.length) { t[next[0]] += left; left = 0; }
    open = next;
  }
  // put any rounding difference on the first resource with room so the totals match exactly
  var diff = v.res.reduce(function (a, b) { return a + b; }, 0) - t.reduce(function (a, b) { return a + b; }, 0);
  for (var r = 0; r < 4 && Math.abs(diff) > 0.001; r++) { var room = diff > 0 ? cap[r] - t[r] : t[r] - need[r]; var d = diff > 0 ? Math.min(diff, room) : -Math.min(-diff, room); t[r] += d; diff -= d; }
  return t;
}
function barterFor(v, cost, mult) {
  if (!barterCovers(v, cost, mult)) return 'Not possible: you need more resources in total';
  return barterTrade(v, barterTargetFor(v, cost.map(function (c) { return c * (mult || 1); })));
}

// ---------- empire bonuses (stand-in for alliance bonuses): you fund them yourself ----------
var EBONUS = {
  rec: { name: 'Recruitment', per: 2, d: function (l) { return 'Troops train ' + l * 2 + '% faster'; } },
  phil: { name: 'Philosophy', per: 2, d: function (l) { return 'Feasts give +' + l * 2 + '% morale'; } },
  met: { name: 'Metallurgy', per: 1, d: function (l) { return 'Troop attack and defence +' + l + '%, on top of the Forge'; } },
  com: { name: 'Commerce', per: 20, d: function (l) { return 'Merchants carry ' + l * 20 + '% more'; } }
};
var EB_COST = [30000, 90000, 240000, 600000, 1400000]; // total donated for levels 1..5
function ebState() { if (!S.eb) S.eb = { rec: 0, phil: 0, met: 0, com: 0 }; return S.eb; }
function ebLevel(k) { var d = ebState()[k] || 0, l = 0; while (l < 5 && d >= EB_COST[l]) l++; return l; }
function ebMul(k) { if (!S) return 1; var l = ebLevel(k); return 1 + l * EBONUS[k].per / 100; }
function ebDonate(v, k, res) {
  if (!EBONUS[k]) return 'Unknown bonus';
  var need = EB_COST[4] - (ebState()[k] || 0); if (need <= 0) return 'Already at level 5';
  updateVillage(v, S.now);
  res = res.map(function (x, r) { return Math.max(0, Math.min(Math.floor(+x || 0), Math.floor(v.res[r]))); });
  var tot = res.reduce(function (a, b) { return a + b; }, 0); if (!tot) return 'Enter what to donate';
  if (tot > need) { var f = need / tot; res = res.map(function (x) { return Math.floor(x * f); }); tot = res.reduce(function (a, b) { return a + b; }, 0); }
  var before = ebLevel(k);
  for (var r = 0; r < 4; r++) v.res[r] -= res[r];
  S.eb[k] += tot;
  var after = ebLevel(k);
  if (after > before) report({ kind: 'info', color: 'g', title: EBONUS[k].name + ' bonus reached level ' + after, notes: [EBONUS[k].d(after) + '.'] });
  return null;
}

// ---------- champion ----------
function championRevive(v) {
  var h = S.champion;
  if (!v) return 'Choose a village';
  if (h.alive) return 'Your champion is alive';
  if (h.reviveEnd) return 'Your champion is already being revived';
  var cost = reviveCost(v);
  if (!canAfford(v, cost)) return 'Not enough resources';
  pay(v, cost);
  h.vid = v.id; h.reviveEnd = S.now + reviveTime();
  addEvent({ t: h.reviveEnd, type: 'revive' });
  return null;
}
// grows with level but never above 90% of the village's storage, so a revive is always reachable
function reviveCost(v) { var l = S.champion.level + 1, cap = v ? capacity(v) : null; return [130, 115, 180, 75].map(function (c, r) { var x = r5(c * (1 + l * 0.6) * (people().champ === 'stag' ? 0.9 : 1)); return cap ? Math.min(x, r5(cap[r] * 0.9)) : x; }); }
function reviveTime() { return Math.round(Math.min(24 * HOUR, HOUR + S.champion.level * 0.5 * HOUR) / SPEED * (1 - 0.1 * sk('secondWind')) / relicVal('crest', vById(S.champion.vid))); }
function runeforgeOpen() { return S.people === 'stoneborn' && S.villages.some(function (v) { return bLevel(v, 'dawnspire') >= 80; }); }
function rollItem(hard) {
  var kinds = Object.keys(ITEMS), k = kinds[rint(0, kinds.length - 1)];
  var r = Math.random(), tier = hard ? (r < 0.55 ? 2 : 3) : (r < 0.8 ? 1 : 2);
  if (tier === 3 && runeforgeOpen() && Math.random() < 0.4) tier = 4; // Stoneborn Runeforged items
  var it = { id: nid(), k: k, tier: tier };
  return it;
}
function itemName(it) {
  if (it.k === 'horse') return ((S && MOUNT_NAMES[S.people]) || HORSE_NAMES)[it.tier];
  if (ITEMS[it.k] && ITEMS[it.k].slot === 'weapon') return ITEM_TIER[it.tier] + ' ' + weaponName(it.k);
  return ITEM_TIER[it.tier] + ' ' + ITEMS[it.k].name;
}
// each people's own weapon for a weapon kind: [name, picture]
function weaponOf(k) { var w = WEAPONS[(S && S.people) || 'highmarch'] || WEAPONS.highmarch; return w[k] || ['Weapon', 'sword']; }
function weaponName(k) { return weaponOf(k)[0]; }
function itemDesc(it) { var d = ITEMS[it.k].d(itemVal(it.k, it.tier), it); return ITEMS[it.k].slot === 'weapon' ? '+' + fmt4(Math.round((it.tier <= 3 ? WEAPON_STR[it.tier - 1] : WEAPON_STR[2] * 1.4) * smithGear())) + ' fighting strength; ' + d : d; }
// which slot an item goes to: keepsakes fill keep1, then keep2; never two of the same kind
function slotFor(it) { var s = ITEMS[it.k].slot; if (s !== 'keep') return s; var h = S.champion; if (!h.eq.keep1) return 'keep1'; if (!h.eq.keep2) return 'keep2'; return 'keep1'; }
function equip(itemId) {
  var h = S.champion, i = h.bag.findIndex(function (x) { return x.id === itemId; }); if (i < 0) return 'Item not found';
  if (h.status !== 'home' && h.alive) return 'The champion must be at home to change equipment';
  var it = h.bag[i], slot = slotFor(it);
  if (ITEMS[it.k].slot === 'keep') { var other = h.eq[slot === 'keep1' ? 'keep2' : 'keep1']; if (other && other.k === it.k) return 'He already wears a ' + ITEMS[it.k].name + ': two keepsakes must be different'; }
  h.bag.splice(i, 1);
  if (h.eq[slot]) h.bag.push(h.eq[slot]);
  h.eq[slot] = it; return null;
}
function unequip(slot) { var h = S.champion; if (h.status !== 'home' && h.alive) return 'The champion must be at home to change equipment'; if (h.eq[slot]) { h.bag.push(h.eq[slot]); h.eq[slot] = null; } return null; }
function itemGold(it) { return [0, 4, 10, 25, 50][it.tier] || 4; }
function sellItem(itemId) {
  var h = S.champion, i = h.bag.findIndex(function (x) { return x.id === itemId; }); if (i < 0) return 'Item not found';
  var it = h.bag[i], g = itemGold(it);
  earnGold(g);
  h.bag.splice(i, 1); return null;
}
// champion resource stash: quest rewards, chests, sold items and monster bounty land here
function stashAdd(res) { ensureChampion(); for (var r = 0; r < 4; r++) S.champion.stash[r] += Math.max(0, Math.floor(res[r] || 0)); }
function stashTotal() { ensureChampion(); return S.champion.stash.reduce(function (a, b) { return a + b; }, 0); }
// each monster pays out 40 of every resource per crop it eats (a rat 40 each, an elephant 200 each)
function monsterBounty(lost) { var b = 0; for (var k in lost) b += lost[k] * UNIT[k].up * 40; return b * relicValAny('moon') * (1 + heq('wHunt') / 100); }
function fmt4(n) { return Math.floor(n).toLocaleString('en-US'); }
// move from stash into a village; null amounts = as much as fits
function stashWithdraw(v, amounts) {
  ensureChampion();
  var cap = capacity(v), moved = [0, 0, 0, 0];
  for (var r = 0; r < 4; r++) {
    var want = amounts ? Math.max(0, Math.floor(amounts[r] || 0)) : S.champion.stash[r];
    var room = Math.max(0, Math.floor(cap[r] - v.res[r]));
    var n = Math.min(want, S.champion.stash[r], room);
    S.champion.stash[r] -= n; v.res[r] += n; moved[r] = n;
  }
  return moved;
}
function useConsumable(k, n) {
  var h = S.champion; n = Math.max(1, Math.floor(n || 1));
  if (!(h.items[k] >= 1)) return 'You have none';
  if (k === 'dressing') return useOintment(n);
  if (k === 'orders') return useOrders();
  if (k === 'kit') { if (h.alive) return 'Your champion is alive'; if (!h.reviveEnd || h.reviveEnd <= S.now) return 'Start a revive first'; h.items.kit--; h.reviveEnd = S.now + Math.round((h.reviveEnd - S.now) / 2); removeEvents(function (e) { return e.type === 'revive'; }); addEvent({ t: h.reviveEnd, type: 'revive' }); return null; }
  if (k === 'manual') { if (h.level >= CHAMPION_MAX_LEVEL) return 'Every attribute is at its maximum'; var p = h.pts; if (!(p.str + p.off + p.def + p.res)) return 'No points spent yet'; h.items.manual--; h.free += p.str + p.off + p.def + p.res; p.str = p.off = p.def = p.res = 0; return null; }
  return 'Cannot be used directly';
}
// Sealed Orders (Dec 16): raise one Common contract to Rare, or a Rare one to Epic (the lowest first, then the newest)
function useOrders() {
  var h = S.champion, list = S.adventures.filter(function (c) { return !c.claim && !c.tut && (c.rar === 'common' || c.rar === 'rare'); });
  if (!list.length) return 'No Common or Rare contract on the board';
  list.sort(function (a, b) { return (a.rar === b.rar ? 0 : a.rar === 'common' ? -1 : 1) || (b.posted || 0) - (a.posted || 0); });
  var c = list[0]; c.rar = c.rar === 'common' ? 'rare' : 'epic';
  if (c.rar === 'epic') c.danger = Math.max(2, c.danger);
  var sc = ctScale(c); c.rolls = []; c.hon = ctHonour(c);
  for (var i = 0; i < (CT_RAR_ROLLS[c.rar] || 1); i++) c.rolls.push(ctRoll(c, sc));
  if (c.rar === 'epic') c.rolls.push({ k: 'item', better: true });
  h.items.orders--;
  return null;
}
function useOintment(n) {
  var h = S.champion; n = Math.min(n, h.items.dressing || 0, Math.ceil(100 - h.health));
  if (!h.alive || n <= 0) return 'Nothing to heal';
  h.items.dressing -= n; h.health = Math.min(100, h.health + n);
  return null;
}
function spendPoint(attr) { var h = S.champion; if (h.free <= 0) return h.level >= CHAMPION_MAX_LEVEL ? 'Every attribute is at its maximum' : 'No free points'; if (h.pts[attr] >= 100) return 'Maximum'; h.pts[attr]++; h.free--; return null; }
// ---------- Contracts (Efraim, Dec 12; reworked Dec 13) ----------
// One Notice Board for the whole empire: its contracts sit a set distance from wherever the champion is.
// The Champion's Hall posts 2 more of its own, real places around its village. "Clear the land" contracts claim a site for a new village.
// Every flier has a rarity rolled from the champion's level (Common only below level 20, better odds every 20 levels),
// plus the Champion's Hall bonus. Rewards are random rolls (Honour, resources, troops, items, experience) that grow with
// rarity (x1 / x2 / x4 / x6 / x8), danger (x1 / x1.5 / x2) and tier (+20% per tier of 25 champion levels).
var CT_TYPES = {
  hunt: { name: 'Monster hunt', w: 30 },
  escort: { name: 'Escort', w: 15 },
  delve: { name: 'Explore', w: 20 },
  rescue: { name: 'Rescue', w: 15 },
  shrine: { name: 'Shrine', w: 15 },
  wanted: { name: 'Wanted', w: 5 }
};
var CT_RAR = ['common', 'rare', 'epic', 'legendary', 'dawn'];
var CT_RAR_NAME = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary', dawn: 'Dawnspire' };
var CT_RAR_MUL = { common: 1, rare: 2, epic: 4, legendary: 6, dawn: 8 };
var CT_RAR_ROLLS = { common: 1, rare: 2, epic: 2, legendary: 1, dawn: 1 };
// odds in % by champion level band (0-19, 20-39, ... 100+): [common, rare, epic, legendary, dawnspire]
var CT_ODDS = [[100, 0, 0, 0, 0], [80, 20, 0, 0, 0], [65, 25, 8, 2, 0], [55, 28, 12, 4, 1], [45, 30, 16, 6, 3], [35, 32, 20, 9, 4]];
var CT_ROLL_W = { honour: 30, res: 30, units: 15, item: 10, xp: 15 };
var CT_LIFE = 24 * HOUR;         // a flier stays on the board for 24 hours
var CT_GAP = 4 * HOUR;           // a new flier about every 4 hours, 5% sooner for each village you own (never under 1 hour)
var CT_TUTORIAL = ['hunt', 'shrine', 'rescue', 'escort', 'delve', 'hunt', 'shrine', 'escort', 'delve', 'hunt']; // the first 10 fliers: gentle, danger 1
var CT_MON = [['mo1', 'mo2', 'mo3', 'mo4'], ['mo2', 'mo3', 'mo4', 'mo5', 'mo6'], ['mo4', 'mo5', 'mo6', 'mo7', 'mo8'], ['mo6', 'mo7', 'mo8', 'mo9'], ['mo7', 'mo8', 'mo9', 'mo10']];
var CT_BEAST = ['mo7', 'mo8', 'mo9', 'mo10'];
var CT_PLACES = { delve: ['the barrow ruins', 'the Kobold caves', 'Darkwood Hollow', 'the drowned watchtower', 'the old mine', 'the fallen chapel'], escort: ['the salt caravan', 'the settlers bound for the ridge', 'the grain wagons', 'the tinkers\' carts', 'the pilgrims'], rescue: ['woodcutters lost in the forest', 'shepherds cut off by the flood', 'children who wandered past the ridge', 'miners trapped in a collapse'], shrine: ['the old stone shrine', 'the hill-top cairn', 'the spring of the Old Kings', 'the forgotten wayside altar'] };
var CT_EPITHET = ['of Greyfen', 'of the Black Mere', 'of Hollowmoor', 'the Old', 'of the Ashen Rift', 'Ironhide'];
function ctTier() { return Math.min(5, 1 + Math.floor(((S.champion && S.champion.level) || 0) / 25)); }
function hallV() { return S.villages.find(function (v) { return bLevel(v, 'champHall') > 0; }) || null; }
function hallLvl() { var v = hallV(); return v ? bLevel(v, 'champHall') : 0; }
// empire board slots: 3, +1 at the capital's Great Hall 10, 15 and 20, plus the Oathstone
function ctSlots() { var c = capitalV() || S.villages[0], l = c ? bLevel(c, 'main') : 0, o = relicOf('oath'), op = relicPower(o); return 3 + (l >= 10 ? 1 : 0) + (l >= 15 ? 1 : 0) + (l >= 20 ? 1 : 0) + [0, 2, 1, 2][op]; }
function ctHallSlots() { return hallLvl() > 0 ? 2 : 0; }
function ctEmpire() { return S.adventures.filter(function (c) { return !c.hall && !c.claim; }); }
function ctHall() { return S.adventures.filter(function (c) { return c.hall; }); }
function ctClaims() { return S.adventures.filter(function (c) { return c.claim; }); }
// kept for old callers
function ctBoard(vid) { return S.adventures.filter(function (c) { return c.vid === vid; }); }
function ctOdds() {
  var lvl = (S.champion && S.champion.level) || 0, o = CT_ODDS[Math.min(5, Math.floor(lvl / 20))].slice();
  var hl = hallLvl(); if (hl && lvl >= 40) { var add = [0, 0, 0, 15 * hl / 20, (S.endgame ? 5 : 0) * hl / 20]; for (var i = 3; i < 5; i++) { o[i] += add[i]; o[0] -= add[i]; } }
  if (sk('relicSeeker') && lvl >= 40) { o[3] += sk('relicSeeker'); o[0] -= sk('relicSeeker'); }
  if (heq('kPlumb') && lvl >= 20) { o[4] += heq('kPlumb'); o[0] -= heq('kPlumb'); }
  if (!S.endgame) { o[0] += o[4]; o[4] = 0; }
  if (o[0] < 0) { o[1] += o[0]; o[0] = 0; }
  return o;
}
function ctRollRarity() { var o = ctOdds(), r = Math.random() * 100; for (var i = 0; i < 5; i++) { r -= o[i]; if (r < 0) return CT_RAR[i]; } return 'common'; }
function ctScale(c) { return (1 + 0.2 * (c.tier - 1)) * [1, 1.5, 2][c.danger - 1] * (CT_RAR_MUL[c.rar] || 1) * (1 + 0.1 * sk('fortune')) * (relicPower(relicOf('oath')) === 3 ? 1.2 : 1); }
function ctXp(c) { var base = 8 * (1 + 0.075 * ((S.champion && S.champion.level) || 0)) * [1, 1.5, 2][c.danger - 1]; return Math.round(base * ({ shrine: 2, wanted: 3 }[c.type] || 1) * (c.rar ? Math.sqrt(CT_RAR_MUL[c.rar] || 1) : 1)); }
function ctPick(list) { return list[rint(0, list.length - 1)]; }
function ctPickType(tier) {
  var tot = 0, k; for (k in CT_TYPES) if (k !== 'wanted' || tier >= 2) tot += CT_TYPES[k].w;
  var r = Math.random() * tot; for (k in CT_TYPES) { if (k === 'wanted' && tier < 2) continue; r -= CT_TYPES[k].w; if (r < 0) return k; }
  return 'hunt';
}
function ctRollKind() { var tot = 0, k; for (k in CT_ROLL_W) tot += CT_ROLL_W[k]; var r = Math.random() * tot; for (k in CT_ROLL_W) { r -= CT_ROLL_W[k]; if (r < 0) return k; } return 'res'; }
// one random reward roll, sized for the flier
function ctRoll(c, sc) {
  var R = function (a, b) { return Math.max(1, Math.round(rnd(a, b) * sc)); }, k = ctRollKind();
  if (k === 'honour') return { k: 'honour', n: R(12, 25) };
  if (k === 'res') return { k: 'res', n: R(100, 250) };
  if (k === 'units') { var u = myUnits()[rint(0, 2)]; return { k: 'units', unit: u.id, n: R(3, 8) }; }
  if (k === 'item') return { k: 'item' };
  return { k: 'xp', n: Math.round(ctXp(c) * sc / 2) };
}
// fills in the flier: title, story and the rewards it promises
function ctMake(v, type, x, y, danger, tier, rar) {
  var c = { id: 'c' + nid(), vid: v.id, type: type, x: x, y: y, d: Math.max(1, Math.round(dist(v.x, v.y, x, y))), danger: danger, tier: tier, rar: rar || 'common', posted: S.now, expires: S.now + CT_LIFE };
  if (c.rar === 'epic') c.danger = Math.max(2, c.danger);
  if (c.rar === 'legendary' || c.rar === 'dawn') c.danger = 3;
  if (type === 'hunt' || type === 'wanted') {
    c.mon = type === 'wanted' ? ctPick(CT_BEAST.slice(0, Math.max(1, tier - 1))) : ctPick(CT_MON[tier - 1]);
    var mn = UNIT[c.mon].name;
    if (type === 'wanted') { c.title = 'The ' + mn + ' ' + ctPick(CT_EPITHET); c.story = 'WANTED. ' + c.title + ' has killed herds and burned farms around ' + v.name + '. Bring back its head and the whole village will pay.'; }
    else { c.title = mn + (mn.slice(-1) === 's' ? '' : 's') + ' at the farms'; c.story = mn + 's are terrorising the crop lands near ' + v.name + '. Drive them off before they come for the village itself.'; }
  } else if (type === 'escort') {
    var who = ctPick(CT_PLACES.escort); c.title = 'Escort ' + who; c.story = 'Guard ' + who + ' on the road. Bandits and beasts watch the road; the merchants pay well for a blade at their side.';
  } else if (type === 'delve') {
    var pl = ctPick(CT_PLACES.delve); c.title = 'Explore ' + pl; c.story = 'Something glitters in ' + pl + '. Few who go in come out, but those who do never go hungry again.';
  } else if (type === 'rescue') {
    var lost = ctPick(CT_PLACES.rescue); c.title = 'Rescue the ' + lost.split(' ')[0]; c.story = 'Bring home the ' + lost + '. The grateful ones will take up arms for your realm.';
  } else {
    var sh = ctPick(CT_PLACES.shrine); c.title = 'Bless ' + sh; c.story = 'The priests ask a champion to carry an offering to ' + sh + ' and keep vigil there for a night.';
  }
  if (c.rar === 'legendary') { c.title = 'Legendary: ' + c.title; c.story += ' Old songs say a piece of a Crown Relic lies there.'; }
  if (c.rar === 'dawn') { c.title = 'Dawnspire: ' + c.title; c.story += ' The Ashen guard a Dawn Shard there.'; }
  var sc = ctScale(c); c.rolls = []; c.hon = ctHonour(c);
  for (var i = 0; i < (CT_RAR_ROLLS[c.rar] || 1); i++) c.rolls.push(ctRoll(c, sc));
  if (c.rar === 'epic') c.rolls.push({ k: 'item', better: true });
  if (c.rar === 'legendary') c.rolls.unshift({ k: 'part' });
  if (c.rar === 'dawn') c.rolls.unshift({ k: 'shard' });
  return c;
}
// Honour every contract pays (Efraim, Dec 13): grows with the champion's level and with how hard the contract is
var CT_HON_K = 4, CT_HON_DANGER = [1, 2, 3.5];
function ctHonour(c) { var lv = (S.champion && S.champion.level) || 0; return Math.round(CT_HON_K * (lv + 5) * CT_HON_DANGER[(c.danger || 1) - 1] * (CT_RAR_MUL[c.rar] || 1) * (c.type === 'wanted' ? 1.5 : 1) * (1 + 0.1 * sk('fortune'))); }
// what a flier promises, in words
function ctRewardText(c) {
  if (c.claim) return 'Claims the land for a new village';
  return (c.hon ? [fmt4(c.hon) + ' Honour'] : []).concat((c.rolls || []).map(function (r) {
    if (r.k === 'honour') return fmt4(r.n) + ' Honour';
    if (r.k === 'res') return fmt4(r.n) + ' of each resource';
    if (r.k === 'units') return r.n + ' ' + UNIT[r.unit].name;
    if (r.k === 'item') return r.better ? 'a better champion item' : 'a champion item';
    if (r.k === 'xp') return fmt4(r.n) + ' bonus experience';
    if (r.k === 'part') return 'a relic part';
    if (r.k === 'shard') return 'a Dawn Shard';
    return '';
  })).join(', ');
}
function ctSite(v, maxD) {
  for (var tries = 0; tries < 50; tries++) {
    var x = v.x + rint(-maxD, maxD), y = v.y + rint(-maxD, maxD);
    if (!inMap(x, y) || tileAt(x, y) || (x === v.x && y === v.y)) continue;
    if (S.adventures.some(function (a) { return a.x === x && a.y === y; })) continue;
    return { x: x, y: y };
  }
  return null;
}
// posts one flier on the empire board (hall: on the Champion's Hall board instead)
function postContract(v, forceType, hall) {
  if (hall ? ctHall().length >= ctHallSlots() : ctEmpire().length >= ctSlots()) return null;
  var tut = !hall && (S.ctPosted || 0) < CT_TUTORIAL.length, tier = ctTier();
  var type = forceType || (tut ? CT_TUTORIAL[S.ctPosted || 0] : ctPickType(tier));
  var p = ctSite(v, tut ? 4 : 8); if (!p) return null;
  var d = dist(v.x, v.y, p.x, p.y), danger = d <= 3 ? 1 : d <= 6 ? 2 : 3;
  if (type === 'shrine') danger = Math.max(1, danger - 1);
  if (type === 'delve') danger = Math.min(3, danger + 1);
  if (type === 'wanted') danger = 3;
  if (tut) danger = 1;
  var c = ctMake(v, type, p.x, p.y, danger, tier, tut ? 'common' : ctRollRarity());
  if (tut) c.tut = true;
  if (hall) c.hall = true;
  S.adventures.push(c); if (!hall) S.ctPosted = (S.ctPosted || 0) + 1;
  return c;
}
// kept for old callers: post one flier near the champion
function spawnAdventure() { postContract(vById(S.champion.vid) || S.villages[0]); }
function ctGap() { return Math.max(HOUR, CT_GAP * Math.pow(0.95, Math.max(0, S.villages.length - 1))); }
function boardTick(now) {
  // expired fliers: ignored monster hunts come for the village as a horde
  var keep = [];
  S.adventures.forEach(function (c) {
    if (!c.vid) return; // pre-contract adventures are dropped
    if (c.claim || c.expires > now) { keep.push(c); return; }
    if (c.type === 'hunt' || c.type === 'wanted') hordeFrom(c);
  });
  S.adventures = keep;
  var anchor = vById(S.champion && S.champion.vid) || capitalV() || S.villages[0];
  if (!S.ctNext) S.ctNext = now + Math.round(ctGap() * rnd(0.5, 1));
  if (now >= S.ctNext) { if (anchor && ctEmpire().length < ctSlots()) postContract(anchor); S.ctNext = now + Math.round(ctGap() * rnd(0.7, 1.3)); }
  var hv = hallV();
  if (hv) {
    if (!S.ctHallNext) S.ctHallNext = now + Math.round(CT_GAP * rnd(0.5, 1));
    if (now >= S.ctHallNext) { if (ctHall().length < ctHallSlots()) postContract(hv, null, true); S.ctHallNext = now + Math.round(CT_GAP * rnd(0.7, 1.3)); }
  }
}
// "Clear the land": the champion must clear an empty valley before a settler wagon can found a village there
function isClaimed(x, y) { return !!(S.claims && S.claims[key(x, y)]); }
function claimLand(x, y) {
  if (!inMap(x, y) || tileAt(x, y)) return 'Only an empty valley can be claimed';
  if (isClaimed(x, y)) return 'This land is already claimed';
  if (ctClaims().length || Object.keys(S.claims || {}).length || S.moves.some(function (m) { return m.type === 'adventure' && m.ct && m.ct.claim; })) return 'One founding at a time: finish or drop your other claim first';
  var near = S.villages.slice().sort(function (a, b) { return dist(a.x, a.y, x, y) - dist(b.x, b.y, x, y); })[0];
  var d = dist(near.x, near.y, x, y), danger = d <= 6 ? 1 : d <= 12 ? 2 : 3;
  var c = { id: 'c' + nid(), vid: near.id, type: 'claim', claim: true, x: x, y: y, d: Math.round(d), danger: danger, tier: ctTier(), rar: 'common', posted: S.now, expires: S.now + 365 * DAY,
    title: 'Clear the land at (' + x + ', ' + y + ')', story: 'Wolves, bandits and old barrows: the valley must be made safe before settlers will go. Your champion must clear it.' };
  S.adventures.push(c);
  return null;
}
function dropClaim(x, y) { S.adventures = S.adventures.filter(function (c) { return !(c.claim && c.x === x && c.y === y); }); if (S.claims) delete S.claims[key(x, y)]; return null; }
// ---------- Hordes: an ignored monster hunt attacks the village ----------
function hordeUnits(c) {
  var power = 400 * c.danger * (1 + 0.5 * (c.tier - 1)), u = {};
  if (c.type === 'wanted') {
    u[c.mon] = 1; power = power * 2 - UNIT[c.mon].a;
    var ek = CT_MON[Math.max(0, c.tier - 2)][0]; if (power > 0) u[ek] = Math.max(1, Math.round(power / UNIT[ek].a));
  } else u[c.mon] = Math.max(1, Math.round(power / UNIT[c.mon].a));
  return u;
}
function hordeFrom(c) {
  var v = vById(c.vid); if (!v || isProtected()) return;
  if (v.lastHorde && S.now - v.lastHorde < DAY) return; // at most one horde per village per day
  v.lastHorde = S.now;
  var units = hordeUnits(c), ms = Math.max(3 * HOUR, travelMs(c.x, c.y, v.x, v.y, slowest(units)));
  var m = { id: nid(), type: 'raid', owner: 'n', horde: true, hname: c.type === 'wanted' ? c.title : 'Horde of ' + UNIT[c.mon].name + 's', target: v.id, fx: c.x, fy: c.y, x: v.x, y: v.y, units: units, start: S.now, arrive: S.now + ms, note: 'nobody took the contract "' + c.title + '"' };
  S.moves.push(m); addEvent({ t: m.arrive, type: 'arrive', mid: m.id });
  report({ kind: 'info', color: 'r', title: 'Horde incoming! ' + m.hname + ' marches on ' + v.name, notes: ['Nobody took the contract "' + c.title + '" in time. The monsters arrive in about ' + Math.round(ms / HOUR) + ' hours.', 'Every monster your defenders kill gives your champion experience and puts its bounty in the champion\'s resources, even if the village loses.'] });
}

function startAdventure(c) {
  var h = S.champion;
  if (!c.vid) return 'That flier is gone';
  if (h.health < 10) return 'Your champion is too weak';
  var v, x = c.x, y = c.y;
  if (c.hall) { if (!championAt(c.vid)) return 'Your champion must be at home in ' + ((vById(c.vid) || {}).name || 'that village'); v = vById(c.vid); }
  else {
    v = vById(h.vid); if (!v || !championAt(v.id)) return 'Your champion must be at home in one of your villages';
    if (!c.claim) { x = inMap(v.x + c.d, v.y) ? v.x + c.d : v.x - c.d; y = v.y; } // empire contracts lie a set distance from the champion
  }
  var why = sendTroops(v, x, y, {}, 'adventure', { champion: true, adv: c.id, ct: c });
  if (why) return why;
  S.adventures = S.adventures.filter(function (a) { return a.id !== c.id; });
  return null;
}
// old helper kept for any caller: contract experience at danger 1 (or 3 when "hard")
function advXp(hard) { return ctXp({ danger: hard ? 3 : 1, type: 'hunt' }); }
function ctItem(c, better) {
  var good = better || c.type === 'wanted' || c.rar !== 'common' || c.tier >= 3 || (c.danger === 3 && Math.random() < 0.5);
  var it = rollItem(good);
  if (better && it.tier < 3) it.tier++;
  if (c.tier >= 5 && it.tier < 3) it.tier = 3;
  return it;
}
function adventureArrive(m) {
  var h = S.champion, notes = [];
  var c = m.ct || { type: 'hunt', danger: m.adv && String(m.adv).indexOf('h') >= 0 ? 3 : 1, tier: 1, title: 'an old adventure', mon: 'mo1', rar: 'common' };
  if (!c.rolls && !c.claim) { var cv = vById(m.from) || S.villages[0]; var nc = ctMake(cv, c.type === 'claim' ? 'hunt' : c.type, m.x, m.y, c.danger, c.tier, c.rar); c.rolls = nc.rolls; c.title = c.title || nc.title; }
  var mit = Math.max(0.35, 1 - contractStrength() / 4000), tf = 1 + 0.1 * (c.tier - 1);
  var dmg = c.tut ? Math.max(1, Math.round(rnd(1, 4)))
    : Math.max(1, Math.round(rnd.apply(null, [[3, 12], [8, 25], [20, 50]][c.danger - 1]) * tf * mit * brigMul()));
  if (c.type === 'escort' && !c.tut) { if (Math.random() < 0.3) notes.push('Bandits ambushed the wagons.'); else dmg = Math.max(1, Math.round(dmg * 0.3)); }
  var xp = ctXp(c);
  h.health -= dmg;
  if (h.health <= 0) {
    h.health = 0; h.alive = false; h.status = 'dead';
    championXp(xp); // Efraim: the champion always gains experience, even in death (it does not revive him)
    if (c.claim) { c.expires = S.now + 365 * DAY; S.adventures.push(c); notes.push('The land is still wild: the claim stays on the board.'); }
    report({ kind: 'adventure', color: 'r', title: 'Your champion died on the contract "' + c.title + '"', notes: ['+' + xp + ' experience.', 'Revive the champion from the champion page.'].concat(notes) });
    stat('adventures', 1);
    return;
  }
  notes.push('Lost ' + dmg + ' health.');
  var hv = vById(m.from), loot = null, hon = c.claim ? 0 : (c.hon || ctHonour(c));
  if (c.claim) { S.claims = S.claims || {}; S.claims[key(c.x, c.y)] = true; notes.push('The land at (' + c.x + ', ' + c.y + ') is cleared and claimed. Send a settler wagon there to found a village (Charter: ' + fmt4(charterCost()) + ' Honour).'); }
  (c.rolls || []).forEach(function (r) {
    if (r.k === 'honour') hon += r.n;
    else if (r.k === 'res') loot = [0, 1, 2, 3].map(function (i) { return (loot ? loot[i] : 0) + r.n; });
    else if (r.k === 'units' && UNIT[r.unit]) { var tv = hv || S.villages[0]; tv.units[r.unit] = (tv.units[r.unit] || 0) + r.n; notes.push(r.n + ' ' + UNIT[r.unit].name + ' joined your army in ' + tv.name + '.'); }
    else if (r.k === 'item') { var it = ctItem(c, r.better); h.bag.push(it); notes.push('Found ' + (r.better ? 'a fine item' : 'an item') + ': ' + itemName(it) + '.'); }
    else if (r.k === 'xp') xp += r.n;
    else if (r.k === 'part') { if (!giveRelicPart(notes)) { var ex = ctItem(c, true); h.bag.push(ex); notes.push('Every relic is already whole, so the champion brought back ' + itemName(ex) + ' instead.'); } }
    else if (r.k === 'shard') { S.shards = (S.shards || 0) + 1; stat('shards', 1); notes.push('Found a Dawn Shard. You hold ' + S.shards + ' unused shard' + (S.shards > 1 ? 's' : '') + '; each lets the Dawnspire grow 10 levels.'); chron('The champion brought home a Dawn Shard.'); }
  });
  if (lorePageDue(c)) giveLorePage(notes);
  else if (c.danger === 2 && !c.claim && heq('kQuill') && Math.random() < heq('kQuill') / 100) giveLorePage(notes);
  if (Math.random() < 0.1 * (1 + 0.1 * sk('treasure')) && !c.claim) { var bit = rollItem(c.danger === 3); h.bag.push(bit); notes.push('Lucky find: ' + itemName(bit) + '.'); }
  if (hon && heq('kLaurel')) hon = Math.round(hon * (1 + heq('kLaurel') / 100));
  if (hon) { addHonour(hon); notes.push('+' + fmt4(hon) + ' Honour.'); }
  if (loot) { stashAdd(loot); notes.push('Paid ' + loot.map(function (x) { return x.toLocaleString('en-US'); }).join(' / ') + ' resources. They are in the champion\'s resources.'); }
  notes.push('+' + xp + ' experience.');
  report({ kind: 'adventure', color: 'g', title: (c.claim ? 'Land claimed: ' : 'Contract done: ') + c.title, notes: notes, xp: xp, loot: loot });
  championXp(xp);
  stat('adventures', 1); if (c.rar) stat('ct_' + c.rar, 1);
  sendReturn(m, {}, { champion: true });
}
// Efraim's mount rule: the champion starts mounted and can dismount/mount at home (equipment slot 'horse')
function giveStartMount() { var h = S.champion; ensureChampion(); if (h.eq.horse || h.bag.some(function (i) { return i.k === 'horse'; })) return; h.eq.horse = { id: nid(), k: 'horse', tier: 1 }; }
// ---------- Lore Book (Efraim, Dec 14): 40 locked pages, kept in S.legacy so they carry over to every new game ----------
// locked: the 20 units of the two other peoples, the 10 Ashen and the 10 monsters; your own people's units are always open
function loreLockable(id) { var u = UNIT[id]; if (!u) return false; return u.people === 'ashen' || u.people === 'nature' || u.people !== S.people; }
function loreBook() { var l = leg(); if (!l.lore) l.lore = {}; return l.lore; }
function loreOpen(id) { return !loreLockable(id) || !!(S.legacy && S.legacy.lore && S.legacy.lore[id]); }
function loreAll() { return Object.keys(UNIT).filter(loreLockable); }
// playing a people writes its own pages into the book, so they stay open in later games as another people
function loreOwn() { if (!S || !S.people || !PEOPLES[S.people]) return; var b = loreBook(); PEOPLES[S.people].units.forEach(function (u) { if (!b[u.id]) b[u.id] = S.now || 1; }); }
function loreMissing() { return loreAll().filter(function (k) { return !loreOpen(k); }); }
// danger-3 Epic, Legendary and Dawnspire contracts always bring back a page you lack
function lorePageDue(c) { return !!c && !c.claim && c.danger === 3 && (c.rar === 'epic' || c.rar === 'legendary' || c.rar === 'dawn'); }
function giveLorePage(notes) {
  var m = loreMissing(); if (!m.length) return null;
  var id = m[Math.floor(Math.random() * m.length)]; loreBook()[id] = S.now || Date.now(); stat('lorePages', 1);
  notes.push('Found a Lore Book page: ' + UNIT[id].name + '. It stays in your Lore Book in every game (' + (loreAll().length - m.length + 1) + ' of ' + loreAll().length + ' pages).');
  chron('The champion found a Lore Book page about the ' + UNIT[id].name + '.');
  return id;
}

// ---------- BARTERs: Ashen, wilds, abandoned villages ----------
function mixUnits(total, mix) {
  var u = {};
  for (var id in mix) { var n = Math.round(total * mix[id] * (ASHEN_OGRE[id] ? 0.5 : 1)); if (n > 0) u[id] = n; } // ogres count double
  return u;
}
function ashenSources() { var a = []; for (var k in S.tiles) { var t = S.tiles[k]; if (t.t === 'ashen' || t.t === 'spire' || t.t === 'plan') { var p = k.split(','); a.push({ x: +p[0], y: +p[1], t: t }); } } return a; }
function launchAshen(v, units, raid, note, king) {
  var srcs = ashenSources(); if (!srcs.length) return;
  srcs.sort(function (a, b) { return dist(a.x, a.y, v.x, v.y) - dist(b.x, b.y, v.x, v.y); });
  var s = srcs[0];
  if (king && kingHome()) { var kp = kingHome().split(','); s = { x: +kp[0], y: +kp[1] }; }
  var ms = Math.max(HOUR, travelMs(s.x, s.y, v.x, v.y, slowest(units)));
  var m = { id: nid(), type: raid ? 'raid' : 'attack', owner: 'n', target: v.id, fx: s.x, fy: s.y, x: v.x, y: v.y, units: units, start: S.now, arrive: S.now + ms, note: note || '' };
  if (king && kingHome()) { m.king = true; m.note = (note || 'Ashen attack') + ' led by the Ashen King'; }
  S.moves.push(m); addEvent({ t: m.arrive, type: 'arrive', mid: m.id });
}
// Efraim (Dec 11): attacks on a Dawnspire come as one train of 48 from 3 strongholds: three hammers (#1, #17, #33: the army, rams, 1 ballista),
// each followed by 15 waves of 1 Cleaver + a big slag catapult group that aims only at the Dawnspire. They land one second apart.
var TRAIN_HAMMERS = [1, 0.75, 0.5]; // Efraim: stronger hammers (was 0.5 / 0.3 / 0.2 of the army)
function ashenNearest(v) { var srcs = ashenSources(); srcs.sort(function (a, b) { return dist(a.x, a.y, v.x, v.y) - dist(b.x, b.y, v.x, v.y); }); return srcs; }
function trainTravel(v, from) { var ms = HOUR; from.forEach(function (f) { ms = Math.max(ms, travelMs(f.x, f.y, v.x, v.y, slowest({ ax8: 1 }))); }); return ms; }
// opt.from = 3 sources (one per hammer group), opt.t0 = landing time of attack #1
function launchTrain(v, size, balTotal, note, opt) {
  opt = opt || {};
  var srcs = ashenNearest(v); if (!srcs.length) return;
  // each hammer and its 15 waves come from a different stronghold (the 3 nearest); they are timed to land together
  var from = opt.from || [0, 1, 2].map(function (h) { return srcs[h % srcs.length]; });
  var t0 = opt.t0 || S.now + trainTravel(v, from);
  var tid = nid(), perWave = Math.max(50, Math.round(balTotal / 45)), k = 0;
  S.trains = S.trains || {}; S.trains[tid] = { vid: v.id, note: note || '', waves: 0, hit: 0, down: 0, lvl0: bLevel(v, 'dawnspire'), stage: opt.stage || 0 };
  TRAIN_HAMMERS.forEach(function (share, h) {
    var army = mixUnits(Math.round(size * share), { ax2: 0.35, ax5: 0.25, ax6: 0.25, ax7: 0.15 });
    army.ax9 = Math.max(10, Math.round(size * share * 0.06)); army.ax8 = 1;
    var parts = [{ units: army, hammer: h + 1 }];
    for (var w = 0; w < 15; w++) parts.push({ units: { ax2: 1, ax8: perWave }, wave: true });
    parts.forEach(function (p) {
      var s = from[h], m = { id: nid(), type: 'attack', owner: 'n', target: v.id, fx: s.x, fy: s.y, x: v.x, y: v.y, units: p.units, start: S.now, arrive: t0 + k * 1000, train: tid, n: k + 1,
        note: (note || 'Ashen train') + ' ' + (k + 1) + '/48' + (p.hammer ? ' (hammer ' + p.hammer + ')' : '') };
      if (p.wave) { m.wave = true; m.bal0 = perWave; } if (k === 47) m.last = true;
      if (opt.king && p.hammer === 1 && kingHome()) { m.king = true; m.note += ', led by the Ashen King'; }
      S.moves.push(m); addEvent({ t: m.arrive, type: 'arrive', mid: m.id }); k++;
    });
  });
}
// Efraim (Dec 11): when the Dawnspire reaches level 99 the Ashen send 10 trains, one from each of the 10 nearest strongholds, back to back
function ashenFinal(v) {
  var srcs = ashenNearest(v); if (!srcs.length) return;
  var from = []; for (var i = 0; i < 10; i++) from.push(srcs[i % srcs.length]);
  var t0 = S.now + trainTravel(v, from), w = ashenWaveUnits(99);
  from.forEach(function (f, i) { launchTrain(v, w.size, w.bal, 'Last stand ' + (i + 1) + '/10', { from: [f, f, f], t0: t0 + i * 48 * 1000 }); });
  report({ kind: 'info', color: 'r', title: 'The Ashen Host make their last stand against your Dawnspire', notes: ['10 attack trains of 48, one from each of the 10 nearest strongholds, all on their way. Every catapult wave that gets through takes a level unless your Throne Keep or a Mason\'s Seal turns it aside.'] });
}
// Ashen Purge (Efraim, Dec 11): second way to win. Every Ashen stronghold (and any old Dawnspire site) must be
// conquered with chiefs or razed with catapults (population 0 = empty valley). Relic vaults and plan sites do not count.
function ashenLeft() { var n = 0; for (var k in S.tiles) { var t = S.tiles[k]; if (t.t === 'ashen' || t.t === 'spire') n++; } return n; }
// the fewer strongholds the Host has left, the harder each one is: when one falls, every remaining garrison grows by sqrt(before / after),
// so the last stronghold holds about 7x its old garrison (48 -> 1)
function ashenRegroup() {
  kingCheckSeat();
  var after = ashenLeft(), before = S.ashenCount || after + 1; S.ashenCount = after;
  if (!before || after <= 0 || after >= before) return;
  var f = Math.sqrt(before / after);
  for (var k in S.tiles) { var t = S.tiles[k]; if ((t.t === 'ashen' || t.t === 'spire') && t.units) for (var id in t.units) t.units[id] = Math.round(t.units[id] * f); }
  report({ kind: 'info', color: 'r', title: 'The Ashen Host regroups', notes: [after + ' stronghold' + (after > 1 ? 's' : '') + ' left. Every remaining garrison grew by ' + Math.round((f - 1) * 100) + '%.'] });
}
// ---------- Dawnspire in your own village (Efraim, Dec 14) ----------
// once the Host wakes, any one of your villages can raise the realm's single Dawnspire (it gets its own spot in the village centre).
// It grows in 10 stages of 10 levels, each opened by a Dawn Shard; every finished stage brings an Ashen siege that must be held.
var SIEGE_DELAY = 12 * HOUR;
function siegeHonour(stage) { return 300 * stage; }
function spireVillage() { return S.villages.find(function (v) { return v.spire; }) || null; }
function canFoundSpire(v) {
  if (S.won) return 'The realm is already won';
  if (!S.endgame) return 'The Dawnspire can only be raised once the Ashen Host have woken';
  var sv = spireVillage(); if (sv) return 'Your realm already raises its Dawnspire in ' + sv.name;
  if (!v) return 'No village';
  return null;
}
function foundSpire(v) {
  var why = canFoundSpire(v); if (why) return why;
  v.spire = true; v.b[41] = { id: 'dawnspire', lvl: 0 };
  report({ kind: 'info', color: 'b', title: v.name + ' will raise the Dawnspire', notes: ['Each Dawn Shard opens a stage of 10 levels. When a stage is finished, the Ashen lay siege to ' + v.name + ' about 12 hours later. Level 100 wins the game.'] });
  chron(v.name + ' laid the first stone of the Dawnspire.');
  return null;
}
// ---------- Crown of Ages (Efraim, Dec 14): third victory. Every relic Unique (3 parts) and morale above 150 for 10 days in a row ----------
var CROWN_DAYS = 10;
function crownRelics() { var t = Object.keys(RELIC_TYPES), n = t.filter(function (k) { var a = relicOf(k); return a && (a.parts || 1) >= 3; }).length; return { have: n, all: t.length }; }
function crownReady() { var c = crownRelics(); return c.have === c.all && moraleNow() > MORALE_RELIC; }
function crownCheck() {
  if (!S || S.won) return;
  if (!crownReady()) { if (S.crown) { S.crown = null; report({ kind: 'info', color: 'r', title: 'The Crown of Ages count was broken', notes: [crownRelics().have < crownRelics().all ? 'A relic is no longer Unique.' : 'Morale fell to ' + MORALE_RELIC + ' or below.', 'The ' + CROWN_DAYS + ' days start again once every relic is Unique and morale is above ' + MORALE_RELIC + '.'] }); } return; }
  if (!S.crown) { S.crown = { since: S.now }; report({ kind: 'info', color: 'g', title: 'The Crown of Ages count has begun', notes: ['Every relic is Unique and morale is above ' + MORALE_RELIC + '. Keep it so for ' + CROWN_DAYS + ' days in a row to win the game.'] }); chron('Every Crown Relic stood whole, and the realm began its watch for the Crown of Ages.'); return; }
  if (S.now - S.crown.since >= CROWN_DAYS * DAY) { S.won = S.now; S.wonBy = 'crown'; report({ kind: 'info', color: 'g', title: 'Victory! You hold the Crown of Ages.' }); chron('For ' + CROWN_DAYS + ' days every Crown Relic shone whole. The Crown of Ages was won.'); }
}
function checkPurge() {
  if (S.won || !S.endgame || ashenLeft() > 0) return;
  S.won = S.now; S.wonBy = 'purge';
  report({ kind: 'info', color: 'g', title: 'Victory! The Ashen Host is purged.' });
}
// The Ashen King (Efraim, Dec 14): the Host's one champion, an ogre overlord on a war-wyvern. He wakes with the Host in the Cinder
// Citadel. When the stronghold he holds falls he turns up at a random remaining one; he only dies when the last one falls.
// He defends his seat, now and then leads an endgame offensive (+20% to the Ashen with him), grows a little with every win,
// and when beaten while leading he is wounded and cannot lead again for 3 days.
var KING_STR = 25000, KING_BONUS = 0.2, KING_REST = 3 * DAY, KING_LEAD = 0.3;
function kingStr() { return Math.round(KING_STR * Math.min(2, 1 + 0.05 * ((S.king && S.king.wins) || 0))); }
function kingHome() { return S.king && !S.king.dead && S.king.at && S.tiles[S.king.at] ? S.king.at : null; }
function kingOut() { return S.moves.some(function (m) { return m.king; }); }
function kingAt(k) { return kingHome() === k && !kingOut(); }
function kingReady() { return !!kingHome() && !kingOut() && S.now >= ((S.king && S.king.hurtUntil) || 0); }
function kingSide(cav) { return { str: kingStr(), bonus: KING_BONUS, cav: !!cav }; }
function ensureKing() {
  if (S.king || !S.endgame) return;
  var pop = totalPop(), p = freeSpot(14, 30) || freeSpot(7, 60); if (!p) return;
  var k = key(p.x, p.y);
  S.tiles[k] = { t: 'ashen', citadel: 1, name: 'Cinder Citadel', pop: 800, wall: 20, cellar: 0, loyalty: 100, units: mixUnits(Math.max(3000, pop * 2), { ax1: 0.3, ax3: 0.3, ax6: 0.2, ax7: 0.2 }),
    res: [30000, 30000, 30000, 30000], last: S.now, prod: 300, cap: 120000 };
  S.ashenCount = ashenLeft();
  S.king = { at: k, wins: 0, hurtUntil: 0 };
}
function kingCheckSeat() {
  if (!S.king || S.king.dead) return;
  var t = S.king.at && S.tiles[S.king.at];
  if (t && (t.t === 'ashen' || t.t === 'spire')) return;
  var left = []; for (var k in S.tiles) { var x = S.tiles[k]; if (x.t === 'ashen' || x.t === 'spire') left.push(k); }
  if (!left.length) { S.king.dead = S.now; S.king.at = null; report({ kind: 'info', color: 'g', title: 'The Ashen King is dead', notes: ['With his last stronghold gone, the ogre overlord fell at last.'] }); chron('The Ashen King fell with the last of his strongholds.'); return; }
  S.king.at = left[rint(0, left.length - 1)];
  report({ kind: 'info', color: 'y', title: 'The Ashen King fled to ' + S.tiles[S.king.at].name, notes: ['His stronghold fell, but the King escaped on his wyvern. He cannot die while one Ashen stronghold stands.'] });
  chron('The Ashen King fled to ' + S.tiles[S.king.at].name + '.');
}
function isProtected() { return S.now < S.protectionEnd; }
function extendProtection() {
  if (!isProtected()) return 'Beginner protection has already ended';
  if (S.protExtended) return 'Protection can only be extended once';
  S.protExtended = true; S.protectionEnd += 3 * DAY; return null;
}
function attackBlocked(t) { return isProtected() && t && /^(inactive|ashen|spire|plan|art)$/.test(t.t) ? 'Not during beginner protection: you can only raid wildlands until it ends' : null; }
// Efraim (Dec 11): once a Dawnspire has started building, every Ashen attack goes to that village and its ballistae aim at the Dawnspire
// how much sturdier this village's buildings (the Dawnspire too) are against ballistae: Throne Keep +10%/level in the capital x Mason's Seal
function sturdyMul(v) { return (1 + (isCapital(v) ? bLevel(v, 'throneKeep') : 0) * 0.1) * relicVal('architect', v); }
// chance that a ballista wave which gets through takes a Dawnspire level: 100% with no sturdiness, 50% at 2x (Throne Keep 10),
// 0% at 3x or more (Throne Keep 20, any Mason's Seal). So a Dawnspire needs a Keep 20 / Seal, or enough defenders to stop every hammer.
function waveHitChance(v) { return Math.max(0, Math.min(1, 1 - (sturdyMul(v) - 1) / 2)); }
function dawnspireStarted(v) { return bLevel(v, 'dawnspire') > 0 || v.queue.some(function (q) { return isDawnspireJob(v, q); }); }
function dawnspireTarget() {
  var best = null; S.villages.forEach(function (v) { if (dawnspireStarted(v) && (!best || bLevel(v, 'dawnspire') > bLevel(best, 'dawnspire'))) best = v; });
  return best;
}
function ashenArrive(m) {
  var v = vById(m.target); if (!v) return;
  var raid = m.type === 'raid', notes = [];
  var hd = championAt(v.id) ? championDefSide() : null;
  var htd = heartTreeDef(v) + (heq('kWarden') && dawnspireStarted(v) ? heq('kWarden') / 100 : 0), defs = [{ units: v.units, smith: v.smith, champion: hd, name: v.name, dbonus: htd }];
  for (var sid in v.support) defs.push({ units: v.support[sid], smith: (vById(+sid) || {}).smith, name: 'Support from ' + ((vById(+sid) || {}).name || '?'), dbonus: (hd ? hd.bonus : 0) + htd });
  var before = defs.map(function (d) { return copy(d.units); });
  var attBefore = copy(m.units);
  var traps = 0; // the Snare Lodge was removed in #26
  if (traps) {
    var tot = sumUnits(m.units), caught = 0;
    if (tot > 0) { var frac0 = Math.min(1, traps / tot); for (var tid in m.units) { var c0 = Math.floor(m.units[tid] * frac0); m.units[tid] -= c0; caught += c0; } cleanUnits(m.units); }
    if (caught) notes.push('Your traps caught ' + caught + ' attackers before the fight.');
  }
  var wallId = people().wall;
  var led = m.king && kingHome();
  var res = battle({ units: m.units, smith: null, champion: led ? kingSide(true) : null }, defs, { raid: raid, wall: bLevel(v, wallId), wallBonus: BUILD[wallId].wallBonus, baseDef: 10 + 2 * Math.max(bLevel(v, 'manor'), bLevel(v, 'throneKeep')) });
  if (led) {
    if (res.win) { S.king.wins = (S.king.wins || 0) + 1; notes.push('The Ashen King led this attack himself (+' + Math.round(KING_BONUS * 100) + '% to his host). He won, and grows stronger.'); }
    else { S.king.hurtUntil = S.now + KING_REST; notes.push('The Ashen King led this attack himself. Your defenders wounded him, and he fled home on his wyvern: he cannot lead an attack for 3 days.'); chron('The Ashen King was wounded at ' + v.name + ' and fled.'); }
  }
  var attLost = applyLoss(m.units, res.attLoss, res.win);
  var defLost = defs.map(function (d) { return applyLoss(d.units, res.defLoss, !res.win); });
  if (res.tie) notes.push('Equal strength: each side lost half of every troop type, rounded down (a lone unit lives), and the attack did not win.');
  for (var sid2 in v.support) if (!sumUnits(v.support[sid2])) delete v.support[sid2];
  var dHon = killHonour(attLost);
  if (dHon) notes.push('+' + fmt4(dHon) + ' Honour for the attackers your defenders killed.');
  if (res.win) { var dmh = moraleHit(); if (dmh) notes.push('Losing this fight cost ' + dmh + ' morale.'); }
  if (m.horde) { // Efraim: every monster killed gives the champion experience and its bounty, even if the village loses
    var hk = sumUnits(attLost), hb = Math.round(monsterBounty(attLost) * (1 + 0.05 * sk('scavenger')));
    if (defs[0].champion) championHit(res.defLoss, notes);
    if (hk) { stashAdd([hb, hb, hb, hb]); championXp(Math.round(upkeepOf(attLost) * 2 * (1 + 0.1 * sk('veteran')))); stat('monsters', hk); notes.push(hk + (hk > 1 ? ' monsters were' : ' monster was') + ' killed: ' + fmt4(hb * 4) + ' resources (' + hb + ' of each) went to the champion\'s resources, and he gained experience.'); }
  } else if (defs[0].champion) {
    championHit(res.defLoss, notes);
    // Efraim, Dec 11: the champion's share is its own army's upkeep (+6 for the champion) out of all defenders' upkeep
    var mine = upkeepOf(before[0]) + 6, all = mine; for (var bi = 1; bi < before.length; bi++) all += upkeepOf(before[bi]);
    championXp(Math.round(upkeepOf(attLost) * mine / all * (1 + 0.1 * sk('veteran'))));
  }
  if (res.win) {
    var surv = m.units, carry = 0, rams = 0, cats = 0;
    for (var id in surv) { carry += 80 * surv[id]; if (UNIT[id].k === 'cat') cats += surv[id]; }
    var hid = cellarCap(v), loot = lootFrom(v.res, [hid, hid, hid, hid], carry);
    for (var r = 0; r < 4; r++) v.res[r] -= loot[r];
    notes.push((m.horde ? 'The monsters' : 'The Ashen Host') + ' carried off ' + loot.join(' / ') + '.');
    var wb = v.b[40], rams = 0; for (var rid in surv) if (UNIT[rid].k === 'ram') rams += surv[rid];
    if (!raid && rams && wb && wb.lvl > 0) {
      var dr = demolish(wb.lvl, rams * (BUILD[wb.id].ramMul || 1));
      if (dr.down) { wb.lvl = dr.lvl; notes.push('Gatecrushers broke your ' + BUILD[wb.id].name + ' (now level ' + wb.lvl + ').'); }
    }
    var hasWW = bLevel(v, 'dawnspire') > 0;
    if (!raid && cats && wb && wb.lvl > 0 && !hasWW) { // ballistae pound the wall first: sturdy walls hold, flimsy ones crack
      var dw = demolish(wb.lvl, cats * 0.5 * (BUILD[wb.id].ramMul || 1));
      if (dw.down) { wb.lvl = dw.lvl; notes.push('Slag catapults cracked your ' + BUILD[wb.id].name + ' (now level ' + wb.lvl + ').'); }
    }
    if (!raid && cats) {
      var slots = Object.keys(v.b).filter(function (s) { return v.b[s].lvl > 0 && v.b[s].id !== 'musterField'; });
      var wwSlot = slots.filter(function (s) { return v.b[s].id === 'dawnspire'; })[0];
      if (wwSlot) slots = [wwSlot]; // they aim only at the Dawnspire
      if (slots.length) {
        var s = slots[rint(0, slots.length - 1)], b = v.b[s];
        if (b.id === 'dawnspire') { var eff = cats / sturdyMul(v), down = m.wave ? (Math.random() < waveHitChance(v) ? 1 : 0) : eff >= 50 ? Math.max(1, Math.floor(eff / 100)) : 0; if (down) { b.lvl = Math.max(0, b.lvl - down); notes.push('Slag catapults knocked the Dawnspire down ' + down + ' level' + (down > 1 ? 's' : '') + ', to level ' + b.lvl + '.'); var bl = dsBandLoss(b.lvl); if (bl) { notes.push('A Dawn Shard broke: you need a new shard to build past level ' + dsBands() * 10 + '.'); report({ kind: 'info', color: 'r', title: 'A Dawn Shard broke', notes: ['The Dawnspire fell to level ' + b.lvl + '. Find a new shard on a Dawnspire contract to build past level ' + dsBands() * 10 + '.'] }); } } else notes.push(m.wave ? 'The Dawnspire stood firm against this wave.' : 'Too few slag catapults survived to harm the Dawnspire.'); }
        else { var d = demolish(b.lvl, cats / sturdyMul(v)); if (d.down) { b.lvl = d.lvl; notes.push('Slag catapults damaged ' + BUILD[b.id].name + ' (now level ' + b.lvl + ').'); } if (b.lvl === 0 && !BUILD[b.id].fixed && b.id !== 'main') delete v.b[s]; }
      }
    }
  } else notes.push('Your defenders held the village.');
  var tr = m.train && S.trains && S.trains[m.train];
  if (tr && m.wave) {
    tr.waves++; if (res.win) tr.hit++;
    var dn = notes.filter(function (x) { return /Dawnspire down/.test(x); }).length ? +(/down (\d+) level/.exec(notes.join(' ')) || [0, 0])[1] : 0; tr.down += dn;
  }
  if (tr && m.last) {
    report({ kind: 'defense', color: tr.down ? 'r' : 'g', bg: 'ashen-assault', title: 'Ashen train against ' + v.name + ' is over' + (tr.note ? ' — ' + tr.note : ''),
      notes: [tr.hit + ' of ' + tr.waves + ' catapult waves got through.', tr.down ? 'The Dawnspire fell ' + tr.down + ' level' + (tr.down > 1 ? 's' : '') + ' (level ' + tr.lvl0 + ' to ' + bLevel(v, 'dawnspire') + ').' : 'The Dawnspire was not harmed.'] });
    if (tr.stage && !tr.down) { var sh = addHonour(siegeHonour(tr.stage)); report({ kind: 'info', color: 'g', title: v.name + ' held the stage ' + tr.stage + ' siege', notes: ['+' + fmt4(sh) + ' Honour.'] }); chron(v.name + ' held the Ashen siege of the Dawnspire\'s stage ' + tr.stage + '.'); }
    delete S.trains[m.train];
  }
  if (m.wave) return; // the 45 ballista waves only show in the summary above
  report({ kind: 'defense', color: res.win ? 'r' : (defLost.some(function (l) { return sumUnits(l); }) ? 'y' : 'g'), bg: m.horde ? 'village' : 'ashen-assault',
    title: (m.horde ? m.hname : 'Ashen Host') + (raid ? ' raided ' : ' attacked ') + v.name + (m.note ? ' — ' + m.note : ''),
    att: { name: m.horde ? m.hname : 'Ashen Host', units: attBefore, lost: attLost }, def: defs.map(function (d, i) { return { name: d.name, units: before[i], lost: defLost[i] }; }), notes: notes });
}
function fmtNum(n) { return Math.round(n).toLocaleString('en-US'); }
function ashenWaveUnits(lvl) {
  var size = Math.round(300 + lvl * 140 + totalPop() * 0.25), units = mixUnits(size, { ax2: 0.3, ax5: 0.25, ax6: 0.2, ax7: 0.15, ax8: 0.1 });
  var balMul = 1 + 0.5 * Math.floor(lvl / 10), restMul = lvl >= 50 ? 1 + 0.5 * (1 + Math.floor((lvl - 50) / 10)) : 1;
  for (var k in units) units[k] = Math.round(units[k] * (k === 'ax8' ? balMul : restMul));
  var total = sumUnits(units); return { size: total - (units.ax8 || 0), bal: units.ax8 || 0 };
}
function ashenWave(v, lvl, stage) {
  var size = Math.round(300 + lvl * 140 + totalPop() * 0.25), units = mixUnits(size, { ax2: 0.3, ax5: 0.25, ax6: 0.2, ax7: 0.15, ax8: 0.1 });
  // Ballistas +50% every 10 Dawnspire levels; the rest +50% at level 50 and every 10 levels after
  var balMul = 1 + 0.5 * Math.floor(lvl / 10), restMul = lvl >= 50 ? 1 + 0.5 * (1 + Math.floor((lvl - 50) / 10)) : 1;
  for (var k in units) units[k] = Math.round(units[k] * (k === 'ax8' ? balMul : restMul));
  var total = sumUnits(units);
  launchTrain(v, total - (units.ax8 || 0), units.ax8 || 0, stage ? 'Dawnspire stage ' + stage + ' siege' : 'Dawnspire level ' + lvl + ' wave', { stage: stage || 0 });
  report({ kind: 'info', color: 'r', title: 'The Ashen Host are sending an army against your Dawnspire', notes: ['A train of 48 attacks: 3 hammers with rams, each followed by 15 waves of slag catapults (about ' + fmtNum(units.ax8 || 0) + ' in all). Check the muster field for the arrival time.'] });
}
function monsterCap(t) {
  var days = (S.now - S.created) / DAY;
  return Math.round(Math.min(220, 18 + days * 6) * (t.ot === 'k50' ? 1.4 : 1));
}
// pick one monster for an wild: weaker kinds are more common; any wild can rarely get a mammoth
function pickMonster(ot, rng) {
  rng = rng || Math.random;
  if (rng() < 0.01) return 'mo10';
  var tbl = WILD_TYPES[ot].monsters;
  return tbl[Math.min(tbl.length - 1, Math.floor(Math.pow(rng(), 1.7) * tbl.length))];
}
// monsters come back one by one after beginner protection: fast when the wild is empty, slow when nearly full
function regenMonsters(t, minutes) {
  if (S.now < S.created + 3 * DAY) return; // killed monsters start coming back on day 3 of the game
  var cap = monsterCap(t), have = sumUnits(t.an);
  if (have >= cap) return;
  if (t.clearAt) { // G: a wildland the player cleared stays empty for 24h
    var quiet = (t.clearAt + DAY - S.now) / MIN;
    if (quiet >= minutes) return;
    if (quiet > 0) minutes -= quiet;
  }
  var spawned = 0, left = minutes, base = t.clearAt ? 60 : 8 / SPEED;
  while (left > 0 && have < cap) {
    var fill = have / cap, every = base * (1 + 12 * fill * fill); // minutes between spawns
    var wait = -Math.log(1 - Math.random()) * every;
    if (wait > left) break;
    left -= wait;
    var a = pickMonster(t.ot);
    t.an[a] = (t.an[a] || 0) + 1; have++; spawned++;
  }
}
function onTick() {
  var now = S.now;
  ensureDaily();
  S.tickN = (S.tickN || 0) + 1;
  var regen = S.tickN % 4 === 0; // monsters are topped up once an hour (keeps catch-up fast on the big map)
  for (var k in S.tiles) {
    var t = S.tiles[k];
    if (regen && t.t === 'wild' && !t.owner) regenMonsters(t, 4 * TICK / MIN);
    if ((t.t === 'ashen' || t.t === 'spire' || t.t === 'plan' || t.t === 'art') && t.units) { for (var id in t.units) t.units[id] = t.units[id] * 1.0003 + 0.1; }
  }
  boardTick(now);
  var pop = totalPop();
  if (!S.endgame && (pop >= S.settings.endgamePop || now - S.created >= S.settings.endgameDays * DAY)) startEndgame();
  if (S.endgame && !S.king && !S.won) ensureKing(); // games that woke the Host before the King existed
  if (S.siege && S.now >= S.siege.at) { var sv = vById(S.siege.vid), sg = S.siege; delete S.siege; if (sv && !S.won) ashenWave(sv, sg.lvl, sg.lvl / 10); }
  crownCheck();
  var hostile = S.endgame || (S.settings.barterRaids && !isProtected());
  if (hostile && !isProtected()) {
    if (!S.nextAshen) S.nextAshen = now + rint(6, 12) * HOUR;
    if (now >= S.nextAshen) {
      var targets = S.villages.filter(function (v) { return population(v) > 40; });
      if (targets.length) {
        var v = targets[rint(0, targets.length - 1)], wwv = dawnspireTarget();
        if (S.endgame) {
          var days = (now - S.endgame.started) / DAY;
          var size = Math.round(Math.max(60, pop * 0.35 * (1 + days / 6)));
          var lead = kingReady() && Math.random() < KING_LEAD;
          if (wwv) launchTrain(wwv, size, size * 0.05, 'Ashen offensive', { king: lead });
          else launchAshen(v, mixUnits(size, { ax2: 0.35, ax5: 0.3, ax6: 0.2, ax7: 0.1, ax8: 0.05 }), false, 'Ashen offensive', lead);
        } else {
          launchAshen(v, mixUnits(Math.max(10, Math.round(pop * 0.2)), { ax2: 0.6, ax5: 0.4 }), true, 'border raid');
        }
      }
      S.nextAshen = now + (S.endgame ? rint(8, 16) : rint(12, 24)) * HOUR;
    }
  }
  addEvent({ t: now + TICK, type: 'tick' });
}
function freeSpot(minD, maxD) {
  var home = S.villages[0];
  for (var i = 0; i < 400; i++) {
    var x = rint(-MAP_R, MAP_R), y = rint(-MAP_R, MAP_R), d = dist(x, y, home.x, home.y);
    if (d >= minD && d <= maxD && !tileAt(x, y)) return { x: x, y: y };
  }
  return null;
}
function startEndgame() {
  var pop = totalPop();
  S.endgame = { started: S.now };
  var names = []; // Efraim (Dec 14): no Dawnspire sites any more; the Dawnspire is raised in one of your own villages
  names.forEach(function (n) {
    var p = freeSpot(7, 17); if (!p) return;
    S.tiles[key(p.x, p.y)] = { t: 'spire', name: n, pop: 600, wall: 20, loyalty: 100, units: mixUnits(Math.max(1500, pop * 1.5), { ax1: 0.4, ax3: 0.25, ax2: 0.1, ax6: 0.15, ax7: 0.1 }),
      res: [20000, 20000, 20000, 20000], last: S.now, prod: 300, cap: 100000, cellar: 0 };
  });
  ensureKing();
  report({ kind: 'info', color: 'r', title: 'The Ashen Host have awakened', notes: ['The Ashen King rides out of the ash wastes to his Cinder Citadel. He defends it himself and will lead some of the attacks.', 'You can now raise the Dawnspire in one of your own villages (Empire tab). It grows in 10 stages; after each stage the Ashen lay siege to that village. Level 100 wins the game.', 'From now on the Ashen Host will attack your villages. Dawnspire contracts now appear on the Notice Board: each brings a Dawn Shard, and every shard lets the Dawnspire grow 10 levels.'] });
}

// ---------- farm lists ----------
function farmEntryBusy(en) { return S.moves.some(function (m) { return m.fe === en.id && (m.type === 'raid' || m.type === 'attack'); }); }
function sendPatrolList(fl) {
  var v = vById(fl.vid); if (!v) return { sent: 0, skipped: 0 };
  updateVillage(v, S.now);
  var sent = 0, skipped = 0;
  fl.entries.forEach(function (en) {
    if (en.off) return;
    if (!sumUnits(en.u)) { skipped++; return; }
    // the full set troop count goes, or nothing (never a partial raid)
    var why = sendTroops(v, en.x, en.y, copy(en.u), 'raid', { fe: en.id });
    if (why) skipped++; else sent++;
  });
  fl.lastSent = S.now;
  S.farmStat = S.farmStat || { sent: 0, loot: 0 }; S.farmStat.sent += sent;
  return { sent: sent, skipped: skipped };
}
function farmSecs(fl) { return Math.max(10, fl.secs || (fl.every || 15) * 60); }
function scheduleFarm(fl) {
  removeEvents(function (e) { return e.type === 'farm' && e.fl === fl.id; });
  if (!fl.auto) { fl.next = null; return; }
  fl.next = S.now + farmSecs(fl) * 1000;
  addEvent({ t: fl.next, type: 'farm', fl: fl.id });
}
function onFarm(e) {
  var fl = S.patrolLists.find(function (f) { return f.id === e.fl; });
  if (!fl || !fl.auto) return;
  sendPatrolList(fl);
  scheduleFarm(fl);
}

// ---------- battle simulator (no side effects) ----------
function simulate(v, x, y, units, opts) {
  opts = opts || {};
  var t = tileAt(x, y), raid = opts.mode !== 'attack';
  var def = opts.defUnits ? copy(opts.defUnits) : (function () { var kd = knownDefenders(x, y); return kd ? copy(kd.units) : {}; })();
  var wall = opts.wall != null ? opts.wall : (t && t.wall) || 0;
  var ashenT = t && (t.t === 'ashen' || t.t === 'spire' || t.t === 'plan' || t.t === 'art');
  var att = cleanUnits(copy(units)), before = copy(att), defBefore = copy(def);
  var champion = opts.champion ? championSide() : null;
  var res = battle({ units: att, smith: v.smith, champion: champion }, [{ units: def }],
    { raid: raid, wall: wall, wallBonus: t && t.people ? BUILD[PEOPLES[t.people].wall].wallBonus : 1.025, baseDef: t && t.t === 'wild' ? 0 : 10, attMul: attackMul() * (ashenT && champion ? 1 + heq('wHeavy') / 100 : 1) });
  var attLost = applyLoss(att, res.attLoss, res.win), defLost = applyLoss(def, res.defLoss, !res.win);
  var championDmg = champion ? (res.attLoss >= 0.9 ? 100 : Math.max(0, Math.round(res.attLoss * 100))) : 0;
  return { win: res.win, tie: !!res.tie, A: res.A, D: res.D, attLossPct: res.attLoss, defLossPct: res.defLoss, att: before, attLost: attLost, def: defBefore, defLost: defLost,
    survivors: att, carry: carryOf(att), championDmg: championDmg, championDies: champion ? championDmg >= S.champion.health : false, known: !!(opts.defUnits || knownDefenders(x, y)), raid: raid, wall: wall };
}

// ---------- raid planner ----------
// what a target holds as far as you know: wilds are visible, villages need a scout or an earlier battle
function knownDefenders(x, y) {
  var t = tileAt(x, y); if (!t) return null;
  if (t.t === 'wild') return { units: t.owner ? {} : t.an, wall: 0, sure: true };
  var i = S.intel[key(x, y)];
  if (i) return { units: i.units, wall: i.wall, sure: false, t: i.t };
  return null;
}
function estLoot(v, x, y, sp) {
  var t = tileAt(x, y); if (!t || !t.res || t.owner) return 0;
  updateTile(t, S.now);
  var h = travelMs(v.x, v.y, x, y, sp, longTripLvl(v)) / HOUR, p = tileProd(t), c = tileCap(t), sum = 0;
  for (var r = 0; r < 4; r++) sum += Math.max(0, Math.min(c, t.res[r] + p[r] * h) - (t.cellar || 0));
  S.moves.forEach(function (m) { if (m.owner === 'p' && m.x === x && m.y === y && (m.type === 'raid' || m.type === 'attack')) sum -= carryOf(m.units); });
  return Math.max(0, Math.floor(sum));
}
// smallest army of one unit type that wins a raid with at most maxLoss losses
function unitsToWin(v, uid, defUnits, wall, baseDef, maxLoss) {
  if (!defUnits || !sumUnits(defUnits)) return 0;
  var test = function (n) { var u = {}; u[uid] = n; var r = battle({ units: u, smith: v.smith }, [{ units: defUnits }], { raid: true, wall: wall, wallBonus: 1.025, baseDef: baseDef, attMul: attackMul() }); return r.win && r.attLoss <= maxLoss; };
  if (UNIT[uid].a <= 0) return Infinity;
  var hi = 1; while (!test(hi)) { hi *= 2; if (hi > 2e6) return Infinity; }
  var lo = Math.floor(hi / 2);
  while (lo + 1 < hi) { var mid = (lo + hi) >> 1; if (test(mid)) hi = mid; else lo = mid; }
  return hi;
}
function raidPlan(v, x, y, uid) {
  var t = tileAt(x, y), u = UNIT[uid];
  var kd = knownDefenders(x, y);
  var win = kd ? unitsToWin(v, uid, kd.units, kd.wall, t && t.t === 'wild' ? 0 : 10, 0.05) : null;
  var loot = estLoot(v, x, y, u.sp);
  var carry = u.cap > 0 ? Math.ceil(loot / u.cap) : 0;
  return { win: win, carry: carry, loot: loot, known: !!kd, sure: kd ? kd.sure : false, need: win == null ? null : Math.max(win, carry, 1) };
}
function defenseValue(units) { var d = 0; for (var k in units) d += units[k] * (UNIT[k].di + UNIT[k].dc) / 2; return Math.round(d); }

// ---------- main loop ----------
function handle(e) {
  switch (e.type) {
    case 'build': onBuild(e); break;
    case 'patchFight': onPatchFight(e); break;
    case 'arrive': onArrive(e); break;
    case 'research': var v = vById(e.vid); if (v && v.researching) { v.research.push(v.researching.uid); notice({ icon: 'research', color: 'b', title: UNIT[v.researching.uid].name + ' researched in ' + v.name, unit: v.researching.uid, vid: v.id, go: 'village' }); v.researching = null; } break;
    case 'smith': var v2 = vById(e.vid); if (v2 && v2.smithing) { v2.smith[v2.smithing.uid] = v2.smithing.lvl; v2.smithing = null; } break;
    case 'meadEnd': if (S.mead && S.mead <= S.now) report({ kind: 'info', color: 'b', title: 'The mead festival is over', notes: ['Your attack bonus has ended.'] }); break;
    case 'feast': var v3 = vById(e.vid); if (v3 && v3.feast) v3.feast = null; break;
    case 'revive': if (S.champion.alive) break; S.champion.alive = true; S.champion.health = 100; S.champion.status = 'home'; S.champion.reviveEnd = null; report({ kind: 'info', color: 'g', title: 'Your champion has been revived' }); break;
    case 'tick': onTick(); break;
    case 'banner': bannerEnd(e); break;
    case 'bannerHit': bannerHit(e); break;
    case 'farm': onFarm(e); break;
  }
}
function advance(T) {
  var n = 0;
  wildList = findWilds();
  try {
    while (S.events.length && S.events[0].t <= T) {
      var e = S.events.shift();
      S.now = e.t;
      updateAll(e.t);
      handle(e);
      n++;
      if (n > 200000) break;
    }
    S.now = T;
    updateAll(T);
  } finally { wildList = null; }
  return n;
}
// #54 feast cooldowns removed (Efraim, Dec 12): the next feast can start as soon as the running one ends
function feastReadyAt(v, kind) { return 0; }
function feastMorale(v, kind) { return Math.round(FEAST_KINDS[kind].morale * ebMul('phil') * relicVal('harp', v) * (1 + heq('kGoblet') / 100)); }
function startFeast(v, kind) {
  var c = FEAST_KINDS[kind], th = bLevel(v, 'mootHall');
  if (th < c.th) return 'Needs Moot Hall level ' + c.th;
  if (v.feast) return 'A feast is already running';
  if (moraleNow() >= MORALE_MAX) return 'Morale is already at its maximum of ' + MORALE_MAX;
  if (!canAfford(v, c.cost)) return 'Not enough resources';
  pay(v, c.cost);
  v.feasts = (v.feasts || 0) + 1;
  var got = moraleAdd(feastMorale(v, kind));
  v.feast = { kind: kind, morale: got, end: S.now + Math.round(c.hours * HOUR / SPEED * hallSpeed(th)) };
  report({ kind: 'info', color: 'b', title: v.name + ': ' + c.name.toLowerCase() + ' started, morale +' + got + ' (now ' + Math.floor(moraleNow()) + ')' });
  addEvent({ t: v.feast.end, type: 'feast', vid: v.id });
  return null;
}

// ---------- new game ----------
var INACTIVE_NAMES = ['Grey Hollow', 'Old Mill', 'Ashford', 'Dunmere', 'Stonebridge', 'Wychwood', 'Fallow End', 'Briarstead', 'Low Marsh', 'Coldharbour', 'Ravensby', 'Thornwick', 'Elmstead', 'Saltcote', 'Kettle Ford', 'Barrow Hill', 'Mossgate', 'Holloway', 'Fernlea', 'Gorsemoor'];
// fill the map with wilds, abandoned villages and Ashen strongholds.
// minR: only tiles outside the square of that radius (used to grow an older, smaller map)
function populateWorld(rng, sx, sy, minR, now) {
  var outside = function (x, y) { return Math.max(Math.abs(x), Math.abs(y)) > minR; };
  for (var x = -MAP_R; x <= MAP_R; x++) for (var y = -MAP_R; y <= MAP_R; y++) {
    if (!outside(x, y) || S.tiles[key(x, y)]) continue;
    if (Math.abs(x - sx) <= 1 && Math.abs(y - sy) <= 1) continue;
    if (rng() < 0.12) {
      var types = Object.keys(WILD_TYPES), ot = types[Math.floor(rng() * types.length)];
      var t = { t: 'wild', ot: ot, an: {}, res: [0, 0, 0, 0], last: now, owner: null, cleared: false };
      S.tiles[key(x, y)] = t;
      var startN = 6 + Math.floor(rng() * 16);
      for (var i = 0; i < startN; i++) { var an0 = pickMonster(ot, rng); t.an[an0] = (t.an[an0] || 0) + 1; }
    }
  }
  var side = 2 * MAP_R + 1, area = side * side - (minR >= 0 ? Math.pow(2 * minR + 1, 2) : 0);
  var wantInactive = Math.round(area * 0.027), wantAshen = Math.max(2, Math.round(area / 850));
  var peoples = Object.keys(PEOPLES), placed = 0, guard = 0;
  var existing = 0; for (var k in S.tiles) if (S.tiles[k].t === 'inactive') existing++;
  while (placed < wantInactive && guard++ < wantInactive * 200) {
    var ax = Math.floor(rng() * side) - MAP_R, ay = Math.floor(rng() * side) - MAP_R, d = dist(ax, ay, sx, sy);
    if (!outside(ax, ay) || d < 2.5 || S.tiles[key(ax, ay)]) continue;
    var pop = Math.round(20 + Math.pow(rng(), 1.5) * (60 + Math.min(d, 30) * 30));
    var tr = peoples[Math.floor(rng() * 3)], tu = PEOPLES[tr].units, n = existing + placed;
    var units = {}; if (rng() < 0.45) { units[tu[0].id] = Math.round(pop * rng() * 0.25); units[tu[1].id] = Math.round(pop * rng() * 0.15); cleanUnits(units); }
    S.tiles[key(ax, ay)] = { t: 'inactive', name: INACTIVE_NAMES[n % INACTIVE_NAMES.length] + (n >= INACTIVE_NAMES.length ? ' ' + (Math.floor(n / INACTIVE_NAMES.length) + 1) : ''),
      people: tr, pop: pop, units: units, wall: Math.floor(pop / 110), cellar: CELLAR_CAP[Math.min(10, Math.floor(pop / 70))], prod: Math.round(pop * 0.35 + 5),
      cap: Math.max(800, pop * 25), res: [pop * 4, pop * 4, pop * 4, pop * 4].map(function (x) { return Math.min(x, Math.max(800, pop * 25)); }), last: now, loyalty: 100 };
    placed++;
  }
  var nExisting = 0; for (var k2 in S.tiles) if (S.tiles[k2].t === 'ashen') nExisting++;
  var nn = 0; guard = 0;
  while (nn < wantAshen && guard++ < 20000) {
    var nx = Math.floor(rng() * side) - MAP_R, ny = Math.floor(rng() * side) - MAP_R, nd = dist(nx, ny, sx, sy);
    if (!outside(nx, ny) || nd < 10 || S.tiles[key(nx, ny)]) continue;
    var idn = nExisting + nn, far = Math.min(1, nd / 60);
    S.tiles[key(nx, ny)] = { t: 'ashen', name: 'Ashen Stronghold ' + String.fromCharCode(65 + idn % 26) + (idn >= 26 ? Math.floor(idn / 26) + 1 : ''), pop: 400, wall: 10, cellar: 0, loyalty: 100,
      units: mixUnits(Math.round(250 + 900 * far + rng() * 200), { ax1: 0.5, ax2: 0.2, ax3: 0.2, ax4: 0.1 }), prod: 120, cap: 40000, res: [8000, 8000, 8000, 8000], last: now };
    nn++;
  }
}
function expandWorld() {
  var oldR = S.mapR || 20; if (oldR >= MAP_R) return;
  var home = S.villages[0];
  populateWorld(seeded(S.seed + 77), home.x, home.y, oldR, S.now);
  S.mapR = MAP_R;
}
function newGame(peopleId, playerName, villageName, now) {
  now = now || Date.now();
  S = { v: 1, fresh2: true, seed: Math.floor(Math.random() * 1e9), created: now, now: now, people: peopleId, player: playerName || 'Player', nextId: 0,
    villages: [], tiles: {}, moves: [], events: [], reports: [], v14: 1, patrolLists: [], adventures: [], honour: 0, morale: MORALE_START, shards: 0, dsBands: 0, claims: {}, v13: 1, won: null,
    protectionEnd: now + PROTECTION_HOURS * HOUR, intel: {}, endgame: null, nextAshen: null,
    settings: { barterRaids: false, endgamePop: 8500, endgameDays: 30, v2: true }, relics: [], stats: {}, quests: {}, gold: 100, bonus: [0, 0, 0, 0] };
  var rng = seeded(S.seed);
  var sx = Math.floor(rng() * 7) - 3, sy = Math.floor(rng() * 7) - 3;
  var vill = makeVillage(sx, sy, villageName || (playerName ? playerName + "'s village" : 'Capital'), null);
  vill.last = now; vill.founded = now;
  vill.b[39] = { id: 'musterField', lvl: 1 };
  S.champion = { vid: vill.id, alive: true, status: 'home', health: 100, xp: 0, level: 0, free: 0, pts: { str: 4, off: 0, def: 0, res: 0, regen: 0 }, resType: 'all', items: { dressing: 5, snare: 0, orders: 0, kit: 0, manual: 0 }, bag: [], eq: { horse: { id: nid(), k: 'horse', tier: 1 } }, last: now, reviveEnd: null };
  populateWorld(rng, sx, sy, -1, now);
  S.mapR = MAP_R;
  addEvent({ t: now + TICK, type: 'tick' });
  S.ctPosted = 0; postContract(vill); postContract(vill); postContract(vill);
  report({ kind: 'info', color: 'b', title: 'Welcome, ' + S.player, notes: ['Beginner protection lasts ' + PROTECTION_HOURS + ' hours. Build up your fields, explore the map and raid the wildlands.', 'The game runs in real time at 3x speed and keeps going while the page is closed.'] });
  S.guide = { c: [], done: false };
  S.chronicle = [];
  chron(S.player + ' of ' + PEOPLES[S.people].name.replace(/^The /, 'the ') + ' founded ' + vill.name + '. Here begins the chronicle.');
  return S;
}

if (typeof module !== 'undefined') module.exports = { get S() { return S; }, set S(x) { S = x; } };

// ---------- Dec 13: code names renamed (own names everywhere); saves from before are converted once ----------
var RENAME_V14 = {"farmlist":"patrolList","ANIMALS":"MONSTERS","ART_PART":"RELIC_PART","ART_SCOPE":"RELIC_SCOPE","ART_STR":"RELIC_STR","ART_TYPES":"RELIC_TYPES","ART_VAULT":"RELIC_VAULT","CELEBRATIONS":"FEAST_KINDS","CP_NEEDED":"RENOWN_NEEDED","CRANNY_CAP":"CELLAR_CAP","GOLD_NPC":"GOLD_BARTER","HERO_MAX_LEVEL":"CHAMPION_MAX_LEVEL","Hero":"Champion","NATAR_UNITS":"ASHEN_UNITS","NPC":"BARTER","NPCs":"BARTERs","Natar":"Ashen","Natars":"Ashen","OASIS_TYPES":"WILD_TYPES","TRIBES":"PEOPLES","TRIBE_COL":"PEOPLE_COL","Wonder":"Dawnspire","a1":"mo1","a10":"mo10","a2":"mo2","a3":"mo3","a4":"mo4","a5":"mo5","a6":"mo6","a7":"mo7","a8":"mo8","a9":"mo9","academy":"loreHall","addOases":"addWilds","animal":"monster","animalBounty":"monsterBounty","animalCap":"monsterCap","animalPower":"monsterPower","animals":"monsters","artActive":"relicActive","artApplies":"relicApplies","artEffectText":"relicEffectText","artGem":"relicGem","artGuide":"relicGuide","artHas":"relicHas","artName":"relicName","artPower":"relicPower","artVal":"relicVal","artValAny":"relicValAny","artefacts":"relics","artifacts":"relics","arts":"relicsTab","celebNpc":"feastBarter","celebrate":"feastrate","celebration":"feast","celebrationPanel":"feastPanel","cityWall":"rampartWall","cp":"renown","cpr":"renownDay","cranny":"cellar","crannyCap":"cellarCap","cropOases":"cropWilds","culture":"renown","curTribe":"curPeople","drawAnimal":"drawMonster","earthWall":"dykeWall","ensureHero":"ensureChampion","farmListOf":"patrolListOf","farmLists":"patrolLists","g1":"ew1","g10":"ew10","g2":"ew2","g3":"ew3","g4":"ew4","g5":"ew5","g6":"ew6","g7":"ew7","g8":"ew8","g9":"ew9","gauls":"eldwood","greatWarehouse":"greatStore","hasHero":"hasChampion","heldArtifact":"heldRelic","hero":"champion","heroAlive":"championAlive","heroAt":"championAt","heroBackAt":"championBackAt","heroDefSide":"championDefSide","heroDies":"championDies","heroDmg":"championDmg","heroDoing":"championDoing","heroHere":"championHere","heroHit":"championHit","heroHome":"championHome","heroMansion":"champHall","heroMove":"championMove","heroRegen":"championRegen","heroRevive":"championRevive","heroRewardMul":"championRewardMul","heroSide":"championSide","heroSpeed":"championSpeed","heroStrength":"championStrength","heroSvg":"championSvg","heroUpkeep":"championUpkeep","heroWeapon":"championWeapon","heroXp":"championXp","heroart":"championart","herohead":"championhead","isWonderJob":"isDawnspireJob","launchNatar":"launchAshen","marketplace":"marketSquare","modalNpcTrain":"modalBarterTrain","n1":"ax1","n2":"ax2","n3":"ax3","n4":"ax4","n5":"ax5","n6":"ax6","n7":"ax7","n8":"ax8","n9":"ax9","natar":"ashen","natar0":"ashen0","natarArrive":"ashenArrive","natarFinal":"ashenFinal","natarNearest":"ashenNearest","natarSources":"ashenSources","natarT":"ashenT","natarWave":"ashenWave","natarWaveUnits":"ashenWaveUnits","natars":"ashen","nextNatar":"nextAshen","notTribe":"notPeople","npc":"barter","npcBtn":"barterBtn","npcCovers":"barterCovers","npcFor":"barterFor","npcLeft":"barterLeft","npcRaids":"barterRaids","npcTargetFor":"barterTargetFor","npcTrade":"barterTrade","npcTrainMax":"barterTrainMax","npcTrainTarget":"barterTrainTarget","npccost":"bartercost","npcdot":"barterdot","npceven":"bartereven","npcman":"barterman","npcmax":"bartermax","npcmode":"bartermode","npcn":"bartern","npcnewb":"barternewb","npcprio":"barterprio","npcredeem":"barterredeem","npcres":"barterres","npcslider":"barterslider","npcsmith":"bartersmith","npctr":"bartertr","npctrain":"bartertrain","npcunit":"barterunit","npcup":"barterup","oases":"wilds","oasesOwned":"wildsOwned","oasis":"wild","oasisBadge":"wildBadge","oasisBonus":"wildBonus","oasisCleared":"wildCleared","oasisFinder":"wildFinder","oasisPanel":"wildPanel","oasisSlots":"wildSlots","oasisV2":"wildV2","oasishead":"wildhead","oasisx":"wildx","palace":"throneKeep","palisade":"thornWall","pickAnimal":"pickMonster","r1":"hm1","r10":"hm10","r2":"hm2","r3":"hm3","r4":"hm4","r5":"hm5","r6":"hm6","r7":"hm7","r8":"hm8","r9":"hm9","rally":"musterField","regenAnimals":"regenMonsters","residence":"manor","reviveNpc":"reviveBarter","romans":"highmarch","sZJ1srNhGN74HOLL612U1Q1G2BR0Jwufw2H26jZmrODGCu0ltS1e1Rge9iLACLM2F08L3uggBZN740siVsNP6vAEw0cGKnEmkOsnpcNwVwwG7lQJTjS82":"sZJ1srNhGN74HOLL612U1Q1G2BR0Jwufw2H26jZmrODGCu0ltS1e1Rge9iLACLM2F08L3uggBZN740siVsNP6vAEw0cGKnEmkOsbarterNwVwwG7lQJTjS82","sendFarmList":"sendPatrolList","shero":"schampion","sidehero":"sidechampion","smithy":"forgeHall","startCelebration":"startFeast","t1":"sb1","t10":"sb10","t2":"sb2","t3":"sb3","t4":"sb4","t5":"sb5","t6":"sb6","t7":"sb7","t8":"sb8","t9":"sb9","teutons":"stoneborn","townhall":"mootHall","treasury":"relicVault","tribe":"people","tribeId":"peopleId","tribes":"peoples","updateHero":"updateChampion","viewArts":"viewRelics","viewHero":"viewChampion","wakeArtifact":"wakeRelic","wantNatar":"wantAshen","withHero":"withChampion","wonder":"dawnspire","ww":"spire","wwMax":"spireMax","wwOnly":"spireOnly"};
function renameSave(o) {
  if (!o || o.v14) return o;
  var R = RENAME_V14, map = function (x) { return typeof x === 'string' && Object.prototype.hasOwnProperty.call(R, x) ? R[x] : x; };
  var walk = function (x) {
    if (Array.isArray(x)) return x.map(walk);
    if (x && typeof x === 'object') { var y = {}; for (var k in x) y[map(k)] = walk(x[k]); return y; }
    return map(x);
  };
  var keepNames = o.villages ? o.villages.map(function (v) { return v.name; }) : [], keepPlayer = o.player;
  var n = walk(o); n.v14 = 1;
  if (n.villages) n.villages.forEach(function (v, i) { v.name = keepNames[i]; });
  n.player = keepPlayer;
  return n;
}
function migrate() {
  if (!S.ctV) { // Dec 12: adventures became Contracts on each village's Notice Board; the champion starts mounted
    S.ctV = 1; S.ctPosted = Math.max(S.ctPosted || 0, (S.champion && S.champion.fixedAdv) || 0);
    S.adventures = (S.adventures || []).filter(function (c) { return c.vid; });
    if (S.champion) giveStartMount();
  }
  if (!S.wildV2) { // wilds start empty and only produce after their first monsters are cleared
    S.wildV2 = true;
    for (var ok in S.tiles) { var ot = S.tiles[ok]; if (ot.t !== 'wild' || ot.owner) continue; if (sumUnits(ot.an || {})) { ot.cleared = false; ot.res = [0, 0, 0, 0]; } else ot.cleared = true; ot.last = S.now; }
  }
  if (!S.stats) S.stats = {};
  if (S.champion && S.champion.skills) delete S.champion.skills; // old per-game skills (1 point per 5 levels) are replaced by the legacy tree
  leg(); legacyCatchUp(); loreOwn();
  if (!S.chronicle) S.chronicle = [{ t: S.created || S.now, text: 'Here begins the chronicle of ' + S.player + ' of ' + PEOPLES[S.people].name.replace(/^The /, 'the ') + '.' }];
  expandWorld();
  if (S.gold == null) S.gold = 100;
  if (!S.bonus) S.bonus = [0, 0, 0, 0];
  if (!S.settings.goldMode) S.settings.goldMode = 1;
  if (!S.quests) S.quests = {};
  if (!S.qv2) { var v0 = S.villages[0]; Object.keys(VILLAGE_Q).forEach(function (id) { if (S.quests[id] != null) { S.quests[v0.id + ':' + id] = S.quests[id]; delete S.quests[id]; } }); S.qv2 = true; }
  ensureDaily();
  if (!S.intel) S.intel = {};
  if (!S.relics) S.relics = [];
  if (S.settings.artPop == null) S.settings.artPop = 800;
  if (!S.settings.v2) { S.settings.v2 = true; if (S.settings.endgamePop === 2000 && !S.endgame) S.settings.endgamePop = 8500; if (S.settings.artPop === 800 && !S.artReleased) S.settings.artPop = 2000; }
  if (S.settings.artDays == null) S.settings.artDays = 10;
  if (S.champion && !S.it16) migrateItems16();
  ensureChampion();
  S.patrolLists.forEach(function (fl) { if (!fl.secs) fl.secs = (fl.every || 15) * 60; });
  if (!S.b26) migrateBuildings26();
  if (!S.guide) migrateGuide();
  if (!S.v13) migrate13();
}
// Dec 16 (Efraim): new champion items. Old items turn into the nearest new one at the same tier.
var OLD_ITEM16 = { helmXp: 'kJournal', helmRegen: 'arGambeson', helmMerc: 'kLaurel', helmKnight: 'kLaurel', bodyRegen: 'arGambeson', bodyPlate: 'arPlate', bodyScale: 'arBrig',
  leftMap: 'clRider', leftPennant: 'clSurvey', leftShield: 'arPlate', leftHorn: 'wHeavy', shoeRegen: 'arGambeson', shoeSpurs: 'clRider' };
var OLD_WPN16 = { hm1: 'wBlade', hm2: 'wPole', hm3: 'wBlade', hm5: 'wPole', hm6: 'wBlade', sb1: 'wHeavy', sb2: 'wPole', sb3: 'wHeavy', sb5: 'wPole', sb6: 'wHeavy', ew1: 'wPole', ew2: 'wPole', ew4: 'wHunt', ew5: 'wHunt', ew6: 'wPole' };
var OLD_CONS16 = { ointment: 'dressing', cage: 'snare', scroll: 'orders', bucket: 'kit', book: 'manual' };
function migrateItems16() {
  S.it16 = 1; var h = S.champion; h.items = h.items || {}; h.bag = h.bag || []; var oldEq = h.eq || {};
  var conv = function (it) { if (!it) return null; if (ITEMS[it.k]) return it; var k = it.k === 'weapon' ? (OLD_WPN16[it.uid] || 'wBlade') : OLD_ITEM16[it.k]; if (!k) return null; return { id: it.id || nid(), k: k, tier: it.tier || 1 }; };
  h.bag = h.bag.map(conv).filter(Boolean);
  h.eq = {};
  ['horse', 'right', 'body', 'left', 'helmet', 'shoes', 'weapon', 'armour', 'cloak', 'keep1', 'keep2'].forEach(function (s) {
    var it = conv(oldEq[s]); if (!it) return;
    var slot = ITEMS[it.k].slot;
    if (slot === 'keep') { slot = !h.eq.keep1 ? 'keep1' : !h.eq.keep2 && h.eq.keep1.k !== it.k ? 'keep2' : null; }
    else if (h.eq[slot]) slot = null;
    if (slot) h.eq[slot] = it; else h.bag.push(it);
  });
  for (var o in OLD_CONS16) if (h.items[o] != null) { var n2 = OLD_CONS16[o]; h.items[n2] = (h.items[n2] || 0) + (o === 'scroll' ? Math.floor(h.items[o] / 8) : h.items[o]); delete h.items[o]; }
}
// Dec 13: renown -> Honour, feasts -> morale, relics in parts, Dawn Shards, empire Notice Board, banners, outposts, settler wagons
var OLD_RELIC = { boots: 'horn', trainer: 'drum', storage: 'storage' };
function migrate13() {
  S.v13 = 1;
  var notes = [];
  // Honour: keep the progress toward the next village as a share of the next Charter
  var n = S.villages.length, need = (typeof RENOWN_NEEDED !== 'undefined' && RENOWN_NEEDED[n + 1]) || 0, prev = (typeof RENOWN_NEEDED !== 'undefined' && RENOWN_NEEDED[n]) || 0, renown = S.renown || 0;
  S.honour = need > prev ? Math.max(0, Math.min(1, (renown - prev) / (need - prev))) * charterBase(n + 1) : 0;
  S.honour = Math.round(S.honour); delete S.renown;
  notes.push('Renown is now Honour, shown on the champion page. Your progress toward the next village became ' + fmt4(S.honour) + ' Honour; a Charter for village ' + (n + 1) + ' costs ' + fmt4(charterCost()) + '.');
  if (S.morale == null) S.morale = MORALE_START;
  S.villages.forEach(function (v) { if (v.feast) { v.feast.morale = 0; delete v.feast.renown; delete v.feast.paid; } });
  // relics: the old ones turn into the new set (same size = same number of parts); unheld ones and Ashen relic vaults are gone
  var keep = [], seen = {};
  (S.relics || []).forEach(function (a) {
    if (!a.vid) return;
    var parts = a.size === 'unique' ? 3 : a.size === 'large' ? 2 : 1, t = OLD_RELIC[a.type];
    if (!t || seen[t]) t = Object.keys(RELIC_TYPES).filter(function (k) { return !seen[k]; })[0];
    if (!t || seen[t]) return; seen[t] = 1;
    var na = { id: a.id, type: t, parts: parts, vid: a.vid }, v = vById(a.vid); if (v && vaultTier(v) < 1) na.vid = null;
    keep.push(na); notes.push('Your ' + (a.size || '') + ' relic became the ' + relicName(na) + '.');
  });
  S.relics = keep; delete S.artReleased;
  // Dawnspire: construction plans became shards
  var lvl = 0; S.villages.forEach(function (v) { lvl = Math.max(lvl, bLevel(v, 'dawnspire')); });
  S.dsBands = Math.ceil(lvl / 10); S.shards = Math.max(0, (S.plans || 0) * 5 - S.dsBands); delete S.plans;
  if (S.endgame) delete S.endgame.plans;
  for (var k in S.tiles) { var t = S.tiles[k]; if (t.t === 'art' || t.t === 'plan') delete S.tiles[k]; }
  S.claims = S.claims || {};
  // banners replace loyalty
  for (var k2 in S.tiles) delete S.tiles[k2].loyalty;
  // settler wagons: every 3 old settlers became one wagon
  var sid = myUnits()[9].id;
  S.villages.forEach(function (v) { if (v.units[sid]) { var w = Math.floor(v.units[sid] / 3); v.units[sid] = w; cleanUnits(v.units); } });
  S.moves.forEach(function (m) { if (m.owner === 'p' && m.units && m.units[sid]) m.units[sid] = Math.max(1, Math.floor(m.units[sid] / 3)); });
  // one Champion's Hall per empire: the highest stays
  var halls = []; S.villages.forEach(function (v) { for (var s in v.b) if (v.b[s].id === 'champHall') halls.push({ v: v, s: s, l: v.b[s].lvl }); });
  halls.sort(function (a, b) { return b.l - a.l; });
  halls.slice(1).forEach(function (h) { delete h.v.b[h.s]; h.v.queue = h.v.queue.filter(function (q) { return !(q.kind === 'b' && q.slot == h.s); }); });
  if (halls.length > 1) notes.push('Only one Champion\'s Hall is allowed now: the one in ' + halls[0].v.name + ' stays.');
  // the Notice Board is one board for the whole empire
  var emp = S.adventures.filter(function (c) { return !c.hall && !c.claim; });
  emp.forEach(function (c) { if (!c.d) c.d = Math.max(1, Math.round(dist((vById(c.vid) || S.villages[0]).x, (vById(c.vid) || S.villages[0]).y, c.x, c.y))); if (!c.rar) c.rar = 'common'; if (!c.rolls) { var nc = ctMake(vById(c.vid) || S.villages[0], c.type, c.x, c.y, c.danger, c.tier, 'common'); c.rolls = nc.rolls; } delete c.rew; });
  S.adventures = S.adventures.filter(function (c) { return c.hall || c.claim || emp.indexOf(c) < ctSlots(); });
  S.villages.forEach(function (v) { delete v.ctNext; });
  if (S.settings) { delete S.settings.artPop; delete S.settings.artDays; }
  report({ kind: 'info', color: 'b', title: 'Aldvaren has changed', notes: notes.concat(['Feasts now raise morale (up to 200). Relics are found in parts on Legendary contracts and work while morale is above 150.', 'A chief now plants a banner that must be held to take a village. Wildlands get outposts instead of being annexed.']) });
}
// #26: old buildings that no longer exist are removed; the five production boosters become one Workfolk Lodge
function migrateBuildings26() {
  S.b26 = true;
  var prodIds = { sawmill: 1, brickyard: 1, ironFoundry: 1, grainMill: 1, bakery: 1 };
  S.villages.forEach(function (v) {
    var sum = 0, freeSlot = null, gone = {};
    for (var s in v.b) {
      var b = v.b[s];
      if (BUILD[b.id]) continue;
      if (prodIds[b.id]) sum += b.lvl;
      if (b.id === 'trapper' && S.people === 'eldwood' && !Object.keys(v.b).some(function (k) { return v.b[k].id === 'heartTree'; })) { v.b[s] = { id: 'heartTree', lvl: Math.min(10, Math.ceil(b.lvl / 2)) }; continue; }
      delete v.b[s]; gone[s] = 1; if (freeSlot == null && +s >= 19 && +s <= 38) freeSlot = +s;
    }
    if (S.people === 'eldwood') for (var s2 in v.b) if (v.b[s2].id === 'cellar') { delete v.b[s2]; gone[s2] = 1; if (freeSlot == null) freeSlot = +s2; }
    if (sum > 0 && freeSlot != null) v.b[freeSlot] = { id: 'lodge', lvl: Math.min(10, Math.round(sum / 2.5)) };
    v.queue = v.queue.filter(function (q) { return q.kind !== 'b' || !gone[q.slot]; });
    v.train.forEach(function (q) { if (q.lane === 'greatBarracks') q.lane = 'barracks'; if (q.lane === 'greatStable') q.lane = 'stable'; });
  });
  S.mead = 0;
}

// ---------- quests ----------
function stat(k, n) { if (!S.stats) S.stats = {}; S.stats[k] = (S.stats[k] || 0) + (n || 0); }
function st(k) { return (S.stats && S.stats[k]) || 0; }
function maxB(id) { var m = 0; S.villages.forEach(function (v) { m = Math.max(m, bLevel(v, id)); }); return m; }
function wallLvl() { var m = 0; S.villages.forEach(function (v) { m = Math.max(m, bLevel(v, people().wall)); }); return m; }
function totalProd() { var t = 0; S.villages.forEach(function (v) { var g = production(v).gross; t += g[0] + g[1] + g[2] + g[3]; }); return Math.round(t); }
function armySize() { var n = 0; S.villages.forEach(function (v) { var o = ownedUnits(v); for (var k in o) if (UNIT[k].people === S.people) n += o[k]; }); return Math.floor(n); }
function eachTypeAt() { var v = S.villages[0]; return Math.min(fieldMaxLevel(v, 0), fieldMaxLevel(v, 1), fieldMaxLevel(v, 2), fieldMaxLevel(v, 3)); }
function allFieldsMin() { var v = S.villages[0]; return Math.min.apply(null, v.f); }
function R4(a) { return [a, a, a, a]; }
// series: steps are targets; reward(i) for step i
var QUESTS = [
  { id: 'fields', cat: 'Economy', t: function (n) { return 'All fields to level ' + n; }, steps: [1, 2, 3, 5, 7, 10], val: allFieldsMin, rew: function (i) { return { res: R4([150, 300, 600, 1500, 4000, 12000][i]) }; } },
  { id: 'eachtype', cat: 'Economy', t: function (n) { return 'A field of every resource at level ' + n; }, steps: [2, 5, 8, 10], val: eachTypeAt, rew: function (i) { return { res: R4([200, 900, 3000, 6000][i]) }; } },
  { id: 'prod', cat: 'Economy', t: function (n) { return 'Produce ' + n.toLocaleString('en-US') + ' resources per hour in total'; }, steps: [500, 1500, 4000, 10000, 25000, 60000], val: totalProd, rew: function (i) { return { res: R4([300, 900, 2500, 6000, 15000, 40000][i]) }; } },
  { id: 'wh', cat: 'Economy', t: function (n) { return 'Storehouse to level ' + n; }, steps: [1, 3, 7, 12, 20], val: function () { return maxB('warehouse'); }, rew: function (i) { return { res: R4([100, 300, 900, 2500, 9000][i]) }; } },
  { id: 'gr', cat: 'Economy', t: function (n) { return 'Granary to level ' + n; }, steps: [1, 3, 7, 12, 20], val: function () { return maxB('granary'); }, rew: function (i) { return { res: R4([100, 300, 900, 2500, 9000][i]) }; } },
  { id: 'cellar', cat: 'Economy', t: function (n) { return (S.people === 'eldwood' ? 'Heart Tree' : 'Hidden cellar') + ' to level ' + n; }, steps: [1, 5, 10], val: function () { return Math.max(maxB('cellar'), maxB('heartTree')); }, rew: function (i) { return { res: R4([80, 400, 1200][i]) }; } },
  { id: 'market', cat: 'Economy', t: function (n) { return 'Market to level ' + n; }, steps: [1, 10, 20], val: function () { return maxB('marketSquare'); }, rew: function (i) { return { res: R4([300, 2500, 10000][i]) }; } },
  { id: 'mill', cat: 'Economy', t: function (n) { return 'Workfolk Lodge to level ' + n; }, steps: [1, 5], val: function () { return maxB('lodge'); }, rew: function (i) { return { res: R4([500, 3000][i]) }; } },
  { id: 'pop', cat: 'Economy', t: function (n) { return 'Reach ' + n.toLocaleString('en-US') + ' population'; }, steps: [50, 150, 400, 1000, 2500, 5000], val: totalPop, rew: function (i) { return { res: R4([200, 600, 2000, 6000, 15000, 40000][i]) }; } },
  { id: 'main', cat: 'Buildings', t: function (n) { return 'Great Hall to level ' + n; }, steps: [3, 5, 10, 15, 20], val: function () { return maxB('main'); }, rew: function (i) { return { res: R4([200, 600, 2500, 6000, 15000][i]) }; } },
  { id: 'musterField', cat: 'Buildings', t: function (n) { return 'Muster Field to level ' + n; }, steps: [1, 10, 20], val: function () { return maxB('musterField'); }, rew: function (i) { return { res: R4([150, 2000, 8000][i]) }; } },
  { id: 'wall', cat: 'Buildings', t: function (n) { return 'Wall to level ' + n; }, steps: [1, 5, 10, 20], val: wallLvl, rew: function (i) { return { res: R4([150, 800, 3000, 10000][i]) }; } },
  { id: 'resi', cat: 'Buildings', t: function (n) { return 'Manor or Throne Keep to level ' + n; }, steps: [1, 10, 20], val: function () { return Math.max(maxB('manor'), maxB('throneKeep')); }, rew: function (i) { return { res: R4([500, 4000, 15000][i]) }; } },
  { id: 'th', cat: 'Buildings', t: function (n) { return 'Moot Hall to level ' + n; }, steps: [1, 10], val: function () { return maxB('mootHall'); }, rew: function (i) { return { res: R4([1500, 8000][i]) }; } },
  { id: 'relicVault', cat: 'Buildings', t: function (n) { return 'Relic Vault to level ' + n; }, steps: [1, 10, 20], val: function () { return maxB('relicVault'); }, rew: function (i) { return { res: R4([1500, 6000, 20000][i]) }; } },
  { id: 'barracks', cat: 'Military', t: function (n) { return 'Barracks to level ' + n; }, steps: [1, 5, 10, 20], val: function () { return maxB('barracks'); }, rew: function (i) { return { res: R4([250, 1000, 3000, 10000][i]) }; } },
  { id: 'loreHall', cat: 'Military', t: function (n) { return 'Hall of Lore to level ' + n; }, steps: [1, 10, 20], val: function () { return maxB('loreHall'); }, rew: function (i) { return { res: R4([300, 3000, 10000][i]) }; } },
  { id: 'stable', cat: 'Military', t: function (n) { return 'Stables to level ' + n; }, steps: [1, 10, 20], val: function () { return maxB('stable'); }, rew: function (i) { return { res: R4([600, 4000, 12000][i]) }; } },
  { id: 'workshop', cat: 'Military', t: function (n) { return 'Siege Yard to level ' + n; }, steps: [1, 10], val: function () { return maxB('workshop'); }, rew: function (i) { return { res: R4([1500, 6000][i]) }; } },
  { id: 'research', cat: 'Military', t: function (n) { return 'Research ' + n + ' troop type' + (n > 1 ? 's' : ''); }, steps: [1, 3, 6, 8], val: function () { var m = 0; S.villages.forEach(function (v) { m = Math.max(m, v.research.length); }); return m; }, rew: function (i) { return { res: R4([300, 1200, 4000, 8000][i]) }; } },
  { id: 'smith', cat: 'Military', t: function (n) { return 'Upgrade a troop type to forge level ' + n; }, steps: [1, 5, 10, 20], val: function () { var m = 0; S.villages.forEach(function (v) { for (var k in v.smith) m = Math.max(m, v.smith[k]); }); return m; }, rew: function (i) { return { res: R4([300, 1500, 5000, 15000][i]) }; } },
  { id: 'army', cat: 'Military', t: function (n) { return 'Command an army of ' + n.toLocaleString('en-US') + ' troops'; }, steps: [10, 50, 200, 1000, 5000, 20000], val: armySize, rew: function (i) { return { res: R4([200, 500, 1500, 5000, 15000, 40000][i]) }; } },
  { id: 'raids', cat: 'Military', t: function (n) { return 'Send ' + n.toLocaleString('en-US') + (n > 1 ? ' raids or attacks' : ' raid or attack'); }, steps: [1, 10, 100, 500, 2000, 10000], val: function () { return st('raids'); }, rew: function (i) { return { res: R4([150, 500, 2000, 6000, 15000, 40000][i]) }; } },
  { id: 'loot', cat: 'Military', t: function (n) { return 'Bring home ' + n.toLocaleString('en-US') + ' resources from raids'; }, steps: [1000, 10000, 100000, 500000, 2000000], val: function () { return st('loot'); }, rew: function (i) { return { res: R4([300, 1500, 8000, 25000, 60000][i]) }; } },
  { id: 'monsters', cat: 'Military', t: function (n) { return 'Defeat ' + n.toLocaleString('en-US') + ' wildland monsters'; }, steps: [1, 25, 200, 1000], val: function () { return st('monsters'); }, rew: function (i) { return { res: R4([200, 1000, 5000, 15000][i]), items: { cage: [2, 5, 10, 20][i] } }; } },
  { id: 'scout', cat: 'Military', t: function (n) { return 'Send ' + n + ' scouting mission' + (n > 1 ? 's' : ''); }, steps: [1, 10, 50], val: function () { return st('scouts'); }, rew: function (i) { return { res: R4([200, 1000, 4000][i]) }; } },
  { id: 'hmansion', cat: 'Champion', t: function (n) { return "Champion's Hall to level " + n; }, steps: [1, 10, 15, 20], val: function () { return maxB('champHall'); }, rew: function (i) { return { res: R4([300, 3000, 6000, 12000][i]) }; } },
  { id: 'points', cat: 'Champion', t: function () { return 'Spend your champion\'s attribute points'; }, steps: [1], val: function () { var p = S.champion.pts; return p.str + p.off + p.def + p.res > 0 ? 1 : 0; }, rew: function () { return { items: { ointment: 15 }, xp: 20 }; } },
  { id: 'adv', cat: 'Champion', t: function (n) { return 'Complete ' + n + ' contract' + (n > 1 ? 's' : ''); }, steps: [1, 5, 20, 50, 100], val: function () { return st('adventures'); }, rew: function (i) { return { res: R4([200, 800, 3000, 8000, 20000][i]), items: { ointment: [10, 20, 40, 60, 100][i] }, item: i >= 2 }; } },
  { id: 'hlevel', cat: 'Champion', t: function (n) { return 'Champion reaches level ' + n; }, steps: [3, 10, 20, 40], val: function () { return S.champion.level; }, rew: function (i) { return { items: { scroll: [5, 10, 20, 40][i], bucket: i >= 1 ? 1 : 0 }, item: i >= 1 }; } },
  { id: 'equip', cat: 'Champion', t: function (n) { return 'Equip ' + n + ' item' + (n > 1 ? 's' : ''); }, steps: [1, 3, 6], val: function () { var n = 0; for (var k in S.champion.eq) if (S.champion.eq[k]) n++; return n; }, rew: function (i) { return { res: R4([500, 2000, 8000][i]), items: { book: i === 2 ? 1 : 0 } }; } },
  { id: 'wild', cat: 'Expansion', t: function (n) { return 'Build ' + n + ' outpost' + (n > 1 ? 's' : ''); }, steps: [1, 3, 6], val: function () { var n = 0; S.villages.forEach(function (v) { n += wildsOwned(v); }); return n; }, rew: function (i) { return { res: R4([1000, 5000, 12000][i]) }; } },
  { id: 'hon', cat: 'Expansion', t: function (n) { return 'Earn ' + n.toLocaleString('en-US') + ' Honour in all'; }, steps: [300, 2000, 10000, 50000, 200000], val: function () { return st('honour'); }, rew: function (i) { return { res: R4([1000, 4000, 12000, 30000, 60000][i]) }; } },
  { id: 'feasts', cat: 'Expansion', t: function (n) { return 'Hold ' + n + ' feast' + (n > 1 ? 's' : ''); }, steps: [1, 5, 20, 60], val: function () { var n = 0; S.villages.forEach(function (v) { n += v.feasts || 0; }); return n; }, rew: function (i) { return { res: R4([800, 3000, 10000, 25000][i]) }; } },
  { id: 'vill', cat: 'Expansion', t: function (n) { return 'Rule ' + n + ' villages'; }, steps: [2, 3, 5, 8, 12], val: function () { return S.villages.length; }, rew: function (i) { return { res: R4([2000, 5000, 12000, 25000, 50000][i]) }; } },
  { id: 'conquer', cat: 'Expansion', t: function (n) { return 'Conquer ' + n + ' village' + (n > 1 ? 's' : ''); }, steps: [1, 3], val: function () { return st('conquered'); }, rew: function (i) { return { res: R4([8000, 25000][i]) }; } },
  { id: 'patrolList', cat: 'Expansion', t: function (n) { return 'A patrol with ' + n + ' targets'; }, steps: [3, 10, 30], val: function () { var m = 0; S.patrolLists.forEach(function (f) { m = Math.max(m, f.entries.length); }); return m; }, rew: function (i) { return { res: R4([300, 1500, 5000][i]) }; } },
  { id: 'autofarm', cat: 'Expansion', t: function () { return 'Turn on auto-send for a patrol'; }, steps: [1], val: function () { return S.patrolLists.some(function (f) { return f.auto; }) ? 1 : 0; }, rew: function () { return { res: R4(500) }; } },
  { id: 'art', cat: 'Expansion', t: function (n) { return 'Find ' + n + ' relic part' + (n > 1 ? 's' : ''); }, steps: [1, 3, 8, 16, 24], val: function () { var n = 0; (S.relics || []).forEach(function (a) { if (RELIC_TYPES[a.type]) n += a.parts || 1; }); return n; }, rew: function (i) { return { res: R4([10000, 20000, 40000, 60000, 100000][i]), item: true }; } },
  { id: 'plans', cat: 'Expansion', t: function (n) { return 'Find ' + n + ' Dawn Shard' + (n > 1 ? 's' : ''); }, steps: [1, 5, 10], val: function () { return st('shards'); }, rew: function (i) { return { res: R4([30000, 60000, 100000][i]) }; } },
  { id: 'spire', cat: 'Expansion', t: function (n) { return 'Dawnspire to level ' + n; }, steps: [1, 25, 50, 75, 100], val: function () { return maxB('dawnspire'); }, rew: function (i) { return { res: R4([50000, 100000, 150000, 200000, 0][i]) }; } }
];

// ---------- #58 Road to a second village: one guide per realm, in the order a strong player builds ----------
// build 2026-12-11-02 (Efraim): only the capital has the guide; it shows the next 5 steps at once (5 build slots), any of them can be claimed
// when done, and the guide disappears for good once the last step is claimed. Steps are tuned so the capital makes ~250 renown a day by
// the end: one day of renown + one small feast (= one day of the village) reaches the 500 needed for village 2.
// Resource rewards = 55% of what a step costs; "Collect 500 renown" and "Train 3 settlers" give a champion item + experience only.
// Dec 14 free fields: the first four field steps teach empty patches and kobolds (same indexes, so old saves keep their ticks)
var ROAD_A = [['f',3,1],['each',1],['b','musterField',1],['clear',1],['patch',8],['b','warehouse',1],['b','granary',1],['b','main',3],['fall',2],['b','barracks',1],['b','warehouse',3],['b','granary',3],['b','main',5],['each',4],['b','cellar',3],['b','barracks',3],['b','loreHall',1],['b','marketSquare',1],['pop',100],['b','main',6],['b','manor',1],['b','marketSquare',3],['ct',3],['b','mootHall',1],['fall',3],['b','manor',3],['b','manor',7],['pop',200],['b','manor',10],['fall',4],['b','main',7],['b','loreHall',3],['b','mootHall',3],['ct',6],['feast',1],['hon',500],['settlers',1],['claim',1]];
var ROAD_HON = 6; // Honour for every guide step (Dec 13)
// the capital chain as it was until build 2026-12-11-01 (one step at a time, index in v.road); used to carry old saves over
var ROAD_OLD = [['f',0,2],['f',3,2],['b','musterField',1],['f',1,2],['f',2,2],['b','warehouse',1],['b','granary',1],['b','main',3],['fall',2],['b','barracks',1],['b','warehouse',3],['b','granary',3],['b','main',5],['each',4],['b','cellar',3],['b','barracks',3],['b','loreHall',1],['b','marketSquare',1],['pop',100],['b','main',6],['b','manor',1],['b','marketSquare',3],['renownDay',150],['b','mootHall',1],['fall',3],['b','manor',3],['feast',1],['b','manor',7],['pop',200],['b','manor',10],['fall',4],['renownDay',300],['settlers',3],['vill',2]];
var ROAD_FIXED = { pop: 1500, ct: 2000, clear: 400, patch: 400 };
var ROAD_ITEM = { hon: 1, settlers: 1 };
var ROAD_SHOW = 5;
function migrateGuide() {
  var v0 = S.villages[0], r = (v0 && v0.road) || 0, old = {};
  S.guide = { c: [], done: S.villages.length > 1 || r >= ROAD_OLD.length };
  for (var j = 0; j < r && j < ROAD_OLD.length; j++) old[JSON.stringify(ROAD_OLD[j])] = 1;
  if (!S.guide.done) ROAD_A.forEach(function (s, i) { if (old[JSON.stringify(s)]) S.guide.c.push(i); });
  S.villages.forEach(function (v) { delete v.road; });
}
function roadStepCost(list, i) {
  // cost of this step on top of what the earlier steps of the chain already built
  var f = {}, b = {}, all = 0, each = 0;
  var lvlF = function (t) { return f[t] || 0; };
  var c = 0, add = function (k, id, l) { var x = buildCost(k, id, l); c += x[0] + x[1] + x[2] + x[3]; };
  for (var j = 0; j <= i; j++) {
    var s = list[j]; c = 0;
    if (s[0] === 'b') { var id = s[1] === 'cellar' && S.people === 'eldwood' ? 'heartTree' : s[1]; for (var l = (b[id] || 0) + 1; l <= s[2]; l++) add('b', id, l); b[id] = Math.max(b[id] || 0, s[2]); }
    else if (s[0] === 'f') { for (var l2 = Math.max(lvlF(s[1]), all) + 1; l2 <= s[2]; l2++) add('f', s[1], l2); f[s[1]] = Math.max(lvlF(s[1]), s[2]); }
    else if (s[0] === 'fall') { var cnt = [4, 4, 4, 6]; for (var t = 0; t < 4; t++) for (var l3 = all + 1; l3 <= s[1]; l3++) { var bc = buildCost('f', t, l3); c += (bc[0] + bc[1] + bc[2] + bc[3]) * (l3 <= lvlF(t) ? cnt[t] - 1 : cnt[t]); } all = Math.max(all, s[1]); }
    else if (s[0] === 'each') { for (var t2 = 0; t2 < 4; t2++) for (var l4 = Math.max(lvlF(t2), all) + 1; l4 <= s[1]; l4++) add('f', t2, l4); for (var t3 = 0; t3 < 4; t3++) f[t3] = Math.max(lvlF(t3), s[1]); }
    else if (s[0] === 'feast') { c = FEAST_KINDS.small.cost.reduce(function (a, x) { return a + x; }, 0); }
    else if (s[0] === 'settlers') { c = myUnits()[9].cost.reduce(function (a, x) { return a + x; }, 0); }
  }
  return c;
}
// Efraim (Dec 11): a guide step that is also a step of a quest-book quest pays no resources (the quest already does), only experience
var GUIDE_DUP = { b: { main: 'main', musterField: 'musterField', warehouse: 'wh', granary: 'gr', cellar: 'cellar', marketSquare: 'market', manor: 'resi', mootHall: 'th', barracks: 'barracks', loreHall: 'loreHall' }, fall: 'fields', each: 'eachtype', pop: 'pop', hon: 'hon' };
function roadDupQuest(i) {
  var s = ROAD_A[i], id = s[0] === 'b' ? GUIDE_DUP.b[s[1]] : GUIDE_DUP[s[0]], target = s[0] === 'b' || s[0] === 'f' ? s[2] : s[1];
  var q = id && QUESTS.find(function (x) { return x.id === id; });
  return q && q.steps.indexOf(target) >= 0 ? q.id : null;
}
function roadReward(i) {
  var s = ROAD_A[i], xp = 10 + 4 * i, hon = ROAD_HON;
  if (ROAD_ITEM[s[0]]) return { item: true, xp: xp, honour: hon };
  if (roadDupQuest(i)) return { xp: xp, dup: true, honour: hon };
  var tot = ROAD_FIXED[s[0]] || Math.max(300, Math.round(roadStepCost(ROAD_A, i) * 0.55));
  return { res: R4(tot / 4), xp: xp, honour: hon };
}
function roadTitle(s) {
  var FN = ['Woodcutter', 'Clay Pit', 'Iron Mine', 'Grain Field'];
  switch (s[0]) {
    case 'b': return (s[1] === 'cellar' && S.people === 'eldwood' ? 'Heart Tree' : BUILD[s[1]].name) + ' to level ' + s[2];
    case 'f': return (s[1] === 2 ? 'An ' : 'A ') + FN[s[1]] + ' to level ' + s[2];
    case 'fall': return 'All fields to level ' + s[1];
    case 'each': return 'One field of each resource to level ' + s[1];
    case 'pop': return 'Village population ' + s[1];
    case 'ct': return 'Finish ' + s[1] + ' contracts';
    case 'feast': return 'Hold a small feast';
    case 'settlers': return 'Train a settler wagon';
    case 'claim': return 'Claim land for a new village';
    case 'vill': return 'Found your second village';
    case 'hon': return 'Earn ' + s[1] + ' Honour';
    case 'clear': return s[1] === 1 ? 'Clear a patch held by kobolds' : 'Clear ' + s[1] + ' patches held by kobolds';
    case 'patch': return 'Build on ' + s[1] + ' patches';
  }
  return '';
}
// a line of advice under the first guide steps (Dec 14 free fields)
var ROAD_SUB = {
  0: 'Your village starts with empty patches. Tap one and pick a Grain Field: grain feeds your people and troops, so never let it run out.',
  1: 'Build a Woodcutter, a Clay Pit and an Iron Mine. Every building needs timber, clay and iron.',
  3: 'Kobolds hold most of your patches. Tap one and send your champion: a strong champion beats them alone, and their hoard is yours.',
  4: 'A balanced start is about 4 of each building resource and 6 Grain Fields. You can change any patch to another type later, and it keeps its level.'
};
function roadValue(v, s) {
  switch (s[0]) {
    case 'b': return s[1] === 'cellar' ? Math.max(bLevel(v, 'cellar'), bLevel(v, 'heartTree')) : bLevel(v, s[1]);
    case 'f': return fieldMaxLevel(v, s[1]);
    case 'fall': return Math.min.apply(null, v.f);
    case 'each': return Math.min(fieldMaxLevel(v, 0), fieldMaxLevel(v, 1), fieldMaxLevel(v, 2), fieldMaxLevel(v, 3));
    case 'pop': return population(v);
    case 'ct': return st('adventures');
    case 'claim': return Object.keys(S.claims || {}).length + S.moves.filter(function (m) { return m.type === 'settle'; }).length + (S.villages.length > 1 ? 1 : 0);
    case 'feast': return (v.feasts || 0) + (v.feast ? 1 : 0);
    case 'settlers': var sid = myUnits()[9].id; return Math.floor(ownedUnits(v)[sid] || 0) + S.moves.filter(function (m) { return m.type === 'settle' && m.from === v.id; }).length + (S.villages.length > 1 ? 1 : 0);
    case 'vill': return S.villages.length;
    case 'hon': return st('honour');
    case 'clear': return patchesCleared(v);
    case 'patch': return patchesBuilt(v);
  }
  return 0;
}
function guideDone() { return !S.guide || S.guide.done; }
function roadStep(i) {
  var v = S.villages[0], s = ROAD_A[i], target = s[0] === 'b' || s[0] === 'f' ? s[2] : s[1], val = roadValue(v, s);
  var rew = roadReward(i), mul = championRewardMul();
  if (rew.res) rew.res = rew.res.map(function (x) { return Math.round(x * mul); });
  return { dup: !!rew.dup, i: i, target: target, val: val, ready: val >= target, rew: rew, title: roadTitle(s), sub: ROAD_SUB[i] || '' };
}
// the next ROAD_SHOW unclaimed steps, in guide order
function guideSteps() {
  if (guideDone()) return [];
  var out = [];
  for (var i = 0; i < ROAD_A.length && out.length < ROAD_SHOW; i++) if (S.guide.c.indexOf(i) < 0) out.push(roadStep(i));
  return out;
}
function guideReady() { return guideSteps().filter(function (x) { return x.ready; }).length; }
function claimRoad(i) {
  if (guideDone()) return 'The guide is finished';
  var st = guideSteps().find(function (x) { return x.i === i; });
  if (!st || !st.ready) return 'Not finished yet';
  var notes = giveReward(S.villages[0], st.rew);
  S.guide.c.push(i);
  if (S.guide.c.length >= ROAD_A.length) S.guide.done = true;
  notes.push(st.rew.xp + ' champion experience');
  return { ok: true, notes: notes, finished: S.guide.done };
}
// village quests count separately in every village; the rest count once for the empire
var VILLAGE_Q = {
  fields: function (v) { return Math.min.apply(null, v.f); },
  eachtype: function (v) { return Math.min(fieldMaxLevel(v, 0), fieldMaxLevel(v, 1), fieldMaxLevel(v, 2), fieldMaxLevel(v, 3)); },
  prod: function (v) { var g = production(v).gross; return Math.round(g[0] + g[1] + g[2] + g[3]); },
  pop: function (v) { return population(v); },
  wh: function (v) { return bLevel(v, 'warehouse'); }, gr: function (v) { return bLevel(v, 'granary'); }, cellar: function (v) { return Math.max(bLevel(v, 'cellar'), bLevel(v, 'heartTree')); },
  market: function (v) { return bLevel(v, 'marketSquare'); }, mill: function (v) { return bLevel(v, 'lodge'); }, main: function (v) { return bLevel(v, 'main'); },
  musterField: function (v) { return bLevel(v, 'musterField'); }, wall: function (v) { return bLevel(v, people().wall); },
  resi: function (v) { return Math.max(bLevel(v, 'manor'), bLevel(v, 'throneKeep')); }, th: function (v) { return bLevel(v, 'mootHall'); }, relicVault: function (v) { return bLevel(v, 'relicVault'); },
  barracks: function (v) { return bLevel(v, 'barracks'); }, loreHall: function (v) { return bLevel(v, 'loreHall'); }, stable: function (v) { return bLevel(v, 'stable'); }, workshop: function (v) { return bLevel(v, 'workshop'); },
  research: function (v) { return v.research.length; }, smith: function (v) { var m = 0; for (var k in v.smith) m = Math.max(m, v.smith[k]); return m; },
  hmansion: function (v) { return bLevel(v, 'champHall'); }
};
QUESTS.forEach(function (q) { if (VILLAGE_Q[q.id]) q.scope = 'v'; });
QUESTS.forEach(function (q) { if (q.id === 'pop') { q.t = function (n) { return 'Village population ' + n.toLocaleString('en-US'); }; q.steps = [50, 150, 400, 800, 1200]; } if (q.id === 'prod') q.t = function (n) { return 'Village produces ' + n.toLocaleString('en-US') + ' resources per hour'; }; });
function qKey(q, v) { return q.scope === 'v' ? v.id + ':' + q.id : q.id; }
function questXp(i) { return Math.round(15 * Math.pow(1.8, i)); }
// Efraim (Dec 13): quests are the main source of Honour
function questHonour(i) { return Math.round(20 * Math.pow(1.8, i)); }
function questState(q, v) {
  v = v || S.villages[0];
  var i = S.quests[qKey(q, v)] || 0;
  if (i >= q.steps.length) return { done: true, i: i };
  var target = q.steps[i], val = q.scope === 'v' ? VILLAGE_Q[q.id](v) : q.val();
  var rew = q.rew(i); rew.xp = (rew.xp || 0) + questXp(i); rew.honour = (rew.honour || 0) + Math.round(questHonour(i) * honourQuestMul());
  var mul = championRewardMul() * (q.scope === 'v' ? 0.6 : 1);
  if (rew.res) rew.res = rew.res.map(function (x) { return Math.round(x * mul); });
  return { dup: !!rew.dup, i: i, target: target, val: val, ready: val >= target, rew: rew, title: q.t(target) };
}
function giveReward(v, rew) {
  var notes = [];
  if (rew.res) stashAdd(rew.res);
  if (rew.items) for (var k in rew.items) if (rew.items[k]) S.champion.items[k] = (S.champion.items[k] || 0) + rew.items[k];
  if (rew.xp) championXp(rew.xp);
  if (rew.honour) notes.push(addHonour(rew.honour) + ' Honour');
  if (rew.item) { var it = rollItem(true); S.champion.bag.push(it); notes.push(itemName(it)); }
  return notes;
}
function claimQuest(v, id) {
  var q = QUESTS.find(function (x) { return x.id === id; }); if (!q) return 'Unknown quest';
  var qs = questState(q, v); if (qs.done || !qs.ready) return 'Not finished yet';
  var notes = giveReward(v, qs.rew);
  S.quests[qKey(q, v)] = qs.i + 1;
  notes.push(qs.rew.xp + ' champion experience');
  var gq = earnGold(Math.min(30, 5 + qs.i * 5)); notes.push(gq + ' gold');
  return { ok: true, notes: notes };
}
function questsReadyIn(v) { var n = 0; QUESTS.forEach(function (q) { if (q.scope === 'v' && questState(q, v).ready) n++; }); return n; }
function questsReady() { var n = 0; QUESTS.forEach(function (q) { if (q.scope !== 'v' && questState(q).ready) n++; }); S.villages.forEach(function (v) { n += questsReadyIn(v); }); n += guideReady(); return n + dailyReady(); }
// ---------- daily tasks ----------
var DAILY = [
  { k: 'raids', t: 'Send 15 raids or attacks', n: 15, p: 20 },
  { k: 'loot', t: 'Bring home 3,000 resources from raids', n: 3000, p: 20 },
  { k: 'adventures', t: 'Finish 2 contracts', n: 2, p: 15 },
  { k: 'trained', t: 'Train 30 troops', n: 30, p: 15 },
  { k: 'levels', t: 'Finish 6 upgrades', n: 6, p: 15 },
  { k: 'monsters', t: 'Defeat 20 wildland monsters', n: 20, p: 10 },
  { k: 'scouts', t: 'Send a scouting mission', n: 1, p: 5 }
];
var CHESTS = [25, 50, 75, 100];
function dayIndex(t) { return Math.floor((t - S.created) / DAY); }
function ensureDaily() {
  var d = dayIndex(S.now);
  if (S.daily && S.daily.day !== d) { var dg = earnGold(10); notice({ icon: 'gold', color: 'g', title: 'Daily bonus +' + dg + ' gold', go: 'quests' }); }
  if (!S.daily || S.daily.day !== d) S.daily = { day: d, base: copy(S.stats || {}), chests: [] };
}
function dailyProgress(task) { ensureDaily(); return Math.max(0, st(task.k) - (S.daily.base[task.k] || 0)); }
function dailyPoints() { var p = 0; DAILY.forEach(function (d) { if (dailyProgress(d) >= d.n) p += d.p; }); return p; }
function dailyReady() { if (!S.created) return 0; var p = dailyPoints(); return CHESTS.filter(function (c) { return p >= c && S.daily.chests.indexOf(c) < 0; }).length; }
function chestReward(c) {
  var size = Math.round((300 + totalPop() * 3) * (c / 25) * championRewardMul());
  var rew = { res: R4(size), xp: c, honour: Math.round(c * 0.8 * honourQuestMul()) };
  if (c === 50) rew.items = { dressing: 15, snare: 3 };
  if (c === 75) rew.items = { orders: 3 };
  if (c === 100) { rew.items = { kit: 1 }; rew.item = true; }
  return rew;
}
function claimChest(v, c) {
  ensureDaily();
  if (dailyPoints() < c) return 'Not enough points yet';
  if (S.daily.chests.indexOf(c) >= 0) return 'Already opened';
  S.daily.chests.push(c);
  var gc = earnGold(c / 25 * 10);
  var cr = chestReward(c), nn = giveReward(v, cr); nn.push(gc + ' gold', cr.xp + ' champion experience');
  return { ok: true, notes: nn };
}

// ---------- gold: free currency earned by playing ----------
var GOLD_BARTER = 3, GOLD_BONUS = 5, GOLD_WAKE = 25, GOLD_FOOL = 10, GOLD_FINISH = 2;
function unlimitedGold() { return S.settings && S.settings.goldMode === 'inf'; }
function earnGold(n) { var m = unlimitedGold() ? 1 : +(S.settings && S.settings.goldMode) || 1; n = Math.round(n * m); S.gold = (S.gold || 0) + n; return n; }
function spendGold(n) {
  if (unlimitedGold() || n <= 0) return null;
  if ((S.gold || 0) < n) return 'Needs ' + n + ' gold (you have ' + Math.floor(S.gold || 0) + ')';
  S.gold -= n; return null;
}
function bonusOn(r) { return S && S.bonus && S.bonus[r] > S.now; }
function buyBonus(r) {
  var g = spendGold(GOLD_BONUS); if (g) return g;
  updateAll(S.now);
  S.bonus[r] = Math.max(S.now, S.bonus[r] || 0) + DAY;
  return null;
}
// finish one construction now; later items in the same lane move up
// Efraim (Dec 11): gold can never speed up the Dawnspire; other constructions in the queue can still be finished
function isDawnspireJob(v, q) { return q.kind === 'b' && v.b[q.slot] && v.b[q.slot].id === 'dawnspire'; }
function goldFinishable(v) { return v.queue.filter(function (q) { return !isDawnspireJob(v, q); }); }
function finishCost(v, qid) { return GOLD_FINISH; }
function finishBuild(v, qid) {
  var q = v.queue.find(function (x) { return x.id === qid; }); if (!q) return 'Not found';
  if (isDawnspireJob(v, q)) return 'Gold cannot speed up the Dawnspire';
  if (q.start > S.now) return 'Finish the one in front of it first';
  var g = spendGold(GOLD_FINISH); if (g) return g;
  var delta = q.end - S.now;
  removeEvents(function (e) { return e.type === 'build' && e.qid === q.id; });
  onBuild({ vid: v.id, qid: q.id });
  v.queue.forEach(function (x) {
    if (x.lane !== q.lane || x.start < q.end) return;
    x.start -= delta; x.end -= delta;
    removeEvents(function (e) { return e.type === 'build' && e.qid === x.id; });
    addEvent({ t: x.end, type: 'build', vid: v.id, qid: x.id });
  });
  return null;
}
function finishAllCost(v) { return GOLD_FINISH; }
function finishAllBuilds(v) {
  if (!v.queue.length) return 'Nothing to finish';
  var items = goldFinishable(v).sort(function (a, b) { return a.end - b.end; });
  if (!items.length) return 'Gold cannot speed up the Dawnspire';
  var g = spendGold(finishAllCost(v)); if (g) return g;
  items.forEach(function (q) { removeEvents(function (e) { return e.type === 'build' && e.qid === q.id; }); onBuild({ vid: v.id, qid: q.id }); });
  return null;
}
function finishResearch(v) {
  if (!v.researching) return 'Nothing to finish';
  var g = spendGold(GOLD_FINISH); if (g) return g;
  removeEvents(function (e) { return e.type === 'research' && e.vid === v.id; }); handle({ type: 'research', vid: v.id }); return null;
}
function finishSmith(v) {
  if (!v.smithing) return 'Nothing to finish';
  var g = spendGold(GOLD_FINISH); if (g) return g;
  removeEvents(function (e) { return e.type === 'smith' && e.vid === v.id; }); handle({ type: 'smith', vid: v.id }); return null;
}
function wakeRelic(aid) {
  var a = S.relics.find(function (x) { return x.id === aid; }); if (!a || !a.vid) return 'Not yours';
  if (a.active <= S.now) return 'Already awake';
  var g = spendGold(GOLD_WAKE); if (g) return g;
  a.active = S.now; return null;
}

