/* 타자 달리기. 화면에 나온 문장을 똑같이 적고 Enter를 누르면 다음 문장이 나온다. 맞게 적은 만큼 앞으로 달리고, 문장을 모두 적으면 결승선에 닿는다.
   점수 하나로 센다: 끝내기 전에는 맞게 적은 글자 수, 끝낸 뒤에는 모든 글자 수에 남은 시간(0.1초)을 더한 값. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K, { TYPING } = M.DATA;
const FROM = 58, TO = 588, TOP = 128, LOW = 218, LANES = 6;
function make(A) {
  const total = M.DATA.GAMES.typing.time(A.o), list = K.rng(A.seed).mix(TYPING.slice()).slice(0, A.o.n), ALL = list.reduce((n, s) => n + s.length, 0), before = i => list.slice(0, i).reduce((n, s) => n + s.length, 0), most = ALL + total / 100;
  const text = s => (s > ALL ? ((total - (s - ALL) * 100) / 1000).toFixed(1) + '초' : Math.floor(s / ALL * 100) + '%'), R = K.race(A, { most, unit: '' }), seen = new Map();       // seen {번호: {x 0~1 보이는 자리, at 마지막으로 나아간 때}}
  let i = 0, typed = '', done = false, field = null, keyAt = 0, last = now();
  const same = () => { const s = list[i] || ''; let n = 0; while (n < typed.length && n < s.length && typed[n] === s[n]) n++; return n; }, close = () => { if (field) { field = null; A.field(null); } };
  function live(s) { typed = String(s).normalize('NFC'); if (now() - keyAt > 55) { keyAt = now(); A.sfx('typekey', .4); } const n = before(i) + same(); if (!done && n > R.mine.s) R.add(n - R.mine.s); }
  function enter() {
    if (done || !field) return; typed = field.text.normalize('NFC').replace(/\s+$/, ''); if (!typed) return; if (typed !== list[i]) { A.sfx('wrong', .5); A.spark.word(320, 262, '틀린 글자가 있어요', C.red, 15); return; }
    live(typed); i++; typed = ''; field.text = ''; if (i < list.length) { A.sfx('correct', .7); return; } done = true; R.add(1 + Math.max(1, Math.floor((total - A.t()) / 100))); R.finish(); close(); A.sfx('win', .8);
  }
  return {
    start() { R.start(); if (A.play) field = A.field({ x: 70, y: 311, w: 410, h: 33, hint: '위 문장을 똑같이 적고 Enter', max: 40, size: 16, keep: true, live }, enter); }, stop: close,
    tick(t) { if (A.play && !done && t >= total) { done = true; R.finish(); close(); A.sfx('finish', .6); } R.tick(); },
    draw(c, T) {
      const t = now(), dt = Math.min(100, t - last); last = t; K.back(c, 'bg_yard');
      // 달리는 길
      const all = [...R.all].sort((a, b) => a[0] - b[0]), lanes = Math.min(LANES, Math.max(1, all.length)), gap = (LOW - TOP) / LANES, first = (TOP + LOW) / 2 - (lanes - 1) * gap / 2; c.fillStyle = 'rgba(16,22,46,.14)'; c.fillRect(FROM - 30, first - 14, TO - FROM + 62, (lanes - 1) * gap + 24); for (let q = 0; q < 2; q++) for (let y = 0; y * 6 < (lanes - 1) * gap + 24; y++) { c.fillStyle = (q + y) % 2 ? '#fffdf6' : '#23262f'; c.fillRect(TO + 12 + q * 6, first - 14 + y * 6, 6, Math.min(6, (lanes - 1) * gap + 24 - y * 6)); }
      all.map(([no, o], j) => { let v = seen.get(no); const want = Math.min(1, o.s / ALL); if (!v) seen.set(no, v = { x: want, at: -1e9 }); if (want - v.x > .002) v.at = t; v.x += (want - v.x) * (1 - Math.exp(-dt / 260)); return { no, o, v, lane: j % lanes }; }).sort((a, b) => a.lane - b.lane || (a.no === A.me) - (b.no === A.me)).forEach(({ no, o, v, lane }) => {
        const x = FROM + (TO - FROM) * v.x, y = first + lane * gap + 6, go = t - v.at < 380, end = o.s > ALL; K.body(c, A, no, x, y, { cell: end ? 6 + Math.floor(t / 170) % 2 : go ? 8 + Math.floor(t / 70) % 6 : Math.floor(t / 280 + no) % 4, rag: end ? ['rag', 8] : go ? K.stroll(1, 0, t).rag : ['rag', 4], k: .74, dir: 1, name: true }); if (!A.play || no !== A.me) K.says(c, A, no, x, y - 44);
      });
      K.strip(c, A, '타자 달리기', total - T, total); const s = list[i] || '';
      if (!A.play || done) { K.ranks(c, A, 190, 236, 260, 118, R.rows().map(r => ({ ...r, text: text(R.all.get(r.no).s) })), { title: done && R.mine.s > ALL ? '끝냈어요! ' + text(R.mine.s) : '순위' }); return; }
      K.panel(c, 26, 230, 588, 126); K.text(c, '문장 ' + (i + 1) + ' / ' + list.length, 48, 254, 11, C.mint, 'left', .2); if (list[i + 1]) K.text(c, '다음: ' + list[i + 1], 592, 254, 10.4, C.dim, 'right', .2);
      const size = 21, font = window.PARTY_PAINT.font(size); c.font = font; const x0 = 320 - c.measureText(s).width / 2; let from = 0;
      // 맞은 글자는 초록, 틀린 글자는 빨강. 지금 쓰고 있는 마지막 글자는 아직 덜 맺혔을 수 있으니 노랑
      const tone = j => (j >= typed.length ? C.ivory : typed[j] === s[j] ? C.green : j === typed.length - 1 ? C.amber : C.red);
      while (from < s.length) { let to = from + 1; while (to < s.length && tone(to) === tone(from)) to++; c.font = font; const x = x0 + c.measureText(s.slice(0, from)).width, w = c.measureText(s.slice(from, to)).width; K.text(c, s.slice(from, to), x, 290, size, tone(from), 'left', .2); if (tone(from) === C.red) { c.fillStyle = C.red; c.fillRect(x, 295, w, 2.4); } from = to; }
      if (typed.length < s.length) { c.font = font; const x = x0 + c.measureText(s.slice(0, typed.length)).width, w = c.measureText(s[typed.length]).width; c.fillStyle = C.amber; c.fillRect(x, 296, Math.max(5, w), 2.4); }
      A.ui.main('ok', '확인', 494, 312, 84, 31, enter, { size: 14 });
    },
    hear: (no, a) => R.hear(no, a), left(no) { R.drop(no); seen.delete(no); }, fast: d => R.fast(d), free: no => (A.host ? !!R.all.get(no)?.done : done), get over() { return R.over; },
    result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, text(R.all.get(r.no).s)]) }; },
  };
}
M.GAMES.typing = { art: ['rag', 'rag4'], make };
})();
