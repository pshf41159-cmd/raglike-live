/* 스도쿠. 가로줄, 세로줄, 굵은 네모 안에 1부터 9까지 한 번씩 들어가게 다 같이 채운다. 맞는 수를 먼저 넣은 사람이 1점을 얻고, 틀리면 잠깐 넣을 수 없다. 답이 하나뿐인 문제를 씨앗으로 만들어 모두가 같은 판을 본다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const S = 35, X0 = 16, Y0 = 32, HOLES = { easy: 34, normal: 44, hard: 52 }, COLD = 3000, RING = 81;      // 칸의 크기, 판의 자리, 비우는 칸의 수, 틀렸을 때 쉬는 시간
const row = i => Math.floor(i / 9), col = i => i % 9, box = i => Math.floor(i / 27) * 3 + Math.floor(i % 9 / 3);

// 답이 하나뿐인가. 놓을 수 있는 수가 가장 적은 칸부터 채워 본다
function only(grid) {
  const R = Array(9).fill(0), D = Array(9).fill(0), B = Array(9).fill(0), free = []; let found = 0, steps = 0; grid.forEach((v, i) => { if (!v) { free.push(i); return; } const b = 1 << v; R[row(i)] |= b; D[col(i)] |= b; B[box(i)] |= b; });
  (function go() {
    if (++steps > 5000) { found = 2; return; } let best = -1, bits = 0, least = 10; for (let k = 0; k < free.length; k++) { const i = free[k]; if (i < 0) continue; const m = ~(R[row(i)] | D[col(i)] | B[box(i)]) & 1022; let n = 0; for (let q = m; q; q &= q - 1) n++; if (n < least) { least = n; best = k; bits = m; if (n < 2) break; } }
    if (best < 0) { found++; return; } if (!least) return; const i = free[best], y = row(i), x = col(i), z = box(i); free[best] = -1; for (let v = 1; v < 10 && found < 2; v++) { const b = 1 << v; if (!(bits & b)) continue; R[y] |= b; D[x] |= b; B[z] |= b; go(); R[y] &= ~b; D[x] &= ~b; B[z] &= ~b; } free[best] = i;
  })(); return found === 1;
}
function puzzle(seed, holes) {
  const r = K.rng(seed), upto = n => r.mix(Array.from({ length: n }, (_, i) => i)), lines = () => upto(3).flatMap(b => upto(3).map(i => b * 3 + i)), ys = lines(), xs = lines(), digit = upto(9), turn = r() < .5;
  const full = Array.from({ length: 81 }, (_, i) => { const a = turn ? xs[col(i)] : ys[row(i)], b = turn ? ys[row(i)] : xs[col(i)]; return digit[(a * 3 + Math.floor(a / 3) + b) % 9] + 1; }), open = full.slice(); let n = 0;
  for (const i of upto(81)) { if (n >= holes) break; const v = open[i]; open[i] = 0; if (only(open)) n++; else open[i] = v; } return { full, open };
}

function make(A) {
  const { full, open } = puzzle(A.seed, HOLES[A.o.level] || HOLES.easy), got = new Map(), score = new Map(), eyes = new Map(), people = () => [0, ...A.players()], filled = i => open[i] > 0 || got.has(i);      // got {칸: {no, at}}, eyes {번호: 고르고 있는 칸}
  let sel = -1, told = -1, sentAt = 0, cold = 0, bad = null, doneAt = 0; const moved = new Set(); const plays = () => A.play && !doneAt, left = v => full.reduce((n, d, i) => n + (d === v && !filled(i) ? 1 : 0), 0);
  function put(no, i) { if (got.has(i) || open[i]) return false; got.set(i, { no, at: now() }); score.set(no, (score.get(no) || 0) + 1); const x = X0 + (col(i) + .5) * S, y = Y0 + (row(i) + .5) * S; A.spark.pop(x, y, 38); A.sfx('correct', no === A.me && A.play ? .7 : .3); return true; }
  function fill(no, i) { if (doneAt || !put(no, i)) return; A.say({ f: [i, no] }); if (full.every((_, k) => filled(k))) { doneAt = Math.round(A.t()); A.loud('cheer', .8); A.dirty(); } }
  function press(v) { if (!plays() || sel < 0 || filled(sel) || now() < cold) return; if (full[sel] !== v) { cold = now() + COLD; bad = { i: sel, v, at: now() }; A.sfx('wrong', .6); return; } if (A.host) fill(0, sel); else { A.send('n', sel); A.sfx('click', .5); } }
  const pick = i => { sel = i; A.sfx('move', .3); };
  return {
    free: () => false, start() {}, tick() {
      const t = now(); if (A.play && sel !== told && (A.host || t - sentAt >= 220)) { told = sel; if (A.host) { eyes.set(0, sel); moved.add(0); } else { sentAt = t; A.send('c', sel); } }
      if (A.host && moved.size && t - sentAt >= Math.max(220, A.gap())) { sentAt = t; A.say({ c: [...moved].map(no => [no, eyes.get(no) ?? -1]) }); moved.clear(); }          // 고르는 칸은 모아서 알린다
    },
    down(x, y) { if (!plays()) return; const a = Math.floor((x - X0) / S), b = Math.floor((y - Y0) / S); if (a >= 0 && b >= 0 && a < 9 && b < 9) pick(b * 9 + a); },
    key(code, on) { const v = /^(?:Digit|Numpad)([1-9])$/.exec(code), d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -9, ArrowDown: 9 }[code]; if (!v && !d) return false; if (on) { if (v) press(+v[1]); else if (plays()) pick(sel < 0 ? 40 : (sel + d + RING) % RING); } return true; },
    hear(no, [k, i]) { if (!Number.isInteger(i) || i < -1 || i > 80) return; if (k === 'n' && i >= 0) fill(no, i); else if (k === 'c') { eyes.set(no, i); moved.add(no); } }, left(no) { eyes.delete(no); moved.add(no); },
    fast(d) { if (d.f) put(d.f[1], d.f[0]); for (const [no, i] of d.c || []) eyes.set(no, i); }, state: () => ({ g: [...got].map(([i, o]) => [i, o.no]), t: doneAt }),
    ...(A.host ? {} : { state(d) { doneAt = d.t || 0; for (const [i, no] of d.g || []) if (!got.has(i)) { got.set(i, { no, at: now() - 5000 }); score.set(no, (score.get(no) || 0) + 1); } } }),
    draw(c, T) {
      const t = now(), want = sel >= 0 && filled(sel) ? full[sel] : 0, rest = full.reduce((n, _, i) => n + (filled(i) ? 0 : 1), 0), wait = clamp((cold - t) / COLD, 0, 1), over = plays() && A.P.over && A.P.x > X0 && A.P.x < X0 + S * 9 && A.P.y > Y0 && A.P.y < Y0 + S * 9; K.back(c, 'bg_board'); K.plate(c, X0 - 5, Y0 - 5, S * 9 + 10, S * 9 + 10, '#2a3560', 8); if (over) A.ui.cursor = 'pointer';
      for (let i = 0; i < 81; i++) {
        const x = X0 + col(i) * S, y = Y0 + row(i) * S, mine = i === sel && A.play, line = sel >= 0 && A.play && (row(i) === row(sel) || col(i) === col(sel) || box(i) === box(sel)), same = want && filled(i) && full[i] === want, o = got.get(i), hit = bad?.i === i && t - bad.at < 900;
        K.plate(c, x + (col(i) % 3 ? .6 : 1.6), y + (row(i) % 3 ? .6 : 1.6), S - (col(i) % 3 ? 1.2 : 2.2), S - (row(i) % 3 ? 1.2 : 2.2), hit ? '#ffb9ae' : mine ? '#ffd994' : same ? '#bfe6d8' : line ? '#e9ecf8' : '#fffaf0', 2);
        if (hit) K.text(c, String(bad.v), x + S / 2 + Math.sin(t / 22) * 2, y + S * .7, 19, '#c2382c', 'center', 0); else if (open[i]) K.text(c, String(open[i]), x + S / 2, y + S * .7, 19, '#27305c', 'center', 0); else if (o) { const k = t - o.at < 160 ? 1.3 - (t - o.at) / 160 * .3 : 1; K.text(c, String(full[i]), x + S / 2, y + S * .5 + 7 * k, 19 * k, o.no === A.me && A.play ? '#138a68' : '#6b52c4', 'center', 0); }
      }
      for (const [no, i] of eyes) if (i >= 0 && !filled(i) && !(no === A.me && A.play)) K.face(c, A, no, X0 + col(i) * S + 10, Y0 + row(i) * S + 10, 16); for (const [i, o] of got) if (t - o.at < 1700) K.face(c, A, o.no, X0 + col(i) * S + S - 6, Y0 + row(i) * S + 5, 16);
      K.strip(c, A, '스도쿠', undefined, 0, { mid: K.time(doneAt || Math.max(0, T)) }); K.text(c, '남은 칸 ' + rest + '개', 490, 16, 11.4, C.ivory, 'right', .2); K.plate(c, 344, 30, 146, 320, 'rgba(12,16,36,.84)', 10);
      if (A.play) {
        K.block(c, sel < 0 ? '빈칸을 누르고 수를 고르세요' : filled(sel) ? '빈칸을 골라 보세요' : '이 칸에 들어갈 수를 고르세요', 417, 52, 11.6, 126, { color: C.amber, align: 'center' });
        for (let v = 1; v < 10; v++) { const n = left(v), x = 353 + (v - 1) % 3 * 44, y = 88 + Math.floor((v - 1) / 3) * 50; A.ui.button('n' + v, String(v), x, y, 40, 40, () => press(v), { size: 18, off: !n || sel < 0 || filled(sel) || wait > 0 || !!doneAt }); K.text(c, n ? '남은 ' + n : '끝', x + 20, y + 47.5, 7.6, n ? C.dim : C.mint, 'center', .16); }
        if (wait) { K.text(c, '틀렸어요. 잠깐 쉬어요', 417, 262, 10.6, C.red, 'center', .2); K.plate(c, 357, 270, 120, 6, '#2a3560', 3); K.plate(c, 357, 270, Math.max(6, 120 * wait), 6, '#ff8d78', 3); } else K.block(c, '숫자 키로도 넣을 수 있어요', 417, 264, 9.4, 130, { color: C.dim, align: 'center' });
      } else K.block(c, '빈칸을 함께 채우고 있어요', 417, 60, 11.6, 126, { color: C.soft, align: 'center' });
      K.rag(c, doneAt ? 8 : 11, 417, 348, .25); if (doneAt) { K.plate(c, 54, 164, 240, 46, 'rgba(12,16,36,.94)', 15); K.text(c, '다 채웠어요! ' + K.time(doneAt), 174, 194, 19, C.amber, 'center', .2); }
      K.ranks(c, A, 500, 28, 134, 328, people().map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '칸' })), { title: '채운 칸' });
    },
    get over() { return A.host && !!doneAt && A.t() > doneAt + 4200; },
    result() { const list = people().map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]).map(([no, n]) => [no, n + '칸']); return doneAt ? { title: K.time(doneAt) + ' 만에 다 채웠어요', best: [0, Math.max(1, Math.round(doneAt / 1000)) + '초'], list } : { title: '빈칸 ' + got.size + '개를 채웠어요', best: [0, '-'], list }; },
  };
}
M.GAMES.sudoku = { art: ['rag'], make };
})();
