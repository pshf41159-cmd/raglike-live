/* 서커스 추랑이 — 라그의 방송을 기다리다 지친 곡예단장.
   아이디어결과/서커스추랑이_새판.md 기준.
   공통 판정, 막 전환, 처치를 담당합니다.
   개막·야바위·컵·저글링은 circus-acts.js, 구체·대포·외줄·2페이즈·마지막은 circus-p2.js. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && typeof require === 'function';
  const actsA = () => node ? require('./circus-acts.js') : root.CIRCUS_ACTS;
  const actsB = () => node ? require('./circus-p2.js') : root.CIRCUS_P2;

  const W = 640;
  // hp: 그 막이 시작될 때 남은 비율, floor: 그 막에서 깎을 수 있는 바닥
  const ACTS = [
    { id: 'intro', name: '개막 · 광대 등장', hp: 1, floor: 1 },
    { id: 'cups', name: '첫 번째 · 야바위', hp: 1, floor: 0.84 },
    { id: 'drop', name: '컵 떨어뜨리기', hp: 0.84, floor: 0.68 },
    { id: 'juggle', name: '두 번째 · 저글링', hp: 0.68, floor: 0.52 },
    { id: 'globe', name: '세 번째 · 죽음의 구체', hp: 0.52, floor: 0.34 },
    { id: 'cannon', name: '네 번째 · 인간 대포알', hp: 0.34, floor: 0.17 },
    { id: 'rope', name: '다섯 번째 · 외줄타기', hp: 0.17, floor: 0 },
    { id: 'all', name: '2페이즈 · 다 해!', hp: 1, floor: 0, p2: true },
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
      if (G.cx && G.cx.lock) { p.x = x; p.y = y; p.vx = p.vy = 0; }
      return true;
    }

    // 망치(또는 내리꽂기)가 그 자리를 때렸는지. 한 번 휘두를 때 한 번만 셉니다.
    function swung(key, r) {
      const p = G.player, a = p.attack;
      const hits = (q) => q.x < r.x + r.w && q.x + q.w > r.x && q.y < r.y + r.h && q.y + q.h > r.y;
      if (p.plunge && !p.onGround && p.vy > 0 && hits({ x: p.x - 14, y: p.y - 14, w: 28, h: 20 })) {
        p.plunge = false;
        p.vy = -8.4;
        p.jumps = 0;
        return true;
      }
      if (!a || a.t < a.def.wind || a.t >= a.def.wind + a.def.active + 2 || a.hitTargets.has(key)) return false;
      const d = a.def, reach = Math.max(d.reach, 34);
      const box = d.spin ? { x: p.x - reach, y: p.y - 20 - reach, w: reach * 2, h: reach * 2 }
        : { x: p.facing > 0 ? p.x - 6 : p.x + 6 - reach, y: p.y - p.h - d.up, w: reach, h: p.h + d.up };
      if (!hits(box)) return false;
      a.hitTargets.add(key);
      return true;
    }
    // 라그 몸이 그 네모에 닿았는지
    function touch(r) {
      const p = G.player, w = p.w || 24, h = p.h || 40;
      return p.x - w / 2 < r.x + r.w && p.x + w / 2 > r.x && p.y - h < r.y + r.h && p.y > r.y;
    }

    const floorHp = (b) => Math.max(1, Math.ceil(b.max * ACTS[G.cx.act].floor));

    // 장치를 역이용한 피해. 유물 배율이나 2페이즈 6배와 상관없이 정해진 만큼 깎습니다.
    function smack(ratio) {
      const m = G.cx, b = boss();
      if (!b) return;
      quake(10);
      stop(5);
      const amount = Math.min(Math.round(b.max * ratio), b.hp - floorHp(b));
      if (amount <= 0) return;
      const old = G.hitSrc;
      m.special = amount;
      G.hitSrc = 'ghost';
      try { damageFoe(b, 1, Math.sign(b.x - G.player.x) || 1, 0); } finally {
        m.special = 0;
        G.hitSrc = old;
      }
    }

    function newAct(i) {
      const m = G.cx, b = boss(), p = G.player;
      Object.assign(m, {
        act: i, actT: 0, st: 0, state: 'start', d: {}, line: null, bubbles: [], hint: null,
        open: false, hidden: false, lock: false,
        song: ACTS[i].p2 ? 'circus2' : 'circus',
        hush: false, dim: 0,
        theme: ACTS[i].p2 ? 'night' : ACTS[i].id === 'globe' ? 'globe' : ACTS[i].id === 'rope' ? 'high' : 'tent',
      });
      clearStage();
      Object.assign(b, {
        x: 470, y: GROUND, vx: 0, vy: 0, rot: 0, sq: 0, dir: -1, state: 'rest',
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
      if (m.act === ACTS.length - 1) { transition('ending'); return; }
      b.hp = Math.min(b.hp, floorHp(b));
      if (ACTS[m.act + 1].p2) { transition('phase2'); return; }
      resetPlayer(G.player, clamp(G.player.x, 60, 580));
      newAct(m.act + 1);
    }

    function transition(name) {
      const m = G.cx, b = boss();
      clearStage();
      m.line = null;
      m.bubbles = [];
      m.hint = null;
      m.open = false;
      m.lock = true;
      m.cine = { name, t: 0, d: {} };
      b.forceHide = false;
      b.rot = 0;
      b.sq = 0;
      m.hidden = false;
      G.player.attack = null;
      G.player.plunge = false;
    }

    function cineStep(b, input) {
      const m = G.cx, p = G.player, t = ++m.cine.t;
      if (m.cine.name === 'phase2') {
        // 찌그러진 금테를 펴려다 보석을 빠뜨립니다.
        b.x = 430;
        b.y = GROUND;
        p.y = GROUND;
        if (t === 1) { b.forcePose = 'balance'; m.hush = true; sfx('creak', 2); }
        if (t === 30) sfx('gem');
        if (t === 40) say('방송 한 번 켜는 게 그렇게 어려워?', 80);
        if (t === 125) { say('컵도 배우고, 오토바이도 배우고, 대포에도 들어갔어!', 100); b.forcePose = 'throw'; }
        if (t === 230) say('높은 데 진짜 싫은데 저기도 올라갔어!', 80);
        if (t === 315) { say('다 해! 처음부터 끝까지 다 해!', 100); b.forcePose = 'cheer'; m.hush = false; m.song = 'circus2'; sfx('fanfare'); quake(14); }
        if (t >= 390) {
          m.cine = null;
          b.hp = b.max;
          b.p2 = true;
          resetPlayer(p, 200);
          newAct(ACTS.length - 1);
        }
      } else if (m.cine.name === 'ending') {
        acts.all.ending(b, m.cine.d, t, input);
      }
    }

    // 마지막 장면이 충분히 보인 뒤 한 번만 호출합니다.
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
        special: 0, done: false, hidden: false, lock: false, song: 'circus', hush: false, theme: 'tent',
        line: null, bubbles: [], hint: null, dim: 0, open: false,
        mouse: NO_MOUSE, scale: b.scale,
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
      if (m.line && --m.line.t <= 0) m.line = null;
      for (const o of m.bubbles) o.t--;
      m.bubbles = m.bubbles.filter((o) => o.t > 0);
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
      if (m.cine || m.lock) return;
      timers(m, input);
      step(b, input || NO_INPUT);
    }

    function locked() {
      const m = G.cx;
      return !!(m && boss() && (m.cine || m.lock));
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
      G.hitstop = 0;
      G.fx = [];
      b.hp = Math.max(1, Math.ceil(b.max * ACTS[i].hp));
      resetPlayer(G.player, 200);
      newAct(i);
    }

    const ctx = {
      G, rng, emit, W, GROUND, NO_INPUT, clamp, lerp, dist,
      sfx, quake, stop, burst, say, bubble, hint, hurt, smack, swung, touch, floorHp,
      setState, advance, transition, finishBoss, resetPlayer, boss,
    };
    const acts = Object.assign({}, actsA()(ctx), actsB()(ctx));
    return { update, takeHit, tick, locked, lockedStep, jump };
  }

  Object.assign(create, { ACTS, W });
  if (typeof module !== 'undefined') module.exports = create;
  else root.CIRCUS = create;
})(this);
