/* 음유시인 추랑이 보스전의 그림과 소리. 규칙은 bard.js.
   view.js가 under(무대 뒤) → over(캐릭터 위) → screen(화면 좌표) → top(HUD까지 덮음) 순서로 부르고,
   bard.js가 내보내는 'bard' 사건은 sound()가 받아 박자에 맞춰 직접 연주합니다. */
(function () {
  'use strict';
  const INK = '#24123c', TAU = Math.PI * 2;
  const find = (G) => G.foes.find((f) => f.kind === 'bard' && (f.hp > 0 || f.state === 'down'));
  const ground = () => window.DATA.GROUND;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const hash = (i, n) => ((i * 7919 + 104729) % n);
  const ART = ['normal', 'tell', 'strum', 'sing', 'nod', 'point', 'panic', 'hurt', 'stun', 'swing', 'squash', 'fly', 'down'].map((p) => 'bard-' + p)
    .concat(['bd-carriage', 'bd-wheel', 'bd-barrel', 'bd-dented', 'bd-seal', 'bd-lute']);
  const GLASS = ['#ff6b8a', '#6bd0ff', '#ffe45c', '#9be37a', '#c9a0ff'];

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
  function oval(ctx, x, y, rx, ry, rot, fill, edge, w) {
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = w || 2; ctx.stroke(); }
  }
  function ink(ctx, t, x, y, size, color, align) { ctx.font = 'bold ' + size + 'px sans-serif'; ctx.textAlign = align || 'center'; ctx.fillStyle = color || INK; ctx.fillText(t, x, y); }
  function big(ctx, t, x, y, size, color, edge) {
    ctx.font = '900 ' + size + 'px sans-serif'; ctx.textAlign = 'center';
    ctx.lineJoin = 'round'; ctx.strokeStyle = edge || INK; ctx.lineWidth = Math.max(3, size * 0.16); ctx.strokeText(t, x, y);
    ctx.fillStyle = color || '#fff'; ctx.fillText(t, x, y);
  }
  function pill(ctx, x, y, w, h, r, fill, edge) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); }
  }
  function poly(ctx, pts, fill, edge) {
    ctx.beginPath(); pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y)); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill(); if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); }
  }
  // 금빛 큰 음표
  function note(ctx, x, y, s, color) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.shadowColor = color; ctx.shadowBlur = 10;
    oval(ctx, -5, 10, 13, 10, -0.35, color, INK, 2.5);
    line(ctx, 6, 8, 6, -24, INK, 7); line(ctx, 6, 8, 6, -24, color, 4);
    ctx.beginPath(); ctx.moveTo(6, -24); ctx.quadraticCurveTo(22, -16, 16, 0); ctx.quadraticCurveTo(18, -12, 6, -14); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }
  // 색유리 기사
  function knight(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    poly(ctx, [[-16, 0], [-14, -30], [0, -36], [14, -30], [16, 0], [4, 0], [0, -12], [-4, 0]], '#6bd0ff', INK);
    poly(ctx, [[-10, -36], [-12, -52], [0, -62], [12, -52], [10, -36]], '#c9a0ff', INK);
    poly(ctx, [[-8, -48], [8, -48], [8, -44], [-8, -44]], INK);
    poly(ctx, [[-26, -38], [-12, -40], [-12, -18], [-19, -8], [-26, -18]], '#ff6b8a', INK);
    line(ctx, 18, -16, 30, -54, INK, 7); line(ctx, 18, -16, 30, -54, '#ffe45c', 3);
    line(ctx, -6, -28, 6, -14, 'rgba(255,255,255,0.8)', 1.5);
    ctx.restore();
  }
  function wave(ctx, x, y, dir) {   // 튕긴 줄에서 나온 흰 칼바람
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.shadowColor = '#fff'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.moveTo(-6, -28); ctx.quadraticCurveTo(24, 0, -6, 26); ctx.quadraticCurveTo(8, 0, -6, -28); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#ffd45e'; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }

  // ---------- 무대 ----------
  function backdrop(ctx, G, V) {
    const bg = V.img('bg/bard');
    if (V.ready(bg)) ctx.drawImage(bg, -40, 0, 720, 360);
    else { ctx.fillStyle = '#6a4a7a'; ctx.fillRect(-40, 0, 720, 360); }
    ctx.fillStyle = '#4a3f5c'; ctx.fillRect(-40, 360, 720, 20);
  }
  // 선술집이 종이 인형극처럼 일어섬
  function tavern(ctx, G, m) {
    if (!(m.tavern > 0)) return;
    const g = ground(), k = m.tavern, len = m.p2 ? window.BARD.BEAT2 : window.BARD.BEAT1, hop = Math.abs(Math.sin(m.clock / len * Math.PI));
    ctx.save(); ctx.translate(320, g); ctx.scale(1, k); ctx.globalAlpha = 0.96;
    poly(ctx, [[-170, 0], [-170, -120], [-190, -120], [0, -190], [190, -120], [170, -120], [170, 0]], '#e9d3a4', '#7a4a20');
    poly(ctx, [[-190, -120], [0, -190], [190, -120]], '#8c2f46', '#7a4a20');
    for (const x of [-120, 0, 120]) { pill(ctx, x - 30, -102, 60, 56, 8, '#ffd45e', '#7a4a20'); line(ctx, x, -102, x, -46, '#7a4a20', 3); line(ctx, x - 30, -74, x + 30, -74, '#7a4a20', 3); }
    pill(ctx, -46, -124, 92, 18, 4, '#7a4a20', INK); ink(ctx, '선 술 집', 0, -111, 12, '#ffe45c');
    for (let i = 0; i < 9; i++) {   // 손님들: 박자마다 들썩
      const x = -152 + i * 38, y = -14 - (i % 2 ? hop : 1 - hop) * 12;
      disc(ctx, x, y - 16, 10, '#5a3a52'); poly(ctx, [[x - 12, 0], [x - 10, y - 8], [x + 10, y - 8], [x + 12, 0]], '#5a3a52');
      if (i % 3 === 0) { pill(ctx, x + 10, y - 24, 9, 11, 2, '#e8b04a', INK); disc(ctx, x + 14.5, y - 25, 4, '#fff6d0'); }
    }
    ctx.restore();
  }
  // 영웅담 따라 하기: 색유리 창과 여덟 칸
  function glass(ctx, G, V, m) {
    if (!(m.glass > 0)) return;
    const d = m.data;
    ctx.save(); ctx.globalAlpha = m.glass * 0.94;
    ctx.beginPath(); ctx.moveTo(154, 200); ctx.lineTo(154, 110); ctx.quadraticCurveTo(170, 24, 320, 16); ctx.quadraticCurveTo(470, 24, 486, 110); ctx.lineTo(486, 200); ctx.closePath();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#2b1f52'; ctx.fillRect(150, 10, 340, 200);
    for (let i = 0; i < 46; i++) {
      const x = 154 + hash(i, 331), y = 16 + hash(i * 7, 184);
      poly(ctx, [[x, y - 22], [x + 24, y + hash(i, 9)], [x - 4 - hash(i, 7), y + 22], [x - 22, y - 2]], GLASS[i % GLASS.length] + '3c', '#1a1230');
    }
    ctx.restore();
    ctx.strokeStyle = '#e8c15a'; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke();
    if (d.pattern) {
      const eighth = (m.p2 ? window.BARD.BEAT2 : window.BARD.BEAT1) / 2;
      const from = d.turn ? d.from : d.demo, cur = from !== undefined && from !== null ? (m.clock - from) / eighth : -1;
      for (let i = 0; i < 8; i++) {
        const x = 176 + i * 41, y = 168;
        const mine = d.turn && d.lit.includes(i);
        const demo = d.demo !== null && d.demo !== undefined && d.pattern.includes(i) && cur >= i - 0.3;
        const fresh = demo && cur < i + 1;
        const color = mine ? '#fff27a' : fresh ? '#ffffff' : demo ? '#7ec8ff' : 'rgba(30,20,60,0.85)';
        poly(ctx, [[x, y - (fresh ? 20 : 16)], [x + (fresh ? 17 : 13), y], [x, y + (fresh ? 20 : 16)], [x - (fresh ? 17 : 13), y]], color, '#e8c15a');
        if (mine || demo) note(ctx, x + 1, y + 1, 0.42, mine ? '#ff9d2e' : '#2b6fd6');
        else ink(ctx, i % 2 ? '·' : String(i / 2 + 1), x, y + 4, 11, '#b9aee0');
      }
      if (cur >= -0.2 && cur < 8) { const x = 176 + clamp(cur, 0, 7.6) * 41; line(ctx, x, 140, x, 196, '#ff5a5a', 2.5); poly(ctx, [[x - 6, 138], [x + 6, 138], [x, 147]], '#ff5a5a', INK); }
      if (d.turn) ink(ctx, 'Z로 똑같이!', 320, 210, 13, '#fff27a');
    }
    ctx.restore();
  }
  function wantedMark(ctx, G, V, m) {
    const g = ground(), c = m.circle;
    if (!c) return;
    const on = !c.lock || Math.floor(G.frame / 3) % 2 === 0;
    oval(ctx, c.x, g + 2, c.r, c.r * 0.24, 0, on ? 'rgba(214,31,44,0.28)' : 'rgba(255,240,240,0.35)', '#d61f2c', 3);
    pill(ctx, c.x - 40, 96, 80, 34, 5, '#f2e2bd', '#7a4a20');
    ink(ctx, '현 상 수 배', c.x, 108, 9, '#7a1a1a'); ink(ctx, c.bounty.toLocaleString(), c.x, 124, 14 + (c.bounty > 999 ? 3 : 0), '#d61f2c');
    line(ctx, c.x, 130, c.x, g - 8, 'rgba(214,31,44,0.45)', 1.5);
  }
  function carriage(ctx, G, V, m) {
    const c = m.carriage, g = ground();
    if (!c) return;
    const im = V.img('foes/bd-carriage');
    spr(ctx, V, 'bd-carriage', c.x, g + 3 - (c.state === 'back' ? (c.hop || 0) * 0.12 : (Math.floor(m.t / 5) % 2 && c.v ? 1 : 0)), { flip: c.dir > 0 });
    if (V.ready(im) && c.lit > 0) {   // 창문이 박자대로 켜짐
      const w = im.width, h = im.height, sx = c.dir > 0 ? -1 : 1;
      for (let i = 0; i < Math.min(2, c.lit); i++) {
        const rx = -w / 2 + w * (i ? 0.595 : 0.345);
        ctx.fillStyle = c.lit >= 3 && Math.floor(G.frame / 4) % 2 ? 'rgba(255,250,200,0.95)' : 'rgba(255,205,80,0.85)';
        ctx.fillRect(c.x + (sx > 0 ? rx : -rx - w * 0.19), g + 3 - h + h * 0.285, w * 0.19, h * 0.21);
      }
    }
    if (c.state !== 'wait') for (let i = 0; i < 3; i++) disc(ctx, c.x - c.dir * (58 + i * 16), g - 4 - hash(i + Math.floor(G.frame / 4), 9), 8 - i * 2, 'rgba(225,210,200,0.55)');
    if (c.state === 'back') {   // 땅을 찍는 뒷바퀴
      const wx = c.x - c.dir * 40, y = g + 3 - (c.hop || 0) * 0.4;
      spr(ctx, V, 'bd-wheel', wx, y, { rot: G.frame * 0.3 * c.dir });
      if ((c.hop || 0) < 9) oval(ctx, wx, y - 20, 26, 26, 0, null, '#fff27a', 3);
    }
  }

  function under(ctx, G, V) {
    const m = G.bd, b = find(G);
    if (!b) return;
    for (const n of ART) V.img('foes/' + n);
    backdrop(ctx, G, V);   // 대화 중(싸움 전)에도 성문 앞
    if (!m) return;
    if (m.torches) for (const x of [18, 622]) {   // 2페이즈 횃불
      const g = ground();
      line(ctx, x, g, x, g - 110, '#5a3a20', 6);
      for (let i = 0; i < 4; i++) { const h = 30 - i * 6 + Math.sin(G.frame / 3 + i + x) * 4; oval(ctx, x + Math.sin(G.frame / 5 + i) * 3, g - 110 - h / 2, 11 - i * 2.4, h / 2, 0, ['#c8341c', '#ff7a1a', '#ffc23c', '#fff3b0'][i]); }
    }
    glass(ctx, G, V, m);
    tavern(ctx, G, m);
    wantedMark(ctx, G, V, m);
    carriage(ctx, G, V, m);
  }

  // ---------- 캐릭터 위 ----------
  function over(ctx, G, V) {
    const m = G.bd, b = find(G);
    if (!m || !b) return;
    const g = ground(), d = m.data, p = G.player;
    const len = m.p2 ? window.BARD.BEAT2 : window.BARD.BEAT1;
    if (d.glint > 0) { disc(ctx, b.x + b.dir * 18, b.y - 28, d.glint * 2.2, 'rgba(255,255,255,0.85)'); line(ctx, b.x + b.dir * 18 - 30, b.y - 28, b.x + b.dir * 18 + 30, b.y - 28, '#fff', 3); }
    for (const o of m.objs) {
      if (o.k === 'note') { for (let i = 1; i < 4; i++) disc(ctx, o.x - o.vx * i * 2.6, g - 22 + Math.sin((o.t - i * 2) / 3) * 4, 7 - i * 1.6, 'rgba(255,225,120,0.5)'); note(ctx, o.x, g - 24 + Math.sin(o.t / 3) * 4, 1.25, o.friendly ? '#fff6c8' : '#ffc23c'); if (!o.friendly) oval(ctx, o.x - 6, g - 12, 16, 13, 0, null, '#fff', 1); }
      else if (o.k === 'barrel') { if (o.fast) for (let i = 0; i < 3; i++) line(ctx, o.x - o.vx * (4 + i), g - 8 - i * 10, o.x - o.vx * (9 + i), g - 8 - i * 10, '#ffe0a0', 2); spr(ctx, V, 'bd-barrel', o.x, g + 2, { rot: o.t * o.vx * 0.06 }); }
      else if (o.k === 'dented') { spr(ctx, V, 'bd-dented', o.x, g + 2); big(ctx, '▲', o.x, g - 42 - Math.abs(Math.sin(o.t / 6)) * 5, 12, '#aef7e6'); }
      else if (o.k === 'flyer') spr(ctx, V, 'bd-dented', o.x, o.y + 17, { rot: o.t * 0.5 });
      else if (o.k === 'slash') wave(ctx, o.x, g - 26, Math.sign(o.vx));
      else if (o.k === 'knight') knight(ctx, o.x, o.y, 1);
      else if (o.k === 'solfa') {
        const q = clamp(o.t / o.fly, 0, 1), name = window.BARD.SCALE[d.n] || '';
        oval(ctx, o.tx, g - 22, 16 + (1 - q) * 44, 16 + (1 - q) * 44, 0, null, q > 0.9 ? '#fff' : '#fff27a', 2.5);   // 좁아지는 원이 닿을 때 치기
        oval(ctx, o.tx, g - 22, 16, 16, 0, null, 'rgba(255,242,122,0.6)', 2);
        if (o.shape === 'note') note(ctx, o.x, o.y, 1.2, '#ffc23c');
        else if (o.shape === 'barrel') spr(ctx, V, 'bd-barrel', o.x, o.y + 17, { rot: o.t * 0.3 });
        else if (o.shape === 'seal') spr(ctx, V, 'bd-seal', o.x, o.y + 28, { s: 0.6 });
        else if (o.shape === 'wheel') spr(ctx, V, 'bd-wheel', o.x, o.y + 20, { rot: o.t * 0.4 });
        else if (o.shape === 'knight') knight(ctx, o.x, o.y + 22, 0.75);
        else wave(ctx, o.x, o.y, Math.sign(o.tx - o.x0));
        big(ctx, name, o.x, o.y - 34, 18, '#fff27a');
      }
      else if (o.k === 'shard') {
        if (o.wheel) spr(ctx, V, 'bd-wheel', o.x, o.y + 20, { rot: o.t * 0.4 });
        else { ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.t * 0.25); poly(ctx, [[-6, -3], [5, -6], [3, 6]], o.c, INK); ctx.restore(); }
      }
    }
    // 낙하하는 왕실 인장 / 찍힌 자국
    if (d.drop > 0 && m.circle) spr(ctx, V, 'bd-seal', m.circle.x, g + 4 - d.drop * 16);
    if (m.stamp && !m.stamp.end) {
      const x = m.stamp.x, t = m.stamp.t;
      for (let i = 0; i < 12; i++) disc(ctx, x + (i - 5.5) * (10 + Math.min(t, 8)), g + 1 - (i % 3) * 2 - Math.max(0, 14 - t) * (i % 4), 6 - (i % 3), '#b3202c');
      spr(ctx, V, 'bd-seal', x, g + 4, { a: clamp((40 - t) / 10, 0, 1) });
    }
    // 마지막 마침표
    if (d.dot) {
      const r = 8 + d.dot.k * 26;
      disc(ctx, d.dot.x, d.dot.y, r + 4, 'rgba(255,255,255,0.8)'); disc(ctx, d.dot.x, d.dot.y, r, '#0d0816');
    }
    void p; void len;
  }

  // ---------- 화면 좌표 ----------
  function score(ctx, G, m) {   // 네 칸 양피지 악보와 깃펜
    const len = m.p2 ? window.BARD.BEAT2 : window.BARD.BEAT1;
    const at = (m.clock / len) % 4, beat = Math.floor(at), x0 = 236, y = 343, w = 42;
    pill(ctx, x0 - 8, y - 3, w * 4 + 16, 21, 5, '#f2e2bd', '#7a4a20');
    disc(ctx, x0 - 9, y + 7.5, 7, '#d9bf8a'); disc(ctx, x0 + w * 4 + 9, y + 7.5, 7, '#d9bf8a');
    for (let i = 0; i < 4; i++) {
      const on = i === beat, hit = on && (at - beat) < 0.3;
      pill(ctx, x0 + i * w + 2, y, w - 4, 15, 3, on ? (i === 2 ? '#d61f2c' : i === 3 ? '#8fb8d8' : '#ffd45e') : i === 2 ? '#e6a9a0' : 'rgba(122,74,32,0.15)', hit ? '#fff' : null);
      ink(ctx, ['하나', '둘', m.p2 ? '셋!' : '셋 ♪', m.p2 ? '넷' : '빈틈'][i], x0 + i * w + w / 2, y + 11, 9, on ? INK : '#7a4a20');
    }
    const qx = x0 + at * w, qy = y - 3 - Math.abs(Math.sin(at * Math.PI)) * 6;
    line(ctx, qx, qy, qx + 9, qy - 16, INK, 3); line(ctx, qx, qy, qx + 9, qy - 16, '#fff', 1.5); oval(ctx, qx + 8, qy - 14, 3, 7, 0.55, '#c01f3a', INK, 1);
    const names = ['류트', '탬버린', '피리', '큰북', '합창'], need = [0, 1, 3, 5, 7];
    names.forEach((n, i) => { const lit = m.combo >= need[i]; pill(ctx, 420 + i * 40, 345, 37, 13, 4, lit ? '#ffd45e' : 'rgba(20,12,36,0.6)', lit ? INK : null); ink(ctx, n, 438.5 + i * 40, 355, 9, lit ? INK : '#7d7398'); });
  }
  function scroll(ctx, G, m, b) {   // 두루마리 체력바
    if (m.barGone) return;
    const k = m.intro >= window.BARD.INTRO ? 1 : m.title ? clamp((m.title.t - 100) / 30, 0, 1) : 0;
    if (k <= 0) return;
    const w = 330 * k, x = 320 - w / 2, y = 323;
    pill(ctx, x, y, w, 15, 3, '#f2e2bd', '#7a4a20');
    ctx.fillStyle = b.p2 ? '#c8341c' : '#b3414f'; ctx.fillRect(x + 4, y + 3, (w - 8) * clamp(b.hp / b.max, 0, 1), 9);
    for (const ex of [x, x + w]) { pill(ctx, ex - 6, y - 3, 12, 20, 5, '#d9bf8a', '#7a4a20'); }
    if (k >= 1) big(ctx, window.DATA.BOSSES.bard.name + (b.p2 ? ' · 몹시 빠르게!' : ''), 320, 334, 10, '#ffe9b0', INK);
  }
  function title(ctx, G, V, m) {
    const t = m.title.t, fade = t > 108 ? clamp((124 - t) / 16, 0, 1) : 1;
    if (fade <= 0) return;
    ctx.save(); ctx.globalAlpha = fade;
    const grow = clamp(t / 24, 0, 1);
    ctx.lineCap = 'round';
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {   // 금박 덩굴
      const ox = 320 - sx * 312, oy = 180 - sy * 172;
      ctx.strokeStyle = '#e8c15a'; ctx.lineWidth = 4; ctx.beginPath();
      for (let i = 0; i <= 30 * grow; i++) { const x = ox + sx * i * 9, y = oy + sy * Math.sin(i / 3) * 9; ctx[i ? 'lineTo' : 'moveTo'](x, y); }
      ctx.stroke(); ctx.beginPath();
      for (let i = 0; i <= 14 * grow; i++) { const y = oy + sy * i * 10, x = ox + sx * Math.sin(i / 2) * 9; ctx[i ? 'lineTo' : 'moveTo'](x, y); }
      ctx.stroke();
      for (let i = 3; i <= 30 * grow; i += 5) oval(ctx, ox + sx * i * 9, oy + sy * (Math.sin(i / 3) * 9 + 9), 7, 3.5, sx * sy * 0.6, '#f6d97c', '#8a6a1c', 1);
    }
    ctx.lineCap = 'butt';
    const name = [...'음유시인 추랑이'];
    pill(ctx, 150, 112, 340, 62, 8, 'rgba(30,18,40,0.86)', '#e8c15a');
    name.forEach((c, i) => { if (t < 16 + i * 8) return; const s = t < 22 + i * 8 ? 1.5 : 1; ctx.save(); ctx.translate(320 + (i - 3.5) * 37, 156); ctx.scale(s, s); big(ctx, c, 0, 0, 33, '#ffe9b0', '#5a2a10'); ctx.restore(); });
    if (t >= 86) {   // 붉은 밀랍 도장
      const s = t < 92 ? 2.2 - (t - 86) * 0.2 : 1;
      ctx.save(); ctx.translate(470, 176); ctx.scale(s, s); ctx.rotate(-0.2);
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; disc(ctx, Math.cos(a) * 19, Math.sin(a) * 19, 7, '#a81c2a'); }
      disc(ctx, 0, 0, 22, '#c4283a'); oval(ctx, 0, 0, 15, 15, 0, null, '#8a121e', 2); ink(ctx, '♪', 0, 8, 22, '#ffd0c8');
      ctx.restore();
    }
    ctx.restore();
  }
  function screenLayer(ctx, G, V) {
    const m = G.bd, b = find(G);
    if (!m || !b) return;
    const p = G.player, g = ground();
    if (m.gray > 0 || m.bw > 0) {   // 흑백
      ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.globalAlpha = m.bw > 0 ? 1 : m.gray; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 640, 360);
      if (m.bw > 12) { ctx.globalCompositeOperation = 'difference'; ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 640, 360); }
      ctx.restore();
    }
    if (m.title) title(ctx, G, V, m);
    scroll(ctx, G, m, b);
    if (m.intro >= window.BARD.INTRO && !m.cine) score(ctx, G, m);
    if (m.prompt) { const s = 1 + Math.abs(Math.sin(G.frame / 8)) * 0.18; ctx.save(); ctx.translate(320, 120); ctx.scale(s, s); big(ctx, '지금!  [Z]', 0, 0, 44, '#fff', '#0d0816'); ctx.restore(); }
    for (const s of m.shouts) {
      const fade = clamp((s.life - s.t) / 10, 0, 1), pop = s.t < 8 ? 1 + (8 - s.t) / 10 : 1;
      ctx.save(); ctx.globalAlpha = fade; ctx.translate(s.x, s.y); ctx.rotate(s.tilt || 0); ctx.scale(pop, pop); big(ctx, s.text, 0, 0, s.size, s.color, s.edge); ctx.restore();
    }
    if (m.bubble) {
      const q = m.bubble, at = q.who === 'rag' ? p : b, t = q.text;
      ctx.font = 'bold 12px sans-serif';
      const w = Math.min(620, (ctx.measureText(t).width || t.length * 12) + 22), x = clamp(at.x - w / 2, 8, 632 - w), y = clamp(at.y - 104, 26, g - 40);
      pill(ctx, x, y, w, 24, 10, '#fff4d8', '#7a4a20');
      ink(ctx, t, x + w / 2, y + 17, 12, INK);
    }
    if (m.stamp && m.stamp.end) {   // 영웅담의 마지막 줄: 망치 밀랍 도장 '끝'
      const t = m.stamp.t, s = t < 8 ? 2.6 - t * 0.2 : 1;
      ctx.save(); ctx.translate(320, 150); ctx.scale(s, s); ctx.rotate(-0.14);
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; disc(ctx, Math.cos(a) * 52, Math.sin(a) * 52, 13 + hash(i, 5), '#a81c2a'); }
      disc(ctx, 0, 0, 56, '#c4283a'); oval(ctx, 0, 0, 44, 44, 0, null, '#8a121e', 3);
      pill(ctx, -20, -36, 40, 20, 4, '#8a121e'); line(ctx, 0, -18, 0, 2, '#8a121e', 8);
      big(ctx, '끝', 0, 34, 34, '#ffe9b0', '#5a0a12');
      ctx.restore();
    }
  }
  function top(ctx, G) {
    const m = G.bd;
    if (m && m.white > 0 && find(G)) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.95, m.white / 12) + ')'; ctx.fillRect(0, 0, 640, 360); }
  }

  // ---------- 소리 ----------
  // 곡은 bard.js의 박자(16분음표마다 오는 step)에 맞춰 여기서 직접 연주합니다.
  const MELODY = [
    [62, 0, 65, 67, 69, 0, 69, 67], [67, 0, 64, 67, 72, 0, 71, 67], [69, 0, 74, 72, 69, 0, 67, 65], [64, 0, 69, 0, 64, 65, 64, 60],
    [65, 0, 69, 72, 77, 0, 76, 72], [76, 0, 72, 67, 64, 0, 67, 72], [74, 72, 69, 72, 67, 69, 65, 64], [62, 0, 69, 0, 62, 0, 74, 0],
  ];
  const ROOT = [38, 36, 38, 33, 41, 36, 38, 38];
  const CHORD = [[62, 65, 69], [60, 64, 67], [62, 65, 69], [57, 60, 64], [60, 65, 69], [60, 64, 67], [62, 65, 69], [62, 65, 69]];
  let band = null, out = null, ctxA = null, key = 0;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function setup(audio, muted) {
    if (ctxA !== audio) { ctxA = audio; out = audio.createGain(); out.connect(audio.destination); band = window.MUSIC.makeBand(audio, out); }
    out.gain.value = muted ? 0 : 0.5;
  }
  function beep(t, f, dur, type, vol, slide) {
    const o = ctxA.createOscillator(), g = ctxA.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur);
  }
  function music(e, t, G) {
    const s = e.step, bar = Math.floor(s / 16) % 8, i = s % 16, lv = Math.max(e.level, e.p2 ? 3 : 0);
    const soft = G.bd && G.bd.move && G.bd.move.id === 'echo' ? 0.4 : 1;   // 따라 하기 때는 작게
    const up = key;
    if (i % 2 === 0) {
      const m = MELODY[bar][i / 2];
      if (m) { band.lute(t, m + up, 0.24 * soft, 0.1, 0.8); if (lv >= 3) band.flute(t, m + 12 + up, 0.17, 0.09 * soft, -0.25); }
    }
    if (i === 0) band.frame(t, 0.4);
    if (i === 4) band.tabor(t, 0.11);
    if (i === 8) { band.frame(t, 0.62); band.timp(t, ROOT[bar] + up, 0.35); }
    if (i === 12) band.tabor(t, 0.04);
    if (i === 0 || i === 8) band.lute(t, ROOT[bar] + 12 + up, 0.2 * soft, -0.2, 1);
    if (lv >= 1 && i % 4 === 2) band.tamb(t, 0.06);
    if (lv >= 5 && (i === 0 || i === 12)) band.timp(t, ROOT[bar] + up, 0.4);
    if (lv >= 7 && i === 0) band.choir(t, CHORD[bar].map((n) => n + up), 1.1, 0.035 * soft);
    if (lv >= 9 && (i === 0 || i === 8)) band.horn(t, ROOT[bar] + 24 + up, 0.35, 0.04, 0.3);
    if (e.p2) {
      if (i % 2 === 1) band.tabor(t, 0.035);
      if (i % 4 === 2) band.fiddle(t, CHORD[bar][(i >> 2) % 3] + 12 + up, 0.12, 0.05, -0.4);
    }
  }
  const FX = {
    clop: (t) => { beep(t, 190, 0.05, 'square', 0.05, 0.6); beep(t + 0.09, 150, 0.05, 'square', 0.04, 0.6); band.frame(t, 0.12); },
    knock: (t) => { beep(t, 340, 0.07, 'triangle', 0.16, 0.5); band.frame(t, 0.3); },
    pluck: (t, n) => { [62, 66, 69].forEach((m, i) => band.lute(t + i * 0.07, m + n * 2, 0.26, 0, 1)); },
    harp: (t) => { [62, 66, 69, 74, 78, 81, 86, 90].forEach((m, i) => band.lute(t + i * 0.055, m, 0.2, (i - 4) / 6, 1.4)); },
    drum: (t) => { band.timp(t, 38, 0.55); },
    slam: (t) => { band.timp(t, 31, 0.8); band.crash(t, 0.14); beep(t, 70, 0.5, 'sawtooth', 0.13, 0.5); beep(t, 1180, 0.5, 'triangle', 0.035, 1); },
    paper: (t) => { for (let i = 0; i < 4; i++) band.snare(t + i * 0.05, 0.05); },
    click: (t) => { beep(t, 1500, 0.04, 'square', 0.07, 0.8); beep(t, 800, 0.05, 'triangle', 0.09, 0.8); },
    start: (t) => { band.crash(t, 0.12); band.timp(t, 38, 0.6); },
    sag: (t) => { beep(t, 310, 0.38, 'sawtooth', 0.07, 0.35); },
    good: (t, n) => { [74, 78, 81].forEach((m, i) => band.lute(t + i * 0.012, m + Math.min(4, n >> 2), 0.22, 0.3, 0.7)); },
    twang: (t) => { beep(t, 196, 0.5, 'sawtooth', 0.07, 0.9); beep(t, 73, 0.7, 'triangle', 0.2, 0.92); band.timp(t, 33, 0.5); for (let i = 1; i < 5; i++) band.frame(t + i * 0.07, 0.16); },
    creak: (t) => { beep(t, 170, 0.24, 'sawtooth', 0.04, 2.1); },
    ding: (t) => { beep(t, 1568, 0.6, 'sine', 0.13); beep(t, 3136, 0.3, 'sine', 0.035); },
    belly: (t) => { beep(t, 170, 0.22, 'sine', 0.24, 0.35); beep(t + 0.18, 95, 0.4, 'sawtooth', 0.08, 0.65); },
    hey: (t) => { [62, 69].forEach((m) => band.reed(t, m, 0.16, 0.05, 0.2)); band.clap(t, 0.12); },
    roll: (t) => { for (let i = 0; i < 4; i++) band.timp(t + i * 0.14, 36, 0.24); },
    dent: (t) => { band.snare(t, 0.16); beep(t, 130, 0.16, 'square', 0.09, 0.5); },
    crack: (t) => { band.snare(t, 0.2); band.crash(t, 0.08); beep(t, 300, 0.3, 'sine', 0.09, 3); },
    foam: (t) => { band.hat(t, 0.16, true); band.crash(t, 0.1); beep(t, 120, 0.2, 'square', 0.08, 0.5); },
    coin: (t, n) => { beep(t, 1250 + n * 160, 0.06, 'square', 0.04); beep(t + 0.06, 1660 + n * 160, 0.09, 'square', 0.04); band.timp(t, 34 + n * 2, 0.35); },
    window: (t) => { beep(t, 880, 0.05, 'square', 0.05); },
    gallop: (t) => { let at = 0; for (let i = 0; i < 10; i++) { band.frame(t + at, 0.2); band.tabor(t + at + 0.04, 0.08); at += 0.17 - i * 0.012; } beep(t + at, 400, 0.4, 'sawtooth', 0.03, 0.4); },
    stomp: (t) => { band.frame(t, 0.55); band.timp(t, 31, 0.4); },
    crash: (t) => { band.crash(t, 0.22); for (let i = 0; i < 5; i++) { band.snare(t + i * 0.09, 0.14 - i * 0.02); band.timp(t + i * 0.09, 40 - i * 2, 0.4); } },
    whistle: (t) => { beep(t, 1900, 0.65, 'sine', 0.08, 0.3); },
    glassUp: (t) => { [81, 85, 88, 93].forEach((m, i) => beep(t + i * 0.09, hz(m), 0.5, 'sine', 0.05)); },
    chime: (t, n) => { const m = [81, 83, 86, 88, 90][n % 5]; beep(t, hz(m), 0.55, 'sine', 0.14); beep(t, hz(m + 19), 0.25, 'sine', 0.03); },
    bong: (t) => { beep(t, 98, 0.9, 'sine', 0.22, 0.97); beep(t, 147, 0.5, 'triangle', 0.08, 0.97); },
    glass: (t) => { for (let i = 0; i < 16; i++) beep(t + i * 0.045, 2000 + hash(i, 1900), 0.22, 'triangle', 0.035); band.crash(t, 0.16); },
    choir: (t, n) => { band.choir(t, [62, 66, 69].map((m) => m + Math.min(7, n)), 1.3, 0.07); },
    glint: (t) => { beep(t, 3200, 0.1, 'sine', 0.035); },
    ting: (t) => { beep(t, 2350, 0.35, 'triangle', 0.14); band.lute(t, 86, 0.4, 0, 0.6); },
    fanfare: (t, n) => { [62, 66, 69].forEach((m, i) => band.horn(t + i * 0.07, m + n * 3, 0.3, 0.09, (i - 1) / 3)); },
    snap: (t) => { band.snare(t, 0.2); for (let i = 0; i < 3; i++) beep(t + i * 0.05, 900 - i * 200, 0.3, 'sawtooth', 0.07, 0.12); },
    solfa: (t, n) => { const m = [72, 74, 76, 77, 79, 81, 83][n % 7]; beep(t, hz(m), 0.8, 'sine', 0.16); beep(t, hz(m + 12), 0.4, 'sine', 0.05); band.lute(t, m, 0.3, 0, 1.2); band.choir(t, [m - 12], 0.5, 0.05); },
    dissonance: (t) => { [50, 51, 56].forEach((m) => band.reed(t, m, 0.6, 0.07, 0)); band.crash(t, 0.2); band.timp(t, 28, 0.7); },
    heart: (t) => { band.timp(t, 30, 0.45); band.timp(t + 0.2, 28, 0.3); },
    boing: (t) => { beep(t, 520, 0.45, 'sine', 0.12, 0.28); },
    quill: (t) => { for (let i = 0; i < 6; i++) band.hat(t + i * 0.07, 0.06); },
    torch: (t) => { band.timp(t, 28, 0.9); band.crash(t, 0.2); band.drone(t, 33, 1.4, 0.06); beep(t, 90, 0.8, 'sawtooth', 0.1, 2.5); },
    hammer: (t) => { band.timp(t, 26, 1); band.timp(t + 0.06, 38, 0.7); band.crash(t, 0.35); beep(t, 55, 1.1, 'sawtooth', 0.2, 0.5); band.choir(t + 0.05, [60, 64, 67, 72, 84], 2.6, 0.07); for (let i = 0; i < 20; i++) beep(t + 0.5 + i * 0.08, 2200 + hash(i, 1700), 0.25, 'triangle', 0.025); },
    flop: (t) => { band.frame(t, 0.55); band.timp(t, 40, 0.3); },
    pipe: (t) => { band.flute(t, 88, 0.14, 0.14, 0.2); },
    snapLast: (t) => { band.lute(t, 74, 0.4, 0, 0.7); beep(t, 1500, 0.18, 'triangle', 0.06, 0.6); },
    book: (t) => { band.snare(t, 0.14); beep(t, 100, 0.18, 'square', 0.1, 0.6); },
  };
  function sound(e, G, audio, muted) {
    if (!audio || !window.MUSIC) return;
    setup(audio, muted);
    if (muted) return;
    const t = audio.currentTime + 0.012;
    if (e.step !== undefined) { music(e, t, G); return; }
    if (e.fx === 'start') key = 0;
    if (e.fx === 'choir') key = Math.min(5, Math.floor((e.n || 0) / 3));   // 후렴이 돌 때마다 음이 반음씩 올라감
    if (FX[e.fx]) FX[e.fx](t, e.n || 0);
  }

  window.BARD_VIEW = { under, over, screen: screenLayer, top, sound };
})();
