/* 마술사 보스전의 그림: 극장·무대 뒤·망토 안, 실크햇 통로, 공연 도구, 조수와 관객, 마지막 무대.
   view.js가 under(무대 위) → over(캐릭터 위) → screen(화면 좌표) → top(HUD까지 덮음) 순서로 부릅니다. 무대 폭은 화면 폭(640)과 같습니다. */
(function () {
  'use strict';
  const MG = window.MAGICIAN;
  const find = (G) => G.foes.find((f) => f.kind === 'magician' && (f.hp > 0 || f.state === 'down'));
  const PI = Math.PI, TAU = Math.PI * 2;
  const actId = (m) => MG.ACTS[m.act].id;
  const on = (m) => m.intro >= MG.INTRO;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const COL = MG.COLORS, INK = '#24123c', GOLD = '#ffd45e';

  // ---------- 그리기 도구 ----------
  function sprite(ctx, V, name, x, y, o) {   // 발 위치 (x,y)
    const i = V.img('foes/' + name);
    o = o || {};
    if (!V.ready(i)) return;
    const s = o.s || 1, w = i.width * s * (o.sx || 1), h = i.height * s * (o.sy || 1);
    ctx.save(); ctx.translate(Math.round(x), Math.round(y));
    if (o.rot) { ctx.translate(0, -h / 2); ctx.rotate(o.rot); ctx.translate(0, h / 2); }
    ctx.scale(o.dir || 1, 1);
    if (o.alpha !== undefined) ctx.globalAlpha = o.alpha;
    if (o.filter) ctx.filter = o.filter;
    ctx.drawImage(i, -w / 2, -h, w, h);
    ctx.restore();
  }
  function ragShape(ctx, G, V, x, y, facing, o) {   // 라그의 모습(그림자·거울·상상)
    const p = G.player, id = p.hammers[p.active], skin = window.SKINS.pick(id), sheet = skin ? skin.image : V.img('rag/' + id);
    if (!V.ready(sheet)) return;
    const l = skin ? skin.layout : { cols: 5, rows: 6, width: 100, height: 88, footX: 47, footY: 77 };
    const a = p.attack, fr = o.frame !== undefined ? o.frame : a ? a.def.frames[a.t < a.def.wind ? 0 : 1] : Math.abs(p.vx) > 0.6 ? 1 + Math.floor(G.frame / 5) % 5 : 0;
    const cell = l.frames && l.frames[fr] !== undefined ? l.frames[fr] : fr;
    const cw = sheet.naturalWidth / l.cols, ch = sheet.naturalHeight / l.rows, s = o.s || 1;
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(facing * s, s * (o.sy || 1));
    ctx.globalAlpha = o.alpha === undefined ? 1 : o.alpha; ctx.filter = o.filter || 'none';
    ctx.drawImage(sheet, (cell % l.cols) * cw, Math.floor(cell / l.cols) * ch, cw, ch, -l.footX, -l.footY, l.width, l.height);
    ctx.restore();
  }
  function disc(ctx, x, y, r, fill, stroke) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); } }
  function oval(ctx, x, y, rx, ry, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); }
  function line(ctx, x0, y0, x1, y1, w, color) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
  function glove(ctx, x, y, r, glow) {   // 흰 장갑 손
    if (glow) disc(ctx, x, y, r + 7 + (glow % 8 < 4 ? 2 : 0), 'rgba(255,228,92,0.35)');
    disc(ctx, x, y, r, '#fbfbff', INK);
    for (let i = -1; i <= 1; i++) disc(ctx, x + i * r * 0.55, y - r * 0.8, r * 0.34, '#fbfbff', INK);
    disc(ctx, x, y + 1, r * 0.8, '#fbfbff');
  }
  function ground(x0, x1, color, ctx) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse((x0 + x1) / 2, window.DATA.GROUND - 1, Math.max(4, (x1 - x0) / 2), 5, 0, 0, TAU); ctx.fill(); }
  const shadowAt = (ctx, x, r, a) => ground(x - r, x + r, 'rgba(10,4,24,' + (a || 0.45) + ')', ctx);
  function warn(ctx, x, w, frame) {   // 바닥 예고
    ctx.strokeStyle = frame % 10 < 5 ? '#ffe45c' : '#ff6b8a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, window.DATA.GROUND - 2, w / 2, 7, 0, 0, TAU); ctx.stroke();
  }

  // ---------- 실크햇 ----------
  function silkHat(ctx, V, x, y, o) {   // (x,y)는 모자의 가운데
    o = o || {};
    const i = V.img('foes/mgp-hat'), s = o.s || 1;
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(o.rot || 0); ctx.scale(s * (o.sx || 1), s * (o.sy || 1));
    if (V.ready(i)) ctx.drawImage(i, -21, -22, 42, 44);
    else { ctx.fillStyle = INK; ctx.fillRect(-16, -18, 32, 34); ctx.fillRect(-22, -20, 44, 6); }
    if (o.band) { ctx.fillStyle = o.band; ctx.fillRect(-14, 6, 28, 6); disc(ctx, 0, 9, 5, o.band, INK); }
    ctx.restore();
  }
  function portalHat(ctx, G, V, h) {
    const rot = h.dir === 'up' ? 0 : h.dir === 'down' ? PI : h.dir === 'left' ? -PI / 2 : PI / 2;
    const x = h.x + (h.dir === 'left' ? -12 : h.dir === 'right' ? 12 : 0), y = h.y + (h.dir === 'up' ? -16 : h.dir === 'down' ? 16 : 0);
    const sq = h.squash / 18, bu = h.bulge / 18;
    if (h.glow > 0 || G.frame % 40 < 20) disc(ctx, x, y, 26 + (h.glow > 0 ? 6 : 0), h.pair ? 'rgba(79,195,255,' + (h.glow > 0 ? 0.35 : 0.13) + ')' : 'rgba(255,90,110,' + (h.glow > 0 ? 0.35 : 0.13) + ')');
    silkHat(ctx, V, x, y, { rot, band: COL[h.pair], sx: 1 + sq * 0.35 + bu * 0.25, sy: 1 - sq * 0.3 + bu * 0.3 });
    // 모자 입
    const mx = h.x + (h.dir === 'left' ? -28 : h.dir === 'right' ? 28 : 0), my = h.y + (h.dir === 'up' ? -32 : h.dir === 'down' ? 32 : 0);
    ctx.strokeStyle = COL[h.pair]; ctx.lineWidth = 2; ctx.beginPath();
    ctx.ellipse(mx, my, h.dir === 'up' || h.dir === 'down' ? 18 : 6, h.dir === 'up' || h.dir === 'down' ? 6 : 18, 0, 0, TAU); ctx.stroke();
  }
  function bossHat(ctx, G, V, m, b) {   // 머리 위의 작은 실크햇
    if (m.hidden || !m.hatOn || b.state === 'down') return;
    const h = b.h * b.scale;
    if (m.hatAir > 0) {   // 몸은 맞고 모자만 공중에 남음
      const at = m.hatAirAt || { x: b.x, y: b.y - h };
      silkHat(ctx, V, at.x, at.y - 10 - Math.sin((1 - m.hatAir / 50) * PI) * 26, { s: 0.62, rot: (50 - m.hatAir) * 0.25 });
      return;
    }
    if (b.forcePose === 'flat' || b.forcePose === 'down') { silkHat(ctx, V, b.x + 34, b.y - 12, { s: 0.6, rot: 1.3 }); return; }
    ctx.save(); ctx.translate(b.x, b.y);
    if (b.rot) { ctx.translate(0, -h / 2); ctx.rotate(b.rot); ctx.translate(0, h / 2); }
    silkHat(ctx, V, b.dir * -6, -h - 4 - (m.jolt > 0 ? m.jolt / 3 : 0), { s: 0.6, rot: -b.dir * 0.12 });
    ctx.restore();
  }

  // ---------- 배경 ----------
  function platforms(ctx, G, theme) {
    for (const [x, y, w] of G.layout.plats) {
      if (theme === 'void') { oval(ctx, x + w / 2, y + 6, w / 2 + 4, 9, 'rgba(150,120,210,0.5)'); ctx.fillStyle = '#e9ddff'; ctx.fillRect(x, y, w, 3); continue; }
      ctx.fillStyle = theme === 'back' ? '#3a2c22' : '#4a1526'; ctx.fillRect(x, y, w, 11);
      ctx.fillStyle = theme === 'back' ? '#c9a56b' : GOLD; ctx.fillRect(x, y, w, 3);
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, 11);
      line(ctx, x + 10, y, x + 10, -30, 1, 'rgba(220,200,160,0.35)'); line(ctx, x + w - 10, y, x + w - 10, -30, 1, 'rgba(220,200,160,0.35)');
    }
  }
  function floor(ctx, G, V, theme) {
    const g = window.DATA.GROUND;
    ctx.fillStyle = theme === 'void' ? '#140a28' : theme === 'back' ? '#2c2019' : '#5a3322'; ctx.fillRect(-10, g, V.W + 20, V.H - g + 20);
    ctx.fillStyle = theme === 'void' ? '#8f78c8' : GOLD; ctx.fillRect(-10, g, V.W + 20, 3);
    ctx.fillStyle = 'rgba(20,8,20,0.35)';
    for (let x = 0; x < V.W; x += 56) ctx.fillRect(x, g + 3, 2, V.H - g);
  }
  function backdrop(ctx, G, V, m) {
    const g = window.DATA.GROUND, theme = m.theme;
    if (theme === 'void') {
      const gr = ctx.createLinearGradient(0, 0, 0, g);
      gr.addColorStop(0, '#160a30'); gr.addColorStop(1, '#3a1350');
      ctx.fillStyle = gr; ctx.fillRect(-10, -40, V.W + 20, g + 40);
      for (let i = 0; i < 46; i++) { const x = (i * 97 + G.frame * (0.2 + (i % 3) * 0.15)) % (V.W + 40) - 20, y = (i * 53) % g; ctx.fillStyle = i % 5 ? 'rgba(230,215,255,0.5)' : GOLD; ctx.fillRect(x, y + Math.sin((G.frame + i * 20) / 40) * 6, 2, 2); }
      // 망토 안을 떠도는 사라졌던 것들
      for (let i = 0; i < 9; i++) {
        const x = (i * 83 + G.frame * (0.5 + (i % 3) * 0.2)) % (V.W + 80) - 40, y = 40 + (i * 71) % (g - 90) + Math.sin((G.frame + i * 33) / 36) * 10;
        ctx.save(); ctx.globalAlpha = 0.45;
        if (i % 3 === 0) { ctx.fillStyle = '#6a4a8a'; ctx.fillRect(x - 16, y - 2, 32, 5); ctx.fillRect(x - 13, y + 3, 4, 14); ctx.fillRect(x + 9, y + 3, 4, 14); ctx.fillRect(x - 16, y - 16, 4, 16); }
        else if (i % 3 === 1) sprite(ctx, V, 'mgp-watch', x, y, { s: 0.6, rot: G.frame / 50 + i, alpha: 0.5 });
        else sprite(ctx, V, 'mgh-bunny', x, y, { s: 0.55, rot: Math.sin(G.frame / 60 + i), alpha: 0.4 });
        ctx.restore();
      }
    } else {
      const bg = V.img(theme === 'back' ? 'bg/backstage' : 'bg/theater');
      if (V.ready(bg)) ctx.drawImage(bg, 0, 0, V.W, g);
      else { ctx.fillStyle = theme === 'back' ? '#241a14' : '#4a1020'; ctx.fillRect(-10, -40, V.W + 20, g + 40); }
      ctx.fillStyle = theme === 'back' ? '#241a14' : '#2c0a16'; ctx.fillRect(-10, -40, V.W + 20, 40);
      ctx.fillStyle = 'rgba(16,6,24,0.22)'; ctx.fillRect(0, 0, V.W, g);   // 캐릭터가 또렷하게
    }
    floor(ctx, G, V, theme);
    platforms(ctx, G, theme);
  }
  // 1페이즈: 공연마다 관객 반응. 객석의 작은 추랑이 머리.
  function audience(ctx, G, V, m, b) {
    if (m.theme !== 'theater' || b.p2 && !(m.data && m.data.leave)) return;
    const g = window.DATA.GROUND, leave = m.data.leave || 0;
    for (let i = 0; i < 17; i++) {
      if (leave > 0 && i * 17 % 17 * 20 + (i * 7 % 17) * 18 < leave) continue;
      const x = 22 + i * 37, y = g + 30 + (i % 2) * 7 + (m.jolt > 0 || m.hatAir > 0 ? -Math.abs(Math.sin(G.frame / 3 + i)) * 4 : Math.sin(G.frame / 40 + i) * 1.5);
      oval(ctx, x, y, 14, 12, '#1a0b1e'); line(ctx, x - 9, y - 8, x - 14, y - 17, 3, '#1a0b1e'); line(ctx, x + 9, y - 8, x + 14, y - 17, 3, '#1a0b1e');
    }
  }

  // ---------- 무대 위 물건 ----------
  function coin(ctx, V, x, y, r, angle) {
    const i = V.img('foes/mgp-coin');
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle || 0);
    if (V.ready(i)) ctx.drawImage(i, -r, -r, r * 2, r * 2);
    else disc(ctx, 0, 0, r, '#e9b83f', INK);
    ctx.restore();
  }
  function cardBack(ctx, V, x, y, rot, s) {
    const i = V.img('foes/mgp-card');
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(s || 1, s || 1);
    if (V.ready(i)) ctx.drawImage(i, -10, -15, 20, 31);
    else { ctx.fillStyle = '#b3253a'; ctx.fillRect(-9, -13, 18, 26); }
    ctx.restore();
  }
  function cardFace(ctx, V, x, y, face, w) {
    const h = w * 1.4;
    ctx.fillStyle = '#fff8e8'; ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(x - w / 2, y - h / 2, w, h);
    const s = w / 62;
    if (face === 'coin') coin(ctx, V, x, y, w * 0.32);
    else if (face === 'coins') for (let i = 0; i < 4; i++) coin(ctx, V, x + (i % 2 ? 1 : -1) * w * 0.18, y + (i < 2 ? -1 : 1) * h * 0.18, w * 0.16);
    else if (face === 'rabbit') sprite(ctx, V, 'mgh-bunny', x, y + h * 0.34, { s: s * 0.85 });
    else if (face === 'hat') silkHat(ctx, V, x, y, { s: s * 1.05 });
    else if (face === 'hammer') sprite(ctx, V, 'mgh-fanbig', x, y + h * 0.34, { s: s * 0.8 });
    else sprite(ctx, V, 'magician-normal', x, y + h * 0.32, { s: s * 0.8 });
  }
  function hammerHead(ctx, x, y, rot, s) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(s || 1, s || 1);
    ctx.fillStyle = INK; ctx.fillRect(-26, -18, 52, 36);
    ctx.fillStyle = '#d8414f'; ctx.fillRect(-23, -15, 46, 30);
    ctx.fillStyle = GOLD; ctx.fillRect(-23, -15, 7, 30); ctx.fillRect(16, -15, 7, 30);
    ctx.restore();
  }
  function bigDove(ctx, V, G, bd) {
    const up = bd.flap >= 40 ? 1 : 0, tilt = bd.tilt * 0.09;
    ctx.save(); ctx.translate(bd.x, bd.y); ctx.rotate(tilt);
    for (const s of [-1, 1]) {
      ctx.save(); ctx.translate(s * 34, -6); ctx.rotate(s * (up ? -0.55 + Math.sin(G.frame * 0.5) * 0.2 : 0.12 + Math.sin(G.frame / 8) * 0.1));
      ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(0, -12); ctx.quadraticCurveTo(s * 60, -44, s * 100, -8); ctx.quadraticCurveTo(s * 62, 30, 0, 18); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d8d4ee'; ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(s * 58, -38, s * 94, -8); ctx.quadraticCurveTo(s * 60, 24, 0, 14); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 4; i++) oval(ctx, s * (28 + i * 17), 12 - i * 5, 10, 7, '#c3bee0');
      ctx.restore();
    }
    ctx.restore();
    for (let i = 0; i < 16; i++) {   // 작은 비둘기들이 모여 만든 몸
      const a = i * 2.39, r = 8 + (i % 4) * 9;
      sprite(ctx, V, i % 2 ? 'mgp-dove1' : 'mgp-dove2', bd.x + Math.cos(a + G.frame / 30) * r, bd.y + 24 + Math.sin(a * 1.7 + G.frame / 24) * r * 0.7, { s: 0.7, dir: i % 3 ? 1 : -1 });
    }
    sprite(ctx, V, 'mgp-dove1', bd.x, bd.y + 10, { s: 1.7, rot: tilt });
  }

  function obj(ctx, G, V, o) {
    const g = window.DATA.GROUND, f = G.frame;
    switch (o.k) {
      case 'coin':
        if (o.phase === 'mark') { shadowAt(ctx, o.x, o.r * (0.4 + 0.8 * Math.min(1, o.t / o.wait))); warn(ctx, o.x, o.r * 2.2, f); return; }
        if (o.phase === 'fall' || o.phase === 'fall2') { shadowAt(ctx, o.x, o.r * 1.1); line(ctx, o.x - 14, o.y - o.r - 34, o.x - 14, o.y - o.r, 2, 'rgba(255,230,150,0.6)'); line(ctx, o.x + 14, o.y - o.r - 46, o.x + 14, o.y - o.r, 2, 'rgba(255,230,150,0.6)'); }
        coin(ctx, V, o.x, o.y, o.r, o.angle);
        if (o.back) { ctx.strokeStyle = '#8be8a8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(o.x, o.y, o.r + 4, 0, TAU); ctx.stroke(); }
        return;
      case 'plank': {
        const t = o.t - o.delay; if (t < 0) return;
        const up = Math.sin(clamp(t / 22, 0, 1) * PI) * 18;
        ctx.save(); ctx.translate(o.x, g - up); ctx.rotate(Math.sin(t / 3) * 0.25 * (1 - t / 40));
        ctx.fillStyle = '#8a5a3c'; ctx.fillRect(-15, -3, 30, 8); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(-15, -3, 30, 8);
        ctx.restore(); return;
      }
      case 'rabbit': {
        if (o.hidden || (o.delay && o.t < o.delay)) { if (o.delay && o.t < o.delay) { const ex = o.x < 320 ? 22 : 618; warn(ctx, ex, 40, f); } return; }
        const name = o.pose === 'sit' ? 'mgh-bunny' : o.pose === 'squash' ? 'mgh-squash' : 'mgh-leap';
        shadowAt(ctx, o.x, 24);
        sprite(ctx, V, name, o.x, o.y + 2, { s: 1.12, dir: o.vx < 0 ? -1 : 1, rot: o.sideways ? (o.vx < 0 ? -0.9 : 0.9) : 0 });
        if (o.sideways) for (let i = 0; i < 3; i++) line(ctx, o.x - Math.sign(o.vx) * (30 + i * 14), o.y - 46 + i * 16, o.x - Math.sign(o.vx) * (70 + i * 14), o.y - 46 + i * 16, 3, 'rgba(255,255,255,0.7)');
        return;
      }
      case 'card': cardBack(ctx, V, o.x, o.y, o.spin, 1); return;
      case 'flick': if (o.t < 16) disc(ctx, o.x, o.y, o.t * 2, null, '#ffe9a8'); return;
      case 'clone': sprite(ctx, V, 'magician-throw', o.x, o.y, { s: 1.15, dir: o.vx < 0 ? -1 : 1, alpha: o.t < o.delay ? 0.35 + 0.3 * (f % 8 < 4) : 0.8, filter: 'hue-rotate(150deg)' }); return;
      case 'bighammer': {
        const t = o.t, y = t < 30 ? -50 + t : t < 40 ? lerpY(-20, g - 24, (t - 30) / 10) : g - 24;
        if (t < 40) { shadowAt(ctx, o.x, 46); warn(ctx, o.x, 92, f); }
        ctx.globalAlpha = t > 54 ? (66 - t) / 12 : 1;
        line(ctx, o.x, y - 70, o.x, y - 14, 10, '#8a5a3c'); hammerHead(ctx, o.x, y, 0, 1.7); ctx.globalAlpha = 1; return;
      }
      case 'pophammer': {
        const x = o.cx === undefined ? o.x : o.cx, y = o.cy === undefined ? o.y : o.cy;
        line(ctx, o.x, o.y - (o.dy ? 0 : 0), x, y, 9, INK); line(ctx, o.x, o.y, x, y, 5, '#c98a4c');
        hammerHead(ctx, x, y, o.dy ? PI / 2 : 0, 1.15);
        if (o.t < 8) disc(ctx, x, y, 20 + o.t * 5, null, '#fff');
        return;
      }
      case 'dove': sprite(ctx, V, f % 16 < 8 ? 'mgp-dove1' : 'mgp-dove2', o.x, o.y + 14, { s: 0.62, dir: o.x < G.player.x ? 1 : -1 }); return;
      case 'phoenix': {
        const d = Math.sign(o.vx);
        for (let i = 6; i >= 0; i--) oval(ctx, o.x - d * i * 14, o.y + Math.sin((o.t - i * 2) / 3) * 4, 24 - i * 2.6, 15 - i * 1.6, ['#fff4b8', '#ffd45e', '#ffb347', '#ff8a3d', '#ff5a3d', '#e83a4a', '#b0244a'][i]);
        for (const s of [-1, 1]) { ctx.fillStyle = 'rgba(255,170,60,0.85)'; ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.quadraticCurveTo(o.x - d * 30, o.y + s * (34 + Math.sin(o.t / 2) * 8), o.x - d * 62, o.y + s * 18); ctx.lineTo(o.x - d * 20, o.y); ctx.fill(); }
        disc(ctx, o.x + d * 8, o.y - 3, 3, INK);
        return;
      }
      case 'cwave': {
        ctx.fillStyle = o.floor ? 'rgba(255,228,160,0.85)' : '#d8414f';
        ctx.beginPath(); ctx.moveTo(o.x - 24, g); ctx.quadraticCurveTo(o.x - 8, g - 46, o.x + Math.sign(o.vx) * 14, g - 30); ctx.quadraticCurveTo(o.x + 6, g - 14, o.x + 24, g); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); return;
      }
      case 'cres': {
        ctx.strokeStyle = o.mine ? '#8ef0ff' : '#ff8fd0'; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) { ctx.globalAlpha = 1 - i * 0.3; ctx.lineWidth = 7 - i * 2; ctx.beginPath(); ctx.arc(o.x - o.dir * i * 10, o.y, 20, o.dir > 0 ? -1.1 : PI - 1.1, o.dir > 0 ? 1.1 : PI + 1.1); ctx.stroke(); }
        ctx.globalAlpha = 1; return;
      }
      case 'shard': {
        ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.a);
        ctx.fillStyle = '#dff6ff'; ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(8, 9); ctx.lineTo(-9, 5); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#6fa8c8'; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore(); if (o.t < 30 && f % 8 < 4) disc(ctx, o.x, o.y, 16, null, '#fff'); return;
      }
      case 'chain':
        for (let i = 0; i < o.trail.length; i += 3) { const [x, y] = o.trail[i]; disc(ctx, x, y, 4, null, '#b8c4d8'); }
        disc(ctx, o.x, o.y, 10, '#8a94a8', INK); ctx.fillStyle = INK; ctx.fillRect(o.x - 2, o.y - 4, 4, 8); return;
      case 'floatcoin': shadowAt(ctx, o.x, 18, 0.3); coin(ctx, V, o.x, o.y, 22, o.t / 14); return;
      case 'floatplank': ctx.fillStyle = '#8a5a3c'; ctx.fillRect(o.x - 26, o.y - 5, 52, 12); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(o.x - 26, o.y - 5, 52, 12); return;
      case 'floatbox': ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.t / 30); ctx.fillStyle = '#6b3f86'; ctx.fillRect(-16, -16, 32, 32); ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.strokeRect(-16, -16, 32, 32); ctx.restore(); return;
      case 'fish': oval(ctx, o.x, o.y - 6, 14, 8, '#ffb347'); ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.moveTo(o.x - 12, o.y - 6); ctx.lineTo(o.x - 22, o.y - 14); ctx.lineTo(o.x - 22, o.y + 2); ctx.fill(); disc(ctx, o.x + 7, o.y - 8, 2, INK); return;
      case 'grab': {
        const rise = o.t < 24 ? 8 : 8 + Math.sin(clamp((o.t - 24) / 14, 0, 1) * PI) * 84;
        if (o.t < 24) warn(ctx, o.x, 36, f);
        oval(ctx, o.x, g - 2, 18, 6, '#12071f'); line(ctx, o.x, g, o.x, g - rise, 9, '#1c0e30'); disc(ctx, o.x, g - rise, 11, '#1c0e30');
        for (let i = -2; i <= 2; i++) line(ctx, o.x + i * 4, g - rise - 6, o.x + i * 7, g - rise - 18, 3, '#1c0e30');
        return;
      }
      case 'shswing': { ctx.globalAlpha = 1 - o.t / 14; ragShape(ctx, G, V, o.x, g, o.dir, { frame: 16, filter: 'brightness(0)', alpha: 0.7 }); ctx.strokeStyle = '#3a1c5a'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(o.x, g - 24, 46, o.dir > 0 ? -1.4 : PI - 1.4, o.dir > 0 ? 1 : PI + 1.4); ctx.stroke(); ctx.globalAlpha = 1; return; }
      case 'crackfx': { ctx.strokeStyle = 'rgba(255,240,200,' + (1 - o.t / 50) + ')'; ctx.lineWidth = 3; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(o.x + i * 4, g); ctx.lineTo(o.x + i * o.w / 9, g + 8 + (i & 1) * 8); ctx.lineTo(o.x + i * o.w / 6, g + 4); ctx.stroke(); } return; }
      case 'spill': silkHat(ctx, V, o.x, o.y - 70 - o.t, { rot: PI, s: 1.3, sy: 1 + Math.max(0, 10 - o.t) / 20 }); return;
      case 'devcoin': coin(ctx, V, o.x, o.y, 24, o.t / 4); return;
      case 'devrabbit': sprite(ctx, V, 'mgh-leap', o.x, o.y + 24, { rot: o.t / 4 }); return;
      case 'devcard': for (let i = 0; i < 3; i++) cardBack(ctx, V, o.x - i * 8, o.y + i * 5, o.t / 3 + i, 1.4); return;
      case 'hithit':   // 훔친 타격: '쾅' 파편
        ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.t / 8);
        ctx.fillStyle = '#ffe45c'; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 9 : 19; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#ff5a3d'; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore(); V.text('쾅', o.x, o.y + 4, 11, '#8a1c30', 'center'); return;
      case 'star': disc(ctx, o.x, o.y, 5, '#ffe45c'); disc(ctx, o.x, o.y, 10, 'rgba(255,228,92,0.3)'); return;
      case 'rain':
        if (o.t < o.wait) { shadowAt(ctx, o.x, 8 + 16 * o.t / o.wait); warn(ctx, o.x, 40, f); return; }
        shadowAt(ctx, o.x, 24);
        if (o.what === 'coin') coin(ctx, V, o.x, o.y, 22, o.t / 6);
        else if (o.what === 'card') cardBack(ctx, V, o.x, o.y, o.t / 5, 1.7);
        else { ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(Math.sin(o.t / 6) * 0.3); ctx.fillStyle = '#8a6a48'; ctx.fillRect(-16, -14, 32, 30); disc(ctx, 0, -16, 7, '#8a6a48', INK); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(-16, -14, 32, 30); ctx.restore(); }
        return;
      default:
    }
  }
  const lerpY = (a, b, k) => a + (b - a) * k;

  // ---------- 공연별 장치(캐릭터 뒤) ----------
  const behind = {
    hanky(ctx, G, V, m, b) {
      const P = [196, 448], g = window.DATA.GROUND, d = m.data;
      P.forEach((x, i) => {
        ctx.fillStyle = INK; ctx.fillRect(x - 9, g - 132, 18, 132); ctx.fillStyle = '#d9a64a'; ctx.fillRect(x - 6, g - 130, 12, 130);
        disc(ctx, x, g - 136, 9, GOLD, INK);
        const n = d.wraps ? d.wraps[i] : 0;
        for (let k = 0; k < n * 2; k++) line(ctx, x - 11, g - 40 - k * 11, x + 11, g - 46 - k * 11, 6, '#d8414f');
      });
      if (d.taut > 0) {
        const sag = d.bounce > 0 ? Math.sin(d.bounce / 14 * PI) * 16 : 0, y = g - 92;
        ctx.strokeStyle = INK; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(P[0], y); ctx.quadraticCurveTo(320, y + sag * 2 + 2, P[1], y); ctx.stroke();
        ctx.strokeStyle = d.taut < 60 && G.frame % 8 < 4 ? '#ff9db5' : '#d8414f'; ctx.lineWidth = 7; ctx.stroke();
      }
    },
    shadow(ctx, G, V, m, b) {
      const d = m.data, g = window.DATA.GROUND;
      if (d.lamp !== undefined) {
        ctx.fillStyle = 'rgba(255,240,180,0.13)'; ctx.beginPath(); ctx.moveTo(d.lamp - 12, 222); ctx.lineTo(d.lamp + 12, 222); ctx.lineTo(d.lamp + 90, g); ctx.lineTo(d.lamp - 90, g); ctx.fill();
        line(ctx, d.lamp, -30, d.lamp, 180, 2, '#8a8fa8');
        ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(d.lamp - 10, 178); ctx.lineTo(d.lamp + 10, 178); ctx.lineTo(d.lamp + 22, 212); ctx.lineTo(d.lamp - 22, 212); ctx.closePath(); ctx.fill();
        oval(ctx, d.lamp, 214, 20, 7, d.lampCool > 0 ? '#8a7f50' : '#fff2a8');
      }
      if (d.peel > 0) { ctx.save(); ctx.translate(b.x + b.dir * 30, g); ctx.scale(1, 0.15 + 0.85 * d.peel); ragShape(ctx, G, V, 0, 0, -b.dir, { frame: 0, filter: 'brightness(0)', alpha: 0.75 }); ctx.restore(); }
      const sh = d.sh;
      if (sh) {
        oval(ctx, sh.x, g - 1, 30, 8, 'rgba(8,2,18,0.85)');
        for (let i = 3; i > 0; i--) oval(ctx, sh.x, g - 28 * (sh.len || 1), 12 + i * 7, (18 + i * 9) * (sh.len || 1), 'rgba(176,108,255,' + (0.09 + 0.02 * Math.sin(G.frame / 6)) + ')');   // 보랏빛 테두리: 어두운 무대에서도 보이게
        ragShape(ctx, G, V, sh.x, g, -G.player.facing, { sy: sh.len || 1, filter: 'brightness(0)', alpha: sh.short ? 0.5 : 0.82 });
        disc(ctx, sh.x - 5, g - 30 * (sh.len || 1), 2.5, '#ff6b8a'); disc(ctx, sh.x + 6, g - 30 * (sh.len || 1), 2.5, '#ff6b8a');
        if (sh.short) warn(ctx, sh.x, 44, G.frame);
        if (d.wallT > 0) { ctx.save(); ctx.globalAlpha = Math.min(1, d.wallT / 14); ctx.fillStyle = '#12071f'; ctx.beginPath(); ctx.moveTo(d.wallX - 14, g); ctx.quadraticCurveTo(d.wallX - 18, g - 40, d.wallX - 6, g - 50); ctx.lineTo(d.wallX + 2, g - 40); ctx.lineTo(d.wallX + 10, g - 52); ctx.quadraticCurveTo(d.wallX + 18, g - 36, d.wallX + 14, g); ctx.fill(); ctx.restore(); }
      }
    },
    mirror(ctx, G, V, m, b) {
      const d = m.data, g = window.DATA.GROUND, p = G.player;
      if (!d.mirrors) return;
      for (let i = 0; i < d.mirrors.length; i++) {
        const q = d.mirrors[i], x = q.x, y = g - 138;
        ctx.fillStyle = INK; ctx.fillRect(x - 34, y - 6, 68, 144);
        ctx.fillStyle = GOLD; ctx.fillRect(x - 30, y - 3, 60, 141); disc(ctx, x, y - 6, 12, GOLD, INK);
        const gr = ctx.createLinearGradient(x - 26, y, x + 26, g);
        gr.addColorStop(0, q.cracks >= 2 ? '#241430' : '#bfe8f8'); gr.addColorStop(1, q.cracks >= 2 ? '#120a1c' : '#5b7fb8');
        ctx.fillStyle = gr; ctx.fillRect(x - 26, y + 2, 52, 130);
        ctx.save(); ctx.beginPath(); ctx.rect(x - 26, y + 2, 52, 130); ctx.clip();
        if (q.cracks < 2) {
          if (m.mirrorRag) ragShape(ctx, G, V, x + clamp((320 - p.x) * 0.06, -16, 16), p.y - 4, -p.facing, { alpha: 0.55 });
          if (d.in === i) sprite(ctx, V, 'magician-' + (b.forcePose || 'normal'), x, g - 4, { s: 1.1, dir: b.dir, alpha: 0.92 });
          line(ctx, x - 20, y + 60, x + 6, y + 8, 3, 'rgba(255,255,255,0.45)');
        }
        if (q.cracks > 0) for (let k = 0; k < 6 + q.cracks * 3; k++) line(ctx, x, y + 64, x + Math.cos(k * 1.3) * 40, y + 64 + Math.sin(k * 1.3) * 80, 1.5, '#fff');
        ctx.restore();
      }
      if (m.mirrorRag) ragShape(ctx, G, V, V.W - p.x, p.y, -p.facing, { alpha: 0.5, filter: 'brightness(1.3) hue-rotate(150deg)' });
    },
    tank(ctx, G, V, m, b) {
      const d = m.data, g = window.DATA.GROUND, T = { x: 486, y: 118, w: 136 }, h = g - T.y;
      if (!d.burst) {
        ctx.fillStyle = 'rgba(160,220,255,0.18)'; ctx.fillRect(T.x, T.y, T.w, h);
        const wh = h * d.level, wy = g - wh;
        ctx.fillStyle = 'rgba(60,150,230,0.5)'; ctx.fillRect(T.x, wy, T.w, wh);
        for (let x = T.x; x < T.x + T.w; x += 17) oval(ctx, x + 8, wy + Math.sin((G.frame + x) / 9) * 2, 9, 3, 'rgba(200,235,255,0.8)');
        sprite(ctx, V, 'magician-' + (b.forcePose || 'cling'), b.x, b.y, { s: 1.15, dir: b.dir });
        for (let i = 0; i < 6; i++) disc(ctx, T.x + 20 + i * 21, g - ((G.frame * (1 + i % 3) + i * 40) % (wh + 1)), 2 + i % 2, null, 'rgba(230,245,255,0.8)');
      }
    },
    hypno(ctx, G, V, m, b) {
      const d = m.data, g = window.DATA.GROUND, f = d.fan;
      if (d.spot !== null && d.spot !== undefined) { ctx.fillStyle = 'rgba(255,240,170,0.24)'; ctx.beginPath(); ctx.moveTo(320, -30); ctx.lineTo(d.spot - 52, g + 30); ctx.lineTo(d.spot + 52, g + 30); ctx.fill(); }
      if (!f) return;
      if (f.lv >= 3) ragShape(ctx, G, V, f.x, f.y + 4, f.dir || 1, { s: 2.6, alpha: 0.22 + 0.08 * Math.sin(G.frame / 7), filter: 'brightness(1.6) sepia(1) saturate(3)', frame: f.state === 'slam' || f.state === 'leap' ? 19 : 0 });
      if (m.state === 'hypnotize' && f.state === 'sit') { ctx.fillStyle = INK; ctx.fillRect(f.x - 20, g - 14, 40, 6); ctx.fillRect(f.x - 17, g - 8, 4, 8); ctx.fillRect(f.x + 13, g - 8, 4, 8); }
    },
    doves(ctx, G, V, m, b) {
      const d = m.data;
      if (d.dive !== null && d.dive !== undefined && d.bird) warn(ctx, d.dive, 80, G.frame);
      if (d.bird) { shadowAt(ctx, d.bird.x, 60, 0.35); bigDove(ctx, V, G, d.bird); }
    },
  };

  // ---------- 공연별 장치(캐릭터 앞) ----------
  const front = {
    hats(ctx, G, V, m, b) {
      const d = m.data, p = G.player;
      if (d.coinAt) { coin(ctx, V, d.coinAt.x - p.facing * 14, d.coinAt.y, 7 + (m.state === 'reach' ? 2 : 0), G.frame / 10); glove(ctx, d.coinAt.x - p.facing * 26, d.coinAt.y + 3, 6); }
      if (d.bulge > 0) { const r = d.bulge * 0.9; coin(ctx, V, b.x - b.dir * 30, b.y - 34, r, 0.2); ctx.fillStyle = 'rgba(150,20,45,0.75)'; ctx.beginPath(); ctx.ellipse(b.x - b.dir * 30, b.y - 34, r + 4, r + 6, 0, 0, TAU); ctx.fill(); }
      if (m.state === 'pull') { const k = d.pull || 0; silkHat(ctx, V, b.x + b.dir * 34, b.y - 16, { s: 1.15, sx: 1 + Math.sin(G.frame * 0.9) * 0.06 * k, sy: 1 + 0.25 * k }); if (k > 0.55) sprite(ctx, V, 'mgh-bunny', b.x + b.dir * 34, b.y - 16 - 24 * (k - 0.55) * 3 + 20, { s: 0.7, sy: 0.6 + k * 0.4 }); glove(ctx, b.x + b.dir * 26, b.y - 40 - k * 18, 7); }
    },
    wand(ctx, G, V, m, b) {
      const d = m.data;
      if (d.spot) warn(ctx, d.spot, 90, G.frame);
      const w = d.wand;
      if (!w) return;
      const y1 = w.y1 === undefined ? w.y : w.y1;
      line(ctx, w.x0, w.y, w.x1, y1, 10, INK); line(ctx, w.x0, w.y, w.x1, y1, 6, '#1c1c24');
      for (const [x, y] of [[w.x0, w.y], [w.x1, y1]]) disc(ctx, x, y, 6, '#fbfbff', INK);
      if (w.blur) { ctx.globalAlpha = 0.35; line(ctx, w.x0, w.y - 8, w.x1, w.y + 8, 6, '#fff'); line(ctx, w.x0, w.y + 8, w.x1, w.y - 8, 6, '#fff'); ctx.globalAlpha = 1; }
      if (w.glow) disc(ctx, w.x1, y1, 13, 'rgba(255,228,92,0.6)');
      if (w.stuck) { for (const x of [8, V.W - 8]) disc(ctx, x, w.y, 12 + (G.frame % 8 < 4 ? 3 : 0), null, '#fff'); warn(ctx, d.cx, 70, G.frame); ctx.strokeStyle = '#ffe45c'; ctx.lineWidth = 2; ctx.strokeRect(d.cx - 35, w.y - 17, 70, 34); }
    },
    hanky(ctx, G, V, m, b) {
      const c = m.data.cloth, g = window.DATA.GROUND;
      if (!c) return;
      const cloth = (pts, w) => { ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for (const [col, lw] of [[INK, w + 4], ['#d8414f', w], ['#ff9db5', w * 0.3]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.stroke(); } };
      if (c.kind === 'pile') {
        const pts = [[c.x, b.y - 30]];
        for (let i = 1; i < Math.min(40, c.len / 12); i++) pts.push([c.x + c.dir * (i % 9) * 11 - c.dir * 20, g - 5 - Math.floor(i / 9) * 8 - (i % 2) * 4]);
        cloth(pts, 8);
      } else if (c.kind === 'up') cloth([[c.x, b.y - 34], [c.x - c.dir * 20, b.y - 110], [c.x - c.dir * 70, b.y - 130 + Math.sin(G.frame / 3) * 8]], 10);
      else if (c.kind === 'back') cloth([[c.x, b.y - 34], [c.x - c.dir * 40, c.y + 8], [c.x - c.dir * 90, c.y - 4 + Math.sin(G.frame / 3) * 10]], 9);
      else {
        const x0 = c.x, x1 = c.x1, pts = [];
        for (let i = 0; i <= 12; i++) { const q = i / 12; pts.push([x0 + (x1 - x0) * q, c.y + Math.sin(q * 9 + G.frame / 3) * 6 * (1 - q)]); }
        cloth(pts, 9);
        if (c.wrapAt !== null && c.wrapAt !== undefined) for (let k = -1; k <= 1; k++) cloth([[c.wrapAt - 13, c.y + k * 8 + 4], [c.wrapAt + 13, c.y + k * 8 - 4]], 5);
      }
    },
    cards(ctx, G, V, m, b) {
      const d = m.data, g = window.DATA.GROUND;
      if (d.fall) for (let i = 0; i < 22; i++) { const t = d.fall - i * 2; if (t > 0) cardBack(ctx, V, b.x + b.dir * 22 + Math.sin(i * 2.4) * 14, Math.min(g - 4, b.y - 66 + t * 3.4), t / 5 + i, 0.9); }
      if (d.ring) for (const c of d.ring) { cardBack(ctx, V, c.x, c.y, Math.sin(c.a) * 0.25, 1.35); }
      if (d.show) { const t = m.len - m.st, y = b.y - 110; cardFace(ctx, V, b.x + b.dir * 8, y + Math.max(0, 12 - t), d.show.face, 62); glove(ctx, b.x + b.dir * 8, y + 52, 8); if (d.sleeve) cardBack(ctx, V, b.x - b.dir * 26, b.y - 34, 0.6 * b.dir, 1); if (d.spark) for (let i = 0; i < 4; i++) line(ctx, b.x - b.dir * 26 - 8, b.y - 40 + i * 4, b.x - b.dir * 26 + 8, b.y - 48 + i * 4, 2, '#fff'); }
      if (d.floor) d.floor.forEach((c, i) => { if (!c.gone) { cardFace(ctx, V, c.x, g - 17, c.face, 26); if (G.frame % 24 < 12) { ctx.strokeStyle = '#8be8a8'; ctx.lineWidth = 2; ctx.strokeRect(c.x - 16, g - 38, 32, 42); } } void i; });
    },
    tank(ctx, G, V, m) {
      const d = m.data, g = window.DATA.GROUND, T = { x: 486, y: 118, w: 136 };
      if (!d.burst) {
        ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.strokeRect(T.x, T.y, T.w, g - T.y);
        ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.strokeRect(T.x, T.y, T.w, g - T.y);
        line(ctx, T.x + 10, T.y + 14, T.x + 10, g - 20, 3, 'rgba(255,255,255,0.45)');
        if (d.lock) { disc(ctx, T.x, T.y + 18, 11, GOLD, INK); disc(ctx, T.x, T.y + 10, 8, null, INK); ctx.fillStyle = INK; ctx.fillRect(T.x - 2, T.y + 15, 4, 8); if (G.frame % 30 < 15) disc(ctx, T.x, T.y + 18, 18, null, '#ffe45c'); }
        for (const q of d.cracks) {
          for (let k = 0; k < 6; k++) line(ctx, T.x, q.y, T.x + Math.cos(k * 1.05) * 22, q.y + Math.sin(k * 1.05) * 20, 1.5, '#fff');
          if (q.t % 90 < 50) for (let i = 0; i < 9; i++) { const u = (G.frame + i * 7) % 40; disc(ctx, T.x - u * 6, q.y + u * u * 0.04 + Math.sin(i) * 3, 4 - u / 14, 'rgba(120,200,255,0.85)'); }
        }
        ctx.strokeStyle = 'rgba(255,228,92,0.7)'; ctx.lineWidth = 2; ctx.strokeRect(T.x - 12, g - 148, 24, 146);
        // 무대에도 함께 차오르는 물: 발목 → 허리 → 완전히 잠김
        const lv = d.level, deep = lv < 0.45 ? lv * 66 : lv < 0.75 ? 30 + (lv - 0.45) * 100 : 60 + (lv - 0.75) * 960;
        if (deep > 1) {
          const top = g - deep;
          ctx.fillStyle = 'rgba(60,150,230,0.26)'; ctx.fillRect(-10, top, T.x + 10, deep); ctx.fillRect(T.x + T.w, top, V.W - T.x - T.w + 10, deep);
          ctx.strokeStyle = 'rgba(200,235,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath();
          for (let x = -10; x <= T.x; x += 10) ctx[x === -10 ? 'moveTo' : 'lineTo'](x, top + Math.sin((x + G.frame * 3) / 22) * 3);
          ctx.stroke();
          if (lv >= 0.75) for (let i = 0; i < 14; i++) disc(ctx, (i * 97 + 30) % (T.x - 20), g - ((G.frame * (1 + i % 3) + i * 61) % (deep + 1)), 2 + i % 3, null, 'rgba(230,245,255,0.75)');
        }
        // 거대한 시계
        const cx = 320, cy = 74, a = d.tt / 620 * TAU - PI / 2;
        disc(ctx, cx, cy, 34, GOLD, INK); disc(ctx, cx, cy, 28, '#fff8e8', INK);
        for (let i = 0; i < 12; i++) disc(ctx, cx + Math.cos(i / 12 * TAU) * 23, cy + Math.sin(i / 12 * TAU) * 23, 1.6, INK);
        line(ctx, cx, cy, cx + Math.cos(a) * 22, cy + Math.sin(a) * 22, 3, '#d8414f'); line(ctx, cx, cy, cx + Math.cos(a / 12) * 14, cy + Math.sin(a / 12) * 14, 4, INK);
      } else if (d.burst < 200) {
        const u = d.burst, k = 1 - u / 200;
        for (let x = -20; x < V.W + 20; x += 26) oval(ctx, x - (u * 6) % 26, g - 6 - Math.sin((x + u * 9) / 40) * 12 * k, 22, 8 + 40 * k * (x / V.W), 'rgba(80,170,240,' + (0.3 + 0.35 * k) + ')');
        for (let i = 0; i < 6; i++) { const x = T.x - u * (3 + i) + i * 30; ctx.strokeStyle = 'rgba(200,235,255,' + k + ')'; ctx.lineWidth = 2; ctx.strokeRect(x, g - 40 - i * 17 + u * 0.6, 14, 10); }
      }
    },
    hypno(ctx, G, V, m, b) {
      const d = m.data, f = d.fan;
      if (d.watch) { const a = Math.sin(G.frame / 11) * 0.9, x = b.x + b.dir * 34, y = b.y - 62; line(ctx, x, y, x + Math.sin(a) * 34, y + Math.cos(a) * 34, 2, GOLD); sprite(ctx, V, 'mgp-watch', x + Math.sin(a) * 36, y + Math.cos(a) * 36 + 16, { s: 0.6 }); for (let i = 0; i < 3; i++) disc(ctx, f.x, f.y - 30, 16 + ((G.frame + i * 20) % 60), null, 'rgba(201,160,255,0.45)'); }
      if (!f) return;
      shadowAt(ctx, f.x, 20 * (f.scale || 1));
      const big = f.lv >= 2;
      sprite(ctx, V, big ? 'mgh-fanbig' : 'mgh-fan', f.x, f.y + 2 - (f.state === 'walk' || f.state === 'run' ? Math.abs(Math.sin(G.frame / 5)) * 4 : 0), { s: (f.scale || 1) * 1.05, dir: f.dir || 1, rot: f.state === 'slam' ? (f.st > 14 ? -0.4 : 0.7) * (f.dir || 1) : f.state === 'dash' && f.st < 16 ? 0.5 * f.dir : 0 });
      if (f.state === 'slam' && f.st > 14) { warn(ctx, f.tx, 170, G.frame); hammerHead(ctx, f.x - (f.dir || 1) * 20, f.y - 90 - (56 - f.st), -0.5, 1.5); }
      if (f.state === 'slam' && f.st <= 14 && f.st > 0) hammerHead(ctx, f.tx, window.DATA.GROUND - 20, 0, 2.4);
      if (f.state === 'dash') { if (f.st >= 16) { ctx.strokeStyle = 'rgba(255,107,138,0.8)'; ctx.setLineDash([10, 8]); line(ctx, f.x, f.y - 26, f.x + f.dir * 600, f.y - 26, 3, ctx.strokeStyle); ctx.setLineDash([]); } else for (let i = 1; i < 4; i++) sprite(ctx, V, 'mgh-fanbig', f.x - f.dir * i * 46, f.y + 2, { s: f.scale, dir: f.dir, alpha: 0.4 / i }); }
      if (f.state === 'leap') { warn(ctx, f.tx, 130, G.frame); hammerHead(ctx, f.x, f.y - 84, G.frame / 4, 1.8); }
      if (f.state === 'swing') hammerHead(ctx, f.x + f.dir * 26, f.y - 26 - Math.max(0, f.st - 12) * 2, 0, 0.6);
    },
    doves() {},
    mirror(ctx, G, V, m) {
      const d = m.data, w = d.wand;
      if (w) { line(ctx, w.x0, w.y, w.x1, w.y, 9, INK); line(ctx, w.x0, w.y, w.x1, w.y, 5, '#1c1c24'); disc(ctx, w.x1, w.y, 6, '#fbfbff', INK); if (w.glow) disc(ctx, w.x1, w.y, 14, 'rgba(255,228,92,0.6)'); }
      const sp = d.sphere;
      if (sp) for (let i = 0; i < 14; i++) {
        if (sp.gone[i]) continue;
        const a = i / 14 * TAU + (m.len - m.st) * 0.008, x = sp.x + Math.cos(a) * sp.r, y = sp.y + Math.sin(a) * sp.r;
        ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = 'rgba(223,246,255,0.92)'; ctx.fillRect(-7, -13, 14, 26); ctx.strokeStyle = '#4f88b0'; ctx.lineWidth = 2; ctx.strokeRect(-7, -13, 14, 26); ctx.restore();
      }
    },
    reveal(ctx, G, V, m, b) {
      const d = m.data, g = window.DATA.GROUND;
      if (d.card) { const c = d.card; disc(ctx, c.x, c.y, 30, 'rgba(255,228,92,0.25)'); cardFace(ctx, V, c.x, c.y, 'me', 34); }
      if (d.twin) sprite(ctx, V, 'magician-' + (G.frame % 40 < 20 ? 'throw' : 'bow'), d.twin.x, d.twin.y, { s: 1.15, dir: -1 });
      if (d.five) for (const q of d.five) {
        if (q.real) continue;
        const pose = 'magician-' + (b.forcePose || 'normal'), dir = Math.sign(G.player.x - q.x) || -1;
        if (q.gone) {
          if (q.kind === 'balloon' || q.kind === 'float') { if (q.gone < 60) sprite(ctx, V, pose, q.x + Math.sin(q.gone / 3) * 40, g - q.gone * 5, { s: 1.15 * (1 - q.gone / 70), rot: q.gone / 3 }); }
          else if (q.kind === 'paper') { if (q.gone < 40) { ctx.fillStyle = '#c9a56b'; ctx.fillRect(q.x - 24, g - 6, 48, 6); } else { ctx.fillStyle = '#c9a56b'; ctx.fillRect(q.x - 26, g - 5, 52, 5); } }
          else sprite(ctx, V, 'mgh-crew', q.x + Math.min(200, q.gone * 3) * (q.x < 320 ? -1 : 1), g, { s: 1.1, dir: q.x < 320 ? -1 : 1, alpha: q.gone > 70 ? 0 : 1 });
          continue;
        }
        const lift = q.kind === 'float' ? 16 + Math.sin(G.frame / 20) * 5 : q.kind === 'balloon' ? 3 + Math.sin(G.frame / 14) * 3 : 0;
        if (q.kind !== 'float') shadowAt(ctx, q.x, 22); else shadowAt(ctx, q.x, 14, 0.2);
        if (q.kind === 'float') line(ctx, q.x, g - 60 - lift, q.x, -30, 1, 'rgba(255,255,255,0.6)');
        sprite(ctx, V, pose, q.x, g - lift, { s: 1.15, dir, sx: q.kind === 'balloon' ? 1.08 + Math.sin(G.frame / 14) * 0.04 : 1 });
        if (q.kind === 'feet') { oval(ctx, q.x - 10, g - 3, 9, 5, '#0c0812'); oval(ctx, q.x + 10, g - 3, 9, 5, '#0c0812'); }
        if (q.kind === 'paper') { ctx.strokeStyle = '#c9a56b'; ctx.lineWidth = 2; ctx.strokeRect(q.x - 28, g - 70, 56, 68); line(ctx, q.x + 28, g - 40, q.x + 40, g, 3, '#8a5a3c'); }
        if (q.kind === 'balloon') { disc(ctx, q.x - 9, g - 50 - lift, 4, 'rgba(255,255,255,0.75)'); line(ctx, q.x, g - lift, q.x + 4, g, 1, '#fff'); }
        if (b.state !== 'down') silkHat(ctx, V, q.x + dir * -6, g - lift - b.h * b.scale - 4, { s: 0.6, rot: -dir * 0.12 });   // 가짜도 같은 모자
        warnDot(ctx, q.x, g - 82 - lift, G.frame);
      }
      if (d.five) { const r = d.five.find((q) => q.real); warnDot(ctx, r.x, g - 82, G.frame); }
      if (m.state === 'backstage') for (const dv of [{ id: 'coin', x: 96, y: g, label: '금화 발판' }, { id: 'rabbit', x: 320, y: 186, label: '토끼 줄' }, { id: 'tunnel', x: 544, y: 262, label: '모자 통로' }]) {
        const cd = d.cd[dv.id] > 0;
        ctx.fillStyle = INK; ctx.fillRect(dv.x - 20, dv.y - 10, 40, 10);
        ctx.fillStyle = cd ? '#6a6478' : '#8be8a8'; ctx.fillRect(dv.x - 16, dv.y - (cd ? 12 : 18), 32, cd ? 5 : 11);
        if (dv.id === 'rabbit') { line(ctx, dv.x + 24, dv.y, dv.x + 24, -30, 2, '#d9c6a0'); if (!cd) sprite(ctx, V, 'mgh-bunny', dv.x + 44, 60 + Math.sin(G.frame / 20) * 4, { s: 0.8 }); }
        if (dv.id === 'coin' && !cd) { line(ctx, dv.x - 34, -30, dv.x - 34, 50, 2, '#d9c6a0'); coin(ctx, V, dv.x - 34, 66, 18, Math.sin(G.frame / 30) * 0.2); }
        if (dv.id === 'tunnel' && !cd) silkHat(ctx, V, dv.x + 40, dv.y - 22, { band: '#4fc3ff' });
        V.text(dv.label, dv.x, dv.y - 24, 9, cd ? '#9a95b5' : '#c4f5d8', 'center');
      }
    },
    erase(ctx, G, V, m, b) {
      const d = m.data, g = window.DATA.GROUND;
      for (const r of d.rects || []) {
        const k = Math.min(1, r.life / 30);
        ctx.fillStyle = 'rgba(2,0,8,' + 0.96 * k + ')'; ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = 'rgba(255,255,255,' + 0.8 * k + ')'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -G.frame / 2; ctx.strokeRect(r.x, r.y, r.w, r.h); ctx.setLineDash([]); ctx.lineDashOffset = 0;
      }
      if (d.draw) {
        const r = d.draw, len = 2 * (r.w + r.h) * Math.min(1, d.drawk || (m.state === 'snap' ? 1 : 0));
        const pt = (s) => s < r.w ? [r.x + s, r.y] : s < r.w + r.h ? [r.x + r.w, r.y + s - r.w] : s < 2 * r.w + r.h ? [r.x + r.w - (s - r.w - r.h), r.y + r.h] : [r.x, r.y + r.h - (s - 2 * r.w - r.h)];
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(r.x, r.y);
        for (let s = 10; s < len; s += 10) { const [x, y] = pt(s); ctx.lineTo(x, y); }
        ctx.stroke();
        const [hx, hy] = pt(Math.max(0, len - 1)); glove(ctx, hx, hy, 7, G.frame);
        if (m.state === 'snap') { ctx.fillStyle = 'rgba(255,255,255,' + (G.frame % 4 < 2 ? 0.35 : 0.15) + ')'; ctx.fillRect(r.x, r.y, r.w, r.h); }
        ctx.fillStyle = 'rgba(255,90,120,0.14)'; ctx.fillRect(r.x, r.y, r.w, r.h);
      }
      if (d.shake) { silkHat(ctx, V, b.x + b.dir * 24, 84, { s: 2.6, rot: PI + Math.sin(G.frame * 0.7) * 0.35, band: '#b06cff' }); glove(ctx, b.x + b.dir * 24 - 44, 76, 10); glove(ctx, b.x + b.dir * 24 + 44, 76, 10); }
      void g;
    },
    steal(ctx, G, V, m, b) {
      const d = m.data, p = G.player;
      if (d.cloth > 0) { const x = b.x + (p.x + p.facing * 20 - b.x) * d.cloth, y = b.y - 50 + (p.y - 40 - b.y + 50) * d.cloth - Math.sin(d.cloth * PI) * 60; ctx.fillStyle = '#d8414f'; ctx.beginPath(); ctx.moveTo(x - 16, y - 6); ctx.quadraticCurveTo(x, y - 18, x + 16, y - 6); ctx.lineTo(x + 8, y + 14); ctx.lineTo(x, y + 6); ctx.lineTo(x - 10, y + 16); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); }
      const s = d.stolen;
      if (s) {
        oval(ctx, p.x + p.facing * 20, p.y - 38, 12, 9, 'rgba(216,65,79,0.85)');   // 손수건에 싸인 망치
        const grow = 0.8 + Math.min(1.4, s.sum / (b.max * 0.11)), hy = b.y - b.h * b.scale - 8 - grow * 14;
        silkHat(ctx, V, b.x - b.dir * 4, hy, { s: grow, sx: 1 + (grow > 1.6 ? Math.sin(G.frame * 0.8) * 0.06 : 0), band: '#ffe45c' });
        V.text('×' + s.n, b.x, hy - grow * 26, 16 + Math.min(14, s.n), '#ffe45c', 'center');
        if (grow > 1.8) for (let i = 0; i < 3; i++) line(ctx, b.x - 20 + i * 18, hy - 10, b.x - 14 + i * 18, hy + 8, 2, '#fff');
      }
      if (d.aim > 0 && d.hatAt) {
        ctx.setLineDash([8, 8]); line(ctx, d.hatAt.x + b.dir * 30, d.hatAt.y + 20, p.x, p.y - 24, 2, 'rgba(255,90,120,0.85)'); ctx.setLineDash([]);
        silkHat(ctx, V, d.hatAt.x + b.dir * 14, d.hatAt.y + 18, { s: 1.5, rot: b.dir * PI / 2, band: '#ffe45c' });
        disc(ctx, d.hatAt.x, d.hatAt.y + 14, 24 + (G.frame % 10), null, '#8be8a8'); V.text('뒤에서 모자!', d.hatAt.x, d.hatAt.y - 18, 10, '#8be8a8', 'center');
      }
      if (d.back) silkHat(ctx, V, b.x, b.y - b.h * b.scale - 24, { s: 1.8, rot: PI, band: '#ffe45c' });
    },
    saw(ctx, G, V, m, b) {
      const d = m.data, g = window.DATA.GROUND, bx = d.box;
      if (bx) {
        const x = bx.x, lift = bx.fall !== undefined && m.state === 'dropbox' ? (m.st > 16 ? 200 : 200 * (m.st / 16)) : 0, y = g - lift;
        if (lift > 0) { shadowAt(ctx, x, 46); warn(ctx, x, 92, G.frame); }
        const open = bx.open || 0;
        ctx.fillStyle = INK; ctx.fillRect(x - 34, y - 96, 68, 96);
        ctx.fillStyle = '#c23350'; ctx.fillRect(x - 30, y - 92, 30, 90); ctx.fillStyle = '#356fc4'; ctx.fillRect(x, y - 92, 30, 90);
        ctx.fillStyle = '#05010c'; ctx.fillRect(x - 30 * open, y - 88, 60 * open, 84);
        ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.strokeRect(x - 30, y - 92, 60, 90);
        for (const s of [-1, 1]) { ctx.fillStyle = s < 0 ? '#d8414f' : '#3f7fd8'; ctx.fillRect(x + s * (30 + 26 * open) - (s < 0 ? 0 : 26 * open), y - 92, 26 * open, 90); }
        if (m.state === 'sawing') {
          const t = d.sawk || 0, sx = x + Math.sin(t * 0.7) * 22;
          // 상자 양옆으로 삐져나온 라그의 머리(왼쪽)와 발(오른쪽)
          const wig = Math.sin(t / 4) * 3;
          ctx.save(); ctx.beginPath(); ctx.rect(x - 90, y - 110, 56, 110); ctx.clip(); ragShape(ctx, G, V, x - 38, y - 8 + wig, -1, { frame: 0 }); ctx.restore();
          ctx.save(); ctx.beginPath(); ctx.rect(x + 34, y - 60, 40, 60); ctx.clip(); ragShape(ctx, G, V, x + 40, y - 36 - wig, 1, { frame: 0 }); ctx.restore();
          ctx.fillStyle = '#d8dce8'; ctx.fillRect(sx - 52, y - 50, 104, 9);
          for (let i = -50; i < 52; i += 9) { ctx.beginPath(); ctx.moveTo(sx + i, y - 41); ctx.lineTo(sx + i + 4, y - 34); ctx.lineTo(sx + i + 8, y - 41); ctx.fill(); }
          ctx.fillStyle = '#8a5a3c'; ctx.fillRect(sx + 50, y - 56, 14, 18);
          if (t % 6 < 3) for (let i = 0; i < 6; i++) line(ctx, x, y - 44, x + Math.cos(i * 1.1) * 46, y - 44 + Math.sin(i * 1.1) * 30, 2, '#ffe9a8');
          if (t > 74) { ctx.fillStyle = '#05010c'; ctx.fillRect(x - 34, y - 52, 68, 8); }
        } else if (m.state === 'suck') for (let i = 0; i < 9; i++) { const u = (G.frame * 3 + i * 41) % 260; line(ctx, x + (i % 2 ? 1 : -1) * (290 - u), y - 20 - (i * 23) % 74, x + (i % 2 ? 1 : -1) * (260 - u), y - 20 - (i * 23) % 74, 2, 'rgba(230,215,255,0.65)'); }
      }
      if (m.upper) {
        const u = m.upper, p = G.player;
        ctx.setLineDash([4, 6]); line(ctx, u.x, u.y - 20, p.x, p.y - 20, 2, 'rgba(255,212,94,0.45)'); ctx.setLineDash([]);
        V.text('상(Z)', u.x, u.y - 58, 10, '#ffd45e', 'center'); V.text('하(이동)', p.x, p.y - 30, 10, '#4fc3ff', 'center');
        if (Math.min(p.x, u.x) + 6 < b.x && b.x < Math.max(p.x, u.x) - 6) { warn(ctx, b.x, 60, G.frame); V.text('끼워 눌러!', b.x, b.y - 92, 11, '#8be8a8', 'center'); }
      }
    },
    cape(ctx, G, V, m, b) {
      const d = m.data, g = window.DATA.GROUND, f = G.frame;
      if (m.state !== 'inside' && !m.cine) {
        const y = d.y;
        // 내려오는 망토: 지나간 자리는 모두 지워짐
        const edge = (x) => { const lifted = d.open > 0 && Math.abs(x - d.ox) < 80 ? Math.cos((x - d.ox) / 80 * PI / 2) * 74 * Math.min(1, d.open / 20) : 0; return y + Math.sin(x / 36 + f / 14) * 7 - lifted; };
        ctx.fillStyle = '#05010c'; ctx.beginPath(); ctx.moveTo(-10, -40);
        for (let x = -10; x <= 650; x += 16) ctx.lineTo(x, edge(x));
        ctx.lineTo(650, -40); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#c0203c'; ctx.lineWidth = 7; ctx.beginPath();
        for (let x = -10; x <= 650; x += 16) ctx[x === -10 ? 'moveTo' : 'lineTo'](x, edge(x));
        ctx.stroke();
        ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
        for (const gx of [170, 470]) { const gy = Math.max(30, y); glove(ctx, gx, gy + 14, 13, d.gcd[gx === 170 ? 0 : 1] > 0 ? 0 : f); }
        sprite(ctx, V, 'magician-cling', b.x, Math.max(120, y - 4), { s: 1.3 });
        silkHat(ctx, V, b.x, Math.max(120, y - 4) - 80, { s: 0.7 });
        if (d.open > 0) { V.text('지금 뛰어들어!', d.ox, Math.max(30, y) - 14, 12, '#8be8a8', 'center'); }
      }
      if (m.state === 'inside' && !m.cine) {
        const HANDS = [[248, 84], [392, 84]];
        sprite(ctx, V, 'magician-cling', b.x, b.y + 30, { s: 1.6 });
        silkHat(ctx, V, b.x, b.y - 68, { s: 0.8 });
        ctx.fillStyle = 'rgba(160,28,52,0.55)'; ctx.beginPath(); ctx.moveTo(-10, -40); ctx.lineTo(248, 80); ctx.quadraticCurveTo(320, 46, 392, 80); ctx.lineTo(650, -40); ctx.closePath(); ctx.fill();
        HANDS.forEach(([x, y], i) => { const yy = y + Math.sin(m.actT / 24 + i) * 6 + (d.hands > 3 ? (f % 6 < 3 ? 2 : -2) : 0); glove(ctx, x, yy, 17, f); });
        for (let i = 0; i < 6; i++) disc(ctx, 290 + i * 12, 20, 4, i < d.hands ? '#8be8a8' : '#4a4366', INK);
        for (let i = 0; i < 2; i++) if (!d.icons[i]) { const x = i ? 520 : 120, y = 170 + Math.sin(f / 18 + i * 3) * 6; disc(ctx, x, y, 17, '#ffe45c', INK); V.text(i ? 'C' : 'X', x, y + 5, 14, INK, 'center'); disc(ctx, x, y, 24 + f % 8, null, 'rgba(255,228,92,0.5)'); }
      }
    },
  };
  function warnDot(ctx, x, y, f) { if (f % 40 < 20) disc(ctx, x, y, 3, 'rgba(255,255,255,0.6)'); }

  function under(ctx, G, V) {
    const m = G.mg, b = m && find(G);
    if (!b) return;
    const g = window.DATA.GROUND;
    backdrop(ctx, G, V, m);
    audience(ctx, G, V, m, b);
    // 지워지거나 접힌 바닥
    for (const h of m.holes) {
      if (h.fold !== undefined && !h.open) {
        const k = Math.min(1, h.fold / 26);
        ctx.fillStyle = '#05010c'; ctx.fillRect(h.x, g, h.w * k, 40);
        ctx.save(); ctx.translate(h.x + h.w, g); ctx.rotate(k * 1.2); ctx.fillStyle = '#7a4a30'; ctx.fillRect(-h.w, -3, h.w, 9); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(-h.w, -3, h.w, 9); ctx.restore();
        warn(ctx, h.x + h.w / 2, h.w, G.frame);
      } else {
        ctx.fillStyle = '#02000a'; ctx.fillRect(h.x, g - 1, h.w, V.H - g + 20);
        ctx.strokeStyle = h.black ? '#fff' : '#3a2030'; ctx.lineWidth = 2; ctx.strokeRect(h.x, g - 1, h.w, 44);
      }
    }
    if (m.water > 0 && actId(m) !== 'tank') for (let x = 40; x < V.W; x += 120) oval(ctx, x, g + 2, 36, 4, 'rgba(110,190,255,0.45)');
    if (m.cine) return;
    if (!on(m)) return;
    const id = actId(m);
    if (behind[id]) behind[id](ctx, G, V, m, b);
  }

  function over(ctx, G, V) {
    const m = G.mg, b = m && find(G);
    if (!b) return;
    const g = window.DATA.GROUND, f = G.frame;
    if (!on(m)) { intro(ctx, G, V, m, b); return; }
    if (!m.cine) {
      const id = actId(m);
      // 모자 통로
      for (const h of m.hats) portalHat(ctx, G, V, h);
      for (const o of m.objs) obj(ctx, G, V, o);
      if (front[id]) front[id](ctx, G, V, m, b);
      // 시선 유도: 한 손은 불꽃, 반대 손은 바닥을 접는 중
      const md = m.data && m.data.md;
      if (m.state === 'misdirect' && md) {
        const side = md.side, t = md.t || 0;
        if (t < 70) { const x = b.x + side * 40, y = b.y - 70; glove(ctx, x, y + 12, 9); for (let i = 0; i < 6; i++) oval(ctx, x + Math.sin(f / 3 + i) * (4 + i), y - i * 7 - Math.min(20, t / 3), 16 - i * 2, 12 - i, ['#fff4b8', '#ffd45e', '#ffb347', '#ff8a3d', '#ff5a3d', '#e83a4a'][i]); }
        if (md.hand && t < 62) { glove(ctx, md.hand.x + 14, md.hand.y + 16 + Math.sin(f / 4) * 2, 10, t > 20 ? f : 0); if (t > 20) line(ctx, md.hand.x + 14, md.hand.y + 28, b.x - side * 100, g - 3, 1, 'rgba(255,255,255,0.45)'); }
        if (md.caught) for (let i = 0; i < 3; i++) V.text('!', b.x - 14 + i * 14, b.y - 96 - i % 2 * 6, 18, '#ff6b8a', 'center');
      }
    }
    bossHat(ctx, G, V, m, b);
    if (m.daze > 0 && !m.hidden) for (let i = 0; i < 3; i++) { const a = f / 9 + i * 2.1; disc(ctx, b.x + Math.cos(a) * 30, b.y - b.h * b.scale - 6 + Math.sin(a) * 8, 4, '#ffe45c', INK); }
    cineOver(ctx, G, V, m, b);
  }

  function intro(ctx, G, V, m, b) {
    const g = window.DATA.GROUND, t = m.intro;
    if (t < 262) {
      const tug = t > 80 ? Math.sin(t * 0.5) * Math.min(1, (t - 80) / 100) : 0;
      shadowAt(ctx, 320, 34);
      if (t > 190) sprite(ctx, V, 'magician-yank', 320, g - 24 - (t - 190) * 0.25, { s: 0.9 + (t - 190) / 300, sy: 1.1 });
      silkHat(ctx, V, 320, g - 24 + tug * 2, { s: 1.5, sx: 1 + tug * 0.1, sy: 1 - tug * 0.1, band: '#b06cff' });
      if (t > 60) for (const s of [-1, 1]) glove(ctx, 320 + s * (26 + Math.abs(tug) * 4), g - 52 - Math.abs(tug) * 8 - (t > 130 ? 8 : 0), 8);
    } else {
      if (t < 330) silkHat(ctx, V, 320, g - 110 - Math.sin(clamp((t - 262) / 68, 0, 1) * PI) * 70, { s: 1.2 * Math.max(0.55, 1 - (t - 262) / 120), rot: (t - 262) / 5 });
      else bossHat(ctx, G, V, m, b);
      if (t >= 320 && t < 390) for (let i = 0; i < 16; i++) { const x = (i * 47 + t * 3) % 600 + 20, y = ((t - 320) * 4 + i * 29) % g; ctx.fillStyle = [GOLD, '#ff6b8a', '#4fc3ff', '#8be8a8'][i % 4]; ctx.fillRect(x, y, 4, 7); }
    }
  }

  function cineOver(ctx, G, V, m, b) {
    const d = m.data, g = window.DATA.GROUND, t = d.curtain;
    if (t > 0) {   // 줄이 끊어지고 커튼이 떨어진 뒤 무대 뒤가 드러남
      if (t < 120) {
        const k = clamp(t / 40, 0, 1), y = -40 + k * k * (g + 40), a = t > 70 ? 1 - (t - 70) / 50 : 1;
        ctx.globalAlpha = a;
        for (let x = 0; x < V.W; x += 40) { ctx.fillStyle = x % 80 ? '#8a1630' : '#a81e3c'; ctx.fillRect(x, -40, 41, y + 40 + Math.sin(x + t / 4) * 8); }
        ctx.fillStyle = GOLD; ctx.fillRect(0, y - 6, V.W, 6);
        ctx.globalAlpha = 1;
      }
      if (t > 120) { sprite(ctx, V, 'mgh-crew', 80 + Math.min(120, (t - 120) * 2), g, { s: 1.1 }); sprite(ctx, V, 'mgh-crew', 580, 186 + Math.sin(t / 8) * 2, { s: 1.1, dir: -1 }); sprite(ctx, V, 'mgh-bunny', 420, g, { s: 1.1 }); }
    }
    if (d.crewRun) for (let i = 0; i < 4; i++) { const tt = m.cine ? m.cine.t : 0, x = (i % 2 ? 1 : -1) * ((tt - i * 14) * 4) + 320; if (x > -30 && x < 670) sprite(ctx, V, 'mgh-crew', x, g - Math.abs(Math.sin(tt / 4 + i)) * 6, { s: 1, dir: i % 2 ? 1 : -1 }); }
    if (d.leave !== undefined && m.cine && m.cine.len === 620) {
      const v = d.vanish || 0;
      for (let i = 0; i < 7; i++) if (i * 26 + 40 > d.leave && !(v >= 1 && i === 6)) sprite(ctx, V, 'mgh-fan', 40 + i * 30 - Math.max(0, d.leave - i * 26) * 2, g + 26, { s: 0.7 });
      for (const [x, i] of [[60, 0], [580, 1]]) if (!(v >= 2 && i === 1)) { ctx.fillStyle = '#14101c'; ctx.fillRect(x - 22, g - 60, 44, 60); disc(ctx, x, g - 40, 11, '#4a4366', INK); disc(ctx, x, g - 17, 8, '#4a4366', INK); }
      if (v >= 3) { ctx.fillStyle = '#02000a'; ctx.fillRect(330, -40, V.W, g + 80); }
      if (v > 0 && v < 3) void b;
    }
    if (m.cine && d.end > 0) ending(ctx, G, V, m);
  }

  function ending(ctx, G, V, m) {
    const g = window.DATA.GROUND, t = m.data.end;
    if (t < 80) { const k = Math.min(1, t / 40); ctx.fillStyle = 'rgba(2,0,8,' + k + ')'; ctx.fillRect(-10, -40, V.W + 20, V.H + 60); return; }
    // 암전 → 나팔과 함께 전부 돌아옴 → 무대 한가운데 모자 하나
    if (t < 110) { ctx.fillStyle = 'rgba(255,248,220,' + (1 - (t - 80) / 30) + ')'; ctx.fillRect(-10, -40, V.W + 20, V.H + 60); }
    for (let i = 0; i < 40; i++) { const x = (i * 89) % 640, y = ((t - 80) * (1.5 + i % 3) + i * 37) % (g + 30) - 30; ctx.fillStyle = [GOLD, '#ff6b8a', '#4fc3ff', '#8be8a8'][i % 4]; ctx.save(); ctx.translate(x, y); ctx.rotate((t + i * 9) / 9); ctx.fillRect(-3, -5, 6, 10); ctx.restore(); }
    ctx.fillStyle = 'rgba(255,240,180,0.18)'; ctx.beginPath(); ctx.moveTo(320, -40); ctx.lineTo(440, g); ctx.lineTo(200, g); ctx.fill();
    if (t < 330) for (let i = 0; i < 12; i++) sprite(ctx, V, i % 3 === 2 ? 'mgh-bunny' : 'mgh-fan', 30 + i * 53, g + 34 - (t > 290 ? Math.abs(Math.sin(t / 5 + i)) * 12 : 0), { s: 0.8, alpha: Math.min(1, (t - 80) / 60) });
    const wig = t > 470 && t < 640 ? Math.sin(t / 3) * 3 : 0;
    silkHat(ctx, V, 420 + wig, g - 24, { s: 1.5, band: '#b06cff', rot: wig / 40 });
    if (t > 480 && t < 640) glove(ctx, 420 + Math.sin(t / 8) * 16, g - 62 - Math.min(14, (t - 480) / 3), 10);
    if (t > 640) { const k = Math.min(1, (t - 640) / 30), x = 420, y = g - 40 - Math.sin(k * PI / 2) * 80; disc(ctx, x, y, 14, '#ffe45c', INK); for (const s of [-1, 1]) { oval(ctx, x + s * 7, y - 24, 5, 16, '#fbfbff'); oval(ctx, x + s * 7, y - 24, 2.5, 11, '#ff9db5'); } V.text('★', x, y + 5, 14, INK, 'center'); }
  }

  function screen(ctx, G, V) {
    const m = G.mg, b = m && find(G);
    if (!b || !on(m) || m.cine) return;
    const id = actId(m);
    const hint = {
      hats: m.hats.length ? '모자에 망치를 내리치면 짝 모자에서 튀어나온다 · 뛰어들거나 대시해도 된다' : '동전 그림자를 피하고, 구르는 금화는 망치로 되굴리자',
      wand: '후— 숨 고른 뒤 찌르기 · 회전 지팡이가 벽에 걸리면 가운데를 치자',
      hanky: '기둥을 사이에 두면 손수건이 감긴다 (세 겹이면 자기가 끌려감)',
      doves: '거대한 비둘기는 한쪽 날개만 집중해서 치면 기운다',
      cards: '카드 한 장을 쳐서 고르기 · 소매가 반짝이면 그때 추랑이를 치자',
      shadow: '조명이 머리 위일 때 내려찍으면 그림자가 박힌다 · 조명 자체를 쳐도 된다',
      mirror: '거울 앞에서 두 파동이 부딪히면 거울이 깨진다 · 숨은 거울을 직접 쳐도 된다',
      hypno: '팬은 적이 아니다 — 팬의 내려찍기를 추랑이 쪽으로 유도하자',
      tank: '자물쇠에 열쇠 사슬을 부딪히게 하거나, 외벽을 여러 번 치자',
      reveal: '', erase: '네모 안은 사라진다 · 모자에서 쏟아지는 것은 그림자를 보고 피하기',
      steal: '타격은 저장된다 — 쏘기 직전 뒤로 돌아 모자를 치거나, 모자가 찢어지도록 때리자',
      saw: m.upper ? '추랑이를 사이에 두고 상·하반신을 합치자' : '상자에 빨려 들어가지 않게 대시 (들어가면 둘로 나뉜다)',
      cape: m.inside ? '떠다니는 잔해를 밟고 올라가 두 손을 치자 · X/C 아이콘도 되찾기' : '장갑을 쳐서 망토를 들어 올리고 안으로!',
    }[id];
    if (hint && m.actT < 420) V.text(hint, V.W / 2, 96, 10, '#ffe9a8', 'center');
    if (m.lie) void 0;
  }

  function top(ctx, G, V) {
    const m = G.mg, b = m && find(G);
    if (!b) return;
    if (m.intro < MG.INTRO) {
      if (m.intro < 80) { ctx.fillStyle = 'rgba(4,0,10,' + (1 - m.intro / 80) + ')'; ctx.fillRect(0, 0, V.W, V.H); }
      return;
    }
    if (m.cine && m.data.end > 0) return;
    // 1페이즈 체력바 칸 = 공연 수
    if (!b.p2) for (let i = 1; i < MG.SLICES; i++) { ctx.fillStyle = 'rgba(8,4,18,0.95)'; ctx.fillRect(161 + 316 * i / MG.SLICES, 337, 2, 8); }
    if (actId(m) === 'cape' && !m.cine) {
      if (m.data.y > 40) { ctx.fillStyle = 'rgba(5,1,12,' + Math.min(0.96, (m.data.y - 40) / 90) + ')'; ctx.fillRect(0, 0, 200, 90); ctx.fillRect(V.W - 150, 0, 150, 104); }
      if (m.data.y > 250) { ctx.fillStyle = 'rgba(5,1,12,' + Math.min(0.96, (m.data.y - 250) / 40) + ')'; ctx.fillRect(150, 318, 340, 42); }
    }
    if (m.cine && m.data.fade) { ctx.fillStyle = 'rgba(2,0,8,' + (m.data.fade < 36 ? m.data.fade / 36 : (70 - m.data.fade) / 34) + ')'; ctx.fillRect(0, 0, V.W, V.H); }
  }

  window.MAGICIAN_VIEW = { under, over, screen, top };
})();
