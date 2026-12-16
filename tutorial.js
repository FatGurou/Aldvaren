// ===== Tutorial (build 2026-12-12): optional, skippable, pick any topic =====
// Efraim: the tutorial is optional; the player opens it when they like and picks the topic to see.
// Opens from: the "?" button in the top bar, Menu > Tutorial, More > Tutorial, and a one-time ask on a new game.
// Each topic is 2 to 4 short steps: a small bubble and a pulsing outline on what to look at. Nothing covers the screen.
// Ticks for seen topics are kept on this device (localStorage 'aldvaren-tutorial'), not in the save.
var TUT_KEY = 'aldvaren-tutorial';
var TUT = { on: null, step: 0, list: false, ask: false };
function tutSeen() { try { return JSON.parse(localStorage.getItem(TUT_KEY)) || {}; } catch (e) { return {}; } }
function tutMark(id) { var s = tutSeen(); s[id] = 1; try { localStorage.setItem(TUT_KEY, JSON.stringify(s)); } catch (e) { } }
function tutGo(tab) { UI.modal = null; UI.more = false; UI.info = null; if (UI.tab !== tab) { UI.tab = tab; if (UI.scrollPos) UI.scrollPos['t:' + tab] = 0; } }
function tutClick(sel) { var e = document.querySelector(sel); if (e) e.click(); }
// a step: tab to show, sel = what to outline (first visible match of a comma list), t = the text,
// pre = run once when the step opens, tap = the step moves on by itself when the outlined thing is tapped
var TUT_TOPICS = [
  { id: 'fields', name: 'Fields and building', d: 'Upgrade fields, the build queue', steps: [
    { tab: 'fields', sel: '[data-act=field]', tap: 1, t: 'Your 18 patches ring the village. You choose what each one becomes: Woodcutter, Clay Pit, Iron Mine or Grain Field. Tap a patch to open it.' },
    { tab: 'fields', pre: function () { if (!UI.modal) tutClick('[data-act=field]'); }, sel: '#modal [data-act=up], #modal [data-act=fbuild]', tap: 1, t: 'On an empty patch, pick a type to build. On a built one, upgrade it to make more every hour. You can change a patch to another type later, and it keeps its level.' },
    { tab: 'fields', pre: function () { UI.modal = null; }, sel: '.fpatch.held', t: 'Kobolds hold most of your patches. Tap one and send your champion or some troops to clear it: their hoard and Honour are yours, then the patch is free to build on.' },
    { tab: 'fields', sel: '#drawerTab, .grid .card', t: 'Village info shows what is being built, your production and your troops. You can build 1 thing at a time at first.' }
  ] },
  { id: 'res', name: 'Resources', d: 'Top bar, storage, free grain', steps: [
    { tab: 'fields', pre: function () { UI.topOpen = true; }, sel: '.resbar .res', all: 1, t: 'Timber, clay, iron and grain you have now. The small number under each is what you make per hour.' },
    { tab: 'fields', pre: function () { UI.topOpen = true; }, sel: '.resbar .store:not(.free), .resbar .res .bar', all: 1, t: 'Storage: the bar shows how full it is. The Storehouse holds timber, clay and iron; the Granary holds grain. Anything over the limit is lost, so build them up.' },
    { tab: 'fields', pre: function () { UI.topOpen = true; }, sel: '.resbar .store.free, .resbar .res[title*=rain]', t: 'Free grain is grain made minus what people and troops eat. Keep it above zero or troops starve.' },
    { tab: 'fields', pre: function () { UI.topOpen = false; }, sel: '.thandle', t: 'Tap this arrow to show or hide the full bar any time.' }
  ] },
  { id: 'village', name: 'Village buildings', d: 'What to build first', steps: [
    { tab: 'village', sel: '.vslot.empty', t: 'Empty sites: tap one to choose a new building.' },
    { tab: 'village', sel: '.vslot[title^="Great Hall"]', t: 'The Great Hall makes every building go up faster. Raise it early.' },
    { tab: 'village', sel: '.vslot.muster', t: 'The Muster Field is where your troops gather and march out from.' },
    { tab: 'village', sel: '', t: 'A good start: Storehouse, Granary, Great Hall to 3, then a Barracks. The Road guide in Quests lists the best order.' }
  ] },
  { id: 'quests', name: 'Quests and the Road guide', d: 'Collect rewards, champion\'s resources', steps: [
    { tab: 'quests', sel: '.chests, .dbar', t: 'Oaths of the day: small daily tasks. Fill the bar to seal chests for rewards.' },
    { tab: 'quests', sel: '[data-act=qcat][data-c=Guide], [data-act=qcat]', t: 'The quest book. Guide is your road to a second village: the best build order, with a reward for each step.' },
    { tab: 'quests', sel: '[data-act=claimroad], [data-act=claimq], .qlist, .road', t: 'Finished steps show Claim. Tap it to collect.' },
    { tab: 'quests', sel: '.card.stash', t: 'Resource rewards go to your champion\'s resources, so full storage never wastes them. Move them into a village when you have room.' }
  ] },
  { id: 'champion', name: 'Champion', d: 'Attributes, items, health', steps: [
    { tab: 'champion', pre: function () { UI.ctab = 'gear'; }, sel: '.ntchamp', t: 'Your champion. He gains experience from battles, contracts and quests, and each level gives full health and 4 points.' },
    { tab: 'champion', pre: function () { UI.ctab = 'points'; }, sel: '[data-act=ptp]', t: 'Spend points here: Might makes him fight better, Command helps troops with him, Influence speeds up training where he stays, Stewardship adds resources.' },
    { tab: 'champion', pre: function () { UI.ctab = 'gear'; }, sel: '.eqgrid', t: 'Equip the items he finds. Better gear, stronger champion.' }
  ] },
  { id: 'contracts', name: 'Contracts', d: 'Notice Board, fliers, hordes', steps: [
    { tab: 'village', pre: function () { UI.flier = null; var s = ntHallSlot(); UI.modal = s == null ? null : { kind: 'slot', s: s }; }, sel: '.ntboard .ntfl:not(.empty):not(.lockd), .ntboard', tap: 1, t: 'The Notice Board hangs in your Great Hall, one for the whole realm. The glow shows the rarity. New fliers get pinned over time; Common, Rare, Epic, Legendary and Dawnspire, better as your champion levels up. Tap a flier to read it.' },
    { tab: 'village', pre: function () { if (!UI.flier) { var f = ctEmpire()[0]; if (f) UI.flier = f.id; } UI.modal = UI.flier ? { kind: 'flier' } : null; }, sel: '.ntflo .ntflog, .ntflo', t: 'Each flier shows the danger, where it is, the travel time and the reward. Your champion must be home in this village to take it.' },
    { tab: 'village', pre: function () { if (!UI.flier) { var f = ctEmpire()[0]; if (f) UI.flier = f.id; } UI.modal = UI.flier ? { kind: 'flier' } : null; }, sel: '.ntflo [data-act=adv]', t: 'Take the contract and he rides out. He comes back with the reward and experience, even from a hard fight.' },
    { tab: 'village', pre: function () { UI.flier = null; }, sel: '', t: 'Contracts pay Honour, resources, troops, items or experience. Leave a monster hunt too long and the monsters march on your village as a horde.' }
  ] },
  { id: 'troops', name: 'Troops', d: 'Train and send them out', steps: [
    { tab: 'village', sel: '.vslot[title^="Barracks"], .vslot.empty', t: 'Build a Barracks, then tap it to train foot soldiers. Stables and the Siege Yard come later.' },
    { tab: 'musterField', sel: '.grid .card', t: 'The Muster Field: pick troops, a target and a mission (attack, raid, scout or reinforce).' },
    { tab: 'musterField', sel: '', t: 'Troops eat grain every hour, so grow your grain fields as your army grows.' }
  ] },
  { id: 'raid', name: 'Raiding and Patrols', d: 'Steal resources, on a timer', steps: [
    { tab: 'map', sel: '.tile.k-inactive, .tile.k-wild', t: 'Quiet villages and wildlands make good raid targets. Raids bring back what your troops can carry.' },
    { tab: 'farm', sel: '[data-act=newlist]', t: 'A Patrol is a saved list of raid targets. Send them all with one tap, or turn on auto-send.' }
  ] },
  { id: 'map', name: 'Map and wildlands', d: 'Find your way around', steps: [
    { tab: 'map', sel: '.tile.cur', t: 'This is your village. Drag the map to look around.' },
    { tab: 'map', sel: '.tile.k-wild', tap: 1, t: 'Wildlands: monsters live here. Beat them for loot and Honour, then build an outpost on a cleared one near a village for extra production. Tap one to look.' },
    { tab: 'map', sel: '[data-act=mfilt]', t: 'Filters show only what you are looking for.' }
  ] },
  { id: 'renown', name: 'Honour and a second village', d: 'Grow into a kingdom', steps: [
    { tab: 'champion', pre: function () { UI.ctab = 'honour'; }, sel: '.card.honour', t: 'Honour comes from quests, daily oaths, contracts and every monster or Ashen soldier you kill. You spend it on a Charter for each new village.' },
    { tab: 'map', sel: '.tile.cur', t: 'Pick an empty valley on the map and tap Claim this land. Your champion must clear it first (it shows on the Notice Board in your Great Hall).' },
    { tab: 'musterField', sel: '', t: 'Then build a Manor to level 10, train a settler wagon and send it to the claimed land. The Charter is paid when the village is founded.' }
  ] },
  { id: 'morale', name: 'Feasts and morale', d: 'Keep your relics awake', steps: [
    { tab: 'champion', pre: function () { UI.ctab = 'honour'; }, sel: '.card.honour .mbar', t: 'Realm morale rests at 100. Only feasts in a Moot Hall push it higher, up to 200. Losing fights against hordes or the Ashen lowers it.' },
    { tab: 'champion', pre: function () { UI.ctab = 'honour'; }, sel: '.card.honour', t: 'Relics only work while morale is above 150, so feast often once you have them. You get a warning an hour before it drops under 150.' }
  ] },
  { id: 'relics', name: 'Relics and the Dawnspire', d: 'The endgame', steps: [
    { tab: 'relicsTab', sel: '#main .card', t: 'Crown Relics are found in parts on Legendary contracts. 1 part is Small, 2 Great, 3 Unique. Put them in a Relic Vault (level 10, 15, 20).' },
    { tab: 'relicsTab', sel: '', t: 'To win, raise the Dawnspire to 100 in one of your villages once the Ashen wake. Each Dawn Shard from Dawnspire contracts opens 10 levels.' }
  ] }
];
function tutTopics() { return TUT_TOPICS.filter(function (t) { return !t.need || t.need(); }); }
function tutStart(id) {
  var t = TUT_TOPICS.find(function (x) { return x.id === id; }); if (!t || !t.steps.length) return;
  TUT.on = t; TUT.list = false; TUT.ask = false; tutStep(0);
}
function tutStep(i) {
  var t = TUT.on; if (!t) return;
  if (i >= t.steps.length) { tutMark(t.id); TUT.on = null; UI.topOpen = false; TUT.list = true; render(); return; }
  TUT.step = i; var s = t.steps[i];
  if (s.tab) tutGo(s.tab);
  render();
  if (s.pre) { s.pre(); render(); }
}
function tutStop() { if (TUT.on) tutMark(TUT.on.id); TUT.on = null; TUT.list = false; TUT.ask = false; UI.topOpen = false; document.querySelectorAll('.tut-hl').forEach(function (e) { e.classList.remove('tut-hl'); }); render(); }
function tutPhone() { var bn = document.getElementById('bnav'); return !!(bn && bn.offsetHeight && getComputedStyle(bn).position === 'fixed'); }
function tutTarget(sel) {
  if (!sel) return null;
  var all = document.querySelectorAll(sel);
  for (var i = 0; i < all.length; i++) { var r = all[i].getBoundingClientRect(); if (r.width && r.height) return all[i]; }
  return null;
}
// drawn after every render: the outline, the bubble, the topic list or the new-game ask
function tutDraw() {
  document.querySelectorAll('.tut-hl').forEach(function (e) { e.classList.remove('tut-hl'); });
  var box = document.getElementById('tutb');
  if (!box) { box = document.createElement('div'); box.id = 'tutb'; document.body.appendChild(box); }
  if (UI.menu || !S) { box.innerHTML = ''; box.className = ''; return; }
  var h = '', cls = 'tutbox';
  if (TUT.on) {
    var t = TUT.on, s = t.steps[TUT.step], el = tutTarget(s.sel), last = TUT.step === t.steps.length - 1;
    if (el && s.all) document.querySelectorAll(s.sel).forEach(function (e) { if (e.getBoundingClientRect().width) e.classList.add('tut-hl'); });
    if (el) { el.classList.add('tut-hl'); var r = el.getBoundingClientRect(); if (r.top < 0 || r.bottom > window.innerHeight) el.scrollIntoView({ block: 'center' }); }
    h = '<div class="tutin" role="dialog" aria-label="Tutorial"><div class="tuthead"><b>' + esc(t.name) + '</b><small>' + (TUT.step + 1) + ' / ' + t.steps.length + '</small><button class="tutx" data-act="tutclose" aria-label="Close tutorial">✕</button></div>' +
      '<p>' + s.t + '</p><div class="tutbtns">' + (TUT.step ? '<button class="small ghost" data-act="tutback">‹ Back</button>' : '<button class="small ghost" data-act="tutlist">Topics</button>') +
      '<button class="small" data-act="tutnext">' + (last ? 'Done' : s.tap ? 'Skip ›' : 'Next ›') + '</button></div></div>';
  } else if (TUT.list) {
    var seen = tutSeen();
    h = '<div class="tutin tutlist" role="dialog" aria-label="Tutorial topics"><div class="tuthead"><b>Tutorial</b><small>pick any topic</small><button class="tutx" data-act="tutclose" aria-label="Close tutorial">✕</button></div>' +
      tutTopics().map(function (t) { return '<button class="tutrow" data-act="tutopen" data-id="' + t.id + '"><span class="tutok">' + (seen[t.id] ? '✓' : '') + '</span><span><b>' + esc(t.name) + '</b><small>' + esc(t.d) + '</small></span><span>›</span></button>'; }).join('') + '</div>';
    cls += ' mid';
  } else if (S.tutAsk) {
    h = '<div class="tutin" role="dialog" aria-label="Tutorial"><div class="tuthead"><b>New to Aldvaren?</b><button class="tutx" data-act="tutno" aria-label="No thanks">✕</button></div>' +
      '<p>Want a quick tour? Pick only the topics you like. Find it again any time under <b>More › Tutorial</b>.</p><div class="tutbtns"><button class="small ghost" data-act="tutno">No thanks</button><button class="small" data-act="tutyes">Show me</button></div></div>';
  }
  box.className = h ? cls : '';
  box.innerHTML = h;
  var phone = tutPhone();
  if (h) {
    var bn = document.getElementById('bnav'), bh = phone ? bn.offsetHeight : 0, tp = document.getElementById('top');
    box.style.bottom = (bh + 8) + 'px'; box.style.top = '';
    // keep the bubble away from what it points at: move it to the top when the target sits behind it
    var hl = document.querySelector('.tut-hl');
    if (hl && TUT.on) {
      var tr = hl.getBoundingClientRect(), br = box.getBoundingClientRect();
      if (tr.bottom > br.top - 4 && tr.top < br.bottom) { var top = (tp ? tp.getBoundingClientRect().bottom : 0) + 8; if (top + br.height < tr.top - 4 || tr.top > window.innerHeight / 2) { box.style.bottom = 'auto'; box.style.top = Math.max(4, Math.min(top, tr.top - br.height - 8)) + 'px'; } }
    }
  }
  // the "?" button in the top bar
  // phones: the top strip is already full, so it sits in the open realm bar next to gold, population and renown (and under More)
  var narrow = window.innerWidth < 600, host = narrow ? document.querySelector('#top .stats-top') : document.querySelector('#top .tstrip');
  if (host && !host.querySelector('.tutq')) { var q = document.createElement('button'); q.className = 'tutq'; q.dataset.act = 'tutlist'; q.title = 'Tutorial'; q.setAttribute('aria-label', 'Tutorial'); q.textContent = '?'; host.insertBefore(q, narrow ? null : host.querySelector('#alerts')); }
  // Tutorial in the More sheet
  var grid = document.querySelector('#sheet .sheetgrid');
  if (grid && !grid.querySelector('[data-act=tutlist]')) { var b = document.createElement('button'); b.className = 'sbtn'; b.dataset.act = 'tutlist'; b.innerHTML = '<span class="tutqi">?</span><span>Tutorial</span>'; grid.appendChild(b); }
}
// Menu > Tutorial (only with a realm open, since topics point at the game screens)
function tutMenu() {
  if (!UI.menu || (UI.menuPage || 'main') !== 'main' || !S) return;
  var m = document.querySelector('#main .mbtns'); if (!m || m.querySelector('[data-act=tutmenu]')) return;
  var b = document.createElement('button'); b.className = 'ghost'; b.dataset.act = 'tutmenu'; b.textContent = 'Tutorial';
  var set = m.querySelector('[data-p=settings]'); m.insertBefore(b, set || null);
}
// styles live here so the tutorial is one file
(function () {
  var st = document.createElement('style');
  st.textContent =
    '#tutb{position:fixed;left:50%;transform:translateX(-50%);width:min(344px,calc(100vw - 16px));z-index:60;pointer-events:none}' +
    
    '#tutb.mid .tutin{max-height:min(70vh,520px);overflow:auto}' +
    '.tutin{pointer-events:auto;background:#1a120a;color:#efe1bb;border:2px solid var(--gold,#c9971f);box-shadow:3px 3px 0 #000a;border-radius:4px;padding:8px 10px;font-size:13px;line-height:1.35}' +
    '.tutin p{margin:4px 0 8px;color:#efe1bb}' +
    '.tuthead{display:flex;align-items:center;gap:8px}.tuthead b{font-family:Silkscreen,monospace;font-size:13px;color:var(--gold2,#e8c25a)}.tuthead small{opacity:.7;flex:1}' +
    '.tutx{margin-left:auto;background:none;border:0;color:#efe1bb;font-size:16px;padding:2px 6px;min-width:0;box-shadow:none}' +
    '.tutbtns{display:flex;justify-content:space-between;gap:8px}.tutbtns .ghost{color:#efe1bb}' +
    '#tutb .tutrow{display:flex;align-items:center;gap:8px;width:100%;min-height:0;text-align:left;margin:3px 0;padding:4px 8px;font-size:13px;line-height:1.2}' +
    '#tutb .tutrow span:nth-child(2){flex:1;display:flex;flex-direction:column}#tutb .tutrow small{opacity:.8;font-size:10px}.tutok{width:12px;color:#9be37f;font-weight:bold}' +
    '.tutq{min-width:0;width:26px;height:26px;padding:0;border-radius:50%;background:var(--gold,#c9971f);color:#1a120a;font-weight:bold;font-size:15px;line-height:1;flex:0 0 auto;border:2px solid #1a120a;box-shadow:none}' +
    '.tutqi{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:var(--gold,#c9971f);color:#1a120a;font-weight:bold}' +
    '.tut-hl{outline:3px solid #ffd75a!important;outline-offset:2px;animation:tutpulse 1.1s ease-in-out infinite;position:relative;z-index:5}' +
    '@keyframes tutpulse{0%,100%{outline-color:#ffd75a;box-shadow:0 0 0 0 #ffd75a99}50%{outline-color:#fff3b0;box-shadow:0 0 0 6px #ffd75a00}}' +
    '@media (prefers-reduced-motion:reduce){.tut-hl{animation:none}}';
  document.head.appendChild(st);
})();
// hooks: draw after every redraw, ask once on a new game, move on when the outlined thing is tapped
(function () {
  // ui.js lives in a block, so its own render() calls can't be wrapped from here: watch the screen areas it redraws instead
  var due = false, redraw = function () { if (due) return; due = true; requestAnimationFrame(function () { due = false; try { tutDraw(); tutMenu(); } catch (e) { } }); };
  var mo = new MutationObserver(redraw);
  ['main', 'modal', 'sheet', 'top', 'bnav'].forEach(function (id) { var e = document.getElementById(id); if (e) mo.observe(e, { childList: true }); });
  mo.observe(document.body, { childList: true });
  var ng = newGame; newGame = function () { var x = ng.apply(this, arguments); try { S.tutAsk = 1; } catch (e) { } return x; };
  document.addEventListener('click', function (ev) {
    if (!TUT.on) return; var s = TUT.on.steps[TUT.step]; if (!s || !s.tap) return;
    var el = document.querySelector('.tut-hl'); if (el && el.contains(ev.target)) { var i = TUT.step; setTimeout(function () { if (TUT.on && TUT.step === i) { TUT.step = i + 1; if (TUT.step >= TUT.on.steps.length) tutStep(TUT.step); else tutDraw(); var n = TUT.on && TUT.on.steps[TUT.step]; if (n && n.pre) { n.pre(); render(); } } }, 60); }
  }, true);
  A.tutlist = function () { TUT.on = null; TUT.list = true; TUT.ask = false; UI.more = false; UI.modal = null; UI.topOpen = false; if (S) S.tutAsk = 0; render(); };
  A.tutopen = function (d) { tutStart(d.id); };
  A.tutnext = function () { tutStep(TUT.step + 1); };
  A.tutback = function () { tutStep(Math.max(0, TUT.step - 1)); };
  A.tutclose = function () { tutStop(); };
  A.tutyes = function () { S.tutAsk = 0; saveLocal(); A.tutlist(); };
  A.tutno = function () { S.tutAsk = 0; saveLocal(); render(); flash('The tutorial is under More › Tutorial whenever you want it.', true); render(); };
  A.tutmenu = function () { if (A.mcontinue) A.mcontinue(); else UI.menu = false; A.tutlist(); };
  try { if (UI.menu || S) render(); } catch (e) { }
})();
