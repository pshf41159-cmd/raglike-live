/* 미니 골프. 저마다 제 공을 끌었다 놓아 굴리고, 모두 한꺼번에 친다. 홀에 넣기까지 친 수를 더해 가장 적은 사람이 이긴다.
   친 자리와 빠르기, 친 때만 알리고 구르는 모습은 화면마다 똑같이 셈한다(더하기, 곱하기, 나누기, 제곱근만 쓴다). 홀을 넘기는 것은 라그 화면이 정한다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const DT = 1 / 120, X = 10, Y = 30, RB = 5.5, WALL = 4.5, CUP = 9, FAST = 470, DRAG = 110, LEAST = 8, MOST = 8, TIME = 45000, SHOW = 5200, SLOW = 135, SANDY = 620, SINK = 310, OMEGA = Math.PI / 3, r2 = v => Math.round(v * 100) / 100;
/* 홀. line 둘레의 벽, tee 치는 곳, cup 홀, bars 안쪽 벽, sand와 water [x, y, 너비, 높이], mill [x, y, 반 길이, 빠르기], pegs [x, y, 반지름]. 자리는 480x320 안에서 잰다. 쉬운 차례로 여섯씩 적었고, 한 판에 세 묶음에서 고루 뽑는다 */
const HOLES = [
  { tee: [75, 160], cup: [402, 160], line: [[40, 100], [440, 100], [440, 220], [40, 220]], bars: [[240, 134, 240, 186]] },
  { tee: [110, 78], cup: [402, 240], line: [[40, 40], [180, 40], [180, 190], [440, 190], [440, 290], [40, 290]] },
  { tee: [78, 218], cup: [402, 102], line: [[40, 66], [440, 66], [440, 254], [40, 254]], sand: [[196, 122, 92, 132]] },
  { tee: [78, 95], cup: [385, 250], line: [[40, 40], [440, 40], [440, 290], [330, 290], [330, 150], [40, 150]] },
  { tee: [76, 100], cup: [404, 220], line: [[40, 60], [440, 60], [440, 260], [40, 260]], bars: [[240, 60, 240, 150]] },
  { tee: [78, 160], cup: [402, 160], line: [[40, 70], [440, 70], [440, 250], [40, 250]], sand: [[336, 100, 40, 120]] },
  { tee: [80, 160], cup: [402, 160], line: [[40, 50], [440, 50], [440, 270], [40, 270]], water: [[186, 108, 108, 104]] },
  { tee: [76, 90], cup: [402, 240], line: [[40, 40], [260, 40], [260, 190], [440, 190], [440, 290], [180, 290], [180, 140], [40, 140]] },
  { tee: [76, 160], cup: [404, 160], line: [[40, 90], [440, 90], [440, 230], [40, 230]], mill: [240, 160, 50, 2] },
  { tee: [78, 90], cup: [84, 240], line: [[40, 40], [440, 40], [440, 290], [40, 290], [40, 190], [330, 190], [330, 140], [40, 140]] },
  { tee: [78, 90], cup: [402, 230], line: [[40, 50], [440, 50], [440, 270], [40, 270]], water: [[150, 56, 60, 118], [270, 146, 60, 118]] },
  { tee: [78, 160], cup: [402, 160], line: [[40, 60], [440, 60], [440, 260], [40, 260]], pegs: [[330, 160, 14], [368, 124, 10], [368, 196, 10]] },
  { tee: [95, 78], cup: [385, 78], line: [[40, 40], [150, 40], [150, 190], [330, 190], [330, 40], [440, 40], [440, 290], [40, 290]], sand: [[196, 194, 88, 40]] },
  { tee: [80, 160], cup: [402, 160], line: [[40, 60], [440, 60], [440, 260], [40, 260]], pegs: [[170, 112, 12], [170, 208, 12], [240, 160, 14], [310, 112, 12], [310, 208, 12]] },
  { tee: [96, 80], cup: [384, 252], line: [[40, 40], [440, 40], [440, 290], [40, 290]], bars: [[170, 40, 170, 204], [310, 290, 310, 126]], water: [[196, 40, 88, 60]] },
  { tee: [76, 160], cup: [404, 160], line: [[40, 60], [440, 60], [440, 260], [40, 260]], mill: [210, 160, 60, 2], water: [[296, 66, 52, 66], [296, 188, 52, 66]] },
  { tee: [75, 80], cup: [170, 100], line: [[40, 40], [440, 40], [440, 290], [40, 290]], bars: [[112, 40, 112, 218], [112, 218, 366, 218]] },
  { tee: [78, 90], cup: [402, 230], line: [[40, 60], [440, 60], [440, 260], [40, 260]], water: [[190, 66, 100, 70], [190, 166, 100, 88]] },
];
for (const h of HOLES) { const bar = ([x0, y0, x1, y1]) => { const dx = x1 - x0, dy = y1 - y0, d = Math.sqrt(dx * dx + dy * dy); return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, h: d / 2, r: WALL, c: dx / d, s: dy / d }; }; h.hard = [...h.line.map((p, i) => bar([...p, ...h.line[(i + 1) % h.line.length]])), ...(h.bars || []).map(bar), ...(h.pegs || []).map(([x, y, r]) => ({ x, y, h: 0, r, c: 1, s: 0, peg: 1 }))]; if (h.mill) h.hard.push({ x: h.mill[0], y: h.mill[1], h: h.mill[2], r: WALL + .5, c: 1, s: 0, spin: h.mill[3] }); }
const within = (list, x, y) => (list || []).some(o => x > o[0] && x < o[0] + o[2] && y > o[1] && y < o[1] + o[3]), turn = (o, t) => (o.spin ? K.TURN[(Math.floor(t * .12) * o.spin % 720 + 720) % 720] : [o.c, o.s]);

