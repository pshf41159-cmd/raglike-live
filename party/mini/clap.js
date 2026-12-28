/* 369 게임. 둥글게 서서 차례로 수를 센다. 3, 6, 9가 들어간 수에서는 수를 말하지 않고 그 개수만큼 손뼉을 친다. 갈수록 빨라지고, 틀리거나 늦으면 기회를 하나 잃는다. 끝까지 남으면 이긴다.
   누구 차례인지는 라그 화면이 정하고, 걸린 시간은 저마다 제 화면에서 잰다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const FIRST = 3200, LEAST = 900, LATE = 900, OOPS = 1700, X = 250, Y = 196, SAY = ['', '짝!', '짝짝!'];      // 처음에 주는 시간, 가장 짧은 시간, 늦게 오는 답을 기다리는 시간, 틀렸을 때 멈추는 시간, 둥근 자리의 가운데
const claps = n => [...String(n)].filter(d => '369'.includes(d)).length;

function make(A) {
  const most = A.o.life, pace = A.o.pace === 'fast' ? .945 : .966;
  // n 지금 셀 수, cur 차례인 사람, at 차례가 온 때(라그 화면의 시각), lim 주어진 시간, last 바로 앞 사람이 한 것 {no, n, v 대답(-1 늦음), ok}
  let ring = [], n = 0, cur = -1, at = 0, lim = FIRST, last = null, ph = '', until = 0, done = false, turns = 0, saw = 0, sent = -1, lastAt = -1e9; const lost = new Map(), out = new Map();
  const here = no => !no || A.players().includes(no), alive = () => ring.filter(no => here(no) && !out.has(no)), rank = no => (out.has(no) ? out.get(no) : 1e4 - (lost.get(no) || 0)), order = () => ring.filter(here).sort((a, b) => rank(b) - rank(a));
  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) {
    const all = alive(); if (all.length < Math.min(2, ring.length)) { done = true; return; } let i = Math.max(-1, ring.indexOf(cur)); do i = (i + 1) % ring.length; while (!all.includes(ring[i]));
    cur = ring[i]; n++; turns++; if (n > 999) n = 1; at = Math.round(T); lim = Math.round(Math.max(LEAST, FIRST * pace ** turns)); ph = 'ask'; saw = now(); sent = -1; A.dirty();
  }
  function judge(v, T) {
    const ok = v === claps(n); last = { no: cur, n, v, ok }; lastAt = now(); A.loud(ok ? (v ? 'clap' : 'mark') : 'wrong', ok && !v ? .6 : 1); if (ok) { next(T); return; }
    lost.set(cur, (lost.get(cur) || 0) + 1); if (lost.get(cur) >= most) out.set(cur, n); turns = Math.max(0, turns - 5); ph = 'oops'; until = T + OOPS; A.dirty();
  }
  function say(v) { if (ph !== 'ask' || cur !== A.me || !A.play || sent === n) return; const t = now() - saw; if (t < 90) return; sent = n; if (A.host) judge(t > lim ? -1 : v, A.t()); else A.send('c', n, v, Math.round(t)); }
  return {
    start() { if (!A.host) return; ring = K.rng(A.seed).mix([0, ...A.players()]); cur = ring[ring.length - 1]; ph = 'wait'; until = A.t() + 1800; A.dirty(); },
    tick(T) { if (!A.host || done || !ph) return; if (ph === 'ask') { if (!here(cur)) { n--; next(T); } else if (T > at + lim + (cur ? LATE : 0)) judge(-1, T); } else if (T > until) next(T); },
    hear(no, [k, m, v, t]) { if (k === 'c' && ph === 'ask' && no === cur && m === n && [0, 1, 2].includes(v) && Number.isFinite(t)) judge(t > lim ? -1 : v, A.t()); },
    left(no) { lost.delete(no); }, free: no => out.has(no),
    state: () => ({ q: ring, n, c: cur, l: lim, p: ph, z: last && [last.no, last.n, last.v, last.ok ? 1 : 0], x: [...lost], o: [...out] }),
    ...(A.host ? {} : { state(d) {
      if (d.p === 'ask' && (ph !== 'ask' || d.n !== n || d.c !== cur)) { saw = now(); sent = -1; } ring = d.q || []; n = d.n; cur = d.c; lim = d.l; ph = d.p; const z = d.z; if (z && (!last || last.n !== z[1] || last.no !== z[0])) lastAt = now(); last = z ? { no: z[0], n: z[1], v: z[2], ok: !!z[3] } : null;
      lost.clear(); for (const [no, k] of d.x || []) lost.set(no, k); out.clear(); for (const [no, k] of d.o || []) out.set(no, k);
    } }),
    key(code, on, again) { const v = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2, ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2 }[code]; if (v === undefined) return false; if (on && !again) say(v); return true; },
    draw(c) {
      const t = now(), turn = ph === 'ask', mine = turn && cur === A.me && A.play, left = clamp(1 - (t - saw) / lim, 0, 1), all = ring.filter(here), k = all.length > 13 ? .62 : all.length > 8 ? .78 : .92, i0 = Math.max(0, all.indexOf(A.me)); K.back(c, 'bg_yard'); K.strip(c, A, '369 게임', undefined, 1, { mid: '3, 6, 9가 들어간 수에서는 손뼉' });
      // 내 자리가 늘 맨 아래에 온다. 뒤에 선 사람부터 그린다
      const spot = all.map((no, i) => { const a = Math.PI / 2 + (i - i0) / Math.max(1, all.length) * Math.PI * 2; return { no, x: X + Math.cos(a) * 196, y: Y + 34 + Math.sin(a) * 82 }; }).sort((a, b) => a.y - b.y);
      let front = false; const middle = () => { front = true; K.plate(c, X - 62, Y - 58, 124, 92, 'rgba(12,16,36,.9)', 16); const oops = ph === 'oops'; K.text(c, turn || oops ? String(oops ? last.n : n) : '준비', X, Y + (turn || oops ? 7 : 1), turn || oops ? 52 : 26, oops ? C.red : C.amber, 'center', .16); if (turn) { K.plate(c, X - 48, Y + 20, 96, 6, '#2a3560', 3); K.plate(c, X - 48, Y + 20, Math.max(6, 96 * left), 6, left < .35 ? '#ff8d78' : '#8fe3c4', 3); } else if (oops) K.text(c, last.v < 0 ? '늦었어요' : '손뼉 ' + (claps(last.n) ? claps(last.n) + '번' : '없음'), X, Y + 26, 11, C.ivory, 'center', .2); };
      for (const { no, x, y } of spot) {
        if (!front && y > Y + 34) middle(); const gone = out.has(no), me = turn && no === cur, was = last?.no === no && t - lastAt < 1100, bad = was && !last.ok, hop = me ? Math.abs(Math.sin(t / 130)) * 4 : 0;
        if (me) K.plate(c, x - 24 * k - 4, y - 5, 48 * k + 8, 10, 'rgba(255,208,138,.75)', 5); K.body(c, A, no, x, y - hop, { k: no ? k : k * .86, cell: gone ? 39 : bad ? 29 : was ? 6 : me ? 4 + Math.floor(t / 160) % 2 : Math.floor(t / 280 + x) % 4, rag: ['rag', gone || bad ? 9 : was ? 8 : me ? 5 : 4], alpha: gone ? .45 : 1, name: true });
        if (was) K.text(c, last.v < 0 ? '늦음!' : SAY[last.v] || String(last.n), x, y - (no ? 62 : 84) * k, 17, bad ? C.red : C.amber, 'center', .32); else if (!gone) K.says(c, A, no, x, y - 58 * k);
      }
      if (!front) middle(); const can = mine && sent !== n;
      if (A.play && !out.has(A.me)) [['수 말하기', 0], ['짝', 1], ['짝짝', 2]].forEach(([s, v], i) => A.ui.main('clap' + v, s, 62 + i * 128, 326, 120, 30, () => say(v), { size: 15, off: !can })); else K.text(c, A.play ? '탈락했어요. 끝까지 구경하세요' : '모두 둥글게 서서 수를 세고 있어요', X, 346, 12.4, C.ivory, 'center', .25);
      const rows = order().map(no => ({ no, text: out.has(no) ? '탈락' : '기회 ' + (most - (lost.get(no) || 0)), dim: out.has(no) })); K.ranks(c, A, 504, 28, 130, 328, rows, { title: '남은 기회' });
    },
    get over() { return A.host && done; },
    result() {
      const rows = order(); return { title: rows.length > 1 ? M.first(A, rows[0]) : n + '까지 셌어요', list: rows.map(no => [no, out.has(no) ? out.get(no) + '에서 탈락' : '끝까지 남음']) };
    },
  };
}
M.GAMES.clap = { art: ['rag'], make };
})();
