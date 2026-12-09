// ===== Dominion: solo edition — pixel art (buildings, units, animals, fields, map, icons) =====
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
    cranny: { t: 'cranny' },
    rally: { t: 'rally' },
    marketplace: { t: 'market' },
    barracks: { t: 'long', wall: '#a8743a', roof: '#7a2a22', emb: 'sword' },
    academy: { t: 'dome', wall: '#e8e0c8', roof: '#2f5fa8', emb: 'scroll' },
    smithy: { t: 'forge', wall: '#8a8f98', roof: '#5a3a22', emb: 'anvil' },
    stable: { t: 'barn', wall: '#a8743a', roof: '#7a5a2a', emb: 'horse' },
    workshop: { t: 'forge', wall: '#b88a52', roof: '#5a4a3a', emb: 'gear' },
    residence: { t: 'house', wall: '#efe4c8', roof: '#c0623a', emb: 'home' },
    palace: { t: 'palace', wall: '#efe4c8', roof: '#a8322a', emb: 'crown' },
    townhall: { t: 'dome', wall: '#efe4c8', roof: '#d8b030', emb: 'star' },
    heroMansion: { t: 'house', wall: '#d8cfb8', roof: '#6a3a8a', emb: 'shield' },
    sawmill: { t: 'mill', wall: '#a8743a', roof: '#6b4a2a', emb: 'log', acc: P.w },
    brickyard: { t: 'forge', wall: '#c0623a', roof: '#8a3e22', emb: 'brick' },
    ironFoundry: { t: 'forge', wall: '#6b6f76', roof: '#3a3a40', emb: 'ingot', hot: true },
    grainMill: { t: 'windmill', wall: '#e8dcc0', roof: '#a8743a', emb: 'wheat' },
    bakery: { t: 'forge', wall: '#e8dcc0', roof: '#c08a4a', emb: 'wheat', hot: true },
    greatWarehouse: { t: 'barn', wall: '#8a5a2b', roof: '#5a3a22', emb: 'crate', big: true },
    greatGranary: { t: 'round', wall: '#c8a860', roof: '#9a6a30', emb: 'wheat', big: true },
    cityWall: { t: 'wall', wall: '#a8acb4' },
    earthWall: { t: 'wall', wall: '#a8743a', earth: true },
    palisade: { t: 'wall', wall: '#8a5a2b', wood: true },
    embassy: { t: 'hall', wall: '#efe4c8', roof: '#2f5fa8', emb: 'flag', flags: true },
    tournament: { t: 'arena' },
    treasury: { t: 'dome', wall: '#c4c9cf', roof: '#e0b030', emb: 'key' },
    tradeOffice: { t: 'house', wall: '#d8c08a', roof: '#3f8a3a', emb: 'coin' },
    greatBarracks: { t: 'long', wall: '#8a5a2b', roof: '#a8322a', emb: 'sword', big: true },
    greatStable: { t: 'barn', wall: '#8a5a2b', roof: '#a8322a', emb: 'horse', big: true },
    stonemason: { t: 'forge', wall: '#a8acb4', roof: '#6b6f76', emb: 'hammer' },
    brewery: { t: 'house', wall: '#a8743a', roof: '#5a3a22', emb: 'barrel' },
    trapper: { t: 'house', wall: '#8a5a2b', roof: '#3f6f2a', emb: 'trap' },
    horseTrough: { t: 'trough' },
    wonder: { t: 'wonder' }
  };
  var BCACHE = {};
  function drawBuilding(id) {
    var b = BSPEC[id] || BSPEC.residence, g = new Grid(32, 32), big = b.big;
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
        door(g, 9, 21, 5, 7); if (b.hot) g.rect(10, 23, 3, 4, '#ff7a2a');
        g.rect(16, 21, 6, 6, P.p); glyph(g, 15, 20, b.emb, P.k); break;
      case 'palace':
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
      case 'cranny':
        g.disc(16, 24, 12, 6, P.G); g.disc(16, 22, 9, 4, P.L); g.rect(13, 20, 6, 6, P.D); g.rect(14, 21, 4, 5, P.k); g.hline(12, 19, 8, P.X);
        g.rect(6, 25, 2, 2, P.X); g.rect(24, 24, 2, 2, P.X); break;
      case 'rally':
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
      case 'wonder':
        g.rect(4, 24, 24, 4, '#c8a040'); g.rect(7, 18, 18, 6, '#d8b048'); g.rect(10, 12, 12, 6, '#e8c050'); g.rect(13, 6, 6, 6, '#f2d060'); g.rect(15, 1, 2, 5, P.O);
        g.line(4, 24, 13, 6, P.D); g.line(27, 24, 18, 6, P.D); for (var wy = 8; wy < 28; wy += 4) g.hline(3, wy, 26, '#8a5a2b80'); break;
      default:
        walls(g, 8, 17, 16, 11, '#efe4c8'); gable(g, 8, 17, 16, 9, '#a8322a'); door(g, 14, 22, 4, 6);
    }
    return finish(g, id);
  }
  function building(id, cls) {
    var key = id; if (!BCACHE[key]) BCACHE[key] = drawBuilding(id).svg('%CLS%');
    return BCACHE[key].replace('%CLS%', cls || 'bart');
  }

  // ---------- units (20x20) ----------
  var TR = {
    romans: { tunic: '#a8322a', trim: '#e0b030', helm: '#d8b030', shield: 'scutum', sc: '#a8322a' },
    teutons: { tunic: '#2f5fa8', trim: '#8a5a2b', helm: '#8a9098', shield: 'round', sc: '#8a5a2b' },
    gauls: { tunic: '#3f8a3a', trim: '#e0b030', helm: '#c08a4a', shield: 'round', sc: '#3f8a3a' },
    natar: { tunic: '#3a3a40', trim: '#9a6ac0', helm: '#1a1a1a', shield: 'kite', sc: '#6a3a8a' }
  };
  // h: helmet style, w: weapon, s: shield, m: mount, x: special
  var USPEC = {
    r1: { h: 'crest', w: 'sword', s: 1 }, r2: { h: 'crest', w: 'sword', s: 1, heavy: 1 }, r3: { h: 'crest', w: 'spear', s: 1 },
    r4: { h: 'cap', w: 'spear', m: 'horse', light: 1 }, r5: { h: 'crest', w: 'spear', m: 'horse' }, r6: { h: 'crest', w: 'sword', m: 'horse', s: 1, heavy: 1 },
    r7: { x: 'ram' }, r8: { x: 'cat' }, r9: { x: 'chief', h: 'laurel' }, r10: { x: 'settler' },
    t1: { h: 'none', w: 'club' }, t2: { h: 'horn', w: 'spear', s: 1 }, t3: { h: 'horn', w: 'axe', s: 1 },
    t4: { h: 'cap', w: 'none', m: 'horse', light: 1 }, t5: { h: 'horn', w: 'spear', m: 'horse', s: 1 }, t6: { h: 'horn', w: 'sword', m: 'horse', s: 1, heavy: 1 },
    t7: { x: 'ram' }, t8: { x: 'cat' }, t9: { x: 'chief', h: 'crown' }, t10: { x: 'settler' },
    g1: { h: 'cap', w: 'spear', s: 1 }, g2: { h: 'cap', w: 'sword', s: 1 }, g3: { h: 'hood', w: 'none', m: 'horse', light: 1 },
    g4: { h: 'cap', w: 'spear', m: 'horse' }, g5: { h: 'hood', w: 'staff', m: 'horse' }, g6: { h: 'crest', w: 'sword', m: 'horse', s: 1, heavy: 1 },
    g7: { x: 'ram' }, g8: { x: 'tre' }, g9: { x: 'chief', h: 'crown' }, g10: { x: 'settler' },
    n1: { h: 'crest', w: 'spear', s: 1 }, n2: { h: 'horn', w: 'spear', s: 1, heavy: 1 }, n3: { h: 'crest', w: 'sword', s: 1, heavy: 1 },
    n4: { h: 'cap', w: 'none', m: 'horse', bird: 1 }, n5: { h: 'horn', w: 'axe', m: 'horse' }, n6: { h: 'crest', w: 'spear', m: 'horse', s: 1, heavy: 1 },
    n7: { x: 'eleph' }, n8: { x: 'ballista' }
  };
  var UCACHE = {};
  function person(g, ox, oy, tr, sp, mounted) {
    var tun = sp.heavy ? sh(tr.tunic, -0.15) : tr.tunic;
    // head
    g.rect(ox + 7, oy + 3, 4, 4, P.f); g.set(ox + 8, oy + 5, P.k); g.set(ox + 10, oy + 5, P.k);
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
    // body
    g.rect(ox + 6, oy + 7, 6, mounted ? 4 : 5, tun); g.hline(ox + 6, oy + 7, 6, sh(tun, 0.2)); g.hline(ox + 6, oy + (mounted ? 10 : 10), 6, tr.trim);
    if (sp.heavy) { g.rect(ox + 7, oy + 8, 4, 2, P.A); }
    // arms
    g.vline(ox + 5, oy + 8, 3, P.f); g.vline(ox + 12, oy + 8, 3, P.f);
    if (!mounted) { g.rect(ox + 7, oy + 12, 2, 4, sh(tun, -0.3)); g.rect(ox + 10, oy + 12, 2, 4, sh(tun, -0.3)); g.hline(ox + 6, oy + 16, 3, P.D); g.hline(ox + 10, oy + 16, 3, P.D); }
    // weapon in right hand (x≈13)
    switch (sp.w) {
      case 'spear': g.vline(ox + 13, oy + 1, 16, P.w); g.set(ox + 13, oy, P.Y); g.set(ox + 13, oy + 1, P.Y); g.set(ox + 12, oy + 1, P.Y); g.set(ox + 14, oy + 1, P.Y); break;
      case 'sword': g.vline(ox + 13, oy + 3, 6, P.Y); g.hline(ox + 12, oy + 9, 3, P.o); g.set(ox + 13, oy + 10, P.D); break;
      case 'axe': g.vline(ox + 13, oy + 3, 9, P.w); g.rect(ox + 14, oy + 3, 2, 3, P.Y); g.set(ox + 12, oy + 4, P.Y); break;
      case 'club': g.vline(ox + 13, oy + 4, 8, P.w); g.rect(ox + 13, oy + 2, 2, 4, P.D); break;
      case 'staff': g.vline(ox + 13, oy + 1, 16, P.D); g.rect(ox + 12, oy, 3, 2, P.N); break;
    }
    // shield on the left arm
    if (sp.s) {
      if (tr.shield === 'scutum') { g.rect(ox + 2, oy + 7, 4, 7, tr.sc); g.set(ox + 3, oy + 10, P.o); g.set(ox + 4, oy + 10, P.o); }
      else if (tr.shield === 'kite') { g.rect(ox + 2, oy + 7, 4, 5, tr.sc); g.rect(ox + 3, oy + 12, 2, 2, tr.sc); }
      else { g.disc(ox + 4, oy + 10, 2, 3, tr.sc); g.set(ox + 4, oy + 10, P.o); }
    }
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
    if (u.tribe === 'nature') { drawAnimal(g, id); g.outline(P.k); return g; }
    var tr = TR[u.tribe] || TR.romans;
    if (!sp) sp = { h: 'cap', w: 'spear' };
    switch (sp.x) {
      case 'ram':
        g.rect(2, 7, 15, 2, P.D); g.rect(1, 6, 3, 4, P.X); // log with metal head
        g.line(4, 6, 9, 2, P.W); g.line(15, 6, 10, 2, P.W); g.hline(8, 2, 4, P.W); g.rect(4, 10, 12, 4, P.w);
        g.disc(6, 15, 2, 2, P.D); g.disc(14, 15, 2, 2, P.D); g.set(6, 15, P.W); g.set(14, 15, P.W); break;
      case 'cat': case 'tre':
        g.rect(3, 13, 14, 3, P.w); g.disc(5, 17, 1, 1, P.D); g.disc(15, 17, 1, 1, P.D);
        g.line(6, 13, 9, 6, P.D); g.line(13, 13, 10, 6, P.D); g.line(9, 8, 17, 1, P.W); g.rect(15, 0, 3, 3, P.X);
        if (sp.x === 'tre') { g.rect(3, 9, 3, 4, P.x); } break;
      case 'ballista':
        g.rect(4, 12, 12, 3, P.w); g.disc(6, 16, 1, 1, P.D); g.disc(14, 16, 1, 1, P.D);
        g.line(3, 6, 10, 10, P.D); g.line(17, 6, 10, 10, P.D); g.hline(4, 9, 14, P.A); g.set(18, 9, P.Y); break;
      case 'eleph':
        drawAnimal(g, 'a10'); g.rect(6, 1, 7, 4, P.v); g.hline(6, 1, 7, P.o); g.vline(9, 0, 1, P.o); break;
      case 'settler':
        g.rect(7, 6, 11, 7, P.p); g.hline(7, 6, 11, P.s); g.rect(7, 12, 11, 2, P.w); g.disc(9, 15, 1, 1, P.D); g.disc(16, 15, 1, 1, P.D);
        person(g, -6, 1, tr, { h: 'none', w: 'none' }); break;
      case 'chief':
        person(g, 0, 1, tr, { h: sp.h, w: 'none' }); g.rect(13, 7, 3, 4, P.p); g.hline(13, 7, 3, P.S); g.hline(13, 10, 3, P.S); break;
      default:
        if (sp.m) { horse(g, 0, 0, sp.heavy ? '#5a3a22' : (sp.light ? '#c08a4a' : '#8a5a2b')); person(g, -1, -2, tr, sp, true); if (sp.bird) { g.rect(14, 1, 3, 2, P.D); g.set(13, 0, P.D); g.set(17, 0, P.D); g.set(17, 1, P.o); } }
        else person(g, 1, 1, tr, sp);
    }
    g.outline(P.k);
    return g;
  }
  // ---------- animals ----------
  var AN = {
    a1: ['..........', '..........', '..........', '...xx.....', '..xXXXx...', '.xXXXXXXx.', 'kXXXXXXXXx', '.xx..x..xx'], // rat
    a2: ['..........', 'z..z..z..z', '.z.zzzz.z.', '..zZZZZz..', 'zzZRZZRZzz', '..zZZZZz..', '.z.zzzz.z.', 'z..z..z..z'], // spider
    a3: ['..........', '......nn..', '.....nNNk.', '....nN.Rr.', '...nN.....', '.nNNn.....', 'nN.nNNNNn.', '.nNNnnnnN.'], // snake
    a4: ['x.......x.', 'xx.....xx.', 'xxx.Z.xxx.', 'xxxxZZxxxx', '.xxZRZRxx.', '..xZZZZx..', '...x..x...', '..........'], // bat
    a5: ['..........', '..DDDDD...', '.DwwwwwD..', 'DwwwwwwwDm', 'DwwwwwwwwD', '.DwwwwwwD.', '..D.D.D.D.', '..D.D.D.D.'], // boar
    a6: ['........xx', '.......xXk', 'xxxxxxxXX.', 'XXXXXXXXX.', 'XXXXXXXXX.', 'xXXXXXXXx.', '.x.x..x.x.', '.x.x..x.x.'], // wolf
    a7: ['.ww....ww.', 'wDDDDDDDDw', 'DDDDDDDDDD', 'DDDDDDDDDk', 'DDDDDDDDDD', 'DDDDDDDDDD', '.DD.DD.DD.', '.DD.DD.DD.'], // bear
    a8: ['..........', '..........', '.......TTT', 'TTTTTTTTTk', 'TgTgTgTgTm', '.TTTTTTTTT', 'T.T....T.T', '..........'], // crocodile
    a9: ['........QQ', 'QQQQQQQQQk', 'QhQQhQQhQQ', 'QQQhQQhQQm', 'QhQQhQQhQQ', 'QQQQQQQQQ.', '.Q.Q..Q.Q.', '.Q.Q..Q.Q.'], // tiger
    a10: ['....XXXXXX', '..XXXXXXXk', 'XXXXXXXXXX', 'XXXXXXXXXX', 'XXXXXXXXXm', 'XXXXXXXXX.', '.XX.XX.XX.', '.XX.XX.X..'] // elephant
  };
  function drawAnimal(g, id) {
    var rows = AN[id] || AN.a6;
    // scale x2 into the 20x20 grid, standing on the ground
    for (var j = 0; j < rows.length; j++) for (var i = 0; i < rows[j].length; i++) {
      var ch = rows[j][i]; if (ch === '.') continue;
      g.rect(i * 2, 3 + j * 2, 2, 2, P[ch] || ch);
    }
    if (id === 'a10') { g.rect(18, 10, 2, 6, P.X); g.set(17, 13, P.m); } // trunk and tusk
  }
  function unit(id, cls) {
    if (!UCACHE[id]) { var g = drawUnit(id); if (!g) return ''; UCACHE[id] = g.svg('%CLS%'); }
    return UCACHE[id].replace('%CLS%', cls || 'ui');
  }

  // ---------- map: villages, ruins, oases (32x32) ----------
  function hut(g, x, y, wallc, roofc, s) {
    s = s || 1; var w = 6 * s, h = 4 * s;
    g.rect(x, y, w, h, wallc); g.rect(x + (w >> 1) - 1, y + h - 2, 2, 2, P.D);
    for (var j = 0; j < 3 * s; j++) g.hline(x - 1 + j, y - 3 * s + j, w + 2 - j * 2, roofc);
    g.hline(x - 1, y - 1, w + 2, sh(roofc, -0.3));
  }
  var VCACHE = {};
  function village(pop, kind) {
    var size = pop >= 300 ? 3 : pop >= 100 ? 2 : 1, key = kind + size;
    if (!VCACHE[key]) {
      var g = new Grid(32, 32), ruin = kind === 'ruin', wc = ruin ? '#b8b0a0' : P.p, r1 = ruin ? '#7a6a52' : (kind === 'mine' ? P.u : P.r), r2 = ruin ? '#6a5a42' : (kind === 'mine' ? P.r : P.u);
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
  function fieldSprite(g, r, x, y) { // small resource scenery for oases (16x12 area)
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
  function oasis(ot, animals, owned) {
    var key = ot + (owned ? 'o' : '');
    if (!OCACHE[key]) {
      var g = new Grid(32, 32), t = OASIS_TYPES[ot], main = t.bonus[0][0];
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
  function oasisBadge(ot) {
    return '<span class="obadge">' + OASIS_TYPES[ot].bonus.map(function (b) { return '<i class="ob r' + b[0] + '"><svg viewBox="0 0 24 24"><use href="#i-' + RES[b[0]] + '"/></svg>' + b[1] + '</i>'; }).join('') + '</span>';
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
  SYM['i-cp'] = iconGrid(mono('star', P.o));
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
  SYM['m-fort'] = (function () { var g = new Grid(32, 32); g.rect(4, 12, 24, 16, P.Z); crenel(g, 4, 11, 24, P.Z); g.rect(2, 7, 6, 21, P.z); g.rect(24, 7, 6, 21, P.z); crenel(g, 2, 6, 6, P.z); crenel(g, 24, 6, 6, P.z); g.rect(13, 20, 6, 8, P.v); banner(g, 15, 0, P.V, 11); win(g, 4, 12, true); win(g, 26, 12, true); g.outline(P.k); return g; })();
  SYM['m-wonder'] = (function () { var g = new Grid(32, 32); g.rect(4, 24, 24, 4, '#c8a040'); g.rect(7, 18, 18, 6, '#d8b048'); g.rect(10, 12, 12, 6, '#e8c050'); g.rect(13, 6, 6, 6, '#f2d060'); g.rect(15, 1, 2, 5, P.O); g.outline(P.k); return g; })();
  SYM['m-gem'] = (function () { var g = new Grid(32, 32); for (var j = 0; j < 8; j++) g.hline(16 - (8 - Math.abs(j - 3) * 2) + 4, 6 + j * 2, (8 - Math.abs(j - 3) * 2) * 2 - 8 + 8, 'currentColor'); g.rect(10, 8, 12, 4, 'currentColor'); g.rect(12, 12, 8, 6, 'currentColor'); g.rect(14, 18, 4, 4, 'currentColor'); g.rect(12, 9, 3, 2, '#ffffff99'); g.outline(P.k); return g; })();
  SYM['m-oasis'] = (function () { var g = new Grid(32, 32); g.disc(16, 22, 11, 5, P.b); g.disc(16, 21, 9, 3, P.B); fieldSprite(g, 0, 8, 4); g.outline(P.k); return g; })();
  // navigation (16x16)
  function nav(draw) { var g = new Grid(16, 16); draw(g); g.outline(P.k); return g; }
  SYM['n-fields'] = nav(function (g) { fieldSprite(g, 3, 0, 1); g.rect(0, 12, 16, 3, P.G); });
  SYM['n-village'] = nav(function (g) { hut(g, 1, 10, P.p, P.r); hut(g, 9, 8, P.p, P.u); g.rect(0, 14, 16, 1, P.G); });
  SYM['n-map'] = nav(function (g) { g.rect(1, 2, 14, 12, P.p); g.vline(5, 2, 12, P.s); g.vline(10, 2, 12, P.s); g.line(2, 11, 6, 6, P.B); g.line(6, 6, 9, 9, P.B); g.line(9, 9, 13, 4, P.B); g.set(13, 4, P.R); });
  SYM['n-rally'] = nav(function (g) { g.vline(5, 1, 13, P.D); g.rect(6, 1, 7, 5, P.R); g.rect(6, 6, 5, 1, P.R); g.rect(2, 13, 12, 2, P.s); });
  SYM['n-farm'] = nav(function (g) { g.line(2, 2, 13, 13, P.Y); g.line(13, 2, 2, 13, P.Y); g.rect(1, 12, 3, 3, P.D); g.rect(12, 12, 3, 3, P.D); g.rect(5, 9, 6, 6, P.S); g.hline(6, 8, 4, P.D); });
  SYM['n-quests'] = nav(function (g) { g.rect(3, 1, 10, 14, P.p); for (var i = 4; i < 13; i += 3) g.hline(5, i, 6, P.S); g.line(8, 11, 9, 13, P.n); g.line(9, 13, 13, 8, P.n); });
  SYM['n-hero'] = nav(function (g) { g.rect(4, 4, 8, 7, P.f); g.rect(3, 1, 10, 4, P.X); g.rect(7, 0, 2, 1, P.R); g.vline(8, 5, 4, P.X); g.rect(3, 11, 10, 4, P.u); g.set(6, 7, P.k); g.set(10, 7, P.k); });
  SYM['n-culture'] = nav(function (g) { g.rect(5, 2, 6, 2, P.C); g.rect(3, 4, 10, 9, P.C); g.rect(5, 13, 6, 2, P.c); g.hline(3, 7, 10, P.p); g.hline(3, 9, 10, P.c); });
  SYM['n-arts'] = nav(function (g) { g.rect(4, 2, 8, 2, P.V); g.rect(2, 4, 12, 3, P.V); g.rect(4, 7, 8, 3, P.v); g.rect(6, 10, 4, 2, P.v); g.set(7, 12, P.v); g.rect(4, 3, 2, 2, '#e8d8ff'); });
  SYM['n-reports'] = nav(function (g) { g.rect(1, 3, 14, 10, P.p); g.line(1, 3, 8, 8, P.S); g.line(14, 3, 8, 8, P.S); g.disc(8, 10, 2, 2, P.R); });
  SYM['n-overview'] = nav(function (g) { g.rect(1, 1, 14, 14, P.p); g.rect(1, 1, 14, 3, P.D); for (var i = 6; i < 15; i += 3) g.hline(2, i, 12, P.S); g.vline(6, 4, 11, P.S); g.rect(2, 6, 3, 1, P.n); g.rect(2, 9, 3, 1, P.R); g.rect(2, 12, 3, 1, P.u); });
  SYM['i-clock'] = iconGrid(mono('clock', P.D));
  SYM['n-empire'] = nav(function (g) { glyph(g, 1, 4, 'crown', P.o, 2); g.rect(1, 3, 14, 1, P.o); });
  // fallback unit symbols
  ['inf', 'cav', 'scout', 'ram', 'cat', 'chief', 'settler'].forEach(function (k) {
    var map = { inf: 'g1', cav: 'g4', scout: 'g3', ram: 'g7', cat: 'g8', chief: 'g9', settler: 'g10' };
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
  function hero(tribe) { // pixel bust of the hero
    var tr = TR[tribe] || TR.romans, g = new Grid(24, 24);
    g.rect(0, 0, 24, 24, '#e8d6a8');
    g.rect(4, 17, 16, 7, tr.tunic); g.hline(4, 17, 16, sh(tr.tunic, 0.2)); g.rect(10, 17, 4, 3, tr.trim);
    g.rect(8, 7, 8, 9, P.f); g.rect(9, 15, 6, 2, P.F); g.set(10, 11, P.k); g.set(13, 11, P.k); g.hline(10, 14, 4, P.F);
    g.rect(7, 4, 10, 4, tr.helm); g.vline(7, 8, 4, tr.helm); g.vline(16, 8, 4, tr.helm); g.vline(11, 8, 4, tr.helm); g.vline(12, 8, 4, tr.helm);
    if (tribe === 'teutons') { g.rect(5, 2, 2, 4, P.m); g.rect(17, 2, 2, 4, P.m); } else g.rect(10, 1, 4, 3, P.R);
    return g.svg('%CLS%');
  }
  return { hero: hero, building: building, unit: unit, village: village, oasis: oasis, oasisBadge: oasisBadge, shade: sh };
})();
