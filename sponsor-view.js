/* 큰손 후원 추랑이 — 방송 화면 창들, 무대 소품, 채팅 입력칸, 효과음.
   그림은 규칙의 상태(G.sp)를 읽기만 합니다. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const INK = '#24152e', GOLD = '#ffda52', CREAM = '#fff1d6', PINK = '#ff5d8f';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const node = typeof module !== 'undefined' && typeof require === 'function';
  const A = () => node ? require('./sponsor-acts.js') : root.SPONSOR_ACTS;
  const P = () => node ? require('./sponsor-p2.js') : root.SPONSOR_P2;
  const ground = () => root.DATA ? root.DATA.GROUND : 312;
  const find = (G) => G.foes.find((f) => f.kind === 'sponsor' && f.hp > 0);
  const actId = (m) => {
    const list = (node ? require('./sponsor.js') : root.SPONSOR_BOSS).ACTS;
    return list[m.act].id;
  };

  // ---------- 그림 도구 ----------
  function line(c, x, y, u, v, color, w) { c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.strokeStyle = color; c.lineWidth = w || 2; c.stroke(); }
  function oval(c, x, y, rx, ry, fill, edge, w) {
    c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (edge) { c.strokeStyle = edge; c.lineWidth = w || 2; c.stroke(); }
  }
  const disc = (c, x, y, r, fill, edge, w) => oval(c, x, y, r, r, fill, edge, w);
  function poly(c, pts, fill, edge, w) {
    c.beginPath();
    pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (edge) { c.strokeStyle = edge; c.lineWidth = w || 2; c.stroke(); }
  }
  function box(c, x, y, w, h, fill, edge, lw, r) {
    c.beginPath();
    if (c.roundRect) c.roundRect(x, y, w, h, r === undefined ? 6 : r); else c.rect(x, y, w, h);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (edge) { c.strokeStyle = edge; c.lineWidth = lw || 2; c.stroke(); }
  }
  function label(c, text, x, y, size, color, align) {
    c.save();
    c.font = '900 ' + size + 'px "Malgun Gothic", sans-serif';
    c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.strokeStyle = '#180e28'; c.lineWidth = 3.5; c.strokeText(text, x, y);
    c.fillStyle = color || '#fff'; c.fillText(text, x, y);
    c.restore();
  }
  function plain(c, text, x, y, size, color, align) {
    c.font = 'bold ' + size + 'px "Malgun Gothic", sans-serif';
    c.textAlign = align || 'center'; c.textBaseline = 'middle';
    c.fillStyle = color; c.fillText(text, x, y);
  }
  function actor(c, V, name, x, y, s, rot, flip, filter) {
    const im = V.img('foes/' + name);
    if (!V.ready(im)) return;
    const w = im.width * s, h = im.height * s;
    c.save();
    c.translate(x, y);
    c.rotate(rot || 0);
    if (flip) c.scale(-1, 1);
    if (filter) c.filter = filter;
    c.drawImage(im, -w / 2, -h + 2, w, h);
    c.restore();
  }
  function rag(c, G, V, x, y, s) {
    const id = G.player.hammers[G.player.active], skin = root.SKINS && root.SKINS.pick(id);
    const sheet = skin ? skin.image : V.img('rag/' + id);
    if (!V.ready(sheet)) return;
    const l = skin ? skin.layout : { cols: 5, rows: 6, width: 100, height: 88, footX: 47, footY: 77 };
    const cw = sheet.naturalWidth / l.cols, ch = sheet.naturalHeight / l.rows;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.drawImage(sheet, 0, 0, cw, ch, -l.footX, -l.footY, l.width, l.height);
    c.restore();
  }
  function coin(c, x, y, r, t) {
    oval(c, x, y, r * (0.35 + Math.abs(Math.cos((t || 0) * 0.2)) * 0.65), r, GOLD, INK, 2);
    plain(c, '₩', x, y + 1, Math.max(7, r), INK);
  }
  function alertCard(c, x, y, w, h, title, sub, color) {
    box(c, x + 3, y + 4, w, h, 'rgba(0,0,0,0.3)');
    box(c, x, y, w, h, '#2b1f45', color || GOLD, 2.5, 8);
    box(c, x + 3, y + 3, w - 6, 12, color || GOLD, null, 0, 4);
    plain(c, '♥ 후원 알림', x + w / 2, y + 9, 9, INK);
    label(c, title, x + w / 2, y + 26, 14, CREAM);
    if (sub) plain(c, sub, x + w / 2, y + h - 8, 9, '#cfc3ee');
  }
  const win = (amount) => amount.toLocaleString() + '원';

  // ---------- 무대 ----------
  function under(c, G, V) {
    const m = G.sp, b = find(G);
    if (!m || !b) return;
    const d = m.d, id = actId(m), t = m.t, g = ground();
    c.save();
    if (id === 'bottle') {
      // 배경의 거대한 라그가 물병을 흔듭니다.
      const loud = d.vol >= 0.2, sway = loud ? Math.sin(t * (0.2 + d.vol * 0.35)) * 16 * d.vol : Math.sin(t * 0.04) * 2;
      c.globalAlpha = 0.55;
      rag(c, G, V, 210 + sway * 0.4, g + 10 + (loud ? 0 : 20), 3.4);
      if (!d.fall && d.dizzy === 0 && d.cool < 150) {
        c.save();
        c.translate(300 + sway, 150 + (loud ? 0 : 40)); c.rotate(sway * 0.04);
        box(c, -18, -44, 36, 74, 'rgba(160,220,255,0.85)', '#2b6c92', 3, 10);
        box(c, -9, -58, 18, 16, '#4aa3e0', '#2b6c92', 3, 3);
        box(c, -15, -8 + Math.sin(t * 0.5) * 4, 30, 34, 'rgba(80,170,240,0.8)', null, 0, 6);
        c.restore();
      }
      c.globalAlpha = 1;
      // 젖은 바닥
      for (let i = 0; i < 6; i++) oval(c, 70 + i * 108, g + 6 + (i % 2) * 5, 42, 4, 'rgba(120,200,255,0.4)');
    } else if (id === 'roulette') {
      const w = d.wheel, n = d.slots.length, step = TAU / n;
      box(c, w.x - 8, w.y + w.r - 4, 16, g - w.y - w.r + 4, '#6d4a35', INK, 2.5, 2);
      disc(c, w.x, w.y, w.r + 9, '#7a4a2e', INK, 3);
      for (let i = 0; i < n; i++) {
        const a0 = d.a + i * step, a1 = a0 + step, mid = a0 + step / 2;
        c.beginPath(); c.moveTo(w.x, w.y); c.arc(w.x, w.y, w.r, a0, a1); c.closePath();
        c.fillStyle = d.slots[i].color; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
        c.save();
        c.translate(w.x + Math.cos(mid) * w.r * 0.62, w.y + Math.sin(mid) * w.r * 0.62);
        c.rotate(mid + Math.PI / 2);
        label(c, d.slots[i].name, 0, 0, d.slots[i].id === 'self' ? 15 : 11, '#fff');
        c.restore();
      }
      disc(c, w.x, w.y, 13, GOLD, INK, 3);
      poly(c, [[w.x - 11, w.y - w.r - 18], [w.x + 11, w.y - w.r - 18], [w.x, w.y - w.r + 6]], '#fff', INK, 3);
    } else if (id === 'vote' && m.state === 'dance') {
      for (let i = 0; i < 4; i++) {
        const x = 90 + i * 150 + Math.sin(t * 0.05 + i) * 20;
        poly(c, [[x - 6, -8], [x + 6, -8], [x + 70, g], [x - 70, g]], ['rgba(255,93,143,0.16)', 'rgba(127,208,255,0.16)', 'rgba(255,218,82,0.16)', 'rgba(139,232,168,0.16)'][(i + (t >> 4)) % 4]);
      }
    } else if (id === 'cheese' && !m.cine) {
      const tx = d.top.x;
      poly(c, [[tx - 130, g], [tx - 76, g - 70], [tx - 36, g - 118], [tx + 40, g - 128], [tx + 96, g - 72], [tx + 120, g]], '#f6c94b', INK, 3);
      for (let i = 0; i < 12; i++) oval(c, tx - 80 + (i * 37) % 170, g - 14 - (i * 29) % 96, 7 + i % 3 * 3, 5 + i % 2 * 3, '#d79c2b');
    }
    c.restore();
  }

  function over(c, G, V) {
    const m = G.sp, b = find(G);
    if (!m || !b) return;
    const d = m.d, id = actId(m), t = m.t, g = ground(), p = G.player;
    c.save();
    for (const s of d.shots || []) {   // 금액이 붙은 말풍선
      const r = s.r, w = r * 4.4, h = r * 2;
      box(c, s.x - w / 2, s.y - h / 2, w, h, s.back ? '#aef7e6' : s.amount >= 100000 ? '#ff9de6' : GOLD, INK, 2.5, r);
      plain(c, win(s.amount), s.x, s.y - r * 0.32, Math.max(9, r * 0.6), '#7a3d00');
      plain(c, s.text, s.x, s.y + r * 0.42, Math.max(8, r * 0.55), INK);
      if (s.star) label(c, '★', s.x + w / 2 - 4, s.y - h / 2, 15, '#fff');
    }
    if (id === 'cheon') {
      for (const o of d.minis) actor(c, V, o.pile ? 'sponsor-tell' : 'sponsor-normal', o.x, o.y, 0.55, 0, o.vx < 0);
      if (d.dizzy > 0) for (let i = 0; i < 3; i++) actor(c, V, 'sponsor-tell', b.x - 20 + i * 20, b.y - 44 - Math.abs(Math.sin(t * 0.3 + i)) * 8, 0.55, i - 1, i > 0);
    } else if (id === 'roulette') {
      for (const o of d.coins) coin(c, o.x, o.y, 9, t + o.x);
      if (d.wave) for (let i = 0; i < 3; i++) poly(c, [[d.wave.x + i * 12, g], [d.wave.x + i * 12 + 8, g - 24 + i * 6], [d.wave.x + i * 12 + 18, g]], '#b98bff', INK, 2);
      if (d.meddle > 0) {   // 큰손의 손이 룰렛으로
        const q = 1 - d.meddle / 34, hx = b.x - 24 + (d.wheel.x + d.wheel.r - (b.x - 24)) * q, hy = b.y - 40 + (d.wheel.y - (b.y - 40)) * q;
        line(c, b.x - 20, b.y - 36, hx, hy, INK, 12); line(c, b.x - 20, b.y - 36, hx, hy, '#f7e3ea', 8);
        disc(c, hx, hy, 9, '#fff', INK, 2.5);
      }
    } else if (id === 'bottle') {
      for (const o of d.drops) { poly(c, [[o.x, o.y - 8], [o.x + 4, o.y], [o.x - 4, o.y]], '#8fd3ff'); disc(c, o.x, o.y + 1, 4, '#8fd3ff'); }
      if (d.fall) { box(c, d.fall.x - 16, d.fall.y - 30, 32, 62, '#a0dcff', '#2b6c92', 3, 9); box(c, d.fall.x - 8, d.fall.y + 30, 16, 12, '#4aa3e0', '#2b6c92', 2, 3); }
      if (d.dizzy > 0) for (let i = 0; i < 3; i++) label(c, '★', b.x + Math.cos(t * 0.15 + i * 2.1) * 24, b.y - 66 + Math.sin(t * 0.15 + i * 2.1) * 7, 13, GOLD);
    } else if (id === 'refund') {
      for (const o of d.coins) coin(c, o.x, o.y, 8, t + o.x);
      for (const o of d.spill) coin(c, o.x, o.y, 7, o.t * 2);
    } else if (id === 'cheese' && !m.cine) {
      for (const o of d.chunks) { poly(c, [[o.x - o.r, o.y + 8], [o.x - 4, o.y - o.r], [o.x + o.r, o.y - 2], [o.x + 8, o.y + o.r - 4]], '#f6c94b', INK, 2.5); disc(c, o.x + 3, o.y, 4, '#d79c2b'); }
      for (const o of d.minis) {
        actor(c, V, 'sponsor-normal', o.x, g - Math.abs(Math.sin(o.t * 0.18)) * 5, 0.62, 0, o.dir < 0, o.gold ? null : 'brightness(0.8)');
        if (o.gold) { oval(c, o.x, g - 30, 12, 6, 'rgba(255,226,60,0.95)', '#a96b00', 2); if ((t >> 3) % 2) label(c, '▲', o.x, g - 46, 10, GOLD); }
      }
    } else if (id === 'end') {
      const k = d.btn;
      const off = d.stage.off;
      if (!off) {
        box(c, k.x, k.y, k.w, k.h, d.stagger > 0 ? '#ff4d5e' : '#8c2f3c', d.stagger > 0 ? GOLD : INK, 3, 9);
        label(c, '방송 종료', k.x + k.w / 2, k.y + k.h / 2 + 1, 13, '#fff');
        for (let i = 0; i < d.smashes; i++) line(c, k.x + 8 + i * 26, k.y + 2, k.x + 24 + i * 22, k.y + k.h - 3, '#fff', 2.5);
        for (const f of d.falls) {
          const w = f.text.length * 11 + 12;
          box(c, f.x - w / 2, f.y - 10, w, 20, '#fff', INK, 2, 9);
          plain(c, f.text, f.x, f.y + 1, 11, INK);
        }
      }
    }
    c.restore();
  }

  function screen(c, G, V) {
    const m = G.sp, b = find(G);
    if (!m || !b) return;
    const d = m.d, id = actId(m), t = m.t;
    c.save();
    if (id === 'cheese' && !m.cine) {
      for (const s of d.smears) {
        c.globalAlpha = 0.93 * clamp(s.left, 0, 1);
        for (let i = 0; i < 7; i++) disc(c, s.x + Math.cos(i * 2.4) * s.r * 0.6, s.y + Math.sin(i * 2.4) * s.r * 0.5, s.r * (0.42 + (i % 3) * 0.1), '#f6c94b');
        disc(c, s.x, s.y, s.r * 0.7, '#ffd95e');
        for (let i = 0; i < 4; i++) oval(c, s.x - s.r * 0.5 + i * s.r * 0.34, s.y + s.r * 0.7 + (i % 2) * 8, 5, 12, '#f6c94b');
      }
      c.globalAlpha = 1;
      if (m.state === 'start') {
        const n = Math.min(7, Math.floor(m.st / 14) + 1);
        c.fillStyle = 'rgba(20,8,30,0.55)'; c.fillRect(0, 0, 640, 360);
        for (let i = 0; i < n; i++) {
          const k = m.st - i * 14, s = k < 6 ? 2.2 - k * 0.2 : 1;
          c.save(); c.translate(116 + i * 68, 160); c.scale(s, s); label(c, i === 0 ? '1' : '0', 0, 0, 76, GOLD); c.restore();
        }
      }
    }
    if (m.cine && m.cine.name === 'ending') {
      const k = m.cine.t, st = d.stage;
      c.fillStyle = 'rgba(4,2,10,' + clamp(k / 40, 0, 0.94) + ')'; c.fillRect(0, 0, 640, 360);
      if (k > 40 && k < 90) for (let i = 0; i < 40; i++) line(c, (i * 97 + k * 31) % 640, (i * 53 + k * 17) % 360, (i * 97 + k * 31) % 640 + 30, (i * 53 + k * 17) % 360, 'rgba(255,255,255,0.45)', 1.5);
      if (k >= 80) {
        const x = 420, y = ground();
        if (!st.down) {
          actor(c, V, 'sponsor-hurt', x, y, 1.5, 0, true);
          const q = clamp((k - 150) / 40, 0, 1);
          box(c, 290, 232, 96, 30, st.refused ? '#55506e' : PINK, INK, 3, 9);
          label(c, '후원하기', 338, 248, 13, '#fff');
          disc(c, x - 30 - q * 44, y - 34 - q * 24, 8, '#fff', INK, 2.5);
        } else {
          actor(c, V, 'sponsor-down', x, y, 1.5, 0, true, 'brightness(0.55) saturate(0.5)');
          for (const side of [-1, 1]) {
            const ex = x + side * 8, ey = y - 36;
            line(c, ex - 4, ey - 4, ex + 4, ey + 4, '#fff', 2.5); line(c, ex - 4, ey + 4, ex + 4, ey - 4, '#fff', 2.5);
          }
        }
        if (st.refused) { box(c, 190, 130, 260, 44, '#2b1f45', PINK, 3, 9); label(c, '잔액이 부족합니다', 320, 153, 18, '#ffb3c8'); }
      }
    }
    if (m.grabbed && !m.cine) { c.fillStyle = 'rgba(120,10,40,0.14)'; c.fillRect(0, 0, 640, 360); }
    c.restore();
  }

  // ---------- 방송 창 ----------
  function top(c, G, V) {
    const m = G.sp, b = find(G);
    if (!m || !b) return;
    const d = m.d, id = actId(m), t = m.t, Ac = A();
    c.save();
    if (id === 'intro' && m.st >= 0) {
      const s = m.st, talking = m.state === 'talk';
      if (!talking && s < 185) {
        c.fillStyle = '#07050d'; c.fillRect(0, 0, 640, 360);
        label(c, '방송 준비 중' + '...'.slice(0, 1 + ((s >> 4) % 3)), 320, 96, 22, '#8d80d0');
        if (s >= 80) {
          const q = clamp((s - 80) / 38, 0, 1), k = q * q;
          alertCard(c, 220 + (1 - k) * 320, 130 - (1 - k) * 200, 200, 74, '100,000원!!', '"방송 안 켜?!"');
          if (s >= 118 && s < 132) { for (let i = 0; i < 12; i++) line(c, 320 + Math.cos(i * 0.52) * 100, 167 + Math.sin(i * 0.52) * 44, 320 + Math.cos(i * 0.52) * 150, 167 + Math.sin(i * 0.52) * 76, '#fff', 3); }
        }
        const press = s >= 170;
        box(c, 260, 250 + (press ? 3 : 0), 120, 34, press ? '#ff4d5e' : '#55506e', GOLD, 3, 9);
        label(c, '방송 시작', 320, 267 + (press ? 3 : 0), 15, '#fff');
        if (s >= 135) { const q = clamp((s - 135) / 34, 0, 1); disc(c, 430 - q * 90, 190 + q * 74, 11, '#fff', INK, 3); line(c, 432 - q * 90, 182 + q * 74, 470 - q * 70, 150 + q * 40, '#f7e3ea', 8); }
      }
      if (!talking && s >= 185 && s < 240) { box(c, 16, 70, 62, 24, '#ff4d5e', INK, 2.5, 6); label(c, '● LIVE', 47, 83, 12, '#fff'); }
    } else if (!m.cine) {
      if (id === 'chat') {
        const q = Ac.CHAT_BOX;
        box(c, q.x, q.y, q.w, q.h, 'rgba(16,11,32,0.82)', '#8d80d0', 2, 8);
        plain(c, '채팅창', q.x + q.w / 2, q.y + 11, 11, '#cfc3ee');
        for (const l of d.lines) {
          if (d.drag && d.drag.line === l) continue;
          box(c, l.x, l.y, l.w, l.h, '#3b2a5c', null, 0, 5);
          plain(c, l.text, l.x + 6, l.y + l.h / 2 + 1, 11, '#ffd9e6', 'left');
        }
        const tr = Ac.TRASH, full = d.trash >= 4, shake = full ? Math.sin(t * 0.6) * 2 : 0;
        const at = d.drag && d.drag.bin ? m.mouse : d.thrown || { x: tr.x + tr.w / 2 + shake, y: tr.y + tr.h / 2 };
        box(c, at.x - 16, at.y - 16, 32, 36, full ? '#ffda52' : '#9aa0b8', INK, 3, 5);
        box(c, at.x - 20, at.y - 23, 40, 8, full ? '#ffda52' : '#c3c8da', INK, 2.5, 3);
        for (let i = -1; i <= 1; i++) line(c, at.x + i * 9, at.y - 10, at.x + i * 9, at.y + 14, INK, 2);
        label(c, d.trash + '/4', tr.x + tr.w / 2, tr.y + tr.h + 8, 11, full ? GOLD : CREAM);
        if (d.drag && d.drag.line) {
          box(c, m.mouse.x - 70, m.mouse.y - 10, 140, 20, '#5a3f8c', GOLD, 2, 5);
          plain(c, d.drag.line.text, m.mouse.x, m.mouse.y + 1, 11, '#fff');
        }
      } else if (id === 'cheon' && d.alert) {
        const a = d.alert;
        alertCard(c, a.x, a.y, a.w, a.h, '1,000원', '"천 원이면 셋이지!"');
        if (d.drag) disc(c, b.x, b.y - 64, 26, null, 'rgba(174,247,230,0.9)', 3);
      } else if (id === 'bottle') {
        const s = d.slider;
        box(c, s.x - 14, s.y - 24, s.w + 28, s.h + 44, 'rgba(16,11,32,0.82)', '#8d80d0', 2, 8);
        plain(c, '볼륨', s.x + s.w / 2, s.y - 13, 10, '#cfc3ee');
        box(c, s.x + 5, s.y, 6, s.h, '#3b2a5c', null, 0, 3);
        box(c, s.x + 5, s.y + s.h * (1 - d.vol), 6, s.h * d.vol, d.vol < 0.2 ? '#aef7e6' : '#ff8fab', null, 0, 3);
        disc(c, s.x + s.w / 2, s.y + s.h * (1 - d.vol), 10, d.hold ? GOLD : '#fff', INK, 2.5);
        plain(c, Math.round(d.vol * 100) + '%', s.x + s.w / 2, s.y + s.h + 12, 10, CREAM);
        if (d.armed > 0) label(c, '▲ 지금 확 올려!', s.x + 66, s.y + 8, 12, GOLD);
      } else if (id === 'vote') {
        if (m.state === 'poll') {
          box(c, 150, 46, 340, 134, 'rgba(16,11,32,0.88)', GOLD, 2.5, 10);
          plain(c, '라그에게 시킬 벌칙 투표 · ' + Math.ceil(d.left / 60) + '초', 320, 60, 12, CREAM);
          const sum = d.votes.reduce((a, v) => a + v, 0) || 1, best = d.votes.indexOf(Math.max(...d.votes));
          d.options.forEach((name, i) => {
            const y = 72 + i * 18, pct = d.votes[i] / sum;
            box(c, 232, y, 210, 13, '#3b2a5c', null, 0, 4);
            box(c, 232, y, Math.max(2, 210 * pct), 13, i === 3 ? '#8be8a8' : i === best ? PINK : '#8d80d0', null, 0, 4);
            plain(c, name, 224, y + 7, 11, '#fff', 'right');
            plain(c, Math.round(pct * 100) + '%', 448, y + 7, 10, CREAM, 'left');
          });
          for (const q of d.quick) { box(c, q.x, q.y, q.w, q.h, d.cool > 0 ? '#4d4766' : '#7a3a8c', GOLD, 2, 8); label(c, q.text, q.x + q.w / 2, q.y + q.h / 2 + 1, 13, '#fff'); }
          d.typed.forEach((o, i) => label(c, '나: ' + o.text, 500, 120 + i * 15, 11, '#9fd8ff', 'left'));
        }
      } else if (id === 'refund') {
        for (const a of d.alerts) {
          alertCard(c, a.x, a.y, a.w, a.h, win(a.amount), null, a.amount >= 100000 ? PINK : GOLD);
          const bx = a.x + a.w / 2 - a.bw / 2 + a.bx, by = a.y + a.h - 20;
          box(c, bx, by, a.bw, 18, a.held ? '#aef7e6' : '#e24b5f', INK, 2, 5);
          plain(c, a.bw > 44 ? '결제 취소' : '취소', bx + a.bw / 2, by + 10, 9, a.held ? INK : '#fff');
        }
      } else if (id === 'end' && m.grabbed) {
        const hx = b.x - 40 + Math.sin(t * 0.7) * 3, hy = b.y - 30;
        line(c, hx, hy, m.mouse.x, m.mouse.y, 'rgba(255,255,255,0.7)', 2);
        disc(c, m.mouse.x, m.mouse.y, 15, '#fff', INK, 3);
        for (let i = -1; i <= 1; i++) line(c, m.mouse.x - 6 + i * 6, m.mouse.y - 14, m.mouse.x - 6 + i * 6, m.mouse.y - 22, INK, 3);
        box(c, 220, 108, 200, 12, '#20183a', CREAM, 2, 5);
        box(c, 222, 110, Math.max(1, 196 * clamp(d.shake / 520, 0, 1)), 8, GOLD, null, 0, 4);
      }
      // 마우스 위치 표시: 창을 만지는 막에서만
      if (id !== 'refund' || !d.alerts.some((a) => a.held)) disc(c, m.mouse.x, m.mouse.y, 4, 'rgba(255,255,255,0.85)', INK, 1.5);
    }
    if (m.line) {
      c.font = 'bold 14px "Malgun Gothic", sans-serif';
      const w = Math.min(600, c.measureText(m.line.text).width + 36), y = id === 'vote' ? 198 : 34;
      box(c, 320 - w / 2, y - 13, w, 26, 'rgba(21,10,31,0.92)', '#c89252', 1.5, 8);
      label(c, m.line.text, 320, y, 14, m.line.color);
    }
    for (const o of m.bubbles) {
      c.font = 'bold 12px "Malgun Gothic", sans-serif';
      const w = c.measureText(o.text).width + 16, x = clamp(o.x, w / 2 + 4, 636 - w / 2);
      box(c, x - w / 2, o.y - 11, w, 22, '#fff', INK, 2, 10);
      plain(c, o.text, x, o.y + 1, 12, INK);
    }
    if (m.hint && !m.cine) {
      c.font = 'bold 11px "Malgun Gothic", sans-serif';
      const w = c.measureText(m.hint).width + 18;
      box(c, 320 - w / 2, 340, w, 18, 'rgba(10,8,28,0.8)', null, 0, 8);
      plain(c, m.hint, 320, 349.5, 11, '#aef7e6');
    }
    if (m.cine && m.cine.name === 'ending' && d.stage.stamp) {
      const k = m.cine.t - d.stage.stamp, s = k < 8 ? 2.4 - k * 0.175 : 1;
      c.translate(320, 150); c.rotate(-0.17); c.scale(s, s);
      box(c, -120, -36, 240, 72, 'rgba(255,240,230,0.14)', '#ff3d52', 7, 10);
      label(c, '결 제  정 지', 0, 2, 32, '#ff3d52');
    }
    c.restore();
  }

  // ---------- 투표 채팅 입력칸 ----------
  let input = null;
  function chatBox(G, cv) {
    if (!root.document) return false;
    const m = G.sp, want = !!(m && !m.cine && G.state === 'play' && !G.paused && actId(m) === 'vote' && m.state === 'poll');
    if (!want) {
      if (input && input.style.display !== 'none') { input.style.display = 'none'; input.value = ''; input.blur(); }
      return false;
    }
    if (!input) {
      input = root.document.createElement('input');
      input.id = 'sp-chat';
      input.maxLength = 30;
      input.autocomplete = 'off';
      input.placeholder = '채팅 입력 후 Enter (예: 큰손 벌칙)';
      input.style.cssText = 'position:fixed;z-index:30;box-sizing:border-box;border:2px solid #ffda52;border-radius:8px;background:#161022;color:#fff;font:14px "Malgun Gothic",sans-serif;padding:4px 10px;outline:none';
      // 입력 중인 글자는 게임 조작으로 넘기지 않습니다.
      input.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') { input.blur(); return; }
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        if (input.value.trim()) G.sponsor.chat(input.value.trim(), '나');
        input.value = '';
      });
      input.addEventListener('keyup', (e) => e.stopPropagation());
      input.addEventListener('focus', () => root.dispatchEvent(new root.Event('blur')));
      root.document.body.appendChild(input);
    }
    const r = cv.getBoundingClientRect(), k = r.width / 640;
    input.style.display = 'block';
    input.style.left = r.left + 170 * k + 'px';
    input.style.top = r.top + 212 * k + 'px';
    input.style.width = 300 * k + 'px';
    input.style.height = 28 * k + 'px';
    return root.document.activeElement === input;
  }

  // ---------- 효과음 ----------
  let audioContext = null, bus = null, noiseBuffer = null;
  function setup(audio) {
    if (audioContext === audio && bus) return;
    audioContext = audio;
    bus = audio.createGain();
    bus.gain.value = 0.6;
    const comp = audio.createDynamicsCompressor();
    comp.threshold.value = -15; comp.ratio.value = 5;
    bus.connect(comp); comp.connect(audio.destination);
    noiseBuffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * 2), audio.sampleRate);
    const s = noiseBuffer.getChannelData(0);
    let seed = 918273;
    for (let i = 0; i < s.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; s[i] = seed / 2147483648 - 1; }
  }

  function sound(e, G, audio, muted) {
    if (!audio || muted) return;
    setup(audio);
    const t = audio.currentTime + 0.008, n = e.n || 0;
    function env(at, dur, vol, attack) {
      const g = audio.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + (attack || 0.004));
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      g.connect(bus);
      return g;
    }
    function tone(a, z, dur, vol, type, delay, attack) {
      const at = t + (delay || 0), o = audio.createOscillator();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(Math.max(20, a), at);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, z), at + dur);
      o.connect(env(at, dur, vol, attack));
      o.start(at); o.stop(at + dur + 0.01);
    }
    function noise(freq, dur, vol, delay, type, endFreq) {
      const at = t + (delay || 0), o = audio.createBufferSource(), f = audio.createBiquadFilter();
      o.buffer = noiseBuffer;
      f.type = type || 'bandpass'; f.Q.value = 0.85;
      f.frequency.setValueAtTime(freq, at);
      if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, at + dur);
      o.connect(f); f.connect(env(at, dur, vol, 0.005));
      o.start(at); o.stop(at + dur);
    }
    const drum = (freq, vol, delay) => { tone(freq * 2.4, freq, 0.3, vol, 'sine', delay); noise(520, 0.11, vol * 0.5, delay, 'lowpass'); };
    const metal = (freq, vol, delay) => { for (const k of [1, 1.52, 2.74]) tone(freq * k, freq * k * 0.98, 0.34, vol / k, 'sine', delay); noise(3700, 0.05, vol, delay); };
    const boom = (vol) => { drum(48, vol); tone(190, 28, 0.6, vol * 0.7, 'triangle'); noise(1700, 0.6, vol, 0, 'lowpass', 170); };
    const chime = (list, vol, type) => list.forEach(([f, at, dur]) => tone(f, f, dur, vol, type || 'triangle', at, 0.008));

    switch (e.fx) {
      case 'donate': chime([[988, 0, 0.09], [1318, 0.08, 0.12], [1760, 0.17, 0.3]], 0.14, 'square'); break;
      case 'jingle': chime([[1175, 0, 0.1], [1568, 0.1, 0.1], [1318, 0.2, 0.1], [2093, 0.3, 0.4]], 0.13); break;
      case 'standby': chime([[220, 0, 0.4], [220, 0.5, 0.4]], 0.09, 'sine'); break;
      case 'fly': tone(180, 1500, 0.62, 0.16, 'sawtooth', 0, 0.3); noise(500, 0.62, 0.2, 0, 'bandpass', 3800); break;
      case 'slam': drum(56, 0.55); metal(300, 0.22); noise(900, 0.3, 0.35, 0, 'lowpass'); break;
      case 'click': noise(5200, 0.04, 0.3); tone(820, 390, 0.05, 0.16, 'triangle'); break;
      case 'live': chime([[1046, 0, 0.08], [1046, 0.12, 0.08], [1568, 0.24, 0.35]], 0.18, 'square'); break;
      case 'pup': tone(330, 760, 0.09, 0.16, 'sine'); break;
      case 'pop': tone(240, 1300, 0.08, 0.28); noise(2600, 0.05, 0.2); break;
      case 'clang': metal(620, 0.3); break;
      case 'tick': tone(1500, 1100, 0.03, 0.09, 'square'); break;
      case 'grab': noise(3100, 0.05, 0.3); tone(500, 760, 0.07, 0.1, 'triangle'); break;
      case 'rustle': noise(4200, 0.08, 0.22); noise(2300, 0.1, 0.2, 0.07); noise(5200, 0.07, 0.15, 0.14); break;
      case 'whoosh': noise(420, 0.34, 0.32, 0, 'bandpass', 3300); break;
      case 'crash': boom(0.34); for (let i = 0; i < 5; i++) noise(900 + i * 430, 0.13, 0.22, i * 0.035); break;
      case 'boing': tone(160, 720, 0.22, 0.24, 'sine'); tone(720, 420, 0.16, 0.12, 'sine', 0.2); break;
      case 'gather': tone(160, 430, 0.45, 0.1, 'sawtooth', 0, 0.2); break;
      case 'clank': metal(230, 0.26); break;
      case 'ding': chime([[1568, 0, 0.5]], 0.24, 'sine'); break;
      case 'boom': boom(0.55); break;
      case 'thump': drum(46, 0.55); noise(240, 0.2, 0.3, 0, 'lowpass'); break;
      case 'wail': tone(900, 260, 0.6, 0.16, 'sawtooth', 0, 0.03); break;
      case 'beep': tone(300 + n * 90, 300 + n * 90, 0.07, 0.11, 'square'); break;
      case 'splash': noise(1500, 0.34, 0.3, 0, 'bandpass', 400); noise(4200, 0.18, 0.16, 0.04, 'highpass'); break;
      case 'slosh': noise(480, 0.18, 0.1, 0, 'bandpass', 900); break;
      case 'bonk': tone(330, 70, 0.18, 0.4, 'triangle'); noise(860, 0.16, 0.24); break;
      case 'fanfare': chime([[523, 0, 0.12], [659, 0.13, 0.12], [784, 0.26, 0.12], [1046, 0.4, 0.55]], 0.15, 'sawtooth'); break;
      case 'trot': drum(70, 0.32); tone(n ? 392 : 330, n ? 392 : 330, 0.14, 0.12, 'square', 0.04); noise(5000, 0.05, 0.16, 0.19, 'highpass'); tone(n ? 523 : 440, n ? 523 : 440, 0.12, 0.1, 'square', 0.19); break;
      case 'card': noise(3600, 0.05, 0.25); noise(5200, 0.05, 0.2, 0.1); tone(740, 740, 0.08, 0.1, 'square', 0.2); break;
      case 'cancel': chime([[1320, 0, 0.07], [880, 0.08, 0.07], [440, 0.16, 0.18]], 0.16, 'square'); break;
      case 'coins': for (let i = 0; i < 8; i++) tone(1900 + (i * 431) % 1400, 1700 + (i * 431) % 1400, 0.09, 0.1, 'sine', i * 0.05); break;
      case 'crack': for (let i = 0; i < 5; i++) noise(3100 + i * 500, 0.1, 0.28, i * 0.02); metal(560, 0.22); drum(66, 0.4); break;
      case 'static': noise(3000, 0.8, 0.22, 0, 'highpass'); for (let i = 0; i < 6; i++) tone(120 + i * 40, 90, 0.07, 0.08, 'square', i * 0.11); break;
      case 'breath': noise(1100, 0.8, 0.14, 0, 'bandpass', 280); tone(180, 80, 0.6, 0.05); break;
      case 'thud': drum(52, 0.5); noise(850, 0.3, 0.3, 0, 'lowpass'); break;
      case 'stamp': drum(73, 0.55); noise(1300, 0.24, 0.33, 0, 'lowpass'); break;
      case 'squeak': tone(1400, 2300, 0.08, 0.08, 'sine'); tone(2300, 1700, 0.07, 0.06, 'sine', 0.08); break;
      case 'splat': drum(58, 0.34); noise(700, 0.22, 0.3, 0, 'lowpass'); break;
    }
  }

  const view = { under, over, screen, top, sound, chatBox };
  if (typeof module !== 'undefined') module.exports = view;
  else root.SPONSOR_VIEW = view;
})(this);
