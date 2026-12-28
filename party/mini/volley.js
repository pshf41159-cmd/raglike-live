/* 공 띄우기. 공이 바닥에 떨어지지 않게 다 같이 눌러서 띄운다. 한 번 띄운 사람은 잠깐 쉬어야 해서 번갈아 띄워야 한다. 많이 띄울수록 공이 빨라지고 늘어난다. 다섯 번 떨어뜨리면 끝난다.
   공이 어디로 가는지는 띄운 순간의 자리와 빠르기로 저마다 셈한다. 누가 먼저 띄웠는지는 라그 화면이 정하고, 소식이 오는 동안 떨어진 것은 봐준다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const L = 22, R = 484, FLOOR = 334, BALL = 21, REST = 1500, SAME = 300, LIVES = 5, LATE = 420, MOST = 6;      // 벽과 바닥, 공의 반지름, 띄운 뒤 쉬는 시간, 같은 공을 다시 띄울 수 있을 때까지, 기회, 소식이 늦는 것을 봐주는 시간, 공의 최대 수

function make(A) {
  // balls {번호: {x, y, vx, vy, t 그때, n 몇 번째 띄움, g 떨어지는 힘, no 마지막에 띄운 사람}}
  const balls = new Map(), score = new Map(), rest = new Map(), leaps = new Map(), people = () => [0, ...A.players()]; let hits = 0, lives = LIVES, made = 0, nextAt = 900, doneAt = 0, falls = []; const plays = () => A.play && !doneAt, r1 = v => Math.round(v * 10) / 10;
  const where = (b, T) => { const s = Math.max(0, T - b.t) / 1000, a = L + BALL, w = R - BALL - a; let x = ((b.x - a + b.vx * s) % (w * 2) + w * 2) % (w * 2); if (x > w) x = w * 2 - x; return [a + x, b.y + b.vy * s + b.g * s * s / 2]; };
  // 띄운 뒤의 공. 누른 자리의 반대쪽으로 날아간다. 어느 화면에서나 같은 값이 나온다
  function launch(b, no, T, px) { const [x, y] = where(b, T), g = Math.min(1500, 235 + hits * 2.2), apex = 62 + b.n * 37 % 44; return { x: r1(x), y: r1(y), vx: r1(clamp((x - px) / BALL, -1.3, 1.3) * 105), vy: r1(-Math.sqrt(2 * g * Math.max(26, y - apex))), t: Math.round(T), n: b.n + 1, g: r1(g), no }; }
  const pack = (id, b) => [id, b.x, b.y, b.vx, b.vy, b.t, b.n, b.g, b.no];
  function leap(no, b) { leaps.set(no, { at: now(), x: b.x, y: b.y }); A.sfx('bounce', no === A.me && A.play ? .8 : .45); A.spark.pop(b.x, b.y, 50); }
  function add(T) { const id = made++, b = { x: L + 60 + K.rng(A.seed + id * 91).int(R - L - 120), y: 40, vx: K.rng(A.seed + id * 57 + 5).int(121) - 60, vy: 0, t: Math.round(T), n: 0, g: Math.min(900, 235 + hits * 2.2) * .7, no: -1 }; balls.set(id, b); A.say({ b: pack(id, b) }); A.loud('toss', .6); }
  function hit(no, id, n, T, px) {
    const b = balls.get(id), t = A.t(), ok = b && !doneAt && b.n === n && Number.isFinite(T) && Number.isFinite(px) && T <= t + 250 && T >= t - 1400 && T >= b.t + (b.n ? SAME : 0) && (rest.get(no) || -1e9) <= T + 120 && where(b, T)[1] < FLOOR - BALL + 16; if (!ok) { if (no && b) A.tell(no, { b: pack(id, b) }); return; }
    const o = launch(b, no, T, px); balls.set(id, o); hits++; rest.set(no, T + REST); score.set(no, (score.get(no) || 0) + 1); A.say({ b: pack(id, o), h: hits, s: [no, score.get(no)] }); if (no) leap(no, o); if (hits % 25 === 0) A.loud('cheer', .5);
  }
  function press(x, y) {
    if (!plays()) return; const T = Math.round(A.t()); if ((rest.get(A.me) || -1e9) > T) { A.sfx('wrong', .3); return; } let best = -1, near = BALL + (A.P.touch ? 26 : 15); for (const [id, b] of balls) { const [a, d] = where(b, T), n = Math.hypot(a - x, d - y); if (n < near && d < FLOOR - BALL + 8 && T > b.t + (b.n ? SAME : 0)) { near = n; best = id; } } if (best < 0) return;
    const b = balls.get(best), px = Math.round(x), o = launch(b, A.me, T, px); leap(A.me, o); if (A.host) hit(0, best, b.n, T, px); else { A.send('h', best, b.n, T, px); balls.set(best, o); rest.set(A.me, T + REST); }
  }
  const home = (no, all) => { const i = all.indexOf(no), n = all.length; return 253 + (i - (n - 1) / 2) * Math.min(52, 440 / Math.max(1, n)); };
  return {
    free: () => false, start() {},
    tick(T) {
      if (!A.host || doneAt || T < 0) return; const want = Math.min(MOST, 1 + Math.floor(hits / 18) + Math.floor((people().length - 1) / 5)); if (balls.size < want && T > nextAt) { add(T); nextAt = T + 2600; }
      for (const [id, b] of balls) if (where(b, T - LATE)[1] > FLOOR - BALL) { const [x] = where(b, T); balls.delete(id); lives--; nextAt = Math.max(nextAt, T + 900); A.say({ f: [id, Math.round(x)], l: lives }); falls.push({ x, at: now() }); A.loud('dropoff', .7); if (lives <= 0) { doneAt = Math.round(T); A.loud('finish', .7); A.dirty(); return; } }
    },
    down: press, hear(no, [k, id, n, T, px]) { if (k === 'h') hit(no, id, n, T, px); }, left(no) { leaps.delete(no); },
    fast(d) { if (d.b) { const [id, x, y, vx, vy, t, n, g, no] = d.b; balls.set(id, { x, y, vx, vy, t, n, g, no }); if (d.h && (no !== A.me || !A.play)) leap(no, { x, y }); } if (d.h) hits = d.h; if (d.s) score.set(...d.s); if (d.f) { balls.delete(d.f[0]); falls.push({ x: d.f[1], at: now() }); lives = d.l; } },
    told(d) { if (d.b) { const [id, x, y, vx, vy, t, n, g, no] = d.b; balls.set(id, { x, y, vx, vy, t, n, g, no }); } },
    state: () => ({ b: [...balls].map(([id, b]) => pack(id, b)), h: hits, l: lives, s: [...score], e: doneAt }),
    ...(A.host ? {} : { state(d) { balls.clear(); for (const [id, x, y, vx, vy, t, n, g, no] of d.b || []) balls.set(id, { x, y, vx, vy, t, n, g, no }); hits = d.h; lives = d.l; doneAt = d.e; score.clear(); for (const [no, n] of d.s || []) score.set(no, n); } }),
    draw(c, T) {
      const t = now(), all = people(), cool = A.play ? clamp(((rest.get(A.me) || -1e9) - T) / REST, 0, 1) : 0; K.back(c, 'bg_yard'); K.slab(c, 'ground', 0, -30, FLOOR + 6, 700, .34);
      falls = falls.filter(o => t - o.at < 700); for (const o of falls) { const u = (t - o.at) / 700; K.cell(c, 'ball', Math.floor(u * 6) % 4, o.x - BALL + u * 30, FLOOR - BALL * 2 + 6 - Math.sin(u * Math.PI) * 26, BALL * 2, BALL * 2, { alpha: 1 - u * u }); }
      const list = all.map(no => { const o = leaps.get(no), u = o ? (t - o.at) / 520 : 1, h = home(no, all); if (u >= 1) return { no, x: h, y: FLOOR + 8, u: 1 }; const k = Math.sin(Math.PI * Math.min(1, u * .82 + .18)); return { no, x: h + (o.x - h) * k, y: FLOOR + 8 + (o.y + 44 - FLOOR - 8) * k, u }; }).sort((a, b) => b.u - a.u);
      for (const o of list) { const up = o.u < 1; K.body(c, A, o.no, o.x, o.y, { cell: up ? (o.u < .42 ? 17 : 19) : doneAt ? 38 : (o.no === A.me && cool > 0 ? 14 : 24) + Math.floor(t / 420 + o.no) % 2, rag: up ? ['rag', o.u < .42 ? 8 : 7] : ['rag', doneAt ? 9 : 10], dir: 1, k: .95 }); if (!up) K.text(c, o.no === A.me && A.play ? '나' : K.short(A.name(o.no), 6), o.x, FLOOR + 21, 8.4, o.no === A.me && A.play ? C.mint : C.ivory, 'center', .3); }
      let over = false; for (const [id, b] of balls) { const [x, y] = where(b, T); if (A.P.over && Math.hypot(x - A.P.x, y - A.P.y) < BALL + 15) over = true; K.cell(c, 'ball', ((Math.floor((x * Math.sign(b.vx || 1) + id * 13) / 17) % 4) + 4) % 4, x - BALL, Math.min(FLOOR + 6 - BALL * 2, y - BALL), BALL * 2, BALL * 2); }
      if (over && plays()) A.ui.cursor = cool ? 'not-allowed' : 'pointer';
      K.strip(c, A, '공 띄우기', undefined, 0, { mid: '띄운 횟수 ' + hits + '번' }); for (let i = 0; i < LIVES; i++) K.cell(c, 'ball', 0, 400 + i * 18, 4, 15, 15, { alpha: i < lives ? 1 : .22 }); if (cool) { K.plate(c, 193, 30, 120, 22, 'rgba(12,16,36,.88)', 11); K.text(c, '잠깐 쉬는 중', 253, 42, 10, C.soft, 'center', .2); K.plate(c, 205, 45.5, Math.max(4, 96 * (1 - cool)), 3.6, C.mint, 1.8); }
      if (T < 6000 && A.play && !cool) { K.plate(c, 113, 30, 280, 26, 'rgba(12,16,36,.88)', 13); K.text(c, '공을 눌러서 띄우세요. 번갈아 띄워야 해요', 253, 47.6, 12, C.amber, 'center', .2); } if (doneAt) { K.plate(c, 123, 150, 260, 50, 'rgba(12,16,36,.94)', 15); K.text(c, '모두 ' + hits + '번 띄웠어요!', 253, 182, 21, C.amber, 'center', .2); }
      K.ranks(c, A, 500, 28, 134, 328, all.map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '번' })), { title: '띄운 횟수' });
    },
    get over() { return A.host && !!doneAt && A.t() > doneAt + 3600; },
    result() { const list = people().map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]).map(([no, n]) => [no, n + '번']); return { title: '공을 모두 ' + hits + '번 띄웠어요', best: [0, hits + '번'], list }; },
  };
}
M.GAMES.volley = { art: ['ball', 'ground', 'rag'], make };
})();
