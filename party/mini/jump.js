/* 점프맵. 추랑이들은 발판을 뛰어넘어 도착 문까지 가고, 라그는 방해물을 놓는다. 방해물이 어떻게 움직이는지는 라그 화면에만 미리 비친다.
   길은 씨앗으로 만들어서 모두 같다. 뛰는 것과 맞는 것은 저마다 제 화면에서 정하고, 방해물과 순위는 라그 화면이 정한다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, W, H, now, clamp } = K;
const G = 300, RUN = 2.6, JUMP = 7.2, FALL = .38, STEP = 1000 / 60, CUE = 750, SIDE = 45, R = 19, FLOAT = 5000, FUSE = 1300, BLAST = 78, FW = 62, SNAP = 220, FIRE = [60, 170, 330, 460, 560, 660, 790, 940];      // 폭탄이 터질 때까지, 닿는 거리, 가짜 발판의 너비, 밟고 나서 부서질 때까지, 불길 그림이 넘어가는 때
/* name 이름, rest 다시 놓을 때까지, stay 놓인 뒤 사라질 때까지, loop 미리 보기가 한 바퀴 도는 시간. 앞의 다섯은 icons 그림의 차례다. BAR 라그의 단추에 놓이는 차례 */
const KINDS = ['crumble', 'spike', 'log', 'glove', 'crate', 'cloud', 'bomb', 'fake'], BAR = [0, 1, 2, 3, 4, 6, 7], TOOL = {
  crumble: { name: '부수기', rest: 4000, stay: 3900, loop: 1700 }, spike: { name: '가시', rest: 3000, stay: 2300, loop: 2500 }, log: { name: '통나무', rest: 5500, stay: 5200, loop: 3600 },
  glove: { name: '장갑', rest: 4500, stay: 2400, loop: 2300 }, crate: { name: '상자', rest: 4000, stay: 4300, loop: 2300 }, cloud: { stay: FLOAT + 300 },
  bomb: { name: '폭탄', rest: 6000, stay: FUSE + 1000, loop: 3300 }, fake: { name: '가짜 발판', rest: 3500, stay: 16000, loop: 2400 } };
/* 길 조각: [너비, 땅 [[x, 너비]...], 떠 있는 발판 [[x, y, 너비, 옆으로 움직이는 거리, 위아래로 움직이는 거리, 움직이기 시작하는 자리]...]]. 제자리 뛰기의 높이는 68, 달리며 뛰는 거리는 98이다 */
const PARTS = [
  [540, [[0, 90], [480, 60]], [[140, 262, 72], [250, 226, 72], [362, 262, 72]]],
  [600, [[0, 80], [540, 60]], [[135, 288, 50], [237, 288, 50], [339, 288, 50], [441, 288, 50]]],
  [600, [[0, 120], [530, 70]], [[170, 252, 140], [360, 210, 110], [360, 292, 110]]],
  [760, [[0, 90], [700, 60]], [[140, 258, 62], [250, 214, 62], [362, 172, 100], [512, 216, 72], [618, 260, 50]]],
  [340, [[0, 340]], []],
  [520, [[0, 130], [360, 160]], [[202, 296, 86]]],
  [660, [[0, 70], [600, 60]], [[118, 266, 56], [214, 230, 56], [310, 266, 56], [406, 230, 56], [502, 266, 56]]],
  [620, [[0, 100], [240, 200], [560, 60]], [[146, 250, 60], [252, 204, 186], [478, 262, 52]]],
  [560, [[0, 80], [500, 60]], [[130, 276, 40], [214, 250, 40], [298, 276, 40], [382, 250, 40]]],
  [600, [[0, 80], [530, 70]], [[130, 250, 54], [220, 196, 54], [310, 142, 54], [400, 196, 54]]],
  [600, [[0, 80], [540, 60]], [[120, 280, 34], [200, 262, 34], [280, 244, 34], [360, 262, 34], [440, 280, 34]]],
  [560, [[0, 90], [490, 70]], [[150, 270, 84, 40], [330, 262, 84, 40, 0, Math.PI]]],
  [520, [[0, 110], [440, 80]], [[150, 236, 70, 0, 52], [270, 176, 90]]],
  [560, [[0, 90], [480, 80]], [[130, 240, 64, 0, 44], [240, 240, 64, 0, 44, Math.PI], [350, 240, 64, 0, 44]]],
  [620, [[0, 110], [520, 100]], [[250, 284, 96, 110]]],
];
// 움직이는 발판이 지금 어디에 있는가. 어느 화면에서나 같다
const spot = (p, T) => { if (!p.ms) return [p.x, p.y]; const a = Math.sin(T / p.ms * Math.PI * 2 + p.mp); return [p.x + p.mx * a, p.y + p.my * a]; };
function course(seed, long) {
  const rnd = K.rng(seed), far = long ? 6600 : 4200, pieces = [{ g: 1, x: -300, y: G, w: 620 }], flags = []; let x = 320, bag = [], last = 0;
  const ground = (a, w) => { const p = pieces.filter(q => q.g).pop(); if (Math.abs(p.x + p.w - a) < 2) p.w += w; else pieces.push({ g: 1, x: a, y: G, w }); };
  while (x < far) {
    if (!bag.length) bag = rnd.mix(PARTS.map((_, i) => i));
    const [w, lands, plats] = PARTS[bag.pop()];
    for (const [a, b] of lands) ground(x + a, b);
    for (const [a, y, b, mx = 0, my = 0, mp = 0] of plats) pieces.push({ g: 0, x: x + a, y, w: b, mx, my, mp, ms: mx > 80 ? 5200 : mx || my ? 3600 : 0 });
    if (x - last > 640) { flags.push(x + 26); last = x; } x += w;
  }
  ground(x, 760); return { pieces, flags, goal: x + 200, len: x + 430 };
}

