/* 큰손 후원 추랑이: 개막 ~ 5막 */
(function (root) {
  'use strict';

  const INSULTS = ['이것도 방송이라고?', '저챗 언제 해?', '손 느리네 ㅋㅋ', '석 달 잠수 실화?', '재미없어', '은퇴각이다', '망치 좀 놔', '왜 이제 와', '또 지각이네'];
  // 화면에 놓이는 방송 창들
  const CHAT_BOX = { x: 476, y: 108, w: 156, h: 150 };
  const TRASH = { x: 590, y: 262, w: 40, h: 44 };
  const WHEEL = { x: 320, y: 128, r: 78 };
  const SLOTS = [
    { id: 'self', name: '자폭', color: '#ff5d6c' }, { id: 'coins', name: '동전 비', color: '#f6c94b' },
    { id: 'talk', name: '악플 난사', color: '#7fd0ff' }, { id: 'shock', name: '바닥 쿵', color: '#b98bff' },
    { id: 'coins', name: '동전 비', color: '#8be8a8' }, { id: 'talk', name: '악플 난사', color: '#ff9de6' },
  ];
  const SLIDER = { x: 24, y: 92, w: 16, h: 140 };
  const OPTIONS = ['1번 춤', '2번 노래', '3번 맞기', '큰손 벌칙'];
  const QUICK = [{ x: 170, y: 148, w: 140, h: 26, text: '살려줘!' }, { x: 330, y: 148, w: 140, h: 26, text: '큰손 벌칙!' }];

  const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

  const acts = (ctx) => {
    const { G, rng, talk, GROUND, clamp, lerp, dist, sfx, quake, burst, say, bubble, hint, hurt, smack, struck, touching, setState, advance } = ctx;
    const M = () => G.sp;
    const pick = (list) => list[Math.floor(rng() * list.length)];

    // ---------- 말풍선(여러 막이 함께 씀) ----------
    function shot(b, o) {
      const p = G.player, sx = b.x - 24, sy = b.y - 42;
      const a = Math.atan2(p.y - 24 - sy, p.x - sx) + (o.spread || 0), v = o.speed || 2.3;
      const size = o.amount >= 100000 ? 22 : o.amount >= 10000 ? 17 : 13;
      return { x: sx, y: sy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: size, amount: o.amount, star: !!o.star, text: o.text || pick(INSULTS), back: false, t: 0 };
    }
    function moveShots(b, d) {
      for (const s of d.shots) {
        s.t++; s.x += s.vx; s.y += s.vy;
        if (s.back) {
          const a = Math.atan2(b.y - 34 - s.y, b.x - s.x);
          s.vx = Math.cos(a) * 7; s.vy = Math.sin(a) * 7;
          if (dist(s.x, s.y, b.x, b.y - 34) < 30) {
            s.dead = true;
            sfx('clang'); burst(b.x, b.y - 36, 60);
            smack(s.amount >= 10000 ? 0.05 : 0.038);
          }
          continue;
        }
        if (struck(s)) {
          if (s.star) { s.back = true; sfx('clang'); } else { s.dead = true; sfx('pop'); burst(s.x, s.y, 30, '#fff'); }
          continue;
        }
        if (touching(s.x, s.y, s.r * 0.6) && hurt(s.amount >= 100000 ? 12 : s.amount >= 10000 ? 9 : 6, s.x - s.vx * 10)) s.dead = true;
        if (s.x < -30 || s.x > 670 || s.y < -30 || s.y > GROUND + 10) s.dead = true;
      }
      d.shots = d.shots.filter((s) => !s.dead);
    }
    const idle = (b, x) => { b.x += clamp(x - b.x, -1.6, 1.6); b.y = GROUND; b.dir = G.player.x < b.x ? -1 : 1; };

    // ---------- 개막 ----------
    const intro = {
      enter(b) {
        M().hidden = true;
        M().hush = true;
        b.x = 420;
      },
      step(b) {
        const m = M(), p = G.player, t = m.st;
        p.x = 160; p.y = GROUND; p.facing = 1;
        if (m.state === 'start') {
          if (t === 30) sfx('standby');
          if (t === 80) sfx('fly');
          if (t === 118) { sfx('slam'); quake(18); }
          if (t === 170) { sfx('click'); quake(6); }
          if (t === 185) { m.hush = false; sfx('live'); sfx('donate'); }
          if (t === 215) { m.hidden = false; b.forceHide = false; burst(b.x, b.y - 30, 110, '#ffe45c'); sfx('pop'); quake(10); }
          if (t >= 250) {
            setState('talk');
            talk([['라그', '어… 뭐지? 내가 아는 후원 이미지랑 많이 다른데?'],
              ['큰손', '라그 너… 내가 얼마나 후원을 했는데, 지금까지 안 나타났다고?'],
              ['라그', '석 달 쉰 건 미안한데, 그게 후원이랑 무슨…'],
              ['큰손', '됐어! 후원 맛 좀 받아봐!']]);
          }
        } else if (t >= 2) advance();   // 대사를 다 넘기면 1막
      },
    };

    // ---------- 1막: 말풍선 채팅 전쟁 ----------
    const chat = {
      enter(b, d) {
        Object.assign(d, { shots: [], next: 60, fired: 0, lines: [], lineT: 30, lineId: 0, trash: 0, drag: null, grab: null, thrown: null, dizzy: 0 });
        M().open = true;
        say('이것도 방송이라고? 채팅 좀 봐라!', 130);
      },
      step(b, d) {
        const m = M(), mouse = m.mouse;
        hint('★ 말풍선은 망치로 되치기 · 채팅 욕은 마우스로 끌어 휴지통에 · 가득 차면 휴지통을 큰손에게');
        if (d.dizzy > 0) { d.dizzy--; b.forcePose = 'hurt'; b.y = GROUND; }
        else {
          b.forcePose = d.next < 18 ? 'tell' : null;
          idle(b, 440 + Math.sin(m.actT * 0.012) * 60);
          if (--d.next <= 0) {
            d.fired++;
            const amount = d.fired % 5 === 0 ? 100000 : d.fired % 3 === 0 ? 10000 : 1000;
            d.shots.push(shot(b, { amount, star: d.fired % 2 === 0, speed: amount >= 100000 ? 1.8 : 2.5 }));
            sfx('pup', 0, 0.4);
            d.next = 66 + Math.floor(rng() * 30);
          }
        }
        moveShots(b, d);
        if (--d.lineT <= 0 && d.lines.length < 6) { d.lines.push({ id: ++d.lineId, text: pick(INSULTS) }); d.lineT = 55; sfx('tick'); }
        d.lines.forEach((l, i) => Object.assign(l, { x: CHAT_BOX.x + 6, y: CHAT_BOX.y + 22 + i * 21, w: CHAT_BOX.w - 12, h: 18 }));
        const full = d.trash >= 4;
        if (mouse.click && !d.drag) {
          const l = d.lines.find((o) => inRect(mouse, o));
          if (l) { d.drag = { line: l }; sfx('grab'); }
          else if (full && inRect(mouse, TRASH)) { d.drag = { bin: true }; sfx('grab'); }
        }
        if (d.drag) {
          // 손을 떼면 놓습니다(한 번 클릭으로 뗀 것도 그 자리에 놓임).
          if (!mouse.down) {
            if (d.drag.line) {
              if (inRect(mouse, { x: TRASH.x - 14, y: TRASH.y - 14, w: TRASH.w + 28, h: TRASH.h + 28 })) {
                d.lines = d.lines.filter((l) => l !== d.drag.line);
                d.trash = Math.min(4, d.trash + 1);
                sfx('rustle');
                if (d.trash === 4) say('휴지통이 가득! 통째로 던져!', 110, '#aef7e6');
              }
            } else if (dist(mouse.x, mouse.y, b.x, b.y - 30) < 70) {
              d.thrown = { x: mouse.x, y: mouse.y, t: 0 };
              d.trash = 0;
              sfx('whoosh');
            }
            d.drag = null;
          }
        }
        if (d.thrown) {
          d.thrown.t++;
          d.thrown.x = lerp(d.thrown.x, b.x, 0.3); d.thrown.y = lerp(d.thrown.y, b.y - 34, 0.3);
          if (d.thrown.t >= 10) {
            d.thrown = null;
            d.dizzy = 90;
            sfx('crash'); burst(b.x, b.y - 36, 100); bubble(b.x, b.y - 90, '내 채팅을 왜 지워!', 70);
            smack(0.11);
          }
        }
      },
    };

    // ---------- 2막: 천 원 ----------
    function summonMinis(b, d) {
      for (let i = 0; i < 3 && d.minis.length < 6; i++) d.minis.push({ x: b.x - 10 + i * 24, y: GROUND, vx: 0, pile: false, t: 0, dead: false });
      sfx('boing');
    }
    const cheon = {
      enter(b, d) {
        Object.assign(d, { alert: null, next: 40, minis: [], drag: false, gx: 0, gy: 0, dizzy: 0, wait: 0 });
        say('천 원이면 셋이지!', 100);
      },
      step(b, d) {
        const m = M(), mouse = m.mouse, p = G.player;
        hint('알림창을 마우스로 집어 큰손 머리 위에 놓기 · 작은 추랑이는 망치로 쫓기');
        if (d.dizzy > 0) { d.dizzy--; m.open = d.dizzy > 0; b.forcePose = 'down'; b.y = GROUND; }
        else { b.forcePose = null; idle(b, 500 + Math.sin(m.actT * 0.02) * 90); }
        if (!d.alert && d.dizzy === 0 && --d.next <= 0) {
          d.alert = { x: 250, y: 66, w: 140, h: 46, t: 0 };
          summonMinis(b, d);
          sfx('donate');
        }
        if (d.alert) {
          d.alert.t++;
          if (d.alert.t % 480 === 0) summonMinis(b, d);
          if (mouse.click && !d.drag && inRect(mouse, d.alert)) { d.drag = true; d.gx = mouse.x - d.alert.x; d.gy = mouse.y - d.alert.y; sfx('grab'); }
          if (d.drag) {
            d.alert.x = clamp(mouse.x - d.gx, 0, 640 - d.alert.w);
            d.alert.y = clamp(mouse.y - d.gy, 30, 290);
            if (!mouse.down) {
              d.drag = false;
              const cx = d.alert.x + d.alert.w / 2, cy = d.alert.y + d.alert.h / 2;
              if (dist(cx, cy, b.x, b.y - 64) < 70) {
                d.alert = null;
                if (!d.minis.length) summonMinis(b, d);
                for (const o of d.minis) o.pile = true;
                sfx('boing'); bubble(b.x, b.y - 96, '어, 왜 이리 와!', 80);
              }
            }
          }
        }
        for (const o of d.minis) {
          o.t++;
          const target = o.pile ? b.x : p.x;
          o.vx = clamp((target - o.x) * 0.05, -1, 1) * (o.pile ? 4 : 1.25);
          o.x += o.vx;
          o.y = GROUND - Math.abs(Math.sin(o.t * 0.2)) * 7;
          if (struck({ x: o.x, y: o.y - 14, r: 14, get swing() { return o.swing; }, set swing(v) { o.swing = v; } })) { o.dead = true; sfx('pop'); burst(o.x, o.y - 14, 34); }
          else if (!o.pile && Math.abs(o.x - p.x) < 16 && p.y > GROUND - 30) {
            p.x = clamp(p.x + Math.sign(o.vx || 1) * 1.7, 20, 620);   // 밀치기
            if (o.t % 90 === 0) hurt(3, o.x);
          } else if (o.pile && Math.abs(o.x - b.x) < 16) o.arrived = true;
        }
        d.minis = d.minis.filter((o) => !o.dead);
        const pile = d.minis.filter((o) => o.pile);
        if (pile.length && pile.every((o) => o.arrived)) {
          d.minis = d.minis.filter((o) => !o.pile);
          d.dizzy = 100; m.open = true;
          sfx('crash'); quake(16); burst(b.x, b.y - 30, 100); bubble(b.x, b.y - 96, '으아아!', 70);
          smack(0.07);
          d.next = 110;
        } else if (!pile.length && d.alert === null && d.next < 0) d.next = 60;
      },
    };

    // ---------- 3막: 만 원 룰렛 ----------
    const angleTo = (mouse) => Math.atan2(mouse.y - WHEEL.y, mouse.x - WHEEL.x);
    // 위쪽 바늘이 가리키는 칸
    const slotAt = (a) => {
      const u = ((-Math.PI / 2 - a) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      return Math.floor(u / (Math.PI * 2 / SLOTS.length)) % SLOTS.length;
    };
    function spinWheel(d) {
      d.w = 0.32 + rng() * 0.12; d.still = 0; d.result = null; d.meddled = false; d.meddle = 0;
      setState('spin');
      sfx('donate');
    }
    const roulette = {
      enter(b, d) {
        Object.assign(d, { wheel: WHEEL, slots: SLOTS, a: 0.3, w: 0, still: 0, grab: null, result: null, meddled: false, meddle: 0, shots: [], coins: [], wave: null, tickA: 0 });
        spinWheel(d);
        say('만 원! 룰렛 돌려!', 100);
      },
      step(b, d) {
        const m = M(), mouse = m.mouse;
        hint('룰렛을 마우스로 잡아 돌리거나 휠 · 바늘을 "자폭"에 세우면 큰손이 맞음');
        idle(b, 530);
        moveShots(b, d);
        coinsStep(d);
        if (d.wave) {
          d.wave.x -= 4.2;
          if (Math.abs(d.wave.x - G.player.x) < 14 && G.player.y > GROUND - 22) hurt(10, d.wave.x + 20);
          if (d.wave.x < -30) d.wave = null;
        }
        if (m.state === 'spin') {
          const on = dist(mouse.x, mouse.y, WHEEL.x, WHEEL.y) < WHEEL.r + 14;
          if (mouse.click && on && d.grab === null) { d.grab = angleTo(mouse); d.w = 0; sfx('grab'); }
          if (d.grab !== null) {
            if (mouse.down) {
              let turn = angleTo(mouse) - d.grab;
              if (turn > Math.PI) turn -= Math.PI * 2;
              if (turn < -Math.PI) turn += Math.PI * 2;
              d.a += turn; d.w = clamp(turn, -0.2, 0.2) * 0.4; d.grab = angleTo(mouse);
              d.still = 0;
            } else d.grab = null;
          } else {
            d.a += d.w;
            d.w *= 0.978;
          }
          if (mouse.wheel) { d.a += clamp(mouse.wheel, -3, 3) * 0.26; d.w = 0; d.still = 0; }
          if (Math.floor(d.a / (Math.PI / 3)) !== d.tickA) { d.tickA = Math.floor(d.a / (Math.PI / 3)); sfx('tick'); }
          if (d.grab === null && Math.abs(d.w) < 0.006) d.still++; else if (d.grab === null) d.still = 0;
          // 큰손의 방해: 멈추기 직전에 한 번, 손을 뻗어 한 칸 돌립니다. 잡고 있으면 못 돌립니다.
          if (!d.meddled && d.still === 12 && d.grab === null && rng() < 0.55) { d.meddled = true; d.meddle = 34; d.still = 0; bubble(b.x, b.y - 90, '놔! 그거 내 룰렛이야!', 60); sfx('gather'); }
          if (d.meddle > 0) {
            d.meddle--;
            d.still = 0;
            if (d.meddle === 0 && d.grab === null) { d.a += Math.PI / 3; sfx('clank'); }
          }
          if (d.still >= 40) {
            d.result = slotAt(d.a);
            setState('result');
          }
        } else if (m.state === 'result') {
          const id = SLOTS[d.result].id;
          if (m.st === 1) {
            sfx('ding');
            say(SLOTS[d.result].name + '!', 70, SLOTS[d.result].color);
          }
          if (m.st === 16) {
            if (id === 'self') { sfx('boom'); quake(18); burst(b.x, b.y - 30, 130, '#ff8a3d'); b.hurt = 30; smack(0.075); bubble(b.x, b.y - 96, '내가 왜?!', 70); }
            else if (id === 'coins') for (let i = 0; i < 12; i++) d.coins.push({ x: 40 + rng() * 440, y: -20 - i * 34, vy: 3 });
            else if (id === 'talk') for (let i = -2; i <= 2; i++) d.shots.push(shot(b, { amount: i === 0 ? 10000 : 1000, star: i === 0, spread: i * 0.17, speed: 2.6 }));
            else { d.wave = { x: b.x - 30 }; sfx('thump'); quake(12); }
          }
          b.forcePose = id === 'self' && m.st > 16 ? 'hurt' : null;
          if (m.st >= 150) spinWheel(d);
        }
      },
    };
    function coinsStep(d) {
      for (const c of d.coins) {
        c.y += c.vy;
        if (c.y > 0 && touching(c.x, c.y, 8) && hurt(8, c.x)) c.dead = true;
        if (c.y > GROUND) { c.dead = true; sfx('tick'); }
      }
      d.coins = d.coins.filter((c) => !c.dead);
    }

    // ---------- 4막: 십만 원 물병 ----------
    const bottle = {
      enter(b, d) {
        Object.assign(d, { slider: SLIDER, vol: 0.9, hold: false, quiet: 0, armed: 0, fall: null, cool: 0, slide: 0, drops: [], spray: 80, dizzy: 0, cast: false });
        say('네가 방송에서 하던 거잖아!', 120);
      },
      step(b, d, input) {
        const m = M(), mouse = m.mouse, p = G.player;
        hint('볼륨을 끝까지 내렸다가(힘 빠짐) 확 올리기 · 바닥이 미끄럽고 스킬 방향이 엉뚱해짐');
        if (mouse.click && inRect(mouse, { x: SLIDER.x - 16, y: SLIDER.y - 12, w: SLIDER.w + 32, h: SLIDER.h + 24 })) d.hold = true;
        if (!mouse.down && !mouse.click) d.hold = false;
        const before = d.vol;
        if (d.hold) d.vol = clamp(1 - (mouse.y - SLIDER.y) / SLIDER.h, 0, 1);
        if (mouse.wheel) d.vol = clamp(d.vol - mouse.wheel * 0.25, 0, 1);
        if (Math.abs(d.vol - before) > 0.12) sfx('beep', Math.round(d.vol * 10));
        // 미끄러운 바닥: 방향을 바꿔도 한동안 밀려납니다.
        if (p.onGround && !p.dash) {
          d.slide = lerp(d.slide, p.vx, 0.045);
          p.x = clamp(p.x + (d.slide - p.vx) * 0.85, 20, 620);
        } else d.slide = p.vx;
        // 스킬이 조준과 다른 곳으로
        if (p.cast && !d.cast) { if (rng() < 0.5) { p.facing = -p.facing; bubble(p.x, p.y - 70, '거기 아닌데?!', 50); } }
        d.cast = !!p.cast;
        if (d.cool > 0) d.cool--;
        if (d.dizzy > 0) { d.dizzy--; m.open = d.dizzy > 0; b.forcePose = 'down'; }
        else { b.forcePose = d.vol < 0.2 ? 'tell' : null; idle(b, 470 + Math.sin(m.actT * 0.016) * 80); }
        // 소리가 작으면 거대 라그가 힘이 빠짐
        d.quiet = d.vol < 0.2 ? d.quiet + 1 : 0;
        if (d.quiet >= 30 && !d.fall && d.cool === 0) d.armed = 40;
        if (d.armed > 0) {
          d.armed--;
          if (d.vol > 0.85 && !d.fall) {   // 확 올리면 깜짝 놀라 놓침
            d.armed = 0;
            d.fall = { x: b.x, y: 40, vy: 1 };
            d.cool = 200;
            sfx('wail'); say('으악! 깜짝이야!', 60);
          }
        }
        if (d.fall) {
          d.fall.vy += 0.5; d.fall.y += d.fall.vy; d.fall.x = lerp(d.fall.x, b.x, 0.2);
          if (d.fall.y >= b.y - 56) {
            d.fall = null;
            d.dizzy = 100; m.open = true;
            sfx('bonk'); sfx('splash'); quake(18); burst(b.x, b.y - 46, 110, '#9fe0ff');
            smack(0.1);
          }
        }
        const loud = d.vol >= 0.2;
        if (loud && d.dizzy === 0 && --d.spray <= 0) {
          const from = 90 + rng() * 360;
          for (let i = 0; i < 7; i++) d.drops.push({ x: from + i * 16, y: -10 - i * 14, vy: 1.5 + d.vol * 2 });
          d.spray = Math.round(130 - d.vol * 50);
          sfx('splash');
        }
        if (loud && m.actT % 24 === 0) sfx('slosh');
        for (const o of d.drops) {
          o.y += o.vy;
          if (touching(o.x, o.y, 5) && hurt(5, o.x)) o.dead = true;
          if (o.y > GROUND) o.dead = true;
        }
        d.drops = d.drops.filter((o) => !o.dead);
      },
    };

    // ---------- 5막: 시청자 투표 ----------
    function newVote(d) {
      d.votes = [10, 10, 30, 0];
      d.left = 600;
      d.typed = [];
      d.win = null;
      setState('poll');
      sfx('jingle');
    }
    const vote = {
      enter(b, d) {
        Object.assign(d, { options: OPTIONS, quick: QUICK, cool: 0, shots: [], next: 100 });
        newVote(d);
        say('라그에게 시킬 벌칙 투표 시작!', 120);
      },
      chat(d, text) {
        if (M().state !== 'poll' || !text.trim()) return false;
        let gain = 4;
        if (text.includes('큰손')) gain += 8;
        if (text.includes('벌칙')) gain += 4;
        if (text.includes('살려')) { gain += 4; d.votes[2] = Math.max(0, d.votes[2] - 6); }
        d.votes[3] += gain;
        d.typed.push({ text: text.slice(0, 18), t: 120 });
        if (d.typed.length > 4) d.typed.shift();
        sfx('tick');
        return true;
      },
      step(b, d, input) {
        const m = M(), mouse = m.mouse;
        moveShots(b, d);
        for (const o of d.typed) o.t--;
        d.typed = d.typed.filter((o) => o.t > 0);
        if (m.state === 'poll') {
          hint('채팅창에 "살려줘", "큰손 벌칙" 입력(또는 아래 단추) · 큰손 벌칙이 1등이면 큰손이 춤');
          idle(b, 500);
          if (d.cool > 0) d.cool--;
          if (mouse.click && d.cool === 0) {
            const q = QUICK.find((o) => inRect(mouse, o));
            if (q) { vote.chat(d, q.text); d.cool = 24; }
          }
          d.left--;
          if (d.left % 30 === 0) { d.votes[2] += 3; d.votes[Math.floor(rng() * 2)] += 1; sfx('beep', 4); }
          b.forcePose = d.left % 120 < 30 ? 'tell' : null;
          if (!input.typing && --d.next <= 0) { d.shots.push(shot(b, { amount: 1000, star: rng() < 0.5, speed: 2.2 })); d.next = 110; sfx('pup'); }
          if (d.left <= 0) {
            d.win = d.votes.indexOf(Math.max(...d.votes));
            setState(d.win === 3 ? 'dance' : 'punish');
            d.shots = [];
            if (d.win === 3) { sfx('fanfare'); say('당선! 큰손 벌칙: 춤!', 130, '#aef7e6'); bubble(b.x, b.y - 96, '이건 조작이야! 조작!', 90); }
            else { sfx('ding'); say(OPTIONS[d.win] + ' 당선~ 라그 당첨!', 110, '#ff9db5'); }
          }
        } else if (m.state === 'dance') {
          hint('춤추는 동안 빈틈투성이! 마음껏 때리기');
          m.open = true; m.factor = 0.8;
          b.x = 420 + Math.sin(m.st * 0.09) * 50;
          b.y = GROUND - Math.abs(Math.sin(m.st * 0.2)) * 16;
          b.dir = Math.sin(m.st * 0.2) > 0 ? 1 : -1;
          b.forcePose = m.st % 40 < 20 ? 'tell' : null;
          if (m.st % 24 === 1) sfx('trot', m.st % 48 < 24 ? 0 : 1);
          if (struck({ x: b.x, y: b.y - 30, r: 26, get swing() { return d.hitKey; }, set swing(v) { d.hitKey = v; } })) { smack(0.028); burst(b.x, b.y - 40, 50); }
          if (m.st >= 300) { m.open = false; newVote(d); }
        } else if (m.state === 'punish') {
          hint('벌칙이다! 피하기');
          idle(b, 500);
          b.forcePose = 'tell';
          if (m.st % 36 === 1 && m.st < 150) for (let i = -1; i <= 1; i++) d.shots.push(shot(b, { amount: 1000, star: i === 0, spread: i * 0.2, speed: 2.8, text: '벌칙!' }));
          if (m.st >= 190) newVote(d);
        }
      },
    };

    return { intro, chat, cheon, roulette, bottle, vote };
  };

  Object.assign(acts, { CHAT_BOX, TRASH, WHEEL, SLOTS, SLIDER, QUICK, OPTIONS, INSULTS });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.SPONSOR_ACTS = acts;
})(this);
