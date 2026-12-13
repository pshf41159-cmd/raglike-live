/* SNS 추랑이: 라그와 찍은 사진을 올리기로 약속한 추랑이. 휴대폰으로 찍고, 넘기고, 태그하고, 되감아 싸웁니다.
   원안 지시서/SNS-원안.md, 설계 지시서/SNS-설계.md.
   이 파일은 틀(등장·기술 차례·공통 판정·생방송 전환). 1페이즈 기술은 sns-moves.js, 2페이즈와 마지막은 sns-live.js.
   규칙만 담당하고 그림은 sns-view.js. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && typeof require === 'function';
  const partA = () => (node ? require('./sns-moves.js') : root.SNS_MOVES);
  const partB = () => (node ? require('./sns-live.js') : root.SNS_LIVE);

  const ACTS = [
    { id: 'photo', name: '1페이즈 · 즉석 사진' },
    { id: 'heart', name: '1페이즈 · 두 번 두드리기' },
    { id: 'feed', name: '1페이즈 · 피드 넘기기' },
    { id: 'video', name: '1페이즈 · 챌린지 영상' },
    { id: 'tag', name: '1페이즈 · 태그' },
    { id: 'burst', name: '2페이즈 · 생방송' },
    { id: 'half', name: '2페이즈 · 절반 아래' },
    { id: 'final', name: '마지막 · 하이라이트' },
  ];
  const W = 640, INTRO = 900, FINAL_AT = 0.06;
  const FIRST = ['photo', 'heart', 'feed', 'video', 'tag'];
  const LIVE = ['burst', 'album', 'loop', 'triple'];
  const CHATS = ['ㅋㅋㅋㅋㅋ', '망치 각', '추랑이 또 맞음?', '와 실시간', '저장함', 'ㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋ', '좋아요 눌렀어', '라그 잘한다', '한 번만 더', '둘이 친해?', '편집 안 한대', '대박'];
  const lerp = (a, b, k) => a + (b - a) * k;
  // 처음부터 다시 시작할 때 지우는 화면 상태
  const fresh = () => ({ highlight: false, sink: 0, snow: 0, pile: 0, draft: false, sticker: 0, lastPost: 0, timer: 0, crack: null, shatter: 0, stretch: 0, noti: 0, comment: 0, paused: false, hush: false, white: 0, card: null, bubble: null, select: false, seek: null, done: false, barGone: false, sad: 0, hype: 0, chatT: 0 });
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function create(api) {
    const { G, rng, hurtPlayer, damageFoe, emit, updatePlayer, NO_INPUT, GROUND } = api;
    const boss = () => G.foes.find((f) => f.kind === 'sns' && f.hp > 0);

    // ---------- 공통 도구 ----------
    const fx = (o) => G.fx.push(o);
    const num = (x, y, text, color, t) => fx({ type: 'num', x, y, text, t: t || 50, color: color || '#fff' });
    const banner = (text, color) => fx({ type: 'banner', text, t: 90, life: 90, color: color || '#ff8fc7' });
    // 말풍선: who는 'boss' 또는 'rag'
    const bubble = (who, text, t) => { G.sx.bubble = { who, text, t: t || 80 }; };
    const quake = (n) => { G.quake = Math.max(G.quake, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop, n); };
    const body = () => { const p = G.player; return { x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h }; };
    const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const box = (cx, cy, w, h) => ({ x: cx - w / 2, y: cy - h / 2, w, h });
    const bossBox = (b) => ({ x: b.x - b.w / 2, y: b.y - b.h, w: b.w, h: b.h });
    const burst = (x, y, r, color) => fx({ type: 'burst', x, y, r, t: 18, life: 18, color: color || '#ff8fc7', spokes: 14 });
    const ring = (x, y, r, color) => fx({ type: 'ring', x, y, r, t: 16, color: color || '#ff8fc7' });
    const dust = (x, y) => fx({ type: 'dust', x, y: y === undefined ? GROUND : y, t: 18, life: 18, big: true });
    const add = (o) => { o.t = o.t || 0; G.sx.objs.push(o); return o; };   // 무대 위의 물건: update(o)가 false면 사라짐
    const find = (k) => G.sx.objs.filter((o) => o.k === k && !o.dead);
    const toPlayer = (b) => Math.sign(G.player.x - b.x) || 1;

    // 지금 라그의 망치가 닿는 네모
    function swingBox() {
      const p = G.player, a = p.attack;
      if (a && a.t >= a.def.wind && a.t <= a.def.wind + a.def.active) {
        const up = a.def.up + 8;
        return { x: p.facing > 0 ? p.x - 10 : p.x + 10 - a.def.reach - 6, y: p.y - p.h - up, w: a.def.reach + 6, h: p.h + up + 6 };
      }
      if (p.plunge && !p.onGround) return { x: p.x - 18, y: p.y - 14, w: 36, h: 26 };
      return null;
    }
    // 물건을 치는 판정: 한 번 휘두를 때 같은 물건은 한 번만
    function struck(key, rect, quiet) {
      const sb = swingBox();
      if (!sb || !overlap(sb, rect)) return false;
      const p = G.player, owner = p.attack || (G.sx.plungeSet = G.sx.plungeSet || {});
      if (!owner.sx) owner.sx = new Set();
      if (owner.sx.has(key)) return false;
      owner.sx.add(key);
      if (!quiet) { stop(4); emit('hit', { heavy: true }); fx({ type: 'spark', x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, t: 10, color: '#ffe3f1' }); }
      return true;
    }
    // 위험한 판정 하나(같은 공격 o는 한 번만 맞음)
    function danger(o, rect, dmg, fromX) {
      if (G.sx.held || (o && o.done)) return false;
      if (!overlap(body(), rect)) return false;
      if (!hurtPlayer(dmg, fromX === undefined ? rect.x + rect.w / 2 : fromX)) return false;
      if (o) o.done = true;
      return true;
    }
    // ---------- 좋아요와 조회수 ----------
    function like(n, views) { const m = G.sx; m.likes += n; m.views += views === undefined ? n * 31 : views; m.likeT = 30; }
    function clip(kind) { const m = G.sx; m.clips.push(kind); m.post = { kind, t: 0 }; like(120, 4800); if (!m.cine && !G.player.hidden && m.sad <= 0) m.sad = 50; }
    // 보스에게 직접 피해(자기 공격에 당함). ratio는 최대 체력의 비율.
    function smack(ratio, why, kind) {
      const b = boss();
      if (!b) return;
      const hidden = G.sx.hidden;
      G.hitSrc = 'ghost';
      damageFoe(b, b.max * ratio * (b.p2 ? 0.5 : 1), Math.sign(b.x - G.player.x) || 1, 0);
      G.hitSrc = null;
      stop(7); quake(10); burst(b.x, hidden ? GROUND - 30 : b.y - 30, 70);
      emit('bonk');
      if (why) banner(why, '#8be8a8');
      if (kind) clip(kind); else like(60);
    }
    // ---------- 붙잡힘(납작·게시물·이름표) ----------
    function hold(kind, frames, update) {
      const p = G.player;
      p.attack = null; p.cast = null; p.plunge = false; p.dash = 0; p.vx = 0; p.vy = 0;
      p.hidden = true;
      G.sx.held = { kind, t: 0, life: frames, update, rot: 0, sx: 1, sy: 1 };
    }
    function release(vx, vy) {
      const m = G.sx, p = G.player;
      if (!m.held) return;
      m.held = null; p.hidden = false; p.vx = vx || 0; p.vy = vy || 0; p.onGround = false; p.invuln = Math.max(p.invuln, 40);
      p.x = clamp(p.x, 10, W - 10); p.y = clamp(p.y, 60, GROUND);
    }
    // 피해는 붙잡힌 동안에도 들어가게(무적 시간과 상관없이 한 번)
    function crush(dmg, fromX) {
      const p = G.player, keep = { x: p.x, y: p.y };
      p.invuln = 0; p.dash = 0;
      hurtPlayer(dmg, fromX === undefined ? p.x : fromX);
      p.x = keep.x; p.y = keep.y; p.vx = 0; p.vy = 0;
      if (p.hp <= 0) { p.hidden = false; G.sx.held = null; }
    }

    // ---------- 상태 ----------
    function init(b) {
      G.sx = {
        act: 0, t: 0, intro: 0, cine: null, move: null, state: 'idle', st: 0, len: 1, rest: 60, held: null, objs: [], data: {},
        first: 0, liveN: 0, last: '', halfDone: false, hidden: false, paused: false, hush: false, song: null, done: false,
        likes: 3, views: 41, likeT: 0, sad: 0, post: { kind: 'cake', t: 0 }, clips: [],
        screen: 0, lights: 1, pink: 0, city: 0, live: false, barGone: false,
      };
      Object.assign(G.sx, fresh());
      G.voted = true;   // 중간 시청자 투표는 흐름을 끊어서 끕니다.
      G.layout = { width: W, plats: [], pads: [] };
      G.player.x = 560; G.player.facing = -1; G.player.vx = 0;
      Object.assign(b, { x: 230, y: GROUND, dir: -1, forcePose: null, rot: 0, sq: 0 });
    }
    function go(state, frames) { const m = G.sx; m.state = state; m.st = frames; m.len = Math.max(1, frames); }
    const k = () => 1 - G.sx.st / G.sx.len;

    function startMove(name) {
      const m = G.sx, b = boss();
      m.move = name; m.last = name; m.data = {}; m.hidden = false; m.seek = null; m.paused = false;
      Object.assign(b, { y: GROUND, rot: 0, sq: 0, vx: 0, vy: 0, forcePose: null, state: 'rest' });
      m.state = 'idle';
      moves[name].start(b);
    }
    // 기술이 끝남: rest 프레임 뒤 다음 기술
    function done(rest) { const m = G.sx; m.move = null; m.data = {}; m.rest = rest === undefined ? 46 : rest; m.hidden = false; m.seek = null; m.paused = false; }
    function nextMove(b) {
      const m = G.sx;
      if (!b.p2) {
        if (m.first < FIRST.length) return FIRST[m.first++];
        const list = FIRST.filter((x) => x !== m.last);
        return list[Math.floor(rng() * list.length)];
      }
      if (b.hp <= Math.ceil(b.max * FINAL_AT)) return 'final';
      if (!m.halfDone && b.hp <= b.max * 0.5) { m.halfDone = true; return 'half'; }
      if (m.halfDone && m.last !== 'half' && rng() < 0.22) return 'half';
      return LIVE[m.liveN++ % LIVE.length];
    }

    // ---------- 장면 ----------
    function cine(len, step, end) {
      const p = G.player, m = G.sx;
      release();
      p.attack = null; p.cast = null; p.plunge = false; p.dash = 0; p.vx = 0; p.hidden = false;
      m.cine = { t: 0, len, step, end };
      m.hidden = false; m.paused = false; m.seek = null; m.objs = []; m.move = null;
      G.shots = []; G.waves = [];
      G.layout = { width: W, plats: [], pads: [] };
    }
    const walk = (p, to, v) => { const d = to - p.x; if (Math.abs(d) <= v) { p.x = to; p.vx = 0; return true; } p.x += Math.sign(d) * v; p.vx = Math.sign(d) * 1.2; p.facing = Math.sign(d); return false; };

    // 등장: 혼자 사진 찍기 → 라그 발견 → 링 조명 앞으로 → 세 번 망침 → "진짜 친한 거 맞음?" → 거대한 화면
    function introStep(b) {
      const m = G.sx, p = G.player, t = ++m.intro;
      const shot = (n) => { emit('shutter'); m.white = 8; m.card = { n, t: 0 }; };
      b.rot = 0; b.sq = 0;
      if (t < 170) {   // 열심히 찍는 중
        const c = t % 56;
        if (c < 30) { b.x = lerp(230, 214, Math.min(1, c / 10)); b.forcePose = c < 14 ? 'squeeze' : 'aim'; b.rot = Math.sin(t / 7) * 0.14; if (c === 26) { emit('shutter'); m.white = 4; } }
        else { b.x = lerp(214, 252, Math.min(1, (c - 30) / 10)); b.forcePose = c < 40 ? 'run' : 'tap'; if (c === 52) num(b.x, GROUND - 70, ['음…', '아니야', '이것도…'][Math.floor(t / 56) % 3], '#ffd3ea', 30); }
        p.x = 660; p.vx = 0; p.facing = -1;
        if (t > 100) { p.x = lerp(660, 530, Math.min(1, (t - 100) / 70)); p.vx = t < 170 ? -1.2 : 0; }
      } else if (t < 250) {   // 점 눈이 동그래지고 쪼르르
        p.vx = 0;
        if (t < 200) { b.forcePose = t % 20 < 10 ? 'normal' : 'tap'; b.dir = 1; if (t === 176) { num(b.x, GROUND - 76, '!!', '#fff', 40); emit('gasp'); } p.x = 530; }
        else { b.forcePose = 'run'; b.dir = 1; b.x = lerp(230, 486, (t - 200) / 50); p.x = 530; }
      } else if (t < 310) {   // 손을 잡고 조명 앞으로
        const q = (t - 250) / 60;
        b.forcePose = 'run'; b.dir = -1; b.x = lerp(486, 270, q); p.x = lerp(530, 372, q); p.vx = -1.2; p.facing = -1;
        if (t === 252) bubble('boss', '라그야! 여기 서 봐! 내가 자리 다 잡아 놨어!', 100);
      } else if (t < 560) {   // 한 장만 더
        p.vx = 0; p.x = 372; b.x = 318; b.forcePose = 'cheer'; b.dir = 1; b.y = GROUND;
        if (t === 360) shot(1);
        if (t === 416) { bubble('boss', '한 장만 더!', 30); b.forcePose = 'aim'; }
        if (t === 448) shot(2);
        if (t === 504) bubble('boss', '진짜 한 장만 더!', 34);
        if (t >= 520 && t < 544) { b.y = GROUND - Math.sin((t - 520) / 24 * Math.PI) * 90; }
        if (t === 532) shot(3);
      } else if (t < 720) {   // 자리를 뜨려다 붙잡힘
        if (t < 596) { b.forcePose = t < 576 ? 'tap' : 'run'; if (t < 576) { b.x = 318; p.x = 372; } else { p.x = lerp(372, 470, (t - 560) / 36); p.vx = 1.2; p.facing = 1; b.x = lerp(318, 438, (t - 576) / 20); b.dir = 1; } }
        else {
          p.vx = 0; p.facing = -1; b.forcePose = t < 640 ? 'run' : 'tap'; b.dir = 1; b.x = 432; p.x = 470;
          if (t === 598) bubble('boss', '잠깐만! 나 오늘 라그랑 같이 찍은 사진 올린다고 했단 말이야!', 70);
          if (t === 672) bubble('rag', '그냥 아까 찍은 거 올리면 안 돼?', 46);
          if (t === 700) { emit('ding'); m.comment = 1; }
        }
      } else if (t < 800) {
        b.x = 432; p.x = 470; b.forcePose = t < 760 ? 'tap' : 'normal'; b.dir = 1;
        if (t === 760) { m.comment = 0; bubble('boss', '……우리 엄청 친하지?', 40); }
      } else {
        p.x = 470; b.x = 420; b.dir = 1; b.forcePose = t < 830 ? 'cheer' : 'tap';
        if (t === 804) { emit('pad'); num(b.x, GROUND - 90, '쭈욱—', '#ffd3ea', 30); }
        if (t > 806) m.screen = Math.min(1, (t - 806) / 24);
        if (t === 806) { emit('cymbal'); quake(12); }
        if (t === 836) { m.select = true; emit('tell'); }
        if (t === 846) bubble('boss', '그럼 마음에 드는 사진 나올 때까지 같이 있어 줄 거지?', 60);
        if (t === 870) { emit('like'); burst(320, 100, 130, '#ff5c9d'); banner('SNS 추랑이', '#ff5c9d'); like(5); }
      }
      if (t >= INTRO) finishIntro(b);
    }
    function finishIntro(b) {
      const m = G.sx;
      m.intro = INTRO; m.screen = 1; m.select = false; m.card = null; m.comment = 0; m.bubble = null;
      Object.assign(b, { x: 180, y: GROUND, forcePose: null, rot: 0 });
      G.player.invuln = 60; m.rest = 40;
    }

    // 1페이즈 끝: 알림이 쏟아지고, 영상이 1위가 되고, 실시간 방송을 켭니다.
    function goLive() {
      const m = G.sx;
      let from = null;
      m.song = null;
      cine(780, (b, t) => {
        const p = G.player;
        if (t === 1) { from = { x: b.x, px: p.x }; b.x = clamp(b.x, 120, 420); m.clips.push('bat'); b.rot = 0; b.y = GROUND; }
        if (t < 90) { b.forcePose = 'sit'; walk(p, b.x + 74, 2.4); p.facing = -1; if (t === 60) bubble('rag', '이제 사진 다 찍었지?', 50); if (t % 24 === 0) emit('tell'); return; }
        p.vx = 0; p.facing = -1;
        if (t < 200) { b.forcePose = 'sit'; if (t === 120) { emit('ding'); m.noti = 1; } if (t === 156) { emit('ding'); m.noti = 2; } if (t === 168) { emit('ding'); m.noti = 3; } }
        else if (t < 330) {
          b.forcePose = 'sit'; m.noti = Math.min(40, 3 + Math.floor((t - 200) / 3));
          if (t % 5 === 0) emit('ding');
          m.views = t < 240 ? Math.max(m.views, 10000) : t < 280 ? Math.max(m.views, 100000) : Math.max(m.views, 1000000);
          if (t === 290) { banner('실시간 인기 게시물 1위!', '#ffd45e'); emit('cheer'); }
        } else if (t < 450) {
          m.noti = 0; m.post = { kind: 'bat', t: (t - 330) % 56 };
          if (t === 344 || t === 400) { emit('bonk'); num(320, 90, '깡!', '#fff2a8', 30); quake(8); }
          b.forcePose = t < 430 ? 'tap' : 'normal';
        } else if (t < 580) {
          b.forcePose = 'cheer'; b.dir = 1;
          if (t === 452) bubble('boss', '라그야.', 30);
          if (t === 490) bubble('rag', '왜.', 26);
          if (t === 522) bubble('boss', '우리 이거 한 번만 더 하자.', 54);
        } else if (t < 660) {
          b.forcePose = 'tap';
          if (t === 584) { emit('cymbal'); m.lights = 0; m.live = true; }
          if (t > 600) { m.city = Math.min(1, (t - 600) / 50); m.pink = Math.min(1, (t - 600) / 60); }
          if (t === 604) { emit('rage', { kind: b.kind }); m.song = 'sns2'; }
          if (t > 640) m.lights = 0;
        } else {
          b.forcePose = t < 690 ? 'squeeze' : t < 720 ? 'aim' : 'tap'; b.dir = 1;
          if (t === 662) num(b.x, b.y - 80, '(머리핀 똑바로)', '#ffd3ea', 30);
          if (t === 676 || t === 690) { emit('pad'); num(b.x, b.y - 64, '톡', '#fff', 16); }
          if (t === 700) { b.p2 = true; b.hp = b.max; fx({ type: 'flash', t: 24, life: 24, color: '#ff3d8b' }); banner('LIVE · 2페이즈', '#ff2f52'); emit('like'); }
          if (t === 722) bubble('boss', '이번엔 편집 안 하고 갈게!', 60);
        }
      }, (b) => {
        m.noti = 0; m.song = 'sns2'; m.lights = 0; m.city = 1; m.pink = 1; m.live = true; b.p2 = true;
        b.x = 160; b.forcePose = null; m.rest = 30; G.player.invuln = 60;
      });
    }

    // ---------- 채팅 ----------
    function chats() {
      const m = G.sx, p = G.player;
      const list = find('chat');
      if (m.live && !m.paused && !m.cine && m.move !== 'final') {
        m.chatT++;
        const every = Math.max(46, 104 - m.hype * 8);
        if (m.chatT % Math.round(every) === 0 && list.length < 5) {
          const long = rng() < 0.18, text = long ? 'ㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋㅋ' : CHATS[Math.floor(rng() * CHATS.length)];
          const size = Math.min(16, 11 + m.hype);
          add({ k: 'chat', x: W + 10, y: GROUND - [66, 112, 156][Math.floor(rng() * 3)], w: text.length * size * 0.86 + 12, h: size + 8, size, text, vx: -(1.3 + m.hype * 0.22) });
          if (m.chatT % 600 < 80) m.hype = Math.min(4, m.hype + 1);
        }
        if (m.chatT % 900 === 0) m.hype = 0;
      }
      const tops = [];
      for (const c of list) {
        const riding = p.onGround && Math.abs(p.y - c.y) < 2 && p.x > c.x - 6 && p.x < c.x + c.w + 6 && !m.held;
        if (!m.paused) { c.x += c.vx; if (riding) p.x = clamp(p.x + c.vx, 10, W - 10); }
        if (c.x + c.w < -10) { c.dead = true; continue; }
        tops.push([c.x, c.y, c.w]);
        // 옆이나 아래에서 부딪히면 밀려남
        if (!riding && !m.held && !m.paused && p.dash === 0 && p.y - 2 > c.y && p.y - p.h < c.y + c.h && p.x + 9 > c.x && p.x - 9 < c.x + c.w) p.x = clamp(p.x + c.vx * 2.2, 10, W - 10);
      }
      return tops;
    }
    // 발판: 채팅 · 고정한 게시물 · 사진 계단. 기술이 더하는 것은 m.plats에.
    function platforms() {
      const m = G.sx, plats = chats();
      for (const o of m.objs) {
        if (o.dead) continue;
        if (o.k === 'post' && o.st === 'pinned') plats.push([o.x - o.w / 2, o.y0, o.w]);
        if (o.k === 'photo' && o.step) plats.push([o.x - o.w / 2 + 6, o.y + o.h - o.step, o.w - 12]);
      }
      G.layout.plats = plats;
    }

    // ---------- 매 프레임 ----------
    function tick(input) {
      const m = G.sx, b = boss();
      if (!m) return;
      if (!b) { m.objs = []; m.held = null; G.player.hidden = false; m.seek = null; m.paused = false; return; }
      b.forceHide = m.hidden;
      m.t++;
      timers();
      if (m.intro < INTRO || m.cine) return;
      // 붙잡힌 라그: 정해진 시간이 지나면 반드시 풀립니다.
      if (m.held) {
        const h = m.held;
        h.t++;
        if (h.update(G.player, h, input) === false || h.t >= h.life) { if (m.held === h) release(); }
        else { G.player.vx = 0; G.player.vy = 0; }
        if (G.state !== 'play') return;
      }
      platforms();
      for (const o of m.objs.slice()) { o.t++; if (o.update && o.update(o, input) === false) o.dead = true; if (G.state !== 'play' || m.cine) return; }
      m.objs = m.objs.filter((o) => !o.dead);
      if (!b.p2 && b.hp <= 1) { goLive(); return; }
      if (b.p2 && m.move && m.move !== 'final' && b.hp <= Math.ceil(b.max * FINAL_AT) && !m.paused) { clearMove(); startMove('final'); return; }
      if (m.move) { m.st--; moves[m.move].step(b, input); }
      else {   // 다음 기술을 고르는 동안: 자리를 옮기며 휴대폰을 확인
        b.y = Math.min(GROUND, b.y + 9); b.rot = 0; b.sq = 0;
        const spot = G.player.x < W / 2 ? 500 : 140, dx = spot - b.x;
        b.x += clamp(dx, -2.6, 2.6); b.dir = Math.abs(dx) > 3 ? Math.sign(dx) : toPlayer(b);
        b.forcePose = m.sad > 20 ? 'sit' : Math.abs(dx) > 3 ? 'run' : 'tap';
        if (--m.rest <= 0) startMove(nextMove(b));
      }
    }
    // 기술을 끊을 때: 남은 위험한 것을 치웁니다(고정한 게시물과 채팅은 남김).
    function clearMove() {
      const m = G.sx;
      release();
      m.objs = m.objs.filter((o) => o.k === 'chat' || (o.k === 'post' && o.st === 'pinned'));
      done(0);
    }
    function timers() {
      const m = G.sx;
      if (m.bubble && --m.bubble.t <= 0) m.bubble = null;
      if (m.card) { m.card.t++; if (m.card.t > (m.card.n === 4 && m.cine ? 9999 : 46)) m.card = null; }
      if (m.white > 0) m.white--;
      if (m.snow) m.snow++;
      if (m.lastPost) m.lastPost++;
      if (m.crack && --m.crack.t <= 0) m.crack = null;
      if (m.likeT > 0) m.likeT--;
      if (m.sad > 0) m.sad--;
      m.post.t++;
    }
    function update(b) {
      if (!G.sx) init(b);
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      if (b.state === 'down') { b.t--; return; }
      b.stun = 0; b.poise = 0;
    }
    // 0보다 크면 그만큼 체력을 깎음, 0은 규칙이 대신 처리
    function takeHit(b, dmg) {
      if (!G.sx) init(b);
      const m = G.sx;
      if (m.done) return dmg;
      if (m.intro < INTRO || m.cine) return 0;
      if (m.hidden && G.hitSrc !== 'ghost') return 0;
      const move = m.move && moves[m.move];
      if (move && move.hit && G.hitSrc !== 'ghost') { dmg = move.hit(b, dmg); if (dmg <= 0) return 0; }
      if (b.p2) dmg /= 3;
      dmg = Math.ceil(dmg * (m.paused ? 1.5 : 1));
      const floor = !b.p2 ? 1 : m.move === 'final' ? Math.max(1, Math.ceil(b.max * 0.02)) : Math.ceil(b.max * FINAL_AT);
      const out = Math.max(0, Math.min(dmg, b.hp - floor));
      like(1, out * 53);
      if (G.hitSrc !== 'ghost' && m.sad <= 0 && rng() < 0.08) m.sad = 34;
      return out;
    }
    function locked() {
      const m = G.sx;
      return !!m && !!boss() && (m.intro < INTRO || !!m.cine);
    }
    function lockedStep() {
      const m = G.sx, b = boss();
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      G.shots = []; G.zones = []; G.waves = [];
      updatePlayer(NO_INPUT);
      m.t++;
      timers();
      if (m.intro < INTRO) { introStep(b); b.forceHide = m.hidden; return; }
      const c = m.cine;
      c.t++;
      c.step(b, c.t);
      b.forceHide = m.hidden;
      if (c.t >= c.len && m.cine === c) { m.cine = null; if (c.end) c.end(b); }
    }

    // 테스트창: 원하는 곳부터
    function jump(i) {
      const b = boss();
      if (!b) return;
      if (!G.sx) init(b);
      const m = G.sx, id = ACTS[i].id;
      release();
      finishIntro(b);
      Object.assign(m, fresh());
      m.act = i; m.cine = null; m.objs = []; m.move = null;
      G.player.hidden = false; b.forceHide = false;
      G.layout = { width: W, plats: [], pads: [] };
      const live = i >= 5;
      b.p2 = live; m.live = live; m.lights = live ? 0 : 1; m.city = live ? 1 : 0; m.pink = live ? 1 : 0; m.song = live ? 'sns2' : null;
      m.first = live ? FIRST.length : i + 1; m.halfDone = id === 'half' || id === 'final'; m.liveN = id === 'burst' ? 1 : 0;
      m.clips = id === 'final' ? ['flat', 'heart', 'tag', 'bat'] : [];
      b.hp = id === 'half' ? Math.ceil(b.max * 0.45) : id === 'final' ? Math.ceil(b.max * FINAL_AT) : b.max;
      G.player.x = 470; G.player.facing = -1; G.player.invuln = 60;
      startMove(id);
    }

    const ctx = {
      api, G, rng, W, GROUND, lerp, clamp, emit, hurtPlayer, damageFoe, boss, fx, num, banner, bubble, quake, stop, body, overlap, box, bossBox, burst, ring, dust, add, find,
      swingBox, struck, danger, like, clip, smack, hold, release, crush, go, k, done, startMove, cine, walk, toPlayer,
    };
    const moves = Object.assign({}, partA()(ctx), partB()(ctx));

    return { update, takeHit, tick, locked, lockedStep, jump };
  }

  create.ACTS = ACTS;
  Object.assign(create, { W, INTRO, FINAL_AT });
  if (typeof module !== 'undefined') module.exports = create;
  else root.SNS = create;
})(this);
