/* 숫자 기억하기. 흩어진 숫자의 자리를 외운 다음 1부터 차례로 누른다. 1을 누르는 순간 나머지 숫자가 가려진다. 맞힐 때마다 숫자가 하나씩 늘고, 세 번 틀리면 끝난다. 가장 많은 숫자를 외운 사람이 이긴다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const COLS = 8, ROWS = 5, S = 57, X = 20, Y = 40, FIRST = 4, LIFE = 3, MOST = 30, SHOW = 1300;      // 처음 나오는 숫자의 수, 기회, 틀린 뒤 답을 보여 주는 시간
function make(A) {
  const total = M.DATA.GAMES.chimp.time(A.o), R = K.race(A, { most: MOST, unit: '개' }); let n = FIRST, turn = 0, spots = [], hit = 0, life = LIFE, show = 0, won = 0, done = false; const plays = () => A.play && !done;
  const deal = () => { spots = K.rng(A.seed + turn++ * 389 + n * 17).mix(Array.from({ length: COLS * ROWS }, (_, i) => i)).slice(0, n); hit = 0; show = won = 0; }, end = () => { done = true; R.finish(); A.sfx('finish', .5); }; deal();
  return {
    start() { R.start(); }, tick(T) { R.tick(); if (!plays()) return; if (T >= total) { end(); return; } const t = now(); if (show && t > show) { if (life < 1) end(); else deal(); } if (won && t > won) { n++; deal(); } },
    down(x, y) {
      if (!plays() || show || won) return; const a = Math.floor((x - X) / S), b = Math.floor((y - Y) / S), i = a >= 0 && b >= 0 && a < COLS && b < ROWS ? spots.indexOf(b * COLS + a) : -1; if (i < 0 || i < hit) return;
      if (i !== hit) { life--; show = now() + SHOW; A.sfx('wrong', .7); return; } hit++; A.sfx('tile', .6); if (hit < n) return; won = now() + 620; if (n > R.mine.s) R.add(n - R.mine.s); A.sfx('correct', .8); A.spark.word(X + COLS * S / 2, Y + ROWS * S / 2, n + '개 성공!', C.mint, 22); if (n >= MOST) end();
    },
    draw(c, T) {
      const t = now(), mine = plays(); K.back(c, 'bg_board'); K.plate(c, X - 8, Y - 8, COLS * S + 16, ROWS * S + 16, 'rgba(12,16,36,.9)', 12);
      if (mine) spots.forEach((p, i) => { if (i < hit) return; const x = X + p % COLS * S + 3, y = Y + Math.floor(p / COLS) * S + 3, hide = hit > 0 && !show, over = !show && A.P.over && A.P.x > x && A.P.x < x + S - 6 && A.P.y > y && A.P.y < y + S - 6; if (over) A.ui.cursor = 'pointer'; K.plate(c, x, y, S - 6, S - 6, show ? (i === hit ? '#ff9d90' : '#5a679c') : over ? '#fff' : '#fffaf0', 10); if (!hide) K.text(c, String(i + 1), x + (S - 6) / 2, y + 35, 24, show && i !== hit ? C.ivory : '#27305c', 'center', 0); });
      else K.text(c, A.play ? '끝났어요. ' + R.mine.s + '개까지 외웠어요' : '모두 숫자를 외우고 있어요', X + COLS * S / 2, Y + ROWS * S / 2 + 6, 18, C.ivory, 'center', .22);
      K.strip(c, A, '숫자 기억하기' + (mine ? ' · ' + n + '개' : ''), total - T, total); if (mine) { K.text(c, '남은 기회', 30, 351, 10.6, C.soft, 'left', .2); for (let q = 0; q < LIFE; q++) K.plate(c, 82 + q * 15, 342, 11, 11, q < life ? '#8fe3c4' : 'rgba(12,16,36,.6)', 5.5); K.text(c, show ? '틀렸어요. 여기가 ' + (hit + 1) + '번이었어요' : hit ? '남은 숫자를 차례로 누르세요' : '자리를 외우고 1부터 누르세요', 290, 351, 11.6, show ? C.red : hit ? C.ivory : C.amber, 'center', .24); }
      K.ranks(c, A, 500, 28, 134, 328, R.rows(), { title: '외운 수' });
    },
    hear: (no, a) => R.hear(no, a), fast: d => R.fast(d), left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done), get over() { return R.over; },
    result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.chimp = { art: ['rag'], make };
})();
