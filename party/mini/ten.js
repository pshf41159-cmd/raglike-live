/* 10초 맞추기. 시계는 처음 3초만 보이고 그 뒤로는 가려진다. 정한 시간이 되었다고 생각할 때 누른다. 가장 가까운 사람이 점수를 많이 얻는다. 차례와 채점은 rounds.js가 맡는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now } = K;
const HIDE = 3000, PAST = 4500, GOALS = [5, 6, 7, 8, 9, 11, 12, 13, 15];

function make(A) {
  const goals = K.rng(A.seed ^ 0x3a1).mix(GOALS.slice()); let hitAt = -1e9, beat = 0;
  const R = M.rounds(A, { name: '10초 맞추기', n: A.o.n, lead: 2800, show: 7000, make: k => ({ goal: A.o.mode === 'mix' ? goals[k % goals.length] : 10 }), span: q => q.goal * 1000 + PAST, judge: (list, q) => R.near(list, o => Math.abs(o.t - q.goal * 1000)), begin() { beat = 0; }, reveal() { A.sfx('reveal', .8); } });
  function press() { if (!R.can(400)) return; if (R.answer(1)) { hitAt = now(); A.sfx('click', 1); } }
  return {
    ...R.api, get over() { return R.api.over; }, down() { press(); }, key(code, on, again) { if (code !== 'Space' && code !== 'Enter') return false; if (on && !again) press(); return true; },
    draw(c, T) {
      const { q, ph, at, mine } = R, t = now(); K.back(c, 'bg_board'); R.strip(c, undefined, 0, ''); R.side(c); if (!q) return;
      if (ph === 'ask') {
        const u = T - at, sec = Math.floor(u / 1000) + 1; if (u >= 0 && u < HIDE + 40 && sec !== beat) { beat = sec; A.sfx('tick', .7); } const push = t - hitAt < 140 ? .97 : 1;
        K.text(c, q.goal + '초가 됐을 때 누르세요', 250, 56, 22, C.amber, 'center', .24); const w = 214 * push, h = 238 * push; K.cell(c, 'watch', t - hitAt < 200 ? 1 : 0, 250 - w / 2, 180 - h / 2 - 4, w, h); K.plate(c, 176, 164, 148, 58, '#10231f', 12);
        K.text(c, u < 0 ? '0.00' : u < HIDE ? (u / 1000).toFixed(2) : '?.??', 250, 204, 35, u < HIDE ? '#9ff2cf' : C.amber, 'center', 0);
        K.plate(c, 128, 262, 244, 22, 'rgba(12,16,36,.86)', 11); K.text(c, u < 0 ? '곧 시작해요' : mine ? '눌렀어요. 결과를 기다리세요' : u < HIDE ? '이제 곧 시계가 가려져요' : A.play ? '마음속으로 세다가 누르세요' : '모두 마음속으로 세고 있어요', 250, 277.4, 12, mine ? C.mint : C.ivory, 'center', .2);
        if (R.can(400)) A.ui.cursor = 'pointer';
      } else if (ph === 'show') {
        const list = [...R.res].filter(([, o]) => o.v !== null).map(([no, o]) => [no, o.t, Math.abs(o.t - q.goal * 1000), o.p]).sort((a, b) => a[2] - b[2]), top = list.slice(0, 7), own = list.findIndex(o => o[0] === A.me); if (own > 6) top[6] = list[own]; K.text(c, '정한 시간은 ' + q.goal + '.00초', 250, 52, 17, C.amber, 'center', .24); K.panel(c, 64, 62, 372, 208); if (!list.length) K.text(c, '아무도 누르지 않았어요', 250, 172, 15, C.soft, 'center', .2);
        top.forEach(([no, ms, d, p], j) => { const y = 88 + j * 26, late = (T - R.shownAt) - (top.length - 1 - j) * 180, me = no === A.me && A.play; if (late < 0) return; if (me) K.plate(c, 74, y - 13, 352, 24, 'rgba(164,218,203,.2)', 7); K.text(c, String(list.findIndex(o => o[0] === no) + 1), 88, y + 4, 13, j < 3 ? C.amber : C.dim, 'center', .2); K.face(c, A, no, 112, y - 1, 21); K.text(c, me && no ? '나' : A.name(no), 130, y + 4, 12, me ? C.mint : C.ivory, 'left', .2); K.text(c, (ms / 1000).toFixed(2) + '초', 306, y + 5, 15, C.ivory, 'right', .2); K.text(c, d < 5 ? '딱 맞았어요!' : (ms > q.goal * 1000 ? '+' : '-') + (d / 1000).toFixed(2), 372, y + 4, 11.4, d < 100 ? C.mint : C.soft, 'right', .2); K.text(c, '+' + p, 416, y + 4, 12, C.amber, 'right', .2); });
      }
      R.row(c, { good: 2 });
    },
  };
}
M.GAMES.ten = { art: ['watch', 'rag'], make };
})();
