/* 큰손 후원 추랑이 — 방송 화면 전체가 전장.
   지시서/아이디어-2026-12-14/후원추랑이.md 기준.
   라그는 키보드로 움직이며 망치를 휘두르고, 마우스로 방송 화면(채팅·알림·룰렛·볼륨·버튼)을 만집니다.
   공통 판정과 막 전환을 담당합니다. 개막~5막은 sponsor-acts.js, 2페이즈와 마지막은 sponsor-p2.js. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && typeof require === 'function';
  const actsA = () => node ? require('./sponsor-acts.js') : root.SPONSOR_ACTS;
  const actsB = () => node ? require('./sponsor-p2.js') : root.SPONSOR_P2;

  const W = 640;
  // hp: 그 막이 시작될 때 남은 비율, floor: 그 막에서 깎을 수 있는 바닥. p2: 2페이즈(할부) 체력바.
  const ACTS = [
    { id: 'intro', name: '개막 · 방송 강제 송출', hp: 1, floor: 1, locked: true },
    { id: 'chat', name: '1막 · 말풍선 채팅 전쟁', hp: 1, floor: 0.8 },
    { id: 'cheon', name: '2막 · 천 원, 셋이면 충분', hp: 0.8, floor: 0.6 },
    { id: 'roulette', name: '3막 · 만 원, 룰렛', hp: 0.6, floor: 0.4 },
    { id: 'bottle', name: '4막 · 십만 원, 물병', hp: 0.4, floor: 0.2 },
    { id: 'vote', name: '5막 · 시청자 투표', hp: 0.2, floor: 0 },
    { id: 'refund', name: '2페이즈 · 할부와 환불', hp: 1, floor: 0.55, p2: true },
    { id: 'cheese', name: '6막 · 백만 원, 치즈 홍수', hp: 0.55, floor: 0.1, p2: true },
    { id: 'end', name: '마지막 · 방송 종료 버튼', hp: 0.1, floor: 0, p2: true },
  ];

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, q) => a + (b - a) * q;
  const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
  const NO_MOUSE = { x: 320, y: 180, down: false, click: false, wheel: 0 };

  function create(api) {
    const { G, rng, emit, hurtPlayer, damageFoe, updatePlayer, NO_INPUT, GROUND, talk } = api;
    const boss = () => G.foes.find((f) => f.kind === 'sponsor' && f.hp > 0);
    const sfx = (fx, n, pan) => emit('sponsor', { fx, n: n || 0, pan: pan || 0 });
    const quake = (n) => { G.quake = Math.max(G.quake || 0, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop || 0, n); };

    function burst(x, y, r, color) { G.fx.push({ type: 'burst', x, y, r, color: color || '#ffdf70', life: 18, t: 18, spokes: 14 }); }
    function say(text, t, color) { G.sp.line = { text, t: t || 120, color: color || '#fff1b5' }; }
    function bubble(x, y, text, t, color) { G.sp.bubbles.push({ x, y, text, t: t || 70, color: color || '#fff' }); }
    function hint(text) { G.sp.hint = text; }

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

    function hurt(dmg, fromX) {
      return hurtPlayer(dmg, fromX === undefined ? G.player.x : fromX);
    }

    // 망치가 지금 닿는 칸. 한 번 휘두름은 대상마다 한 번만 셉니다.
    function swingBox() {
      const p = G.player, a = p.attack;
      if (p.plunge) return { x: p.x - 30, y: p.y - 34, w: 60, h: 56, key: 'plunge' + G.sp.plungeId };
      if (!a || !a.def || a.t < a.def.wind || a.t >= a.def.wind + a.def.active + 2) return null;
      return { x: p.facing > 0 ? p.x - 10 : p.x - 74, y: p.y - 70, w: 84, h: 78, key: a };
    }
    // 사각형(x, y, w, h)이나 원(x, y, r)을 망치로 쳤는가
    function struck(o) {
      const b = swingBox();
      if (!b || o.swing === b.key) return false;
      const x0 = o.r ? o.x - o.r : o.x, x1 = o.r ? o.x + o.r : o.x + o.w;
      const y0 = o.r ? o.y - o.r : o.y, y1 = o.r ? o.y + o.r : o.y + o.h;
      if (x1 < b.x || x0 > b.x + b.w || y1 < b.y || y0 > b.y + b.h) return false;
      o.swing = b.key;
      return true;
    }
    // 라그 몸과 닿았는가
    const touching = (x, y, r) => Math.abs(x - G.player.x) < r + 10 && y > G.player.y - 46 - r && y < G.player.y + r;

    const floorHp = (b) => Math.max(1, Math.ceil(b.max * ACTS[G.sp.act].floor));

    // 장치를 역이용한 피해. 유물 배율이나 2페이즈 6배와 상관없이 정해진 만큼 깎습니다.
    function smack(ratio) {
      const m = G.sp, b = boss();
      if (!b) return;
      const amount = Math.min(Math.max(1, Math.round(b.max * ratio)), b.hp - floorHp(b));
      if (amount <= 0) return;
      const old = G.hitSrc;
      m.special = amount;
      G.hitSrc = 'ghost';
      try { damageFoe(b, 1, Math.sign(b.x - G.player.x) || 1, 0); } finally { m.special = 0; G.hitSrc = old; }
      quake(10);
      stop(4);
    }

    function newAct(i) {
      const m = G.sp, b = boss(), p = G.player;
      Object.assign(m, {
        act: i, actT: 0, st: 0, state: 'start', d: {}, line: null, bubbles: [], hint: null,
        open: false, factor: 0.3, hidden: false, hush: false, grabbed: false,
      });
      clearStage();
      Object.assign(b, {
        x: 500, y: GROUND, vx: 0, vy: 0, rot: 0, dir: -1, state: 'rest',
        forcePose: null, forceHide: false, stun: 0, hurt: 0, flash: 0, p2: !!ACTS[i].p2,
      });
      p.hidden = false;
      p.invuln = Math.max(p.invuln, 60);
      acts[ACTS[i].id].enter(b, m.d);
      b.forceHide = m.hidden;
    }

    function setState(state) { const m = G.sp; m.state = state; m.st = 0; }

    function advance() {
      const m = G.sp, b = boss();
      if (!b || m.cine) return;
      if (m.act === 5) { transition('card'); return; }
      b.hp = Math.min(b.hp, floorHp(b));
      sfx('donate');
      newAct(m.act + 1);
    }

    function transition(name) {
      const m = G.sp, b = boss();
      clearStage();
      m.line = null; m.bubbles = []; m.hint = null; m.open = false; m.grabbed = false;
      m.cine = { name, t: 0 };
      b.forceHide = false;
      m.hidden = false;
    }

    function cineStep(b) {
      const m = G.sp, p = G.player, t = ++m.cine.t;
      if (m.cine.name === 'card') {
        b.x = 420; b.y = GROUND;
        if (t === 1) { b.forcePose = 'down'; m.hush = true; say('…잔액이…', 70); }
        if (t === 80) { b.forcePose = 'tell'; sfx('card'); say('할부… 할부면 돼…', 120); }
        if (t === 150) sfx('jingle');
        if (t >= 210) {
          m.cine = null;
          b.hp = b.max;
          b.p2 = true;
          resetPlayer(p, 180);
          newAct(6);
        }
      } else if (m.cine.name === 'ending') {
        acts.end.ending(b, m.d, t);
      }
    }

    function finishBoss(b) {
      const m = G.sp, p = G.player;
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
      if (b.hp <= 0) G.sp = null;
    }

    function init(b) {
      G.sp = {
        t: 0, act: 0, actT: 0, st: 0, state: 'start', d: {}, cine: null, special: 0, done: false,
        hidden: false, hush: false, line: null, bubbles: [], hint: null, open: false, factor: 0.3,
        grabbed: false, mouse: NO_MOUSE, plungeId: 0, wasPlunge: false,
      };
      G.voted = true;   // 중간 투표는 이 보스전의 투표 막과 겹쳐 끕니다.
      resetPlayer(G.player, 160);
      newAct(0);
    }

    function update(b) {
      if (b.state === 'down' || b.hp <= 0) { if (b.t > 0) b.t--; return; }
      if (!G.sp) init(b);
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      b.stun = b.poise = 0;
      b.vx = b.vy = 0;
      b.forceHide = G.sp.hidden;
    }

    function takeHit(b, dmg) {
      if (!G.sp) init(b);
      const m = G.sp;
      if (m.done) return b.hp;
      if (m.special) return m.special;
      if (m.cine || m.hidden || !m.open) return 0;
      const amount = Math.max(1, Math.ceil(dmg * m.factor / (b.p2 ? 6 : 1)));
      return Math.max(0, Math.min(amount, b.hp - floorHp(b)));
    }

    function timers(m, input) {
      m.t++; m.actT++; m.st++;
      m.mouse = input && input.mouse ? input.mouse : NO_MOUSE;
      const plunge = !!G.player.plunge;
      if (plunge && !m.wasPlunge) m.plungeId++;
      m.wasPlunge = plunge;
      if (m.line && --m.line.t <= 0) m.line = null;
      for (const o of m.bubbles) o.t--;
      m.bubbles = m.bubbles.filter((o) => o.t > 0);
    }

    // 그 막에서 깎을 만큼 다 깎았으면 다음으로.
    function step(b, input) {
      const m = G.sp, id = ACTS[m.act].id;
      acts[id].step(b, m.d, input);
      if (G.sp !== m || m.cine || ACTS[m.act].id !== id) return;
      if (id !== 'intro' && id !== 'end' && b.hp <= floorHp(b)) {
        m.d.clearT = (m.d.clearT || 0) + 1;
        if (m.d.clearT > 45) advance();
      }
      b.forceHide = m.hidden;
    }

    function tick(input) {
      const m = G.sp, b = boss();
      if (!m) return;
      if (!b) { G.player.hidden = false; G.sp = null; return; }
      if (m.cine || ACTS[m.act].locked) return;
      timers(m, input);
      step(b, input || NO_INPUT);
    }

    function locked() {
      const m = G.sp;
      return !!(m && boss() && (m.cine || ACTS[m.act].locked));
    }

    function lockedStep(input) {
      const m = G.sp, b = boss();
      if (!m || !b) return;
      const inp = input || NO_INPUT;
      timers(m, inp);
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      G.shots = []; G.zones = []; G.waves = [];
      updatePlayer(NO_INPUT);
      if (G.state !== 'play' || G.sp !== m) return;
      if (m.cine) cineStep(b);
      else step(b, inp);
      if (G.sp === m) b.forceHide = m.hidden;
    }

    // 시청자(또는 플레이어)의 채팅. 투표 막에서 표가 됩니다.
    function chat(text, who) {
      const m = G.sp;
      if (!m || m.cine || ACTS[m.act].id !== 'vote') return false;
      return acts.vote.chat(m.d, String(text || '').slice(0, 30), who);
    }

    function jump(i) {
      const b = boss();
      if (!b || !Number.isInteger(i) || !ACTS[i]) return;
      if (!G.sp) init(b);
      const m = G.sp;
      m.cine = null; m.done = false; m.special = 0;
      G.hitstop = 0;
      G.fx = [];
      b.hp = Math.max(1, Math.ceil(b.max * ACTS[i].hp));
      resetPlayer(G.player, 160);
      newAct(i);
    }

    const ctx = {
      G, rng, emit, talk, W, GROUND, NO_INPUT, ACTS, clamp, lerp, dist,
      sfx, quake, stop, burst, say, bubble, hint, hurt, smack, floorHp, swingBox, struck, touching,
      setState, advance, transition, finishBoss, resetPlayer, boss,
    };
    const acts = Object.assign({}, actsA()(ctx), actsB()(ctx));
    return { update, takeHit, tick, locked, lockedStep, jump, chat };
  }

  Object.assign(create, { ACTS, W });
  if (typeof module !== 'undefined') module.exports = create;
  else root.SPONSOR_BOSS = create;
})(this);
