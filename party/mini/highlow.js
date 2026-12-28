/* 높을까 낮을까. 다음 카드가 지금 카드보다 높을지 낮을지 맞힌다. 이어서 맞힐수록 점수가 커진다(1점부터 5점까지). 카드는 1부터 13까지이고, 같은 수가 바로 이어서 나오지는 않는다. 차례와 채점은 rounds.js가 맡는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C } = K, TIME = 8000, S = .64, Y = 142, SAY = ['낮다', '높다'];

function make(A) {
  const r = K.rng(A.seed ^ 0x51f3), deck = [2 + r.int(11)], run = new Map(); let chain = 0;                     // run 라그 화면이 세는 이어서 맞힌 횟수, chain 내가 이어서 맞힌 횟수
  while (deck.length < A.o.n + 1) { const v = 1 + r.int(13); if (v !== deck[deck.length - 1]) deck.push(v); }
  const R = M.rounds(A, {
    name: '높을까 낮을까', n: A.o.n, lead: 700, show: 3400, make: k => ({ a: deck[k], b: deck[k + 1] }), span: () => TIME, ok: v => v === 0 || v === 1,
    reveal() { const good = !!R.res.get(A.me)?.p; chain = good ? chain + 1 : 0; A.sfx(!A.play ? 'tile' : good ? 'correct' : 'wrong', .6); },
    judge(list, q) { const pay = new Map(), good = q.b > q.a ? 1 : 0; for (const o of list) { const n = o.v === good ? (run.get(o.no) || 0) + 1 : 0; run.set(o.no, n); if (n) pay.set(o.no, Math.min(5, n)); } return pay; },
  });
  const choose = v => { if (R.can() && R.answer(v)) A.sfx('move', .7); };
  const card = (c, x, n) => { K.cell(c, 'fruitcard', n ? 0 : 1, x - 96 * S, Y - 128 * S, 192 * S, 256 * S); if (n) K.text(c, String(n), x, Y + 21, 58, '#27305c', 'center', 0); };
  return {
    ...R.api, get over() { return R.api.over; },
    key(code, on, again) { const v = { ArrowUp: 1, ArrowDown: 0, KeyW: 1, KeyS: 0 }[code]; if (v === undefined) return false; if (on && !again) choose(v); return true; },
    draw(c, T) {
      const { q, ph, i } = R, show = ph === 'show'; K.back(c, 'bg_board'); R.strip(c, ph === 'ask' ? R.until - T : undefined, TIME, ''); if (!q) { R.side(c); return; }
      K.plate(c, 96, 28, 308, 26, 'rgba(12,16,36,.88)', 13); K.text(c, show ? (q.b > q.a ? '더 높아요!' : '더 낮아요!') : '다음 카드는 ' + q.a + '보다 높을까요?', 250, 46, 14, C.amber, 'center', .2);
      card(c, 164, q.a); card(c, 336, show ? q.b : 0); K.text(c, '지금', 164, 236, 11, C.soft, 'center', .24); K.text(c, '다음', 336, 236, 11, C.soft, 'center', .24); if (show) K.text(c, q.b > q.a ? '▲' : '▼', 250, Y + 14, 34, q.b > q.a ? '#ff9d90' : '#8ab8ff', 'center', .2);
      const past = deck.slice(Math.max(0, i - 4), i); if (past.length) { K.text(c, '지나간 카드', 44, 88, 9.6, C.dim, 'center', .24); past.reverse().forEach((n, j) => { K.plate(c, 28, 96 + j * 24, 32, 20, 'rgba(255,250,240,' + (.9 - j * .17) + ')', 5); K.text(c, String(n), 44, 111 + j * 24, 13, '#27305c', 'center', 0); }); }
      if (A.play) for (const [v, x] of [[1, 104], [0, 260]]) A.ui.button('hl' + v, SAY[v] + (v ? ' ↑' : ' ↓'), x, 244, 136, 32, () => choose(v), { size: 16, on: R.mine?.v === v, off: !R.can() && R.mine?.v !== v });
      const up = [...R.res.values()].filter(o => o.v === 1).length, down = [...R.res.values()].filter(o => o.v === 0).length; K.text(c, show ? (chain > 1 && A.play ? '이어서 ' + chain + '번 맞혔어요!' : '높다 ' + up + '명 · 낮다 ' + down + '명') : R.mine ? '다른 사람을 기다리고 있어요' : A.play ? '이어서 맞힐수록 점수가 커져요' : '모두 고르고 있어요', 250, 290, 11.4, show && chain > 1 && A.play ? C.mint : C.soft, 'center', .24);
      R.row(c, { good: 1, tag: v => SAY[v] }); R.side(c);
    },
  };
}
M.GAMES.highlow = { art: ['fruitcard', 'rag'], make };
})();
