// Aldvaren: main menu, save slots, settings, music, aesthetics and the platinum store.
// Loaded before ui.js; everything here runs only when called, after the game has started.

// ---------- stored on this device (and copied to the player's account when signed in) ----------
var PREF_KEY = 'aldvaren-prefs', WALLET_KEY = 'aldvaren-wallet', SLOT_KEY = 'aldvaren-slot', SAVE_SLOTS = 3;
function loadJ(k, d) { try { var t = localStorage.getItem(k); return t ? JSON.parse(t) : d; } catch (e) { return d; } }
function saveJ(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
var PREFS = Object.assign({ music: 50, sfx: 60, dayNight: 'auto', anim: 'on', text: 'normal', skin: 'forest', frame: 'wood', notify: 'off' }, loadJ(PREF_KEY, {}));
// phone notifications while the game is in the background (setting, off by default)
function notifyUser(text, tag) {
  try {
    if (PREFS.notify !== 'on' || !('Notification' in window) || Notification.permission !== 'granted' || !document.hidden) return;
    var o = { body: text, icon: 'icon-192.png', tag: 'ald-' + (tag || 'x') + '-' + Date.now() };
    if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(function (r) { r.showNotification('Aldvaren', o); }).catch(function () { new Notification('Aldvaren', o); });
    else new Notification('Aldvaren', o);
  } catch (e) { }
}
var WALLET = Object.assign({ plat: 0, owned: {}, premium: false, at: 0 }, loadJ(WALLET_KEY, {}));
var SLOT = Math.min(SAVE_SLOTS, Math.max(1, +(loadJ(SLOT_KEY, 1)) || 1));
function slotKey(n) { return n > 1 ? 'aldvaren-save-' + n : 'aldvaren-save'; }
// Dec 13: saves moved to the game's own storage names (one-time move of Efraim's test realms)
(function () { try { for (var n = 1; n <= 3; n++) { var old = n > 1 ? 'dominion-solo-v1-' + n : 'dominion-solo-v1', t = localStorage.getItem(old); if (t && !localStorage.getItem(slotKey(n))) localStorage.setItem(slotKey(n), t); if (t) localStorage.removeItem(old); } localStorage.removeItem('dominion-upd-seen'); } catch (e) { } })();
function curKey() { return slotKey(SLOT); }
function slotSfx(n) { return n > 1 ? '-s' + n : ''; }
function savePrefs() { saveJ(PREF_KEY, PREFS); applyPrefs(); }
function saveWallet() { WALLET.at = Date.now(); saveJ(WALLET_KEY, WALLET); try { if (cloud.db && cloud.uid) cloud.db.doc('data/users/' + cloud.uid + '/wallet').set({ d: JSON.stringify(WALLET) }); } catch (e) { } }
function mergeWallet(w) { // newest copy wins; anything bought on either copy stays owned
  if (!w || typeof w.plat !== 'number') return;
  var owned = Object.assign({}, w.owned || {}, WALLET.owned);
  if ((w.at || 0) > (WALLET.at || 0)) { WALLET.plat = w.plat; WALLET.premium = !!w.premium || WALLET.premium; WALLET.at = w.at; }
  WALLET.owned = owned; saveJ(WALLET_KEY, WALLET);
}

// ---------- settings ----------
// a setting marked premium needs the one-time Royal Charter from the store; none are locked yet
var SETTINGS = [
  { id: 'music', name: 'Music', kind: 'range' },
  { id: 'sfx', name: 'Sound effects', kind: 'range' },
  { id: 'dayNight', name: 'Day and night', kind: 'pick', opts: [['auto', 'Real time'], ['day', 'Always day']] },
  { id: 'anim', name: 'Animations (embers, torches, glow)', kind: 'pick', opts: [['on', 'On'], ['off', 'Off']] },
  { id: 'text', name: 'Text size', kind: 'pick', opts: [['normal', 'Normal'], ['large', 'Large']] },
  { id: 'notify', name: 'Notifications', kind: 'pick', opts: [['off', 'Off'], ['on', 'On']] }
];
function settingLocked(s) { return s.premium && !WALLET.premium; }
function applyPrefs() {
  var b = document.body; if (!b) return;
  b.dataset.anim = PREFS.anim; b.dataset.text = PREFS.text; b.dataset.skin = PREFS.skin; b.dataset.frame = PREFS.frame;
  if (typeof applyDayPhase === 'function') applyDayPhase();
  musicVolume();
}

// ---------- aesthetics: interface skins and champion portrait frames ----------
var LOOKS = [
  { id: 'forest', kind: 'skin', name: 'Greenwood', d: 'Forest ground, crimson and gold.', price: 0 },
  { id: 'ember', kind: 'skin', name: 'Ember and Stone', d: 'Charcoal ground with ember-orange trim.', price: 0 },
  { id: 'stone', kind: 'skin', name: 'Grey Keep', d: 'Slate stone and silver.', price: 0 },
  { id: 'royal', kind: 'skin', name: 'Royal Purple', d: 'Velvet purple and bright gold for a crowned ruler.', price: 150 },
  { id: 'ashen', kind: 'skin', name: 'Ashen Throne', d: 'Ash-grey ground and smouldering embers.', price: 200 },
  { id: 'wood', kind: 'frame', name: 'Oak frame', d: 'Plain carved oak.', price: 0 },
  { id: 'silver', kind: 'frame', name: 'Silver frame', d: 'Polished silver.', price: 0 },
  { id: 'gold', kind: 'frame', name: 'Gold frame', d: 'Gilded with a soft shine.', price: 80 },
  { id: 'emberf', kind: 'frame', name: 'Ember frame', d: 'A frame that glows like a forge.', price: 120 }
];
function lookOwned(l) { return !l.price || !!WALLET.owned[l.id]; }

// ---------- store: priced in platinum; platinum is bought with real money once the game is on the Play Store ----------
var PLAT_PACKS = [{ n: 100, price: '€0.99' }, { n: 550, price: '€4.99' }, { n: 1200, price: '€9.99' }];
var STORE_EXTRA = []; // convenience items, added later
var CHARTER_PRICE = 300, SLOT_PRICE = 50;
var LOCK_ICON = '<svg class="ic lockic" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-label="Locked"><rect x="2" y="0" width="4" height="1" fill="#5a5e66"/><rect x="1" y="1" width="1" height="3" fill="#5a5e66"/><rect x="6" y="1" width="1" height="3" fill="#5a5e66"/><rect x="0" y="3" width="8" height="5" fill="#c9971f"/><rect x="3" y="5" width="2" height="2" fill="#2b1d12"/></svg>';
// the Royal Charter: a one-time unlock for the realm settings (gold income, endgame timing)
function charter() { return !!WALLET.premium; }
function enforceCharter() { if (!S || charter()) return; var st = S.settings; st.goldMode = 1; st.endgamePop = 8500; st.endgameDays = 30; st.artPop = 2000; st.artDays = 10; }
// save slots: slot 1 is free, slots 2 and 3 are bought; a slot that already holds a realm stays open
function slotOpen(n) { return n === 1 || !!WALLET.owned['slot' + n] || !!slotInfo(n); }
function nextLockedSlot() { for (var n = 2; n <= SAVE_SLOTS; n++) if (!slotOpen(n)) return n; return 0; }
// save codes carry a seal, so a code changed by hand is refused
function sealOf(t) { var h1 = 0x811c9dc5, h2 = 0x1b873593; for (var i = 0; i < t.length; i++) { var c = t.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 ^ c, 2246822507) >>> 0; h2 = (h2 ^ (h2 >>> 13)) >>> 0; } return h1.toString(36) + h2.toString(36); }
function saveCode(s) { var j = JSON.stringify(s); return 'ALD1.' + btoa(unescape(encodeURIComponent(j))) + '.' + sealOf('aldvaren|' + j); }
function readSaveCode(code) { code = String(code || '').trim(); var p = code.split('.'); if (p[0] !== 'ALD1' || p.length !== 3) return code.charAt(0) === '{' ? 'edited' : null; var j = decodeURIComponent(escape(atob(p[1]))); if (sealOf('aldvaren|' + j) !== p[2]) return 'edited'; return JSON.parse(j); }
// how much of a delivery or refund would not fit into a village's storage
function overflowOf(v, amt, incoming) {
  var cap = capacity(v), have = v.res.slice();
  if (incoming) S.moves.forEach(function (mv) { if (mv.type === 'trade' && mv.to === v.id && mv.res) for (var r = 0; r < 4; r++) have[r] += mv.res[r]; });
  var lost = 0; for (var r2 = 0; r2 < 4; r2++) lost += Math.max(0, (amt[r2] || 0) - Math.max(0, cap[r2] - have[r2]));
  return Math.floor(lost);
}
// the storehouse and granary level a cost needs
function storeLevelFor(n) { for (var l = 0; l < STORE_CAP.length; l++) if (STORE_CAP[l] >= n) return l; return -1; }
function storageNeed(v, cost) {
  var cap = capacity(v), wh = Math.max(cost[0], cost[1], cost[2]), gr = cost[3];
  var part = function (name, need, have) { var l = storeLevelFor(need); var txt = l < 0 ? fmt(need) + ' (a Great ' + name + ': needs the Stonewright\'s Codex relic, or a Dawnspire village)' : 'level ' + l; return '<span class="' + (have >= need ? 'ok' : 'err') + '">' + name + ' ' + txt + (have >= need ? ' ✓' : '') + '</span>'; };
  return '<p class="stneed"><small>Storage needed: ' + part('Storehouse', wh, cap[0]) + ' · ' + part('Granary', gr, cap[3]) + '</small></p>';
}
// ---------- player profile: the skill tree lives here and counts in every realm ----------
function profLegacy() { if (S) return leg(); var a = loadLegacyLocal(), b2 = cloud.legacy; var L = a && b2 ? (b2.earned > a.earned ? b2 : a) : (a || b2 || { earned: 0, skills: {} }); if (!L.skills) L.skills = {}; if (a && b2) { var lo = L.lore || {}; [a.lore, b2.lore].forEach(function (o) { for (var k in (o || {})) lo[k] = lo[k] || o[k]; }); if (Object.keys(lo).length) L.lore = lo; } return L; }
function withLegacy(fn) { // run skill code even when no realm is open
  if (S) return fn();
  var L = profLegacy(); S = { legacy: L }; try { return fn(); } finally { S = null; saveJ(LEGACY_KEY, L); }
}
function skillSummary() {
  var free = skillPointsFree();
  return '<div class="card"><h2>Skills <small class="muted">kept in every game</small></h2><p>Your champion earns a skill point at level ' + SKILL_START + ' and every ' + SKILL_EVERY + ' levels after (' + skillPointsEarned() + ' earned, <b>' + free + ' free</b>). Skills are chosen in your <b>Profile</b> and work in every realm.</p><button data-act="mprofile">Open Profile' + (free ? ' (' + free + ' to spend)' : '') + '</button></div>';
}
var PAYMENTS_OPEN = false;
function devMode() { try { return /[?&]dev=1/.test(location.search); } catch (e) { return false; } }

