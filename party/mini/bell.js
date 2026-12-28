/* 과일 종 치기. 다섯 자리에 과일 카드가 한 장씩 차례로 뒤집힌다. 펼쳐진 카드에 같은 과일이 모두 합쳐 정확히 다섯 개가 되면 먼저 종을 치는 사람이 점수를 얻는다.
   카드가 뒤집힐 때를 앞서 알려 모두가 같은 때에 보고, 종은 저마다 제 화면에서 누른 때로 견준다. 소식이 늦게 오는 사람도 손해를 보지 않는다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const SEATS = 5, KIND = [3, 2, 6, 4], NAME = ['귤', '포도', '사과', '레몬'], PAY = [3, 2, 1], LEAD = 280, HOLD = 420, WIN = 2800, LOCK = 1300, FLIP = 190, KC = .46, CW = 176 * KC, CH = 240 * KC, X0 = 58, GAP = 96, Y0 = 102, BX = 250, BY = 326;
// 한 장에 그려진 개수가 나오는 만큼
const DECK = [1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5], SPOT = { 1: [[0, 0]], 2: [[0, -26], [0, 26]], 3: [[0, -32], [-17, 20], [17, 20]], 4: [[-17, -26], [17, -26], [-17, 26], [17, 26]], 5: [[-18, -31], [18, -31], [0, 0], [-18, 31], [18, 31]] }, SIZE = [0, 25, 21, 17, 16, 14.5];

function make(A) {
  // seats 자리마다 {f 과일, n 개수, at 뒤집히는 때, old 그 앞의 카드}, rings 이번에 맞게 친 사람 [번호, 때], winners 점수를 얻은 사람 [번호, 점수, 걸린 시간]
  const score = new Map(), locks = new Map(), misses = new Map(); let ph = '', until = 0, seats = Array(SEATS).fill(null), turn = 0, flipAt = 0, done = 0, rings = [], waitAt = 0, dry = 0, winners = [], which = -1, ended = false, bellAt = -1e9, mineAt = -1e9, wrongAt = -1e9;
  const everyone = () => [0, ...A.players()], face = (o, t) => (!o ? null : t >= o.at ? o : o.old), sums = t => { const n = [0, 0, 0, 0]; for (const o of seats) { const f = face(o, t); if (f) n[f.f] += f.n; } return n; }, five = t => sums(t).indexOf(5), any = n => Math.floor(Math.random() * n);

  // ---------- 라그 화면이 정하는 것 ----------
  function flip(T) {
    const n = [0, 0, 0, 0]; seats.forEach((o, i) => { if (o && i !== turn) n[o.f] += o.n; }); const fits = n.map((v, f) => [f, 5 - v]).filter(o => o[1] > 0 && o[1] < 6), want = Math.random() < (dry > 5 ? 1 : dry > 1 ? .36 : .12); let card = null;
    if (want && fits.length) card = fits[any(fits.length)]; else for (let i = 0; i < 30 && !card; i++) { const f = any(4), k = DECK[any(DECK.length)]; if (n[f] + k !== 5 && !n.some((v, q) => q !== f && v === 5)) card = [f, k]; } card ||= [any(4), DECK[any(DECK.length)]];
    const at = Math.round(T + LEAD), old = seats[turn]; seats[turn] = { f: card[0], n: card[1], at, old: old && { f: old.f, n: old.n } }; A.say({ c: [turn, card[0], card[1], at] }); turn = (turn + 1) % SEATS; dry = five(at) >= 0 ? 0 : dry + 1; flipAt = T + Math.max(980, 1620 - done * 80);
  }
  function deal(T) { ph = 'go'; seats = Array(SEATS).fill(null); turn = dry = 0; rings = []; waitAt = 0; winners = []; flipAt = T + 800; A.dirty(); }
  function press(no, t) {
    const T = A.t(); if (ph !== 'go' || !everyone().includes(no) || (locks.get(no) || 0) > t || rings.some(o => o[0] === no)) return; t = clamp(t, T - 1600, T + 60);
    if (five(t) < 0) { locks.set(no, t + LOCK); if (score.get(no)) score.set(no, score.get(no) - 1); misses.set(no, now()); A.say({ m: [no, score.get(no) || 0] }); return; } rings.push([no, t]); if (!waitAt) { waitAt = T + HOLD; which = five(t); } flipAt = Math.max(flipAt, waitAt + 60);
  }
  function award(T) { rings.sort((a, b) => a[1] - b[1]); const from = Math.max(...seats.filter(Boolean).map(o => o.at).filter(at => at <= rings[0][1])); winners = rings.slice(0, 3).map(([no, t], i) => { score.set(no, (score.get(no) || 0) + PAY[i]); return [no, PAY[i], Math.round(t - from)]; }); done++; ph = 'win'; until = T + WIN; A.loud('correct', .9); A.dirty(); }

  function ring() { const T = A.t(); if (!A.play || ph !== 'go' || T < 0 || T < (locks.get(A.me) || 0) || mineAt > 0 && T - mineAt < 500) return; mineAt = T; bellAt = now(); A.sfx('bell'); const ok = five(T) >= 0; if (!ok) { wrongAt = now(); if (!A.host) locks.set(A.me, T + LOCK); setTimeout(() => A.sfx('wrong', .5), 120); } if (A.host) press(0, T); else A.send('p', Math.round(T)); }
  return {
    free: () => false, get over() { return ended; }, start() { if (A.host) deal(A.t()); },
    tick(T) { for (const o of seats) if (o && !o.rang && T >= o.at) { o.rang = true; if (T < o.at + 500) A.sfx('flip', .5); } if (!A.host || ended || !ph) return; if (!A.players().length) { ended = true; return; } if (ph === 'win') { if (T > until) { if (done >= A.o.n) ended = true; else deal(T); } return; } if (waitAt) { if (T > waitAt) { waitAt = 0; award(T); } return; } if (T > flipAt) flip(T); },
    hear(no, [k, t]) { if (k === 'p' && Number.isFinite(t)) press(no, t); }, left(no) { score.delete(no); rings = rings.filter(o => o[0] !== no); if (!rings.length) waitAt = 0; },
    state: () => ({ p: ph, u: Math.round(until), n: done, q: seats.map(o => (o ? [o.f, o.n, o.at] : 0)), w: winners, i: which, s: [...score] }),
    ...(A.host ? {} : { state(d) { if (d.p === 'win' && ph !== 'win') bellAt = now(); ph = d.p; until = d.u; done = d.n; winners = d.w || []; which = d.i; seats = (d.q || []).map(o => (o ? { f: o[0], n: o[1], at: o[2], rang: true } : null)); while (seats.length < SEATS) seats.push(null); score.clear(); for (const [no, n] of d.s || []) score.set(no, n); } }),
    fast(d) { if (d.c) { const [i, f, n, at] = d.c, old = seats[i]; seats[i] = { f, n, at, old: old && { f: old.f, n: old.n } }; } if (d.m) { misses.set(d.m[0], now()); score.set(d.m[0], d.m[1]); } },
    down() { ring(); }, key(code, on, again) { if (code !== 'Space' && code !== 'Enter') return false; if (on && !again) ring(); return true; },
    draw(c, T) {
      const t = now(), lock = (locks.get(A.me) || 0) - T, can = A.play && ph === 'go' && T > 0; K.back(c, 'bg_board'); K.strip(c, A, '과일 종 치기', undefined, 0, { mid: Math.min(done + (ph === 'go' ? 1 : 0), A.o.n) + '번째 종 · 모두 ' + A.o.n + '번' });
      K.text(c, '같은 과일이 모두 합쳐 딱 다섯 개일 때 종을 치세요', BX, 42, 13, C.amber, 'center', .24);
      // 카드
      const show = (o, x, y, open, lit) => { K.put(c, 'fruitcard', open ? 0 : 1, 0, 0, 96, 128, KC); if (!open || !o) return; for (const [a, b] of SPOT[o.n]) K.put(c, 'fruit', KIND[o.f], a * .82, b * .82, 128, 128, SIZE[o.n] * .82 / 118 * (lit ? 1.12 + Math.sin(t / 110) * .05 : 1)); };
      seats.forEach((o, i) => {
        const x = X0 + i * GAP, y = Y0 + 22; K.plate(c, x - CW / 2 - 3, y - CH / 2 - 3, CW + 6, CH + 6, 'rgba(12,16,36,.5)', 9); if (!o) return; const u = clamp((T - o.at) / FLIP, 0, 1), cur = u > .5 ? o : o.old, lit = ph === 'win' && o.f === which; if (T < o.at && !o.old) return;
        c.save(); c.translate(x, y - (u > 0 && u < 1 ? Math.sin(u * Math.PI) * 9 : 0) - (lit ? Math.abs(Math.sin(t / 150)) * 5 : 0)); if (T >= o.at && u < 1) c.scale(Math.max(.04, Math.abs(Math.cos(u * Math.PI))), 1); show(cur, x, y, !!cur && (u > .5 || !!o.old), lit); c.restore();
      });
      // 종
      const hit = t - bellAt, near = can && A.P.over; if (near) A.ui.cursor = 'pointer'; K.put(c, 'bell', hit < 130 ? 1 : 0, BX, BY, 96, 168, hit < 130 ? .74 : .78, { rot: hit < 420 ? Math.sin(hit / 26) * .035 * (1 - hit / 420) : 0 });
      // 맞게 친 사람
      if (ph === 'win') winners.forEach(([no, n, ms], i) => { const x = [BX, BX - 128, BX + 128][i], y = i ? 272 : 236; K.plate(c, x - 58, y - 44, 116, 50, 'rgba(12,16,36,.92)', 10); K.face(c, A, no, x - 40, y - 19, 26); K.text(c, no === A.me && A.play && no ? '나' : A.name(no), x + 14, y - 24, 11, no === A.me && A.play ? C.mint : C.ivory, 'center', .2); K.text(c, '+' + n + '점 · ' + (ms / 1000).toFixed(2) + '초', x + 14, y - 7, 9.6, C.amber, 'center', .2); });
      else { const late = t - wrongAt < LOCK, near2 = [...misses].filter(([no, at]) => t - at < 1300 && no !== A.me).slice(-3); if (late) K.text(c, '다섯 개가 아니에요', BX, 214, 17, C.red, 'center', .28); else if (can && done < 1 && T < 7000) K.text(c, A.P.touch ? '아무 데나 누르면 종을 쳐요' : 'Space나 마우스로 종을 쳐요', BX, 214, 13, C.mint, 'center', .26); near2.forEach(([no], i) => { K.face(c, A, no, 52 + i * 46, 268, 24); K.text(c, '틀렸어요', 52 + i * 46, 292, 8.6, C.red, 'center', .24); }); }
      const own = score.get(A.me) || 0; if (A.play) { K.plate(c, 392, 296, 96, 48, 'rgba(12,16,36,.8)', 9); K.text(c, '내 점수', 440, 312, 9.6, C.soft, 'center', .2); K.text(c, own + '점', 440, 335, 18, lock > 0 ? C.dim : C.mint, 'center', .2); }
      const rows = everyone().map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '점', dim: t - (misses.get(o.no) || -1e9) < 1300 })); K.ranks(c, A, 502, 28, 130, 326, rows, { title: '점수', step: 19 });
    },
    result() { const rows = everyone().map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]); return { title: M.first(A, rows[0][0]), list: rows.map(([no, n]) => [no, n + '점']) }; },
  };
}
M.GAMES.bell = { art: ['fruitcard', 'fruit', 'bell'], make };
})();
