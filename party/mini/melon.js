/* 수박 게임. 과일을 상자에 떨어뜨려 같은 과일끼리 붙이면 다음으로 큰 과일이 된다. 과일이 나오는 차례는 라그와 모두가 똑같다.
   과일이 구르고 쌓이는 것은 저마다 제 화면에서 셈한다. 구경하는 사람에게는 라그의 상자를 0.5초마다 알려 준다.
   움직임은 지난 자리와 지금 자리의 차이로 센다(px, py가 지난 자리). 겹친 과일을 여러 번 조금씩 밀어내서 쌓이게 한다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// 상자 그림의 배율과 자리, 안쪽 벽과 바닥, 넘치는 선
const KJ = .3578, JX = 150, JY = 26, L = JX + 46 * KJ, R = JX + 754 * KJ, F = JY + 846 * KJ, LINE = 80, HAND = 54;
const SIZE = [8.5, 12, 16, 19.5, 24, 29, 34.5, 41, 48, 56, 66], NAME = ['체리', '블루베리', '포도', '귤', '레몬', '키위', '사과', '복숭아', '배', '멜론', '수박'], PAY = [0, 1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 66];
const DT = 1000 / 120, G = 1000 * (DT / 1000) ** 2, FAST = 6.4, GROW = 130, HOLD = 110, REST = 430, SPILL = 1700;

// 상자 하나. onMerge(과일, x, y), onLand(과일)
function box(onMerge, onLand) {
  let list = [], serial = 0, danger = 0;
  const add = (k, x, y, more) => { const o = { id: ++serial, k, x, y, px: x, py: y, r: SIZE[k], from: SIZE[k], full: SIZE[k], a: 0, w: 0, age: 0, hold: 0, hit: false, ...more }; list.push(o); return o; };
  function step() {
    for (const o of list) {
      o.age += DT; if (o.hold > 0) o.hold -= DT; if (o.r < o.full) o.r = Math.min(o.full, o.r + (o.full - o.from) * DT / GROW); o.m = o.r * o.r;
      let vx = (o.x - o.px) * .998, vy = (o.y - o.py) * .998 + G; const v = Math.sqrt(vx * vx + vy * vy); if (v > FAST) { vx *= FAST / v; vy *= FAST / v; } o.px = o.x; o.py = o.y; o.x += vx; o.y += vy; o.a += o.w; o.w *= .994;
    }
    const join = [], taken = new Set();
    for (let n = 0; n < 8; n++) {
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, far = a.r + b.r, d2 = dx * dx + dy * dy; if (d2 >= far * far) continue;
        if (a.k === b.k && a.hold <= 0 && b.hold <= 0 && !taken.has(a) && !taken.has(b)) { taken.add(a); taken.add(b); join.push([a, b]); }
        const d = Math.sqrt(d2), nx = d > .01 ? dx / d : 0, ny = d > .01 ? dy / d : 1, s = (far - d) * .9 / (a.m + b.m); a.x -= nx * s * b.m; a.y -= ny * s * b.m; b.x += nx * s * a.m; b.y += ny * s * a.m; a.hit ||= land(a); b.hit ||= land(b);
      }
      for (const o of list) { if (o.x < L + o.r) o.x = L + o.r; else if (o.x > R - o.r) o.x = R - o.r; if (o.y > F - o.r) { o.y = F - o.r; o.hit ||= land(o); } }
    }
    rub(); for (const [a, b] of join) merge(a, b);
    // 떨어뜨린 지 조금 지난 과일이 선 위에 오래 머물면 넘친 것이다
    danger = list.some(o => o.age > 1000 && o.y - o.r < LINE) ? danger + DT : Math.max(0, danger - DT * 3);
  }
  const land = o => { onLand(o); return true; };
  // 맞닿은 곳에서 서로 비비며 구르게 한다. t는 맞닿은 면을 따라가는 쪽
  function rub() {
    const push = (o, vx, vy) => { o.px -= vx; o.py -= vy; };
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, far = a.r + b.r + .4, d2 = dx * dx + dy * dy; if (d2 >= far * far) continue; const d = Math.sqrt(d2) || 1, tx = -dy / d, ty = dx / d;
      const slip = (a.x - a.px - b.x + b.px) * tx + (a.y - a.py - b.y + b.py) * ty + a.w * a.r + b.w * b.r, p = -slip * .16 / (3 / a.m + 3 / b.m); push(a, p / a.m * tx, p / a.m * ty); push(b, -p / b.m * tx, -p / b.m * ty); a.w += 2 * p / (a.m * a.r); b.w += 2 * p / (b.m * b.r);
    }
    for (const o of list) {
      if (o.y > F - o.r - .3) { const p = (o.x - o.px - o.w * o.r) * .3 / 3; push(o, -p, 0); o.w += 2 * p / o.r; }
      if (o.x < L + o.r + .3) { const p = (o.y - o.py - o.w * o.r) * .2 / 3; push(o, 0, -p); o.w += 2 * p / o.r; } else if (o.x > R - o.r - .3) { const p = -(o.y - o.py + o.w * o.r) * .2 / 3; push(o, 0, p); o.w += 2 * p / o.r; }
    }
  }
  function merge(a, b) {
    list = list.filter(o => o !== a && o !== b); const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, k = a.k + 1; onMerge(k, x, y); if (k >= SIZE.length) return;
    const vx = (a.x - a.px + b.x - b.px) / 2, vy = (a.y - a.py + b.y - b.py) / 2; add(k, x, y, { px: x - vx, py: y - vy, r: a.r, from: a.r, full: SIZE[k], a: (a.a + b.a) / 2, w: (a.w + b.w) / 2, hold: HOLD, hit: true, age: Math.max(a.age, b.age) });
  }
  return { add, step, get list() { return list; }, get danger() { return danger; } };
}
const two = v => clamp(Math.round(v), 0, 1295).toString(36).padStart(2, '0');

function make(A) {
  const total = A.o.time * 1000, rnd = K.rng(A.seed), order = [0, 0], kind = n => { while (order.length <= n) order.push(rnd.int(5)); return order[n]; }, seen = new Map(), held = { l: false, r: false };
  let n = 0, aim = (L + R) / 2, readyAt = 0, done = false, over = false, went = 0, thudAt = 0;
  const world = box((k, x, y) => { A.spark.pop(x, y, 26 + SIZE[Math.min(k, 10)] * 1.5); A.spark.word(x, y - 6, '+' + PAY[k], C.amber, 12 + k); A.sfx(k > 6 ? 'mergebig' : 'merge', .55 + k * .04); if (!done) R1.add(PAY[k]); }, o => { if (now() - thudAt > 70) { thudAt = now(); A.sfx('thud', .25 + o.r / 110); } });
  const R1 = K.race(A, { most: 99999, unit: '점', board: () => world.list.map(o => two(o.id % 1296) + o.k.toString(36) + two(o.x * 3) + two(o.y * 3) + (((Math.round(o.a / (Math.PI * 2) * 36) % 36) + 36) % 36).toString(36)).join('') });
  const plays = () => A.play && !done, mine = () => A.play || A.host, place = x => { const r = SIZE[kind(n)]; return clamp(x, L + r + 1, R - r - 1); };
  function drop() { if (!plays() || now() < readyAt) return; world.add(kind(n), place(aim), HAND); n++; readyAt = now() + REST; A.sfx('drop', .35); }
  function finish(spilt) { if (done) return; done = true; over = !!spilt; R1.finish(); A.sfx(spilt ? 'wrong' : 'finish', .7); }
  return {
    start() { went = 0; R1.start(); },
    tick(t) {
      if (plays()) { const s = (held.r ? 1 : 0) - (held.l ? 1 : 0); if (s) aim = place(aim + s * 3.4); if (t >= total) finish(); }
      // 화면이 가려져 있던 동안은 건너뛴다. 시간이 끝나도 쌓인 과일은 마저 구른다
      if (mine() && !over) { if (t - went > 260) went = t - 20; while (went + DT <= t) { went += DT; if (went > 0) world.step(); } if (plays() && world.danger > SPILL) finish(true); }
      R1.tick();
    },
    move(x) { aim = x; }, down(x) { if (x > 442) return; aim = x; if (!A.P.touch) drop(); }, up(x) { if (A.P.touch && x < 442) { aim = x; drop(); } }, release() { held.l = held.r = false; },
    key(code, on, again) {
      if (code === 'ArrowLeft' || code === 'KeyA') { held.l = on; return true; } if (code === 'ArrowRight' || code === 'KeyD') { held.r = on; return true; }
      if (['Space', 'ArrowDown', 'KeyS'].includes(code)) { if (on && !again) drop(); return true; } return false;
    },
    draw(c, t) {
      const own = mine(), list = own ? world.list : [...seen.values()]; K.back(c, 'bg_board'); K.put(c, 'jar', 0, JX, JY, 0, 0, KJ);
      const hot = own && world.danger > 250, blink = hot && Math.floor(now() / 140) % 2; c.strokeStyle = hot ? (blink ? '#ff9a86' : '#e2603f') : 'rgba(247,240,222,.45)'; c.lineWidth = hot ? 2.4 : 1.4; c.setLineDash([7, 6]); c.beginPath(); c.moveTo(L, LINE); c.lineTo(R, LINE); c.stroke(); c.setLineDash([]);
      if (!own) for (const o of seen.values()) { o.x += (o.tx - o.x) * .14; o.y += (o.ty - o.y) * .14; }
      for (const o of list) K.put(c, 'fruit', o.k, o.x, o.y, 128, 128, (o.r || SIZE[o.k]) / 118, { rot: o.a });
      if (plays()) { const x = place(aim), k = kind(n), ready = now() >= readyAt; c.strokeStyle = 'rgba(247,240,222,.2)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, HAND + SIZE[k]); c.lineTo(x, F); c.stroke(); K.put(c, 'fruit', k, x, HAND, 128, 128, SIZE[k] / 118 * (ready ? 1 : .8), { alpha: ready ? 1 : .5 }); }
      K.panel(c, 8, 30, 134, 82); K.text(c, '다음 과일', 75, 50, 10.6, C.soft, 'center', .2); if (own) { const k = kind(n + 1); K.put(c, 'fruit', k, 75, 80, 128, 128, 22 / 118 * (.72 + k * .07)); }
      K.panel(c, 8, 118, 134, 236); K.text(c, '과일이 커지는 차례', 75, 138, 10, C.soft, 'center', .2); NAME.forEach((s, k) => { const x = 32 + k % 3 * 43, y = 164 + Math.floor(k / 3) * 51; K.put(c, 'fruit', k, x, y, 128, 128, 14.5 / 118); K.text(c, s, x, y + 26, 7.6, C.ivory, 'center', .15); });
      K.strip(c, A, own ? '수박 게임' : '수박 게임 · 라그의 상자', total - t, total); if (over && own) { K.plate(c, 206, 168, 174, 40, 'rgba(12,16,36,.92)', 14); K.text(c, '넘쳤어요', 293, 194, 18, C.red, 'center', .22); }
      K.ranks(c, A, 446, 28, 186, 326, R1.rows(), { title: '점수' });
    },
    hear: (no, a) => R1.hear(no, a), left: no => R1.drop(no), free: no => (A.host ? !!R1.all.get(no)?.done : done),
    fast(d) {
      R1.fast(d); if (typeof d.b !== 'string') return; const on = new Set();
      for (let i = 0; i + 8 <= d.b.length && i < 1600; i += 8) { const s = d.b.slice(i, i + 8), id = s.slice(0, 2), k = parseInt(s[2], 36), x = parseInt(s.slice(3, 5), 36) / 3, y = parseInt(s.slice(5, 7), 36) / 3, a = parseInt(s[7], 36) / 36 * Math.PI * 2; if (!(k < SIZE.length) || ![x, y, a].every(Number.isFinite)) continue; on.add(id); const o = seen.get(id); if (o && o.k === k) Object.assign(o, { tx: x, ty: y, a }); else seen.set(id, { k, x, y, tx: x, ty: y, a }); }
      for (const id of [...seen.keys()]) if (!on.has(id)) seen.delete(id);
    },
    get over() { return R1.over; }, result() { const rows = R1.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.melon = { art: ['fruit', 'jar'], make };
})();
