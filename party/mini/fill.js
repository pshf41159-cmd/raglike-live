/* 블록 채우기. 세 조각을 끌어다 판에 놓는다. 가로나 세로 한 줄이 꽉 차면 사라진다. 세 조각을 다 놓으면 새로 세 조각이 나온다. 놓을 곳이 없으면 잠깐 쉬고 빈 판에서 다시 한다. 라그와 모두가 같은 조각을 같은 차례로 받는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const N = 8, S = 38, X0 = 30, Y0 = 38, TRAY = 412, SMALL = 18, REST = 2600;      // 판의 칸 수와 칸 크기, 판의 자리, 조각이 놓인 자리, 조각의 작은 크기, 놓을 곳이 없을 때 쉬는 시간
// 조각의 모양과 색(tiles의 둘째 줄). 자주 나올 것은 여러 번 적었다
const SHAPES = [['1', 2], ['11', 5], ['1/1', 5], ['111', 6], ['1/1/1', 6], ['1111', 3], ['1/1/1/1', 3], ['11111', 0], ['1/1/1/1/1', 0], ['11/11', 2], ['11/11', 2], ['111/111', 8], ['11/11/11', 8], ['111/111/111', 7], ['10/11', 4], ['01/11', 4], ['11/10', 4], ['11/01', 4], ['100/100/111', 1], ['001/001/111', 1], ['111/100/100', 1], ['111/001/001', 1], ['111/010', 9], ['010/111', 9], ['10/11/10', 9], ['01/11/01', 9], ['110/011', 0], ['011/110', 3], ['10/10/11', 5], ['01/01/11', 6], ['11/10/10', 5], ['11/01/01', 6]].map(([s, k]) => { const rows = s.split('/'), cells = rows.flatMap((r, y) => [...r].flatMap((v, x) => (v === '1' ? [[x, y]] : []))); return { cells, w: rows[0].length, h: rows.length, k: 10 + k }; });

function make(A) {
  const total = A.o.time * 1000, piece = k => SHAPES[K.rng(A.seed + k * 5417).int(SHAPES.length)], R = K.race(A, { most: 9999, unit: '점', board: () => grid.map(k => (k ? k - 10 : '-')).join('') });
  let grid = Array(N * N).fill(0), set = 0, tray = [], drag = null, gone = null, row = 0, done = false, rest = 0, rag = null; const deal = () => { tray = [0, 1, 2].map(i => piece(set * 3 + i)); set++; }, plays = () => A.play && !done && !rest;
  const fits = (p, x, y) => p.cells.every(([a, b]) => x + a >= 0 && y + b >= 0 && x + a < N && y + b < N && !grid[(y + b) * N + x + a]), room = p => { for (let y = 0; y <= N - p.h; y++) for (let x = 0; x <= N - p.w; x++) if (fits(p, x, y)) return true; return false; };
  deal();
  // 끌고 있는 조각이 놓일 칸. 손가락으로 끌 때는 조각이 손가락 위쪽에 뜬다
  const spot = () => { const p = tray[drag.i], x = A.P.x - p.w * S / 2, y = A.P.y - p.h * S / 2 - (A.P.touch ? 54 : 0); return { x, y, a: Math.round((x - X0) / S), b: Math.round((y - Y0) / S) }; };
  function drop() {
    const p = tray[drag.i], { a, b } = spot(), i = drag.i; drag = null; if (!fits(p, a, b)) { A.sfx('wrong', .35); return; } for (const [x, y] of p.cells) grid[(b + y) * N + a + x] = p.k; tray[i] = null; A.sfx('drop', .7);
    const full = [], hit = new Set(); for (let n = 0; n < N; n++) { const h = Array.from({ length: N }, (_, x) => n * N + x), v = Array.from({ length: N }, (_, y) => y * N + n); for (const l of [h, v]) if (l.every(q => grid[q])) full.push(l); } for (const l of full) for (const q of l) hit.add(q);
    let gain = p.cells.length; if (full.length) { row++; gain += 10 * full.length * (full.length + 1) / 2 + (row - 1) * 5; gone = { l: [...hit].map(q => [q, grid[q]]), at: now() }; for (const q of hit) { grid[q] = 0; A.spark.pop(X0 + (q % N + .5) * S, Y0 + (Math.floor(q / N) + .5) * S, 40); } A.spark.word(X0 + (a + p.w / 2) * S, Y0 + (b + .4) * S, (full.length > 1 ? full.length + '줄 한꺼번에! ' : row > 1 ? row + '번 연속! ' : '') + '+' + gain, full.length > 1 || row > 1 ? C.mint : C.amber, 15); A.sfx(full.length > 1 ? 'mergebig' : 'line', .8); } else row = 0;
    R.add(gain); if (tray.every(q => !q)) deal(); if (!tray.some(q => q && room(q))) { rest = now() + REST; A.sfx('wrong', .7); }
  }
  const home = i => Y0 + 50 + i * 102;
  return {
    start() { R.start(); }, tick(T) { if (rest && now() > rest) { rest = 0; row = 0; grid.fill(0); deal(); A.sfx('shuffle', .7); } if (A.play && !done && T >= total) { done = true; drag = null; R.finish(); A.sfx('finish', .6); } R.tick(); },
    down(x, y) { if (!plays() || x < 346 || x > 486) return; const i = [0, 1, 2].findIndex(j => Math.abs(y - home(j)) < 51); if (i >= 0 && tray[i]) { drag = { i }; A.sfx('piece', .5); } }, up() { if (drag) { if (plays()) drop(); else drag = null; } },
    draw(c, T) {
      const t = now(), own = A.play || A.host, b = own ? grid : rag || []; K.back(c, 'bg_board'); K.plate(c, X0 - 6, Y0 - 6, N * S + 12, N * S + 12, 'rgba(12,16,36,.88)', 10); for (let i = 0; i < N * N; i++) K.plate(c, X0 + i % N * S + 1, Y0 + Math.floor(i / N) * S + 1, S - 2, S - 2, 'rgba(164,190,240,.1)', 5);
      b.forEach((k, i) => { if (k) K.cell(c, 'tiles', k, X0 + i % N * S + 1, Y0 + Math.floor(i / N) * S + 1, S - 2, S - 2, rest ? { alpha: .4 } : undefined); }); if (gone && t - gone.at < 150) for (const [q, k] of gone.l) K.cell(c, 'tiles', k, X0 + q % N * S + 1, Y0 + Math.floor(q / N) * S + 1, S - 2, S - 2, { alpha: 1 - (t - gone.at) / 150 });
      K.plate(c, 346, Y0 - 6, 140, 318, 'rgba(12,16,36,.8)', 10);
      if (own) tray.forEach((p, i) => { if (!p || drag?.i === i) return; const ok = room(p), over = plays() && !drag && A.P.x > 346 && A.P.x < 486 && Math.abs(A.P.y - home(i)) < 51, s = over ? SMALL + 1.5 : SMALL; if (over) A.ui.cursor = 'grab'; for (const [x, y] of p.cells) K.cell(c, 'tiles', p.k, TRAY + 4 + (x - p.w / 2) * s, home(i) + (y - p.h / 2) * s, s - 1, s - 1, ok ? undefined : { alpha: .35 }); }); else K.block(c, '라그가 조각을 놓고 있어요', 416, 190, 11.4, 110, { color: C.soft, align: 'center' });
      if (drag && tray[drag.i]) { const p = tray[drag.i], q = spot(), ok = fits(p, q.a, q.b); A.ui.cursor = 'grabbing'; if (ok) for (const [x, y] of p.cells) K.cell(c, 'tiles', p.k, X0 + (q.a + x) * S + 1, Y0 + (q.b + y) * S + 1, S - 2, S - 2, { alpha: .42 }); for (const [x, y] of p.cells) K.cell(c, 'tiles', p.k, q.x + x * S + 1, q.y + y * S + 1, S - 2, S - 2, { alpha: ok ? .95 : .7 }); }
      K.strip(c, A, own ? '블록 채우기' : '블록 채우기 · 라그의 판', total - T, total); if (rest || done) { K.plate(c, 62, 156, 240, 62, 'rgba(12,16,36,.94)', 14); K.text(c, done ? '끝났어요!' : '놓을 곳이 없어요', 182, done ? 195 : 182, done ? 22 : 17, C.amber, 'center', .2); if (!done) K.text(c, '빈 판에서 다시 시작해요', 182, 204, 11.4, C.ivory, 'center', .2); }
      K.ranks(c, A, 496, 28, 136, 328, R.rows(), { title: '점수' });
    },
    hear: (no, a) => R.hear(no, a), left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done), fast(d) { R.fast(d); if (typeof d.b === 'string' && /^[0-9-]{64}$/.test(d.b)) rag = [...d.b].map(k => (k === '-' ? 0 : 10 + +k)); },
    get over() { return R.over; }, result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.fill = { art: ['tiles'], make };
})();
