/* 마술사 추랑이: 진짜 초능력은 없고, 장치·눈속임·무대 뒤 조수로 현실을 바꾸는 것처럼 보입니다.
   원안 지시서/마술사-원안.md, 설계 지시서/마술사-설계.md.
   이 파일은 틀(등장, 공연 고르기, 모자 통로, 공통 도구)과 첫 막. 공연은 magician-acts.js, 비밀 공개·2페이즈는 magician-p2.js.
   그림은 magician-view.js. 원칙: 사라진 것은 반드시 다시 나타나고, 숨은 행동에는 전조가 있습니다. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && typeof require === 'function';
  const actsA = () => (node ? require('./magician-acts.js') : root.MAGICIAN_ACTS);
  const actsB = () => (node ? require('./magician-p2.js') : root.MAGICIAN_P2);

  const ACTS = [
    { id: 'hats', name: '1막 · 모자와 금화' },
    { id: 'wand', name: '공연 · 지팡이' },
    { id: 'hanky', name: '공연 · 끝없는 손수건' },
    { id: 'doves', name: '공연 · 비둘기' },
    { id: 'cards', name: '공연 · 카드 고르기' },
    { id: 'shadow', name: '공연 · 그림자 떼기' },
    { id: 'mirror', name: '공연 · 거울 미로' },
    { id: 'hypno', name: '공연 · 관객 최면' },
    { id: 'tank', name: '공연 · 탈출 수조' },
    { id: 'reveal', name: '비밀 공개' },
    { id: 'erase', name: '2페이즈 · 지우기' },
    { id: 'steal', name: '2페이즈 · 타격 도둑' },
    { id: 'saw', name: '2페이즈 · 반으로 자르기' },
    { id: 'cape', name: '2페이즈 · 마지막 망토' },
  ];
  const W = 640, INTRO = 440, SLICES = 6, MIN_ACT = 540;
  const P2_FLOORS = { erase: 0.72, steal: 0.46, saw: 0.2 };
  const COLORS = ['#ff5a6e', '#4fc3ff'];
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function create(api) {
    const { G, rng, hurtPlayer, damageFoe, emit, updatePlayer, NO_INPUT, GROUND } = api;
    const boss = () => G.foes.find((f) => f.kind === 'magician' && f.hp > 0);

    // ---------- 공통 도구 ----------
    const fx = (o) => G.fx.push(o);
    const num = (x, y, text, color, t) => fx({ type: 'num', x, y, text, t: t || 50, color: color || '#fff' });
    const banner = (text, color) => fx({ type: 'banner', text, t: 90, life: 90, color: color || '#ffd45e' });
    const say = (text, color, t) => { const b = boss(); if (b) num(clamp(b.x, 150, W - 150), clamp(b.y - b.h * b.scale - 40, 56, GROUND - 100), text, color || '#ffe9a8', t || 90); };
    const quake = (n) => { G.quake = Math.max(G.quake, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop, n); };
    const body = () => { const p = G.player; return { x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h }; };
    const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const box = (cx, cy, w, h) => ({ x: cx - w / 2, y: cy - h / 2, w, h });
    const hurtBox = (bx, dmg, fromX) => (overlap(body(), bx) ? hurtPlayer(dmg, fromX === undefined ? bx.x + bx.w / 2 : fromX) : false);
    const add = (o) => { o.t = 0; G.mg.objs.push(o); return o; };   // 무대 위의 물건: update(o)가 false면 사라짐

    // 지금 라그의 망치가 닿는 네모. 분리 상태면 상반신 위치에서 휘두릅니다.
    function swingBox() {
      const p = G.player, a = p.attack, at = G.mg.upper || p;
      if (a && a.t >= a.def.wind && a.t <= a.def.wind + a.def.active) {
        const up = a.def.up + 8;
        return { x: at.facing > 0 ? at.x - 10 : at.x + 10 - a.def.reach - 6, y: at.y - p.h - up, w: a.def.reach + 6, h: p.h + up + 6 };
      }
      if (p.plunge && !p.onGround) return { x: p.x - 18, y: p.y - 14, w: 36, h: 26 };
      return null;
    }
    // 물건을 치는 판정: 한 번 휘두를 때 같은 물건은 한 번만.
    function struck(key, bx, quiet) {
      const sb = swingBox();
      if (!sb || !overlap(sb, bx)) return false;
      const p = G.player, owner = p.attack || (G.mg.plungeSet = G.mg.plungeSet || {});
      if (!owner.mg) owner.mg = new Set();
      if (owner.mg.has(key)) return false;
      owner.mg.add(key);
      if (!quiet) { stop(5); emit('hit', { heavy: true }); fx({ type: 'spark', x: bx.x + bx.w / 2, y: bx.y + bx.h / 2, t: 10, color: '#fff4cc' }); }
      return true;
    }
    // 보스에게 직접 피해(장치·역이용). 연타 반격에는 세지 않습니다.
    function smack(dmg, stun, src) {
      const b = boss();
      if (!b) return;
      G.hitSrc = src || 'ghost';
      damageFoe(b, dmg * (b.p2 ? 0.5 : 1), Math.sign(b.x - G.player.x) || 1, 0);
      G.hitSrc = null;
      if (stun && b.hp > 0) G.mg.daze = Math.max(G.mg.daze, stun);
      stop(8); quake(10);
      fx({ type: 'burst', x: b.x, y: b.y - 30, r: 70, t: 18, life: 18, color: '#ffe45c', spokes: 14 });
    }

    // ---------- 상태 ----------
    function init(b) {
      G.mg = {
        act: 0, order: null, played: [], t: 0, actT: 0, intro: 0, cine: null, state: 'idle', st: 0, len: 1, step: 0,
        objs: [], hats: [], daze: 0, pose: null, hatOn: true, hatAir: 0, hidden: false, holes: [], data: {},
        stats: { air: 0, near: 0, far: 0, swing: 0, dash: 0, skill: 0, hats: 0 }, hatPops: 0, hatUse: 0, handCaught: 0,
        water: 0, slip: false, float: false, upper: null, mirrorRag: null, inside: false, done: false, theme: 'theater',
      };
      G.voted = true;   // 중간 시청자 투표는 공연을 끊어서 끕니다.
      G.layout = { width: W, plats: [], pads: [] };
      G.player.x = 120; G.player.vx = 0;
      Object.assign(b, { x: 320, y: GROUND, dir: -1, forcePose: null });
    }
    function go(state, frames) { const m = G.mg; m.state = state; m.st = frames; m.len = Math.max(1, frames); }
    const k = () => 1 - G.mg.st / G.mg.len;

    // ---------- 모자 통로 ----------
    // dir: 모자 입이 향하는 쪽. 같은 pair(리본 색)끼리 이어집니다.
    function hat(x, y, dir, pair) { return { x, y, dir, pair, squash: 0, bulge: 0, glow: 0, cool: 0 }; }
    const mouth = (h) => (h.dir === 'up' ? box(h.x, h.y - 26, 40, 22) : h.dir === 'down' ? box(h.x, h.y + 26, 40, 22) : box(h.x + (h.dir === 'left' ? -24 : 24), h.y, 22, 40));
    const mate = (h) => G.mg.hats.find((o) => o !== h && o.pair === h.pair);
    function enterFx(h) { const o = mate(h); h.squash = 18; h.glow = 30; if (o) { o.bulge = 18; o.glow = 30; } emit('pad'); }
    function hatStep() {
      const m = G.mg, p = G.player;
      for (const h of m.hats) { if (h.squash > 0) h.squash--; if (h.bulge > 0) h.bulge--; if (h.glow > 0) h.glow--; if (h.cool > 0) h.cool--; }
      if (m.portalCool > 0) m.portalCool--;
      const sb = swingBox();
      for (const h of m.hats) {
        const o = mate(h);
        if (!o) continue;
        const mb = mouth(h);
        // 망치를 모자에 내리치면 짝 모자에서 큰 망치 머리가 튀어나옵니다.
        if (sb && h.cool === 0 && struck('hat' + h.x + ',' + h.y, mb, true)) {
          h.cool = 30; enterFx(h); stop(6); emit('clang');
          popHammer(o);
          continue;
        }
        // 라그가 뛰어들거나 대시로 들어가면 짝 모자에서 그 속도로 나옵니다.
        if (m.portalCool > 0 || !overlap(body(), mb)) continue;
        const diving = !p.onGround && (h.dir === 'up' ? p.vy > 0.5 : true);
        if (!(p.dash > 0 || diving || (h.dir === 'up' && p.drop > 0))) continue;
        const speed = Math.max(6, Math.abs(p.vx), Math.abs(p.vy));
        enterFx(h); m.portalCool = 26; m.hatUse++; m.stats.hats++;
        p.invuln = Math.max(p.invuln, 22); p.plunge = false; p.jumps = 0; p.dashCd = 0;
        fx({ type: 'burst', x: p.x, y: p.y - 20, r: 34, t: 14, life: 14, color: COLORS[h.pair] });
        p.x = o.x; p.onGround = false;
        if (o.dir === 'up') { p.y = o.y - 34; p.vy = -Math.min(11, speed * 1.15); }
        else if (o.dir === 'down') { p.y = o.y + 62; p.vy = 2; p.vx = p.facing * Math.min(7, speed); }
        else { const s = o.dir === 'left' ? -1 : 1; p.x = o.x + s * 36; p.y = o.y + 20; p.facing = s; p.vx = s * Math.min(10, speed * 1.2); p.vy = -2; }
        fx({ type: 'burst', x: p.x, y: p.y - 20, r: 40, t: 14, life: 14, color: COLORS[o.pair] });
      }
    }
    // 반대편 모자에서 튀어나오는 망치 머리. 거기 추랑이가 있으면 턱을 맞고 모자만 공중에 남습니다.
    function popHammer(h) {
      const dx = h.dir === 'left' ? -1 : h.dir === 'right' ? 1 : 0, dy = h.dir === 'up' ? -1 : h.dir === 'down' ? 1 : 0;
      add({ k: 'pophammer', x: h.x, y: h.y, dx, dy, hit: false, update(o) {
        const reach = Math.min(64, o.t * 14), hx = o.x + o.dx * reach, hy = o.y + o.dy * reach;
        o.cx = hx; o.cy = hy;
        const b = boss();
        if (!o.hit && b && !G.mg.hidden && overlap(box(hx, hy, 64, 60), box(b.x, b.y - b.h * b.scale / 2, b.w * b.scale, b.h * b.scale))) {
          o.hit = true; G.mg.hatPops++; G.mg.hatAir = 50; G.mg.hatAirAt = { x: b.x, y: b.y - b.h * b.scale - 8 };
          if (b.y >= GROUND - 4) G.mg.jolt = 40;
          smack(46, 46, 'hat');
          banner(G.mg.hatPops === 1 ? '모자를 거꾸로 이용했다!' : '망치가 모자로 튀어나왔다!', '#8be8a8');
        }
        return o.t < 18;
      } });
    }

    // ---------- 등장 ----------
    function introStep(b) {
      const m = G.mg, t = ++m.intro;
      b.forcePose = null; b.x = 320;
      m.hidden = t < 262;
      if (t === 2) emit('applause');
      if (t === 40) emit('drum');
      if (t === 90) num(320, 250, '…낑', '#fff', 40);
      if (t === 130) num(320, 236, '낑—!', '#fff', 40);
      if (t === 190) num(320, 222, '낑낑낑!', '#ffe9a8', 50);
      if (t === 262) { emit('boom'); quake(14); fx({ type: 'burst', x: 320, y: GROUND - 30, r: 90, t: 24, life: 24, color: '#f3e9ff', spokes: 18 }); }
      if (t >= 262 && t < 320) { const q = (t - 262) / 58; b.y = GROUND - Math.sin(q * Math.PI) * 150; b.rot = q * Math.PI * 2; m.hatOn = false; }
      if (t === 320) { b.y = GROUND; b.rot = 0; m.hatOn = true; emit('drum'); quake(8); }
      if (t >= 320 && t < 390) { b.forcePose = 'bow'; b.dir = -1; }
      if (t === 330) emit('applause');
      if (t === 392) { b.forcePose = 'show'; say('오, 특별 초대 손님!', '#ffe9a8', 60); }
      if (t === 420) say('오늘 마술, 네가 조수야.', '#ffe9a8', 80);
      if (t >= INTRO) { b.y = GROUND; b.rot = 0; b.forcePose = null; m.hidden = false; m.hatOn = true; setAct(0); }
    }

    // ---------- 공연 고르기 ----------
    // 라그가 어떻게 싸웠는지에 따라 다음 공연이 달라집니다.
    function nextAct() {
      const m = G.mg, s = m.stats, n = Math.max(1, m.played.length);
      const score = {
        wand: m.hatUse * 40 + m.hatPops * 60 + s.far * 0.2, hanky: s.far * 0.7, doves: s.air * 1.4, cards: s.swing * 1.6,
        shadow: s.dash * 14, mirror: s.skill * 30 + s.swing * 0.4, hypno: s.near * 0.7, tank: (s.near + s.far) * 0.25 - s.dash * 4,
      };
      // 도구를 잃었으면 그다음 도구를 꺼냅니다: 모자를 거두면 지팡이, 지팡이가 부러지면 손수건, 손수건이 엉키면 비둘기.
      const follow = { hats: 'wand', wand: 'hanky', hanky: 'doves' }[m.broke];
      if (follow && !m.played.includes(follow)) return follow;
      const left = Object.keys(score).filter((id) => !m.played.includes(id));
      if (!left.length) return 'reveal';
      left.sort((a, b) => (score[b] / n + rng() * 40) - (score[a] / n + rng() * 40));
      return left[0];
    }
    function setAct(i) {
      const m = G.mg, b = boss(), p = G.player;
      if (m.act !== undefined && acts[ACTS[m.act].id] && acts[ACTS[m.act].id].leave && m.entered) acts[ACTS[m.act].id].leave(b);
      const id = ACTS[i].id;
      m.act = i; m.broke = null; m.actT = 0; m.data = {}; m.daze = 0; m.step = 0; m.holes = []; m.upper = null; m.mirrorRag = null;
      m.inside = false; m.float = false; m.stolen = null; m.hidden = false; m.hatOn = true; m.hatAir = 0; m.lie = false; m.entered = true;
      m.objs = []; G.shots = []; G.waves = []; G.zones = []; G.fields = [];
      G.layout = { width: W, plats: [], pads: [] };
      if (!['hats'].includes(id)) m.hats = [];
      if (id !== 'tank' && id !== 'reveal') m.slip = m.water > 0;
      Object.assign(b, { x: 460, y: GROUND, rot: 0, stun: 0, forcePose: null, dir: -1, state: 'rest' });
      p.invuln = Math.max(p.invuln, 50); p.dSilence = 0; p.hidden = false;
      if (!m.played.includes(id)) m.played.push(id);
      go('idle', 50);
      banner(ACTS[i].name, i >= 10 ? '#ff5a78' : '#ffd45e');
      if (acts[id].enter) acts[id].enter(b);
    }
    const jumpTo = (id) => setAct(ACTS.findIndex((a) => a.id === id));
    // 1페이즈 체력바 = 공연 칸. 지금 공연 칸의 바닥.
    function floorHp(b) {
      const m = G.mg, id = ACTS[m.act].id;
      if (b.p2) return id in P2_FLOORS ? Math.ceil(b.max * P2_FLOORS[id]) : 1;
      return Math.max(1, b.max - Math.ceil(b.max / SLICES) * m.slot);
    }
    // 도구를 부수면 그 공연은 바로 끝납니다.
    function breakAct(line) {
      const b = boss();
      if (!b || G.mg.finish) return;
      if (line) say(line, '#ff9db5', 100);
      G.mg.broke = ACTS[G.mg.act].id;
      b.hp = Math.min(b.hp, floorHp(b));
      G.mg.finish = 70;
      emit('stagger'); quake(14); stop(10);
    }
    function advance() {
      const m = G.mg, id = ACTS[m.act].id;
      if (id === 'reveal') return;   // 비밀 공개는 자기 흐름으로 2페이즈에 들어감
      if (m.act >= 10) { jumpTo(ACTS[m.act + 1] ? ACTS[m.act + 1].id : 'cape'); return; }
      if (m.played.filter((x) => x !== 'reveal').length >= SLICES) { jumpTo('reveal'); return; }
      m.slot++;
      jumpTo(nextAct());
    }

    // ---------- 매 프레임 ----------
    function watch(input) {   // 라그의 버릇 기록
      const m = G.mg, p = G.player, b = boss();
      if (m.t % 30 === 0 && b) m.stats[Math.abs(p.x - b.x) < 170 ? 'near' : 'far']++;
      if (p.attack && p.attack.t === 1) { m.stats.swing++; if (!p.onGround) m.stats.air += 3; }
      if (p.dash === 1) m.stats.dash++;
      if (p.cast && p.cast.t === 1) m.stats.skill++;
      void input;
    }
    function tick(input) {
      const m = G.mg, b = boss();
      if (!m) return;
      if (b) b.forceHide = m.hidden;
      if (!b) { m.objs = []; m.holes = []; m.upper = null; m.mirrorRag = null; m.slip = false; m.float = false; return; }
      m.t++;
      if (m.intro < INTRO || m.cine) return;
      m.actT++;
      if (m.hatAir > 0) m.hatAir--;
      if (m.jolt > 0) m.jolt--;
      watch(input);
      hatStep();
      // 지워진 바닥으로 떨어지면 추랑이의 실크햇에서 거꾸로 튀어나와 내동댕이쳐집니다.
      const p = G.player;
      if (p.y > GROUND + 70) {
        p.x = clamp(b.x - 60, 40, W - 40); p.y = Math.max(40, b.y - 130); p.vy = -5; p.vx = -3; p.plunge = false;
        p.invuln = 0; hurtPlayer(10, p.x + 1); p.invuln = Math.max(p.invuln, 60);
        m.holes = m.holes.filter((h) => !(p.x > h.x && p.x < h.x + h.w));
        add({ k: 'spill', x: p.x, y: p.y, update: (o) => o.t < 50 });
        num(p.x, p.y - 40, '모자에서 뱉어졌다!', '#e8dcff', 50); emit('boom');
      }
      for (const o of m.objs.slice()) { o.t++; if (o.update(o) === false) o.dead = true; if (G.state !== 'play') return; }
      m.objs = m.objs.filter((o) => !o.dead);
      for (const h of m.holes) if (h.life !== undefined) h.life--;
      m.holes = m.holes.filter((h) => h.life === undefined || h.life > 0);
      if (m.finish > 0) {   // 도구가 부서진 뒤 잠깐의 빈틈
        b.forcePose = m.finish > 30 ? 'hurt' : 'tell';
        if (--m.finish === 0) advance();
        return;
      }
      const act = acts[ACTS[m.act].id];
      if (m.daze > 0) {
        m.daze--; b.forcePose = m.lie ? 'down' : 'hurt'; b.rot = 0; b.y = Math.min(GROUND, b.y + 9);
        if (m.daze === 0) { b.forcePose = null; m.lie = false; if (!(act.keep && act.keep(m.state))) go('idle', 20); if (act.wake) act.wake(b); }
        if (act.during) act.during(b);
      } else { m.st--; act.step(b); }
      if (b.hp <= floorHp(b) && m.actT > (b.p2 ? 90 : MIN_ACT) && ACTS[m.act].id !== 'reveal' && ACTS[m.act].id !== 'cape' && !m.finish) advance();
    }
    function update(b) {
      if (!G.mg) { init(b); G.mg.slot = 1; }
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      if (b.state === 'down') { b.t--; return; }
      b.stun = 0; b.poise = 0;   // 기절은 이 보스의 daze로만
    }
    // 0보다 크면 그만큼 체력을 깎음, 0은 규칙이 대신 처리
    function takeHit(b, dmg) {
      if (!G.mg) { init(b); G.mg.slot = 1; }
      const m = G.mg;
      if (m.done) return dmg;
      if (m.intro < INTRO || m.cine || m.hidden || m.finish) return 0;
      const act = acts[ACTS[m.act].id];
      if (act.hit) { dmg = act.hit(b, dmg); if (dmg <= 0) return 0; }
      if (b.p2) dmg = Math.ceil(dmg / 3);
      const floor = floorHp(b);
      // 공연이 너무 빨리 끝나지 않게: 최소 시간 전에는 칸 바닥 바로 위에서 버팁니다.
      return Math.max(0, Math.min(dmg, b.hp - (m.actT > (b.p2 ? 90 : MIN_ACT) ? floor : floor + 1)));
    }
    function locked() {
      const m = G.mg;
      return !!m && !!boss() && (m.intro < INTRO || !!m.cine);
    }
    function lockedStep() {
      const m = G.mg, b = boss();
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      G.shots = []; G.zones = []; G.waves = [];
      updatePlayer(NO_INPUT);
      m.t++;
      if (m.intro < INTRO) { introStep(b); b.forceHide = m.hidden; return; }
      b.forceHide = m.hidden;
      const c = m.cine;
      c.t++;
      c.step(b, c.t);
      if (c.t >= c.len && m.cine === c) { m.cine = null; if (c.end) c.end(b); }
    }
    function cine(len, step, end) {
      const p = G.player;
      p.attack = null; p.cast = null; p.plunge = false; p.dash = 0; p.vx = 0;
      G.mg.cine = { t: 0, len, step, end };
      G.mg.objs = []; G.mg.holes = []; G.shots = []; G.waves = [];
    }
    function noFloor(x) { return !!G.mg && G.mg.holes.some((h) => h.open && x > h.x && x < h.x + h.w); }

    // 테스트창: 원하는 공연부터
    function jump(i) {
      const b = boss();
      if (!b) return;
      if (!G.mg) init(b);
      const m = G.mg;
      m.intro = INTRO; m.cine = null; m.finish = 0; m.done = false; m.entered = false; m.water = 0; m.slip = false; m.upper = null;
      m.theme = 'theater';
      b.p2 = i >= 10;
      m.slot = i === 0 ? 1 : i < 9 ? 3 : SLICES;
      m.played = i === 0 || i >= 9 ? [] : ['hats', 'x'];
      b.hp = i >= 10 ? Math.ceil(b.max * [1, 0.72, 0.46, 0.2][i - 10]) : i === 9 ? Math.ceil(b.max / SLICES / 2) : Math.max(1, b.max - Math.ceil(b.max / SLICES) * (m.slot - 1));
      setAct(i);
    }

    const ctx = {
      api, G, rng, W, GROUND, COLORS, lerp, clamp, emit, hurtPlayer, damageFoe, boss, fx, num, banner, say, quake, stop, body, overlap, box, hurtBox, add,
      swingBox, struck, smack, go, k, hat, mouth, mate, enterFx, breakAct, cine, jumpTo, popHammer,
    };
    const acts = Object.assign({}, actsA()(ctx), actsB()(ctx));

    return { update, takeHit, tick, locked, lockedStep, jump, noFloor, floorHp };
  }

  create.ACTS = ACTS;
  Object.assign(create, { W, INTRO, COLORS, SLICES });
  if (typeof module !== 'undefined') module.exports = create;
  else root.MAGICIAN = create;
})(this);