// ---------- music: original chiptune, played with the browser's own synthesiser ----------
// each part is one note per eighth: a note (A4, C#5), '-' holds the last note, '.' is a rest; '|' only marks bars
var TRACKS = {
  menu: { bpm: 92, parts: [
    { w: 'square', v: .05, n: 'A4 - - B4 C5 - E5 - | F5 - E5 D5 C5 - A4 - | G4 - C5 - E5 - G5 - | F5 E5 D5 - B4 - - - | A4 - C5 - E5 - A5 - | G5 F5 E5 - D5 - C5 - | B4 - D5 - G5 - F5 E5 | E5 - - - G#4 - - -' },
    { w: 'triangle', v: .16, n: 'A2 - A2 - E3 - A2 - | F2 - F2 - C3 - F2 - | C3 - C3 - G2 - C3 - | G2 - G2 - D3 - G2 - | A2 - A2 - E3 - A2 - | F2 - F2 - C3 - F2 - | G2 - G2 - D3 - G2 - | E2 - E2 - B2 - E2 -' },
    { w: 'square', v: .018, n: 'A3 C4 E4 C4 A3 C4 E4 C4 | F3 A3 C4 A3 F3 A3 C4 A3 | C4 E4 G4 E4 C4 E4 G4 E4 | G3 B3 D4 B3 G3 B3 D4 B3 | A3 C4 E4 C4 A3 C4 E4 C4 | F3 A3 C4 A3 F3 A3 C4 A3 | G3 B3 D4 B3 G3 B3 D4 B3 | E3 G#3 B3 G#3 E3 G#3 B3 G#3' }] },
  day: { bpm: 104, parts: [
    { w: 'square', v: .045, n: 'D5 - B4 - G4 - B4 D5 | E5 - - D5 C5 - E5 - | D5 - A4 - F#4 - A4 - | G4 - - - B4 - D5 - | E5 - G5 - F#5 E5 D5 - | C5 - E5 - D5 C5 B4 - | A4 - B4 - C5 - A4 - | G4 - - - - - . .' },
    { w: 'triangle', v: .16, n: 'G2 - - - D3 - - - | C3 - - - G2 - - - | D3 - - - A2 - - - | G2 - - - D3 - - - | E2 - - - B2 - - - | C3 - - - G2 - - - | D3 - - - A2 - - - | G2 - - - D3 - G2 -' },
    { w: 'square', v: .016, n: 'G3 B3 D4 B3 G3 B3 D4 B3 | C4 E4 G4 E4 C4 E4 G4 E4 | D4 F#4 A4 F#4 D4 F#4 A4 F#4 | G3 B3 D4 B3 G3 B3 D4 B3 | E3 G3 B3 G3 E3 G3 B3 G3 | C4 E4 G4 E4 C4 E4 G4 E4 | D4 F#4 A4 F#4 D4 F#4 A4 F#4 | G3 B3 D4 B3 G3 . . .' }] },
  night: { bpm: 70, parts: [
    { w: 'triangle', v: .12, n: 'A4 - - - F4 - D4 - | F4 - - - D4 - A#3 - | C5 - - - A4 - F4 - | E4 - - - G4 - - - | D5 - - - A4 - F4 - | G4 - A#4 - D5 - - - | C#5 - - - E4 - A4 - | D4 - - - - - - -' },
    { w: 'triangle', v: .12, n: 'D2 - - - - - - - | A#1 - - - - - - - | F2 - - - - - - - | C2 - - - - - - - | D2 - - - - - - - | G1 - - - - - - - | A1 - - - - - - - | D2 - - - - - - -' },
    { w: 'sine', v: .05, n: 'D4 . F4 . A4 . F4 . | A#3 . D4 . F4 . D4 . | F4 . A4 . C5 . A4 . | C4 . E4 . G4 . E4 . | D4 . F4 . A4 . F4 . | G3 . A#3 . D4 . A#3 . | A3 . C#4 . E4 . C#4 . | D4 . F4 . A4 . . .' }] },
  ashen: { bpm: 120, parts: [
    { w: 'square', v: .045, n: 'E4 - - E4 G4 - F4 E4 | F4 - A4 - C5 - B4 A4 | G4 - - - E4 - - - | D4 - F#4 - A4 - G4 F#4 | E5 - D5 - B4 - G4 - | A4 - C5 - F5 - E5 - | D5 - B4 - G4 - B4 D5 | C5 - - - B4 - - -' },
    { w: 'triangle', v: .17, n: 'E2 E2 E2 E2 E2 E2 E2 E2 | F2 F2 F2 F2 F2 F2 F2 F2 | E2 E2 E2 E2 E2 E2 E2 E2 | D2 D2 D2 D2 D2 D2 D2 D2 | E2 E2 E2 E2 E2 E2 E2 E2 | F2 F2 F2 F2 F2 F2 F2 F2 | G2 G2 G2 G2 G2 G2 G2 G2 | F2 F2 F2 F2 B1 B1 B1 B1' }] }
};
var MUS = { ctx: null, music: null, sfx: null, cur: null, want: null, step: 0, next: 0, timer: null, ev: {} };
function noteHz(n) { var m = /^([A-G])(#?)(\d)$/.exec(n); if (!m) return 0; var i = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] ? 1 : 0) + (+m[3] + 1) * 12; return 440 * Math.pow(2, (i - 69) / 12); }
function parseTrack(t) { // turn each part into a list of {step, hz, len}
  if (t.ev) return t.ev;
  t.len = 0;
  t.ev = t.parts.map(function (p) {
    var toks = p.n.split(/\s+/).filter(function (x) { return x && x !== '|'; }), out = [], last = null;
    toks.forEach(function (tk, i) { if (tk === '-') { if (last) last.len++; } else if (tk === '.') last = null; else { last = { step: i, hz: noteHz(tk), len: 1 }; out.push(last); } });
    t.len = Math.max(t.len, toks.length);
    return { w: p.w, v: p.v, ev: out };
  });
  return t.ev;
}
function audioInit() {
  if (MUS.ctx) { if (MUS.ctx.state === 'suspended') MUS.ctx.resume(); return; }
  var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  try {
    MUS.ctx = new AC(); MUS.music = MUS.ctx.createGain(); MUS.sfx = MUS.ctx.createGain();
    MUS.music.connect(MUS.ctx.destination); MUS.sfx.connect(MUS.ctx.destination);
    musicVolume(); MUS.timer = setInterval(musicTick, 60); musicUpdate();
  } catch (e) { MUS.ctx = null; }
}
function musicVolume() {
  if (!MUS.ctx) return;
  MUS.music.gain.setTargetAtTime(Math.pow(PREFS.music / 100, 1.6) * 0.9, MUS.ctx.currentTime, 0.1);
  MUS.sfx.gain.setTargetAtTime(Math.pow(PREFS.sfx / 100, 1.6) * 0.9, MUS.ctx.currentTime, 0.05);
}
function tone(dest, w, hz, t, dur, vol) {
  var c = MUS.ctx, o = c.createOscillator(), g = c.createGain();
  o.type = w; o.frequency.setValueAtTime(hz, t);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.setValueAtTime(vol, t + Math.max(0.02, dur * 0.7)); g.gain.linearRampToValueAtTime(0, t + dur * 0.97);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
function musicTick() {
  var c = MUS.ctx; if (!c || !MUS.cur || c.state !== 'running') return;
  var t = TRACKS[MUS.cur], ev = parseTrack(t), st = 60 / t.bpm / 2;
  if (MUS.next < c.currentTime) MUS.next = c.currentTime + 0.05;
  while (MUS.next < c.currentTime + 0.25) {
    ev.forEach(function (p) { p.ev.forEach(function (e) { if (e.step === MUS.step && e.hz) tone(MUS.music, p.w, e.hz, MUS.next, e.len * st, p.v); }); });
    MUS.next += st; MUS.step++;
    if (MUS.step >= t.len) { MUS.step = 0; if (MUS.want !== MUS.cur) { MUS.cur = MUS.want; return; } } // change tune at the end of a loop
  }
}
function wantedTrack() {
  if (UI.menu || !S) return 'menu';
  if (S.endgame && !S.won) return 'ashen';
  var ph = document.body.dataset.time; return ph === 'night' || ph === 'dusk' ? 'night' : 'day';
}
function musicUpdate() {
  MUS.want = wantedTrack();
  if (!MUS.cur) { MUS.cur = MUS.want; MUS.step = 0; }
  if ((MUS.cur === 'menu') !== (MUS.want === 'menu')) { MUS.cur = MUS.want; MUS.step = 0; } // entering or leaving the menu changes the tune at once
}
function sfx(kind) {
  if (!MUS.ctx || MUS.ctx.state !== 'running' || !PREFS.sfx) return;
  var t = MUS.ctx.currentTime + 0.005;
  if (kind === 'click') { tone(MUS.sfx, 'square', 660, t, 0.04, 0.06); tone(MUS.sfx, 'square', 990, t + 0.03, 0.04, 0.05); }
  else if (kind === 'chime') { [784, 988, 1175].forEach(function (f, i) { tone(MUS.sfx, 'triangle', f, t + i * 0.07, 0.18, 0.12); }); }
  else if (kind === 'coin') { tone(MUS.sfx, 'square', 988, t, 0.06, 0.06); tone(MUS.sfx, 'square', 1319, t + 0.06, 0.12, 0.06); }
}
// browsers only allow sound after the player touches the page
['pointerdown', 'keydown'].forEach(function (k) { document.addEventListener(k, function () { audioInit(); }, true); });
document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('button,.tile,.plot,.slot')) sfx('click'); }, true);

