/* 2장 목욕관리사 추랑이. 미끄러지는 놈은 계속 미끄러진다.
   m.slide가 서 있는 동안 망치에 맞으면 맞은 쪽으로 날아가 벽에 박힌다. 2페이즈에는 벽에서 튕겨 돌아온다.
   몸 그림: 0~11 등장, 12~23 기술, 24~35 물밀대와 마무리. */
window.DUELS.bath = k => {
'use strict';
const { G, m, b, p, n, W, F, clamp, mix, easeOut, easeIO, sfx, kick, dust, stop, say, fx, prop, drop, bump, near, strength, big, wait, go, tell, pose, face, cycle, stroll, hand } = k;
const L = 42, R = W - 42;
const wet = (every = 4, dir = b.dir) => { if (m.t % every === 0) fx('fx_a', 0, 8, b.x, F, dir, { fps: 22 }); };
const chips = (x, dir) => { for (let i = 0; i < 3; i++) prop('prop_b', i ? 7 : 6, { x, y: F - 96 + i * 14, vx: -dir * (1 + i * .7), vy: -2.4 + i * .6, g: .3, life: 80, k: .8, floor: q => { q.vx = 0; } }); };
const facing = i => i.swing ? i.dir : Math.sign(b.x - i.x) || i.dir;

// 맞고 벽까지. seat이면 의자에 앉은 채 날아간다.
function* fly(dir, pow, seat) {
  const wall = dir > 0 ? R : L;
  m.ghost = true; b.dir = -dir; pose(seat ? 35 : 27);
  let v = n.fly[0] + n.fly[1] * pow + m.rally * .6;
  for (let t = 0; t < 90 && (wall - b.x) * dir > v; t++) {
    b.x += dir * v; v = Math.max(9, v * .992);
    b.y = F - Math.sin(Math.min(1, t / 9) * Math.PI) * 12; wet(3, dir);
    yield;
  }
  b.x = wall; b.y = F; b.dir = dir; pose(28);
  const table = n.crash[m.phase], hit = table[Math.min(m.rally, table.length) - 1] + (seat ? n.seat : 0);
  const again = m.phase === 1 && m.rally < table.length;
  sfx('bath_tile'); fx('fx_b', 0, 8, b.x + dir * 6, F - 52, dir, { ground: false, fps: 15 }); chips(b.x + dir * 14, dir);
  big(hit, b.x, b.y - 58, { dir, vertical: .5 });
  yield;
  if (again) { yield* wait(13); yield* back(dir); return; }
  if (m.phase === 0 && m.bigs % 3 === 1) say('바닥 누가 닦았어?');
  else if (m.rally > 2) say('나 좀 잡아 봐.');
  yield* wait(n.stuck);
  m.ghost = false; b.dir = -dir; pose(11);
  yield* wait(18);
}
// 2페이즈: 벽에 튕겨 반대쪽으로 돌아온다. 한 번 더 받아치면 더 세게 박히고, 놓치면 그 힘으로 다음 기술을 시작한다.
function* back(dir) {
  b.dir = -dir; pose(29); m.slide = 'back'; m.touched = false; m.ghost = true;
  sfx('bath_rub', .8); dust(b.x, true);
  let v = n.v.back + m.rally * .8;
  for (let t = 0; t < 90; t++) {
    b.x += b.dir * v; v = Math.max(5, v * .994); wet(3);
    if (t === 14) pose(31);
    bump(n.dmg.back, 42, 66, { shove: b.dir * 6 });
    if (b.x <= L || b.x >= R) break;
    yield;
  }
  m.slide = false; m.early = true;
}
// 의자 위에 앉은 채 혼자 계속 바닥을 젓는다.
function* seated(dir) {
  m.slide = 'seat'; m.ghost = true; b.dir = dir; pose(32); say('손님이 바뀌었는데.');
  sfx('bath_stool');
  let v = 4.2;
  for (let t = 0; t < 96; t++) {
    b.x += dir * v; v *= .97; if (b.x <= L || b.x >= R) dir = -dir;
    b.x = clamp(b.x, L, R); if (v > 1) wet(6, dir);
    yield;
  }
  m.slide = false; pose(23); sfx('bath_stool', .6);
  yield* wait(20);
}
// 양동이를 제 머리에 뒤집어쓰고, 젖은 슬리퍼가 미끄러진다.
function* doused() {
  pose(2); say('아 뜨거… 아 차가워!'); sfx('bath_bucket');
  fx('fx_b', 8, 8, b.x, F, 1, { fps: 13 });
  const pail = prop('prop_b', 1, { x: b.x, y: F - 84, vx: b.dir * 2.4, vy: -4, g: .32, life: 160, floor: q => { q.vx = 0; } });
  yield* wait(30);
  m.slide = 'slip'; m.ghost = true;
  const dir = b.dir;
  for (let t = 0; t < 72; t++) {
    b.x = clamp(b.x + dir * (t < 40 ? 2.6 : 1.2), L, R); wet(7, dir);
    if (t < 50) cycle([8, 9], 8); else pose(10);
    yield;
  }
  m.slide = false; drop(pail); pose(11);
  yield* wait(16);
}
// 물밀대 손잡이를 놓지 않아 봉을 따라 한 바퀴 돌아 벽에 꽂힌다.
function* pole() {
  const wall = b.x > W / 2 ? R : L, dir = b.x > W / 2 ? 1 : -1;
  m.ghost = true; say('저거 새로 산 건데.'); pose(26);
  prop('prop_b', 3, { x: wall - dir * 24, dir, life: 130 });
  yield* wait(12, (t, u) => { b.y = F - Math.sin(u * Math.PI) * 74; if (t > 3) pose(27); b.dir = t < 6 ? dir : -dir; });
  b.x = wall; b.y = F; b.dir = dir; pose(28); sfx('bath_tile'); kick(1.2, .5, dir);
  fx('fx_b', 0, 8, b.x + dir * 6, F - 52, dir, { ground: false, fps: 15 }); chips(b.x + dir * 14, dir);
  yield* wait(n.stuck);
  b.dir = -dir; pose(11);
  yield* wait(14);
}

return {
  first: 'towel',
  shouts: ['힘 빼세요.', '등 주세요.', '아직 안 밀었어.', '바닥 누가 닦았어?', '나 좀 잡아 봐.', '오늘 일당은?'],
  settle() { G.addGear('stool', 320); },
  *rest(t) { m.rally = 0; yield* stroll(t, { keep: 190, cells: m.phase ? [6, 31] : [6, 7], idle: 4 }); },

  hit(i) {
    if (i.skill) return;
    const dir = facing(i);
    if (m.open === 'douse') { go(doused()); return; }
    if (m.open === 'mop' && (i.level || i.finished || i.plunge)) { go(pole()); return { big: n.mop }; }
    if (!m.slide) return;
    if (m.slide === 'ride' && dir !== b.dir && !i.level && !i.finished && !i.plunge) { sfx('bath_stool'); stop(4); return 0; }
    const seat = m.slide === 'ride' || m.slide === 'seat';
    m.rally++;
    sfx('bath_rub'); stop(5);
    go(fly(dir, strength(i), seat));
  },

  // 목욕 의자를 발밑으로 보내면 엉덩이부터 앉는다.
  start() {
    m.onGear = o => {
      if (o.kind !== 'stool' || Math.abs(o.v) < 2.5 || Math.abs(o.x - b.x) > 46 || b.y < F - 30) return false;
      const dir = Math.sign(o.v);
      if (!m.slide || m.slide === 'seat') { o.x -= dir * 10; o.v *= -.5; sfx('bath_stool', .7); return true; }
      o.off = 240; o.back = b.x < W / 2 ? 430 : 210;
      stop(4); go(seated(dir));
      return true;
    };
  },

  moves: {
    // 등 좀 줘.
    *towel() {
      face(); pose(12); sfx('bath_towel');
      yield* wait(tell(n.tell.towel), t => { if (t < 18) face(); });
      m.slide = 'towel'; pose(13); sfx('bath_rub');
      const dir = b.dir;
      for (let t = 0; t < 90 && (dir > 0 ? b.x < R : b.x > L); t++) {
        b.x += dir * n.v.towel; wet(3);
        if (bump(n.dmg.towel, 46, 72, { dx: 16, shove: dir * 9 })) say('거긴 등 아닌데?');
        yield;
      }
      pose(10);
      yield* wait(26, () => { wet(6); });
      m.slide = false; pose(11);
      yield* wait(14);
    },
    // 냉수 마찰.
    *bucket() {
      const T = tell(n.tell.bucket);
      face(); pose(15); sfx('bath_bucket', .4);
      yield* wait(T, t => { if (t < T - 20) face(); if (t >= T - n.douse) m.open = 'douse'; });
      m.open = null; pose(16); sfx('bath_bucket');
      prop('fx_a', 8, { n: 3, from: 9, fps: 10, x: b.x + b.dir * 46, dir: b.dir, vx: b.dir * n.v.wave, hurt: n.dmg.water, w: 58, h: 26, shove: b.dir * 7, life: 110 });
      if (m.phase) { yield* wait(24); prop('fx_a', 8, { n: 3, from: 9, fps: 10, x: b.x + b.dir * 46, dir: b.dir, vx: b.dir * n.v.wave * 1.25, hurt: n.dmg.water, w: 58, h: 26, shove: b.dir * 7, life: 90 }); sfx('bath_bucket', .7); }
      yield* wait(18);
      pose(17);
      yield* wait(28);
    },
    // 발 조심.
    *foot() {
      face(); pose(18); sfx('bath_rub', .5);
      const T = tell(n.tell.foot);
      yield* wait(T, t => { if (t < T - 24) { face(); b.x = clamp(b.x + b.dir * 1.6, 60, W - 60); } });
      dust(b.x + b.dir * 20, true); sfx('bath_rub');
      if ((p.x - b.x) * b.dir < -4) {
        // 뒤로 넘어가면 혼자 다리를 쫙 벌린 채 미끄러진다.
        m.slide = 'split'; m.ghost = true; pose(19); say('원래 여기까지 돼.');
        const dir = b.dir;
        yield* wait(66, t => { b.x = clamp(b.x + dir * (2.4 - t * .03), L, R); wet(6, dir); });
        m.slide = false; pose(20);
        yield* wait(20);
        return;
      }
      prop('prop_a', 6, { x: b.x + b.dir * 34, dir: b.dir, vx: b.dir * n.v.soap, hurt: n.dmg.soap, w: 22, h: 16, life: 90 });
      const dir = b.dir;
      yield* wait(12, t => { b.x = clamp(b.x + dir * (7 - t * .5), L, R); bump(n.dmg.foot, 70, 52, { dx: 26, shove: dir * 8 }); wet(3); });
      pose(20);
      yield* wait(26);
    },
    // 세신 특급.
    *ride() {
      face(); pose(21); sfx('bath_stool', .7);
      yield* wait(tell(n.tell.ride), t => { if (t < 20) face(); });
      const dir = b.dir;
      m.slide = 'ride'; m.ghost = true; pose(22); sfx('bath_stool');
      for (let t = 0; t < 100 && (dir > 0 ? b.x < R : b.x > L); t++) {
        b.x += dir * n.v.ride; wet(3);
        bump(n.dmg.ride, 66, 34, { dx: 6, shove: dir * 12 });
        yield;
      }
      m.slide = false; pose(23); sfx('bath_stool'); kick(.6, .3, dir);
      yield* wait(38);
    },
    // 물기 제거.
    *mop() {
      face(); pose(24); sfx('bath_rub', .6);
      yield* wait(tell(n.tell.mop), t => { if (t < 20) face(); });
      const dir = b.dir;
      m.ghost = true; pose(25);
      for (let t = 0; t < 110 && (dir > 0 ? b.x < R - 20 : b.x > L + 20); t++) {
        b.x += dir * n.v.mop; wet(3); if (t % 16 === 0) sfx('bath_rub', .5);
        bump(n.dmg.mop, 62, 38, { dx: 26, shove: dir * 10 });
        yield;
      }
      pose(26); m.open = 'mop'; m.ghost = false; sfx('bath_stool'); kick(.7, .3, dir);
      yield* wait(n.mopStuck, t => { b.x += t % 12 < 6 ? .5 : -.5; });
      m.open = null; pose(11);
      yield* wait(12);
    },
  },

  // 등장. until의 숫자는 도입곡 bath_in(제작기록/노래/곡/장면.js)의 박 번호다. 열여섯째 박에 큰 컷이 꽂힌다
  *enter(s) {
    // 슬리퍼 한 짝이 혼자 온다
    s.setRag('idle', 200); s.shot(290, 260, 1.85); s.move(224, 270, 2.6, 58); sfx('in_skid', .5);
    const shoe = prop('prop_a', 5, { x: 600 });
    yield* s.until(2.9, u => { shoe.x = mix(600, 236, easeOut(u)); });
    s.setRag(105, 200);
    yield* s.until(3.5);
    s.setRag(111, 204); sfx('bath_stool', .5);
    yield* s.until(4, u => { shoe.x = mix(236, 248, easeOut(u * 1.4)); });
    // 거품 속에서 뿔이 올라온다
    s.setBoss(100, 452); s.shot(452, 262, 2.2); sfx('bath_rub', .5);
    yield* s.until(5);
    pose(101); s.move(452, 264, 2.7, 16); sfx('bath_rub', .4);
    yield* s.until(6);
    // 솟구쳐서 한 바퀴 돌고 수건을 펼치며 내려선다
    pose(102); s.setRag(100, 204); s.shot(396, 204, 1.32); sfx('in_burst'); fx('fx_b', 8, 8, 452, F, 1, { fps: 16, k: 1.15 }); kick(.9, .9);
    yield* s.until(6.55);
    pose(103); sfx('in_spin', .8);
    yield* s.until(7.25, u => { b.y = F - 34 * Math.sin(u * Math.PI / 2); b.x = mix(452, 446, u); });
    pose(104); sfx('bath_towel');
    yield* s.until(8, u => { b.y = F - 60 + 110 * u * u; b.x = mix(446, 436, u); });
    s.setBoss(105, 436); sfx('in_splat', .7); dust(436, true); kick(1, 1);
    yield* s.until(8.5);
    pose(106);
    yield* s.until(9);
    // 인사하다가 제 발을 본다
    pose(107); s.shot(424, 250, 2); sfx('in_bow'); say('어서 오세요.');
    yield* s.until(10.5);
    m.say = null; pose(108); s.shot(426, 276, 2.8);
    yield* s.until(11.1);
    // 한 발로 깡충깡충 슬리퍼를 가지러 간다
    s.setRag('idle', 204); s.shot(326, 244, 1.6);
    for (const beat of [11.4, 11.72, 12.1]) {
      const x = b.x; pose(109);
      yield* s.until(beat, u => { b.x = x - 18 * u; b.y = F + 18 - 46 * u * (1 - u); });
      dust(b.x); sfx('bath_stool', .45);
    }
    // 비누를 밟았다. 멈출 데가 라그 망치뿐이다
    s.setBoss(110, b.x); sfx('in_flail'); sfx('in_skid'); say('어 어 어.');
    const from = b.x, hit = s.tick(13.25);
    yield* s.until(13.25, (u, t) => { b.x = mix(from, 262, u); pose(110 + (t >> 2 & 1)); wet(5, -1); if (s.t === hit - 18) s.setRag('overhead', 204); });
    m.say = null; pose(27); sfx('rag_contact'); sfx('in_splat', .6); kick(1.2, .4); s.move(520, 240, 1.6, 14);
    yield* s.until(14, u => { b.x = mix(262, R, u); b.y = F - 46 * u * (1 - u); wet(4, 1); });
    s.setBoss(28, R, F, 1); sfx('bath_tile'); kick(1.4, .6); chips(R + 12, 1); fx('fx_b', 0, 8, R + 6, F - 52, 1, { ground: false, fps: 16 });
    yield* s.until(14.75);
    // 벽에서 내려와 수건을 고쳐 멘다
    s.setBoss(106, R - 44); s.setRag(104, 204); s.move(512, 248, 1.9, 18); sfx('bath_towel', .8);
    yield* s.big(200, 440, 4);
  },
  // 제 발을 한참 들여다보다가 슬리퍼를 벗어 던진다.
  *awaken(s) {
    b.x = clamp(b.x, 200, 440); const x = b.x, side = p.x < x ? -1 : 1;
    s.setRag('idle', x + side * 130, F, -side); s.setBoss(11, x, F, side);
    s.shot(x, 250, 1.8);
    yield* s.go(34);
    s.setBoss(30, x, F, side); s.move(x, 256, 2.1, 30); sfx('bath_rub', .5);
    yield* s.go(34);
    prop('prop_a', 5, { x, y: F - 40, vx: side * 5, vy: -5, g: .32, life: 90, floor: q => { q.vx *= .3; sfx('bath_stool', .6); } });
    prop('prop_a', 5, { x: x - side * 10, y: F - 30, vx: -side * 4, vy: -6, g: .32, life: 90, floor: q => { q.vx *= .3; } });
    s.shot(x, 236, 1.5); s.setBoss(31, x, F, side); sfx('bath_tile', .5); kick(1, .7); dust(x, true);
    yield* s.go(44, u => hand(u * 1.05));
  },
  // 마무리 3초
  *finish(s) {
    const x = clamp(b.x, 250, 390);
    s.setBoss(33, x, F, -1); s.setRag('overhead', x - 66); s.shot(x - 20, 242, 1.75); s.move(x - 10, 244, 1.95, 60);
    sfx('bath_towel');
    yield* s.go(66, (u, t) => { b.x = x + Math.sin(t * 1.7) * u * 1.6; if (t % 18 === 9) sfx('bath_rub', .5); if (t === 10) s.hold(10); if (t === 57) s.release(); });
    pose(34); sfx('crit', .8); sfx('bath_towel'); kick(1.4, .5);
    prop('prop_b', 4, { x: x - 14, y: F - 40, vx: -2.4, vy: -4, g: .16, life: 110 });
    prop('prop_b', 5, { x: x + 14, y: F - 40, vx: 2.6, vy: -5, g: .16, life: 110 });
    yield* s.go(9);
    pose(35); s.shot(410, 214, 1.25);
    yield* s.go(15, u => { b.x = mix(x, W + 60, u); b.y = F - Math.sin(u * 2.2) * 34; });
    s.hide.b = true; sfx('bath_tile'); kick(1.6, .7); chips(W - 18, 1); chips(W - 30, 1);
    fx('fx_b', 0, 8, W - 24, F - 60, 1, { ground: false, fps: 13, k: 1.3 });
    yield* s.go(44);
    s.setRag('idle', x - 66);
    const seat = prop('prop_a', 4, { x: W + 30 });
    s.move(420, 250, 1.7, 40); sfx('bath_stool', .6);
    yield* s.go(46, u => { seat.x = mix(W + 30, 470, easeOut(u)); });
    sfx('bath_stool', .4);
    yield* s.go(44);
  },
};
};
