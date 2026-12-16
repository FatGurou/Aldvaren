// ===== Aldvaren: Age of Crowns — pixel art (buildings, units, monsters, fields, map, icons) =====
// Everything is drawn on small pixel grids and rendered as crisp SVG rectangles.
var ART = (function () {
  function sh(hex, amt) { // lighten (+) or darken (-) a hex colour
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255;
    var f = function (c) { return Math.max(0, Math.min(255, Math.round(amt > 0 ? c + (255 - c) * amt : c * (1 + amt)))); };
    return '#' + ((1 << 24) + (f(r) << 16) + (f(g) << 8) + f(b)).toString(16).slice(1);
  }
  // ---------- palette ----------
  var P = {
    k: '#2b1d12', D: '#5a3a22', w: '#8a5a2b', W: '#c08a4a', p: '#f3e6c4', s: '#d8c08a', S: '#b89a5a',
    g: '#3f6f2a', G: '#6fa13a', L: '#9cc95a', x: '#5a5e66', X: '#8a9098', Y: '#c4c9cf',
    c: '#8a3e22', C: '#c0623a', e: '#e08a5a', y: '#9a7a1a', Q: '#d8b030', q: '#f2d870',
    b: '#2e5f8a', B: '#4f93c4', l: '#8cc4e8', r: '#a8322a', R: '#d84a3a', u: '#2f5fa8', U: '#5a8ad8',
    n: '#3f8a3a', N: '#6ab84a', o: '#e0b030', O: '#ffe070', v: '#6a3a8a', V: '#9a6ac0',
    f: '#e8b088', F: '#b07850', h: '#3a2418', m: '#f4f4f0', a: '#6b6f76', A: '#a0a4aa', t: '#2c5a24', T: '#3f7f2e', z: '#1a1a1a', Z: '#3a3a40'
  };
  // ---------- grid canvas ----------
  function Grid(w, h) { this.w = w; this.h = h; this.p = new Array(w * h); this.sh = []; }
  Grid.prototype.set = function (x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h && c) this.p[y * this.w + x] = c; };
  Grid.prototype.get = function (x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.p[y * this.w + x] : undefined; };
  Grid.prototype.rect = function (x, y, w, h, c) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) this.set(x + i, y + j, c); return this; };
  Grid.prototype.hline = function (x, y, w, c) { return this.rect(x, y, w, 1, c); };
  Grid.prototype.vline = function (x, y, h, c) { return this.rect(x, y, 1, h, c); };
  Grid.prototype.line = function (x0, y0, x1, y1, c) { var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (var i = 0; i <= n; i++) this.set(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); return this; };
  Grid.prototype.disc = function (cx, cy, rx, ry, c) { for (var y = -ry; y <= ry; y++) for (var x = -rx; x <= rx; x++) if ((x * x) / (rx * rx + .5) + (y * y) / (ry * ry + .5) <= 1) this.set(cx + x, cy + y, c); return this; };
  // draw a string sprite; letters are palette keys, '#' = the given colour, '.' = empty
  Grid.prototype.spr = function (x, y, rows, col, pal) {
    pal = pal || P;
    for (var j = 0; j < rows.length; j++) for (var i = 0; i < rows[j].length; i++) {
      var ch = rows[j][i]; if (ch === '.' || ch === ' ') continue;
      this.set(x + i, y + j, ch === '#' ? col : (pal[ch] || ch));
    }
    return this;
  };
  // dark outline around everything drawn so far
  Grid.prototype.outline = function (c) {
    c = c || P.k; var add = [];
    for (var y = 0; y < this.h; y++) for (var x = 0; x < this.w; x++) {
      if (this.get(x, y)) continue;
      if (this.get(x - 1, y) || this.get(x + 1, y) || this.get(x, y - 1) || this.get(x, y + 1)) add.push([x, y]);
    }
    for (var i = 0; i < add.length; i++) this.set(add[i][0], add[i][1], c);
    return this;
  };
  Grid.prototype.shadow = function (cx, cy, rx, ry) { this.sh.push([cx, cy, rx, ry]); return this; };
  Grid.prototype.body = function () {
    var s = '';
    for (var k = 0; k < this.sh.length; k++) { var q = this.sh[k]; for (var y = -q[3]; y <= q[3]; y++) { var hw = Math.floor(q[2] * Math.sqrt(Math.max(0, 1 - (y * y) / ((q[3] + .5) * (q[3] + .5))))); if (hw > 0) s += '<rect x="' + (q[0] - hw) + '" y="' + (q[1] + y) + '" width="' + (hw * 2) + '" height="1" fill="#00000033"/>'; } }
    for (var y2 = 0; y2 < this.h; y2++) {
      var x = 0;
      while (x < this.w) {
        var c = this.p[y2 * this.w + x];
        if (!c) { x++; continue; }
        var x0 = x; while (x < this.w && this.p[y2 * this.w + x] === c) x++;
        s += '<rect x="' + x0 + '" y="' + y2 + '" width="' + (x - x0) + '" height="1" fill="' + c + '"/>';
      }
    }
    return s;
  };
  Grid.prototype.svg = function (cls, extra) { return '<svg class="' + cls + '" viewBox="0 0 ' + this.w + ' ' + this.h + '" shape-rendering="crispEdges" aria-hidden="true"' + (extra || '') + '>' + this.body() + '</svg>'; };
  Grid.prototype.symbol = function (id) { return '<symbol id="' + id + '" viewBox="0 0 ' + this.w + ' ' + this.h + '" shape-rendering="crispEdges">' + this.body() + '</symbol>'; };

  // ---------- 8x8 glyphs (one colour, outlined later) ----------
  var GL = {
    hammer: ['######..', '######..', '..##....', '..##....', '..##....', '..##....', '..##....', '........'],
    crate: ['#######.', '#.#.#.#.', '##...##.', '#.#.#.#.', '#..#..#.', '#.#.#.#.', '#######.', '........'],
    wheat: ['.#.#.#..', '###.###.', '.#####..', '..###...', '...#....', '...#....', '..###...', '........'],
    coin: ['..###...', '.#####..', '##.#.##.', '##.#.##.', '##...##.', '.#####..', '..###...', '........'],
    sword: ['......#.', '.....##.', '....##..', '...##...', '#.##....', '.##.....', '#.#.....', '........'],
    scroll: ['.######.', '#......#', '.#....#.', '.#.##.#.', '.#....#.', '.#.##.#.', '#......#', '.######.'],
    anvil: ['........', '#######.', '.######.', '..###...', '..###...', '.#####..', '.#####..', '........'],
    horse: ['....##..', '...####.', '..####..', '.#####..', '######..', '#.#..#..', '#.#..#..', '........'],
    gear: ['..#.#...', '.#####..', '###.###.', '##...##.', '###.###.', '.#####..', '..#.#...', '........'],
    home: ['...#....', '..###...', '.#####..', '#######.', '.##.##..', '.##.##..', '.#####..', '........'],
    crown: ['#..#..#.', '##.#.##.', '#######.', '#######.', '#.#.#.#.', '#######.', '........', '........'],
    star: ['...#....', '...#....', '#######.', '.#####..', '..###...', '.##.##..', '#.....#.', '........'],
    shield: ['#######.', '#######.', '###.###.', '###.###.', '.#####..', '..###...', '...#....', '........'],
    log: ['..####..', '.#....#.', '#..##..#', '#.#..#.#', '#..##..#', '.#....#.', '..####..', '........'],
    brick: ['#######.', '#..#..#.', '#######.', '#.#..#.#', '#######.', '#..#..#.', '#######.', '........'],
    ingot: ['........', '..####..', '.######.', '########', '########', '........', '........', '........'],
    key: ['.##.....', '#..#....', '#..####.', '.##..#.#', '.....#..', '........', '........', '........'],
    barrel: ['.#####..', '#######.', '#.....#.', '#######.', '#.....#.', '#######.', '.#####..', '........'],
    trap: ['#.#.#.#.', '#######.', '#.#.#.#.', '#.#.#.#.', '#.#.#.#.', '#######.', '........', '........'],
    flag: ['#####...', '######..', '#####...', '#.......', '#.......', '#.......', '#.......', '........'],
    paw: ['.#...#..', '........', '#.#.#.#.', '........', '.#####..', '#######.', '.##.##..', '........'],
    sack: ['..###...', '...#....', '.#####..', '#######.', '#######.', '#######.', '.#####..', '........'],
    eye: ['........', '.#####..', '#..#..#.', '#.###.#.', '#..#..#.', '.#####..', '........', '........'],
    boot: ['.###....', '.###....', '.###....', '.###....', '.#####..', '#######.', '#######.', '........'],
    clock: ['.#####..', '#..#..#.', '#..#..#.', '#..###.#', '#.....#.', '#.....#.', '.#####..', '........'],
    cross: ['#.....#.', '.#...#..', '..#.#...', '...#....', '..#.#...', '.#...#..', '#.....#.', '........'],
    pop: ['..##....', '.####...', '.####...', '..##....', '.####...', '######..', '######..', '........'],
    gem: ['.#####..', '#.#.#.#.', '#######.', '.#####..', '..###...', '...#....', '........', '........'],
    house: ['...#....', '..###...', '.#####..', '#######.', '.#####..', '.##.##..', '.##.##..', '........'],
    tower: ['#.#.#...', '#####...', '.###....', '.#.#....', '.###....', '.###....', '#####...', '........'],
    tree: ['..##....', '.####...', '######..', '.####...', '######..', '..##....', '..##....', '........']
  };
  function glyph(g, x, y, name, col, scale) {
    var rows = GL[name]; if (!rows) return;
    scale = scale || 1;
    for (var j = 0; j < rows.length; j++) for (var i = 0; i < rows[j].length; i++) if (rows[j][i] === '#') g.rect(x + i * scale, y + j * scale, scale, scale, col);
  }

  // ---------- buildings (32x32) ----------
  function walls(g, x, y, w, h, col) {
    g.rect(x, y, w, h, col);
    g.hline(x, y + h - 1, w, sh(col, -0.22));
    g.vline(x + w - 1, y, h, sh(col, -0.12));
  }
  function gable(g, x, y, w, rh, col) { // roof triangle sitting on (x..x+w) at row y
    for (var j = 0; j < rh; j++) {
      var inset = Math.round((rh - 1 - j) * (w / 2 + 1) / rh);
      g.hline(x - 1 + inset, y - rh + j, w + 2 - inset * 2, j % 2 ? sh(col, -0.15) : col);
    }
    g.hline(x - 1, y - 1, w + 2, sh(col, -0.3));
  }
  function flatRoof(g, x, y, w, h, col) { g.rect(x - 1, y, w + 2, h, col); g.hline(x - 1, y + h - 1, w + 2, sh(col, -0.3)); for (var i = x; i < x + w; i += 3) g.vline(i, y, h - 1, sh(col, -0.12)); }
  function door(g, x, y, w, h) { g.rect(x, y, w, h, P.D); g.vline(x + (w >> 1), y, h, P.k); }
  function win(g, x, y, lit) { g.rect(x, y, 2, 2, lit ? P.O : P.l); }
  function banner(g, x, y, col, h) { g.vline(x, y, h || 7, P.D); g.rect(x + 1, y, 3, 2, col); g.set(x + 1, y + 2, col); }
  function crenel(g, x, y, w, col) { for (var i = 0; i < w; i += 2) g.set(x + i, y, col); }
  function sign(g, x, y, emb, col) { g.rect(x, y, 10, 10, P.p); glyph(g, x + 1, y + 1, emb, col || P.k); }
  function smoke(g, x, y) { g.set(x, y, '#c8c8c8'); g.set(x + 1, y - 1, '#d8d8d8'); g.set(x, y - 2, '#e0e0e0'); g.set(x + 1, y - 3, '#ececec'); }
  function finish(g, id) { g.outline(P.k); g.shadow(16, 29, 13, 2); return g; }

  var BSPEC = {
    main: { t: 'hall', wall: '#d8cfb8', roof: '#a8322a', emb: 'hammer' },
    warehouse: { t: 'barn', wall: '#a8743a', roof: '#6b4a2a', emb: 'crate' },
    granary: { t: 'round', wall: '#d8c08a', roof: '#c08a4a', emb: 'wheat' },
    cellar: { t: 'cellar' },
    musterField: { t: 'musterField' },
    marketSquare: { t: 'market' },
    barracks: { t: 'long', wall: '#a8743a', roof: '#7a2a22', emb: 'sword' },
    loreHall: { t: 'dome', wall: '#e8e0c8', roof: '#2f5fa8', emb: 'scroll' },
    forgeHall: { t: 'forge', wall: '#8a8f98', roof: '#5a3a22', emb: 'anvil' },
    stable: { t: 'barn', wall: '#a8743a', roof: '#7a5a2a', emb: 'horse' },
    workshop: { t: 'forge', wall: '#b88a52', roof: '#5a4a3a', emb: 'gear' },
    manor: { t: 'house', wall: '#efe4c8', roof: '#c0623a', emb: 'home' },
    throneKeep: { t: 'throneKeep', wall: '#efe4c8', roof: '#a8322a', emb: 'crown' },
    mootHall: { t: 'dome', wall: '#efe4c8', roof: '#d8b030', emb: 'star' },
    champHall: { t: 'house', wall: '#d8cfb8', roof: '#6a3a8a', emb: 'shield' },
    sawmill: { t: 'mill', wall: '#a8743a', roof: '#6b4a2a', emb: 'log', acc: P.w },
    brickyard: { t: 'forge', wall: '#c0623a', roof: '#8a3e22', emb: 'brick' },
    ironFoundry: { t: 'forge', wall: '#6b6f76', roof: '#3a3a40', emb: 'ingot', hot: true },
    grainMill: { t: 'windmill', wall: '#e8dcc0', roof: '#a8743a', emb: 'wheat' },
    bakery: { t: 'forge', wall: '#e8dcc0', roof: '#c08a4a', emb: 'wheat', hot: true },
    greatStore: { t: 'barn', wall: '#8a5a2b', roof: '#5a3a22', emb: 'crate', big: true },
    greatGranary: { t: 'round', wall: '#c8a860', roof: '#9a6a30', emb: 'wheat', big: true },
    rampartWall: { t: 'wall', wall: '#a8acb4' },
    dykeWall: { t: 'wall', wall: '#a8743a', earth: true },
    thornWall: { t: 'wall', wall: '#8a5a2b', wood: true },
    embassy: { t: 'hall', wall: '#efe4c8', roof: '#2f5fa8', emb: 'flag', flags: true },
    tournament: { t: 'arena' },
    relicVault: { t: 'dome', wall: '#c4c9cf', roof: '#e0b030', emb: 'key' },
    tradeOffice: { t: 'house', wall: '#d8c08a', roof: '#3f8a3a', emb: 'coin' },
    greatBarracks: { t: 'long', wall: '#8a5a2b', roof: '#a8322a', emb: 'sword', big: true },
    greatStable: { t: 'barn', wall: '#8a5a2b', roof: '#a8322a', emb: 'horse', big: true },
    stonemason: { t: 'forge', wall: '#a8acb4', roof: '#6b6f76', emb: 'hammer' },
    brewery: { t: 'house', wall: '#a8743a', roof: '#5a3a22', emb: 'barrel' },
    trapper: { t: 'house', wall: '#8a5a2b', roof: '#3f6f2a', emb: 'trap' },
    horseTrough: { t: 'trough' },
    dawnspire: { t: 'dawnspire' }
  };
  var BCACHE = {};
  // the Dawnspire: a slim white-stone tower with a light at its tip
  function dawnspire(g) {
    g.rect(6, 25, 20, 3, '#b8ae98'); g.rect(9, 22, 14, 3, '#d8d0bc');
    g.rect(12, 9, 8, 13, '#efe8d8'); g.vline(12, 9, 13, '#fffaf0'); g.vline(19, 9, 13, '#c8bea8');
    g.hline(11, 14, 10, '#c9971f'); g.hline(11, 8, 10, '#c9971f');
    g.rect(14, 16, 4, 6, P.D); g.set(15, 11, P.O); g.set(16, 11, P.O);
    g.rect(13, 5, 6, 3, '#efe8d8'); g.rect(15, 2, 2, 3, '#efe8d8');
    g.set(15, 0, P.O); g.set(16, 0, P.O); g.set(15, 1, '#fff6c0'); g.set(16, 1, '#fff6c0');
  }

  // ---------- architecture of the peoples ----------
  // Highmarch keeps the classic shapes in pale stone with crimson roofs and gold trim.
  var HM_ROOF = { '#d8b030': '#d8a632', '#e0b030': '#d8a632', '#2f5fa8': '#7a1f1a' };
  function hmSpec(b) {
    var o = {}; for (var k in b) o[k] = b[k];
    if (o.wall) o.wall = o.t === 'barn' || o.t === 'long' ? '#c8bfa8' : '#e2dac6';
    if (o.roof) o.roof = HM_ROOF[o.roof] || (o.big ? '#7a1f1a' : '#a8322a');
    return o;
  }
  function curvedRoof(g, x, y, w, rh, col) { // rounded leaf roof sitting on row y
    for (var j = 0; j < rh; j++) {
      var t = (rh - j) / rh, inset = Math.round((w / 2 + 1) * (1 - Math.sqrt(1 - t * t)));
      g.hline(x - 2 + inset, y - rh + j, w + 4 - inset * 2, j % 2 ? sh(col, -0.12) : col);
    }
    g.hline(x - 2, y - 1, w + 4, sh(col, -0.3)); g.set(x - 2, y - 2, sh(col, 0.2)); g.set(x + w + 1, y - 2, sh(col, 0.2));
  }
  function lantern(g, x, y) { g.set(x, y, P.D); g.rect(x - 1, y + 1, 3, 2, '#ffd27a'); g.set(x, y + 1, '#fff0b0'); }
  function plaque(g, x, y, emb, col, bg) { g.rect(x, y, 10, 10, bg || P.p); g.hline(x, y + 9, 10, sh(bg || P.p, -0.25)); glyph(g, x + 1, y + 1, emb, col || P.k); }
  // Stoneborn: halls cut into the mountain, turf on top, bronze doors, forge glow
  var SB = { rock: '#6e6962', rock2: '#57534d', rockL: '#8a847a', face: '#8a8478', faceD: '#6a655c', turf: '#4f7a32', turfL: '#6fa13a', bronze: '#b07a3a', bronzeD: '#7a4f22' };
  function rock(g, cx, top, half, bottom) {
    for (var y = top; y <= bottom; y++) {
      var k = (y - top) / Math.max(1, bottom - top), w = Math.round(half * (0.45 + 0.55 * Math.sqrt(k)));
      g.hline(cx - w, y, w * 2 + 1, (y * 7 + cx) % 5 === 0 ? SB.rock2 : SB.rock);
      g.set(cx - w, y, SB.rockL);
    }
    var tw = Math.round(half * 0.45); g.hline(cx - tw, top, tw * 2 + 1, SB.turf); g.hline(cx - tw - 1, top + 1, 2, SB.turf); g.hline(cx + tw, top + 1, 2, SB.turf);
    g.set(cx - 2, top - 1, SB.turfL); g.set(cx + 3, top - 1, SB.turfL);
    g.line(cx - half + 4, bottom - 2, cx - half + 8, top + 6, SB.rock2); g.line(cx + half - 3, bottom - 1, cx + half - 7, top + 7, SB.rock2);
  }
  function archDoor(g, x, y, w, h) { g.rect(x, y + 2, w, h - 2, SB.bronze); g.hline(x + 1, y + 1, w - 2, SB.bronze); g.hline(x + 2, y, w - 4, SB.bronze); g.vline(x + (w >> 1), y + 1, h - 1, SB.bronzeD); g.set(x + (w >> 1) - 1, y + (h >> 1) + 1, P.o); g.set(x + (w >> 1) + 1, y + (h >> 1) + 1, P.o); }
  function pillar(g, x, y, h) { g.vline(x, y, h, SB.rockL); g.vline(x + 1, y, h, SB.faceD); g.hline(x - 1, y, 4, SB.rockL); g.hline(x - 1, y + h - 1, 4, SB.faceD); }
  function stoneShell(g, b) {
    var big = b.big;
    switch (b.t) {
      case 'throneKeep':
        rock(g, 16, 1, 15, 28); g.rect(8, 14, 16, 14, SB.face); g.hline(7, 13, 18, SB.rockL);
        pillar(g, 9, 14, 14); pillar(g, 21, 14, 14); archDoor(g, 12, 18, 8, 10);
        banner(g, 4, 9, SB.bronze, 10); banner(g, 26, 9, SB.bronze, 10); plaque(g, 11, 3, b.emb, P.o, SB.faceD); break;
      case 'hall': case 'dome':
        rock(g, 16, 5, 14, 28); g.rect(6, 15, 20, 13, SB.face); g.hline(5, 14, 22, SB.rockL);
        pillar(g, 7, 15, 13); pillar(g, 23, 15, 13); archDoor(g, 13, 19, 6, 9);
        if (b.t === 'dome') { g.disc(16, 6, 4, 2, P.o); g.hline(14, 4, 5, P.O); }
        plaque(g, 11, 7, b.emb, b.t === 'dome' ? P.o : P.k, b.t === 'dome' ? SB.faceD : null); break;
      case 'long':
        rock(g, 16, 9, 15, 28); g.rect(2, 17, 28, 11, SB.face); g.hline(1, 16, 30, SB.rockL);
        archDoor(g, 5, 20, 5, 8); archDoor(g, 22, 20, 5, 8); pillar(g, 14, 17, 11); pillar(g, 17, 17, 11);
        if (big) { banner(g, 3, 6, SB.bronze, 10); banner(g, 28, 6, SB.bronze, 10); }
        plaque(g, 11, 6, b.emb); break;
      case 'round':
        var rw = big ? 16 : 12, rx = 16 - (rw >> 1);
        g.rect(rx, 13, rw, 15, SB.face); for (var y = 15; y < 28; y += 3) g.hline(rx, y, rw, SB.faceD); g.vline(rx, 13, 15, SB.rockL);
        g.rect(rx - 1, 10, rw + 2, 3, SB.turf); g.hline(rx, 9, rw, SB.turfL); g.hline(rx + 2, 8, rw - 4, SB.turf);
        archDoor(g, 14, 21, 5, 7); glyph(g, 12, 12, b.emb, P.o); break;
      case 'barn':
        var bw = big ? 15 : 13; rock(g, 16, big ? 4 : 7, bw, 28); g.rect(8, 17, 16, 11, SB.faceD); g.hline(7, 16, 18, SB.rockL);
        g.rect(10, 18, 12, 10, SB.bronzeD); g.vline(16, 18, 10, P.D); g.hline(10, 21, 12, SB.bronze); g.hline(10, 25, 12, SB.bronze);
        plaque(g, 11, big ? 6 : 8, b.emb); break;
      case 'forge':
        rock(g, 14, 8, 12, 28); g.rect(4, 18, 18, 10, SB.face); g.hline(3, 17, 20, SB.rockL);
        g.rect(23, 5, 5, 23, SB.faceD); g.vline(23, 5, 23, SB.rockL); g.hline(22, 5, 7, SB.rockL); smoke(g, 25, 3);
        g.rect(24, 6, 3, 2, '#e0702a'); archDoor(g, 6, 21, 5, 7); if (b.hot) g.rect(7, 24, 3, 3, '#b07a2a');
        plaque(g, 12, 19, b.emb); break;
      default: // house
        g.rect(8, 17, 16, 11, SB.face); g.vline(8, 17, 11, SB.rockL); for (var hy = 19; hy < 28; hy += 3) g.hline(9, hy, 15, SB.faceD);
        g.rect(6, 13, 20, 4, SB.turf); g.hline(8, 12, 16, SB.turfL); g.hline(10, 11, 12, SB.turf);
        archDoor(g, 14, 21, 5, 7); g.rect(10, 20, 2, 2, '#ffd27a'); g.rect(20, 20, 2, 2, '#ffd27a');
        g.rect(20, 7, 3, 5, SB.faceD); smoke(g, 21, 5); plaque(g, 9, 1, b.emb);
    }
  }
  // Eldwood: timber halls built into living trees, curved leaf roofs, lanterns
  var EW = { bark: '#6b4a2a', barkD: '#4a3220', leaf: '#2c5a24', leaf2: '#3f7f2e', leafL: '#6fa13a', wood: '#a8784a', woodD: '#7a5230', roof: '#4a7a3a', silver: '#c4c9cf' };
  function tree(g, cx, top, rx, ry, trunkTop, trunkW) {
    trunkW = trunkW || 4; g.rect(cx - (trunkW >> 1), trunkTop, trunkW, 28 - trunkTop, EW.bark); g.vline(cx - (trunkW >> 1) + 1, trunkTop, 28 - trunkTop, EW.barkD);
    g.set(cx - (trunkW >> 1) - 1, 27, EW.bark); g.set(cx + (trunkW >> 1), 27, EW.bark);
    g.disc(cx, top + ry, rx, ry, EW.leaf); g.disc(cx - (rx >> 1), top + ry - 1, rx >> 1, ry >> 1, EW.leaf2); g.disc(cx + (rx >> 1), top + ry + 1, rx >> 1, ry >> 1, EW.leaf2);
    for (var i = -rx + 2; i < rx - 1; i += 3) g.set(cx + i, top + 1 + Math.abs(i) % 3, EW.leafL);
  }
  function timber(g, x, y, w, h) { g.rect(x, y, w, h, EW.wood); for (var i = x + 2; i < x + w - 1; i += 3) g.vline(i, y, h, EW.woodD); g.hline(x, y + h - 1, w, EW.woodD); }
  function leafDoor(g, x, y) { g.rect(x, y + 1, 4, 6, P.D); g.hline(x + 1, y, 2, P.D); g.set(x + 1, y + 3, '#ffd27a'); }
  function woodShell(g, b) {
    var big = b.big;
    switch (b.t) {
      case 'throneKeep':
        tree(g, 16, 0, 15, 8, 14, 8); timber(g, 4, 20, 24, 8); curvedRoof(g, 4, 20, 24, 4, EW.roof);
        g.hline(5, 13, 22, EW.woodD); g.vline(6, 13, 7, EW.woodD); g.vline(25, 13, 7, EW.woodD); // balcony in the branches
        leafDoor(g, 14, 21); lantern(g, 6, 14); lantern(g, 25, 14); lantern(g, 11, 21); lantern(g, 21, 21);
        glyph(g, 12, 4, b.emb, EW.silver); break;
      case 'hall': case 'dome':
        tree(g, 16, 0, 13, 7, 10, 6);
        if (b.t === 'dome') { g.disc(16, 20, 10, 5, EW.leaf2); g.disc(16, 19, 8, 3, EW.leafL); for (var d = 8; d < 25; d += 4) g.vline(d, 21, 7, EW.wood); }
        else { timber(g, 5, 19, 22, 9); curvedRoof(g, 5, 19, 22, 4, EW.roof); }
        leafDoor(g, 14, 21); lantern(g, 7, 20); lantern(g, 24, 20); glyph(g, 12, 3, b.emb, EW.silver); break;
      case 'long':
        tree(g, 4, 2, 4, 6, 10, 2); tree(g, 28, 2, 4, 6, 10, 2);
        timber(g, 3, 18, 26, 10); curvedRoof(g, 3, 18, 26, 5, EW.roof); leafDoor(g, 14, 21); lantern(g, 6, 19); lantern(g, 25, 19);
        if (big) { g.rect(8, 21, 3, 3, '#ffd27a'); g.rect(21, 21, 3, 3, '#ffd27a'); } glyph(g, 12, 7, b.emb, P.p); break;
      case 'round':
        tree(g, 16, 0, 12, 6, 6, 4); var rw = big ? 16 : 12, rx = 16 - (rw >> 1);
        timber(g, rx, 16, rw, 7); curvedRoof(g, rx, 16, rw, 4, EW.roof); g.hline(rx - 3, 23, rw + 6, EW.woodD);
        g.line(rx - 2, 24, rx - 4, 28, EW.woodD); g.line(rx + rw + 1, 24, rx + rw + 3, 28, EW.woodD); // ladder legs
        lantern(g, rx - 2, 24); glyph(g, 12, 2, b.emb, EW.silver); break;
      case 'barn':
        var bw = big ? 26 : 22, bx = (32 - bw) >> 1; tree(g, bx + bw - 2, 2, 5, 5, 10, 2);
        timber(g, bx, 16, bw, 12); curvedRoof(g, bx, 16, bw, big ? 7 : 6, EW.roof);
        g.rect(13, 19, 6, 9, P.D); g.line(13, 19, 18, 27, EW.wood); g.line(18, 19, 13, 27, EW.wood); glyph(g, 12, 7, b.emb, P.p); break;
      case 'forge':
        tree(g, 7, 1, 6, 5, 10, 2); timber(g, 5, 18, 18, 10); curvedRoof(g, 5, 18, 18, 5, EW.roof);
        g.rect(23, 7, 4, 21, P.X); g.hline(23, 7, 4, P.x); smoke(g, 24, 5); g.rect(24, 8, 2, 2, '#e0702a');
        leafDoor(g, 8, 21); if (b.hot) g.rect(9, 24, 2, 3, '#b07a2a'); plaque(g, 13, 19, b.emb, P.k, '#e8d6a8'); break;
      default: // cottage
        tree(g, 25, 3, 6, 6, 12, 2); timber(g, 7, 19, 16, 9); curvedRoof(g, 7, 19, 16, 6, EW.roof);
        leafDoor(g, 13, 21); g.rect(9, 21, 2, 2, '#ffd27a'); g.rect(19, 21, 2, 2, '#ffd27a'); lantern(g, 5, 18); plaque(g, 10, 2, b.emb, P.k, '#e8d6a8');
    }
  }
  var SHELL_TYPES = { house: 1, hall: 1, barn: 1, long: 1, round: 1, dome: 1, forge: 1, throneKeep: 1 };
  function drawBuilding(id, people) {
    var b0 = BSPEC[id] || BSPEC.manor;
    if (SHELL_TYPES[b0.t] && people === 'stoneborn') { var gs = new Grid(32, 32); stoneShell(gs, b0); return finish(gs, id); }
    if (SHELL_TYPES[b0.t] && people === 'eldwood') { var gw = new Grid(32, 32); woodShell(gw, b0); return finish(gw, id); }
    return drawClassic(id, people === 'highmarch' || !people ? hmSpec(b0) : b0);
  }
  function drawClassic(id, b) {
    var g = new Grid(32, 32), big = b.big;
    switch (b.t) {
      case 'house':
        walls(g, 8, 17, 16, 11, b.wall); gable(g, 8, 17, 16, 9, b.roof); door(g, 14, 22, 4, 6); win(g, 10, 20, true); win(g, 20, 20, true);
        sign(g, 11, 6, b.emb); break;
      case 'hall':
        walls(g, 4, 16, 24, 12, b.wall); flatRoof(g, 4, 12, 24, 4, b.roof); g.rect(12, 8, 8, 4, b.roof);
        for (var i = 6; i < 27; i += 4) g.vline(i, 17, 10, P.p); door(g, 14, 21, 4, 7);
        banner(g, 15, 1, P.R); if (b.flags) { banner(g, 6, 5, P.U); banner(g, 25, 5, P.N); }
        glyph(g, 12, 17, b.emb, P.k); break;
      case 'barn':
        var bw = big ? 28 : 22, bx = (32 - bw) >> 1;
        walls(g, bx, 15, bw, 13, b.wall); gable(g, bx, 15, bw, big ? 10 : 9, b.roof);
        for (var bi = bx + 2; bi < bx + bw - 1; bi += 3) g.vline(bi, 16, 11, sh(b.wall, -0.12));
        g.rect(13, 19, 6, 9, P.D); g.line(13, 19, 18, 27, P.W); g.line(18, 19, 13, 27, P.W);
        glyph(g, 12, 7, b.emb, P.p); break;
      case 'long':
        var lw = big ? 30 : 26, lx = (32 - lw) >> 1;
        walls(g, lx, 17, lw, 11, b.wall); flatRoof(g, lx, 13, lw, 4, b.roof);
        door(g, 14, 21, 4, 7); win(g, lx + 3, 20); win(g, lx + lw - 5, 20);
        banner(g, lx + 2, 4, P.R, 9); banner(g, lx + lw - 3, 4, P.R, 9); if (big) banner(g, 15, 2, P.o, 11);
        g.rect(lx + 6, 20, 3, 7, P.p); g.vline(lx + 7, 19, 9, P.A); // weapon rack
        glyph(g, 12, 4, b.emb, P.k); break;
      case 'round':
        var rw = big ? 18 : 14, rx = 16 - (rw >> 1);
        walls(g, rx, 15, rw, 13, b.wall); for (var ri = 18; ri < 27; ri += 3) g.hline(rx, ri, rw, sh(b.wall, -0.15));
        for (var rj = 0; rj < 9; rj++) g.hline(16 - Math.round(rj * (rw / 2 + 1) / 9), 6 + rj, Math.round(rj * (rw + 2) / 9) + 1, rj % 2 ? sh(b.roof, -0.15) : b.roof);
        door(g, 14, 22, 4, 6); glyph(g, 12, 15, b.emb, P.y); break;
      case 'dome':
        walls(g, 6, 16, 20, 12, b.wall); for (var di = 8; di < 26; di += 4) g.vline(di, 17, 10, P.m);
        g.rect(5, 15, 22, 2, sh(b.wall, -0.2)); g.disc(16, 13, 7, 5, b.roof); g.rect(9, 14, 15, 2, b.roof); g.vline(16, 5, 4, P.o);
        door(g, 14, 22, 4, 6); glyph(g, 12, 9, b.emb, P.p); break;
      case 'forge':
        walls(g, 6, 17, 18, 11, b.wall); gable(g, 6, 17, 18, 8, b.roof);
        g.rect(22, 6, 4, 11, P.X); g.hline(22, 6, 4, P.x); smoke(g, 23, 4);
        door(g, 9, 21, 5, 7); if (b.hot) g.rect(10, 23, 3, 4, '#b07a2a');
        g.rect(16, 21, 6, 6, P.p); glyph(g, 15, 20, b.emb, P.k); break;
      case 'throneKeep':
        walls(g, 9, 13, 14, 15, b.wall); gable(g, 9, 13, 14, 6, b.roof);
        walls(g, 2, 9, 6, 19, b.wall); walls(g, 24, 9, 6, 19, b.wall); crenel(g, 2, 8, 6, b.wall); crenel(g, 24, 8, 6, b.wall);
        g.rect(2, 6, 6, 2, b.roof); g.rect(24, 6, 6, 2, b.roof); g.disc(16, 5, 3, 2, P.o); g.vline(16, 0, 3, P.o);
        door(g, 14, 21, 4, 7); win(g, 4, 13, true); win(g, 26, 13, true); win(g, 4, 19, true); win(g, 26, 19, true);
        glyph(g, 12, 14, b.emb, P.o); break;
      case 'mill':
        walls(g, 6, 17, 16, 11, b.wall); gable(g, 6, 17, 16, 8, b.roof);
        g.disc(25, 20, 5, 5, P.D); g.disc(25, 20, 3, 3, P.W); g.line(20, 20, 30, 20, P.D); g.line(25, 15, 25, 25, P.D);
        g.rect(2, 26, 28, 2, P.B); g.rect(8, 24, 10, 2, P.W); glyph(g, 10, 17, b.emb, P.p); break;
      case 'windmill':
        g.rect(12, 12, 8, 16, b.wall); g.rect(11, 26, 10, 2, sh(b.wall, -0.2)); gable(g, 12, 12, 8, 4, b.roof); door(g, 14, 22, 4, 6);
        g.line(16, 9, 6, 1, P.W); g.line(16, 9, 26, 1, P.W); g.line(16, 9, 6, 17, P.W); g.line(16, 9, 26, 17, P.W);
        g.rect(5, 1, 3, 3, P.p); g.rect(25, 1, 3, 3, P.p); g.rect(5, 15, 3, 3, P.p); g.rect(25, 15, 3, 3, P.p); g.rect(15, 8, 2, 2, P.D);
        glyph(g, 12, 13, b.emb, P.y); break;
      case 'cellar':
        g.disc(16, 24, 12, 6, P.G); g.disc(16, 22, 9, 4, P.L); g.rect(13, 20, 6, 6, P.D); g.rect(14, 21, 4, 5, P.k); g.hline(12, 19, 8, P.X);
        g.rect(6, 25, 2, 2, P.X); g.rect(24, 24, 2, 2, P.X); break;
      case 'musterField':
        g.disc(16, 24, 13, 5, P.s); g.disc(16, 24, 9, 3, sh(P.s, 0.15));
        g.vline(16, 3, 21, P.D); g.rect(17, 3, 7, 5, P.R); g.rect(17, 8, 5, 1, P.R); glyph(g, 18, 4, 'cross', P.p, 1);
        g.line(6, 26, 11, 15, P.W); g.line(26, 26, 21, 15, P.W); g.set(11, 14, P.A); g.set(21, 14, P.A);
        g.rect(4, 19, 5, 4, P.p); g.set(6, 18, P.p); g.rect(24, 19, 5, 4, P.p); g.set(26, 18, P.p); break;
      case 'market':
        for (var mk = 0; mk < 3; mk++) {
          var mx = 2 + mk * 10, col = [P.R, P.U, P.N][mk];
          g.rect(mx, 19, 9, 8, P.W); g.rect(mx, 26, 9, 2, P.w);
          for (var a = 0; a < 9; a++) g.rect(mx + a, 15, 1, 4, a % 2 ? P.p : col);
          g.rect(mx + 2, 20, 2, 2, [P.Q, P.C, P.A][mk]); g.rect(mx + 5, 21, 2, 2, [P.e, P.Q, P.N][mk]);
        }
        glyph(g, 12, 5, 'coin', P.o); break;
      case 'wall':
        var wc = b.wall;
        if (b.wood) { for (var p = 2; p < 30; p += 3) { g.rect(p, 12, 2, 16, p % 2 ? wc : sh(wc, 0.15)); g.set(p, 11, wc); g.set(p + 1, 10, sh(wc, 0.2)); } g.hline(2, 16, 28, P.D); g.hline(2, 23, 28, P.D); }
        else if (b.earth) { g.disc(16, 24, 14, 6, wc); g.disc(16, 22, 12, 4, sh(wc, 0.15)); for (var st = 4; st < 29; st += 4) { g.line(st, 20, st + 2, 13, P.D); g.set(st + 2, 12, P.Y); } }
        else { g.rect(2, 13, 28, 15, wc); for (var row = 0; row < 5; row++) for (var col2 = (row % 2) * 3; col2 < 28; col2 += 6) g.rect(2 + col2, 14 + row * 3, 5, 2, sh(wc, row % 2 ? -0.08 : 0.08)); crenel(g, 2, 11, 28, wc); g.rect(2, 12, 28, 1, wc); door(g, 13, 20, 6, 8); }
        break;
      case 'arena':
        g.disc(16, 22, 14, 7, P.W); g.disc(16, 22, 11, 5, P.s); g.disc(16, 22, 3, 2, P.R); g.disc(16, 22, 1, 1, P.m);
        banner(g, 3, 9, P.R, 10); banner(g, 28, 9, P.U, 10); banner(g, 16, 5, P.o, 9); break;
      case 'trough':
        g.rect(5, 19, 22, 8, P.X); g.rect(7, 20, 18, 4, P.B); g.hline(8, 20, 8, P.l); g.rect(5, 26, 22, 2, P.x);
        glyph(g, 12, 9, 'horse', P.w); break;
      case 'dawnspire':
        dawnspire(g); break;
      default:
        walls(g, 8, 17, 16, 11, '#efe4c8'); gable(g, 8, 17, 16, 9, '#a8322a'); door(g, 14, 22, 4, 6);
    }
    return finish(g, id);
  }
  // ---------- #38: every building has its own shape, in the style of each people, and grows with level ----------
  var MAT = {
    highmarch: { k: 'highmarch', wall: '#e2dac6', wallD: '#b8ae96', wallL: '#f6f0e0', roof: '#a8322a', roofD: '#7a1f1a', roofL: '#c8503e', trim: '#d8a632', wood: '#8a5a2b', woodD: '#5a3a22', win: '#ffe070', flag: '#a8322a' },
    stoneborn: { k: 'stoneborn', wall: '#8a8478', wallD: '#66615a', wallL: '#a8a294', roof: '#5f636b', roofD: '#3e4147', roofL: '#80848c', turf: '#4f7a32', turfL: '#6fa13a', trim: '#b07a3a', wood: '#7a4f22', woodD: '#4a3018', win: '#ffb347', flag: '#4a6a8a' },
    eldwood: { k: 'eldwood', wall: '#a8784a', wallD: '#7a5230', wallL: '#c8985a', roof: '#3f7a32', roofD: '#2a5a22', roofL: '#6fa13a', trim: '#c4c9cf', wood: '#6b4a2a', woodD: '#4a3220', win: '#ffd27a', flag: '#3f6a2c' }
  };
  function mWalls(g, m, x, y, w, h) {
    g.rect(x, y, w, h, m.wall);
    if (m.k === 'stoneborn') { for (var r = 0; r < h; r += 3) { g.hline(x, y + r, w, m.wallD); for (var c = (r / 3) % 2 ? 2 : 0; c < w; c += 4) g.set(x + c, y + r + 1, m.wallD), g.set(x + c, y + r + 2, m.wallD); } g.hline(x, y, w, m.wallL); }
    else if (m.k === 'eldwood') { for (var c2 = 1; c2 < w; c2 += 2) g.vline(x + c2, y, h, sh(m.wall, -0.1)); for (var c3 = 0; c3 < w; c3 += 5) g.vline(x + c3, y, h, m.woodD); g.hline(x, y, w, m.woodD); }
    else { for (var r2 = 3; r2 < h - 1; r2 += 3) g.hline(x, y + r2, w, sh(m.wall, -0.06)); for (var q = 0; q < h; q += 2) { g.set(x, y + q, m.wallL); g.set(x + w - 1, y + q, m.wallD); } g.hline(x, y, w, m.wallL); }
    g.hline(x, y + h - 1, w, sh(m.wall, -0.25)); g.vline(x + w - 1, y + 1, h - 1, sh(m.wall, -0.15));
  }
  function mRoof(g, m, x, y, w, rh) { // roof sitting on row y over x..x+w
    if (m.k === 'eldwood') { curvedRoof(g, x, y, w, rh, m.roof); for (var i = x; i < x + w; i += 3) g.set(i, y - 1 - (i % 2) - Math.min(rh - 2, 1), m.roofL); return; }
    if (m.k === 'stoneborn') {
      for (var j = 0; j < rh; j++) { var ins = Math.round((rh - 1 - j) * 1.4); g.hline(x - 1 + ins, y - rh + j, w + 2 - ins * 2, j % 2 ? m.roofD : m.roof); for (var s = x + ins + (j % 2); s < x + w - ins; s += 4) g.set(s, y - rh + j, m.roofL); }
      var t0 = Math.round((rh - 1) * 1.4); g.hline(x - 1 + t0, y - rh - 1, w + 2 - t0 * 2, m.turf); g.set(x + t0 + 1, y - rh - 2, m.turfL); g.set(x + w - t0 - 2, y - rh - 2, m.turfL);
      g.hline(x - 1, y - 1, w + 2, m.roofD); return;
    }
    for (var k = 0; k < rh; k++) { var inset = Math.round((rh - 1 - k) * (w / 2 + 1) / rh); g.hline(x - 1 + inset, y - rh + k, w + 2 - inset * 2, k % 2 ? m.roofD : m.roof); if (k % 2 === 0) for (var d = x + inset + 1; d < x + w - inset; d += 3) g.set(d, y - rh + k, m.roofL); }
    g.hline(x - 1, y - 1, w + 2, m.roofD);
  }
  function mDoor(g, m, x, y, w, h) {
    if (m.k === 'stoneborn') { archDoor(g, x, y, w, h); return; }
    var c = m.k === 'eldwood' ? P.D : m.woodD;
    g.rect(x, y + 1, w, h - 1, c); g.hline(x + 1, y, w - 2, c); if (w > 3) g.vline(x + (w >> 1), y + 1, h - 1, P.k);
    g.set(x + w - 2, y + (h >> 1) + 1, m.k === 'eldwood' ? '#ffd27a' : m.trim);
  }
  function mWin(g, m, x, y) { if (m.k === 'stoneborn') { g.rect(x, y, 1, 2, m.win); g.set(x + 1, y, sh(m.win, -0.3)); } else { g.rect(x, y, 2, 2, m.win); g.hline(x - (m.k === 'highmarch' ? 1 : 0), y + 2, m.k === 'highmarch' ? 4 : 2, m.k === 'highmarch' ? m.wallL : m.woodD); } }
  function mTower(g, m, x, y, w, h) { // tower body from y down to the ground row 28, with its own top
    mWalls(g, m, x, y, w, 28 - y);
    if (m.k === 'stoneborn') { g.hline(x - 1, y - 1, w + 2, m.wallL); for (var i = 0; i < w + 2; i += 2) g.rect(x - 1 + i, y - 3, 1, 2, m.wallL); }
    else if (m.k === 'eldwood') { for (var j = 0; j < 5; j++) { var hw = Math.round((w + 2) / 2 * (j + 1) / 5); g.hline(x + (w >> 1) - hw, y - 5 + j, hw * 2, j % 2 ? m.roofD : m.roof); } g.set(x + (w >> 1), y - 6, m.roofL); }
    else { var rh = Math.max(4, w); for (var k = 0; k < rh; k++) { var hw2 = Math.round((w / 2 + 1) * (k + 1) / rh); g.hline(x + Math.floor(w / 2) - hw2, y - rh + k, hw2 * 2 + (w % 2), k % 2 ? m.roofD : m.roof); } g.set(x + (w >> 1), y - rh - 1, m.trim); }
  }
  function uFlag(g, x, y, col, h) { g.vline(x, y, h || 8, P.D); g.rect(x + 1, y, 4, 3, col); g.set(x + 1, y + 3, col); g.set(x + 4, y + 1, sh(col, 0.25)); }
  function uCrate(g, x, y) { g.rect(x, y, 4, 4, P.W); g.hline(x, y, 4, P.w); g.hline(x, y + 3, 4, P.w); g.vline(x, y, 4, P.w); g.vline(x + 3, y, 4, P.w); g.set(x + 1, y + 1, P.w); g.set(x + 2, y + 2, P.w); }
  function uSack(g, x, y) { g.rect(x, y + 1, 3, 3, '#d8c08a'); g.set(x + 1, y, '#b89a5a'); g.hline(x, y + 3, 3, '#b89a5a'); }
  function uBarrel(g, x, y) { g.rect(x, y, 4, 5, P.w); g.vline(x, y + 1, 3, P.D); g.hline(x, y + 1, 4, P.x); g.hline(x, y + 3, 4, P.x); g.set(x + 2, y + 2, P.W); }
  function uHay(g, x, y) { g.rect(x, y, 5, 4, '#d8b84a'); g.hline(x, y, 5, '#f2d870'); g.vline(x + 2, y, 4, '#a8862a'); }
  function uLogs(g, x, y, n) { for (var i = 0; i < n; i++) { g.rect(x + i * 3, y, 3, 3, P.w); g.set(x + i * 3 + 1, y + 1, P.W); } for (var j = 0; j < n - 1; j++) { g.rect(x + 1 + j * 3, y - 3, 3, 3, P.w); g.set(x + 2 + j * 3, y - 2, P.W); } }
  function uFire(g, x, y, w) { g.rect(x, y, w, 2, '#e0702a'); g.hline(x + 1, y - 1, w - 2, '#ffb347'); g.set(x + (w >> 1), y - 2, '#fff0b0'); }
  function uAnvil(g, x, y) { g.hline(x, y, 6, P.Z); g.hline(x + 1, y + 1, 5, P.Z); g.rect(x + 2, y + 2, 2, 2, P.Z); g.hline(x + 1, y + 4, 4, P.Z); g.set(x + 1, y, P.A); }
  var HORSE_PAL = { c: '#c0783a', d: '#8a4a20', n: '#3a2010', m: '#f4f0e8', e: '#1a1a1a' };
  function uHorse(g, x, y) { g.spr(x, y, ['..n.n.', '..ccn.', '.cccnn', 'ceccnn', 'cccccn', 'mcd.cc', 'mm..cc'], null, HORSE_PAL); }
  function uWheel(g, x, y) { g.disc(x, y, 2, 2, P.w); g.set(x, y, P.D); g.set(x - 2, y, P.D); g.set(x + 2, y, P.D); g.set(x, y - 2, P.D); g.set(x, y + 2, P.D); }
  function uBush(g, x, y, w) { g.disc(x + (w >> 1), y, w >> 1, 2, P.T); g.set(x + 1, y - 1, P.G); g.set(x + w - 2, y - 1, P.G); }
  function uStone(g, x, y, w, h) { g.rect(x, y, w, h, P.X); g.hline(x, y, w, P.Y); g.vline(x + w - 1, y, h, P.x); }
  function uSmoke(g, x, y) { smoke(g, x, y); }
  function uSilo(g, m, x, w, top) {
    mWalls(g, m, x, top, w, 28 - top); g.vline(x, top, 28 - top, m.wallL); g.vline(x + w - 2, top, 28 - top, m.wallD);
    for (var b = top + 3; b < 27; b += 4) g.hline(x, b, w, m.k === 'eldwood' ? m.woodD : m.trim);
    if (m.k === 'stoneborn') { g.disc(x + (w >> 1), top, (w >> 1), 3, m.roof); g.hline(x + 1, top - 3, w - 2, m.turf); }
    else if (m.k === 'eldwood') { for (var j = 0; j < 6; j++) { var hw = Math.round((w / 2 + 2) * (j + 1) / 6); g.hline(x + (w >> 1) - hw, top - 6 + j, hw * 2, j % 2 ? m.roofD : m.roof); } }
    else { var rh = Math.round(w * 0.6) + 1; for (var k = 0; k < rh; k++) { var hw2 = Math.round((w / 2 + 1) * (k + 1) / rh); g.hline(x + (w >> 1) - hw2, top - rh + k, hw2 * 2, k % 2 ? m.roofD : m.roof); } g.set(x + (w >> 1), top - rh - 1, m.trim); }
  }
  function uBack(g, m, side) { // a hint of the people's land behind: a rock for the Stoneborn, a tree for the Eldwood
    if (m.k === 'stoneborn') { var cx = side === 'L' ? 4 : 27; for (var y = 12; y < 28; y++) { var hw = Math.round(1 + (y - 12) * 0.28); g.hline(cx - hw, y, hw * 2 + 1, y % 4 ? SB.rock : SB.rock2); } g.hline(cx - 1, 11, 3, SB.turf); }
    else if (m.k === 'eldwood') tree(g, side === 'L' ? 4 : 27, 4, 5, 6, 14, 2);
  }
  var UNIQ = {
    main: function (g, m, st) {
      if (st >= 3) { mTower(g, m, 1, 14, 5); mTower(g, m, 26, 14, 5); }
      mWalls(g, m, 5, 17, 22, 11); mRoof(g, m, 5, 17, 22, m.k === 'highmarch' ? 6 : 4);
      mTower(g, m, 13, 7, 6); mWin(g, m, 15, 10);
      mDoor(g, m, 13, 21, 6, 7); g.hline(11, 27, 10, m.wallL); mWin(g, m, 8, 20); mWin(g, m, 22, 20);
      if (st >= 2) { uFlag(g, 9, 6, m.flag, 8); uFlag(g, 22, 6, m.flag, 8); }
    },
    warehouse: function (g, m, st) {
      uBack(g, m, 'L'); mWalls(g, m, 6, 17, 21, 11); mRoof(g, m, 6, 17, 21, 5);
      g.rect(9, 19, 15, 9, '#3a2a18'); uCrate(g, 10, 24); uCrate(g, 14, 24); uCrate(g, 12, 20); uSack(g, 19, 24); uSack(g, 19, 20);
      if (st >= 2) { uCrate(g, 1, 24); uCrate(g, 2, 20); uSack(g, 27, 25); }
      if (st >= 3) { g.vline(26, 6, 11, P.D); g.hline(22, 6, 8, P.D); g.vline(29, 7, 4, P.k); uCrate(g, 27, 11); }
    },
    greatStore: function (g, m, st) {
      mWalls(g, m, 1, 16, 30, 12); mRoof(g, m, 1, 16, 30, 6);
      g.rect(3, 19, 11, 9, '#3a2a18'); g.rect(18, 19, 11, 9, '#3a2a18'); uCrate(g, 4, 24); uCrate(g, 8, 24); uCrate(g, 6, 20); uCrate(g, 19, 24); uCrate(g, 23, 24); uSack(g, 25, 20); uSack(g, 20, 20);
      g.vline(16, 4, 6, P.D); g.hline(13, 4, 7, P.D); g.vline(19, 5, 3, P.k); uCrate(g, 18, 8 - (st >= 3 ? 1 : 0));
      if (st >= 2) uFlag(g, 2, 4, m.flag, 7);
    },
    granary: function (g, m, st) {
      if (st >= 3) uSilo(g, m, 2, 7, 19);
      uSilo(g, m, 10, 11, 12); mDoor(g, m, 14, 23, 4, 5);
      if (st >= 2) uSilo(g, m, 22, 8, 17);
      uSack(g, 7, 25); uSack(g, 20, 25);
    },
    greatGranary: function (g, m, st) { uSilo(g, m, 1, 9, 15); uSilo(g, m, 22, 9, 15); uSilo(g, m, 10, 12, 9); mDoor(g, m, 14, 23, 4, 5); uSack(g, 10, 25); uSack(g, 19, 25); if (st >= 2) uFlag(g, 16, 0, m.flag, 5); },
    barracks: function (g, m, st) {
      if (st >= 3) mTower(g, m, 1, 12, 5);
      mWalls(g, m, 5, 18, 17, 10); mRoof(g, m, 5, 18, 17, 4); mDoor(g, m, 11, 22, 4, 6); mWin(g, m, 7, 21); mWin(g, m, 17, 21);
      // straw training dummy and a weapon rack in the yard
      g.vline(26, 18, 10, P.w); g.hline(23, 20, 7, P.w); g.rect(25, 15, 3, 3, '#d8b84a'); g.rect(25, 19, 3, 4, '#d8b84a');
      if (st >= 2) { g.hline(22, 26, 2, P.D); g.vline(23, 20, 7, P.A); g.vline(22, 21, 6, P.Y); uFlag(g, 13, 7, m.flag, 8); }
    },
    greatBarracks: function (g, m, st) {
      mTower(g, m, 1, 12, 5); mTower(g, m, 26, 12, 5);
      mWalls(g, m, 6, 17, 20, 11); mRoof(g, m, 6, 17, 20, 5); mDoor(g, m, 14, 21, 4, 7); mWin(g, m, 9, 20); mWin(g, m, 21, 20);
      g.vline(10, 25, 3, P.w); g.rect(9, 23, 3, 2, '#d8b84a'); g.vline(22, 25, 3, P.w); g.rect(21, 23, 3, 2, '#d8b84a');
      uFlag(g, 15, 3, m.flag, 8); if (st >= 2) { uFlag(g, 3, 3, m.flag, 5); uFlag(g, 28, 3, m.flag, 5); }
    },
    loreHall: function (g, m, st) {
      uBack(g, m, 'L');
      mWalls(g, m, 6, 17, 14, 11); mRoof(g, m, 6, 17, 14, 4); mDoor(g, m, 11, 22, 4, 6); mWin(g, m, 8, 20);
      mWalls(g, m, 19, 9, 8, 19); g.disc(23, 9, 4, 3, m.k === 'eldwood' ? m.roof : m.k === 'stoneborn' ? m.roof : '#2f5fa8'); g.rect(19, 9, 8, 1, m.trim);
      g.line(25, 6, 29, 3, P.x); g.set(29, 3, P.Y); // stargazing glass
      g.disc(23, 15, 2, 2, m.win); g.rect(21, 21, 4, 3, P.p); g.vline(23, 21, 3, P.S); // round window and an open book
      if (st >= 2) mWin(g, m, 22, 25);
      if (st >= 3) { g.rect(2, 22, 3, 6, P.u); g.rect(3, 19, 2, 3, P.r); }
    },
    forgeHall: function (g, m, st) {
      // open-fronted forge under a roof on posts, glowing hearth, anvil, chimney with sparks
      mWalls(g, m, 4, 14, 19, 3); mRoof(g, m, 4, 14, 19, 4);
      g.rect(5, 17, 17, 11, '#2a1a10'); g.vline(4, 14, 14, m.wood); g.vline(22, 14, 14, m.wood);
      g.rect(6, 23, 7, 5, P.x); uFire(g, 7, 22, 5); g.set(9, 19, '#ffb347');
      uAnvil(g, 14, 23); mWalls(g, m, 24, 6, 5, 22); g.rect(25, 7, 3, 2, '#e0702a'); uSmoke(g, 26, 4); g.set(28, 2, '#ffb347'); g.set(24, 1, '#ffb347');
      if (st >= 2) { uBarrel(g, 1, 23); g.vline(19, 19, 4, P.A); g.vline(20, 19, 3, P.A); }
      if (st >= 3) { g.set(23, 3, '#ffd27a'); g.set(29, 5, '#ffd27a'); g.rect(1, 19, 3, 3, P.x); }
    },
    stable: function (g, m, st) {
      uBack(g, m, 'R');
      mWalls(g, m, 3, 16, 21, 12); mRoof(g, m, 3, 16, 21, m.k === 'highmarch' ? 8 : 5);
      g.rect(5, 19, 7, 9, '#2a1a10'); g.rect(15, 19, 7, 9, '#2a1a10');
      uHorse(g, 5, 19); if (st >= 2) uHorse(g, 15, 19); g.rect(5, 25, 7, 3, m.wood); g.rect(15, 25, 7, 3, m.wood); g.hline(5, 25, 7, m.woodD); g.hline(15, 25, 7, m.woodD);
      uHay(g, 25, 24); if (st >= 3) { g.vline(13, 4, 5, P.D); g.hline(11, 5, 5, m.trim); }
      g.hline(24, 22, 6, P.w);
    },
    greatStable: function (g, m, st) {
      mWalls(g, m, 1, 15, 30, 13); mRoof(g, m, 1, 15, 30, 6);
      [3, 12, 21].forEach(function (x, i) { g.rect(x, 18, 7, 10, '#2a1a10'); if (i < 2 || st >= 2) uHorse(g, x, 18); g.rect(x, 25, 7, 3, m.wood); g.hline(x, 25, 7, m.woodD); });
      uFlag(g, 15, 1, m.flag, 7); if (st >= 3) { uHay(g, 26, 9); }
    },
    workshop: function (g, m, st) {
      // a siege yard: a small shed, a catapult being built and timber
      mWalls(g, m, 1, 19, 10, 9); mRoof(g, m, 1, 19, 10, 3); mDoor(g, m, 4, 23, 4, 5);
      g.hline(13, 24, 14, P.w); g.hline(13, 25, 14, P.D); uWheel(g, 15, 26); uWheel(g, 25, 26);
      g.line(16, 24, 20, 16, P.w); g.line(24, 24, 20, 16, P.w); g.line(20, 18, 28, 10, P.W); g.rect(27, 8, 3, 3, P.X);
      if (st >= 2) uLogs(g, 1, 13, 3);
      if (st >= 3) { g.vline(30, 6, 18, P.D); g.hline(26, 6, 5, P.D); }
    },
    manor: function (g, m, st) {
      uBush(g, 1, 26, 6); uBush(g, 25, 26, 6);
      mWalls(g, m, 8, 13, 16, 15); mRoof(g, m, 8, 13, 16, 6);
      mWin(g, m, 10, 16); mWin(g, m, 20, 16); mWin(g, m, 10, 21); mWin(g, m, 20, 21); mDoor(g, m, 14, 22, 4, 6);
      g.rect(20, 4, 3, 5, m.k === 'eldwood' ? P.X : m.wallD); uSmoke(g, 21, 2);
      if (st >= 2) g.hline(13, 19, 6, m.trim);
      if (st >= 3) { mWalls(g, m, 24, 19, 6, 9); mRoof(g, m, 24, 19, 6, 3); }
    },
    throneKeep: function (g, m, st) {
      mTower(g, m, 2, 11, 6); mTower(g, m, 24, 11, 6);
      mWalls(g, m, 8, 9, 16, 19); if (m.k !== 'eldwood') { for (var i = 8; i < 24; i += 2) g.rect(i, 7, 1, 2, m.wallL); } else mRoof(g, m, 8, 9, 16, 4);
      mDoor(g, m, 13, 20, 6, 8); mWin(g, m, 10, 13); mWin(g, m, 20, 13); mWin(g, m, 4, 16); mWin(g, m, 26, 16);
      uFlag(g, 16, st >= 3 ? 0 : 2, m.flag, 6); if (st >= 2) { g.rect(15, 15, 2, 3, m.trim); g.hline(14, 14, 4, m.trim); }
    },
    mootHall: function (g, m, st) {
      // a meeting hall with a porch of pillars and a bell tower
      mWalls(g, m, 4, 17, 24, 11); mRoof(g, m, 4, 17, 24, 4);
      g.rect(6, 20, 20, 8, sh(m.wall, -0.2)); for (var c = 7; c < 26; c += 4) { g.vline(c, 19, 9, m.wallL); g.vline(c + 1, 19, 9, m.wallD); }
      g.hline(5, 27, 22, m.wallL); mWalls(g, m, 13, 6, 6, 8); g.rect(14, 8, 4, 4, '#2a1a10'); g.rect(15, 9, 2, 2, P.o);
      g.hline(12, 5, 8, m.roof); g.hline(13, 4, 6, m.roof); g.hline(14, 3, 4, m.roof); g.set(16, 2, m.trim);
      if (st >= 2) { uFlag(g, 3, 7, m.flag, 7); uFlag(g, 27, 7, m.flag, 7); }
      if (st >= 3) g.disc(16, 16, 2, 2, P.m);
    },
    champHall: function (g, m, st) {
      mWalls(g, m, 3, 17, 19, 11); mRoof(g, m, 3, 17, 19, 5); mDoor(g, m, 10, 22, 5, 6); mWin(g, m, 5, 20); mWin(g, m, 18, 20);
      // the champion's shield and crossed blades over the door
      g.line(7, 11, 17, 19, P.Y); g.line(17, 11, 7, 19, P.Y); g.spr(9, 12, ['######', '#oo###', '#o####', '.####.', '..##..'], m.flag);
      // a statue on a plinth
      uStone(g, 24, 24, 6, 4); g.rect(26, 17, 2, 7, P.Y); g.rect(25, 15, 4, 2, P.Y); g.set(26, 14, P.Y); g.vline(29, 13, 8, P.Y);
      if (st >= 2) uFlag(g, 12, 3, m.flag, 6); if (st >= 3) g.set(26, 14, P.o);
    },
    sawmill: function (g, m, st) {
      g.rect(0, 26, 32, 2, P.B); g.hline(0, 26, 32, P.l);
      mWalls(g, m, 3, 17, 16, 10); mRoof(g, m, 3, 17, 16, 4); mDoor(g, m, 9, 21, 4, 6);
      g.disc(24, 19, 6, 6, P.D); g.disc(24, 19, 4, 4, P.W); g.line(18, 19, 30, 19, P.D); g.line(24, 13, 24, 25, P.D); g.line(20, 15, 28, 23, P.D); g.line(28, 15, 20, 23, P.D);
      if (st >= 2) { g.disc(5, 8, 3, 3, P.A); g.set(5, 8, P.x); }
      if (st >= 3) uLogs(g, 1, 14, 2);
    },
    brickyard: function (g, m, st) {
      // a beehive kiln with a fire mouth and stacks of bricks
      g.disc(12, 22, 9, 8, '#c0623a'); g.disc(12, 22, 7, 6, '#d07a4a'); for (var r = 16; r < 28; r += 3) g.hline(4, r, 16, '#8a3e22');
      g.rect(9, 23, 6, 5, '#2a1a10'); uFire(g, 10, 26, 4); g.rect(16, 7, 3, 8, '#8a3e22'); uSmoke(g, 17, 5);
      for (var s = 0; s < (st >= 2 ? 3 : 2); s++) for (var b = 0; b < 3; b++) g.rect(22 + (b % 2), 25 - s * 2 - (b > 1 ? 6 : 0), 4, 2, b % 2 ? '#a84a2a' : '#c0623a');
      if (st >= 3) uBack(g, m, 'R');
      g.hline(22, 27, 8, '#8a3e22');
    },
    ironFoundry: function (g, m, st) {
      // a tall smelting furnace, molten iron, ore heap and bellows
      for (var y = 6; y < 28; y++) { var hw = 4 + Math.round((y - 6) * 0.25); g.hline(16 - hw, y, hw * 2, y % 3 ? '#7a7e86' : '#5a5e66'); g.set(16 - hw, y, '#9a9ea6'); }
      g.hline(12, 5, 8, '#b07a2a'); g.hline(13, 4, 6, '#ffd27a'); g.set(15, 2, '#ffb347'); g.set(17, 1, '#ffb347');
      g.rect(14, 20, 4, 4, '#2a1a10'); g.rect(15, 21, 2, 2, '#b07a2a'); g.line(18, 23, 22, 25, '#b07a2a'); g.rect(21, 25, 5, 2, P.Z); g.hline(22, 25, 3, '#ffb347');
      g.disc(5, 26, 4, 2, P.Z); g.set(4, 25, P.A); g.set(6, 26, '#a85a3a');
      if (st >= 2) { g.rect(25, 18, 5, 4, P.w); g.line(24, 20, 21, 21, P.D); }
      if (st >= 3) { g.rect(26, 26, 4, 2, P.A); g.rect(27, 24, 3, 2, P.A); }
    },
    grainMill: function (g, m, st) {
      g.rect(12, 12, 8, 16, m.wall); mWalls(g, m, 12, 12, 8, 16); mRoof(g, m, 12, 12, 8, 4); mDoor(g, m, 14, 22, 4, 6);
      var sc = m.k === 'eldwood' ? '#e8dcc0' : P.W;
      g.line(16, 9, 6, 1, sc); g.line(16, 9, 26, 1, sc); g.line(16, 9, 6, 17, sc); g.line(16, 9, 26, 17, sc);
      g.rect(5, 1, 3, 3, P.p); g.rect(25, 1, 3, 3, P.p); g.rect(5, 15, 3, 3, P.p); g.rect(25, 15, 3, 3, P.p); g.rect(15, 8, 2, 2, P.D);
      uSack(g, 6, 25); if (st >= 2) uSack(g, 22, 25); if (st >= 3) uSack(g, 25, 25);
    },
    bakery: function (g, m, st) {
      uBack(g, m, 'L');
      mWalls(g, m, 5, 18, 15, 10); mRoof(g, m, 5, 18, 15, 5); mDoor(g, m, 10, 22, 4, 6); mWin(g, m, 16, 21);
      g.disc(25, 23, 5, 5, '#c08a5a'); g.hline(20, 27, 11, '#8a5a3a'); g.rect(23, 24, 4, 4, '#2a1a10'); uFire(g, 24, 26, 2); g.rect(26, 16, 2, 3, '#8a5a3a'); uSmoke(g, 26, 14);
      g.disc(8, 13, 2, 1, '#d89a4a');
      if (st >= 2) { g.hline(1, 24, 4, P.D); g.disc(2, 23, 1, 1, '#d89a4a'); g.disc(4, 23, 1, 1, '#c07a2a'); }
      if (st >= 3) uFlag(g, 18, 9, m.flag, 5);
    },
    embassy: function (g, m, st) {
      mWalls(g, m, 4, 16, 24, 12); mRoof(g, m, 4, 16, 24, 4);
      for (var c = 6; c < 27; c += 5) { g.vline(c, 18, 10, m.wallL); g.vline(c + 1, 18, 10, m.wallD); }
      mDoor(g, m, 14, 22, 4, 6);
      uFlag(g, 8, 4, '#a8322a', 8); uFlag(g, 15, 2, '#2f5fa8', 9); uFlag(g, 22, 4, '#3f8a3a', 8);
      if (st >= 2) uFlag(g, 27, 6, m.trim, 6); if (st >= 3) uFlag(g, 3, 6, '#6a3a8a', 6);
    },
    relicVault: function (g, m, st) {
      // a squat vault with thick walls, a round iron door and a gold dome
      mWalls(g, m, 5, 15, 22, 13); g.hline(4, 14, 24, m.wallL); g.hline(4, 15, 24, m.wallD);
      g.disc(16, 13, 6, 4, P.o); g.rect(10, 13, 13, 2, P.o); g.hline(13, 10, 6, P.O); g.vline(16, 6, 3, P.o);
      g.disc(16, 22, 4, 4, P.x); g.disc(16, 22, 3, 3, P.X); g.set(16, 22, P.Z); g.hline(13, 22, 7, P.Z);
      g.rect(5, 18, 2, 8, P.Z); g.rect(25, 18, 2, 8, P.Z);
      if (st >= 2) { g.disc(3, 27, 2, 1, P.o); g.set(3, 26, P.O); }
      if (st >= 3) { g.rect(26, 24, 5, 4, P.w); g.hline(26, 24, 5, P.o); g.set(28, 23, P.O); }
    },
    tradeOffice: function (g, m, st) {
      mWalls(g, m, 3, 17, 17, 11); mRoof(g, m, 3, 17, 17, 5); mDoor(g, m, 9, 22, 4, 6); mWin(g, m, 5, 20); mWin(g, m, 15, 20);
      // hanging scales sign
      g.hline(15, 11, 6, P.D); g.vline(18, 11, 5, P.D); g.hline(15, 14, 7, P.o); g.vline(15, 15, 2, P.o); g.vline(21, 15, 2, P.o); g.hline(14, 17, 3, P.o); g.hline(20, 17, 3, P.o);
      // a loaded cart
      g.rect(21, 21, 9, 4, P.w); g.hline(21, 21, 9, P.D); uCrate(g, 22, 17); uSack(g, 26, 18); uWheel(g, 24, 26); g.line(30, 23, 31, 25, P.D);
      if (st >= 3) uFlag(g, 4, 6, m.flag, 6);
    },
    stonemason: function (g, m, st) {
      uBack(g, m, 'R');
      mWalls(g, m, 2, 18, 13, 10); mRoof(g, m, 2, 18, 13, 4); mDoor(g, m, 6, 22, 4, 6);
      uStone(g, 16, 23, 6, 5); uStone(g, 18, 19, 4, 4);
      // a half-carved statue
      uStone(g, 24, 24, 5, 4); g.rect(25, 14, 3, 10, P.Y); g.rect(24, 16, 5, 3, P.Y); g.rect(25, 12, 3, 2, P.Y);
      g.line(22, 14, 23, 17, P.D); g.set(22, 13, P.A);
      if (st >= 2) uStone(g, 9, 26, 4, 2); if (st >= 3) g.set(26, 13, P.o);
    },
    brewery: function (g, m, st) {
      mWalls(g, m, 3, 16, 20, 12); mRoof(g, m, 3, 16, 20, 5); mDoor(g, m, 10, 21, 5, 7); mWin(g, m, 5, 20); mWin(g, m, 18, 20);
      // a mug sign and barrels
      g.hline(17, 11, 7, P.D); g.vline(23, 11, 3, P.D); g.rect(21, 13, 4, 4, P.o); g.rect(21, 12, 4, 1, P.m); g.vline(25, 14, 2, P.o);
      uBarrel(g, 24, 23); uBarrel(g, 27, 23); if (st >= 2) uBarrel(g, 26, 18); if (st >= 3) { uBarrel(g, 0, 23); g.line(9, 13, 6, 10, P.m); g.line(14, 13, 17, 10, P.m); }
    },
    trapper: function (g, m, st) {
      uBack(g, m, 'L');
      // a log lodge with antlers over the door, a hanging net and traps
      g.rect(6, 17, 18, 11, P.w); for (var r = 17; r < 28; r += 2) g.hline(6, r, 18, P.D); g.vline(6, 17, 11, P.W); g.vline(23, 17, 11, P.W);
      mRoof(g, m, 6, 17, 18, 5); mDoor(g, m, 13, 22, 4, 6);
      g.spr(11, 9, ['#.#..#.#', '##....##', '.#....#.', '..####..'], P.p);
      for (var n = 0; n < 5; n++) { g.set(25 + n, 18 + (n % 2), P.S); g.vline(25 + n, 19, 5, n % 2 ? P.S : null); } g.vline(25, 15, 4, P.D);
      g.spr(25, 26, ['#.#.#', '#####'], P.x);
      if (st >= 2) g.spr(1, 26, ['#.#.#', '#####'], P.x); if (st >= 3) { g.rect(2, 20, 3, 2, '#8a5a3a'); g.set(1, 20, '#8a5a3a'); }
    },
    lodge: function (g, m, st) {
      // a long workfolk hall with a saw pit, a small kiln and a grain sack: all five crafts under one roof
      mWalls(g, m, 3, 17, 19, 11); mRoof(g, m, 3, 17, 19, 5); mDoor(g, m, 10, 22, 4, 6); mWin(g, m, 5, 20); mWin(g, m, 17, 20);
      g.disc(26, 24, 4, 4, '#c0623a'); g.rect(25, 25, 3, 3, '#2a1a10'); uFire(g, 25, 27, 3); g.rect(27, 16, 2, 4, '#8a3e22'); uSmoke(g, 28, 14);
      uLogs(g, 0, 26, 2); uSack(g, 15, 25);
      if (st >= 2) { g.disc(4, 10, 3, 3, P.A); g.set(4, 10, P.x); g.vline(4, 13, 4, P.D); }
      if (st >= 3) { uFlag(g, 12, 6, m.flag, 6); uCrate(g, 18, 9); }
    },
    deepForge: function (g, m, st) {
      // a forge cut into the mountain: rock face, a rune-lit arch, a great anvil and two chimneys
      for (var y = 3; y < 28; y++) { var hw = Math.min(15, 4 + Math.round((y - 3) * 0.6)); g.hline(16 - hw, y, hw * 2, y % 4 ? SB.rock : SB.rock2); g.set(16 - hw, y, SB.rockL); }
      g.hline(13, 3, 6, SB.turf); g.set(14, 2, SB.turfL);
      g.rect(9, 15, 14, 13, SB.faceD); g.hline(8, 14, 16, SB.rockL); pillar(g, 9, 15, 13); pillar(g, 21, 15, 13);
      g.rect(12, 18, 8, 10, '#2a1a10'); g.hline(13, 17, 6, '#2a1a10'); uFire(g, 13, 25, 6); g.rect(14, 22, 4, 1, '#ffb347');
      for (var r = 0; r < 4; r++) g.set(12 + r * 2, 15, '#7fd6ff');
      uAnvil(g, 24, 23); g.rect(4, 6, 3, 9, SB.faceD); uSmoke(g, 5, 4); g.rect(5, 7, 1, 2, '#e0702a');
      if (st >= 2) { g.rect(25, 8, 3, 8, SB.faceD); uSmoke(g, 26, 6); }
      if (st >= 3) { g.set(15, 10, '#7fd6ff'); g.set(16, 10, '#bff0ff'); g.set(17, 10, '#7fd6ff'); g.set(16, 9, '#7fd6ff'); }
    },
    heartTree: function (g, m, st) {
      // a giant old tree with a door in its trunk, roots spreading, lanterns in the branches
      var w = st >= 3 ? 14 : st >= 2 ? 13 : 11;
      g.rect(12, 14, 8, 14, EW.bark); g.vline(13, 14, 14, EW.barkD); g.vline(18, 14, 14, EW.barkD);
      g.line(12, 27, 6, 28, EW.bark); g.line(19, 27, 26, 28, EW.bark); g.line(12, 25, 8, 28, EW.barkD); g.line(19, 25, 24, 28, EW.barkD);
      g.disc(16, 8, w, 7, EW.leaf); g.disc(9, 9, 6, 4, EW.leaf2); g.disc(23, 9, 6, 4, EW.leaf2); g.disc(16, 4, 7, 3, EW.leaf2);
      for (var i = 4; i < 29; i += 3) g.set(i, 5 + (i % 4), EW.leafL);
      g.rect(14, 20, 4, 8, P.D); g.hline(15, 19, 2, P.D); g.set(17, 24, '#ffd27a');
      lantern(g, 8, 12); lantern(g, 24, 12); if (st >= 2) { lantern(g, 12, 13); lantern(g, 20, 13); }
      if (st >= 3) { g.set(16, 1, '#e8f4ff'); g.set(10, 3, '#e8f4ff'); g.set(22, 3, '#e8f4ff'); }
    },
    sunChapel: function (g, m, st) {
      // a white chapel with a gold sun disc on its spire and a stained-glass window
      mWalls(g, m, 7, 16, 18, 12); mRoof(g, m, 7, 16, 18, 6); mDoor(g, m, 14, 22, 4, 6);
      mWalls(g, m, 13, 6, 6, 10); g.hline(12, 5, 8, m.roof); g.hline(13, 4, 6, m.roof); g.hline(14, 3, 4, m.roof);
      g.disc(16, 0, 2, 2, P.o); g.set(16, 0, P.O); g.set(13, 0, P.o); g.set(19, 0, P.o);
      g.disc(16, 10, 2, 2, '#e0b030'); g.set(16, 10, '#ffe070');
      g.rect(9, 19, 2, 4, '#5a8ad8'); g.set(9, 20, '#d84a3a'); g.rect(21, 19, 2, 4, '#5a8ad8'); g.set(22, 21, '#e0b030');
      if (st >= 2) { uFlag(g, 3, 11, P.o, 7); uFlag(g, 27, 11, P.o, 7); }
      if (st >= 3) { g.hline(6, 27, 20, P.O); g.set(11, 26, P.o); g.set(21, 26, P.o); }
    },
  };
  function drawUnique(id, people, st) {
    var g = new Grid(32, 32), m = MAT[people] || MAT.highmarch;
    UNIQ[id](g, m, st);
    return finish(g, id);
  }
  function curPeople() { try { return (typeof S !== 'undefined' && S && S.people) || 'highmarch'; } catch (e) { return 'highmarch'; } }
  // lvl picks the growth stage: 1 (levels 1-4), 2 (5-9), 3 (10 and up); no level shows stage 2
  function bStage(lvl) { return lvl == null ? 2 : lvl >= 10 ? 3 : lvl >= 5 ? 2 : 1; }
  function building(id, cls, people, lvl) {
    people = people || curPeople();
    var st = bStage(lvl), key = id + '|' + people + '|' + st;
    if (!BCACHE[key]) BCACHE[key] = (UNIQ[id] && people !== 'ashen' ? drawUnique(id, people, st) : drawBuilding(id, people)).svg('%CLS%');
    return BCACHE[key].replace('%CLS%', cls || 'bart');
  }

  // ---------- units (20x20) ----------
  var TR = {
    // Highmarch: crimson and gold, silver helms, kite shields with a gold sun boss
    highmarch: { tunic: '#a8322a', trim: '#e0b030', helm: '#c4c9cf', shield: 'kite', sc: '#a8322a', boss: '#e0b030' },
    // Stoneborn Clans: slate blue and bronze, braided beards, round shields
    stoneborn: { tunic: '#4a6a8a', trim: '#b07a3a', helm: '#8a9098', shield: 'round', sc: '#b07a3a', beard: '#8a5a2b', short: 1 },
    // Eldwood Kin: moss green and silver, hoods
    eldwood: { tunic: '#4a7a3a', trim: '#c4c9cf', helm: '#c4c9cf', shield: 'round', sc: '#3f6a2c' },
    // Ashen Host (Dec 13): ash-grey orcs with tusks, charcoal armour with ember glints
    ashen: { tunic: '#3a3a40', trim: '#e0702a', helm: '#2a2a2e', shield: 'kite', sc: '#4a4a52', boss: '#e0702a', skin: '#8a8478', tusk: 1 }
  };
  // h: helmet style, w: weapon, s: shield, m: mount, x: special
  var USPEC = {
    hm1: { h: 'crest', w: 'sword', s: 1 }, hm2: { h: 'crest', w: 'halberd', s: 1, heavy: 1 }, hm3: { h: 'crest', w: 'longsword', m: 'horse' },
    hm4: { h: 'cap', w: 'spear', m: 'horse', light: 1 }, hm5: { h: 'crest', w: 'lance', m: 'horse' }, hm6: { h: 'crest', w: 'sunblade', m: 'horse', s: 1, heavy: 1, barding: 1 },
    hm7: { x: 'ram' }, hm8: { x: 'cat' }, hm9: { x: 'chief', h: 'crown' }, hm10: { x: 'settler' },
    sb1: { h: 'none', w: 'club' }, sb2: { h: 'horn', w: 'pike', s: 1 }, sb3: { h: 'horn', w: 'axe', s: 1 },
    sb4: { h: 'cap', w: 'lantern' }, sb5: { h: 'horn', w: 'spear', m: 'goat', s: 1 }, sb6: { h: 'horn', w: 'hammer', m: 'goat', s: 1, heavy: 1, barding: 1 },
    sb7: { x: 'ram' }, sb8: { x: 'cat' }, sb9: { x: 'chief', h: 'crown' }, sb10: { x: 'settler' },
    ew1: { h: 'hood', w: 'spear', s: 1 }, ew2: { h: 'hood', w: 'glaive' }, ew3: { h: 'hood', w: 'bow', m: 'stag', light: 1 },
    ew4: { h: 'cap', w: 'bow', m: 'stag' }, ew5: { h: 'hood', w: 'staff', m: 'stag' }, ew6: { h: 'cap', w: 'lance', m: 'stag', s: 1, heavy: 1 },
    ew7: { x: 'ram' }, ew8: { x: 'tre' }, ew9: { x: 'chief', h: 'crown' }, ew10: { x: 'settler' },
    ax1: { h: 'horn', w: 'spear', s: 1 }, ax2: { h: 'none', w: 'cleaver' }, ax3: { x: 'ogre' },
    ax4: { h: 'none', w: 'horn', m: 'pony', bat: 1 }, ax5: { h: 'horn', w: 'axe', m: 'rhino' }, ax6: { h: 'crest', w: 'lance', m: 'wyrm', s: 1, heavy: 1 },
    ax7: { x: 'ogre', two: 1 }, ax8: { x: 'slag' }, ax9: { x: 'ram', ember: 1 }, ax10: { x: 'ogre', king: 1 }
  };
  var UCACHE = {};
  function person(g, ox, oy, tr, sp, mounted) {
    var tun = sp.heavy ? sh(tr.tunic, -0.15) : tr.tunic;
    // head
    var face = tr.skin || P.f;
    g.rect(ox + 7, oy + 3, 4, 4, face); g.set(ox + 8, oy + 5, tr.tusk ? '#b07a2a' : P.k); g.set(ox + 10, oy + 5, tr.tusk ? '#b07a2a' : P.k);
    if (tr.tusk) { g.set(ox + 7, oy + 6, '#ece2c4'); g.set(ox + 10, oy + 6, '#ece2c4'); }
    // helmet
    switch (sp.h) {
      case 'crest': g.rect(ox + 7, oy + 2, 4, 2, tr.helm); g.rect(ox + 7, oy, 4, 2, P.R); break;
      case 'horn': g.rect(ox + 7, oy + 2, 4, 2, tr.helm); g.set(ox + 6, oy + 1, P.m); g.set(ox + 6, oy + 2, P.m); g.set(ox + 11, oy + 1, P.m); g.set(ox + 11, oy + 2, P.m); break;
      case 'cap': g.rect(ox + 7, oy + 2, 4, 2, tr.helm); g.set(ox + 9, oy + 1, tr.helm); break;
      case 'hood': g.rect(ox + 6, oy + 2, 6, 2, tr.tunic); g.vline(ox + 6, oy + 3, 3, tr.tunic); g.vline(ox + 11, oy + 3, 3, tr.tunic); break;
      case 'crown': g.rect(ox + 7, oy + 2, 4, 1, P.o); g.set(ox + 7, oy + 1, P.o); g.set(ox + 9, oy + 1, P.o); g.set(ox + 10, oy + 1, P.o); g.rect(ox + 7, oy + 3, 4, 1, P.h); break;
      case 'laurel': g.rect(ox + 7, oy + 2, 4, 1, P.h); g.set(ox + 6, oy + 3, P.N); g.set(ox + 11, oy + 3, P.N); g.hline(ox + 7, oy + 2, 4, P.N); break;
      default: g.rect(ox + 7, oy + 2, 4, 1, P.h); g.set(ox + 7, oy + 3, P.h);
    }
    if (tr.beard) { g.rect(ox + 7, oy + 6, 4, 2, tr.beard); g.set(ox + 8, oy + 8, tr.beard); g.set(ox + 10, oy + 8, tr.beard); }
    // body
    g.rect(ox + 6, oy + 7, 6, mounted ? 4 : 5, tun); g.hline(ox + 6, oy + 7, 6, sh(tun, 0.2)); g.hline(ox + 6, oy + (mounted ? 10 : 10), 6, tr.trim);
    if (sp.heavy) { g.rect(ox + 7, oy + 8, 4, 2, P.A); }
    // arms
    g.vline(ox + 5, oy + 8, 3, face); g.vline(ox + 12, oy + 8, 3, face);
    if (tr.short) { g.vline(ox + 5, oy + 7, 5, tun); g.vline(ox + 12, oy + 7, 5, tun); }
    if (!mounted) { var lh = tr.short ? 2 : 4; g.rect(ox + 7, oy + 12, 2, lh, sh(tun, -0.3)); g.rect(ox + 10, oy + 12, 2, lh, sh(tun, -0.3)); g.hline(ox + 6, oy + 12 + lh, 3, P.D); g.hline(ox + 10, oy + 12 + lh, 3, P.D); }
    // weapon in right hand (x≈13)
    switch (sp.w) {
      case 'spear': g.vline(ox + 13, oy + 1, 16, P.w); g.set(ox + 13, oy, P.Y); g.set(ox + 13, oy + 1, P.Y); g.set(ox + 12, oy + 1, P.Y); g.set(ox + 14, oy + 1, P.Y); break;
      case 'sword': g.vline(ox + 13, oy + 3, 6, P.Y); g.hline(ox + 12, oy + 9, 3, P.o); g.set(ox + 13, oy + 10, P.D); break;
      case 'axe': g.vline(ox + 13, oy + 3, 9, P.w); g.rect(ox + 14, oy + 3, 2, 3, P.Y); g.set(ox + 12, oy + 4, P.Y); break;
      case 'club': g.vline(ox + 13, oy + 4, 8, P.w); g.rect(ox + 13, oy + 2, 2, 4, P.D); break;
      case 'staff': g.vline(ox + 13, oy + 1, 16, P.D); g.rect(ox + 12, oy, 3, 2, P.N); g.set(ox + 13, oy, '#c8f08a'); break;
      case 'longsword': g.vline(ox + 13, oy, 9, P.Y); g.vline(ox + 14, oy + 1, 7, P.A); g.hline(ox + 11, oy + 9, 5, P.o); g.vline(ox + 13, oy + 10, 2, P.D); break;
      case 'sunblade': g.vline(ox + 13, oy + 1, 8, P.O); g.vline(ox + 14, oy + 2, 6, P.o); g.hline(ox + 11, oy + 9, 5, P.o); g.set(ox + 13, oy, '#fff6c0'); g.vline(ox + 13, oy + 10, 2, P.D); break;
      case 'emberblade': g.vline(ox + 13, oy + 2, 7, '#e0702a'); g.vline(ox + 14, oy + 3, 5, '#ffb347'); g.hline(ox + 12, oy + 9, 3, P.Z); g.vline(ox + 13, oy + 10, 2, P.z); break;
      case 'halberd': g.vline(ox + 13, oy, 17, P.D); g.rect(ox + 14, oy + 2, 2, 3, P.Y); g.set(ox + 16, oy + 3, P.Y); g.set(ox + 12, oy + 2, P.Y); g.set(ox + 13, oy, P.Y); break;
      case 'pike': g.vline(ox + 13, oy - 1, 18, P.w); g.vline(ox + 13, oy - 1, 3, P.Y); g.set(ox + 12, oy + 1, P.Y); g.set(ox + 14, oy + 1, P.Y); break;
      case 'lance': g.vline(ox + 13, oy - 1, 15, P.W); g.vline(ox + 13, oy - 1, 2, P.Y); g.rect(ox + 14, oy + 1, 3, 2, tr.trim); g.rect(ox + 12, oy + 9, 3, 2, P.x); break;
      case 'glaive': g.vline(ox + 13, oy + 3, 14, P.D); g.vline(ox + 14, oy, 4, P.Y); g.set(ox + 13, oy + 1, P.Y); g.set(ox + 13, oy + 2, P.Y); g.set(ox + 15, oy + 1, P.A); break;
      case 'bow': g.vline(ox + 14, oy + 2, 11, P.W); g.set(ox + 13, oy + 1, P.W); g.set(ox + 13, oy + 13, P.W); g.vline(ox + 12, oy + 2, 11, P.m); g.hline(ox + 9, oy + 7, 4, P.D); break;
      case 'horn': g.rect(ox + 12, oy + 7, 3, 2, '#d8cbb0'); g.set(ox + 15, oy + 6, '#d8cbb0'); g.set(ox + 11, oy + 8, P.D); g.vline(ox + 6, oy + 7, 4, P.W); break; // signal horn, coil of rope
      case 'cleaver': g.vline(ox + 13, oy + 5, 7, P.D); g.rect(ox + 14, oy + 3, 2, 5, P.X); g.set(ox + 16, oy + 3, P.X); g.set(ox + 16, oy + 2, P.X); g.vline(ox + 15, oy + 4, 3, '#e0702a'); break;
      case 'hammer': g.vline(ox + 13, oy + 4, 9, P.w); g.rect(ox + 12, oy + 1, 4, 3, P.X); g.hline(ox + 12, oy + 1, 4, P.Y); break;
      case 'lantern': g.vline(ox + 13, oy + 5, 4, P.D); g.rect(ox + 12, oy + 9, 3, 3, '#ffd27a'); g.set(ox + 13, oy + 10, '#fff0b0'); g.hline(ox + 12, oy + 8, 3, P.D); break;
    }
    // shield on the left arm
    if (sp.s) {
      if (tr.shield === 'scutum') { g.rect(ox + 2, oy + 7, 4, 7, tr.sc); g.set(ox + 3, oy + 10, P.o); g.set(ox + 4, oy + 10, P.o); }
      else if (tr.shield === 'kite') { g.rect(ox + 2, oy + 7, 4, 5, tr.sc); g.rect(ox + 3, oy + 12, 2, 2, tr.sc); if (tr.boss) { g.set(ox + 3, oy + 9, tr.boss); g.set(ox + 4, oy + 9, tr.boss); } }
      else { g.disc(ox + 4, oy + 10, 2, 3, tr.sc); g.set(ox + 4, oy + 10, P.o); }
    }
  }
  function mount(g, ox, oy, kind, col, sp) {
    if (kind === 'goat') { // stocky mountain goat with curled horns and a beard
      col = col || '#c8bfa8';
      g.rect(ox + 4, oy + 11, 10, 4, col); g.hline(ox + 4, oy + 11, 10, sh(col, 0.15)); g.rect(ox + 13, oy + 8, 3, 4, col); g.rect(ox + 14, oy + 7, 4, 3, col);
      g.set(ox + 17, oy + 8, P.k); g.set(ox + 16, oy + 11, P.s); g.set(ox + 16, oy + 12, P.s);
      g.set(ox + 14, oy + 5, P.x); g.set(ox + 13, oy + 4, P.x); g.set(ox + 12, oy + 5, P.x); g.set(ox + 12, oy + 6, P.x); g.set(ox + 15, oy + 6, P.x);
      g.set(ox + 3, oy + 10, col); for (var i = 0; i < 4; i++) g.rect(ox + 5 + i * 3 - (i > 1 ? 1 : 0), oy + 15, 1, 3, sh(col, -0.35));
    } else if (kind === 'stag') {
      col = col || '#a8784a'; horse(g, ox, oy, col); g.rect(ox + 3, oy + 11, 2, 2, P.m);
      g.set(ox + 16, oy + 4, P.s); g.set(ox + 16, oy + 3, P.s); g.set(ox + 15, oy + 2, P.s); g.set(ox + 17, oy + 2, P.s); g.set(ox + 18, oy + 4, P.s); g.set(ox + 18, oy + 3, P.s); g.set(ox + 19, oy + 2, P.s); g.set(ox + 14, oy + 1, P.s); g.set(ox + 19, oy + 1, P.s);
    } else if (kind === 'pony') { // shaggy ash-grey steppe pony with a dark mane
      horse(g, ox, oy, '#857c6e'); g.vline(ox + 13, oy + 6, 4, P.z); g.set(ox + 14, oy + 5, P.z); g.vline(ox + 2, oy + 10, 5, P.z);
    } else if (kind === 'wyrm') { // bog wyrm: long, low, scaled, wingless, tail to the left
      col = col || '#4f5a3a';
      g.rect(ox + 3, oy + 11, 12, 4, col); g.hline(ox + 3, oy + 11, 12, sh(col, 0.2)); g.hline(ox + 4, oy + 14, 10, sh(col, -0.25));
      g.rect(ox + 14, oy + 10, 3, 3, col); g.rect(ox + 16, oy + 11, 4, 2, col); g.set(ox + 17, oy + 11, '#b07a2a'); g.hline(ox + 16, oy + 13, 3, P.m);
      g.line(ox + 3, oy + 13, ox, oy + 16, col); g.set(ox, oy + 17, col);
      for (var wl = 0; wl < 4; wl++) g.rect(ox + 4 + wl * 3, oy + 15, 2, 2, sh(col, -0.35));
      for (var sc = 0; sc < 5; sc++) g.set(ox + 5 + sc * 2, oy + 10, sh(col, -0.3));
    } else if (kind === 'rhino') { // ash rhino: heavy grey body, nose horn, ember eye
      col = col || '#77726a';
      g.rect(ox + 2, oy + 10, 14, 5, col); g.hline(ox + 2, oy + 10, 14, sh(col, 0.15)); g.rect(ox + 14, oy + 9, 4, 5, col); g.rect(ox + 17, oy + 11, 2, 3, col);
      g.set(ox + 19, oy + 10, '#ece2c4'); g.set(ox + 19, oy + 9, '#ece2c4'); g.set(ox + 18, oy + 8, '#ece2c4'); g.set(ox + 16, oy + 10, '#b07a2a'); g.set(ox + 15, oy + 8, col);
      g.set(ox + 1, oy + 11, col); for (var rh = 0; rh < 4; rh++) g.rect(ox + 3 + rh * 3 + (rh > 1 ? 1 : 0), oy + 15, 2, 3, sh(col, -0.3));
    } else if (kind === 'wolf') {
      col = col || '#6b6f76';
      g.rect(ox + 3, oy + 11, 12, 4, col); g.hline(ox + 3, oy + 11, 12, sh(col, 0.15)); g.rect(ox + 14, oy + 8, 4, 4, col); g.rect(ox + 17, oy + 10, 2, 2, col);
      g.set(ox + 14, oy + 7, col); g.set(ox + 16, oy + 7, col); g.set(ox + 16, oy + 9, '#ffb347'); g.set(ox + 18, oy + 11, P.k);
      g.line(ox + 3, oy + 11, ox, oy + 8, col); for (var w = 0; w < 4; w++) g.rect(ox + 4 + w * 3, oy + 15, 1, 4, sh(col, -0.3));
    } else horse(g, ox, oy, col);
    if (sp && sp.barding) { g.rect(ox + 5, oy + 12, 8, 2, sp.bcol || '#8a2a22'); g.hline(ox + 5, oy + 14, 8, P.o); }
  }
  function horse(g, ox, oy, col) {
    col = col || '#8a5a2b';
    g.rect(ox + 3, oy + 10, 12, 5, col); g.hline(ox + 3, oy + 10, 12, sh(col, 0.15));
    g.rect(ox + 14, oy + 6, 3, 5, col); g.rect(ox + 15, oy + 5, 4, 3, col); g.set(ox + 18, oy + 6, P.k); g.vline(ox + 13, oy + 6, 4, P.h);
    g.vline(ox + 2, oy + 10, 4, P.h);
    for (var i = 0; i < 4; i++) g.rect(ox + 4 + i * 3 - (i > 1 ? 1 : 0), oy + 15, 1, 4, sh(col, -0.25));
  }
  function drawUnit(id) {
    var u = UNIT[id]; if (!u) return null;
    var g = new Grid(20, 20), sp = USPEC[id];
    if (u.people === 'nature') { drawMonster(g, id); g.outline(P.k); return g; }
    var tr = TR[u.people] || TR.highmarch;
    if (!sp) sp = { h: 'cap', w: 'spear' };
    switch (sp.x) {
      case 'ram':
        g.rect(2, 7, 15, 2, P.D); g.rect(1, 6, 3, 4, P.X); // log with metal head
        g.line(4, 6, 9, 2, P.W); g.line(15, 6, 10, 2, P.W); g.hline(8, 2, 4, P.W); g.rect(4, 10, 12, 4, P.w);
        g.disc(6, 15, 2, 2, P.D); g.disc(14, 15, 2, 2, P.D); g.set(6, 15, P.W); g.set(14, 15, P.W);
        if (sp.ember) { g.rect(1, 6, 3, 4, P.Z); g.set(1, 7, '#b07a2a'); g.set(2, 8, '#e0702a'); g.rect(4, 10, 12, 4, '#3a3a40'); g.hline(4, 10, 12, '#e0702a'); } break;
      case 'cat': case 'tre':
        g.rect(3, 13, 14, 3, P.w); g.disc(5, 17, 1, 1, P.D); g.disc(15, 17, 1, 1, P.D);
        g.line(6, 13, 9, 6, P.D); g.line(13, 13, 10, 6, P.D); g.line(9, 8, 17, 1, P.W); g.rect(15, 0, 3, 3, P.X);
        if (sp.x === 'tre') { g.rect(3, 9, 3, 4, P.x); } break;
      case 'slag': // orc catapult with a glowing pot of molten slag
        g.rect(3, 13, 14, 3, P.D); g.disc(5, 17, 1, 1, P.z); g.disc(15, 17, 1, 1, P.z);
        g.line(6, 13, 9, 6, P.Z); g.line(13, 13, 10, 6, P.Z); g.line(9, 8, 16, 2, P.D); g.rect(15, 0, 4, 3, P.Z); g.rect(16, 0, 2, 1, '#ffb347'); g.set(17, 1, '#e0702a'); g.set(14, 3, '#e0702a'); break;
      case 'ogre': { // a hulking ogre filling the frame; two heads for the Twinjaw
        var sk = '#8a7258', ar = sp.two ? '#2a2a2e' : '#4a4a52';
        g.rect(4, 7, 12, 8, ar); g.hline(4, 7, 12, sh(ar, 0.25)); g.rect(6, 9, 8, 3, P.A); g.hline(4, 14, 12, '#e0702a');
        g.rect(2, 8, 2, 7, sk); g.rect(16, 8, 2, 7, sk); g.rect(5, 15, 4, 4, sh(ar, -0.3)); g.rect(11, 15, 4, 4, sh(ar, -0.3)); g.hline(4, 19, 5, P.z); g.hline(11, 19, 5, P.z);
        (sp.two ? [4, 12] : [8]).forEach(function (hx) { g.rect(hx, 2, 4, 5, sk); g.set(hx + 1, 4, '#b07a2a'); g.set(hx + 2, 4, '#b07a2a'); g.set(hx, 6, '#ece2c4'); g.set(hx + 3, 6, '#ece2c4'); g.hline(hx, 2, 4, P.Z); });
        if (sp.king) { g.rect(7, 0, 6, 2, '#7a6a3a'); g.set(7, 0, P.Z); g.set(9, 0, P.Z); g.set(12, 0, P.Z); g.rect(4, 7, 12, 1, P.z); } // the crown of broken crowns
        g.vline(18, 3, 12, P.D); g.rect(17, 0, 3, 4, P.X); g.set(18, 1, '#e0702a'); // iron-bound maul
        break; }
      case 'settler':
        g.rect(7, 6, 11, 7, P.p); g.hline(7, 6, 11, P.s); g.rect(7, 12, 11, 2, P.w); g.disc(9, 15, 1, 1, P.D); g.disc(16, 15, 1, 1, P.D);
        person(g, -6, 1, tr, { h: 'none', w: 'none' }); break;
      case 'chief':
        person(g, 0, 1, tr, { h: sp.h, w: 'none' }); g.rect(13, 7, 3, 4, P.p); g.hline(13, 7, 3, P.S); g.hline(13, 10, 3, P.S); break;
      default:
        if (sp.m) { mount(g, 0, 0, sp.m, sp.m === 'horse' ? (u.people === 'ashen' ? '#2a2a2e' : sp.heavy ? '#5a3a22' : (sp.light ? '#c08a4a' : '#8a5a2b')) : (sp.heavy && sp.m === 'goat' ? '#8a847a' : null), { barding: sp.barding, bcol: u.people === 'ashen' ? '#4a4a52' : tr.sc }); person(g, -1, -2, tr, sp, true); if (sp.bat) { g.rect(2, 4, 3, 2, P.Z); g.set(1, 3, P.Z); g.set(5, 3, P.Z); g.set(0, 2, P.Z); g.set(6, 2, P.Z); g.set(3, 4, '#b07a2a'); } if (sp.bird) { g.rect(14, 1, 3, 2, P.D); g.set(13, 0, P.D); g.set(17, 0, P.D); g.set(17, 1, P.o); } }
        else person(g, 1, 1, tr, sp);
    }
    g.outline(P.k);
    return g;
  }
  // ---------- monsters ----------
  var AN = {
    mo1: ['..........', '..........', '..........', '...xx.....', '..xXXXx...', '.xXXXXXXx.', 'kXXXXXXXXx', '.xx..x..xx'], // rat
    mo2: ['..........', 'z..z..z..z', '.z.zzzz.z.', '..zZZZZz..', 'zzZRZZRZzz', '..zZZZZz..', '.z.zzzz.z.', 'z..z..z..z'], // spider
    mo3: ['..........', '......nn..', '.....nNNk.', '....nN.Rr.', '...nN.....', '.nNNn.....', 'nN.nNNNNn.', '.nNNnnnnN.'], // snake
    mo4: ['x.......x.', 'xx.....xx.', 'xxx.Z.xxx.', 'xxxxZZxxxx', '.xxZRZRxx.', '..xZZZZx..', '...x..x...', '..........'], // bat
    mo5: ['..........', '..DDDDD...', '.DwwwwwD..', 'DwwwwwwwDm', 'DwwwwwwwwD', '.DwwwwwwD.', '..D.D.D.D.', '..D.D.D.D.'], // boar
    mo6: ['........xx', '.......xXk', 'xxxxxxxXX.', 'XXXXXXXXX.', 'XXXXXXXXX.', 'xXXXXXXXx.', '.x.x..x.x.', '.x.x..x.x.'], // wolf
    mo7: ['.ww....ww.', 'wDDDDDDDDw', 'DDDDDDDDDD', 'DDDDDDDDDk', 'DDDDDDDDDD', 'DDDDDDDDDD', '.DD.DD.DD.', '.DD.DD.DD.'], // bear
    mo8: ['..........', '..........', '.......TTT', 'TTTTTTTTTk', 'TgTgTgTgTm', '.TTTTTTTTT', 'T.T....T.T', '..........'], // crocodile
    mo9: ['........QQ', 'QQQQQQQQQk', 'QhQQhQQhQQ', 'QQQhQQhQQm', 'QhQQhQQhQQ', 'QQQQQQQQQ.', '.Q.Q..Q.Q.', '.Q.Q..Q.Q.'], // tiger
    mo10: ['....wwwwww', '..wwwwwwwk', 'wwwwwwwwww', 'wwwwwwwwww', 'wwwwwwwwwm', 'wwwwwwwww.', '.spire.spire.spire.', '.ww.ww.w..'] // woolly mammoth
  };
  // redrawn beasts: 18x12 at full resolution
  var AN2 = {"mo1": [{"b": "#7a6e62", "d": "#5a5048", "p": "#d89a9a", "e": "#1a1a1a", "w": "#efe8d8"}, ["..................", "..................", "..................", "..................", "...........pb.....", "........bbbbbbb...", ".....bbbbbbbbbeb..", "....bbbbbbbbbbbbbp", "...dbbbbbbbbbbbw..", "pp.dddbbbbbbbbb...", "..pp.d.d...d.d....", ".................."]], "mo2": [{"b": "#2a2a2e", "d": "#1a1a1a", "r": "#d84a3a", "h": "#5a3a6e", "y": "#e0b030"}, ["..................", "..................", "...d..........d...", "....d..dddd..d....", ".dd..dbbbbbbd..dd.", "...ddbbhbbhbbdd...", "...dbbbbbbbbbbd...", "ddddbbrbbbbrbbdddd", "...dbbbbbbbbbbd...", "..d.dbbbybbbbd.d..", ".d..d.dbbbbd.d..d.", "d..d..........d..d"]], "mo3": [{"g": "#3f7a3a", "G": "#6ab84a", "d": "#2c5a24", "r": "#d84a3a", "e": "#ffe070", "y": "#c8d070"}, ["..................", "..................", "............ggg...", "...........gGGgg..", "...........gegGgr.", "..........ggGgg..r", "..........gg......", "...gggg...gg......", "..gGGGgg.ggG......", ".gGyyyGGgGGg......", "gGg...gGGGg.......", "gg.....ggg........"]], "mo4": [{"b": "#3a3a40", "w": "#5a5a62", "r": "#d84a3a", "p": "#9a6a7a"}, ["..................", "bb..............bb", "bwb............bwb", "bwwb...b..b...bwwb", "bwwwb..bbbb..bwwwb", "bwwwwbbbbbbbbwwwwb", ".bwwwbbrbbrbbwwwb.", "..bwwwbbbbbbwwwb..", "...bwb.bppb.bwb...", "....b..b..b..b....", "..................", ".................."]], "mo5": [{"b": "#6b4a2a", "d": "#4a3220", "l": "#8a6a42", "w": "#efe8d8", "e": "#1a1a1a", "p": "#c08a7a"}, ["..................", "..................", "..................", "....d.d.d.d.......", "...dbbbbbbbbbd....", "..dbbbbbbbbbbbbd..", ".dbblbbbbbbbbbebd.", "dbblllbbbbbbbbbbpp", ".bbbbbbbbbbbbbbwpp", "..bbbbbbbbbbbbb.w.", "..dd.dd....dd.dd..", "..dd.dd....dd.dd.."]], "mo6": [{"g": "#7a7a82", "d": "#55555c", "l": "#a8a8b0", "e": "#ffe070", "k": "#1a1a1a"}, ["..................", "..................", "..............d.d.", "..............dgd.", ".............ggeg.", "d...gggggggggggggg", "dd.gglllllllggggg.", ".ddgggggggggggg...", "...ggggggggggg....", "...gg.gg...gg.gg..", "...gg.gg...gg.gg..", "...dd.dd...dd.dd.."]], "mo7": [{"b": "#5a3a22", "d": "#3a2414", "l": "#7a5432", "e": "#1a1a1a", "n": "#2a1a10"}, ["..................", "...........bb.bb..", "..........bbbbbbb.", "....bbbbbbbbbbebbb", "...bbbbbbbbbbbbbbn", "..bbllbbbbbbbbbbb.", "..bblllbbbbbbbbb..", "..bbbbbbbbbbbbbb..", "..bbbbbbbbbbbbbb..", "..bbb.bbb..bbb.bb.", "..bbb.bbb..bbb.bb.", "..ddd.ddd..ddd.dd."]], "mo8": [{"g": "#4a6a3a", "d": "#2f4a26", "l": "#7a9a52", "y": "#c8b868", "e": "#ffb347", "w": "#efe8d8"}, ["..................", "..........d...d...", ".........dgd.dgd..", "...d....dggggggd..", "..dgd..dgggggeggg.", "..dggddggglgggwgww", "...dgggggllggggggg", "....dggggyyyygggg.", "...ddgggyyyyyggd..", "..d.ggg..ggg.gg...", ".d..gg....gg..gg..", "....dd....dd..dd.."]], "mo9": [{"b": "#3a3a48", "d": "#22222c", "l": "#5a5a6e", "e": "#8af0a0", "k": "#111111"}, ["..................", "..................", "..............d.d.", "..............bbb.", ".............bbebb", "d...bbbbbbbbbbbbbk", "bd.bblbblbbbbbbb..", ".bbbbbbbbbbbbbbb..", "...bbbbbbbbbbbbb..", "...bb.bb...bb.bb..", "...bb.bb...bb.bb..", "...dd.dd...dd.dd.."]], "mam": [{"b": "#7a5432", "d": "#5a3a22", "l": "#9a6e42", "w": "#f4f4f0", "e": "#1a1a1a"}, ["......bbbbbb......", "....bbbbbbbbbb....", "...bblbbbbbbbbbb..", "..bblllbbbbbbbbebb", "..bbbbbbbbbbbbbbbb", "..bbbbbbbbbbbbbbbb", "..bbbbbbbbbbbbbbwb", "..bbbbbbbbbbbbbbbw", "..bbbbbbbbbbbbbdbw", "..bbb.bbb..bbb.bw.", "..bbb.bbb..bbb.b..", "..ddd.ddd..ddd.d.."]]};
  // wildland monsters: 18x14 at full resolution
  var MON = {"mo1": [{"g": "#6a8a3a", "d": "#4a6a2a", "e": "#ffe070", "b": "#6b4a2a", "s": "#c4c9cf", "r": "#a8322a", "k": "#1a1a1a"}, ["..........s.......", ".........sss......", "..........b.......", "...g...g..b.......", "...gg.gg..b.......", "....ggggg.b.......", "....gegeg.b.......", "....ggkgg.b.......", ".....ggg..b.......", "...rrrrrrgb.......", "..g.rrrrr.b.......", "....rrrrr.b.......", "....gg.gg.........", "...dd...dd........"]], "mo2": [{"b": "#2a2a2e", "d": "#1a1a1a", "r": "#d84a3a", "h": "#5a3a6e", "y": "#e0b030"}, ["..................", "..................", "..................", "...d..........d...", "....d..dddd..d....", ".dd..dbbbbbbd..dd.", "...ddbbhbbhbbdd...", "...dbbbbbbbbbbd...", "ddddbbrbrrbrbbdddd", "...dbbbbbbbbbbd...", "..d.dbbbybbbbd.d..", ".d..d.dbbbbd.d..d.", "d..d..........d..d", ".................."]], "mo3": [{"g": "#4a6a3a", "G": "#7a9a52", "d": "#2f4a26", "r": "#d84a3a", "e": "#ffe070", "w": "#efe8d8", "m": "#3a5a3a"}, ["..................", "...........ggg....", "..........gGGgg...", ".........gGegGgg..", ".........ggGggwgr.", "........ggg.w.w..r", "........gGg.......", "...ggg..gGg.......", "..gGGgg.gGg.......", ".gGgdgGggGg.......", "gGg...gGGg........", "mmmmmmmmmmmmmmmmm.", ".mmmmmmmmmmmmmmm..", ".................."]], "mo4": [{"b": "#3a3a40", "w": "#5a3a6e", "r": "#e0702a", "p": "#9a6a7a", "t": "#efe8d8"}, ["..................", "..................", "b................b", "bwb....b..b....bwb", "bwwb...bbbb...bwwb", "bwwwb.bbbbbb.bwwwb", "bwwwwbbrbbrbbwwwwb", ".bwwwbbbbbbbbwwwb.", "..bwwwbbtbtbwwwb..", "...bwb.bbbb.bwb...", "....b...bb...b....", "..................", "..................", ".................."]], "mo5": [{"b": "#4a3220", "d": "#2a1a10", "l": "#6b4a2a", "w": "#efe8d8", "e": "#e0702a", "p": "#8a5a4a", "s": "#2a1a10"}, ["..................", "..................", "...s.s.s.s.s......", "..sbbbbbbbbbbs....", ".sbbbbbbbbbbbbbs..", ".bblbbbbbbbbbbebb.", "bbllbbbbbbbbbbbbpp", "bbbbbbbbbbbbbbbwpp", ".bbbbbbbbbbbbbw.w.", "..bbbbbbbbbbbbb..w", "..dd.dd....dd.dd..", "..dd.dd....dd.dd..", "..................", ".................."]], "mo6": [{"g": "#4a4a52", "d": "#2a2a30", "l": "#6a6a74", "e": "#ff5a2a", "k": "#111111", "w": "#efe8d8"}, ["..................", "..............d.d.", "..............dgd.", ".............ggegg", "d...ggggggggggggwk", "dd.gglgglgglgggw..", ".ddgggggggggggg...", "...gggggggggggg...", "...gg.gg...gg.gg..", "...gg.gg...gg.gg..", "...dd.dd...dd.dd..", "..................", "..................", ".................."]], "mo7": [{"b": "#6a7a5a", "d": "#4a5a3a", "m": "#4f7a32", "M": "#6fa13a", "e": "#ffe070", "w": "#efe8d8", "k": "#1a1a1a"}, [".......mMmm.......", "......mmMMmm......", ".....bbmmmmbb.....", ".....bbebbebb.....", ".....bbbwwbbb.....", "...bbbbbbbbbbbb...", "..bbbbmmmmmbbbbb..", ".bb.bbbbbbbbb.bb..", ".bb.bbmmmmmbb.bb..", ".dd.bbbbbbbbb.dd..", "....bbbb.bbbb.....", "....bbb...bbb.....", "....bbb...bbb.....", "...ddd.....ddd...."]], "mo8": [{"g": "#6a7a2a", "d": "#3a4a1a", "l": "#9aaa52", "y": "#c8b868", "e": "#ff5a2a", "c": "#a8322a", "w": "#efe8d8"}, ["..................", "..........c.c.....", ".........cccc.....", "........dgggggd...", "..d....dgggegggg..", ".dgd..dggglgggwgww", "..dgggggggllgggggg", "...dggggyyyyygggg.", "...ddgggyyyyyggd..", "..d.ggg..ggg.gg...", ".d..gg....gg..gg..", "....dd....dd..dd..", "..................", ".................."]], "mo9": [{"b": "#2a2a38", "d": "#14141c", "l": "#4a4a62", "e": "#8af0a0", "k": "#0a0a0a", "w": "#efe8d8"}, ["..................", "..............d.d.", "..............bbb.", ".............bbebb", "d...bbbbbbbbbbbbbw", "bd.bblbblbbbbbbbw.", ".bbbbbbbbbbbbbbb..", "...bbbbbbbbbbbbb..", "...bb.bb...bb.bb..", "...bb.bb...bb.bb..", "...kk.kk...kk.kk..", "..................", "..................", ".................."]], "mo10": [{"r": "#8a2a22", "R": "#b8483a", "d": "#5a1a12", "w": "#c4521c", "W": "#e0702a", "e": "#ffe070", "y": "#e0b030", "t": "#efe8d8"}, ["..W...............", "..wW..........dd..", "..wwW........drrd.", "..wwwW......drerrt", "..wwwwW....drrrr..", "..wwwwwWrrrrrr....", "...wwwwrrRRRrr....", "....wwrrRyyRrr....", ".....rrrryyrr.....", "...drrrrrrrr......", "..dd..rr..rr......", ".d....dd..dd......", "..................", ".................."]]};
  function drawMonster(g, id) {
    var mo = MON[id];
    if (mo) { for (var my = 0; my < 14; my++) for (var mx = 0; mx < 18; mx++) { var mc = mo[1][my][mx]; if (mc !== '.') g.set(mx + 1, my + 5, mo[0][mc]); } return; }
    var a2 = AN2[id];
    if (a2) { for (var y = 0; y < 12; y++) for (var x = 0; x < 18; x++) { var c = a2[1][y][x]; if (c !== '.') g.set(x + 1, y + 6, a2[0][c]); } return; }
    var rows = AN[id] || AN.mo6;
    // scale x2 into the 20x20 grid, standing on the ground
    for (var j = 0; j < rows.length; j++) for (var i = 0; i < rows[j].length; i++) {
      var ch = rows[j][i]; if (ch === '.') continue;
      g.rect(i * 2, 3 + j * 2, 2, 2, P[ch] || ch);
    }
    if (id === 'mo10') { g.rect(18, 10, 2, 6, P.X); g.set(17, 13, P.m); } // trunk and tusk
  }
  function unit(id, cls) {
    if (!UCACHE[id]) { var g = drawUnit(id); if (!g) return ''; UCACHE[id] = g.svg('%CLS%'); }
    return UCACHE[id].replace('%CLS%', cls || 'ui');
  }

  // ---------- map: villages, ruins, wilds (32x32) ----------
  function hut(g, x, y, wallc, roofc, s) {
    s = s || 1; var w = 6 * s, h = 4 * s;
    g.rect(x, y, w, h, wallc); g.rect(x + (w >> 1) - 1, y + h - 2, 2, 2, P.D);
    for (var j = 0; j < 3 * s; j++) g.hline(x - 1 + j, y - 3 * s + j, w + 2 - j * 2, roofc);
    g.hline(x - 1, y - 1, w + 2, sh(roofc, -0.3));
  }
  var VCACHE = {};
  function village(pop, kind) {
    var size = pop >= 300 ? 3 : pop >= 100 ? 2 : 1, people = kind === 'mine' ? curPeople() : '', key = kind + size + people;
    if (!VCACHE[key]) {
      var g = new Grid(32, 32), ruin = kind === 'ruin', TC = { highmarch: ['#e2dac6', '#a8322a', '#7a1f1a'], stoneborn: ['#8a8478', '#4f7a32', '#6fa13a'], eldwood: ['#a8784a', '#4a7a3a', '#2c5a24'] }[people], wc = ruin ? '#b8b0a0' : (TC ? TC[0] : P.p), r1 = ruin ? '#7a6a52' : (TC ? TC[1] : P.r), r2 = ruin ? '#6a5a42' : (TC ? TC[2] : P.u);
      if (size === 3) {
        g.rect(3, 13, 26, 15, ruin ? '#a8a090' : '#c8c0a8'); crenel(g, 3, 12, 26, ruin ? '#a8a090' : '#c8c0a8'); g.rect(5, 16, 22, 10, P.G);
        hut(g, 7, 21, wc, r1); hut(g, 19, 21, wc, r2); g.rect(14, 7, 4, 14, wc); g.rect(13, 5, 6, 2, r2); if (!ruin) banner(g, 16, 0, P.o, 5);
      } else if (size === 2) {
        hut(g, 3, 22, wc, r1); hut(g, 18, 20, wc, r2, 1); hut(g, 10, 14, wc, r1); if (!ruin) banner(g, 26, 9, P.o, 7);
      } else {
        hut(g, 9, 18, wc, r1, 2); if (!ruin) { g.rect(25, 17, 2, 6, P.D); g.disc(26, 15, 3, 3, P.T); }
      }
      if (ruin) { g.line(4, 28, 10, 24, P.x); g.line(20, 27, 27, 25, P.x); g.set(13, 10, P.x); g.set(22, 9, P.x); }
      g.outline(P.k); g.shadow(16, 29, 13, 2);
      VCACHE[key] = g.svg('full');
    }
    return VCACHE[key];
  }
  function fieldSprite(g, r, x, y) { // small resource scenery for wilds (16x12 area)
    if (r === 0) { // three pines
      [[0, 2], [5, 0], [10, 2]].forEach(function (p) {
        var tx = x + p[0] + 3, ty = y + p[1];
        var rows = [1, 3, 3, 5, 5, 7];
        for (var j = 0; j < rows.length; j++) g.hline(tx - (rows[j] >> 1), ty + j, rows[j], j % 2 ? P.t : P.T);
        g.vline(tx, ty + 6, 2, P.D);
      });
    }
    else if (r === 1) { g.disc(x + 8, y + 8, 7, 4, P.C); g.disc(x + 8, y + 8, 4, 2, P.c); g.rect(x + 1, y + 3, 4, 2, P.e); g.rect(x + 12, y + 2, 4, 2, P.e); }
    else if (r === 2) { for (var k = 0; k < 7; k++) g.hline(x + 7 - k, y + 2 + k, 2 + k * 2, k < 2 ? P.Y : (k % 2 ? P.X : P.x)); g.rect(x + 6, y + 7, 3, 2, P.k); }
    else { // wheat ears over a golden field
      g.spr(x, y, ['...q.....q....q.', '..qQ....qQ...qQ.', '..QQq...QQq..QQq', '..qQ....qQ...qQ.', '..QQq...QQq..QQq', '...y.....y....y.', '...y.....y....y.', 'QQQyQQQQQyQQQQyQ', 'yQQQQyQQQQQyQQQQ', 'QQyQQQQQyQQQQQyQ', 'yyyyyyyyyyyyyyyy']);
    }
  }
  var OCACHE = {};
  function wild(ot, monsters, owned) {
    var key = ot + (owned ? 'o' : '');
    if (!OCACHE[key]) {
      var g = new Grid(32, 32), t = WILD_TYPES[ot], main = t.bonus[0][0];
      g.disc(16, 24, 11, 5, P.b); g.disc(16, 23, 9, 3, P.B); g.hline(11, 22, 4, P.l); g.hline(19, 24, 3, P.l);
      fieldSprite(g, main, 3, 4);
      if (t.bonus.length > 1) fieldSprite(g, 3, 16, 6);
      if (ot === 'k50') { g.vline(26, 6, 14, P.w); g.rect(23, 4, 7, 2, P.N); g.set(22, 6, P.N); g.set(30, 6, P.N); }
      if (owned) banner(g, 3, 16, P.u, 8);
      g.outline(P.k);
      OCACHE[key] = g.svg('full');
    }
    return OCACHE[key];
  }
  function wildBadge(ot) {
    return '<span class="obadge">' + WILD_TYPES[ot].bonus.map(function (b) { return '<i class="ob r' + b[0] + '"><svg viewBox="0 0 24 24"><use href="#i-' + RES[b[0]] + '"/></svg>' + b[1] + '</i>'; }).join('') + '</span>';
  }

  // ---------- shared symbols (icons, fields, nav, map) replace the old drawn ones ----------
  function iconGrid(draw, w, h) { var g = new Grid(w || 12, h || 12); draw(g); g.outline(P.k); return g; }
  function mono(name, col) { return function (g) { glyph(g, 2, 2, name, col); }; }
  var SYM = {};
  // resources
  SYM['i-wood'] = iconGrid(function (g) { g.rect(1, 4, 10, 3, P.w); g.rect(1, 7, 10, 3, P.W); g.disc(10, 5, 1, 1, P.s); g.disc(10, 8, 1, 1, P.s); g.set(10, 5, P.D); g.set(10, 8, P.D); });
  SYM['i-clay'] = iconGrid(function (g) { g.rect(1, 7, 5, 3, P.C); g.rect(6, 7, 5, 3, P.c); g.rect(3, 4, 6, 3, P.e); g.hline(1, 9, 10, P.c); });
  SYM['i-iron'] = iconGrid(function (g) { g.rect(3, 5, 6, 2, P.Y); g.rect(2, 7, 8, 3, P.X); g.hline(2, 9, 8, P.x); });
  SYM['i-crop'] = iconGrid(function (g) { for (var i = 0; i < 3; i++) { g.vline(3 + i * 3, 5, 6, P.y); g.rect(2 + i * 3, 1 + (i === 1 ? 0 : 1), 3, 4, P.Q); g.set(3 + i * 3, 1 + (i === 1 ? 0 : 1), P.q); } g.hline(2, 8, 8, P.D); });
  SYM['i-pop'] = iconGrid(mono('pop', '#5a6a8a'));
  SYM['i-renown'] = iconGrid(mono('star', P.o));
  SYM['i-star'] = iconGrid(mono('star', P.o));
  SYM['i-house'] = iconGrid(mono('house', P.C));
  SYM['i-tower'] = iconGrid(mono('tower', P.X));
  SYM['i-tree'] = iconGrid(mono('tree', P.T));
  SYM['i-paw'] = iconGrid(mono('paw', P.p));
  SYM['i-sword'] = iconGrid(mono('sword', P.Y));
  SYM['i-shield'] = iconGrid(mono('shield', P.U));
  SYM['i-scroll'] = iconGrid(mono('scroll', P.p));
  // emblems keep using the surrounding text colour
  ['hammer', 'crate', 'wheat', 'coin', 'sword', 'scroll', 'anvil', 'horse', 'gear', 'home', 'crown', 'star', 'shield', 'log', 'brick', 'ingot', 'key', 'barrel', 'trap', 'flag'].forEach(function (n) { SYM['e-' + n] = iconGrid(mono(n, 'currentColor')); });
  // fields (16x16)
  function field16(draw) { var g = new Grid(16, 16); draw(g); g.outline(P.k); return g; }
  SYM['f-wood'] = field16(function (g) { fieldSprite(g, 0, 0, 2); g.rect(4, 14, 6, 1, P.D); });
  SYM['f-clay'] = field16(function (g) { fieldSprite(g, 1, 0, 3); g.rect(10, 2, 4, 2, P.C); g.rect(11, 0, 3, 2, P.e); });
  SYM['f-iron'] = field16(function (g) { fieldSprite(g, 2, 0, 3); g.line(11, 2, 14, 5, P.w); g.rect(10, 1, 3, 1, P.Y); });
  SYM['f-crop'] = field16(function (g) { fieldSprite(g, 3, 0, 3); });
  // map
  SYM['m-town'] = (function () { var g = new Grid(32, 32); hut(g, 4, 22, P.p, P.r); hut(g, 18, 20, P.p, P.u); hut(g, 10, 13, P.p, P.r, 2); banner(g, 26, 8, P.o, 8); g.outline(P.k); return g; })();
  SYM['m-ruin'] = (function () { var g = new Grid(32, 32); hut(g, 6, 20, '#b8b0a0', '#7a6a52', 2); g.line(4, 28, 12, 24, P.x); g.outline(P.k); return g; })();
  SYM['m-fort'] = (function () { var g = new Grid(32, 32); g.rect(4, 12, 24, 16, P.Z); crenel(g, 4, 11, 24, P.Z); g.rect(2, 7, 6, 21, P.z); g.rect(24, 7, 6, 21, P.z); crenel(g, 2, 6, 6, P.z); crenel(g, 24, 6, 6, P.z); g.rect(13, 20, 6, 8, '#3a1a10'); g.rect(14, 22, 4, 6, '#e0702a'); banner(g, 15, 0, '#e0702a', 11); g.rect(4, 12, 2, 2, '#ffb347'); g.rect(26, 12, 2, 2, '#ffb347'); g.set(9, 15, '#e0702a'); g.set(22, 17, '#e0702a'); g.outline(P.k); return g; })();
  SYM['m-dawnspire'] = (function () { var g = new Grid(32, 32); dawnspire(g); g.outline(P.k); return g; })();
  SYM['m-gem'] = (function () { var g = new Grid(32, 32); for (var j = 0; j < 8; j++) g.hline(16 - (8 - Math.abs(j - 3) * 2) + 4, 6 + j * 2, (8 - Math.abs(j - 3) * 2) * 2 - 8 + 8, 'currentColor'); g.rect(10, 8, 12, 4, 'currentColor'); g.rect(12, 12, 8, 6, 'currentColor'); g.rect(14, 18, 4, 4, 'currentColor'); g.rect(12, 9, 3, 2, '#ffffff99'); g.outline(P.k); return g; })();
  SYM['m-wild'] = (function () { var g = new Grid(32, 32); g.disc(16, 22, 11, 5, P.b); g.disc(16, 21, 9, 3, P.B); fieldSprite(g, 0, 8, 4); g.outline(P.k); return g; })();
  // navigation (16x16)
  function nav(draw) { var g = new Grid(16, 16); draw(g); g.outline(P.k); return g; }
  SYM['n-fields'] = nav(function (g) { fieldSprite(g, 3, 0, 1); g.rect(0, 12, 16, 3, P.G); });
  SYM['n-village'] = nav(function (g) { hut(g, 1, 10, P.p, P.r); hut(g, 9, 8, P.p, P.u); g.rect(0, 14, 16, 1, P.G); });
  SYM['n-map'] = nav(function (g) { g.rect(1, 2, 14, 12, P.p); g.vline(5, 2, 12, P.s); g.vline(10, 2, 12, P.s); g.line(2, 11, 6, 6, P.B); g.line(6, 6, 9, 9, P.B); g.line(9, 9, 13, 4, P.B); g.set(13, 4, P.R); });
  SYM['n-musterField'] = nav(function (g) { g.vline(5, 1, 13, P.D); g.rect(6, 1, 7, 5, P.R); g.rect(6, 6, 5, 1, P.R); g.rect(2, 13, 12, 2, P.s); });
  SYM['n-farm'] = nav(function (g) { g.line(2, 2, 13, 13, P.Y); g.line(13, 2, 2, 13, P.Y); g.rect(1, 12, 3, 3, P.D); g.rect(12, 12, 3, 3, P.D); g.rect(5, 9, 6, 6, P.S); g.hline(6, 8, 4, P.D); });
  SYM['n-quests'] = nav(function (g) { g.rect(3, 1, 10, 14, P.p); for (var i = 4; i < 13; i += 3) g.hline(5, i, 6, P.S); g.line(8, 11, 9, 13, P.n); g.line(9, 13, 13, 8, P.n); });
  SYM['n-champion'] = nav(function (g) { // champion: helm with crimson plume over a gold-trimmed cloak
    g.rect(4, 4, 8, 7, P.f); g.rect(3, 1, 10, 4, P.Y); g.hline(3, 4, 10, P.X); g.rect(6, 0, 4, 1, P.R); g.set(10, 0, P.R); g.vline(8, 5, 4, P.Y); g.rect(3, 11, 10, 4, '#7a1f1a'); g.hline(3, 11, 10, P.o); g.set(6, 7, P.k); g.set(10, 7, P.k); });
  SYM['n-renown'] = nav(function (g) { // renown: a war horn with a gold band
    g.line(2, 4, 8, 11, P.p); g.line(3, 4, 9, 11, P.p); g.line(2, 5, 8, 12, P.s); g.rect(8, 10, 4, 3, P.s); g.rect(11, 8, 3, 6, P.p); g.vline(14, 8, 6, P.S); g.hline(5, 7, 3, P.o); g.set(6, 8, P.o); g.vline(10, 10, 3, P.o); g.vline(4, 13, 2, P.D); g.hline(4, 14, 8, P.D); });
  SYM['n-relicsTab'] = nav(function (g) { // a Crown Relic: gold crown with a glowing gem
    g.rect(2, 8, 12, 4, P.o); g.hline(2, 11, 12, P.y); g.set(2, 5, P.o); g.rect(2, 6, 2, 2, P.o); g.rect(7, 4, 2, 4, P.o); g.set(7, 3, P.O); g.set(8, 3, P.O); g.set(13, 5, P.o); g.rect(12, 6, 2, 2, P.o);
    g.rect(7, 9, 2, 2, '#e0702a'); g.set(7, 9, '#ffd27a'); g.set(4, 9, P.R); g.set(11, 9, P.U); g.rect(3, 13, 10, 1, '#ffd27a'); });
  SYM['n-reports'] = nav(function (g) { g.rect(1, 3, 14, 10, P.p); g.line(1, 3, 8, 8, P.S); g.line(14, 3, 8, 8, P.S); g.disc(8, 10, 2, 2, P.R); });
  SYM['n-overview'] = nav(function (g) { g.rect(1, 1, 14, 14, P.p); g.rect(1, 1, 14, 3, P.D); for (var i = 6; i < 15; i += 3) g.hline(2, i, 12, P.S); g.vline(6, 4, 11, P.S); g.rect(2, 6, 3, 1, P.n); g.rect(2, 9, 3, 1, P.R); g.rect(2, 12, 3, 1, P.u); });
  SYM['i-clock'] = iconGrid(mono('clock', P.D));
  SYM['n-chron'] = nav(function (g) { // the Chronicle: an open book with a ribbon
    g.rect(1, 3, 7, 10, P.p); g.rect(8, 3, 7, 10, P.p); g.vline(8, 3, 11, P.D); g.hline(1, 13, 14, '#7a1f1a'); g.hline(1, 2, 14, '#7a1f1a');
    for (var i = 5; i < 12; i += 2) { g.hline(2, i, 5, P.S); g.hline(9, i, 5, P.S); } g.vline(11, 13, 3, P.R); });
  SYM['n-menu'] = nav(function (g) { // the main menu: a castle gate with a banner
    g.rect(2, 5, 12, 10, P.X); crenel(g, 2, 4, 12, P.X); g.rect(6, 9, 4, 6, P.D); g.rect(7, 8, 2, 1, P.D); g.vline(8, 9, 6, P.k); g.rect(3, 7, 2, 2, P.k); g.rect(11, 7, 2, 2, P.k); g.vline(8, 0, 4, P.D); g.rect(9, 0, 4, 2, P.R); });
  SYM['n-empire'] = nav(function (g) { glyph(g, 1, 4, 'crown', P.o, 2); g.rect(1, 3, 14, 1, P.o); });
  // fallback unit symbols
  ['inf', 'cav', 'scout', 'ram', 'cat', 'chief', 'settler'].forEach(function (k) {
    var map = { inf: 'ew1', cav: 'ew4', scout: 'ew3', ram: 'ew7', cat: 'ew8', chief: 'ew9', settler: 'ew10' };
    SYM['u-' + k] = { symbol: function (id) { var g = drawUnit(map[k]); return g ? g.symbol(id) : ''; } };
  });
  function install() {
    if (typeof document === 'undefined') return;
    var out = '';
    for (var id in SYM) {
      var old = document.getElementById(id); if (old && old.parentNode) old.parentNode.removeChild(old);
      out += SYM[id].symbol(id);
    }
    var holder = document.createElement('div');
    holder.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true">' + out + '</svg>';
    document.body.insertBefore(holder.firstChild, document.body.firstChild);
  }
  try { install(); } catch (e) { }
  // ---------- champion portraits (32x32), one per people, after the champion artwork ----------
  var HCACHE = {};
  var HEAD = [
    '................................',
    '...........H...HH..H............',
    '.........HHhH.HHhHHHH.H.........',
    '........HHhHHHHhHHHHhHHH........',
    '.......HHHHHhHHHHHhHHHHHH.......',
    '.......HhHHHHHHHHHHHHHhHHH......',
    '......HHHHHHHHHHHHHHHHHHHH......',
    '......HHHHHHSHHHHHSHHHHHHH......',
    '......HHHHSSSSHHSSSSSSHHHH......',
    '......HHHSLSSSSSSSSSSSSsHH......',
    '.......HSLSSSSSSSSSSSSSsH.......',
    '.......HSHHHHSSSSSSHHHHsH.......',
    '......sSSSSSSSSSSSSSSSSss.......',
    '......sSKEeSSSSLSSSSeEKss.......',
    '.......SSSSSSSSLSSSSSSSs........',
    '.......SSSSSSSSLSSSSSSSs........',
    '.......sSSSSSSLLsSSSSSSs........',
    '.......BSSSSSSssSSSSSSsB........',
    '.......BBSSBBBBBBBBSSsBB........',
    '.......BBBBBMMMMMMMBBBBB........',
    '........BBBBBBbbbbBBBBB.........',
    '........BBBBBBBBBBBBBBB.........',
    '.........BBBBBBBBBBBBB..........',
    '..........BBBBBBBBBBB...........'
  ];
  var LOOK = {
    // Highmarch: dark hair kept short, trimmed beard, crimson scarf, bright plate with gold trim, sun medallion
    highmarch: { bg: '#2a1c1a', H: '#2a1a12', h: '#4a3020', B: '#2a1a12', b: '#4a3020', C: '#9a2a24', c: '#6a1a16', D: '#c4483a', A: '#9aa0a8', a: '#6a7078', Q: '#d0d6dc', T: '#6a3a22', G: '#e0b030', g: '#a87a1a', trim: 1, short: 1 },
    // Stoneborn Clans: copper hair, long braided beard, fur mantle, dark iron plate, bronze medallion
    stoneborn: { bg: '#1c2024', H: '#8a4a22', h: '#b0683a', B: '#8a4a22', b: '#b0683a', C: '#7a6a58', c: '#54483a', D: '#a8987e', A: '#4e5258', a: '#33363a', Q: '#7a8088', T: '#5a3a22', G: '#c08a40', g: '#8a5a22', fur: 1, longBeard: 1 },
    // Eldwood Kin: as in the artwork, dark brown hair, moss-green scarf, worn steel and leather, gold medallion
    eldwood: { bg: '#1e1a16', H: '#3e2616', h: '#6a4428', B: '#33201a', b: '#55362a', C: '#6a7a4a', c: '#48563a', D: '#8e9c66', A: '#5c5e62', a: '#3c3e42', Q: '#8c9096', T: '#6a3a22', G: '#d8a850', g: '#9a6a2a' }
  };
  function champion(people) {
    if (HCACHE[people]) return HCACHE[people];
    var L = LOOK[people] || LOOK.eldwood, g = new Grid(32, 32);
    var skin = { S: '#c98a5e', s: '#a06a46', L: '#e2aa7c', E: '#e8dcc8', e: '#3a2418', K: '#2a1a12', M: '#7a3e2e' };
    g.rect(0, 0, 32, 32, L.bg); g.disc(15, 13, 13, 13, sh(L.bg, 0.06));
    // body: plate, pauldrons, straps
    g.rect(1, 25, 30, 7, L.A); g.hline(1, 25, 30, L.Q);
    g.disc(4, 28, 4, 4, L.A); g.disc(4, 28, 3, 3, L.a); g.disc(4, 27, 3, 2, L.A);
    g.disc(26, 27, 5, 5, L.Q); g.disc(26, 28, 5, 4, L.A); g.disc(26, 29, 4, 3, L.a); g.hline(22, 24, 8, L.Q);
    if (L.trim) { g.hline(21, 23, 10, L.G); g.hline(1, 24, 7, L.G); }
    [[23, 26], [27, 25], [30, 28]].forEach(function (p) { g.set(p[0], p[1], L.G); });
    g.line(9, 25, 10, 31, L.T); g.line(10, 25, 11, 31, sh(L.T, -0.25)); g.rect(8, 28, 4, 2, '#b8b8b0'); g.set(9, 28, L.a);
    g.rect(20, 24, 2, 8, L.T); g.rect(19, 26, 4, 2, '#b8b8b0'); g.set(20, 26, L.a);
    // gold chain and medallion
    g.line(12, 24, 15, 28, L.G); g.line(19, 24, 16, 28, L.G);
    g.disc(15, 29, 2, 2, L.G); g.disc(15, 29, 1, 1, L.g); g.set(15, 29, L.G); g.set(14, 28, '#fff0b0');
    // neck, then scarf or fur wrapped around it
    g.rect(11, 20, 9, 4, skin.s);
    if (L.fur) {
      g.rect(3, 21, 26, 4, L.C); for (var fx = 3; fx < 29; fx += 2) g.set(fx, 25, L.C);
      for (var fy = 21; fy < 25; fy++) for (var fx2 = 3 + (fy % 2); fx2 < 29; fx2 += 3) g.set(fx2, fy, fx2 % 2 ? L.D : L.c);
      g.rect(2, 22, 3, 8, L.C); g.set(2, 30, L.c); g.set(4, 30, L.c);
    } else {
      g.rect(6, 21, 20, 4, L.C); g.rect(4, 23, 6, 3, L.C);
      g.line(7, 22, 13, 24, L.c); g.line(15, 24, 23, 22, L.c); g.hline(8, 21, 4, L.D); g.hline(19, 21, 5, L.D); g.line(20, 23, 25, 22, L.D);
      g.rect(3, 25, 5, 6, L.C); g.vline(5, 25, 6, L.c); g.vline(3, 26, 4, L.D);
      g.set(3, 31, L.C); g.set(5, 31, L.c); g.set(7, 31, L.C); g.set(4, 31, L.bg);
    }
    // head
    var pal = { H: L.H, h: L.h, B: L.B, b: L.b }; for (var k in skin) pal[k] = skin[k];
    var rows = HEAD.slice();
    if (L.short) { rows[1] = '................................'; rows[2] = '................................'; rows[3] = '..........HHHHhHHHHHHHH.........'; rows[17] = '.......sSSSSSSssSSSSSSs.........'; rows[18] = '.......sBSSBBBBBBBBSSsB.........'; rows[20] = '.........BBBBBbbbbBBBB..........'; rows[21] = '...........BBBBBBBBB............'; rows[22] = rows[23] = '................................'; }
    g.spr(0, 0, rows, null, pal);
    if (L.longBeard) { // beard falls over the fur, braided with bronze beads
      g.rect(9, 22, 13, 3, L.B); g.rect(10, 25, 11, 2, L.B); g.rect(12, 27, 7, 1, L.B);
      g.vline(13, 27, 3, L.b); g.vline(17, 27, 3, L.b); g.set(13, 30, L.G); g.set(17, 30, L.G);
      g.line(11, 22, 13, 26, L.b); g.line(19, 22, 18, 26, L.b);
    }
    HCACHE[people] = g.svg('%CLS%');
    return HCACHE[people];
  }

  // ---------- champion items (16x16) ----------
  var ICACHE = {};
  function weaponIcon(g, kind) {
    var B = P.Y, H = P.D;
    switch (kind) {
      case 'axe': g.line(3, 14, 11, 4, H); g.rect(10, 2, 4, 5, B); g.vline(14, 3, 3, B); g.set(9, 4, B); break;
      case 'club': g.line(3, 14, 10, 5, P.w); g.rect(9, 2, 4, 5, H); g.set(13, 3, P.X); g.set(10, 2, P.X); break;
      case 'hammer': g.line(3, 14, 10, 6, P.w); g.rect(7, 2, 7, 4, P.X); g.hline(7, 2, 7, B); g.set(14, 3, P.x); break;
      case 'bow': for (var y = 1; y < 15; y++) g.set(4 + Math.round(3 * Math.sin(Math.PI * y / 15)), y, P.W); g.vline(4, 1, 14, P.m); g.line(5, 8, 14, 8, H); g.set(14, 7, B); g.set(14, 9, B); g.set(15, 8, B); g.set(6, 7, P.R); g.set(6, 9, P.R); break;
      case 'staff': g.line(3, 15, 11, 4, H); g.rect(10, 1, 4, 4, P.N); g.set(11, 2, '#c8f08a'); break;
      case 'glaive': g.line(2, 15, 10, 6, H); g.line(10, 6, 13, 1, B); g.line(11, 6, 14, 2, B); g.set(9, 5, B); break;
      case 'halberd': g.line(2, 15, 12, 2, H); g.rect(10, 3, 3, 3, B); g.set(13, 4, B); g.set(8, 4, B); g.set(12, 1, B); break;
      case 'pike': case 'spear': g.line(2, 15, 12, 3, kind === 'pike' ? P.w : H); g.line(12, 3, 14, 1, B); g.set(12, 2, B); g.set(13, 3, B); break;
      case 'lance': g.line(2, 15, 13, 2, P.W); g.rect(3, 11, 3, 3, P.x); g.set(13, 1, B); g.rect(9, 4, 2, 3, P.R); break;
      case 'sunblade': g.line(3, 13, 12, 4, P.O); g.line(4, 13, 13, 4, P.o); g.set(13, 2, '#fff6c0'); g.line(2, 10, 6, 14, P.o); g.line(1, 14, 3, 12, H); break;
      case 'mace': g.line(3, 14, 9, 7, H); g.rect(8, 3, 5, 5, P.X); g.set(10, 2, B); g.set(13, 5, B); g.set(7, 5, B); g.set(10, 8, B); break;
      case 'crossbow': g.line(3, 13, 12, 4, H); g.line(6, 3, 13, 10, P.W); g.set(5, 2, P.W); g.set(14, 11, P.W); g.line(6, 4, 12, 10, P.m); g.set(13, 3, B); break;
      case 'seax': g.line(4, 12, 12, 4, B); g.line(5, 12, 13, 4, P.A); g.line(6, 12, 13, 5, P.A); g.line(2, 10, 6, 14, P.o); g.line(1, 14, 3, 12, H); break;
      case 'longsword': g.line(4, 12, 14, 2, B); g.line(5, 12, 14, 3, P.A); g.line(2, 9, 7, 14, P.o); g.line(1, 14, 3, 12, H); break;
      default: g.line(5, 11, 13, 3, B); g.line(6, 11, 13, 4, P.A); g.line(3, 9, 7, 13, P.o); g.line(2, 14, 4, 12, H);
    }
  }
  function item(it, cls) {
    var people = curPeople(), key = it.k + (it.uid || '') + people;
    if (!ICACHE[key]) {
      var g = new Grid(16, 16), slot = ITEMS[it.k] ? ITEMS[it.k].slot : 'right';
      if (slot === 'weapon') weaponIcon(g, (typeof weaponOf === 'function' ? weaponOf(it.k) : [0, 'sword'])[1]);
      else if (slot === 'armour') {
        var ac = it.k === 'arGambeson' ? '#b8a27a' : it.k === 'arBrig' ? '#6a4a3a' : P.Y;
        g.rect(3, 4, 10, 9, ac); g.rect(1, 4, 3, 4, it.k === 'arPlate' ? P.X : ac); g.rect(12, 4, 3, 4, it.k === 'arPlate' ? P.X : ac); g.rect(6, 3, 4, 2, P.f); g.vline(8, 5, 8, P.x);
        if (it.k === 'arGambeson') { g.hline(4, 7, 8, P.D); g.hline(4, 10, 8, P.D); }
        if (it.k === 'arBrig') { g.set(5, 6, P.Y); g.set(10, 6, P.Y); g.set(5, 9, P.Y); g.set(10, 9, P.Y); g.set(7, 11, P.Y); }
      }
      else if (slot === 'cloak') {
        var cc = it.k === 'clRider' ? '#3b4831' : it.k === 'clSurvey' ? '#5a4a32' : P.R;
        g.rect(5, 2, 6, 2, cc); g.rect(4, 4, 8, 3, cc); g.rect(3, 7, 10, 4, cc); g.rect(2, 11, 12, 3, cc); g.set(8, 3, P.Y);
        if (it.k === 'clHerald') { g.vline(8, 5, 8, P.o); g.hline(5, 8, 7, P.o); }
        if (it.k === 'clSurvey') { g.line(4, 13, 11, 6, P.p); }
      }
      else if (slot === 'keep') {
        if (it.k === 'kLaurel') { g.line(3, 4, 6, 12, P.N); g.line(13, 4, 10, 12, P.N); g.set(4, 6, P.N); g.set(12, 6, P.N); g.rect(7, 11, 3, 3, P.Y); }
        else if (it.k === 'kJournal') { g.rect(3, 3, 10, 11, '#6a3a22'); g.rect(4, 4, 8, 9, P.p); g.vline(8, 4, 9, P.s); g.hline(5, 6, 2, P.s); g.hline(9, 6, 2, P.s); }
        else if (it.k === 'kGoblet') { g.rect(4, 2, 8, 4, P.Y); g.rect(5, 6, 6, 2, P.Y); g.vline(8, 8, 4, P.Y); g.rect(5, 12, 7, 2, P.Y); g.hline(5, 3, 6, P.R); }
        else if (it.k === 'kQuill') { g.line(4, 14, 12, 2, P.W); g.line(6, 11, 12, 3, P.p); g.line(7, 12, 13, 4, P.p); g.set(3, 15, P.k); }
        else if (it.k === 'kPlumb') { g.vline(8, 1, 9, P.p); g.rect(6, 10, 5, 3, P.X); g.set(8, 13, P.X); g.hline(5, 1, 7, P.D); }
        else { g.rect(4, 4, 8, 8, P.R); g.rect(5, 5, 6, 6, '#7a1c24'); g.vline(8, 6, 4, P.o); g.hline(6, 8, 5, P.o); g.set(8, 2, P.D); g.set(8, 3, P.D); }
      }
      else if (slot === 'horse') {
        var mc = people === 'stoneborn' ? '#c8bfa8' : people === 'eldwood' ? '#a8784a' : '#8a5a2b';
        g.rect(5, 6, 6, 9, mc); g.rect(9, 4, 5, 5, mc); g.set(12, 5, P.k); g.vline(5, 6, 8, people === 'highmarch' ? P.h : mc);
        if (people === 'stoneborn') { g.set(9, 3, P.x); g.set(8, 2, P.x); g.set(7, 3, P.x); g.set(13, 9, P.s); g.set(13, 10, P.s); }
        else if (people === 'eldwood') { g.set(9, 3, P.s); g.set(9, 2, P.s); g.set(8, 1, P.s); g.set(10, 1, P.s); g.set(11, 3, P.s); g.set(11, 2, P.s); g.set(12, 1, P.s); }
        else { g.set(9, 3, mc); g.hline(6, 8, 5, P.R); }
      }
      else { glyph(g, 4, 4, 'star', P.o); }
      g.outline(P.k); ICACHE[key] = g.svg('%CLS%');
    }
    return ICACHE[key].replace('%CLS%', cls || 'iart');
  }
  // ---------- banners of the peoples (16x18 shields) ----------
  var ECACHE = {};
  function emblem(people, cls) {
    if (!ECACHE[people]) {
      var g = new Grid(16, 18), F = { highmarch: '#a8322a', stoneborn: '#4a6a8a', eldwood: '#4a7a3a', ashen: '#3a3a40' }[people] || '#777';
      g.rect(1, 1, 14, 11, F); g.rect(2, 12, 12, 2, F); g.rect(4, 14, 8, 2, F); g.rect(6, 16, 4, 1, F); // shield
      if (people === 'highmarch') { // gold sun rising over a tower
        g.rect(6, 3, 4, 3, P.o); g.hline(7, 2, 2, P.o); g.hline(7, 6, 2, P.o); g.set(4, 4, P.o); g.set(11, 4, P.o); g.set(4, 1, P.o); g.set(11, 1, P.o);
        g.rect(5, 9, 6, 6, '#efe8d8'); g.set(5, 8, '#efe8d8'); g.set(7, 8, '#efe8d8'); g.set(8, 8, '#efe8d8'); g.set(10, 8, '#efe8d8'); g.rect(7, 12, 2, 3, P.D);
      } else if (people === 'stoneborn') { // crossed hammers over a mountain
        g.line(2, 15, 8, 9, '#c4c9cf'); g.line(14, 15, 8, 9, '#c4c9cf'); g.line(3, 14, 13, 14, '#c4c9cf');
        g.line(3, 3, 11, 11, '#b07a3a'); g.line(13, 3, 5, 11, '#b07a3a'); g.rect(2, 2, 3, 2, P.A); g.rect(11, 2, 3, 2, P.A);
      } else if (people === 'eldwood') { // antlers framing a star
        g.vline(4, 3, 6, P.s); g.vline(11, 3, 6, P.s); g.set(3, 4, P.s); g.set(2, 3, P.s); g.set(12, 4, P.s); g.set(13, 3, P.s); g.set(5, 8, P.s); g.set(10, 8, P.s);
        g.set(7, 4, P.Y); g.set(8, 4, P.Y); g.rect(6, 5, 4, 2, P.Y); g.set(7, 7, P.Y); g.set(8, 7, P.Y); g.set(5, 6, P.Y); g.set(10, 6, P.Y); g.vline(7, 3, 6, '#fff'); g.hline(5, 6, 6, '#fff');
      } else { // broken crown
        g.rect(3, 8, 10, 3, '#e0702a'); g.set(3, 6, '#e0702a'); g.set(3, 7, '#e0702a'); g.set(6, 5, '#e0702a'); g.set(6, 6, '#e0702a'); g.set(6, 7, '#e0702a');
        g.set(12, 6, '#e0702a'); g.set(12, 7, '#e0702a'); g.set(8, 8, F); g.set(9, 9, F); g.set(8, 10, F);
      }
      g.outline(P.k); ECACHE[people] = g.svg('%CLS%');
    }
    return ECACHE[people].replace('%CLS%', cls || 'emb');
  }
  return { champion: champion, building: building, unit: unit, village: village, wild: wild, wildBadge: wildBadge, shade: sh, emblem: emblem, item: item, curPeople: curPeople };
})();
