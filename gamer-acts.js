/* 게이머 추랑이 — 개막(새 캐릭터), 1막(버튼 뺏기), 2막(퍼즐), 3막(슈팅), 4막(격투). */
(function (root) {
  'use strict';

  const SLOT = 40, ROW_X = 240, SLOTS = 8;   // 퍼즐: 추랑이 발밑 한 줄
  const CODE = ['jump', 'jump', 'down', 'down', 'left', 'right', 'left', 'right', 'skill', 'attack'];
  const MOVES = [
    { id: 'fire', name: '파동권!', keys: ['↓', '↘', '→', 'P'] },
    { id: 'rush', name: '돌진권!', keys: ['→', '→', 'P'] },
    { id: 'upper', name: '승룡권!', keys: ['→', '↓', '↘', 'P'] },
  ];

  function acts(ctx) {
    const { G, rng, W, GROUND, clamp, sfx, quake, burst, say, bubble, hint, hurt, smack, struck, touching, inside,
      setState, resetPlayer } = ctx;
    const m = () => G.gx;
    const bodyBox = (b) => ({ x: b.x - 34, y: b.y - 76, w: 68, h: 76 });

    // ---------- 개막 · 새 캐릭터 ----------
    const intro = {
      enter(b, d) {
        d.cable = 0;
        b.x = 500; b.forcePose = 'sit';
        resetPlayer(G.player, 150);
      },
      step(b, d) {
        const s = m().st, p = G.player;
        if (s === 1) sfx('boot');
        if (s === 20) say('새 캐릭터 입장', 80, '#fff1b5');
        if (s === 100) say('…어? 새 캐릭터네. 튜토리얼부터 해 줄게.', 110);
        if (s === 180) { sfx('clank'); d.cable = 1; quake(10); say('점프는 스페이스, 죽는 건 자동.', 110); }
        if (s === 210 || s === 250 || s === 290) { p.vy = -8; p.onGround = false; sfx('press'); b.forcePose = 'tell'; }
        if (s === 320) b.forcePose = null;
        if (s > 340 && p.onGround) ctx.advance();
      },
    };

    // ---------- 1막 · 버튼 뺏기 ----------
    const ICONS = ['jump', 'attack', 'left', 'right'];
    const buttons = {
      enter(b, d) {
        Object.assign(d, { icons: [], next: 40, n: 0, hazards: [], force: null, stumble: 0, slide: 0 });
        resetPlayer(G.player, 160);
        say('A! B! 말 들어, 캐릭터!', 120);
        hint('★ 버튼은 망치로 되치기 · ESC 설정에서 점프↔공격을 바꿔 봐');
      },
      step(b, d) {
        const s = m().st, p = G.player, set = m().set;
        // 추랑이
        if (d.stumble > 0) { d.stumble--; m().open = true; b.forcePose = 'down'; }
        else {
          m().open = false;
          b.forcePose = d.next < 14 ? 'tell' : null;
          if (d.slide) { b.x = clamp(b.x + d.slide, 340, 580); d.slide *= 0.9; if (Math.abs(d.slide) < 0.3) d.slide = 0; }
          else b.x += clamp(470 + Math.sin(s * 0.015) * 80 - b.x, -1.4, 1.4);
          if (b.air) { b.airV += 0.4; b.y += b.airV; if (b.y >= GROUND) { b.y = GROUND; b.air = false; } }
        }
        if (d.stumble === 0 && --d.next <= 0) {
          const kind = ICONS[d.n % 4 === 3 ? 1 : d.n % ICONS.length];
          d.n++;
          d.icons.push({ kind, x: b.x - 20, y: b.y - 40, star: d.n % 3 === 0, back: false, r: 15 });
          sfx('press');
          d.next = 74;
        }
        for (const o of d.icons) {
          const to = o.back ? { x: b.x, y: b.y - 36 } : { x: p.x, y: p.y - 8 };
          const a = Math.atan2(to.y - o.y, to.x - o.x), sp = o.back ? 7 : 3.4;
          o.x += Math.cos(a) * sp; o.y += Math.sin(a) * sp;
          if (!o.back && o.star && struck(o)) { o.back = true; sfx('ding'); burst(o.x, o.y, 36, '#ffe45c'); continue; }
          if (Math.hypot(to.x - o.x, to.y - o.y) > 14) continue;
          o.dead = true;
          if (o.back) {   // 추랑이가 그 행동을 합니다
            sfx('clang'); smack(0.035); bubble(b.x, b.y - 96, '어? 왜 내가?!', 60);
            if (o.kind === 'jump') { b.air = true; b.airV = -8; }
            else if (o.kind === 'attack') d.stumble = 50;
            else d.slide = o.kind === 'left' ? -9 : 9;
          } else if (o.kind === 'jump' && set.swap) {   // 키가 바뀌어 있으면 점프하려다 허공에 주먹질
            sfx('punch'); say('A! A! 왜 때려? 점프하라고!', 110, '#ff9db5');
            d.stumble = 110; smack(0.04);
          } else {   // 라그가 말을 안 듣습니다
            if (o.kind === 'jump') { if (p.onGround) { p.vy = -8.6; p.onGround = false; } d.hazards.push({ x: p.x, t: 44, high: true }); }
            else if (o.kind === 'attack') { d.hazards.push({ x: p.x, t: 34, high: false }); p.attack = null; }
            else { p.vx = o.kind === 'left' ? -8 : 8; d.hazards.push({ x: clamp(p.x + (o.kind === 'left' ? -70 : 70), 30, W - 30), t: 30, high: false }); }
          }
        }
        d.icons = d.icons.filter((o) => !o.dead);
        // 강제로 움직인 자리에 떨어지는 '게임 오버' 블록
        for (const h of d.hazards) {
          if (--h.t === 0) { quake(6); sfx('thud'); const y = h.high ? GROUND - 80 : GROUND - 16; if (Math.abs(p.x - h.x) < 30 && Math.abs(p.y - 16 - y) < 46) hurt(10, h.x); }
        }
        d.hazards = d.hazards.filter((h) => h.t > -10);
      },
    };

    // ---------- 2막 · 퍼즐 ----------
    const slotRect = (i) => ({ x: ROW_X + i * SLOT, y: GROUND - 26, w: SLOT, h: 26 });
    const puzzle = {
      enter(b, d) {
        Object.assign(d, { row: Array(SLOTS).fill(false), falling: [], loose: [], next: 30, drag: null, stuck: 0, shrinkCd: 0, fell: 0, kick: 500 });
        b.x = ROW_X + SLOTS * SLOT / 2; b.y = GROUND - 26;
        resetPlayer(G.player, 90);
        say('장르는 퍼즐이야!', 100);
        hint('블록을 마우스로 잡아 추랑이 발밑 한 줄 채우기 · ESC 설정에서 화면 크기를 줄여 봐');
      },
      step(b, d) {
        const s = m().st, p = G.player, mouse = m().mouse, set = m().set;
        if (d.shrinkCd > 0) d.shrinkCd--;
        const width = W * set.size, left = (W - width) / 2;
        d.left = left; d.width = width;
        p.x = clamp(p.x, left + 12, left + width - 12);
        const filled = d.row.filter(Boolean).length;
        // 화면을 줄이면 블록이 서로 끼어 추랑이가 갇힙니다.
        if (set.size < 0.7 && d.shrinkCd === 0 && filled + d.loose.length >= 3 && d.stuck === 0 && !d.fell) {
          d.stuck = 190; d.shrinkCd = 900; m().open = true; sfx('creak'); smack(0.07);
          say('화면 줄이는 건 반칙이지!', 120, '#ff9db5');
        }
        if (d.fell > 0) {   // 한 줄이 지워져 추랑이가 떨어짐
          d.fell--; m().open = true; b.forcePose = 'down';
          b.y = Math.min(GROUND, b.y + 4);
          if (d.fell === 0) { b.y = GROUND - 26; m().open = false; b.forcePose = null; }
        } else if (d.stuck > 0) {
          d.stuck--; b.forcePose = 'hurt';
          if (d.stuck === 0) { m().open = false; b.forcePose = null; set.size = 1; delete m().changed.size; say('화면 다시 키울 거야!', 90, '#ff9db5'); }
        } else {
          m().open = false;
          b.forcePose = s % 90 < 20 ? 'tell' : null;
          if (--d.next <= 0 && d.falling.length + d.loose.length < 7) {
            // 추랑이가 블록을 돌려 던집니다
            const x = left + 30 + rng() * (width - 60);
            d.falling.push({ x, y: -20, spin: 0, c: Math.floor(rng() * 4) });
            d.next = 56; sfx('tick');
          }
          if (--d.kick <= 0) {   // 가끔 한 칸을 걷어찹니다
            const at = d.row.lastIndexOf(true);
            if (at >= 0) { d.row[at] = false; sfx('punch'); bubble(b.x, b.y - 90, '치워!', 50); }
            d.kick = 420;
          }
        }
        for (const q of d.falling) {
          q.y += 2.4; q.spin += 0.08;
          if (touching(q.x, q.y, 16) && !q.hit) { q.hit = true; hurt(8, q.x); }
          if (q.y >= GROUND - 16) { q.dead = true; d.loose.push({ x: q.x, y: GROUND - 16, c: q.c }); sfx('thud'); }
        }
        // 마우스로 블록 끌기
        if (mouse.click && !d.drag) {
          const q = d.falling.concat(d.loose).find((o) => Math.hypot(mouse.x - o.x, mouse.y - o.y) < 26);
          if (q) { d.drag = { c: q.c }; q.dead = true; sfx('grab'); }
        }
        d.falling = d.falling.filter((q) => !q.dead);
        d.loose = d.loose.filter((q) => !q.dead);
        if (d.drag && !mouse.down) {
          const i = Math.floor((mouse.x - ROW_X) / SLOT);
          if (i >= 0 && i < SLOTS && mouse.y > GROUND - 110 && !d.row[i] && !d.fell) { d.row[i] = true; sfx('click'); }
          else d.loose.push({ x: clamp(mouse.x, left + 16, left + width - 16), y: GROUND - 16, c: d.drag.c });
          d.drag = null;
        }
        G.layout.plats = d.loose.map((q) => [q.x - 18, q.y - 16, 36]);
        if (!d.fell && d.row.every(Boolean)) {
          d.row.fill(false); d.fell = 130; d.stuck = 0;
          sfx('fanfare'); burst(b.x, GROUND - 14, 150, '#ffe45c'); quake(20);
          say('한 줄 삭제!', 90, '#8be8a8');
          smack(0.085);
        }
      },
    };

    // ---------- 3막 · 슈팅 ----------
    const shooter = {
      enter(b, d) {
        Object.assign(d, { shots: [], next: 50, scroll: 0, y: 200, home: { x: 520, y: 180 }, dodge: 0 });
        b.x = 520; b.y = 180;
        resetPlayer(G.player, 100);
        G.player.y = 200;
        say('이번엔 슈팅! 피융피융!', 100);
        hint('←→↑↓로 망치를 타고 날기 · ESC 설정에서 밝기를 0으로 내리면?');
      },
      step(b, d, input) {
        const s = m().st, p = G.player, dark = m().set.bright < 0.18;
        d.scroll += 4;
        // 망치를 타고 납니다
        const vx = (input.right ? 1 : 0) - (input.left ? 1 : 0), vy = (input.down ? 1 : 0) - (input.jump ? 1 : 0);
        p.x = clamp(p.x + vx * 3.6 + p.vx * 0.2, 24, W - 24);
        d.y = clamp(d.y + vy * 3.6, 70, GROUND - 4);
        p.y = d.y; p.vy = 0; p.onGround = false; p.plunge = false; p.jumps = 0;
        if (dark) {
          // 안 보여서 가만히 서서 아무 데나 쏩니다
          m().open = true; m().factor = 0.55;
          b.forcePose = 'tell';
          if (s % 80 === 1) say('어디야? 불 켜!', 60, '#ff9db5');
        } else {
          m().open = false; m().factor = 0.3;
          b.forcePose = null;
          d.home.y = 170 + Math.sin(s * 0.025) * 80;
          b.x += clamp(d.home.x - b.x, -3, 3); b.y += clamp(d.home.y - b.y, -2.4, 2.4);
          // 보이면 망치를 피해 달아납니다
          if (struck(bodyBox(b))) { sfx('whoosh'); d.home.x = b.x < 320 ? 540 : 110; b.x = d.home.x; bubble(b.x, b.y - 90, '안 맞지롱!', 50); }
        }
        if (--d.next <= 0) {
          const a = dark ? rng() * Math.PI * 2 : Math.atan2(p.y - 24 - (b.y - 34), p.x - b.x);
          for (let i = -1; i <= 1; i++) d.shots.push({ x: b.x, y: b.y - 34, vx: Math.cos(a + i * 0.2) * 4, vy: Math.sin(a + i * 0.2) * 4 });
          d.next = dark ? 40 : 52;
          sfx('pew');
        }
        for (const q of d.shots) {
          q.x += q.vx; q.y += q.vy;
          if (struck({ x: q.x, y: q.y, r: 8 })) { q.dead = true; sfx('clink'); }
          else if (touching(q.x, q.y, 6)) { q.dead = true; hurt(9, q.x); }
        }
        d.shots = d.shots.filter((q) => !q.dead && q.x > -20 && q.x < W + 20 && q.y > -20 && q.y < GROUND + 40);
      },
    };

    // ---------- 4막 · 격투 ----------
    function nextMove(d) {
      d.n++;
      d.move = MOVES[(d.n - 1) % MOVES.length];
      d.typed = 0; d.wait = 46;
    }
    const fight = {
      enter(b, d) {
        Object.assign(d, { n: 0, shots: [], zones: [], code: 0, power: 0, combo: 0, open: 0, dash: 0 });
        b.x = 470;
        resetPlayer(G.player, 170);
        nextMove(d); d.wait = 90;
        say('Round 1', 80, '#fff1b5'); sfx('gong');
        hint('커맨드를 다 입력하기 전에 때려 끊기 · 비밀 코드: ↑↑↓↓←→←→ X Z');
      },
      step(b, d) {
        const s = m().st, p = G.player, set = m().set;
        // 비밀 코드
        for (const k of ['jump', 'down', 'left', 'right', 'skill', 'attack']) {
          if (!m().pressed[k] || d.power > 0) continue;
          if (k === CODE[d.code]) { d.code++; sfx('beep', d.code); }
          else d.code = k === CODE[0] ? (d.code === 2 && k === 'jump' ? 2 : 1) : 0;
          if (d.code === CODE.length) { d.code = 0; d.power = 480; sfx('fanfare'); say('파워업! "그 코드는 반칙이잖아!"', 140, '#ffe45c'); }
        }
        if (d.power > 0) { d.power--; p.invuln = Math.max(p.invuln, 2); }
        const interval = set.volume < 0.2 ? 30 : 15;   // 제 목소리가 안 들리면 커맨드가 느려집니다
        if (d.open > 0) {
          d.open--; m().open = true; m().factor = d.power > 0 ? 1 : 0.45; b.forcePose = 'hurt';
          if (d.open === 0) { b.forcePose = null; m().open = false; nextMove(d); }
        } else {
          m().open = d.power > 0; m().factor = 0.6;
          const want = clamp(p.x + (p.x < 320 ? 190 : -190), 70, W - 70);
          b.x += clamp(want - b.x, -1.6, 1.6);
          b.dir = Math.sign(p.x - b.x) || 1;
          if (d.wait > 0) { d.wait--; b.forcePose = null; }
          else {
            b.forcePose = 'tell';
            if (s % interval === 0) { d.typed++; sfx('press'); }
            // 다 입력하기 전에 맞으면 기술이 끊깁니다
            if (d.typed < d.move.keys.length && struck(bodyBox(b))) {
              d.combo++; sfx('punch'); burst(b.x, b.y - 40, 50, '#fff'); say(d.combo + ' 콤보! 끊겼다', 60, '#8be8a8');
              smack(d.power > 0 ? 0.055 : 0.038); d.open = 70; d.typed = 0;
            } else if (d.typed >= d.move.keys.length) {
              const id = d.move.id;
              say(d.move.name, 50, '#ff9db5'); d.combo = 0;
              if (id === 'fire') { d.shots.push({ x: b.x, y: GROUND - 24, vx: b.dir * 5 }); sfx('pew'); }
              else if (id === 'rush') { d.dash = { to: p.x, v: b.dir * 9, t: 30 }; sfx('whoosh'); }
              else { d.zones.push({ x: p.x, t: 30, h: 150 }); sfx('whoosh'); }
              nextMove(d);
            }
          }
          if (d.dash) {
            b.x = clamp(b.x + d.dash.v, 40, W - 40);
            if (touching(b.x, b.y - 30, 24)) hurt(11, b.x);
            if (--d.dash.t <= 0) d.dash = 0;
          }
        }
        for (const q of d.shots) {
          q.x += q.vx;
          if (struck({ x: q.x, y: q.y, r: 14 })) { q.dead = true; sfx('clink'); }
          else if (touching(q.x, q.y, 12)) { q.dead = true; hurt(10, q.x); }
        }
        d.shots = d.shots.filter((q) => !q.dead && q.x > -20 && q.x < W + 20);
        for (const z of d.zones) if (--z.t === 0) { quake(8); sfx('thud'); if (Math.abs(p.x - z.x) < 34 && p.y > GROUND - z.h) hurt(12, z.x + 1); }
        d.zones = d.zones.filter((z) => z.t > -12);
      },
    };

    return { new: intro, buttons, puzzle, shooter, fight };
  }

  Object.assign(acts, { SLOT, ROW_X, SLOTS, CODE, MOVES });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.GAMER_ACTS = acts;
})(this);
