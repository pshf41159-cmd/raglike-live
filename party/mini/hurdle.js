/* 장애물 달리기. 저절로 앞으로 달리고, 허들 앞에서 뛰어넘는다. 낮은 허들은 짧게, 높은 허들은 길게 눌러서 넘는다. 모두 같은 자리에 놓인 허들을 넘고, 먼저 들어온 사람이 이긴다.
   달리고 걸리는 것은 저마다 제 화면에서 셈한다. 남의 자리는 0.2초마다 오는 소식과 빠르기로 지금쯤 있을 곳을 어림해서 보인다.
   점수 하나로 센다: 들어오기 전에는 달린 거리(m), 들어온 뒤에는 거리에 남은 시간(0.1초)을 더한 값. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, W, now, clamp } = K;
// METER 1미터의 길이, FAST 가장 빠를 때, JUMP 뛰는 힘, FALL 떨어지는 힘, SOFT 누르고 있을 때 떨어지는 힘, HK 허들 그림의 배율
const TICK = 1000 / 60, METER = 26, G = 312, LANE = 18, LANES = 5, FAST = 4.5, JUMP = 5.2, FALL = .36, SOFT = .19, HOLD = 15, STUN = 26, HK = .36, TALL = [29, 45], SIDE = 13, EYE = 176, CLEAN = 15;

function make(A) {
  const goal = A.o.far * METER, total = M.DATA.GAMES.hurdle.time(A.o), most = A.o.far + total / 100, R = K.race(A, { most, unit: '' }), text = s => (s > A.o.far ? ((total - (s - A.o.far) * 100) / 1000).toFixed(1) + '초' : s + 'm'), rnd = K.rng(A.seed), bars = [];
  for (let x = 360; x < goal - 150; x += 215 + rnd() * 125) bars.push({ x, high: bars.length > 1 && rnd() < .38 ? 1 : 0, fell: 0 });
  const q = { x: 0, y: 0, vx: 0, vy: 0, on: true, stun: 0, buffer: 0, hold: false, rise: 0, next: 0, low: 1e9, done: 0 }, runners = new Map(), seen = new Map(); let went = 0, sentAt = 0, cam = -EYE, last = now(), good = 0, stepAt = 0, out = false;       // runners {번호: {t, x, v, s 0 달림 1 걸림 2 들어옴}}
  const plays = () => A.play, state1 = () => (q.done ? 2 : q.stun ? 1 : 0);

  // ---------- 내 달리기 ----------
  function press() { q.hold = true; q.buffer = 9; } function lift() { q.hold = false; }
  function fall(h) { h.fell = now(); q.vx = .7; q.stun = STUN; good = 0; if (q.vy > 0) q.vy = 0; A.sfx('hurdle', .8); A.sfx('stumble', .5); }
  function step(T) {
    if (q.buffer > 0) q.buffer--; if (q.stun > 0) q.stun--;
    if (q.on) { const to = q.done ? (q.x > goal + 70 ? 0 : 2.4) : q.stun ? .7 : FAST; q.vx += (to - q.vx) * (q.stun || q.done ? .12 : .027); if (q.buffer && !q.stun && !q.done) { q.vy = JUMP; q.on = false; q.rise = q.buffer = 0; A.sfx('hop', .5); } else if (q.vx > 1.6 && now() - stepAt > 150) { stepAt = now(); A.sfx('step', .22); } }
    else { q.vx *= .9966; q.rise++; q.vy -= q.hold && q.vy > 0 && q.rise < HOLD ? SOFT : FALL; q.y += q.vy; if (q.y <= 0) { q.y = q.vy = 0; q.on = true; } }
    q.x += q.vx; const h = bars[q.next];
    if (h && q.x > h.x - SIDE) {
      q.low = Math.min(q.low, q.y); if (!h.fell && q.y < TALL[h.high] - 5) fall(h);
      if (q.x > h.x + SIDE) { q.next++; if (!h.fell) { const tight = q.low - TALL[h.high] < CLEAN; if (tight) { good++; q.vx = Math.min(FAST + 1.1, q.vx + .42); if (good % 3 === 0) A.spark.word(q.x + 20, G - 92, good + '번 연속으로 딱 맞게!', C.mint, 12); } else good = 0; } q.low = 1e9; }
    }
    const m = Math.min(A.o.far, Math.floor(q.x / METER)); if (!out && m > R.mine.s) R.add(m - R.mine.s);
    if (q.x >= goal && !q.done) { q.done = T; if (!out) { out = true; R.add(A.o.far - R.mine.s + Math.max(1, Math.floor((total - T) / 100))); R.finish(); } A.sfx('win', .8); A.spark.word(q.x, G - 96, (T / 1000).toFixed(1) + '초!', C.amber, 22); }
  }
  // ---------- 남의 달리기 ----------
  function see(no, a) { const [t, x, v, s] = a; if (![t, x, v, s].every(Number.isFinite)) return; const o = runners.get(no); if (o && t <= o.t) return; runners.set(no, { t, x: clamp(x, 0, goal + 120), v: clamp(v / 100, 0, 7), s, told: false }); }
  function net(T) {
    const t = now(); if (t - sentAt < Math.max(190, A.host ? A.gap() : 0)) return; const own = [Math.round(T), Math.round(q.x), Math.round(q.vx * 100), state1()];
    if (!A.host) { if (plays() && !(q.done && T > q.done + 3000)) { sentAt = t; A.send('p', ...own); } return; } see(0, own); const p = [...runners].filter(o => !o[1].told).map(([no, o]) => { o.told = true; return [no, o.t, Math.round(o.x), Math.round(o.v * 100), o.s]; }); if (p.length) { sentAt = t; A.say({ p }); }
  }
  // 허들 가까이에서 뛰는 높이
  const hop = x => { for (const h of bars) { const half = h.high ? 84 : 58, d = x - h.x; if (Math.abs(d) < half) return (h.high ? 60 : 37) * (1 - d * d / half / half); } return 0; };
  function follow(T, dt) { for (const [no, o] of runners) { if (no === A.me && plays()) continue; const to = Math.min(goal + 74, o.x + o.v / TICK * clamp(T - o.t, 0, 1000)); let v = seen.get(no); if (!v || Math.abs(to - v.x) > 400) seen.set(no, v = { x: to, v: 0 }); const was = v.x; v.x += (to - v.x) * (1 - Math.exp(-dt / 130)); v.v = (v.x - was) / Math.max(1, dt); } }

  // ---------- 그리기 ----------
  function yard(c) { const pic = K.image('bg_yard'); c.fillStyle = '#b8c96a'; c.fillRect(0, 0, W, 360); if (!K.ready(pic)) return; const from = (cam + EYE) * .22, k0 = Math.floor(from / W); for (let k = k0; k < k0 + 2; k++) { c.save(); c.translate(k * W - from, 0); if (k % 2) { c.translate(W, 0); c.scale(-1, 1); } c.drawImage(pic, 0, 0, W + .5, 360); c.restore(); } }
  function track(c, lanes) {
    const top = G - (lanes - 1) * LANE - 13, tall = (lanes - 1) * LANE + 30; c.fillStyle = '#c4704f'; c.fillRect(0, top, W, tall); K.weave(c, 'lane', 0, top, W, tall, 96, cam); c.fillStyle = 'rgba(16,22,46,.16)'; c.fillRect(0, top + tall, W, 5); c.fillStyle = '#f7f0de'; for (let k = 0; k <= lanes; k++) c.fillRect(0, G + 16 - k * LANE, W, 1.6);
    for (let m = 0; m <= A.o.far; m += 25) { const x = m * METER - cam; if (x < -60 || x > W + 60) continue; c.fillStyle = 'rgba(247,240,222,.75)'; c.fillRect(x - 1, top, 2, tall); if (m && m < A.o.far) K.text(c, m + 'm', x, top - 5, 11, C.ivory, 'center', .3); } return top;
  }
  function draw(c, T) {
    const t = now(), dt = Math.min(100, t - last); last = t; follow(T, dt); const people = [0, ...A.players()], own = plays(), rest = people.filter(no => !(own && no === A.me)), lanes = Math.min(LANES, Math.max(2, people.length));
    const front = own ? q.x : Math.max(0, ...rest.map(no => seen.get(no)?.x || 0)), to = Math.min(front - EYE, goal - W + 150); cam = own ? to : cam + (to - cam) * (1 - Math.exp(-dt / 200)); yard(c); const top = track(c, lanes);
    // 뒤쪽 줄부터 앞쪽 줄까지. 맨 앞줄이 내 줄이다
    const lane = no => (own ? (no === A.me ? 0 : 1 + rest.indexOf(no) % (lanes - 1)) : rest.indexOf(no) % lanes);
    for (let k = lanes - 1; k >= 0; k--) {
      const y = G - k * LANE; if (k === lanes - 1 && goal - cam < W + 100) { K.put(c, 'goal', 0, goal + 12 - cam, top + 8, 192, 376, .42); K.text(c, '도착', goal + 12 - cam, top - 108, 15, C.ivory, 'center', .24); }
      const behind = [], ahead = []; for (const h of bars) { const x = h.x - cam; if (x < -60 || x > W + 60) continue; const age = h.fell && own && !k ? t - h.fell : -1; (own && !k && age >= 0 ? behind : ahead).push([x, h, age]); }
      const post = ([x, h, age]) => K.put(c, 'hurdle', age < 0 ? h.high : age < 130 ? 2 : 3, x + (age < 0 ? 0 : Math.min(16, age / 9)), y + 5, 96, 180, HK * (h.high && age >= 0 ? 1.25 : 1)); behind.forEach(post); ahead.forEach(post);
      for (const no of people) {
        if (lane(no) !== k) continue; const me = own && no === A.me, v = seen.get(no), info = runners.get(no); if (!me && !v) continue; const x = (me ? q.x : v.x) - cam; if (x < -50 || x > W + 50) continue; const s = me ? state1() : info?.s || 0, high = me ? q.y : s ? 0 : hop(v.x), up = me ? !q.on : high > 3, go = me ? q.vx > .5 : v.v > .03, far = me ? q.x : v.x, end = s === 2 && !go;
        K.body(c, A, no, x, y + 6 - high, { cell: end ? 6 + Math.floor(t / 170 + no) % 2 : s === 1 ? (me && q.stun < STUN - 14 ? 31 : 29) : up ? (me && q.vy < 0 ? 19 : 17) : go ? 8 + Math.floor(far / 13) % 6 : Math.floor(t / 280 + no) % 4, rag: end ? ['rag', 8] : s === 1 ? ['rag', 9] : up ? ['rag', 7] : go ? K.stroll(1, 0, far * 6).rag : ['rag', 4], dir: 1, k: .9, alpha: me || !own ? 1 : .86 });
        K.text(c, me ? '나' : A.name(no), x, y + 6 - high - (no ? 47 : 65), me ? 10.8 : 8.2, me ? C.mint : C.ivory, 'center', .34);
      }
    }
    // 위쪽의 길: 누가 어디쯤 있는가
    K.strip(c, A, '장애물 달리기', total - T, total); K.plate(c, 40, 28, 560, 24, 'rgba(12,16,36,.84)', 12); K.plate(c, 62, 38.5, 516, 3, '#4a5a94', 1.5); K.plate(c, 576, 32, 4, 16, '#ffd08a', 2); people.map(no => [no, own && no === A.me ? q.x : seen.get(no)?.x || 0]).sort((a, b) => (a[0] === A.me) - (b[0] === A.me)).forEach(([no, x]) => { const xx = 62 + 516 * clamp(x / goal, 0, 1); if (own && no === A.me) K.plate(c, xx - 11, 29, 22, 22, C.mint, 11); K.face(c, A, no, xx, 40, 19); });
    if (own && !q.done && T < 6500) { K.plate(c, 150, 62, 340, 27, 'rgba(12,16,36,.88)', 13); K.text(c, 'Space로 뛰어넘어요. 높은 허들은 길게 누르세요', 320, 80, 12.4, C.amber, 'center', .22); }
    if (own && q.done && T > q.done + 900) K.ranks(c, A, 214, 62, 212, 150, R.rows().map(r => ({ ...r, text: text(R.all.get(r.no).s) })), { title: '들어온 차례' });
  }
  return {
    draw, camX: () => cam, toWorld: (x, y) => [x + cam, y], start() { R.start(); },
    tick(T) {
      if (plays()) { if (T - went > 1500) went = T - 200; while (went + TICK <= T) { went += TICK; if (went > 0) step(went); } if (T >= total && !out) { out = true; R.finish(); A.sfx('finish', .6); } } R.tick(); net(T);
    },
    down: press, up: lift, release: lift, key(code, on, again) { if (!['Space', 'ArrowUp', 'KeyW', 'KeyZ'].includes(code)) return false; if (on && !again) press(); else if (!on) lift(); return true; },
    hear(no, [k, ...a]) { if (k === 'p') see(no, a); else R.hear(no, [k, ...a]); }, fast(d) { for (const [no, ...a] of d.p || []) if (no !== A.me || !plays()) see(no, a); if (d.s) R.fast(d); }, left(no) { R.drop(no); runners.delete(no); seen.delete(no); },
    free: no => (A.host ? !!R.all.get(no)?.done : out && A.t() > (q.done || 0) + 4000), get over() { return R.over && A.t() > (q.done || 0) + 2600; },
    result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, text(R.all.get(r.no).s)]) }; },
  };
}
M.GAMES.hurdle = { art: ['hurdle', 'lane', 'goal', 'rag', 'rag4'], make };
})();
