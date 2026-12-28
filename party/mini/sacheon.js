/* 사천성. 같은 그림 두 장을 고른다. 두 장을 잇는 길이 다른 패에 막히지 않고 두 번까지만 꺾이면 사라진다. 라그와 모두가 똑같은 판을 똑같은 차례로 받고, 시간 안에 없앤 쌍의 수로 겨룬다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const COLS = 12, ROWS = 7, W1 = 38, H1 = 45, X0 = 22, Y0 = 34, HINT = 14000;    // 판의 크기, 패 하나의 크기, 판의 자리, 이만큼 못 찾으면 한 쌍을 알려 준다

function make(A) {
  const total = A.o.time * 1000; let seed = A.seed, grid = [], done = false, pick = -1, path = null, foundAt = now(), hint = null, next = 0, rag = null, bad = null;
  const plays = () => A.play && !done && !next, free = (x, y) => x < 0 || y < 0 || x >= COLS || y >= ROWS || grid[y * COLS + x] === null, xy = i => [i % COLS, Math.floor(i / COLS)], mid = (x, y) => [X0 + (x + .5) * W1, Y0 + (y + .5) * H1];
  // (x0, y0)에서 (x1, y1)까지 곧게 갈 수 있는가. 고른 두 장(a, b)은 막지 않는다
  function straight(x0, y0, x1, y1, a, b) { const dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0); for (let x = x0, y = y0; ; x += dx, y += dy) { const i = x >= 0 && y >= 0 && x < COLS && y < ROWS ? y * COLS + x : -1; if (i !== a && i !== b && !free(x, y)) return false; if (x === x1 && y === y1) return true; } }
  // 두 번까지 꺾어서 잇는 길. 가장 짧은 것을 준다. 없으면 null
  function link(a, b) {
    const [ax, ay] = xy(a), [bx, by] = xy(b); let best = null; const keep = l => { const d = l.reduce((s, p, i) => (i ? s + Math.abs(p[0] - l[i - 1][0]) + Math.abs(p[1] - l[i - 1][1]) : 0), 0); if (!best || d < best.d) best = { d, l }; };
    for (let x = -1; x <= COLS; x++) if (straight(ax, ay, x, ay, a, b) && straight(x, ay, x, by, a, b) && straight(x, by, bx, by, a, b)) keep([[ax, ay], [x, ay], [x, by], [bx, by]]);
    for (let y = -1; y <= ROWS; y++) if (straight(ax, ay, ax, y, a, b) && straight(ax, y, bx, y, a, b) && straight(bx, y, bx, by, a, b)) keep([[ax, ay], [ax, y], [bx, y], [bx, by]]); return best && best.l;
  }
  function any() { const at = new Map(); grid.forEach((k, i) => { if (k !== null) (at.get(k) || at.set(k, []).get(k)).push(i); }); for (const l of at.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if (link(l[i], l[j])) return [l[i], l[j]]; return null; }
  // 13번 시계는 12번과 바늘 방향만 달라서 헷갈리므로 뺀다
  function deal() { const r = K.rng(seed), kinds = r.mix(Array.from({ length: 40 }, (_, i) => i).filter(i => i !== 13)).slice(0, COLS * ROWS / 4), all = kinds.flatMap(k => [k, k, k, k]); do grid = r.mix(all.slice()); while (!any()); seed += 7001; pick = -1; hint = null; foundAt = now(); }
  // 이을 수 있는 짝이 없으면 남은 패의 자리를 섞는다
  function stir() { const r = K.rng(seed + grid.filter(k => k !== null).length), at = grid.map((k, i) => (k === null ? -1 : i)).filter(i => i >= 0); for (let n = 0; n < 60 && !any(); n++) { const l = r.mix(at.map(i => grid[i])); at.forEach((i, j) => { grid[i] = l[j]; }); } A.spark.word(X0 + COLS * W1 / 2, 180, '이을 짝이 없어서 섞었어요', C.ivory, 14); A.sfx('shuffle', .7); }
  deal(); const R = K.race(A, { most: 999, unit: '쌍', board: () => grid.map(k => (k === null ? '.' : String.fromCharCode(48 + k))).join('') });
  const at = (x, y) => { const a = Math.floor((x - X0) / W1), b = Math.floor((y - Y0) / H1); return a >= 0 && b >= 0 && a < COLS && b < ROWS ? b * COLS + a : -1; };
  return {
    start() { R.start(); foundAt = now(); A.sfx('shuffle', .7); },
    tick(T) { if (next && now() > next) { next = 0; deal(); A.sfx('shuffle', .7); } if (plays() && !hint && now() - foundAt > HINT) hint = any(); if (A.play && !done && T >= total) { done = true; R.finish(); A.sfx('finish', .6); } R.tick(); },
    down(x, y) {
      if (!plays()) return; const i = at(x, y); if (i < 0 || grid[i] === null) { pick = -1; return; } if (pick === i) { pick = -1; return; } if (pick < 0 || grid[pick] !== grid[i]) { pick = i; A.sfx('piece', .5); return; }
      const l = link(pick, i); if (!l) { bad = { l: [pick, i], at: now() }; pick = i; A.sfx('wrong', .4); return; }
      path = { l, at: now() }; for (const j of [pick, i]) { const [a, b] = mid(...xy(j)); A.spark.pop(a, b, 48); grid[j] = null; } pick = -1; hint = null; foundAt = now(); R.add(1); A.sfx('found', .7); if (grid.every(k => k === null)) { next = now() + 800; A.spark.word(X0 + COLS * W1 / 2, 180, '모두 없앴어요!', C.mint, 20); A.sfx('cheer', .6); } else if (!any()) stir();
    },
    draw(c, T) {
      const t = now(), own = A.play || A.host, b = own ? grid : rag || [], over = plays() && A.P.over ? at(A.P.x, A.P.y) : -1; K.back(c, 'bg_board');
      b.forEach((k, i) => {
        if (k === null) return; const [a, d] = xy(i), on = own && i === pick, up = i === over ? 1.5 : 0, no = bad && t - bad.at < 260 && bad.l.includes(i) ? Math.sin(t / 16) * 2 : 0, x = X0 + a * W1 + no, y = Y0 + d * H1 - up; if (i === over) A.ui.cursor = 'pointer'; K.cell(c, 'flips', 1, x + 1, y + 1, W1 - 2, H1 - 1);
        if (on) K.plate(c, x + 2, y + 2, W1 - 4, H1 - 4, 'rgba(255,190,90,.42)', 5); else if (hint?.includes(i) && Math.floor(t / 420) % 2) K.plate(c, x + 2, y + 2, W1 - 4, H1 - 4, 'rgba(110,214,180,.45)', 5); K.cell(c, 'things', k, x + 4, y + 7, W1 - 8, W1 - 8);
      });
      if (path && t - path.at < 300) { c.save(); c.globalAlpha *= 1 - (t - path.at) / 300; c.strokeStyle = C.mint; c.lineWidth = 3.4; c.lineJoin = c.lineCap = 'round'; c.beginPath(); path.l.forEach(([x, y], i) => { const [p, q] = mid(x, y), a = clamp(p, X0 - 7, X0 + COLS * W1 + 7), d = clamp(q, Y0 - 5, Y0 + ROWS * H1 + 6); if (i) c.lineTo(a, d); else c.moveTo(a, d); }); c.stroke(); c.restore(); }
      K.strip(c, A, own ? '사천성' : '사천성 · 라그의 판', total - T, total); if (done) { K.plate(c, 160, 168, 180, 44, 'rgba(12,16,36,.92)', 14); K.text(c, '끝났어요!', 250, 198, 21, C.amber, 'center', .2); } K.ranks(c, A, 504, 28, 130, 328, R.rows(), { title: '없앤 쌍' });
    },
    hear: (no, a) => R.hear(no, a), left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done), fast(d) { R.fast(d); if (typeof d.b === 'string' && d.b.length === COLS * ROWS) rag = [...d.b].map(s => (s === '.' ? null : clamp(s.charCodeAt(0) - 48, 0, 39))); },
    get over() { return R.over; }, result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.sacheon = { art: ['flips', 'things'], make };
})();