// ---------- save slots ----------
function slotInfo(n) {
  var s = null; try { var t = localStorage.getItem(slotKey(n)); s = t ? renameSave(JSON.parse(t)) : null; } catch (e) { s = null; }
  if (!s || !s.fresh2 || !s.villages) return null;
  return { player: s.player, people: s.people, villages: s.villages.length, level: s.champion ? s.champion.level : 0, day: Math.floor(((s.savedAt || s.now) - s.created) / 86400000) + 1, at: s.savedAt || s.now, won: !!s.won };
}
function useSlot(n) { // leave the current realm saved and open slot n (empty slots go to the people choice)
  if (S) saveLocal();
  SLOT = n; saveJ(SLOT_KEY, n); cloud.slot = null;
  S = loadLocal(); if (S && !S.fresh2) S = null;
  if (S) afterLoad(); else UI.booting = false;
  if (cloud.db && cloud.uid) {
    loadCloud().then(function (remote) {
      if (SLOT !== n || !remote || !remote.fresh2) return;
      if (!S || (remote.savedAt || 0) > (S.savedAt || 0)) { S = remote; afterLoad(); render(); }
    }).catch(function () { });
  }
}
function wipeSlot(n) {
  try { localStorage.removeItem(slotKey(n)); } catch (e) { }
  if (cloud.db && cloud.uid) { try { cloud.db.doc('data/users/' + cloud.uid + slotSfx(n) + '/meta').delete(); } catch (e) { } }
  if (n === SLOT) S = null;
}

