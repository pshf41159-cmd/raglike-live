/* 서커스 추랑이 뒷부분: 죽음의 구체, 인간 대포알, 외줄타기, 2페이즈 '다 해!', 마지막.
   규칙만 담당합니다. 그림은 circus-view.js가 m.d를 읽어 그립니다. */
(function (root) {
  'use strict';

  const GLOBE = { x: 320, y: 166, r: 150 };
  const LEFT = 170, RIGHT = 470;           // 구체 바닥 양 끝
  const WALL_L = 52, WALL_R = 588;         // 안전망
  const ROPE_HI = 176, ROPE_LO = 214;
  const POSTS = [64, 576];

  function acts(ctx) {
    const {
      G, rng, GROUND, clamp, lerp, sfx, quake, stop, burst, say, bubble, hint,
      hurt, smack, swung, touch, floorHp, setState, advance, finishBoss, boss,
    } = ctx;
    const M = () => G.cx;
    const around = (x, y, w, h) => ({ x: x - w / 2, y: y - h, w, h });

    // ---------- 죽음의 구체 ----------
    // 세로 돌기: 바닥을 훑고 지나감(뛰어넘기). 가로 돌기: 전조등 높이가 낮으면 점프, 높으면 그대로·대시.
    function newRun(d, fast) {
      const bike = d.bike;
      d.kind = rng() < 0.5 ? 'v' : 'h';
      d.high = d.kind === 'h' && rng() < 0.5;
      bike.dir = bike.x < 320 ? 1 : -1;
      d.warn = fast ? 36 : 52;
      sfx('rev', d.high ? 1 : 0, bike.dir < 0 ? 0.6 : -0.6);
    }

    const globe = {
      enter(b, d) {
        const m = M(), p = G.player;
        m.hidden = true;
        p.x = 320;
        Object.assign(d, { ball: GLOBE, bike: { x: LEFT, y: GROUND, dir: 1, ang: 0 }, kind: 'v', high: false, warn: 0, loop: 0, wobble: 0, blind: false, falls: 0, roll: null, spin: 0 });
        say('세상에서 제일 빠른 게 나거든! …앗.', 90);
      },
      step(b, d) {
        const m = M(), p = G.player, t = m.st, bike = d.bike;
        p.x = clamp(p.x, LEFT + 6, RIGHT - 6);
        b.x = bike.x;
        b.y = bike.y;
        if (m.state === 'start') {
          if (t === 46) { sfx('crash'); say('방금 거 본 사람. 내려.', 70); }
          if (t >= 100) { newRun(d); setState('ready'); }
          return;
        }
        if (m.state === 'ready') {
          hint(d.kind === 'v' ? '앞바퀴를 뛰어넘어!' : d.high ? '전조등이 높아. 뛰지 말고 서 있거나 대시!' : '전조등이 낮아. 뛰어!');
          if (--d.warn <= 0) { setState('run'); sfx('engine', 3, bike.dir * 0.4); }
        } else if (m.state === 'run') {
          const speed = d.blind ? 8.6 : 7;
          bike.x += bike.dir * speed;
          bike.y = d.high ? GROUND - 66 : GROUND;
          bike.ang = 0;
          if (t % 9 === 0) sfx('engine', 2, (bike.x - 320) / 200);
          if (touch(around(bike.x, bike.y, 40, d.high ? 26 : 30))) hurt(9, bike.x);
          if ((bike.dir > 0 && bike.x >= RIGHT) || (bike.dir < 0 && bike.x <= LEFT)) {
            bike.x = bike.dir > 0 ? RIGHT : LEFT;
            d.loop = 0;
            setState(d.kind === 'v' ? 'loop' : 'wait');
          }
        } else if (m.state === 'loop') {
          // 구체를 따라 천장을 돌아 반대편 벽까지(피할 것 없음)
          const q = clamp(t / 44, 0, 1), from = bike.dir > 0 ? 1 : -1;
          bike.x = 320 + from * Math.cos(q * Math.PI) * (RIGHT - 320);
          bike.y = GROUND - Math.sin(q * Math.PI) * 250;
          bike.ang = -from * q * Math.PI;
          if (q >= 1) { bike.dir = from; bike.x = from > 0 ? LEFT : RIGHT; bike.y = GROUND; bike.ang = 0; setState('wait'); }
        } else if (m.state === 'wait') {
          // 벽 앞에서 휘청이는 동안 헬멧(위)이나 뒷바퀴(안쪽 아래)를 칠 수 있습니다.
          bike.y = GROUND;
          const inward = bike.x > 320 ? -1 : 1;
          hint('휘청일 때! 뒷바퀴를 치거나, 뛰어서 헬멧을 내려쳐');
          const helmet = around(bike.x, GROUND - 38, 34, 26), wheel = around(bike.x + inward * 20, GROUND, 26, 30);
          if (G.player.onGround && swung('wheel', wheel)) {
            sfx('clang');
            burst(bike.x + inward * 18, GROUND - 14, 60);
            smack(0.02);
            say('어? 바퀴가, 바퀴가!', 60);
            d.spin = 0;
            setState('twist');
          } else if (!G.player.onGround && swung('helmet', helmet)) {
            sfx('clang');
            burst(bike.x, GROUND - 48, 60);
            smack(0.03);
            d.blind = true;
            say('앞이 안 보여! 안 보이는데 안 멈춰!', 80);
            newRun(d, true);
            setState('ready');
          } else if (t >= 78) {
            d.blind = false;
            newRun(d);
            setState('ready');
          }
        } else if (m.state === 'twist') {
          // 궤도가 꼬여 꼭대기 철망에 앞바퀴가 끼고, 추랑이만 떨어집니다.
          const q = clamp(t / 40, 0, 1);
          bike.x = lerp(bike.x, 320, 0.12);
          bike.y = lerp(GROUND, GLOBE.y - GLOBE.r + 44, q);
          bike.ang += (1 - q) * 0.5;
          if (t === 40) {
            sfx('screech');
            quake(12);
            d.roll = { x: 320, y: GLOBE.y - 60, vx: rng() < 0.5 ? -2.6 : 2.6, vy: 0, a: 0 };
            say('나 좀 잡아 줘! 손으로!', 90);
          }
          if (t >= 40) setState('roll');
        } else if (m.state === 'roll') {
          const r = d.roll;
          bike.ang = Math.sin(m.t * 0.1) * 0.15;
          r.vy = Math.min(7, r.vy + 0.3);
          r.x += r.vx;
          r.y += r.vy;
          r.a += r.vx * 0.09;
          if (r.x < LEFT || r.x > RIGHT) { r.x = clamp(r.x, LEFT, RIGHT); r.vx = -r.vx; sfx('bonk'); }
          if (r.y > GROUND) { r.y = GROUND; r.vy = -Math.abs(r.vy) * 0.6; if (r.vy < -1.5) sfx('patter'); }
          b.x = r.x;
          b.y = r.y;
          hint('데굴데굴 구르는 추랑이를 망치로 올려쳐!');
          if (swung('roll', around(r.x, r.y, 44, 44))) {
            d.falls++;
            sfx('bang');
            burst(r.x, r.y - 20, 80);
            smack(0.07);
            d.from = { x: r.x, y: r.y };
            setState('seat');
          } else if (t > 360) {
            d.from = { x: r.x, y: r.y };
            setState('seat');
            d.missed = true;
          }
        } else if (m.state === 'seat') {
          // 매달린 오토바이 안장에 도로 앉았다가 같이 떨어집니다.
          const q = clamp(t / 30, 0, 1), top = GLOBE.y - GLOBE.r + 44;
          if (t <= 30) {
            b.x = lerp(d.from.x, bike.x, q);
            b.y = lerp(d.from.y, top, q) - Math.sin(q * Math.PI) * 30;
            if (d.roll) { d.roll.x = b.x; d.roll.y = b.y; d.roll.a += 0.3; }
          } else {
            d.roll = null;
            bike.y = Math.min(GROUND, top + (t - 30) * (t - 30) * 0.5);
            if (bike.y >= GROUND && !d.landed) {
              d.landed = true;
              sfx('crash');
              sfx('horn');
              quake(15);
              burst(bike.x, GROUND - 14, 90);
              if (!d.missed) smack(0.02);
              say('내가 타고 있을 때는 한 번도 안 넘어졌어.', 90);
            }
          }
          if (t >= 100) {
            if (d.falls >= 2) { advance(); return; }
            d.landed = d.missed = d.blind = false;
            bike.ang = 0;
            bike.x = bike.x < 320 ? LEFT : RIGHT;
            newRun(d);
            setState('ready');
          }
        }
      },
    };

    // ---------- 인간 대포알 ----------
    function loadSide(d) {
      d.side = d.ball && d.ball.x < 320 ? -1 : G.player.x < 320 ? 1 : -1;   // 라그 반대편에서 쏩니다.
      d.load = 58;
      d.ball = { x: d.side > 0 ? WALL_R : WALL_L, y: GROUND - 8, vx: -d.side * 5.6, rally: 0 };
      sfx('spring');
    }

    const cannon = {
      enter(b, d) {
        const m = M();
        m.hidden = true;
        Object.assign(d, { ball: null, side: 1, load: 0, score: 0, shots: 0, up: null, walls: { l: WALL_L, r: WALL_R } });
        say('세계에서 제일 귀여운 인간 대포알! …아, 나 인간 아닌가?', 100);
      },
      step(b, d) {
        const m = M(), p = G.player, t = m.st;
        if (d.ball) { b.x = d.ball.x; b.y = d.ball.y; }
        if (m.state === 'start') {
          if (t >= 100) { loadSide(d); setState('load'); }
          return;
        }
        if (m.state === 'load') {
          hint('옆으로 날아오면 뛰어넘거나 망치로 받아쳐!');
          if (--d.load <= 0) { sfx('cannon'); quake(10); d.shots++; setState('fly'); }
        } else if (m.state === 'fly') {
          const s = d.ball;
          s.x += s.vx;
          s.y += (GROUND - 8 - s.y) * 0.06;
          b.x = s.x;
          b.y = s.y;
          const toward = Math.sign(p.x - s.x) === Math.sign(s.vx);
          if (swung('ball', around(s.x, s.y, 46, 36))) {
            s.rally++;
            s.bounce = true;
            d.score++;
            const speed = Math.min(10.5, Math.abs(s.vx) + 0.9);
            s.vx = (p.facing || 1) * speed;
            s.y = GROUND - 8;
            sfx('pop');
            burst(s.x, s.y - 16, 56);
            smack(0.022);
            bubble(s.x, s.y - 56, s.rally >= 3 ? '어어? 내가 지금 공이 아니잖아!' : '뻑!', 44);
          } else if (toward && touch(around(s.x, s.y, 30, 26))) {
            hurt(10, s.x);
          }
          if (s.x <= WALL_L || s.x >= WALL_R) {
            s.x = clamp(s.x, WALL_L, WALL_R);
            sfx('net');
            // 받아친 공은 안전망에서 튕겨 돌아옵니다.
            if (s.bounce && s.rally < 4) { s.vx = -s.vx * 1.06; s.bounce = false; }
            else {
              d.up = { x: s.x, y: s.y, sx: clamp(p.x, 70, 570), t: 0 };
              setState('up');
            }
          }
        } else if (m.state === 'up') {
          // 위로 솟았다가, 그림자가 멈추는 순간 떨어집니다.
          const u = d.up;
          hint('그림자가 멈추면 대시! (Ctrl)');
          if (t < 46) {
            u.sx += clamp(p.x - u.sx, -3.4, 3.4);
            b.x = lerp(u.x, u.sx, clamp(t / 30, 0, 1));
            b.y = lerp(u.y, -70, clamp(t / 26, 0, 1));
          } else if (t < 74) {
            b.x = u.sx;
            b.y = -70;
            if (t === 46) sfx('whistle');
          } else {
            b.x = u.sx;
            b.y = Math.min(GROUND, -70 + (t - 74) * 34);
            if (b.y >= GROUND) {
              sfx('crash');
              quake(16);
              burst(u.sx, GROUND - 6, 84);
              if (Math.abs(p.x - u.sx) < 40 && p.y > GROUND - 40) hurt(14, u.sx);
              d.ball = { x: u.sx, y: GROUND, vx: 0, rally: 0 };
              say('나 멋있게 착지했어?', 80);
              setState('stuck');
            }
          }
          if (d.ball && m.state === 'up') { d.ball.x = b.x; d.ball.y = b.y; }
        } else if (m.state === 'stuck') {
          hint('거꾸로 박혔어. 엉덩이를 내려쳐!');
          b.y = GROUND;
          if (t > 6 && !d.sunk && swung('butt', around(b.x, GROUND, 48, 40))) {
            d.sunk = t;
            d.score += 2;
            sfx('splat');
            burst(b.x, GROUND - 6, 70);
            smack(0.05);
          }
          if (d.sunk && t === d.sunk + 50) { sfx('crack'); say('이거 내가 제일 아끼는 건데… 이건 때리지 마. 진짜로.', 100); }
          if (t > 160 || (d.sunk && t >= d.sunk + 140)) {
            d.sunk = 0;
            if (d.score >= 6) { advance(); return; }
            loadSide(d);
            setState('load');
          }
        }
      },
    };

    // ---------- 외줄타기 ----------
    const rope = {
      enter(b, d) {
        const m = M();
        b.x = 420;
        b.y = GROUND - 40;
        b.forcePose = 'balance';
        Object.assign(d, { y: GROUND - 40, x: 420, dir: -1, posts: POSTS, hits: 0, pole: null, clap: 0, fall: 0, next: 90, shake: 0 });
        say('그만. 그만그만그만!', 80);
        sfx('creak', 3);
      },
      step(b, d) {
        const m = M(), p = G.player, t = m.st;
        if (d.shake > 0) d.shake--;
        b.x = d.x;
        if (m.state === 'start') {
          d.y = lerp(GROUND - 40, ROPE_HI, clamp(t / 60, 0, 1));
          b.y = d.y;
          if (t >= 90) { say('…어? 쉽네? 봤냐?', 70); setState('walk'); }
          return;
        }
        if (m.state === 'walk' || m.state === 'sweep') {
          m.open = false;
          d.x += d.dir * (m.state === 'sweep' ? 2.3 : 1.2);
          if (d.x < 130 || d.x > 510) { d.x = clamp(d.x, 130, 510); d.dir = -d.dir; }
          b.dir = d.dir;
          b.forcePose = 'balance';
          // 줄을 매단 기둥을 치면 줄이 떨립니다.
          for (const x of d.posts) {
            if (swung('post', around(x, GROUND, 24, 130))) {
              sfx('twang');
              quake(8);
              d.shake = 30;
              d.pole = null;
              say('치지 마! 치지 말랬지!', 60);
              setState('run');
              return;
            }
          }
        }
        if (m.state === 'walk') {
          hint('줄 매단 기둥을 치거나, 장대가 내려오면 장대 끝을 올려쳐!');
          d.y += (ROPE_HI - d.y) * 0.1;
          b.y = d.y;
          if (--d.next <= 0) { sfx('gather'); d.pole = { x: d.x, len: 0 }; bubble(d.x, d.y - 74, '쓸어 버린다~', 40); setState('sweep'); }
        } else if (m.state === 'sweep') {
          hint('장대 끝을 뛰어넘어! 올려치면 장대높이뛰기');
          d.y += (ROPE_LO - d.y) * 0.1;
          b.y = d.y;
          const tip = d.pole;
          tip.len = clamp(t / 34, 0, 1);
          tip.x = d.x + d.dir * 46;
          tip.y = lerp(d.y - 26, GROUND - 4, tip.len);
          if (tip.len >= 1) {
            if (t % 8 === 0) sfx('scrape', 0, (tip.x - 320) / 320);
            if (swung('tip', around(tip.x, GROUND, 26, 30))) {
              sfx('bang');
              burst(tip.x, GROUND - 14, 60);
              d.from = { x: d.x, y: d.y };
              d.pole = null;
              say('어어어— 높이뛰기 아니야!', 60);
              setState('vault');
              return;
            }
            if (touch(around(tip.x, GROUND, 18, 20))) hurt(9, tip.x);
          }
          if (t > 170) { d.pole = null; d.next = 100; setState('walk'); }
        } else if (m.state === 'run') {
          // 제자리에서 죽어라 달리며 버티다가, 박수가 터지자 인사하려고 허리를 숙입니다.
          b.y = d.y + Math.sin(m.t * 0.9) * 4;
          b.forcePose = 'kick';
          if (t % 8 === 0) sfx('patter');
          if (t === 60) { sfx('cheer', 4); d.clap = 60; say('박수를 왜 거기서 쳐! 나 박수 받으면 인사하는 거 알면서!', 100); }
          if (t >= 86) { b.forcePose = 'bow'; d.from = { x: d.x, y: d.y }; setState('vault'); d.bow = true; }
        } else if (m.state === 'vault') {
          const q = clamp(t / 46, 0, 1), dest = d.bow ? d.from.x : clamp(d.from.x + d.dir * 150, 110, 530);
          b.x = d.x = lerp(d.from.x, dest, q);
          b.y = lerp(d.from.y, GROUND, q * q) - (d.bow ? 0 : Math.sin(q * Math.PI) * 130);
          b.rot = q < 1 ? q * Math.PI * (d.bow ? 2 : 4) : 0;
          if (q < 1 && !d.bow) b.forcePose = 'fall';
          if (t === 46) {
            sfx('splat');
            quake(15);
            burst(b.x, GROUND - 6, 90);
            b.forcePose = 'down';
            d.hits++;
            m.open = true;
            d.chops = 0;
            smack(0.035);
            setState('down');
          }
        } else if (m.state === 'down') {
          b.y = GROUND;
          b.rot = 0;
          hint('지금이야! (Z)');
          if (d.chops < 3 && swung('chop', around(b.x, GROUND, 60, 46))) { d.chops++; smack(0.01); }
          if (d.clap > 0) d.clap--;
          if (t >= 110) {
            m.open = false;
            if (d.hits >= 3) { advance(); return; }
            d.bow = false;
            d.next = 80;
            d.x = clamp(b.x, 130, 510);
            d.y = ROPE_HI;
            sfx('hop');
            setState('walk');
          }
        }
      },
    };

    // ---------- 2페이즈: 전부 섞어서. 서로 부딪치게 만들면 크게 다칩니다 ----------
    const CUPW = 66, CUPH = 62;

    function nextAttack(d) {
      const order = ['bike', 'ball', 'sweep'];
      d.turn = (d.turn + 1) % order.length;
      d.atk = { id: order[d.turn], t: 0 };
      const p = G.player, a = d.atk;
      a.dir = p.x < 320 ? -1 : 1;           // 라그 반대편에서 옵니다.
      a.x = a.dir < 0 ? 610 : 30;
      a.y = GROUND;
      if (a.id === 'ball') {
        d.props = [0, 1, 2].map((i) => ({ kind: ['ball', 'chicken', 'bowling'][i], x: clamp(p.x + (i - 1) * 70, 70, 570), y: -20 - i * 34, vy: 0, fly: null }));
        d.in = 0;
      }
      sfx(a.id === 'bike' ? 'rev' : a.id === 'ball' ? 'spring' : 'creak', 1, a.dir < 0 ? 0.6 : -0.6);
    }

    function crash(d, kind) {
      const m = M(), b = boss();
      sfx('crash');
      quake(18);
      stop(9);
      burst(b.x, b.y - 30, 120);
      d.atk = null;
      d.open = 150;
      d.chops = 0;
      m.hidden = false;
      m.open = true;
      b.y = GROUND;
      b.x = clamp(b.x, 90, 550);
      b.rot = 0;
      b.forcePose = 'down';
      smack(kind === 'barrel' ? 0.2 : 0.18);
    }

    const all = {
      enter(b, d) {
        b.x = 500;
        Object.assign(d, { atk: null, turn: -1, rest: 60, open: 0, chops: 0, cup: null, cupNext: 40, props: [], in: 0, w: CUPW, h: CUPH });
        say('전부 다 간다!', 70);
      },
      step(b, d) {
        const m = M(), p = G.player;
        if (b.hp <= floorHp(b)) { advance(); return; }
        // 컵은 계속 떨어집니다. 박힌 컵을 치면 입이 위로 뒤집힙니다.
        if (!d.cup && --d.cupNext <= 0) d.cup = { x: clamp(p.x, 100, 540), y: -10, vy: 0, warn: 46, landed: false, flipped: false, life: 0 };
        const c = d.cup;
        if (c) {
          if (c.warn > 0) { c.warn--; if (c.warn > 16) c.x += clamp(p.x - c.x, -2, 2); }
          else if (!c.landed) {
            c.vy = Math.min(13, c.vy + 0.8);
            c.y += c.vy;
            if (Math.abs(p.x - c.x) < CUPW / 2 + 4 && c.y > p.y - p.h && c.y - CUPH < p.y) hurt(9, c.x);
            if (c.y >= GROUND) { c.y = GROUND; c.landed = true; c.life = 300; sfx('bang'); quake(8); }
          } else {
            if (!c.flipped && swung('flip', around(c.x, GROUND, CUPW, CUPH))) { c.flipped = true; c.life = 300; sfx('clang'); stop(4); bubble(c.x, GROUND - 76, '뒤집혔다!', 40, '#aef7e6'); }
            if (--c.life <= 0) { d.cup = null; d.cupNext = 60; }
          }
        }
        if (d.open > 0) {
          d.open--;
          b.y = GROUND;
          hint('지금 때려! (Z)');
          if (d.chops < 4 && swung('chop', around(b.x, GROUND, 60, 50))) { d.chops++; smack(0.012); }
          if (d.open === 0) { m.open = false; b.forcePose = 'cheer'; d.rest = 40; }
          return;
        }
        if (!d.atk) {
          b.y = GROUND;
          b.forcePose = 'cheer';
          if (--d.rest <= 0) nextAttack(d);
          return;
        }
        const a = d.atk, t = ++a.t;
        const sign = a.dir < 0 ? -1 : 1;   // 진행 방향
        if (a.id === 'bike') {
          m.hidden = true;
          hint('컵을 뒤집어 두면 오토바이 앞바퀴가 빠져! 아니면 뛰어넘어');
          if (t > 50) {
            a.x += sign * 6.4;
            if (t % 9 === 0) sfx('engine', 2, (a.x - 320) / 320);
            if (c && c.flipped && Math.abs(a.x - c.x) < 20) {
              b.x = c.x;
              d.cup = null;
              d.cupNext = 140;
              say('내 앞바퀴! 컵은 왜 여기 있어!', 80);
              crash(d, 'cup');
              return;
            }
            if (touch(around(a.x, GROUND, 40, 30))) hurt(9, a.x);
          }
          b.x = a.x;
          b.y = GROUND;
          if (a.x < 20 || a.x > 620) { d.atk = null; d.rest = 30; m.hidden = false; b.x = clamp(a.x, 70, 570); }
        } else if (a.id === 'ball') {
          m.hidden = true;
          b.x = a.x;
          b.y = GROUND;
          hint('떨어진 저글링 소품을 망치로 대포에 도로 넣어! 두 개면 된다');
          const mouth = a.x;
          for (const o of d.props) {
            if (o.done) continue;
            if (o.fly) {
              o.fly.t++;
              const q = o.fly.t / 26;
              o.x = lerp(o.fly.x, mouth, q);
              o.y = lerp(o.fly.y, GROUND - 46, q) - Math.sin(q * Math.PI) * 70;
              if (q >= 1) {
                o.done = true;
                d.in++;
                sfx('clunk');
                bubble(mouth, GROUND - 92, d.in >= 2 ? '어? 안에 뭐 있는데?' : '응?', 36);
                if (d.in >= 2) { a.peek = t; }
              }
              continue;
            }
            o.vy = Math.min(5, o.vy + 0.25);
            o.y += o.vy;
            if (o.y >= GROUND - 10) { o.y = GROUND - 10; o.vy = -o.vy * 0.35; if (Math.abs(o.vy) < 1) o.vy = 0; }
            if (swung('prop' + d.props.indexOf(o), around(o.x, o.y + 12, 34, 34))) {
              o.fly = { x: o.x, y: o.y, t: 0 };
              sfx(o.kind === 'chicken' ? 'chicken' : 'pop');
              stop(3);
            }
          }
          if (a.peek) {
            if (t >= a.peek + 30) {
              b.x = clamp(mouth, 90, 550);
              sfx('cannon');
              say('아.', 80);
              d.props = [];
              crash(d, 'barrel');
              return;
            }
          } else if (t === 260) {
            sfx('cannon');
            quake(12);
            a.shot = { x: mouth, y: GROUND - 8 };
          }
          if (a.shot) {
            a.shot.x += sign * 7.4;
            b.x = a.shot.x;
            if (touch(around(a.shot.x, GROUND, 30, 26))) hurt(10, a.shot.x);
            if (swung('shot', around(a.shot.x, GROUND, 48, 38))) { sfx('pop'); d.props = []; crash(d, 'cup'); return; }
            if (a.shot.x < 20 || a.shot.x > 620) { b.x = clamp(a.shot.x, 70, 570); d.props = []; d.atk = null; d.rest = 30; m.hidden = false; }
          }
        } else {
          // 낮은 줄을 타고 장대로 쓸며 건너옵니다.
          m.hidden = false;
          b.forcePose = 'balance';
          b.dir = sign;
          hint('장대 끝을 뛰어넘어! 올려치면 날아간다');
          if (t > 34) a.x += sign * 3.4;
          b.x = clamp(a.x, 50, 590);
          b.y = ROPE_LO;
          a.tipX = b.x + sign * 44;
          if (t > 40) {
            if (swung('tip', around(a.tipX, GROUND, 28, 32))) {
              say('어어어— 높이뛰기 아니야!', 60);
              b.x = clamp(b.x + sign * 40, 90, 550);
              crash(d, 'cup');
              return;
            }
            if (touch(around(a.tipX, GROUND, 18, 20))) hurt(8, a.tipX);
          }
          if (a.x < 30 || a.x > 610) { d.atk = null; d.rest = 30; b.y = GROUND; }
        }
      },

      // ---------- 마지막: 왕관 ----------
      ending(b, d, t, input) {
        const m = M(), p = G.player;
        const floorY = GROUND;
        if (t === 1) {
          p.x = 150;
          p.y = floorY;
          p.facing = 1;
          d.crown = { x: 470, y: floorY - 60 };
          d.cup = { x: 320, y: 40 };
          b.x = 480;
          b.y = floorY;
          b.forcePose = 'hurt';
          m.hush = true;
          sfx('clink');
          say('어? 내 왕관…', 60);
        }
        p.vx = p.vy = 0;
        if (d.hitAt === undefined) { p.x = 150; p.y = floorY; }
        if (t > 20 && t <= 90) {
          const q = (t - 20) / 70;
          d.crown.x = 470 - 150 * q;
          d.crown.y = floorY - 8 - Math.abs(Math.sin(q * Math.PI * 3)) * 40 * (1 - q);
          d.crown.rot = -q * 9;
        }
        if (t === 100) { sfx('snap'); say('잠깐만. 그거 말고!', 60); b.forcePose = 'fall'; }
        if (t > 110 && t <= 140) {
          const q = (t - 110) / 30;
          b.x = 480 - 134 * q;
          b.y = floorY - Math.sin(q * Math.PI) * 60;
          b.rot = -q * 1.3;
          d.cup.y = 40 + (floorY - 40) * q * q;
        }
        if (t === 140) { d.smashed = t; m.hush = true; sfx('smash'); quake(26); b.forcePose = 'down'; b.rot = 0; b.y = floorY; b.x = 380; }
        if (t === 200) { m.hush = false; m.song = 'circus2'; d.leave = t; sfx('murmur'); }
        if (t >= 230 && t < 420) {
          b.forcePose = 'roll';
          const q = (t - 230) / 190;
          b.x = 380 - 90 * q + Math.sin(q * 12) * 22;
          if (t % 48 === 0) sfx('clink');
          d.picked = Math.floor(q * 5);
        }
        if (t === 420) { b.forcePose = 'tell'; b.x = 290; b.dir = -1; say('그거 줘. 그거 달라고!', 90); }
        // 달려드는 추랑이를 라그가 받아칩니다. (Z. 누르지 않으면 잠시 뒤 저절로)
        if (d.hitAt === undefined && t >= 470) {
          b.forcePose = 'kick';
          b.x = Math.max(p.x + 46, 290 - (t - 470) * 2);
          hint('Z!');
          const pressed = !!(input && (input.attack || (input.taps && input.taps.has('attack'))));
          if (pressed || t >= 560) {
            d.hitAt = t;
            d.from = b.x;
            m.hint = null;
            sfx('smash');
            sfx('bang');
            quake(20);
            stop(10);
            burst(b.x, floorY - 34, 130);
          }
        }
        if (d.hitAt !== undefined) {
          const k = t - d.hitAt;
          if (k <= 90) {
            const q = k / 90;
            b.x = d.from + 190 * q;
            b.y = floorY - Math.abs(Math.sin(q * Math.PI * 3)) * 96 * (1 - q * 0.75);
            b.rot = q < 1 ? q * Math.PI * 6 : 0;
            b.forcePose = 'fall';
            if (k === 30) sfx('thud');
            if (k === 60) sfx('patter');
          }
          if (k === 90) { b.forcePose = 'down'; b.y = floorY; b.rot = 0; sfx('thud'); m.hush = true; }
          if (k === 150) say('아직… 한 조각…', 100);
          if (k === 270) { d.dead = t; sfx('clink'); }
          if (k === 320) { d.curtain = t; sfx('creak', 3); }
          if (k === 360) sfx('clunk');
          if (k >= 450) { m.cine = null; finishBoss(b); }
        }
      },
    };

    return { globe, cannon, rope, all };
  }

  if (typeof module !== 'undefined') module.exports = acts;
  else root.CIRCUS_P2 = acts;
})(this);
