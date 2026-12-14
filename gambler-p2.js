/* 겜블러 추랑이 — 2페이즈(더블 오어 낫싱, 손버릇 예측)와 마지막 룰렛. */
(function (root) {
  'use strict';

  const RED = { x: 236, y: 252, w: 92, h: 60 }, BLACK = { x: 344, y: 252, w: 92, h: 60 };
  const RAKE_Y = 236;
  const BAND = 80;   // 룰렛 바닥 한 칸 너비. 짝수 칸이 빨강

  function acts(ctx) {
    const { G, rng, W, GROUND, clamp, lerp, sfx, quake, stop, burst, say, bubble, hint, hurt, smack, spill, struck, touching, inside,
      setState, finishBoss, resetPlayer, transition, dropCard, floorHp } = ctx;
    const m = () => G.gm;
    const bodyBox = (b) => ({ x: b.x - 34, y: b.y - 76, w: 68, h: 76 });

    // 바닥을 굴러오는 칩
    function rollChip(d, x, vx) { d.chips.push({ x, y: GROUND - 14, vx }); sfx('whoosh'); }
    function chipsStep(d) {
      for (const c of d.chips) {
        c.x += c.vx;
        if (struck({ x: c.x, y: c.y, r: 12 })) { c.dead = true; sfx('punch'); }
        else if (touching(c.x, c.y, 10)) { c.dead = true; hurt(9, c.x); }
      }
      d.chips = d.chips.filter((c) => !c.dead && c.x > -20 && c.x < W + 20);
    }

    // ---------- 2페이즈 · 더블 오어 낫싱 ----------
    const double = {
      enter(b, d) {
        Object.assign(d, { hits: 0, pot: 0, chips: [], goal: 520, wheelT: 300, pick: null, streak: 5, band: BAND });
        resetPlayer(G.player, 130);
        d.hp = G.player.hp;
        say('더 가야지! 방송인이 거기서 멈춰?', 140);
        hint('때릴 때마다 걸린 피해가 두 배 · 스페이스바로 챙기기 · 맞으면 전부 날아감');
      },
      step(b, d) {
        const p = G.player, a = m().actT;
        // 추랑이는 룰렛 위를 이리저리 달립니다.
        if (Math.abs(b.x - d.goal) < 6) d.goal = 90 + rng() * 460;
        b.x += clamp(d.goal - b.x, -2.6, 2.6);
        b.dir = Math.sign(p.x - b.x) || 1;
        b.forcePose = d.hitT > 0 ? 'hurt' : null;
        if (d.hitT > 0) d.hitT--;
        // 맞으면 걸어 둔 것이 전부 날아갑니다.
        if (p.hp < d.hp && d.hits > 0) {
          sfx('beep'); spill(b.x, b.y - 90, 16); say('삐이익! 전부 날아갔다~', 90, '#ff9db5');
          d.hits = 0; d.pot = 0;
        }
        if (struck(bodyBox(b))) {
          d.hits++; d.hitT = 10;
          const cap = Math.max(0, b.hp - floorHp(b)) / b.max;
          d.pot = Math.min(cap, 0.011 * 2 ** (d.hits - 1));
          sfx('cymbal', Math.min(8, d.hits)); quake(5); stop(3);
          d.goal = b.x < 320 ? 420 + rng() * 140 : 80 + rng() * 140;
        } else if (a % 40 === 0 && touching(b.x, b.y - 30, 26)) hurt(10, b.x);
        if (m().pressed.space && d.hits > 0) {
          sfx('cash');
          say('챙겼다! ×' + 2 ** (d.hits - 1), 90, '#8be8a8');
          smack(d.pot);
          d.hits = 0; d.pot = 0;
        }
        if (a % 84 === 50) rollChip(d, b.x, b.x > p.x ? -3.6 : 3.6);
        chipsStep(d);
        // 전광판: 연속 기록을 내세우지만 다음 색은 매번 반반입니다.
        if (--d.wheelT === 150) { d.pick = rng() < 0.5 ? 'red' : 'black'; d.shown = true; say('전광판: 검정 ' + d.streak + '연속! 다음은 빨강!', 100, '#ffd45e'); sfx('marble'); }
        if (d.wheelT <= 0) {
          const safe = d.pick === 'red' ? 0 : 1;
          say(d.pick === 'red' ? '빨강!' : '또 검정!', 60, d.pick === 'red' ? '#ff6b7d' : '#cfd6ff');
          if (d.pick === 'black') d.streak++; else d.streak = 1;
          for (let i = 0; i < W / BAND; i++) if (i % 2 !== safe) G.zones.push({ x: i * BAND + BAND / 2, y: GROUND, w: BAND - 12, h: 130, t: 45, t0: 45, dmg: 13 });
          d.land = d.pick; d.landT = 90;
          d.wheelT = 380; d.pick = null; d.shown = false;
        }
        if (d.landT > 0) d.landT--;
        d.hp = p.hp;
      },
    };

    // ---------- 2페이즈 · 손버릇 예측 ----------
    const habit = {
      enter(b, d) {
        Object.assign(d, { left: 0, right: 0, jump: 0, next: 100, lost: 0, mouseReady: true, kb: 0, auto: 0, chips: [], guess: null });
        b.x = 500;
        resetPlayer(G.player, 160);
        say('네 다음 행동? 다 적어 놨어!', 130);
        hint('키보드 버릇은 다 읽힌다 · 마우스로 라그를 잡아 끌면?');
      },
      step(b, d, input) {
        const p = G.player, mouse = m().mouse, a = m().actT;
        const jumped = m().pressed.jump;
        if (input.left) d.left++;
        if (input.right) d.right++;
        if (jumped) d.jump += 30;
        // 마우스로 라그를 잡아 끌기
        if (mouse.click && Math.hypot(mouse.x - p.x, mouse.y - (p.y - 24)) < 46) m().dragging = true;
        if (!mouse.down) m().dragging = false;
        const moved = m().dragging;
        if (moved) {
          p.x = clamp(mouse.x, 20, W - 20); p.y = clamp(mouse.y + 24, 110, GROUND);
          p.vx = 0; p.vy = 0; p.onGround = p.y >= GROUND - 1; p.facing = b.x > p.x ? 1 : -1; p.plunge = false;
          if (d.mouseReady && d.lost === 0) {
            d.lost = 270; d.mouseReady = false; d.kb = 0; d.guess = null; G.zones = []; d.chips = [];
            say('어? 누구세요? 손이 바뀌었잖아!', 140, '#8be8a8'); sfx('pages'); hint('수첩을 뒤지는 동안 끌고 다니며 패기!');
          }
        }
        if (d.lost > 0) {
          d.lost--;
          m().open = true; m().factor = 0.6;
          b.forcePose = d.auto > 0 ? 'hurt' : 'tell';
          if (d.auto > 0) d.auto--;
          if (a % 40 === 0) sfx('pages');
          if (moved && Math.hypot(p.x - b.x, p.y - b.y) < 78 && a % 22 === 0) { d.auto = 12; sfx('punch'); burst(b.x, b.y - 40, 44, '#fff'); smack(0.017); }
          if (d.lost === 0) { m().open = false; d.next = 90; say('사각사각… 새 버릇, 적는 중!', 100); sfx('scribble'); hint('다시 키보드로 — 한동안 키보드를 쓰면 마우스가 낯설어진다'); d.left = d.right = d.jump = 0; }
          return;
        }
        m().open = false;
        b.forcePose = null;
        // 키보드를 한동안 쓰면 마우스가 다시 낯설어집니다.
        if (!moved && (input.left || input.right || jumped) && ++d.kb >= 150 && !d.mouseReady) { d.mouseReady = true; say('(수첩에 키보드 버릇이 가득 찼다)', 80, '#cfd6ff'); hint('지금 마우스로 끌기!'); }
        b.x += clamp((p.x < 320 ? 500 : 140) - b.x, -1.8, 1.8);
        b.dir = Math.sign(p.x - b.x) || 1;
        // 읽은 대로 막기
        if (struck(bodyBox(b))) {
          sfx('whoosh'); bubble(b.x, b.y - 90, '그럴 줄 알았어!', 60);
          b.x = b.x < 320 ? 520 : 110;
        }
        if (--d.next === 40) {
          d.guess = moved || !d.mouseReady && m().dragging ? 'mouse' : d.jump > Math.max(d.left, d.right) ? 'jump' : d.left >= d.right ? 'left' : 'right';
          say({ left: '너 또 왼쪽으로 갈 거지?', right: '이번엔 오른쪽이지?', jump: '또 뛸 거잖아!', mouse: '마우스도 다 봤어!' }[d.guess], 70, '#ff9db5');
          sfx('scribble');
        }
        if (d.next <= 0) {
          const g = d.guess, at = (dx, delay) => G.zones.push({ x: clamp(p.x + dx, 24, W - 24), y: GROUND, w: 46, h: g === 'jump' ? 190 : 80, t: delay, t0: delay, dmg: 13 });
          if (g === 'left') { at(0, 40); at(-60, 34); at(-120, 34); }
          else if (g === 'right') { at(0, 40); at(60, 34); at(120, 34); }
          else { at(0, 34); at(-70, 44); at(70, 44); }
          sfx('cardflip');
          d.left = Math.floor(d.left / 2); d.right = Math.floor(d.right / 2); d.jump = Math.floor(d.jump / 2);
          d.next = 100;
        }
        if (a % 130 === 90) rollChip(d, b.x, b.x > p.x ? -3.8 : 3.8);
        chipsStep(d);
      },
    };

    // ---------- 마지막 · 마지막 룰렛 ----------
    function pushAll(b, d) {
      d.pile = { x: RED.x + RED.w / 2, held: false, dx: 0, last: null };
      d.ball = { a: 0, v: 0.34 };
      d.glance = { state: 'away', t: 110 };
      d.rake = null;
      setState('start');
      b.forcePose = null;
    }
    const last = {
      enter(b, d) {
        b.x = 530;
        resetPlayer(G.player, 110);
        pushAll(b, d);
        say('전 재산, 전부 빨강.', 130, '#ff9db5');
        hint('추랑이가 등 돌린 사이 칩 더미를 마우스로 검정 칸에 끌어 옮기기 · 돌아보면 손 멈추기');
        sfx('coins');
      },
      step(b, d) {
        const s = m().st, state = m().state, mouse = m().mouse, p = G.player, pile = d.pile;
        if (state === 'start') {
          if (s > 90) { setState('roll'); sfx('marble'); }
          return;
        }
        if (state === 'roll') {
          const total = 620, q = Math.min(1, s / total);
          d.ball.v = 0.34 * (1 - q) + 0.012;
          d.ball.a += d.ball.v;
          if (s % Math.max(4, Math.floor(1.6 / d.ball.v)) === 0) sfx('tick');
          // 추랑이의 곁눈질
          const g = d.glance;
          if (--g.t <= 0) {
            if (g.state === 'away') { g.state = 'warn'; g.t = 36; bubble(b.x, b.y - 96, '…?', 36); sfx('heart'); }
            else if (g.state === 'warn') { g.state = 'look'; g.t = 55; }
            else { g.state = 'away'; g.t = 80 + Math.floor(rng() * 70); }
          }
          b.dir = g.state === 'look' ? -1 : 1;
          b.forcePose = g.state === 'look' ? 'tell' : null;
          if (mouse.click && inside(mouse, { x: pile.x - 34, y: RED.y - 26, w: 68, h: RED.h + 26 })) { pile.held = true; pile.last = mouse.x; }
          if (!mouse.down) pile.held = false;
          let moving = false;
          if (pile.held) {
            const dx = mouse.x - pile.last;
            moving = Math.abs(dx) > 0.4;
            pile.x = clamp(pile.x + clamp(dx, -3, 3), RED.x + RED.w / 2, BLACK.x + BLACK.w / 2);
            pile.last = mouse.x;
            if (moving && s % 10 === 0) sfx('clink');
          }
          if (g.state === 'look' && moving) {
            sfx('beep'); quake(10);
            say('지금 뭐 하는 거야!', 90, '#ff9db5');
            pile.x = RED.x + RED.w / 2; pile.held = false;
            G.player.invuln = 0; hurt(10, b.x);
            for (let i = -1; i <= 1; i++) dropCard(p.x + i * 70, 40, 9);
          }
          if (s >= total) {
            pile.held = false; b.dir = -1;
            sfx('click'); quake(8);
            d.ball.a = Math.PI;   // 구슬은 빨강에
            if (pile.x >= BLACK.x + 14) {
              setState('won'); hint(null); sfx('fanfare');
              say('이겼다아아!', 80); b.forcePose = 'tell';
            } else {
              setState('lost'); b.forcePose = 'tell';
              say('빨강! 전부 내 거야!', 100, '#ff9db5');
              G.player.invuln = 0; hurt(18, b.x);
              spill(p.x, p.y - 40, 20); sfx('spill');
            }
          }
          return;
        }
        if (state === 'lost') {
          if (s > 120) { pushAll(b, d); say('한 판 더! 전부 빨강!', 100); hint('칩 더미를 검정 칸으로 끌어 옮기기'); }
          return;
        }
        if (state === 'won') {
          if (s === 90) { b.forcePose = 'hurt'; say('…어? 내 칩 왜 검정에 있어?', 110); }
          if (s === 200) say('잠깐, 이건 무효야! 사기라고!', 110, '#ff9db5');
          if (s === 250) { setState('rake'); d.rake = { x: -60, y: RAKE_Y, w: 34, h: 76 }; sfx('creak'); b.x = 430; hint('갈퀴를 망치로 내려치기!'); }
          return;
        }
        if (state === 'rake') {
          b.forcePose = 'tell';
          const r = d.rake;
          r.x = Math.min(pile.x - 70, r.x + 5);
          if (s % 20 === 0) sfx('rake');
          if (struck(r)) {
            sfx('boom'); quake(30); stop(10);
            burst(r.x + 17, r.y + 40, 130, '#ffe27a');
            transition('ending');
            d.stage = { bury: 0, stamp: 0, coin: 0 };
          }
        }
      },
      ending(b, d, t) {
        const stage = d.stage;
        b.x = 430; b.y = GROUND;
        if (t === 1) { b.forcePose = 'down'; sfx('spill'); }
        if (t <= 60) { stage.bury = t / 60; if (t % 6 === 0) { spill(b.x + (rng() - 0.5) * 80, GROUND - 110, 4); sfx('clink'); } }
        if (t === 80) say('다음 판은… 내가…', 110, '#cfd6ff');
        if (t === 130) sfx('clink');
        if (t === 200) { stage.drop = true; sfx('thud'); }
        if (t === 330) { stage.coin = 1; sfx('ting'); }
        if (t === 380) sfx('ting');
        if (t === 430) { stage.stamp = t; sfx('stamp'); quake(22); }
        if (t >= 540) finishBoss(b);
      },
    };

    return { double, habit, last };
  }

  Object.assign(acts, { RED, BLACK, RAKE_Y, BAND });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.GAMBLER_P2 = acts;
})(this);
