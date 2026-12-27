/* 보스방 무대에 직접 올라온 시청자 추랑이. 라그의 화면에서만 돈다.
   관람석 벽에서 난간을 넘어 올라오고(spawn), 차례 없이 저마다 제 쿨타임만 기다렸다 쓴다(use).
   라그가 관람석에서 끌어올리면 어느 방에서든 올라온다(spawn의 held). 걷고 뛰는 것은 시청자가 정하고(report), 물건을 쓰거나 맞는 동안은 여기서 순서 함수로 움직인다.
   sim.js는 near, stomp, quake, guard, tick만 부른다. 시청자 추랑이는 G.foes에 들어가지 않으므로 방 클리어, 보스, 코너 규칙은 그대로다. */
(function () {
'use strict';
const D = window.PARTY_DATA, N = D.N, ITEMS = D.ITEMS, T = D.TEXT, B = window.PARTY_BODY, PAINT = window.PARTY_PAINT, { clamp } = B;
const pick = list => list[Math.floor(Math.random() * list.length)];
// 보스에게 날아갈 때의 모습
const FLY = { glove: ['props1', 5], stick: ['stick', 4], gift: ['props1', 14], parcel: ['props1', 22], bottle: ['bottle', 5], bucket: ['props2', 5], lunch: ['props2', 12], camera: ['props2', 20] };

/* on: you(배우) 처지를 알린다, note(글), sfx(이름, 크기), talk(손님, 글), down(손님, x) 하트가 다 떨어졌다,
   toy(종류, x, vx) 관람석으로 넘어간 빈 통, record(종류, ...), swap(배우, 배우), pool().
   kit는 일반 방에 넣는 물건(gifts.js)도 함께 쓰는 연장이다 */
function make(G, on) {
  let room = { width: 680, plats: [], floor: N.floor }, actors = [], things = [], deals = [], pool = { foe: 0, ally: 0 }, steady = 0, now = 0, spokeAt = -999, live = false;
  const event = (type, extra) => G.events.push(Object.assign({ type }, extra)), sfx = (name, volume = 1) => on.sfx(name, volume);
  const boss = () => G.foes.find(f => f.boss && f.hp > 0);
  const scene = () => { const m = G.wx; return !!(m && (m.scene || m.ending) || G.scene); };
  // 라그에게 손댈 수 있는가. 회피 중이거나 방금 맞았으면 그냥 지나간다
  const open = () => { const q = G.player; return G.state === 'play' && !scene() && !(q.dash > 0) && !(q.invuln > 0) && !q.hidden && q.hp > 0; };
  const over = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const ragBox = () => { const q = G.player; return { x: q.x - 10, y: q.y - 38, w: 20, h: 38 }; };
  // 배우 앞쪽 from~to 사이에 라그가 있는가
  const ahead = (b, from, to, top = 44, low = 4) => { const box = { x: b.dir > 0 ? b.x + from : b.x - to, y: b.y - top, w: to - from, h: top - low }; return over(box, ragBox()); };
  const small = f => !f.boss && !f.heavy && !f.bg && !f.liveObj && f.hp > 0 && f.state !== 'spawn' && f.state !== 'down';
  const actorOf = no => actors.find(a => a.no === no && !a.gone);
  const stop = n => { const m = G.wx?.hunt ? G.wx : G.player; m.stop = Math.max(m.stop || 0, n); };
  const flash = (x, y, dir) => G.fx.push({ type: 'ragLayer', id: 'flash', x, y, at: G.frame - 1, dir: dir || 1, length: 70, t: 17 });
  const dust = (x, y, big = false) => G.fx.push({ type: 'dust', x, y, t: big ? 18 : 14, life: big ? 18 : 14, big });
  const num = (text, x, y, color) => G.fx.push({ type: 'num', x, y, text, t: 40, color });
  const talk = (a, kind, chance = .4) => { if (now - spokeAt > 130 && Math.random() < chance) { spokeAt = now; on.talk(a.g, pick(ITEMS[a.item][kind])); } };

  // ---------- 양쪽 편의 몫 ----------
  function spend(side, n) {
    if (pool[side] < n) return false;
    pool[side] -= n; on.pool();
    return true;
  }
  function shove(dir, far, lift) {
    const q = G.player;
    steady = N.steady;
    Object.assign(q, { charge: 0, charged: 0, attackBuf: 0, attack: null, cast: null, plunge: false, motion: null, loading: null, diveMotion: null, brake: 0, sliding: 0, coast: 0, recoil: { t: 12, lock: 6, dir, push: far } });
    if (lift) { q.vy = -lift; q.onGround = false; }
    event('huntKick', { dir, mass: .7, vertical: .3 });
  }
  // 방청객에게 맞은 것. 쓰러지지는 않고, 무사고 보너스와 시청자 수도 건드리지 않는다
  function bruise(n, fromX) {
    const q = G.player, hurt = Math.min(n, Math.ceil(q.hp) - 1);
    if (hurt > 0) { q.hp -= hurt; num('-' + hurt, q.x, q.y - 44, '#ff7b7b'); }
    Object.assign(q, { invuln: Math.max(q.invuln, 60), hurtPose: 16, charge: 0, charged: 0, attackBuf: 0, attack: null, cast: null, plunge: false, motion: null, loading: null, diveMotion: null, brake: 0, combo: 0 });
    q.vy = -3.5; q.vx = fromX > q.x ? -4 : 4;
    event('hurt');
  }
  function feed(n) { const q = G.player; q.hp = Math.min(q.max, q.hp + n); num('+' + n, q.x, q.y - 58, '#8be8a8'); }

  /* 방해는 몹 편이다. 방해 물건이나 몸통에 닿은 몹은 회복하고 잠깐 빨라진다(rushT는 sim.js가 센다). 보스는 1퍼센트만 회복한다.
     by: 무엇이 닿았는가. 하나가 같은 몹을 두 번 돕지 않는다 */
  function rouse(f, by) {
    const seen = by.roused ||= new Set();
    if (seen.has(f) || !(f.hp > 0) || f.bg || f.liveObj || f.liveMe || f.state === 'down' || f.state === 'spawn') return;
    if (f.boss && (scene() || !spend('foe', 30))) return;
    seen.add(f);
    const n = Math.min(f.max - f.hp, Math.max(1, Math.round(f.max * (f.boss ? .01 : .3))));
    if (n > 0) f.hp += n;
    if (!f.boss) { f.iceT = f.snapT = 0; f.stun = 0; f.rushT = 180; }
    num(n > 0 ? '+' + n : '기운', f.x, f.y - f.h - 10, '#ffb3cc');
  }
  const touch = (by, box) => { for (const f of G.foes) if (f.hp > 0 && over(box, { x: f.x - f.w / 2, y: f.y - f.h, w: f.w, h: f.h })) rouse(f, by); };
  const front = (b, from, to, top = 44, low = 4) => ({ x: b.dir > 0 ? b.x + from : b.x - to, y: b.y - top, w: to - from, h: top - low });

  // ---------- 배우 ----------
  const target = (w, h, liveHit) => ({ guest: true, kind: 'guard', x: 0, y: 0, w, h, hp: 1, max: 1, scale: 1, boss: false, state: 'party', onGround: true, stun: 0, liveHit: (f, n, dir) => { liveHit(dir); return false; } });
  function force(a, run) { Object.assign(a, { free: false, run, tell: false, out: null, guard: 0, props: [], hide: false, rot: 0, emote: 0, keys: 0 }); a.epoch++; on.you(a); }
  function release(a) {
    Object.assign(a, { free: true, run: null, act: '', tell: false, out: null, guard: 0, props: [], hide: false, rot: 0, keys: 0, emote: a.next || 0, emoteAt: now, next: 0, seen: now, last: { x: a.b.x, y: a.b.y }, off: { x: 0, y: 0 } });
    a.epoch++; a.b.roll = 0; a.b.vx = 0; on.you(a);
  }
  const remove = a => { a.gone = true; a.g.epoch = a.epoch; actors = actors.filter(o => o !== a); };
  // 관람석에서 난간을 넘어 무대 가장자리로 솟는다. x는 무대 좌표, y와 vy는 관람석에서 뛰어오르던 그대로
  // held: 라그가 손으로 끌어올렸다. 놓을 때까지 매달려 있는다
  function spawn(g, x, y, vy, held) {
    x = clamp(x, 20, room.width - 20);
    const b = B.born(x, y, Math.sign(G.player.x - x) || 1);
    b.vy = vy; b.vx = b.dir * 1.7;
    const a = { g, no: g.no, item: g.item, b, k: .72, hearts: N.hearts, mercy: 999, cools: {}, tired: 0, since: G.frame, carry: null, epoch: (g.epoch || 0) + 1, free: false, run: null, act: '', tell: false, out: null, guard: 0, cell: 19, props: [], rot: 0, alpha: 1, hide: false,
      emote: 0, emoteAt: 0, next: 0, hold: false, keys: 0, slow: 0, box: 0, deal: null, swapped: false, seen: now, last: { x, y }, off: { x: 0, y: 0 }, px: x, py: y, gone: false, rider: null };
    a.body = target(N.w + 4, N.h, dir => struck(a, dir)); a.palm = target(60, 40, dir => struck(a, dir));
    actors.push(a);
    if (held) { Object.assign(b, { vx: 0, vy: 0 }); a.k = 1; a.carry = { x, y }; a.fling = 0; force(a, carried(a)); } else force(a, arrive(a));
    return a;
  }
  const settle = (a, grip = .8) => { const b = a.b; B.fall(b, room, false); b.vx *= b.ground ? grip : .99; };
  // 물건 하나를 쓰면 모든 물건이 함께 쉰다
  const rest = (a, n) => { for (const id in ITEMS) a.cools[id] = n; };
  // 물건을 머리 위로 든다
  function raise(a, t) { [a.cell, a.props] = B.raise(a.item, t); }

  // ---------- 맞았을 때 ----------
  // 솟는 동안은 바닥을 그냥 지나고, 내려오며 처음 닿는 곳에 선다. 착지할 때까지는 맞지도 때리지도 않는다
  function* arrive(a) {
    const b = a.b;
    for (let t = 0; b.vy < 0 || b.y > room.floor; t++) { b.vy = Math.min(N.fall, b.vy + N.gravity); b.y += b.vy; b.x = clamp(b.x + b.vx, 14, room.width - 14); a.k = Math.min(1, .72 + t * .024); a.cell = b.vy < -3 ? 16 : 17; yield; if (t > 90) { b.y = room.floor; break; } }
    while (!b.ground) { a.k = Math.min(1, a.k + .02); a.cell = b.vy < 2 ? 18 : 19; settle(a, .99); yield; }
    a.k = 1; a.mercy = 60; dust(b.x, b.y); sfx('drop', .35);
    for (let t = 0; t < 12; t++) { a.cell = t < 5 ? 38 : 0; yield; }
  }
  // 뒤로 데굴데굴 구르다 뻗고 일어난다
  function* tumble(a, dir, v = 6.4, lie = 24) {
    const b = a.b;
    a.mercy = 999; b.vx = dir * v; b.vy = -4.4; b.ground = false; b.dir = -dir;
    for (let t = 0; t < 5; t++) { a.cell = t < 3 ? 29 : 30; settle(a, .94); yield; }
    yield* roll(a, 46);
    for (let t = 0; t < lie; t++) { a.cell = 31; settle(a); yield; }
    for (let t = 0; t < 8; t++) { a.cell = 38; settle(a); yield; }
    a.mercy = N.mercy;
  }
  function* roll(a, most, props) {
    const b = a.b;
    for (let t = 0; t < most; t++) {
      a.cell = 20 + Math.floor(t / 4) % 4;
      if (props) props(t);
      const x = b.x; settle(a, .93);
      if (b.x === x && Math.abs(b.vx) > 1.5) b.vx *= -.55;          // 벽에 부딪혀 돌아온다
      yield;
      if (t > 14 && b.ground && Math.abs(b.vx) < 1.1) break;
    }
  }
  // 하트가 다 떨어졌다. 무대 앞으로 떨어져 관람석 맨 앞줄에 앉는다
  function* fallout(a, dir) {
    const b = a.b;
    a.mercy = 999; b.vx = dir * 5; b.vy = -8.4; b.dir = -dir;
    for (let t = 0; b.y < 424 && t < 130; t++) {
      a.cell = t < 5 ? 29 + (t > 2) : 20 + Math.floor(t / 4) % 4;
      b.vy = Math.min(9, b.vy + .4); b.y += b.vy; b.x += b.vx;
      if (b.x < 14 || b.x > room.width - 14) { b.vx *= -1; b.x = clamp(b.x, 14, room.width - 14); }
      yield;
    }
    remove(a); on.down(a.g, b.x, a.byself);
  }
  function* flat(a, n) { a.mercy = 999; for (let t = 0; t < n; t++) { a.cell = t < 4 ? 30 : t < n - 8 ? 31 : 38; settle(a); yield; } a.mercy = N.mercy; }
  function* puzzled(a, n, props) { for (let t = 0; t < n; t++) { a.cell = 39; a.props = props || []; settle(a); yield; } }

  // 라그의 망치에 맞았다
  function struck(a, dir) {
    if (a.mercy > 0 || a.gone || ITEMS[a.item].side === 'ally') return;
    if (a.ride) { a.ride.rider = null; a.ride = null; }
    const q = G.player, b = a.b;
    dir = Math.sign(dir) || Math.sign(b.x - q.x) || q.facing;
    a.mercy = N.mercy; flash(b.x, b.y - 24, dir); event('huntKick', { dir, mass: .8, vertical: .4 });
    if (a.deal) { broken(a.deal, dir); return; }
    if (a.tell) { returned(a, dir); return; }
    stop(3); sfx('bonk', .9); G.debug.addTension(2);
    a.act = ''; a.hearts--; a.crack = performance.now() * .06;
    if (a.hearts > 0) force(a, tumble(a, dir)); else { on.note(D.fill(T.fell, { 이름: a.g.name })); force(a, fallout(a, dir)); }
  }
  // 물건을 내민 순간에 맞았다. 하트는 그대로고, 물건이 주인에게 돌아온다
  function returned(a, dir) {
    const b = opening(), q = G.player;
    stop(6); G.debug.addTension(N.hype); on.record('back', a);
    rest(a, ITEMS[a.item].cool + 60); talk(a, 'back', .6);
    if (a.rider) { const o = a.rider; a.rider = null; o.ride = null; sfx('bonk'); force(o, tumble(o, dir, 7)); force(a, tumble(a, dir, 5.4)); return; }      // 얹힌 택배까지 나란히 굴러간다
    if (b && (b.x - q.x) * dir > -20 && spend('ally', N.cost.boss)) { ship(a, b, dir); return; }
    force(a, BACK[a.item](a, dir));
  }

  // ---------- 반송 주소 변경: 빈틈을 보인 보스에게 ----------
  function opening() {
    const m = G.wx, b = m && boss();
    if (!b || m.scene || m.ending) return null;
    return (m.kind === 'last' ? !b.bg : m.duel ? m.resting : m.hunt && m.stage === 'rest') ? b : null;
  }
  function ship(a, b, dir) {
    const [sheet, cell] = FLY[a.item], inside = a.item === 'parcel', item = a.item;
    const o = things[things.push({ sheet, cell, x: a.b.x, y: a.b.y - 26, layer: 'front', rot: 0, dir, k: 1, t: 0 }) - 1];
    sfx('open', .5);
    force(a, inside ? (function* () { a.mercy = 999; a.alpha = 0; while (!o.done) { a.b.x = o.x; a.b.y = o.y + 20; yield; } a.alpha = 1; yield* tumble(a, -dir, 4.6); })() : puzzled(a, 54));
    o.tick = () => {
      const to = { x: b.x, y: b.y - b.h * .55 }, d = Math.hypot(to.x - o.x, to.y - o.y), v = Math.min(14, 4 + o.t * .7);
      o.rot += dir * .38;
      if (d > 26 && o.t < 80) { o.x += (to.x - o.x) / d * v; o.y += (to.y - o.y) / d * v - Math.max(0, 5 - o.t * .5); return true; }
      o.done = true;
      const m = G.wx;
      if (m && !m.scene && !m.ending && b.hp > 0 && G.foes.includes(b)) {
        const src = G.hitSrc;
        m.raw = Math.max(1, Math.round(b.max * N.boss)); G.hitSrc = 'echo';
        G.debug.damageFoe(b, 1, dir, 0);
        m.raw = 0; G.hitSrc = src;
        stop(6); sfx('return', 1); flash(o.x, o.y, dir); event('huntKick', { dir, mass: 1.2, vertical: .7 });
        on.record(b.hp <= 0 || m.ending ? 'lastHit' : 'boss', a, item);
      }
      return false;
    };
  }

  // ---------- 물건 여덟 가지: 예고 → 쓰기 ----------
  const USE = {
    *glove(a) {
      const b = a.b;
      yield* wind(a);
      sfx('push'); a.out = [55, 6];
      let got = false;
      for (let t = 0; t < N.glove.on + 5; t++) {
        a.cell = t < 2 ? 35 : t < 5 ? 36 : 37; a.props = [['props1', t < 5 ? 1 : 2, 34, -44, 0, 0, 1]];
        if (t > 2) touch(a, front(b, 8, N.glove.reach));
        if (!got && t > 2 && open() && ahead(b, 8, N.glove.reach)) { got = true; if (steady <= 0 && spend('foe', N.cost.push)) { shove(b.dir, N.glove.push * 7, N.glove.lift); sfx('smack', .8); flash(b.x + b.dir * 60, b.y - 24, b.dir); } }
        settle(a); yield;
      }
      a.tell = got; a.out = null;
      for (let t = 0; t < (got ? 12 : 34); t++) { a.cell = got ? 37 : t < 20 ? 37 : 39; a.props = [['props1', got ? 2 : 3, 34, -44, 0, 0, 1]]; settle(a); yield; }
    },
    *stick(a) {
      const b = a.b, d = b.dir;
      yield* wind(a);
      sfx('reach'); a.out = [160, 6];
      let prey = null;
      for (let t = 0; t < N.stick.on + 4 && !prey; t++) {
        a.cell = t < 2 ? 35 : t < 5 ? 36 : 37; a.props = [['stick', t < 3 ? 1 : 2, 30, -44, 0, 0, 1]];
        if (t > 1) {
          touch(a, front(b, N.stick.inner, N.stick.reach, 40, 2));
          const box = things.find(o => o.kind === 'lunch' && !o.fly && o.left > 0 && (o.x - b.x) * d > 60 && (o.x - b.x) * d < N.stick.reach + 8 && Math.abs(o.y - b.y) < 34);
          if (box) prey = box; else if (open() && ahead(b, N.stick.inner, N.stick.reach, 40, 2) && steady <= 0) prey = spend('foe', N.cost.pull) ? 'rag' : null;
        }
        settle(a); yield;
      }
      a.out = null;
      if (prey === 'rag') {
        const q = G.player, far = Math.abs(q.x - b.x) - 42, n = 11;
        sfx('smack', .6); shove(-d, far / n * 6, 0); q.recoil.lock = n;
        for (let t = 0; t < n + 5; t++) { a.cell = 35; a.props = [['stick', t < 6 ? 3 : 4, 30, -44, 0, 0, 1]]; settle(a); yield; if (q.dash > 0) break; }
      } else if (prey) {
        sfx('slide', .7); prey.pulled = a; prey.shut = true;
        for (let t = 0; t < 26 && Math.abs(prey.x - b.x) > 44; t++) { prey.x -= d * 6.4; prey.y = Math.min(prey.y, b.y); a.cell = 35; a.props = [['stick', t < 14 ? 3 : 4, 30, -44, 0, 0, 1]]; settle(a); yield; }
      } else for (let t = 0; t < 28; t++) { a.tell = t < 8; a.cell = t < 16 ? 37 : 39; a.props = [['stick', 5, 30, -44, 0, 0, 1]]; settle(a); yield; }
    },
    *gift(a) {
      yield* wind(a);
      a.tell = false; gift(a, a.b.x + a.b.dir * 20, a.b.y); sfx('drop', .5);
      for (let t = 0; t < 12; t++) { a.cell = t < 5 ? 36 : 0; settle(a); yield; }
    },
    *parcel(a) {
      const b = a.b, top = Math.max(76, b.y - N.parcel.up);
      a.tell = false; b.ground = false; sfx('aim', .7);
      for (let t = 0; t < 20; t++) { b.y += (top - b.y) * .22; a.cell = t < 5 ? 16 : t < 12 ? 17 : 18; if (t > 6) a.props = [['props1', 16, 0, -150 + (t - 6) * 7, 0, 0, 1]]; yield; }
      a.tell = true; a.hide = true; talk(a, 'say');
      for (let t = 0; t < ITEMS.parcel.wind; t++) { a.props = [['props1', 17 + Math.floor(t / 5) % 2, 0, Math.sin(t * .3) * 5, 0, 0, 1]]; yield; }
      a.top = top;
      let hit = false, land = false;
      for (b.vy = 3; !land;) {
        const was = b.y; b.vy = Math.min(N.parcel.fall, b.vy + 1.5); b.y += b.vy;
        a.props = [['props1', 19, 0, 0, 0, 0, 1]];
        const under = actors.find(o => o !== a && o.act === 'bucket' && o.guard && !o.rider && Math.abs(o.b.x - b.x) < 34 && b.y > o.b.y - 48 && was < o.b.y - 6);
        if (under) { sfx('drop', .7); on.record('ride', a, under); under.rider = a; a.ride = under; force(a, riding(a, under)); return; }
        if (!hit && open() && over({ x: b.x - N.parcel.reach, y: b.y - 40, w: N.parcel.reach * 2, h: 42 }, ragBox())) { hit = true; if (spend('foe', N.cost.drop)) { bruise(N.hurt.parcel, b.x); stop(5); flash(G.player.x, G.player.y - 30, 1); } }
        for (const [x, y, w] of room.plats) if (was <= y + .01 && b.y >= y && b.x + 12 > x && b.x - 12 < x + w) { b.y = y; land = true; break; }
        if (b.y >= room.floor) { b.y = room.floor; land = true; }
        yield;
      }
      touch(a, { x: b.x - 40, y: b.y - 40, w: 80, h: 42 });
      a.tell = false; b.vy = 0; b.ground = true; sfx('drop'); dust(b.x, b.y, true); event('huntKick', { dir: 1, mass: .9, vertical: .8 });
      for (let t = 0; t < 12; t++) { a.props = [['props1', 20, 0, 0, 0, 0, 1]]; yield; }
      junk('props1', 21, b.x, b.y, 34); on.toy('box', b.x, b.dir * 1.4);
      a.hide = false; b.vx = b.dir * 3.4; b.vy = -2.4; b.ground = false; a.props = [];
      yield* roll(a, 26); yield* flat(a, N.parcel.flat);
    },
    *bottle(a) {
      const b = a.b;
      a.tell = true; sfx('aim', .7);
      for (let t = 0; t < ITEMS.bottle.wind; t++) { a.cell = 14; a.props = [['bottle', 0, 46, 0, 0, 0, 1]]; settle(a); yield; }
      a.tell = false; talk(a, 'say'); bottle(a, b.x + b.dir * 26, b.y, b.dir * N.bottle.v); sfx('slide', .4);
      for (let t = 0; t < 14; t++) { a.cell = t < 8 ? 37 : 0; a.props = []; settle(a); yield; }
    },
    *bucket(a) {
      const b = a.b;
      yield* wind(a);
      a.hide = true; a.guard = 1; sfx('slide');
      for (let t = 0; t < N.bucket.guard && !a.clang; t++) {
        b.vx = b.dir * (t < N.bucket.on ? N.bucket.v * (1 - .5 * t / N.bucket.on) : N.bucket.v * .5 * Math.max(0, 1 - (t - N.bucket.on) / 18));
        a.props = [['props2', t < 12 ? 2 : 1, 0, 0, 0, 0, 1]]; settle(a, 1); swat(a); yield;
      }
      yield* unload(a);
    },
    *lunch(a) {
      const b = a.b, d = b.dir;
      yield* wind(a);
      a.tell = false;
      for (const o of things) if (o.kind === 'lunch' && o.owner === a.no) o.left = 0;      // 자리는 하나만
      lunch(a, b.x + d * 26, b.y, d);
      for (let t = 0; t < 12; t++) { a.cell = 14; a.props = []; settle(a); yield; }
      a.next = 4;
    },
    *camera(a) {
      const b = a.b;
      a.tell = true; sfx('lens', .8); a.out = [34, 4];
      for (let t = 0; t < ITEMS.camera.wind; t++) { a.cell = 37; a.props = [['props2', t < 14 ? 16 : t < 28 ? 17 : 18, 40, -44, 0, 0, 1]]; settle(a); yield; }
      a.tell = false; a.out = null; talk(a, 'say'); shoot(a, b.dir);
      for (let t = 0; t < 34; t++) { a.cell = t < 26 ? 37 : 6; a.props = [['props2', t < 7 ? 19 : 21, 40, -44, 0, 0, 1]]; settle(a); yield; }
      things.push({ sheet: 'props2', cell: 22, x: b.x + b.dir * 26, y: b.y - 26, layer: 'front', rot: 0, dir: 1, t: 0, tick() { this.y += .7; this.x += Math.sin(this.t * .16) * .7; this.rot = Math.sin(this.t * .16) * .4; if (this.t > 34) this.alpha = 1 - (this.t - 34) / 14; return this.t < 48; } });
    },
    // 물건 없이 몸으로 부딪친다
    *bump(a) {
      const b = a.b, d = b.dir, foe = ITEMS[a.item].side === 'foe';
      sfx('scrape', .7);
      for (let t = 0; t < D.BUMP.wind; t++) { a.cell = t < 9 ? 24 : 25; settle(a, .6); yield; }
      let got = false;
      if (Math.random() < .25) on.talk(a.g, D.BUMP.say);
      for (let t = 0; t < D.BUMP.dash && !got; t++) {
        a.cell = t < 4 ? 26 : 27; b.vx = d * 7.4; settle(a, 1);
        if (foe) touch(a, front(b, -6, 26, 38, 2));
        if (foe) { if (open() && ahead(b, 2, 24, 38, 2)) { got = true; if (steady <= 0 && spend('foe', N.cost.bump)) shove(d, 26, 0); } }
        else { const f = G.foes.find(f => small(f) && over({ x: b.x - 6 + (d > 0 ? 0 : -18), y: b.y - 38, w: 30, h: 36 }, { x: f.x - f.w / 2, y: f.y - f.h, w: f.w, h: f.h })); if (f) { got = true; if (spend('ally', N.cost.bump)) { f.flight = null; f.vx = d * 4.5; f.stun = Math.max(f.stun, 20); } } }
        yield;
      }
      if (got) { sfx('smack', .5); b.vx = -d * 2; for (let t = 0; t < 14; t++) { a.cell = 30; settle(a, .9); yield; } return; }
      for (let t = 0; t < 34; t++) { a.cell = t < 24 ? 28 : 38; settle(a, .87); yield; }      // 헛쳤다. 배로 미끄러진다
    },
  };
  function* wind(a) { a.tell = true; sfx('aim', .7); const n = ITEMS[a.item].wind; for (let t = 0; t < n; t++) { raise(a, t); settle(a); if (t === 12) talk(a, 'say'); yield; } }

  // ---------- 맞받혔을 때: 돌아온 물건은 주인이 수습한다 ----------
  const BACK = {
    *glove(a, dir) {
      const b = a.b;
      sfx('smack'); a.mercy = 999;
      for (let t = 0; t < 5; t++) { a.cell = 29; a.props = [['props1', 4, 30, -46, 0, 0, 1]]; yield; }
      b.vx = dir * 6.6; b.vy = -4; b.ground = false; b.dir = -dir;
      yield* roll(a, 50, t => { a.props = [['props1', 5, 0, -50, -t * .39, 0, 1]]; });
      for (let t = 0; t < 40; t++) { a.cell = t < 32 ? 31 : 38; a.props = [['props1', 6, 62, 0, 0, 0, 1]]; settle(a); yield; }
      a.mercy = N.mercy;
    },
    *stick(a) {
      const b = a.b, q = G.player, side = Math.sign(b.x - q.x) || 1, to = clamp(q.x + side * 32, 16, room.width - 16);
      sfx('fold'); a.mercy = 999; b.dir = -side;
      for (let t = 0; t < 15; t++) { b.x += (to - b.x) * .28; a.cell = 28; a.props = [['stick', 4, 30, -22, 0, 0, 1]]; settle(a); yield; }
      for (let t = 0; t < 64; t++) { a.cell = t % 40 < 30 ? 14 : 15; a.props = [['stick', 4, 30, -40, 0, 0, 1]]; settle(a); yield; }
      a.mercy = N.mercy;
    },
    // 아직 들고 있을 때. 상자가 그대로 머리에 씌워진다
    *gift(a, dir) { sfx('lid'); a.box = 150; yield* tumble(a, dir, 4.6); },
    *parcel(a) {
      const b = a.b, top = Math.min(a.top || b.y, b.y);
      sfx('bonk'); a.mercy = 999; a.hide = true; b.vy = -9.5;
      for (let t = 0; t < 40 && b.y > top; t++) { b.y = Math.max(top, b.y + b.vy); b.vy = Math.min(-2.5, b.vy + .3); a.props = [['props1', 22, 0, -50, t * .3, 0, 1]]; yield; }
      for (let t = 0; t < 14; t++) { a.props = [['props1', 17, 0, Math.sin(t) * 3, 0, 0, 1]]; yield; }
      // 밑이 열리고 주인만 떨어진다. 이번에는 아무도 다치지 않는다
      sfx('open'); a.hide = false; a.props = []; b.vy = 0; b.vx = 0; b.ground = false;
      const x = b.x, y = b.y;
      things.push({ sheet: 'props1', cell: 23, x, y: y - 26, layer: 'front', dir: 1, t: 0, tick() { if (this.t > 24) this.y += (this.t - 24) * .5; if (this.y > 380) { on.toy('box', x, b.dir * .8); return false; } return true; } });
      while (!b.ground) { a.cell = 19; settle(a); yield; }
      sfx('drop', .7); dust(b.x, b.y);
      yield* flat(a, 46);
    },
    *bottle(a) { sfx('catch', .6); water(a.b.x + a.b.dir * 20, a.b.y); yield* soaked(a); },
    *bucket(a, dir) {
      const b = a.b;
      sfx('slide'); a.mercy = 999; a.act = 'bucket'; b.dir = dir; a.hide = true;
      const seen = new Set();
      for (let t = 0; t < 46; t++) {
        b.vx = dir * 9.2 * (1 - t / 62); a.props = [['props2', 2, 0, 0, 0, 0, 1]]; settle(a, 1);
        for (const f of G.foes) if (small(f) && !seen.has(f) && Math.abs(f.x - b.x) < 30 && Math.abs(f.y - b.y) < 34) { seen.add(f); if (spend('ally', N.cost.bump)) { f.flight = null; f.vx = dir * 6; f.vy = -2.4; f.stun = Math.max(f.stun, 26); sfx('smack', .5); } }
        yield;
      }
      // 멈추면 양동이만 계속 간다
      a.hide = false; b.vx = 0;
      const o = { sheet: 'props2', cell: 4, x: b.x, y: b.y, vx: dir * 5.4, dir, t: 0, tick() { this.x += this.vx; if (this.x < -30 || this.x > room.width + 30 || this.t > 90) { on.toy('bucket', clamp(this.x, 20, room.width - 20), -dir); return false; } return true; } };
      things.push(o);
      for (let t = 0; t < 58; t++) { a.cell = t % 40 < 30 ? 14 : 15; a.props = []; settle(a); yield; }
      a.mercy = N.mercy;
    },
    *lunch(a, dir) { const o = lunch(a, a.b.x, a.b.y, a.b.dir); toss(o, dir); yield* puzzled(a, 6); },
    *camera(a) {
      const b = a.b;
      sfx('lens'); a.mercy = 999;
      for (let t = 0; t < 12; t++) { a.cell = 39; a.props = [['props2', 20, 40, -44, 0, 0, 1]]; settle(a); yield; }
      shoot(a, -b.dir, true); a.slow = N.camera.slow;
      for (let t = 0; t < 40; t++) { a.cell = 39; a.props = [['props2', t < 10 ? 20 : 21, 40, -44, 0, 0, 1]]; settle(a); yield; }
      a.mercy = N.mercy;
    },
  };
  function* soaked(a) { for (let t = 0; t < 56; t++) { a.cell = 39; a.props = t < 30 ? [['water', 3, 0, -70 + t * 1.6, 0, 0, .8]] : []; settle(a); yield; } }
  function* unload(a) {
    const b = a.b, hit = a.clang;
    a.clang = false; a.tell = false; a.guard = 0; b.vx = hit ? -b.dir * 3 : 0;
    if (a.rider) { const o = a.rider; a.rider = null; o.ride = null; force(o, tumble(o, b.dir, 3.4, 10)); }
    if (hit) for (let t = 0; t < 14; t++) { a.props = [['props2', 3, 0, 0, 0, 0, 1]]; settle(a, .9); yield; }
    a.hide = false; a.props = [];
    for (let t = 0; t < (hit ? 40 : 16); t++) { a.cell = hit ? 15 : 39; settle(a); yield; }
  }
  // 양동이 위에 얹힌 택배. 발만 허공에서 달린다
  function* riding(a, under) {
    a.act = 'parcel'; a.tell = true; a.hide = true; a.ride = under;
    while (a.ride === under && under.rider === a && !under.gone) { a.b.x = under.b.x; a.b.y = under.b.y - 38; a.b.vx = a.b.vy = 0; a.b.dir = under.b.dir; a.props = [['props1', 17 + Math.floor(now / 4) % 2, 0, 0, 0, 0, 1]]; yield; }
  }

  // ---------- 바닥에 남는 물건 ----------
  function junk(sheet, cell, x, y, n) { things.push({ sheet, cell, x, y, dir: 1, t: 0, tick() { this.alpha = Math.min(1, (n - this.t) / 10); return this.t < n; } }); }
  function water(x, y) { things.push({ sheet: 'water', cell: 0, x, y, dir: 1, layer: 'front', t: 0, tick() { this.cell = Math.min(3, Math.floor(this.t / 7)); return this.t < 28; } }); }
  // 구부러진 물줄기가 라그 입으로
  function stream(x, y, dir) { things.push({ sheet: 'water', cell: 4, x, y, dir, layer: 'front', t: 0, tick() { this.cell = 4 + Math.min(3, Math.floor(this.t / 6)); return this.t < 24; } }); }
  function drop(o) { const was = o.y; o.vy = Math.min(8, (o.vy || 0) + N.gravity); o.y += o.vy; for (const [x, y, w] of room.plats) if (o.vy >= 0 && was <= y + .01 && o.y >= y && o.x > x && o.x < x + w) { o.y = y; o.vy = 0; return true; } if (o.y >= room.floor) { o.y = room.floor; o.vy = 0; return true; } return false; }

  function gift(a, x, y) {
    const o = { kind: 'gift', sheet: 'props1', cell: 8, x: clamp(x, 18, room.width - 18), y, dir: 1, t: 0, age: 0, mode: 'still', owner: a.no, look: a.g };
    const to = mode => { o.mode = mode; o.t = 0; };
    o.hit = target(44, 42, dir => {
      if (o.mode === 'pop' || o.mode === 'gone') return;
      const own = actorOf(o.owner);
      stop(6); sfx('lid'); flash(o.x, o.y - 20, dir); G.debug.addTension(N.hype); on.record('back', own || { g: o.look, item: 'gift' });
      const b = opening();
      if (own && b && (b.x - G.player.x) * dir > -20 && spend('ally', N.cost.boss)) shipFrom(own, o, b, dir);
      else if (own) wear(own, o);
      else junk('props1', 14, o.x, o.y, 50);
      if (own) { if ((own.cools.gift || 0) < 200) rest(own, 200); talk(own, 'back', .6); on.you(own); }
      to('gone');
    });
    o.tick = () => {
      drop(o); o.age++; o.hit.x = o.x; o.hit.y = o.y;
      const own = actorOf(o.owner), q = G.player;
      if (o.mode === 'gone') return false;
      if (o.mode === 'still') { o.cell = 8; if (!own || Math.abs(own.b.x - o.x) > N.gift.away || Math.abs(own.b.y - o.y) > 70) { to('ready'); sfx('lid', .4); } }
      else if (o.mode === 'ready') {
        const k = o.t % 84; o.cell = k < 34 ? 8 + (Math.floor(k / 5) % 2) : k < 50 ? 10 : 8;
        if (o.t > N.gift.shake && open() && Math.abs(q.x - o.x) < 19 && q.y > o.y - 12 && q.y < o.y + 8 && q.vy >= 0) {
          to('pop'); sfx('open', .8); touch(o, { x: o.x - 60, y: o.y - 60, w: 120, h: 62 });
          if (spend('foe', N.cost.pop)) { bruise(N.hurt.gift, o.x); q.vy = -9.4; q.vx = 0; q.onGround = false; q.jumps = 0; }
        }
      } else if (o.mode === 'pop') { o.cell = o.t < 5 ? 11 : o.t < 30 ? 12 : o.t < 40 ? 13 : 14; o.alpha = Math.min(1, (74 - o.t) / 14); if (o.t > 73) return false; }
      if (o.age > N.gift.life && o.mode !== 'pop') { o.alpha = 1 - (o.age - N.gift.life) / 30; return o.alpha > 0; }
      return true;
    };
    things.push(o);
  }
  function wear(a, o) {
    things.push({ sheet: 'props1', cell: 15, x: o.x, y: o.y - 30, dir: 1, rot: 0, layer: 'front', t: 0, tick() {
      const k = Math.min(1, this.t / 22), to = a.b;
      this.x += (to.x - this.x) * (.06 + k * .3); this.y += (to.y - 40 - this.y) * (.06 + k * .3) - (1 - k) * 5; this.rot = (1 - k) * 5;
      if (this.t < 24 && !a.gone) return true;
      if (!a.gone) { a.box = 200; sfx('bonk', .7); on.you(a); }
      return false;
    } });
  }
  function shipFrom(a, o, b, dir) { const keep = a.item; a.item = 'gift'; ship(a, b, dir); a.item = keep; const f = things[things.length - 1]; f.x = o.x; f.y = o.y - 24; }

  function bottle(a, x, y, vx) {
    const o = { kind: 'bottle', sheet: 'bottle', cell: 1, x, y, vx, vy: 0, dir: Math.sign(vx), rot: 0, t: 0, roll: 0, mode: 'roll', owner: a.no, look: a.g };
    o.hit = target(26, 22, dir => {
      if (o.mode !== 'roll') return;
      const own = actorOf(o.owner), b = opening();
      stop(5); sfx('catch', .8); flash(o.x, o.y - 10, dir); G.debug.addTension(N.hype); on.record('back', own || { g: o.look, item: 'bottle' });
      if (own && b && (b.x - G.player.x) * dir > -20 && spend('ally', N.cost.boss)) { const keep = own.item; own.item = 'bottle'; ship(own, b, dir); own.item = keep; const f = things[things.length - 1]; f.x = o.x; f.y = o.y - 14; o.mode = 'gone'; return; }
      water(o.x, o.y); o.mode = 'up'; o.t = 0; o.cell = 5; o.vy = -8.8; o.vx = own ? clamp((own.b.x - o.x) / 49, -3.6, 3.6) : dir * 2;
    });
    o.tick = () => {
      const q = G.player; o.hit.x = o.x; o.hit.y = o.y;
      if (o.mode === 'gone') return false;
      if (o.mode === 'roll') {
        o.x += o.vx; o.roll += Math.abs(o.vx); drop(o);
        if (o.x < 10 || o.x > room.width - 10) { o.vx *= -1; o.dir *= -1; o.x = clamp(o.x, 10, room.width - 10); }
        o.cell = 1 + Math.floor(o.roll / 9) % 4;
        const box = { x: o.x - 11, y: o.y - 16, w: 22, h: 16 };
        if (q.hp < q.max && G.state === 'play' && !scene() && !q.hidden && over(box, ragBox())) { if (spend('ally', N.cost.drink)) { feed(N.heal.bottle); sfx('catch'); } o.mode = 'empty'; o.t = 0; o.cell = 5; return true; }
        if (o.t > N.bottle.life) o.alpha = 1 - (o.t - N.bottle.life) / 20;
        return o.t < N.bottle.life + 20;
      }
      if (o.mode === 'up') {
        o.rot += .34; o.x = clamp(o.x + o.vx, 10, room.width - 10); o.layer = 'front';
        if (!drop(o)) return true;
        const own = actorOf(o.owner); o.rot = 0; o.t = 0; o.mode = 'empty'; o.layer = '';
        if (own?.free && Math.abs(own.b.x - o.x) < N.bottle.catch / 2 && Math.abs(own.b.y - o.y) < 34) {
          const d = Math.sign(q.x - own.b.x) || 1;
          own.b.dir = d; sfx('catch'); stream(own.b.x + d * 14, own.b.y - 20, d); talk(own, 'back', .7);
          if (spend('ally', N.cost.drink)) feed(N.heal.bottle);
          force(own, (function* () { for (let t = 0; t < 26; t++) { own.cell = 37; own.props = [['bottle', 5, 40, -30, .9, 0, 1]]; settle(own); yield; } })());
          return false;
        }
        o.cell = 6;
        if (own?.free) { talk(own, 'back', .7); force(own, soaked(own)); }
        return true;
      }
      o.alpha = Math.min(1, (60 - o.t) / 16);
      return o.t < 60;
    };
    things.push(o);
  }

  function toss(o, dir) { o.fly = true; o.t = 0; o.vy = -9; o.vx = dir * 1.9; o.layer = 'front'; o.shut = true; sfx('lid'); }
  function lunch(a, x, y, d) {
    const o = { kind: 'lunch', sheet: 'props2', cell: 9, x: clamp(x, 18, room.width - 18), y, dir: 1, rot: 0, t: 0, age: 0, left: N.heal.lunch, owner: a.no, look: a.g, seat: { x: a.b.x, y: a.b.y, t: 0 }, shut: false, fly: false };
    o.hit = target(42, 26, dir => {
      if (o.fly || o.left <= 0) return;
      const own = actorOf(o.owner), b = opening();
      stop(5); flash(o.x, o.y - 12, dir); G.debug.addTension(N.hype); on.record('back', own || { g: o.look, item: 'lunch' });
      if (own && b && (b.x - G.player.x) * dir > -20 && spend('ally', N.cost.boss)) { const keep = own.item; own.item = 'lunch'; ship(own, b, dir); own.item = keep; const f = things[things.length - 1]; f.x = o.x; f.y = o.y - 14; o.left = 0; o.age = N.lunch.life; return; }
      toss(o, dir);
    });
    o.tick = () => {
      const q = G.player, own = actorOf(o.owner);
      o.hit.x = o.x; o.hit.y = o.y; o.age++; o.seat.t++;
      if (o.fly) {
        o.cell = o.t < 14 ? 12 : 13; o.rot += .12; o.x = clamp(o.x + o.vx, 16, room.width - 16);
        if (!drop(o)) return true;
        o.fly = false; o.rot = 0; o.layer = '';
        if (own && own.free && Math.abs(own.b.x - o.x) < N.lunch.catch / 2 && Math.abs(own.b.y - o.y) < 34) {
          sfx('catch'); talk(own, 'back', .8);
          if (q.hp < q.max && spend('ally', o.left * N.cost.bite)) feed(o.left);
        } else { sfx('drop', .6); if (own?.free) force(own, puzzled(own, 46)); }
        o.left = 0; o.cell = 14; o.age = Math.max(o.age, N.lunch.life - 50);
        return true;
      }
      drop(o);
      // 주인이 앞에 앉아 있어야 열려 있다
      const sit = !!own && own.free && own.b.ground && Math.abs(own.b.vx) < .4 && Math.abs(own.b.x - o.x) < N.lunch.near && Math.abs(own.b.y - o.y) < 12;
      if (sit === o.shut && o.left > 0) { o.shut = !sit; sfx('lid', .4); }
      o.cell = o.left <= 0 ? 11 : o.shut ? 14 : o.left > 4 ? 9 : 10;
      if (!o.shut && o.left > 0 && G.state === 'play' && !scene() && q.hp < q.max && Math.abs(q.x - o.x) < N.lunch.near && Math.abs(q.y - o.y) < 40 && o.age % N.lunch.every === 0 && spend('ally', N.cost.bite)) {
        feed(1); o.left--; sfx('catch', .3);
        if (o.pulled) { on.record('pull', own, o.pulled); o.pulled = null; }
        if (!o.left) o.age = N.lunch.life;
      }
      if (o.age > N.lunch.life) o.alpha = 1 - (o.age - N.lunch.life) / 30;
      return o.age < N.lunch.life + 30;
    };
    things.push(o);
    return o;
  }
  // 찰칵. 렌즈를 마주 본 졸개만 느려진다. 빛은 터지지 않는다
  function shoot(a, dir, turned) {
    const b = a.b, box = (x, y) => (x - b.x) * dir > 6 && (x - b.x) * dir < N.camera.reach && Math.abs(y - b.y) < 80;
    const list = G.foes.filter(f => small(f) && box(f.x, f.y) && (turned || f.dir === -dir));
    event('shutter');
    if (list.length && spend('ally', N.cost.photo)) for (const f of list) { f.snapT = N.camera.slow; num('찰칵', f.x, f.y - f.h - 12, '#aef7e6'); }
    const posed = actors.filter(o => o !== a && box(o.b.x, o.b.y) && (turned || o.free && o.emote > 0));
    if (posed.length) { on.record('photo', a, posed, turned); if (turned) return; for (const o of posed) if (o.free) sfx('swap', .3); }
  }
  // 양동이 바닥으로 날아오는 것을 막는다
  function swat(a) {
    const b = a.b;
    for (const s of G.shots) {
      if (s.friendly || !(s.life > 0) || (s.x - b.x) * b.dir < 4 || Math.abs(s.x - b.x) > 30 || s.y < b.y - 56 || s.y > b.y + 4 || s.vx * b.dir > 0) continue;
      if (!spend('ally', N.cost.block)) return;
      s.life = 0; a.clang = true; event('clank'); flash(s.x, s.y, -b.dir); return;
    }
  }

  // ---------- 배신: 물건 맞바꾸기 ----------
  function trades() {
    for (const a of actors) {
      if (!a.hold || !a.free || a.swapped || a.deal || !a.b.ground) continue;
      const o = actors.find(o => o !== a && o.hold && o.free && !o.swapped && !o.deal && o.b.ground && ITEMS[o.item].side !== ITEMS[a.item].side && Math.abs(o.b.x - a.b.x) < N.trade.near && Math.abs(o.b.y - a.b.y) < 16 && (o.b.x - a.b.x) * a.b.dir > 0 && (a.b.x - o.b.x) * o.b.dir > 0);
      if (!o) continue;
      const deal = { a, o, t: 0 };
      deals.push(deal); sfx('swap', .6);
      for (const s of [a, o]) { s.deal = deal; force(s, (function* () { for (let t = 0; ; t++) { raise(s, t); settle(s); yield; } })()); }
    }
    deals = deals.filter(deal => {
      const { a, o } = deal;
      if (a.deal !== deal || o.deal !== deal) return false;
      const off = !a.hold || !o.hold || a.gone || o.gone;
      if (!off && ++deal.t < N.trade.hold) return true;
      if (!off) { [a.item, o.item] = [o.item, a.item]; a.swapped = o.swapped = true; a.next = o.next = 2; sfx('swap'); on.swap(a, o); }
      for (const s of [a, o]) { s.deal = null; if (!s.gone) release(s); }
      return false;
    });
  }
  function broken({ a, o }, dir) { a.deal = o.deal = null; stop(6); sfx('smack'); on.note(T.broken); for (const s of [a, o]) { s.b.vx = dir * 2; force(s, flat(s, 60)); } }

  // ---------- 시청자가 보낸 것 ----------
  /* keys: 1 왼쪽, 2 오른쪽, 4 아래. emote: 0 없음, 1~4, -1은 C를 길게 누르는 중 */
  function report(no, [x, y, vx, vy, dir, ground, epoch, emote, keys]) {
    const a = actorOf(no);
    if (!a) return;
    a.hold = emote === -1;
    if (!a.free || epoch !== a.epoch || ![x, y, vx, vy].every(Number.isFinite)) return;
    const b = a.b, wait = Math.max(1, now - a.seen);
    if (Math.hypot(x - a.last.x, y - a.last.y) > 46 + wait * 9.5) { a.epoch++; a.seen = now; a.last = { x: b.x, y: b.y }; on.you(a); return; }      // 순간이동은 받지 않는다
    a.seen = now; a.last = { x, y };
    x = clamp(x, 13, room.width - 13); y = clamp(y, -60, room.floor);
    a.off = { x: clamp(b.x + a.off.x - x, -60, 60), y: clamp(b.y + a.off.y - y, -60, 60) };
    Object.assign(b, { x, y, vx: clamp(vx, -9, 9), vy: clamp(vy, -9, 8), dir: dir < 0 ? -1 : 1, ground: !!ground }); a.keys = keys & 7;
    const n = emote > 0 && emote < 5 ? emote : 0;
    if (n !== a.emote) { a.emote = n; a.emoteAt = now; }
  }
  // 쿨타임(물건 전체가 함께 돈다)만 끝났으면 언제든 쓴다. item이 없으면 몸통. 신의 손을 가진 동안은 쿨타임이 없다
  function use(no, item, x, y, dir, epoch) {
    const a = actorOf(no), mighty = a?.g.god > performance.now();
    if (!a || !live || scene() || G.state !== 'play') return;
    if (item && ITEMS[item]?.side !== ITEMS[a.item].side) return;
    if (!a.free || a.deal || epoch !== a.epoch || !mighty && (item ? a.cools[item] > 12 : a.tired > 6)) { on.you(a); return; }
    if (Number.isFinite(x) && Number.isFinite(y) && Math.hypot(x - a.b.x, y - a.b.y) < 60) { a.b.x = clamp(x, 13, room.width - 13); a.b.y = clamp(y, 0, room.floor); }
    a.b.dir = dir < 0 ? -1 : 1; a.box = 0; a.roused = null;
    if (item) { a.item = item; if (!mighty) rest(a, ITEMS[item].cool); } else if (!mighty) a.tired = D.BUMP.cool;
    force(a, USE[item || 'bump'](a)); a.act = item || 'bump'; a.tell = false;
  }
  // 보스가 막 큰 기술을 시작했으면 잠깐 기다렸다가 부른다
  const bossFirst = () => { const m = G.wx; return !!m && !m.scene && !!(m.duel ? !m.resting && m.t - m.moveAt < 40 : m.hunt && m.stage === 'prepare'); };
  // ---------- 라그가 잡아서 옮긴다 ----------
  function* carried(a) {
    const b = a.b;
    a.mercy = 999;
    for (let t = 0; a.carry && t < 420; t++) { b.x += (clamp(a.carry.x, 14, room.width - 14) - b.x) * .45; b.y += (clamp(a.carry.y, 30, room.floor) - b.y) * .45; b.vx = b.vy = 0; b.ground = false; a.cell = 29 + Math.floor(t / 7) % 2; yield; }
    const v = a.fling || 0; a.carry = null; a.fling = 0; a.mercy = N.mercy;
    yield* tumble(a, Math.sign(v) || b.dir, clamp(Math.abs(v), 1.4, 9), 12);
  }
  function grab(no) { const a = actorOf(no); if (!a || !a.free || a.deal || a.rider || a.ride || scene()) return null; a.carry = { x: a.b.x, y: a.b.y }; a.fling = 0; force(a, carried(a)); return a; }
  function letGo(a, v) { if (!a.carry) return; a.fling = v; a.carry = null; }
  // 스스로 내려간다
  function goDown(no) { const a = actorOf(no); if (!a || !a.free || a.deal || !live) return; a.byself = true; sfx('spring', .5); force(a, fallout(a, a.b.x < room.width / 2 ? -1 : 1)); }

  // ---------- 한 틱 ----------
  function enter() {
    const L = G.layout;
    room = { width: L.width, plats: L.plats || [], floor: N.floor }; actors = []; things = []; deals = []; steady = 0; live = true;
    pool = { foe: N.bossPool, ally: N.bossPool }; on.pool();
  }
  function tick() {
    now++; if (steady > 0) steady--;
    if (!live) return;
    for (const side in pool) pool[side] = Math.min(N.bossPool, pool[side] + N.refill);
    for (const a of actors.slice()) {
      const b = a.b;
      a.px = b.x + a.off.x; a.py = b.y + a.off.y;
      if (a.mercy > 0) a.mercy--; for (const n in a.cools) if (a.cools[n] > 0) a.cools[n]--; if (a.tired > 0) a.tired--; if (a.box > 0) a.box--;
      if (a.slow > 0 && --a.slow === 0) on.you(a);
      b.slow = a.slow > 0;
      if (a.run) { const run = a.run; if (run.next().done && a.run === run && !a.gone) release(a); }
      else {
        if (now - a.seen > 40) a.keys = 0;                                  // 소식이 끊기면 제자리에 선다
        B.walk(b, { left: a.keys & 1, right: a.keys & 2, down: a.keys & 4, jump: false }, room);
        a.off.x *= .8; a.off.y *= .8;
        const t = now - a.emoteAt;
        if (a.emote && (Math.abs(b.vx) > .5 || !b.ground || t > B.lasts(a.emote))) a.emote = 0;
        a.cell = a.emote ? B.emote(a.emote, t) : B.cell(b, now + a.no * 37);
      }
      const box = a.act === 'parcel' && a.hide;
      Object.assign(a.body, { x: b.x, y: b.y, w: box ? 50 : N.w + 4, h: box ? 48 : N.h });
      if (a.out) Object.assign(a.palm, { x: b.x + b.dir * a.out[0], y: b.y - a.out[1] });
    }
    for (const o of things) { o.px = o.x; o.py = o.y; }
    const born = things.length;
    things = things.filter((o, i) => { if (i >= born) return true; o.t++; return o.tick() !== false; });
    trades();
  }
  // 망치에 맞는 것은 방해뿐이다. 도움 추랑이와 도움 물건은 그냥 지나간다
  const hittable = () => { const list = []; for (const a of actors) if (!a.gone && a.mercy <= 0 && a.b.y > 0 && ITEMS[a.item].side === 'foe') { list.push(a.body); if (a.out && a.tell) list.push(a.palm); } for (const o of things) if (o.hit && o.kind === 'gift' && !(o.alpha < 1)) list.push(o.hit); return list; };
  // 망치가 훑는 목록 뒤에 시청자 추랑이를 붙인다
  function near(foes) { if (!live) return foes; const list = hittable(); return list.length ? foes.concat(list) : foes; }
  function stomp(feet) { const f = live && hittable().find(f => over(feet, { x: f.x - f.w / 2, y: f.y - f.h, w: f.w, h: f.h })); if (!f) return false; f.liveHit(f, 0, Math.sign(f.x - G.player.x)); return true; }
  function quake(x, y, r) { if (live) for (const f of hittable()) if (Math.hypot(clamp(x, f.x - f.w / 2, f.x + f.w / 2) - x, clamp(y, f.y - f.h, f.y) - y) < r) f.liveHit(f, 0, Math.sign(f.x - x)); }
  function guard(amount, fromX) {
    if (!live) return false;
    const q = G.player, side = Math.sign(fromX - q.x) || q.facing;
    const a = actors.find(a => a.guard && !a.clang && a.b.dir === side && (a.b.x - q.x) * side > -14 && (a.b.x - q.x) * side < 78 && Math.abs(a.b.y - q.y) < 54);
    if (!a || !spend('ally', Math.max(N.cost.block, amount * 1.2))) return false;
    a.clang = true; q.invuln = Math.max(q.invuln, 40); event('clank'); flash(a.b.x + side * 16, a.b.y - 26, -side); stop(4);
    return true;
  }

  // ---------- 그리기 ----------
  const TAPE = window.PARTY_TAPE;
  function draw(c, part, k) {
    if (!live || scene()) return;
    const at = o => [o.px + (o.x - o.px) * k, o.py + (o.y - o.py) * k];
    if (part === 'back') {
      for (const a of actors) if (a.b.y > 0 && a.b.y <= room.floor && !(a.alpha < 1)) { let floor = room.floor; for (const [x, y, w] of room.plats) if (a.b.x >= x && a.b.x <= x + w && y >= a.b.y) floor = Math.min(floor, y); window.WILDS_HUNT_VIEW.groundShadow(c, a.b.x, floor, 34, Math.max(0, floor - a.b.y)); }
      for (const o of things) if (o.kind === 'lunch') { const s = o.seat; PAINT.stamp(c, 'mat', o.age > N.lunch.life - 6 ? 1 : s.t < 6 ? 0 : s.t < 12 ? 1 : 2, s.x, s.y + 1, { alpha: o.alpha }); }
    }
    for (const o of things) if ((o.layer === 'front' ? 'front' : 'back') === part) { if (o.px === undefined) { o.px = o.x; o.py = o.y; } const [x, y] = at(o); PAINT.stamp(c, o.sheet, o.cell, x, y, { rot: o.rot, dir: o.dir, alpha: o.alpha, k: o.k }); }
    if (part !== 'body') return;
    for (const a of actors) {
      const x = a.b.x + a.off.x, y = a.b.y + a.off.y, props = a.box > 0 && !a.hide ? a.props.concat([['props1', 15, 0, 16, 0, 2, 1]]) : a.props;
      const m = { x: a.px + (x - a.px) * k, y: a.py + (y - a.py) * k, cell: a.cell, dir: a.b.dir, k: a.k || 1, alpha: a.mercy > 0 && a.mercy < 900 && a.free && now % 8 < 3 ? .55 : a.alpha, rot: a.rot, hide: a.hide, props };
      TAPE.guest(c, a.no, a.g.look, m);
      const q = c.getTransform(), u = c.canvas.width / 640;            // 이름표를 얹을 화면 자리
      a.sk = q.a / u; a.sx = (q.a * m.x + q.c * m.y + q.e) / u; a.sy = (q.b * m.x + q.d * m.y + q.f) / u;
    }
  }
  return {
    enter, spawn, tick, near, stomp, quake, guard, draw, report, use, goDown, opening, grab, letGo,
    kit: { event, sfx, scene, open, over, ragBox, small, stop, flash, dust, num, shove, bruise, feed, target, rouse, get steady() { return steady; } },
    close() { live = false; for (const a of actors) a.g.epoch = a.epoch; actors = []; things = []; deals = []; },
    drop(no) { const a = actorOf(no); if (a) { if (a.deal) { const o = a.deal.a === a ? a.deal.o : a.deal.a; a.deal = o.deal = null; release(o); } if (a.rider) a.rider.ride = null; if (a.ride) a.ride.rider = null; remove(a); } },
    get live() { return live; }, get busy() { return bossFirst(); }, get actors() { return actors; }, get pool() { return pool; }, get room() { return room; }, actorOf,
  };
}
window.PARTY_STAGE = { make };
})();
