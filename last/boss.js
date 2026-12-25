/* 마지막 보스 「관람석 1번」 보스추랑이. 몸은 무대 뒤 의자에 앉아 있고, 큰 두 손만 앞으로 넘어온다. 원안은 답/자원-막보스안.md.
   m.hands: 붉은 왼손, 푸른 오른손. z가 far면 뒤에서 쉬는 손, near면 무대 앞으로 넘어온 손.
   h.open: 지금 그 손에서 칠 수 있는 곳(bell 방울, frozen 굳은 손, wing 날개 단 손등, hand 빈틈). 보스의 판정 몸 b는 그 자리로 옮겨 다닌다.
   h.run: 본 순서와 따로 흘러가는 손의 순서(반대 손의 공격, 제 얼굴을 치는 사고).
   m.echo: 받아친 자리에 남은 망치. 스스로 떨어지지 않고, 다음 무기가 닿는 박에 함께 떨어진다.
   기술 이름: again ① stool ② fly ③ hammer ④ still ⑤ mirror ⑥ anchor ⑦ five ⑧ encore ⑨. 숫자와 말은 data.js, 그림은 view.js. */
window.DUELS.last = k => {
'use strict';
const { G, m, b, p, n, rng, W, F, clamp, mix, easeOut, easeIO, overlap, emit, sfx, kick, dust, stop, say, fx, prop, drop, hurt, ragBox, big, nick, wait, swing, struck, hand } = k;
const SWINGS = window.GAME_CONFIG.heavy.swing;
const RED = 0, HOME = [[120, 186], [520, 196]], BELL = ['last_bell_r', 'last_bell_b'], RANK = { bell: 4, frozen: 3, wing: 2, hand: 1 };
const val = v => typeof v === 'function' ? v() : v;
const tell = t => Math.max(12, Math.round(t * n.pace[m.act]));
const span = r => r[0] + Math.floor(rng() * (r[1] - r[0] + 1));
const box = (x, w, h, y = F) => ({ x: x - w / 2, y: y - h, w, h });
const stage = (x, edge = 84) => clamp(x, edge, W - edge);
const away = () => p.x < W / 2 ? 1 : -1;               // 라그에게서 먼 쪽
const low = up => p.y > F - up;
const mark = (cell, x, y, opt) => fx('fx', cell, 6, x, y, 1, { art: 'last', fps: 20, ground: cell < 6 || cell > 23, ...opt });

// ---------- 두 손 ----------
const hands = m.hands = [0, 1].map(side => ({ side, sheet: 'hand', cell: 0, x: HOME[side][0], y: HOME[side][1], z: 'far', dir: 1, k: 1, shake: 0, busy: false, run: null, open: null, shade: null }));
const [red, blue] = hands;
const other = h => hands[1 - h.side];
const put = (h, sheet, cell) => { h.sheet = sheet; h.cell = cell; };
const letGo = h => { if (m.held === h) m.held = null; };
// 손을 쓰기 시작한다. 하던 일은 그만둔다.
function take(h) {
  letGo(h);
  return Object.assign(h, { busy: true, run: null, open: null, shade: null, shake: 0, rung: null, broke: null, tapped: false, stomps: 0, stompAt: -99, up: 0, tag: false });
}
// 다 쓴 손은 알아서 제자리로 돌아간다.
function free(h) { letGo(h); Object.assign(h, { busy: false, run: null, open: null, rung: null, shade: null, shake: 0, up: 0, tag: false }); }
function drift(h, cell) {
  const [x, y] = HOME[h.side];
  h.x += (x - h.x) * .1; h.y += (y - h.y) * .1; h.dir = 1; h.k = 1;
  put(h, 'hand', cell);
}
function idle(h) {
  if (h.z === 'near') {
    h.up += 1.5; h.y -= 6 + h.up;
    if (h.y < -200) { Object.assign(h, { z: 'far', x: HOME[h.side][0], y: -60, up: 0 }); put(h, 'hand', 0); }
    return;
  }
  // 1막과 2막에는 붉은 손이 객석에 인사하느라 바쁘다
  const wave = h.side === RED && m.act < 2 && m.t % 250 < 120;
  drift(h, wave ? 2 + (m.t >> 4 & 1) : m.t >> 5 & 1);
}
// 뒤에 있던 손이 위로 빠졌다가 무대 앞으로 내려온다. 이미 앞에 있으면 그 자리에서 움직인다.
function* reach(h, sheet, cell, x, y, ticks = 14, dir = 1) {
  if (h.z === 'far') {
    const y0 = h.y;
    yield* wait(7, t => { h.y = y0 - (t + 1) * (t + 1) * 6; });
    Object.assign(h, { z: 'near', x: val(x), y: val(y) - 290 });
    sfx('last_glove', .6);
  }
  h.dir = dir; put(h, sheet, cell);
  const x0 = h.x, y0 = h.y;
  yield* wait(ticks, t => { const e = easeOut((t + 1) / ticks); h.x = mix(x0, val(x), e); h.y = mix(y0, val(y), e); });
}
const swift = (h, name, ...rest) => { take(h); h.run = basic[name](h, ...rest); };   // 반대 손이 곁들이는 공격

// ---------- 얼굴, 몸, 객석 ----------
const look = (cell, ticks, sheet = 'face') => { m.face = { sheet, cell, until: m.t + ticks }; };
const lean = (cell, ticks) => { m.body = { cell, until: m.t + ticks }; };
const crowd = (row, ticks) => { m.guests = { row, until: m.t + ticks }; };
const change = to => { m.back = { n: to, was: m.back.n, at: m.t }; };
// 같은 말은 한참 뒤에만 다시 한다.
const line = key => { if (m.t - (m.said[key] ?? -9999) > 1100) { m.said[key] = m.t; say(n.say[key]); } };
// 채팅창에서 시청자가 거드는 말. 번호는 story/data.js의 CROWN.chat
const chat = i => { if (m.t - (m.told[i] ?? -9999) > 2600) { m.told[i] = m.t; emit('crown', { i }); } };
const tip = name => { m.tip = (m.miss[name] || 0) >= 2 ? { text: n.tips[name], at: m.t } : null; };
const done = (name, ok) => { m.miss[name] = ok ? 0 : (m.miss[name] || 0) + 1; };
// 손님들이 손뼉을 치면 라그가 기운을 차린다.
function cheer(i) {
  crowd(1, 120); sfx('last_peek');
  const got = Math.min(p.max - p.hp, Math.round(p.max * n.heal[i]));
  if (got > 0) { p.hp += got; G.fx.push({ type: 'num', x: p.x, y: p.y - 56, text: '+' + got, t: 46, color: '#9dd5bf' }); }
}

// ---------- 피해 ----------
// 보스 몸이 배경에 있을 때도 정해진 만큼 깎는다. 숫자는 (x, y)에 뜬다.
function chip(frac, x, y) {
  const keep = { x: b.x, y: b.y, w: b.w, h: b.h, bg: b.bg };
  Object.assign(b, { x, y, h: 16, bg: false });
  nick(frac);
  Object.assign(b, keep);
}
// 깎다가 체력이 바닥났으면 이 순서는 여기서 멈춘다. 다음 장면이 이어받는다.
function* safe() { while (m.scene || m.ending || b.hp <= 0) yield; }
// 칠 수 있는 곳 가운데 하나로 판정 몸을 옮긴다. 없으면 닿지 않는 곳에 둔다.
function target() {
  let best = null, top = -1;
  for (const h of hands) {
    if (!h.open) continue;
    const score = RANK[h.open.kind] * 1000 - Math.abs(h.x + (h.open.dx || 0) - p.x);
    if (score > top) { top = score; best = h; }
  }
  m.aimed = best;
  if (!best) { Object.assign(b, { bg: true, x: 320, y: -400 }); return; }
  const o = best.open;
  Object.assign(b, { bg: false, x: clamp(best.x + (o.dx || 0), 24, W - 24), y: o.fly ? best.y + o.dy : F, w: o.w, h: o.h });
}
const gap = (h, w = 110, tall = 100, dx = 0) => { h.open = { kind: 'hand', w, h: tall, dx }; };

// ---------- 방울 ----------
// 손목이 뒤집히고 소매의 방울이 드러난다. 치면 그 손이 제 얼굴로 날아간다.
function* ring(h, gag, { x = h.x, time } = {}) {
  const at = clamp(stage(x), p.x - 190, p.x + 190), T = time || (m.belled ? n.bellFor[m.act] : n.bellFirst);
  if (h.sheet === 'arms' && h.cell < 16) { h.x -= 64 * h.dir; h.y -= 90; }   // 자루를 쥐고 있던 자리
  take(h); h.gag = gag;
  if (h.z === 'far') Object.assign(h, { z: 'near', x: at, y: -120 });
  h.dir = 1; h.k = 1; put(h, 'hand', 18); sfx('last_glove');
  const x0 = h.x, y0 = Math.min(h.y, F - 30);
  yield* wait(7, t => { const e = easeOut((t + 1) / 7); h.x = mix(x0, at, e); h.y = mix(y0, F - 62, e); });
  put(h, 'hand', 19); sfx(BELL[h.side]); dust(at); look(6, T);
  h.open = { kind: 'bell', w: 88, h: 88, hit: i => toll(h, i) };
  yield* wait(T, t => {
    if (t > 6) h.cell = 20 + (t >> 3 & 1);
    if (t % 24 === 12) sfx(BELL[h.side], .4);
    return !!h.rung;
  });
  h.open = null;
  if (h.rung) { yield* crash(h); return true; }
  put(h, 'hand', 23); look(7, 60); chat(4);
  yield* wait(12);
  free(h);
  return false;
}
function toll(h, i, share = 1) {
  if (i.echo) return 0;
  h.rung = i; h.open = null; m.belled = true; m.last = h;
  sfx('last_bell_hit'); mark(6, h.x, F - 50, { fps: 22 });
  return { big: n.bell[m.act] * n.level[i.level || 0] * share };
}
// 얼굴에서 벌어지는 일은 따로 흘러간다. 본 순서는 숨 한 번 돌리고 다음으로 넘어간다.
function* crash(h) { h.run = tumble(h); yield* wait(11 + n.breath[m.act]); }
function* tumble(h) {
  put(h, 'hand', 22); h.shake = 2;
  yield* wait(6);
  h.shake = 0; put(h, 'hand', 23);
  yield* wait(5);
  yield* accident(h);
}

// ---------- 제 얼굴을 치는 사고 아홉 ----------
function* accident(h) {
  const name = GAGS[h.gag] ? h.gag : 'cheek', left = h.side === RED, [gx, gy] = GAGS[name].at(left);
  yield* punch(h, gx, gy);
  yield* GAGS[name].run(h, left);
  if (h.z === 'far') yield* wait(10, () => drift(h, 27));
}
function* punch(h, gx, gy) {
  const x0 = h.x, y0 = h.y;
  put(h, 'hand', 24); sfx('last_glove', .8);
  yield* wait(9, t => { const e = (t + 1) / 9; h.x = mix(x0, gx, e); h.y = mix(y0, gy, e) - Math.sin(e * Math.PI) * 26; if (h.y < 205) h.z = 'far'; });
  Object.assign(h, { z: 'far', x: gx, y: gy }); put(h, 'hand', 25);
  sfx('last_face'); kick(1.1, .5, h.side === RED ? 1 : -1); crowd(2, 46); mark(12, gx, gy, { fps: 15, back: true });
}
const joke = i => say(n.gags[i]);
const GAGS = {
  helmet: { at: () => [320, 50], *run(h) {
    look(0, 40, 'face2');
    yield* wait(18);
    put(h, 'hand', 26);
    yield* wait(16, () => { h.y -= 1.6; });
    look(1, 62, 'face2'); joke(0);
    yield* wait(56, () => drift(h, 27));
  } },
  nose: { at: () => [320, 170], *run(h) {
    look(2, 40, 'face2');
    yield* wait(14);
    put(h, 'hand', 26);
    const q = prop('prop_a', 0, { art: 'bath', x: 320, y: -30, vy: 2, g: .4, life: 60, back: true });
    yield* wait(12);
    drop(q); look(3, 74, 'face2'); sfx('bath_stool'); joke(1);
    yield* wait(64, () => drift(h, 27));
  } },
  chin: { at: () => [320, 214], *run(h) {
    look(4, 40, 'face2'); lean(11, 40);
    yield* wait(22);
    put(h, 'hand', 26);
    yield* wait(10);
    look(5, 64, 'face2'); sfx('last_sit'); kick(1.3, 1); joke(2);
    yield* wait(56, () => drift(h, 27));
  } },
  cheek: { at: left => [left ? 205 : 436, 168], *run(h, left) {
    look(left ? 9 : 10, 24);
    yield* wait(20);
    put(h, 'hand', 26); look(8, 30);                  // 잠깐 멍하다가, 다음 순간 맞은 볼에 반창고가 붙어 있다
    yield* wait(26, () => drift(h, 26));
    look(left ? 6 : 7, 44, 'face2'); sfx('last_glove', .7); joke(3);
    yield* wait(40, () => drift(h, 27));
  } },
  photo: { at: () => [208, 160], *run(h) {
    look(8, 34, 'face2'); sfx('photo_shutter'); fx('fx_c', 0, 8, 420, 130, 1, { art: 'photo', ground: false, fps: 16, k: .8, back: true });
    yield* wait(26);
    put(h, 'hand', 26); sfx('photo_print');
    const q = prop('tool', 4, { art: 'last', x: 320, y: 268, k: .34, back: true, life: 90 });
    look(9, 88, 'face2');
    yield* wait(44, () => drift(h, 26));
    q.cell = 5; joke(4);
    yield* wait(40, () => drift(h, 27));
  } },
  brow: { at: () => [320, 96], *run(h) {
    look(10, 28, 'face2');
    yield* wait(22);
    put(h, 'hand', 26); look(11, 76, 'face2'); joke(5);
    yield* wait(68, () => drift(h, 27));
  } },
  rope: { at: () => [320, 214], *run(h) {
    look(11, 24);
    yield* wait(20);
    put(h, 'hand', 26); sfx('sea_strain', .7); joke(6);
    yield* wait(72, t => { look(12 + (Math.floor(t / 14) & 1), 4, 'face2'); if (t % 14 === 0) sfx('sea_reel', .5); drift(h, 27); });
  } },
  tag: { at: () => [320, 170], *run(h) {
    look(2, 24, 'face2');
    yield* wait(20);
    put(h, 'hand', 26); look(14, 46, 'face2'); joke(7);
    yield* wait(42, () => drift(h, 27));
    look(15, 48, 'face2');
    yield* wait(44, () => drift(h, 27));
  } },
  // 양 볼에 두 주먹. 붉은 손이 얼굴을 맡고 푸른 손은 따라 맞는다.
  both: { at: left => [left ? 205 : 436, 168], *run(h, left) {
    if (!left) { yield* wait(30); yield* wait(60, () => drift(h, 27)); return; }
    look(12, 14);
    yield* wait(12);
    look(16, 30, 'face2');
    yield* wait(26);
    put(h, 'hand', 26); look(17, 34, 'face2'); sfx('last_both', .8); kick(1.2, 1);
    yield* wait(32, () => drift(h, 26));
    look(18, 90, 'face2'); sfx('last_hinge', .6); joke(8);
    yield* wait(70, () => drift(h, 27));
  } },
};

// ---------- 손의 평범한 공격 다섯 ----------
// 본 순서에서도, 다른 기술의 반대 손으로도 쓴다. light면 한 번만 하고 물러난다.
const basic = {
  // 거기 있네. 그림자가 멈춘 뒤에 찌른다.
  *poke(h, light) {
    const g = n.poke, many = light ? 1 : 1 + g.again[m.act];
    for (let i = 0; i < many; i++) {
      look(6, 46);
      yield* reach(h, 'hand', 12, () => p.x, F - 74, i ? 10 : 14);
      yield* wait(Math.max(8, Math.round(tell(g.tell) * (i ? .55 : 1)) - g.lock), () => { h.x += clamp((p.x - h.x) * .25, -8, 8); h.y = F - 74 + Math.sin(m.t * .2) * 3; h.shade = { x: h.x, w: 78 }; });
      sfx('last_step', .8);
      yield* wait(g.lock, t => { h.y = F - 74 - easeOut(t / 8) * 22; });
      const y0 = h.y;
      yield* wait(4, t => { h.y = mix(y0, F, (t + 1) / 4); });
      put(h, 'hand', 13); h.y = F; h.shade = null;
      sfx('last_poke'); kick(.8, 1); dust(h.x); mark(24, h.x, F);
      if (Math.abs(p.x - h.x) < g.wide / 2 + 8 && low(74)) hurt(g.dmg, h.x, (Math.sign(p.x - h.x) || 1) * 6);
      gap(h, 96, 100);
      yield* wait(i + 1 < many ? 14 : g.stuck, t => { h.shake = t % 24 > 12 && t % 24 < 19 ? 2 : 0; });
      h.open = null; h.shake = 0;
    }
  },
  // 먼지 털기. 자기 쪽 끝에서 반대쪽 끝까지 쓴다.
  *sweep(h) {
    const g = n.sweep, dir = h.side === RED ? 1 : -1;
    look(h.side === RED ? 1 : 2, 30); chat(1);
    h.k = .8;
    yield* reach(h, 'hand', 11, dir > 0 ? 36 : W - 36, F + 12, 14);
    yield* wait(tell(g.tell), t => { h.shake = t > 10 ? 1 : 0; h.x -= dir * .5; });
    h.shake = 0; sfx('last_sweep');
    for (let t = 0; dir > 0 ? h.x < W - 56 : h.x > 56; t++) {
      h.x += dir * Math.min(g.v[m.act], 3 + t * 1.2);
      if (t % 6 === 0) fx('fx', 24, 6, h.x + dir * 46, F, dir, { art: 'last', fps: 20 });
      if (overlap(ragBox(), box(h.x, 150, g.high))) hurt(g.dmg, h.x - dir * 30, dir * 9);
      yield;
    }
    h.k = 1; h.y = F - 80; put(h, 'hand2', 9); gap(h, 110, 116);
    yield* wait(g.look, t => { h.y = F - 90 + Math.sin(t * .12) * 3; });
    h.open = null;
  },
  // 딱밤. 엄지에 힘을 주는 순간 높이가 굳는다.
  *flick(h, light) {
    const g = n.flick, dir = h.side === RED ? 1 : -1, many = light ? 1 : 1 + g.again[m.act];
    const level = () => clamp(p.y - 26, F - 150, F - 26) + 32;
    for (let i = 0; i < many; i++) {
      yield* reach(h, 'hand2', 0, dir > 0 ? 76 : W - 76, level, i ? 10 : 14);
      yield* wait(Math.max(8, Math.round(tell(g.tell) * (i ? .55 : 1)) - g.lock), () => { h.y += (level() - h.y) * .25; });
      put(h, 'hand2', 1); sfx('last_step', .7);
      yield* wait(g.lock, t => { h.shake = t > 6 ? 1 : 0; h.x -= dir * .5; });
      h.shake = 0; put(h, 'hand2', 2); sfx('last_flick'); kick(.7, .1, dir);
      prop('fx_a', 8, { art: 'air', from: 8, n: 8, fps: 18, k: .7, x: h.x + dir * 96, y: h.y + 34, rise: 49, w: 66, h: 34, dir, vx: dir * g.v[m.act], hurt: g.dmg, shove: dir * 8, life: 90 });
      yield* wait(10);
    }
    put(h, 'hand2', 3); gap(h, 104, 124);
    yield* wait(g.fumble, t => { h.y += (F - 78 - h.y) * .2; if (t % 13 === 12) h.cell = h.cell === 3 ? 0 : 3; });
    h.open = null;
  },
  // 여기쯤인가. 배에 가려 라그가 안 보인다. 손가락으로 세 걸음 걷고, 마지막 걸음에서 주저앉는다.
  *walk(h) {
    const g = n.walk, dir = h.side === RED ? 1 : -1;
    look(3, 130); lean(2, 130);
    yield* reach(h, 'hand2', 5, clamp(p.x - dir * 190, 64, W - 64), F, 14);
    yield* wait(tell(24), t => { h.shake = t > 8 ? 1 : 0; });
    h.shake = 0;
    for (let i = 0; i < 3; i++) {
      const last = i === 2, x0 = h.x, x1 = clamp(x0 + dir * (last ? g.last : g.stride), 40, W - 40), T = tell(g.step) + (last ? g.fall : 0);
      h.shade = { x: x1, w: last ? 190 : 104 }; put(h, 'hand2', 6 + (i & 1));
      yield* wait(T, t => { const e = easeIO((t + 1) / T); h.x = mix(x0, x1, e); h.y = F - Math.sin(e * Math.PI) * (last ? 48 : 26); });
      Object.assign(h, { x: x1, y: F, shade: null });
      if (last) { put(h, 'hand2', 8); sfx('last_slam'); mark(0, x1, F); } else sfx('last_step');
      kick(last ? 1.3 : .6, 1); dust(x1, last);
      if (Math.abs(p.x - x1) < (last ? 92 : 50) && low(60)) hurt(g.dmg, x1 - dir * 10, dir * 7);
    }
    gap(h, 170, 84);
    yield* wait(g.flat, t => { h.shake = t % 30 > 22 ? 1 : 0; });
    h.open = null; h.shake = 0;
  },
  // 잠깐만 있어 봐. 손톱이 한 번 맞닿았다 벌어진 다음 진짜로 집는다.
  *pinch(h) {
    const g = n.pinch;
    look(3, 60);
    yield* reach(h, 'hand2', 10, () => p.x, F - 34, 14);
    yield* wait(tell(g.tell), () => { h.x += clamp((p.x - h.x) * .22, -6, 6); h.y = F - 34 + Math.sin(m.t * .16) * 3; h.shade = { x: h.x, w: 172 }; });
    sfx('last_pinch');
    yield* wait(g.close, t => { h.y = F - 34 + (t < 6 ? t * 5 : Math.max(0, 30 - (t - 6) * 6)); h.shake = t < 10 ? 1 : 0; });
    put(h, 'hand2', 11); h.y = F - 24; h.shade = null; sfx('last_pinch'); dust(h.x);
    if (Math.abs(p.x - h.x) < g.wide && low(62) && !(p.dash > 0) && !(p.invuln > 0) && !m.tug) {
      // 얼굴 가까이 가져가려다 놓친다
      m.held = h; Object.assign(p, { attack: null, cast: null, plunge: false, charge: 0, charged: 0, attackBuf: 0, vx: 0 });
      const x0 = p.x;
      yield* wait(28, t => { const e = easeIO((t + 1) / 28); h.y = F - 24 - e * 104; p.x = mix(x0, h.x, Math.min(1, e * 3)); p.y = h.y + 24; p.vy = 0; p.onGround = false; });
      m.held = null; look(6, 40); hurt(g.dmg, h.x, 0);
      put(h, 'hand2', 12);
      yield* wait(24);
      return;
    }
    const y0 = h.y;
    put(h, 'hand2', 12); gap(h, 108, 124); look(8, 40);
    yield* wait(g.look, t => { h.y = mix(y0, F - 88, easeOut((t + 1) / 16)); });
    h.open = null;
  },
};

// ---------- 남긴 망치 ----------
function leave(level = 0) {
  const a = p.attack;
  if (m.echo) prop('hammer', 8, { art: 'clock', x: m.echo.x, dir: m.echo.dir, life: 12, k: .8, low: true });
  m.echo = { x: clamp(p.x + p.facing * Math.min(48, a ? a.def.reach : 44), 24, W - 24), dir: p.facing, level, at: m.t, tick: 0, shown: 0, t: 99 };
  sfx('clock_wind', .6);
  return m.echo;
}
function fall() {
  const e = m.echo;
  if (!e) return null;
  m.echo = null;
  prop('hammer', 6, { art: 'clock', x: e.x, dir: e.dir, life: 18, k: .8, low: true });
  sfx('clock_needle'); kick(.6, .8, e.dir); dust(e.x);
  fx('fx_a', 8, 8, e.x, F, e.dir, { art: 'clock', k: .62 + e.level * .08 });
  return e;
}
// 앞뒤에서 함께 맞았다
function pinned(x, y) {
  fx('fx_a', 0, 8, x, y, 1, { art: 'clock', ground: false, fps: 15 });
  sfx('clock_both'); line('echo'); chat(5);
}
// 라그가 남은 망치의 건너편에 서서 그쪽을 보고 있는가. x는 맞는 자리
const across = (e, x) => p.facing === -e.dir && (p.x - x) * e.dir > 0 && Math.abs(e.x - x) < n.strike.reach;

// ---------- 큰 무기 ----------
// 지금 누르면 망치가 닿기까지 걸리는 틱. 무기의 박자를 라그가 든 망치에 맞춘다.
function lead() {
  const rows = SWINGS[p.maul ? 'maul' : p.hammers[p.active]] || SWINGS.blade, row = rows[Math.min(p.attack ? 0 : p.combo || 0, rows.length - 1)];
  return row.lift + row.fall;
}
// 딱, 딱, 쾅. 두 번째 딱에 누르면 맞부딪친다. 0 대검 1 랜스 2 태도 3 닻 해머
// both 남긴 망치와 앞뒤로 / clash 받아침 / hit 맞음 / miss 비켜남
function* strike(w, o = {}) {
  const s = n.strike, h = w === 3 ? blue : red, up = s.raise[w], first = !(h.busy && h.sheet === 'arms' && h.z === 'near');
  take(h);
  const aim = () => {
    if (o.at) return o.at;
    const e = o.echo && m.echo;
    return clamp(p.x + (e ? Math.sign(e.x - p.x) || p.facing : p.facing) * (e ? 26 : 22), 40, W - 40);
  };
  if (first) {
    sfx('last_arm');
    if (h.z === 'far') put(h, 'hand', 5);
    const y0 = h.y;
    yield* wait(8, t => { h.y = y0 - (t + 1) * (t + 1) * 6; });
    Object.assign(h, { z: 'near', x: aim(), y: F - 380 });
  }
  h.k = 1; h.dir = o.dir || 1; put(h, 'arms', w * 4);
  const T = Math.max(first ? 20 : 12, tell(o.tell ?? s.tell[w])), y0 = h.y;
  const follow = v => { h.x += clamp((aim() - h.x) * .3, -v, v); h.shade = { x: h.x, w: s.wide[w] * 2 + 24 }; };
  yield* wait(T, t => { follow(first ? 12 : 9); h.y = mix(y0, F - up, easeOut((t + 1) / Math.min(T, 18))) + Math.sin(m.t * .12) * 2; });
  if (o.fake) {
    // 내려오다 만다. 딱 소리가 나지 않는다
    line('fake'); put(h, 'arms', w * 4 + 1); sfx('swing_heavy', .4);
    yield* wait(5, () => { h.y += 5; });
    put(h, 'arms', w * 4);
    yield* wait(tell(s.fake), () => { follow(7); h.y += (F - up - h.y) * .12; });
  }
  const L = lead(), X = clamp(h.x, 40, W - 40), y1 = h.y, early = s.early[m.act], late = s.late[m.act], e = o.echo ? m.echo : null;
  let out = 'miss', down = false, fell = null;
  h.x = X;
  for (let t = -2 * L; t <= late + 1; t++) {
    if (t === -2 * L || t === -L) { sfx('clock_tick', t === -L ? 1 : .8); if (e && m.echo === e) e.tick = t === -L ? 4 : 3; }
    if (t < 0) h.y = t < -5 ? y1 - ((t + 2 * L) % L < 4 ? 8 : 0) : mix(y1, F, Math.pow((t + 6) / 6, 2));
    if (t === -5) { put(h, 'arms', w * 4 + 1); sfx('swing_heavy', .8); }
    if (t === 0) {
      down = true; h.y = F; h.shade = null; put(h, 'arms', w * 4 + 2);
      sfx('last_slam', w === 2 ? .7 : 1); kick(1.3, 1, h.dir); dust(X, true); mark(0, X, F);
      if (e && m.echo === e) fell = fall();
    }
    const now = t >= -early && t <= late && swing();
    if (now && overlap(now, box(X, 92, 134))) { out = 'clash'; break; }
    if (t > late && Math.abs(p.x - X) < s.wide[w] && low(74) && hurt(s.dmg[w], X, (Math.sign(p.x - X) || 1) * 8)) out = 'hit';
    yield;
  }
  if (out === 'clash') {
    const side = p.facing, level = p.attack?.level || 0;
    if (!fell && e && m.echo === e) fell = fall();
    const pair = !!fell && across(fell, X);
    h.shade = null; h.y = F; put(h, 'arms', w * 4 + 3); h.shake = 2; m.clashSide = side; look(6, 26);
    sfx('clash_hit'); kick(1.3, .4, side); stop(pair ? 13 : 9);
    fx('fx_b', 0, 8, X, F - 42, side, { art: 'sea', ground: false, fps: 20, k: .6 });
    if (pair) pinned(X, F - 54);
    if (!o.alone && (!pair || o.chain)) leave(level);
    p.attack = null; p.recoil = { t: 12, lock: 0, dir: -side, push: 0 }; p.invuln = Math.max(p.invuln, 14);
    chip(pair ? n.both : n.clash, X, F - 60);
    yield* safe();
    yield* wait(12, t => { h.y = F - easeOut((t + 1) / 12) * (up + 12); h.x += side * 2.6 * (1 - t / 12); });
    h.shake = 0;
    return pair ? 'both' : 'clash';
  }
  if (fell && Math.abs(fell.x - X) < s.reach) { chip(n.solo, X, F - 60); yield* safe(); }
  // 바닥에 박힌 무기를 뽑는 동안은 두들길 수 있다
  gap(h, 104, 112);
  yield* wait(out === 'hit' ? Math.round(s.stuck * .6) : s.stuck, t => { h.shake = t % 16 < 5 ? 1.5 : 0; });
  h.open = null; h.shake = 0;
  return out;
}

// ---------- 줄다리기 ----------
// 작살이 망치에 감긴다. Z로 버티고, 손가락이 둘 다 바닥에서 뜨는 동안 놓으면 손이 날아간다.
// win / early 너무 일찍 놓음 / late 너무 오래 버팀. soft면 일찍 놓았을 때 다치지 않는다.
function* tug(h, o = {}) {
  const g = n.tug, side = o.side || (p.x < W / 2 ? 1 : -1), at = clamp(p.x + side * 200, 90, W - 90);
  take(h);
  yield* reach(h, 'hand', 15, at, F, o.quick ? 8 : 13);
  h.dir = 1; h.k = 1; sfx('last_step');
  const spear = prop('prop_a', 0, { art: 'sea', x: at - side * 34, y: F - 26, dir: -side, k: .7 });
  sfx('sea_harpoon');
  yield* wait(9, t => { spear.x = mix(at - side * 34, p.x + side * 16, (t + 1) / 9); spear.y = mix(F - 26, p.y - 14, (t + 1) / 9); });
  drop(spear); line('tug');
  m.tug = { kind: 'last' }; m.grit = true; m.rope = { hand: h, state: 0 };
  Object.assign(p, { attack: null, cast: null, plunge: false, charge: 0, charged: 0, attackBuf: 0, vx: 0, dash: 0, facing: side });
  sfx('sea_reel'); sfx('grit_push', .6); kick(.6, .2, side); look(side > 0 ? 2 : 1, 60);
  let slack = 0, out = 'early';
  const drag = t => { p.facing = side; p.x = clamp(p.x + side * g.drag, 24, W - 24); h.shake = t % 6 < 3 ? 1 : 0; if (t % 20 === 0) sfx('sea_reel', .5); };
  // 정해진 동안 버틴다. 손을 놓으면 false
  function* hold(T, cell, state) {
    h.cell = cell; m.rope.state = state;
    for (let t = 0; t < T; t++) {
      if (m.keys.attack) slack = 0; else if (++slack > g.slack) return false;
      drag(t);
      yield;
    }
    return true;
  }
  const held = yield* wait(g.grace, t => { drag(t); return !!m.keys.attack; });
  const T = span(g.pull[m.act]), fakes = m.act > 1 && rng() < .4 ? 2 : 1;
  let ok = held && (yield* hold(Math.round(T * .55), 15, 0));
  for (let i = 0; ok && i < fakes; i++) {
    sfx('sea_strain', .5); chat(2);                 // 손가락 하나는 아직 바닥에 있다
    ok = yield* hold(g.fake[m.act], 16, 1);
    if (ok) ok = yield* hold(Math.round(T * .45 / fakes), 15, 0);
  }
  if (ok) {
    h.cell = 17; m.rope.state = 1; sfx('sea_strain'); kick(.4, .4, side); out = 'late';
    for (let t = 0, open = Math.round(g.open[m.act] * (o.hard ? .8 : 1)); t < open; t++) {
      h.y = F - Math.sin(Math.min(1, t / 8) * Math.PI / 2) * 10;
      if (!m.keys.attack) { out = 'win'; break; }
      drag(t);
      yield;
    }
  }
  m.tug = null; m.grit = false; m.rope = null; h.shake = 0;
  if (out === 'win') {
    sfx('grit_win', .9); sfx('sea_brass', .6); kick(1, .5, side); stop(5);
    chip(n.hold, h.x, F - 80);
    yield* safe();
    // 힘이 빠진 손이 뒤로 나동그라진다
    const y0 = F - 66; put(h, 'hand', 24); h.y = y0;
    yield* wait(12, t => { const u = (t + 1) / 12; h.x = clamp(h.x + side * 5 * (1 - u), 60, W - 60); h.y = y0 - Math.sin(u * Math.PI) * 40; });
    return out;
  }
  sfx('sea_strain', .8); h.y = F;
  if (!o.soft || out === 'late') hurt(g.dmg, p.x - side * 30, side * 9);
  return out;
}

// ---------- 목욕 의자, 물결, 송풍구 ----------
// 의자가 dir 쪽으로 미끄러져 온다. 치면 친 쪽 벽에 박힌다. wall 박힘 / hit 맞음 / gone 지나감
function* seat(h, dir, o = {}) {
  const from = o.quick ? dir > 0 ? 30 : W - 30 : dir > 0 ? 104 : W - 104;
  if (!o.quick) {
    const [ox, oy] = h.side === RED ? [64, 0] : [-83, -25];       // 손에서 의자까지
    yield* reach(h, 'hand2', 13, from - ox, F + oy, 14);
    sfx('bath_stool', .6);
  }
  const q = prop('prop_a', 0, { art: 'bath', x: from, y: F, dir, low: true, stay: true });
  if (!o.quick) put(h, 'hand2', 12);
  yield* wait(o.quick ? 6 : tell(24), t => { q.shake = true; if (!o.quick && t > 4) h.y -= t * 1.4; });
  if (h.busy && !o.keep) free(h);
  q.shake = false; q.vx = dir * n.stool.v[m.act]; sfx('bath_stool');
  let out = 'gone';
  for (let t = 0; t < 170 && q.x > -50 && q.x < W + 50; t++) {
    const s = struck(q, box(q.x, 58, 46));
    if (s) { out = 'wall'; q.vx = s.dir * n.stool.fly; q.dir = s.dir; q.cell = 1; o.hit?.(q.x); break; }
    if (out === 'gone' && overlap(box(q.x, 44, 34), ragBox()) && hurt(n.stool.dmg, q.x - dir * 20, dir * 10)) out = 'hit';
    if (t % 7 === 0) dust(q.x - dir * 18);
    yield;
  }
  if (out !== 'wall') { drop(q); return out; }
  sfx('bath_stool'); sfx('clash_hit', .6); stop(5); kick(.9, .3, q.dir); line('stool'); chat(3);
  const wall = q.dir > 0 ? W - 20 : 20;
  while (Math.abs(wall - q.x) > n.stool.fly) { o.pass?.(q.x); yield; }
  Object.assign(q, { x: wall, vx: 0, cell: 2, y: F - 6 }); o.pass?.(q.x);
  sfx('sea_anchor', .6); kick(1, .4, q.dir); fx('fx_a', 8, 8, wall - q.dir * 10, F, -q.dir, { art: 'sea', k: .8 });
  m.seat = q;
  return out;
}
const ripple = (x, dir, life = 150) => {
  sfx('bath_bucket');
  prop('fx_a', 8, { art: 'bath', n: 3, from: 9, fps: 10, x, dir, vx: dir * n.wave.v, hurt: n.wave.dmg, w: 58, h: 26, shove: dir * 7, life });
};
function vent(x) {
  const o = G.addGear('vent', clamp(x, 60, W - 60));
  o.state = 'open'; o.t = 0; sfx('air_rig'); dust(o.x);
  return o;
}

// ---------- 날개 단 손 ----------
// 낮게 날아와 지나간다. 손등을 밟으면 미끄러졌다가 라그 밑으로 되돌아오고, 한 번 더 밟으면 떨어진다. 밟은 횟수를 돌려준다.
function* flight(h, dir, o = {}) {
  const g = n.wing, y = F - g.y;
  const turn = d => { dir = d; h.dir = h.side === RED ? d : -d; };
  const flap = () => put(h, 'hand2', h.side === RED && m.t >> 3 & 1 ? 16 : 15);
  const touch = () => { if (!p.plunge && m.t - h.stompAt > 16 && overlap(ragBox(), box(h.x, 108, 46, h.y + 44))) hurt(g.dmg, h.x - dir * 20, dir * 8); };
  Object.assign(h, { z: 'near', stomps: 0, stompAt: -99, k: 1 });
  turn(dir); sfx('air_wing');
  h.open = { kind: 'wing', w: 128, h: 58, fly: true, dy: 24, hit: i => { if (!i.plunge) return; h.stomps++; h.stompAt = m.t; return n.stomp; } };
  const bounced = i => { m.lift = g.lift[i]; sfx('air_bounce'); stop(6 + i * 3); kick(.9 + i * .4, 1, dir); fx('fx_b', 0, 8, h.x, h.y - 24, 1, { art: 'air', ground: false, fps: 20, k: .7 }); };
  for (let legs = 0; !h.stomps;) {
    h.x += dir * g.v[m.act]; h.y += (y - h.y) * .14; flap(); touch(); o.each?.();
    if (dir > 0 ? h.x > W + 100 : h.x < -100) { if (++legs >= (o.legs || 2)) { h.open = null; return 0; } turn(-dir); sfx('air_wing', .7); }
    yield;
  }
  bounced(0); put(h, 'hand2', 17);
  yield* wait(20, t => { h.x = clamp(h.x + dir * 7 * (1 - t / 20), 30, W - 30); h.y = y + 10 * Math.sin(t / 20 * Math.PI); });
  turn(Math.sign(p.x - h.x) || -dir); sfx('air_wing', .7);
  for (let t = 0; t < g.wait && h.stomps < 2; t++) {
    flap(); h.x += clamp((p.x + p.vx * 6 - h.x) * .2, -g.back[m.act], g.back[m.act]); h.y += (y - h.y) * .2;
    if (Math.abs(p.x - h.x) > 6) turn(Math.sign(p.x - h.x));
    if (p.onGround && t > 3) break;
    o.each?.();
    yield;
  }
  h.open = null;
  if (h.stomps >= 2) {
    bounced(1); line('again'); put(h, 'hand2', 18);
    const y0 = h.y, x1 = o.land ? val(o.land) : clamp(h.x + (h.x < p.x ? -1 : 1) * 70, 90, W - 90), x0 = h.x;
    yield* wait(14, t => { const u = (t + 1) / 14; h.x = mix(x0, x1, u); h.y = mix(y0, F - 58, u * u); });
    sfx('air_deck'); sfx('last_slam', .8); kick(1.5, 1, dir); dust(h.x, true); fx('fx_b', 8, 8, h.x, F, 1, { art: 'air', k: .9 });
    return 2;
  }
  // 라그의 발이 먼저 닿았다. 손이 그 위로 내려앉으며 물을 양쪽으로 민다
  h.dir = 1; put(h, 'hand2', 19);
  const y0 = h.y + 60;
  yield* wait(18, t => { h.x += clamp((p.x - h.x) * .16, -4, 4); h.y = y0 - easeOut((t + 1) / 18) * 70; h.shade = { x: h.x, w: 150 }; });
  const y1 = h.y;
  yield* wait(g.land, t => { h.y = mix(y1, F, Math.pow((t + 1) / g.land, 2)); });
  h.y = F; h.shade = null; sfx('last_slam'); kick(1.4, 1); dust(h.x, true); mark(0, h.x, F);
  if (Math.abs(p.x - h.x) < 70 && low(60)) hurt(g.dmg, h.x, (Math.sign(p.x - h.x) || 1) * 8);
  ripple(h.x + 40, 1, 90); ripple(h.x - 40, -1, 90);
  gap(h, 150, 100);
  yield* wait(44, t => { h.shake = t % 20 < 5 ? 1 : 0; });
  h.open = null; h.shake = 0;
  return 1;
}

// ---------- 사진 ----------
// 셔터가 닫힐 때 라그가 하던 일. 0 달리기 1 뛰기 2 대시 3 휘두르기, 멈췄으면 -1
function motion() {
  const a = p.attack;
  if (p.dash > 0) return 2;
  if (a && !a.holding && !(a.landed && p.landAt !== G.frame && a.t > a.def.wind + 6)) return 3;
  if (!p.onGround || p.plunge) return 1;
  return m.pace > n.photo.still ? 0 : -1;
}
// 움직이다 찍히면 은빛 라그가 사진에서 튀어나온다
function silver(row, x) {
  const g = n.photo;
  prop('prop_b', 7, { art: 'photo', x, y: F - 34, k: .9, life: g.echoWarn + 8 });
  sfx('photo_print'); line('photo');
  const dir = Math.sign(p.x - x) || 1, far = Math.max(120, Math.abs(p.x - x)), air = far / g.echoV;
  prop('fx_a', row * 4, { art: 'photo', x, y: F, dir, still: g.echoWarn, hurt: g.dmg, w: row === 3 ? 62 : 40, h: 46, from: row * 4, n: 3, once: true, fps: 60 / Math.max(8, air / 3),
    vx: dir * g.echoV, vy: row === 1 ? -air * .18 : 0, g: row === 1 ? .36 : 0, life: air + 16, shove: dir * 7, ghost: true });
}
// 네모 틀이 좁아지고 찰칵. 사진기를 든 손은 라그가 보는 쪽(또는 o.x)에 떠 있다가 셔터와 함께 멈춘다.
function* shoot(h, ticks, o = {}) {
  const goal = () => o.x ?? clamp(p.x + p.facing * 84, 24, W - 24);
  yield* reach(h, 'arms', 16, goal, 128, 14);
  h.k = 1; h.dir = 1; look(5, ticks); sfx('photo_bellows', .6); sfx('photo_bulb', .5);
  m.finder = { k: 0, at: m.t };
  yield* wait(ticks, (t, u) => {
    m.finder.k = u; m.quiet = t > ticks - 18;
    h.x += clamp((goal() - h.x) * .2, -9, 9); h.y = mix(128, F - 146, easeIO(u * 1.5 - .4));
    h.shade = { x: h.x, w: 120 };
    if (t === ticks - 36 || t === ticks - 18) sfx('clock_tick', .7);
    o.each?.(t, ticks);
  });
  m.quiet = false; h.shade = null;
  const row = motion();
  put(h, 'arms', row < 0 ? 18 : 17); sfx('photo_shutter'); kick(.3, .3); stop(3);
  m.finder = { k: 1, at: m.t, done: true, bad: row >= 0 };
  if (row >= 0) silver(row, clamp(p.x + away() * 210, 40, W - 40)); else chat(6);
  return row;
}
// 대신 찍힌 손이 굳었다. 모아친 단계를 돌려준다(0은 못 침). sync면 남긴 망치와 같은 박에 쳐야 한다.
function* frozen(h, o = {}) {
  const g = n.photo, X = h.x, T = g.frozen[m.act];
  let hitAt = -1, fell = -1, e = o.sync ? m.echo : null, side = false;
  put(h, 'arms', 18); sfx('sea_brass', .5); look(6, 60);
  h.broke = 0; h.tapped = false;
  h.open = { kind: 'frozen', w: 140, h: 130, hit: i => {
    if (i.echo) return 0;
    if (i.level) { h.broke = i.level; h.open = null; return n.smash[i.level]; }
    if (h.tapped) return;
    h.tapped = true; return n.smash[0];
  } };
  for (let t = 0; t < T; t++) {
    h.y += (F - 140 - h.y) * .3; h.shake = T - t < 18 ? 1 : 0;
    if (e) {
      if (t === g.sync - 36) { e.tick = 3; sfx('clock_tick'); }
      if (t === g.sync - 18) { e.tick = 4; sfx('clock_tick'); }
      if (t === g.sync) { fall(); fell = t; side = Math.abs(e.x - X) < n.strike.reach; }
    }
    if (h.broke && hitAt < 0) { hitAt = t; sfx('hit_heavy', .8); fx('fx_b', 0, 8, X, F - 60, p.facing, { art: 'sea', ground: false, fps: 20, k: .6 }); }
    if (hitAt >= 0 && (!e || fell >= 0 || t - hitAt > g.near)) {
      const pair = e && fell >= 0 && side && Math.abs(hitAt - fell) <= g.near && (p.x - X) * e.dir > 0;
      if (pair) { pinned(X, F - 70); stop(12); }
      if (e && fell < 0) fall();
      h.shake = 0; put(h, 'arms', 19); sfx('photo_lens');
      return { level: h.broke, pair: !!pair };
    }
    yield;
  }
  if (m.echo) fall();
  h.open = null; h.shake = 0;
  return { level: 0, pair: false };
}

// ---------- 비누 ----------
const wet = x => { const f = m.floor; return !!f && f.on && x < f.to && !f.dry.some(([a, z]) => x > a && x < z); };
// 붉은 손이 바닥을 닦는다. 때수건이 지나가지 않은 자리만 마른 채로 남는다.
function* scrub(h, dry) {
  yield* reach(h, 'hand', 8, 30, F + 2, 12);
  h.k = .72;
  m.floor = { on: true, to: 0, dry: [dry], at: m.t };
  const cloth = prop('prop_b', 4, { art: 'bath', x: 30, y: F, low: true, stay: true });
  yield* wait(60, (t, u) => {
    h.x = mix(30, W + 60, u) + Math.sin(t * .9) * 12; cloth.x = h.x; cloth.cell = 4 + (t >> 2 & 1); m.floor.to = h.x;
    if (t % 9 === 0) sfx(t % 18 ? 'bath_rub' : 'bath_towel', .6);
  });
  drop(cloth); m.floor.to = W + 80;
  free(h);
}

// ---------- 두 방울 ----------
// 양옆에서 다가와 한가운데서 잠깐 겹쳤다가 엇갈려 지나간다. 겹친 동안 모아친 망치 한 번이면 둘 다 울린다.
function* twin() {
  const c = clamp(p.x, 210, W - 210), T = n.twinFor, from = hands.map(h => h.x);
  let got = false;
  for (const h of hands) {
    take(h); Object.assign(h, { z: 'near', dir: 1, k: 1, gag: 'cheek' }); put(h, 'hand', 18);
    h.open = { kind: 'bell', w: 88, h: 88, hit: i => {
      const o = other(h);
      if (i.echo || !i.level || !o.open || Math.abs(o.x - h.x) > 40) return toll(h, i);
      o.rung = i; o.open = null; h.gag = o.gag = 'both'; line('twin');
      return toll(h, i, n.twin);
    } };
  }
  sfx('last_both'); look(6, T); chat(8);
  for (let t = 0; t < T && hands.some(h => h.open || h.rung && !h.run); t++) {
    const u = t / T, apart = u < .36 ? 124 * (1 - easeIO(u / .36)) : u < .64 ? 0 : -124 * easeIO((u - .64) / .36);
    for (const h of hands) {
      if (!h.busy) continue;                         // 얼굴의 사고까지 먼저 끝난 손
      if (h.rung) { got = true; if (!h.run) h.run = tumble(h); continue; }
      const x = c + (h.side === RED ? -apart : apart), e = Math.min(1, (t + 1) / 14);
      h.x = mix(from[h.side], x, e); h.y = F - 62; h.cell = t < 6 ? 18 : t < 14 ? 19 : 20 + (t >> 3 & 1);
      if (t % 24 === 12) sfx(BELL[h.side], .4);
    }
    yield;
  }
  for (const h of hands) if (h.busy && !h.run) {
    h.open = null;
    if (h.rung) { got = true; h.run = tumble(h); } else put(h, 'hand', 23);
  }
  yield* wait(got ? n.breath[m.act] + 30 : 14);
  for (const h of hands) if (!h.run) free(h);
}

// ---------- 닻 ----------
// 날개 단 손이 닻을 끌고 바닥을 훑는다. 뛰어넘는다.
function* haul(h, dir) {
  const g = n.anchor, q = prop('prop_a', 1, { art: 'sea', x: h.x - dir * 20, y: F, dir, k: .85, hurt: g.dmg, w: 54, h: 34, shove: dir * 9, low: true, stay: true });
  m.chain = { hand: h, to: q };
  while (dir > 0 ? h.x < W - 86 : h.x > 86) {
    h.x += dir * g.v[m.act]; h.y = F - 176 + Math.sin(m.t * .16) * 4; put(h, 'hand2', m.t >> 3 & 1 ? 16 : 15);
    q.x = h.x - dir * 36; q.cell = 1 + (m.t >> 3 & 1);
    if (m.t % 9 === 0) dust(q.x - dir * 14);
    if (m.t % 22 === 0) sfx('sea_anchor', .3);
    yield;
  }
  m.chain = null; q.hurt = 0; q.life = 16;
}

// ---------- 기술 아홉과 이어지는 공연 셋 ----------
const near = { poke: () => p.x < W / 2 ? red : blue, sweep: () => p.x < W / 2 ? blue : red, flick: () => p.x < W / 2 ? blue : red, walk: () => p.x > W / 2 ? red : blue, pinch: () => p.x < W / 2 ? red : blue };
function* plain(name) { const h = take(near[name]()); yield* basic[name](h); free(h); }
const handOf = w => w === 3 ? blue : red;
const spare = () => red.run ? blue : red;             // 얼굴에 박혀 있지 않은 손
const mop = () => { if (m.floor) Object.assign(m.floor, { on: false, at: m.t }); };
const moves = {
  *poke() { yield* plain('poke'); }, *sweep() { yield* plain('sweep'); }, *flick() { yield* plain('flick'); }, *walk() { yield* plain('walk'); }, *pinch() { yield* plain('pinch'); },

  // ① 한 번 더 쳐 봐. 받아친 자리에 망치가 남는다. 그 건너편에서 다음 무기를 받아치면 앞뒤로 맞는다.
  *again() {
    const [w1, w2] = m.opt.w || [0, 0], h = handOf(w2);
    tip('again'); line(w1 ? 'swap' : 'first');
    let got = yield* strike(w1);
    if (handOf(w1) !== h) free(handOf(w1));
    if (m.opt.off && m.echo) swift(other(h), m.opt.off, true);
    for (let i = 0; i < 3 && got !== 'both'; i++) got = yield* strike(w2, { echo: true, dir: i & 1 ? 1 : -1 });
    done('again', got === 'both');
    if (got === 'both') { yield* ring(h, 'helmet'); return; }
    fall(); free(h);
  },

  // ② 자리 좀 당겨 줘. 의자를 쳐서 벽에 박고, 줄을 버티다 놓는다.
  *stool() {
    tip('stool');
    const dir = m.turn.stool = -m.turn.stool, from = take(dir > 0 ? red : blue), h = other(from), got = yield* seat(from, dir);
    // 반대 손이 바닥을 쓸고 간 다음에 줄이 감긴다
    if (m.opt.off) { swift(from, m.opt.off, true); yield* wait(190, () => !from.run || !!from.open); }
    const side = got === 'wall' ? -m.seat.dir : away(), out = yield* tug(h, { side, hard: got !== 'wall', soft: got === 'wall' });
    done('stool', out === 'win');
    if (out === 'win') {
      if (!m.chained) unseat();
      yield* ring(h, 'nose', { x: p.x + side * 150 });
      return;
    }
    free(h);
    if (got !== 'wall') return;
    // 의자가 벽에서 빠져 한 번 더 미끄러진다
    const back = -m.seat.dir; unseat();
    if ((yield* seat(from, back, { quick: true, keep: true })) === 'wall') unseat();
  },

  // ③ 여기서 이륙합니다. 바람을 타고 손등을 두 번 밟는다.
  *fly() {
    tip('fly');
    const dir = m.turn.fly = -m.turn.fly, h = take(red), T = tell(54);
    look(dir > 0 ? 1 : 2, 40);
    yield* reach(h, 'hand2', 15, dir > 0 ? 66 : W - 66, F - 170, 14, dir);
    vent(dir > 0 ? 250 : 390);
    yield* wait(T, t => {
      put(h, 'hand2', m.t >> 3 & 1 ? 16 : 15); h.y = F - 170 + Math.sin(t * .16) * 5;
      if (t === 20) vent(dir > 0 ? 430 : 210);
      if (t === T - 24) ripple(dir > 0 ? -24 : W + 24, dir, 190);
    });
    if (m.opt.off) swift(blue, m.opt.off, true);
    const got = yield* flight(h, dir);
    done('fly', got === 2);
    if (got !== 2) { free(h); return; }
    if (m.chained) m.plate = prop('tool', 18, { art: 'last', x: h.x, y: F + 3, k: .42, low: true, stay: true });
    yield* ring(h, 'chin');
  },

  // ④ 내 망치 돌려줘. 줄을 놓자마자 날아오는 무기를 받아친다.
  *hammer(w = m.opt.w ?? 3) {
    tip('hammer');
    const h = take(handOf(w)), side = away();
    yield* reach(h, 'arms', w * 4, clamp(p.x + side * 190, 100, W - 100), F - 110, 14, side);
    look(3, 40); if (w !== 3) line('swap');
    yield* wait(tell(30), t => { h.y = F - 110 + Math.sin(t * .34) * 7; });
    if ((yield* tug(h, { side })) !== 'win') { done('hammer', false); free(h); return; }
    const got = yield* strike(w, { tell: 20, dir: side, alone: true });
    done('hammer', got === 'clash');
    if (got !== 'clash') { free(h); return; }
    if (m.chained) {
      const s = m.clashSide;
      m.stuck = prop('tool', 19, { art: 'last', x: s > 0 ? W - 22 : 22, y: F - 4, dir: -s, k: .44, low: true, stay: true }); m.stuck.spot = s > 0 ? W - 76 : 76;
      sfx('sea_anchor', .7); kick(1, .3, s); fx('fx_a', 8, 8, s > 0 ? W - 30 : 30, F, -s, { art: 'sea', k: .8 });
    }
    yield* ring(h, 'cheek');
  },

  // ⑤ 가만히 좀 있어. 비누 바닥에서 마른 자리를 찾아 멈춘다.
  *still() {
    tip('still');
    const kept = m.chained && m.seat;
    let dry;
    if (kept) { line('dry'); dry = m.seat.dir > 0 ? [W - 136, W + 60] : [-60, 136]; }
    else { const x = [124, 516, 320][m.turn.dry++ % 3]; dry = [x - 42, x + 42]; }
    yield* scrub(take(spare()), dry);
    line('soap');
    if (!kept) {
      // 의자가 지나간다. 치면 의자가 비누를 밀고 간 자리가 마른다
      let lane = null;
      m.also.push(seat(red, p.x < W / 2 ? -1 : 1, { quick: true, keep: true, hit: x => { lane = [x - 24, x + 24]; m.floor?.dry.push(lane); }, pass: x => { lane[0] = Math.min(lane[0], x - 24); lane[1] = Math.max(lane[1], x + 24); } }));
    }
    if (m.opt.off) swift(red, m.opt.off, true);
    const row = yield* shoot(take(blue), n.photo.focus[m.act] + (m.opt.off ? 46 : 0) + (kept ? 0 : 24));
    if (row >= 0) { done('still', false); mop(); free(blue); yield* wait(34); return; }
    const got = yield* frozen(blue);
    mop(); done('still', got.level > 0);
    if (got.level) yield* ring(blue, 'photo'); else free(blue);
  },

  // ⑥ 먼저 찍힌 쪽. 거울 밑에 망치를 남기고, 건너편에 멈춰 있다가 함께 친다.
  *mirror() {
    tip('mirror');
    const plate = m.plate, X = plate ? clamp(plate.x, 110, W - 110) : stage(p.x + away() * 120, 150), h = take(spare());
    if (plate) line('plate');
    yield* reach(h, 'hand', 14, X, F - 92, 14);
    const glass = prop('mirror', 0, { art: 'photo', x: X, y: F + 2, low: true, stay: true }), pin = prop('tool', 22, { art: 'last', x: X + 8, y: F + 1, k: .3, low: true, stay: true });
    sfx('photo_bellows'); sfx('last_poke', .7); dust(X); free(h);
    take(blue); put(blue, 'arms', 16);
    const x0 = blue.x, y0 = blue.z === 'far' ? blue.y : 120;
    blue.z = 'far';
    let s = null;
    yield* wait(plate ? 150 : 124, t => {
      const e = easeOut((t + 1) / 18);
      blue.x = mix(x0, X, e); blue.y = mix(y0, 206, e); glass.cell = Math.abs(p.x - X) < 66 ? 3 : 0;
      if (t % 36 === 18) sfx('clock_tick', .5);
      s = struck(glass, box(X, 88, 92));
      return !!s;
    });
    pin.life = 1;
    let e = null;
    if (s) { e = leave(s.level); Object.assign(glass, { cell: 2, vx: s.dir * 9, life: 26 }); sfx('photo_lens'); stop(4); kick(.6, .2, s.dir); } else glass.life = 14;
    if (plate) { plate.life = 20; m.plate = null; }
    if (m.opt.off) swift(red, m.opt.off, true);
    const row = yield* shoot(blue, n.photo.focus[m.act] + (m.opt.off ? 48 : 0) + (plate && e ? 34 : 0), { x: e ? clamp(e.x + e.dir * 34, 60, W - 60) : undefined });
    if (row >= 0) { fall(); done('mirror', false); free(blue); yield* wait(34); return; }
    const got = yield* frozen(blue, { sync: !!e });
    done('mirror', got.pair);
    if (got.pair) yield* ring(blue, 'brow'); else free(blue);
  },

  // ⑦ 닻을 올려라. 닻을 뛰어넘고, 줄을 놓고, 바람을 타고 두 번 밟는다.
  *anchor() {
    tip('anchor');
    const dir = m.turn.anchor = -m.turn.anchor, h = take(red);
    yield* reach(h, 'hand2', 15, dir > 0 ? 64 : W - 64, F - 176, 14, dir);
    yield* wait(tell(46), t => {
      put(h, 'hand2', m.t >> 3 & 1 ? 16 : 15); h.y = F - 176 + (t > 16 && t < 34 ? Math.sin((t - 16) / 18 * Math.PI) * 30 : 0);
      if (t === 16) { sfx('sea_anchor', .7); sfx('sea_strain', .5); kick(.6, .5); look(6, 30); }
    });
    yield* haul(h, dir);
    const out = yield* tug(h, { side: dir, soft: true });
    take(h); h.dir = -dir; put(h, 'hand2', 15); sfx('air_wing');
    const y0 = h.y, x0 = h.x, x1 = dir > 0 ? W - 60 : 60;
    if (out === 'win') vent(p.x);
    yield* wait(18, t => { const u = easeOut((t + 1) / 18); h.x = mix(x0, x1, u); h.y = mix(y0, F - 176, u); });
    if (out !== 'win') { done('anchor', false); yield* haul(h, -dir); free(h); return; }
    let sent = !m.opt.off;
    const got = yield* flight(h, -dir, { each: () => { if (!sent && !p.onGround) { sent = true; swift(blue, m.opt.off, true); } } });
    done('anchor', got === 2);
    if (got === 2) yield* ring(h, 'rope'); else free(h);
  },

  // ⑧ 오늘 안에 다섯 번. 별 다섯이 차면 부적이 떨어진다.
  *five() {
    tip('five');
    const stuck = m.stuck, X = stuck?.spot;
    m.stuck = null; m.stars = { n: 0, at: m.t, tag: true };
    look(4, 50); sfx('sea_brass', .5); sfx('last_hinge', .6);
    if (stuck) {
      // 벽에 박힌 무기를 뽑는 동안, 그 자리에 먼저 망치를 남겨 둘 수 있다
      line('pull'); take(red);
      yield* reach(red, 'hand', 14, X, F - 96, 16);
      yield* wait(96, t => { red.shake = t % 24 > 12 ? 1 : 0; if (t % 24 === 12) sfx('sea_strain', .5); if (!m.echo && struck(stuck, box(X, 130, 100))) { leave(); sfx('clash_hit', .5); } });
      drop(stuck);
    } else yield* wait(tell(46));
    const plan = [[0, { echo: !!stuck, at: X, tell: stuck ? 16 : 40 }], [2, { echo: true }], [1, { echo: true, fake: true }], [0, { echo: true, tell: 16 }]];
    for (let i = 0; i < plan.length && m.stars.n < 5; i++) {
      const got = yield* strike(plan[i][0], { ...plan[i][1], dir: i & 1 ? -1 : 1, chain: true });
      if (got === 'both' || got === 'clash') { m.stars.n = Math.min(5, m.stars.n + (got === 'both' ? 2 : 1)); m.stars.at = m.t; sfx('sea_brass', .8); }
    }
    fall(); free(red);
    if (m.stars.n < 5) { done('five', false); yield* wait(16); m.stars = null; return; }
    // 떨어지는 부적을 쳐서 사진기를 든 손에 붙인다
    m.stars.tag = false; sfx('clock_both', .8); take(blue); look(6, 40);
    const tag = prop('tool', 0, { art: 'last', x: stage(p.x + p.facing * 70), y: 96, vy: 2.4, k: .34, stay: true });
    let hit = null;
    yield* wait(160, t => {
      if (tag.y >= F - 8) Object.assign(tag, { y: F - 8, vy: 0 }); else tag.x += Math.sin(t * .13) * 1.2;
      hit = struck(tag, box(tag.x, 84, 90, tag.y + 6));
      return !!hit;
    });
    if (!hit) { tag.life = 14; done('five', false); m.stars = null; free(blue); return; }
    sfx('clash_hit', .7); stop(5); tag.vy = 0;
    const x0 = tag.x, y0 = tag.y, bx = clamp(p.x + p.facing * 84, 24, W - 24);
    yield* reach(blue, 'arms', 16, bx, 128, 12);
    yield* wait(10, t => { const u = (t + 1) / 10; tag.x = mix(x0, bx, u); tag.y = mix(y0, 170, u); });
    drop(tag); blue.tag = true; sfx('last_poke'); blue.shake = 0;
    const row = yield* shoot(blue, n.photo.focus[m.act] + 14);
    m.stars = null;
    if (row >= 0) { done('five', false); free(blue); yield* wait(34); return; }
    m.stillX = p.x;
    const got = yield* frozen(blue);
    done('five', got.level > 0);
    if (got.level) yield* ring(blue, 'tag'); else free(blue);
  },

  // ⑨ 앙코르. 의자, 줄, 대검, 바람, 두 번 밟기, 찰칵. 대검을 받아친 자리의 망치가 끝까지 기다린다.
  *encore() {
    tip('encore'); say(n.say.encore); chat(7);
    const dir = p.x < W / 2 ? -1 : 1, T = tell(58);
    take(red); take(blue); look(0, T); lean(6, T); crowd(2, T); sfx('last_arm');
    yield* wait(T, t => { for (const h of hands) { put(h, 'hand', 2 + (t >> 3 & 1)); h.x += ((h.side === RED ? 72 : W - 72) - h.x) * .12; h.y += (132 - h.y) * .12; } });
    free(red); free(blue);
    const s1 = yield* seat(red, dir, { quick: true, keep: true });
    const side = s1 === 'wall' ? -m.seat.dir : away(), s2 = yield* tug(blue, { side, hard: s1 !== 'wall', quick: true });
    free(blue); unseat();
    yield* strike(0, { tell: s2 === 'win' ? 22 : 10, dir: -side });
    const e = m.echo, far = p.x < W / 2 ? 1 : -1;
    vent(m.stillX ?? p.x); m.stillX = null;
    // 대검을 놓친 손이 위로 빠졌다가 날개를 달고 옆에서 들어온다
    take(red);
    yield* wait(8, t => { red.y -= 12 + t * 9; });
    Object.assign(red, { x: far > 0 ? W + 90 : -90, y: F - 130, sheet: 'hand2', cell: 15 });
    const got = yield* flight(red, -far, { land: e ? clamp(e.x + e.dir * 34, 60, W - 60) : null });
    for (const o of G.gadgets) if (o.kind === 'vent') Object.assign(o, { state: 'shut', t: 0 });
    const down = got === 2;
    if (down) { red.dir = 1; put(red, 'hand2', 17); red.y = F - 50; } else free(red);
    const row = yield* shoot(take(blue), n.photo.focus[m.act] + 26, { x: down ? red.x : undefined });
    let shot = { level: 0, pair: false };
    if (row < 0) shot = yield* frozen(blue, { sync: down && !!m.echo }); else fall();
    done('encore', shot.pair);
    if (shot.pair) { yield* twin(); return; }
    // 한 구간이라도 제대로 해냈으면 그 손의 방울 하나
    if (shot.level) { if (down) free(red); yield* ring(blue, 'cheek'); return; }
    free(blue);
    if (down) yield* ring(red, 'cheek');
  },

  // 4막: 앞 기술에서 만들어 놓은 자리를 다음 기술이 물려받는다.
  *seats() { m.chained = true; yield* this.stool(); yield* this.still(); },
  *landing() { m.chained = true; yield* this.fly(); yield* this.mirror(); },
  *train() { m.chained = true; yield* this.hammer([3, 1, 0][m.turn.train++ % 3]); yield* this.five(); },
};
function unseat() { if (m.seat) m.seat.life = 12; m.seat = null; }
// 기술이 끝나면 무대를 치운다.
function tidy() {
  if (m.echo) fall();
  for (const q of m.props) if (q.stay && q.life > 16) q.life = 16;
  for (const o of G.gadgets) if (o.kind === 'vent' && o.state === 'open') Object.assign(o, { state: 'shut', t: 0 });
  if (m.floor?.on) mop();
  Object.assign(m, { also: [], seat: null, plate: null, stuck: null, stars: null, chain: null, finder: null, quiet: false, chained: false, tip: null });
}

// ---------- 막이 바뀐다 ----------
function* shift(to) {
  for (const h of hands) free(h);
  G.gadgets = [];
  yield* wait(26);
  if (to % 2) { m.act = to; m.step = 0; }
  if (to === 1) {
    // 턱을 만지던 손이 의자 높이 장치를 건드린다
    take(red); look(8, 60);
    yield* wait(30, t => { if (red.z === 'near') red.z = 'far'; red.x += (262 - red.x) * .16; red.y += (206 - red.y) * .16; put(red, 'hand', t >> 3 & 1); });
    yield* wait(14, () => { red.x += (176 - red.x) * .22; red.y += (226 - red.y) * .22; });
    look(6, 44); sfx('last_hinge'); sfx('last_sit'); kick(1.5, 1); stop(4); lean(3, 60); change(2); chat(0);
    yield* wait(12);
    line('shift'); free(red);
  } else {
    // 자기가 앉은 의자인 줄 잊고 발받침을 들어 올린다
    take(red); take(blue);
    yield* reach(red, 'hand2', 4, 92, F + 4, 12);
    yield* reach(blue, 'hand2', 4, W - 92, F + 4, 12);
    look(7, 40);
    yield* wait(34, t => { for (const h of hands) { h.shake = 1; h.y = F + 4 - t * .2; } if (t % 12 === 0) sfx('sea_strain', .5); });
    sfx('last_hinge'); sfx('last_fold', .7); kick(1.8, 1); stop(6); lean(11, 40); look(6, 50); change(4);
    for (const h of hands) { h.shake = 0; free(h); }
    yield* wait(34);
    line('last');
  }
  yield* wait(20);
  cheer(to === 1 ? 0 : 2);
  yield* wait(64);
}

// ---------- 장면 ----------
const step = h => { if (h.run) { const run = h.run; if (run.next().done && h.run === run) free(h); } else if (!h.busy) idle(h); };
// 장면이 도는 동안에도 두 손은 제 일을 한다.
function* alive(run) { while (true) { hands.forEach(step); if (run.next().done) return; yield; } }
const rag = text => { m.say = { text, at: m.t, who: 'rag' }; };

// 등장. until의 숫자는 도입곡 last_in의 박 번호다. 열여섯째 박에 큰 컷이 꽂힌다.
function* opening(s) {
  m.drop = -300; m.back = { n: 1, was: 1, at: -999 };
  for (const h of hands) { take(h); h.y = -260; }
  // 라그가 밟은 바닥이 살짝 내려앉는다
  s.setRag('idle', 214); s.shot(214, 292, 3.2);
  yield* s.until(.8);
  sfx('last_sit'); kick(.5, .8); dust(198); dust(232);
  yield* s.until(1.8);
  // 바닥을 따라가면 커다란 경첩이 있다
  s.setRag(105, 214); s.move(470, 296, 2.8, 34);
  yield* s.until(3);
  sfx('last_hinge'); kick(.4, .6);
  yield* s.until(3.9);
  // 장갑 낀 두 손가락이 라그의 어깨를 턴다
  Object.assign(red, { z: 'near', x: 168, y: 60 }); put(red, 'hand', 14);
  s.setRag('idle', 224); s.shot(214, 238, 2.1); sfx('last_glove');
  yield* s.until(4.7, u => { red.y = mix(60, 204, easeOut(u)); });
  yield* s.until(5.5, (u, t) => { red.x = 168 + Math.sin(t * .8) * 7; if (t % 8 === 2) sfx('last_step', .5); });
  s.setRag(112, 224);
  yield* s.until(6, u => { red.y = mix(204, -200, u * u); });
  // 반대 손이 팔걸이를 잡는다. 방울 둘
  s.setRag(104, 224); s.shot(500, 206, 1.9); Object.assign(blue, { z: 'far', x: 520, y: 20 }); put(blue, 'hand', 0);
  yield* s.until(6.8, u => { blue.y = mix(20, 200, easeOut(u)); });
  sfx('last_bell_b'); kick(.5, .5);
  Object.assign(red, { z: 'far', x: 120, y: -60 }); put(red, 'hand', 0);
  s.shot(140, 200, 1.9);
  yield* s.until(7.6, u => { red.y = mix(-60, 190, easeOut(u)); });
  sfx('last_bell_r'); kick(.5, .5);
  yield* s.until(8);
  // 물러나는 화면 위로 흰 털이 내려온다. 뿔 두 개가 화면 양 끝에 닿는다
  s.shot(320, 214, 1.5); s.move(320, 180, 1, 50); look(8, 40); sfx('last_arm');
  yield* s.until(9.6, u => { m.drop = mix(-300, 0, easeOut(u)); });
  m.drop = 0; sfx('last_slam', .7); kick(1.4, 1); crowd(2, 60);
  yield* s.until(10.4);
  look(5, 60); sfx('last_scope');
  yield* s.until(12.2);
  s.move(262, 196, 1.3, 26); look(1, 90); say('잘 보여?');
  yield* s.until(12.5);
  yield* s.until(14, (u, t) => { put(red, 'hand', 2 + (t >> 3 & 1)); });
  rag('너밖에 안 보여.');
  yield* s.big(200, 320, 0, -400);
  // 자리를 권한다. 비누가 묻은 의자가 쏙 빠지고, 붙잡으려던 손목의 방울이 바닥에 부딪힌다
  s.shot(320, 180, 1); m.say = null; put(red, 'hand', 0); look(1, 60);
  Object.assign(blue, { z: 'near', x: 384, y: 20 }); put(blue, 'hand2', 13);
  yield* s.go(12, u => { blue.y = mix(20, F - 25, easeOut(u)); });
  const q = prop('prop_a', 0, { art: 'bath', x: 301, y: F, dir: -1, low: true });
  put(blue, 'hand2', 12); sfx('bath_stool', .7);
  yield* s.go(10);
  Object.assign(q, { vx: 9, cell: 1 }); sfx('bath_stool'); look(6, 26);
  yield* s.go(7, u => { blue.x = mix(384, 430, u); });
  put(blue, 'hand', 20); blue.y = F - 62; sfx('last_bell_b'); kick(.5, .8); dust(blue.x);
  yield* s.go(9);
  put(blue, 'hand', 23);
  yield* s.go(4);
  yield* punch(blue, 320, 214);
  look(11, 22);
  yield* s.go(20);
  // 두 눈만 내려와 방울을 본다. 방울을 감추고 태연히 객석을 본다
  look(3, 34); put(blue, 'hand', 26);
  yield* s.go(26);
  look(0, 40);
  yield* s.go(24, () => drift(blue, 27));
  free(red); free(blue);
}
// 1페이즈 끝. 떨어진 표식을 아무 데나 끼운다.
function* turning(s) {
  const h = m.last || red, left = h.side === RED, x = clamp(p.x, 130, W - 130);
  s.setRag('idle', x, F, x < W / 2 ? 1 : -1); s.shot(320, 170, 1.4);
  take(h); Object.assign(h, { z: 'near', x: left ? 210 : 430, y: F - 62 }); put(h, 'hand', 22);
  yield* s.go(7);
  yield* punch(h, left ? 205 : 436, 168);
  look(left ? 9 : 10, 26);
  yield* s.go(24);
  // 망원경에 금이 가고 옷깃의 표식이 쏟아진다
  look(16, 40); lean(5, 84); put(h, 'hand', 26); sfx('photo_lens'); kick(1, .7);
  const lost = [0, 1, 2, 3, 4, 5].map(i => prop('tool', 12 + i, { art: 'last', x: 262 + i * 23, y: 226, vx: (i - 2.5) * .8, vy: -2 - i % 2, g: .26, k: .13, low: true, floor: q => { q.vx = 0; if (i % 2) sfx('sea_brass', .4); } }));
  s.move(320, 206, 1.25, 34);
  yield* s.go(44);
  const o = other(h); take(o); look(3, 60);
  yield* reach(o, 'hand', 14, 300, F - 56, 12);
  yield* s.go(8);
  lost.forEach(drop); sfx('last_glove'); free(o);
  yield* s.go(14);
  m.act = 2; lean(7, 40); look(7, 50); sfx('last_poke'); change(3); sfx('last_hinge'); kick(1.2, 1);
  s.move(320, 180, 1, 40);
  yield* s.go(54, (u, t) => { hand(u * 1.05); if (t === 12 || t === 24) sfx('last_poke', .7); });
  cheer(1); free(h);
  yield* s.go(30);
}
// 마무리 5.8초. 이번에는 제 주먹을 막아 내지만, 두 방울이 부딪힌다.
function* closing(s) {
  s.setRag('overhead', 238, F, 1); s.hold(18); s.shot(320, 190, 1.3);
  look(6, 40); take(red); take(blue); Object.assign(red, { z: 'far', x: 190, y: 220 }); put(red, 'hand', 24); Object.assign(blue, { z: 'far', x: 420, y: 190 }); put(blue, 'hand', 28);
  sfx('last_bell_hit');
  yield* s.go(9, u => { red.x = mix(190, 292, u); red.y = mix(220, 186, u); blue.x = mix(420, 352, u); });
  put(red, 'hand', 23); put(blue, 'hand', 29); sfx('last_face', .7); kick(.9, .4);
  s.release(); s.move(320, 176, 1.55, 30);
  yield* s.go(34);
  look(7, 60); say('이번엔 안 속아.');
  yield* s.go(50);
  m.say = null; look(3, 30);
  put(red, 'hand', 20); put(blue, 'hand', 20); red.x = 288; blue.x = 356; sfx('last_both'); mark(18, 322, 208, { back: true, fps: 14 }); kick(.8, .3);
  yield* s.go(16);
  put(red, 'hand', 22); put(blue, 'hand', 22); look(6, 30);
  yield* s.go(16, (u, t) => { red.shake = blue.shake = t % 2 ? 2 : 0; });
  red.shake = blue.shake = 0;
  // 두 주먹이 함께 얼굴로. 투구가 날아가고 의자가 접히기 시작한다
  Object.assign(red, { x: 205, y: 168 }); Object.assign(blue, { x: 436, y: 168 }); put(red, 'hand', 25); put(blue, 'hand', 25);
  look(12, 8); s.shot(320, 180, 1.2); sfx('last_face'); sfx('crit'); kick(1.8, 1); crowd(2, 80);
  mark(12, 205, 168, { fps: 14, back: true }); mark(12, 436, 168, { fps: 14, back: true });
  yield* s.go(9);
  look(14, 30); prop('tool', 23, { art: 'last', x: 320, y: 90, vy: -7, vx: 1.6, g: .24, k: .62, life: 90 });
  yield* s.go(16);
  look(19, 80, 'face2'); lean(11, 80); sfx('last_fold');
  yield* s.go(34, (u, t) => { m.shut = u * .45; if (t % 10 === 0) kick(.5, .6); });
  // 의자가 접힌다
  put(red, 'hand', 26); put(blue, 'hand', 26);
  yield* s.go(14, u => { m.shut = mix(.45, 1, u * u); red.y = mix(168, 260, u); blue.y = mix(168, 260, u); });
  m.away = true; m.back = { n: 5, was: 5, at: m.t }; red.y = blue.y = -300;
  sfx('last_slam'); kick(1.9, 1.2); crowd(3, 900); dust(250, true); dust(390, true); s.move(320, 180, 1, 20);
  yield* s.go(46);
  // 입장표 한 장이 팔랑팔랑 내려온다
  s.setRag('idle', 238); s.move(262, 262, 2.2, 44);
  const card = prop('tool', 8, { art: 'last', x: 300, y: 70, k: .34 });
  yield* s.go(44, (u, t) => { card.y = mix(70, 262, u); card.x = 300 + Math.sin(u * 9) * 20 * (1 - u) - 22 * u; card.cell = t % 22 < 11 ? 8 : 9; });
  card.cell = 6; sfx('last_step', .6);
  yield* s.go(34);
  card.cell = 9;
  yield* s.go(4);
  card.cell = 7; sfx('photo_print', .6);
  yield* s.go(14);
  rag('그냥 들어와서 보지.');
  yield* s.go(62);
  sfx('tale_chair'); prop('tool', 11, { art: 'last', x: 356, y: F, k: .36, low: true, life: 8 }); 
  yield* s.go(7);
  prop('tool', 10, { art: 'last', x: 356, y: F, k: .36, low: true });
  yield* s.go(44);
}

return {
  first: 'again', shouts: [''], moves,
  start() {
    // 큰 몸은 배경에 있으니 라그를 밀어내지 않는다
    Object.defineProperty(m, 'ghost', { get: () => true, set() {} });
    Object.assign(m, { act: 0, step: 0, opt: {}, miss: {}, said: {}, told: {}, also: [], pace: 0, wasX: p.x, belled: false, shoutAt: Infinity, drop: 0, shut: 0, away: false, last: null, aimed: null, stillX: null,
      back: { n: 1, was: 1, at: -999 }, face: { until: 0 }, body: { until: 0 }, guests: { until: 0 }, turn: { stool: 1, fly: -1, anchor: 1, dry: 0, train: 0 } });
    Object.assign(b, { bg: true, x: 320, y: -400 });
    G.tale?.kit?.();
  },
  clear() {
    for (const h of hands) { free(h); Object.assign(h, { z: 'far', x: HOME[h.side][0], y: HOME[h.side][1], dir: 1, k: 1 }); put(h, 'hand', 0); }
    Object.assign(m, { echo: null, finder: null, quiet: false, stars: null, floor: null, slick: false, held: null, tip: null, seat: null, plate: null, stuck: null, chain: null, chained: false, also: [], rope: null });
    Object.assign(b, { bg: true, x: 320, y: -400 });
  },
  second() { m.act = 2; m.step = 0; if (m.back.n < 3) m.back = { n: 3, was: 3, at: -999 }; m.drop = 0; },
  each() {
    m.pace = m.pace * .5 + Math.abs(p.x - m.wasX) * .5; m.wasX = p.x;
    hands.forEach(step);
    m.also = m.also.filter(run => !run.next().done);
    const e = m.echo;
    if (e) e.shown = e.tick || (m.t - e.at < 10 ? 0 : m.t - e.at < 26 ? 1 : 2);
    for (const o of G.gadgets) if (o.kind === 'vent' && o.state === 'open' && o.t > 200) o.t = 60;
    if (m.floor && !m.floor.on && m.t - m.floor.at > 26) m.floor = null;
    m.slick = p.onGround && wet(p.x);
    if (m.slick) p.vx = clamp(p.vx, -n.slip, n.slip);
    target();
  },
  *rest() {
    tidy();
    const to = m.phase * 2 + (b.hp <= b.max * n.split ? 1 : 0);
    if (to > m.act) yield* shift(to);
    yield* wait(n.rest[m.act]);
    if (!m.act && !m.step) chat(9);
    const list = n.acts[m.act], [name, opt] = list[m.step++ % list.length];
    m.opt = opt || {}; this.want = name;
  },
  hit(i) { return m.aimed?.open?.hit?.(i); },
  *enter(s) { yield* alive(opening(s)); },
  *awaken(s) { yield* alive(turning(s)); },
  *finish(s) { yield* alive(closing(s)); },
};
};