/* 한 번 친 공을 끝까지 굴린다. t0 친 때. 돌려주는 것 {frames 1/60초마다의 자리, hits [몇째 장, 세기], x, y 멈춘 자리, hole 들어갔는가, wet 물에 빠졌는가} */
function roll(h, x, y, vx, vy, t0) {
  const frames = [[x, y]], hits = [], from = Math.floor(t0 * .12); let hole = false, wet = false;
  for (let n = 1; n < 1700; n++) {
    const v = Math.sqrt(vx * vx + vy * vy), w = v - (within(h.sand, x, y) ? SANDY : SLOW) * DT; if (w <= 0) break; vx = vx * w / v; vy = vy * w / v; x += vx * DT; y += vy * DT;
    for (const o of h.hard) {
      const [c, s] = o.spin ? K.TURN[((from + n) * o.spin % 720 + 720) % 720] : [o.c, o.s], dx = x - o.x, dy = y - o.y, u = Math.max(-o.h, Math.min(o.h, dx * c + dy * s)), px = dx - c * u, py = dy - s * u, d2 = px * px + py * py, far = RB + o.r; if (d2 >= far * far) continue;
      const d = Math.sqrt(d2), nx = d > 0 ? px / d : 1, ny = d > 0 ? py / d : 0; x += nx * (far - d); y += ny * (far - d); let sx = 0, sy = 0; if (o.spin) { const q = o.spin * OMEGA; sx = -q * (s * u + ny * o.r); sy = q * (c * u + nx * o.r); }
      const into = (vx - sx) * nx + (vy - sy) * ny; if (into < 0) { const j = -into * (o.peg ? 1.92 : 1.76); vx += j * nx; vy += j * ny; if (into < -25) hits.push([n >> 1, -into]); }
    }
    const a = h.cup[0] - x, b = h.cup[1] - y; if (a * a + b * b < CUP * CUP && w < SINK) { hole = true; [x, y] = h.cup; frames.push([x, y]); break; } if (within(h.water, x, y)) { wet = true; frames.push([x, y]); break; } if (n % 2 === 0) frames.push([x, y]);
  }
  return { frames, hits, x: r2(x), y: r2(y), hole, wet };
}

