/* 순서 외우기. 추랑이가 발판을 하나씩 밟는다. 밟은 순서를 외웠다가 똑같이 누른다. 갈수록 순서가 한 칸씩 길어진다. 차례와 채점은 rounds.js가 맡는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const PADS = [0, 2, 4, 5, 7, 8], X0 = 91, Y0 = 64, S = 100, GAP = 9, FIRST = 3, KEYS = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyA: 3, KeyS: 4, KeyD: 5 };

function make(A) {
  // base 모든 문제가 앞에서부터 잘라 쓰는 순서. 앞에서 외운 것이 그대로 이어진다
  const base = (() => { const r = K.rng(A.seed ^ 0x51a7), out = []; while (out.length < 24) { const p = r.int(6); if (p !== out[out.length - 1]) out.push(p); } return out; })(); let went = 0, step = -1, tapAt = [], bad = -1;
  const R = M.rounds(A, { name: '순서 외우기', n: A.o.n, lead: 2100, show: 3800, ok: v => Number.isInteger(v) && v >= 0 && v < 25, begin() { went = 0; step = -1; tapAt = []; bad = -1; }, reveal() { A.sfx('reveal', .6); }, make: k => ({ seq: base.slice(0, FIRST + k), gap: Math.max(330, 620 - k * 34) }), span: q => q.seq.length * q.gap + 3200 + q.seq.length * 850, judge(list, q) { const pay = R.quick(list, o => o.v === q.seq.length); for (const o of list) if (!pay.has(o.no) && o.v * 2 >= q.seq.length) pay.set(o.no, 1); return pay; } });
  const mid = p => [X0 + p % 3 * (S + GAP) + S / 2, Y0 + Math.floor(p / 3) * (S + GAP) + S / 2], from = q => q.seq.length * q.gap + 250;
  function press(p) { const { q } = R; if (!q || !R.can(from(q)) || went >= q.seq.length || bad >= 0) return; const t = A.t() - R.at - from(q); tapAt[p] = now(); if (q.seq[went] === p) { went++; A.sfx('note' + (p + 1), .9); if (went === q.seq.length) { R.answer(went, t); setTimeout(() => A.sfx('correct', .7), 180); } } else { bad = p; A.sfx('wrong', .8); R.answer(went, t); } }
  return {
    ...R.api, get over() { return R.api.over; }, key(code, on, again) { const n = /^(?:Digit|Numpad)([1-6])$/.exec(code), p = n ? n[1] - 1 : KEYS[code]; if (p === undefined) return false; if (on && !again) press(p); return true; },
    draw(c, T) {
      const { q, ph, at, mine } = R, t = now(), u = T - at; K.back(c, 'bg_board'); const long = q ? R.until - at - from(q) : 1, open = ph === 'ask' && q && u >= from(q); R.strip(c, open ? R.until - T : undefined, long, ''); R.side(c); if (!q) return;
      const n = q.seq.length, demo = ph === 'ask' && u >= 0 && u < n * q.gap ? Math.floor(u / q.gap) : -1; if (demo >= 0 && demo !== step) { step = demo; A.sfx('note' + (q.seq[demo] + 1), .9); }
      const s = ph === 'show' ? '이번 순서는 ' + n + '칸이었어요' : u < 0 ? '추랑이가 밟는 순서를 외우세요' : !open ? n + '칸을 외우세요' : bad >= 0 ? '틀렸어요. ' + went + '칸까지 맞았어요' : mine ? '다 맞혔어요!' : A.play ? '같은 순서로 누르세요 ' + went + ' / ' + n : '모두 누르고 있어요'; K.plate(c, 90, 28, 320, 28, 'rgba(12,16,36,.88)', 14); K.text(c, s, 250, 47, 14.4, bad >= 0 ? C.red : mine ? C.mint : C.amber, 'center', .2);
      const again = ph === 'show' ? Math.floor((T - R.shownAt - 300) / 330) : -1, lit = demo >= 0 && u % q.gap < q.gap * .82 ? q.seq[demo] : again >= 0 && again < n ? q.seq[again] : -1;
      PADS.forEach((k, p) => { const [x, y] = mid(p), can = open && !mine && bad < 0 && A.play, over = can && A.ui.spot('pad' + p, x - S / 2, y - S / 2, S, S, () => press(p)), tap = t - (tapAt[p] || -1e9) < 150, big = lit === p ? 1.09 : tap ? .94 : over ? 1.03 : 1, w = S * big, dim = lit >= 0 && lit !== p || !open && lit < 0 && ph === 'ask'; K.cell(c, 'tiles', k, x - w / 2, y - w / 2, w, w, { alpha: dim ? .5 : 1 }); if (bad === p && !!mine) K.text(c, 'X', x, y + 16, 44, C.red, 'center', .2); if (open) K.text(c, String(p + 1), x - S / 2 + 12, y - S / 2 + 18, 11, C.ivory, 'center', .34); });
      // 발판에서 발판으로 뛰는 추랑이
      if (ph === 'ask' && u < n * q.gap + 200) { const j = clamp(Math.floor(u / q.gap), -1, n - 1), k = clamp((u - j * q.gap) / q.gap, 0, 1), [x0, y0] = j < 0 ? [250, 40] : mid(q.seq[j]), next = q.seq[j + 1], hop = clamp((k - .6) / .4, 0, 1), [x1, y1] = next === undefined ? [x0, y0] : mid(next); if (u >= -400 || j >= 0) { const g = j < 0 ? clamp((u + 400) / 400, 0, 1) : hop, up = Math.sin(g * Math.PI) * 32; if (j >= 0 || g > 0) K.person(c, null, x0 + (x1 - x0) * g, y0 + (y1 - y0) * g + 24 - up, g > 0 && g < 1 ? (g < .5 ? 17 : 19) : 4, 1.12, { dir: x1 < x0 ? -1 : 1 }); } }
      R.row(c, { y: 354 });
    },
  };
}
M.GAMES.simon = { art: ['tiles', 'rag'], make };
})();
