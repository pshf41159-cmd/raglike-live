/* 서커스 추랑이 앞부분: 개막, 야바위, 컵 떨어뜨리기, 라그 저글링.
   규칙만 담당합니다. 그림은 circus-view.js가 m.d를 읽어 그립니다. */
(function (root) {
  'use strict';

  const SLOT = [220, 320, 420];             // 컵 자리
  const CUP_Y = 286, CW = 58, CH = 62;      // 컵 바닥 높이와 크기
  const HAND = { l: 178, r: 222, y: 276 };  // 저글링하는 라그의 두 손
  const ITEMS = ['ball', 'ball', 'club', 'plate', 'chicken', 'bowling'];
  const WINDOW = 11;                        // 손에 닿는 순간 앞뒤 여유(프레임)

  function acts(ctx) {
    const {
      G, rng, GROUND, clamp, lerp, sfx, quake, stop, burst, say, bubble, hint,
      hurt, smack, swung, floorHp, setState, advance, boss,
    } = ctx;
    const M = () => G.cx;
    const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    const cupRect = (o) => ({ x: o.x - CW / 2, y: o.y - CH, w: CW, h: CH });

    // ---------- 개막: 북을 굴리며 등장해서 제 북에 깔립니다 ----------
    const intro = {
      enter(b, d) {
        const m = M(), p = G.player;
        m.lock = true;
        p.x = 140;
        p.facing = 1;
        b.x = 700;
        Object.assign(d, { drum: 760, roll: 0 });
      },
      step(b, d, input) {
        const m = M(), t = m.st, p = G.player;
        p.x = 140;
        p.y = GROUND;
        p.vx = p.vy = 0;
        if (t === 1) sfx('fanfare');
        if (t === 20) say('오늘 함께해 줄 관객 한 분을 모시겠습니다!', 100);
        if (t <= 90) {
          d.drum = lerp(760, 470, t / 90);
          b.x = d.drum + 62;
          if (t % 12 === 0) sfx('stomp', 0, 0.5);
        }
        if (t === 118) say('어디 가. 걔야. 망치 든 애.', 80);
        if (t === 150) { b.x = 430; b.forcePose = 'cheer'; sfx('fanfare'); }
        if (t >= 196 && t < 236) d.drum = lerp(470, 430, (t - 196) / 40);
        if (t === 196) { sfx('drumroll'); b.forcePose = 'throw'; }
        if (t === 236) { b.sq = 0.55; b.forcePose = 'down'; sfx('splat'); quake(14); burst(430, GROUND - 8, 60); }
        if (t === 290) { b.sq = 0.2; sfx('squish'); bubble(b.x, b.y - 74, '(왕관 닦는 중)', 60); }
        if (t === 350) { b.sq = 0; b.forcePose = 'cheer'; d.drum = 800; say('방금 거는 애들 웃으라고 한 거고.', 90); }
        const skip = t > 30 && input.mouse && input.mouse.click;
        if (t >= 440 || skip) advance();
      },
    };

    // ---------- 야바위: 마우스로 컵(과 왕관)을 고릅니다 ----------
    const bySlot = (d, slot) => d.cups.findIndex((o) => o.slot === slot);
    function place(d) { for (const o of d.cups) { o.x = SLOT[o.slot]; o.y = CUP_Y; o.lift = 0; } }
    const crownRect = () => ({ x: 288, y: 144, w: 64, h: 40 });

    function newRound(d) {
      const m = M();
      d.target = Math.floor(rng() * 3);
      d.choice = -1;
      d.won = false;
      d.wrong = 0;
      d.swap = null;
      d.bean = d.round === 3 ? 'back' : 'cup';
      place(d);
      setState('show');
      say(d.round === 1 ? '빨간 콩 한 알. 잘 봐, 여기 있지?' :
        d.round === 2 ? '어쭈, 맞혔네? 한 판 더!' : '너 눈썰미 뭐야? 마지막으로 딱 한 판만!', 100);
      m.hint = null;
    }
    function planSwaps(d) {
      d.swaps = [];
      let last = -1;
      for (let i = 0, n = [0, 3, 5, 7][d.round]; i < n; i++) {
        let pair = Math.floor(rng() * 3);
        if (pair === last) pair = (pair + 1) % 3;
        last = pair;
        d.swaps.push([[0, 1], [1, 2], [0, 2]][pair]);
      }
      d.swapAt = 0;
      d.dur = [0, 30, 21, 17][d.round];
    }

    const cups = {
      enter(b, d) {
        const m = M(), p = G.player;
        m.lock = true;
        p.x = 100;
        p.facing = 1;
        b.x = 320;
        b.forcePose = 'clap';
        Object.assign(d, { round: 1, cups: [0, 1, 2].map((slot) => ({ slot })), slots: SLOT, y: CUP_Y, w: CW, h: CH, crown: crownRect() });
        newRound(d);
      },
      step(b, d) {
        const m = M(), t = m.st;
        b.x = 320;
        b.y = GROUND - 84;   // 탁자 뒤 상자에 올라서 있습니다.
        if (m.state === 'show') {
          const o = d.cups[d.target];
          o.lift = d.round === 3 ? (t < 70 ? Math.min(50, t * 5) : Math.max(0, 50 - (t - 70) * 4)) :
            t < 12 ? t / 12 * 54 : t > 56 ? Math.max(0, (74 - t) / 18 * 54) : 54;
          if (d.round === 3) {
            // 콩을 뒤로 빼돌리다 장갑에 붙고, 털었더니 제 왕관에 쏙.
            if (t === 24) { d.bean = 'glove'; sfx('squish'); }
            if (t === 44) say('(어? 이거 왜 안 떨어져)', 50);
            if (t === 58) { d.bean = 'fly'; sfx('gem'); }
            if (t === 74) { d.bean = 'crown'; sfx('clink'); }
          }
          if (t >= 82) { o.lift = 0; planSwaps(d); setState('shuffle'); }
        } else if (m.state === 'shuffle') {
          if (!d.swap) {
            if (d.swapAt >= d.swaps.length) { setState('pick'); return; }
            const [a, c] = d.swaps[d.swapAt++];
            d.swap = { a: bySlot(d, a), b: bySlot(d, c), from: a, to: c, t: 0 };
            sfx('drag', 0, (SLOT[a] + SLOT[c] - 640) / 640);
            if (d.round === 3) { sfx('clink'); bubble(352, 140, '또록', 16, '#ffd45e'); }
          }
          const s = d.swap, q = Math.min(1, ++s.t / d.dur), arc = Math.sin(q * Math.PI);
          const A = d.cups[s.a], B = d.cups[s.b];
          A.x = lerp(SLOT[s.from], SLOT[s.to], q);
          B.x = lerp(SLOT[s.to], SLOT[s.from], q);
          A.y = CUP_Y - arc * 30;
          B.y = CUP_Y + arc * 10;
          if (q >= 1) { A.slot = s.to; B.slot = s.from; d.swap = null; place(d); }
        } else if (m.state === 'pick') {
          hint(d.round < 3 ? '콩이 든 컵을 마우스로 클릭!' : d.wrong ? '"또록" 소리는 위에서 났어. 왕관을 클릭!' : '콩은 어디 있을까? 클릭!');
          let choice = -1;
          if (m.mouse.click) {
            choice = d.cups.findIndex((o) => inRect(m.mouse, cupRect(o)));
            if (d.round === 3 && inRect(m.mouse, d.crown)) {
              d.won = true;
              d.bean = 'out';
              b.forcePose = 'hurt';
              say('컵을 봐야지! 왜 위를 봐! 그거 경품 아니야!', 110);
              setState('reveal');
              return;
            }
          }
          if (t > 420 && d.round === 3 && t % 90 === 0) { sfx('clink'); bubble(352, 140, '또록', 40, '#ffd45e'); }
          if (choice >= 0 || t > 720) {
            d.choice = choice >= 0 ? choice : d.target;
            sfx('click');
            setState('reveal');
          }
        } else if (m.state === 'reveal') {
          m.hint = null;
          const o = d.choice >= 0 ? d.cups[d.choice] : null;
          if (d.round < 3) {
            // 틀려도 추랑이가 콩을 몰래 넣어 줘서 무조건 이깁니다.
            if (t === 1 && d.choice !== d.target) say('어? 손이… 옳지, 거기 맞아! 눈썰미 봐라~', 80);
            if (t === 16) { d.target = d.choice; d.won = true; sfx('gem'); }
            o.lift = t < 20 ? 0 : Math.min(58, (t - 20) * 5);
            if (t === 34) { sfx('dingdong'); smack(0.04); b.forcePose = 'clap'; }
            if (t >= 100) { d.round++; newRound(d); }
          } else if (d.won) {
            if (t === 1) sfx('patter', 0, 0);
            if (t === 26) { sfx('dingdong'); burst(320, 164, 74); smack(0.08); }
            if (t >= 120) advance();
          } else {
            o.lift = Math.min(58, t * 5);
            if (t === 16) { sfx('giggle'); d.wrong++; say(d.wrong > 1 ? '거기도 없지~ (또록)' : '짠~ 비었지롱! 다른 컵도 볼래?', 80); }
            if (t >= 70) { o.lift = 0; setState('pick'); }
          }
        }
      },
    };

    // ---------- 컵 떨어뜨리기: 피하고, 박힌 컵을 올려치고, 종처럼 두들깁니다 ----------
    const DROP_W = 78, DROP_H = 74;
    const dropRect = (c) => ({ x: c.x - DROP_W / 2, y: c.y - DROP_H, w: DROP_W, h: DROP_H });

    const drop = {
      enter(b, d) {
        const p = G.player;
        p.x = 160;
        b.x = 540;
        b.forcePose = 'cheer';
        Object.assign(d, { cups: [], next: 50, traps: 0, rings: 0, trap: null, w: DROP_W, h: DROP_H });
        say('컵이 작다고 깔봤지? 커져라!', 90);
        sfx('grow');
      },
      step(b, d) {
        const m = M(), p = G.player;
        if (m.state === 'start') setState('rain');
        if (m.state === 'rain') {
          m.open = false;
          m.hidden = false;
          hint('그림자를 피하고, 바닥에 박힌 컵을 망치로 올려쳐!');
          b.x += clamp((p.x > 320 ? 90 : 550) - b.x, -2.4, 2.4);
          b.y = GROUND;
          b.dir = Math.sign(p.x - b.x) || -1;
          if (--d.next <= 0 && d.cups.length < 2) {
            d.next = 96;
            d.cups.push({ x: clamp(p.x, 60, 580), y: -10, vy: 0, warn: 46, stuck: 0, landed: false });
            b.forcePose = 'throw';
          }
          for (const c of d.cups) {
            if (c.warn > 0) {
              c.warn--;
              if (c.warn > 16) c.x += clamp(p.x - c.x, -2.2, 2.2);
              if (c.warn === 0) sfx('whoosh');
              continue;
            }
            if (!c.landed) {
              c.vy = Math.min(13, c.vy + 0.8);
              c.y += c.vy;
              if (Math.abs(p.x - c.x) < DROP_W / 2 + 4 && c.y > p.y - p.h && c.y - DROP_H < p.y) hurt(10, c.x);
              if (c.y >= GROUND) {
                c.y = GROUND;
                c.landed = true;
                c.stuck = 190;
                sfx('bang');
                quake(10);
                burst(c.x, GROUND - 4, 54, '#cfd6e8');
              }
              continue;
            }
            c.stuck--;
            if (swung('cup', dropRect(c))) {
              d.trap = { x: c.x, y: GROUND, t: 0, from: { x: b.x, y: b.y } };
              d.cups = [];
              d.rings = 0;
              b.forcePose = 'fall';
              sfx('clang');
              quake(9);
              stop(6);
              say('어? 어어?', 50);
              setState('trap');
              return;
            }
          }
          d.cups = d.cups.filter((c) => !c.landed || c.stuck > 0);
        } else if (m.state === 'trap') {
          const t = m.st, T = d.trap;
          T.t = t;
          if (t <= 34) {
            // 뒤집힌 컵에 쏙 빠지고 나머지 컵이 차례로 덮입니다.
            const q = t / 34;
            b.x = lerp(T.from.x, T.x, q);
            b.y = lerp(T.from.y, GROUND - 24, q) - Math.sin(q * Math.PI) * 130;
            b.rot = q * Math.PI * 2;
          } else {
            m.hidden = true;
            b.x = T.x;
            b.y = GROUND;
            b.rot = 0;
          }
          if (t === 36) { sfx('clunk'); sfx('clunk'); quake(7); }
          if (t === 50) say(d.traps ? '토끼 나오는 컵이라니까!' : '이거 원래 토끼 나오는 거거든? 토끼 지금 나랑 같이 있거든?', 100);
          if (t > 40) {
            hint('컵 옆구리를 쳐!');
            if (swung('bell', dropRect(T))) {
              d.rings++;
              sfx('bell', d.rings);
              burst(T.x, GROUND - 38, 60 + d.rings * 12, '#fff1b5');
              bubble(T.x + (rng() - 0.5) * 30, GROUND - DROP_H - 12, d.rings >= 3 ? '얘가 내 왕관을 먹어!' : '까앙!', 40);
              T.shake = 14;
              smack(0.027);
            }
          }
          if (T.shake > 0) T.shake--;
          if (d.rings >= 3 || t > 420) {
            if (d.rings > 0) d.traps++;
            sfx('pop');
            burst(T.x, GROUND - 40, 70);
            d.trap = null;
            d.next = 70;
            m.hidden = false;
            b.forcePose = 'hurt';
            m.hint = null;
            if (d.traps >= 2) { advance(); return; }
            setState('rain');
          }
        }
      },
    };

    // ---------- 라그 저글링: 손에 닿는 순간 ← → ----------
    function launch(m, d, o, pass) {
      const dur = pass ? Math.max(48, 80 - d.passes * 3) : Math.max(56, 84 - d.catches * 3);
      let due = m.actT + dur;
      for (const other of d.items) if (other !== o && Math.abs(other.due - due) < 24) due = other.due + 24;
      o.from = o.from || { x: 440, y: 240 };
      o.born = m.actT;
      o.due = due;
      o.side = rng() < 0.5 ? -1 : 1;
    }
    function addItem(m, d, pass) {
      const o = { kind: ITEMS[Math.min(d.made++, ITEMS.length - 1)], from: { x: 450, y: 250 }, due: m.actT + 999 };
      d.items.push(o);
      launch(m, d, o, pass);
      sfx('toss', d.made);
    }

    const juggle = {
      enter(b, d) {
        const m = M(), p = G.player;
        m.lock = true;
        p.x = 200;
        p.facing = 1;
        b.x = 470;
        b.forcePose = 'throw';
        Object.assign(d, { hand: HAND, items: [], made: 0, catches: 0, passes: 0, window: WINDOW, fly: [], miss: 0, prevL: true, prevR: true, flash: 0, side: 0 });
        say('세계 최고의 저글러! …아야. 아야. 지금부터야.', 100);
      },
      step(b, d, input) {
        const m = M(), p = G.player, t = m.st;
        const l = !!input.left, r = !!input.right;
        const edgeL = (l && !d.prevL) || !!(input.taps && input.taps.has('left'));
        const edgeR = (r && !d.prevR) || !!(input.taps && input.taps.has('right'));
        d.prevL = l;
        d.prevR = r;
        if (d.flash > 0) d.flash--;
        for (const f of d.fly) f.t++;
        d.fly = d.fly.filter((f) => f.t < 30);
        if (m.state !== 'fold') {
          p.x = 200;
          p.y = GROUND;
          p.vx = p.vy = 0;
          p.facing = 1;
          b.x = 470;
          b.y = GROUND;
        }
        if (m.state === 'start') {
          if (t === 34 || t === 58) sfx('bonk');
          if (t >= 100) { say('자, 해 봐!', 70); setState('solo'); addItem(m, d, false); }
          return;
        }
        if (m.state === 'take') {
          if (t === 1) { say('…너 해 봤어? 이리 내. 마무리는 선생님이 할게.', 110); b.forcePose = 'hurt'; d.items = []; }
          if (t >= 110) { b.forcePose = 'clap'; setState('pass'); addItem(m, d, true); addItem(m, d, true); }
          return;
        }
        if (m.state === 'solo' || m.state === 'pass') {
          const pass = m.state === 'pass';
          hint(pass ? '박자에 맞춰 ← → 로 추랑이한테 넘겨!' : '물건이 손에 닿는 순간 그쪽 방향키 ← →');
          for (const [edge, side] of [[edgeL, -1], [edgeR, 1]]) {
            if (!edge) continue;
            const o = d.items.find((x) => x.side === side && Math.abs(m.actT - x.due) <= WINDOW);
            if (!o) continue;
            const at = { x: side < 0 ? HAND.l : HAND.r, y: HAND.y };
            d.flash = 8;
            d.side = side;
            sfx(o.kind === 'chicken' ? 'chicken' : o.kind === 'plate' ? 'clink' : 'catch', 0, side * 0.3);
            if (pass) {
              d.passes++;
              d.items.splice(d.items.indexOf(o), 1);
              d.fly.push({ kind: o.kind, from: at, t: 0 });
              b.forcePose = d.passes > 5 ? 'fall' : 'clap';
              if (d.passes === 3) say('좋아, 좋아. 천천히.', 60);
              if (d.passes === 6) say('야, 이 닭 누구 거야? 하나씩! 하나씩!', 90);
              if (d.passes % 2 === 0) smack(0.016);
              if (d.passes >= 10) { d.items = []; setState('ball'); return; }
              addItem(m, d, true);
              if (d.passes === 4) addItem(m, d, true);
            } else {
              d.catches++;
              o.from = at;
              launch(m, d, o, false);
              if (d.catches >= 12) { setState('take'); return; }
              if (d.catches % 3 === 2 && d.items.length < 4) addItem(m, d, false);
            }
          }
          for (const o of d.items) {
            if (m.actT - o.due <= WINDOW) continue;
            d.miss++;
            sfx('crash');
            hurt(5, o.side < 0 ? HAND.l : HAND.r);
            bubble(p.x, p.y - 74, '놓쳤다!', 30, '#ff9aa8');
            o.from = { x: 450, y: 250 };
            launch(m, d, o, pass);
          }
        } else if (m.state === 'ball') {
          if (t === 1) { sfx('toss', 5); say('어? 그건 너무 무거—', 50); }
          if (t === 46) {
            sfx('splat');
            sfx('crash');
            burst(470, GROUND - 40, 110);
            quake(16);
            stop(9);
            b.sq = 0.45;
            b.forcePose = 'down';
            smack(0.02);
            m.lock = false;   // 여기서부터 다시 망치를 휘두를 수 있습니다.
            m.open = true;
            d.hits = 0;
            G.player.attack = null;
            setState('fold');
          }
        } else if (m.state === 'fold') {
          b.y = GROUND;
          b.sq = 0.45 + Math.sin(m.t * 0.4) * 0.05;
          hint('지금이야! 망치로 때려! (Z)');
          if (swung('fold', { x: b.x - 34, y: GROUND - 54, w: 68, h: 54 })) {
            d.hits++;
            sfx('accordion', d.hits);
            burst(b.x, GROUND - 26, 60);
            smack(0.025);
          }
          if (d.hits >= 3 || t > 300 || b.hp <= floorHp(b)) advance();
        }
      },
    };

    return { intro, cups, drop, juggle };
  }

  if (typeof module !== 'undefined') module.exports = acts;
  else root.CIRCUS_ACTS = acts;
})(this);
