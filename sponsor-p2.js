/* 큰손 후원 추랑이: 2페이즈(할부와 환불) · 6막(치즈 홍수) · 마지막(방송 종료 버튼) */
(function (root) {
  'use strict';

  const SPOTS = [[120, 190], [260, 232], [400, 188], [520, 228], [200, 150], [440, 250]];
  const AMOUNTS = [10000, 100000, 30000, 50000];
  const END_BTN = { x: 560, y: 128, w: 70, h: 40 };
  const clampBox = (o) => { o.x = Math.max(8, Math.min(632 - o.w, o.x)); };

  const acts = (ctx) => {
    const { G, rng, GROUND, clamp, lerp, dist, sfx, quake, burst, say, bubble, hint, hurt, smack, struck, touching, setState, transition, finishBoss } = ctx;
    const M = () => G.sp;
    const pick = (list) => list[Math.floor(rng() * list.length)];
    // 객체 하나에 휘두름 표시를 따로 남기며 판정합니다.
    const hitCircle = (o, x, y, r) => struck({ x, y, r, get swing() { return o.swing; }, set swing(v) { o.swing = v; } });
    const hitRect = (o, x, y, w, h) => struck({ x, y, w, h, get swing() { return o.swing; }, set swing(v) { o.swing = v; } });

    function rain(d, n, dmg) {
      for (let i = 0; i < n; i++) d.coins.push({ x: 40 + rng() * 560, y: -16 - i * 30, vy: 2.4 + rng(), dmg });
    }
    function rainStep(d) {
      for (const c of d.coins) {
        c.y += c.vy;
        if (c.y > 0 && touching(c.x, c.y, 7) && hurt(c.dmg, c.x)) c.dead = true;
        if (c.y > GROUND) c.dead = true;
      }
      d.coins = d.coins.filter((c) => !c.dead);
    }

    // ---------- 2페이즈: 할부와 환불 ----------
    function newAlert(d) {
      const free = SPOTS.filter(([x]) => !d.alerts.some((a) => Math.abs(a.cx - x) < 130));
      if (!free.length) return;
      const [x, y] = pick(free);
      d.alerts.push({ cx: x, x: x - 56, y: y - 40, w: 112, h: 56, amount: pick(AMOUNTS), t: 0, attack: 60 + Math.floor(rng() * 40), bx: 0, bw: 56, flee: 0 });
      sfx('donate');
    }
    const cancelBtn = (a) => ({ x: a.x + a.w / 2 - a.bw / 2 + a.bx, y: a.y + a.h - 20, w: a.bw, h: 18 });
    const refund = {
      enter(b, d) {
        Object.assign(d, { alerts: [], next: 30, coins: [], done: 0, spill: [] });
        b.x = 560;
        say('할부면 돼! 두 개씩 간다!', 120);
      },
      step(b, d) {
        const m = M(), mouse = m.mouse, p = G.player;
        hint('알림의 "결제 취소"를 망치로 치기 · 도망가는 단추는 마우스로 누르고 있으면 멈춤');
        b.x = 560 + Math.sin(m.actT * 0.03) * 24; b.y = GROUND; b.dir = -1;
        if (--d.next <= 0 && d.alerts.length < 3) { newAlert(d); if (d.alerts.length < 2) newAlert(d); d.next = 100; }
        for (const a of d.alerts) {
          a.t++;
          a.bw = Math.max(34, 56 - a.t * 0.03);
          const k = cancelBtn(a);
          const held = mouse.down && mouse.x >= k.x - 6 && mouse.x <= k.x + k.w + 6 && mouse.y >= k.y - 8 && mouse.y <= k.y + k.h + 8;
          a.held = held;
          if (!held && Math.abs(p.x - (k.x + k.w / 2)) < 66) a.bx += (p.x < k.x + k.w / 2 ? 1 : -1) * 3.4;
          else if (!held) a.bx *= 0.97;
          a.bx = clamp(a.bx, -70, 70);
          const now = cancelBtn(a);
          clampBox(now);
          a.bx = now.x - (a.x + a.w / 2 - a.bw / 2);
          if (hitRect(a, now.x, now.y - 4, now.w, now.h + 8)) {
            a.dead = true;
            d.done++;
            sfx('cancel'); sfx('coins');
            burst(now.x + now.w / 2, now.y, 80, '#ffe45c');
            for (let i = 0; i < 8; i++) d.spill.push({ x: b.x, y: b.y - 34, vx: -1 - rng() * 2, vy: -3 - rng() * 3, t: 50 });
            bubble(b.x - 20, b.y - 96, '취소하지 마! 수수료 있단 말이야!', 70);
            smack(0.06);
            continue;
          }
          if (--a.attack <= 0) {
            a.attack = 110 + Math.floor(rng() * 60);
            if (rng() < 0.6) rain(d, 4, 7);
            else d.coins.push({ x: p.x + (rng() - 0.5) * 30, y: -16, vy: 4.2, dmg: 9 });
            sfx('pup');
          }
        }
        d.alerts = d.alerts.filter((a) => !a.dead);
        for (const o of d.spill) { o.t--; o.x += o.vx; o.y += o.vy; o.vy += 0.25; }
        d.spill = d.spill.filter((o) => o.t > 0);
        rainStep(d);
        b.forcePose = d.spill.length ? 'hurt' : 'tell';
      },
    };

    // ---------- 6막: 백만 원 치즈 홍수 ----------
    const TOP = { x: 520, y: 150 };
    const cheese = {
      enter(b, d) {
        Object.assign(d, { top: TOP, chunks: [], next: 30, minis: [], smears: [], last: null, hitAt: 0, fly: 0, rub: 0 });
        say('백만 원이다! 이것도 닦아 보시지!', 130);
      },
      step(b, d) {
        const m = M(), mouse = m.mouse, p = G.player;
        const intro = m.st < 110;
        if (m.state === 'start') {
          if (m.st % 14 === 1 && m.st < 100) { sfx('slam'); quake(8); }
          b.x = TOP.x; b.y = lerp(GROUND, TOP.y, clamp((m.st - 40) / 60, 0, 1));
          if (!intro) setState('flood');
          return;
        }
        hint('등이 노란 추랑이를 밟고 튀어 올라 큰손 때리기 · 화면의 치즈는 마우스를 누른 채 문질러 닦기');
        b.x = TOP.x + Math.sin(m.actT * 0.025) * 60; b.y = TOP.y + Math.sin(m.actT * 0.06) * 6; b.dir = p.x < b.x ? -1 : 1;
        if (--d.next <= 0) {
          d.chunks.push({ x: 40 + rng() * 520, y: -30, vy: 1.8, r: 18 });
          d.next = 46 + Math.floor(rng() * 30);
        }
        for (const c of d.chunks) {
          c.y += c.vy; c.vy += 0.09;
          if (touching(c.x, c.y, c.r - 4) && hurt(9, c.x)) c.dead = true;
          if (c.y >= GROUND - 8) {
            c.dead = true;
            sfx('splat'); quake(5);
            const golden = d.minis.filter((o) => o.gold).length < 2 || rng() < 0.4;
            if (d.minis.length < 7) d.minis.push({ x: c.x, y: GROUND, dir: c.x < p.x ? 1 : -1, gold: golden, t: 0 });
            if (d.smears.length < 7) d.smears.push({ x: 60 + rng() * 520, y: 40 + rng() * 210, r: 34 + rng() * 26, left: 1 });
          }
        }
        d.chunks = d.chunks.filter((c) => !c.dead);
        for (const o of d.minis) {
          o.t++;
          o.x += o.dir * (o.gold ? 0.6 : 1);
          if (o.x < 26 || o.x > 560) o.dir = -o.dir;
          // 위에서 내려오며 밟기: 노란 등은 높이 튀어 오름
          if (p.vy > 0 && Math.abs(p.x - o.x) < 20 && p.y > GROUND - 34 && p.y < GROUND - 4) {
            if (o.gold) { p.vy = -12.4; p.padT = 40; p.onGround = false; p.jumps = 1; d.fly = 60; sfx('boing'); burst(o.x, GROUND - 14, 46, '#ffd45e'); o.t = 0; }
            else { p.vy = -6; p.onGround = false; o.dead = true; sfx('pop'); burst(o.x, GROUND - 14, 34); }
          } else if (!o.gold && Math.abs(p.x - o.x) < 14 && p.y > GROUND - 12 && o.t % 30 === 0) hurt(4, o.x);
          if (!o.dead && hitCircle(o, o.x, o.y - 14, 14) && !o.gold) { o.dead = true; sfx('pop'); }
        }
        d.minis = d.minis.filter((o) => !o.dead);
        if (d.fly > 0) d.fly--;
        if (d.hitAt > 0) d.hitAt--;
        // 높이 올라가 큰손을 치면 성공
        if (d.hitAt === 0 && p.y < GROUND - 90 && hitCircle(d, b.x, b.y - 30, 30)) {
          d.hitAt = 40;
          p.vy = -4;
          sfx('clang'); burst(b.x, b.y - 36, 100); quake(14);
          bubble(b.x, b.y - 96, '어떻게 올라왔어!', 60);
          smack(0.095);
        }
        // 치즈 닦기: 마우스가 얼룩 위에서 움직인 만큼 지워집니다.
        const moved = d.last ? Math.hypot(mouse.x - d.last.x, mouse.y - d.last.y) : 0;
        d.last = { x: mouse.x, y: mouse.y };
        if (moved > 1 && mouse.down) {
          for (const s of d.smears) if (dist(mouse.x, mouse.y, s.x, s.y) < s.r + 10) s.left -= Math.min(moved, 60) / 240;
          d.rub += moved;
          if (d.rub > 90) { d.rub = 0; if (d.smears.some((s) => dist(mouse.x, mouse.y, s.x, s.y) < s.r + 10)) sfx('squeak'); }
        }
        d.smears = d.smears.filter((s) => s.left > 0);
        b.forcePose = d.hitAt > 0 ? 'hurt' : null;
      },
    };

    // ---------- 마지막: 방송 종료 버튼 ----------
    const end = {
      enter(b, d) {
        Object.assign(d, { btn: END_BTN, falls: [], next: 40, grabT: 170, shake: 0, last: null, stagger: 0, smashes: 0, bossHits: 0, stage: {} });
        b.x = 512;
        say('돈이 없어도… 말은 할 수 있어!', 130);
      },
      step(b, d) {
        const m = M(), mouse = m.mouse, p = G.player;
        hint(d.stagger > 0 ? '지금! 점프해서 "방송 종료"를 내려찍기' : m.grabbed ? '커서를 잡혔다! 마우스를 마구 흔들기' : '큰손이 버튼을 막고 있음 · 커서를 잡으면 흔들어 떼기(또는 큰손을 3번 때리기)');
        if (--d.next <= 0) {
          d.falls.push({ x: 30 + rng() * 500, y: -12, vy: 1.6 + rng(), text: pick(['노잼', '환불해', '끄지 마', '저챗 해', '실망', '후원했잖아']) });
          d.next = d.stagger > 0 ? 40 : 14;
        }
        for (const f of d.falls) {
          f.y += f.vy;
          if (touching(f.x, f.y, 9) && hurt(6, f.x)) f.dead = true;
          if (hitCircle(f, f.x, f.y, 14)) { f.dead = true; sfx('pop'); }
          if (f.y > GROUND) f.dead = true;
        }
        d.falls = d.falls.filter((f) => !f.dead);
        const moved = d.last ? Math.hypot(mouse.x - d.last.x, mouse.y - d.last.y) : 0;
        d.last = { x: mouse.x, y: mouse.y };
        const stagger = () => { d.stagger = 200; m.grabbed = false; d.shake = 0; d.bossHits = 0; sfx('wail'); quake(10); bubble(b.x, 190, '아야, 내 손!', 60); };
        if (d.stagger > 0) {
          d.stagger--;
          b.x = lerp(b.x, 330, 0.1); b.y = GROUND; b.forcePose = 'down';
          if (d.stagger === 0) d.grabT = 110;
        } else {
          b.x = lerp(b.x, 556, 0.08); b.y = 236 + Math.sin(m.actT * 0.08) * 8; b.dir = -1;
          b.forcePose = m.grabbed ? 'tell' : null;
          if (!m.grabbed && --d.grabT <= 0) { m.grabbed = true; d.shake = 0; sfx('grab'); bubble(b.x - 20, b.y - 90, '끄지 말라고!', 70); }
          if (m.grabbed) {
            d.shake = Math.max(0, d.shake + Math.min(moved, 80) - 2);
            if (d.shake > 520) stagger();
          }
          if (hitCircle(d, b.x, b.y - 30, 30)) { d.bossHits++; sfx('bonk'); burst(b.x, b.y - 30, 40); if (d.bossHits >= 3) stagger(); }
        }
        // 버튼: 큰손이 비틀거릴 때, 뛰어올라 쳐야 함
        if (p.y < GROUND - 40 && hitRect(end, END_BTN.x, END_BTN.y, END_BTN.w, END_BTN.h)) {
          if (d.stagger > 0) {
            d.smashes++;
            sfx('crack'); quake(16); burst(END_BTN.x + 35, END_BTN.y + 20, 100, '#ff5d6c');
            d.stagger = 0; d.grabT = 140;
            smack(0.034);
            if (d.smashes >= 3) { transition('ending'); return; }
            say(d.smashes === 1 ? '금이 갔다!' : '한 번만 더!', 70, '#aef7e6');
          } else { sfx('clank'); bubble(b.x - 20, b.y - 90, '어딜!', 40); }
        }
      },
      ending(b, d, t) {
        const p = G.player, stage = d.stage;
        p.y = Math.min(GROUND, p.y + 5); p.vx = p.vy = 0;
        if (t === 1) { sfx('beep', 1); stage.off = 1; b.x = 420; b.y = GROUND; b.forcePose = 'hurt'; }
        if (t === 40) sfx('static');
        if (t === 90) { b.forcePose = 'tell'; say('한 번만… 천 원만…', 130); sfx('breath'); }
        if (t === 190) { stage.press = true; sfx('click'); }
        if (t === 230) { stage.refused = true; sfx('cancel'); say('잔액이 부족합니다', 120, '#ff9db5'); }
        if (t === 330) { stage.down = true; M().hidden = true; sfx('thud'); }
        if (t === 470) { stage.stamp = t; sfx('stamp'); quake(16); }
        if (t >= 580) finishBoss(b);
      },
    };

    return { refund, cheese, end };
  };

  Object.assign(acts, { END_BTN });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.SPONSOR_P2 = acts;
})(this);
