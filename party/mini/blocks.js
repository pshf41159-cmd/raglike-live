/* 블록 쌓기. 열 칸 너비의 통에 블록을 쌓아 가로줄을 지운다. 저마다 제 통을 갖고, 두 줄 이상 한꺼번에 지우면 다른 사람에게 방해 줄이 간다.
   모두 같은 차례로 블록을 받는다. 누구에게 방해 줄이 갈지와 순위는 라그 화면이 정한다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const COLS = 10, ROWS = 20, HIDE = 2, ALL = ROWS + HIDE, STONE = 8;
// 색 번호 차례: 하늘 I, 노랑 O, 보라 T, 연두 S, 빨강 Z, 파랑 J, 주황 L. [한 변, 칸들]
const SHAPE = [[4, [[0, 1], [1, 1], [2, 1], [3, 1]]], [2, [[0, 0], [1, 0], [0, 1], [1, 1]]], [3, [[1, 0], [0, 1], [1, 1], [2, 1]]], [3, [[1, 0], [2, 0], [0, 1], [1, 1]]], [3, [[0, 0], [1, 0], [1, 1], [2, 1]]], [3, [[0, 0], [0, 1], [1, 1], [2, 1]]], [3, [[2, 0], [0, 1], [1, 1], [2, 1]]]];
const TURN = SHAPE.map(([n, cells]) => { const out = [cells]; for (let r = 1; r < 4; r++) out.push(out[r - 1].map(([x, y]) => [n - 1 - y, x])); return out; });
// 벽이나 바닥에 닿은 채 돌릴 때 비켜 앉는 자리. y는 위가 +다
const LEAN = [[[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]], [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0]], [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]]];
const LEAN_I = { '01': [[0, 0], [-2, 0], [1, 0], [-2, -1], [1, 2]], 12: [[0, 0], [-1, 0], [2, 0], [-1, 2], [2, -1]], 23: [[0, 0], [2, 0], [-1, 0], [2, 1], [-1, -2]], 30: [[0, 0], [1, 0], [-2, 0], [1, -2], [-2, 1]] };
const kicks = (kind, a, b) => { if (kind === 1) return [[0, 0]]; if (kind) return LEAN[a].map(([x, y], i) => [x - LEAN[b][i][0], y - LEAN[b][i][1]]); const f = LEAN_I['' + a + b]; return f || LEAN_I['' + b + a].map(([x, y]) => [-x, -y]); };
const PACE = [[950, 240], [760, 110], [480, 65]], GROW = 180000, LOCK = 500, FIRST = 165, NEXT = 45;

// ---------- 통 하나 ----------
function well(seed, speed, on) {
  const rnd = K.rng(seed), queue = [], [slow, fast] = PACE[speed] || PACE[1]; let grid = Array.from({ length: ALL }, () => Array(COLS).fill(0));
  let cur = null, kept = -1, swapped = false, dead = false, lines = 0, fallen = 0, lock = LOCK, resets = 0, wiping = null, junk = 0, way = 0, wait = 0, soft = false;
  const fill = () => { while (queue.length < 5) queue.push(...rnd.mix([0, 1, 2, 3, 4, 5, 6])); };
  const fits = (kind, turn, x, y) => TURN[kind][turn].every(([a, b]) => { const p = x + a, q = y + b; return p >= 0 && p < COLS && q < ALL && (q < 0 || !grid[q][p]); });
  const can = (dx, dy) => fits(cur.k, cur.r, cur.x + dx, cur.y + dy);
  function spawn(kind) {
    fill(); const k = kind ?? queue.shift(); fill();
    cur = { k, r: 0, x: k === 1 ? 4 : 3, y: 0 }; fallen = 0; lock = LOCK; resets = 0;
    if (!fits(k, 0, cur.x, cur.y)) { die(); return; }
    if (can(0, 1)) cur.y++;
  }
  function die() { dead = true; cur = null; on.dead(); }
  const eased = () => { if (!can(0, 1) && resets < 12) { lock = LOCK; resets++; } };
  function shift(d) { if (cur && can(d, 0)) { cur.x += d; eased(); on.move(); return true; } return false; }
  function settle() {
    const cells = TURN[cur.k][cur.r].map(([a, b]) => [cur.x + a, cur.y + b]); let low = false;
    for (const [x, y] of cells) { if (y >= 0) grid[y][x] = cur.k + 1; if (y >= HIDE) low = true; }
    cur = null; swapped = false;
    if (!low) { die(); return; }
    const full = grid.map((row, y) => (row.every(Boolean) ? y : -1)).filter(y => y >= 0);
    if (full.length) {
      lines += full.length; wiping = { rows: full, left: 170 }; let send = [0, 0, 1, 2, 4][full.length];
      const eat = Math.min(send, junk); junk -= eat; send -= eat; on.lines(full, send);
    } else { if (junk) { const n = Math.min(junk, 6); junk -= n; rise(n); } on.lock(); }
  }
  // 아래에서 방해 줄이 올라온다. 한 번에 올라오는 줄은 구멍이 같은 자리다
  function rise(n) { const hole = Math.floor(Math.random() * COLS); let over = false; for (let i = 0; i < n; i++) { if (grid.shift().some(Boolean)) over = true; grid.push(Array.from({ length: COLS }, (_, x) => (x === hole ? 0 : STONE))); } if (over) die(); }
  function step(ms, t) {
    if (dead) return;
    if (wiping) { if ((wiping.left -= ms) > 0) return; const gone = new Set(wiping.rows); grid = grid.filter((_, y) => !gone.has(y)); while (grid.length < ALL) grid.unshift(Array(COLS).fill(0)); wiping = null; }
    if (!cur) { spawn(); if (dead) return; }
    if (way) { wait -= ms; while (wait <= 0) { wait += NEXT; if (!shift(way)) break; } if (wait < 0) wait = 0; }
    const g = Math.min(slow * Math.pow(fast / slow, Math.min(1, t / GROW)), soft ? 42 : 1e9); fallen += ms;
    while (fallen >= g) { fallen -= g; if (can(0, 1)) { cur.y++; lock = LOCK; } else { fallen = 0; break; } }
    if (!can(0, 1) && (lock -= ms) <= 0) settle();
  }
  return {
    step, get dead() { return dead; }, get lines() { return lines; }, get grid() { return grid; }, get cur() { return cur; }, get kept() { return kept; }, get next() { fill(); return queue.slice(0, 3); }, get junk() { return junk; }, get wiping() { return wiping; },
    push(d) { way = d; wait = FIRST; if (d) shift(d); }, soft(v) { soft = v; if (v) fallen = Math.max(fallen, 30); }, get way() { return way; },
    turn(d) { if (!cur) return; const to = (cur.r + d + 4) % 4; for (const [x, y] of kicks(cur.k, cur.r, to)) if (fits(cur.k, to, cur.x + x, cur.y - y)) { cur.r = to; cur.x += x; cur.y -= y; eased(); on.turn(); return; } },
    drop() { if (!cur) return; while (can(0, 1)) cur.y++; on.drop(); settle(); },
    swap() { if (!cur || swapped) return; const k = cur.k; swapped = true; const old = kept; kept = k; spawn(old < 0 ? undefined : old); swapped = true; on.turn(); },
    ghost() { if (!cur) return 0; let n = 0; while (can(0, n + 1)) n++; return n; },
    hit(n) { junk = Math.min(16, junk + n); }, tidy() { if (!grid[ALL - 1].some(Boolean)) return false; grid.pop(); grid.unshift(Array(COLS).fill(0)); return true; },
  };
}
// 통을 짧은 글로: 위쪽 빈 줄은 빼고, 한 줄 열 칸(0~8)을 일곱 글자로
function write(grid, cur) {
  const g = cur ? grid.map(r => r.slice()) : grid; if (cur) for (const [a, b] of TURN[cur.k][cur.r]) if (cur.y + b >= 0) g[cur.y + b][cur.x + a] = cur.k + 1;
  let from = HIDE; while (from < ALL && !g[from].some(Boolean)) from++;
  return g.slice(from).map(r => parseInt(r.join(''), 9).toString(36).padStart(7, '0')).join('');
}
function read(s) { s = String(s).slice(0, ROWS * 7); const rows = []; for (let i = 0; i + 7 <= s.length; i += 7) rows.push([...(parseInt(s.slice(i, i + 7), 36) || 0).toString(9).padStart(COLS, '0')].slice(-COLS).map(v => +v || 0)); while (rows.length < ALL) rows.unshift(Array(COLS).fill(0)); return rows; }

const X = 122, Y = 37, S = 15.7;
const brick = (c, v, x, y, s, o) => K.cell(c, 'tiles', 9 + v, x, y, s + .15, s + .15, o);
function pieceAt(c, kind, x, y, s) { if (kind < 0 || !TURN[kind]) return; const cells = TURN[kind][0], xs = cells.map(p => p[0]), ys = cells.map(p => p[1]), w = Math.max(...xs) + 1 - Math.min(...xs), h = Math.max(...ys) + 1 - Math.min(...ys); for (const [a, b] of cells) brick(c, kind + 1, x + (a - Math.min(...xs) - w / 2) * s, y + (b - Math.min(...ys) - h / 2) * s, s); }

function make(A) {
  const speed = A.o.speed, others = new Map(), out = [], news = []; let mine = null, last = 0, sentAt = 0, sent = '', viewAt = 0, viewed = '', view = null, junkAt = -1e9, tidyAt = -1e9, first = 0;
  const entry = no => { let o = others.get(no); if (!o) others.set(no, o = { grid: read(''), lines: 0, dead: false, s: '' }); return o; };
  const row = y => Y + (y - HIDE + .5) * S;
  const on = {
    move: () => A.sfx('move', .5), turn: () => A.sfx('turn_block', .7), drop: () => A.sfx('drop', .8), lock: () => A.sfx('move', .8),
    lines(rows, n) { for (const y of rows) for (let i = 0; i < 5; i++) A.spark.pop(X + (i + .5) * S * 2, row(y), 42); A.sfx('line'); if (rows.length > 1) A.spark.word(X + S * 5, row(rows[0]) - 8, rows.length + '줄!', C.amber, 17); if (n) { if (A.host) attack(0, n); else A.send('a', n); } },
    dead() { A.sfx('finish', .7); if (A.host) knock(0); else { A.send('k', mine.lines); sentAt = 0; } },
  };
  const alive = () => [...others].filter(([, o]) => !o.dead).map(([no]) => no);
  function knock(no) { const o = entry(no); if (o.dead) return; o.dead = true; out.push(no); }
  function tell(text) { news.unshift({ text, at: now() }); news.length = Math.min(news.length, 3); }
  // 살아 있는 다른 사람 가운데 아무에게나 방해 줄을 보낸다
  function attack(from, n) {
    const list = alive().filter(no => no !== from && !A.mate(no, from)); if (!list.length || !(n > 0 && n < 5)) return;
    const to = list[Math.floor(Math.random() * list.length)]; if (to) A.tell(to, { j: n }); else take(n);
    A.say({ h: [from, to, n] }); tell(A.name(from) + ' → ' + A.name(to) + '  ' + n + '줄');
  }
  function take(n) { if (!mine || mine.dead) return; mine.hit(n); A.sfx('junk'); A.spark.word(X + S * 5, Y + 40, '방해 줄 ' + n, C.red, 14); }
  function advance() { const t = now(); let ms = Math.min(3000, t - last); last = t; if (!mine) return; const at = A.t(); while (ms > 0 && !mine.dead) { const d = Math.min(16, ms); mine.step(d, at); ms -= d; } }
  function share() {
    const t = now(), gap = Math.max(480, A.gap() * 2);
    if (!A.host) { if (!mine || t - sentAt < gap) return; const s = write(mine.grid, mine.cur), key = s + mine.lines + mine.dead; if (key !== sent) { sent = key; sentAt = t; A.send('b', s, mine.lines); } return; }
    if (mine && A.watchers() && t - viewAt > Math.max(190, A.gap() * 1.4)) { const c = mine.cur, d = { g: write(mine.grid), p: c ? [c.k, c.r, c.x, c.y] : 0, n: mine.next, q: mine.kept, u: mine.junk }, s = JSON.stringify(d); if (s !== viewed) { viewed = s; viewAt = t; A.say(d); } }
    if (t - sentAt < gap) return;
    if (mine) { const o = entry(0); o.lines = mine.lines; o.s = write(mine.grid, mine.cur); o.grid = read(o.s); }
    const b = [...others].filter(([, o]) => o.told !== o.s + o.lines + o.dead).map(([no, o]) => { o.told = o.s + o.lines + o.dead; return [no, o.s, o.lines, o.dead ? 1 : 0]; });
    if (b.length) { sentAt = t; A.say({ b }); }
  }
  // 큰 통. v: {grid, cur, ghost, junk, dead}
  function big(c, v) {
    K.plate(c, X - 5, Y - 5, S * COLS + 10, S * ROWS + 10, '#3a4778', 6); K.plate(c, X - 2, Y - 2, S * COLS + 4, S * ROWS + 4, '#0e1330', 3);
    for (let y = 0; y < ROWS; y++) for (let x = y % 2; x < COLS; x += 2) { c.fillStyle = '#151b3d'; c.fillRect(X + x * S, Y + y * S, S, S); }
    v.grid.forEach((r, y) => { if (y >= HIDE) r.forEach((n, x) => { if (n) brick(c, n, X + x * S, Y + (y - HIDE) * S, S); }); });
    if (v.cur) { const [k, r, px, py] = v.cur; for (const [a, b] of TURN[k]?.[r] || []) { if (v.ghost && py + b + v.ghost >= HIDE) brick(c, k + 1, X + (px + a) * S, Y + (py + b + v.ghost - HIDE) * S, S, { alpha: .3 }); if (py + b >= HIDE) brick(c, k + 1, X + (px + a) * S, Y + (py + b - HIDE) * S, S); } }
    if (v.junk) { const h = Math.min(ROWS, v.junk) * S; K.plate(c, X - 13, Y + S * ROWS - h, 6, h, '#ff8d78', 3); }
    if (v.dead) { K.plate(c, X, Y, S * COLS, S * ROWS, 'rgba(12,16,36,.66)', 3); K.text(c, '여기까지!', X + S * 5, Y + 150, 20, C.amber, 'center'); }
  }
  function side(c, kept, next, lines) {
    K.plate(c, 14, 37, 92, 68, 'rgba(12,16,36,.8)', 8); K.text(c, '맡긴 블록', 60, 52, 9.6, C.soft, 'center', .2); pieceAt(c, kept, 60, 78, 13);
    K.plate(c, 14, 112, 92, 54, 'rgba(12,16,36,.8)', 8); K.text(c, '지운 줄', 60, 127, 9.6, C.soft, 'center', .2); K.text(c, String(lines), 60, 155, 22, C.amber, 'center', .25);
    K.plate(c, 290, 37, 68, 176, 'rgba(12,16,36,.8)', 8); K.text(c, '다음', 324, 52, 9.6, C.soft, 'center', .2); next.forEach((k, i) => pieceAt(c, k, 324, 82 + i * 52, 13));
  }
  function small(c, no, o, x, y, s) {
    const w = s * COLS, h = s * ROWS; K.plate(c, x - 2, y - 2, w + 4, h + 4, no ? '#0e1330' : '#26365f', 3);
    c.save(); if (o.dead) c.globalAlpha *= .4; o.grid.forEach((r, b) => { if (b >= HIDE) r.forEach((n, a) => { if (n) brick(c, n, x + a * s, y + (b - HIDE) * s, s); }); }); c.restore();
    if (o.dead) K.text(c, '끝', x + w / 2, y + h / 2 + 5, 13, C.soft, 'center');
    c.font = '900 8.4px "Malgun Gothic",sans-serif'; let name = A.name(no); while (name.length > 1 && c.measureText(name).width > w + 6) name = name.replace(/…$/, '').slice(0, -1) + '…';
    K.text(c, name, x + w / 2, y + h + 11, 8.4, no ? C.ivory : C.mint, 'center', .2);
  }
  const KEY = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down', ArrowUp: 'turn', KeyW: 'turn', KeyX: 'turn', KeyZ: 'back', Space: 'drop', KeyC: 'swap', ShiftLeft: 'swap', ShiftRight: 'swap' }, held = { left: false, right: false };
  return {
    start() { last = now(); first = A.players().length + 1; if (A.host) { entry(0); for (const no of A.players()) entry(no); } if (A.play) mine = well(A.seed ^ 77, speed, on); },
    tick() { advance(); share(); },
    key(code, down, again, touch) {
      const k = touch ? { Space: 'turn', KeyZ: 'drop' }[code] || KEY[code] : KEY[code];
      if (!k) return false;
      if (again || !mine || mine.dead) return true;
      if (k === 'left' || k === 'right') { const d = k === 'left' ? -1 : 1; held[k] = down; if (down) mine.push(d); else if (mine.way === d) mine.push(held.left ? -1 : held.right ? 1 : 0); }
      else if (k === 'down') mine.soft(down); else if (down) { if (k === 'turn') mine.turn(1); if (k === 'back') mine.turn(-1); if (k === 'drop') mine.drop(); if (k === 'swap') mine.swap(); }
      return true;
    },
    release() { held.left = held.right = false; mine?.push(0); mine?.soft(false); },
    draw(c, t) {
      advance(); K.back(c, 'bg_board');
      const own = A.play && mine && (!mine.dead || A.host);
      if (own) { const q = mine.cur; big(c, { grid: mine.grid, cur: q && [q.k, q.r, q.x, q.y], ghost: mine.ghost(), junk: mine.junk, dead: mine.dead }); side(c, mine.kept, mine.next, mine.lines); }
      else { big(c, { grid: view?.grid || entry(0).grid, cur: view?.cur, ghost: 0, junk: view?.junk || 0, dead: entry(0).dead }); side(c, view?.kept ?? -1, view?.next || [], entry(0).lines); }
      const rest = [...others].filter(([no]) => (own ? no !== A.me : no !== 0)).sort((a, b) => a[1].dead - b[1].dead || a[0] - b[0]), tight = rest.length > 8, s = tight ? 4.1 : 5.4, dx = tight ? 53 : 66, dy = tight ? 105 : 132, cols = tight ? 5 : 4;
      rest.slice(0, tight ? 15 : 8).forEach(([no, o], i) => small(c, no, o, 372 + i % cols * dx, 42 + Math.floor(i / cols) * dy, s));
      K.strip(c, A, own ? '블록 쌓기' : '블록 쌓기 · 라그의 통', undefined, 0, { mid: others.size > 1 ? '남은 사람 ' + alive().length + '명' : '' });
      news.filter(o => now() - o.at < 3600).forEach((o, i) => K.text(c, o.text, 324, 236 + i * 16, 9.2, i ? C.soft : C.amber, 'center', .25));
    },
    hear(no, [k, a, b]) {
      if (k === 'b' && typeof a === 'string' && a.length <= ROWS * 7) { const o = entry(no); if (o.dead) return; o.s = a; o.grid = read(a); o.lines = clamp(b | 0, o.lines, 999); }
      if (k === 'a' && Number.isInteger(a) && !entry(no).dead) attack(no, a);
      if (k === 'k') { const o = entry(no); o.lines = clamp(a | 0, o.lines, 999); knock(no); }
    },
    act(no, id) {
      const t = now();
      if (!mine || mine.dead) return 'busy';
      if (id === 'junk') { if (t - junkAt < 3500 || mine.junk > 5) return 'busy'; junkAt = t; mine.hit(1); A.loud('junk', .8); tell(A.name(no) + ' 님이 방해 줄을 보냈어요'); A.spark.word(X + S * 5, Y + 40, '방해 줄 1', C.red, 14); return ''; }
      if (id === 'tidy') { if (t - tidyAt < 4000 || mine.wiping || !mine.tidy()) return 'busy'; tidyAt = t; A.loud('line', .8); for (let i = 0; i < 5; i++) A.spark.pop(X + (i + .5) * S * 2, Y + (ROWS - .5) * S, 42); tell(A.name(no) + ' 님이 한 줄 지워 줬어요'); return ''; }
      return 'busy';
    },
    left(no) { knock(no); others.delete(no); const i = out.indexOf(no); if (i >= 0) out.splice(i, 1); }, free: no => (A.host ? !!others.get(no)?.dead : !!mine?.dead),
    fast(d) {
      for (const [no, s, lines, dead] of d.b || []) { const o = entry(no); if (s !== o.s) { o.s = s; o.grid = read(s); } o.lines = +lines || 0; o.dead = !!dead; }
      if (d.g !== undefined) view = { grid: read(d.g), cur: d.p || null, next: d.n || [], kept: d.q ?? -1, junk: d.u || 0 };
      if (d.h) tell(A.name(d.h[0]) + ' → ' + (d.h[1] === A.me ? '나' : A.name(d.h[1])) + '  ' + d.h[2] + '줄');
    },
    told(d) { if (d.j) take(clamp(d.j | 0, 1, 4)); },
    get over() { const list = alive(), n = list.length; return first > 1 ? n < 2 || list.every(no => no === list[0] || A.mate(no, list[0])) : n < 1; },       // 팀전에서는 한 팀만 남아도 끝난다
    result() {
      const order = [...alive().sort((a, b) => entry(b).lines - entry(a).lines), ...out.slice().reverse()]; if (mine) entry(0).lines = mine.lines;
      return { title: order.length > 1 ? (order[0] ? A.name(order[0]) + ' 님이 끝까지 남았어요' : '라그가 끝까지 남았어요') : mine.lines + '줄 지웠어요', list: order.map(no => [no, entry(no).lines + '줄']) };
    },
  };
}
M.GAMES.blocks = { art: ['tiles'], make };
})();
