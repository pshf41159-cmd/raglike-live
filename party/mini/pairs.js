/* 같은 그림 찾기. 뒤집힌 카드를 두 장씩 열어 같은 그림을 찾는다. 판을 새로 펼칠 때 카드가 잠깐 보인다. 라그와 모두가 똑같은 판을 똑같은 차례로 받고, 시간 안에 찾은 쌍의 수로 겨룬다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now } = K;
// [가로, 세로, 카드 높이, 먼저 보여 주는 시간]
const DEALS = [[4, 3, 98, 2000], [5, 4, 77, 2600], [6, 4, 77, 3000]], LEFT = 8, WIDE = 494, TOP = 28, TALL = 328, BACK = 620, GAP = 5;
function make(A) {
  const total = A.o.time * 1000, kept = [];
  const deal = n => { while (kept.length <= n) { const [cols, rows] = DEALS[Math.min(kept.length, DEALS.length - 1)], rnd = K.rng(A.seed + kept.length * 7907), half = cols * rows / 2, pics = rnd.mix(Array.from({ length: 40 }, (_, i) => i).filter(i => i !== 13)).slice(0, half); kept.push(rnd.mix([...pics, ...pics])); } return kept[n]; };
  // no 몇째 판, got 찾은 칸, open 지금 연 칸, turns {칸: 뒤집힌 때}
  const fresh = no => ({ no, got: deal(no).map(() => false), open: [], shut: 0, from: now(), turns: new Map() });
  let mine = fresh(0), rag = null, done = false; const R = K.race(A, { most: 400, unit: '쌍', board: () => [mine.no, K.pack(mine.got), mine.open.join('.')].join('|') });
  const plays = () => A.play && !done, view = () => (A.play || A.host ? mine : rag || mine), size = b => DEALS[Math.min(b.no, DEALS.length - 1)], peek = b => now() - b.from < size(b)[3];
  function spots(b) { const [cols, rows, h] = size(b), w = h * .8, x0 = LEFT + (WIDE - cols * w - (cols - 1) * GAP) / 2, y0 = TOP + (TALL - rows * h - (rows - 1) * GAP) / 2; return { w, h, at: i => [x0 + i % cols * (w + GAP), y0 + Math.floor(i / cols) * (h + GAP)] }; }
  function hit(b, x, y) { const s = spots(b); return b.got.findIndex((_, i) => { const [a, d] = s.at(i); return x >= a && x <= a + s.w && y >= d && y <= d + s.h; }); }
  function shut() { for (const i of mine.open) mine.turns.set(i, now()); mine.open = []; mine.shut = 0; }
  return {
    start() { mine.from = now(); R.start(); A.sfx('shuffle', .7); },
    tick(t) {
      if (plays() && mine.shut && now() > mine.shut) shut();
      if (plays() && mine.next && now() > mine.next) { mine = fresh(mine.no + 1); A.sfx('shuffle', .7); }
      if (A.play && !done && t >= total) { done = true; R.finish(); A.sfx('finish', .6); } R.tick();
    },
    down(x, y) {
      if (!plays() || peek(mine) || mine.next) return; const i = hit(mine, x, y); if (i < 0 || mine.got[i]) return; if (mine.shut) shut(); if (mine.open.includes(i)) return;
      mine.open.push(i); mine.turns.set(i, now()); A.sfx('flip', .7); if (mine.open.length < 2) return; const [a, b] = mine.open, pics = deal(mine.no);
      if (pics[a] !== pics[b]) { mine.shut = now() + BACK; return; }
      mine.got[a] = mine.got[b] = true; mine.open = []; R.add(1); const s = spots(mine); for (const n of [a, b]) { const [p, q] = s.at(n); A.spark.pop(p + s.w / 2, q + s.h / 2, 56); } A.sfx('found', .8); if (mine.got.every(Boolean)) mine.next = now() + 700;
    },
    draw(c, t) {
      const b = view(), pics = deal(b.no), s = spots(b), all = peek(b), over = plays() && !all && A.P.over ? hit(b, A.P.x, A.P.y) : -1; K.back(c, 'bg_board');
      b.got.forEach((ok, i) => {
        const [x, y] = s.at(i), up = all || ok || b.open.includes(i), age = now() - (b.turns.get(i) || -1e9), flat = age < 70 ? 2 : up ? 1 : 0, lift = i === over && !up ? 2 : 0; if (lift) A.ui.cursor = 'pointer'; c.save(); if (ok) c.globalAlpha *= .42;
        K.cell(c, 'flips', flat, x, y - lift, s.w, s.h); if (flat === 1) { const n = s.w * .8; K.cell(c, 'things', pics[i], x + (s.w - n) / 2, y + (s.h - n) / 2, n, n); } c.restore();
      });
      K.strip(c, A, A.play || A.host ? '같은 그림 찾기' : '같은 그림 찾기 · 라그의 판', total - t, total); if (all) { K.plate(c, 165, 178, 180, 30, 'rgba(12,16,36,.9)', 15); K.text(c, '잘 보고 외우세요', 255, 198, 14, C.amber, 'center', .22); }
      K.ranks(c, A, 510, 28, 124, 328, R.rows(), { title: '찾은 쌍' });
    },
    hear: (no, a) => R.hear(no, a), left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done),
    fast(d) {
      R.fast(d); if (typeof d.b !== 'string') return; const [no, got, open] = d.b.split('|'), n = +no; if (!Number.isInteger(n) || n < 0 || n > 60) return; if (!rag || rag.no !== n) rag = fresh(n);
      const ok = K.unpack(got, rag.got.length), up = open ? open.split('.').map(Number) : []; for (let i = 0; i < ok.length; i++) if (up.includes(i) !== rag.open.includes(i)) rag.turns.set(i, now()); rag.got = ok; rag.open = up;
    },
    get over() { return R.over; }, result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.pairs = { art: ['flips', 'things'], make };
})();
