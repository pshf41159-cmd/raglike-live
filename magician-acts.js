/* 마술사 추랑이 — 개막(모자), 1막(모자 통로), 2막(거울), 3막(시선), 4막(수조), 5막(톱). */
(function (root) {
  'use strict';

  const HATS = [150, 490];
  const ASSIST = { x: 320, y: 336 };
  const MIRRORS = [110, 320, 530];
  const PLATE = { x: 320, y: 262, r: 22 };

  function acts(ctx) {
    const { G, rng, W, GROUND, clamp, sfx, quake, burst, say, bubble, hint, hurt, smack, struck, touching, lit,
      setState, resetPlayer } = ctx;
    const m = () => G.mg;
    const bodyBox = (b) => ({ x: b.x - 34, y: b.y - 74, w: 68, h: 74 });

    // ---------- 개막 ----------
    const hat = {
      enter(b, d) {
        Object.assign(d, { rolled: 0, auto: false });
        b.x = 320; b.forcePose = 'flat';
        resetPlayer(G.player, 110);
        m().dark = 0.82;
        hint('마우스가 손전등 · 무대 밑을 비추고 클릭');
      },
      step(b, d) {
        const s = m().st, mouse = m().mouse;
        if (d.rolled) {
          d.rolled++;
          b.x = 320 + d.rolled * 1.6; b.rot = d.rolled * 0.25; b.y = GROUND - Math.abs(Math.sin(d.rolled * 0.12)) * 20;
          if (d.rolled === 50) { sfx('thud'); quake(10); b.rot = 0; b.y = GROUND; b.forcePose = 'hurt'; }
          if (d.rolled > 130) ctx.advance();
          return;
        }
        if (s === 30) { sfx('squeak'); say('(장갑 낀 손이 모자에서 낑낑)', 80, '#cfd6ff'); }
        if (s === 150) say('…잠깐, 도와주지 마. 이것도 연출이야.', 140);
        if (s % 90 === 0) sfx('squeak');
        b.y = GROUND - 2 - Math.abs(Math.sin(s * 0.1)) * 5;
        const caught = mouse.click && lit(ASSIST, 60) && mouse.y > GROUND - 6;
        if (caught || s > 1500) {   // 오래 못 찾으면 혼자 빠져나옵니다
          d.rolled = 1; d.auto = !caught; sfx('click');
          say(caught ? '거길 왜 봐!' : '…됐어, 혼자 나올 수 있어!', 110, '#ff9db5');
        }
      },
    };

    // ---------- 1막 · 모자 통로 ----------
    const portal = {
      enter(b, d) {
        Object.assign(d, { objs: [], next: 70, n: 0, heads: [], cool: 0, stretch: 0, top: 0, stay: 0, at: 1, down: 0, used: {} });
        b.x = HATS[1];
        resetPlayer(G.player, 320);
        m().dark = 0.38;
        say('같은 리본 모자는 서로 통한답니다!', 120);
        hint('추랑이가 선 모자의 짝 모자를 망치로 내려찍기 · 모자 위에서 ↓ 는 통로');
      },
      step(b, d) {
        const s = m().st, p = G.player;
        if (d.cool > 0) d.cool--;
        if (d.top > 0) d.top--;
        if (d.down > 0) { d.down--; m().open = true; b.forcePose = 'hurt'; if (d.down === 0) { m().open = false; b.forcePose = null; d.stay = 0; d.at = 1 - d.at; } }
        else {
          m().open = false;
          b.x += clamp(HATS[d.at] - b.x, -3, 3);
          b.forcePose = d.next < 20 ? 'throw' : null;
          if (++d.stay > 260) { d.at = 1 - d.at; d.stay = 0; sfx('slide'); }
          b.dir = Math.sign(p.x - b.x) || 1;
          if (--d.next <= 0) {
            const kind = ['card', 'coin', 'rabbit'][d.n++ % 3];
            d.objs.push({ kind, x: b.x, y: kind === 'card' ? GROUND - 34 : GROUND - 16, vx: Math.sign(p.x - b.x || 1) * (kind === 'coin' ? 4.4 : 3.4), through: 0, r: kind === 'coin' ? 18 : 12 });
            d.next = 96; sfx('flick');
          }
        }
        // 물건은 한 모자로 들어가 짝에서 나옵니다
        for (const o of d.objs) {
          o.x += o.vx;
          const i = HATS.findIndex((x) => Math.abs(o.x - x) < 8);
          if (i >= 0 && o.through < 1 && Math.abs(b.x - HATS[i]) > 40) { o.through++; o.x = HATS[1 - i] + Math.sign(o.vx) * 12; o.y = GROUND - 40; sfx('pop'); }
          else o.y += clamp((o.kind === 'card' ? GROUND - 34 : GROUND - 16) - o.y, 0, 2);
          if (o.through && Math.abs(o.x - b.x) < 26 && d.down === 0) { o.dead = true; sfx('clang'); d.down = 70; smack(0.03); bubble(b.x, b.y - 90, '내 걸 왜 내가 맞아!', 60); }
          else if (struck(o)) { o.vx = -o.vx * 1.3; sfx('clink'); }
          else if (touching(o.x, o.y, o.r - 4)) { o.dead = true; hurt(9, o.x); }
        }
        d.objs = d.objs.filter((o) => !o.dead && o.x > -30 && o.x < W + 30);
        // 모자를 치면 짝 모자에서 거대한 망치 머리
        HATS.forEach((x, i) => {
          const h = d.used[i] || (d.used[i] = { x: x - 26, y: GROUND - 30, w: 52, h: 30 });
          if (d.cool === 0 && struck(h)) {
            d.cool = 70; d.heads.push({ x: HATS[1 - i], t: 26 }); sfx('clang'); quake(8);
            if (Math.abs(b.x - HATS[1 - i]) < 30 && d.down === 0) {
              d.down = 100; d.top = 46; smack(0.045); burst(b.x, GROUND - 60, 70, '#ffe477');
              say('사라진 건 반드시 돌아온답니다! …그 망치는 안 돌아와도 되는데!', 150, '#ff9db5');
            }
          }
        });
        for (const h of d.heads) h.t--;
        d.heads = d.heads.filter((h) => h.t > 0);
        // 통로: 모자 위에서 ↓, 또는 위에서 떨어지기
        const at = HATS.findIndex((x) => Math.abs(p.x - x) < 22);
        if (at >= 0 && d.cool === 0 && !p.plunge && !p.attack && (m().pressed.down || (!p.onGround && p.vy > 4 && p.y > GROUND - 34))) {
          p.x = HATS[1 - at]; p.y = GROUND - 30; p.vy = -9; p.onGround = false; d.cool = 45; d.stretch = 14; sfx('stretch');
        }
        if (d.stretch > 0) d.stretch--;
      },
    };

    // ---------- 2막 · 거울 미로 ----------
    function shuffle(d) {
      d.real = Math.floor(rng() * 3);
      d.plate = (d.real + 1 + Math.floor(rng() * 2)) % 3;
      d.seen = [false, false, false];
      d.slide = 30;
      sfx('slide');
    }
    const mirror = {
      enter(b, d) {
        Object.assign(d, { real: 0, plate: 0, seen: [], slide: 0, orbs: [], next: 60, out: 0 });
        b.x = MIRRORS[1]; b.forceHide = true;
        resetPlayer(G.player, 210);
        m().dark = 0.55;
        shuffle(d);
        say('어느 쪽이 진짜 나일까?', 100);
        hint('비추면 가짜 유리는 뒤가 비침 · 가운데 유리판을 클릭해 진짜 거울로 돌리고, 날아온 빛구슬을 되치기');
      },
      step(b, d) {
        const s = m().st, p = G.player, mouse = m().mouse;
        if (d.slide > 0) d.slide--;
        if (d.out > 0) {   // 거울 밖으로 굴러 나옴
          d.out--; m().open = true; m().factor = 0.3; b.forceHide = false; b.forcePose = 'hurt';
          b.x += clamp(MIRRORS[d.real] + (d.real === 2 ? -60 : 60) - b.x, -4, 4);
          if (d.out === 0) { m().open = false; b.forceHide = true; b.forcePose = null; shuffle(d); b.x = MIRRORS[d.real]; }
        } else {
          m().open = false; b.forceHide = true; b.x = MIRRORS[d.real];
          MIRRORS.forEach((x, i) => { if (i !== d.real && lit({ x, y: GROUND - 60 }, 50)) d.seen[i] = true; });
          if (mouse.click && lit(PLATE, 34)) { d.plate = (d.plate + 1) % 3; sfx('ting'); }
          if (--d.next <= 0) {
            // 거울 속 라그가 혼자 움직여 쏩니다
            const from = (d.real + 1 + Math.floor(rng() * 2)) % 3;
            d.orbs.push({ x: MIRRORS[from], y: GROUND - 34, vx: Math.sign(p.x - MIRRORS[from] || 1) * 3.2, vy: 0, back: false, r: 13 });
            d.next = 110; sfx('flick');
          }
        }
        for (const o of d.orbs) {
          if (o.back) {
            const tx = o.hop ? MIRRORS[d.plate] : PLATE.x, ty = o.hop ? GROUND - 60 : PLATE.y, a = Math.atan2(ty - o.y, tx - o.x);
            o.x += Math.cos(a) * 8; o.y += Math.sin(a) * 8;
            if (Math.hypot(tx - o.x, ty - o.y) < 10) {
              if (!o.hop) { o.hop = true; sfx('ting'); continue; }
              o.dead = true; sfx('boom'); quake(12); burst(o.x, o.y, 70, '#bfe9ff');
              if (d.plate === d.real && d.out === 0) { d.out = 110; smack(0.055); say('저건 내가 아니야! 아니, 나 맞아! 때리지 마!', 130, '#ff9db5'); }
              else if (d.out === 0) say('거긴 그냥 유리야!', 60);
            }
            continue;
          }
          o.x += o.vx;
          if (struck(o)) { o.back = true; o.hop = false; sfx('clink'); }
          else if (touching(o.x, o.y, 9)) { o.dead = true; hurt(10, o.x); }
        }
        d.orbs = d.orbs.filter((o) => !o.dead && o.x > -30 && o.x < W + 30);
      },
    };

    // ---------- 3막 · 시선 돌리기 ----------
    const gaze = {
      enter(b, d) {
        Object.assign(d, { side: 1, fold: 0, look: 0, caught: 0, first: false, birds: [], next: 50, hop: 0 });
        b.x = 420;
        resetPlayer(G.player, 160);
        m().dark = 0.66;
        say('자, 여기! 불사조만 보세요!', 110);
        hint('화려한 불사조 말고, 반대쪽 어두운 왼손을 비추기 → 휘파람 불 때 내려치기');
      },
      hand(b, d) { return { x: clamp(b.x + d.side * 66, 30, W - 30), y: GROUND - 14 }; },
      step(b, d) {
        const s = m().st, p = G.player, hand = gaze.hand(b, d);
        if (d.caught > 0) {
          d.caught--; m().open = true; m().factor = 0.3; b.forcePose = 'bow';
          if (!d.first && struck(bodyBox(b))) { d.first = true; sfx('clang'); smack(0.045); b.forcePose = 'hurt'; }
          if (d.caught === 0) { m().open = false; b.forcePose = null; d.side = -d.side; d.fold = 0; }
          return;
        }
        m().open = false;
        b.x += clamp(360 + Math.sin(s * 0.012) * 150 - b.x, -1.2, 1.2);
        b.forcePose = 'show';
        d.fold++;
        if (s % 45 === 0) sfx('scratch');
        d.look = lit(hand, 46) ? d.look + 1 : Math.max(0, d.look - 2);
        if (d.look >= 28) {
          d.caught = 130; d.look = 0; d.first = false; d.birds = [];
          sfx('whistle'); say('…안 했어. 아무것도 안 접었어.', 130, '#ff9db5');
          return;
        }
        if (d.fold >= 520) {   // 바닥이 접힘
          d.fold = 0; sfx('boom'); quake(20); p.invuln = 0; hurt(15, b.x); say('짠! 바닥이 접혔습니다!', 90, '#ff9db5'); d.side = -d.side;
        }
        if (--d.next <= 0) {
          const x = b.x - d.side * 60;
          const a = Math.atan2(p.y - 24 - (GROUND - 120), p.x - x);
          d.birds.push({ x, y: GROUND - 120, vx: Math.cos(a) * 3.4, vy: Math.sin(a) * 3.4, r: 13 });
          d.next = 66; sfx('fire');
        }
        for (const o of d.birds) {
          o.x += o.vx; o.y += o.vy;
          if (struck(o)) { o.dead = true; sfx('clink'); }
          else if (touching(o.x, o.y, 8)) { o.dead = true; hurt(9, o.x); }
        }
        d.birds = d.birds.filter((o) => !o.dead && o.y < GROUND + 20 && o.x > -30 && o.x < W + 30);
      },
    };

    // ---------- 4막 · 탈출 수조 ----------
    const TANK = { x: 390, y: 186, w: 100, h: 126 };
    function refill(b, d) {
      const left = rng() < 0.5;
      d.hinge = { x: left ? TANK.x - 22 : TANK.x + TANK.w + 22, y: TANK.y + 40 + Math.floor(rng() * 3) * 34, r: 15 };
      d.clock = 620; d.found = false; d.locked = false; d.hits = 0; d.water = 0; d.phase = 'tank';
      b.x = TANK.x + TANK.w / 2; b.y = GROUND - 8;
      sfx('water');
    }
    const tank = {
      enter(b, d) {
        Object.assign(d, { drops: [], next: 60, flood: 0, glass: { x: TANK.x, y: TANK.y, w: TANK.w, h: TANK.h } });
        resetPlayer(G.player, 120);
        m().dark = 0.5;
        refill(b, d);
        say('쇠사슬 탈출! 시계가 다 돌기 전에!', 110);
        hint('손전등으로 수조 뒤 비밀 문 경첩 찾기 → 망치로 잠그기 → 수조 깨기');
      },
      step(b, d) {
        const s = m().st, p = G.player;
        if (d.phase === 'flood') {
          d.flood--; m().open = true; m().factor = 0.42;
          b.forcePose = 'wet'; b.y = GROUND - 14 - Math.sin(s * 0.09) * 10;
          b.x += clamp(320 + Math.sin(s * 0.018) * 230 - b.x, -2.6, 2.6);
          // 떠다니는 금화를 밟고 쫓아갑니다
          G.layout.plats = [0, 1, 2].map((i) => [((s * 1.6 + i * 230) % 760) - 90, 250, 74]);
          if (d.flood === 70) { say('(모자에서 물고기가 팔딱)', 60, '#cfd6ff'); sfx('flop'); }
          if (d.flood <= 0) { m().open = false; b.forcePose = null; G.layout.plats = []; refill(b, d); }
          return;
        }
        m().open = false;
        d.water = Math.min(1, d.water + 0.004);
        b.forcePose = 'cling'; b.y = GROUND - 8 - Math.sin(s * 0.07) * 6;
        if (!d.locked) {
          if (!d.found && lit(d.hinge, 40)) { d.found = true; sfx('click'); bubble(d.hinge.x, d.hinge.y - 24, '비밀 문!', 60); }
          if (d.found && struck(d.hinge)) { d.locked = true; sfx('lock'); smack(0.03); say('잠깐, 문이 왜 안 열려? 문! 문!', 140, '#ff9db5'); }
          else if (--d.clock <= 0) {   // 탈출 성공
            sfx('splash'); quake(16); p.invuln = 0; hurt(13, b.x); say('탈출 성공! 박수!', 90, '#ff9db5'); refill(b, d);
          }
        } else if (struck(d.glass)) {
          d.hits++; sfx('ting'); quake(6);
          if (d.hits >= 3) { d.phase = 'flood'; d.flood = 260; sfx('splash'); quake(24); smack(0.045); burst(b.x, TANK.y + 60, 110, '#9fe3ff'); say('어푸푸!', 80, '#ff9db5'); d.drops = []; return; }
        }
        if (--d.next <= 0) { d.drops.push({ x: clamp(p.x + (rng() - 0.5) * 90, 20, W - 20), y: -20, r: 10 }); d.next = 48; sfx('drip'); }
        for (const o of d.drops) {
          o.y += 3.6;
          if (struck(o)) o.dead = true;
          else if (touching(o.x, o.y, 6)) { o.dead = true; hurt(7, o.x); }
          if (o.y > GROUND) o.dead = true;
        }
        d.drops = d.drops.filter((o) => !o.dead);
      },
    };

    // ---------- 5막 · 톱 ----------
    const saw = {
      enter(b, d) {
        Object.assign(d, { upper: { x: 60 }, swing: 0, cool: 0, kick: 0, squash: 0, blades: [], next: 100, box: 100 });
        b.x = 340;
        resetPlayer(G.player, 560);
        m().dark = 0.28;
        say('조수 한 명, 반으로!', 100);
        hint('←→ Space는 하반신 · 마우스 클릭은 상반신의 망치 · 추랑이를 사이에 끼우고 붙으면 납작');
        sfx('saw');
      },
      step(b, d) {
        const s = m().st, p = G.player, mouse = m().mouse, up = d.upper;
        if (d.box > 0) { d.box--; if (d.box === 40) { sfx('boom'); quake(10); } return; }
        if (d.cool > 0) d.cool--;
        if (d.swing > 0) d.swing--;
        if (d.squash > 0) {
          d.squash--; m().open = true; m().factor = 0.3; b.forcePose = 'flat'; b.sq = 0.35;
          if (d.squash === 0) { m().open = false; b.forcePose = null; b.sq = 0; up.x = b.x < 320 ? W - 60 : 60; sfx('slide'); }
          return;
        }
        m().open = false;
        // 추랑이는 상반신 쪽으로 다가갑니다
        const to = up.x + Math.sign(p.x - up.x) * 34;
        b.x = clamp(b.x + clamp(to - b.x, -1.3, 1.3), 40, W - 40);
        b.dir = Math.sign(up.x - b.x) || 1;
        b.forcePose = s % 100 > 80 ? 'tell' : null;
        // 상반신의 망치: 마우스
        if (mouse.click && d.cool === 0) {
          d.cool = 34; d.swing = 14; d.face = mouse.x >= up.x ? 1 : -1; sfx('flick');
          const reach = (b.x - up.x) * d.face;
          if (reach > -20 && reach < 110) { sfx('clang'); burst(b.x, b.y - 40, 46, '#fff'); smack(0.022); b.x = clamp(b.x + d.face * 26, 40, W - 40); }
        }
        // 하반신의 발차기
        if (struck(bodyBox(b))) { sfx('thud'); smack(0.012); b.x = clamp(b.x + (Math.sign(up.x - b.x) || 1) * 40, 40, W - 40); }
        // 둘 사이에 끼우기
        if ((b.x - up.x) * (p.x - b.x) > 0 && Math.abs(p.x - up.x) < 84) {
          d.squash = 90; sfx('squash'); quake(18); smack(0.07); b.x = (up.x + p.x) / 2;
          say('왜 둘 다 움직여?!', 110, '#ff9db5');
        }
        if (touching(b.x, b.y - 30, 14) && p.invuln <= 0 && b.forcePose === 'tell') hurt(9, b.x);
        if (--d.next <= 0) { d.blades.push({ x: b.x, vx: (Math.sign(p.x - b.x) || 1) * 3.6 }); d.next = 120; sfx('saw'); }
        for (const o of d.blades) { o.x += o.vx; if (touching(o.x, GROUND - 14, 12)) { o.dead = true; hurt(10, o.x); } }
        d.blades = d.blades.filter((o) => !o.dead && o.x > -30 && o.x < W + 30);
      },
    };

    return { hat, portal, mirror, gaze, tank, saw };
  }

  Object.assign(acts, { HATS, ASSIST, MIRRORS, PLATE });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.MAGICIAN_ACTS = acts;
})(this);
