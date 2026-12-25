/* 다음 장으로 넘어가는 조건. 싸우는 방마다 그 장의 물건이 섞여 나오고, 어느 것이나 싸움에 쓸모가 있다.
   보스 앞까지 왔는데 모자라면 적 없는 마지막 방이 하나 열린다.
   글은 data.js의 GATES, 숫자는 NUM, 그림은 view.js. 여기서는 G.tale.things에 무엇이 어디 있는지만 적는다. */
(function () {
'use strict';
const D = window.DATA, T = D.STORY, N = T.NUM;
const F = D.GROUND, MINT = '#a4dacb', GRAV = .36;

function install(G, rng) {
  const A = G.tale, B = G.debug, K = G.show.kit;
  const { emit, say, boxOf, ragBox, alive, power, hit, toss, clamp, overlap, struck } = K;
  const sound = (name, volume = .85) => emit('clash', { sfx: name, volume });
  const dust = (x, y = F, big = false) => G.fx.push({ type: 'dust', x, y, t: 14, life: 14, big });
  const stop = n => { G.player.stop = Math.max(G.player.stop || 0, n); };
  const kick = (dir, mass = .8, vertical = .4) => emit('huntKick', { dir, mass, vertical });
  const width = () => G.layout.width;
  const rand = ([a, b]) => a + rng() * (b - a);
  const room = () => T.GATES[G.chapter];
  const book = () => A.on() && room() ? G.run.tale.gate[G.chapter] ||= { n: 0 } : null;
  const full = () => { const b = book(); return !b || b.n >= room().need; };
  // 이 방에 놓인 조건 물건 하나. t는 지금 상태가 된 뒤로 흐른 틱
  const put = o => A.put(Object.assign({ gate: true, x: 0, y: F, t: 0, state: 'idle' }, o));
  const turn = (o, state) => { o.state = state; o.t = 0; };
  const posts = () => G.gadgets.filter(o => o.kind === 'post' && o.state === 'idle');
  let echoAt = -999, last = false;

  // 하나 해냈다
  function gain(x, y) {
    const b = book(), g = room();
    if (!b || b.n >= g.need) return;
    b.n++; b.at = G.frame;
    if (b.n < g.need) say(g.get, clamp(x, 60, width() - 60), y, MINT, 54);
    else emit('gate', { text: g.done, sub: '이제 보스에게 갈 수 있다' });
  }
  // 물건을 놓을 자리. 장치와 라그가 서는 곳을 피한다
  function spots(n, gap = 130, from = 150, to = width() - 70) {
    const out = [];
    for (let i = 0; i < 80 && out.length < n; i++) {
      const x = from + rng() * (to - from);
      if (out.every(o => Math.abs(o - x) > gap) && G.gadgets.every(o => Math.abs(o.x - x) > 48)) out.push(x);
    }
    while (out.length < n) out.push(from + (to - from) * (out.length + .5) / n);
    return out;
  }
  const row = (n, from, to) => Array.from({ length: n }, (_, i) => n < 2 ? (from + to) / 2 : from + (to - from) * i / (n - 1));
  const fade = (o, n, rise = 0) => { o.y -= rise; o.alpha = clamp(1 - o.t / n, 0, 1); if (o.t >= n) o.gone = true; };

  const kinds = {
    // ----- 1장. 바람에 날리는 입장표. 몸으로 받거나, 쳐서 추랑이 얼굴에 붙인다 -----
    ticket: {
      who: '성벽지기',
      lay(n) {
        for (let i = 0; i < n; i++) {
          const base = 150 + rng() * 108;
          put({ sheet: 'r1', cell: 0, mid: true, layer: 'over', x: width() + 24 + (last ? i * 58 : 0), y: base, base, sway: rng() * 6, vx: -(last ? 1.9 : 1.15) - rng() * .8, wait: last ? 0 : [0, 70, 300, 420][i % 4] });
        }
        if (last) put({ sheet: 'r1', cell: 5, x: 84, y: F + 4, fixed: true });
      },
      step(o) {
        const c = N.ticket;
        if (o.fixed) return;
        if (o.state === 'stuck') {
          const f = o.on;
          if (o.t > c.stun || f.hp <= 0) { turn(o, 'off'); return; }
          Object.assign(o, { x: f.x + f.dir * 3, y: f.y - f.h * .64, dir: f.dir, cell: 0, k: .56 });
          return;
        }
        if (o.state === 'off') { fade(o, 26, -.7); return; }
        if (o.state === 'taken') { o.k *= .965; fade(o, 18, 2.6); return; }
        if (o.wait > 0) { o.wait--; o.t = 0; return; }
        const box = { x: o.x - 18, y: o.y - 14, w: 36, h: 28 }, h = struck(G, o, { x: o.x - 24, y: o.y - 22, w: 48, h: 44 });
        if (h) { turn(o, 'thrown'); o.vx = h.dir * (9 + h.level * 1.5); o.vy = -.8; sound('tale_paper'); }
        if (o.state === 'thrown') {
          o.x += o.vx; o.y += o.vy += .06; o.cell = 1 + (o.t >> 2) % 2; o.dir = Math.sign(o.vx);
          const f = alive().find(q => q.state !== 'spawn' && overlap(box, boxOf(q)));
          if (f) {
            hit(f, c.dmg * power(), Math.sign(o.vx), 0, c.stun);
            o.on = f; turn(o, 'stuck'); sound('tale_punch', .6); gain(o.x, o.y - 26);
          } else if (o.t > 30 || o.x < 6 || o.x > width() - 6) { turn(o, 'idle'); Object.assign(o, { base: clamp(o.y, 140, 262), sway: 0, vx: -1.3 - rng() * .8 }); }
          return;
        }
        // 싸움이 끝나면 바람이 거세져 남은 표가 날아가 버린다
        const over = !last && G.clearTimer > 0;
        if (over) o.vx -= .3;
        o.x += o.vx; o.y = o.base + Math.sin(o.t * .05 + o.sway) * 24;
        o.cell = [0, 1, 2, 1][(o.t >> 3) % 4]; o.dir = (o.t >> 5) % 2 ? 1 : -1; o.angle = Math.sin(o.t * .07 + o.sway) * .3;
        if (overlap(box, ragBox())) { turn(o, 'taken'); sound('tale_paper'); gain(o.x, o.y - 26); }
        else if (o.x < -24) { if (over) { o.gone = true; return; } o.x = width() + 24; o.base = 150 + rng() * 108; }
      },
    },

    // ----- 2장. 바닥에 박힌 탕 마개. 두 번 치면 빠지고 물기둥이 솟는다 -----
    plug: {
      who: '수건두장',
      lay(n) { for (const x of last ? row(n, 170, width() - 110) : spots(n, 150)) put({ sheet: 'r2', cell: 0, x, y: F + 15, hits: 0, wet: new Map() }); },
      step(o) {
        const c = N.plug, p = G.player;
        if (o.lid) {
          o.vy += GRAV; o.x += o.vx; o.y += o.vy; o.angle += o.vx * .09;
          const f = o.vy > 0 && !o.done && alive().find(q => overlap({ x: o.x - 14, y: o.y - 14, w: 28, h: 28 }, boxOf(q)));
          if (f) { o.done = true; o.vy = -4.6; hit(f, c.dmg * power(), Math.sign(o.vx), 0, 44); sound('tale_plug', .5); }
          if (o.y > F - 8 && o.vy > 0) { if (o.down) { o.gone = true; dust(o.x); } o.down = true; o.y = F - 8; o.vy *= -.4; }
          return;
        }
        if (o.state === 'drain') { o.alpha = clamp(o.t / 10, 0, 1); return; }
        if (o.state === 'spout') {
          o.cell = o.t < 5 ? 3 : o.t < c.up - 12 ? (o.t >> 2) % 4 === 3 ? 3 : 4 : 5;
          if (o.t > 2 && o.t < c.up - 8) {
            for (const f of alive()) if (Math.abs(f.x - o.x) < c.r + f.w / 2 - 6 && f.y > F - 84 && o.t - (o.wet.get(f) ?? -99) > 40) {
              o.wet.set(f, o.t); hit(f, c.dmg * power(), Math.sign(f.x - o.x) || 1, 0, 34); toss(f, -c.lift - .6);
            }
            if (Math.abs(p.x - o.x) < c.r - 4 && p.y > F - 70 && !p.plunge && !(p.dash > 0) && o.t - (o.rode ?? -99) > 26) { o.rode = o.t; Object.assign(p, { vy: -c.lift - 1.2, onGround: false, jumps: 0, padT: 26 }); }
          }
          if (o.t >= c.up) { turn(o, 'drain'); o.cell = 27; o.y = F + 17; }
          return;
        }
        if (o.jolt > 0) o.jolt--;
        const h = struck(G, o, { x: o.x - 24, y: F - 26, w: 48, h: 34 });
        if (!h) return;
        o.hits += h.level || h.slam || h.key.finished ? 2 : 1;
        stop(3); kick(h.dir, .7);
        if (o.hits < c.hits) { o.cell = 1; sound('tale_plug', .55); return; }
        turn(o, 'spout'); o.cell = 3; sound('tale_plug'); sound('bath_bucket', .6); gain(o.x, F - 104);
        put({ sheet: 'r2', cell: 2, mid: true, layer: 'over', lid: true, x: o.x, y: F - 24, vx: h.dir * 2.4, vy: -8.6, angle: 0 });
      },
    },

    // ----- 3장. 작은 낙하산에 매달린 망원경. 닿으면 구름 밑이 보이고 다음 내려찍기가 세진다 -----
    scope: {
      who: '고소공포',
      lay(n) { (last ? row(n, 170, width() - 120) : spots(n, 170)).forEach((x, i) => put({ sheet: 'r3', cell: 0, mid: true, layer: 'over', x, home: x, y: 0, base: last ? [132, 112, 122, 104][i % 4] : rand(N.scope.y), sway: rng() * 6 })); },
      step(o) {
        if (o.state === 'taken') { fade(o, 16, 1.6); return; }
        o.x = o.home + Math.sin(o.t * .017 + o.sway) * (last ? 14 : 36); o.y = o.base + Math.sin(o.t * .045 + o.sway) * 6;
        o.cell = Math.sin(o.t * .034 + o.sway) > .3 ? 1 : 0; o.dir = Math.cos(o.t * .017 + o.sway) < 0 ? -1 : 1;
        const box = { x: o.x - 20, y: o.y - 24, w: 40, h: 50 };
        if (!overlap(box, ragBox()) && !struck(G, o, box)) return;
        turn(o, 'taken'); sound('photo_lens', .7); sound('air_wing', .5);
        G.player.scopeT = N.scope.dive;
        A.put({ gate: true, view: true, sheet: 'r3', cell: 2, mid: true, layer: 'back', x: o.x, y: 214, k: .92, t: 0, alpha: 0 });
        gain(o.x, o.y - 36);
      },
      // 망원경을 본 뒤의 내려찍기
      land(p) {
        const c = N.scope;
        p.scopeT = 0; kick(p.facing, 1.3, 1); sound('air_deck', .8);
        A.put({ gate: true, film: [0, 8, 3], sheet: 'airfx', layer: 'over', x: p.x, y: F, t: 0 });
        for (const f of alive()) if (K.near(p.x, p.y - 12, c.r, f)) { hit(f, c.dmg * power(), Math.sign(f.x - p.x) || p.facing, 4, 30); if (f.hp > 0) toss(f, -6.4); }
      },
    },

    // ----- 4장. 갑판에 밀려온 표류선. 쳐서 말뚝까지 보내면 저절로 묶인다 -----
    boat: {
      who: '갑판장',
      lay(n) {
        const list = posts();
        for (let i = 0; i < n; i++) {
          const q = list[i % list.length], side = last ? i % 2 ? 1 : -1 : q.x > width() / 2 ? -1 : 1;
          put({ sheet: 'r4', cell: 0, x: clamp(q.x + side * (last ? 110 + i * 34 : 170 + rng() * 60), 70, width() - 56), y: F + 5, v: 0, hits: new Map() });
        }
      },
      step(o) {
        const c = N.boat;
        if (o.state === 'tied') {
          o.x += (o.to - o.x) * .2; o.cell = 1; o.dir = o.side;
          if (o.t === c.tie) { o.post.taut = false; o.post = null; }
          if (o.t > c.tie) { o.x -= o.side * (o.t - c.tie) * .16; fade2(o, c.tie, 46); }
          return;
        }
        const h = struck(G, o, { x: o.x - 38, y: F - 46, w: 76, h: 48 });
        if (h) { o.v = h.dir * (c.push + h.level * c.level); o.hits.clear(); o.dir = h.dir; stop(4); kick(h.dir); dust(o.x); sound('show_parcel_hit', .8); }
        if (Math.abs(o.v) < .4) { o.v = 0; o.cell = 0; return; }
        o.x += o.v; o.v *= c.drag; o.cell = 1; o.dir = Math.sign(o.v);
        if (o.t % 14 === 0 && Math.abs(o.v) > 3) dust(o.x - o.dir * 30);
        if (o.x < 40 || o.x > width() - 40) { o.x = clamp(o.x, 40, width() - 40); o.v *= -.6; }
        const q = posts().find(s => Math.abs(s.x - o.x) < c.tie);
        if (q) {
          o.side = Math.sign(q.x - o.x) || o.dir; o.post = q; q.taut = true; o.to = q.x - o.side * 40; o.v = 0; turn(o, 'tied');
          sound('tale_rope'); dust(q.x, F, true); gain(q.x, F - 92);
          return;
        }
        if (Math.abs(o.v) > 3) for (const f of alive()) if (o.t - (o.hits.get(f) ?? -99) > 40 && overlap({ x: o.x - 32, y: F - 34, w: 64, h: 34 }, boxOf(f))) {
          o.hits.set(f, o.t); hit(f, c.dmg * power(), o.dir, 4, 30); if (f.hp > 0) toss(f, -6.2); o.v *= .9; stop(2);
        }
      },
    },

    // ----- 5장. 흔들린 사진. 곁에서 잠깐 멈추면 또렷해지고, 그 순간 둘레의 추랑이가 굳는다 -----
    photo: {
      who: '인화실',
      lay(n) { for (const x of last ? row(n, 150, width() - 80) : spots(n, 120)) put({ sheet: 'r5', cell: 0, x, y: F + 5, focus: 0 }); },
      step(o) {
        const c = N.photo, p = G.player;
        if (o.state === 'done') { if (o.t > 26) fade2(o, 26, 26, 2.2); return; }
        const still = Math.abs(p.x - o.x) < c.near && p.onGround && Math.abs(p.y - F) < 30 && Math.abs(p.vx) < c.still && !(p.dash > 0) && !(p.hurtPose > 0) && (!p.attack || p.attack.holding);
        if (still && !o.focus) sound('photo_lens', .4);
        o.focus = still ? o.focus + 1 : Math.max(0, o.focus - 2);
        o.cell = o.focus < c.hold * .4 ? 0 : 1; o.k = .5 + o.focus / c.hold * .06;
        if (o.focus < c.hold) return;
        turn(o, 'done'); o.cell = 2; o.k = .6; sound('photo_shutter'); gain(o.x, F - 84);
        A.put({ gate: true, film: [0, 8, 3], sheet: 'photofx', mid: true, layer: 'over', x: o.x, y: F - 40, t: 0 });
        for (const f of alive()) if (K.near(o.x, F - 20, c.r, f)) { f.stun = Math.max(f.stun, c.stun); f.vx = 0; }
      },
    },

    // ----- 6장. 자면서 걷는 시계. 친 자리에 망치가 남아 조금 뒤 한 번 더 치고, 그것이 닿아야 깬다 -----
    clock: {
      who: '태엽감는애',
      lay(n) { (last ? row(n, 170, width() - 90) : spots(n, 170)).forEach((x, i) => put({ sheet: 'r6', cell: 0, x, y: F + 3, dir: i % 2 ? 1 : -1, hop: 0, asleep: true })); },
      step(o) {
        const c = N.clock;
        if (o.echo) {
          const left = c.wait - o.t;
          o.cell = left > 40 ? 1 : left > 34 ? 2 : left > 17 ? 3 : left > 4 ? 4 : left > 0 ? 5 : left > -8 ? 6 : 8;
          if (left === 34 || left === 17) sound('clock_tick', .5);
          if (left === 0) {
            dust(o.spot, F, true); sound('clock_needle', .8); kick(o.dir, .7, .6);
            for (const f of alive()) if (overlap({ x: o.spot - c.r, y: F - 66, w: c.r * 2, h: 66 }, boxOf(f))) hit(f, c.dmg * power(), o.dir, 4, 16);
            for (const q of A.things) if (q.asleep && Math.abs(q.x - o.spot) < c.r + 8) { q.asleep = false; turn(q, 'awake'); sound('tale_clock'); gain(q.x, F - 66); }
          }
          if (left < -14) o.gone = true;
          return;
        }
        if (o.state === 'awake') {
          o.cell = o.t < 34 ? 5 : 2; o.y = F + 3 - Math.abs(Math.sin(o.t * .2)) * (o.t < 34 ? 7 : 12);
          if (o.t > 34) { o.x += o.dir * 1.8; fade2(o, 34, 50); }
          return;
        }
        if (struck(G, o, { x: o.x - 18, y: F - 38, w: 36, h: 40 }) && !last) { o.hop = 20; o.dir = G.player.facing; sound('tale_clock', .3); }
        if (o.hop > 0) { o.hop--; o.x += o.dir * 2.2; o.y = F + 3 - Math.sin(o.hop / 20 * Math.PI) * 16; o.cell = 2; }
        else if (last) o.cell = 0;
        else { o.x += o.dir * c.walk; o.y = F + 3; o.cell = 3 + (o.t >> 4) % 2; }
        if (o.x < 60 || o.x > width() - 46) { o.x = clamp(o.x, 60, width() - 46); o.dir *= -1; }
      },
      // 망치가 떨어진 순간. 잠든 시계가 가까이 있으면 그 자리에 망치가 하나 남는다
      hammer() {
        const c = N.clock, p = G.player;
        if (G.frame - echoAt < c.quiet || !p.onGround || !A.things.some(o => o.asleep && Math.abs(o.x - p.x) < c.reach)) return;
        echoAt = G.frame;
        const spot = clamp(p.x + p.facing * 48, 30, width() - 30);
        A.put({ gate: true, echo: true, sheet: 'hammer', cell: 1, k: .58, layer: 'over', x: spot - p.facing * 22, y: F, dir: p.facing, spot, t: 0 });
        sound('clock_wind', .5);
      },
    },
  };
  function fade2(o, from, n, rise = 0) { o.y -= rise; o.alpha = clamp(1 - (o.t - from) / n, 0, 1); if (o.t >= from + n) o.gone = true; }

  // 묶은 배는 뒤쪽 바다에 한 척씩 떠 있다
  function fleet() {
    const b = book();
    if (room()?.id !== 'boat' || !b) return;
    for (let i = 0; i < Math.min(b.n, room().need); i++) A.put({ gate: true, sail: true, sheet: 'r4', cell: 5, mid: true, layer: 'back', x: 150 + i * 190, y: 214 - i % 2 * 10, k: .3 + i % 2 * .05, t: i * 40, home: 214 - i % 2 * 10 });
  }

  A.parts.push({
    // 보스 앞에서 모자라면 마지막 방을 연다
    hold(m) {
      if (full()) return false;
      const g = room();
      m.card = { kind: 'gate', job: true, from: kinds[g.id].who, line: g.name, waves: [], room: 0, mod: null, count: 0 };
      return true;
    },
    arrive(card) {
      echoAt = -999; G.player.scopeT = 0;
      if (card?.kind === 'gate') return;          // 마지막 방은 jobs의 start에서 이미 놓았다
      last = false;
      if (card?.kind !== 'msg' || !book()) return;
      const [lo, hi] = N[room().id].per;
      fleet();
      kinds[room().id].lay(full() ? Math.max(1, lo - 1) : lo + Math.floor(rng() * (hi - lo + 1)));
    },
    tick() {
      const p = G.player, own = kinds[room()?.id];
      if (p.scopeT > 0) { p.scopeT--; if (p.landAt === G.frame) kinds.scope.land(p); }
      for (const o of A.things) {
        if (!o.gate) continue;
        o.t++;
        if (o.film) { const [from, n, every] = o.film; o.cell = from + Math.min(n - 1, Math.floor(o.t / every)); if (o.t >= n * every) o.gone = true; }
        else if (o.view) { o.cell = o.t < 14 ? 2 : o.t < 26 ? 3 : 4; o.alpha = Math.min(1, o.t / 8, (130 - o.t) / 24); if (o.t > 130) o.gone = true; }
        else if (o.sail) o.y = o.home + Math.sin(o.t * .03) * 2.4;
        else own?.step(o);
      }
    },
    impact() { if (room()?.id === 'clock') kinds.clock.hammer(); },
  });

  // ---------- 보스 앞 마지막 방 ----------
  const FLOOR = {
    ticket: { plats: [] }, plug: { plats: [] }, photo: { plats: [] }, clock: { plats: [] },
    scope: { plats: [[90, 224, 110], [285, 208, 110], [480, 224, 110]], gear: [['vent', 250], ['vent', 430]] },
    boat: { plats: [], gear: [['post', 200], ['post', 480]] },
  };
  G.show.jobs.add('gate', {
    start(j) {
      const g = room(), f = FLOOR[g.id];
      last = true;
      G.layout = { width: 680, plats: f.plats, pads: [] };
      G.gadgets = [];
      for (const [kind, x] of f.gear || []) G.addGear(kind, x);
      Object.assign(j, { goal: g.name, of: g.need, silent: true });
      fleet();
      kinds[g.id].lay(g.need - book().n + (g.id === 'ticket' ? 3 : 0));
      G.talk = { lines: [[kinds[g.id].who, g.last]], at: 0, after: null };
      G.state = 'talk';
    },
    step(j) { j.now = Math.min(j.of, book().n); if (full()) G.show.jobs.tools.wrap(j, 0); },
  });

  // 화면 위에 작게 적을 것. 다 모은 뒤에는 잠깐만 보인다
  A.gate = () => {
    const g = room(), b = book();
    return g && b ? { icon: g.icon, name: g.name, how: g.how, n: Math.min(b.n, g.need), need: g.need, full: b.n >= g.need, age: b.at == null ? 999 : Math.abs(G.frame - b.at) } : null;
  };
}
window.STORY_GATES = { install };
})();
