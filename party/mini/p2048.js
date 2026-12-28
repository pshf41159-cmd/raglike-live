/* 2048. 타일을 한쪽으로 밀어서 같은 숫자끼리 붙이면 두 배가 된다. 붙여서 나온 숫자만큼 점수를 얻는다. 더 밀 곳이 없으면 판을 비우고 이어서 한다. 새로 나오는 숫자의 차례는 라그와 모두가 똑같다.
   판은 열여섯 칸의 줄로 적는다. 0은 빈칸, k는 2의 k제곱이다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const N = 4, S = 72, GAP = 8, X = 92, Y = 28, ALL = N * S + GAP * 5, MOVE = 95, POP = 120, REST = 2300;
const TONE = ['', '#ebe3cd', '#ecd6a4', '#f0b175', '#ee9058', '#e8704f', '#d94c3e', '#e6c154', '#deaf38', '#cf9a1f', '#58b07a', '#3f94cf', '#7f62c9', '#c9588f', '#b0453c', '#2f7a6d', '#33406b', '#23262f'];
const KEYS = { ArrowRight: 0, KeyD: 0, ArrowDown: 1, KeyS: 1, ArrowLeft: 2, KeyA: 2, ArrowUp: 3, KeyW: 3, Space: 3 };
// d 쪽으로 미는 줄 넷. 밀리는 쪽의 칸부터 적는다
const LINES = [0, 1, 2, 3].map(d => Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, k) => (d === 0 ? r * N + N - 1 - k : d === 2 ? r * N + k : d === 1 ? (N - 1 - k) * N + r : k * N + r))));
function slide(g, d) {
  const out = Array(N * N).fill(0), moves = [], merged = []; let gain = 0, moved = false;
  for (const line of LINES[d]) { let to = 0, open = false; for (const i of line) { const v = g[i]; if (!v) continue; if (open && out[line[to - 1]] === v) { out[line[to - 1]] = v + 1; gain += 2 ** (v + 1); merged.push(line[to - 1]); moves.push([i, line[to - 1], v]); open = false; moved = true; continue; } out[line[to]] = v; moves.push([i, line[to], v]); if (i !== line[to]) moved = true; to++; open = true; } }
  return { g: out, moves, merged, gain, moved };
}
const spot = i => [X + GAP + i % N * (S + GAP), Y + GAP + Math.floor(i / N) * (S + GAP)];

function make(A) {
  const total = A.o.time * 1000; let grid = Array(N * N).fill(0), spawns = 0, act = null, bornAt = 0, born = -1, done = false, stuck = 0, from = null, rag = null; const R = K.race(A, { most: 9999999, unit: '점', board: () => grid.map(v => v.toString(36)).join('') });
  const plays = () => A.play && !done;
  function spawn() { const rnd = K.rng(A.seed + spawns++ * 7919 + 3), v = rnd() < .1 ? 2 : 1, free = grid.map((n, i) => (n ? -1 : i)).filter(i => i >= 0); if (!free.length) return; born = rnd.pick(free); grid[born] = v; bornAt = now(); }
  function push(d) {
    if (!plays() || stuck) return; const r = slide(grid, d); if (!r.moved) return; const best = Math.max(...grid); grid = r.g; act = { moves: r.moves, merged: r.merged, at: now() }; if (r.gain) R.add(r.gain); A.sfx('slide', .5); const top = Math.max(...grid); if (r.gain) A.sfx(top > best && top > 6 ? 'mergebig' : 'merge', .5); if (top > best && top > 6) { const [x, y] = spot(grid.indexOf(top)); A.spark.word(x + S / 2, y - 2, 2 ** top + '!', C.amber, 18); }
    spawn(); if (![0, 1, 2, 3].some(k => slide(grid, k).moved)) { stuck = now(); A.sfx('gong', .5); }
  }
  spawn(); spawn();
  return {
    start() { R.start(); bornAt = now(); }, tick(t) { if (plays() && t >= total) { done = true; R.finish(); A.sfx('finish', .6); } if (stuck && plays() && now() - stuck > REST) { stuck = 0; act = null; grid = Array(N * N).fill(0); spawn(); spawn(); A.sfx('shuffle', .6); } R.tick(); },
    down(x, y) { from = [x, y]; }, move(x, y) { if (!from) return; const dx = x - from[0], dy = y - from[1]; if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return; from = null; push(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3); }, up() { from = null; }, release() { from = null; },
    key(code, on, again) { const d = KEYS[code]; if (d === undefined) return false; if (on && !again) push(d); return true; },
    draw(c, T) {
      const t = now(), own = A.play || A.host, g = own ? grid : rag || Array(N * N).fill(0); K.back(c, 'bg_board'); K.plate(c, X, Y, ALL, ALL, '#1a2145', 12); for (let i = 0; i < N * N; i++) { const [x, y] = spot(i); K.plate(c, x, y, S, S, '#2a3560', 9); }
      const tile = (v, x, y, k = 1) => { const n = String(2 ** v), w = S * k; K.plate(c, x + (S - w) / 2, y + (S - w) / 2, w, w, TONE[Math.min(v, TONE.length - 1)], 9 * k); K.text(c, n, x + S / 2, y + S / 2 + (n.length > 3 ? 8.4 : 11) * k, (n.length < 3 ? 32 : n.length < 4 ? 28 : n.length < 5 ? 23 : 18) * k, v < 3 ? '#4a4152' : '#fffdf6', 'center', v < 3 ? 0 : .16); };
      const u = act && own ? clamp((t - act.at) / MOVE, 0, 1) : 1; if (u < 1) for (const [a, b, v] of act.moves) { const [x0, y0] = spot(a), [x1, y1] = spot(b), e = 1 - (1 - u) * (1 - u); tile(v, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e); }
      else g.forEach((v, i) => { if (!v) return; const [x, y] = spot(i), joined = own && act?.merged.includes(i), p = joined ? clamp((t - act.at - MOVE) / POP, 0, 1) : own && i === born ? clamp((t - bornAt - (act ? MOVE : 0)) / POP, 0, 1) : 1; tile(v, x, y, joined ? 1 + Math.sin(p * Math.PI) * .13 : own && i === born ? .4 + .6 * p : 1); });
      K.panel(c, 8, 60, 78, 104); const best = Math.max(...g); K.text(c, '가장 큰 수', 47, 84, 10, C.soft, 'center', .2); if (best) K.text(c, String(2 ** best), 47, 128, best > 9 ? 22 : best > 6 ? 27 : 34, C.amber, 'center', .2); if (own) { K.panel(c, 8, 172, 78, 70); K.text(c, '점수', 47, 194, 10, C.soft, 'center', .2); const s = String(R.mine.s); K.text(c, s, 47, 224, s.length > 4 ? 17 : 22, C.ivory, 'center', .2); }
      if (own && (done || stuck)) { K.plate(c, X + 30, Y + ALL / 2 - 32, ALL - 60, 64, 'rgba(12,16,36,.93)', 16); K.text(c, done ? '끝났어요' : '더 밀 곳이 없어요', X + ALL / 2, Y + ALL / 2 + (done ? 7 : -3), 19, C.amber, 'center', .22); if (!done) K.text(c, '새 판으로 이어서 해요. 점수는 그대로예요', X + ALL / 2, Y + ALL / 2 + 18, 11, C.ivory, 'center', .2); } else if (plays() && T < 5000 && !act) { K.plate(c, X + 24, Y + ALL / 2 - 17, ALL - 48, 34, 'rgba(12,16,36,.9)', 16); K.text(c, A.P.touch ? '손가락으로 밀어 보세요' : '방향키로 타일을 미세요', X + ALL / 2, Y + ALL / 2 + 5, 14, C.amber, 'center', .22); }
      K.strip(c, A, own ? '2048' : '2048 · 라그의 판', total - T, total); K.ranks(c, A, 432, 28, 200, 328, R.rows(), { title: '점수' });
    },
    hear: (no, a) => R.hear(no, a), left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done), fast(d) { R.fast(d); if (typeof d.b === 'string' && d.b.length === N * N) rag = [...d.b].map(s => parseInt(s, 36) || 0); },
    get over() { return R.over; }, result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.p2048 = { art: [], make };
})();
