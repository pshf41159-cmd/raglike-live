/* 위에서 내려다본 마당을 걸어 다니는 사람들. 땅 색칠하기, 얼음땡, 짝짓기, 경찰과 도둑이 함께 쓴다.
   방향을 바꾼 때만 [때, x, y, 쪽]을 알리고 그 사이는 저마다 이어서 셈한다. 내 걸음은 바로, 남의 걸음은 소식이 늦는 만큼 조금 늦게 보인다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { now, clamp } = K, S = Math.SQRT1_2;
const WAY = [[0, 0], [1, 0], [S, S], [0, 1], [-S, S], [-1, 0], [-S, -S], [0, -1], [S, -S]];
const KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
/* o: {box [왼쪽, 위, 오른쪽, 아래], speed(번호) 1초에 가는 길이, home(번호) 처음 서는 자리 [x, y], stuck() 내가 지금 못 걷는가,
   lead 남을 늦춰 보이지 않고 지금쯤 있을 자리를 어림해서 보인다(쫓고 쫓기는 놀이). 어림이 빗나가면 조금씩 바로잡는다} */
M.walkers = function (A, o) {
  const legs = new Map(), queue = [], held = { l: 0, r: 0, u: 0, d: 0 }, faces = new Map(), near = new Map(), [x0, y0, x1, y1] = o.box; let goal = null, me = null, seen = now(), late = 170, delay = 250, sentAt = 0, heartAt = 0;
  const go = (no, q, T) => { const s = Math.max(0, T - q.t) / 1000 * o.speed(no), [a, b] = WAY[q.d]; return [clamp(q.x + a * s, x0, x1), clamp(q.y + b * s, y0, y1)]; };
  const row = no => { let list = legs.get(no); if (!list) { const [x, y] = o.home(no); legs.set(no, list = [{ t: -5000, x, y, d: 0 }]); } return list; };
  const last = (list, T) => { let i = list.length - 1; while (i > 0 && list[i].t > T) i--; return list[i]; }, r1 = v => Math.round(v * 10) / 10;
  function want(T) {
    let x = held.r - held.l, y = held.d - held.u;
    if (!x && !y && goal) { const [a, b] = go(A.me, me, T); x = goal[0] - a; y = goal[1] - b; if (x * x + y * y < 64) return 0; }
    return x || y ? 1 + (Math.round(Math.atan2(y, x) / (Math.PI / 4)) + 8) % 8 : 0;
  }
  // 지금 자리에서 d 쪽으로 새로 걷는다
  function step(T, d) { const [x, y] = go(A.me, me, T); me = { t: Math.round(T), x: r1(x), y: r1(y), d }; row(A.me).push(me); queue.push(me); heartAt = now(); }
  function push(no, list, T) { for (const q of Array.isArray(list) ? list.slice(0, 16) : []) { const [t, x, y, d] = Array.isArray(q) ? q : []; if (![t, x, y].every(Number.isFinite) || !WAY[d]) continue; const all = row(no); if (t <= all[all.length - 1].t || t > T + 1500) continue; late = Math.max(late, Math.min(1400, T - t)); all.push({ t, x: clamp(x, x0, x1), y: clamp(y, y0, y1), d }); if (all.length > 50) all.shift(); } }
  const self = {
    WAY, get delay() { return delay; }, get me() { return me; },
    start() { if (A.play) { me = row(A.me)[0]; } seen = now(); },
    /* 때 T에 no가 있는 자리. exact면 보이는 것보다 앞선, 아는 만큼의 자리다. {x, y, d 걷는 쪽(0은 서 있음), dx, dy, dir 바라보는 쪽} */
    at(no, T, exact) { const list = row(no), own = no === A.me && A.play, t = own || exact || o.lead ? T : T - delay, q = last(list, t), v = o.lead && !own && !exact && near.get(no), [x, y] = v ? [v.x, v.y] : go(no, q, t), [dx, dy] = WAY[q.d]; if (dx && !exact) faces.set(no, dx > 0 ? 1 : -1); return { x, y, d: q.d, dx: Math.sign(r1(dx)), dy: Math.sign(r1(dy)), dir: faces.get(no) || (no % 2 ? 1 : -1) }; },
    // 그 자리로 옮겨 세운다
    put(T, x, y) { if (!me) return; me = { t: Math.round(T), x: r1(clamp(x, x0, x1)), y: r1(clamp(y, y0, y1)), d: 0 }; row(A.me).push(me); queue.push(me); goal = null; heartAt = now(); },
    // 멈춰 세운다
    halt(T) { if (me && me.d) step(T, 0); },
    tick(T) {
      const t = now(), dt = Math.min(200, t - seen); seen = t; late = Math.max(170, late - dt * .02); const to = clamp(late + 90, 230, 1400); delay += clamp(to - delay, -dt * .05, dt * .12);
      for (const no of A.players()) row(no); if (A.host) row(0);
      if (o.lead) for (const [no, list] of legs) { const [x, y] = go(no, last(list, T), T), v = near.get(no); if (!v || Math.hypot(x - v.x, y - v.y) > 150) near.set(no, { x, y }); else { const k = 1 - Math.exp(-dt / 90); v.x += (x - v.x) * k; v.y += (y - v.y) * k; } }
      if (me && T > 0) { const d = o.stuck?.() ? 0 : want(T); if (d !== me.d && (!goal || !d || T - me.t > 80)) step(T, d); else if (t - heartAt > 900) step(T, me.d); if (row(A.me).length > 50) row(A.me).shift(); }
      if (A.host) { if (t - sentAt >= Math.max(110, A.gap())) { const m = []; for (const [no, list] of legs) for (const q of list) if (q.t > -4000 && !q.told) { q.told = 1; m.push([no, q.t, q.x, q.y, q.d]); } if (m.length) { sentAt = t; A.say({ m }); } } }
      else if (queue.length && t - sentAt > 105) { sentAt = t; A.send('m', ...queue.splice(0, 14).map(q => [q.t, q.x, q.y, q.d])); } if (A.host) queue.length = 0;
    },
    hear(no, list, T) { push(no, list, T); }, fast(d, T) { for (const [no, ...q] of d.m || []) if (no !== A.me || !A.play) push(no, [q], T); }, drop(no) { legs.delete(no); near.delete(no); },
    key(code, on) { const k = KEYS[code]; if (!k) return false; held[k] = on ? 1 : 0; return true; }, up(on) { held.u = on ? 1 : 0; },
    down(x, y) { goal = [x, y]; }, drag(x, y) { if (goal) goal = [x, y]; }, lift() { goal = null; }, release() { held.l = held.r = held.u = held.d = 0; goal = null; },
  };
  return self;
};
})();
