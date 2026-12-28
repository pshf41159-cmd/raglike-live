/* 다트 던지기. 흔들리는 조준점을 과녁 한가운데에 맞춰 던진다. 모두 한꺼번에 던지고, 같은 과녁에 꽂힌 것을 다 같이 본다. 뒤로 갈수록 과녁이 움직인다.
   어디에 꽂혔는지는 저마다 제 화면에서 정하고(과녁의 가운데에서 잰 자리), 점수는 라그 화면이 센다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// BK 과녁 그림의 배율, RINGS 안쪽부터 겹의 반지름(그림의 화소)과 점수, WOBBLE 조준점이 흔들리는 폭
const BK = .3, X = 214, Y = 194, RINGS = [[86, 10], [172, 8], [258, 6], [344, 4], [430, 2]], TIME = 8000, FLY = 260, SHOW = 3300, WOBBLE = 31, NOTE = ['가만히 있는 과녁', '좌우로 움직이는 과녁', '위아래로 움직이는 과녁', '둥글게 도는 과녁'];
const worth = (x, y) => { const d = Math.hypot(x, y); for (const [r, n] of RINGS) if (d <= r) return n; return 0; };

function make(A) {
  // shots {번호: [x, y, 던진 때]} 과녁의 가운데에서 잰 그림의 화소
  let i = -1, ph = '', from = 0, until = 0, shots = new Map(), mine = null, done = false, stuck = 0, rang = false; const score = new Map(), plays = T => ph === 'aim' && A.play && !mine && T >= from && T < until;
  // 움직임의 종류. 첫 번째는 가만히 있고 그다음부터 번갈아 움직인다
  const kind = n => (n < 1 ? 0 : 1 + (n - 1) % 3), place = T => { const k = kind(i), v = Math.min(1.6, .8 + i * .11), u = Math.max(0, T - from) / 1000 * v * 2; return [X + (k === 1 ? Math.sin(u) * 52 : k === 3 ? Math.sin(u) * 38 : 0), Y + (k === 2 ? Math.sin(u) * 24 : k === 3 ? (1 - Math.cos(u)) * 13 - 13 : 0)]; };
  // 조준점의 흔들림. 모두 같은 때에 같은 만큼 흔들린다
  function hand(T) { const u = (T - from) / 1000, a = A.seed % 97 + i * 5, w = WOBBLE * (1 - .3 * clamp(u / 6, 0, 1)); return [Math.sin(u * 2.5 + a) * w * .72 + Math.sin(u * 4.3 + a * 2.1) * w * .42, Math.cos(u * 2.05 + a * 1.3) * w * .72 + Math.sin(u * 3.7 + a * .7) * w * .42]; }
  const aim = T => { const [a, b] = hand(T); return [(A.P.over ? clamp(A.P.x, 10, 430) : X) + a, (A.P.over ? clamp(A.P.y, 30, 350) : Y) + b]; };

  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) { if (i + 1 >= A.o.n || !A.players().length && T > 3000) { done = true; return; } i++; ph = 'aim'; from = Math.round(T + 700); until = from + TIME; shots = new Map(); mine = null; rang = false; stuck = 0; A.loud('ready', .6); A.dirty(); }
  function hit(no, x, y) { if (ph !== 'aim' || shots.has(no) || ![x, y].every(Number.isFinite)) return; shots.set(no, [Math.round(clamp(x, -999, 999)), Math.round(clamp(y, -999, 999)), Math.round(A.t())]); const n = worth(x, y); if (n) score.set(no, (score.get(no) || 0) + n); A.dirty(); }
  function shoot() { const T = A.t(); if (!plays(T)) return; const [x, y] = aim(T), [bx, by] = place(T), at = [Math.round((x - bx) / BK), Math.round((y - by) / BK)]; mine = { x: at[0], y: at[1], t: T, sx: x, sy: y }; A.sfx('throw', .7); if (A.host) hit(0, ...at); else A.send('d', i, ...at); }
  return {
    free: () => false, get over() { return A.host && done; }, start() { if (A.host) next(A.t()); },
    tick(T) {
      if (mine && !rang && T > mine.t + FLY) { rang = true; const n = worth(mine.x, mine.y), [bx, by] = place(T); A.sfx(n ? 'dart' : 'wrong', .9); A.spark.word(bx + mine.x * BK, by + mine.y * BK - 14, n ? (n > 9 ? '한가운데! +' : '+') + n : '빗나갔어요', n > 9 ? C.amber : n ? C.ivory : C.red, n > 9 ? 20 : 15); if (n > 9) A.sfx('cheer', .5); }
      const others = [...shots.keys()].filter(no => !(no === A.me && A.play)).length; if (others > stuck) { stuck = others; if (ph === 'aim') A.sfx('dart', .35); } if (!A.host || done || !ph) return;
      if (ph === 'aim') { if ([0, ...A.players()].every(no => shots.has(no))) until = Math.min(until, T + 700); if (T > until + (T > from + TIME ? 450 : 0)) { ph = 'show'; until = T + SHOW; A.loud('turn', .6); A.dirty(); } } else if (T > until) next(T);
    },
    down() { if (!A.P.touch) shoot(); }, up() { if (A.P.touch) shoot(); }, key(code, on, again) { if (code !== 'Space') return false; if (on && !again) shoot(); return true; },
    hear(no, [k, a, x, y]) { if (k === 'd' && a === i && A.players().includes(no)) hit(no, x, y); }, left(no) { shots.delete(no); score.delete(no); },
    state: () => ({ i, p: ph, f: from, u: Math.round(until), h: [...shots].map(([no, s]) => [no, ...s]), s: [...score] }),
    ...(A.host ? {} : { state(d) { if (d.i !== i) { mine = null; rang = false; stuck = 0; } i = d.i; ph = d.p; from = d.f; until = d.u; shots = new Map((d.h || []).map(([no, ...s]) => [no, s])); score.clear(); for (const [no, n] of d.s || []) score.set(no, n); } }),
    draw(c, T) {
      const show = ph === 'show', freeze = show ? until - SHOW : T, [bx, by] = place(freeze), aiming = plays(T); K.back(c, 'bg_board'); K.put(c, 'target', 0, bx, by, 450, 450, BK);
      RINGS.forEach(([r, n], k) => K.text(c, String(n), bx, by - (k ? (r + RINGS[k - 1][0]) / 2 : 0) * BK + 4, k ? 9.4 : 11, 'rgba(255,253,246,.9)', 'center', .3));
      // 꽂힌 다트. 내 것은 맨 위에
      const list = [...shots].filter(([no]) => !(no === A.me && A.play)), dart = (no, x, y, top) => { const px = bx + x * BK, py = by + y * BK; K.put(c, 'dart', no === A.me && A.play ? 2 : no ? 1 : 0, px, py, 80, 100, .3); if (show || top) K.text(c, no === A.me && A.play ? '나' : A.name(no), px, py + 13, top ? 10.4 : 8.4, top ? C.mint : no ? C.ivory : C.amber, 'center', .36); };
      for (const [no, [x, y]] of list) if (worth(x, y) || Math.hypot(x, y) < 560) dart(no, x, y); if (mine) { const u = clamp((T - mine.t) / FLY, 0, 1); if (u < 1) { const px = bx + mine.x * BK, py = by + mine.y * BK; K.put(c, 'dart', 3, 214 + (px - 214) * u, 350 + (py - 350) * u - Math.sin(u * Math.PI) * 30, 80, 80, .62 - .34 * u); } else dart(A.me, mine.x, mine.y, true); }
      if (aiming) { const [x, y] = aim(T); A.ui.cursor = 'none'; for (const [w, color] of [[4.4, '#10162e'], [2, '#fffdf6']]) { c.strokeStyle = color; c.lineWidth = w; c.beginPath(); c.arc(x, y, 11, 0, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x + a * 6, y + b * 6); c.lineTo(x + a * 18, y + b * 18); } c.stroke(); } K.plate(c, x - 1.8, y - 1.8, 3.6, 3.6, '#ff6b5e', 1.8); }
      K.strip(c, A, '다트 던지기 ' + Math.max(1, i + 1) + ' / ' + A.o.n, ph === 'aim' ? clamp(until - T, 0, TIME) : undefined, TIME, { mid: show ? '결과' : '' });
      const best = show ? [...shots].map(([no, [x, y]]) => [no, worth(x, y)]).sort((a, b) => b[1] - a[1])[0] : null, say = show ? (best?.[1] ? '이번에는 ' + K.who(A, best[0]) + ' ' + best[1] + '점으로 가장 잘 던졌어요' : '이번에는 아무도 못 맞혔어요') : T < from ? NOTE[kind(i)] : !A.play ? '모두 던지고 있어요' : mine ? '던졌어요' : A.P.touch ? '손가락으로 겨누고 떼면 던져요' : '조준점이 가운데에 왔을 때 누르세요'; K.plate(c, 34, 330, 360, 25, 'rgba(12,16,36,.88)', 12); K.text(c, say, 214, 347, 12, show ? C.amber : mine ? C.mint : C.ivory, 'center', .22);
      const now1 = no => { const s = shots.get(no); return s && (show || !A.play || no !== A.me || rang) ? worth(s[0], s[1]) : null; }, rows = [0, ...A.players()].map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => { const v = now1(o.no); return { no: o.no, text: (v === null ? '' : '+' + v + '  ') + o.n + '점' }; }); K.ranks(c, A, 442, 28, 190, 326, rows, { title: '점수' });
    },
    result() { const rows = [0, ...A.players()].map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]); return { title: M.first(A, rows[0][0]), list: rows.map(([no, n]) => [no, n + '점']) }; },
  };
}
M.GAMES.darts = { art: ['target', 'dart'], make };
})();
