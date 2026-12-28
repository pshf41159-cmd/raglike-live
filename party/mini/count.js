/* 몇 마리일까. 추랑이들이 우르르 지나간다. 다 지나간 뒤에 몇 마리였는지 적는다. 두 번에 한 번은 정한 색의 투구를 쓴 추랑이만 센다. 가까울수록 점수가 크다. 차례와 채점은 rounds.js가 맡는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, W, now, clamp } = K, DATA = window.PARTY_DATA;
const TINT = [['빨간', '#E0455E'], ['노란', '#F2C84B'], ['초록', '#6FA84A'], ['파란', '#3F57B0'], ['하얀', '#F2EDE0']], MANY = [7, 11, 16, 22, 28, 34, 40], WRITE = 9000, TOP = 62, LOW = 268;

function make(A) {
  let value = 0, typedAt = -1e9, tick = 0;
  const R = M.rounds(A, {
    name: '몇 마리일까', n: A.o.n, lead: 3000, show: 6800, loose: true, ok: v => Number.isInteger(v) && v >= 0 && v < 100, begin() { value = 0; tick = 0; }, reveal() { A.sfx('drums', .5); },
    make(k, r) {
      const all = MANY[Math.min(k, MANY.length - 1)] + r.int(4) - 1, two = k % 2 === 1, [a, b] = r.mix([0, 1, 2, 3, 4]), run = 4600 + all * 70, list = [], wear = Array.from({ length: 4 }, () => [r.int(DATA.OUTFITS.length), r.pick(DATA.COLORS)[1], r.pick(DATA.COLORS)[1]]); let hit = 0;      // 옷차림은 몇 가지만 쓴다(칸마다 물들이는 데 시간이 든다)
      for (let i = 0; i < all; i++) { const v = 170 + r() * 120, first = two ? r() < .55 : true; if (first) hit++; const [out, cloth, helm] = r.pick(wear); list.push({ at: r() * (run - 560 / v * 1000), v, dir: r() < .5 ? 1 : -1, y: TOP + 58 + r() * (LOW - TOP - 66), o: { o: out, h: two ? TINT[first ? a : b][1] : helm, c: cloth, d: -1 } }); }
      list.sort((p, q) => p.y - q.y); return { list, two, a, run, answer: hit };
    },
    span: q => q.run + WRITE,
    judge(list, q) { const pay = new Map(); for (const o of list) if (o.v !== null) { const d = Math.abs(o.v - q.answer); pay.set(o.no, d === 0 ? 5 : d === 1 ? 3 : d === 2 ? 2 : d <= q.answer * .2 ? 1 : 0); } return pay; },
  });
  const writes = () => R.q && R.can(R.q.run), set = v => { value = clamp(v, 0, 99); R.answer(value); };
  function add(d) { if (!writes()) return; set(value + d); A.sfx('move', .6); }
  return {
    ...R.api, get over() { return R.api.over; },
    key(code, on, again) {
      const n = /^(?:Digit|Numpad)([0-9])$/.exec(code), step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 10, ArrowDown: -10 }[code]; if (!n && !step && code !== 'Backspace') return false; if (!on || !writes()) return true;
      if (step) add(step); else if (again) return true; else if (n) { const t = now(); set(t - typedAt < 2200 && value < 10 ? value * 10 + +n[1] : +n[1]); typedAt = t; A.sfx('move', .6); } else set(Math.floor(value / 10)); return true;
    },
    draw(c, T) {
      const { q, ph, at, mine } = R, t = now(), u = T - at; K.back(c, 'bg_yard'); const writing = ph === 'ask' && u >= (q?.run || 0); R.strip(c, writing ? R.until - T : undefined, WRITE, ''); if (!q) { R.side(c); return; }
      const ask = q.two ? TINT[q.a][0] + ' 투구를 쓴 추랑이만 세세요' : '지나가는 추랑이를 모두 세세요'; K.plate(c, 92, 29, 316, 28, 'rgba(12,16,36,.88)', 14); if (q.two) K.person(c, { o: 0, h: TINT[q.a][1], c: '#2f9e57', d: -1 }, 116, 57, 0, .5); K.text(c, ask, q.two ? 262 : 250, 48, 14, C.amber, 'center', .2);
      if (ph === 'ask' && !writing) {
        if (u < 0) K.text(c, String(Math.max(1, Math.ceil(-u / 1000))), 250, 182, 54, C.ivory, 'center', .2);
        c.save(); c.beginPath(); c.rect(0, 24, 490, 262); c.clip(); for (const o of q.list) { const p = (u - o.at) / 1000 * o.v; if (p < 0 || p > 560) continue; const x = o.dir > 0 ? -35 + p : 525 - p; K.person(c, o.o, x, o.y, 8 + Math.floor(p / 13) % 6, .82, { dir: o.dir }); } c.restore();
      } else if (writing) {
        K.panel(c, 92, 72, 316, 186); K.text(c, '몇 마리였나요?', 250, 100, 15, C.ivory, 'center', .2); K.plate(c, 196, 112, 108, 74, '#10231f', 12); K.text(c, mine ? String(value) : '?', 250, 169, 52, mine ? '#9ff2cf' : C.dim, 'center', 0);
        if (A.play) { [[-10, 104], [-1, 150], [1, 308], [10, 354]].forEach(([d, x]) => A.ui.button('n' + d, (d > 0 ? '+' : '-') + Math.abs(d), x, 130, 42, 38, () => add(d), { size: 14 })); K.text(c, A.P.touch ? '단추로 수를 맞추세요' : '숫자 키나 단추로 적으세요. 시간 안에 바꿀 수 있어요', 250, 220, 11.4, C.soft, 'center', .2); K.text(c, R.got.size + '명이 적었어요', 250, 243, 11, C.dim, 'center', .2); } else K.text(c, '모두 답을 적고 있어요', 250, 226, 12, C.soft, 'center', .2);
      } else if (ph === 'show') {
        const age = T - R.shownAt, n = Math.min(q.answer, Math.floor(age / Math.min(90, 2600 / q.answer))), hits = q.list.filter(o => !q.two || o.o.h === TINT[q.a][1]).slice(0, n), cols = Math.min(12, q.answer), rows = Math.ceil(q.answer / 12), gap = Math.min(52, 158 / rows); if (n > tick && age < 4000) { tick = n; A.sfx('tile', .35); }
        K.panel(c, 34, 62, 432, 208); hits.forEach((o, j) => { const line = Math.floor(j / 12), here = Math.min(cols, q.answer - line * 12); K.person(c, o.o, 250 + (j % 12 - (here - 1) / 2) * 33, 122 + line * gap, j === n - 1 ? 6 : Math.floor(t / 280 + j) % 4, .7); }); const all = n >= q.answer; K.text(c, all ? '정답은 ' + q.answer + '마리!' : String(n), 250, 260, all ? 19 : 17, C.amber, 'center', .24);
      }
      if (ph !== 'ask' || writing || u < 0) R.row(c, { good: 3, tag: v => v + '' }); R.side(c);
    },
  };
}
M.GAMES.count = { art: ['rag'], make };
})();
