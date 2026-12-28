/* 암산 대결. 계산 문제의 답을 네 개 가운데에서 고른다. 맞힐수록 문제가 어려워지고, 틀리면 잠깐 쉰다. 시간 안에 가장 많이 맞힌 사람이 이긴다. 문제는 씨앗으로 만들어 모두 같다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const REST = 1600, MOST = 99, BOX = [[60, 198], [254, 198], [60, 268], [254, 268]], BW = 182, BH = 60;
function ask(seed, k) {
  const r = K.rng(seed + k * 773 + 11), up = (a, b) => a + r.int(b - a + 1), kind = k < 4 ? 0 : k < 8 ? r.int(2) : k < 13 ? r.pick([1, 2, 2]) : k < 20 ? r.pick([2, 3, 4]) : r.pick([3, 4, 5, 6]); let text = '', v = 0;
  if (kind === 0) { const a = up(2, 9), b = up(2, 9); text = a + ' + ' + b; v = a + b; } else if (kind === 1) { const a = up(11, 29), b = up(2, 9); if (r() < .5) { text = a + ' + ' + b; v = a + b; } else { text = a + ' - ' + b; v = a - b; } } else if (kind === 2) { const a = up(2, 9), b = up(3, 9); text = a + ' × ' + b; v = a * b; }
  else if (kind === 3) { const a = up(14, 68), b = up(13, 31); text = a + ' + ' + b; v = a + b; } else if (kind === 4) { const a = up(41, 95), b = up(12, 38); text = a + ' - ' + b; v = a - b; } else if (kind === 5) { const a = up(3, 9), b = up(4, 9), d = up(2, 9); text = a + ' × ' + b + ' + ' + d; v = a * b + d; } else { const a = up(12, 19), b = up(3, 6); text = a + ' × ' + b; v = a * b; }
  const all = [v], near = r.mix([1, -1, 2, -2, 10, -10, 3, -3]); for (const d of near) if (all.length < 4 && v + d > 0) all.push(v + d); return { text, v, all: r.mix(all) };
}
function make(A) {
  const total = A.o.time * 1000, R = K.race(A, { most: MOST, unit: '점', board: () => k }); let k = 0, q = ask(A.seed, 0), cold = 0, bad = -1, good = null, seen = 0, done = false; const plays = () => A.play && !done;
  function choose(i) { if (!plays() || now() < cold || q.all[i] === undefined) return; if (q.all[i] !== q.v) { bad = i; cold = now() + REST; A.sfx('wrong', .6); return; } good = { at: now(), text: q.text + ' = ' + q.v }; bad = -1; R.add(1); k++; A.sfx('correct', .6); if (k >= MOST) { done = true; R.finish(); return; } q = ask(A.seed, k); }
  return {
    start() { R.start(); }, tick(T) { R.tick(); if (plays() && T >= total) { done = true; R.finish(); } },
    key(code, on, again) { const n = /^(?:Digit|Numpad)([1-4])$/.exec(code); if (!n) return false; if (on && !again) choose(n[1] - 1); return true; },
    draw(c, T) {
      const t = now(), mine = plays(), g = mine || A.host ? q : ask(A.seed, clamp(seen, 0, MOST - 1)), wait = mine && t < cold; K.back(c, 'bg_board'); K.plate(c, 60, 62, 376, 116, '#fffaf0', 14); K.text(c, g.text + ' = ?', 248, 137, g.text.length > 9 ? 42 : 52, '#27305c', 'center', 0); if (good && t - good.at < 700) K.text(c, good.text, 248, 56, 13, C.mint, 'center', .24);
      g.all.forEach((v, i) => { const [x, y] = BOX[i]; if (mine) A.ui.button('c' + i, String(v), x, y, BW, BH, () => choose(i), { size: 27, off: wait, color: wait && bad === i ? '#a53843' : undefined }); else { K.plate(c, x, y, BW, BH, 'rgba(38,50,95,.95)', 10); K.text(c, String(v), x + BW / 2, y + 40, 27, C.soft, 'center', .2); } if (mine) K.text(c, String(i + 1), x + 12, y + 17, 10, C.dim, 'left', .2); });
      K.strip(c, A, '암산 대결' + (mine || A.host ? ' · ' + (k + 1) + '번째' : ''), total - T, total); K.text(c, wait ? '틀렸어요. 잠깐 쉬어요' : mine ? '답을 고르세요. 숫자 키 1부터 4로도 골라요' : A.play ? '다른 사람을 기다리고 있어요' : '라그가 푸는 문제예요', 248, 349, 11.4, wait ? C.red : C.ivory, 'center', .24); K.ranks(c, A, 500, 28, 134, 328, R.rows(), { title: '맞힌 수' });
    },
    hear: (no, a) => R.hear(no, a), fast(d) { R.fast(d); if (d.b !== undefined) seen = d.b; }, left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done), get over() { return R.over; },
    result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.calc = { art: ['rag'], make };
})();
