/* SNS 추랑이 2페이즈(생방송)와 마지막 장면: 연속 촬영 · 앨범 · 구간 반복 · 이름표 셋 · 절반 아래 계단 · 하이라이트 · 결말.
   기술은 보스의 것만 쓰고, 1페이즈의 사진·하트·게시물·이름표를 섞어 몰아칩니다. sns.js가 ctx를 넘겨 만듭니다. */
(function (root) {
  'use strict';
  function make(ctx) {
    const { G, rng, W, GROUND, lerp, clamp, emit, hurtPlayer, damageFoe, boss, num, banner, bubble, quake, stop, body, overlap, box, bossBox, burst, ring, dust, add, find,
      struck, danger, like, clip, smack, hold, release, crush, go, k, done, cine, walk, toPlayer,
      makePhoto, photoRect, snapshot, focusFollow, makeHeart, makePost, tiles, makeTag, TAG_Y } = ctx;
    const elapsed = () => G.sx.len - G.sx.st;
    const side = () => (G.player.x < W / 2 ? 1 : -1);   // 라그 반대편
    const standing = () => find('photo').filter((o) => o.st === 'stand' || o.st === 'pinned');

    // 2페이즈 사진: 서 있는 동안 벽이자 발판, 위의 ★을 치면 고정, 옆을 치면 쓰러짐
    function wallPhoto(x, y, o) {
      const ph = makePhoto(x, Object.assign({ y, st: 'fall', life: 460, wall: true, dmg: 16, fallen: onBoss }, o || {}));
      ph.save = ph.save || {};
      return ph;
    }
    function onBoss(o) {
      const b = boss();
      if (!b || G.sx.hidden || b.y < GROUND - 24 || b.x < o.from - 14 || b.x > o.to + 14) return;
      b.sq = 0.5; o.under = true;
      smack(0.07, '사진에 깔렸다!', 'flat');
    }
    // 잠깐 따라오는 초점 → 고정 → 사진
    function shooter(d, follow, lock, o) {
      if (!d.focus && d.wait-- <= 0) { d.focus = { x: G.player.x, y: G.player.y - 22, lock: false, n: 0 }; }
      const f = d.focus;
      if (!f) return null;
      f.n++;
      if (f.n < follow) focusFollow(f);
      if (f.n === follow) { f.lock = true; emit('focus'); }
      if (f.n >= follow + lock) {
        const ph = snapshot(f, Object.assign({ st: 'fall' }, o || {}));
        d.focus = null;
        return ph;
      }
      return null;
    }
    function approach(b, x, v) {
      const dx = x - b.x;
      b.x += clamp(dx, -v, v); b.dir = Math.abs(dx) > 3 ? Math.sign(dx) : toPlayer(b);
      return Math.abs(dx) <= v;
    }

    // ---------- 연속 촬영: 발밑 하트 + 머리 위 초점, 그리고 확인도 없이 찰칵찰칵 ----------
    const burstMove = {
      start() { const d = G.sx.data; d.wait = 30; d.n = 0; go('combo', 150); },
      step(b) {
        const m = G.sx, d = m.data, p = G.player, t = elapsed();
        b.y = GROUND; b.rot = 0; b.sq = (b.sq || 0) * 0.85;
        switch (m.state) {
          case 'combo': {
            b.forcePose = t < 20 ? 'tap' : 'aim';
            approach(b, side() > 0 ? 560 : 80, 4);
            if (t === 12) { emit('tap'); makeHeart({ x: p.x, wait: 24 }); }
            if (t === 20) d.focus = { x: p.x, y: p.y - 22, lock: false, n: 0 };
            const f = d.focus;
            if (f) {
              f.n++;
              if (!f.lock) { focusFollow(f); if ((!p.onGround && p.y < GROUND - 56) || f.n >= 56) { f.lock = true; f.n = 100; emit('focus'); } }
              else if (f.n >= 114) {
                d.flick = snapshot(f, { st: 'fall', dmg: 18, landed: (o) => { o.st = 'stand'; d.flickAt = 22; } });
                d.focus = null;
              }
            }
            if (d.flickAt && --d.flickAt === 0 && d.flick.st === 'stand') {   // 게시물처럼 옆으로 넘겨 버림
              d.flick.st = 'slide'; d.flick.vx = (p.x >= d.flick.x ? 1 : -1) * 10; d.flick.done = false; emit('swipe'); num(b.x, b.y - 60, '휙!', '#fff', 18);
            }
            if (m.st <= 0) { d.wait = 8; d.focus = null; go('rapid', 230); }
            break;
          }
          case 'rapid': {   // 확인하지 않고 계속 찍어 사진이 쌓입니다.
            b.forcePose = 'aim'; b.dir = toPlayer(b);
            if (d.n < 4) {
              const ph = shooter(d, 24, 16, { wall: true, life: 520, dmg: 15, fallen: onBoss, save: {} });
              if (ph) { d.n++; d.wait = 4; const olds = standing(); if (olds.length > 3) olds[0].st = 'fade'; }
            } else if (m.st > 40) m.st = 40;
            if (m.st <= 0) { d.focus = null; go('check', 80); }
            break;
          }
          default:
            b.forcePose = 'tap';
            if (m.st === 50) num(b.x, b.y - 68, '어떤 걸 올리지?', '#ffd3ea', 34);
            if (m.st <= 0) done(16);
        }
      },
    };

    // ---------- 앨범: 두 손가락으로 양옆을 오므리기 ----------
    const albumMove = {
      start() {
        const m = G.sx, d = m.data;
        const have = standing();
        for (const x of [150, 320, 490]) if (standing().length < 3 && !have.some((o) => Math.abs(o.x - x) < 90)) wallPhoto(x, -40);
        d.cx = clamp(G.player.x, 190, 450);
        go('gather', 118);
      },
      hit(b, dmg) {
        const m = G.sx, d = m.data, p = G.player;
        if (m.state === 'stairs' && !d.used && !p.onGround && p.y < GROUND - 34) {
          d.used = true;
          smack(0.05 + 0.025 * d.n, '사진 ' + d.n + '장 위에서 내려찍었다!', 'flat');
          for (const o of find('photo')) { o.dead = true; burst(o.x, o.y + 30, 50, '#fff'); }
          emit('rip'); m.st = Math.min(m.st, 30);
          return 0;
        }
        return dmg;
      },
      step(b) {
        const m = G.sx, d = m.data, p = G.player, t = elapsed();
        b.rot = 0; b.sq = (b.sq || 0) * 0.85;
        const pinned = find('photo').find((o) => o.st === 'pinned');
        switch (m.state) {
          case 'gather':
            b.y = GROUND; approach(b, d.cx < W / 2 ? 590 : 50, 6); b.forcePose = 'aim';
            d.pinch = { x: d.cx, k: 0 };
            if (t === 46) { emit('tell'); banner('두 손가락! ★을 눌러 사진을 고정하세요', '#ffd3ea'); }
            if (pinned && t > 40) { fold(b, pinned); return; }
            if (m.st <= 0) { emit('swipe'); go('slam', 16); }
            break;
          case 'slam':
            d.pinch.k = k(); b.forcePose = 'cheer';
            if (m.st <= 0) {
              quake(30); emit('boom'); emit('thud'); burst(d.cx, GROUND - 60, 130, '#fff');
              if (p.y > GROUND - 140 && p.dash === 0 && !m.held) { if (hurtPlayer(24, d.cx)) { p.vy = -8; p.onGround = false; } }
              for (const o of find('photo')) o.dead = true;
              go('after', 54);
            }
            break;
          case 'after':
            d.pinch = null; b.forcePose = 'tap';
            if (m.st <= 0) done(16);
            break;
          case 'stairs':
            b.y = GROUND; b.forcePose = m.st % 60 > 30 ? 'sit' : 'tap'; approach(b, d.seat, 4);
            if (m.st <= 0) { for (const o of find('photo')) { o.st = 'fade'; o.age = 0; o.step = 0; } done(20); }
            break;
          default: done(20);
        }
      },
    };
    // 고정한 사진은 버티고, 나머지는 계단처럼 접힙니다.
    function fold(b, pinned) {
      const m = G.sx, d = m.data, rest = standing().filter((o) => o !== pinned).slice(0, 3);
      const n = rest.length + 1, dir = pinned.x < W / 2 ? 1 : -1;
      const base = clamp(pinned.x, 60, W - 60);
      [pinned].concat(rest).forEach((o, i) => {
        o.st = 'stair'; o.wall = false; o.step = 44 * (n - i); o.h = o.step; o.y = GROUND - o.step;
        o.x = base + dir * i * (o.w - 6);
      });
      d.pinch = null; d.n = n; d.seat = clamp(base + dir * (-58), 34, W - 34);
      if (Math.abs(d.seat - base) < 40) d.seat = clamp(base + dir * n * 86 + dir * 20, 34, W - 34);
      emit('paper'); quake(10); banner('사진 계단! 올라가서 내려찍어!', '#aef7e6');
      go('stairs', 320);
    }

    // ---------- 구간 반복: 누운 채 녹화하고 굴러, 마음에 드는 부분만 다시 ----------
    function trace(i, d) {
      const hop = (u, h) => Math.sin(u * Math.PI) * h;
      const up = (a, z, u) => ({ x: lerp(a, z, u), y: GROUND - hop(Math.min(1, u * 0.5), 224), pose: u < 0.7 ? 'roll' : 'butt', rot: u < 0.7 ? u * 9 : 0 });
      const drop = (x, u) => ({ x, y: lerp(GROUND - 224, GROUND, u * u), pose: 'butt', rot: 0 });
      if (i < 56) return { x: lerp(40, 600, i / 56), y: GROUND - Math.abs(Math.sin(i / 14 * Math.PI)) * 18, pose: 'roll', rot: i * 0.3 };
      if (i < 94) return up(600, d.x1, (i - 56) / 38);
      if (i < 112) return drop(d.x1, (i - 94) / 18);
      if (i < 150) return { x: lerp(d.x1, 60, (i - 112) / 38), y: GROUND - Math.abs(Math.sin((i - 112) / 13 * Math.PI)) * 18, pose: 'roll', rot: -(i - 112) * 0.3 };
      if (i < 188) return up(60, d.x2, (i - 150) / 38);
      return drop(d.x2, Math.min(1, (i - 188) / 18));
    }
    const LOOP_A = 112, LOOP_END = 206;
    const SCRIPT = [[0, 112, 1.15], [112, 206, 1.15], [206, 122, 1.7], [122, 206, 1.35], [206, 44, 2.6], [44, 112, 1.5],
      [84, 112, 1.6], [84, 112, 1.7], [88, 112, 2.6], [88, 112, 3], [88, 112, 3.4]];
    const loopMove = {
      start() {
        const d = G.sx.data, p = G.player;
        d.x1 = clamp(p.x, 90, W - 90); d.x2 = clamp(W - p.x, 90, W - 90);
        d.seg = 0; d.i = 0; d.lift = 0; d.dmg = {};
        go('lie', 56);
      },
      hit(b, dmg) {
        const m = G.sx, d = m.data, p = G.player;
        if (m.state === 'loop' && !d.rep) d.rep = { n: 5, t: 14, gap: 14, x: p.x, y: p.y, facing: p.facing };
        return dmg;
      },
      step(b) {
        const m = G.sx, d = m.data;
        if (d.ghost && --d.ghost.t <= 0) d.ghost = null;
        switch (m.state) {
          case 'lie':
            b.forcePose = 'lie'; b.y = GROUND; b.rot = 0; approach(b, 40, 12);
            if (m.st === 20) { emit('click'); bubble('boss', '녹화 시작!', 30); }
            if (m.st <= 0) go('loop', 900);
            break;
          case 'loop': {
            let s = SCRIPT[d.seg];
            const dir = Math.sign(s[1] - s[0]) || 1, prev = d.i;
            d.i += dir * s[2];
            if ((d.i - s[1]) * dir >= 0) d.i = s[1];
            const at = trace(d.i, d);
            Object.assign(b, { x: at.x, y: at.y - d.lift, forcePose: at.pose, rot: at.rot });
            m.seek = { pos: d.i / LOOP_END, a: Math.min(s[0], s[1]) / LOOP_END, b: Math.max(s[0], s[1]) / LOOP_END, dir };
            const crossed = (mark) => dir > 0 && prev < mark && d.i >= mark;
            if (crossed(LOOP_A) || crossed(LOOP_END - 1)) {
              const last = d.seg === SCRIPT.length - 1;
              quake(d.seg >= 6 ? 14 + (d.seg - 6) * 4 : 20); emit('thud'); dust(b.x); ring(b.x, GROUND - 4, last ? 120 : 50, '#ffe9a8');
              tiles(b.x, false);
              if (d.seg >= 6) num(b.x, GROUND - 70, d.seg >= 8 ? '쿵쿵!' : '쿵!', '#fff2a8', 24);
              if (last) { quake(34); emit('boom'); d.flip = 30; for (let x = 40; x < W; x += 80) burst(x, GROUND - 6, 30, '#ff8fc7'); if (G.player.onGround) hurtPlayer(16, b.x); }
              d.dmg = {};
            }
            if (!(d.lift > 30)) danger(d.dmg, box(b.x, b.y - 22, 40, 40), 15, b.x - dir * 10);
            if (d.rep && --d.rep.t <= 0) {   // 구간 안에서 맞은 한 방이 다섯 번
              d.rep.n--; d.lift += 9;
              d.ghost = { x: d.rep.x, y: d.rep.y, facing: d.rep.facing, t: 10 };
              smack(0.022, '', null); num(b.x, b.y - 56, '퍽!', '#fff2a8', 20);
              d.rep.gap = Math.max(5, d.rep.gap - 2.4); d.rep.t = Math.round(d.rep.gap);
              if (!d.rep.n) { banner('한 방이 다섯 번 반복!', '#8be8a8'); clip('rewind'); m.seek = null; d.vy = -2; go('crash', 96); return; }
            }
            if (d.i === s[1]) {
              d.seg++; d.dmg = {};
              if (d.seg >= SCRIPT.length) { m.seek = null; go('sit', 70); return; }
              s = SCRIPT[d.seg];
              if (s[0] !== d.i) emit('rewind');
              d.i = s[0];
              if (s[1] < s[0]) emit('rewind');
            }
            if (m.st <= 0) { m.seek = null; go('sit', 60); }
            break;
          }
          case 'crash':
            d.vy += 0.7; b.y = Math.min(GROUND, b.y + d.vy); b.forcePose = 'down'; b.rot = 0;
            if (m.st <= 0) done(16);
            break;
          case 'sit':
            b.forcePose = 'sit'; b.y = Math.min(GROUND, b.y + 8); b.rot = 0;
            if (m.st <= 0) done(16);
            break;
          default: done(16);
        }
        if (d.flip) d.flip--;
      },
    };

    // ---------- 이름표 셋: 세 손가락으로 라그·사진·하트를 따로 ----------
    function threeTags(b) {
      const m = G.sx, d = m.data, p = G.player;
      d.photo = makePhoto(side() > 0 ? W - 64 : 64, { y: 108, st: 'taut', life: 999, dmg: 14 });
      d.photo.ty = d.photo.y + 34;
      d.ptag = makeTag({ on: d.photo, text: '@사진' });
      d.hx = clamp(p.x + side() * 70, 40, W - 40);
      d.tag = makeTag({
        pick: () => {
          if (Math.sign(d.photo.x - p.x) === p.facing) return d.photo;
          return Math.sign(b.x - p.x) === p.facing ? b : null;
        },
        stuck: (o, t) => {
          if (t === d.photo) { emit('swell'); banner('사진이 팽팽해졌다! 쳐!', '#aef7e6'); d.photo.x = clamp(d.photo.x, 110, W - 110); go('stretch', 190); }
          else if (t === b) { smack(0.05, '자기를 태그했다!', 'tag'); o.dead = true; d.ptag.dead = true; d.photo.dead = true; go('yank', 70); }
        },
      });
      go('aim', 110);
    }
    const tripleMove = {
      start() { go('type', 40); },
      step(b) {
        const m = G.sx, d = m.data, p = G.player, t = elapsed();
        if (m.stretch > 0) m.stretch--;
        b.rot = 0;
        switch (m.state) {
          case 'type':
            b.y = GROUND; b.forcePose = 'tap'; approach(b, side() > 0 ? 540 : 100, 8);
            if (t % 9 === 0) emit('tap');
            if (m.st <= 0) threeTags(b);
            break;
          case 'aim':
            b.y = GROUND; b.forcePose = 'aim'; b.dir = toPlayer(b);
            if (t === 80) { emit('tell'); num(b.x, b.y - 66, '셋 다 집는다!', '#ff9db5', 26); }
            if (m.st <= 0) {
              if (d.tag.st === 'on' && !m.held) pullAll(); else { clearTags(d); go('after', 40); }
            }
            break;
          case 'pull':
            b.forcePose = 'cheer'; b.y = GROUND;
            if (t === 40) { d.photo.st = 'slide'; d.photo.y = GROUND - d.photo.h - 6; d.photo.x = W + 40; d.photo.vx = -13; d.photo.done = false; emit('swipe'); }
            if (t === 58 && m.held) { d.hx = p.x; emit('boing'); }
            if (m.st <= 0) { clearTags(d); d.wait = 0; d.focus = null; go('again', 90); }
            break;
          case 'again': {   // 튕겨 오른 라그를 그대로 다음 사진으로
            b.forcePose = 'aim'; b.y = GROUND; b.dir = toPlayer(b);
            if (!d.shot) { const ph = shooter(d, 16, 14, { dmg: 16 }); if (ph) { d.shot = ph; } }
            if (m.st <= 0) { d.focus = null; if (d.shot) d.shot.st = d.shot.st === 'stand' ? 'fade' : d.shot.st; done(16); }
            break;
          }
          case 'stretch':   // 사진에 이름표 두 장: 양쪽에서 당겨 팽팽, 추랑이는 두 팔 벌리기
            b.forcePose = 'cheer'; b.y = GROUND; approach(b, W / 2, 7);
            if (struck('taut', photoRect(d.photo))) {
              d.photo.st = 'rip'; d.photo.age = 0; clearTags(d, true); emit('rip'); quake(14); stop(8);
              d.drop = { x: b.x, y: GROUND }; go('slap', 60); return;
            }
            if (m.st <= 0) { clearTags(d); go('after', 40); }
            break;
          case 'slap':   // 팽팽했던 사진이 양 볼을 때림 → 빙글 → 휴대폰을 놓침
            b.forcePose = t < 34 ? 'hurt' : 'roll'; b.y = GROUND; b.x += t < 34 ? Math.sin(t) * 3 : 0;
            if (t >= 34) b.rot = (t - 34) * 0.5;
            if (t === 8 || t === 22) { emit('slap'); quake(10); num(b.x + (t === 8 ? -18 : 18), b.y - 40, '짝!', '#fff', 20); smack(0.025, '', t === 8 ? 'bat' : null); }
            if (m.st <= 0) {
              const dir = b.x < W / 2 ? 1 : -1;
              d.phone = { x: clamp(b.x + dir * 130, 30, W - 30), y: GROUND }; d.ext = 0;
              m.paused = true; emit('click'); banner('일시 정지', '#cfd6ff'); G.sx.song = null;
              go('paused', 250);
            }
            break;
          case 'paused':   // 지금만 안전하게 때릴 수 있는 시간
            m.paused = true; b.y = GROUND; b.forcePose = 'lie';
            approach(b, d.phone.x, 0.6);
            if (struck('phone', box(d.phone.x, GROUND - 10, 28, 22))) {
              d.phone.x = clamp(d.phone.x + p.facing * 100, 24, W - 24); emit('clang'); num(d.phone.x, GROUND - 30, '톡!', '#fff', 18);
              if (d.ext < 2) { d.ext++; m.st += 55; m.len += 55; }
            }
            if (m.st <= 0 || Math.abs(b.x - d.phone.x) < 8) { m.paused = false; m.song = 'sns2'; d.phone = null; emit('ding'); bubble('boss', '다시 켰다!', 30); go('after', 40); }
            break;
          case 'yank':
            b.forcePose = 'hurt'; b.y = GROUND - Math.sin(k() * Math.PI) * 120; b.x = clamp(b.x + Math.sin(k() * Math.PI * 2) * 9, 30, W - 30); b.rot = k() * 6.3;
            if (m.st <= 0) go('after', 40);
            break;
          case 'after':
            b.forcePose = 'sit'; b.y = GROUND;
            if (m.st <= 0) done(16);
            break;
          default: done(16);
        }
      },
    };
    function clearTags(d, all) {
      if (d.tag) d.tag.dead = true;
      if (d.ptag) d.ptag.dead = true;
      if (d.photo && d.photo.st === 'taut' && !all) { d.photo.st = 'fade'; d.photo.age = 0; }
    }
    function pullAll() {
      const m = G.sx, d = m.data;
      let from = null;
      emit('tag'); d.tag.st = 'on';
      hold('tag', 84, (p, h) => {
        const t = h.t;
        if (t === 1) from = { x: p.x, y: p.y };
        const q = Math.min(1, t / 18);
        p.x = lerp(from.x, 46, q); p.y = lerp(from.y, GROUND - 52, q); h.rot = -0.4;
        if (t === 18) { crush(7); quake(12); emit('thud'); }
        if (d.photo.st === 'slide' && !d.hitP && d.photo.x - p.x < 50) { d.hitP = true; crush(12); quake(20); emit('slap'); d.photo.st = 'fade'; d.photo.age = 0; }
        if (t === 66) { crush(10); emit('boom'); quake(20); burst(p.x, GROUND - 40, 80, '#ff5c9d'); release(4, -11); return false; }
        return G.state === 'play';
      });
      go('pull', 72);
    }

    // ---------- 체력 절반 아래: 초점 셋 → 사진 계단 → 하트 셋 → 통통 구르기 ----------
    const halfMove = {
      start() {
        const d = G.sx.data;
        d.photos = []; d.focuses = []; d.hearts = 0;
        banner('손가락 총동원!', '#ff5c9d');
        go('focus', 100);
      },
      step(b) {
        const m = G.sx, d = m.data, p = G.player, t = elapsed();
        b.sq = 0;
        switch (m.state) {
          case 'focus': {
            b.y = GROUND; b.rot = 0; b.forcePose = 'aim'; approach(b, side() > 0 ? 600 : 40, 9);
            if (t === 4 || t === 28 || t === 52) {
              const prev = d.photos.map((o) => o.x);
              d.focuses.push({ x: p.x, y: p.y - 22, lock: false, n: 0, avoid: prev });
            }
            for (const f of d.focuses) {
              f.n++;
              if (f.n < 20) focusFollow(f);
              if (f.n === 20) {
                for (const x of f.avoid) if (Math.abs(f.x - x) < 100) f.x = clamp(x + (f.x >= x ? 108 : -108), 56, W - 56);
                if (f.x !== clamp(f.x, 56, W - 56)) f.x = clamp(f.x, 56, W - 56);
                f.lock = true; emit('focus');
              }
              if (f.n === 24) { d.photos.push(makePhoto(f.x, { y: 26, st: 'hang', wall: true, life: 600, dmg: 16 })); emit('shutter'); m.white = 4; f.dead = true; }
            }
            d.focuses = d.focuses.filter((f) => !f.dead);
            if (m.st <= 0) { d.photos[0].ramp = true; go('fall', 76); }
            break;
          }
          case 'fall':
            b.forcePose = 'tap'; b.y = GROUND;
            d.photos.forEach((o, i) => { if (t === 6 + i * 16 && o.st === 'hang') { o.st = 'fall'; emit('swing', { heavy: true }); } });
            if (t === 60) num(d.photos[0].x, GROUND - 130, '옆을 치면 경사!', '#aef7e6', 40);
            if (m.st <= 0) go('hearts', 84);
            break;
          case 'hearts':
            b.forcePose = 'tap'; b.y = GROUND;
            d.photos.forEach((o, i) => { if (t === 2 + i * 18) { emit('tap'); makeHeart({ x: clamp(p.x + (i - 1) * 8, 30, W - 30), wait: 24, window: 8, dmg: 13 }); } });
            if (m.st <= 0) { d.way = d.photos.map((o) => o.x); d.j = 0; d.dmg = {}; go('roll', 600); }
            break;
          case 'roll':
          case 'back': {
            b.forcePose = 'roll';
            const to = d.way[d.j], arrived = approach(b, to, 6.6);
            b.rot += (b.dir || 1) * 0.3;
            d.hop = (d.hop || 0) + 1;
            b.y = GROUND - Math.abs(Math.sin(d.hop / 13 * Math.PI)) * 34;
            if (d.hop % 13 === 0) { emit('pad'); dust(b.x); }
            const first = d.photos[0];
            if (m.state === 'roll' && d.j === 0 && first.st === 'ramp' && Math.abs(b.x - first.x) < 54) {
              first.dead = true; d.from = { x: b.x, y: b.y }; emit('boing'); banner('경사로 발사!', '#8be8a8'); clip('flat'); go('sky', 118);
              return;
            }
            danger(d.dmg, box(b.x, b.y - 20, 36, 36), 15, b.x - (b.dir || 1) * 20);
            if (arrived) {
              d.j++; d.dmg = {};
              if (d.j >= d.way.length) {
                if (m.state === 'roll') { d.from = { x: b.x, y: b.y }; d.focus = null; go('snap', 54); }
                else { for (const o of d.photos) if (!o.dead) { o.st = 'fade'; o.age = 0; } done(20); }
              }
            }
            break;
          }
          case 'snap':   // 마지막 사진에서 높이 뛰어 라그를 찍고 되돌아옴
            b.y = GROUND - Math.sin(k() * Math.PI) * 170; b.forcePose = 'aim'; b.rot = 0; b.dir = toPlayer(b);
            if (t === 8) d.focus = { x: p.x, y: p.y - 22, lock: false };
            if (d.focus && t < 24) focusFollow(d.focus);
            if (t === 24) { d.focus.lock = true; emit('focus'); }
            if (t === 40) { const ph = snapshot(d.focus, { st: 'fall', dmg: 18, life: 90 }); d.photos.push(ph); d.focus = null; }
            if (m.st <= 0) { d.way = d.way.slice(0, -1).reverse(); d.j = 0; d.dmg = {}; go('back', 400); }
            break;
          case 'sky': {   // 경사로에서 하늘로. 큰 하트를 망치로 올려치면 공중에서 부딪힙니다.
            const q = Math.min(1, t / 46);
            b.x = lerp(d.from.x, W / 2, q * 0.8); b.y = t < 70 ? lerp(d.from.y, 96, Math.sin(q * Math.PI / 2)) : 96 + (t - 70) * (t - 70) * 0.09; b.forcePose = 'roll'; b.rot += 0.35;
            if (t === 12) {
              d.big = makeHeart({
                x: clamp(p.x + p.facing * 34, 40, W - 40), wait: 6, window: 76, dmg: 0, big: true,
                face: (h) => { h.st = 'gone'; d.from = { x: b.x, y: b.y }; emit('slap'); quake(16); banner('공중에서 하트에 갇혔다!', '#8be8a8'); go('caught', 96); },
              });
            }
            if (d.big && d.big.st === 'rise') d.big.st = 'gone';
            if (m.st <= 0 || b.y >= GROUND) { b.y = GROUND; b.rot = 0; quake(18); emit('thud'); tiles(b.x, false); if (d.big) d.big.st = 'gone'; for (const o of d.photos) if (!o.dead) { o.st = 'fade'; o.age = 0; } go('after', 50); }
            break;
          }
          case 'caught': {
            const rail = d.from.x < W / 2 ? 60 : W - 60;
            if (t < 26) { const q = t / 26; b.x = lerp(d.from.x, rail, q * q); b.y = lerp(d.from.y, GROUND - 60, q); b.rot += 0.2; }
            d.wrap = t < 34;
            if (t === 26) { quake(18); emit('clang'); }
            if (t === 34) { stop(22); emit('boom'); burst(b.x, b.y - 30, 160, '#ff5c9d'); smack(0.17, '', 'heart'); like(900, 80000); d.from = { x: b.x, y: b.y }; }
            if (t > 40) { const q = Math.min(1, (t - 40) / 30); b.x = lerp(d.from.x, clamp(p.x + p.facing * 48, 30, W - 30), q); b.y = lerp(d.from.y, GROUND, q * q); b.rot = 0; b.forcePose = 'down'; }
            if (t === 74) { quake(12); emit('thud'); bubble('boss', '……이것도 녹화 중.', 40); }
            if (m.st <= 0) { for (const o of d.photos) if (!o.dead) { o.st = 'fade'; o.age = 0; } go('after', 40); }
            break;
          }
          case 'after':
            b.forcePose = 'sit'; b.y = GROUND; b.rot = 0;
            if (m.st <= 0) done(16);
            break;
          default: done(16);
        }
      },
    };

    // ---------- 마지막: 오늘의 하이라이트 ----------
    // 1번 사진과 같은 구도: 추랑이는 왼쪽, 라그는 오른쪽(왼쪽 벽이면 반대)
    const beside = (x) => (x > 110 ? x - 50 : x + 50);
    function posts() {
      const m = G.sx, d = m.data;
      for (const o of m.objs) if (o.k === 'post' || o.k === 'heart') o.dead = true;
      d.a = makePost('low', 1, { slow: 120, pic: 'today', pinned: () => {} });
      d.b = makePost('low', -1, { slow: 120, pic: 'today', pinned: () => {} });
      d.a.trick = false; d.b.trick = false;
      if (!d.tag || d.tag.dead) d.tag = makeTag({ lock: true });
      go('posts', 420);
    }
    const finalMove = {
      start(b) {
        const m = G.sx;
        release();
        m.objs = []; m.hush = true; m.highlight = true; m.paused = false; m.hype = 0;   // 채팅 화면은 모두 꺼지고 큰 화면만 남습니다.
        Object.assign(b, { y: GROUND, rot: 0, sq: 0 });
        go('intro', 150);
      },
      hit(b, dmg) { return ['intro', 'bounce', 'timer', 'silent', 'dive', 'last', 'shatter'].includes(G.sx.state) ? 0 : dmg; },
      step(b) {
        const m = G.sx, d = m.data, p = G.player, t = elapsed();
        switch (m.state) {
          case 'intro':
            b.y = GROUND; b.rot = 0; approach(b, W / 2, 5); b.forcePose = t < 60 ? 'tap' : 'cheer';
            m.city = m.pink = Math.max(0, 1 - t / 90);   // 생방송 화면이 하나씩 꺼짐
            if (t === 30) { banner('오늘의 하이라이트', '#ffd45e'); emit('ding'); }
            if (t === 70) bubble('boss', '라그야! 마지막은 진짜 멋있게 찍자!', 74);
            if (m.st <= 0) { m.hush = false; m.song = 'sns2'; posts(); }
            break;
          case 'posts': {   // 양쪽 게시물 + 솟는 하트 + 이름표. 하나를 고정하면 다른 하나가 와서 긴 경사로가 됩니다.
            const ride = d.a.dead ? d.b : d.a;
            b.x = clamp(ride.x, 30, W - 30); b.y = ride.y0 + 4; b.forcePose = 'roll'; b.rot += 0.3; b.dir = ride.dir;
            if (t % 92 === 46) { emit('tap'); makeHeart({ x: p.x, wait: 30, dmg: 12 }); }
            const pin = [d.a, d.b].find((o) => !o.dead && o.st === 'pinned');
            if (pin) {   // 반대편 게시물이 고정한 게시물로 돌진
              let o = pin === d.a ? d.b : d.a;
              const far = pin.x < W / 2 ? -1 : 1;
              if (o.dead || o.st === 'crumple') o = makePost('low', far, { pic: 'today' });   // 이미 사라졌으면 새 게시물이 옵니다.
              Object.assign(o, { dir: Math.sign(pin.x - o.x) || far, st: 'fast', trick: false, nosave: true });   // 스쳐 지나간 뒤라도 되돌아와 부딪힘
              d.pin = pin; d.other = o; emit('swipe');
              go('crash', 150);
              return;
            }
            if (((d.a.dead || d.a.st === 'crumple') && (d.b.dead || d.b.st === 'crumple')) || m.st <= 0) { num(W / 2, 80, '★을 눌러 게시물을 고정!', '#ffd45e', 60); posts(); }
            break;
          }
          case 'crash': {   // 쾅 부딪혀 길고 높은 경사로가 됨
            b.x = d.pin.x; b.y = d.pin.y0 + 4; b.forcePose = 'cheer'; b.rot = 0;
            const o = d.other;
            if (o.dead || o.st === 'crumple' || m.st <= 0) {
              release();
              if (o.st !== 'crumple') o.dead = true;   // 만약 못 부딪혀도 남겨 두지 않음
              d.ramp = { high: d.pin.x, dir: d.pin.x < W / 2 ? 1 : -1 };
              d.pin.dead = true; emit('crumple'); emit('boom'); quake(26); burst(d.pin.x, GROUND - 60, 90, '#fff'); banner('길고 높은 경사로!', '#aef7e6');
              d.dmg = {}; go('ramp', 96);
            }
            break;
          }
          case 'ramp': {   // 굴러 내려오는 걸 뛰어넘기
            const r = d.ramp, q = Math.min(1, t / 58), foot = clamp(r.high + r.dir * 340, 24, W - 24);
            if (t <= 58) { b.x = lerp(r.high, foot, q); b.y = lerp(GROUND - 118, GROUND, q); }
            else { b.x = clamp(b.x + r.dir * 9, 20, W - 20); b.y = GROUND; }
            b.forcePose = 'roll'; b.rot += r.dir * 0.4; b.dir = r.dir;
            danger(d.dmg, box(b.x, b.y - 18, 34, 30), 14, b.x - r.dir * 20);
            if (m.st <= 0) { d.from = { x: b.x, y: b.y }; emit('boing'); d.ramp = null; go('leap', 70); }
            break;
          }
          case 'leap': {   // 끝까지 달려 난간을 밟고 화면 밖으로
            if (t < 30) { b.x = lerp(d.from.x, W - d.from.x > W / 2 ? 110 : W - 110, t / 30); b.y = GROUND; b.forcePose = 'run'; b.rot = 0; }
            else { b.y = GROUND - (t - 30) * 9; b.forcePose = 'cheer'; }
            if (t === 30) { emit('clang'); dust(b.x); }
            if (m.st <= 0) {
              b.y = -46; d.tag.lock = false; d.tag.pick = () => b;
              d.tag.stuck = () => { d.from = { x: b.x, y: -46 }; d.spot = clamp(p.x + p.facing * 56, 60, W - 60); d.big = { x: d.spot, r: 10, flat: false }; emit('slap'); go('dive', 170); };
              banner('점프해서 이름표를 쳐!', '#aef7e6'); go('pull', 180);
            }
            break;
          }
          case 'pull':
            b.y = -46; b.forcePose = 'cheer'; b.x += clamp(W / 2 - b.x, -4, 4);
            if (d.tag.st === 'on' && t % 40 === 0) emit('tell');
            if (m.st <= 0 && d.tag.st === 'on') { crush(8); quake(14); emit('thud'); m.st = m.len = 180; }
            break;
          case 'dive': {   // 얼굴에 거대한 초점, 그림자는 커지고, 떨어질 자리에 큰 하트
            const q = t / m.len, big = d.big;
            if (!d.tag.dead && t > 10) d.tag.dead = true;
            big.r = Math.min(86, 10 + t * 0.7);
            b.x = lerp(d.from.x, big.x, Math.min(1, q * 1.6)); b.y = lerp(-46, GROUND - 24, q * q * q); b.forcePose = 'butt'; b.rot = 0;
            d.face = { x: b.x, y: b.y - 30, lock: t > 90 };
            if (t === 90) emit('focus');
            if (!big.flat && t > 30 && struck('bigheart', box(big.x, GROUND - big.r / 2, big.r + 8, big.r))) { big.flat = true; emit('squish'); quake(12); }
            if (b.y >= GROUND - (big.flat ? 30 : Math.max(30, big.r - 6))) {
              d.face = null;
              if (big.flat) { b.y = GROUND - 8; quake(30); emit('thud'); m.sink = 14; m.hush = true; go('silent', 60); return; }
              burst(big.x, GROUND - 40, 120, '#ff5c9d'); emit('boom'); quake(20);
              if (hurtPlayer(16, big.x)) { p.vy = -9; p.onGround = false; }
              num(big.x, GROUND - 90, '하트를 눌러!', '#ffd3ea', 40);
              d.from = { x: b.x, y: -46 }; big.r = 10; m.st = m.len = 170;
            }
            break;
          }
          case 'silent':
            b.forcePose = 'sit'; b.rot = 0;
            if (m.st <= 0) { m.hush = false; emit('boing'); d.from = { x: b.x, y: b.y }; go('bounce', 40); }
            break;
          case 'bounce': {   // 라그 머리 높이, 1번 영상과 같은 구도
            const q = k(), x = beside(p.x);
            b.x = lerp(d.from.x, x, q); b.y = lerp(d.from.y, GROUND - 26, q) - Math.sin(q * Math.PI) * 90; b.forcePose = 'roll'; b.rot = (1 - q) * 6.3;
            if (q > 0.5) { d.big = null; m.sink = 0; }
            if (m.st <= 0) { b.rot = 0; go('timer', 160); }
            break;
          }
          case 'timer': {
            b.x += (beside(p.x) - b.x) * 0.15; b.y = GROUND - 26 + Math.sin(t / 9) * 3; b.rot = 0; b.dir = toPlayer(b);
            b.forcePose = t < 92 ? 'squeeze' : 'cheer';
            if (t === 2) { m.timer = 3; emit('tap'); num(b.x, b.y - 62, '(머리핀 고치기)', '#ffd3ea', 30); }
            if (t === 46) { m.timer = 2; emit('tap'); num(b.x, b.y - 62, '(볼 꾹)', '#ffd3ea', 30); }
            if (t === 92) { m.timer = 1; emit('tell'); }
            if (t >= 82 && struck('last', box(b.x, b.y - 26, 120, 100), true)) {
              m.timer = 0; m.white = 14; emit('shutter'); stop(30); d.from = { x: b.x, y: b.y }; d.face = null;
              go('last', 70);
              return;
            }
            if (m.st <= 0) { m.timer = 0; bubble('boss', '다시! 다시! 셋 세면 휘둘러!', 56); go('timer', 160); }
            break;
          }
          case 'last':   // 찰칵, 한 박자 뒤 가장 큰 까아앙
            b.forcePose = t < 16 ? 'cheer' : 'hurt';
            if (t === 14) { emit('bell'); emit('clang'); emit('boom'); quake(44); banner('까아앙!', '#fff2a8'); burst(b.x, b.y - 30, 200, '#fff'); }
            if (t > 14 && t < 40) { const q = Math.min(1, (t - 14) / 26); b.x = lerp(d.from.x, W / 2, q); b.y = lerp(d.from.y, 150, q); b.rot = q * 9; d.trail = { x0: d.from.x, y0: d.from.y - 26, q }; }
            if (t === 40) { m.crack = { x: W / 2, y: 125, t: 30 }; emit('glass'); quake(36); m.hidden = true; d.trail = null; }
            if (t === 48) { m.shatter = 1; m.live = false; m.highlight = false; m.barGone = true; m.song = null; m.hush = true; emit('rip'); }
            if (m.shatter) m.shatter++;
            if (m.st <= 0) ending();
            break;
          default: done(16);
        }
      },
    };

    // ---------- 결말 ----------
    function ending() {
      const m = G.sx;
      m.data = {};
      cine(760, (b, t) => {
        const p = G.player;
        b.rot = 0; b.sq = 0; b.y = GROUND;
        if (m.shatter) m.shatter++;
        if (t === 1) { m.lights = 1; m.city = 0; m.pink = 0; m.snow = 1; m.screen = 0; m.hush = true; m.hype = 0; m.sink = 0; b.x = 250; p.x = 420; p.y = GROUND; p.facing = -1; m.hidden = false; }
        if (t < 90) { b.forcePose = 'normal'; m.pile = Math.min(1, t / 40); b.y = GROUND + 44; return; }
        if (t < 130) { b.y = GROUND + 44 - Math.min(1, (t - 90) / 12) * 34; b.forcePose = 'normal'; b.rot = 0.22; if (t === 90) emit('pad'); return; }
        if (t < 220) { b.y = GROUND + 10; b.forcePose = 'tap'; if (t === 136) { m.card = { n: 4, t: 0 }; emit('ding'); } return; }
        if (t === 220) { m.card = null; m.pile = 0.4; m.hush = false; }
        if (t < 300) { b.forcePose = 'run'; b.dir = 1; walk(b, 364, 2); if (t === 240) bubble('boss', '라그야, 이것 봐. 이번엔 둘 다 잘 나왔어.', 90); if (Math.abs(b.x - 364) < 2) b.forcePose = 'tap'; return; }
        b.dir = 1;
        if (t < 370) { b.forcePose = 'tap'; if (t === 336) bubble('rag', '그러게. 이거 올리면 되겠네.', 60); }
        else if (t < 450) { b.forcePose = 'tap'; if (t === 374) m.draft = true; if (t === 430) m.draft = false; }
        else if (t < 520) { b.forcePose = 'squeeze'; if (t === 452) bubble('boss', '이건 나만 볼래.', 66); if (t === 490) { emit('click'); num(b.x, b.y - 66, '배경화면 설정 ♥', '#ff9fc9', 40); } }
        else if (t < 580) { b.forcePose = 'cheer'; if (t === 530) { m.sticker = 1; emit('slap'); num(p.x, p.y - 56, '착!', '#fff', 24); bubble('boss', '이건 네 거!', 40); } }
        else {   // 휴대폰을 품고 계단 쪽으로 통통
          b.forcePose = 'run'; b.dir = 1; b.x += 2.4; b.y = GROUND - Math.abs(Math.sin((t - 580) / 16 * Math.PI)) * 16;
          if (b.x > W - 24) m.hidden = true;
          if (t === 640) { emit('ding'); m.lastPost = 1; }
        }
      }, (b) => {
        m.done = true;
        G.player.hidden = false;
        G.hitSrc = 'ghost';
        damageFoe(b, b.hp + b.max, 1, 0);
        G.hitSrc = null;
      });
    }

    void rng; void body; void overlap; void bossBox; void add; void cine;
    return { burst: burstMove, album: albumMove, loop: loopMove, triple: tripleMove, half: halfMove, final: finalMove };
  }
  if (typeof module !== 'undefined') module.exports = make;
  else root.SNS_LIVE = make;
})(this);
