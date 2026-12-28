/* 세 개 맞추기. 옆 칸과 자리를 바꿔 같은 그림을 가로나 세로로 셋 이상 이으면 사라지고 위에서 새 그림이 떨어진다. 이어서 또 맞으면 점수가 커진다. 라그와 모두가 똑같은 판에서 시작하고 같은 차례로 새 그림을 받는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const N = 7, S = 45, X0 = 92, Y0 = 34, PIC = [0, 2, 4, 6, 7, 8, 1], SWAP = 130, POP = 190, FALL = .62;      // 한 줄의 칸 수, 칸 크기, 판의 자리, 쓰는 그림(tiles의 첫 줄), 자리를 바꾸는 시간, 사라지는 시간, 떨어지는 빠르기

function make(A) {
  const total = A.o.time * 1000, kinds = A.o.kinds; let seed = A.seed, taken = [], grid = [], done = false, pick = -1, drag = null, ph = 'idle', at = 0, pair = null, chain = 0, gone = [], best = 0, rag = null, seen = now();
  // 줄 x에서 k번째로 떨어지는 그림. 누구나 같은 차례로 받는다
  const fresh = (x, k) => K.rng(seed + x * 7919 + k * 104729).int(kinds), cell = (x, y) => grid[y * N + x], R = K.race(A, { most: 9999, unit: '점', board: () => grid.map(o => (o ? o.k : '-')).join('') }), plays = () => A.play && !done;
  const put = (list, i, k) => { list[i] = { k, y: 0 }; };
  // 셋 이상 이어진 칸들
  function runs(list) {
    const out = new Set(), k = i => (list[i] ? list[i].k : -1 - i);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) { let n = 1; while (x + dx * n < N && y + dy * n < N && k((y + dy * n) * N + x + dx * n) === k(y * N + x)) n++; if (n > 2) for (let j = 0; j < n; j++) out.add((y + dy * j) * N + x + dx * j); }
    return out;
  }
  // 한 번 바꿔서 맞출 수 있는 곳이 있는가
  function open(list) { const l = list.slice(); for (let i = 0; i < N * N; i++) for (const d of [1, N]) { const j = i + d; if (j >= N * N || d === 1 && j % N === 0) continue; [l[i], l[j]] = [l[j], l[i]]; const ok = runs(l).size > 0; [l[i], l[j]] = [l[j], l[i]]; if (ok) return true; } return false; }
  // 새 판. 처음부터 맞은 곳이 없고 맞출 수 있는 곳은 있게
  function deal() { for (;; seed += 611) { const r = K.rng(seed), l = []; for (let i = 0; i < N * N; i++) { let k; do k = r.int(kinds); while (i % N > 1 && l[i - 1].k === k && l[i - 2].k === k || i >= N * 2 && l[i - N].k === k && l[i - N * 2].k === k); put(l, i, k); } if (open(l)) { grid = l; taken = Array(N).fill(0); return; } } }
  deal();
  function clear() {
    const hit = runs(grid); if (!hit.size) return false; chain++; best = Math.max(best, chain); gone = [...hit]; const n = gone.length, p = (n + Math.max(0, n - 3) * 2) * chain, mid = gone.reduce((a, i) => [a[0] + (i % N + .5) * S / n, a[1] + (Math.floor(i / N) + .5) * S / n], [X0, Y0]);
    R.add(p); A.spark.word(mid[0], mid[1], (chain > 1 ? chain + '번 연속! ' : '') + '+' + p, chain > 1 ? C.mint : C.amber, 14 + Math.min(8, chain * 2)); A.sfx(chain > 2 ? 'mergebig' : 'merge', .7); ph = 'pop'; at = now(); return true;
  }
  function settle() { for (let x = 0; x < N; x++) { let to = N - 1; for (let y = N - 1; y >= 0; y--) if (cell(x, y)) { const o = cell(x, y); if (to !== y) { grid[to * N + x] = o; grid[y * N + x] = null; o.y -= (to - y) * S; } to--; } for (let j = 0; to >= 0; to--, j++) { const depth = to + 1; put(grid, to * N + x, fresh(x, taken[x]++)); cell(x, to).y = -(depth + j) * S; } } ph = 'fall'; }
  function swap(i, j) { if (!plays() || ph !== 'idle' || i < 0 || j < 0) return; const d = Math.abs(i - j); if (!(d === N || d === 1 && Math.floor(i / N) === Math.floor(j / N))) return; pair = [i, j]; pick = -1; drag = null; ph = 'swap'; at = now(); [grid[i], grid[j]] = [grid[j], grid[i]]; A.sfx('move', .7); }
  const hit = (x, y) => { const a = Math.floor((x - X0) / S), b = Math.floor((y - Y0) / S); return a >= 0 && a < N && b >= 0 && b < N ? b * N + a : -1; };
  function move() {
    const t = now(), dt = Math.min(60, t - seen); seen = t; let busy = false; for (const o of grid) if (o && o.y < 0) { o.y = Math.min(0, o.y + dt * FALL); if (o.y < 0) busy = true; }
    if (ph === 'swap' && t - at > SWAP) { if (runs(grid).size) { chain = 0; clear(); } else { const [i, j] = pair; [grid[i], grid[j]] = [grid[j], grid[i]]; ph = 'back'; at = t; A.sfx('wrong', .4); } }
    else if (ph === 'back' && t - at > SWAP) ph = 'idle'; else if (ph === 'pop' && t - at > POP) { for (const i of gone) grid[i] = null; gone = []; settle(); }
    else if (ph === 'fall' && !busy) { A.sfx('tile', .3); if (!clear()) { ph = 'idle'; if (!open(grid)) { seed += 611; deal(); for (const o of grid) o.y = -Y0 - S * N; ph = 'fall'; A.spark.word(X0 + N * S / 2, Y0 + 90, '맞출 곳이 없어서 새로 섞었어요', C.ivory, 13); A.sfx('shuffle', .7); } } }
  }
  return {
    start() { R.start(); seen = now(); }, tick(T) { if (A.play || A.host) move(); if (plays() && T >= total) { done = true; R.finish(); A.sfx('finish', .6); } R.tick(); },
    down(x, y) { if (!plays() || ph !== 'idle') return; const i = hit(x, y); if (i < 0) { pick = -1; return; } if (pick >= 0 && pick !== i) { const d = Math.abs(pick - i), near = d === N || d === 1 && Math.floor(pick / N) === Math.floor(i / N); if (near) { swap(pick, i); return; } } pick = pick === i ? -1 : i; drag = { i, x, y }; A.sfx('piece', .4); },
    // 끌어서도 바꾼다
    move(x, y) { if (!drag || !A.P.down || ph !== 'idle') return; const dx = x - drag.x, dy = y - drag.y; if (Math.max(Math.abs(dx), Math.abs(dy)) < S * .45) return; const { i } = drag, a = i % N + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 0), b = Math.floor(i / N) + (Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy)); drag = null; if (a >= 0 && a < N && b >= 0 && b < N) swap(i, b * N + a); }, up() { drag = null; },
    draw(c, T) {
      const t = now(), own = A.play || A.host, u = clamp((t - at) / SWAP, 0, 1); K.back(c, 'bg_board'); K.plate(c, X0 - 6, Y0 - 6, N * S + 12, N * S + 12, 'rgba(12,16,36,.84)', 10); for (let i = 0; i < N * N; i++) if ((i % N + Math.floor(i / N)) % 2) K.plate(c, X0 + i % N * S, Y0 + Math.floor(i / N) * S, S, S, 'rgba(164,190,240,.08)', 4);
      c.save(); c.beginPath(); c.rect(X0 - 2, Y0 - 2, N * S + 4, N * S + 4); c.clip();
      if (own) grid.forEach((o, i) => {
        if (!o) return; let x = X0 + i % N * S, y = Y0 + Math.floor(i / N) * S + o.y, w = S - 5, alpha = 1; if (pair && (ph === 'swap' || ph === 'back') && pair.includes(i)) { const j = pair[0] === i ? pair[1] : pair[0]; x += (j % N - i % N) * S * (1 - u); y += (Math.floor(j / N) - Math.floor(i / N)) * S * (1 - u); }
        if (ph === 'pop' && gone.includes(i)) { const k = clamp((t - at) / POP, 0, 1); w *= k < .4 ? 1 + k * .5 : 1.2 - (k - .4) * 1.6; alpha = 1 - Math.max(0, k - .5) * 2; } if (i === pick) { K.plate(c, x + 1, y + 1, S - 2, S - 2, 'rgba(255,208,138,.6)', 7); w += 2; } if (w > 1) K.cell(c, 'tiles', PIC[o.k], x + (S - w) / 2, y + (S - w) / 2, w, w, { alpha });
      }); else if (rag) [...rag].forEach((k, i) => { if (k !== '-') K.cell(c, 'tiles', PIC[+k], X0 + i % N * S + 2.5, Y0 + Math.floor(i / N) * S + 2.5, S - 5, S - 5); }); c.restore();
      if (ph === 'pop') for (const i of gone) if (t - at < 60 && !grid[i].hit) { grid[i].hit = true; A.spark.pop(X0 + (i % N + .5) * S, Y0 + (Math.floor(i / N) + .5) * S, 46); }
      K.strip(c, A, own ? '세 개 맞추기' : '세 개 맞추기 · 라그의 판', total - T, total); K.rag(c, t - at < 500 && chain > 1 && ph !== 'idle' ? 8 : 11, 44, 354, .3); if (A.me) K.person(c, A.look(A.me), 446, 352, chain > 1 && ph !== 'idle' ? 6 + Math.floor(t / 160) % 2 : Math.floor(t / 280) % 4, 1.3, { dir: -1 });
      K.plate(c, 414, 40, 70, 62, 'rgba(12,16,36,.84)', 9); K.text(c, own ? '내 점수' : '라그', 449, 58, 10, C.soft, 'center', .2); K.text(c, String(A.play ? R.mine.s : R.all.get(0)?.s || 0), 449, 86, 21, C.mint, 'center', .2); if (own && best > 1) K.text(c, '최고 ' + best + '번 연속', 449, 118, 10, C.amber, 'center', .24);
      if (done) { K.plate(c, 160, 168, 180, 44, 'rgba(12,16,36,.92)', 14); K.text(c, '끝났어요!', 250, 198, 21, C.amber, 'center', .2); } K.ranks(c, A, 496, 28, 136, 328, R.rows(), { title: '점수' });
    },
    hear: (no, a) => R.hear(no, a), left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done), fast(d) { R.fast(d); if (typeof d.b === 'string' && /^[0-6-]{49}$/.test(d.b)) rag = d.b; },
    get over() { return R.over; }, result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.three = { art: ['tiles', 'rag'], make };
})();