function make(A) {
  // balls {번호: {x, y, n 이 홀에서 친 수, done 1 넣음 2 다 씀, film 구르는 중, t 친 때}}, sums {번호: 앞 홀까지의 합}
  const R = K.rng(A.seed ^ 0x60f), balls = new Map(), sums = new Map(); let i = -1, ph = '', until = 0, over = false, pull = null, wetAt = [], sent = 0;
  const picks = (() => { const n = Math.min(A.o.n, HOLES.length), out = []; for (let k = 0; k < 3; k++) { const many = Math.floor(n / 3) + (n % 3 > k ? 1 : 0); out.push(...R.mix([0, 1, 2, 3, 4, 5]).slice(0, many).sort().map(q => k * 6 + q)); } return out; })();
  const h = () => HOLES[picks[clamp(i, 0, picks.length - 1)]], everyone = () => [0, ...A.players()], ball = no => { let b = balls.get(no); if (!b) balls.set(no, b = { x: h().tee[0], y: h().tee[1], n: 0, done: 0, film: null, t: 0, heard: 0 }); return b; }, plays = () => A.play && ph === 'play', can = () => { const b = balls.get(A.me); return plays() && b && !b.done && !b.film && A.t() < until; }, part = no => (balls.get(no)?.n || 0), all = no => (sums.get(no) || 0) + part(no);

  function next(T) { for (const [no, b] of balls) if (i >= 0) sums.set(no, (sums.get(no) || 0) + b.n); i++; if (i >= picks.length || !A.players().length) { i = Math.min(i, picks.length - 1); balls.clear(); over = true; return; } balls.clear(); for (const no of everyone()) ball(no); ph = 'play'; until = T + TIME; A.loud('ready', .7); A.dirty(); }
  function close(T) { for (const [no, b] of balls) { if (!everyone().includes(no)) { balls.delete(no); continue; } b.film = null; if (b.done !== 1) { b.n = MOST; b.done = 2; } } ph = 'show'; until = T + SHOW; A.loud('reveal', .8); A.dirty(); }
  // 어느 화면에서나 친 공을 굴린다
  function hit(no, x, y, vx, vy, t) { const b = ball(no); b.x = x; b.y = y; b.film = roll(h(), x, y, vx, vy, t); b.t = t; b.n++; b.heard = 0; A.sfx('putt', no === A.me ? 1 : .22); }
  function rest(no, b, T) { const f = b.film; if (!f || T < b.t + f.frames.length * 1000 / 60) return; b.film = null; const mine = no === A.me && A.play; if (f.wet) { b.n++; wetAt.push([f.x, f.y, now()]); A.sfx('plop', mine ? 1 : .3); if (mine) A.spark.word(X + f.x, Y + f.y - 16, '물에 빠져서 한 타가 더해져요', C.red, 11); } else { b.x = f.x; b.y = f.y; } if (f.hole) { b.done = 1; A.sfx('holein', mine ? 1 : .35); A.spark.word(X + h().cup[0], Y + h().cup[1] - 44, (mine && no ? '나 ' : A.name(no) + ' ') + (b.n === 1 ? '홀인원!' : b.n + '타'), mine ? C.mint : C.amber, mine ? 15 : 11); } else if (b.n >= MOST) { b.n = MOST; b.done = 2; if (mine) A.spark.word(X + b.x, Y + b.y - 18, '여덟 번을 다 쳤어요', C.red, 13); } }
  function shoot(no, hole, vx, vy, t) { const T = A.t(), b = balls.get(no); if (ph !== 'play' || hole !== i || !b || ![vx, vy, t].every(Number.isFinite)) return; if (b.film && T + 900 > b.t + b.film.frames.length * 1000 / 60) rest(no, b, 1e12); if (b.done || b.film || T > until + 900) return; const v = Math.sqrt(vx * vx + vy * vy); if (v < 12) return; if (v > FAST + 1) { vx = vx * FAST / v; vy = vy * FAST / v; } t = Math.round(clamp(t, T - 1500, T + 100)); const q = [no, b.x, b.y, r2(vx), r2(vy), t]; hit(...q); A.say({ s: q }); }
  const force = () => { const dx = pull.x0 - pull.x, dy = pull.y0 - pull.y, d = Math.hypot(dx, dy), p = clamp((d - LEAST) / (DRAG - LEAST), 0, 1); return p < .03 ? null : { x: dx / d * p * FAST, y: dy / d * p * FAST, p }; };

  return {
    free: () => false, get over() { return over; }, start() { if (A.host) next(A.t()); },
    tick(T) {
      for (const [no, b] of balls) { const f = b.film; if (!f) continue; const k = Math.floor((T - b.t) / 1000 * 60); while (b.heard < f.hits.length && f.hits[b.heard][0] <= k) { const v = f.hits[b.heard++][1]; if (no === A.me) A.sfx('rung', clamp(v / 300, .12, .9)); } rest(no, b, T); }
      if (!A.host || over || !ph) return; if (!A.players().length) { over = true; return; } if (ph === 'play') { const going = [...balls].filter(([no]) => everyone().includes(no)); if (going.every(([, b]) => b.done) && until > T + 900) until = T + 900; if (T > until && (going.every(([, b]) => !b.film) || T > until + 7000)) close(T); } else if (T > until) next(T);
    },
    down(x, y) { if (can() && y > 26) { pull = { x0: x, y0: y, x, y }; } }, move(x, y) { if (pull) { pull.x = x; pull.y = y; } }, release() { pull = null; },
    up() { if (!pull) return; const f = can() && force(), T = Math.round(A.t()); pull = null; if (!f) return; const b = balls.get(A.me); if (A.host) shoot(0, i, f.x, f.y, T); else { hit(A.me, b.x, b.y, r2(f.x), r2(f.y), T); sent = T; A.send('s', i, r2(f.x), r2(f.y), T); } },
    hear(no, [k, ...a]) { if (k === 's') shoot(no, ...a); }, left(no) { balls.delete(no); sums.delete(no); },
    state: () => ({ i, p: ph, u: Math.round(until), b: [...balls].map(([no, b]) => [no, b.x, b.y, b.n, b.done]), s: [...sums] }),
    ...(A.host ? {} : { state(d) {
      const news = d.i !== i || d.p !== ph; i = d.i; ph = d.p; until = d.u; sums.clear(); for (const [no, n] of d.s || []) sums.set(no, n); if (news) { balls.clear(); pull = null; if (ph === 'play') A.sfx('ready', .7); } for (const [no, x, y, n, done] of d.b || []) { const b = ball(no); if (b.film) continue; Object.assign(b, { x, y, n, done }); } for (const no of [...balls.keys()]) if (!(d.b || []).some(o => o[0] === no)) balls.delete(no);
    } }),
    fast(d) { if (!d.s) return; const [no, x, y, vx, vy, t] = d.s; if (no === A.me && A.play && Math.abs(t - sent) < 1) return; const b = balls.get(no); if (b?.film) rest(no, b, 1e12); if (no === A.me && b && Math.abs(t - sent) < 1600) b.n = Math.max(0, b.n - 1); hit(no, x, y, vx, vy, t); },
    draw(c, T) {
      const t = now(), g = h(), path = () => { c.beginPath(); g.line.forEach(([x, y], k) => (k ? c.lineTo(X + x, Y + y) : c.moveTo(X + x, Y + y))); c.closePath(); }, tile = (name, x, y, w, q, s) => { const pic = K.image(name); if (!K.ready(pic)) return; for (let b = y; b < y + q; b += s) for (let a = x; a < x + w; a += s) c.drawImage(pic, a, b, s + .4, s + .4); };
      K.back(c, 'bg_board'); K.strip(c, A, '미니 골프', ph === 'play' ? until - T : undefined, TIME, { mid: ph === 'show' ? '홀 끝' : '' }); K.text(c, clamp(i + 1, 1, picks.length) + '번째 홀 · 모두 ' + picks.length + '홀', 630, 16, 11, C.amber, 'right', .2); if (i < 0) return;
      c.save(); path(); c.fillStyle = '#7cb96c'; c.fill(); c.clip(); tile('grass', X, Y, 480, 320, 160); for (const [k, list] of [['sand', g.sand], ['pond', g.water]]) for (const [x, y, w, q] of list || []) { c.save(); c.beginPath(); c.roundRect(X + x, Y + y, w, q, 9); c.fillStyle = k === 'sand' ? '#e9d3a0' : '#7cc7e8'; c.fill(); c.clip(); tile(k, X + x, Y + y, w, q, 96); c.restore(); c.strokeStyle = k === 'sand' ? 'rgba(120,88,52,.55)' : 'rgba(38,84,130,.6)'; c.lineWidth = 1.6; c.beginPath(); c.roundRect(X + x, Y + y, w, q, 9); c.stroke(); } c.restore();
      K.put(c, 'golf', 1, X + g.cup[0], Y + g.cup[1], 64, 160, .36); for (const o of g.hard) { if (o.peg) { K.put(c, 'pegs', 1, X + o.x, Y + o.y, 64, 64, o.r / 54); continue; } const [p, q] = turn(o, T); K.stick(c, o.spin ? 1 : 0, X + o.x - p * o.h, Y + o.y - q * o.h, X + o.x + p * o.h, Y + o.y + q * o.h, o.r); } if (g.mill) K.put(c, 'pegs', 3, X + g.mill[0], Y + g.mill[1], 64, 64, .17);
      wetAt = wetAt.filter(o => t - o[2] < 480); for (const [x, y, at] of wetAt) K.put(c, 'golf', 3, X + x, Y + y + 4, 64, 160, .4 * (.7 + Math.min(1, (t - at) / 150) * .3), { alpha: 1 - Math.max(0, t - at - 260) / 220 });
      const spot = b => { if (!b.film) return [b.x, b.y]; const f = b.film.frames, u = clamp((T - b.t) / 1000 * 60, 0, f.length - 1), a = Math.floor(u), p = f[a], q = f[a + 1] || p; return [p[0] + (q[0] - p[0]) * (u - a), p[1] + (q[1] - p[1]) * (u - a)]; }, many = balls.size > 12;
      for (const [no, b] of [...balls].sort((a, b) => (a[0] === A.me ? 1 : 0) - (b[0] === A.me ? 1 : 0))) {
        if (b.done === 1 || b.done && ph === 'show') continue; const [x, y] = spot(b), mine = no === A.me && A.play; if (mine && can()) { c.strokeStyle = C.mint; c.lineWidth = 2; c.beginPath(); c.arc(X + x, Y + y, RB + 4 + Math.sin(t / 240), 0, 7); c.stroke(); }
        K.put(c, 'golf', 2, X + x, Y + y, 64, 96, RB * 2 / 72, { alpha: mine || !A.play ? 1 : .7 }); if (mine || !many || !no || b.film) { K.face(c, A, no, X + x, Y + y - 15, mine ? 15 : 12); K.text(c, mine && no ? '나' : A.name(no), X + x, Y + y - 24, mine ? 9.6 : 7.4, mine ? C.mint : C.ivory, 'center', .34); }
      }
      K.put(c, 'golf', 0, X + g.cup[0], Y + g.cup[1], 64, 160, .36, { alpha: 1 });
      const own = balls.get(A.me), f = pull && can() ? force() : null; if (f && own) { const v = Math.hypot(f.x, f.y), ux = f.x / v, uy = f.y / v, far = 16 + f.p * 96; for (let q = 14; q < far; q += 9) K.plate(c, X + own.x + ux * q - 2.1, Y + own.y + uy * q - 2.1, 4.2, 4.2, f.p > .8 ? '#ff8d78' : '#fffdf6', 2.1); }
      if (can()) A.ui.cursor = 'pointer';
      const order = everyone().sort((a, b) => all(a) - all(b)), left = balls.size ? [...balls.values()].filter(b => !b.done).length : 0; K.ranks(c, A, 500, 30, 132, 280, order.map(no => ({ no, text: all(no) + '타', dim: ph === 'play' && !!balls.get(no)?.done })), { title: '친 수', step: 19 });
      K.plate(c, 500, 314, 132, 40, 'rgba(12,16,36,.78)', 7); K.text(c, ph === 'play' ? (own && A.play ? (own.done === 1 ? own.n + '타에 넣었어요' : own.done ? '이 홀은 8타' : '이 홀에서 ' + own.n + '타') : '치는 중 ' + left + '명') : '다음 홀로 가요', 566, 331, 11, own?.done === 1 ? C.mint : C.ivory, 'center', .2); if (ph === 'play') K.text(c, '아직 치는 사람 ' + left + '명', 566, 346, 9, C.dim, 'center', .2);
      if (can()) K.text(c, pull ? '놓으면 굴러가요. 멀리 끌수록 세요' : '아무 데나 누르고 뒤로 끌었다가 놓으세요', 250, 353, 11.4, C.mint, 'center', .3); else if (A.play && own?.done && ph === 'play') K.text(c, '다른 사람을 기다리고 있어요', 250, 353, 11.4, C.soft, 'center', .3);
    },
    result() { const rows = everyone().sort((a, b) => all(a) - all(b)); return { title: M.first(A, rows[0]), list: rows.map(no => [no, all(no) + '타']) }; },
  };
}
M.GAMES.golf = { art: ['grass', 'sand', 'pond', 'golf', 'bar', 'pegs', 'rag'], make };
})();
