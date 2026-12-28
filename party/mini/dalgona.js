/* 달고나 뽑기. 달고나에 찍힌 모양의 선을 따라 바늘로 천천히 문질러 모양을 떼어 낸다. 선에서 벗어나거나 너무 빠르면 금이 가고, 세 번 금이 가면 부서진다. 정해진 수만큼 먼저 떼어 낸 사람이 이긴다.
   점수 하나로 센다: 끝내기 전에는 떼어 낸 수 x 100 + 지금 것을 판 정도(%), 끝낸 뒤에는 거기에 남은 시간(0.1초)을 더한 값. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K, P = Math.PI;
const CX = 250, CY = 188, DISC = 270, GOOD = 6.5, BAD = 14, FAST = 122, WARN = 88, LIFE = 3, LIFT = 1100, WAIT = 1700;      // 달고나의 자리와 크기, 이만큼 가까우면 파진다, 이만큼 벗어나면 금이 간다, 1초에 이보다 빠르면 금이 간다, 기회, 떼어 낸 것을 보여 주는 시간, 새것이 나올 때까지
const arc = (x, y, r, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; });
// 닫힌 선을 4픽셀마다 나눈 점들
const along = list => list.flatMap(([x, y], i) => { const [a, b] = list[(i + 1) % list.length], n = Math.max(1, Math.round(Math.hypot(a - x, b - y) / 4)); return Array.from({ length: n }, (_, k) => [x + (a - x) * k / n, y + (b - y) * k / n]); });
const SHAPES = [
  ['동그라미', arc(0, 0, 76, -P / 2, P * 1.5, 60).slice(0, -1)], ['세모', [[0, -86], [84, 58], [-84, 58]]],
  ['별', Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 40 : 94, t = -P / 2 + i * P / 5; return [Math.cos(t) * r, Math.sin(t) * r + 6]; })],
  ['하트', Array.from({ length: 64 }, (_, i) => { const t = i * P / 32; return [80 * Math.sin(t) ** 3, -5 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) - 8]; })],
  ['우산', [...arc(0, 0, 84, P, P * 2, 40), ...arc(56, 0, 28, 0, -P, 16).slice(1), ...arc(0, 0, 28, 0, -1.35, 8).slice(1), [6, 60], ...arc(-12, 60, 18, 0, P, 12), [-30, 52], [-18, 52], ...arc(-12, 60, 6, P, 0, 6), [-6, -27], ...arc(0, 0, 28, -1.79, -P, 8), ...arc(-56, 0, 28, 0, -P, 16).slice(1, -1)]],
].map(([name, list]) => ({ name, dots: along(list) }));
const ORDER = { 1: r => [2 + r.int(3)], 3: r => [r.int(2), 2 + r.int(2), 4], 5: () => [0, 1, 2, 3, 4] };

function make(A) {
  const n = A.o.n, out = A.o.mode === 'out', total = M.DATA.GAMES.dalgona.time(A.o), most = n * 100 + total / 100, list = (ORDER[n] || ORDER[3])(K.rng(A.seed)).map(i => SHAPES[i]), text = s => (s > n * 100 ? ((total - (s - n * 100) * 100) / 1000).toFixed(1) + '초' : Math.floor(s / 100) + '개 · ' + s % 100 + '%');
  let k = 0, cut = [], cracks = 0, press = null, speed = 0, calm = 0, lift = 0, broke = 0, done = false, scratch = 0, tip = null, seen = null, last = now();      // press 바늘을 댄 곳 {x, y, at}, seen 구경할 때 보이는 라그의 달고나 [몇째, 판 자리, 금]
  const bits = () => { let s = ''; for (let i = 0; i < cut.length; i += 4) s += ((cut[i] ? 8 : 0) + (cut[i + 1] ? 4 : 0) + (cut[i + 2] ? 2 : 0) + (cut[i + 3] ? 1 : 0)).toString(16); return s; }, open = s => [...String(s)].flatMap(h => { const v = parseInt(h, 16) || 0; return [v & 8, v & 4, v & 2, v & 1].map(Boolean); });
  const R = K.race(A, { most, unit: '', board: () => [k, bits(), cracks, broke ? 1 : 0] }), plays = () => A.play && !done, fresh = () => { cut = list[Math.min(k, n - 1)].dots.map(() => false); cracks = 0; broke = lift = 0; press = null; speed = 0; }, gain = v => { if (v > R.mine.s) R.add(v - R.mine.s); }; fresh();
  const near = (x, y) => { let best = 1e9; for (const [a, b] of list[k].dots) { const d = Math.hypot(CX + a - x, CY + b - y); if (d < best) best = d; } return best; };
  function crack(why) { cracks++; press = null; speed = 0; calm = now() + 650; A.sfx('crumble', .9); if (cracks < LIFE) { A.spark.word(CX, CY - 108, why, C.red, 16); return; } broke = now(); A.sfx('caught', .7); A.spark.word(CX, CY - 108, '부서졌어요!', C.red, 20); if (out) { done = true; R.finish(); } }
  function rub(x, y) {
    const t = now(), dx = x - press.x, dy = y - press.y, far = Math.hypot(dx, dy), dt = Math.max(1, t - press.at); if (far < .4) return; speed += (far / Math.max(dt, 8) * 1000 - speed) * Math.min(1, dt / 130); const { dots } = list[k];
    for (let q = 0, m = Math.ceil(far / 2); q <= m; q++) { const a = press.x + dx * q / m - CX, b = press.y + dy * q / m - CY; dots.forEach((p, i) => { if (!cut[i] && Math.hypot(p[0] - a, p[1] - b) < GOOD) { cut[i] = true; scratch++; } }); }
    press = { x, y, at: t }; if (scratch > 5) { scratch = 0; A.sfx('step', .35); } const left = cut.filter(v => !v).length; gain(k * 100 + Math.min(99, Math.floor((1 - left / cut.length) * 100)));
    if (left < 2) { cut.fill(true); press = null; lift = t; A.sfx('flag', .9); A.spark.word(CX, CY - 108, list[k].name + ' 떼어 냈어요!', C.mint, 18); if (k + 1 >= n) { done = true; gain(n * 100 + Math.max(1, Math.floor((total - A.t()) / 100))); R.finish(); A.sfx('win', .7); } else gain((k + 1) * 100); return; }
    if (near(x, y) > BAD) crack('선에서 벗어났어요!'); else if (speed > FAST) crack('너무 빨라요!');
  }
  function disc(c, s, mark, bad, o = {}) {
    const { dots } = s, path = f => { c.beginPath(); dots.forEach(([x, y], i) => { if (!f(i)) return; const [a, b] = dots[(i + 1) % dots.length]; c.moveTo(CX + x, CY + y); c.lineTo(CX + a, CY + b); }); };
    c.save(); if (o.alpha !== undefined) c.globalAlpha *= o.alpha; K.cell(c, 'dalgona', o.gone ? 3 : 0, CX - DISC / 2, CY - DISC / 2, DISC, DISC); if (o.gone) { c.restore(); return; } if (bad) K.cell(c, 'dalgona', Math.min(2, bad), CX - DISC / 2, CY - DISC / 2, DISC, DISC);
    c.lineCap = 'round'; path(() => true); c.strokeStyle = 'rgba(255,226,160,.55)'; c.lineWidth = 7; c.stroke(); path(i => !mark[i]); c.strokeStyle = '#7c4012'; c.lineWidth = 4.4; c.stroke(); path(i => mark[i]); c.strokeStyle = '#fff4d2'; c.lineWidth = 3.4; c.stroke(); c.restore();
  }
  function piece(c, s, u) { const { dots } = s, z = 1 + .16 * Math.min(1, u * 3), up = 16 * Math.min(1, u * 3); c.save(); c.translate(CX, CY - up); c.scale(z, z); c.beginPath(); dots.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.save(); c.clip(); K.cell(c, 'dalgona', 0, -DISC / 2, -DISC / 2, DISC, DISC); c.restore(); c.strokeStyle = '#7c4012'; c.lineWidth = 3.4; c.lineJoin = 'round'; c.stroke(); c.restore(); }
  return {
    start() { R.start(); },
    tick(T) {
      const t = now(), dt = Math.min(200, t - last); last = t; R.tick(); if (!plays()) return; if (T >= total) { done = true; press = null; R.finish(); A.sfx('finish', .6); return; }
      if (!press || t - press.at > 40) speed *= Math.exp(-dt / 110); if (lift && t - lift > LIFT) { k++; fresh(); } if (broke && t - broke > WAIT) { fresh(); A.sfx('ready', .5); }
    },
    down(x, y) { tip = [x, y]; if (!plays() || lift || broke || now() < calm || x > 492) return; if (near(x, y) > BAD - 2) { A.sfx('wrong', .3); return; } speed = 0; press = { x, y, at: now() }; rub(x + .5, y); },
    move(x, y) { tip = [x, y]; if (press && plays()) rub(x, y); }, up() { press = null; }, release() { press = null; }, out() { press = null; },
    draw(c, T) {
      const t = now(), mine = plays() || A.play && !!lift && t - lift < LIFT, look = mine ? null : seen, i = mine ? k : clamp(look?.[0] ?? 0, 0, n - 1), s = list[i], mark = mine ? cut : look ? open(look[1]) : A.host ? cut : [], bad = mine || A.host && !look ? cracks : look?.[2] || 0; K.back(c, 'bg_board');
      const u = mine && lift ? (t - lift) / LIFT : -1, gone = mine ? broke > 0 : !!look?.[3] || A.host && !look && broke > 0; disc(c, s, mark, bad, { gone, alpha: u >= 0 ? Math.max(0, 1 - u * 1.6) : 1 }); if (u >= 0) piece(c, s, u);
      K.strip(c, A, '달고나 뽑기 ' + (i + 1) + ' / ' + n + ' · ' + s.name + (mine ? '' : A.play && done ? '' : ' · 라그의 달고나'), total - T, total);
      if (mine) {
        const v = clamp(speed / FAST, 0, 1); K.text(c, '빠르기', 150, 346, 10.6, C.soft, 'right', .2); K.plate(c, 158, 337, 184, 10, '#232c55', 5); K.plate(c, 158, 337, Math.max(10, 184 * v), 10, v > .95 ? '#ff8d78' : v > WARN / FAST ? '#ffd08a' : '#8fe3c4', 5); K.plate(c, 158 + 184 * WARN / FAST, 334, 1.6, 16, '#fffdf6', .8);
        K.text(c, '남은 기회', 20, 44, 10.6, C.soft, 'left', .2); for (let q = 0; q < LIFE; q++) K.plate(c, 72 + q * 15, 35, 11, 11, q < LIFE - cracks ? '#e9a24a' : 'rgba(12,16,36,.6)', 5.5);
        if (T < 9000 && !k && !cracks) { K.plate(c, 112, 28, 280, 24, 'rgba(12,16,36,.88)', 12); K.text(c, '선을 따라 천천히 문지르세요', 252, 44.6, 12.4, C.amber, 'center', .2); } if (tip && A.P.over && tip[0] < 492 && K.ready(K.image('needle2'))) { A.ui.cursor = 'none'; K.put(c, 'needle2', 0, tip[0], tip[1], 12, 148, .5); } else if (A.P.over && A.P.x < 492) A.ui.cursor = 'crosshair';
      } else if (A.play) { K.plate(c, 130, 318, 240, 28, 'rgba(12,16,36,.9)', 13); K.text(c, broke ? '부서져서 여기까지예요' : R.mine.s > n * 100 ? '모두 떼어 냈어요!' : '시간이 다 됐어요', 250, 337, 13, R.mine.s > n * 100 ? C.mint : C.ivory, 'center', .2); }
      K.ranks(c, A, 500, 28, 134, 328, R.rows().map(r => ({ ...r, text: text(R.all.get(r.no).s) })), { title: '순위' });
    },
    hear: (no, a) => R.hear(no, a), fast(d) { R.fast(d); if (d.b) seen = d.b; }, left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done), get over() { return R.over; },
    result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, text(R.all.get(r.no).s)]) }; },
  };
}
M.GAMES.dalgona = { art: ['dalgona', 'needle2', 'rag'], make };
})();
