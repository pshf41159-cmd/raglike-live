/* 겜블러 추랑이: 다섯 막짜리 보스. 규칙만 담당하고 그림은 gambler-view.js가 그립니다.
   sim.js가 create(api)로 만들고, 보스 갱신(update)·피격(takeHit)·매 프레임(tick)에서 부릅니다. */
(function (root) {
  'use strict';
  // from: 그 막이 시작되는 체력 비율 (1·2막과 3~5막은 서로 다른 체력바)
  const ACTS = [
    { name: '1막 · 베팅과 행운 빚', from: 1 },
    { name: '2막 · 칩 정산', from: 0.5 },
    { name: '3막 · 법칙 도박', from: 1 },   // 여기부터 2페이즈(체력 가득)
    { name: '4막 · 되감기', from: 0.62 },
    { name: '5막 · 그림자', from: 0.22 },
  ];
  const LABEL = { dashR: '오른쪽 대시', dashL: '왼쪽 대시', jump: '점프', attack: '공격', skill: '스킬' };
  const LAWS = ['floor', 'gravity', 'time', 'friction', 'edge'];
  const LAW_NAME = { floor: '바닥', gravity: '중력', time: '시간', friction: '마찰력', edge: '공간의 경계' };
  const GAPS = [[190, 300], [690, 800]];
  const DEBT_MAX = 4, LOOP = 360, LAW_HITS = 2, DEVICE_X = 500;
  const TELL = { cards: 40, dice: 46, call: 50, trap: 40, smash: 80, eat: 90, claw: 34 };
  const quick = (move) => Math.max(18, Math.round(TELL[move] * 0.55));   // 2페이즈 예비 동작
  // 4막에서 되풀이되는 6초 동안의 공격 순서(외울 수 있어야 하므로 고정)
  const LOOP_MOVES = { 45: 'dice', 90: 'cards', 140: 'cards', 190: 'dice', 240: 'cards', 290: 'dice', 335: 'cards' };
  const CARDS = ['♠', '♥', '♦', '♣'];

  function create(api) {
    const { G, rng, shoot, wave, spawnFoe, hurtPlayer, damageFoe, emit, physics, GROUND, DASH_TIME } = api;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const fx = (o) => G.fx.push(o);
    const num = (x, y, text, color, t) => fx({ type: 'num', x, y, text, t: t || 50, color: color || '#fff' });
    const say = (b, text, color, t) => { if (!G.gm.mute) num(b.x, b.y - b.h * b.scale - 30, text, color || '#ffe9a8', t || 90); };
    const banner = (text, color) => fx({ type: 'banner', text, t: 90, life: 90, color: color || '#ffd45e' });
    const boss = () => G.foes.find((f) => f.kind === 'gambler' && f.hp > 0);
    const floorHp = (b, act) => (act === 1 ? 1 : act < 4 ? Math.round(b.max * ACTS[act + 1].from) : 0);

    function init(b) {
      G.gm = {
        act: 0, t: 0, baseScale: b.scale, prev: {}, hist: [],
        bet: null, betCd: 200, debt: 0, dodgeCd: 0, invert: 0, pit: null, unlucky: false,
        pot: 0, stack: 0, mult: 1, broken: 0, eat: 0, interrupt: 0, smashCd: 300,
        law: null, lawT: 90, lawHits: 0, lawCd: 0, lawIdx: 0, gaps: null, lowG: false, ice: false, wrap: false, warp: false, warpNow: 1,
        k: 0, cycle: 0, rec: [], echoes: [], echoNow: [], ceil: 0, snap: null, hitAt: {}, syncCd: 0,
        intro: 0, mute: false, noBar: false, noName: false, dark: false,
      };
      G.voted = true;   // 중간 시청자 투표는 이 보스전의 규칙과 겹쳐 끕니다.
    }

    function clearLaws() {
      const m = G.gm;
      m.law = null; m.gaps = null; m.lowG = m.ice = m.wrap = m.warp = false; m.warpNow = 1;
    }

    function setAct(b, i, jump) {
      const m = G.gm;
      m.act = i; clearLaws();
      if (jump) { b.hp = Math.round(b.max * ACTS[i].from); b.p2 = i >= 2; }
      else if (i === 2) {
        b.hp = b.max; b.p2 = true;
        fx({ type: 'flash', t: 24, life: 24, color: '#ff3d5e' }); G.quake = Math.max(G.quake, 26); emit('rage', { kind: b.kind });
      }
      b.scale = m.baseScale; b.stun = 0; b.state = 'rest'; b.t = 90; b.move = null; b.y = GROUND; b.vy = 0;
      Object.assign(m, { bet: null, betCd: 200, debt: 0, invert: 0, pit: null, pot: 0, stack: 0, mult: 1, broken: 0, eat: 0, smashCd: 300, lawT: 90, lawIdx: 0 });
      for (const s of G.shots) if (!s.friendly) s.life = 0;
      G.fields = [];
      banner(ACTS[i].name);
      G.quake = Math.max(G.quake, 14);
      if (i === 1) say(b, '맞힌 만큼 칩으로 쌓아 주지. 정산은 가운데 기계에서!', '#ffe27a', 160);
      if (i === 2) say(b, '이번 판돈은 돈이 아니야. 세상의 법칙이지.', '#c9b8ff', 160);
      if (i === 3) { m.k = 0; m.cycle = 0; m.rec = []; m.echoes = []; m.echoNow = []; m.ceil = b.hp; m.hitAt = {}; m.snap = { x: G.player.x, y: G.player.y }; say(b, '지는 미래는 지우면 그만이야.', '#9ff3ff', 160); }
      if (i === 4) { m.intro = 0; say(b, '…전부 잃었어. 그럼, 나를 걸지.', '#ff9db5', 140); }
    }

    // ---------- 공통 공격 ----------
    function run(move, b) {
      const p = G.player, m = G.gm, boost = m.eat > 0 ? 1.5 : 1;
      if (move === 'cards') {
        const ox = b.x, oy = b.y - b.h * b.scale * 0.6, a = Math.atan2(p.y - 20 - oy, p.x - ox);
        for (let i = -2; i <= 2; i++) shoot(ox, oy, Math.cos(a + i * 0.17) * 3.2, Math.sin(a + i * 0.17) * 3.2, { dmg: 9 * boost, text: CARDS[(i + 2) % 4], r: 8 });
        emit('shoot');
      } else if (move === 'dice') {
        for (let i = -1; i <= 1; i++) shoot(b.x, b.y - b.h, clamp((p.x + i * 90 - b.x) / 60, -5, 5), -6, { grav: 0.2, bomb: true, dmg: 13 * boost, text: '⚄', r: 10 });
        emit('shoot');
      } else if (move === 'trap') {   // 1막의 '적중!' 함정을 그대로 연타
        springTrap(b, ['dashR', 'dashL', 'jump'][Math.floor(rng() * 3)], '어디 피해 봐!');
      } else if (move === 'call') {
        for (let i = G.foes.filter((f) => !f.boss && f.hp > 0).length; i < 2; i++) {
          const f = spawnFoe('runner', clamp(b.x + (i ? 60 : -60), 30, G.layout.width - 30), GROUND);
          f.hp = f.max = Math.max(8, Math.round(f.hp * 0.5)); f.t = 40;
        }
        say(b, '내 패를 받아라!', '#ffe9a8', 50);
      }
      if (boost > 1) { wave(b.x + b.w / 2, 1, 3.4, 14, false); wave(b.x - b.w / 2, -1, 3.4, 14, false); }
    }
    function attack(b, moves, restT) {
      const p = G.player, dx = p.x - b.x, toward = Math.sign(dx) || 1;
      b.dir = toward;
      if (b.state === 'rest') {
        b.t--;
        b.vx = Math.abs(dx) > 220 ? toward * 1.2 : Math.abs(dx) < 90 ? -toward : 0;
        if (b.t <= 0) {
          const opts = moves.filter((x) => x !== b.move || moves.length === 1);
          b.move = opts[Math.floor(rng() * opts.length)]; b.state = 'tell'; b.t = b.p2 ? quick(b.move) : TELL[b.move]; b.vx = 0; emit('tell');
        }
      } else if (b.state === 'tell') {
        b.t--; b.vx = 0;
        if (b.t <= 0) { run(b.move, b); b.state = 'rest'; b.t = b.p2 ? 10 : restT; }
      }
      physics(b);
    }

    // ---------- 1막: 예측 베팅 + 행운 빚 ----------
    function placeBet(b) {
      const m = G.gm, combo = b.hp < b.max * 0.75;
      const count = {};
      for (let i = 0; i < m.hist.length - (combo ? 1 : 0); i++) {
        const key = combo ? m.hist[i] + '>' + m.hist[i + 1] : m.hist[i];
        count[key] = (count[key] || 0) + 1;
      }
      const top = Object.keys(count).sort((a, c) => count[c] - count[a]);
      const key = top.length ? top[rng() < 0.3 && top.length > 1 ? 1 : 0] : combo ? 'jump>attack' : 'attack';
      const seq = key.split('>');
      m.bet = { seq, i: 0, grace: 45, t: combo ? 260 : 190 };
      say(b, "이번엔 '" + seq.map((s) => LABEL[s]).join(' → ') + "'에 건다!", '#ffe45c', 110);
      emit('tell');
    }
    function springTrap(b, action, line) {
      const p = G.player, ahead = action === 'dashR' ? 100 : action === 'dashL' ? -100 : 0;
      G.zones.push({ x: clamp(p.x + ahead, 40, G.layout.width - 40), y: GROUND, w: 110, h: 240, t: 28, t0: 28, dmg: 18 });
      if (action === 'jump') for (let i = -1; i <= 1; i++) shoot(clamp(p.x + i * 46, 20, G.layout.width - 20), 40, 0, 3.6, { dmg: 10, text: CARDS[i + 1] });
      say(b, line || '적중! 네 버릇은 다 적어 뒀거든.', '#ff6b8a');
    }
    function resolveBet(action) {
      const m = G.gm, b = boss(), bet = m.bet;
      if (!b || !bet || bet.grace > 0) return;
      if (action === bet.seq[bet.i]) {
        if (++bet.i < bet.seq.length) return;
        m.bet = null; m.betCd = 340; springTrap(b, action);
      } else {
        m.bet = null; m.betCd = 420;
        b.stun = 150; b.state = 'rest'; b.t = 30;
        banner('베팅 실패! 지금이다!', '#8be8a8'); say(b, '어라? 그걸 할 줄은…', '#cfd6ff');
        emit('stagger');
      }
    }
    function reversal(b) {
      const m = G.gm;
      m.debt = 0; m.invert = 260; m.bet = null; m.betCd = 420;
      b.stun = 220; b.state = 'rest'; b.t = 30;
      m.pit = { x: b.x, t: 220 };
      banner('확률 역전! 행운 빚을 갚을 시간', '#ff6b8a');
      say(b, '내 주사위가 왜 이쪽으로 와?!', '#ff9db5', 140);
      for (const s of G.shots) if (!s.friendly && s.life > 0) {
        const a = Math.atan2(b.y - 30 - s.y, b.x - s.x);
        Object.assign(s, { friendly: true, grav: 0, bomb: false, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, dmg: 30, life: 160 });
      }
      for (const f of G.foes) if (!f.boss && f.hp > 0) {
        fx({ type: 'ring', x: b.x, y: b.y - 24, r: 40, t: 14, color: '#ff9db5' });
        damageFoe(f, 9999, 1, 4);
        b.hp = Math.max(floorHp(b, 0), b.hp - Math.round(b.max * 0.012));
      }
      G.quake = Math.max(G.quake, 24);
      emit('boom');
    }
    function act1(b) {
      const m = G.gm, p = G.player;
      if (!m.unlucky && b.hp < b.max * 0.75) {
        m.unlucky = true;
        banner('행운 고갈! 세상의 운까지 빼앗는다', '#ff9db5');
        say(b, '내 운이 모자라면 남의 걸 쓰면 되지!', '#ff9db5', 130);
      }
      if (m.unlucky) {
        if (m.t % 95 === 0) G.zones.push({ x: clamp(p.x + (rng() - 0.5) * 260, 40, G.layout.width - 40), y: GROUND, w: 64, h: 200, t: 56, t0: 56, dmg: 13 });   // 건물 잔해
        if (m.t % 260 === 130) { fx({ type: 'flash', t: 18, life: 18, color: '#fff6c8' }); G.quake = Math.max(G.quake, 16); num(p.x, p.y - 80, '조명 파열!', '#fff6c8'); emit('boom'); }
      }
      if (m.pit && --m.pit.t <= 0) m.pit = null;
      if (!m.bet && --m.betCd <= 0 && m.invert <= 0) placeBet(b);
      if (m.bet) {
        if (m.bet.grace > 0) m.bet.grace--;
        if (--m.bet.t <= 0) { m.bet = null; m.betCd = 260; say(b, '쳇, 무효 판이네.', '#cfd6ff', 60); }
      }
      attack(b, ['cards', 'dice', 'call'], 80);
    }

    // ---------- 2막: 칩 정산 ----------
    function settle(b) {
      const m = G.gm;
      const total = Math.round(m.pot * m.mult);
      if (!total) return;
      b.hp = Math.max(1, b.hp - total);
      banner('정산! ' + total + ' 피해', '#8be8a8');
      fx({ type: 'burst', x: DEVICE_X, y: GROUND - 40, r: 130, t: 24, life: 24, color: '#ffe45c', spokes: 18 });
      m.pot = 0; m.stack = 0; m.mult = 1;
      b.stun = 70; b.state = 'rest'; b.t = 30; b.flash = 8; b.hurt = 14;
      G.quake = Math.max(G.quake, 18);
      emit('boom');
    }
    function act2(b) {
      const m = G.gm, p = G.player;
      if (m.broken > 0 && --m.broken === 0) num(DEVICE_X, GROUND - 60, '정산기 복구', '#8be8a8');
      if (m.eat > 0 && --m.eat === 0) { b.scale = m.baseScale; say(b, '꺼억… 소화 다 됐다.', '#cfd6ff'); }
      if (m.smashCd > 0) m.smashCd--;
      const worth = m.pot * m.mult;
      // 욕심 벌: 너무 많이 쌓으면 보스가 칩을 먹으러 옵니다. 그 전에 정산해야 합니다.
      if (b.state === 'rest' && !m.eat && !m.broken && worth > b.max * 0.14) {
        b.move = 'eat'; b.state = 'tell'; b.t = TELL.eat; say(b, '그 칩, 내가 먹어 주지!', '#ff6b8a', 90); emit('tell');
      } else if (b.state === 'rest' && m.smashCd <= 0 && m.pot > 0 && !m.broken) {
        b.move = 'smash'; b.state = 'tell'; b.t = TELL.smash; m.interrupt = 0; say(b, '정산기부터 부순다! (두 번 때리면 저지)', '#ff6b8a', 80); emit('tell');
      }
      if (b.state === 'tell' && (b.move === 'eat' || b.move === 'smash')) {
        b.t--; b.dir = Math.sign(DEVICE_X - b.x) || 1; b.vx = clamp((DEVICE_X - b.x) / 24, -5, 5);
        if (b.t <= 0) {
          if (Math.abs(b.x - DEVICE_X) < 90) {
            if (b.move === 'eat') {
              const grow = Math.min(0.8, (m.pot * m.mult) / b.max * 3);
              b.scale = m.baseScale * (1 + grow); m.eat = 600;
              banner('칩을 삼켰다! 쌓은 피해가 사라짐', '#ff6b8a');
            } else { m.broken = 420; banner('정산기 파괴! 칩이 날아갔다', '#ff6b8a'); }
            m.pot = 0; m.stack = 0; m.mult = 1;
            fx({ type: 'burst', x: DEVICE_X, y: GROUND - 30, r: 120, t: 22, life: 22, color: '#ff6b8a', spokes: 14 });
            G.quake = Math.max(G.quake, 20); emit('boom');
          }
          b.state = 'rest'; b.t = 90; m.smashCd = 420;
        }
        physics(b);
        return;
      }
      attack(b, ['cards', 'dice'], m.eat ? 60 : 90);
    }

    // ---------- 3막: 법칙 도박 ----------
    function loseLaw(b) {
      const m = G.gm, law = m.law;
      if (law === 'floor') m.gaps = GAPS;
      if (law === 'gravity') m.lowG = true;
      if (law === 'time') m.warp = true;
      if (law === 'friction') m.ice = true;
      if (law === 'edge') m.wrap = true;
      m.law = null; m.lawT = 170; m.lawIdx++;
      const step = (b.max * (ACTS[2].from - ACTS[3].from)) / LAWS.length;
      b.hp = m.lawIdx >= LAWS.length ? floorHp(b, 2) : Math.round(b.max * ACTS[2].from - step * m.lawIdx);
      b.stun = 90; b.state = 'rest'; b.t = 30; b.flash = 8; b.hurt = 14;
      banner('네가 이겼다! ' + LAW_NAME[law] + ' 법칙 붕괴', '#8be8a8');
      G.quake = Math.max(G.quake, 20); emit('stagger');
    }
    function act3(b) {
      const m = G.gm, p = G.player;
      if (m.lawCd > 0) m.lawCd--;
      const over = --m.lawT <= 0;   // 판이 열려 있을 때는 제한 시간, 아닐 때는 다음 판까지의 시간
      if (!m.law && over) {
        m.law = LAWS[m.lawIdx % LAWS.length]; m.lawT = 600; m.lawHits = 0;
        banner('판돈: ' + LAW_NAME[m.law] + '! ' + LAW_HITS + '번 맞히면 네 승리', '#c9b8ff');
        emit('tell');
      } else if (m.law && over) {
        say(b, '이번 판은 내가 먹었어!', '#ff6b8a');
        for (let i = -1; i <= 1; i++) G.zones.push({ x: clamp(p.x + i * 90, 40, G.layout.width - 40), y: GROUND, w: 66, h: 220, t: 44, t0: 44, dmg: 15 });
        m.law = null; m.lawT = 130;
      }
      if (m.warp) m.warpNow = Math.floor(m.t / 100) % 2 ? 1.8 : 0.4;   // 시간이 불규칙하게 흐름
      attack(b, ['cards', 'dice', 'call', 'trap'], 100);
    }

    // ---------- 4막: 되감기 ----------
    function rewind(b) {
      const m = G.gm, p = G.player;
      m.echoes.push(m.rec); if (m.echoes.length > 3) m.echoes.shift();
      m.rec = []; m.k = 0; m.cycle++; m.hitAt = {};
      b.hp = m.ceil; b.stun = 0; b.state = 'rest'; b.t = 40;
      for (const s of G.shots) s.life = 0;
      for (const z of G.zones) z.t = 0;
      p.x = m.snap.x; p.y = m.snap.y; p.vx = 0; p.vy = 0; p.attack = null; p.cast = null; p.invuln = Math.max(p.invuln, 60);
      fx({ type: 'flash', t: 26, life: 26, color: '#9ff3ff' });
      banner('⏪ 되감기! 동시에 때린 피해만 남는다', '#9ff3ff');
      G.quake = Math.max(G.quake, 14); emit('tell');
    }
    function hitBy(b, who) {
      const m = G.gm;
      m.hitAt[who] = m.t;
      if (m.syncCd > 0 || Object.values(m.hitAt).filter((t) => m.t - t <= 30).length < 2) return;
      m.syncCd = 45; m.hitAt = {};
      m.ceil = Math.max(floorHp(b, 3), m.ceil - Math.round(b.max * 0.12));
      b.hp = Math.min(b.hp, m.ceil);
      banner('동시 타격! 지울 수 없다', '#ffe45c');
      fx({ type: 'burst', x: b.x, y: b.y - 40, r: 100, t: 20, life: 20, color: '#ffe45c', spokes: 12 });
      G.quake = Math.max(G.quake, 12); emit('reflect', { x: b.x, y: b.y - 40 });
    }
    function act4(b) {
      const m = G.gm;
      if (m.syncCd > 0) m.syncCd--;
      // 보스는 6초마다 같은 길을 되풀이합니다. 그래야 과거의 내 공격 자리를 외워 맞출 수 있습니다.
      b.x = clamp(500 + Math.sin((m.k / LOOP) * Math.PI * 2) * 170, b.w / 2, G.layout.width - b.w / 2);
      b.y = GROUND; b.vx = 0; b.vy = 0; b.dir = Math.sign(G.player.x - b.x) || 1;
      b.state = Object.keys(LOOP_MOVES).some((at) => m.k >= at - 20 && m.k < +at) ? 'tell' : 'rest';
      if (LOOP_MOVES[m.k]) run(LOOP_MOVES[m.k], b);
      if (m.cycle >= 2 && m.k === 165) {   // 2페이즈: 지워 버린 시간의 자기 자신도 불러옵니다.
        const x = 1000 - b.x, a = Math.atan2(G.player.y - 20 - (GROUND - 40), G.player.x - x);
        for (let i = -1; i <= 1; i++) shoot(x, GROUND - 40, Math.cos(a + i * 0.2) * 3, Math.sin(a + i * 0.2) * 3, { dmg: 9, text: CARDS[i + 1], r: 8 });
        num(x, GROUND - 90, '과거의 나도 불렀지', '#9ff3ff');
      }
    }
    function tickEchoes() {
      const m = G.gm, b = boss();
      m.echoNow = [];
      if (!b) return;
      m.echoes.forEach((rec, i) => {
        const f = rec[m.k];
        if (!f) return;
        m.echoNow.push(f);
        if (!f.atk) return;
        const box = { x: f.facing > 0 ? f.x - 6 : f.x + 6 - f.atk.reach, y: f.y - f.atk.h - f.atk.up, w: f.atk.reach, h: f.atk.h + f.atk.up };
        const bw = b.w * b.scale, bh = b.h * b.scale;
        if (box.x < b.x + bw / 2 && box.x + box.w > b.x - bw / 2 && box.y < b.y && box.y + box.h > b.y - bh) {
          G.hitSrc = 'ghost'; damageFoe(b, f.atk.dmg * 0.5, f.facing, 0); G.hitSrc = null;
          hitBy(b, 'echo' + i);
        }
      });
    }

    // ---------- 5막: 그림자 ----------
    function act5(b) {
      const m = G.gm, p = G.player;
      m.intro++;
      if (m.intro === 40) { m.noBar = true; banner('체력바를 걸었다… 사라짐'); }
      if (m.intro === 110) { m.noName = true; banner('이름을 걸었다… 사라짐'); }
      if (m.intro === 180) { banner('목소리를 걸었다… 사라짐'); m.mute = true; }
      if (m.intro === 250) { b.shadow = true; m.dark = true; G.quake = Math.max(G.quake, 16); }
      if (m.intro < 250) { b.vx = 0; physics(b); return; }
      const dx = p.x - b.x, toward = Math.sign(dx) || 1;
      b.dir = toward;
      if (b.state === 'rest') {
        b.t--; b.vx = Math.abs(dx) > 40 ? toward * 2.6 : 0;
        if (b.t <= 0) { b.state = 'tell'; b.move = 'claw'; b.t = quick('claw'); b.vx = 0; }
      } else {
        b.t--; b.vx = 0;
        if (b.t <= 0) {
          for (let i = -1; i <= 1; i++) G.zones.push({ x: clamp(p.x + i * 84, 30, G.layout.width - 30), y: GROUND, w: 46, h: 130, t: 34 + Math.abs(i) * 14, t0: 34, dmg: 14 });
          wave(b.x + b.w / 2, 1, 3.6, 12, false); wave(b.x - b.w / 2, -1, 3.6, 12, false);
          b.state = 'rest'; b.t = 26;
        }
      }
      physics(b);
    }

    const acts = [act1, act2, act3, act4, act5];

    function update(b) {
      if (!G.gm) init(b);
      const m = G.gm;
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      if (b.state === 'down') { if (b.t-- === 109) clearLaws(); physics(b); return; }
      if (m.act < 4 && b.hp <= floorHp(b, m.act)) setAct(b, m.act + 1);
      if (b.stun > 0 && m.act !== 3) { b.stun--; b.vx *= 0.85; physics(b); return; }
      acts[m.act](b);
    }

    // 반환값: 0보다 크면 그만큼 체력을 깎음, 0은 보스전 규칙이 대신 처리함, -1은 빗나감
    function takeHit(b, dmg) {
      if (!G.gm) init(b);
      const m = G.gm;
      if (m.act === 0) {
        if (b.stun <= 0 && m.invert <= 0) {
          if (m.dodgeCd > 0) return -1;
          m.debt++; m.dodgeCd = 30;
          num(b.x, b.y - b.h * b.scale - 12, '행운 당겨쓰기! 회피', '#8be8a8', 40);
          fx({ type: 'ring', x: b.x, y: b.y - 24, r: 36, t: 12, color: '#8be8a8' });
          const away = b.x < G.player.x ? -1 : 1, wall = (away < 0 && b.x < 160) || (away > 0 && b.x > G.layout.width - 160);
          b.x = clamp(b.x + (wall ? -away : away) * 90, b.w / 2, G.layout.width - b.w / 2);
          if (m.debt >= DEBT_MAX) reversal(b);
          return -1;
        }
        return Math.min(dmg, b.hp - floorHp(b, 0));
      }
      if (m.act === 1) {
        m.pot += dmg; if (G.hitSrc !== 'echo') m.stack++; m.mult = Math.min(2.5, 1 + 0.08 * m.stack);
        if (b.state === 'tell' && b.move === 'smash' && ++m.interrupt >= 2) { b.state = 'rest'; b.t = 60; b.vx = 0; m.smashCd = 420; num(b.x, b.y - b.h * b.scale - 30, '저지!', '#8be8a8', 60); }
        num(b.x, b.y - b.h * b.scale - 6, '칩 +' + dmg, '#ffe27a', 36);
        b.flash = 8; b.hurt = 14;
        return 0;
      }
      if (m.act === 2) {
        if (m.law && m.lawCd <= 0) {
          m.lawCd = 18; m.lawHits++;
          num(b.x, b.y - b.h * b.scale - 6, m.lawHits + ' / ' + LAW_HITS, '#c9b8ff', 40);
          b.flash = 8; b.hurt = 14;
          if (m.lawHits >= LAW_HITS) loseLaw(b);
        }
        return 0;
      }
      if (m.act === 3) {
        const floor = floorHp(b, 3), low = m.ceil <= floor ? floor : floor + 1;
        const real = Math.max(0, Math.min(dmg, b.hp - low));
        if (G.hitSrc !== 'ghost') { b.hp -= real; hitBy(b, 'me'); } else b.hp -= real;
        b.flash = 8; b.hurt = 14;
        return 0;
      }
      return m.intro < 250 ? 0 : dmg;
    }

    // 플레이어가 한 행동을 기록하고(예측용), 정산·되감기·구멍 같은 판 규칙을 처리합니다.
    function tick(input) {
      const b = boss(), m = G.gm, p = G.player;
      if (!m) return;
      if (!b) { clearLaws(); m.bet = null; m.echoNow = []; m.dark = false; return; }
      m.t++;
      if (m.dodgeCd > 0) m.dodgeCd--;
      if (m.invert > 0) m.invert--;
      const pressed = (k) => (input[k] && !m.prev[k]) || !!(input.taps && input.taps.has(k));
      const acts = [];
      if (pressed('dash')) acts.push((input.left ? -1 : input.right ? 1 : p.facing) < 0 ? 'dashL' : 'dashR');
      if (pressed('jump')) acts.push('jump');
      if (pressed('attack')) acts.push('attack');
      if (pressed('skill') || pressed('skill2')) acts.push('skill');
      m.prev = Object.assign({}, input);
      for (const a of acts) { m.hist.push(a); if (m.hist.length > 40) m.hist.shift(); resolveBet(a); }

      // 2막 정산기: 옆에서 망치를 휘두르거나 내리찍으면 정산
      if (m.act === 1 && !m.broken) {
        const a = p.attack, hit = a && a.t === a.def.wind && Math.abs(p.x + p.facing * a.def.reach / 2 - DEVICE_X) < a.def.reach / 2 + 22 && p.y > GROUND - 80;
        if (hit) settle(b);
      }
      // 구멍에 빠지면 다치고 가까운 발판으로
      if (m.gaps && p.y > GROUND + 30) {
        hurtPlayer(12, p.x);
        const [px, py, pw] = G.layout.plats.slice().sort((a, c) => Math.abs(a[0] + a[2] / 2 - p.x) - Math.abs(c[0] + c[2] / 2 - p.x))[0];
        p.x = px + pw / 2; p.y = py; p.vx = 0; p.vy = 0; p.plunge = false;
      }
      // 중력이 사라지면 날아다니는 것들도 떠오름 / 시간이 뒤틀리면 탄이 느려졌다 빨라짐
      for (const s of G.shots) {
        if (m.lowG && !s.friendly) s.vy -= s.grav * 0.6 + 0.012;
        if (m.warp && !s.friendly) { s.x += s.vx * (m.warpNow - 1); s.y += s.vy * (m.warpNow - 1); }
      }
      // 4막: 내 움직임을 녹화하고, 지난 시간의 나를 함께 재생
      if (m.act === 3) {
        const a = p.attack;
        const atk = a && a.t === a.def.wind ? { reach: a.def.reach, up: a.def.up, h: p.h, dmg: a.def.dmg || 14 } : null;
        m.rec[m.k] = { x: p.x, y: p.y, facing: p.facing, atk, swing: !!a, dash: p.dash > 0 };
        tickEchoes();
        if (++m.k >= LOOP && b.hp > floorHp(b, 3)) rewind(b); else if (m.k >= LOOP) m.k = 0;
      }
    }

    // 테스트창: 원하는 막부터 시작
    function jump(i) {
      const b = boss();
      if (!b) return;
      if (!G.gm) init(b);
      setAct(b, i, true);
    }

    return { update, takeHit, tick, jump };
  }

  create.ACTS = ACTS; create.LAW_NAME = LAW_NAME; create.GAPS = GAPS; create.DEBT_MAX = DEBT_MAX;
  create.LAW_HITS = LAW_HITS; create.DEVICE_X = DEVICE_X; create.LOOP = LOOP; create.LABEL = LABEL;
  if (typeof module !== 'undefined') module.exports = create;
  else root.GAMBLER = create;
})(this);
