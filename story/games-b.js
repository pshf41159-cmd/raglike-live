/* 미니게임 4~6장. 놀이마다 k(story/rooms.js의 도구)를 받아 { step, rush, end, busy, mute }를 돌려준다.
   놀이 원안은 답/자원-미니게임안.md(아스트라). 점수와 난이도 숫자는 story/data.js의 MINI, 물건이 나오는 순서는 이 파일의 표. */
(function () {
'use strict';
const GAMES = window.STORY_GAMES = window.STORY_GAMES || {};
const set = (o, sheet, cell) => { o.sheet = sheet; o.cell = cell; };

// ---------- 4장. 일단 건져 봐: 누르면 내려가고 놓으면 올라온다. 짐을 틈으로 빼낸다 ----------
GAMES.c4a = k => {
  const { p, F, N, G } = k, PIER = 128, TOP = 144, HIGH = 146, BED = 350, S = .4, BOWL = 24;
  const RAILS = [{ y: 222, gap: 226, half: 43 }, { y: 283, gap: 452, half: 39 }];      // 물속 난간 두 줄과 뚫린 자리
  const SEG = RAILS.flatMap(r => [[40, r.gap - r.half, r.y], [r.gap + r.half, 640, r.y]]);
  // 짐: 그림 칸, 손잡이에서 왼쪽·오른쪽 너비, 높이
  const KIND = { bag: [6, 18, 18, 30], sign: [7, 26, 26, 34], chest: [11, 25, 25, 38], chair: [9, 38, 22, 40], fold: [10, 19, 14, 53] };
  // 깊이마다 차례로 놓이는 짐. 첫 가방은 갈고리 바로 밑에 있다
  const LIST = [
    [['bag', 340], ['bag', 432], ['sign', 540], ['bag', 104], ['chest', 372], ['sign', 470], ['bag', 330], ['chest', 560]],
    [['bag', 160], ['sign', 316], ['chest', 120], ['bag', 560], ['chest', 300], ['sign', 150], ['bag', 330]],
    [['chest', 410], ['bag', 556], ['chest', 316], ['sign', 510], ['chest', 230], ['bag', 420]],
  ];
  const REST = [RAILS[0].y - 7, RAILS[1].y - 7, BED];
  const at = [0, 0, 0];
  let items = [], tx = 340, tv = 0, hy = HIGH, sx = 0, sv = 0, load = null, bump = 0, clean = true, touch = 0, last = false, done = false;
  p.x = 340; p.y = PIER; G.layout.plats = [[0, PIER, 680]];
  k.put('under', 0, 4, 0, { layer: 'back', z: -9 });
  for (const [a, b, y] of SEG) k.put('m4', 12, a, y, { wide: b - a, k: S, layer: 'back', z: -4, mid: true });
  const rope = k.put('m4', 3, 340, TOP, { to: [340, 160], k: S, layer: 'back', z: -2 }), hook = k.put('m4', 4, 340, hy, { top: true, k: S, layer: 'back', z: -1 });
  const winch = k.put('m4', 0, 340, PIER, { k: .42, z: 1 });
  const mate = k.actor('r4', 16, 622, { y: PIER, floor: PIER, k: .46, dir: -1, shade: 30 });
  k.put('r4', 10, 580, PIER, { k: .34, shade: 26, floor: PIER });

  function spawn(lv) {
    if (last && lv === 2) return;
    const [type, x] = LIST[lv][at[lv]++ % LIST[lv].length];
    lay(type, x, lv);
  }
  function lay(type, x, lv) {
    const [cell, , , h] = KIND[type], o = { type, x, lv, y: REST[lv], q: k.put('m4', cell, x, REST[lv] - h, { top: true, k: S, layer: 'back', z: -3, alpha: 0 }) };
    items.push(o);
    k.run(() => k.glide(o.q, { alpha: 1 }, 24));
    return o;
  }
  const bubble = (x, y) => { const q = k.put('m4', 16 + (k.t >> 2) % 2, x, y, { mid: true, k: .4, layer: 'back', z: -1 }); k.run(function* () { yield* k.glide(q, { y: Math.max(158, y - 54), alpha: .2 }, 44); q.gone = true; }); };
  const box = (x, y) => { if (!load) return [x - 7, x + 7, y + 4, y + BOWL + 3]; const [, l, r, h] = KIND[load.type]; return [x - l, x + r, y + BOWL, y + BOWL + h]; };
  const crash = (x, y) => { const [a, b, c, d] = box(x, y); return SEG.some(([l, r, ry]) => b > l && a < r && d > ry - 7 && c < ry + 7); };

  function grab(o) {
    load = o; bump = 0; clean = true; items = items.filter(i => i !== o); hy = o.q.y - BOWL - 1;
    hook.cell = 5; o.q.z = -2; k.sfx('m_clunk'); bubble(o.x - 12, o.y - 30); bubble(o.x + 16, o.y - 18);
    k.call(o.lv === 2 && o.type !== 'chair' ? 'deep' : 'hook', mate);
  }
  function slip() {   // 걸린 채로 오래 당기면 바로 아래 받침에 떨어진다
    const o = load, [, , , h] = KIND[o.type], from = hy + BOWL + h;
    load = null; hook.cell = 4; k.sfx('m_clunk'); k.bad(); bubble(o.q.x, from);
    const rail = RAILS.findIndex(r => r.y - 7 > from - 12 && Math.abs(o.q.x - r.gap) > r.half - 6), rest = rail < 0 ? BED : RAILS[rail].y - 7;
    o.y = rest; o.x = o.q.x;
    k.run(function* () { yield* k.glide(o.q, { y: rest - h }, Math.max(8, Math.round((rest - from) / 5)), e => e * e); k.sfx('m_clunk', .5); items.push(o); });
  }
  function land() {
    const o = load, chair = o.type === 'fold', base = N.pts[chair ? 'chair' : o.type][o.lv];
    load = null; hook.cell = 4;
    k.fx('m4', [15], o.q.x, 172, { k: .42, layer: 'back', per: 14 }); k.sfx('m_splash', .8);
    k.add(Math.round(base * (clean ? N.clean : 1)), o.q.x, 96, clean ? '안 긁힘' : '');
    if (clean) k.good();
    o.q.layer = 'over';
    k.run(function* () { yield* k.arc(o.q, 582, PIER - 34, 22, 46); k.sfx('m_flop', .6); if (!mate.busy()) mate.act(17, 40); k.fade(o.q, 12); });
    if (!chair) { const lv = o.lv; k.run(function* () { yield* k.wait(30); spawn(lv); }); return; }
    done = true;
    if (clean) { k.add(N.finale, 340, 70, '흠집 없는 관람석'); k.special(); }
    const key = k.put('r4', 12, o.q.x, 104, { mid: true, k: .5, layer: 'over' });
    k.run(function* () { yield* k.glide(key, { x: p.x, y: 62 }, 26); yield* k.wait(60); key.gone = true; });
    k.finish(110);
  }
  spawn(0); spawn(1); spawn(2);
  return {
    mute: ['attack', 'down'],
    rush() {
      last = true;
      for (const o of items.filter(i => i.lv === 2)) { items = items.filter(i => i !== o); k.fade(o.q); }
      lay('chair', 330, 2); k.call('chair', mate, true);
      for (const x of [500, 540]) k.put('r4', 10, x, PIER, { k: .34, shade: 26, floor: PIER });
    },
    busy: () => load?.type === 'fold' || load?.type === 'chair',
    step() {
      if (k.t % 70 === 0) bubble(80 + (k.t * 7) % 520, 330);
      const nv = k.clamp((p.x - tx) * .14, -4.3, 4.3), ox = tx + sx, oy = hy;
      sv += -sx * .02 - (nv - tv) * .8; sv *= .955; tv = nv;
      tx = k.clamp(tx + tv, 60, 620); sx = k.clamp(sx + sv * k.unit((hy - 136) / 80), -34, 34);
      const deep = BED - BOWL - (load ? KIND[load.type][3] : 6);
      if (!done) hy = k.clamp(hy + (k.hold ? load ? N.down * .7 : N.down : -(load ? N.up : N.empty)), HIGH, deep);
      if (hy !== oy) { if (k.t % 34 === 0) k.sfx('m_reel', .5); winch.cell = ((k.t >> 2) * (k.hold ? 1 : 2)) % 3; }
      let hx = tx + sx;
      // 난간에 막혔는가. 위아래로 막혔으면 멈추고, 옆으로 막혔으면 밀려난다. 위에서 살며시 내려앉는 것은 부딪친 게 아니다
      const stuck = () => {
        if (!crash(hx, hy)) return false;
        if (!crash(hx, oy)) { const up = hy < oy; hy = oy; return up; }
        if (crash(ox, hy)) hy = oy;
        hx = ox; sx = k.clamp(ox - tx, -70, 70); sv *= -.4;
        return true;
      };
      if (load) {
        if (load.type === 'chair' && REST[2] - (hy + BOWL + KIND.chair[3]) > 9) { load.type = 'fold'; load.q.cell = KIND.fold[0]; k.sfx('m_clunk', .7); }
        if (stuck()) {
          if (!touch) { k.sfx('m_clunk', .5); if (load.type === 'sign') { load.q.cell = 8; mate.act(17, 60); k.call('sign', mate, true); } else k.call('bump', mate); }
          touch = 14; clean = false; bump += k.hold ? .4 : 1;
          if (bump > 26) slip();
        } else bump = Math.max(0, bump - .5);
      } else stuck();
      if (touch > 0) touch--;
      hook.x = hx; hook.y = hy; winch.x = tx; rope.x = tx; rope.to = [hx, hy + 2];
      if (load) { load.q.x = hx; load.q.y = hy + BOWL; if (hy <= HIGH + 2) land(); }
      else if (!done) { const o = items.find(o => o.q.alpha > .6 && Math.abs(hx - o.x) < 11 && Math.abs(hy + BOWL - o.q.y) < 8); if (o) grab(o); }
      if (k.hold && p.onGround) k.pose(Math.abs(p.vx) > .6 ? 14 + (k.t >> 3) % 2 : 9); else k.pose(null);
    },
  };
};

// ---------- 4장. 종소리 맞선: 양쪽 종을 때맞춰 쳐서 물결 둘을 매듭 위에서 만나게 한다 ----------
GAMES.c4b = k => {
  const { p, F, N } = k, SEA = 185, ROPE = [215, 465];
  // [매듭 자리, 반너비]. 오른쪽 매듭은 왼쪽 종부터, 왼쪽 매듭은 오른쪽 종부터 친다
  const LIST = [[340, 60], [410, 26], [262, 26], [434, 24], [238, 24], [388, 22], [296, 22], [446, 20], [226, 20], [400, 19], [280, 19], [424, 18], [252, 18], [440, 17], [232, 17], [394, 17], [288, 17]];
  const ROOFS = [[92, 146], [452, 152], [134, 152], [328, 150], [562, 110], [490, 156], [60, 156]];
  let at = 0, knot = null, wait = 0, pairs = [], chain = 0, freed = 0, ring = false, over = false;
  p.x = 262; p.facing = -1;
  const door = k.put('r4', k.has('key') ? 27 : 26, 632, F - 14, { layer: 'back', k: .56, z: -2 });
  const ropes = ROPE.map((x, i) => ({ x, i, swing: 0, bell: k.put('r4', 20, x, 122, { k: .54, layer: 'back', z: -1 }),
    line: k.put('m4', 3, x, 118, { to: [x, 196], k: .5, z: 1 }), ball: k.put('m4', 18, x, 190, { top: true, k: .5, z: 2 }) }));
  const keeper = k.actor('r4', 16, 62, { y: F - 14, k: .48, layer: 'back', shade: 0, z: 4 });
  // 종지기가 엉뚱한 데서 당하고 온다
  const caught = (cell, x, y, dir, n, key) => {
    const q = k.put('m6', cell, x, y, { k: .5, layer: 'back', z: 5, dir });
    keeper.hide = true; k.call(key, q, true); k.run(function* () { yield* k.wait(n); q.gone = true; keeper.hide = false; });
  };
  const ghost = k.put('m4', 23, 0, SEA + 14, { layer: 'back', z: 4, hide: true });

  function tie() {
    const [x, half] = LIST[Math.min(at, LIST.length - 1)]; at++;
    knot = { x, half, boats: [k.put('r4', 2, x - 6, SEA + 6, { k: Math.min(.62, .34 + half * .006), layer: 'back', z: 0 })], q: k.put('m4', 27, x, SEA + 4, { mid: true, k: half / 58, layer: 'back', z: 3 }) };
  }
  function brass() {   // 마지막: 작은 배 셋이 황동 고리 하나에 묶여 있다
    ring = true; k.sfx('rope', .8);
    knot = { x: 414, half: 20, ring: true, boats: [-52, 0, 48].map((d, i) => k.put('r4', 2, 414 + d, SEA + 5 - i % 2 * 5, { k: .36, layer: 'back', z: i % 2 ? -1 : 0 })), q: k.put('m4', 29, 414, SEA + 4, { mid: true, k: .4, layer: 'back', z: 3 }) };
  }
  const wave = i => k.put('m4', 20, ROPE[i], SEA + 12, { dir: i ? -1 : 1, layer: 'back', z: 2, i, age: 0 });
  function ringBell(r) {
    r.swing = 44; r.ball.dir = p.facing; k.sfx('tower', .85); k.kick(p.facing, .5, .5);
    const open = pairs.find(q => !q.b);
    if (open && open.a.i === r.i) {   // 반대 종보다 먼저 같은 종을 또 쳤다. 종지기의 투구가 종 안으로 들어간다
      open.a.gone = true; open.a = wave(r.i); chain = 0; k.bad();
      caught(29, r.x + (r.i ? 46 : -46), F - 14, r.i ? -1 : 1, 64, 'head');
    } else if (open) open.b = wave(r.i);
    else { pairs.push({ a: wave(r.i), b: null }); k.call('left', keeper); }
  }
  function meet(x) {
    k.fx('m4', [24, 25, 25, 26], x, SEA + 16, { k: .56, layer: 'back', z: 6, per: 6 }); k.sfx('m_splash');
    if (!knot || Math.abs(x - knot.x) > knot.half) {   // 하필 거기 매달려 있던 종지기만 젖는다
      chain = 0; k.bad();
      caught(28, x, F - 16, 1, 76, 'wet');
      return;
    }
    const o = knot, mid = Math.abs(x - o.x) <= N.near + (o.ring ? 1 : 0);
    knot = null; wait = 16; chain++;
    k.add(N.hit + (mid ? N.mid : 0) + Math.min(4, chain - 1) * N.chain, x, SEA - 66, mid ? '한가운데' : chain > 1 ? chain + '연속' : '');
    k.sfx('m_clunk', .8); k.sfx('rope', .6); if (mid || chain > 2) k.good();
    if (!o.ring) { k.call('meet', keeper); o.q.cell = 28; }
    k.fade(o.q, 40);
    o.boats.forEach((b, i) => k.run(function* () {
      yield* k.wait(8 + i * 6); set(b, 'r4', 5); b.k *= .9; b.y += 10;
      const d = b.x < 340 ? -1 : 1; b.dir = d;
      for (let n = 0; n < 110; n++) { b.x += d * Math.min(1.7, n * .06); b.y -= .12; if (n > 80) b.alpha = (110 - n) / 30; yield; }
      b.gone = true;
    }));
    const roof = ROOFS[freed++];
    if (roof) { const q = k.put('r4', 28, roof[0], roof[1] + 10, { k: .3, alpha: 0, layer: 'back', z: -3, dir: roof[0] > 340 ? -1 : 1 }); k.run(function* () { yield* k.wait(20); yield* k.glide(q, { alpha: 1, y: roof[1] }, 16); }); }
    if (o.ring) {
      over = true; k.call('free', keeper, true); k.sfx('m_claps');
      if (mid) { k.add(N.finale, x, SEA - 92, '고리 한가운데'); k.special(); }
      k.finish(130);
    }
  }
  tie();
  return {
    busy: () => ring && !over && pairs.some(q => q.b),
    step() {
      for (const r of ropes) {
        if (!over && k.struck(r, { x: r.x - 24, y: F - 88, w: 48, h: 66 })) ringBell(r);
        if (r.swing > 0) r.swing--;
        r.ball.cell = r.swing > 30 ? 19 : 18;
        r.bell.cell = r.swing ? 20 + (r.swing >> 3) % 3 : 20;
      }
      if (!knot && !over && --wait <= 0) { if (k.left <= 450) brass(); else tie(); }
      if (knot && !knot.ring && k.left <= 330 && !pairs.length) { const o = knot; knot = null; k.fade(o.q); o.boats.forEach(b => k.fade(b)); wait = 1; }
      // 물결 둘이 마주 온다
      let ask = null;
      for (const q of pairs) {
        for (const w of [q.a, q.b]) if (w) { w.age++; w.x += w.dir * N.wave; w.cell = w.age < 9 ? 20 : 21 + (w.age >> 3) % 2; }
        const l = q.b && (q.a.i ? q.b : q.a), r = q.b && (q.a.i ? q.a : q.b);
        if (q.b && l.x + 9 >= r.x - 9) { q.off = true; l.gone = r.gone = true; meet((l.x + r.x) / 2); }
        else if (!q.b && (q.a.x < 150 || q.a.x > 530)) { q.off = true; k.fade(q.a, 20); chain = 0; }
        if (!q.off && !q.b) ask = q.a;
      }
      pairs = pairs.filter(q => !q.off);
      // 지금 치면 물꽃이 솟을 자리. 망치가 닿을 때까지 걸리는 시간도 들어 있다
      ghost.hide = !ask || over;
      if (ask) { ghost.x = (ask.x + ask.dir * N.wave * N.swing + ROPE[1 - ask.i]) / 2; ghost.alpha = .75 + Math.sin(k.t * .2) * .2; }
    },
  };
};

// ---------- 5장. 여기부터 제 얼굴: 길게 이어진 사진의 하얀 틈에서 재단대를 친다 ----------
GAMES.c5a = k => {
  const { p, F, N } = k, CUT = 335, MOUTH = 130, END = 580, S = .4375, TOP = F - 74;
  const ONE = 84, HALF = 42;
  // 나오는 순서. 숫자는 하얀 틈의 너비, 글자는 사진(a~f 한 장, T 탁자 이어진 둘, B 긴 의자 이어진 둘, n 얇은 둘)
  const TAPE = [22, 'a', 46, 'b', 44, 'c', 36, 'T', 36, 'd', 30, 'e', 28, 'n', 26, 'B', 30, 'f', 24, 'n', 22, 'a', 22, 'T', 24, 'c', 20, 'n', 20, 'B', 22, 'e', 18, 'n', 18, 'T', 20, 'b', 18, 'n', 16, 'B', 18, 'd', 16, 'n', 16, 'T', 16];
  let tape = [], made = 0, len = 0, u = 118, from = 0, sheet = 0, whole = 0, last = false, over = false, told = {};
  p.x = 398; p.facing = -1;
  k.put('m5', 3, 128, F + 2, { wide: 450, z: -2 });
  k.put('r5', 15, 98, F, { k: .62, z: 5, shade: 40 });
  const cutter = k.put('m5', 0, CUT, F, { k: .62, z: 4 }), seam = k.put('m5', 10, CUT - 30, F - 8, { k: .47, z: 3 });
  k.put('m5', 9, 566, F, { k: .5, z: 1 });
  const clerk = k.actor('m5', 11, 612, { dir: -1 });

  function add(kind, w, cell, sx = 0, more = {}) {
    const o = { kind, s0: len, s1: len + w, cell, sx, sw: w / S, q: k.put('film', cell, 0, TOP, { k: S, z: 0, hide: true }), ...more };
    len += w; tape.push(o);
    return o;
  }
  const gap = w => add('gap', w, w > 15 ? 15 : 16, 96 - w / S / 2);
  const photo = (cell, more) => add('photo', ONE, cell, 0, more);
  function feed() {
    const t = TAPE[made++ % TAPE.length];
    if (typeof t === 'number') gap(made > TAPE.length ? Math.min(t, 18) : t);
    else if (t === 'T' || t === 'B') { const base = t === 'T' ? 6 : 8, tie = 't' + made; photo(base + 1, { tie }); gap(k.rush ? 12 : 14); photo(base, { tie }); }
    else if (t === 'n') { const c = 12 + made % 3; add('photo', HALF, c, 0, { thin: true }); gap(14); add('photo', HALF, c, 96, { thin: true }); }
    else photo('abcdef'.indexOf(t));
  }
  function finale() { last = true; gap(26); photo(10, { tie: 'eyes' }); gap(13); photo(11, { tie: 'eyes', eyes: true }); gap(30); for (let i = 0; i < 3; i++) add('burnt', ONE, 17); }
  while (len < 330) feed();
  const speed = () => k.mix(1.35, 2.15, k.unit(k.t / 1300)) * (k.rush ? 1.08 : 1);

  // 잘려 나온 종이가 받침으로 미끄러진다
  function send(list, x0) {
    if (!list.length) return;
    k.sfx('m_flutter', .6);
    k.run(function* () {
      for (let i = 0; i < 26; i++) { for (const q of list) q.x += 4 + i * .3; yield; }
      for (let i = 0; i < 10; i++) { for (const q of list) { q.x += 5; q.y += 1.6; q.alpha -= .1; } yield; }
      for (const q of list) q.gone = true;
    });
  }
  function frames() {   // 투구만 나온 액자와 몸만 나온 액자를 위아래로 걸어 놓고 감상한다
    const a = k.put('m5', 6, 512, F - 66, { k: .56, layer: 'back' }), b = k.put('m5', 7, 512, F - 14, { k: .56, layer: 'back' });
    clerk.x = 620; k.call('helmet', clerk, true);
    k.run(function* () { yield* k.wait(80); k.fade(a); k.fade(b); clerk.x = 612; });
  }
  function cut() {
    const s = u - (CUT - MOUTH), o = tape.find(q => s >= q.s0 && s < q.s1);
    k.sfx('m_snip'); k.kick(p.facing, .5, .7); cutter.at = k.t;
    if (!o || o.kind === 'burnt' || s - from < 8) return;
    const piece = tape.filter(q => q.s1 <= s), photos = piece.filter(q => q.kind === 'photo' && q.s0 >= from), n = photos.length;
    const was = (o.s0 + o.s1) / 2;
    // 잘린 만큼을 떼어 보낸다. 걸친 칸은 둘로 나눈다
    const gone = [];
    for (const q of piece) { gone.push(q.q); q.sent = true; }
    if (o.q && s > o.s0 + 1) { const w = s - o.s0, half = k.put('film', o.cell, CUT, TOP, { k: S, z: 0, crop: [o.sx + o.sw - w / S, 0, w / S, 128] }); gone.push(half); o.s0 = s; o.sw -= w / S; }
    send(gone);
    tape = tape.filter(q => !q.sent);
    if (o.kind === 'photo') {
      k.sfx('rip', .8); k.bad(); frames(); from = o.s1;
      if (n) k.add(n * N.half, CUT + 60, TOP - 16);
      if (last && o.tie === 'eyes') { over = true; k.finish(90); }
      return;
    }
    from = s;
    if (!n) return;
    const mid = Math.abs(s - was) <= 3, pair = n === 2 && photos[0].tie && photos[0].tie === photos[1].tie, eyes = pair && photos[0].tie === 'eyes';
    k.sfx('m_press', .5);
    k.add((pair ? N.pair : n === 1 ? N.one : n === 2 ? N.two : N.many) + (mid ? N.mid : 0), CUT + 60, TOP - 16, eyes ? '의자 뒤까지' : pair ? '이어진 사진' : mid ? '한가운데' : '');
    whole += n;
    if (pair) k.call('pair', clerk); else if (whole === n) k.call('first', clerk);
    if (pair || mid) k.good();
    if (eyes) {
      over = true; k.add(N.finale, CUT + 60, TOP - 44, '눈까지 온전히'); k.special(); k.finish(120);
      const q = k.put('r5', 11, 500, F - 100, { k: .5, layer: 'over', alpha: 0, mid: true }); k.run(() => k.glide(q, { alpha: 1, y: F - 116 }, 24));
    } else if (last && photos.some(q => q.eyes)) { over = true; k.finish(90); }
  }
  return {
    busy: () => last && !over,
    step() {
      const v = over ? 0 : speed();
      u += v;
      if (!last && k.left <= 330) finale();
      while (!last && len < u + 40) feed();
      // 이음매: 지금 치기 시작하면 날이 닿을 자리에 와 있을 부분
      seam.x = CUT - v * N.swing;
      const age = k.t - (cutter.at ?? -99); cutter.cell = age < 7 ? 2 : age < 11 ? 1 : 0;
      for (const o of tape) {
        const l = MOUTH + u - o.s1, r = MOUTH + u - o.s0, a = Math.max(l, MOUTH), b = Math.min(r, END);
        o.q.hide = b - a < .5;
        if (r > MOUTH && !o.seen) { o.seen = true; if (o.thin && !told.thin) { told.thin = true; k.call('narrow', clerk, true); } if (o.eyes) k.call('eyes', clerk, true); }
        if (o.q.hide) continue;
        o.q.x = a; o.q.crop = [o.sx + (a - l) / S, 0, (b - a) / S, 128];
      }
      // 안 자르고 지나간 사진은 그냥 흘러간다
      for (const o of tape) if (MOUTH + u - o.s1 > END) { o.q.gone = o.past = true; from = Math.max(from, o.s1); if (o.eyes && !over) { over = true; k.finish(60); } }
      tape = tape.filter(o => !o.past);
      if (!over && k.struck(cutter, { x: CUT - 28, y: F - 88, w: 56, h: 88 })) cut();
    },
  };
};

// ---------- 5장. 다들 저 보세요: 라그가 움직이면 모두 그쪽으로 기운다. 얼굴이 다 보일 때 셔터 줄을 누른다 ----------
GAMES.c5b = k => {
  const { p, F, N } = k, CX = 325, CAM = 560;
  // 앞줄 [자리, 까치발], 뒷줄 [자리]. 가운데에서 잰 거리
  const A = (front, back) => ({ front: front.map(v => Array.isArray(v) ? v : [v]), back });
  const LIST = [A([-24, 24], [34]), A([-24, 24], [-34]), A([-24, 24], [24]), A([-46, 0, 46], [10, 56]), A([-46, 0, 46], [0, 46]), A([-46, [0, 1], 46], [-10, -56]),
    A([-46, 0, 46], [-46, 0]), A([-46, [0, 1], 46], [10, 56]), A([[-46, 1], 0, 46], [-36, 10]), A([-46, [0, 1], 46], [0, -56]), A([-46, 0, 46], [0, 46]), A([-46, [0, 1], 46], [-10, -56]), A([-46, [0, 1], 46], [0, 56]), A([-46, 0, 46], [-46, 0])];
  const LAST = A([-72, -26, 26, 72], [-84, 84]);
  let at = 0, front = [], back = [], shift = 0, cool = 0, tap = 0, last = false, spread = 0, guest = null, over = false, yawner = null, yawn = 0;
  p.x = 240; p.facing = 1;
  k.put('m5', 23, 40, F + 2, { wide: 500, z: -3, line: 1 });
  const camera = k.put('r5', 15, CAM, F, { k: .6, dir: -1, z: 5, shade: 40 }), count = k.word('', CAM, F - 92, 13, { align: 'center' });
  const owner = k.actor('r5', 12, 636, { dir: -1, z: -1, layer: 'back', y: F - 8, k: .46 });
  if (k.has('photo')) k.put('r5', 11, 598, 84, { mid: true, k: .34, layer: 'back' });

  const person = (row, dx, tall) => ({ row, x: CX + dx, home: CX + dx, tall: !!tall, lean: 0, chin: 0, seen: false,
    q: k.put('m5', 12, CX + dx, F - (row ? 15 : 0), { z: row ? -1 : 1, shade: row ? 0 : 36, layer: row ? 'back' : 'under' }) });
  function line(set) {
    // 있던 사람은 자리를 옮기고, 모자라면 옆에서 들어온다
    const fit = (list, want, row) => {
      while (list.length > want.length) k.fade(list.pop().q);
      want.forEach((w, i) => { if (!list[i]) { list[i] = person(row, w[0]); list[i].x += w[0] < 0 ? -150 : 150; list[i].q.alpha = 1; } list[i].home = CX + w[0]; list[i].tall = !!w[1]; });
    };
    fit(front, set.front, 0); fit(back, set.back.map(v => [v]), 1);
    shift = 22; yawner = null; yawn = 0;
    if (at > 4 && at % 3 === 1) { yawner = front[at % front.length]; yawn = 130; }
  }
  function next() {
    if (!last && k.left <= 420) {
      last = true; line(LAST); k.sfx('chair');
      guest = k.put('m5', 21, CX, F, { z: 3, shade: 40, x0: CX }); k.call('peek', owner, true);
    } else if (!last) line(LIST[at++ < LIST.length ? at - 1 : 3 + at % 11]);
  }
  next();
  // 얼굴이 가려졌는지: 앞줄 머리와 뒷줄 머리가 얼마나 떨어져 보이는가
  const head = o => o.x + (o.row ? o.lean * 4 : Math.sign(o.lean) * (Math.abs(o.lean) <= 1 ? 11 * Math.abs(o.lean) : 11 + 12 * (Math.abs(o.lean) - 1)));
  function look() {
    const high = p.y < F - 92, mine = p.y > F - 14 ? p.x : -999;
    for (const o of front) {
      const near = front.some(q => q !== o && Math.sign(q.x - o.x) === Math.sign(o.lean) && Math.abs(q.x - o.x) < 54);
      o.seen = !high && !(Math.abs(o.lean) > 1.6 && near) && Math.abs(o.x - mine) > 20 && !(guest && spread < .7 && Math.abs(o.x - CX) < 40) && !(o === yawner && yawn > 0 && yawn < 62);
    }
    for (const o of back) o.seen = !high && o.chin < .6 && Math.abs(head(o) - mine) > 20 && front.every(q => Math.abs(head(q) - head(o)) >= N.seen || q.chin >= .6 && !q.tall);
    return [...front, ...back].filter(o => o.seen).length + (guest && guest.out ? 1 : 0);
  }
  function shoot(n, total) {
    const all = n === total;
    tap = 15; cool = 34; k.raw('photo_shutter', .9); k.sfx('m_press', .4);
    k.fx('photofx', [0, 1, 2, 3, 4, 5, 6, 7], CAM - 24, F - 60, { mid: true, k: .34, dir: -1, per: 3 });
    camera.cell = 17; k.run(function* () { yield* k.wait(40); camera.cell = 15; });
    if (last && !all && guest.paid) return;
    if (last) guest.paid = true;
    k.add(n * N.face + (all ? N.all : 0), CX, F - 98, all ? '전원' : '');
    const print = k.put('r5', all ? 26 : 1, CAM, F - 86, { k: .3, layer: 'over', mid: true });
    k.run(function* () { yield* k.glide(print, { y: F - 118 }, 16); yield* k.wait(34); k.fade(print); });
    if (all) { k.good(); k.call('full', owner); k.sfx('m_claps', .5); }
    else if (yawner && yawn > 0 && yawn < 62) { k.bad(); k.call('yawn', owner, true); }
    else if (n < total - 1) { k.bad(); k.call('hide', front[0].q, true); }
    if (last) {
      if (all) { over = true; k.add(N.finale, CX, F - 124, '숨은 손님까지'); k.special(); k.finish(130); }
      return;
    }
    k.run(function* () { yield* k.wait(20); next(); });
  }
  return {
    mute: ['attack'],
    busy: () => last && !over && p.x > CAM,
    step() {
      const d = p.x - CX, far = Math.abs(d), want = Math.sign(d) * (far < 100 ? 0 : far < 192 ? 1 : 2), up = p.y < F - 16;
      const behind = last && p.x > CAM + 30;
      if (last) spread = k.clamp(spread + (behind ? .05 : -.04), 0, 1);
      if (shift > 0) shift--;
      for (const o of [...front, ...back]) {
        const outward = Math.sign(o.home - CX), to = behind ? outward * (o.row ? 0 : 1) : o.row ? k.clamp(want, -1, 1) : want, rate = o.row ? .038 : .13;
        o.lean = o.lean < to ? Math.min(to, o.lean + rate) : Math.max(to, o.lean - rate);
        o.chin = k.clamp(o.chin + (up ? 1 : -1) * (o.row ? .038 : .13), 0, 1);
        const goal = o.home + (last && !o.row ? outward * spread * 20 : 0) + (o.row ? 0 : o.lean * 3);
        o.x += k.clamp((goal - o.x) * .25, -8, 8);
        o.q.x = o.x; o.q.y = F - (o.row ? 15 : 0) - (shift > 0 ? Math.abs(Math.sin(shift * .42)) * 5 : 0);
      }
      if (guest) {
        guest.out = spread > .8 && (guest.wait = (guest.wait || 0) + 1) > 14;
        if (guest.out && guest.cell !== 22) { guest.cell = 22; k.sfx('m_patpat'); k.call('come', guest, true); }
        if (!guest.out) { guest.cell = 21; if (spread < .3) guest.wait = 0; }
      }
      if (yawner) yawn = yawn > 0 ? yawn - 1 : 150;
      const n = look(), total = front.length + back.length + (guest ? 1 : 0), all = n === total, high = p.y < F - 92;
      for (const o of [...front, ...back]) {
        const lean = Math.abs(o.lean) > 1.5 && !o.row ? 14 : Math.abs(o.lean) > .5 ? 13 : 12, sleepy = o === yawner && yawn > 0 && yawn < 62;
        if (sleepy) set(o.q, 'r5', 20);
        else set(o.q, 'm5', high || o.tall && o.chin < .6 ? 17 : o.chin >= .6 ? o.seen ? 20 : 16 : lean === 14 ? 14 : o.seen ? lean === 13 ? 19 : 18 : lean);
        o.q.dir = o.lean < -.5 ? -1 : 1;
      }
      count.text = n + ' / ' + total; count.color = all ? '#a4dacb' : '#f4ecd8'; count.size = all ? 16 : 13;
      if (k.t === 60) k.call('look', front[0].q);
      if (tap > 0) tap--;
      if (cool > 0) cool--;
      if (k.hit && !cool && !shift && !over) shoot(n, total);
      if (tap && p.onGround) k.pose(8); else k.pose(null);
    },
  };
};

// ---------- 6장. 퇴근용 태엽: 위에서는 오른쪽, 아래에서는 왼쪽으로 달려 톱니를 돌린다 ----------
GAMES.c6a = k => {
  const { p, F, N, G } = k, T = 160, X0 = 200, X1 = 480, FLAT = X1 - X0, SIDE = 181, LOOP = (FLAT + SIDE) * 2, COUNT = 24, STEP = LOOP / COUNT, STOP = 566, HY = 236, HALF = 76;
  let w = 0, turn = 0, dist = 0, tens = 0, steady = 0, back = 0, armed = 0, jam = 0, ticked = 0, told = false, hop = 0;
  p.x = 232; p.y = T; G.layout.plats = [[X0, T, FLAT], [106, F - 43, 88]];
  k.put('m6', 10, 150, F, { k: .72, z: 0 });
  const wheel = k.put('big', 2, 340, 240, { mid: true, k: .55, layer: 'back', z: -2 });
  const teeth = [...Array(COUNT)].map((_, i) => ({ i, at: i * STEP, jewel: i % 4 === 2, used: 0, watch: false, q: k.put('m6', i % 2, 0, 0, { k: .4, z: -1 }) }));
  const cuckoo = k.put('m6', 9, 606, 206, { k: .52, layer: 'back' }), worker = k.actor('m6', 6, 604);
  const pedal = k.put('m6', 11, STOP, F, { k: .5, z: 1, hide: true });

  // 톱니가 도는 길: 윗면은 오른쪽, 아랫면은 왼쪽, 양옆은 둥글게
  function place(o) {
    const s = ((o.at + turn) % LOOP + LOOP) % LOOP;
    let x, y;
    if (s < FLAT) { x = X0 + s; y = T; o.side = 1; }
    else if (s < FLAT + SIDE) { const a = -Math.PI / 2 + Math.PI * (s - FLAT) / SIDE; x = X1 + 30 * Math.cos(a); y = HY + HALF * Math.sin(a); o.side = 0; }
    else if (s < FLAT * 2 + SIDE) { x = X1 - (s - FLAT - SIDE); y = F; o.side = -1; }
    else { const a = Math.PI / 2 - Math.PI * (s - FLAT * 2 - SIDE) / SIDE; x = X0 - 30 * Math.cos(a); y = HY + HALF * Math.sin(a); o.side = 0; }
    o.x = x; o.q.x = x; o.q.y = y + 32;
    o.q.cell = o.watch ? 4 : o.jewel ? k.t < o.used ? 3 : 2 : o.i % 2;
  }
  const near = (side, reach) => teeth.filter(o => o.side === side && Math.abs(o.x - p.x) < reach).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
  function press() {   // 멈춤쇠를 내려찍었다. 큰 톱니는 멈추고 작은 시계만 간다
    jam = 80; k.sfx('m_clunk'); k.sfx('stamp', .8); k.kick(1, 1, 1); k.stop(6);
    const own = armed > 0;
    armed = 0; w = 0; set(pedal, 'r6', 10);
    if (!own) { k.call('stop', worker, true); k.bad(); return; }
    k.add(N.finale, STOP, F - 90, '작은 시계만'); k.special(); lap(1);
  }
  function lap(times) {   // 회중시계가 혼자 한 바퀴 돌아 나온다
    const q = k.put('m6', 23, 0, 0, { mid: true, k: .5, layer: 'over' }), o = { at: 40, q: {}, i: 0 };
    k.call('small', worker, true);
    k.run(function* () { for (let i = 0; i < 150 * times; i++) { o.at += 6; const keep = turn; turn = 0; place(o); turn = keep; q.x = o.x; q.y = o.q.y - 46; if (i % 12 === 0) k.sfx('clock', .4); yield; } k.fade(q); });
  }
  teeth.forEach(place);
  return {
    rush() {
      k.call('heavy', worker, true); k.sfx('m_clunk'); k.kick(-1, 1, .6);
      k.put('big', 9, 62, 232, { k: .46, layer: 'back' }); k.put('r6', 24, 58, F - 4, { k: .54, layer: 'back' });
      const j = teeth.filter(o => o.jewel); (j.find(o => o.side === 0) || j[0]).watch = true;
      pedal.hide = false; worker.be(7); worker.x = 622; worker.dir = -1;
    },
    end() { if (!k.j.special && k.j.star > 1) { w = 0; lap(1); } },
    step() {
      const over = p.onGround && !p.plunge, top = over && Math.abs(p.y - T) < 4 && p.x > X0 - 4 && p.x < X1 + 4, low = over && p.y > F - 3 && p.x > X0 - 26 && p.x < X1 + 26, side = top ? 1 : low ? -1 : 0;
      const run = p.vx * side, drag = k.rush ? N.drags : N.drag;
      if (jam > 0) { if (!--jam) set(pedal, 'm6', 11); }
      else {
        if (run > .5 && w < run) w = Math.min(run, w + (k.rush ? N.heavy : N.push));
        if (run < -.5) w -= .085;
        // 이빨에 맞춰 내려서면 톱니가 힘차게 나아간다
        if (side && p.landAt === G.frame && k.t - hop > 14) {
          hop = k.t;
          const o = near(side, 17);
          if (o?.jewel && k.t >= o.used && w > -.5) {
            o.used = k.t + 260; w = Math.min(N.top, Math.max(w, 1) + 1.7); k.add(N.jewel, p.x, p.y - 62, '보석'); k.sfx('m_clunk', .9); k.stop(3); k.kick(side, .4, .8); k.good();
            k.fx('m6', [5, 5], p.x, p.y + 18, { k: .8, per: 7 });
          } else if (w > .8) { w = Math.min(N.top, w + .4); k.fx('m6', [5], p.x, p.y + 12, { k: .5, per: 9 }); k.sfx('m_clunk', .3); }
        }
        w = k.clamp(w * drag, -4, N.top);
      }
      if (Math.abs(w) < .02) w = 0;
      if (side && Math.abs(p.vx) < .6 && !p.dash) p.x += w * .55 * side;     // 가만히 서 있으면 실려 간다
      turn += w; wheel.cell = 2 + ((Math.floor(turn / 13) % 3) + 3) % 3;
      teeth.forEach(place);
      if (w > 0) dist += w;
      while (dist >= STEP) { dist -= STEP; k.gain(N.tooth); if (++tens % 10 === 0) k.say('+' + N.tooth * 10, 340, 132); if (++ticked % 3 === 0) k.sfx('clock', .22); }
      // 끊기지 않고 도는 시간
      if (w > 1.5) { if (++steady % 300 === 0) { k.add(N.steady, 340, 118, '안 끊김'); k.call('fast', worker); } } else steady = 0;
      if (!told && w > 1.4) { told = true; k.call('spin', worker, true); }
      if (w < -.35) {
        if (!back) { cuckoo.cell = 8; k.sfx('door', .6); k.bad(); k.call('back', worker, true); }
        if (++back > 70 && !k.rush) worker.be(7);
      } else if (back && w > .3) { back = 0; cuckoo.cell = 9; if (!k.rush) worker.be(6); }
      if (k.rush) {
        const o = teeth.find(q => q.watch);
        if (top && Math.abs(o.x - p.x) < 18 && o.side === 1) { if (!armed) k.sfx('clock', .9); armed = 170; }
        else if (armed > 0) armed--;
        if (k.slam() && Math.abs(p.x - STOP) < 40 && p.y > F - 3 && !jam) press();
      }
    },
  };
};

// ---------- 6장. 날짜는 됐어요: 망치로 도장을 대신 받아 폐지에 턴다 ----------
GAMES.c6b = k => {
  const { p, F, N } = k, X = 340, V = 1.7, OPEN = 208, PILE = [220, 460];
  const TOTAL = k.j.left, END = TOTAL - 150;
  // 도장이 찍히는 때. 뒤로 갈수록 촘촘하고, 마지막 8초에는 연달아 두 번과 긴 틈이 섞인다
  const beats = [];
  for (let t = 118, i = 0; t < END - 150; i++) {
    beats.push(t);
    if (t > TOTAL - 520) { beats.push(t + 30); t += 128; } else t += k.mix(112, 70, k.unit(t / 1200)) + (i % 5 === 4 ? 34 : 0);
  }
  const slips = beats.map(at => ({ at: Math.round(at), state: '' })), final = { at: END, last: true, hits: 0, state: '' };
  let ink = 0, held = false, chain = 0, dip = 0, drop = 0, near = 0, out = 1, swap = 0, over = false;
  p.x = 316;
  for (let i = -1; i < 4; i++) k.put('big', 6 + ((i % 2) + 2) % 2, 96 + i * 192, F + 50, { k: .5, z: 2 });
  const head = k.put('m6', 18, X, 0, { k: .6, layer: 'over', z: 1 });
  k.put('m6', 19, X, OPEN + 36, { k: .8, layer: 'over', z: 2 });
  const piles = PILE.map((x, i) => ({ x, q: k.put('m6', 16, x, F + (i ? 2 : 52), { k: .5, z: 1 }), flat: 0 }));
  const fans = [160, 520].map((x, i) => k.actor('r6', 22, x, { dir: i ? -1 : 1, z: 0 }));
  const drip = k.put('m6', 24, 0, 0, { mid: true, k: .5, layer: 'over', z: 3, hide: true });
  const boss = k.put('r6', 24, 620, F - 5, { k: .54, layer: 'back' });

  function hit(o) {   // 도장이 내려온 틱
    const under = k.hold && p.onGround && Math.abs(p.x - X) <= 25;
    if (!under) {
      drop = 1; o.state = 'bad'; set(o.q, 'm6', 13); o.q.k = .42; chain = 0; k.sfx('stamp', .8); k.kick(1, .3, .7);
      return;
    }
    drop = 2; dip = 10; k.stop(2); k.kick(1, .3, .9);
    if (ink >= 3) {   // 넘쳤다. 옆으로 튀고 한 겹만 남는다
      ink = 1; chain = 0; o.state = 'bad'; set(o.q, 'm6', 14); o.q.k = .42;
      k.sfx('m_squelch'); k.bad(); k.fx('m6', [27, 22, 22], p.x + 14, F - 66, { mid: true, k: .7 });
      const f = fans[p.x > X ? 1 : 0]; mark(f); k.call('spill', f, true);
      return;
    }
    ink++; k.sfx('m_press', .9); k.call(ink === 1 ? 'catch' : ink === 2 ? 'double' : 'full', fans[1]);
    if (o.last) { o.hits++; return; }
    chain++; k.add(N.catch + (chain % 5 === 0 ? N.chain : 0), X, F - 96, chain % 5 === 0 ? chain + '장째 백지' : '');
    if (chain % 5 === 0) k.good();
  }
  function mark(f) { k.run(function* () { f.be(20, 'm6'); yield* k.wait(28); f.be(21, 'm6'); yield* k.wait(70); f.be(22, 'r6'); }); }
  function dump() {
    held = false;
    const x = p.x + p.facing * 9, o = piles[out];
    if (!ink || !p.onGround) return;
    if (Math.abs(x - o.x) < 36 && !swap) {
      k.add(N.dump[ink], o.x, F - 74, ink === 3 ? '세 겹' : ''); k.sfx('m_squelch', .9); k.sfx('stamp', .6); k.kick(p.facing, .4 + ink * .2, .8);
      if (ink === 3) { k.good(); k.call('dump', fans[out], true); }
      ink = 0; o.flat = 44; near = 14;
    } else {
      const f = fans.find((q, i) => i !== out && Math.abs(q.x - x) < 44);
      if (f) { ink--; near = 14; k.sfx('stamp', .7); k.bad(); mark(f); }      // 폐지가 들어간 자리에서 구경하던 투구에 찍힌다
    }
  }
  function done(good) {
    over = true;
    if (good) {
      k.add(N.finale, X, F - 116, '백지 그대로'); k.special(); k.call('blank', fans[0], true); k.sfx('m_claps', .7);
      k.run(function* () { yield* k.wait(24); boss.cell = 25; yield* k.wait(36); boss.cell = 26; });
    }
    k.finish(140);
  }
  return {
    mute: ['attack', 'jump'],
    busy: () => !over,
    step() {
      const t = k.t;
      // 폐지 더미는 한쪽만 나와 있다. 바뀌기 전에 다음 쪽 종이 끝이 먼저 올라온다
      const turn = Math.floor(Math.max(0, t - 520) / 430) % 2 ? 0 : 1, soon = Math.floor(Math.max(0, t + 70 - 520) / 430) % 2 ? 0 : 1;
      if (turn !== out) { out = turn; swap = 14; k.sfx('paper', .6); }
      if (swap > 0) swap--;
      piles.forEach((o, i) => {
        const want = i === out ? 2 : i === soon ? 36 : 52;
        o.q.y += k.clamp(F + want - o.q.y, -4, 4); if (o.flat > 0) o.flat--; o.q.cell = o.flat ? 17 : 16;
      });
      // 예약표: 도장 밑에 오는 순간이 정해져 있다
      for (const o of [...slips, final]) {
        if (o.gone || t < o.at - 215) continue;
        if (!o.q) o.q = o.last && !k.has('watch') ? k.put('r6', 13, 0, F + 9, { k: .52, layer: 'over', z: 0 }) : k.put('m6', o.last ? 15 : 12, 0, F + 9, { k: .42, layer: 'over', z: 0 });
        const age = t - o.at, still = o.last ? k.clamp(age, 0, 86) : 0;
        o.q.x = X + (age - still) * V;
        if (o.q.x > 716) { o.q.gone = o.gone = true; }
        if (age === 0 || o.last && (age === 34 || age === 68)) hit(o);
        if (o.last && age === 74) done(o.hits === 3 && o.state !== 'bad');
      }
      // 도장: 조금 들렸다가 떨어진다. 망치가 있으면 그 위에서 멈춘다
      const times = [...slips.map(o => o.at), END, END + 34, END + 68], next = times.find(a => a >= t) ?? 1e9, past = t - (times.filter(a => a <= t).at(-1) ?? -999), to = drop === 2 ? F - 58 : F - 4, rest = OPEN + 6;
      let y = rest;
      if (past < 6 && drop) y = to; else if (past < 22 && drop) y = k.mix(to, rest, k.easeIO((past - 6) / 16));
      const wait = next - t;
      if (wait <= 6 && wait > 0 && past > 12) y = k.mix(y, k.hold && Math.abs(p.x - X) <= 25 ? F - 58 : F - 4, Math.pow(1 - wait / 7, 2));
      else if (wait < 26 && past > 22) y = rest - 5 + Math.sin(t * 1.4) * 1.2;
      head.y = y + 4; if (wait === 24) k.sfx('m_creak', .4);
      // 라그: 누르는 동안 망치를 머리 위에 받쳐 든다
      if (k.hold) held = true; else if (held) dump();
      if (dip > 0) dip--;
      if (near > 0) near--;
      if (near) k.pose(near > 10 ? 4 : 5);
      else if (k.hold && p.onGround) k.pose(dip ? 3 : Math.abs(p.vx) > .6 ? 1 + (t >> 3) % 2 : 0);
      else k.pose(null);
      drip.hide = !ink; drip.cell = 23 + ink; drip.x = p.x; drip.y = p.y - (k.hold ? dip ? 52 : 61 : 64);
    },
  };
};
})();
