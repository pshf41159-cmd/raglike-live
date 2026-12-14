/* 마술사 추랑이 — 손전등(마우스)으로 트릭을 잡고 깨는 싸움.
   지시서/아이디어-2026-12-14/마술사추랑이.md 기준.
   여기는 공통 판정과 막 전환. 개막~5막은 magician-acts.js, 2페이즈와 마지막은 magician-p2.js. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && typeof require === 'function';
  const actsA = () => node ? require('./magician-acts.js') : root.MAGICIAN_ACTS;
  const actsB = () => node ? require('./magician-p2.js') : root.MAGICIAN_P2;

  const W = 640, LIGHT = 58;
  const ACTS = [
    { id: 'hat', name: '개막 · 모자에서 나오기', hp: 1, floor: 1, locked: true, manual: true },
    { id: 'portal', name: '1막 · 모자 통로', hp: 1, floor: 0.82 },
    { id: 'mirror', name: '2막 · 거울 미로', hp: 0.82, floor: 0.66 },
    { id: 'gaze', name: '3막 · 시선 돌리기', hp: 0.66, floor: 0.5 },
    { id: 'tank', name: '4막 · 탈출 수조', hp: 0.5, floor: 0.33 },
    { id: 'saw', name: '5막 · 톱', hp: 0.33, floor: 0 },
    { id: 'magic', name: '2페이즈 · 진짜 마술', hp: 1, floor: 0.4, p2: true },
    { id: 'cape', name: '마지막 · 망토', hp: 0.4, floor: 0, p2: true, manual: true },
  ];

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, q) => a + (b - a) * q;
  const NO_MOUSE = { x: 320, y: 180, down: false, click: false, wheel: 0 };

  function create(api) {
    const { G, rng, emit, hurtPlayer, damageFoe, updatePlayer, NO_INPUT, GROUND } = api;
    const boss = () => G.foes.find((f) => f.kind === 'magician' && f.hp > 0);
    const sfx = (fx, n) => emit('magician', { fx, n: n || 0 });
    const quake = (n) => { G.quake = Math.max(G.quake || 0, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop || 0, n); };

    function burst(x, y, r, color) { G.fx.push({ type: 'burst', x, y, r, color: color || '#ffe477', life: 18, t: 18, spokes: 12 }); }
    function say(text, t, color) { G.mg.line = { text, t: t || 120, color: color || '#ffeeb8' }; }
    function bubble(x, y, text, t) { G.mg.bubbles.push({ x, y, text, t: t || 70 }); }
    function hint(text) { G.mg.hint = text; }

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
      if (p.plunge) return { x: p.x - 30, y: p.y - 34, w: 60, h: 56, key: 'plunge' + G.mg.plungeId };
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
    const lit = (o, r) => Math.hypot(G.mg.mouse.x - o.x, G.mg.mouse.y - o.y) < (r || LIGHT);

    const floorHp = (b) => Math.max(1, Math.ceil(b.max * ACTS[G.mg.act].floor));

    // 트릭이 깨졌을 때의 피해. 정해진 만큼 깎습니다.
    function smack(ratio) {
      const m = G.mg, b = boss();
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

    function newAct(i) {
      const m = G.mg, b = boss(), p = G.player;
      Object.assign(m, {
        act: i, actT: 0, st: 0, state: 'start', d: {}, line: null, bubbles: [], hint: null,
        open: false, factor: 0.3, dark: 0.4, hush: false, barGone: false, missing: 0,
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

    function setState(state) { const m = G.mg; m.state = state; m.st = 0; }

    function advance() {
      const m = G.mg, b = boss();
      if (!b || m.cine) return;
      if (ACTS[m.act].id === 'saw') { transition('vanish'); return; }
      b.hp = Math.min(b.hp, floorHp(b));
      sfx('snap');
      newAct(m.act + 1);
    }

    function transition(name) {
      const m = G.mg, b = boss();
      clearStage();
      Object.assign(m, { line: null, bubbles: [], hint: null, open: false });
      m.cine = { name, t: 0 };
      b.forcePose = null;
      b.forceHide = false;
      b.sq = 0;
    }

    function cineStep(b) {
      const m = G.mg, p = G.player, t = ++m.cine.t;
      if (m.cine.name === 'vanish') {
        b.x = 420; b.y = GROUND;
        if (t === 1) { b.forcePose = 'tell'; say('…트릭이 다 들켰어.', 70); }
        if (t === 70) { b.forcePose = 'snap'; sfx('snap'); }
        if (t === 80) { m.d.gone = true; sfx('vanish'); quake(14); }
        if (t === 130) say('…어? 됐네?', 100, '#ffffff');
        if (t >= 240) {
          m.cine = null;
          b.hp = b.max;
          b.p2 = true;
          resetPlayer(p, 160);
          newAct(6);
        }
      } else if (m.cine.name === 'ending') {
        acts.cape.ending(b, m.d, t);
      }
    }

    function finishBoss(b) {
      const m = G.mg, p = G.player;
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
      if (b.hp <= 0) G.mg = null;
    }

    function init(b) {
      G.mg = {
        t: 0, act: 0, actT: 0, st: 0, state: 'start', d: {}, cine: null, special: 0, done: false,
        line: null, bubbles: [], hint: null, open: false, factor: 0.3, mouse: NO_MOUSE, plungeId: 0, wasPlunge: false,
        prev: {}, pressed: {}, dark: 0.4, hush: false, barGone: false, missing: 0,
      };
      G.voted = true;   // 중간 투표는 이 보스전의 규칙과 겹쳐 끕니다.
      resetPlayer(G.player, 160);
      newAct(0);
    }

    function update(b) {
      if (b.state === 'down' || b.hp <= 0) { if (b.t > 0) b.t--; return; }
      if (!G.mg) init(b);
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      b.stun = b.poise = 0;
      b.vx = b.vy = 0;
    }

    function takeHit(b, dmg) {
      if (!G.mg) init(b);
      const m = G.mg;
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
      for (const k of ['down', 'attack']) {
        m.pressed[k] = (!!inp[k] && !m.prev[k]) || !!(inp.taps && inp.taps.has(k));
        m.prev[k] = !!inp[k];
      }
      if (!!p.plunge && !m.wasPlunge) m.plungeId++;
      m.wasPlunge = !!p.plunge;
      if (m.line && --m.line.t <= 0) m.line = null;
      for (const o of m.bubbles) o.t--;
      m.bubbles = m.bubbles.filter((o) => o.t > 0);
    }

    function step(b, input) {
      const m = G.mg, id = ACTS[m.act].id;
      m.actT++; m.st++;
      acts[id].step(b, m.d, input);
      if (G.mg !== m || m.cine || ACTS[m.act].id !== id) return;
      if (!ACTS[m.act].manual && b.hp <= floorHp(b)) {
        m.d.clearT = (m.d.clearT || 0) + 1;
        m.open = false;
        if (m.d.clearT > 45) advance();
      }
    }

    function tick(input) {
      const m = G.mg, b = boss();
      if (!m) return;
      if (!b) { G.mg = null; return; }
      if (m.cine || ACTS[m.act].locked) return;
      timers(m, input);
      step(b, input || NO_INPUT);
    }

    function locked() {
      const m = G.mg;
      return !!(m && boss() && (m.cine || ACTS[m.act].locked));
    }

    function lockedStep(input) {
      const m = G.mg, b = boss();
      if (!m || !b) return;
      const inp = input || NO_INPUT;
      timers(m, inp);
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      updatePlayer(NO_INPUT);
      if (G.state !== 'play' || G.mg !== m) return;
      if (m.cine) cineStep(b);
      else { m.st++; acts[ACTS[m.act].id].step(b, m.d, inp); }
    }

    function jump(i) {
      const b = boss();
      if (!b || !Number.isInteger(i) || !ACTS[i]) return;
      if (!G.mg) init(b);
      const m = G.mg;
      m.cine = null; m.done = false; m.special = 0;
      G.hitstop = 0;
      G.fx = [];
      b.hp = Math.max(1, Math.ceil(b.max * ACTS[i].hp));
      resetPlayer(G.player, 160);
      newAct(i);
    }

    const ctx = {
      G, rng, emit, W, LIGHT, GROUND, ACTS, clamp, lerp,
      sfx, quake, stop, burst, say, bubble, hint, hurt, smack, floorHp, swingBox, struck, touching, inside, lit,
      setState, advance, transition, finishBoss, resetPlayer, boss,
    };
    const acts = Object.assign({}, actsA()(ctx), actsB()(ctx));
    return { update, takeHit, tick, locked, lockedStep, jump };
  }

  Object.assign(create, { ACTS, W, LIGHT });
  if (typeof module !== 'undefined') module.exports = create;
  else root.MAGICIAN = create;
})(this);
