/* 상자 피하기. 위에서 떨어지는 상자와 옆에서 굴러오는 통나무를 피해 끝까지 버틴다. 라그와 먼저 탈락한 추랑이가 상자를 떨어뜨린다.
   무엇이 언제 어디에 떨어지는지는 라그 화면이 앞서 알린다. 뛰는 것과 맞는 것은 저마다 제 화면에서 정하고, 남은 목숨은 라그 화면이 센다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, W, now, clamp } = K;
const G = 300, RUN = 3, JUMP = 7.2, FALL = .38, TICK = 1000 / 60, LIVES = 3, SAFE = 1700, ROLL = .2, LOG = 19;
/* name 이름, rest 라그가 다시 쓸 때까지, cue 놓은 뒤 땅에 닿을 때까지, size 한 변, stay 땅에 남아 있는 시간 */
const KIND = [{ name: '상자', rest: 700, cue: 1000, size: 44, stay: 900 }, { name: '큰 상자', rest: 3200, cue: 1500, size: 92, stay: 1100 }, { name: '통나무', rest: 4600, cue: 900, size: 38, stay: 3700 }], KEYS = ['상자를 떨어뜨려요', '넓게 떨어지지만 느려요', '누른 쪽에서 굴러와요'];

function make(A) {
  const total = M.DATA.GAMES.dodge.time(A.o), runners = new Map(), lives = new Map(), out = new Map(), rests = [0, 0, 0];
  // drops: 떨어지거나 구르는 것 {id, k 종류, x, d 구르는 쪽, at 땅에 닿는 때}
  let drops = [], serial = 0, tool = 0, anyAt = -1e9, autoAt = 2600, sentAt = 0, sent = '', shareAt = 0, went = 0, askAt = 0; const lost = [];
  const held = { l: false, r: false }, q = { x: 320, y: G, vx: 0, vy: 0, on: true, late: 6, buffer: 0, stun: 0, safe: 0, dir: 1, life: LIVES, dead: 0 };
  const plays = () => A.play && !A.host, runs = () => plays() && !q.dead, track = no => { let o = runners.get(no); if (!o) runners.set(no, o = { way: K.trail(), told: 0 }); return o; };
  const small = o => [o.id, o.k, Math.round(o.x), o.d, Math.round(o.at)], logX = (o, T) => (o.d > 0 ? -30 : W + 30) + o.d * (T - o.at) * ROLL;

  // ---------- 떨어뜨리기(라그 화면) ----------
  function add(k, x) { const s = KIND[k], half = s.size / 2, o = { id: ++serial, k, x: clamp(x, half + 4, W - half - 4), d: x < W / 2 ? 1 : -1, at: Math.round(A.t() + s.cue + 250) }; drops.push(o); A.say({ e: [small(o)] }); }
  const cold = k => Math.max(0, rests[k] - now(), anyAt + 260 - now());
  function lay(x) { if (cold(tool)) return; rests[tool] = now() + KIND[tool].rest; anyAt = now(); add(tool, x); A.sfx('move'); }
  // 저절로 떨어지는 상자. 갈수록 잦아진다
  function rain(T) { if (T < autoAt || T > total - 1200) return; const p = clamp(T / total, 0, 1); autoAt = T + 1350 - 850 * p + Math.random() * 350; const all = [...runners.entries()].filter(([no, o]) => !out.has(no) && o.way.last), aim = all.length && Math.random() < .55 ? all[Math.floor(Math.random() * all.length)][1].way.last.x + (Math.random() - .5) * 70 : 20 + Math.random() * (W - 40); add(Math.random() < .1 + p * .12 ? 1 : 0, aim); }

  // ---------- 뛰는 추랑이(제 화면에서만) ----------
  function hurt(T, vx) { q.life--; q.vx = vx; q.vy = -4; q.on = false; q.stun = 26; q.safe = SAFE / TICK; A.spark.pop(q.x, q.y - 18, 48); A.sfx('caught', .8); A.spark.word(q.x, q.y - 58, q.life > 0 ? '남은 목숨 ' + q.life : '탈락', C.red, 14); lost.push([Math.round(T), q.life]); if (q.life < 1) { q.dead = T; held.l = held.r = false; } }
  function step(T) {
    const want = q.stun || q.dead ? 0 : (held.r ? 1 : 0) - (held.l ? 1 : 0), boxes = drops.filter(o => o.k < 2 && T >= o.at && T < o.at + KIND[o.k].stay); if (want) q.dir = want;
    q.vx += (want * RUN - q.vx) * (q.stun ? .06 : q.on ? .34 : .18); for (const n of ['buffer', 'late', 'stun', 'safe']) if (q[n] > 0) q[n]--;
    if (q.buffer && q.late && !q.stun && !q.dead) { q.vy = -JUMP; q.buffer = q.late = 0; q.on = false; A.sfx('pop_up', .45); }
    q.vy = Math.min(q.vy + FALL, 9); let x = clamp(q.x + q.vx, 14, W - 14);
    for (const o of boxes) { const s = KIND[o.k].size, half = s / 2 + 8; if (q.y > G - s + 6 && Math.abs(x - o.x) < half && Math.abs(q.x - o.x) >= half - 4) x = o.x + (q.x < o.x ? -half : half); }
    q.x = x; const y = q.y + q.vy; let floor = G; for (const o of boxes) { const s = KIND[o.k].size; if (q.vy >= 0 && Math.abs(x - o.x) < s / 2 + 5 && q.y <= G - s + 2) floor = Math.min(floor, G - s); }
    if (y >= floor) { q.y = floor; q.vy = 0; q.on = true; q.late = 6; } else { q.y = y; q.on = false; }
    if (q.safe > 0 || q.dead) return;
    for (const o of drops) {
      const s = KIND[o.k], u = T - o.at;
      if (o.k < 2) { if (u >= 0 && u < 90 && Math.abs(q.x - o.x) < s.size / 2 + 7 && q.y > G - s.size) { hurt(T, q.x < o.x ? -3 : 3); break; } }
      else if (u > 0 && u < s.stay && Math.abs(q.x - logX(o, T)) < LOG + 7 && q.y - 14 > G - LOG * 2 - 12) { hurt(T, o.d * 4.4); break; }
    }
  }
  // 자세 번호: 0 서기 1 달리기 2 오르기 3 내려오기 4 날아가기 5 탈락. 두 배에 바라보는 쪽을 더하고, 맞은 뒤에 깜박이는 동안은 16을 더해 보낸다
  const pose = () => (q.dead && q.on ? 5 : q.stun && !q.on ? 4 : !q.on ? (q.vy < 0 ? 2 : 3) : Math.abs(q.vx) > .5 ? 1 : 0) * 2 + (q.dir > 0 ? 1 : 0) + (q.safe > 0 && !q.dead ? 16 : 0);
  const cellOf = (s, t, no) => { const n = (s & 15) >> 1; return n === 1 ? 8 + Math.floor(t / 70 + no) % 6 : n === 2 ? 17 : n === 3 ? 19 : n === 4 ? 30 : n === 5 ? 31 : Math.floor(t / 260 + no) % 4; };

  // ---------- 그리기 ----------
  function sounds(T) { for (const o of drops) if (!o.rang && T >= o.at - (o.k === 2 ? 200 : 0)) { o.rang = 1; if (T < o.at + 600) A.sfx(o.k === 2 ? 'roll' : 'crate', o.k ? .9 : .6); } }
  function thing(c, o, T) {
    const s = KIND[o.k], u = T - o.at;
    if (o.k === 2) { if (u > -500 && u < s.stay) K.put(c, 'log', (o.d > 0 ? 7 - Math.floor(Math.max(0, u) / 58) % 8 : Math.floor(Math.max(0, u) / 58) % 8), logX(o, T), G - LOG, 72, 72, LOG * 2 / 132, { flip: o.d < 0 }); if (u < 0) K.text(c, o.d > 0 ? '▶' : '◀', o.d > 0 ? 16 : W - 16, G - 14 - Math.abs(Math.sin(T / 90)) * 3, 18, C.red, 'center'); return; }
    const p = clamp(1 + u / s.cue, 0, 1), k = s.size / 132; if (u < 0) { c.fillStyle = 'rgba(12,16,36,' + (.2 + p * .4) + ')'; c.beginPath(); c.ellipse(o.x, G + 5, s.size / 2 * (.45 + p * .6), 5.5, 0, 0, 7); c.fill(); }
    if (u < s.stay) K.put(c, 'crate', u < 0 ? 0 : u < 120 ? 1 : 2, o.x, u < 0 ? -40 + (G + 40) * p * p : G, 96, 180, k); else if (u < s.stay + 260) K.put(c, 'crate', 3, o.x, G, 96, 180, k, { alpha: 1 - (u - s.stay) / 260 });
  }
  function draw(c, T) {
    const t = now(); K.back(c, 'bg_sky'); K.slab(c, 'ground', 0, -30, G, W + 60, .34); sounds(T);
    for (const o of drops) thing(c, o, T);
    const on = A.players(), list = [...runners].filter(([no]) => on.includes(no) && (no !== A.me || !plays())).map(([no, o]) => [no, o.way.at(T)]).filter(o => o[1] && !(out.has(o[0]) && T > out.get(o[0]) + 1800)); if (plays() && !(q.dead && T > q.dead + 1500)) list.push([A.me, { x: q.x, y: q.y, s: pose() }]);
    for (const [no, p] of list) {
      const mine = no === A.me && plays(), life = mine ? q.life : lives.get(no) ?? LIVES, blink = p.s & 16 && Math.floor(t / 70) % 2; K.person(c, A.look(no), p.x, p.y, cellOf(p.s, t, no), .84, { dir: p.s & 1 ? 1 : -1, alpha: blink ? .45 : mine || !runs() ? 1 : .75 });
      K.text(c, mine ? '나' : A.name(no), p.x, p.y - 51, mine ? 10.4 : 8.6, mine ? C.mint : C.ivory, 'center'); for (let i = 0; i < life; i++) K.plate(c, p.x - life * 4 + i * 8 + .5, p.y - 48, 7, 4, mine ? '#8fe3c4' : '#d6dcec', 2); K.says(c, A, no, p.x, p.y - 60);
    }
    K.strip(c, A, '상자 피하기', total - T, total); const live = on.filter(no => !out.has(no)).length; K.text(c, '남은 추랑이 ' + live + ' / ' + on.length, 86, 16, 10.4, C.amber, 'left', .2);
    if (A.host) tools(c); else if (runs() && T < 5000) { K.plate(c, 186, 60, 268, 27, 'rgba(12,16,36,.88)', 13); K.text(c, '그림자가 보이면 비키고 통나무는 뛰어넘으세요', 320, 78, 11.4, C.mint, 'center', .2); }
  }
  function tools(c) {
    KIND.forEach((s, i) => {
      const x = 158 + i * 110, on = tool === i, left = cold(i), over = A.ui.spot('drop' + i, x, 322, 104, 34, () => { tool = i; A.sfx('move', .7); }); K.plate(c, x, 322, 104, 34, on ? '#2f3f73' : over ? '#26325f' : 'rgba(16,22,46,.9)', 7); if (on) { c.strokeStyle = C.mint; c.lineWidth = 2; c.beginPath(); c.roundRect(x + 1, 323, 102, 32, 6); c.stroke(); }
      K.cell(c, i === 2 ? 'log' : 'crate', i === 2 ? 0 : 2, x + (i === 1 ? 2 : 5), i === 1 ? 324 : 327, i === 1 ? 30 : 24, i === 1 ? 30 : 24, { alpha: left ? .45 : 1 }); K.text(c, s.name, x + 36, 337, 11, on ? C.mint : C.ivory, 'left', .2); K.text(c, String(i + 1), x + 97, 336, 9, C.dim, 'right', .2);
      if (left) { const p = clamp(left / s.rest, 0, 1); K.plate(c, x + 36, 345, 58, 5, '#33406b', 2.5); K.plate(c, x + 36, 345, Math.max(5, 58 * (1 - p)), 5, '#8fe3c4', 2.5); }
    });
    K.text(c, KEYS[tool], 496, 344, 9.6, C.soft, 'left', .2);
    if (A.P.over && A.P.y > 24 && A.P.y < 318) { const s = KIND[tool]; A.ui.cursor = 'crosshair'; if (tool === 2) K.text(c, A.P.x < W / 2 ? '왼쪽에서 굴러와요 ▶' : '◀ 오른쪽에서 굴러와요', A.P.x < W / 2 ? 80 : W - 80, G - 40, 11, C.mint, 'center'); else K.put(c, 'crate', 2, clamp(A.P.x, s.size / 2 + 4, W - s.size / 2 - 4), G, 96, 180, s.size / 132, { alpha: cold(tool) ? .2 : .42 }); }
  }

  // ---------- 소식 ----------
  function net(T) {
    const t = now();
    if (A.host) { if (t - shareAt >= Math.max(150, A.gap())) { const p = [...runners].filter(([, o]) => o.way.last && o.told !== o.way.last.t).map(([no, o]) => { const v = o.way.last; o.told = v.t; return [no, v.t, v.x, v.y, v.s]; }); if (p.length) { shareAt = t; A.say({ p }); } } return; }
    if (!plays()) return;
    if (lost.length) A.send('h', ...lost.splice(0, 3)); if (q.dead && !out.has(A.me) && t - askAt > 900) { askAt = t; A.send('h', [Math.round(q.dead), 0]); }
    const s = [Math.round(q.x), Math.round(q.y), pose()].join(); if (t - sentAt > (s === sent ? 1200 : 145)) { sentAt = t; sent = s; A.send('p', Math.round(T), Math.round(q.x), Math.round(q.y), pose()); }
  }
  return {
    free: no => (A.host ? out.has(no) : !!q.dead && no === A.me && A.t() > q.dead + 1200), draw,
    start() { went = 0; if (plays()) { const all = A.players(), i = Math.max(0, all.indexOf(A.me)); q.x = 70 + (i + .5) / Math.max(1, all.length) * 500; } if (A.host) for (const no of A.players()) lives.set(no, LIVES); },
    tick(T) { if (plays()) { if (T - went > 1500) went = T - 200; while (went + TICK <= T) { went += TICK; if (went > 0 && !(q.dead && q.on)) step(went); } } drops = drops.filter(o => T < o.at + KIND[o.k].stay + 400); if (A.host) rain(T); net(T); },
    down(x, y) { if (A.host && y > 24 && y < 318) lay(x); }, release() { held.l = held.r = false; },
    key(code, on, again) {
      if (A.host) { const n = /^(?:Digit|Numpad)([1-3])$/.exec(code); if (!n) return false; if (on && !again) { tool = n[1] - 1; A.sfx('move', .7); } return true; }
      if (code === 'ArrowLeft' || code === 'KeyA') { held.l = on; return true; } if (code === 'ArrowRight' || code === 'KeyD') { held.r = on; return true; }
      if (['Space', 'ArrowUp', 'KeyW', 'KeyZ'].includes(code)) { if (on && !again) q.buffer = 9; return true; } return code === 'ArrowDown';
    },
    hear(no, [k, ...a]) {
      const T = A.t();
      if (k === 'p') { const [t, x, y, s] = a; if ([t, x, y, s].every(Number.isInteger) && x > -20 && x < W + 20 && y > -300 && y < 400 && s >= 0 && s < 32) track(no).way.push(t, x, y, s, T); }
      if (k === 'h') for (const o of a.slice(0, 3)) { if (!Array.isArray(o) || !o.every(Number.isInteger) || out.has(no)) continue; const n = clamp(o[1], 0, lives.get(no) ?? LIVES); if (n < (lives.get(no) ?? LIVES)) { lives.set(no, n); A.sfx('caught', .6); if (!n) { out.set(no, clamp(o[0], 0, T)); A.loud('wrong', .7); } } }
    },
    act(no, id, x) { if (id !== 'crate' || drops.length > 14) return 'busy'; add(0, x); return ''; },
    left(no) { runners.delete(no); lives.delete(no); out.delete(no); }, state: () => ({ e: drops.map(small), l: [...lives], o: [...out] }),
    ...(A.host ? {} : { state(d) { take(d.e); lives.clear(); for (const [no, n] of d.l || []) lives.set(no, n); out.clear(); for (const [no, t] of d.o || []) out.set(no, t); } }),
    fast(d) { take(d.e); for (const [no, t, x, y, s] of d.p || []) if (no !== A.me || !plays()) track(no).way.push(t, x, y, s, A.t()); },
    get over() { const all = A.players(); return A.host && A.t() > 1500 && all.every(no => out.has(no)) && (!all.length || A.t() > Math.max(...all.map(no => out.get(no))) + 1600); },
    result() {
      const all = A.players(), key = no => (out.has(no) ? out.get(no) : 1e7 + (lives.get(no) || 0)), rows = all.slice().sort((a, b) => key(b) - key(a)), ok = rows.filter(no => !out.has(no));
      const them = rows.map(no => [no, out.has(no) ? Math.round(out.get(no) / 1000) + '초 버팀' : '끝까지 버팀']), rag = [0, all.length - ok.length + '명 탈락시킴']; return { title: ok.length ? '추랑이 ' + ok.length + '명이 끝까지 버텼어요' : '라그가 모두 탈락시켰어요', list: ok.length ? [...them.slice(0, ok.length), rag, ...them.slice(ok.length)] : [rag, ...them] };
    },
  };
  function take(list) { for (const [id, k, x, d, at] of list || []) if (KIND[k] && !drops.some(o => o.id === id)) drops.push({ id, k, x, d, at }); }
}
M.GAMES.dodge = { art: ['crate', 'log', 'ground'], make };
})();
