/* 3장 항공대장 추랑이. 추랑이 등은 발판이다.
   라그가 땅을 밟지 않고 등을 두 번 내려찍으면 추락한다. 떠 있는 동안 b.y는 몸의 가장 낮은 곳.
   몸 그림: 0~11 등장과 활공, 12~23 저공·착륙·선회·상승, 24~35 비상 착륙과 추락. */
window.DUELS.air = k => {
'use strict';
const { G, m, b, p, n, rng, W, F, clamp, mix, easeOut, easeIO, sfx, kick, dust, stop, say, fx, prop, drop, bump, wait, go, tell, pose, face, cycle, hand } = k;
const HIGH = F - n.hover - 34;
const vents = () => G.gadgets.filter(o => o.kind === 'vent');
const wake = (dir, every = 5) => { if (m.t % every === 0) fx('fx_a', 8, 8, b.x - dir * 54, b.y - 26, dir, { ground: false, fps: 20 }); };

// 정한 자리까지 부드럽게 난다.
function* to(x, y, ticks, cells = [8, 9]) {
  const x0 = b.x, y0 = b.y;
  if (Math.abs(x - x0) > 6) b.dir = Math.sign(x - x0);
  yield* wait(ticks, (t, u) => { const e = easeIO(u); b.x = mix(x0, x, e); b.y = mix(y0, y, e); cycle(cells, 9); });
  b.x = x; b.y = y;
}
// 등을 한 번 밟힌 뒤: 라그 밑에서 비틀거린다. 이때 한 번 더 찍으면 추락한다.
function* sag() {
  const sway = rng() < .5 ? -1 : 1, low = clamp(b.y + 26, F - 176, F - 80);
  pose(27);
  yield* wait(8, () => { b.y += 2; });
  let left = n.sag[m.phase];
  if (m.phase) {
    // 추락하는 척하다가 옆으로 휘거나 위로 솟는다.
    pose(29); say(sway > 0 ? '정상 비행 중.' : '바람이 바뀌었어.');
    yield* wait(13, () => { b.y = Math.min(F - 44, b.y + 4); });
    if (rng() < .5) { pose(19); b.dir = sway; sfx('air_pass', .6); yield* wait(20, () => { b.x = clamp(b.x + sway * 6, 50, W - 50); b.y -= 1.6; wake(sway); }); }
    else { pose(22); sfx('air_rig', .8); yield* wait(20, () => { b.y = Math.max(F - 186, b.y - 6); }); }
  }
  pose(28);
  const drift = n.drift[m.phase];
  for (let t = 0; t < left; t++) {
    const goal = clamp(p.x + p.vx * 5 + Math.sin(t * .075) * 66 * sway, 56, W - 56);
    b.x += clamp((goal - b.x) * .09, -drift, drift);
    b.y += clamp((low + Math.sin(t * .13) * 7 - b.y) * .1, -3, 3);
    if (t % 26 > 17) pose(27); else pose(28);
    if (!m.stomps && t > 12) break;      // 라그가 땅을 밟으면 자세를 바로잡는다
    yield;
  }
  if (m.stomps) say('내 등에서 내려.');
  pose(11);
  yield* to(b.x, HIGH, 26, [7, 8]);
}
// 두 번째 강타: 날개가 뒤집혀 갑판에 처박힌다.
function* fall() {
  m.stomps = 0; pose(29); b.fall = 1;
  for (let t = 0; t < 70 && b.y < F; t++) {
    b.fall += .55; b.y = Math.min(F, b.y + b.fall); b.x = clamp(b.x + b.dir * 1.8, 60, W - 60);
    if (t === 6) pose(30);
    yield;
  }
  b.y = F; m.open = 'down'; pose(30);
  sfx('air_deck'); kick(1.3, .9, b.dir); dust(b.x, true); fx('fx_b', 8, 8, b.x, F, b.dir, { fps: 14 });
  if (m.bigs % 2) say('땅 좀 치워 봐.');
  yield* wait(20);
  pose(6);
  yield* wait(n.down[m.phase] - 20, t => { if (t % 30 < 4) b.x += b.dir; });
  m.open = null; m.stomps = 0; pose(11); sfx('air_rig', .5);
  yield* wait(12);
  yield* to(clamp(b.x - b.dir * 90, 80, W - 80), HIGH, 34, [7, 8]);
}
// 받아쳤을 때: 기수가 들리고 등이 라그 앞에 낮게 놓인다.
function* tilt(cell, line) {
  say(line); sfx('air_wing', .7); pose(cell);
  const y0 = b.y;
  yield* wait(16, (t, u) => { b.y = mix(y0, F - 62, easeOut(u)); b.x = clamp(b.x + b.dir * 2 * (1 - u), 56, W - 56); });
  pose(20);
  yield* wait(70, t => { b.y = F - 62 + Math.sin(t * .12) * 6; b.x = clamp(b.x + Math.sin(t * .06) * .9, 56, W - 56); });
  yield* to(b.x, HIGH, 26);
}

return {
  first: 'skim',
  shouts: ['정상 비행 중.', '아래 보지 마.', '내 등에서 내려.', '바람이 바뀌었어.', '땅 좀 치워 봐.', '훈장 먼저 받아!'],
  start() { m.stomps = 0; m.combo = 0; },
  settle() { m.stomps = m.combo = 0; b.y = Math.min(b.y, F - 60); G.addGear('vent', 168); G.addGear('vent', 472); },
  each() {
    if (p.onGround && !p.plunge) m.stomps = m.combo = 0;
    if (m.open !== 'down' && m.open !== 'stuck') m.ghost = true;
  },
  *rest(t) {
    for (let i = 0; i < t && m.poke < 4; i++) {
      face();
      const goal = clamp(p.x - b.dir * 150, 76, W - 76);
      b.x += clamp((goal - b.x) * .04, -n.v.idle * 1.6, n.v.idle * 1.6);
      b.y += (HIGH + Math.sin(m.t * .07) * 7 - b.y) * .1;
      cycle([8, 9, 8, 10], 12);
      yield;
    }
  },

  hit(i) {
    if (i.skill) return;
    if (i.plunge) {
      fx('fx_b', 0, 8, b.x, b.y - b.h, 1, { ground: false, fps: 20 }); sfx('air_bounce');
      if (m.open === 'down') { m.lift = 9.6; return; }
      m.stomps++;
      if (m.stomps === 1) { m.lift = 9.6; stop(4); go(sag()); return n.first; }
      const more = Math.min(n.againMax, m.combo * n.again);
      m.combo++; m.lift = 11; sfx('air_wing');
      go(fall());
      return { big: n.second[m.phase] + more };
    }
    if (m.open === 'skim' && i.dir !== b.dir) { stop(6); sfx('clash_hit', .8); go(tilt(14, '고도가 왜 올라가?')); return n.first; }
    // 발이 박힌 동안에는 땅에서도 갚아 줄 수 있다. 모아친 한 방이나 연타의 마무리로 옆으로 뒤집는다.
    if (m.open === 'stuck' && (i.level || i.finished)) { stop(6); sfx('air_bounce'); say('발은 놓고 때려야지.'); go(fall()); return { big: n.pull }; }
    if (m.open === 'turn' && (i.air || i.level || i.finished)) { stop(6); sfx('clash_hit', .8); go(tilt(19, '아니 한 바퀴 말고.')); return n.first; }
  },

  moves: {
    // 초저공 비행.
    *skim() {
      const side = p.x < W / 2 ? 1 : -1;
      yield* to(side > 0 ? W - 72 : 72, F - 76, 32);
      b.dir = -side; pose(12); sfx('air_rig');
      yield* wait(tell(n.tell.skim), t => { b.y = mix(F - 76, F - 6, easeOut(t / 24)); });
      for (let pass = 0; pass < (m.phase ? 2 : 1); pass++) {
        const dir = b.dir;
        m.open = 'skim'; m.touched = false; pose(13); sfx('air_pass');
        for (let t = 0; t < 90 && (dir > 0 ? b.x < W - 60 : b.x > 60); t++) {
          b.x += dir * n.v.skim; b.y = F - 6; wake(dir);
          if (bump(n.dmg.skim, 88, 34, { shove: dir * 12 })) say('고도는 충분한데?');
          // 열린 송풍구 위를 지나면 한쪽 날개만 바람을 받아 배가 돌아간다.
          if (vents().some(o => o.state === 'open' && o.t > 8 && Math.abs(o.x - b.x) < 16)) { go(tilt(14, '바람이 바뀌었어.')); return; }
          yield;
        }
        m.open = null;
        if (m.phase && !pass) { pose(19); b.dir = -dir; yield* wait(26, () => { b.y = F - 14; }); }
      }
      pose(14);
      yield* to(b.x - b.dir * 60, HIGH, 30, [14, 8]);
    },
    // 수직 착륙.
    *land() {
      yield* to(clamp(p.x, 40, W - 40), F - 200, 26);
      pose(15); sfx('air_rig', .6);
      const T = tell(n.tell.land), mark = prop('prop_b', 7, { x: b.x, y: F + 4, alpha: .5, k: .7 });
      yield* wait(T, t => {
        const lock = t >= T - 15;
        if (!lock) b.x = clamp(b.x + clamp((p.x - b.x) * .15, -5, 5), 34, W - 34);
        mark.x = b.x; mark.k = lock ? 1.35 : mix(1, .5, t / (T - 15)); mark.alpha = lock ? .95 : .5;
      });
      pose(16); sfx('air_pass', .7);
      while (b.y < F) { b.y = Math.min(F, b.y + n.v.drop); bump(n.dmg.land, 44, 62); yield; }
      drop(mark); sfx('air_deck', .6); kick(1, .9); dust(b.x, true); fx('fx_b', 8, 8, b.x, F, b.dir, { fps: 18, k: .7 });
      m.open = 'stuck'; m.ghost = false; say('여기 바닥이 왜 있어?');
      yield* wait(n.stuck, t => { if (t === 12) pose(17); if (t > 12 && t % 14 < 7) b.x += .7; else if (t > 12) b.x -= .7; });
      m.open = null;
      yield* to(b.x, HIGH, 26, [7, 8]);
    },
    // 급선회.
    *turn() {
      const side = p.x < W / 2 ? 1 : -1, dir = -side;
      yield* to(side > 0 ? W - 60 : 60, F - 150, 30);
      b.dir = dir; pose(18); sfx('air_rig');
      yield* wait(tell(n.tell.turn));
      pose(13); sfx('air_pass', .7);
      while (dir > 0 ? b.x < W - 46 : b.x > 46) { b.x += dir * n.v.turn * 1.1; b.y = F - 150; wake(dir); yield; }
      b.dir = side; pose(18);
      yield* wait(15);
      m.open = 'turn'; m.touched = false; pose(19); sfx('air_pass');
      while (side > 0 ? b.x < W - 50 : b.x > 50) {
        b.x += side * n.v.turn;
        const u = (b.x - 46) / (W - 92);
        b.y = F - 22 - 128 * Math.pow(Math.abs(u - .5) * 2, 2); wake(side);
        if (Math.abs(u - .5) < .1) pose(20); else pose(19);
        bump(n.dmg.turn, 74, 48, { shove: side * 6 });
        yield;
      }
      m.open = null; pose(20);
      yield* to(b.x - side * 60, HIGH, 28);
    },
    // 상승 기류.
    *rise() {
      for (const o of vents()) if (o.state !== 'open') { o.state = 'open'; o.t = 0; }
      yield* to(clamp(p.x, 60, W - 60), F - 4, 30, [9, 21]);
      pose(21); sfx('air_rig');
      const T = tell(n.tell.rise);
      yield* wait(T, t => { if (t < T - 18) b.x = clamp(b.x + clamp((p.x - b.x) * .12, -3.6, 3.6), 50, W - 50); });
      pose(22); sfx('air_pass'); m.touched = false; dust(b.x, true); fx('fx_a', 0, 8, b.x, F, 1, { fps: 16 });
      yield* wait(20, () => { b.y -= n.v.rise; bump(n.dmg.rise, 54, 66); });
      pose(23); say('앞이 좀 흐리네.');
      yield* wait(66, t => { b.y = Math.min(F - 92, b.y + 1.5); b.x = clamp(b.x + Math.sin(t * .1) * 1.4, 50, W - 50); });
      yield* to(b.x, HIGH, 22);
    },
    // 비상 착륙. 라그 밑으로 크게 파고들었다가 다시 떠오른다.
    *crash() {
      yield* to(p.x < W / 2 ? W - 86 : 86, F - 196, 28);
      face(); pose(24); sfx('air_wing', .5);
      yield* wait(tell(n.tell.crash), t => { b.x += Math.sin(t * 1.3) * .7; });
      const x0 = b.x, x1 = clamp(2 * p.x - x0, 60, W - 60), T = m.phase ? 58 : 66;
      pose(25); sfx('air_pass');
      yield* wait(T, (t, u) => {
        b.x = mix(x0, x1, u); b.y = F - 6 - 190 * Math.pow(2 * u - 1, 2); wake(b.dir, 6);
        if (u > .3) pose(26);
        if (u > .22 && u < .78 && bump(n.dmg.crash, 64, 46)) say('착륙은 했잖아.');
      });
      pose(28);
      yield* to(b.x, HIGH, 18);
    },
  },

  // 등장. until의 숫자는 도입곡 air_in(제작기록/노래/곡/장면.js)의 박 번호다. 열두째 박에 큰 컷이 꽂힌다
  *enter(s) {
    // 맞바람 부는 갑판. 큰 그림자가 먼저 지나간다
    s.setRag(101, 222); s.shot(246, 262, 2.1); sfx('air_rig', .6);
    yield* s.until(.45);
    s.shade = { x: 680, w: 176 };
    yield* s.until(1.3, u => { s.shade.x = mix(680, -60, u); if (u > .5) s.setRag(100, 222); });
    s.shade = null;
    // 곤두박질. 라그는 납작 엎드린다
    s.setBoss(100, 560, 10); s.shot(470, 104, 1.7); sfx('in_dive');
    yield* s.until(2.2, u => { b.x = mix(560, 452, u * u); b.y = mix(10, 176, u * u); });
    pose(101); s.setRag(102, 222); s.shot(270, 244, 1.6);
    const over = s.tick(3);
    yield* s.until(3.3, u => { b.x = mix(560, 98, u); b.y = F - mix(110, 34, Math.sin(u * Math.PI * .7)); wake(-1, 3); if (s.t === over) { sfx('air_pass'); kick(1, .5, -1); } });
    // 왼쪽 끝에서 날개를 꺾어 치솟는다
    s.setBoss(102, 62, F - 64, 1); s.shot(237, 206, 1.35); sfx('air_wing');
    yield* s.until(3.75, u => { b.x = mix(62, 118, u); b.y = F - 64 - 24 * u; });
    pose(104); s.setRag(103, 222); s.move(400, 130, 1.5, 22);
    yield* s.until(4.7, u => { b.x = mix(118, 436, easeOut(u)); b.y = mix(F - 88, 140, easeOut(u)); wake(1, 4); });
    // 팔짱을 끼고 내려다본다
    s.setBoss(105, 436, 140); s.shot(436, 100, 2.1); say('오늘도 무사고.');
    yield* s.until(5.9, (u, t) => { b.y = 140 + Math.sin(t * .1) * 4; });
    s.shot(228, 284, 2.8);
    yield* s.until(6.45);
    m.say = null; b.y = 140; pose(106); s.shot(436, 100, 2.3); sfx('air_rig', .5);
    const kid = prop('foe', 6, { x: 440, y: -60, k: .5 });
    yield* s.until(7.5, u => { kid.y = mix(-60, 64, u * u); });
    // 등에 졸개가 내려앉는다
    pose(107); kid.cell = 0; Object.assign(kid, { vx: 3.2, vy: -7, g: .3, life: 70 });
    s.shot(430, 128, 1.5); sfx('air_bounce'); sfx('in_flail', .85); fx('fx_b', 0, 8, 440, 68, 1, { ground: false, fps: 20 }); kick(1, 1);
    yield* s.until(7.9, u => { b.y = 140 + 16 * u; });
    s.move(414, 238, 1.7, 22);
    yield* s.until(9, (u, t) => { pose(108 + (t >> 2 & 1)); b.y = mix(156, F, u * u); b.x = 436 - 26 * u + Math.sin(t * .5) * 3; });
    s.setBoss(110, 410); sfx('in_splat'); sfx('air_deck'); dust(384, true); dust(438, true); kick(1.6, 1.2);
    yield* s.until(9.75);
    pose(111); s.setRag(104, 222); s.shot(324, 244, 1.55); say('착륙 성공.');
    yield* s.until(10.4);
    s.setRag(105, 222);
    yield* s.until(10.95);
    // 아무 일 없었다는 듯 다시 뜬다
    m.say = null; pose(104); sfx('air_wing'); dust(410, true); s.move(380, 190, 1.35, 14);
    yield* s.go(12, u => { b.y = F - 110 * u * u; });
    yield* s.big(200, 440, 8, HIGH);
  },
  // 땅에 입을 맞추려다 입이 없어서 이마를 댄다.
  *awaken(s) {
    const x = clamp(b.x, 200, 440), side = p.x < x ? -1 : 1;
    s.setBoss(6, x, F, side); s.setRag('idle', clamp(x + side * 140, 40, W - 40), F, -side); s.shot(x, 250, 1.8);
    yield* s.go(26);
    pose(31); s.move(x, 258, 2.2, 26);
    yield* s.go(48);
    s.shot(x, 220, 1.4); pose(32); sfx('air_wing'); sfx('air_rig'); kick(1, .8); fx('fx_a', 0, 8, x, F, 1, { fps: 14 });
    yield* s.go(24, u => hand(u * .6));
    yield* s.go(28, u => { hand(.6 + u * .5); b.y = mix(F, HIGH, easeIO(u)); });
  },
  // 마무리 3초
  *finish(s) {
    const x = clamp(b.x, 240, 400);
    s.setBoss(33, x, F - 70, 1); s.setRag('overhead', x - 40, F - 128); s.shot(x, 176, 1.6); sfx('air_rig', .7);
    yield* s.go(60, (u, t) => {
      if (t === 10) s.hold(10); if (t === 51) s.release();
      p.y = F - 128 - Math.sin(Math.min(1, u * 1.15) * Math.PI * .5) * 34 + (t > 51 ? (t - 51) * 3.6 : 0); b.y = F - 70 + Math.sin(t * .2) * 2;
    });
    pose(34); sfx('crit'); sfx('air_wing'); kick(1.5, 1); fx('fx_b', 0, 8, x, F - 110, 1, { ground: false, fps: 16, k: 1.3 });
    prop('prop_b', 1, { x: x - 10, y: F - 90, vx: -2.6, vy: -5, g: .26, life: 130 });
    prop('prop_b', 2, { x: x + 10, y: F - 90, vx: 3, vy: -6, g: .26, life: 130 });
    yield* s.go(10);
    pose(35); s.move(x, 226, 1.5, 12);
    yield* s.go(9, u => { b.y = mix(F - 70, F + 10, u * u); });
    s.hide.b = true; sfx('air_deck'); kick(1.6, .9); fx('fx_b', 8, 8, x, F, 1, { fps: 12, k: 1.2 }); prop('prop_a', 7, { x });
    yield* s.go(16, u => { p.y = mix(F - 122, F, u * u); });
    s.setRag('idle', x - 66);
    yield* s.go(44);
    const pack = prop('prop_b', 4, { x, y: F });
    sfx('air_bounce');
    yield* s.go(12, u => { pack.y = F - u * 56; });
    pack.cell = 5; sfx('air_rig', .4);
    yield* s.go(56, u => { pack.y = F - 56 - Math.sin(u * 2) * 26; pack.x = x + u * 30; });
  },
};
};
