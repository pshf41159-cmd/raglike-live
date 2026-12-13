/* 마술사 추랑이: 비밀 공개, 2페이즈(지우기·타격 도둑·반으로 자르기·마지막 망토), 마지막 인사.
   2페이즈부터는 진짜 마술이지만 규칙은 그대로입니다: 사라진 것은 반드시 다시 나타납니다. */
(function (root) {
  'use strict';
  const factory = (c) => {
    const { G, rng, W, GROUND, lerp, clamp, emit, hurtPlayer, damageFoe, boss, fx, num, banner, say, quake, stop, body, overlap, box, hurtBox, add,
      struck, smack, go, hat, cine, jumpTo, breakAct } = c;
    const M = () => G.mg;
    const face = (b) => { b.dir = Math.sign(G.player.x - b.x) || -1; };
    const walk = (b, tx, v) => { b.x += clamp(tx - b.x, -v, v); };

    function card(x, y, tx, ty, frames, dmg) {
      return add({ k: 'card', x, y, vx: (tx - x) / frames, vy: (ty - y) / frames, r: 9, spin: 0, update(o) {
        o.x += o.vx; o.y += o.vy; o.spin += 0.4;
        if (hurtBox(box(o.x, o.y, 12, 16), dmg || 8, o.x - o.vx)) return false;
        return o.t < frames * 1.8 && o.y < GROUND + 10;
      } });
    }
    const volley = (b, n) => { const p = G.player; for (let i = 0; i < n; i++) card(b.x, b.y - 40, p.x + (i - (n - 1) / 2) * 56, p.y - 24, 30, 8); emit('swing', { heavy: false }); };
    function rain(x, wait, kind) {   // 위에서 떨어지는 물건(바닥에 그림자가 먼저)
      return add({ k: 'rain', what: kind, x, y: -40, vy: 0, wait, update(o) {
        if (o.t < o.wait) return true;
        o.vy = Math.min(12, o.vy + 0.7); o.y += o.vy;
        if (hurtBox(box(o.x, o.y, 40, 40), 11, o.x)) return false;
        if (o.y >= GROUND - 14) { quake(6); emit('boom'); fx({ type: 'dust', x: o.x, y: GROUND, t: 14, life: 14, big: true }); return false; }
        return true;
      } });
    }

    // ================= 비밀 공개 =================
    const SPOTS = [86, 202, 320, 438, 554];
    const KINDS = ['float', 'feet', 'paper', 'balloon'];
    const reveal = {
      keep: () => true,
      enter(b) { M().data = { card: { x: 320, y: 190 }, five: null, uses: {}, n: 0, cd: {} }; b.x = 480; go('odd', 9999); say('어라… 그 카드는…', '#ffe9a8', 70); banner('뒷면이 다른 카드가 하나 있다', '#e8dcff'); },
      step(b) {
        const m = M(), p = G.player, d = m.data;
        if (m.state === 'odd') {   // 추랑이가 그려진 카드
          b.forcePose = m.actT % 120 < 60 ? 'show' : null; face(b);
          if (m.actT % 90 === 0) volley(b, 3);
          if (d.card) { d.card.y = 190 + Math.sin(m.actT / 20) * 18; if (struck('oddcard', box(d.card.x, d.card.y, 34, 44))) { d.twin = { x: d.card.x, y: GROUND }; d.card = null; emit('boom'); say('너 누구야?!', '#fff', 60); go('quarrel', 150); } }
          return;
        }
        if (m.state === 'quarrel') {
          const t = m.len - m.st;
          b.forcePose = t < 100 ? 'throw' : 'bow'; b.x += (230 - b.x) * 0.06; b.dir = 1; d.twin.x += (410 - d.twin.x) * 0.06;
          if (t === 40) num(d.twin.x, GROUND - 90, '내가 진짜야!', '#fff', 50);
          if (t === 60) num(b.x, GROUND - 104, '아니 내가!', '#ffe9a8', 50);
          if (t === 116) emit('swing', { heavy: true });
          if (m.st <= 0) {
            const order = [0, 1, 2, 3, 4].sort(() => rng() - 0.5), real = order[0];
            d.five = SPOTS.map((x, i) => ({ x, real: i === real, kind: null, gone: 0 }));
            order.slice(1).forEach((i, n) => { d.five[i].kind = KINDS[n]; });
            d.twin = null; m.hidden = false; b.x = SPOTS[real]; emit('applause'); banner('어딘가 이상한 녀석이 가짜다', '#e8dcff'); go('five', 9999);
          }
          return;
        }
        if (m.state === 'five') {
          const t = m.actT % 150;
          b.forcePose = t < 40 ? 'throw' : t < 80 ? 'show' : t < 110 ? 'bow' : null; face(b);
          const real = d.five.find((q) => q.real);
          b.x = real.x; b.y = GROUND;
          if (t === 20) for (const q of d.five) if (!q.gone) card(q.x, GROUND - 44, p.x + (rng() - 0.5) * 90, p.y - 24, 40, q.real ? 9 : 5);
          for (let i = 0; i < 5; i++) {
            const q = d.five[i];
            if (q.gone) { q.gone++; continue; }
            if (q.real) continue;
            if (struck('fake' + i, box(q.x, GROUND - 30, 40, 56))) {
              q.gone = 1; emit(q.kind === 'balloon' || q.kind === 'float' ? 'pad' : 'clang');
              num(q.x, GROUND - 90, q.kind === 'balloon' || q.kind === 'float' ? '푸슈우웅—' : q.kind === 'paper' ? '판자였다!' : '으악, 들켰다!', '#8be8a8', 50);
              if (d.five.filter((z) => !z.real && !z.gone).length === 0) { say('줄! 그 줄은 안 돼!', '#ff9db5', 60); curtain(); return; }
            }
          }
          return;
        }
        if (m.state === 'backstage') {   // 무대 뒤: 장치를 거꾸로 이용
          m.theme = 'back';
          const t = m.actT;
          for (const k in d.cd) if (d.cd[k] > 0) d.cd[k]--;
          const next = d.n % 2 ? 540 : 180;
          walk(b, next, 2.2); b.y = GROUND; face(b);
          const cy = t % 130;
          b.forcePose = cy < 50 ? 'show' : cy < 80 ? 'snap' : null;
          if (cy === 50) num(b.x, b.y - 100, ['짠!… 어?', '후— …어라?', '딱! …왜 안 돼?'][Math.floor(t / 130) % 3], '#cfd6ff', 50);
          if (cy === 100) volley(b, 2);
          if (t % 260 === 200) rain(clamp(p.x, 40, W - 40), 40, 'bag');
          if (d.n >= 3 && !m.objs.some((o) => o.dev)) { say('…도구가, 전부…', '#cfd6ff', 80); awaken(); return; }
          for (const dv of DEVICES) {
            if (d.n >= 3 || d.cd[dv.id] > 0) continue;
            if (!struck('dev' + dv.id, box(dv.x, dv.y - 12, 44, 30))) continue;
            d.cd[dv.id] = 200; d.n++; d.uses[dv.id] = true; emit('clang'); banner(dv.name, '#8be8a8');
            add({ dev: true, k: dv.proj, x: dv.x, y: dv.y - 20, x0: dv.x, y0: dv.y - 20, update(o) {
              const z = boss(); if (!z) return false;
              const q = Math.min(1, o.t / 34);
              o.x = lerp(o.x0, z.x, q); o.y = lerp(o.y0, z.y - 30, q) - Math.sin(q * Math.PI) * 90;
              if (q >= 1) { smack(40, 60, 'ghost'); M().lie = true; return false; }
              return true;
            } });
          }
        }
      },
      hit(b, dmg) { const d = M().data; if (M().state === 'five') { num(b.x, b.y - 90, '진짜를 때리다니!', '#ff9db5', 40); return 0; } void d; void dmg; return 0; },
    };
    function curtain() {
      cine(330, (b, t) => {
        const m = M();
        b.forcePose = t < 140 ? 'hurt' : 'tell'; b.x += (320 - b.x) * 0.04; b.y = GROUND;
        if (t === 2) emit('clang');
        if (t === 40) { quake(26); emit('boom'); }
        if (t === 120) { m.theme = 'back'; banner('모든 마술의 비밀', '#ffe45c'); }
        if (t === 190) { num(320, 120, '(음악이 뚝 끊긴다)', '#cfd6ff', 90); }
        if (t === 240) say('보지 마! 커튼, 커튼…!', '#ff9db5', 80);
        if (t === 280) num(160, 90, 'ㅋㅋㅋ', '#fff', 50);
        m.data.curtain = t; m.data.five = null; m.data.stare = t > 180 && t < 300;
      }, () => {
        const m = M();
        m.data.curtain = 0; m.data.stare = false;
        G.layout = { width: W, plats: [[40, 262, 150], [450, 262, 150], [236, 186, 168]], pads: [] };
        G.player.x = 120; G.player.y = GROUND;
        go('backstage', 99999); m.actT = 0;
        banner('장치를 쳐서 추랑이에게 돌려주자', '#8be8a8');
      });
    }
    // 마지막 손가락: 아무것도 없다가, 진짜가 됩니다.
    function awaken() {
      cine(620, (b, t) => {
        const m = M();
        b.y = GROUND; b.rot = 0;
        if (t < 90) { b.forcePose = 'hurt'; b.x += (320 - b.x) * 0.06; }
        else if (t < 200) b.forcePose = 'tell';
        else if (t < 470) b.forcePose = (t > 250 && t < 272) || (t > 320 && t < 342) || (t > 392 && t < 410) || (t > 430 && t < 448) ? 'snap' : 'show';
        else b.forcePose = 'snap';
        m.data.crewRun = t > 20; m.data.leave = Math.max(0, t - 80);
        m.hatOn = t > 170;
        if (t === 100) num(320, 100, '관객들이 하나둘 자리를 뜬다…', '#cfd6ff', 100);
        if (t === 205) say('…봐. 아무것도 없어.', '#cfd6ff', 60);
        if (t === 260 || t === 330) { emit('swing', { heavy: false }); num(b.x, b.y - 108, '딱.', '#fff', 30); }
        if (t === 400) { num(b.x, b.y - 108, '딱.', '#fff', 30); m.data.vanish = 1; }     // 관객 하나가 한 프레임 만에 없어짐(효과음 없음)
        if (t === 438) m.data.vanish = 2;                                                 // 스피커
        if (t === 482) { m.data.vanish = 3; quake(20); }                                   // 무대 절반
        if (t === 500) say('…하. 하하. 진짜잖아?', '#ff5a78', 100);
        if (t === 560) { emit('rage', { kind: 'magician' }); quake(30); fx({ type: 'flash', t: 30, life: 30, color: '#ffffff' }); }
      }, () => {
        const m = M(), b = boss();
        b.p2 = true; b.hp = b.max; m.data = {}; m.theme = 'theater'; m.hatOn = true;
        jumpTo('erase');
        banner('2페이즈 — 이제는 존재를 감춘다', '#ff3d5e');
      });
    }
    const DEVICES = [
      { id: 'coin', x: 96, y: GROUND, name: '금화 발판!', proj: 'devcoin' },
      { id: 'rabbit', x: 320, y: 186, name: '토끼 줄을 끊었다!', proj: 'devrabbit' },
      { id: 'tunnel', x: 544, y: 262, name: '모자 통로를 뒤집었다!', proj: 'devcard' },
    ];

    // ================= 2페이즈: 지우기 =================
    const erase = {
      enter() { M().data = { turn: 0, rects: [] }; M().hats = []; G.layout = { width: W, plats: [[60, 252, 140], [440, 252, 140], [250, 190, 140]], pads: [] }; },
      step(b) {
        const m = M(), p = G.player, d = m.data;
        for (const r of d.rects) r.life--;
        d.rects = d.rects.filter((r) => r.life > 0);
        const basePlats = [[60, 252, 140], [440, 252, 140], [250, 190, 140]];
        G.layout.plats = basePlats.filter(([px, py, pw]) => !d.rects.some((r) => r.gone && px < r.x + r.w && px + pw > r.x && py >= r.y && py <= r.y + r.h));
        if (m.state === 'idle') {
          b.forcePose = null; b.y = GROUND; face(b);
          if (m.st <= 0) {
            const t = d.turn++ % 4;
            if (t === 2) go('shake', 90);
            else if (t === 3) go('volleys', 80);
            else {
              const w = 110 + rng() * 70, x = clamp(p.x - w / 2 + (rng() - 0.5) * 60, 0, W - w), floor = p.y > GROUND - 70;
              d.draw = { x, y: floor ? GROUND - 90 : clamp(p.y - 70, 60, GROUND - 130), w, h: floor ? 130 : 100 };
              go('draw', 46); emit('tell');
            }
          }
          return;
        }
        if (m.state === 'draw') {   // 손가락으로 네모를 그리고
          b.forcePose = 'show'; d.drawk = 1 - m.st / m.len;
          if (m.st % 18 === 9) volley(b, 1);
          if (m.st <= 0) go('snap', 18);
          return;
        }
        if (m.state === 'snap') {
          b.forcePose = 'snap';
          if (m.st === 8) {   // 딱 — 안의 모든 것이 사라짐
            const r = d.draw; d.draw = null;
            d.rects.push(Object.assign({ life: 220, gone: true }, r));
            if (r.y + r.h >= GROUND) m.holes.push({ x: r.x, w: r.w, life: 220, open: true, black: true });
            if (overlap(body(), { x: r.x + 6, y: r.y + 6, w: r.w - 12, h: r.h - 12 }) && r.y + r.h < GROUND) { p.invuln = 0; hurtPlayer(12, r.x); }
            d.swallowed = (d.swallowed || 0) + 1; emit('pad');
          }
          if (m.st <= 0) go('idle', 16);
          return;
        }
        if (m.state === 'shake') {   // 모자를 털면 사라졌던 것들이 쏟아짐
          m.hatOn = false; b.forcePose = 'yank'; d.shake = true;
          if (m.st % 9 === 0) rain(clamp(p.x + (rng() - 0.5) * 320, 30, W - 30), 30, ['coin', 'card', 'bag', 'coin'][Math.floor(rng() * 4)]);
          if (m.st <= 0) { d.shake = false; m.hatOn = true; go('idle', 18); }
          return;
        }
        if (m.state === 'volleys') {
          b.forcePose = 'throw'; walk(b, p.x < W / 2 ? 520 : 120, 5);
          if (m.st % 22 === 0) volley(b, 5);
          if (m.st === 40) add({ k: 'rabbit', x: p.x < W / 2 ? W + 40 : -40, y: GROUND - 8, vx: p.x < W / 2 ? -9 : 9, pose: 'jump', sideways: true, delay: 24, update(o) { if (o.t < o.delay) return true; o.x += o.vx; hurtBox(box(o.x, o.y - 24, 50, 44), 12, o.x - o.vx); return o.x > -60 && o.x < W + 60; } });
          if (m.st <= 0) go('idle', 22);
        }
      },
      leave() { M().holes = []; M().data.rects = []; M().hatOn = true; },
    };

    // ================= 2페이즈: 타격 도둑 =================
    const steal = {
      enter() { M().data = { turn: 0, stolen: null }; M().hats = []; },
      step(b) {
        const m = M(), p = G.player, d = m.data;
        if (m.state === 'idle') {
          b.forcePose = null; b.y = GROUND; face(b); walk(b, p.x < W / 2 ? 470 : 170, 4);
          if (m.st <= 0) go('cover', 54);
          return;
        }
        if (m.state === 'cover') {   // 망치에 손수건
          b.forcePose = 'show'; face(b); d.cloth = 1 - m.st / m.len;
          if (m.st === 40) num(b.x, b.y - 100, '잠깐 실례.', '#ffe9a8', 30);
          if (m.st <= 0) { d.cloth = 0; d.stolen = { n: 0, sum: 0, t: 0 }; banner('타격의 순간을 훔쳤다!', '#ff9db5'); emit('pad'); go('taunt', 420); }
          return;
        }
        if (m.state === 'taunt') {   // 맞을수록 모자가 무거워짐
          const s = d.stolen;
          s.t++; face(b); walk(b, clamp(p.x + (p.x < W / 2 ? 150 : -150), 60, W - 60), 2.4);
          b.forcePose = m.st % 80 < 30 ? 'show' : null;
          if (m.st % 80 === 20) { num(b.x, b.y - 100, s.n > 8 ? '무… 무겁네?!' : '더 때려 봐~', '#ffe9a8', 36); volley(b, 3); }
          if (s.sum > b.max * 0.2) {   // 모자가 못 견디고 찢어짐
            banner('모자가 찢어졌다!', '#8be8a8'); quake(24); emit('boom');
            for (let i = 0; i < 9; i++) rain(40 + rng() * (W - 80), 20 + i * 8, ['coin', 'card', 'bag'][i % 3]);
            const total = s.sum; d.stolen = null; m.daze = 160; smack(Math.min(total * 1.2, b.max * 0.22) * 2, 160, 'ghost'); go('idle', 30); return;
          }
          if (m.st <= 0) go('aim', 80);
          return;
        }
        if (m.state === 'aim') {   // 방출 직전: 뒤로 넘어가 모자를 치면 뒤집힘
          b.forcePose = 'throw'; d.aim = 1 - m.st / m.len;
          if (m.st > 30) face(b);
          d.hatAt = { x: b.x - b.dir * 4, y: b.y - b.h * b.scale - 16 };
          if (m.st === 60) { say('돌려줄게!', '#ff5a78', 40); emit('tell'); }
          const behind = (p.x - b.x) * b.dir < 0;
          if (behind && struck('aimhat', box(d.hatAt.x, d.hatAt.y + 14, 52, 46))) {
            const s = d.stolen; d.stolen = null; d.aim = 0; d.back = { left: Math.max(1, s.n), each: (s.sum * 2) / Math.max(1, s.n), big: s.sum, cd: 0 };
            banner('모자가 뒤집혔다 — 전부 네 거다!', '#8be8a8'); emit('clang'); go('back', 999); return;
          }
          if (m.st <= 0) {
            const s = d.stolen; d.stolen = null; d.aim = 0;
            d.out = { n: Math.min(10, s.n), big: s.sum > b.max * 0.07, i: 0 }; go('release', Math.min(10, s.n) * 12 + 70);
          }
          return;
        }
        if (m.state === 'release') {
          const o = d.out, t = m.len - m.st;
          b.forcePose = 'throw';
          if (t % 12 === 1 && o.i < o.n) {
            o.i++; emit('swing', { heavy: true });
            const x = b.x + b.dir * 26, y = b.y - 70, dx = p.x - x, dy = p.y - 24 - y, l = Math.hypot(dx, dy) || 1;
            add({ k: 'hithit', x, y, vx: dx / l * 7.5, vy: dy / l * 7.5, update(q) { q.x += q.vx; q.y += q.vy; if (hurtBox(box(q.x, q.y, 30, 26), 9, q.x - q.vx)) return false; return q.t < 110; } });
          }
          if (o.big && m.st === 46) { quake(20); emit('boom'); for (const s of [-1, 1]) add({ k: 'cwave', x: b.x + s * 30, y: GROUND, vx: s * 8, floor: true, update(q) { q.x += q.vx; hurtBox(box(q.x, q.y - 22, 30, 44), 13, q.x - q.vx); return q.x > -40 && q.x < W + 40; } }); }
          if (m.st <= 0) go('idle', 24);
          return;
        }
        if (m.state === 'back') {   // 저장한 타격이 주인에게
          const r = d.back;
          b.forcePose = 'hurt'; b.y = Math.max(GROUND - 90, b.y - 5); b.rot = Math.sin(m.len - m.st) * 0.4;
          if (--r.cd <= 0) {
            if (r.left > 0) { r.left--; r.cd = 7; smack(Math.min(r.each, b.max * 0.03), 0, 'ghost'); num(b.x + (rng() - 0.5) * 60, b.y - 70, '쾅!', '#ffe45c', 20); emit('hit', { heavy: true }); }
            else { smack(Math.min(r.big, b.max * 0.08), 150, 'ghost'); quake(28); emit('boom'); b.rot = 0; b.y = GROUND; b.x = b.x < p.x ? 50 : W - 50; d.back = null; say('내… 모자…', '#cfd6ff', 60); go('idle', 20); }
          }
        }
      },
      hit(b, dmg) {
        const d = M().data, s = d.stolen;
        if (!s) return dmg;
        s.n++; s.sum += Math.ceil(dmg / 3);
        add({ k: 'star', x: b.x + (rng() - 0.5) * 30, y: b.y - 30, update(o) { const z = boss(); if (!z) return false; o.x += (z.x - o.x) * 0.18; o.y += (z.y - z.h * z.scale - 14 - o.y) * 0.18; return o.t < 22; } });
        return 0;
      },
      wake(b) { b.rot = 0; },
      leave() { M().data.stolen = null; },
    };

    // ================= 2페이즈: 반으로 자르기 =================
    const saw = {
      keep: (state) => state === 'halves',
      enter() { M().data = { tries: 0, box: null, hist: [] }; M().hats = []; },
      step(b) {
        const m = M(), p = G.player, d = m.data;
        if (m.state === 'idle') {
          b.forcePose = null; b.y = GROUND; face(b);
          if (!m.upper && m.st <= 0) { const x = p.x < W / 2 ? W - 90 : 90; d.box = { x: x < W / 2 ? -70 : W + 70, to: x, open: 0 }; go('roll', 56); emit('clang'); }
          return;
        }
        if (m.state === 'roll') {
          b.forcePose = 'show'; d.box.x += (d.box.to - d.box.x) * 0.1;
          if (m.st <= 0) { d.box.x = d.box.to; go('suck', 170); say('들어와 볼래? 아프진 않아!', '#ffe9a8', 80); emit('tell'); }
          return;
        }
        if (m.state === 'suck') {
          b.forcePose = 'throw'; walk(b, d.box.to + (d.box.to < W / 2 ? 90 : -90), 3); face(b);
          d.box.open = Math.min(1, (m.len - m.st) / 24);
          if (p.dash <= 0) p.vx += (Math.sign(d.box.x - p.x) || 1) * 0.95;
          if (m.st % 40 === 0) volley(b, 3);
          if (Math.abs(p.x - d.box.x) < 30 && p.y > GROUND - 90) { split(b); return; }
          if (m.st <= 0) {
            if (++d.tries >= 2) { d.drop = clamp(p.x, 50, W - 50); go('dropbox', 50); emit('tell'); }
            else { d.box = null; say('도망쳤네? 그럼 다시!', '#ffe9a8', 50); go('idle', 30); volley(b, 5); }
          }
          return;
        }
        if (m.state === 'dropbox') {   // 피하면 상자가 위에서 덮침
          b.forcePose = 'snap'; d.box = { x: d.drop, to: d.drop, open: 1, y: m.st > 16 ? 60 : lerp(60, 0, 0), fall: m.st <= 16 ? 1 - m.st / 16 : 0 };
          if (m.st <= 0) { quake(18); emit('boom'); if (Math.abs(p.x - d.drop) < 46) { split(b); return; } d.box = null; d.tries = 1; go('idle', 24); }
          return;
        }
        if (m.state === 'sawing') {
          const t = m.len - m.st;
          b.forcePose = 'yank'; d.sawk = t;
          p.x = d.box.x; p.y = GROUND; p.vx = 0; p.vy = 0; p.attack = null; p.cast = null; p.dash = 0; p.hidden = true;
          if (t % 12 === 0 && t < 70) { emit('swing', { heavy: false }); quake(5); }
          if (t === 74) { emit('clang'); num(d.box.x, GROUND - 90, '두 동강!', '#ff9db5', 40); }
          if (m.st <= 0) {
            const x = d.box.x, lowerX = x < W / 2 ? W - 70 : 70;
            m.upper = { x: clamp(x, 50, W - 50), y: GROUND, facing: lowerX > x ? 1 : -1, h: p.h };
            p.x = lowerX; p.y = GROUND; p.vx = 0; p.hidden = false; d.box = null; d.hist = []; d.grace = 80; d.life = 0; d.prevDash = 0;
            emit('boom'); banner('이동=아래 · Z=위 · 대시=교대 · 닿으면 합체', '#e8dcff');
            go('halves', 1100);
          }
          return;
        }
        if (m.state === 'halves') {
          const u = m.upper;
          if (!u) { go('idle', 40); return; }
          p.dSilence = Math.max(p.dSilence || 0, 2);
          d.hist.push(p.y); if (d.hist.length > 14) d.hist.shift();
          u.y = d.hist[0]; u.facing = Math.sign(b.x - u.x) || 1;
          if (p.dash > 0 && d.prevDash === 0) { const x = p.x; p.x = u.x; u.x = x; d.grace = 24; fx({ type: 'burst', x: u.x, y: u.y - 20, r: 40, t: 12, life: 12, color: '#ffd45e' }); fx({ type: 'burst', x: p.x, y: p.y - 20, r: 40, t: 12, life: 12, color: '#4fc3ff' }); }
          d.prevDash = p.dash;
          walk(b, (p.x + u.x) / 2 + Math.sin(m.actT / 50) * 150, 2.6); b.y = GROUND; face(b);
          b.forcePose = m.st % 100 < 30 ? 'throw' : null;
          if (m.st % 100 === 14) { volley(b, 3); card(b.x, b.y - 40, u.x, u.y - 30, 34, 8); }
          if (m.st % 250 === 120) { const to = u.x < p.x ? 60 : W - 60; d.push = { to, t: 34 }; say('좀 떨어져 있어!', '#ffe9a8', 40); }
          if (d.push) { u.x += clamp(d.push.to - u.x, -6, 6); if (--d.push.t <= 0) d.push = null; }
          if (d.grace > 0) d.grace--;
          const gap = Math.abs(p.x - u.x), lo = Math.min(p.x, u.x), hi = Math.max(p.x, u.x);
          if (!d.grace && gap < 96 && b.x > lo + 6 && b.x < hi - 6) {   // 사이에 낀 채 합치면 압축
            m.upper = null; p.x = b.x; d.box = null; smack(b.max * 0.09, 190, 'ghost'); m.lie = false; d.flat = true; quake(30); emit('boom');
            fx({ type: 'burst', x: b.x, y: GROUND - 30, r: 110, t: 24, life: 24, color: '#fff', spokes: 20 }); banner('찰싹! 추랑이가 끼었다', '#8be8a8'); say('@_@', '#fff', 120); go('idle', 60);
            return;
          }
          if ((!d.grace && gap < 22 && Math.abs(p.y - u.y) < 40) || m.st <= 0) { m.upper = null; d.tries = 0; fx({ type: 'embers', x: p.x, y: p.y - 20, n: 24, spread: 80, up: 60, color: '#e8e8ff', t: 30, life: 30 }); num(p.x, p.y - 60, '펑! 합체', '#e8dcff', 40); emit('pad'); go('idle', 60); }
        }
      },
      during(b) { if (M().daze > 0 && M().data.flat) b.forcePose = 'flat'; },
      wake() { M().data.flat = false; },
      leave() { M().upper = null; G.player.dSilence = 0; },
    };
    function split(b) {
      const m = M(), p = G.player, d = m.data;
      p.attack = null; p.cast = null; p.plunge = false; p.dash = 0; p.x = d.box.x; p.y = GROUND; p.vx = 0; p.invuln = 200; p.hidden = true;
      d.box.open = 0; go('sawing', 100); b.x = d.box.x + (d.box.x < W / 2 ? 76 : -76); b.dir = d.box.x < W / 2 ? -1 : 1; say('자, 톱 들어갑니다~', '#ffe9a8', 70);
    }

    // ================= 2페이즈: 마지막 망토 =================
    const cape = {
      enter(b) { M().data = { y: -10, open: 0, hands: 0, icons: [false, false], gcd: [0, 0] }; M().hats = [hat(70, GROUND, 'up', 0), hat(570, 150, 'left', 0)]; G.layout = { width: W, plats: [[40, 250, 130], [470, 250, 130], [250, 210, 140]], pads: [] }; b.x = 320; M().hidden = true; go('fall', 99999); say('이번엔… 이 방 전부를!', '#ff5a78', 100); emit('drum'); },
      step(b) {
        const m = M(), p = G.player, d = m.data;
        if (m.state === 'fall') {
          b.x = 320; b.y = 70; b.forcePose = 'cling';
          d.y += 0.34; if (d.open > 0) d.open--;
          if (m.actT % 130 === 60) rain(clamp(p.x, 40, W - 40), 40, 'card');
          if (m.actT % 200 === 150) volley({ x: p.x < W / 2 ? W - 20 : 20, y: GROUND }, 4);
          const gloves = [170, 470];
          for (let i = 0; i < 2; i++) {
            if (d.gcd[i] > 0) { d.gcd[i]--; continue; }
            const gy = Math.max(30, d.y);
            if (struck('glove' + i, box(gloves[i], gy + 8, 44, 40))) { d.gcd[i] = 100; d.y = Math.max(-10, d.y - 46); d.open = 100; d.ox = gloves[i]; emit('clang'); num(gloves[i], gy + 40, '망토가 들렸다!', '#8be8a8', 40); }
          }
          // 들린 틈으로 뛰어들기
          if (d.open > 0 && Math.abs(p.x - d.ox) < 56 && p.y - p.h < Math.max(30, d.y) + 70) { inside(b); return; }
          if (d.y >= GROUND - 40) { p.invuln = 0; hurtPlayer(26, W / 2); d.y = 20; quake(24); emit('boom'); banner('삼켜질 뻔했다!', '#ff9db5'); }
          return;
        }
        if (m.state === 'inside') {
          b.x = 320; b.y = 128 + Math.sin(m.actT / 30) * 6; b.forcePose = 'cling';
          m.float = true; if (p.vy > 3) p.vy = 3;
          if (!d.restored) p.dSilence = Math.max(p.dSilence || 0, 2);
          const HANDS = [[248, 84], [392, 84]];
          for (let i = 0; i < 2; i++) if (struck('hand' + i + Math.floor(m.actT / 34), box(HANDS[i][0], HANDS[i][1] + Math.sin(m.actT / 24 + i) * 6, 40, 40))) {
            d.hands++; emit('clang'); quake(12); stop(8); fx({ type: 'burst', x: HANDS[i][0], y: HANDS[i][1], r: 50, t: 16, life: 16, color: '#fff', spokes: 12 });
            num(HANDS[i][0], HANDS[i][1] - 24, ['앗!', '안 돼!', '놓치겠어!', '제발!', '손가락!', '아—'][Math.min(5, d.hands - 1)], '#ff9db5', 40);
            if (d.hands >= 6) { finale(); return; }
          }
          for (let i = 0; i < 2; i++) if (!d.icons[i] && struck('icon' + i, box(i ? 520 : 120, 170, 40, 40))) {
            d.icons[i] = true; d.restored = (d.restored || 0) + 1; emit('pad');
            const id = p.hammers[p.active]; p.skillCd[id + (i ? '2' : '')] = 0; p.dSilence = 0;
            banner((i ? '보조 스킬' : '스킬') + ' 되찾음!', '#ffe45c');
          }
          // 떠다니는 것들: 손이 버티는 동안 조금씩 쏟아지려 함
          if (m.actT % 90 === 40) { const y = 120 + rng() * 170, s = rng() < 0.5 ? 1 : -1; add({ k: ['floatcoin', 'floatbox', 'floatplank'][Math.floor(rng() * 3)], x: s > 0 ? -30 : W + 30, y, update(o) { o.x += s * 3; o.y = y + Math.sin(o.t / 16) * 14; if (struck('fl' + o.t + o.x, box(o.x, o.y, 34, 34))) { add({ k: 'devcoin', x: o.x, y: o.y, x0: o.x, y0: o.y, update(q) { const u = Math.min(1, q.t / 24); q.x = lerp(q.x0, 320, u); q.y = lerp(q.y0, 90, u); if (u >= 1) { M().data.hands++; emit('boom'); quake(16); num(320, 60, '우왁!', '#ff9db5', 40); if (M().data.hands >= 6) finale(); return false; } return true; } }); return false; } hurtBox(box(o.x, o.y, 28, 28), 7, o.x - s * 3); return o.x > -40 && o.x < W + 40; } }); }
          if (m.actT % 150 === 100) volley(b, 4);
        }
      },
      leave() { M().inside = false; M().float = false; },
    };
    function inside(b) {
      cine(70, (z, t) => { const m = M(); m.data.fade = t; if (t === 36) { m.inside = true; m.theme = 'void'; G.player.x = 320; G.player.y = 220; G.layout = { width: W, plats: [[70, 250, 110], [460, 250, 110], [176, 190, 90], [374, 190, 90], [272, 250, 96], [270, 134, 100]], pads: [] }; m.hats = []; } }, () => { const m = M(); m.data.fade = 0; m.data.restored = 0; m.float = true; go('inside', 99999); banner('손을 내려찍어 망토를 놓게 하라!', '#8be8a8'); say('안에는 보지 마! 쏟아진단 말이야!', '#ff9db5', 100); });
      void b;
    }
    function finale() {
      cine(700, (b, t) => {
        const m = M(), p = G.player;
        m.data.end = t;
        if (t === 2) { m.float = false; G.layout = { width: W, plats: [], pads: [] }; quake(20); emit('boom'); }
        if (t === 60) { m.inside = false; m.theme = 'theater'; m.hidden = true; m.hats = []; p.x = 320; p.y = GROUND; p.dSilence = 0; }
        if (t === 80) emit('win');
        if (t === 90) banner('공연 성공!', '#ffe45c');
        if (t === 190) num(320, 110, '…마술사가, 사라졌어?', '#cfd6ff', 90);
        if (t === 290) { emit('applause'); num(320, 80, '우와아아아아!!', '#ffe45c', 110); }
        if (t === 480) num(330, 250, '…끙', '#fff', 40);
        if (t === 640) { emit('pad'); num(320, 180, '보상이 토끼 귀와 함께 튀어나왔다!', '#8be8a8', 60); }
      }, (b) => {
        const m = M();
        m.done = true; m.data.end = 700;
        damageFoe(b, b.hp + 999999, 1, 0);
      });
    }

    return { reveal, erase, steal, saw, cape };
  };
  factory.DEVICES = [{ id: 'coin', x: 96, y: 320 }, { id: 'rabbit', x: 320, y: 186 }, { id: 'tunnel', x: 544, y: 262 }];
  if (typeof module !== 'undefined') module.exports = factory;
  else root.MAGICIAN_P2 = factory;
})(this);