function make(A) {
  const { pieces, flags, goal, len } = course(A.seed, A.o.long), runners = new Map(), done = new Map(), paths = new Map(), rests = {}; let events = [], serial = 0, tool = 0, anyAt = -1e9, sentAt = 0, sent = '', askAt = 0, shareAt = 0, note = '', noteAt = -1e9;
  let cam = 0, view = 0, follow = true, drag = false, pan = 0, went = 0, acc = 0, seen = now();
  const held = { left: false, right: false, jump: false }, q = { x: 90, y: G, vx: 0, vy: 0, on: true, late: 6, buffer: 0, stun: 0, safe: 0, flat: 0, dir: 1, flag: -1, done: 0 };
  const runs = () => A.play && !A.host && !q.done, track = no => { let o = runners.get(no); if (!o) runners.set(no, o = { way: K.trail(), told: 0 }); return o; };

  // ---------- 방해물 ----------
  const small = e => [e.id, KINDS.indexOf(e.k), Math.round(e.x), Math.round(e.y), e.i, Math.round(e.at)];
  function take(list) { for (const [id, k, x, y, i, at] of list || []) if (KINDS[k] && !events.some(e => e.id === id)) { events.push({ id, k: KINDS[k], x, y, i, at }); paths.clear(); } }
  const fallen = (i, T, more) => events.some(e => e.k === 'crumble' && e.i === i && T >= e.at && T < e.at + 3600) || !!more && more.i === i && T >= more.at;
  // 통나무가 지나갈 자리(바닥에 닿는 점). 한 틱에 하나
  function path(e) {
    if (e.id >= 0 && paths.has(e.id)) return paths.get(e.id);
    const out = []; let x = e.x, y = e.y, vy = 0;
    for (let n = 0; n < 312 && y < 440; n++) {
      const T = e.at + n * STEP; vy = Math.min(vy + .42, 9); let floor = null;
      pieces.forEach((p, i) => { let px = p.x, py = p.y; if (p.ms) [px, py] = spot(p, T); if (x > px - 5 && x < px + p.w + 5 && y <= py + 3 && y + vy >= py && (floor === null || py < floor) && !(p.g ? 0 : fallen(i, T))) floor = py; });
      if (floor === null) { y += vy; x -= 1.5; } else { y = floor; vy = 0; x -= 2.5; }
      out.push([x, y]);
    }
    if (e.id >= 0) paths.set(e.id, out); return out;
  }
  const reach = u => (u < 0 ? 0 : u < 60 ? .55 : u < 380 ? 1 : u < 500 ? .5 : 0), punch = u => Math.max(reach(u), reach(u - 1400));
  // (x, y)에 k를 놓으면 어디에 놓이는가. 놓을 수 없으면 why에 까닭을 적는다
  function aim(k, x, y, T) {
    const no = why => ({ k, x, y, i: -1, why });
    if (x < 260 || x > goal - 90) return no('출발점과 도착 문 앞에는 놓을 수 없어요');
    if (k === 'log') return { k, x, y: clamp(y, 60, 250), i: -1 };
    if (k === 'crumble') {
      let best = -1, near = 54; pieces.forEach((p, i) => { if (p.g) return; const [px, py] = spot(p, T), d = Math.hypot(Math.max(px - x, x - px - p.w, 0), py + 10 - y); if (d < near) { near = d; best = i; } });
      if (best < 0) return no('떠 있는 발판을 눌러 주세요');
      if (events.some(e => e.k === k && e.i === best && T < e.at + 3900)) return no('이미 무너지고 있어요');
      const [px, py] = spot(pieces[best], T); return { k, x: px + pieces[best].w / 2, y: py, i: best };
    }
    if (k === 'fake') {
      y = clamp(y, 150, 284); const lap = (a, b, w, h) => Math.abs(a - x) < w && Math.abs(b - y) < h;
      if (pieces.some(p => !p.g && lap(p.x + p.w / 2, p.y, p.w / 2 + FW / 2 + 8 + p.mx, 30 + p.my))) return no('진짜 발판과 겹쳐요');
      if (events.some(e => e.k === k && T < e.at + TOOL.fake.stay && lap(e.x, e.y, FW + 8, 30))) return no('이미 가짜 발판이 있어요');
      return { k, x, y, i: -1 };
    }
    let on = null; for (const p of pieces) if (!p.ms && x >= p.x && x <= p.x + p.w && p.y >= y - 18 && (!on || p.y < on.y)) on = p;
    if (!on) return no('땅이나 발판 위에 놓아 주세요');
    if (on.w < 70) return no('발판이 너무 좁아요');
    x = clamp(x, on.x + 25, on.x + on.w - 25);
    if (on.g && flags.some(f => Math.abs(f - x) < 58)) return no('깃발 앞에는 놓을 수 없어요');
    if (events.some(e => ['spike', 'glove', 'crate', 'bomb'].includes(e.k) && T < e.at + TOOL[e.k].stay && Math.abs(e.x - x) < 46 && Math.abs(e.y - on.y) < 12)) return no('이미 방해물이 있어요');
    return { k, x, y: on.y, i: -1 };
  }
  function add(o, wait) { const e = { id: ++serial, k: o.k, x: o.x, y: o.y, i: o.i, at: A.t() + wait }; events.push(e); paths.clear(); A.say({ e: [small(e)] }); A.dirty(); }
  const cold = k => Math.max(0, (rests[k] || 0) - now(), anyAt + 800 - now());
  function lay(x, y) {
    const k = KINDS[tool], o = aim(k, cam + x, y, A.t());
    if (cold(k)) { A.sfx('wrong', .4); return; }
    if (o.why) { note = o.why; noteAt = now(); A.sfx('wrong', .6); return; }
    rests[k] = now() + TOOL[k].rest; anyAt = now(); A.sfx('move'); add(o, CUE);
  }

  // ---------- 뛰는 추랑이(제 화면에서만) ----------
  function hurt(vx, vy, stun, flat) { q.vx = vx; q.vy = vy; q.on = false; q.stun = stun; q.flat = flat ? stun : 0; q.safe = stun + 60; A.spark.pop(q.x, q.y - 18, 48); A.sfx('caught', .8); }
  function step(T) {
    const want = q.stun ? 0 : (held.right ? 1 : 0) - (held.left ? 1 : 0), near = p => p.x < q.x + 60 + (p.mx || 0) && p.x + p.w > q.x - 60 - (p.mx || 0), boxes = events.filter(e => e.k === 'crate' && T >= e.at && T < e.at + 4000);
    if (want) q.dir = want; const ride = q.on ? pieces[q.ride] : null; if (ride?.ms) { const [a, b] = spot(ride, T), [a0, b0] = spot(ride, T - STEP); q.x += a - a0; q.y += b - b0; }          // 움직이는 발판을 타고 간다
    q.vx += (want * RUN - q.vx) * (q.stun ? .05 : q.on ? .32 : .17);
    for (const n of ['buffer', 'late', 'stun', 'safe', 'flat']) if (q[n]) q[n]--;
    if (q.buffer && q.late && !q.stun) { q.vy = -JUMP; q.buffer = q.late = 0; q.on = false; A.sfx('pop_up', .45); }
    if (!held.jump && !q.stun && q.vy < -3.2) q.vy = -3.2;                             // 짧게 누르면 낮게 뛴다
    q.vy = Math.min(q.vy + FALL, 9);
    let x = clamp(q.x + q.vx, 12, len - 12);
    for (const e of boxes) if (q.y > e.y - SIDE + 6 && q.y - 26 < e.y && Math.abs(x - e.x) < SIDE / 2 + 7) x = e.x + (q.x < e.x ? -1 : 1) * (SIDE / 2 + 7);
    for (const p of pieces) if (p.g && q.y > p.y + 5 && x > p.x - 7 && x < p.x + p.w + 7) x = q.x < p.x + p.w / 2 ? p.x - 7 : p.x + p.w + 7;
    q.x = x;
    const y = q.y + q.vy; let floor = null, got = -1; const land = (a, w, top, tag = -1) => { if (q.vy >= 0 && x > a - 6 && x < a + w + 6 && q.y <= top + 2 && y >= top && (floor === null || top < floor)) { floor = top; got = tag; } };
    pieces.forEach((p, i) => { if (near(p) && (p.g || !fallen(i, T))) { const [a, b] = spot(p, T); land(a, p.w, b, i); } });
    for (const e of boxes) land(e.x - SIDE / 2, SIDE, e.y - SIDE);
    for (const e of events) if (e.k === 'cloud' && T >= e.at && T < e.at + FLOAT) land(e.x - 38, 76, e.y); else if (e.k === 'fake' && T >= e.at && T < e.at + TOOL.fake.stay - 300 && !(e.hit && T > e.hit + SNAP)) land(e.x - FW / 2, FW, e.y, e);
    if (got.k) got.hit ||= T; q.ride = got.k ? -1 : got;
    if (floor === null) { q.y = y; q.on = false; } else { q.y = floor; q.vy = 0; q.on = true; q.late = 6; }
    if (!q.safe) for (const e of events) {
      const u = T - e.at; if (u < 0) continue;
      if (e.k === 'spike' && u < 2100 && Math.abs(q.x - e.x) < 25 && q.y > e.y - 20 && q.y - 28 < e.y) { hurt(q.x < e.x ? -3.6 : 3.6, -4.2, 26); break; }
      if (e.k === 'log') { const p = path(e)[Math.floor(u / STEP)]; if (p && Math.abs(q.x - p[0]) < R + 5 && Math.abs(q.y - 14 - p[1] + R) < R + 11) { hurt(-5.4, -4.6, 32); break; } }
      if (e.k === 'glove') { const far = punch(u) * 130; if (far && q.x < e.x - 8 && q.x > e.x - 18 - far && q.y > e.y - 32 && q.y - 28 < e.y - 4) { hurt(-8.4, -4.2, 34); break; } }
      if (e.k === 'bomb' && u >= FUSE && u < FUSE + 130 && Math.hypot(q.x - e.x, q.y - 15 - e.y + 22) < BLAST) { hurt(q.x < e.x ? -7 : 7, -7.4, 34); break; }
      if (e.k === 'crate' && u < 120 && Math.abs(q.x - e.x) < 27 && q.y > e.y - SIDE && q.y < e.y + 6) { hurt(q.x < e.x ? -2.6 : 2.6, 0, 40, true); break; }
    }
    flags.forEach((f, i) => { if (i > q.flag && q.on && q.x > f - 6) { q.flag = i; A.sfx('flag'); A.spark.word(f, G - 74, '여기서 다시 시작해요', C.mint, 11); } });
    if (q.y > 440) { Object.assign(q, { x: q.flag < 0 ? 90 : flags[q.flag], y: G, vx: 0, vy: 0, on: true, stun: 16, flat: 0, safe: 90 }); A.sfx('caught'); A.spark.pop(q.x, G - 18, 50); }
    if (q.on && q.x > goal) { q.done = Math.round(T); q.vx = 0; A.sfx('win', .8); A.spark.word(q.x, G - 70, '도착!', C.amber, 20); }
  }
  // 자세 번호: 0 서기 1 달리기 2 오르기 3 내려오기 4 날아가기 5 납작 6 만세. 두 배에 바라보는 쪽을 더해 보낸다
  const pose = () => (q.done ? 6 : q.flat ? 5 : q.stun && !q.on ? 4 : !q.on ? q.vy < 0 ? 2 : 3 : Math.abs(q.vx) > .5 ? 1 : 0) * 2 + (q.dir > 0 ? 1 : 0);
  const cellOf = (s, T, no) => { const n = s >> 1; return n === 1 ? 8 + Math.floor(T / 72 + no) % 6 : n === 2 ? 17 : n === 3 ? 19 : n === 4 ? 30 : n === 5 ? 31 : n === 6 ? 6 + Math.floor(T / 170 + no) % 2 : Math.floor(T / 260 + no) % 4; };

  // ---------- 그리기 ----------
  const chime = { crumble: 'crumble', spike: 'spike', log: 'roll', glove: 'glove', crate: 'crate', cloud: 'cloud', bomb: 'crate' };
  function sounds(T) {
    for (const e of events) {
      const more = { glove: 1400, bomb: FUSE }[e.k], want = T < e.at ? 0 : more && T >= e.at + more ? 2 : 1, near = Math.abs(e.x - cam - 320) < 400; if ((e.rang || 0) < want) { e.rang = want; const s = e.k === 'bomb' && want === 2 ? 'boom' : chime[e.k]; if (s && T < e.at + 1900 && near) A.sfx(s, .85); }
      if (e.k === 'fake' && e.hit && !e.broke && T > e.hit + SNAP) { e.broke = 1; if (near) A.sfx('crumble', .8); }
    }
  }
  // 발판 하나. u 무너지는 때부터의 시간
  function plank(c, p, u, alpha = 1) {
    const x = p.x - cam;
    if (u === null || u >= 3600) { K.slab(c, 'plat', 0, x, p.y, p.w, .3, 0, { alpha: u === null ? alpha : alpha * clamp((u - 3600) / 300, 0, 1) }); return; }
    if (u < 0) K.slab(c, 'plat', 1, x + (Math.floor(u / 45) % 2 ? 1 : -1), p.y, p.w, .3, 0, { alpha }); else if (u < 420) K.slab(c, 'plat', 2, x, p.y + u * u / 3600, p.w, .3, 0, { alpha: alpha * (1 - u / 420) });
  }
  // 방해물의 작은 그림
  function icon(c, n, x, y, s, alpha) { if (n < 5) K.cell(c, 'icons', n, x, y, s, s, { alpha }); else if (n === 6) K.cell(c, 'bomb', 0, x - 1, y - 2, s + 3, s + 3, { alpha }); else K.slab(c, 'plat', 0, x + 1, y + s * .34, s - 3, s * .0063, 0, { alpha }); }
  function thing(c, e, T, alpha = 1) {
    const u = T - e.at, x = e.x - cam, stay = TOOL[e.k].stay;
    if (u < -CUE || u > stay || e.k !== 'log' && (x < -180 || x > W + 180)) return;
    if (e.k === 'spike') K.put(c, 'spike', u < 0 ? 0 : u < 70 ? 1 : u < 140 ? 2 : u < 2100 ? 3 : 4, x, e.y, 96, 112, .3, { alpha });
    if (e.k === 'log') { const p = u < 0 ? [e.x, e.y] : path(e)[Math.floor(u / STEP)]; if (p) K.put(c, 'log', Math.floor(Math.max(0, u) / 62) % 8, p[0] - cam, p[1] - R, 72, 72, R * 2 / 132, { alpha: u < 0 ? alpha * clamp((u + CUE) / 260, 0, 1) : alpha, flip: true }); }
    if (e.k === 'glove') { const v = u < 1200 ? u : u - 1400, i = u < 0 ? u < -300 ? 0 : 1 : v < 0 ? 1 : v < 60 ? 2 : v < 380 ? 3 : v < 500 ? 4 : v < 640 ? 5 : 0; K.put(c, 'glove', i, x, e.y, 46, 152, .4, { alpha: alpha * clamp((u + CUE) / 200, 0, 1) * clamp((stay - u) / 250, 0, 1), flip: true }); }
    if (e.k === 'crate') { const p = clamp(1 + u / CUE, 0, 1); K.put(c, 'crate', u < 0 ? 0 : u < 120 ? 1 : u < 4000 ? 2 : 3, x, u < 0 ? -30 + (e.y + 30) * p * p : e.y, 96, 180, SIDE / 132, { alpha }); }
    if (e.k === 'bomb') {
      const p = clamp(1 + u / CUE, 0, 1), i = FIRE.findIndex(n => u - FUSE < n); if (u < FUSE) K.put(c, 'bomb', (u < 450 ? 0 : u < 900 ? 2 : 4) + Math.floor(Math.max(0, u) / 90) % 2, x, u < 0 ? -30 + (e.y + 30) * p * p : e.y, 80, 148, .34 * (u > 900 ? 1 + Math.sin(u / 40) * .07 : 1), { alpha });
      else if (i >= 0) K.put(c, 'boom', i, x, e.y - 22, 160, 180, BLAST / 141, { alpha });
    }
    if (e.k === 'fake') plank(c, { x: e.x - FW / 2, y: e.y, w: FW }, e.hit ? Math.min(T - e.hit - SNAP, 3599) : null, alpha * clamp((u + CUE) / CUE, 0, 1) * clamp((stay - u) / 300, 0, 1) * (A.host && e.id >= 0 ? .62 : 1));
    if (e.k === 'cloud') K.put(c, 'cloud', u < 0 ? 0 : u < FLOAT ? runs() && q.on && Math.abs(q.y - e.y) < 1 && Math.abs(q.x - e.x) < 44 ? 2 : 1 : 3, x, e.y, 120, 30, .34, { alpha: u < -350 ? 0 : alpha });
  }
  const moved = (p, T) => { if (!p.ms) return p; const [x, y] = spot(p, T); return { ...p, x, y }; };
  // 움직이는 발판 위에 있는 사람은 늦게 온 만큼 발판과 함께 옮겨 그린다
  function carried(p, T) { const n = p.s >> 1; if (p.t && (n < 2 || n > 4)) for (const o of pieces) if (o.ms) { const [a, b] = spot(o, p.t); if (p.x > a - 10 && p.x < a + o.w + 10 && Math.abs(p.y - b) < 8) { const [a1, b1] = spot(o, T); return [p.x + a1 - a, p.y + b1 - b]; } } return [p.x, p.y]; }
  // 라그에게만 보이는 미리 보기. 놓으면 벌어질 일을 되풀이해서 비춘다
  function preview(c, T) {
    const { x, y, over } = A.P, k = KINDS[tool];
    if (!over || y < 44 || y > 318 || drag) return;
    const o = aim(k, cam + x, y, T), ms = now() % TOOL[k].loop - CUE;
    if (o.why) { icon(c, tool, x - 15, y - 15, 30, .45); if (now() - noteAt < 1500) K.text(c, note, clamp(x, 120, W - 120), y - 22, 10, C.red, 'center'); return; }
    const alpha = cold(k) ? .24 : .55, e = { id: -1, k, x: o.x, y: o.y, i: o.i, at: T - ms, hit: k === 'fake' && ms > 500 ? T - ms + 500 : 0 };
    if (k === 'crumble') { const p = moved(pieces[o.i], T); plank(c, p, Math.min(ms, 3599), alpha); c.strokeStyle = C.mint; c.lineWidth = 1.5; c.beginPath(); c.roundRect(p.x - cam - 3, p.y - 5, p.w + 6, 34, 6); c.stroke(); }
    else { thing(c, e, T, alpha); if (k === 'bomb') { c.save(); c.globalAlpha *= .8; c.strokeStyle = C.mint; c.lineWidth = 1.5; c.setLineDash([5, 5]); c.beginPath(); c.arc(o.x - cam, o.y - 22, BLAST, 0, Math.PI * 2); c.stroke(); c.restore(); } }
  }
  function map(c, T, list) {
    const x = 14, w = 612, at = v => x + clamp(v / len, 0, 1) * w; K.plate(c, x - 4, 27, w + 8, 10, 'rgba(12,16,36,.8)', 5);
    for (const f of flags) K.plate(c, at(f) - 1, 29, 2, 6, '#7f8bb5', 1); K.plate(c, at(goal) - 2, 28, 4, 8, '#ffd08a', 2);
    if (!runs()) { c.strokeStyle = C.mint; c.lineWidth = 1.5; c.beginPath(); c.roundRect(at(cam), 26, W / len * w, 12, 4); c.stroke(); }
    for (const [no, p] of list) K.person(c, A.look(no), at(p.x), 40, 0, no === A.me && A.me ? .5 : .36);
  }
  function draw(c, T) {
    const t = now(), dt = Math.min(60, t - seen); seen = t;
    // 놀이하는 사람은 제 추랑이를, 라그와 구경하는 사람은 맨 앞사람을 따라간다
    const on = A.players(), list = [...runners].filter(([no]) => on.includes(no) && (no !== A.me || !A.play || A.host)).map(([no, o]) => [no, o.way.at(T)]).filter(o => o[1]); if (A.play && !A.host) list.push([A.me, { x: q.x, y: q.y, s: pose() }]);
    const front = Math.max(90, ...list.filter(([no]) => !done.has(no)).map(o => o[1].x));
    if (pan) { follow = false; view += pan * dt * .62; } if (runs()) view = q.x - 250; else if (follow) view = front - 330;
    view = clamp(view, 0, len - W); cam += (view - cam) * (1 - Math.exp(-dt / (pan ? 40 : 110))); if (Math.abs(view - cam) > 900) cam = view;
    const sky = K.image('bg_sky'), off = -(cam * .22 % W); K.back(c, 'bg_sky'); if (K.ready(sky)) { c.drawImage(sky, off, 0, W, H); c.drawImage(sky, off + W - .5, 0, W, H); }
    K.put(c, 'goal', 0, goal + 36 - cam, G + 2, 192, 376, .42); K.text(c, '도착', goal + 36 - cam, G - 116, 15, C.ivory, 'center', .24);
    for (const [i, f] of flags.entries()) K.put(c, 'flag', (runs() ? q.flag >= i : front > f) ? 3 + Math.floor(t / 170) % 3 : Math.floor(t / 170) % 3, f - cam, G + 1, 40, 188, .31);
    pieces.forEach((o, i) => {
      const p = moved(o, T); if (p.x - cam > W + 20 || p.x + p.w - cam < -20) return;
      if (p.g) { K.slab(c, 'ground', 0, p.x - cam, p.y, p.w, .34); return; }
      const e = events.find(v => v.k === 'crumble' && v.i === i && T >= v.at - CUE && T < v.at + 3900); plank(c, p, e ? T - e.at : null);
    });
    // 뛰지 않는 화면에서는 누가 가짜 발판을 밟은 것이 보이면 잠깐 부서졌다가 돌아온다
    if (!runs()) for (const e of events) if (e.k === 'fake') { if (e.hit && T > e.hit + 1800) e.hit = e.broke = 0; if (!e.hit && T > e.at && list.some(([, p]) => p.s >> 1 < 2 && Math.abs(p.x - e.x) < FW / 2 + 6 && Math.abs(p.y - e.y) < 3)) e.hit = T; }
    for (const e of events) if (e.k !== 'crumble') thing(c, e, T);
    if (A.host) preview(c, T);
    list.sort((a, b) => (a[0] === A.me) - (b[0] === A.me));
    for (const [no, p] of list) {
      const [px, y] = carried(p, T), x = px - cam, mine = no === A.me && !A.host; if (x < -30 || x > W + 30) continue;
      K.person(c, A.look(no), x, y, cellOf(p.s, t, no), .8, { dir: p.s % 2 ? 1 : -1, alpha: mine ? q.safe && !q.stun && Math.floor(t / 70) % 2 ? .45 : 1 : runs() ? .7 : 1 });
      K.text(c, mine ? '나' : A.name(no), x, y - 42, mine ? 10 : 8.4, mine ? C.mint : C.ivory, 'center'); K.says(c, A, no, x, y - 52);
    }
    sounds(T); K.strip(c, A, '점프맵', M.DATA.GAMES.jump.time(A.o) - T, M.DATA.GAMES.jump.time(A.o)); K.text(c, '도착 ' + done.size + ' / ' + A.players().length + '명', 62, 16, 10.4, C.amber, 'left', .2); map(c, T, list);
    if (A.host) tools(c); else if (!runs()) { const go = d => () => { follow = false; view = clamp(view + d * 300, 0, len - W); }; A.ui.button('camL', '◀', 12, 332, 30, 22, go(-1)); A.ui.button('camF', '맨 앞', 45, 332, 48, 22, () => { follow = true; }, { on: follow, size: 9.4 }); A.ui.button('camR', '▶', 96, 332, 30, 22, go(1)); }
  }
  function tools(c) {
    const w = 68;
    BAR.forEach((n, i) => {
      const k = KINDS[n], x = 72 + i * (w + 4), y = 321, on = tool === n, left = cold(k), over = A.ui.spot('tool' + i, x, y, w, 35, () => { tool = n; A.sfx('move', .7); });
      K.plate(c, x, y, w, 35, on ? '#2f3f73' : over ? '#26325f' : 'rgba(16,22,46,.9)', 7); if (on) { c.strokeStyle = C.mint; c.lineWidth = 2; c.beginPath(); c.roundRect(x + 1, y + 1, w - 2, 33, 6); c.stroke(); }
      icon(c, n, x + 3, y + 4, 27, left ? .4 : 1); K.text(c, TOOL[k].name, x + 32, y + 16, TOOL[k].name.length > 3 ? 7.8 : 10, on ? C.mint : C.ivory, 'left', .2); K.text(c, String(i + 1), x + 32, y + 29, 9, C.dim, 'left', .2);
      if (left) { const k1 = clamp(left / Math.max(800, TOOL[k].rest), 0, 1); K.plate(c, x + 41, y + 23, 23, 5, '#33406b', 2.5); K.plate(c, x + 41, y + 23, Math.max(5, 23 * (1 - k1)), 5, '#8fe3c4', 2.5); }
    });
    A.ui.button('camF', '맨 앞', 8, 327, 58, 26, () => { follow = true; A.sfx('move', .6); }, { on: follow, size: 10 }); K.text(c, '← →', 632, 336, 9, C.soft, 'right', .24); K.text(c, '둘러보기', 632, 349, 9, C.soft, 'right', .24);
  }

  // ---------- 소식 ----------
  function net(T) {
    const t = now();
    if (A.host) {
      if (t - shareAt < Math.max(150, A.gap())) return;
      const p = [...runners].filter(([, o]) => o.way.last && o.told !== o.way.last.t).map(([no, o]) => { const v = o.way.last; o.told = v.t; return [no, v.t, v.x, v.y, v.s]; }); if (p.length) { shareAt = t; A.say({ p }); }
      return;
    }
    if (!A.play) return;
    if (q.done && !done.has(A.me)) { if (t - askAt > 900) { askAt = t; A.send('f', q.done); } }
    const s = [Math.round(q.x), Math.round(q.y), pose()].join();
    if (t - sentAt > (s === sent ? 1200 : 145)) { sentAt = t; sent = s; A.send('p', Math.round(T), Math.round(q.x), Math.round(q.y), pose()); }
  }
  return {
    get acts() { return ['cloud', 'point', 'sit']; }, camX: () => cam, toWorld: (x, y) => [x + cam, y], free: no => (A.host ? done.has(no) : !!q.done && no === A.me),
    start() { went = 0; seen = now(); },
    tick(T) {
      if (A.play && !A.host) { if (T - went > 1500) went = T - 200; while (went + STEP <= T) { went += STEP; if (!q.done && went > 0) step(went); } }
      const n = events.length; events = events.filter(e => T < e.at + TOOL[e.k].stay + 400); if (A.host && events.length !== n) A.dirty(); net(T);
    },
    draw,
    down(x, y) { if (!A.host) return; if (y > 22 && y < 42) { drag = true; follow = false; view = (x - 14) / 612 * len - W / 2; } else if (y < 318) lay(x, y); },
    move(x) { if (drag) view = (x - 14) / 612 * len - W / 2; }, up() { drag = false; }, release() { held.left = held.right = held.jump = false; pan = 0; },
    key(code, on, again) {
      if (A.host) {
        const n = /^(?:Digit|Numpad)([1-7])$/.exec(code);
        if (n) { if (on && !again) { tool = BAR[n[1] - 1]; A.sfx('move', .7); } return true; }
        if (code === 'ArrowLeft' || code === 'KeyA') { pan = on ? -1 : pan < 0 ? 0 : pan; return true; } if (code === 'ArrowRight' || code === 'KeyD') { pan = on ? 1 : pan > 0 ? 0 : pan; return true; }
        return false;
      }
      if (code === 'ArrowLeft' || code === 'KeyA') { held.left = on; return true; } if (code === 'ArrowRight' || code === 'KeyD') { held.right = on; return true; }
      if (['Space', 'ArrowUp', 'KeyW', 'KeyZ'].includes(code)) { if (on && !again) q.buffer = 9; held.jump = on; return true; }
      return code === 'ArrowDown';
    },
    hear(no, [k, t, x, y, s]) {
      if (k === 'p' && [t, x, y, s].every(Number.isInteger) && x > -50 && x < len + 50 && y > -400 && y < 500 && s >= 0 && s < 14) track(no).way.push(t, x, y, s, A.t());
      if (k === 'f' && Number.isInteger(t) && !done.has(no)) { done.set(no, clamp(t, 3000, A.t() + 500)); A.loud('flag', .8); A.dirty(); }
    },
    act(no, id, x, y) {
      if (id !== 'cloud') return 'busy';
      if (events.filter(e => e.k === 'cloud').length >= 5 || x < 60 || x > goal) return 'busy';
      add({ k: 'cloud', x: Math.round(x), y: Math.round(clamp(y, 70, 296)), i: -1 }, 350); return '';
    },
    left(no) { runners.delete(no); done.delete(no); }, state: () => ({ e: events.map(small), f: [...done] }),
    ...(A.host ? {} : { state(d) { take(d.e); done.clear(); for (const [no, t] of d.f || []) done.set(no, t); } }),
    fast(d) { take(d.e); for (const [no, t, x, y, s] of d.p || []) if (no !== A.me || !A.play) track(no).way.push(t, x, y, s, A.t()); },
    get over() { return A.host && A.t() > 1500 && A.players().every(no => done.has(no)); },
    result() {
      const all = A.players(), ok = all.filter(no => done.has(no)).sort((a, b) => done.get(a) - done.get(b)), far = no => clamp((runners.get(no)?.way.last?.x || 0) / goal, 0, .99), rest = all.filter(no => !done.has(no)).sort((a, b) => far(b) - far(a));
      const them = [...ok.map(no => [no, K.time(done.get(no))]), ...rest.map(no => [no, Math.round(far(no) * 100) + '%'])], win = all.length > 0 && ok.length * 2 >= all.length, rag = [0, ok.length + '명 도착'];
      return { title: win ? '추랑이들이 이겼어요' : '라그가 막아 냈어요', list: win ? [...them, rag] : [rag, ...them] };
    },
  };
}
M.GAMES.jump = { art: ['plat', 'ground', 'flag', 'goal', 'spike', 'log', 'glove', 'crate', 'cloud', 'icons', 'bomb', 'boom'], make };
})();
