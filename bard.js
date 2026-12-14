/* 음유시인 추랑이 — 처음부터 끝까지 한 곡. 라그는 돌의자에 앉아 망치와 작은 모루로 박자를 받아칩니다.
   지시서/아이디어-2026-12-14/음유시인추랑이.md 기준. 규칙만 담당하고 그림과 소리는 bard-view.js. */
(function (root) {
  'use strict';

  const ACTS = [
    { id: 'tune', name: '서주 · 조율', hp: 1, floor: 1, manual: true },
    { id: 'knight', name: '1절 · 기사의 노래', hp: 1, floor: 0.83 },
    { id: 'call', name: '2절 · 주고받기', hp: 0.83, floor: 0.66 },
    { id: 'round', name: '3절 · 돌림노래', hp: 0.66, floor: 0.5 },
    { id: 'dragon', name: '4절 · 용의 노래', hp: 0.5, floor: 0.33 },
    { id: 'lute', name: '간주 · 류트 뺏기', hp: 0.33, floor: 0.2 },
    { id: 'frenzy', name: '2페이즈 · 광란의 악장', hp: 1, floor: 0.45, p2: true },
    { id: 'rest', name: '쉬는 음', hp: 0.45, floor: 0.3, p2: true, manual: true },
    { id: 'long', name: '마지막 악장 · 긴 음', hp: 0.3, floor: 0, p2: true, manual: true },
  ];

  const W = 640, BEAT = 30, WIN = 9, SPEED = 4;
  const HIT_X = 186, LANE_Y = [176, 204, 232, 260];
  const KEYS = ['left', 'down', 'jump', 'right'];          // ← ↓ ↑ →
  const LUTE_KEYS = ['left', 'down', 'right', 'keyf'];     // A S D F
  const MIC = { x: 500, y: 62, w: 126, h: 24 };
  const HOLD_NEED = 480;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const NO_MOUSE = { x: 320, y: 180, down: false, click: false };

  function create(api) {
    const { G, rng, emit, hurtPlayer, damageFoe, updatePlayer, NO_INPUT, GROUND } = api;
    const boss = () => G.foes.find((f) => f.kind === 'bard' && f.hp > 0);
    const M = () => G.bd;
    const sfx = (fx, n) => emit('bard', { fx, n: n || 0 });
    const quake = (n) => { G.quake = Math.max(G.quake || 0, n); };
    function burst(x, y, r, color) { G.fx.push({ type: 'burst', x, y, r, color: color || '#ffd45e', life: 18, t: 18, spokes: 14 }); }
    function say(text, t, color) { M().line = { text, t: t || 120, color: color || '#fff1d6' }; }
    function hint(text) { M().hint = text; }
    const floorHp = (b) => Math.max(1, Math.ceil(b.max * ACTS[M().act].floor));

    function smack(ratio) {
      const m = M(), b = boss();
      if (!b) return 0;
      const amount = Math.min(Math.max(1, Math.round(b.max * ratio)), b.hp - floorHp(b));
      if (amount <= 0) return 0;
      const old = G.hitSrc;
      m.special = amount;
      G.hitSrc = 'ghost';
      try { damageFoe(b, 1, 1, 0); } finally { m.special = 0; G.hitSrc = old; }
      return amount;
    }
    const hurt = (dmg) => { const p = G.player; p.invuln = 0; hurtPlayer(dmg, p.x + 1); M().combo = 0; sfx('sour'); };

    function seat() {
      Object.assign(G.player, {
        x: 130, y: GROUND, vx: 0, vy: 0, onGround: true, attack: null, cast: null, plunge: false, dash: 0,
        attackBuf: 0, jumpBuf: 0, padT: 0, drop: 0, jumps: 0, hurtPose: 0, hidden: false, combo: 0, facing: 1,
      });
    }

    // ---------- 음표 ----------
    function add(lane, inBeats, o) {
      const m = M();
      const n = Object.assign({ lane, at: m.beatAt + Math.round(inBeats * BEAT), hold: 0, held: false, done: false }, o);
      m.notes.push(n);
      return n;
    }
    // 다음 소절의 첫 박: 지금보다 lead 박 뒤의 정박
    const lead = (beats) => { const m = M(); m.beatAt = (Math.ceil(m.clock / BEAT) + beats) * BEAT; };
    const quiet = () => !M().notes.length;

    // 눌린 키를 음표에 대 봅니다. 맞으면 onHit, 놓치면 onMiss.
    function judge(d, inp, keys, onHit, onMiss) {
      const m = M();
      for (let lane = 0; lane < 4; lane++) {
        if (!m.pressed[keys[lane]]) continue;
        m.flashLane[lane] = 10;
        const n = m.notes.filter((q) => q.lane === lane && !q.done && !q.held && !q.ghost && Math.abs(q.at - m.clock) <= WIN).sort((a, b) => a.at - b.at)[0];
        if (!n) continue;
        if (n.ribbon) { n.done = true; hurt(8); say('빨간 리본 음표는 치면 안 돼!', 80, '#ff9db5'); continue; }
        if (n.hold) { n.held = true; sfx('anvil', lane); continue; }
        n.done = true; good(n); onHit(n);
      }
      for (const n of m.notes) {
        if (n.done || n.ghost) continue;
        if (n.held) {
          const end = n.at + n.hold, down = !!inp[keys[n.lane]];
          if (!down || m.clock > end + WIN) {
            n.done = true;
            if (Math.abs(m.clock - end) <= WIN + 3) { good(n); onHit(n); }
            else { hurt(6); onMiss(n); }
          }
        } else if (m.clock > n.at + WIN) {
          n.done = true;
          if (!n.ribbon) { hurt(6); onMiss(n); }
        }
      }
      m.notes = m.notes.filter((q) => !q.done && !(q.ghost && m.clock > q.at + 30));
    }
    function good(n) {
      const m = M();
      m.combo++;
      m.swing = 10;
      m.flashLane[n.lane] = 14;
      sfx('anvil', n.lane);
      burst(HIT_X, LANE_Y[n.lane], 26, ['#ff8a80', '#80d8ff', '#a5ffb0', '#ffe45c'][n.lane]);
    }

    // ---------- 막 ----------
    const acts = {
      // 서주: 촛불 셋을 듣고 네 번째에 같이 치기
      tune: {
        enter(b, d) { Object.assign(d, { beat: 0, t: -90 }); say('손님, 노래 중에 일어나는 건 실례야. 아, 못 일어나지?', 170); hint('딩, 딩, 딩 — 네 번째 박에 Z 로 모루 치기'); },
        step(b, d) {
          const s = ++d.t, m = M();
          if (s <= 0) return;
          for (let i = 1; i <= 3; i++) if (s === i * BEAT) { d.beat = i; sfx('ding', i); b.forcePose = 'strum'; }
          if (m.pressed.attack) {
            m.swing = 10; sfx('anvil', 1);
            if (Math.abs(s - 4 * BEAT) <= WIN + 2) { sfx('drum'); quake(14); burst(HIT_X, LANE_Y[1], 80); d.go = 1; }
            else { say('박자가 틀렸어. 처음부터.', 60, '#ff9db5'); d.t = -40; d.beat = 0; }
          }
          if (d.go && ++d.go > 40) advance();
          if (!d.go && s > 4 * BEAT + 24) { d.t = -40; d.beat = 0; }
        },
      },
      // 1절: 말발굽 연타 · 성문(두 키) · 화살(꾹 눌렀다 떼기)
      knight: {
        enter(b, d) { Object.assign(d, { n: 0, miss: 0, kind: '', charge: 0 }); say('이건 어때! 말발굽보다 빠른 손가락!', 110); hint('←↓↑→ 로 받아치기 · 긴 음표는 누르고 있다가 끝에서 떼기'); },
        step(b, d, inp) {
          const m = M();
          if (d.charge > 0) { d.charge--; b.forcePose = 'squash'; if (d.charge === 30) { sfx('crash'); quake(16); smack(0.03); say('종이 기사가 나한테 와?!', 80, '#ff9db5'); } }
          if (quiet() && d.charge === 0) {
            if (d.kind === 'knight' && d.miss === 0) { d.charge = 50; d.kind = ''; return; }
            if (d.kind && d.kind !== 'knight' && d.miss === 0) smack(0.02);
            d.kind = ['knight', 'gate', 'arrow'][d.n++ % 3]; d.miss = 0; lead(3); b.forcePose = 'sing';
            if (d.kind === 'knight') { m.verse = '기사가 달려온다'; const a = Math.floor(rng() * 4); for (let i = 0; i < 6; i++) add((a + [0, 0, 1, 1, 2, 3][i]) % 4, i * 0.5); }
            else if (d.kind === 'gate') { m.verse = '성문이 닫힌다'; for (const [i, pair] of [[0, 3], [1, 2], [0, 3]].entries()) for (const lane of pair) add(lane, i * 1.5, { pair: true }); }
            else { m.verse = '활이 날아온다'; add(Math.floor(rng() * 4), 0, { hold: BEAT * 2 }); add(Math.floor(rng() * 4), 3.5, { hold: Math.round(BEAT * 1.5) }); }
          }
          judge(d, inp, KEYS, () => smack(0.008), () => d.miss++);
        },
      },
      // 2절: 듣고 같은 리듬으로 되치기
      call: {
        enter(b, d) { Object.assign(d, { len: 3, round: 0, phase: 'gap', t: 0, song: [], miss: 0, i: 0 }); say('내 소절을 그대로 받아 봐.', 100); hint('추랑이가 친 순서를 기억했다가 같은 박자로 되치기'); },
        step(b, d, inp) {
          const m = M();
          d.t++;
          if (d.phase === 'gap') {
            b.forcePose = 'strum';
            if (d.t > 50) {
              d.song = []; for (let i = 0; i < d.len; i++) d.song.push(Math.floor(rng() * 4));
              d.phase = 'show'; d.t = 0; d.i = 0; d.hide = d.round >= 2;
              m.verse = d.hide ? '이건 못 외우겠지?' : '따라 해 봐';
            }
          } else if (d.phase === 'show') {
            b.forcePose = 'sing';
            if (d.t % BEAT === 0) {
              if (d.i < d.song.length) { d.now = d.song[d.i++]; sfx('lane', d.now); d.showT = 18; }
              else { d.phase = 'answer'; d.miss = 0; lead(2); d.song.forEach((lane, k) => add(lane, k, { hidden: d.hide })); m.verse = '지금!'; b.forcePose = 'point'; }
            }
          } else {
            b.forcePose = 'point';
            judge(d, inp, KEYS, () => smack(0.008), () => d.miss++);
            if (quiet()) {
              if (d.miss === 0) { smack(0.045); say(d.hide ? '…어라, 외웠네?!' : '제법인데?', 80, '#ff9db5'); b.forcePose = 'panic'; d.len = Math.min(6, d.len + 1); d.round++; }
              else say('틀렸지? 다시!', 70);
              d.phase = 'gap'; d.t = 0;
            }
          }
          if (d.showT > 0) d.showT--;
        },
      },
      // 3절: 맨 앞 가락만 따라가면 분신들이 화음으로 주인을 때림
      round: {
        enter(b, d) { Object.assign(d, { echo: [] }); say('친구들, 한 박자씩 늦게!', 100); hint('진한 음표(맨 앞 가락)만 치기 · 흐린 음표는 따라오는 분신'); },
        step(b, d, inp) {
          const m = M();
          if (quiet()) {
            lead(3); m.verse = '라라라';
            const tune = [0, 1, 3, 1, 0, 3];
            const shift = Math.floor(rng() * 3);
            tune.forEach((v, i) => {
              const lane = [0, 1, 3][(tune.indexOf(v) + shift) % 3];
              add(lane, i * 1.5);
              add(lane, i * 1.5 + 0.5, { ghost: 1 });
              add(lane, i * 1.5 + 1, { ghost: 2 });
            });
          }
          judge(d, inp, KEYS, () => { smack(0.006); d.echo.push({ t: BEAT / 2 }, { t: BEAT }); }, () => {});
          for (const e of d.echo) if (--e.t === 0) { sfx('choir'); smack(0.004); b.forcePose = 'hurt'; if (rng() < 0.25) say('내 목소리가 왜 나를 때려!', 60, '#ff9db5'); }
          d.echo = d.echo.filter((e) => e.t > 0);
          if (!d.echo.length) b.forcePose = 'sing';
        },
      },
      // 4절: 용의 숨결은 긴 소리(허밍/스페이스), 박수 음표는 손뼉
      dragon: {
        enter(b, d) { Object.assign(d, { phase: 'gap', t: 0, held: 0, need: 0, claps: [], miss: 0, mic: false, loud: false, cough: 0 }); say('노래 속에서 용이 일어난다!', 100); hint('용의 숨결: Space 를 누르고 있기(또는 "음—" 허밍) · 박수 음표: Space 톡(또는 손뼉)'); },
        step(b, d, inp) {
          const m = M();
          d.t++;
          if (m.mouse.click && m.mouse.x >= MIC.x && m.mouse.x <= MIC.x + MIC.w && m.mouse.y >= MIC.y && m.mouse.y <= MIC.y + MIC.h) { d.mic = !d.mic; sfx('ding', 2); }
          m.micWanted = d.mic;
          const voice = d.mic ? inp.voice || 0 : 0;
          const singing = !!inp.space || voice > 0.22;
          const loud = voice > 0.6, clap = m.pressed.space || (loud && !d.loud);
          d.loud = loud;
          if (d.cough > 0) { d.cough--; b.forcePose = 'panic'; }
          if (d.phase === 'gap') {
            if (d.cough === 0) b.forcePose = 'sing';
            if (d.t > 60) { d.phase = d.kind === 'breath' ? 'clap' : 'breath'; d.kind = d.phase; d.t = 0; d.held = 0; d.miss = 0; if (d.kind === 'clap') { d.claps = [60, 90, 105, 135].map((at) => ({ at, done: false })); m.verse = '박수!'; } else { d.need = 130; m.verse = '용이 숨을 들이쉰다'; sfx('inhale'); } }
          } else if (d.phase === 'breath') {
            if (d.t < 50) return;
            if (d.t === 50) sfx('flame');
            if (singing) d.held++;
            d.shield = singing;
            if (d.t >= 50 + d.need) {
              if (d.held >= d.need * 0.75) { sfx('cough'); d.cough = 60; smack(0.06); say('앗 뜨거! 노래 속 용이 왜 날 물어!', 90, '#ff9db5'); }
              else hurt(16);
              d.phase = 'gap'; d.t = 0; d.shield = false;
            }
          } else {
            if (clap) {
              const c = d.claps.find((q) => !q.done && Math.abs(q.at - d.t) <= WIN + 1);
              if (c) { c.done = true; sfx('clap'); m.swing = 10; smack(0.008); burst(HIT_X, 220, 40); }
            }
            for (const c of d.claps) if (!c.done && d.t > c.at + WIN + 1) { c.done = true; d.miss++; hurt(6); }
            if (d.claps.every((c) => c.done)) { if (d.miss === 0) smack(0.025); d.phase = 'gap'; d.t = 0; }
          }
        },
      },
      // 간주: 공중의 류트를 쳐서 뺏고 A S D F 로 연주
      lute: {
        enter(b, d) { Object.assign(d, { phase: 'toss', t: -40, fly: 0 }); say('이 류트 솜씨를 봐라!', 100); hint('류트가 가장 높이 뜬 박자에 Z'); },
        step(b, d, inp) {
          const m = M();
          d.t++;
          if (d.phase === 'toss') {
            b.forcePose = d.t < 0 ? 'strum' : 'point';
            if (d.t === 0) sfx('throw');
            d.fly = d.t > 0 ? Math.sin(Math.min(1, d.t / 90) * Math.PI) : 0;
            if (d.t > 0 && m.pressed.attack) {
              m.swing = 10;
              if (Math.abs(d.t - 45) <= WIN + 3) { d.phase = 'play'; d.t = 0; sfx('catch'); smack(0.02); say('내 류트! 그렇게 잡는 거 아니야!', 110, '#ff9db5'); hint('A S D F 로 연주 — 북에 맞출수록 큰 망치'); }
              else { sfx('sour'); say('하하, 빗나갔어!', 50); d.t = -30; }
            }
            if (d.t > 90) d.t = -30;
          } else {
            b.forcePose = m.combo > 6 ? 'nod' : 'panic';
            b.x = 500 + Math.sin(d.t * 0.05) * 60;
            if (quiet()) { lead(2); m.verse = '연주!'; const seq = [0, 1, 2, 3, 2, 1]; const s = Math.floor(rng() * 4); seq.forEach((v, i) => add((v + s) % 4, i)); }
            judge(d, inp, LUTE_KEYS, () => { smack(0.0085); d.hammer = 16; if (rng() < 0.15) say('…어, 좋은데?', 50, '#ff9db5'); }, () => {});
            if (d.hammer > 0) d.hammer--;
          }
        },
      },
      // 광란: 북(엇박)·피리(휘는 음표)·종(화면 흔들림), 빨간 리본은 금지, 지휘봉은 흔들어 떨구기
      frenzy: {
        enter(b, d) { Object.assign(d, { players: 3, hits: 0, speed: 0, batonT: 500, shake: 0, last: null, n: 0 }); say('이제 박자는 내가 정해!', 110, '#ff9db5'); hint('빨간 리본 음표는 치지 않기 · 지휘봉이 곡을 몰면 마우스로 화면을 잡고 좌우로 흔들기'); },
        step(b, d, inp) {
          const m = M();
          b.forcePose = d.speed > 0 ? 'swing' : 'sing';
          if (d.speed === 0 && --d.batonT <= 0) { d.speed = 1; d.shake = 0; say('빨리, 더 빨리! 손가락이 몇 개야!', 100, '#ff9db5'); sfx('whip'); }
          if (d.speed > 0) {
            if (m.mouse.down && d.last !== null) d.shake += Math.abs(m.mouse.x - d.last);
            d.last = m.mouse.down ? m.mouse.x : null;
            if (d.shake > 700) { d.speed = 0; d.batonT = 600; sfx('drop'); quake(18); smack(0.05); say('내 지휘봉!', 70, '#ff9db5'); }
          }
          if (quiet()) {
            lead(d.speed ? 2 : 3);
            const gap = d.speed ? 0.55 : 1;
            const kinds = ['drum', 'pipe', 'bell'].slice(0, d.players);
            const kind = kinds[d.n++ % kinds.length];
            m.verse = { drum: '둥-두둥', pipe: '삘릴리', bell: '뎅' }[kind];
            for (let i = 0; i < 6; i++) add(Math.floor(rng() * 4), i * gap + (kind === 'drum' && i % 2 ? gap / 2 : 0), { kind });
            add(Math.floor(rng() * 4), 6 * gap, { kind, ribbon: true });
          }
          judge(d, inp, KEYS, (n) => {
            smack(0.0085); d.hits++;
            if (n.kind === 'bell') quake(6);
            if (d.hits % 12 === 0 && d.players > 1) { d.players--; sfx('fall'); say('연주자 하나가 쓰러졌다', 80, '#8be8a8'); smack(0.02); }
          }, () => {});
        },
      },
      // 쉬는 음: 아무것도 누르지 않기
      rest: {
        enter(b, d) { Object.assign(d, { t: 0, done: 0 }); say('', 1); hint('아무것도 누르지 말 것'); },
        step(b, d) {
          const m = M();
          if (d.done) { d.done++; b.forcePose = 'fly'; if (d.done > 60) advance(); return; }
          d.t++;
          b.x = 250 + Math.sin(d.t * 0.06) * 14; b.forcePose = 'point';
          if (d.t % 120 === 0 && d.t < 360) sfx('wax');
          if (d.t % 90 === 45) say(['칠 거지?', '치고 싶지?', '치라니까!'][(d.t / 90 | 0) % 3], 60, '#ff9db5');
          const any = m.mouse.click || ['left', 'down', 'jump', 'right', 'attack', 'space', 'skill', 'keyf'].some((k) => m.pressed[k]);
          if (any && d.t > 30) { d.t = 0; hurt(12); say('쳤다! 곡이 다시 처음이야', 80, '#ff9db5'); }
          if (d.t >= 360) { d.done = 1; sfx('boom'); quake(30); b.x = 520; smack(1); burst(b.x, b.y - 40, 130, '#fff'); say('', 1); }
        },
      },
      // 긴 음: 누른 채 버티다가 추랑이 숨이 끊기면 떼고 바로 내려치기
      long: {
        enter(b, d) { Object.assign(d, { held: 0, phase: 'sing', t: 0 }); b.x = 470; say('이 음이 끝날 때까지 버티면 네 노래로 쳐 주지!', 170); hint('Z 를 누른 채 버티기 → 추랑이 숨이 끊기면 떼고 곧바로 다시 Z'); sfx('long'); },
        step(b, d, inp) {
          const m = M();
          d.t++;
          if (d.phase === 'sing') {
            b.forcePose = 'sing';
            if (inp.attack) { d.held++; if (d.held % 120 === 1) sfx('long', d.held / 120 | 0); if (d.held % 40 === 0) quake(3 + d.held / 60); }
            else if (d.held > 0) { d.held = 0; hurt(10); say('손 뗐네? 처음부터!', 80, '#ff9db5'); }
            if (d.held >= HOLD_NEED) { d.phase = 'gasp'; d.t = 0; sfx('cough'); say('아직… 안 끝났… 어… 숨이…', 90, '#cfd6ff'); }
          } else {
            b.forcePose = 'panic';
            if (!inp.attack) d.released = true;
            if (d.released && m.pressed.attack) {
              sfx('boom'); quake(34); burst(b.x, b.y - 40, 170, '#fff');
              m.cine = { t: 0 }; m.notes = []; m.line = null; m.hint = null; d.stage = { candles: 0, stamp: 0 };
              return;
            }
            if (d.t > 90) { d.phase = 'sing'; d.held = HOLD_NEED - 120; d.released = false; say('…후읍, 다시!', 70, '#ff9db5'); }
          }
        },
      },
    };

    function ending(b) {
      const m = M(), d = m.d, t = ++m.cine.t, st = d.stage;
      b.x = 470; b.y = GROUND;
      if (t === 1) b.forcePose = 'fly';
      if (t === 40) sfx('snap');
      if (t === 60) b.forcePose = 'down';
      if (t === 130) say('앵… 콜…', 120, '#cfd6ff');
      if (t === 180 || t === 215) sfx('tap');
      if (t >= 260 && t % 45 === 35 && st.candles < 5) { st.candles++; sfx('puff'); }
      if (t === 520) { st.stamp = t; sfx('stamp'); quake(20); }
      if (t >= 640) finishBoss(b);
    }

    function finishBoss(b) {
      const m = M(), p = G.player;
      if (!m || m.done) return;
      m.done = true;
      b.forceHide = true;
      b.forcePose = null;
      seat();
      p.x = 320; p.invuln = Math.max(p.invuln, 120);
      G.shots = []; G.waves = []; G.zones = []; G.fields = [];
      const old = G.hitSrc, n = G.fx.length;
      G.hitSrc = 'ghost';
      try { damageFoe(b, 1e9, 1, 0); } finally { G.hitSrc = old; }
      G.fx = G.fx.filter((e, i) => i < n || e.type !== 'num');
      if (b.hp <= 0) G.bd = null;
    }

    function newAct(i) {
      const m = M(), b = boss();
      Object.assign(m, { act: i, actT: 0, d: {}, notes: [], line: null, hint: null, verse: '', combo: 0, micWanted: false, p2: !!ACTS[i].p2, flashLane: [0, 0, 0, 0], barGone: false });
      G.shots = []; G.waves = []; G.zones = []; G.fields = [];
      G.layout = { width: W, plats: [], pads: [] };
      Object.assign(b, { x: 500, y: GROUND, vx: 0, vy: 0, rot: 0, dir: -1, state: 'rest', sq: 0, forcePose: null, forceHide: false, stun: 0, hurt: 0, flash: 0, p2: !!ACTS[i].p2 });
      seat();
      acts[ACTS[i].id].enter(b, m.d);
    }

    function advance() {
      const m = M(), b = boss();
      if (!b || m.cine) return;
      const id = ACTS[m.act].id;
      if (id === 'lute') { b.hp = b.max; sfx('smash'); quake(30); newAct(m.act + 1); return; }
      b.hp = Math.min(b.hp, floorHp(b));
      sfx('verse');
      newAct(m.act + 1);
    }

    function init(b) {
      G.bd = {
        t: 0, clock: 0, act: 0, actT: 0, d: {}, notes: [], beatAt: 0, cine: null, special: 0, done: false,
        line: null, hint: null, verse: '', combo: 0, swing: 0, mouse: NO_MOUSE, prev: {}, pressed: {}, p2: false, micWanted: false, flashLane: [0, 0, 0, 0],
      };
      G.voted = true;
      newAct(0);
    }

    function update(b) {
      if (b.state === 'down' || b.hp <= 0) { if (b.t > 0) b.t--; return; }
      if (!G.bd) init(b);
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      b.stun = b.poise = 0;
      b.vx = b.vy = 0;
    }

    function takeHit(b) {
      if (!G.bd) init(b);
      const m = M();
      if (m.done) return b.hp;
      return m.special || 0;   // 음표를 튕겨야만 다칩니다
    }

    const locked = () => !!(M() && boss());

    function lockedStep(input) {
      const m = M(), b = boss();
      if (!m || !b) return;
      const inp = input || NO_INPUT;
      m.t++; m.clock++; m.actT++;
      m.mouse = inp.mouse || NO_MOUSE;
      for (const k of ['left', 'down', 'jump', 'right', 'attack', 'space', 'skill', 'keyf']) {
        m.pressed[k] = (!!inp[k] && !m.prev[k]) || !!(inp.taps && inp.taps.has(k));
        m.prev[k] = !!inp[k];
      }
      if (m.swing > 0) m.swing--;
      for (let i = 0; i < 4; i++) if (m.flashLane[i] > 0) m.flashLane[i]--;
      if (m.line && --m.line.t <= 0) m.line = null;
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      updatePlayer(NO_INPUT);
      if (G.state !== 'play' || M() !== m) return;
      // 곡: 16분음표마다 한 걸음
      const id = ACTS[m.act].id;
      if (!m.cine && id !== 'rest' && id !== 'long' && id !== 'tune' && m.clock % 8 === 0) emit('bard', { step: m.clock / 8, level: Math.min(12, m.combo), p2: m.p2 });
      if (m.cine) { ending(b); return; }
      acts[id].step(b, m.d, inp);
      if (M() !== m || ACTS[m.act].id !== id) return;
      if (!ACTS[m.act].manual && b.hp <= floorHp(b)) {
        m.d.clearT = (m.d.clearT || 0) + 1;
        m.notes = [];
        if (m.d.clearT > 45) advance();
      }
    }

    function jump(i) {
      const b = boss();
      if (!b || !Number.isInteger(i) || !ACTS[i]) return;
      if (!G.bd) init(b);
      const m = M();
      m.cine = null; m.done = false; m.special = 0;
      G.hitstop = 0;
      G.fx = [];
      b.hp = Math.max(1, Math.ceil(b.max * ACTS[i].hp));
      newAct(i);
    }

    return { update, takeHit, locked, lockedStep, jump };
  }

  Object.assign(create, { ACTS, W, BEAT, WIN, SPEED, HIT_X, LANE_Y, KEYS, LUTE_KEYS, MIC, HOLD_NEED });
  if (typeof module !== 'undefined') module.exports = create;
  else root.BARD = create;
})(this);
