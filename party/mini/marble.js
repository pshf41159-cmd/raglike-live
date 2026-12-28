/* 구슬 경주. 추랑이가 든 구슬들이 막대와 말뚝 사이로 굴러 내려가 먼저 도착한 차례를 겨룬다. 저마다 가끔 제 구슬을 통 튀게 할 수 있다.
   구르는 셈은 더하기, 곱하기, 나누기, 제곱근만 써서 모든 화면에서 똑같다. 한 칸은 1/120초이고, 튀게 한 일은 누른 때 그대로 모두에게 알려 그때로 돌아가 다시 셈한다. 도착한 차례는 라그 화면이 정한다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const HZ = 120, DT = 1 / HZ, G = 560, WIDE = 392, X = 12, TOP = 24, SEE = 336, TALL = 320, FIRST = 60, PEN = 150, MAX = 540, REST = 300, HOP = 205, SIDE = 135, GUST = 95, CALM = 300, KEEP = 60, SLOW = 360, WAIT = 15 * HZ, LIMIT = 150 * HZ, ROW = 40, OMEGA = Math.PI / 3;
const { TURN, stick } = K;

/* 길. 막대는 가운데 (x, y), 쪽 (c, s), 반 길이 h, 반 두께 r. spin 도는 빠르기, span 좌우로 오가는 폭. 말뚝은 peg, kick이면 튕겨 낸다 */
function course(seed, len) {
  const r = K.rng(seed ^ 0x51ab), list = [], sign = () => (r.int(2) ? 1 : -1), mid = WIDE / 2;
  const peg = (x, y, size = 7, kick = 0) => list.push({ peg: 1, x, y, r: size, kick, reach: size }), mill = (x, y, h, spin) => list.push({ x, y, h, r: 7, c: 1, s: 0, spin, ph: r.int(720), reach: h + 7 }), lift = (y, h, span, speed) => list.push({ x: mid, y, h, r: 7, c: 1, s: 0, span, speed, ph: r.int(span * 2), reach: 7 });
  const bar = (x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, d = Math.sqrt(dx * dx + dy * dy); list.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, h: d / 2, r: 7, c: dx / d, s: dy / d, reach: Math.abs(dy) / 2 + 7 }); }, both = (x0, y0, x1, y1) => { bar(x0, y0, x1, y1); bar(WIDE - x0, y0, WIDE - x1, y1); };
  const PARTS = [
    y => { for (let j = 0; j < 6; j++) for (let x = j % 2 ? 84 : 56; x < WIDE - 50; x += 56) peg(x, y + 36 + j * 48); },
    y => { const f = r.int(2); for (let j = 0; j < 3; j++) { const left = (j + f) % 2 === 0; bar(left ? 0 : WIDE, y + 26 + j * 98, left ? 268 : WIDE - 268, y + 94 + j * 98); } },
    y => { const s = sign(); mill(98, y + 70, 60, s); mill(294, y + 70, 60, -s); mill(mid, y + 196, 70, sign() * 2); mill(76, y + 276, 40, s * 2); mill(316, y + 276, 40, -s * 2); },
    y => { for (const [x, v] of [[98, 48], [294, 48], [196, 104], [56, 160], [336, 160], [130, 214], [262, 214], [196, 270]]) peg(x, y + v, 16, 1); },
    y => { both(0, y + 24, 140, y + 140); mill(mid, y + 205, 44, sign() * 2); peg(112, y + 262); peg(280, y + 262); peg(mid, y + 296); },
    y => { for (let j = 0; j < 3; j++) lift(y + 64 + j * 94, 58, 200, .5 + r.int(3) * .25); },
    y => { bar(131, y + 34, 131, y + 286); bar(261, y + 34, 261, y + 286); r.mix([0, 1, 2]).forEach((k, j) => { const x = [62, 196, 330][j]; if (k === 0) { peg(x, y + 90); peg(x - 26, y + 150); peg(x + 26, y + 150); peg(x, y + 210); } else if (k === 1) for (let q = 0; q < 3; q++) bar(q % 2 ? x + 58 : x - 58, y + 76 + q * 70, q % 2 ? x - 12 : x + 12, y + 102 + q * 70); else peg(x, y + 150, 14, 1); }); },
    y => { both(mid, y + 36, 66, y + 98); both(0, y + 140, 140, y + 206); both(mid, y + 236, 120, y + 280); },
  ];
  let last = -1; for (let i = 0; i < len; i++) { let k = i === 0 ? 0 : i === len - 1 ? 4 : r.int(PARTS.length); if (k === last) k = (k + 1 + r.int(PARTS.length - 1)) % PARTS.length; last = k; PARTS[k](FIRST + i * TALL); }
  return { list, end: FIRST + len * TALL + 20 };
}
/* 구슬들. who 번호들. 상태는 배열 다섯 개뿐이라 통째로 베껴 두었다가 되돌릴 수 있다 */
function world(seed, len, who) {
  const n = who.length, R = n > 45 ? 8 : n > 22 ? 10 : 12, { list, end } = course(seed, len), rows = [], plan = new Map(), r = K.rng(seed ^ 0x7733), NAMES = ['x', 'y', 'vx', 'vy', 'done', 'py', 'pn'];
  for (const o of list) for (let b = Math.floor((o.y - o.reach - R - 3) / ROW); b <= Math.floor((o.y + o.reach + R + 3) / ROW); b++) (rows[b + 9] ||= []).push(o);
  const s = {}; for (const k of NAMES) s[k] = new Float64Array(n);
  const wide = Math.floor((WIDE - 20) / (2 * R + 4)); r.mix(who.map((_, i) => i)).forEach((i, k) => { const row = Math.floor(k / wide), many = Math.min(wide, n - row * wide); s.x[i] = WIDE * (k % wide + .5) / many + (many < wide ? r() * 6 - 3 : 0); s.y[i] = s.py[i] = 14 - row * (2 * R + 4); });
  const copy = () => { const o = {}; for (const k of NAMES) o[k] = s[k].slice(); return o; }; let at = 0, snaps = [{ n: 0, s: copy() }], ear = -1, noise = 0, boing = 0;
  // 막대나 말뚝에 닿았다. (nx, ny) 밀려나는 쪽, (sx, sy) 닿은 곳이 움직이는 빠르기
  function hit(i, nx, ny, sx, sy, e, kick) { const v = (s.vx[i] - sx) * nx + (s.vy[i] - sy) * ny; if (v >= 0) return; let j = -v * (v > -45 ? 1 : 1 + e); if (kick && j + v < 260) j = 260 - v; s.vx[i] += j * nx; s.vy[i] += j * ny; if (i === ear) { if (kick) boing = 1; else if (-v > noise) noise = -v; } }
  function step(t) {
    const jobs = plan.get(t); if (jobs) for (const [i, d] of jobs) if (i < 0) { for (let q = 0; q < n; q++) if (!s.done[q]) s.vx[q] += d * GUST; } else if (!s.done[i]) { s.vy[i] = Math.min(s.vy[i], 0) - HOP; s.vx[i] += d * SIDE; }
    for (let i = 0; i < n; i++) {
      let vx = s.vx[i] * .9994, vy = (s.vy[i] + G * DT) * .9994; const v = Math.sqrt(vx * vx + vy * vy); if (v > MAX) { vx = vx * MAX / v; vy = vy * MAX / v; } s.vx[i] = vx; s.vy[i] = vy; s.x[i] += vx * DT; s.y[i] += vy * DT;
      if (s.y[i] < end + 20) for (const o of rows[Math.floor(s.y[i] / ROW) + 9] || []) {
        let ox = o.x, c = o.c, q = o.s, sx = 0; if (o.span) { const u = (t * o.speed + o.ph) % (o.span * 2); ox += (u < o.span ? u : o.span * 2 - u) - o.span / 2; sx = (u < o.span ? 1 : -1) * o.speed * HZ; } if (o.spin) [c, q] = TURN[((t * o.spin + o.ph) % 720 + 720) % 720];
        const dx = s.x[i] - ox, dy = s.y[i] - o.y, u = o.peg ? 0 : clamp(dx * c + dy * q, -o.h, o.h), px = o.peg ? dx : dx - c * u, py = o.peg ? dy : dy - q * u, d2 = px * px + py * py, far = R + o.r; if (d2 >= far * far) continue;
        const d = Math.sqrt(d2), nx = d > 0 ? px / d : 0, ny = d > 0 ? py / d : -1; s.x[i] += nx * (far - d); s.y[i] += ny * (far - d); if (o.spin) { const w = o.spin * OMEGA, ax = c * u + nx * o.r, ay = q * u + ny * o.r; hit(i, nx, ny, -w * ay, w * ax, .3); } else hit(i, nx, ny, sx, 0, o.peg ? .5 : .28, o.kick); if (o.kick) o.lit = t;
      }
    }
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const dy = s.y[b] - s.y[a]; if (dy > 2 * R || dy < -2 * R) continue; const dx = s.x[b] - s.x[a], d2 = dx * dx + dy * dy; if (d2 >= 4 * R * R) continue; const d = Math.sqrt(d2), nx = d > 0 ? dx / d : 1, ny = d > 0 ? dy / d : 0, push = (2 * R - d) / 2; s.x[a] -= nx * push; s.y[a] -= ny * push; s.x[b] += nx * push; s.y[b] += ny * push; const v = (s.vx[a] - s.vx[b]) * nx + (s.vy[a] - s.vy[b]) * ny; if (v <= 0) continue; const j = v * (v < 40 ? .5 : .75); s.vx[a] -= j * nx; s.vy[a] -= j * ny; s.vx[b] += j * nx; s.vy[b] += j * ny; if ((a === ear || b === ear) && v > noise) noise = v; }
    for (let i = 0; i < n; i++) {
      if (s.x[i] < R) { s.x[i] = R; if (s.vx[i] < 0) s.vx[i] *= -.4; } else if (s.x[i] > WIDE - R) { s.x[i] = WIDE - R; if (s.vx[i] > 0) s.vx[i] *= -.4; }
      if (s.y[i] > end + PEN - R) { s.y[i] = end + PEN - R; s.vy[i] = s.vy[i] > 60 ? s.vy[i] * -.3 : 0; s.vx[i] *= .98; }
      if (s.done[i]) { s.vx[i] *= .995; continue; } if (s.y[i] > end) { s.done[i] = t; continue; }
      // 3초 동안 거의 내려가지 못했으면 저절로 한 번 튄다
      if (t - s.pn[i] >= SLOW) { if (s.y[i] - s.py[i] < 18) { s.vy[i] -= 170; s.vx[i] += s.x[i] < WIDE / 2 ? 150 : -150; } s.py[i] = s.y[i]; s.pn[i] = t; }
    }
  }
  return {
    n, R, s, end, list, get at() { return at; }, set ear(i) { ear = i; }, noise() { const o = [noise, boing]; noise = boing = 0; return o; },
    run(to, most = 2400) { while (at < to && most-- > 0) { step(++at); if (at % KEEP === 0) { snaps.push({ n: at, s: copy() }); if (snaps.length > 24) snaps.splice(1, 1); } } },
    // t번째 칸에 i가 d 쪽으로 튄다. i가 -1이면 바람이 불어 모두가 d 쪽으로 밀린다. 이미 지나간 때면 그 앞에 베껴 둔 때로 돌아간다
    add(t, i, d) { const jobs = plan.get(t) || []; if (jobs.some(o => o[0] === i)) return; jobs.push([i, d]); jobs.sort((a, b) => a[0] - b[0]); plan.set(t, jobs); if (t <= at) this.rewind(t); }, cut(t, i) { const jobs = plan.get(t); if (!jobs) return; plan.set(t, jobs.filter(o => o[0] !== i)); if (t <= at) this.rewind(t); },
    rewind(t) { let k = snaps.length - 1; while (k > 0 && snaps[k].n >= t) k--; const o = snaps[k]; for (const q of NAMES) s[q].set(o.s[q]); at = o.n; snaps.length = k + 1; },
    // 먼저 도착한 차례. 아직이면 많이 내려간 차례
    order() { return who.map((_, i) => i).sort((a, b) => (s.done[a] || 1e9) - (s.done[b] || 1e9) || s.y[b] - s.y[a] || a - b); },
  };
}

