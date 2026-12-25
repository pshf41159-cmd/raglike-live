/* 6장 시계공 추랑이. 라그가 친 망치는 같은 자리에서 한 번 더 내려온다.
   m.echo: 라그가 남긴 쇠망치 하나. 딱, 딱, 쾅. 지금 치는 망치와 앞뒤에서 동시에 맞으면 크게 들어간다.
   m.needle: 2페이즈에 시계공의 공격이 남기는 검붉은 초침 하나.
   몸 그림: 0~11 작업대와 등장, 12~23 초침·시계추·공구, 24~35 오늘 안에와 마무리. */
window.DUELS.clock = k => {
'use strict';
const { G, m, b, p, n, rng, W, F, clamp, mix, easeOut, easeIO, sfx, kick, dust, stop, say, fx, prop, drop, bump, hurt, ragBox, overlap, big, nick, wait, go, tell, pose, face, cycle, stroll, hand } = k;
const L = 44, R = W - 44;
const box = (x, w, h) => ({ x: x - w / 2, y: F - h, w, h });
const span = r => r[0] + Math.floor(rng() * (r[1] - r[0] + 1));
const low = () => m.phase === 1 && b.hp < b.max * .25;

// ---------- 남긴 망치 ----------
// 라그가 친 자리에 걸린다. 곧 내려올 망치는 갈아 끼우지 않는다.
function leave() {
  const a = p.attack;
  if (!a || a.holding || a === m.lastKey) return;
  if (a.landed ? a.t > a.def.wind + 4 : a.t < a.def.wind) return;
  m.lastKey = a;
  if (a === m.noEcho || m.echo && (m.echo.held || m.echo.t <= n.both + 4)) return;
  const reach = a.landed ? 0 : Math.min(48, a.def.reach), close = (b.x - p.x) * p.facing;
  // 시계공을 직접 쳤으면 라그 쪽에 걸린다. 그래서 같은 자리에서 두 번 쳐도 앞뒤가 되지 않는다.
  const at = !a.landed && close > 0 && close < reach + 26 ? Math.max(8, close - 16) : reach;
  if (m.echo) prop('hammer', 8, { x: m.echo.x, dir: m.echo.dir, life: 12, k: .8 });
  m.echo = { x: clamp(p.x + p.facing * at, 20, W - 20), dir: p.facing, t: n.echo, level: a.level || 0 };
  sfx('clock_wind', .35);
}
function slam(e) {
  sfx('clock_needle', .5); kick(.6, .8, e.dir); dust(e.x); fx('fx_a', 8, 8, e.x, F, e.dir, { fps: 18, k: .62 + e.level * .08 });
  if (e.turned) {
    if (overlap(box(e.x, 110, 86), ragBox())) hurt(n.dmg.turned, e.x - e.dir * 20, e.dir * 8);
    return;
  }
  if (m.open === 'lock') return;
  if (Math.abs(e.x - b.x) > n.reach || b.y < F - 70 || m.scene || m.ending) return;
  if (m.open === 'tool') { go(bonked()); big(n.tool, b.x, b.y - 56); return; }
  const h = m.lastHand;
  if (h && m.t - h.t <= n.both && opposite(e, h)) both();
  else m.pend = { e, t: n.both };
}
const opposite = (e, h) => e.dir !== h.dir || (e.x - b.x) * (h.x - b.x) < 0;
function both() {
  m.pend = null; m.lastHand = null;
  fx('fx_a', 0, 8, b.x, b.y - 42, 1, { ground: false, fps: 15 }); sfx('clock_both'); say(m.bigs % 2 ? '거기 왜 또 있어?' : '그거 언제 쳤어?');
  go(squashed());
  big(n.big, b.x, b.y - 52);
}
function* squashed() {
  m.ghost = false; pose(30); b.y = F;
  yield* wait(44);
  pose(8); b.dir = -b.dir;       // 투구만 앞을 보고 있다
  yield* wait(22);
  b.dir = -b.dir; pose(11);
  yield* wait(10);
}
function* bonked() {
  pose(30); say('고쳐 줬잖아.'); fx('fx_b', 8, 8, b.x, F - 60, 1, { ground: false, fps: 16, k: .8 });
  yield* wait(20);
  pose(33);
  yield* wait(46);
  pose(11);
  yield* wait(10);
}
// 2페이즈: 방금 친 자리를 초침이 한 번 더 지나간다.
function again(x, dir) { if (m.phase && !m.scene) m.needle = { x: clamp(x, 60, W - 60), dir, t: n.needle }; }
function needles() {
  const e = m.needle;
  if (!e) return;
  e.t--;
  if (e.t === 38 || e.t === 19) sfx('clock_tick', .4);
  if (e.t === 0) { sfx('clock_needle', .8); e.live = true; }
  if (e.live && e.t > -7 && !e.hit && overlap({ x: e.x + (e.dir > 0 ? -20 : -118), y: F - 44, w: 138, h: 26 }, ragBox())) e.hit = hurt(n.dmg.needle, e.x - e.dir * 30, e.dir * 6);
  if (e.t < -22) m.needle = null;
}
// 받아치면 초침을 내민 채 딱 멈춘다.
function* held() {
  m.ghost = false; pose(13); stop(8);
  yield* wait(6, () => { b.x = clamp(b.x - b.dir * 1.2, L, R); });
  yield* wait(n.hold, t => { if (t === 14) pose(14); b.x += t % 6 < 3 ? .5 : -.5; });
  pose(11);
  yield* wait(12);
}
// 시계추가 거꾸로 감겨 남긴 망치 밑까지 끌려간다.
function* wrapped() {
  m.ghost = true; pose(17); say('잠깐. 나 아직 감겨 있어.'); fx('fx_b', 0, 8, b.x, F - 40, 1, { ground: false, fps: 14, k: .8 });
  const goal = m.echo ? m.echo.x : clamp(b.x - b.dir * 60, L, R), x0 = b.x;
  yield* wait(18, (t, u) => { b.x = mix(x0, goal, easeIO(u)); });
  m.ghost = false;
  yield* wait(54, t => { if (t % 10 === 0) b.dir = -b.dir; });
  face(); pose(11);
  yield* wait(12);
}
// 망치끼리 맞붙어 떤다. 뒤에 남긴 망치가 있으면 딱, 딱, 쾅.
function* lock() {
  m.open = 'lock'; m.ghost = true; m.held = true; m.grit = true; p.attack = null; p.vx = 0;
  const side = Math.sign(b.x - p.x) || 1, x0 = b.x, px = p.x;
  b.dir = -side; p.facing = side; pose(28); sfx('clash_hit'); sfx('grit_push'); stop(8); kick(1, .2, side);
  const e = m.echo && Math.abs(m.echo.x - b.x) < 170 && !m.echo.turned ? m.echo : null;
  if (e) { e.held = true; e.shown = 2; }
  const shake = (t, u) => { b.x = mix(x0, clamp(px + side * 58, L, R), Math.min(1, u * 2)) + (t % 4 < 2 ? .8 : -.8); p.x = px + (t % 4 < 2 ? .6 : -.6); };
  yield* wait(20, shake);
  if (!e) {
    m.held = false; m.grit = false; pose(27); sfx('grit_win', .7); kick(.8, .3, side); m.shove = { v: -side * 7, t: 14 }; m.open = null; nick(.02);
    yield;
    yield* wait(30, (t, u) => { b.x = clamp(b.x + side * 5 * (1 - u), L, R); });
    return;
  }
  e.x = b.x + side * 22; e.shown = 3; sfx('clock_tick'); pose(29);
  yield* wait(16, shake);
  e.shown = 4; sfx('clock_tick');
  yield* wait(14, shake);
  // 뒤에서 내려온 쇠망치와 앞에서 터지는 모아치기
  m.held = false; m.grit = false; m.echo = null; m.open = null; m.thin = 0;
  prop('hammer', 6, { x: e.x, dir: -side, life: 20, k: .95 });
  p.charged = 2; p.attackBuf = 9;
  fx('fx_a', 0, 8, b.x, b.y - 42, 1, { ground: false, fps: 14, k: 1.15 }); fx('fx_a', 8, 8, b.x, F, side, { fps: 15 });
  sfx('clock_both'); say('둘이서 하는 거였어?');
  go(squashed()); big(n.lock, b.x, b.y - 54, { stop: 16, vertical: 1 });
}

return {
  first: 'noon',
  shouts: ['일찍 왔네.', '석 달밖에 안 됐어.', '그건 어제 거야.', '거기 왜 또 있어?', '한 번만 치라니까.', '아, 한 번 더.'],
  clear() { m.echo = m.needle = m.pend = m.lastHand = null; m.held = false; m.grit = false; m.pair = 0; },
  settle() { G.addGear('stopper', 320); },
  second() { m.pair = 0; },
  start() {
    m.pair = 0;
    // 멈춤쇠: 위에 남은 망치 하나를 붙잡고, 다시 치면 바로 놓는다.
    m.onStopper = o => {
      const e = m.echo;
      if (!e || Math.abs(e.x - o.x) > 62) return;
      m.noEcho = p.attack; sfx('clock_wind'); stop(3);
      if (e.held) { e.held = false; e.t = Math.min(e.t, 4); o.held = null; }
      else if (e.t > 6) { e.held = true; e.stopper = true; o.held = e; }
    };
  },
  each() {
    leave(); needles();
    if (m.pend && --m.pend.t <= 0) { m.pend = null; nick(n.solo); if (m.scene) return; }
    const e = m.echo;
    if (!e || e.held || e.pause) return;
    e.t--;
    if (e.turned && e.t > 12) e.x += clamp(p.x - e.x, -3.6, 3.6);
    if (e.t === n.tick[0] || e.t === n.tick[1]) sfx('clock_tick', .8);
    if (e.t === 0) { m.echo = null; prop('hammer', 6, { x: e.x, dir: e.dir, life: 18, k: .8 }); slam(e); }
  },
  *rest(t) {
    if (m.echo) m.echo.pause = false;
    // 2페이즈에는 기술이 두 개씩 이어진다.
    if (m.phase && !low()) { m.pair ^= 1; if (m.pair) t = Math.min(t, 8); }
    if (m.echo?.stopper && m.echo.held) this.want = 'borrow';
    if (low()) m.thin = Math.max(m.thin || 0, Math.min(3, 1 + Math.floor((1 - b.hp / (b.max * .25)) * 3)));
    yield* stroll(t, { keep: 180, v: 1.1, cells: [8, 9], idle: 11 });
  },
  usable(name) { return name !== 'borrow' || !!m.echo && (m.echo.held || m.echo.t > 50); },

  hit(i) {
    if (i.skill) return;
    m.lastHand = { t: m.t, x: p.x, dir: i.swing ? i.dir : Math.sign(b.x - p.x) || i.dir };
    if (m.pend && opposite(m.pend.e, m.lastHand)) {
      m.pend = null; m.lastHand = null;
      fx('fx_a', 0, 8, b.x, b.y - 42, 1, { ground: false, fps: 15 }); sfx('clock_both'); say('그거 언제 쳤어?');
      go(squashed());
      return { big: n.big };
    }
    const front = i.dir !== b.dir;
    if (m.open === 'noon' && front) { sfx('clash_hit'); go(held()); return; }
    if (m.open === 'back' && front) { sfx('clash_hit'); stop(6); go(wrapped()); return; }
    if (m.open === 'today' && front) {
      if (i.level) { go(lock()); return 0; }
      return;
    }
  },

  moves: {
    // 정각.
    *noon() {
      face(); pose(12); sfx('clock_wind', .5);
      const T = tell(n.tell.noon);
      yield* wait(T, t => { if (t < T - 12) face(); });
      const dir = b.dir, x0 = b.x; let mark = b.x + dir * 90;
      m.open = 'noon'; m.ghost = true; pose(13); sfx('clock_needle');
      for (let t = 0; t < 40 && (dir > 0 ? b.x < R : b.x > L) && Math.abs(b.x - x0) < 330; t++) {
        b.x += dir * n.v.noon;
        if ((p.x - b.x) * dir > 0) mark = p.x;
        bump(n.dmg.noon, 78, 34, { dx: 42, dy: -14, shove: dir * 7 });
        yield;
      }
      m.open = null; again(mark - dir * 60, dir); pose(14);
      yield* wait(8, () => { b.x = clamp(b.x + dir * 2, L, R); });
      yield* wait(22);
    },
    // 추 달기. 첫 번은 뛰어넘고, 돌아오는 추를 받아친다.
    *pendulum() {
      face(); pose(15); sfx('clock_wind', .6);
      const T = tell(n.tell.pendulum);
      yield* wait(T, t => { if (t < T - 10) face(); });
      const dir = b.dir;
      m.ghost = true; pose(16); sfx('clock_needle', .7);
      yield* wait(38, t => { b.x = clamp(b.x + dir * n.v.pendulum, L, R); bump(n.dmg.pendulum, 84, 22, { dx: 40, shove: dir * 5 }); });
      again(b.x - dir * 80, dir);
      face(); pose(15); m.open = 'back'; m.touched = false; m.ghost = false;
      yield* wait(28, t => { if (t < 16) face(); });
      const d2 = b.dir; pose(17); sfx('clock_needle', .7);
      yield* wait(20, t => { b.x = clamp(b.x + d2 * (t < 14 ? 7.4 : 2), L, R); bump(n.dmg.pendulum, 76, 40, { dx: 30, dy: -20, shove: d2 * 6 }); });
      m.open = null; pose(11);
      yield* wait(22);
    },
    // 세 시 방향. 금이 간 자리에 반드시 두 발로 내려선다.
    *three() {
      face(); pose(18);
      const T = tell(n.tell.three), mark = prop('fx_a', 8, { x: p.x, k: .55, alpha: .9 });
      yield* wait(T, t => { if (t < T - 18) { mark.x = clamp(p.x, 50, W - 50); face(); } if (t === T - 18) sfx('clock_tick'); });
      const x0 = b.x, x1 = mark.x; m.ghost = true; pose(19); sfx('clock_needle', .6);
      yield* wait(28, (t, u) => { b.x = mix(x0, x1, u); b.y = F - Math.sin(u * Math.PI) * 128; if (u > .72) bump(n.dmg.three, 54, 60); });
      drop(mark); b.x = x1; b.y = F; bump(n.dmg.three, 78, 34); kick(1, .9); dust(b.x, true); sfx('rag_contact', .8); fx('fx_a', 8, 8, b.x, F, b.dir, { fps: 17, k: .8 }); again(b.x - b.dir * 60, b.dir);
      m.ghost = false; m.open = 'watch'; b.dir = -(Math.sign(p.x - b.x) || 1); pose(20);
      yield* wait(10);
      pose(5); say('여기까지는 맞는데.');
      yield* wait(n.watch);
      m.open = null; pose(11);
      yield* wait(12);
    },
    // 잠깐 맡아 줘. 남긴 망치를 뜯으러 간다.
    *borrow() {
      const e = m.echo;
      if (!e) { yield* wait(10); return; }
      b.dir = Math.sign(e.x - b.x) || b.dir; pose(21);
      yield* wait(tell(n.tell.borrow) - 12);
      for (let t = 0; t < 90 && m.echo === e && Math.abs(e.x - b.x) > 14; t++) { b.dir = Math.sign(e.x - b.x) || b.dir; b.x += b.dir * 4.4; cycle([8, 9], 6); yield; }
      if (m.echo !== e) { pose(11); yield* wait(20); return; }
      b.dir = e.dir; b.x = clamp(e.x - e.dir * 6, L, R); pose(22); m.open = 'tool'; sfx('clock_wind');
      for (let t = 0; t < 66; t++) { if (m.echo !== e) return; if (t % 16 === 8) sfx('clock_wind', .5); yield; }
      m.open = null; pose(23); sfx('clock_wind');
      // 반대로 돌려 놓은 망치는 라그를 향해 떨어진다.
      Object.assign(e, { turned: true, held: false, stopper: false, dir: Math.sign(p.x - e.x) || e.dir, t: 44 });
      for (const o of G.gadgets) if (o.kind === 'stopper') o.held = null;
      yield* wait(34);
    },
    // 오늘 안에. 라그와 똑같은 자세로 망치를 든다.
    *today() {
      face(); pose(24);
      yield* wait(tell(n.tell.today), face);
      const last = low(), length = span(n.stare) + (last ? n.lastStare : 0);
      if (last) { m.thin = 3; say('나 진짜 궁금해서 그러는데.'); }
      const mine = () => m.echo && !m.echo.turned && Math.abs(m.echo.x - b.x) < 210;
      for (let t = 0; t < length; t++) {
        face(); pose(24);
        if (mine()) m.echo.pause = true;            // 심어 둔 망치도 숨을 죽인다
        if (last && t === 104) say('너 내일은 켜?');
        // 먼저 휘두르면 똑같이 따라 휘두른다.
        if (p.attack && !p.attack.holding && !p.attack.landed && p.attack.t < 3 && Math.abs(p.x - b.x) < 150) {
          yield* wait(9);
          m.touched = false; pose(26); sfx('swing_heavy', .6);
          yield* wait(12, () => { b.x = clamp(b.x + b.dir * 5, L, R); bump(n.dmg.counter, 74, 50, { dx: 30, shove: b.dir * 7 }); });
          pose(27);
          yield* wait(18);
        }
        yield;
      }
      // 발끝으로 바닥을 긁는다. 여기서부터 모으면 맞부딪칠 수 있다.
      pose(25); sfx('sea_strain', .5); dust(b.x + b.dir * 14);
      m.open = 'today';
      const T = tell(46);
      yield* wait(T, t => { if (t < T - 12) face(); if (t === (T >> 1)) { sfx('clock_tick', .6); dust(b.x + b.dir * 14); } if (mine()) m.echo.pause = true; });
      const dir = b.dir; m.touched = false; m.ghost = true; pose(26); sfx('swing_heavy');
      for (let t = 0; t < 40 && (dir > 0 ? b.x < R : b.x > L); t++) {
        b.x += dir * n.v.today;
        // 라그가 망치를 다 모아 들고 있으면 그대로 맞닿는다.
        if (Math.abs(p.x - b.x) < 74 && (p.x - b.x) * dir > 0 && p.facing === -dir && p.onGround && (p.charge >= 18 || p.attack && p.attack.level)) { go(lock()); return; }
        if (bump(n.dmg.today, 78, 54, { dx: 30, shove: dir * 12 })) { sfx('hit_heavy'); break; }
        yield;
      }
      m.open = null; if (m.echo) m.echo.pause = false; again(b.x, dir); pose(27); m.thin = low() ? 2 : 0;
      yield* wait(36);
    },
  },

  // 등장. until의 숫자는 도입곡 clock_in(제작기록/노래/곡/장면.js)의 박 번호다. 스무째 박에 큰 컷이 꽂힌다
  *enter(s) {
    m.echo = null; s.hide.p = true;
    // 망치질 한 번. 손을 털고 물러나도 때린 자리가 아직 움직인다
    s.setBoss(100, 440, F, 1); s.shot(464, 260, 2.5); sfx('clock_wind', .4);
    yield* s.until(1);
    pose(101);
    yield* s.until(2);
    pose(102); sfx('clash_hit', .6); kick(.5, .7);
    yield* s.until(2.6);
    pose(103);
    const h = prop('hammer', 1, { x: 506, y: F - 44, k: .34 });
    yield* s.until(3);
    h.cell = 3; sfx('clock_tick');
    yield* s.until(4);
    h.cell = 4; sfx('clock_tick');
    yield* s.until(5);
    h.cell = 6; sfx('clash_hit', .85); kick(.9, 1);
    // 튄 볼트가 라그의 코앞을 지나간다
    const bit = prop('prop_b', 7, { x: 492, y: F - 48, k: .5, vx: -7.8, vy: -2.8, g: .2, floor: q => {
      Object.assign(q, { vx: -2.4, vy: -2.4, g: .24, floor: o => { o.vx = 0; } }); sfx('sea_brass', .35);
    } });
    yield* s.until(5.5);
    s.setRag('idle', 236); s.shot(256, 268, 2.5);
    yield* s.until(6.3);
    s.setRag(112, 234);
    yield* s.until(7.2);
    s.setRag(104, 234);
    yield* s.until(8);
    // 의자째 돌아앉는다
    drop(h); drop(bit); s.left = [{ i: 3, box: [446, 450, 90, 84], x: 493, dir: 1 }];
    s.setBoss(104, 440, F, 1); s.shot(430, 250, 2); sfx('in_spin');
    yield* s.until(9, (u, t) => { b.dir = t < 4 || t > 8 && t < 15 ? 1 : -1; });
    b.dir = -1; pose(105);
    yield* s.until(9.5);
    say('너 내일 온다며.');
    yield* s.until(11.5);
    m.say = null; s.setRag(105, 234); s.shot(332, 240, 1.5);
    yield* s.until(12.5);
    say('그래서 내가 내일로 해 놨어.');
    yield* s.until(13.4);
    s.setBoss(106, 401);
    yield* s.until(13.9);
    s.left.push({ i: 6, box: [256, 464, 100, 72], x: 440, dir: -1 });
    s.setBoss(107, 394); dust(394); s.move(372, 246, 1.8, 20); sfx('clock_watch', .5);
    yield* s.until(14.8);
    pose(108); sfx('clock_tick');
    yield* s.until(16, (u, t) => { if (t === 12) sfx('clock_tick', .8); });
    // 등 뒤에서 초침을 뽑는다
    m.say = null; pose(109); s.shot(394, 250, 2.2); sfx('in_draw'); kick(.7, .5);
    yield* s.until(16.7);
    pose(110); b.x = 386; sfx('swing_heavy', .7); kick(.5, .2, -1);
    yield* s.until(17.5);
    pose(111); b.x = 392; s.setRag(104, 234); s.move(388, 246, 1.75, 24); sfx('clock_needle', .5);
    yield* s.big(200, 440, 11);
  },
  // 회중시계 태엽을 한 칸 뒤로 돌린다.
  *awaken(s) {
    const x = clamp(b.x, 200, 440), side = p.x < x ? -1 : 1;
    s.setBoss(33, x, F, side); s.setRag('idle', clamp(x + side * 140, 40, W - 40), F, -side); s.shot(x, 256, 2.1);
    yield* s.go(40);
    pose(31); sfx('clock_wind');
    yield* s.go(24);
    sfx('clock_tick'); s.shot(x, 236, 1.55); pose(32); sfx('clock_wind'); kick(1, .7);
    m.needle = { x: x + side * 60, dir: side, t: 20 };
    yield* s.go(50, (u, t) => { hand(u * 1.05); if (t % 12 === 0) sfx('clock_tick', .5); if (m.needle && t > 20) m.needle.t = Math.max(-20, 20 - t); });
    m.needle = null;
  },
  // 마무리. 마지막 망치는 조금 늦게 한 번 더 내려온다.
  *finish(s) {
    m.thin = 4;
    const x = clamp(b.x, 250, 390);
    s.setBoss(33, x, F, -1); s.setRag('overhead', x - 60); s.shot(x - 14, 246, 1.9);
    yield* s.go(44, (u, t) => { if (t === 10) s.hold(10); if (t === 35) s.release(); });
    sfx('crit'); sfx('clock_watch'); sfx('clock_both'); kick(1.6, 1); pose(34); fx('fx_b', 8, 8, x, F - 30, 1, { ground: false, fps: 14 }); fx('fx_a', 8, 8, x, F, 1, { fps: 14 });
    prop('prop_b', 4, { x: x + 12, y: F - 30, vx: 2, vy: -5, g: .3, life: 70 });
    const e = prop('hammer', 0, { x: x - 6, dir: 1, k: .9 });
    yield* s.go(34);
    s.setRag('walk', x - 60, F, -1); s.move(x, 262, 2.3, 40);
    yield* s.go(40, u => { p.x = mix(x - 60, x - 190, u); if (u > .3) e.cell = 1; });
    s.setRag('idle', x - 190, F, -1); sfx('clock_wind', .7);
    yield* s.go(20);
    e.cell = 2; pose(35);
    yield* s.go(16);
    e.cell = 3; sfx('clock_tick');
    yield* s.go(24);
    e.cell = 4; sfx('clock_tick');
    yield* s.go(30);
    e.cell = 6; sfx('clock_both'); kick(1.7, 1.2); fx('fx_a', 8, 8, x, F, 1, { fps: 13, k: 1.1 }); s.hide.b = true;
    prop('prop_b', 6, { x, y: F - 4, vy: -5, g: .34, floor: () => sfx('sea_brass', .25) });
    yield* s.go(44);
    drop(e); sfx('clock_tick');
    yield* s.go(60);
  },
};
};
