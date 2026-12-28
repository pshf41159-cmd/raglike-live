/* 업 다운. 라그 화면이 1부터 100 사이의 수를 하나 숨긴다. 누구든 아무 때나 수를 하나 눌러 본다. 틀리면 숨은 수가 그보다 큰지(업) 작은지(다운) 모두에게 알려 주고, 누른 사람은 잠깐 쉰다.
   먼저 맞힌 사람이 1점을 얻는다. 맞았는지는 라그 화면이 정한다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const TOP = 100, X = 14, Y = 58, CW = 47.4, CH = 27, REST = 3000, ROUND = 45000, SHOW = 3800, LEAD = 1200;      // 칸의 크기, 틀린 뒤 쉬는 시간, 한 판의 시간

function make(A) {
  let i = -1, ph = '', open = 0, until = 0, lo = 0, hi = TOP + 1, secret = 0, answer = 0, winner = -1, tries = 0, done = false, cold = 0; const score = new Map([[0, 0]]), marks = new Map(), last = new Map();      // lo와 hi 사이에 있다(둘은 빼고). marks {수: {no 누가, up, at}}
  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) { i++; if (i >= A.o.n || !A.players().length) { done = true; return; } secret = 1 + Math.floor(Math.random() * TOP); lo = 0; hi = TOP + 1; answer = 0; winner = -1; tries = 0; marks.clear(); last.clear(); cold = 0; ph = 'ask'; open = Math.round(T + LEAD); until = open + ROUND; A.loud('ready', .7); A.dirty(); }
  function show(T, no) { ph = 'show'; winner = no; answer = secret; until = Math.round(T + SHOW); if (no >= 0) score.set(no, (score.get(no) || 0) + 1); A.loud(no >= 0 ? 'win' : 'finish', .7); A.dirty(); }
  function guess(no, n, T) {
    if (ph !== 'ask' || !Number.isInteger(n) || n < 1 || n > TOP) return; if (!(n > lo && n < hi) || T - (last.get(no) ?? -1e9) < REST - 600) { if (no) A.tell(no, { r: 1 }); return; } last.set(no, T); tries++;
    if (n === secret) { show(T, no); return; } const up = n < secret; if (up) lo = n; else hi = n; marks.set(n, { no, up, at: now() }); A.sfx(up ? 'pop_up' : 'tile', .5); A.dirty();
  }
  const can = () => ph === 'ask' && A.play && A.t() >= open && now() >= cold; function press(n) { if (!can() || !(n > lo && n < hi)) return; cold = now() + REST; if (A.host) guess(0, n, A.t()); else { A.send('g', i, n); A.sfx('move', .6); } }
  const spot = n => [X + (n - 1) % 10 * CW, Y + Math.floor((n - 1) / 10) * CH];
  return {
    free: () => false, start() { if (A.host) next(A.t()); }, tick(T) { if (!A.host || done || !ph) return; if (ph === 'ask' && T > until) show(T, -1); else if (ph === 'show' && T > until) next(T); },
    hear(no, [k, n, v]) { if (k === 'g' && n === i) guess(no, v, A.t()); }, told(d) { if (d.r) cold = 0; }, left(no) { score.delete(no); last.delete(no); },
    state: () => ({ i, p: ph, o: open, u: Math.round(until), l: lo, h: hi, a: ph === 'show' ? answer : 0, w: winner, n: tries, m: [...marks].slice(-14).map(([n, o]) => [n, o.no, o.up ? 1 : 0]), s: [...score] }),
    ...(A.host ? {} : { state(d) {
      if (d.i !== i) { marks.clear(); cold = 0; } i = d.i; ph = d.p; open = d.o; until = d.u; lo = d.l; hi = d.h; answer = d.a; winner = d.w; tries = d.n; score.clear(); for (const [no, n] of d.s || []) score.set(no, n);
      for (const [n, no, up] of d.m || []) if (!marks.has(n)) { marks.set(n, { no, up: !!up, at: now() }); A.sfx(up ? 'pop_up' : 'tile', .35); }
    } }),
    draw(c, T) {
      const t = now(), end = ph === 'show', ready = can(); K.back(c, 'bg_board'); K.strip(c, A, '업 다운 ' + clamp(i + 1, 1, A.o.n) + ' / ' + A.o.n, ph === 'ask' ? until - T : undefined, ROUND, {}); K.plate(c, X - 6, 28, 486, 306, 'rgba(12,16,36,.86)', 12);
      const small = lo + 1, big = hi - 1; K.text(c, end ? '정답은 ' + answer + '!' : small === big ? small + '밖에 안 남았어요!' : '숨은 수는 ' + small + '부터 ' + big + ' 사이에 있어요', 250, 48, 15, C.amber, 'center', .2);
      for (let n = 1; n <= TOP; n++) {
        const [x, y] = spot(n), live = !end && n > lo && n < hi, hit = end && n === answer, m = marks.get(n), over = live && ready && A.ui.spot('n' + n, x, y, CW - 2, CH - 2, () => press(n));
        K.plate(c, x, y, CW - 2.4, CH - 2.4, hit ? '#ffd08a' : over ? '#a4dacb' : live ? '#33448c' : 'rgba(30,38,72,.55)', 6); if (m) { const fresh = t - m.at < 1800; K.face(c, A, m.no, x + 12, y + CH / 2 - 1, 19); K.text(c, m.up ? '업' : '다운', x + 31, y + 17, fresh ? 12.4 : 10, m.up ? '#ff9d90' : '#8ab8ff', 'center', .2); } else K.text(c, String(n), x + CW / 2 - 1, y + 17.6, hit ? 17 : 13.6, hit || over ? C.ink : live ? C.ivory : 'rgba(150,160,200,.45)', 'center', hit || over ? 0 : .2);
      }
      const rest = Math.ceil((cold - t) / 1000); K.text(c, end ? (winner >= 0 ? (winner ? K.short(A.name(winner), 12) + ' 님이' : '라그가') + ' 맞혔어요!' : '시간이 다 됐어요') : T < open ? '새 수를 숨겼어요' : !A.play ? '모두 수를 찾고 있어요' : rest > 0 ? rest + '초 뒤에 다시 누를 수 있어요' : '수를 하나 누르세요', 250, 350, 12.4, end ? C.mint : rest > 0 ? C.soft : C.ivory, 'center', .24);
      if (end && winner >= 0) { const [x, y] = spot(answer), up = y > 200; K.body(c, A, winner, clamp(x + CW / 2, 40, 460), up ? y - 2 : y + CH + 56, { cell: 6 + Math.floor(t / 170) % 2, rag: ['rag', 8], k: winner ? .95 : .74 }); }
      const rows = [0, ...A.players()].map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '점' })); K.ranks(c, A, 500, 28, 134, 328, rows, { title: '점수' });
    },
    get over() { return A.host && done; },
    result() { const rows = [0, ...A.players()].sort((a, b) => (score.get(b) || 0) - (score.get(a) || 0)); return { title: M.first(A, rows[0]), list: rows.map(no => [no, (score.get(no) || 0) + '점']) }; },
  };
}
M.GAMES.updown = { art: ['rag'], make };
})();
