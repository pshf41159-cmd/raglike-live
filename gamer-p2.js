/* 게이머 추랑이 — 2페이즈(시스템 개입), 5막(세이브와 로드), 마지막(강제 종료). */
(function (root) {
  'use strict';

  // 일시정지 중 설정창 안에서 발판이 되는 메뉴 단추
  const MENU_PLATS = [[150, 254, 90], [262, 206, 90], [374, 160, 100]];
  const SAVE_ICON = { x: 16, y: 96, w: 46, h: 40 };
  const TASK = { x: 150, y: 60, w: 340, h: 150 };
  const ROW_RAG = { x: 166, y: 100, w: 308, h: 28 }, ROW_BOSS = { x: 166, y: 134, w: 308, h: 28 };
  const END_KEY = { x: 500, y: 232, w: 90, h: 26 };

  function acts(ctx) {
    const { G, rng, W, GROUND, clamp, sfx, quake, stop, burst, say, bubble, hint, hurt, smack, struck, touching, inside,
      setState, finishBoss, resetPlayer, transition, closeMenu } = ctx;
    const m = () => G.gx;
    const bodyBox = (b) => ({ x: b.x - 34, y: b.y - 76, w: 68, h: 76 });

    // ---------- 2페이즈 · 시스템 개입 ----------
    const system = {
      enter(b, d) {
        Object.assign(d, { next: 110, n: 0, shots: [], fire: 60, bar: null, open: 0, steal: 0 });
        resetPlayer(G.player, 160);
        say('일시정지, 화질, 스킬 삭제, 체력바. 전부 내 마음대로야!', 160, '#ff9db5');
        hint('일시정지되면 ESC! 메뉴 단추를 밟고 올라가 때리기 · 늘린 체력바는 망치로 자르기');
      },
      step(b, d) {
        const s = m().st, p = G.player;
        m().open = d.open > 0;
        if (d.open > 0) { d.open--; b.forcePose = 'hurt'; }
        else {
          m().open = !d.bar;
          b.forcePose = d.next < 24 ? 'tell' : null;
          b.x += clamp(430 + Math.sin(s * 0.018) * 130 - b.x, -2, 2);
          b.dir = Math.sign(p.x - b.x) || 1;
          if (--d.fire <= 0) {
            const a = Math.atan2(p.y - 24 - (b.y - 34), p.x - b.x);
            d.shots.push({ x: b.x, y: b.y - 34, vx: Math.cos(a) * 3.6, vy: Math.sin(a) * 3.6 });
            d.fire = 76; sfx('pew');
          }
          if (--d.next <= 0) {
            const what = ['pause', 'bar', 'lowres', 'steal'][d.n++ % 4];
            if (what === 'pause') { m().paused = 300; G.layout.plats = MENU_PLATS.map((q) => q.slice()); d.drop = 80; d.falls = []; b.x = 424; b.y = 160; d.shots = []; say('일시정지!', 90, '#ff9db5'); sfx('pause'); }
            else if (what === 'bar') { d.bar = { x: 404, y: 236, w: 110, h: 16 }; m().extra = 1; say('체력바 늘리기!', 100, '#ff9db5'); sfx('select'); }
            else if (what === 'lowres') { m().lowres = 260; say('화질 낮추기!', 80, '#ff9db5'); sfx('static'); }
            else { m().stolen = 'skill'; d.steal = 360; say('스킬 삭제!', 80, '#ff9db5'); sfx('erase'); }
            d.next = 260;
          }
        }
        if (m().lowres > 0) m().lowres--;
        if (d.steal > 0 && --d.steal === 0) m().stolen = null;
        if (d.bar && struck(d.bar)) { d.bar = null; m().extra = 0; sfx('snip'); say('싹둑! 늘린 체력바가 잘렸다', 90, '#8be8a8'); smack(0.075); d.open = 90; }
        for (const q of d.shots) {
          q.x += q.vx; q.y += q.vy;
          if (struck({ x: q.x, y: q.y, r: 9 })) { q.dead = true; sfx('clink'); }
          else if (touching(q.x, q.y, 7)) { q.dead = true; hurt(9, q.x); }
        }
        d.shots = d.shots.filter((q) => !q.dead && q.x > -20 && q.x < W + 20 && q.y > -20 && q.y < GROUND + 20);
      },
      // 추랑이의 일시정지 중. 라그는 설정창을 열어야만 움직입니다.
      paused(b, d) {
        const p = G.player;
        m().paused--;
        m().open = true; m().factor = 0.5;
        b.forcePose = d.paint > 0 ? 'hurt' : 'normal';
        if (d.paint > 0) d.paint--;
        if (m().menu && struck(bodyBox(b))) {
          sfx('punch'); burst(b.x, b.y - 40, 60, '#fff'); say('왜 메뉴 안에 사람이 있어!', 100, '#ff9db5');
          d.paint = 30; smack(0.06);
        }
        // 안 연 라그는 멈춘 사이에 얻어맞습니다
        if (!m().menu && --d.drop <= 0) { d.drop = 90; sfx('thud'); p.invuln = 0; hurt(7, b.x); }
        if (m().paused <= 0) {
          if (m().menu) closeMenu();
          m().open = false; m().factor = 0.3;
          G.layout.plats = []; b.y = GROUND; sfx('play');
        }
      },
    };

    // ---------- 5막 · 세이브와 로드 ----------
    function doSave() {
      const g = m(), d = g.d, p = G.player;
      if (ctx.ACTS[g.act].id !== 'save') { say('지금은 저장할 게 없어', 50); return; }
      if (d.deleted > 0) { say('저장 파일이 지워져 있어!', 60, '#ff9db5'); return; }
      d.file = { x: p.x, hp: p.hp, charge: d.charge, lanes: d.lanes.slice(), phase: d.phase };
      sfx('save'); say('저장했다', 60, '#8be8a8');
    }
    function doLoad() {
      const g = m(), d = g.d, p = G.player;
      if (ctx.ACTS[g.act].id !== 'save') { say('지금은 불러올 게 없어', 50); return; }
      if (!d.file) { say('저장한 게 없어', 50, '#ff9db5'); return; }
      const f = d.file;
      p.x = f.x; p.y = GROUND; p.vx = 0; p.vy = 0; p.hp = Math.max(p.hp, f.hp); p.invuln = Math.max(p.invuln, 40);
      d.charge = Math.max(f.charge, 70); d.lanes = f.lanes.slice(); d.phase = 'charge'; d.known = true; d.shots = [];
      sfx('rewind'); say('불러왔다. 어디서 올지 알아!', 90, '#8be8a8');
    }
    function charge(d) {
      // 다섯 칸 중 넷이 터집니다. 남는 한 칸은 터지기 직전에만 드러납니다.
      const safe = Math.floor(rng() * 5);
      d.lanes = [0, 1, 2, 3, 4].map((i) => i !== safe);
      d.phase = 'charge'; d.charge = 170; d.known = false; d.file = null;
      sfx('charge');
    }
    const save = {
      doSave, doLoad,
      enter(b, d) {
        Object.assign(d, { phase: 'rest', wait: 60, charge: 0, lanes: [false, false, false, false, false], file: null, known: false, deleted: 0, cursor: null, cursorT: 300, open: 0, shots: [] });
        b.x = 500;
        resetPlayer(G.player, 160);
        say('맞을 것 같으면 로드하면 그만이야!', 130, '#ff9db5');
        hint('큰 공격 직전에 F5 저장 → 터진 뒤 F9 불러오기 · 저장 파일을 지우러 가는 커서는 망치로');
      },
      step(b, d) {
        const s = m().st, p = G.player, pr = m().pressed;
        if (pr.save) doSave();
        if (pr.load) doLoad();
        if (d.deleted > 0) d.deleted--;
        m().open = d.open > 0;
        if (d.open > 0) { d.open--; b.forcePose = 'hurt'; if (d.open === 0) { b.forcePose = null; d.phase = 'rest'; d.wait = 50; } }
        else if (d.phase === 'rest') {
          b.forcePose = null;
          b.x += clamp(470 + Math.sin(s * 0.02) * 90 - b.x, -1.6, 1.6);
          if (--d.wait <= 0) charge(d);
        } else if (d.phase === 'charge') {
          b.forcePose = 'tell';
          if (--d.charge <= 0) {
            const lane = clamp(Math.floor(p.x / (W / 5)), 0, 4);
            quake(20); sfx('boom');
            d.blast = 24; d.hitLanes = d.lanes.slice();
            if (d.lanes[lane]) {
              p.invuln = 0; hurt(16, p.x + 1);
              d.phase = 'rest'; d.wait = 150;   // 불러올 시간
              if (d.file) say('F9로 불러오기!', 100, '#fff1b5');
            } else {
              say(d.known ? '어떻게 알았어?!' : '그걸 피해?!', 100, '#ff9db5');
              smack(d.known ? 0.085 : 0.05); d.open = d.known ? 130 : 80; d.file = null;
            }
          }
        }
        if (d.blast > 0) d.blast--;
        // 저장 파일을 지우러 가는 커서
        if (!d.cursor && --d.cursorT <= 0) { d.cursor = { x: b.x, y: b.y - 60, r: 14 }; say('그 저장, 지워 줄게!', 90, '#ff9db5'); d.cursorT = 420; }
        if (d.cursor) {
          const c = d.cursor, tx = SAVE_ICON.x + SAVE_ICON.w / 2, ty = SAVE_ICON.y + SAVE_ICON.h / 2;
          const a = Math.atan2(ty - c.y, tx - c.x);
          c.x += Math.cos(a) * 1.9; c.y += Math.sin(a) * 1.9 + Math.sin(s * 0.08) * 1.4;
          if (struck(c)) { sfx('clang'); burst(c.x, c.y, 60, '#fff'); say('"내 커서!"', 70, '#8be8a8'); smack(0.055); d.cursor = null; }
          else if (Math.hypot(tx - c.x, ty - c.y) < 16) { sfx('erase'); d.file = null; d.deleted = 300; d.cursor = null; say('삭제 완료! 100시간 날아갔지?', 110, '#ff9db5'); }
        }
      },
    };

    // ---------- 마지막 · 강제 종료 ----------
    const exit = {
      enter(b, d) {
        Object.assign(d, { kill: 0, cur: { x: ROW_RAG.x + 200, y: ROW_RAG.y + 14 }, held: false, off: 0 });
        b.x = 560;
        resetPlayer(G.player, 120);
        G.layout.plats = [[470, 258, 130]];
        say('끝내기 누르면 너 없어져!', 130, '#ff9db5');
        hint('마우스로 추랑이 커서를 붙잡아 "추랑이.exe" 위에 두고, 끝내기를 망치로 내려찍기');
      },
      step(b, d) {
        const s = m().st, p = G.player, mouse = m().mouse, c = d.cur;
        d.off = Math.min(1, s / 3600);
        b.forcePose = 'tell';
        if (mouse.click && Math.hypot(mouse.x - c.x, mouse.y - c.y) < 30) { d.held = true; sfx('grab'); }
        const drag = d.held && mouse.down;
        if (drag) { c.x = clamp(mouse.x, TASK.x + 8, TASK.x + TASK.w - 8); c.y = clamp(mouse.y, ROW_RAG.y + 6, ROW_BOSS.y + ROW_BOSS.h - 6); }
        const onBoss = inside(c, ROW_BOSS);
        if (d.held && !mouse.down) { d.held = false; d.drop = onBoss ? 240 : 0; }
        if (d.drop > 0) d.drop--;
        // 놓아 두면 커서는 다시 라그.exe로 돌아갑니다 (추랑이.exe 위에 놓으면 4초는 그대로)
        if (!drag && !(d.drop > 0)) { c.x += clamp(ROW_RAG.x + 200 - c.x, -2, 2); c.y += clamp(ROW_RAG.y + 14 - c.y, -2, 2); }
        if (inside(c, ROW_RAG) && !drag) d.kill++; else d.kill = Math.max(0, d.kill - 3);
        if (d.kill >= 420) {
          d.kill = 0; sfx('crash'); quake(24); p.invuln = 0; hurt(24, b.x);
          say('라그.exe가 멈췄다가 겨우 살아났어!', 110, '#ff9db5');
        }
        const key = { x: END_KEY.x, y: END_KEY.y, w: END_KEY.w, h: END_KEY.h };
        if (struck(key)) {
          if (inside(c, ROW_BOSS)) {
            sfx('boom'); quake(30); stop(12);
            burst(END_KEY.x + 45, END_KEY.y, 120, '#ff6b7d');
            transition('ending');
            d.stage = { dissolve: 0, count: 9, over: false, finger: 0 };
          } else { sfx('beep', 1); say('아직 추랑이.exe가 아니야!', 60, '#fff1b5'); }
        }
      },
      ending(b, d, t) {
        const st = d.stage;
        b.x = 470; b.y = GROUND;
        if (t === 1) { b.forcePose = 'hurt'; say('잠깐, 잠깐만! 저장! 저장 안 했어!', 130, '#ff9db5'); sfx('beep', 1); }
        if (t <= 150) st.dissolve = clamp((t - 40) / 110, 0, 1) * 0.75;
        if (t === 60) sfx('static');
        if (t === 160) { b.forcePose = 'down'; say('컨티뉴… 컨티뉴…', 120, '#cfd6ff'); }
        if (t >= 190 && t <= 460 && (t - 190) % 30 === 0) { st.count = 9 - (t - 190) / 30; sfx('beep'); }
        if (t === 480) { st.over = true; st.finger = 1; sfx('thud'); }
        if (t === 560) { st.stamp = t; sfx('stamp'); quake(16); }
        if (t >= 660) finishBoss(b);
      },
    };

    return { system, save, exit };
  }

  Object.assign(acts, { MENU_PLATS, SAVE_ICON, TASK, ROW_RAG, ROW_BOSS, END_KEY });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.GAMER_P2 = acts;
})(this);
