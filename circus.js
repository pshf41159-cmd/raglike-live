/* 서커스 추랑이 — 환호성에 중독된 곡예사 단장.
   지시서/서커스-원안3.md 기준.
   공통 판정, 막 전환, 처치를 담당합니다.
   개막·1막·창밖·2막·3막은 circus-acts.js, 2페이즈와 마지막은 circus-p2.js. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && typeof require === 'function';
  const actsA = () => node ? require('./circus-acts.js') : root.CIRCUS_ACTS;
  const actsB = () => node ? require('./circus-p2.js') : root.CIRCUS_P2;

  const W = 640;
  // p2: 2페이즈 체력바, hp: 그 막이 시작될 때 남은 비율, floor: 그 막에서 깎을 수 있는 바닥
  const ACTS = [
    { id: 'intro', name: '개막 · 광대 행진', hp: 1, floor: 1, locked: true },
    { id: 'cups', name: '1막 · 사기 야바위', hp: 1, floor: 0.66 },
    { id: 'window', name: '1막 끝 · 창밖 도주', hp: 0.66, floor: 0.66, locked: true },
    { id: 'eyes', name: '2막 · 시선 돌리기', hp: 0.66, floor: 0.33 },
    { id: 'cannon', name: '3막 · 인간 대포', hp: 0.33, floor: 0, locked: true },
    { id: 'rope', name: '2페이즈 · 외줄 결투', hp: 1, floor: 0.5, p2: true, locked: true },
    { id: 'globe', name: '2페이즈 · 죽음의 구체', hp: 0.5, floor: 0.06, p2: true },
    { id: 'final', name: '마지막 · 네가 단장', hp: 0.06, floor: 0, p2: true, locked: true },
  ];

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, q) => a + (b - a) * q;
  const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
  const NO_MOUSE = { x: 320, y: 180, down: false, click: false, up: false };

  function create(api) {
    const { G, rng, emit, hurtPlayer, damageFoe, updatePlayer, NO_INPUT, GROUND } = api;
    const boss = () => G.foes.find((f) => f.kind === 'circus' && f.hp > 0);
    const sfx = (fx, n, pan) => emit('circus', { fx, n: n || 0, pan: pan || 0 });
    const quake = (n) => { G.quake = Math.max(G.quake || 0, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop || 0, n); };

    function burst(x, y, r, color) {
      G.fx.push({ type: 'burst', x, y, r, color: color || '#ffdf70', life: 18, t: 18, spokes: 14 });
    }
    function say(text, t, color) { G.cx.line = { text, t: t || 120, color: color || '#fff1b5' }; }
    function bubble(x, y, text, t, color) { G.cx.bubbles.push({ x, y, text, t: t || 70, color: color || '#fff' }); }
    function hint(text) { G.cx.hint = text; }

    function clearStage() {
      G.shots = [];
      G.waves = [];
      G.zones = [];
      G.fields = [];
      G.layout = { width: W, plats: [], pads: [] };
    }

    function resetPlayer(p, x) {
      Object.assign(p, {
        x, y: GROUND, vx: 0, vy: 0, onGround: true,
        attack: null, cast: null, plunge: false, dash: 0,
        attackBuf: 0, jumpBuf: 0, padT: 0, drop: 0,
        jumps: 0, hurtPose: 0, hidden: false, combo: 0,
        facing: x < 320 ? 1 : -1,
      });
    }

    // 라그에게 주는 피해. 잠깐 무적이면 무시됩니다.
    function hurt(dmg, fromX) {
      const p = G.player, x = p.x, y = p.y;
      if (!hurtPlayer(dmg, fromX === undefined ? p.x : fromX)) return false;
      if (G.cx && ACTS[G.cx.act].locked) { p.x = x; p.y = y; p.vx = p.vy = 0; }
      return true;
    }

    const floorHp = (b) => Math.max(1, Math.ceil(b.max * ACTS[G.cx.act].floor));

    // 장치를 역이용한 피해. 유물 배율이나 2페이즈 6배와 상관없이 정해진 만큼 깎습니다.
    function smack(ratio) {
      const m = G.cx, b = boss();
      if (!b) return;
      const amount = Math.min(Math.round(b.max * ratio), b.hp - floorHp(b));
      if (amount <= 0) return;
      const old = G.hitSrc;
      m.special = amount;
      G.hitSrc = 'ghost';
      try { damageFoe(b, 1, Math.sign(b.x - G.player.x) || 1, 0); } finally {
        m.special = 0;
        G.hitSrc = old;
      }
      quake(10);
      stop(5);
    }

    function newAct(i) {
      const m = G.cx, b = boss(), p = G.player;
      Object.assign(m, {
        act: i, actT: 0, st: 0, state: 'start', d: {}, line: null, bubbles: [], hint: null,
        open: false, hidden: false, rope: false, globe: false,
        song: ACTS[i].p2 ? 'circus2' : 'circus',
        hush: false, dim: 0,
        theme: ACTS[i].p2 ? (i === 5 ? 'high' : i === 6 ? 'globe' : 'night') : 'tent',
      });
      clearStage();
      Object.assign(b, {
        x: 470, y: GROUND, vx: 0, vy: 0, rot: 0, dir: -1, state: 'rest',
        forcePose: null, forceHide: false, stun: 0, hurt: 0, flash: 0, p2: !!ACTS[i].p2,
      });
      p.hidden = false;
      p.invuln = Math.max(p.invuln, 40);
      acts[ACTS[i].id].enter(b, m.d);
      b.forceHide = m.hidden;
    }

    function setState(state) { const m = G.cx; m.state = state; m.st = 0; }

    // 다음 막으로. 체력은 그 막의 바닥까지 깎아 둡니다.
    function advance() {
      const m = G.cx, b = boss();
      if (!b) return;
      if (m.act === 4) { transition('netcut'); return; }
      if (m.act === 5) { transition('fall'); return; }
      b.hp = Math.min(b.hp, floorHp(b));
      newAct(m.act + 1);
    }

    function transition(name) {
      const m = G.cx, b = boss();
      clearStage();
      m.line = null;
      m.bubbles = [];
      m.hint = null;
      m.cine = { name, t: 0 };
      b.forceHide = false;
      m.hidden = false;
    }

    function cineStep(b, input) {
      const m = G.cx, p = G.player, t = ++m.cine.t;
      if (m.cine.name === 'netcut') {
        // 안전망을 직접 자르면 행진곡이 뚝 끊기고 재난 행진곡이 흐른다.
        b.x = 420;
        b.y = GROUND;
        if (t === 1) { say('진짜 공연은 안전망이 없어야지!', 150); b.forcePose = 'cheer'; }
        if (t === 70) { b.forcePose = 'kick'; m.hush = true; m.netCut = true; sfx('netcut'); quake(14); }
        if (t === 100) sfx('murmur');
        if (t === 130) { m.hush = false; m.song = 'circus2'; b.forcePose = 'balance'; }
        if (t === 150) bubble(320, 316, '웅성웅성…', 100, '#c9c2e8');
        if (t > 170) { const q = clamp((t - 170) / 40, 0, 1); m.dim = q; }
        if (t >= 210) {
          m.cine = null;
          b.hp = b.max;
          b.p2 = true;
          resetPlayer(p, 250);
          newAct(5);
        }
      } else if (m.cine.name === 'fall') {
        // 둘이 철망 구체 속으로 떨어진다.
        if (t === 1) { sfx('snap'); sfx('wail'); b.forcePose = 'fall'; say('어어어?!', 90); }
        b.y += t * 0.18;
        b.rot += 0.12;
        p.y = Math.min(420, p.y + t * 0.18);
        m.dim = clamp(t / 60, 0, 1);
        if (t >= 75) {
          m.cine = null;
          b.hp = Math.min(b.hp, Math.ceil(b.max * 0.5));
          resetPlayer(p, 250);
          newAct(6);
        }
      } else if (m.cine.name === 'ending') {
        acts.final.ending(b, m.d, t);
      }
    }

    // 마지막 도장이 충분히 보인 뒤 한 번만 호출합니다.
    function finishBoss(b) {
      const m = G.cx, p = G.player;
      if (!m || m.done) return;
      m.done = true;
      b.forceHide = true;
      b.forcePose = null;
      b.rot = 0;
      resetPlayer(p, 320);
      p.invuln = Math.max(p.invuln, 120);
      clearStage();
      const old = G.hitSrc, n = G.fx.length;
      G.hitSrc = 'ghost';
      try { damageFoe(b, 1e9, 1, 0); } finally { G.hitSrc = old; }
      G.fx = G.fx.filter((e, i) => i < n || e.type !== 'num');   // 처치 숫자는 띄우지 않습니다
      if (b.hp <= 0) G.cx = null;
    }

    function init(b) {
      G.cx = {
        t: 0, act: 0, actT: 0, st: 0, state: 'start', d: {}, cine: null,
        special: 0, done: false, hidden: false, song: 'circus', hush: false, theme: 'tent',
        line: null, bubbles: [], hint: null, marks: [], dim: 0, open: false, netCut: false,
        mouse: NO_MOUSE, voice: 0, micWanted: false, scale: b.scale,
      };
      G.voted = true;   // 중간 투표는 이 보스전의 규칙과 겹쳐 끕니다.
      resetPlayer(G.player, 180);
      newAct(0);
    }

    function update(b) {
      if (b.state === 'down' || b.hp <= 0) {
        if (b.t > 0) b.t--;
        return;
      }
      if (!G.cx) init(b);
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      b.stun = b.poise = 0;
      b.vx = b.vy = 0;
      b.forceHide = G.cx.hidden;
    }

    function takeHit(b, dmg) {
      if (!G.cx) init(b);
      const m = G.cx;
      if (m.done) return b.hp;
      if (m.special) return m.special;
      if (m.cine || m.hidden || !m.open) return 0;
      // 빈틈일 때의 평타. sim.js가 먼저 곱한 2페이즈 6배는 되돌립니다.
      const amount = Math.max(1, Math.ceil(dmg / (b.p2 ? 6 : 1)));
      return Math.max(0, Math.min(amount, b.hp - floorHp(b)));
    }

    function timers(m, input) {
      m.t++;
      m.actT++;
      m.st++;
      m.mouse = input && input.mouse ? input.mouse : NO_MOUSE;
      m.voice = input && input.voice ? input.voice : 0;
      if (m.line && --m.line.t <= 0) m.line = null;
      for (const o of m.bubbles) o.t--;
      m.bubbles = m.bubbles.filter((o) => o.t > 0);
      for (const o of m.marks) o.t--;
      m.marks = m.marks.filter((o) => o.t > 0);
    }

    function step(b, input) {
      const m = G.cx;
      acts[ACTS[m.act].id].step(b, m.d, input);
      if (G.cx === m) b.forceHide = m.hidden;
    }

    function tick(input) {
      const m = G.cx, b = boss();
      if (!m) return;
      if (!b) {
        G.player.hidden = false;
        G.cx = null;
        return;
      }
      if (m.cine || ACTS[m.act].locked) return;
      timers(m, input);
      step(b, input || NO_INPUT);
    }

    function locked() {
      const m = G.cx;
      return !!(m && boss() && (m.cine || ACTS[m.act].locked));
    }

    function lockedStep(input) {
      const m = G.cx, b = boss();
      if (!m || !b) return;
      const inp = input || NO_INPUT;
      timers(m, inp);
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      G.shots = [];
      G.zones = [];
      G.waves = [];
      updatePlayer(NO_INPUT);   // 무적 시간과 자세만 흘려 보냅니다. 위치는 막이 정합니다.
      if (G.state !== 'play' || G.cx !== m) return;
      if (m.cine) cineStep(b, inp);
      else step(b, inp);
      if (G.cx === m) b.forceHide = m.hidden;
    }

    function jump(i) {
      const b = boss();
      if (!b || !Number.isInteger(i) || !ACTS[i]) return;
      if (!G.cx) init(b);
      const m = G.cx;
      m.cine = null;
      m.done = false;
      m.special = 0;
      m.marks = [];
      m.netCut = i >= 5;
      G.hitstop = 0;
      G.fx = [];
      b.hp = Math.max(1, Math.ceil(b.max * ACTS[i].hp));
      resetPlayer(G.player, 200);
      newAct(i);
    }

    const ctx = {
      G, rng, emit, W, GROUND, NO_INPUT, clamp, lerp, dist,
      sfx, quake, stop, burst, say, bubble, hint, hurt, smack, floorHp,
      setState, advance, transition, finishBoss, resetPlayer, boss,
    };
    const acts = Object.assign({}, actsA()(ctx), actsB()(ctx));
    return { update, takeHit, tick, locked, lockedStep, jump };
  }

  Object.assign(create, { ACTS, W });
  if (typeof module !== 'undefined') module.exports = create;
  else root.CIRCUS = create;
})(this);
