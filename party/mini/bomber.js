/* 폭탄 대결. 덤불과 상자가 있는 마당에서 폭탄을 놓아 상자를 부수고 서로를 맞힌다. 끝까지 남은 사람이 이긴다. 먼저 탈락한 사람은 빈칸에 상자를 떨어뜨릴 수 있다.
   걷는 것과 맞는 것은 저마다 제 화면에서 정하고, 폭탄을 놓는 것과 물건을 줍는 것, 남은 목숨은 라그 화면이 정한다. 폭탄은 터질 때를 앞서 알리므로 모든 화면에서 같은 때에 똑같이 터진다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, W, now, clamp } = K;
const S = 36, HALF = 13, FUSE = 2300, STEP = 26, BURN = 460, CHAIN = 90, SAFE = 2300, LIVES = 3, EVERY = 130, SPEED = 116, BIG = .74, FALL = 900, COLD = 5000, SIZES = [[17, 9], [23, 13], [31, 17]], GOODS = ['폭탄 하나 더', '불꽃이 더 길게', '더 빠르게'];
const KEYS = { ArrowRight: 0, KeyD: 0, ArrowDown: 1, KeyS: 1, ArrowLeft: 2, KeyA: 2, ArrowUp: 3, KeyW: 3 }, WAY = [[1, 0], [0, 1], [-1, 0], [0, -1]];

function make(A) {
  // grid 0 빈칸, 1 덤불, 2 상자. loot 놓인 물건 {칸: 종류}, hide 상자 속의 물건. bombs {id, no, i 칸, n 불꽃의 길이, at 터지는 때}, fires {i, at, d 가운데에서 먼 정도}
  const total = M.DATA.GAMES.bomber.time(A.o), runners = new Map(), lives = new Map(), out = new Map(), power = new Map(), chops = new Map(), hits = new Map();
  let cols = 17, rows = 9, grid = [], hide = new Map(), loot = new Map(), bombs = [], fires = [], falling = [], broken = [], roster = [], serial = 0, seen = 0, sentAt = 0, flushAt = 0, camX = null, camY = 0, ended = 0, over = false, wantAt = 0, box = {}, chopAt = -1e9, warnAt = 0, goal = null;
  const me = { x: 0, y: 0, on: false, dir: 1, go: false, safe: 0, life: LIVES, dead: 0 }, held = [], put = (k, v) => (box[k] ||= []).push(v), cell = (x, y) => Math.floor(y / S) * cols + Math.floor(x / S), mid = i => [(i % cols + .5) * S, (Math.floor(i / cols) + .5) * S];
  const track = no => { let o = runners.get(no); if (!o) runners.set(no, o = { way: K.trail(EVERY) }); return o; }, kit = no => { let o = power.get(no); if (!o) power.set(no, o = [1, 1, 0]); return o; }, plays = () => A.play && roster.includes(A.me), alive = no => roster.includes(no) && !out.has(no), inside = (a, b) => a >= 0 && b >= 0 && a < cols && b < rows;

  // 마당은 씨앗으로 정해져 모든 화면이 같다. 시작하는 자리 둘레는 비워 둔다
  function build(list, size) {
    roster = list; [cols, rows] = SIZES[size] || SIZES[0]; const r = K.rng(A.seed ^ 0x2b17), starts = []; grid = Array.from({ length: cols * rows }, (_, i) => (i % cols % 2 && Math.floor(i / cols) % 2 ? 1 : r() < .64 ? 2 : 0)); hide = new Map(); loot = new Map();
    const free = []; for (let b = 0; b < rows; b += 2) for (let a = 0; a < cols; a += 2) free.push([a, b]); r.mix(free); const far = q => Math.min(1e9, ...starts.map(p => Math.hypot(p[0] - q[0], p[1] - q[1]))); starts.push([0, 0]); while (starts.length < list.length && free.length) { let best = 0; free.forEach((q, k) => { if (far(q) > far(free[best])) best = k; }); starts.push(free.splice(best, 1)[0]); }
    grid.forEach((v, i) => { if (v === 2 && r() < .4) hide.set(i, r.int(5) < 2 ? 0 : r.int(5) < 3 ? 1 : 2); }); const seats = r.mix(list.map((_, k) => k)); list.forEach((no, k) => { const [a, b] = starts[seats[k] % starts.length]; for (const [x, y] of [[0, 0], ...WAY]) if (inside(a + x, b + y) && grid[(b + y) * cols + a + x] === 2) grid[(b + y) * cols + a + x] = 0; track(no).home = [(a + .5) * S, (b + .5) * S]; lives.set(no, LIVES); });
    if (plays()) { [me.x, me.y] = track(A.me).home; me.on = true; me.safe = 3200; }
  }

  // ---------- 폭탄(어느 화면에서나 같은 차례로 터진다) ----------
  const bombAt = i => bombs.find(b => b.i === i), open = (a, b) => inside(a, b) && !grid[b * cols + a] && !bombAt(b * cols + a);
  function bang(b) {
    const x = b.i % cols, y = Math.floor(b.i / cols), hot = (i, d) => { fires.push({ i, at: b.at + d * STEP, d, no: b.no }); const q = bombAt(i); if (q && q !== b) q.at = Math.min(q.at, b.at + CHAIN); }; hot(b.i, 0);
    for (const [dx, dy] of WAY) for (let d = 1; d <= b.n; d++) { const a = x + dx * d, e = y + dy * d, i = e * cols + a; if (!inside(a, e) || grid[i] === 1) break; hot(i, d); if (grid[i] === 2) { grid[i] = 0; broken.push({ i, at: b.at + d * STEP }); if (hide.has(i)) { loot.set(i, hide.get(i)); hide.delete(i); } break; } }
    const near = plays() ? Math.hypot(mid(b.i)[0] - me.x, mid(b.i)[1] - me.y) : 200; A.sfx('boom', clamp(1.1 - near / 420, .18, .9));
  }
  function burn(T) { for (;;) { const b = bombs.filter(q => q.at <= T).sort((p, q) => p.at - q.at || p.id - q.id)[0]; if (!b) break; bombs = bombs.filter(q => q !== b); bang(b); } fires = fires.filter(f => T < f.at + BURN + 500); broken = broken.filter(o => T < o.at + 260); for (const o of falling) if (!o.done && T >= o.at) { o.done = true; if (!grid[o.i] && !bombAt(o.i)) { grid[o.i] = 2; A.sfx('crate', .5); } } falling = falling.filter(o => T < o.at + 200); }

  // ---------- 라그 화면이 정하는 것 ----------
  function plant(no, i, T) { const [most, n] = kit(no); if (!alive(no) || ended || !Number.isInteger(i) || i < 0 || i >= grid.length || grid[i] || bombAt(i) || bombs.filter(b => b.no === no).length >= most) return null; const b = { id: ++serial, no, i, n, at: Math.round(T + FUSE) }; bombs.push(b); put('b', [b.id, no, i, n, b.at]); return b; }
  function pick(no, i) { if (!alive(no) || !loot.has(i)) return false; const k = loot.get(i), p = kit(no); loot.delete(i); p[k] = Math.min([6, 8, 4][k], p[k] + 1); put('i', [no, i, k]); return true; }
  function hurt(no, by, T) { if (!alive(no)) return; const n = (lives.get(no) ?? LIVES) - 1; lives.set(no, n); if (by !== no && by !== undefined && roster.includes(by)) hits.set(by, (hits.get(by) || 0) + 1); if (n < 1) { out.set(no, Math.round(T)); A.loud('caught', .6); } put('l', [no, n, out.get(no) || 0, by ?? -1]); judge(T); }
  // 빈칸에 상자를 떨어뜨린다. 탈락한 사람과 구경하는 사람이 한다. 사람이 서 있는 칸에는 떨어뜨릴 수 없다
  function crate(no, i, T) { if (ended || !Number.isInteger(i) || i < 0 || i >= grid.length || grid[i] || bombAt(i) || loot.has(i) || falling.length > 7 || falling.some(o => o.i === i)) return false; if ([...runners].some(([q, o]) => alive(q) && (q ? o.way.last && cell(o.way.last.x, o.way.last.y) === i : cell(me.x, me.y) === i))) return false; const at = Math.round(T + FALL + 200); falling.push({ i, at }); put('c', [i, at, no]); return true; }
  function chop(no, i, T) { if (out.has(no) && T - (chops.get(no) ?? -1e9) >= COLD - 400 && crate(no, i, T)) chops.set(no, T); }
  function judge(T) { if (ended || !A.host) return; const live = roster.filter(alive), n = live.length; if (n < 2 || live.every(no => no === live[0] || A.mate(no, live[0])) || T > total) { ended = T; A.loud(n ? 'cheer' : 'gong'); A.dirty(); } }

  // ---------- 내 걸음(제 화면에서만) ----------
  function along(ax, d, v) {
    const p = [me.x, me.y], o = 1 - ax, a = Math.floor(p[ax] / S), b = Math.floor(p[o] / S), off = p[o] - (b + .5) * S, edge = (a + .5) * S + d * (S / 2 - HALF), pass = (q, r) => (ax ? open(r, q) : open(q, r)), side = Math.sign(off), ease = k => { p[o] -= side * Math.min(Math.abs(off), k); };
    if ((edge - p[ax]) * d >= v) { p[ax] += d * v; ease(v * .7); } else if (pass(a + d, b)) { if (Math.abs(off) > S / 2 - HALF + .5) ease(v); else { p[ax] += d * v; ease(v * .7); } } else { if ((edge - p[ax]) * d > 0) p[ax] = edge; if (Math.abs(off) > 3 && pass(a, b + side) && pass(a + d, b + side)) p[o] += side * v; else ease(v * .5); }
    [me.x, me.y] = p;
  }
  function walk(dt, T) {
    let d = held.length ? held[held.length - 1] : -1; if (d < 0 && goal) { const dx = goal[0] - me.x, dy = goal[1] - me.y; if (Math.max(Math.abs(dx), Math.abs(dy)) > 7) d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; }
    me.go = d >= 0; if (me.go) { me.dir = d; const v = (SPEED + kit(A.me)[2] * 17) * dt; for (let left = v; left > .01; left -= 4) along(d % 2, d < 2 ? 1 : -1, Math.min(4, left)); me.x = clamp(me.x, HALF, cols * S - HALF); me.y = clamp(me.y, HALF, rows * S - HALF); }
    const i = cell(me.x, me.y); if (loot.has(i) && T - wantAt > 300) { wantAt = T; if (A.host) { const k = loot.get(i); if (pick(0, i)) gain(k); } else A.send('i', i); }
    if (T < me.safe) return; const f = fires.find(q => q.i === i && T >= q.at + 30 && T < q.at + BURN && !A.mate(q.no, A.me)); if (!f) return; me.life--; me.safe = T + SAFE; const [x, y] = eye(me.x, me.y); A.spark.pop(x, y - 12, 40); A.sfx('caught'); A.spark.word(x, y - 46, me.life > 0 ? '남은 목숨 ' + me.life : '탈락', C.red, 14); if (me.life < 1) { me.dead = T; held.length = 0; goal = null; } if (A.host) hurt(0, f.no, T); else { lives.set(A.me, me.life); A.send('d', me.life, f.no); }
  }
  const eye = (x, y) => [x - (camX ?? 0), y - camY], gain = k => { const [x, y] = eye(me.x, me.y); A.spark.word(x, y - 44, GOODS[k], C.mint, 13); A.sfx('item', .9); };
  function drop() { const T = A.t(); if (!plays() || !me.on || me.dead || T < 0 || ended) return; const i = cell(me.x, me.y); if (grid[i] || bombAt(i) || bombs.filter(b => b.no === A.me).length >= kit(A.me)[0]) return; A.sfx('plant', .9); if (A.host) plant(0, i, T); else { bombs.push({ id: 1e9 + i, no: A.me, i, n: kit(A.me)[1], at: T + FUSE + 200, mine: T }); A.send('b', i); } }
  const spot = (x, y) => { const a = Math.floor((x + (camX ?? 0)) / S), b = Math.floor((y + camY) / S); return inside(a, b) ? b * cols + a : -1; };

  return {
    toWorld: (x, y) => [x + (camX ?? 0), y + camY], act(no, id, x, y) { const T = A.t(); return id === 'crate' && T > 0 && x >= 0 && y >= 0 && x < cols * S && y < rows * S && crate(no, cell(x, y), T) ? '' : 'busy'; },
    free: () => false, get over() { return over; }, start() { if (A.host) { const list = [0, ...A.players()], n = list.length; build(list, n > 18 ? 2 : n > 8 ? 1 : 0); A.dirty(); } },
    tick(T) {
      if (!roster.length) return; const t = now(), dt = Math.min(.1, (t - (seen || t)) / 1000); seen = t; bombs = bombs.filter(b => !b.mine || T < b.mine + 1500); burn(T); if (plays() && me.on && !me.dead && T > 0 && !ended) walk(dt, T);
      if (plays() && !me.dead && T > 0 && t - sentAt > EVERY) { sentAt = t; const p = [Math.round(T), Math.round(me.x), Math.round(me.y), me.dir + (me.go ? 4 : 0) + (T < me.safe ? 8 : 0)]; if (A.host) track(0).say = p; else A.send('p', ...p); }
      if (!A.host) return; if (t - flushAt >= Math.max(110, A.gap())) { const p = []; for (const [no, o] of runners) if (o.say) { p.push([no, ...o.say]); o.say = null; } if (p.length) box.p = p; if (Object.keys(box).length) { flushAt = t; A.say(box); box = {}; } } if (T > 0) judge(T); if (ended && T > ended + 2600) over = true;
    },
    hear(no, [k, ...a]) {
      const T = A.t(); if (k === 'p') { const [t, x, y, s] = a; if (![t, x, y].every(Number.isFinite) || t > T + 1500 || !alive(no)) return; const o = track(no); o.way.push(t, clamp(x, 0, cols * S), clamp(y, 0, rows * S), s & 15, T); o.say = [t, x, y, s & 15]; } else if (k === 'b') { if (!plant(no, a[0], T)) A.tell(no, { x: a[0] }); } else if (k === 'i') pick(no, a[0]); else if (k === 'd') { if (a[0] < (lives.get(no) ?? LIVES)) hurt(no, a[1], T); } else if (k === 'c') chop(no, a[0], T);
    },
    left(no) { runners.delete(no); if (alive(no)) { out.set(no, Math.round(A.t())); put('l', [no, 0, out.get(no), -1]); judge(A.t()); } },
    state: () => ({ w: roster, a: SIZES.findIndex(o => o[0] === cols), q: grid.join(''), k: [...loot], b: bombs.map(b => [b.id, b.no, b.i, b.n, b.at]), l: [...lives], z: [...out], y: [...power], u: Math.round(ended), h: [...hits] }),
    ...(A.host ? {} : { state(d) {
      if (!roster.length) build(d.w || [], d.a); if (d.q && d.q.length === grid.length) grid = [...d.q].map(Number); loot = new Map(d.k || []); for (const i of [...hide.keys()]) if (grid[i] !== 2) hide.delete(i); bombs = (d.b || []).map(([id, no, i, n, at]) => ({ id, no, i, n, at })); lives.clear(); for (const [no, n] of d.l || []) lives.set(no, n); out.clear(); for (const [no, t] of d.z || []) out.set(no, t); power.clear(); for (const [no, p] of d.y || []) power.set(no, p); hits.clear(); for (const [no, n] of d.h || []) hits.set(no, n); ended = d.u; if (plays()) { me.life = lives.get(A.me) ?? LIVES; if (out.has(A.me)) me.dead ||= out.get(A.me); }
    } }),
    fast(d) {
      const T = A.t(); for (const [id, no, i, n, at] of d.b || []) { bombs = bombs.filter(b => !(b.mine && b.i === i)); if (!bombAt(i)) bombs.push({ id, no, i, n, at }); if (no !== A.me) { const [x, y] = eye(...mid(i)); if (x > 0 && x < W && y > 0 && y < 360) A.sfx('plant', .4); } } for (const [no, i, k] of d.i || []) { loot.delete(i); const p = kit(no); p[k] = Math.min([6, 8, 4][k], p[k] + 1); if (no === A.me && plays()) gain(k); }
      for (const [no, n, at, by] of d.l || []) { lives.set(no, no === A.me && plays() ? Math.min(n, me.life) : n); if (by >= 0 && by !== no) hits.set(by, (hits.get(by) || 0) + 1); if (at) { out.set(no, at); if (no === A.me) { me.dead ||= T; me.life = 0; } } } for (const [i, at, no] of d.c || []) { falling.push({ i, at }); if (no === A.me) chopAt = T; } for (const [no, t, x, y, s] of d.p || []) if (no !== A.me || !plays()) track(no).way.push(t, x, y, s, T);
    },
    told(d) { bombs = bombs.filter(b => !(b.mine && b.i === d.x)); },
    down(x, y) { const T = A.t(); if (!plays()) return; if (me.dead) { const i = spot(x, y); if (i < 0 || T - chopAt < COLD || ended) return; if (grid[i] || bombAt(i) || loot.has(i)) { warnAt = now(); A.sfx('wrong', .5); return; } chopAt = T; if (A.host) { chop(0, i, T); } else A.send('c', i); A.sfx('move', .8); return; } goal = [x + (camX ?? 0), y + camY]; }, move(x, y) { if (goal) goal = [x + (camX ?? 0), y + camY]; }, up() { goal = null; }, out() { goal = null; }, right() { drop(); }, release() { held.length = 0; goal = null; },
    key(code, on, again, touch) { if (touch && code === 'KeyC') code = 'ArrowUp'; if (code === 'Space') { if (on && !again) drop(); return true; } const d = KEYS[code]; if (d === undefined) return false; const i = held.indexOf(d); if (i >= 0 && !on) held.splice(i, 1); if (i < 0 && on) held.push(d); return true; },
    draw(c, T) {
      const t = now(), w = cols * S, h = rows * S; K.back(c, 'bg_yard'); K.strip(c, A, '폭탄 대결', total - T, total); if (!roster.length) return; const live = roster.filter(alive), star = plays() && !me.dead ? A.me : live.find(no => no === 0) ?? live[0], q = star === undefined ? null : star === A.me && plays() ? me : track(star).way.at(T) || { x: track(star).home?.[0] || w / 2, y: track(star).home?.[1] || h / 2 };
      const tx = w <= W ? (w - W) / 2 : clamp((q?.x ?? camX + 320) - 320, -8, w - W + 8), ty = h <= 330 ? (h - 337) / 2 - 23 : clamp((q?.y ?? camY + 196) - 196, -29, h - 354), ease = camX === null || Math.hypot(tx - camX, ty - camY) > 700 ? 1 : .15; camX = (camX ?? tx) + (tx - (camX ?? tx)) * ease; camY += (ty - camY) * ease;
      c.save(); c.beginPath(); c.rect(0, 23, W, 337); c.clip(); K.plate(c, -camX - 6, -camY - 6, w + 12, h + 12, '#3a5240', 8); const seen2 = i => { const x = i % cols * S - camX, y = Math.floor(i / cols) * S - camY; return x > -S * 2 && x < W + S && y > -S * 2 && y < 360 + S * 2 ? [x, y] : null; };
      grid.forEach((v, i) => { const p = seen2(i); if (p) K.cell(c, 'maze', v === 1 ? 0 : 1, p[0], p[1], S + .4, S + .4); }); for (const [i, k] of loot) { const p = seen2(i); if (p) K.put(c, 'pickup', k, p[0] + S / 2, p[1] + S / 2 + Math.sin(t / 260 + i) * 1.4, 64, 64, .27); }
      const all = []; grid.forEach((v, i) => { const p = v === 2 && seen2(i); if (p) all.push([Math.floor(i / cols) * S + S, () => K.put(c, 'crate', 2, p[0] + S / 2, p[1] + S - 1, 96, 180, S / 142)]); });
      for (const o of falling) { const p = seen2(o.i), u = clamp((T - o.at + FALL) / FALL, 0, 1); if (p && !o.done) all.push([Math.floor(o.i / cols) * S + S, () => { c.fillStyle = 'rgba(12,16,36,' + (.2 + u * .3) + ')'; c.beginPath(); c.ellipse(p[0] + S / 2, p[1] + S - 5, 8 + u * 8, 3 + u * 2, 0, 0, 7); c.fill(); K.put(c, 'crate', 0, p[0] + S / 2, p[1] + S - 1 - (1 - u * u) * 260, 96, 180, S / 142); }]); }
      for (const b of bombs) { const p = seen2(b.i), left = b.at - T; if (p) all.push([Math.floor(b.i / cols) * S + S - 8, () => K.put(c, 'bomb', (left > 1500 ? 0 : left > 650 ? 2 : 4) + Math.floor(t / 90) % 2, p[0] + S / 2, p[1] + S / 2 + 3, 80, 100, .3 * (1 + Math.sin(t / (left < 650 ? 45 : 110)) * (left < 650 ? .09 : .04)))]); }
      for (const no of roster) {
        const mine = no === A.me && plays(), gone = out.get(no), p = mine ? { x: me.x, y: me.y, s: me.dir + (me.go ? 4 : 0) + (T < me.safe ? 8 : 0) } : track(no).way.at(T) || (track(no).home && { x: track(no).home[0], y: track(no).home[1], s: 1 }); if (!p || gone && T > gone + 1300) continue; const x = p.x - camX, y = p.y - camY; if (x < -30 || x > W + 30 || y < -10 || y > 400) continue;
        all.push([p.y + 10, () => { const d = p.s & 3, go = p.s & 4, blink = p.s & 8 && Math.floor(t / 80) % 2 && !gone ? .4 : 1, fy = y + 13; if (mine && !gone) { c.strokeStyle = C.mint; c.lineWidth = 2; c.beginPath(); c.ellipse(x, fy - 1, 14, 5.5, 0, 0, 7); c.stroke(); } const step = K.stroll(d % 2 ? 0 : d ? -1 : 1, d === 3 ? -1 : 1, t); K.body(c, A, no, x, fy, { k: BIG, cell: gone ? 31 : go ? 8 + Math.floor(t / 70) % 6 : Math.floor(t / 280 + no) % 4, rag: gone ? ['rag2', 12] : go ? step.rag : ['rag', 4], dir: d === 2 ? -1 : 1, flip: !no && go ? step.dir < 0 : false, alpha: gone ? clamp((1300 - T + gone) / 500, 0, 1) : blink }); if (gone) return; const top = fy - (no ? 39 : 52); K.text(c, mine && no ? '나' : A.name(no), x, top - 3, mine ? 9.8 : 8, mine ? C.mint : C.ivory, 'center', .34); const n = mine ? me.life : lives.get(no) ?? LIVES; for (let i = 0; i < n; i++) K.plate(c, x - n * 3.5 + i * 7 + .5, top, 6, 3.2, mine ? '#8fe3c4' : '#d6dcec', 1.6); K.says(c, A, no, x, top - 12); }]);
      }
      all.sort((a, b) => a[0] - b[0]).forEach(o => o[1]()); for (const o of broken) { const p = seen2(o.i), u = T - o.at; if (p && u >= 0) K.put(c, 'crate', 3, p[0] + S / 2, p[1] + S - 1, 96, 180, S / 142, { alpha: 1 - u / 260 }); }
      // 불꽃: 손으로 그린 폭발을 칸마다, 가운데에서 먼 칸일수록 조금 늦게 놓는다
      const FR = [60, 170, 330, 460, 560, 660, 790, 940]; for (const f of fires) { const p = seen2(f.i), u = T - f.at; if (!p || u < 0) continue; const i = FR.findIndex(n => u < n); if (i >= 0) K.put(c, 'boom', i, p[0] + S / 2, p[1] + S / 2 + 2, 160, 190, f.d ? .2 : .235); }
      c.restore();
      if (ended) { const won = live.length === 1 ? live[0] : undefined; K.text(c, won === undefined ? '끝!' : won ? A.name(won) + ' 님이 이겼어요!' : '라그가 이겼어요!', 320, 190, 25, C.amber, 'center', .3); return; } K.text(c, '남은 사람 ' + live.length + '명', 630, 16, 11, C.amber, 'right', .2);
      if (!plays()) return; const bar = (s, color) => { c.font = window.PARTY_PAINT.font(11); const n = c.measureText(s).width + 26; K.plate(c, 320 - n / 2, 334, n, 21, 'rgba(12,16,36,.86)', 10.5); K.text(c, s, 320, 348.6, 11, color, 'center', .2); };
      if (me.dead) { const wait = COLD - T + chopAt; if (T > me.dead + 1200) bar(t - warnAt < 1300 ? '빈칸에만 떨어뜨릴 수 있어요' : wait > 0 ? '상자를 준비하고 있어요 ' + Math.ceil(wait / 1000) : '빈칸을 누르면 상자가 떨어져요', wait > 0 ? C.soft : C.mint); const i = A.P.over ? spot(A.P.x, A.P.y) : -1; if (i >= 0 && wait <= 0 && !grid[i] && !bombAt(i)) { const p = seen2(i); A.ui.cursor = 'pointer'; if (p) { c.strokeStyle = C.mint; c.lineWidth = 2; c.strokeRect(p[0] + 2, p[1] + 2, S - 4, S - 4); } } }
      else if (T < 6500) bar(A.P.touch ? '폭탄을 놓고 얼른 피하세요' : 'Space로 폭탄을 놓고 얼른 피하세요', C.amber); if (!me.dead) { const [a, b, s] = kit(A.me), have = bombs.filter(o => o.no === A.me).length; [a - have, b, s].forEach((n, k) => { const x = 88 + k * 38; K.put(c, 'pickup', k, x, 11.5, 64, 64, .16); K.text(c, String(Math.max(0, n)), x + 11, 16, 11, k || n > 0 ? C.ivory : C.dim, 'left', .2); }); }
    },
    result() { const key = no => (out.has(no) ? out.get(no) : 1e9 + (lives.get(no) || 0) * 1e6 + (hits.get(no) || 0)), rows2 = roster.filter(no => !no || A.players().includes(no)).sort((a, b) => key(b) - key(a)), n = rows2.filter(no => !out.has(no)).length; return { title: n ? M.first(A, rows2[0]) : '모두 탈락했어요', list: rows2.map(no => [no, (out.has(no) ? '탈락' : '목숨 ' + (lives.get(no) || 0)) + ' · 맞힌 수 ' + (hits.get(no) || 0)]) }; },
  };
}
M.GAMES.bomber = { art: ['maze', 'crate', 'bomb', 'boom', 'pickup', 'rag', 'rag2', 'rag4'], make };
})();
