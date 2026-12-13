/* 와일즈 추랑이 보스전의 그림: 사냥터, 게시판, 접이식 대검, 덫·섬광구슬·뚱발이, 날씨, 큰 글자, 마지막 장면.
   view.js가 camera → under(무대 뒤) → over(캐릭터 위) → screen(화면 좌표) → top(HUD까지 덮음) 순서로 부릅니다. 무대 폭은 화면 폭(640)과 같습니다. */
(function () {
  'use strict';
  const INK = '#24123c', TAU = Math.PI * 2;
  const find = (G) => G.foes.find((f) => f.kind === 'wilds' && (f.hp > 0 || f.state === 'down'));
  const ground = () => window.DATA.GROUND;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const hash = (i, n) => ((i * 7919 + 104729) % n);

  // ---------- 작은 그리기 도구 ----------
  function spr(ctx, V, name, x, y, o) {   // y는 발밑
    const im = V.img('foes/' + name);
    if (!V.ready(im)) return;
    const s = (o && o.s) || 1, w = im.width * s, h = im.height * s;
    ctx.save(); ctx.translate(Math.round(x), Math.round(y - h / 2));
    if (o && o.rot) ctx.rotate(o.rot);
    if (o && o.flip) ctx.scale(-1, 1);
    if (o && o.a !== undefined) ctx.globalAlpha *= o.a;
    ctx.drawImage(im, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  function line(ctx, x0, y0, x1, y1, color, w) { ctx.strokeStyle = color; ctx.lineWidth = w || 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
  function disc(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); ctx.fill(); }
  function ink(ctx, t, x, y, size, color, align) { ctx.font = 'bold ' + size + 'px sans-serif'; ctx.textAlign = align || 'center'; ctx.fillStyle = color || INK; ctx.fillText(t, x, y); }
  // 테두리 있는 굵은 글자
  function big(ctx, t, x, y, size, color, edge, align) {
    ctx.font = '900 ' + size + 'px sans-serif'; ctx.textAlign = align || 'center';
    ctx.lineJoin = 'round'; ctx.strokeStyle = edge || INK; ctx.lineWidth = Math.max(3, size * 0.16); ctx.strokeText(t, x, y);
    ctx.fillStyle = color || '#fff'; ctx.fillText(t, x, y);
  }
  function pill(ctx, x, y, w, h, r, fill, edge) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); }
  }
  function zig(ctx, x0, y0, x1, y1, color, w, seed) {
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0);
    for (let i = 1; i < 7; i++) { const k = i / 7; ctx.lineTo(lerp(x0, x1, k) + (hash(seed + i, 17) - 8), lerp(y0, y1, k) + (hash(seed * 3 + i, 13) - 6)); }
    ctx.lineTo(x1, y1); ctx.stroke();
  }
  function starShape(ctx, x, y, r, fill, edge) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * 0.45 : r; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); }
    ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.stroke(); }
  }

  // ---------- 접이식 대검 ----------
  const SW = { grip: 36, a: 160, b: 251, end: 360, h: 65, s: 0.56 };   // 그림 속 마디 위치와 게임 속 배율
  function segments(len) {   // [그림에서 가져올 시작, 끝]
    if (len === 0) return [[0, 74]];
    if (len === 1) return [[0, SW.a]];
    if (len === 2) return [[0, SW.a], [SW.b, SW.end]];
    if (len === 4) return [[0, SW.a], [SW.a, SW.b], [SW.a, SW.b], [SW.b, SW.end]];
    return [[0, SW.a], [SW.a, SW.b], [SW.b, SW.end]];
  }
  const bladeLen = (len, s) => (segments(len).reduce((n, [a, z]) => n + z - a, 0) - SW.grip) * s;
  // 손 위치 (x, y)에서 dir 방향을 앞으로 a만큼 돌려 그립니다.
  function sword(ctx, V, x, y, dir, w) {
    const im = V.img('foes/mw-sword');
    if (!V.ready(im) || w.hide) return;
    const len = w.len === undefined ? 3 : w.len, k = im.width / SW.end;
    const s = SW.s * (w.grow ? 1 + w.grow * 0.45 : 1);
    ctx.save();
    if (w.stuck) { ctx.beginPath(); ctx.rect(-60, -60, 760, ground() + 60 + (w.stuck > 1 ? 0 : 2)); ctx.clip(); }
    ctx.translate(x, y); ctx.scale(dir, 1); ctx.rotate(w.a || 0);
    if (w.arc) {
      ctx.save(); ctx.globalAlpha = 0.55; ctx.strokeStyle = '#fff'; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(0, 0, bladeLen(len, s) * 0.8, -1.2, -0.05); ctx.stroke(); ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, bladeLen(len, s) * 0.97, -0.9, -0.02); ctx.stroke(); ctx.restore();
    }
    if (w.glow) { ctx.shadowColor = w.glow; ctx.shadowBlur = 16; }
    const tall = SW.h * s * (w.flat ? 1.35 : 1);
    let at = -SW.grip * s;
    segments(len).forEach(([a, z], i) => {
      const bw = (z - a) * s;
      ctx.save();
      if (w.open && i > 0) { ctx.translate(at, 0); ctx.rotate(i % 2 ? -0.34 : 0.34); ctx.translate(-at, 0); }
      if (w.brk && i > 0) { ctx.restore(); at += bw; return; }
      ctx.drawImage(im, a * k, 0, (z - a) * k, im.height, at, -tall / 2, bw + 0.6, tall);
      ctx.restore();
      at += bw;
    });
    ctx.shadowBlur = 0;
    const tip = at;
    if (w.glow) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = w.glow; ctx.globalAlpha = 0.28; ctx.fillRect(14, -tall * 0.28, Math.max(0, tip - 18), tall * 0.56); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
    if (w.light !== undefined) {   // 손잡이에서 칼끝까지 올라가는 하얀 빛
      const to = 14 + (tip - 14) * w.light;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.shadowColor = '#fff'; ctx.shadowBlur = 12; ctx.beginPath(); ctx.moveTo(14, -3); ctx.lineTo(to, -3); ctx.stroke();
      disc(ctx, to, -3, 4 + (w.light >= 1 ? 3 + Math.sin(Date.now() / 60) : 0), '#fff'); ctx.shadowBlur = 0;
    }
    if (w.bolt) for (let i = 0; i < 3; i++) zig(ctx, 16 + i * 14, -tall / 2, tip - i * 26, tall / 2, i ? '#fff27a' : '#ff9d2e', 1.6, i * 11 + Math.floor(Date.now() / 70));
    if (w.drill) for (let i = 0; i < 6; i++) { const u = ((Date.now() / 30 + i * 30) % (tip - 20)) + 20; line(ctx, u, -tall / 2, u - 12, tall / 2, i % 2 ? '#fff' : '#ffd45e', 2); }
    if (w.scrape) for (let i = 0; i < 6; i++) line(ctx, tip - 4, 0, tip - 16 - hash(i + Math.floor(Date.now() / 50), 23), -4 - hash(i * 3, 11), '#ffd45e', 2);
    if (w.crack) for (const sx of [SW.a, SW.b]) { const cx = (sx - SW.grip) * s; if (cx < tip) { line(ctx, cx - 3, -tall / 2, cx + 4, -4, '#c01f1f', 2); line(ctx, cx + 4, -4, cx - 2, tall / 2, '#c01f1f', 2); } }
    if (w.trap) spr(ctx, V, 'mw-trap', tip - 8, 12, { s: 0.7 });
    ctx.restore();
  }
  // 손에 쥐지 않았을 때: 등에 멘 접힌 대검
  const onBack = (b) => ({ a: -2.25, ox: -12, oy: -34, len: 1 });
  function held(ctx, V, b, w) { sword(ctx, V, b.x + b.dir * w.ox, b.y + w.oy, b.dir, w); }

  // ---------- 배경·날씨 ----------
  function sky(ctx, G, V, m) {
    const bg = V.img('bg/hunt'), g = ground();
    if (V.ready(bg)) ctx.drawImage(bg, -40, -14, 720, 360);
    else { ctx.fillStyle = '#7fb4e0'; ctx.fillRect(-40, -14, 720, 360); }
    ctx.fillStyle = '#a5764f'; ctx.fillRect(-40, 344, 720, 30);
    if (!m.weather && !m.freeze) {   // 바람에 날리는 풀잎
      for (let i = 0; i < 14; i++) {
        const x = (hash(i, 641) + G.frame * (1.6 + (i % 4) * 0.5)) % 700 - 30, y = 150 + hash(i * 5, 160) + Math.sin((G.frame + i * 40) / 18) * 8;
        line(ctx, x, y, x + 9, y - 2 + Math.sin(G.frame / 9 + i) * 2, 'rgba(235,250,190,0.75)', 2);
      }
    }
    const clouds = m.clouds || 0;
    if (clouds > 0) {   // 먹구름
      ctx.fillStyle = 'rgba(18,22,44,' + 0.46 * clouds + ')'; ctx.fillRect(-40, -14, 720, 390);
      for (let i = 0; i < 9; i++) { const x = ((i * 92 + G.frame * 0.4) % 800) - 80, y = 6 + hash(i, 34); ctx.globalAlpha = 0.85 * clouds; disc(ctx, x, y, 30, '#3a3f5c'); disc(ctx, x + 34, y + 6, 40, '#343954'); disc(ctx, x + 70, y, 28, '#3a3f5c'); ctx.globalAlpha = 1; }
    }
    void g;
  }
  function rain(ctx, G, m, n) {
    const f = m.freeze ? 40 : G.frame;
    ctx.strokeStyle = m.freeze ? 'rgba(220,240,255,0.95)' : 'rgba(190,220,255,0.6)'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < n; i++) { const x = (hash(i, 700) - f * 3 + 7000) % 700 - 20, y = (hash(i * 7, 380) + f * 13) % 380 - 10; ctx.moveTo(x, y); ctx.lineTo(x - 4, y + (m.freeze ? 7 : 14)); }
    ctx.stroke();
  }
  function weather(ctx, G, V, m, b) {
    const g = ground();
    if (m.hush && m.move === 'final' && !m.freeze) return;   // 빗소리와 음악이 뚝
    if (m.weather === 'rain' || m.freeze) rain(ctx, G, m, 120);
    else if (m.weather === 'thunder') {
      rain(ctx, G, m, 80);
      if (G.frame % 190 < 4) { ctx.fillStyle = 'rgba(255,255,230,0.35)'; ctx.fillRect(0, 0, 640, 360); zig(ctx, hash(Math.floor(G.frame / 190), 600), 0, hash(Math.floor(G.frame / 190) + 7, 600), 140, '#fffbe0', 2, Math.floor(G.frame / 190)); }
    } else if (m.weather === 'sand') {
      ctx.fillStyle = 'rgba(190,140,80,' + (m.sandHide ? 0.66 : 0.3) + ')'; ctx.fillRect(0, 0, 640, 360);
      ctx.strokeStyle = 'rgba(255,225,170,0.55)'; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i < 60; i++) { const x = (hash(i, 760) + G.frame * (7 + (i % 5))) % 760 - 60, y = hash(i * 11, 340) + Math.sin((G.frame + i * 9) / 13) * 5; ctx.moveTo(x, y); ctx.lineTo(x + 18 + (i % 3) * 8, y + 1); }
      ctx.stroke();
    }
    if (m.sandHide && b) {   // 점 눈 두 개와 칼끝 불꽃만
      const d = m.data;
      if (G.frame % 130 > 8) { disc(ctx, b.x - 8, b.y - 36, 4.2, '#0b0613'); disc(ctx, b.x + 8, b.y - 36, 4.2, '#0b0613'); disc(ctx, b.x - 6.6, b.y - 37.6, 1.4, '#fff'); disc(ctx, b.x + 9.4, b.y - 37.6, 1.4, '#fff'); }
      if (d.flame) {
        const f = d.flame, s = 1 + Math.sin(G.frame * 0.7) * 0.18;
        for (const [r, c] of [[13, 'rgba(255,90,30,0.75)'], [8, '#ff9d2e'], [4, '#fff2a8']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(f.x - r * s, f.y); ctx.quadraticCurveTo(f.x, f.y - r * 2.6 * s, f.x + r * s, f.y); ctx.arc(f.x, f.y, r * s, 0, Math.PI); ctx.fill(); }
        ink(ctx, f.low ? '━ 낮게' : '▲ 높이', f.x, f.low ? g + 20 : f.y - 40, 11, '#fff2a8');
      }
    }
  }

  // ---------- 게시판과 의뢰서 ----------
  const REWARD = ['50,000원', '500,000원', '5,000,000원', '50,000,000원'];
  // 의뢰서 한 장. (cx, y)는 위쪽 가운데, s는 크기
  function request(ctx, V, G, cx, y, s, o) {
    ctx.save(); ctx.translate(cx, y); ctx.scale(s, s);
    ctx.fillStyle = INK; ctx.fillRect(-52, -2, 104, 122);
    ctx.fillStyle = '#fff4d8'; ctx.fillRect(-50, 0, 100, 118);
    ink(ctx, o.title || '토벌 의뢰', 0, 13, 11, '#7a3b14');
    ctx.fillStyle = '#e6d2a8'; ctx.fillRect(-30, 18, 60, 48); ctx.strokeStyle = '#7a3b14'; ctx.lineWidth = 1.5; ctx.strokeRect(-30, 18, 60, 48);
    if (o.photo === 'boss') spr(ctx, V, 'wilds-dead', 0, 64, { s: 1 });
    else V.echo({ x: 0, y: 64, facing: 1, swing: false, flat: true });
    ink(ctx, '위험도', 0, 78, 9, '#3a2410');
    const stars = o.stars === undefined ? 5 : o.stars;
    for (let i = 0; i < 5; i++) {
      const x = -26 + i * 13;
      if (i === 0) starShape(ctx, x, 86, 6, '#1d1208');
      else if (i < stars) { starShape(ctx, x + (i % 2), 86 + (i % 2), 6.4, null, '#1452b8'); line(ctx, x - 3, 87, x + 3, 84, '#1452b8', 1); line(ctx, x - 2, 89, x + 4, 87, '#1452b8', 1); }   // 펜으로 그려 넣은 별
    }
    ink(ctx, o.reward || '토벌 보수 50,000원', 0, 108, o.zeros ? 9 : 10, o.zeros ? '#c01f1f' : '#3a2410');
    if (o.stamp) { ctx.save(); ctx.translate(20, 46); ctx.rotate(-0.3); ctx.strokeStyle = '#d61f2c'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 22, 0, TAU); ctx.stroke(); ink(ctx, o.stampText || '수주', 0, 5, 14, '#d61f2c'); ctx.restore(); }
    ctx.restore();
    void G;
  }
  function board(ctx, G, V, m) {
    if (m.board === 'kicked') {
      const k = m.data && m.data.kick;
      if (k) spr(ctx, V, 'mw-board', k.x, k.y, { rot: k.rot });
      return;
    }
    const x = m.boardX, g = ground();
    spr(ctx, V, 'mw-board', x, g + 2);
    if (m.paper) request(ctx, V, G, x, g - 96, 0.62, { stars: m.paper.stars, stamp: m.paper.stamp, reward: m.zeros ? REWARD[m.zeros] : undefined, zeros: m.zeros });
  }

  // ---------- 무대 물건 ----------
  function mountDraw(ctx, V, mt, a) {
    if (!mt) return;
    const bounce = mt.frame >= 1 && mt.frame <= 2 ? Math.abs(Math.sin(Date.now() / 70)) * 3 : 0;
    spr(ctx, V, 'mw-mount' + (mt.frame || 1), mt.x, mt.y + 2 - bounce, { s: 1.12, flip: mt.dir < 0, a });
  }
  function trapDraw(ctx, G, V, t) {
    const g = ground();
    spr(ctx, V, 'mw-trap', t.x, g + 6, { s: 0.95 });
    if (t.grass && !t.sprung) for (const dx of [-12, 10]) { line(ctx, t.x + dx, g - 8, t.x + dx - 5, g - 24, '#5c9b3c', 3); line(ctx, t.x + dx, g - 8, t.x + dx + 6, g - 21, '#77b84c', 3); }
    if (t.sign) { const sx = t.x + 36; spr(ctx, V, 'mw-sign', sx, g + 2, { s: 1.5 }); ink(ctx, '밟지', sx, g - 42, 9, '#3a2410'); ink(ctx, '마시오', sx, g - 31, 9, '#3a2410'); }
    void G;
  }
  function net(ctx, x, y, r, stretch) {
    ctx.save(); ctx.strokeStyle = '#e8d9a8'; ctx.lineWidth = 1.6;
    const w = r * (1 + (stretch || 0) * 0.9);
    ctx.beginPath(); ctx.ellipse(x, y, w, r, 0, 0, TAU); ctx.stroke();
    for (let i = -2; i <= 2; i++) { line(ctx, x + i * w / 3, y - r * 0.9, x + i * w / 3.4, y + r * 0.9, '#e8d9a8', 1.4); line(ctx, x - w * 0.9, y + i * r / 3, x + w * 0.9, y + i * r / 3, '#e8d9a8', 1.4); }
    line(ctx, x, y - r, x, y - r - 90, '#e8d9a8', 2);
    ctx.restore();
  }
  function reticle(ctx, x, y, t) {
    const k = clamp(t / 20, 0, 1), far = (1 - k) * 160;
    ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const a = 13 + far, b = 24 + far; line(ctx, x + dx * a, y + dy * a, x + dx * b, y + dy * b, '#fff', 3); }
    ctx.beginPath(); ctx.arc(x, y, 12 + far * 0.3, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  // ---------- 캐릭터 뒤 ----------
  // 그림은 처음 쓸 때 불러오므로, 첫 장면에 모두 불러 두어 빈 네모가 안 보이게 합니다.
  const ART = ['normal', 'windup', 'swing', 'beckon', 'squat', 'cheer', 'grill', 'flop', 'sit', 'hurt', 'ride', 'dead', 'down', 'focus', 'lunge', 'look', 'potion', 'note', 'pant', 'bareA', 'bareB', 'bareC', 'bareD', 'bareE', 'bareF']
    .map((n) => 'wilds-' + n).concat([1, 2, 3, 4, 5, 6].map((n) => 'mw-mount' + n), ['mw-board', 'mw-chair', 'mw-grill', 'mw-trap', 'mw-sign', 'mw-helmet', 'mw-sword']);
  // 대검을 뒤로 젖히거나 치켜들면 몸 뒤에 그립니다.
  const behind = (w) => !w.pin && Math.cos(w.a || 0) < 0.35;
  function under(ctx, G, V) {
    const m = G.wx, b = find(G);
    if (!m || !b) return;
    for (const n of ART) V.img('foes/' + n);
    const g = ground(), d = m.data;
    sky(ctx, G, V, m);
    board(ctx, G, V, m);
    if (m.intro < window.WILDS.INTRO || m.move === 'ride') spr(ctx, V, 'mw-chair', m.intro < window.WILDS.INTRO ? 462 : 590, g + 2);
    if (m.intro < 300) spr(ctx, V, 'mw-grill', 404, g + 2);
    else if (m.intro >= window.WILDS.INTRO && m.move !== 'final' && m.move !== 'ride' && !m.cine) spr(ctx, V, 'mw-chair', 610, g + 2, { s: 0.85, a: 0.9 });
    if (d.trap) trapDraw(ctx, G, V, d.trap);
    if (d.trapX !== undefined) trapDraw(ctx, G, V, { x: d.trapX, grass: false });
    for (const o of m.objs) {
      if (o.k === 'crack') {   // 움푹 꺼진 바닥과 부채꼴 충격선
        const k = clamp(o.t / 6, 0, 1), fade = clamp((110 - o.t) / 30, 0, 1);
        ctx.save(); ctx.globalAlpha = fade;
        ctx.fillStyle = 'rgba(40,22,14,0.75)'; ctx.beginPath(); ctx.ellipse(o.x, g + 5, 46, 9, 0, 0, TAU); ctx.fill();
        for (let i = 0; i < 9; i++) { const a = -0.12 - i * 0.12, len = (90 + hash(i, 70)) * k; line(ctx, o.x + o.dir * 16, g + 2, o.x + o.dir * (16 + Math.cos(a) * len), g + 2 + Math.sin(a) * len * 0.55, i % 2 ? '#fff' : INK, i % 2 ? 3 : 5); }
        ctx.restore();
      } else if (o.k === 'ringcrack') {
        ctx.save(); ctx.globalAlpha = clamp((120 - o.t) / 40, 0, 1);
        ctx.strokeStyle = INK; for (const r of [30, 62, 100]) { const rr = Math.min(r, o.t * 14); ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(o.x, g + 4, rr, rr * 0.16, 0, 0, TAU); ctx.stroke(); }
        for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = 70 + hash(i, 90); line(ctx, o.x + Math.cos(a) * 30, g - 20 + Math.sin(a) * 22, o.x + Math.cos(a) * r * 1.7, g - 20 + Math.sin(a) * r, INK, 3 + (i % 3) * 2); }
        ctx.restore();
      } else if (o.k === 'lane') { ctx.fillStyle = 'rgba(255,90,90,' + (0.22 + 0.18 * Math.sin(o.t)) + ')'; ctx.fillRect(0, g - 26, 640, 26); }
      else if (o.k === 'trapfx') trapDraw(ctx, G, V, { x: o.x, sprung: true });
    }
    for (const o of m.objs) if (o.k === 'after') {
      ctx.save(); ctx.globalAlpha = 0.42 * (1 - o.t / 14);
      if (o.color) ctx.filter = o.color === '#ff4d4d' ? 'sepia(1) saturate(8) hue-rotate(-40deg)' : o.color === '#ffe45c' ? 'sepia(1) saturate(7)' : 'brightness(2.4)';
      if (o.mount) mountDraw(ctx, V, { x: o.x, y: o.mount.y, frame: 1, dir: o.dir }, 1);
      if (!o.only) spr(ctx, V, 'wilds-' + o.pose, o.x, o.y, { s: 1.15, flip: o.dir < 0 });
      ctx.restore();
    }
    if (d.mount) mountDraw(ctx, V, d.mount);   // 잔상보다 위에 그립니다.
    // 대검을 쓰지 않을 때는 등에 메고 다닙니다.
    if (!m.sw && !b.forceHide && !m.cine && m.intro >= window.WILDS.INTRO) held(ctx, V, b, onBack(b));
    if (m.sw && !b.forceHide && behind(m.sw)) held(ctx, V, b, m.sw);
  }

  // ---------- 캐릭터 위 ----------
  function ragDoll(ctx, G, V, m) {
    const h = m.held, p = G.player;
    if (!h) return;
    const cx = p.x, cy = p.y - p.h / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(h.rot || 0); ctx.translate(-cx, -cy);
    V.echo({ x: p.x, y: p.y, facing: p.facing, swing: false, flat: true });
    ctx.restore();
    if (h.kind === 'net' && !h.free) net(ctx, p.x, cy, 27, h.stretch);
  }
  function over(ctx, G, V) {
    const m = G.wx, b = find(G);
    if (!m || !b) return;
    const g = ground(), p = G.player, d = m.data;
    if (m.sw && !b.forceHide) {
      if (m.sw.pin) { sword(ctx, V, b.x + b.dir * m.sw.ox, g - 40, b.dir, m.sw); }
      else if (!behind(m.sw)) held(ctx, V, b, m.sw);
    }
    if (d.trap && d.trap.sprung && (m.state === 'hang' || m.state === 'toboard')) net(ctx, b.x, b.y - 34, 38, 0);
    ragDoll(ctx, G, V, m);
    if (d.mount && d.mount.frame === 5) mountDraw(ctx, V, d.mount);   // 밟는 뚱발이는 앞에
    if (d.ghost) { ctx.save(); ctx.globalAlpha = 0.55; V.echo({ x: d.ghost.x, y: d.ghost.y, facing: d.ghost.facing, swing: false }); ctx.restore(); }
    if (m.wound && !p.hidden) { const r = 5 + Math.sin(G.frame / 4) * 1.6; disc(ctx, p.x, p.y - 20, r + 3, 'rgba(255,60,60,0.4)'); line(ctx, p.x - r, p.y - 20 - r * 0.6, p.x + r, p.y - 20 + r * 0.6, '#ff2b2b', 3); line(ctx, p.x - r * 0.4, p.y - 20 + r * 0.6, p.x + r * 0.4, p.y - 20 - r * 0.6, '#ff2b2b', 2); }
    if (m.reticle) {
      const r = m.reticle; r.seen = (r.seen || r.t || 0) + 1;
      if (r.on === 'rag') reticle(ctx, p.x, p.y - 20, r.seen);
      else if (r.on === 'ghost') reticle(ctx, r.x, r.y - 20, r.seen);
      else if (r.on === 'back') reticle(ctx, b.x - b.dir * 12, b.y - 30, r.seen);
      else reticle(ctx, b.x + b.dir * 90, b.y - 30, r.seen);
    }
    if (m.confuse > 0 && !p.hidden) for (let i = 0; i < 3; i++) { const a = G.frame / 9 + i * TAU / 3; starShape(ctx, p.x + Math.cos(a) * 16, p.y - p.h - 10 + Math.sin(a) * 4, 5, '#fff27a', INK); }
    if (d.blind && !b.forceHide) for (let i = 0; i < 3; i++) { const a = G.frame / 8 + i * TAU / 3; starShape(ctx, b.x + Math.cos(a) * 22, b.y - 70 + Math.sin(a) * 6, 6, '#ffe45c', INK); }
    // 고기 굽기: 화로와 고기
    if (m.gauge && m.move === 'ride') {
      const gx = clamp(b.x + b.dir * 46, 30, 610);
      spr(ctx, V, 'mw-grill', gx, g + 2);
      drumstick(ctx, gx, g - 46, m.gauge.v, Math.sin(G.frame / 7) * 0.3);
    }
    if (d.lift) { drumstick(ctx, b.x + b.dir * 4, b.y - 92, d.burnt ? 1 : 0.7, -0.5, 1.7); if (!d.burnt) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + G.frame / 30; line(ctx, b.x + b.dir * 4 + Math.cos(a) * 20, b.y - 92 + Math.sin(a) * 20, b.x + b.dir * 4 + Math.cos(a) * 34, b.y - 92 + Math.sin(a) * 34, '#ffd45e', 3); } }
    if (d.brazier) { spr(ctx, V, 'mw-grill', d.brazier.x, d.brazier.y + 16, { s: 0.8 }); drumstick(ctx, d.brazier.x, d.brazier.y - 18, m.gauge ? m.gauge.v : 0.7, Math.sin(G.frame / 5) * 0.4); }
    // 장비(마지막): 투구 옆의 섬광구슬, 금 간 고글
    if (d.gear && m.move === 'final' && !b.forceHide) {
      const hy = b.y - 58;
      if (d.gear >= 1) { flashball(ctx, b.x - 24, hy, false); flashball(ctx, b.x + 24, hy, false); }
      if (d.gear >= 3) { line(ctx, b.x - 8, hy + 10, b.x + 2, hy + 20, '#fff', 1.5); line(ctx, b.x - 2, hy + 13, b.x - 12, hy + 21, '#fff', 1.5); }
    }
    if (d.fuse !== undefined && d.fuse !== null) flashball(ctx, b.x + b.dir * 30, b.y - 66, Math.floor(d.fuse / 6) % 2 === 0, 1.5);
    for (const o of m.objs) {
      if (o.k === 'orb') flashball(ctx, o.x, o.y, o.blink > 0, 1.2);
      else if (o.k === 'shock') { ctx.fillStyle = 'rgba(255,240,210,0.85)'; ctx.beginPath(); ctx.moveTo(o.x - 16, g); ctx.quadraticCurveTo(o.x + o.dir * 8, g - 34, o.x + 16, g); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); }
      else if (o.k === 'meat') drumstick(ctx, o.x, o.y, o.burnt ? 1 : 0.7, o.t * 0.3);
      else if (o.k === 'book') { ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.t * 0.4); ctx.fillStyle = INK; ctx.fillRect(-11, -8, 22, 16); ctx.fillStyle = '#f2e2bd'; ctx.fillRect(-9, -6, 18, 12); ctx.restore(); }
      else if (o.k === 'drop') { disc(ctx, o.x, o.y, 4, '#8fd0ff'); line(ctx, o.x, o.y - 12, o.x, o.y - 2, '#8fd0ff', 3); }
      else if (o.k === 'shard') { ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.t * 0.25); ctx.fillStyle = o.c; ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(5, -6); ctx.lineTo(3, 6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
      else if (o.k === 'splash') { for (let i = -2; i <= 2; i++) line(ctx, o.x, g, o.x + i * o.t * 1.4, g - o.t * (3 - Math.abs(i)) * 0.9, 'rgba(190,225,255,0.85)', 2); }
      else if (o.k === 'glint') { ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.t * 0.1); starShape(ctx, 0, 0, 24 * clamp(1 - o.t / 40, 0.2, 1), '#ffe45c', '#fff'); ctx.restore(); }
      else if (o.k === 'spinsword') sword(ctx, V, o.x, o.y, 1, { a: o.spin, len: 3 });
      else if (o.k === 'fallsword') sword(ctx, V, o.x, o.y - 40, 1, { a: Math.PI / 2, len: 3 });
      else if (o.k === 'bolt') { zig(ctx, o.x + 30, -10, o.x, o.y + 140, '#fff', 7, o.t); zig(ctx, o.x + 30, -10, o.x, o.y + 140, '#fff27a', 3, o.t + 3); }
      else if (o.k === 'trail') {
        if (!o.boom) { line(ctx, o.x - 22, g - 6, o.x + 22, g - 60, 'rgba(255,242,122,0.75)', 3); line(ctx, o.x - 6, g + 1, o.x + 6, g + 1, '#fff27a', 4); }
        else { zig(ctx, o.x, 0, o.x, g, '#fff27a', 9, o.t); zig(ctx, o.x, 0, o.x, g, '#fff', 3, o.t + 2); disc(ctx, o.x, g - 4, 16, 'rgba(255,242,122,0.6)'); }
      }
      else if (o.k === 'dnum') big(ctx, o.text, o.x, o.y, 24, '#ff5353', '#fff');
      else if (o.k === 'small') big(ctx, o.text, o.x, o.y - o.t * 0.5, 14, '#fff', '#c01f1f');
      else if (o.k === 'stamp') { ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(-0.16); const s = o.t < 5 ? 2 - o.t / 5 : 1; ctx.scale(s, s); pill(ctx, -46, -16, 92, 24, 4, 'rgba(255,250,240,0.9)', '#d61f2c'); ink(ctx, o.text, 0, 2, 14, '#d61f2c'); ctx.restore(); }
      else if (o.k === 'warn') {
        const x = o.side > 0 ? 46 : 594, on = Math.floor(o.t / 5) % 2 === 0;
        big(ctx, o.side > 0 ? '▶▶' : '◀◀', x, g - (o.low ? 10 : 76), 26, on ? '#ffe45c' : '#ff6b4a');
        big(ctx, o.low ? '낮게! 점프' : '높게! 바닥에', x + (o.side > 0 ? 26 : -26), g - (o.low ? 40 : 106), 13, '#fff');
      }
    }
    if (m.helmet) spr(ctx, V, 'mw-helmet', m.helmet.x, m.helmet.y + 8, { s: 1.35, rot: m.helmet.rot });
  }
  function drumstick(ctx, x, y, v, rot, s) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(s || 1, s || 1);
    line(ctx, -16, 0, 16, 0, INK, 7); line(ctx, -16, 0, 16, 0, '#fff4e0', 4); disc(ctx, -17, -3, 3.4, '#fff4e0'); disc(ctx, -17, 3, 3.4, '#fff4e0');
    ctx.fillStyle = v > 0.82 ? '#20181a' : v > 0.62 ? '#c0682a' : v > 0.4 ? '#d98a5a' : '#e9a0a0'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(3, 0, 12, 9, 0, 0, TAU); ctx.fill(); ctx.stroke();
    if (v > 0.6 && v <= 0.82) { line(ctx, -3, -4, 7, 4, '#8a4218', 1.5); line(ctx, 2, -6, 10, 1, '#8a4218', 1.5); }
    ctx.restore();
  }
  function flashball(ctx, x, y, blink, s) {
    const r = 7 * (s || 1);
    if (blink) disc(ctx, x, y, r * 2.2, 'rgba(255,255,200,0.6)');
    disc(ctx, x, y, r + 1.5, INK); disc(ctx, x, y, r, blink ? '#fffbe0' : '#b8c4d8'); disc(ctx, x - r * 0.3, y - r * 0.3, r * 0.28, '#fff');
    ctx.fillStyle = INK; ctx.fillRect(x - 3, y - r - 4, 6, 4);
  }

  // ---------- 화면 좌표 ----------
  function bwFilter(ctx, m) {
    if (!m.bw) return;
    ctx.save();
    ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 640, 360);
    if (m.bw > 10) { ctx.globalCompositeOperation = 'difference'; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 640, 360); }
    ctx.restore();
  }
  function shouts(ctx, G, V, m, b) {
    for (const s of m.shouts) {
      const fade = clamp((s.life - s.t) / 10, 0, 1), pop = s.t < 8 ? 1 + (8 - s.t) / 8 * (s.solemn ? 0.4 : 1.2) : 1;
      let x = s.x, y = s.y;
      if (s.rise) y += Math.max(0, 14 - s.t) * 14;
      if (s.fly) { const k = clamp((s.t - 26) / 14, 0, 1); x = lerp(s.x, s.fly.x, k); y = lerp(s.y, s.fly.y, k); }
      if (s.shove) x += s.t < 10 ? (10 - s.t) * 8 : 0;
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(x, y); ctx.rotate(s.tilt || 0); ctx.scale(pop, pop);
      const shake = s.size > 50 && s.t < 22 ? Math.sin(s.t * 2.4) * 3 : 0;
      const color = s.rainbow ? 'hsl(' + ((G.frame * 9) % 360) + ',95%,66%)' : s.color;
      if (s.split) {   // 떠올랐다가 두 동강
        const k = clamp((s.t - 22) / 16, 0, 1);
        for (const [sign, top] of [[-1, true], [1, false]]) {
          ctx.save(); ctx.translate(sign * k * 34, sign * k * 12); ctx.rotate(sign * k * 0.12);
          ctx.beginPath(); ctx.rect(-200, top ? -s.size * 1.3 : -s.size * 0.34, 400, s.size * 0.96); ctx.clip();
          big(ctx, s.text, 0, 0, s.size, color, '#fff'); ctx.restore();
        }
        if (k > 0) line(ctx, -90, -s.size * 0.34, 90, -s.size * 0.34, '#2b2140', 2);
      } else big(ctx, s.text, shake, 0, s.size, color, s.edge || INK);
      ctx.restore();
    }
    void b; void V;
  }
  function gauge(ctx, G, m) {
    const g = m.gauge;
    if (!g) return;
    const x = 170, y = 62, w = 300;
    pill(ctx, x - 8, y - 16, w + 16, 40, 8, 'rgba(30,18,12,0.88)', '#e8c27a');
    const zones = [[0, 0.45, '#e9a0a0', '설익음'], [0.45, 0.62, '#e0a35c', '적당함'], [0.62, 0.82, '#ffd45e', '완벽함'], [0.82, 1, '#4a3f42', '숯덩이']];
    for (const [a, z, c, label] of zones) { ctx.fillStyle = c; ctx.fillRect(x + a * w, y, (z - a) * w - 1, 10); ink(ctx, label, x + (a + z) / 2 * w, y + 21, 10, '#fff'); }
    const nx = x + clamp(g.shown, 0, 1) * w;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(nx, y + 3); ctx.lineTo(nx - 6, y - 10); ctx.lineTo(nx + 6, y - 10); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    void G;
  }
  function screenLayer(ctx, G, V) {
    const m = G.wx, b = find(G);
    if (!m || !b) return;
    const g = ground(), p = G.player;
    weather(ctx, G, V, m, b);
    if (m.dim > 0) {   // 집중 모드: 가장자리가 어두워짐
      const gr = ctx.createRadialGradient(p.x, p.y - 20, 60, p.x, p.y - 20, 320);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,10,' + 0.82 * m.dim + ')');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, 640, 360);
    }
    if (m.crack && m.crack.side) {   // 처박힌 벽 전체에 금
      const x = m.crack.side > 0 ? 640 : 0, s = -m.crack.side;
      ctx.save(); ctx.globalAlpha = clamp(m.crack.t / 30, 0, 1);
      for (let i = 0; i < 9; i++) { const y = 40 + i * 34; zig(ctx, x, 190, x + s * (60 + hash(i, 90)), y, '#fff', 3, i * 7); zig(ctx, x, 190, x + s * (40 + hash(i * 3, 60)), y + 16, INK, 2, i * 5); }
      ctx.restore();
    }
    bwFilter(ctx, m);
    if (m.black > 0) {
      const clash = m.clash;
      ctx.fillStyle = 'rgba(0,0,0,' + (clash ? 0.88 : m.black) + ')'; ctx.fillRect(0, 0, 640, 360);
      if (clash) {   // 맞닿은 곳만 하얗게
        const gr = ctx.createRadialGradient(clash.x, clash.y, 2, clash.x, clash.y, 90);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,250,210,0.85)'); gr.addColorStop(1, 'rgba(255,240,160,0)');
        ctx.fillStyle = gr; ctx.fillRect(clash.x - 90, clash.y - 90, 180, 180);
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + G.frame / 60; line(ctx, clash.x + Math.cos(a) * 12, clash.y + Math.sin(a) * 12, clash.x + Math.cos(a) * (40 + hash(i, 50)), clash.y + Math.sin(a) * (40 + hash(i, 50)), '#fff', 2); }
        rain(ctx, G, m, 90);
        // 검은 화면에서도 날에 가는 금과 벗겨진 헬멧은 보여야 합니다.
        for (let i = 0; i < (clash.crack > 1 ? 7 : clash.crack ? 1 : 0); i++) { const a = (i ? i * 0.9 + 0.4 : 3.6), r = clash.crack > 1 ? 70 + hash(i, 60) : 44; zig(ctx, clash.x, clash.y, clash.x + Math.cos(a) * r, clash.y + Math.sin(a) * r, '#c01f1f', 3, i * 13 + 5); }
        if (m.helmet) spr(ctx, V, 'mw-helmet', m.helmet.x, m.helmet.y + 8, { s: 1.35, rot: m.helmet.rot });
      }
    }
    // 게시판 의뢰서 가까이 보기
    if (m.intro > 190 && m.intro < 300 && m.paper) request(ctx, V, G, 232, 66, 1.35, { stars: m.paper.stars, stamp: m.paper.stamp });
    if (m.move === 'final' && (m.state === 'drag' || m.state === 'vow')) request(ctx, V, G, 320, 56, 1.35, { stars: 5, stamp: true, reward: '토벌 보수 ' + REWARD[m.zeros], zeros: m.zeros });
    if (m.banner) {   // 풍요기 → 이상 기후 발생
      const t = m.banner.t;
      pill(ctx, 190, 96, 260, 46, 6, '#f6e8c4', '#7a3b14'); ink(ctx, '풍 요 기', 320, 128, 26, '#3a7a2c');
      if (t > 14) line(ctx, 244, 118, 244 + Math.min(152, (t - 14) * 14), 114, '#d61f2c', 6);
      if (t > 40) { ctx.save(); ctx.translate(320, 120); ctx.rotate(-0.1); const s = t < 48 ? 2.4 - (t - 40) * 0.175 : 1; ctx.scale(s, s); big(ctx, '이상 기후 발생', 0, 10, 36, '#ff3b3b', '#fff'); ctx.restore(); }
    }
    if (m.note) {   // 수첩 마지막 장
      ctx.save(); ctx.translate(320, 130); ctx.rotate(-0.05);
      pill(ctx, -116, -74, 232, 148, 8, '#fdf3d6', INK);
      for (let i = 0; i < 4; i++) line(ctx, -100, -34 + i * 30, 100, -34 + i * 30, '#b9d0e8', 1.5);
      [['쉬지 말고', -10], ['계속 때리기', 36]].forEach(([text, y], row) => [...text].forEach((c, i) => { ctx.save(); ctx.translate(-((text.length - 1) * 12) + i * 24, y + (hash(i + row * 9, 9) - 4)); ctx.rotate((hash(i * 5 + row, 11) - 5) * 0.05); ink(ctx, c, 0, 0, 26, '#1d2a55'); ctx.restore(); }));
      ctx.restore();
    }
    const d = m.data;
    if (d.request) {   // 거대한 의뢰서
      const k = clamp(d.request.t / 10, 0, 1);
      ctx.save(); ctx.translate(320, 140); ctx.scale(k, 1);
      pill(ctx, -190, -64, 380, 128, 8, '#fff4d8', '#7a3b14'); ink(ctx, '최종 사냥 기술', 0, -18, 24, '#7a3b14'); big(ctx, '있는 거 다 쓰기', 0, 34, 40, '#d61f2c', '#fff');
      ctx.restore();
    }
    if (m.stack) m.stack.forEach((s, i) => {   // 화면 옆에 차곡차곡, 마지막엔 와르르
      let x = 628, y = 70 + i * 25, rot = 0;
      if (s.fall) { s.ft = (s.ft || 0) + 1; y += s.ft * s.ft * 0.4; x -= s.ft * (i - 2) * 1.6; rot = s.ft * (i % 2 ? 0.06 : -0.06); }
      else x += Math.max(0, 8 - s.t) * 16;
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); pill(ctx, -118, -14, 118, 21, 4, '#ffd45e', INK); ink(ctx, s.text, -59, 2, 13, INK); ctx.restore();
    });
    gauge(ctx, G, m);
    if (m.stamina > 0) {   // 화면 밖까지 차오르는 스태미나
      ctx.fillStyle = INK; ctx.fillRect(18, 58, 664 * m.stamina / 2 + 4, 12);
      ctx.fillStyle = '#ffd45e'; ctx.fillRect(20, 60, 660 * m.stamina / 2, 8);
      ink(ctx, '스태미나', 22, 82, 10, '#fff', 'left');
    }
    if (m.speed) {   // 속도계
      const x = 586, y = 190;
      disc(ctx, x, y, 34, INK); disc(ctx, x, y, 30, '#f2ead8');
      for (let i = 0; i <= 8; i++) { const a = Math.PI * 0.75 + i / 8 * Math.PI * 1.5; line(ctx, x + Math.cos(a) * 22, y + Math.sin(a) * 22, x + Math.cos(a) * 28, y + Math.sin(a) * 28, i > 6 ? '#d61f2c' : INK, 2); }
      ink(ctx, 'km/h', x, y + 20, 9, INK);
      const a = Math.PI * 0.75 + clamp(m.speed.v, 0, 1.25) * Math.PI * 1.5;
      if (!m.speed.broken) line(ctx, x, y, x + Math.cos(a) * 24, y + Math.sin(a) * 24, '#d61f2c', 3);
      else { m.speed.fly = (m.speed.fly || 0) + 1; const f = m.speed.fly; line(ctx, x - f * 4, y - f * 6 + f * f * 0.2, x - f * 4 + Math.cos(f) * 22, y - f * 6 + f * f * 0.2 + Math.sin(f) * 22, '#d61f2c', 3); zig(ctx, x - 24, y - 20, x + 22, y + 18, INK, 1.5, 4); }
      disc(ctx, x, y, 4, INK);
    }
    if (m.total) { const s = m.total.pop > 0 ? 1.3 : 1; ctx.save(); ctx.translate(520, 110); ctx.scale(s, s); ink(ctx, '합계', 0, -26, 12, '#fff'); big(ctx, m.total.sum.toLocaleString(), 0, 6, 34, '#ffd45e', '#8a1010'); ctx.restore(); }
    shouts(ctx, G, V, m, b);
    if (m.bubble) {
      const q = m.bubble, at = q.who === 'rag' ? p : b, t = q.text;
      ctx.font = 'bold 12px sans-serif';
      const w = Math.min(620, (ctx.measureText(t).width || t.length * 12) + 22), x = clamp(at.x - w / 2, 8, 632 - w), y = m.black >= 1 && !m.clash ? 150 : clamp(at.y - 108, 26, g - 40);
      pill(ctx, x, y, w, 24, 10, '#fff7ea', INK);
      ink(ctx, t, x + w / 2, y + 17, 12, INK);
    }
    if (m.title) {   // 주황 사선 → '몬스터 헌터' 내려찍기 → '와일즈 추랑이' 튀어 오르기
      const t = m.title.t, k = clamp(t / 10, 0, 1);
      ctx.save(); ctx.translate(320, 160); ctx.rotate(-0.12);
      ctx.fillStyle = '#ff7a1a'; ctx.fillRect(-420, -44, 840 * k, 88);
      ctx.fillStyle = INK; ctx.fillRect(-420, -52, 840 * k, 8); ctx.fillRect(-420, 44, 840 * k, 8);
      if (t > 22) { const s = t < 30 ? 1 + (30 - t) * 0.3 : 1; ctx.save(); ctx.translate(0, -10); ctx.scale(s, s); big(ctx, '몬스터 헌터', 0, 0, 40, '#fff', INK); ctx.restore(); }
      if (t > 46) { const up = Math.max(0, 56 - t) * 12; big(ctx, '와일즈 추랑이', 0, 34 + up, 30, '#ffe45c', INK); }
      ctx.restore();
    }
    const r = m.request;
    if (r) {   // 천천히 내려와 화면에 붙는 의뢰서
      const k = clamp(r.t / 50, 0, 1), y = -180 + (1 - (1 - k) * (1 - k)) * 208;
      ctx.save(); ctx.translate(320, y); ctx.rotate((1 - k) * Math.sin(r.t / 8) * 0.3);
      request(ctx, V, G, 0, 0, 1.9, { photo: 'boss', title: '토벌 의뢰', stars: 5, reward: r.pay ? ' ' : '토벌 보수 50,000원' });
      ctx.restore();
      if (r.stamp) { ctx.save(); ctx.translate(352, y + 96); ctx.rotate(-0.25); ctx.fillStyle = 'rgba(214,31,44,0.92)'; ctx.fillRect(-34, -30, 68, 26); ctx.fillRect(-7, -4, 14, 34); ctx.restore(); }
      if (r.done) big(ctx, '토벌 완료.', 320, 262, 40, '#ff3b3b', '#fff');
      if (r.pay) big(ctx, '획득 보수 50,000원', 320, 298, 24, '#ffd45e', INK);
    }
    if (m.white > 0) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.95, m.white / 12) + ')'; ctx.fillRect(0, 0, 640, 360); }
  }
  function top() {}
  // 대검이 펼쳐질 때마다 화면이 한 단계씩 뒤로 밀려남(월드 좌표)
  function camera(ctx, G) {
    const m = G.wx;
    if (!m || !(m.zoom > 1.001)) return;
    ctx.translate(m.zx, m.zy); ctx.scale(m.zoom, m.zoom); ctx.translate(-m.zx, -m.zy);
  }

  window.WILDS_VIEW = { under, over, screen: screenLayer, top, camera };
})();
