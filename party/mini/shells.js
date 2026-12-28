/* 상자 섞기. 추랑이가 상자 하나에 들어가면 상자들이 자리를 바꾼다. 다 섞인 뒤에 추랑이가 들어 있는 상자를 고른다. 갈수록 상자가 많아지고 빨라진다. 차례와 채점은 rounds.js가 맡는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const IN = 1500, PICK = 7000, BASE = 236, KC = .6, ease = u => u * u * (3 - 2 * u);

function make(A) {
  let swung = -1, shown = false;
  const R = M.rounds(A, {
    name: '상자 섞기', n: A.o.n, lead: 1200, show: 4600, ok: (v, q) => Number.isInteger(v) && v >= 0 && v < q.boxes, begin() { swung = -1; shown = false; }, reveal() { shown = false; },
    make(k, r) { const boxes = k < 2 ? 3 : k < 4 ? 4 : 5, moves = Math.min(18, 5 + k * 2), dur = Math.max(215, 560 - k * 62), home = r.int(boxes), swaps = []; let spot = home, old = -1; for (let i = 0; i < moves; i++) { let a, b; do { a = r.int(boxes); b = r.int(boxes); } while (a === b || a * boxes + b === old || b * boxes + a === old); old = a * boxes + b; swaps.push([a, b]); spot = spot === a ? b : spot === b ? a : spot; } return { boxes, dur, home, swaps, answer: spot, end: IN + moves * (dur + 45) }; },
    span: q => q.end + PICK, judge: (list, q) => R.quick(list, o => o.v === q.answer),
  });
  const gap = q => Math.min(116, 460 / q.boxes), slot = (q, s) => 250 + (s - (q.boxes - 1) / 2) * gap(q);
  function choose(s) { if (!R.q || !R.can(R.q.end) || s < 0 || s >= R.q.boxes) return; if (R.answer(s, A.t() - R.at - R.q.end)) A.sfx('pop_up', .8); }
  // 지금 상자마다 어디에 있는가. [상자 번호, x, y]
  function layout(q, u) {
    const who = Array.from({ length: q.boxes }, (_, i) => i), out = [], n = Math.floor((u - IN) / (q.dur + 45)); q.swaps.slice(0, clamp(n, 0, q.swaps.length)).forEach(([a, b]) => { [who[a], who[b]] = [who[b], who[a]]; }); const move = u >= IN && n < q.swaps.length ? q.swaps[n] : null, k = move ? ease(clamp((u - IN - n * (q.dur + 45)) / q.dur, 0, 1)) : 0;
    who.forEach((box, s) => { const go = move && (s === move[0] ? move[1] : s === move[1] ? move[0] : -1); if (go === null || go === undefined || go === -1 || !move) { out.push([box, slot(q, s), BASE, s]); return; } const x0 = slot(q, s), x1 = slot(q, go), arc = Math.sin(k * Math.PI) * Math.min(46, 20 + Math.abs(x1 - x0) * .13); out.push([box, x0 + (x1 - x0) * k, BASE + (x1 > x0 ? arc * .62 : -arc), -1]); });
    if (move && n !== swung) { swung = n; A.sfx('swing', .4); } return out;
  }
  const crate = (c, i, x, y, k = 1, o) => K.put(c, 'crate', i, x, y, 96, 180, KC * k, o);
  return {
    ...R.api, get over() { return R.api.over; }, key(code, on, again) { const n = /^(?:Digit|Numpad)([1-5])$/.exec(code); if (!n) return false; if (on && !again) choose(n[1] - 1); return true; },
    draw(c, T) {
      const { q, ph, at, mine } = R, t = now(), u = T - at; K.back(c, 'bg_yard'); const open = ph === 'ask' && q && u >= q.end; R.strip(c, open ? R.until - T : undefined, PICK, ''); R.side(c); if (!q) return; const inX = slot(q, q.home), wide = gap(q);
      const s = ph === 'show' ? '여기에 있었어요!' : u < IN ? '추랑이가 들어가는 상자를 잘 보세요' : !open ? '눈을 떼지 마세요' : mine ? '골랐어요' : A.play ? '추랑이가 들어 있는 상자를 고르세요' : '모두 고르고 있어요'; K.plate(c, 90, 32, 320, 30, 'rgba(12,16,36,.88)', 15); K.text(c, s, 250, 52.4, 14.4, open && !mine ? C.mint : C.amber, 'center', .2);
      if (ph === 'ask') {
        // 추랑이가 뛰어올라 상자 뒤로 들어간다
        if (u < IN - 250) { const k = clamp((u - 250) / 750, 0, 1), y = BASE - 77 - Math.sin(k * Math.PI) * 34 + k * k * 77; K.person(c, null, inX, y, u < 250 ? 4 + Math.floor(t / 180) % 2 : k < .5 ? 17 : 19, 1.25); }
        layout(q, u).sort((a, b) => a[2] - b[2]).forEach(([box, x, y, p]) => { const can = open && !mine && A.play && p >= 0, over = can && A.ui.spot('box' + p, x - wide / 2 + 2, BASE - 112, wide - 4, 122, () => choose(p)), wob = u > IN - 420 && u < IN - 120 && box === q.home ? Math.sin(t / 26) * 2 : 0; crate(c, 2, x + wob, y - (over ? 5 : 0), over ? 1.05 : 1); if (open && p >= 0) { K.plate(c, x - 11, BASE + 8, 22, 17, mine?.v === p ? '#a4dacb' : 'rgba(12,16,36,.8)', 8.5); K.text(c, String(p + 1), x, BASE + 20.6, 11.4, mine?.v === p ? C.ink : C.ivory, 'center', 0); } if (mine?.v === p && p >= 0) K.face(c, A, A.me, x, y - 122, 26); });
      } else {
        const age = T - R.shownAt; for (let p = 0; p < q.boxes; p++) { const x = slot(q, p), hit = p === q.answer; if (!hit || age < 500) crate(c, 2, x + (hit && age > 150 ? Math.sin(t / 24) * 2.4 : 0), BASE); else { if (!shown) { shown = true; A.sfx('crate', .9); setTimeout(() => A.sfx('cheer', .6), 160); } K.person(c, null, x, BASE - Math.abs(Math.sin(t / 210)) * 12, 6 + Math.floor(t / 170) % 2, 1.3); if (age < 900) crate(c, 3, x, BASE + 4, 1.1, { alpha: 1 - Math.max(0, age - 700) / 200 }); } const by = [...R.res].filter(([, o]) => o.v === p).map(o => o[0]); by.slice(0, 7).forEach((no, k) => K.face(c, A, no, x + (k - (Math.min(7, by.length) - 1) / 2) * 15, BASE - 124, 18)); if (by.length > 7) K.text(c, '+' + (by.length - 7), x, BASE - 138, 9.6, C.ivory, 'center', .3); }
      }
      R.row(c, {});
    },
  };
}
M.GAMES.shells = { art: ['crate', 'rag'], make };
})();
