/* 4장 선장 추랑이. 힘껏 당길 때 놔 준다.
   줄이 감기면 라그는 Z로 버티고(m.tug), 선장의 두 발이 뜨는 동안 Z를 놓으면 선장이 날아간다.
   날아가는 동안(m.slide='fly') 맞으면 크게 들어간다.
   몸 그림: 0~11 등장과 당기기, 12~23 작살·닻·질주·낚시, 24~35 날아차기와 마무리. */
window.DUELS.sea = k => {
'use strict';
const { G, m, b, p, n, rng, W, F, clamp, mix, easeOut, easeIO, sfx, kick, dust, stop, say, fx, prop, drop, bump, hurt, ragBox, overlap, wait, go, tell, pose, face, cycle, walkTo, stroll, struck, hand } = k;
const L = 40, R = W - 40;
const posts = () => G.gadgets.filter(o => o.kind === 'post' && o.state === 'idle');
const between = () => posts().find(o => (o.x - p.x) * (o.x - b.x) < 0);
const span = r => r[0] + Math.floor(rng() * (r[1] - r[0] + 1));

// 줄다리기. fish는 처음에 당기는 척만 한다.
function* tug(kind) {
  const h = m.tug = { kind }; m.grit = true; m.ghost = true;
  Object.assign(p, { attack: null, charge: 0, charged: 0, attackBuf: 0, vx: 0, dash: 0 });
  const side = Math.sign(b.x - p.x) || 1;
  p.facing = side; b.dir = -side; m.rope = { to: p, state: 0 };
  sfx('sea_reel'); sfx('grit_push', .6); kick(.6, .2, side);
  if (Math.abs(b.x - p.x) < 130) yield* wait(12, () => { b.x = clamp(b.x + side * 5, L, R); });
  let post = null;
  // 말뚝이 사이에 있으면 한 번은 대신 버텨 준다.
  const slipped = () => {
    if (post || m.keys.attack) return false;
    post = between();
    if (!post) return true;
    m.tug = null; m.grit = false; m.rope.post = post; post.taut = true; sfx('sea_strain'); say('말뚝도 선원이었어?');
    return false;
  };
  const drag = t => { if (!post) p.x = clamp(p.x + side * .5, 24, W - 24); b.x += t % 6 < 3 ? .8 : -.8; };
  const lose = (dmg, line) => { if (post) post.taut = false; go(yank(dmg, line, side)); };
  if (kind === 'fish' || m.phase && rng() < .3) {
    pose(21); yield* wait(22, drag);
    pose(22); sfx('sea_strain', .5);
    for (let t = 0; t < n.fake; t++) { drag(t); if (slipped()) { lose(n.dmg.yank, '그쪽에서 당겼잖아.'); return; } yield; }
  }
  const T = span(n.pull[m.phase]);
  for (let t = 0; t < T; t++) {
    pose(t < T * .45 ? 8 : 9); m.rope.state = t < T * .6 ? 0 : 1; drag(t);
    if (t % 20 === 0) sfx('sea_reel', .5);
    if (slipped()) { lose(n.dmg.yank, '그쪽에서 당겼잖아.'); return; }
    yield;
  }
  if (m.phase && !post && kind !== 'fish' && rng() < n.letGoOdds) {
    // 2페이즈: 선장이 먼저 손을 놓는다. 같이 놓으면 달려드는 선장을 정면에서 받는다.
    pose(27); sfx('sea_strain', .7);
    yield* wait(10, () => { if (!m.keys.attack) h.off = true; });
    pose(28); m.rope.state = 2;
    for (let t = 0; t < n.letGo; t++) { if (h.off || !m.keys.attack) { go(rush(side)); return; } yield; }
    lose(n.dmg.late, '아직 놓지 마.');
    return;
  }
  pose(10); m.rope.state = 1; m.open = 'feet'; sfx('sea_strain'); kick(.4, .4, side);
  if (post) m.open = 'post';
  const open = n.window[m.phase] + (post ? 14 : 0), y0 = b.y;
  for (let t = 0; t < open; t++) {
    b.y = y0 - Math.sin(Math.min(1, t / 8) * Math.PI / 2) * 9;
    if (!post && !m.keys.attack) { b.y = F; go(launched(side, kind)); return; }
    yield;
  }
  b.y = F;
  if (post) { post.taut = false; m.rope = null; pose(11); sfx('sea_brass', .5); yield* wait(40); return; }
  lose(n.dmg.late, '전원 당겨!');
}
// 너무 일찍 놓거나 너무 오래 버티면 라그가 낚인다.
function* yank(dmg, line, side) {
  say(line); pose(11); sfx('sea_reel'); m.ghost = true;
  hurt(dmg, p.x - side * 30, side * 9);
  yield* wait(8);
  pose(4);
  yield* wait(38);
}
// 힘이 빠진 선장이 난간까지 날아갔다가 라그 쪽으로 튕겨 돌아온다.
function* launched(side, kind, extra = 0) {
  m.ghost = true; m.extra = extra; pose(11); sfx('grit_win', .8); sfx('sea_brass', .5); kick(1, .5, side); stop(5);
  if (kind === 'fish') { go(wrapped(side)); return; }
  m.slide = 'fly'; m.rope = null;
  const wall = side > 0 ? R : L;
  for (let t = 0; t < 40 && Math.abs(b.x - wall) > 9; t++) { b.x += side * 11; b.y = F - Math.sin(Math.min(1, t / 26) * Math.PI) * 30; b.dir = -side; yield; }
  b.x = wall; sfx('sea_anchor', .5); kick(.8, .3, side); pose(19);
  const goal = clamp(p.x + side * 34, L, R), T = Math.max(30, Math.abs(goal - wall) / n.v.fly);
  yield* wait(T, (t, u) => {
    const aim = clamp(p.x + side * 34, L, R);
    b.x = mix(wall, mix(goal, aim, .5), u); b.y = F - 14 - Math.sin(u * Math.PI) * 74; b.dir = -side;
    pose(t % 14 < 7 ? 11 : 29);
  });
  m.slide = false; b.y = F; dust(b.x, true); sfx('sea_anchor', .4); pose(25);
  yield* wait(26);
  pose(4);
  yield* wait(10);
}
// 2페이즈: 선장이 앞으로 쏠려 달려든다.
function* rush(side) {
  m.tug = null; m.grit = false; m.rope = null; m.ghost = true; m.slide = 'fly'; m.extra = 0;
  say('닻이 왜 오지?'); sfx('grit_win', .7); pose(29);
  const x0 = b.x;
  for (let t = 0; t < 52; t++) {
    b.x = clamp(b.x - side * (Math.abs(x0 - p.x) / 30 + 1), L, R); b.y = F - 10 - Math.sin(Math.min(1, t / 34) * Math.PI) * 34; b.dir = -side;
    if (b.y > F - 11 && t > 20) break;
    yield;
  }
  m.slide = false; b.y = F; dust(b.x, true); pose(25);
  yield* wait(28);
}
// 실패 손잡이가 뿔에 걸려 몸째 감긴 채 라그 앞으로 온다.
function* wrapped(side) {
  say('야 그건 손으로 풀어.'); pose(30); m.rope = { to: p, state: 2 }; m.slide = 'fly'; sfx('sea_reel');
  const x0 = b.x, goal = clamp(p.x + side * 70, L, R);
  yield* wait(24, (t, u) => { b.x = mix(x0, goal, easeIO(u)); b.y = F - Math.sin(u * Math.PI) * 20; });
  b.y = F;
  yield* wait(48, t => { b.x += Math.sin(t * .8) * .8; });
  m.slide = false; m.rope = null; pose(4);
  yield* wait(16);
}
function* stunned(cell, ticks) {
  m.ghost = true; pose(cell); sfx('sea_brass'); dust(b.x, true);
  const dir = Math.sign(b.x - p.x) || 1, y0 = b.y;
  yield* wait(18, (t, u) => { b.x = clamp(b.x + dir * 7 * (1 - u), L, R); b.y = mix(y0, F, u * u); });
  b.y = F; m.ghost = false; kick(.8, .8); fx('fx_a', 0, 8, b.x, F, 1, { fps: 15 });
  yield* wait(ticks);
  pose(3);
  yield* wait(16);
}
// 날아차기를 받아쳤을 때: 자기 배의 난간에 엉덩이부터 끼인다.
function* railed(dir) {
  m.ghost = true; pose(11); say('배는 두고 가야지!');
  const wall = dir > 0 ? R : L;
  for (let t = 0; t < 50 && (wall - b.x) * dir > 12; t++) { b.x += dir * 12; b.y = F - 20 * Math.max(0, 1 - t / 20); yield; }
  b.x = wall; b.y = F; b.dir = -dir; pose(31); sfx('sea_anchor'); kick(1.2, .5, dir); prop('prop_b', 4, { x: wall, y: F, life: 120 });
  fx('fx_a', 8, 8, b.x, F, dir, { fps: 16 });
  k.big(n.rail, b.x, F - 56, { dir });
  yield;
  yield* wait(n.stun + 14, t => { if (t % 24 < 6) b.x += .4 * -dir; });
  pose(3);
  yield* wait(14);
}

return {
  first: 'harpoon',
  shouts: ['전원 당겨!', '전원이 나네.', '아직 놓지 마.', '손에 땀이 좀 나.', '닻이 왜 오지?', '선장부터 내려!'],
  clear() { m.tug = null; m.grit = false; },
  settle() { G.addGear('post', 168); G.addGear('post', 472); },
  start() {
    // 말뚝이 줄을 대신 잡고 있을 때 뽑으면 말뚝까지 딸려 간다.
    m.onPost = (o, hit) => {
      if (!o.taut) return false;
      if (m.open !== 'post') return true;      // 아직 힘껏 당기기 전
      const side = Math.sign(b.x - p.x) || 1;
      o.taut = false; o.home ??= o.x; o.state = 'gone'; o.t = 300; b.y = F;
      const q = prop('prop_b', 2, { x: o.x, y: F - 10, vx: (b.x - o.x) / 9, vy: -2, life: 9 });
      go(launched(side, 'post', n.post)); stop(8);
      return true;
    };
  },
  *rest(t) { yield* stroll(t, { keep: 200, v: 1.2, cells: [4, 5], idle: 6 }); },

  hit(i) {
    if (i.skill) return;
    if (m.slide === 'fly') {
      const frac = n.big + (m.extra || 0);
      m.extra = 0; go(stunned(26, n.stun)); fx('fx_b', 0, 8, b.x, b.y - 40, 1, { ground: false, fps: 17 });
      return { big: frac };
    }
    if (m.open === 'kick' && i.dir !== b.dir) { sfx('clash_hit'); stop(8); go(railed(i.dir)); return; }
  },

  moves: {
    // 인양 개시.
    *harpoon() {
      face(); pose(12); sfx('sea_reel', .5);
      const T = tell(n.tell.harpoon);
      yield* wait(T, t => { if (t < T - 12) face(); });
      const dir = b.dir;
      pose(13); sfx('sea_harpoon'); kick(.4, .1, dir);
      const h = prop('prop_a', 0, { x: b.x + dir * 44, y: F - 14, dir, vx: dir * n.v.harpoon, k: .62, life: 70 });
      m.rope = { to: h, state: 0 };
      for (let t = 0; t < 62; t++) {
        if (Math.abs(h.x - p.x) < 24 && p.y > F - 34) {
          // 망치를 쥔 손에 걸리면 줄다리기, 그냥 서 있으면 허리를 낚인다.
          if (m.keys.attack || p.attack || p.charge > 0) { drop(h); go(tug('harpoon')); return; }
          if (hurt(n.dmg.harpoon, h.x, -dir * 9)) { say('그쪽에서 당겼잖아.'); break; }
        }
        if (h.x < -20 || h.x > W + 20) break;
        yield;
      }
      drop(h); m.rope = null; pose(14); sfx('sea_reel');
      yield* wait(36);
    },
    // 닻 내린다.
    *anchor() {
      face(); pose(15); sfx('sea_strain', .6);
      const T = tell(n.tell.anchor);
      yield* wait(T, t => { if (t < T - 10) face(); if (t % 18 === 9) sfx('sea_reel', .4); });
      const goal = clamp(p.x, 60, W - 60), air = 32;
      pose(16); sfx('sea_harpoon', .5);
      let down = false;
      const a = prop('prop_a', 3, { x: b.x + b.dir * 26, y: F - 80, vx: (goal - b.x - b.dir * 26) / air, vy: (80 - .25 * air * air) / air, g: .5, hurt: n.dmg.anchor, w: 40, h: 48,
        floor: q => { q.cell = 2; q.vx = 0; q.hurt = 0; down = true; } });
      m.rope = { to: a, state: 0, chain: true };
      while (!down) yield;
      sfx('sea_anchor'); kick(1.3, 1, b.dir); dust(a.x, true); fx('fx_a', 8, 8, a.x, F, b.dir, { fps: 16 });
      pose(17);
      const side = Math.sign(b.x - a.x) || b.dir; b.dir = -side;
      for (let t = 0; t < n.anchorStay; t++) {
        const hard = t > n.anchorStay - n.anchorOpen;
        m.rope.state = hard ? 1 : 0; pose(hard && t % 8 < 4 ? 9 : 17); b.x += t % 6 < 3 ? .7 : -.7;
        if (t === n.anchorStay - n.anchorOpen) { sfx('sea_strain'); a.shake = true; }
        const hit = struck(a, { x: a.x - 24, y: F - 58, w: 48, h: 58 });
        if (hit) {
          sfx('sea_anchor', .6); stop(5);
          if (hard) { a.vx = side * 11; a.vy = -3; a.g = .3; a.life = 26; say('내리랬지 눕히랬냐?'); go(launched(side, 'anchor')); return; }
        }
        yield;
      }
      // 그냥 두면 닻이 갑판을 긁으며 되돌아간다.
      Object.assign(a, { vx: side * 9, hurt: n.dmg.drag, h: 34, shove: side * 6, shake: false }); sfx('sea_reel'); pose(14);
      yield* wait(60, () => (a.x - b.x) * side > -10);
      drop(a); m.rope = null;
      yield* wait(20);
    },
    // 전원 오른쪽.
    *rope() {
      const edge = b.x > W / 2 ? R : L, dir = edge === R ? -1 : 1;
      yield* walkTo(edge, 5.4, [19], 80);
      b.dir = dir; pose(18); sfx('sea_strain', .7);
      m.rope = { from: { x: edge - dir * 14, y: F - 13 }, to: b, low: true, state: 0 };
      yield* wait(tell(n.tell.rope));
      pose(19); sfx('sea_harpoon', .6); m.ghost = true; m.touched = false;
      const end = edge === R ? L : R;
      for (let t = 0; t < 110 && (end - b.x) * dir > n.v.run; t++) {
        b.x += dir * n.v.run; m.rope.state = 1;
        if (t % 9 === 0) dust(b.x);
        // 줄은 선장이 지나간 자리에 발목 높이로 깔린다.
        if (!m.touched && p.y > F - 12 && (b.x - p.x) * dir > 0 && (b.x - p.x) * dir < 26 && hurt(n.dmg.rope, b.x, dir * 9)) m.touched = true;
        yield;
      }
      const post = posts().find(o => (o.x - p.x) * dir > 6 && (o.x - p.x) * dir < 96);
      if (post && !m.touched) {
        // 줄이 말뚝에 걸려 선장만 원을 그리며 돌아온다.
        say('오른쪽 누가 비웠어?'); m.rope = { from: { x: post.x, y: F - 40 }, to: b, state: 1 }; m.slide = 'fly'; m.extra = 0; pose(20); sfx('sea_strain'); kick(.8, .4, -dir);
        const x0 = b.x, goal = clamp(p.x + dir * 30, L, R);
        yield* wait(46, (t, u) => { b.x = mix(x0, goal, easeIO(u)); b.y = F - Math.sin(u * Math.PI) * 116; b.dir = -dir; });
        m.slide = false; m.rope = null; b.y = F; dust(b.x, true); pose(25);
        yield* wait(28);
        return;
      }
      m.rope = null; pose(5); m.ghost = false; if (!m.touched) say('전원이 나네.');
      yield* wait(24);
    },
    // 대물 낚시. 줄을 던져 놓고 라그가 망치로 걸어야 시작된다.
    *fish() {
      face(); pose(21); sfx('sea_reel', .7);
      const T = tell(n.tell.fish);
      yield* wait(T, t => { if (t < T - 12) face(); if (t % 16 === 0) sfx('sea_reel', .5); });
      const dir = b.dir; pose(13); sfx('sea_harpoon', .8);
      const h = prop('prop_a', 0, { x: b.x + dir * 44, y: F - 14, dir, vx: dir * n.v.harpoon * .9, k: .62, life: 74 });
      m.rope = { to: h, state: 2 };
      for (let t = 0; t < 66; t++) {
        if (Math.abs(h.x - p.x) < 24 && p.y > F - 34) {
          if (m.keys.attack || p.attack || p.charge > 0) { drop(h); go(tug('fish')); return; }
          if (hurt(n.dmg.harpoon, h.x, -dir * 9)) break;
        }
        if (h.x < -20 || h.x > W + 20) break;
        yield;
      }
      drop(h); m.rope = null; pose(14);
      yield* wait(30);
    },
    // 배 버려.
    *kick() {
      face(); pose(24); sfx('sea_anchor', .7);
      const a = prop('prop_a', 2, { x: b.x - b.dir * 26 });
      m.rope = { from: { x: a.x, y: F - 34 }, to: b, state: 0, chain: true };
      const T = tell(n.tell.kick);
      yield* wait(T, t => { if (t < T - 14) face(); });
      for (let pass = 0; pass < (m.phase ? 2 : 1); pass++) {
        const dir = b.dir;
        m.open = 'kick'; m.touched = false; m.ghost = true; pose(25); sfx('sea_harpoon', .8); m.rope && (m.rope.state = 1);
        for (let t = 0; t < 70 && (dir > 0 ? b.x < R : b.x > L); t++) {
          b.x += dir * n.v.kick; b.y = F - 12 - Math.max(0, 12 - t) * .8;
          bump(n.dmg.kick, 58, 52, { dx: 14, shove: dir * 11 });
          yield;
        }
        m.open = null; b.y = F; m.rope = null; dust(b.x, true); pose(26);
        yield* wait(pass || !m.phase ? 30 : 24);
        face();
      }
      drop(a);
    },
  },

  // 등장. until의 숫자는 도입곡 sea_in(제작기록/노래/곡/장면.js)의 박 번호다. 열여섯째 박에 큰 컷이 꽂힌다
  *enter(s) {
    // 임자 없는 낚싯대
    s.setRag('walk', 176); s.shot(290, 260, 2); sfx('sea_brass', .35);
    const rod = prop('prop_b', 6, { x: 350 });
    yield* s.until(1.55, u => { p.x = mix(176, 288, u); });
    s.setRag(105, 288);
    yield* s.until(2);
    rod.cell = 7; sfx('sea_reel'); sfx('in_snap', .5);
    const hook = prop('prop_a', 0, { x: 356, y: F + 4, dir: -1, vx: -5.2, vy: -2.6, k: .6, life: 14 });
    m.rope = { from: { x: 390, y: F }, to: hook, state: 1 };
    yield* s.until(2.65);
    drop(hook); m.rope = { from: { x: 390, y: F }, to: p, state: 1 }; s.setRag(113, 288); s.move(334, 248, 1.8, 40);
    yield* s.until(3);
    // 영차, 영차
    s.setRag(1, 284); sfx('sea_strain'); kick(.5, .2, -1);
    yield* s.until(4, (u, t) => { p.x = mix(284, 266, easeOut(u * 2)) + (t % 6 < 3 ? .6 : -.6); });
    sfx('sea_strain'); kick(.7, .3, -1);
    yield* s.until(5, (u, t) => { p.x = mix(266, 248, easeOut(u * 2)) + (t % 6 < 3 ? .6 : -.6); });
    yield* s.until(6, (u, t) => { p.x = 248 + (t % 4 < 2 ? 1 : -1); if (t % 7 === 0) fx('fx_a', 0, 8, 392 + (t % 3 - 1) * 16, F, 1, { fps: 20, k: .45 + u * .35 }); });
    // 닻을 타고 솟구친 선장
    m.rope = null; Object.assign(rod, { vx: -6, vy: -8, g: .3, life: 70 }); s.setRag(113, 240); s.setBoss(100, 404); s.shot(388, 190, 1.35);
    sfx('in_burst'); sfx('sea_anchor', .5); fx('fx_b', 8, 8, 404, F, 1, { fps: 15, k: 1.3 }); kick(1.3, 1);
    yield* s.until(6.7, u => { b.y = F + 26 - 38 * easeOut(u); p.x = mix(248, 226, easeOut(u)); });
    pose(101); sfx('in_coat');
    yield* s.until(7.55, u => { b.y = F + 26 - 12 * u - 34 * Math.sin(u * Math.PI); b.x = mix(404, 424, u); });
    pose(102);
    yield* s.until(8.25, u => { b.y = F - 4 + 29 * u * u; });
    s.setBoss(103, 424); sfx('sea_anchor'); fx('fx_a', 0, 8, 368, F, -1, { fps: 15, k: 1.1 }); dust(424, true); kick(1.5, 1.1);
    yield* s.until(9);
    // 코트를 젖히고 먼바다를 가리킨다
    pose(104); s.shot(424, 246, 2); sfx('in_coat');
    yield* s.until(10);
    b.dir = 1; pose(105); s.move(464, 244, 1.75, 16); say('목적지는 저쪽이다.');
    yield* s.until(11.5);
    m.say = null; pose(106);
    yield* s.until(12.25);
    // 파도는 반대쪽에서 온다
    pose(107); s.setRag(106, 226); s.shot(372, 226, 1.4); sfx('in_burst'); sfx('sea_brass', .5); fx('fx_b', 8, 8, 396, F, 1, { fps: 13, k: 1.6 }); kick(1.7, 1.2);
    yield* s.until(13, (u, t) => { if (t === 4) fx('fx_b', 8, 8, 228, F, -1, { fps: 15, k: .95 }); });
    b.dir = -1; pose(108); s.shot(424, 252, 2.2);
    yield* s.until(13.9);
    pose(109); sfx('in_fish');
    yield* s.until(14.4);
    pose(110); s.setRag(107, 226); s.shot(334, 244, 1.55); sfx('in_coat', .7);
    yield* s.until(14.9);
    pose(111); sfx('sea_reel');
    yield* s.big(200, 440, 6);
  },
  // 물에 빠졌다가 줄을 타고 올라와 자격증을 짠다.
  *awaken(s) {
    const x = clamp(b.x, 220, 420), side = p.x < x ? -1 : 1;
    s.setBoss(11, x, F, side); s.setRag('idle', clamp(x + side * 150, 40, W - 40), F, -side); s.shot(x, 236, 1.5);
    yield* s.go(14, u => { b.y = F - Math.sin(u * Math.PI) * 44; b.x = x - side * u * 60; });
    s.hide.b = true; fx('fx_b', 8, 8, x - side * 60, F, 1, { fps: 13 }); sfx('sea_anchor', .7);
    yield* s.go(40);
    s.setBoss(26, x - side * 60, F, side); fx('fx_a', 0, 8, b.x, F, 1, { fps: 14 }); sfx('sea_reel');
    yield* s.go(22, u => { b.y = F - Math.sin(u * Math.PI) * 56; b.x = mix(x - side * 60, x, u); });
    b.y = F; pose(32); s.move(x, 254, 2, 24); sfx('sea_strain', .5);
    yield* s.go(44, (u, t) => { if (t === 20) fx('fx_a', 0, 8, x + side * 20, F, 1, { fps: 16, k: .4 }); });
    s.shot(x, 236, 1.5); pose(4); kick(1, .7); sfx('sea_anchor'); dust(x, true);
    yield* s.go(40, u => hand(u * 1.05));
  },
  // 마무리 3초
  *finish(s) {
    const x = clamp(b.x, 260, 380);
    s.setBoss(33, x, F, -1); s.setRag(1, x - 120); m.rope = { to: p, state: 1 }; s.shot(x - 50, 240, 1.7); s.move(x - 40, 244, 1.95, 54); sfx('sea_strain');
    yield* s.go(44, (u, t) => { p.x = x - 120 + (t % 4 < 2 ? 1 : -1); b.x = x + (t % 5 < 2 ? 1 : -1); if (t === 22) sfx('sea_reel'); });
    s.setRag('overhead', x - 64); m.rope = null;
    yield* s.go(18, u => { p.x = mix(x - 110, x - 58, easeOut(u)); });
    pose(34); sfx('crit'); sfx('sea_brass'); kick(1.5, .6); fx('fx_b', 0, 8, x, F - 44, 1, { ground: false, fps: 14, k: 1.2 });
    prop('prop_a', 6, { x: x + 10, y: F - 44, vx: 2.4, vy: -6, g: .3, life: 100 });
    yield* s.go(14);
    pose(35); sfx('sea_reel'); s.move(430, 214, 1.3, 24);
    yield* s.go(34, (u, t) => { b.x = mix(x, W + 70, u * u); b.y = F - Math.abs(Math.sin(u * 7)) * 26 * (1 - u); });
    s.hide.b = true; sfx('sea_anchor', .7); fx('fx_b', 8, 8, W - 26, F, 1, { fps: 12, k: 1.2 });
    s.setRag('idle', x - 58);
    const c = prop('prop_a', 7, { x: 470, y: F - 70, vy: -1, g: .3, floor: () => sfx('sea_brass', .3) });
    yield* s.go(30);
    s.move(462, 262, 2.1, 30);
    yield* s.go(60);
  },
};
};
