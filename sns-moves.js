/* SNS 추랑이 1페이즈 기술: 즉석 사진 · 두 번 두드리기(하트) · 피드 넘기기 · 챌린지 영상 · 태그.
   sns.js가 ctx를 넘겨 만듭니다. 사진·하트·이름표는 2페이즈(sns-live.js)도 씁니다.
   그림은 sns-view.js가 G.sx.data와 G.sx.objs를 보고 그립니다. */
(function (root) {
  'use strict';
  function make(ctx) {
    const { G, rng, W, GROUND, lerp, clamp, emit, boss, num, banner, bubble, quake, stop, body, overlap, box, bossBox, burst, ring, dust, add, find,
      struck, danger, like, clip, smack, hold, release, crush, go, k, done, startMove, toPlayer } = ctx;
    const PHOTO_W = 92, PHOTO_H = 112, TAG_Y = GROUND - 92;

    // ---------- 즉석 사진 ----------
    function makePhoto(x, o) {
      return add(Object.assign({ k: 'photo', x: clamp(x, 50, W - 50), y: 70, w: PHOTO_W, h: PHOTO_H, st: 'hang', vy: 0, life: 200, dmg: 16, shot: 1 + Math.floor(rng() * 3), update: photoStep }, o || {}));
    }
    const photoRect = (o) => ({ x: o.x - o.w / 2, y: o.y, w: o.w, h: o.h });
    function flatten(dmg, fromX) {
      if (G.sx.held || G.player.dash > 0) return false;
      crush(dmg, fromX);
      if (G.state !== 'play') return true;
      hold('flat', 46, (p, h) => { p.y = GROUND; const q = Math.max(0, (h.t - 34) / 12); h.sy = lerp(0.24, 1, q); h.sx = lerp(1.55, 1, q); return true; });
      return true;
    }
    function photoStep(o) {
      if (o.st === 'hang') return true;
      if (o.st === 'fall') {
        o.vy = Math.min(24, o.vy + 2.6); o.y += o.vy;
        if (o.y + o.h >= GROUND) {
          o.y = GROUND - o.h; o.st = 'stand'; o.age = 0;
          quake(16); emit('slap'); emit('boom'); dust(o.x - 30); dust(o.x + 30);
          if (overlap(body(), photoRect(o))) flatten(o.dmg, o.x);
          if (o.landed) o.landed(o);
        }
        return true;
      }
      if (o.save && o.st === 'stand' && struck(o.save, box(o.x, o.y - 4, 34, 24))) {   // 위의 ★(저장): 그 자리에 단단히
        o.st = 'pinned'; o.vx = 0; emit('click'); num(o.x, o.y - 6, '저장됨 ★', '#ffd45e', 40); like(5);
        return true;
      }
      if (o.st === 'slide') {   // 게시물처럼 넘겨진 사진
        o.x += o.vx; danger(o, photoRect(o), o.dmg);
        return o.x > -70 && o.x < W + 70;
      }
      if (o.st === 'stand') {
        o.age++;
        if (o.wall) { const p = G.player; if (!G.sx.held && p.dash === 0 && p.y > o.y + 8 && overlap(body(), photoRect(o))) p.x = clamp(p.x < o.x ? o.x - o.w / 2 - p.w / 2 : o.x + o.w / 2 + p.w / 2, 10, W - 10); }
        if (struck(o, box(o.x, o.y + o.h / 2, o.w * 0.7, o.h))) {   // 옆면을 후려치면 반대편으로 쓰러짐
          o.dir = G.player.facing;
          if (o.ramp) { o.st = 'ramp'; emit('clang'); num(o.x, o.y - 6, '경사!', '#aef7e6', 40); return true; }
          o.st = 'topple'; o.tilt = 0; o.ang = 0; emit('swing', { heavy: true });
          return true;
        }
        if (o.age > o.life) { o.st = 'fade'; o.age = 0; }
        return true;
      }
      if (o.st === 'topple') {
        o.tilt += 1 / 22; o.ang = Math.PI / 2 * Math.min(1, o.tilt * o.tilt);
        if (o.tilt >= 1) {
          o.st = 'flat'; o.age = 0; quake(14); emit('slap');
          const edge = o.x + o.dir * o.w / 2;
          o.from = Math.min(edge, edge + o.dir * o.h); o.to = Math.max(edge, edge + o.dir * o.h);
          dust(edge + o.dir * o.h);
          if (o.fallen) o.fallen(o);
        }
        return true;
      }
      if (o.st === 'flat') return ++o.age < o.life;
      if (o.st === 'rip') return ++o.age < 34;
      if (o.st === 'fade') return ++o.age < 30;
      return true;   // pinned · ramp · taut · stair는 부르는 기술이 정리
    }

    // ---------- 즉석 사진 기술 ----------
    const focusFollow = (f) => { const p = G.player; if (!f.lock) { f.x += (p.x - f.x) * 0.17; f.y += (p.y - 22 - f.y) * 0.17; } };
    function snapshot(f, o) {
      emit('shutter'); G.sx.white = 5; like(2, 90);
      return makePhoto(f.x, Object.assign({ y: clamp(f.y - PHOTO_H / 2, 20, GROUND - PHOTO_H - 30) }, o || {}));
    }
    const photoMove = {
      start() { go('walk', 26); },
      step(b) {
        const m = G.sx, d = m.data, p = G.player;
        switch (m.state) {
          case 'walk': {
            const spot = p.x < W / 2 ? 500 : 140, dx = spot - b.x;
            b.x += clamp(dx, -3.4, 3.4); b.forcePose = 'run'; b.dir = Math.sign(dx) || 1; b.y = GROUND;
            if (m.st <= 0) { d.focus = { x: p.x, y: p.y - 22, lock: false }; go('aim', 66); emit('tell'); }
            break;
          }
          case 'aim':   // 한쪽 눈을 감고 구도 잡기 → 초록이 되면 고정
            b.forcePose = 'aim'; b.dir = toPlayer(b); b.y = GROUND;
            focusFollow(d.focus);
            if (m.st === 24) { d.focus.lock = true; emit('focus'); }
            if (m.st <= 0) { d.photo = snapshot(d.focus, { fallen: (o) => fallOnBoss(o) }); d.focus = null; go('held', 14); }
            break;
          case 'held':
            b.forcePose = 'aim';
            if (m.st <= 0) { d.photo.st = 'fall'; emit('swing', { heavy: true }); go('watch', 150); }
            break;
          case 'watch': {   // 결과 확인: 다가가며 휴대폰을 봄
            b.forcePose = 'tap'; b.y = GROUND; b.dir = toPlayer(b);
            if (d.photo.st === 'stand' && Math.abs(b.x - d.photo.x) > 118) { b.x += Math.sign(d.photo.x - b.x) * 1.7; b.forcePose = 'run'; }
            if (m.st <= 0 || d.photo.dead || d.photo.st === 'fade') done(34);
            break;
          }
          case 'under': {   // 사진 밑에서 두 발만 파닥파닥
            const o = d.photo;
            m.hidden = true; b.x = clamp(d.underX, 30, W - 30); b.y = GROUND;
            if (struck('bumps', { x: o.from, y: GROUND - 20, w: o.to - o.from, h: 20 })) {
              o.bumps = (o.bumps || []).concat(clamp(G.player.x + G.player.facing * 26, o.from + 16, o.to - 16));
              smack(0.028, '', o.bumps.length === 1 ? 'flat' : null); o.age = 0;
              if (o.bumps.length >= 3) { o.st = 'rip'; o.age = 0; emit('rip'); pop(b, 0.04); return; }
            }
            if (m.st <= 0) pop(b, 0);
            break;
          }
          case 'pop':
            b.y = Math.min(GROUND, b.y + d.vy); d.vy += 0.6; b.x = clamp(b.x + d.vx, 30, W - 30); d.vx *= 0.94; b.forcePose = 'hurt'; b.rot *= 0.9;
            if (m.st <= 0) go('stare', 50);
            break;
          case 'stare':   // 망가진 사진을 보고 멍하니, 그리고 화면을 톡톡
            b.forcePose = m.st > 16 ? 'sit' : 'tap'; b.y = GROUND; b.rot = 0;
            if (m.st === 38) num(b.x, b.y - 70, '…내 사진', '#ffd3ea', 30);
            if (m.st <= 0) { if (m.first === 1) m.first = 2; startMove('heart'); }
            break;
          default: done(30);
        }
      },
    };
    function fallOnBoss(o) {
      const m = G.sx, b = boss(), d = m.data;
      if (!b || m.move !== 'photo' || m.hidden || b.y < GROUND - 30) return;
      if (b.x < o.from - 14 || b.x > o.to + 14) return;
      d.photo = o; d.underX = clamp((o.from + o.to) / 2, o.from + 20, o.to - 20);
      m.hidden = true; o.age = 0; o.life = 260; o.under = true;
      smack(0.05, '자기 사진에 깔렸다!', null); like(40);
      go('under', 170);
    }
    function pop(b, hurt) {
      const m = G.sx, d = m.data;
      m.hidden = false; d.photo.under = false;
      b.y = GROUND - 2; d.vy = -8; d.vx = (b.x < G.player.x ? -1 : 1) * 3.6; b.rot = 0.6;
      if (hurt) smack(hurt, '사진을 찢고 튀어나왔다!', 'flat');
      emit('pad'); go('pop', 44);
    }

    // ---------- 하트 ----------
    function makeHeart(o) {
      return add(Object.assign({ k: 'heart', mode: 'up', x: G.player.x, y: GROUND, dir: 1, st: 'outline', wait: 28, dmg: 14, update: heartStep }, o));
    }
    const dimpleRect = (o) => (o.mode === 'up' ? box(o.x, GROUND - 18, 54, 34) : box(o.x, o.y, 40, 46));
    function heartStep(o) {
      const p = G.player, b = boss();
      if (!b) return false;
      if (o.st === 'outline') { if (o.t === o.wait - 4) { emit('tap'); num(b.x, b.y - 66, '톡!', '#fff', 14); } if (o.t >= o.wait) { o.st = 'swell'; o.at = o.t; emit('swell'); } return true; }
      if (o.st === 'swell') { if (o.t - o.at >= 14) { o.st = 'dimple'; o.at = o.t; emit('tell'); } return true; }
      if (o.st === 'dimple') {   // 가운데가 움푹: 지금 치면 납작해졌다가 튕겨 나감
        if (struck(o, dimpleRect(o))) { o.st = 'flat'; o.at = o.t; emit('squish'); return true; }
        if (o.t - o.at >= (o.window || 16)) { o.st = 'rise'; o.at = o.t; o.h = 20; emit('boing'); }
        return true;
      }
      if (o.st === 'flat') {
        if (o.t - o.at >= 8) { o.st = 'shot'; if (o.mode === 'up') o.y = GROUND - 14; emit('boing'); if (o.shotUp) o.shotUp(o); }
        return true;
      }
      if (o.st === 'shot') {   // 추랑이 얼굴로
        const tx = b.x, ty = b.y - 34, len = Math.hypot(tx - o.x, ty - o.y) || 1;
        o.x += (tx - o.x) / len * 10; o.y += (ty - o.y) / len * 10;
        if (len < 14) {
          if (o.face) o.face(o); else { o.st = 'gone'; smack(0.04, '', 'heart'); }
        }
        return o.st !== 'gone';
      }
      if (o.st === 'rise') {
        const t = o.t - o.at;
        if (o.mode === 'up') {
          o.h = t < 8 ? lerp(20, 112, t / 8) : t < 22 ? 112 : lerp(112, 0, (t - 22) / 12);
          if (t < 22 && danger(o, box(o.x, GROUND - o.h / 2, 58, o.h), o.dmg)) {
            if (G.state === 'play') { p.vy = -11.5; p.onGround = false; p.vx *= 0.3; p.padT = 20; }
            like(50, 2600); emit('thud'); quake(14); if (o.landed) o.landed(o);
          }
          return t < 34;
        }
        o.x += o.dir * (t < 14 ? 13 : -7);
        if (t < 14 && danger(o, box(o.x, o.y, 46, 44), o.dmg, o.x - o.dir * 40)) { like(50, 2600); emit('thud'); quake(12); if (G.state === 'play') { p.vx = o.dir * 9; p.vy = -5; } }
        return t < 26;
      }
      return o.st !== 'gone';
    }
    const heartMove = {
      start() { go('tap', 22); },
      step(b) {
        const m = G.sx, d = m.data, p = G.player;
        switch (m.state) {
          case 'tap':
            b.forcePose = 'tap'; b.y = GROUND; b.dir = toPlayer(b);
            if (m.st === 12) { emit('tap'); num(b.x, b.y - 66, '톡', '#fff', 14); }
            if (m.st <= 0) { d.n = 0; heart(b, { x: p.x }); go('watch', 110); }
            break;
          case 'watch':
            b.forcePose = 'tap'; b.y = GROUND; b.dir = toPlayer(b); b.rot = 0;
            if (d.second && --d.second === 0) {   // 공중에 뜬 라그를 보자마자 옆에서 한 번 더
              const side = p.x < W / 2 ? 1 : -1;
              heart(b, { mode: 'side', x: clamp(p.x + side * 96, 24, W - 24), y: clamp(p.y - 19, 90, GROUND - 24), dir: -side, wait: 8, dmg: 12 });
              m.st = Math.max(m.st, 80);
            }
            if (m.st <= 0 && !find('heart').length) done(36);
            break;
          case 'blind':   // 얼굴에 하트: 앞이 안 보여 허우적
            b.forcePose = 'hurt'; b.y = GROUND; b.x = clamp(b.x + Math.sin(G.frame / 7) * 2.4, 40, W - 40); b.rot = Math.sin(G.frame / 5) * 0.22;
            if (struck('faceheart', bossBox(b))) {
              d.faceHeart = false;
              for (const o of find('heart')) o.st = 'gone';
              burst(b.x, b.y - 34, 110, '#ff5c9d'); emit('boom');
              smack(0.11, '하트 폭발!', 'heart'); like(400, 26000);
              d.vx = p.facing * 7.5; go('roll', 48);
              return;
            }
            if (m.st <= 0) { d.faceHeart = false; for (const o of find('heart')) o.st = 'gone'; done(30); }
            break;
          case 'roll':
            b.forcePose = 'roll'; b.x += d.vx; b.y = GROUND; b.rot += d.vx * 0.05; d.vx *= 0.97;
            if (b.x < 30 || b.x > W - 30) { b.x = clamp(b.x, 30, W - 30); d.vx = -d.vx; dust(b.x); quake(6); }
            if (m.st <= 0) { b.rot = 0; go('hop', 44); }
            break;
          case 'hop':   // 얻어맞고도 올라간 숫자를 보고 폴짝
            b.forcePose = 'cheer'; b.y = GROUND - Math.abs(Math.sin(m.st / 22 * Math.PI)) * 26;
            if (m.st === 40) num(b.x, b.y - 74, '좋아요 봐!', '#ffd3ea', 34);
            if (m.st <= 0) { b.y = GROUND; done(20); }
            break;
          default: done(30);
        }
      },
    };
    function heart(b, o) {
      const d = G.sx.data;
      return makeHeart(Object.assign({
        face: (h) => { h.st = 'gone'; d.faceHeart = true; emit('slap'); smack(0.035, '', null); num(b.x, b.y - 80, '철썩!', '#ff9fc9', 30); go('blind', 160); },
        landed: (h) => { if (h.mode === 'up' && !d.n) { d.n = 1; d.second = 14; } },
      }, o));
    }

    // ---------- 피드 ----------
    const BANDS = { low: { y0: GROUND - 46, y1: GROUND }, high: { y0: GROUND - 130, y1: GROUND - 46 } };
    const POSTS = ['cake', 'roof', 'hammer', 'foot', 'cake'];
    function makePost(band, dir, o) {
      const w = 128, b = BANDS[band];
      return add(Object.assign({ k: 'post', band, dir, w, x: dir > 0 ? -w / 2 : W + w / 2, y0: b.y0, y1: b.y1, st: 'slow', at: 0, pic: POSTS[Math.floor(rng() * POSTS.length)], slide: 0, shake: 0, update: postStep }, o || {}));
    }
    const postRect = (o) => ({ x: o.x - o.w / 2, y: o.y0 + 2, w: o.w, h: o.y1 - o.y0 - 4 });
    const buttonAt = (o) => ({ x: o.x + o.dir * (o.w / 2 + 9), y: o.band === 'low' ? GROUND - 13 : GROUND - 33 });
    const moving = (o) => o.st === 'slow' || o.st === 'fast' || o.st === 'back';
    function pinPost(o) {
      o.st = 'pinned'; o.x = clamp(o.x, o.w / 2, W - o.w / 2); emit('click'); num(o.x, o.y0 - 10, '저장 ★', '#ffd45e', 40); like(5);
      const pins = find('post').filter((q) => q.st === 'pinned');
      if (pins.length > 2) pins[0].dead = true;
      if (o.pinned) o.pinned(o);
    }
    function crumple(o) { o.st = 'crumple'; o.at = o.t; emit('crumple'); quake(10); dust(o.x); }
    function postStep(o) {
      const p = G.player, b = boss();
      if (o.shake > 0) o.shake--;
      if (o.st === 'pinned') return true;
      if (o.st === 'crumple') return o.t - o.at < 26;
      const bt = buttonAt(o);
      if (moving(o) && !o.nosave && struck(o, box(bt.x, bt.y, 24, 26))) { pinPost(o); return true; }
      const shown = o.x > o.w * 0.2 && o.x < W - o.w * 0.2;
      if (o.st === 'slow') {
        o.x += o.dir * 1.35;
        if (o.t >= (o.slow || 64)) { o.st = 'fast'; emit('swipe'); if (b) num(b.x, b.y - 56, '휙!', '#fff', 18); }
      } else if (o.st === 'hold') {
        if (o.t - o.at >= 40) { o.st = 'back'; o.dir = -o.dir; emit('swipe'); }
      } else {
        o.x += o.dir * (o.st === 'back' ? 9 : 8.4);
        if (o.trick && o.st === 'fast' && !o.carrying && (o.x - p.x) * o.dir > 96 && shown) { o.st = 'hold'; o.at = o.t; o.trick = false; emit('click'); num(o.x, o.y0 - 8, '잠깐, 이 사진!', '#ffd3ea', 30); }
      }
      const front = o.x + o.dir * o.w / 2;
      // 고정된 게시물은 벽이 됩니다.
      if (moving(o)) for (const q of find('post')) if (q !== o && q.st === 'pinned' && o.y0 < q.y1 && q.y0 < o.y1 && front > q.x - q.w / 2 && front < q.x + q.w / 2) { if (o.carrying) release(-o.dir * 3, -3); crumple(o); return true; }
      if (!o.carrying && moving(o) && shown && !G.sx.held && p.dash === 0 && p.invuln === 0 && overlap(body(), postRect(o))) {   // 사진 표면에 철썩
        o.carrying = true; emit('slap'); num(p.x, p.y - 50, '철썩!', '#fff', 26);
        hold('stuck', 160, (pl, h) => {
          if (o.dead || !moving(o) && o.st !== 'hold') return false;
          pl.x = clamp(o.x + o.dir * (o.w / 2 + 7), 10, W - 10); pl.y = clamp(pl.y, o.y0 + 34, o.y1); h.sx = 0.6;
          return true;
        });
      }
      if ((o.dir > 0 && front >= W - 2) || (o.dir < 0 && front <= 2)) {
        if (o.carrying) { o.carrying = false; crush(13, p.x - o.dir * 20); if (G.state === 'play') release(-o.dir * 3, -4); }
        crumple(o);
      }
      return true;
    }
    const feedMove = {
      start() { const d = G.sx.data; d.left = 3; d.gap = 0; d.pulled = false; go('lie', 46); },
      step(b) {
        const m = G.sx, d = m.data, p = G.player;
        const posts = find('post').filter((o) => o.st !== 'pinned');
        switch (m.state) {
          case 'lie':
            b.forcePose = 'lie'; b.y = GROUND; b.dir = toPlayer(b); b.rot = Math.sin(G.frame / 8) * 0.04;
            if (m.st <= 0) go('scroll', 700);
            break;
          case 'scroll':
            b.forcePose = 'lie'; b.y = GROUND; b.dir = toPlayer(b); b.rot = Math.sin(G.frame / 8) * 0.04;
            if (d.gap > 0) d.gap--;
            if (d.left > 0 && d.gap === 0 && posts.every((o) => o.st === 'slow' ? false : Math.abs(o.x - (o.dir > 0 ? 0 : W)) > 330)) {
              const o = makePost(rng() < 0.5 ? 'low' : 'high', 1, { trick: rng() < 0.45 });
              o.pinned = () => {
                if (d.pulled || G.sx.move !== 'feed') return;
                d.pulled = true; d.post = o; go('push', 54); say(b, '어? 왜 안 넘어가?');
              };
              d.left--; d.gap = 46;
            }
            if ((d.left === 0 && !posts.length) || m.st <= 0) done(30);
            break;
          case 'push': {   // 얼굴 가까이 대고 있는 힘껏 밀기
            b.forcePose = 'tap'; b.x += Math.sin(G.frame) * 1.6; b.rot = 0;
            if (m.st <= 0) { d.from = { x: b.x, y: b.y }; emit('pad'); go('suck', 22); }
            break;
          }
          case 'suck': {
            const o = d.post, q = k();
            b.x = lerp(d.from.x, o.x, q); b.y = lerp(d.from.y, o.y1 - 12, q) - Math.sin(q * Math.PI) * 30; b.forcePose = 'hurt'; b.rot = q * 0.8;
            if (m.st <= 0) { m.hidden = true; o.print = { hits: 0 }; o.shake = 14; emit('slap'); quake(10); smack(0.03, '', 'face'); go('behind', 190); }
            break;
          }
          case 'behind': {   // 종이 너머의 얼굴 자국
            const o = d.post, fy = (o.y0 + o.y1) / 2 + o.slide;
            b.x = o.x; b.y = o.y1;
            if (!o.dead && struck('print', box(o.x, fy, 38, 36))) { o.print.hits++; o.shake = 12; o.slide += 6; smack(0.03, '', null); num(o.x, fy - 26, '퍽!', '#fff', 20); }
            if (o.dead || o.print.hits >= 4 || m.st <= 0) { o.print = null; m.hidden = false; b.x = clamp(o.x, 40, W - 40); b.y = GROUND; b.rot = 0; go('slip', 60); }
            break;
          }
          case 'slip':
            b.forcePose = 'hurt'; b.y = GROUND;
            if (m.st <= 0) go('scroll', 400);
            break;
          default: done(30);
        }
        void p;
      },
    };
    const say = (b, text) => bubble('boss', text, 46);

    // ---------- 챌린지 영상 ----------
    // 굴러 → 난간 → 엉덩이 착지, 그리고 영상이 거꾸로. 녹화 중에 때린 것은 되감을 때 한 번 더 맞습니다.
    function tiles(x, inward) {
      for (const dir of [-1, 1]) for (let i = 0; i < 1; i++) {
        add({ k: 'tile', x: inward ? x + dir * 230 : x + dir * 22, dir: inward ? -dir : dir, update(o) {
          o.x += o.dir * 6.2;
          if (o.t > 3) danger(o, box(o.x, GROUND - 11, 24, 22), 10);
          return o.t < 38 && o.x > -20 && o.x < W + 20 && !(inward && Math.abs(o.x - x) < 14);
        } });
      }
    }
    const record = (b) => { const d = G.sx.data; d.rec.push({ x: b.x, y: b.y, rot: b.rot, pose: b.forcePose, sq: b.sq || 0 }); };
    const videoMove = {
      start(b) {
        const d = G.sx.data;
        d.tripod = G.player.x < W / 2 ? W - 76 : 76; d.side = d.tripod > W / 2 ? 1 : -1; d.rec = []; d.hits = []; d.on = false;
        go('setup', 60);
      },
      hit(b, dmg) {
        const m = G.sx, d = m.data, p = G.player;
        if (['roll', 'rail', 'butt', 'recover'].includes(m.state) && d.hits.length < 5) d.hits.push({ i: d.rec.length, x: p.x, y: p.y, facing: p.facing });
        return dmg;
      },
      step(b) {
        const m = G.sx, d = m.data, p = G.player, q = k();
        if (d.ghost && --d.ghost.t <= 0) d.ghost = null;
        switch (m.state) {
          case 'setup': {
            const x = d.tripod - d.side * 34, dx = x - b.x;
            b.x += clamp(dx, -6, 6); b.forcePose = Math.abs(dx) > 8 ? 'run' : 'tap'; b.dir = Math.sign(dx) || d.side; b.y = GROUND;
            if (m.st === 30) { d.on = true; emit('click'); }
            if (m.st <= 0) go('rock', 72);
            break;
          }
          case 'rock':   // 박수 세 번
            b.x = d.tripod - d.side * 40; b.forcePose = 'cheer'; b.y = GROUND; b.rot = Math.sin(m.st / 6) * 0.2; b.dir = -d.side;
            if (m.st === 50 || m.st === 32 || m.st === 14) { emit('clapp'); num(b.x, b.y - 74, '짝!', '#ffe9a8', 16); }
            if (m.st <= 0) { d.vx = -d.side * 6.4; d.vy = -4; d.dmg = {}; emit('swing', { heavy: true }); go('roll', 240); }
            break;
          case 'roll': {   // 통통 튀며 끝까지
            b.forcePose = 'roll'; b.x += d.vx; b.y += d.vy; d.vy += 0.46; b.rot += d.vx * 0.045;
            if (b.y >= GROUND) { b.y = GROUND; d.vy = -4.2; dust(b.x); emit('pad'); }
            record(b);
            danger(d.dmg, box(b.x, b.y - 22, 38, 38), 14, b.x - d.vx);
            if (b.x < 26 || b.x > W - 26 || m.st <= 0) { b.x = clamp(b.x, 26, W - 26); d.from = { x: b.x, y: b.y }; d.aim = p.x; emit('boing'); num(b.x, GROUND - 60, '난간!', '#ffd3ea', 24); go('rail', 52); }
            break;
          }
          case 'rail':   // 높이 뛰어올라 두 팔을 활짝
            d.aim += clamp(p.x - d.aim, -2.2, 2.2);
            b.x = lerp(d.from.x, d.aim, q); b.y = lerp(d.from.y, 96, Math.sin(q * Math.PI / 2)); b.forcePose = q < 0.6 ? 'roll' : 'butt'; b.rot = q < 0.6 ? b.rot + 0.3 : 0;
            record(b);
            if (m.st <= 0) { d.vy = 2; d.dmg = {}; emit('tell'); go('butt', 80); }
            break;
          case 'butt':
            d.vy = Math.min(13, d.vy + 0.9); b.y += d.vy; b.forcePose = 'butt'; b.rot = 0;
            danger(d.dmg, box(b.x, b.y - 24, 46, 46), 18, b.x);
            if (b.y >= GROUND) {
              b.y = GROUND; b.sq = 0.6; quake(24); emit('boom'); emit('thud'); ring(b.x, GROUND - 4, 70, '#ffe9a8'); dust(b.x - 24); dust(b.x + 24);
              d.landAt = d.rec.length; d.landX = b.x; d.dent = b.x; tiles(b.x, false); record(b); go('recover', 58);
              return;
            }
            record(b);
            break;
          case 'recover':   // 착지 직후: 세게 때릴 틈
            b.sq *= 0.86; b.forcePose = 'sit'; b.y = GROUND; record(b);
            if (m.st <= 0) { d.i = d.rec.length - 1; d.dmg = {}; emit('rewind'); banner('◀◀ 되감기', '#cfd6ff'); go('rewind', d.rec.length + 4); }
            break;
          case 'rewind': {
            d.i = Math.max(0, d.i - 1);
            const r = d.rec[d.i];
            Object.assign(b, { x: r.x, y: r.y, rot: r.rot, forcePose: r.pose, sq: r.sq });
            if (d.i === d.landAt) { tiles(d.landX, true); d.dent = null; d.dmg = {}; }
            if (d.i % 3 === 0) danger(d.dmg, box(b.x, b.y - 24, 40, 40), 13, b.x);
            for (const h of d.hits) {
              if (h.done || h.i < d.i) continue;
              h.done = true; d.ghost = { x: h.x, y: h.y, facing: h.facing, t: 16 };
              num(b.x, b.y - 60, '뻐억!', '#fff2a8', 34); smack(0.035, '', null); quake(12);
              if (b.y < GROUND - 44) { b.sq = 0; d.vy = 2; clip('rewind'); banner('영상 속 망치에 또 맞았다!', '#8be8a8'); go('crash', 96); return; }
            }
            if (d.i === 0) { b.rot = 0; b.sq = 0; d.on = false; d.comments = true; go('comments', 96); }
            break;
          }
          case 'crash':
            d.vy += 0.8; b.y = Math.min(GROUND, b.y + d.vy); b.forcePose = 'down'; b.rot = 0; d.on = false; d.dent = null;
            if (m.st <= 0) done(24);
            break;
          case 'comments':
            b.forcePose = m.st > 40 ? 'tap' : 'squeeze'; b.y = GROUND; b.rot = m.st > 40 ? 0.14 : 0;
            if (m.st === 30) num(b.x, b.y - 74, '저장 ♥', '#ff9fc9', 30);
            if (m.st <= 0) { b.rot = 0; done(24); }
            break;
          default: done(30);
        }
      },
    };

    // ---------- 태그 ----------
    function makeTag(o) {
      return add(Object.assign({ k: 'tag', x: G.player.x, y: TAG_Y, st: 'on', on: 'rag', text: '@라그', update: tagStep }, o || {}));
    }
    function tagStep(o) {
      const p = G.player, b = boss();
      if (!b) return false;
      if (o.st === 'on') {
        const t = o.on === 'rag' ? p : o.on;   // 라그 또는 물건
        o.x += (t.x - o.x) * 0.15; o.y = o.on === 'rag' ? TAG_Y : o.on.ty || TAG_Y;
        if (o.on === 'rag' && !o.lock && !G.sx.held && struck(o, box(o.x, o.y, 50, 24))) {   // 점프해서 내 이름표를 쳐 내기
          o.st = 'fly'; o.vx = p.facing * 7; o.vy = -3; emit('clang'); num(o.x, o.y - 14, '떼어냈다!', '#aef7e6', 30);
          o.target = o.pick ? o.pick(o) : (Math.sign(b.x - p.x) === p.facing || Math.abs(b.x - p.x) < 40 ? b : null);
        }
        return true;
      }
      if (o.st === 'fly') {
        o.spin = (o.spin || 0) + 0.45;
        const t = o.target;
        if (t) {
          const tx = t.x, ty = t === b ? b.y - 40 : t.ty || TAG_Y, len = Math.hypot(tx - o.x, ty - o.y) || 1;
          o.x += (tx - o.x) / len * 10; o.y += (ty - o.y) / len * 10;
          if (len < 16) { o.st = 'stuck'; emit('slap'); o.spin = 0; if (o.stuck) o.stuck(o, t); }
          return true;
        }
        o.x += o.vx; o.y += o.vy; o.vy += 0.35;
        return o.y < GROUND - 6 && o.x > 0 && o.x < W;
      }
      if (o.st === 'stuck') { const t = o.target || p; o.x = t.x; o.y = t === b ? b.y - 66 : (t.y || TAG_Y) - 10; return true; }
      o.y += 1.4; o.x += Math.sin(o.t / 8) * 2;   // flutter
      return o.y < GROUND - 4;
    }
    // 이름표에 매달려 끌려다니기: 왼벽 → 오른벽 → 위 → 바닥
    function dragRag() {
      let from = null;
      emit('tag'); const m = G.sx;
      hold('tag', 118, (p, h) => {
        const t = h.t;
        if (t === 1) from = { x: p.x, y: p.y };
        const seg = (a, b, u) => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) });
        const A = { x: from ? from.x : p.x, y: GROUND - 56 }, L = { x: 12, y: GROUND - 60 }, R = { x: W - 12, y: GROUND - 90 }, T = { x: 320, y: 70 }, D = { x: 320, y: GROUND };
        let at = A;
        if (t < 16) at = seg(from || A, A, t / 16);
        else if (t < 32) { at = seg(A, L, (t - 16) / 16); h.rot = -0.5; }
        else if (t < 54) { at = seg(L, R, clamp((t - 36) / 16, 0, 1)); h.rot = 0.5; }
        else if (t < 92) { at = seg(R, T, clamp((t - 56) / 20, 0, 1)); h.rot = 0; }
        else { at = seg(T, D, Math.min(1, (t - 92) / 9)); h.sy = 1.35; h.sx = 0.75; }
        if (t === 32 || t === 54) { crush(7); quake(14); emit('thud'); burst(p.x, p.y - 20, 40, '#fff'); }
        if (t === 92) m.stretch = 12;
        p.x = at.x; p.y = at.y;
        if (t === 101) { crush(12); quake(30); emit('boom'); dust(p.x - 20); dust(p.x + 20); burst(p.x, GROUND - 10, 90, '#fff'); }
        if (t >= 101) { p.y = GROUND; h.sy = 0.4; h.sx = 1.4; }
        return G.state === 'play';
      });
    }
    const tagMove = {
      start() { go('type', 46); },
      step(b) {
        const m = G.sx, d = m.data, p = G.player;
        if (m.stretch > 0) m.stretch--;
        switch (m.state) {
          case 'type':
            b.forcePose = 'tap'; b.y = GROUND; b.dir = toPlayer(b);
            if (m.st % 9 === 0) emit('tap');
            if (m.st <= 0) {
              d.tag = makeTag({ stuck: (o, t) => { if (t === b) { d.from = { x: b.x, y: b.y }; go('self', 190); say(b, '요렇게~'); } } });
              go('aim', 84);
            }
            break;
          case 'aim':   // 손가락을 뻗음: 잡기 전에 점프해서 쳐 내야 함
            b.forcePose = 'aim'; b.y = GROUND; b.dir = toPlayer(b);
            if (m.st === 24) { emit('tell'); num(b.x, b.y - 66, '집는다!', '#ff9db5', 24); }
            if (m.st <= 0) {
              if (d.tag.st === 'on' && !m.held) { dragRag(); go('drag', 130); }
              else go('wait', 50);
            }
            break;
          case 'drag':
            b.forcePose = m.st > 40 ? 'cheer' : 'tap'; b.y = GROUND; b.dir = toPlayer(b);
            if (m.st === 26) d.tag.st = 'flutter';
            if (m.st <= 0) done(34);
            break;
          case 'wait':
            b.forcePose = 'tap'; b.y = GROUND;
            if (m.st <= 0) done(30);
            break;
          case 'self': {   // 자기 머리에 붙은 줄도 모르고
            const t = m.len - m.st;
            b.forcePose = 'tap'; b.rot = 0;
            if (t < 24) b.y = GROUND;
            else if (t < 40) { b.x = lerp(d.from.x, 24, (t - 24) / 16); b.forcePose = 'hurt'; b.rot = -0.5; }
            else if (t < 62) { b.x = lerp(24, W - 24, Math.max(0, (t - 46) / 16)); b.forcePose = 'hurt'; b.rot = 0.5; }
            else if (t < 92) { const q = (t - 62) / 30; b.x = lerp(W - 24, W / 2 + 90, q); b.y = lerp(GROUND, 24, Math.sin(q * Math.PI / 2)); b.forcePose = 'butt'; b.rot = q * 6.3; }
            else {   // 떨어지는 자리에서 받아치기
              b.y = Math.min(GROUND, 24 + (t - 92) * 3.2); b.x += (W / 2 + 40 - b.x) * 0.01; b.forcePose = 'hurt'; b.rot += 0.12;
              if (struck('bat', box(b.x, b.y - 24, 56, 56))) { d.tag.dead = true; d.from = { x: b.x, y: b.y }; emit('bonk'); stop(12); quake(20); num(b.x, b.y - 50, '깡—!', '#fff2a8', 50); go('batted', 100); return; }
              if (b.y >= GROUND) { d.tag.st = 'flutter'; b.rot = 0; quake(12); dust(b.x); smack(0.02, '', null); go('slip', 56); return; }
            }
            if (t === 40 || t === 62) { quake(16); emit('slap'); smack(0.028, '', t === 40 ? 'tag' : null); num(b.x, b.y - 50, '철썩!', '#fff', 24); }
            break;
          }
          case 'batted': {   // 거대한 휴대폰 화면까지
            const t = m.len - m.st;
            if (t < 16) { const q = t / 16; b.x = lerp(d.from.x, 320, q); b.y = lerp(d.from.y, 130, q); b.forcePose = 'roll'; b.rot += 0.6; }
            else if (t < 56) { b.forcePose = 'down'; b.rot = 0; b.x = 320; b.y = 130; if (t === 16) { m.crack = { x: 320, y: 110, t: 90 }; quake(26); emit('glass'); smack(0.13, '깡! 화면에 꽂았다!', 'bat'); } }
            else { b.y = Math.min(GROUND, 130 + (t - 56) * 5.2); b.forcePose = 'sit'; b.rot = 0; }
            if (m.st <= 0) { b.y = GROUND; done(24); }
            break;
          }
          case 'slip':
            b.forcePose = 'sit'; b.y = GROUND;
            if (m.st <= 0) done(24);
            break;
          default: done(30);
        }
        void p;
      },
    };

    Object.assign(ctx, { makePhoto, photoRect, snapshot, focusFollow, flatten, makeHeart, makePost, postStep, buttonAt, tiles, makeTag, TAG_Y, BANDS });
    return { photo: photoMove, heart: heartMove, feed: feedMove, video: videoMove, tag: tagMove };
  }
  if (typeof module !== 'undefined') module.exports = make;
  else root.SNS_MOVES = make;
})(this);
