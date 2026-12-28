/* 알까기. 라그의 검은 알과 추랑이들의 하얀 알을 번갈아 튕겨서 상대 알을 판 밖으로 밀어낸다. 추랑이들은 차례로 한 명씩 튕긴다.
   한 번 튕긴 뒤의 움직임은 처음 자리와 빠르기만으로 정해진다. 더하기, 곱하기, 나누기, 제곱근만 써서 셈하므로 모든 화면에서 똑같이 굴러간다. 멈춘 자리는 라그 화면이 다시 알린다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const X = 170, Y = 30, B = 300, R = 13, TIME = 16000, AGAIN = 11000, FAST = 660, DRAG = 105, SLOW = 560, STEP = 1 / 120, FRAME = 2, BOUNCE = .95, END = 2600, LEAST = 9;
const r2 = v => Math.round(v * 100) / 100;

/* 한 번 튕긴 움직임을 끝까지 셈한다. list [[x, y, 살아 있는가]...], k 튕긴 알, (vx, vy) 1초에 가는 길이
   돌려주는 것: {frames 1/60초마다의 자리들, hits [몇째 장, 세기], falls [몇째 장, 알], last 멈춘 자리들} */
function roll(list, k, vx, vy) {
  const s = list.map(([x, y, on]) => ({ x, y, vx: 0, vy: 0, on: !!on })), frames = [], hits = [], falls = []; s[k].vx = vx; s[k].vy = vy;
  const keep = () => frames.push(s.map(o => (o.on ? [o.x, o.y] : null))); keep();
  for (let n = 1; n < 1200; n++) {
    let go = false; for (const o of s) { if (!o.on) continue; const v = Math.sqrt(o.vx * o.vx + o.vy * o.vy); if (v === 0) continue; const w = v - SLOW * STEP; if (w <= 0) { o.vx = o.vy = 0; continue; } go = true; o.vx = o.vx * w / v; o.vy = o.vy * w / v; o.x += o.vx * STEP; o.y += o.vy * STEP; }
    for (let a = 0; a < s.length; a++) for (let b = a + 1; b < s.length; b++) {
      const p = s[a], q = s[b]; if (!p.on || !q.on) continue; const dx = q.x - p.x, dy = q.y - p.y, d2 = dx * dx + dy * dy; if (d2 >= 4 * R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, push = (2 * R - d) / 2; p.x -= nx * push; p.y -= ny * push; q.x += nx * push; q.y += ny * push;
      const rel = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny; if (rel <= 0) continue; const j = rel * (1 + BOUNCE) / 2; p.vx -= j * nx; p.vy -= j * ny; q.vx += j * nx; q.vy += j * ny; hits.push([Math.floor(n / FRAME), rel]); go = true;
    }
    s.forEach((o, i) => { if (o.on && (o.x < 0 || o.y < 0 || o.x > B || o.y > B)) { o.on = false; falls.push([Math.floor(n / FRAME), i, o.x, o.y, o.vx, o.vy]); } });
    if (n % FRAME === 0) keep(); if (!go) break;
  }
  keep(); return { frames, hits, falls, last: s.map(o => [r2(o.x), r2(o.y), o.on ? 1 : 0]) };
}

function make(A) {
  // stones 앞의 n개는 라그의 검은 알, 뒤의 n개는 추랑이들의 하얀 알. shot {n 몇 번째, k 알, x, y 빠르기, t 언제}, who 지금 튕길 사람
  const n = A.o.n, score = new Map(); let stones = [], ph = '', side = 0, who = 0, until = 0, limit = TIME, shots = 0, shot = null, film = null, line = [], missed = 0, won = -1, ended = false, note = '', pull = null, aim = null, aimAt = 0, heard = 0, fell = 0, fallen = [], sent = -1, askAt = 0;
  const own = k => (k < n ? 0 : 1), left = v => stones.filter((o, k) => o[2] && own(k) === v).length, my = () => (ph === 'aim' && (side === 0 ? A.host : A.play && !A.host && who === A.me) && sent !== shots);
  function lay() { const out = []; for (const v of [0, 1]) for (let i = 0; i < n; i++) { const row = n > 5 ? i % 2 : 0; out.push([r2(B * (i + 1) / (n + 1)), v ? 48 + row * 34 : B - 48 - row * 34, 1]); } return out; }

  // ---------- 차례(라그 화면) ----------
  function turn(v, T, again) {
    side = v; ph = 'aim'; shot = film = null; aim = pull = null; if (v) { const all = A.players(); if (!all.length) { ended = true; return; } line = line.filter(no => all.includes(no)); if (!line.length) line = all.slice(); who = line.shift(); } else who = 0; limit = again ? AGAIN : TIME; until = T + limit; if (!again) missed = 0; A.loud('turn', .7); A.dirty();
  }
  function shoot(no, k, x, y) {
    const T = A.t(); if (ph !== 'aim' || no !== who || !stones[k]?.[2] || own(k) !== side || ![x, y].every(Number.isFinite)) return; const v = Math.sqrt(x * x + y * y); if (v < 20) return; if (v > FAST) { x = x * FAST / v; y = y * FAST / v; }
    shot = { n: ++shots, k, x: r2(x), y: r2(y), t: Math.round(T + 60) }; note = ''; run(); ph = 'roll'; until = shot.t + film.frames.length * STEP * FRAME * 1000 + 550; const mine = film.falls.filter(o => own(o[1]) !== side).length; if (mine) score.set(no, (score.get(no) || 0) + mine); A.dirty();
  }
  function after(T) {
    stones = film.last; const a = left(0), b = left(1); if (!a || !b) { won = !a && !b ? 2 : a ? 0 : 1; ph = 'end'; until = T + END; A.loud(won === 2 ? 'gong' : 'cheer'); A.dirty(); return; } turn(1 - side, T);
  }
  function late(T) { if (side && ++missed < 2 && A.players().length > 1) { note = A.name(who) + ' 님이 튕기지 않아서 다음 사람 차례예요'; turn(1, T, true); return; } note = (side ? '추랑이들이' : '라그가') + ' 튕기지 않아서 차례가 넘어갔어요'; missed = 0; turn(1 - side, T); }

  // ---------- 어느 화면에서나 ----------
  function run() { film = roll(stones, shot.k, shot.x, shot.y); heard = fell = 0; fallen = []; A.sfx('flick', .9); pull = aim = null; }
  const grab = (x, y) => { let best = -1, near = 24; stones.forEach((o, k) => { if (!o[2] || own(k) !== side) return; const d = Math.hypot(X + o[0] - x, Y + o[1] - y); if (d < near) { near = d; best = k; } }); return best; };
  const force = () => { const o = stones[pull.k], dx = X + o[0] - pull.x, dy = Y + o[1] - pull.y, d = Math.hypot(dx, dy), p = clamp((d - LEAST) / (DRAG - LEAST), 0, 1); return p < .05 ? null : { x: dx / d * p * FAST, y: dy / d * p * FAST, p }; };
  return {
    free: () => false, start() { if (!A.host) return; stones = lay(); turn(A.o.first === 'them' ? 1 : 0, A.t()); }, get over() { return ended; },
    tick(T) {
      if (film && shot) { const f = Math.floor((T - shot.t) / (STEP * FRAME * 1000)); while (heard < film.hits.length && film.hits[heard][0] <= f) { const v = film.hits[heard++][1]; if (v > 25) A.sfx('stones', clamp(v / 380, .15, 1)); } while (fell < film.falls.length && film.falls[fell][0] <= f) { const [, k, x, y, vx, vy] = film.falls[fell++]; fallen.push({ k, x, y, vx, vy, at: now() }); A.sfx('dropoff', .8); } }
      if (pull && my() && now() - aimAt > 280) { aimAt = now(); const o = force(), d = [pull.k, Math.round(o?.x || 0), Math.round(o?.y || 0)]; if (A.host) A.say({ a: d }); else A.send('a', ...d); }
      if (!A.host || ended || !ph) return; if (!A.players().length) { ended = true; return; } if (ph === 'aim' && side && !A.players().includes(who)) turn(1, T, true); if (T < until) return; if (ph === 'aim') { if (T > until + (side ? 500 : 0)) late(T); } else if (ph === 'roll') after(T); else ended = true;
    },
    down(x, y) { if (!my()) return; const k = grab(x, y); if (k >= 0) { pull = { k, x, y }; A.sfx('move', .5); } }, move(x, y) { if (pull) { pull.x = x; pull.y = y; } }, release() { pull = null; },
    up() { if (!pull) return; const f = my() && force(), k = pull.k; pull = null; if (!f) return; if (A.host) shoot(0, k, f.x, f.y); else { sent = shots; aim = { k, x: f.x, y: f.y }; A.send('f', shots, k, r2(f.x), r2(f.y)); } },
    hear(no, [k, a, b, x, y]) { if (no !== who || ph !== 'aim' || !side) return; if (k === 'f' && a === shots) shoot(no, b, x, y); if (k === 'a' && stones[a]?.[2] && own(a) === 1 && [b, x].every(Number.isFinite)) { aim = { k: a, x: b, y: x }; A.say({ a: [a, b, x] }); } },
    left(no) { score.delete(no); line = line.filter(q => q !== no); },
    state: () => ({ p: ph, v: side, w: who, u: Math.round(until), l: limit, n: shots, q: stones, f: ph === 'roll' ? shot : 0, o: won, s: [...score], z: note }),
    ...(A.host ? {} : { state(d) {
      if (d.n !== shots || d.w !== who || d.p !== ph) { aim = null; if (d.w !== who || d.p !== 'aim') pull = null; if (d.p === 'aim' && d.w === A.me && A.play && (who !== A.me || ph !== 'aim')) A.sfx('ready', .8); sent = -1; } const news = d.f && d.f.n !== shot?.n;
      ph = d.p; side = d.v; who = d.w; until = d.u; limit = d.l; shots = d.n; won = d.o; note = d.z || ''; score.clear(); for (const [no, k] of d.s || []) score.set(no, k); stones = d.q || []; if (news) { shot = d.f; run(); } else if (!d.f) { shot = film = null; }
    } }),
    fast(d) { if (d.a && !my() && stones[d.a[0]]) aim = { k: d.a[0], x: +d.a[1] || 0, y: +d.a[2] || 0 }; },
    draw(c, T) {
      const t = now(), f = film && shot ? clamp(Math.floor((T - shot.t) / (STEP * FRAME * 1000)), 0, film.frames.length - 1) : -1, at = f >= 0 ? film.frames[f] : stones.map(o => (o[2] ? o : null)); K.back(c, 'bg_board'); K.cell(c, 'board', 0, X - 9, Y - 9, B + 18, B + 18);
      K.strip(c, A, '알까기', ph === 'aim' ? until - T : undefined, limit, { mid: ph === 'end' ? '끝' : '' });
      // 튕기려는 모습
      const mine = pull && my() ? force() : null, show = mine ? { k: pull.k, ...mine } : aim && ph === 'aim' ? { ...aim, p: Math.min(1, Math.hypot(aim.x, aim.y) / FAST) } : null;
      if (show && show.p > 0 && at[show.k]) { const [x, y] = at[show.k], v = Math.hypot(show.x, show.y) || 1, ux = show.x / v, uy = show.y / v, far = 22 + show.p * 92; for (let q = 20; q < far; q += 9) K.plate(c, X + x + ux * q - 2.2, Y + y + uy * q - 2.2, 4.4, 4.4, show.p > .8 ? '#ff8d78' : '#fffdf6', 2.2); }
      at.forEach((o, k) => { if (!o) return; const x = X + o[0], y = Y + o[1], can = my() && own(k) === side, hot = can && (pull ? pull.k === k : A.P.over && grab(A.P.x, A.P.y) === k); if (hot) A.ui.cursor = 'pointer'; if (can) { c.strokeStyle = hot ? C.mint : 'rgba(164,218,203,.55)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, R + 3 + (hot ? 1 : Math.sin(t / 240)), 0, 7); c.stroke(); } K.put(c, 'stone', own(k), x, y, 62, 63, R / 60); });
      fallen = fallen.filter(o => t - o.at < 420); for (const o of fallen) { const u = (t - o.at) / 420, v = Math.hypot(o.vx, o.vy) || 1, go = Math.min(1, v / 200) * 34 + 10; K.put(c, 'stone', own(o.k), X + o.x + o.vx / v * go * u, Y + o.y + o.vy / v * go * u + u * u * 30, 62, 63, R / 60 * (1 - u * .5), { alpha: 1 - u * u }); }
      // 왼쪽 라그, 오른쪽 추랑이들
      const card = (v, x) => { const on = ph === 'aim' && side === v; K.plate(c, x, 30, 146, 300, 'rgba(12,16,36,.8)', 10); if (on) { c.strokeStyle = C.mint; c.lineWidth = 2; c.beginPath(); c.roundRect(x + 1, 31, 144, 298, 9); c.stroke(); } K.text(c, v ? '추랑이들' : '라그', x + 73, 52, 14, on ? C.mint : C.ivory, 'center', .2); const k = left(v), falls = f >= 0 ? film.falls.filter(o => o[0] <= f && own(o[1]) === v).length : 0; for (let q = 0; q < n; q++) K.put(c, 'stone', v, x + 73 + (q - (n - 1) / 2) * 19, 70, 62, 63, .13, { alpha: q < k - falls ? 1 : .22 }); };
      card(0, 12); card(1, 482); K.rag(c, ph === 'end' ? (won === 0 ? 8 : won === 1 ? 9 : 4) : ph === 'aim' && !side ? 11 : 4, 85, 226, .52); const all = A.players(), star = side && ph !== 'end' && all.includes(who) ? who : 0, cheer = ph === 'end' && won === 1;
      if (star) { K.person(c, A.look(star), 555, 196, ph === 'roll' ? 4 + Math.floor(t / 200) % 2 : 24 + Math.floor(t / 420) % 2, 1.9, { dir: -1 }); K.text(c, star === A.me && A.play ? '내 차례예요' : A.name(star) + ' 님 차례', 555, 216, 11.4, star === A.me && A.play ? C.mint : C.amber, 'center', .22); } else if (all.length) { const lead = all[Math.floor(t / 1800) % all.length]; K.person(c, A.look(lead), 555, 196, cheer ? 6 + Math.floor(t / 170) % 2 : ph === 'end' && won === 0 ? 39 : Math.floor(t / 280) % 4, 1.9, { dir: -1 }); K.text(c, A.name(lead), 555, 216, 10.4, C.soft, 'center', .2); }
      const best = all.map(no => ({ no, v: score.get(no) || 0 })).filter(o => o.v).sort((a, b) => b.v - a.v).slice(0, 5); if (best.length) { K.text(c, '떨어뜨린 알', 555, 238, 10, C.dim, 'center', .2); best.forEach((o, q) => { K.face(c, A, o.no, 498, 252 + q * 15, 14); K.text(c, o.no === A.me && A.play ? '나' : A.name(o.no), 510, 255.6 + q * 15, 9.4, C.ivory, 'left', .2); K.text(c, o.v + '개', 620, 255.6 + q * 15, 9.4, C.amber, 'right', .2); }); } K.text(c, '떨어뜨린 알 ' + (score.get(0) || 0) + '개', 85, 250, 10.4, C.soft, 'center', .2);
      if (star) K.says(c, A, star, 555, 128);
      const say = ph === 'end' ? (won === 2 ? '비겼어요' : won ? '추랑이들이 이겼어요!' : '라그가 이겼어요!') : my() ? (pull ? '놓으면 튕겨요. 멀리 끌수록 세요' : '내 알을 누르고 뒤로 끌었다가 놓으세요') : note && ph === 'aim' && T < until - limit + 3500 ? note : ph === 'aim' ? (side ? A.name(who) + ' 님이 튕길 차례예요' : '라그가 튕길 차례예요') : ''; if (say) K.text(c, say, 320, 353, ph === 'end' ? 16 : 11.6, my() ? C.mint : ph === 'end' ? C.amber : C.ivory, 'center', .28);
    },
    result() {
      const v = won >= 0 ? won : left(0) === left(1) ? 2 : left(0) > left(1) ? 0 : 1, them = A.players().sort((a, b) => (score.get(b) || 0) - (score.get(a) || 0)), best = score.get(them[0]) || 0, row = no => { const k = score.get(no) || 0; return [no, k + '개 떨어뜨림', no ? (v === 1 ? 3 : v === 2 ? 2 : 1) + (k && k === best ? 2 : 0) : v === 0 ? 5 : 2]; };
      return { title: v === 2 ? '비겼어요' : v ? '추랑이들이 이겼어요' : '라그가 이겼어요', list: v === 1 ? [...them.map(row), row(0)] : [row(0), ...them.map(row)] };
    },
  };
}
M.GAMES.flick = { art: ['board', 'stone', 'rag'], make };
})();
