/* Grant Quest: a small, silly platformer about academic life.
   No dependencies. The simulation (createState, step) is independent of the
   drawing and input code, so it can be tested without a browser. */
(() => {
  'use strict';

  // ---------------------------------------------------------------- settings
  const T = 32, COLS = 316, ROWS = 13, W = 768, H = ROWS * T;
  const NEED = 15;            // manuscripts required for the grant
  const TENURE_PAPERS = 35, TENURE_YEARS = 4, YEAR = 3600; // tenure: at least this many papers, in less time than this (one year = one minute)
  const LIVES = 5;            // "motivation"
  const GRAVITY = 0.55, JUMP = -11.2, FLOOR = 11;
  const EMPTY = 0, GROUND = 1, BENCH = 2, BLOCK = 3, USED = 4, BOOKS = 5, WALL = 6;
  const WALL_COL = 299, GRANT_COL = 307, ARENA_L = 283;

  const SAY = {
    paper: ['Submitted!', 'Preprint!', 'Accepted!', 'Self-citation!', 'et al.!', 'Salami slice!', 'Open access!', 'Final_v7_FINAL!'],
    bug: ['Fixed!', 'Works on my machine!', "It's a feature!", 'Commented it out!', 'Turned it off and on!'],
    flask: ['Moved to the appendix!', 'n = 1!', 'Negative result!', 'Future work!', 'Blamed the humidity!'],
    boss: ['MINOR REVISIONS?!', 'MAJOR REVISIONS!', 'REJECT!'],
    hurtBug: ['Segmentation fault!', 'NaN!', 'Index out of bounds!'],
    hurtFlask: ['Not reproducible!', 'It exploded. Again.', 'Contaminated!'],
    hurtBoss: ['Not novel enough!', 'Cite my 12 papers!', 'Unclear motivation!'],
    fed: ['Fed!', 'Food coma!', 'Bribed with snacks!', 'Took the last slice!', 'Catered!'],
    exam: ['Lecture hall double-booked!', 'Typo in question 3!', 'Printer jam, 150 copies to go!', 'No invigilators left!'],
    vacation: ['Rock!', 'Should have worn a helmet!', 'Falling! TAKE!', 'Just one quick e-mail...'],
    pit: ['Fell into the funding gap!', 'Budget cut!', 'No-cost extension!']
  };

  // Dreadful e-mails: subject, replies when stomped, consequences when hit
  const MAILS = [
    ['Invitation to review', ['Declined to review!', 'Suggested a rival!'], 'Due in 7 days. Unpaid.'],
    ['Please correct 200 exams', ['Exams graded!', 'Partial credit for all!'], 'Handwriting: illegible!'],
    ['Status report due TODAY', ['Copied last year\'s!', '"Work is ongoing"!'], 'Wrong template!'],
    ['Reimbursement rejected', ['Found the receipt!', 'Paid it yourself!'], 'Original receipt missing!'],
    ['Mandatory online training', ['Clicked through it!', 'Certified!'], 'Please restart module 1!'],
    ['3-hour budget meeting', ['Declined!', 'Could be an e-mail!'], 'Any other business?'],
    ['Re: Re: Re: URGENT!!!', ['Marked as spam!', 'Out of office!'], 'You were in CC!'],
    ['Will this be on the exam?', ['"Yes."', 'See the syllabus!'], 'It was in the syllabus!'],
    ['I deserve 0.3 points more', ['Regraded: 0.2 less!', 'Rubric applied!'], 'Formal appeal filed!'],
    ['Quick call during vacation?', ['No signal up here!', 'Gone climbing!'], 'You had one bar of signal!']
  ];

  const ZONES = [
    { from: 0, name: 'WORLD 1: THE LAB', sub: 'Nothing here is calibrated', sky: ['#a9d8f0', '#eef9ff'], hill: '#8fc3b5', ground: '#6b7f8f', top: '#cfd8df', gap: 'FUNDING GAP', lift: 0 },
    { from: 66, name: 'WORLD 2: EXAM SEASON', sub: 'You need to organize exams.', sky: ['#7fc4e8', '#fdf3cf'], hill: '#9cc46b', ground: '#7a6248', top: '#8cc152', gap: 'NO ROOM', lift: 0 },
    { from: 118, name: 'WORLD 3: PEER REVIEW SWAMP', sub: 'Estimated waiting time: 6 to 18 months', sky: ['#43355f', '#a98fbd'], hill: '#5b4a78', ground: '#4a4038', top: '#7fa05a', gap: 'FUNDING GAP', lift: 0 },
    { from: 188, name: 'WORLD 4: VACATION', sub: 'Bring your laptop, just in case', sky: ['#5fa8dc', '#e3f3fb'], hill: '#7d9a6a', ground: '#8a7f76', top: '#c9beb0', gap: 'NO BELAY', lift: 20 },
    { from: 240, name: 'WORLD 5: GRANT MOUNTAIN', sub: 'Success rate: do not ask', sky: ['#e98f5a', '#fbe6c4'], hill: '#b9705a', ground: '#7a5548', top: '#fff6ea', gap: 'FUNDING GAP', lift: 40 }
  ];
  const zoneAt = c => { let i = 0; ZONES.forEach((z, k) => { if (c >= z.from) i = k; }); return i; };

  const SIGNS = [
    [3, 'Arrows + Space'], [20, 'Mind the funding gap'], [45, 'Safety shower: broken'],
    [69, 'Print 200 exams by 8:00'], [92, 'Seating plan: version 9'], [113, 'Graded so far: 3 of 200'],
    [120, 'Please wait for Reviewer 3'], [152, 'Your call is important to us'], [174, 'Deadline: yesterday'],
    [191, 'Out of office (mostly)'], [208, 'Helmets recommended'], [234, 'No reception. Finally.'],
    [242, 'Form 27b goes here'], [274, 'Free coffee (for speakers)'], [281, 'Reviewer 2 ahead'], [303, 'Impact this way']
  ];

  // ------------------------------------------------------------------- level
  const PITS = [22, 41, 79, 97, 109, 122, 134, 147, 170, 197, 210, 225, 247, 260, 271];   // first column, 3 wide
  const BENCHES = [ // row, from, to
    [8, 12, 15], [8, 27, 30], [5, 31, 34], [8, 46, 49],
    [8, 84, 87], [5, 88, 91], [8, 101, 104],
    [8, 127, 129], [8, 140, 143], [5, 144, 146], [8, 156, 160], [5, 161, 165], [8, 175, 178], [8, 184, 186],
    [8, 192, 194], [8, 214, 217], [5, 218, 221], [8, 230, 232]
  ];
  const STACKS = [ // column, height
    [18, 1], [36, 2], [37, 2], [56, 2], [74, 1], [75, 2], [94, 1], [152, 1], [153, 2], [167, 1],
    [203, 1], [204, 2], [205, 3], [206, 3],
    [252, 1], [253, 2], [254, 3], [255, 3], [265, 1], [266, 2], [267, 3], [268, 3]
  ];
  const BLOCKS = {
    8: 'paper', 9: 'coffee', 34: 'coffee', 52: 'paper', 53: 'bug', 61: 'coffee', 106: 'paper', 107: 'bug', 139: 'paper', 154: 'coffee',
    181: 'paper', 182: 'bug', 183: 'coffee', 222: 'paper', 223: 'coffee', 244: 'paper', 276: 'coffee', 278: 'paper'
  };
  const PAPERS = [
    [13, 7], [14, 7], [23, 8], [28, 7], [32, 4], [33, 4], [42, 8], [48, 7], [56, 8],
    [80, 8], [86, 7], [90, 4], [98, 8], [103, 7],
    [123, 8], [128, 7], [135, 8], [142, 7], [145, 4], [148, 8], [158, 7], [163, 4], [164, 4], [177, 7],
    [193, 7], [198, 8], [205, 7], [211, 8], [219, 4],
    [248, 8], [254, 7], [261, 8], [267, 7], [272, 8]
  ];
  const FOES = { // column, or [column, kind of e-mail]
    bug: [16, 30, 39, 47, 58, 77, 100, 116, 131, 144, 162, 178, 201, 220, 237, 243, 258, 275],
    flask: [33, 50, 93, 132, 157, 173, 214, 264, 278],
    mail: [64, [88, 7], [104, 8], [114, 1], 126, 155, 168, 186, [208, 9], [229, 4], 251, 269]
  };
  // Swinging obstacles: column of the hook, rope length, amplitude (rad), speed, phase, look, world
  const SWINGS = [
    [72, 278, 0.85, 0.036, 0, 'exam', 'exam'], [83, 190, 1.0, 0.043, 1.5, 'clock', 'exam'], [95, 278, 0.8, 0.036, 3, 'exam', 'exam'],
    [106, 170, 1.0, 0.046, 0.6, 'clock', 'exam'], [113, 278, 0.7, 0.04, 2, 'exam', 'exam'],
    [195, 278, 0.7, 0.038, 1, 'rock', 'vacation'], [207, 170, 1.0, 0.045, 0, 'laptop', 'vacation'], [214, 278, 0.7, 0.037, 2.4, 'rock', 'vacation'],
    [224, 190, 1.0, 0.043, 0.8, 'laptop', 'vacation'], [234, 278, 0.75, 0.038, 3.6, 'rock', 'vacation']
  ].map(([c, len, amp, speed, phase, look, world]) => ({ c, len, amp, speed, phase, look, world }));
  const HOOK_Y = 36, BOB = 15;
  const CHECKPOINTS = [66, 118, 188, 240, 280];
  const TREATS = [['mug', 30, 7], ['mug', 165, 4], ['mug', 231, 7], ['food', 146, 4]]; // items standing around
  const SNACKS = ['pizza', 'donut', 'banana', 'sandwich', 'apple', 'cheese'];
  const SNACK_GRAVITY = 0.28, AMMO = 10, DROP_CHANCE = 0.08; // free food is rare, except right after seminars

  function makeFoe(type, col, y) {
    const size = { bug: [28, 20], flask: [24, 30], mail: [30, 20], boss: [44, 58] }[type];
    const e = { type, w: size[0], h: size[1], x: col * T + 2, vx: -1, vy: 0, t: col * 7, dead: 0, ground: false, inv: 0 };
    e.y = y !== undefined ? y : FLOOR * T - e.h;
    if (type === 'mail') { e.y = 7.4 * T; e.homeX = e.x; e.homeY = e.y; }
    if (type === 'boss') { e.hp = 3; e.vx = -1.1; }
    return e;
  }

  function makeItem(type, x, y, vx, vy) {
    return { type, x, y, w: type === 'mug' ? 24 : 30, h: type === 'mug' ? 22 : 18, vx: vx || 0, vy: vy || 0, t: 0 };
  }

  function createState(seed) {

    const g = new Uint8Array(COLS * ROWS);
    const set = (c, r, v) => { g[r * COLS + c] = v; };
    for (let c = 0; c < COLS; c++) {
      if (PITS.some(p => c >= p && c < p + 3)) continue;
      for (let r = FLOOR; r < ROWS; r++) set(c, r, GROUND);
    }
    for (const [r, a, b] of BENCHES) for (let c = a; c <= b; c++) set(c, r, BENCH);
    for (const [c, h] of STACKS) for (let i = 1; i <= h; i++) set(c, FLOOR - i, BOOKS);
    for (const c of Object.keys(BLOCKS)) set(+c, 7, BLOCK);
    for (let r = 0; r < FLOOR; r++) set(WALL_COL, r, WALL);
    const foes = [];
    for (const type of Object.keys(FOES)) FOES[type].forEach((v, i) => { const [c, kind] = Array.isArray(v) ? v : [v, i % 7], e = makeFoe(type, c); e.kind = kind; foes.push(e); });
    foes.push(makeFoe('boss', WALL_COL - 6));
    return {
      mode: 'play', t: 0, seed: seed || 7, grid: g, foes, shots: [], snacks: [], pops: [],
      items: TREATS.map(([k, c, r]) => { const o = makeItem(k, c * T + 2, 0); o.y = (r + 1) * T - o.h; return o; }),
      papers: PAPERS.map(([c, r]) => ({ x: c * T + 5, y: r * T + 2, w: 22, h: 28, got: false })),
      total: PAPERS.length + Object.values(BLOCKS).filter(v => v === 'paper').length,
      p: { x: 3 * T, y: FLOOR * T - 38, w: 20, h: 38, vx: 0, vy: 0, dir: 1, ground: true, coyote: 0, buffer: 0, inv: 0, coffee: 0, step: 0, grow: 0, food: 0, wait: 0 },
      got: 0, lives: LIVES, cites: 0, spawn: 3, zone: -1, banner: 0, held: false, nag: 0, shake: 0, sounds: []
    };
  }

  // -------------------------------------------------------------- simulation
  const tile = (s, c, r) => {
    if (c < 0 || c >= COLS) return GROUND;
    if (r >= ROWS) return EMPTY;
    if (r < 0) return s.grid[c] === WALL ? WALL : EMPTY;
    return s.grid[r * COLS + c];
  };
  const solid = v => v !== EMPTY && v !== BENCH;
  const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const random = s => { s.seed = (s.seed * 16807) % 2147483647; return s.seed / 2147483647; };
  const pick = (s, list) => list[Math.floor(random(s) * list.length)];
  const pop = (s, x, y, text, color) => { s.pops.push({ x, y, text, color: color || '#ffffff', t: 0 }); if (s.pops.length > 8) s.pops.shift(); };

  // Moves a body through the tiles. Returns the column of a block hit from below, or -1.
  function move(s, b) {
    let bumped = -1;
    b.wall = false;
    b.x += b.vx;
    let r0 = Math.floor(b.y / T), r1 = Math.floor((b.y + b.h - 0.01) / T);
    const c = Math.floor((b.vx > 0 ? b.x + b.w - 0.01 : b.x) / T);
    if (b.vx !== 0) for (let r = r0; r <= r1; r++) if (solid(tile(s, c, r))) {
      b.x = b.vx > 0 ? c * T - b.w : (c + 1) * T;
      b.vx = 0; b.wall = true; break;
    }
    const before = b.y + b.h;
    b.y += b.vy;
    b.ground = false;
    const c0 = Math.floor(b.x / T), c1 = Math.floor((b.x + b.w - 0.01) / T);
    if (b.vy >= 0) {
      const r = Math.floor((b.y + b.h - 0.01) / T);
      for (let k = c0; k <= c1; k++) {
        const v = tile(s, k, r);
        if (solid(v) || (v === BENCH && before <= r * T + 0.01)) { b.y = r * T - b.h; b.vy = 0; b.ground = true; break; }
      }
    } else {
      const r = Math.floor(b.y / T), mid = (b.x + b.w / 2) / T;
      let best = 9;
      for (let k = c0; k <= c1; k++) if (solid(tile(s, k, r)) && Math.abs(k + 0.5 - mid) < best) { best = Math.abs(k + 0.5 - mid); bumped = k; }
      if (bumped >= 0) { b.y = (r + 1) * T; b.vy = 0; if (tile(s, bumped, r) !== BLOCK) bumped = -1; }
    }
    return bumped;
  }

  function collect(s, x, y) {
    s.got++; s.cites += 10; s.sounds.push('paper');
    pop(s, x, y, s.got === NEED ? 'Enough for a proposal!' : pick(s, SAY.paper), '#fff3a8');
  }

  function hurt(s, text) {
    const p = s.p;
    if (p.inv > 0) return;
    s.lives--; p.inv = 110; s.shake = 12; s.sounds.push('hurt');
    pop(s, p.x, p.y - 8, text, '#ffb3a8');
    if (s.lives <= 0) { s.mode = 'over'; s.sounds.push('over'); }
  }

  function useBlock(s, c) {
    s.grid[7 * COLS + c] = USED;
    const x = c * T, y = 6 * T, what = BLOCKS[c];
    if (what === 'paper') collect(s, x, y);
    else if (what === 'coffee') {
      s.items.push(makeItem('mug', x + 4, 7 * T - 23, s.p.dir * 1.3, -4)); s.sounds.push('bump');
      pop(s, x - 10, y - 8, 'Fresh coffee!', '#ffd9a0');
    } else {
      s.foes.push(makeFoe('bug', c, y)); s.sounds.push('bump');
      pop(s, x - 20, y - 8, 'New bug introduced!', '#d5ffb0');
    }
  }

  // The scientist grows while caffeinated. Feet stay in place, and growth waits for free space.
  function resize(s) {
    const p = s.p, goal = p.coffee > 0 ? 1 : 0;
    if (p.grow === goal) return;
    const k = goal > p.grow ? Math.min(1, p.grow + 0.08) : Math.max(0, p.grow - 0.08);
    const w = 20 + 8 * k, h = 38 + 18 * k, y = p.y + p.h - h, mid = p.x + p.w / 2 - w / 2;
    for (const dx of [0, -w + p.w, w - p.w]) {
      const x = mid + dx;
      let free = true;
      for (let r = Math.floor(y / T); r <= Math.floor((y + h - 0.01) / T); r++)
        for (let c = Math.floor(x / T); c <= Math.floor((x + w - 0.01) / T); c++) if (solid(tile(s, c, r))) free = false;
      if (free) { p.x = x; p.y = y; p.w = w; p.h = h; p.grow = k; return; }
    }
  }

  function throwSnack(s) {
    const p = s.p;
    p.food--; p.wait = 13;
    const q = { kind: pick(s, SNACKS), x: p.x + p.w / 2 - 8, y: p.y + p.h * 0.3, w: 16, h: 16, vx: p.dir * 6.5 + p.vx * 0.5, vy: -3.6, t: 0 };
    // Aim at the nearest enemy ahead, including e-mails overhead
    let best = 420, foe = null;
    for (const e of s.foes) {
      const dx = (e.x + e.w / 2 - q.x - 8) * p.dir;
      if (!e.dead && !(e.inv > 0) && dx > -20 && dx < best) { best = dx; foe = e; }
    }
    if (foe) {
      const n = Math.max(10, Math.min(48, Math.round(best / 7)));
      const later = foe.type === 'mail'
        ? { x: foe.homeX + Math.sin((foe.t + n) / 50) * 70, y: foe.homeY + Math.sin((foe.t + n) / 23) * 26 }
        : { x: foe.x + (foe.type === 'bug' ? foe.vx * n : 0), y: foe.y };
      q.vx = (later.x + foe.w / 2 - 8 - q.x) / n;
      q.vy = (later.y + foe.h / 2 - 8 - q.y) / n - SNACK_GRAVITY * (n + 1) / 2;
    }
    s.snacks.push(q);
    s.sounds.push('toss');
    if (p.food === 0) pop(s, p.x - 20, p.y - 10, 'Buffet closed!', '#ffd9a0');
  }

  function stepItem(s, o) {
    if (Math.abs(o.x - s.p.x) > W) return;
    o.t++;
    const vx = o.vx;
    o.vy = Math.min(10, o.vy + 0.45);
    move(s, o);
    if (o.wall) o.vx = -vx;
    if (o.y > H + 40) o.gone = true;
    if (o.t < 12 && vx || !hit(s.p, o)) return;
    o.gone = true;
    if (o.type === 'mug') {
      s.p.coffee = 600; s.lives = Math.min(LIVES, s.lives + 1); s.sounds.push('coffee');
      pop(s, o.x - 10, o.y - 30, 'COFFEE! Supersized!', '#ffd9a0');
    } else {
      s.p.food = AMMO; s.sounds.push('coffee');
      pop(s, o.x - 10, o.y - 30, 'FREE FOOD! Throw it!', '#ffd9a0');
    }
  }

  function defeat(s, e, text) {
    e.dead = 1; s.cites += 5; s.sounds.push('stomp');
    pop(s, e.x - 10, e.y - 10, text, '#d5ffb0');
    if (random(s) < DROP_CHANCE) { s.items.push(makeItem('food', e.x, e.y - 6, 0.8, -6)); pop(s, e.x - 20, e.y - 34, 'Leftovers from a seminar!', '#ffd9a0'); }
  }

  function bossHit(s, e, text) {
    e.hp--; e.inv = 70; s.shake = 8; s.sounds.push('stomp');
    if (e.hp > 0) { pop(s, e.x - 30, e.y - 14, text || (e.hp === 2 ? SAY.boss[1] : SAY.boss[0]), '#ffd0f0'); return; }
    e.dead = 1; s.cites += 100; s.sounds.push('open');
    pop(s, e.x - 40, e.y - 14, 'ACCEPTED! (Reluctantly.)', '#c8ffc0');
    pop(s, (WALL_COL - 3) * T, 5 * T, 'Paywall removed!', '#fff3a8');
    for (let r = 0; r < FLOOR; r++) s.grid[r * COLS + WALL_COL] = EMPTY;
    s.shots.length = 0;
  }

  function stepSnack(s, q) {
    q.t++; q.vy += SNACK_GRAVITY; q.x += q.vx; q.y += q.vy;
    if (q.t > 120 || solid(tile(s, Math.floor((q.x + 8) / T), Math.floor((q.y + 8) / T)))) { q.gone = true; return; }
    for (const e of s.foes) if (!e.dead && !(e.inv > 0) && hit(q, e)) {
      q.gone = true;
      if (e.type === 'boss') bossHit(s, e, e.hp === 3 ? 'Conflict of interest! ...Tasty.' : 'Is there dessert?');
      else defeat(s, e, pick(s, SAY.fed));
      return;
    }
  }

  function stepPlayer(s, inp) {

    const p = s.p, max = p.coffee > 0 ? 4.8 : 3.6, acc = p.ground ? 0.42 : 0.3;
    if (inp.r && !inp.l) { p.vx = Math.min(max, p.vx + acc); p.dir = 1; }
    else if (inp.l && !inp.r) { p.vx = Math.max(-max, p.vx - acc); p.dir = -1; }
    else p.vx = Math.abs(p.vx) < 0.3 ? 0 : p.vx * (p.ground ? 0.8 : 0.95);
    if (inp.j && !s.held) p.buffer = 8;
    s.held = !!inp.j;
    p.coyote = p.ground ? 7 : p.coyote - 1;
    if (p.buffer > 0 && p.coyote > 0) { p.vy = JUMP; p.buffer = 0; p.coyote = 0; s.sounds.push('jump'); }
    p.buffer--;
    if (!inp.j && p.vy < -4.5) p.vy = -4.5;
    p.vy = Math.min(11, p.vy + GRAVITY);
    const block = move(s, p);
    if (block >= 0) useBlock(s, block);
    if (p.inv > 0) p.inv--;
    if (p.coffee > 0) p.coffee--;
    resize(s);
    if (p.wait > 0) p.wait--;
    if (inp.f && p.food > 0 && p.wait === 0) throwSnack(s);
    p.step += Math.abs(p.vx);
    if (p.y > H + 60) {
      p.inv = 0;
      hurt(s, '');
      p.x = s.spawn * T; p.y = FLOOR * T - p.h; p.vx = p.vy = 0;
      pop(s, p.x - 30, p.y - 24, pick(s, SAY.pit), '#ffb3a8');
    }
  }

  function stepFoe(s, e) {
    const p = s.p;
    if (e.dead) { e.dead++; e.y += e.type === 'boss' ? -1.2 : 0; return; }
    if (Math.abs(e.x - p.x) > W * 0.8) return;
    e.t++;
    if (e.inv > 0) e.inv--;
    if (e.type === 'mail') {
      const old = e.x;
      e.x = e.homeX + Math.sin(e.t / 50) * 70; e.y = e.homeY + Math.sin(e.t / 23) * 26; e.vx = e.x - old;
    } else {
      if (e.type === 'boss') {
        if (p.x < (ARENA_L - 4) * T) return;
        const speed = 1.1 + (3 - e.hp) * 0.5;
        if (e.ground && e.t % 170 === 0) e.vy = -8;
        if (e.t % 115 === 0) {
          const d = p.x < e.x ? -1 : 1;
          s.shots.push({ x: e.x + 12, y: e.y + 16, w: 20, h: 16, vx: d * 3, t: 0 }); s.sounds.push('shot');
        }
        if (e.x < ARENA_L * T) e.vx = speed;
        else if (e.vx === 0) e.vx = -speed;
        e.vx = Math.sign(e.vx) * speed;
      } else if (e.type === 'flask') {
        if (e.ground) { e.vx = 0; if (e.t % 75 === 0) { e.vy = -7.5; e.hop = e.hop === 1 ? -1 : 1; e.vx = e.hop * 1.1; } }
      } else if (e.ground) {
        const ahead = Math.floor((e.vx > 0 ? e.x + e.w : e.x) / T), below = Math.floor((e.y + e.h + 2) / T);
        if (tile(s, ahead, below) === EMPTY) e.vx = -e.vx;
      }
      const dir = e.vx;
      e.vy = Math.min(11, e.vy + GRAVITY);
      move(s, e);
      if (e.wall) { e.vx = -dir; if (e.hop) e.hop = -e.hop; }
      if (e.y > H + 60) { e.dead = 99; return; }
    }
    if (!hit(p, e)) return;
    const stomp = p.vy > 0.6 && p.y + p.h - e.y < 20;
    if (e.type === 'boss') {
      if (e.inv > 0) return;
      if (stomp) {
        p.vy = s.held ? -11 : -8.5;
        bossHit(s, e);
      } else if (p.coffee <= 0) hurt(s, pick(s, SAY.hurtBoss));
      return;
    }
    if (stomp || p.coffee > 0) {
      if (stomp) p.vy = s.held ? -10.5 : -7.5;
      defeat(s, e, pick(s, e.type === 'mail' ? MAILS[e.kind][1] : SAY[e.type]));
    } else {
      hurt(s, e.type === 'mail' ? MAILS[e.kind][2] : pick(s, e.type === 'bug' ? SAY.hurtBug : SAY.hurtFlask));
    }
  }

  // Pendulum position at the current time
  function bob(s, w) {
    const a = w.amp * Math.sin(s.t * w.speed + w.phase);
    return { a, x: w.c * T + T / 2 + Math.sin(a) * w.len, y: HOOK_Y + Math.cos(a) * w.len };
  }
  function stepSwings(s) {
    const p = s.p;
    if (p.coffee > 0 || p.inv > 0) return;
    for (const w of SWINGS) {
      if (Math.abs(w.c * T - p.x) > w.len + 60) continue;
      const b = bob(s, w), dx = b.x - Math.max(p.x, Math.min(b.x, p.x + p.w)), dy = b.y - Math.max(p.y, Math.min(b.y, p.y + p.h));
      if (dx * dx + dy * dy < BOB * BOB) { hurt(s, pick(s, SAY[w.world])); return; }
    }
  }

  const years = s => s.t / YEAR;
  const showYears = s => (Math.floor(years(s) * 100) / 100).toFixed(2);
  // Tenure is reserved for the prolific and the fast. Everybody else gets a grant.
  const tenured = s => s.mode === 'win' && s.got >= TENURE_PAPERS && years(s) < TENURE_YEARS;

  function step(s, inp) {
    if (s.mode !== 'play') return s;
    s.t++;
    s.sounds.length = 0;
    const p = s.p;
    stepPlayer(s, inp);
    stepSwings(s);
    for (const e of s.foes) stepFoe(s, e);
    for (const o of s.items) stepItem(s, o);
    s.items = s.items.filter(o => !o.gone);
    for (const q of s.snacks) stepSnack(s, q);
    s.snacks = s.snacks.filter(q => !q.gone);
    s.foes = s.foes.filter(e => e.dead < 30);
    for (const q of s.shots) {
      q.x += q.vx; q.t++;
      q.y += Math.sin(q.t / 9) * 0.8;
      if (hit(p, q) && !q.gone) { q.gone = true; if (p.coffee <= 0) hurt(s, 'Desk rejected!'); }
      if (solid(tile(s, Math.floor((q.x + 10) / T), Math.floor((q.y + 8) / T)))) q.gone = true;
    }
    s.shots = s.shots.filter(q => !q.gone && q.t < 260);
    for (const m of s.papers) if (!m.got && hit(p, m)) { m.got = true; collect(s, m.x - 10, m.y - 6); }
    for (const c of CHECKPOINTS) if (c > s.spawn && p.x > c * T) { s.spawn = c; s.sounds.push('check'); pop(s, c * T - 30, 8 * T, c === ZONES[2].from ? 'Grades submitted!' : 'Mid-term review passed!', '#fff3a8'); }
    const z = zoneAt(p.x / T);
    if (z > s.zone) { s.banner = s.zone === 1 ? 400 : 170; s.zone = z; } // surviving exam season is praised first
    if (s.banner > 0) s.banner--;
    if (s.shake > 0) s.shake--;
    if (s.nag > 0) s.nag--;
    for (const o of s.pops) o.t++;
    s.pops = s.pops.filter(o => o.t < 85);
    if (p.x + p.w > GRANT_COL * T && p.x < (GRANT_COL + 2) * T && s.mode === 'play') {
      if (s.got >= NEED) { s.mode = 'win'; s.sounds.push(tenured(s) ? 'tenure' : 'win'); }
      else if (!s.nag) { s.nag = 100; pop(s, (GRANT_COL - 5) * T, 6 * T, `Insufficient preliminary data: ${NEED - s.got} more!`, '#ffb3a8'); s.sounds.push('bump'); }
    }
    return s;
  }

  // Final score, shown on the highscore board
  function score(s) {
    return s.cites * 10 + s.lives * 100 + (s.mode === 'win' ? 1000 + Math.max(0, Math.round((300 - s.t / 60) * 10)) : 0) + (tenured(s) ? 1000 : 0);
  }

  // ------------------------------------------------------------------ avatar
  const AVATAR = {
    hair: ['Wild (grant deadline)', 'Short', 'Long', 'Bun', 'Curly', 'Headscarf', 'Bald (peer review)'],
    eyes: ['Lab goggles', 'Glasses', 'None'],
    extra: ['None', 'Beard', 'Bow tie', 'Doctoral hat'],
    skin: ['#f6d7bd', '#e8b98f', '#c98f6b', '#a66f4b', '#7d4f33', '#553322'],
    tint: ['#4b3428', '#1f1a1c', '#d9b04a', '#b5522a', '#a9adb5', '#7a4fd0', '#2f9e8f'],
    coat: ['#ffffff', '#bfe0f7', '#c9edc4', '#f9cfe0', '#ffe39a', '#4a5064']
  };
  const DEFAULT_AVATAR = { hair: 0, eyes: 0, extra: 0, skin: 2, tint: 0, coat: 0 };
  function cleanAvatar(a) {
    const out = {};
    for (const k of Object.keys(AVATAR)) { const v = a ? Number(a[k]) : NaN; out[k] = Number.isInteger(v) && v >= 0 && v < AVATAR[k].length ? v : DEFAULT_AVATAR[k]; }
    return out;
  }

  // ----------------------------------------------------------------- drawing
  const FONT = 'ui-monospace, Menlo, Consolas, monospace';
  const mix = (a, b, k) => {
    const h = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16));
    const u = h(a), v = h(b);
    return `rgb(${u.map((q, i) => Math.round(q + (v[i] - q) * k)).join(',')})`;
  };

  function label(g, text, x, y, size, color, align, outline) {
    g.font = `bold ${size}px ${FONT}`;
    g.textAlign = align || 'left';
    g.textBaseline = 'middle';
    if (outline !== false) { g.lineWidth = Math.max(3, size / 4); g.strokeStyle = 'rgba(25,20,35,.85)'; g.lineJoin = 'round'; g.strokeText(text, x, y); }
    g.fillStyle = color;
    g.fillText(text, x, y);
  }
  const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

  // Landscapes: Aachen, Zurich, and Cambridge (MA). y = 0 is the ground, negative is up.
  const poly = (g, c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  const dome = (g, c, x, y, rx, ry) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, 0, Math.PI, 0); g.closePath(); g.fill(); };
  const windows = (g, c, x, y, nx, ny, dx, dy, w, h) => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) box(g, c, x + i * dx, y + j * dy, w, h); };

  function drawTurbine(g, x, base, h, t, tone) {
    const c = tone || '#f4f7f9', top = base - h, r = h * 0.46;
    poly(g, c, [[x - h * 0.028, base], [x - h * 0.012, top], [x + h * 0.012, top], [x + h * 0.028, base]]);
    for (let i = 0; i < 3; i++) {
      g.save(); g.translate(x, top); g.rotate(t / 45 + x + i * Math.PI * 2 / 3);
      poly(g, c, [[-1, 0], [-h * 0.03, -r * 0.25], [0, -r], [h * 0.012, -r * 0.2], [1, 0]]); g.restore();
    }
    g.fillStyle = '#b9c4cc'; g.beginPath(); g.arc(x, top, Math.max(2, h * 0.025), 0, 7); g.fill();
  }

  // A lead climber: clips the rope into one bolt after another, takes a fall below the last clip, finishes, and is lowered
  function drawClimber(g, x, base, top, t, shirt, n) {
    const u = ((t + n * 410) % 1900) / 1900, BOLTS = 6, part = (a, b) => (u - a) / (b - a);
    let k, clipped, up = false;
    if (u < 0.42) { k = part(0, 0.42) * 0.64; clipped = Math.floor(k * BOLTS); up = true; }
    else if (u < 0.435) { k = 0.64 - 0.28 * part(0.42, 0.435) ** 2; clipped = 3; }       // the fall
    else if (u < 0.52) { k = 0.36; clipped = 3; }                                       // hanging, thinking about life
    else if (u < 0.86) { k = 0.36 + 0.64 * part(0.52, 0.86); clipped = Math.max(3, Math.floor(k * BOLTS)); up = true; }
    else { k = 1 - part(0.86, 1); clipped = BOLTS; }
    const lane = q => x + Math.sin(q * 9 + n) * 7, high = q => base - 14 - (base - top - 14) * q;
    const y = high(k) - 10, m = up ? Math.sin(t / 16 + n) : 0.2, cx = lane(k);
    const line = (c, w, pts) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); };
    const bolts = []; for (let i = 1; i <= BOLTS; i++) bolts.push([lane(i / BOLTS) + 5, high(i / BOLTS)]);
    line('#e8452c', 1.3, [[x - 17, base - 11], ...bolts.slice(0, clipped), [cx, y + 10]]);  // rope: belayer, clipped bolts, climber
    bolts.forEach(([a, b], i) => { box(g, '#4d535b', a - 1.5, b - 2.5, 3, 3); if (i < clipped) box(g, '#f2c230', a - 1, b, 2, 5); });
    line('#3a2c28', 2.6, [[cx, y + 11], [cx - 6, y + 15 - m * 3], [cx - 5, y + 21 - m * 3]]); line('#3a2c28', 2.6, [[cx, y + 11], [cx + 7, y + 15 + m * 3], [cx + 5, y + 21 + m * 3]]);
    line('#e3b48f', 2.4, [[cx, y + 3], [cx - 6, y - 1 + m * 3], [cx - 5, y - 7 + m * 4]]); line('#e3b48f', 2.4, [[cx, y + 3], [cx + 6, y - 1 - m * 3], [cx + 6, y - 7 - m * 4]]);
    box(g, shirt, cx - 3.5, y + 1, 7, 10); box(g, '#f4f1ea', cx - 2, y + 10, 4, 4);         // shirt and chalk bag
    g.fillStyle = '#f2c230'; g.beginPath(); g.arc(cx, y - 3, 4, 0, 7); g.fill();            // helmet
    const bx = x - 22;                                                                    // belayer
    line('#3a2c28', 2.6, [[bx - 2, base], [bx, base - 8], [bx + 3, base]]); box(g, '#4a5fa8', bx - 3, base - 18, 7, 11);
    line('#e3b48f', 2.2, [[bx + 2, base - 15], [bx + 6, base - 11]]); g.fillStyle = '#e8452c'; g.beginPath(); g.arc(bx + 1, base - 21, 4, 0, 7); g.fill();
  }

  function drawCliff(g, x, w, h, c, shade) {
    poly(g, c, [[x, 20], [x + w * 0.06, -h * 0.55], [x + w * 0.16, -h * 0.9], [x + w * 0.4, -h], [x + w * 0.7, -h * 0.94], [x + w * 0.9, -h * 0.72], [x + w, 20]]);
    poly(g, shade, [[x + w * 0.7, -h * 0.94], [x + w * 0.9, -h * 0.72], [x + w, 20], [x + w * 0.8, 20], [x + w * 0.76, -h * 0.5]]);
    g.strokeStyle = shade; g.lineWidth = 2;
    for (const [a, b, q] of [[0.2, 0.84, 0.05], [0.36, 0.95, -0.03], [0.53, 0.9, 0.04], [0.64, 0.7, -0.05]]) { g.beginPath(); g.moveTo(x + w * a, -h * b); g.lineTo(x + w * (a + q), -h * b * 0.72); g.lineTo(x + w * (a + q / 3), -h * b * 0.45); g.lineTo(x + w * (a + q), -h * 0.12); g.stroke(); }
    for (let i = 0; i < 9; i++) box(g, shade, x + w * (0.14 + ((i * 37) % 60) / 100), -h * (0.25 + ((i * 23) % 60) / 100), 12, 3);
  }

  function drawExamSeason(g, t) {
    const wall = '#d9b48a', dark = '#9c6b4a', glass = '#e6f4f7';
    for (const [x, h] of [[30, 150], [122, 190], [214, 160], [690, 175], [780, 215], [880, 180], [985, 205], [1090, 165], [1180, 195]]) drawTurbine(g, x, 10, h, t);
    // Examination hall with a clock tower that is always five minutes fast
    const x = 330;
    box(g, wall, x, -96, 280, 116); poly(g, dark, [[x - 8, -96], [x + 24, -124], [x + 256, -124], [x + 288, -96]]); windows(g, glass, x + 14, -82, 5, 2, 20, 36, 11, 24); windows(g, glass, x + 176, -82, 5, 2, 20, 36, 11, 24);
    box(g, wall, x + 116, -176, 50, 196); poly(g, dark, [[x + 110, -176], [x + 141, -222], [x + 172, -176]]);
    g.fillStyle = '#fffdf4'; g.beginPath(); g.arc(x + 141, -150, 17, 0, 7); g.fill(); g.strokeStyle = '#4a3428'; g.lineWidth = 2.5; g.stroke();
    for (const [q, r] of [[t / 60, 13], [t / 720, 8]]) { g.beginPath(); g.moveTo(x + 141, -150); g.lineTo(x + 141 + Math.sin(q) * r, -150 - Math.cos(q) * r); g.stroke(); }
    label(g, 'EXAMS', x + 141, -116, 13, '#7a3b30', 'center', false);
  }

  function drawVacation(g, t) {
    for (const [x, h] of [[-40, 170], [130, 215], [420, 200], [640, 240], [900, 190], [1130, 225]]) {
      poly(g, '#a9bccb', [[x - 150, 20], [x, -h], [x + 150, 20]]); poly(g, '#ffffff', [[x - 32, -h + 45], [x, -h], [x + 32, -h + 45], [x + 12, -h + 36], [x, -h + 52], [x - 13, -h + 36]]);
    }
    drawCliff(g, 60, 330, 250, '#c3a88c', '#957a63'); drawCliff(g, 520, 260, 215, '#b7a08a', '#8b735f'); drawCliff(g, 860, 340, 255, '#c3a88c', '#957a63');
    drawClimber(g, 150, -70, -205, t, '#2f8f83', 0); drawClimber(g, 252, -70, -218, t, '#d64f7a', 2); 
    drawClimber(g, 640, -70, -200, t, '#3f7fd0', 1); drawClimber(g, 965, -70, -225, t, '#7a4fd0', 3); drawClimber(g, 1065, -70, -235, t, '#e07b2a', 0.6);
    drawTurbine(g, 455, 10, 170, t); drawTurbine(g, 818, 10, 185, t);
    for (const x of [20, 420, 490, 800, 845, 1215]) for (let i = 0; i < 3; i++) poly(g, '#4f7a55', [[x - 20 + i * 4, -36 - i * 20], [x, -72 - i * 20], [x + 20 - i * 4, -36 - i * 20]]);
  }

  function drawAachen(g, t) {
    for (const [x, h] of [[330, 170], [388, 145], [745, 185], [806, 150]]) drawTurbine(g, x, 10, h, t);
    const wall = '#93a3aa', dark = '#6d7f8a', roof = '#5f8f86', glass = '#d3e9ee';
    // Town hall with its two towers
    box(g, wall, 90, -120, 130, 140); poly(g, dark, [[84, -120], [100, -152], [210, -152], [226, -120]]);
    windows(g, glass, 100, -106, 8, 3, 15, 26, 7, 16);
    box(g, wall, 66, -150, 28, 170); poly(g, dark, [[62, -150], [80, -200], [98, -150]]); dome(g, dark, 80, -166, 13, 12);
    box(g, wall, 216, -140, 26, 160); poly(g, dark, [[212, -140], [229, -192], [246, -140]]); dome(g, dark, 229, -156, 12, 11);
    // Cathedral: west tower, octagon with folded dome, Gothic choir
    const x = 430;
    box(g, wall, x, -150, 40, 170); poly(g, dark, [[x - 3, -150], [x + 20, -232], [x + 43, -150]]); box(g, dark, x + 19, -242, 2, 14);
    windows(g, dark, x + 9, -138, 2, 3, 14, 30, 8, 18);
    box(g, wall, x + 40, -104, 96, 124);
    for (let i = 0; i < 6; i++) poly(g, wall, [[x + 40 + i * 16, -104], [x + 48 + i * 16, -120], [x + 56 + i * 16, -104]]);
    g.fillStyle = roof; g.beginPath(); g.moveTo(x + 44, -112); g.bezierCurveTo(x + 40, -150, x + 74, -158, x + 88, -178); g.bezierCurveTo(x + 102, -158, x + 136, -150, x + 132, -112); g.fill();
    g.strokeStyle = 'rgba(40,70,70,.45)'; g.lineWidth = 1.5;
    for (const q of [-28, -10, 10, 28]) { g.beginPath(); g.moveTo(x + 88 + q, -112); g.quadraticCurveTo(x + 88 + q, -148, x + 88, -176); g.stroke(); }
    box(g, dark, x + 85, -196, 6, 20); windows(g, dark, x + 50, -92, 5, 2, 17, 34, 8, 20);
    box(g, wall, x + 136, -130, 88, 150); poly(g, dark, [[x + 134, -130], [x + 142, -170], [x + 208, -170], [x + 226, -130]]);
    windows(g, glass, x + 143, -120, 6, 1, 14, 0, 7, 84); for (let i = 0; i < 7; i++) poly(g, wall, [[x + 135 + i * 14, -130], [x + 138 + i * 14, -146], [x + 141 + i * 14, -130]]);
    // SuperC with its cantilevered roof
    box(g, dark, 850, -118, 84, 138); poly(g, dark, [[850, -148], [1010, -148], [1010, -122], [934, -112], [850, -112]]);
    windows(g, glass, 858, -140, 9, 1, 16, 0, 12, 14); windows(g, glass, 858, -102, 4, 4, 19, 25, 14, 17);
    windows(g, wall, 1080, -70, 5, 1, 52, 0, 44, 90); for (let i = 0; i < 5; i++) poly(g, dark, [[1076 + i * 52, -70], [1102 + i * 52, -98], [1128 + i * 52, -70]]);
  }

  function drawZurich(g, t) {
    const wall = '#a596b4', dark = '#6d5c88', glass = '#f3dfa2', green = '#6fa08f';
    // The Alps
    const peaks = [[-60, 150], [90, 205], [250, 175], [400, 235], [560, 190], [730, 245], [900, 200], [1070, 230], [1240, 180], [1400, 210]];
    for (const [x, h] of peaks) {
      poly(g, '#7a6a98', [[x - 130, 20], [x, -h], [x + 130, 20]]);
      poly(g, '#e9e2f2', [[x - 27, -h + 46], [x, -h], [x + 27, -h + 46], [x + 11, -h + 38], [x, -h + 52], [x - 12, -h + 38]]);
    }
    drawTurbine(g, 456, 10, 175, t, '#d9d0e6'); drawTurbine(g, 1330, 10, 180, t, '#d9d0e6');
    // Grossmuenster and Fraumuenster
    box(g, wall, 100, -96, 120, 116); poly(g, dark, [[96, -96], [120, -122], [200, -122], [224, -96]]);
    for (const x of [84, 134]) { box(g, wall, x, -168, 36, 188); windows(g, dark, x + 7, -156, 2, 4, 13, 30, 8, 18); dome(g, dark, x + 18, -168, 17, 24); box(g, dark, x + 16, -204, 4, 16); }
    box(g, wall, 300, -140, 26, 160); poly(g, green, [[296, -140], [313, -226], [330, -140]]); box(g, '#f4ecd8', 306, -130, 14, 14); box(g, wall, 326, -80, 70, 100); poly(g, dark, [[326, -80], [336, -104], [388, -104], [398, -80]]);
    // ETH main building
    const x = 560;
    box(g, wall, x, -112, 340, 132); box(g, dark, x - 4, -118, 348, 7); windows(g, glass, x + 12, -100, 17, 3, 19, 30, 9, 18);
    box(g, wall, x + 112, -142, 116, 162); box(g, dark, x + 108, -148, 124, 7); windows(g, dark, x + 120, -128, 7, 1, 15, 0, 7, 52);
    box(g, wall, x + 134, -168, 72, 22); windows(g, dark, x + 140, -164, 6, 1, 11, 0, 6, 14);
    dome(g, green, x + 170, -168, 38, 38); g.strokeStyle = 'rgba(50,40,80,.35)'; g.lineWidth = 1.5;
    for (const q of [-22, -8, 8, 22]) { g.beginPath(); g.moveTo(x + 170 + q, -168); g.quadraticCurveTo(x + 170 + q, -194, x + 170, -206); g.stroke(); }
    box(g, wall, x + 162, -220, 16, 16); dome(g, green, x + 170, -220, 9, 9); box(g, dark, x + 169, -240, 2, 12);
    // Polybahn
    g.strokeStyle = dark; g.lineWidth = 4; g.beginPath(); g.moveTo(430, 10); g.lineTo(560, -60); g.stroke();
    g.save(); g.translate(494, -38); g.rotate(-0.49); box(g, '#d3473c', -18, -16, 36, 16); windows(g, '#fff1c9', -14, -12, 4, 1, 8, 0, 5, 6); g.restore();
    for (let i = 0; i < 6; i++) { box(g, wall, 980 + i * 54, -62 - (i % 3) * 14, 44, 90); poly(g, dark, [[976 + i * 54, -62 - (i % 3) * 14], [1002 + i * 54, -92 - (i % 3) * 14], [1028 + i * 54, -62 - (i % 3) * 14]]); }
  }

  function drawCambridge(g, t) {
    const wall = '#d8b795', light = '#ecd3b2', dark = '#8d5a49', glass = '#ffe7a8', slate = '#a87663';
    drawTurbine(g, 290, 10, 165, t, '#fff3e2'); drawTurbine(g, 920, 10, 190, t, '#fff3e2');
    drawCliff(g, 1190, 260, 235, '#c98a6c', '#9c5f4a'); drawClimber(g, 1290, -70, -215, t, '#2f8f83', 1.4);
    // Boston skyline
    [[20, 90], [62, 128], [104, 104]].forEach(([x, h]) => { box(g, slate, x, -h, 36, h + 20); windows(g, glass, x + 6, -h + 10, 3, 5, 10, 16, 5, 8); });
    box(g, slate, 152, -210, 44, 230); windows(g, dark, 158, -200, 4, 10, 9, 18, 5, 11); box(g, dark, 172, -236, 3, 26);
    poly(g, '#b98d86', [[212, -196], [250, -204], [250, 20], [212, 20]]); windows(g, '#d5b3a6', 218, -186, 3, 10, 11, 18, 7, 13);
    // Green Building with its radome
    box(g, wall, 340, -200, 58, 220); windows(g, dark, 347, -190, 5, 11, 10, 15, 6, 9); box(g, dark, 368, -214, 3, 14); g.fillStyle = '#fbf1e2'; g.beginPath(); g.arc(382, -210, 11, 0, 7); g.fill();
    // Great Dome
    const x = 480;
    box(g, wall, x, -92, 400, 112); box(g, light, x - 4, -98, 408, 7); windows(g, dark, x + 10, -80, 22, 2, 18, 36, 8, 24);
    box(g, wall, x + 120, -118, 160, 138); box(g, light, x + 114, -124, 172, 8);
    for (let i = 0; i < 9; i++) { box(g, dark, x + 128 + i * 17, -98, 9, 90); box(g, light, x + 124 + i * 17, -100, 7, 94); }
    box(g, wall, x + 134, -138, 132, 15); box(g, light, x + 128, -142, 144, 5); box(g, wall, x + 146, -150, 108, 9);
    dome(g, light, x + 200, -150, 54, 40); dome(g, 'rgba(141,90,73,.25)', x + 208, -150, 44, 33); box(g, light, x + 186, -194, 28, 6);
    // Stata Center, built at angles that only the budget understands
    poly(g, '#c9c3bd', [[960, 20], [948, -120], [1000, -136], [1010, 20]]); poly(g, '#c4703f', [[1004, 20], [1012, -164], [1062, -150], [1050, 20]]);
    poly(g, '#e2b13f', [[1048, 20], [1040, -104], [1090, -118], [1100, 20]]); poly(g, '#b4aeb0', [[1092, 20], [1108, -146], [1150, -128], [1136, 20]]);
    for (const [a, b, r] of [[962, -104, -0.1], [966, -66, -0.1], [1022, -132, 0.12], [1022, -90, 0.1], [1056, -84, -0.1], [1110, -108, 0.14]]) { g.save(); g.translate(a, b); g.rotate(r); box(g, glass, 0, 0, 13, 13); box(g, glass, 18, 0, 11, 13); g.restore(); }
  }
  const LANDSCAPES = [drawAachen, drawExamSeason, drawZurich, drawVacation, drawCambridge];

  function drawBackground(g, s, cam) {
    const at = (cam + W / 2) / T;
    const i = zoneAt(at);
    const next = ZONES[Math.min(i + 1, ZONES.length - 1)], cur = ZONES[i];
    const k = next === cur ? 0 : Math.max(0, Math.min(1, (at - next.from + 12) / 12));
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, mix(cur.sky[0], next.sky[0], k));
    sky.addColorStop(1, mix(cur.sky[1], next.sky[1], k));
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // Distant hills, shaped like noisy data
    g.fillStyle = mix(cur.hill, next.hill, k);
    g.globalAlpha = 0.45;
    g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) {
      const u = x + cam * 0.25;
      g.lineTo(x, 270 - Math.sin(u / 130) * 55 - Math.sin(u / 47) * 22 - cur.lift - (next.lift - cur.lift) * k);
    }
    g.lineTo(W, H); g.fill();
    // City landscapes, fading into each other between worlds
    const city = (n, alpha) => {
      if (alpha <= 0) return;
      g.save(); g.globalAlpha = alpha * 0.72;
      g.translate((ZONES[n].from * T - cam - (n ? W / 2 : 0)) * 0.25, 352);
      LANDSCAPES[n](g, s.t); g.restore();
    };
    city(i, 1 - k); if (next !== cur) city(i + 1, k);
    g.fillStyle = mix(cur.hill, next.hill, k);
    g.globalAlpha = 0.85;
    g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) { const u = x + cam * 0.5; g.lineTo(x, 325 - Math.sin(u / 90 + 2) * 30 - Math.sin(u / 31) * 9); }
    g.lineTo(W, H); g.fill();
    g.globalAlpha = 1;
    // Clouds
    for (let n = 0; n < 6; n++) {
      const x = ((n * 233 - cam * 0.15 + s.t * 0.08) % (W + 200) + W + 200) % (W + 200) - 100, y = 48 + (n * 53) % 90;
      g.fillStyle = 'rgba(255,255,255,.75)';
      g.beginPath();
      g.arc(x, y, 18, Math.PI / 2, Math.PI * 1.5); g.arc(x + 22, y - 9, 22, Math.PI, 0); g.arc(x + 46, y, 18, -Math.PI / 2, Math.PI / 2);
      g.closePath(); g.fill();
      if (n % 2 === 0) label(g, 'CO\u2082', x + 23, y + 3, 14, '#7d8a96', 'center', false);
    }
  }

  function drawTile(g, s, v, c, r, zone) {
    const x = c * T, y = r * T;
    if (v === GROUND) {
      box(g, zone.ground, x, y, T, T);
      if (r === FLOOR) { box(g, zone.top, x, y, T, 7); box(g, 'rgba(0,0,0,.15)', x, y + 7, T, 2); }
      box(g, 'rgba(0,0,0,.1)', x + ((c * 13) % 20), y + 14, 7, 4);
      box(g, 'rgba(255,255,255,.08)', x + ((c * 7 + 9) % 22), y + 24, 5, 3);
    } else if (v === BENCH) {
      box(g, '#8a5a3b', x, y, T, 9); box(g, '#b98055', x, y, T, 4); box(g, 'rgba(0,0,0,.18)', x, y + 9, T, 3);
    } else if (v === BOOKS && zone.gap === 'NO BELAY') { // boulders instead of books
      box(g, '#6f655d', x, y, T, T); poly(g, '#a3978b', [[x + 2, y + 6], [x + 9, y + 1], [x + 26, y + 2], [x + 30, y + 12], [x + 27, y + 29], [x + 4, y + 30]]);
      box(g, '#c9beb0', x + 8, y + 4, 13, 4); box(g, ['#e8452c', '#3f7fd0', '#f2c230'][(c + r) % 3], x + 12, y + 16, 7, 5);
    } else if (v === BOOKS) {
      const col = ['#b5483a', '#3a6ea5', '#4f8a4a', '#c49a2f'];
      for (let i = 0; i < 4; i++) {
        box(g, col[(c + r + i) % 4], x + ((i + c) % 2) * 2, y + i * 8, T - 2, 8);
        box(g, '#f3ead6', x + 5 + ((i + c) % 2) * 2, y + i * 8 + 3, T - 14, 2);
      }
    } else if (v === BLOCK || v === USED) {
      const on = v === BLOCK, lift = on ? Math.sin(s.t / 14 + c) * 1.5 : 0;
      box(g, '#2b2140', x, y + lift, T, T);
      box(g, on ? '#7a4fd0' : '#8d8896', x + 2, y + 2 + lift, T - 4, T - 4);
      label(g, on ? 'p<.05' : 'n.s.', x + T / 2, y + T / 2 + 1 + lift, 10, on ? '#fff' : '#ddd', 'center', false);
    } else if (v === WALL) {
      box(g, '#2d2f36', x, y, T, T); box(g, '#d9a521', x + 3, y + 3, T - 6, T - 6);
      label(g, r % 2 ? '$39' : 'PAY', x + T / 2, y + T / 2, 11, '#2d2f36', 'center', false);
    }
  }

  function drawPaper(g, x, y) {
    box(g, '#3b3550', x - 1, y - 1, 24, 30); box(g, '#fffdf4', x + 1, y + 1, 20, 26);
    box(g, '#c0392b', x + 4, y + 4, 14, 3);
    for (let i = 0; i < 4; i++) box(g, '#8a8f9c', x + 4, y + 10 + i * 4, i === 3 ? 8 : 14, 2);
  }

  function drawMug(g, x, y, t) {
    g.strokeStyle = '#3b2a1c'; g.lineWidth = 5; g.beginPath(); g.arc(x + 18, y + 12, 5, -1.5, 1.6); g.stroke();
    g.strokeStyle = '#f4f1ea'; g.lineWidth = 2; g.beginPath(); g.arc(x + 18, y + 12, 5, -1.5, 1.6); g.stroke();
    box(g, '#3b2a1c', x, y + 2, 20, 20); box(g, '#f4f1ea', x + 2, y + 4, 16, 16); box(g, '#6b3f22', x + 3, y + 4, 14, 4);
    label(g, '\u2665', x + 10, y + 14, 9, '#d63a3a', 'center', false);
    g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2;
    for (const q of [6, 13]) { const w = Math.sin(t / 10 + q) * 2; g.beginPath(); g.moveTo(x + q, y); g.quadraticCurveTo(x + q + 3 + w, y - 5, x + q, y - 10); g.stroke(); }
  }

  function drawPizzaBox(g, x, y, t) {
    g.globalAlpha = 0.35 + Math.sin(t / 9) * 0.15; g.fillStyle = '#fff3a8'; g.beginPath(); g.arc(x + 15, y + 8, 25, 0, 7); g.fill(); g.globalAlpha = 1;
    box(g, '#6b4a2a', x - 1, y - 1, 32, 20); box(g, '#e2bd86', x + 1, y + 1, 28, 16); box(g, '#c0392b', x + 1, y + 1, 28, 3); box(g, '#c0392b', x + 1, y + 14, 28, 3);
    label(g, 'FREE', x + 15, y + 9.5, 9, '#7a2a1c', 'center', false);
  }

  function drawSnack(g, q) {
    g.save(); g.translate(q.x + 8, q.y + 8); g.rotate(q.t * 0.22 * Math.sign(q.vx || 1));
    const disc = (c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    if (q.kind === 'pizza') { poly(g, '#c98a3c', [[-10, -8], [10, -8], [0, 12]]); poly(g, '#ffd45e', [[-7, -5], [7, -5], [0, 9]]); disc('#c0392b', -2, -2, 2.4); disc('#c0392b', 3, 0, 2); }
    else if (q.kind === 'donut') { disc('#b9773d', 0, 0, 10); disc('#f58fb5', 0, 0, 8.5); disc('#5b3a22', 0, 0, 3); box(g, '#fff', -6, -4, 3, 1.5); box(g, '#6fd0ff', 3, -6, 3, 1.5); box(g, '#ffe14d', 4, 3, 3, 1.5); }
    else if (q.kind === 'banana') { g.strokeStyle = '#6b5310'; g.lineWidth = 8; g.beginPath(); g.arc(0, -6, 11, 0.4, 2.7); g.stroke(); g.strokeStyle = '#ffdf3d'; g.lineWidth = 5; g.beginPath(); g.arc(0, -6, 11, 0.5, 2.6); g.stroke(); }
    else if (q.kind === 'sandwich') { box(g, '#8a5a2b', -10, -8, 20, 16); box(g, '#f0d3a0', -9, -7, 18, 5); box(g, '#6cc24a', -9, -2, 18, 2); box(g, '#f58f7c', -9, 0, 18, 2); box(g, '#f0d3a0', -9, 2, 18, 5); }
    else if (q.kind === 'apple') { disc('#8f1f1f', 0, 1, 9); disc('#e0473c', 0, 1, 7.5); box(g, '#5b3a22', -1, -11, 2, 5); disc('#6cc24a', 4, -8, 2.5); }
    else { poly(g, '#a87a12', [[-11, 7], [11, 7], [11, -3], [-4, -9]]); poly(g, '#ffd23f', [[-8, 5], [9, 5], [9, -2], [-3, -6]]); disc('#d9a521', 2, 1, 2); disc('#d9a521', -3, 2, 1.5); }
    g.restore();
  }

  function drawSwing(g, s, w) {
    const b = bob(s, w), hx = w.c * T + T / 2;
    g.strokeStyle = 'rgba(40,30,50,.13)'; g.lineWidth = 2; g.setLineDash([3, 9]);
    g.beginPath(); g.arc(hx, HOOK_Y, w.len, Math.PI / 2 - w.amp, Math.PI / 2 + w.amp); g.stroke(); g.setLineDash([]);
    if (w.world === 'vacation') { poly(g, '#7d7066', [[hx - 62, 30], [hx + 58, 30], [hx + 30, 40], [hx + 10, 52], [hx - 12, 50], [hx - 38, 40]]); poly(g, '#a3978b', [[hx - 62, 30], [hx + 58, 30], [hx + 24, 36], [hx - 30, 37]]); }
    else { box(g, '#5f3e28', hx - 40, 30, 80, 7); box(g, '#3b2a1c', hx - 6, 30, 12, 11); }
    g.strokeStyle = w.world === 'vacation' ? '#e8452c' : '#4a4452'; g.lineWidth = 3; g.beginPath(); g.moveTo(hx, HOOK_Y + 2); g.lineTo(b.x, b.y); g.stroke();
    g.save(); g.translate(b.x, b.y); g.rotate(-b.a);
    if (w.look === 'exam') {
      for (let i = 2; i >= 0; i--) { box(g, '#3b3550', -17 + i * 3, -19 + i * 2, 32, 37); box(g, i ? '#e9e4d2' : '#fffdf4', -15 + i * 3, -17 + i * 2, 28, 33); }
      box(g, '#8a8f9c', -11, -12, 20, 2); box(g, '#8a8f9c', -11, -7, 14, 2); label(g, '200x', 0, 6, 12, '#d6263a', 'center', false);
    } else if (w.look === 'clock') {
      const disc = (c, r) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
      box(g, '#8a2a22', -14, -21, 9, 8); box(g, '#8a2a22', 5, -21, 9, 8); disc('#8a2a22', 19); disc('#fffdf4', 15);
      g.strokeStyle = '#2b2140'; g.lineWidth = 2.5; for (const [q, r] of [[s.t / 9, 12], [s.t / 90, 8]]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.sin(q) * r, -Math.cos(q) * r); g.stroke(); }
    } else if (w.look === 'rock') {
      poly(g, '#4d443d', [[-19, -5], [-9, -19], [9, -18], [20, -3], [14, 16], [-8, 19], [-19, 9]]); poly(g, '#9a8c7f', [[-16, -4], [-8, -16], [8, -15], [16, -3], [11, 13], [-7, 15], [-16, 7]]);
      poly(g, '#c9beb0', [[-11, -5], [-6, -13], [5, -12], [2, -5]]);
    } else {
      box(g, '#2b2f3a', -18, -19, 36, 26); box(g, '#dff1ff', -15, -16, 30, 20); box(g, '#3f7fd0', -15, -16, 30, 4); // the laptop, just in case
      label(g, 'WORK', 0, -4, 10, '#9c1f2b', 'center', false); poly(g, '#9aa3b2', [[-18, 7], [18, 7], [22, 16], [-22, 16]]); box(g, '#5d6675', -13, 9, 26, 3);
    }
    g.restore();
  }

  function drawFoe(g, s, e) {

    if (e.dead) g.globalAlpha = Math.max(0, 1 - e.dead / 30);
    const { x, y } = e;
    if (e.type === 'bug') {
      const sq = e.dead ? 12 : 0, leg = Math.sin(e.t / 4) * 3;
      box(g, '#2c1b1b', x + 3, y + 15, 3, 6 + leg / 3); box(g, '#2c1b1b', x + 13, y + 15, 3, 6 - leg / 3); box(g, '#2c1b1b', x + 23, y + 15, 3, 6 + leg / 3);
      g.fillStyle = '#c8402f'; g.beginPath(); g.ellipse(x + 14, y + 11 + sq / 2, 14, Math.max(3, 11 - sq / 1.4), 0, 0, 7); g.fill();
      box(g, '#2c1b1b', x + 13, y + 1 + sq, 2, 18 - sq);
      box(g, '#2c1b1b', x + 6, y + 6 + sq / 2, 4, 4); box(g, '#2c1b1b', x + 19, y + 10 + sq / 2, 4, 4);
      const f = e.vx > 0 ? 20 : 2;
      box(g, '#fff', x + f, y + 5 + sq / 2, 6, 6); box(g, '#000', x + f + (e.vx > 0 ? 3 : 0), y + 7 + sq / 2, 3, 3);
    } else if (e.type === 'flask') {
      const b = Math.sin(e.t / 8) * 2;
      box(g, '#dff3f6', x + 8, y, 8, 12); box(g, '#9bb8bf', x + 6, y, 12, 3);
      g.fillStyle = '#dff3f6'; g.beginPath(); g.moveTo(x + 8, y + 10); g.lineTo(x + 16, y + 10); g.lineTo(x + 25, y + 30); g.lineTo(x - 1, y + 30); g.fill();
      g.fillStyle = '#6cc24a'; g.beginPath(); g.moveTo(x + 5, y + 17 + b / 2); g.lineTo(x + 19, y + 17 - b / 2); g.lineTo(x + 24, y + 29); g.lineTo(x, y + 29); g.fill();
      box(g, '#1d3b14', x + 6, y + 19, 4, 4); box(g, '#1d3b14', x + 14, y + 19, 4, 4); box(g, '#1d3b14', x + 8, y + 26, 8, 2);
      g.fillStyle = 'rgba(110,160,90,.7)';
      for (let i = 0; i < 3; i++) { const q = (e.t + i * 14) % 42; g.beginPath(); g.arc(x + 12 + Math.sin(q / 6 + i) * 5, y - q / 1.8, 2 + q / 12, 0, 7); g.fill(); }
    } else if (e.type === 'mail') {
      const f = Math.sin(e.t / 3) * 6;
      g.fillStyle = 'rgba(120,30,40,.85)';
      g.beginPath(); g.moveTo(x + 2, y + 8); g.lineTo(x - 10, y - 4 + f); g.lineTo(x + 8, y + 3); g.fill();
      g.beginPath(); g.moveTo(x + 28, y + 8); g.lineTo(x + 40, y - 4 + f); g.lineTo(x + 22, y + 3); g.fill();
      box(g, '#5a1420', x, y, 30, 20); box(g, '#f08a7c', x + 2, y + 2, 26, 16);
      g.strokeStyle = '#a8323a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 2, y + 2); g.lineTo(x + 15, y + 12); g.lineTo(x + 28, y + 2); g.stroke();
      box(g, '#d63a3a', x + 23, y - 5, 11, 11); label(g, '!', x + 28.5, y + 1, 10, '#fff', 'center', false);
      // Angry face and subject line
      poly(g, '#2a0a10', [[x + 5, y + 6], [x + 13, y + 10], [x + 12, y + 13], [x + 6, y + 12]]); poly(g, '#2a0a10', [[x + 25, y + 6], [x + 17, y + 10], [x + 18, y + 13], [x + 24, y + 12]]);
      if (!e.dead) {
        const text = MAILS[e.kind][0];
        g.font = `bold 11px ${FONT}`;
        const w = g.measureText(text).width + 12;
        box(g, '#5a1420', x + 15 - w / 2, y - 29, w, 18); box(g, '#ffe4de', x + 17 - w / 2, y - 27, w - 4, 14);
        label(g, text, x + 15, y - 19, 11, '#9c1f2b', 'center', false);
      }

    } else {
      if (e.inv > 0 && e.inv % 8 < 4) g.globalAlpha = 0.45;
      const d = e.vx > 0 ? 1 : -1;
      box(g, '#3a2d4d', x + 2, y + 18, 40, 34); box(g, '#524069', x + 6, y + 22, 32, 30);
      box(g, '#22192e', x + 6, y + 52, 12, 6); box(g, '#22192e', x + 26, y + 52, 12, 6);
      box(g, '#d8c3b0', x + 9, y, 26, 22); box(g, '#77717f', x + 7, y - 3, 30, 6);
      box(g, '#111', x + 10, y + 7, 11, 8); box(g, '#111', x + 23, y + 7, 11, 8);
      box(g, '#ff5a4a', x + 13 + d * 2, y + 9, 5, 4); box(g, '#ff5a4a', x + 26 + d * 2, y + 9, 5, 4);
      box(g, '#5d3b32', x + 15, y + 18, 14, 2);
      label(g, '#2', x + 22, y + 37, 15, '#fff', 'center', false);
      box(g, '#d63a3a', d > 0 ? x + 42 : x - 8, y + 26, 8, 20);
      label(g, 'Reviewer 2', x + 22, y - 26, 13, '#ffd0f0', 'center');
      for (let i = 0; i < 3; i++) box(g, i < e.hp ? '#ff5a4a' : '#555', x + 5 + i * 12, y - 15, 10, 5);
    }
    g.globalAlpha = 1;
  }

  function drawHair(g, style, c) {
    const curl = (x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    if (style === 0) { box(g, c, -10, -3, 18, 7); box(g, c, -11, 1, 5, 9); box(g, c, -5, -7, 4, 5); box(g, c, 2, -6, 4, 4); box(g, c, 7, -2, 3, 3); }
    else if (style === 1) { box(g, c, -8, -1, 16, 5); box(g, c, -9, 1, 4, 7); }
    else if (style === 2) { box(g, c, -9, -2, 17, 6); box(g, c, -11, 0, 6, 21); }
    else if (style === 3) { curl(-8, -4, 5); box(g, c, -8, -1, 16, 5); box(g, c, -9, 1, 4, 6); }
    else if (style === 4) { curl(-7, 1, 5); curl(-2, -2, 5); curl(4, -1, 5); curl(-9, 7, 4.5); }
    else if (style === 5) { box(g, c, -9, -2, 18, 6); box(g, c, -11, 0, 6, 18); box(g, c, -8, 14, 14, 5); }
    else box(g, 'rgba(255,255,255,.45)', -2, 4, 5, 2);
  }

  function drawPlayer(g, s, look) {
    const p = s.p, a = cleanAvatar(look), skin = AVATAR.skin[a.skin], tint = AVATAR.tint[a.tint], coat = AVATAR.coat[a.coat];

    if (p.inv > 0 && p.inv % 10 < 4) return;
    g.save();
    g.translate(Math.round(p.x + p.w / 2), Math.round(p.y));
    const size = p.h / 38;
    g.scale(p.dir * size, size);
    const walk = p.ground && Math.abs(p.vx) > 0.3 ? Math.sin(p.step / 9) * 5 : 0, air = !p.ground;
    if (p.coffee > 120 || p.coffee % 16 > 7) { // the glow blinks before the crash
      g.globalAlpha = 0.35 + Math.sin(s.t / 5) * 0.15; g.fillStyle = '#ffc04d';
      g.beginPath(); g.ellipse(0, 19, 23, 28, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    }
    box(g, '#33415c', -7 + walk, 30, 6, air ? 5 : 8); box(g, '#33415c', 1 - walk, 30, 6, air ? 7 : 8);   // legs
    box(g, mix(coat, '#33415c', 0.28), -11, 16, 22, 18); box(g, coat, -10, 16, 20, 17);                              // lab coat
    box(g, '#3f7fbf', -2, 16, 6, 9); box(g, '#c9d3dc', 0, 25, 1, 8);
    box(g, '#d63a3a', 5, 20, 2, 4); box(g, '#3f7fbf', 8, 20, 1, 4);                                       // pens
    box(g, mix(coat, '#33415c', 0.12), air ? 7 : -3 - walk, air ? 10 : 19, 5, 10); box(g, skin, air ? 8 : -3 - walk, air ? 7 : 28, 4, 4);
    box(g, skin, -7, 3, 15, 13);                                                                         // head
    if (a.extra === 1) { box(g, tint, -4, 11, 12, 6); }
    drawHair(g, a.hair, tint);
    if (a.eyes === 0) { box(g, '#1e2a38', -1, 6, 11, 6); box(g, '#a8e6ff', 1, 7, 4, 4); box(g, '#a8e6ff', 6, 7, 3, 4); }
    else {
      box(g, '#1d1620', 2, 7, 2, 3); box(g, '#1d1620', 6, 7, 2, 3);
      if (a.eyes === 1) { for (const q of [0, 6]) { box(g, '#1d1620', q, 5, 5, 6); box(g, '#f3fbff', q + 1, 6, 3, 4); box(g, '#1d1620', q + 2, 7, 1, 2); } box(g, '#1d1620', -6, 7, 12, 1); }
    }
    box(g, a.extra === 1 ? '#f2d9d0' : mix(skin, '#401010', 0.45), 3, 13, 4, 1);                          // mouth
    if (a.extra === 2) { poly(g, '#d63a3a', [[-3, 15], [2, 18], [-3, 21]]); poly(g, '#d63a3a', [[7, 15], [2, 18], [7, 21]]); box(g, '#8f1f1f', 1, 17, 2, 2); }
    if (a.extra === 3) { box(g, '#1d1b26', -9, -4, 17, 5); poly(g, '#2c2938', [[-14, -5], [-1, -10], [13, -5], [-1, -1]]); box(g, '#e9b93a', -12, -5, 1, 9); box(g, '#e9b93a', -13, 3, 3, 4); }
    g.restore();
  }

  const camera = s => Math.max(0, Math.min(COLS * T - W, s.p.x + s.p.w / 2 - W * 0.42));

  // Touch controls, explained during the first seconds of a game
  function drawTouchHint(g, s, cam) {
    const x = s.p.x + s.p.w / 2 - cam, fade = Math.min(1, (420 - s.t) / 60);
    const panel = (a, b, text, arrow) => {
      const w = Math.max(b - a, 0), mid = a + w / 2;
      g.globalAlpha = 0.16 * fade; box(g, '#ffffff', a, 150, w, H - 150); g.globalAlpha = fade;
      label(g, arrow, mid, 218, 40, '#fff', 'center'); if (w > 110) label(g, text, mid, 256, 14, '#fff', 'center');
    };
    panel(4, x - 26, 'Hold to walk', '\u2190'); panel(x + 26, W - 4, 'Hold to walk', '\u2192');
    label(g, 'Jump: second finger, or swipe up', W / 2 + 60, 172, 17, '#fff3a8', 'center');
    g.globalAlpha = 1;
  }

  function drawWorld(g, s, cam, look, touch) {
    const c0 = Math.floor(cam / T), c1 = c0 + W / T + 1;
    g.save();
    g.translate(-Math.round(cam), 0);
    // Pits
    for (const p of PITS) if (p + 3 >= c0 && p <= c1) {
      box(g, 'rgba(20,10,30,.55)', p * T, FLOOR * T, 3 * T, 2 * T);
      label(g, ZONES[zoneAt(p)].gap, (p + 1.5) * T, 12.3 * T, 11, '#ff9d8f', 'center', false);
    }
    for (const [c, sign] of SIGNS) if (c >= c0 - 5 && c <= c1 + 5) {
      const text = touch && c === 3 ? 'Thumbs ready?' : sign;
      g.font = `bold 11px ${FONT}`;
      const w = g.measureText(text).width + 14, x = c * T + 16;
      box(g, '#7a5236', x - 2, 9.4 * T, 5, 1.6 * T); box(g, '#5f3e28', x - w / 2 - 2, 8.7 * T - 2, w + 4, 24); box(g, '#e9cfa3', x - w / 2, 8.7 * T, w, 20);
      label(g, text, x, 8.7 * T + 11, 11, '#3b2a1c', 'center', false);
    }
    for (const c of CHECKPOINTS) if (c >= c0 - 2 && c <= c1 + 2) {
      const on = s.spawn >= c;
      box(g, '#e6e6e6', c * T, 7 * T, 4, 4 * T); box(g, on ? '#4caf50' : '#9aa0a8', c * T + 4, 7 * T, 54, 22);
      label(g, on ? 'PASSED' : 'REVIEW', c * T + 31, 7 * T + 12, 11, '#fff', 'center', false);
    }
    for (let r = 0; r < ROWS; r++) for (let c = Math.max(0, c0); c <= Math.min(COLS - 1, c1); c++) {
      const v = s.grid[r * COLS + c];
      if (v) drawTile(g, s, v, c, r, ZONES[zoneAt(c)]);
    }
    // The grant
    if (GRANT_COL <= c1 + 2) {
      const x = GRANT_COL * T, y = 7.6 * T + Math.sin(s.t / 22) * 4;
      g.globalAlpha = 0.35; g.fillStyle = '#fff3a8'; g.beginPath(); g.arc(x + 32, y + 40, 58 + Math.sin(s.t / 14) * 5, 0, 7); g.fill(); g.globalAlpha = 1;
      box(g, '#7a5236', x + 4, 10.4 * T, 56, 0.6 * T);
      box(g, '#8a6a1c', x - 2, y - 2, 68, 82); box(g, '#fffbe8', x + 2, y + 2, 60, 74);
      label(g, 'GRANT', x + 32, y + 18, 15, '#8a6a1c', 'center', false);
      for (let i = 0; i < 3; i++) box(g, '#c9bd98', x + 10, y + 30 + i * 7, 44, 3);
      g.fillStyle = '#d63a3a'; g.beginPath(); g.arc(x + 46, y + 62, 9, 0, 7); g.fill();
      label(g, '$', x + 18, y + 62, 17, '#4f8a4a', 'center', false);
    }
    for (const w of SWINGS) if (Math.abs(w.c * T - cam - W / 2) < W / 2 + 320) drawSwing(g, s, w);
    for (const m of s.papers) if (!m.got) drawPaper(g, m.x, m.y + Math.sin(s.t / 18 + m.x) * 3);
    for (const o of s.items) (o.type === 'mug' ? drawMug : drawPizzaBox)(g, o.x, o.y, s.t);
    for (const e of s.foes) if (e.x > cam - 80 && e.x < cam + W + 80) drawFoe(g, s, e);
    for (const q of s.shots) { box(g, '#8f1f1f', q.x - 1, q.y - 1, 22, 18); box(g, '#ffe1dc', q.x + 1, q.y + 1, 18, 14); label(g, 'NO', q.x + 10, q.y + 9, 10, '#c0392b', 'center', false); }
    drawPlayer(g, s, look);
    for (const q of s.snacks) drawSnack(g, q);
    for (const o of s.pops) {
      g.globalAlpha = Math.min(1, (85 - o.t) / 25);
      g.font = `bold 14px ${FONT}`;
      const half = g.measureText(o.text).width / 2 + 6;
      const x = Math.max(cam + half, Math.min(cam + W - half, o.x + 16));
      label(g, o.text, x, o.y - o.t * 0.55, 14, o.color, 'center');
    }
    g.globalAlpha = 1;
    g.restore();
  }

  function drawHud(g, s, touch) {
    box(g, 'rgba(25,20,35,.55)', 0, 0, W, 30);
    drawPaperIcon(g, 10, 6);
    const chance = years(s) < TENURE_YEARS, goal = s.got >= NEED && chance ? TENURE_PAPERS : NEED;
    label(g, `Manuscripts ${s.got}/${goal}`, 30, 16, 13, s.got >= TENURE_PAPERS && chance ? '#ffd84a' : s.got >= NEED ? '#a8f59a' : '#fff', 'left', false);
    label(g, 'Motivation', 222, 16, 13, '#fff', 'left', false);
    for (let i = 0; i < LIVES; i++) box(g, i < s.lives ? '#ff6b5e' : 'rgba(255,255,255,.25)', 308 + i * 16, 10, 12, 12);
    label(g, `Citations ${s.cites}`, 420, 16, 13, '#fff', 'left', false);
    label(g, chance ? `Tenure clock ${(Math.floor(years(s) * 10) / 10).toFixed(1)}/${TENURE_YEARS} years` : `${years(s).toFixed(1)} years. No hurry now.`, W - 10, 16, 13, chance ? '#ffd84a' : '#fff', 'right', false);
    if (s.p.coffee > 0) { box(g, 'rgba(25,20,35,.55)', W / 2 - 82, 36, 164, 10); box(g, '#ffc04d', W / 2 - 80, 38, 160 * s.p.coffee / 600, 6); }
    if (s.p.food > 0) {
      box(g, 'rgba(25,20,35,.55)', 10, 36, 176, 24);
      drawSnack(g, { x: 16, y: 40, t: 0, vx: 1, kind: 'pizza' });
      label(g, `Free food x${s.p.food}${touch ? '' : '  [F]'}`, 40, 49, 13, '#ffd9a0', 'left', false);
    }
    if (s.banner > 170) {
      g.globalAlpha = Math.min(1, (s.banner - 170) / 40);
      label(g, 'EXAM SEASON SURVIVED!', W / 2, 92, 25, '#a8f59a', 'center'); label(g, 'Your students passed and gave you good evaluations.', W / 2, 120, 15, '#fff', 'center');
      g.globalAlpha = 1;
    } else if (s.banner > 0) {
      g.globalAlpha = Math.min(1, s.banner / 40);
      const z = ZONES[Math.max(0, s.zone)];
      label(g, z.name, W / 2, 92, 25, '#fff', 'center'); label(g, z.sub, W / 2, 120, 14, '#fff3a8', 'center');
      g.globalAlpha = 1;
    }
  }
  function drawPaperIcon(g, x, y) { box(g, '#fffdf4', x, y, 14, 18); box(g, '#c0392b', x + 3, y + 3, 8, 2); box(g, '#8a8f9c', x + 3, y + 8, 8, 2); box(g, '#8a8f9c', x + 3, y + 12, 5, 2); }

  function drawPanel(g, title, lines, foot, color) {
    box(g, 'rgba(20,14,32,.72)', 0, 0, W, H);
    label(g, title, W / 2, 92, 34, color || '#fff3a8', 'center');
    lines.forEach((l, i) => label(g, l, W / 2, 146 + i * 26, 15, '#fff', 'center', false));
    label(g, foot, W / 2, H - 44, 16, '#a8f59a', 'center');
  }

  function verdict(s) {
    if (s.got >= s.total) return 'Rank: Nobel committee has your number (they lost it)';
    if (s.got >= TENURE_PAPERS) return 'Rank: Eternal postdoc with an excellent record';
    if (s.got >= 20) return 'Rank: Highly cited, mostly by yourself';
    return 'Rank: Rather close to the minimum. Very efficient.';
  }
  function whyNoTenure(s) {
    const few = TENURE_PAPERS - s.got, late = years(s) - TENURE_YEARS;
    if (few > 0 && late >= 0) return 'Tenure: denied. Too few papers, too late. A classic.';
    if (few > 0) return `Tenure: denied. ${few} manuscript${few > 1 ? 's' : ''} short.`;
    return `Tenure: denied. Too late by ${(Math.ceil(late * 10) / 10 || 0.1).toFixed(1)} years.`;
  }

  // The tenure ending: golden rays, confetti, and a certificate instead of the dark panel
  function drawTenure(g, s, view, go) {
    const t = view && view.calm ? 0 : (view && view.clock) || 0, SERIF = 'Georgia, "Times New Roman", serif';
    const text = (str, x, y, size, color, style, wide) => { g.font = `${style || ''} ${size}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(str, x, y, wide || 440); };
    box(g, '#ffd45e', 0, 0, W, H);
    g.fillStyle = '#ffe79a';
    for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7 + t / 500; g.beginPath(); g.moveTo(632, 215); g.arc(632, 215, 900, a, a + Math.PI / 14); g.closePath(); g.fill(); }
    // Certificate
    box(g, 'rgba(120,70,10,.35)', 30, 32, 484, 340); box(g, '#a8781a', 22, 22, 484, 340); box(g, '#f0c64a', 27, 27, 474, 330); box(g, '#fffaea', 36, 36, 456, 312);
    g.strokeStyle = '#a8781a'; g.lineWidth = 1.5; g.strokeRect(44, 44, 440, 296);
    text('TENURED!', 264, 82, 50, '#9c1f2b', 'bold');
    text('This is to certify that the person on the podium, now', 264, 124, 15, '#5b4a3a', 'italic');
    text('Professor of Applied Jumping,', 264, 152, 27, '#2b2140', 'bold', 400);
    box(g, '#c9a34a', 124, 172, 280, 1.5);
    text('can no longer be dismissed for excessive jumping.', 264, 191, 16, '#5b4a3a', 'italic');
    text(`${s.got} manuscripts in ${showYears(s)} years, ${s.cites} citations`, 264, 222, 17, '#2b2140', 'bold');
    text(`Impact score: ${score(s)}${view && view.best ? '  (new personal best!)' : ''}`, 264, 246, 17, '#2b2140', 'bold');
    text('Includes: one parking permit (shared) and all committees.', 264, 279, 14, '#5b4a3a');
    text('Reviewer 2 has retired. The position is now yours.', 264, 300, 14, '#5b4a3a');
    g.fillStyle = '#c0283a'; g.beginPath(); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, r = i % 2 ? 25 : 30; g.lineTo(462 + Math.cos(a) * r, 326 + Math.sin(a) * r); } g.closePath(); g.fill();
    text('SEAL OF', 462, 321, 9, '#fff', 'bold'); text('APPROVAL', 462, 332, 8, '#fff', 'bold');
    // The new professor on a podium, with a doctoral hat whether chosen or not
    box(g, '#8a2a22', 552, 322, 160, 50); box(g, '#b5483a', 544, 312, 176, 14); label(g, 'PROFESSOR', 632, 349, 17, '#ffe79a', 'center', false);
    g.save(); g.translate(632, 312 - 38 * 4.6 - Math.abs(Math.sin(t / 14)) * 12); g.scale(4.6, 4.6);
    drawPlayer(g, { t: 0, p: { x: 0, y: 0, w: 0, h: 38, vx: 0, dir: -1, ground: true, inv: 0, coffee: 0, step: 0 } }, { ...cleanAvatar(view && view.look), extra: 3 });
    g.restore();
    const col = ['#d63a3a', '#3f7fd0', '#4caf50', '#7a4fd0', '#ffffff', '#f58fb5'];
    for (let i = 0; i < 70; i++) {
      g.save(); g.translate((i * 97 + Math.sin(t / 40 + i) * 16) % W, (i * 61 + t * (0.7 + (i % 5) * 0.22)) % (H + 20) - 10); g.rotate(t / 20 + i);
      box(g, col[i % 6], -4, -2, 8, 5); g.restore();
    }
    label(g, `${go} to do it all again`, W / 2, H - 20, 16, '#fff', 'center');
  }

  function render(g, s, view) {
    const cam = camera(s);
    g.save();
    if (s.shake > 0 && !(view && view.calm)) g.translate(Math.sin(s.t * 2) * s.shake / 3, 0);
    drawBackground(g, s, cam);
    drawWorld(g, s, cam, view && view.look, view && view.touch);
    g.restore();
    const screen = view ? view.screen : 'play';
    if (screen !== 'title') drawHud(g, s, view && view.touch);
    if (view && view.touch && screen === 'play' && s.mode === 'play' && s.t < 420) drawTouchHint(g, s, cam);
    const go = view && view.touch ? 'Tap the game' : 'Press Enter or click';
    if (screen === 'title') drawPanel(g, 'GRANT QUEST', [
      'You are a scientist. Funding has run out.', '',
      'Jump on bugs, failed experiments, and dreadful e-mails.', 'Avoid everything that swings.', 'Hit p<.05 blocks from below. Significance guaranteed*.', '', '*not guaranteed'
    ], `${go} to start`);
    else if (screen === 'pause') drawPanel(g, 'SABBATICAL', ['The game is paused.', 'Your deadlines are not.'], `${go} to continue`);
    else if (s.mode === 'over') drawPanel(g, 'BURNOUT', [
      'Your motivation has reached zero.', `You leave behind ${s.got} manuscripts and one unread inbox.`, `Impact score: ${score(s)}`, '', 'Prescription: a holiday, a walk, and another try.'
    ], `${go} to reapply`, '#ffb3a8');
    else if (tenured(s)) drawTenure(g, s, view, go);
    else if (s.mode === 'win') drawPanel(g, 'GRANT AWARDED!', [
      'The committee found your jumping "highly original".', `Manuscripts: ${s.got}/${s.total}   Citations: ${s.cites}   Time: ${showYears(s)} years`,
      `Impact score: ${score(s)}${view && view.best ? '   NEW PERSONAL BEST!' : ''}`, verdict(s), whyNoTenure(s),
      'Requested: $1,000,000    Approved: $400,000', 'Overhead: $399,950       Yours: one pizza', 'Your first progress report was due yesterday.'
    ], `${go} to write the next proposal`, '#a8f59a');
  }

  globalThis.GrantQuest = { createState, step, render, W, H, T, NEED, COLS, GRANT_COL, WALL_COL, FLOOR, PAPERS, BLOCKS, TREATS, PITS, SWINGS, ZONES, AVATAR, drawPlayer, score, cleanAvatar, tenured, bob };

  // ----------------------------------------------------------------- browser
  if (typeof document === 'undefined') return;

  function boot() {
    const canvas = document.getElementById('grant-quest');
    if (!canvas) return;
    const g = canvas.getContext('2d'), status = document.getElementById('gq-status'), mute = document.getElementById('gq-mute');
    const inp = { l: false, r: false, j: false, f: false };
    const view = { screen: 'title', touch: matchMedia('(pointer: coarse)').matches, calm: matchMedia('(prefers-reduced-motion: reduce)').matches };
    const fresh = () => createState(1 + Math.floor(Math.random() * 2147483645));
    // Saved in this browser only; everything still works if storage is blocked
    const load = (key, other) => { try { return JSON.parse(localStorage.getItem(key)) || other; } catch (e) { return other; } };
    const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ } };
    const el = id => document.getElementById(id);
    view.look = cleanAvatar(load('gq-avatar', null));

    function portrait(c, look, k) {
      const q = c.getContext('2d');
      q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, c.width, c.height);
      q.scale(k, k); q.translate(c.width / k / 2, 13);
      drawPlayer(q, { t: 0, p: { x: 0, y: 0, w: 0, h: 38, vx: 0, dir: 1, ground: true, inv: 0, coffee: 0, step: 0 } }, look);
    }
    const preview = () => { const c = el('gq-preview'); if (c) portrait(c, view.look, 4.4); };
    const NAMES = { skin: 'Skin tone', tint: 'Hair or scarf color', coat: 'Lab coat color' };
    function buildEditor() {
      const root = el('gq-editor');
      if (!root) return;
      root.textContent = '';
      const change = (k, v) => { view.look[k] = v; save('gq-avatar', view.look); preview(); };
      for (const [k, title] of [['hair', 'Hair'], ['eyes', 'Eyewear'], ['extra', 'Extra']]) {
        const wrap = document.createElement('label'), pickBox = document.createElement('select');
        wrap.textContent = title; pickBox.className = 'form-select form-select-sm';
        AVATAR[k].forEach((n, i) => pickBox.add(new Option(n, i, false, i === view.look[k])));
        pickBox.addEventListener('change', () => change(k, Number(pickBox.value)));
        wrap.append(pickBox); root.append(wrap);
      }
      for (const k of ['skin', 'tint', 'coat']) {
        const set = document.createElement('fieldset'), legend = document.createElement('legend');
        legend.textContent = NAMES[k]; set.append(legend);
        AVATAR[k].forEach((c, i) => {
          const dot = document.createElement('input');
          dot.type = 'radio'; dot.name = `gq-${k}`; dot.checked = i === view.look[k];
          dot.style.backgroundColor = c; dot.setAttribute('aria-label', `${NAMES[k]} ${i + 1}`);
          dot.addEventListener('change', () => change(k, i));
          set.append(dot);
        });
        root.append(set);
      }
      preview();
    }
    buildEditor();
    if (el('gq-random')) el('gq-random').addEventListener('click', () => {
      for (const k of Object.keys(AVATAR)) view.look[k] = Math.floor(Math.random() * AVATAR[k].length);
      save('gq-avatar', view.look); buildEditor();
    });

    const board = () => { const b = load('gq-scores', []); return Array.isArray(b) ? b.filter(r => r && Number.isFinite(r.score)) : []; };
    function showBoard(mark) {
      const body = el('gq-board');
      if (!body) return;
      body.textContent = '';
      const rows = board();
      if (!rows.length) { const td = body.insertRow().insertCell(); td.colSpan = 5; td.textContent = 'No results yet. The committee is waiting.'; }
      rows.forEach((r, i) => {
        const tr = body.insertRow();
        if (mark && r.id === mark) tr.className = 'table-warning';
        tr.insertCell().textContent = i + 1;
        const c = document.createElement('canvas'), look = cleanAvatar(r.look);
        c.width = 66; c.height = 106; c.setAttribute('role', 'img');
        c.setAttribute('aria-label', `Scientist. Hair: ${AVATAR.hair[look.hair]}. Eyewear: ${AVATAR.eyes[look.eyes]}. Extra: ${AVATAR.extra[look.extra]}.`);
        portrait(c, look, 2); tr.insertCell().append(c);
        for (const v of [r.score, r.got, r.tenured ? 'Tenured' : r.won ? 'Grant awarded' : 'Burnout']) tr.insertCell().textContent = v;
      });
      if (el('gq-clear')) el('gq-clear').hidden = !rows.length;
    }
    function record() {
      const rows = board(), top = rows.length ? rows[0].score : 0, id = Date.now(), now = score(s);
      view.best = now > top;
      rows.push({ id, look: { ...view.look }, score: now, got: s.got, won: s.mode === 'win', tenured: tenured(s) });
      rows.sort((a, b) => b.score - a.score);
      save('gq-scores', rows.slice(0, 10)); showBoard(id);
    }
    showBoard();
    if (el('gq-clear')) el('gq-clear').addEventListener('click', () => { if (confirm('Delete all highscores in this browser?')) { save('gq-scores', []); showBoard(); } });

    const stage = el('gq-stage') || canvas, toss = el('gq-throw'), hold = el('gq-pause'), leave = el('gq-exit'), full = el('gq-full');
    let s = fresh(), audio = null, sound = true, last = 0, acc = 0, ended = 0;

    const TUNES = {
      jump: [[330, 0], [495, 0.05]], paper: [[784, 0], [1047, 0.07]], stomp: [[196, 0], [131, 0.05]], hurt: [[220, 0], [155, 0.09]],
      coffee: [[523, 0], [659, 0.07], [784, 0.14], [1047, 0.21]], bump: [[147, 0]], toss: [[440, 0], [370, 0.04]], shot: [[260, 0]], check: [[587, 0], [880, 0.1]],
      open: [[392, 0], [523, 0.1], [659, 0.2], [784, 0.3]], over: [[392, 0], [330, 0.18], [262, 0.36], [196, 0.54]],
      win: [[523, 0], [659, 0.13], [784, 0.26], [1047, 0.39], [784, 0.55], [1047, 0.68]],
      tenure: [[523, 0], [523, 0.12], [523, 0.24], [698, 0.36], [880, 0.6], [784, 0.84], [880, 1.0], [1047, 1.16], [1397, 1.4], [1047, 1.4]]
    };
    function play(name) {
      if (!sound || !audio) return;
      for (const [f, at] of TUNES[name] || []) {
        const o = audio.createOscillator(), v = audio.createGain(), t = audio.currentTime + at;
        o.type = 'square'; o.frequency.value = f;
        v.gain.setValueAtTime(0.035, t); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        o.connect(v).connect(audio.destination); o.start(t); o.stop(t + 0.15);
      }
    }
    const tell = text => { if (status) status.textContent = text; };
    const release = () => { inp.l = inp.r = inp.j = inp.f = false; fingers.clear(); pulse = 0; edge = false; };
    const running = () => view.screen === 'play' && s.mode === 'play';

    // Fullscreen. Where the browser does not offer it (iPhone), the game fills the window instead.
    // On a phone held upright, the picture is turned by the stylesheet so that it is always landscape.
    let native = false, calmUntil = 0;
    const PORTRAIT = matchMedia('(orientation: portrait) and (pointer: coarse)');
    const isFull = () => stage.classList.contains('gq-full'), turned = () => isFull() && PORTRAIT.matches;
    function enterFull() {
      if (isFull()) return;
      stage.classList.add('gq-full'); document.documentElement.classList.add('gq-lock');
      calmUntil = performance.now() + 900; // entering fullscreen may briefly take the focus away
      const ask = stage.requestFullscreen || stage.webkitRequestFullscreen;
      if (!ask) return;
      Promise.resolve().then(() => ask.call(stage, { navigationUI: 'hide' })).then(() => {
        native = !!(document.fullscreenElement || document.webkitFullscreenElement);
        if (native && view.touch && screen.orientation && screen.orientation.lock) return screen.orientation.lock('landscape');
      }).catch(() => { /* the window-filling version stays */ });
    }
    function exitFull() {
      if (!isFull()) return;
      stage.classList.remove('gq-full'); document.documentElement.classList.remove('gq-lock');
      view.inPage = true; // respect the choice, do not reopen it on the next start
      pause();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (document.webkitFullscreenElement) document.webkitExitFullscreen();
      native = false;
    }
    for (const n of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(n, () => { if (native && !document.fullscreenElement && !document.webkitFullscreenElement) exitFull(); });

    // Touch: the first finger walks towards its side of the scientist. A second finger, a swipe up,
    // or a tap on the scientist jumps. Holding a jump finger jumps higher.
    const fingers = new Map();
    let pulse = 0, edge = false, idle = 0;
    function place(f) { // position on the canvas in game units
      const r = canvas.getBoundingClientRect();
      return turned() ? { x: (f.y - r.top) / r.height * W, y: (r.right - f.x) / r.width * H } : { x: (f.x - r.left) / r.width * W, y: (f.y - r.top) / r.height * H };
    }
    const height = f => (turned() ? -f.x : f.y);
    const avatarX = () => s.p.x + s.p.w / 2 - camera(s);
    function jumpNow(frames) { pulse = Math.max(pulse, frames); edge = true; }
    function touchInput() {
      let walker = null, jumper = null;
      for (const f of fingers.values()) { if (f.walk) walker = walker || f; else jumper = f; }
      if (walker || !jumper || jumper.tap) idle = 0;
      else if (++idle > 9) { jumper.walk = true; jumper.low = height(jumper); walker = jumper; jumper = null; idle = 0; } // changing thumbs
      const out = { l: inp.l, r: inp.r, f: inp.f, j: inp.j || !!jumper || pulse > 0 };
      if (walker) {
        const dx = place(walker).x - avatarX(), y = height(walker);
        if (dx > 18) out.r = true; else if (dx < -18) out.l = true;
        walker.low = y > walker.low ? y : walker.low + (y - walker.low) * 0.12;
        if (walker.low - y > 22 && !walker.up) { walker.up = true; jumpNow(18); out.j = true; }
        else if (walker.low - y < 5) walker.up = false;
      }
      if (edge && s.held) out.j = false; // let go for one frame, so that a new tap counts as a new jump
      edge = false;
      if (pulse > 0) pulse--;
      return out;
    }
    stage.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' || e.target.closest('button')) return;
      view.touch = true;
      if (!running()) return;
      const f = { x: e.clientX, y: e.clientY, walk: false, tap: false, up: false };
      const other = [...fingers.values()].some(q => q.walk), at = place(f);
      f.tap = !other && Math.abs(at.x - avatarX()) < 26 && Math.abs(at.y - s.p.y - s.p.h / 2) < 45;
      f.walk = !other && !f.tap; f.low = height(f);
      if (!f.walk) jumpNow(5);
      fingers.set(e.pointerId, f);
    });
    window.addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (f) { f.x = e.clientX; f.y = e.clientY; } });
    for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, e => fingers.delete(e.pointerId));
    // No scrolling, zooming, or text selection while playing
    stage.addEventListener('touchstart', e => { if (running() && !e.target.closest('button')) e.preventDefault(); }, { passive: false });
    stage.addEventListener('contextmenu', e => { if (view.touch) e.preventDefault(); });

    function advance() { // start, resume, or restart
      if (view.screen === 'play' && s.mode === 'play') return;
      if (view.screen === 'play' && performance.now() - ended < 600) return;
      if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio = null; } }
      if (audio && audio.state === 'suspended') audio.resume();
      if (s.mode !== 'play') s = fresh();
      release(); view.screen = 'play'; tell('Game running.');
    }
    function pause() { if (view.screen === 'play' && s.mode === 'play') { view.screen = 'pause'; release(); tell('Game paused.'); } }

    const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'j', KeyW: 'j', Space: 'j', KeyF: 'f', KeyX: 'f' };
    canvas.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.code === 'Tab') return;
      e.stopPropagation(); // keep the site search shortcuts out of the game
      if (KEYS[e.code]) { e.preventDefault(); inp[KEYS[e.code]] = true; }
      else if (e.code === 'ArrowDown') e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Enter') { e.preventDefault(); advance(); }
      if (e.code === 'KeyP' || e.code === 'Escape') { if (view.screen === 'pause') advance(); else pause(); }
      if (e.code === 'KeyM') toggle();
    });
    canvas.addEventListener('keyup', e => { e.stopPropagation(); if (KEYS[e.code]) { e.preventDefault(); inp[KEYS[e.code]] = false; } });
    stage.addEventListener('click', e => {
      if (e.target.closest('button')) return;
      if (view.touch && !view.inPage && !running()) enterFull();
      canvas.focus({ preventScroll: true }); advance();
    });
    if (full) full.addEventListener('pointerdown', e => e.preventDefault()); // keeps the focus, so a running game goes on
    if (full) full.addEventListener('mousedown', e => e.preventDefault());
    if (full) full.addEventListener('click', () => { enterFull(); canvas.focus({ preventScroll: true }); });
    if (leave) leave.addEventListener('click', exitFull);
    if (hold) hold.addEventListener('click', () => { if (running()) pause(); else advance(); });
    if (toss) {
      toss.addEventListener('pointerdown', e => { e.preventDefault(); inp.f = true; });
      for (const n of ['pointerup', 'pointercancel', 'pointerleave']) toss.addEventListener(n, () => { inp.f = false; });
    }
    canvas.addEventListener('blur', () => { if (!view.touch) pause(); });
    window.addEventListener('blur', () => { if (performance.now() > calmUntil) pause(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

    function toggle() { sound = !sound; if (mute) { mute.textContent = sound ? 'Sound: on' : 'Sound: off'; mute.setAttribute('aria-pressed', String(!sound)); } }
    if (mute) { mute.addEventListener('pointerdown', e => e.preventDefault()); mute.addEventListener('click', toggle); }

    function frame(now) {
      const dt = Math.min(100, now - last || 0);
      last = now; view.clock = now / 16.7;
      if (view.screen === 'play' && s.mode === 'play') {
        acc += dt;
        while (acc >= 1000 / 60 && s.mode === 'play') {
          acc -= 1000 / 60;
          step(s, touchInput());
          for (const n of s.sounds) play(n);
        }
        if (s.mode !== 'play') { ended = performance.now(); acc = 0; record(); tell(tenured(s) ? `Tenured with ${s.got} manuscripts.` : s.mode === 'win' ? `Grant awarded with ${s.got} manuscripts.` : 'Burnout. Game over.'); }
      } else if (view.screen === 'title') s.t++;
      stage.classList.toggle('gq-live', running()); stage.classList.toggle('gq-touch', view.touch);
      if (toss && toss.hidden !== !(running() && view.touch && s.p.food > 0)) { toss.hidden = !toss.hidden; inp.f = false; }
      if (hold && hold.hidden !== !(running() && view.touch)) hold.hidden = !hold.hidden;
      const k = Math.min(view.touch ? 2 : 3, Math.max(1, canvas.clientWidth * (window.devicePixelRatio || 1) / W));
      const w = Math.round(W * k), h = Math.round(H * k);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      g.setTransform(w / W, 0, 0, h / H, 0, 0);
      render(g, s, view);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  if (document.readyState === 'loading' && !document.getElementById('grant-quest')) document.addEventListener('DOMContentLoaded', boot); else boot();
})();
