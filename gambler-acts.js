/* 겜블러 추랑이 — 개막(동전), 1막(카드 허풍), 2막(주사위 거짓말), 3막(슬롯머신 배). */
(function (root) {
  'use strict';

  const SEAT = 150;
  const BTN_CALL = { x: 90, y: 150, w: 130, h: 34 }, BTN_LIE = { x: 255, y: 150, w: 130, h: 34 }, BTN_FOLD = { x: 420, y: 150, w: 130, h: 34 };
  const BTN_MIC = { x: 255, y: 190, w: 130, h: 24 };
  const BTN_RAISE = { x: 110, y: 130, w: 150, h: 34 }, BTN_OPEN = { x: 380, y: 130, w: 150, h: 34 };
  const TABLE = { x: 196, y: 272, w: 150, h: 40 };
  const REEL_Y = 132, REELS = [0, 1, 2].map((i) => ({ x: 418 + i * 56, y: REEL_Y, w: 50, h: 54 }));
  const SYMBOLS = ['bomb', 'chip', 'face'];

  function acts(ctx) {
    const { G, rng, W, GROUND, clamp, sfx, quake, burst, say, bubble, hint, hurt, smack, spill, struck, touching, inside,
      setState, resetPlayer, pin, dropCard } = ctx;
    const m = () => G.gm;
    const clicked = (r) => m().mouse.click && inside(m().mouse, r);
    const roll = () => 1 + Math.floor(rng() * 6);
    const count4 = (list) => list.filter((v) => v === 4).length;

    // ---------- 개막 · 동전 ----------
    const coin = {
      enter(b, d) {
        d.coin = { x: 320, y: 250, vy: 0, vx: 0, live: false, caught: false, spin: 0 };
        b.x = 470;
        resetPlayer(G.player, 150);
      },
      step(b, d) {
        const s = m().st, c = d.coin, mouse = m().mouse;
        if (m().state === 'start') {
          if (s === 1) sfx('ting');
          if (s === 40) say('앞이면 내가 이기고, 뒤면 네가 지는 거야.', 130);
          if (s === 170) say('할래? 이미 던졌어.', 120);
          if (s === 200) { setState('toss'); Object.assign(c, { live: true, x: b.x - 30, y: b.y - 60, vx: -2, vy: -7.4 }); sfx('ting'); hint('떨어지기 전에 마우스로 낚아채기 (클릭)'); }
        } else if (m().state === 'toss') {
          // 천천히 떠올라 내려옵니다.
          c.x += c.vx; c.y += c.vy; c.vy += 0.1; c.spin++;
          if (c.x < 120) c.vx = Math.abs(c.vx);
          if (s % 9 === 0) sfx('clink');
          if (mouse.click && Math.hypot(mouse.x - c.x, mouse.y - c.y) < 30) {
            c.live = false; c.caught = true;
            setState('caught'); hint(null);
            sfx('grab'); burst(c.x, c.y, 50, '#ffe27a');
            b.forcePose = 'hurt';
            say('야, 그걸 왜 잡아!', 110, '#ff9db5');
            spill(b.x, b.y - 40, 8); sfx('coins');
            b.hp = Math.max(1, b.hp - Math.round(b.max * 0.03));
          } else if (c.y > GROUND - 8 && c.vy > 0) {
            c.live = false; c.y = GROUND - 8;
            setState('lost'); hint(null);
            sfx('clink'); b.forcePose = 'tell';
            say('앞! 내가 이겼지? 칩 하나 가져갈게.', 110);
            G.player.invuln = 0; hurt(6, b.x);
          }
        } else if (s > 110) {
          ctx.advance();
        }
      },
    };

    // ---------- 1막 · 버릇 읽기 ----------
    function deal(b, d) {
      d.round++;
      d.bluff = d.round === 1 ? true : rng() < 0.5;
      d.card = { x: b.x - 70, y: -80 };
      setState('deal');
      sfx('whoosh');
      b.forcePose = null;
    }
    function decide(b, d, choice) {
      m().micWanted = false; hint(null);
      d.choice = choice;
      if (choice === 'fold') {
        say('접어? 겁쟁이!', 90);
        G.player.invuln = 0; hurt(4, b.x);
        d.left = 140; d.every = 30; setState('rain');
      } else if (d.bluff) {
        setState('win'); m().open = true; b.forcePose = 'down';
        if (choice === 'lie') { sfx('lie'); say('내, 내가 언제 눈을 깜빡였어!', 130, '#ff9db5'); smack(0.1); d.left = 200; }
        else { sfx('cardflip'); say('허, 허풍인 거 어떻게 알았어?!', 120, '#ff9db5'); smack(0.075); d.left = 150; }
        quake(14);
      } else {
        b.forcePose = 'tell'; sfx('slam');
        say(choice === 'lie' ? '거짓말? 진짜거든! 벌이다!' : '진짜지롱! 카드 비다!', 120);
        d.left = choice === 'lie' ? 300 : 240; d.every = choice === 'lie' ? 14 : 20;
        setState('rain');
      }
    }
    const cards = {
      enter(b, d) {
        Object.assign(d, { round: 0 });
        resetPlayer(G.player, SEAT);
        deal(b, d);
      },
      step(b, d) {
        const s = m().st, state = m().state;
        if (state === 'deal') {
          pin(SEAT);
          if (s <= 24) d.card.y = -80 + (GROUND - 30 + 80) * (s / 24) ** 2;
          if (s === 24) { sfx('slam'); quake(14); }
          if (s > 55) {
            setState('tell'); m().micWanted = !!d.mic;
            hint('A(←) 따라가기 · D(→) 접기 · 허풍이다 싶으면 "거짓말!" 단추 (마이크를 켜면 외쳐도 됨)');
            if (d.round === 1) bubble(260, 120, '관객: 쟤 또 저러네…', 160);
          }
        } else if (state === 'tell') {
          pin(SEAT);
          if (d.bluff) {
            // 허풍: 탁자를 쾅 치며 눈을 부릅뜹니다.
            if (s % 66 === 1) { sfx('slam'); quake(9); say('올인이야! 겁나지?!', 60, '#ff9db5'); }
            b.forcePose = s % 66 < 30 ? 'tell' : null;
          } else {
            // 센 패: 모자를 만지작거리며 약한 척합니다.
            b.forcePose = null;
            if (s === 1) say('음… 이번 패는 좀 별론데…', 110, '#cfd6ff');
            if (s % 40 === 1) sfx('cardflip');
          }
          if (s % 48 === 0) sfx('heart');
          if (clicked(BTN_MIC)) { d.mic = !d.mic; m().micWanted = d.mic; sfx('click'); }
          m().voiceHold = m().voice > 0.55 ? (m().voiceHold || 0) + 1 : 0;
          if (s > 20) {
            if (m().pressed.left || clicked(BTN_CALL)) decide(b, d, 'call');
            else if (m().pressed.right || clicked(BTN_FOLD)) decide(b, d, 'fold');
            else if (clicked(BTN_LIE) || m().voiceHold >= 5) decide(b, d, 'lie');
            else if (s > 420) decide(b, d, 'fold');
          }
        } else if (state === 'rain') {
          if (--d.left > 30 && d.left % d.every === 0) {
            dropCard(G.player.x + (rng() - 0.5) * 70, 30, 9);
            dropCard(60 + rng() * 520, 44, 9);
          }
          if (d.left <= 0 && !m().rain.length) deal(b, d);
        } else if (state === 'win') {
          if (--d.left <= 0) { m().open = false; deal(b, d); }
        }
      },
    };

    // ---------- 2막 · 주사위 거짓말 ----------
    function newRound(b, d) {
      d.round++;
      d.loaded = d.round % 2 === 0;
      d.mine = [0, 1, 2, 3, 4].map(roll);
      d.theirs = [0, 1, 2, 3, 4].map(roll);
      if (d.loaded) { d.theirs[0] = 4; d.theirs[1] = 4; }
      d.n = clamp(count4(d.theirs) + 1 + (rng() < 0.5 ? 1 : 0), 2, 6);
      d.by = 'boss';
      d.opened = null; d.shake = 0; d.shaken = false; d.showLoad = false; d.last = null;
      setState('turn');
      b.forcePose = null;
      say('"4가 ' + d.n + '개"', 90);
      sfx('rattle');
      hint('A(←) 하나 올려 부르기 · 탁자를 망치로 내려치면(D) 전부 열기 · 화면을 잡고 흔들면 납 주사위 확인');
    }
    function open(b, d, by) {
      const total = count4(d.mine) + count4(d.theirs), truthful = total >= d.n;
      const loser = truthful ? by : d.by;
      d.opened = { total, loser };
      setState('drop'); hint(null);
      sfx('open'); quake(8);
      say('4는 모두 ' + total + '개! ' + (loser === 'boss' ? '추랑이 패배' : '라그 패배'), 110, loser === 'boss' ? '#8be8a8' : '#ff9db5');
      d.die = { x: loser === 'boss' ? b.x : G.player.x, y: -50, loser };
    }
    const dice = {
      enter(b, d) {
        Object.assign(d, { round: 0 });
        resetPlayer(G.player, SEAT);
        newRound(b, d);
      },
      step(b, d) {
        const s = m().st, state = m().state, mouse = m().mouse;
        if (state === 'turn' || state === 'think') {
          // 화면 흔들기
          if (mouse.down && !d.shaken && mouse.y > 60 && !inside(mouse, BTN_RAISE) && !inside(mouse, BTN_OPEN)) {
            if (d.last !== null) { const dx = Math.abs(mouse.x - d.last); d.shake += Math.min(dx, 60); if (dx > 8 && s % 6 === 0) { sfx('rattle'); quake(3); } }
            d.last = mouse.x;
          } else d.last = null;
          if (d.shake > 420 && !d.shaken) {
            d.shaken = true; quake(12);
            if (d.loaded) {
              d.showLoad = true; sfx('thud');
              b.forcePose = 'tell';
              say('원래 무거운 주사위도 있는 거야!', 100, '#ff9db5');
              d.hand = { x: b.x - 30, y: b.y - 50 };
              setState('sleeve');
              hint('소매에서 새 주사위를 꺼내는 손을 클릭!');
              return;
            }
            sfx('rattle'); bubble(b.x, b.y - 90, '달그락… 멀쩡한데?', 70);
          }
        }
        if (state === 'turn') {
          const tableHit = struck(TABLE);
          if (tableHit) { sfx('slam'); quake(14); open(b, d, 'me'); return; }
          if (s > 15 && (m().pressed.right || clicked(BTN_OPEN))) { open(b, d, 'me'); return; }
          if (s > 15 && (m().pressed.left || clicked(BTN_RAISE))) {
            if (d.n >= 10) { open(b, d, 'me'); return; }
            d.n++; d.by = 'me'; sfx('clink');
            say('라그: "4가 ' + d.n + '개"', 70, '#9fd8ff');
            setState('think');
          }
          if (m().state === 'turn' && s > 900) open(b, d, 'me');
        } else if (state === 'think') {
          b.forcePose = s % 30 < 15 ? 'tell' : null;
          if (s > 55) {
            b.forcePose = null;
            const guess = count4(d.theirs) + 1;
            if (d.n >= 10 || d.n > guess + (rng() < 0.45 ? 1 : 0)) { say('못 믿겠어! 열어!', 70); open(b, d, 'boss'); }
            else { d.n++; d.by = 'boss'; say('"4가 ' + d.n + '개"', 80); sfx('clink'); setState('turn'); }
          }
        } else if (state === 'sleeve') {
          const h = d.hand;
          h.x = b.x - 30 - Math.min(1, s / 100) * 110; h.y = b.y - 50 + Math.sin(s * 0.2) * 5;
          if (mouse.click && Math.hypot(mouse.x - h.x, mouse.y - h.y) < 26) {
            sfx('click'); spill(h.x, h.y, 12); sfx('spill');
            say('와르르르! 소매 속 주사위가 다 쏟아졌다!', 120, '#8be8a8');
            smack(0.11); m().open = true; b.forcePose = 'down'; d.hand = null; d.left = 170;
            setState('win'); hint('지금 때리기!');
          } else if (s > 110) {
            d.theirs = [0, 1, 2, 3, 4].map(roll); d.hand = null; d.showLoad = false; d.loaded = false;
            say('바꿔치기 성공~', 70); sfx('cardflip');
            setState('turn');
          }
        } else if (state === 'drop') {
          const die = d.die;
          if (s > 40 && die.y < GROUND - 30) {
            die.y = Math.min(GROUND - 30, die.y + 15);
            if (die.y >= GROUND - 30) {
              sfx('thud'); quake(20); burst(die.x, GROUND - 20, 70, '#fff1d6');
              if (die.loser === 'boss') { smack(0.085); b.forcePose = 'down'; m().open = true; }
              else { G.player.invuln = 0; hurt(14, die.x + 1); }
            }
          }
          if (s > 150) { m().open = false; newRound(b, d); }
        } else if (state === 'win') {
          if (--d.left <= 0) { m().open = false; newRound(b, d); }
        }
      },
    };

    // ---------- 3막 · 슬롯머신 배 ----------
    const symbolAt = (d, i) => d.stopped[i] !== null ? d.stopped[i] : (Math.floor(d.spinT / 16) + i) % 3;
    function result(b, d) {
      const r = d.stopped;
      setState('result'); hint(null);
      if (r[0] === r[1] && r[1] === r[2]) {
        sfx('fanfare');
        if (r[0] === 0) { say('폭탄 셋! 배에서 펑!', 130, '#8be8a8'); quake(24); burst(b.x, b.y - 40, 110, '#ff8a3d'); smack(0.13); m().open = true; b.forcePose = 'down'; d.left = 170; }
        else if (r[0] === 1) { say('칩 셋! 칩이 쏟아진다!', 120, '#ffe27a'); smack(0.075); G.player.hp = Math.min(G.player.max, G.player.hp + 18); spill(b.x, b.y - 40, 30); d.left = 100; }
        else {
          say('추랑이 셋! 작은 것들이 튀어나왔다', 120);
          d.minis = [0, 1, 2].map((i) => ({ x: b.x - 40 - i * 40, y: GROUND, vx: -1.6 - i * 0.3, r: 16 }));
          d.left = 420;
        }
      } else if (r[0] === r[1]) {
        sfx('slip'); b.forcePose = 'tell'; quake(6);
        say('아깝다~! 한 번만 더 하면 될 것 같지? 그치?', 130, '#ff9db5'); sfx('laugh');
        for (let i = -2; i <= 2; i++) dropCard(G.player.x + i * 66, 40 + Math.abs(i) * 8, 9);
        d.left = 130;
      } else {
        say('꽝!', 60); d.left = 60;
      }
    }
    const slot = {
      enter(b, d) {
        Object.assign(d, { stopped: [null, null, null], spinT: 0, minis: [], chips: [], reels: REELS });
        b.x = 500;
        say('레버를 당겨 봐. 당길 수 있으면!', 130);
        hint('머리의 레버를 망치로 치고, 마우스 클릭으로 릴을 하나씩 세우기');
      },
      step(b, d) {
        const s = m().st, state = m().state, p = G.player;
        d.lever = d.lever || { x: b.x - 16, y: b.y - 92, w: 32, h: 60 };
        if (state === 'start') {
          b.forcePose = null;
          if (struck(d.lever)) { setState('spin'); d.stopped = [null, null, null]; d.spinT = Math.floor(rng() * 48); sfx('lever'); hint('마우스 클릭으로 릴 멈추기 · 폭탄 셋을 노려'); }
          else if (s % 130 === 100) { d.chips.push({ x: b.x - 30, y: GROUND - 14, vx: -3.4 }); sfx('whoosh'); }
        } else if (state === 'spin') {
          d.spinT++;
          if (d.spinT % 16 === 0) sfx('reel');
          let i = -1;
          if (m().mouse.click) i = REELS.findIndex((r) => inside(m().mouse, r));
          if (i < 0 && s > 600) i = d.stopped.indexOf(null);
          if (i >= 0 && d.stopped[i] === null) { d.stopped[i] = symbolAt(d, i); sfx('ding', d.stopped.filter((v) => v !== null).length); }
          if (s % 90 === 60) { d.chips.push({ x: b.x - 30, y: GROUND - 14, vx: -3 }); sfx('whoosh'); }
          if (d.stopped.every((v) => v !== null)) result(b, d);
        } else if (state === 'result') {
          if (d.minis.length) {
            for (const o of d.minis) {
              o.x += o.vx;
              if (o.x < 30 || o.x > W - 30) o.vx = -o.vx;
              if (struck({ x: o.x, y: GROUND - 18, r: o.r })) { o.dead = true; sfx('punch'); smack(0.012); burst(o.x, GROUND - 18, 30, '#fff'); }
              else if (touching(o.x, GROUND - 14, 12)) hurt(6, o.x);
            }
            d.minis = d.minis.filter((o) => !o.dead);
          }
          if (--d.left <= 0 || (d.clearMinis && !d.minis.length)) { d.minis = []; d.stopped = [null, null, null]; m().open = false; b.forcePose = null; setState('start'); hint('머리의 레버를 망치로 치기'); }
        }
        for (const c of d.chips) {
          c.x += c.vx;
          if (struck({ x: c.x, y: c.y, r: 12 })) { c.dead = true; sfx('punch'); }
          else if (touching(c.x, c.y, 10)) { c.dead = true; hurt(8, c.x); }
        }
        d.chips = d.chips.filter((c) => !c.dead && c.x > -20);
        d.symbols = [0, 1, 2].map((i) => SYMBOLS[symbolAt(d, i)]);
        p.drop = 0;
      },
    };

    return { coin, cards, dice, slot };
  }

  Object.assign(acts, { SEAT, BTN_MIC, BTN_CALL, BTN_LIE, BTN_FOLD, BTN_RAISE, BTN_OPEN, TABLE, REELS, SYMBOLS });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.GAMBLER_ACTS = acts;
})(this);
