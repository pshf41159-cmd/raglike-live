/* 진짜 추랑이 찾기. 똑같이 생긴 추랑이들 사이에 시청자가 섞여 있다. 시청자는 들키지 않게 동전을 줍고, 라그는 진짜를 찾아 망치로 잡는다.
   아무도 조종하지 않는 추랑이의 걸음은 씨앗으로 정해져서 모든 화면에서 같다. 시청자의 걸음은 방향을 바꾼 때만 알리고,
   라그 화면은 모두를 똑같이 조금 늦게 보여 준다. 소식이 늦게 와서 진짜만 튀어 보이는 일을 막기 위해서다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, W, now, clamp } = K;
const LEFT = 40, RIGHT = 600, TOP = 122, LOW = 344, EXTRA = 30, SPEED = 46, COINS = 5, NEAR = 15, SWING = 600;
const S = Math.SQRT1_2, WAY = [[0, 0], [1, 0], [S, S], [0, 1], [-S, S], [-1, 0], [-S, -S], [0, -1], [S, -S]];
const inside = (x, y) => x >= LEFT && x <= RIGHT && y >= TOP && y <= LOW;
// 걸음 하나 {t, x, y, d}에서 T까지 걸은 자리
const walked = (o, T) => { const s = Math.max(0, T - o.t) / 1000 * SPEED, [a, b] = WAY[o.d]; return [clamp(o.x + a * s, LEFT, RIGHT), clamp(o.y + b * s, TOP, LOW)]; };
const pick = (list, T) => { let i = list.length - 1; while (i > 0 && list[i].t > T) i--; return list[i]; };
function script(seed, total) {
  const rnd = K.rng(seed), out = []; let t = -2000, x = LEFT + rnd() * (RIGHT - LEFT), y = TOP + rnd() * (LOW - TOP);
  while (t < total + 6000) {
    out.push({ t, x, y, d: 0 }); t += rnd() < .62 ? 250 + rnd() * 1700 : 40 + rnd() * 160;
    for (let legs = rnd() < .35 ? 2 : 1; legs--;) { let d = 1 + rnd.int(8), ms = 350 + rnd() * 1900; for (let i = 0; i < 12; i++) { const n = ms / 1000 * SPEED; if (inside(x + WAY[d][0] * n, y + WAY[d][1] * n)) break; d = 1 + rnd.int(8); ms *= .9; } const o = { t, x, y, d }; out.push(o); t += ms; [x, y] = walked(o, t); }
  }
  return out;
}
const coinSpot = (seed, id) => { const r = K.rng(seed + id * 7919); return [LEFT + 14 + r() * (RIGHT - LEFT - 28), TOP + 10 + r() * (LOW - TOP - 20)]; };

function make(A) {
  const total = A.o.time * 1000, extras = Array.from({ length: EXTRA }, (_, i) => script(A.seed + i * 131, total)), people = new Map(), purse = new Map(), out = new Map(), fallen = new Map(), coins = new Map(), queue = [], strikes = [];
  let hammers = 1, delay = 560, late = 300, seen = now(), swingAt = -1e9, serial = COINS, me = null, sentAt = 0, heartAt = 0, lost = 0, faces = new Map(), startAt = 0; const held = { l: 0, r: 0, u: 0, d: 0 }, took = new Set();
  const runs = () => A.play && !A.host && !lost, shown = T => (runs() ? T : T - delay), who = no => { let o = people.get(no); if (!o) people.set(no, o = []); return o; };
  const home = no => { const r = K.rng(A.seed + no * 5003 + 17); return [LEFT + 20 + r() * (RIGHT - LEFT - 40), TOP + 8 + r() * (LOW - TOP - 16)]; };
  // 동전 [번호, 나타난 때, 주운 때]
  function deal() { for (let i = 0; i < COINS; i++) coins.set(i, { at: 0, gone: 0 }); }
  deal();
  // 하는 사람마다 처음 서 있는 자리. 시작 직전에 들어온 사람이 있을 수 있어서 자주 챙긴다
  function seat() { for (const no of A.players()) if (!who(no).length) { const [x, y] = home(no); who(no).push({ t: -5000, x, y, d: 0 }); if (!purse.has(no)) purse.set(no, 0); } }
  function turn(T) {
    const x = held.r - held.l, y = held.d - held.u, d = WAY.findIndex(([a, b]) => Math.sign(a) === x && Math.sign(b) === y);
    if (!me || d === me.d) return; const [px, py] = walked(me, T); me = { t: Math.round(T), x: Math.round(px * 10) / 10, y: Math.round(py * 10) / 10, d }; queue.push(me); heartAt = now();
  }
  function strike(x, y) {
    const T = A.t(), D = shown(T); if (T < swingAt + SWING || hammers < 1) return;
    let best = null, near = 27; const look = (id, npc, [a, b]) => { const n = Math.hypot(a - x, b - 17 - y); if (n < near) { near = n; best = { id, npc, x: a, y: b }; } };
    extras.forEach((s, i) => { if (!fallen.has(i)) look(i, true, walked(pick(s, D), D)); }); for (const [no, s] of people) if (!out.has(no) && A.players().includes(no)) look(no, false, walked(pick(s, D), D));
    swingAt = T; strikes.push({ x: best ? best.x : x, y: best ? best.y - 14 : y, at: now() }); A.sfx('drop', .8); if (!best) { A.say({ w: [Math.round(x), Math.round(y)] }); return; }
    hammers--; const spot = [Math.round(D), Math.round(best.x), Math.round(best.y)]; A.say({ w: [spot[1], spot[2] - 14] });
    if (best.npc) { fallen.set(best.id, spot); A.sfx('wrong', .7); A.spark.word(best.x, best.y - 52, '아니에요', C.soft, 13); }
    else { out.set(best.id, spot); A.loud('caught'); A.spark.word(best.x, best.y - 60, A.name(best.id) + ' 찾았다!', C.amber, 16); } A.spark.pop(best.x, best.y - 18, 60); A.dirty();
  }
  function body(c, o) { K.person(c, o.look, o.x, o.y, o.cell, .8, { dir: o.dir, alpha: o.alpha ?? 1 }); if (o.name) K.text(c, o.name, o.x, o.y - 41, o.mine ? 10.5 : 8.6, o.mine ? C.mint : C.ivory, 'center'); }
  return {
    free: no => (A.host ? out.has(no) : !!lost && no === A.me),
    start() { seat(); seen = startAt = now(); if (A.host) { hammers = A.players().length * 2 + 2; A.dirty(); } if (A.play && !A.host) { const [x, y] = home(A.me); me = { t: -5000, x, y, d: 0 }; } },
    tick(T) {
      seat(); const t = now(), dt = Math.min(200, t - seen); seen = t; late = Math.max(300, late - dt * .02); const want = clamp(late + 160, 480, 1600); delay += clamp(want - delay, -dt * .06, dt * .12);
      if (A.host) {
        if (t - sentAt >= Math.max(170, A.gap())) { const m = []; for (const [no, s] of people) { const list = s.filter(o => o.t > -4000 && !o.told); for (const o of list) { o.told = 1; m.push([no, o.t, o.x, o.y, o.d]); } } if (m.length) { sentAt = t; A.say({ m }); } }
        for (const s of people.values()) while (s.length > 40) s.shift(); return;
      }
      if (!runs() || !me) return;
      if (t - heartAt > 900) { heartAt = t; const [x, y] = walked(me, T); me = { t: Math.round(T), x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, d: me.d }; queue.push(me); }
      const [x, y] = walked(me, T); for (const [id, o] of coins) if (!o.gone && T > o.at && !took.has(id)) { const [a, b] = coinSpot(A.seed, id); if (Math.hypot(a - x, b - y) < NEAR) { took.add(id); A.send('c', id, Math.round(T)); A.sfx('coin'); A.spark.word(x, y - 50, '+1', C.amber, 15); } }
      if (queue.length && t - sentAt > 120) { sentAt = t; A.send('m', ...queue.splice(0, 12).map(o => [o.t, o.x, o.y, o.d])); }
    },
    down(x, y) { if (A.host) strike(x, y); }, release() { held.l = held.r = held.u = held.d = 0; if (runs()) turn(A.t()); },
    key(code, on) { const k = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', Space: 'u', ArrowDown: 'd', KeyS: 'd' }[code]; if (!k || A.host) return false; held[k] = on ? 1 : 0; if (runs() && A.t() > 0) turn(A.t()); return true; },
    draw(c, T) {
      const t = now(), D = shown(T), all = []; K.back(c, 'bg_yard');
      for (const [id, o] of coins) if (D >= o.at && !(o.gone && D >= o.gone) && !took.has(id)) { const [x, y] = coinSpot(A.seed, id); all.push({ y: y - 6, coin: true, x, i: Math.floor(t / 110 + id) % 6 }); }
      const walk = (s, id, n) => { const o = pick(s, D), [x, y] = walked(o, D), go = o.d > 0; if (WAY[o.d][0]) faces.set(id, WAY[o.d][0] > 0 ? 1 : -1); return { x, y, look: K.PLAIN, dir: faces.get(id) || (n % 2 ? 1 : -1), cell: go ? 8 + Math.floor(t / 100 + n) % 6 : Math.floor(t / 280 + n) % 4 }; };
      extras.forEach((s, i) => { const f = fallen.get(i); if (!f) { all.push(walk(s, 'n' + i, i)); return; } const u = D - f[0]; if (u < 1700) all.push({ x: f[1], y: f[2], look: K.PLAIN, dir: 1, cell: u < 130 ? 29 : 31, alpha: clamp((1700 - u) / 400, 0, 1) }); });
      const on = A.players();
      for (const [no, s] of people) {
        if (!on.includes(no)) continue;
        const f = out.get(no); if (f) { const u = D - f[0]; all.push({ x: f[1], y: f[2], look: A.look(no), dir: 1, cell: u < 130 ? 29 : u < 1500 ? 31 : 14 + Math.floor(t / 600 + no) % 2, name: A.name(no) }); continue; }
        if (no === A.me && runs()) { const o = walk([me || s[0]], 'me', no); o.mine = true; o.name = '나'; all.push(o); } else all.push(walk(s, 'p' + no, no * 3));
      }
      all.sort((a, b) => a.y - b.y).forEach(o => { if (o.coin) K.cell(c, 'coin', o.i, o.x - 9, o.y - 11, 18, 18); else body(c, o); });
      while (strikes.length && t - strikes[0].at > 340) strikes.shift(); for (const s of strikes) { const u = t - s.at; K.put(c, 'hammer', u < 45 ? 1 : u < 130 ? 2 : u < 230 ? 3 : 4, s.x, s.y + 8, 110, 206, .4, { alpha: clamp((340 - u) / 70, 0, 1) }); }
      if (A.host && A.P.over && !strikes.length && A.P.y > 24 && hammers > 0) { K.put(c, 'hammer', 0, A.P.x, A.P.y + 8, 110, 206, .4, { alpha: T < swingAt + SWING ? .5 : 1 }); A.ui.cursor = 'crosshair'; }
      K.strip(c, A, '진짜 추랑이 찾기', total - T, total); const n = A.players().length; K.text(c, '숨은 시청자 ' + (n - [...out.keys()].filter(no => A.players().includes(no)).length) + ' / ' + n, 112, 16, 10, C.amber, 'left', .2);
      const line = A.host ? '남은 망치 ' + hammers + '번' : runs() ? '주운 동전 ' + (purse.get(A.me) || 0) + '개' : ''; if (line) { K.plate(c, 14, 30, 118, 22, 'rgba(12,16,36,.84)', 11); K.text(c, line, 73, 45, 11.4, C.ivory, 'center', .2); }
      if (runs() && t - startAt < 4200) { K.plate(c, 190, 56, 260, 27, 'rgba(12,16,36,.88)', 13); K.text(c, '다른 추랑이처럼 걸으며 동전을 주우세요', 320, 74, 11.6, C.mint, 'center', .2); }
    },
    hear(no, [k, ...a]) {
      const T = A.t(); if (out.has(no)) return;
      if (k === 'm') { const s = who(no); for (const o of a.slice(0, 14)) { if (!Array.isArray(o)) continue; const [t, x, y, d] = o; if (!Number.isInteger(t) || !inside(x, y) || !WAY[d] || s.length && t <= s[s.length - 1].t || t > T + 400) continue; late = Math.max(late, Math.min(1500, T - t)); s.push({ t, x, y, d }); } }
      if (k === 'c') { const o = coins.get(a[0]); if (!o || o.gone || !Number.isInteger(a[1])) return; o.gone = clamp(a[1], T - 1500, T); purse.set(no, (purse.get(no) || 0) + 1); coins.set(serial++, { at: T + 1400, gone: 0 }); for (const [id, q] of coins) if (q.gone && T > q.gone + 6000) coins.delete(id); A.dirty(); }
    },
    left(no) { people.delete(no); out.delete(no); purse.delete(no); },
    state: () => ({ c: [...coins].map(([id, o]) => [id, Math.round(o.at), Math.round(o.gone)]), o: [...out].map(([no, s]) => [no, ...s]), f: [...fallen].map(([i, s]) => [i, ...s]), p: [...purse], h: hammers }),
    ...(A.host ? {} : { state(d) {
      coins.clear(); for (const [id, at, gone] of d.c || []) coins.set(id, { at, gone }); purse.clear(); for (const [no, n] of d.p || []) purse.set(no, n); hammers = +d.h || 0;
      for (const [no, ...s] of d.o || []) if (!out.has(no)) { out.set(no, s); if (no === A.me && A.play && !lost) { lost = 1; A.spark.word(s[1], s[2] - 60, '들켰어요', C.red, 18); } else A.spark.word(s[1], s[2] - 60, A.name(no) + ' 찾았다!', C.amber, 13); A.spark.pop(s[1], s[2] - 18, 60); }
      for (const [i, ...s] of d.f || []) if (!fallen.has(i)) { fallen.set(i, s); A.spark.pop(s[1], s[2] - 18, 50); }
    } }),
    fast(d) {
      const T = A.t(); if (d.w) { strikes.push({ x: +d.w[0], y: +d.w[1], at: now() }); A.sfx('drop', .6); }
      for (const [no, t, x, y, dd] of d.m || []) { const s = who(no); if (WAY[dd] && (!s.length || t > s[s.length - 1].t)) { late = Math.max(late, Math.min(1500, T - t)); s.push({ t, x, y, d: dd }); if (s.length > 40) s.shift(); } }
    },
    get over() { return A.host && A.t() > 1500 && (hammers < 1 && A.t() > swingAt + 1600 || A.players().every(no => out.has(no)) && A.t() > swingAt + 1600); },
    result() {
      const all = A.players(), rank = list => list.sort((a, b) => (purse.get(b) || 0) - (purse.get(a) || 0)).map(no => [no, '동전 ' + (purse.get(no) || 0) + '개']), safe = all.filter(no => !out.has(no)), found = all.filter(no => out.has(no)), rag = [0, found.length + '명 찾음'];
      return { title: safe.length ? '추랑이 ' + safe.length + '명이 끝까지 숨었어요' : '라그가 모두 찾았어요', list: safe.length ? [...rank(safe), rag, ...rank(found)] : [rag, ...rank(found)] };
    },
  };
}
M.GAMES.hide = { art: ['coin', 'hammer'], make };
})();
