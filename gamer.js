/* 게이머 추랑이: 자기를 '플레이어', 라그를 '게임 속 캐릭터'로 여기는 보스. 규칙만 담당하고 그림은 gamer-view.js.
   sim.js가 create(api)로 만들고 update(보스 갱신)·takeHit(피격)·tick(매 프레임)·lockedStep(등장·일시정지·전환·마무리)에서 부릅니다. */
(function (root) {
  'use strict';
  const ACTS = [
    { name: '1막 · 게임기 조작', from: 1 },
    { name: '2막 · 퍼즐 카트리지', from: 0.68 },
    { name: '3막 · 슈팅 카트리지', from: 0.34 },
    { name: '4막 · 시스템 개입', from: 1 },   // 여기부터 2페이즈(체력 가득)
    { name: '5막 · 강제 종료', from: 0.06 },
  ];
  const W = 640, CELL_W = 64, CELL_H = 32, COLS = 10, INTRO = 250, TRANS = 100, OUTRO = 330;
  const TELL = 36;            // 버튼을 누른 뒤 공격이 나오기까지 (항상 같아야 읽을 수 있음)
  const PAUSE = 240, REVEAL = 160, BUTTON_HITS = 8, OFF_STAGE = 9999;
  const EXIT_PLATS = [[40, 262, 110], [180, 214, 90], [370, 214, 90], [490, 262, 110], [96, 160, 92], [452, 160, 92], [274, 122, 92]];
  const stage = () => ({ width: W, plats: [[70, 236, 110], [265, 180, 110], [460, 236, 110]], pads: [] });

  function create(api) {
    const { G, rng, shoot, wave, spawnFoe, hurtPlayer, damageFoe, emit, physics, updatePlayer, NO_INPUT, GROUND } = api;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const fx = (o) => G.fx.push(o);
    const num = (x, y, text, color, t) => fx({ type: 'num', x, y, text, t: t || 50, color: color || '#fff' });
    const banner = (text, color) => fx({ type: 'banner', text, t: 90, life: 90, color: color || '#9ff3ff' });
    const say = (b, text, color, t) => num(clamp(b.x, 130, W - 130), Math.max(50, b.y - b.h * b.scale - 40), text, color || '#cfe9ff', t || 90);
    const boss = () => G.foes.find((f) => f.kind === 'gamer' && f.hp > 0);
    const floorHp = (b, act) => (act === 2 ? 1 : act < 4 ? Math.round(b.max * ACTS[act + 1].from) : 1);
    const nearPlayer = (x, half, top) => { const p = G.player; return Math.abs(p.x - x) < half + p.w / 2 && p.y > top; };

    function init(b) {
      G.gx = {
        act: 0, t: 0, intro: 0, trans: 0, next: 0, outro: 0, frozen: false, pauseT: 0, pauseCd: 700, dmgSince: 0, ready: 0,
        press: null, pressT: 0, moveT: 100, move: null, step: 0, pillars: [], cursor: null, bombs: [], aims: [],
        grid: [], pieces: [], dropT: 70, fallT: 0, ledges: [], scroll: 0,
        smashed: false, extra: 0, extraMax: 0, stretchT: 0, stolen: null, thief: null, stealT: 240, stealNext: 'skill', lowres: 0, lowT: 420,
        exit: null, hits: 0, hitCd: 0, faceT: 0, erode: 0, noFloor: false, crumbs: [], done: false,
      };
      G.voted = true;
      G.layout = stage();
      G.player.x = 150; G.player.vx = 0;
      b.x = 500; b.y = GROUND; b.forcePose = 'sit';
    }

    function press(btn) { const m = G.gx; m.press = btn; m.pressT = 22; emit('select'); }

    // 막이 바뀔 때마다 무대를 새로 짭니다.
    function setAct(b, i) {
      const m = G.gx, p = G.player;
      if (i === 3 && !b.p2) { b.hp = b.max; b.p2 = true; fx({ type: 'flash', t: 24, life: 24, color: '#ff3d5e' }); emit('rage', { kind: b.kind }); }
      m.act = i; m.t = 0; m.frozen = false; m.pillars = []; m.cursor = null; m.bombs = []; m.aims = []; m.pieces = []; m.grid = []; m.ledges = []; m.crumbs = [];
      m.press = null; m.move = null; m.moveT = 90; m.step = 0; m.noFloor = false; m.lowres = 0; m.stolen = null; m.thief = null; m.exit = null; m.erode = 0;
      for (const s of G.shots) s.life = 0;
      G.shots = []; G.waves = []; G.zones = []; G.fields = [];
      G.foes = G.foes.filter((f) => f === b);
      G.layout = stage();
      Object.assign(b, { x: 500, y: GROUND, vx: 0, vy: 0, stun: 0, state: 'rest', t: 90, forcePose: null, forceHide: false, w: 54, h: 58 });
      p.x = 120; p.y = GROUND; p.vx = 0; p.vy = 0; p.attack = null; p.cast = null; p.plunge = false; p.invuln = Math.max(p.invuln, 90);
      if (i === 1) { G.layout.plats = []; b.y = 84; b.x = 320; m.dropT = 80; say(b, '퍼즐 게임이야. 내가 만든 블록으로 올라와 봐.', '#cfe9ff', 150); }
      if (i === 2) { m.ledges = [{ x: 220, y: 236, w: 100 }, { x: 440, y: 180, w: 100 }, { x: 680, y: 220, w: 100 }]; b.x = 540; b.y = 220; say(b, '이번엔 슈팅! 멈추면 화면 밖으로 밀려날걸?', '#cfe9ff', 150); }
      if (i === 3) { m.smashed = true; m.stealT = 80; m.lowT = 160; say(b, '게임기 따위 필요 없어! 내가 직접 고치면 돼!', '#ff6b8a', 160); G.quake = Math.max(G.quake, 24); emit('boom'); }
      if (i === 4) {
        m.exit = 'climb'; m.hits = 0; m.hitCd = 0; G.layout.plats = EXIT_PLATS.slice(); m.crumbs = EXIT_PLATS.map(() => ({ stand: 0, gone: 0 }));
        Object.assign(b, { x: 320, y: 98, w: 150, h: 46, forceHide: true, hp: Math.max(1, b.hp) });
        say({ x: 320, y: 220, h: 0, scale: 1 }, '안 졌어. 끄면 그만이야!', '#ff6b8a', 150);
      }
      banner(ACTS[i].name);
      G.quake = Math.max(G.quake, 10);
    }
    function change(b, i) { const m = G.gx; m.trans = TRANS; m.next = i; m.frozen = false; m.pillars = []; m.cursor = null; m.bombs = []; if (i < 4) press('cart'); emit('tell'); b.state = 'rest'; }

    // ---------- 1막: 방향키·공격 버튼 ----------
    function addPillar(x, delay, h) { G.gx.pillars.push({ x: clamp(x, 26, W - 26), t: delay, h, life: 0 }); }
    function updatePillars() {
      const m = G.gx, p = G.player;
      for (const q of m.pillars) {
        if (q.t > 0) { if (--q.t === 0) { q.life = 80; G.quake = Math.max(G.quake, 7); emit('boom'); } continue; }
        q.life--;
        // 솟는 순간에 닿으면 다치고 위로 튕깁니다. 다 솟은 뒤에는 밟고 올라설 수 있습니다.
        if (q.life > 72 && nearPlayer(q.x, 22, GROUND - q.h) && hurtPlayer(12, q.x)) p.vy = -7;
      }
      m.pillars = m.pillars.filter((q) => q.t > 0 || q.life > 0);
      const base = m.act === 0 || m.act === 3 ? stage().plats : null;
      if (base) G.layout.plats = base.concat(m.pillars.filter((q) => q.t === 0 && q.life > 0 && q.life < 72).map((q) => [q.x - 22, GROUND - q.h, 44]));
    }
    function updateCursor() {
      const m = G.gx, p = G.player, c = m.cursor;
      if (!c) return;
      if (c.t > TELL) c.x += clamp(p.x - c.x, -6, 6);          // 버튼을 누르기 전까지는 라그를 쫓음
      if (c.t === TELL) press('A');                             // 누르는 순간 자리가 굳고, 36프레임 뒤 내려찍음
      if (--c.t === 0) {
        fx({ type: 'slam', x: c.x, y: GROUND, w: 70, h: 260, t: 16 });
        if (nearPlayer(c.x, 32, 0)) hurtPlayer(15, c.x);
        G.quake = Math.max(G.quake, 10); emit('boom');
        if (--c.left > 0) c.t = TELL + 16; else m.cursor = null;
      }
    }
    function volley(b, n, speed) {
      const p = G.player, ox = b.x, oy = b.y - 40, a = Math.atan2(p.y - 20 - oy, p.x - ox);
      for (let i = 0; i < n; i++) shoot(ox, oy, Math.cos(a + (i - (n - 1) / 2) * 0.22) * speed, Math.sin(a + (i - (n - 1) / 2) * 0.22) * speed, { dmg: 9, text: '■', r: 8, pixel: '#8be8ff' });
      emit('shoot');
    }
    function walk(b, tx, speed) { b.vx = Math.abs(tx - b.x) < 6 ? 0 : clamp(tx - b.x, -speed, speed); b.dir = Math.sign(G.player.x - b.x) || 1; physics(b); }

    function act1(b) {
      const m = G.gx, p = G.player;
      if (m.pauseCd > 0) m.pauseCd--;
      if (m.ready > 0) { if (--m.ready === 0) startPause(b); walk(b, b.x, 0); return; }
      // 불리해지면(많이 맞았거나 오래 끌면) 일시정지
      if (m.pauseCd === 0 && m.dmgSince > b.max * 0.07 || m.pauseCd === 0 && m.t > 1100) {
        m.pillars = []; m.cursor = null; m.move = null; m.ready = 34;
        say(b, '잠깐, 잠깐만!', '#ff9db5', 50);
        volley(b, 5, 3); for (let i = 0; i < 4; i++) shoot(90 + i * 150, 20, 0, 1.6, { dmg: 9, text: '■', r: 8, pixel: '#ffd45e' });
        return;
      }
      if (!m.move && --m.moveT <= 0) {
        const opts = ['dpad', 'mash', 'volley'].filter((x) => x !== m.last);
        m.move = m.last = opts[Math.floor(rng() * opts.length)]; m.step = 0; m.moveT = 0;
      }
      if (m.move === 'dpad') {
        if (m.moveT-- <= 0) {
          const dir = ['left', 'right', 'up', 'down'][Math.floor(rng() * 4)];
          press(dir);
          if (dir === 'left' || dir === 'right') { const s = dir === 'left' ? -1 : 1; for (let i = 0; i < 3; i++) addPillar(p.x + s * (110 - i * 55), TELL + i * 9, 84); }
          if (dir === 'up') addPillar(p.x, TELL, 150);
          if (dir === 'down') { addPillar(p.x - 58, TELL, 96); addPillar(p.x + 58, TELL, 96); addPillar(p.x, TELL + 22, 60); }
          if (++m.step >= 3) { m.move = null; m.moveT = 110; } else m.moveT = 52;
        }
      } else if (m.move === 'mash') {
        if (!m.cursor) { if (m.step++) { m.move = null; m.moveT = 90; } else m.cursor = { x: p.x < 320 ? W + 30 : -30, t: TELL + 45, left: 4 }; }
      } else if (m.move === 'volley') {
        if (m.step === 0) { press('B'); m.step = 1; m.moveT = TELL; } else if (--m.moveT <= 0) { volley(b, 5, 3.3); m.move = null; m.moveT = 90; }
      }
      walk(b, p.x < 320 ? 520 : 120, 1.6);
    }

    // ---------- 일시정지 ----------
    function startPause(b) {
      const m = G.gx, p = G.player;
      press('start');
      m.frozen = true; m.pauseT = 0; m.pauseCd = 900; m.dmgSince = 0; m.t = 0; m.bombs = []; m.aims = [];
      p.attack = null; p.cast = null; p.guardAura = 0;
      banner('⏸ 일시정지', '#d8d8e8');
    }
    function pauseStep(b, input) {
      const m = G.gx, p = G.player;
      m.pauseT++;
      // 라그는 걷고 뛰고 대시할 수 있지만, 망치와 스킬은 멈춰 있습니다.
      updatePlayer(Object.assign({}, input, { attack: false, skill: false, skill2: false, swap: false, taps: new Set([...(input.taps || [])].filter((k) => k === 'jump' || k === 'dash')) }));
      if (m.pauseT < REVEAL) {
        const list = G.shots.filter((s) => s.life > 0);
        const s = list[Math.floor((m.pauseT - 20) / 12)];
        const tx = s ? s.x : p.x < 320 ? 480 : 160;
        b.x += clamp(tx - b.x, -7, 7); b.dir = Math.sign(p.x - b.x) || 1; b.y = GROUND;
      }
      if (m.pauseT === REVEAL) {   // 재생 직전: 돌려놓은 방향과 폭탄 자리가 드러남
        for (const s of G.shots) {
          if (s.life <= 0) continue;
          const a = Math.atan2(p.y - 20 - s.y, p.x - s.x);
          Object.assign(s, { friendly: false, vx: Math.cos(a) * 4.6, vy: Math.sin(a) * 4.6, grav: 0, dmg: 11, life: 200, pixel: '#ff6b8a', text: '■' });
          m.aims.push({ x: s.x, y: s.y, a });
        }
        m.bombs = [-80, 0, 80].map((dx) => ({ x: clamp(p.x + dx, 40, W - 40), y: p.y - 20, r: 44, t: 0 }));
        say(b, '거기, 거기, 그리고 거기.', '#ff9db5', 60);
      }
      if (m.pauseT >= PAUSE) {
        press('start'); m.frozen = false; m.aims = [];
        for (const q of m.bombs) q.t = 12;
        banner('▶ 재생!', '#ff6b8a'); G.quake = Math.max(G.quake, 10);
      }
    }
    function updateBombs() {
      const m = G.gx, p = G.player;
      for (const q of m.bombs) {
        if (q.t > 0 && --q.t === 0) {
          fx({ type: 'burst', x: q.x, y: q.y, r: q.r + 20, t: 18, life: 18, color: '#ff6b8a', spokes: 12 });
          if (Math.hypot(p.x - q.x, p.y - 20 - q.y) < q.r) hurtPlayer(16, q.x);
          emit('boom'); q.done = true;
        }
      }
      m.bombs = m.bombs.filter((q) => !q.done);
    }

    // ---------- 2막: 낙하 블록 ----------
    const colHeight = (c) => { const g = G.gx.grid; for (let r = g.length - 1; r >= 0; r--) if (g[r][c]) return r + 1; return 0; };
    function rebuildPlats() {
      const m = G.gx, plats = [];
      m.grid.forEach((row, r) => row.forEach((cell, c) => { if (cell && !(m.grid[r + 1] && m.grid[r + 1][c])) plats.push([c * CELL_W, GROUND - (r + 1) * CELL_H, CELL_W]); }));
      G.layout.plats = plats;
    }
    function clearRow(b, r) {
      const m = G.gx;
      m.grid.splice(r, 1);
      for (let c = 0; c < COLS; c++) fx({ type: 'ring', x: c * CELL_W + CELL_W / 2, y: GROUND - r * CELL_H - CELL_H / 2, r: 30, t: 14, color: '#ffe45c' });
      banner('한 줄 완성! 지형이 사라진다', '#ffe45c');
      m.fallT = 200; b.vy = 0; G.quake = Math.max(G.quake, 20); emit('boom');
      rebuildPlats();
    }
    function settle(b, q) {
      const m = G.gx, p = G.player, r = q.row;
      while (m.grid.length <= r) m.grid.push(Array(COLS).fill(0));
      for (let i = 0; i < q.w; i++) m.grid[r][q.c + i] = q.color;
      const top = GROUND - (r + 1) * CELL_H;
      if (p.x + p.w / 2 > q.c * CELL_W && p.x - p.w / 2 < (q.c + q.w) * CELL_W && p.y > top && p.y <= GROUND) { p.y = top; p.vy = 0; }   // 깔리지 않고 위로
      rebuildPlats();
      G.quake = Math.max(G.quake, 5); emit('boom');
      const full = m.grid.findIndex((row) => row.every((x) => x));
      if (full >= 0) clearRow(b, full);
      else if (m.grid.length >= 5) clearRow(b, 0);   // 너무 높이 쌓이면 맨 아래 줄이 무너짐
    }
    function act2(b) {
      const m = G.gx, p = G.player;
      if (--m.dropT <= 0) {
        // 낮은 곳부터 채워서 줄이 실제로 완성되게 합니다.
        const heights = Array.from({ length: COLS }, (_, c) => colHeight(c)), low = Math.min(...heights);
        const spots = heights.map((h, c) => c).filter((c) => heights[c] === low);
        const c = spots[Math.floor(rng() * spots.length)];
        let w = 1; while (w < 3 && c + w < COLS && heights[c + w] === low && rng() < 0.8) w++;
        const busy = m.pieces.some((q) => q.c < c + w && c < q.c + q.w);
        if (!busy) { m.pieces.push({ c, w, y: -10, row: low, color: 1 + Math.floor(rng() * 5) }); press(c * CELL_W < b.x ? 'left' : 'right'); }
        m.dropT = 40;
      }
      for (const q of m.pieces) {
        q.y += 2.6;
        const land = GROUND - q.row * CELL_H;
        const x0 = q.c * CELL_W, x1 = x0 + q.w * CELL_W;
        if (q.y < land - 4 && p.x + p.w / 2 > x0 && p.x - p.w / 2 < x1 && p.y - p.h < q.y && p.y > q.y - CELL_H && hurtPlayer(11, p.x)) p.vy = 2;
        if (q.y >= land) { q.done = true; settle(b, q); }
      }
      m.pieces = m.pieces.filter((q) => !q.done);
      if (m.fallT > 0) {   // 줄이 사라지면 보스도 떨어져 바닥에서 허둥댐: 노릴 틈
        m.fallT--;
        b.vy = Math.min(b.vy + 0.36, 8); b.y = Math.min(GROUND, b.y + b.vy); b.stun = Math.max(b.stun, 1);
        return;
      }
      b.stun = 0;
      b.y += clamp(92 - b.y, -3, 3); b.x += clamp(320 + Math.sin(G.frame / 70) * 220 - b.x, -2.4, 2.4);
      b.dir = Math.sign(p.x - b.x) || 1;
      if (m.t % 170 === 100) { press('B'); volley(b, 3, 2.6); }
    }

    // ---------- 3막: 강제 스크롤 슈팅 ----------
    function act3(b) {
      const m = G.gx, p = G.player;
      m.scroll += 3;
      p.x -= 1.4;
      if (p.x < 26) { p.invuln = 0; hurtPlayer(10, 0); p.x = 130; p.vx = 0; num(p.x, p.y - 70, '화면 밖으로 밀렸어!', '#ff7b7b'); }
      for (const l of m.ledges) { l.x -= 1.4; if (l.x + l.w < 0) { l.x = W + 40 + rng() * 80; l.y = [236, 188, 160][Math.floor(rng() * 3)]; } }
      G.layout.plats = m.ledges.map((l) => [l.x, l.y, l.w]);
      const cycle = m.t % 420, dip = cycle > 300;
      const tx = dip ? clamp(p.x + 90, 120, W - 60) : 540 + Math.sin(G.frame / 45) * 40;
      const ty = dip ? GROUND : 236 + Math.sin(G.frame / 33) * 66;
      b.x += clamp(tx - b.x, -4, 4); b.y += clamp(ty - b.y, -3.2, 3.2); b.vx = 0; b.vy = 0; b.dir = -1;
      if (cycle === 301) say(b, '가까이서 쏴 주지!', '#ff9db5', 60);
      if (!dip && m.t % 80 === 20) press(m.t % 240 === 20 ? 'up' : 'B');
      if (!dip && m.t % 80 === 56) {
        const kind = Math.floor(m.t / 80) % 3;
        if (kind === 0) {   // 탄막 벽: 빈칸 하나로 빠져나가기
          const gap = Math.floor(rng() * 4);
          for (let i = 0; i < 5; i++) if (i !== gap && i !== gap + 1) shoot(W + 10, GROUND - 16 - i * 46, -3.2, 0, { dmg: 10, text: '■', r: 9, pixel: '#ff8b5e', life: 300 });
        } else if (kind === 1) volley(b, 5, 3);
        else for (let i = 0; i < 6; i++) shoot(W + 10 + i * 46, 220 + Math.sin(i * 1.3) * 70, -3, 0, { dmg: 9, text: '■', r: 8, pixel: '#8be8ff', life: 360 });
        emit('shoot');
      }
    }

    // ---------- 4막: 게임기를 부수고 직접 개입 ----------
    function steal(b) {
      const m = G.gx, which = m.stealNext;
      m.stealNext = which === 'skill' ? 'skill2' : 'skill';
      const f = spawnFoe('guard', clamp(G.player.x < 320 ? 500 : 140, 40, W - 40), GROUND);
      f.hp = f.max = Math.round(b.max * 0.045); f.t = 60; f.scale = 1.1; f.tag = '빼앗긴 ' + (which === 'skill' ? 'X' : 'C') + ' 스킬';
      m.stolen = which; m.thief = f; G.player.cast = null;
      banner((which === 'skill' ? 'X' : 'C') + ' 스킬을 뜯어갔다! 처치하면 돌아온다', '#ff6b8a');
      emit('tell');
    }
    function act4(b) {
      const m = G.gx, p = G.player;
      if (m.t === 20) {
        m.extra = m.extraMax = Math.round(b.max * 0.1); m.stretchT = 70;
        banner('체력바를 잡아 늘렸다!', '#ff6b8a'); say(b, '체력은 늘리면 그만이지!', '#ff9db5', 90); emit('tell');
      }
      if (m.stretchT > 0) m.stretchT--;
      if (m.thief && m.thief.hp <= 0) { m.thief = null; m.stolen = null; m.stealT = 420; banner('스킬을 되찾았다!', '#8be8a8'); emit('mastery'); }
      if (m.thief) {
        if (m.t % 170 === 90) { G.zones.push({ x: p.x, y: GROUND, w: 80, h: 120, t: 40, t0: 40, dmg: 12 }); fx({ type: 'ring', x: m.thief.x, y: m.thief.y - 16, r: 44, t: 30, color: '#ffe45c' }); num(m.thief.x, m.thief.y - 54, '네 스킬 잘 쓸게!', '#ffe45c', 40); }
      } else if (--m.stealT <= 0) steal(b);
      if (m.lowres > 0) {
        m.lowres--;
        if (m.lowres % 55 === 40) {   // 픽셀을 뜯어 던지기
          shoot(b.x, b.y - 60, clamp((p.x - b.x) / 50, -6, 6), -5.5, { grav: 0.22, bomb: true, dmg: 14, text: '■', r: 15, pixel: '#c9b8ff' });
          num(b.x, b.y - 80, '픽셀 뜯기!', '#c9b8ff', 36);
        }
      } else if (--m.lowT <= 0) { m.lowres = 300; m.lowT = 420; banner('해상도 강제 하향', '#c9b8ff'); emit('tell'); }
      // 자기 기술 총동원: 돌진 · 내려치기 · 방향키 기둥 · 커서 연타 · B 사격을 쉬지 않고
      if (b.state === 'rest') {
        walk(b, p.x, Math.abs(p.x - b.x) > 110 ? 1.6 : 0);
        if (--b.t <= 0) {
          const opts = ['charge', 'slam', 'dpad', 'mash', 'volley'].filter((x) => x !== b.move && !(x === 'mash' && m.cursor));
          b.move = opts[Math.floor(rng() * opts.length)]; b.state = 'tell'; b.t = 22; emit('tell');
        }
      } else if (b.state === 'tell') {
        b.vx = 0; physics(b);
        if (--b.t <= 0) {
          b.state = 'rest'; b.t = 8;
          if (b.move === 'charge') { b.state = 'act'; b.t = 34; b.dir = Math.sign(p.x - b.x) || 1; b.hitDone = false; }
          else if (b.move === 'slam') { wave(b.x + 30, 1, 3.6, 13, false); wave(b.x - 30, -1, 3.6, 13, false); G.quake = Math.max(G.quake, 12); emit('boom'); }
          else if (b.move === 'dpad') { press('up'); addPillar(p.x, TELL, 150); addPillar(p.x - 90, TELL + 14, 84); addPillar(p.x + 90, TELL + 14, 84); }
          else if (b.move === 'mash') m.cursor = { x: p.x < 320 ? W + 30 : -30, t: TELL + 20, left: 3 };
          else { press('B'); volley(b, 5, 3.3); }
        }
      } else {
        b.vx = b.dir * 6.5; physics(b);
        if (!b.hitDone && Math.abs(p.x - b.x) < 36 && Math.abs(p.y - b.y) < 46 && hurtPlayer(14, b.x)) b.hitDone = true;
        if (--b.t <= 0) { b.state = 'rest'; b.t = 8; b.vx = 0; }
      }
    }

    // ---------- 5막: 강제 종료 버튼 ----------
    function act5(b) {
      const m = G.gx, p = G.player;
      b.vx = 0; b.vy = 0;
      if (m.hitCd > 0) m.hitCd--;
      m.erode = Math.min(1, m.erode + 1 / 2400);
      if (m.exit === 'climb') {
        if (m.t === 200) { m.noFloor = true; banner('바닥이 지워진다! 발판을 타고 올라가', '#ff6b8a'); G.quake = Math.max(G.quake, 16); }
        const plats = [];
        EXIT_PLATS.forEach((plat, i) => {
          const c = m.crumbs[i], [x, y, w] = plat;
          if (c.gone > 0) { if (--c.gone === 0) c.stand = 0; return; }
          if (p.onGround && Math.abs(p.y - y) < 1 && p.x + p.w / 2 > x && p.x - p.w / 2 < x + w) { if (++c.stand > 75) { c.gone = 150; emit('boom'); return; } }
          else if (c.stand > 0) c.stand--;
          plats.push(plat);
        });
        G.layout.plats = plats;
        if (m.noFloor && p.y > GROUND + 24) {
          p.invuln = 0; hurtPlayer(8, p.x);
          const safe = plats.slice().sort((a, c) => c[1] - a[1] || Math.abs(a[0] - p.x) - Math.abs(c[0] - p.x))[0] || EXIT_PLATS[0];
          p.x = safe[0] + safe[2] / 2; p.y = safe[1]; p.vx = 0; p.vy = 0; p.plunge = false; p.invuln = 70;
        }
        if (m.t % 70 === 40) G.zones.push({ x: clamp(p.x + (rng() - 0.5) * 200, 30, W - 30), y: GROUND, w: 54, h: 300, t: 52, t0: 52, dmg: 10 });
        if (!m.cursor && m.t % 240 === 130) m.cursor = { x: p.x < 320 ? W + 30 : -30, t: TELL + 30, left: 2 };   // 발판 위로도 커서 연타
      } else if (m.exit === 'face') m.faceT++;
    }
    function breakButton(b) {
      const m = G.gx;
      m.exit = 'face'; m.faceT = 0; m.noFloor = false; m.cursor = null; m.pillars = []; G.zones = []; G.shots = [];
      G.layout.plats = [];
      Object.assign(b, { x: 320, y: 290, w: 260, h: 210 });
      const p = G.player; p.x = clamp(p.x, 60, W - 60); p.invuln = 9999; if (p.y > GROUND) { p.y = GROUND; p.vy = 0; }
      fx({ type: 'flash', t: 30, life: 30, color: '#ffffff' });
      banner('화면에 금이 갔다!', '#fff');
      G.quake = 30; emit('bossdown', { x: 320, y: 100, kind: 'gamer' });
    }
    function lastHit() {
      const m = G.gx;
      m.exit = 'outro'; m.outro = 0;
      const p = G.player; p.attack = null; p.cast = null;
      fx({ type: 'flash', t: 40, life: 40, color: '#ffffff' });
      G.quake = 30; emit('super', { x: 320, y: 160 });
    }

    const acts = [act1, act2, act3, act4, act5];

    function update(b) {
      if (!G.gx) init(b);
      const m = G.gx;
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      if (b.state === 'down') { b.t--; return; }
      if (m.intro < INTRO || m.trans > 0 || m.exit === 'outro') return;
      if (m.act < 4 && b.hp <= floorHp(b, m.act)) { change(b, m.act + 1); return; }
      if (b.stun > 0 && m.act !== 1) { b.stun--; b.vx *= 0.85; physics(b); return; }
      acts[m.act](b);
    }

    // 0보다 크면 그만큼 체력을 깎음, 0은 이 보스의 규칙이 대신 처리함
    function takeHit(b, dmg) {
      if (!G.gx) init(b);
      const m = G.gx;
      if (m.done) return dmg;
      if (m.intro < INTRO || m.trans > 0 || m.frozen) return 0;
      if (m.act === 4) {
        if (G.hitSrc === 'echo') return 0;   // 남은 불길은 버튼 타수로 세지 않음
        if (m.exit === 'climb' && m.hitCd <= 0) {
          m.hitCd = 9; m.hits++; b.flash = 8;
          num(320 + (rng() - 0.5) * 100, 108, m.hits + ' / ' + BUTTON_HITS, '#fff', 30);
          if (m.hits >= BUTTON_HITS) breakButton(b);
        } else if (m.exit === 'face' && m.faceT > 70) lastHit();
        return 0;
      }
      m.dmgSince += dmg;
      if (m.act === 3 && m.extra > 0) {
        const used = Math.min(m.extra, dmg);
        m.extra -= used; dmg -= used; b.flash = 8; b.hurt = 14;
        num(b.x, b.y - b.h * b.scale - 6, String(Math.round(used)), '#ff9db5', 34);
        if (dmg <= 0) return 0;
      }
      return Math.max(0, Math.min(dmg, b.hp - floorHp(b, m.act)));
    }

    // 지금 라그의 평소 진행을 멈춰야 하는가 (등장 · 일시정지 · 카트리지 교체 · 마무리)
    function locked() {
      const m = G.gx;
      return !!m && !!boss() && (m.intro < INTRO || m.trans > 0 || m.frozen || m.exit === 'outro');
    }
    function lockedStep(input) {
      const m = G.gx, b = boss();
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      if (m.pressT > 0) m.pressT--;
      if (m.frozen) { pauseStep(b, input); return; }
      updatePlayer(NO_INPUT);
      if (m.intro < INTRO) {
        m.intro++;
        if (m.intro === 30) say(b, '…어? 새 캐릭터가 들어왔네.', '#cfe9ff', 60);
        if (m.intro === 80) press('power');
        if (m.intro === INTRO - 40) { b.forcePose = null; G.player.x = 120; b.x = 500; }
        if (m.intro === INTRO) { setAct(b, 0); say(b, '내 게임에 온 걸 환영해, 캐릭터.', '#cfe9ff', 120); }
      } else if (m.trans > 0) {
        if (--m.trans === TRANS / 2) { const i = m.next; setAct(b, i); }
      } else {
        m.outro++;
        if (m.outro === 200) { G.quake = 30; emit('boom'); }
        if (m.outro >= OUTRO) { m.done = true; m.exit = null; G.layout = stage(); G.player.invuln = 90; b.forceHide = false; damageFoe(b, b.hp + 99999, 1, 0); }
      }
    }

    // 평소 진행 중의 판 규칙
    function tick() {
      const m = G.gx, b = boss();
      if (!m) return;
      if (!b) { m.pillars = []; m.cursor = null; m.bombs = []; m.noFloor = false; m.frozen = false; m.lowres = 0; m.stolen = null; return; }
      m.t++;
      if (m.pressT > 0) m.pressT--;
      updatePillars(); updateCursor(); updateBombs();
    }

    // 테스트창: 원하는 막부터
    function jump(i) {
      const b = boss();
      if (!b) return;
      if (!G.gx) init(b);
      const m = G.gx;
      m.intro = INTRO; m.trans = 0; m.t = 0; m.done = false;
      b.hp = i === 0 ? b.max : Math.round(b.max * ACTS[i].from);
      b.p2 = i >= 3;
      m.smashed = i > 3;
      setAct(b, i);
    }

    return { update, takeHit, tick, locked, lockedStep, jump };
  }

  create.ACTS = ACTS;
  Object.assign(create, { W, CELL_W, CELL_H, INTRO, TRANS, OUTRO, TELL, PAUSE, REVEAL, BUTTON_HITS });
  if (typeof module !== 'undefined') module.exports = create;
  else root.GAMER = create;
})(this);