function make(A) {
  let who = [], w = null, me = -1, cam = -110, seen = 0, over = false, stopAt = 0, closed = 0, hopAt = -1e9, order = [], orderAt = 0, softAt = 0, went = 0, gustAt = -1e9, winds = []; const jumps = [], off = new Map(), wants = new Map(), lastHop = new Map();
  const name = i => (who[i] ? A.name(who[i]) : A.name(0)), plays = () => me >= 0 && A.play, tickOf = T => Math.floor(T * HZ / 1000), last = A.o.mode === 'last';
  function build(list) { who = list; w = world(A.seed, A.o.len, who); me = A.play ? who.indexOf(A.me) : -1; w.ear = me; order = w.order(); for (const [no, t, d] of jumps) put(no, t, d); }
  // 다시 셈하면서 자리가 바뀐 구슬은 조금씩 옮겨 보인다
  function redo(run) { if (!w) return; const old = who.map((_, i) => [w.s.x[i], w.s.y[i]]), to = w.at; run(); w.run(to); w.noise(); old.forEach(([x, y], i) => { const dx = x - w.s.x[i], dy = y - w.s.y[i]; if (dx * dx + dy * dy < .01) return; const o = off.get(i) || [0, 0]; off.set(i, [clamp(o[0] + dx, -90, 90), clamp(o[1] + dy, -90, 90)]); }); }
  function put(no, t, d) { const i = no < 0 ? -1 : who.indexOf(no); if (i >= 0 || no < 0) redo(() => w.add(t, i, d)); }
  const blow = (no, d) => { winds.push({ no, d, at: now() }); if (winds.length > 3) winds.shift(); A.sfx('swing', .7); };
  function hop(d) {
    if (!plays() || !w || closed) return; const T = A.t(), t = tickOf(T) + 1; if (T < 0 || w.s.done[me] || t - hopAt < REST) return; hopAt = t; A.sfx('pop_up', .7);
    if (A.host) { jumps.push([0, t, d]); put(0, t, d); A.say({ j: [0, t, d] }); } else { wants.set(t, d); put(A.me, t, d); A.send('j', t, d); }
  }
  function finish(T) {
    const t = tickOf(T), s = w.s, left = who.filter((_, i) => !s.done[i]).length; let first = 0; for (let i = 0; i < w.n; i++) if (s.done[i] && (!first || s.done[i] < first)) first = s.done[i];
    if (!closed && (left <= (last && w.n > 1 ? 1 : 0) || t > LIMIT || !last && first && t > first + WAIT)) { closed = t; stopAt = T + 1500; } if (A.host && closed && T > stopAt) over = true;
  }
  return {
    act(no, id, x) { const t = tickOf(A.t()) + 30; if (id !== 'gust' || !w || closed || t < HZ || t - gustAt < CALM) return 'busy'; gustAt = t; const d = x < X + WIDE / 2 ? -1 : 1; jumps.push([-1, t, d]); put(-1, t, d); blow(no, d); A.say({ j: [-1, t, d, 0, no] }); return ''; },
    free: () => false, get over() { return over; }, start() { if (A.host) { build([0, ...A.players()]); A.dirty(); } },
    tick(T) { if (!w) return; const t = tickOf(T); if (t > 0) w.run(t); if (!over && T > 0) finish(T); },
    hear(no, [k, t, d]) {
      if (k !== 'j' || !Number.isInteger(t) || ![-1, 0, 1].includes(d) || !w || closed || !who.includes(no)) return; const T = tickOf(A.t()); if (t > T + 60 || t - (lastHop.get(no) ?? -1e9) < REST - 6) { A.tell(no, { x: t }); return; } const at = Math.max(t, T - 240, 1); lastHop.set(no, at); jumps.push([no, at, d]); put(no, at, d); A.say({ j: [no, at, d, t] });
    },
    state: () => ({ w: who, v: jumps }), ...(A.host ? {} : { state(d) { if (!w && Array.isArray(d.w) && d.w.length) { jumps.length = 0; jumps.push(...(d.v || [])); build(d.w); } } }),
    fast(d) { if (!d.j) return; const [no, t, k, was, by] = d.j; jumps.push([no, t, k]); if (no < 0) { put(-1, t, k); blow(by, k); return; } if (no === A.me && wants.has(was)) { wants.delete(was); if (was !== t) redo(() => { w.cut(was, me); w.add(t, me, k); }); return; } put(no, t, k); },
    told(d) { if (wants.has(d.x)) { wants.delete(d.x); redo(() => w.cut(d.x, me)); } },
    down(x) { if (!w || me < 0) return; const dx = x - X - w.s.x[me]; hop(dx < -9 ? -1 : dx > 9 ? 1 : 0); },
    key(code, on, again) { const d = { Space: 0, ArrowUp: 0, KeyW: 0, ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[code]; if (d === undefined) return false; if (on && !again) hop(d); return true; },
    draw(c, T) {
      const t = now(), dt = Math.min(100, t - seen); seen = t; K.back(c, 'bg_board'); K.strip(c, A, '구슬 경주', undefined, 0, { mid: last ? '마지막에 도착한 구슬을 뽑아요' : '먼저 도착한 구슬이 이겨요' }); if (!w) return; const s = w.s, R = w.R, n = w.at;
      if (t - orderAt > 260) { orderAt = t; order = w.order(); } const run = order.filter(i => !s.done[i]), eye = me >= 0 && !s.done[me] ? me : last ? run[run.length - 1] ?? order[0] : run[0] ?? order[0], fade = Math.exp(-dt / 110); for (const [i, o] of off) { o[0] *= fade; o[1] *= fade; if (Math.abs(o[0]) + Math.abs(o[1]) < .3) off.delete(i); }
      const at = i => { const o = off.get(i) || [0, 0]; return [s.x[i] + o[0], s.y[i] + o[1]]; }, want = clamp(at(eye)[1] - SEE * .4, -110, w.end + PEN + 8 - SEE); cam += (want - cam) * (1 - Math.exp(-dt / (Math.abs(want - cam) > 500 ? 260 : 120))); const Y = TOP - cam;
      const [crash, boing] = w.noise(); if (T > 0 && t - softAt > 70 && (boing || crash > 90)) { softAt = t; A.sfx(boing ? 'bump' : 'orb', boing ? .7 : clamp(crash / 420, .12, .7)); }
      // 길
      c.save(); c.beginPath(); c.rect(X, TOP, WIDE, SEE); c.clip(); c.fillStyle = '#202a54'; c.fillRect(X, TOP, WIDE, SEE); const ey = w.end + Y; if (ey > TOP - 30 && ey < 390) { for (let i = 0; i < 28; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#f7f0de' : '#10162e'; c.fillRect(X + i * 14, ey - 14 + j * 14, 14, 14); } c.fillStyle = '#2b3768'; c.fillRect(X, ey + 14, WIDE, PEN + 20); K.text(c, '도착', X + WIDE / 2, ey - 22, 17, C.amber, 'center', .3); }
      if (n < 1 && Y > -40) stick(c, 0, X, 18 + R + Y, X + WIDE, 18 + R + Y, 4);
      for (const o of w.list) { const y = o.y + Y; if (y + o.reach < TOP - 6 || y - o.reach > 368) continue; if (o.peg) { K.put(c, 'pegs', !o.kick ? 0 : n - o.lit < 14 && n >= o.lit ? 2 : 1, X + o.x, y, 64, 64, o.r / (o.kick ? 54 : 44)); continue; } let ox = o.x, q = [o.c, o.s]; if (o.span) { const u = (n * o.speed + o.ph) % (o.span * 2); ox += (u < o.span ? u : o.span * 2 - u) - o.span / 2; } if (o.spin) q = TURN[((n * o.spin + o.ph) % 720 + 720) % 720]; stick(c, o.spin ? 1 : o.span ? 2 : 0, X + ox - q[0] * o.h, y - q[1] * o.h, X + ox + q[0] * o.h, y + q[1] * o.h, o.r); if (o.spin) K.put(c, 'pegs', 3, X + ox, y, 64, 64, .2); }
      // 구슬
      const some = w.n <= 14, top = order.slice(0, 3); for (const i of [...order].reverse()) {
        const [x, y] = at(i), yy = y + Y; if (yy < TOP - 20 || yy > 380) continue; const no = who[i], fast = Math.abs(s.vx[i]), mine = i === me, gone = no && !A.players().includes(no), k = R / 12; c.save(); if (gone) c.globalAlpha *= .55;
        if (no) K.person(c, A.look(no), X + x, yy + 10.5 * k, s.done[i] ? 6 + Math.floor(t / 190 + i) % 2 : n < 1 ? Math.floor(t / 280 + i) % 4 : s.vy[i] > 170 ? 19 : fast > 24 ? 8 + Math.floor(s.x[i] / 7 + 900) % 6 : Math.floor(t / 280 + i) % 4, .4 * k, { dir: s.vx[i] < 0 ? -1 : 1 }); else K.ragFace(c, X + x, yy, 17 * k);
        K.put(c, 'orb', 0, X + x, yy, 64, 64, R / 59); if (mine) { c.strokeStyle = C.mint; c.lineWidth = 2; c.beginPath(); c.arc(X + x, yy, R + 1.6, 0, 7); c.stroke(); } if (some || mine || !no || top.includes(i)) K.text(c, mine && no ? '나' : name(i), X + x, yy - R - 4, mine ? 10 : 8, mine ? C.mint : C.ivory, 'center', .34); c.restore(); if (no) K.says(c, A, no, X + x, yy - R - 12);
      }
      // 바람: 손으로 그린 구름 조각이 부는 쪽으로 지나간다
      winds = winds.filter(o => t - o.at < 1100); for (const o of winds) { const u = (t - o.at) / 1100, a = Math.min(1, u * 6, (1 - u) * 4); for (let q = 0; q < 6; q++) { const v = clamp(u * 1.5 - q * .08, 0, 1), xx = X + (o.d > 0 ? v * (WIDE + 160) - 80 : WIDE + 80 - v * (WIDE + 160)); K.put(c, 'cloud', q % 2 ? 0 : 3, xx, TOP + 34 + q * 53, 120, 56, .4 + q % 3 * .08, { alpha: a * .8, flip: o.d < 0 }); } K.text(c, A.name(o.no) + ' 님의 바람', X + WIDE / 2, TOP + 26, 13, C.mint, 'center', .34); }
      c.restore(); stick(c, 0, X - 5, TOP + 2, X - 5, 372, 4.6); stick(c, 0, X + WIDE + 5, TOP + 2, X + WIDE + 5, 372, 4.6);
      // 오른쪽: 차례와 내 구슬
      const rows = order.map((i, q) => ({ no: who[i], text: s.done[i] ? (s.done[i] / HZ).toFixed(1) + '초' : Math.floor(clamp(s.y[i] / w.end, 0, .99) * 100) + '%', dim: !s.done[i] && !!closed, rank: q + 1 })); K.ranks(c, A, 418, 28, 212, me >= 0 ? 276 : 326, rows, { title: '지금 차례', step: 20 });
      if (plays() && !s.done[me] && !closed && A.P.over && A.P.x > X && A.P.x < X + WIDE && A.P.y > TOP) A.ui.cursor = 'pointer';
      if (me >= 0) { const wait = clamp((n - hopAt) / REST, 0, 1), done = s.done[me]; K.plate(c, 418, 308, 212, 46, 'rgba(12,16,36,.8)', 8); if (done) K.text(c, order.indexOf(me) + 1 + '등으로 도착!', 524, 337, 16, C.amber, 'center', .25); else { K.text(c, wait < 1 ? '다시 튀기까지' : '누른 쪽으로 통 튀어요', 524, 326, 12, wait < 1 ? C.soft : C.mint, 'center', .2); K.plate(c, 432, 335, 184, 9, '#2a3560', 4.5); if (wait > .05) K.plate(c, 432, 335, 184 * wait, 9, wait < 1 ? '#7d8fc0' : '#8fe3c4', 4.5); } }
      const goal = order.filter(i => s.done[i]).length; if (goal > went) { went = goal; if (goal === 1) A.sfx('cheer', .8); else if (me >= 0 && s.done[me] && order[goal - 1] === me) A.sfx('flag', .7); }
      if (closed && last) K.text(c, '마지막은 ' + name(order[order.length - 1]) + (who[order[order.length - 1]] ? ' 님' : ''), X + WIDE / 2, 78, 20, C.amber, 'center', .32);
    },
    result() { const list = w ? w.order() : [], row = i => [who[i], w.s.done[i] ? (w.s.done[i] / HZ).toFixed(1) + '초' : '도착 못 함'], tail = list[list.length - 1]; return { title: !list.length ? '끝' : last ? '마지막은 ' + name(tail) + (who[tail] ? ' 님' : '') : M.first(A, who[list[0]]), list: list.filter(i => !who[i] || A.players().includes(who[i])).map(row) }; },
  };
}
M.GAMES.marble = { art: ['bar', 'pegs', 'orb', 'rag'], make };
})();
