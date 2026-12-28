/* 반응 속도. 빨간불이 초록불로 바뀌는 순간 누른다. 걸린 시간은 저마다 제 화면에서 재므로 소식이 늦는 사람도 손해를 보지 않는다. 초록불이 되기 전에 누르면 그 판은 0점이다. 차례와 채점은 rounds.js가 맡는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now } = K;

function make(A) {
  let hitAt = -1e9, rang = false;
  const R = M.rounds(A, { name: '반응 속도', n: A.o.n, lead: 1700, show: 4600, make: (k, r) => ({ wait: Math.round(1500 + r() * 4600) }), span: q => q.wait + 2600, ok: v => Number.isInteger(v) && v >= -1 && v < 4000, judge: list => R.near(list.filter(o => o.v >= 0 && o.v !== null), o => o.v), begin() { rang = false; }, reveal() { A.sfx('reveal', .7); } });
  function press() { if (!R.can(0)) return; const t = A.t() - R.at, early = t < R.q.wait; if (R.answer(early ? -1 : Math.round(t - R.q.wait), t)) { hitAt = now(); A.sfx(early ? 'wrong' : 'click', 1); } }
  const sec = v => (v / 1000).toFixed(3) + '초';
  return {
    ...R.api, get over() { return R.api.over; }, down() { press(); }, key(code, on, again) { if (code !== 'Space' && code !== 'Enter') return false; if (on && !again) press(); return true; },
    draw(c, T) {
      const { q, ph, at, mine } = R, t = now(); K.back(c, 'bg_board'); R.strip(c, undefined, 0, ''); R.side(c); if (!q) return; const u = T - at, go = u >= q.wait;
      if (ph === 'ask') {
        if (go && !rang) { rang = true; A.sfx('mark', .9); } const push = t - hitAt < 120 ? .97 : 1; K.put(c, 'signal', u < 0 ? 2 : go ? 1 : 0, 250, 168, 128, 256, .44 * push);
        const s = mine ? (mine.v < 0 ? '너무 빨랐어요' : sec(mine.v)) : u < 0 ? '준비하세요' : go ? '지금!' : '초록불을 기다리세요', big = go && !mine; K.text(c, s, big ? 392 : 250, big ? 176 : 50, big ? 40 : 19, mine ? (mine.v < 0 ? C.red : C.mint) : big ? C.green : C.amber, 'center', .26); if (R.can(0)) A.ui.cursor = 'pointer';
      } else if (ph === 'show') {
        const list = [...R.res].filter(([, o]) => o.v !== null).map(([no, o]) => [no, o.v, o.p]).sort((a, b) => (a[1] < 0 ? 1e9 : a[1]) - (b[1] < 0 ? 1e9 : b[1])), top = list.slice(0, 7), own = list.findIndex(o => o[0] === A.me); if (own > 6) top[6] = list[own]; K.panel(c, 84, 40, 332, 226); if (!list.length) K.text(c, '아무도 누르지 않았어요', 250, 158, 15, C.soft, 'center', .2);
        top.forEach(([no, v, p], j) => { const y = 74 + j * 27, me = no === A.me && A.play; if (me) K.plate(c, 94, y - 14, 312, 25, 'rgba(164,218,203,.2)', 7); K.text(c, v < 0 ? '-' : String(list.findIndex(o => o[0] === no) + 1), 108, y + 4, 13, j < 3 && v >= 0 ? C.amber : C.dim, 'center', .2); K.face(c, A, no, 132, y - 1, 22); K.text(c, me && no ? '나' : A.name(no), 152, y + 4, 12, me ? C.mint : C.ivory, 'left', .2); K.text(c, v < 0 ? '너무 빨랐어요' : sec(v), 364, y + 5, v < 0 ? 12 : 15, v < 0 ? C.red : C.ivory, 'right', .2); if (p) K.text(c, '+' + p, 398, y + 4, 12, C.amber, 'right', .2); });
      }
      R.row(c, { good: 2 });
    },
  };
}
M.GAMES.react = { art: ['signal', 'rag'], make };
})();
