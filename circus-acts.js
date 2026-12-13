/* 서커스 1페이즈 공연 셋: 곡예와 거대한 공 → 저글링(사람 저글링·인간 탑) → 대포와 불타는 링.
   circus.js가 ctx를 넘겨 만듭니다. 그림은 circus-view.js가 G.cx.data와 G.cx.objs를 보고 그립니다. */
(function (root) {
  'use strict';
  function make(ctx) {
    const { G, rng, W, GROUND, lerp, clamp, emit, boss, num, banner, say, quake, stop, body, overlap, box, burst, ring, dust, add,
      light, style, danger, trick, struck, smack, go, k, breakAct } = ctx;
    const fast = (n) => Math.round(n * (G.cx.amp > 0 ? 0.65 : 1));   // 조명을 뺏긴 뒤에는 더 빠르게
    const toPlayer = (b) => Math.sign(G.player.x - b.x) || 1;
    const bossBox = (b) => ({ x: b.x - b.w / 2, y: b.y - b.h, w: b.w, h: b.h });
    // 바닥을 타고 퍼지는 충격
    function shock(x, dir, dmg) {
      add({ k: 'shock', x, vx: dir * 5, update(o) { o.x += o.vx; danger(o, box(o.x, GROUND - 9, 16, 18), dmg || 10); return o.t < 56 && o.x > 4 && o.x < W - 4; } });
    }

    // ==================== 1막 · 곡예와 거대한 공 ====================
    const BALL_R = 56;
    function dropBall(b, side) {
      const d = G.cx.data;
      d.stage = 'ball'; d.bent = side;
      d.ball = { x: side < 0 ? 70 : W - 70, y: 30, r: BALL_R, vx: 0, vy: 0, dent: 0 };
      say('손님! 기둥은 살살… 오, 좋은 공!', '#ffe9a8', 80);
      go('drop', 56);
    }
    function crash(b, big) {
      const side = b.x < W / 2 ? -1 : 1;
      b.x = clamp(b.x, 80, W - 80); b.y = GROUND; b.rot = 0; b.vx = 0; b.vy = 0;
      quake(22); emit('boom'); dust(b.x);
      if (big) smack(0.07, 0, '홈런! 기둥이 휘었다!');
      else say('에고, 너무 셌나?', '#ffe9a8', 60);
      dropBall(b, side);
    }
    function ballPhysics(b, d, drive, carry) {
      const o = d.ball, p = G.player;
      const on = p.onGround && p.y < GROUND - 60 && Math.abs(p.x - o.x) < 48;
      d.on = on;
      // 위에 선 라그가 선 쪽으로 공이 끌립니다: 추랑이가 굴리는 반대편에 서면 주도권 싸움.
      const pull = on ? clamp((p.x - o.x) / 30, -1, 1) * 0.11 : 0;
      o.vx = clamp((o.vx + drive + pull) * 0.99, -5.2, 5.2);
      o.x += o.vx;
      if (o.x < o.r) { o.x = o.r; o.vx = Math.abs(o.vx) * 0.8; }
      if (o.x > W - o.r) { o.x = W - o.r; o.vx = -Math.abs(o.vx) * 0.8; }
      o.vy += 0.45; o.y += o.vy;
      if (o.y >= GROUND - o.r) {
        if (o.vy > 4) { quake(12); emit('boom'); shock(o.x + 40, 1, 11); shock(o.x - 40, -1, 11); }
        o.y = GROUND - o.r; o.vy = 0;
      }
      o.roll = (o.roll || 0) + o.vx / o.r;
      if (carry !== false) G.layout.plats = [[o.x - 44, o.y - o.r + 5, 88]];
      if (on) p.x = clamp(p.x + o.vx, 10, W - 10);
      // 옆에서 굴러오면 튕겨 나감
      const under = p.y > o.y - o.r * 0.55;
      if (under && Math.abs(o.vx) > 1.4 && Math.hypot(p.x - o.x, (p.y - 19) - o.y) < o.r + 6) {
        if (danger(d, box(p.x, p.y - 19, 8, 8), 12, o.x)) p.vx = Math.sign(p.x - o.x) * 7;
      }
    }
    const ballAct = {
      enter(b) { const d = G.cx.data; d.stage = 'acro'; d.combo = 0; d.comboT = 0; b.x = 470; go('idle', 50); },
      wake(b) { const d = G.cx.data; if (d.stage === 'ball') { say('다시 올라간다!', '#ffe9a8', 40); go('mount', 30); } },
      during(b) { const d = G.cx.data; if (d.stage === 'ball' && d.ball) { ballPhysics(b, d, 0, true); } },
      hit(b, dmg) {
        const m = G.cx, d = m.data;
        if (m.state === 'face') return dmg * 1.5;
        if (d.stage === 'ball' && m.state === 'ride') {
          d.combo++; d.comboT = 130;
          if (d.combo >= 3) { d.combo = 0; say('어, 어어어—!', '#ff9db5', 50); go('wobble', 110); }
        }
        return dmg;
      },
      step(b) {
        const m = G.cx, d = m.data, p = G.player, q = k();
        if (d.comboT > 0 && --d.comboT === 0) d.combo = 0;
        if (d.stage === 'acro') { acro(b, m, d, p, q); return; }
        const o = d.ball;
        // 공을 망치로 때리면 찌그러지다 바람이 빠집니다.
        if (m.state === 'ride' || m.state === 'wobble') {
          if (struck('ball', box(o.x, o.y + 14, o.r * 2, o.r * 1.1))) {
            o.dent++; o.vx += p.facing * 1.6; o.squash = 10; num(o.x, o.y, o.dent < 5 ? '푸욱' : '푸슈우—!', '#ffe9a8', 30);
            if (o.dent >= 5) { style('공에 구멍!'); d.dir = -2.2; d.next = -0.9; go('deflate', 190); G.layout.plats = []; return; }
          }
        }
        if (o && o.squash > 0) o.squash--;
        switch (m.state) {
          case 'drop': {
            o.vy += 0.45; o.y += o.vy; o.x = lerp(o.x, o.x < W / 2 ? 150 : W - 150, 0.03);
            if (o.y >= GROUND - o.r) { o.y = GROUND - o.r; if (o.vy > 2) { o.vy = -o.vy * 0.45; quake(14); emit('boom'); } else o.vy = 0; }
            danger(d, box(o.x, o.y + 20, o.r * 1.4, o.r), 12);
            b.forcePose = 'cheer';
            if (m.st <= 0) go('mount', 30);
            break;
          }
          case 'mount':
            if (!d.from || m.st === m.len - 1) d.from = { x: b.x, y: b.y };
            b.x = lerp(d.from.x, o.x, q); b.y = lerp(d.from.y, o.y - o.r + 2, q) - Math.sin(q * Math.PI) * 70; b.forcePose = 'roll'; b.rot = q * Math.PI * 2;
            ballPhysics(b, d, 0, true);
            if (m.st <= 0) { b.rot = 0; d.from = null; d.lift = 0; go('ride', fast(100)); }
            break;
          case 'ride': {   // 공 굴리기: 곡예를 섞어 가며 라그를 향해
            const t = d.trick;
            let drive = clamp((p.x - o.x) * 0.0012, -0.08, 0.08);
            if (t === 'charge') drive = (Math.sign(p.x - o.x) || 1) * 0.2;
            d.lift = Math.max(0, (d.lift || 0) + (d.liftV || 0)); d.liftV = (d.liftV || 0) - 0.5;
            if (d.lift === 0 && d.liftV < 0) {
              if (t === 'hop' && d.hopping) { d.hopping = false; quake(12); emit('boom'); shock(o.x + 50, 1, 11); shock(o.x - 50, -1, 11); }
              d.liftV = 0;
            }
            ballPhysics(b, d, drive, true);
            b.x = o.x; b.y = o.y - o.r + 2 - d.lift; b.forcePose = d.lift > 0 ? 'cheer' : 'balance'; b.dir = Math.sign(o.vx) || toPlayer(b);
            b.rot = clamp(o.vx * 0.03, -0.2, 0.2);
            if (d.on && d.lift === 0 && Math.abs(p.x - b.x) < 18) p.vx += Math.sign(p.x - b.x || 1) * 0.3;
            if (m.st <= 0) {
              d.trick = trick(['charge', 'hop', 'reverse', 'stomp']);
              if (d.trick === 'hop') { d.liftV = 8.5; d.lift = 1; d.hopping = true; emit('pad'); }
              if (d.trick === 'reverse') { o.vx = -(o.vx || 2) * 1.7; num(o.x, o.y - o.r - 50, '급회전!', '#ffd45e', 30); emit('tell'); }
              if (d.trick === 'stomp') { o.vy = -8.5; o.y -= 1; num(o.x, o.y - o.r - 50, '쿵!', '#ffd45e', 30); emit('drum'); }
              if (d.trick === 'charge') { num(o.x, o.y - o.r - 50, '돌진!', '#ff9db5', 30); emit('tell'); }
              go('ride', fast(d.trick === 'charge' ? 70 : 95));
            }
            break;
          }
          case 'wobble':   // 양팔을 휘저음: 반대편으로 대시하면 무게중심이 바뀜
            ballPhysics(b, d, 0, true);
            b.x = o.x + Math.sin(G.frame / 3) * 14; b.y = o.y - o.r + 2; b.forcePose = 'balance'; b.rot = Math.sin(G.frame / 4) * 0.5;
            if (p.dash > 0 && p.y < GROUND - 30 && Math.abs(p.x - o.x) < 130) {
              b.rot = 0; o.vx = -p.facing * 4.6; b.x = clamp(o.x - p.facing * 90, 40, W - 40); b.y = GROUND; m.lie = true;
              G.layout.plats = [];
              smack(0.1, 100, '무게중심! 공에 깔렸다!');
              num(b.x, GROUND - 60, '납작', '#ffe9a8', 50);
              go('ride', 80); d.trick = null;
              return;
            }
            if (m.st <= 0) { b.rot = 0; say('휴, 세이프!', '#ffe9a8', 40); go('ride', 70); }
            break;
          case 'deflate': {   // 바람 빠진 공이 제멋대로: 새는 구멍을 보면 다음 방향을 알 수 있음
            const t = m.len - m.st;
            o.r = lerp(BALL_R, 24, q);
            if (t % 34 === 33) { d.dir = d.next; d.next = rng() * Math.PI * 2; emit('drumrip'); }
            o.x += Math.cos(d.dir) * 5.2; o.y += Math.sin(d.dir) * 5.2;
            if (o.x < o.r || o.x > W - o.r) { d.dir = Math.PI - d.dir; o.x = clamp(o.x, o.r, W - o.r); quake(6); }
            if (o.y < 40 || o.y > GROUND - o.r) { d.dir = -d.dir; o.y = clamp(o.y, 40, GROUND - o.r); quake(6); }
            o.roll += 0.4;
            b.x = o.x - Math.cos(d.dir) * (o.r + 14); b.y = o.y - Math.sin(d.dir) * o.r + 30; b.forcePose = 'cling'; b.rot = d.dir + Math.PI / 2;
            danger(d, box(o.x, o.y, o.r * 1.5, o.r * 1.5), 9);
            if (m.st <= 0) {
              b.rot = 0; b.y = GROUND; b.x = clamp(b.x, 60, W - 60); d.ball = null; d.face = true;
              say('읍?! 앞이, 앞이—!', '#ff9db5', 90); emit('boom'); light('rag', '스포트라이트가 넘어왔다!');
              go('face', 190);
            }
            break;
          }
          case 'face':   // 쪼그라든 공이 얼굴에 철썩
            b.forcePose = 'hurt'; b.y = GROUND; b.x = clamp(b.x + Math.sin(G.frame / 17) * 1.8, 50, W - 50); b.rot = Math.sin(G.frame / 9) * 0.25;
            if (m.st <= 0) { d.face = false; b.rot = 0; breakAct('푸하! …좋아, 다음 공연!', 70); }
            break;
        }
      },
    };
    // 거대 공이 떨어지기 전의 근접 곡예: 지팡이 회전 차기와 활처럼 휘어 발사
    function acro(b, m, d, p, q) {
      switch (m.state) {
        case 'idle':
          b.forcePose = null; b.y = GROUND; b.rot = 0; b.dir = toPlayer(b);
          if (Math.abs(p.x - b.x) > 110) b.x += b.dir * 2.2;
          if (m.st <= 0) {
            if (trick(['kick', 'bow']) === 'kick') { go('kickWind', fast(30)); emit('tell'); }
            else { d.dir = toPlayer(b); go('bend', fast(36)); emit('tell'); }
          }
          break;
        case 'kickWind':
          b.forcePose = 'bow'; b.dir = toPlayer(b); b.rot = -b.dir * q * 0.35; d.staff = 'lean';
          if (m.st <= 0) { d.hit1 = {}; emit('swing', { heavy: true }); go('kick', 18); }
          break;
        case 'kick':
          b.forcePose = 'kick'; b.x = clamp(b.x + b.dir * 4.5, 30, W - 30); b.y = GROUND - 14 - Math.sin(q * Math.PI) * 14; b.rot = 0;
          danger(d.hit1, box(b.x + b.dir * 28, GROUND - 38, 44, 24), 12, b.x);
          if (m.st <= 0) { d.hit2 = {}; emit('swing', { heavy: true }); go('sweep', 22); }
          break;
        case 'sweep':   // 지팡이를 축으로 한 바퀴 더: 낮은 곳
          b.forcePose = 'kick'; b.y = GROUND; b.rot = b.dir * q * Math.PI * 2;
          b.x = clamp(b.x + b.dir * 2.5, 30, W - 30);
          danger(d.hit2, box(b.x + b.dir * 34, GROUND - 7, 58, 14), 11, b.x);
          if (m.st <= 0) { b.rot = 0; go('recover', fast(38)); }
          break;
        case 'recover':
          b.forcePose = 'bow'; b.y = GROUND; b.rot = 0; d.staff = null;
          if (m.st <= 0) go('idle', fast(24));
          break;
        case 'bend':   // 지팡이에 체중을 실어 활처럼
          b.forcePose = 'clap'; b.rot = -d.dir * q * 0.5; b.dir = d.dir; d.staff = 'bend'; d.bend = q;
          if (m.st <= 0) { d.staff = null; b.vx = d.dir * 7.5; b.vy = -7.6; d.walls = 0; d.batted = false; d.roll = {}; emit('pad'); go('fly', 400); }
          break;
        case 'fly': {   // 몸을 말고 날아가 굴러다님
          b.forcePose = 'roll'; b.rot += b.vx * 0.045;
          b.x += b.vx; b.y += b.vy; b.vy += 0.4;
          if (b.y >= GROUND) { b.y = GROUND; b.vy = 0; if (!d.batted) b.vx = Math.sign(b.vx || 1) * 6.6; if (G.frame % 4 === 0) dust(b.x); }
          if (b.x < 30 || b.x > W - 30) {
            b.x = clamp(b.x, 30, W - 30); b.vx = -b.vx; d.walls++; quake(10); emit('boom'); dust(b.x);
            if (d.batted) { crash(b, true); return; }
            if (d.walls >= 3) { crash(b, false); return; }
          }
          if (!d.batted && struck('roll', bossBox(b))) {   // 야구공처럼 되받아치기
            d.batted = true; b.vx = (b.x >= p.x ? 1 : -1) * 14; b.vy = -4; stop(10); emit('clang');
            num(b.x, b.y - 70, '뻐엉—!', '#fff2a8', 40); style('받아쳤다!');
          }
          if (!d.batted) danger(d.roll, box(b.x, b.y - 26, 42, 44), 14, b.x);
          if (m.st <= 0) crash(b, false);
          break;
        }
        default: go('idle', 20);
      }
    }

    // ==================== 2막 · 저글링 ====================
    const COLOR = ['r', 'b', 'y'];
    const newBall = (i) => ({ c: COLOR[i % 3], st: 'hand', x: 0, y: 0, vx: 0, vy: 0, wait: 0, n: 0 });
    function resetBalls(d) { d.stage = 'balls'; d.balls = [0, 1, 2].map(newBall); d.throws = 0; d.busy = 0; d.tempo = 0; d.phase = 0; G.layout.pads = []; G.layout.plats = []; }
    const homeX = () => (G.player.x < W / 2 ? 500 : 140);
    function throwBall(b, d, o) {
      const p = G.player, dir = toPlayer(b);
      o.st = 'fly'; o.n = 0; o.x = b.x + dir * 20; o.y = b.y - 70; o.near = false;
      if (o.c === 'y') { const len = Math.hypot(p.x - o.x, p.y - 20 - o.y) || 1; o.vx = (p.x - o.x) / len * 7.4; o.vy = (p.y - 20 - o.y) / len * 7.4; }
      else { const air = o.c === 'b' ? 58 : 48; o.vx = (p.x - o.x) / air; o.vy = o.c === 'b' ? -9 : -6.5; }
      d.throwPose = 16; emit('swing', {});
    }
    function ballStep(b, d, o) {
      const p = G.player, hx = b.x, hy = b.y - 66;
      if (o.st === 'hand') return;
      if (o.st === 'fly' || o.st === 'rest') {   // 라그가 치면 추랑이에게 되돌아감
        if (struck(o, box(o.x, o.y, 28, 28))) {
          const sp = o.c === 'y' ? 13 : 9, len = Math.hypot(hx - o.x, hy - o.y) || 1;
          o.st = 'back'; o.vx = (hx - o.x) / len * sp; o.vy = (hy - o.y) / len * sp; stop(4); emit('reflect');
          if (o.c === 'y') style('총알 반사!');
          return;
        }
      }
      if (o.st === 'fly') {
        o.x += o.vx; o.y += o.vy;
        if (o.c !== 'y') o.vy += o.c === 'b' ? 0.36 : 0.3;
        if (o.x < 8 || o.x > W - 8) { o.x = clamp(o.x, 8, W - 8); o.vx = -o.vx; if (o.c === 'y') emit('clang'); if (++o.n > 4) o.st = 'rest'; }
        if (o.y < 14 && o.c === 'y') { o.y = 14; o.vy = Math.abs(o.vy); }
        if (o.y >= GROUND - 9) {
          o.y = GROUND - 9;
          if (o.c === 'r' && o.n < 3) { o.n++; o.vy = -7.6; o.vx *= 0.9; emit('pad'); }
          else if (o.c === 'b') { o.st = 'rest'; o.wait = 80; quake(10); emit('boom'); dust(o.x); ring(o.x, GROUND - 4, 44, '#7fb4ff'); danger(o, box(o.x, GROUND - 14, 64, 28), 14); d.dents = (d.dents || []).concat({ x: o.x, t: 150 }).slice(-4); }
          else { o.st = 'rest'; o.wait = 80; o.vx = 0; o.vy = 0; }
        }
        if (o.st === 'fly') danger(o, box(o.x, o.y, 18, 18), o.c === 'b' ? 14 : o.c === 'y' ? 11 : 9);
      } else if (o.st === 'rest') { if (--o.wait <= 0) o.st = 'return'; }
      else if (o.st === 'return') { o.x += (hx - o.x) * 0.09; o.y += (hy - o.y) * 0.09 - 2; if (Math.hypot(hx - o.x, hy - o.y) < 26) o.st = 'hand'; }
      else {   // back
        o.x += o.vx; o.y += o.vy;
        const len = Math.hypot(hx - o.x, hy - o.y) || 1, sp = Math.hypot(o.vx, o.vy);
        o.vx = (hx - o.x) / len * sp; o.vy = (hy - o.y) / len * sp;
        if (len < sp + 14) {
          if (d.busy > 0) {   // 받을 손이 없음: 얼굴에 정통
            o.st = 'rest'; o.wait = 140; o.vx = 0; o.y = GROUND - 9;
            smack(0.06, 0, '손이 모자라! 얼굴에 퍽!');
            for (const q of d.balls) if (q !== o && q.st !== 'rest') { q.st = 'rest'; q.wait = 150 + (rng() * 40 | 0); q.y = GROUND - 9; q.x = clamp(q.x || b.x + (rng() - 0.5) * 240, 30, W - 30); }
            say('내 공! 내 공!!', '#ff9db5', 70); go('scramble', 130);
          } else {
            o.st = 'hand'; d.busy = 38; d.tempo = Math.min(5, d.tempo + 1); emit('pad');
            if (d.tempo === 1) say('같이 해 주는 거야?! 좋아!', '#ffe9a8', 60); else num(b.x, b.y - 96, '착!', '#ffe9a8', 24);
            light('boss');
          }
        }
      }
    }
    function whipPoints(o) {   // 사슬 다섯 마디: 위에서 바닥으로 내려침
      const a = o.ang;
      return [1, 2, 3, 4, 5].map((i) => ({ x: o.x + o.dir * Math.cos(a) * i * 56, y: Math.min(GROUND - 16, o.y - Math.sin(a) * i * 56) }));
    }
    function humanTrick(b, d, kind) {
      const p = G.player, dir = toPlayer(b);
      if (kind === 'kick') {
        num(b.x, b.y - 100, '공중 발차기!', '#ffd45e', 36);
        for (const off of [0, 34]) add({ k: 'diver', x: b.x, y: b.y - 40, delay: off, phase: 0, update(o) {
          if (o.t < o.delay) return true;
          const t = o.t - o.delay;
          if (t < 30) { o.x = lerp(b.x, clamp(p.x - dir * 130, 30, W - 30), t / 30); o.y = lerp(b.y - 40, 90, Math.sin(t / 30 * Math.PI / 2)); o.phase = 0; }
          else if (t === 30) { const len = Math.hypot(p.x - o.x, GROUND - 16 - o.y) || 1; o.vx = (p.x - o.x) / len * 9.5; o.vy = (GROUND - 16 - o.y) / len * 9.5; emit('tell'); o.phase = 1; }
          else if (t > 44) { o.phase = 2; o.x += o.vx; o.y += o.vy; if (o.y >= GROUND - 14) { dust(o.x); quake(6); return false; } danger(o, box(o.x, o.y, 30, 26), 13); }
          return t < 140;
        } });
        go('human', fast(110));
      } else if (kind === 'pinwheel') {
        num(b.x, b.y - 100, '바람개비!', '#ffd45e', 36);
        add({ k: 'pinwheel', x: b.x, y: GROUND - 42, a: 0, vx: dir * 3.3, hit: {}, update(o) {
          o.a += 0.16; if (o.t > 26) o.x += o.vx;
          for (const s of [0, Math.PI]) danger(o.hit, box(o.x + Math.cos(o.a + s) * 30, o.y + Math.sin(o.a + s) * 30, 26, 26), 12, o.x);
          return o.x > -50 && o.x < W + 50;
        } });
        go('human', fast(140));
      } else {
        num(b.x, b.y - 100, '인간 채찍!', '#ffd45e', 36);
        add({ k: 'whip', x: clamp(b.x, 40, W - 40), y: GROUND - 60, dir, ang: 1.5, hit: {}, update(o) {
          if (o.t < 40) o.ang = 1.5 + Math.sin(o.t / 6) * 0.08;
          else if (o.t < 58) { o.ang = lerp(1.5, -0.35, (o.t - 40) / 18); if (o.t === 41) emit('swing', { heavy: true }); }
          else if (o.t === 58) { quake(14); emit('boom'); dust(o.x + o.dir * 170); }
          const pts = whipPoints(o);
          if (struck(o, box(pts[2].x, pts[2].y, 36, 36))) {   // 가운데를 치면 끊어짐
            style('사슬을 끊었다!'); emit('clang'); smack(0.035, 0, '');
            for (let i = 0; i < 5; i++) add({ k: 'flung', x: pts[i].x, y: pts[i].y, vx: (i < 2 ? -1 : 1) * o.dir * (4 + i), vy: -7, update(q) { q.x += q.vx; q.y += q.vy; q.vy += 0.4; return q.t < 50; } });
            d.cut = (d.cut || 0) + 1;
            return false;
          }
          if (o.t >= 44 && o.t < 62) for (const pt of pts) danger(o.hit, box(pt.x, pt.y, 34, 30), 14, o.x);
          return o.t < 82;
        } });
        go('human', fast(120));
      }
    }
    const juggleAct = {
      enter(b) { const d = G.cx.data; b.x = 480; resetBalls(d); say('공 세 개! …아니 네 개!', '#ffe9a8', 70); go('juggle', 60); },
      during(b) { const d = G.cx.data; if (d.stage === 'balls') for (const o of d.balls) if (o.st !== 'hand') ballStep(b, d, o); },
      wake(b) { const d = G.cx.data; if (d.stage === 'tower') { resetBalls(d); d.stage = 'human'; d.shows = 0; go('human', 40); } },
      step(b) {
        const m = G.cx, d = m.data, p = G.player, q = k();
        if (d.throwPose > 0) d.throwPose--;
        if (d.busy > 0) d.busy--;
        d.phase += 0.09;
        if (d.dents) { for (const e of d.dents) e.t--; d.dents = d.dents.filter((e) => e.t > 0); }
        if (d.stage === 'balls') {
          for (const o of d.balls) ballStep(b, d, o);
          if (m.state === 'scramble') {   // 공을 주우러 허둥지둥
            b.x = clamp(b.x + Math.sign(Math.sin(G.frame / 13)) * 3.6, 50, W - 50); b.y = GROUND - Math.abs(Math.sin(G.frame / 6)) * 10; b.forcePose = 'balance'; b.dir = Math.sin(G.frame / 13) > 0 ? 1 : -1;
            if (m.st <= 0) { d.stage = 'toss'; d.balls = []; num(b.x, b.y - 96, '어…? 이건 조수잖아', '#cfd6ff', 60); emit('gasp'); go('toss', 110); }
            return;
          }
          b.x += (homeX() - b.x) * 0.02; b.y = GROUND; b.rot = 0; b.dir = toPlayer(b); b.forcePose = d.throwPose > 0 ? 'throw' : d.busy > 14 ? 'cheer' : null;
          if (m.st <= 0) {
            const held = d.balls.filter((o) => o.st === 'hand');
            if (held.length > 1) {
              throwBall(b, d, held[Math.floor(rng() * held.length)]);
              if (++d.throws % 4 === 0 && d.balls.length < 6) { d.balls.push(newBall(d.balls.length)); num(b.x, b.y - 100, '하나 더!', '#ffd45e', 30); }
            }
            go('juggle', fast(Math.max(30, 66 - d.tempo * 7)));
          }
          return;
        }
        if (d.stage === 'toss') {   // 조수를 던지고 눈썹을 치켜올림
          b.forcePose = m.st > 70 ? 'throw' : 'cheer'; b.y = GROUND; b.rot = 0;
          d.tossT = m.len - m.st;
          if (m.st === 40) say('…좋은 생각이 났다!', '#ffe9a8', 50);
          if (m.st <= 0) { d.stage = 'human'; d.shows = 0; d.cut = 0; banner('인간 저글링!', '#ff9db5'); go('human', 20); }
          return;
        }
        if (d.stage === 'human') {
          b.x += (homeX() - b.x) * 0.02; b.y = GROUND; b.rot = 0; b.dir = toPlayer(b); b.forcePose = m.st > m.len - 24 ? 'throw' : null;
          if (m.st <= 0) {
            if (d.shows >= 3 || d.cut >= 2) {
              d.stage = 'tower'; d.base = clamp(p.x < W / 2 ? 450 : 190, 150, W - 150); d.angle = 0; d.broke = false;
              G.layout.pads = [clamp(d.base + (d.base > W / 2 ? -110 : 110), 40, W - 40)];
              say('전원 집합! 탑 쌓기!', '#ffd45e', 60); emit('drum'); go('rise', 90);
              return;
            }
            d.shows++; humanTrick(b, d, trick(['kick', 'pinwheel', 'whip']));
          }
          return;
        }
        tower(b, m, d, p, q);
      },
    };
    // 인간 탑: 다 쌓이면 벌목한 나무처럼 쓰러지고, 가운데를 치면 위쪽이 통째로 떨어집니다.
    const TOWER_H = 200;
    function tower(b, m, d, p, q) {
      const mid = () => box(d.base, GROUND - 120, 44, 56);
      if ((m.state === 'rise' || m.state === 'point') && !d.broke && struck('tower', mid())) {
        d.broke = true; G.layout.pads = [];
        b.x = d.base; b.y = GROUND; m.lie = true;
        for (let i = 0; i < 6; i++) add({ k: 'flung', x: d.base, y: GROUND - 20 - i * 30, vx: (i % 2 ? 1 : -1) * (2 + i), vy: -6 - i * 0.5, update(o) { o.x += o.vx; o.y += o.vy; o.vy += 0.4; return o.y < GROUND + 40 && o.t < 70; } });
        smack(0.11, 100, '탑 중간을 쳤다!');
        go('after', 1);
        return;
      }
      if (m.state === 'rise') {
        d.h = TOWER_H * Math.min(1, q * 1.15); b.x = d.base; b.y = GROUND - d.h; b.forcePose = 'balance'; b.rot = 0;
        if (m.st <= 0) { d.fall = Math.sign(p.x - d.base) || 1; m.hush = true; say('저기다!', '#ff9db5', 40); go('point', 46); }
      } else if (m.state === 'point') {
        b.forcePose = 'throw'; b.dir = d.fall; b.x = d.base + Math.sin(G.frame / 3) * 2; b.y = GROUND - d.h;
        if (m.st % 6 === 0) emit('roll');
        if (m.st <= 0) { d.hit = {}; G.layout.pads = []; emit('drumrip'); go('timber', 44); }
      } else if (m.state === 'timber') {
        d.angle = Math.PI / 2 * q * q;
        const at = (r) => ({ x: clamp(d.base + d.fall * Math.sin(d.angle) * r, 20, W - 20), y: GROUND - Math.cos(d.angle) * r });
        const tip = at(TOWER_H + 14);
        b.x = tip.x; b.y = Math.min(GROUND, tip.y); b.rot = d.fall * d.angle; b.forcePose = 'fall';
        if (d.angle > 0.7) for (let r = 40; r <= TOWER_H; r += 40) { const pt = at(r); danger(d.hit, box(pt.x, pt.y, 36, 34), 18, d.base); }
        if (m.st <= 0) {
          quake(28); emit('boom'); stop(6); if (m.hush) { m.hush = false; emit('cymbal'); }
          for (let r = 40; r <= TOWER_H; r += 40) dust(at(r).x);
          b.y = GROUND; b.rot = 0; b.forcePose = 'down';
          // 쓰러진 탑은 낮은 징검다리
          const x0 = Math.min(d.base, at(TOWER_H).x), len = Math.abs(at(TOWER_H).x - d.base);
          G.layout.plats = [[x0, GROUND - 24, len]];
          go('bridge', 170);
        }
      } else if (m.state === 'bridge') {
        d.domino = m.len - m.st; b.forcePose = 'down';
        if (m.st <= 0) go('after', 1);
      } else if (m.state === 'after') {
        if (m.st <= 0 && m.daze === 0) { resetBalls(d); say('휴… 다시 공으로!', '#ffe9a8', 50); go('juggle', 50); }
      } else go('after', 1);
    }

    // ==================== 3막 · 대포와 불타는 링 ====================
    const RING_SETS = [
      [[200, 190], [440, 190], [320, 110]],
      [[180, 140], [460, 140], [320, 200]],
      [[220, 100], [420, 100], [300, 210]],
    ];
    const POLES = [170, 470];
    const makeCannon = (x, y, ang) => ({ x, y, ang, manual: false });
    const muzzle = (c) => ({ x: c.x + Math.cos(c.ang) * 36, y: c.y + Math.sin(c.ang) * 36 });
    function setRings(d, i) { d.rings = RING_SETS[i % RING_SETS.length].map(([x, y]) => ({ x, y, turn: null, cool: 0, ragCool: 0 })); }
    // 대포에서 나갔을 때 지날 길(불씨 미리 흐름)
    function path(d, c) {
      const pts = [], mz = muzzle(c);
      let x = mz.x, y = mz.y, vx = Math.cos(c.ang) * 9, vy = Math.sin(c.ang) * 9, used = new Set();
      for (let i = 0; i < 80; i++) {
        x += vx; y += vy; pts.push({ x, y });
        for (const r of d.rings) if (!used.has(r) && Math.hypot(x - r.x, y - r.y) < 30) { used.add(r); if (r.turn !== null) { const s = Math.hypot(vx, vy); vx = Math.cos(r.turn) * s; vy = Math.sin(r.turn) * s; } }
        if (x < 14 || x > W - 14 || y < 30 || y > GROUND - 4) break;
      }
      return pts;
    }
    function aimAt(c) {   // 위쪽 반원 안에서 라그를 따라감(천장 대포는 아래쪽)
      const p = G.player;
      let a = Math.atan2(p.y - 24 - c.y, p.x - c.x);
      if (c.top) return clamp(a, 0.25, Math.PI - 0.25);
      if (a > 0) a = p.x < c.x ? -Math.PI + 0.16 : -0.16;
      return clamp(a, -Math.PI + 0.16, -0.16);
    }
    function load(b, d, i) {
      const c = d.cannons[i];
      d.at = i; c.manual = false; b.x = c.x; b.y = c.y + 20; b.rot = 0; G.cx.hidden = true; d.inside = true;
    }
    function fire(b, d) {
      const c = d.cannons[d.at], mz = muzzle(c);
      G.cx.hidden = false; d.inside = false; G.cx.hush = false;
      b.x = mz.x; b.y = mz.y + 28; d.vx = Math.cos(c.ang) * 9; d.vy = Math.sin(c.ang) * 9; d.flame = 0; d.passed = new Set(); d.turned = c.manual; d.manualShot = c.manual;
      c.kick = 14; d.hit = {};
      emit('boom'); quake(20); burst(mz.x, mz.y, 70, '#ffb347');
      go('flight', 150);
    }
    function land(b, d, long) { G.cx.hidden = false; b.rot = 0; d.vx *= 0.3; go('land', long || 90); }
    function nextShot(b, d) {
      if (d.left > 0) {
        d.left--;
        const i = (d.at + 1) % d.cannons.length;
        load(b, d, i); emit('tell'); go('fuse', 48);
      } else { b.x = clamp(b.x, 60, W - 60); b.y = Math.min(b.y, GROUND); land(b, d); }
    }
    function cannonShared(b, d, input) {   // 대포·링은 라그도 만지고 탈 수 있음
      const m = G.cx, p = G.player;
      for (const c of d.cannons) {
        if (c.kick > 0) c.kick--;
        if (m.inCannon && m.inCannon.c === c) continue;
        if (struck(c, box(c.x, c.y + (c.top ? -4 : 4), 60, 44))) {
          const up = !(p.plunge || p.y < c.y - 24);
          c.ang = clamp(c.ang + (up ? -1 : 1) * 0.3 * (Math.cos(c.ang) >= 0 ? 1 : -1), c.top ? 0.2 : -Math.PI + 0.1, c.top ? Math.PI - 0.2 : -0.1);
          c.manual = true; num(c.x, c.y - 40, up ? '입구 올리기' : '입구 내리기', '#aef7e6', 30); emit('clang');
        }
      }
      for (const r of d.rings) {
        if (r.cool > 0) r.cool--;
        if (r.ragCool > 0) r.ragCool--;
        if (struck(r, box(r.x, r.y, 26, 60))) {
          const order = [p.facing > 0 ? 0 : Math.PI, -Math.PI / 2, p.facing > 0 ? Math.PI : 0, Math.PI / 2];
          const i = order.indexOf(r.turn);
          r.turn = order[(i + 1) % order.length]; emit('clang'); num(r.x, r.y - 40, '링 방향 전환', '#aef7e6', 30);
        }
        // 불꽃이 가라앉은 링을 통과하면 라그가 불을 두름
        if (r.cool === 0 && r.ragCool === 0 && Math.hypot(p.x - r.x, p.y - 19 - r.y) < 26) {
          r.ragCool = 120; m.ragFire = 260; p.dashCd = 0; p.vx = p.facing * 9; p.jumps = 0;
          emit('boom'); burst(r.x, r.y, 50, '#ffb347'); num(p.x, p.y - 60, '불꽃 가속!', '#ffb347', 40); style('');
        }
      }
      if (m.ragFire > 0 && p.dash > 0) p.x = clamp(p.x + p.facing * 3.4, 10, W - 10);
      // 빈 대포에 들어가기: ↓를 눌러 잠깐 버티면
      const inside = m.inCannon;
      if (inside) {
        const c = inside.c;
        inside.t++;
        if (input && input.left) inside.ang = Math.max(-Math.PI + 0.2, inside.ang - 0.05);
        if (input && input.right) inside.ang = Math.min(-0.2, inside.ang + 0.05);
        c.ang = inside.ang; p.hidden = true; p.x = c.x; p.y = c.y + 18; p.vx = 0; p.vy = 0; p.invuln = Math.max(p.invuln, 2);
        const fireNow = (input && input.attack && !inside.held) || inside.t > 180;
        inside.held = !!(input && input.attack);
        if (fireNow) {
          m.inCannon = null; p.hidden = false; p.x = muzzle(c).x; p.y = muzzle(c).y + 20;
          p.vx = Math.cos(c.ang) * 11; p.vy = Math.sin(c.ang) * 11; p.padT = 30; m.ragFire = Math.max(m.ragFire, 120); p.invuln = Math.max(p.invuln, 30); c.kick = 14;
          emit('boom'); quake(12); burst(p.x, p.y - 20, 60, '#ffb347');
        }
      } else if (input && input.down && p.onGround) {
        const c = d.cannons.find((o, i) => !o.top && !(d.inside && d.at === i) && Math.abs(p.x - o.x) < 24 && p.y > o.y - 10);
        d.hold = c ? (d.hold || 0) + 1 : 0;
        if (c && d.hold > 12) { d.hold = 0; m.inCannon = { c, ang: clamp(c.ang, -Math.PI + 0.2, -0.2), t: 0, held: true }; num(c.x, c.y - 40, '←→ 조준 · Z 발사', '#aef7e6', 80); }
      } else d.hold = 0;
    }
    const cannonAct = {
      enter(b) {
        const m = G.cx, d = m.data;
        d.cannons = [makeCannon(80, GROUND - 24, -0.6)]; d.volley = 0; d.left = 0; d.at = 0; d.trail = []; d.debris = [];
        setRings(d, 0); d.rings = [d.rings[0]];
        m.dim = 0.8; b.x = 228; b.y = GROUND;
        go('wave', 110);
      },
      step(b, input) {
        const m = G.cx, d = m.data, p = G.player, q = k();
        for (const f of d.trail) { f.life--; if (f.y > GROUND - 70) danger(f, box(f.x, f.y, 14, 18), 7); }
        d.trail = d.trail.filter((f) => f.life > 0);
        cannonShared(b, d, input);
        switch (m.state) {
          case 'idle': go('wave', 110); break;
          case 'wave':   // 불타는 링에 손을 넣었다 빼 보이기
            b.forcePose = 'cheer'; b.y = GROUND; b.dir = toPlayer(b);
            if (m.st === 70) num(b.x, b.y - 90, '하나도 안 뜨거워!', '#ffe9a8', 50);
            if (m.st <= 0) { b.x = 80; say('대포 나가신다!', '#ffd45e', 50); setRings(d, 0); m.dim = 0.35; go('into', 34); }
            break;
          case 'into':
            b.forcePose = 'roll'; b.x = d.cannons[0].x; b.y = GROUND - Math.sin(q * Math.PI) * 70; b.rot = q * 6.3;
            if (m.st <= 0) { d.left = 0; load(b, d, 0); go('fuse', 90); }
            break;
          case 'fuse': {
            const c = d.cannons[d.at];
            if (m.st > 26 && !c.manual) c.ang += (aimAt(c) - c.ang) * 0.14;
            if (m.st === 20) { emit('tell'); }
            if (m.st % 8 === 0) emit('roll');
            d.fuse = q; d.path = path(d, c); b.x = c.x; b.y = c.y + 20;
            if (m.st <= 0) fire(b, d);
            break;
          }
          case 'flight': {
            b.forcePose = 'roll'; b.x += d.vx; b.y += d.vy; b.rot += 0.5;
            const cx = b.x, cy = b.y - 28;
            if (d.flame > 0 && G.frame % 3 === 0) d.trail.push({ x: cx, y: cy, life: 76 });
            for (const r of d.rings) {
              if (d.passed.has(r) || Math.hypot(cx - r.x, cy - r.y) > 32) continue;
              d.passed.add(r); d.flame++; r.cool = 90;
              let speed = Math.min(13, Math.hypot(d.vx, d.vy) * 1.16), dir = Math.atan2(d.vy, d.vx);
              if (r.turn !== null) {
                dir = r.turn; d.turned = true; b.x = r.x; b.y = r.y + 28;
                // 두 링이 서로 마주 보면 끝없는 왕복
                const o = d.rings.find((s) => s !== r && s.turn !== null && Math.abs(s.y - r.y) < 34 && Math.cos(r.turn) * (s.x - r.x) > 40 && Math.cos(s.turn) * (r.x - s.x) > 40);
                if (o) { d.pair = [r, o]; style('링을 마주 보게!'); say('하하! 봤지? …어라?', '#ffe9a8', 60); go('loop', 160); return; }
              }
              d.vx = Math.cos(dir) * speed; d.vy = Math.sin(dir) * speed; emit('boom'); burst(r.x, r.y, 54, '#ffb347');
            }
            danger(d.hit, box(b.x, b.y - 28, 44, 42), 15 + d.flame * 2, b.x - d.vx);
            const pole = d.manualShot && POLES.find((x) => Math.abs(b.x - x) < 12 && b.y - 28 > 130);
            if (pole && m.len - m.st > 4) { b.x = pole; b.y = Math.min(GROUND, b.y); d.bentPole = pole; m.lie = false; smack(0.08, 100, '기둥에 처박혔다!'); land(b, d, 1); return; }
            if (b.y - 56 < 16) {
              if (d.turned) { b.y = 76; d.bulge = { x: b.x, t: 60 }; emit('boom'); quake(24);
                for (let i = 0; i < 6; i++) add({ k: 'debris', x: b.x + (rng() - 0.5) * 220, y: -10 - i * 24, vy: 2, spin: i, update(o) { o.vy += 0.25; o.y += o.vy; o.spin += 0.2; danger(o, box(o.x, o.y, 20, 20), 9); if (o.y > GROUND - 8) { dust(o.x); return false; } return true; } });
                smack(0.07, 90, '천장에 머리!'); land(b, d, 1); return; }
              d.vy = Math.abs(d.vy); b.y = 74; emit('pad');
            }
            if (b.y > GROUND) {
              b.y = GROUND;
              if (d.turned && d.vy > 3.5) { dust(b.x); smack(0.07, 100, '바닥을 파고들었다!'); land(b, d, 1); return; }
              d.vy = -Math.abs(d.vy) * 0.8; dust(b.x);
            }
            if (b.x < 18 || b.x > W - 18) {   // 벽 뒤 거대 쿠션
              b.x = clamp(b.x, 18, W - 18); d.cushion = { x: b.x < W / 2 ? 0 : W, y: b.y - 28, t: 24 }; emit('pad'); quake(12);
              nextShot(b, d); return;
            }
            if (m.st <= 0) nextShot(b, d);
            break;
          }
          case 'loop': {
            const [r, o] = d.pair, t = m.len - m.st;
            const speed = 0.04 + t * 0.0017;
            d.swing = (d.swing || 0) + speed;
            const u = (1 - Math.cos(d.swing * Math.PI)) / 2;
            b.x = lerp(r.x, o.x, u); b.y = lerp(r.y, o.y, u) + 28; b.forcePose = t < 60 ? 'cheer' : 'hurt'; b.rot = t < 60 ? 0 : t * 0.25;
            if (t === 90) num(b.x, b.y - 80, '눈이 돈다…', '#cfd6ff', 50);
            if (t % 14 === 0) { burst(u < 0.5 ? r.x : o.x, r.y, 40, '#ffb347'); emit('pad'); }
            if (m.st <= 0) {
              d.swing = 0; r.turn = null; o.turn = null; r.cool = o.cool = 200; b.rot = 0; b.x = (r.x + o.x) / 2; b.y = GROUND; m.lie = true; d.burnt = 160;
              burst(r.x, r.y, 120, '#ff7a3d'); burst(o.x, o.y, 120, '#ff7a3d'); quake(26); emit('boom');
              smack(0.13, 120, '링 과열! 까맣게 그을렸다!');
              land(b, d, 30);
            }
            break;
          }
          case 'land':
            b.y = Math.min(GROUND, b.y + 8); b.rot = 0; b.forcePose = m.st > 40 ? 'hurt' : 'clap';
            if (m.st <= 0) {
              d.volley++;
              if (d.volley >= 1 && d.cannons.length < 2) { d.cannons.push(makeCannon(W - 80, GROUND - 24, -2.4)); say('대포 하나 더!', '#ffd45e', 50); }
              if (d.volley >= 3 && d.cannons.length < 3) { const c = makeCannon(W / 2, 46, Math.PI / 2); c.top = true; d.cannons.push(c); say('천장에도!', '#ffd45e', 50); }
              setRings(d, d.volley); d.left = Math.min(2, d.volley >> (m.amp > 0 ? 0 : 1)); d.at = (d.volley) % d.cannons.length;
              d.from = { x: b.x, y: b.y }; go('hopin', 30);
            }
            break;
          case 'hopin': {
            const c = d.cannons[d.at];
            b.x = lerp(d.from.x, c.x, q); b.y = lerp(d.from.y, c.y + 20, q) - Math.sin(q * Math.PI) * 80; b.forcePose = 'roll'; b.rot = q * 6.3;
            if (m.st <= 0) { load(b, d, d.at); go('fuse', fast(88)); }
            break;
          }
          default: go('land', 40);
        }
        if (d.bulge && --d.bulge.t <= 0) d.bulge = null;
        if (d.cushion && --d.cushion.t <= 0) d.cushion = null;
        if (d.burnt > 0) d.burnt--;
        void p; void overlap; void body;
      },
      during(b, input) { const d = G.cx.data; d.trail = []; cannonShared(b, d, input); },
    };

    return { ball: ballAct, juggle: juggleAct, cannon: cannonAct };
  }
  Object.assign(make, { BALL_R: 56, TOWER_H: 200, POLES: [170, 470] });
  if (typeof module !== 'undefined') module.exports = make;
  else root.CIRCUS_ACTS = make;
})(this);
