/* 직소 퍼즐. 흩어진 조각을 끌어다 제자리에 놓아 다 같이 그림 하나를 완성한다. 한 조각은 한 번에 한 사람만 잡을 수 있고, 제자리 가까이에 놓으면 딱 맞아 들어간다.
   누가 어느 조각을 잡았는지와 맞았는지는 라그 화면이 정한다. 그림은 놀이 카드 가운데 하나다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const BW = 344, BH = 172, X0 = 76, Y0 = 32, FIT = 13, IDLE = 14000;              // 그림의 크기와 자리, 이만큼 가까우면 맞춘 것으로 친다, 이만큼 가만히 들고 있으면 놓게 한다
const SHAPE = { 18: [6, 3], 32: [8, 4], 50: [10, 5] }, PICS = [['cards', 9], ['cards2', 12], ['cards3', 8], ['cards4', 6]].flatMap(([name, n]) => Array.from({ length: n }, (_, i) => [name, i]));
// 한 변의 이음매. 길이가 1인 변을 따라 [조절점 둘, 끝점], 위쪽이 바깥이다
const CURVE = [[0, 0, .35, .15, .37, .05], [.37, .05, .4, 0, .38, -.05], [.38, -.05, .2, -.2, .5, -.2], [.5, -.2, .8, -.2, .62, -.05], [.62, -.05, .6, 0, .63, .05], [.63, .05, .65, .15, 1, 0]];
function edge(p, x, y, ux, uy, L, s) { if (!s) { p.lineTo(x + ux * L, y + uy * L); return; } const at = (a, b) => [x + (ux * a - uy * b * s) * L, y + (uy * a + ux * b * s) * L]; for (const [a, b, d, e, f, g] of CURVE) p.bezierCurveTo(...at(a, b), ...at(d, e), ...at(f, g)); }

function make(A) {
  const [cols, rows] = SHAPE[A.o.n] || SHAPE[32], S = BW / cols, PAD = S * .25, total = cols * rows, r = K.rng(A.seed), [sheet, cell] = PICS[r.int(PICS.length)], score = new Map(), people = () => [0, ...A.players()];
  const side = () => Array.from({ length: total }, () => (r() < .5 ? 1 : -1)), across = side(), below = side();      // 오른쪽 변과 아래쪽 변. 1이면 튀어나오고 -1이면 들어간다
  const goal = i => [X0 + i % cols * S, Y0 + Math.floor(i / cols) * S], won = Array(total).fill(-1), by = Array(total).fill(-1), touched = Array(total).fill(0), moved = new Set();
  const pos = scatter(), seen = pos.map(p => ({ ...p })), order = r.mix(pos.map((_, i) => i)); let mine = null, sentAt = 0, doneAt = 0, art = null, told = '';
  // 그림판 아래와 양옆에 조각을 흩어 놓는다
  function scatter() {
    const spots = [], nx = Math.floor(482 / (S * 1.02)), top = Y0 + BH + 9, ny = Math.max(1, Math.floor((354 - top) / S)), dy = ny > 1 ? (354 - top - S) / (ny - 1) : 0, down = Math.floor(BH / S); for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) spots.push([7 + a * (482 - S) / (nx - 1), top + b * dy]);
    for (let b = 0; b < down; b++) spots.push([5, Y0 + b * S], [X0 + BW + 66 - S, Y0 + b * S]); return r.mix(spots).slice(0, total).map(([x, y]) => ({ x: Math.round(x + r() * 4 - 2), y: Math.round(y + r() * 4 - 2) }));
  }
  function cut() {
    if (art || !K.ready(K.image(sheet))) return art; const q = 2.5, size = Math.ceil((S + PAD * 2) * q);
    return art = pos.map((_, i) => {
      const e = document.createElement('canvas'), g = e.getContext('2d'), p = new Path2D(), a = i % cols, b = Math.floor(i / cols); e.width = e.height = size; g.scale(q, q); g.translate(PAD, PAD);
      p.moveTo(0, 0); edge(p, 0, 0, 1, 0, S, b ? -below[i - cols] : 0); edge(p, S, 0, 0, 1, S, a < cols - 1 ? across[i] : 0); edge(p, S, S, -1, 0, S, b < rows - 1 ? below[i] : 0); edge(p, 0, S, 0, -1, S, a ? -across[i - 1] : 0); p.closePath();
      g.save(); g.clip(p); K.cell(g, sheet, cell, -a * S, -b * S, BW, BH); g.restore(); g.strokeStyle = 'rgba(24,18,44,.78)'; g.lineWidth = 1; g.stroke(p); return e;
    });
  }
  const raise = i => { order.splice(order.indexOf(i), 1); order.push(i); }, near = (i, x, y) => { const [a, b] = goal(i); return Math.hypot(x - a, y - b) < FIT; }, set = (i, x, y) => { pos[i].x = clamp(x, 0, 492 - S); pos[i].y = clamp(y, 24, 358 - S); };
  const top = (x, y) => { for (let k = total - 1; k >= 0; k--) { const i = order[k], p = pos[i]; if (won[i] < 0 && by[i] < 0 && x > p.x - 2 && x < p.x + S + 2 && y > p.y - 2 && y < p.y + S + 2) return i; } return -1; };
  function hold(i, no) { by.forEach((n, j) => { if (n === no && j !== i) by[j] = -1; }); by[i] = no; touched[i] = now(); raise(i); }
  function fix(i, no) { const [a, b] = goal(i); pos[i].x = a; pos[i].y = b; by[i] = -1; if (won[i] >= 0) return; won[i] = no; score.set(no, (score.get(no) || 0) + 1); if (mine?.i === i) mine = null; A.spark.pop(a + S / 2, b + S / 2, S * 1.15); A.sfx('piece', no === A.me && A.play ? .9 : .4); }
  // ---------- 라그 화면이 정하는 것 ----------
  function grab(no, i) { if (doneAt || won[i] !== -1 || by[i] >= 0 && by[i] !== no) return false; hold(i, no); A.say({ g: [i, no] }); return true; }
  function drop(no, i, x, y) {
    if (by[i] !== no) { if (no && won[i] === -1) A.tell(no, { r: [i, Math.round(pos[i].x), Math.round(pos[i].y)] }); return; } by[i] = -1; moved.delete(i); if (!near(i, x, y)) { set(i, x, y); A.say({ r: [i, Math.round(pos[i].x), Math.round(pos[i].y)] }); return; }
    fix(i, no); A.say({ p: [i, no] }); if (won.every(n => n >= 0)) { doneAt = Math.round(A.t()); A.loud('cheer', .8); A.dirty(); }
  }
  // 라그 화면이 알려 준 것. 모두에게 온 것과 나에게만 온 것이 같은 꼴이다
  function news(d) {
    if (d.g) { const [i, no] = d.g; if (no !== A.me || !A.play) { if (mine?.i === i) mine = null; hold(i, no); } } if (d.p) fix(...d.p);
    if (d.r) { const [i, x, y] = d.r; if (mine?.i !== i) { by[i] = -1; set(i, x, y); } } for (const [i, x, y] of d.m || []) if (mine?.i !== i && won[i] < 0) set(i, x, y);
  }
  const live = i => Number.isInteger(i) && i >= 0 && i < total, spot = () => [A.P.x - mine.dx, A.P.y - mine.dy - (A.P.touch ? 22 : 0)];
  return {
    free: () => false, start() {},
    tick(T) {
      const t = now(); cut(); if (mine && by[mine.i] !== A.me) mine = null; if (mine) { set(mine.i, ...spot()); const s = Math.round(pos[mine.i].x) + '.' + Math.round(pos[mine.i].y); if (s !== told) { touched[mine.i] = t; if (A.host) { told = s; moved.add(mine.i); } else if (t - sentAt > 120) { told = s; sentAt = t; A.send('m', mine.i, ...s.split('.').map(Number)); } } }
      if (!A.host) return; by.forEach((no, i) => { if (no > 0 && t - touched[i] > IDLE) drop(no, i, pos[i].x, pos[i].y); }); if (moved.size && t - sentAt > Math.max(110, A.gap())) { sentAt = t; A.say({ m: [...moved].map(i => [i, Math.round(pos[i].x), Math.round(pos[i].y)]) }); moved.clear(); }
    },
    down(x, y) { if (!A.play || doneAt || mine) return; const i = top(x, y); if (i < 0) return; const own = { i, dx: x - pos[i].x, dy: y - pos[i].y }; if (A.host) { if (!grab(0, i)) return; } else { hold(i, A.me); A.send('g', i); } mine = own; told = ''; A.sfx('move', .4); },
    up() { if (!mine) return; const { i } = mine, [x, y] = spot(); mine = null; set(i, x, y); if (A.host) drop(0, i, pos[i].x, pos[i].y); else { by[i] = -1; if (near(i, pos[i].x, pos[i].y)) { const [a, b] = goal(i); pos[i].x = a; pos[i].y = b; } A.send('d', i, Math.round(pos[i].x), Math.round(pos[i].y)); } },
    hear(no, [k, i, x, y]) { if (!live(i)) return; if (k === 'g') grab(no, i); else if (!Number.isFinite(x) || !Number.isFinite(y)) return; else if (k === 'm' && by[i] === no) { set(i, x, y); touched[i] = now(); moved.add(i); } else if (k === 'd') drop(no, i, x, y); },
    left(no) { by.forEach((n, i) => { if (n === no) drop(no, i, pos[i].x, pos[i].y); }); },
    fast: news, told: news,
    state: () => ({ p: pos.flatMap(p => [Math.round(p.x), Math.round(p.y)]), w: won, b: by, t: doneAt }),
    ...(A.host ? {} : { state(d) { doneAt = d.t || 0; score.clear(); (d.w || []).forEach((no, i) => { won[i] = no; if (no >= 0) { score.set(no, (score.get(no) || 0) + 1); [pos[i].x, pos[i].y] = goal(i); if (mine?.i === i) mine = null; } else if (mine?.i !== i) { by[i] = d.b[i]; set(i, d.p[i * 2], d.p[i * 2 + 1]); } }); } }),
    draw(c, T) {
      const t = now(), left = won.filter(n => n < 0).length; K.back(c, 'bg_board'); K.plate(c, X0 - 6, Y0 - 5, BW + 12, BH + 10, 'rgba(12,16,36,.9)', 7); K.plate(c, X0, Y0, BW, BH, '#39477c', 2); if (A.o.hint) K.cell(c, sheet, cell, X0, Y0, BW, BH, { alpha: .16 });
      if (!left) K.cell(c, sheet, cell, X0, Y0, BW, BH); else if (art) {
        for (const i of order) if (won[i] >= 0) { const [a, b] = goal(i); c.drawImage(art[i], a - PAD, b - PAD, S + PAD * 2, S + PAD * 2); }
        const over = A.play && !mine && A.P.over ? top(A.P.x, A.P.y) : -1; if (mine) A.ui.cursor = 'grabbing'; else if (over >= 0) A.ui.cursor = 'grab';
        for (const i of order) { if (won[i] >= 0) continue; const p = pos[i], v = seen[i], own = mine?.i === i, up = by[i] >= 0 ? 1.1 : i === over ? 1.05 : 1, w = (S + PAD * 2) * up; if (own) { v.x = p.x; v.y = p.y; } else { v.x += (p.x - v.x) * .3; v.y += (p.y - v.y) * .3; } c.drawImage(art[i], v.x + S / 2 - w / 2, v.y + S / 2 - w / 2, w, w); }
        for (const i of order) if (by[i] >= 0 && mine?.i !== i && won[i] < 0) K.face(c, A, by[i], seen[i].x + S * .92, seen[i].y + S * .08, 19);
      } else K.text(c, '그림을 가져오고 있어요', X0 + BW / 2, Y0 + 90, 13, C.ivory, 'center', .2);
      K.strip(c, A, '직소 퍼즐', undefined, 0, { mid: K.time(doneAt || Math.max(0, T)) }); if (left) K.text(c, '남은 조각 ' + left + '개', 490, 16, 11.4, C.ivory, 'right', .2);
      if (doneAt) { K.plate(c, 128, 236, 240, 46, 'rgba(12,16,36,.94)', 15); K.text(c, '완성했어요! ' + K.time(doneAt), 248, 266, 19, C.amber, 'center', .2); people().slice(0, 12).forEach((no, i, all) => { const x = 248 + (i - (all.length - 1) / 2) * Math.min(42, 440 / all.length); if (no) K.person(c, A.look(no), x, 350, 6 + (Math.floor(t / 180) + i) % 2, 1); else K.rag(c, 8, x, 352, .27); }); }
      const list = people().map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '개' })); K.ranks(c, A, 500, 28, 134, 254, list, { title: '맞춘 조각' }); K.plate(c, 500, 286, 134, 70, 'rgba(12,16,36,.88)', 8); K.cell(c, sheet, cell, 504, 289, 126, 63);
    },
    get over() { return A.host && !!doneAt && A.t() > doneAt + 4200; },
    result() { const list = people().map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]).map(([no, n]) => [no, n + '개']); return doneAt ? { title: K.time(doneAt) + ' 만에 완성했어요', best: [0, Math.max(1, Math.round(doneAt / 1000)) + '초'], list } : { title: '조각 ' + won.filter(n => n >= 0).length + '개를 맞췄어요', best: [0, '-'], list }; },
  };
}
M.GAMES.jigsaw = { art: ['cards', 'cards2', 'cards3', 'cards4', 'rag'], make };
})();
