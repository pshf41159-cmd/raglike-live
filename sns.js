/* SNS 추랑이 — 사진과 게시물이 지형, '좋아요'가 힘.
   지시서/아이디어-2026-12-14/SNS추랑이.md 기준.
   여기는 공통 판정과 막 전환. 개막~5막은 sns-moves.js, 2페이즈와 마지막은 sns-live.js. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && typeof require === 'function';
  const actsA = () => node ? require('./sns-moves.js') : root.SNS_MOVES;
  const actsB = () => node ? require('./sns-live.js') : root.SNS_LIVE;

  const W = 640;
  const ACTS = [
    { id: 'shot', name: '개막 · 인증샷', hp: 1, floor: 1, locked: true, manual: true },
    { id: 'photo', name: '1막 · 사진 깔기', hp: 1, floor: 0.82 },
    { id: 'feed', name: '2막 · 피드 넘기기', hp: 0.82, floor: 0.66 },
    { id: 'tag', name: '3막 · 해시태그', hp: 0.66, floor: 0.5 },
    { id: 'challenge', name: '4막 · 챌린지', hp: 0.5, floor: 0.33 },
    { id: 'algo', name: '5막 · 알고리즘', hp: 0.33, floor: 0 },
    { id: 'live', name: '2페이즈 · 라이브', hp: 1, floor: 0.4, p2: true },
    { id: 'heart', name: '마지막 · 실시간 1위', hp: 0.4, floor: 0, p2: true, manual: true },
  ];

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, q) => a + (b - a) * q;
  const NO_MOUSE = { x: 320, y: 180, down: false, click: false, wheel: 0 };

  function create(api) {
    const { G, rng, emit, hurtPlayer, damageFoe, updatePlayer, NO_INPUT, GROUND } = api;
    const boss = () => G.foes.find((f) => f.kind === 'sns' && f.hp > 0);
    const sfx = (fx, n) => emit('sns', { fx, n: n || 0 });
    const quake = (n) => { G.quake = Math.max(G.quake || 0, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop || 0, n); };

    function burst(x, y, r, color) { G.fx.push({ type: 'burst', x, y, r, color: color || '#ff8fc1', life: 18, t: 18, spokes: 14 }); }
    function say(text, t, color) { G.sx.line = { text, t: t || 120, color: color || '#ffe0ef' }; }
    function bubble(x, y, text, t) { G.sx.bubbles.push({ x, y, text, t: t || 70 }); }
    function hint(text) { G.sx.hint = text; }
    function like(who, n) { G.sx.likes[who] += n; }

    function clearStage() {
      G.shots = []; G.waves = []; G.zones = []; G.fields = [];
      G.layout = { width: W, plats: [], pads: [] };
    }

    function resetPlayer(p, x) {
      Object.assign(p, {
        x, y: GROUND, vx: 0, vy: 0, onGround: true, attack: null, cast: null, plunge: false, dash: 0,
        attackBuf: 0, jumpBuf: 0, padT: 0, drop: 0, jumps: 0, hurtPose: 0, hidden: false, combo: 0,
        facing: x < 320 ? 1 : -1,
      });
    }

    const hurt = (dmg, fromX) => hurtPlayer(dmg, fromX === undefined ? G.player.x : fromX);

    function swingBox() {
      const p = G.player, a = p.attack;
      if (p.plunge) return { x: p.x - 30, y: p.y - 34, w: 60, h: 56, key: 'plunge' + G.sx.plungeId };
      if (!a || !a.def || a.t < a.def.wind || a.t >= a.def.wind + a.def.active + 2) return null;
      return { x: p.facing > 0 ? p.x - 10 : p.x - 74, y: p.y - 70, w: 84, h: 78, key: a };
    }
    function struck(o) {
      const b = swingBox();
      if (!b || o.swing === b.key) return false;
      const x0 = o.r ? o.x - o.r : o.x, x1 = o.r ? o.x + o.r : o.x + o.w;
      const y0 = o.r ? o.y - o.r : o.y, y1 = o.r ? o.y + o.r : o.y + o.h;
      if (x1 < b.x || x0 > b.x + b.w || y1 < b.y || y0 > b.y + b.h) return false;
      o.swing = b.key;
      return true;
    }
    const touching = (x, y, r) => Math.abs(x - G.player.x) < r + 10 && y > G.player.y - 46 - r && y < G.player.y + r;
    const inside = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

    const floorHp = (b) => Math.max(1, Math.ceil(b.max * ACTS[G.sx.act].floor));

    // 장치를 역이용한 피해. 좋아요가 앞서면 더 셉니다.
    function smack(ratio) {
      const m = G.sx, b = boss();
      if (!b) return 0;
      const boost = m.likes.me > m.likes.boss ? 1.2 : 1;
      const amount = Math.min(Math.max(1, Math.round(b.max * ratio * boost)), b.hp - floorHp(b));
      like('me', Math.max(1, Math.round(ratio * 900)));
      if (amount <= 0) return 0;
      const old = G.hitSrc;
      m.special = amount;
      G.hitSrc = 'ghost';
      try { damageFoe(b, 1, Math.sign(b.x - G.player.x) || 1, 0); } finally { m.special = 0; G.hitSrc = old; }
      quake(10);
      stop(4);
      sfx('like');
      return amount;
    }

    function newAct(i) {
      const m = G.sx, b = boss(), p = G.player;
      Object.assign(m, {
        act: i, actT: 0, st: 0, state: 'start', d: {}, line: null, bubbles: [], hint: null,
        open: false, factor: 0.3, hush: false, barGone: false, typingOn: false,
      });
      clearStage();
      Object.assign(b, {
        x: 500, y: GROUND, vx: 0, vy: 0, rot: 0, dir: -1, state: 'rest', sq: 0,
        forcePose: null, forceHide: false, stun: 0, hurt: 0, flash: 0, p2: !!ACTS[i].p2,
      });
      p.hidden = false;
      p.invuln = Math.max(p.invuln, 60);
      acts[ACTS[i].id].enter(b, m.d);
    }

    function setState(state) { const m = G.sx; m.state = state; m.st = 0; }

    function advance() {
      const m = G.sx, b = boss();
      if (!b || m.cine) return;
      if (ACTS[m.act].id === 'algo') { transition('live'); return; }
      b.hp = Math.min(b.hp, floorHp(b));
      sfx('ding');
      newAct(m.act + 1);
    }

    function transition(name) {
      const m = G.sx, b = boss();
      clearStage();
      Object.assign(m, { line: null, bubbles: [], hint: null, open: false, typingOn: false });
      m.cine = { name, t: 0 };
      b.forcePose = null;
      b.sq = 0;
    }

    function cineStep(b) {
      const m = G.sx, p = G.player, t = ++m.cine.t;
      if (m.cine.name === 'live') {
        b.x = 420; b.y = GROUND;
        if (t === 1) { b.forcePose = 'lie'; say('…좋아요가… 줄었어…', 70); }
        if (t === 80) { b.forcePose = 'cheer'; sfx('live'); say('이번엔 편집 안 하고 갈게!', 130, '#ff9db5'); }
        if (t >= 210) {
          m.cine = null;
          b.hp = b.max;
          b.p2 = true;
          resetPlayer(p, 160);
          newAct(6);
        }
      } else if (m.cine.name === 'ending') {
        acts.heart.ending(b, m.d, t);
      }
    }

    function finishBoss(b) {
      const m = G.sx, p = G.player;
      if (!m || m.done) return;
      m.done = true;
      b.forceHide = true;
      b.forcePose = null;
      resetPlayer(p, 320);
      p.invuln = Math.max(p.invuln, 120);
      clearStage();
      const old = G.hitSrc, n = G.fx.length;
      G.hitSrc = 'ghost';
      try { damageFoe(b, 1e9, 1, 0); } finally { G.hitSrc = old; }
      G.fx = G.fx.filter((e, i) => i < n || e.type !== 'num');
      if (b.hp <= 0) G.sx = null;
    }

    function init(b) {
      G.sx = {
        t: 0, act: 0, actT: 0, st: 0, state: 'start', d: {}, cine: null, special: 0, done: false,
        line: null, bubbles: [], hint: null, open: false, factor: 0.3, mouse: NO_MOUSE, plungeId: 0, wasPlunge: false,
        prev: {}, pressed: {}, likes: { me: 0, boss: 40 }, hush: false, barGone: false, held: false, paused: false, typingOn: false,
      };
      G.voted = true;   // 중간 투표는 이 보스전의 규칙과 겹쳐 끕니다.
      resetPlayer(G.player, 160);
      newAct(0);
    }

    function update(b) {
      if (b.state === 'down' || b.hp <= 0) { if (b.t > 0) b.t--; return; }
      if (!G.sx) init(b);
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      b.stun = b.poise = 0;
      b.vx = b.vy = 0;
    }

    function takeHit(b, dmg) {
      if (!G.sx) init(b);
      const m = G.sx;
      if (m.done) return b.hp;
      if (m.special) return m.special;
      if (m.cine || !m.open) return 0;
      const amount = Math.max(1, Math.ceil(dmg * m.factor / (b.p2 ? 6 : 1)));
      return Math.max(0, Math.min(amount, b.hp - floorHp(b)));
    }

    function timers(m, input) {
      const inp = input || NO_INPUT, p = G.player;
      m.t++;
      m.mouse = inp.mouse || NO_MOUSE;
      for (const k of ['jump', 'dash', 'attack', 'left', 'right']) {
        m.pressed[k] = (!!inp[k] && !m.prev[k]) || !!(inp.taps && inp.taps.has(k));
        m.prev[k] = !!inp[k];
      }
      if (!!p.plunge && !m.wasPlunge) m.plungeId++;
      m.wasPlunge = !!p.plunge;
      if (m.t % 40 === 0) like('boss', 1);
      if (m.line && --m.line.t <= 0) m.line = null;
      for (const o of m.bubbles) o.t--;
      m.bubbles = m.bubbles.filter((o) => o.t > 0);
    }

    function step(b, input) {
      const m = G.sx, id = ACTS[m.act].id;
      m.actT++; m.st++;
      acts[id].step(b, m.d, input);
      if (G.sx !== m || m.cine || ACTS[m.act].id !== id) return;
      if (!ACTS[m.act].manual && b.hp <= floorHp(b)) {
        m.d.clearT = (m.d.clearT || 0) + 1;
        m.open = false; m.typingOn = false;
        if (m.d.clearT > 45) advance();
      }
    }

    function tick(input) {
      const m = G.sx, b = boss();
      if (!m) return;
      if (!b) { G.sx = null; return; }
      if (m.cine || ACTS[m.act].locked) return;
      timers(m, input);
      step(b, input || NO_INPUT);
    }

    function locked() {
      const m = G.sx;
      return !!(m && boss() && (m.cine || ACTS[m.act].locked));
    }

    function lockedStep(input) {
      const m = G.sx, b = boss();
      if (!m || !b) return;
      const inp = input || NO_INPUT;
      timers(m, inp);
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      updatePlayer(NO_INPUT);
      if (G.state !== 'play' || G.sx !== m) return;
      if (m.cine) cineStep(b);
      else { m.st++; acts[ACTS[m.act].id].step(b, m.d, inp); }
    }

    // 라이브 중 댓글. 시청자 채팅도 그대로 댓글이 됩니다.
    function chat(text, who) {
      const m = G.sx;
      if (!m || m.cine || ACTS[m.act].id !== 'live') return false;
      return acts.live.chat(m.d, String(text || '').slice(0, 30), who);
    }

    function jump(i) {
      const b = boss();
      if (!b || !Number.isInteger(i) || !ACTS[i]) return;
      if (!G.sx) init(b);
      const m = G.sx;
      m.cine = null; m.done = false; m.special = 0;
      G.hitstop = 0;
      G.fx = [];
      b.hp = Math.max(1, Math.ceil(b.max * ACTS[i].hp));
      resetPlayer(G.player, 160);
      newAct(i);
    }

    const ctx = {
      G, rng, emit, W, GROUND, ACTS, clamp, lerp,
      sfx, quake, stop, burst, say, bubble, hint, like, hurt, smack, floorHp, swingBox, struck, touching, inside,
      setState, advance, transition, finishBoss, resetPlayer, boss,
    };
    const acts = Object.assign({}, actsA()(ctx), actsB()(ctx));
    return { update, takeHit, tick, locked, lockedStep, jump, chat };
  }

  Object.assign(create, { ACTS, W });
  if (typeof module !== 'undefined') module.exports = create;
  else root.SNS = create;
})(this);
