/* 미로 찾기. 모두 똑같은 미로를 차례로 빠져나온다. 갈수록 미로가 커진다. 정해진 수만큼 먼저 빠져나온 사람이 이긴다. 같은 미로에 있는 사람은 서로 보인다(부딪치지는 않는다).
   점수 하나로 센다: 끝내기 전에는 빠져나온 미로의 수, 끝낸 뒤에는 거기에 남은 시간(0.1초)을 더한 값. 걸음은 [몇째 미로, 어디서부터, 간 쪽들]로 모아서 알린다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const SIZE = [[19, 13], [23, 15], [29, 19], [33, 21], [33, 21]], STEP = 96, X = 8, Y = 28, W = 492, H = 326, DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]], FINE = 3;
const KEYS = { ArrowRight: 0, KeyD: 0, ArrowDown: 1, KeyS: 1, ArrowLeft: 2, KeyA: 2, ArrowUp: 3, KeyW: 3, Space: 3 };
// k째 미로. 길이 하나뿐이면 답답해서 벽을 몇 군데 더 튼다
function build(seed, k) {
  const [cols, rows] = SIZE[Math.min(k, SIZE.length - 1)], rnd = K.rng(seed + k * 7919 + 5), open = Array(cols * rows).fill(false), at = (x, y) => y * cols + x, stack = [[1, 1]]; open[at(1, 1)] = true;
  while (stack.length) { const [x, y] = stack[stack.length - 1], ways = DIR.filter(([a, b]) => { const u = x + a * 2, v = y + b * 2; return u > 0 && v > 0 && u < cols - 1 && v < rows - 1 && !open[at(u, v)]; }); if (!ways.length) { stack.pop(); continue; } const [a, b] = rnd.pick(ways); open[at(x + a, y + b)] = open[at(x + a * 2, y + b * 2)] = true; stack.push([x + a * 2, y + b * 2]); }
  for (let n = 0, left = 3 + k * 2; n < 300 && left > 0; n++) { const x = 1 + rnd.int(cols - 2), y = 1 + rnd.int(rows - 2), i = at(x, y); if (open[i] || (x + y) % 2 === 0) continue; const side = x % 2 ? open[at(x, y - 1)] && open[at(x, y + 1)] : open[at(x - 1, y)] && open[at(x + 1, y)]; if (side) { open[i] = true; left--; } }
  const s = Math.min(W / cols, H / rows); return { cols, rows, s, x: X + (W - cols * s) / 2, y: Y + (H - rows * s) / 2, open: (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && open[at(x, y)], end: [cols - 2, rows - 2], pic: null };
}
function make(A) {
  const n = A.o.n, total = M.DATA.GAMES.maze.time(A.o), most = n + total / 100, text = s => (s > n ? ((total - (s - n) * 100) / 1000).toFixed(1) + '초' : s + ' / ' + n), R = K.race(A, { most, unit: '' }), all = [], others = new Map(), news = [];
  let k = 0, me = { x: 1, y: 1, px: 1, py: 1, at: -1e9, dir: 1, way: 0 }, held = [], goal = null, done = false, walk = '', from = [1, 1], sentAt = 0, toldAt = 0, stepAt = 0;
  const maze = i => all[i] ||= build(A.seed, i), plays = () => A.play && !done;
  function look() { if (plays()) return k; const rest = [...R.all].filter(o => !o[1].done), one = rest.find(o => !o[0]) || rest.sort((a, b) => b[1].s - a[1].s)[0]; return one ? clamp(Math.floor(one[1].s), 0, n - 1) : n - 1; }
  // 갈 쪽. 나중에 누른 키부터 본다. 화면을 누르고 있으면 그쪽으로 간다
  function want(m) {
    const ok = d => m.open(me.x + DIR[d][0], me.y + DIR[d][1]); for (let i = held.length - 1; i >= 0; i--) if (ok(held[i])) return held[i]; if (held.length || !goal) return -1;
    const dx = goal[0] - m.x - (me.x + .5) * m.s, dy = goal[1] - m.y - (me.y + .5) * m.s, a = dx > 0 ? 0 : 2, b = dy > 0 ? 1 : 3, near = m.s * .6, list = Math.abs(dx) > Math.abs(dy) ? [[a, dx], [b, dy]] : [[b, dy], [a, dx]]; for (const [d, v] of list) if (Math.abs(v) > near && ok(d)) return d; return -1;
  }
  function flush(force) { if (walk && (force || now() - sentAt > 380)) { sentAt = now(); if (A.host) news.push([0, k, ...from, walk]); else A.send('p', k, ...from, walk); walk = ''; from = [me.x, me.y]; } }
  function step(t) {
    const m = maze(k); if (t - me.at < STEP) return; const d = want(m); if (d < 0) { me.px = me.x; me.py = me.y; return; } const late = t - me.at < STEP + 40 ? me.at + STEP : t; me.px = me.x; me.py = me.y; me.x += DIR[d][0]; me.y += DIR[d][1]; me.at = late; me.way = d; if (DIR[d][0]) me.dir = DIR[d][0]; walk += d; if (t - stepAt > 190) { stepAt = t; A.sfx('step', .28); }
    if (me.x !== m.end[0] || me.y !== m.end[1]) return; flush(true); k++; from = [1, 1]; me = { x: 1, y: 1, px: 1, py: 1, at: t, dir: 1, way: 0 }; goal = null;
    if (k < n) { R.add(1); A.sfx('flag', .8); A.spark.word(X + W / 2, Y + H / 2, k + '개 빠져나왔어요', C.amber, 20); return; } done = true; R.add(1 + Math.max(1, Math.floor((total - A.t()) / 100))); R.finish(); A.sfx('win', .8); A.spark.word(X + W / 2, Y + H / 2, '모두 빠져나왔어요!', C.amber, 24);
  }
  function move(no, i, x, y, way) {
    if (![i, x, y].every(Number.isInteger) || i < 0 || i >= n || typeof way !== 'string' || way.length > 60 || no === A.me && A.play) return; const m = maze(i); let o = others.get(no); if (!o || o.k !== i || o.list.length > 40) others.set(no, o = { k: i, x, y, px: x, py: y, at: now(), dir: 1, way: 0, list: [] });
    for (const q of way) { const d = DIR[q]; if (!d) return; x += d[0]; y += d[1]; if (!m.open(x, y)) return; o.list.push([x, y, +q]); }
  }
  return {
    start() { R.start(); },
    tick(T) {
      const t = now(); if (plays()) { if (T >= total) { done = true; flush(true); R.finish(); A.sfx('finish', .6); } else { step(t); flush(); } }
      for (const o of others.values()) { const pace = o.list.length > 9 ? STEP * .45 : o.list.length > 5 ? STEP * .75 : STEP; if (!o.list.length) { if (t - o.at > STEP) { o.px = o.x; o.py = o.y; } continue; } if (t - o.at < pace) continue; const [x, y, d] = o.list.shift(); o.px = o.x; o.py = o.y; o.x = x; o.y = y; o.way = d; o.pace = pace; if (DIR[d][0]) o.dir = DIR[d][0]; o.at = t; }
      R.tick(); if (A.host && news.length && t - toldAt > Math.max(200, A.gap())) { toldAt = t; A.say({ p: news.splice(0, 40) }); }
    },
    down(x, y) { if (plays()) goal = [x, y]; }, move(x, y) { if (goal) goal = [x, y]; }, up() { goal = null; }, release() { held = []; goal = null; },
    key(code, on) { const d = KEYS[code]; if (d === undefined) return false; held = held.filter(q => q !== d); if (on) held.push(d); return true; },
    draw(c, T) {
      const t = now(), i = look(), m = maze(i), sheet = K.image('maze'), { s } = m; K.back(c, 'bg_board'); K.plate(c, m.x - 4, m.y - 4, m.cols * s + 8, m.rows * s + 8, '#1a2145', 6);
      if (!m.pic && K.ready(sheet)) { const pic = m.pic = document.createElement('canvas'), z = s * FINE; pic.width = Math.ceil(m.cols * z); pic.height = Math.ceil(m.rows * z); const g = pic.getContext('2d'); K.smooth(g); for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) K.cell(g, 'maze', !m.open(x, y) ? 0 : x === m.end[0] && y === m.end[1] ? 2 : 1, x * z, y * z, z + .6, z + .6); }
      if (m.pic) c.drawImage(m.pic, m.x, m.y, m.cols * s, m.rows * s); const place = (o, pace) => { const u = clamp((t - o.at) / pace, 0, 1); return [m.x + (o.px + (o.x - o.px) * u + .5) * s, m.y + (o.py + (o.y - o.py) * u + .5) * s, u < 1 && (o.px !== o.x || o.py !== o.y)]; };
      const big = s / 24 * .6, list = []; for (const [no, o] of others) if (o.k === i && !(R.all.get(no)?.done) && (!no || A.players().includes(no))) { const [x, y, go] = place(o, o.pace || STEP); list.push({ no, x, y, go, o, mine: false }); } if (plays()) { const [x, y, go] = place(me, STEP); list.push({ no: A.me, x, y, go, o: me, mine: true }); }
      const many = list.length > 9; list.sort((a, b) => a.mine - b.mine || a.y - b.y).forEach(({ no, x, y, go, o, mine }) => {
        const yy = y + s * .42; if (mine) { c.strokeStyle = '#fffdf6'; c.lineWidth = 1.8; c.beginPath(); c.ellipse(x, yy, s * .46, s * .2, 0, 0, 7); c.stroke(); } const w = go ? K.stroll(DIR[o.way][0], DIR[o.way][1], t) : { rag: ['rag', 4], dir: 1 }; K.body(c, A, no, x, yy, { cell: go ? 8 + Math.floor(t / 70) % 6 : Math.floor(t / 280 + no) % 4, rag: w.rag, dir: no ? o.dir : w.dir, k: big * (mine ? 1.12 : 1), alpha: mine ? 1 : .72 });
        if (mine || !no || !many) K.text(c, mine ? '나' : A.name(no), x, yy - (no ? 50 : 72) * big - 1, mine ? 9.6 : 7.8, mine ? C.mint : C.ivory, 'center', .34); if (no && !mine) K.says(c, A, no, x, yy - 54 * big);
      });
      K.put(c, 'maze', 3, m.x + (m.end[0] + .5) * s, m.y + (m.end[1] + .72) * s, 64, 116, s / 96); if (plays() && T < 5000 && !i) K.text(c, '깃발까지 가세요', m.x + m.cols * s / 2, m.y + m.rows * s / 2, 20, C.amber, 'center', .3);
      K.strip(c, A, '미로 찾기 ' + (i + 1) + ' / ' + n + (plays() || A.play && done ? '' : ' · 라그의 미로'), total - T, total); K.ranks(c, A, 506, 28, 128, 328, R.rows().map(r => ({ ...r, text: text(R.all.get(r.no).s) })), { title: '순위' });
    },
    hear(no, a) { if (a[0] === 'p') { move(no, ...a.slice(1)); if (news.length < 60) news.push([no, ...a.slice(1)]); } else R.hear(no, a); }, fast(d) { for (const p of d.p || []) move(...p); if (d.s) R.fast(d); }, left(no) { R.drop(no); others.delete(no); },
    free: no => (A.host ? !!R.all.get(no)?.done : done), get over() { return R.over; },
    result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, text(R.all.get(r.no).s)]) }; },
  };
}
M.GAMES.maze = { art: ['maze', 'rag', 'rag4'], make };
})();