// ---------- main menu screens ----------
function menuChamps() {
  return '<div class="mchamps">' + ['highmarch', 'stoneborn', 'eldwood'].map(function (t) { return '<div class="mchamp">' + ART.champion(t).replace('%CLS%', 'champion-pic') + '<small>' + esc(PEOPLES[t].name.replace(/^The /, '')) + '</small></div>'; }).join('') + '</div>';
}
function menuBack() { return '<button class="ghost mback" data-act="mpage" data-p="main">‹ Back</button>'; }
function platPill() { return '<span class="pill platpill" title="Platinum">' + platIcon() + ' ' + fmt(WALLET.plat) + '</span>'; }
function platIcon() { return '<svg class="ic" viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="0" width="4" height="1" fill="#e8ecf2"/><rect x="1" y="1" width="6" height="1" fill="#c8d0dc"/><rect x="0" y="2" width="8" height="3" fill="#a8b4c4"/><rect x="1" y="5" width="6" height="1" fill="#8a96a8"/><rect x="2" y="6" width="4" height="1" fill="#6a7688"/><rect x="2" y="2" width="2" height="1" fill="#fff"/></svg>'; }
function renderMenu() {
  document.body.dataset.menu = '1';
  $('top').innerHTML = ''; $('bnav').innerHTML = ''; if ($('side')) $('side').innerHTML = ''; if ($('sheet')) $('sheet').innerHTML = '';
  var p = UI.menuPage || 'main', h = '';
  if (p === 'main') {
    var info = slotInfo(SLOT);
    h = '<div class="mkey"><img src="img/key-art.webp" alt="Aldvaren: The Defiance" draggable="false"></div>' +
      '<div class="mbtns">' +
      (S ? '<button data-act="mcontinue">Continue<small>' + esc(S.player) + ' · ' + esc(PEOPLES[S.people].name) + (info ? ' · day ' + info.day : '') + '</small></button>' : '') +
      '<button data-act="mpage" data-p="new"' + (S ? ' class="ghost"' : '') + '>New game</button>' +
      '<button class="ghost" data-act="mpage" data-p="load">Load game</button>' +
      '<button class="ghost" data-act="mpage" data-p="profile">Profile' + (withLegacy(skillPointsFree) ? ' <span class="mbadge">' + withLegacy(skillPointsFree) + '</span>' : '') + '</button>' +
      '<button class="ghost" data-act="mpage" data-p="settings">Settings</button>' +
      '<button class="ghost" data-act="mpage" data-p="looks">Aesthetics</button>' +
      '<button class="ghost" data-act="mpage" data-p="store"><span>Store ' + platIcon() + '</span></button></div>' +
      '<p class="mfoot">Build ' + esc(BUILD_V) + ' · saved on this device' + (cloud.db ? ' and your account' : '') + '</p>';
  } else if (p === 'new' || p === 'load') {
    h = menuBack() + '<div class="card"><h2>' + (p === 'new' ? 'New game' : 'Load game') + '</h2><p class="muted">' + (p === 'new' ? 'Pick a slot for your new realm. Starting in a used slot replaces that realm.' : 'Pick a realm to play. Each realm keeps running while you are away and catches up when you open it.') + ' Your champion\'s skills are shared by every slot.</p><div class="slots">';
    for (var n = 1; n <= SAVE_SLOTS; n++) {
      var si = slotInfo(n);
      h += '<div class="mslot' + (n === SLOT && S ? ' on' : '') + '"><div><b>Slot ' + n + '</b>' + (si ? ' ' + ART.emblem(si.people, 'emb') + '<br><small>' + esc(si.player) + ' of ' + esc(PEOPLES[si.people] ? PEOPLES[si.people].name.replace(/^The /, 'the ') : '') + ' · ' + si.villages + (si.villages === 1 ? ' village' : ' villages') + ' · champion level ' + si.level + ' · day ' + si.day + (si.won ? ' · Dawnspire raised' : '') + '<br>Last played ' + ago(si.at) + '</small>' : '<br><small class="muted">' + (slotOpen(n) ? 'Empty' : 'Locked: unlock for ' + SLOT_PRICE + ' platinum') + '</small>') + '</div><div class="row">' +
        (!slotOpen(n) ? '<button class="ghost" data-act="mbuyslot" data-n="' + n + '">' + LOCK_ICON + ' Unlock ' + platIcon() + ' ' + SLOT_PRICE + '</button>' :
        p === 'load' ? (si ? '<button data-act="mplay" data-n="' + n + '">Play</button><button class="ghost" data-act="mdel" data-n="' + n + '">Delete</button>' : '') :
          '<button data-act="mnew" data-n="' + n + '"' + (si ? ' class="red"' : '') + '>' + (si ? 'Replace' : 'Start here') + '</button>') + '</div></div>';
    }
    h += '</div></div>';
  } else if (p === 'settings') {
    h = menuBack() + '<div class="card"><h2>Settings</h2><table class="mset">' + SETTINGS.map(function (s) {
      var lock = settingLocked(s), ctl;
      if (s.kind === 'range') ctl = '<input type="range" min="0" max="100" step="5" value="' + PREFS[s.id] + '" data-pref="' + s.id + '"' + (lock ? ' disabled' : '') + ' aria-label="' + esc(s.name) + '"> <small class="num" id="pv-' + s.id + '">' + PREFS[s.id] + '%</small>';
      else ctl = '<div class="row">' + s.opts.map(function (o) { return '<button class="small ghost' + (PREFS[s.id] === o[0] ? ' on' : '') + '" data-act="mpref" data-id="' + s.id + '" data-v="' + o[0] + '"' + (lock ? ' disabled' : '') + '>' + esc(o[1]) + '</button>'; }).join('') + '</div>';
      return '<tr><td>' + esc(s.name) + (lock ? ' <small class="muted">(Royal Charter)</small>' : '') + '</td><td>' + ctl + '</td></tr>';
    }).join('') + '</table><p class="muted"><small>Music and sounds start after your first tap, as browsers require.' + (PREFS.notify === 'on' && 'Notification' in window && Notification.permission === 'denied' ? ' Notifications are blocked for this site: allow them in your browser settings.' : PREFS.notify === 'on' ? ' Notifications (construction ready, attack coming, champion home) come while the game is open in the background.' : ' Notifications tell you when a construction is ready, an attack is coming or your champion is home.') + '</small></p></div>' + (S && typeof realmSettingsHtml === 'function' ? realmSettingsHtml() : '') + msgHtml();
  } else if (p === 'looks') {
    var grid = function (kind) {
      return '<div class="looks">' + LOOKS.filter(function (l) { return l.kind === kind; }).map(function (l) {
        var on = PREFS[kind] === (l.id === 'emberf' ? 'ember' : l.id), own = lookOwned(l);
        return '<div class="look' + (on ? ' on' : '') + '"><div class="lsw ' + kind + '-' + l.id + '"></div><b>' + esc(l.name) + '</b><small>' + esc(l.d) + '</small>' +
          (on ? '<small class="ok">In use</small>' : own ? '<button class="small" data-act="mlook" data-id="' + l.id + '">Use</button>' : '<button class="small ghost" data-act="mpage" data-p="store">' + platIcon() + ' ' + l.price + '</button>') + '</div>';
      }).join('') + '</div>';
    };
    h = menuBack() + '<div class="card"><h2>Aesthetics</h2><h3>Interface</h3>' + grid('skin') + '<h3>Champion portrait frame</h3>' + grid('frame') + '</div>';
  } else if (p === 'profile') {
    var L = profLegacy(), name = S ? S.player : (slotInfo(SLOT) || {}).player || 'Commander';
    h = menuBack() + '<div class="card"><h2>Profile</h2><div class="row" style="gap:12px;align-items:center;flex-wrap:nowrap">' + ART.champion(S ? S.people : 'eldwood').replace('%CLS%', 'champion-mini') + '<div><b>' + esc(name) + '</b><br><small>Realms founded: ' + fmt(L.games || 0) + ' · Dawnspires raised: ' + fmt(L.wins || 0) + ' · Skill points: ' + fmt(L.earned || 0) + '</small></div></div></div>' +
      withLegacy(function () { return skillTree().replace(/data-act="learn"/g, 'data-act="mlearn"'); }) + msgHtml();
  } else if (p === 'store') {
    h = menuBack() + '<div class="card"><div class="row" style="justify-content:space-between"><h2>Store</h2>' + platPill() + '</div>' +
      '<h3>Platinum</h3><p class="muted"><small>Bought with real money, spent here. Purchases open when Aldvaren is on Google Play.</small></p><div class="looks">' +
      PLAT_PACKS.map(function (k) { return '<div class="look"><div class="lsw platsw">' + platIcon() + '</div><b>' + fmt(k.n) + ' platinum</b><small>' + k.price + '</small><button class="small" data-act="mbuyplat" data-n="' + k.n + '"' + (PAYMENTS_OPEN ? '' : ' disabled') + '>' + (PAYMENTS_OPEN ? 'Buy' : 'Coming soon') + '</button></div>'; }).join('') + '</div>' +
      (devMode() ? '<p style="margin:4px 0"><button class="small ghost" data-act="mtestplat">+500 test platinum</button></p>' : '') +
      '<h3>Unlocks</h3><div class="looks">' +
      '<div class="look"><div class="lsw platsw">' + LOCK_ICON + '</div><b>Royal Charter</b><small>One-time unlock of the realm settings: gold income (double, five times, unlimited) and when the Ashen Host wake and the relics appear.</small>' + (charter() ? '<small class="ok">Owned</small>' : '<button class="small" data-act="mbuycharter"' + (WALLET.plat < CHARTER_PRICE ? ' disabled' : '') + '>' + platIcon() + ' ' + CHARTER_PRICE + '</button>') + '</div>' +
      '<div class="look"><div class="lsw platsw">' + LOCK_ICON + '</div><b>Extra save slot</b><small>Play up to 3 realms side by side. Slot 1 is free; each extra slot is ' + SLOT_PRICE + ' platinum.</small>' + (nextLockedSlot() ? '<button class="small" data-act="mbuyslot" data-n="' + nextLockedSlot() + '"' + (WALLET.plat < SLOT_PRICE ? ' disabled' : '') + '>' + platIcon() + ' ' + SLOT_PRICE + '</button>' : '<small class="ok">All slots owned</small>') + '</div></div>' +
      '<h3>Looks</h3><div class="looks">' + LOOKS.filter(function (l) { return l.price; }).map(function (l) {
        var own = lookOwned(l);
        return '<div class="look"><div class="lsw ' + l.kind + '-' + l.id + '"></div><b>' + esc(l.name) + '</b><small>' + esc(l.d) + '</small>' + (own ? '<small class="ok">Owned</small>' : '<button class="small" data-act="mbuy" data-id="' + l.id + '"' + (WALLET.plat < l.price ? ' disabled' : '') + '>' + platIcon() + ' ' + l.price + '</button>') + '</div>';
      }).join('') + '</div>' +
      (STORE_EXTRA.length ? '' : '<h3>Helpers</h3><p class="muted"><small>More items are on the way.</small></p>') + msgHtml() + '</div>';
  }
  $('main').innerHTML = '<div class="menu menu-' + p + '">' + (p === 'main' ? ambience(14) : '') + h + '</div>';
  $('modal').innerHTML = ''; renderModal();
  if (typeof fitMain === 'function') fitMain();
  musicUpdate();
}
function openMenu(page) { if (S) saveLocal(); UI.menu = true; UI.menuPage = page || 'main'; UI.modal = null; UI.more = false; UI.msg = null; render(); window.scrollTo(0, 0); }
var MENU_ACTS = {
  mopen: function () { openMenu(); },
  mstore: function () { openMenu('store'); },
  mprofile: function () { openMenu('profile'); },
  mlearn: function (d) { var why = withLegacy(function () { return learnSkill(d.id); }); if (S) saveLocal(); if (why) flash(why); else { flash(null); sfx('chime'); } if (S) soonCloud(); render(); },
  mbuycharter: function () { if (charter()) return; if (WALLET.plat < CHARTER_PRICE) { flash('Not enough platinum'); render(); return; } WALLET.plat -= CHARTER_PRICE; WALLET.premium = true; saveWallet(); sfx('coin'); flash('The Royal Charter is yours. Realm settings are unlocked in Settings.', true); render(); },
  mbuyslot: function (d) { var n = +d.n; if (slotOpen(n)) return; if (WALLET.plat < SLOT_PRICE) { flash('Needs ' + SLOT_PRICE + ' platinum. Platinum opens with the Play Store version.'); UI.menuPage = 'store'; render(); return; } WALLET.plat -= SLOT_PRICE; WALLET.owned['slot' + n] = true; saveWallet(); sfx('coin'); flash('Save slot ' + n + ' unlocked.', true); render(); },
  mpage: function (d) { UI.menuPage = d.p; UI.msg = null; render(); window.scrollTo(0, 0); },
  mcontinue: function () { UI.menu = false; UI.tab = UI.tab || 'fields'; render(); musicUpdate(); },
  mplay: function (d) { useSlot(+d.n); UI.menu = false; if (S) UI.tab = 'fields'; render(); musicUpdate(); },
  mnew: function (d) {
    var n = +d.n; if (!slotOpen(n)) return MENU_ACTS.mbuyslot(d);
    if (slotInfo(n)) { UI.modal = { kind: 'confirm', title: 'Replace slot ' + n + '?', text: 'The realm in this slot will be deleted from this device and your account. Your champion\'s skills are kept.', yes: 'Replace it', act: 'mnewok', n: n }; renderModal(); return; }
    MENU_ACTS.mnewgo(n);
  },
  mnewok: function () { var n = UI.modal && UI.modal.n; UI.modal = null; wipeSlot(n); MENU_ACTS.mnewgo(n); },
  mnewgo: function (n) { if (S) saveLocal(); SLOT = n; saveJ(SLOT_KEY, n); cloud.slot = null; S = null; UI.menu = false; UI.booting = false; render(); window.scrollTo(0, 0); },
  mdel: function (d) { UI.modal = { kind: 'confirm', title: 'Delete slot ' + d.n + '?', text: 'This realm will be deleted from this device and your account. This cannot be undone. Your champion\'s skills are kept.', yes: 'Delete', act: 'mdelok', n: +d.n }; renderModal(); },
  mdelok: function () { var n = UI.modal && UI.modal.n; UI.modal = null; wipeSlot(n); render(); },
  mpref: function (d) { PREFS[d.id] = d.v; savePrefs(); if (d.id === 'notify' && d.v === 'on' && 'Notification' in window && Notification.permission === 'default') { try { Notification.requestPermission().then(function () { render(); }); } catch (e) { } } render(); },
  msettings: function () { openMenu('settings'); },
  mlook: function (d) { var l = LOOKS.find(function (x) { return x.id === d.id; }); if (!l || !lookOwned(l)) return; PREFS[l.kind] = l.id === 'emberf' ? 'ember' : l.id; savePrefs(); render(); },
  mbuy: function (d) {
    var l = LOOKS.find(function (x) { return x.id === d.id; }); if (!l || lookOwned(l)) return;
    if (WALLET.plat < l.price) { flash('Not enough platinum'); render(); return; }
    WALLET.plat -= l.price; WALLET.owned[l.id] = true; saveWallet(); sfx('coin'); flash(l.name + ' is yours. Use it in Aesthetics.', true); render();
  },
  mbuyplat: function () { flash('Platinum purchases open with the Play Store version.'); render(); },
  mtestplat: function () { if (!devMode()) return; WALLET.plat += 500; saveWallet(); sfx('coin'); render(); }
};
document.addEventListener('input', function (ev) {
  var el = ev.target; if (!el.dataset || !el.dataset.pref) return;
  PREFS[el.dataset.pref] = +el.value; var pv = document.getElementById('pv-' + el.dataset.pref); if (pv) pv.textContent = el.value + '%';
  saveJ(PREF_KEY, PREFS); musicVolume();
});
document.addEventListener('change', function (ev) { var el = ev.target; if (el.dataset && el.dataset.pref && el.dataset.pref === 'sfx') sfx('chime'); });
