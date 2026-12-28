/* 1부터 50까지. 스물다섯 칸에서 1부터 차례로 누른다. 누른 자리에는 26부터 50 가운데 하나가 나온다. 라그와 모두가 똑같은 판으로 겨루고, 30초 안에 먼저 끝내거나 더 많이 누른 사람이 이긴다.
   점수 하나로 센다: 끝내기 전에는 어디까지 눌렀는지, 끝낸 뒤에는 50에 남은 시간(0.1초)을 더한 값. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now } = K;
const N = 5, S = 62, X = 96, Y = 34, ALL = 50, STOP = 700;
function make(A) {
  const total = M.DATA.GAMES.fifty.time(A.o), rnd = K.rng(A.seed), low = rnd.mix(Array.from({ length: 25 }, (_, i) => i + 1)), high = rnd.mix(Array.from({ length: 25 }, (_, i) => i + 26)), most = ALL + total / 100;
  const text = s => (s > ALL ? ((total - (s - ALL) * 100) / 1000).toFixed(1) + '초' : s + '까지'), R = K.race(A, { most, unit: '' });
  let at = 0, done = false, stop = 0, wrong = -1, taps = [];                    // at 어디까지 눌렀는가
  const plays = () => A.play && !done, seen = () => (A.play || A.host ? at : Math.min(ALL, R.all.get(0)?.s || 0));
  // 어디까지 눌렀는지만 알면 칸마다 무슨 숫자가 있는지 정해진다
  const face = (i, k) => (low[i] > k ? low[i] : high[i] > k ? high[i] : 0), spot = i => [X + i % N * S, Y + Math.floor(i / N) * S];
  return {
    start() { R.start(); },
    tick(t) { if (A.play && !done && t >= total) { done = true; R.finish(); A.sfx('finish', .6); } R.tick(); },
    down(x, y) {
      const a = Math.floor((x - X) / S), b = Math.floor((y - Y) / S), i = b * N + a; if (!plays() || now() < stop || a < 0 || a >= N || b < 0 || b >= N) return; const n = face(i, at); if (!n) return;
      if (n !== at + 1) { stop = now() + STOP; wrong = i; A.sfx('wrong', .6); return; }
      at = n; taps.push({ i, at: now() }); if (taps.length > 12) taps.shift(); A.sfx('tile', .55);
      if (at < ALL) { R.add(1); return; } done = true; R.add(1 + Math.max(1, Math.floor((total - A.t()) / 100))); R.finish(); A.sfx('win', .8); A.spark.word(X + S * 2.5, Y + S * 2.5, '끝!', C.amber, 40);
    },
    draw(c, t) {
      const k = seen(), still = now() < stop && plays(); K.back(c, 'bg_board'); K.plate(c, X - 5, Y - 5, N * S + 10, N * S + 10, '#1a2145', 9);
      for (let i = 0; i < N * N; i++) {
        const n = face(i, k), [x, y] = spot(i); if (!n) continue; const hot = plays() && A.P.over && A.P.x > x && A.P.x < x + S && A.P.y > y && A.P.y < y + S; if (hot) A.ui.cursor = 'pointer';
        K.plate(c, x + 2, y + 2, S - 4, S - 4, still && i === wrong ? '#a53843' : n > 25 ? (hot ? '#4f93d8' : '#3f78bd') : hot ? '#46599c' : '#2f3f7a', 9); K.text(c, String(n), x + S / 2, y + S / 2 + 9.5, 26, '#fffdf6', 'center', .18);
      }
      taps = taps.filter(o => now() - o.at < 180); for (const o of taps) { const [x, y] = spot(o.i), g = (now() - o.at) / 180; c.strokeStyle = 'rgba(164,218,203,' + (1 - g) + ')'; c.lineWidth = 3; c.beginPath(); c.roundRect(x + 2 - g * 4, y + 2 - g * 4, S - 4 + g * 8, S - 4 + g * 8, 10); c.stroke(); }
      K.panel(c, 10, 60, 78, 104); K.text(c, k < ALL ? '다음 숫자' : '끝냈어요', 49, 86, 10.4, C.soft, 'center', .2); K.text(c, k < ALL ? String(k + 1) : '★', 49, 136, 40, C.amber, 'center', .2);
      K.strip(c, A, A.play || A.host ? '1부터 50까지' : '1부터 50까지 · 라그의 판', total - t, total); if (still) K.text(c, '잠깐 멈춤', 49, 186, 12, C.red, 'center', .25);
      K.ranks(c, A, 418, 28, 214, 328, R.rows().map(r => ({ ...r, text: text(R.all.get(r.no).s) })), { title: '순위' });
    },
    hear: (no, a) => R.hear(no, a), left: no => R.drop(no), fast: d => R.fast(d), free: no => (A.host ? !!R.all.get(no)?.done : done), get over() { return R.over; },
    result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, text(R.all.get(r.no).s)]) }; },
  };
}
M.GAMES.fifty = { art: [], make };
})();
