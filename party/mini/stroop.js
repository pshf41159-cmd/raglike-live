/* 글자 색 맞히기. "빨강"이라는 글자가 파란색으로 적혀 있으면 파랑을 누른다. 섞기를 고르면 가끔 색 대신 뜻을 묻는다. 틀리면 잠깐 누를 수 없다. 시간 안에 많이 맞힌 사람이 이긴다. 저마다 제 화면에서 풀고 점수만 견준다. 문제의 차례는 모두 같다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const INK = [['빨강', '#ff5f5a'], ['노랑', '#ffd94d'], ['초록', '#57cf6d'], ['파랑', '#55a2ff'], ['보라', '#bd84ff']], LOCK = 1100, X = 250;

function make(A) {
  const total = A.o.time * 1000, R = K.race(A, { most: 999, unit: '점' }), mix = A.o.mode === 'mix'; let n = 0, row = 0, done = false, lockAt = -1e9, hitAt = -1e9, bad = -1, best = 0;
  // k번째 문제 {w 글자, c 색, ask 'ink' 색 또는 'word' 뜻}. 같은 문제가 이어지지 않는다
  const quiz = k => { const r = K.rng(A.seed + k * 6151), w = r.int(5), c = r() < .82 ? (w + 1 + r.int(4)) % 5 : w; return { w, c, ask: mix && r() < .42 ? 'word' : 'ink' }; }, plays = () => A.play && !done && A.t() > 0 && A.t() < total;
  function press(i) { if (!plays() || now() - lockAt < LOCK) return; const q = quiz(n); if ((q.ask === 'ink' ? q.c : q.w) === i) { row++; best = Math.max(best, row); R.add(1); n++; hitAt = now(); bad = -1; A.sfx('mark', .55); if (row % 10 === 0) { A.spark.word(X, 92, row + '개 연속!', C.mint, 18); A.sfx('cheer', .5); } } else { row = 0; bad = i; lockAt = now(); A.sfx('wrong', .6); } }
  return {
    start() { R.start(); }, tick(T) { if (A.play && !done && T >= total) { done = true; R.finish(); A.sfx('finish', .6); } R.tick(); },
    key(code, on, again) { const k = /^(?:Digit|Numpad)([1-5])$/.exec(code); if (!k) return false; if (on && !again) press(k[1] - 1); return true; },
    draw(c, T) {
      const t = now(), q = quiz(n), locked = t - lockAt < LOCK, ink = q.ask === 'ink', pop = Math.min(1, (t - hitAt) / 110); K.back(c, 'bg_board'); K.strip(c, A, '글자 색 맞히기', total - T, total); K.panel(c, 34, 36, 432, 158);
      if (A.play && !done) {
        const w = mix ? 176 : 300; K.plate(c, X - w / 2, 48, w, 28, ink ? '#a4dacb' : '#ffd08a', 14); K.text(c, mix ? (ink ? '글자의 색은?' : '글자의 뜻은?') : '글자가 칠해진 색을 누르세요', X, 67.4, 15, C.ink, 'center', 0);
        K.text(c, INK[q.w][0], X + (locked ? Math.sin(t / 18) * 4 : 0), 160, 66 * (.8 + pop * .2), INK[q.c][1], 'center', .12);
        INK.forEach(([name], i) => { const x = 34 + i * 87.5, over = A.ui.spot('ink' + i, x, 206, 82, 48, () => press(i)); K.plate(c, x, 206, 82, 48, locked && bad === i ? '#a2384a' : over ? '#3a4a86' : '#26315f', 11); K.text(c, name, x + 41, 237, 19, locked ? C.dim : C.ivory, 'center', .2); K.text(c, String(i + 1), x + 12, 220, 9.6, C.dim, 'center', .2); });
      } else { K.text(c, done ? '끝났어요!' : '모두 풀고 있어요', X, 112, 25, C.amber, 'center', .2); if (done && best > 2) K.text(c, '가장 길게 이어서 ' + best + '개를 맞혔어요', X, 148, 14, C.ivory, 'center', .2); }
      K.rag(c, locked ? 9 : t - hitAt < 420 ? 8 : 11, 70, 356, .34); K.plate(c, 128, 276, 244, 62, 'rgba(12,16,36,.8)', 12); K.text(c, '내 점수', 160, 312, 12, C.soft, 'center', .2); K.text(c, A.play ? R.mine.s + '점' : '-', 236, 319, 30, C.mint, 'center', .2); K.text(c, row > 1 ? row + '개 연속' : '', 332, 312, 13, C.amber, 'center', .2); if (A.me) K.person(c, A.look(A.me), 432, 354, locked ? 38 : t - hitAt < 420 ? 6 : Math.floor(t / 280) % 4, 1.2, { dir: -1 });
      K.ranks(c, A, 484, 28, 148, 328, R.rows(), { title: '점수' });
    },
    hear: (no, a) => R.hear(no, a), fast: d => R.fast(d), left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done), get over() { return R.over; },
    result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.stroop = { art: ['rag'], make };
})();
