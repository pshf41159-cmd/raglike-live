/* 벽돌 깨기. 판을 좌우로 움직여 공을 튕겨서 벽돌을 깬다. 하트가 그려진 벽돌을 깨면 공이 하나 늘어난다. 공을 모두 놓치면 잠깐 뒤에 새 공이 나온다. 라그와 모두가 같은 벽돌을 받고, 시간 안에 깬 벽돌의 수로 겨룬다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const COLS = 16, ROWS = 8, S = 27, L = 18, RIGHT = 486, TOP = 25, X0 = 36, Y0 = 44, PAD = 334, HALF = 39, BALL = 6.5, STEP = 1 / 240, WAIT = 1100;      // 벽돌의 칸 수와 크기, 벽, 벽돌의 자리, 판의 높이와 너비의 반, 공의 반지름, 셈하는 간격, 새 공을 기다리는 시간
// 판마다의 벽돌 무늬. (x, y)에 놓을 색(tiles의 둘째 줄), 빈칸은 -1
const PLAN = [(x, y) => (y < 6 ? [0, 1, 2, 3, 5, 7][y] : -1), (x, y) => ((x + y) % 2 && y < 8 ? (y + 3) % 9 : -1), (x, y) => (Math.abs(x - 7.5) + Math.abs(y - 3.5) * 1.8 < 7.6 ? (Math.floor(Math.abs(x - 7.5)) + y) % 3 + 5 : -1), (x, y) => (x % 4 !== 3 && y < 7 ? [8, 1, 4, 6][Math.floor(x / 4)] : -1), (x, y) => (y < 7 && (y % 3 !== 2 || x % 5 === 0) ? (x + y * 2) % 10 : -1)];

function make(A) {
  const total = A.o.time * 1000, deal = no => { const r = K.rng(A.seed + no * 4099), f = PLAN[no % PLAN.length], l = Array.from({ length: COLS * ROWS }, (_, i) => f(i % COLS, Math.floor(i / COLS))), at = r.mix(l.map((k, i) => (k < 0 ? -1 : i)).filter(i => i >= 0)); at.slice(0, 5).forEach(i => { l[i] = 20; }); return l; };
  const R = K.race(A, { most: 9999, unit: '개', board: () => [no, K.pack(wall.map(k => k >= 0)), Math.round(x)].join('|') }); let no = 0, wall = deal(0), balls = [], born = [], x = 252, hold = 0, wait = 0, done = false, seen = 0, rag = null, shown = 252, nextAt = 0; const plays = () => A.play && !done;
  const fast = () => Math.min(360, 225 + no * 18), shoot = (list, a, bx, by) => { const v = fast(); list.push({ x: bx, y: by, vx: Math.sin(a) * v, vy: -Math.cos(a) * v }); };      // born 하트에서 나온 공. 공을 다 움직인 뒤에 넣는다
  function smash(i) { const heart = wall[i] === 20, a = X0 + (i % COLS + .5) * S, b = Y0 + (Math.floor(i / COLS) + .5) * S; wall[i] = -1; A.spark.pop(a, b, 36); R.add(1); A.sfx('brick', .5); if (heart && balls.length + born.length < 6) { shoot(born, -.5 + (i % 7) / 7, a, b); A.spark.word(a, b, '공 하나 더!', C.mint, 12); A.sfx('item', .7); } if (!wall.some(k => k >= 0)) { nextAt = now() + 900; A.spark.word(252, 150, '모두 깼어요!', C.amber, 20); A.sfx('cheer', .6); } }
  // 공 하나를 아주 조금 움직인다. 떨어졌으면 참
  function roll(o) {
    o.x += o.vx * STEP; o.y += o.vy * STEP; if (o.x < L + BALL) { o.x = L + BALL; o.vx = Math.abs(o.vx); } if (o.x > RIGHT - BALL) { o.x = RIGHT - BALL; o.vx = -Math.abs(o.vx); } if (o.y < TOP + BALL) { o.y = TOP + BALL; o.vy = Math.abs(o.vy); }
    if (o.vy > 0 && o.y > PAD - BALL && o.y < PAD + 9 && Math.abs(o.x - x) < HALF + BALL) { const a = clamp((o.x - x) / HALF, -1, 1) * 1.05, v = fast(); o.vx = Math.sin(a) * v; o.vy = -Math.cos(a) * v; o.y = PAD - BALL; A.sfx('paddle', .5); }
    const a = Math.floor((o.x - X0) / S), b = Math.floor((o.y - Y0) / S);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const p = a + dx, q = b + dy, i = q * COLS + p; if (p < 0 || q < 0 || p >= COLS || q >= ROWS || wall[i] < 0) continue; const x0 = X0 + p * S, y0 = Y0 + q * S, nx = clamp(o.x, x0, x0 + S), ny = clamp(o.y, y0, y0 + S), ex = o.x - nx, ey = o.y - ny; if (ex * ex + ey * ey > BALL * BALL) continue;
      if (Math.abs(ex) > Math.abs(ey)) { if (o.vx * ex < 0) o.vx = -o.vx; } else if (o.vy * ey < 0) o.vy = -o.vy; else if (!ex && !ey) o.vy = -o.vy; smash(i); return false;
    }
    if (Math.abs(o.vy) < 40) o.vy = o.vy < 0 ? -40 : 40; return o.y > 372;
  }
  return {
    start() { R.start(); seen = now(); wait = now() + 700; },
    tick(T) {
      const t = now(), dt = Math.min(.05, (t - seen) / 1000); seen = t;
      if (plays()) {
        if (hold) x += hold * 430 * dt; x = clamp(x, L + HALF, RIGHT - HALF); if (nextAt) { if (t > nextAt) { nextAt = 0; no++; wall = deal(no); balls = []; wait = t + 700; } } else if (!balls.length && !wait) { wait = t + WAIT; A.sfx('dropoff', .6); } if (wait && t > wait) { wait = 0; shoot(balls, .35 * (no % 2 ? -1 : 1), x, PAD - BALL - 2); A.sfx('paddle', .5); }
        for (let n = Math.round(dt / STEP); n > 0 && !nextAt; n--) { balls = balls.filter(o => !roll(o)); if (born.length) { balls.push(...born); born = []; } } if (T >= total) { done = true; R.finish(); A.sfx('finish', .6); }
      } R.tick();
    },
    move(px) { if (plays()) { x = clamp(px, L + HALF, RIGHT - HALF); hold = 0; } }, down(px) { if (plays()) x = clamp(px, L + HALF, RIGHT - HALF); }, release() { hold = 0; },
    key(code, on) { const d = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[code]; if (!d) return false; if (on) hold = d; else if (hold === d) hold = 0; return true; },
    draw(c, T) {
      const t = now(), own = A.play || A.host, l = own ? wall : rag?.wall || []; if (!own && rag) shown += (rag.x - shown) * .12; const px = own ? x : shown; K.back(c, 'bg_board'); K.plate(c, L - 6, TOP - 4, RIGHT - L + 12, 346, 'rgba(12,16,36,.82)', 9);
      l.forEach((k, i) => { if (k >= 0) K.cell(c, 'tiles', k === 20 ? 4 : 10 + k, X0 + i % COLS * S + .5, Y0 + Math.floor(i / COLS) * S + .5, S - 1, S - 1); }); K.slab(c, 'plat', 0, px - HALF, PAD, HALF * 2, .28); for (const o of balls) K.cell(c, 'stone', 1, o.x - BALL - 1.5, o.y - BALL - 1.5, BALL * 2 + 3, BALL * 2 + 3);
      if (wait && own && !done) K.cell(c, 'stone', 1, x - BALL - 1.5, PAD - BALL * 2 - 4, BALL * 2 + 3, BALL * 2 + 3, { alpha: .5 + Math.sin(t / 90) * .3 }); if (own && !done && T < 5000) K.text(c, A.P.touch ? '손가락을 따라 판이 움직여요' : '마우스나 ← →로 판을 움직여요', 252, 292, 12.4, C.amber, 'center', .25);
      K.strip(c, A, own ? '벽돌 깨기' : '벽돌 깨기 · 라그의 판', total - T, total); if (done) { K.plate(c, 162, 268, 180, 44, 'rgba(12,16,36,.92)', 14); K.text(c, '끝났어요!', 252, 298, 21, C.amber, 'center', .2); } K.ranks(c, A, 500, 28, 134, 328, R.rows(), { title: '깬 벽돌' });
    },
    hear: (n, a) => R.hear(n, a), left: n => R.drop(n), free: n => (A.host ? !!R.all.get(n)?.done : done),
    fast(d) { R.fast(d); if (typeof d.b !== 'string') return; const [k, bits, px] = d.b.split('|'), on = K.unpack(bits || '', COLS * ROWS); if (!(+k >= 0 && +k < 200)) return; const l = deal(+k); rag = { wall: l.map((v, i) => (on[i] ? v : -1)), x: clamp(+px || 252, L + HALF, RIGHT - HALF) }; },
    get over() { return R.over; }, result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.brick = { art: ['tiles', 'stone', 'plat'], make };
})();
