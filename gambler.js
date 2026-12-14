/* 겜블러 추랑이 — 체력은 칩. 상대 칩을 전부 털면 끝.
   지시서/아이디어-2026-12-14/겜블러추랑이.md 기준.
   여기는 공통 판정과 막 전환. 개막~3막은 gambler-acts.js, 2페이즈와 마지막은 gambler-p2.js. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && typeof require === 'function';
  const actsA = () => node ? require('./gambler-acts.js') : root.GAMBLER_ACTS;
  const actsB = () => node ? require('./gambler-p2.js') : root.GAMBLER_P2;

  const W = 640;
  // hp: 그 막이 시작될 때 남은 칩 비율, floor: 그 막에서 털 수 있는 바닥. manual: 막이 스스로 끝냄.
  const ACTS = [
    { id: 'coin', name: '개막 · 동전', hp: 1, floor: 1, locked: true, manual: true },
    { id: 'cards', name: '1막 · 버릇 읽기', hp: 1, floor: 0.66 },
    { id: 'dice', name: '2막 · 주사위 거짓말', hp: 0.66, floor: 0.33 },
    { id: 'slot', name: '3막 · 슬롯머신 배', hp: 0.33, floor: 0 },
    { id: 'double', name: '2페이즈 · 더블 오어 낫싱', hp: 1, floor: 0.66, p2: true },
    { id: 'habit', name: '2페이즈 · 손버릇 예측', hp: 0.66, floor: 0.33, p2: true },
    { id: 'last', name: '마지막 · 마지막 룰렛', hp: 0.33, floor: 0, p2: true, manual: true },
  ];

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, q) => a + (b - a) * q;
  const NO_MOUSE = { x: 320, y: 180, down: false, click: false, wheel: 0 };

  function create(api) {
    const { G, rng, emit, hurtPlayer, damageFoe, updatePlayer, NO_INPUT, GROUND } = api;
    const boss = () => G.foes.find((f) => f.kind === 'gambler' && f.hp > 0);
    const sfx = (fx, n) => emit('gambler', { fx, n: n || 0 });
    const quake = (n) => { G.quake = Math.max(G.quake || 0, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop || 0, n); };

    function burst(x, y, r, color) { G.fx.push({ type: 'burst', x, y, r, color: color || '#ffdf70', life: 18, t: 18, spokes: 14 }); }
    function say(text, t, color) { G.gm.line = { text, t: t || 120, color: color || '#fff1b5' }; }
    function bubble(x, y, text, t) { G.gm.bubbles.push({ x, y, text, t: t || 70 }); }
    function hint(text) { G.gm.hint = text; }

    // 맞은 쪽에서 칩이 우수수 날아갑니다.
    function spill(x, y, n) {
      const m = G.gm;
      for (let i = 0; i < n && m.spill.length < 80; i++) m.spill.push({ x, y, vx: (rng() - 0.5) * 7, vy: -3 - rng() * 5, c: Math.floor(rng() * 3), t: 0 });
    }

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

    // 자리에 앉아 승부를 고르는 동안
    function pin(x) {
      const p = G.player;
      Object.assign(p, { x, y: GROUND, vx: 0, vy: 0, onGround: true, dash: 0, plunge: false, facing: 1 });
    }

    const hurt = (dmg, fromX) => hurtPlayer(dmg, fromX === undefined ? G.player.x : fromX);

    // 망치가 지금 닿는 칸. 한 번 휘두름은 대상마다 한 번만 셉니다.
    function swingBox() {
      const p = G.player, a = p.attack;
      if (p.plunge) return { x: p.x - 30, y: p.y - 34, w: 60, h: 56, key: 'plunge' + G.gm.plungeId };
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

    const floorHp = (b) => Math.max(1, Math.ceil(b.max * ACTS[G.gm.act].floor));

    // 도박에서 따낸 피해. 유물 배율이나 2페이즈 6배와 상관없이 정해진 만큼 털어 냅니다.
    function smack(ratio) {
      const m = G.gm, b = boss();
      if (!b) return 0;
      const amount = Math.min(Math.max(1, Math.round(b.max * ratio)), b.hp - floorHp(b));
      if (amount <= 0) return 0;
      const old = G.hitSrc;
      m.special = amount;
      G.hitSrc = 'ghost';
      try { damageFoe(b, 1, Math.sign(b.x - G.player.x) || 1, 0); } finally { m.special = 0; G.hitSrc = old; }
      spill(b.x, b.y - 40, Math.min(24, 6 + Math.round(ratio * 150)));
      quake(10);
      stop(4);
      sfx('spill');
      return amount;
    }

    // 떨어지는 카드. 그림자가 먼저 보이고 그 자리에 꽂힙니다.
    function dropCard(x, delay, dmg) {
      G.gm.rain.push({ x: clamp(x, 24, W - 24), y: -30, wait: delay || 28, dmg: dmg || 10, stuck: 0 });
    }
    function rainStep() {
      const m = G.gm;
      for (const c of m.rain) {
        if (c.wait > 0) { c.wait--; continue; }
        if (c.stuck) { c.stuck--; continue; }
        c.y += 9;
        if (!c.hit && touching(c.x, c.y, 10)) { c.hit = true; hurt(c.dmg, c.x); }
        if (c.y >= GROUND - 14) { c.y = GROUND - 14; c.stuck = 20; c.done = true; sfx('cardflip'); }
      }
      m.rain = m.rain.filter((c) => !c.done || c.stuck > 0);
    }

    function newAct(i) {
      const m = G.gm, b = boss(), p = G.player;
      Object.assign(m, {
        act: i, actT: 0, st: 0, state: 'start', d: {}, line: null, bubbles: [], hint: null,
        open: false, factor: 0.3, micWanted: false, dragging: false, rain: [],
      });
      clearStage();
      Object.assign(b, {
        x: 500, y: GROUND, vx: 0, vy: 0, rot: 0, dir: -1, state: 'rest',
        forcePose: null, forceHide: false, stun: 0, hurt: 0, flash: 0, p2: !!ACTS[i].p2,
      });
      p.hidden = false;
      p.invuln = Math.max(p.invuln, 60);
      acts[ACTS[i].id].enter(b, m.d);
    }

    function setState(state) { const m = G.gm; m.state = state; m.st = 0; }

    function advance() {
      const m = G.gm, b = boss();
      if (!b || m.cine) return;
      if (ACTS[m.act].id === 'slot') { transition('flip'); return; }
      b.hp = Math.min(b.hp, floorHp(b));
      sfx('coins');
      newAct(m.act + 1);
    }

    function transition(name) {
      const m = G.gm, b = boss();
      clearStage();
      Object.assign(m, { line: null, bubbles: [], hint: null, open: false, micWanted: false, dragging: false, rain: [] });
      m.cine = { name, t: 0 };
      b.forcePose = null;
    }

    function cineStep(b) {
      const m = G.gm, p = G.player, t = ++m.cine.t;
      if (m.cine.name === 'flip') {
        b.x = 420; b.y = GROUND;
        if (t === 1) { b.forcePose = 'down'; say('내, 내 칩이… 바닥?', 70); sfx('slip'); }
        if (t === 80) { b.forcePose = 'tell'; quake(20); sfx('slam'); spill(b.x, b.y - 30, 30); say('두 배! 전부 두 배!', 120, '#ff9db5'); }
        if (t === 130) sfx('marble');
        if (t >= 210) {
          m.cine = null;
          b.hp = b.max;
          b.p2 = true;
          resetPlayer(p, 160);
          newAct(4);
        }
      } else if (m.cine.name === 'ending') {
        acts.last.ending(b, m.d, t);
      }
    }

    function finishBoss(b) {
      const m = G.gm, p = G.player;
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
      if (b.hp <= 0) G.gm = null;
    }

    function init(b) {
      G.gm = {
        t: 0, act: 0, actT: 0, st: 0, state: 'start', d: {}, cine: null, special: 0, done: false,
        line: null, bubbles: [], hint: null, open: false, factor: 0.3, micWanted: false, voice: 0,
        dragging: false, mouse: NO_MOUSE, plungeId: 0, wasPlunge: false, spill: [], rain: [],
        lastHp: G.player.hp, prev: {}, pressed: {},
      };
      G.voted = true;   // 중간 투표는 이 보스전의 규칙과 겹쳐 끕니다.
      resetPlayer(G.player, 160);
      newAct(0);
    }

    function update(b) {
      if (b.state === 'down' || b.hp <= 0) { if (b.t > 0) b.t--; return; }
      if (!G.gm) init(b);
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      b.stun = b.poise = 0;
      b.vx = b.vy = 0;
    }

    function takeHit(b, dmg) {
      if (!G.gm) init(b);
      const m = G.gm;
      if (m.done) return b.hp;
      if (m.special) return m.special;
      if (m.cine || !m.open) return 0;
      const amount = Math.max(1, Math.ceil(dmg * m.factor / (b.p2 ? 6 : 1)));
      const real = Math.max(0, Math.min(amount, b.hp - floorHp(b)));
      if (real > 0) spill(b.x, b.y - 40, 3);
      return real;
    }

    function timers(m, input) {
      const inp = input || NO_INPUT, p = G.player;
      m.t++; m.actT++; m.st++;
      m.mouse = inp.mouse || NO_MOUSE;
      m.voice = inp.voice || 0;
      for (const k of ['left', 'right', 'jump', 'attack', 'skill', 'space']) {
        m.pressed[k] = (!!inp[k] && !m.prev[k]) || !!(inp.taps && inp.taps.has(k));
        m.prev[k] = !!inp[k];
      }
      if (!!p.plunge && !m.wasPlunge) m.plungeId++;
      m.wasPlunge = !!p.plunge;
      if (p.hp < m.lastHp) spill(p.x, p.y - 30, Math.min(14, 2 + Math.round((m.lastHp - p.hp) / 2)));
      m.lastHp = p.hp;
      for (const c of m.spill) { c.t++; c.x += c.vx; c.y += c.vy; c.vy += 0.34; if (c.y > GROUND - 3) { c.y = GROUND - 3; c.vy *= -0.3; c.vx *= 0.6; } }
      m.spill = m.spill.filter((c) => c.t < 60);
      if (m.line && --m.line.t <= 0) m.line = null;
      for (const o of m.bubbles) o.t--;
      m.bubbles = m.bubbles.filter((o) => o.t > 0);
    }

    function step(b, input) {
      const m = G.gm, id = ACTS[m.act].id;
      rainStep();
      acts[id].step(b, m.d, input);
      if (G.gm !== m || m.cine || ACTS[m.act].id !== id) return;
      if (!ACTS[m.act].manual && b.hp <= floorHp(b)) {
        m.d.clearT = (m.d.clearT || 0) + 1;
        m.open = false; m.micWanted = false; m.rain = [];
        if (m.d.clearT > 45) advance();
      }
    }

    function tick(input) {
      const m = G.gm, b = boss();
      if (!m) return;
      if (!b) { G.gm = null; return; }
      if (m.cine || ACTS[m.act].locked) return;
      timers(m, input);
      step(b, input || NO_INPUT);
    }

    function locked() {
      const m = G.gm;
      return !!(m && boss() && (m.cine || ACTS[m.act].locked));
    }

    function lockedStep(input) {
      const m = G.gm, b = boss();
      if (!m || !b) return;
      const inp = input || NO_INPUT;
      timers(m, inp);
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      G.shots = []; G.zones = []; G.waves = [];
      updatePlayer(NO_INPUT);
      if (G.state !== 'play' || G.gm !== m) return;
      if (m.cine) cineStep(b);
      else step(b, inp);
    }

    function jump(i) {
      const b = boss();
      if (!b || !Number.isInteger(i) || !ACTS[i]) return;
      if (!G.gm) init(b);
      const m = G.gm;
      m.cine = null; m.done = false; m.special = 0; m.spill = [];
      G.hitstop = 0;
      G.fx = [];
      b.hp = Math.max(1, Math.ceil(b.max * ACTS[i].hp));
      resetPlayer(G.player, 160);
      m.lastHp = G.player.hp;
      newAct(i);
    }

    const ctx = {
      G, rng, emit, W, GROUND, ACTS, clamp, lerp,
      sfx, quake, stop, burst, say, bubble, hint, hurt, smack, spill, floorHp, swingBox, struck, touching, inside,
      setState, advance, transition, finishBoss, resetPlayer, pin, dropCard, boss,
    };
    const acts = Object.assign({}, actsA()(ctx), actsB()(ctx));
    return { update, takeHit, tick, locked, lockedStep, jump };
  }

  Object.assign(create, { ACTS, W });
  if (typeof module !== 'undefined') module.exports = create;
  else root.GAMBLER = create;
})(this);
