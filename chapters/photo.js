/* 5장 사진사 추랑이. 찍히는 순간만 가만히 있는다.
   snap(self): 네모 틀이 좁아지고 찰칵. 라그가 움직였으면 은빛 라그가 사진에서 튀어나와 라그를 친다.
   self이면 사진사 자신이 움직이다 찍힌 것이라, 라그가 멈춰 있었다면 사진사가 굳고 모아친 망치가 크게 들어간다.
   몸 그림: 0~11 촬영, 12~23 렌즈·빗·커튼·거울, 24~35 셔터와 마무리. */
window.DUELS.photo = k => {
'use strict';
const { G, m, b, p, n, rng, W, F, clamp, mix, easeOut, easeIO, sfx, kick, dust, stop, say, fx, prop, drop, bump, wait, go, tell, pose, face, cycle, stroll, hand } = k;
const L = 44, R = W - 44;
const glass = () => G.gadgets.find(o => o.kind === 'mirror' && (o.x - b.x) * (o.x - p.x) < 0);

// 셔터가 닫힐 때 라그가 하던 일. 0 달리기 1 뛰기 2 대시 3 휘두르기, 멈췄으면 -1
function motion() {
  const a = p.attack;
  if (p.dash > 0) return 2;
  if (a && !a.holding && !(a.landed && p.landAt !== G.frame && a.t > a.def.wind + 6)) return 3;
  if (!p.onGround || p.plunge) return 1;
  return m.pace > n.still ? 0 : -1;
}
// 사진에서 튀어나온 은빛 라그
function ghost(row, x, dmg = n.dmg.echo) {
  const paper = prop('prop_b', 7, { x, y: F - 34, k: .9, life: n.echoWarn + 8 });
  sfx('photo_print');
  const dir = Math.sign(p.x - x) || 1, far = Math.max(120, Math.abs(p.x - x)), air = far / n.v.echo;
  prop('fx_a', row * 4, { x, y: F, dir, still: n.echoWarn, hurt: dmg, w: row === 3 ? 62 : 40, h: 46, from: row * 4, n: 3, once: true, fps: 60 / Math.max(8, air / 3),
    vx: dir * n.v.echo, vy: row === 1 ? -air * .18 : 0, g: row === 1 ? .36 : 0, life: air + 16, wait: true, shove: dir * 7, ghost: true });
  return paper;
}
const shutterAt = (row, self) => {
  sfx('photo_shutter'); m.finder = { k: 1, at: m.t, done: true, bad: row >= 0 }; kick(.3, .3); stop(3);
  prop('prop_b', row >= 0 ? 1 : self ? 2 : 0, { x: b.x + b.dir * 30, y: F - 50, vx: b.dir * 1.2, vy: -2, g: .1, life: 40, k: .55 });
  if (row >= 0) say('방금 움직였죠?');
};
// 네모 틀이 라그에게 좁아진다. each는 그동안 사진사가 하는 일.
function* focus(ticks, each) {
  m.finder = { k: 0, at: m.t };
  sfx('photo_bulb', .5);
  yield* wait(ticks, (t, u) => { m.finder.k = u; m.quiet = t > ticks - 16; return each?.(t, u); });
  m.quiet = false;
}
function* snap(self, own, each) {
  const need = m.phase ? 2 : 1;
  let clean = true;
  for (let i = 0; i < need; i++) {
    yield* focus(i ? n.second - 12 : n.focus, each);
    const row = motion();
    shutterAt(row, self);
    if (row >= 0) { clean = false; ghost(row, b.x + b.dir * 34); }
    // 두 장 찍을 때는 첫 사진의 공격이 사이를 지나간다.
    else if (i + 1 < need) ghost(own.first ?? 0, b.x + b.dir * 34, n.dmg.ghost);
    yield* wait(12, each);
  }
  m.finder = null;
  if (self && clean) { go(caught(own)); return; }
  yield* wait(self ? 16 : 24);
}
// 사진 속 사진사가 진짜 사진사를 붙든다.
function* caught(own) {
  m.ghost = false; m.open = 'caught'; m.tapped = false; m.own = own;
  sfx('photo_print'); if (own.line) say(own.line);
  fx('fx_b', own.row * 4, 4, b.x + b.dir * 12, b.y - 40, -b.dir, { ground: false, fps: 9, k: .8 });
  pose(own.pose); kick(.6, .3); dust(b.x, true);
  yield* wait(n.caught[m.phase], t => { if (t < 10) b.x = clamp(b.x - b.dir * (1 - t / 10) * 3, L, R); else b.x += t % 8 < 4 ? .35 : -.35; });
  m.open = null; pose(26);
  yield* wait(14);
}
function* folded() {
  m.ghost = true; pose(27); sfx('photo_bellows'); sfx('photo_lens', .5);
  const dir = Math.sign(b.x - p.x) || 1;
  yield* wait(20, (t, u) => { b.x = clamp(b.x + dir * 6 * (1 - u), L, R); b.y = F - Math.sin(u * Math.PI) * 18; });
  b.y = F; dust(b.x, true); pose(31);
  yield* wait(34);
  pose(26);
  yield* wait(10);
}
// 받아쳐서 비틀거리는 동안 자기 셔터가 눌린다.
function* parried(own) {
  const dir = -b.dir;
  m.ghost = true; pose(own.pose);
  yield* snap(true, own, t => { if (t < 26) b.x = clamp(b.x + dir * (2.6 - t * .1), L, R); });
}

return {
  first: 'lens',
  shouts: ['자연스럽게.', '힘 좀 빼세요.', '방금 움직였죠?', '저는 원래 이래요.', '한 장만 더.', '원본 지워 줘.'],
  clear() { m.finder = null; m.quiet = false; },
  start() { m.pace = 0; m.wasX = p.x; },
  settle() { m.wasX = p.x; G.addGear('mirror', 320); },
  each() { m.pace = m.pace * .5 + Math.abs(p.x - m.wasX) * .5; m.wasX = p.x; },
  *rest(t) { m.finder = null; m.quiet = false; yield* stroll(t, { keep: 210, v: 1.4, cells: [4, 11], idle: 6 }); },

  hit(i) {
    if (i.skill) return;
    if (m.open === 'caught') {
      if (i.level || i.finished || i.plunge) {
        fx('fx_c', 0, 8, b.x, b.y - 42, p.facing, { ground: false, fps: 16, k: 1 }); sfx('photo_lens');
        go(folded());
        return { big: n.big };
      }
      if (!m.tapped) { m.tapped = true; return n.tap; }
      return;
    }
    const own = m.open;
    if (own && own.parry && i.dir !== b.dir) { sfx('clash_hit'); stop(7); go(parried(own)); return; }
  },

  moves: {
    // 조금만 왼쪽.
    *lens() {
      face(); pose(12); sfx('photo_bellows');
      yield* wait(tell(n.tell.lens), t => { if (t < 24) face(); });
      const dir = b.dir;
      m.open = { parry: true, pose: 27, row: 0, line: '그 왼쪽이 아닌데.', first: 0 }; pose(13); sfx('photo_bellows');
      yield* wait(34, t => { b.x = clamp(b.x + dir * (t < 24 ? 6.4 : 2), L, R); bump(n.dmg.lens, 88, 50, { dx: 34, shove: dir * 8 }); });
      m.open = null; pose(14);
      yield* wait(10);
      pose(8);
      yield* snap(false, { first: 0 });
    },
    // 어깨 펴세요.
    *comb() {
      face(); pose(15);
      yield* wait(tell(n.tell.comb), t => { if (t < 26) face(); });
      const dir = b.dir;
      m.open = { parry: true, pose: 28, row: 1, line: '볼륨은 살았네.', first: 2 }; m.ghost = true; pose(16); sfx('air_pass', .5);
      for (let t = 0; t < 64 && (dir > 0 ? b.x < R : b.x > L); t++) { b.x += dir * n.v.comb; bump(n.dmg.comb, 74, 44, { dx: 22, shove: dir * 8 }); yield; }
      m.open = null; pose(17);
      yield* wait(8);
      face(); pose(8);
      yield* snap(false, { first: 2 });
    },
    // 배경 바꿀게요. 커튼을 뚫고 반대쪽으로 넘어가 서면 사진사 혼자 뒷걸음치다 찍힌다.
    *curtain() {
      face(); pose(18); sfx('photo_bellows', .6);
      const T = tell(n.tell.curtain), dir = b.dir;
      const c = prop('curtain', 0, { x: b.x - dir * 40, y: F, dir, w: 46, h: 120, k: .62 });
      yield* wait(T, t => { c.cell = t > T - 14 ? 1 : 0; });
      pose(19); sfx('air_pass', .7); m.ghost = true;
      Object.assign(c, { vx: dir * n.v.curtain, hurt: n.dmg.curtain, shove: dir * 10, life: 120, touch: () => { m.swept = true; } });
      m.swept = false;
      for (let t = 0; t < 110; t++) {
        c.cell = 2 + (Math.floor(t / 9) & 1); c.hurt = c.hurt && n.dmg.curtain;
        b.x = clamp(b.x + dir * 1.5, L, R);
        if ((c.x - p.x) * dir > 46) break;
        yield;
      }
      if (m.swept) { face(); pose(8); yield* snap(false, { first: 0 }); return; }
      say('사람 어디 갔어요?');
      yield* snap(true, { pose: 29, row: 2, line: '커튼이 저를 찍었어요.', first: 0 }, t => { pose(t % 16 < 8 ? 19 : 4); b.x = clamp(b.x + dir * .8, L, R); });
    },
    // 거울 보고 계세요. 거울이 사이에 있으면 자기 모습을 찍는다.
    *mirror() {
      face(); pose(21);
      yield* wait(tell(n.tell.mirror) - 12);
      const goal = p.x < W / 2 ? R - 6 : L + 6, dir = Math.sign(goal - b.x) || 1;
      b.dir = dir; m.ghost = true;
      for (let t = 0; t < 70 && Math.abs(goal - b.x) > 8; t++) { b.x += dir * 7.4; cycle([22, 4], 7); yield; }
      face(); pose(23); sfx('photo_bellows');
      let seen = null;
      yield* wait(tell(38), () => { seen = glass(); m.aim = seen; });
      m.aim = null;
      if (seen) {
        seen.show = m.t;
        yield* snap(true, { pose: 30, row: 3, line: '저 사람 누구야?', first: 0 }, t => { pose(t % 12 < 6 ? 25 : 23); });
        return;
      }
      const go1 = b.dir; pose(13); sfx('photo_bellows'); m.open = { parry: true, pose: 27, row: 0, line: '저 사람 누구야?', first: 0 };
      for (let t = 0; t < 80 && (go1 > 0 ? b.x < R : b.x > L); t++) { b.x += go1 * n.v.camera; bump(n.dmg.camera, 76, 54, { dx: 20, shove: go1 * 10 }); yield; }
      m.open = null; pose(14);
      yield* wait(26);
    },
    // 하나, 둘. 가짜로 쥐었다 편다. 참지 못하고 먼저 치면 그 망치가 돌아온다.
    *two() {
      face(); pose(24);
      yield* wait(tell(n.tell.two));
      const times = 1 + (rng() < .5 ? 1 : 0) + (m.phase && rng() < .5 ? 1 : 0);
      for (let i = 0; i < times; i++) {
        const hold = n.fake[0] + Math.floor(rng() * (n.fake[1] - n.fake[0]));
        pose(7); m.finder = { k: 0, at: m.t }; sfx('photo_bulb', .6);
        for (let t = 0; t < hold; t++) {
          m.finder.k = Math.min(.8, t / hold);
          if (p.attack && !p.attack.holding && p.attack.t > 4) {
            pose(8); shutterAt(3, false); ghost(3, b.x + b.dir * 34); say('셋은 속으로 했어.');
            yield* wait(44);
            m.finder = null;
            return;
          }
          yield;
        }
        pose(9); m.finder.k = .2;
        yield* wait(16);
      }
      yield* snap(true, { pose: 31, row: 3, line: '셋은 속으로 했어.', first: 0 }, t => { pose(25); if (t < 30) b.x = clamp(b.x + b.dir * .8, L, R); });
    },
  },

  // 등장. until의 숫자는 도입곡 photo_in(제작기록/노래/곡/장면.js)의 박 번호다. 열여섯째 박에 큰 컷이 꽂힌다
  *enter(s) {
    const click = (n, x, y, tilt, w = 168) => { sfx('photo_shutter'); sfx('in_snap', .6); kick(.35, .2); m.snaps.push({ n, x, y, tilt, w, at: m.t + 2 }); };
    m.snaps = [];
    // 라그 옆의 천 덩어리가 꿈틀거린다
    s.setRag('idle', 232); s.setBoss(100, 330); s.shot(284, 262, 2.1);
    yield* s.until(.7);
    pose(101); sfx('in_drape', .4);
    yield* s.until(.95);
    pose(100);
    yield* s.until(1.15);
    pose(101); s.setRag(105, 232); sfx('in_drape', .5);
    yield* s.until(1.5);
    pose(102); s.setRag(112, 226); s.shot(300, 244, 1.8); sfx('in_drape'); kick(.7, .5);
    yield* s.until(2.1);
    pose(103); sfx('in_spin', .7);
    yield* s.until(3, u => { b.x = mix(330, 356, u); b.y = F - 22 * Math.sin(u * Math.PI); });
    b.y = F; pose(104); s.setRag(104, 228); s.shot(306, 250, 2); say('그대로 계세요.');
    yield* s.until(4.05);
    // 셔터 셋. 라그는 세 번 다 이상하게 찍힌다
    m.say = null; pose(105);
    yield* s.until(4.5, u => { b.x = mix(356, 316, easeOut(u)); });
    click(0, 150, 112, -.13);
    yield* s.until(5);
    s.setRag(109, 228); pose(103); sfx('in_coat', .6); s.move(230, 246, 1.8, 14);
    yield* s.until(5.6, u => { b.x = mix(316, 146, u); b.y = F - 64 * u * (1 - u); });
    b.y = F; b.dir = 1; pose(106);
    yield* s.until(6);
    click(1, 500, 126, .1);
    yield* s.until(6.45);
    s.setRag(110, 228); pose(107); sfx('in_spin', .6); s.move(262, 214, 1.5, 18);
    yield* s.until(7.5, u => { b.x = mix(146, 300, u); b.y = F + 80 - 106 * Math.sin(u * Math.PI * .6); b.dir = b.x < 228 ? 1 : -1; });
    click(2, 326, 218, -.04, 190);
    yield* s.until(8.2, u => { b.x = mix(300, 372, u); b.y = F - 21 + 112 * u * u; });
    // 건질 게 없다
    s.setBoss(108, 376); dust(376); s.shot(368, 248, 2.1);
    yield* s.until(8.6);
    for (const q of m.snaps) q.gone = m.t;
    yield* s.until(9.25);
    pose(109); sfx('photo_print'); say('전부 다시 찍을게요.');
    for (let i = 0; i < 3; i++) prop('prop_b', 0, { x: 398 + i * 4, y: F - 60, vx: 1.8 + i * 1.3, vy: -3.4 - i * .8, g: .15, life: 66, k: .27 });
    yield* s.until(10.4);
    // 지나가던 조수가 대신 찍힌다
    m.say = null; s.setRag(104, 228); s.setBoss(105, 394); s.shot(300, 226, 1.4);
    const kid = prop('foe', 1, { x: 88, y: F, k: .5 });
    yield* s.until(12, (u, t) => { kid.x = mix(88, 304, u); kid.cell = 1 + (t >> 3 & 1); });
    kid.cell = 0; m.finder = { k: 1, at: m.t, done: true, x: 304, y: F - 24 }; sfx('photo_shutter'); kick(.4, .3);
    yield* s.until(12.6);
    m.finder = null; sfx('photo_print');
    const paper = prop('prop_b', 0, { x: 354, y: F - 22, k: .25 });   // 사진기에서 나오면서 커진다
    yield* s.until(13.25, u => { paper.x = mix(354, 322, u * u); paper.y = mix(F - 22, F + 14, u); paper.k = mix(.25, .85, u); });
    drop(paper); s.setRag(112, 222); Object.assign(kid, { cell: 11, vx: -8, vy: -5, g: .24, life: 70 });
    fx('fx_b', 0, 4, 328, F - 40, -1, { ground: false, fps: 14, k: .5 }); sfx('rag_contact'); kick(1.2, .5, -1);
    yield* s.until(13.8);
    // 렌즈를 돌려 끼운다. 이번엔 진짜다
    s.setBoss(110, 400); s.setRag(104, 226); s.shot(402, 250, 2.1); sfx('photo_lens');
    yield* s.until(14.6);
    pose(111); s.move(398, 246, 2.4, 20); sfx('photo_bellows');
    yield* s.big(200, 440, 6);
  },
  // 방금 찍힌 자기 사진을 접어 주머니에 넣는다.
  *awaken(s) {
    const x = clamp(b.x, 200, 440), side = p.x < x ? -1 : 1;
    s.setBoss(11, x, F, side); s.setRag('idle', clamp(x + side * 140, 40, W - 40), F, -side); s.shot(x, 250, 1.9); sfx('photo_print', .5);
    yield* s.go(48);
    pose(32); sfx('photo_bellows', .5);
    yield* s.go(40);
    pose(33); s.shot(x, 236, 1.55); sfx('photo_shutter', .7); kick(.8, .5);
    yield* s.go(46, (u, t) => { hand(u * 1.05); if (t === 22) sfx('photo_shutter', .7); });
  },
  // 마무리 3초
  *finish(s) {
    const x = clamp(b.x, 250, 390);
    s.setBoss(34, x, F, -1); s.setRag('overhead', x - 66); s.shot(x - 26, 240, 1.7); s.move(x - 14, 244, 2, 50);
    yield* s.go(52, (u, t) => { if (t === 10) s.hold(10); if (t === 43) s.release(); if (t === 40) { m.finder = { k: 1, at: m.t, done: true }; sfx('photo_shutter'); } });
    m.finder = null; sfx('crit'); sfx('photo_lens'); kick(1.5, .6); fx('fx_c', 0, 8, x, F - 44, 1, { ground: false, fps: 14, k: 1.1 });
    prop('prop_b', 6, { x: x + 6, y: F - 44, vx: 2.4, vy: -6, g: .3, life: 90 });
    yield* s.go(8);
    pose(35); sfx('photo_bellows');
    yield* s.go(26);
    s.hide.b = true; dust(x, true);
    const paper = prop('prop_b', 1, { x, y: F - 20, k: .7 });
    s.setRag('idle', x - 66); s.move(560, 130, 1.8, 46); sfx('photo_print');
    yield* s.go(44, u => { paper.x = mix(x, 564, easeIO(u)); paper.y = mix(F - 20, 146, easeIO(u)) - Math.sin(u * Math.PI) * 34; paper.k = mix(.7, .5, u); });
    drop(paper); prop('prop_b', 5, { x: 564, y: 162, k: .9 }); sfx('photo_shutter', .5);
    yield* s.go(64);
  },
};
};
