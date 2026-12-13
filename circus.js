/* 서커스 추랑이(단장 곡예사): 라그가 공연을 망칠수록 더 위험한 공연을 꺼냅니다. 스포트라이트를 뺏기는 것만은 못 참습니다.
   원안 지시서/서커스-원안.md, 설계 지시서/서커스-설계.md.
   이 파일은 틀(등장·조명·공연 넘기기·공통 도구·전환 장면). 1페이즈 공연은 circus-acts.js, 2페이즈와 마지막은 circus-p2.js.
   규칙만 담당하고 그림은 circus-view.js. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && typeof require === 'function';
  const actsA = () => (node ? require('./circus-acts.js') : root.CIRCUS_ACTS);
  const actsB = () => (node ? require('./circus-p2.js') : root.CIRCUS_P2);

  const ACTS = [
    { id: 'ball', name: '1막 · 곡예와 거대한 공' },
    { id: 'juggle', name: '2막 · 저글링' },
    { id: 'cannon', name: '3막 · 대포와 불타는 링' },
    { id: 'globe', name: '2페이즈 · 죽음의 구체' },
    { id: 'encore', name: '2페이즈 · 앙코르' },
    { id: 'final', name: '마지막 · 달빛 곡예' },
  ];
  const W = 640, INTRO = 600;
  const FLOOR = [0.66, 0.33, 0, 0.55, 0.1, 0];   // 공연마다 체력이 여기까지 내려가면 다음 공연
  const MIN_ACT = [720, 720, 600, 600, 540, 0];  // 너무 빨리 넘어가지 않게
  const lerp = (a, b, k) => a + (b - a) * k;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function create(api) {
    const { G, rng, hurtPlayer, damageFoe, emit, updatePlayer, NO_INPUT, GROUND } = api;
    const boss = () => G.foes.find((f) => f.kind === 'circus' && f.hp > 0);

    // ---------- 공통 도구 ----------
    const fx = (o) => G.fx.push(o);
    const num = (x, y, text, color, t) => fx({ type: 'num', x, y, text, t: t || 50, color: color || '#fff' });
    const banner = (text, color) => fx({ type: 'banner', text, t: 90, life: 90, color: color || '#ffd45e' });
    const say = (text, color, t) => { const b = boss(); if (b) num(clamp(b.x, 150, W - 150), clamp(b.y - b.h * b.scale - 40, G.cx.camTop + 56, GROUND - 100), text, color || '#ffe9a8', t || 90); };
    const quake = (n) => { G.quake = Math.max(G.quake, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop, n); };
    const body = () => { const p = G.player; return { x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h }; };
    const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const box = (cx, cy, w, h) => ({ x: cx - w / 2, y: cy - h / 2, w, h });
    const burst = (x, y, r, color) => fx({ type: 'burst', x, y, r, t: 18, life: 18, color: color || '#ffe45c', spokes: 14 });
    const ring = (x, y, r, color) => fx({ type: 'ring', x, y, r, t: 16, color: color || '#ffe45c' });
    const dust = (x, y) => fx({ type: 'dust', x, y: y === undefined ? GROUND : y, t: 18, life: 18, big: true });
    const add = (o) => { o.t = 0; G.cx.objs.push(o); return o; };   // 무대 위의 물건: update(o)가 false면 사라짐

    // ---------- 관객과 스포트라이트 ----------
    // 더 멋진 장면을 만든 쪽을 조명이 따라갑니다. 조명을 받는 쪽의 공격이 세집니다.
    function light(who, why) {
      const m = G.cx;
      if (who === m.light) { m.lightT = Math.min(m.lightT, 60); return; }
      m.light = who; m.lightT = 0;
      if (who === 'rag') {
        emit('cheer');
        if (why) num(G.player.x, G.player.y - 66, why, '#fff2a8', 46);
        if (!m.cine && rng() < 0.6) say('잠깐, 잠깐!', '#ff9db5', 50);
        m.panic = true;
      }
    }
    // 아슬아슬한 회피·되받아치기·장치 역이용
    function style(why) {
      const m = G.cx;
      light('rag', why);
      m.wow = 40;
      if (m.hush) { m.hush = false; emit('cymbal'); emit('cheer'); G.viewers += 12; }
    }
    // 위험한 판정 하나: 맞으면 조명이 추랑이에게, 코앞에서 피하면 라그에게.
    function danger(o, rect, dmg, fromX) {
      const m = G.cx, p = G.player;
      if (overlap(body(), rect)) {
        if (hurtPlayer(Math.round(dmg * (m.light === 'boss' ? 1.2 : 1)), fromX === undefined ? rect.x + rect.w / 2 : fromX)) { light('boss'); m.hush = false; if (o) o.near = true; return true; }
        return false;
      }
      if (o && !o.near && (p.dash > 0 || !p.onGround) && overlap(body(), { x: rect.x - 14, y: rect.y - 14, w: rect.w + 28, h: rect.h + 28 })) { o.near = true; style('아슬아슬!'); }
      return false;
    }
    // 같은 곡예를 반복하면 객석이 식습니다. 그러면 아직 안 보여 준 것을 꺼냅니다.
    function trick(list) {
      const m = G.cx;
      let c = list[Math.floor(rng() * list.length)];
      if (c === m.lastTrick && list.length > 1) {
        m.bored = 150; light('rag');
        say('잠깐, 잠깐! 이건 어때?', '#ff9db5', 60);
        const fresh = list.filter((x) => !m.seen[x] && x !== m.lastTrick);
        const rest = fresh.length ? fresh : list.filter((x) => x !== m.lastTrick);
        c = rest[Math.floor(rng() * rest.length)];
      }
      m.lastTrick = c; m.seen[c] = true;
      return c;
    }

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
      const p = G.player, owner = p.attack || (G.cx.plungeSet = G.cx.plungeSet || {});
      if (!owner.cx) owner.cx = new Set();
      if (owner.cx.has(key)) return false;
      owner.cx.add(key);
      if (!quiet) { stop(5); emit('hit', { heavy: true }); fx({ type: 'spark', x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, t: 10, color: '#fff4cc' }); }
      return true;
    }
    // 보스에게 직접 피해(장치·곡예 역이용). ratio는 최대 체력의 비율.
    function smack(ratio, stun, why) {
      const b = boss();
      if (!b) return;
      G.hitSrc = 'ghost';
      damageFoe(b, b.max * ratio * (b.p2 ? 0.5 : 1), Math.sign(b.x - G.player.x) || 1, 0);
      G.hitSrc = null;
      if (stun && b.hp > 0) G.cx.daze = Math.max(G.cx.daze, stun);
      stop(8); quake(10); burst(b.x, b.y - 30, 70);
      style(why);
      if (why) banner(why, '#8be8a8');
    }

    // ---------- 상태 ----------
    function init(b) {
      G.cx = {
        act: 0, t: 0, actT: 0, intro: 0, cine: null, state: 'idle', st: 40, len: 40, step: 0, finish: 0, daze: 0, done: false,
        objs: [], data: {}, seen: {}, lastTrick: '', bored: 0, wow: 0,
        light: 'boss', lightT: 0, lightX: 320, lightY: GROUND - 30, panic: false,
        hidden: false, pose: null, hatOn: true, staffOn: true, hush: false, song: null, dim: 0, theme: 'tent',
        camY: 0, camTop: 0, ride: null, inCannon: null, ragFire: 0, launch: 0,
      };
      G.voted = true;   // 중간 시청자 투표는 공연을 끊어서 끕니다.
      G.layout = { width: W, plats: [], pads: [] };
      G.player.x = 150; G.player.vx = 0;
      Object.assign(b, { x: 320, y: GROUND, dir: -1, forcePose: null, rot: 0 });
    }
    function go(state, frames) { const m = G.cx; m.state = state; m.st = frames; m.len = Math.max(1, frames); }
    const k = () => 1 - G.cx.st / G.cx.len;

    function setAct(i) {
      const m = G.cx, b = boss(), p = G.player, id = ACTS[i].id;
      m.act = i; m.actT = 0; m.data = {}; m.daze = 0; m.finish = 0; m.step = 0; m.objs = [];
      m.hidden = false; m.hush = false; m.hatOn = true; m.staffOn = true; m.ride = null; m.inCannon = null; m.launch = 0; m.entered = true;
      m.camY = 0; m.camTop = 0; m.dim = 0; m.pose = null; m.lie = false;
      m.theme = i < 3 ? 'tent' : i === 3 ? 'globe' : i === 4 ? 'wreck' : 'night';
      m.song = i < 3 ? 'circus' : 'circus2';
      p.hidden = false;
      G.shots = []; G.waves = []; G.zones = []; G.fields = [];
      G.layout = { width: W, plats: [], pads: [] };
      Object.assign(b, { x: 470, y: GROUND, vx: 0, vy: 0, rot: 0, stun: 0, forcePose: null, dir: -1, state: 'rest' });
      p.invuln = Math.max(p.invuln, 50);
      m.state = 'idle'; go('idle', 50);
      banner(ACTS[i].name, i >= 3 ? '#ff5a78' : '#ffd45e');
      if (acts[id].enter) acts[id].enter(b);
    }
    const jumpTo = (id) => setAct(ACTS.findIndex((a) => a.id === id));
    const floorHp = (b) => (FLOOR[G.cx.act] ? Math.ceil(b.max * FLOOR[G.cx.act]) : 1);
    // 도구가 망가지면 그 공연은 끝납니다.
    function breakAct(line, hold) {
      const b = boss(), m = G.cx;
      if (!b || m.finish) return;
      if (line) say(line, '#ff9db5', 100);
      b.hp = Math.min(b.hp, Math.max(1, floorHp(b)));
      m.finish = hold || 80;
      emit('stagger'); quake(14); stop(10);
    }
    function advance() {
      const m = G.cx;
      if (m.act === 2) { netFall(); return; }
      if (m.act === 3) { breakOut(); return; }
      if (m.act === 4) { ropePull(); return; }
      if (m.act < 2) {
        say(['좋아, 좋아! 더 굉장한 걸 보여 줄게!', '이건 진짜 위험한 거야. 기대되지?'][m.act], '#ffe9a8', 80);
        emit('cheer');
        setAct(m.act + 1);
      }
    }

    // ---------- 장면 ----------
    function cine(len, step, end) {
      const p = G.player;
      p.attack = null; p.cast = null; p.plunge = false; p.dash = 0; p.vx = 0; p.hidden = false;
      G.cx.ride = null; G.cx.inCannon = null;
      G.cx.cine = { t: 0, len, step, end };
      G.cx.objs = []; G.shots = []; G.waves = [];
      G.layout = { width: W, plats: [], pads: [] };
    }

    // 등장: 의자 하나의 조명 → 천장에서 낙하 → 안전망 반동 → 의자 착지 → 지팡이 세 번
    function introStep(b) {
      const m = G.cx, p = G.player, t = ++m.intro;
      m.dim = t < 420 ? 1 : 0;
      if (t < 420) p.x = 150;
      b.rot = 0;
      if (t < 150 && t % (t < 80 ? 10 : 5) === 0) emit('roll');
      if (t < 90) { m.hidden = true; b.y = 40; b.x = 320; }
      else if (t < 150) { m.hidden = false; b.x = 320; b.y = 62; b.forcePose = t < 120 ? 'bow' : null; }   // 천장 꼭대기 발판
      else if (t < 180) { const q = (t - 150) / 30; b.y = lerp(62, -90, q); b.rot = -q * 1.8; b.forcePose = 'fall'; }   // 뒤로 떨어져 사라짐
      else if (t < 250) { b.y = -90; m.hidden = true; if (t === 196) { emit('gasp'); num(320, GROUND - 120, '…!', '#fff', 30); } }
      else if (t < 290) { m.hidden = false; const q = (t - 250) / 40; b.y = lerp(-60, GROUND + 6, q * q); b.forcePose = 'fall'; b.x = 320; }
      else if (t < 320) { const q = (t - 290) / 30; b.y = GROUND + 6 + Math.sin(q * Math.PI) * 30; b.forcePose = 'fall'; if (t === 300) { quake(14); emit('pad'); num(70, GROUND - 40, '…또야', '#cfd6ff', 50); } }   // 안전망
      else if (t < 370) { const q = (t - 320) / 50; b.y = lerp(GROUND, 70, Math.sin(q * Math.PI / 2)); b.rot = q * Math.PI * 4; b.forcePose = 'roll'; }   // 그네 잡고 한 바퀴
      else if (t < 420) { const q = (t - 370) / 50; b.y = lerp(70, GROUND - 30, q * q); b.forcePose = q < 0.8 ? 'cheer' : 'bow'; b.dir = -1; }   // 의자 위에 착지
      else if (t < 470) { b.y = GROUND - 30; b.forcePose = 'cheer'; if (t === 420) { emit('cymbal'); emit('cheer'); quake(8); burst(320, GROUND - 60, 120, '#fff2a8'); } }
      else {
        const q = Math.min(1, (t - 470) / 14);
        b.y = lerp(GROUND - 30, GROUND, q); b.x = lerp(320, 430, q); b.forcePose = null;
        if (t === 480) say('오늘 공연은 목숨이 걸렸어!', '#ffe9a8', 50);
        if (t === 500) say('…너라면 살 거야. 그치?', '#ffe9a8', 50);
        for (const [at, label] of [[512, '쿵! 스피커'], [536, '쿵! 곡예 장치'], [560, '쿵!! 바닥이…']]) if (t === at) { emit('drum'); quake(10); num(b.x, GROUND - 100, label, '#ffd45e', 30); b.forcePose = 'kick'; }
        if (t > 512) m.speakers = Math.min(1, (t - 512) / 20);
        if (t > 536) m.rigs = Math.min(1, (t - 536) / 20);
        if (t === 564) { p.vy = -12; p.onGround = false; emit('pad'); m.tramp = 60; }
      }
      if (t >= INTRO) { b.y = GROUND; b.x = 470; m.hidden = false; m.speakers = 1; m.rigs = 1; setAct(0); }
    }

    // 1페이즈 끝: 안전망이 찢어지고, 매달린 추랑이가 스스로 손을 놓고, 철제 구체를 타고 돌아옵니다.
    function netFall() {
      const m = G.cx;
      let from = null;
      m.song = null; m.hush = true; m.dim = 0;
      cine(620, (b, t) => {
        if (t === 1) { from = { x: b.x, y: b.y }; m.pose = null; b.rot = 0; }
        if (t < 50) { const q = t / 50; b.x = lerp(from.x, 320, q); b.y = lerp(Math.min(from.y, GROUND - 40), GROUND, q * q) - Math.sin(q * Math.PI) * 90; b.forcePose = 'fall'; m.netT = 1; }
        else if (t < 100) { b.y = GROUND + Math.sin((t - 50) / 50 * Math.PI) * 34; if (t === 80) { emit('drumrip'); quake(20); num(320, GROUND - 90, '부욱—!', '#ff9db5', 40); } }
        else if (t < 140) { m.netTorn = true; b.y = GROUND + (t - 100) * 5; b.forcePose = 'fall'; }
        else if (t < 200) { m.hidden = true; m.hole = true; m.dim = 1; if (t === 160) { num(320, GROUND - 130, '…?', '#fff', 40); emit('gasp'); } }
        else if (t < 380) {   // 카메라가 내려가면 한 손으로 매달려 있음
          m.camY = -Math.min(150, (t - 200) * 3);
          m.hidden = false; b.x = 320; b.y = GROUND + 130; b.forcePose = 'cling';
          if (t === 260) num(320, GROUND + 40, '!', '#fff', 40);
          if (t === 320) num(320, GROUND + 40, '(아래를 본다)', '#cfd6ff', 40);
          if (t === 350) { say('헤헤.', '#ffe9a8', 30); }
          if (t > 366) b.forcePose = 'cheer';
        } else if (t < 440) {
          b.y = GROUND + 130 + (t - 380) * 9; b.forcePose = 'fall';
          if (t === 384) emit('gasp');
          if (t === 430) m.hidden = true;
        } else if (t < 520) {
          m.camY = -Math.max(0, 150 - (t - 440) * 3);
          if (t === 446) { emit('rev'); num(320, GROUND - 60, '부아아앙—', '#ffb347', 70); }
          if (t % 4 === 0) quake(6);
          m.globeRise = Math.min(1, (t - 440) / 70);
          m.netTorn = false; m.netT = 0;
        } else {
          m.hole = false; m.theme = 'globe'; m.dim = 0; m.song = 'circus2'; m.hush = false;
          m.hidden = false; b.forcePose = null;
          const a = Math.PI / 2 + (t - 520) * 0.12;
          b.x = 320 + Math.cos(a) * 210; b.y = GROUND - 140 + Math.sin(a) * 140; b.rot = a - Math.PI / 2; b.riding = true;
          if (t === 524) { b.p2 = true; b.hp = b.max; emit('rage', { kind: b.kind }); fx({ type: 'flash', t: 24, life: 24, color: '#ff3d5e' }); emit('cheer'); banner('안전장치 없이! · 2페이즈', '#ff3d5e'); }
        }
      }, (b) => { m.camY = 0; m.netTorn = false; m.netT = 0; m.hole = false; m.globeRise = 1; b.riding = false; setAct(3); });
    }

    // 구체 → 앙코르: 금 간 틈으로 가속해 뚫고 나옵니다.
    function breakOut() {
      const m = G.cx, p = G.player;
      cine(190, (b, t) => {
        if (t === 1) { m.cracks = 3; emit('rev'); say('틈이다!', '#ffe9a8', 30); }
        if (t < 70) { const a = t * 0.2 + t * t * 0.002; b.x = 320 + Math.cos(a) * 210; b.y = GROUND - 140 + Math.sin(a) * 140; b.rot = a - Math.PI / 2; b.riding = true; m.hidden = false; if (t % 6 === 0) quake(5); }
        else if (t === 70) { b.x = 530; b.y = GROUND - 200; emit('boom'); quake(26); stop(10); burst(520, GROUND - 190, 160, '#fff'); m.theme = 'wreck'; b.riding = false; b.rot = 0; }
        else if (t < 120) { const q = (t - 70) / 50; b.x = lerp(530, 320, q); b.y = lerp(GROUND - 200, GROUND, q * q) - Math.sin(q * Math.PI) * 60; b.rot = q * Math.PI * 2; b.forcePose = 'roll'; if (t === 84) { p.vy = -6; p.onGround = false; num(p.x, p.y - 60, '뒤따라 돌파!', '#aef7e6', 40); } }
        else { b.rot = 0; b.y = GROUND; b.forcePose = 'cheer'; if (t === 130) { emit('cymbal'); emit('cheer'); say('앙코르—!!', '#ffd45e', 60); } }
      }, () => { m.cracks = 0; setAct(4); });
    }

    // 앙코르 → 마지막: 밧줄을 당기면 천막이 통째로 날아갑니다.
    function ropePull() {
      const m = G.cx;
      let from = null;
      cine(300, (b, t) => {
        if (t === 1) { from = { x: b.x, y: b.y }; m.theme = 'wreck'; b.riding = false; b.rot = 0; }
        if (t < 60) { const q = t / 60; b.x = lerp(from.x, 320, q); b.y = lerp(from.y, GROUND, q); b.forcePose = null; m.rope = q; }
        else if (t < 130) { b.y = GROUND - 26 - Math.sin(t / 5) * 4; b.forcePose = 'cling'; if (t === 70) say('마지막이야…!', '#ff9db5', 50); if (t % 8 === 0) quake(4); }
        else if (t === 130) { b.y = GROUND; emit('boom'); emit('drumrip'); quake(30); m.rope = 0; }
        else if (t < 220) { m.tentOff = (t - 130) / 90; m.theme = 'night'; b.forcePose = 'cheer'; m.song = null; m.hush = true; m.light = 'both'; }
        else { b.forcePose = null; if (t === 230) num(320, 90, '조명 대신 달빛', '#cfe0ff', 60); }
      }, () => { m.tentOff = 1; setAct(5); });
    }

    // ---------- 매 프레임 ----------
    function tick(input) {
      const m = G.cx, b = boss();
      if (!m) return;
      if (!b) { m.objs = []; m.hush = false; G.player.hidden = false; m.camY = 0; return; }
      b.forceHide = m.hidden;
      m.t++;
      lights(b);
      if (m.intro < INTRO || m.cine) return;
      m.actT++;
      if (m.ragFire > 0) m.ragFire--;
      if (m.tramp > 0) m.tramp--;
      for (const o of m.objs.slice()) { o.t++; if (o.update(o, input) === false) o.dead = true; if (G.state !== 'play' || m.cine) return; }
      m.objs = m.objs.filter((o) => !o.dead);
      if (m.finish > 0) {   // 도구가 망가진 뒤의 빈틈
        b.forcePose = m.finish > 40 ? 'hurt' : 'clap'; b.rot = 0; b.y = Math.min(GROUND, b.y + 8);
        if (--m.finish === 0) advance();
        return;
      }
      const act = acts[ACTS[m.act].id];
      if (m.daze > 0) {
        m.daze--; b.forcePose = m.lie ? 'down' : 'hurt'; b.rot = 0; b.y = Math.min(GROUND, b.y + 9);
        if (m.daze === 0) { b.forcePose = null; m.lie = false; say('(짝짝짝!) 멋져! 그럼 이건?', '#ffe9a8', 60); if (act.wake) act.wake(b); }
        if (act.during) act.during(b, input);
      } else { m.st--; act.step(b, input); }
      if (m.cine || G.state !== 'play') return;
      // 라그가 조명을 오래 차지하면 손뼉 치며 더 크게 준비합니다.
      if (m.light === 'rag' && m.lightT > 420) { say('짝짝! 그 자리, 다시 가져간다!', '#ffd45e', 70); m.lightT = 0; light('boss'); m.amp = 240; }
      if (m.amp > 0) m.amp--;
      if (m.act < 5 && b.hp <= floorHp(b) && m.actT > MIN_ACT[m.act] && !m.finish) advance();
    }
    function lights(b) {
      const m = G.cx, p = G.player;
      m.lightT++;
      if (m.bored > 0) m.bored--;
      if (m.wow > 0) m.wow--;
      const who = m.intro < INTRO && m.intro < 420 ? { x: 320, y: GROUND - 20 } : m.light === 'rag' ? p : b;
      m.lightX += (who.x - m.lightX) * 0.14;
      m.lightY += (who.y - 30 - m.lightY) * 0.14;
    }
    function update(b) {
      if (!G.cx) init(b);
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      if (b.state === 'down') { b.t--; return; }
      b.stun = 0; b.poise = 0;   // 기절은 이 보스의 daze로만
    }
    // 0보다 크면 그만큼 체력을 깎음, 0은 규칙이 대신 처리
    function takeHit(b, dmg) {
      if (!G.cx) init(b);
      const m = G.cx;
      if (m.done) return dmg;
      if (m.intro < INTRO || m.cine || m.hidden || m.finish) return 0;
      const act = acts[ACTS[m.act].id];
      if (act.hit) { dmg = act.hit(b, dmg); if (dmg <= 0) return 0; }
      if (b.p2) dmg = dmg / 3;
      dmg = Math.ceil(dmg * (m.light === 'rag' ? 1.25 : 1) * (m.daze > 0 ? 1.3 : 1) * (m.ragFire > 0 ? 1.25 : 1));
      if (m.act === 5) return Math.max(0, Math.min(dmg, b.hp - 1));   // 마지막은 충돌·마무리 장면이 끝냄
      const floor = floorHp(b);
      return Math.max(0, Math.min(dmg, b.hp - (m.actT > MIN_ACT[m.act] ? floor : floor + 1)));
    }
    function locked() {
      const m = G.cx;
      return !!m && !!boss() && (m.intro < INTRO || !!m.cine);
    }
    function lockedStep() {
      const m = G.cx, b = boss();
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      G.shots = []; G.zones = []; G.waves = [];
      updatePlayer(NO_INPUT);
      m.t++;
      lights(b);
      if (m.intro < INTRO) { introStep(b); b.forceHide = m.hidden; return; }
      const c = m.cine;
      c.t++;
      c.step(b, c.t);
      b.forceHide = m.hidden;
      if (c.t >= c.len && m.cine === c) { m.cine = null; if (c.end) c.end(b); }
    }

    // 테스트창: 원하는 공연부터
    function jump(i) {
      const b = boss();
      if (!b) return;
      if (!G.cx) init(b);
      const m = G.cx;
      m.intro = INTRO; m.cine = null; m.finish = 0; m.done = false; m.tentOff = i === 5 ? 1 : 0; m.speakers = 1; m.rigs = 1;
      m.netTorn = false; m.hole = false; m.cracks = 0; m.light = i === 5 ? 'both' : 'boss';
      b.p2 = i >= 3; b.riding = false;
      b.hp = Math.ceil(b.max * [1, 0.66, 0.33, 1, 0.55, 0.1][i]);
      setAct(i);
    }

    const ctx = {
      api, G, rng, W, GROUND, lerp, clamp, emit, hurtPlayer, damageFoe, boss, fx, num, banner, say, quake, stop, body, overlap, box, burst, ring, dust, add,
      light, style, danger, trick, swingBox, struck, smack, go, k, breakAct, cine, jumpTo, floorHp,
    };
    const acts = Object.assign({}, actsA()(ctx), actsB()(ctx));

    return { update, takeHit, tick, locked, lockedStep, jump, floorHp };
  }

  create.ACTS = ACTS;
  Object.assign(create, { W, INTRO, FLOOR });
  if (typeof module !== 'undefined') module.exports = create;
  else root.CIRCUS = create;
})(this);
