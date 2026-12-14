/* 와일즈 추랑이 — 라그를 사냥하러 온 현상금 사냥꾼.
   지시서/아이디어-2026-12-14/와일즈추랑이.md 기준.
   여기는 집중 모드·상처·공통 판정·막 전환. 개막~5막은 wilds-acts.js, 2페이즈와 마지막은 wilds-p2.js. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && typeof require === 'function';
  const actsA = () => node ? require('./wilds-acts.js') : root.WILDS_ACTS;
  const actsB = () => node ? require('./wilds-p2.js') : root.WILDS_P2;

  const W = 640, AIM = 34;
  const ACTS = [
    { id: 'quest', name: '개막 · 의뢰서', hp: 1, floor: 1, locked: true, manual: true },
    { id: 'charge', name: '1막 · 모아베기', hp: 1, floor: 0.82 },
    { id: 'focus', name: '2막 · 집중 대 집중', hp: 0.82, floor: 0.66 },
    { id: 'clash', name: '3막 · 상쇄', hp: 0.66, floor: 0.5 },
    { id: 'trap', name: '4막 · 덫과 섬광', hp: 0.5, floor: 0.33 },
    { id: 'meat', name: '5막 · 고기와 뚱발이', hp: 0.33, floor: 0 },
    { id: 'storm', name: '2페이즈 · 이상 기후', hp: 1, floor: 0.4, p2: true },
    { id: 'final', name: '마지막 · 있는 거 다 쓰기', hp: 0.4, floor: 0, p2: true, manual: true },
  ];
  // 부위: 세 번 치면 상처, 상처를 집중 타격하면 파괴
  const PARTS = { sword: '대검', goggles: '고글', trap: '덫 주머니', mount: '안장' };

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, q) => a + (b - a) * q;
  const NO_MOUSE = { x: 320, y: 180, down: false, click: false, wheel: 0, right: false };

  function create(api) {
    const { G, rng, emit, hurtPlayer, damageFoe, updatePlayer, NO_INPUT, GROUND } = api;
    const boss = () => G.foes.find((f) => f.kind === 'wilds' && f.hp > 0);
    const sfx = (fx, n) => emit('wilds', { fx, n: n || 0 });
    const quake = (n) => { G.quake = Math.max(G.quake || 0, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop || 0, n); };

    function burst(x, y, r, color) { G.fx.push({ type: 'burst', x, y, r, color: color || '#ffd35a', life: 18, t: 18, spokes: 14 }); }
    function say(text, t, color) { G.wx.line = { text, t: t || 120, color: color || '#fff1d6' }; }
    function bubble(x, y, text, t) { G.wx.bubbles.push({ x, y, text, t: t || 60 }); }
    function hint(text) { G.wx.hint = text; }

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
      if (p.plunge) return { x: p.x - 30, y: p.y - 34, w: 60, h: 56, key: 'plunge' + G.wx.plungeId };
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

    const floorHp = (b) => Math.max(1, Math.ceil(b.max * ACTS[G.wx.act].floor));

    function smack(ratio) {
      const m = G.wx, b = boss();
      if (!b) return 0;
      const amount = Math.min(Math.max(1, Math.round(b.max * ratio)), b.hp - floorHp(b));
      if (amount <= 0) return 0;
      const old = G.hitSrc;
      m.special = amount;
      G.hitSrc = 'ghost';
      try { damageFoe(b, 1, Math.sign(b.x - G.player.x) || 1, 0); } finally { m.special = 0; G.hitSrc = old; }
      quake(10);
      stop(4);
      return amount;
    }

    // 장비 타격. part는 {name, x, y, r}. 상처가 난 뒤 집중 모드로 조준해 치면 파괴.
    function hitPart(part) {
      const m = G.wx;
      if (!struck(part)) return false;
      if (m.broken[part.name]) { sfx('hit'); return true; }   // 이미 부순 자리도 때릴 수는 있음
      const aimed = m.focus && Math.hypot(m.mouse.x - part.x, m.mouse.y - part.y) < AIM + part.r;
      m.wound[part.name] = (m.wound[part.name] || 0) + 1;
      sfx('hit'); burst(part.x, part.y, 34, '#fff');
      if (m.wound[part.name] === 3) { bubble(part.x, part.y - 26, '상처!', 60); sfx('wound'); }
      else if (m.wound[part.name] > 3 && aimed) {
        m.broken[part.name] = true; sfx('break'); quake(24); stop(10); burst(part.x, part.y, 110, '#ff9db5');
        say(PARTS[part.name] + ' 파괴! ' + (part.name === 'goggles' ? '어? 그거 내 기술인데?' : '그건 안 부서지는 건데?!'), 120, '#ff9db5');
        smack(0.07);
        return 'break';
      }
      return true;
    }

    function newAct(i) {
      const m = G.wx, b = boss(), p = G.player;
      Object.assign(m, {
        act: i, actT: 0, st: 0, state: 'start', d: {}, line: null, bubbles: [], hint: null,
        open: false, factor: 0.3, hush: false, song: null, barGone: false, zoom: 1, confuse: 0, part: null, shake: 0,
      });
      clearStage();
      Object.assign(b, {
        x: 500, y: GROUND, vx: 0, vy: 0, rot: 0, dir: -1, state: 'rest', sq: 0,
        forcePose: null, forceHide: false, stun: 0, hurt: 0, flash: 0, p2: !!ACTS[i].p2,
      });
      if (ACTS[i].p2) m.song = 'hunt2';
      p.hidden = false;
      p.invuln = Math.max(p.invuln, 60);
      acts[ACTS[i].id].enter(b, m.d);
    }

    function setState(state) { const m = G.wx; m.state = state; m.st = 0; }

    function advance() {
      const m = G.wx, b = boss();
      if (!b || m.cine) return;
      if (ACTS[m.act].id === 'meat') { transition('weather'); return; }
      b.hp = Math.min(b.hp, floorHp(b));
      sfx('next');
      newAct(m.act + 1);
    }

    function transition(name) {
      const m = G.wx, b = boss();
      clearStage();
      Object.assign(m, { line: null, bubbles: [], hint: null, open: false, confuse: 0, part: null, zoom: 1, song: null });
      m.cine = { name, t: 0 };
      b.forcePose = null;
      b.forceHide = false;
      b.rot = 0;
    }

    function cineStep(b) {
      const m = G.wx, p = G.player, t = ++m.cine.t;
      if (m.cine.name === 'weather') {
        b.x = 420; b.y = GROUND;
        if (t === 1) { b.forcePose = 'look'; m.hush = true; say('아… 벌써 이 시간인가?', 90); }
        if (t === 70) { m.d.clouds = true; sfx('thunder'); quake(16); }
        if (t === 100) { b.forcePose = 'potion'; sfx('gulp'); }
        if (t === 170) { b.forcePose = 'cheer'; m.hush = false; m.song = 'hunt2'; sfx('unfold'); say('이번엔 니가 때릴 차례 없어.', 120, '#ff9db5'); }
        if (t >= 250) {
          m.cine = null;
          b.hp = b.max;
          b.p2 = true;
          resetPlayer(p, 160);
          newAct(6);
        }
      } else if (m.cine.name === 'ending') {
        acts.final.ending(b, m.d, t);
      }
    }

    function finishBoss(b) {
      const m = G.wx, p = G.player;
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
      if (b.hp <= 0) G.wx = null;
    }

    function init(b) {
      G.wx = {
        t: 0, act: 0, actT: 0, st: 0, state: 'start', d: {}, cine: null, special: 0, done: false,
        line: null, bubbles: [], hint: null, open: false, factor: 0.3, mouse: NO_MOUSE, plungeId: 0, wasPlunge: false,
        prev: {}, pressed: {}, focus: false, wound: {}, broken: {}, confuse: 0, hush: false, song: null, barGone: false,
        held: false, zoom: 1, zx: 320, zy: 250,
      };
      G.voted = true;   // 중간 투표는 이 보스전의 규칙과 겹쳐 끕니다.
      resetPlayer(G.player, 160);
      newAct(0);
    }

    function update(b) {
      if (b.state === 'down' || b.hp <= 0) { if (b.t > 0) b.t--; return; }
      if (!G.wx) init(b);
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      b.stun = b.poise = 0;
      b.vx = b.vy = 0;
    }

    function takeHit(b, dmg) {
      if (!G.wx) init(b);
      const m = G.wx;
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
      m.focus = !!m.mouse.right;
      for (const k of ['jump', 'attack', 'left', 'right', 'down', 'dash']) {
        m.pressed[k] = (!!inp[k] && !m.prev[k]) || !!(inp.taps && inp.taps.has(k));
        m.prev[k] = !!inp[k];
      }
      if (!!p.plunge && !m.wasPlunge) m.plungeId++;
      m.wasPlunge = !!p.plunge;
      if (m.confuse > 0) m.confuse--;
      if (m.line && --m.line.t <= 0) m.line = null;
      for (const o of m.bubbles) o.t--;
      m.bubbles = m.bubbles.filter((o) => o.t > 0);
    }

    function step(b, input) {
      const m = G.wx, id = ACTS[m.act].id;
      // 집중 모드: 추랑이의 시간만 느려집니다
      if (m.focus && m.t % 2) return;
      m.actT++; m.st++;
      acts[id].step(b, m.d, input);
      if (G.wx !== m || m.cine || ACTS[m.act].id !== id) return;
      if (!ACTS[m.act].manual && b.hp <= floorHp(b)) {
        m.d.clearT = (m.d.clearT || 0) + 1;
        m.open = false;
        if (m.d.clearT > 45) advance();
      }
    }

    function tick(input) {
      const m = G.wx, b = boss();
      if (!m) return;
      if (!b) { G.wx = null; return; }
      if (m.cine || ACTS[m.act].locked) return;
      timers(m, input);
      step(b, input || NO_INPUT);
    }

    function locked() {
      const m = G.wx;
      return !!(m && boss() && (m.cine || ACTS[m.act].locked));
    }

    function lockedStep(input) {
      const m = G.wx, b = boss();
      if (!m || !b) return;
      const inp = input || NO_INPUT;
      timers(m, inp);
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      updatePlayer(NO_INPUT);
      if (G.state !== 'play' || G.wx !== m) return;
      if (m.cine) cineStep(b);
      else { m.st++; acts[ACTS[m.act].id].step(b, m.d, inp); }
    }

    // 섬광을 맞으면 좌우가 뒤집힙니다.
    function filter(input) {
      const m = G.wx;
      return m && m.confuse > 0 ? Object.assign({}, input, { left: input.right, right: input.left }) : input;
    }

    function jump(i) {
      const b = boss();
      if (!b || !Number.isInteger(i) || !ACTS[i]) return;
      if (!G.wx) init(b);
      const m = G.wx;
      m.cine = null; m.done = false; m.special = 0;
      G.hitstop = 0;
      G.fx = [];
      b.hp = Math.max(1, Math.ceil(b.max * ACTS[i].hp));
      resetPlayer(G.player, 160);
      newAct(i);
    }

    const ctx = {
      G, rng, emit, W, AIM, GROUND, ACTS, clamp, lerp,
      sfx, quake, stop, burst, say, bubble, hint, hurt, smack, hitPart, floorHp, swingBox, struck, touching, inside,
      setState, advance, transition, finishBoss, resetPlayer, boss,
    };
    const acts = Object.assign({}, actsA()(ctx), actsB()(ctx));
    return { update, takeHit, tick, locked, lockedStep, jump, filter };
  }

  Object.assign(create, { ACTS, W, AIM, PARTS });
  if (typeof module !== 'undefined') module.exports = create;
  else root.WILDS = create;
})(this);
