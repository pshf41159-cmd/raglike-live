/* 인형 뽑기. 집게를 좌우로 옮겨 내리고, 인형의 가운데를 잡으면 구멍까지 옮겨 뽑는다. 가운데에서 벗어나게 잡으면 옮기는 동안 떨어진다. 큰 인형일수록 점수가 크지만 더 정확히 잡아야 한다.
   인형이 놓인 차례는 모두 같고, 뽑는 것은 저마다 제 화면에서 한다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K, DATA = window.PARTY_DATA;
const KM = .4, MX = 14, MY = 23, L = MX + 50 * KM, R0 = MX + 950 * KM, TOPY = MY + 50 * KM, F = MY + 648 * KM, HOLE = MX + 180 * KM, WALL = MX + 296 * KM, HOME = 150, RAIL = TOPY + 6, HANG = 52, REACH = 48, STEP = 1000 / 120, G = .055, STOCK = 11;
// 크기마다 {r 반지름, pay 점수, fit 이만큼 안쪽을 잡으면 떨어지지 않는다}
const KIND = [{ r: 17, pay: 1, fit: 7.5 }, { r: 22, pay: 2, fit: 6 }, { r: 28, pay: 3, fit: 4.6 }], ORDER = [0, 1, 0, 2, 0, 1, 1, 0, 2, 1];

function make(A) {
  // list 인형들 {id, k 크기, look, x, y, px, py, a 기울기}, claw {x, y 발끝의 높이, v, ph 하는 일, at, got 쥔 인형, slip 놓치는 때}
  const total = A.o.time * 1000, rnd = K.rng(A.seed + 41); let list = [], serial = 0, done = false, seen = 0, left2 = 0, rag = null, fallen = [], pushed = 0; const held = { l: 0, r: 0 };
  const claw = { x: HOME + 90, y: RAIL + HANG, v: 0, ph: 'move', at: 0, got: null, slip: 0, tries: 0 }, race = K.race(A, { most: 999, unit: '점', board: () => [Math.round(claw.x), Math.round(claw.y), grip(), list.map(o => [o.id, Math.round(o.x), Math.round(o.y), o === claw.got ? 1 : 0])] });
  const plays = () => A.play && !done, lookOf = id => { const q = K.rng(A.seed * 7 + id * 131); return { o: q.int(DATA.OUTFITS.length), h: q.pick(DATA.COLORS)[1], c: q.pick(DATA.COLORS)[1], d: q.int(3) ? -1 : q.int(DATA.HATS.length) }; }, kindOf = id => (id < 40 ? ORDER[id % ORDER.length] : id % 3), grip = () => (claw.ph === 'close' || claw.got ? 2 : claw.ph === 'miss' ? 1 : 0);
  function add(x, y) { const id = serial++, k = kindOf(id); list.push({ id, k, look: lookOf(id), x, y, px: x, py: y, a: (rnd() - .5) * .5 }); }
  for (let i = 0; i < STOCK; i++) add(WALL + 26 + (i % 6) * 40 + rnd() * 8, F - 30 - Math.floor(i / 6) * 60 - rnd() * 8);

  // ---------- 쌓인 인형 ----------
  function settle() {
    for (const o of list) { if (o === claw.got) continue; const vx = (o.x - o.px) * .985, vy = (o.y - o.py) * .995 + G; o.px = o.x; o.py = o.y; o.x += clamp(vx, -5, 5); o.y += clamp(vy, -7, 7); }
    for (let n = 0; n < 5; n++) {
      for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) { const p = list[a], q = list[b]; if (p === claw.got || q === claw.got) continue; const dx = q.x - p.x, dy = q.y - p.y, far = KIND[p.k].r + KIND[q.k].r - 2, d2 = dx * dx + dy * dy; if (d2 >= far * far || d2 === 0) continue; const d = Math.sqrt(d2), k = (far - d) / d * .5; p.x -= dx * k; p.y -= dy * k; q.x += dx * k; q.y += dy * k; }
      for (const o of list) { if (o === claw.got) continue; const r = KIND[o.k].r; if (o.x > R0 - r) o.x = R0 - r; if (o.x < WALL + r) o.x = WALL + r; if (o.y > F - r) { o.y = F - r; o.px += (o.x - o.px) * .2; } }
    }
    for (const o of list) if (o !== claw.got) o.a += clamp((o.x - o.px) / KIND[o.k].r, -.05, .05);
  }
  for (let i = 0; i < 420; i++) settle();

  // ---------- 집게(제 화면에서만) ----------
  const want = () => (held.r - held.l ? claw.x + (held.r - held.l) * 60 : A.P.over && A.P.x > MX && A.P.x < MX + 1000 * KM ? A.P.x : claw.x);
  function lower() { if (!plays() || claw.ph !== 'move' || A.t() < 0) return; claw.ph = 'down'; claw.tries++; A.sfx('claw', .8); }
  function hold(o, off) { claw.got = o; claw.off = [o.x - claw.x, 0]; const { r, fit } = KIND[o.k], over = Math.abs(off) - fit, room = r * .8 - fit; claw.slip = over <= 0 ? 0 : clamp(1 - over / room, .08, .96); claw.path = 0; }
  function drop(o) { o.px = o.x - claw.v * .3; o.py = o.y; claw.got = null; }
  function step(ms) {
    const low = RAIL + HANG; claw.at += ms; if (claw.ph === 'move') { const to = clamp(want(), WALL + 14, R0 - 16), need = clamp((to - claw.x) * .05, -1.55, 1.55); claw.v += clamp(need - claw.v, -.045, .045); claw.x = clamp(claw.x + claw.v, WALL + 14, R0 - 16); return; }
    if (claw.ph === 'down') { claw.v *= .9; claw.x += claw.v; claw.y += 1.5; let stop = F - 4; for (const o of list) { const r = KIND[o.k].r, dx = Math.abs(o.x - claw.x); if (dx < r * .8) stop = Math.min(stop, o.y + r * .35); else if (dx < r + 10) stop = Math.min(stop, o.y - r * .2 + 14); } if (claw.y >= stop) { claw.y = Math.max(low, stop); claw.ph = 'close'; claw.at = 0; A.sfx('grip', .9); } return; }
    if (claw.ph === 'close') { if (claw.at < 260) return; let best = null; for (const o of list) { const r = KIND[o.k].r, off = o.x - claw.x; if (Math.abs(off) < r * .8 && Math.abs(o.y + r * .35 - claw.y) < 16 && (!best || Math.abs(off) < Math.abs(best.x - claw.x))) best = o; } if (best) hold(best, best.x - claw.x); claw.ph = best ? 'up' : 'miss'; claw.at = 0; if (!best) A.spark.word(claw.x, claw.y - 46, '빈 집게예요', C.soft, 12); return; }
    if (claw.ph === 'miss') { claw.y -= 2.1; if (claw.y <= low) { claw.y = low; claw.ph = 'move'; claw.v = 0; } return; }
    const o = claw.got; if (claw.ph === 'up') { claw.y -= 1.75; if (claw.y <= low) { claw.y = low; claw.ph = 'carry'; claw.v = 0; } } else if (claw.ph === 'carry') { claw.v = Math.max(-1.5, claw.v - .03); claw.x += claw.v; if (claw.x <= HOLE) { claw.x = HOLE; claw.ph = 'open'; claw.at = 0; if (o) { drop(o); list = list.filter(q => q !== o); fallen.push({ o, y: o.y, at: now() }); race.add(KIND[o.k].pay); const pay = KIND[o.k].pay; setTimeout(() => { A.sfx('prize'); A.spark.word(HOLE, F + 8, '+' + pay + '점', C.mint, 18); }, 330); } } }
    if (claw.ph === 'open') { if (claw.at > 420) { claw.ph = 'back'; claw.v = 0; } return; } if (claw.ph === 'back') { claw.v = Math.min(1.9, claw.v + .05); claw.x += claw.v; if (claw.x >= HOME) { claw.ph = 'move'; claw.v = .8; } return; }
    if (!o) return; o.x = claw.x + claw.off[0]; o.y = claw.y - KIND[o.k].r * .35; o.px = o.x; o.py = o.y;
    // 비스듬히 잡은 만큼 일찍 놓친다. 얼마나 옮겼는지는 올린 높이와 옆으로 간 길이로 잰다
    if (claw.slip) { claw.path += claw.ph === 'up' ? 1.75 : Math.abs(claw.v); if (claw.path > claw.slip * 330 && o.x > WALL + 8) { drop(o); A.sfx('thud', .5); A.spark.word(o.x, o.y - 34, '놓쳤어요', C.red, 13); claw.ph = 'miss'; claw.y = Math.max(claw.y, low); } }
  }
  return {
    start() { race.start(); seen = now(); },
    tick(T) {
      const t = now(); left2 += Math.min(120, t - (seen || t)); seen = t; while (left2 >= STEP) { left2 -= STEP; if (A.play) { if (T > 0 && (plays() || claw.ph !== 'move')) step(STEP); settle(); } }
      if (plays() && list.length < STOCK && t - pushed > 900) { pushed = t; add(WALL + 40 + rnd() * (R0 - WALL - 80), TOPY - 34); } if (plays() && T >= total) { done = true; race.finish(); A.sfx('finish', .6); } race.tick();
    },
    down(x, y) { if (!A.P.touch && y > 26 && x < 420) lower(); }, up(x, y) { if (A.P.touch && y > 26 && x < 420) lower(); }, key(code, on, again) { if (code === 'Space' || code === 'ArrowDown' || code === 'KeyS') { if (on && !again) lower(); return true; } const k = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' }[code]; if (!k) return false; held[k] = on ? 1 : 0; return true; }, release() { held.l = held.r = 0; },
    draw(c, T) {
      const t = now(), own = A.play || A.host, dolls = own ? list : rag?.dolls || [], x = own ? claw.x : rag?.x ?? HOME, y = own ? claw.y : rag?.y ?? RAIL + HANG, i = own ? grip() : rag?.g || 0; K.back(c, 'bg_board'); K.plate(c, L - 4, TOPY - 4, R0 - L + 8, F - TOPY + 10, '#25305c', 4);
      const doll = (o, dx = 0, dy = 0, alpha = 1) => { const r = KIND[o.k].r; K.person(c, o.look, o.x + dx, o.y + dy + r * .98, 14, r / 22, { rot: o.a, alpha, dir: o.id % 2 ? 1 : -1 }); };
      c.save(); c.beginPath(); c.rect(L, TOPY, R0 - L, F - TOPY + 4); c.clip(); for (const o of dolls) if (!(own ? o === claw.got : o.held)) doll(o); fallen = fallen.filter(q => t - q.at < 420); for (const q of fallen) { const u = (t - q.at) / 420; doll({ ...q.o, x: HOLE, y: q.y + u * u * (F - q.y + 20) }); }
      if (own && claw.ph === 'move' && plays()) { c.strokeStyle = 'rgba(247,240,222,.22)'; c.lineWidth = 1.4; c.setLineDash([4, 5]); c.beginPath(); c.moveTo(x, y + 4); c.lineTo(x, F); c.stroke(); c.setLineDash([]); }
      const g = dolls.find(o => (own ? o === claw.got : o.held)); if (g) doll(g); c.strokeStyle = '#c9d2e6'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, TOPY - 4); c.lineTo(x, y - REACH + 2); c.stroke(); K.put(c, 'claw', i, x, y, 96, 240, REACH / 240 * 1.02); K.stick(c, 0, WALL - 5, F - 66, WALL - 5, F + 2, 4); c.restore();
      K.put(c, 'machine', 0, MX, MY, 0, 0, KM); if (own && claw.ph === 'move' && plays()) A.ui.cursor = 'pointer';
      if (own) { const s = claw.ph === 'move' && plays() ? (T < 9000 ? (A.P.touch ? '누르고 옮긴 다음 떼면 내려가요' : '누르거나 Space로 집게를 내려요') : '인형의 가운데를 잡으세요') : ''; if (s) K.text(c, s, (L + R0) / 2 + 36, MY + 700 * KM, 12, C.ivory, 'center', .3); K.plate(c, L + 118, MY + 740 * KM, 110, 26, 'rgba(12,16,36,.82)', 13); K.text(c, '내 점수 ' + race.mine.s + '점', L + 173, MY + 740 * KM + 17.6, 12.6, C.mint, 'center', .2); }
      K.plate(c, 428, 28, 204, 46, 'rgba(12,16,36,.78)', 8); KIND.forEach((q, k) => { const cx = 456 + k * 62; K.person(c, null, cx, 68, 14, .42 + k * .13); K.text(c, q.pay + '점', cx + 25, 60, 11, C.amber, 'center', .2); });
      if (done && own) { K.plate(c, 100, 130, 230, 44, 'rgba(12,16,36,.93)', 16); K.text(c, '끝났어요', 215, 159, 19, C.amber, 'center', .22); } K.strip(c, A, own ? '인형 뽑기' : '인형 뽑기 · 라그의 기계', total - T, total); K.ranks(c, A, 428, 80, 204, 276, race.rows(), { title: '점수' });
    },
    hear: (no, a) => race.hear(no, a), left: no => race.drop(no), free: no => (A.host ? !!race.all.get(no)?.done : done),
    fast(d) { race.fast(d); if (Array.isArray(d.b)) { const [x, y, g, all] = d.b; rag = { x: +x || HOME, y: +y || RAIL + HANG, g: g === 1 || g === 2 ? g : 0, dolls: (all || []).slice(0, 40).map(([id, a, b, h]) => ({ id: +id || 0, k: kindOf(+id || 0), look: lookOf(+id || 0), x: +a || 0, y: +b || 0, a: 0, held: !!h })) }; } },
    get over() { return race.over; }, result() { const rows = race.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.claw = { art: ['machine', 'claw'], make };
})();
