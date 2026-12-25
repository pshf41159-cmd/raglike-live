/* 미니게임 1~3장. 놀이마다 k(story/rooms.js의 도구)를 받아 { step, rush, end, busy, mute }를 돌려준다.
   놀이 원안은 답/자원-미니게임안.md(아스트라). 점수와 난이도 숫자는 story/data.js의 MINI, 물건이 나오는 순서는 이 파일의 표. */
(function () {
'use strict';
const GAMES = window.STORY_GAMES = window.STORY_GAMES || {};
const set = (o, sheet, cell) => { o.sheet = sheet; o.cell = cell; };

// ---------- 1장. 결재는 한 번에: 쌓인 두께만큼 모았다가 누른다 ----------
GAMES.c1a = k => {
  const { p, F, N } = k, X = 335, TOP = F - 22, HAND = [0, 19, 20];
  const BUNDLES = [1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 2, 2, 1, 1, 1, 1, 2, 1, 2, 1, 1, 1, 2, 2, 1, 1, 1];
  let at = 0, n = 0, wait = 16, show = 0, chain = 0, glued = 0, felt = 0, turn = 0, mate = false, closing = false, seal = false;
  p.x = 262;
  const stand = k.put('r1', 6, 176, F, { k: .42, shade: 44 });
  k.put('m1', 22, X, F, { shade: 104 });
  k.put('m7', 4, X + 62, F, { k: .4, z: 1 });
  const pile = [0, 1, 2].map(i => k.put('m1', 12, X, TOP, { z: 2 + i, hide: true }));
  const flat = k.put('m1', 16, X, TOP, { z: 6, hide: true });
  const worker = k.actor('m1', 19, 438, { dir: -1 }), helper = k.actor('m1', 24, 716, { dir: -1 });
  const next = i => BUNDLES[(at + i) % BUNDLES.length];

  function carry() {   // 다음에 넣을 묶음이 손에 보인다
    const other = turn % 2 === 1;
    worker.be(HAND[next(mate && other ? 1 : 0)]);
    if (mate) helper.be(HAND[next(other ? 0 : 1)]);
  }
  function add() {
    const m = next(0), who = mate && turn % 2 ? helper : worker;
    at++; turn++;
    if (n + m > 3) { burst(who); return; }
    n += m;
    k.sfx('paper', .8); who.act(24, 14, 'r1'); carry();
    k.call(at === 1 ? 'thin' : n === 3 ? 'full' : 'add', who);
    wait = k.t < 330 ? 100 : mate ? 36 : Math.round(k.mix(72, 50, k.unit((k.t - 330) / 1100)));
  }
  // 종이가 넘치거나 너무 세게 쳐서 담당자를 덮는다
  function burst(who) {
    n = 0; chain = 0; show = 38; wait = 44;
    flat.hide = false; flat.cell = 18;
    who.act(17, 74, 'r1'); if (mate) (who === worker ? helper : worker).act(23, 40, 'r1');
    k.sfx('m_flop', .9); k.sfx('m_flutter', .8); k.call('crush', who, true); k.bad(); carry();
  }
  function stick(m) {   // 눌린 의뢰서가 종이 망치에 붙어 머리가 커진다
    for (let i = 0; i < m; i++) k.run(function* () {
      yield* k.wait(9 + i * 5);
      const q = k.put('r1', 11, X, TOP - 8, { k: .42, layer: 'over' });
      yield* k.arc(q, stand.x + 6, F - 92 * stand.k, 19, 44, -.13);
      q.gone = true; glued++;
      stand.k = Math.min(.74, stand.k + .0085); if (glued > 5) stand.cell = 10;
    });
  }
  function press(level) {
    const m = n;
    k.kick(1, .4 + m * .25, 1);
    if (level > m) { burst(worker); return; }
    n = 0; flat.hide = false;
    if (level < m) {
      chain = 0; show = 30; wait = 36; flat.cell = 17;
      k.sfx('m_press', .5); k.sfx('m_flutter', .8); k.call('weak', worker, true); k.bad();
      k.run(function* () {
        const q = k.put('r1', 11, X, TOP - 12, { k: .42, layer: 'over' });
        yield* k.arc(q, worker.x - 3, F - 47, 16, 34, .2);
        q.angle = .15; yield* k.wait(54); k.fade(q);
      });
      return;
    }
    show = 22; wait = 28; flat.cell = m === 3 ? 15 : 16; chain = m === 3 ? chain + 1 : 0;
    k.stop(2 + m * 2); k.sfx('m_press', .7 + m * .1); k.sfx('stamp', .4 + m * .18); k.dust(X - 34, F - 18); k.dust(X + 34, F - 18);
    k.add(N.pts[m] + (chain > 1 ? N.chain : 0), X, F - 96, chain > 1 ? chain + '연속' : '');
    stick(m);
    if (m === 3) { worker.act(14, 36, 'r1'); if (mate) helper.act(14, 36, 'r1'); k.good(); }
    if (seal) {
      k.add(N.finale, X, F - 124, '봉인 셋'); k.special(); k.finish(100);
      k.run(function* () { yield* k.wait(26); stand.cell = 10; k.sfx('stamp'); k.kick(-1, 1, .8); yield* k.glide(stand, { k: .98 }, 14, k.easeOut); });
    }
  }
  carry();
  return {
    rush() {
      mate = true; k.call('rush', helper, true);
      k.run(function* () { for (let i = 0; i < 42; i++) { helper.x -= 5.1; k.step2(helper, [24, 25], 5); yield; } helper.x = 502; carry(); });
    },
    step() {
      k.wall(289, 381, 52);
      // 모으는 동안 종이가 위에서부터 한 층씩 내려앉는다. 두께보다 더 모으면 떨린다
      const lv = k.level(), sunk = Math.min(lv, n);
      if (sunk > felt) k.sfx(sunk === n ? 'm_clunk' : 'm_press', .34);
      felt = sunk;
      const size = seal ? .62 : .5;
      pile.forEach((o, i) => {
        o.hide = i >= n || show > 0; o.k = size;
        o.y = TOP - i * 26 * size + Math.max(0, i - (n - sunk) + 1) * 4;
        o.x = X + (n && lv > n ? Math.sin(k.t * 1.9) * 1.6 : 0);
      });
      if (show > 0 && !--show) flat.hide = true;
      if (!closing && k.left <= 250) { closing = true; worker.be(21); helper.be(21); }
      if (closing) {
        if (!seal && !show && (!n || k.left <= 168)) {
          if (k.left <= 172) { seal = true; n = 3; worker.act(24, 30, 'r1'); helper.act(24, 30, 'r1'); worker.be(23, 'r1'); helper.be(23, 'r1'); k.sfx('m_flop'); k.sfx('stamp', .6); k.kick(1, .5, .8); }
        }
      } else if (--wait <= 0) add();
      const s = k.struck(flat, { x: X - 30, y: F - 78, w: 60, h: 78 });
      if (s && n && !show && !k.j.quit) { const done = seal; press(Math.max(1, s.level)); if (done && !k.j.quit) k.finish(70); }
    },
  };
};

// ---------- 1장. 일행이세요?: 라그가 뛰면 줄이 지나가고 내려서면 막힌다 ----------
GAMES.c1b = k => {
  const { p, F, N } = k, GATE = 335, SEAT = [458, 505, 552, 599], IN = 39, SIZE = .46;
  // 한 차례에 들어갈 일행들. 붙어 있는 일행은 끊을 수 없고, 빈 의자는 늘 딱 맞는 수로 나온다
  const TURNS = [[1, 1], [1], [2], [1, 1, 1], [2, 1], [1, 2], [1, 1], [3], [1, 1, 2], [2, 2], [1, 3], [2, 1, 1], [1], [3, 1], [1, 2, 1], [2, 2], [3], [1, 1, 1, 1], [2, 1], [1, 3], [2, 2], [1, 1, 2]];
  const flow = TURNS.flat();
  let made = 0, turn = 0, line = [], seats = [], runners = [], inside = 0, first = -1, hop = 0, ground = true, hush = 30, over = false, last = false, sealed = false, lone = null;
  p.x = GATE; p.facing = -1;
  const keeper = k.actor('m7', 2, 404, { z: -1, y: F - 2 });

  const part = (cell, x, dx, shade) => Object.assign(k.put('m1', cell, x + dx, F, { k: SIZE, shade }), { dx, walk: [cell, cell + 1] });
  const unit = (size, x) => ({ size, x, parts: size === 1 ? [part(24, x, 0, 34)] : size === 2 ? [part(26, x, -17, 70)] : [part(24, x, -76, 34), part(26, x, -17, 70)] });
  const tail = u => u.x - (u.size - 1) * IN;
  const gap = () => k.rush ? N.gap - 5 : N.gap;
  function fill() {
    while (!last && line.reduce((a, u) => a + u.size, 0) < 10) {
      const back = line.at(-1), size = flow[made++ % flow.length];
      line.push(unit(size, back ? Math.min(tail(back) - gap(), -30) : 292));
    }
  }
  // 맨 앞부터 일행 단위로 세어 의자 수를 정한다. 그래서 언제나 정확히 채울 수 있다
  function open(count) {
    let n = 0;
    if (count) n = count;
    else { const want = TURNS[turn++ % TURNS.length].length; for (let i = 0; i < want && line[i] && n + line[i].size <= 4; i++) n += line[i].size; }
    inside = 0; first = -1; over = false; sealed = false;
    seats = SEAT.slice(0, Math.max(1, n)).map(x => ({ x, who: false,
      chair: k.put('m7', 0, x, F, { k: SIZE, shade: 34 }), ticket: k.put('r1', 0, x, F + 21, { k: .3, alpha: .28 }) }));
    k.sfx('chair', .5);
  }
  function close(drop) {   // 앉아 있던 손님들이 나간다
    for (const s of seats) {
      s.ticket.gone = true;
      if (!s.who) { s.chair.gone = true; continue; }
      s.chair.gone = true;
      if (drop) continue;
      const q = k.put('m1', 24, s.x, F, { k: SIZE, shade: 34 });
      k.run(function* () { while (q.x < 730) { q.x += 5; k.step2(q, [24, 25], 5); yield; } q.gone = true; });
    }
    seats = [];
  }
  function pass(u) {
    if (first < 0) first = hop; else if (first !== hop) first = 0;    // 여러 번에 나눠 들였다
    for (let i = 0; i < u.size; i++) {
      const at = inside++, q = k.put('m1', 24, u.x - i * IN, F, { k: SIZE, shade: 34, z: 3 });
      runners.push({ q, seat: Math.min(at, seats.length - 1), extra: at >= seats.length, lone: !!u.lone });
    }
    if (inside > seats.length) over = true;
    for (const o of u.parts) o.gone = true;
    k.sfx('m_patpat', .7);
    if (u.size > 1) k.call('pair', keeper);
  }
  function full() {
    const once = first > 0;
    k.add(N.fit + (once && seats.length > 1 ? N.once : 0), 528, F - 88, once && seats.length > 1 ? '한 번에 만석' : '만석');
    k.sfx('m_call'); keeper.act(3, 30); k.call('fit', keeper); k.good();
    hush = 46;
    if (last) {
      if (lone) { k.add(N.finale, 505, F - 112, '마지막 손님'); k.special(); }
      p.facing = 1; k.pose(11); k.finish(120); return;
    }
    k.run(function* () { yield* k.wait(24); close(); yield* k.wait(16); if (!last) open(); });
  }
  function spill() {   // 넘친 만큼 한 의자에 뭉쳐서 굴러간다
    const x = seats.at(-1).x;
    hush = 72; k.bad(); k.sfx('m_flop'); k.sfx('chair', .8); k.kick(1, .8, .8); k.call('over', keeper, true);
    close(true);
    const q = k.put('r1', 21, x, F, { k: .56, shade: 70, z: 4 });
    k.run(function* () { yield* k.wait(24); while (q.x < 740) { q.x += 5.4; q.angle += .1; yield; } q.gone = true; });
    if (last) { k.finish(90); return; }
    k.run(function* () { yield* k.wait(50); if (!last) open(); });
  }
  // 마지막: 의자 하나, 아무도 안 나서고 맨 뒤의 빈손 손님만 걸어 나온다. 그 뒤에는 일행이 바짝 붙어 온다
  function finale() {
    last = true; hush = 0; close(); runners.forEach(r => r.q.gone = true); runners = [];
    for (const u of line) for (const q of u.parts) { q.y = F - 8; q.layer = 'back'; if (q.walk[0] === 24) set(q, 'r1', 23); }
    const one = unit(1, 58); one.lone = true;
    line = [one, unit(3, 14)];
    open(1); k.call('last', one.parts[0], true);
  }
  fill(); open();
  return {
    get mute() { return p.onGround ? ['left', 'right', 'dash', 'attack'] : ['left', 'right', 'dash']; },
    busy: () => last && !k.j.quit,
    step() {
      p.x = GATE;
      const shut = p.y >= F - 20;
      if (!p.onGround && ground) hop++;
      ground = p.onGround;
      if (hush > 0) hush--;
      if (!last && k.left <= 300 && !runners.length) finale();
      // 줄: 맨 앞은 라그 배에 막히고, 뒤는 앞사람 등에 막힌다
      const speed = (last ? 1.5 : k.rush ? N.run * 1.25 : k.mix(N.run, N.run * 1.15, k.unit(k.t / 1500))) * (hush > 0 && !last ? 0 : 1);
      for (let i = 0; i < line.length; i++) {
        const u = line[i], front = line[i - 1], was = u.x;
        const stop = front ? tail(front) - (last ? 34 : gap()) : shut || !seats.length ? GATE - 27 : 999;
        const far = !last && u.x < 0 ? 3 : 1;      // 화면 밖의 줄은 금방 따라붙는다
        if (u.x < stop) u.x = Math.min(stop, u.x + speed * far);
        const moved = u.x - was > .2, blocked = !i && !moved && shut;
        for (const q of u.parts) {
          q.x = u.x + q.dx;
          if (moved) { q.sheet = 'm1'; k.step2(q, q.walk, 8); }
          else if (blocked && u.size === 1) set(q, 'm1', u.lone ? 24 : 23);
          else if (q.walk[0] === 24 && u.size === 1 && !u.lone) set(q, 'r1', 22);
          else q.cell = q.walk[0];
        }
        if (blocked) k.call('block', u.parts[0]);
      }
      if (line[0] && !shut && seats.length && line[0].x > GATE - 10) pass(line.shift());
      fill();
      // 들어간 손님은 빈 의자로 뛰어가 앉는다
      for (const r of runners) {
        const x = seats[r.seat]?.x ?? 740;
        r.q.x = Math.min(x, r.q.x + N.dash); k.step2(r.q, [24, 25], 4);
        if (r.q.x < x) continue;
        r.q.gone = r.done = true;
        const s = seats[r.seat];
        if (!s) continue;
        if (r.extra) { r.crash = true; continue; }
        s.who = true; s.ticket.alpha = 1; set(s.chair, 'm1', 28); k.sfx('m_seatpop', .8);
        k.run(function* () { yield* k.wait(12); if (s.chair.cell === 28) s.chair.cell = 29; });
        k.add(N.seat, x, F - 58);
        if (r.lone && !over) lone = true;
      }
      const crash = runners.some(r => r.crash);
      runners = runners.filter(r => !r.done);
      if (crash && seats.length) { runners.forEach(r => r.q.gone = true); runners = []; spill(); return; }
      if (seats.length && !sealed && !over && inside === seats.length && shut) sealed = true;
      if (sealed && seats.length && seats.every(s => s.who) && !k.j.quit) { sealed = false; full(); inside = -99; }
    },
  };
};

// ---------- 2장. 칼각 세탁소: 양 끝이 포개지는 순간 가운데를 내려찍는다 ----------
GAMES.c2a = k => {
  const { p, F, N, G } = k, TOP = F - 15, SIZE = .36, TURN = 9;
  // [가운데 x, 먼저 올라오는 쪽(-1 왼쪽, 1 오른쪽, 0 같이), 늦는 틱, 겹쳐 있는 틱]
  const LIST = [[340, 0, 0, 46], [300, 0, 0, 38], [392, -1, 8, 32], [280, 1, 8, 30], [420, -1, 12, 28], [330, 1, 14, 26], [262, -1, 10, 24], [408, 1, 16, 24], [350, -1, 6, 22], [430, 0, 0, 20],
    [270, 1, 18, 22], [380, -1, 14, 20], [300, 1, 10, 18], [416, -1, 18, 18], [250, 0, 0, 17], [360, 1, 16, 17], [430, -1, 12, 16], [290, 1, 18, 16]];
  const LARGE = [[330, -1, 10, 13], [396, 1, 12, 13], [290, -1, 8, 12], [404, 1, 10, 12]];
  let at = 0, big = 0, wait = 10, tw = null, last = false, high = 0, lean = 0, stack = [];
  p.x = 210; p.y = TOP;
  G.layout.plats = [[158, TOP, 364]];
  k.put('m2', 6, 154, F, { wide: 372, z: -1 });
  const tub = k.actor('r2', 8, 100), holder = k.actor('m2', 9, 582, { dir: -1 });

  function toss() {
    const large = k.rush, [cx, lead, lag, hold] = last ? [340, 0, 0, 13] : large ? LARGE[big++ % LARGE.length] : LIST[Math.min(at++, LIST.length - 1)];
    wait = 999;
    k.sfx('m_cloth', .7); k.call(large ? 'large' : 'spin', large ? holder : tub);
    const q = k.put('r2', 12, 124, F - 46, { k: large ? .62 : .46, layer: 'over' });
    k.run(function* () {
      for (let i = 1; i <= 18; i++) { const e = i / 18; q.x = k.mix(124, cx, e); q.y = k.mix(F - 46, TOP, e) - 150 * e * (1 - e); q.cell = 12 + (i >> 3) % 2; yield; }
      q.gone = true;
      const half = dir => k.put('towel', large ? 6 : 0, cx, TOP, { k: SIZE, dir, z: 1 });
      tw = { cx, lead, lag, hold, big: large, final: last, t: -18, left: half(-1), right: half(1) };
      k.sfx('m_flop', .4);
    });
  }
  // 지금 양쪽 칸이 몇 번째이고, 포개져 있는지(1 첫 겹침, 2 두 번째)
  function fold(o) {
    const shut = o.lag + TURN * 3, open = shut + o.hold, again = open + 26, done = again + (o.big ? 30 : 22), t = o.t;
    const side = late => t < late ? 0 : Math.min(4, 1 + Math.floor((t - late) / TURN));
    if (t < open) return [side(o.lead > 0 ? o.lag : 0), side(o.lead < 0 ? o.lag : 0), t >= shut ? 1 : 0];
    if (t < again) { const q = t - open, c = q < 7 || q >= 19 ? 5 : 3; return [c, c, 0]; }
    if (t < done) return [4, 4, 2];
    const q = t - done, c = q < 6 ? 5 : q < 12 ? 3 : q < 18 ? 2 : q < 24 ? 1 : 0;
    return [c, c, 0, q > 34];
  }
  const clear = () => { tw.left.gone = tw.right.gone = true; tw = null; wait = 20; };
  function pileUp(q, bad) {
    lean += bad * (high % 2 ? 2.4 : -1.6);
    const y = F - 50 - high * 7;
    k.run(function* () {
      yield* k.arc(q, holder.x + lean, y, 20, 60, 0);
      q.k = .3; q.z = 5 + high; stack.push(q); k.sfx('m_flop', .6);
      // 더미가 높아지면 추랑이는 발만 남는다
      if (stack.length === 9) { for (const o of stack) o.gone = true; stack = []; holder.be(17, 'r2'); holder.dir = 1; high = 4; lean *= .5; }
    });
    high++;
  }
  function stamp(x) {
    const off = Math.abs(x - tw.cx), over = fold(tw)[2];
    if (off > N.near[2]) return;
    const o = tw;
    k.kick(p.facing, .8, 1);
    if (!over) {   // 아직 안 포개졌다. 망치에 감긴다
      clear();
      const q = k.put('m2', 4, x + p.facing * 34, TOP - 6, { mid: true, layer: 'over' });
      k.sfx('m_cloth'); k.bad();
      k.run(function* () {
        yield* k.wait(16); set(q, 'r2', 12); q.mid = false; q.y += 30; q.k = .42;
        yield* k.arc(q, tub.x - 14, F - 40, 24, 70, .1);
        set(q, 'm2', 2); q.angle = 0; q.k = .34; q.y = F - 47; q.layer = 'under'; q.z = 6; k.sfx('m_flop', .7); k.call('head', tub, true);
        yield* k.wait(80); k.fade(q);
      });
      return;
    }
    const q = off <= N.near[0] ? 0 : off <= N.near[1] ? 1 : 2, first = over === 1 && !q;
    clear();
    k.stop(q ? 3 : 6); k.sfx('m_flop'); k.sfx('m_press', q ? .3 : .8);
    k.add((o.big ? N.big : N.pts)[q] + (first ? N.first : 0), o.cx, TOP - 78, first ? '첫 겹침' : '');
    k.call(q === 2 ? 'long' : 'square', holder); if (!q) k.good();
    const cloth = k.put('m2', o.big ? 5 : q, o.cx, TOP, { k: .46, layer: 'over' });
    if (o.final) {
      if (first) { k.add(N.finale, o.cx, TOP - 104, '꽃무늬 넷'); k.special(); }
      k.finish(100);
    }
    k.run(function* () { yield* k.wait(18); if (o.final && first) set(cloth, 'r2', 11); pileUp(cloth, q); });
  }
  return {
    step() {
      if (!tw && --wait <= 0 && !k.j.quit) { if (k.left <= 330) last = true; toss(); }
      if (tw) {
        tw.t++;
        const [l, r, over, out] = fold(tw), base = tw.big ? 6 : 0;
        if (over && !tw.was) k.sfx('m_cloth', .4);
        tw.was = over; tw.left.cell = base + l; tw.right.cell = base + r;
        if (k.slam()) stamp(p.x);
        if (tw && out) { const final = tw.final; k.sfx('m_cloth', .5); clear(); if (final) k.finish(30); }
      }
    },
    busy: () => !!tw,
  };
};

// ---------- 2장. 방금 닦았는데: 젖은 칸만 밟고 건너간다 ----------
GAMES.c2b = k => {
  const { p, F, N, G } = k, X0 = 105, W = 60;
  // 가는 쪽에서 본 바닥. 1 젖음, 0 마름. 마지막 줄은 의자까지 이어진다
  const ROWS = ['11110111', '11011011', '11100111', '10110011', '01011101', '10010011', '00101100', '10001010', '01001001', '00010000', '10100101', '01000110'], LAST = '10010100';
  let row = 0, dir = 1, foot = -1, marks = 0, busy = 0, last = false, sat = false, chair = null;
  p.x = 60;
  k.put('m2', 24, 62, F + 8, { layer: 'back' }); k.put('m2', 24, 623, F + 8, { layer: 'back' });
  const door = k.put('r2', 25, 340, F - 3, { layer: 'back', k: .72, z: -3 });
  const tiles = [...Array(8)].map((_, i) => Object.assign(k.put('m2', 15, X0 + W / 2 + i * W, F + 24, { layer: 'back' }), { wet: false, print: 0, wipe: 0 }));
  const boy = k.actor('r2', 8, 34, { layer: 'back', y: F - 6, k: .46 }), guest = k.actor('r2', 18, 645, { z: 1 });
  const staff = k.actor('m2', 18, 420, { layer: 'back', y: F - 8, k: .46 });

  function lay(text) {
    marks = 0; busy = 22; foot = -1;
    const list = dir > 0 ? [...text] : [...text].reverse();
    (dir > 0 ? guest : boy).act(dir > 0 ? 22 : 21, 34, 'm2');
    k.sfx('m_splash', .6);
    for (const o of tiles) { o.wet = false; o.print = 0; }
    k.run(function* () {
      for (let q = 0; q < 8; q++) {
        const i = dir > 0 ? 7 - q : q;
        if (list[i] === '1') { tiles[i].wet = true; k.fx('m2', [10, 11], tiles[i].x, F + 4, { k: .42, per: 5 }); }
        yield* k.wait(2);
      }
    });
  }
  function touch(i) {
    const o = tiles[i];
    if (o.wet) {
      o.wet = false; o.wipe = 9; k.add(N.wipe, o.x, F - 62); k.sfx('m_wipe', .7); k.call('dry', staff);
    } else if (o.print) { o.print = 0; o.wipe = 9; k.add(N.print, o.x, F - 62); k.sfx('m_wipe', .5); }
    else {
      o.print = 1 + marks % 2; marks++;
      k.add(-N.print, o.x, F - 62); k.sfx('m_squeak'); k.call('print', staff, true); k.bad();
      // 야간반이 그 자리를 보고, 자기 발을 보고, 한 걸음 다가온다
      if (!staff.moving) k.run(function* () {
        staff.moving = true; staff.dir = Math.sign(o.x - staff.x) || 1;
        yield* k.wait(20); staff.act(19, 30); yield* k.wait(30); staff.act(20, 20); k.sfx('m_squeak', .5);
        yield* k.glide(staff, { x: k.clamp(staff.x + staff.dir * 22, 130, 560) }, 18); k.call('mine', staff, true); staff.moving = false;
      });
    }
  }
  function arrive() {
    const clean = !marks && !tiles.some(o => o.wet);
    if (clean) { k.add(N.clean, dir > 0 ? 590 : 92, F - 84, '깨끗한 한 줄'); k.sfx('m_claps', .5); k.call('clean', staff, true); k.good(); }
    dir = -dir; row++;
    if (dir > 0 && k.left <= 430) {
      last = true;
      const towel = k.has('towel');
      chair = k.put(towel ? 'm2' : 'r2', towel ? 23 : 21, 603, F, { shade: 40 });
      k.sfx('chair', .7); k.call('sit', guest, true); lay(LAST);
    } else lay(ROWS[Math.min(row, ROWS.length - 1)]);
  }
  // 의자에 내려앉았다. 접은 수건이 있으면 옆 손님 머리에 얹어 준다
  function sit() {
    const clean = !marks && !tiles.some(o => o.wet), towel = k.has('towel');
    sat = true; p.x = 603; p.facing = 1; p.vx = 0;
    k.sfx('m_seatpop'); if (clean) { k.add(N.finale, 590, F - 84, '발자국 없이'); k.special(); }
    k.finish(130);
    k.run(function* () {
      if (towel) { chair.gone = true; k.pose(7); yield* k.wait(34); guest.be(20, 'r2'); k.sfx('m_flop', .6); yield* k.wait(16); }
      else chair.gone = true;
      k.pose(6);
    });
  }
  lay(ROWS[0]);
  return {
    rush() { door.cell = 26; k.sfx('door', .6); },
    busy: () => last && !sat,
    step() {
      tiles.forEach((o, i) => {
        if (o.wipe > 0) o.wipe--;
        o.cell = o.wet ? 12 + ((k.t >> 4) + i) % 2 : o.wipe ? 14 : o.print ? 15 + o.print : 15;
      });
      if (sat) return;
      if (busy > 0) { busy--; return; }
      const on = p.onGround && !p.dash, i = Math.floor((p.x - X0) / W), here = on && i >= 0 && i < 8 ? i : -1;
      if (here !== foot) { if (here >= 0) touch(here); foot = here; }
      if (last) { if (on && p.x > 586) sit(); }
      else if (on && (dir > 0 ? p.x > 590 : p.x < 100)) arrive();
    },
  };
};

// ---------- 3장. 목소리 좀 내려요: 줄을 당기고 늦춰서 나팔을 객석에 맞춘다 ----------
GAMES.c3a = k => {
  const { p, F, N } = k, HX = 130, HY = F - 66, SIZE = .62, RAD = Math.PI / 180;
  // 객석이 오르내리는 길: [가운데 높이, 폭, 빠르기]
  const PATH = [[236, 22, .014], [206, 48, .018], [226, 54, -.02], [186, 58, .022], [216, 64, -.024], [180, 60, .027], [230, 50, -.03], [200, 70, .024], [188, 64, -.03], [220, 62, .032], [196, 74, -.028], [206, 70, .034]];
  let made = 0, rows = [], wait = 0, scare = 0, dive = 0, twin = null, angle = 0;
  p.x = 230;
  k.put('m3', 2, HX, F, { k: SIZE, shade: 60 });
  const horn = k.put('m3', 0, HX, HY, { k: SIZE, mid: true, z: 2 });
  k.put('m3', 5, 182, F, { k: .5 });
  const rope = k.put('m3', 4, 196, F - 4, { to: [230, F - 4], k: .5, z: 1 });
  const crew = k.actor('r3', 22, 62), spy = k.actor('r3', 24, 452, { k: .46 });
  const upper = k.actor('r3', 14, 446, { y: 92, k: .4, shade: 0 }), shelf = k.put('r3', 28, 446, 112, { k: .62, z: -1 });
  const core = [...Array(7)].map((_, i) => k.put('m3', 9, 0, 0, { mid: true, k: .42, i })), side = [...Array(10)].map((_, i) => k.put('m3', 6, 0, 0, { mid: true, k: .26, i }));

  function row(x, path, n, need) {
    const size = n > 2 ? .4 : .25, r = { x: x + 96, to: x, path, need, size, born: k.t, up: 0, out: false, alpha: .7,
      cloud: k.put('big', 0, x, 0, { k: size, z: 3 }),
      seats: (n > 2 ? [-51, -17, 17, 51] : [-18, 18]).map(dx => ({ dx, heard: 0, mid: 0, at: 0, q: k.put('m3b', 13, x, 0, { k: .4, z: 4 }) })) };
    rows.push(r);
    return r;
  }
  const place = r => {
    const [c, a, sp] = r.path;
    r.y = c + a * Math.sin((k.t - r.born) * sp);
    r.cloud.x = r.x; r.cloud.y = r.y + 128 * r.size; r.cloud.alpha = r.alpha;
    for (const s of r.seats) { s.q.x = r.x + s.dx; s.q.y = r.y + 2; s.q.alpha = r.alpha; }
  };
  const beam = x => HY - Math.tan(angle * RAD) * (x - HX);
  function hear(r) {
    let heard = false;
    for (const s of r.seats) {
      const far = r.to + s.dx - HX, off = Math.abs(beam(s.q.x) - (r.y - 28)), mid = off < Math.tan(N.mid * RAD) * far, on = off < Math.tan(N.wide * RAD) * far;
      if (s.at) { const t = k.t - s.at; s.q.cell = t < 9 ? 1 : 2 + (t >> 3) % 2; continue; }
      if (on) { s.heard += mid ? 2 : 1; if (mid) s.mid++; heard = true; }
      s.q.cell = s.heard > r.need * .7 ? 1 : on ? 0 : 13;
      if (s.heard < r.need) continue;
      s.at = k.t; r.up++;
      const good = s.mid * 2 > r.need * .6;
      k.add(N.seat + (good ? N.core : 0), s.q.x, r.y - 62); k.sfx('m_seatpop', .7); k.call(good ? 'center' : 'hear', s.q);
    }
    if (r.up < r.seats.length || r.out) return heard;
    r.out = true; r.done = k.t;
    const span = Math.max(...r.seats.map(s => s.at)) - Math.min(...r.seats.map(s => s.at)), same = span <= N.twin && r.seats.length > 2;
    k.add(N.row + (same ? N.all : 0), r.x, r.y - 84, same ? '동시 기립' : '전원 기립'); k.sfx('m_claps', .8); k.good();
    if (twin) {
      if (twin.every(q => q.done) && Math.abs(twin[0].done - twin[1].done) <= N.twin) {
        k.add(N.both, 545, 84, '두 줄 동시'); k.special(); k.call('both', crew, true); k.kick(1, .8, .5);
      }
    }
    k.run(function* () { yield* k.wait(30); yield* k.glide(r, { x: r.x + 150, alpha: 0 }, 34); for (const s of r.seats) s.q.gone = true; r.cloud.gone = true; r.dead = true; });
    return heard;
  }
  const come = r => k.run(function* () { yield* k.glide(r, { x: r.to, alpha: 1 }, 26); r.on = true; });
  const pair = () => { const s = .026 * (1 + made % 3 * .12); made++; twin = [row(504, [196, 58, s], 2, 36), row(588, [196, 58, -s], 2, 36)]; twin.forEach(come); };
  row(540, PATH[made++], 4, N.need); come(rows[0]);
  return {
    mute: ['attack'],
    rush() { crew.be(13, 'r3'); for (const r of rows) if (!r.on) { r.out = r.dead = true; r.cloud.gone = true; for (const s of r.seats) s.q.gone = true; } },
    step() {
      p.x = k.clamp(p.x, 186, 456);
      const want = k.mix(-9, 24, k.unit((p.x - 195) / 250)), was = angle;
      angle += (want - angle) * .5;
      horn.angle = -angle * RAD; horn.cell = (k.t >> 3) % 2;
      const pull = p.onGround && !p.dash && p.vx > -.4;   // 오른쪽으로 갈 때는 줄을 어깨에 걸고 끈다
      k.pose(pull ? 14 + (p.vx > .6 ? (k.t >> 3) % 2 : 0) : null, { face: 1 });
      rope.to = pull ? [p.x - 24, F - 4] : [p.x, F - 4]; rope.cell = angle < was - .05 ? 3 : 4;
      if (Math.abs(angle - was) > .3 && k.t % 16 === 0) k.sfx('m_creak', .35);
      if (k.t % 40 === 1) k.sfx('horn', .16);
      // 소리결: 지금 겨눈 방향 그대로 뻗어 있다. 굵은 결이 가운데, 얇은 결이 닿는 끝
      const lay = (o, deg, d, far) => { o.x = HX + Math.cos(deg * RAD) * d; o.y = HY - Math.sin(deg * RAD) * d; o.angle = -deg * RAD; o.alpha = Math.min(1, (d - 40) / 40, (far - d) / 70); };
      for (const o of core) lay(o, angle, 62 + (k.t * 5 + o.i * 64) % 448, 510);
      for (const o of side) { const d = 74 + (k.t * 5 + (o.i >> 1) * 88) % 440; lay(o, angle + (o.i % 2 ? N.wide : -N.wide), d, 514); o.alpha *= .62; o.cell = d < 200 ? 6 : 7; o.k = .2 + d * .0003; }
      // 객석
      rows = rows.filter(r => !r.dead);
      if (k.rush) {
        const live = rows.filter(r => !r.out);
        if (!live.length && ++wait > 14 && k.left > 60) { wait = 0; pair(); }
      } else {
        const live = rows.filter(r => !r.out);
        // 다음 객석이 뒤에서 먼저 오르내린다
        if (live.length < 2 && k.left > 560) row(540, PATH[Math.min(made++, PATH.length - 1)], 4, N.need);
        if (live[0] && !live[0].on && !live[0].coming && !rows.some(r => r.out && !r.dead && r.x < 600)) { live[0].coming = true; come(live[0]); }
        if (!live.length && k.left > 480) row(540, PATH[PATH.length - 1], 4, N.need);
      }
      for (const r of rows) { place(r); if (r.on) hear(r); }
      // 너무 위, 너무 아래
      if (angle > 20.5) scare++; else scare = 0;
      if (scare === 26 && !dive) {
        dive = 1; upper.act(12, 26, 'r3'); k.call('high', upper, true); k.bad();
        k.run(function* () { yield* k.wait(26); upper.be(16, 'r3'); k.sfx('m_flop', .6); for (let i = 0; i < 190; i++) { upper.y += 1.2; upper.x += Math.sin(i * .06) * .8; yield; } k.fade(upper, 20); });
      }
      if (angle < -6.8 && spy.cell === 24) { spy.act(26, 60, 'r3'); k.call('low', spy, true); }
      shelf.y = 112 + Math.sin(k.t * .03) * 2; if (!dive) upper.y = shelf.y - 18;
    },
  };
};

// ---------- 3장. 객석이 무겁다: 라그의 무게로 구름 무대의 수평을 잡는다 ----------
GAMES.c3b = k => {
  const { p, F, N, G } = k, CX = 340, CY = 225, HALF = 229, RAD = Math.PI / 180, SIZE = .42;
  // [오는 시각, 앉는 자리(-1 왼쪽 끝 ~ 1 오른쪽 끝)]
  const COMING = [[30, -.8], [270, .72], [500, .46], [720, -.44], [940, .88], [1170, .24], [1390, .58]];
  let queue = COMING.map(([at, s]) => ({ at, s })), guests = [], tilt = 0, riding = true, points = 0, calm = 0, fell = 0, ended = false, last = 0;
  p.x = 330; p.y = CY - 1;
  const lineY = x => CY + Math.tan(tilt * RAD) * (x - CX);
  k.put('r3', 20, CX, F, { k: .74, z: -2 });
  const bag = k.put('m3', 22, CX, F, { k: .74, z: -2, hide: true });
  const cloud = k.put('cloud', 0, CX, CY, { z: 0 });
  const lit = k.has('horns');
  const lamps = [-1, 1].map(d => ({ d, post: k.put(lit ? 'm3' : 'r3', lit ? 25 : 29, 0, 0, { k: .34, dir: d, z: 1, alpha: lit ? 1 : .8 }), bob: k.put('m3', 24, 0, 0, { k: .2, z: 2, y0: 1 }) }));
  const coward = k.actor('r3', 15, 72, { y: CY + 6, k: .44, shade: 0, z: 2 }), island = k.put('r3', 28, 72, CY + 34, { k: .74, z: 1 });
  const at = s => { const c = Math.cos(tilt * RAD) * HALF, y = Math.sin(tilt * RAD) * HALF; return [CX + s * c, CY + s * y]; };

  function invite(s) {   // 의자가 먼저 내려와 어디에 무게가 실릴지 보인다
    while (guests.some(g => Math.abs(g.s - s) < .13)) s -= Math.sign(s || 1) * .14;
    const g = { s, home: s, w: 0, saved: false, risk: false, q: null };
    guests.push(g);
    const chair = k.put('m3', 26, 0, 0, { k: SIZE, z: 3 });
    k.run(function* () {
      for (let i = 0; i < 74; i++) { const [x, y] = at(g.s); chair.x = x; chair.y = y - 150 * (1 - k.easeOut(i / 74)); chair.alpha = Math.min(1, i / 10); yield; }
      chair.gone = true;
      const man = k.put('r3', 16, 0, 0, { k: SIZE, z: 3 });
      g.q = k.put('m3b', 12, 0, 0, { k: SIZE, z: 3 });
      for (let i = 0; i < 20; i++) { const [x, y] = at(g.s); man.x = x; man.y = y - 96 * (1 - i / 20); yield; }
      man.gone = true; g.q.cell = 0; g.w = 1; k.sfx('m_seatpop'); k.sfx('chair', .5); k.call('first', g.q);
    });
  }
  function drop(g) {   // 의자가 먼저 떨어지고, 앉은 채로 조금 더 떠 있다가 낙하산을 편다
    const d = Math.sign(g.s), { x, y } = g.q;
    g.q.gone = true; guests = guests.filter(o => o !== g); fell++;
    k.sfx('chair', .8); k.bad();
    const chair = k.put('m3b', 12, x, y, { k: SIZE, layer: 'over' });
    k.toss(chair, d * 1.6, -1.5, { spin: d * .09, floor: F + 46, n: 120 });
    const man = k.put('m3b', 6, x + d * 8, y, { k: SIZE, layer: 'over' });
    k.call('fall', man, true);
    k.run(function* () {
      yield* k.wait(30); set(man, 'r3', 16); k.sfx('m_flop', .7);
      for (let i = 0; i < 110; i++) { man.x += d * .9; man.y += 1.1; yield; }
      k.fade(man);
    });
    if (k.left > 260) queue.push({ at: k.t + 80, s: g.home });
  }
  function swap() {   // 오른쪽 손님 하나가 왼쪽 빈자리로 옮겨 간다
    const g = guests.filter(o => o.w && !o.walk && o.s > .1).sort((a, b) => a.s - b.s)[0];
    if (!g) return;
    g.walk = true; k.call('change', g.q, true);
    k.run(function* () {
      g.q.dir = -1; g.q.cell = 7; yield* k.wait(18);
      while (g.s > -.22 && guests.includes(g)) { g.s -= .0085; k.step2(g.q, [8, 9], 6); yield; }
      g.walk = false; g.home = g.s; g.q.dir = 1; k.sfx('m_seatpop', .8);
    });
  }
  function cling() {
    coward.be(14, 'r3'); k.call('cling', coward, true); k.sfx('m_creak');
    k.run(function* () {
      yield* k.glide(island, { alpha: 0 }, 24);
      const [x, y] = at(-1);
      yield* k.arc(coward, x, y - 2, 14, 16, 0);
      set(coward, 'm3b', 10); coward.be(10, 'm3b'); last = 1; fell = 0; calm = 0; k.sfx('rope', .7); k.kick(-1, .7, .7);
    });
  }
  return {
    mute: ['attack'],
    rush() { queue = queue.filter(q => q.at < k.t); invite(-.6); invite(-.9); },
    busy: () => last === 1 && !ended,
    step() {
      for (const q of queue.filter(q => q.at <= k.t)) { queue = queue.filter(o => o !== q); if (guests.length < 8) invite(q.s); }
      if (k.left === 330) swap();
      if (k.left === 215) cling();
      // 무게: 끝으로 갈수록 크게 기운다
      const s = k.clamp((p.x - CX) / HALF, -1, 1), torque = guests.reduce((a, g) => a + g.w * g.s, 0) + (riding ? N.rag * s : 0) - (last ? N.cling : 0);
      tilt += (k.clamp(torque * 4.6, -N.max, N.max) - tilt) * .05;
      const lean = Math.abs(tilt), d = Math.sign(tilt), sliding = lean > N.tilt;
      cloud.angle = tilt * RAD;
      bag.hide = lean < 3; bag.cell = d < 0 ? 22 : 23;
      if (sliding && k.t % 34 === 0) k.sfx('m_creak', .6);
      // 손님과 의자
      guests.sort((a, b) => a.s - b.s);
      for (let i = 0; i < guests.length; i++) {
        const g = guests[i], after = guests[i + 1];
        if (!g.w) { if (g.q) { const [x, y] = at(g.s); g.q.x = x; g.q.y = y; g.q.angle = tilt * RAD; } continue; }
        if (sliding && !g.walk) g.s += d * (lean - N.slide) * .00045;
        if (after?.w && !g.walk && !after.walk && after.s - g.s < .125) { const push = (.125 - after.s + g.s) / 2; g.s -= push; after.s += push; }
        const [x, y] = at(g.s);
        g.q.x = x; g.q.y = y; g.q.angle = tilt * RAD;
        if (!g.walk) { g.q.cell = lean > 10.5 ? 5 : lean > 7 ? 4 : 0; g.q.dir = lean > 7 ? d : 1; }
        if (Math.abs(g.s) > .9 && lean > 7 && Math.sign(g.s) === d) { g.risk = true; k.call('lean', g.q); }
        else if (g.risk && lean < 4) { g.risk = false; if (!g.saved) { g.saved = true; k.add(N.save, x, y - 62, '구했다'); k.sfx('m_claps', .7); k.good(); } }
      }
      for (const g of guests.slice()) if (g.w && Math.abs(g.s) > 1.02) drop(g);
      // 수평이면 남아 있는 손님만큼 쌓인다
      const n = guests.filter(g => g.w).length;
      if (lean <= N.tilt && n && ++points >= 40) { points = 0; k.add(n, CX, CY - 66); }
      if (last === 1 && !ended) {
        calm = lean < 5 && !fell ? calm + 1 : 0;
        if (calm > 45) {
          ended = true; k.add(N.finale, CX, CY - 92, '만석 그대로'); k.special(); k.call('level', coward, true); k.sfx('m_claps'); k.finish(120);
          k.run(function* () { yield* k.wait(20); coward.be(11, 'm3b'); });
        }
      }
      for (const o of lamps) {
        const [x, y] = at(o.d * .955);
        Object.assign(o.post, { x, y: y + 1, angle: tilt * RAD }); Object.assign(o.bob, { x: x + o.d * 9 + tilt * .5, y: y - 27 + o.d * tilt * .15 });
      }
      if (last && coward.sheet === 'm3b') { const [x, y] = at(-1); coward.x = x; coward.y = coward.cell === 11 ? y + 1 : y + 78; coward.angle = 0; }
      else if (!last) { island.y = CY + 34 + Math.sin(k.t * .03) * 2; if (island.alpha === 1) coward.y = island.y - 28; }
      // 라그가 구름 위를 걷는다: 발밑의 작은 발판이 기울기를 따라 움직인다
      const over = Math.abs(p.x - CX) < HALF + 4, y = lineY(p.x);
      if (over && p.onGround && p.y < F - 3) { p.y = y; riding = true; } else riding = false;
      G.layout.plats = over ? [[p.x - 40, y, 80]] : [];
      if (riding && lean > 5 && Math.abs(p.vx) < .5) k.pose(12 + (k.t >> 4) % 2); else k.pose(null);
    },
  };
};
})();
