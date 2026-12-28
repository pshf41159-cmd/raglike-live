/* 빙고. 저마다 1부터 25까지 적힌 판을 하나씩 갖는다. 라그와 추랑이들이 번갈아 숫자를 부르고, 추랑이들이 부를 숫자는 투표로 정한다. 먼저 정해진 줄 수를 채우면 이긴다.
   판은 씨앗과 번호로 만들어서 라그 화면도 모두의 판을 안다. 부른 숫자와 표는 라그 화면이 정한다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const SET = 12000, TURN = 10000, CALL = 1500, X = 16, Y = 32, S = 62, LINES = [];
for (let i = 0; i < 5; i++) { LINES.push([0, 1, 2, 3, 4].map(k => i * 5 + k), [0, 1, 2, 3, 4].map(k => k * 5 + i)); } LINES.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]);

function make(A) {
  // ph: set 판을 고르는 중, turn 부를 숫자를 고르는 중, call 부른 숫자를 보여 주는 중, end 끝. mixes {번호: 판을 다시 섞은 횟수}, called 부른 차례대로, team 0 라그 1 추랑이들
  let ph = '', until = 0, team = 0, turnNo = 0, done = false, mine = 0, told = '', tellAt = 0, mixAt = -1e9, seen = 0, seenLines = 0, over = 0; const mixes = new Map(), kept = new Map(), votes = new Map(); let called = [], callAt = 0, tally = new Map(), lines = new Map();
  const board = no => { const k = no + '|' + (mixes.get(no) || 0); if (!kept.has(k)) { if (kept.size > 160) kept.clear(); kept.set(k, K.rng(A.seed + no * 7919 + (mixes.get(no) || 0) * 104729).mix(Array.from({ length: 25 }, (_, i) => i + 1))); } return kept.get(k); };
  const filled = no => { const b = board(no), on = new Set(called); return LINES.filter(l => l.every(i => on.has(b[i]))); }, everyone = () => [0, ...A.players()], view = () => (A.play ? A.me : 0), canCall = () => ph === 'turn' && (A.host ? team === 0 : A.play && team === 1);
  const count = () => { const m = new Map(); for (const v of votes.values()) m.set(v, (m.get(v) || 0) + 1); return m; };

  // ---------- 라그 화면이 정하는 것 ----------
  function turn(T) { ph = 'turn'; team = turnNo % 2; turnNo++; votes.clear(); mine = 0; until = T + TURN; if (team && !A.players().length) turn(T); }
  function call(n, T) { called.push(n); callAt = T; ph = 'call'; until = T + CALL; for (const no of everyone()) lines.set(no, filled(no).length); A.loud('mark'); if (everyone().some(no => lines.get(no) >= A.o.goal)) { ph = 'end'; until = T + 3400; over = T; A.loud('bingo'); } }
  function close(T) { const m = count(), best = Math.max(0, ...m.values()), free = Array.from({ length: 25 }, (_, i) => i + 1).filter(n => !called.includes(n)), list = best ? [...m].filter(([, k]) => k === best).map(([n]) => n) : free; if (!list.length) { done = true; return; } call(list[Math.floor(Math.random() * list.length)], T); }
  // ---------- 누른 것 ----------
  function choose(n) { if (!canCall() || called.includes(n)) return; if (A.host) { A.sfx('move'); call(n, A.t()); return; } mine = n; A.send('v', turnNo, n); A.sfx('move', .9); }
  function shuffle() { if (ph !== 'set' || !A.play || now() - mixAt < 350) return; mixAt = now(); const n = (mixes.get(A.me) || 0) + 1; mixes.set(A.me, n); A.sfx('shuffle', .7); if (!A.host) A.send('b', n); }
  return {
    free: () => false, start() { if (A.host) { ph = 'set'; until = A.t() + SET; } },
    tick(T) {
      if (called.length > seen) { seen = called.length; const n = filled(view()).length; if (n > seenLines && A.play) { A.sfx('line', .8); A.spark.word(X + S * 2.5, Y + S * 2.5, n + '줄!', C.amber, 30); } seenLines = n; }
      if (!A.host || done || !ph) return;
      if (ph === 'turn' && team && votes.size && votes.size >= A.players().length) until = Math.min(until, T + 900);
      if (T > until) { if (ph === 'set' || ph === 'call') turn(T); else if (ph === 'turn') close(T); else if (ph === 'end') done = true; } if (called.length >= 25 && ph === 'turn') done = true;
      if (ph === 'turn' && team && now() - tellAt > Math.max(330, A.gap() * 1.5)) { const v = [...count()], s = turnNo + JSON.stringify(v); if (s !== told) { told = s; tellAt = now(); A.say({ v, k: turnNo }); } }
    },
    down(x, y) { const col = Math.floor((x - X) / S), row = Math.floor((y - Y) / S); if (col < 0 || col > 4 || row < 0 || row > 4) return; if (ph === 'set') shuffle(); else choose(board(view())[row * 5 + col]); },
    key(code, on, again) { if (code !== 'Space') return false; if (on && !again) shuffle(); return true; },
    hear(no, [k, a, b]) { if (k === 'b' && Number.isInteger(a) && a >= 0 && a < 1e5 && !called.length) mixes.set(no, a); if (k === 'v' && ph === 'turn' && team && a === turnNo && Number.isInteger(b) && b > 0 && b < 26 && !called.includes(b)) votes.set(no, b); },
    left(no) { votes.delete(no); lines.delete(no); }, state: () => ({ p: ph, u: Math.round(until), t: team, k: turnNo, c: called, m: [...mixes], l: ph === 'set' ? [] : everyone().map(no => [no, lines.get(no) || 0]) }),
    ...(A.host ? {} : { state(d) {
      const own = mixes.get(A.me); if (d.k !== turnNo) { mine = 0; tally = new Map(); } if ((d.c || []).length > called.length) callAt = A.t(); if (d.p === 'end' && ph !== 'end') over = A.t(); if (d.p === 'turn' && ph !== 'turn' && d.t === 1 && A.play) A.sfx('turn', .6);
      ph = d.p; until = d.u; team = d.t; turnNo = d.k; called = d.c || []; mixes.clear(); for (const [no, n] of d.m || []) mixes.set(no, n); if (own !== undefined && ph === 'set') mixes.set(A.me, own); lines = new Map(d.l || []);
    } }),
    fast(d) { if (d.k === turnNo && Array.isArray(d.v)) tally = new Map(d.v); },
    draw(c, T) {
      const t = now(), me = view(), b = board(me), on = new Set(called), full = filled(me), bright = new Set(full.flat()), can = canCall(), m = A.host ? count() : tally, top = Math.max(0, ...m.values()), last = called[called.length - 1]; K.back(c, 'bg_board'); K.plate(c, X - 5, Y - 4, S * 5 + 10, S * 5 + 8, '#1a2145', 9);
      const col = Math.floor((A.P.x - X) / S), row = Math.floor((A.P.y - Y) / S), hot = A.P.over && col >= 0 && col < 5 && row >= 0 && row < 5 ? row * 5 + col : -1;
      b.forEach((n, i) => {
        const x = X + i % 5 * S, y = Y + Math.floor(i / 5) * S, mark = on.has(n), pick = can && !mark && (i === hot || n === mine), new1 = n === last && T - callAt < 1400, votesFor = m.get(n) || 0; if (pick) A.ui.cursor = 'pointer';
        K.plate(c, x + 2, y + 2, S - 4, S - 4, mark ? (bright.has(i) ? '#e0a04b' : '#3d8f74') : pick ? '#46599c' : '#2a3667', 8); if (new1) { c.strokeStyle = '#fffdf6'; c.lineWidth = 3; c.beginPath(); c.roundRect(x + 3, y + 3, S - 6, S - 6, 7); c.stroke(); }
        K.text(c, String(n), x + S / 2, y + S / 2 + 9, new1 ? 29 : 24, mark ? '#fffdf6' : C.ivory, 'center', .16); if (ph === 'turn' && team && votesFor) { K.plate(c, x + S - 27, y + 4, 23, 13, votesFor === top ? '#ffd08a' : '#d6dcec', 6.5); K.text(c, votesFor + '표', x + S - 15.5, y + 13.8, 8.2, C.ink, 'center', 0); }
      });
      for (const l of full) { const a = l[0], z = l[4]; c.strokeStyle = 'rgba(255,253,246,.85)'; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(X + (a % 5 + .5) * S, Y + (Math.floor(a / 5) + .5) * S); c.lineTo(X + (z % 5 + .5) * S, Y + (Math.floor(z / 5) + .5) * S); c.stroke(); }
      K.strip(c, A, A.play ? '빙고' : '빙고 · 라그의 판', ph === 'set' || ph === 'turn' ? until - T : undefined, ph === 'set' ? SET : TURN, { mid: ph === 'end' ? '빙고!' : '' }); K.panel(c, 344, 28, 288, 150);
      const say = (a, d, color = C.amber) => { K.text(c, a, 488, 62, 17, color, 'center', .22); if (d) K.block(c, d, 488, 84, 10.6, 252, { align: 'center', color: C.soft }); };
      if (ph === 'set') { say('마음에 드는 판을 고르세요', '누를 때마다 숫자가 다시 섞여요. 시간이 다 되면 이 판으로 시작해요.'); if (A.play) A.ui.main('mix', '다시 섞기 (Space)', 408, 124, 160, 34, shuffle, { size: 13.4 }); }
      else if (ph === 'turn') { if (can) say(A.host ? '부를 숫자를 누르세요' : '부를 숫자에 투표하세요', A.host ? '내 판에서 숫자 하나를 누르면 모두의 판에서 지워져요.' : '표가 가장 많은 숫자가 모두의 판에서 지워져요.', C.mint); else say(team ? '추랑이들이 고르고 있어요' : '라그가 고르고 있어요', team ? '표가 가장 많은 숫자를 불러요.' : '', C.ivory); K.face(c, A, team ? A.players()[Math.floor(t / 900) % Math.max(1, A.players().length)] || 0 : 0, 488, 142, 44); }
      else if (last) { const who = everyone().filter(no => (lines.get(no) || 0) >= A.o.goal); if (ph === 'end') { say('빙고!', who.slice(0, 4).map(no => (no ? A.name(no) + ' 님' : '라그')).join(', ') + (who.length > 4 ? ' 외 ' + (who.length - 4) + '명' : '')); who.slice(0, 5).forEach((no, i, a) => K.body(c, A, no, 488 + (i - (a.length - 1) / 2) * 44, 168, { cell: 6 + Math.floor(t / 170) % 2, rag: ['rag', 8], k: .8 })); } else { K.text(c, team ? '추랑이들이 부른 숫자' : '라그가 부른 숫자', 488, 60, 13, C.ivory, 'center', .2); K.text(c, String(last), 488, 140, 66 * (T - callAt < 160 ? 1.25 : 1), C.amber, 'center', .18); } }
      K.text(c, '부른 숫자', 348, 193, 10, C.dim, 'left', .2); K.text(c, called.slice(-11).join('  ') || '아직 없어요', 402, 193, 10.6, C.ivory, 'left', .2);
      const rows = everyone().map(no => ({ no, n: lines.get(no) || 0 })).sort((p, q) => q.n - p.n).map(o => ({ no: o.no, text: o.n + '줄' })); K.ranks(c, A, 344, 200, 288, 156, rows, { title: '먼저 ' + A.o.goal + '줄을 채우면 이겨요' });
    },
    get over() { return A.host && done; },
    result() { const rows = everyone().sort((a, b) => (lines.get(b) || 0) - (lines.get(a) || 0)), won = rows.filter(no => (lines.get(no) || 0) >= A.o.goal); return { title: won.length > 1 ? won.length + '명이 함께 빙고를 했어요' : won.length ? K.who(A, won[0]) + ' 빙고를 했어요' : M.first(A, rows[0]), list: rows.map(no => [no, (lines.get(no) || 0) + '줄', ...(won.length > 1 && won.includes(no) ? [5] : [])]) }; },
  };
}
M.GAMES.bingo = { art: ['rag'], make };
})();
