/* 서커스 보스전의 그림: 천막과 객석, 스포트라이트, 곡예 도구, 오토바이 구체, 달밤의 마지막 곡예.
   view.js가 camera → under(무대 위) → over(캐릭터 위) → screen(화면 좌표) → top(HUD까지 덮음) 순서로 부릅니다. 무대 폭은 화면 폭(640)과 같습니다. */
(function () {
  'use strict';
  const CM = window.CIRCUS, AC = window.CIRCUS_ACTS, P2 = window.CIRCUS_P2;
  const INK = '#24123c', TAU = Math.PI * 2;
  const find = (G) => G.foes.find((f) => f.kind === 'circus' && (f.hp > 0 || f.state === 'down'));
  const playing = (m) => m.intro >= CM.INTRO && !m.cine;
  const ground = () => window.DATA.GROUND;

  const camera = (G) => (G.cx && find(G) ? Math.round(G.cx.camY || 0) : 0);

  // ---------- 작은 그리기 도구 ----------
  function spr(ctx, V, name, x, y, o) {   // y는 발밑
    const im = V.img('foes/' + name);
    if (!V.ready(im)) return;
    const s = (o && o.s) || 1, w = im.width * s, h = im.height * s;
    ctx.save(); ctx.translate(Math.round(x), Math.round(y - h / 2));
    if (o && o.rot) ctx.rotate(o.rot);
    if (o && o.flip) ctx.scale(-1, 1);
    ctx.drawImage(im, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  const mid = (ctx, V, name, x, y, o) => { const im = V.img('foes/' + name); if (V.ready(im)) spr(ctx, V, name, x, y + im.height * ((o && o.s) || 1) / 2, o); };   // y는 가운데
  function line(ctx, x0, y0, x1, y1, color, w) { ctx.strokeStyle = color; ctx.lineWidth = w || 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
  function disc(ctx, x, y, r, color, edge) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); ctx.fill(); if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); } }
  function plank(ctx, x, y, w) { ctx.fillStyle = INK; ctx.fillRect(x - 2, y - 2, w + 4, 13); ctx.fillStyle = '#a8673f'; ctx.fillRect(x, y, w, 9); ctx.fillStyle = '#d99a62'; ctx.fillRect(x, y, w, 3); for (let i = 14; i < w; i += 22) { ctx.fillStyle = INK; ctx.fillRect(x + i, y + 3, 2, 5); } }
  function seesaw(ctx, x, y, tip) {
    ctx.save(); ctx.translate(x, y - 12); ctx.rotate(tip > 0 ? 0.28 : -0.22);
    plank(ctx, -42, -5, 84); ctx.restore();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.lineTo(x, y - 17); ctx.lineTo(x + 16, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#d8414f'; ctx.beginPath(); ctx.moveTo(x - 11, y - 2); ctx.lineTo(x, y - 13); ctx.lineTo(x + 11, y - 2); ctx.closePath(); ctx.fill();
  }
  function trapeze(ctx, x, y, px, py) {
    line(ctx, px - 14, py, x - 17, y, '#d9c6a0'); line(ctx, px + 14, py, x + 17, y, '#d9c6a0');
    ctx.fillStyle = INK; ctx.fillRect(x - 23, y - 4, 46, 8); ctx.fillStyle = '#cfd6e8'; ctx.fillRect(x - 21, y - 2, 42, 4); ctx.fillStyle = '#d8414f'; ctx.fillRect(x - 7, y - 2, 14, 4);
  }
  function fireRing(ctx, x, y, angle, frame, hot) {
    const turned = angle !== null && angle !== undefined;
    ctx.save(); ctx.translate(x, y); if (turned) ctx.rotate(angle);
    const rx = 11, ry = 34;
    if (hot) for (let i = 0; i < 18; i++) { const a = i / 18 * TAU + frame * 0.03, f = 5 + ((frame + i * 7) % 9); disc(ctx, Math.cos(a) * (rx + 3), Math.sin(a) * (ry + 3) - f * 0.4, f * 0.6, i % 2 ? '#ff7a3d' : '#ffd45e'); }
    ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = hot ? '#ffb347' : '#8a8fa8'; ctx.lineWidth = 4; ctx.stroke();
    if (turned) { ctx.fillStyle = '#aef7e6'; ctx.beginPath(); ctx.moveTo(16, -7); ctx.lineTo(28, 0); ctx.lineTo(16, 7); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  function cannon(ctx, V, c) {
    const kick = c.kick > 0 ? c.kick * 0.8 : 0;
    ctx.save(); ctx.translate(c.x - Math.cos(c.ang) * kick, c.y - Math.sin(c.ang) * kick);
    if (Math.cos(c.ang) < 0) { ctx.rotate(c.ang + Math.PI); ctx.scale(-1, 1); } else ctx.rotate(c.ang);
    const barrel = V.img('foes/ccp-barrel');
    if (V.ready(barrel)) ctx.drawImage(barrel, -28, -barrel.height / 2);
    ctx.restore();
    if (!c.top) spr(ctx, V, 'ccp-base', c.x, c.y + 26);
    else line(ctx, c.x, c.y - 60, c.x, c.y - 8, '#8a8fa8', 5);
  }
  function ball(ctx, V, x, y, r, roll, squash, dent) {
    const im = V.img('foes/ccp-ball');
    ctx.save(); ctx.translate(x, y);
    const s = squash > 0 ? squash / 40 : 0;
    ctx.scale(1 + s, 1 - s); ctx.rotate(roll || 0);
    if (V.ready(im)) ctx.drawImage(im, -r, -r, r * 2, r * 2); else disc(ctx, 0, 0, r, '#ffd45e', INK);
    ctx.restore();
    for (let i = 0; i < (dent || 0); i++) { const a = -1.9 + i * 0.8; line(ctx, x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5, x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r * 0.82, INK, 3); }
  }
  function net(ctx, y, sag, torn) {
    const g = ground();
    for (const x of [120, 520]) { ctx.fillStyle = INK; ctx.fillRect(x - 4, y - 8, 8, g - y + 8); }
    for (const [a, b] of torn ? [[120, 285], [355, 520]] : [[120, 520]]) {
      ctx.strokeStyle = '#d9c6a0'; ctx.lineWidth = 2;
      for (let row = 0; row < 3; row++) { ctx.beginPath(); ctx.moveTo(a, y + row * 7); ctx.quadraticCurveTo((a + b) / 2, y + row * 7 + (torn ? (a < 300 ? 26 : -4) : sag * 2), b, y + row * 7); ctx.stroke(); }
      for (let x = a; x <= b; x += 16) { const u = (x - a) / (b - a), d = 2 * u * (1 - u) * (torn ? 14 : sag * 2); line(ctx, x, y + d, x, y + 14 + d, '#b7a57f', 1); }
    }
  }
  // 객석의 추랑이들: 공연이 지루하면 졸거나 팝콘만 먹습니다.
  function audience(ctx, V, G, m, y) {
    const im = V.img('foes/churang-normal');
    if (!V.ready(im)) return;
    const excited = m.wow > 0 || m.works > 0, bored = m.bored > 0;
    for (let row = 0; row < 2; row++) for (let i = 0; i < 17; i++) {
      const x = 6 + i * 39 + row * 19, seed = (i * 7 + row * 3) % 10;
      const yy = y + row * 17 - (excited ? Math.abs(Math.sin(G.frame / 5 + i)) * 7 : 0);
      ctx.save(); ctx.globalAlpha = 0.55 + row * 0.12; ctx.filter = 'brightness(0.55)';
      ctx.drawImage(im, x - 11, yy - 22, 22, 24);
      ctx.restore();
      if (bored && seed < 3) V.text('z', x + 9, yy - 20 - (G.frame / 6 + i) % 6, 9, '#cfd6ff', 'center');
      else if (bored && seed < 6) { ctx.fillStyle = '#d8414f'; ctx.fillRect(x + 4, yy - 7, 8, 9); ctx.fillStyle = '#fff0b0'; ctx.fillRect(x + 4, yy - 10, 8, 3); }
    }
  }
  function cone(ctx, x, y, topY, color) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x - 12, topY); ctx.lineTo(x + 12, topY); ctx.lineTo(x + 46, y + 32); ctx.lineTo(x - 46, y + 32); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x, y + 30, 46, 9, 0, 0, TAU); ctx.fill();
  }
  function pole(ctx, x, top, bend) {
    const g = ground();
    ctx.strokeStyle = INK; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(x, g); ctx.quadraticCurveTo(x, (g + top) / 2, x + bend, top); ctx.stroke();
    ctx.strokeStyle = '#b06a42'; ctx.lineWidth = 6; ctx.stroke();
    disc(ctx, x + bend, top, 6, '#ffd45e', INK);
  }

  // ---------- 배경 ----------
  function backdrop(ctx, G, V, m) {
    const g = ground();
    if (m.theme === 'night') {
      ctx.fillStyle = '#10143a'; ctx.fillRect(-20, -900, V.W + 40, 920);
      for (let i = 0; i < 90; i++) { ctx.fillStyle = (G.frame + i * 13) % 90 < 8 ? '#fff' : '#9fb0e0'; ctx.fillRect((i * 173) % 660 - 10, -880 + (i * 97) % 890, 2, 2); }
      for (let i = 0; i < 7; i++) { const y = -760 + i * 105, x = (i * 260 + G.frame * 0.2) % 900 - 130; ctx.fillStyle = 'rgba(150,160,210,0.18)'; ctx.beginPath(); ctx.ellipse(x, y, 90, 16, 0, 0, TAU); ctx.ellipse(x + 40, y - 9, 50, 14, 0, 0, TAU); ctx.fill(); }
      const bg = V.img('bg/night');
      if (V.ready(bg)) ctx.drawImage(bg, -60, g - 300, 760, 380);
    } else {
      const bg = V.img('bg/circus');
      ctx.fillStyle = '#2a1228'; ctx.fillRect(-10, -700, V.W + 20, g + 700);
      ctx.save(); ctx.beginPath(); ctx.rect(-10, -40, V.W + 20, g + 40); ctx.clip();
      if (V.ready(bg)) ctx.drawImage(bg, -150, -30, 940, 470);
      ctx.restore();
      if (m.theme === 'globe' || m.theme === 'wreck') {
        ctx.fillStyle = m.theme === 'globe' ? 'rgba(80,10,70,0.42)' : 'rgba(120,16,40,0.3)'; ctx.fillRect(-10, -700, V.W + 20, g + 700);
        for (let i = 0; i < 2; i++) cone(ctx, 110 + i * 420 + Math.sin(G.frame / 24 + i * 3) * 60, g - 40, -50, i ? 'rgba(190,80,255,0.10)' : 'rgba(255,60,90,0.10)');
      }
      audience(ctx, V, G, m, g - 76);
    }
    if (m.tentOff > 0 && m.tentOff < 1) {   // 천막이 통째로 하늘로
      ctx.save(); ctx.translate(320, -m.tentOff * 520); ctx.rotate(m.tentOff * 0.5);
      for (let i = -6; i < 6; i++) { ctx.fillStyle = i % 2 ? '#8a2436' : '#d9c6a0'; ctx.beginPath(); ctx.moveTo(0, -30); ctx.lineTo(i * 70, 170); ctx.lineTo((i + 1) * 70, 170); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
  }

  function under(ctx, G, V) {
    const m = G.cx, b = m && find(G);
    if (!b) return;
    const g = ground(), d = m.data, p = G.player, intro = m.intro < CM.INTRO, id = intro ? 'intro' : CM.ACTS[m.act].id;
    backdrop(ctx, G, V, m);
    // 스포트라이트: 더 멋진 장면을 만든 쪽을 따라감
    const top = -40 - (m.camY || 0);
    if (m.light === 'both') { cone(ctx, p.x, p.y - 30, top, 'rgba(200,220,255,0.10)'); cone(ctx, b.x, b.y - 30, top, 'rgba(200,220,255,0.10)'); }
    else cone(ctx, m.lightX, m.lightY, top, m.light === 'rag' ? 'rgba(150,240,255,0.16)' : 'rgba(255,232,160,0.18)');
    if (m.bigLight) cone(ctx, 325, g - 66, top, 'rgba(255,240,190,0.30)');
    // 스피커와 내려온 곡예 장치
    if (m.theme === 'tent' && m.speakers > 0) for (const x of [26, 614]) {
      const y = g - 96 * m.speakers;
      ctx.fillStyle = INK; ctx.fillRect(x - 22, y, 44, 96 * m.speakers);
      if (m.speakers > 0.9) for (const [dy, r] of [[26, 13], [66, 17]]) { disc(ctx, x, y + dy, r + (G.frame % 30 < 8 ? 2 : 0), '#4a4366', '#8a8fa8'); disc(ctx, x, y + dy, 5, INK); }
    }
    if (m.theme === 'tent' && m.rigs > 0 && id !== 'cannon') for (const [x, y, sw] of [[150, 96, 0], [490, 70, 2]]) trapeze(ctx, x + Math.sin(G.frame / 40 + sw) * 26, -60 + (y + 60) * m.rigs, x, -60);
    if (intro) {
      const t = m.intro;
      // 작은 나무 의자 하나
      ctx.fillStyle = INK; ctx.fillRect(302, g - 30, 36, 7); ctx.fillRect(304, g - 56, 5, 28); ctx.fillRect(305, g - 24, 4, 24); ctx.fillRect(331, g - 24, 4, 24); ctx.fillRect(304, g - 54, 24, 5);
      ctx.fillStyle = '#b98a5a'; ctx.fillRect(304, g - 29, 32, 4);
      if (t >= 80 && t < 200) plank(ctx, 298, 62, 44);   // 천장 꼭대기의 작은 발판
      if (t >= 182 && t < 290) { const q = Math.min(1, (t - 182) / 100); ctx.fillStyle = 'rgba(0,0,0,' + (0.2 + q * 0.4) + ')'; ctx.beginPath(); ctx.ellipse(320, g - 2, 8 + q * 40, 3 + q * 7, 0, 0, TAU); ctx.fill(); }
      if (t >= 250 && t < 372) {
        net(ctx, g - 24, t >= 290 && t < 320 ? Math.sin((t - 290) / 30 * Math.PI) * 16 : 2, false);
        for (const [x, f] of [[104, false], [536, true]]) spr(ctx, V, 'cch-pull', x, g, { flip: f });
      }
      if (t >= 320 && t < 372) trapeze(ctx, b.x, b.y - 66, 320, -60);
    }
    // 공연마다의 도구
    if (m.theme === 'tent' && (id === 'ball' || intro)) {
      if (d.bent !== undefined) { pole(ctx, 44, 40, d.bent < 0 ? 46 : 0); pole(ctx, 596, 40, d.bent > 0 ? -46 : 0); }
      else { pole(ctx, 44, 40, 0); pole(ctx, 596, 40, 0); if (!intro) { ball(ctx, V, 44, 22, 20, 0); ball(ctx, V, 596, 22, 20, 1); } }
    }
    if (id === 'ball' && d.ball && !d.face) ball(ctx, V, d.ball.x, d.ball.y, d.ball.r, d.ball.roll, d.ball.squash, d.ball.dent);
    if (id === 'ball' && m.state === 'deflate' && d.ball) {   // 새는 구멍과 다음 방향
      const o = d.ball, hx = o.x - Math.cos(d.dir) * o.r, hy = o.y - Math.sin(d.dir) * o.r;
      for (let i = 1; i < 5; i++) disc(ctx, hx - Math.cos(d.dir) * i * 9 + (G.frame % 3) - 1, hy - Math.sin(d.dir) * i * 9, 7 - i, 'rgba(255,255,255,0.6)');
      const nx = o.x + Math.cos(d.next) * (o.r + 34), ny = o.y + Math.sin(d.next) * (o.r + 34);
      line(ctx, o.x, o.y, nx, ny, 'rgba(174,247,230,0.7)', 2); disc(ctx, nx, ny, 4, '#aef7e6');
    }
    if (id === 'juggle') {
      for (const e of d.dents || []) { ctx.fillStyle = 'rgba(10,6,30,' + Math.min(0.6, e.t / 90) + ')'; ctx.beginPath(); ctx.ellipse(e.x, g - 1, 22, 5, 0, 0, TAU); ctx.fill(); }
      if (d.stage === 'tower') tower(ctx, V, m, d, g);
    }
    if (id === 'cannon') cannonStage(ctx, G, V, m, d, g);
    if (m.theme === 'globe') sphere(ctx, G, V, m, d);
    if (id === 'encore' && !m.cine) encoreProps(ctx, G, V, m, d, g);
    if (id === 'final') finalProps(ctx, G, V, m, d, g);
    if (m.netT || m.netTorn) net(ctx, g - 20, m.netTorn ? 0 : 4, m.netTorn);
    if (m.hole) {   // 찢어진 안전망 아래
      ctx.fillStyle = '#05030c'; ctx.beginPath(); ctx.ellipse(320, g + 4, 110, 14, 0, 0, TAU); ctx.fill();
      ctx.fillRect(210, g + 4, 220, 400);
      for (const [x, f] of [[196, false], [446, true]]) spr(ctx, V, 'cch-stand', x, g, { flip: f });
      if (m.camY < 0) { line(ctx, 320, g + 6, 320, g + 66, '#d9c6a0', 3); line(ctx, 300, g + 6, 318, g + 40, '#d9c6a0'); }
    }
    if (m.cine && m.globeRise > 0 && m.globeRise < 1 && m.theme !== 'globe') {   // 무대를 뚫고 솟는 철제 구체
      const y = g + 220 - m.globeRise * 360;
      ctx.strokeStyle = '#8a8fa8'; ctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(320, y, 20 + i * 43, 140, 0, 0, TAU); ctx.stroke(); }
      disc(ctx, 320, y, 26, 'rgba(255,240,180,0.8)');
    }
    if (m.helpers > 0 && m.ending) {   // 조수와 관객 모두가 붙잡은 거대한 안전망
      net(ctx, g - 40, m.sag || 0, false);
      const n = Math.round(m.helpers * 14);
      for (let i = 0; i < n; i++) { const left = i % 2 === 0, k = i >> 1; spr(ctx, V, 'cch-pull', (left ? 116 - k * 17 : 524 + k * 17) + Math.sin(G.frame / 7 + i) * 1.5, g - (k % 2) * 4, { flip: !left }); }
    }
  }

  // ---------- 2막 인간 탑 ----------
  function tower(ctx, V, m, d, g) {
    if (!['rise', 'point', 'timber', 'bridge'].includes(m.state)) return;
    const ang = m.state === 'timber' ? d.angle : m.state === 'bridge' ? Math.PI / 2 : 0, flat = ang >= Math.PI / 2;
    const height = m.state === 'rise' ? d.h : AC.TOWER_H;
    for (let r = 0, i = 0; r + 20 < height; r += 38, i++) {
      const x = d.base + d.fall * Math.sin(ang) * (r + 20), y = g - Math.cos(ang) * (r + 20);
      const bounce = m.state === 'bridge' && d.domino >= i * 7 && d.domino < i * 7 + 19 ? Math.sin((d.domino - i * 7) / 6) * 24 : 0;
      mid(ctx, V, flat ? 'cch-flat' : 'cch-link', Math.max(14, Math.min(626, x || d.base)), Math.min(g - 13, y) - Math.max(0, bounce), { rot: flat ? 0 : (d.fall || 1) * ang });
    }
  }

  // ---------- 3막 대포와 링 ----------
  function cannonStage(ctx, G, V, m, d, g) {
    if (!d.cannons) return;
    for (const x of AC.POLES) pole(ctx, x, 150, d.bentPole === x ? 22 : 0);
    if (m.state === 'wave') { fireRing(ctx, 228, g - 66, null, G.frame, true); return; }
    for (const c of d.cannons) cannon(ctx, V, c);
    for (const r of d.rings) {
      line(ctx, r.x, -60, r.x, r.y - 36, '#d9c6a0', 1);
      fireRing(ctx, r.x, r.y, r.turn, G.frame, r.cool === 0 || r.cool > 60);
      if (r.cool <= 0 && m.state === 'fuse') for (let i = 0; i < 6; i++) { const a = G.frame / 6 + i, rr = 16 - i * 2; disc(ctx, r.x + Math.cos(a) * rr * 0.4, r.y + Math.sin(a) * rr, 3, '#ffd45e'); }
    }
    if (m.state === 'fuse' && d.path) d.path.forEach((pt, i) => { if ((i + Math.floor(G.frame / 2)) % 6 < 2) disc(ctx, pt.x, pt.y, 2.5, '#ffb347'); });
    for (const f of d.trail) { const k = f.life / 76; disc(ctx, f.x + Math.sin(G.frame / 3 + f.x) * 2, f.y - (1 - k) * 10, 4 + k * 7, 'rgba(255,' + Math.round(100 + k * 120) + ',60,' + (0.3 + k * 0.5) + ')'); }
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    if (d.bulge) { ctx.fillStyle = '#8a2436'; ctx.beginPath(); ctx.moveTo(d.bulge.x - 46, 0); ctx.quadraticCurveTo(d.bulge.x, 56 * Math.min(1, d.bulge.t / 30), d.bulge.x + 46, 0); ctx.fill(); ctx.stroke(); }
    if (d.cushion) { ctx.fillStyle = '#d8414f'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(d.cushion.x, d.cushion.y, 16 + d.cushion.t * 0.75, 40, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  }

  // ---------- 2페이즈 구체 ----------
  function sphere(ctx, G, V, m, d) {
    const g = ground(), CX = P2.CX, CY = g - P2.RY, RX = P2.RX, RY = P2.RY;
    const sq = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.62);
    const path = () => { ctx.beginPath(); for (let i = 0; i <= 64; i++) { const a = i / 64 * TAU; ctx.lineTo(CX + RX * sq(Math.cos(a)), CY + RY * sq(Math.sin(a))); } ctx.closePath(); };
    ctx.save(); path(); ctx.fillStyle = 'rgba(10,6,28,0.35)'; ctx.fill(); ctx.clip();
    for (let i = 1; i < 8; i++) { ctx.strokeStyle = 'rgba(190,196,230,0.3)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(CX, CY, RX * Math.abs(Math.cos(i / 8 * Math.PI)) + 1, RY, 0, 0, TAU); ctx.stroke(); }
    for (let i = 1; i < 5; i++) line(ctx, CX - RX, CY - RY + i * RY * 0.4, CX + RX, CY - RY + i * RY * 0.4, 'rgba(190,196,230,0.3)', 1.5);
    ctx.restore();
    path(); ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.stroke(); ctx.strokeStyle = '#9aa0c0'; ctx.lineWidth = 5; ctx.stroke();
    for (let i = 0; i < Math.min(3, m.cracks || 0); i++) {
      let x = [CX - 170, CX + 190, CX + 30][i], y = [70, 110, CY - RY + 4][i];
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += [14, -9, 17, -6, 11, 8][k]; y += [9, 13, -5, 15, 6, 12][k]; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    for (const s of d.trail || []) {
      if (s.t >= 34 && s.y > CY + 40) for (let k = 0; k < 2; k++) disc(ctx, s.x + Math.sin(G.frame / 2 + s.x + k) * 3, s.y - 4 - k * 8, 5 - k * 1.5, k ? '#ffd45e' : '#ff7a3d');
      else { ctx.fillStyle = 'rgba(255,' + (s.t < 34 ? 60 : 120) + ',70,' + Math.min(0.8, 0.25 + s.t / 60) + ')'; ctx.fillRect(s.x - 3, s.y - 3, 6, 6); }
    }
    for (const h of d.helpers || []) {
      if (h.down > 0 || h.x === undefined) continue;
      bike(ctx, V, h, h.turned > 0 ? 'hue-rotate(160deg)' : 'hue-rotate(200deg)');
      const len = Math.hypot(CX - h.x, CY - h.y) || 1;
      mid(ctx, V, 'cch-stand', h.x + (CX - h.x) / len * 40, h.y + (CY - h.y) / len * 40, { rot: h.rot, flip: h.face < 0, s: 0.9 });
    }
    if (d.bike) bike(ctx, V, d.bike);
    if (d.spot !== null && d.spot !== undefined) { ctx.fillStyle = 'rgba(255,60,80,0.28)'; ctx.beginPath(); ctx.ellipse(d.spot, g - 1, 34, 7, 0, 0, TAU); ctx.fill(); }
    if (d.bike && d.bike.mode === 'idle' && G.frame % 30 < 20) V.text('▼ 타!', d.bike.x, d.bike.y - 50, 10, '#aef7e6', 'center');
  }
  function bike(ctx, V, bk, filter) {
    const im = V.img('foes/ccp-bike');
    if (!V.ready(im)) return;
    ctx.save(); ctx.translate(bk.x, bk.y); ctx.rotate(bk.rot || 0);
    const loose = bk.mode === 'thrown' || bk.mode === 'sweep' || bk.mode === 'idle';
    ctx.scale(loose ? Math.sign(bk.vx || 1) : bk.face || 1, 1);
    if (filter) ctx.filter = filter;
    ctx.drawImage(im, -im.width / 2, -im.height + 4);
    ctx.restore();
  }

  // ---------- 앙코르의 도구 ----------
  function encoreProps(ctx, G, V, m, d, g) {
    seesaw(ctx, P2.SEESAW_X, g, m.state === 'ring' ? 10 : 0);
    line(ctx, P2.HOOP.x, -40, P2.HOOP.x, P2.HOOP.y - 36, '#d9c6a0', 1);
    fireRing(ctx, P2.HOOP.x, P2.HOOP.y, m.state === 'ring' && d.tilt ? -Math.PI / 2 : null, G.frame, true);
    if (m.state === 'swing' && d.bar) trapeze(ctx, d.bar.x, d.bar.y, P2.PIVOT.x, P2.PIVOT.y); else trapeze(ctx, P2.PIVOT.x + Math.sin(G.frame / 30) * 40, 120, P2.PIVOT.x, P2.PIVOT.y);
    for (const x of [8, 632]) { ctx.fillStyle = INK; ctx.fillRect(x - 8, g - 130, 16, 80); ctx.fillStyle = '#4fc3ff'; ctx.fillRect(x - 4, g - 126, 8, 72); }
    if (m.state === 'ball') ball(ctx, V, d.ballX, g - 46, 46, d.ballX / 46);
    if (d.cannon) cannon(ctx, V, d.cannon);
    for (const s of d.trail || []) disc(ctx, s.x, s.y, 3 + s.life / 4, 'rgba(255,150,60,' + Math.min(1, s.life / 30) + ')');
    for (const o of d.balls || []) disc(ctx, o.x, o.y, 9, o.back ? '#fff2a8' : '#ffd45e', INK);
    const b = find(G);
    if (m.state === 'chain' && d.chain && b) { let px = b.x, py = b.y - 30; for (const pt of d.chain) { line(ctx, px, py, pt.x, pt.y, '#d9c6a0', 3); mid(ctx, V, 'cch-link', pt.x, pt.y); px = pt.x; py = pt.y; } }
  }

  // ---------- 마지막 ----------
  function finalProps(ctx, G, V, m, d, g) {
    if (m.cine && m.tower && !m.ending && !m.clash) {   // 처음 그 꼭대기 발판과 거대한 대포
      line(ctx, 556, g, 556, 62, INK, 8); plank(ctx, 500, 60, 62);
      if (m.bigCannon) { ctx.save(); ctx.translate(470, g - 46); ctx.scale(1.8, 1.8); cannon(ctx, V, { x: 0, y: 0, ang: -Math.PI / 2 - 0.35, kick: m.bigCannon < 1 ? 8 : 0 }); ctx.restore(); }
    }
    if (m.cine) for (let i = 0; i < (m.hoops || 0); i++) if (d.stage === 'show') fireRing(ctx, 320, P2.TOP + 110 + i * 110, Math.PI / 2, G.frame + i * 5, true);
    if (d.stage !== 'climb' || m.ending) return;
    seesaw(ctx, P2.SEESAW_X, g, d.tip);
    for (const [x, y, w] of d.plats || []) plank(ctx, x, y, w);
    trapeze(ctx, P2.BAR.x + (d.swingA || 0), P2.BAR.y, P2.BAR.x, P2.BAR.y - 190);
    P2.HOOPS.forEach((h) => fireRing(ctx, h.x, h.y, Math.PI / 2, G.frame, true));
    if (d.diving) for (let i = 0; i < 3; i++) fireRing(ctx, 320, P2.TOP + 120 + i * 120, Math.PI / 2, G.frame + i * 9, true);
  }

  // ---------- 캐릭터 위 ----------
  function over(ctx, G, V) {
    const m = G.cx, b = m && find(G);
    if (!b) return;
    const g = ground(), d = m.data, p = G.player, intro = m.intro < CM.INTRO, id = intro ? 'intro' : CM.ACTS[m.act].id;
    const h = b.h * b.scale;
    // 중절모와 지팡이
    if (!m.hidden && m.hatOn && !d.face && !m.ragHat && !m.hatAt) {
      ctx.save(); ctx.translate(b.x, b.y - h / 2); if (b.rot) ctx.rotate(b.rot);
      const down = b.forcePose === 'down' || b.forcePose === 'fall';
      mid(ctx, V, 'ccp-hat', down ? -16 * b.dir : 0, down ? -h / 2 + 14 : -h / 2 + 1, { rot: down ? -0.5 * b.dir : 0 });
      ctx.restore();
    }
    if (!m.hidden && m.theme === 'tent' && (intro || (id === 'ball' && d.stage === 'acro'))) {
      if (d.staff === 'bend') { ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(b.x + b.dir * 26, g); ctx.quadraticCurveTo(b.x + b.dir * (26 + d.bend * 34), g - 30, b.x + b.dir * (16 - d.bend * 18), g - 54 + d.bend * 14); ctx.stroke(); }
      else if (!['roll', 'fall', 'cling', 'down'].includes(b.forcePose)) spr(ctx, V, 'ccp-staff', b.x + b.dir * 28, b.y, { rot: d.staff === 'lean' ? -b.dir * 0.4 : 0 });
    }
    if (id === 'ball' && d.face) { ball(ctx, V, b.x, b.y - h * 0.5, 20, Math.sin(G.frame / 8) * 0.3, 8, 3); V.text('앞이 안 보여!', b.x, b.y - h - 16, 10, '#ff9db5', 'center'); }
    // 대포 입구로 빼꼼
    if (m.hidden && id === 'cannon' && d.inside && d.cannons) {
      const c = d.cannons[d.at], mx = c.x + Math.cos(c.ang) * 30, my = c.y + Math.sin(c.ang) * 30;
      if (m.state !== 'fuse' || m.st > 18) { mid(ctx, V, 'circus-normal', mx, my - 6, { s: 0.55 }); mid(ctx, V, 'ccp-hat', mx, my - 24); }
      if (m.state === 'fuse') {
        const k = m.st / m.len, fx = c.x - 20 - 18 * k, fy = c.y - 6 - 20 * k;
        line(ctx, c.x - 20, c.y - 6, fx, fy, '#d9c6a0', 3); disc(ctx, fx, fy, 4 + (G.frame % 4), '#ffd45e');
        if (!c.top) spr(ctx, V, 'cch-stand', c.x < 320 ? c.x - 46 : c.x + 46, g, { flip: c.x > 320 });
      }
    }
    if (d.burnt > 0) for (let i = 0; i < 5; i++) disc(ctx, b.x - 20 + i * 10 + Math.sin(G.frame / 9 + i) * 4, b.y - h - ((G.frame + i * 11) % 30), 5, 'rgba(40,30,40,0.7)');
    // 저글링 공
    const color = { r: '#ff5a6e', b: '#4f8bff', y: '#ffe45c' };
    if (id === 'juggle' && d.stage === 'balls') {
      const held = d.balls.filter((o) => o.st === 'hand');
      held.forEach((o, i) => { const a = d.phase + i / held.length * TAU; disc(ctx, b.x + Math.cos(a) * 34, b.y - h - 6 + Math.sin(a) * 26, 9, color[o.c], INK); });
      for (const o of d.balls) if (o.st !== 'hand') { disc(ctx, o.x, o.y, 9, color[o.c], o.st === 'back' ? '#fff' : INK); disc(ctx, o.x - 3, o.y - 3, 2.5, '#fff'); }
    }
    if (id === 'juggle' && d.stage === 'toss') {
      const t = d.tossT || 0;
      mid(ctx, V, 'cch-toss', b.x + b.dir * Math.min(150, 10 + t * 2.4), b.y - 70 - Math.sin(Math.min(1, t / 100) * Math.PI) * 130, { rot: t * 0.14 });
    }
    // 무대 위의 물건
    for (const o of m.objs) {
      if (o.k === 'shock') { ctx.fillStyle = '#ffe45c'; ctx.beginPath(); ctx.moveTo(o.x - 9, g); ctx.lineTo(o.x, g - 18 - (G.frame % 4)); ctx.lineTo(o.x + 9, g); ctx.closePath(); ctx.fill(); }
      else if (o.k === 'diver') { if (o.t >= o.delay) { if (o.phase === 1) line(ctx, o.x, o.y, o.x + o.vx * 24, o.y + o.vy * 24, 'rgba(255,90,110,0.7)', 2); mid(ctx, V, o.phase ? 'cch-kick' : 'cch-toss', o.x, o.y, { rot: o.phase ? 0 : o.t * 0.3, flip: o.vx < 0 }); } }
      else if (o.k === 'pinwheel') { line(ctx, o.x + Math.cos(o.a) * 30, o.y + Math.sin(o.a) * 30, o.x - Math.cos(o.a) * 30, o.y - Math.sin(o.a) * 30, '#ffe9d8', 7); for (const s of [0, Math.PI]) mid(ctx, V, 'cch-link', o.x + Math.cos(o.a + s) * 30, o.y + Math.sin(o.a + s) * 30, { rot: o.a + s + Math.PI / 2 }); }
      else if (o.k === 'whip') {
        const pts = [1, 2, 3, 4, 5].map((i) => ({ x: o.x + o.dir * Math.cos(o.ang) * i * 56, y: Math.min(g - 16, o.y - Math.sin(o.ang) * i * 56) }));
        let px = o.x, py = o.y;
        pts.forEach((pt, i) => { line(ctx, px, py, pt.x, pt.y, '#ffe9d8', 6); px = pt.x; py = pt.y; if (i === 2 && G.frame % 12 < 6) disc(ctx, pt.x, pt.y, 24, 'rgba(174,247,230,0.4)'); });
        spr(ctx, V, 'cch-pull', o.x, o.y + 22);
        for (const pt of pts) mid(ctx, V, 'cch-link', pt.x, pt.y, { rot: -o.dir * o.ang });
      }
      else if (o.k === 'flung') mid(ctx, V, 'cch-toss', o.x, o.y, { rot: o.t * 0.25 * Math.sign(o.vx || 1) });
      else if (o.k === 'debris') { ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.spin); ctx.fillStyle = INK; ctx.fillRect(-11, -11, 22, 22); ctx.fillStyle = '#c9a56b'; ctx.fillRect(-8, -8, 16, 16); ctx.restore(); }
      else if (o.k === 'hatfly') mid(ctx, V, 'ccp-hat', o.x, o.y + 20, { rot: o.t * 0.3, s: 1.3 });
      else if (o.k === 'capefly') { ctx.fillStyle = '#c22f45'; ctx.strokeStyle = INK; ctx.lineWidth = 2; const w = Math.sin(o.t / 4) * 6; ctx.beginPath(); ctx.moveTo(o.x - 16, o.y); ctx.quadraticCurveTo(o.x, o.y - 12 + w, o.x + 20, o.y - 4); ctx.lineTo(o.x + 14, o.y + 18 + w); ctx.lineTo(o.x - 10, o.y + 12); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    }
    // 떨어지는 추랑이의 불길
    if (id === 'final' && d.diving && d.stage === 'climb' && !m.cine) for (let i = 1; i < 6; i++) disc(ctx, b.x + Math.sin(G.frame + i) * 5, b.y - h / 2 - i * 15, (8 + d.flame * 6) * (1 - i / 7), i < 3 ? 'rgba(255,200,80,0.75)' : 'rgba(255,90,50,0.55)');
    if (id === 'final' && d.stage === 'climb' && d.close && !m.cine) V.text('지금 Z!', p.x, p.y - 56 - (G.frame % 8 < 4 ? 3 : 0), 16, '#ffe45c', 'center');
    // 라그의 불꽃과 중절모
    if (m.ragFire > 0 && !p.hidden) for (let i = 0; i < 4; i++) disc(ctx, p.x - p.facing * (8 + i * 7) + Math.sin(G.frame / 2 + i) * 3, p.y - 16 - i * 3, 7 - i, i < 2 ? 'rgba(255,190,70,0.8)' : 'rgba(255,90,50,0.6)');
    if (m.ragHat) mid(ctx, V, 'ccp-hat', p.x, p.y - 40);
    if (m.hatAt) mid(ctx, V, 'ccp-hat', m.hatAt.x, m.hatAt.y, { rot: m.hatAt.spin });
    if (m.inCannon) { const c = m.inCannon.c; line(ctx, c.x, c.y, c.x + Math.cos(c.ang) * 120, c.y + Math.sin(c.ang) * 120, 'rgba(174,247,230,0.5)', 2); }
  }

  // ---------- 화면 좌표 ----------
  function screen(ctx, G, V) {
    const m = G.cx, b = m && find(G);
    if (!b) return;
    const cam = m.camY || 0;
    if (m.dim > 0) {   // 조명 밖은 어둠
      const early = m.intro < 420;
      const x = early ? 320 : m.lightX, y = (early ? ground() - 30 : m.lightY) + cam, r = m.intro < CM.INTRO ? 70 : 120;
      const gr = ctx.createRadialGradient(x, y, r * 0.5, x, y, r + 90);
      gr.addColorStop(0, 'rgba(4,2,12,0)'); gr.addColorStop(1, 'rgba(4,2,12,' + m.dim * (m.intro < CM.INTRO ? 0.9 : 0.66) + ')');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, V.W, V.H);
      // 천장 꼭대기의 단장은 어둠 속에서도 보임
      if (m.intro >= 90 && m.intro < 180) spr(ctx, V, 'circus-' + (m.intro < 120 ? 'bow' : 'fall'), 320, m.intro < 150 ? 62 : 62 - (m.intro - 150) * 5, { rot: m.intro > 150 ? -(m.intro - 150) / 20 : 0 });
    }
    if (m.hush) {   // 드럼롤만
      ctx.strokeStyle = 'rgba(255,233,168,0.6)'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, V.W - 6, V.H - 6);
      V.text('두두두두두' + '두'.repeat(Math.floor(G.frame / 6) % 4), V.W / 2 + (G.frame % 2 ? 1 : -1), 62, 13, '#ffe9a8', 'center');
    }
    if (!playing(m) || G.state !== 'play') return;
    const id = CM.ACTS[m.act].id, d = m.data;
    const hint = {
      ball: d.stage === 'acro' ? '높은 발차기·낮은 휩쓸기는 점프 · 굴러오는 추랑이는 망치로 되받아치기' : '공 위에 올라타 때리면 비틀 → 반대로 대시 · 공을 여러 번 치면 바람 빠짐',
      juggle: d.stage === 'tower' ? '발판을 밟고 올라 탑 중간 치기 · 쓰러지면 징검다리' : d.stage === 'human' ? '채찍은 빛나는 가운데를 치면 끊어짐' : '공을 쳐서 되돌려 보내기 — 손이 바쁠 때 하나 더!',
      cannon: '대포(위·아래)와 링을 쳐서 길 바꾸기 · ↓ 꾹 = 빈 대포 타기',
      globe: '조수 오토바이를 쳐서 충돌시키기 · 빈 오토바이에 닿으면 직접 운전',
      encore: '시소·링·그네·대포·사슬·되돌린 공 — 어디서든 끊을 수 있음 (늦을수록 큰 피해)',
      final: d.stage === 'climb' ? '시소 → 발판·그네·불타는 링을 타고 위로 · 가까워지면 Z' : '마지막 근접전',
    }[id];
    if (hint) V.text(hint, V.W / 2, 96, 10, '#ffe9a8', 'center');
    if (id === 'encore' && d.len > 0) V.text(d.len + '연속!', V.W / 2, 112, 12 + Math.min(8, d.len), '#ffd45e', 'center');
    if (m.light !== 'both') V.text(m.light === 'rag' ? '★ 조명: 라그 (공격 강화)' : '☆ 조명: 추랑이', 634, 122, 10, m.light === 'rag' ? '#aef7ff' : '#ffe9a8', 'right');
    if (id === 'final' && d.stage === 'climb' && d.diving && b.y + cam < 20) V.text('▲ 내려온다', b.x, 40, 12, '#ff9db5', 'center');
  }

  function sparks(ctx, x, y, t, color, shape) {   // 불꽃놀이 하나 (shape: 점들의 모양)
    if (t < 0 || t > 70) return;
    const k = Math.min(1, t / 30);
    ctx.globalAlpha = 1 - Math.max(0, t - 40) / 30; ctx.fillStyle = color;
    const pts = shape || Array.from({ length: 28 }, (_, i) => [Math.cos(i / 28 * TAU) * (1 + (i % 3) * 0.3), Math.sin(i / 28 * TAU) * (1 + (i % 3) * 0.3)]);
    for (const [dx, dy] of pts) ctx.fillRect(x + dx * k * (shape ? 56 : 40) - 2, y + dy * k * (shape ? 56 : 40) - 2 + Math.max(0, t - 30) * 0.4, shape ? 5 : 4, shape ? 5 : 4);
    ctx.globalAlpha = 1;
  }
  const HAMMER = [], HAT = [];
  for (let x = -1.2; x <= 1.2; x += 0.2) HAMMER.push([x, -1], [x, -0.4]);
  for (let y = -0.4; y <= 1.4; y += 0.2) HAMMER.push([-0.15, y], [0.15, y]);
  for (let y = -1.1; y <= 0.5; y += 0.2) HAT.push([-0.7, y], [0.7, y]);
  for (let x = -0.7; x <= 0.7; x += 0.2) HAT.push([x, -1.1], [x, 0.1]);
  for (let x = -1.4; x <= 1.4; x += 0.2) HAT.push([x, 0.6]);

  function top(ctx, G, V) {
    const m = G.cx, b = m && find(G);
    if (!b) return;
    const p = G.player, cam = m.camY || 0;
    if (m.intro < 90) V.text('두두두두두두…', V.W / 2 + (G.frame % 2 ? 1 : -1), 110, 14, '#f3e3c0', 'center');
    if (m.works) {
      if (m.workAt === undefined) m.workAt = G.frame;
      const age = G.frame - m.workAt;
      for (let i = 0; i < 6; i++) sparks(ctx, 80 + (i * 211) % 500, 60 + (i * 53) % 90, (age + i * 17) % 100, ['#ff5a6e', '#ffd45e', '#4fc3ff', '#aef7e6'][i % 4]);
      if (m.works === 2) {   // 마지막 불꽃: 라그의 망치와 중절모 모양
        if (m.bigAt === undefined) m.bigAt = G.frame;
        const t = (G.frame - m.bigAt) % 90;
        sparks(ctx, 180, 120, t, '#ffd45e', HAMMER); sparks(ctx, 460, 120, t, '#ff9db5', HAT);
      }
    } else { m.workAt = undefined; m.bigAt = undefined; }
    const c = m.clash;
    if (c && c.t < 70) {   // 배경이 까맣게: 두 실루엣과 충돌 지점만 (이 보스전에서 딱 한 번)
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, V.W, V.H);
      ctx.save(); ctx.filter = 'brightness(0) invert(1)';
      spr(ctx, V, 'circus-roll', b.x, b.y + cam, { s: 1.5, rot: 0.6 });
      V.echo({ x: p.x, y: p.y + cam, facing: Math.sign(b.x - p.x) || 1, swing: true, flat: true });
      ctx.restore();
      const r = 6 + c.t * 0.7;
      disc(ctx, c.x, c.y + cam, r, '#fff');
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, far = r + 20 + (i % 3) * 30 + c.t; line(ctx, c.x + Math.cos(a) * r, c.y + cam + Math.sin(a) * r, c.x + Math.cos(a) * far, c.y + cam + Math.sin(a) * far, '#fff', 2); }
    }
    if (c && c.t >= 70) {   // 충격파에 휩쓸려 날아가는 도구들
      const t = c.t - 70;
      ctx.strokeStyle = 'rgba(255,255,255,' + Math.max(0, 1 - t / 60) + ')'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(c.x, c.y + cam, 20 + t * 11, 0, TAU); ctx.stroke();
      ['ccp-ball', 'ccp-barrel', 'ccp-bike', 'ccp-base', 'ccp-staff', 'ccp-hat'].forEach((n, i) => { const a = i / 6 * TAU + 0.4; mid(ctx, V, n, c.x + Math.cos(a) * t * 7, c.y + cam + Math.sin(a) * t * 6, { rot: t * 0.2, s: 0.7 }); });
    }
  }

  window.CIRCUS_VIEW = { camera, under, over, screen, top };
})();
