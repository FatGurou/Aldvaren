// ===== Aldvaren: Age of Crowns — interface and saving =====
{
var UI = { tab: 'fields', vid: null, modal: null, mx: null, my: null, sel: null, rep: 'all', openRep: null, send: { x: '', y: '', type: 'raid', u: {}, champion: false, cages: 0 }, fadd: {}, msg: null, msgOk: false, booting: true, cloud: 'off', savedAt: 0 };
var SAVE_KEY = 'aldvaren-save';
var $ = function (id) { return document.getElementById(id); };
var TABS = [['fields', 'Fields'], ['village', 'Village'], ['map', 'Map'], ['musterField', 'Muster field'], ['farm', 'Patrols'], ['quests', 'Quests'], ['champion', 'Champion'], ['chron', 'Chronicle'], ['relicsTab', 'Relics'], ['reports', 'Reports'], ['overview', 'Overview'], ['empire', 'Empire'], ['menu', 'Menu']];

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function fmt(n) { return Math.floor(n || 0).toLocaleString('en-US'); }
function dur(ms) {
  ms = Math.max(0, Math.round(ms / 1000)); var d = Math.floor(ms / 86400), h = Math.floor(ms % 86400 / 3600), m = Math.floor(ms % 3600 / 60), s = ms % 60;
  var p = function (x) { return (x < 10 ? '0' : '') + x; };
  return (d ? d + 'd ' : '') + h + ':' + p(m) + ':' + p(s);
}
function clock(t) {
  var d = new Date(t), n = new Date(), p = function (x) { return (x < 10 ? '0' : '') + x; }, hm = p(d.getHours()) + ':' + p(d.getMinutes());
  var day = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime(), dd = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  if (dd === day) return 'today, ' + hm;
  if (dd === day - DAY) return 'yesterday, ' + hm;
  return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + String(d.getFullYear()).slice(2) + ', ' + hm;
}
function ago(t) { var s = (Date.now() - t) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' h ago'; return Math.floor(s / 86400) + ' d ago'; }
function ic(r) { return '<svg class="ic"><use href="#i-' + RES[r] + '"/></svg>'; }
function sym(id, cls) { return '<svg class="' + (cls || 'ic') + '"><use href="#i-' + id + '"/></svg>'; }
function tm(end) { return '<span class="tm" data-end="' + end + '">' + dur(end - Date.now()) + '</span>'; }
function costHtml(cost, v, mult) {
  mult = mult || 1;
  return '<span class="cost">' + cost.map(function (c, r) { var need = c * mult; return '<span class="' + (v && v.res[r] < need ? 'lack' : '') + '">' + ic(r) + fmt(need) + '</span>'; }).join('') + (v ? affordHtml(v, cost.map(function (c) { return c * mult; })) : '') + '</span>';
}
var PEOPLE_COL = { highmarch: '#b0322a', stoneborn: '#2f5fa0', eldwood: '#2f8a4b', ashen: '#6b2a30', nature: '#8a6a2a' };
function uIcon(id, cls) {
  var u = UNIT[id]; if (!u) return '';
  var art = ART.unit(id, cls || 'ui'); if (art) return art;
  if (u.people === 'nature') return '<svg class="ui" style="color:' + PEOPLE_COL.nature + '" aria-hidden="true"><use href="#i-paw"/></svg>';
  var k = { inf: 'inf', cav: 'cav', scout: 'scout', ram: 'ram', cat: 'cat', chief: 'chief', settler: 'settler' }[u.k] || 'inf';
  return '<svg class="ui" viewBox="0 0 24 24" style="color:' + PEOPLE_COL[u.people] + '" aria-hidden="true"><use href="#u-' + k + '"/></svg>';
}
function unitList(units) {
  var ids = Object.keys(units || {}).filter(function (k) { return units[k] >= 1; });
  if (!ids.length) return '<span class="muted">none</span>';
  return '<span class="ulist">' + ids.map(function (k) { return '<span class="uchip' + (loreOpen(k) ? ' tap" data-act="info" data-k="u" data-id="' + k : '') + '" title="' + esc(UNIT[k].name) + '">' + uIcon(k) + '<b class="num">' + fmt(units[k]) + '</b><span class="un">' + esc(UNIT[k].name) + '</span></span>'; }).join('') + '</span>';
}
function cur() { var v = vById(UI.vid); if (!v) { v = S.villages[0]; UI.vid = v.id; } return v; }
function flash(msg, ok) { UI.msg = msg; UI.msgOk = !!ok; }
function msgHtml() { if (!UI.msg) return ''; var h = '<p class="' + (UI.msgOk ? 'ok' : 'err') + '">' + esc(UI.msg) + '</p>'; return h; }
function shortName(id) { return { main: 'Great Hall', warehouse: 'Store&shy;house', granary: 'Granary', cellar: 'Hidden Cellar', musterField: 'Muster Field', marketSquare: 'Market', barracks: 'Barracks', loreHall: 'Hall of Lore', forgeHall: 'Forge', stable: 'Stables', workshop: 'Siege Yard', manor: 'Manor', throneKeep: 'Throne Keep', mootHall: 'Moot Hall', champHall: "Champion's Hall", sawmill: 'Sawmill', brickyard: 'Brick&shy;yard', ironFoundry: 'Smeltery', grainMill: 'Grain Mill', bakery: 'Bakery', greatStore: 'Great Store&shy;house', greatGranary: 'Great Granary', dawnspire: 'Dawnspire' }[id] || esc(BUILD[id].name); }

// ---------- saving ----------
var cloud = { db: null, uid: null, busy: false, last: 0 };
function saveLocal() { if (!S) return; S.savedAt = Date.now(); try { localStorage.setItem(curKey(), JSON.stringify(S)); if (S.legacy) localStorage.setItem(LEGACY_KEY, JSON.stringify(S.legacy)); } catch (e) { } }
// the champion's skill tree is kept on its own, so it survives "start a new game"
var LEGACY_KEY = 'aldvaren-legacy';
function loadLegacyLocal() { try { var t = localStorage.getItem(LEGACY_KEY); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
function mergeLegacy(other) { // keep whichever copy has more points earned; on a tie keep the one already in play
  if (!S || !other || typeof other.earned !== 'number') return;
  var lore = {}; [S.legacy && S.legacy.lore, other.lore].forEach(function (o) { for (var k in (o || {})) lore[k] = lore[k] || o[k]; }); // Lore Book pages: keep every page from both copies
  if (!S.legacy || other.earned > (S.legacy.earned || 0)) S.legacy = { earned: other.earned, skills: other.skills || {}, games: Math.max(other.games || 0, (S.legacy && S.legacy.games) || 0), wins: Math.max(other.wins || 0, (S.legacy && S.legacy.wins) || 0) };
  if (Object.keys(lore).length) leg().lore = lore;
}
function loadLocal() { try { var t = localStorage.getItem(curKey()); return t ? JSON.parse(t) : null; } catch (e) { return null; } }
function base() { return 'data/users/' + cloud.uid + slotSfx(SLOT); }
async function saveCloud() {
  if (!cloud.db || !cloud.uid || cloud.busy || !S) return;
  cloud.busy = true;
  try {
    S.savedAt = Date.now();
    // pieces of at most 100k characters: quotes get escaped when stored, and a stored document may be 256 KiB at most
    var json = JSON.stringify(S), size = 100000, n = Math.ceil(json.length / size);
    // write a full new copy beside the old one, then switch the pointer, so a save cut off halfway never breaks the game
    var slot = cloud.slot === 'a' ? 'b' : 'a';
    for (var i = 0; i < n; i++) await cloud.db.doc(base() + '/' + slot + i).set({ d: json.slice(i * size, (i + 1) * size) });
    await cloud.db.doc(base() + '/meta').set({ n: n, slot: slot, at: S.savedAt, player: S.player });
    if (S.legacy) await cloud.db.doc('data/users/' + cloud.uid + '/legacy').set({ d: JSON.stringify(S.legacy) });
    cloud.slot = slot; cloud.last = Date.now(); UI.cloud = 'saved'; cloud.err = null;
  } catch (e) { UI.cloud = 'error'; cloud.err = (e && (e.code || e.message)) || 'error'; }
  cloud.busy = false;
  var el = $('savestate'); if (el) el.textContent = saveText();
}
async function loadCloud() {
  var meta = await cloud.db.doc(base() + '/meta').get();
  if (!meta.exists) return null;
  var m = meta.data(), parts = [], pre = m.slot || 'save';
  for (var i = 0; i < m.n; i++) { var d = await cloud.db.doc(base() + '/' + pre + i).get(); if (!d.exists) return null; parts.push(d.data().d); }
  cloud.slot = m.slot || null;
  return JSON.parse(parts.join(''));
}
window.AldvarenCloud = { save: function () { return saveCloud(); }, load: function () { return loadCloud(); } };
async function wipeCloud() {
  if (!cloud.db || !cloud.uid) return;
  try { await cloud.db.doc(base() + '/meta').delete(); } catch (e) { }
}
function saveText() {
  if (UI.cloud === 'saved') return 'Saved to your account ' + ago(cloud.last) + '.';
  if (UI.cloud === 'error') return 'Account save failed (' + cloud.err + '); kept in this browser.';
  if (UI.cloud === 'checking') return 'Connecting to your account…';
  return 'Saved in this browser only.';
}
async function connectCloud() {
  if (!window.claude || !window.claude.use) { UI.cloud = 'off'; return; }
  UI.cloud = 'checking';
  var timer = new Promise(function (res) { setTimeout(function () { res('timeout'); }, 10000); });
  var work = (async function () {
    var user = await window.claude.use('user');
    cloud.uid = user ? await user.id() : null;
    cloud.db = await window.claude.use('db');
    if (!cloud.db || !cloud.uid) { UI.cloud = 'off'; return; }
    var remote = null;
    try { remote = await loadCloud(); } catch (e) { remote = null; }
    if (remote && !remote.fresh2) { await wipeCloud(); remote = null; }
    if (remote && (!S || (remote.savedAt || 0) > (S.savedAt || 0))) { S = remote; afterLoad(); }
    try { var lg = await cloud.db.doc('data/users/' + cloud.uid + '/legacy').get(); if (lg.exists) { cloud.legacy = JSON.parse(lg.data().d); mergeLegacy(cloud.legacy); } } catch (e) { }
    try { var wd = await cloud.db.doc('data/users/' + cloud.uid + '/wallet').get(); if (wd.exists) mergeWallet(JSON.parse(wd.data().d)); await cloud.db.doc('data/users/' + cloud.uid + '/wallet').set({ d: JSON.stringify(WALLET) }); } catch (e) { }
    UI.cloud = 'saved'; cloud.last = Date.now();
    if (S) saveCloud();
  })();
  var r = await Promise.race([timer, work.catch(function () { UI.cloud = 'error'; })]);
  if (r === 'timeout' && UI.cloud === 'checking') UI.cloud = 'off';
  render();
}
function afterLoad() { var a = afterLoadStart(); advance(Date.now()); afterLoadEnd(a); }
// the same work in short slices, so the loading screen can show progress while days of game time are caught up
function afterLoadSliced(progress, done, fail) {
  var a, from;
  function step() {
    try {
      var T = Date.now(), t0 = performance.now();
      while (S.events.length && S.events[0].t <= T && performance.now() - t0 < 80) advance(Math.min(T, S.events[Math.min(50, S.events.length) - 1].t));
      if (S.events.length && S.events[0].t <= T) { progress((S.now - from) / (T - from)); setTimeout(step, 0); return; }
      advance(T); afterLoadEnd(a);
    } catch (e) { fail(e); return; }
    done();
  }
  try { a = afterLoadStart(); from = S.now; } catch (e) { fail(e); return; }
  step();
}
function afterLoadStart() {
  S = renameSave(S); UI.booting = true;
  var before = S.reports.length ? S.reports[0].id : 0, away = Date.now() - (S.now || Date.now());
  UI.awayBuilds = []; var res0 = S.villages.map(function (x) { return x.res.slice(); }), vids0 = S.villages.map(function (x) { return x.id; });
  mergeLegacy(loadLegacyLocal()); mergeLegacy(cloud.legacy);
  migrate(); enforceCharter();
  var fs0 = S.farmStat ? { sent: S.farmStat.sent, loot: S.farmStat.loot } : { sent: 0, loot: 0 };
  return { before: before, away: away, res0: res0, vids0: vids0, fs0: fs0 };
}
function afterLoadEnd(a) {
  var before = a.before, away = a.away, res0 = a.res0, vids0 = a.vids0, fs0 = a.fs0;
  var fresh = S.reports.filter(function (r) { return r.id > before; });
  UI.booting = false;
  UI.vid = S.villages[0].id;
  var fs1 = S.farmStat || fs0, rs = fs1.sent - fs0.sent, lt = fs1.loot - fs0.loot;
  var gain = [0, 0, 0, 0]; S.villages.forEach(function (x) { var i = vids0.indexOf(x.id); if (i >= 0) for (var r = 0; r < 4; r++) gain[r] += x.res[r] - res0[i][r]; });
  if (away > 5 * MIN && (rs > 0 || fresh.length || UI.awayBuilds.length)) { UI.away = { ms: away, builds: UI.awayBuilds.slice(), fresh: fresh, raids: rs, loot: lt, gain: gain }; UI.modal = { kind: 'away' }; }
  UI.awayBuilds = null;
  saveLocal(); if (cloud.db) saveCloud();
}

// ---------- toasts ----------
window.onReport = function (r) { if (!UI.booting && r.kind !== 'farm' && r.kind !== 'trade') toast(r); };
function toast(r) {
  try { if (!UI.booting) sfx('chime'); } catch (e) { }
  var box = $('toast'), d = document.createElement('div');
  d.className = 'dtoast ' + (r.color || 'b'); d.innerHTML = '<span class="seal s' + (r.color || 'b') + '">' + repGlyph(r) + '</span><span>' + esc(r.title) + '</span>';
  d.onclick = function () { d.remove(); if (r.id) openDispatch(r.id); };
  box.appendChild(d);
  while (box.children.length > 2) box.firstChild.remove();
  setTimeout(function () { d.remove(); }, 7000);
}

// ---------- Dispatches (Efraim, Dec 16): reports open as a dark popup, sealed letters, art first ----------
// seal emblems drawn here (the game's pixel symbols look wrong on wax)
var DG = {
  sword: '<path d="M4 20l3-3m0 0L18 6V3h-3L4 14l3 3zM5 13l6 6" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
  shield: '<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z" fill="currentColor" fill-opacity=".6" stroke="currentColor" stroke-width="1.6"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3.5" fill="currentColor"/>',
  scroll: '<path d="M6 3h11a3 3 0 010 6H8v9a3 3 0 01-3 3h11a3 3 0 003-3V9" fill="none" stroke="currentColor" stroke-width="2"/>',
  coin: '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v10M9 9.5h4.5a1.8 1.8 0 010 3.6h-3a1.8 1.8 0 000 3.6H15" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" fill="currentColor"/>',
  patrol: '<path d="M3 20c4-6 6-9 9-9s5 3 9 9M7 8l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  tower: '<path d="M8 21V9l-2-3V3h3v2h2V3h2v2h2V3h3v3l-2 3v12z" fill="currentColor"/>'
};
function dglyph(k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (DG[k] || DG.star) + '</svg>'; }
var REP_GLYPH = { attack: 'sword', raid: 'sword', farm: 'sword', defense: 'shield', scout: 'eye', adventure: 'scroll', info: 'star', trade: 'coin' };
function repGlyph(r) { return dglyph(REP_GLYPH[r.kind] || 'star'); }
function repSeal(r, big) { return '<span class="seal s' + (r.color || 'b') + (big ? ' big' : '') + '">' + repGlyph(r) + '</span>'; }
// the side that is not the player's
function repFoe(r) { return r.kind === 'defense' ? r.att : (r.def || [])[0]; }
function repMine(r) { return r.kind === 'defense' ? (r.def || [])[0] : r.att; }
function bigUnit(side) { var u = (side && side.units) || {}, best = null; for (var k in u) if (u[k] >= 1 && UNIT[k] && (!best || u[k] * (UNIT[k].up || 1) > u[best] * (UNIT[best].up || 1))) best = k; return best; }
function unitPic(id) { return ART_PACK['unit-' + id] || null; }
function repFaceUrl(r) {
  if (r.kind === 'adventure') return ART_PACK['champ-' + S.people];
  var f = bigUnit(repFoe(r)); if (f && unitPic(f)) return unitPic(f);
  var m = bigUnit(repMine(r)); return m ? unitPic(m) : null;
}
// report backdrops that have arrived as img/repbg-<id>.webp (art checklist group "Report backdrops"); add each id when its picture is in
var REPBG_READY = ['wild-timber', 'wild-timber-grain', 'wild-clay', 'wild-clay-grain', 'wild-iron', 'wild-iron-grain', 'wild-grain', 'wild-grain50', 'ashen-stronghold', 'ashen-assault'];
// backdrop: the wildland / stronghold / Ashen King painting when it exists, otherwise the foe's picture on a dark glow
function repBgCss(r) {
  var layers = ['linear-gradient(180deg,#1b140f88 0,#0000 22%,#0000 62%,#1b140fdd 88%,#1b140f 100%)'], sizes = ['auto'], pos = ['0 0'];
  var peo = r.bgp && PEOPLES[r.bgp] ? r.bgp : S.people;
  if (r.bg === 'village') { layers.push('url(img/scene-village-' + peo + '.webp)'); sizes.push('cover'); pos.push('center 45%'); }
  else if (r.bg && REPBG_READY.indexOf(r.bg) >= 0) { layers.push('url(img/repbg-' + r.bg + '.webp)'); sizes.push('cover'); pos.push('center 40%'); }
  var face = r.bg === 'village' ? null : repFaceUrl(r);
  if (face) { layers.push('url(' + face + ')'); sizes.push(r.kind === 'adventure' ? 'auto 100%' : 'auto 96%'); pos.push('center bottom'); }
  layers.push('radial-gradient(ellipse at 50% 75%,' + (r.color === 'r' ? '#5a1a12' : r.kind === 'scout' ? '#1f3550' : '#5a3a1a') + ',#1b140f 72%)'); sizes.push('auto'); pos.push('0 0');
  return 'background-image:' + layers.join(',') + ';background-size:' + sizes.join(',') + ';background-position:' + pos.join(',') + ';background-repeat:no-repeat';
}
function repWord(r) {
  if (['attack', 'raid', 'farm'].indexOf(r.kind) >= 0) return r.color === 'r' ? 'Defeat' : 'Victory';
  if (r.kind === 'defense') return r.color === 'r' ? 'Breached' : 'Held';
  if (r.kind === 'scout') return r.color === 'r' ? 'Caught' : 'Scouted';
  if (r.kind === 'adventure') return r.color === 'r' ? 'Fallen' : 'Contract done';
  if (r.kind === 'trade') return 'Delivered';
  return '';
}
function repPlace(r) {
  var foe = repFoe(r), t = r.x != null && typeof tileAt === 'function' ? tileAt(r.x, r.y) : null;
  if (r.kind === 'defense') return (repMine(r) || {}).name || '';
  if (t && t.t === 'wild' && WILD_TYPES[t.ot]) return WILD_TYPES[t.ot].name;
  return foe && foe.name && foe.name !== 'Wildland monsters' ? foe.name : '';
}
function repTime(t) { var d = new Date(t), p = function (x) { return (x < 10 ? '0' : '') + x; }; return p(d.getHours()) + ':' + p(d.getMinutes()); }
function repDay(t) {
  var d = new Date(t), n = new Date(), a = new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime(), b = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  if (a === b) return 'Today'; if (a - b === DAY) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
function dspTile(id, n, lost) {
  var pic = unitPic(id), tap = loreOpen(id) ? ' tap" data-act="info" data-k="u" data-id="' + id : '';
  return '<div class="du' + tap + '" title="' + esc(UNIT[id].name) + '"><div class="dpic">' + (pic ? '<img src="' + pic + '" alt="" loading="lazy">' : uIcon(id, 'ui')) + '</div>' + (lost ? '<span class="dlost num">−' + fmt(lost) + '</span>' : '') + '<b class="num' + (n ? '' : ' z') + '">' + fmt(n) + '</b></div>';
}
function dspSide(side, mine) {
  var u = side.units || {}, lost = side.lost || {}, ids = Object.keys(u).filter(function (k) { return u[k] >= 1 && UNIT[k]; });
  if (!ids.length && !side.champion) return '';
  var tot = 0, fell = 0; ids.forEach(function (k) { tot += u[k]; fell += Math.min(u[k], lost[k] || 0); });
  var right = !tot ? '' : fell >= tot ? 'All slain' : fell ? fmt(fell) + ' fell' : 'None fell';
  var h = '<div class="dsec"><h4><span>' + esc(side.name || (mine ? 'Yours' : 'Theirs')) + '</span><span>' + right + '</span></h4><div class="dunits">';
  ids.forEach(function (k) { h += dspTile(k, Math.max(0, Math.floor(u[k] - (lost[k] || 0))), Math.floor(Math.min(u[k], lost[k] || 0))); });
  if (side.champion && mine) h += '<div class="du champ"><div class="dpic"><img src="' + ART_PACK['champ-' + S.people] + '" alt=""></div><b>Champion</b></div>';
  return h + '</div></div>';
}
function openDispatch(id) {
  var r = S.reports.find(function (x) { return x.id === id; }); if (!r) return;
  r.read = true; UI.more = false; UI.msg = null; UI.modal = { kind: 'rep', id: id }; render();
}
function dispatchOpen(id) {
  var r = S.reports.find(function (x) { return x.id === id; });
  if (!r) return dispatchList();
  var word = repWord(r), place = repPlace(r), battle = !!(r.att || (r.def || []).length) && r.kind !== 'scout' && r.kind !== 'trade';
  var info = (r.notes || []).length && battle ? ' <button class="ib" data-act="info" data-k="rep" data-id="' + r.id + '" aria-label="More">i</button>' : '';
  var h = '<div class="dtop" style="' + repBgCss(r) + '">' + repSeal(r, true) +
    '<div class="dban">' + (word ? '<b class="dword' + (word.length > 9 ? ' mid' : '') + '">' + esc(word) + '</b>' : '<b class="dword small">' + esc(r.title) + '</b>') +
    '<small>' + (word ? esc(place ? place + ' · ' : '') : '') + repTime(r.t) + ' · ' + esc(repDay(r.t)) + info + '</small></div></div>';
  if (r.att) h += dspSide(r.att, r.kind !== 'defense');
  (r.def || []).forEach(function (d) { h += dspSide(d, r.kind === 'defense'); });
  if (r.loot) {
    var tot = r.loot.reduce(function (a, b) { return a + b; }, 0);
    h += '<div class="dsec"><h4><span>' + (r.kind === 'adventure' ? 'Found' : r.kind === 'defense' ? 'Stolen' : r.kind === 'trade' ? 'Delivered' : 'Spoils') + '</span><span class="num">' + (r.cap ? fmt(tot) + ' / ' + fmt(r.cap) : '') + '</span></h4>' +
      '<div class="dloot num">' + r.loot.map(function (x, i) { return '<span>' + ic(i) + fmt(x) + '</span>'; }).join('') + '</div>' + (r.cap ? '<div class="dcap"><i style="width:' + Math.min(100, tot / r.cap * 100) + '%"></i></div>' : '') + '</div>';
  }
  if (r.xp) h += '<div class="dsec"><h4><span>Experience</span><span class="num">+' + fmt(r.xp) + '</span></h4></div>';
  if ((r.notes || []).length && !battle) h += '<ul class="dnotes">' + r.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>';
  h += '<div class="dfoot"><button class="dbtn back" data-act="repback" aria-label="Back to dispatches">‹</button>' +
    (r.x != null && r.att && r.kind !== 'defense' && r.kind !== 'scout' ? '<button class="dbtn" data-act="repagain" data-id="' + r.id + '">' + (r.kind === 'attack' ? 'Attack again' : 'Raid again') + '</button>' : '') +
    '<button class="dbtn red" data-act="repburn" data-id="' + r.id + '">Burn</button></div>';
  return h;
}
var DSP_TABS = [['all', 'scroll', 'All'], ['battle', 'sword', 'Attacks'], ['def', 'shield', 'Defences'], ['farm', 'patrol', 'Patrols'], ['trade', 'coin', 'Trades'], ['other', 'star', 'Other']];
function dispatchList() {
  var f = UI.rep || 'all', list = S.reports.filter(function (r) { return repInFilter(r, f); });
  var h = '<h2 class="dttl">Dispatches</h2><div class="dtabs">' + DSP_TABS.map(function (t) {
    var unread = S.reports.some(function (r) { return !r.read && repInFilter(r, t[0]); });
    return '<button class="' + (f === t[0] ? 'on' : '') + '" data-act="rf" data-f="' + t[0] + '" aria-label="' + t[2] + '" title="' + t[2] + '">' + dglyph(t[1]) + (unread ? '<i></i>' : '') + '</button>';
  }).join('') + '</div><div class="dlist">';
  if (!list.length) h += '<p class="dnone">No dispatches.</p>';
  var day = '';
  list.slice(0, 150).forEach(function (r) {
    var d = repDay(r.t); if (d !== day) { day = d; h += '<div class="dday">' + esc(d) + '</div>'; }
    var face = repFaceUrl(r), tot = r.loot && r.kind !== 'defense' ? r.loot.reduce(function (a, b) { return a + b; }, 0) : 0;
    h += '<button class="dletter' + (r.read ? '' : ' unread') + '" data-act="openrep" data-id="' + r.id + '"><span class="dface">' + (face ? '<img src="' + face + '" alt="" loading="lazy">' : repGlyph(r)) + '</span>' +
      '<span class="dt"><b>' + esc(r.title) + '</b><small>' + repTime(r.t) + '</small></span>' + (tot ? '<span class="dgot num">' + ic(0) + fmt(tot) + '</span>' : '') + repSeal(r) + '</button>';
  });
  h += '</div>';
  if (list.length) h += '<div class="dfoot"><button class="dbtn" data-act="readall">Mark all read</button><button class="dbtn red" data-act="clearrep">Burn these</button></div>';
  return h;
}
// fading banners for small news (Efraim, Dec 16)
var NOTICE_ICON = { research: 'scroll', level: 'star', morale: 'star', spire: 'tower', gold: 'coin' };
window.onNotice = function (n) {
  if (UI.booting) return;
  var box = $('toast'); if (!box) return;
  var d = document.createElement('div'), pic = n.unit && unitPic(n.unit);
  d.className = 'dtoast nt ' + (n.color || 'b');
  d.innerHTML = '<span class="seal s' + (n.color || 'b') + '">' + (pic ? '<img src="' + pic + '" alt="">' : dglyph(NOTICE_ICON[n.icon])) + '</span><span>' + esc(n.title) + '</span>';
  d.onclick = function () { d.remove(); if (n.go) { if (n.vid && vById(n.vid)) UI.vid = n.vid; A.tab({ tab: n.go }); } };
  box.appendChild(d);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(function () { d.classList.add('fade'); }, 4000);
  setTimeout(function () { d.remove(); }, 4800);
};

// ---------- top bar ----------
var NAV = { fields: 'n-fields', village: 'n-village', map: 'n-map', musterField: 'n-musterField', farm: 'n-farm', quests: 'n-quests', champion: 'n-champion', board: 'n-board', renown: 'n-renown', chron: 'n-chron', relicsTab: 'n-relicsTab', reports: 'n-reports', overview: 'n-overview', empire: 'n-empire', menu: 'n-menu' };
var BNAV = ['fields', 'village', 'map', 'reports'];
var NAV_SHORT = { musterField: 'Muster', chron: 'Chronicle', overview: 'Overview' };
// #49 one line under each screen's title saying what it is for
var TAB_HINT = {
  musterField: 'Send troops out to attack, raid, scout, reinforce or settle, and see who is on the move.',
  farm: 'Saved raid lists: send many raids at once, by hand or on a timer.',
  quests: 'Daily oaths and the quest book: finish tasks to earn resources and items.',
  champion: 'Your champion: health, equipment, attributes and items.',
  board: 'One Notice Board for the realm: the champion takes a contract, rides out and comes back with Honour and rewards.',
  chron: 'A record of the great moments of your realm.',
  relicsTab: 'Crown Relics: found in parts on Legendary contracts; they work from a Relic Vault while morale is above 150.',
  reports: 'What happened in battles, scouting and trade.',
  overview: 'All your villages at a glance: resources, troops and building.',
  empire: 'Your realm: progress, people bonuses, gold and saving.'
};
function navBadge(t) {
  var unread = S.reports.filter(function (r) { return !r.read && r.kind !== 'farm'; }).length, q = questsReady();
  if (t === 'reports' && unread) return '<span class="nb red">' + unread + '</span>';
  if (t === 'quests' && q) return '<span class="nb">' + q + '</span>';
  if (t === 'board') { var bn = ctEmpire().length + ctHall().length + ctClaims().length; if (bn && championAt(S.champion.vid)) return '<span class="nb">' + bn + '</span>'; }
  if (t === 'champion' && S.champion.free) return '<span class="nb">' + S.champion.free + '</span>';
  if ((t === 'village' || t === 'fields') && UI.badge && UI.badge[t]) return '<span class="nb" title="Constructions finished">' + UI.badge[t] + '</span>';
  if (t === 'musterField' && incomingCount()) return '<span class="nb red" title="Attacks incoming">' + incomingCount() + '</span>';
  if (t === 'menu' && skillPointsFree()) return '<span class="nb">' + skillPointsFree() + '</span>';
  return '';
}
function navIcon(t) { return '<svg class="ni" viewBox="0 0 64 64" aria-hidden="true"><use href="#' + NAV[t] + '"/></svg>'; }
function renderTop() {
  var v = cur();
  var resItem = function (r) { return '<div class="res" title="' + RES_NAME[r] + '">' + ic(r) + '<div class="rv"><b id="r' + r + '" class="num"></b><div class="bar"><i id="b' + r + '"></i></div><small id="p' + r + '" class="num"></small></div></div>'; };
  var mini = function (r) { return '<span class="mres" title="' + RES_NAME[r] + '">' + ic(r) + '<b id="sr' + r + '" class="num"></b></span>'; };
  $('top').innerHTML = '<div class="tstrip"><button class="thandle" data-act="toptoggle" aria-expanded="' + (UI.topOpen ? 'true' : 'false') + '" title="Show or hide the realm bar">' + (UI.topOpen ? '▲' : '▼') + '</button>' +
    '<nav class="mainnav mininav" aria-label="Main">' + TABS.map(function (t) { return '<button class="nbtn' + (UI.tab === t[0] ? ' on' : '') + '" data-act="tab" data-tab="' + t[0] + '" aria-label="' + t[1] + '" title="' + t[1] + '">' + navIcon(t[0]) + navBadge(t[0]) + '<span class="nl">' + (NAV_SHORT[t[0]] || t[1]) + '</span></button>'; }).join('') + '</nav>' +
    '<span class="minires" data-act="toptoggle">' + mini(0) + mini(1) + mini(2) + mini(3) + '</span><span id="alerts" class="row"></span></div>' +
    '<div class="tfull"><div class="top-in"><div class="brandrow"><img class="blogo" src="img/ui-logo.webp" alt="" draggable="false"><span class="brand">Aldvaren</span>' +
    '<select class="vsel" id="vsel" aria-label="Village">' + S.villages.map(function (x) { return '<option value="' + x.id + '"' + (x.id === v.id ? ' selected' : '') + '>' + esc(x.name) + ' (' + x.x + ', ' + x.y + ')</option>'; }).join('') + '</select>' +
    '<div class="stats-top"><button class="pill goldpill" id="goldp" data-act="tab" data-tab="empire" title="Gold"></button><span class="pill" id="popp" title="Population"></span></div></div>' +
    '<nav class="mainnav fullnav" aria-label="All screens">' + TABS.map(function (t) { return '<button class="nbtn' + (UI.tab === t[0] ? ' on' : '') + '" data-act="tab" data-tab="' + t[0] + '" aria-label="' + t[1] + '">' + navIcon(t[0]) + navBadge(t[0]) + '<span>' + t[1] + '</span></button>'; }).join('') + '</nav></div>' +
    '<div class="resbar-wrap"><div class="resbar"><div class="store" title="Warehouse capacity"><svg class="ic" viewBox="0 0 24 24" style="color:#8a5a2b"><use href="#e-crate"/></svg><b id="whc" class="num"></b><small id="whf" class="sfull num"></small></div>' + resItem(0) + resItem(1) + resItem(2) +
    '<div class="store" title="Granary capacity"><svg class="ic" viewBox="0 0 24 24" style="color:#b8892a"><use href="#e-wheat"/></svg><b id="grc" class="num"></b><small id="grf" class="sfull num"></small></div>' + resItem(3) +
    '<div class="store free" title="Free grain: production minus upkeep"><small>free grain</small><b id="fcrop" class="num"></b></div></div></div></div>';
  document.body.classList.toggle('topopen', !!UI.topOpen);
  $('bnav').innerHTML = BNAV.map(function (t) { var lab = TABS.find(function (x) { return x[0] === t; })[1]; return '<button class="' + (UI.tab === t ? 'on' : '') + '" data-act="tab" data-tab="' + t + '">' + navIcon(t) + navBadge(t) + '<span>' + lab + '</span></button>'; }).join('') +
    '<button class="' + (BNAV.indexOf(UI.tab) < 0 ? 'on' : '') + '" data-act="more"><svg class="ni" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="6" width="3" height="3" fill="#5a3a22"/><rect x="7" y="6" width="3" height="3" fill="#5a3a22"/><rect x="12" y="6" width="3" height="3" fill="#5a3a22"/></svg>' + (incomingCount() ? '<span class="nb red">!</span>' : questsReady() || S.champion.free ? '<span class="nb">!</span>' : '') + '<span>More</span></button>';
  renderSide();
  updateTop();
}
function renderMore() {
  var box = $('sheet');
  if (!UI.more) { box.innerHTML = ''; return; }
  box.innerHTML = '<div class="sheetwrap" data-act="moreclose"><div class="sheet" role="dialog" aria-label="More"><div class="grip"></div><div class="sheetgrid">' + TABS.filter(function (t) { return BNAV.indexOf(t[0]) < 0; }).map(function (t) { return '<button class="sbtn' + (UI.tab === t[0] ? ' on' : '') + '" data-act="tab" data-tab="' + t[0] + '">' + navIcon(t[0]) + navBadge(t[0]) + '<span>' + t[1] + '</span></button>'; }).join('') + '</div></div></div>';
}
function renderSide() {
  var el = $('side'); if (!el) return;
  var h = S.champion, v = cur();
  var xpPct = Math.max(0, Math.min(100, (h.xp - xpFor(h.level)) / (xpFor(h.level + 1) - xpFor(h.level)) * 100));
  var champion = '<div class="card sidechampion"><div class="row" style="gap:10px;align-items:center;flex-wrap:nowrap">' + championSvg().replace('class="champion-pic"', 'class="champion-mini"') +
    '<div style="flex:1"><b>Champion</b> <small class="muted">level ' + h.level + '</small><div class="hpbar sm"><i style="width:' + Math.max(0, h.health) + '%"></i></div><div class="hpbar sm xpbar"><i style="width:' + xpPct + '%"></i></div><small class="muted">' + (!h.alive ? 'Dead' : h.status === 'home' ? 'At home' : championMove() ? 'Back ' + tm(championBackAt()) : 'Away') + ' · ' + Math.floor(h.health) + '% health</small></div></div>' +
    '<div class="row" style="margin-top:8px"><button class="small" data-act="board">Contracts (' + ctEmpire().length + ')</button>' + (h.free ? '<button class="small goldb" data-act="tab" data-tab="champion">' + h.free + ' points</button>' : '') + '</div></div>';
  var vl = '<div class="card sidev"><h3 style="margin:0 0 6px">Villages <small class="muted">' + S.villages.length + '</small></h3>' + S.villages.map(function (x) {
    var inc = S.moves.some(function (m) { return m.owner === 'n' && m.target === x.id; });
    return '<button class="vrow' + (x.id === v.id ? ' on' : '') + '" data-act="switch" data-vid="' + x.id + '">' + (inc ? '<svg class="ic" viewBox="0 0 24 24" style="color:var(--red)"><use href="#e-sword"/></svg>' : '<span class="vdot"></span>') + '<span class="vn">' + esc(x.name) + '</span><small class="num muted">(' + x.x + ', ' + x.y + ')</small>' + (x.queue.length ? '<small class="vq" title="Constructions">' + x.queue.length + '</small>' : '') + '</button>';
  }).join('') + '</div>';
  el.innerHTML = champion + vl;
}
function updateTop() {
  if (!S || !$('r0')) return;
  var v = cur(), cap = capacity(v), pr = production(v);
  for (var r = 0; r < 4; r++) {
    $('r' + r).textContent = fmt(v.res[r]);
    var sr = $('sr' + r); if (sr) { sr.textContent = fmt(v.res[r]); sr.className = 'num' + (v.res[r] >= cap[r] * 0.99 ? ' full' : v.res[r] >= cap[r] * 0.85 ? ' warn' : ''); }
    var pct = Math.min(100, v.res[r] / cap[r] * 100);
    $('b' + r).style.width = pct + '%'; $('b' + r).className = pct >= 99 ? 'full' : pct >= 85 ? 'warn' : '';
    var n = r === 3 ? pr.gross[3] : pr.net[r];
    var pe = $('p' + r); pe.innerHTML = '+' + fmt(n) + '<span class="perh">/h' + (bonusOn(r) ? ' ★' : '') + '</span>'; pe.classList.toggle('bon', bonusOn(r));
  }
  $('whc').textContent = fmt(cap[0]); $('grc').textContent = fmt(cap[3]);
  var fi = storeFullIn(v), setF = function (id, ms) { var el = $(id); if (!el) return; el.textContent = fullTxt(ms); el.className = 'sfull num' + (ms <= 0 ? ' full' : ms < HOUR ? ' warn' : ''); el.parentNode.classList.toggle('sfullbox', ms < HOUR); };
  setF('whf', fi.wh); setF('grf', fi.gr);
  $('fcrop').textContent = (pr.net[3] >= 0 ? '' : '−') + fmt(Math.abs(pr.net[3]));
  $('fcrop').style.color = pr.net[3] < 0 ? 'var(--red)' : '';
  $('goldp').innerHTML = coin() + ' ' + (unlimitedGold() ? '∞' : fmt(S.gold));
  $('popp').innerHTML = sym('pop') + ' ' + fmt(pr.pop);
  var al = '';
  if (S.won) al += '<span class="pill gold">Victory</span>';
  var qn = S.villages.reduce(function (a, x) { return a + x.queue.length; }, 0);
  if (qn) al += '<button class="pill qpill" data-act="queues" title="Constructions in all villages"><svg class="ic" viewBox="0 0 24 24"><use href="#e-hammer"/></svg> ' + qn + '</button>';
  var sm = Math.min(fi.wh, fi.gr); // one pill for the store that fills first
  if (sm < HOUR) { var isG = fi.gr < fi.wh, both = fi.wh < HOUR && fi.gr < HOUR; al += '<button class="pill red qpill" data-act="queues" title="' + (fi.wh < HOUR ? 'Storehouse ' + fullTxt(fi.wh) + '. ' : '') + (fi.gr < HOUR ? 'Granary ' + fullTxt(fi.gr) : '') + '"><svg class="ic" viewBox="0 0 24 24"><use href="#e-' + (isG ? 'wheat' : 'crate') + '"/></svg>' + (both ? '<svg class="ic" viewBox="0 0 24 24"><use href="#e-' + (isG ? 'crate' : 'wheat') + '"/></svg>' : '') + ' ' + (sm <= 0 ? 'full' : shortDur(sm)) + '</button>'; }
  if (isProtected()) al += '<span class="pill blue" role="button" tabindex="0" data-act="tab" data-tab="empire" style="cursor:pointer" title="Open protection settings">Protection ' + tm(S.protectionEnd) + '</span>';
  var inc = S.moves.filter(function (m) { return m.owner === 'n'; }).sort(function (a, b) { return a.arrive - b.arrive; });
  if (inc.length) al += '<button class="pill red" data-act="incoming" data-vid="' + inc[0].target + '">' + inc.length + ' incoming ' + tm(inc[0].arrive) + '</button>';
  if (S.endgame && !S.won) al += '<span class="pill red">Ashen Host awake</span>';
  var el = $('alerts'); if (el.innerHTML !== al && !el.contains(document.activeElement)) el.innerHTML = al;
}

// ---------- layout positions ----------
function ring(n, rx, ry, off) { var a = []; for (var i = 0; i < n; i++) { var t = (i / n) * Math.PI * 2 - Math.PI / 2 + (off || 0); a.push([50 + rx * Math.cos(t), 50 + ry * Math.sin(t)]); } return a; }
var FIELD_POS = ring(6, 22, 22, Math.PI / 6).concat(ring(12, 40, 40, 0));
var SLOT_POS = ring(8, 19, 21, Math.PI / 8).concat(ring(12, 38, 37, Math.PI / 12));

// ---------- #36 scenes: the walled village and the fields around it ----------
var TER_BASE = ['#2f5222', '#8f7e48', '#6d7468', '#7fa64a'];
// the land around a village, from the real map around (vx, vy): soft blended ground, then trees, hills,
// peaks and farm plots drawn back to front, a stream at the edge and a dark rim (#39)
function sceneLand(vx, vy, W, H, cols, rows, inside) {
  var cw = W / cols, ch = H / rows, f = function (n) { return n.toFixed(1); };
  var g = '<defs><filter id="slsoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="' + f(Math.min(cw, ch) * 0.35) + '"/></filter>' +
    '<radialGradient id="slvig" cx="50%" cy="48%" r="70%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#0a0804" stop-opacity="0.55"/></radialGradient></defs>' +
    '<rect width="' + W + '" height="' + H + '" fill="' + TER_BASE[3] + '"/><g filter="url(#slsoft)">';
  var items = [], seedR = seeded(S.seed * 13 + (vx + 300) * 7 + (vy + 300) * 3);
  for (var c = 0; c < cols; c++) for (var r = 0; r < rows; r++) {
    var mx = vx + c - Math.floor(cols / 2), my = vy + Math.floor(rows / 2) - r, t = inMap(mx, my) ? terrainAt(mx, my) : 3;
    var x0 = c * cw, y0 = r * ch;
    g += '<ellipse cx="' + f(x0 + cw / 2) + '" cy="' + f(y0 + ch / 2) + '" rx="' + f(cw * 0.78) + '" ry="' + f(ch * 0.78) + '" fill="' + TER_BASE[t] + '"/>';
    var rng = seeded(S.seed * 7 + (mx + 300) * 1009 + (my + 300) * 31);
    if (t === 0) { // a wood: trees in clumps
      for (var k = 0; k < 2; k++) {
        var kx = x0 + cw * (0.25 + rng() * 0.5), ky = y0 + ch * (0.25 + rng() * 0.5);
        for (var i = 0; i < 6; i++) {
          var x = kx + (rng() - 0.5) * cw * 0.7, y = ky + (rng() - 0.5) * ch * 0.6, s = 10 + rng() * 9;
          if (inside && inside(x, y + s)) continue;
          items.push([y + s, '<rect x="' + f(x - 1.5) + '" y="' + f(y + s - 2) + '" width="3" height="5" fill="#4a3018"/><path d="M' + f(x) + ' ' + f(y) + 'l' + f(s / 2) + ' ' + f(s) + 'h-' + f(s) + 'z" fill="' + (rng() < 0.5 ? '#1f4019' : '#2c5a22') + '"/><path d="M' + f(x) + ' ' + f(y + 3) + 'l' + f(s / 3) + ' ' + f(s * 0.6) + 'h-' + f(s / 1.5) + 'z" fill="#3c7a2e"/>']);
        }
      }
    } else if (t === 1) { // rolling clay hills
      for (var i2 = 0; i2 < 2; i2++) {
        var hx = x0 + cw * (0.2 + rng() * 0.6), hy = y0 + ch * (0.3 + rng() * 0.5), hw = 16 + rng() * 14;
        if (inside && inside(hx, hy)) continue;
        items.push([hy, '<path d="M' + f(hx - hw) + ' ' + f(hy) + 'q' + f(hw) + ' -' + f(hw * 0.8) + ' ' + f(hw * 2) + ' 0z" fill="#7a6838"/><path d="M' + f(hx - hw * 0.5) + ' ' + f(hy - hw * 0.25) + 'q' + f(hw * 0.4) + ' -' + f(hw * 0.3) + ' ' + f(hw * 0.8) + ' -' + f(hw * 0.1) + '" stroke="#a88f58" stroke-width="2" fill="none"/>']);
      }
    } else if (t === 2) { // a ridge of peaks
      var n = 3;
      for (var i3 = 0; i3 < n; i3++) {
        var px = x0 + cw * (0.15 + i3 * 0.35 + (rng() - 0.5) * 0.15), py = y0 + ch * (0.45 + (rng() - 0.5) * 0.3), m = 14 + rng() * 14;
        if (inside && inside(px, py + m)) continue;
        items.push([py + m, '<path d="M' + f(px) + ' ' + f(py) + 'l' + f(m) + ' ' + f(m * 1.1) + 'h-' + f(m * 2) + 'z" fill="#55595e"/><path d="M' + f(px) + ' ' + f(py) + 'l' + f(m) + ' ' + f(m * 1.1) + 'h-' + f(m * 0.7) + 'z" fill="#44474b"/><path d="M' + f(px) + ' ' + f(py) + 'l' + f(m * 0.32) + ' ' + f(m * 0.36) + 'l-' + f(m * 0.14) + ' ' + f(m * 0.08) + 'l-' + f(m * 0.18) + ' -' + f(m * 0.06) + 'l-' + f(m * 0.18) + ' ' + f(m * 0.06) + 'z" fill="#eef2f4"/>']);
      }
    } else { // meadow: a neat farm plot now and then, flowers
      if (rng() < 0.45) {
        var fx = x0 + cw * (0.15 + rng() * 0.4), fy = y0 + ch * (0.2 + rng() * 0.4), fw = cw * 0.45, fh = ch * 0.28;
        if (!(inside && (inside(fx, fy) || inside(fx + fw, fy + fh)))) {
          var furrow = ''; for (var l = 1; l < 4; l++) furrow += 'M' + f(fx + 2) + ' ' + f(fy + fh * l / 4) + 'h' + f(fw - 4);
          items.push([fy, '<rect x="' + f(fx) + '" y="' + f(fy) + '" width="' + f(fw) + '" height="' + f(fh) + '" rx="3" fill="' + (rng() < 0.6 ? '#c9b04a' : '#9aa84a') + '" stroke="#6f6a30" stroke-width="1.5"/><path d="' + furrow + '" stroke="#a88f2a" stroke-width="1.2"/>']);
        }
      }
      for (var i4 = 0; i4 < 3; i4++) { var bx = x0 + rng() * cw, by = y0 + rng() * ch; if (!(inside && inside(bx, by))) items.push([by, '<rect x="' + f(bx) + '" y="' + f(by) + '" width="2" height="2" fill="' + (rng() < 0.5 ? '#e8d870' : '#f4f0e0') + '"/>']); }
    }
  }
  g += '</g>';
  // a stream along one side of the picture
  var left = seedR() < 0.5, sx = left ? W * 0.06 : W * 0.94, d = 'M' + f(sx) + ' -10';
  for (var y5 = 0; y5 <= H + 40; y5 += 40) d += ' Q' + f(sx + (seedR() - 0.5) * 50) + ' ' + f(y5 + 20) + ' ' + f(sx + (seedR() - 0.5) * 24) + ' ' + f(y5 + 40);
  if (!inside || !inside(sx, H / 2)) g += '<path d="' + d + '" stroke="#2e5a7a" stroke-width="9" fill="none" stroke-linecap="round"/><path d="' + d + '" stroke="#5f9ac0" stroke-width="4" fill="none" stroke-linecap="round"/>';
  items.sort(function (a, b) { return a[0] - b[0]; });
  g += items.map(function (it) { return it[1]; }).join('');
  return g + '<rect width="' + W + '" height="' + H + '" fill="url(#slvig)" pointer-events="none"/>';
}
// a people's wall around an ellipse; it gets taller and gains towers as it levels up
function wallRingSvg(tr, cx, cy, rx, ry, lvl, small) {
  var e = function (dy, col, w, dash) { return '<ellipse cx="' + cx + '" cy="' + (cy + dy).toFixed(1) + '" rx="' + rx + '" ry="' + ry + '" fill="none" stroke="' + col + '" stroke-width="' + w.toFixed(1) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>'; };
  if (!lvl) return e(0, '#ffffff88', 2, '6 6');
  var k = small ? 0.5 : 1, h = (5 + lvl * 0.8) * k, g = '', n = lvl >= 20 ? 10 : lvl >= 14 ? 8 : lvl >= 7 ? 4 : 0;
  if (tr === 'highmarch') g += e(4 * k, '#5a5348', h + 4 * k) + e(0, '#d8cfb8', h) + e(-h / 2, '#efe8d6', 3 * k, '6 5');
  else if (tr === 'stoneborn') g += e(5 * k, '#4a3520', h + 10 * k) + e(0, '#7a5a3a', h + 6 * k) + e(-h / 2, '#6f9440', 4 * k) + e(0, '#8a8f80', 4 * k, '4 10');
  else {
    g += e(4 * k, '#1c3314', h + 4 * k) + e(0, '#3f5f22', h) + e(-h / 3, '#6a4a26', 2.5 * k, '2 5');
    var spikes = Math.round(40 + lvl * 2);
    for (var t = 0; t < spikes; t++) { var a = t / spikes * Math.PI * 2, x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry - h / 2; g += '<path d="M' + (x - 3 * k).toFixed(1) + ' ' + y.toFixed(1) + 'l' + (3 * k).toFixed(1) + ' -' + (5 + lvl * 0.15) * k + 'l' + (3 * k).toFixed(1) + ' ' + (5 + lvl * 0.15) * k + 'z" fill="#2a4a1a"/>'; }
  }
  for (var i = 0; i < n; i++) {
    var a2 = -Math.PI / 2 + (i + 0.5) / n * Math.PI * 2; if (Math.abs(a2 - Math.PI / 2) < 0.35) continue;
    var tx = cx + Math.cos(a2) * rx, ty = cy + Math.sin(a2) * ry, s2 = k * (0.8 + lvl / 40);
    if (tr === 'highmarch') g += '<g transform="translate(' + tx.toFixed(1) + ' ' + ty.toFixed(1) + ') scale(' + s2.toFixed(2) + ')"><rect x="-11" y="-26" width="22" height="30" fill="#d8cfb8" stroke="#5a5348" stroke-width="2"/><path d="M-14 -26l14 -16l14 16z" fill="#a8322a" stroke="#5a1a14" stroke-width="2"/><rect x="-3" y="-18" width="6" height="8" fill="#2a2520"/></g>';
    else if (tr === 'stoneborn') g += '<g transform="translate(' + tx.toFixed(1) + ' ' + ty.toFixed(1) + ') scale(' + s2.toFixed(2) + ')"><rect x="-13" y="-20" width="26" height="24" fill="#8a8f80" stroke="#3a3a34" stroke-width="2"/><rect x="-13" y="-26" width="6" height="6" fill="#8a8f80" stroke="#3a3a34" stroke-width="2"/><rect x="-3" y="-26" width="6" height="6" fill="#8a8f80" stroke="#3a3a34" stroke-width="2"/><rect x="7" y="-26" width="6" height="6" fill="#8a8f80" stroke="#3a3a34" stroke-width="2"/></g>';
    else g += '<g transform="translate(' + tx.toFixed(1) + ' ' + ty.toFixed(1) + ') scale(' + s2.toFixed(2) + ')"><rect x="-2" y="-30" width="4" height="32" fill="#6a4a26"/><rect x="-12" y="-34" width="24" height="8" fill="#8a5a2b" stroke="#3a2410" stroke-width="2"/><path d="M-13 -34l13 -10l13 10z" fill="#3f6a2c"/></g>';
  }
  var gc = tr === 'highmarch' ? ['#d8cfb8', '#a8322a'] : tr === 'stoneborn' ? ['#8a8f80', '#b07a3a'] : ['#8a5a2b', '#3f6a2c'];
  g += '<g transform="translate(' + cx + ' ' + (cy + ry) + ') scale(' + k + ')"><rect x="-26" y="-30" width="52" height="34" fill="' + gc[0] + '" stroke="#2a2520" stroke-width="2"/><path d="M-10 4v-16a10 10 0 0 1 20 0v16z" fill="#2a1a10"/><rect x="-30" y="-36" width="60" height="7" fill="' + gc[1] + '" stroke="#2a2520" stroke-width="2"/></g>';
  return g;
}
var VS = { W: 640, H: 480 };
VS.cx = VS.W / 2; VS.cy = VS.H * 0.44; VS.rx = VS.W * 0.4; VS.ry = VS.H * 0.36;
// building plots: 19 = Great Hall in the plaza, 20-26 the inner ring, 27-38 the outer ring (none in front of the gate)
var VSLOT = (function () {
  var p = { 19: [0, -0.06] }, s = 20;
  for (var i = 0; i < 7; i++) { var a = i / 7 * Math.PI * 2 - Math.PI / 2 + 0.45; p[s++] = [Math.cos(a) * 0.36, Math.sin(a) * 0.34]; }
  for (var j = 0; j < 13; j++) { var b = j / 13 * Math.PI * 2 - Math.PI / 2 + 0.24; var q = [Math.cos(b) * 0.76, Math.sin(b) * 0.72]; if (Math.abs(q[0]) < 0.2 && q[1] > 0.6) continue; if (s <= 38) p[s++] = q; }
  var o = {}; for (var k in p) o[k] = [(VS.cx + p[k][0] * VS.rx) / VS.W * 100, (VS.cy + p[k][1] * VS.ry) / VS.H * 100];
  return o;
})();
function vInside(x, y, pad) { return Math.pow((x - VS.cx) / (VS.rx + pad), 2) + Math.pow((y - VS.cy) / (VS.ry + pad), 2) < 1; }
function viewVillageClassic(v) {
  var tr = S.people, W = VS.W, H = VS.H, cx = VS.cx, cy = VS.cy, rx = VS.rx, ry = VS.ry, wl = v.b[40], wlv = wl ? wl.lvl : 0;
  var g = sceneLand(v.x, v.y, W, H, 9, 7, function (x, y) { return vInside(x, y, 26) || (Math.abs(x - cx) < 30 && y > cy); });
  g += '<rect x="' + (cx - 14) + '" y="' + (cy + ry) + '" width="28" height="' + (H - cy - ry) + '" fill="#a88a5a"/><rect x="' + (cx - 14) + '" y="' + (cy + ry) + '" width="28" height="' + (H - cy - ry) + '" fill="none" stroke="#7a6038" stroke-width="2" stroke-dasharray="3 6"/>';
  g += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="' + (tr === 'stoneborn' ? '#8a8a76' : tr === 'eldwood' ? '#5f8a3a' : '#8fb352') + '"/>';
  g += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (rx * 0.55) + '" ry="' + (ry * 0.55) + '" fill="none" stroke="#b49a6a" stroke-width="16"/><ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (rx * 0.55) + '" ry="' + (ry * 0.55) + '" fill="none" stroke="#8a7448" stroke-width="2" stroke-dasharray="4 4"/>';
  g += '<rect x="' + (cx - 8) + '" y="' + (cy - ry) + '" width="16" height="' + (ry * 2) + '" fill="#b49a6a"/><rect x="' + (cx - rx) + '" y="' + (cy - 8) + '" width="' + (rx * 2) + '" height="16" fill="#b49a6a"/>';
  g += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="34" ry="24" fill="#c8b07a" stroke="#8a7448" stroke-width="2"/>';
  var btn = '';
  var place = function (s, xy, wide) {
    var b = v.b[s], st = 'left:' + xy[0].toFixed(1) + '%;top:' + xy[1].toFixed(1) + '%' + (wide ? ';width:' + wide + '%' : '');
    if (!b) return '<button class="vslot empty" style="' + st + '" data-act="slot" data-s="' + s + '" aria-label="Empty building site">+</button>';
    return '<button class="vslot' + (queuedLevels(v, 'b', s) ? ' busy' : '') + '" style="' + st + '" data-act="slot" data-s="' + s + '" title="' + esc(BUILD[b.id].name) + ' ' + b.lvl + '"><span class="lv ' + badgeCls(v, 'b', s) + '">' + b.lvl + '</span>' + bldArt(b.id, null, b.lvl) + '<span class="nm">' + shortName(b.id) + '</span></button>';
  };
  for (var s = 19; s <= 38; s++) { var pos = VSLOT[s]; if (s === 19 && v.spire) pos = [50, (VS.cy - 0.6 * VS.ry) / H * 100]; btn += place(s, pos, s === 19 && !v.spire ? 15 : 0); }
  if (v.spire) btn += place(41, [50, 44], 20);
  // the Muster Field outside the gate
  var mx = (cx + 78) / W * 100, my = (cy + ry + 30) / H * 100, rb = v.b[39];
  btn += '<button class="vslot muster' + (rb ? '' : ' empty') + (queuedLevels(v, 'b', 39) ? ' busy' : '') + '" style="left:' + mx.toFixed(1) + '%;top:' + my.toFixed(1) + '%" data-act="slot" data-s="39" title="Muster Field">' + (rb ? '<span class="lv ' + badgeCls(v, 'b', 39) + '">' + rb.lvl + '</span>' + bldArt('musterField', null, rb.lvl) : '') + '<span class="nm">Muster Field</span></button>';
  var wallName = BUILD[people().wall].name;
  btn += '<button class="wallbtn vwall" data-act="slot" data-s="40">' + (wl ? esc(BUILD[wl.id].name) + ' ' + wl.lvl : 'Build a ' + esc(wallName)) + '</button>';
  var list = Object.keys(v.b).map(function (k) { return v.b[k]; }).filter(function (b) { return b.lvl > 0; }).sort(function (a, b) { return b.lvl - a.lvl; });
  return '<div class="grid"><div><div class="vscene">' + '<svg class="vbg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' + g + '</svg>' +
    '<svg class="vtop" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' + wallRingSvg(tr, cx, cy, rx, ry, wlv) + '</svg>' + ambience(v.spire ? 18 : 10) + btn + '</div>' +
    '<p class="muted boardnote">Tap a building to open it, a + to build, the wall sign or gate for the ' + esc(wallName) + '. The land outside is what lies around ' + esc(v.name) + ' on the map.</p></div><div>' + movesBox(v) + queueCard(v) +
    '<div class="card"><h2>' + esc(v.name) + '</h2><div class="row"><input id="vname" value="' + esc(v.name) + '" aria-label="Village name" maxlength="30"><button class="small" data-act="rename">Rename</button></div>' +
    '<p class="muted">Coordinates (' + v.x + ', ' + v.y + ') · Population ' + fmt(population(v)) + '' + (isCapital(v) ? ' · Capital' : '') + (v.spire ? ' · Dawnspire village' : '') + '</p>' +
    '<p>' + list.map(function (b) { return esc(BUILD[b.id].name) + ' ' + b.lvl; }).join(' · ') + '</p></div>' + '</div></div>';
}
// one field as a patch of land; stage 1 (levels 0-3), 2 (4-7), 3 (8+)
function fieldArt(t, l, held) {
  var st = l >= 8 ? 3 : l >= 4 ? 2 : 1, g = '';
  if (!held && t >= 0) { var fk = 'field-' + ['wood', 'clay', 'iron', 'grain'][t] + (t === 0 && S && S.people === 'stoneborn' ? '-stoneborn' : '') + '-' + st;
    if (IMG_READY[fk]) return '<img class="fart pimg" src="img/' + fk + '.webp" alt="" draggable="false" loading="lazy">'; }
  if (held) { // a patch held by kobolds (Dec 14): scrub, a crude hide tent and a few small figures
    g += '<ellipse cx="50" cy="44" rx="44" ry="28" fill="#6f7a4a"/><ellipse cx="50" cy="46" rx="30" ry="17" fill="#5a5f3a"/>';
    g += '<path d="M30 52l12 -22l12 22z" fill="#7a5a3a" stroke="#3a2614" stroke-width="2"/><path d="M40 52l2 -10l2 10z" fill="#2a1a10"/>';
    [[62, 46], [72, 52], [56, 58]].slice(0, Math.min(3, 1 + Math.floor(held / 5))).forEach(function (p) { g += '<circle cx="' + p[0] + '" cy="' + (p[1] - 7) + '" r="3.5" fill="#8a6a3a" stroke="#2a1a10"/><rect x="' + (p[0] - 3) + '" y="' + (p[1] - 4) + '" width="6" height="8" fill="#6b4a2a" stroke="#2a1a10"/><path d="M' + (p[0] + 4) + ' ' + (p[1] - 12) + 'v14" stroke="#4a3018" stroke-width="1.5"/>'; });
    [[18, 36], [80, 32], [24, 60]].forEach(function (p) { g += '<path d="M' + p[0] + ' ' + p[1] + 'l-4 6h8z" fill="#3c5a2a"/>'; });
    return '<svg class="fart" viewBox="0 0 100 72" aria-hidden="true" shape-rendering="crispEdges">' + g + '</svg>';
  }
  if (!(t >= 0)) { // an empty patch: bare tilled earth with a stake
    g += '<ellipse cx="50" cy="44" rx="42" ry="26" fill="#9a7a4a"/><ellipse cx="50" cy="44" rx="34" ry="19" fill="#86683c"/>';
    for (var e = 0; e < 4; e++) g += '<path d="M' + (24 + e * 4) + ' ' + (36 + e * 5) + 'h' + (52 - e * 8) + '" stroke="#6f5530" stroke-width="2"/>';
    g += '<rect x="48" y="24" width="3" height="14" fill="#5a3a1a"/>';
    return '<svg class="fart" viewBox="0 0 100 72" aria-hidden="true" shape-rendering="crispEdges">' + g + '</svg>';
  }
  if (t === 0) {
    g += '<ellipse cx="50" cy="44" rx="46" ry="30" fill="#3c6a2a"/>';
    var tr = [[22, 30], [38, 22], [58, 26], [74, 34], [30, 48], [64, 50], [46, 40], [80, 52]].slice(0, 2 + st * 2);
    tr.forEach(function (p) { g += '<rect x="' + (p[0] - 1.5) + '" y="' + (p[1] + 8) + '" width="3" height="5" fill="#4a3018"/><path d="M' + p[0] + ' ' + (p[1] - 8) + 'l8 16h-16z" fill="#1f4019"/><path d="M' + p[0] + ' ' + (p[1] - 5) + 'l5 10h-10z" fill="#3c7a2e"/>'; });
    if (st >= 2) g += '<rect x="44" y="50" width="16" height="10" fill="#a8743a" stroke="#3a2410"/><path d="M42 50l10 -8l10 8z" fill="#6b4a2a"/>';
    if (st >= 3) g += '<rect x="18" y="60" width="18" height="4" fill="#8a5a2b"/><rect x="20" y="56" width="18" height="4" fill="#a8743a"/>';
  } else if (t === 1) {
    g += '<ellipse cx="50" cy="44" rx="' + (34 + st * 4) + '" ry="' + (22 + st * 3) + '" fill="#b0603a"/><ellipse cx="50" cy="46" rx="' + (18 + st * 4) + '" ry="' + (11 + st * 2) + '" fill="#7a3a20"/>';
    for (var q = 0; q < st * 2; q++) g += '<rect x="' + (70 + (q % 2) * 7) + '" y="' + (22 + Math.floor(q / 2) * 6) + '" width="6" height="5" fill="#d07a4a" stroke="#5a2a14"/>';
    if (st >= 3) g += '<path d="M14 30h12v-10l-6 -4l-6 4z" fill="#8a4a2a" stroke="#3a1a0a"/>';
  } else if (t === 2) {
    g += '<path d="M' + (12 - st * 2) + ' 66L' + (40 - st) + ' ' + (18 - st * 3) + 'L58 26L' + (88 + st * 2) + ' 66z" fill="#6e7378" stroke="#3a3d40" stroke-width="2"/><path d="M44 66v-12a8 8 0 0 1 16 0v12z" fill="#1a1a1a" stroke="#6b4a2a" stroke-width="3"/>';
    if (st >= 2) g += '<rect x="66" y="56" width="14" height="8" fill="#6b4a2a"/><rect x="68" y="51" width="10" height="5" fill="#9aa0a8"/>';
    if (st >= 3) g += '<path d="M20 66l6 -6h10l6 6" fill="#9aa0a8" stroke="#3a3d40"/><path d="M78 30v-14h8" stroke="#5a3a1a" stroke-width="3" fill="none"/>';
  } else {
    var w = 56 + st * 12, h = 32 + st * 6, x = 50 - w / 2, y = 42 - h / 2;
    g += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + (st === 1 ? '#7fa64a' : '#d8b84a') + '" stroke="' + (st === 1 ? '#4f7a2a' : '#8a6a20') + '" stroke-width="2"/>';
    for (var r = 1; r < 5; r++) g += '<path d="M' + x + ' ' + (y + r * h / 5) + 'h' + w + '" stroke="' + (st === 1 ? '#5f8a3a' : '#b8952a') + '" stroke-width="2"/>';
    if (st >= 2) g += '<rect x="' + (x + w - 12) + '" y="' + (y - 10) + '" width="3" height="12" fill="#5a3a1a"/><rect x="' + (x + w - 17) + '" y="' + (y - 8) + '" width="13" height="3" fill="#5a3a1a"/>';
    if (st >= 3) g += '<rect x="' + (x + 2) + '" y="' + (y - 14) + '" width="16" height="12" fill="#a8322a" stroke="#3a1a0a"/><path d="M' + x + ' ' + (y - 14) + 'l10 -6l10 6z" fill="#6b2a1a"/>';
  }
  return '<svg class="fart" viewBox="0 0 100 72" aria-hidden="true" shape-rendering="crispEdges">' + g + '</svg>';
}
var FSLOT = (function () {
  var o = [];
  for (var i = 0; i < 6; i++) { var a = i / 6 * Math.PI * 2; o.push([50 + Math.cos(a) * 21, 50 + Math.sin(a) * 23]); }
  for (var j = 0; j < 12; j++) { var b = j / 12 * Math.PI * 2 + 0.26; o.push([50 + Math.cos(b) * 39, 50 + Math.sin(b) * 40]); }
  return o;
})();
function viewFieldsClassic(v) {
  var W = 640, H = 480, cx = W / 2, cy = H / 2, wl = v.b[40];
  var g = sceneLand(v.x, v.y, W, H, 9, 7, function (x, y) { return Math.pow((x - cx) / (W * 0.49), 2) + Math.pow((y - cy) / (H * 0.49), 2) < 1; });
  g += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (W * 0.47) + '" ry="' + (H * 0.47) + '" fill="#86a85a"/>';
  [0, 1, 2, 3].forEach(function (k) { var a = k * Math.PI / 2 + Math.PI / 4; g += '<path d="M' + cx + ' ' + cy + 'L' + (cx + Math.cos(a) * W).toFixed(0) + ' ' + (cy + Math.sin(a) * H).toFixed(0) + '" stroke="#b49a6a" stroke-width="10"/>'; });
  g += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (W * 0.085) + '" ry="' + (H * 0.075) + '" fill="' + (S.people === 'stoneborn' ? '#8a8a76' : S.people === 'eldwood' ? '#5f8a3a' : '#8fb352') + '"/>';
  var plots = v.ft.map(function (t, i) {
    var p = FSLOT[i], held = kobAt(v, i), empty = !(t >= 0), busy = queuedLevels(v, 'f', i) || queuedLevels(v, 'fc', i) || patchClearing(v, i);
    var nm = held ? 'Held by ' + held + ' kobolds' : empty ? 'Empty patch' : FIELD_BASE[t].name + ' level ' + v.f[i];
    return '<button class="fpatch t' + (empty ? 'e' : t) + (held ? ' held' : '') + (busy ? ' busy' : '') + '" style="left:' + p[0].toFixed(1) + '%;top:' + p[1].toFixed(1) + '%" data-act="field" data-i="' + i + '" aria-label="' + nm + '" title="' + nm + '">' + fieldArt(t, v.f[i], held) + '<b class="' + badgeCls(v, 'f', i) + '">' + (held ? held : empty ? '+' : v.f[i]) + '</b></button>';
  }).join('');
  var town = '<svg class="vtop" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' + wallRingSvg(S.people, cx, cy, W * 0.085, H * 0.075, wl ? wl.lvl : 0, true) + '</svg>';
  return '<div class="grid"><div><div class="fscene"><svg class="vbg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' + g + '</svg>' + town +
    '<button class="ftown" data-act="tab" data-tab="village" title="Open ' + esc(v.name) + '">' + bldArt('main') + '<span>' + esc(v.name) + '</span></button>' + plots + '</div>' +
    '<p class="muted boardnote">Tap a patch to build on it or upgrade it; fields grow as they level. Patches held by kobolds must be cleared first. ' + (isCapital(v) ? 'Capital: fields go to level 20.' : 'Fields go to level 10 (20 in a capital with a Throne Keep).') + '</p></div>' +
    '<div>' + movesBox(v) + questHint() + queueCard(v) + prodCard(v) + troopsCard(v) + '</div></div>';
}

// ---------- painted village and fields boards (Efraim, Dec 14) ----------
// One painted picture per people (walled / open village, fields), the same strict layout for all: 20 building plots, 18 field patches.
// Pinch or wheel to zoom, drag to move. Zoomed out it is an overview (no tablets, a tap zooms in); zoomed in the stone tablets
// show the levels and every building or patch can be tapped. The old drawn boards stay as a Settings option (S.settings.classicView).
var PV_PLOTS = [[0.5, 0.46], [0.5, 0.225], [0.42, 0.276], [0.58, 0.276], [0.5, 0.34], [0.16, 0.39], [0.16, 0.46], [0.16, 0.53], [0.31, 0.4], [0.31, 0.46], [0.31, 0.52],
  [0.84, 0.39], [0.84, 0.46], [0.84, 0.53], [0.69, 0.4], [0.69, 0.46], [0.69, 0.52], [0.42, 0.644], [0.58, 0.644], [0.5, 0.58]]; // plot 1 (slot 19) = Great Hall, then slots 20-38
var PF_PATCH = (function () { var o = [], C = [540, 900];
  [-50, 0, 50, 130, 180, 230].forEach(function (g) { var a = g * Math.PI / 180; o.push([(C[0] + Math.cos(a) * 290) / 1080, (C[1] + Math.sin(a) * 330) / 1920]); });
  [-68, -42, -15, 15, 42, 68, 112, 138, 165, 195, 222, 248].forEach(function (g) { var a = g * Math.PI / 180; o.push([(C[0] + Math.cos(a) * 430) / 1080, (C[1] + Math.sin(a) * 640) / 1920]); });
  return o; })();
var PZ_FAR = 1.5, PZ_MAX = 4;
function pzState(key) {
  UI.pz = UI.pz || (function () { try { return JSON.parse(localStorage.getItem('aldvaren-view') || '{}'); } catch (e) { return {}; } })();
  var o = UI.pz[key]; // a view saved by the old pinch bug can hold null/NaN: start that screen fresh
  if (!o || !isFinite(o.s) || !isFinite(o.x) || !isFinite(o.y) || o.x === null || o.y === null || o.s === null) UI.pz[key] = key === 'village' ? { s: 1.8, x: 0.5, y: 0.46 } : { s: 1.6, x: 0.5, y: 0.47 };
  return UI.pz[key];
}
// The scene fills the whole screen area (Efraim, Dec 14: no frame). The picture covers it (keeps 9:16), so the screen shows
// a part of it even fully zoomed out; PZ_R[key] = screen size / picture size (w, h), measured after layout.
var PZ_R = {};
function pzR(key) { return PZ_R[key] || { w: 1, h: 0.6 }; }
function pzClamp(st, key) {
  var r = pzR(key); st.s = Math.max(1, Math.min(PZ_MAX, st.s));
  var hx = Math.min(0.5, r.w / 2 / st.s), hy = Math.min(0.5, r.h / 2 / st.s);
  st.x = Math.max(hx, Math.min(1 - hx, st.x)); st.y = Math.max(hy, Math.min(1 - hy, st.y)); return st;
}
function pzStyle(st, key) { pzClamp(st, key); return 'transform:translate(calc(50cqw - ' + (st.x * st.s * 100).toFixed(3) + '%),calc(50cqh - ' + (st.y * st.s * 100).toFixed(3) + '%)) scale(' + st.s.toFixed(3) + ')'; }
function pzSave() { try { localStorage.setItem('aldvaren-view', JSON.stringify(UI.pz || {})); } catch (e) { } }
function pzApply(wrap) {
  var key = wrap.dataset.pz, st = pzState(key), z = wrap.querySelector('.pzoom'); if (!z) return;
  if (z.offsetWidth && z.offsetHeight) PZ_R[key] = { w: wrap.clientWidth / z.offsetWidth, h: wrap.clientHeight / z.offsetHeight };
  z.style.transform = pzStyle(st, key).slice(10); wrap.classList.toggle('far', st.s < PZ_FAR); wrap.style.setProperty('--pzs', st.s.toFixed(3));
}
function ptab(cls, txt) { return '<b class="ptab ' + (cls || '') + '">' + (cls === 'bq' ? '<i class="ham">⚒</i>' : '') + txt + '</b>'; }
function pscene(key, img, inner, extra) {
  var st = pzState(key);
  return '<div class="pzwrap pscene p' + key.charAt(0) + (st.s < PZ_FAR ? ' far' : '') + '" data-pz="' + key + '" style="--pzs:' + st.s.toFixed(3) + '"><div class="pzoom" style="' + pzStyle(st, key) + '">' +
    '<img class="pzbg" src="' + img + '" alt="" draggable="false">' + inner + '</div>' + (extra || '') + '<div class="pzhint">Tap or pinch to zoom in · drag to move</div></div>';
}
function paintedVillage(v) {
  var wl = v.b[40], img = 'img/scene-village-' + S.people + (wl && wl.lvl > 0 ? '' : '-open') + '.webp', h = '';
  var place = function (s, xy, cls) {
    var b = v.b[s], st = 'left:' + (xy[0] * 100).toFixed(2) + '%;top:' + (xy[1] * 100).toFixed(2) + '%';
    if (!b) return '<button class="pplot empty ' + (cls || '') + '" style="' + st + '" data-act="slot" data-s="' + s + '" aria-label="Empty building plot">' + ptab('bempty', '+') + '</button>';
    return '<button class="pplot ' + (cls || '') + (queuedLevels(v, 'b', s) ? ' busy' : '') + '" style="' + st + '" data-act="slot" data-s="' + s + '" title="' + esc(BUILD[b.id].name) + ' ' + b.lvl + '">' + bldArt(b.id, null, b.lvl) + ptab(badgeCls(v, 'b', s), b.lvl) + '<span class="nm">' + shortName(b.id) + '</span></button>';
  };
  for (var s = 19; s <= 38; s++) h += place(s, PV_PLOTS[s - 19], s === 19 ? 'big' : '');
  if (v.spire) h += place(41, [0.5, 0.70], 'big spire');
  var rb = v.b[39];
  h += '<button class="pplot muster' + (rb ? '' : ' empty') + (queuedLevels(v, 'b', 39) ? ' busy' : '') + '" style="left:78%;top:78%" data-act="slot" data-s="39" title="Muster Field">' + (rb ? bldArt('musterField', null, rb.lvl) + ptab(badgeCls(v, 'b', 39), rb.lvl) : ptab('bempty', '+')) + '<span class="nm">Muster Field</span></button>';
  h += '<button class="pplot pwall' + (queuedLevels(v, 'b', 40) ? ' busy' : '') + '" style="left:28.5%;top:67%" data-act="slot" data-s="40" title="' + esc(BUILD[people().wall].name) + '">' + ptab(wl ? badgeCls(v, 'b', 40) : 'bempty', wl ? wl.lvl : '+') + '<span class="nm">' + esc(BUILD[people().wall].name) + '</span></button>';
  return pscene('village', img, h);
}
function paintedFields(v) {
  var h = v.ft.map(function (t, i) {
    var p = PF_PATCH[i], held = kobAt(v, i), empty = !(t >= 0), busy = queuedLevels(v, 'f', i) || queuedLevels(v, 'fc', i) || patchClearing(v, i);
    var nm = held ? 'Held by ' + held + ' kobolds' : empty ? 'Empty patch' : FIELD_BASE[t].name + ' level ' + v.f[i];
    return '<button class="ppatch' + (held ? ' held' : '') + (empty && !held ? ' empty' : '') + (busy ? ' busy' : '') + '" style="left:' + (p[0] * 100).toFixed(2) + '%;top:' + (p[1] * 100).toFixed(2) + '%" data-act="field" data-i="' + i + '" aria-label="' + nm + '" title="' + nm + '">' +
      (empty && !held ? '' : fieldArt(t, v.f[i], held)) + ptab(badgeCls(v, 'f', i), held ? held : empty ? '+' : v.f[i]) + '</button>';
  }).join('');
  h += '<button class="ptown" style="left:50%;top:46.9%" data-act="tab" data-tab="village" title="Open ' + esc(v.name) + '"><span>' + esc(v.name) + '</span></button>';
  return pscene('fields', 'img/scene-fields-' + S.people + '.webp', h);
}
function viewVillage(v) {
  var h = viewVillageClassic(v); if (S.settings && S.settings.classicView) return h;
  var i = h.indexOf('<div class="vscene">'), j = h.indexOf('<p class="muted boardnote">'); if (i < 0 || j < 0) return h;
  return h.slice(0, i) + paintedVillage(v) + h.slice(h.indexOf('</p>', j) + 4);
}
function viewFields(v) {
  var h = viewFieldsClassic(v); if (S.settings && S.settings.classicView) return h;
  var i = h.indexOf('<div class="fscene">'), j = h.indexOf('<p class="muted boardnote">'); if (i < 0 || j < 0) return h;
  return h.slice(0, i) + paintedFields(v) + h.slice(h.indexOf('</p>', j) + 4);
}
// gestures: one finger or the mouse drags, two fingers pinch, the wheel zooms; a tap on the overview zooms in there
(function () {
  var pts = {}, g = null, block = 0;
  // picture size on screen at zoom 1 (px): the screen area divided by PZ_R
  function pic(wrap) { var r = wrap.getBoundingClientRect(), q = pzR(wrap.dataset.pz); return { r: r, w: r.width / q.w, h: r.height / q.h }; }
  function rel(wrap, x, y) { var d = pic(wrap), r = d.r, st = pzState(wrap.dataset.pz); return { fx: st.x + (x - r.left - r.width / 2) / d.w / st.s, fy: st.y + (y - r.top - r.height / 2) / d.h / st.s, r: r, d: d }; }
  function zoomAt(wrap, x, y, ns) { var st = pzState(wrap.dataset.pz), a = rel(wrap, x, y), r = a.r; st.s = Math.max(1, Math.min(PZ_MAX, ns)); st.x = a.fx - (x - r.left - r.width / 2) / a.d.w / st.s; st.y = a.fy - (y - r.top - r.height / 2) / a.d.h / st.s; pzApply(wrap); pzSave(); }
  document.addEventListener('pointerdown', function (e) {
    var wrap = e.target.closest && e.target.closest('.pzwrap'); if (!wrap) return;
    pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pts), st = pzState(wrap.dataset.pz);
    g = { wrap: wrap, key: wrap.dataset.pz, s0: st.s, x0: st.x, y0: st.y, moved: 0, n: ids.length, sx: e.clientX, sy: e.clientY };
    if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]]; g.d0 = Math.hypot(a.x - b.x, a.y - b.y); g.mx = (a.x + b.x) / 2; g.my = (a.y + b.y) / 2; g.moved = 99; }
  });
  document.addEventListener('pointermove', function (e) {
    if (!g || !pts[e.pointerId]) return; pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    var wrap = document.querySelector('.pzwrap[data-pz="' + g.key + '"]'); if (!wrap) return;
    var st = pzState(g.key), d = pic(wrap), ids = Object.keys(pts);
    if (ids.length >= 2 && g.d0) { var a = pts[ids[0]], b = pts[ids[1]], dist = Math.hypot(a.x - b.x, a.y - b.y); st.s = g.s0; st.x = g.x0; st.y = g.y0; zoomAt(wrap, g.mx, g.my, g.s0 * dist / g.d0); var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; st.x -= (mx - g.mx) / d.w / st.s; st.y -= (my - g.my) / d.h / st.s; pzApply(wrap); return; }
    var dx = e.clientX - g.sx, dy = e.clientY - g.sy; g.moved = Math.max(g.moved, Math.abs(dx) + Math.abs(dy));
    if (g.moved > 6) { st.x = g.x0 - dx / d.w / st.s; st.y = g.y0 - dy / d.h / st.s; pzApply(wrap); }
  });
  function up(e) {
    if (!pts[e.pointerId]) return; delete pts[e.pointerId];
    if (!g) return;
    var wrap = document.querySelector('.pzwrap[data-pz="' + g.key + '"]'), st = pzState(g.key);
    if (g.moved > 6) { block = Date.now(); pzSave(); }
    else if (wrap && st.s < PZ_FAR && g.n === 1) { block = Date.now(); zoomAt(wrap, e.clientX, e.clientY, 2.4); }
    var left = Object.keys(pts);
    if (!left.length) g = null;
    // one finger lifted after a pinch: carry on as a drag from where the other finger is now, so the view doesn't jump back
    else { var q = pts[left[0]]; g = { wrap: g.wrap, key: g.key, s0: st.s, x0: st.x, y0: st.y, moved: 99, n: left.length, sx: q.x, sy: q.y }; }
  }
  document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  document.addEventListener('click', function (e) { if (Date.now() - block < 350 && e.target.closest && e.target.closest('.pzwrap')) { e.stopPropagation(); e.preventDefault(); } }, true);
  document.addEventListener('wheel', function (e) { var wrap = e.target.closest && e.target.closest('.pzwrap'); if (!wrap) return; e.preventDefault(); zoomAt(wrap, e.clientX, e.clientY, pzState(wrap.dataset.pz).s * (e.deltaY < 0 ? 1.15 : 1 / 1.15)); }, { passive: false });
  document.addEventListener('dblclick', function (e) { var wrap = e.target.closest && e.target.closest('.pzwrap'); if (!wrap) return; var st = pzState(wrap.dataset.pz); zoomAt(wrap, e.clientX, e.clientY, st.s < 2 ? 2.6 : 1); });
})();
// ---------- dark fantasy scenes for opened windows (#35/#37) ----------
// ART_PACK maps art ids (e.g. 'unit-r1', 'bld-main', 'field-0') to picture files once the artist's images arrive.
var ART_PACK = window.ART_PACK || {};
// Efraim's finished pictures (Dec 14): troops, monsters and champions; buildings and village scenes come later
(function () { ['hm', 'sb', 'ew', 'ax'].forEach(function (p) { for (var i = 1; i <= 10; i++) ART_PACK['unit-' + p + i] = ART_PACK['unit-' + p + i] || 'img/unit-' + p + i + '.webp'; });
  for (var j = 1; j <= 10; j++) ART_PACK['unit-mo' + j] = ART_PACK['unit-mo' + j] || 'img/mon-mo' + j + '.webp';
  ['highmarch', 'stoneborn', 'eldwood'].forEach(function (p) { ART_PACK['champ-' + p] = ART_PACK['champ-' + p] || 'img/champ-' + p + '.webp'; ART_PACK['champvid-' + p] = ART_PACK['champvid-' + p] || 'img/champ-' + p + '.mp4'; }); })();
function darkScene(inner, cls, packId) {
  var img = packId && ART_PACK[packId] ? '<img src="' + ART_PACK[packId] + '" alt="">' : '';
  return '<span class="dscene ' + (cls || '') + '" aria-hidden="true"><span class="dsky"></span>' + (img || inner) + '<span class="drain"></span><span class="dvig"></span></span>';
}
function unitPortrait(id) { return '<button class="uinfo" data-act="info" data-k="u" data-id="' + id + '" aria-label="About ' + esc(UNIT[id].name) + '">' + darkScene(uIcon(id, 'upa'), 'uscene', 'unit-' + id) + '<span class="inf">i</span></button>'; }
function bldBanner(id, lvl) { return darkScene(bldArt(id, 'bart', lvl), 'bscene', 'bld-' + id); }
function fieldBanner(t, l) { return darkScene(fieldArt(t, l), 'bscene', 'field-' + t); }
// ---------- building art ----------
var BART = { main: ['hall', '#2c5d8f', 'hammer'], warehouse: ['barn', '#9a6a2a', 'crate'], granary: ['barn', '#b8892a', 'wheat'], cellar: ['mound', '#6b5228'], musterField: ['flag', '#a3322a'],
  marketSquare: ['stall', '#c96b2c', 'coin'], barracks: ['house', '#a3322a', 'sword'], loreHall: ['hall', '#6b4fa0', 'scroll'], forgeHall: ['house', '#5b5f66', 'anvil'], stable: ['barn', '#a3322a', 'horse'],
  workshop: ['house', '#7a5a3a', 'gear'], manor: ['house', '#2c5d8f', 'home'], throneKeep: ['hall', '#7a2fa0', 'crown'], mootHall: ['hall', '#2c5d8f', 'star'], champHall: ['hall', '#2f6b3a', 'shield'],
  sawmill: ['house', '#8a5a2b', 'log'], brickyard: ['house', '#c0652a', 'brick'], ironFoundry: ['house', '#6e7c88', 'ingot'], grainMill: ['mill', '#cfa92b'], bakery: ['house', '#cfa92b', 'wheat'],
  greatStore: ['barn', '#7a5520', 'crate'], greatGranary: ['barn', '#9a7420', 'wheat'], embassy: ['hall', '#2c6aa0', 'flag'], tournament: ['arena', '#a3322a'], relicVault: ['hall', '#b9801a', 'key'],
  tradeOffice: ['stall', '#9a6a2a', 'coin'], greatBarracks: ['house', '#6e1712', 'sword'], greatStable: ['barn', '#6e1712', 'horse'], stonemason: ['house', '#8a8f96', 'hammer'], brewery: ['house', '#8a5a2b', 'barrel'],
  trapper: ['house', '#3f6a2c', 'trap'], horseTrough: ['trough', '#2c6aa0'], dawnspire: ['dawnspire', '#c9971f'], rampartWall: ['wall', '#9a8f80'], dykeWall: ['wall', '#7a5a3a'], thornWall: ['wall', '#8a5a2b'] };
// Efraim's finished pictures (Dec 16 build): img/<id>.webp, cut out of the magenta background. A picture missing here
// (never sent, or deleted as wrong) falls back to the code-drawn placeholder.
var IMG_READY = 'bld-barracks-eldwood-early bld-barracks-eldwood-late bld-barracks-eldwood-mid bld-barracks-highmarch-early bld-barracks-highmarch-late bld-barracks-highmarch-mid bld-barracks-stoneborn-early bld-barracks-stoneborn-late bld-barracks-stoneborn-mid bld-champHall-eldwood-early bld-champHall-eldwood-late bld-champHall-eldwood-mid bld-champHall-highmarch-early bld-champHall-highmarch-mid bld-champHall-stoneborn-early bld-dawnspire-early bld-forgeHall-eldwood-early bld-forgeHall-eldwood-late bld-forgeHall-eldwood-mid bld-forgeHall-highmarch-early bld-forgeHall-highmarch-late bld-forgeHall-highmarch-mid bld-granary-eldwood-early bld-granary-eldwood-late bld-granary-eldwood-mid bld-granary-highmarch-early bld-granary-highmarch-late bld-granary-highmarch-mid bld-granary-stoneborn-early bld-granary-stoneborn-late bld-granary-stoneborn-mid bld-greatGranary-eldwood-early bld-greatGranary-eldwood-late bld-greatGranary-eldwood-mid bld-greatGranary-highmarch-early bld-greatGranary-highmarch-late bld-greatGranary-highmarch-mid bld-greatStore-eldwood-early bld-greatStore-eldwood-late bld-greatStore-eldwood-mid bld-greatStore-highmarch-early bld-greatStore-highmarch-late bld-greatStore-highmarch-mid bld-heartTree-eldwood-early bld-heartTree-eldwood-mid bld-lodge-eldwood-early bld-lodge-eldwood-late bld-lodge-eldwood-mid bld-lodge-highmarch-early bld-lodge-highmarch-late bld-lodge-highmarch-mid bld-lodge-stoneborn-early bld-lodge-stoneborn-mid bld-loreHall-eldwood-early bld-loreHall-eldwood-late bld-loreHall-highmarch-early bld-loreHall-highmarch-mid bld-loreHall-stoneborn-early bld-loreHall-stoneborn-late bld-main-eldwood-early bld-main-eldwood-late bld-main-eldwood-mid bld-main-highmarch-early bld-main-highmarch-late bld-main-highmarch-mid bld-main-stoneborn-early bld-main-stoneborn-mid bld-manor-eldwood-early bld-manor-eldwood-late bld-manor-eldwood-mid bld-manor-highmarch-early bld-manor-highmarch-late bld-manor-highmarch-mid bld-marketSquare bld-mootHall-eldwood-early bld-mootHall-eldwood-mid bld-mootHall-highmarch-early bld-mootHall-highmarch-late bld-mootHall-highmarch-mid bld-mootHall-stoneborn-early bld-mootHall-stoneborn-late bld-mootHall-stoneborn-mid bld-relicVault-eldwood-late bld-relicVault-eldwood-mid bld-relicVault-highmarch-early bld-relicVault-highmarch-late bld-relicVault-highmarch-mid bld-relicVault-stoneborn-early bld-relicVault-stoneborn-late bld-relicVault-stoneborn-mid bld-stable-eldwood-early bld-stable-eldwood-mid bld-stable-highmarch-early bld-stable-highmarch-late bld-stable-highmarch-mid bld-stable-stoneborn-early bld-stable-stoneborn-late bld-stable-stoneborn-mid bld-sunChapel-highmarch-early bld-sunChapel-highmarch-late bld-sunChapel-highmarch-mid bld-throneKeep-eldwood-early bld-throneKeep-eldwood-late bld-throneKeep-eldwood-mid bld-throneKeep-highmarch-late bld-throneKeep-highmarch-mid bld-throneKeep-stoneborn-early bld-throneKeep-stoneborn-late bld-throneKeep-stoneborn-mid bld-warehouse-eldwood-early bld-warehouse-eldwood-late bld-warehouse-eldwood-mid bld-warehouse-highmarch-early bld-warehouse-highmarch-late bld-warehouse-highmarch-mid bld-warehouse-stoneborn-early bld-workshop-eldwood-early bld-workshop-eldwood-late bld-workshop-eldwood-mid bld-workshop-highmarch-early bld-workshop-highmarch-late bld-workshop-highmarch-mid bld-workshop-stoneborn-early bld-workshop-stoneborn-mid ct-board ct-escort ct-wanted field-clay-1 field-clay-2 field-clay-3 field-grain-1 field-grain-2 field-grain-3 field-iron-1 field-iron-2 field-iron-3 field-wood-1 field-wood-2 field-wood-3 field-wood-stoneborn-1 field-wood-stoneborn-2 field-wood-stoneborn-3 muster-eldwood muster-highmarch muster-stoneborn';
IMG_READY = IMG_READY.split(' ').reduce(function (o, k) { o[k] = 1; return o; }, {});
function imgStage(lvl, id) { if (lvl == null) return 'mid'; if (id === 'dawnspire') return lvl >= 71 ? 'late' : lvl >= 31 ? 'mid' : 'early'; return lvl >= 10 ? 'late' : lvl >= 5 ? 'mid' : 'early'; }
function bldImg(id, lvl, people) {
  people = people || (typeof S !== 'undefined' && S && S.people) || 'highmarch';
  var st = imgStage(lvl, id), c = id === 'musterField' ? ['muster-' + people] : ['bld-' + id + '-' + people + '-' + st, 'bld-' + id + '-' + people, 'bld-' + id + '-' + st, 'bld-' + id];
  for (var i = 0; i < c.length; i++) if (IMG_READY[c[i]]) return 'img/' + c[i] + '.webp';
  return null;
}
function bldArt(id, cls, lvl) {
  var src = bldImg(id, lvl); if (src) return '<img class="' + (cls || 'bart') + ' pimg" src="' + src + '" alt="" draggable="false" loading="lazy">';
  return ART.building(id, cls, null, lvl);
  var a = BART[id] || ['house', '#777'], c = a[1], e = a[2], g = '<ellipse cx="32" cy="57" rx="27" ry="5" fill="#0003"/>';
  var emb = function (x, y, s, col) { return e ? '<use href="#e-' + e + '" x="' + x + '" y="' + y + '" width="' + s + '" height="' + s + '" style="color:' + (col || '#fff') + '"/>' : ''; };
  var wall = '#f1e4c3', st = '#6d5320';
  switch (a[0]) {
    case 'hall': g += '<rect x="8" y="50" width="48" height="5" fill="#cbb98f" stroke="' + st + '"/><rect x="11" y="28" width="42" height="22" fill="' + wall + '" stroke="' + st + '"/>' + [15, 25, 35, 45].map(function (x) { return '<rect x="' + x + '" y="30" width="4" height="20" fill="#fffaf0" stroke="#b9a77a"/>'; }).join('') + '<path d="M6 29L32 11l26 18z" fill="' + c + '" stroke="' + st + '"/>' + emb(26, 16, 12); break;
    case 'barn': g += '<rect x="9" y="28" width="46" height="27" fill="' + wall + '" stroke="' + st + '"/><path d="M5 30l8-14h38l8 14z" fill="' + c + '" stroke="' + st + '"/><path d="M24 55V40a8 8 0 0 1 16 0v15z" fill="#7a5520"/>' + emb(26, 18, 12); break;
    case 'mound': g += '<path d="M6 56c2-20 12-30 26-30s24 10 26 30z" fill="#7d6534" stroke="' + st + '"/><path d="M26 56V46a6 6 0 0 1 12 0v10z" fill="#3a2a10"/><path d="M14 40c6-4 10-4 14-2" stroke="#9c8448" stroke-width="2" fill="none"/>'; break;
    case 'flag': g += '<path d="M8 56l10-16 10 16z" fill="#efe2c0" stroke="' + st + '"/><path d="M36 56l10-16 10 16z" fill="#efe2c0" stroke="' + st + '"/><path d="M32 6v50" stroke="#5a3a1a" stroke-width="3"/><path d="M34 8h20l-5 7 5 7H34z" fill="' + c + '"/>'; break;
    case 'stall': g += '<rect x="12" y="34" width="40" height="21" fill="' + wall + '" stroke="' + st + '"/><path d="M8 34l6-14h36l6 14z" fill="#fff"/>' + [0, 1, 2, 3, 4].map(function (i) { return '<path d="M' + (14 + i * 7.2) + ' 20h3.6l' + (i * 0.4 - 1) + ' 14h-4z" fill="' + c + '"/>'; }).join('') + '<rect x="16" y="42" width="32" height="4" fill="#8c6a2b"/>' + emb(27, 46, 9, c); break;
    case 'mill': g += '<path d="M22 56l4-34h12l4 34z" fill="' + wall + '" stroke="' + st + '"/><path d="M24 22l8-8 8 8z" fill="' + c + '" stroke="' + st + '"/><g stroke="#6b4a24" stroke-width="3"><path d="M32 22L14 6M32 22L50 6M32 22L14 38M32 22L50 38"/></g><circle cx="32" cy="22" r="3" fill="#6b4a24"/>'; break;
    case 'arena': g += '<ellipse cx="32" cy="42" rx="27" ry="14" fill="' + c + '" stroke="' + st + '"/><ellipse cx="32" cy="42" rx="19" ry="8" fill="#e8d6a0"/><path d="M32 22v12" stroke="#5a3a1a" stroke-width="2"/><path d="M33 22h10l-3 3 3 3H33z" fill="#e2a72e"/>'; break;
    case 'trough': g += '<rect x="8" y="40" width="48" height="14" rx="3" fill="#8a5a2b" stroke="' + st + '"/><rect x="11" y="42" width="42" height="6" rx="2" fill="#5fa8d8"/><path d="M12 40V24h40v16" stroke="#6b4a24" stroke-width="3" fill="none"/><path d="M8 26l24-10 24 10z" fill="' + c + '"/>'; break;
    case 'dawnspire': g += '<rect x="6" y="46" width="52" height="10" fill="#d9b14a" stroke="' + st + '"/><rect x="12" y="36" width="40" height="10" fill="#e2bf5a" stroke="' + st + '"/><rect x="18" y="26" width="28" height="10" fill="#ebcd6c" stroke="' + st + '"/><rect x="24" y="16" width="16" height="10" fill="#f3da80" stroke="' + st + '"/><use href="#e-star" x="26" y="2" width="12" height="12" style="color:#fff3c4"/>'; break;
    case 'wall': g += '<rect x="4" y="30" width="56" height="24" fill="' + c + '" stroke="' + st + '"/>' + [4, 18, 32, 46].map(function (x) { return '<rect x="' + x + '" y="24" width="8" height="8" fill="' + c + '" stroke="' + st + '"/>'; }).join(''); break;
    default: g += '<rect x="13" y="30" width="38" height="25" fill="' + wall + '" stroke="' + st + '"/><path d="M8 32L32 12l24 20z" fill="' + c + '" stroke="' + st + '"/><rect x="28" y="43" width="8" height="12" fill="#6d5320"/><rect x="17" y="36" width="7" height="6" fill="#8fb8d8" stroke="' + st + '"/><rect x="40" y="36" width="7" height="6" fill="#8fb8d8" stroke="' + st + '"/>' + emb(26, 18, 12);
  }
  return '<svg class="' + (cls || 'bart') + '" viewBox="0 0 64 64" aria-hidden="true">' + g + '</svg>';
}

// ---------- views ----------
function badgeCls(v, kind, slot) {
  if (kind === 'f' && kobAt(v, slot)) return patchClearing(v, slot) ? 'bq' : 'bheld';
  if (kind === 'f' && queuedLevels(v, 'fc', slot)) return 'bq';
  if (kind === 'f' && !(v.ft[slot] >= 0) && !queuedLevels(v, 'f', slot)) return 'bempty';
  if (queuedLevels(v, kind, slot)) return 'bq';
  var u = upgradeInfo(v, kind, slot);
  if (!u.cost) return 'bmax';
  return u.ok ? 'bok' : '';
}
function goldBtn(act, cost, attrs, label) { return '<button class="small goldb" data-act="' + act + '" ' + (attrs || '') + ' title="Finish right away">' + (label || 'Finish') + ' ' + coin() + (unlimitedGold() ? '' : cost) + '</button>'; }
function coin() { return '<svg class="ic coin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#e2a72e" stroke="#8c6a10" stroke-width="1.5"/><circle cx="12" cy="12" r="5" fill="none" stroke="#8c6a10" stroke-width="1.5"/></svg>'; }
function queueCard(v) {
  var h = '<div class="card"><h2>In progress</h2>';
  var items = [], now = Date.now();
  v.queue.slice().sort(function (a, b) { return a.end - b.end; }).forEach(function (q) {
    var active = q.start <= now;
    items.push('<tr><td>' + esc(q.name) + (q.kind === 'fc' ? ' (level ' + q.lvl + ')' : ' → ' + q.lvl) + '</td><td class="n">' + (active ? '' : '<span class="muted">waiting</span> ') + tm(q.end) + '</td><td class="n" style="white-space:nowrap">' + '<button class="small ghost" data-act="cancel" data-q="' + q.id + '">Cancel</button></td></tr>');
  });
  var lanes = {};
  if (v.researching) items.push('<tr><td>Research: ' + esc(UNIT[v.researching.uid].name) + '</td><td class="n">' + tm(v.researching.end) + '</td><td class="n">' + goldBtn('finr', GOLD_FINISH) + '</td></tr>');
  if (v.smithing) items.push('<tr><td>Forge: ' + esc(UNIT[v.smithing.uid].name) + ' → ' + v.smithing.lvl + '</td><td class="n">' + tm(v.smithing.end) + '</td><td class="n">' + goldBtn('fins', GOLD_FINISH) + '</td></tr>');
  if (v.feast) items.push('<tr><td>' + FEAST_KINDS[v.feast.kind].name + '</td><td class="n">' + tm(v.feast.end) + '</td><td></td></tr>');
  h += items.length ? '<table>' + items.join('') + '</table>' : '<p class="muted">Nothing is being built. Queue up to ' + maxQueue() + ' constructions' + '.</p>';
  var fin = goldFinishable(v).length;
  if (fin) h += '<div class="row" style="margin-top:8px">' + goldBtn('finall', finishAllCost(v), '', fin > 1 ? 'Finish ' + fin + ' constructions now' : 'Finish construction now') + '</div>';
  if (fin < v.queue.length && v.queue.some(function (q) { return isDawnspireJob(v, q); })) h += '<p class="muted">Gold cannot speed up the Dawnspire.</p>';
  return h + msgHtml() + '</div>';
}
function prodCard(v) {
  var pr = production(v), cap = capacity(v);
  var rows = [0, 1, 2, 3].map(function (r) {
    var n = pr.net[r], full = n > 0 ? (cap[r] - v.res[r]) / n * HOUR : null;
    return '<tr><td>' + ic(r) + ' ' + RES_NAME[r] + (bonusOn(r) ? ' <span class="pill gold" style="font-size:11px;padding:0 6px">+25%</span>' : '') + '</td><td class="n num">' + fmt(pr.gross[r]) + '</td><td class="n num">' + (r === 3 ? '−' + fmt(pr.use) : '') + '</td><td class="n num" style="' + (n < 0 ? 'color:var(--red)' : '') + '">' + fmt(n) + '</td><td class="n">' + (full === null ? (n < 0 ? '<span class="err">empty in ' + dur(v.res[r] / -n * HOUR) + '</span>' : '') : full <= 0 ? '<span class="err">full</span>' : 'full in ' + dur(full)) + '</td></tr>';
  }).join('');
  var bon = '<div class="row bonusrow">' + [0, 1, 2, 3].map(function (r) { return '<button class="small' + (bonusOn(r) ? '' : ' ghost') + '"' + (bonusOn(r) ? '' : ' style="color:var(--ink)"') + ' data-act="bonus" data-r="' + r + '" title="+25% ' + RES_NAME[r] + ' production for 24 hours in all villages">' + ic(r) + ' +25% ' + (bonusOn(r) ? tm(S.bonus[r]) + ' · extend ' : '') + coin() + (unlimitedGold() ? '' : GOLD_BONUS) + '</button>'; }).join('') + '</div>';
  return '<div class="card"><h2>Production per hour</h2><div class="scroll"><table><tr><th>Resource</th><th class="n">Output</th><th class="n">Upkeep</th><th class="n">Net</th><th class="n">Storage</th></tr>' + rows + '</table></div>' + bon +
    '<p class="muted" style="margin:8px 0 0">Population ' + fmt(pr.pop) + ', troop upkeep ' + fmt(pr.up) + '. Hidden cellars hide ' + fmt(cellarCap(v)) + ' of each resource.</p></div>';
}
function troopsCard(v) {
  var h = '<div class="card"><h2>Troops here</h2><p>' + unitList(v.units) + '</p>';
  if (championAt(v.id)) h += '<p>Your champion is here (' + Math.floor(S.champion.health) + '% health).</p>';
  var sup = Object.keys(v.support || {});
  if (sup.length) h += '<p class="muted">Plus reinforcements from ' + sup.map(function (s) { var o = vById(+s); return o ? esc(o.name) : '?'; }).join(', ') + '.</p>';
  return h + '</div>';
}
function moveLabel(m) {
  var t = { attack: 'Attack', raid: 'Raid', scout: 'Scouting', reinforce: 'Reinforcement', settle: 'Settlers', adventure: 'Contract', 'return': 'Returning', trade: 'Merchants', tradeback: 'Merchants returning' }[m.type] || m.type;
  return t;
}
// troop movements box: incoming and outgoing, count + time to the first arrival
var MV_ICON = {
  swords: '<svg viewBox="0 0 24 24" fill="none" stroke-linecap="round"><path d="M5 5l13 13M19 5L6 18" stroke-width="2.8"/><path d="M14 20l6-6M4 14l6 6" stroke-width="2.4"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5l8-3z"/><path d="M12 5v14c3-1.4 5-4.6 5-8V7l-5-2z" fill="#ffffff55"/></svg>',
  settle: '<svg viewBox="0 0 24 24"><path d="M3 20h18v-2H3zM5 17l7-12 7 12z" opacity=".9"/><path d="M12 9l3 6H9z" fill="#ffffff70"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path d="M12 5C6 5 2 12 2 12s4 7 10 7 10-7 10-7-4-7-10-7zm0 11a4 4 0 110-8 4 4 0 010 8z"/><circle cx="12" cy="12" r="2"/></svg>',
  boot: '<svg viewBox="0 0 24 24"><path d="M7 2h6v9l6 3c1.5.8 2 2 2 3v3H3v-4l4-2z"/></svg>'
};
function movesBox(v) {
  var g = {};
  var add = function (k, m) { var o = g[k] || (g[k] = { n: 0, t: Infinity }); o.n++; o.t = Math.min(o.t, m.arrive); };
  S.moves.forEach(function (m) {
    if (m.owner === 'n') { if (m.target === v.id) add(m.horde ? 'inHorde' : 'inAtt', m); return; }
    if (m.type === 'return') { if (m.from === v.id) add('inReinf', m); return; }
    if (m.type === 'reinforce' && m.x === v.x && m.y === v.y && m.from !== v.id) add('inReinf', m);
    if (m.from !== v.id) return;
    if (m.type === 'raid' || m.type === 'attack') add('outAtt', m);
    else if (m.type === 'scout') add('outScout', m);
    else if (m.type === 'reinforce') add('outReinf', m);
    else if (m.type === 'settle') add('outSettle', m);
    else if (m.type === 'adventure') add('outAdv', m);
  });
  var line = function (k, icon, cls, label) { var o = g[k]; if (!o) return ''; return '<button class="mvline ' + cls + '" data-act="tab" data-tab="musterField"><span class="mvic">' + MV_ICON[icon] + '</span><b>' + fmt(o.n) + ' ' + label + '</b><small>in ' + tm(o.t) + ' hrs.</small></button>'; };
  var inc = line('inHorde', 'swords', 'mv-inatt', 'Horde incoming!') + line('inAtt', 'swords', 'mv-inatt', 'Attack' + (g.inAtt && g.inAtt.n > 1 ? 's' : '')) + line('inReinf', 'shield', 'mv-reinf', 'Reinf.');
  var out = line('outAtt', 'swords', 'mv-outatt', 'Attack' + (g.outAtt && g.outAtt.n > 1 ? 's' : '')) + line('outScout', 'eye', 'mv-outatt', 'Scout' + (g.outScout && g.outScout.n > 1 ? 's' : '')) + line('outReinf', 'shield', 'mv-reinf', 'Reinf.') + line('outSettle', 'settle', 'mv-settle', 'Settle') + line('outAdv', 'boot', 'mv-adv', 'Contract');
  if (!inc && !out) return '';
  return '<div class="mvbox' + (g.inAtt || g.inHorde ? ' underattack' : '') + '">' + (inc ? '<div class="mvh">Incoming troops:</div>' + inc : '') + (out ? '<div class="mvh">Outgoing troops:</div>' + out : '') + '</div>';
}
function movesCard(v, compact) {
  var inc = [], out = [];
  S.moves.forEach(function (m) {
    if (m.owner === 'n' && m.target === v.id) inc.push(m);
    else if (m.owner === 'p' && m.from === v.id) out.push(m);
    else if (m.owner === 'p' && m.type === 'trade' && m.to === v.id) inc.push(m);
    else if (m.owner === 'p' && m.type === 'reinforce' && m.x === v.x && m.y === v.y) inc.push(m);
  });
  inc.sort(function (a, b) { return a.arrive - b.arrive; }); out.sort(function (a, b) { return a.arrive - b.arrive; });
  if (compact && !inc.length && !out.length) return '';
  var row = function (m, dir) {
    var who = m.horde ? '<b style="color:var(--red)">' + esc(m.hname) + '</b>' : m.owner === 'n' ? '<b style="color:var(--red)">Ashen ' + (m.type === 'raid' ? 'raid' : 'attack') + '</b>' : moveLabel(m);
    var where = m.type === 'return' || m.type === 'tradeback' ? 'from (' + m.fx + ', ' + m.fy + ')' : (dir === 'in' && m.owner === 'n' ? 'from (' + m.fx + ', ' + m.fy + ')' : 'to ' + esc(tileLabel(tileAt(m.x, m.y), m.x, m.y)));
    var what = m.horde ? unitList(m.units) : m.units && !(m.owner === 'n') ? unitList(m.units) + (m.champion ? ', champion' : '') : (m.owner === 'n' ? fmt(sumUnits(m.units)) + ' troops' : (m.res ? m.res.map(fmt).join(' / ') : ''));
    if (m.loot) what += ' — carrying ' + fmt(m.loot.reduce(function (a, b) { return a + b; }, 0));
    return '<tr><td>' + who + '<br><small class="muted">' + where + '</small></td><td>' + what + '</td><td class="n">' + tm(m.arrive) + '</td></tr>';
  };
  var h = '<div class="card"><h2>Troop movements</h2>';
  if (inc.length) h += '<h3>Incoming</h3><div class="scroll"><table>' + inc.map(function (m) { return row(m, 'in'); }).join('') + '</table></div>';
  if (out.length) h += '<h3>Outgoing and returning</h3><div class="scroll"><table>' + out.map(function (m) { return row(m, 'out'); }).join('') + '</table></div>';
  if (!inc.length && !out.length) h += '<p class="muted">No troops on the move.</p>';
  return h + '</div>';
}
// drifting embers and the night veil behind the village buildings
function ambience(n) {
  var h = '<div class="veil" aria-hidden="true"></div><div class="embers" aria-hidden="true">';
  for (var i = 0; i < n; i++) h += '<i style="left:' + ((i * 37 + 11) % 96 + 2) + '%;animation-delay:' + ((i * 1.7) % 7).toFixed(1) + 's;animation-duration:' + (6 + (i * 1.3) % 5).toFixed(1) + 's"></i>';
  return h + '</div>';
}
// real-time day and night from the player's own clock: day, dusk, night, dawn
function dayPhase(d) { var hr = (d || new Date()).getHours() + (d || new Date()).getMinutes() / 60; return hr >= 6.5 && hr < 18 ? 'day' : hr >= 18 && hr < 20 ? 'dusk' : hr >= 5 && hr < 6.5 ? 'dawn' : 'night'; }
function applyDayPhase() { try { var ph = PREFS.dayNight === 'day' ? 'day' : dayPhase(); if (typeof musicUpdate === 'function' && MUS.ctx) setTimeout(musicUpdate, 0); if (document.body.dataset.time !== ph) document.body.dataset.time = ph; } catch (e) { } }
applyDayPhase(); setInterval(applyDayPhase, 60000);

// ---------- modals ----------
function barterBtn(v, cost, act, attrs, label) {
  if (!barterCovers(v, cost)) return '';
  return '<button class="small goldb" data-act="' + act + '" ' + attrs + ' title="Swap your resources with the Caravan so this is covered, then go ahead">' + coin() + (unlimitedGold() ? '' : GOLD_BARTER + ' ') + (label || 'Exchange and build') + '</button>';
}
function upgradeBox(v, kind, slot) {
  var info = upgradeInfo(v, kind, slot);
  if (!info.cost) return '<div class="box"><b>' + esc(info.why) + '</b></div>';
  return '<div class="box"><h3 style="margin-top:0">Upgrade to level ' + info.lvl + '</h3><p>' + costHtml(info.cost, v) + ' &nbsp; <span class="num">' + dur(info.time) + '</span></p>' + storageNeed(v, info.cost) +
    '<div class="row"><button data-act="up" data-k="' + kind + '" data-s="' + slot + '"' + (info.ok ? '' : ' disabled') + '>Upgrade to level ' + info.lvl + '</button>' + (!info.ok && info.why === 'Not enough resources' ? barterBtn(v, info.cost, 'barterup', 'data-k="' + kind + '" data-s="' + slot + '"') : '') + (info.ok ? '' : '<span class="err">' + esc(info.why) + '</span>') + '</div></div>';
}
// free fields (Dec 14): an empty patch shows the four types to pick; a held patch shows the kobolds; a built one can change type
function modalFieldEmpty(v, i) {
  var h = ntStage('<span class="ntplot"></span>', 'Empty patch', null, '<p>Pick what to build here. You can change it to another type later, and it keeps its level.</p><p>Every field makes ' + fmt(FIELD_PROD[1] * SPEED) + ' an hour at level 1, before bonuses.</p>') + '<div class="ntbody">' + msgHtml() + '<div class="nttiles">';
  [3, 0, 1, 2].forEach(function (t) {
    var info = upgradeInfo(v, 'f', i, t);
    h += '<div class="ntt ntbt"><div class="ntbtart">' + fieldArt(t, 1) + '</div><div class="ntinf"><b>' + FIELD_BASE[t].name + '</b><span class="ntchip">' + ic(t) + ' +' + fmt(FIELD_PROD[1] * SPEED) + '/h</span>' + (info.cost ? costHtml(info.cost, v) : '') +
      '<div class="ntact"><small class="num">' + (info.cost ? '⏱ ' + dur(info.time) : '') + '</small><button class="small" data-act="fbuild" data-s="' + i + '" data-t="' + t + '"' + (info.ok ? '' : ' disabled') + '>Build</button></div>' + (info.ok ? '' : '<small class="err">' + esc(info.why) + '</small>') + '</div></div>';
  });
  return h + '</div></div>';
}
function patchTroopPlan(v, n) { // the strongest troop type at home that can clear the patch with light losses
  var best = null;
  myUnits().forEach(function (u) {
    var have = Math.floor(v.units[u.id] || 0); if (!have || !(u.a > 0) || u.k === 'scout' || u.b === 'manor' || u.b === 'throneKeep') return;
    var need = unitsToWin(v, u.id, { mo1: n }, 0, 0, 0.1);
    if (need <= have && (!best || need * u.up < best.n * UNIT[best.uid].up)) best = { uid: u.id, n: need };
  });
  return best;
}
function modalFieldHeld(v, i) {
  var n = kobAt(v, i), c = patchClearing(v, i), r = Math.round(patchReward(i) * championRewardMul()), kd = n * UNIT.mo1.di;
  var h = ntStage(fieldArt(-1, 0, n), 'Kobold patch', null) + '<div class="ntbody">' +
    '<p><b>' + n + ' kobolds</b> have dug in here (defence ' + fmt(kd) + '). Clear them to build on this patch.</p>' +
    '<p>Reward: <b>' + fmt(r) + ' of each resource</b> from their hoard (into the champion\'s resources) and <b>' + fmt(n * PATCH_HONOUR) + ' Honour</b>.</p>';
  if (c) return h + '<div class="box"><b>The fight is under way.</b> It ends in ' + tm(c.end) + '.</div>' + msgHtml() + '</div>';
  var ch = S.champion, here = championAt(v.id), cs = ch && ch.alive ? championStrength() * commandMul() : 0;
  var hurt = cs > kd ? Math.round(100 * Math.pow(kd / cs, 1.45)) : 100;
  h += '<div class="box"><h3 style="margin-top:0">Send your champion</h3><p>Strength <b>' + fmt(cs) + '</b> against ' + fmt(kd) + '. ' + (cs > kd ? 'Wins, losing about ' + hurt + ' health' + (ch && hurt >= ch.health ? ', <b class="err">more than he has left</b>' : '') + '.' : '<b class="err">Too weak: put points into strength first.</b>') + ' The fight takes about 5 minutes.</p>' +
    '<div class="row"><button data-act="fclear" data-s="' + i + '" data-w="champ"' + (here ? '' : ' disabled') + '>Send champion</button>' + (here ? '' : '<span class="err">Your champion is not in this village</span>') + '</div></div>';
  var tp = patchTroopPlan(v, n);
  h += '<div class="box"><h3 style="margin-top:0">Send troops</h3>' + (tp ? '<p>' + tp.n + ' ' + esc(UNIT[tp.uid].name) + ' should win with light losses.</p><div class="row"><button data-act="fclear" data-s="' + i + '" data-w="troops" data-u="' + tp.uid + '" data-n="' + tp.n + '">Send ' + tp.n + ' ' + esc(UNIT[tp.uid].name) + '</button></div>' : '<p class="muted">Not enough fighting troops at home.</p>') + '</div>';
  return h + msgHtml() + '</div>';
}
function changeBox(v, i) {
  var t = v.ft[i]; if (!(v.f[i] > 0)) return '';
  var h = '<details class="box"><summary><b>Change to another type</b></summary><p class="muted">The patch keeps level ' + v.f[i] + ' and makes the new resource once the work is done. Until then it keeps making ' + FIELD_BASE[t].name.toLowerCase() + ' output.</p>';
  [3, 0, 1, 2].filter(function (x) { return x !== t; }).forEach(function (to) {
    var info = changeInfo(v, i, to);
    h += '<div class="row" style="flex-wrap:wrap;gap:6px;margin:6px 0">' + ic(to) + ' <b>' + FIELD_BASE[to].name + '</b> ' + (info.cost ? costHtml(info.cost, v) + ' <span class="num">' + dur(info.time) + '</span>' : '') +
      '<button class="small" data-act="fchange" data-s="' + i + '" data-t="' + to + '"' + (info.ok ? '' : ' disabled') + '>Change</button>' + (info.ok ? '' : '<span class="err">' + esc(info.why) + '</span>') + '</div>';
  });
  return h + '</details>';
}
function modalField(v, i) {
  if (kobAt(v, i)) return modalFieldHeld(v, i);
  if (!(v.ft[i] >= 0)) return modalFieldEmpty(v, i);
  var t = v.ft[i], l = v.f[i];
  var mult = production(v).gross[t] / Math.max(1, (function () { var s = 0; for (var k = 0; k < 18; k++) if (v.ft[k] === t) s += FIELD_PROD[v.f[k]]; return s; })());
  return ntStage(fieldArt(t, l), FIELD_BASE[t].name, l, '<p>Production shown is the base amount, before bonuses.</p>') + '<div class="ntbody"><div class="ntchips"><span class="ntchip">' + ic(t) + ' ' + fmt(FIELD_PROD[l] * SPEED) + '/h</span>' + (l < 20 ? '<span class="ntchip">Lv ' + (l + 1) + ': ' + fmt(FIELD_PROD[l + 1] * SPEED) + '/h</span>' : '') + '</div>' + msgHtml() + ntUp(v, 'f', i) + changeBox(v, i) + '</div>';
}
function modalNew(v, slot) {
  var ids;
  if (slot === 39) ids = ['musterField']; else if (slot === 40) ids = [people().wall];
  else ids = Object.keys(BUILD).filter(function (id) { return !BUILD[id].fixed; });
  var ready = [], later = [];
  ids.forEach(function (id) {
    var d = BUILD[id], miss = reqMet(v, id);
    if (d.people && d.people !== S.people) return;
    if (miss.indexOf('already built') >= 0) return;
    var c = buildCost('b', id, 1), ok = !miss.length && canAfford(v, c) && v.queue.length < maxQueue();
    var lost = id === 'throneKeep' ? capitalLosses(v) : [];
    var card = '<div class="ntt ntbt' + (miss.length ? ' lock' : '') + '"><div class="ntbtart">' + bldArt(id, null, 1) + '</div><button class="nti ntti" data-act="info" data-k="b" data-id="' + id + '" aria-label="About ' + esc(d.name) + '">i</button>' +
      (miss.length ? '<div class="ntlk">🔒 ' + esc(miss.join(', ')) + '</div>' : '') +
      '<div class="ntinf"><b>' + esc(d.name) + '</b>' + costHtml(c, v) + (lost.length ? '<small class="err">Moves your capital here. Torn down in ' + esc(capitalV().name) + ': ' + esc(lost.join(', ')) + '</small>' : '') +
      (miss.length ? '' : '<div class="ntact"><small class="num">⏱ ' + dur(buildTime(v, 'b', id, 1)) + '</small><button class="small" data-act="newb" data-s="' + slot + '" data-id="' + id + '"' + (ok ? '' : ' disabled') + '>Build</button></div>' + (v.queue.length < maxQueue() ? barterBtn(v, c, 'barternewb', 'data-s="' + slot + '" data-id="' + id + '"') : '')) + '</div></div>';
    (miss.length ? later : ready).push(card);
  });
  return ntStage('<span class="ntplot"></span>', 'Build here', null, '<p>Pick a building for this plot. Tap (i) on a building to see what it does. Locked buildings show what they need.</p>') + '<div class="ntbody">' + msgHtml() + '<div class="nttiles">' + ready.join('') + later.join('') + '</div></div>';
}
function modalBuilding(v, slot) {
  var b = v.b[slot]; if (!b) return modalNew(v, slot);
  var d = BUILD[b.id], h = ntStage(bldArt(b.id, 'bart', b.lvl), esc(d.name), b.lvl, (LORE[b.id] ? '<p class="lore">' + esc(LORE[b.id]) + '</p>' : '') + '<p>' + esc(d.desc) + '</p>') + '<div class="ntbody">' + msgHtml() + ntUp(v, 'b', slot);
  switch (b.id) {
    case 'main': h += '<div class="ntchips"><span class="ntchip" title="Construction time in this village">⚒ build time ' + Math.round(hallSpeed(b.lvl) * 100) + '%</span></div>' + ntBoard('realm'); break;
    case 'warehouse': case 'granary': case 'greatStore': case 'greatGranary': h += '<p>Stores ' + fmt(STORE_CAP[b.lvl] * (b.id.indexOf('great') === 0 ? 3 : 1)) + ' per resource at this level.</p>' + storeFullLine(v, /granary/i.test(b.id)); break;
    case 'cellar': h += '<p>Hides ' + fmt(CELLAR_CAP[b.lvl]) + ' of each resource from raiders.</p>'; break;
    case 'heartTree': h += '<p>Its roots hide ' + fmt(Math.round(CELLAR_CAP[b.lvl] * (2 + 0.1 * (b.lvl - 1)))) + ' of each resource from raiders. Troops defending ' + esc(v.name) + ' get +' + b.lvl + '% defence.</p>'; break;
    case 'lodge': h += '<p>Timber, clay and iron +' + (b.lvl * 2.5) + '%, grain +' + (b.lvl * 5) + '% in this village.</p>'; break;
    case 'deepForge': h += '<p>Every Stoneborn unit in your empire fights with +' + b.lvl + '% attack and defence.</p>'; break;
    case 'sunChapel': h += '<p>Troops sent out from ' + esc(v.name) + ' carry +' + b.lvl + '% loot.</p>'; break;
    case 'rampartWall': case 'dykeWall': case 'thornWall': h += '<p>Defence bonus: +' + Math.round((Math.pow(d.wallBonus, b.lvl) - 1) * 100) + '%.</p>'; break;
    case 'barracks': case 'stable': case 'workshop': case 'greatBarracks': case 'greatStable': h += ntTrain(v, b.id); break;
    case 'relicVault': h += vaultPanel(v); break;
    case 'manor': case 'throneKeep': if (b.id === 'throneKeep') h += '<p>Buildings here are ' + (b.lvl * 10) + '% sturdier against catapults, the Ashen slag catapults too.</p>'; h += expansionPanel(v) + ntTrain(v, 'manor'); break;
    case 'loreHall': h += researchPanel(v); break;
    case 'forgeHall': h += smithPanel(v); break;
    case 'marketSquare': h += '<p>Each merchant carries ' + fmt(merchantCap(v)) + ' (+' + (b.lvl * 5) + '% from the Market).</p>' + marketPanel(v); break;
    case 'mootHall': h += feastPanel(v); break;
    case 'champHall': h += '<div class="ntchips"><span class="ntchip">Legendary +' + (Math.round(15 * b.lvl / 20 * 10) / 10) + '%</span><span class="ntchip">Dawnspire +' + (Math.round(5 * b.lvl / 20 * 10) / 10) + '%</span></div>' + (hallV() && hallV().id === v.id ? ntBoard('hall') : '') + '<p><button class="small ghost" data-act="board">Notice Board</button></p>'; break;
    case 'wildx': h += wildPanel(v); break;
    case 'musterField': if (b.lvl > 10) h += '<p>Trips longer than 20 fields: the part beyond 20 fields is ' + ((b.lvl - 10) * 10) + '% faster.</p>'; h += '<p><button data-act="tab" data-tab="musterField">Open the muster field</button> <button class="ghost" data-act="tab" data-tab="farm" style="color:var(--ink)">Patrols</button></p>'; break;
    case 'dawnspire': h += '<div class="box">Dawn Shards: <b>' + dsBands() + '</b> in use, <b>' + (S.shards || 0) + '</b> unused. Level cap: <b>' + spireMax() + '</b>. Each shard opens 10 levels; if the Ashen knock the Dawnspire below a band, that shard breaks. Every 5 levels the Ashen send an army against this village; keep it heavily defended.</div>'; break;
  }
  return h + '</div>';
}
function loreLine(k) { return LORE[k] ? '<i class="lore">' + esc(LORE[k]) + '</i>' : ''; }
function unitStats(u) { return '<small class="muted">' + sym('sword') + u.a + ' ' + sym('shield') + u.di + '/' + u.dc + ' · speed ' + u.sp * TROOP_SPEED + ' · carry ' + u.cap + '</small>'; }
function trainPanel(v, bid) {
  var great = bid === 'greatBarracks' || bid === 'greatStable', src = bid === 'greatBarracks' ? 'barracks' : bid === 'greatStable' ? 'stable' : bid;
  var units = myUnits().filter(function (u) { return u.b === src; }), suf = great ? '-g' : '';
  if (src === 'stable') units.sort(function (x, y) { return (x.k === 'scout' ? 0 : 1) - (y.k === 'scout' ? 0 : 1); }); // scouts first in the Stables (Efraim, Dec 13); stable sort keeps the rest in order
  var h = '<h3>Train troops' + (great ? ' (3x cost)' : '') + '</h3>';
  var lt = v.lastTrain && v.lastTrain[bid]; if (lt && UNIT[lt.u]) h += '<div class="row" style="margin:0 0 6px"><button class="small" data-act="trrepeat" data-b="' + bid + '">Repeat: ' + fmt(lt.n) + ' ' + esc(UNIT[lt.u].name) + '</button></div>';
  h += '<div class="scroll"><table class="traint">';
  units.forEach(function (u) {
    var why = canTrain(v, u.id, great), max = why ? 0 : maxTrainable(v, u.id, great);
    h += '<tr><td>' + unitPortrait(u.id) + '<b>' + esc(u.name) + '</b> <small>(' + fmt(v.units[u.id] || 0) + ' here)</small><br>' + unitStats(u) + '<br>' + costHtml(u.cost.map(function (c) { return c * (great ? 3 : 1); }), v) + ' <span class="num">' + dur(trainTime(v, u, great)) + '</span></td><td class="n">' +
      (why ? '<small class="muted">' + esc(why) + '</small>' : '<div class="row" style="justify-content:flex-end"><input type="number" min="0" id="tr-' + u.id + suf + '" aria-label="Amount of ' + esc(u.name) + '" placeholder="0"><button class="small ghost" style="color:var(--ink)" data-act="trmax" data-u="' + u.id + '"' + (great ? ' data-g="1"' : '') + ' data-max="' + max + '">max ' + max + '</button><button class="small" data-act="train" data-u="' + u.id + '"' + (great ? ' data-g="1"' : '') + '>Train</button><button class="small ghost" style="color:var(--ink)" data-act="bartertr" data-u="' + u.id + '"' + (great ? ' data-g="1"' : '') + ' title="Exchange resources with the Caravan and train">Caravan</button></div>') + '</td></tr>';
  });
  h += '</table></div>';
  var q = v.train.filter(function (x) { return x.lane === bid; });
  if (q.length) h += '<h3>Training</h3><table>' + q.map(function (x) { var ul = trainUndoLeft(x); return '<tr><td>' + (x.n - x.done) + ' ' + esc(UNIT[x.uid].name) + (ul ? ' <button class="small red trc" data-act="trcancel" data-i="' + v.train.indexOf(x) + '" data-until="' + (x.at + TRAIN_UNDO_MS) + '">Cancel ' + Math.ceil(ul / 1000) + 's</button>' : '') + '</td><td class="n">next ' + tm(x.start + (x.done + 1) * x.each) + '</td><td class="n">all ' + tm(x.start + x.each * x.n) + '</td></tr>'; }).join('') + '</table>';
  return h;
}
function expansionPanel(v) {
  return '<div class="box">Expansion slots: <b>' + (slotsTotal(v) - v.slotsUsed) + '</b> free of ' + slotsTotal(v) + ' (used ' + v.slotsUsed + '). Each slot takes 1 settler wagon or 1 chief.<br>Honour: <b>' + fmt(honour()) + '</b> — a Charter for village ' + (S.villages.length + 1) + ' costs <b>' + fmt(charterCost()) + '</b>. Claim the land with your champion first (map: "Claim this land").</div>';
}
function vaultPanel(v) {
  var ha = heldRelic(v), t = vaultTier(v), spare = (S.relics || []).filter(function (a) { return !a.vid && RELIC_TYPES[a.type]; });
  var h = '<div class="box">Holds a relic of up to <b>' + (t ? RELIC_PART[t] : 'no') + '</b> size' + (t < 3 ? ' (level ' + RELIC_VAULT[t + 1] + ' for ' + RELIC_PART[t + 1] + ')' : '') + '.<br>' +
    (ha ? '<b>' + esc(relicName(ha)) + '</b> — ' + esc(relicEffectText(ha, Math.min(ha.parts, t) || ha.parts)) + (relicPower(ha) ? ' <span class="ok">awake</span>' : ' <span class="bad">asleep' + (!moraleOk() ? ' (morale ' + Math.floor(moraleNow()) + ', needs ' + MORALE_RELIC + ')' : ' (vault level too low)') + '</span>') + ' <button class="small ghost" style="color:var(--ink)" data-act="relicout" data-id="' + ha.id + '">Take out</button>' : 'Empty.') + '</div>';
  if (!ha && t && spare.length) h += '<p>' + spare.map(function (a) { return '<button class="small" data-act="relicin" data-id="' + a.id + '" data-vid="' + v.id + '">Place ' + esc(relicName(a)) + '</button>'; }).join(' ') + '</p>';
  return h + '<p><button class="small ghost" style="color:var(--ink)" data-act="tab" data-tab="relicsTab">All relics</button></p>';
}
function researchPanel(v) {
  var h = '<h3>Research</h3>';
  if (v.researching) h += '<p>Researching <b>' + esc(UNIT[v.researching.uid].name) + '</b>: ' + tm(v.researching.end) + ' ' + goldBtn('finr', GOLD_FINISH) + '</p>';
  h += '<div class="scroll"><table class="traint">';
  myUnits().forEach(function (u) {
    if (!u.req) return;
    var st;
    if (researched(v, u.id)) st = '<span class="ok">Researched</span>';
    else if (v.researching && v.researching.uid === u.id) st = tm(v.researching.end);
    else { var miss = reqMissing(v, u.id); st = miss.length ? '<small class="muted">Needs ' + esc(miss.join(', ')) + '</small>' : costHtml(researchCost(u.id), v) + ' <span class="num">' + dur(researchTime(v, u.id)) + '</span> <button class="small" data-act="research" data-u="' + u.id + '"' + (v.researching ? ' disabled' : '') + '>Research</button>' + (v.researching ? '' : ' ' + barterBtn(v, researchCost(u.id), 'barterres', 'data-u="' + u.id + '"', 'Exchange and research')); }
    h += '<tr><td>' + unitPortrait(u.id) + '<b>' + esc(u.name) + '</b><br>' + unitStats(u) + '</td><td>' + st + '</td></tr>';
  });
  return h + '</table></div>';
}
function smithPanel(v) {
  var h = '<h3>Upgrade weapons and armour</h3>';
  if (v.smithing) h += '<p>Upgrading <b>' + esc(UNIT[v.smithing.uid].name) + '</b> to ' + v.smithing.lvl + ': ' + tm(v.smithing.end) + ' ' + goldBtn('fins', GOLD_FINISH) + '</p>';
  h += '<div class="scroll"><table class="traint">';
  myUnits().forEach(function (u) {
    if (u.k === 'settler' || u.k === 'chief' || !researched(v, u.id)) return;
    var l = v.smith[u.id] || 0, c = smithCost(u.id, l);
    h += '<tr><td>' + unitPortrait(u.id) + '<b>' + esc(u.name) + '</b> level ' + l + ' <small class="muted">(+' + Math.round((smithMul({ x: l }, 'x') / smithMul({ x: 0 }, 'x') - 1) * 100) + '%)</small></td><td>' + (l >= bLevel(v, 'forgeHall') ? '<small class="muted">Raise the forge to go higher</small>' : costHtml(c, v) + ' <span class="num">' + dur(smithTime(v, u.id, l)) + '</span> <button class="small" data-act="smith" data-u="' + u.id + '"' + (v.smithing ? ' disabled' : '') + '>Upgrade</button>' + (v.smithing ? '' : ' ' + barterBtn(v, c, 'bartersmith', 'data-u="' + u.id + '"', 'Exchange and upgrade'))) + '</td></tr>';
  });
  return h + '</table></div>';
}
function marketPanel(v) {
  var others = S.villages.filter(function (o) { return o !== v; });
  var free = merchantsTotal(v) - merchantsBusy(v);
  var h = '<h3>Send resources</h3><p>Merchants: <b>' + free + '</b> free of ' + merchantsTotal(v) + ', each carries ' + fmt(merchantCap(v)) + '.</p>';
  if (others.length) {
    h += '<div class="row"><select id="mk-to" aria-label="Target village">' + others.map(function (o) { return '<option value="' + o.id + '">' + esc(o.name) + ' (' + o.x + ', ' + o.y + ')</option>'; }).join('') + '</select></div><div class="row" style="margin-top:6px">' +
      [0, 1, 2, 3].map(function (r) { return '<label class="row" style="gap:4px">' + ic(r) + '<input type="number" min="0" id="mk-' + r + '" aria-label="' + RES_NAME[r] + '"></label>'; }).join('') + '<button data-act="market">Send</button><button class="small ghost" style="color:var(--ink)" data-act="mksave" title="Save these amounts as a one-tap preset">Save preset</button></div>' +
      ((S.tradePresets || []).length ? '<div class="row mkpre" style="margin-top:6px">' + S.tradePresets.map(function (p, i) { return '<span class="row" style="gap:2px"><button class="small" data-act="mkpreset" data-i="' + i + '" title="Send this mix to the village above">' + p.map(function (x, r) { return x ? ic(r) + fmt(x) : ''; }).join(' ') + '</button><button class="small ghost" style="color:var(--ink);min-width:28px" data-act="mkdel" data-i="' + i + '" aria-label="Delete preset">×</button></span>'; }).join('') + '</div>' : '');
  } else h += '<p class="muted">Found or conquer a second village to trade between villages.</p>';
  var total = v.res.reduce(function (a, b) { return a + Math.floor(b); }, 0);
  h += '<h3>Caravan</h3><p class="muted">Redistribute everything in this village at a 1:1 rate. Total: <b class="num">' + fmt(total) + '</b>. Remaining to place: <b id="barter-left" class="num">0</b></p><div class="row">' +
    [0, 1, 2, 3].map(function (r) { return '<label class="row" style="gap:4px">' + ic(r) + '<input type="number" min="0" class="barter" id="barter-' + r + '" value="' + Math.floor(v.res[r]) + '" aria-label="' + RES_NAME[r] + '"></label>'; }).join('') +
    '</div><div class="row" style="margin-top:6px"><button class="ghost" style="color:var(--ink)" data-act="bartereven">Split evenly</button><button data-act="barter">Trade ' + coin() + (unlimitedGold() ? '' : GOLD_BARTER) + '</button></div>';
  return h;
}
function feastPanel(v) {
  var h = '<h3>Feasts</h3><p style="margin:0 0 4px">Realm morale: <b>' + Math.floor(moraleNow()) + '</b> / ' + MORALE_MAX + '</p>' + moraleBar() + '<p class="muted"><small>Only feasts raise morale above 100. Relics work above ' + MORALE_RELIC + '.</small></p>';
  if (v.feast) h += '<p>' + FEAST_KINDS[v.feast.kind].name + ' running: ' + tm(v.feast.end) + '</p>';
  for (var k in FEAST_KINDS) {
    var c = FEAST_KINDS[k], thl = bLevel(v, 'mootHall');
    h += '<div class="box"><b>' + c.name + '</b> — morale +' + fmt(feastMorale(v, k)) + ' (needs Moot Hall ' + c.th + ')<br>' + costHtml(c.cost, v) + ' <span class="num">' + dur(c.hours * HOUR / SPEED * hallSpeed(thl)) + '</span> <button class="small" data-act="feastrate" data-k="' + k + '" data-vid="' + v.id + '"' + (thl < c.th || v.feast ? ' disabled' : '') + '>Start</button>' +
      (thl >= c.th && !v.feast && !canAfford(v, c.cost) ? ' ' + barterBtn(v, c.cost, 'feastBarter', 'data-k="' + k + '" data-vid="' + v.id + '"', 'Exchange and start') : '') +
      '<br><small class="feastcd">One feast at a time in each village; morale comes at the start</small></div>';
  }
  return h;
}
function wildPanel(v) {
  var own = [], near = [];
  for (var k in S.tiles) {
    var t = S.tiles[k]; if (t.t !== 'wild') continue;
    var p = k.split(','), x = +p[0], y = +p[1];
    if (t.owner === v.id) own.push('<tr><td>(' + x + ', ' + y + ')</td><td>' + WILD_TYPES[t.ot].name + '</td><td class="n"><button class="small ghost" style="color:var(--ink)" data-act="release" data-x="' + x + '" data-y="' + y + '">Release</button></td></tr>');
    else if (!t.owner && Math.abs(x - v.x) <= 3 && Math.abs(y - v.y) <= 3) near.push('<tr><td>(' + x + ', ' + y + ')</td><td>' + WILD_TYPES[t.ot].name + '</td><td>' + fmt(sumUnits(t.an)) + ' monsters</td><td class="n"><button class="small" data-act="goto" data-x="' + x + '" data-y="' + y + '">Map</button></td></tr>');
  }
  return '<h3>Wildlands</h3><p>Slots: <b>' + wildsOwned(v) + '</b> used of ' + wildSlots(v) + ' (levels 10, 15, 20). To annex, clear the monsters, then win a normal attack that includes your champion.</p>' +
    (own.length ? '<table>' + own.join('') + '</table>' : '') + (near.length ? '<h3>Within reach (3 fields)</h3><div class="scroll"><table>' + near.join('') + '</table></div>' : '<p class="muted">No free wildlands within 3 fields.</p>');
}
function modalFlEdit(id) {
  var fl = S.patrolLists.find(function (f) { return f.id === id; }); if (!fl) return '<p>List not found.</p>';
  var def = fl.def || {};
  return '<h2>Edit patrol</h2><div class="fledit"><label class="fl-f"><span>List name</span><input id="fl-name" maxlength="30" value="' + esc(fl.name) + '"></label>' +
    '<label class="fl-f"><span>Select village</span><select id="fl-vid">' + S.villages.map(function (x) { return '<option value="' + x.id + '"' + (x.id === fl.vid ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></label>' +
    '<h3 style="margin:14px 0 2px">Set default troops</h3><p class="muted" style="margin:0 0 8px">These troops will be pre-filled in a new entry.</p>' +
    '<div class="fl-grid">' + raidUnits().map(function (u) { return '<label class="row" style="gap:6px" title="' + esc(u.name) + '">' + uIcon(u.id) + '<input type="number" min="0" class="fldef" data-u="' + u.id + '" value="' + (def[u.id] || 0) + '" aria-label="' + esc(u.name) + '"></label>'; }).join('') + '</div>' +
    '<label class="row" style="margin-top:12px;gap:8px"><input type="checkbox" id="fl-loss"' + (fl.lossOnly !== false ? ' checked' : '') + ' style="min-height:0;width:20px;height:20px"> Only create reports with losses</label>' +
    '<div class="row" style="margin-top:16px"><button class="ghost" style="color:var(--ink)" data-act="close">Cancel</button><span style="flex:1"></span><button class="ghost" style="color:#8a1f1a" data-act="fldelete" aria-label="Delete list">Delete</button><button data-act="flsave">Save</button></div></div>';
}
// ---------- BARTER merchant for training ----------
function barterTrainMax(v, uid, great) {
  var u = UNIT[uid], mul = great ? 3 : 1, cap = capacity(v), tot = v.res.reduce(function (a, b) { return a + b; }, 0);
  var per = u.cost.reduce(function (a, b) { return a + b; }, 0) * mul, m = Math.floor(tot / per);
  for (var r = 0; r < 4; r++) if (u.cost[r]) m = Math.min(m, Math.floor(cap[r] / (u.cost[r] * mul)));
  if (u.k === 'settler' || u.k === 'chief') m = Math.min(m, expansionCapacity(v, u.k));
  return Math.max(0, m);
}
function barterTrainTarget(v, uid, great, n, prio) {
  var u = UNIT[uid], mul = great ? 3 : 1, cap = capacity(v), tot = Math.floor(v.res.reduce(function (a, b) { return a + b; }, 0));
  var t = u.cost.map(function (c) { return c * mul * n; }), rest = tot - t.reduce(function (a, b) { return a + b; }, 0);
  if (prio != null) { var add = Math.min(rest, cap[prio] - t[prio]); t[prio] += add; rest -= add; }
  // spread what is left evenly, never above storage
  for (var guard = 0; rest > 0 && guard < 10; guard++) {
    var open = [0, 1, 2, 3].filter(function (r) { return t[r] < cap[r]; }); if (!open.length) break;
    var share = Math.floor(rest / open.length) || 1;
    open.forEach(function (r) { var a = Math.min(share, cap[r] - t[r], rest); t[r] += a; rest -= a; });
  }
  return t;
}
function modalBarterTrain(m) {
  var v = cur(), u = UNIT[m.u], mul = m.g ? 3 : 1, have = maxTrainable(v, m.u, m.g), max = barterTrainMax(v, m.u, m.g);
  if (m.n == null) m.n = max; m.n = Math.max(0, Math.min(max, m.n));
  var target = m.mode === 'manual' && m.man ? m.man : barterTrainTarget(v, m.u, m.g, m.n, m.prio);
  var tot = Math.floor(v.res.reduce(function (a, b) { return a + b; }, 0)), sum = target.reduce(function (a, b) { return a + b; }, 0);
  var radio = function (val, on) { return '<button class="barterdot' + (on ? ' on' : '') + '" data-act="barterprio" data-p="' + val + '" aria-label="' + (val === 'even' ? 'Distribute evenly' : 'Prioritise ' + RES[val]) + '"></button>'; };
  var h = '<h2>Caravan</h2><div class="barterunit">' + uIcon(m.u, 'ubig') + '<b>' + esc(u.name) + '</b><span class="pill">' + fmt(m.n) + '</span></div>' +
    '<div class="row bartercost">' + [0, 1, 2, 3].map(function (r) { return '<span class="pill">' + ic(r) + ' ' + fmt(u.cost[r] * mul) + '</span>'; }).join('') + '</div>' +
    '<div class="row" style="align-items:center;justify-content:space-between;margin-top:10px"><div>Currently available: <b>' + fmt(have) + '</b><br>Maximum available: <b>' + fmt(max) + '</b></div>' +
    '<div class="row"><input type="number" id="bartern" min="0" max="' + max + '" value="' + m.n + '" style="width:7em" aria-label="How many to train"><button class="small" data-act="bartermax" title="Maximum">&gt;|</button></div></div>' +
    '<input type="range" id="barterslider" min="0" max="' + max + '" value="' + m.n + '" style="width:100%;margin:10px 0" aria-label="How many to train">' +
    '<div class="row" style="margin-bottom:6px"><button class="small' + (m.mode !== 'manual' ? '' : ' ghost') + '" data-act="bartermode" data-m="auto"' + (m.mode !== 'manual' ? '' : ' style="color:var(--ink)"') + '>Automatic distribution</button><button class="small' + (m.mode === 'manual' ? '' : ' ghost') + '" data-act="bartermode" data-m="manual"' + (m.mode === 'manual' ? '' : ' style="color:var(--ink)"') + '>Manual distribution</button></div>';
  if (m.mode !== 'manual') {
    h += '<div class="row" style="justify-content:space-between;align-items:center">Distribute remaining resources evenly: ' + radio('even', m.prio == null) + '</div>' +
      '<p style="margin:8px 0 4px">Or prioritize remaining resources first to:</p><div class="row" style="justify-content:space-between">' + [0, 1, 2, 3].map(function (r) { return '<span class="row" style="gap:6px">' + ic(r) + radio(r, m.prio === r) + '</span>'; }).join('') + '</div>';
  } else {
    h += '<p class="muted" style="margin:4px 0">Type the amounts you want after the exchange. They must add up to ' + fmt(tot) + ' and cover the troops.</p><div class="row">' + [0, 1, 2, 3].map(function (r) { return '<label class="row" style="gap:4px">' + ic(r) + '<input type="number" class="barterman" data-r="' + r + '" value="' + target[r] + '" style="width:7em"></label>'; }).join('') + '</div>' +
      '<p class="' + (sum === tot ? 'muted' : 'err') + '">Total ' + fmt(sum) + ' / ' + fmt(tot) + '</p>';
  }
  h += '<div class="box" style="margin-top:10px"><small>After the exchange:</small><div class="row">' + [0, 1, 2, 3].map(function (r) { return '<span>' + ic(r) + ' ' + fmt(target[r]) + '</span>'; }).join('') + '</div></div>' +
    msgHtml() + '<div class="row" style="justify-content:center;margin-top:12px"><button data-act="barterredeem"' + (m.n > 0 ? '' : ' disabled') + '>Redeem ' + coin() + GOLD_BARTER + '</button></div><p class="muted" style="text-align:center;margin:6px 0 0"><small>Current gold: ' + fmt(S.gold) + '. Exchanges resources and starts training; training time is not changed.</small></p>';
  return h;
}
// the victory scroll: shown once when the Dawnspire is complete, and again from the Empire tab
function victoryScroll() {
  var days = Math.max(1, Math.round((S.won - S.created) / DAY)), held = (S.relics || []).filter(function (a) { return a.vid && vById(a.vid); }).length, purge = S.wonBy === 'purge', crown = S.wonBy === 'crown';
  var rows = [[purge ? 'Days to purge the Ashen Host' : crown ? 'Days to win the Crown of Ages' : 'Days to raise the Dawnspire', fmt(days)], ['Strongholds conquered', fmt(st('conquered'))], ['Strongholds razed', fmt(st('razed'))], ['Villages', fmt(S.villages.length)], ['Population', fmt(totalPop())], ['Honour earned', fmt(st('honour'))],
    ['Champion level', fmt(S.champion.level)], ['Crown Relics held', fmt(held)], ['Contracts', fmt(st('adventures'))], ['Monsters defeated', fmt(st('monsters'))], ['Raids sent', fmt(st('raids'))]];
  return '<div class="victory"><div class="vsun">' + ART.building('dawnspire', 'vtower') + '</div><h2>The Age of Crowns</h2>' +
    '<p class="vtext">On day ' + days + (purge ? ', the last Ashen stronghold fell and the Host was purged from the realm. ' + esc(PEOPLES[S.people].name) + (S.people === 'highmarch' ? ' purges' : ' purge') + ' the Ashen Host under your leadership, ' : crown ? ', the tenth day of the watch ended with every Crown Relic whole. The Crown of Ages is yours. ' + esc(PEOPLES[S.people].name) + (S.people === 'highmarch' ? ' rules' : ' rule') + ' the age under your leadership, ' : ', the Dawnspire was completed. Its light rose over the realm and the Ash was sealed. ' + esc(PEOPLES[S.people].name) + (S.people === 'highmarch' ? ' triumphs' : ' triumph') + ' under your leadership, ') + esc(S.player) + '.</p>' +
    '<table class="vstats">' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td class="n num">' + r[1] + '</td></tr>'; }).join('') + '</table>' +
    '<div class="row" style="justify-content:center;margin-top:12px"><button data-act="close">Continue the reign</button><button class="ghost" data-act="tab" data-tab="chron">Read the Chronicle</button></div></div>';
}
// the Ashen King on the Ashen Host card (Dec 14)
function kingLine() {
  if (!S.king) return S.endgame ? '' : '<p class="muted">The Ashen King, an ogre overlord, wakes with the Host.</p>';
  if (S.king.dead) return '<p class="ok">The Ashen King is dead.</p>';
  var k = kingHome(), t = k && S.tiles[k], p = k ? k.split(',') : null;
  return '<p>' + ART.unit('ax10', 'ui') + ' <b>The Ashen King</b> (strength ' + fmt(kingStr()) + ') ' + (kingOut() ? 'is leading an attack.' : 'holds ' + esc(t ? t.name : '?') + (p ? ' (' + p[0] + ', ' + p[1] + ')' : '') + '.') +
    (S.now < (S.king.hurtUntil || 0) ? ' He is wounded and cannot lead an attack for ' + tm(S.king.hurtUntil) + '.' : '') + ' He cannot die while one stronghold stands.</p>';
}
// Crown of Ages (Efraim, Dec 14): third way to win
function crownLine() {
  var c = crownRelics();
  return '<p><b>Crown of Ages:</b> every relic Unique (' + c.have + ' of ' + c.all + ' now) and morale above ' + MORALE_RELIC + ' (now ' + Math.floor(moraleNow()) + ') for ' + CROWN_DAYS + ' days in a row.' +
    (S.crown && !S.won ? ' <b class="ok">Day ' + Math.min(CROWN_DAYS, Math.floor((S.now - S.crown.since) / DAY) + 1) + ' of ' + CROWN_DAYS + '.</b>' : '') + '</p>';
}
// #52 tap a picture for the full text and story
function infoHtml(k, id) {
  var v = cur();
  if (k === 'b') { var d = BUILD[id]; if (!d) return ''; var miss = reqMet(v, id).filter(function (x) { return x !== 'already built'; });
    return '<div class="infoart">' + bldArt(id, null, 10) + '</div><h2>' + esc(d.name) + '</h2>' + (LORE[id] ? '<p class="lore">' + esc(LORE[id]) + '</p>' : '') + '<p>' + esc(d.desc) + '</p>' +
      '<p class="muted">Up to level ' + d.max + ' · population ' + d.pop + ' a level' + (d.capitalOnly ? ' · capital only' : '') + (d.people ? ' · ' + esc(PEOPLES[d.people].name) + ' only' : '') + '</p>' + (miss.length ? '<p class="req">Needs ' + esc(miss.join(', ')) + '</p>' : ''); }
  if (k === 'u') { var u = UNIT[id]; if (!u) return '';
    if (!loreOpen(id)) return '<div class="infoart lorelock">?</div><h2>' + esc(u.name) + '</h2><p class="muted">This Lore Book page has not been found yet. Danger-3 Epic, Legendary and Dawnspire contracts always bring back a page you lack, and found pages stay in every game.</p>';
    return '<div class="infoart">' + darkScene(uIcon(id, 'upa'), 'uscene big', 'unit-' + id) + '</div><h2>' + esc(u.name) + '</h2>' + (LORE[id] ? '<p class="lore">' + esc(LORE[id]) + '</p>' : '') +
      '<p>' + sym('sword') + ' attack ' + u.a + ' · ' + sym('shield') + ' defence ' + u.di + ' against foot, ' + u.dc + ' against riders</p><p>Speed ' + u.sp * TROOP_SPEED + ' fields an hour · carries ' + u.cap + ' · eats ' + (u.up || 1) + ' grain an hour</p>' + (u.req && !researched(v, id) ? '<p class="req">Research it in the Hall of Lore first.</p>' : ''); }
  if (k === 'rep') { var rr = S.reports.find(function (x) { return x.id === +id; }); if (!rr) return ''; return '<h2>' + esc(rr.title) + '</h2>' + ((rr.notes || []).length ? '<ul class="rnotes">' + rr.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>' : '<p class="muted">Nothing more to tell.</p>'); }
  if (k === 'q') { var q = QUESTS.find(function (x) { return x.id === id; }); if (!q) return ''; var st = questState(q, v);
    return '<div class="infoart qbig">' + navIcon(QCAT_ICON[q.cat] || 'quests') + '</div><h2>' + esc(st.title) + '</h2><p class="muted">' + (q.scope === 'v' ? 'Counts in each village on its own (' + esc(v.name) + ' now)' : 'Counts once for your whole empire') + ' · ' + q.cat + ' · step ' + (st.i + 1) + ' of ' + q.steps.length + '</p>' +
      '<p>Progress: <b>' + fmt(Math.min(st.val, st.target)) + ' / ' + fmt(st.target) + '</b></p><p>Reward: ' + rewText(st.rew) + '. Resources go into your champion\'s resources, so nothing is lost to full storage.</p>' + (st.ready ? '<p><button data-act="claimq" data-id="' + q.id + '">Claim reward</button></p>' : ''); }
  return '';
}
function renderInfo() {
  var box = $('infopop'); if (!box) { box = document.createElement('div'); box.id = 'infopop'; document.body.appendChild(box); }
  if (!UI.info) { box.innerHTML = ''; return; }
  var h = UI.info.k === 'nt' ? UI.info.html : infoHtml(UI.info.k, UI.info.id); if (!h) { UI.info = null; box.innerHTML = ''; return; }
  box.innerHTML = '<div class="infowrap" data-act="infoclose"><div class="infobox" role="dialog" aria-modal="true"><button class="x" data-act="infoclose" aria-label="Close">×</button>' + h + '</div></div>';
}
// #51 long texts show their first five words and a "continue reading" link
UI.readOpen = UI.readOpen || {};
function readMore(root) {
  if (!root) return;
  var els = root.querySelectorAll('p, i.lore, .tabhint, .qcard > b');
  Array.prototype.forEach.call(els, function (el) {
    if (el.classList.contains('rm') || el.closest('.rm, .infobox, .row, .box, table, .err, .req, .slots, .look, .chest, .vscene, .fscene, .pscene, .toast, .updbar, .mslot') || /\b(err|req|ok|num)\b/.test(el.className)) return;
    if (el.querySelector('button, input, select, a, svg, textarea')) return;
    var txt = el.textContent.replace(/\s+/g, ' ').trim(), words = txt.split(' ');
    if (words.length <= 5) return;
    var hsh = 0; for (var i = 0; i < txt.length; i++) hsh = (hsh * 31 + txt.charCodeAt(i)) | 0;
    el.classList.add('rm'); el.dataset.h = hsh; if (UI.readOpen[hsh]) el.classList.add('open');
    el.innerHTML = '<span class="rmS">' + esc(words.slice(0, 5).join(' ')) + '… </span><span class="rmF">' + el.innerHTML + '</span><button class="rmB" data-act="readmore">continue reading</button>';
  });
}
function renderModal() {
  var box = $('modal');
  if (!UI.modal) { box.innerHTML = ''; return; }
  var v = cur(), m = UI.modal, body;
  if (m.kind === 'field') body = modalField(v, m.i);
  else if (m.kind === 'slot') body = v.b[m.s] ? modalBuilding(v, m.s) : modalNew(v, m.s);
  else if (m.kind === 'sim') body = modalSim();
  else if (m.kind === 'fledit') body = modalFlEdit(m.fl);
  else if (m.kind === 'bartertrain') body = modalBarterTrain(m);
  else if (m.kind === 'victory') body = victoryScroll();
  else if (m.kind === 'queues') body = modalQueues();
  else if (m.kind === 'away') body = modalAway();
  else if (m.kind === 'reports') body = dispatchList();
  else if (m.kind === 'rep') body = dispatchOpen(m.id);
  else if (m.kind === 'flier') body = ntFlierOpen(UI.flier);
  else if (m.kind === 'confirm') body = '<h2>' + esc(m.title) + '</h2><p>' + esc(m.text) + '</p><div class="row"><button class="red" data-act="' + m.act + '">' + esc(m.yes) + '</button><button class="ghost" style="color:var(--ink)" data-act="close">Cancel</button></div>';
  var scroll = box.querySelector('.modalwrap') ? box.querySelector('.modalwrap').scrollTop : 0;
  var dsp = m.kind === 'reports' || m.kind === 'rep', sheet = m.kind === 'slot' || m.kind === 'field';
  box.innerHTML = '<div class="modalwrap' + (dsp ? ' dspwrap' : '') + (sheet ? ' ntsheetwrap' : '') + '" data-act="backdrop"><div class="modal' + (dsp ? ' dsp' : '') + (sheet ? ' ntsheet' : '') + (m.kind === 'flier' ? ' ntflm' : '') + '" role="dialog" aria-modal="true"><button class="x" data-act="close" aria-label="Close">×</button>' + body + '</div></div>';
  box.querySelector('.modalwrap').scrollTop = scroll;
  if (sheet) ntHelpify(box); ntSheetFit();
  fitModal();
}

// ---------- map ----------
function farmTargets() { var s = {}; S.patrolLists.forEach(function (f) { f.entries.forEach(function (e) { s[key(e.x, e.y)] = 1; }); }); return s; }
function tileKind(t, x, y) {
  if (!t) return 'valley'; // Dec 14 free fields: every valley is alike, only the wildlands around it differ
  return t.t;
}
var TER_COLORS = ['#3f6a2c', '#9a8a52', '#80858a', '#8fb352'];
var MAP_COLORS = { valley: '#7d9f52', c15: '#d8b84a', c9: '#c4ac5c', wild: '#2f7a3d', village: '#3f8fe0', inactive: '#8a8676', ashen: '#8b2a35', spire: '#e2a72e', plan: '#9a5ad0', art: '#5a48b0' };
function tileTitle(t, x, y, v) {
  var d = dist(v.x, v.y, x, y).toFixed(1) + ' fields', k = tileKind(t, x, y);
  if (k === 'valley') { var gw = cropWilds(x, y).tot; return TERRAIN[terrainAt(x, y)] + ' (' + x + ', ' + y + ')' + (gw ? ' · grain wildlands +' + gw + '%' : '') + ' · ' + d; }
  if (k === 'wild') return tileLabel(t, x, y) + ' · ' + WILD_TYPES[t.ot].name + (t.owner ? '' : ' · ' + sumUnits(t.an) + ' monsters') + ' · ' + d;
  if (k === 'inactive') return tileLabel(t, x, y) + ' · pop ' + t.pop + ' · ' + d;
  return tileLabel(t, x, y) + ' · ' + d;
}
// map decoration follows the terrain: woods, hill mounds, peaks, grain
function decoFor(x, y) {
  var r = hash2(S.seed + 5, x, y), tr = terrainAt(x, y);
  if (tr === 0) return r < 0.75 ? '<i class="dc tr"></i><i class="dc tr b"></i>' : '<i class="dc tr"></i>';
  if (tr === 1) return r < 0.6 ? '<i class="dc hl"></i>' : r < 0.75 ? '<i class="dc rk"></i>' : '';
  if (tr === 2) return r < 0.7 ? '<i class="dc mt"></i>' : '<i class="dc rk"></i>';
  return r < 0.45 ? '<i class="dc gr"></i>' : r < 0.55 ? '<i class="dc fl"></i>' : r < 0.6 ? '<i class="dc pd"></i>' : '';
}
function viewMap(v) {
  if (UI.mx === null) { UI.mx = v.x; UI.my = v.y; }
  var N = UI.mz || 11, half = Math.floor(N / 2), ft = farmTargets(), adv = {}, filt = UI.mf || 'all';
  S.adventures.forEach(function (a) { adv[key(a.x, a.y)] = a; });
  var x0 = UI.mx - half, y1 = UI.my + half;
  var cells = '', small = N >= 15;
  for (var y = y1; y > y1 - N; y--) for (var x = x0; x < x0 + N; x++) {
    if (!inMap(x, y)) { cells += '<div class="tile edge"></div>'; continue; }
    var t = tileAt(x, y), k = tileKind(t, x, y), cls = 'tile k-' + k, g = '';
    if (k === 'valley' || k === 'c15' || k === 'c9') { if ((x * 7 + y * 13) % 3 === 0) cls += ' g2'; g = '<i class="ter tr' + terrainAt(x, y) + '"></i>'; if (!small) g += decoFor(x, y); if (k !== 'valley') g += '<span class="cl">' + (k === 'c15' ? '15' : '9') + '</span>'; }
    else if (k === 'wild') { cls += t.owner ? ' mine' : ''; g = ART.wild(t.ot, sumUnits(t.an), !!t.owner) + (!t.owner && sumUnits(t.an) ? '<svg class="paw"><use href="#i-paw"/></svg>' : '') + (N <= 11 ? ART.wildBadge(t.ot) : ''); }
    else if (k === 'village') { cls += t.vid === v.id ? ' cur' : ''; var tv = vById(t.vid); g = ART.village(tv ? population(tv) : 50, 'mine') + (!small && tv ? '<span class="tag">' + esc(tv.name) + '</span>' : ''); }
    else if (k === 'inactive') { g = ART.village(t.pop, 'ruin') + (!small ? '<span class="pop">' + t.pop + '</span>' : ''); }
    else if (k === 'ashen') g = '<svg class="full" viewBox="0 0 64 64"><use href="#m-fort"/></svg>';
    else if (k === 'spire') g = '<svg class="full" viewBox="0 0 64 64"><use href="#m-dawnspire"/></svg>';
    else if (k === 'plan') g = '<svg class="full" viewBox="0 0 64 64"><use href="#m-fort"/></svg><svg class="paw" style="color:#efe1ff"><use href="#i-scroll"/></svg>';
    else if (k === 'art') { cls += t.aid ? '' : ' looted'; g = '<svg class="full" viewBox="0 0 64 64"><use href="#m-gem"/></svg>'; }
    if (filt !== 'all') {
      var keep = filt === 'wild' ? k === 'wild' && !t.owner : filt === 'farm' ? k === 'inactive' || (k === 'wild' && !t.owner) : filt === 'crop' ? k === 'valley' && cropWilds(x, y).tot >= 100 : filt === 'ashen' ? ['ashen', 'spire', 'plan', 'art'].indexOf(k) >= 0 : filt === 'mine' ? k === 'village' || (k === 'wild' && t.owner) : true;
      if (!keep && k !== 'village') cls += ' dim';
    }
    if (UI.sel && UI.sel.x === x && UI.sel.y === y) cls += ' sel';
    var a = adv[key(x, y)];
    cells += '<button class="' + cls + '" data-act="tile" data-x="' + x + '" data-y="' + y + '" title="' + esc(tileTitle(t, x, y, v)) + '">' + g + (a ? '<i class="adv' + (a.danger === 3 ? ' hard' : '') + '"></i>' : '') + (ft[key(x, y)] ? '<i class="tgt"></i>' : '') + '</button>';
  }
  // troop movement lines
  var lines = '', cw = 100 / N;
  var pos = function (x, y) { return [(x - x0 + 0.5) * cw, (y1 - y + 0.5) * cw]; };
  S.moves.forEach(function (m) {
    if (m.type === 'tradeback') return;
    var a = pos(m.fx, m.fy), b = pos(m.x, m.y), f = Math.max(0, Math.min(1, (Date.now() - m.start) / Math.max(1, m.arrive - m.start)));
    var col = m.owner === 'n' ? '#ff5a4a' : m.type === 'return' ? '#7fe07f' : m.type === 'trade' ? '#7fc8ff' : m.type === 'adventure' ? '#ffd36b' : m.type === 'reinforce' ? '#7fc8ff' : '#ffb020';
    var px = a[0] + (b[0] - a[0]) * f, py = a[1] + (b[1] - a[1]) * f;
    lines += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="' + col + '" stroke-width="0.5" stroke-dasharray="1.4 1" vector-effect="none" opacity=".9"/><circle cx="' + px + '" cy="' + py + '" r="' + Math.max(0.8, cw * 0.12) + '" fill="' + col + '" stroke="#000" stroke-width=".25"/>';
  });
  var colsLbl = '', rowsLbl = '';
  for (var cx = x0; cx < x0 + N; cx++) colsLbl += '<span>' + (inMap(cx, 0) ? cx : '') + '</span>';
  for (var ry = y1; ry > y1 - N; ry--) rowsLbl += '<span>' + (inMap(0, ry) ? ry : '') + '</span>';
  var zoomBtns = [7, 11, 15, 21, 31, 51].map(function (z) { return '<button class="small' + (N === z ? '' : ' ghost') + '" data-act="zoom" data-z="' + z + '">' + z + '×' + z + '</button>'; }).join('');
  var filters = [['all', 'Everything'], ['farm', 'Patrol targets'], ['wild', 'Wildlands'], ['crop', 'Grain spots'], ['ashen', 'Ashen Host'], ['mine', 'My villages']].map(function (f) { return '<button class="small' + (filt === f[0] ? '' : ' ghost') + '" data-act="mfilt" data-f="' + f[0] + '">' + f[1] + '</button>'; }).join('');
  var nav = '<div class="mapbar" data-tabname="Controls"><div class="row">' + zoomBtns + '</div><div class="row"><button class="small" data-act="pan" data-dx="-' + half + '" data-dy="0" aria-label="West">◀</button><button class="small" data-act="pan" data-dx="0" data-dy="' + half + '" aria-label="North">▲</button><button class="small" data-act="pan" data-dx="0" data-dy="-' + half + '" aria-label="South">▼</button><button class="small" data-act="pan" data-dx="' + half + '" data-dy="0" aria-label="East">▶</button>' +
    '<input type="number" id="gx" value="' + UI.mx + '" aria-label="x" style="width:4.5em"><input type="number" id="gy" value="' + UI.my + '" aria-label="y" style="width:4.5em"><button class="small" data-act="jump">Go</button><button class="small ghost" data-act="home">Home</button></div><div class="row">' + filters + '</div></div>';
  var legend = '<div class="legend" data-tabname="Legend"><span><i style="background:#3f8fe0"></i>Your villages</span><span><i style="background:#2f7a3d"></i>Wildland (paw = monsters)</span><span><i style="background:#8a8676"></i>Abandoned (number = pop)</span><span><i style="background:#8b2a35"></i>Ashen Host</span><span><i style="background:#3f6a2c"></i>Forest: timber</span><span><i style="background:#9a8a52"></i>Hills: clay</span><span><i style="background:#80858a"></i>Mountains: iron</span><span><i style="background:#8fb352"></i>Plains: grain</span><span><i style="background:var(--gold);border-radius:50%"></i>Contract</span><span><i style="background:var(--red)"></i>In a patrol</span>' + (S.artReleased ? '<span><i style="background:#5a48b0"></i>Relic</span>' : '') + (S.endgame ? '<span><i style="background:#e2a72e"></i>Dawnspire site</span><span><i style="background:#9a5ad0"></i>Plan fortress</span>' : '') + '<span><i style="background:#ffb020;height:3px"></i>Troops out</span><span><i style="background:#7fe07f;height:3px"></i>Returning</span><span><i style="background:#ff5a4a;height:3px"></i>Ashen attack</span></div>';
  var board = '<div class="mapwrap pgfirst"><div class="rul top" style="grid-template-columns:repeat(' + N + ',minmax(0,1fr))">' + colsLbl + '</div><div class="rul left" style="grid-template-rows:repeat(' + N + ',minmax(0,1fr))">' + rowsLbl + '</div>' +
    '<div class="map z' + N + '" id="mapgrid" style="grid-template-columns:repeat(' + N + ',minmax(0,1fr))">' + cells + '<svg class="lines" viewBox="0 0 100 100" preserveAspectRatio="none">' + lines + '</svg></div></div>';
  return '<div class="grid mapgridL"><div class="card mapcard">' + nav + board + '<p class="muted maphelp" data-tabname="Help"><small>Drag the map or use the arrow keys to move. Hover a tile for details, click it for actions.</small></p>' + legend + '</div><div>' + tileCard(v) + miniMap(v, x0, y1, N) + '</div></div>';
}
function miniMap(v, x0, y1, N) {
  return '<div class="card mini"><div class="row" style="justify-content:space-between"><h3 style="margin:0">World</h3><small class="muted">click to jump</small></div><canvas id="minimap" width="246" height="246" data-x0="' + x0 + '" data-y1="' + y1 + '" data-n="' + N + '" aria-label="Minimap of the whole world"></canvas></div>';
}
function drawMini() {
  var c = $('minimap'); if (!c || !S) return;
  var g = c.getContext('2d'), size = 2 * MAP_R + 1, px = c.width / size, v = cur();
  g.fillStyle = '#5f7f40'; g.fillRect(0, 0, c.width, c.height);
  for (var x = -MAP_R; x <= MAP_R; x++) for (var y = -MAP_R; y <= MAP_R; y++) {
    var t = tileAt(x, y), k = tileKind(t, x, y);
    if (k === 'valley') { g.fillStyle = TER_COLORS[terrainAt(x, y)]; g.fillRect((x + MAP_R) * px, (MAP_R - y) * px, px + 0.5, px + 0.5); continue; }
    g.fillStyle = k === 'wild' && t.owner ? '#3f8fe0' : MAP_COLORS[k];
    var big = k === 'village' || k === 'ashen' || k === 'spire' || k === 'art' || k === 'plan';
    g.fillRect((x + MAP_R) * px - (big ? 1 : 0), (MAP_R - y) * px - (big ? 1 : 0), px + (big ? 2 : 0), px + (big ? 2 : 0));
  }
  S.adventures.forEach(function (a) { g.fillStyle = '#ffd36b'; g.beginPath(); g.arc((a.x + MAP_R + 0.5) * px, (MAP_R - a.y + 0.5) * px, px * 0.5, 0, 7); g.fill(); });
  var x0 = +c.dataset.x0, y1 = +c.dataset.y1, n = +c.dataset.n;
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect((x0 + MAP_R) * px, (MAP_R - y1) * px, n * px, n * px);
  g.strokeStyle = '#ffd36b'; g.lineWidth = 1.5; g.beginPath(); g.arc((v.x + MAP_R + 0.5) * px, (MAP_R - v.y + 0.5) * px, px * 2.2, 0, 7); g.stroke();
}
function nearestCroppers(v, type) {
  var list = [];
  for (var x = -MAP_R; x <= MAP_R; x++) for (var y = -MAP_R; y <= MAP_R; y++) {
    if (tileAt(x, y)) continue;
    var d = valleyDist(x, y), t = d.join('-');
    if (type ? t !== type : d[3] < 9) continue;
    // free crop wilds inside the 7x7 square (3 fields each way) that a Champion's Hall can annex: best 3 count
    var oas = [];
    for (var ox = -3; ox <= 3; ox++) for (var oy = -3; oy <= 3; oy++) {
      var tt = tileAt(x + ox, y + oy);
      if (tt && tt.t === 'wild' && !tt.owner) WILD_TYPES[tt.ot].bonus.forEach(function (b) { if (b[0] === 3) oas.push(b[1]); });
    }
    oas.sort(function (a, b) { return b - a; }); oas = oas.slice(0, 3);
    var tot = oas.reduce(function (a, b) { return a + b; }, 0);
    if (tot < (UI.vmin || 0)) continue;
    list.push({ x: x, y: y, c: d[3], t: t, d: dist(v.x, v.y, x, y), oas: oas, tot: tot });
  }
  var byBest = UI.vsort !== 'near', cmp = function (a, b) { return byBest ? (b.tot - a.tot || b.c - a.c || a.d - b.d) : a.d - b.d; };
  if (type) return list.sort(cmp).slice(0, 15);
  if (byBest) return list.sort(cmp).slice(0, 15);
  var c15 = list.filter(function (a) { return a.c === 15; }).sort(cmp).slice(0, 8), c9 = list.filter(function (a) { return a.c === 9; }).sort(cmp).slice(0, 7);
  return c15.concat(c9);
}
function oasCell(c) {
  if (!c.oas.length) return '<small class="muted">no grain wildland</small>';
  var cnt = {}; c.oas.forEach(function (p) { cnt[p] = (cnt[p] || 0) + 1; });
  var parts = Object.keys(cnt).sort(function (a, b) { return b - a; }).map(function (p) { return (cnt[p] > 1 ? cnt[p] + '×' : '') + p + '%'; });
  var cls = c.tot >= 150 ? 'ok' : c.tot >= 100 ? 'warnc' : '';
  return '<b class="num ' + cls + '">+' + c.tot + '%</b> <small class="muted">' + parts.join(' + ') + '</small>';
}
function cropWilds(x, y) {
  // free crop wilds a Champion's Mansion could annex from (x|y): within 3 fields, best 3 count
  var oas = [];
  for (var ox = -3; ox <= 3; ox++) for (var oy = -3; oy <= 3; oy++) {
    var tt = tileAt(x + ox, y + oy);
    if (tt && tt.t === 'wild' && !tt.owner) WILD_TYPES[tt.ot].bonus.forEach(function (b) { if (b[0] === 3) oas.push(b[1]); });
  }
  oas.sort(function (a, b) { return b - a; }); oas = oas.slice(0, 3);
  return { oas: oas, tot: oas.reduce(function (a, b) { return a + b; }, 0) };
}
// Dec 14 free fields: the finder ranks spots by the grain bonus of the free grain wildlands around them (no more 9/15 valleys)
function findCroppers(o) {
  var near = {};
  for (var k in S.tiles) { // only spots within 3 fields of a free grain wildland can score
    var w = S.tiles[k]; if (w.t !== 'wild' || w.owner || !WILD_TYPES[w.ot].bonus.some(function (b) { return b[0] === 3; })) continue;
    var p = k.split(',').map(Number);
    for (var ox = -3; ox <= 3; ox++) for (var oy = -3; oy <= 3; oy++) near[key(p[0] + ox, p[1] + oy)] = [p[0] + ox, p[1] + oy];
  }
  var out = [];
  for (var nk in near) {
    var x = near[nk][0], y = near[nk][1];
    if (!inMap(x, y)) continue;
    if (o.quad === 'nw' && !(x < 0 && y > 0) || o.quad === 'ne' && !(x > 0 && y > 0) || o.quad === 'sw' && !(x < 0 && y < 0) || o.quad === 'se' && !(x > 0 && y < 0)) continue;
    var t = tileAt(x, y);
    if (t && (o.unocc || !/^(inactive|ashen)$/.test(t.t))) continue;
    var co = cropWilds(x, y);
    if (!co.tot || co.tot < o.min) continue;
    out.push({ x: x, y: y, d: dist(o.x, o.y, x, y), oas: co.oas, tot: co.tot, occ: t ? (t.t === 'ashen' ? 'Ashen Host' : 'abandoned village') : '' });
  }
  return out.sort(function (a, b) { return b.tot - a.tot || a.d - b.d; }).slice(0, 60);
}
function tileCard(v) {
  if (!UI.sel) {
    var o = UI.cf || (UI.cf = { x: v.x, y: v.y, quad: 'all', min: 50, unocc: true });
    var radio = function (name, val, label, cur) { return '<label class="row" style="gap:4px"><input type="radio" name="' + name + '" value="' + val + '" data-chg="cf" data-f="' + name + '"' + (cur === val ? ' checked' : '') + ' style="min-height:0;width:18px;height:18px">' + label + '</label>'; };
    var h = '<div class="card cfcard"><h2>Grain spot finder</h2><div class="box cfbox">' +
      '<div class="row"><span class="cfl">Start position:</span><label>X: <input type="number" id="cfx" value="' + o.x + '" style="width:5.5em"></label><label>Y: <input type="number" id="cfy" value="' + o.y + '" style="width:5.5em"></label></div>' +
      '<div class="row" style="align-items:flex-start"><span class="cfl">Quadrant:</span><div class="cfq">' + radio('quad', 'nw', 'North West', o.quad) + radio('quad', 'ne', 'North East', o.quad) + radio('quad', 'sw', 'South West', o.quad) + radio('quad', 'se', 'South East', o.quad) + radio('quad', 'all', 'all', o.quad) + '</div></div>' +
      '<div class="row"><span class="cfl">Wildland grain bonus (at least):</span><select data-chg="cf" data-f="min">' + [0, 25, 50, 75, 100, 125, 150].map(function (m) { return '<option value="' + m + '"' + (o.min === m ? ' selected' : '') + '>' + (m ? '+' + m + '%' : 'any') + '</option>'; }).join('') + '</select></div>' +
      '<label class="row" style="gap:6px"><input type="checkbox" data-chg="cf" data-f="unocc"' + (o.unocc ? ' checked' : '') + ' style="min-height:0;width:18px;height:18px"> only show unoccupied</label></div>' +
      '<button data-act="cfsearch">Search</button> <small class="muted">Every village starts with the same 18 empty patches, so a great grain capital comes from the free grain wildlands within 3 fields: a village can hold 3 outposts, so the best 3 count. Best spots first.</small>';
    if (UI.cfres) {
      h += UI.cfres.length ? '<div class="scroll" style="margin-top:10px"><table><tr><th class="n">Dist.</th><th>Spot</th><th>Wildland grain bonus</th><th></th></tr>' + UI.cfres.map(function (c) {
        return '<tr><td class="n num">' + c.d.toFixed(1) + '</td><td><b class="num">(' + c.x + ', ' + c.y + ')</b>' + (c.occ ? '<br><small class="muted">' + c.occ + '</small>' : '') + '</td><td>' + oasCell(c) + '</td><td class="n"><button class="small ghost" style="color:var(--ink)" data-act="goto" data-x="' + c.x + '" data-y="' + c.y + '">Show</button></td></tr>';
      }).join('') + '</table></div>' + (UI.cfres.length >= 60 ? '<p class="muted"><small>Showing the nearest 60.</small></p>' : '') : '<p class="muted" style="margin-top:10px">No spots match. Try a lower wildland bonus or another quadrant.</p>';
    }
    return h + '</div>';
  }
  var x = UI.sel.x, y = UI.sel.y, t = tileAt(x, y), d = dist(v.x, v.y, x, y);
  var h = '<div class="card"><h2>' + esc(tileLabel(t, x, y)) + '</h2><p class="muted">' + d.toFixed(1) + ' fields from ' + esc(v.name) + '</p>';
  if (d > 0) {
    var tus = myUnits().filter(function (u) { return u.k === 'inf' || u.k === 'cav' || u.k === 'scout'; }), sp = {};
    tus.forEach(function (u) { sp[u.sp] = sp[u.sp] || u.name; });
    var ts = Object.keys(sp).map(Number).sort(function (a, b) { return b - a; }).slice(0, 3);
    h += '<p class="trav">' + ts.map(function (q) { return '<span><small class="muted">' + esc(sp[q]) + '</small><b class="num">' + dur(travelMs(v.x, v.y, x, y, q * relicVal('horn', v), bLevel(v, 'tournament'))) + '</b></span>'; }).join('') + (S.champion.alive ? '<span><small class="muted">Champion</small><b class="num">' + dur(travelMs(v.x, v.y, x, y, championSpeed(), bLevel(v, 'tournament'))) + '</b></span>' : '') + '</p>';
  }
  if (t && (t.t === 'wild' && !t.owner || t.t === 'inactive' || t.t === 'ashen' || t.t === 'spire')) {
    var puu = plannerUnit(v, UI.opu);
    h += '<div class="box"><small class="muted">To raid with ' + esc(UNIT[puu].name) + '</small><br>' + planCell(v, x, y, puu) + (t.lastRaid ? '<br><small class="muted">Last raided ' + ago(t.lastRaid) + '</small>' : '') + '</div>';
  }
  var acts = function (list) { return '<div class="row">' + list.map(function (a) { return '<button class="small" data-act="prep" data-type="' + a[0] + '" data-x="' + x + '" data-y="' + y + '">' + a[1] + '</button>'; }).join('') + '</div>'; };
  var farmBtn = '<div class="row" style="margin-top:8px"><button class="small ghost" style="color:var(--ink)" data-act="addfarm" data-x="' + x + '" data-y="' + y + '">Add to patrol</button></div>';
  var adv = S.adventures.find(function (a) { return a.x === x && a.y === y; });
  if (adv && (adv.hall || adv.claim)) h += '<div class="box">' + (adv.claim ? 'Claim' : 'Champion\'s Hall contract') + ': <b>' + esc(adv.title) + '</b> ' + ctSkulls(adv.danger) + '. <button class="small" data-act="flieropen" data-id="' + adv.id + '">Read flier</button></div>';
  if (!t) {
    var cl = isClaimed(x, y), cw = cropWilds(x, y);
    h += '<p>Empty valley. A village here starts with 18 empty patches.<br><small class="muted">Free grain wildlands within 3 fields:</small> ' + oasCell(cw) + '</p>' +
      (cl ? '<p class="ok"><small>Claimed: send a settler wagon (Charter ' + fmt(charterCost()) + ' Honour, you have ' + fmt(honour()) + ').</small></p>' + acts([['settle', 'Settle here']]) + '<div class="row" style="margin-top:6px"><button class="small ghost" style="color:var(--ink)" data-act="dropclaim" data-x="' + x + '" data-y="' + y + '">Drop claim</button></div>'
        : adv && adv.claim ? '' : '<div class="row"><button class="small" data-act="claimland" data-x="' + x + '" data-y="' + y + '">Claim this land</button></div><p class="muted"><small>Your champion must clear the land before settlers will go. One founding at a time.</small></p>');
  } else if (t.t === 'wild') {
    h += '<div class="wildhead"><div class="oart">' + ART.wild(t.ot, sumUnits(t.an), !!t.owner) + '</div><div><b>' + WILD_TYPES[t.ot].name + '</b><br>' + ART.wildBadge(t.ot) + '<br><small class="muted">Clear the monsters, then build an outpost (' + outpostName(t) + ') from a village within 3 fields: its bonus goes to that village.</small>' + (t.owner ? '<br><b>' + outpostName(t) + '</b> of ' + esc((vById(t.owner) || {}).name) + ' <button class="small ghost" style="color:var(--ink)" data-act="release" data-x="' + x + '" data-y="' + y + '">Abandon</button>' : '') + '</div></div>';
    if (!t.owner && !sumUnits(t.an)) { var oc = outpostCost(v), ow = outpostBlock(v, x, y); h += '<div class="box"><b>Build a ' + outpostName(t) + '</b> for ' + esc(v.name) + ' (' + wildsOwned(v) + ' of ' + OUTPOST_MAX + ' outposts)<br>' + costHtml(oc.res, v) + ' + ' + fmt(oc.hon) + ' Honour <button class="small" data-act="outpost" data-vid="' + v.id + '" data-x="' + x + '" data-y="' + y + '"' + (ow ? ' disabled title="' + esc(ow) + '"' : '') + '>Build</button>' + (ow ? '<br><small class="muted">' + esc(ow) + '</small>' : '') + '</div>'; }
    if (!t.owner) h += '<h3>Monsters</h3>' + monsterPower(t.an) + acts([['raid', 'Raid'], ['attack', 'Attack'], ['scout', 'Scout']]) + '<div class="row" style="margin-top:8px"><button class="small goldb" data-act="simopen" data-x="' + x + '" data-y="' + y + '">Simulate the fight</button></div>' + farmBtn;
  } else if (t.t === 'village') {
    var tv = vById(t.vid);
    h += '<p>Your village, population ' + fmt(population(tv)) + '.</p><div class="row"><button class="small" data-act="switch" data-vid="' + tv.id + '">Open village</button>' + (tv !== v ? '<button class="small" data-act="prep" data-type="reinforce" data-x="' + x + '" data-y="' + y + '">Reinforce</button>' : '') + '</div>';
  } else {
    var desc = { inactive: 'Abandoned ' + (PEOPLES[t.people] ? PEOPLES[t.people].name + ' ' : '') + 'village, population ' + fmt(t.pop) + '. Its fields still produce, so its stores refill. Scout it to see defenders.', ashen: (t.citadel ? 'The Cinder Citadel, the Ashen King\'s fortress. ' : 'An Ashen Hold. ') + 'Well defended and rich. The Ashen Host stay quiet until the endgame.' + (kingAt(key(x, y)) ? ' The Ashen King holds it himself.' : ''), spire: 'A Dawnspire site held by the Ashen Host. Win an attack with a chief, then hold the banner to take it and build the Dawnspire.', plan: t.plan ? 'This fortress guards a construction plan. Win a normal attack with your champion alive to take it.' : 'The plan here has been taken.', art: '' }[t.t];
    h += '<p>' + esc(desc) + '</p>' + (t.banner ? '<p class="ok">Your banner flies here until ' + clockTxt(t.banner.until) + '.</p>' : '') + acts([['raid', 'Raid'], ['attack', 'Attack'], ['scout', 'Scout']]) + '<div class="row" style="margin-top:8px"><button class="small goldb" data-act="simopen" data-x="' + x + '" data-y="' + y + '">Simulate the fight</button></div>' + (t.t === 'inactive' || t.t === 'ashen' ? farmBtn : '');
  }
  return h + msgHtml() + '</div>';
}

// ---------- musterField point ----------
function viewRally(v) {
  var f = UI.send;
  var hasRally = bLevel(v, 'musterField') > 0;
  var units = myUnits();
  var types = [['raid', 'Raid'], ['attack', 'Normal attack'], ['scout', 'Scout'], ['reinforce', 'Reinforce'], ['settle', 'Settle']];
  var tshort = { raid: 'Raid', attack: 'Attack', scout: 'Scout', reinforce: 'Help', settle: 'Settle' };
  var form = '<div class="card ntrally"><div class="row" style="justify-content:space-between"><h2>Send troops</h2><button class="small ghost" style="color:var(--ink)" data-act="sallall" title="Fill in every troop at home (not settlers or chiefs)">All troops</button></div>' + (hasRally ? '' : '<p class="err">Build a Muster Field in the village first.</p>') +
    '<div class="row ntxy"><label>x <input type="number" id="sx" class="sf" value="' + esc(f.x) + '"></label><label>y <input type="number" id="sy" class="sf" value="' + esc(f.y) + '"></label><button class="small ghost" data-act="tab" data-tab="map">🗺 Pick</button></div>' +
    '<div class="ntmt">' + types.map(function (t) { return '<button class="' + (f.type === t[0] ? 'on' : '') + '" data-act="stype" data-t="' + t[0] + '" title="' + t[1] + '">' + tshort[t[0]] + '</button>'; }).join('') + '</div>' +
    '<div class="nttiles three">' + units.filter(function (u) { return researched(v, u.id) || v.units[u.id] >= 1 || u.k === 'settler'; }).map(function (u) {
      var have = Math.floor(v.units[u.id] || 0);
      return '<div class="ntt ntsend' + (have ? '' : ' none') + '">' + ntUnitPic(u.id) + '<button class="ntn" data-act="sall" data-u="' + u.id + '" title="Send all">' + fmt(have) + '</button><div class="ntinf"><b>' + esc(u.name) + '</b>' + (have ? '<input type="number" min="0" class="sf su" data-u="' + u.id + '" value="' + (f.u[u.id] || '') + '" aria-label="' + esc(u.name) + ' to send" placeholder="0">' : '') + '</div></div>';
    }).join('') + '</div>';
  if (championAt(v.id)) form += '<label class="row ntchk"><input type="checkbox" id="schampion" class="sf"' + (f.champion ? ' checked' : '') + ' style="min-height:0;width:22px;height:22px">' + (ART_PACK['champ-' + S.people] ? '<img src="' + ART_PACK['champ-' + S.people] + '" alt="">' : '') + ' Champion ❤ ' + Math.floor(S.champion.health) + '%</label>' + (S.champion.items.snare ? '<label class="row">Beast Snares to use (catch wildland monsters instead of fighting) <input type="number" min="0" max="' + S.champion.items.snare + '" id="scages" class="sf" value="' + (f.cages || '') + '"></label>' : '');
  form += '<p id="spreview" class="muted ntkeep">' + sendPreview(v) + '</p><div class="row"><button data-act="send"' + (hasRally ? '' : ' disabled') + '>Send</button><button class="small goldb" data-act="simrally">Simulate</button>' + msgHtml() + '</div></div>';
  var sup = '';
  var mine = Object.keys(v.support || {});
  if (mine.length) sup += '<h3>Reinforcements in this village</h3><table>' + mine.map(function (s) { var o = vById(+s); return '<tr><td>From ' + esc(o ? o.name : '?') + '</td><td>' + unitList(v.support[s]) + '</td><td class="n"><button class="small ghost" style="color:var(--ink)" data-act="recall" data-host="' + v.id + '" data-from="' + s + '">Send back</button></td></tr>'; }).join('') + '</table>';
  var away = S.villages.filter(function (o) { return o.support && o.support[v.id]; });
  if (away.length) sup += '<h3>This village\'s troops elsewhere</h3><table>' + away.map(function (o) { return '<tr><td>In ' + esc(o.name) + '</td><td>' + unitList(o.support[v.id]) + '</td><td class="n"><button class="small ghost" style="color:var(--ink)" data-act="recall" data-host="' + o.id + '" data-from="' + v.id + '">Recall</button></td></tr>'; }).join('') + '</table>';
  return '<div class="grid"><div>' + form + '</div><div>' + movesCard(v, false) + troopsCard(v) + (sup ? '<div class="card">' + sup + '</div>' : '') + '</div></div>';
}
function sendPreview(v) {
  var f = UI.send, x = parseInt(f.x, 10), y = parseInt(f.y, 10);
  if (isNaN(x) || isNaN(y)) return '';
  var u = {}; for (var k in f.u) if (f.u[k] > 0) u[k] = +f.u[k];
  var t = tileAt(x, y);
  var label = tileLabel(t, x, y);
  if (!sumUnits(u) && !f.champion) return esc(label) + ' — ' + dist(v.x, v.y, x, y).toFixed(1) + ' fields.';
  var ms = travelMs(v.x, v.y, x, y, slowest(u, f.champion));
  return esc(label) + ' — ' + dist(v.x, v.y, x, y).toFixed(1) + ' fields, arrives in ' + dur(ms) + ' (' + clock(Date.now() + ms) + '). Carry ' + fmt(carryOf(u)) + '.';
}

// ---------- farm lists ----------
function raidUnits() { return myUnits().filter(function (u) { return u.k === 'inf' || u.k === 'cav' || u.k === 'scout'; }); }
function plannerUnits() { return myUnits().filter(function (u) { return (u.k === 'inf' || u.k === 'cav') && u.a > 0 && u.cap > 0; }); }
function plannerUnit(v, pref) {
  var pu = plannerUnits();
  if (pref && pu.some(function (u) { return u.id === pref; })) return pref;
  var own = ownedUnits(v), r = pu.filter(function (u) { return researched(v, u.id); }).sort(function (a, b) { return (own[b.id] || 0) - (own[a.id] || 0); });
  return (r[0] || pu[0]).id;
}
function unitSelect(sel, attrs) { return '<select ' + attrs + '>' + plannerUnits().map(function (u) { return '<option value="' + u.id + '"' + (u.id === sel ? ' selected' : '') + '>' + esc(u.name) + '</option>'; }).join('') + '</select>'; }
function planCell(v, x, y, uid, flId, eId) {
  var p = raidPlan(v, x, y, uid), u = UNIT[uid];
  if (p.need == null) return '<small><b>Scout first</b> to see defenders</small><br><small class="muted">To carry everything: ' + fmt(p.carry) + ' ' + esc(u.name) + '</small>';
  if (p.win === Infinity) return '<small class="err">Too strong for ' + esc(u.name) + '</small>';
  var kd = knownDefenders(x, y);
  return '<b class="num">' + fmt(p.need) + '</b> <small>' + esc(u.name) + '</small>' + (eId ? ' <button class="small ghost" style="color:var(--ink)" data-act="feuse" data-fl="' + flId + '" data-e="' + eId + '" data-u="' + uid + '" data-n="' + p.need + '">Use</button>' : '') +
    '<br><small class="muted">' + (p.win ? 'beat defenders: ' + fmt(p.win) + ' · ' : 'no defenders · ') + (p.loot ? 'carry all ' + fmt(p.loot) + ': ' + fmt(p.carry) : 'stores empty right now') + (kd && !kd.sure ? ' · intel ' + ago(kd.t) : '') + '</small>';
}
function agoShort(t) { var s = (Date.now() - t) / 1000; if (s < 60) return 'now'; if (s < 3600) return Math.floor(s / 60) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago'; return Math.floor(s / 86400) + 'd ago'; }
function farmLabel(t) { if (!t) return 'Valley'; if (t.t === 'wild') return t.owner ? 'Your wildland' : 'Wildland'; if (t.t === 'village') { var vv = vById(t.vid); return vv ? vv.name : 'Village'; } return t.name || 'Target'; }
function secsText(s) { return s < 60 ? s + ' s' : s % 60 ? Math.floor(s / 60) + ' min ' + (s % 60) + ' s' : (s / 60) + ' min'; }
function viewFarm(v) {
  var lists = S.patrolLists.filter(function (f) { return f.vid === v.id; });
  var h = '<div class="card"><h2>Patrols — ' + esc(v.name) + '</h2><p class="muted">A list raids every target at once, either when you press Send all or by itself on a timer you set, down to 10 seconds. It keeps running while this page is closed. Every target gets its set troops each time, even while earlier raids are on the road; a target is skipped only when not enough troops are home. The <b>Needed</b> column works out how many troops win with at most 5% losses and carry home everything there.</p>' +
    '<div class="row"><input id="flname" placeholder="List name" aria-label="New list name" maxlength="30"><button data-act="newlist">Create list</button>' + (S.patrolLists.filter(function (f) { return f.vid === v.id; }).length > 1 ? '<button class="goldb" data-act="fsendlists">Send all lists</button>' : '') + '</div>' + msgHtml() + '</div>';
  var ru = raidUnits();
  lists.forEach(function (fl) {
    var pu = plannerUnit(v, fl.pu);
    var rows = fl.entries.map(function (en) {
      var t = tileAt(en.x, en.y), busy = farmEntryBusy(en), last = en.last, open = UI.feOpen === en.id || UI.feEdit === en.id;
      var goN = 0, backN = 0; S.moves.forEach(function (m) { if (m.fe === en.id) { if (m.type === 'return') backN++; else goN++; } });
      var road = goN || backN ? '<div><small class="muted">' + goN + ' going · ' + backN + ' returning</small></div>' : '';
      var ids = Object.keys(en.u || {}).filter(function (k) { return en.u[k] >= 1; });
      var troops = ids.length ? ids.map(function (k) { return '<span class="ftu" title="' + esc(UNIT[k].name) + '">' + uIcon(k) + fmt(en.u[k]) + '</span>'; }).join('') : '<span class="muted">none</span>';
      var lastH = last ? '<span class="dot ' + last.c + '"></span><b class="num">' + fmt(last.loot) + '</b>' + (last.full ? '<span class="ffull" title="Troops came home full">F</span>' : '') + '<br><small class="muted">' + agoShort(last.t) + (busy ? ' · out' : '') + '</small>' : '<small class="muted">never' + (busy ? '<br>out' : '') + '</small>';
      var row = '<tr class="frow' + (en.off ? ' foff' : '') + (open ? ' fopen' : '') + '"><td class="ftg"><span class="fname">' + esc(farmLabel(t)) + '</span> <span class="fxy">(' + en.x + ', ' + en.y + ')</span>' + (en.off ? ' <span class="fpz">paused</span>' : '') + '</td><td class="n num">' + dist(v.x, v.y, en.x, en.y).toFixed(1) + '</td><td class="ftr">' + troops + '</td><td class="fls">' + lastH + '</td><td class="n"><button class="fmenu" data-act="feopen" data-e="' + en.id + '" aria-label="More for this target" aria-expanded="' + open + '">' + (open ? '✕' : '☰') + '</button></td></tr>';
      if (!open) return row;
      var edit = UI.feEdit === en.id ? '<div class="row" style="gap:6px">' + ru.map(function (un) { return '<label class="row" style="gap:3px" title="' + esc(un.name) + '">' + uIcon(un.id) + '<input type="number" min="0" class="feed" data-u="' + un.id + '" value="' + (en.u[un.id] || '') + '" style="width:4.5em"></label>'; }).join('') + '</div><div class="row" style="margin-top:4px"><button class="small" data-act="fesave" data-fl="' + fl.id + '" data-e="' + en.id + '">Save</button><button class="small ghost" style="color:var(--ink)" data-act="feedit" data-e="0">Cancel</button></div>' : '';
      return row + '<tr class="fdet"><td colspan="5">' + (edit || '<div><small class="muted">Needed:</small> ' + planCell(v, en.x, en.y, pu, fl.id, en.id) + '</div>' +
        (en.n ? '<div><small>Total <b class="num">' + fmt(en.tot) + '</b> · ' + en.n + ' raid' + (en.n === 1 ? '' : 's') + (last ? ' · last ' + ago(last.t) : '') + '</small></div>' : '') +
        road + (en.off && en.lost ? '<div><small class="err">Paused: last raid wiped out ' + ago(en.lost) + '</small></div>' : '') +
        '<div class="row" style="margin-top:4px;gap:4px"><button class="small ghost" style="color:var(--ink)" data-act="feedit" data-e="' + en.id + '">Edit troops</button><button class="small ghost" data-act="simfarm" data-fl="' + fl.id + '" data-e="' + en.id + '">Sim</button><button class="small ghost" style="color:var(--ink)" data-act="fetoggle" data-fl="' + fl.id + '" data-e="' + en.id + '">' + (en.off ? 'Enable' : 'Pause') + '</button><button class="small ghost" style="color:var(--ink)" data-act="fedel" data-fl="' + fl.id + '" data-e="' + en.id + '">Remove</button></div>') + '</td></tr>';
    }).join('');
    var fa = UI.fadd[fl.id] || {}, secs = farmSecs(fl);
    h += '<div class="card"><div class="row" style="justify-content:space-between"><h2>' + esc(fl.name) + ' <small class="muted">(' + fl.entries.length + ')</small>' + (fl.tot ? ' <small class="pill gold" style="font-size:13px">' + ic(0) + ' ' + fmt(fl.tot) + ' looted</small>' : '') + '</h2><div class="row"><button data-act="fsend" data-fl="' + fl.id + '">Send all</button><button class="small ghost" style="color:var(--ink)" data-act="fledit" data-fl="' + fl.id + '">Edit list</button></div></div>' + (sumUnits(fl.def || {}) ? '<p class="muted" style="margin:0 0 6px"><small>Default troops for new targets: </small>' + unitList(fl.def) + '</p>' : '<p class="muted" style="margin:0 0 6px"><small>No default troops set. Use <b>Edit list</b> to choose what new targets get.</small></p>') + '' +
      '<div class="box"><label class="row" style="margin-bottom:6px"><input type="checkbox" data-act="fstop" data-fl="' + fl.id + '"' + (fl.stopOnLoss !== false ? ' checked' : '') + ' style="min-height:0;width:20px;height:20px"> Pause a target automatically when a raid on it is wiped out</label><div class="row"><label class="row"><input type="checkbox" data-act="fauto" data-fl="' + fl.id + '"' + (fl.auto ? ' checked' : '') + ' style="min-height:0;width:20px;height:20px"> Auto-send every</label><input type="number" min="10" step="5" data-chg="fsecs" data-fl="' + fl.id + '" value="' + secs + '" aria-label="Seconds between sends" style="width:6.5em"> seconds <small class="muted">(' + secsText(secs) + ')</small>' + (fl.auto && fl.next ? '<span class="pill gold">next send ' + tm(fl.next) + '</span>' : '') + '</div>' +
      '<div class="row" style="margin-top:6px">' + [[30, '30 s'], [60, '1 min'], [120, '2 min'], [300, '5 min'], [600, '10 min'], [900, '15 min'], [1800, '30 min']].map(function (o) { return '<button class="small ghost' + (secs === o[0] ? ' on' : '') + '" style="color:var(--ink)" data-act="fpreset" data-fl="' + fl.id + '" data-s="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="row" style="margin:6px 0">Work out <b>Needed</b> using ' + unitSelect(pu, 'data-chg="fpu" data-fl="' + fl.id + '" aria-label="Unit for the calculation"') + (fl.entries.length ? '<button class="small ghost" style="color:var(--ink)" data-act="feuseall" data-fl="' + fl.id + '" data-u="' + pu + '">Use Needed for every target</button>' : '') + '</div>' +
      (rows ? '<div class="scroll"><table class="ftab"><tr><th>Target</th><th class="n">Dist</th><th>Troops</th><th>Last raid</th><th></th></tr>' + rows + '</table></div>' : '<p class="muted">No targets yet. Use the wildland finder below, add coordinates, or add from the map.</p>') +
      '<h3>Add target</h3><div class="row"><label>x <input type="number" class="fa" data-fl="' + fl.id + '" data-f="x" value="' + esc(fa.x == null ? '' : fa.x) + '" style="width:5em"></label><label>y <input type="number" class="fa" data-fl="' + fl.id + '" data-f="y" value="' + esc(fa.y == null ? '' : fa.y) + '" style="width:5em"></label></div>' +
      '<div class="row" style="margin-top:6px">' + ru.map(function (u) { return '<label class="row" style="gap:4px" title="' + esc(u.name) + '">' + uIcon(u.id) + '<small>' + esc(u.name) + '</small><input type="number" min="0" class="fa" data-fl="' + fl.id + '" data-f="' + u.id + '" value="' + esc(fa[u.id] != null ? fa[u.id] : ((fl.def || {})[u.id] || '')) + '" style="width:5em"></label>'; }).join('') + '</div>' +
      '<div class="row" style="margin-top:8px"><button class="small" data-act="feadd" data-fl="' + fl.id + '">Add target</button><button class="small ghost" style="color:var(--ink)" data-act="fquick" data-fl="' + fl.id + '" data-what="inactive">Add 10 nearest abandoned villages</button></div><p class="muted" style="margin:4px 0 0"><small>Quick-add uses the troop numbers typed above for every target.</small></p></div>';
  });
  h += wildFinder(v, lists);
  return '<div style="max-width:1080px;margin:0 auto">' + h + '</div>';
}
function wildFinder(v, lists) {
  var r = UI.ofr || 10, pu = plannerUnit(v, UI.opu), inList = farmTargets(), rows = [];
  for (var k in S.tiles) {
    var t = S.tiles[k]; if (t.t !== 'wild' || t.owner) continue;
    var p = k.split(','), x = +p[0], y = +p[1], d = dist(v.x, v.y, x, y);
    if (d > r) continue;
    if (UI.ohide !== false && inList[k]) continue;
    if (UI.oempty && sumUnits(t.an)) continue;
    if (UI.onever && t.lastRaid) continue;
    rows.push({ x: x, y: y, d: d, t: t });
  }
  rows.sort(function (a, b) { return a.d - b.d; });
  var shown = rows.slice(0, 40);
  UI.oshown = shown.map(function (o) { return [o.x, o.y]; });
  var chk = function (act, on, label) { return '<label class="row"><input type="checkbox" data-act="' + act + '"' + (on ? ' checked' : '') + ' style="min-height:0;width:20px;height:20px"> ' + label + '</label>'; };
  var listSel = lists.length ? '<select id="olist" aria-label="Add to list">' + lists.map(function (f) { return '<option value="' + f.id + '"' + (UI.olist === f.id ? ' selected' : '') + '>' + esc(f.name) + '</option>'; }).join('') + '</select>' : '<small class="muted">(a list called Wildlands will be created)</small>';
  var h = '<div class="card"><h2>Wildland finder</h2><p class="muted">Wild wildlands near ' + esc(v.name) + '. Their stores fill up over time and the monsters come back, so the troops needed change. Empty wildlands can be raided with a handful of troops.</p>' +
    '<div class="row">Within <select data-chg="ofr" aria-label="Radius">' + [5, 8, 10, 15, 20, 30].map(function (n) { return '<option' + (n === r ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select> fields, using ' + unitSelect(pu, 'data-chg="opu" aria-label="Unit"') + '</div>' +
    '<div class="row" style="margin-top:6px">' + chk('ohide', UI.ohide !== false, 'Hide wildlands already in a list') + chk('onever', UI.onever, 'Only never raided') + chk('oempty', UI.oempty, 'Only without monsters') + '</div>' +
    '<div class="row" style="margin:8px 0">Add to ' + listSel + '<button class="small" data-act="oaddall" data-u="' + pu + '"' + (shown.length ? '' : ' disabled') + '>Add all ' + shown.length + ' shown</button><small class="muted" style="margin-left:6px">New targets get the list\'s default troops (Edit list).</small></div>';
  if (!shown.length) return h + '<p class="muted">No wildlands match.</p></div>';
  h += '<div class="scroll"><table><tr><th>Wildland</th><th class="n">Dist.</th><th>Bonus</th><th>Monsters</th><th>Last raided</th><th>Needed</th><th></th></tr>' + shown.map(function (o) {
    var an = sumUnits(o.t.an), plan = raidPlan(v, o.x, o.y, pu);
    return '<tr><td><button class="small ghost" style="color:var(--ink)" data-act="goto" data-x="' + o.x + '" data-y="' + o.y + '">(' + o.x + ', ' + o.y + ')</button></td><td class="n num">' + o.d.toFixed(1) + '</td><td><small>' + WILD_TYPES[o.t.ot].name + '</small></td><td>' + (an ? '<small>' + unitList(o.t.an) + '</small><br><small class="muted">defence ' + fmt(defenseValue(o.t.an)) + '</small>' : '<span class="ok">Empty</span>') + '</td><td>' + (o.t.lastRaid ? '<small>' + ago(o.t.lastRaid) + '</small>' : '<b>Never</b>') + '</td><td>' + planCell(v, o.x, o.y, pu) + '</td><td class="n"><button class="small" data-act="oadd" data-x="' + o.x + '" data-y="' + o.y + '" data-u="' + pu + '">Add</button></td></tr>';
  }).join('') + '</table></div>' + (rows.length > 40 ? '<p class="muted">Showing the nearest 40 of ' + rows.length + '.</p>' : '') + '</div>';
  return h;
}

// ---------- Notice Board (Contracts) ----------
function ctSkulls(n) { var s = '<span class="skulls" aria-label="Danger ' + n + ' of 3">'; for (var i = 1; i <= 3; i++) s += '<i' + (i <= n ? ' class="on"' : '') + '></i>'; return s + '</span>'; }
var CT_DANGER = ['', 'Low', 'Medium', 'High'];
function ctPic(c) {
  var scene = { hunt: 'sc-forest', wanted: 'sc-night', escort: 'sc-road', delve: 'sc-cave', rescue: 'sc-forest', shrine: 'sc-shrine' }[c.type] || 'sc-forest';
  if (!c.mon && !c.claim && IMG_READY['ct-' + c.type]) return '<span class="fpic ' + scene + ' ctimg"><img class="fart" src="img/ct-' + c.type + '.webp" alt=""></span>';
  var art = c.mon ? uIcon(c.mon, 'fart') : c.type === 'escort' ? uIcon(myUnits()[9].id, 'fart') : c.type === 'rescue' ? uIcon(myUnits()[0].id, 'fart') : '<span class="fglyph">' + (c.type === 'delve' ? '?' : '+') + '</span>';
  return '<span class="fpic ' + scene + '">' + art + '</span>';
}
function ctReward(c) { return esc(ctRewardText(c)) + (c.claim ? '' : ' · ' + ctXp(c) + ' XP'); }
var CT_RAR_CLS = { common: '', rare: ' rare', epic: ' epic', legendary: ' legend', dawn: ' dawn' };
function ctRarTag(c) { return c.claim ? '<small class="rtag claim">Claim</small>' : '<small class="rtag' + CT_RAR_CLS[c.rar || 'common'] + '">' + CT_RAR_NAME[c.rar || 'common'] + '</small>'; }
function viewBoard() {
  var h = S.champion, hv = vById(h.vid), here = h.alive && h.status === 'home' && hv;
  var emp = ctEmpire().sort(function (a, b) { return a.posted - b.posted; }), hall = ctHall(), claims = ctClaims(), slots = ctSlots(), hs = ctHallSlots(), hvv = hallV();
  var all = claims.concat(emp, hall), open = UI.flier && all.find(function (c) { return c.id === UI.flier; });
  var who = !h.alive ? 'Your champion is dead.' : here ? 'Your champion is in ' + esc(hv.name) + ' and ready.' : 'Your champion is away.';
  var o = ctOdds(), odds = CT_RAR.map(function (r, i) { return o[i] > 0 ? CT_RAR_NAME[r] + ' ' + (Math.round(o[i] * 10) / 10) + '%' : ''; }).filter(Boolean).join(' · ');
  var head = '<div class="card nboard"><h2>Notice Board <small class="muted">whole realm</small></h2>' +
    '<p class="muted bsub"><small>' + emp.length + ' of ' + slots + ' fliers · tier ' + ctTier() + ' · ' + (emp.length >= slots ? 'board full' : 'next flier in ' + tm(Math.max(S.now, S.ctNext || S.now))) + '</small><br><small>Odds now: ' + odds + '</small><br><small>' + who + '</small></p>' + msgHtml();
  if (open) {
    var c = open, home = c.hall ? vById(c.vid) : hv, ready = c.hall ? championAt(c.vid) : here;
    var why = !h.alive ? 'Champion is dead' : !ready ? (c.hall ? 'Champion must be home in ' + esc((vById(c.vid) || {}).name || '') : 'Champion must be home in a village') : h.health < 10 ? 'Champion too weak' : '';
    var ms = home ? (c.hall || c.claim ? travelMs(home.x, home.y, c.x, c.y, championSpeed()) : travelMs(0, 0, c.d, 0, championSpeed())) : 0;
    return head + '<div class="fopen">' + ctRarTag(c) + '<small class="ftype">' + (c.claim ? 'Clear the land' : CT_TYPES[c.type].name) + ' · tier ' + c.tier + '</small><h3>' + esc(c.title) + '</h3>' + ctPic(c) +
      '<p class="fstory">' + esc(c.story) + '</p><table class="ftab">' +
      '<tr><td>Danger</td><td class="n">' + ctSkulls(c.danger) + ' ' + CT_DANGER[c.danger] + '</td></tr>' +
      '<tr><td>Where</td><td class="n">' + (c.hall || c.claim ? '(' + c.x + ', ' + c.y + ')' : c.d + ' fields from the champion') + '</td></tr>' +
      '<tr><td>Travel</td><td class="n num">' + (ms ? dur(ms) + ' each way' : '—') + '</td></tr>' +
      '<tr><td>Reward</td><td class="n">' + ctReward(c) + '</td></tr>' +
      (c.claim ? '' : '<tr><td>Expires</td><td class="n num">in ' + tm(c.expires) + '</td></tr>') + '</table>' +
      (c.type === 'hunt' || c.type === 'wanted' ? '<p class="muted"><small>If nobody takes it, the monsters march on ' + esc((vById(c.vid) || {}).name || 'your village') + '.</small></p>' : '') +
      '<div class="row fbtns"><button class="small ghost" style="color:var(--ink)" data-act="flierclose">Back</button>' + (c.claim ? '<button class="small ghost" style="color:var(--ink)" data-act="dropclaim" data-x="' + c.x + '" data-y="' + c.y + '">Drop claim</button>' : '') + '<button class="small redb" data-act="adv" data-id="' + c.id + '"' + (why ? ' disabled title="' + why + '"' : '') + '>Accept</button></div>' + (why ? '<p class="muted" style="text-align:center;margin:4px 0 0"><small>' + why + '</small></p>' : '') + '</div></div>';
  }
  var cell = function (c) { return '<button class="flier' + CT_RAR_CLS[c.rar || 'common'] + '" data-act="flier" data-id="' + c.id + '">' + ctRarTag(c) + '<small class="ftype">' + (c.claim ? 'Clear the land' : CT_TYPES[c.type].name) + '</small>' + ctPic(c) + '<b>' + esc(c.title) + '</b>' + ctSkulls(c.danger) + '</button>'; };
  var cells = claims.map(cell).concat(emp.map(cell));
  for (var i = emp.length; i < slots; i++) cells.push('<div class="flier empty"><small>empty peg</small></div>');
  var out = head + '<div class="fliers">' + cells.join('') + '</div><p class="muted" style="margin:6px 0 0"><small>Tap a flier to read it. Fliers stay 24 hours and lie a set distance from wherever the champion is. Rarity improves every 20 champion levels; the capital\'s Great Hall 10/15/20 adds pegs.</small></p></div>';
  if (hvv) {
    var hc = hall.map(cell); for (var j = hall.length; j < hs; j++) hc.push('<div class="flier empty"><small>empty peg</small></div>');
    out += '<div class="card nboard"><h2>Champion\'s Hall <small class="muted">' + esc(hvv.name) + ' · level ' + hallLvl() + '</small></h2><p class="muted bsub"><small>Two contracts of its own, real places around ' + esc(hvv.name) + '. The champion must start from there.</small></p><div class="fliers">' + hc.join('') + '</div></div>';
  }
  return out;
}

// ---------- champion ----------
// the champion page shows Efraim's 10-second loop (muted, looping); it resumes where it was after a re-render. Reduced motion keeps the still picture.
function championMedia() {
  var vid = ART_PACK['champvid-' + S.people], pic = ART_PACK['champ-' + S.people], still = false;
  try { still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { }
  if (!vid || still) return championSvg();
  return '<video class="champion-pic champvid" src="' + vid + '"' + (pic ? ' poster="' + pic + '"' : '') + ' autoplay muted loop playsinline preload="auto" aria-label="Your champion" onloadedmetadata="try{this.currentTime=(UI.champT||0)%(this.duration||10)}catch(e){}" ontimeupdate="UI.champT=this.currentTime"></video>';
}
function championSvg() { var pic = ART_PACK['champ-' + S.people]; return pic ? '<img class="champion-pic" src="' + pic + '" alt="Your champion">' : ART.champion(S.people).replace('%CLS%', 'champion-pic'); }
function itemIcon(it) {
  return '<span class="itm t' + it.tier + '">' + ART.item(it, 'iart') + '</span>';
}
// Honour and morale live only on the champion page (Efraim, Dec 13)
function moraleBar() {
  var m = moraleNow(), w = function (x) { return (x / MORALE_MAX * 100) + '%'; };
  return '<div class="mbar"><i style="width:' + w(Math.min(m, MORALE_MAX)) + '" class="' + (m > MORALE_RELIC ? 'hi' : m > MORALE_SOFT ? 'mid' : '') + '"></i><span style="left:' + w(MORALE_SOFT) + '"></span><span class="rl" style="left:' + w(MORALE_RELIC) + '"></span></div>';
}
function honourCard() {
  var hon = honour(), next = S.villages.length + 1, cc = charterCost(), m = moraleNow(), relics = placedRelics().length;
  var under = m > MORALE_RELIC ? (m - MORALE_RELIC) / (moraleFade() / 24) : 0;
  var cl = Object.keys(S.claims || {}), cla = ctClaims();
  var h = '<div class="card honour"><h2>Honour <small class="muted">' + fmt(hon) + '</small></h2>' +
    '<p style="margin:2px 0">Charter for village ' + next + ': <b class="num">' + fmt(cc) + '</b> Honour' + (hon >= cc ? ' <span class="ok">ready</span>' : '') + '</p><div class="hpbar xpbar"><i style="width:' + Math.min(100, hon / Math.max(1, cc) * 100) + '%"></i></div>' +
    '<p class="muted" style="margin:6px 0"><small>Earn Honour from quests, daily oaths, contracts, and every monster or Ashen soldier killed (its grain upkeep; very big battles count less). Spend it on a Charter for each new village, and on outposts.</small></p>' +
    '<p style="margin:4px 0"><small>Founding: ' + (cla.length ? 'your champion must still clear (' + cla[0].x + ', ' + cla[0].y + ') — see the Notice Board.' : cl.length ? 'land claimed at (' + cl[0].replace(',', ', ') + '). Send a settler wagon there.' : 'pick an empty valley on the map and tap "Claim this land".') + '</small></p>' +
    '<h2 style="margin-top:12px">Morale <small class="muted">' + Math.floor(m) + ' / ' + MORALE_MAX + '</small></h2>' + moraleBar() +
    '<p class="muted" style="margin:6px 0 0"><small>Below 100 it recovers ' + MORALE_REGEN + ' an hour. Only feasts push it above 100; above 100 it fades ' + (Math.round(moraleFade() * 10) / 10) + ' a day. Lost fights against hordes or the Ashen cost ' + MORALE_HIT + ' (at most ' + MORALE_HIT_DAY + ' a day). Relics work only above ' + MORALE_RELIC + '.</small></p>' +
    '<p style="margin:4px 0">' + (relics ? (moraleOk() ? '<span class="ok">Your relics are awake</span>' + (under ? ' for about ' + dur(under * HOUR) + ' more' : '') : '<span class="bad">Your relics are asleep</span>: hold a feast') : '<small class="muted">No relics in your Relic Vaults yet.</small>') + '</p>' +
    '<div class="row" style="margin-top:6px"><button class="small" data-act="board">Notice Board (' + (ctEmpire().length + ctHall().length) + ')</button> <button class="small ghost" style="color:var(--ink)" data-act="feastlist">Feasts</button></div></div>';
  return h;
}
function viewChampion() {
  var h = S.champion, hv = vById(h.vid) || S.villages[0];
  var nextXp = xpFor(h.level + 1), prevXp = xpFor(h.level);
  var status = championDoing();
  var pend = UI.pend || (UI.pend = { str: 0, off: 0, def: 0, res: 0 }), pendSum = pend.str + pend.off + pend.def + pend.res, left = h.free - pendSum;
  var attr = function (k, label, note) { var p = pend[k] || 0, val = h.pts[k] + p; return '<tr><td><b>' + label + '</b><br><small class="muted">' + note + '</small></td><td class="n"><button class="small ghost" style="color:var(--ink);min-width:34px" data-act="ptm" data-k="' + k + '"' + (p > 0 ? '' : ' disabled') + ' aria-label="Take a point back from ' + label + '">−</button></td><td class="n num" style="min-width:64px"><div class="attrbar"><i style="width:' + Math.min(100, val) + '%"></i><b>' + val + (p ? ' <small class="ok">+' + p + '</small>' : '') + '</b></div></td><td class="n"><button class="small" style="min-width:34px" data-act="ptp" data-k="' + k + '"' + (left > 0 && val < 100 ? '' : ' disabled') + ' aria-label="Add a point to ' + label + '">+</button></td></tr>'; };
  var resNote = h.resType === 'all' ? '+' + fmt(h.pts.res * 3 * SPEED) + ' of each per hour' : '+' + fmt(h.pts.res * 10 * SPEED) + ' ' + RES_NAME[h.resType] + ' per hour';
  var stat = function (l, v) { return '<div class="stat"><small>' + l + '</small><b class="num">' + v + '</b></div>'; };
  var chip = function (ico, t, v) { return '<span class="ntchip" title="' + t + '">' + ico + ' ' + v + '</span>'; };
  var top = '<div class="card ntchamp">' + championMedia() + '<div class="ntov"><h2>Champion <small>Lv ' + h.level + '</small></h2><small class="ntst">' + status + '</small>' +
    '<div class="hpbar" title="Health"><i style="width:' + h.health + '%"></i></div><small>❤ ' + Math.floor(h.health) + '% · ✦ ' + fmt(h.xp) + ' / ' + fmt(nextXp) + '</small><div class="hpbar xpbar" title="Experience"><i style="width:' + Math.max(0, Math.min(100, (h.xp - prevXp) / (nextXp - prevXp) * 100)) + '%"></i></div>' +
    '<div class="ntchips">' + chip('⚔', 'Fighting strength', fmt(championStrength())) + chip('🐎', 'Speed (fields an hour)', championSpeed() * TROOP_SPEED) + chip('✚', 'Regeneration a day', Math.round(championRegen() * SPEED) + '%') + chip('✦', 'Experience bonus', '+' + heq('kJournal') + '%') + chip('◈', 'Reward bonus', '+' + Math.round((championRewardMul() - 1) * 100) + '%') + '</div></div>' + ntHelpBox('<p>Your champion gains experience from battles, contracts and quests. Each level gives full health and 4 points.</p>');
  if (!h.alive && !h.reviveEnd) { var rvv = vById(UI.rvid) || cur(), rc = reviveCost(rvv); top += '<div class="box"><b>Revive your champion</b> in <select data-chg="rvid">' + S.villages.map(function (x) { return '<option value="' + x.id + '"' + (x.id === rvv.id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select> ' + costHtml(rc, rvv) + ' <span class="num">' + dur(reviveTime()) + '</span> <button class="small" data-act="revive">Revive</button>' + (canAfford(rvv, rc) ? '' : barterBtn(rvv, rc, 'reviveBarter', '', 'Exchange and revive')) + '<br><small class="muted">He comes back in the village you pick. He still gains experience while dead, but levelling up does not revive him.</small>' + '</div>'; }
  top += msgHtml() + '</div>';
  var attrs = '<div class="card"><h2>Attributes <small class="muted">' + (h.level >= CHAMPION_MAX_LEVEL ? 'all at maximum' : h.free + ' free points') + '</small></h2><p class="muted" style="margin:0 0 6px"><small>Each level gives 4 points and full health. At level ' + CHAMPION_MAX_LEVEL + ' every attribute becomes 100; after that the champion keeps levelling for health, bigger rewards and a skill point every ' + SKILL_EVERY + ' levels.</small></p><table>' +
    attr('str', 'Might', fmt(championStrength()) + ' fighting strength (' + people().mightPerPoint + ' a point, items included)') +
    attr('off', 'Command', '+' + (h.pts.off * 0.2).toFixed(1) + '% attack, defence, speed and carry for troops with him') +
    attr('def', 'Influence', 'Troops train ' + (h.pts.def * 0.2).toFixed(1) + '% faster in the village where he stays') +
    attr('res', 'Stewardship', resNote + ' in his home village') + '</table>' +
    '<p class="muted" style="margin:8px 0 0"><small><b>' + esc(people().name) + ':</b> ' + esc(people().champText) + '</small></p>' +
    (h.level < CHAMPION_MAX_LEVEL ? '<div class="row" style="margin-top:8px;justify-content:flex-end"><small class="muted" style="margin-right:auto">Points available: <b>' + left + '</b>' + (pendSum ? ' · not saved yet' : '') + '</small><button class="small ghost" style="color:var(--ink)" data-act="ptreset"' + (pendSum ? '' : ' disabled') + '>Undo</button><button class="small" data-act="ptsave"' + (pendSum ? '' : ' disabled') + '>Save changes</button></div>' : '') +
    '<div class="row" style="margin-top:8px"><label>Produce <select data-chg="restype"><option value="all"' + (h.resType === 'all' ? ' selected' : '') + '>all resources</option>' + [0, 1, 2, 3].map(function (r) { return '<option value="' + r + '"' + (h.resType === r ? ' selected' : '') + '>' + RES_NAME[r] + ' only</option>'; }).join('') + '</select></label></div></div>';
  var stash = stashCard(cur());
  var eq = '<div class="card"><h2>Equipment</h2><div class="eqgrid">' + SLOTS.map(function (sl) {
    var it = h.eq[sl[0]];
    return '<div class="eqslot' + (it ? ' full' : '') + '"><small class="muted">' + sl[1] + '</small>' + (it ? itemIcon(it) + '<b>' + esc(itemName(it)) + '</b><small>' + esc(itemDesc(it)) + '</small><button class="small ghost" style="color:var(--ink)" data-act="uneq" data-s="' + sl[0] + '">' + (sl[0] === 'horse' ? 'Dismount' : 'Take off') + '</button>' : '<span class="muted" style="font-size:13px">' + (sl[0] === 'horse' ? 'on foot' : 'empty') + '</span>') + '</div>';
  }).join('') + '</div><p class="muted"><small>Items come from contracts. Equipment can only be changed while the champion is at home.</small></p></div>';
  var bag = '<div class="card"><h2>Inventory</h2>' + (h.bag.length ? '<table>' + h.bag.map(function (it) {
    return '<tr><td>' + itemIcon(it) + '</td><td><b>' + esc(itemName(it)) + '</b><br><small class="muted">' + esc(itemDesc(it)) + ' · ' + ({ weapon: 'Weapon', armour: 'Armour', cloak: 'Cloak', keep: 'Keepsake', horse: 'Mount' }[ITEMS[it.k].slot] || '') + '</small></td><td class="n" style="white-space:nowrap"><button class="small" data-act="eq" data-id="' + it.id + '">' + (it.k === 'horse' ? 'Mount' : 'Equip') + '</button> <button class="small ghost" style="color:var(--ink)" data-act="sell" data-id="' + it.id + '" title="Sell for gold">Sell ' + coin() + itemGold(it) + '</button></td></tr>';
  }).join('') + '</table>' : '<p class="muted">No items yet. Contracts bring weapons, armour, cloaks, keepsakes and mounts.</p>') +
    '<h3>Consumables</h3><table>' + Object.keys(CONSUMABLES).map(function (k) {
      var c = CONSUMABLES[k], n = h.items[k] || 0, usable = k !== 'snare' && (k !== 'kit' || (!h.alive && h.reviveEnd));
      return '<tr><td><b>' + c.name + '</b> <span class="num">×' + n + '</span><br><small class="muted">' + c.d + '</small></td><td class="n" style="white-space:nowrap">' + (usable && n ? (k === 'dressing' ? '<input type="number" min="1" id="cn-' + k + '" value="' + Math.max(1, Math.min(n, Math.ceil(100 - h.health))) + '" style="width:5em"> ' : '') + '<button class="small" data-act="cons" data-k="' + k + '">Use</button>' : '') + '</td></tr>';
    }).join('') + '</table></div>';
  var adv = honourCard();
  var ct = UI.ctab || 'gear', tabs = '<div class="ntabs">' + [['gear', 'Gear'], ['points', 'Points'], ['bag', 'Bag'], ['honour', 'Honour']].map(function (t) { return '<button class="' + (ct === t[0] ? 'on' : '') + '" data-act="ctab" data-t="' + t[0] + '">' + t[1] + (t[0] === 'points' && h.free ? ' <span class="nb">' + h.free + '</span>' : '') + '</button>'; }).join('') + '</div>';
  var page = ct === 'points' ? attrs + skillSummary() : ct === 'bag' ? stash + bag : ct === 'honour' ? adv + loreCard() : eq;
  return '<div class="ntpage">' + top + tabs + page + '</div>';
}
// Lore Book (Efraim, Dec 14): every unit's page; locked pages show only the name until a hard contract brings them back
function loreCard() {
  var all = loreAll(), have = all.length - loreMissing().length;
  var grp = [['Your people', function (u) { return u.people === S.people; }], ['Other peoples', function (u) { return u.people !== S.people && PEOPLES[u.people]; }], ['The Ashen Host', function (u) { return u.people === 'ashen'; }], ['Monsters of the wildlands', function (u) { return u.people === 'nature'; }]];
  var h = '<div class="card lorebook"><h2>Lore Book <small class="muted">' + have + ' of ' + all.length + ' hidden pages found · kept in every game</small></h2><p class="muted"><small>Tap a page to read it. Danger-3 Epic, Legendary and Dawnspire contracts always bring back a page you lack.</small></p>';
  grp.forEach(function (g) {
    var ids = Object.keys(UNIT).filter(function (k) { return g[1](UNIT[k]); }); if (!ids.length) return;
    h += '<h3>' + g[0] + '</h3><div class="lgrid">' + ids.map(function (k) {
      return loreOpen(k) ? '<button class="lpage" data-act="info" data-k="u" data-id="' + k + '">' + (ART_PACK['unit-' + k] ? '<img src="' + ART_PACK['unit-' + k] + '" alt="" loading="lazy">' : uIcon(k)) + '<small>' + esc(UNIT[k].name) + '</small></button>'
        : '<div class="lpage locked" title="Page not found yet"><span class="lq">?</span><small>' + esc(UNIT[k].name) + '</small></div>';
    }).join('') + '</div>';
  });
  return h + '</div>';
}
function skillTree() {
  var free = skillPointsFree();
  var h = '<div class="card skills"><h2>Skill tree <small class="muted">kept in every game</small></h2><p class="muted">Levels 1 to ' + SKILL_START + ' are for attributes. From level ' + SKILL_START + ' your champion earns a skill point every ' + SKILL_EVERY + ' levels, and skill points and ranks carry over to every new game (' + skillPointsEarned() + ' earned, <b>' + free + ' free</b>). Each skill has ' + SKILL_MAX + ' ranks; the last skill of a branch needs ' + SKILL_CAP_NEED + ' points in that branch. Skills add to your people\'s own champion bonus and never replace it.</p><div class="sbranches">';
  SKILL_BRANCHES.forEach(function (b) {
    h += '<div class="sbranch"><h3>' + esc(b.name) + ' <small class="muted">' + esc(b.d) + ' · ' + branchSpent(b) + ' pts</small></h3>';
    b.skills.forEach(function (x) {
      var r = sk(x.id), why = canLearn(x.id);
      h += '<div class="skill' + (r ? ' has' : '') + (x.cap ? ' cap' : '') + '"><div><b>' + esc(x.name) + '</b> <span class="pips">' + [1, 2, 3].map(function (i) { return '<i class="' + (i <= r ? 'on' : '') + '"></i>'; }).join('') + '</span><br><small>' + esc(r ? x.d(r) : x.d(1)) + (r && r < SKILL_MAX ? ' (next: ' + esc(x.d(r + 1)) + ')' : '') + '</small></div>' +
        (r >= SKILL_MAX ? '<small class="ok">Max</small>' : '<button class="small" data-act="learn" data-id="' + x.id + '"' + (why ? ' disabled title="' + esc(why) + '"' : '') + '>Learn</button>') + '</div>';
    });
    h += '</div>';
  });
  return h + '</div></div>';
}

// ---------- quests ----------
function rewText(rew) {
  var parts = [];
  if (rew.res && rew.res[0]) parts.push('<span class="cost">' + rew.res.map(function (x, r) { return '<span>' + ic(r) + fmt(x) + '</span>'; }).join('') + '</span>');
  if (rew.items) for (var k in rew.items) if (rew.items[k]) parts.push(rew.items[k] + ' ' + CONSUMABLES[k].name + (rew.items[k] > 1 && !/s$/.test(CONSUMABLES[k].name) ? 's' : ''));
  if (rew.xp) parts.push(rew.xp + ' champion experience');
  if (rew.item) parts.push('a random champion item');
  return parts.join(' · ') || '<span class="muted">Glory</span>';
}
function stashCard(v) {
  var st = S.champion.stash || [0, 0, 0, 0], tot = st[0] + st[1] + st[2] + st[3], cap = capacity(v);
  var room = [0, 1, 2, 3].map(function (r) { return Math.max(0, Math.floor(cap[r] - v.res[r])); });
  return '<div class="card stash"><div class="row" style="justify-content:space-between"><h2>Champion\'s resources</h2><small class="muted">From quests, oaths, sold items and monsters your champion defeats</small></div>' +
    '<div class="stashrow">' + st.map(function (x, r) { return '<label><span>' + ic(r) + ' <b class="num">' + fmt(x) + '</b></span><input type="number" min="0" id="sw-' + r + '" placeholder="0" aria-label="' + RES_NAME[r] + ' to move"><small class="muted">room ' + fmt(room[r]) + '</small></label>'; }).join('') + '</div>' +
    '<div class="row" style="margin-top:8px"><button class="small" data-act="swfill"' + (tot ? '' : ' disabled') + '>Fill ' + esc(v.name) + ' as much as fits</button><button class="small ghost" style="color:var(--ink)" data-act="swmove"' + (tot ? '' : ' disabled') + '>Move the amounts typed</button><small class="muted">Switch village at the top to send them elsewhere.</small></div></div>';
}
function questHint() {
  var st = S.champion.stash || [0, 0, 0, 0], tot = st[0] + st[1] + st[2] + st[3];
  var sh = tot >= 100 ? '<div class="card qhint" style="border-left-color:var(--gold)"><span><b>' + fmt(tot) + '</b> resources waiting with your champion</span><button class="small" data-act="swfill">Move into ' + esc(cur().name) + '</button></div>' : '';
  return sh + questHint2();
}
function questHint2() {
  var n = questsReady();
  if (n) return '<div class="card qhint"><b>' + n + ' quest reward' + (n > 1 ? 's' : '') + ' waiting</b><button class="small" data-act="tab" data-tab="quests">Collect</button></div>';
  var best = null;
  QUESTS.forEach(function (q) { var st = questState(q, cur()); if (st.done) return; var f = Math.min(1, st.val / st.target); if (!best || f > best.f) best = { f: f, st: st }; });
  return best ? '<div class="card qhint"><span><small class="muted">Next quest</small><br>' + esc(best.st.title) + '</span><div class="hpbar xpbar" style="flex:1;min-width:80px"><i style="width:' + Math.round(best.f * 100) + '%"></i></div></div>' : '';
}
var QCAT_ICON = { Economy: 'fields', Buildings: 'village', Military: 'musterField', Champion: 'champion', Expansion: 'renown' };
function viewQuests(v) {
  ensureDaily();
  var pts = dailyPoints(), reset = S.created + (S.daily.day + 1) * DAY;
  var tasks = DAILY.map(function (d) {
    var pr = Math.min(d.n, dailyProgress(d)), ok = pr >= d.n;
    return '<tr><td>' + (ok ? '<span class="ok">✓</span> ' : '') + esc(d.t) + '</td><td class="n num">' + fmt(pr) + ' / ' + fmt(d.n) + '</td><td class="n"><span class="pill' + (ok ? ' gold' : '') + '" style="' + (ok ? '' : 'background:#0001') + '">' + d.p + ' pts</span></td></tr>';
  }).join('');
  var chests = CHESTS.map(function (c) {
    var open = S.daily.chests.indexOf(c) >= 0, can = pts >= c && !open, rew = chestReward(c);
    return '<div class="chest' + (open ? ' open' : can ? ' can' : '') + '"><svg viewBox="0 0 64 64" aria-hidden="true" shape-rendering="crispEdges"><path d="M22 40l-6 18 9-4 5 7 4-15zM42 40l6 18-9-4-5 7-4-15z" fill="' + (open ? '#a89a7a' : '#7a1e1e') + '"/><circle cx="32" cy="28" r="20" fill="' + (open ? '#bdb093' : '#a8322a') + '"/><circle cx="32" cy="28" r="14" fill="none" stroke="' + (open ? '#d8ceb4' : '#e0b030') + '" stroke-width="3"/><path d="M24 30l6 6 11-13" fill="none" stroke="' + (open ? '#d8ceb4' : '#e0b030') + '" stroke-width="4"/></svg><b>' + c + ' pts</b><small>' + rewText(rew) + '</small>' +
      (open ? '<small class="muted">Sealed</small>' : '<button class="small" data-act="chest" data-c="' + c + '"' + (can ? '' : ' disabled') + '>Seal</button>') + '</div>';
  }).join('');
  var daily = '<div class="card"><div class="row" style="justify-content:space-between"><h2>Oaths of the day</h2><span class="muted">New oaths in ' + tm(reset) + '</span></div>' +
    '<div class="dbar"><div class="hpbar xpbar" style="height:14px"><i style="width:' + pts + '%"></i></div><b class="num">' + pts + ' / 100 points</b></div>' +
    '<div class="scroll"><table>' + tasks + '</table></div><div class="chests">' + chests + '</div></div>';
  var guide = v === S.villages[0] && !guideDone(), cats = (guide ? ['Guide'] : []).concat(['Economy', 'Buildings', 'Military', 'Champion', 'Expansion']), cat = cats.indexOf(UI.qcat) >= 0 ? UI.qcat : cats[0];
  var list = QUESTS.filter(function (q) { return q.cat === cat; }).map(function (q) { return { q: q, s: questState(q, v) }; });
  var open = list.filter(function (x) { return !x.s.done; }), done = list.filter(function (x) { return x.s.done; });
  open.sort(function (a, b) { if (a.s.ready !== b.s.ready) return a.s.ready ? -1 : 1; return Math.min(1, b.s.val / b.s.target) - Math.min(1, a.s.val / a.s.target); });
  var cards = open.map(function (x) {
    var q = x.q, st = x.s;
    return qRow('q:' + q.id, st.title, (q.scope === 'v' ? esc(v.name) : 'Empire') + ' · step ' + (st.i + 1) + ' of ' + q.steps.length, st.val, st.target, st.rew, st.ready ? '<button class="small" data-act="claimq" data-id="' + q.id + '">Claim</button>' : '');
  }).join('');
  var book = '<div class="card"><div class="row" style="justify-content:space-between"><h2>Quest book</h2><div class="row">' + cats.map(function (c) { return '<button class="small' + (cat === c ? '' : ' ghost') + '"' + (cat === c ? '' : ' style="color:var(--ink)"') + ' data-act="qcat" data-c="' + c + '">' + c + (function () { var n = c === 'Guide' ? guideReady() : QUESTS.filter(function (q) { return q.cat === c && questState(q, v).ready && !questState(q, v).done; }).length; return n ? ' <b class="qdot">' + n + '</b>' : ''; })() + '</button>'; }).join('') + '</div></div>' +
    (function () { var others = S.villages.filter(function (o) { return o !== v && questsReadyIn(o); }); return others.length ? '<div class="box">Rewards also waiting in: ' + others.map(function (o) { return '<button class="small ghost" data-act="switch" data-vid="' + o.id + '">' + esc(o.name) + ' (' + questsReadyIn(o) + ')</button>'; }).join(' ') + '</div>' : ''; })() +
    '<p class="muted">Quests marked with a village name count separately in <b>every village</b>: switch village at the top to see each one. <b>Empire</b> quests count once. Every reward also gives champion experience. Each quest has several steps. Resource rewards go into your <b>champion\'s resources</b>, so nothing is lost to full storage; move them into any village from here or the Champion tab. Items and consumables go to the champion\'s inventory.</p>' + stashCard(v) + '' + msgHtml() +
    (cat === 'Guide' ? roadCard(v) : '<div class="qlist">' + (cards || '<p class="muted">All done here.</p>') + '</div>') +
    (done.length ? '<details style="margin-top:10px"><summary>Completed (' + done.length + ')</summary><p>' + done.map(function (x) { return esc(x.q.t(x.q.steps[x.q.steps.length - 1])); }).join(' · ') + '</p></details>' : '') + '</div>';
  return '<div style="max-width:1080px;margin:0 auto">' + daily + book + '</div>';
}
// compact quest row: name + progress; tapping opens a drop-down with the details and the reward
function qRow(key, title, sub, val, target, rew, claim) {
  var f = Math.min(1, val / target), ready = val >= target, open = UI.qopen && UI.qopen[key];
  return '<details class="qrow' + (ready ? ' ready' : '') + '" data-qk="' + esc(key) + '"' + (open ? ' open' : '') + '><summary><span class="qname">' + (ready ? '<span class="ok">✓</span> ' : '') + esc(title) + '</span>' +
    '<span class="qbar"><span class="hpbar xpbar"><i style="width:' + Math.round(f * 100) + '%"></i></span><small class="num">' + fmt(Math.min(val, target)) + ' / ' + fmt(target) + '</small></span>' + (claim || '') + '</summary>' +
    '<div class="qdrop">' + (sub ? '<small class="muted">' + sub + '</small><br>' : '') + '<small class="muted">Reward</small> ' + rewText(rew) + '</div></details>';
}
// #58 Road to a second village: one guide per realm, the next 5 steps at once, gone once finished
function roadCard(v) {
  if (guideDone()) return '';
  var steps = guideSteps();
  return '<div class="road"><div class="row" style="justify-content:space-between"><h3>Road to a second village</h3><span class="pill gold">' + S.guide.c.length + ' / ' + ROAD_A.length + ' done</span></div>' +
    '<p class="muted">Counts in your capital. Tap a step for its reward.</p><div class="qlist">' +
    steps.map(function (st) { return qRow('r:' + st.i, st.title, (st.sub ? st.sub + (st.dup ? ' ' : '') : '') + (st.dup ? 'The resources for this step come from the matching quest in the quest book.' : ''), st.val, st.target, st.rew, st.ready ? '<button class="small" data-act="claimroad" data-i="' + st.i + '">Claim</button>' : ''); }).join('') + '</div></div>';
}

// ---------- relics ----------
function relicGem(a) { var c = ['#7d8a96', '#7d8a96', '#2c6aa0', '#b9801a'][a.parts || 1]; return '<svg class="gem" viewBox="0 0 64 64" style="color:' + c + '"><use href="#m-gem"/></svg>'; }
function viewChronicle() {
  var list = S.chronicle || [];
  var day = function (t) { return Math.floor((t - S.created) / DAY) + 1; };
  return '<div style="max-width:820px;margin:0 auto"><div class="card chron"><h2>The Chronicle of ' + esc(S.player) + '</h2><p class="muted">The great moments of your kingdom, newest first. Days are counted from the founding of your first village.</p>' +
    (list.length ? '<ol class="chronlist">' + list.map(function (e) { return '<li><span class="cday">Day ' + day(e.t) + '</span><span>' + esc(e.text) + '</span></li>'; }).join('') + '</ol>' : '<p>Nothing has been written yet.</p>') + '</div></div>';
}
function viewRelics(v) {
  var mine = (S.relics || []).filter(function (a) { return RELIC_TYPES[a.type]; });
  var vaults = S.villages.filter(function (x) { return vaultTier(x) >= 1; });
  var h = '<div class="card"><h2>Your relics <small class="muted">morale ' + Math.floor(moraleNow()) + (moraleOk() ? ', awake' : ', asleep below ' + MORALE_RELIC) + '</small></h2>' +
    '<p class="muted"><small>Relic parts come from Legendary contracts (champion level 40 and up). 1 part makes the Small relic, 2 the Great one, 3 the Unique one. A relic works from a Relic Vault (level ' + RELIC_VAULT[1] + ' / ' + RELIC_VAULT[2] + ' / ' + RELIC_VAULT[3] + ' for Small / Great / Unique) while morale is above ' + MORALE_RELIC + '.</small></p>' +
    (mine.length ? '<div class="relicsTab">' + mine.map(function (a) {
      var hv = vById(a.vid), pw = relicPower(a), free = vaults.filter(function (x) { return !heldRelic(x); });
      var place = !a.vid ? (free.length ? free.map(function (x) { return '<button class="small" data-act="relicin" data-id="' + a.id + '" data-vid="' + x.id + '">Put in ' + esc(x.name) + '</button>'; }).join(' ') : '<small class="muted">Build a Relic Vault to level ' + RELIC_VAULT[1] + ' (or empty one) to use it.</small>') : '<button class="small ghost" style="color:var(--ink)" data-act="relicout" data-id="' + a.id + '">Take out</button>';
      return '<div class="artc mine">' + relicGem(a) + '<div><b>' + esc(relicName(a)) + '</b> <small class="muted">' + (a.parts || 1) + ' of 3 parts</small><br><small>' + esc(relicEffectText(a, pw || a.parts)) + '</small><br><small class="muted">' + (hv ? 'In ' + esc(hv.name) + ' · ' + (pw ? '<span class="ok">awake</span>' + (pw < (a.parts || 1) ? ' as ' + RELIC_PART[pw] + ' (raise the vault to ' + RELIC_VAULT[a.parts] + ')' : '') : '<span class="bad">asleep</span>') : 'Not in a vault') + '</small><br>' + place + '</div></div>';
    }).join('') + '</div>' : '<p class="muted">None yet.</p>') + '</div>';
  return '<div style="max-width:1080px;margin:0 auto">' + h + ntRelicTiles() + '</div>';
}
function relicGuide() {
  var lab = ['', 'Small (1 part, its village)', 'Great (2 parts, whole empire)', 'Unique (3 parts, whole empire)'];
  return '<div class="card"><h2>The eight relics</h2>' + Object.keys(RELIC_TYPES).map(function (k) {
    var t = RELIC_TYPES[k], cell = function (n) { var str = RELIC_STR[n]; return '<div><small><b>' + lab[n] + ':</b> ' + esc(t.d(t.up ? 1 + t.base * str : 1 - t.base * str, n)) + '</small></div>'; };
    return '<div class="rrow" style="padding:6px 0;border-top:1px solid rgba(0,0,0,.12)"><b>' + esc(t.name) + '</b> <small class="muted">· Unique: ' + esc(t.uniq) + '</small>' + loreLine(k) + cell(1) + cell(2) + cell(3) + '</div>';
  }).join('') + '<p class="muted"><small>You never find the same part twice. Each Relic Vault runs one relic.</small></p></div>';
}

// ---------- reports ----------
function reportSide(role, side, cls) {
  var units = side.units || {}, lost = side.lost || {};
  var ids = Object.keys(units).filter(function (k) { return units[k] >= 1; });
  var rk = /^(Attacker|You)$/.test(role) ? 'r-att' : 'r-def';
  var head = '<div class="rhead ' + cls + ' ' + rk + '"><span class="role">' + role + '</span><b>' + esc(side.name || '') + '</b></div>';
  if (!ids.length && !side.champion) return '<div class="rside">' + head + '<p class="muted" style="margin:8px 10px">No troops.</p></div>';
  var cols = ids.map(function (k) { return '<th title="' + esc(UNIT[k].name) + '">' + (loreOpen(k) ? '<span class="tap" data-act="info" data-k="u" data-id="' + k + '">' + uIcon(k, 'ui rt') + '</span>' : uIcon(k, 'ui rt')) + '</th>'; }).join('') + (side.champion ? '<th title="Champion">' + '<svg class="ui rt" viewBox="0 0 64 64"><use href="#n-champion"/></svg></th>' : '');
  var row = function (label, f, c) { return '<tr class="' + (c || '') + '"><td>' + label + '</td>' + ids.map(function (k) { var n = f(k); return '<td class="num' + (n ? '' : ' z') + '">' + fmt(n) + '</td>'; }).join('') + (side.champion ? '<td class="num">' + (label === 'Troops' ? 1 : '') + '</td>' : '') + '</tr>'; };
  return '<div class="rside">' + head + '<div class="scroll"><table class="rtab"><tr><th></th>' + cols + '</tr>' +
    row('Troops', function (k) { return units[k]; }) + row('Casualties', function (k) { return lost[k] || 0; }, 'cas') + row('Survivors', function (k) { return Math.max(0, units[k] - (lost[k] || 0)); }, 'sur') + '</table></div></div>';
}
var REP_ICON = { attack: 'e-sword', raid: 'e-sword', farm: 'e-sword', defense: 'e-shield', scout: 'u-scout', adventure: 'e-star', info: 'e-scroll', trade: 'e-coin' };
function repIcon(r) { return '<svg class="repico k-' + r.kind + '" viewBox="0 0 24 24"><use href="#' + (REP_ICON[r.kind] || 'e-scroll') + '"/></svg>'; }
function resultLabel(r) {
  if (['attack', 'raid', 'farm'].indexOf(r.kind) >= 0) return r.color === 'g' ? 'Victory' : r.color === 'y' ? 'Victory with losses' : 'Defeat';
  if (r.kind === 'defense') return r.color === 'g' ? 'Defended, no losses' : r.color === 'y' ? 'Defended with losses' : 'Village was raided';
  if (r.kind === 'scout') return r.color === 'r' ? 'Scouts caught' : 'Scouting successful';
  if (r.kind === 'adventure') return r.color === 'r' ? 'Champion lost' : 'Contract done';
  if (r.kind === 'trade') return 'Delivered';
  return 'Notice';
}
function reportDetail(r) {
  var h = '<div class="rbody"><div class="rres c-' + r.color + '">' + repIcon(r) + '<b>' + resultLabel(r) + '</b><small class="muted">' + clock(r.t) + '</small></div>';
  if (r.att) h += reportSide(r.kind === 'defense' ? 'Attacker' : 'Attacker', { name: r.att.name, units: r.att.units, lost: r.att.lost, champion: r.att.champion }, r.kind === 'defense' ? 'enemy' : 'mine');
  (r.def || []).forEach(function (d, i) { h += reportSide(i ? 'Reinforcement' : 'Defender', d, r.kind === 'defense' ? 'mine' : 'enemy'); });
  if (r.loot) {
    var tot = r.loot.reduce(function (a, b) { return a + b; }, 0);
    h += '<div class="rloot"><span class="role">' + (r.kind === 'adventure' ? 'Found' : r.kind === 'defense' ? 'Stolen' : 'Bounty') + '</span>' + r.loot.map(function (x, i) { return '<span>' + ic(i) + '<b class="num">' + fmt(x) + '</b></span>'; }).join('') +
      (r.cap ? '<span class="cbar" title="Carry capacity used"><i style="width:' + Math.min(100, tot / r.cap * 100) + '%"></i></span><small class="num">' + fmt(tot) + ' / ' + fmt(r.cap) + '</small>' : '') + '</div>';
  }
  if (r.xp) h += '<div class="rloot"><span class="role">Experience</span><b class="num">+' + fmt(r.xp) + '</b></div>';
  if ((r.notes || []).length) h += '<ul class="rnotes">' + r.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') + '</ul>';
  return h + '</div>';
}
function viewReports() {
  var f = UI.rep;
  var list = S.reports.filter(function (r) { return repInFilter(r, f); });
  var btn = function (k, l) { return '<button class="ttab' + (f === k ? ' on' : '') + '" data-act="rf" data-f="' + k + '">' + l + '</button>'; };
  var h = '<div class="card repcard"><h2>Reports</h2><div class="ttabs">' + btn('all', 'All') + btn('battle', 'Attacks') + btn('def', 'Defences') + btn('farm', 'Patrols') + btn('trade', 'Trades') + btn('other', 'Other') + '</div><div class="row repacts"><button class="small" data-act="readall">Mark all as read</button><button class="small" data-act="clearrep" style="margin-left:auto">Delete these reports</button></div><div class="rlhead"><span>Subject:</span><span>Received</span></div>';
  if (!list.length) h += '<p class="muted">No reports.</p>';
  list.slice(0, 150).forEach(function (r) {
    var open = UI.openRep === r.id, tot = r.loot ? r.loot.reduce(function (a, b) { return a + b; }, 0) : 0;
    h += '<div class="rrow' + (open ? ' open' : '') + '"><button class="rline' + (r.read ? '' : ' unread') + '" data-act="openrep" data-id="' + r.id + '"><span class="rstripe c-' + r.color + '"></span>' + repIcon(r) + '<span class="rt-title">' + esc(r.title) + '</span>' + (tot ? '<span class="rt-loot num">' + ic(0) + fmt(tot) + '</span>' : '') + '<small class="muted num">' + clock(r.t) + '</small></button>';
    if (open) h += reportDetail(r);
    h += '</div>';
  });
  return '<div style="max-width:980px;margin:0 auto">' + h + '</div></div>';
}
function unitTable(side) { return reportSide('', side, 'enemy'); }

// ---------- monster strength and combat simulator ----------
function monsterPower(an) {
  var ids = Object.keys(an || {}).filter(function (k) { return an[k] >= 1; });
  if (!ids.length) return '<p class="ok">No monsters: safe to raid.</p>';
  var A = 0, DI = 0, DC = 0;
  var rows = ids.map(function (k) { var u = UNIT[k], n = Math.floor(an[k]); A += u.a * n; DI += u.di * n; DC += u.dc * n; return '<tr><td>' + uIcon(k) + ' ' + esc(u.name) + '</td><td class="n num">' + fmt(n) + '</td><td class="n num">' + u.a + '</td><td class="n num">' + u.di + '</td><td class="n num">' + u.dc + '</td></tr>'; }).join('');
  return '<div class="scroll"><table class="ptab"><tr><th>Monster</th><th class="n">Count</th><th class="n" title="Attack">' + sym('sword') + '</th><th class="n" title="Defence against infantry">' + sym('shield') + ' inf</th><th class="n" title="Defence against cavalry">' + sym('shield') + ' cav</th></tr>' + rows +
    '<tr class="tot"><td>Total strength</td><td class="n num">' + fmt(sumUnits(an)) + '</td><td class="n num">' + fmt(A) + '</td><td class="n num">' + fmt(DI) + '</td><td class="n num">' + fmt(DC) + '</td></tr></table></div><p class="muted" style="margin:4px 0 0"><small>Attack with infantry against the infantry defence, cavalry against the cavalry defence. Use the simulator to see your losses.</small></p>';
}
function simUnits() { return myUnits().filter(function (u) { return u.k !== 'settler'; }); }
function openSim(x, y, units, mode, champion) {
  var v = cur(), u = {};
  if (units && sumUnits(units)) u = copy(units);
  UI.sim = { x: x, y: y, mode: mode || 'raid', u: u, champion: !!champion, note: '' };
  UI.modal = { kind: 'sim' }; renderModal();
}
function simResultHtml() {
  var v = cur(), st = UI.sim, units = {};
  for (var k in st.u) if (+st.u[k] > 0) units[k] = Math.floor(+st.u[k]);
  if (!sumUnits(units) && !st.champion) return '<p class="muted">Enter some troops.</p>';
  var r = simulate(v, st.x, st.y, units, { mode: st.mode, champion: st.champion, wall: st.wall != null && st.wall !== '' ? +st.wall : null });
  var lostN = sumUnits(r.attLost), sentN = sumUnits(r.att), pct = sentN ? Math.round(lostN / sentN * 100) : 0;
  var verdict = r.tie ? '<div class="simv mid">Equal strength: each side loses half of each troop type, rounded down, and you do not win</div>' : !r.win ? '<div class="simv bad">You lose' + (r.raid ? ': about ' + pct + '% of your troops die' : ': every unit dies') + '</div>' : lostN ? '<div class="simv mid">You win, losing ' + fmt(lostN) + ' of ' + fmt(sentN) + ' (' + pct + '%)</div>' : '<div class="simv good">You win without losses</div>';
  var h = verdict + (r.known ? '' : '<p class="err">Defenders unknown: scout this target first, the result assumes it is empty.</p>');
  if (st.champion) h += '<p>' + (r.championDies ? '<b class="err">Your champion would die</b> (needs ' + r.championDmg + ' health, has ' + Math.floor(S.champion.health) + ').' : 'Your champion loses about <b>' + r.championDmg + '</b> health (has ' + Math.floor(S.champion.health) + ').') + '</p>';
  h += '<div class="simsides">' + reportSide('You', { name: v.name, units: r.att, lost: r.attLost, champion: st.champion }, 'mine') + reportSide('Defender', { name: tileLabel(tileAt(st.x, st.y), st.x, st.y), units: r.def, lost: r.defLost }, 'enemy') + '</div>';
  h += '<p class="muted"><small>Attack strength ' + fmt(r.A) + ' against defence ' + fmt(r.D) + (r.wall ? ' (wall level ' + r.wall + ')' : '') + '. Survivors can carry ' + fmt(r.carry) + '. ' + (r.raid ? 'A raid never wipes out the loser completely; a normal attack is all or nothing for the side that loses.' : 'In a normal attack the losing side loses everything.') + '</small></p>';
  return h;
}
// fills the simulator with the smallest army that wins with at most 5% losses, keeping the player's own mix of troop types
function simSuggest() {
  var v = cur(), st = UI.sim, base = {}, k;
  for (k in st.u) if (+st.u[k] > 0 && UNIT[k] && UNIT[k].a > 0) base[k] = +st.u[k];
  var picked = !!sumUnits(base);
  if (!picked) base[plannerUnit(v, UI.opu)] = 1;
  var kd = knownDefenders(st.x, st.y);
  if (!kd) { st.note = 'Scout this target first: its defenders are unknown.'; return; }
  var wall = st.wall != null && st.wall !== '' ? +st.wall : null;
  var army = function (f) { var u = {}; for (var id in base) u[id] = Math.max(1, Math.ceil(base[id] * f)); return u; };
  var ok = function (f) { var r = simulate(v, st.x, st.y, army(f), { mode: st.mode, champion: st.champion, wall: wall }); return r.win && r.attLossPct <= 0.05; };
  var tot = sumUnits(base), lo = 0, hi = 1 / tot;
  while (!ok(hi)) { lo = hi; hi *= 2; if (hi * tot > 2e6) { st.note = 'No army of these troops can win this fight.'; return; } }
  for (var i = 0; i < 40; i++) { var mid = (lo + hi) / 2; if (ok(mid)) hi = mid; else lo = mid; }
  st.u = army(hi);
  st.note = picked ? 'Suggested: the fewest of your chosen troops that win with at most 5% losses.' : 'Suggested: the fewest ' + esc(UNIT[Object.keys(base)[0]].name) + ' that win with at most 5% losses. Type your own troop types and tap Suggest again to use them.';
}
function modalSim() {
  var v = cur(), st = UI.sim, t = tileAt(st.x, st.y);
  var h = '<h2>Combat simulator</h2><p class="muted">Target: <b>' + esc(tileLabel(t, st.x, st.y)) + '</b> · ' + dist(v.x, v.y, st.x, st.y).toFixed(1) + ' fields from ' + esc(v.name) + '. Nothing is sent; this only predicts the fight.</p>';
  h += '<div class="row" style="margin-bottom:8px"><button class="small' + (st.mode === 'raid' ? '' : ' ghost') + '" data-act="simmode" data-m="raid">Raid</button><button class="small' + (st.mode === 'attack' ? '' : ' ghost') + '" data-act="simmode" data-m="attack">Normal attack</button>' +
    (t && t.t !== 'wild' ? '<label class="row" style="gap:4px;margin-left:auto">Wall level <input type="number" min="0" max="20" class="simf" data-f="wall" value="' + (st.wall != null ? st.wall : (t.wall || 0)) + '" style="width:4.5em"></label>' : '') + '</div>';
  if (t && t.t === 'wild' && !t.owner) h += '<details><summary>Monster strength</summary>' + monsterPower(t.an) + '</details>';
  h += '<div class="simgrid">' + simUnits().map(function (u) { return '<label class="siminp" title="' + esc(u.name) + '">' + uIcon(u.id, 'ui rt') + '<span>' + esc(u.name) + '<small class="muted"> (' + fmt(Math.floor(v.units[u.id] || 0)) + ' home)</small></span><input type="number" min="0" class="simf" data-u="' + u.id + '" value="' + (st.u[u.id] || '') + '"></label>'; }).join('') + '</div>';
  h += '<div class="row" style="margin-top:8px;gap:6px"><button class="small" data-act="simsuggest">Suggest units</button><button class="small ghost" style="color:var(--ink)" data-act="simclear">Clear</button></div><p class="muted" style="margin:4px 0 0"><small>' + (st.note || 'Type the troop types you want, then Suggest finds how many win with at most 5% losses.') + '</small></p>';
  h += '<label class="row" style="margin:8px 0;flex-wrap:nowrap"><input type="checkbox" class="simf" data-f="champion"' + (st.champion ? ' checked' : '') + ' style="min-height:0;width:20px;height:20px;flex:0 0 20px"><span style="flex:1 1 0;min-width:0">Include the champion (strength ' + fmt(championStrength()) + ', ' + Math.floor(S.champion.health) + '% health)</span></label>';
  h += '<div id="simout">' + simResultHtml() + '</div><div class="row" style="margin-top:8px"><button data-act="simsend">Use these troops in the muster field</button></div>';
  return h;
}

// ---------- empire ----------
function empireBonusCard() {
  var v = cur(), sel = UI.ebk || 'rec', st = ebState();
  var rows = Object.keys(EBONUS).map(function (k) {
    var b = EBONUS[k], l = ebLevel(k), d = st[k] || 0, lo = l ? EB_COST[l - 1] : 0, hi = EB_COST[Math.min(4, l)], pct = l >= 5 ? 100 : (d - lo) / (hi - lo) * 100;
    return '<div class="nthost ntebt"><h3 class="ntrh">' + ntI() + '</h3><b>' + b.name + '</b><span class="pips">' + [1, 2, 3, 4, 5].map(function (n) { return '<i class="' + (n <= l ? 'on' : '') + '"></i>'; }).join('') + '</span><div class="cbar" style="width:100%"><i style="width:' + pct + '%"></i></div><small class="num">' + fmt(d) + ' / ' + fmt(l >= 5 ? EB_COST[4] : hi) + '</small>' + ntHelpBox('<h3>' + b.name + '</h3><p>' + (l ? 'Now: ' + b.d(l) : 'Not unlocked yet.') + '</p>' + (l < 5 ? '<p>Next level: ' + b.d(l + 1) + '</p>' : '')) + '</div>';
  }).join('');
  var fa = UI.ebres || [0, 0, 0, 0];
  return '<div class="card"><h2>Empire bonuses</h2><p class="muted">Your own version of the alliance bonuses. Donate resources from any village to unlock up to 5 levels of each. Levels need ' + EB_COST.map(function (c) { return fmt(c); }).join(' / ') + ' resources in total.</p><div class="ntebs">' + rows + '</div>' +
    '<h3>Donate from ' + esc(v.name) + '</h3><div class="row"><label>To <select data-chg="ebk">' + Object.keys(EBONUS).map(function (k) { return '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + EBONUS[k].name + '</option>'; }).join('') + '</select></label></div>' +
    '<div class="row" style="margin-top:6px">' + [0, 1, 2, 3].map(function (r) { return '<label class="row" style="gap:4px">' + ic(r) + '<input type="number" min="0" class="ebin" data-r="' + r + '" value="' + (fa[r] || '') + '" placeholder="' + fmt(v.res[r]) + '" style="width:7em"></label>'; }).join('') + '</div>' +
    '<div class="row" style="margin-top:8px"><button data-act="ebdon">Donate</button><button class="small ghost" style="color:var(--ink)" data-act="ebmax">Fill in everything</button></div></div>';
}
function protCard() {
  if (!isProtected()) return '';
  return '<div class="card" id="protcard"><h2>Protection</h2>' + ntHelpBox('<p>Until it ends you can raid wildlands and take contracts, but not attack villages or the Ashen Host.</p>') + '<div class="ntchips"><span class="ntchip">🛡 ' + tm(S.protectionEnd) + '</span>' + (S.protExtended ? '' : '<button class="small" data-act="extprot">+3 days</button>') + '</div>' + msgHtml() + '</div>';
}
// ---------- village overview ----------
function ovTabs(key, list, cur) { return '<div class="ttabs">' + list.map(function (t) { return '<button class="ttab' + (cur === t[0] ? ' on' : '') + '" data-act="ovtab" data-k="' + key + '" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>'; }
function ovSub(key, list, cur) { return '<div class="ovsub">' + list.map(function (t) { return '<button class="small' + (cur === t[0] ? '' : ' ghost') + '"' + (cur === t[0] ? '' : ' style="color:var(--ink)"') + ' data-act="ovtab" data-k="' + key + '" data-v="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>'; }
function ovName(v) { return '<button class="ovname' + (v.id === UI.vid ? ' on' : '') + '" data-act="ovgo" data-vid="' + v.id + '">' + esc(v.name) + '</button>'; }
function hms(ms) { if (ms <= 0) return '0:00:00'; var s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return h + ':' + (m < 10 ? '0' : '') + m + ':' + (x < 10 ? '0' : '') + x; }
function laneLeft(v, lane) {
  var end = 0; v.train.forEach(function (q) { if (q.lane === lane) end = Math.max(end, q.start + q.each * q.n); });
  return end > S.now ? end - S.now : 0;
}
function armyPower(v, units) {
  var a = 0, di = 0, dc = 0;
  for (var k in units) { var u = UNIT[k], n = units[k] || 0; if (!u || !n) continue; var m = smithMul(v.smith, k); a += u.a * n * m; di += u.di * n * m; dc += u.dc * n * m; }
  return [Math.round(a), Math.round(di), Math.round(dc)];
}
function viewOverview() {
  var tab = UI.ov || 'overview', h = '<div class="card ovcard"><h2>Village overview</h2>' + ovTabs('ov', [['overview', 'Overview'], ['resources', 'Resources'], ['renown', 'Feasts'], ['troops', 'Troops']], tab);
  var vs = S.villages, dash = '<span class="muted">-</span>', dot = '<span class="muted">•</span>';
  if (tab === 'overview') {
    h += '<div class="scroll"><table class="ovt ovmain"><tr><th>Village</th><th class="c"><span class="lg">Attacks</span><span class="sm">Att.</span></th><th class="c"><span class="lg">Building</span><span class="sm">Bld.</span></th><th class="c"><span class="lg">Troops</span><span class="sm">Trp.</span></th><th class="c"><span class="lg">Merchants</span><span class="sm">Mer.</span></th></tr>' + vs.map(function (v) {
      var inAtt = 0, back = 0, out = 0;
      S.moves.forEach(function (m) {
        if (m.owner === 'n' && m.target === v.id) inAtt++;
        else if (m.owner === 'p' && m.type === 'return' && m.from === v.id) back++;
        else if (m.owner === 'p' && m.from === v.id && (m.type === 'raid' || m.type === 'attack')) out++;
      });
      var att = (inAtt ? '<span class="ovi mv-inatt"><span class="mvic">' + MV_ICON.swords + '</span>' + inAtt + '</span>' : '') + (back ? '<span class="ovi mv-reinf" title="' + back + ' returning"><span class="mvic">' + MV_ICON.shield + '</span></span>' : '') + (out ? '<span class="ovi mv-outatt" title="' + out + ' outgoing"><span class="mvic">' + MV_ICON.swords + '</span></span>' : '');
      var bq = v.queue.length, tr = {}; v.train.forEach(function (q) { if (q.done < q.n) tr[q.uid] = 1; });
      var mt = merchantsTotal(v), mf = mt - merchantsBusy(v);
      return '<tr><td>' + ovName(v) + '</td><td class="c">' + (att || dash) + '</td><td class="c">' + (bq ? '<span class="ovcnt"><svg class="ic"><use href="#e-hammer"/></svg>' + (bq > 1 ? '×' + bq : '') + '</span>' : dash) + '</td><td class="c">' + (Object.keys(tr).length ? '<span class="ovcnt">' + Object.keys(tr).slice(0, 3).map(function (k) { return uIcon(k); }).join('') + (Object.keys(tr).length > 3 ? '+' : '') + '</span>' : dash) + '</td><td class="c num"><b class="' + (mf === mt && mt ? 'ok' : '') + '">' + mf + '/' + mt + '</b></td></tr>';
    }).join('') + '</table></div>';
  } else if (tab === 'resources') {
    var sub = UI.ovr || 'res';
    h += ovSub('ovr', [['res', 'Resources'], ['wh', 'Storehouse'], ['prod', 'Production'], ['cap', 'Capacity']], sub);
    var head = '<th>' + ic(0) + '</th><th>' + ic(1) + '</th><th>' + ic(2) + '</th>';
    h += '<div class="scroll"><table class="ovt"><tr><th>Village</th>' + (sub === 'cap' ? '<th class="n">Storehouse</th><th class="n">Granary</th>' : sub === 'wh' ? head + '<th>' + sym('clock') + '</th><th>' + ic(3) + '</th><th>' + sym('clock') + '</th>' : head + '<th>' + ic(3) + '</th>') + '</tr>' + vs.map(function (v) {
      var cap = capacity(v), p = production(v), row = '<td>' + ovName(v) + '</td>';
      if (sub === 'res') row += [0, 1, 2, 3].map(function (r) { return '<td class="n num' + (v.res[r] >= cap[r] * 0.95 ? ' err' : '') + '">' + fmt(v.res[r]) + '</td>'; }).join('');
      else if (sub === 'prod') row += [0, 1, 2, 3].map(function (r) { var x = r < 3 ? p.gross[r] : p.net[3]; return '<td class="n num' + (x < 0 ? ' err' : '') + '">' + fmt(x) + '</td>'; }).join('');
      else if (sub === 'cap') row += '<td class="n num">' + fmt(cap[0]) + '</td><td class="n num">' + fmt(cap[3]) + '</td>';
      else {
        var pct = function (r) { var x = Math.round(v.res[r] / cap[r] * 100); return '<td class="n num' + (x >= 95 ? ' err' : '') + '">' + x + '%</td>'; };
        var full = Infinity; for (var r = 0; r < 3; r++) if (p.gross[r] > 0) full = Math.min(full, (cap[r] - v.res[r]) / p.gross[r] * HOUR);
        var crop = p.net[3] >= 0 ? (p.net[3] > 0 ? (cap[3] - v.res[3]) / p.net[3] * HOUR : Infinity) : v.res[3] / -p.net[3] * HOUR;
        row += pct(0) + pct(1) + pct(2) + '<td class="n num">' + (full === Infinity ? '-' : hms(full)) + '</td>' + pct(3) + '<td class="n num' + (p.net[3] < 0 ? ' err' : '') + '">' + (crop === Infinity ? '-' : (p.net[3] < 0 ? '− ' : '') + hms(crop)) + '</td>';
      }
      return '<tr>' + row + '</tr>';
    }).join('') + '</table></div>';
  } else if (tab === 'renown') {
    h += '<div class="box" style="margin-bottom:10px"><b>Feasts and morale</b><br><small>Realm morale ' + Math.floor(moraleNow()) + ' / ' + MORALE_MAX + '. Each village with a Moot Hall can hold one feast at a time; feasts are the only way above 100, and relics need more than ' + MORALE_RELIC + '. Honour ' + fmt(honour()) + ' (Charter for village ' + (S.villages.length + 1) + ': ' + fmt(charterCost()) + ').</small></div>';
    h += '<div class="scroll"><table class="ovt"><tr><th>Village</th><th class="c">Moot Hall</th><th class="c">Feast</th><th class="c">Troops</th><th class="c">Slots</th></tr>' + vs.map(function (v) {
      var ex = ''; ['hm9', 'hm10', 'sb9', 'sb10', 'ew9', 'ew10'].forEach(function (k) { if (v.units[k]) for (var i = 0; i < Math.min(5, v.units[k]); i++) ex += uIcon(k); });
      var th = bLevel(v, 'mootHall'), cel = v.feast ? '<b class="ok">' + hms(v.feast.end - S.now) + '</b>' : th ? Object.keys(FEAST_KINDS).map(function (k) { var c = FEAST_KINDS[k]; return th >= c.th ? '<button class="small' + (canAfford(v, c.cost) ? '' : ' ghost') + '"' + (canAfford(v, c.cost) ? '' : ' style="color:var(--ink)" disabled') + ' data-act="feastrate" data-k="' + k + '" data-vid="' + v.id + '" title="' + c.cost.map(fmt).join(' / ') + '">' + (k === 'small' ? 'Small' : 'Great') + ' +' + fmt(feastMorale(v, k)) + '</button>' : ''; }).join(' ') : dash;
      return '<tr><td>' + ovName(v) + '</td><td class="c num">' + (th || dash) + '</td><td class="c">' + cel + '</td><td class="c">' + (ex || dash) + '</td><td class="c num">' + v.slotsUsed + '/' + slotsTotal(v) + '</td></tr>';
    }).join('') + '</table></div>';
  } else {
    var st = UI.ovt || 'own', units = myUnits();
    h += ovSub('ovt', [['own', 'Own troops'], ['in', 'Troops in villages'], ['smith', 'Forge'], ['train', 'Training']], st);
    if (st === 'own') {
      var sum = {};
      h += '<div class="scroll"><table class="ovt"><tr><th>Village</th>' + units.map(function (x) { return '<th class="c" title="' + esc(x.name) + '">' + uIcon(x.id) + '</th>'; }).join('') + '</tr>' + vs.map(function (v) {
        var own = ownedUnits(v);
        return '<tr><td>' + ovName(v) + '</td>' + units.map(function (x) { var n = Math.floor(own[x.id] || 0); sum[x.id] = (sum[x.id] || 0) + n; return '<td class="c num' + (n ? '' : ' muted') + '">' + fmt(n) + '</td>'; }).join('') + '</tr>';
      }).join('') + '<tr class="ovsum"><td><b>Sum</b></td>' + units.map(function (x) { return '<td class="c num"><b>' + fmt(sum[x.id] || 0) + '</b></td>'; }).join('') + '</tr></table></div>';
    } else if (st === 'in') {
      h += vs.map(function (v) {
        var here = copy(v.units); S.villages.forEach(function (o) { if (o.id !== v.id && v.support && v.support[o.id]) addUnits(here, v.support[o.id]); });
        var pw = armyPower(v, here), up = upkeepOf(here);
        return '<div class="ovblock"><div class="ovbh">' + ovName(v) + '</div><div class="scroll"><table class="ovt"><tr>' + units.map(function (x) { return '<th class="c" title="' + esc(x.name) + '">' + uIcon(x.id) + '</th>'; }).join('') + '</tr><tr>' + units.map(function (x) { var n = Math.floor(here[x.id] || 0); return '<td class="c num' + (n ? '' : ' muted') + '">' + fmt(n) + '</td>'; }).join('') + '</tr></table></div>' +
          '<div class="row ovfoot"><span>' + fmt(up) + ' ' + ic(3) + ' per hour</span><span title="Attack">' + sym('sword') + ' ' + fmt(pw[0]) + '</span><span title="Defence against infantry">' + sym('shield') + ' ' + fmt(pw[1]) + '</span><span title="Defence against cavalry">' + sym('shield') + '<small>cav</small> ' + fmt(pw[2]) + '</span></div></div>';
      }).join('');
    } else if (st === 'smith') {
      var su = units.filter(function (x) { return x.k === 'inf' || x.k === 'cav' || x.k === 'scout' || x.k === 'ram' || x.k === 'cat'; });
      h += '<div class="scroll"><table class="ovt"><tr><th>Village</th><th class="c">In progress</th>' + su.map(function (x) { return '<th class="c" title="' + esc(x.name) + '">' + uIcon(x.id) + '</th>'; }).join('') + '</tr>' + vs.map(function (v) {
        var has = bLevel(v, 'forgeHall') > 0;
        return '<tr><td>' + ovName(v) + '</td><td class="c">' + (!has ? dash : v.smithing ? uIcon(v.smithing.uid) + ' ' + hms(v.smithing.end - S.now) : dot) + '</td>' + su.map(function (x) { return '<td class="c num">' + (!researched(v, x.id) ? dash : (v.smith[x.id] || 0)) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</table></div>';
    } else {
      var lanes = [['barracks', 'Barracks'], ['stable', 'Stables'], ['workshop', 'Siege Yard'], ['manor', 'Manor / Throne Keep']];
      h += '<div class="scroll"><table class="ovt"><tr><th>Village</th>' + lanes.map(function (l) { return '<th class="c" title="' + l[1] + '">' + ART.building(l[0] === 'manor' ? 'manor' : l[0], 'ovb') + '<br><small>' + l[1] + '</small></th>'; }).join('') + '</tr>' + vs.map(function (v) {
        return '<tr><td>' + ovName(v) + '</td>' + lanes.map(function (l) {
          var lvl = l[0] === 'manor' ? Math.max(bLevel(v, 'manor'), bLevel(v, 'throneKeep')) : bLevel(v, l[0]);
          if (!lvl) return '<td class="c">' + dash + '</td>';
          var left = laneLeft(v, l[0]); return '<td class="c num">' + (left ? hms(left) : dot) + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</table></div><p class="muted"><small>- no building · • building idle · time = until its training queue is empty</small></p>';
    }
  }
  return '<div style="max-width:1080px;margin:0 auto">' + h + '</div></div>';
}
function viewEmpire() {
  var rows = S.villages.map(function (v) {
    var p = production(v);
    return '<tr><td><button class="small ghost" style="color:var(--ink)" data-act="switch" data-vid="' + v.id + '">' + esc(v.name) + '</button></td><td class="num">(' + v.x + ', ' + v.y + ')</td><td class="n num">' + fmt(p.pop) + '</td>' + [0, 1, 2, 3].map(function (r) { return '<td class="n num">' + fmt(v.res[r]) + '<br><small class="muted">' + (p.net[r] >= 0 ? '+' : '') + fmt(p.net[r]) + '</small></td>'; }).join('') + '<td class="n num">' + fmt(sumUnits(v.units)) + '</td></tr>';
  }).join('');
  var spire = S.villages.filter(function (v) { return v.spire; }).map(function (v) { return esc(v.name) + ': level ' + bLevel(v, 'dawnspire'); }).join(', ');
  var st = S.settings;
  var h = '<div class="card"><h2>' + esc(S.player) + ' of the ' + people().name + '</h2><div class="scroll"><table><tr><th>Village</th><th></th><th class="n">Pop.</th><th class="n">' + ic(0) + '</th><th class="n">' + ic(1) + '</th><th class="n">' + ic(2) + '</th><th class="n">' + ic(3) + '</th><th class="n">Troops</th></tr>' + rows + '</table></div>' +
    '<div class="ntchips"><span class="ntchip">👥 ' + fmt(totalPop()) + '</span><span class="ntchip">' + coin() + ' ' + (unlimitedGold() ? '∞' : fmt(S.gold)) + '</span></div></div>';
  h += protCard() + empireBonusCard();
  h += '<div class="card"><h2>The Ashen Host</h2>' + '<p>Ashen strongholds left: <b class="num">' + fmt(ashenLeft()) + '</b>' + '' + '. Conquer or raze them all for the Ashen Purge victory.</p>' + kingLine() + crownLine() + (S.won ? '<p class="ok">' + (S.wonBy === 'purge' ? 'You purged the Ashen Host on ' : S.wonBy === 'crown' ? 'You won the Crown of Ages on ' : 'You completed the Dawnspire on ') + clock(S.won) + '. The realm is yours. You can keep playing.</p><button class="small" data-act="victory">View the victory scroll</button>' : '') +
    (S.endgame ? '<p>The Ashen Host woke on ' + clock(S.endgame.started) + '. Dawn Shards: <b>' + dsBands() + '</b> in use, <b>' + (S.shards || 0) + '</b> unused. ' + (spire ? 'Dawnspire: ' + spire + '.' + (S.siege ? ' An Ashen siege for stage ' + (S.siege.lvl / 10) + ' sets out in ' + tm(S.siege.at) + '.' : '') : 'You can raise the Dawnspire in one of your villages. It grows in 10 stages, one Dawn Shard each, and the Ashen lay siege after every stage.') + '</p>' + (!spire && !S.won ? '<p><button class="small" data-act="foundspire">Raise the Dawnspire in ' + esc(cur().name) + '</button> <small class="muted">Only one Dawnspire in your realm. Switch village first to choose another.</small></p>' : '') :
      '<p>The Ashen Host sleep until your empire reaches <b>' + fmt(st.endgamePop) + '</b> population or day <b>' + st.endgameDays + '</b> of the game (now day ' + Math.floor((Date.now() - S.created) / DAY + 1) + '). Then the Dawnspire can be raised and they start attacking.</p><button class="small red" data-act="askend">Wake them now</button>') + '</div>';
  var gm = S.settings.goldMode;
  h += '<div class="card"><h2>' + coin() + ' Gold</h2><div class="ntchips"><span class="ntchip">' + (unlimitedGold() ? 'Unlimited' : fmt(S.gold)) + '</span><a class="small" href="#" data-act="msettings">Settings</a></div>' +
    '<p>Gold is earned by playing and can never be bought. <b>Earn it from</b>: every quest step (5 to 30), daily oaths (10 to 40) and a daily bonus of 10.</p>' +
    '<p><b>Spend it on</b>: finishing all constructions in a village right away (' + GOLD_FINISH + ', however long they have left), research and forge upgrades (' + GOLD_FINISH + ' each). Troop training cannot be sped up, the Caravan (' + GOLD_BARTER + '), and +25% production of one resource for 24 hours in all villages (' + GOLD_BONUS + ').</p>' +
    '</div>';
  h += '<div class="card"><h2>Saving</h2>' + ntHelpBox('<p>Realm settings (gold income, Ashen raids, endgame timing) are in Settings.</p><p>The game also keeps going while this page is closed; everything that happened is worked out when you come back.</p>') +
    '<p id="savestate" class="ntkeep">' + saveText() + '</p>' +
    '<details><summary>Back up or restore</summary><p><button class="small" data-act="export">Show save code</button> <button class="small ghost" style="color:var(--ink)" data-act="copy">Copy</button></p><textarea id="savebox" aria-label="Save code" placeholder="Paste a save code here to restore it"></textarea><p><button class="small" data-act="import">Load this save code</button></p></details>' +
    '<p><button class="red small" data-act="asknew">New game</button></p>' + msgHtml() + '</div>';
  return '<div style="max-width:980px;margin:0 auto">' + h + '</div>';
}

// ---------- start screen ----------
var pick = { people: 'stoneborn' };
function renderStart() {
  $('top').innerHTML = '<div class="top-in"><div class="brandrow"><img class="blogo" src="img/ui-logo.webp" alt="" draggable="false"><span class="brand">Aldvaren</span><span style="color:#e8f0d8">Age of Crowns · 3x speed</span></div></div>'; $('bnav').innerHTML = ''; if ($('side')) $('side').innerHTML = '';
  $('main').innerHTML = '<div class="start"><button class="ghost mback" data-act="mopen">‹ Menu</button><h1 style="font-size:clamp(32px,6vw,52px);color:#3b5d1e;margin:10px 0 6px">Found your village</h1><p style="max-width:62ch">Five hundred years after the Old Kings fell, the Ashen Host stirs again in its grey holds and the Crown Relics lie scattered. Grow one village into a kingdom, send your champion out on contracts, win back the relics and raise the Dawnspire before the Ash returns. It runs in real time at 3x speed and keeps going while you are away. ' + (UI.cloud === 'checking' ? '<b>Checking your account for a saved game…</b>' : '') + '</p>' +
    '<div class="peoples">' + Object.keys(PEOPLES).map(function (k) { var t = PEOPLES[k]; return '<button class="people' + (pick.people === k ? ' on' : '') + '" data-act="pick" data-t="' + k + '"><h3 style="display:flex;align-items:center;gap:8px">' + ART.emblem(k, 'emb') + t.name + '</h3><p style="margin:0 0 8px">' + t.blurb + '</p><small class="muted">' + t.units.slice(0, 6).map(function (u) { return u.name; }).join(', ') + '</small></button>'; }).join('') + '</div>' +
    '<div class="card"><div class="row"><label>Your name <input id="pname" maxlength="24" value="Commander"></label><label>Village name <input id="vname0" maxlength="30" value="Capital"></label><button data-act="begin"' + (UI.cloud === 'checking' ? ' disabled' : '') + '>Start the game</button></div><p class="muted" style="margin:8px 0 0">Beginner protection lasts ' + PROTECTION_HOURS + ' hours.</p></div></div>';
  $('modal').innerHTML = '';
}

// ===== No-text design (Efraim, Dec 15-16): screens show the art, explanations sit behind an (i) popup =====
// Building popups get a backdrop per people. Efraim sends img/bldbg-<people>.webp + .mp4 (10 s loop, like the champions);
// add the people key here once its files are in img/. Until then a code-drawn placeholder backdrop shows.
var BLDBG_READY = [];
function ntI(extra) { return '<button class="nti" data-act="nthelp" aria-label="More about this"' + (extra || '') + '>i</button>'; }
function ntHelpBox(html) { return html ? '<div class="nthelp" hidden>' + html + '</div>' : ''; }
// moves the explanation text of every card and window into its (i) popup, so the screen keeps only names, numbers, pictures and buttons
function ntHelpify(root) {
  if (!root) return;
  Array.prototype.forEach.call(root.querySelectorAll('p, i.lore, .bsub, .boardnote, small.muted'), function (el) {
    if (el.matches('small') && el.closest('td, th, label, h2, h3, p, .ntinf, .ntov, .ntchip, .ntchips, button')) return;
    if (!el.isConnected || el.closest('.nthelp, .infobox, .vscene, .fscene, .pscene, .mapwrap, .toast, .mslot, .dsp, .ntkeep, .tut-bub, .qhint, .start, .ntflo')) return;
    if (/\b(err|req|ok|bad|goldbig|ntkeep|stneed)\b/.test(el.className)) return;
    if (el.querySelector('button, input, select, textarea, a, .hpbar, .cost, .num, [data-until], .ok, .bad, .err, svg, img')) return;
    var txt = el.textContent.replace(/\s+/g, ' ').trim();
    if (!txt || (!el.matches('i.lore') && txt.split(' ').length <= 6)) return;
    var host = el.closest('.card, .modal, .nthost'); if (!host) return;
    var box = ntOwn(host, '.nthelp');
    if (!box) { box = document.createElement('div'); box.className = 'nthelp'; box.hidden = true; host.appendChild(box); }
    var p = document.createElement('p'); if (el.matches('i.lore')) p.className = 'lore'; p.innerHTML = el.innerHTML; box.appendChild(p);
    el.remove();
    if (!ntOwn(host, '[data-act=nthelp]')) { var hd = ntOwn(host, 'h2, h3'); if (hd) hd.insertAdjacentHTML('beforeend', ' ' + ntI()); else host.insertAdjacentHTML('afterbegin', ntI(' style="float:right"')); }
  });
}
function ntOwn(host, sel) { return Array.prototype.find.call(host.querySelectorAll(sel), function (e) { return e.parentElement.closest('.card, .modal, .nthost') === host; }) || null; }
// building backdrop: Efraim's art when it is in, else a placeholder per people (dark forest / cave / open field)
function ntBg() {
  var p = S.people, ok = BLDBG_READY.indexOf(p) >= 0, still = false;
  try { still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { }
  var media = !ok ? '<i class="ntfx"></i><i class="ntfx b"></i>' : still ? '<img src="img/bldbg-' + p + '.webp" alt="">' :
    '<video src="img/bldbg-' + p + '.mp4" poster="img/bldbg-' + p + '.webp" autoplay muted loop playsinline preload="auto" onloadedmetadata="try{this.currentTime=(UI.bgT||0)%(this.duration||10)}catch(e){}" ontimeupdate="UI.bgT=this.currentTime"></video>';
  return '<div class="ntbg ntbg-' + p + (ok ? ' art' : '') + '">' + media + '</div>';
}
function ntStage(art, title, lvl, help) {
  return '<div class="ntstage">' + ntBg() + '<div class="ntart">' + art + '</div><div class="ntttl"><h2>' + title + (lvl != null ? ' <small>Lv ' + lvl + '</small>' : '') + ' ' + ntI() + '</h2></div></div>' + ntHelpBox(help || '');
}
// upgrade line: cost, time and one button; the storage line shows only when storage is missing
function ntUp(v, kind, slot) {
  var info = upgradeInfo(v, kind, slot);
  if (!info.cost) return '<div class="ntup"><b>' + esc(info.why) + '</b></div>';
  var sn = storageNeed(v, info.cost); if (sn.indexOf('class="err"') < 0) sn = '';
  return '<div class="ntup"><div class="ntuprow">' + costHtml(info.cost, v) + '<span class="num ntt0">⏱ ' + dur(info.time) + '</span></div><div class="row"><button data-act="up" data-k="' + kind + '" data-s="' + slot + '"' + (info.ok ? '' : ' disabled') + '>▲ Level ' + info.lvl + '</button>' +
    (!info.ok && info.why === 'Not enough resources' ? barterBtn(v, info.cost, 'barterup', 'data-k="' + kind + '" data-s="' + slot + '"') : '') + (info.ok ? '' : '<span class="err">' + esc(info.why) + '</span>') + '</div>' + sn + '</div>';
}
function ntUnitPic(id) { var p = ART_PACK['unit-' + id]; return p ? '<img src="' + p + '" alt="" loading="lazy">' : '<span class="ntsvg">' + uIcon(id, 'upa') + '</span>'; }
// troops to train: one big picture tile each
function ntTrain(v, bid) {
  var great = bid === 'greatBarracks' || bid === 'greatStable', src = bid === 'greatBarracks' ? 'barracks' : bid === 'greatStable' ? 'stable' : bid;
  var units = myUnits().filter(function (u) { return u.b === src; }), suf = great ? '-g' : '';
  if (src === 'stable') units.sort(function (x, y) { return (x.k === 'scout' ? 0 : 1) - (y.k === 'scout' ? 0 : 1); });
  var h = '<h3 class="nth3">Train' + (great ? ' <small>3x cost</small>' : '') + '</h3>';
  var lt = v.lastTrain && v.lastTrain[bid]; if (lt && UNIT[lt.u]) h += '<div class="row" style="margin:0 0 6px"><button class="small" data-act="trrepeat" data-b="' + bid + '">Repeat: ' + fmt(lt.n) + ' ' + esc(UNIT[lt.u].name) + '</button></div>';
  h += '<div class="nttiles">' + units.map(function (u) {
    var why = canTrain(v, u.id, great), max = why ? 0 : maxTrainable(v, u.id, great), g = great ? ' data-g="1"' : '';
    return '<div class="ntt' + (why ? ' lock' : '') + '">' + ntUnitPic(u.id) + '<span class="ntn" title="Here now">' + fmt(v.units[u.id] || 0) + '</span><button class="nti ntti" data-act="info" data-k="u" data-id="' + u.id + '" aria-label="About ' + esc(u.name) + '">i</button>' +
      (why ? '<div class="ntlk">🔒 ' + esc(why) + '</div>' : '') +
      '<div class="ntinf"><b>' + esc(u.name) + '</b><small>' + sym('sword') + u.a + ' ' + sym('shield') + u.di + '/' + u.dc + ' · ' + u.sp * TROOP_SPEED + ' f/h</small>' + costHtml(u.cost.map(function (c) { return c * (great ? 3 : 1); }), v) + '<small class="num">⏱ ' + dur(trainTime(v, u, great)) + '</small>' +
      (why ? '' : '<div class="ntact"><input type="number" min="0" id="tr-' + u.id + suf + '" aria-label="Amount of ' + esc(u.name) + '" placeholder="0"><button class="small ghost" data-act="trmax" data-u="' + u.id + '"' + g + ' data-max="' + max + '">' + max + '</button><button class="small" data-act="train" data-u="' + u.id + '"' + g + '>Train</button></div><button class="small ghost ntcar" data-act="bartertr" data-u="' + u.id + '"' + g + ' title="Exchange resources with the Caravan and train">Caravan</button>') + '</div></div>';
  }).join('') + '</div>';
  var q = v.train.filter(function (x) { return x.lane === bid; });
  if (q.length) h += '<h3 class="nth3">Training</h3><table>' + q.map(function (x) { var ul = trainUndoLeft(x); return '<tr><td>' + (x.n - x.done) + ' ' + esc(UNIT[x.uid].name) + (ul ? ' <button class="small red trc" data-act="trcancel" data-i="' + v.train.indexOf(x) + '" data-until="' + (x.at + TRAIN_UNDO_MS) + '">Cancel ' + Math.ceil(ul / 1000) + 's</button>' : '') + '</td><td class="n">next ' + tm(x.start + (x.done + 1) * x.each) + '</td><td class="n">all ' + tm(x.start + x.each * x.n) + '</td></tr>'; }).join('') + '</table>';
  return h;
}
// ---------- Notice Board inside the Great Hall (Efraim, Dec 15): small blurred fliers, rarity shown by the glow; tap for the full flier ----------
function ntFlierPic(c) { var p = c.mon && ART_PACK['unit-' + c.mon]; return p ? '<img src="' + p + '" alt="">' : ctPic(c); }
function ntBoard(kind) {
  var hall = kind === 'hall', list = hall ? ctHall() : ctClaims().concat(ctEmpire().sort(function (a, b) { return a.posted - b.posted; }));
  var n = hall ? list.length : ctEmpire().length, slots = hall ? ctHallSlots() : ctSlots();
  var cells = list.map(function (c) {
    return '<button class="ntfl rg-' + (c.claim ? 'claim' : c.rar || 'common') + '" data-act="flieropen" data-id="' + c.id + '" aria-label="' + esc(c.title) + '"><span class="ntflp">' + ntFlierPic(c) + '</span><span class="ntfly"><b>' + (c.claim ? 'Clear the land' : CT_TYPES[c.type].name) + '</b>' + ctSkulls(c.danger) + '</span></button>';
  });
  for (var i = n; i < slots; i++) cells.push('<div class="ntfl empty"><span>📌</span><small>' + (hall ? 'empty' : 'new flier ' + tm(Math.max(S.now, S.ctNext || S.now))) + '</small></div>');
  if (!hall) [10, 15, 20].slice(Math.max(0, slots - 3)).forEach(function (l) { cells.push('<div class="ntfl lockd"><span>🔒</span><small>Great Hall ' + l + '</small></div>'); });
  var o = ctOdds(), odds = CT_RAR.map(function (r, i) { return o[i] > 0 ? CT_RAR_NAME[r] + ' ' + (Math.round(o[i] * 10) / 10) + '%' : ''; }).filter(Boolean).join(' · ');
  var help = hall ? '<p>Two contracts of its own, real places around this village. The champion must start from here.</p>' :
    '<p>One Notice Board for the whole realm. Tap a flier to read it. Fliers stay 24 hours and lie a set distance from wherever the champion is.</p><p>The glow shows the rarity: white Common, blue Rare, purple Epic, gold Legendary, orange Dawnspire. Rarity improves every 20 champion levels (tier ' + ctTier() + ' now; odds ' + odds + ').</p><p>The capital\'s Great Hall adds a peg at levels 10, 15 and 20.</p>';
  return '<div class="nthost ntboard"><h3 class="nth3">' + (hall ? 'Champion\'s Hall' : 'Notice Board') + ' <small>' + n + ' / ' + slots + '</small> ' + ntI() + '</h3>' + ntHelpBox(help) + '<div class="ntfls">' + cells.join('') + '</div></div>';
}
function ntFlierOpen(id) {
  var h = S.champion, hv = vById(h.vid), here = h.alive && h.status === 'home' && hv;
  var c = ctClaims().concat(ctEmpire(), ctHall()).find(function (x) { return x.id === id; });
  if (!c) return '<h2>Notice Board</h2><p>That flier is gone.</p><div class="row"><button class="small" data-act="flierclose">Back</button></div>';
  var home = c.hall ? vById(c.vid) : hv, ready = c.hall ? championAt(c.vid) : here;
  var why = !h.alive ? 'Champion is dead' : !ready ? (c.hall ? 'Champion must be home in ' + esc((vById(c.vid) || {}).name || '') : 'Champion must be home in a village') : h.health < 10 ? 'Champion too weak' : '';
  var ms = home ? (c.hall || c.claim ? travelMs(home.x, home.y, c.x, c.y, championSpeed()) : travelMs(0, 0, c.d, 0, championSpeed())) : 0;
  var cell = function (ico, t) { return '<div>' + ico + ' ' + t + '</div>'; };
  return '<div class="ntflo rg-' + (c.claim ? 'claim' : c.rar || 'common') + '"><div class="ntflor">' + ctRarTag(c) + '<small>' + (c.claim ? 'Clear the land' : CT_TYPES[c.type].name) + ' · tier ' + c.tier + '</small></div><div class="ntflopic">' + ntFlierPic(c) + '</div><h2>' + esc(c.title) + ' ' + ntI() + '</h2>' + ctSkulls(c.danger) +
    '<div class="ntflog">' + cell('🐎', ms ? dur(ms) + ' each way' : '—') + cell('📍', c.hall || c.claim ? '(' + c.x + ', ' + c.y + ')' : c.d + ' fields') + (c.claim ? '' : cell('⏳', tm(c.expires) + ' left')) + '<div class="wide">' + ctReward(c) + '</div></div>' +
    '<div class="row fbtns"><button class="small ghost" data-act="flierclose">Back</button>' + (c.claim ? '<button class="small ghost" data-act="dropclaim" data-x="' + c.x + '" data-y="' + c.y + '">Drop claim</button>' : '') + '<button class="small redb" data-act="adv" data-id="' + c.id + '"' + (why ? ' disabled' : '') + '>Take contract</button></div>' + (why ? '<p class="err" style="text-align:center;margin:4px 0 0"><small>' + why + '</small></p>' : '') +
    ntHelpBox('<p>' + esc(c.story) + '</p>' + (c.type === 'hunt' || c.type === 'wanted' ? '<p>If nobody takes it, the monsters march on ' + esc((vById(c.vid) || {}).name || 'your village') + '.</p>' : '')) + '</div>';
}
function ntHallSlot(v) { v = v || cur(); var s = Object.keys(v.b).find(function (k) { return v.b[k] && v.b[k].id === 'main'; }); return s == null ? null : +s; }
function ntOpenHall() { var s = ntHallSlot(); UI.flier = null; UI.msg = null; if (UI.tab !== 'village') UI.tab = 'village'; UI.modal = s == null ? null : { kind: 'slot', s: s }; render(); }
// ---------- relic tiles: one tile per relic, (i) for its powers ----------
function ntRelicTiles() {
  var lab = ['', 'Small (its village)', 'Great (whole empire)', 'Unique (whole empire)'];
  var mine = {}; (S.relics || []).forEach(function (a) { mine[a.type] = a; });
  return '<div class="card"><h2>The eight relics</h2><div class="ntrels">' + Object.keys(RELIC_TYPES).map(function (k) {
    var t = RELIC_TYPES[k], a = mine[k], parts = a ? a.parts || 1 : 0, pw = a ? relicPower(a) : 0;
    var cell = function (n) { return '<p><b>' + lab[n] + ':</b> ' + esc(t.d(t.up ? 1 + t.base * RELIC_STR[n] : 1 - t.base * RELIC_STR[n], n)) + '</p>'; };
    return '<div class="nthost ntrel' + (parts ? ' have' : '') + (pw ? ' awake' : '') + '"><h3 class="ntrh">' + ntI() + '</h3><span class="ntrg">' + (a ? relicGem(a) : '<svg class="gem" viewBox="0 0 64 64" style="color:#4a4036"><use href="#m-gem"/></svg>') + '</span><b>' + esc(t.name) + '</b><span class="pips">' + [1, 2, 3].map(function (i) { return '<i class="' + (i <= parts ? 'on' : '') + '"></i>'; }).join('') + '</span>' +
      ntHelpBox('<h3>' + esc(t.name) + '</h3><p class="lore">' + esc(LORE[k] || '') + '</p>' + cell(1) + cell(2) + cell(3) + '<p>Unique: ' + esc(t.uniq) + '</p>') + '</div>';
  }).join('') + '</div><p class="muted">Relic parts come from Legendary contracts (champion level 40 and up). 1 part makes the Small relic, 2 the Great one, 3 the Unique one. A relic works from a Relic Vault (level ' + RELIC_VAULT[1] + ' / ' + RELIC_VAULT[2] + ' / ' + RELIC_VAULT[3] + ') while morale is above ' + MORALE_RELIC + '. You never find the same part twice. Each Relic Vault runs one relic.</p></div>';
}
// full-screen windows sit between the top bar and the bottom bar
function ntSheetFit() { try { var t = $('top'), b = $('bnav'), r = document.documentElement.style; r.setProperty('--ntTop', Math.max(0, t ? t.getBoundingClientRect().bottom : 0) + 'px'); r.setProperty('--ntBot', (b && b.offsetHeight && getComputedStyle(b).position === 'fixed' ? b.offsetHeight : 0) + 'px'); } catch (e) { } }

// ---------- render ----------
var pending = false;
function render() {
  try { document.body.dataset.menu = UI.menu ? '1' : ''; } catch (e) { }
  if (UI.menu) return renderMenu();
  if (!S) return renderStart();
  try { document.body.dataset.people = S.people; } catch (e) { }
  if (S.won && !S.wonSeen && !UI.modal) { S.wonSeen = true; UI.modal = { kind: 'victory' }; leg().wins = (leg().wins || 0) + 1; saveLocal(); }
  var v = cur();
  if (UI.tab === 'board') UI.tab = 'village';
  try { document.body.dataset.tab = UI.tab; } catch (e) { }
  renderTop();
  var html;
  switch (UI.tab) {
    case 'fields': html = viewFields(v); break;
    case 'village': html = viewVillage(v); break;
    case 'map': html = viewMap(v); break;
    case 'musterField': html = viewRally(v); break;
    case 'farm': html = viewFarm(v); break;
    case 'champion': html = viewChampion(); break;
    case 'reports': UI.tab = 'village'; UI.modal = UI.modal || { kind: 'reports' }; html = viewVillage(v); break;
    case 'chron': html = viewChronicle(); break;
    case 'relicsTab': html = viewRelics(v); break;
    case 'quests': html = viewQuests(v); break;
    case 'overview': html = viewOverview(); break;
    default: html = viewEmpire();
  }
  $('main').innerHTML = html; ntHelpify($('main'));
  renderMore();
  if (UI.tab === 'map') drawMini();
  renderModal();
  fitMain();
  renderInfo();
  pending = false;
}
// ---------- #48 one scroll box per screen: the page, top bar and bottom bar never move; only the main area scrolls ----------
UI.scrollPos = UI.scrollPos || {};
function viewH() { return window.innerHeight; }
function scrollKey() { return UI.menu ? 'm:' + (UI.menuPage || 'main') : 't:' + UI.tab; }
function fitMain() {
  var main = $('main'); if (!main || !main.isConnected) return;
  ['drawer', 'drawerTab'].forEach(function (id) { var e = $(id); if (e) e.remove(); });
  document.body.classList.remove('drawer-open');
  document.body.classList.add('boxed');
  if (!main._scrollHooked) { main._scrollHooked = true; main.addEventListener('scroll', function () { UI.scrollPos[scrollKey()] = main.scrollTop; }, { passive: true }); }
  window.scrollTo(0, 0);
  var bn = $('bnav'), bnh = bn && bn.offsetHeight && getComputedStyle(bn).position === 'fixed' ? bn.offsetHeight : 0;
  var top = main.getBoundingClientRect().top;
  main.style.height = Math.max(200, viewH() - top - bnh) + 'px';
  // phones: on village, fields and map the big picture stays; the side cards slide in from the right edge
  var prim = UI.menu ? null : main.querySelector('.vscene, .fscene, .pscene, .mapwrap');
  // painted boards fill the whole area between the top bar and the bottom bar, no frame or margins
  var full = !!(prim && prim.classList.contains('pscene')); main.classList.toggle('pfull', full);
  if (full) { prim.style.height = main.clientHeight + 'px'; pzApply(prim); }
  if (prim) {
    var grid = prim.closest('.grid'), col = grid && Array.prototype.find.call(grid.children, function (c) { return c.contains(prim); });
    var side = grid ? Array.prototype.filter.call(grid.children, function (c) { return c !== col; }) : [];
    var cards = []; side.forEach(function (c) { if (c.classList.contains('card')) cards.push(c); else Array.prototype.forEach.call(c.children, function (k) { if (k.offsetHeight) cards.push(k); }); });
    if (cards.length) {
      var lbl = { fields: 'Village info', village: 'Village info', map: 'Map tools' }[UI.tab] || 'More';
      var dr = document.createElement('aside'); dr.id = 'drawer'; dr.className = 'drawer'; dr.setAttribute('aria-label', lbl);
      dr.innerHTML = '<div class="dhead"><b>' + lbl + '</b><button class="small ghost" data-act="drawer" aria-label="Close panel">✕</button></div><div class="dbody"></div>';
      document.body.appendChild(dr);
      var tb = document.createElement('button'); tb.id = 'drawerTab'; tb.className = 'drawertab'; tb.dataset.act = 'drawer'; tb.innerHTML = '◂ ' + lbl; document.body.appendChild(tb);
      dr.style.top = Math.max(0, top) + 'px'; dr.style.bottom = bnh + 'px';
      var body = dr.querySelector('.dbody'); cards.forEach(function (c) { body.appendChild(c); });
      body.scrollTop = UI.scrollPos['d:' + UI.tab] || 0; body.addEventListener('scroll', function () { UI.scrollPos['d:' + UI.tab] = body.scrollTop; }, { passive: true });
      if (UI.drawerOpen) document.body.classList.add('drawer-open');
    }
  }
  
  main.scrollTop = main.classList.contains('pfull') ? 0 : UI.scrollPos[scrollKey()] || 0;
}
// windows keep their own scroll position while open
function fitModal() {
  var md = document.querySelector('#modal .modal'); if (!md) return;

  var k = UI.modal ? UI.modal.kind + ':' + (UI.modal.s != null ? UI.modal.s : '') + ':' + (UI.modal.i != null ? UI.modal.i : '') : '';
  if (UI._mk === k) md.scrollTop = UI._mst || 0; else { UI._mk = k; UI._mst = 0; }
  md.addEventListener('scroll', function () { UI._mst = md.scrollTop; }, { passive: true });
}
window.addEventListener('resize', function () { clearTimeout(window._fitT); window._fitT = setTimeout(function () { try { if (UI.menu || S) softRender(); } catch (e) { } }, 200); });
function typing() { var a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT') && a.id !== 'vsel'; }
function softRender() { if (typing()) pending = true; else render(); }
document.addEventListener('focusout', function () { setTimeout(function () { if (pending && !typing()) render(); }, 50); });

// ---------- actions ----------
function num(id) { var el = $(id); return el ? Math.max(0, Math.floor(+el.value || 0)) : 0; }
function done(why, okMsg) { if (why) flash(why); else flash(okMsg || null, true); if (!why && !okMsg) UI.msg = null; saveLocal(); render(); soonCloud(); }
var cloudTimer = null;
function soonCloud() { if (!cloud.db) return; clearTimeout(cloudTimer); cloudTimer = setTimeout(function () { saveCloud(); }, 15000); }
var A = {
  tab: function (d) { if (d.tab === 'menu') return openMenu(); if (d.tab === 'reports') { UI.more = false; UI.msg = null; UI.modal = { kind: 'reports' }; render(); return; } if (UI.badge) UI.badge[d.tab] = 0; UI.tab = d.tab; UI.modal = null; UI.msg = null; UI.more = false; UI.topOpen = false; UI.drawerOpen = false; UI.scrollPos['t:' + d.tab] = 0; render(); window.scrollTo(0, 0); },
  more: function () { UI.more = !UI.more; renderMore(); },
  info: function (d, el, ev) { if (ev && ev.target.closest && ev.target.closest('button') && ev.target.closest('button') !== el && ev.target.closest('button').dataset.act !== 'info') return; UI.info = { k: d.k, id: d.id }; renderInfo(); },
  infoclose: function (d, el, ev) { if (el.classList.contains('infowrap') && ev.target !== el) return; UI.info = null; renderInfo(); },
  readmore: function (d, el) { var r = el.closest('.rm'); if (!r) return; r.classList.add('open'); UI.readOpen[r.dataset.h] = 1; },
  drawer: function () { UI.drawerOpen = !UI.drawerOpen; document.body.classList.toggle('drawer-open', UI.drawerOpen); },
  toptoggle: function () { UI.topOpen = !UI.topOpen; renderTop(); },
  moreclose: function (d, el, ev) { if (ev.target === el) { UI.more = false; renderMore(); } },
  field: function (d) { UI.msg = null; UI.modal = { kind: 'field', i: +d.i }; renderModal(); },
  fbuild: function (d) { var v = cur(); done(enqueue(v, 'f', +d.s, +d.t), FIELD_BASE[+d.t].name + ' started'); },
  fchange: function (d) { var v = cur(); done(changeField(v, +d.s, +d.t), 'The patch is being changed to a ' + FIELD_BASE[+d.t].name); },
  fclear: function (d) { var v = cur(), u = {}; if (d.w === 'troops') u[d.u] = +d.n; done(clearPatch(v, +d.s, u, d.w === 'champ'), 'They are on their way to the kobolds'); },
  slot: function (d) { UI.msg = null; UI.modal = { kind: 'slot', s: +d.s }; renderModal(); },
  close: function () { UI.modal = null; UI.msg = null; renderModal(); },
  backdrop: function (d, el, ev) { if (ev.target === el) A.close(); },
  up: function (d) { var v = cur(); done(enqueue(v, d.k, +d.s)); },
  newb: function (d) { var v = cur(); var why = enqueue(v, 'b', +d.s, d.id); if (!why) UI.modal = { kind: 'slot', s: +d.s }; done(why); },
  cancel: function (d) { var v = cur(), q = v.queue.find(function (x) { return x.id === +d.q; }); var lost = q ? overflowOf(v, q.cost, false) : 0; if (lost > 0 && !d.ok) { UI.modal = { kind: 'confirm', title: 'Storage is full', text: 'Cancelling gives back ' + fmt(q.cost.reduce(function (a, b) { return a + b; }, 0)) + ' resources, but about ' + fmt(lost) + ' do not fit in your storage and will be lost. Cancel anyway?', yes: 'Cancel anyway', act: 'cancelok', q: q.id }; renderModal(); return; } done(cancelBuild(v, +d.q)); },
  cancelok: function () { var q = UI.modal && UI.modal.q; UI.modal = null; done(cancelBuild(cur(), q)); },
  marketok: function () { var m = UI.modal; UI.modal = null; if (!m) return; done(sendResources(cur(), vById(m.to), m.amt), 'Merchants are on their way'); },
  trmax: function (d) { var el = $('tr-' + d.u + (d.g ? '-g' : '')); if (el) el.value = d.max; },
  train: function (d) { var g = !!d.g, n = num('tr-' + d.u + (g ? '-g' : '')), v = cur(), why = train(v, d.u, n, g); if (!why) rememberTrain(v, d.u, n, g); done(why, n ? 'Training ' + n + ' ' + UNIT[d.u].name + '. You can cancel it for 10 seconds.' : null); },
  trrepeat: function (d) { var v = cur(), lt = v.lastTrain && v.lastTrain[d.b]; if (!lt) return; var why = train(v, lt.u, lt.n, !!lt.g); done(why, 'Training ' + lt.n + ' ' + UNIT[lt.u].name + '. You can cancel it for 10 seconds.'); },
  trcancel: function (d) { done(cancelTrain(cur(), +d.i), 'Training cancelled, resources returned'); },
  queues: function () { UI.modal = { kind: 'queues' }; renderModal(); },
  qswitch: function (d) { UI.vid = +d.vid; UI.mx = null; UI.modal = null; UI.tab = d.tab || 'village'; render(); },
  research: function (d) { done(startResearch(cur(), d.u)); },
  simopen: function (d) { openSim(+d.x, +d.y); },
  simrally: function () { var f = UI.send, x = parseInt(f.x, 10), y = parseInt(f.y, 10); if (isNaN(x) || isNaN(y)) return done('Enter coordinates first'); var u = {}; for (var k in f.u) if (+f.u[k] > 0) u[k] = +f.u[k]; openSim(x, y, u, f.type === 'attack' ? 'attack' : 'raid', f.champion); },
  simfarm: function (d) { var fl = S.patrolLists.find(function (f) { return f.id === +d.fl; }), en = fl.entries.find(function (e) { return e.id === +d.e; }); openSim(en.x, en.y, en.u, 'raid'); },
  simmode: function (d) { UI.sim.mode = d.m; renderModal(); },
  simsuggest: function () { simSuggest(); renderModal(); },
  simclear: function () { UI.sim.u = {}; UI.sim.note = ''; renderModal(); },
  simsend: function () { var st = UI.sim; UI.send = { x: String(st.x), y: String(st.y), type: st.mode === 'attack' ? 'attack' : 'raid', u: copy(st.u), champion: st.champion && championAt(cur().id), cages: 0 }; UI.modal = null; UI.tab = 'musterField'; UI.msg = null; render(); window.scrollTo(0, 0); },
  fstop: function (d, el) { var fl = S.patrolLists.find(function (f) { return f.id === +d.fl; }); fl.stopOnLoss = el.checked; done(); },
  barterup: function (d) { var v = cur(), info = upgradeInfo(v, d.k, +d.s); var e = barterFor(v, info.cost); if (e) return done(e); done(enqueue(v, d.k, +d.s), 'Resources exchanged, construction started'); },
  barternewb: function (d) { var v = cur(), e = barterFor(v, buildCost('b', d.id, 1)); if (e) return done(e); var why = enqueue(v, 'b', +d.s, d.id); if (!why) UI.modal = { kind: 'slot', s: +d.s }; done(why, 'Resources exchanged, construction started'); },
  barterres: function (d) { var v = cur(), e = barterFor(v, researchCost(d.u)); if (e) return done(e); done(startResearch(v, d.u), 'Resources exchanged, research started'); },
  bartersmith: function (d) { var v = cur(), e = barterFor(v, smithCost(d.u, v.smith[d.u] || 0)); if (e) return done(e); done(startSmith(v, d.u), 'Resources exchanged, upgrade started'); },
  smith: function (d) { done(startSmith(cur(), d.u)); },
  feastrate: function (d) { done(startFeast(d.vid ? vById(+d.vid) : cur(), d.k), 'Feast started'); },
  feastBarter: function (d) { var v = d.vid ? vById(+d.vid) : cur(), why = barterFor(v, FEAST_KINDS[d.k].cost); done(why || startFeast(v, d.k), 'Resources exchanged; feast started'); },
  relicin: function (d) { done(placeRelic(d.id, +d.vid), 'The relic is in the Relic Vault'); },
  relicout: function (d) { done(placeRelic(d.id, null), 'The relic is out of the vault'); },
  dropclaim: function (d) { UI.flier = null; UI.modal = null; done(dropClaim(+d.x, +d.y), 'Claim dropped'); },
  claimland: function (d) { var w = claimLand(+d.x, +d.y); if (!w) { UI.flier = (ctClaims()[0] || {}).id; UI.modal = UI.flier ? { kind: 'flier' } : null; } done(w, 'Claim posted on the Notice Board: send your champion to clear the land'); },
  outpost: function (d) { done(buildOutpost(vById(+d.vid), +d.x, +d.y), 'Outpost built'); },
  feastlist: function () { UI.tab = 'overview'; UI.ov = 'renown'; UI.msg = null; render(); window.scrollTo(0, 0); },
  market: function (d) { var v = cur(), to = vById(+$('mk-to').value); var amt = [0, 1, 2, 3].map(function (r) { return num('mk-' + r); }); var lost = to && !d.ok ? overflowOf(to, amt, true) : 0; if (lost > 0) { UI.modal = { kind: 'confirm', title: 'Some resources will be lost', text: esc(to.name) + ' cannot store it all. About ' + fmt(lost) + ' resources would be lost when the merchants arrive (storage is nearly full). Send anyway?', yes: 'Send anyway', act: 'marketok', amt: amt, to: to.id }; renderModal(); return; } done(sendResources(v, to, [0, 1, 2, 3].map(function (r) { return num('mk-' + r); })), 'Merchants are on their way'); },
  bartereven: function () { var v = cur(), tot = Math.floor(v.res.reduce(function (a, b) { return a + b; }, 0)), cap = capacity(v); var each = Math.floor(tot / 4); [0, 1, 2, 3].forEach(function (r) { $('barter-' + r).value = Math.min(cap[r], r === 3 ? tot - each * 3 : each); }); barterLeft(); },
  barter: function () { var v = cur(); var target = [0, 1, 2, 3].map(function (r) { return num('barter-' + r); }); var have = v.res.reduce(function (a, b) { return a + b; }, 0), want = target.reduce(function (a, b) { return a + b; }, 0); if (want < have && want > have - 3) target[3] += have - want; done(barterTrade(v, target), 'Resources redistributed'); },
  rename: function () { var v = cur(), n = $('vname').value.trim(); if (n) v.name = n.slice(0, 30); done(null, 'Renamed'); },
  release: function (d) { var t = tileAt(+d.x, +d.y); if (t && t.owner) { t.owner = null; t.an = {}; t.res = [0, 0, 0, 0]; t.last = S.now; } done(null, 'Wildland released'); },
  "switch": function (d) { UI.vid = +d.vid; UI.mx = null; UI.sel = null; UI.tab = UI.tab === 'map' ? 'fields' : UI.tab; render(); },
  incoming: function (d) { UI.vid = +d.vid; UI.tab = 'musterField'; render(); },
  tile: function (d) { UI.sel = { x: +d.x, y: +d.y }; UI.msg = null; render(); },
  zoom: function (d) { UI.mz = +d.z; render(); },
  mfilt: function (d) { UI.mf = d.f; render(); },
  pan: function (d) { UI.mx = Math.max(-MAP_R, Math.min(MAP_R, UI.mx + +d.dx)); UI.my = Math.max(-MAP_R, Math.min(MAP_R, UI.my + +d.dy)); render(); },
  jump: function () { UI.mx = Math.max(-MAP_R, Math.min(MAP_R, +$('gx').value || 0)); UI.my = Math.max(-MAP_R, Math.min(MAP_R, +$('gy').value || 0)); UI.sel = { x: UI.mx, y: UI.my }; render(); },
  home: function () { var v = cur(); UI.mx = v.x; UI.my = v.y; render(); },
  "goto": function (d) { UI.tab = 'map'; UI.modal = null; UI.mx = +d.x; UI.my = +d.y; UI.sel = { x: +d.x, y: +d.y }; render(); },
  prep: function (d) {
    var v = cur(); UI.send = { x: d.x, y: d.y, type: d.type, u: {}, champion: false, cages: 0 };
    if (d.type === 'settle') UI.send.u[myUnits()[9].id] = 1;
    if (d.type === 'scout') { var sc = myUnits().find(function (u) { return u.k === 'scout'; }); if (sc) UI.send.u[sc.id] = Math.min(5, Math.floor(v.units[sc.id] || 0)) || ''; }
    UI.tab = 'musterField'; UI.msg = null; render(); window.scrollTo(0, 0);
  },
  prepart: function (d) { A.prep({ type: 'attack', x: d.x, y: d.y }); UI.send.champion = championAt(cur().id); render(); },
  sall: function (d) { var v = cur(); UI.send.u[d.u] = Math.floor(v.units[d.u] || 0); render(); },
  send: function () {
    var v = cur(), f = UI.send, u = {};
    for (var k in f.u) if (+f.u[k] > 0) u[k] = Math.floor(+f.u[k]);
    var why = sendTroops(v, parseInt(f.x, 10), parseInt(f.y, 10), u, f.type, { champion: f.champion, cages: +f.cages || 0 });
    if (!why) { UI.send = { x: f.x, y: f.y, type: f.type, u: {}, champion: false, cages: 0 }; }
    done(why, why ? null : 'Troops sent');
  },
  recall: function (d) { var host = vById(+d.host); if (host) recallSupport(host, +d.from); done(null, 'Troops are heading home'); },
  addfarm: function (d) {
    var v = cur(), fl = S.patrolLists.find(function (f) { return f.vid === v.id; });
    if (!fl) { fl = { id: nid(), vid: v.id, name: 'Main list', entries: [], auto: false, secs: 300 }; S.patrolLists.push(fl); }
    if (fl.entries.some(function (e) { return e.x === +d.x && e.y === +d.y; })) return done('Already in ' + fl.name);
    var u = copy(fl.def || {});
    fl.entries.push({ id: nid(), x: +d.x, y: +d.y, u: u });
    done(null, 'Added to ' + fl.name + (sumUnits(u) ? ' with its default troops' : ' with no troops yet: press Edit on it in the patrol to set them'));
  },
  newlist: function () { var v = cur(), n = $('flname').value.trim() || 'List ' + (S.patrolLists.length + 1); S.patrolLists.push({ id: nid(), vid: v.id, name: n.slice(0, 30), entries: [], auto: false, secs: 300 }); done(null, 'List created'); },
  fdel: function (d) { var id = +d.fl; S.patrolLists = S.patrolLists.filter(function (f) { return f.id !== id; }); removeEvents(function (e) { return e.type === 'farm' && e.fl === id; }); done(null, 'List deleted'); },
  fsend: function (d) { var fl = S.patrolLists.find(function (f) { return f.id === +d.fl; }); var r = sendPatrolList(fl); done(null, 'Sent ' + r.sent + ' raid' + (r.sent === 1 ? '' : 's') + (r.skipped ? ', skipped ' + r.skipped + ' (troops busy or missing)' : '')); },
  fauto: function (d, el) { var fl = S.patrolLists.find(function (f) { return f.id === +d.fl; }); fl.auto = el.checked; if (fl.auto) sendPatrolList(fl); scheduleFarm(fl); done(null, fl.auto ? 'Auto-send on: raids go out now and every ' + secsText(farmSecs(fl)) : 'Auto-send off'); },
  feadd: function (d) {
    var fl = S.patrolLists.find(function (f) { return f.id === +d.fl; }), fa = UI.fadd[fl.id] || {};
    var x = parseInt(fa.x, 10), y = parseInt(fa.y, 10), u = {};
    raidUnits().forEach(function (un) { var val = fa[un.id] != null ? fa[un.id] : (fl.def || {})[un.id]; if (+val > 0) u[un.id] = Math.floor(+val); });
    if (isNaN(x) || isNaN(y) || !inMap(x, y)) return done('Enter coordinates on the map');
    if (!sumUnits(u)) return done('Enter troops for this target');
    var t = tileAt(x, y); if (!t || t.t === 'village' || (t.t === 'wild' && t.owner)) return done('Nothing to raid there');
    fl.entries.push({ id: nid(), x: x, y: y, u: u }); done(null, 'Target added');
  },
  fquick: function (d) {
    var v = cur(), fl = S.patrolLists.find(function (f) { return f.id === +d.fl; }), fa = UI.fadd[fl.id] || {}, u = {};
    raidUnits().forEach(function (un) { var val = fa[un.id] != null ? fa[un.id] : (fl.def || {})[un.id]; if (+val > 0) u[un.id] = Math.floor(+val); });
    if (!sumUnits(u)) return done('Type the troops to send per target in the Add target row first');
    var have = {}; fl.entries.forEach(function (e) { have[key(e.x, e.y)] = 1; });
    var c = [];
    for (var k in S.tiles) { var t = S.tiles[k]; if (have[k]) continue; if (d.what === 'inactive' ? t.t === 'inactive' : (t.t === 'wild' && !t.owner)) { var p = k.split(','); c.push({ x: +p[0], y: +p[1], d: dist(v.x, v.y, +p[0], +p[1]) }); } }
    c.sort(function (a, b) { return a.d - b.d; });
    c.slice(0, 10).forEach(function (t) { fl.entries.push({ id: nid(), x: t.x, y: t.y, u: copy(u) }); });
    done(null, 'Added ' + Math.min(10, c.length) + ' targets');
  },
  ovtab: function (d) { UI[d.k] = d.v; render(); },
  ovgo: function (d) { UI.vid = +d.vid; UI.tab = 'fields'; render(); },
  bartertr: function (d) { UI.msg = null; UI.modal = { kind: 'bartertrain', u: d.u, g: !!d.g, n: null, mode: 'auto', prio: null }; renderModal(); },
  bartermax: function () { var m = UI.modal; m.n = barterTrainMax(cur(), m.u, m.g); m.man = null; renderModal(); },
  barterprio: function (d) { var m = UI.modal; m.prio = d.p === 'even' ? null : +d.p; renderModal(); },
  bartermode: function (d) { var m = UI.modal; m.mode = d.m; m.man = d.m === 'manual' ? barterTrainTarget(cur(), m.u, m.g, m.n, m.prio) : null; renderModal(); },
  barterredeem: function () {
    var m = UI.modal, v = cur(), u = UNIT[m.u], mul = m.g ? 3 : 1, target = m.mode === 'manual' ? m.man : barterTrainTarget(v, m.u, m.g, m.n, m.prio);
    for (var r = 0; r < 4; r++) if (target[r] < u.cost[r] * mul * m.n) { UI.msg = 'The ' + RES[r] + ' amount does not cover ' + m.n + ' ' + u.name; UI.msgOk = false; return renderModal(); }
    var why = barterTrade(v, target); if (why) { UI.msg = why; UI.msgOk = false; return renderModal(); }
    why = train(v, m.u, m.n, m.g); UI.modal = null; done(why, 'Exchanged and training ' + m.n + ' ' + u.name);
  },
  feedit: function (d) { UI.feEdit = +d.e || null; render(); },
  feopen: function (d) { var id = +d.e; if (UI.feOpen === id || UI.feEdit === id) { UI.feOpen = null; UI.feEdit = null; } else { UI.feOpen = id; UI.feEdit = null; } render(); },
  fesave: function (d) {
    var fl = S.patrolLists.find(function (f) { return f.id === +d.fl; }), en = fl && fl.entries.find(function (e) { return e.id === +d.e; }); if (!en) return;
    var u = {}; document.querySelectorAll('.feed').forEach(function (el) { var n = Math.floor(+el.value || 0); if (n > 0) u[el.dataset.u] = n; });
    en.u = u; if (en.off && sumUnits(u)) { en.off = false; en.lost = null; } UI.feEdit = null; done(null, sumUnits(u) ? 'Troops updated' : 'Troops cleared: this target will be skipped until you set some');
  },
  fledit: function (d) { UI.modal = { kind: 'fledit', fl: +d.fl }; renderModal(); },
  flsave: function () {
    var fl = S.patrolLists.find(function (f) { return f.id === UI.modal.fl; }); if (!fl) return;
    fl.name = ($('fl-name').value.trim() || fl.name).slice(0, 30);
    var nv = +$('fl-vid').value; if (vById(nv) && nv !== fl.vid) { fl.vid = nv; UI.vid = nv; }
    var def = {}; document.querySelectorAll('.fldef').forEach(function (el) { var n = Math.floor(+el.value || 0); if (n > 0) def[el.dataset.u] = n; });
    fl.def = def; fl.lossOnly = $('fl-loss').checked;
    UI.fadd[fl.id] = {}; UI.modal = null; done(null, 'List saved');
  },
  fldelete: function () { var id = UI.modal.fl; UI.modal = { kind: 'confirm', title: 'Delete this patrol?', text: 'Its targets are removed too. Raids already on the road still come back.', act: 'fdel2', yes: 'Delete list', fl: id }; renderModal(); },
  fdel2: function () { var id = UI.modal.fl; S.patrolLists = S.patrolLists.filter(function (f) { return f.id !== id; }); removeEvents(function (e) { return e.type === 'farm' && e.fl === id; }); UI.modal = null; done(null, 'List deleted'); },
  fetoggle: function (d) { var fl = S.patrolLists.find(function (f) { return f.id === +d.fl; }), en = fl.entries.find(function (e) { return e.id === +d.e; }); en.off = !en.off; if (!en.off) en.lost = null; done(); },
  fedel: function (d) { var fl = S.patrolLists.find(function (f) { return f.id === +d.fl; }); fl.entries = fl.entries.filter(function (e) { return e.id !== +d.e; }); done(); },
  ptp: function (d) { var p = UI.pend || (UI.pend = { str: 0, off: 0, def: 0, res: 0 }), sum = p.str + p.off + p.def + p.res; if (sum < S.champion.free && S.champion.pts[d.k] + p[d.k] < 100) p[d.k]++; render(); },
  ptm: function (d) { var p = UI.pend; if (p && p[d.k] > 0) p[d.k]--; render(); },
  ptreset: function () { UI.pend = null; render(); },
  ptsave: function () { var p = UI.pend || {}, why = null; ['str', 'off', 'def', 'res'].forEach(function (k) { for (var i = 0; i < (p[k] || 0) && !why; i++) why = spendPoint(k); }); UI.pend = null; done(why, 'Attributes saved'); },
  oint: function () { done(useOintment(num('oint')), 'Healed'); },
  cons: function (d) { done(useConsumable(d.k, num('cn-' + d.k) || 1), 'Used ' + CONSUMABLES[d.k].name); },
  eq: function (d) { done(equip(+d.id), 'Equipped'); },
  victory: function () { UI.modal = { kind: 'victory' }; render(); },
  learn: function (d) { done(learnSkill(d.id), 'Skill learned'); },
  uneq: function (d) { done(unequip(d.s)); },
  sell: function (d) { var it = S.champion.bag.find(function (x) { return x.id === +d.id; }), g = it ? itemGold(it) : 0; done(sellItem(+d.id), 'Sold for ' + g + ' gold'); },
  swfill: function () { var m = stashWithdraw(cur(), null), n = m[0] + m[1] + m[2] + m[3]; done(n ? null : 'No room in ' + cur().name, n ? 'Moved ' + fmt(n) + ' into ' + cur().name + (stashTotal() ? '; the rest stays with the champion (storage full)' : '') : null); },
  swmove: function () { var m = stashWithdraw(cur(), [0, 1, 2, 3].map(function (r) { return num('sw-' + r); })), n = m[0] + m[1] + m[2] + m[3]; done(n ? null : 'Nothing moved (enter amounts, or storage is full)', n ? 'Moved ' + fmt(n) + ' into ' + cur().name : null); },
  fpreset: function (d) { var fl = S.patrolLists.find(function (f) { return f.id === +d.fl; }); fl.secs = +d.s; if (fl.auto) scheduleFarm(fl); done(); },
  feuse: function (d) { var fl = S.patrolLists.find(function (f) { return f.id === +d.fl; }), en = fl.entries.find(function (e) { return e.id === +d.e; }); en.u = {}; en.u[d.u] = +d.n; done(null, 'Troops updated'); },
  feuseall: function (d) {
    var v = cur(), fl = S.patrolLists.find(function (f) { return f.id === +d.fl; }), n = 0;
    fl.entries.forEach(function (en) { var p = raidPlan(v, en.x, en.y, d.u); if (p.need != null && p.need !== Infinity) { en.u = {}; en.u[d.u] = p.need; n++; } });
    done(null, 'Updated ' + n + ' target' + (n === 1 ? '' : 's') + (n < fl.entries.length ? '; scout the others first' : ''));
  },
  ohide: function (d, el) { UI.ohide = el.checked; render(); },
  onever: function (d, el) { UI.onever = el.checked; render(); },
  oempty: function (d, el) { UI.oempty = el.checked; render(); },
  oadd: function (d) { var r = addWilds([[+d.x, +d.y]], d.u); done(r.why, r.why ? null : 'Added to ' + r.name); },
  oaddall: function (d) { var r = addWilds(UI.oshown || [], d.u); done(r.why, r.why ? null : 'Added ' + r.n + ' wildlands to ' + r.name); },
  ebdon: function () { var res = [0, 1, 2, 3].map(function (r) { var el = document.querySelector('.ebin[data-r="' + r + '"]'); return el ? +el.value || 0 : 0; }); var why = ebDonate(cur(), UI.ebk || 'rec', res); if (!why) UI.ebres = null; done(why, 'Donated to ' + EBONUS[UI.ebk || 'rec'].name); },
  ebmax: function () { var v = cur(); UI.ebres = v.res.map(function (x) { return Math.floor(x); }); render(); },
  cfsearch: function () { var o = UI.cf; o.x = Math.round(+$('cfx').value || 0); o.y = Math.round(+$('cfy').value || 0); UI.cfres = findCroppers(o); render(); },
  extprot: function () { done(extendProtection(), 'Beginner protection extended by 3 days'); },
  revive: function () { done(championRevive(vById(UI.rvid) || cur()), 'Your champion is being revived'); },
  reviveBarter: function () { var v = vById(UI.rvid) || cur(), why = barterFor(v, reviveCost(v)); done(why || championRevive(v), 'Resources exchanged; your champion is being revived'); },
  adv: function (d) { var a = S.adventures.find(function (x) { return x.id === d.id; }); var w = a ? startAdventure(a) : 'That flier has expired'; if (!w) { UI.flier = null; UI.modal = null; } done(w, 'Your champion took the contract'); },
  flier: function (d) { A.flieropen(d); },
  flierclose: function () { var b = UI.modal && UI.modal.back; UI.flier = null; UI.msg = null; UI.modal = b || null; render(); },
  board: function () { ntOpenHall(); },
  flieropen: function (d) { var b = UI.modal && UI.modal.kind === 'slot' ? UI.modal : null; UI.flier = d.id; UI.msg = null; UI.modal = { kind: 'flier', back: b }; render(); },
  nthelp: function (d, el) { var host = el.closest('.nthost, .card, .modal'), box = host && ntOwn(host, '.nthelp'); if (!box) return; var hd = ntOwn(host, 'h2, h3'), t = ''; if (hd) { var c = hd.cloneNode(true); Array.prototype.forEach.call(c.querySelectorAll('button, small'), function (x) { x.remove(); }); t = c.textContent.trim(); } UI.info = { k: 'nt', html: (t ? '<h2>' + esc(t) + '</h2>' : '') + box.innerHTML }; renderInfo(); },
  ctab: function (d) { UI.ctab = d.t; render(); },
  stype: function (d) { UI.send.type = d.t; render(); },
  rf: function (d) { UI.rep = d.f; UI.openRep = null; render(); },
  openrep: function (d) { openDispatch(+d.id); },
  repback: function () { UI.modal = { kind: 'reports' }; render(); },
  repburn: function (d) { var id = +d.id; S.reports = S.reports.filter(function (x) { return x.id !== id; }); UI.modal = { kind: 'reports' }; done(); },
  repagain: function (d) { var r = S.reports.find(function (x) { return x.id === +d.id; }); if (!r || r.x == null) return; if (r.vid && vById(r.vid)) UI.vid = r.vid; var u = {}; for (var k in (r.att || {}).units) if (r.att.units[k] >= 1) u[k] = Math.floor(r.att.units[k]); UI.send = { x: String(r.x), y: String(r.y), type: r.kind === 'attack' ? 'attack' : 'raid', u: u, champion: !!(r.att && r.att.champion) && championAt(cur().id), cages: 0 }; UI.modal = null; UI.tab = 'musterField'; UI.msg = null; render(); window.scrollTo(0, 0); },
  readall: function () { S.reports.forEach(function (r) { if (repInFilter(r, UI.rep)) r.read = true; }); render(); },
  sallall: function () { var v = cur(); myUnits().forEach(function (u) { if (u.k !== 'settler' && u.k !== 'chief' && v.units[u.id] >= 1) UI.send.u[u.id] = Math.floor(v.units[u.id]); }); render(); },
  fsendlists: function () { var v = cur(), s = 0, k = 0; S.patrolLists.filter(function (f) { return f.vid === v.id; }).forEach(function (fl) { var r = sendPatrolList(fl); s += r.sent; k += r.skipped; }); done(null, 'Sent ' + s + ' raid' + (s === 1 ? '' : 's') + (k ? ', skipped ' + k + ' (troops busy or missing)' : '')); },
  mksave: function () { var amt = [0, 1, 2, 3].map(function (r) { return num('mk-' + r); }); if (!amt.some(function (x) { return x > 0; })) { done('Enter amounts first, then save them'); return; } if (!S.tradePresets) S.tradePresets = []; if (S.tradePresets.length >= 4) S.tradePresets.shift(); S.tradePresets.push(amt); done(null, 'Saved as a one-tap preset'); },
  mkpreset: function (d) { var v = cur(), p = (S.tradePresets || [])[+d.i], to = vById(+$('mk-to').value); if (!p || !to) return; done(sendResources(v, to, p.slice()), 'Merchants are on their way to ' + to.name); },
  mkdel: function (d) { if (S.tradePresets) S.tradePresets.splice(+d.i, 1); done(); },
  awayok: function () { UI.modal = null; renderModal(); },
  clearrep: function () { var f = UI.rep; S.reports = S.reports.filter(function (r) { return !repInFilter(r, f); }); done(); },
  setclassic: function (d, el) { S.settings.classicView = el.checked; done(null, 'Saved'); },
  setraids: function (d, el) { S.settings.barterRaids = el.checked; done(null, 'Saved'); },
  foundspire: function () { var r = foundSpire(cur()); done(r, r ? null : 'The Dawnspire will rise in ' + cur().name + '.'); },
  askend: function () { UI.modal = { kind: 'confirm', title: 'Wake the Ashen Host?', text: 'The Dawnspire can be raised right away and the Ashen Host start attacking your villages every 8 to 16 hours. This cannot be undone.', yes: 'Wake them', act: 'doend' }; renderModal(); },
  doend: function () { UI.modal = null; if (!S.endgame) startEndgame(); done(null, 'The Ashen Host are awake'); },
  asknew: function () { UI.modal = { kind: 'confirm', title: 'Start a new game?', text: 'Your current realm will be deleted from this browser and your account. Copy the save code first if you want to keep it.', yes: 'Delete and start over', act: 'donew' }; renderModal(); },
  donew: function () {
    UI.modal = null; S = null; try { localStorage.removeItem(curKey()); } catch (e) { }
    render();
    // wipe the account save, then reload so the new game always starts on the latest version
    Promise.race([wipeCloud(), new Promise(function (r) { setTimeout(r, 4000); })]).then(function () { try { location.reload(); } catch (e) { } });
  },
  finb: function (d) { done(finishBuild(cur(), +d.q)); },
  finall: function () { done(finishAllBuilds(cur()), 'All constructions finished'); },
  finr: function () { done(finishResearch(cur())); },
  fins: function () { done(finishSmith(cur())); },
  bonus: function (d) { done(buyBonus(+d.r), '+25% ' + RES_NAME[+d.r] + ' for 24 more hours'); },
  wake: function (d) { done(wakeRelic(+d.id), 'The relic is awake'); },
  mead: function () { done(startMead(cur()), 'The mead is flowing'); },
  claimroad: function (d) { var r = claimRoad(+d.i); done(typeof r === 'string' ? r : null, typeof r === 'string' ? null : 'Reward collected' + (r.notes.length ? ': ' + r.notes.join(', ') : '')); },
  claimq: function (d) { var r = claimQuest(cur(), d.id); done(typeof r === 'string' ? r : null, typeof r === 'string' ? null : 'Reward collected' + (r.notes.length ? ': ' + r.notes.join(', ') : '')); },
  chest: function (d) { var r = claimChest(cur(), +d.c); done(typeof r === 'string' ? r : null, typeof r === 'string' ? null : 'Oath sealed' + (r.notes.length ? ': ' + r.notes.join(', ') : '')); },
  qcat: function (d) { UI.qcat = d.c; UI.msg = null; render(); },
  "export": function () { $('savebox').value = saveCode(S); },
  copy: function () { var t = $('savebox'); if (!t.value) t.value = saveCode(S); try { navigator.clipboard.writeText(t.value).then(function () { flash('Copied', true); render(); }, function () { t.select(); }); } catch (e) { t.select(); } },
  "import": function () {
    try { var o = readSaveCode($('savebox').value); if (o === 'edited') { done('This save code was changed by hand, so it cannot be loaded'); return; } if (!o || !o.villages || !o.tiles) throw 0; S = o; afterLoad(); saveLocal(); saveCloud(); UI.tab = 'fields'; done(null, 'Save loaded'); }
    catch (e) { done('That is not a valid save code'); }
  },
  pick: function (d) { pick.people = d.t; renderStart(); },
  begin: function () {
    newGame(pick.people, $('pname').value.trim().slice(0, 24) || 'Commander', $('vname0').value.trim().slice(0, 30) || 'Capital');
    mergeLegacy(loadLegacyLocal()); mergeLegacy(cloud.legacy);
    migrate(); enforceCharter(); leg().games = (leg().games || 0) + 1; UI.vid = S.villages[0].id; UI.tab = 'fields'; UI.booting = false; saveLocal(); saveCloud(); render();
  }
};
function addWilds(list, uid) {
  var v = cur(), sel = $('olist'), fl = sel ? S.patrolLists.find(function (f) { return f.id === +sel.value; }) : null;
  if (!fl) { fl = { id: nid(), vid: v.id, name: 'Wildlands', entries: [], auto: false, secs: 300 }; S.patrolLists.push(fl); }
  UI.olist = fl.id;
  var n = 0;
  list.forEach(function (c) {
    if (fl.entries.some(function (e) { return e.x === c[0] && e.y === c[1]; })) return;
    fl.entries.push({ id: nid(), x: c[0], y: c[1], u: copy(fl.def || {}) }); n++;
  });
  return { n: n, name: fl.name, why: n ? null : 'Nothing new to add' };
}
var CHG = {
  fsecs: function (el) { var fl = S.patrolLists.find(function (f) { return f.id === +el.dataset.fl; }); fl.secs = Math.max(10, Math.floor(+el.value || 60)); if (fl.auto) scheduleFarm(fl); done(); },
  fpu: function (el) { var fl = S.patrolLists.find(function (f) { return f.id === +el.dataset.fl; }); fl.pu = el.value; done(); },
  opu: function (el) { UI.opu = el.value; render(); },
  ofr: function (el) { UI.ofr = +el.value; render(); },
  restype: function (el) { S.champion.resType = el.value === 'all' ? 'all' : +el.value; done(); },
  endpop: function (el) { if (!charter()) { done('Needs the Royal Charter from the Store'); return; } S.settings.endgamePop = Math.max(200, +el.value || 8500); done(null, 'Saved'); },
  ebk: function (el) { UI.ebk = el.value; render(); },
  cf: function (el) { var o = UI.cf, f = el.dataset.f; if (f === 'min') o.min = +el.value; else if (f === 'unocc') o.unocc = el.checked; else o[f] = el.value; },
  rvid: function (el) { UI.rvid = +el.value; render(); },
  bvid: function (el) { UI.bvid = +el.value; UI.flier = null; render(); },
  vtype: function (el) { UI.vt = el.value || null; render(); },
  vsort: function (el) { UI.vsort = el.value; render(); },
  vmin: function (el) { UI.vmin = +el.value || 0; render(); },
  goldmode: function (el) { if (!charter()) { done('Needs the Royal Charter from the Store'); return; } S.settings.goldMode = el.value === 'inf' ? 'inf' : +el.value; done(null, 'Saved'); },
  enddays: function (el) { if (!charter()) { done('Needs the Royal Charter from the Store'); return; } S.settings.endgameDays = Math.max(3, +el.value || 30); done(null, 'Saved'); }
};
// remember which quest rows are open, so a re-render keeps them open
document.addEventListener('toggle', function (ev) { var d = ev.target; if (d && d.dataset && d.dataset.qk) { UI.qopen = UI.qopen || {}; UI.qopen[d.dataset.qk] = d.open; } }, true);
document.addEventListener('click', function (ev) {
  var el = ev.target.closest('[data-act]'); if (!el) return;
  if (UI.noClick && Date.now() - UI.noClick < 300 && el.dataset.act === 'tile') return;
  var a = A[el.dataset.act]; if (!a) return;
  if (el.tagName === 'INPUT' && el.type === 'checkbox') { a(el.dataset, el, ev); return; }
  if (el.dataset.act !== 'backdrop') ev.preventDefault();
  a(el.dataset, el, ev);
});
document.addEventListener('change', function (ev) {
  var el = ev.target;
  if (el.id === 'vsel') { UI.vid = +el.value; UI.mx = null; UI.modal = null; render(); return; }
  if (el.dataset && el.dataset.chg && CHG[el.dataset.chg]) CHG[el.dataset.chg](el);
});
function barterLeft() {
  var v = cur(), have = Math.floor(v.res.reduce(function (a, b) { return a + b; }, 0)), want = 0;
  for (var r = 0; r < 4; r++) want += num('barter-' + r);
  var el = $('barter-left'); if (el) { el.textContent = fmt(have - want); el.style.color = have - want < 0 ? 'var(--red)' : ''; }
}
document.addEventListener('input', function (ev) {
  var el = ev.target;
  if (el.classList.contains('barter')) return barterLeft();
  if ((el.id === 'bartern' || el.id === 'barterslider') && UI.modal && UI.modal.kind === 'bartertrain') {
    var nm = UI.modal; nm.n = Math.max(0, Math.floor(+el.value || 0)); nm.man = null;
    var keep = el.id; renderModal(); var back = $(keep); if (back) { back.focus(); if (keep === 'bartern') { try { back.setSelectionRange(99, 99); } catch (e) { } } }
    return;
  }
  if (el.classList.contains('barterman') && UI.modal && UI.modal.kind === 'bartertrain') {
    var mm = UI.modal; mm.man = mm.man || [0, 0, 0, 0]; mm.man[+el.dataset.r] = Math.max(0, Math.floor(+el.value || 0));
    var tot = Math.floor(cur().res.reduce(function (a, b) { return a + b; }, 0)), sum = mm.man.reduce(function (a, b) { return a + b; }, 0);
    var tp = document.querySelector('.modal p.err, .modal p.muted:last-of-type'); 
    return;
  }
  if (el.classList.contains('sf')) {
    var f = UI.send;
    if (el.id === 'sx') f.x = el.value; else if (el.id === 'sy') f.y = el.value; else if (el.id === 'stype') f.type = el.value;
    else if (el.id === 'schampion') f.champion = el.checked; else if (el.id === 'scages') f.cages = el.value;
    else if (el.dataset.u) f.u[el.dataset.u] = el.value;
    var p = $('spreview'); if (p) p.innerHTML = sendPreview(cur());
  }
  if (el.classList.contains('simf') && UI.sim) {
    if (el.dataset.u) UI.sim.u[el.dataset.u] = el.value; else if (el.dataset.f === 'champion') UI.sim.champion = el.checked; else if (el.dataset.f === 'wall') UI.sim.wall = el.value;
    var so = $('simout'); if (so) so.innerHTML = simResultHtml();
  }
  if (el.classList.contains('fa')) { var fl = el.dataset.fl; UI.fadd[fl] = UI.fadd[fl] || {}; UI.fadd[fl][el.dataset.f] = el.value; }
});
document.addEventListener('change', function (ev) { var el = ev.target; if (el.id === 'schampion' || el.id === 'stype') { var e2 = new Event('input', { bubbles: true }); el.dispatchEvent(e2); } });
document.addEventListener('keydown', function (ev) {
  if (ev.key === 'Escape' && UI.modal) return A.close();
  if (UI.tab !== 'map' || UI.modal || typing()) return;
  var m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key];
  if (!m) return;
  ev.preventDefault(); var st = ev.shiftKey ? 5 : 1;
  UI.mx = Math.max(-MAP_R, Math.min(MAP_R, UI.mx + m[0] * st)); UI.my = Math.max(-MAP_R, Math.min(MAP_R, UI.my + m[1] * st)); render();
});
document.addEventListener('click', function (ev) {
  var c = ev.target.closest && ev.target.closest('#minimap'); if (!c) return;
  var r = c.getBoundingClientRect(), size = 2 * MAP_R + 1;
  UI.mx = Math.round((ev.clientX - r.left) / r.width * size - 0.5) - MAP_R; UI.my = MAP_R - Math.round((ev.clientY - r.top) / r.height * size - 0.5);
  UI.mx = Math.max(-MAP_R, Math.min(MAP_R, UI.mx)); UI.my = Math.max(-MAP_R, Math.min(MAP_R, UI.my)); render();
});
var drag = null;
document.addEventListener('pointerdown', function (ev) { var g = ev.target.closest && ev.target.closest('#mapgrid'); if (!g || ev.button > 0) return; drag = { x: ev.clientX, y: ev.clientY, w: g.getBoundingClientRect().width, moved: false, g: g }; });
document.addEventListener('pointermove', function (ev) {
  if (!drag) return;
  var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
  if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 8) { drag.moved = true; drag.g.classList.add('dragging'); }
  if (drag.moved) drag.g.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
});
document.addEventListener('pointerup', function (ev) {
  if (!drag) return;
  var d0 = drag; drag = null;
  if (!d0.moved) return;
  var cell = d0.w / (UI.mz || 11), tx = Math.round((ev.clientX - d0.x) / cell), ty = Math.round((ev.clientY - d0.y) / cell);
  UI.mx = Math.max(-MAP_R, Math.min(MAP_R, UI.mx - tx)); UI.my = Math.max(-MAP_R, Math.min(MAP_R, UI.my + ty));
  UI.noClick = Date.now(); render();
});

// ---------- Dec 12 quality of life ----------
function incomingCount() { return S ? S.moves.filter(function (m) { return m.owner === 'n'; }).length : 0; }
// time until the storehouse (fullest of timber, clay, iron) and the granary are full: 0 = full now, Infinity = never
function storeFullIn(v) {
  var cap = capacity(v), pr = production(v), wh = Infinity, gr = Infinity;
  for (var r = 0; r < 4; r++) {
    var t = v.res[r] >= cap[r] - 0.5 ? 0 : pr.net[r] > 0 ? (cap[r] - v.res[r]) / pr.net[r] * HOUR : Infinity;
    if (r < 3) wh = Math.min(wh, t); else gr = t;
  }
  return { wh: wh, gr: gr };
}
function shortDur(ms) { var m = Math.max(1, Math.ceil(ms / 60000)); if (m < 60) return m + 'm'; var h = Math.floor(m / 60); return h < 48 ? h + 'h' + (m % 60 ? ' ' + (m % 60) + 'm' : '') : Math.floor(h / 24) + 'd'; }
function fullTxt(ms) { return ms <= 0 ? 'full' : ms === Infinity ? '' : 'full in ' + shortDur(ms); }
function storeFullLine(v, granary) {
  var cap = capacity(v), fi = storeFullIn(v), ms = granary ? fi.gr : fi.wh, pct = 0;
  for (var r = granary ? 3 : 0; r < (granary ? 4 : 3); r++) pct = Math.max(pct, Math.min(100, v.res[r] / cap[r] * 100));
  return '<div class="box"><div class="bar sbar"><i class="' + (pct >= 99 ? 'full' : pct >= 85 ? 'warn' : '') + '" style="width:' + pct + '%"></i></div><small>' + Math.round(pct) + '% full' + (ms <= 0 ? ': <b class="err">new ' + (granary ? 'grain' : 'resources') + ' are being lost</b>' : ms === Infinity ? '' : ': ' + fullTxt(ms)) + '</small></div>';
}
// build queues of every village in one window, opened from the top bar
function modalQueues() {
  var now = Date.now(), h = '<h2>All villages</h2>';
  S.villages.forEach(function (x) {
    var fi = storeFullIn(x), rows = x.queue.slice().sort(function (a, b) { return a.end - b.end; }).map(function (q) { return '<tr><td>' + esc(q.name) + ' → ' + q.lvl + '</td><td class="n">' + (q.start > now ? '<small class="muted">waiting</small> ' : '') + tm(q.end) + '</td></tr>'; });
    var lanes = {}; x.train.forEach(function (q) { var e = q.start + q.each * q.n; if (!lanes[q.lane] || e > lanes[q.lane]) lanes[q.lane] = e; });
    Object.keys(lanes).forEach(function (l) { rows.push('<tr><td class="muted">' + esc(BUILD[l] ? BUILD[l].name : l) + ' training</td><td class="n">' + tm(lanes[l]) + '</td></tr>'); });
    var warn = (fi.wh < HOUR ? ' <span class="pill red">Storehouse ' + fullTxt(fi.wh) + '</span>' : '') + (fi.gr < HOUR ? ' <span class="pill red">Granary ' + fullTxt(fi.gr) + '</span>' : '');
    h += '<div class="box qvil"><button class="small ghost" style="color:var(--ink)" data-act="qswitch" data-vid="' + x.id + '"><b>' + esc(x.name) + '</b></button>' + warn +
      (rows.length ? '<table>' + rows.join('') + '</table>' : '<p class="muted"><small>Nothing is being built.</small></p>') + '</div>';
  });
  return h;
}
// realm settings (this save only), shown on the one Settings screen of the menu
function realmSettingsHtml() {
  var st = S.settings, gm = st.goldMode, lk = charter() ? '' : ' disabled';
  return '<div class="card"><h2>This realm</h2><p class="muted"><small>' + esc(S.player) + ' of the ' + esc(people().name) + '. These settings belong to this save only.' + (charter() ? '' : ' ' + LOCK_ICON + ' Gold income and endgame timing are unlocked with the <b>Royal Charter</b>, a one-time purchase in the <a href="#" data-act="mstore">Store</a>.') + '</small></p>' +
    '<div class="row"><label>Gold income ' + (charter() ? '' : LOCK_ICON) + ' <select data-chg="goldmode"' + lk + '>' + [[1, 'Normal'], [2, 'Double'], [5, 'Five times'], ['inf', 'Unlimited (sandbox)']].map(function (o) { return '<option value="' + o[0] + '"' + (String(gm) === String(o[0]) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label></div>' +
    '<label class="row" style="margin-top:8px"><input type="checkbox" data-act="setclassic"' + (st.classicView ? ' checked' : '') + ' style="min-height:0;width:20px;height:20px"> Classic drawn village and fields (instead of the painted boards)</label>' +
    '<label class="row" style="margin-top:8px"><input type="checkbox" data-act="setraids"' + (st.barterRaids ? ' checked' : '') + ' style="min-height:0;width:20px;height:20px"> Ashen border raids before the endgame (after your protection ends)</label>' +
    '<div class="row" style="margin-top:8px"><label>Wake the Ashen Host at population <input type="number" min="200" step="100" data-chg="endpop" value="' + st.endgamePop + '"' + lk + '></label><label>or on day <input type="number" min="3" data-chg="enddays" value="' + st.endgameDays + '"' + lk + '></label></div>' +
    '</div>';
}
// "enough at 14:32" under costs you cannot pay yet
function affordAt(v, need) {
  var cap = capacity(v), pr = production(v), t = 0;
  for (var r = 0; r < 4; r++) { if (v.res[r] >= need[r]) continue; if (need[r] > cap[r]) return -1; if (!(pr.net[r] > 0)) return Infinity; t = Math.max(t, (need[r] - v.res[r]) / pr.net[r] * HOUR); }
  return t;
}
function affordHtml(v, need) {
  var t = affordAt(v, need); if (!t) return '';
  if (t < 0) return ' <small class="affat err">needs more storage</small>';
  if (t === Infinity) return '';
  return ' <small class="affat" title="Enough resources at this time, at the current production">enough ' + clock(Date.now() + t).replace(/^today, /, 'at ').replace(/^yesterday, /, 'at ') + '</small>';
}
function repInFilter(r, f) {
  if (f === 'all') return r.kind !== 'farm' && r.kind !== 'trade';
  if (f === 'farm') return r.kind === 'farm' || !!r.farm;
  if (f === 'battle') return ['attack', 'raid', 'scout'].indexOf(r.kind) >= 0 && !r.farm;
  if (f === 'def') return r.kind === 'defense';
  if (f === 'trade') return r.kind === 'trade';
  return ['info', 'adventure'].indexOf(r.kind) >= 0;
}
// "while you were away" window shown when the game opens after 5 minutes or more
function modalAway() {
  var a = UI.away || {}, f = a.fresh || [];
  var defs = f.filter(function (r) { return r.kind === 'defense'; }), offs = f.filter(function (r) { return ['attack', 'raid'].indexOf(r.kind) >= 0 && !r.farm; });
  var lost = defs.filter(function (r) { return r.color === 'r'; }).length, lines = [];
  if (a.builds && a.builds.length) lines.push('<li><b>' + a.builds.length + '</b> construction' + (a.builds.length === 1 ? '' : 's') + ' finished<br><small class="muted">' + a.builds.slice(0, 6).map(esc).join(' · ') + (a.builds.length > 6 ? ' …' : '') + '</small></li>');
  if (defs.length) lines.push('<li><b>' + defs.length + '</b> attack' + (defs.length === 1 ? '' : 's') + ' on your villages' + (lost ? ', <span class="err">' + lost + ' got through</span>' : ', all held') + '</li>');
  if (offs.length) lines.push('<li><b>' + offs.length + '</b> of your attacks and raids came back</li>');
  if (a.raids) lines.push('<li><b>' + a.raids + '</b> patrol raids sent, <b>' + fmt(a.loot) + '</b> looted</li>');
  var g = a.gain || [0, 0, 0, 0];
  lines.push('<li>Resources: ' + g.map(function (x, r) { return ic(r) + '<span class="num' + (x < 0 ? ' err' : '') + '">' + (x >= 0 ? '+' : '−') + fmt(Math.abs(x)) + '</span>'; }).join(' ') + '</li>');
  if (f.length) lines.push('<li><b>' + f.length + '</b> new report' + (f.length === 1 ? '' : 's') + ' <button class="small ghost" style="color:var(--ink)" data-act="tab" data-tab="reports">Open</button></li>');
  return '<h2>While you were away</h2><p class="muted">' + dur(a.ms || 0) + '</p><ul class="awayl">' + lines.join('') + '</ul><div class="row"><button data-act="awayok">Continue</button></div>';
}
// Dec 12: what the champion is doing right now, with a countdown when travelling
function championMove() { return S.moves.find(function (m) { return m.owner === 'p' && m.champion; }) || null; }
function championBackAt() { var m = championMove(); if (!m) return 0; return m.type === 'return' ? m.arrive : m.type === 'reinforce' || m.type === 'settle' ? m.arrive : m.arrive + (m.arrive - m.start); }
function championDoing() {
  var h = S.champion, hv = vById(h.vid) || S.villages[0];
  if (!h.alive) return h.reviveEnd ? 'Being revived: ready in ' + tm(h.reviveEnd) : 'Dead: revive the champion below';
  var m = championMove();
  if (!m) return h.status === 'home' ? '<b>Idle</b> at home in ' + esc(hv.name) : 'Staying in ' + esc(hv.name);
  var at = '(' + m.x + ', ' + m.y + ')', tv = S.villages.find(function (x) { return x.x === m.x && x.y === m.y; }), dest = tv ? esc(tv.name) + ' ' + at : at;
  var what = { adventure: 'On a contract at ', raid: 'Raiding ', attack: 'Attacking ', reinforce: 'Riding to reinforce ', settle: 'Riding with settlers to ', return: 'Returning home to ' }[m.type] || 'Travelling to ';
  var back = championBackAt();
  return '<b>' + what + dest + '</b>: arrives in ' + tm(m.arrive) + (m.type !== 'return' && m.type !== 'reinforce' && m.type !== 'settle' ? ', back home in about ' + tm(back) : '');
}
function rememberTrain(v, uid, n, g) { var u = UNIT[uid]; if (!u || !(n > 0)) return; var lane = g ? (u.b === 'barracks' ? 'greatBarracks' : 'greatStable') : u.b; if (!v.lastTrain) v.lastTrain = {}; v.lastTrain[lane] = { u: uid, n: Math.floor(n), g: g ? 1 : 0 }; }
// finished constructions light a badge on Village or Fields, and can send a notification
function onBuildDone(v, q, t) {
  if (!UI.badge) UI.badge = {};
  if (UI.awayBuilds) UI.awayBuilds.push(v.name + ': ' + q.name + ' → ' + q.lvl);
  var tab = q.kind === 'f' || q.kind === 'fc' ? 'fields' : 'village';
  if (UI.tab !== tab || v.id !== UI.vid) UI.badge[tab] = (UI.badge[tab] || 0) + 1;
  if (t > Date.now() - 60000) notifyUser(v.name + ': ' + q.name + ' level ' + q.lvl + ' is ready', 'build');
}
var NW = null; // what notifications have already seen
function watchNotify() {
  if (!S) return;
  var inc = {}; S.moves.forEach(function (m) { if (m.owner === 'n') inc[m.id] = m; });
  var championHome = S.champion.alive && S.champion.status === 'home';
  if (NW && NW.realm === S.created) {
    var fresh = Object.keys(inc).filter(function (k) { return !NW.inc[k]; });
    if (fresh.length) { var m = inc[fresh[0]], tv = vById(m.target); notifyUser((fresh.length > 1 ? fresh.length + ' attacks' : 'An attack') + ' coming at ' + (tv ? tv.name : 'your village') + ', arriving ' + clock(m.arrive), 'attack'); }
    if (championHome && !NW.champion) notifyUser('Your champion is home', 'champion');
  }
  NW = { realm: S.created, inc: inc, champion: championHome };
}
// swipe left or right on the Village or Fields screen to go to the next or previous village
var swipe = null;
document.addEventListener('touchstart', function (ev) {
  swipe = null;
  if (!S || UI.menu || UI.modal || (UI.tab !== 'village' && UI.tab !== 'fields') || S.villages.length < 2 || ev.touches.length !== 1) return;
  if (ev.target.closest && ev.target.closest('input,select,textarea,#drawer,#top,#bnav,.scroll')) return;
  swipe = { x: ev.touches[0].clientX, y: ev.touches[0].clientY, t: Date.now() };
}, { passive: true });
document.addEventListener('touchend', function (ev) {
  if (!swipe) return; var s0 = swipe; swipe = null;
  var t = ev.changedTouches[0], dx = t.clientX - s0.x, dy = t.clientY - s0.y;
  if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 2 || Date.now() - s0.t > 800) return;
  swipeVillage(dx < 0 ? 1 : -1);
}, { passive: true });
function swipeVillage(dir) {
  var i = S.villages.findIndex(function (x) { return x.id === cur().id; }), n = S.villages.length;
  var nv = S.villages[(i + dir + n) % n]; UI.vid = nv.id; UI.mx = null; UI.noClick = Date.now(); flash(nv.name, true); render();
}

// ---------- clock ----------
var lastLocal = 0;
setInterval(function () {
  if (!S || UI.booting) return;
  var n = advance(Date.now());
  var now = Date.now();
  document.querySelectorAll('.tm').forEach(function (el) { el.textContent = dur(+el.dataset.end - now); });
  document.querySelectorAll('.trc').forEach(function (el) { var l = Math.ceil((+el.dataset.until - now) / 1000); if (l <= 0) el.remove(); else el.textContent = 'Cancel ' + l + 's'; });
  watchNotify();
  if (UI.menu) { if (n > 0 && UI.menuPage === 'main') softRender(); } else if (n > 0) softRender(); else updateTop();
  if (now - lastLocal > 10000) { lastLocal = now; saveLocal(); }
  if (cloud.db && now - cloud.last > 60000) saveCloud();
}, 1000);
window.addEventListener('pagehide', function () { if (S) { saveLocal(); saveCloud(); } });
document.addEventListener('visibilitychange', function () { if (document.hidden && S) { saveLocal(); saveCloud(); } if (!document.hidden) checkVersion(); });
// ---------- update check: compare the running build with the published one ----------
var BUILD_V = "2026-12-24-01";
function checkVersion() {
  try {
    fetch('build.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (!j || !j.v || j.v === BUILD_V || $('updbar')) return;
      // show the banner at most once per new version: if a reload did not pick it up, or it was closed, stay quiet
      var seen = null; try { seen = localStorage.getItem('aldvaren-upd-seen'); } catch (e) { }
      if (seen === j.v) return;
      var b = document.createElement('div'); b.id = 'updbar'; b.className = 'updbar';
      b.innerHTML = '<span><b>New version available.</b> Reload to get the latest changes; your game is saved.</span>';
      var mark = function () { try { localStorage.setItem('aldvaren-upd-seen', j.v); } catch (e) { } };
      var btn = document.createElement('button'); btn.textContent = 'Reload';
      btn.onclick = function () {
        mark(); saveLocal(); btn.disabled = true; btn.textContent = 'Loading…';
        // refresh the cached game files first, so the reload really gets the new code
        var files = ['index.html', 'data.js', 'engine.js', 'art.js', 'meta.js', 'ui.js'].map(function (f) { return fetch(f, { cache: 'reload' }).catch(function () { }); });
        var go = function () { try { location.reload(); } catch (e) { } };
        Promise.race([Promise.all(files.concat([saveCloud()])), new Promise(function (r) { setTimeout(r, 4000); })]).then(go);
      };
      var x = document.createElement('button'); x.className = 'ghost'; x.textContent = '×'; x.setAttribute('aria-label', 'Close'); x.style.cssText = 'color:var(--ink);min-width:40px';
      x.onclick = function () { mark(); b.remove(); };
      b.appendChild(btn); b.appendChild(x); document.body.appendChild(b);
    }).catch(function () { });
  } catch (e) { }
}
setTimeout(checkVersion, 15000); setInterval(checkVersion, 5 * 60000);

// ---------- boot ----------
S = loadLocal();
// one-time reset requested by the player: saves from before this version start over
if (S && !S.fresh2) { S = null; try { localStorage.removeItem(curKey()); } catch (e) { } }
var BOOT = window.BOOT || { progress: function () { }, ready: function () { }, fail: function () { } }; // the loading screen in index.html
function bootDone() {
  UI.menu = true; UI.menuPage = 'main'; Object.assign(A, MENU_ACTS); applyPrefs();
  render();
  connectCloud();
  BOOT.ready();
}
if (S) afterLoadSliced(BOOT.progress, bootDone, function (e) { console.error(e); BOOT.fail('Your saved game could not be opened (' + (e && e.message) + '). It is still on this device.'); });
else { UI.booting = false; bootDone(); }
// when hosted on its own (e.g. GitHub Pages) register the offline worker so it installs as an app
try { if (window.top === window && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { }); } catch (e) { }
}
