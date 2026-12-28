/* 탑 쌓기. 크레인에 매달려 좌우로 움직이는 층을 때맞춰 떨어뜨려 탑을 높이 쌓는다. 딱 맞게 쌓을수록 점수가 크고, 어긋나게 쌓을수록 탑이 흔들린다. 세 번 놓치면 끝난다.
   층이 나오는 차례와 크레인의 빠르기는 라그와 모두가 똑같다. 쌓는 것은 저마다 제 화면에서 셈하고, 구경하는 사람에게는 라그의 탑을 0.5초마다 알려 준다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// 층 하나는 그림에서 300x120이다. WIDE x TALL로 줄여서 쓴다. FLOOR 땅의 높이, TOP 매달린 층의 아래쪽 높이, SNAP 이 안이면 딱 맞음, CATCH 이 안이면 얹힘
const TICK = 1000 / 60, KT = .28, WIDE = 300 * KT, TALL = 120 * KT, CX = 218, FLOOR = 338, TOP = 100, EYE = 214, SNAP = 6, CATCH = 45, FALL = .46, LIVES = 3, REST = 330, SWING = 112;

function make(A) {
  const total = A.o.time * 1000, rnd = K.rng(A.seed), kinds = [0], kind = n => { while (kinds.length <= n) { let k; do k = 1 + rnd.int(8); while (k === kinds[kinds.length - 1]); kinds.push(k); } return kinds[n]; };
  // xs 층마다의 가운데(흔들림은 빼고), hang 크레인이 어디까지 흔들렸는가, drop 떨어지는 층 {x, y 땅에서 잰 높이, v, k, miss 어느 쪽으로 빗나갔는가, turn 기울기}
  let xs = [0], hang = 0, drop = null, lives = LIVES, streak = 0, done = false, went = 0, camX = 0, camY = 0, readyAt = 0, landAt = -1e9, shakeAt = -1e9, breaks = [], shown = null, over = 0; const R = K.race(A, { most: 9999, unit: '점', board: () => [xs.length, lives, ...xs.slice(-11).map(v => Math.round(v))].join() });
  const plays = () => A.play && !done, last = () => xs[xs.length - 1], speed = n => 1.45 + Math.min(1.7, n * .062), hook = () => camX + Math.sin(hang) * SWING;
  // 요즘 쌓은 층이 어긋난 만큼 흔들린다. 딱 맞게 쌓으면 다시 잠잠해진다
  const loose = () => { let s = 0; for (let k = Math.max(1, xs.length - 6); k < xs.length; k++) s += Math.abs(xs[k] - xs[k - 1]); return xs.length < 4 ? 0 : Math.min(24, s * .17 + xs.length * .16); }, sway = T => Math.sin(T / 620) * loose(), lean = (k, n) => Math.pow(k / Math.max(1, n - 1), 1.5);

  // 매달린 층의 바닥은 늘 화면의 TOP 자리에 있다. 거기서 똑바로 떨어진다
  function release() { if (!plays() || drop || now() < readyAt) return; drop = { x: hook(), y: FLOOR - TOP + camY, v: 0, k: kind(xs.length), miss: 0, turn: 0 }; A.sfx('move', .5); }
  function land(T) {
    const at = last() + sway(T), dx = drop.x - at, n = xs.length, y = n * TALL; if (Math.abs(dx) > CATCH) { drop.miss = Math.sign(dx); return; }
    const exact = Math.abs(dx) <= SNAP; xs.push(last() + (exact ? 0 : dx)); landAt = now(); drop = null; readyAt = now() + REST; const sx = CX + at - camX, sy = FLOOR + camY - y - 26;
    if (exact) { streak++; const pay = 2 + Math.min(4, streak - 1); R.add(pay); A.sfx('floor', .6); A.sfx('perfect', .6 + Math.min(.4, streak * .08)); A.spark.word(sx, sy, '딱 맞았어요! +' + pay, C.amber, 14 + Math.min(4, streak)); } else { streak = 0; R.add(1); A.sfx('floor', .8); A.spark.word(sx, sy, '+1', C.ivory, 13); if (Math.abs(dx) > 26) shakeAt = now(); }
  }
  function lose() { lives--; streak = 0; breaks.push({ x: drop.x, y: Math.max(0, camY - 14), at: now() }); drop = null; readyAt = now() + 620; A.sfx('collapse', .7); A.spark.word(CX, 150, lives > 0 ? '놓쳤어요! 남은 기회 ' + lives : '모두 놓쳤어요', C.red, 17); if (lives < 1) finish(); }
  function finish() { if (done) return; done = true; over = now(); R.finish(); drop = null; A.sfx('finish', .6); }
  function step(T) {
    if (!drop) { hang += speed(xs.length) * TICK / 1000; } else { hang += speed(xs.length) * TICK / 1000 * .25; drop.v += FALL; const was = drop.y; drop.y -= drop.v; if (drop.miss) { drop.x += drop.miss * 2.4; drop.turn += drop.miss * .035; } const top = xs.length * TALL; if (!drop.miss && was >= top && drop.y <= top) land(T); if (drop && drop.y < Math.max(0, camY - 44)) lose(); }
    const y = Math.max(0, (xs.length + 1) * TALL - (FLOOR - EYE)); camY += (y - camY) * .07; camX += (last() - camX) * .07;
  }
  return {
    start() { R.start(); },
    tick(T) { if (plays()) { if (T - went > 1500) went = T - 200; while (went + TICK <= T) { went += TICK; if (went > 0) step(went); if (done) break; } if (plays() && T >= total) finish(); } R.tick(); },
    down(x) { if (x < 440) release(); }, key(code, on, again) { if (!['Space', 'ArrowDown', 'KeyS', 'KeyZ'].includes(code)) return false; if (on && !again) release(); return true; },
    draw(c, T) {
      const t = now(), own = A.play || A.host, view = own ? { xs, n: xs.length, base: 0, lives } : shown || { xs: [0], n: 1, base: 0, lives: LIVES }; K.back(c, 'bg_sky');
      if (!own) { const to = Math.max(0, (view.n + 1) * TALL - (FLOOR - EYE)), x = view.xs[view.xs.length - 1]; camY += (to - camY) * .1; camX += (x - camX) * .1; }
      const shake = t - shakeAt < 360 ? Math.sin(t / 26) * 3 * (1 - (t - shakeAt) / 360) : 0, px = x => CX + x - camX + shake, py = y => FLOOR + camY - y; c.save(); c.beginPath(); c.rect(0, 23, 436, 337); c.clip();
      if (camY < 60) K.slab(c, 'ground', 0, -40, py(0), 520, .34);
      // 쌓인 층
      const s = own ? sway(T) : 0, squash = t - landAt < 110 ? 2 : 0; view.xs.forEach((x, j) => { const k = view.base + j, y = k * TALL; if (py(y) < 0 || py(y) > 420) return; K.put(c, 'tower', kind(k), px(x + s * lean(k, view.n)), py(y) + (k === view.n - 1 ? squash : 0), 160, 140, KT); });
      if (done && own && t - over > 260) { const u = clamp((t - over - 260) / 300, 0, 1), k = view.n; K.put(c, 'tower', 9, px(last() + s), py(k * TALL) - (1 - u * u) * 120, 160, 140, KT); }
      if (drop) K.put(c, 'tower', drop.k, px(drop.x), py(drop.y), 160, 140, KT, { rot: drop.turn }); breaks = breaks.filter(o => t - o.at < 520); for (const o of breaks) K.put(c, 'tower', 11, px(o.x), py(o.y), 160, 140, KT * (1 + (t - o.at) / 1700), { alpha: 1 - Math.max(0, (t - o.at - 200) / 320) });
      // 크레인
      if (plays()) { const x = px(hook()), y = TOP - TALL; c.strokeStyle = '#23262f'; c.lineWidth = 3; c.beginPath(); c.moveTo(CX + (x - CX) * .55, 20); c.lineTo(x, y - 24); c.stroke(); K.put(c, 'tower', 10, x, y + 3, 160, 150, KT * 1.15); if (!drop && t >= readyAt - 200) K.put(c, 'tower', kind(xs.length), x, TOP, 160, 140, KT, { alpha: clamp((t - readyAt + 200) / 200, 0, 1) }); }
      c.restore(); K.plate(c, 10, 30, 92, 66, 'rgba(12,16,36,.84)', 10); K.text(c, view.n + '층', 56, 60, 24, C.amber, 'center', .2); for (let k = 0; k < LIVES; k++) K.plate(c, 56 - LIVES * 9 + k * 18 + 2, 74, 14, 9, k < view.lives ? '#8fe3c4' : '#33406b', 4);
      if (own && streak > 1 && !done) K.text(c, streak + '번 연속!', 56, 113, 11.4, C.mint, 'center', .3);
      if (plays() && T < 6000 && xs.length < 3) { K.plate(c, 96, 332, 244, 25, 'rgba(12,16,36,.88)', 12); K.text(c, '때맞춰 눌러서 떨어뜨리세요 (Space)', 218, 349, 12, C.amber, 'center', .22); } if (done && own) { K.plate(c, 118, 40, 200, 34, 'rgba(12,16,36,.9)', 17); K.text(c, xs.length + '층까지 쌓았어요', 218, 62, 15, C.amber, 'center', .22); }
      K.strip(c, A, own ? '탑 쌓기' : '탑 쌓기 · 라그의 탑', total - T, total); K.ranks(c, A, 442, 28, 190, 326, R.rows(), { title: '점수' });
    },
    hear: (no, a) => R.hear(no, a), left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done),
    fast(d) { R.fast(d); if (typeof d.b !== 'string') return; const [n, l, ...list] = d.b.split(',').map(Number); if (!(n > 0 && n < 2000) || !list.length || !list.every(Number.isFinite)) return; if (shown && n > shown.n) landAt = now(); shown = { n, lives: l, xs: list, base: n - list.length }; },
    get over() { return R.over && now() > over + 1500; }, result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.tower = { art: ['tower', 'ground'], make };
})();
