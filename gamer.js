/* 게이머 추랑이 — 게임의 설정창이 무기인 싸움.
   지시서/아이디어-2026-12-14/게이머추랑이.md 기준.
   여기는 설정창·공통 판정·막 전환. 개막~4막은 gamer-acts.js, 2페이즈와 마지막은 gamer-p2.js. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && typeof require === 'function';
  const actsA = () => node ? require('./gamer-acts.js') : root.GAMER_ACTS;
  const actsB = () => node ? require('./gamer-p2.js') : root.GAMER_P2;

  const W = 640;
  const ACTS = [
    { id: 'new', name: '개막 · 새 캐릭터', hp: 1, floor: 1, locked: true, manual: true },
    { id: 'buttons', name: '1막 · 버튼 뺏기', hp: 1, floor: 0.8 },
    { id: 'puzzle', name: '2막 · 퍼즐 카트리지', hp: 0.8, floor: 0.58 },
    { id: 'shooter', name: '3막 · 슈팅 카트리지', hp: 0.58, floor: 0.36 },
    { id: 'fight', name: '4막 · 격투 카트리지', hp: 0.36, floor: 0 },
    { id: 'system', name: '2페이즈 · 시스템 개입', hp: 1, floor: 0.55, p2: true },
    { id: 'save', name: '5막 · 세이브와 로드', hp: 0.55, floor: 0.1, p2: true },
    { id: 'exit', name: '마지막 · 강제 종료', hp: 0.1, floor: 0, p2: true, manual: true },
  ];

  // 설정창: 화면 좌표. 조작키·세이브 단추는 막과 상관없이 늘 같은 자리.
  const MENU = {
    panel: { x: 170, y: 56, w: 300, h: 196 },
    volume: { x: 272, y: 88, w: 160, h: 14 },
    bright: { x: 272, y: 114, w: 160, h: 14 },
    size: { x: 272, y: 140, w: 160, h: 14 },
    keys: { x: 196, y: 166, w: 248, h: 22 },
    save: { x: 196, y: 196, w: 118, h: 22 },
    load: { x: 326, y: 196, w: 118, h: 22 },
    close: { x: 270, y: 224, w: 100, h: 22 },
    open: { x: 566, y: 100, w: 66, h: 22 },
  };

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, q) => a + (b - a) * q;
  const NO_MOUSE = { x: 320, y: 180, down: false, click: false, wheel: 0 };

  function create(api) {
    const { G, rng, emit, hurtPlayer, damageFoe, updatePlayer, NO_INPUT, GROUND } = api;
    const boss = () => G.foes.find((f) => f.kind === 'gamer' && f.hp > 0);
    const sfx = (fx, n) => emit('gamer', { fx, n: n || 0 });
    const quake = (n) => { G.quake = Math.max(G.quake || 0, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop || 0, n); };

    function burst(x, y, r, color) { G.fx.push({ type: 'burst', x, y, r, color: color || '#9ff3ff', life: 18, t: 18, spokes: 14 }); }
    function say(text, t, color) { G.gx.line = { text, t: t || 120, color: color || '#cfe9ff' }; }
    function bubble(x, y, text, t) { G.gx.bubbles.push({ x, y, text, t: t || 70 }); }
    function hint(text) { G.gx.hint = text; }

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

    // 망치가 지금 닿는 칸. 한 번 휘두름은 대상마다 한 번만 셉니다.
    function swingBox() {
      const p = G.player, a = p.attack;
      if (p.plunge) return { x: p.x - 30, y: p.y - 34, w: 60, h: 56, key: 'plunge' + G.gx.plungeId };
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

    const floorHp = (b) => Math.max(1, Math.ceil(b.max * ACTS[G.gx.act].floor));

    // 설정과 장르를 역이용한 피해. 정해진 만큼 깎습니다.
    function smack(ratio) {
      const m = G.gx, b = boss();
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
      const m = G.gx, b = boss(), p = G.player;
      Object.assign(m, {
        act: i, actT: 0, st: 0, state: 'start', d: {}, line: null, bubbles: [], hint: null,
        open: false, factor: 0.3, menu: false, menuCd: 0, stolen: null, extra: 0, paused: 0, lowres: 0, swapUsed: 0,
      });
      Object.assign(m.set, { volume: 1, bright: 1, size: 1, swap: false });
      m.changed = {};
      clearStage();
      Object.assign(b, {
        x: 500, y: GROUND, vx: 0, vy: 0, rot: 0, dir: -1, state: 'rest',
        forcePose: null, forceHide: false, stun: 0, hurt: 0, flash: 0, p2: !!ACTS[i].p2, w: 54, h: 58,
      });
      p.hidden = false;
      p.invuln = Math.max(p.invuln, 60);
      acts[ACTS[i].id].enter(b, m.d);
    }

    function setState(state) { const m = G.gx; m.state = state; m.st = 0; }

    function advance() {
      const m = G.gx, b = boss();
      if (!b || m.cine) return;
      if (ACTS[m.act].id === 'fight') { transition('throw'); return; }
      b.hp = Math.min(b.hp, floorHp(b));
      sfx('cart');
      newAct(m.act + 1);
    }

    function transition(name) {
      const m = G.gx, b = boss();
      clearStage();
      Object.assign(m, { line: null, bubbles: [], hint: null, open: false, menu: false, stolen: null, paused: 0, extra: 0, lowres: 0 });
      Object.assign(m.set, { volume: 1, bright: 1, size: 1, swap: false });
      m.cine = { name, t: 0 };
      b.forcePose = null;
      b.forceHide = false;
    }

    function cineStep(b) {
      const m = G.gx, p = G.player, t = ++m.cine.t;
      if (m.cine.name === 'throw') {
        b.x = 420; b.y = GROUND;
        if (t === 1) { b.forcePose = 'tell'; say('…', 50); }
        if (t === 50) { sfx('slam'); quake(22); burst(380, GROUND - 6, 80, '#cfe9ff'); m.d.pad = true; say('게임기 따위 필요 없어! 내가 직접 고치면 돼!', 150, '#ff9db5'); }
        if (t >= 210) {
          m.cine = null;
          b.hp = b.max;
          b.p2 = true;
          resetPlayer(p, 160);
          newAct(5);
        }
      } else if (m.cine.name === 'ending') {
        acts.exit.ending(b, m.d, t);
      }
    }

    function finishBoss(b) {
      const m = G.gx, p = G.player;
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
      if (b.hp <= 0) G.gx = null;
    }

    function init(b) {
      G.gx = {
        t: 0, act: 0, actT: 0, st: 0, state: 'start', d: {}, cine: null, special: 0, done: false,
        line: null, bubbles: [], hint: null, open: false, factor: 0.3, mouse: NO_MOUSE, plungeId: 0, wasPlunge: false,
        prev: {}, pressed: {}, menu: false, menuT: 0, menuCd: 0, drag: null, changed: {},
        set: { volume: 1, bright: 1, size: 1, swap: false }, stolen: null, extra: 0, paused: 0, lowres: 0,
      };
      G.voted = true;   // 중간 투표는 이 보스전의 규칙과 겹쳐 끕니다.
      resetPlayer(G.player, 160);
      newAct(0);
    }

    function update(b) {
      if (b.state === 'down' || b.hp <= 0) { if (b.t > 0) b.t--; return; }
      if (!G.gx) init(b);
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      b.stun = b.poise = 0;
      b.vx = b.vy = 0;
    }

    function takeHit(b, dmg) {
      if (!G.gx) init(b);
      const m = G.gx;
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
      for (const k of ['left', 'right', 'jump', 'down', 'attack', 'skill', 'menu', 'save', 'load']) {
        m.pressed[k] = (!!inp[k] && !m.prev[k]) || !!(inp.taps && inp.taps.has(k));
        m.prev[k] = !!inp[k];
      }
      if (!!p.plunge && !m.wasPlunge) m.plungeId++;
      m.wasPlunge = !!p.plunge;
      if (m.line && --m.line.t <= 0) m.line = null;
      for (const o of m.bubbles) o.t--;
      m.bubbles = m.bubbles.filter((o) => o.t > 0);
    }

    // ---------- 설정창 ----------
    const canOpen = () => { const m = G.gx, id = ACTS[m.act].id; return !m.cine && id !== 'new' && m.menuCd <= 0; };
    function openMenu() {
      const m = G.gx;
      m.menu = true; m.menuT = 0; m.drag = null;
      sfx('menu');
    }
    function closeMenu() {
      const m = G.gx;
      m.menu = false; m.drag = null; m.menuCd = 200;
      sfx('menu', 1);
    }
    const wantsMenu = () => G.gx.pressed.menu || (G.gx.mouse.click && inside(G.gx.mouse, MENU.open));
    function menuStep() {
      const m = G.gx, mouse = m.mouse, set = m.set;
      m.menuT++;
      if (mouse.click) m.drag = ['volume', 'bright', 'size'].find((k) => inside(mouse, { x: MENU[k].x - 8, y: MENU[k].y - 6, w: MENU[k].w + 16, h: MENU[k].h + 12 })) || null;
      if (m.drag && (mouse.down || mouse.click)) {
        const r = MENU[m.drag];
        const v = clamp((mouse.x - r.x) / r.w, 0, 1), next = m.drag === 'size' ? 0.45 + v * 0.55 : v;
        if (Math.abs(next - set[m.drag]) > 0.001) { set[m.drag] = next; m.changed[m.drag] = 0; if (m.t % 6 === 0) sfx('tick'); }
      }
      if (!mouse.down) m.drag = null;
      if (mouse.click && inside(mouse, MENU.keys)) { set.swap = !set.swap; m.changed.swap = 0; sfx('select'); }
      const id = ACTS[m.act].id;
      if (m.pressed.save || (mouse.click && inside(mouse, MENU.save))) acts.save.doSave();
      if (m.pressed.load || (mouse.click && inside(mouse, MENU.load))) acts.save.doLoad();
      if (mouse.click && inside(mouse, MENU.close)) closeMenu();
      else if (m.pressed.menu || m.menuT > (id === 'system' && m.paused > 0 ? 9999 : 420)) closeMenu();
    }
    // 추랑이도 똑같이 설정을 만집니다. 바꾼 지 한참 지나면 되돌립니다.
    function bossRestores() {
      const m = G.gx, set = m.set, base = { volume: 1, bright: 1, size: 1, swap: false };
      for (const k of Object.keys(m.changed)) {
        if (++m.changed[k] > 540) {
          delete m.changed[k];
          if (set[k] === base[k]) continue;
          set[k] = base[k];
          say({ volume: '음량 원래대로! 내 목소리가 안 들리잖아!', bright: '불 켜! 안 보여! 야, 불!', size: '화면 다시 키울 거야!', swap: '키 설정 초기화!' }[k], 100, '#ff9db5');
          sfx('select');
        }
      }
    }

    function step(b, input) {
      const m = G.gx, id = ACTS[m.act].id;
      m.actT++; m.st++;
      if (m.menuCd > 0) m.menuCd--;
      bossRestores();
      acts[id].step(b, m.d, input);
      if (G.gx !== m || m.cine || ACTS[m.act].id !== id) return;
      if (!ACTS[m.act].manual && b.hp <= floorHp(b)) {
        m.d.clearT = (m.d.clearT || 0) + 1;
        m.open = false; m.paused = 0;
        if (m.d.clearT > 45) advance();
      }
    }

    function tick(input) {
      const m = G.gx, b = boss();
      if (!m) return;
      if (!b) { G.gx = null; return; }
      if (m.cine || ACTS[m.act].locked) return;
      timers(m, input);
      if (!m.menu && wantsMenu() && canOpen()) { openMenu(); return; }
      step(b, input || NO_INPUT);
    }

    // 평소 진행을 멈춰야 하는가: 개막·전환·마무리, 설정창, 추랑이의 일시정지
    function locked() {
      const m = G.gx;
      return !!(m && boss() && (m.cine || ACTS[m.act].locked || m.menu || m.paused > 0));
    }

    function lockedStep(input) {
      const m = G.gx, b = boss();
      if (!m || !b) return;
      const inp = input || NO_INPUT;
      timers(m, inp);
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      if (m.paused > 0 && !m.cine) {   // 추랑이의 일시정지: 설정창을 열면 그 안에서는 움직일 수 있습니다
        if (!m.menu && wantsMenu()) openMenu();
        else if (m.menu) { menuStep(); }
        if (m.menu) updatePlayer(inp);
        if (G.state !== 'play' || G.gx !== m) return;
        m.st++;
        acts.system.paused(b, m.d);
        return;
      }
      if (m.menu) { menuStep(); return; }   // 내가 연 설정창: 모두 멈춤
      updatePlayer(NO_INPUT);
      if (G.state !== 'play' || G.gx !== m) return;
      if (m.cine) cineStep(b);
      else { m.st++; acts[ACTS[m.act].id].step(b, m.d, inp); }
    }

    function jump(i) {
      const b = boss();
      if (!b || !Number.isInteger(i) || !ACTS[i]) return;
      if (!G.gx) init(b);
      const m = G.gx;
      m.cine = null; m.done = false; m.special = 0;
      G.hitstop = 0;
      G.fx = [];
      b.hp = Math.max(1, Math.ceil(b.max * ACTS[i].hp));
      resetPlayer(G.player, 160);
      newAct(i);
    }

    const ctx = {
      G, rng, emit, W, GROUND, ACTS, MENU, clamp, lerp,
      sfx, quake, stop, burst, say, bubble, hint, hurt, smack, floorHp, swingBox, struck, touching, inside,
      setState, advance, transition, finishBoss, resetPlayer, boss, openMenu, closeMenu,
    };
    const acts = Object.assign({}, actsA()(ctx), actsB()(ctx));
    return { update, takeHit, tick, locked, lockedStep, jump };
  }

  Object.assign(create, { ACTS, W, MENU });
  if (typeof module !== 'undefined') module.exports = create;
  else root.GAMER = create;
})(this);
