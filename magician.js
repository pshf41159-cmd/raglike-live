/* 마술사 추랑이 — 완벽한 마술에 집착하는 추랑이. 방송 안 켠 라그를 조수로 섭외했습니다.
   아이디어결과/마술사추랑이_참여판.md 기준.
   조작은 이동·점프·대시·망치 하나(모아치기 3단계). 규칙은 "눌러 넣을수록 세게 튀어 오른다".
   여기는 공통 판정, 카드 뭉치, 채팅 투표, 막 전환. 개막~1페이즈는 magician-acts.js, 2페이즈와 마지막은 magician-p2.js. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && typeof require === 'function';
  const actsA = () => node ? require('./magician-acts.js') : root.MAGICIAN_ACTS;
  const actsB = () => node ? require('./magician-p2.js') : root.MAGICIAN_P2;

  const W = 640;
  const ACTS = [
    { id: 'intro', name: '개막 · 모자에서 나오기', hp: 1, floor: 1 },
    { id: 'card', name: '첫 번째 · 맨 위로 올라오는 카드', hp: 1, floor: 0.76 },
    { id: 'tricks', name: '컵·고리·톱·총알', hp: 0.76, floor: 0.45 },
    { id: 'which', name: '두 번째 · 어디서 올라올까요', hp: 0.45, floor: 0 },
    { id: 'choice', name: '2페이즈 · 마술사의 선택', hp: 1, floor: 0, p2: true },
    { id: 'finger', name: '마지막 · 손가락을 대 주세요', hp: 0.01, floor: 0, p2: true },
  ];

  const CHARGE = [0, 28, 56];                       // 모아치기 1·2·3단계
  const HEIGHT = [30, 62, 104, 138, 160, 172];      // 쌓은 횟수별 카드 높이: 허리, 머리, 천장
  const MAX_STACK = 5;
  const waitTime = (n) => Math.max(84, 150 - n * 14);
  const upTime = (n) => Math.max(64, 120 - n * 11);
  const BOTS = ['새벽반', '활추랑', '태도추랑', '해머교신도', '망치사랑', '눈팅추랑', '야근추랑'];

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, q) => a + (b - a) * q;
  const NO_MOUSE = { x: 320, y: 180, down: false, click: false, wheel: 0 };

  function create(api) {
    const { G, rng, emit, hurtPlayer, damageFoe, updatePlayer, NO_INPUT, GROUND } = api;
    const boss = () => G.foes.find((f) => f.kind === 'magician' && f.hp > 0);
    const sfx = (fx, n) => emit('magician', { fx, n: n || 0 });
    const quake = (n) => { G.quake = Math.max(G.quake || 0, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop || 0, n); };
    const around = (x, y, w, h) => ({ x: x - w / 2, y: y - h, w, h });

    function burst(x, y, r, color) { G.fx.push({ type: 'burst', x, y, r, color: color || '#ffe477', life: 18, t: 18, spokes: 12 }); }
    function say(text, t, color) { G.mg.line = { text, t: t || 120, color: color || '#ffeeb8' }; }
    function bubble(x, y, text, t) { G.mg.bubbles.push({ x, y, text, t: t || 70 }); }
    function hint(text) { G.mg.hint = text; }
    function pose(name, t) { const m = G.mg; m.pose = name; m.poseT = t || 0; }

    function resetPlayer(p, x) {
      Object.assign(p, {
        x, y: GROUND, vx: 0, vy: 0, onGround: true, attack: null, cast: null, plunge: false, dash: 0,
        attackBuf: 0, jumpBuf: 0, padT: 0, drop: 0, jumps: 0, hurtPose: 0, hidden: false, combo: 0,
        facing: x < 320 ? 1 : -1,
      });
    }

    function hurt(dmg, fromX) {
      const p = G.player, x = p.x, y = p.y;
      if (!hurtPlayer(dmg, fromX === undefined ? p.x : fromX)) return false;
      if (G.mg && G.mg.lock) { p.x = x; p.y = y; p.vx = p.vy = 0; }
      return true;
    }

    // 망치(또는 내리꽂기)가 그 자리를 때렸는지. 한 번 휘두를 때 대상마다 한 번만 셉니다.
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
      const d = a.def, reach = Math.max(d.reach, 40);
      const box = d.spin ? { x: p.x - reach, y: p.y - 20 - reach, w: reach * 2, h: reach * 2 }
        : { x: p.facing > 0 ? p.x - 8 : p.x + 8 - reach, y: p.y - p.h - d.up, w: reach, h: p.h + d.up };
      if (!hits(box)) return false;
      a.hitTargets.add(key);
      return true;
    }
    function touch(r) {
      const p = G.player, w = p.w || 24, h = p.h || 40;
      return p.x - w / 2 < r.x + r.w && p.x + w / 2 > r.x && p.y - h < r.y + r.h && p.y > r.y;
    }
    // 피해야 하는 것: 대시 중에는 빠져나갑니다.
    const hazard = (r, dmg, fromX) => G.player.dash === 0 && touch(r) && hurt(dmg, fromX);

    const floorHp = (b) => Math.max(1, Math.ceil(b.max * ACTS[G.mg.act].floor));

    // 마술이 깨졌을 때의 피해. 유물 배율과 상관없이 정해진 만큼 깎습니다.
    function smack(ratio) {
      const m = G.mg, b = boss();
      if (!b) return 0;
      const amount = Math.min(Math.max(1, Math.round(b.max * ratio)), b.hp - floorHp(b));
      b.flash = 6;
      if (amount <= 0) return 0;
      const old = G.hitSrc;
      m.special = amount;
      G.hitSrc = 'ghost';
      try { damageFoe(b, 1, Math.sign(b.x - G.player.x) || 1, 0); } finally { m.special = 0; G.hitSrc = old; }
      return amount;
    }

    // 망치 하나만 씁니다. 공격은 누르고 있으면 모으고, 놓을 때 휘두릅니다.
    function filter(input) {
      const m = G.mg;
      if (!m) return input;
      const taps = new Set(input.taps || []);
      const tapped = taps.has('attack');
      taps.delete('attack');
      const out = Object.assign({}, input, { attack: false, skill: false, skill2: false, swap: false, keyf: false, taps });
      if (input.dash || taps.has('dash')) m.charge = 0;
      if (input.attack) {
        m.charge++;
        if (m.charge === CHARGE[1]) sfx('charge', 2);
        if (m.charge === CHARGE[2]) sfx('charge', 3);
      } else if (m.charge > 0 || tapped) {
        m.swingLv = m.charge >= CHARGE[2] ? 3 : m.charge >= CHARGE[1] ? 2 : 1;
        m.charge = 0;
        out.attack = true;
        taps.add('attack');
      }
      return out;
    }

    // ---------- 채팅 투표 ----------
    function openVote(n, time, bias) {
      G.mg.vote = { n, t: time, max: time, bias: bias || 0, tally: new Array(n).fill(0), real: new Array(n).fill(0), who: {}, names: [], done: false };
      sfx('vote');
    }
    const counts = (v) => v.real.some((x) => x) ? v.real : v.tally;      // 진짜 채팅이 있으면 객석 표는 뺍니다.
    function ranking(v) {
      const c = counts(v);
      return c.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0] || (a[1] === v.bias - 1 ? -1 : b[1] === v.bias - 1 ? 1 : a[1] - b[1])).map((q) => q[1]);
    }
    function stepVote() {
      const v = G.mg.vote;
      if (!v || v.done) return;
      if (--v.t <= 0) { v.done = true; v.result = ranking(v); sfx('lock'); return; }
      if (v.t % 9 === 0 && v.t > 6) {      // 객석 추랑이가 번호판을 듭니다.
        const pick = v.bias && rng() < 0.55 ? v.bias - 1 : Math.floor(rng() * v.n);
        v.tally[pick]++;
        if (v.names.length < 5) v.names.push(BOTS[Math.floor(rng() * BOTS.length)]);
      }
    }
    function chat(text, who) {
      const m = G.mg;
      if (!m) return false;
      if (m.pressing !== undefined) m.pressing = Math.min(40, m.pressing + 1);
      const v = m.vote;
      if (!v || v.done) return false;
      const found = String(text).match(/[1-9]/g);
      if (!found) return false;
      const picks = found.map((x) => +x - 1).filter((i) => i < v.n);
      if (!picks.length) return false;
      const name = who || '익명';
      if (v.who[name] !== undefined) v.real[v.who[name]]--;        // 한 사람 한 표, 마감 전에는 바꿀 수 있습니다.
      v.who[name] = picks[0];
      v.real[picks[0]]++;
      if (v.names.indexOf(name) < 0 && v.names.length < 5) v.names.push(name);
      return true;
    }

    // ---------- 카드 뭉치: 눌러 넣을수록 세게 튀어 오른다 ----------
    const newDeck = (x) => ({ x, n: 0, state: 'idle', t: 0, cx: x, cy: GROUND - 30, squash: 0 });
    function deckStart(k, wait) { Object.assign(k, { state: 'wait', t: wait === undefined ? waitTime(k.n) : wait }); }
    function deckLaunch(k, lv, onBoss) {
      const m = G.mg, b = boss(), n = k.n;
      sfx('boom', n);
      quake(8 + n * 3 + lv * 2);
      stop(4 + n + lv);
      burst(k.x, GROUND - 60, 60 + n * 22);
      m.blast = { x: k.x, t: 0, n };
      k.n = 0;
      k.squash = 0;
      deckStart(k, waitTime(0) + 30);
      if (!onBoss) { say('…거긴 저 없는데요.', 80); return 0; }
      m.launch = { x: b.x, t: 0, n };
      m.bursts++;
      pose('fly', 56);
      return smack((0.028 + 0.024 * n) * (lv >= 3 ? 1.3 : 1));
    }
    // hooks: onBoss() 추랑이가 뭉치 위에 있는지, rose(deck) 카드가 올라오기 시작할 때
    function stepDeck(k, hooks) {
      const m = G.mg, p = G.player, h = hooks || {};
      if (k.squash > 0) k.squash--;
      if (k.state === 'wait') {
        if (--k.t <= 0) {
          const side = p.x < k.x ? -1 : 1;
          Object.assign(k, { state: 'up', t: upTime(k.n), age: 0, cx: clamp(k.x + side * 50, 50, 590), cy: GROUND - 26 });
          sfx('flick', k.n);
          if (h.rose) h.rose(k);
        }
      } else if (k.state === 'up') {
        k.age++;
        k.cy = lerp(k.cy, GROUND - HEIGHT[k.n], 0.22);
        if (swung('card' + k.x, around(k.cx, k.cy + 24, 40, 48))) {
          if (m.swingLv >= 2) { deckLaunch(k, m.swingLv, !h.onBoss || h.onBoss()); return; }
          const was = k.n;
          k.n = Math.min(MAX_STACK, k.n + 1);
          k.squash = 16;
          sfx('push', k.n);
          quake(3 + k.n * 2);
          stop(3);
          if (was === MAX_STACK - 1) say('한 번 더?', 70, '#ff8b9f');
          deckStart(k);
        } else if (--k.t <= 0) {
          if (k.n > 0) { k.state = 'strike'; k.t = 16; sfx('alarm'); }
          else deckStart(k, 60);
        }
      } else if (k.state === 'strike') {       // 놓치면 쌓인 힘을 라그가 전부 맞습니다.
        k.cx = lerp(k.cx, p.x, 0.25);
        k.cy = lerp(k.cy, p.y - 24, 0.25);
        if (--k.t <= 0) {
          burst(p.x, p.y - 24, 70, '#ff5f74');
          hurt(6 + k.n * 3, k.x);
          quake(10);
          m.missed++;
          k.n = 0;
          deckStart(k, waitTime(0));
        }
      }
    }

    // ---------- 막 ----------
    function newAct(i) {
      const m = G.mg, b = boss(), p = G.player;
      Object.assign(m, {
        act: i, actT: 0, st: 0, state: 'start', d: {}, line: null, bubbles: [], hint: null, lock: false, hush: false, barGone: false,
        decks: [], vote: null, stun: 0, stunWhy: null, chops: 0, launch: null, blast: null, charge: 0, pose: 'normal', poseT: 0, pressing: undefined,
      });
      G.shots = []; G.waves = []; G.zones = []; G.fields = [];
      G.layout = { width: W, plats: [], pads: [] };
      Object.assign(b, {
        x: 470, y: GROUND, vx: 0, vy: 0, rot: 0, dir: -1, state: 'rest', sq: 0,
        forcePose: null, forceHide: true, stun: 0, hurt: 0, flash: 0, p2: !!ACTS[i].p2,
      });
      p.hidden = false;
      p.invuln = Math.max(p.invuln, 60);
      acts[ACTS[i].id].enter(b, m.d);
    }

    function setState(state) { const m = G.mg; m.state = state; m.st = 0; }

    function advance() {
      const m = G.mg, b = boss();
      if (!b || m.cine) return;
      if (ACTS[m.act].id === 'finger') { transition('ending'); return; }
      if (m.act > 0) b.hp = Math.min(b.hp, floorHp(b));
      if (ACTS[m.act + 1].id === 'choice') { transition('phase2'); return; }
      sfx('snap');
      newAct(m.act + 1);
    }

    function transition(name) {
      const m = G.mg;
      Object.assign(m, { line: null, bubbles: [], hint: null, lock: true, vote: null, charge: 0 });
      m.cine = { name, t: 0, d: {} };
      G.player.attack = null;
      G.player.plunge = false;
    }

    function cineStep(b) {
      const m = G.mg, p = G.player, t = ++m.cine.t;
      p.y = GROUND;
      p.vx = p.vy = 0;
      if (m.cine.name === 'phase2') {
        if (t === 1) { pose('dazed'); sfx('squash'); quake(8); }
        if (t === 70) { pose('show'); say('지금까지는 리허설이었습니다.', 90); sfx('draw'); }
        if (t === 170) bubble(p.x, p.y - 78, '환불은?', 60);
        if (t === 230) say('무료 공연입니다.', 70);
        if (t >= 310) {
          m.cine = null;
          b.hp = b.max;
          newAct(ACTS.findIndex((a) => a.id === 'choice'));
        }
      } else if (m.cine.name === 'ending') {
        m.barGone = true;
        acts.finger.ending(b, m.cine.d, t);
      }
    }

    function finishBoss(b) {
      const m = G.mg, p = G.player;
      if (!m || m.done) return;
      m.done = true;
      resetPlayer(p, 320);
      p.invuln = Math.max(p.invuln, 120);
      G.shots = []; G.waves = []; G.zones = []; G.fields = [];
      const old = G.hitSrc, n = G.fx.length;
      G.hitSrc = 'ghost';
      try { damageFoe(b, 1e9, 1, 0); } finally { G.hitSrc = old; }
      G.fx = G.fx.filter((e, i) => i < n || e.type !== 'num');
      if (b.hp <= 0) G.mg = null;
    }

    function init(b) {
      G.mg = {
        t: 0, act: 0, actT: 0, st: 0, state: 'start', d: {}, cine: null, special: 0, done: false,
        line: null, bubbles: [], hint: null, mouse: NO_MOUSE, lock: false, hush: false, barGone: false,
        charge: 0, swingLv: 1, decks: [], vote: null, bursts: 0, missed: 0,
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
      b.forceHide = true;   // 추랑이는 magician-view.js가 그립니다.
    }

    function takeHit(b) {
      if (!G.mg) init(b);
      const m = G.mg;
      if (m.done) return b.hp;
      return m.special || 0;
    }

    function timers(m, input) {
      m.t++;
      m.actT++;
      m.st++;
      m.mouse = input && input.mouse ? input.mouse : NO_MOUSE;
      if (m.line && --m.line.t <= 0) m.line = null;
      for (const o of m.bubbles) o.t--;
      m.bubbles = m.bubbles.filter((o) => o.t > 0);
      if (m.poseT > 0 && --m.poseT === 0) m.pose = 'normal';
      if (m.launch && ++m.launch.t > 56) m.launch = null;
      if (m.blast && ++m.blast.t > 30) m.blast = null;
    }

    function step(b, input) {
      const m = G.mg, a = ACTS[m.act];
      stepVote();
      if (m.stun > 0) {
        m.stun--;
        if (m.chops < 4 && swung('boss', around(b.x, GROUND, 60, 74))) {   // 걸려 있는 동안은 직접 때립니다.
          m.chops++;
          sfx('squash');
          stop(2 + m.swingLv);
          burst(b.x, GROUND - 60, 40);
          smack(0.011 * (m.swingLv >= 3 ? 1.5 : m.swingLv === 2 ? 1.2 : 1));
        }
      }
      acts[a.id].step(b, m.d, input);
      if (G.mg !== m || m.cine || ACTS[m.act] !== a) return;
      if (a.id !== 'intro' && a.id !== 'finger' && b.hp <= floorHp(b) && !m.launch) advance();
    }

    function tick(input) {
      const m = G.mg, b = boss();
      if (!m) return;
      if (!b) { G.mg = null; return; }
      if (m.cine || m.lock) return;
      timers(m, input);
      step(b, input || NO_INPUT);
    }

    function locked() {
      const m = G.mg;
      return !!(m && boss() && (m.cine || m.lock));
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
      else step(b, inp);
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
      G, rng, emit, W, GROUND, clamp, lerp, around, HEIGHT, MAX_STACK,
      sfx, quake, stop, burst, say, bubble, hint, pose, hurt, hazard, touch, swung, smack,
      openVote, ranking, counts, newDeck, deckStart, stepDeck, deckLaunch,
      setState, advance, transition, finishBoss, resetPlayer, boss,
    };
    const acts = Object.assign({}, actsA()(ctx), actsB()(ctx));
    return { update, takeHit, tick, locked, lockedStep, jump, chat, filter };
  }

  Object.assign(create, { ACTS, W, CHARGE, HEIGHT, MAX_STACK });
  if (typeof module !== 'undefined') module.exports = create;
  else root.MAGICIAN = create;
})(this);
