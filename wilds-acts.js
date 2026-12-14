/* 와일즈 추랑이 1페이즈 기술: 모아베기 · 집중 모드 · 상쇄 · 포획 작전 · 고기와 뚱발이.
   wilds.js가 ctx를 넘겨 만듭니다. 섬광구슬·상쇄·날아감은 2페이즈(wilds-p2.js)도 씁니다.
   그림은 wilds-view.js가 G.wx.data와 G.wx.objs를 보고 그립니다. */
(function (root) {
  'use strict';
  function make(ctx, moves) {
    const { G, rng, W, GROUND, lerp, clamp, emit, boss, num, shout, bubble, quake, stop, body, overlap, box, front, bossBox, burst, ring, dust, add,
      swingBox, struck, danger, smack, hold, release, crush, go, k, done, startMove, walkBoss, sword, toPlayer } = ctx;

    // 엔진이 띄운 피해 숫자를 지우고, 땅에 처박혔다 튕기는 숫자로 바꿉니다.
    function heavy(dmg, fromX) {
      const n = G.fx.length;
      if (!ctx.hurtPlayer(dmg, fromX)) return false;
      const made = G.fx.slice(n).find((e) => e.type === 'num');
      if (made) { G.fx.splice(G.fx.indexOf(made), 1); add({ k: 'dnum', x: G.player.x, y: GROUND - 70, vy: 3, text: made.text }); }
      return true;
    }
    // 내려찍은 자리: 흑백 정지, 움푹, 부채꼴 충격선
    function impact(b, dir, o) {
      const m = G.wx;
      quake(24); stop(12); m.bw = 18; emit('boom'); emit('slap');
      const x = clamp(b.x + dir * ((o && o.reach) || 110), 20, W - 20);
      add({ k: 'crack', x, dir, update: (c) => c.t < 110 });
      dust(x - 30); dust(x + 30);
      return x;
    }
    function shockwave(x, dir, dmg) {
      add({ k: 'shock', x, dir, vx: dir * 6.4, update: (s) => { s.x += s.vx; danger(s, front(s.x, 1, -14, 14, 20), dmg, s.x - s.dir * 20); return s.x > -30 && s.x < W + 30; } });
    }

    // ---------- 붙잡혀 날아가는 라그(상쇄·배드민턴) ----------
    function launched(b, dir) {
      const m = G.wx, p = G.player;
      const x0 = p.x;
      const land = clamp(x0 + dir * 190, 40, W - 40);
      hold('launch', 130, (pl, h) => {
        const t = h.t;
        if (t <= 40) { pl.x = lerp(x0, clamp(x0 + dir * 50, 40, W - 40), t / 40); pl.y = GROUND - Math.sin(Math.min(1, t / 40) * Math.PI / 2) * 130; }
        else if (t <= 64) { const q = (t - 40) / 24; pl.x = lerp(x0 + dir * 50, land - dir * 70, q); pl.y = lerp(GROUND - 130, GROUND, q * q); }
        else if (t <= 92) { const q = (t - 64) / 28; pl.x = lerp(land - dir * 70, land, q); pl.y = GROUND - Math.sin(q * Math.PI) * 58; }
        else if (t <= 110) { const q = (t - 92) / 18; pl.x = clamp(land + dir * 26 * q, 14, W - 14); pl.y = GROUND - Math.sin(q * Math.PI) * 26; }
        else pl.y = GROUND;
        pl.x = clamp(pl.x, 14, W - 14);
        h.rot = dir * t * 0.34;
        if (t === 40) { emit('slap'); emit('boom'); quake(14); crush(16, pl.x - dir * 30); if (G.state !== 'play') return false; }
        if (t === 64) { emit('thud'); dust(pl.x); add({ k: 'stamp', text: '1 BOUNCE', x: pl.x, y: GROUND - 74, update: (s) => s.t < 46 }); }
        if (t === 92) { emit('thud'); dust(pl.x); add({ k: 'stamp', text: '2 BOUNCE', x: pl.x, y: GROUND - 56, update: (s) => s.t < 46 }); }
        return t < 112;
      });
      void m; void b;
    }

    // ---------- 모아베기 ----------
    const charge = {
      start(b) { go('walk', 40); b.forcePose = 'normal'; },
      step(b) {
        const m = G.wx, d = m.data, p = G.player;
        switch (m.state) {
          case 'walk': {
            const side = p.x < W / 2 ? 1 : -1;
            const there = walkBoss(b, clamp(p.x + side * 170, 60, W - 60), 4.6);
            if (there || m.st <= 0) { d.dir = toPlayer(b); d.lvl = 0; go('wind', 160); bubble('boss', 'ㅋㅋㅋ 이걸로도 니가 살아남을 수 있을 거라 생각해?', 100); }
            break;
          }
          case 'wind': {
            const t = 160 - m.st;
            if (!d.lock) d.dir = toPlayer(b);
            b.dir = d.dir; b.forcePose = 'windup';
            if (t === 36) { d.lvl = 1; shout('모으기!', 24, '#ffe45c', { x: b.x, y: 190 }); emit('focus'); }
            if (t === 80) { d.lvl = 2; shout('더 모으기!!', 36, '#ff9d2e', { x: 320, y: 150, shove: true }); emit('focus'); emit('tell'); quake(8); }
            if (t === 120) { d.lvl = 3; shout('진짜 마지막!!!', 62, '#fff', { y: 130, edge: '#ff3b3b', life: 46 }); emit('cymbal'); quake(14); }
            if (t === 144) { d.lock = true; emit('tell'); shout('!', 76, '#ff3b3b', { x: clamp(b.x + d.dir * 40, 30, 610), y: 190, life: 26 }); }
            sword(-2.55 - (d.lvl || 0) * 0.12, -10, -36, { len: 3, glow: d.lvl === 3 ? '#fff' : d.lvl === 2 ? '#ff9d2e' : d.lvl === 1 ? '#ffe45c' : null, bolt: d.lvl >= 2 });
            if (m.st <= 0) { d.lock = true; emit('dash'); d.low = {}; go('roll', 18); }
            break;
          }
          case 'roll': {   // 앞으로 한 바퀴 구르며 낮게 베기
            b.x = clamp(b.x + d.dir * 5, 30, W - 30); b.dir = d.dir; b.forcePose = 'squat';
            b.rot = d.dir * k() * Math.PI * 2;
            sword(k() * Math.PI * 2, 0, -22, { len: 3 });
            danger(d.low, front(b.x, d.dir, -10, 66, 24), 12, b.x);
            if (G.state !== 'play') return;
            if (m.st <= 0) { b.rot = 0; go('raise', 12); }
            break;
          }
          case 'raise':
            b.forcePose = 'windup'; b.dir = d.dir; sword(-1.7, 4, -38, { len: 3, glow: '#fff' });
            if (m.st <= 0) {
              const behind = Math.sign(p.x - b.x) === -d.dir && Math.abs(p.x - b.x) > 12;
              const x = impact(b, d.dir);
              d.hit = {};
              if (!behind && overlap(body(), front(b.x, d.dir, 0, 190, 74))) heavy(24, b.x);
              if (G.state !== 'play') return;
              shockwave(x + d.dir * 40, d.dir, 12);
              if (behind) { go('stuck', 210); bubble('boss', '어? 어어? 잠깐, 안 빠져!', 70); }
              else go('slammed', 46);
            }
            break;
          case 'slammed':
            b.forcePose = 'swing'; b.dir = d.dir; sword(0.2, 16, -24, { len: 3 });
            if (m.st <= 0) done(44);
            break;
          case 'stuck': {   // 대검이 깊이 박힘: 낑낑
            const tug = Math.floor(m.st / 14) % 2;
            b.forcePose = tug ? 'swing' : 'hurt'; b.dir = d.dir; b.y = GROUND - tug * 3;
            sword(0.3, 16, -24, { len: 3, stuck: 1 });
            if (m.st % 40 === 20) num(b.x, GROUND - 76, '낑…', '#fff', 26);
            if (struck('blade', front(b.x, d.dir, 24, 156, 44))) {
              b.y = GROUND; emit('bonk'); emit('boom'); quake(14);
              shout('푹!', 52, '#fff', { x: clamp(b.x + d.dir * 90, 60, 580), y: 236, edge: '#ff9d2e' });
              smack(0.08);
              bubble('boss', '아니 야! 그걸 왜 더 박아!', 80);
              go('float', 110);
              return;
            }
            if (m.st <= 0) { emit('pad'); go('slammed', 30); }
            break;
          }
          case 'float': {   // 손잡이에 매달려 붕
            const q = Math.min(1, k() * 1.25);
            b.y = GROUND - Math.sin(Math.PI * q) * 96; b.rot = -d.dir * Math.sin(Math.PI * q) * 0.5; b.forcePose = 'hurt'; b.dir = d.dir;
            sword(0.55, 14, -20, { len: 3, stuck: 2, pin: true });
            if (m.st <= 0) { b.y = GROUND; b.rot = 0; done(40); }
            break;
          }
        }
      },
    };

    // ---------- 집중 모드 ----------
    const focus = {
      start() { const m = G.wx; go('goggle', 66); m.reticle = { on: 'rag', t: 0 }; emit('lock'); },
      step(b) {
        const m = G.wx, d = m.data, p = G.player;
        if (m.reticle) m.reticle.t++;
        const scan = () => { if (p.dash === 0) d.last = { x: p.x, y: p.y, facing: p.facing }; };
        switch (m.state) {
          case 'goggle':
            b.forcePose = 'focus'; b.dir = toPlayer(b); b.y = GROUND;
            m.dim = Math.min(1, m.dim + 0.04);
            if (m.st === 50) bubble('boss', '어디 보자아… 아! 거기 아프지? ㅋㅋㅋ', 80);
            sword(1.2, 14, -34, { len: 1 });
            if (m.st <= 0) { d.n = 0; go('close', 60); }
            break;
          case 'close': {
            const spot = clamp(p.x - toPlayer(b) * 52, 30, W - 30);
            const there = walkBoss(b, spot, 4.6);
            b.forcePose = 'focus'; sword(0.9, 14, -30, { len: 1 });
            if (there || m.st <= 0) { d.dir = toPlayer(b); d.hit = {}; go('slash', 32); }
            break;
          }
          case 'slash': {   // 짧게 접은 대검: 치켜들고(20) 휘두르기(12)
            b.forcePose = m.st > 12 ? 'windup' : 'swing'; b.dir = d.dir;
            if (m.st > 12) sword(-2.1, 0, -38, { len: 1, glow: m.st < 22 ? '#ff5c5c' : null });
            else {
              sword(lerp(-1.6, 0.6, (12 - m.st) / 12), 12, -32, { len: 1, arc: true });
              if (m.st === 11) { emit('swipe'); b.x = clamp(b.x + d.dir * 16, 30, W - 30); }
              if (m.st > 4 && danger(d.hit, front(b.x, d.dir, -6, 74, 60), 9, b.x) && !m.wound) {
                m.wound = true; shout('약점 발견!', 38, '#ff3b3b', { x: p.x, y: 170 }); emit('focus'); burst(p.x, p.y - 20, 40, '#ff3b3b');
              }
            }
            if (G.state !== 'play') return;
            if (m.st <= 0) { if (++d.n < 2) go('close', 30); else { go('aim', 52); shout('상처 후벼파기!', 30, '#ff6b6b', { y: 130 }); emit('tell'); d.tx = p.x; d.dir = toPlayer(b); } }
            break;
          }
          case 'aim':
            if (m.st > 14) { d.tx = p.x; d.dir = toPlayer(b); }
            b.forcePose = 'focus'; b.dir = d.dir; b.y = GROUND;
            sword(0.05, 8, -28, { len: 2, glow: m.st < 16 ? '#ff5c5c' : null });
            scan();
            // 돌진 직전에 딱 맞춰 대시: 상처 표시가 잔상에 남음
            if (p.dash > 0 && m.st <= 18 && !d.ghost && d.last) { d.ghost = d.last; m.reticle = { on: 'ghost', t: 20, x: d.ghost.x, y: d.ghost.y }; }
            if (m.st <= 0) { emit('dash'); d.t = 0; go('push', 90); }
            break;
          case 'push': {
            d.t++; scan();
            if (p.dash > 0 && d.t <= 7 && !d.ghost && d.last) { d.ghost = d.last; m.reticle = { on: 'ghost', t: 20, x: d.ghost.x, y: d.ghost.y }; }
            b.x = clamp(b.x + d.dir * 11, 34, W - 34); b.dir = d.dir; b.forcePose = 'lunge';
            sword(0, 14, -28, { len: 2 });
            add({ k: 'after', x: b.x, y: b.y, dir: d.dir, pose: 'lunge', update: (a) => a.t < 12 });
            const wall = d.dir > 0 ? b.x >= W - 34 : b.x <= 34;
            if (!d.ghost && !m.held && p.dash === 0 && p.invuln === 0 && overlap(body(), front(b.x, d.dir, -4, 54, 46))) {
              hold('pin', 150, (pl) => { pl.x = clamp(b.x + d.dir * 30, 16, W - 16); pl.y = GROUND - 6; return true; });
              d.pin = true; emit('slap'); quake(8);
            }
            if (wall || m.st <= 0) {
              if (d.ghost) {
                quake(20); emit('boom'); emit('glass'); m.crack = { side: d.dir, t: 100 };
                m.reticle = { on: 'back', t: 20 }; d.ghost = null;
                bubble('boss', '어? 잠깐만. 그거 내 기술인데?', 90);
                go('crashed', 220);
              } else if (d.pin) { d.hits = 0; d.sum = 0; emit('rewind'); go('drill', 78); }
              else { emit('thud'); quake(8); go('skid', 40); }
            }
            break;
          }
          case 'drill': {   // 칼날을 드르르륵
            b.forcePose = 'swing'; b.dir = d.dir; b.x = d.dir > 0 ? W - 58 : 58;
            sword(Math.sin(m.st) * 0.05, 14, -28, { len: 2, drill: true, open: m.st < 14 });
            quake(4);
            if (m.st % 4 === 0 && m.st > 14) { const n = 3 + Math.floor(rng() * 5); d.sum += n; emit('click'); add({ k: 'small', x: p.x + (rng() - 0.5) * 34, y: p.y - 30 - rng() * 30, text: '-' + n, update: (s) => s.t < 26 }); }
            if (m.st === 14) { emit('clank'); }
            if (m.st <= 0) {
              m.objs = m.objs.filter((o) => o.k !== 'small');
              quake(24); stop(10); m.bw = 10; emit('boom'); m.crack = { side: d.dir, t: 110 };
              crush(22, b.x); if (G.state !== 'play') return;
              shout(String(d.sum * 100 + 37), 66, '#ffd45e', { x: clamp(p.x, 100, 540), y: 180, edge: '#c01f1f' });
              release(-d.dir * 6, -6);
              d.pin = false; go('skid', 44);
            }
            break;
          }
          case 'skid':
            b.forcePose = 'normal'; sword(0.8, 14, -28, { len: 2 });
            m.dim = Math.max(0, m.dim - 0.05);
            if (m.st <= 0) done(40);
            break;
          case 'crashed': {   // 등의 조준선을 보려고 빙글빙글
            m.dim = Math.max(0, m.dim - 0.05);
            if (m.st % 16 === 0) b.dir = -b.dir;
            b.forcePose = 'look'; b.y = GROUND;
            if (struck('back', box(b.x, b.y - 30, 52, 60), true)) {
              m.reticle = null; stop(8); quake(16); emit('glass'); emit('boom');
              shout('상처 파괴!', 46, '#fff', { x: clamp(b.x, 120, 520), y: 170, edge: '#ff3b3b' });
              for (let i = 0; i < 12; i++) add({ k: 'shard', x: b.x, y: b.y - 34, vx: (rng() - 0.5) * 8, vy: -2 - rng() * 6, c: '#8a5a3a' });
              smack(0.1);
              go('broke', 70);
              return;
            }
            if (m.st <= 0) { m.reticle = null; done(30); }
            break;
          }
          case 'broke':
            b.forcePose = 'sit';
            if (m.st <= 0) done(30);
            break;
        }
      },
    };

    // ---------- 상쇄 ----------
    // 추랑이의 올려치기에 맞춰 휘두른 망치: 역상쇄
    function reversed(b, dir) {
      const sb = swingBox();
      return !!sb && overlap(sb, box(b.x + dir * 24, b.y - 40, 108, 90));
    }
    // 역상쇄 연출: 흑백 → 불꽃 → 대검이 하늘로
    function clash(b, dir) {
      const m = G.wx, p = G.player;
      m.bw = 40; m.hush = true; stop(16); quake(8); emit('clang');
      p.invuln = Math.max(p.invuln, 90);
      add({ k: 'glint', x: (p.x + b.x) / 2, y: GROUND - 40, update: (g) => g.t < 40 });
      b.forcePose = 'hurt'; b.x = clamp(b.x - dir * 30, 30, W - 30); b.y = GROUND;
    }
    // 상쇄를 당한 라그: 위로 날아가 배드민턴
    function parried(b) {
      const m = G.wx, dir = Math.sign(G.player.x - b.x) || 1;
      m.hush = true; m.white = 20; m.bubble = null; emit('clang');
      shout('상쇄', 72, '#2b2140', { y: 150, split: true, life: 58 });
      launched(b, dir);
    }
    const counter = {
      start() { go('walk', 36); },
      hit(b, dmg) {
        const m = G.wx, d = m.data;
        if (m.state === 'beckon') { d.parry = true; return 0; }
        if (m.state === 'rush' || m.state === 'up') return 0;   // 맞대결은 단계에서 판정
        return dmg;
      },
      step(b) {
        const m = G.wx, d = m.data, p = G.player;
        switch (m.state) {
          case 'walk': {
            const side = p.x < W / 2 ? 1 : -1;
            const there = walkBoss(b, clamp(p.x + side * 140, 70, W - 70), 4.4);
            if (there || m.st <= 0) { d.light = 0; go('beckon', 170); bubble('boss', '쳐 봐 ㅋㅋㅋ 한 대만 쳐 봐. 진짜 가만히 있을게.', 110); }
            break;
          }
          case 'beckon':
            b.forcePose = 'beckon'; b.dir = toPlayer(b); b.y = GROUND;
            d.light = Math.min(1, (170 - m.st) / 150);
            sword(-1.05, 2, -30, { len: 3, light: d.light });
            if (d.parry) { d.parry = false; b.forcePose = 'swing'; parried(b); go('swat', 130); return; }
            if (d.light >= 1 && m.st <= 20) { d.dir = toPlayer(b); emit('tell'); shout('!', 70, '#fff', { x: b.x, y: 200, life: 16 }); d.from = b.x; go('rush', 16); }
            break;
          case 'rush': {
            const to = clamp(p.x - d.dir * 46, 30, W - 30);
            b.x += (to - b.x) * Math.min(1, 1 / Math.max(1, m.st + 1) * 1.6); b.dir = d.dir; b.forcePose = 'lunge';
            sword(0.5, 10, -24, { len: 3, light: 1 });
            if (reversed(b, d.dir)) { clash(b, d.dir); go('clash', 90); return; }
            if (m.st <= 0) { d.hit = {}; emit('swipe'); go('up', 12); }
            break;
          }
          case 'up':
            b.forcePose = 'cheer'; b.dir = d.dir;
            sword(lerp(0.6, -1.9, k()), 10, -34, { len: 3, arc: true });
            if (reversed(b, d.dir)) { clash(b, d.dir); go('clash', 90); return; }
            if (!d.hit.done && !m.held && p.dash === 0 && p.invuln === 0 && overlap(body(), front(b.x, d.dir, -10, 90, 96))) { d.hit.done = true; launched(b, d.dir); go('swat', 130); return; }
            if (m.st <= 0) go('miss', 36);
            break;
          case 'swat': {   // 뛰어올라 대검의 넓은 면으로 후려침
            const t = 130 - m.st;
            b.forcePose = t < 46 ? 'windup' : 'normal';
            b.y = GROUND - (t > 16 && t < 56 ? Math.sin((t - 16) / 40 * Math.PI) * 120 : 0);
            if (m.held) b.x += (clamp(p.x - (Math.sign(p.x - b.x) || 1) * 40, 30, W - 30) - b.x) * (t < 40 ? 0.14 : 0);
            b.dir = toPlayer(b);
            sword(t < 38 ? -2.3 : t < 46 ? 0.5 : -1.2, 6, -34, { len: 3, flat: true, arc: t >= 38 && t < 46 });
            if (t === 20) m.hush = false;
            if (m.st <= 0) { b.y = GROUND; done(46); }
            break;
          }
          case 'miss':
            b.forcePose = 'swing'; sword(-1.9, 8, -34, { len: 3 });
            if (m.st <= 0) done(36);
            break;
          case 'clash': {
            const t = 90 - m.st;
            b.forcePose = t < 46 ? 'hurt' : 'cheer';
            if (t === 26) { shout('역상쇄!!', 56, '#ffe45c', { x: 320, y: 140, fly: { x: b.x, y: GROUND - 40 } }); emit('boom'); }
            if (t === 46) { emit('swing', { heavy: true }); add({ k: 'spinsword', x: b.x, y: b.y - 40, vx: 0.6, vy: -13, spin: 0, update: (s) => { s.x += s.vx; s.y += s.vy; s.vy += 0.1; s.spin += 0.55; return s.y > -90 && s.t < 80; } }); m.data.gone = true; }
            if (t === 58) bubble('boss', '아니… 내 무기가…', 66);
            if (!d.gone) sword(-1.9, 8, -34, { len: 3 }); else sword(0, 0, 0, { hide: true });
            if (m.st <= 0) { m.hush = false; go('drop', 34); }
            break;
          }
          case 'drop': {   // 머리에 콩
            b.forcePose = 'cheer'; sword(0, 0, 0, { hide: true });
            if (m.st === 33) add({ k: 'fallsword', x: b.x, y: -80, vy: 6, update: (s) => { s.y += s.vy; s.vy += 0.5; return s.y < b.y - 66; } });
            if (m.st <= 0) {
              m.objs = m.objs.filter((o) => o.k !== 'fallsword' && o.k !== 'spinsword');
              emit('bonk'); quake(8); num(b.x, b.y - 80, '1', '#fff', 40);
              if (b.p2) { ctx.openUp('seam', 230); return; }
              smack(0.08); go('open', 220);
            }
            break;
          }
          case 'open':
            b.forcePose = 'sit'; sword(-0.1, 26, -6, { len: 3 });
            if (m.st % 50 === 0) num(b.x, GROUND - 74, '…', '#fff', 30);
            if (m.st <= 0) done(36);
            break;
        }
      },
    };

    // ---------- 섬광구슬 ----------
    // 두 번 깜빡이고 세 번째에 터짐. 그 전에 치면 주인 코앞으로 되돌아감.
    function flashOrb(x, y, tx, onBack, onBoom) {
      return add({
        k: 'orb', x, y, vx: (tx - x) / 40, vy: -7.2, back: false, update: (o) => {
          const b = boss();
          if (!b) return false;
          if (o.back) {
            const gx = b.x, gy = b.y - 40;
            o.x += (gx - o.x) * 0.34; o.y += (gy - o.y) * 0.34;
            if (Math.abs(o.x - gx) < 14 && Math.abs(o.y - gy) < 14) { G.wx.white = 16; emit('fizz'); burst(gx, gy, 80, '#fff'); onBack(o); return false; }
            return true;
          }
          if (o.y < GROUND - 20 || o.vy < 0) { o.x = clamp(o.x + o.vx, 14, W - 14); o.y = Math.min(GROUND - 20, o.y + o.vy); o.vy += 0.36; }
          if (o.t === 26 || o.t === 46) { o.blink = 8; emit('tell'); }
          if (o.blink > 0) o.blink--;
          if (struck('orb', box(o.x, o.y, 26, 26))) { o.back = true; emit('clang'); return true; }
          if (o.t >= 66) {
            const p = G.player, facing = Math.abs(o.x - p.x) < 12 || Math.sign(o.x - p.x) === p.facing;
            emit('fizz'); G.wx.white = facing ? 34 : 7;
            if (facing && !G.wx.held) { G.wx.confuse = 110; shout('조작 방향이 뒤집혔다!', 22, '#fff27a', { y: 92, life: 100 }); }
            if (onBoom) onBoom(o, facing);
            return false;
          }
          return true;
        },
      });
    }

    // ---------- 포획 작전 ----------
    function netRag(b) {
      const m = G.wx, d = m.data, p = G.player, x = d.trap.x, wall = x < W / 2 ? W - 20 : 20;
      d.trap.sprung = true;
      emit('crumple'); quake(10);
      hold('net', 150, (pl, h) => {
        if (h.t <= 96) { pl.x = lerp(pl.x, x, 0.3); pl.y = lerp(pl.y, GROUND - 66, 0.2); h.rot = Math.PI + Math.sin(h.t / 9) * 0.2; }
        else if (h.t <= 116) { const q = (h.t - 96) / 20; pl.x = lerp(x, x - Math.sign(wall - x) * 70, q); h.stretch = q; h.rot = Math.PI; }
        else if (h.t <= 134) { const q = (h.t - 116) / 18; pl.x = lerp(x - Math.sign(wall - x) * 70, wall, q * q); pl.y = GROUND - 66 + q * 20; h.rot = h.t * 0.6; h.stretch = 0; h.free = true; }
        if (h.t === 134) {
          emit('boom'); emit('slap'); m.crack = { side: wall > W / 2 ? 1 : -1, t: 90 }; quake(18);
          crush(20, wall); if (G.state !== 'play') return false;
          shout('포획 성공!', 50, '#fff', { y: 140, rainbow: true });
          emit('cheer');
          return false;
        }
        pl.x = clamp(pl.x, 16, W - 16);
        return true;
      });
      d.side = x > b.x ? 1 : -1;
      bubble('boss', '포획 완료~! 이제 패면 되겠다 ㅋㅋㅋ', 90);
      go('reel', 160);
    }
    const trap = {
      start(b) {
        const m = G.wx, p = G.player;
        const dir = p.x < W / 2 ? -1 : 1;
        let tx = clamp(p.x + dir * 90, 44, W - 44);
        if (Math.abs(tx - p.x) < 44) tx = clamp(p.x - dir * 90, 44, W - 44);
        const d = m.data;
        d.dir = Math.sign(tx - p.x) || dir; d.trap = { x: tx, grass: false, sign: false, sprung: false };
        d.placing = false;
        go('run', 70);
        bubble('boss', '이건 어때! 이번엔 머리 좀 썼다?', 90);
        void b;
      },
      step(b) {
        const m = G.wx, d = m.data, p = G.player;
        // 덫은 밟으면 언제든 걸립니다.
        const armed = d.trap && d.trap.grass && !d.trap.sprung;
        if (armed && !m.held && p.onGround && p.dash === 0 && Math.abs(p.x - d.trap.x) < 20 && m.state !== 'run' && m.state !== 'set') { netRag(b); return; }
        const away = clamp(p.x - d.dir * 190, 40, W - 40);
        switch (m.state) {
          case 'run': {
            const there = walkBoss(b, d.trap.x, 5.4);
            sword(-2.2, -8, -32, { len: 2 });
            if (there || m.st <= 0) { b.x = d.trap.x; d.placing = true; go('set', 62); }
            break;
          }
          case 'set':
            b.forcePose = 'squat'; b.dir = -d.dir; sword(-0.15, -26, -4, { len: 2 });
            if (m.st === 40) emit('click');
            if (m.st === 26) { d.trap.grass = true; emit('pad'); }
            if (m.st === 12) { d.trap.sign = true; emit('click'); }
            if (m.st <= 0) { go('hop', 44); d.from = b.x; }
            break;
          case 'hop': {   // 라그 반대편으로 폴짝
            b.x = lerp(d.from, away, k()); b.y = GROUND - Math.sin(Math.PI * k()) * 120; b.forcePose = 'cheer'; b.dir = toPlayer(b);
            sword(-2.2, -8, -32, { len: 2 });
            if (m.st <= 0) {
              b.y = GROUND; emit('thud'); go('flash', 80);
              d.orb = flashOrb(b.x + d.dir * 20, b.y - 50, clamp(p.x - d.dir * 30, 30, W - 30), () => { d.blind = true; shout('되받아침!', 30, '#aef7e6', { x: b.x, y: 190 }); });
              emit('swing');
            }
            break;
          }
          case 'flash': {
            b.forcePose = d.blind ? 'hurt' : 'beckon'; b.dir = d.dir; sword(-2.3, -6, -34, { len: 3 });
            if (m.st <= 0 && !m.objs.some((o) => o.k === 'orb' && !o.dead)) { go('ready', 30); emit('tell'); shout(d.blind ? '안 보여도 간다!' : '밀어붙이기!', 24, '#ffd45e', { x: b.x, y: 184 }); }
            break;
          }
          case 'ready':
            b.forcePose = 'squat'; b.dir = d.dir; sword(0.02, 12, -22, { len: 3, flat: true });
            if (m.st <= 0) { emit('dash'); d.hit = {}; go('push', 150); }
            break;
          case 'push': {
            b.x += d.dir * (d.blind ? 4.6 : 3.8); b.dir = d.dir; b.forcePose = 'lunge';
            sword(0.02, 14, -22, { len: 3, flat: true });
            if (m.t % 6 === 0) dust(b.x - d.dir * 20);
            const tip = b.x + d.dir * 60;
            // 눕힌 대검이 라그를 앞으로 밀어냄(뛰어넘거나 대시로 빠져나감)
            if (!m.held && p.dash === 0 && p.y > GROUND - 40 && (tip - p.x) * d.dir > -4 && (p.x - b.x) * d.dir > -16) p.x = clamp(tip + d.dir * 6, 12, W - 12);
            if (d.blind && !d.trap.sprung && Math.abs(b.x - d.trap.x) < 16) {   // 자기 덫
              d.trap.sprung = true; emit('crumple'); quake(12);
              d.hits = 0; d.amp = 36; d.ph = 0;
              shout('포획 성공!', 50, '#fff', { y: 140, rainbow: true }); emit('cheer');
              bubble('boss', '야!!! 이거 풀어! 설치한 사람이 나야!', 110);
              go('hang', 420);
              return;
            }
            const stopAt = d.blind ? (d.dir > 0 ? b.x >= W - 30 : b.x <= 30) : (d.trap.x - b.x) * d.dir <= 52;
            if (stopAt || m.st <= 0) { b.x = clamp(b.x, 30, W - 30); go('rest', 46); if (d.blind) { emit('boom'); quake(10); } }
            break;
          }
          case 'rest':
            b.forcePose = d.blind ? 'hurt' : 'pant'; sword(0.3, 16, -22, { len: 3 });
            if (m.st <= 0) done(40);
            break;
          case 'reel': {
            const t = 160 - m.st;
            const side = d.side || 1;
            if (t < 80) { walkBoss(b, clamp(d.trap.x - side * 52, 30, W - 30), 4); sword(-2.2, -8, -32, { len: 2 }); }
            else { b.forcePose = t < 110 ? 'windup' : 'swing'; b.dir = side; sword(t < 112 ? -2.5 : 0.4, 4, -34, { len: 2, flat: true, arc: t >= 112 && t < 120 }); }
            if (t === 114) { emit('pad'); emit('swing', { heavy: true }); }
            if (m.st <= 0) done(40);
            break;
          }
          case 'hang': {   // 감자 한 알처럼 거꾸로 매달림
            d.ph += 0.075;
            const ax = clamp(d.trap.x, 80, W - 80);
            b.x = ax + Math.sin(d.ph) * d.amp; b.y = GROUND - 62 + Math.abs(Math.sin(d.ph)) * -12; b.rot = Math.PI + Math.sin(d.ph) * 0.4; b.forcePose = 'hurt';
            sword(0, 0, 0, { hide: true });
            if (struck('swing' + d.hits, bossBox(b), true)) {
              d.hits++; d.amp = Math.min(150, d.amp + 30); emit('bonk'); quake(6);
              num(b.x, b.y - 80, ['휘청', '휘이청', '휘이이청', '끊어진다!'][Math.min(3, d.hits - 1)], '#fff2a8', 34);
            }
            if (d.hits >= 4 || m.st <= 0) {
              if (d.hits >= 2) { d.from = b.x; emit('swing', { heavy: true }); go('toboard', 30); }
              else { b.rot = 0; b.y = GROUND; emit('thud'); go('rest', 40); }
            }
            break;
          }
          case 'toboard': {   // 그물이 끊어져 게시판에 박힘
            b.x = lerp(d.from, 320, k()); b.y = lerp(GROUND - 70, GROUND - 30, k()); b.rot += 0.5; b.forcePose = 'hurt';
            sword(0, 0, 0, { hide: true });
            if (m.st <= 0) {
              b.rot = 0.2; emit('boom'); emit('slap'); quake(20); burst(320, GROUND - 60, 90);
              if (b.p2) { b.y = GROUND; b.rot = 0; ctx.openUp('saddle', 220); return; }
              smack(0.1); go('stick', 80);
            }
            break;
          }
          case 'stick':
            b.forcePose = 'flop'; b.y = GROUND - 30; b.x = 320; sword(0, 0, 0, { hide: true });
            if (m.st <= 0) { b.y = GROUND; b.rot = 0; done(34); }
            break;
        }
      },
    };

    // ---------- 고기와 뚱발이 ----------
    const GRILL_X = (b) => clamp(b.x + b.dir * 46, 30, W - 30);
    function mount(x, y, frame, dir) { G.wx.data.mount = { x, y, frame, dir }; }
    function warn(low, side) { add({ k: 'warn', low, side, update: (w) => w.t < 40 }); emit('tell'); }
    const ride = {
      start(b) {
        const m = G.wx;
        go('walk', 40);
        bubble('boss', '잠깐만. 나 스태미나 좀 채우고.', 90);
        m.data.hits = 0;
        void b;
      },
      step(b) {
        const m = G.wx, d = m.data, p = G.player;
        const off = (side) => (side > 0 ? -90 : W + 90);
        switch (m.state) {
          case 'walk': {
            const there = walkBoss(b, p.x < W / 2 ? 460 : 180, 5);
            if (there || m.st <= 0) { b.dir = toPlayer(b); m.song = 'bbq'; m.gauge = { v: 0, shown: 0 }; go('grill', 214); }
            break;
          }
          case 'grill': {
            b.forcePose = 'grill'; b.y = GROUND; sword(2.9, -22, -30, { len: 1 });
            const g = m.gauge;
            g.v += 0.7 / 200; g.shown += (g.v - g.shown) * 0.3;
            if (m.st % 22 === 0) emit('sizzle');
            if (struck('grill' + d.hits, box(GRILL_X(b), GROUND - 20, 40, 40))) {
              d.hits++; g.v = Math.min(1, g.v + 0.24); emit('fizz'); burst(GRILL_X(b), GROUND - 30, 34, '#ff9d2e');
              num(GRILL_X(b), GROUND - 58, '화르륵!', '#ff9d2e', 34);
            }
            if (m.st <= 0) {
              d.burnt = g.v > 0.82; d.gx = GRILL_X(b);
              if (d.burnt) { shout('숯덩이입니다', 50, '#d8d8d8', { y: 140, edge: '#111', solemn: true, life: 90 }); emit('rage', { kind: b.kind }); bubble('boss', '…어?', 70); }
              else { shout('아주 잘 익었어요!', 42, '#ffd45e', { y: 140, edge: '#8a4b00', life: 80 }); emit('cheer'); m.stamina = 1; }
              go('lift', 80);
            }
            break;
          }
          case 'lift':
            b.forcePose = d.burnt ? 'sit' : 'cheer'; d.lift = true; sword(2.9, -22, -30, { len: 1 });
            if (m.stamina) m.stamina = Math.min(2, m.stamina + 0.04);
            if (m.st <= 0) { d.lift = false; m.gauge = null; m.song = null; d.side = b.x < W / 2 ? 1 : -1; go('come', 56); quake(30); emit('boom'); }
            break;
          case 'come': {   // 뚱발이가 달려옴
            const mx = lerp(off(d.side), b.x - d.side * 4, k());
            mount(mx, GROUND, 1 + Math.floor(m.t / 5) % 2 + 0, d.side);
            b.forcePose = 'cheer';
            if (m.t % 8 === 0) { quake(5); dust(mx - 20); }
            if (m.st <= 0) { bubble('boss', '달려어어어!', 60); emit('pad'); m.speed = { v: 0, broken: false }; go('off', 30); d.from = b.x; }
            break;
          }
          case 'off': {   // 화면 밖으로 달려 나감
            const x = lerp(d.from, d.side > 0 ? W + 90 : -90, k() * k());
            mount(x, GROUND, 1 + Math.floor(m.t / 4) % 2, d.side);
            b.x = x; b.y = GROUND - 40; b.dir = d.side; b.forcePose = 'ride';
            sword(2.8, -10, -26, { len: 3 });
            if (m.st <= 0) { d.pass = 1; d.side = -d.side; warn(true, d.side); go('warn', 40); }
            break;
          }
          case 'warn':
            b.x = off(d.side); sword(0, 0, 0, { hide: true }); d.mount = null; b.y = GROUND;
            m.speed.v = Math.max(0, m.speed.v - 0.03);
            if (m.st <= 0) { d.hit = {}; d.sweep = {}; go(d.pass === 3 ? 'pass3' : 'pass', d.pass === 3 ? 96 : 100); emit('dash'); }
            break;
          case 'pass': {   // 1: 바닥을 긁는 낮은 베기(점프) · 2: 뛰어올라 휘두르기(바닥에 붙기)
            const speed = 8.6, x = off(d.side) + d.side * speed * (100 - m.st);
            const jump = d.pass === 2 && x > 40 && x < W - 40 ? Math.sin((x - 40) / (W - 80) * Math.PI) : 0;
            const up = jump > 0 ? Math.min(1, jump * 2.4) : 0;
            mount(x, GROUND - up * 74, up > 0.2 ? 4 : 1 + Math.floor(m.t / 3) % 2, d.side);
            b.x = x; b.y = GROUND - 40 - up * 74; b.dir = d.side; b.forcePose = 'ride';
            if (d.pass === 1) sword(0.52, 16, -18, { len: 3, scrape: true });
            else sword(0.0, 18, -22, { len: 3, arc: true });
            m.speed.v = Math.min(0.8, m.speed.v + 0.05);
            add({ k: 'after', x: b.x, y: b.y, dir: d.side, pose: 'ride', mount: { y: GROUND - up * 74 }, update: (a) => a.t < 12 });
            if (d.pass === 1) danger(d.hit, front(x, d.side, -30, 96, 22), 14, x);
            else if (up > 0.6) danger(d.hit, front(x, d.side, -54, 96, 62, 46), 14, x);
            if (G.state !== 'play') return;
            if (m.st <= 0) {
              if (d.pass === 1 && d.burnt) { d.tx = p.x < W / 2 ? 470 : 170; bubble('boss', '으아아악 뒤로 간다!', 50); emit('swing'); go('tumble', 50); return; }
              d.pass++; d.side = -d.side;
              if (d.pass === 2) warn(false, d.side);
              else { emit('tell'); warn(true, d.side); }
              go('warn', 42);
            }
            break;
          }
          case 'pass3': {   // 추랑이는 뛰어내려 찍고, 뚱발이는 바닥을 쓸고
            const t = 96 - m.st;
            if (t === 0 || d.mark === undefined) d.mark = clamp(p.x, 50, W - 50);
            const mx = d.mark - d.side * 9.4 * (50 - t);
            mount(mx, GROUND, 1 + Math.floor(m.t / 3) % 2, d.side);
            if (t < 42) { b.x = lerp(off(d.side), d.mark, t / 42); b.y = GROUND - 40 - Math.sin(t / 42 * Math.PI / 1.4) * 150; b.forcePose = 'windup'; sword(-1.9, 4, -34, { len: 3, glow: '#ffe45c' }); }
            else { b.x = d.mark; b.y = GROUND; b.forcePose = 'swing'; sword(1.0, 14, -30, { len: 3 }); }
            if (t === 42) {
              b.x = d.mark; impact(b, d.side, { reach: 0 }); m.speed.v = 1.25; m.speed.broken = true; emit('clank');
              if (overlap(body(), front(d.mark, 1, -44, 44, 120))) heavy(20, d.mark);
              if (G.state !== 'play') return;
            }
            add({ k: 'after', x: mx, y: GROUND, dir: d.side, mount: { y: GROUND }, only: true, update: (a) => a.t < 12 });
            if (t > 34 && t < 76) danger(d.sweep, front(mx, d.side, -34, 40, 30), 12, mx);
            if (G.state !== 'play') return;
            if (m.st <= 0) { d.mount = null; go('rest', 60); }
            break;
          }
          case 'rest':
            b.forcePose = 'pant'; b.y = GROUND; b.dir = toPlayer(b); sword(1.4, 20, -40, { len: 3 });
            if (m.speed) m.speed.v = Math.max(0, m.speed.v - 0.02);
            if (m.st <= 0) done(40);
            break;
          case 'tumble': {   // 숯덩이를 먹은 탓: 뒤로 굴러떨어짐
            const from = d.side > 0 ? W - 20 : 20;
            b.x = lerp(from, d.tx, k()); b.y = GROUND - Math.abs(Math.sin(k() * Math.PI * 2)) * 60 * (1 - k()); b.rot = -d.side * k() * Math.PI * 4; b.forcePose = 'hurt';
            sword(0, 0, 0, { hide: true }); d.mount = null; m.speed = null;
            if (m.st <= 0) { b.rot = 0; b.y = GROUND; emit('thud'); quake(8); d.n = 0; go('stomped', 250); }
            break;
          }
          case 'stomped': {   // 혼자 한 바퀴 돌아온 뚱발이가 꾹, 꾹
            const t = 250 - m.st;
            b.forcePose = t > 70 && t < 190 ? 'flop' : 'dead'; b.y = GROUND; sword(0.02, 30, -6, { len: 3 });
            const enter = d.tx < W / 2 ? W + 90 : -90, dir = d.tx < W / 2 ? -1 : 1;
            let mx = null, my = GROUND, fr = 1 + Math.floor(m.t / 5) % 2;
            if (t > 40 && t <= 80) mx = lerp(enter, b.x - dir * 40, (t - 40) / 40);
            else if (t > 80 && t <= 150) { mx = b.x - dir * 6; const c = (t - 80) % 35; my = GROUND - (c < 22 ? 30 : 4); fr = 5; if (c === 22) { d.n++; emit('squish'); quake(8); b.sq = 0.35; smack(0.04); num(b.x, GROUND - 70, '꾹', '#fff', 30); } }
            else if (t > 150 && t < 200) mx = lerp(b.x, dir > 0 ? W + 90 : -90, (t - 150) / 50);
            b.sq = Math.max(0, b.sq - 0.03);
            if (mx === null) d.mount = null; else mount(mx, my, fr, dir);
            if (m.st <= 0) { d.mount = null; b.sq = 0; done(34); }
            break;
          }
        }
      },
    };

    Object.assign(ctx, { heavy, impact, shockwave, launched, reversed, clash, parried, flashOrb, mount, warn, netRag });
    void ring; void moves; void startMove;
    return { charge, focus, counter, trap, ride };
  }

  if (typeof module !== 'undefined') module.exports = make;
  else root.WILDS_ACTS = make;
})(this);
