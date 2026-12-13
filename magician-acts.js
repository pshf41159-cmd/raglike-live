/* 마술사 추랑이의 1페이즈 공연들. magician.js 의 create 가 도구(c)를 넘깁니다.
   각 공연: enter(b) 시작, step(b) 매 프레임(c.G.mg.st 는 이미 1 줄어 있음), hit(b,dmg) 맞을 때, during(b) 경직 중에도 계속. */
(function (root) {
  'use strict';
  const factory = (c) => {
    const { G, rng, W, GROUND, lerp, clamp, emit, hurtPlayer, boss, fx, num, banner, say, quake, stop, body, overlap, box, hurtBox, add,
      struck, smack, go, k, hat, mouth, mate, enterFx, breakAct } = c;
    const M = () => G.mg;
    const face = (b) => { b.dir = Math.sign(G.player.x - b.x) || -1; };
    const walk = (b, tx, v) => { b.x += clamp(tx - b.x, -v, v); };

    // ---------- 모자를 지나는 물건(금화·카드) ----------
    function portal(o) {
      if (o.pc > 0) { o.pc--; return false; }
      for (const h of M().hats) {
        const to = mate(h);
        if (!to || !overlap(box(o.x, o.y, o.r * 1.4, o.r * 1.4), mouth(h))) continue;
        const sp = Math.max(4, Math.hypot(o.vx || 0, o.vy || 0));
        enterFx(h); o.pc = 30; o.x = to.x;
        if (to.dir === 'up') { o.y = to.y - o.r - 24; o.vy = -sp; o.vx = (o.vx || 0) * 0.3; }
        else if (to.dir === 'down') { o.y = to.y + o.r + 24; o.vy = 2; o.vx = (o.vx || 0) * 0.3; }
        else { const s = to.dir === 'left' ? -1 : 1; o.x = to.x + s * (o.r + 26); o.y = to.y; o.vx = s * sp; o.vy = 0; }
        fx({ type: 'burst', x: o.x, y: o.y, r: 30, t: 12, life: 12, color: c.COLORS[to.pair] });
        return true;
      }
      return false;
    }

    // ---------- 금화 ----------
    // 떨어질 자리는 떠오를 때 고정되고 바닥에 그림자가 먼저 생깁니다.
    function coinDrop(x, wait, opts) {
      return add(Object.assign({ k: 'coin', r: 34, x, y: -60, vx: 0, vy: 0, phase: 'mark', wait, hitP: false, angle: 0, update: coinUpdate }, opts));
    }
    function coinUpdate(o) {
      const b = boss(), p = G.player;
      if (o.phase === 'mark') {
        if (o.t >= o.wait) { o.phase = 'fall'; o.vy = 8; emit('tell'); }
        return true;
      }
      if (o.phase === 'fall') {
        o.vy = Math.min(16, o.vy + 0.9); o.y += o.vy;
        portal(o);
        if (!o.hitP && hurtBox(box(o.x, o.y, o.r * 1.5, o.r * 1.5), 14, o.x)) o.hitP = true;
        if (o.y >= GROUND - 6) {   // 바닥에 박히고 판자가 들썩
          o.y = GROUND - 6; o.phase = 'stuck'; o.st = o.t; quake(18); emit('boom');
          for (let i = -2; i <= 2; i++) if (i) add({ k: 'plank', x: o.x + i * 30, y: GROUND, delay: Math.abs(i) * 4, update: (q) => q.t < 40 });
        }
        return true;
      }
      if (o.phase === 'stuck') {
        if (o.t - o.st > 34) { o.phase = 'roll'; o.y = GROUND - o.r; o.vx = (Math.sign((b ? b.x : 320) - o.x) || 1) * 4.2; emit('clang'); }
        return true;
      }
      // 굴러가기
      o.x += o.vx; o.angle += o.vx / o.r;
      if (o.y < GROUND - o.r) { o.vy = (o.vy || 0) + 0.6; o.y = Math.min(GROUND - o.r, o.y + o.vy); }
      portal(o);
      if (!o.back && struck('coin' + o.t, box(o.x, o.y, o.r * 2, o.r * 2))) { o.back = true; o.vx = G.player.facing * 9; num(o.x, o.y - 50, '되굴리기!', '#ffe45c', 36); }
      if (o.back && b && !M().hidden && Math.abs(o.x - b.x) < o.r + 20 && b.y > GROUND - 60) { smack(52, 70, 'ghost'); say('내 금화가 왜 그쪽에서 와?!', '#ff9db5'); return false; }
      if (!o.back && overlap(body(), box(o.x, o.y, o.r * 1.5, o.r * 1.6))) hurtPlayer(11, o.x);
      if (!o.back && o.catchable && b && Math.abs(o.x - b.x) < o.r + 16 && M().state === 'watch') { M().data.caught = o.r; return false; }
      return o.x > -60 && o.x < W + 60;
    }

    // ---------- 토끼 ----------
    function rabbit(b) {
      return add({ k: 'rabbit', x: b.x, y: -40, vx: 0, vy: 2, phase: 'fall', n: 0, pose: 'sit', r: 34, update(o) {
        const p = G.player, b2 = boss(), m = M();
        if (o.phase === 'fall') {
          o.vy += 0.8; o.y += o.vy; o.pose = 'jump';
          if (o.y >= GROUND) {
            o.y = GROUND; o.phase = 'sit'; o.wait = 46; quake(16); emit('boom');
            if (b2 && Math.abs(b2.x - o.x) < 50) { m.daze = 46; m.lie = true; say('으겍—', '#fff', 40); }
          }
          return true;
        }
        if (o.phase === 'sit') {
          o.pose = o.wait < 14 ? 'squash' : 'sit';
          if (--o.wait <= 0) {
            o.n++;
            if (o.n <= 2) { o.phase = 'hop'; o.from = o.x; o.to = clamp(o.x + (Math.sign(p.x - o.x) || 1) * 80, 40, W - 40); o.u = 0; emit('jump'); }
            else { o.phase = 'high'; o.vy = -14; emit('jump'); say('(세 번째는 높다!)', '#cfd6ff', 40); }
          }
          return true;
        }
        if (o.phase === 'hop') {
          o.u += 1 / 26; o.pose = 'jump'; o.x = lerp(o.from, o.to, o.u); o.y = GROUND - Math.sin(Math.PI * o.u) * 50;
          hurtBox(box(o.x, o.y - 30, 46, 52), 10, o.x);
          if (o.u >= 1) { o.y = GROUND; o.phase = 'sit'; o.wait = o.n === 2 ? 34 : 18; quake(6); }
          return true;
        }
        if (o.phase === 'high') {
          o.pose = 'jump'; o.vy += 0.55; o.y += o.vy;
          if (o.vy < 0) o.x += clamp(p.x - o.x, -5, 5);
          if (o.vy >= 0 && !o.hatted) {   // 착지 직전, 추랑이가 모자를 던져 넣습니다.
            o.hatted = true;
            const side = o.x < W / 2 ? W - 46 : 46;
            m.hats.push(Object.assign(hat(o.x, GROUND, 'up', 1), { temp: 'in' }), Object.assign(hat(side, GROUND - 36, side < W / 2 ? 'right' : 'left', 1), { temp: 'out' }));
            say('모자!', '#ffe45c', 30); emit('swing', { heavy: true });
          }
          hurtBox(box(o.x, o.y - 30, 46, 52), 13, o.x);
          if (o.hatted && o.y >= GROUND - 30) {
            const inH = m.hats.find((h) => h.temp === 'in'), outH = m.hats.find((h) => h.temp === 'out');
            if (inH) { inH.squash = 30; enterFx(inH); }
            o.phase = 'tunnel'; o.wait = 30; o.out = outH; o.hidden = true; if (outH) outH.bulge = 30;
          }
          return true;
        }
        if (o.phase === 'tunnel') {   // 반대편 모자가 부풀고 귀가 삐져나온 뒤 발사
          if (o.out) o.out.bulge = Math.max(o.out.bulge, 4);
          if (--o.wait <= 0) {
            const s = o.out && o.out.dir === 'right' ? 1 : -1;
            o.hidden = false; o.phase = 'shot'; o.pose = 'jump'; o.x = o.out ? o.out.x + s * 30 : o.x; o.y = GROUND - 14; o.vx = s * 12;
            m.hats = m.hats.filter((h) => !h.temp); quake(12); emit('boom');
          }
          return true;
        }
        // shot: 수평으로 날아감
        o.x += o.vx; o.sideways = true;
        if (!o.back && struck('rabbit', box(o.x, o.y - 26, 56, 52))) { o.back = true; o.vx = -o.vx * 1.1; num(o.x, o.y - 60, '받아쳤다!', '#ffe45c', 36); }
        if (!o.back) hurtBox(box(o.x, o.y - 26, 50, 44), 14, o.x - o.vx);
        if (o.back && b2 && !m.hidden && Math.abs(o.x - b2.x) < 40 && b2.y > GROUND - 70) { smack(50, 70, 'ghost'); return false; }
        return o.x > -60 && o.x < W + 60;
      } });
    }

    // ---------- 1막: 모자와 금화 ----------
    const HAT_ROWS = () => [hat(96, GROUND, 'up', 0), hat(420, 96, 'down', 0), hat(W - 6, GROUND - 76, 'left', 1), hat(452, GROUND, 'up', 1)];
    const hats = {
      enter() { M().data = { turn: 0 }; },
      step(b) {
        const m = M(), p = G.player, d = m.data;
        if (m.hatPops >= 3) {
          m.hats = []; say('내 마술을 함부로 따라 하지 마!', '#ff9db5', 110); banner('모자를 전부 회수했다', '#cfd6ff'); m.hatPops = 0; breakAct(); return;
        }
        if (m.state === 'idle') {
          b.forcePose = null; face(b); b.y = GROUND;
          if (m.st <= 0) {
            const list = d.turn === 0 ? ['coin'] : d.turn === 1 ? ['rabbit'] : ['hats', 'hats', 'coin', 'hats', 'rabbit'];
            const next = d.turn < 2 ? list[0] : list[(d.turn - 2) % list.length];
            d.turn++;
            if (next === 'coin') go('show', 50);
            else if (next === 'rabbit') { m.hatOn = false; go('pull', 56); }
            else {
              if (!m.hats.some((h) => !h.temp)) { m.hats = HAT_ROWS(); banner('같은 색 리본의 모자는 이어져 있다', '#e8dcff'); emit('pad'); }
              d.n = 0; d.x = rng() < 0.6 ? 452 : 290; go('cards', 170);
            }
          }
          return;
        }
        if (m.state === 'show') {   // 빈 손 → 라그 머리 뒤에서 동전
          b.forcePose = 'show'; face(b);
          if (m.st === 30) num(b.x, b.y - 96, '아무것도 없지?', '#ffe9a8', 40);
          if (m.st <= 0) { d.cx = p.x; go('reach', 40); }
          return;
        }
        if (m.state === 'reach') {
          b.forcePose = 'throw';
          if (m.st > 6) d.cx = p.x;
          d.coinAt = { x: d.cx, y: p.y - 58 };
          if (m.st === 30) num(d.cx, p.y - 74, '✦', '#ffe45c', 24);
          if (m.st <= 0) {
            d.coinAt = null; emit('bell');
            add({ k: 'flick', x: d.cx, y: p.y - 58, update: (o) => o.t < 30 });
            d.caught = 0;
            coinDrop(clamp(p.x, 40, W - 40), 54, { catchable: true });
            go('watch', 260);
          }
          return;
        }
        if (m.state === 'watch') {   // 굴러오는 금화를 망토로 받기
          b.forcePose = d.caught ? 'bow' : null; face(b);
          if (d.caught) { d.bulge = d.caught; emit('applause'); go('caught', 56); }
          else if (m.st <= 0 || !m.objs.some((o) => o.k === 'coin')) go('idle', 40);
          return;
        }
        if (m.state === 'caught') {
          b.forcePose = m.st > 26 ? 'bow' : 'show';
          d.bulge = m.st > 26 ? d.caught * Math.min(1, (m.st - 26) / 20) : 0;
          if (m.st === 26) say('사라졌습니다!', '#ffe9a8', 44);
          if (m.st === 14) { num(p.x, 40, '…짤랑?', '#ffe45c', 40); emit('clang'); }
          if (m.st <= 0) { coinDrop(clamp(p.x, 40, W - 40), 30); say('사라진 건 다시 나타나는 법!', '#ffe9a8', 80); d.caught = 0; go('idle', 110); }
          return;
        }
        if (m.state === 'pull') {   // 모자 속에 팔을 넣고 끌어올림
          b.forcePose = m.st > 36 ? 'show' : 'tell'; d.pull = 1 - m.st / m.len;
          if (m.st === 44) num(b.x, b.y - 96, '아무것도 없지?', '#ffe9a8', 30);
          if (m.st === 22) { emit('drum'); num(b.x, b.y - 110, '무겁다…!', '#fff', 30); }
          if (m.st <= 0) { m.hatOn = true; d.pull = 0; rabbit(b); b.forcePose = 'show'; go('rabbit', 60); }
          return;
        }
        if (m.state === 'rabbit') {
          b.forcePose = m.st > 0 ? null : 'show';
          if (m.st < 40 && b.x < 530) walk(b, 540, 4);
          if (m.st === 30) say('크흠. 계획대로야.', '#ffe9a8', 60);
          if (!m.objs.some((o) => o.k === 'rabbit')) go('idle', 40);
          return;
        }
        if (m.state === 'cards') {   // 바닥 모자에 카드를 던지면 천장 모자에서 쏟아짐
          walk(b, d.x, 5);
          b.forcePose = m.st % 40 < 14 ? 'throw' : null; face(b);
          if (m.st % 34 === 0 && m.st > 30) {
            d.n++;
            add({ k: 'card', x: b.x, y: GROUND - 40, vx: (96 - b.x) / 34, vy: -6, r: 9, spin: 0, update(o) {
              o.x += o.vx; o.y += o.vy; o.vy += 0.36; o.spin += 0.35;
              if (portal(o)) { o.vx = (rng() - 0.5) * 3 + (Math.sign(G.player.x - o.x) || 1) * 1.4; o.vy = 3; o.out = true; }
              if (o.out && hurtBox(box(o.x, o.y, 14, 20), 7, o.x)) return false;
              return o.y < GROUND + 8 && o.x > -30 && o.x < W + 30;
            } });
            emit('swing', { heavy: false });
          }
          if (m.st === 120 && d.n % 2 === 0) { coinDrop(clamp(p.x, 40, W - 40), 30); }
          if (m.st <= 0) go('idle', 46);
        }
      },
      leave() { M().hats = []; },
    };

    // ---------- 시선 유도: 화려한 불사조 뒤에서 반대 손이 바닥을 접습니다 ----------
    function startMisdirect(b) {
      const m = M(), p = G.player, side = Math.sign(p.x - b.x) || -1;
      m.data.md = { side, caught: false };
      go('misdirect', 110); emit('drum'); say('자, 이쪽 불꽃을 보세요!', '#ffb347', 60);
    }
    function misdirect(b) {
      const m = M(), p = G.player, md = m.data.md, t = m.len - m.st;
      b.forcePose = 'throw'; b.dir = md.side; b.y = GROUND;
      md.t = t;
      const hand = { x: b.x - md.side * 40 - 14, y: b.y - 50, w: 28, h: 30 };
      md.hand = hand;
      if (t < 62 && struck('hand', hand)) {
        m.handCaught++; md.caught = true; m.daze = 60; num(b.x, b.y - 100, '앗 뜨거!', '#ffb347', 50); smack(26, 60, 'ghost');
        say(m.handCaught >= 3 ? '(휘파람) 난 아무것도 안 했어~' : '…봤어?', '#cfd6ff', 90);
        return true;
      }
      if (t === 62) {   // 바닥이 접힘(라그가 물러날 쪽)
        const x = clamp(p.x - md.side * -46 - 45, 0, W - 90);
        m.holes.push({ x, w: 90, life: 120, open: false, fold: 0 });
        emit('tell');
      }
      for (const h of m.holes) if (h.fold !== undefined) { h.fold++; h.open = h.fold > 26; }
      if (t === 70) {
        add({ k: 'phoenix', x: b.x + md.side * 30, y: GROUND - 22, vx: md.side * 7.5, r: 30, update(o) {
          o.x += o.vx; hurtBox(box(o.x, o.y, 54, 30), 12, o.x - o.vx);
          return o.x > -80 && o.x < W + 80;
        } });
        emit('boom');
      }
      if (m.st <= 0) go('idle', 34);
      return false;
    }

    // ---------- 지팡이 ----------
    const wand = {
      enter() { M().data = { turn: 0, breaks: 0 }; },
      step(b) {
        const m = M(), p = G.player, d = m.data;
        d.wand = null;
        if (m.state === 'idle') {
          b.forcePose = null; b.y = GROUND; b.rot = 0; face(b); walk(b, clamp(p.x + (p.x < W / 2 ? 170 : -170), 60, W - 60), 2.6);
          if (m.st <= 0) { const list = ['thrust', 'vault', 'spin']; d.move = list[d.turn++ % 3]; face(b); d.dir = b.dir; go(d.move === 'spin' ? 'spinTell' : d.move === 'vault' ? 'plant' : 'thrustTell', d.move === 'thrust' ? 36 : 28); if (d.move === 'spin') d.dir = b.x < W / 2 ? 1 : -1; }
          return;
        }
        if (m.state === 'thrustTell') {
          b.forcePose = 'tell'; d.wand = { x0: b.x + d.dir * 16, y: GROUND - 30, x1: b.x + d.dir * (16 + 30), glow: m.st % 8 < 4 };
          if (m.st === 20) num(b.x, b.y - 92, '후—', '#fff', 26);
          if (m.st <= 0) { go('thrust', 34); emit('swing', { heavy: true }); }
          return;
        }
        if (m.state === 'thrust') {
          const t = m.len - m.st, len = t < 10 ? t * 40 : t < 22 ? 400 : Math.max(30, 400 - (t - 22) * 34);
          b.forcePose = 'throw'; d.wand = { x0: b.x + d.dir * 16, y: GROUND - 30, x1: b.x + d.dir * (16 + len) };
          const x0 = Math.min(d.wand.x0, d.wand.x1), x1 = Math.max(d.wand.x0, d.wand.x1);
          if (t < 26) hurtBox({ x: x0, y: GROUND - 36, w: x1 - x0, h: 12 }, 12, b.x);
          if (m.st <= 0) go('idle', 34);
          return;
        }
        if (m.state === 'plant') {
          b.forcePose = 'tell'; d.wand = { x0: b.x + d.dir * 14, y: b.y - 30, x1: b.x + d.dir * 22, y1: GROUND };
          if (m.st <= 0) { d.from = b.x; d.to = clamp(p.x, 40, W - 40); go('vault', 46); emit('jump'); m.holes = []; }
          return;
        }
        if (m.state === 'vault') {   // 장대높이뛰기 → 발차기
          const q = k();
          b.x = lerp(d.from, d.to, q); b.y = GROUND - Math.sin(q * Math.PI) * 170; b.forcePose = q > 0.5 ? 'throw' : 'tell'; b.rot = q > 0.5 ? d.dir * 0.6 : -d.dir * 0.3;
          if (q < 0.35) d.wand = { x0: b.x, y: b.y - 20, x1: d.from + d.dir * 22, y1: GROUND };
          d.spot = d.to;
          hurtBox(box(b.x, b.y - 30, 44, 50), 13, b.x);
          if (m.st <= 0) { b.y = GROUND; b.rot = 0; d.spot = null; quake(14); emit('boom'); hurtBox(box(d.to, GROUND - 20, 96, 40), 12, d.to); go('idle', 44); }
          return;
        }
        if (m.state === 'spinTell') {
          b.forcePose = 'tell'; d.wand = { x0: b.x - 40, y: GROUND - 22, x1: b.x + 40 };
          if (m.st <= 0) { d.from = b.x; go('spin', 130); emit('swing', { heavy: true }); }
          return;
        }
        if (m.state === 'spin') {   // 가로지르며 길어지다가 양쪽 벽에 걸림
          const t = m.len - m.st;
          b.x += d.dir * 2.6; b.x = clamp(b.x, 60, W - 60); b.forcePose = 'snap';
          const half = 36 + t * 3.1, swing = Math.abs(Math.cos(t * 0.35));
          d.wand = { x0: b.x - half * Math.max(0.25, swing), y: GROUND - 22, x1: b.x + half * Math.max(0.25, swing), blur: true };
          hurtBox({ x: d.wand.x0, y: GROUND - 28, w: d.wand.x1 - d.wand.x0, h: 14 }, 11, b.x);
          if (b.x - half <= 0 && b.x + half >= W) { d.cx = b.x; go('stuck', 130); emit('clang'); quake(16); say('어? 어어?', '#fff', 50); }
          else if (m.st <= 0) go('idle', 40);
          return;
        }
        if (m.state === 'stuck') {   // 지팡이는 걸리고 몸만 헛돎. 가운데를 치면 천장까지
          const t = m.len - m.st;
          b.x = d.cx; b.y = GROUND - 70 + Math.sin(t * 0.45) * 26 + 26; b.rot = t * 0.45; b.forcePose = 'hurt';
          d.wand = { x0: 0, y: GROUND - 44, x1: W, stuck: true };
          if (struck('wandmid', box(d.cx, GROUND - 44, 70, 34))) {
            d.breaks++; go('launch', 50); emit('clang'); banner('반동으로 튕겨 올랐다!', '#8be8a8');
          } else if (m.st <= 0) { b.rot = 0; b.y = GROUND; go('idle', 40); }
          return;
        }
        if (m.state === 'launch') {
          const q = k();
          b.rot = q * Math.PI * 6; b.y = q < 0.45 ? lerp(GROUND - 50, 40, q / 0.45) : lerp(40, GROUND, (q - 0.45) / 0.55);
          if (m.st === Math.floor(m.len * 0.55)) { quake(14); emit('boom'); fx({ type: 'burst', x: b.x, y: 40, r: 60, t: 16, life: 16, color: '#fff' }); }
          if (m.st <= 0) {
            b.rot = 0; b.y = GROUND; smack(56, 80, 'ghost');
            if (d.breaks >= 2) { m.data.broken = true; breakAct('내 지팡이가…!'); }
          }
        }
      },
      wake(b) { b.rot = 0; b.y = GROUND; },
    };

    // ---------- 끝없는 손수건 ----------
    const PILLARS = [196, 448];
    const hanky = {
      enter() { M().data = { turn: 0, wraps: [0, 0], tangles: 0, pillars: PILLARS, len: 0 }; },
      step(b) {
        const m = M(), p = G.player, d = m.data;
        if (d.taut > 0) {   // 팽팽해진 천은 트램펄린
          d.taut--;
          if (p.vy >= 0 && p.y >= GROUND - 92 && p.y <= GROUND - 78 && p.x > PILLARS[0] && p.x < PILLARS[1] && !(p.drop > 0)) { p.y = GROUND - 92; p.vy = -12; p.jumps = 0; d.bounce = 14; emit('pad'); }
          if (d.bounce > 0) d.bounce--;
        }
        d.cloth = null;
        if (m.state === 'idle') {
          b.forcePose = null; b.y = GROUND; face(b); walk(b, p.x < W / 2 ? 540 : 100, 3.2);
          if (m.st <= 0) {
            const t = d.turn++;
            if (t === 0) go('pull', 70);
            else if (t % 4 === 3) startMisdirect(b);
            else { d.kind = t % 2 ? 'wrap' : 'slam'; face(b); d.dir = b.dir; d.hy = clamp(p.y - 24, 110, GROUND - 20); go('tell', 34); }
          }
          return;
        }
        if (m.state === 'misdirect') { misdirect(b); return; }
        if (m.state === 'pull') {   // 끝없이 뽑아냄
          b.forcePose = 'yank'; d.len = (m.len - m.st) * 5; face(b);
          d.cloth = { kind: 'pile', x: b.x + b.dir * 18, len: d.len, dir: b.dir };
          if (m.st % 16 === 0) emit('swing', { heavy: false });
          if (m.st <= 0) { say('아직도 나와!', '#ffe9a8', 40); go('idle', 14); }
          return;
        }
        if (m.state === 'tell') {
          b.forcePose = d.kind === 'slam' ? 'show' : 'yank'; b.dir = d.dir;
          d.cloth = { kind: d.kind === 'slam' ? 'up' : 'back', x: b.x, dir: d.dir, y: d.hy };
          if (m.st <= 0) {
            emit('swing', { heavy: true });
            if (d.kind === 'slam') {
              quake(10); emit('boom');
              add({ k: 'cwave', x: b.x + d.dir * 30, y: GROUND, vx: d.dir * 6.4, update(o) { o.x += o.vx; hurtBox(box(o.x, o.y - 17, 40, 34), 11, o.x - o.vx); return o.x > -40 && o.x < W + 40; } });
              go('after', 26);
            } else { d.reach = 0; d.done = false; go('wrap', 44); }
          }
          return;
        }
        if (m.state === 'wrap') {
          const t = m.len - m.st;
          b.forcePose = 'throw'; b.dir = d.dir;
          const full = Math.min(1, t / 14) * 520;
          // 기둥이 라그보다 앞에 있으면 기둥에 감깁니다.
          const i = PILLARS.findIndex((x) => (x - b.x) * d.dir > 30 && (p.x - x) * d.dir > 12 && Math.abs(x - b.x) <= full);
          let end = b.x + d.dir * full;
          if (i >= 0) { end = PILLARS[i]; if (!d.done) { d.done = true; d.wraps[i]++; banner('기둥에 감겼다! (' + d.wraps[i] + '/3)', '#8be8a8'); emit('clang'); } }
          d.cloth = { kind: 'line', x: b.x + d.dir * 18, x1: end, y: d.hy, wrapAt: i >= 0 ? PILLARS[i] : null };
          if (i < 0 && !d.done && overlap(body(), { x: Math.min(b.x, end), y: d.hy - 6, w: Math.abs(end - b.x), h: 12 })) {
            d.done = true;
            if (hurtPlayer(6, b.x)) { p.vx = -d.dir * 11; p.vy = -4; num(p.x, p.y - 60, '휘감겼다!', '#ff9db5', 40); }
          }
          if (m.st <= 0) {
            const full3 = d.wraps.findIndex((n) => n >= 3);
            if (full3 >= 0) { d.at = full3; d.wraps[full3] = 0; say('으라차—!', '#ffe9a8', 40); go('yank', 40); }
            else go('after', 20);
          }
          return;
        }
        if (m.state === 'yank') {   // 잡아당기자 자기가 기둥으로
          const q = k(), px = PILLARS[d.at];
          if (m.st === m.len - 1) d.from = b.x;
          b.forcePose = q < 0.45 ? 'yank' : 'flat'; b.x = q < 0.45 ? b.x : lerp(d.from, px, Math.min(1, (q - 0.45) / 0.3));
          d.cloth = { kind: 'line', x: b.x, x1: px, y: GROUND - 34, wrapAt: px };
          if (m.st === Math.floor(m.len * 0.25)) { quake(20); emit('boom'); smack(64, 100, 'ghost'); d.tangles++; d.taut = 300; banner('팽팽해진 손수건 — 올라타 튀어 보자', '#e8dcff'); if (d.tangles >= 2) breakAct('손수건이 다 엉켰어!'); }
          if (m.st <= 0) go('idle', 40);
          return;
        }
        if (m.state === 'after') { b.forcePose = 'tell'; if (m.st <= 0) go('idle', 30); }
      },
      during() { const d = M().data; if (d.taut > 0) d.taut--; },
    };

    // ---------- 비둘기 ----------
    function dove(i, total) {
      return add({ k: 'dove', i, total, x: 0, y: -20, a: i * 2.39, update(o) {
        const p = G.player, d = M().data;
        o.a += 0.035 + o.i * 0.0015;
        const tx = d.merge ? W / 2 + Math.cos(o.a * 3) * 20 : p.x + Math.cos(o.a) * (70 + 20 * Math.sin(o.a * 2.3));
        const ty = d.merge ? 110 + Math.sin(o.a * 3) * 18 : p.y - 60 + Math.sin(o.a) * 34;
        o.x += (tx - o.x) * 0.07; o.y += (ty - o.y) * 0.07;
        if (struck('dove' + o.i, box(o.x, o.y, 22, 18))) { fx({ type: 'embers', x: o.x, y: o.y, n: 6, spread: 30, up: 30, color: '#e8e8ff', t: 24, life: 24 }); return false; }
        if (!d.merge && o.t > 40) hurtBox(box(o.x, o.y, 12, 10), 4, o.x);
        return !d.gone;
      } });
    }
    const doves = {
      enter() { M().data = { crashes: 0, turn: 0 }; },
      step(b) {
        const m = M(), p = G.player, d = m.data;
        if (m.state === 'idle') {
          b.forcePose = null; b.y = GROUND; face(b); m.hidden = false;
          if (m.st <= 0) {
            if (d.turn++ % 3 === 2) startMisdirect(b);
            else { d.count = 0; d.merge = false; d.gone = false; go('clap', 190); }
          }
          return;
        }
        if (m.state === 'misdirect') { misdirect(b); return; }
        if (m.state === 'clap') {   // 손뼉마다 1·2·4·8
          const t = m.len - m.st;
          b.forcePose = t % 45 < 16 ? 'show' : null; face(b);
          if (t === 10 || t === 55 || t === 100 || t === 145) {
            const n = t === 10 ? 1 : d.count;
            for (let i = 0; i < n; i++) dove(d.count + i, 8);
            d.count += n; num(b.x, b.y - 96, '짝! ×' + d.count, '#fff', 30); emit('pad');
          }
          if (m.st <= 0) { d.merge = true; say('모두 모여!', '#e8e8ff', 40); go('merge', 70); }
          return;
        }
        if (m.state === 'merge') {
          b.forcePose = 'show';
          if (m.st === 20) { fx({ type: 'burst', x: b.x, y: b.y - 30, r: 40, t: 14, life: 14, color: '#fff' }); }
          if (m.st <= 0) {
            d.gone = true; m.hidden = true;   // 추랑이는 비둘기 심장부에 들어가 조종 중
            d.bird = { x: W / 2, y: 100, tilt: 0, L: 0, R: 0, flap: 0 };
            d.t = 0; go('bird', 900);
          }
          return;
        }
        if (m.state === 'bird') {
          const bd = d.bird, t = ++d.t;
          bd.flap = t % 70;
          const cyc = t % 210;
          if (cyc < 130) { bd.x += clamp(p.x - bd.x, -1.2, 1.2); bd.y += (96 - bd.y) * 0.06; }
          if (bd.flap >= 40 && cyc < 130) { p.vx += (Math.sign(p.x - bd.x) || 1) * 0.5; if (bd.flap === 40) { emit('swing', { heavy: true }); num(bd.x, bd.y + 40, '퍼덕!', '#fff', 26); } }
          if (cyc === 130) { d.dive = clamp(p.x, 50, W - 50); emit('tell'); }
          if (cyc >= 130 && cyc < 164) bd.y += (70 - bd.y) * 0.1;
          if (cyc >= 164 && cyc < 184) { bd.x += (d.dive - bd.x) * 0.25; bd.y += (GROUND - 40 - bd.y) * 0.22; hurtBox(box(bd.x, bd.y + 20, 56, 50), 15, bd.x); if (cyc === 182) { quake(14); emit('boom'); } }
          if (cyc >= 184) bd.y += (96 - bd.y) * 0.05; if (cyc === 0) d.dive = null;
          b.x = bd.x; b.y = bd.y + 30;
          // 날개: 한쪽만 집중해서 치면 기울어 추락
          const low = bd.y > GROUND - 120 ? 0 : 40;
          for (const [side, key] of [[-1, 'L'], [1, 'R']]) {
            const wing = box(bd.x + side * 74, bd.y + low * 0.6 + bd.tilt * side * 6, 84, 62 + low);
            if (struck('wing' + key + Math.floor(t / 24), wing)) {
              bd[key]++; bd.tilt = (bd.R - bd.L);
              fx({ type: 'embers', x: wing.x + 42, y: wing.y + 30, n: 14, spread: 60, up: 40, color: '#e8e8ff', t: 30, life: 30 });
              num(bd.x + side * 74, bd.y - 20, side < 0 ? '왼날개!' : '오른날개!', '#8be8a8', 30);
            }
          }
          if (Math.abs(bd.tilt) >= 3) { d.crashAt = bd.x + Math.sign(bd.tilt) * 50; go('crash', 40); say('어, 어, 어—!', '#fff', 40); return; }
          if (m.st <= 0) { m.hidden = false; b.y = GROUND; d.bird = null; go('idle', 40); }
          return;
        }
        if (m.state === 'crash') {
          const bd = d.bird, q = k();
          bd.x = lerp(bd.x, d.crashAt, 0.08); bd.y = lerp(bd.y, GROUND - 30, q); bd.tilt = Math.sign(bd.tilt) * (3 + q * 5);
          b.x = bd.x; b.y = bd.y + 30;
          if (m.st <= 0) {
            d.bird = null; m.hidden = false; b.x = clamp(d.crashAt, 60, W - 60); b.y = GROUND; quake(20); emit('boom');
            fx({ type: 'embers', x: b.x, y: GROUND - 20, n: 40, spread: 190, up: 120, color: '#e8e8ff', t: 50, life: 50 });
            d.crashes++; smack(58, 150, 'ghost'); say('(비둘기 분장) …퍼덕?', '#ff9db5', 100);
            if (d.crashes >= 2) breakAct('비둘기들이 퇴근했어!');
            else go('idle', 30);
          }
        }
      },
      leave() { M().data.gone = true; M().hidden = false; },
    };

    // ---------- 카드 고르기 ----------
    const FACES = ['coin', 'rabbit', 'hat', 'hammer', 'me', 'coin', 'rabbit', 'hammer'];
    function manifest(face, b) {
      const p = G.player;
      if (face === 'coin') { coinDrop(clamp(p.x, 40, W - 40), 34); return; }
      if (face === 'coins') { for (let i = 0; i < 4; i++) coinDrop(clamp(p.x + (i - 1.5) * 110, 40, W - 40), 34 + i * 12, { r: 22 }); return; }
      if (face === 'rabbit') { const s = p.x < W / 2 ? 1 : -1; add({ k: 'rabbit', x: s > 0 ? W + 40 : -40, y: GROUND - 10, vx: -s * 8.5, pose: 'jump', sideways: true, delay: 26, update(o) { if (o.t < o.delay) return true; o.x += o.vx; hurtBox(box(o.x, o.y - 24, 50, 44), 13, o.x - o.vx); return o.x > -60 && o.x < W + 60; } }); return; }
      if (face === 'hat') { M().hats = [hat(clamp(p.x, 60, W - 60), GROUND, 'up', 0), hat(clamp(b.x, 60, W - 60), 100, 'down', 0)]; banner('모자가 생겼다 — 망치를 넣어 보자', '#8be8a8'); return; }
      if (face === 'hammer') { add({ k: 'bighammer', x: clamp(p.x, 60, W - 60), update(o) { if (o.t === 40) { quake(16); emit('boom'); hurtBox(box(o.x, GROUND - 24, 90, 48), 15, o.x); } return o.t < 66; } }); emit('tell'); return; }
      add({ k: 'clone', x: b.x, y: GROUND, vx: (Math.sign(p.x - b.x) || -1) * 7, delay: 24, update(o) { if (o.t < o.delay) return true; o.x += o.vx; hurtBox(box(o.x, o.y - 26, 40, 52), 12, o.x - o.vx); return o.x > -50 && o.x < W + 50; } });
    }
    function spill(b) {
      const m = M(), d = m.data;
      d.show = null; d.sleeve = false; d.spills++;
      const faces = ['rabbit', 'coin', 'hat', 'coin', 'rabbit'];
      d.floor = faces.map((f, i) => ({ face: f, x: clamp(b.x - 200 + i * 100, 40, W - 40), y: GROUND - 8, t: 0, gone: false }));
      say('앗! 내 카드!', '#ff9db5', 70); banner('바닥의 카드를 먼저 쳐라!', '#8be8a8'); emit('clang');
      go('gather', 220);
    }
    const cards = {
      enter() { M().data = { turn: 0, spills: 0, ring: null, floor: null }; },
      step(b) {
        const m = M(), p = G.player, d = m.data;
        if (m.state === 'idle') {
          b.forcePose = null; b.y = GROUND; face(b); walk(b, p.x < W / 2 ? 480 : 160, 3);
          if (m.st <= 0) { if (d.turn++ % 4 === 3) startMisdirect(b); else go('shuffle', 56); }
          return;
        }
        if (m.state === 'misdirect') { misdirect(b); return; }
        if (m.state === 'shuffle') {
          b.forcePose = 'yank'; d.fall = m.len - m.st;
          if (m.st % 10 === 0) emit('swing', { heavy: false });
          if (m.st <= 0) { d.fall = 0; d.ring = FACES.map((f, i) => ({ face: f, a: i / FACES.length * Math.PI * 2, out: 0 })); d.cx = p.x; d.cy = p.y - 30; say('한 장 골라 보세요.', '#ffe9a8', 70); go('ring', 190); }
          return;
        }
        if (m.state === 'ring') {
          b.forcePose = 'show'; face(b);
          const t = m.len - m.st, r = 40 + Math.min(1, t / 24) * 52;
          d.cx += clamp(p.x - d.cx, -1.6, 1.6); d.cy += clamp(p.y - 30 - d.cy, -2, 2);
          d.cx = clamp(d.cx, 128, W - 128); for (const card of d.ring) { card.a += 0.012 + d.turn * 0.002; card.x = d.cx + Math.cos(card.a) * r * 1.2; card.y = Math.min(GROUND - 14, d.cy + Math.sin(card.a) * r * 0.8); }
          for (let i = 0; i < d.ring.length; i++) {
            const card = d.ring[i];
            if (t > 24 && struck('pick' + i, box(card.x, card.y, 24, 32), true)) {
              d.pick = card.face; d.cheat = rng() < 0.65; d.ring = null; emit('bell'); stop(8);
              d.show = { face: card.face }; go('reveal', 84); return;
            }
          }
          if (m.st <= 0) {   // 안 고르면 전부 달려듦
            for (const card of d.ring) add({ k: 'card', x: card.x, y: card.y, vx: (p.x - card.x) / 26, vy: (p.y - 24 - card.y) / 26, r: 9, spin: 0, update(o) { o.x += o.vx; o.y += o.vy; o.spin += 0.4; hurtBox(box(o.x, o.y, 12, 16), 6, o.x); return o.t < 34; } });
            d.ring = null; go('idle', 60);
          }
          return;
        }
        if (m.state === 'reveal') {   // 바꿔치기: 소매 모서리와 반짝임이 전조
          const t = m.len - m.st;
          b.forcePose = 'show'; face(b);
          d.sleeve = d.cheat && t > 16; d.spark = d.cheat && t > 26 && t < 40;
          if (d.cheat && t === 34) { d.show = { face: 'coins' }; d.pick = 'coins'; say('어라, 이거였던가?', '#ffe9a8', 50); }
          if (m.st <= 0) { d.sleeve = false; const f = d.pick; d.show = null; manifest(f, b); go('after', 70); }
          return;
        }
        if (m.state === 'gather') {   // 허겁지겁 주워 담기
          b.forcePose = 'tell'; const next = d.floor.find((q) => !q.gone);
          if (next) { walk(b, next.x, 2.2); if (m.st % 40 === 0 && Math.abs(b.x - next.x) < 30) next.gone = true; }
          for (let i = 0; i < d.floor.length; i++) {
            const card = d.floor[i];
            card.t++;
            if (card.gone || card.used) continue;
            if (struck('floor' + i, box(card.x, card.y - 6, 26, 24))) {
              card.used = true; card.gone = true; banner(card.face === 'rabbit' ? '토끼 카드!' : card.face === 'coin' ? '금화 카드!' : '모자 카드!', '#ffe45c');
              if (card.face === 'rabbit') add({ k: 'rabbit', x: b.x > W / 2 ? -40 : W + 40, y: GROUND - 10, vx: b.x > W / 2 ? 10 : -10, pose: 'jump', sideways: true, update(o) { o.x += o.vx; const z = boss(); if (z && !o.done && Math.abs(o.x - z.x) < 30) { o.done = true; smack(44, 60, 'ghost'); } return o.x > -60 && o.x < W + 60; } });
              if (card.face === 'coin') add({ k: 'coin', r: 34, x: b.x, y: -40, vy: 8, angle: 0, phase: 'fall2', update(o) { o.y += o.vy; o.vy = Math.min(16, o.vy + 0.9); const z = boss(); if (z) o.x += clamp(z.x - o.x, -6, 6); if (o.y >= GROUND - 40) { smack(52, 80, 'ghost'); return false; } return true; } });
              if (card.face === 'hat') manifest('hat', b);
            }
          }
          if (m.st <= 0 || d.floor.every((q) => q.gone)) { d.floor = null; if (d.spills >= 2) breakAct('카드가 엉망이야!'); else go('idle', 40); }
          return;
        }
        if (m.state === 'after') { b.forcePose = null; if (m.st <= 0) { m.hats = []; go('idle', 30); } }
      },
      hit(b, dmg) { const m = M(), d = m.data; if (m.state === 'reveal' && d.cheat && m.len - m.st > 16) spill(b); return dmg; },
      leave() { M().hats = []; },
    };

    // ---------- 그림자 ----------
    const shadow = {
      enter() { M().data = { got: 0, lamp: 320, sh: null, cool: 0, wallT: 0, queue: [], lampCool: 0 }; },
      step(b) {
        const m = M(), p = G.player, d = m.data;
        if (m.state === 'idle') {
          b.forcePose = null; b.y = GROUND; face(b);
          if (m.st <= 0) go(d.sh ? 'lampman' : 'peel', d.sh ? 260 : 60);
        } else if (m.state === 'peel') {
          b.forcePose = 'tell'; d.peel = (m.len - m.st) / m.len;
          if (m.st === 40) say('이 그림자, 잠깐 빌릴게.', '#cfd6ff', 50);
          if (m.st <= 0) { d.peel = 0; d.sh = { x: b.x, y: GROUND, stick: 30 }; b.forcePose = 'throw'; emit('swing', { heavy: true }); go('lampman', 260); }
        } else if (m.state === 'lampman') {   // 조명을 돌려 그림자 길이를 조절
          walk(b, d.lamp < W / 2 ? 70 : W - 70, 3); b.forcePose = m.st % 60 < 30 ? 'show' : null; face(b);
          if (m.st % 110 === 60) { startMisdirect(b); return; }
          if (m.st <= 0) go('idle', 20);
        } else if (m.state === 'misdirect') misdirect(b);
        this.during(b);
      },
      during(b) {
        const m = M(), p = G.player, d = m.data;
        d.lamp = 320 + Math.sin(m.actT / 110) * 250;
        if (d.cool > 0) d.cool--; if (d.lampCool > 0) d.lampCool--;
        const sh = d.sh;
        // 조명 자체를 치면 빛이 돌아가 그림자가 주인에게 달라붙음
        if (sh && d.lampCool === 0 && struck('lamp' + Math.floor(m.actT / 90), box(d.lamp, 196, 44, 60))) {
          d.lampCool = 120; d.sh = null; d.got++; smack(48, 90, 'ghost'); banner('조명을 돌렸다 — 그림자가 주인을 덮친다!', '#8be8a8');
          fx({ type: 'burst', x: b.x, y: b.y - 30, r: 60, t: 18, life: 18, color: '#2a1b40', spokes: 16 });
          if (d.got >= 3) breakAct('내 그림자가 말을 안 들어!');
          return;
        }
        if (!sh) return;
        if (sh.stick > 0) { sh.stick--; sh.x += (p.x - sh.x) * 0.2; return; }
        const overhead = Math.abs(d.lamp - p.x) < 34;
        const away = Math.sign(p.x - d.lamp) || 1, lead = overhead ? 0 : away * (48 + Math.min(60, Math.abs(p.x - d.lamp) * 0.18)) + p.vx * 14;
        sh.x += (clamp(p.x + lead, 30, W - 30) - sh.x) * 0.12; sh.y = GROUND; sh.short = overhead; sh.len = overhead ? 0.3 : Math.min(1.6, 0.6 + Math.abs(p.x - d.lamp) / 240);
        // 조명이 머리 위일 때 내려찍으면 고정
        if (overhead && ((p.attack && p.attack.t === p.attack.def.wind) || (p.plunge && p.y > GROUND - 24))) {
          d.sh = null; d.got++; m.daze = 0; b.x = clamp(p.x + (p.x < W / 2 ? 60 : -60), 50, W - 50); smack(58, 130, 'ghost');
          banner('그림자를 바닥에 박았다 — 추랑이가 끌려온다!', '#8be8a8'); fx({ type: 'ring', x: p.x, y: GROUND - 4, r: 60, t: 20, color: '#fff2a8' });
          if (d.got >= 3) breakAct('그림자가 안 떨어져!');
          return;
        }
        // 앞길을 막음
        if (d.wallT > 0) { d.wallT--; if (Math.abs(p.x - d.wallX) < 16 && p.y > GROUND - 46) { p.x = d.wallX + (p.x < d.wallX ? -16 : 16); p.vx = 0; } }
        else if (m.actT % 170 === 0 && !overhead) { d.wallX = clamp(p.x + p.facing * 56, 30, W - 30); d.wallT = 60; }
        // 점프하면 바닥에서 손이 솟아 발목
        if (d.cool === 0 && !p.onGround && p.y < GROUND - 26 && !overhead) { d.cool = 100; add({ k: 'grab', x: p.x, update(o) { if (o.t === 24) { if (hurtBox(box(o.x, GROUND - 46, 30, 92), 8, o.x)) G.player.vy = 8; emit('swing', { heavy: false }); } return o.t < 40; } }); }
        // 망치를 들면 그림자도 반대쪽에서
        if (p.attack && p.attack.t === 2 && !overhead) d.queue.push({ t: 24, x: clamp(p.x + p.facing * 52, 30, W - 30), dir: -p.facing });
        for (const q of d.queue.slice()) { if (--q.t === 0) { add({ k: 'shswing', x: q.x, dir: q.dir, update: (o) => o.t < 14 }); hurtBox(box(q.x + q.dir * 26, GROUND - 28, 54, 56), 8, q.x); d.queue.splice(d.queue.indexOf(q), 1); emit('swing', { heavy: true }); } }
      },
      leave() { M().data.sh = null; },
    };

    // ---------- 거울 미로 ----------
    const MIRRORS = [96, 320, 544];
    function cresc(x, y, dir, mine) { return add({ k: 'cres', x, y, dir, mine, vx: dir * 8, update(o) { o.x += o.vx; if (!o.mine) hurtBox(box(o.x, o.y, 24, 36), 9, o.x - o.vx); return !o.dead2 && o.x > -40 && o.x < W + 40; } }); }
    function crack(i, n) {
      const m = M(), d = m.data, mir = d.mirrors[i], b = boss();
      if (mir.cracks >= 2) return;
      mir.cracks = Math.min(2, mir.cracks + n); emit('clang'); quake(12);
      fx({ type: 'burst', x: mir.x, y: GROUND - 80, r: 60, t: 16, life: 16, color: '#dff6ff', spokes: 14 });
      if (mir.cracks >= 2) banner('거울이 깨졌다!', '#8be8a8');
      if (d.in === i) { m.hidden = false; b.x = mir.x; b.y = GROUND; smack(34, 80, 'ghost'); say('앗, 거기 있는 걸 어떻게!', '#ff9db5', 60); d.in = -1; go('idle', 90); }
    }
    const mirror = {
      enter(b) { M().data = { mirrors: MIRRORS.map((x) => ({ x, cracks: 0 })), in: -1, q: [], slide: 0 }; M().mirrorRag = true; b.x = 320; },
      step(b) {
        const m = M(), p = G.player, d = m.data;
        d.slide++;
        const alive = d.mirrors.map((q, i) => (q.cracks < 2 ? i : -1)).filter((i) => i >= 0);
        if (!d.storm && !alive.length) { d.storm = 1; m.mirrorRag = null; m.hidden = false; b.y = GROUND; say('…조각이 더 많아졌네?', '#dff6ff', 90); go('shards', 300); return; }
        if (m.state === 'idle') {
          b.forcePose = null; face(b);
          if (m.st <= 0 && alive.length) { d.in = alive[Math.floor(rng() * alive.length)]; m.hidden = true; b.x = d.mirrors[d.in].x; b.y = GROUND; emit('pad'); d.act = rng() < 0.55 ? 'cards' : 'poke'; go('peek', 34); }
        } else if (m.state === 'peek') {
          b.forcePose = 'tell';
          if (m.st <= 0) go(d.act, d.act === 'cards' ? 56 : 46);
        } else if (m.state === 'cards') {
          b.forcePose = 'throw';
          if (m.st % 18 === 0) { const x = b.x, y = GROUND - 60; add({ k: 'card', x, y, vx: (p.x - x) / 34, vy: (p.y - 24 - y) / 34, r: 9, spin: 0, update(o) { o.x += o.vx; o.y += o.vy; o.spin += 0.4; if (hurtBox(box(o.x, o.y, 12, 16), 8, o.x - o.vx)) return false; return o.t < 80; } }); emit('swing', { heavy: false }); }
          if (m.st <= 0) go('idle', 40);
        } else if (m.state === 'poke') {
          const t = m.len - m.st;
          if (t === 1) d.dir = Math.sign(p.x - b.x) || 1;
          b.forcePose = 'throw'; b.dir = d.dir;
          const len = t < 18 ? 30 : t < 28 ? 30 + (t - 18) * 30 : 30;
          d.wand = { x0: b.x, y: GROUND - 34, x1: b.x + d.dir * len, glow: t < 18 && t % 6 < 3 };
          if (t >= 18 && t < 30) hurtBox({ x: Math.min(b.x, d.wand.x1), y: GROUND - 40, w: len, h: 12 }, 10, b.x);
          if (m.st <= 0) { d.wand = null; go('idle', 40); }
        } else if (m.state === 'shards') {   // 조각이 하나씩, 그다음 구체가 되어 조여 옴
          const t = m.len - m.st;
          b.forcePose = 'show';
          if (t < 160 && t % 16 === 0) { const x = 40 + rng() * (W - 80); add({ k: 'shard', x, y: 70 + rng() * 90, vx: 0, vy: 0, a: rng() * 6, update(o) { o.a += 0.2; if (o.t === 30) { const dx = G.player.x - o.x, dy = G.player.y - 24 - o.y, l = Math.hypot(dx, dy) || 1; o.vx = dx / l * 9; o.vy = dy / l * 9; emit('swing', { heavy: false }); } o.x += o.vx; o.y += o.vy; if (struck('sh' + o.x + o.t, box(o.x, o.y, 18, 18))) return false; if (o.t > 30 && hurtBox(box(o.x, o.y, 8, 8), 7, o.x - o.vx)) return false; return o.t < 110; } }); }
          if (t === 170) { d.sphere = { x: p.x, y: p.y - 24, r: 130, gone: new Array(14).fill(false) }; banner('조각을 깨서 구멍을 뚫어라!', '#dff6ff'); emit('tell'); }
          const sp = d.sphere;
          if (sp) {
            sp.r -= 0.95; sp.x += clamp(p.x - sp.x, -0.5, 0.5); sp.y += clamp(p.y - 24 - sp.y, -0.5, 0.5);
            for (let i = 0; i < 14; i++) {
              if (sp.gone[i]) continue;
              const a = i / 14 * Math.PI * 2 + t * 0.008;
              if (struck('sp' + i, box(sp.x + Math.cos(a) * sp.r, sp.y + Math.sin(a) * sp.r, 22, 22))) { sp.gone[i] = true; emit('clang'); }
            }
            if (sp.r <= 34) {
              const gap = sp.gone.filter(Boolean).length >= 3;
              if (!gap) { p.invuln = 0; hurtPlayer(20, sp.x); quake(18); } else banner('구멍으로 빠져나왔다!', '#8be8a8');
              d.sphere = null; breakAct(gap ? '내 구슬이!' : '마술 성공!');
              return;
            }
          }
          if (m.st <= 0) breakAct();
          return;
        }
        // 거울 속 라그: 같은 공격을 반대편에서. 두 파동이 부딪히는 자리를 거울 앞으로 옮기세요.
        if (!d.storm && p.attack && p.attack.t === p.attack.def.wind) { cresc(p.x + p.facing * 20, p.y - 24, p.facing, true); d.q.push({ t: 26, x: W - p.x, y: p.y - 24, dir: -p.facing }); }
        if (!d.storm && p.cast && p.cast.t === 1) { d.q.push({ t: 34, x: W - p.x, y: p.y - 24, dir: -p.facing, big: true }); }
        for (const q of d.q.slice()) if (--q.t <= 0) { cresc(q.x + q.dir * 20, q.y, q.dir, false); d.q.splice(d.q.indexOf(q), 1); emit('swing', { heavy: true }); }
        const mine = m.objs.filter((o) => o.k === 'cres' && o.mine && !o.dead2), theirs = m.objs.filter((o) => o.k === 'cres' && !o.mine && !o.dead2);
        for (const a of mine) for (const z of theirs) {
          if (a.dead2 || z.dead2 || Math.abs(a.x - z.x) > 18 || Math.abs(a.y - z.y) > 40) continue;
          a.dead2 = z.dead2 = true;
          const x = (a.x + z.x) / 2;
          fx({ type: 'burst', x, y: a.y, r: 80, t: 20, life: 20, color: '#dff6ff', spokes: 18 }); quake(12); emit('boom'); stop(6);
          d.mirrors.forEach((mir, i) => { if (Math.abs(x - mir.x) < 70) crack(i, 2); });
        }
        // 직접 치면 금 하나
        d.mirrors.forEach((mir, i) => { if (mir.cracks < 2 && struck('mir' + i, box(mir.x, GROUND - 70, 56, 132))) crack(i, 1); });
      },
      leave() { M().mirrorRag = null; M().hidden = false; },
    };

    // ---------- 관객 최면 ----------
    const hypno = {
      keep: (state) => state === 'duo' || state === 'hypnotize' || state === 'pick',   // 맞고 비틀거린 뒤에도 최면 무대는 이어짐
      enter() { M().data = { fan: null, spot: 80, hits: 0 }; go('pick', 80); },
      step(b) {
        const m = M(), p = G.player, d = m.data;
        if (m.state === 'pick' || m.state === 'idle' && !d.fan) {
          b.forcePose = 'show'; d.spot = 320 + Math.sin(m.st / 9) * 250;
          if (m.st <= 0) { d.fan = { x: -30, y: GROUND, lv: 0, t: 0, cool: 90, state: 'run' }; d.spot = null; say('거기 손님! 올라오세요!', '#ffe9a8', 60); go('hypnotize', 130); emit('applause'); }
          return;
        }
        const f = d.fan;
        if (m.state === 'hypnotize') {
          if (f.x < 250) { f.x += 4; f.state = 'run'; b.forcePose = null; }
          else { f.state = 'sit'; b.x = 320; b.forcePose = 'snap'; d.watch = true; if (m.st % 30 === 0) num(f.x, GROUND - 80, '너는… 라그다…', '#cfd6ff', 30); }
          if (m.st <= 0) { d.watch = false; f.lv = 1; f.state = 'walk'; say('어라, 진짜 믿네?', '#ffe9a8', 60); go('duo', 2000); }
          return;
        }
        // duo: 팬과 마술사
        f.t++;
        const lv = f.t < 260 ? 1 : f.t < 620 ? 2 : 3;
        if (lv !== f.lv) { f.lv = lv; fx({ type: 'burst', x: f.x, y: f.y - 30, r: 60, t: 18, life: 18, color: '#ffe45c', spokes: 14 }); emit('drum'); banner(lv === 2 ? '최면이 깊어진다 — 망치가 커졌다!' : '상상 속의 라그가 나타났다!', '#ffe45c'); if (lv === 3) say('풀려라! 풀려라!!', '#ff9db5', 80); }
        walk(b, lv === 3 ? (f.x < W / 2 ? W - 80 : 80) : (p.x < W / 2 ? 500 : 140), lv === 3 ? 3.4 : 2);
        face(b); b.forcePose = lv === 3 ? 'yank' : m.st % 90 < 30 ? 'snap' : null;
        if (lv < 3 && m.st % 130 === 0) add({ k: 'card', x: b.x, y: b.y - 40, vx: (p.x - b.x) / 40, vy: (p.y - 24 - b.y + 40) / 40, r: 9, spin: 0, update(o) { o.x += o.vx; o.y += o.vy; o.spin += 0.3; hurtBox(box(o.x, o.y, 12, 16), 7, o.x); return o.t < 60; } });
        const target = lv === 1 ? p : b;
        const scale = lv === 1 ? 1 : lv === 2 ? 1.25 : 1.6;
        f.scale = scale;
        const reachBoss = (bx) => { if (overlap(bx, box(b.x, b.y - 30, 44, 56))) { d.hits++; smack(34, 40, 'ghost'); num(b.x, b.y - 100, '팬의 일격!', '#ffe45c', 40); if (d.hits >= 4) breakAct('최면은 이제 그만!'); } };
        if (f.state === 'walk') {
          f.x += clamp(target.x - f.x, -1.6 - lv * 0.5, 1.6 + lv * 0.5); f.dir = Math.sign(target.x - f.x) || 1;
          if (--f.cool <= 0) {
            if (lv === 1) { if (Math.abs(f.x - p.x) < 60) { f.state = 'swing'; f.st = 30; } else f.cool = 20; }
            else if (lv === 2) { f.state = 'slam'; f.st = 56; f.tx = clamp(target.x, 60, W - 60); emit('tell'); }
            else if (rng() < 0.5) { f.state = 'dash'; f.st = 34; f.dir = f.x < W / 2 ? 1 : -1; emit('tell'); }
            else { f.state = 'leap'; f.st = 70; f.from = f.x; f.tx = clamp(b.x + (rng() - 0.5) * 80, 60, W - 60); emit('jump'); }
          }
        } else if (f.state === 'swing') {
          if (--f.st === 12) { hurtBox(box(f.x + f.dir * 26, f.y - 24, 40, 40), 4, f.x); emit('swing', { heavy: false }); }
          if (f.st <= 0) { f.state = 'walk'; f.cool = 90; }
        } else if (f.state === 'slam') {
          f.st--;
          if (f.st === 14) { quake(20); emit('boom'); const bx = box(f.tx, GROUND - 40, 170, 80); hurtBox(bx, 13, f.tx); reachBoss(bx); add({ k: 'crackfx', x: f.tx, w: 170, update: (o) => o.t < 40 }); }
          if (f.st <= 0) { f.state = 'walk'; f.cool = 80; }
        } else if (f.state === 'dash') {
          f.st--;
          if (f.st < 16) { const x0 = f.x; f.x = clamp(f.x + f.dir * 40, 30, W - 30); const bx = { x: Math.min(x0, f.x) - 20, y: GROUND - 56, w: Math.abs(f.x - x0) + 40, h: 56 }; hurtBox(bx, 12, x0); if (!f.hitB && overlap(bx, box(b.x, b.y - 30, 44, 56))) { f.hitB = true; reachBoss(bx); } }
          if (f.st <= 0) { f.hitB = false; f.state = 'walk'; f.cool = 70; }
        } else if (f.state === 'leap') {
          f.st--; const q = 1 - f.st / 70;
          f.x = lerp(f.from, f.tx, q); f.y = GROUND - Math.sin(q * Math.PI) * 190;
          if (f.st <= 0) { f.y = GROUND; quake(24); emit('boom'); const bx = box(f.x, GROUND - 30, 130, 60); hurtBox(bx, 13, f.x); reachBoss(bx); add({ k: 'crackfx', x: f.x, w: 300, update: (o) => o.t < 50 }); for (const s of [-1, 1]) add({ k: 'cwave', x: f.x + s * 40, y: GROUND, vx: s * 5.5, floor: true, update(o) { o.x += o.vx; hurtBox(box(o.x, o.y - 14, 24, 28), 9, o.x - o.vx); return o.x > -40 && o.x < W + 40; } }); f.state = 'walk'; f.cool = 80; }
        }
        // 라그도 팬을 칠 수는 있지만 다치지 않고 밀려날 뿐
        if (struck('fan' + Math.floor(m.actT / 20), box(f.x, f.y - 26, 40, 52), true)) { f.x = clamp(f.x + p.facing * 40, 30, W - 30); num(f.x, f.y - 70, '선배?!', '#fff', 30); }
        if (m.st <= 0) breakAct('손님, 이제 내려가세요!');
      },
      leave() { M().data.fan = null; },
    };

    // ---------- 탈출 수조 ----------
    const TANK = { x: 486, y: 118, w: 136 };
    const tank = {
      enter(b) { M().data = { level: 0, cracks: [], burst: 0, lock: true, tt: 0 }; b.x = TANK.x + TANK.w / 2; b.y = GROUND - 30; say('탈출 마술의 시간!', '#9fe8ff', 80); M().hidden = true; },
      step(b) {
        const m = M(), p = G.player, d = m.data, t = ++d.tt;
        if (!d.burst) {
          b.x = TANK.x + TANK.w / 2; b.y = GROUND - 24 + Math.sin(t / 26) * 8; b.dir = -1; b.forcePose = t % 100 < 40 ? 'cling' : 'snap';
          d.level = Math.min(1, t / 620);
          const stage = d.level < 0.18 ? 0 : d.level < 0.45 ? 1 : d.level < 0.75 ? 2 : 3;
          if (stage !== d.stage) { d.stage = stage; if (stage) banner(['', '물이 발목까지 — 미끄럽다', '허리까지 — 오래 뜬다', '완전히 잠겼다 — 점프로 헤엄치기'][stage], '#9fe8ff'); }
          m.slip = stage >= 1; m.float = stage >= 2;
          if (stage >= 2 && p.vy > 2.4) p.vy = 2.4;
          if (stage >= 3) p.jumps = 0;
          if (t > 90 && t % 110 === 0 && m.objs.filter((o) => o.k === 'chain').length < 2) {
            add({ k: 'chain', x: TANK.x, y: GROUND - 40 - rng() * 120, vx: -3, vy: 0, trail: [], update(o) {
              const dx = G.player.x - o.x, dy = G.player.y - 24 - o.y, l = Math.hypot(dx, dy) || 1;
              o.vx += dx / l * 0.14; o.vy += dy / l * 0.14 + Math.sin(o.t / 9) * 0.12;
              const s = Math.hypot(o.vx, o.vy); if (s > 3.2) { o.vx *= 3.2 / s; o.vy *= 3.2 / s; }
              o.x += o.vx; o.y = Math.min(GROUND - 6, o.y + o.vy);
              o.trail.unshift([o.x, o.y]); if (o.trail.length > 22) o.trail.pop();
              if (struck('ch' + o.t, box(o.x, o.y, 22, 22))) { emit('clang'); return false; }
              if (M().data.lock && o.t > 30 && Math.hypot(o.x - TANK.x, o.y - (TANK.y + 18)) < 30) { M().data.lock = false; M().data.pop = true; return false; }
              if (overlap(body(), box(o.x, o.y, 14, 14))) { if (hurtPlayer(9, o.x)) G.player.vy = 7; return false; }
              return o.t < 420;
            } });
            emit('clang');
          }
          // 외벽을 치면 금이 가고 물살
          if (struck('tankwall' + Math.floor(t / 26), box(TANK.x, GROUND - 74, 26, 150))) {
            d.cracks.push({ y: clamp(p.y - 30, TANK.y + 14, GROUND - 16), t: 0 }); emit('clang'); quake(8);
            num(TANK.x, p.y - 60, '쩌적!', '#dff6ff', 30);
          }
          for (const q of d.cracks) { q.t++; if (p.x < TANK.x && p.x > TANK.x - 260 && Math.abs(p.y - 20 - q.y) < 22 && q.t % 90 < 50) p.vx -= 1.1; }
          if (d.cracks.length >= 6 || d.pop) { d.burst = 1; d.pop = false; quake(30); emit('boom'); banner('수조가 터졌다!', '#9fe8ff'); m.hidden = false; say('잠깐, 이건 대본에 없—', '#ff9db5', 60); }
          if (t > 1500 && !d.cracks.length) { d.cracks.push({ y: GROUND - 60, t: 0 }); }
          return;
        }
        const u = ++d.burst;
        d.level = Math.max(0, 1 - u / 160); m.float = false; m.slip = true;
        if (u < 150) {
          p.vx -= 0.6 * (1 - u / 150);
          b.x = Math.max(90, b.x - 3.6); b.y = GROUND - Math.abs(Math.sin(u / 9)) * 30 * (1 - u / 150); b.rot = u < 110 ? u * 0.2 : 0; b.forcePose = 'wet';
          if (u % 18 === 1) add({ k: rng() < 0.5 ? 'floatcoin' : 'floatplank', x: W + 20, y: GROUND - 30 - rng() * 30, update(o) {
            o.x -= 5;
            const pl = G.player;
            if (pl.vy >= 0 && Math.abs(pl.x - o.x) < 26 && pl.y >= o.y - 16 && pl.y <= o.y + 4 && !pl.onGround) { pl.y = o.y - 14; pl.vy = 0; pl.jumps = 0; pl.x -= 5; pl.coyote = 7; }
            return o.x > -30;
          } });
          const z = boss();
          if (z && u % 6 === 0) c.fx({ type: 'dust', x: z.x, y: GROUND, t: 10, life: 10, big: true });
          return;
        }
        if (u === 150) { b.rot = 0; b.y = GROUND; m.water = 1; smack(52, 190, 'ghost'); }
        if (u === 200) { num(b.x, b.y - 96, '주르륵…', '#9fe8ff', 60); add({ k: 'fish', x: b.x, y: b.y - 70, vy: -5, vx: 2, update(o) { o.vy += 0.3; o.x += o.vx; o.y = Math.min(GROUND - 8, o.y + o.vy); if (o.y >= GROUND - 8) { o.vy = -3.4; o.vx *= 0.7; } return o.t < 110; } }); }
        if (u === 300) { say('(물고기를 다시 모자에) …못 본 걸로 해.', '#cfd6ff', 90); breakAct(); }
      },
      during(b) { if (M().data.burst && M().data.burst < 400) this.step(b); },
      leave() { M().float = false; M().hidden = false; M().slip = M().water > 0; },
    };

    return { hats, wand, hanky, doves, cards, shadow, mirror, hypno, tank };
  };
  factory.PILLARS = [196, 448];
  factory.TANK = { x: 486, y: 118, w: 136 };
  if (typeof module !== 'undefined') module.exports = factory;
  else root.MAGICIAN_ACTS = factory;
})(this);
