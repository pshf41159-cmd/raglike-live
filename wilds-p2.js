/* 와일즈 추랑이 2페이즈: 폭우 가로 베기 · 연속 압박 · 모래바람 · 달리며 굽기 · 뇌우 연속기 · 부위 파괴 · 있는 거 다 쓰기 · 결말.
   wilds.js가 ctx를 넘겨 만듭니다(1페이즈의 섬광구슬·상쇄·날아감을 다시 씁니다). 그림은 wilds-view.js. */
(function (root) {
  'use strict';
  function make(ctx, moves) {
    const { G, rng, W, GROUND, lerp, clamp, emit, boss, num, shout, bubble, quake, stop, body, overlap, box, front, bossBox, burst, ring, dust, add,
      swingBox, struck, danger, smack, hold, release, crush, go, k, done, startMove, cine, walk, walkBoss, sword, toPlayer,
      heavy, impact, shockwave, launched, reversed, clash, parried, flashOrb, mount, warn } = ctx;

    const after = (b, pose, color) => add({ k: 'after', x: b.x, y: b.y, dir: b.dir, pose, color, update: (a) => a.t < 14 });
    const away = (b) => clamp(G.player.x + (G.player.x < W / 2 ? 1 : -1) * 190, 50, W - 50);

    // ---------- 장비의 상처 ----------
    // 역이용에 성공하면 그 자리에 상처. 부수면 연속기가 끊깁니다.
    function openUp(part, frames) {
      const m = G.wx, b = boss();
      if (!b) return;
      m.objs = m.objs.filter((o) => o.k === 'crack' || o.k === 'shard');
      m.move = 'open'; m.data = { part }; m.reticle = null; m.sandHide = false; m.gauge = null; m.speed = null; m.stack = null; m.hush = false; m.dim = 0;
      m.openPart = part;
      b.y = GROUND; b.rot = 0; b.sq = 0;
      go('wound', frames || 220);
    }
    ctx.openUp = openUp;
    const PART = { goggle: { name: '고글', y: 46 }, saddle: { name: '안장', y: 30 }, seam: { name: '대검 이음새', y: 22 } };
    const open = {
      start() { go('wound', 200); },
      step(b) {
        const m = G.wx, d = m.data, part = PART[d.part] || PART.seam;
        switch (m.state) {
          case 'wound':
            b.forcePose = 'sit'; b.y = GROUND; sword(0.04, 30, -8, { len: 3, crack: d.part === 'seam' });
            if (struck('wound', box(b.x, b.y - 30, 64, 66), true)) {
              stop(14); quake(22); emit('glass'); emit('boom');
              m.broken[d.part] = true; m.openPart = null; m.hush = true; m.total = { sum: 0, pop: 0 };
              shout('부위 파괴!', 58, '#fff', { y: 130, edge: '#ff3b3b', life: 90 });
              shout(part.name, 22, '#ffe45c', { y: 168, life: 90 });
              for (let i = 0; i < 14; i++) add({ k: 'shard', x: b.x, y: b.y - part.y, vx: (rng() - 0.5) * 9, vy: -2 - rng() * 7, c: d.part === 'goggle' ? '#bfeaff' : d.part === 'saddle' ? '#8a5a3a' : '#dbe2ee' });
              bubble('boss', '잠깐! 아직 내 공격 안 끝났다고!', 110);
              smack(0.05);
              go('broken', 260);
              return;
            }
            if (m.st <= 0) { m.openPart = null; done(20); }
            break;
          case 'broken':   // 네 발로 엎어짐
            b.forcePose = 'flop'; b.y = GROUND; sword(0.04, 34, -6, { len: 3, crack: true });
            if (m.total && m.total.pop > 0) m.total.pop--;
            if (m.st === 200) m.hush = false;
            if (m.st <= 0) { m.total = null; done(16); }
            break;
        }
      },
    };

    // ---------- 폭우: 물 위를 미끄러지는 가로 베기 ----------
    const slide = {
      start(b) {
        const m = G.wx, d = m.data, p = G.player;
        d.dir = p.x < W / 2 ? -1 : 1; d.pass = 1;
        go('run', 46);
        bubble('boss', '비 온다! 미끄럽다! 더 빠르다!', 70);
        void b;
      },
      step(b) {
        const m = G.wx, d = m.data, p = G.player;
        switch (m.state) {
          case 'run': {
            const there = walkBoss(b, d.dir > 0 ? 44 : W - 44, 9);
            b.dir = d.dir; sword(-2.6, -10, -30, { len: 3 });
            if (there || m.st <= 0) go('ready', 30);
            break;
          }
          case 'ready':
            b.forcePose = 'windup'; b.dir = d.dir; sword(-3.0, -8, -20, { len: 3, glow: m.st < 16 ? '#bfe3ff' : null });
            if (m.st === 18) { emit('tell'); add({ k: 'lane', low: true, dir: d.dir, update: (o) => o.t < 18 }); }
            if (m.st <= 0) { d.hit = {}; emit('dash'); emit('swipe'); go('glide', 44); }
            break;
          case 'glide': {   // 가로 베기: 벽까지 이어짐. 둘째 베기를 딱 맞춰 피하면 못 돌아섬
            const speed = 14;
            b.x = clamp(b.x + d.dir * speed, 40, W - 40); b.dir = d.dir; b.forcePose = 'swing';
            sword(0.3, 18, -20, { len: 3, arc: true, scrape: true });
            after(b, 'swing', '#bfe3ff');
            if (m.t % 3 === 0) add({ k: 'splash', x: b.x - d.dir * 20, update: (s) => s.t < 16 });
            if (d.pass === 2 && !d.baited && Math.abs(b.x - p.x) < 100 && (p.dash > 0 || (!p.onGround && p.vy < -2))) d.baited = true;
            danger(d.hit, front(b.x, d.dir, -20, 90, 28), 14, b.x);
            if (G.state !== 'play') return;
            const wall = d.dir > 0 ? b.x >= W - 40 : b.x <= 40;
            if (wall || m.st <= 0) {
              quake(12); emit('thud');
              if (d.pass === 1) { d.pass = 2; d.dir = -d.dir; emit('swing', { heavy: true }); go('recoil', 34); }
              else if (d.baited) { emit('crumple'); emit('boom'); quake(20); add({ k: 'trapfx', x: b.x, update: (o) => o.t < 90 }); shout('자기 덫에 쾅!', 34, '#aef7e6', { y: 130 }); openUp('saddle', 220); }
              else go('rest', 30);
            }
            break;
          }
          case 'recoil':
            b.forcePose = 'hurt'; b.dir = d.dir; b.y = GROUND - Math.sin(Math.PI * k()) * 30; sword(-2.6, -10, -30, { len: 3 });
            if (m.st <= 0) { b.y = GROUND; go('ready', 26); }
            break;
          case 'rest':
            b.forcePose = 'pant'; sword(1.4, 20, -40, { len: 3 });
            if (m.st <= 0) done(12);
            break;
        }
      },
    };

    // ---------- 연속 압박 ----------
    // 이름이 사라지기도 전에 다음 이름이 그 위에 비스듬히 박힙니다.
    function name(text, n) { shout(text, 30 + n * 4, ['#ff6b6b', '#ffe45c', '#fff'][n % 3], { x: 200 + (n % 3) * 120, y: 92 + (n % 4) * 26, tilt: (n % 2 ? 1 : -1) * (0.08 + n * 0.02), life: 96, edge: '#24123c' }); emit('tell'); }
    const ghost = (b, pose) => after(b, pose, ['#ff4d4d', '#ffe45c', '#ffffff'][Math.floor(G.wx.t / 4) % 3]);
    const chain = {
      start(b) {
        const m = G.wx, d = m.data, p = G.player;
        d.dir = d.dir || (Math.sign(p.x - b.x) || 1);
        d.n = 0;
        if (d.opener) { go('slam', 40); name('내려찍기', 0); }
        else go('run', 50);
        bubble('boss', '이건 어때! 이건! 이것도! 야 어디 가!', 120);
      },
      hit(b, dmg) {
        const m = G.wx, d = m.data;
        if (m.state === 'stance') { d.parry = true; return 0; }
        return dmg;
      },
      step(b) {
        const m = G.wx, d = m.data, p = G.player;
        switch (m.state) {
          case 'run': {
            const there = walkBoss(b, clamp(p.x - toPlayer(b) * 110, 40, W - 40), 8);
            ghost(b, 'lunge'); sword(-2.4, -8, -30, { len: 3 });
            if (there || m.st <= 0) { d.dir = toPlayer(b); go('slam', 34); name('내려찍기', d.n++); }
            break;
          }
          case 'slam':
            b.dir = d.dir;
            if (m.st > 8) { b.forcePose = 'windup'; sword(-2.0, 0, -38, { len: 3, glow: m.st < 20 ? '#ff6b6b' : null }); }
            else { b.forcePose = 'swing'; sword(0.3, 16, -24, { len: 3, arc: true }); }
            if (m.st === 8) {
              const behind = Math.sign(p.x - b.x) === -d.dir;
              impact(b, d.dir); d.behind = behind;
              if (!behind && overlap(body(), front(b.x, d.dir, 0, 170, 74))) heavy(20, b.x);
              if (G.state !== 'play') return;
            }
            if (m.st <= 0) { go('kick', 24); name('뒤돌려차기', d.n++); }
            break;
          case 'kick': {   // 박힌 손잡이를 축으로 돌아 뒤통수를 걷어참
            const t = 24 - m.st;
            b.forcePose = 'hurt'; b.y = GROUND - Math.sin(Math.PI * k()) * 44; b.rot = -d.dir * k() * Math.PI * 2;
            sword(0.35, 16, -20, { len: 3, stuck: 1 }); ghost(b, 'hurt');
            if (t === 12) { emit('swipe'); const hit = {}; danger(hit, front(b.x, -d.dir, -4, 66, 60), 10, b.x); if (G.state !== 'play') return; }
            if (m.st <= 0) { b.rot = 0; b.y = GROUND; d.dir = toPlayer(b); d.light = 0; go('stance', 54); name('상쇄 자세', d.n++); }
            break;
          }
          case 'stance':
            b.forcePose = 'beckon'; b.dir = d.dir = toPlayer(b); d.light = Math.min(1, (54 - m.st) / 48);
            sword(-1.05, 2, -30, { len: 3, light: d.light });
            if (d.parry) { d.parry = false; parried(b); go('swat', 120); return; }
            if (m.st <= 0) { d.tx = p.x; go('aim', 26); name('집중 돌진', d.n++); emit('lock'); }
            break;
          case 'swat': {
            const t = 120 - m.st;
            b.forcePose = t < 46 ? 'windup' : 'normal';
            b.y = GROUND - (t > 16 && t < 56 ? Math.sin((t - 16) / 40 * Math.PI) * 120 : 0);
            sword(t < 38 ? -2.3 : t < 46 ? 0.5 : -1.2, 6, -34, { len: 3, flat: true, arc: t >= 38 && t < 46 });
            if (t === 20) m.hush = false;
            if (m.st <= 0) { b.y = GROUND; done(20); }
            break;
          }
          case 'aim':
            if (m.st > 8) { d.tx = p.x; d.dir = toPlayer(b); }
            b.forcePose = 'focus'; b.dir = d.dir; sword(0.05, 8, -28, { len: 2, glow: '#ff5c5c' });
            if (m.st <= 0) { d.hit = {}; emit('dash'); go('push', 60); }
            break;
          case 'push': {
            b.x = clamp(b.x + d.dir * 12, 34, W - 34); b.dir = d.dir; b.forcePose = 'lunge';
            sword(0, 14, -28, { len: 2 }); ghost(b, 'lunge');
            danger(d.hit, front(b.x, d.dir, -4, 56, 46), 12, b.x);
            if (G.state !== 'play') return;
            if (d.dir > 0 ? b.x >= W - 34 : b.x <= 34) { quake(12); emit('thud'); go('wallkick', 34); name('벽 차기', d.n++); d.from = b.x; d.tx = clamp(p.x, 80, W - 80); }
            else if (m.st <= 0) { go('wallkick', 34); d.from = b.x; d.tx = clamp(p.x, 80, W - 80); name('벽 차기', d.n++); }
            break;
          }
          case 'wallkick': {   // 벽을 차고 튀어나오며 섬광구슬
            b.x = lerp(d.from, d.tx - (Math.sign(d.tx - d.from) || 1) * 90, k()); b.y = GROUND - Math.sin(Math.PI * k()) * 130; b.forcePose = 'cheer'; b.dir = toPlayer(b);
            b.rot = b.dir * k() * Math.PI * 2; sword(-2.4, -8, -30, { len: 3 }); ghost(b, 'cheer');
            if (m.st === 14) {
              emit('swing'); name('섬광구슬', d.n++);
              d.orbDone = false;
              flashOrb(b.x, b.y - 40, p.x, () => { d.blinded = true; });
            }
            if (m.st <= 0) { b.rot = 0; b.y = GROUND; go('flashwait', 70); }
            break;
          }
          case 'flashwait':
            b.forcePose = d.blinded ? 'hurt' : 'beckon'; b.dir = toPlayer(b); sword(-2.3, -6, -34, { len: 3 });
            if (d.blinded) { openUp('goggle', 220); return; }
            if (!m.objs.some((o) => o.k === 'orb' && !o.dead) || m.st <= 0) { d.dir = toPlayer(b); go('finish', 30); name('올려치기', d.n++); }
            break;
          case 'finish':
            b.forcePose = m.st > 10 ? 'windup' : 'cheer'; b.dir = d.dir;
            if (m.st > 10) { b.x += clamp(p.x - d.dir * 46 - b.x, -7, 7); sword(0.9, 10, -24, { len: 3, glow: m.st < 20 ? '#fff' : null }); ghost(b, 'lunge'); }
            else sword(lerp(0.6, -1.9, (10 - m.st) / 10), 10, -34, { len: 3, arc: true });
            if (m.st <= 14 && reversed(b, d.dir)) { clash(b, d.dir); go('clash', 70); return; }
            if (m.st === 8 && !m.held && p.dash === 0 && p.invuln === 0 && overlap(body(), front(b.x, d.dir, -10, 90, 96))) { launched(b, d.dir); go('swat', 120); return; }
            if (m.st <= 0) go('rest', 26);
            break;
          case 'clash':
            b.forcePose = 'hurt';
            if (m.st === 50) { shout('역상쇄!!', 56, '#ffe45c', { x: 320, y: 140, fly: { x: b.x, y: GROUND - 40 } }); emit('boom'); }
            if (m.st <= 0) { m.hush = false; openUp('seam', 220); }
            break;
          case 'rest':
            b.forcePose = 'pant'; sword(1.4, 20, -40, { len: 3 });
            if (m.st <= 0) done(8);
            break;
        }
      },
    };

    // ---------- 모래바람: 점 눈 두 개와 칼끝 불꽃만 ----------
    const sand = {
      start() {
        const m = G.wx, d = m.data;
        d.reps = 0; d.order = [rng() < 0.5, rng() < 0.5, rng() < 0.5];
        if (d.order.every((v) => v === d.order[0])) d.order[1] = !d.order[1];
        d.orbAt = 1;
        m.sandHide = true;
        go('hide', 44);
        bubble('boss', '어디 있게~?', 50);
      },
      step(b) {
        const m = G.wx, d = m.data, p = G.player;
        const low = d.order[d.reps];
        switch (m.state) {
          case 'hide':
            b.forcePose = 'focus'; sword(-1.2, 8, -30, { len: 3 });
            if (m.st <= 0) { d.side = p.x < W / 2 ? 1 : -1; d.tx = p.x; go('glow', 58); }
            break;
          case 'glow': {   // 불꽃이 낮게 깔리면 가로 베기, 위로 솟으면 내려찍기
            if (low) { b.x = d.side > 0 ? W - 36 : 36; b.y = GROUND; b.dir = -d.side; d.flame = { x: b.x - d.side * 76, y: GROUND - 10, low: true }; }
            else { if (m.st > 20) d.tx = p.x; b.x = clamp(d.tx + d.side * 60, 30, W - 30); b.y = GROUND - 140; b.dir = -d.side; d.flame = { x: d.tx, y: GROUND - 170 + Math.sin(m.t / 3) * 4, low: false }; }
            b.forcePose = low ? 'ride' : 'windup'; sword(low ? 0.5 : -1.7, 12, -26, { len: 3, hide: true });
            if (m.st === 40) { emit(low ? 'tell' : 'focus'); }
            if (d.reps === d.orbAt && m.st === 50 && !d.thrown) { d.thrown = true; flashOrb(b.x, b.y - 30, p.x, () => { d.seen = true; }); emit('swing'); }
            if (d.seen) { m.sandHide = false; openUp('goggle', 220); return; }
            if (m.st <= 0 && !m.objs.some((o) => o.k === 'orb' && !o.dead)) { d.hit = {}; d.flame = null; go(low ? 'sweep' : 'drop', low ? 56 : 30); emit('dash'); }
            break;
          }
          case 'sweep': {   // 뚱발이 가로 베기: 점프
            const x = (d.side > 0 ? W + 60 : -60) - d.side * 13 * (56 - m.st);
            mount(x, GROUND, 1 + Math.floor(m.t / 3) % 2, -d.side);
            b.x = x; b.y = GROUND - 40; b.dir = -d.side; b.forcePose = 'ride';
            sword(0.52, 16, -18, { len: 3, scrape: true, hide: true });
            danger(d.hit, front(x, -d.side, -30, 90, 22), 14, x);
            if (G.state !== 'play') return;
            if (m.st <= 0) { d.mount = null; go('next', 14); }
            break;
          }
          case 'drop': {   // 공중 내려찍기: 자리를 피함
            const t = 30 - m.st;
            if (t <= 10) { b.x = lerp(b.x, d.tx - b.dir * 40, 0.4); b.y = lerp(GROUND - 140, GROUND, t / 10); b.forcePose = 'swing'; sword(1.2, 8, -30, { len: 3, hide: true }); }
            if (t === 10) {
              b.y = GROUND; impact(b, b.dir, { reach: 50 });
              if (overlap(body(), front(d.tx, 1, -40, 40, 110))) heavy(20, b.x);
              if (G.state !== 'play') return;
              shockwave(d.tx + 30, 1, 10); shockwave(d.tx - 30, -1, 10);
            }
            if (m.st <= 0) go('next', 14);
            break;
          }
          case 'next':
            sword(0, 0, 0, { hide: true });
            if (m.st <= 0) {
              if (++d.reps >= 3) { m.sandHide = false; b.y = GROUND; b.x = clamp(b.x, 60, W - 60); go('rest', 30); }
              else go('hide', 24);
            }
            break;
          case 'rest':
            b.forcePose = 'pant'; sword(1.4, 20, -40, { len: 3 });
            if (m.st <= 0) done(12);
            break;
        }
      },
    };

    // ---------- 달리며 고기 굽기 ----------
    const cook = {
      start() {
        const m = G.wx, d = m.data;
        d.side = G.player.x < W / 2 ? 1 : -1; d.pass = 1; d.g = 0;
        m.gauge = { v: 0, shown: 0 }; m.speed = { v: 0, broken: false };
        go('warn', 40);
        warn(true, -d.side);
        bubble('boss', '나 굽는 것도 같이 할 수 있다?', 60);
      },
      step(b) {
        const m = G.wx, d = m.data;
        const g = m.gauge;
        if (g) g.shown += (g.v - g.shown) * 0.3;
        switch (m.state) {
          case 'warn':
            b.x = d.side > 0 ? -90 : W + 90; b.y = GROUND; d.mount = null; sword(0, 0, 0, { hide: true });
            if (m.st <= 0) { d.hit = {}; d.high = d.pass === 2; emit('dash'); go('ride', 100); }
            break;
          case 'ride': {
            const t = 100 - m.st, x = (d.side > 0 ? -90 : W + 90) + d.side * 8.2 * t;
            mount(x, GROUND, 1 + Math.floor(m.t / 3) % 2, d.side);
            b.x = x; b.y = GROUND - 40; b.dir = d.side; b.forcePose = 'ride';
            if (!d.high) sword(0.52, 16, -18, { len: 3, scrape: true });
            else sword(-0.55, 14, -40, { len: 3, arc: true });
            d.brazier = { x: x - d.side * 44, y: GROUND - 56 };
            if (g) g.v = Math.min(0.72, g.v + 0.72 / 200);
            m.speed.v = Math.min(0.9, m.speed.v + 0.04);
            add({ k: 'after', x: b.x, y: b.y, dir: d.side, pose: 'ride', mount: { y: GROUND }, update: (a) => a.t < 12 });
            // 점프해서 화로를 치면 탄 고기가 고글에 철썩
            if (struck('brazier', box(d.brazier.x, d.brazier.y, 38, 40))) {
              emit('fizz'); emit('slap'); quake(14); d.brazier = null; d.mount = null; m.gauge = null; m.speed = null;
              shout('숯덩이가 고글에 철썩!', 32, '#d8d8d8', { y: 130, edge: '#111' });
              add({ k: 'meat', x, y: GROUND - 60, vx: 0, vy: -5, burnt: true });
              b.x = clamp(x, 110, W - 110); b.y = GROUND; m.reticle = { on: 'sword', t: 20 };
              openUp('goggle', 230);
              m.reticle = { on: 'sword', t: 20 };
              return;
            }
            if (!d.high) danger(d.hit, front(x, d.side, -20, 96, 22), 14, x);
            else danger(d.hit, front(x, d.side, -20, 96, 62, 42), 14, x);
            if (G.state !== 'play') return;
            if (m.st <= 0) {
              if (d.pass === 1) { d.pass = 2; d.side = -d.side; warn(false, -d.side); go('warn', 34); }
              else if (d.pass === 2) {
                d.brazier = null; if (g) g.v = 0.74;
                shout('아주 잘 익었어요!', 38, '#ffd45e', { y: 130, edge: '#8a4b00' }); emit('cheer'); m.stamina = 1;
                bubble('boss', 'ㅋㅋㅋㅋ 나 아직 한참 더 할 수 있는데?', 80);
                d.pass = 3; d.side = -d.side; warn(true, -d.side); go('warn', 60);
              } else { d.mount = null; m.speed = null; m.gauge = null; b.x = clamp(b.x, 80, W - 80); b.y = GROUND; go('rest', 34); }
            }
            break;
          }
          case 'rest':
            b.forcePose = 'pant'; sword(1.4, 20, -40, { len: 3 }); m.stamina = 0;
            if (m.st <= 0) done(12);
            break;
        }
      },
    };

    // ---------- 뇌우 ----------
    function trail(x, delay) {   // 칼이 지나간 자리는 한 박자 뒤에 번개로 다시 터짐
      add({ k: 'trail', x: clamp(x, 16, W - 16), delay: delay || 40, update: (o) => {
        if (o.t === o.delay) { emit('thunder'); quake(6); o.boom = true; }
        if (o.t >= o.delay && o.t < o.delay + 8) danger(o, { x: o.x - 18, y: 40, w: 36, h: GROUND - 40 }, 9, o.x);
        return o.t < o.delay + 14;
      } });
    }
    const thunder = {
      start(b) {
        const m = G.wx;
        m.data.charged = false;
        go('zap', 130);
        walkBoss(b, clamp(b.x, 120, W - 120), 0.1);
      },
      step(b) {
        const m = G.wx, d = m.data, p = G.player;
        const t = m.len - m.st;
        switch (m.state) {
          case 'zap':
            b.dir = toPlayer(b);
            if (t < 34) { b.forcePose = 'windup'; sword(-1.57, 0, -46, { len: 3 }); }
            if (t === 34) { emit('thunder'); m.white = 12; quake(20); d.charged = true; add({ k: 'bolt', x: b.x, y: b.y - 190, update: (o) => o.t < 14 }); }
            if (t >= 34) { b.forcePose = t < 70 ? 'hurt' : 'cheer'; b.y = GROUND - (t < 70 ? Math.sin((t - 34) / 36 * Math.PI) * 80 : 0); sword(-1.57, 0, -46, { len: 3, glow: '#fff27a', bolt: true }); }
            if (t === 74) bubble('boss', '오? 오오오? 야 이거 봐 봐 ㅋㅋㅋㅋㅋ', 56);
            if (m.st <= 0) { b.y = GROUND; d.dir = toPlayer(b); go('slam', 36); name('내려찍고', 0); }
            break;
          case 'slam':
            b.dir = d.dir; b.x += clamp(p.x - d.dir * 90 - b.x, -6, 6) * (m.st > 12 ? 1 : 0);
            if (m.st > 8) { b.forcePose = 'windup'; sword(-2.0, 0, -38, { len: 3, glow: '#fff27a', bolt: true }); }
            else { b.forcePose = 'swing'; sword(0.3, 16, -24, { len: 3, glow: '#fff27a' }); }
            if (m.st === 8) { impact(b, d.dir); if (overlap(body(), front(b.x, d.dir, 0, 160, 74))) heavy(16, b.x); if (G.state !== 'play') return; trail(b.x + d.dir * 60); trail(b.x + d.dir * 120, 48); }
            if (m.st <= 0) { d.dir = toPlayer(b); d.hit = {}; go('up', 28); name('뽑아 올리고', 1); }
            break;
          case 'up':
            b.dir = d.dir; b.x = clamp(b.x + d.dir * (m.st < 18 ? 4 : 0), 30, W - 30);
            b.forcePose = m.st > 12 ? 'squat' : 'cheer';
            sword(m.st > 12 ? 0.6 : lerp(0.6, -1.9, (12 - m.st) / 12), 10, -30, { len: 3, glow: '#fff27a', arc: m.st <= 12 });
            if (m.st === 8) { danger(d.hit, front(b.x, d.dir, -10, 96, 110), 12, b.x); if (G.state !== 'play') return; trail(b.x + d.dir * 50); }
            if (m.st <= 0) { d.dir = toPlayer(b); d.hit = {}; d.from = b.x; go('spin', 30); name('돌려 찍고', 2); }
            break;
          case 'spin': {
            b.x = clamp(d.from + d.dir * k() * 130, 30, W - 30); b.y = GROUND - Math.sin(Math.PI * k()) * 110; b.rot = d.dir * k() * Math.PI * 2; b.forcePose = 'swing';
            sword(k() * Math.PI * 2 - 1.5, 0, -30, { len: 3, glow: '#fff27a', arc: true }); ghost(b, 'swing');
            if (m.st === 1) { b.y = GROUND; impact(b, d.dir, { reach: 40 }); if (overlap(body(), front(b.x, d.dir, -30, 110, 80))) heavy(14, b.x); if (G.state !== 'play') return; trail(b.x + d.dir * 40); trail(b.x - d.dir * 40, 50); }
            if (m.st <= 0) { b.rot = 0; b.y = GROUND; d.dir = toPlayer(b); go('heave', 30); name('통째로 회전', 3); emit('focus'); }
            break;
          }
          case 'heave':   // 마지막 큰 회전 직전: 여기서 맞부딪치면 역상쇄
            b.forcePose = 'windup'; b.dir = d.dir; sword(-2.9, -6, -30, { len: 3, glow: '#fff', bolt: true });
            if (reversed(b, d.dir)) { clash(b, d.dir); go('clash', 70); return; }
            if (m.st <= 0) { d.hit = {}; emit('dash'); go('whirl', 80); }
            break;
          case 'whirl': {   // 벽까지 몰아붙이는 회전
            b.x = clamp(b.x + d.dir * 7, 40, W - 40); b.dir = Math.floor(m.t / 4) % 2 ? d.dir : -d.dir; b.forcePose = 'swing';
            sword((m.t * 0.55) % (Math.PI * 2), 0, -28, { len: 3, glow: '#fff27a', arc: true }); ghost(b, 'swing');
            if (m.t % 7 === 0) trail(b.x, 44);
            danger(d.hit, box(b.x + d.dir * 6, GROUND - 24, 96, 46), 14, b.x);
            if (G.state !== 'play') return;
            if (d.dir > 0 ? b.x >= W - 40 : b.x <= 40) { quake(16); emit('boom'); go('rest', 46); }
            else if (m.st <= 0) go('rest', 46);
            break;
          }
          case 'clash':
            b.forcePose = 'hurt';
            if (m.st === 50) { shout('역상쇄!!', 56, '#ffe45c', { x: 320, y: 140, fly: { x: b.x, y: GROUND - 40 } }); emit('boom'); }
            if (m.st <= 0) { m.hush = false; openUp('seam', 230); }
            break;
          case 'rest':
            b.forcePose = 'pant'; b.dir = toPlayer(b); b.y = GROUND; sword(1.4, 20, -40, { len: 3 });
            if (m.st <= 0) done(12);
            break;
        }
      },
    };

    // ---------- 최종 사냥 기술: 있는 거 다 쓰기 ----------
    const STACK = ['모으기', '덫 펼치기', '섬광', '집중 내려찍기', '회전 베기', '상쇄 자세'];
    function pile(i) { const m = G.wx; m.stack.push({ text: STACK[i], t: 0 }); emit('tell'); }
    const final = {
      start() {
        const m = G.wx, d = m.data;
        d.tries = 0; d.side = G.player.x < W / 2 ? 1 : -1;
        m.hush = true; m.weather = 'rain'; m.openPart = null;
        go('hush', 90);
      },
      hit(b, dmg) {
        const m = G.wx;
        if (m.state === 'stance' || m.state === 'clashwait') return 0;
        return dmg;
      },
      step(b) {
        const m = G.wx, d = m.data, p = G.player;
        const t = m.len - m.st;
        switch (m.state) {
          case 'hush':   // 빗소리와 음악이 뚝
            b.forcePose = 'pant'; b.dir = toPlayer(b); b.y = GROUND; sword(1.4, 20, -40, { len: 3 }); m.freeze = false;
            if (m.st <= 0) { d.from = b.x; m.board = 'drag'; m.boardX = d.side > 0 ? W + 80 : -80; go('drag', 120); }
            break;
          case 'drag': {   // 게시판을 끌고 와 0을 세 개 더
            const bx = d.side > 0 ? 470 : 170;
            m.boardX = lerp(d.side > 0 ? W + 80 : -80, bx, Math.min(1, t / 60));
            b.x = lerp(d.from, m.boardX - d.side * 70, Math.min(1, t / 60)); b.dir = d.side; b.forcePose = t < 60 ? 'lunge' : 'swing'; sword(2.8, -10, -26, { len: 3 });
            if (t === 70 || t === 84 || t === 98) { m.zeros++; emit('scratch'); quake(5); }
            if (m.st <= 0) { bubble('boss', '오천만원. 너 오늘 무조건 잡는다.', 90); go('vow', 100); }
            break;
          }
          case 'vow':
            b.forcePose = 'focus'; b.dir = toPlayer(b); sword(-1.57, 6, -40, { len: 3 });
            if (m.st <= 0) { m.board = 'kicked'; emit('boom'); emit('slap'); quake(18); d.kick = { x: m.boardX, y: GROUND, vx: d.side * 9, vy: -11, rot: 0 }; go('equip', 110); }
            break;
          case 'equip': {
            if (d.kick) { d.kick.x += d.kick.vx; d.kick.y += d.kick.vy; d.kick.vy += 0.5; d.kick.rot += 0.3; if (d.kick.x < -120 || d.kick.x > W + 120) d.kick = null; }
            const mx = d.side > 0 ? 500 : 140;
            mount(mx, GROUND, 0, -d.side); b.x = mx; b.y = GROUND - 40; b.dir = -d.side; b.forcePose = 'ride'; sword(-1.57, 6, -40, { len: 3 });
            if (t === 20) { d.gear = 1; emit('click'); } if (t === 40) { d.gear = 2; emit('click'); } if (t === 60) { d.gear = 3; emit('glass'); }
            if (t === 68) { m.paper = null; d.request = { t: 0 }; emit('paper'); }
            if (d.request) d.request.t++;
            if (m.st <= 0) { d.request = null; bubble('boss', '으아아아아아아!!!', 70); emit('rage', { kind: b.kind }); quake(20); go('open', 30); }
            break;
          }
          case 'open':
            mount(b.x, GROUND, 0, b.dir); sword(-2.6, -10, -34, { len: 3 }); b.forcePose = 'ride'; b.y = GROUND - 40;
            if (m.st <= 0) {
              d.charges = d.tries === 0 ? 3 : d.tries % 2 ? 2 : 4;
              d.n = 0; m.stack = []; pile(0);
              go('charge', d.charges * 28);
            }
            break;
          case 'charge': {   // 뚱발이 위에서 모으기
            const n = Math.min(d.charges, Math.floor(t / 28) + 1);
            if (n > d.n) { d.n = n; shout(['하나', '둘', '셋', '넷'][n - 1] + '!', 28 + n * 6, ['#ffe45c', '#ff9d2e', '#ff6b4a', '#fff'][n - 1], { x: b.x, y: 170, life: 30 }); emit('focus'); quake(4 + n * 3); }
            mount(b.x, GROUND, 0, b.dir); b.forcePose = 'ride'; b.y = GROUND - 40;
            sword(-2.6 - n * 0.08, -10, -34, { len: 3, glow: ['#ffe45c', '#ff9d2e', '#ff6b4a', '#fff'][n - 1], bolt: n >= 3 });
            if (m.st <= 0) { pile(1); d.trapX = clamp(p.x, 70, W - 70); go('spread', 40); }
            break;
          }
          case 'spread':   // 덫을 펼침: 자리를 비우세요
            mount(b.x, GROUND, 0, b.dir); b.forcePose = 'ride'; sword(0.1, 16, -20, { len: 3, trap: true });
            if (m.st === 34) emit('pad');
            if (m.st === 1) { emit('crumple'); if (p.onGround && Math.abs(p.x - d.trapX) < 46) { const hit = {}; danger(hit, front(d.trapX, 1, -46, 46, 24), 10, d.trapX); if (G.state !== 'play') return; } }
            if (m.st <= 0) {
              pile(2); d.trapX = undefined;
              d.wait = d.tries === 0 ? 40 : d.tries % 2 ? 24 : 62;
              go('flash', d.wait);
            }
            break;
          case 'flash':
            mount(b.x, GROUND, 0, b.dir); b.forcePose = 'ride'; sword(-2.6, -10, -34, { len: 3 });
            d.fuse = m.st;
            if (m.st === Math.floor(d.wait * 0.6) || m.st === Math.floor(d.wait * 0.3)) emit('tell');
            if (m.st <= 0) {
              const facing = Math.sign(b.x - p.x) === p.facing;
              m.white = facing ? 28 : 8; emit('fizz'); d.fuse = null;
              pile(3); d.mark = clamp(p.x, 60, W - 60); d.from = b.x; go('leap', 54);
            }
            break;
          case 'leap':
            d.mount = null;
            if (m.st > 14) d.mark = clamp(p.x, 60, W - 60);
            b.x = lerp(d.from, d.mark - b.dir * 40, Math.min(1, t / 40)); b.y = t < 44 ? GROUND - 40 - Math.sin(Math.min(1, t / 44) * Math.PI / 1.3) * 160 : GROUND; b.forcePose = t < 44 ? 'windup' : 'swing';
            sword(t < 44 ? -1.8 : 0.8, 6, -34, { len: 3, glow: '#fff', bolt: true });
            if (t === 44) {
              impact(b, b.dir, { reach: 40 });
              if (overlap(body(), front(d.mark, 1, -52, 52, 120))) heavy(18, d.mark);
              if (G.state !== 'play') return;
              shockwave(d.mark + 40, 1, 9); shockwave(d.mark - 40, -1, 9);
            }
            if (m.st <= 0) { pile(4); d.n = 0; d.dir = toPlayer(b); d.hit = {}; go('spins', 108); }
            break;
          case 'spins': {   // 뽑으면서 회전 베기 세 번
            const n = Math.floor(t / 36), u = t % 36;
            if (u === 0) { d.dir = toPlayer(b); d.hit = {}; }
            b.dir = d.dir; b.forcePose = u < 14 ? 'windup' : 'swing'; b.y = GROUND;
            if (u >= 14) { b.x = clamp(b.x + d.dir * 5.6, 40, W - 40); sword((u - 14) * 0.45, 0, -28, { len: 3, arc: true, glow: '#fff27a' }); ghost(b, 'swing'); }
            else sword(-2.7, -8, -30, { len: 3 });
            if (u === 14) emit('swing', { heavy: true });
            if (u >= 16 && u <= 30) danger(d.hit, box(b.x + d.dir * 14, GROUND - 22, 90, 42), 12, b.x);
            if (G.state !== 'play') return;
            void n;
            if (m.st <= 0) { pile(5); d.dir = toPlayer(b); d.light = 0; d.parry = false; b.x = clamp(b.x, 60, W - 60); go('stance', 96); }
            break;
          }
          case 'stance': {   // 상쇄 자세: 쌓인 이름이 와르르. 빛이 칼끝에 가까울 때 정면으로
            b.forcePose = 'beckon'; b.dir = d.dir = toPlayer(b); b.y = GROUND;
            d.light = Math.min(1, t / 80);
            sword(-1.05, 2, -30, { len: 3, light: d.light });
            if (t === 6) { emit('crumple'); for (const s of m.stack) s.fall = true; }
            const sb = swingBox();
            const reach = !!sb && overlap(sb, box(b.x + d.dir * 26, b.y - 40, 116, 96));
            if (reach && d.light >= 0.55) { m.stack = null; finale(); return; }
            if (reach) d.early = true;
            if (d.early) { d.early = false; parried(b); go('lost', 120); return; }
            if (m.st <= 0) { emit('swipe'); d.hit = {}; go('cut', 24); }
            break;
          }
          case 'cut':   // 놓치면 올려치기
            b.forcePose = 'cheer'; b.x = clamp(b.x + d.dir * (m.st > 12 ? 9 : 0), 30, W - 30); sword(lerp(0.6, -1.9, k()), 10, -34, { len: 3, arc: true });
            if (m.st === 10 && !m.held && p.dash === 0 && p.invuln === 0 && overlap(body(), front(b.x, d.dir, -10, 90, 96))) { launched(b, d.dir); go('lost', 120); return; }
            if (m.st <= 0) go('lost', 40);
            break;
          case 'lost': {   // 반대편에서 처음부터 다시
            b.forcePose = t < 46 ? 'windup' : 'normal'; b.y = GROUND; sword(-2.3, -6, -34, { len: 3 });
            if (t === 20) m.hush = true;
            m.stack = null;
            if (m.st <= 0 && !m.held) { d.tries++; d.side = -d.side; b.x = d.side > 0 ? 500 : 140; go('again', 56); bubble('boss', '다시! 처음부터!', 50); }
            break;
          }
          case 'again':
            mount(b.x, GROUND, 0, toPlayer(b)); b.dir = toPlayer(b); b.forcePose = 'ride'; b.y = GROUND - 40; sword(-2.6, -10, -34, { len: 3 });
            if (m.st <= 0) go('open', 20);
            break;
        }
      },
    };

    // ---------- 결말 ----------
    function finale() {
      const m = G.wx;
      let dir = 1, x = 320;
      m.song = null; m.hush = true; m.barGone = true;
      emit('clang');
      cine(1120, (b, t) => {
        const p = G.player;
        if (t === 1) {
          x = clamp(b.x, 200, 440); dir = Math.sign(p.x - x) || 1;
          b.x = x; b.y = GROUND; b.rot = 0; b.dir = dir; p.x = x + dir * 58; p.facing = -dir;
          m.black = 1; m.freeze = true; m.clash = { x: x + dir * 30, y: GROUND - 36 }; m.hush = true; m.stack = null; m.confuse = 0;
          stop(24);
        }
        p.vx = 0;
        const hold3 = () => sword(-0.4, 14, -32, { len: 3, brk: m.brk });
        if (t < 290) {
          b.forcePose = m.helmet ? 'bareA' : 'windup'; hold3();
          if (t === 90) { m.helmet = { x: b.x, y: b.y - 60, vy: -0.5, rot: 0, off: true }; emit('pad'); }
          if (t === 120) bubble('boss', 'ㅋㅋㅋ 이번엔… 내가…', 70);
          if (t === 196) { m.clash.crack = 1; emit('glass'); shout('쩍.', 34, '#fff', { x: m.clash.x, y: 214, life: 50 }); }
          if (t === 238) bubble('boss', '…어?', 40);
          if (t === 278) { m.clash.crack = 2; shout('쩌저저저적!', 46, '#fff', { x: m.clash.x, y: 200, life: 34 }); emit('glass'); quake(10); }
        } else if (t < 420) {   // 화면이 세 번 뒤집힘
          b.forcePose = m.brk >= 3 ? 'bareB' : 'bareA';
          if (t === 300 || t === 332 || t === 364) {
            m.brk++; m.bw = 22; stop(10); quake(24); emit('boom'); emit('glass');
            const what = ['칼날', '손잡이', '갑옷'][m.brk - 1];
            for (let i = 0; i < 12; i++) add({ k: 'shard', x: m.clash.x, y: m.clash.y, vx: (rng() - 0.5) * 12, vy: -3 - rng() * 8, c: what === '갑옷' ? '#8a5a3a' : '#dbe2ee' });
          }
          hold3();
          if (t === 396) { m.black = 0; m.freeze = false; m.clash = null; shout('무기 파괴!', 66, '#fff', { y: 130, edge: '#ff3b3b', life: 90 }); emit('cymbal'); quake(20); }
        } else if (t < 640) {   // 부러진 손잡이와 라그를 번갈아
          m.black = 0;
          b.x = x; b.forcePose = Math.floor((t - 420) / 56) % 2 ? 'bareD' : 'bareB'; b.dir = dir;
          sword(-0.9, 8, -22, { len: 0, brk: 3 });
          p.x = x + dir * 58; p.facing = -dir;
          if (t === 470) bubble('boss', '아니… 내 무기가… 야 잠깐만, 나 아직 한 번도 못 잡았…', 150);
        } else if (t < 760) {   // 정수리에 망치
          const u = t - 640;
          b.dir = dir; sword(0, 0, 0, { hide: true });
          if (u < 26) { p.x = lerp(x + dir * 58, x + dir * 10, u / 26); p.y = GROUND - Math.sin(u / 26 * Math.PI / 2) * 130; p.onGround = false; b.forcePose = 'bareD'; }
          else if (u < 36) { p.y = lerp(GROUND - 130, GROUND - 20, (u - 26) / 10); p.onGround = false; b.forcePose = 'bareC'; }
          if (u === 36) {
            stop(26); m.bw = 14; m.bubble = null; m.flat = 1; emit('slap');
            add({ k: 'ringcrack', x: b.x, y: GROUND, update: (o) => o.t < 120 });
          }
          if (u >= 36) { p.y = GROUND; p.x = x + dir * 40; p.onGround = true; b.forcePose = m.blinked ? 'bareF' : 'bareE'; b.sq = 0.55; }
          if (u === 38) shout('9999', 120, '#ffe45c', { y: 170, edge: '#c01f1f', life: 90, rise: true });
          if (u === 54) { emit('boom'); emit('boom'); quake(40); m.white = 10; }
          if (u === 100) { m.blinked = true; emit('click'); }
        } else {   // 빛 조각, 헬멧, 의뢰서
          const u = t - 760;
          if (u < 90) { b.forcePose = 'bareF'; b.sq = 0.45; }
          if (u === 10) bubble('boss', '…오천만원…', 60);
          if (u === 84) {
            m.white = 14; m.gone = true; emit('glass'); emit('like');
            for (let i = 0; i < 40; i++) add({ k: 'shard', x: b.x + (rng() - 0.5) * 50, y: GROUND - rng() * 30, vx: (rng() - 0.5) * 3, vy: -1 - rng() * 4, g: 0.04, c: '#fffbe0' });
            m.helmet = { x: b.x, y: GROUND - 150, vy: 0, rot: 0, roll: dir };
          }
          if (u === 180) { m.request = { t: 0, photo: 'boss' }; emit('paper'); }
          if (u === 240) { m.request.stamp = true; emit('slap'); quake(18); }
          if (u === 262) { m.request.done = true; emit('cheer'); }
          if (u === 300) { m.request.pay = true; emit('click'); }
        }
      }, (b) => {
        m.done = true;
        G.hitSrc = 'ghost'; damageFoeKill(b); G.hitSrc = null;
      });
    }
    function damageFoeKill(b) { ctx.damageFoe(b, 1e9, 1, 0); }

    return { open, slide, chain, sand, cook, thunder, final };
  }

  if (typeof module !== 'undefined') module.exports = make;
  else root.WILDS_P2 = make;
})(this);
