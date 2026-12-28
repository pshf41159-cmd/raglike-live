/* 사다리 타기. 세로줄을 하나 고르고, 저마다 가로줄을 그은 뒤에 다 같이 내려간다. 닿은 곳에 적힌 만큼 점수를 얻는다.
   가로줄은 시간이 끝날 때까지 늘어나므로 끝까지 결과를 알 수 없다. 줄과 점수는 라그 화면이 정하고, 내려가는 모습은 저마다 같은 줄을 보고 셈한다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// 줄 수에 따른 점수들. ROWS 두 세로줄 사이에 가로줄을 놓을 수 있는 자리의 수
const PRIZE = { 5: [5, 3, 1, 0, 0], 6: [5, 3, 2, 1, 0, 0], 7: [5, 3, 2, 1, 1, 0, 0], 8: [5, 3, 2, 1, 1, 0, 0, 0], 9: [5, 3, 2, 2, 1, 1, 0, 0, 0], 10: [5, 3, 3, 2, 2, 1, 1, 0, 0, 0] }, ROWS = 8;
const PICK = 11000, ADD = 16000, OPEN = 1100, SHOW = 4400, SPEED = .115, TOP = 92, LOW = 284, STEP = (LOW - TOP) / (ROWS + 1), MORE = 2;      // SPEED 1밀리초에 가는 길이, MORE 라그가 그을 수 있는 수
const TONE = ['#e86a5e', '#f0a043', '#e6cf4a', '#74c67f', '#4fbcb4', '#5fa0ee', '#8f86ee', '#c77be0', '#f08ab8', '#b9a48c'];

function make(A) {
  // cols 세로줄 수, prize 줄마다의 점수, rungs {자리: 그은 사람(-1은 처음부터 있던 것)}, picks {번호: 고른 줄}
  let i = -1, ph = '', until = 0, startAt = 0, cols = 5, prize = [], rungs = new Map(), picks = new Map(), used = new Map(), mine = -1, sent = 0, done = false, ways = null, rang = 0, longest = 0; const score = new Map();
  const x0 = () => 320 - (cols - 1) * gap() / 2, gap = () => Math.min(84, 540 / (cols - 1)), px = k => x0() + k * gap(), slot = (g, r) => g * ROWS + r, level = (g, r) => TOP + STEP * (r + (g % 2 ? 1.3 : .8)), left = no => (no ? 1 : MORE) - (used.get(no) || 0);

  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) {
    if (i + 1 >= A.o.n || !A.players().length) { done = true; return; } i++; cols = clamp(A.players().length + 2, 5, 10); prize = PRIZE[cols].slice().sort(() => Math.random() - .5); rungs = new Map(); picks = new Map(); used = new Map(); mine = -1; ways = null;
    for (let g = 0; g < cols - 1; g++) { const all = Array.from({ length: ROWS }, (_, r) => r).sort(() => Math.random() - .5); for (const r of all.slice(0, 2)) rungs.set(slot(g, r), -1); } ph = 'pick'; until = T + PICK; A.loud('ready', .6); A.dirty();
  }
  function lay(no, at) { if (ph !== 'add' || left(no) < 1 || !Number.isInteger(at) || at < 0 || at >= (cols - 1) * ROWS || rungs.has(at)) return false; rungs.set(at, no); used.set(no, (used.get(no) || 0) + 1); A.loud('piece', .6); A.dirty(); return true; }
  function run(T) { ph = 'run'; startAt = Math.round(T + OPEN); trace(); until = startAt + longest / SPEED + 700; A.loud('drums', .7); A.dirty(); }
  function settle(T) { for (const [no, k] of picks) { const n = prize[ways[k].end]; if (n) score.set(no, (score.get(no) || 0) + n); } ph = 'show'; until = T + SHOW; A.loud('reveal', .9); A.dirty(); }

  // ---------- 어느 화면에서나 ----------
  // k째 줄에서 내려가는 길. pts 꺾이는 곳들, end 닿는 줄, long 길이
  function way(k) {
    const pts = [[px(k), TOP]]; let at = k, y = TOP; const all = [...rungs.keys()].map(s => { const g = Math.floor(s / ROWS); return { g, y: level(g, s % ROWS) }; }).sort((a, b) => a.y - b.y);
    for (const o of all) { if (o.y <= y || o.g !== at && o.g !== at - 1) continue; pts.push([px(at), o.y]); at = o.g === at ? at + 1 : at - 1; pts.push([px(at), o.y]); y = o.y; } pts.push([px(at), LOW]); let long = 0; for (let j = 1; j < pts.length; j++) long += Math.abs(pts[j][0] - pts[j - 1][0]) + Math.abs(pts[j][1] - pts[j - 1][1]); return { pts, end: at, long };
  }
  function trace() { ways = Array.from({ length: cols }, (_, k) => way(k)); longest = Math.max(...ways.map(o => o.long)); }
  // 길을 따라 far만큼 간 자리까지의 점들
  function part(o, far) { const out = [o.pts[0]]; for (let j = 1; j < o.pts.length; j++) { const [a, b] = o.pts[j - 1], [x, y] = o.pts[j], d = Math.abs(x - a) + Math.abs(y - b); if (far <= d) { const u = d ? far / d : 1; out.push([a + (x - a) * u, b + (y - b) * u]); return out; } far -= d; out.push([x, y]); } return out; }
  function choose(k) { if (ph !== 'pick' || !A.play || k < 0 || k >= cols || mine === k) return; mine = k; picks.set(A.me, k); A.sfx('move', .8); if (A.host) A.dirty(); else A.send('c', i, k); }
  function near(x, y) { let best = -1, far = 20; for (let g = 0; g < cols - 1; g++) { if (x < px(g) - 4 || x > px(g + 1) + 4) continue; for (let r = 0; r < ROWS; r++) { const d = Math.abs(level(g, r) - y); if (d < far && !rungs.has(slot(g, r))) { far = d; best = slot(g, r); } } } return best; }
  function put(x, y) { if (ph !== 'add' || !A.play || left(A.me) < 1) return; const at = near(x, y); if (at < 0) return; if (A.host) { lay(0, at); return; } if (now() - sent < 700) return; sent = now(); A.send('r', i, at); }
  return {
    free: () => false, get over() { return A.host && done; }, start() { if (A.host) next(A.t()); },
    tick(T) {
      if (ph === 'run' && ways) { const n = T < startAt ? 0 : Math.floor((T - startAt) / 210) + 1; if (n > rang) { rang = n; if (T < startAt + longest / SPEED) A.sfx('step', .4); } }
      if (!A.host || done || !ph) return; const all = [0, ...A.players()];
      if (ph === 'pick') { if (all.every(no => picks.has(no))) until = Math.min(until, T + 900); if (T > until) { for (const no of all) if (!picks.has(no)) picks.set(no, Math.floor(Math.random() * cols)); mine = picks.get(0); ph = 'add'; until = T + ADD; A.loud('page', .8); A.dirty(); } }
      else if (ph === 'add') { if (all.every(no => left(no) < 1)) until = Math.min(until, T + 1200); if (T > until) { rang = 0; run(T); } } else if (ph === 'run' && T > until) settle(T); else if (ph === 'show' && T > until) next(T);
    },
    down(x, y) { if (ph === 'pick') choose(Math.round((x - x0()) / gap())); else put(x, y); }, key(code, on, again) { const n = /^(?:Digit|Numpad)(\d)$/.exec(code); if (!n || ph !== 'pick') return false; if (on && !again) choose((+n[1] + 9) % 10); return true; },
    hear(no, [k, a, b]) { if (a !== i || !A.players().includes(no)) return; if (k === 'c' && ph === 'pick' && Number.isInteger(b) && b >= 0 && b < cols) { picks.set(no, b); A.dirty(); } if (k === 'r' && ph === 'add' && !lay(no, b)) A.tell(no, { x: 1 }); },
    left(no) { picks.delete(no); score.delete(no); used.delete(no); }, told(d) { if (d.x) { sent = 0; A.tip('다른 사람이 먼저 그은 자리예요. 다른 자리를 눌러 주세요.'); } },
    state: () => ({ i, p: ph, u: Math.round(until), a: startAt, n: cols, q: ph === 'pick' ? [] : prize, r: [...rungs], c: [...picks], d: [...used], s: [...score] }),
    ...(A.host ? {} : { state(d) {
      const was = rungs.size, old = ph; if (d.i !== i) { mine = -1; ways = null; } i = d.i; ph = d.p; until = d.u; startAt = d.a; cols = clamp(+d.n || 5, 5, 10); prize = d.q || []; rungs = new Map(d.r || []); picks = new Map(d.c || []); used = new Map(d.d || []); if (ph === 'pick' && mine >= 0) picks.set(A.me, mine); else if (picks.has(A.me)) mine = picks.get(A.me);
      score.clear(); for (const [no, n] of d.s || []) score.set(no, n); if (ph === 'run' && old !== 'run') rang = 0; if (ph === 'run' || ph === 'show') trace(); else if (rungs.size > was && old === 'add') ways = null;
    } }),
    draw(c, T) {
      const t = now(), show = ph === 'show', run = ph === 'run', hide = ph === 'pick', far = show ? 1e9 : run ? Math.max(0, T - startAt) * SPEED : 0; K.back(c, 'bg_board'); K.strip(c, A, '사다리 타기 ' + Math.max(1, i + 1) + ' / ' + A.o.n, hide || ph === 'add' ? until - T : undefined, hide ? PICK : ADD, { mid: run ? '내려가는 중' : show ? '결과' : '' }); if (!ph) return;
      K.panel(c, x0() - 44, 60, (cols - 1) * gap() + 88, 262); const stick = (x, y, w, h, color) => { K.plate(c, x - 1.4, y - 1.4, w + 2.8, h + 2.8, '#10162e', 3); K.plate(c, x, y, w, h, color, 2); };
      // 가로줄과 세로줄
      const spot = ph === 'add' && A.play && left(A.me) > 0 && A.P.over ? near(A.P.x, A.P.y) : -1; if (spot >= 0) { const g = Math.floor(spot / ROWS); A.ui.cursor = 'pointer'; K.plate(c, px(g), level(g, spot % ROWS) - 2.6, gap(), 5.2, 'rgba(164,218,203,.62)', 2); }
      if (!hide) for (const [s, no] of rungs) { const g = Math.floor(s / ROWS), y = level(g, s % ROWS); stick(px(g), y - 2, gap(), 4, no < 0 ? '#d6dcec' : no === A.me && A.play ? C.mint : '#ffd9a0'); }
      for (let k = 0; k < cols; k++) stick(px(k) - 2, TOP, 4, LOW - TOP, '#f7f0de'); if (!hide) for (const [s, no] of rungs) if (no >= 0) { const g = Math.floor(s / ROWS); K.face(c, A, no, px(g) + gap() / 2, level(g, s % ROWS), 15); }
      // 내려간 길. 긋는 동안에는 내 길만 옅게 보여 준다
      const path = (pts, color, wide) => { c.strokeStyle = color; c.lineWidth = wide; c.lineJoin = c.lineCap = 'round'; c.beginPath(); pts.forEach(([x, y], j) => (j ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
      if (ph === 'add' && A.play && mine >= 0) path(way(mine).pts, 'rgba(143,227,196,.55)', 7); const on = new Set(picks.values());
      if ((run || show) && ways) for (const k of [...on].sort((a, b) => (a === mine) - (b === mine))) path(part(ways[k], far), TONE[k], k === mine && A.play ? 7 : 4.6);
      // 아래의 점수
      for (let k = 0; k < cols; k++) { const got = show && [...on].some(q => ways[q]?.end === k), n = prize[k]; K.plate(c, px(k) - 19, LOW + 3, 38, 25, hide ? '#33406b' : n === 5 ? '#c9813a' : n ? '#3b5a9c' : '#4a4f66', 7); if (got) { c.strokeStyle = C.amber; c.lineWidth = 2; c.beginPath(); c.roundRect(px(k) - 19, LOW + 3, 38, 25, 7); c.stroke(); } K.text(c, hide ? '?' : n ? n + '점' : '꽝', px(k), LOW + 20.6, 12.4, hide ? C.dim : '#fffdf6', 'center', .2); }
      // 사람들
      for (let k = 0; k < cols; k++) {
        const who = [...picks].filter(o => o[1] === k).map(o => o[0]).sort((a, b) => (b === A.me) - (a === A.me)), can = hide && A.play, over = can && A.P.over && Math.abs(A.P.x - px(k)) < gap() / 2; if (over) A.ui.cursor = 'pointer'; if (hide) { K.plate(c, px(k) - 17, TOP - 27, 34, 26, mine === k ? '#a4dacb' : over ? '#46599c' : '#2f3f7a', 8); K.text(c, String(k + 1), px(k), TOP - 9, 14, mine === k ? C.ink : C.ivory, 'center', mine === k ? 0 : .2); }
        const [x, y] = (run || show) && ways ? part(ways[k], far).pop() : [px(k), TOP], step = Math.min(15, 44 / Math.max(1, who.length)), goal = show && prize[ways?.[k]?.end], go = run && T > startAt && far < ways[k].long; who.slice(0, 6).reverse().forEach((no, j, list) => {
          const q = list.length - 1 - j, xx = x + (q - (list.length - 1) / 2) * step, yy = hide ? TOP - 28 : show ? LOW + 1 : y + (run && T > startAt ? 7 : -2); K.body(c, A, no, xx, yy, { cell: show ? (goal ? 6 + Math.floor(t / 170 + no) % 2 : 39) : go ? 8 + Math.floor(t / 80 + no) % 6 : Math.floor(t / 280 + no) % 4, rag: show ? ['rag', goal ? 8 : 9] : go ? K.stroll(0, 1, t).rag : ['rag', 4], k: no ? .62 : .56 });
        }); if (who.length > 6) K.text(c, '+' + (who.length - 6), x + 24, (hide ? TOP - 40 : y - 12), 9, C.ivory, 'left', .3); if (mine === k && A.play && !hide) K.text(c, '나', x, y - (run || show ? 31 : 40), 10.4, C.mint, 'center', .34);
      }
      const n = left(A.me), got = ways && mine >= 0 ? prize[ways[mine].end] : 0, say = hide ? (!A.play ? '줄을 고르고 있어요' : mine < 0 ? '세로줄을 하나 고르세요' : mine + 1 + '번 줄을 골랐어요. 바꿀 수 있어요') : ph === 'add' ? (!A.play ? '가로줄을 긋고 있어요' : n > 0 ? '가로줄을 ' + (n > 1 ? n + '개' : '하나') + ' 그으세요. 초록 길이 내 길이에요' : '다 그었어요. 시간이 끝날 때까지 길이 바뀔 수 있어요') : show && A.play && mine >= 0 ? (got ? got + '점을 얻었어요!' : '꽝이에요') : '';
      if (say) { K.plate(c, 150, 328, 340, 25, 'rgba(12,16,36,.88)', 12); K.text(c, say, 320, 345, 12, show ? (got ? C.amber : C.soft) : n > 0 && ph === 'add' || hide && mine < 0 ? C.amber : C.mint, 'center', .22); } if (A.play) K.text(c, (score.get(A.me) || 0) + '점', A.host ? 552 : 628, 16, 11, C.amber, 'right', .2);
    },
    result() { const rows = [0, ...A.players()].map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]); return { title: M.first(A, rows[0][0]), list: rows.map(([no, n]) => [no, n + '점']) }; },
  };
}
M.GAMES.ladder = { art: ['rag', 'rag4'], make };
})();
