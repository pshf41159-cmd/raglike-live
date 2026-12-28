/* 기차놀이. 넓은 마당을 걸으며 혼자 있는 추랑이를 뒤에 태워 줄을 늘린다. 남의 줄에 머리를 부딪히면 내 줄이 흩어진다. 끝났을 때 줄이 가장 긴 사람이 이긴다.
   걷는 것과 부딪히는 것은 저마다 제 화면에서 정하고, 줄의 길이와 혼자 있는 추랑이는 라그 화면이 센다. 줄은 머리가 지나온 길을 그대로 따라간다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, W, now, clamp } = K;
const SPEED = 104, DASH = 172, TURN = 4.6, GAP = 19, TOUCH = 14, PICK = 21, SAFE = 2600, DOWN = 1500, EVERY = 150, MOST = 60, BIG = .78, TOP = 23, SIZES = [[1080, 720], [1440, 960], [1840, 1220]], KEYS = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };

function make(A) {
  // heads {번호: {way 지나온 자리, path 머리가 그린 길, joins 줄로 뛰어오는 중, gone 흩어져서 없는가}}, alone 혼자 있는 추랑이 {id: [x, y, 나타난 때]}
  const total = M.DATA.GAMES.snake.time(A.o), heads = new Map(), alone = new Map(), lens = new Map(), asked = new Set(), held = { l: 0, r: 0, u: 0, d: 0 };
  let size = 0, serial = 0, seen = 0, sentAt = 0, flushAt = 0, camX = null, camY = 0, box = {}, pressed = false, rush = false, spawnAt = 0, lines = new Map(), ended = false;
  const me = { x: 0, y: 0, a: 0, on: false, safe: 0, down: 0, breath: 1, fast: false }, area = () => SIZES[size], live = T => T > 0 && T < total;
  const pop = (x, y, s) => A.spark.pop(x - (camX || 0), y - camY, s), head = no => { let o = heads.get(no); if (!o) heads.set(no, o = { way: K.trail(EVERY), path: [], joins: [], gone: false, dir: 1 }); return o; }, long = no => lens.get(no) || 0, put = (k, v) => (box[k] ||= []).push(v);

  // ---------- 혼자 있는 추랑이와 줄의 길이(라그 화면) ----------
  function spawn(x, y) { const id = ++serial, o = [id, Math.round(x), Math.round(y)]; alone.set(id, [o[1], o[2], now()]); put('n', o); }
  function fill() { const [w, h] = area(), want = Math.min(130, 30 + A.players().length * 5); for (let i = 0; i < 6 && alone.size < want; i++) { const x = 40 + Math.random() * (w - 80), y = 56 + Math.random() * (h - 84); if ([...lines.values()].some(l => Math.hypot(l[0][0] - x, l[0][1] - y) < 70)) continue; spawn(x, y); } }
  function take(no, id) { if (!alone.has(id) || long(no) >= MOST) return false; join(no, id); put('g', [no, id]); return true; }
  function burst(no, list) { const n = Math.min(long(no), list.length >> 1), [w, h] = area(), out = []; lens.set(no, 0); for (let i = 0; i < n; i++) { const x = clamp(+list[i * 2] || 0, 20, w - 20), y = clamp(+list[i * 2 + 1] || 0, 40, h - 12), id = ++serial; out.push([id, x, y]); } fall(no, out); put('b', [no, out]); }

  // ---------- 어느 화면에서나 ----------
  function join(no, id) { const o = alone.get(id); alone.delete(id); const n = long(no) + 1; lens.set(no, n); if (o) head(no).joins.push({ i: n - 1, x: o[0], y: o[1], at: now() }); }
  function fall(no, out) { const o = head(no), l = lines.get(no); if (l) pop(l[0][0], l[0][1] - 16, 46); o.gone = true; o.path = []; o.joins = []; lens.set(no, 0); for (const [id, x, y] of out) { alone.set(id, [x, y, now()]); pop(x, y - 12, 30); } if (seenAt(l?.[0])) A.sfx('scatter', no === A.me ? 1 : .5); }
  const seenAt = p => p && camX !== null && p[0] > camX - 20 && p[0] < camX + W + 20 && p[1] > camY && p[1] < camY + 370;
  // 머리가 그린 길을 거슬러 올라가며 GAP마다 한 명씩 세운다
  function feed(o, x, y) { const p = o.path, q = p[p.length - 1], d = q ? Math.hypot(x - q[0], y - q[1]) : 99; if (q && d > 100) p.length = 0; if (d > 2.5) { p.push([x, y]); if (p.length > MOST * GAP / 2.5 + 20) p.splice(0, 40); } }
  function chain(o, n, x, y) { const out = [[x, y]]; let need = GAP, px = x, py = y; for (let i = o.path.length - 1; i >= 0 && out.length <= n; i--) { const [qx, qy] = o.path[i]; let d = Math.hypot(qx - px, qy - py); while (d >= need && out.length <= n) { const k = need / d; px += (qx - px) * k; py += (qy - py) * k; out.push([px, py]); d -= need; need = GAP; } need -= d; px = qx; py = qy; } while (out.length <= n) out.push([px, py]); return out; }

  // ---------- 내 걸음(제 화면에서만) ----------
  function land(T) { const [w, h] = area(); let best = null, far = -1; for (let i = 0; i < 14; i++) { const x = 90 + Math.random() * (w - 180), y = 100 + Math.random() * (h - 180); let d = 1e9; for (const [no, l] of lines) if (no !== A.me) for (const p of l) d = Math.min(d, Math.hypot(p[0] - x, p[1] - y)); if (d > far) { far = d; best = [x, y]; } } [me.x, me.y] = best; me.a = Math.atan2(h / 2 - me.y, w / 2 - me.x); me.on = true; me.down = 0; me.safe = T + SAFE; const o = head(A.me); o.path = []; o.gone = false; pop(me.x, me.y - 16, 44); }
  function aim() { const x = held.r - held.l, y = held.d - held.u; if (x || y) return Math.atan2(y, x); if (!A.P.over && !pressed || A.P.touch && !pressed || camX === null) return null; const dx = A.P.x + camX - me.x, dy = A.P.y + camY - (me.y - 14); return dx * dx + dy * dy < 100 ? null : Math.atan2(dy, dx); }
  function walk(dt, T) {
    if (!me.on) { if (T >= me.down) land(T); return; } const want = aim(), [w, h] = area(); if (want !== null) { const d = Math.atan2(Math.sin(want - me.a), Math.cos(want - me.a)); me.a += clamp(d, -TURN * dt, TURN * dt); }
    const go = rush || pressed && !A.P.touch; me.fast = go && me.breath > (me.fast ? 0 : .15); me.breath = clamp(me.breath + (me.fast ? -dt / 1.8 : dt / 5), 0, 1); const v = (me.fast ? DASH : SPEED) * dt; me.x = clamp(me.x + Math.cos(me.a) * v, 18, w - 18); me.y = clamp(me.y + Math.sin(me.a) * v, 44, h - 8);
    if (long(A.me) < MOST) for (const [id, o] of alone) if (Math.hypot(o[0] - me.x, o[1] - me.y) < PICK && now() - o[2] > 350) { if (A.host) take(0, id); else { asked.add(id); join(A.me, id); A.send('e', id); } A.sfx('joinline', .8); break; }
    if (T > me.safe) for (const [no, l] of lines) { if (no === A.me || head(no).gone || A.mate(no, A.me)) continue; if (l.some(p => Math.abs(p[0] - me.x) < TOUCH && Math.hypot(p[0] - me.x, p[1] - me.y) < TOUCH)) { crash(T); return; } }
  }
  function crash(T) { const list = (lines.get(A.me) || []).slice(1).flatMap(p => [Math.round(p[0]), Math.round(p[1])]); me.on = false; me.down = T + DOWN; me.fast = false; A.spark.word(me.x - camX, me.y - camY - 46, long(A.me) ? '줄이 흩어졌어요' : '부딪혔어요', C.red, 14); if (A.host) burst(0, list); else { A.send('b', ...list); const o = head(A.me); pop(me.x, me.y - 16, 46); o.gone = true; o.path = []; o.joins = []; lens.set(A.me, 0); asked.clear(); A.sfx('scatter'); } }

  return {
    toWorld: (x, y) => [x + (camX || 0), y + camY], act(no, id, x, y) { const [w, h] = area(); if (id !== 'friend' || !live(A.t()) || alone.size > 160) return 'busy'; spawn(clamp(x, 24, w - 24), clamp(y, 48, h - 12)); if (seenAt([x, y])) A.sfx('pop_up', .5); return ''; },
    free: () => false, start() { if (A.host) { const n = A.players().length; size = n > 16 ? 2 : n > 6 ? 1 : 0; for (let i = 0; i < 12; i++) fill(); box = {}; A.dirty(); } },
    get over() { return ended; }, tick(T) {
      const t = now(), dt = Math.min(.1, (t - (seen || t)) / 1000); seen = t; const on = new Set([0, ...A.players()]); if (A.play && live(T)) walk(dt, T);
      lines = new Map(); for (const no of on) { const o = head(no), own = no === A.me && A.play, p = own ? me.on && { x: me.x, y: me.y } : !o.gone && o.way.at(T); if (!p) continue; const q = o.path[o.path.length - 1]; if (q && Math.abs(p.x - q[0]) > .6) o.dir = p.x > q[0] ? 1 : -1; feed(o, p.x, p.y); lines.set(no, chain(o, long(no), p.x, p.y)); }
      if (A.play && me.on && T > 0 && t - sentAt > EVERY) { sentAt = t; const p = [Math.round(T), Math.round(me.x), Math.round(me.y), (T < me.safe ? 1 : 0) + (me.fast ? 2 : 0)]; if (A.host) head(0).say = p; else A.send('p', ...p); }
      if (!A.host) return; if (live(T) && t > spawnAt) { spawnAt = t + 420; fill(); }
      if (t - flushAt >= Math.max(110, A.gap())) { const p = []; for (const [no, o] of heads) if (o.say && on.has(no)) { p.push([no, ...o.say]); o.say = null; } if (p.length) box.p = p; if (Object.keys(box).length) { flushAt = t; A.say(box); box = {}; } } if (T > total + 900) ended = true;
    },
    hear(no, [k, ...a]) {
      const T = A.t(); if (k === 'p') { const [t, x, y, s] = a, [w, h] = area(); if (![t, x, y].every(Number.isFinite) || t > T + 1500) return; const o = head(no); o.gone = false; o.way.push(t, clamp(x, 0, w), clamp(y, 0, h), s & 3, T); o.say = [t, x, y, s & 3]; return; }
      if (!live(T - 1500)) { if (T > total) return; } if (k === 'e') { if (!take(no, a[0])) A.tell(no, { n: a[0] }); } if (k === 'b') burst(no, a.slice(0, MOST * 2));
    },
    left(no) { heads.delete(no); lens.delete(no); }, state: () => ({ a: size, o: [...alone].map(([id, o]) => [id, o[0], o[1]]), l: [...lens] }),
    ...(A.host ? {} : { state(d) { size = SIZES[d.a] ? d.a : 0; alone.clear(); for (const [id, x, y] of d.o || []) alone.set(id, [x, y, now() - 999]); for (const [no, n] of d.l || []) if (no !== A.me || !me.on) lens.set(no, n); } }),
    fast(d) {
      const T = A.t(); for (const [id, x, y] of d.n || []) alone.set(id, [x, y, now()]); for (const [no, id] of d.g || []) { if (no === A.me && asked.delete(id)) continue; join(no, id); }
      for (const [no, out] of d.b || []) { if (no === A.me && A.play) { for (const [id, x, y] of out) alone.set(id, [x, y, now()]); continue; } fall(no, out); } for (const [no, t, x, y, s] of d.p || []) { if (no === A.me && A.play) continue; const o = head(no); o.gone = false; o.way.push(t, x, y, s, T); }
    },
    told(d) { if (asked.delete(d.n)) { lens.set(A.me, Math.max(0, long(A.me) - 1)); head(A.me).joins.pop(); } },
    down() { pressed = true; }, up() { pressed = false; }, out() { pressed = false; }, release() { pressed = rush = false; held.l = held.r = held.u = held.d = 0; }, key(code, on) { if (code === 'Space') { rush = on; return true; } const k = KEYS[code]; if (!k) return false; held[k] = on ? 1 : 0; return true; },
    draw(c, T) {
      const t = now(), [w, h] = area(), rank = [...new Set([0, ...A.players()])].sort((a, b) => long(b) - long(a)), star = A.play ? A.me : rank.find(no => lines.has(no)) ?? 0, own = lines.get(star)?.[0] || (star === A.me && A.play && me.x ? [me.x, me.y] : [w / 2, h / 2]);
      const tx = clamp(own[0] - 262, -24, w - W + 24 + 116), ty = clamp(own[1] - 196, -TOP - 22, h - 360 + 26), k = camX === null || Math.hypot(tx - camX, ty - camY) > 600 ? 1 : .16; camX = (camX ?? tx) + (tx - (camX ?? tx)) * k; camY += (ty - camY) * k;
      c.fillStyle = '#79b56b'; c.fillRect(0, 0, W, 360); const turf = K.image('grass'); if (K.ready(turf)) { const s = 256; for (let y = -((camY % s + s) % s); y < 360; y += s) for (let x = -((camX % s + s) % s); x < W; x += s) c.drawImage(turf, x, y, s + .5, s + .5); }
      c.fillStyle = 'rgba(16,22,46,.5)'; if (camX < 0) c.fillRect(0, 0, -camX, 360); if (camY < 22) c.fillRect(0, 0, W, 22 - camY); if (camX + W > w) c.fillRect(w - camX, 0, 640, 360); if (camY + 360 > h) c.fillRect(0, h - camY, W, 360); const edge = (a, b, p, q) => K.stick(c, 0, a - camX, b - camY, p - camX, q - camY, 5); edge(0, 22, w, 22); edge(0, h, w, h); edge(0, 22, 0, h); edge(w, 22, w, h);
      // 아래에 있는 것이 앞에 오게 늘어놓는다
      const all = []; for (const [id, o] of alone) if (seenAt(o)) all.push([o[1], () => { const u = Math.min(1, (t - o[2]) / 260), close = [...lines.values()].some(l => Math.hypot(l[0][0] - o[0], l[0][1] - o[1]) < 80); K.person(c, null, o[0] - camX, o[1] - camY, close ? 4 + Math.floor(t / 190 + id) % 2 : id % 3 ? Math.floor(t / 300 + id) % 4 : 14 + Math.floor(t / 600 + id) % 2, BIG * (.4 + .6 * u), { dir: id % 2 ? 1 : -1 }); }]);
      for (const [no, l] of lines) {
        const o = head(no), mine = no === A.me && A.play, s = mine ? (T < me.safe ? 1 : 0) : o.way.last?.s || 0, dim = s & 1 && Math.floor(t / 90) % 2 ? .45 : 1, look = no ? A.look(no) : null; o.joins = o.joins.filter(j => t - j.at < 320);
        l.forEach((p, i) => {
          let [x, y] = p; const j = i && o.joins.find(q => q.i === i - 1); if (j) { const u = (t - j.at) / 320; x = j.x + (x - j.x) * u; y = j.y + (y - j.y) * u - Math.sin(u * Math.PI) * 14; } if (!seenAt([x, y])) return; const b = l[i - 1] || null, dir = i ? (b[0] - x > 1.5 ? 1 : b[0] - x < -1.5 ? -1 : o.dir) : o.dir;
          all.push([y + (i ? 0 : .5), () => { if (!i && mine) { c.strokeStyle = C.mint; c.lineWidth = 2; c.beginPath(); c.ellipse(x - camX, y - camY - 1, 15, 6, 0, 0, 7); c.stroke(); } if (!i && !no) { const q = o.path[Math.max(0, o.path.length - 4)] || p, dx = x - q[0], dy = y - q[1]; K.body(c, A, 0, x - camX, y - camY, { k: BIG, alpha: dim, ...K.stroll(Math.abs(dx) > Math.abs(dy) * .6 ? Math.sign(dx) : 0, dy, t) }); } else K.person(c, look, x - camX, y - camY, 8 + Math.floor(t / 80 + i * 2) % 6, BIG, { dir, alpha: dim }); if (!i) { K.text(c, (mine && no ? '나' : A.name(no)) + ' ' + long(no), x - camX, y - camY - (no ? 42 : 56), mine ? 11 : 9.4, mine ? C.mint : no ? C.ivory : C.amber, 'center', .34); K.says(c, A, no, x - camX, y - camY - 52); } }]);
        });
      }
      all.sort((a, b) => a[0] - b[0]).forEach(o => o[1]()); K.strip(c, A, '기차놀이', total - T, total);
      const wide = 116, tall = wide * h / w, mx = 516, my = 30; K.plate(c, mx, my, wide, tall, 'rgba(12,16,36,.72)', 5); for (const [, o] of alone) K.plate(c, mx + o[0] / w * wide - .7, my + o[1] / h * tall - .7, 1.4, 1.4, 'rgba(247,240,222,.5)', .7); for (const [no, l] of lines) { const own2 = no === A.me && A.play, r = own2 ? 3 : 2; K.plate(c, mx + l[0][0] / w * wide - r, my + l[0][1] / h * tall - r, r * 2, r * 2, own2 ? C.mint : no ? '#ff9a86' : C.amber, r); }
      K.ranks(c, A, 508, my + tall + 6, 128, 320 - tall, rank.map(no => ({ no, text: long(no) + '명' })), { title: '줄의 길이', step: 18 });
      if (A.play) { K.plate(c, 12, 334, 150, 17, 'rgba(12,16,36,.72)', 8.5); if (me.breath > .06) K.plate(c, 15, 337, 144 * me.breath, 11, me.fast ? '#ffd08a' : '#8fe3c4', 5.5); K.text(c, A.P.touch ? '달리기' : '누르고 있으면 달려요', 87, 346, 9.4, C.ivory, 'center', .34); if (!me.on && live(T)) K.text(c, '다시 나가는 중', 254, 190, 17, C.ivory, 'center', .3); else if (T < 5200) K.text(c, '혼자 있는 추랑이에게 다가가세요', 254, 92, 16, C.amber, 'center', .3); }
    },
    result() { const rows = [0, ...A.players()].sort((a, b) => long(b) - long(a)); return { title: M.first(A, rows[0]), list: rows.map(no => [no, long(no) + '명']) }; },
  };
}
M.GAMES.snake = { art: ['grass', 'bar', 'rag', 'rag4'], make };
})();
