/* 서커스 2페이즈와 마지막: 죽음의 구체(오토바이) → 앙코르(끊기지 않는 연속 곡예) → 달빛 곡예(오르며 충돌)와 마지막 인사.
   circus.js가 ctx를 넘겨 만듭니다. */
(function (root) {
  'use strict';
  const CX = 320, RX = 236, RY = 140;
  function make(ctx) {
    const { G, rng, W, GROUND, lerp, clamp, emit, boss, num, banner, say, quake, stop, overlap, box, burst, ring, dust, add,
      light, style, danger, trick, struck, smack, go, k, breakAct, cine, body } = ctx;
    const CY = GROUND - RY;
    const sq = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.62);
    const rail = (a) => ({ x: CX + RX * sq(Math.cos(a)), y: CY + RY * sq(Math.sin(a)) });   // a = π/2 가 바닥
    const inward = (x, y, n) => { const dx = CX - x, dy = CY - y, len = Math.hypot(dx, dy) || 1; return { x: x + dx / len * n, y: y + dy / len * n }; };
    const bezier = (a, c, b, t) => ({ x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y });
    const through = (a, m, b) => ({ x: 2 * m.x - (a.x + b.x) / 2, y: 2 * m.y - (a.y + b.y) / 2 });
    const toPlayer = (b) => Math.sign(G.player.x - b.x) || 1;
    const upright = (x, y) => Math.atan2(CX - x, -(CY - y));   // 바퀴가 철망에 붙도록 몸의 위쪽이 가운데를 향함
    // 기울어진 몸 기준으로 나아가는 쪽(1: 그림 그대로, -1: 좌우 뒤집기)
    const facing = (a, w) => { const p = rail(a), q = rail(a + 0.02 * Math.sign(w || 1)), t = upright(p.x, p.y); return (q.x - p.x) * Math.cos(t) + (q.y - p.y) * Math.sin(t) >= 0 ? 1 : -1; };

    // ==================== 죽음의 구체 ====================
    function ride(b, d, bk) {   // 철망을 따라 달리며 달아오른 자국
      bk.a += bk.w;
      const at = rail(bk.a);
      bk.x = at.x; bk.y = at.y; bk.rot = upright(at.x, at.y); bk.face = facing(bk.a, bk.w);
      if (G.frame % 3 === 0) d.trail.push({ x: at.x, y: at.y, t: 0 });
    }
    const riderBox = (bk) => { const c = inward(bk.x, bk.y, 22); return box(c.x, c.y, 36, 36); };
    function onBike(b, bk) {
      const c = inward(bk.x, bk.y, 42);
      b.x = c.x; b.y = c.y + 33; b.rot = bk.rot; b.dir = bk.face;
    }
    function remount(b, d) {
      const m = G.cx;
      d.bike.mode = 'ride'; d.bike.a = Math.PI / 2; d.bike.w = (rng() < 0.5 ? -1 : 1) * 0.046;
      m.ride = null; emit('rev'); go('ride', 90);
    }
    function helperStep(b, d) {
      const m = G.cx, p = G.player;
      if (!d.helpers && b.hp < b.max * 0.82) {
        d.helpers = [{ a: 0.2, w: -0.038, down: 0, turned: 0 }, { a: Math.PI + 0.9, w: 0.033, down: 0, turned: 0 }];
        banner('조수들도 올라탔다!', '#ff9db5'); emit('rev');
      }
      for (const h of d.helpers || []) {
        if (h.down > 0) { if (--h.down === 0) { h.a = -Math.PI / 2; h.turned = 0; emit('rev'); } continue; }
        h.a += h.w;
        const at = rail(h.a); h.x = at.x; h.y = at.y; h.rot = upright(at.x, at.y); h.face = facing(h.a, h.w);
        if (h.turned > 0) h.turned--;
        danger(h.hit || (h.hit = {}), riderBox(h), 13, h.x);
        if (G.frame % 70 === 0) h.hit = {};
        if (struck(h, box(inward(h.x, h.y, 18).x, inward(h.x, h.y, 18).y, 46, 40))) {
          h.w = -h.w; h.turned = 220; num(h.x, clamp(h.y - 40, 60, GROUND - 60), '방향 전환!', '#aef7e6', 30); emit('clang');
        }
        if (h.turned > 0 && h.turned < 205) {
          const other = [d.bike.mode === 'ride' ? d.bike : null].concat(d.helpers).find((o) => o && o !== h && !(o.down > 0) && Math.hypot(o.x - h.x, o.y - h.y) < 40);
          if (other) {
            d.cracks++; m.cracks = d.cracks; h.down = 210; h.turned = 0;
            burst(h.x, h.y, 90, '#ffb347'); emit('boom'); quake(20);
            if (other === d.bike) { d.bike.mode = 'idle'; d.bike.vx = 0; m.lie = true; smack(0.09, 100, '오토바이끼리 쾅!'); go('foot', 400); }
            else { other.down = 210; other.turned = 0; smack(0.07, 0, '세 대가 뒤엉켰다!'); }
            num(320, 90, '철망에 금이 갔다 (' + d.cracks + '/3)', '#fff', 60);
            if (d.cracks >= 3) breakAct('철망이 갈라진다…!', 50);
          }
        }
      }
      void p;
    }
    const globeAct = {
      enter(b) {
        const m = G.cx, d = m.data;
        d.bike = { a: Math.PI / 2, w: 0.044, x: CX, y: GROUND, rot: 0, mode: 'ride', vx: 0, vy: 0 };
        d.trail = []; d.helpers = null; d.cracks = 0; m.cracks = 0;
        b.x = CX; b.y = GROUND;
        say('안전장치는 없어!', '#ff9db5', 70); emit('rev');
        go('ride', 110);
      },
      wake(b) { const d = G.cx.data; if (d.bike.mode !== 'rag') go('foot', 400); },
      during(b, input) { this.world(b, input); },
      // 구체 안의 것들: 자국, 조수, 라그의 운전
      world(b, input) {
        const m = G.cx, d = m.data, p = G.player, bk = d.bike;
        p.x = clamp(p.x, CX - RX + 14, CX + RX - 14);
        for (const s of d.trail) { s.t++; if (s.t > 34 && s.t < 66 && s.y > CY + 40) danger(s, box(s.x, s.y - 8, 10, 14), 8); }
        d.trail = d.trail.filter((s) => s.t < 66);
        helperStep(b, d);
        if (bk.mode === 'idle') {   // 빈 오토바이: 라그가 먼저 타면 직접 몬다
          bk.vx *= 0.94; bk.x = clamp(bk.x + bk.vx, CX - 180, CX + 180); bk.y = Math.min(GROUND, bk.y + 7); bk.rot = 0;
          if (p.dash === 0 && !p.attack && Math.abs(p.x - bk.x) < 24 && p.y > GROUND - 36) {
            bk.mode = 'rag'; bk.a = Math.PI / 2 - Math.asin(clamp((bk.x - CX) / RX, -1, 1));
            bk.spd = 0; bk.time = 300; m.ride = bk; light('rag', '오토바이를 빼앗았다!'); emit('rev');
            num(p.x, p.y - 70, '←→ 운전 · Space 뛰어내리기', '#aef7e6', 90);
          }
        } else if (bk.mode === 'rag') {
          const dir = input ? (input.right ? 1 : 0) - (input.left ? 1 : 0) : 0;
          bk.spd = clamp((bk.spd || 0) * 0.95 + -dir * 0.004, -0.062, 0.062);
          bk.a += bk.spd;
          const at = rail(bk.a); bk.x = at.x; bk.y = at.y; bk.w = bk.spd || 0.001; bk.rot = upright(at.x, at.y); bk.face = facing(bk.a, bk.w);
          const seat = inward(at.x, at.y, 14);
          p.x = seat.x; p.y = seat.y + 12; p.vx = 0; p.vy = 0; p.onGround = false; p.facing = dir || p.facing;
          const jump = input && input.jump && !d.jumpHeld;
          if (--bk.time <= 0 || jump) {   // 뛰어내리며 오토바이만 앞으로
            m.ride = null; p.vy = -8.5; p.padT = 24; p.invuln = Math.max(p.invuln, 30);
            bk.mode = 'thrown'; bk.vx = (Math.sign(b.x - bk.x) || 1) * 10; bk.vy = -3; bk.hit = false; emit('rev');
          }
        } else if (bk.mode === 'thrown') {
          bk.x += bk.vx; bk.y += bk.vy; bk.vy += 0.35; bk.rot += 0.3;
          if (bk.y > GROUND) { bk.y = GROUND; bk.vy = 0; bk.rot = 0; }
          if (!bk.hit && overlap(box(bk.x, bk.y - 18, 56, 36), box(b.x, b.y - 30, b.w, b.h))) {
            bk.hit = true; m.lie = true; smack(0.09, 100, '오토바이로 들이받았다!'); bk.vx = -bk.vx * 0.2;
          }
          if (bk.x < CX - 190 || bk.x > CX + 190 || bk.hit) { bk.mode = 'idle'; bk.x = clamp(bk.x, CX - 180, CX + 180); bk.vx = 0; }
        }
        d.jumpHeld = !!(input && input.jump);
      },
      step(b, input) {
        const m = G.cx, d = m.data, p = G.player, bk = d.bike, q = k();
        this.world(b, input);
        if (m.finish || m.daze) return;
        const fury = 1 + (1 - b.hp / b.max) * 0.45 + (m.amp > 0 ? 0.2 : 0);
        switch (m.state) {
          case 'idle': remount(b, d); break;
          case 'ride': {
            bk.w = Math.sign(bk.w || 1) * 0.046 * fury;
            ride(b, d, bk); onBike(b, bk); b.forcePose = 'balance';
            danger(d.hit || (d.hit = {}), riderBox(bk), 16, bk.x);
            if (G.frame % 60 === 0) d.hit = {};
            if (m.st <= 0 && Math.abs(Math.cos(bk.a)) > 0.75) {   // 벽에 붙었을 때 앞바퀴를 들고 점프
              d.from = { x: bk.x, y: bk.y }; d.to = rail(Math.PI - bk.a);
              d.via = through(d.from, { x: p.x, y: clamp(p.y - 20, CY - 30, GROUND - 20) }, d.to);
              d.kind = trick(['wheelie', 'split']); d.hit = {}; emit('rev');
              num(b.x, clamp(b.y - 60, 60, GROUND - 60), d.kind === 'split' ? '갈라진다!' : '점프!', '#ffd45e', 30);
              go('lift', Math.round(16 / fury));
            }
            break;
          }
          case 'lift':
            b.forcePose = 'cheer'; if (m.st <= 0) { if (d.kind === 'split') { d.to = { x: CX, y: CY - 40 }; d.via = { x: (d.from.x + CX) / 2, y: CY - 110 }; } go('jump', Math.round((d.kind === 'split' ? 30 : 46) / fury)); }
            break;
          case 'jump': {
            const at = bezier(d.from, d.via, d.to, q);
            bk.x = at.x; bk.y = at.y; bk.rot += 0.12 * Math.sign(bk.w); b.x = at.x; b.y = at.y; b.rot = bk.rot; b.forcePose = 'roll';
            if (d.kind === 'wheelie') danger(d.hit, box(at.x, at.y - 18, 42, 40), 17, at.x);
            if (m.st <= 0) {
              if (d.kind === 'wheelie') { bk.a = Math.PI - bk.a; bk.w = -bk.w; dust(bk.x); go('ride', Math.round(80 / fury)); }
              else {   // 둘로 갈라져 다른 방향에서
                bk.hit = true; d.lane = p.x < CX ? -1 : 1; bk.x = CX - d.lane * 180; bk.y = GROUND; bk.mode = 'sweep'; bk.vx = d.lane * 7.4 * Math.min(1.2, fury);
                d.spot = clamp(p.x, CX - 200, CX + 200); d.hit = {}; d.hit2 = {}; go('slam', Math.round(46 / fury));
              }
            }
            break;
          }
          case 'slam': {
            if (bk.mode === 'sweep') {
              bk.x += bk.vx; bk.rot = 0;
              danger(d.hit2, box(bk.x, bk.y - 16, 52, 30), 14, bk.x - bk.vx);
              if (bk.x < CX - 184 || bk.x > CX + 184) { bk.mode = 'idle'; bk.x = clamp(bk.x, CX - 180, CX + 180); bk.vx = 0; }
            }
            const hover = m.len * 0.55;
            if (m.len - m.st < hover) { b.x += (d.spot - b.x) * 0.2; b.y += (CY - 60 - b.y) * 0.2; b.forcePose = 'kick'; b.rot = 0; }
            else { b.x = d.spot; b.y = Math.min(GROUND, b.y + 17); b.forcePose = 'fall'; danger(d.hit, box(b.x, b.y - 24, 44, 46), 18, b.x); }
            if (m.st <= 0) {
              b.y = GROUND; d.spot = null; quake(16); emit('boom'); ring(b.x, GROUND - 4, 56, '#ffe45c');
              if (bk.mode === 'sweep') { bk.mode = 'idle'; bk.x = clamp(bk.x, CX - 180, CX + 180); bk.vx = 0; }
              go('foot', 420);
            }
            break;
          }
          case 'foot': {   // 내려서 다시 타러 달려감. 라그가 탔으면 장대높이뛰기로 되찾기
            b.rot = 0;
            const goal = bk.x, dx = goal - b.x;
            const t = m.len - m.st;
            if (t < 34) { b.y = GROUND; b.forcePose = 'clap'; break; }
            if (bk.mode === 'rag') {
              if (!d.vault && Math.abs(dx) < 130) { d.vault = { x: b.x, t: 0 }; emit('pad'); say('내 오토바이!', '#ff9db5', 40); }
              if (d.vault) {
                const v = d.vault; v.t++;
                b.x = lerp(v.x, bk.x, v.t / 40); b.y = lerp(GROUND, bk.y, v.t / 40) - Math.sin(Math.min(1, v.t / 40) * Math.PI) * 80; b.forcePose = 'kick';
                if (v.t >= 40) {
                  d.vault = null;
                  if (Math.hypot(b.x - p.x, b.y - p.y) < 56) { m.ride = null; bk.mode = 'idle'; p.invuln = 0; danger(null, body(), 9, b.x); remount(b, d); }
                  else { b.y = GROUND; }
                }
              } else { b.x += Math.sign(dx) * 2.6; b.y = GROUND; b.forcePose = 'balance'; }
            } else {
              d.vault = null;
              b.x += clamp(dx, -3.2 * fury, 3.2 * fury); b.y = GROUND - Math.abs(Math.sin(G.frame / 5)) * 6; b.forcePose = 'balance'; b.dir = Math.sign(dx) || 1;
              if (bk.mode === 'idle' && Math.abs(dx) < 16) remount(b, d);
            }
            if (m.st <= 0 && bk.mode !== 'rag') { bk.mode = 'idle'; remount(b, d); }
            break;
          }
          default: remount(b, d);
        }
      },
    };

    // ==================== 앙코르 ====================
    // 하나가 끝나기를 기다려 주지 않는 연속기. 어디서 끊느냐에 따라 피해와 기절 시간이 달라집니다.
    const ORDER = ['ball', 'seesaw', 'ring', 'swing', 'cannon', 'tramp', 'chain'];
    const SEESAW = { x: 190 }, HOOP = { x: 420, y: 140 }, PIVOT = { x: 320, y: -10 };
    const speed = () => Math.min(1.7, 1 + G.cx.data.len * 0.05 + G.cx.data.long * 0.12 + (G.cx.amp > 0 ? 0.1 : 0));
    function segment(b, i) {
      const m = G.cx, d = m.data, p = G.player;
      d.seg = i % ORDER.length; d.from = { x: b.x, y: b.y }; d.hit = {}; d.broken = false; d.mark = {};
      const name = ORDER[d.seg], sp = speed();
      const frames = { ball: 150, seesaw: 52, ring: 66, swing: 84, cannon: 92, tramp: 62, chain: 90 }[name];
      if (name === 'ball') { d.ballX = b.x > 320 ? W - 70 : 70; d.ballV = (b.x > 320 ? -1 : 1) * 3.3 * sp; d.balls = []; }
      if (name === 'ring') { d.to = { x: clamp(p.x, 60, W - 60), y: GROUND }; d.tilt = false; }
      if (name === 'cannon') { d.cannon = { x: p.x < 320 ? W - 56 : 56, y: GROUND - 30, ang: -0.4, tilted: false }; }
      if (name === 'tramp') { d.to = { x: clamp(p.x, 60, W - 60), y: GROUND }; d.wall = d.from.x < 320 ? 24 : W - 24; }
      go(name, Math.round(frames / sp));
    }
    function brk(b, why) {
      const m = G.cx, d = m.data, n = d.len;
      d.broken = true; d.balls = []; d.cannon = null; G.layout.plats = [];
      b.x = clamp(b.x, 50, W - 50); b.y = Math.min(b.y, GROUND); b.rot = 0; m.lie = n >= 4; m.hush = false;
      smack(Math.min(0.13, 0.022 * (1 + n * 0.55)), 50 + Math.min(70, n * 10), why);
      num(b.x, clamp(b.y - 90, 60, GROUND - 90), n + '연속에서 끊음!', '#fff2a8', 60);
      d.len = 0; d.long = Math.min(4, d.long + 1); d.resume = d.seg + 1;
      go('down', 30);
    }
    const encoreAct = {
      enter(b) {
        const d = G.cx.data;
        d.len = 0; d.long = 0; d.balls = []; d.trail = []; d.resume = 0;
        b.x = 500; b.y = GROUND;
        say('지금부터가 진짜 공연!', '#ffd45e', 70); emit('applause');
        go('idle', 60);
      },
      wake(b) { say('(짝짝!) 그럼 더 길게!', '#ffe9a8', 50); go('idle', 30); },
      during(b) { const d = G.cx.data; d.balls = []; d.cannon = null; },
      step(b) {
        const m = G.cx, d = m.data, p = G.player, q = k(), t = m.len - m.st;
        for (const o of d.balls) {   // 연속기 도중 던진 공: 되돌려 보내면 끊김
          o.x += o.vx; o.y += o.vy; if (!o.back) o.vy += 0.24;
          if (o.back) { if (Math.hypot(o.x - b.x, o.y - (b.y - 30)) < 30) { brk(b, '던진 공을 되돌려 줬다!'); return; } const len = Math.hypot(b.x - o.x, b.y - 30 - o.y) || 1; o.vx = (b.x - o.x) / len * 11; o.vy = (b.y - 30 - o.y) / len * 11; continue; }
          if (struck(o, box(o.x, o.y, 28, 28))) { o.back = true; emit('reflect'); continue; }
          if (o.y > GROUND - 9) { o.y = GROUND - 9; o.vy = -Math.abs(o.vy) * 0.6; o.n = (o.n || 0) + 1; }
          danger(o, box(o.x, o.y, 18, 18), 12);
        }
        d.balls = d.balls.filter((o) => o.back || ((o.n || 0) < 3 && o.x > 0 && o.x < W));
        if (m.state === 'idle') {
          b.forcePose = 'cheer'; b.rot = 0; b.y = GROUND; b.dir = toPlayer(b);
          if (m.st <= 0) segment(b, d.resume || 0);
          return;
        }
        if (m.state === 'down') { b.forcePose = 'hurt'; b.y = Math.min(GROUND, b.y + 9); if (m.st <= 0 && !m.daze) go('idle', 30); return; }
        const sp = speed();
        switch (m.state) {
          case 'ball': {   // 거대한 공 위를 달리며 저글링 공
            const r = 46, cy = GROUND - r;
            d.ballX += d.ballV; if (d.ballX < r || d.ballX > W - r) { d.ballV = -d.ballV; d.ballX = clamp(d.ballX, r, W - r); quake(6); }
            const on = Math.min(1, t / 16);
            b.x = lerp(d.from.x, d.ballX, on); b.y = lerp(d.from.y, GROUND - r * 2 + 4, on) - Math.sin(on * Math.PI) * 40; b.forcePose = t % 34 < 14 ? 'throw' : 'balance'; b.dir = toPlayer(b);
            G.layout.plats = [[d.ballX - 36, GROUND - r * 2 + 5, 72]];
            if (p.y > cy - 20) danger(d.hit, box(d.ballX, cy + 6, r * 1.5, r * 1.6), 15, d.ballX);
            if (t % Math.round(34 / sp) === 20) { const air = 40; d.balls.push({ x: b.x, y: b.y - 50, vx: (p.x - b.x) / air, vy: -4.4 }); emit('swing', {}); }
            if (struck('ball' + d.len, box(d.ballX, cy + 10, r * 2, r))) { brk(b, '달리는 공을 쳤다!'); return; }
            if (m.st <= 0) next(b);
            break;
          }
          case 'seesaw': {
            const at = bezier(d.from, { x: (d.from.x + SEESAW.x) / 2, y: 30 }, { x: SEESAW.x, y: GROUND - 16 }, q);
            b.x = at.x; b.y = at.y; b.rot = q * 6.3; b.forcePose = 'roll';
            if (struck('seesaw' + d.len, box(SEESAW.x, GROUND - 14, 84, 34))) { b.x = SEESAW.x + 130; b.y = GROUND; brk(b, '시소를 먼저 내려찍었다!'); return; }
            danger(d.hit, box(b.x, b.y - 26, 40, 40), 14);
            if (m.st <= 0) { emit('pad'); quake(8); next(b); }
            break;
          }
          case 'ring': {   // 튀어 올라 불타는 링을 지나 내리꽂기
            const up = { x: HOOP.x - 140, y: 46 };
            let at;
            if (q < 0.45) at = bezier(d.from, { x: up.x, y: -20 }, up, q / 0.45);
            else if (q < 0.65) { const u = (q - 0.45) / 0.2; at = { x: lerp(up.x, HOOP.x, u), y: lerp(up.y, HOOP.y, u) }; }
            else { const u = (q - 0.65) / 0.35; at = d.tilt ? { x: lerp(HOOP.x, HOOP.x + 60, u), y: lerp(HOOP.y, 30, u) } : { x: lerp(HOOP.x, d.to.x, u * u), y: lerp(HOOP.y, d.to.y, u) }; if (!d.tilt) danger(d.hit, box(at.x, at.y - 24, 46, 46), 18, at.x); d.trail.push({ x: at.x, y: at.y - 20, life: 24 }); }
            b.x = at.x; b.y = at.y; b.rot += 0.45; b.forcePose = 'roll';
            if (!d.tilt && q < 0.66 && struck('hoop' + d.len, box(HOOP.x, HOOP.y, 30, 66))) { d.tilt = true; emit('clang'); num(HOOP.x, HOOP.y - 44, '링 방향 전환', '#aef7e6', 30); }
            if (m.st <= 0) { if (d.tilt) { quake(20); emit('boom'); brk(b, '천장에 처박았다!'); return; } quake(12); dust(b.x); next(b); }
            break;
          }
          case 'swing': {   // 공중그네를 붙잡고 한 바퀴
            const len = 270, a = lerp(d.from.x < 320 ? -1.15 : 1.15, d.from.x < 320 ? 1.15 : -1.15, (1 - Math.cos(q * Math.PI)) / 2);
            const bar = { x: PIVOT.x + Math.sin(a) * len, y: PIVOT.y + Math.cos(a) * len };
            d.bar = bar;
            const on = Math.min(1, t / 14);
            b.x = lerp(d.from.x, bar.x, on); b.y = lerp(d.from.y, bar.y + 34, on); b.rot = -a * 0.6; b.forcePose = 'cling';
            danger(d.hit, box(b.x, b.y - 24, 44, 44), 16, b.x);
            if (on === 1 && struck('swing' + d.len, box(b.x, b.y - 30, 56, 60))) { brk(b, '그네에서 쳐서 떨어뜨렸다!'); return; }
            if (m.st <= 0) { d.bar = null; next(b); }
            break;
          }
          case 'cannon': {
            const c = d.cannon, fuse = m.len * 0.55;
            if (t < fuse) {
              const u = Math.min(1, t / 20);
              b.x = lerp(d.from.x, c.x, u); b.y = lerp(d.from.y, c.y + 20, u) - Math.sin(u * Math.PI) * 60; b.forcePose = 'roll'; b.rot = u * 6.3;
              if (u === 1) { m.hidden = true; if (!c.tilted) c.ang += (Math.atan2(p.y - 20 - c.y, p.x - c.x) - c.ang) * (t < fuse - 14 ? 0.2 : 0); if (t % 8 === 0) emit('roll'); }
              if (!c.tilted && struck('gun' + d.len, box(c.x, c.y + 4, 62, 46))) { c.tilted = true; c.ang = -Math.PI / 2 + (c.x > 320 ? -0.25 : 0.25); emit('clang'); num(c.x, c.y - 44, '대포를 틀었다!', '#aef7e6', 30); }
              m.hush = t > fuse - 24;
              d.shot = false;
            } else {
              if (!d.shot) { d.shot = true; m.hidden = false; m.hush = false; b.x = c.x + Math.cos(c.ang) * 34; b.y = c.y + Math.sin(c.ang) * 34 + 24; d.vx = Math.cos(c.ang) * 11 * sp; d.vy = Math.sin(c.ang) * 11 * sp; emit('boom'); quake(18); burst(b.x, b.y - 24, 70, '#ffb347'); }
              b.x += d.vx; b.y += d.vy; b.rot += 0.55; b.forcePose = 'roll';
              d.trail.push({ x: b.x, y: b.y - 24, life: 20 });
              if (!c.tilted) danger(d.hit, box(b.x, b.y - 26, 46, 44), 19, b.x - d.vx);
              b.y = Math.min(GROUND, b.y); if (b.x < 24 || b.x > W - 24) { b.x = clamp(b.x, 24, W - 24); d.vx = 0; d.vy = 0; }
              if (c.tilted && b.y - 50 < 20) { quake(20); d.cannon = null; brk(b, '대포 각도를 틀었다!'); return; }
            }
            if (m.st <= 0) { m.hidden = false; d.cannon = null; next(b); }
            break;
          }
          case 'tramp': {   // 벽의 트램펄린에 부딪혀 다시
            const wall = { x: d.wall, y: GROUND - 90 };
            const at = q < 0.45 ? { x: lerp(d.from.x, wall.x, q / 0.45), y: lerp(d.from.y, wall.y, q / 0.45) } : bezier(wall, { x: (wall.x + d.to.x) / 2, y: 20 }, d.to, (q - 0.45) / 0.55);
            b.x = at.x; b.y = at.y; b.rot += 0.4; b.forcePose = 'roll';
            if (t === Math.round(m.len * 0.45)) { emit('pad'); quake(8); }
            if (q > 0.5) danger(d.hit, box(b.x, b.y - 24, 44, 44), 16, b.x);
            if (q > 0.45 && struck('tramp' + d.len, box(b.x, b.y - 28, 48, 50))) { brk(b, '공중에서 받아쳤다!'); return; }
            if (m.st <= 0) { b.y = GROUND; b.rot = 0; quake(10); dust(b.x); next(b); }
            break;
          }
          case 'chain': {   // 조수들 손을 잡아 인간 사슬
            const dir = d.from.x < p.x ? 1 : -1;
            b.y = GROUND - 40; b.rot = 0; b.forcePose = 'throw'; b.dir = dir;
            const a = t < m.len * 0.5 ? 1.4 : lerp(1.4, -0.3, Math.min(1, (t - m.len * 0.5) / (m.len * 0.18)));
            d.chain = [1, 2, 3, 4, 5].map((i) => ({ x: b.x + dir * Math.cos(a) * i * 58, y: Math.min(GROUND - 14, b.y - 24 - Math.sin(a) * i * 58) }));
            if (struck('chain' + d.len, box(d.chain[2].x, d.chain[2].y, 40, 40))) { d.chain = null; brk(b, '사슬 가운데를 끊었다!'); return; }
            if (a < 0.6) for (const pt of d.chain) danger(d.hit, box(pt.x, pt.y, 34, 30), 17, b.x);
            if (t === Math.round(m.len * 0.68)) { quake(12); emit('boom'); }
            if (m.st <= 0) { d.chain = null; b.y = GROUND; next(b); }
            break;
          }
          default: go('idle', 30);
        }
        for (const s of d.trail) { s.life--; if (s.y > GROUND - 60) danger(s, box(s.x, s.y, 14, 16), 7); }
        d.trail = d.trail.filter((s) => s.life > 0);
      },
    };
    function next(b) {
      const d = G.cx.data;
      d.len++; G.layout.plats = [];
      if (d.len % ORDER.length === 0) { say('아직이야! 한 번 더!', '#ff9db5', 40); d.long = Math.min(4, d.long + 1); }
      segment(b, d.seg + 1);
    }

    // ==================== 마지막 · 달빛 곡예 ====================
    const PLATS = [[330, 224, 92], [120, 130, 96], [360, 36, 92], [190, -64, 96], [330, -166, 110]];
    const HOOPS = [{ x: 260, y: 40 }, { x: 420, y: -70 }, { x: 250, y: -190 }];
    const BAR = { x: 250, y: 126 };
    const TOP = -560;
    function launchScene() {
      const m = G.cx;
      cine(470, (b, t) => {
        const p = G.player;
        m.camY = 0;
        if (t === 1) { b.x = 320; b.y = GROUND; b.rot = 0; m.hatOn = true; p.x = 150; p.y = GROUND; }
        if (t < 60) { const q = t / 60; b.x = lerp(320, 520, q); b.y = lerp(GROUND, 60, q) - Math.sin(q * Math.PI) * 30; b.forcePose = 'cling'; m.tower = 1; }
        else if (t < 180) {
          b.x = 520; b.y = 60; b.forcePose = t < 110 ? 'bow' : 'cheer';
          if (t === 80) say('안전망도, 그네도, 조수도 없어.', '#ffe9a8', 60);
          if (t === 110) { m.hatOn = false; add({ k: 'hatfly', x: 520, y: 0, vx: -5, vy: -3, update(o) { o.x += o.vx; o.y += o.vy; o.vy += 0.1; return o.t < 90; } }); emit('cheer'); }
          if (t === 140) { m.capeOff = true; add({ k: 'capefly', x: 520, y: 30, update(o) { o.x += 3 + Math.sin(o.t / 6) * 2; o.y -= 1.4; return o.t < 120; } }); say('아무도 성공한 적 없는 곡예야.', '#ffd45e', 60); }
        } else if (t < 240) { const q = (t - 180) / 60; b.x = lerp(520, 470, q); b.y = lerp(60, GROUND - 6, q * q); b.forcePose = 'roll'; m.bigCannon = 1; if (t === 232) emit('roll'); }
        else if (t < 286) { m.hidden = true; if (t % 5 === 0) emit('roll'); if (t === 244) num(470, GROUND - 100, '치익—', '#ffb347', 40); }
        else if (t < 370) {   // 발사! 카메라가 따라 올라감
          if (t === 286) { m.hidden = false; emit('boom'); emit('boom'); quake(30); burst(470, GROUND - 50, 160, '#ffb347'); m.bigCannon = 0.5; }
          const q = (t - 286) / 84;
          b.x = lerp(470, 320, q); b.y = lerp(GROUND - 40, TOP, Math.sin(q * Math.PI / 2)); b.forcePose = 'roll'; b.rot += 0.5;
          m.camY = Math.max(0, 130 - b.y);
        } else if (t < 440) {
          b.x = 320; b.y = TOP; b.rot = t < 410 ? 0 : (t - 410) / 30 * Math.PI; b.forcePose = 'cheer'; m.camY = 130 - TOP;
          m.hush = true; if (t % 14 === 0) emit('roll');
          if (t === 400) emit('gasp');
          if (t > 396) m.hoops = Math.min(3, Math.floor((t - 396) / 12) + 1);
        } else { const q = (t - 440) / 30; m.camY = lerp(130 - TOP, 0, q); b.x = 320; b.y = TOP; m.hoops = 3; }
      }, (b) => {
        const p = G.player, d = m.data;
        m.camY = 0; m.camTop = 0; b.y = TOP; b.rot = Math.PI; b.x = 320; m.hush = false; m.hidden = false;
        p.x = 150; p.y = GROUND; p.invuln = 60;
        d.stage = 'climb'; go('climb', 960); d.v = 0; d.flame = 1;
        banner('올라가라! — 시소·그네·불타는 링', '#ffd45e'); emit('drum');
      });
    }
    function climbDevices(d) {
      const m = G.cx, p = G.player;
      d.swingA = Math.sin(G.t2 / 30) * 46;
      G.layout.plats = PLATS.map(([x, y, w], i) => [x + Math.sin(G.t2 / 50 + i * 2) * 16, y, w]);
      d.plats = G.layout.plats;
      const boost = (vy, label, color) => { p.vy = vy; p.onGround = false; p.padT = 40; p.jumps = 0; p.dashCd = 0; emit('pad'); if (label) num(p.x, p.y - 56, label, color, 30); };
      if (p.onGround && p.y >= GROUND - 1 && Math.abs(p.x - SEESAW.x) < 40) { boost(-11.5, '시소!', '#ffd45e'); quake(8); d.tip = 20; }
      const bx = BAR.x + d.swingA;
      if (!(d.barCool > 0) && Math.abs(p.x - bx) < 34 && Math.abs(p.y - 20 - BAR.y) < 30) { d.barCool = 40; boost(-11, '그네!', '#aef7e6'); p.vx = Math.sign(Math.cos(G.t2 / 30)) * 5; }
      if (d.barCool > 0) d.barCool--;
      if (d.tip > 0) d.tip--;
      HOOPS.forEach((h, i) => {
        d.hoopCool[i] = Math.max(0, (d.hoopCool[i] || 0) - 1);
        if (!d.hoopCool[i] && Math.hypot(p.x - h.x, p.y - 19 - h.y) < 34) { d.hoopCool[i] = 60; m.ragFire = 200; boost(-10.5, '불꽃 가속!', '#ffb347'); burst(h.x, h.y, 54, '#ffb347'); emit('boom'); }
      });
    }
    const finalAct = {
      enter(b) {
        const d = G.cx.data;
        d.stage = 'show'; d.hoopCool = []; G.t2 = 0; b.p2 = true;
        launchScene();
      },
      step(b) {
        const m = G.cx, d = m.data, p = G.player, q = k();
        G.t2++;
        if (d.stage === 'show') { launchScene(); return; }
        if (d.stage === 'climb') {
          climbDevices(d);
          m.camY += (Math.max(0, 190 - p.y) - m.camY) * 0.14; m.camTop = -m.camY;
          const high = p.y < 60;
          if (!d.diving && (high || m.st <= 0)) { d.diving = true; emit('gasp'); m.hush = true; say('간다—!!', '#ff9db5', 60); }
          if (!d.diving) { b.x = 320 + Math.sin(G.t2 / 40) * 30; b.y = TOP; b.rot = Math.PI; b.forcePose = 'fall'; return; }
          d.v = Math.min(5.4, d.v + 0.075);
          b.y += d.v; b.x += clamp(p.x - b.x, -2.2, 2.2); b.rot += 0.42; b.forcePose = 'roll';
          d.flame = Math.min(4, 1 + (b.y - TOP) / 130);
          if (G.t2 % 12 === 0) emit('roll');
          const dist = Math.hypot(b.x - p.x, (b.y - 30) - (p.y - 20));
          d.close = dist < 170;
          if (p.attack && p.attack.t <= 2 && dist < 135) { clash(); return; }
          if (dist < 34) { if (!d.grazed) { d.grazed = true; p.invuln = 0; danger(null, body(), 16, b.x); } }
          if (b.y > p.y + 90 || b.y >= GROUND - 4) {   // 빗나감: 바닥을 뚫고, 마지막 근접전
            d.stage = 'crash'; m.hush = false; d.close = false; go('crash', 80);
          }
          return;
        }
        if (d.stage === 'crash') {
          m.camY *= 0.86; m.camTop = -m.camY;
          b.y = Math.min(GROUND, b.y + 14); b.rot += 0.5; b.forcePose = 'roll';
          if (b.y >= GROUND && !d.landed) { d.landed = true; quake(30); emit('boom'); burst(b.x, GROUND - 10, 150, '#ff7a3d'); d.hole = b.x; G.layout.plats = []; if (Math.abs(p.x - b.x) < 80 && p.y > GROUND - 60) danger(null, body(), 14, b.x); }
          if (m.st <= 0) { d.stage = 'melee'; m.camY = 0; b.y = GROUND; b.rot = 0; say('아직… 안 끝났어!', '#ff9db5', 60); light('boss'); go('rush', 30); }
          return;
        }
        // 마지막 근접전: 짧고 빠르게
        if (b.hp <= 1) { ending(false); return; }
        switch (m.state) {
          case 'rush':
            b.forcePose = 'balance'; b.rot = 0; b.y = GROUND; b.dir = toPlayer(b); b.x = clamp(b.x + b.dir * 3.6, 30, W - 30);
            if (m.st <= 0 || Math.abs(p.x - b.x) < 60) { d.hit = {}; emit('tell'); go('wind', 18); }
            break;
          case 'wind': b.forcePose = 'bow'; if (m.st <= 0) go('spinkick', 34); break;
          case 'spinkick':
            b.forcePose = 'kick'; b.rot = b.dir * q * 12.6; b.x = clamp(b.x + b.dir * 4.4, 30, W - 30); b.y = GROUND - Math.abs(Math.sin(q * Math.PI * 2)) * 34;
            danger(d.hit, box(b.x, b.y - 22, 56, 36), 14, b.x);
            if (q > 0.5 && q < 0.54) d.hit = {};
            if (m.st <= 0) { b.rot = 0; b.y = GROUND; go('pant', 56); }
            break;
          case 'pant': b.forcePose = 'hurt'; if (m.st <= 0) go('rush', 36); break;
          default: go('rush', 30);
        }
      },
    };
    function clash() {
      const m = G.cx;
      let at = null;
      m.hush = true; m.data.close = false;
      cine(150, (b, t) => {
        const p = G.player;
        if (t === 1) { at = { x: (b.x + p.x) / 2, y: (b.y + p.y) / 2 - 24, bx: b.x, by: b.y, px: p.x, py: p.y }; m.clash = { x: at.x, y: at.y, t: 0 }; stop(20); emit('clang'); }
        m.clash.t = t;
        if (t < 70) { b.x = at.bx; b.y = at.by; p.x = at.px; p.y = at.py; p.vx = 0; p.vy = 0; }
        if (t === 34) ring(at.x, at.y, 420, '#fff');
        if (t === 70) { emit('boom'); emit('boom'); quake(36); burst(at.x, at.y, 320, '#fff'); emit('cymbal'); emit('cheer'); m.hush = false; m.works = 1; banner('완벽한 마무리!', '#ffd45e'); }
        if (t >= 70) { p.x = at.px; p.y = at.py; p.vy = 0; b.x = at.bx; b.y = at.by + (t - 70) * 0.6; b.rot = 0; b.forcePose = 'cling'; }
      }, () => { m.clash = null; ending(true); });
    }
    // 마지막: 잡을 그네가 없음 → 조수와 관객이 안전망을 → 둘이 함께 → 중절모
    function ending(fromSky) {
      const m = G.cx;
      let from = null;
      m.ending = true; m.light = 'both';
      cine(760, (b, t) => {
        const p = G.player;
        if (t === 1) { from = { x: b.x, y: b.y, px: p.x, py: p.y }; m.works = 1; G.layout.plats = []; b.rot = 0; }
        if (t < 150) {   // 허공을 움켜쥐다가, 눈을 감고 팔을 벌림
          const q = t / 150, endY = Math.min(GROUND - 150, from.y + 120);
          b.x = lerp(from.x, 300, q); b.y = lerp(from.y, endY, q); b.forcePose = t < 90 ? (Math.floor(t / 14) % 2 ? 'cling' : 'hurt') : 'fall';
          p.x = lerp(from.px, 390, q); p.y = lerp(from.py, endY + 20, q); p.vy = 0; p.vx = 0;
          m.camY = Math.max(0, 200 - b.y);
          if (t === 30) num(b.x, b.y - 80, '…어?', '#fff', 40);
          if (t === 60) num(b.x, b.y - 80, '(그네가 없다)', '#cfd6ff', 50);
        } else if (t < 260) {
          const q = (t - 150) / 110;
          b.x = lerp(300, 290, q); p.x = lerp(390, 360, q);
          const y0 = Math.min(GROUND - 150, from.y + 120);
          b.y = lerp(y0, GROUND - 40, q * q); p.y = lerp(y0 + 20, GROUND - 40, q * q); p.vy = 0;
          b.forcePose = 'fall'; m.camY = Math.max(0, 200 - b.y);
          m.helpers = Math.min(1, (t - 150) / 80);
          if (t === 160) { emit('drum'); num(90, GROUND - 60, '뛰어!!', '#fff', 40); }
          if (t === 210) num(540, GROUND - 60, '이번엔… 안 놓쳐!', '#ffe9a8', 50);
        } else if (t < 320) {
          const q = (t - 260) / 60, sag = Math.sin(Math.min(1, q * 1.5) * Math.PI) * 34, hop = q > 0.66 ? Math.sin((q - 0.66) / 0.34 * Math.PI) * 14 : 0;
          m.camY = 0; m.helpers = 1; m.sag = sag;
          b.y = GROUND - 40 + sag - hop; p.y = GROUND - 40 + sag - hop; p.vy = 0; b.forcePose = 'down';
          if (t === 264) { quake(20); emit('pad'); }
        } else {
          m.sag = 0; p.vy = 0;
          b.y = t < 470 ? GROUND - 40 : t < 600 ? GROUND - 30 : GROUND - 36;
          p.y = t < 430 ? GROUND - 40 : GROUND - 30;
          b.x = 290; p.x = 360;
          if (t < 420) { b.forcePose = 'down'; if (t === 340) num(b.x, GROUND - 120, '…성공했나?', '#ffe9a8', 60); }
          else if (t < 470) { b.forcePose = 'clap'; b.dir = -1; if (t === 420) { emit('cheer'); emit('applause'); } if (t === 424) num(320, 90, '관객 전원 기립박수!', '#ffd45e', 80); }
          else if (t < 540) { b.forcePose = null; b.dir = 1; if (t === 470) num(b.x + 30, b.y - 80, '일어나.', '#fff', 40); }
          else if (t < 610) { b.forcePose = 'bow'; p.facing = -1; m.bigLight = 1; if (t === 540) { emit('cymbal'); emit('applause'); } }
          else {
            b.forcePose = 'down'; b.y = GROUND - 36;
            if (t === 610) emit('pad');
            if (t > 640 && t < 690) { const q = (t - 640) / 50; m.hatAt = { x: lerp(40, p.x, q), y: lerp(80, p.y - 42, q) - Math.sin(q * Math.PI) * 60, spin: q * 12 }; }
            if (t === 690) { m.hatAt = null; m.ragHat = true; emit('bell'); num(p.x, p.y - 70, '공동 주인공!', '#ffd45e', 60); }
            if (t === 700) { m.works = 2; emit('boom'); emit('cheer'); }
          }
        }
      }, (b) => {
        m.done = true; m.camY = 0; G.player.invuln = 90;
        G.hitSrc = 'ghost'; ctx.damageFoe(b, b.hp + 999999, 1, 0); G.hitSrc = null;
      });
    }

    return { globe: globeAct, encore: encoreAct, final: finalAct };
  }
  Object.assign(make, { CX, RX, RY, SEESAW_X: 190, HOOP: { x: 420, y: 140 }, PIVOT: { x: 320, y: -10 }, PLATS: [[330, 224, 92], [120, 130, 96], [360, 36, 92], [190, -64, 96], [330, -166, 110]], HOOPS: [{ x: 260, y: 40 }, { x: 420, y: -70 }, { x: 250, y: -190 }], BAR: { x: 250, y: 126 }, TOP: -560 });
  if (typeof module !== 'undefined') module.exports = make;
  else root.CIRCUS_P2 = make;
})(this);
