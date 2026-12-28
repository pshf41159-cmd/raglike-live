/* 모두가 한꺼번에 답하는 짧은 놀이의 차례와 채점표. 10초 맞추기, 몇 마리일까, 가장 작은 수, 높을까 낮을까 같은 놀이가 함께 쓴다.
   문제는 씨앗과 몇 번째인지로 화면마다 똑같이 만든다. 문제가 나올 때를 앞서 알리므로 모두가 같은 때에 보고, 답과 걸린 시간은 저마다 제 화면에서 잰다. 채점은 라그 화면이 한다. 시각 T는 놀이가 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const WAIT = 450, PAY = [5, 3, 2];                                            // 늦게 오는 답을 기다리는 시간, 가까운 차례로 받는 점수(그 아래는 1점)
/* G: {name, n 문제 수, lead 문제가 나오기 전의 준비 시간, show 결과를 보여 주는 시간, make(k, 난수) 문제, span(q) 문제가 나온 뒤 답을 받는 시간, ok(v, q) 쓸 수 있는 답인가,
   loose 시간 안에 답을 바꿀 수 있는가, judge([{no, v 답(없으면 null), t 걸린 시간}], q) → Map{번호: 점수}, begin(q) 새 문제가 나올 때, reveal(q) 결과가 나올 때} */
