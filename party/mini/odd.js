/* 다른 색 찾기. 하나만 색이 조금 다른 칸을 찾아 누른다. 찾을수록 칸이 많아지고 색이 비슷해진다. 시간 안에 가장 많이 찾은 사람이 이긴다. 문제는 씨앗으로 만들어 모두 같다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const SIZE = 304, X = 98, Y = 36, REST = 1600, MOST = 60;                     // 판의 크기와 자리, 틀렸을 때 쉬는 시간
function level(seed, k) {
  const r = K.rng(seed + k * 631 + 7), s = Math.min(9, 2 + Math.floor(Math.sqrt(k * 2.1))), hue = r.int(360), sat = 45 + r.int(35), lit = 42 + r.int(20), d = Math.max(3.4, 21 * .9 ** k) * (r() < .5 ? -1 : 1), color = v => 'hsl(' + hue + ',' + sat + '%,' + v.toFixed(1) + '%)';
  return { s, spot: r.int(s * s), a: color(lit), b: color(lit + d) };
}
function make(A) {
  const total = A.o.time * 1000, R = K.race(A, { most: MOST, unit: '점', board: () => k }); let k = 0, q = level(A.seed, 0), cold = 0, bad = null, seen = 0, okAt = -1e9, done = false; const plays = () => A.play && !done;
  const at = (x, y) => { const w = SIZE / q.s, a = Math.floor((x - X) / w), b = Math.floor((y - Y) / w); return a >= 0 && b >= 0 && a < q.s && b < q.s ? b * q.s + a : -1; };
  return {
    start() { R.start(); }, tick(T) { R.tick(); if (plays() && T >= total) { done = true; R.finish(); } },
    down(x, y) { if (!plays() || now() < cold) return; const i = at(x, y); if (i < 0) return; if (i !== q.spot) { cold = now() + REST; bad = { i, at: now() }; A.sfx('wrong', .6); return; } const w = SIZE / q.s; A.spark.pop(X + (i % q.s + .5) * w, Y + (Math.floor(i / q.s) + .5) * w, Math.min(80, w * 1.1)); R.add(1); k++; okAt = now(); A.sfx('correct', .6); if (k >= MOST) { done = true; R.finish(); return; } q = level(A.seed, k); },
    draw(c, T) {
      const t = now(), mine = plays(), g = mine || A.host ? q : level(A.seed, clamp(seen, 0, MOST - 1)), w = SIZE / g.s, gap = g.s > 6 ? 1.6 : 2.4, over = mine && A.P.over && t >= cold ? at(A.P.x, A.P.y) : -1, grow = mine ? clamp((t - okAt) / 130, .82, 1) : 1; K.back(c, 'bg_board'); K.plate(c, X - 8, Y - 7, SIZE + 16, SIZE + 14, 'rgba(12,16,36,.9)', 12); if (over >= 0) A.ui.cursor = 'pointer';
      for (let i = 0; i < g.s * g.s; i++) { const z = w - gap * 2, x = X + (i % g.s + .5) * w, y = Y + (Math.floor(i / g.s) + .5) * w, m = z * grow * (i === over ? 1.04 : 1), shake = bad?.i === i && t - bad.at < 300 ? Math.sin(t / 16) * 2.4 : 0; K.plate(c, x - m / 2 + shake, y - m / 2, m, m, i === g.spot ? g.b : g.a, Math.min(9, z * .16)); }
      if (mine && t < cold) { K.plate(c, X, Y, SIZE, SIZE, 'rgba(12,16,36,.5)', 9); K.text(c, '잠깐 쉬어요', X + SIZE / 2, Y + SIZE / 2 + 7, 20, C.red, 'center', .24); }
      K.strip(c, A, '다른 색 찾기' + (mine || A.host ? ' · ' + (k + 1) + '번째' : ''), total - T, total); K.text(c, mine ? '색이 다른 칸 하나를 누르세요' : A.play ? '다른 사람을 기다리고 있어요' : '라그가 보는 판이에요', X + SIZE / 2, 356, 11, C.ivory, 'center', .26); K.ranks(c, A, 500, 28, 134, 328, R.rows(), { title: '찾은 수' });
    },
    hear: (no, a) => R.hear(no, a), fast(d) { R.fast(d); if (d.b !== undefined) seen = d.b; }, left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done), get over() { return R.over; },
    result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.odd = { art: ['rag'], make };
})();
