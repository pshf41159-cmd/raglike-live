/* 음유시인 추랑이: 라그를 영웅담 속 악당으로 잡으러 온 음유시인. 싸움 전체가 한 곡이라 모든 것이 박자에 맞춰 돕니다.
   원안 지시서/음유시인-원안.md, 설계 지시서/음유시인-설계.md.
   규칙만 담당하고 그림과 소리는 bard-view.js. */
(function (root) {
  'use strict';
  const ACTS = [
    { id: 'bass', name: '1페이즈 · 낮은음 튕기기' },
    { id: 'barrel', name: '1페이즈 · 선술집 술통' },
    { id: 'wanted', name: '1페이즈 · 현상수배' },
    { id: 'carriage', name: '1페이즈 · 마차 돌진' },
    { id: 'echo', name: '1페이즈 · 영웅담 따라 하기' },
    { id: 'verse', name: '2페이즈 · 3절 (음표와 술통)' },
    { id: 'feint', name: '2페이즈 · 엇박' },
    { id: 'chorus', name: '2페이즈 · 후렴 (마차와 인장)' },
    { id: 'final', name: '마지막 · 도레미파솔라시' },
  ];
  const W = 640, INTRO = 600, FINAL_AT = 0.08, P1_SHARE = 1.5, P2_SHARE = 2.5;
  const HOLD_AT = 0.2;                      // 다섯 기술을 다 보여 주기 전에는 이 아래로 안 깎임
  const BEAT1 = 32, BEAT2 = 24;            // 1박의 길이(프레임). 112 → 150 BPM
  const WIN1 = 7, WIN2 = 6;                // 정박으로 치는 허용 오차(프레임)
  const FIRST = ['bass', 'barrel', 'wanted', 'carriage', 'echo'];
  const AGAIN = ['verse', 'feint', 'chorus', 'echo', 'verse', 'chorus', 'feint'];
  const CALL = { verse: '3절!', feint: '엇박!', chorus: '후렴!', echo: '4절!' };
  const SCALE = ['도', '레', '미', '파', '솔', '라', '시'];
  const ECHOES = [[0, 2, 3, 4], [0, 1, 2, 4], [0, 2, 4, 6], [0, 3, 4, 6], [0, 2, 4, 5, 6]];
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const fresh = () => ({
    move: null, data: {}, objs: [], rest: 0, quiet: 0, shouts: [], bubble: null, tavern: 0, glass: 0, circle: null, carriage: null,
    gray: 0, white: 0, bw: 0, torches: 0, barGone: false, done: false, stamp: null, prompt: false,
  });

  function create(api) {
    const { G, rng, hurtPlayer, damageFoe, emit, updatePlayer, NO_INPUT, GROUND } = api;
    const boss = () => G.foes.find((f) => f.kind === 'bard' && f.hp > 0);
    const beatLen = () => (G.bd.p2 ? BEAT2 : BEAT1);

    // ---------- 공통 도구 ----------
    const fx = (o) => G.fx.push(o);
    const sfx = (name, extra) => emit('bard', Object.assign({ fx: name }, extra));
    function shout(text, size, color, o) {
      const s = Object.assign({ text, size, color: color || '#fff', t: 0, life: 56, x: 320, y: 110, tilt: 0 }, o || {});
      G.bd.shouts.push(s);
      if (G.bd.shouts.length > 6) G.bd.shouts.shift();
      return s;
    }
    const bubble = (who, text, t) => { G.bd.bubble = { who, text, t: t || 90 }; };
    const quake = (n) => { G.quake = Math.max(G.quake, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop, n); };
    const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const rect = (cx, cy, w, h) => ({ x: cx - w / 2, y: cy - h / 2, w, h });
    const body = () => { const p = G.player; return { x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h }; };
    const burst = (x, y, r, color) => fx({ type: 'burst', x, y, r, t: 18, life: 18, color: color || '#ffd45e', spokes: 14 });
    const ring = (x, y, r, color) => fx({ type: 'ring', x, y, r, t: 16, color: color || '#ffd45e' });
    const dust = (x, y) => fx({ type: 'dust', x, y: y === undefined ? GROUND : y, t: 18, life: 18, big: true });
    const add = (o) => { o.t = 0; G.bd.objs.push(o); return o; };
    const toPlayer = (b) => Math.sign(G.player.x - b.x) || 1;
    function walkBoss(b, tx, v) {
      const dx = tx - b.x;
      b.y = GROUND; b.rot = 0;
      if (Math.abs(dx) <= v) { b.x = tx; b.forcePose = 'normal'; b.dir = toPlayer(b); return true; }
      b.x += Math.sign(dx) * v; b.dir = Math.sign(dx); b.forcePose = Math.floor(G.bd.t / 8) % 2 ? 'nod' : 'normal';
      return false;
    }
    // 라그의 반대쪽 자리
    const farSide = () => (G.player.x < W / 2 ? 530 : 110);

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
    function struck(o, r) {
      const sb = swingBox();
      if (!sb || !overlap(sb, r)) return false;
      const p = G.player, owner = p.attack || (G.bd.plungeSet = G.bd.plungeSet || {});
      if (!owner.bd) owner.bd = new Set();
      if (owner.bd.has(o)) return false;
      owner.bd.add(o);
      stop(3); emit('hit', { heavy: true }); fx({ type: 'spark', x: clamp(p.x + p.facing * 30, r.x, r.x + r.w), y: r.y + r.h / 2, t: 10, color: '#fff2a8' });
      return true;
    }
    function danger(o, r, dmg, fromX) {
      if (o && o.done) return false;
      if (!overlap(body(), r)) return false;
      if (!hurtPlayer(dmg, fromX === undefined ? r.x + r.w / 2 : fromX)) return false;
      if (o) o.done = true;
      missBeat();
      return true;
    }
    // 보스에게 직접 피해(역이용). ratio는 최대 체력의 비율.
    function smack(ratio, why) {
      const b = boss();
      if (!b) return;
      G.hitSrc = 'ghost';
      damageFoe(b, b.max * ratio * (b.p2 ? 0.5 : 1), Math.sign(b.x - G.player.x) || 1, 0);
      G.hitSrc = null;
      stop(7); quake(10); burst(b.x, b.y - 34, 70);
      emit('bonk');
      if (why) shout(why, 34, '#ffe45c', { y: 92 });
      G.bd.combo = Math.min(12, G.bd.combo + 2);
    }
    function missBeat() {
      const m = G.bd;
      if (m.combo > 0) sfx('sag');
      m.combo = Math.max(0, m.combo - 3);
    }

    // ---------- 박자 ----------
    // 정박에서 몇 프레임 벗어났는지
    function offBeat(clock) {
      const len = beatLen(), ph = ((clock % len) + len) % len;
      return Math.min(ph, len - ph);
    }
    const onBeat = (clock) => offBeat(clock) <= (G.bd.p2 ? WIN2 : WIN1);
    const measureBeat = () => Math.floor(G.bd.clock / beatLen()) % 4;   // 0~3, 2가 '셋', 3이 빈틈

    // 곡을 처음부터 다시 셉니다. 누른 시각도 같은 시계라 함께 지워야 Z가 계속 먹힙니다.
    function restartClock() { Object.assign(G.bd, { clock: 0, seen: -1, presses: [], pressAt: -99, swingGood: false }); }

    // 매 프레임(타격 정지 중에도) 곡이 흘러갑니다.
    function pulse(input) {
      const m = G.bd;
      if (!m || m.intro < INTRO || m.cine) return;
      m.clock++;
      const held = !!(input && input.attack), tapped = !!(input && input.taps && input.taps.has('attack'));
      // 누르는 순간만 셉니다(타격 정지 동안 남아 있는 tap은 한 번).
      if (((held && !m.prevAttack) || (tapped && !m.prevTap)) && m.clock - m.pressAt > 3) { m.pressAt = m.clock; m.presses.push(m.clock); }
      m.prevAttack = held; m.prevTap = tapped;
      const sixteenth = beatLen() / 4;
      if (m.clock % sixteenth === 0 && !m.quiet) emit('bard', { step: m.clock / sixteenth, level: m.move && m.move.id === 'final' ? 12 : m.combo, p2: !!m.p2 });
      if (m.quiet > 0) m.quiet--;
    }

    // ---------- 상태 ----------
    function init(b) {
      G.bd = Object.assign({ t: 0, intro: 0, cine: null, clock: 0, seen: -1, combo: 0, presses: [], pressAt: -99, prevAttack: false, prevTap: false, swing: null, swingGood: false, first: 0, again: 0, last: '', p2: false }, fresh());
      G.voted = true;   // 중간 시청자 투표는 곡을 끊어서 끕니다.
      G.layout = { width: W, plats: [], pads: [] };
      G.player.x = -20; G.player.facing = 1; G.player.vx = 0;
      Object.assign(b, { x: 700, y: GROUND - 86, dir: -1, forcePose: 'normal', rot: 0, sq: 0 });
    }

    // ---------- 기술 ----------
    function startMove(id) {
      const m = G.bd, b = boss(), len = beatLen(), now = Math.floor(m.clock / len);
      const at = m.p2 ? now + 1 : (Math.floor(now / 4) + 1) * 4;   // 1페이즈는 마디 첫 박에 맞춰 시작
      m.move = { id, at, n: -1 };
      m.data = {}; m.circle = null; m.prompt = false;
      Object.assign(b, { y: GROUND, rot: 0, sq: 0, forcePose: null, state: 'rest' });
      m.seen = now;
    }
    function done(rest) {
      const m = G.bd;
      m.move = null; m.data = {}; m.circle = null; m.carriage = null; m.tavern = 0; m.glass = 0; m.quiet = 0; m.prompt = false; m.stamp = null;
      m.objs = m.objs.filter((o) => o.k === 'shard');
      m.rest = rest === undefined ? (m.p2 ? 0 : 20) : rest;
      const b = boss();
      if (b) Object.assign(b, { y: GROUND, rot: 0, sq: 0, forcePose: null });
    }
    function nextMove(b) {
      const m = G.bd;
      if (!m.p2) {
        if (m.first < FIRST.length) return FIRST[m.first++];
        const list = FIRST.filter((x) => x !== m.last);
        return (m.last = list[Math.floor(rng() * list.length)]);
      }
      if (b.hp <= Math.ceil(b.max * FINAL_AT)) return 'final';
      const id = AGAIN[m.again++ % AGAIN.length];
      shout(CALL[id], 46, '#ffb02e', { y: 100, edge: '#5a1010' });
      sfx('choir', { n: m.again });
      return id;
    }

    // --- 물건 만들기 ---
    function fireNote(b, fast) {
      const len = beatLen(), dir = toPlayer(b), x0 = b.x + dir * 30;
      const v = clamp(Math.abs(G.player.x - x0) / (len * 2), 3.2, 8.5) * (fast ? 1.25 : 1);
      add({ k: 'note', x: x0, vx: dir * v, friendly: false });
      b.forcePose = 'swing'; b.dir = dir; sfx('twang'); quake(6); dust(x0);
    }
    function rollBarrel(b, fast) {
      const len = beatLen(), dir = toPlayer(b), x0 = b.x + dir * 26;
      const v = clamp(Math.abs(G.player.x - x0) / (len * 2), 3, 7) * (fast ? 1.7 : 1);
      add({ k: 'barrel', x: x0, vx: dir * v, fast: !!fast });
      sfx('roll');
    }
    function dropStamp(x, dmg) {
      const b = boss();
      G.bd.stamp = { x, t: 0 };
      sfx('slam'); quake(20); stop(6); dust(x - 30); dust(x + 30); burst(x, GROUND - 10, 90, '#d61f2c');
      if (Math.abs(G.player.x - x) < 46 && G.player.y > GROUND - 100) danger(null, body(), dmg, x);
      if (b && Math.abs(b.x - x) < 58) {
        b.forcePose = 'squash'; G.bd.data.flat = 40;
        smack(0.1, '왕명 취소!');
        bubble('boss', '잠깐! 저건 나잖아!', 70);
      }
    }

    // ---------- 물건 움직임 ----------
    function objStep(o) {
      const m = G.bd, b = boss(), len = beatLen();
      if (o.k === 'shard') { o.vy += o.g || 0.25; o.x += o.vx; o.y += o.vy; return o.y < 400; }
      if (!b) return false;
      if (o.k === 'note') {
        o.x += o.vx;
        if (o.friendly) {
          if (Math.abs(o.x - b.x) < 24) {
            smack(0.05);
            bubble('boss', '어허! 그건 네 파트가 아닌데?', 70);
            sfx('belly');
            return false;
          }
          return o.x > -60 && o.x < W + 60;
        }
        if (struck(o, rect(o.x, GROUND - 22, 40, 44))) {
          if (m.swingGood) { o.friendly = true; o.vx = (Math.sign(b.x - o.x) || 1) * 8.5; shout('도!', 40, '#fff27a', { x: clamp(o.x, 60, 580), y: 230 }); sfx('ding'); return true; }
          for (let i = 0; i < 6; i++) add({ k: 'shard', x: o.x, y: GROUND - 24, vx: (rng() - 0.5) * 5, vy: -2 - rng() * 3, c: '#ffd45e' });
          return false;
        }
        danger(o, rect(o.x, GROUND - 16, 26, 30), 10, o.x - o.vx * 4);
        return o.x > -60 && o.x < W + 60;
      }
      if (o.k === 'barrel') {
        o.x += o.vx;
        const dented = m.objs.find((d) => d.k === 'dented' && !d.dead);
        if (dented && o.fast && Math.abs(o.x - dented.x) < 28) {   // 둘째 통이 찌그러진 통을 밟고 날아감
          add({ k: 'flyer', x0: o.x, x: o.x, y: GROUND - 20 });
          sfx('crack'); shout('콰직!', 34, '#ffcf7a', { x: clamp(o.x, 60, 580), y: 220 });
          return false;
        }
        if (struck(o, rect(o.x, GROUND - 17, 36, 34))) {
          if (m.swingGood && !o.fast && !dented) { add({ k: 'dented', x: o.x, life: len * 4 }); sfx('dent'); shout('좋아!', 26, '#aef7e6', { x: clamp(o.x, 40, 600), y: 240 }); }
          else for (let i = 0; i < 8; i++) add({ k: 'shard', x: o.x, y: GROUND - 16, vx: (rng() - 0.5) * 6, vy: -2 - rng() * 4, c: '#9a6434' });
          return false;
        }
        danger(o, rect(o.x, GROUND - 14, 28, 26), o.fast ? 13 : 10, o.x - o.vx * 4);
        return o.x > -60 && o.x < W + 60;
      }
      if (o.k === 'dented') return o.t < o.life;
      if (o.k === 'flyer') {
        const q = o.t / 26;
        o.x = lerp(o.x0, b.x, q); o.y = GROUND - 20 - Math.sin(Math.PI * Math.min(1, q)) * 120;
        if (q < 1) return true;
        smack(0.07, '명중!');
        sfx('foam');
        for (let i = 0; i < 22; i++) add({ k: 'shard', x: b.x, y: GROUND - 40, vx: (rng() - 0.5) * 7, vy: -rng() * 5, c: i % 2 ? '#fff6d0' : '#e8b04a' });
        return false;
      }
      if (o.k === 'slash') {
        o.x += o.vx;
        if (struck(o, rect(o.x, GROUND - 26, 34, 52))) {
          const d = m.data;
          d.parry = (d.parry || 0) + 1; o.hit = true;
          shout(d.parry + '절!', 34 + d.parry * 8, '#fff27a', { y: 108 }); sfx('fanfare', { n: d.parry });
          if (d.parry >= 3) {
            smack(0.1, '줄이 끊어졌다!');
            d.stun = len * 4; b.forcePose = 'panic'; sfx('snap');
            bubble('boss', '내, 내 줄!', 70);
          }
          return false;
        }
        if (danger(o, rect(o.x, GROUND - 22, 20, 40), 14, o.x - o.vx * 4)) m.data.parry = 0;
        return o.x > -40 && o.x < W + 40;
      }
      if (o.k === 'knight') {
        const q = o.t / o.fly;
        o.x = lerp(o.x0, o.tx, Math.min(1, q)); o.y = lerp(150, GROUND, Math.min(1, q * q));
        if (q >= 0.85) danger(o, rect(o.x, o.y - 30, 44, 60), 18, o.x0);
        if (q >= 1 && !o.landed) { o.landed = true; quake(12); dust(o.x); sfx('glass'); }
        return o.t < o.fly + 30;
      }
      if (o.k === 'solfa') return solfaStep(o);
      return true;
    }

    // ---------- 마차 ----------
    function carriageStep(b) {
      const m = G.bd, c = m.carriage;
      if (!c) return;
      c.t++;
      if (c.state === 'wait') { b.x = c.x; b.y = GROUND - 78; b.dir = c.dir; b.forcePose = 'point'; return; }
      if (c.state === 'run' || c.state === 'back') {
        c.x += c.dir * c.v;
        b.x = clamp(c.x, -40, W + 40); b.y = GROUND - 78; b.dir = c.dir; b.forcePose = c.state === 'run' ? 'point' : 'strum';
        // 뒷바퀴는 돌아올 때 박자마다 튀어 땅을 찍습니다.
        const len = beatLen(), ph = (m.clock % len) / len;
        c.hop = c.state === 'back' ? Math.sin(ph * Math.PI) * 26 : 0;
        const wx = c.x - c.dir * 40;
        if (c.state === 'back') {
          if (m.clock % len === 0 && wx > -30 && wx < W + 30) { sfx('stomp'); quake(7); dust(wx); }
          if (struck(c, rect(wx, GROUND - 20 - c.hop * 0.4, 40, 44))) {
            if (m.swingGood) { crash(b, c, wx); return; }
            sfx('dent'); shout('박자가 아니야!', 18, '#c9c4dd', { x: clamp(wx, 80, 560), y: 230 });
          }
        }
        danger(c.hit, rect(c.x, GROUND - 26, 74, 46), 15, c.x - c.dir * 60);
      }
    }
    function crash(b, c, wx) {
      const m = G.bd;
      sfx('ding'); sfx('crash'); quake(18);
      add({ k: 'shard', x: wx, y: GROUND - 20, vx: -c.dir * 3, vy: -6, c: '#7a4a20', wheel: true });
      for (let i = 0; i < 18; i++) add({ k: 'shard', x: c.x + (rng() - 0.5) * 60, y: GROUND - 30, vx: (rng() - 0.5) * 6, vy: -1 - rng() * 5, c: i % 2 ? '#8c2233' : '#e0b84a' });
      m.carriage = null;
      m.data.fly = { x0: clamp(c.x, 80, 560), x1: clamp(c.x + c.dir * 120, 70, 570), t: 0 };
      shout('바퀴 빠졌다!', 36, '#ffe45c', { y: 92 });
    }

    // ---------- 마지막 도레미 ----------
    function solfaStep(o) {
      const m = G.bd, p = G.player, d = m.data;
      const q = o.t / o.fly;
      if (o.shape === 'seal') { o.x = o.tx; o.y = lerp(-30, GROUND - 30, Math.min(1.2, q)); }
      else { o.x = lerp(o.x0, o.tx, q); o.y = o.shape === 'knight' ? GROUND - 20 - Math.sin(Math.PI * Math.min(1, q)) * 110 : GROUND - 20; }
      if (struck(o, rect(o.x, o.y, 44, 44))) {
        shout(SCALE[d.n] + '!', 30 + d.n * 5, '#fff27a', { y: 108 }); sfx('solfa', { n: d.n });
        burst(o.x, o.y, 50);
        d.n++; d.waiting = false; m.combo = Math.min(12, m.combo + 1);
        return false;
      }
      if (o.t <= o.fly + 8) return true;
      // 놓치면 불협화음, 처음부터
      sfx('dissonance'); quake(14);
      shout('처음부터!', 30, '#ff6b6b', { y: 108 });
      p.invuln = 0; p.dash = 0;
      hurtPlayer(6, o.x);
      d.n = 0; d.waiting = false; d.again = beatLen() * 3;
      m.combo = 0;
      return false;
    }
    const SHAPES = ['note', 'barrel', 'seal', 'wheel', 'knight', 'note', 'slash'];
    function spawnSolfa(b) {
      const m = G.bd, d = m.data, p = G.player, len = beatLen();
      const shape = SHAPES[d.n], dir = toPlayer(b);
      // 망치가 닿는 거리(라그 앞 24px)에 정박에 도착합니다.
      add({ k: 'solfa', shape, x0: b.x + dir * 26, x: b.x, y: GROUND - 20, tx: p.x - dir * 24, fly: len * 2 });
      d.waiting = true; b.forcePose = 'strum'; b.dir = dir; sfx('twang');
    }
    function finalBeat(b) {
      const m = G.bd, d = m.data;
      if (d.stage === 'medley') {
        if (d.again > 0 || d.waiting) return;
        if (d.n >= SCALE.length) {
          d.stage = 'period'; d.st = 0; m.objs = []; m.quiet = 99999;
          bubble('boss', '마지막, 높은…', 80);
          return;
        }
        if (m.clock % (beatLen() * 2) === 0) spawnSolfa(b);
      }
    }

    // ---------- 기술표: beat(b, n)은 기술 시작 뒤 n번째 박, step(b)은 매 프레임 ----------
    const moves = {
      bass: {
        beat(b, n) {
          if (n === 0) { G.bd.data.side = farSide(); bubble('boss', '자아, 낮은 음부터 간다잉!', 80); }
          if (n % 4 === 1 && n < 12) { b.forcePose = 'sing'; sfx('creak'); }
          if (n % 4 === 2 && n < 12) fireNote(b);
          if (n === 13) done();
        },
        step(b) { if (G.bd.move.n < 2) walkBoss(b, G.bd.data.side, 8); else if (G.bd.move.n % 4 === 3) b.forcePose = 'nod'; },
      },
      barrel: {
        beat(b, n) {
          const m = G.bd;
          if (n === 0) { m.data.side = farSide(); bubble('boss', '주인장! 여기 한 통 더!', 80); sfx('paper'); }
          if (n >= 1 && n % 2 === 1 && n < 16) sfx('hey');
          if (n % 4 === 2 && n < 16) rollBarrel(b);
          if (n === 11 || n === 15) { rollBarrel(b, true); shout('헤이, 헤이!', 26, '#ffcf7a', { x: 320, y: 150 }); sfx('hey'); }
          if (n === 19) done();
        },
        step(b) {
          const m = G.bd;
          m.tavern = Math.min(1, m.tavern + 0.04);
          if (m.move.n < 2) walkBoss(b, m.data.side, 8); else b.forcePose = m.move.n % 4 === 2 ? 'point' : 'normal';
        },
      },
      wanted: {
        beat(b, n) {
          const m = G.bd;
          if (n === 0) bubble('boss', '들어라! 왕명으로 저놈을 잡아라!', 90);
          const k = n % 8;
          if (n < 16) {
            if (k === 0) { m.circle = { x: G.player.x, r: 110, lock: false, bounty: 100 }; sfx('paper'); }
            if (k >= 1 && k <= 5 && m.circle) { m.circle.bounty = [500, 1000, 3000, 9999, 9999][k - 1]; m.circle.r = 110 - k * 13; sfx('coin', { n: k }); }
            if (k === 6 && m.circle) { m.circle.lock = true; m.quiet = beatLen() / 2; m.data.drop = beatLen() / 2; }
          }
          if (n === 17) done();
        },
        step(b) {
          const m = G.bd, c = m.circle, d = m.data;
          if (c && !c.lock) c.x += clamp(G.player.x - c.x, -5, 5);
          if (d.drop > 0 && --d.drop === 0 && c) { dropStamp(c.x, 20); m.circle = null; }
          if (d.flat > 0) { d.flat--; b.forcePose = 'squash'; } else { b.forcePose = m.move.n % 4 === 3 ? 'nod' : 'point'; b.dir = toPlayer(b); }
        },
      },
      carriage: {
        beat(b, n) {
          const m = G.bd, c = m.carriage;
          if (n === 0) {
            const dir = G.player.x < W / 2 ? -1 : 1;   // 라그에게서 먼 쪽에서 나타남
            m.carriage = { state: 'wait', dir, x: dir > 0 ? 70 : W - 70, v: 0, t: 0, lit: 0, hit: {}, hop: 0 };
            m.carriage.x = dir > 0 ? 70 : W - 70;
            bubble('boss', '길을 비켜라아! 귀하신 시인 나가신다!', 100);
          }
          if (!c) return;
          if (n >= 1 && n <= 3) { c.lit = n; sfx('window'); }
          if (n === 4) { c.state = 'run'; c.v = 9; c.hit = {}; sfx('gallop'); }
          if (n === 8) { c.state = 'back'; c.dir = -c.dir; c.x = c.dir > 0 ? -90 : W + 90; c.v = 4.4; c.hit = {}; sfx('gallop'); }
          if (n === 16) done();
        },
        step(b) {
          const m = G.bd, f = m.data.fly;
          if (f) {
            f.t++;
            const q = Math.min(1, f.t / 40);
            b.x = lerp(f.x0, f.x1, q); b.y = GROUND - 78 - Math.sin(Math.PI * q) * 90 + 78 * q; b.rot = q < 1 ? q * Math.PI * 4 : 0;
            b.forcePose = q < 1 ? 'fly' : 'stun';
            if (f.t === 1) sfx('whistle');
            if (f.t === 40) { b.rot = 0; b.y = GROUND; smack(0.09, '고꾸라졌다!'); dust(b.x); }
            if (f.t > 40 + beatLen() * 3) done();
            return;
          }
          carriageStep(b);
        },
      },
      echo: {
        beat(b, n) {
          const m = G.bd, d = m.data;
          if (n === 0) {
            d.pattern = ECHOES[Math.floor(rng() * ECHOES.length)];
            d.lit = []; d.wrong = false; d.turn = false;
            bubble('boss', '내가 한 소절 부르면 따라 해 보거라~ ♪', 110); sfx('glassUp');
          }
          if (n === 4) { d.demo = m.clock; shout('잘 들어!', 26, '#cfe8ff', { y: 96 }); }
          if (n === 8) { d.demo = null; d.turn = true; d.from = m.clock; m.presses = m.presses.filter((t) => t >= m.clock - 9); shout('따라 쳐!', 34, '#fff27a', { y: 96 }); }
          if (n === 12) {
            d.turn = false;
            if (!d.wrong && d.lit.length === d.pattern.length) {
              smack(0.12, '쨍그랑!'); sfx('glass'); m.white = 8;
              for (let i = 0; i < 30; i++) add({ k: 'shard', x: 320 + (rng() - 0.5) * 180, y: 80 + rng() * 80, vx: (rng() - 0.5) * 5, vy: -rng() * 3, c: ['#ff6b8a', '#6bd0ff', '#ffe45c', '#9be37a'][i % 4] });
              bubble('boss', '아니, 내 노래를 왜 그렇게 잘 따라 불러?!', 80);
            } else {
              sfx('bong'); shout('땡!', 34, '#c9c4dd', { y: 108 });
              add({ k: 'knight', x0: 320, tx: G.player.x, x: 320, y: 150, fly: beatLen() * 2 });
            }
          }
          if (n === 15) done();
        },
        step(b) {
          const m = G.bd, d = m.data, eighth = beatLen() / 2;
          G.donateT = Math.max(G.donateT, 240);   // 후원 알림이 유리 음표를 가리지 않게
          m.glass = Math.min(1, m.glass + 0.05);
          b.x += clamp(320 - b.x, -8, 8); b.y += clamp(132 - b.y, -10, 10); b.dir = toPlayer(b);
          b.forcePose = d.demo !== null && d.demo !== undefined ? 'strum' : d.turn ? 'normal' : 'sing';
          if (d.demo !== null && d.demo !== undefined) {
            const t = m.clock - d.demo, slot = Math.floor(t / eighth);
            if (slot < 8 && slot !== d.played && d.pattern.includes(slot)) { d.played = slot; sfx('chime', { n: d.pattern.indexOf(slot) }); }
          }
          if (d.turn) {
            while (m.presses.length) {
              const at = m.presses.shift() - d.from, slot = Math.round(at / eighth);
              if (slot < 0 || slot > 7) continue;
              if (Math.abs(at - slot * eighth) <= (m.p2 ? WIN2 : WIN1) && d.pattern.includes(slot) && !d.lit.includes(slot)) { d.lit.push(slot); sfx('chime', { n: d.lit.length - 1 }); }
              else { d.wrong = true; sfx('sag'); }
            }
          }
        },
      },
      verse: {
        beat(b, n) {
          if (n === 0) G.bd.data.side = farSide();
          if (n >= 1 && n % 4 === 1 && n < 12) rollBarrel(b);
          if (n % 4 === 3 && n < 12) fireNote(b, true);
          if (n === 10) rollBarrel(b, true);
          if (n === 14) done();
        },
        step(b) { if (G.bd.move.n < 1) walkBoss(b, G.bd.data.side, 9); },
      },
      feint: {
        beat(b, n) {
          const m = G.bd, d = m.data;
          if (n === 0) { d.side = farSide(); d.parry = 0; d.wave = 0; bubble('boss', '용맹하아아아아안…', 70); }
          if (d.stun > 0) return;
          if (n >= 1 && n % 4 === 1 && d.wave < 3) { d.wait = beatLen() + Math.floor(rng() * beatLen() * 2); d.wave++; m.quiet = d.wait + 20; }
          if (n >= 14 && !d.wait && !m.objs.some((o) => o.k === 'slash')) done();
        },
        step(b) {
          const m = G.bd, d = m.data;
          if (d.stun > 0) { b.forcePose = 'stun'; if (--d.stun === 0) done(); return; }
          if (m.move.n < 1) { walkBoss(b, d.side, 12); return; }
          // 코앞에서 튕기면 받아칠 틈이 없어, 튕기기 전에 거리를 벌립니다.
          if (!(d.wait <= 18) && Math.abs(G.player.x - b.x) < 200) { walkBoss(b, farSide(), 11); return; }
          b.dir = toPlayer(b);
          if (d.wait > 0) {
            b.forcePose = m.t % (beatLen() + 7) < 8 ? 'nod' : 'sing';   // 깃털이 가짜 박자를 까딱임
            if (d.wait === 10) { d.glint = 10; sfx('glint'); }
            if (--d.wait === 0) {
              const x0 = b.x + b.dir * 30;
              add({ k: 'slash', x: x0, vx: b.dir * clamp(Math.abs(G.player.x - x0) / 14, 8, 34) });
              b.forcePose = 'swing'; sfx('ting'); shout('지금!', 30, '#ffffff', { x: clamp(b.x, 80, 560), y: 180, life: 22 });
            }
          }
          if (d.glint > 0) d.glint--;
        },
      },
      chorus: {
        beat(b, n) {
          const m = G.bd;
          if (n === 0) {
            const dir = G.player.x < W / 2 ? -1 : 1;
            m.carriage = { state: 'wait', dir, x: dir > 0 ? 70 : W - 70, v: 0, t: 0, lit: 3, hit: {}, hop: 0 };
            bubble('boss', '이건 어떠냐! 이것도!', 60);
          }
          const c = m.carriage;
          if (n === 2 && c) { c.state = 'run'; c.v = 10.5; c.hit = {}; sfx('gallop'); }
          if ((n === 4 || n === 10) && !m.data.fly) { m.circle = { x: G.player.x, r: 46, lock: true, bounty: 9999 }; m.data.drop = beatLen(); sfx('coin', { n: 5 }); }
          if (n === 6 && c) { c.state = 'back'; c.dir = -c.dir; c.x = c.dir > 0 ? -90 : W + 90; c.v = 5; c.hit = {}; sfx('gallop'); }
          if (n === 15 && !m.data.fly) done();
        },
        step(b) {
          const m = G.bd, d = m.data;
          if (d.drop > 0 && --d.drop === 0 && m.circle) { const x = m.circle.x; m.circle = null; dropStamp(x, 18); }
          if (d.flat > 0) d.flat--;
          moves.carriage.step(b);
        },
      },
      final: {
        beat(b, n) {
          const m = G.bd, d = m.data;
          if (n === 0) { d.stage = 'call'; d.n = 0; d.again = 0; d.st = 0; d.side = farSide(); bubble('boss', '그리하여 최후의 승자는 바로오오오…!', 110); sfx('choir', { n: 6 }); }
          if (n === 4) d.stage = 'medley';
          finalBeat(b);
        },
        step(b) {
          const m = G.bd, d = m.data, p = G.player;
          G.donateT = Math.max(G.donateT, 600);   // 마지막 노래는 알림 없이
          if (d.again > 0) d.again--;
          if (d.stage === 'call') walkBoss(b, d.side, 9);
          else if (d.stage === 'medley') { if (!d.waiting) b.forcePose = 'strum'; }
          else if (d.stage === 'period') {
            d.st++;
            b.forcePose = 'sing'; b.dir = toPlayer(b);
            // 거대한 마침표가 코앞까지 와서 멈춥니다.
            const k = clamp((d.st - 40) / 110, 0, 1);
            d.dot = { x: lerp(b.x, p.x + b.dir * -1 * -44, k), y: GROUND - 34, k };
            if (d.st > 150 && d.st % 56 === 0) sfx('heart');
            if (d.st === 170) { m.prompt = true; m.presses = []; }
            if (m.prompt && m.presses.length) ending(b);
          }
        },
      },
    };

    // ---------- 장면 ----------
    function cine(len, step, end) {
      const p = G.player, m = G.bd;
      p.attack = null; p.cast = null; p.plunge = false; p.dash = 0; p.vx = 0; p.vy = 0; p.y = GROUND; p.onGround = true;
      m.cine = { t: 0, len, step, end };
      G.shots = []; G.waves = [];
    }
    const walk = (p, to, v) => { const d = to - p.x; if (Math.abs(d) <= v) { p.x = to; p.vx = 0; return true; } p.x += Math.sign(d) * v; p.vx = Math.sign(d) * 1.2; p.facing = Math.sign(d); return false; };

    // 등장: 마차 → 류트 톡톡 → 덩굴·제목·도장·두루마리 → 하나 둘 셋 넷
    function introStep(b) {
      const m = G.bd, p = G.player, t = ++m.intro;
      b.rot = 0; b.sq = 0; b.dir = -1;
      if (t === 1) m.carriage = { state: 'wait', dir: -1, x: 720, v: 0, t: 0, lit: 0, hit: {}, hop: 0 };
      const c = m.carriage;
      if (t < 420) walk(p, 150, 1.6); else { p.vx = 0; p.facing = 1; }
      if (c) {
        if (t <= 200) { c.x = 720 - Math.min(1, t / 200) * 250; if (t % 16 === 0) sfx('clop'); }
        b.x = c.x; b.y = GROUND - 78;
      }
      b.forcePose = t < 210 ? 'normal' : t < 300 ? 'strum' : t < 420 ? 'sing' : 'point';
      if (t === 212 || t === 232) sfx('knock');
      if (t === 250 || t === 266 || t === 282) sfx('pluck', { n: (t - 250) / 16 });
      if (t === 300) bubble('boss', '옛날 옛적에~ 망치 든 얼간이가 살았더래~ ♪', 100);
      if (t === 330) { m.title = { t: 0 }; sfx('harp'); }
      if (m.title) { m.title.t++; if (m.title.t > 8 && m.title.t <= 72 && m.title.t % 8 === 0) sfx('drum'); if (m.title.t === 86) { sfx('slam'); quake(16); } if (m.title.t === 100) sfx('paper'); }
      if (t === 450) bubble('boss', '자, 박자 놓치면 목 날아간다! 하나, 둘, 셋, 넷!', 130);
      if (t === 488 || t === 488 + BEAT1 || t === 488 + BEAT1 * 2 || t === 488 + BEAT1 * 3) { sfx('click'); shout(['하나', '둘', '셋', '넷!'][(t - 488) / BEAT1], 34, '#fff27a', { y: 150, life: 26 }); }
      if (t >= INTRO) finishIntro(b);
    }
    function finishIntro(b) {
      const m = G.bd;
      m.intro = INTRO; m.title = null; m.bubble = null; m.carriage = null; m.objs = []; restartClock();
      Object.assign(b, { x: 500, y: GROUND, forcePose: null, rot: 0, dir: -1 });
      G.player.x = 150; G.player.invuln = 60;
      sfx('start');
    }

    // 1페이즈 끝: 류트를 헛짚고 음악이 끊김 → 흑백 → 발 구르기 → '몹시 빠르게!'
    function breakSong() {
      const m = G.bd;
      done(0);
      m.objs = [];
      cine(340, (b, t) => {
        const p = G.player;
        b.rot = 0; b.sq = 0; b.y = GROUND;
        b.dir = Math.sign(p.x - b.x) || -1;
        if (Math.abs(p.x - b.x) < 110 && t < 200) walk(p, clamp(b.x + (b.x < 320 ? 160 : -160), 20, 620), 2.6); else p.vx = 0;
        if (t === 1) { sfx('boing'); }
        if (t < 60) b.forcePose = 'panic';
        else if (t < 210) {
          m.gray = Math.min(1, (t - 60) / 30);
          b.forcePose = t % 18 < 9 ? 'nod' : 'normal';
          if (t % 18 === 0) { sfx('stamp'); quake(5); dust(b.x); }
          if (t === 110) bubble('boss', '에잇, 숨은 다 부르고 쉬면 되지!', 90);
        } else {
          b.forcePose = 'strum';
          if (t === 212) { sfx('quill'); shout('몹시 빠르게!', 56, '#ff5a3c', { y: 130, life: 100, tilt: -0.08, edge: '#2a0a0a' }); }
          if (t === 250) { sfx('torch'); quake(18); m.gray = 0; m.torches = 1; m.white = 10; }
          if (t >= 250 && t <= 310) b.hp = Math.max(b.hp, Math.ceil(b.max * (t - 250) / 60));
        }
      }, (b) => {
        b.p2 = true; b.hp = b.max; b.forcePose = null;
        m.p2 = true; restartClock(); m.gray = 0; m.torches = 1; m.again = 0;
        G.player.invuln = 40;
      });
    }

    // 마지막 한 방: 마침표가 류트를 꿰뚫고 추랑이를 유리창에 처박음
    function ending(b) {
      const m = G.bd;
      m.prompt = false;
      const from = { x: b.x, y: GROUND }, dot = Object.assign({}, m.data.dot);
      done(0);
      m.quiet = 99999;
      sfx('hammer'); quake(24); m.bw = 26; m.objs = [];
      cine(430, (b, t) => {
        b.dir = -1;
        m.glass = 1;
        if (t < 30) {
          m.data.dot = { x: lerp(dot.x, from.x, t / 30), y: lerp(dot.y, GROUND - 40, t / 30), k: 1 };
          b.x = from.x; b.y = from.y; b.forcePose = 'panic';
          if (t === 1) m.white = 10;
        } else if (t < 60) {
          const q = (t - 30) / 30;
          b.x = lerp(from.x, 320, q); b.y = lerp(GROUND, 150, q); b.rot = q * Math.PI * 4; b.forcePose = 'fly';
          m.data.dot = null;
        } else if (t < 210) {
          b.x = 320; b.y = 150; b.rot = 0; b.forcePose = 'squash';
          if (t === 60) { sfx('glass'); quake(18); m.white = 8; }
          if (t >= 70 && t < 130 && t % 3 === 0) add({ k: 'shard', x: 320 + (rng() - 0.5) * 220, y: 50 + rng() * 120, vx: (rng() - 0.5) * 3, vy: -1, c: ['#ff6b8a', '#6bd0ff', '#ffe45c', '#9be37a'][t % 4] });
          if (t === 110) bubble('boss', '내… 내 노래… 아직 후렴이 남았는데…', 96);
        } else {
          const q = Math.min(1, (t - 210) / 24);
          b.x = 320; b.y = lerp(150, GROUND, q * q); b.forcePose = 'down'; b.rot = 0;
          if (t === 234) { sfx('flop'); quake(10); dust(320); }
          if (t === 268) sfx('pipe');
          if (t === 296) { sfx('snapLast'); m.barGone = true; }
          if (t === 336) { m.stamp = { end: true, t: 0 }; sfx('slam'); quake(14); }
          if (t === 390) sfx('book');
        }
      }, (b) => {
        m.done = true;
        G.hitSrc = 'ghost'; damageFoe(b, 1e9, 1, 0); G.hitSrc = null;
      });
    }

    // ---------- 매 프레임 ----------
    function timers() {
      const m = G.bd;
      if (m.bubble && --m.bubble.t <= 0) m.bubble = null;
      for (const s of m.shouts) s.t++;
      m.shouts = m.shouts.filter((s) => s.t < s.life);
      if (m.stamp) m.stamp.t++;
      if (m.stamp && !m.stamp.end && m.stamp.t > 40) m.stamp = null;
      if (m.white > 0) m.white--;
      if (m.bw > 0) m.bw--;
    }
    function tick() {
      const m = G.bd, b = boss();
      if (!m) return;
      if (!b) { m.objs = []; return; }
      m.t++;
      timers();
      if (m.intro < INTRO || m.cine) return;
      // 새로 시작한 휘두름이 정박이었는지 기억합니다(눌렀던 때 기준).
      const a = G.player.attack;
      if (a && a !== m.swing) { m.swing = a; const at = m.clock - m.pressAt <= 16 ? m.pressAt : m.clock - a.t; m.swingGood = onBeat(at); }
      if (G.player.plunge && !a) m.swingGood = onBeat(m.pressAt);
      for (const o of m.objs.slice()) { o.t++; if (objStep(o) === false) o.dead = true; if (G.state !== 'play' || m.cine) return; }
      m.objs = m.objs.filter((o) => !o.dead);
      const id = m.move && m.move.id;
      if (!m.p2 && b.hp <= 1 && m.first >= FIRST.length) { breakSong(); return; }
      if (m.p2 && id !== 'final' && b.hp <= Math.ceil(b.max * FINAL_AT)) { done(0); startMove('final'); return; }
      if (!m.move) {
        b.y = Math.min(GROUND, b.y + 9); b.rot = 0;
        walkBoss(b, clamp(farSide(), 130, 510), m.p2 ? 6 : 3);
        if (--m.rest <= 0) startMove(nextMove(b));
        return;
      }
      const beat = Math.floor(m.clock / beatLen());
      while (m.move && m.seen < beat) {
        m.seen++;
        const n = m.seen - m.move.at;
        if (n >= 0) { m.move.n = n; moves[m.move.id].beat(b, n); }
      }
      if (m.move && m.move.n >= 0) moves[m.move.id].step(b);
    }
    function update(b) {
      if (!G.bd) init(b);
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      if (b.state === 'down') { b.t--; return; }
      b.stun = 0; b.poise = 0;
    }
    // 0보다 크면 그만큼 체력을 깎음, 0은 규칙이 대신 처리
    function takeHit(b, dmg) {
      if (!G.bd) init(b);
      const m = G.bd;
      if (m.done) return dmg;
      if (m.intro < INTRO || m.cine) return 0;
      if (m.move && m.move.id === 'final') return 0;
      if (G.hitSrc !== 'ghost') {
        const p = G.player, direct = !G.hitSrc && !!(p.attack || (p.plunge && !p.onGround));
        if (direct) {
          if (m.swingGood) {
            m.combo = Math.min(12, m.combo + 1);
            dmg *= 1 + Math.min(10, m.combo) * 0.05;
            shout('좋아!', 20 + Math.min(10, m.combo), '#aef7e6', { x: clamp(b.x, 60, 580), y: 200, life: 26 });
            sfx('good', { n: m.combo });
          } else { dmg *= 0.7; missBeat(); }
          if (measureBeat() === 3) { dmg *= 1.3; shout('빈틈!', 18, '#ffb02e', { x: clamp(b.x + 30, 60, 580), y: 232, life: 26 }); }
        }
        dmg /= m.p2 ? P2_SHARE : P1_SHARE;
      }
      dmg = Math.ceil(dmg);
      const floor = m.p2 ? Math.ceil(b.max * (m.again < 3 ? HOLD_AT : FINAL_AT)) : m.first < FIRST.length ? Math.ceil(b.max * HOLD_AT) : 1;
      const out = Math.max(0, Math.min(dmg, b.hp - floor));
      if (!out && floor > 1 && m.t - (m.saidAt || -999) > 150) { m.saidAt = m.t; bubble('boss', '아직 곡이 안 끝났어~ ♪', 70); }
      return out;
    }
    const locked = () => !!G.bd && !!boss() && (G.bd.intro < INTRO || !!G.bd.cine);
    function lockedStep() {
      const m = G.bd, b = boss();
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      G.shots = []; G.zones = []; G.waves = [];
      updatePlayer(NO_INPUT);
      m.t++;
      timers();
      for (const o of m.objs.slice()) { o.t++; if (objStep(o) === false) o.dead = true; }
      m.objs = m.objs.filter((o) => !o.dead);
      if (m.intro < INTRO) { introStep(b); return; }
      const c = m.cine;
      c.t++;
      c.step(b, c.t);
      if (c.t >= c.len && m.cine === c) { m.cine = null; if (c.end) c.end(b); }
    }

    // 테스트창: 원하는 곳부터
    function jump(i) {
      const b = boss();
      if (!b) return;
      if (!G.bd) init(b);
      const m = G.bd, id = ACTS[i].id, live = i >= FIRST.length;
      finishIntro(b);
      Object.assign(m, fresh(), { cine: null, intro: INTRO });
      restartClock();
      G.layout = { width: W, plats: [], pads: [] };
      b.p2 = live; m.p2 = live; m.torches = live ? 1 : 0;
      m.first = live ? FIRST.length : i + 1; m.last = id; m.again = id === 'final' ? 3 : Math.max(0, AGAIN.indexOf(id) + 1);
      b.hp = id === 'final' ? Math.ceil(b.max * FINAL_AT) : b.max;
      G.player.x = 180; G.player.facing = 1; G.player.invuln = 60;
      startMove(id);
    }

    return { update, takeHit, tick, pulse, locked, lockedStep, jump };
  }

  create.ACTS = ACTS;
  Object.assign(create, { W, INTRO, FINAL_AT, BEAT1, BEAT2, SCALE });
  if (typeof module !== 'undefined') module.exports = create;
  else root.BARD = create;
})(this);
