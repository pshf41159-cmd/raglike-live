/* 과녁 맞히기. 하나씩 나타나는 과녁을 빨리 누른다. 갈수록 작아진다. 빗나가면 잠깐 누를 수 없다. 정해진 수를 먼저 맞힌 사람이 이긴다. 자리는 씨앗으로 정해 모두 같다.
   점수 하나로 센다: 끝내기 전에는 맞힌 수, 끝낸 뒤에는 거기에 남은 시간(0.1초)을 더한 값. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const BOX = [14, 30, 486, 352], MISS = 450;
function make(A) {
  const n = A.o.n, total = M.DATA.GAMES.aim.time(A.o), text = s => (s > n ? ((total - (s - n) * 100) / 1000).toFixed(1) + '초' : s + ' / ' + n), R = K.race(A, { most: n + total / 100, unit: '', board: () => k }), r = K.rng(A.seed ^ 0x3a1), list = []; let k = 0, bornAt = 0, cold = 0, miss = 0, seen = 0, done = false; const plays = () => A.play && !done;
  for (let i = 0; i < n; i++) { const R0 = 34 - 17 * i / n; let x, y; do { x = BOX[0] + R0 + r() * (BOX[2] - BOX[0] - R0 * 2); y = BOX[1] + R0 + r() * (BOX[3] - BOX[1] - R0 * 2); } while (i && Math.hypot(x - list[i - 1].x, y - list[i - 1].y) < 110); list.push({ x, y, r: R0 }); }
  return {
    start() { R.start(); bornAt = now(); }, tick(T) { R.tick(); if (plays() && T >= total) { done = true; R.finish(); } },
    down(x, y) {
      if (!plays() || now() < cold || x > 492 || y < 26) return; const o = list[k]; if (Math.hypot(x - o.x, y - o.y) > o.r + (A.P.touch ? 9 : 1)) { miss++; cold = now() + MISS; A.sfx('wrong', .35); return; }
      A.spark.pop(o.x, o.y, o.r * 2.4); A.sfx('pop_up', .6); k++; bornAt = now(); if (k < n) { R.add(1); return; } done = true; R.add(1 + Math.max(1, Math.floor((total - A.t()) / 100))); R.finish(); A.sfx('win', .8);
    },
    draw(c, T) {
      const t = now(), mine = plays(), i = mine || A.host ? k : clamp(seen, 0, n - 1), o = list[i], z = mine ? clamp((t - bornAt) / 110, .3, 1) : 1; K.back(c, 'bg_yard'); K.plate(c, BOX[0] - 6, BOX[1] - 4, BOX[2] - BOX[0] + 12, BOX[3] - BOX[1] + 8, 'rgba(12,16,36,.42)', 12);
      if (o && !(A.host && done)) K.cell(c, 'target', 0, o.x - o.r * z, o.y - o.r * z, o.r * 2 * z, o.r * 2 * z, { alpha: mine && t < cold ? .5 : 1 }); if (mine) A.ui.cursor = 'crosshair';
      if (!mine) { K.plate(c, 130, 300, 240, 28, 'rgba(12,16,36,.9)', 13); K.text(c, A.play ? '빗나간 횟수 ' + miss + '번' : '라그가 맞히는 과녁이에요', 250, 319, 12.4, C.ivory, 'center', .2); } else if (T < 3000) K.text(c, '과녁이 나오면 바로 누르세요', 250, 344, 13, C.amber, 'center', .3);
      K.strip(c, A, '과녁 맞히기 ' + Math.min(n, i) + ' / ' + n, total - T, total); K.ranks(c, A, 500, 28, 134, 328, R.rows().map(r1 => ({ ...r1, text: text(R.all.get(r1.no).s) })), { title: '순위' });
    },
    hear: (no, a) => R.hear(no, a), fast(d) { R.fast(d); if (d.b !== undefined) seen = d.b; }, left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done), get over() { return R.over; },
    result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(o => [o.no, text(R.all.get(o.no).s)]) }; },
  };
}
M.GAMES.aim = { art: ['target', 'rag'], make };
})();
