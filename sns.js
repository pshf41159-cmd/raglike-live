/* SNS 추랑이 — 방송 안 켠 스트리머를 저격해서 먹고사는 계정주.
   아이디어결과/SNS추랑이_해머판.md 기준.
   조작은 이동·점프·대시·망치 하나(모아치기 3단계). 규칙은 "쌓인 만큼 돌려줘".
   여기는 게시물·논란 음식·기절·망치 판정, 막 전환, 처치. 막별 공격은 sns-moves.js와 sns-live.js. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && typeof require === 'function';
  const actsA = () => node ? require('./sns-moves.js') : root.SNS_MOVES;
  const actsB = () => node ? require('./sns-live.js') : root.SNS_LIVE;

  const W = 640;
  const ACTS = [
    { id: 'intro', name: '개막 · 빈 의자', hp: 1, floor: 1 },
    { id: 'couple', name: '첫 번째 · 한눈파는 남자친구', hp: 1, floor: 0.78 },
    { id: 'ice', name: '두 번째 · 얼음물 챌린지', hp: 0.78, floor: 0.56 },
    { id: 'fine', name: '세 번째 · 괜찮아', hp: 0.56, floor: 0.34 },
    { id: 'link', name: '네 번째 · 낚시 링크', hp: 0.34, floor: 0 },
    { id: 'combo', name: '2페이즈', hp: 1, floor: 0, p2: true },
    { id: 'final', name: '마지막 · 7초 줄게', hp: 0.01, floor: 0, p2: true },
  ];

  const POST_TIME = 420;                    // 맨 아래 장은 7초
  const FOOD_TIME = 180;                    // 급해명은 3초
  const CHARGE = [0, 28, 56];               // 모아치기 1·2·3단계가 되는 프레임
  const POWER = [1, 1.25, 1.6];
  const FOODS = [
    { id: 'mint', ask: '민트초코 치약 맛이라며. 왜 두 통 샀어?', answer: '원 플러스 원이었어.' },
    { id: 'pizza', ask: '파인애플 싫다더니 다 먹었네?', answer: '내 돈 냈잖아.' },
    { id: 'bread', ask: '붕어빵 꼬리부터 먹는다며.', answer: '봉투에서 저쪽이 먼저 나왔어.' },
  ];

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, q) => a + (b - a) * q;
  const NO_MOUSE = { x: 320, y: 180, down: false, click: false, wheel: 0 };

  function create(api) {
    const { G, rng, emit, hurtPlayer, damageFoe, updatePlayer, NO_INPUT, GROUND } = api;
    const boss = () => G.foes.find((f) => f.kind === 'sns' && f.hp > 0);
    const sfx = (fx, n) => emit('sns', { fx, n: n || 0 });
    const quake = (n) => { G.quake = Math.max(G.quake || 0, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop || 0, n); };
    const around = (x, y, w, h) => ({ x: x - w / 2, y: y - h, w, h });

    function burst(x, y, r, color) { G.fx.push({ type: 'burst', x, y, r, color: color || '#ff8fc1', life: 18, t: 18, spokes: 14 }); }
    function say(text, t, color) { G.sx.line = { text, t: t || 120, color: color || '#ffe0ef' }; }
    function bubble(x, y, text, t) { G.sx.bubbles.push({ x, y, text, t: t || 70 }); }
    function hint(text) { G.sx.hint = text; }
    function pose(name, t) { const m = G.sx; m.pose = name; m.poseT = t || 0; }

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
      if (G.sx && G.sx.lock) { p.x = x; p.y = y; p.vx = p.vy = 0; }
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
      const d = a.def, reach = Math.max(d.reach, 38);
      const box = d.spin ? { x: p.x - reach, y: p.y - 20 - reach, w: reach * 2, h: reach * 2 }
        : { x: p.facing > 0 ? p.x - 6 : p.x + 6 - reach, y: p.y - p.h - d.up, w: reach, h: p.h + d.up };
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

    const floorHp = (b) => Math.max(1, Math.ceil(b.max * ACTS[G.sx.act].floor));

    // 게시물과 해명으로 주는 피해. 유물 배율과 상관없이 정해진 만큼 깎습니다.
    function smack(ratio) {
      const m = G.sx, b = boss();
      if (!b) return;
      const amount = Math.min(Math.round(b.max * ratio), b.hp - floorHp(b));
      b.flash = 6;
      if (amount <= 0) return;
      const old = G.hitSrc;
      m.special = amount;
      G.hitSrc = 'ghost';
      try { damageFoe(b, 1, Math.sign(b.x - G.player.x) || 1, 0); } finally { m.special = 0; G.hitSrc = old; }
    }

    // 망치 하나만 씁니다. 공격은 누르고 있으면 모으고, 놓을 때 휘두릅니다.
    function filter(input) {
      const m = G.sx;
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

    // ---------- 게시물 ----------
    function post(x) {
      G.sx.falling.push({ x: clamp(x, 50, 590), y: -30, vy: 1 });
      sfx('ding');
    }
    function land(x) {
      const m = G.sx;
      let s = m.stacks.find((q) => Math.abs(q.x - x) < 44);
      if (s) s.n = Math.min(6, s.n + 1);
      else m.stacks.push(s = { id: ++m.uid, x, n: 1, t: POST_TIME });
      sfx('stack', Math.min(3, s.n));
    }
    function sendStack(x, n, lv) {
      G.sx.flying.push({ x, y: GROUND - 30, n, lv, v: [8, 11, 15][lv - 1], t: 0 });
      sfx('whoosh');
      stop(2 + lv);
      if (lv === 3) quake(8);
    }
    function impact(f) {
      const m = G.sx, b = boss();
      const n = Math.min(6, f.n);
      sfx(n >= 3 ? 'boom' : n === 2 ? 'bonk' : 'smack');
      burst(b.x, GROUND - 46, 40 + n * 18, '#fff3c9');
      quake(5 + n * 2);
      stop(3 + n);
      m.hits.push({ n: f.n, lv: f.lv });
      smack(0.022 * n * POWER[f.lv - 1]);
      if (m.stun > 0) return;                       // 기절해 있으면 그대로 더 맞습니다.
      const dir = Math.sign(b.x - G.player.x) || 1;
      if (n >= 3) stun(170, 'post', dir);
      else if (n === 2) { b.x = clamp(b.x + dir * 90, 60, 580); pose('hit', 40); }
      else pose('face', 30);
    }

    function stun(t, why, dir) {
      const m = G.sx, b = boss();
      m.stun = t;
      m.stunWhy = why;
      m.chops = 0;
      m.guard = false;
      if (why === 'post' && dir) { b.x = dir > 0 ? 576 : 64; sfx('thud'); quake(12); }
      pose(why === 'coffee' ? 'cupko' : 'dizzy');
      const A = acts[ACTS[m.act].id];
      if (A.calm) A.calm(b, m.d);
    }

    function stepPosts() {
      const m = G.sx, b = boss(), p = G.player;
      for (const s of m.falling) {
        s.vy = Math.min(9, s.vy + 0.4);
        s.y += s.vy;
        if (s.y >= GROUND) { s.done = true; land(s.x); }
      }
      m.falling = m.falling.filter((s) => !s.done);

      for (const s of m.stacks) {
        if (swung('st' + s.id, around(s.x, GROUND, 42, 14 + s.n * 9))) {
          s.done = true;
          sendStack(s.x, s.n, m.swingLv);
        } else if (--s.t <= 0) {
          s.done = true;
          const kind = m.foodNo++ % 3;
          m.foods.push({ id: ++m.uid, kind, x: clamp(s.x, 90, 550), t: FOOD_TIME, pts: 0, hurtT: 0 });
          sfx('alarm');
          say(FOODS[kind].ask, 120, '#ff8b9f');
        }
      }
      m.stacks = m.stacks.filter((s) => !s.done);

      for (const f of m.flying) {
        f.t++;
        const dx = b.x - f.x;
        f.x += Math.sign(dx) * Math.min(Math.abs(dx), f.v);
        f.y = lerp(f.y, GROUND - 46, 0.2);
        if (Math.abs(b.x - f.x) < 20) { f.done = true; impact(f); }
      }
      m.flying = m.flying.filter((f) => !f.done);

      // ---------- 급해명: 부푸는 논란 음식 ----------
      for (const f of m.foods) {
        if (f.hurtT > 0) f.hurtT--;
        if (swung('fd' + f.id, around(f.x, GROUND, 84, 92))) {
          f.pts += m.swingLv;
          f.hurtT = 10;
          sfx('pop');
          stop(3);
          if (f.pts >= 3) {
            f.done = true;
            sfx('boom');
            quake(14);
            stop(8);
            burst(f.x, GROUND - 46, 110, '#aef0ff');
            m.splat.push({ kind: f.kind, x: f.x, t: 0 });
            say(FOODS[f.kind].answer, 110, '#8be8a8');
            bubble(p.x, p.y - 78, '해명', 40);
            m.answers++;
            smack(0.045);
            if (ACTS[m.act].p2 && m.stun === 0) stun(130, 'food');
            else if (m.stun === 0) pose('face', 36);
          }
          continue;
        }
        if (--f.t <= 0) {
          f.done = true;
          sfx('crash');
          quake(18);
          burst(f.x, GROUND - 50, 150, '#ff5f74');
          m.stacks = [];
          m.falling = [];
          m.missed++;
          hurtPlayer(18, f.x);
          say('급해명 실패', 80, '#ff5f74');
        }
      }
      m.foods = m.foods.filter((f) => !f.done);
      for (const s of m.splat) s.t++;
      m.splat = m.splat.filter((s) => s.t < 30);
    }

    // 추랑이를 직접 때리기: 평소엔 휴대폰으로 정수리를 가립니다.
    function stepBoss(b) {
      const m = G.sx;
      if (m.stun > 0) {
        if (--m.stun === 0) { m.guard = true; pose('type'); }
      }
      if (!swung('boss', around(b.x, GROUND, 58, 74))) return;
      if (m.stun > 0) {
        if (m.chops >= 5) return;
        m.chops++;
        sfx('bonk');
        stop(2 + m.swingLv);
        burst(b.x, GROUND - 66, 40, '#ffe45c');
        smack(0.012 * POWER[m.swingLv - 1]);
      } else if (!m.guard) {
        sfx('boom');
        stop(8);
        smack(0.03 * POWER[m.swingLv - 1]);
        stun(180, 'coffee');
      } else {
        sfx('block');
        stop(2);
        pose('cover', 30);
        bubble(b.x, GROUND - 100, '휴대폰 가드', 36);
      }
    }

    // ---------- 막 ----------
    function newAct(i) {
      const m = G.sx, b = boss(), p = G.player;
      Object.assign(m, {
        act: i, actT: 0, st: 0, state: 'start', d: {}, line: null, bubbles: [], hint: null,
        lock: false, hush: false, barGone: false, stun: 0, chops: 0, guard: true,
        stacks: [], falling: [], flying: [], foods: [], splat: [], charge: 0, pose: 'type', poseT: 0,
        song: ACTS[i].p2 ? 'sns2' : 'sns1',
      });
      G.shots = []; G.waves = []; G.zones = []; G.fields = [];
      G.layout = { width: W, plats: [], pads: [] };
      Object.assign(b, {
        x: 500, y: GROUND, vx: 0, vy: 0, rot: 0, dir: -1, state: 'rest', sq: 0,
        forcePose: null, forceHide: true, stun: 0, hurt: 0, flash: 0, p2: !!ACTS[i].p2,
      });
      p.hidden = false;
      p.invuln = Math.max(p.invuln, 50);
      acts[ACTS[i].id].enter(b, m.d);
    }

    function advance() {
      const m = G.sx, b = boss();
      if (!b || m.cine) return;
      if (ACTS[m.act].id === 'final') { transition('ending'); return; }
      if (m.act > 0) b.hp = Math.min(b.hp, floorHp(b));
      if (ACTS[m.act + 1].id === 'combo') { transition('phase2'); return; }
      sfx('ding');
      newAct(m.act + 1);
    }

    function transition(name) {
      const m = G.sx;
      Object.assign(m, { line: null, bubbles: [], hint: null, lock: true, stacks: [], falling: [], flying: [], foods: [], splat: [], charge: 0 });
      m.cine = { name, t: 0, d: {} };
      G.player.attack = null;
      G.player.plunge = false;
    }

    function cineStep(b, input) {
      const m = G.sx, p = G.player, t = ++m.cine.t;
      p.y = GROUND;
      p.vx = p.vy = 0;
      if (m.cine.name === 'phase2') {
        if (t === 1) { pose('broken'); sfx('crash'); quake(8); }
        if (t === 80) { pose('second'); sfx('clink'); }
        if (t === 90) bubble(p.x, p.y - 78, '그건 뭔데.', 70);
        if (t === 170) say('나한테 제보하는 계정.', 90);
        if (t === 260) { pose('dual'); sfx('ding'); }
        if (t === 270) say('하나씩 답변 부탁드릴게.', 80);
        if (t === 350) bubble(p.x, p.y - 78, '너나 하나씩 올려.', 70);
        if (t >= 420) {
          m.cine = null;
          b.hp = b.max;
          newAct(ACTS.findIndex((a) => a.id === 'combo'));
        }
      } else if (m.cine.name === 'ending') {
        m.barGone = true;
        acts.final.ending(b, m.cine.d, t, input);
      }
    }

    function finishBoss(b) {
      const m = G.sx, p = G.player;
      if (!m || m.done) return;
      m.done = true;
      resetPlayer(p, 320);
      p.invuln = Math.max(p.invuln, 120);
      G.shots = []; G.waves = []; G.zones = []; G.fields = [];
      const old = G.hitSrc, n = G.fx.length;
      G.hitSrc = 'ghost';
      try { damageFoe(b, 1e9, 1, 0); } finally { G.hitSrc = old; }
      G.fx = G.fx.filter((e, i) => i < n || e.type !== 'num');
      if (b.hp <= 0) G.sx = null;
    }

    function init(b) {
      G.sx = {
        t: 0, act: 0, actT: 0, st: 0, state: 'start', d: {}, cine: null, special: 0, done: false, uid: 0,
        line: null, bubbles: [], hint: null, lock: false, mouse: NO_MOUSE,
        hush: false, barGone: false, held: false, paused: false, swingLv: 1, charge: 0,
        stacks: [], falling: [], flying: [], foods: [], splat: [], foodNo: 0, hits: [], answers: 0, missed: 0,
      };
      G.voted = true;   // 중간 투표는 이 보스전의 규칙과 겹쳐 끕니다.
      resetPlayer(G.player, 160);
      newAct(0);
    }

    function update(b) {
      if (b.state === 'down' || b.hp <= 0) { if (b.t > 0) b.t--; return; }
      if (!G.sx) init(b);
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      b.stun = b.poise = 0;
      b.vx = b.vy = 0;
      b.forceHide = true;   // 추랑이는 sns-view.js가 더 크게 그립니다.
    }

    function takeHit(b) {
      if (!G.sx) init(b);
      const m = G.sx;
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
      if (m.poseT > 0 && --m.poseT === 0) m.pose = m.stun > 0 ? 'dizzy' : 'type';
    }

    function step(b, input) {
      const m = G.sx, a = ACTS[m.act];
      if (a.id !== 'intro' && a.id !== 'final') { stepPosts(); stepBoss(b); }
      if (G.sx !== m || m.cine) return;
      if (a.id !== 'intro' && a.id !== 'final' && b.hp <= floorHp(b) && !m.flying.length) { advance(); return; }
      acts[a.id].step(b, m.d, input);
    }

    function tick(input) {
      const m = G.sx, b = boss();
      if (!m) return;
      if (!b) { G.sx = null; return; }
      if (m.cine || m.lock) return;
      timers(m, input);
      step(b, input || NO_INPUT);
    }

    function locked() {
      const m = G.sx;
      return !!(m && boss() && (m.cine || m.lock));
    }

    function lockedStep(input) {
      const m = G.sx, b = boss();
      if (!m || !b) return;
      const inp = input || NO_INPUT;
      timers(m, inp);
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      updatePlayer(NO_INPUT);
      if (G.state !== 'play' || G.sx !== m) return;
      if (m.cine) cineStep(b, inp);
      else step(b, inp);
    }

    // 시청자 채팅은 이 보스의 규칙에 쓰지 않습니다.
    const chat = () => false;

    function jump(i) {
      const b = boss();
      if (!b || !Number.isInteger(i) || !ACTS[i]) return;
      if (!G.sx) init(b);
      const m = G.sx;
      m.cine = null; m.done = false; m.special = 0;
      G.hitstop = 0;
      G.fx = [];
      b.hp = Math.max(1, Math.ceil(b.max * ACTS[i].hp));
      resetPlayer(G.player, 160);
      newAct(i);
    }

    const ctx = {
      G, rng, emit, W, GROUND, clamp, lerp, around, POST_TIME,
      sfx, quake, stop, burst, say, bubble, hint, pose, hurt, hazard, touch, swung, smack, post, sendStack,
      advance, transition, finishBoss, resetPlayer, boss,
    };
    const acts = Object.assign({}, actsA()(ctx), actsB()(ctx));
    return { update, takeHit, tick, locked, lockedStep, jump, chat, filter };
  }

  Object.assign(create, { ACTS, W, POST_TIME, FOOD_TIME, CHARGE, FOODS });
  if (typeof module !== 'undefined') module.exports = create;
  else root.SNS = create;
})(this);
