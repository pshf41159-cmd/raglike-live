/* 사과 게임. 17x10으로 놓인 사과를 끌어서 묶는다. 묶은 숫자의 합이 10이면 사라지고, 사라진 수만큼 점수를 얻는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const COLS = 17, ROWS = 10, S = 30, X = 5, Y = 43;
const spot = i => [X + (i % COLS + .5) * S, Y + (Math.floor(i / COLS) + .5) * S];
// 1~9를 고르게 섞고, 모두 더하면 10으로 나누어떨어지게 맞춘다
function deal(seed) {
  const rnd = K.rng(seed), all = Array.from({ length: COLS * ROWS }, () => 1 + rnd.int(9)); let rest = all.reduce((a, b) => a + b, 0) % 10;
  while (rest) { const i = rnd.int(all.length); if (all[i] > 1) { all[i]--; rest--; } }
  return all;
}
function make(A) {
  const mine = deal(A.seed), rag = mine.slice(), total = A.o.time * 1000, R = K.race(A, { most: COLS * ROWS, unit: '점', board: () => K.pack(mine.map(v => v > 0)) });
  let from = null, to = null, done = false, cracks = [];
  const shown = () => (A.play && !done || A.host ? mine : rag);
  const inside = () => { if (!from) return []; const x0 = Math.min(from[0], to[0]), x1 = Math.max(from[0], to[0]), y0 = Math.min(from[1], to[1]), y1 = Math.max(from[1], to[1]); return mine.map((v, i) => i).filter(i => { const [x, y] = spot(i); return mine[i] > 0 && x >= x0 && x <= x1 && y >= y0 && y <= y1; }); };
  const crack = list => { for (const i of list) cracks.push({ i, at: now() }); if (cracks.length > 60) cracks.splice(0, cracks.length - 60); };
  return {
    start() { R.start(); },
    tick(t) { if (A.play && !done && t >= total) { done = true; from = null; R.finish(); A.sfx('finish', .6); } R.tick(); },
    down(x, y) { if (A.play && !done) { from = [x, y]; to = [x, y]; } }, move(x, y) { if (from) to = [clamp(x, 0, 520), clamp(y, 24, 356)]; },
    up() {
      const list = inside(), sum = list.reduce((n, i) => n + mine[i], 0), end = to; from = null;
      if (done || sum !== 10) { if (sum > 0 && !done) A.sfx('move', .7); return; }
      for (const i of list) mine[i] = 0;
      crack(list); for (const i of list) A.spark.pop(...spot(i), 44); R.add(list.length); A.spark.word(clamp(end[0], 30, 500), end[1] - 10, '+' + list.length, C.amber, 16); A.sfx('apple');
    },
    release() { from = null; },
    draw(c, t) {
      const board = shown(), list = inside(), sum = list.reduce((n, i) => n + mine[i], 0), held = new Set(list);
      K.back(c, 'bg_board'); K.plate(c, X - 2, Y - 4, COLS * S + 4, ROWS * S + 8, '#1a2145', 8);
      if (from) { const x = Math.min(from[0], to[0]), y = Math.min(from[1], to[1]), w = Math.abs(to[0] - from[0]), h = Math.abs(to[1] - from[1]); c.fillStyle = sum === 10 ? 'rgba(164,218,203,.34)' : 'rgba(255,208,138,.2)'; c.strokeStyle = sum === 10 ? C.mint : C.amber; c.lineWidth = 1.6; c.beginPath(); c.roundRect(x, y, w, h, 5); c.fill(); c.stroke(); }
      board.forEach((v, i) => { if (v > 0) { const [x, y] = spot(i), on = held.has(i); K.cell(c, 'apple', on ? 1 : 0, x - 14.5, y - 15, 29, 29); K.text(c, String(v), x - .5, y + 7.4, 14, '#fff', 'center', .34); } });
      cracks = cracks.filter(o => now() - o.at < 150); for (const o of cracks) { const [x, y] = spot(o.i); K.cell(c, 'apple', 2, x - 17, y - 17, 34, 34); }
      if (from && list.length) K.text(c, String(sum), clamp(to[0] + 16, 20, 500), clamp(to[1] - 10, 46, 350), 20, sum === 10 ? C.mint : sum > 10 ? C.red : C.ivory, 'center', .34);
      K.strip(c, A, board === rag ? '사과 게임 · 라그의 판' : '사과 게임', total - t, total); K.text(c, '숫자의 합이 10이 되게 묶으세요', 260, 37, 9.6, C.soft, 'center', .2);
      K.ranks(c, A, 520, 27, 115, 330, R.rows(), { title: '점수' });
    },
    hear: (no, a) => R.hear(no, a), left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done),
    fast(d) {
      R.fast(d);
      if (!d.b) return;
      const on = K.unpack(d.b, rag.length), gone = []; rag.forEach((v, i) => { if (v > 0 && !on[i]) { rag[i] = 0; gone.push(i); } });
      if (shown() === rag && gone.length < 14) { crack(gone); for (const i of gone) A.spark.pop(...spot(i), 44); }
    },
    get over() { return R.over; },
    result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.apple = { art: ['apple'], make };
})();