M.rounds = function (A, G) {
  const score = new Map(), everyone = () => [0, ...A.players()]; let i = -1, ph = '', at = 0, until = 0, q = null, mine = null, got = new Map(), res = new Map(), done = false, shownAt = 0, alone = false;                 // alone 라그 혼자 하는 판
  function open(k) { i = k; q = G.make(k, K.rng(A.seed + 977 * (k + 1))); mine = null; got = new Map(); res = new Map(); G.begin?.(q); }
  function next(T) { if (i + 1 >= G.n || i >= 0 && !alone && !A.players().length) { done = true; return; } open(i + 1); ph = 'ask'; at = Math.round(T + G.lead); until = at + Math.round(G.span(q)); A.loud('ready', .6); A.dirty(); }
  function reveal(T) {
    const list = everyone().map(no => ({ no, v: null, t: 0, ...got.get(no) })), pay = G.judge(list, q); res = new Map(list.map(o => [o.no, { v: o.v, t: o.t, p: pay.get(o.no) || 0 }])); for (const [no, o] of res) score.set(no, (score.get(no) || 0) + o.p);
    ph = 'show'; shownAt = T; until = T + G.show; G.reveal?.(q); A.dirty();
  }
  function answer(v, t = A.t() - at) {
    if (ph !== 'ask' || !A.play || mine && (!G.loose || mine.v === v) || A.t() > until + 60) return false; mine = { v, t: Math.round(t) }; const first = !got.has(A.me); got.set(A.me, mine); if (A.host) { if (first) A.say({ a: 0 }); } else A.send('a', i, v, mine.t); return true;
  }
  const R = {
    get i() { return i; }, get ph() { return ph; }, get at() { return at; }, get until() { return until; }, get q() { return q; }, get mine() { return mine; }, get got() { return got; }, get res() { return res; }, get shownAt() { return shownAt; }, score, everyone, answer,
    // 답할 수 있는가. from 문제가 나온 뒤 언제부터
    can: (from = 0) => ph === 'ask' && A.play && (!mine || !!G.loose) && A.t() >= at + from && A.t() <= until,
    // 맞힌 사람은 3점, 가장 빨랐으면 2점, 두 번째면 1점을 더 준다
    quick(list, good) { const pay = new Map(); list.filter(o => o.v !== null && good(o)).sort((a, b) => a.t - b.t).forEach((o, k) => pay.set(o.no, 3 + Math.max(0, 2 - k))); return pay; },
    // 가까운 차례로 5, 3, 2점. 그다음부터는 1점
    near(list, far) { const pay = new Map(), all = list.filter(o => o.v !== null).map(o => [o.no, far(o)]).sort((a, b) => a[1] - b[1]); all.forEach(([no, d], k) => { const same = k && all[k - 1][1] === d ? pay.get(all[k - 1][0]) : 0; pay.set(no, same || PAY[k] || 1); }); return pay; },
    strip(c, left, total, mid) { K.strip(c, A, G.name + ' ' + clamp(i + 1, 1, G.n) + ' / ' + G.n, left, total, { mid }); },
    // 오른쪽 점수표
    side(c) { const rows = everyone().map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => { const p = ph === 'show' && res.get(o.no)?.p; return { no: o.no, text: (p ? '+' + p + '  ' : '') + o.n + '점' }; }); K.ranks(c, A, 496, 28, 136, 328, rows, { title: '점수' }); },
    /* 아래에 모두가 한 줄로 선다. 답한 사람은 들썩이고, 결과가 나오면 맞힌 사람은 손을 든다. o: {y, tag(답) 결과가 나왔을 때 머리 위에 적을 글, good 잘했다고 볼 점수} */
    row(c, o = {}) {
      const all = everyone(), t = now(), y = o.y || 352, show = ph === 'show', most = 20, list = all.slice(0, most), k = list.length > 13 ? .72 : .88, step = Math.min(44, 468 / list.length), from = 250 - step * (list.length - 1) / 2; if (all.indexOf(A.me) >= most) list[most - 1] = A.me;
      list.forEach((no, j) => {
        const x = from + j * step, r = res.get(no), has = got.has(no), good = show && r?.p >= (o.good || 3), bad = show && !r?.p, cell = good ? 6 + Math.floor(t / 180 + j) % 2 : bad ? 38 + Math.floor(t / 500) % 2 : has ? 4 + Math.floor(t / 220 + j) % 2 : Math.floor(t / 280 + j) % 4;
        K.body(c, A, no, x, y, { k: no ? k : k * .84, cell, rag: ['rag', good ? 8 : bad ? 9 : has ? 5 : 11], name: list.length < 10 || no === A.me && A.play }); const top = y - (no ? 62 : 71) * k; if (show && r) { const s = o.tag ? (r.v === null ? '-' : o.tag(r.v, r)) : r.p ? '+' + r.p : ''; if (s) K.text(c, s, x, top, list.length > 13 ? 9 : 11.4, r.p ? C.amber : C.red, 'center', .32); } else K.says(c, A, no, x, top + 6);
      });
    },
    api: {
      free: () => false, start() { if (!A.host) return; alone = !A.players().length; next(A.t()); },
      tick(T) {
        if (!A.host || done || !ph) return;
        if (ph === 'ask') { if (!G.loose && T > at && everyone().every(no => got.has(no))) until = Math.min(until, T + 300); if (T > until + WAIT) reveal(T); } else if (T > until) next(T);
      },
      hear(no, [k, n, v, t]) { if (k !== 'a' || n !== i || ph !== 'ask' || !Number.isInteger(v) || !Number.isFinite(t) || got.has(no) && !G.loose || G.ok && !G.ok(v, q)) return; const first = !got.has(no); got.set(no, { v, t: clamp(t, -G.lead, A.t() - at + 120) }); if (first) A.say({ a: no }); },
      left(no) { score.delete(no); got.delete(no); res.delete(no); },
      state: () => ({ i, p: ph, a: at, u: Math.round(until), h: [...got.keys()], r: ph === 'show' ? [...res].map(([no, o]) => [no, o.v, o.t, o.p]) : [], s: [...score] }),
      ...(A.host ? {} : { state(d) {
        if (d.i < 0) return; if (d.i !== i) open(d.i); at = d.a; until = d.u; for (const no of d.h || []) if (!got.has(no)) got.set(no, { v: null, t: 0 }); if (d.p === 'show') { res = new Map((d.r || []).map(([no, v, t, p]) => [no, { v, t, p }])); if (ph !== 'show') { shownAt = A.t(); G.reveal?.(q); } } ph = d.p; score.clear(); for (const [no, n] of d.s || []) score.set(no, n);
      } }),
      fast(d) { if (d.a !== undefined && !got.has(d.a)) got.set(d.a, { v: null, t: 0 }); },
      get over() { return A.host && done; },
      result() { const rows = everyone().sort((a, b) => (score.get(b) || 0) - (score.get(a) || 0)); return { title: M.first(A, rows[0]), list: rows.map(no => [no, (score.get(no) || 0) + '점']) }; },
    },
  };
  return R;
};
})();
