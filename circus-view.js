/* 서커스 추랑이 — 무대, 소품, 창 밖 바탕화면, 마이크, 효과음.
   그림은 규칙의 상태(G.cx)를 읽기만 합니다. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const INK = '#24152e', GOLD = '#ffda52', RED = '#ff445b', CREAM = '#fff1d6';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, q) => a + (b - a) * q;
  const ground = () => root.DATA ? root.DATA.GROUND : 312;
  const find = (G) => G.foes.find((f) => f.kind === 'circus' && f.hp > 0);
  const camera = () => 0;

  // ---------- 그림 도구 ----------
  function line(c, x, y, u, v, color, w) {
    c.beginPath(); c.moveTo(x, y); c.lineTo(u, v);
    c.strokeStyle = color; c.lineWidth = w || 2; c.stroke();
  }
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
    if (c.roundRect) c.roundRect(x, y, w, h, r === undefined ? 5 : r); else c.rect(x, y, w, h);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (edge) { c.strokeStyle = edge; c.lineWidth = lw || 2; c.stroke(); }
  }
  function label(c, text, x, y, size, color) {
    c.save();
    c.font = '900 ' + size + 'px "Malgun Gothic", sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.strokeStyle = '#180e28'; c.lineWidth = 4; c.strokeText(text, x, y);
    c.fillStyle = color || '#fff'; c.fillText(text, x, y);
    c.restore();
  }
  function star(c, x, y, r, color, rot) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - Math.PI / 2 + (rot || 0), n = i % 2 ? r * 0.45 : r;
      pts.push([x + Math.cos(a) * n, y + Math.sin(a) * n]);
    }
    poly(c, pts, color || GOLD);
  }
  // 발밑 가운데를 (x, y)에 두고 그립니다.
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
  // 가운데를 (x, y)에 두고 그립니다.
  function prop(c, V, name, x, y, s, rot, flip) {
    const im = V.img('foes/' + name);
    if (!V.ready(im)) return false;
    c.save();
    c.translate(x, y);
    c.rotate(rot || 0);
    c.scale(flip ? -s : s, s);
    c.drawImage(im, -im.width / 2, -im.height / 2);
    c.restore();
    return true;
  }
  function rag(c, G, V, x, y, rot, facing, frame) {
    const id = G.player.hammers[G.player.active], skin = root.SKINS && root.SKINS.pick(id);
    const sheet = skin ? skin.image : V.img('rag/' + id);
    if (!V.ready(sheet)) return;
    const l = skin ? skin.layout : { cols: 5, rows: 6, width: 100, height: 88, footX: 47, footY: 77 };
    const fr = frame || 0, cell = l.frames && l.frames[fr] !== undefined ? l.frames[fr] : fr;
    const cw = sheet.naturalWidth / l.cols, ch = sheet.naturalHeight / l.rows;
    c.save();
    c.translate(x, y);
    c.rotate(rot || 0);
    c.scale(facing || 1, 1);
    c.drawImage(sheet, (cell % l.cols) * cw, Math.floor(cell / l.cols) * ch, cw, ch, -l.footX, -l.footY, l.width, l.height);
    c.restore();
  }

  // ---------- 무대 ----------
  function backdrop(c, V, m) {
    const g = ground(), night = m.theme === 'night', high = m.theme === 'high' || m.theme === 'globe';
    c.fillStyle = night ? '#100e30' : '#190d24';
    c.fillRect(-8, -8, 656, 376);
    const im = V.img('bg/' + (night ? 'night' : 'circus'));
    if (V.ready(im)) c.drawImage(im, 0, high ? -46 : 0, 640, 360);
    c.fillStyle = high ? 'rgba(8,5,22,0.62)' : 'rgba(25,8,36,0.28)';
    c.fillRect(0, 0, 640, 360);
    if (high) {
      // 안전망이 없는 아래쪽: 어둠과 조그만 객석
      const gr = c.createLinearGradient(0, 270, 0, 360);
      gr.addColorStop(0, 'rgba(3,2,10,0)'); gr.addColorStop(1, 'rgba(3,2,10,0.92)');
      c.fillStyle = gr; c.fillRect(0, 270, 640, 90);
      for (let i = 0; i < 46; i++) disc(c, (i * 97) % 640, 334 + (i % 3) * 9 + Math.sin(m.t * 0.1 + i) * 1.5, 3, i % 2 ? '#6a5a86' : '#86688f');
    } else {
      c.fillStyle = night ? '#353151' : '#59233a';
      c.fillRect(0, g, 640, 64);
      line(c, 0, g, 640, g, night ? '#9d9bbf' : '#f2b971', 3);
      for (let x = 0; x < 640; x += 32) line(c, x, g + 3, x - 12, g + 33, 'rgba(15,9,34,0.27)', 2);
    }
  }

  function audience(c, V, m) {
    if (m.theme === 'high' || m.theme === 'globe') return;
    const d = m.d, cheering = m.state === 'roar' || (m.act === 0 && d.pulse > 0);
    const stomp = m.act === 0 && m.state !== 'roar' ? Math.max(0, 1 - (m.st % 30) / 8) * 5 : 0;
    for (let i = 0; i < 13; i++) {
      const x = 22 + i * 50, hop = cheering ? Math.abs(Math.sin(m.t * 0.3 + i)) * 7 : stomp * (i % 2 ? 1 : 0.5);
      actor(c, V, cheering ? 'aud-tell' : 'aud-normal', x, 374 - hop, 0.62, 0, x > 320, 'brightness(0.62)');
    }
  }

  function spot(c, x, y, r, a) {
    const g = c.createLinearGradient(0, 0, 0, y);
    g.addColorStop(0, 'rgba(255,224,140,' + a + ')');
    g.addColorStop(1, 'rgba(255,224,140,' + a * 0.3 + ')');
    poly(c, [[x - 8, -10], [x + 8, -10], [x + r, y], [x - r, y]], g);
    oval(c, x, y, r, 10, 'rgba(255,224,140,' + a * 0.6 + ')');
  }

  // ---------- 소품 ----------
  function barrel(c, o, bomb, shake) {
    const x = o.x + (shake || 0), y = o.y - (o.lift || 0);
    oval(c, o.x, o.y + 1, 30, 6, 'rgba(0,0,0,0.35)');
    poly(c, [[x - 29, y], [x - 25, y - 63], [x + 25, y - 63], [x + 29, y]], '#d93d52', INK, 3);
    for (const k of [-1, 1]) poly(c, [[x + k * 6, y - 2], [x + k * 5, y - 61], [x + k * 16, y - 61], [x + k * 18, y - 2]], '#f6c94b');
    box(c, x - 30, y - 13, 60, 8, '#8d5b3c', INK, 2, 3);
    box(c, x - 27, y - 57, 54, 8, '#8d5b3c', INK, 2, 3);
    oval(c, x, y - 63, 25, 6, '#f08a76', INK, 2);
    star(c, x, y - 34, 11, CREAM);
    if (bomb) { disc(c, x + 16, y - 68, 6, '#2b2238', INK); line(c, x + 18, y - 73, x + 23, y - 79, GOLD, 2); }
  }
  function bombIcon(c, x, y, lit, t) {
    disc(c, x, y, 13, '#2b2238', INK, 3);
    disc(c, x - 4, y - 4, 3, '#8c86a8');
    box(c, x - 5, y - 17, 10, 6, '#55506e', INK, 2, 2);
    line(c, x, y - 17, x + 8, y - 28, '#d8c09a', 2.5);
    if (lit) { star(c, x + 9, y - 30, 6 + Math.sin(t * 0.8) * 2, '#ffb03a', t * 0.3); disc(c, x + 9, y - 30, 2.5, '#fff'); }
  }
  function tail(c, x0, x1, y) {
    // 통 밑으로 말랑하게 늘어난 꼬리(몸)
    c.save();
    c.lineCap = 'round';
    line(c, x0, y - 6, x1, y - 6, INK, 17);
    line(c, x0, y - 6, x1, y - 6, '#f7e3ea', 12);
    disc(c, x1, y - 6, 9, '#f7e3ea', INK, 2.5);
    c.restore();
  }
  function table(c, y) {
    box(c, 164, y, 312, 12, '#7a4330', INK, 3, 4);
    for (const x of [184, 448]) box(c, x, y + 11, 8, ground() - y - 11, '#5b2f25', INK, 2, 1);
    for (let x = 172; x < 470; x += 22) poly(c, [[x, y + 12], [x + 11, y + 22], [x + 22, y + 12]], '#d93d52', INK, 1.5);
  }
  function hammer(c, x, y, s, rot) {
    c.save();
    c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
    box(c, -6, -8, 12, 62, '#9a6a42', INK, 3, 3);
    box(c, -38, -40, 76, 36, '#c9ccda', INK, 4, 7);
    box(c, -38, -40, 16, 36, '#8f93a8', INK, 3, 5);
    box(c, 22, -40, 16, 36, '#8f93a8', INK, 3, 5);
    star(c, 0, -22, 10, GOLD);
    c.restore();
  }
  function glove(c, x, y, s) {
    c.save();
    c.translate(x, y); c.scale(s, s);
    for (let i = 0; i < 4; i++) disc(c, -3, 34 - i * 8, 6, i % 2 ? '#f6c94b' : '#fff', INK, 2);
    disc(c, 0, -6, 21, RED, INK, 4);
    disc(c, -17, 2, 9, RED, INK, 3);
    line(c, -8, -18, 10, -18, '#ffb3bf', 3);
    c.restore();
  }
  function fireworks(c, f) {
    if (!f) return;
    const colors = ['#ff6f91', '#ffd45e', '#7fe0ff', '#b98bff'];
    if (f.t < 16) { line(c, f.x, 320 - (320 - f.y) * f.t / 16, f.x, 340 - (320 - f.y) * f.t / 16, '#ffe9b0', 2); return; }
    const q = (f.t - 16) / 48;
    c.save();
    c.globalAlpha = Math.max(0, 1 - q);
    for (let i = 0; i < 26; i++) {
      const a = i * TAU / 26, r = (i % 2 ? 72 : 46) * Math.sqrt(q);
      const x = f.x + Math.cos(a) * r, y = f.y + Math.sin(a) * r + q * q * 30;
      line(c, x, y, x - Math.cos(a) * 9, y - Math.sin(a) * 9, colors[(f.hue + i % 2) % 4], 3);
      disc(c, x, y, 2.2, '#fff');
    }
    c.restore();
  }
  function board(c, x, y, r, feet, t) {
    if (feet) {
      const hop = Math.abs(Math.sin(t * 0.25)) * 3;
      for (const k of [-1, 1]) oval(c, x + k * 11, y + r + 7 - (k > 0 ? hop : 3 - hop), 8, 5, '#f7e3ea', INK, 2);
    } else box(c, x - 3, y + r - 2, 6, ground() - y - r + 2, '#8d5b3c', INK, 2, 1);
    for (let i = 0; i < 4; i++) disc(c, x, y, r - i * 7.5, i % 2 ? CREAM : RED, i ? null : INK, 3);
  }
  function fireRing(c, x, y, t, used) {
    c.save();
    c.globalAlpha = used ? 0.45 : 1;
    oval(c, x, y, 13, 33, null, '#8d2a1f', 8);
    oval(c, x, y, 13, 33, null, '#ff8a3d', 4);
    for (let i = 0; i < 14; i++) {
      const a = i * TAU / 14 + t * 0.03, u = x + Math.cos(a) * 14, v = y + Math.sin(a) * 34;
      disc(c, u, v - 3 - Math.abs(Math.sin(t * 0.2 + i)) * 6, 3.4, i % 2 ? '#ffd45e' : '#ff6a2a');
    }
    c.restore();
  }
  function head(c, x, y, s, blink, filter) {
    c.save();
    c.translate(x, y); c.scale(s, s);
    if (filter) c.filter = filter;
    disc(c, 0, 0, 10, '#f7e3ea', INK, 2);
    c.beginPath(); c.arc(0, -2, 10, Math.PI, TAU); c.closePath(); c.fillStyle = '#8f93a8'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    for (const k of [-1, 1]) {
      poly(c, [[k * 8, -6], [k * 15, -13], [k * 10, -2]], '#fff', INK, 1.5);
      if (blink) line(c, k * 4 - 2.5, 3, k * 4 + 2.5, 3, INK, 1.8);
      else { disc(c, k * 4, 3, 2.6, INK); disc(c, k * 4 - 0.8, 2.2, 0.9, '#fff'); }
    }
    disc(c, 0, 6, 1.1, '#c9808f');
    c.restore();
  }
  function bike(c, V, x, y, s, ang, blink, rider) {
    c.save();
    c.translate(x, y);
    const flip = Math.cos(ang) < 0;
    const tilt = clamp(Math.atan2(Math.sin(ang), Math.abs(Math.cos(ang))), -0.9, 0.9);
    c.rotate(flip ? -tilt : tilt);
    c.scale(flip ? -s : s, s);
    if (!prop(c, V, 'ccp-bike', 0, 0, 0.72)) { disc(c, -13, 6, 7, INK); disc(c, 13, 6, 7, INK); box(c, -14, -5, 28, 9, RED, INK, 2); }
    if (rider) { box(c, -7, -15, 12, 12, '#d93d52', INK, 2, 4); head(c, 0, -22, 0.82, blink); }
    c.restore();
  }

  // ---------- 화면 순서 ----------
  function under(c, G, V) {
    const m = G.cx, b = find(G);
    if (!m || !b) return;
    const d = m.d, t = m.t, g = ground(), s = m.st;
    c.save();
    backdrop(c, V, m);
    audience(c, V, m);
    const act = m.act, cine = m.cine;

    if (!cine && act === 0) {
      spot(c, 430, g, 62, 0.34);
      spot(c, 170, g, 40, 0.18);
    } else if (!cine && act === 1) {
      // 뒤에 선 추랑이 → 늘어난 꼬리 → 탁자와 통
      const open = d.barrels[d.target];
      const showing = m.state === 'show' || (m.state === 'reveal' && d.choice >= 0 && d.barrels[d.choice] === open);
      if (showing) actor(c, V, m.state === 'reveal' ? 'circus-hurt' : 'circus-cheer', open.x, d.y - 1, 0.95, 0, true);
      else if (m.state === 'reveal' && s >= 20) actor(c, V, 'circus-clap', open.x, d.y - 4, 0.95, 0, true);
      if (d.stretch) {
        const x0 = d.slots[d.stretch.from], x1 = lerp(x0, d.slots[d.stretch.to], d.stretch.q);
        actor(c, V, 'circus-throw', x0 + (d.stretch.to > d.stretch.from ? -38 : 38), d.y + 6, 0.82, 0, d.stretch.to < d.stretch.from);
        if (d.stretch.q > 0) tail(c, x0, x1, d.y + 12);
      }
      table(c, d.y);
      if (d.round === 1 && (m.state === 'shuffle' || m.state === 'pick')) {
        const o = d.barrels[d.target];   // 첫 판은 꼬리가 삐져나와 누가 봐도 뻔합니다.
        tail(c, o.x, o.x + 40, o.y + 4);
      }
      const order = d.barrels.slice().sort((a, z) => a.y - z.y);
      for (const o of order) barrel(c, o, false, 0);
    } else if (!cine && act === 3) {
      fireworks(c, d.fw);
    } else if (!cine && act === 4) {
      for (const r of d.rings) fireRing(c, r.x, r.y, t, r.used);
      for (const f of d.fakes) board(c, f.x, f.y, 28, false, t);
      prop(c, V, 'ccp-base', d.cannon.x - 8, g - 16, 1);
    } else if (act === 5 || (cine && cine.name === 'netcut')) {
      if (cine) {
        const k = cine.t, cut = k >= 70;
        const drop = cut ? Math.min(80, (k - 70) * 2.4) : 0;
        c.save();
        c.globalAlpha = cut ? Math.max(0, 1 - (k - 70) / 60) : 1;
        for (let x = 0; x < 640; x += 16) {
          line(c, x, 318 + drop, x + 16, 334 + drop, '#e0cbb8', 1.4);
          line(c, x, 334 + drop, x + 16, 318 + drop, '#e0cbb8', 1.4);
        }
        c.restore();
      } else {
        const sag = (x) => Math.sin(clamp((x - 40) / 560, 0, 1) * Math.PI) * (d.stomp ? 4 : 7) + (m.state ? Math.sin(x * 0.05 + t * 0.4) * 0.8 : 0);
        for (const x of [40, 600]) { box(c, x - 6, d.y - 26, 12, 140, '#7a4330', INK, 3, 3); disc(c, x, d.y - 28, 8, GOLD, INK, 2); }
        c.beginPath();
        for (let x = 40; x <= 600; x += 14) c[x === 40 ? 'moveTo' : 'lineTo'](x, d.y + 2 + sag(x) - 6);
        c.strokeStyle = INK; c.lineWidth = 6; c.stroke();
        c.strokeStyle = '#f3dcae'; c.lineWidth = 2.5; c.stroke();
      }
    } else if (act === 6 || (cine && cine.name === 'fall')) {
      const ball = d.ball || { x: 320, y: 170, r: 148 }, yaw = d.yaw || 0, pitch = d.pitch || 0;
      disc(c, ball.x, ball.y, ball.r, 'rgba(10,16,38,0.55)', '#2b2942', 11);
      disc(c, ball.x, ball.y, ball.r, null, '#c4c3cf', 3);
      c.save();
      c.beginPath(); c.arc(ball.x, ball.y, ball.r, 0, TAU); c.clip();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 8 + yaw;
        oval(c, ball.x, ball.y, Math.abs(Math.cos(a)) * ball.r, ball.r, null, 'rgba(185,215,232,0.26)', 1.4);
      }
      for (let i = 0; i < 7; i++) {
        const a = i * Math.PI / 7 + pitch, v = Math.cos(a);
        oval(c, ball.x, ball.y + Math.sin(a) * ball.r * 0.9, ball.r * Math.max(0.25, Math.abs(v)), 6 + Math.abs(Math.sin(a)) * 24, null, 'rgba(185,215,232,0.2)', 1.4);
      }
      c.restore();
    } else if (act === 7) {
      spot(c, 110, g, 44, 0.3);
      if (!cine && d.look > 0) for (let i = 0; i < 3; i++) fireworks(c, { x: 500 + i * 46, y: 70 + i * 34, t: 16 + ((200 - d.look + i * 17) % 48), hue: i });
      if (!cine || m.cine.t < 350) {
        table(c, d.y);
        for (const o of d.barrels) barrel(c, o, o.bomb && !cine, o.drop > 0 ? Math.sin(o.drop * 2) * 3 : 0);
        for (const o of d.barrels) if (o.lift > 20) bombIcon(c, o.x, d.y - 14, !!cine, t);
      }
    }
    if (m.dim > 0) { c.fillStyle = 'rgba(3,3,14,' + m.dim * 0.55 + ')'; c.fillRect(0, 0, 640, 360); }
    c.restore();
  }

  function over(c, G, V) {
    const m = G.cx, b = find(G);
    if (!m || !b) return;
    const d = m.d, t = m.t, p = G.player, s = m.st, g = ground(), act = m.act, cine = m.cine;
    c.save();

    if (!cine && act === 0) {
      // 채찍 대신 지팡이
      if (!prop(c, V, 'ccp-staff', b.x - 30, b.y - 36, 1, m.st > 40 ? -1.25 : -0.2)) line(c, b.x - 24, b.y - 30, b.x - 58, b.y - 44, INK, 4);
    } else if (!cine && act === 1) {
      if (m.state === 'shill') actor(c, V, 'aud-tell', 320, 362 - Math.min(1, s / 10) * 30, 1.15, 0, false);
      if (m.state === 'reveal' && d.choice >= 0) {
        const o = d.barrels[d.choice];
        if (d.result === 'win') {
          const q = clamp((s - 20) / 14, 0, 1);
          hammer(c, o.x, lerp(-30, o.y - 24, q * q), 1.5, 0);
          if (s > 34 && s < 70) label(c, '깡!', o.x + 58, o.y - 70, 26, GOLD);
        } else if (d.result === 'punch' && s >= 20) {
          const q = clamp((s - 20) / 8, 0, 1);
          glove(c, lerp(o.x, p.x, q * 0.75), lerp(o.y - 40, p.y - 30, q * 0.75) - Math.sin(q * Math.PI) * 30, 1 + q * 0.5);
        }
      }
    } else if (!cine && act === 2) {
      if (m.state === 'start') {
        const y = g - Math.abs(Math.sin(s * 0.35)) * 12;
        actor(c, V, 'circus-roll', d.run, y, 1.1, 0, false);
        barrel(c, { x: d.run, y: y - 34, lift: 0 }, false, 0);
      }
    } else if (!cine && act === 3) {
      // 늘어나는 왼팔
      const a = d.shoulder, h = d.hand;
      if (m.state !== 'caught' || s < 26) {
        const mx = (a.x + h.x) / 2, my = Math.max(a.y, h.y) + 16;
        c.lineCap = 'round';
        for (const [color, w] of [[INK, 14], ['#f7e3ea', 9]]) {
          c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(mx, my, h.x, h.y);
          c.strokeStyle = color; c.lineWidth = w; c.stroke();
        }
        disc(c, h.x, h.y, 11, '#fff', INK, 3);
        for (let i = -1; i <= 1; i++) line(c, h.x - 9, h.y + i * 5, h.x - 15, h.y + i * 7, INK, 3);
      }
      if (m.state === 'grab') {
        const r = 24 + Math.sin(s * 0.6) * 4;
        disc(c, h.x, h.y, r, null, GOLD, 3);
        label(c, '지금 클릭!', h.x, h.y - 40, 15, GOLD);
      }
      for (const e of d.embers) {
        if (e.warn > 0) oval(c, e.x, g - 2, 13, 4, 'rgba(255,90,60,0.45)', RED, 1.5);
        else { disc(c, e.x, e.y, 7, '#ff8a3d', '#8d2a1f', 2); disc(c, e.x, e.y - 8, 3.5, '#ffd45e'); }
      }
    } else if (!cine && act === 4) {
      const k = d.cannon;
      const angle = d.pull && d.pull.len > 6 ? Math.atan2(-d.pull.dy, d.pull.dx) : d.shot ? -0.7 : -0.6;
      prop(c, V, 'ccp-barrel', k.x, k.y - 6, 1.05, angle);
      prop(c, V, 'ccp-base', k.x - 4, g - 14, 1);
      if (m.state === 'aim' || m.state === 'start') head(c, k.x + Math.cos(angle) * 30, k.y - 6 + Math.sin(angle) * 30 - 2, 1, false, 'hue-rotate(160deg)');
      if (d.pull && d.drag) {
        const len = Math.hypot(d.pull.dx, d.pull.dy) || 1, q = Math.min(1, d.max / len);
        let x = k.x + 18, y = k.y - 14, vx = d.pull.dx * q * d.k, vy = d.pull.dy * q * d.k;
        for (let i = 0; i < 30; i++) { vy += d.g; x += vx; y += vy; if (i % 3 === 2) disc(c, x, y, 2.6, 'rgba(255,241,214,' + (1 - i / 36) + ')'); }
        line(c, d.drag.x, d.drag.y, m.mouse.x, m.mouse.y, 'rgba(255,218,82,0.85)', 3);
        disc(c, m.mouse.x, m.mouse.y, 7, GOLD, INK, 2);
        label(c, Math.round(d.pull.len / d.max * 100) + '%', m.mouse.x, m.mouse.y - 18, 12, GOLD);
      }
      // 과녁: 진짜는 밑에 짧은 발이 있습니다.
      actor(c, V, m.state === 'hit' ? 'circus-fly' : 'circus-normal', d.target.x + (m.state === 'hit' ? 30 : 16), d.target.y + 34, 0.85, m.state === 'hit' ? s * 0.12 : 0, true);
      if (m.state !== 'hit') board(c, d.target.x, d.target.y, 30, true, t);
      else for (let i = 0; i < 8; i++) { const a = i * TAU / 8, r = s * 3; poly(c, [[d.target.x + Math.cos(a) * r, d.target.y + Math.sin(a) * r], [d.target.x + Math.cos(a + 0.5) * (r + 14), d.target.y + Math.sin(a + 0.5) * (r + 14)], [d.target.x + Math.cos(a) * (r + 8), d.target.y + Math.sin(a) * (r + 8) + s]], i % 2 ? CREAM : RED, INK, 1.5); }
      if (d.flame > 0 && m.state === 'fly') for (let i = 1; i < 7; i++) disc(c, p.x - d.shot.vx * i * 1.6, p.y - 22 - d.shot.vy * i * 1.6, 9 - i, i % 2 ? '#ffd45e' : '#ff6a2a');
      if (m.state === 'heave' && s > 0 && s < 34 && d.from) for (let i = -2; i <= 2; i++) actor(c, V, 'aud-tell', d.from.x + i * 30, 368 - Math.abs(Math.sin(s * 0.35 + i)) * 12, 0.72, 0, i > 0);
    } else if (!cine && act === 5) {
      const x0 = d.ragX, x1 = d.bossX, y = d.y;
      // 라그와 균형 장대(망치)
      const f = d.fall && d.fall.who === 'rag' ? d.fall : null;
      const ry = f ? y + Math.min(46, f.t * 4) - (f.t > 56 ? (f.t - 56) * 2 : 0) : p.y;
      const th = f ? f.side * 0.5 * Math.max(0, 1 - f.t / 60) : d.th;
      rag(c, G, V, x0, ry, th, 1, d.swing > 6 ? 2 : 0);
      c.save();
      c.translate(x0, ry); c.rotate(th); c.translate(0, -30);
      const half = d.charge > 0 ? 22 : 30 + d.ext * 78;
      if (d.swing > 0) {
        const q = 1 - d.swing / 20;
        hammer(c, 24 + Math.sin(q * Math.PI) * 92, -18 + q * 22, 0.7 + d.power / 90, -0.9 + q * 2.4);
      } else {
        line(c, -half, 0, half, 0, INK, 8);
        line(c, -half, 0, half, 0, '#c79b63', 4);
        for (const k of [-1, 1]) box(c, k * half - 7, -10, 14, 20, '#c9ccda', INK, 2.5, 3);
      }
      c.restore();
      if (d.charge > 0) { box(c, x0 - 24, y - 92, 48, 7, '#2b2238', INK, 2, 2); box(c, x0 - 23, y - 91, 46 * d.charge / 60, 5, GOLD, null, 0, 1); }
      // 추랑이
      const bf = d.fall && d.fall.who === 'boss' ? d.fall : null;
      const by = bf ? y + Math.min(50, bf.t * 4) - (bf.t > 56 ? (bf.t - 56) * 2.1 : 0) : y;
      const pose = bf ? 'circus-cling' : d.stagger > 0 ? 'circus-fall' : d.arm > 0 ? 'circus-tell' : 'circus-balance';
      actor(c, V, pose, x1, by, b.scale || 1.15, bf ? 0 : d.bth, true);
      if (d.arm > 0) label(c, '팔을 모았다! 지금 쿵!', x1, y - 96, 14, '#ff9aa8');
      // 균형 눈금
      for (const [x, v] of [[x0, d.th], [x1, d.bth]]) {
        c.beginPath(); c.arc(x, y + 44, 22, -Math.PI * 0.85, -Math.PI * 0.15); c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 4; c.stroke();
        const a = -Math.PI / 2 + clamp(v, -1.05, 1.05) * 1.0;
        line(c, x, y + 44, x + Math.cos(a) * 24, y + 44 + Math.sin(a) * 24, Math.abs(v) > 0.7 ? RED : GOLD, 3.5);
      }
    } else if (!cine && act === 6) {
      if (m.state === 'spin' || m.state === 'start') {
        const list = d.bikes.filter((o) => o.alive).slice().sort((a, z) => a.z - z.z);
        for (const o of list) {
          const depth = (o.z + d.ball.r) / (d.ball.r * 2);
          c.save();
          c.globalAlpha = 0.55 + depth * 0.45;
          bike(c, V, o.x, o.y, 0.68 + depth * 0.5, o.ang, o.real && m.t % 80 < 10, true);
          c.restore();
        }
        label(c, '남은 가짜 ' + d.left, 320, 14, 13, CREAM);
      } else if (m.state === 'drop') {
        if (d.bikeAt) bike(c, V, d.bikeAt.x, d.bikeAt.y, 1.15, m.st < 40 ? m.st * 0.3 : 0, false, false);
        actor(c, V, 'circus-fall', d.run ? d.run.x : d.drop.x + m.st * 2, d.run ? g : lerp(d.drop.y, g, clamp(m.st / 40, 0, 1)), 1.1, m.st < 40 ? m.st * 0.2 : 0, true);
      } else if (d.ride) {
        bike(c, V, p.x, g - 11, 1.25, d.ride.dir > 0 ? 0 : Math.PI, false, false);
        rag(c, G, V, p.x - d.ride.dir * 3, p.y - 4, 0, d.ride.dir, 0);
        actor(c, V, m.state === 'done' || d.ramCd > 40 ? 'circus-hurt' : 'circus-kick', d.run.x, g + d.run.y, 1.1, d.ramCd > 40 ? d.ramCd * 0.25 : 0, d.run.vx < 0);
      }
    } else if (cine && cine.name === 'ending') {
      const k = cine.t, st = d.stage;
      if (st.fuse && k < 350) {
        const o = d.barrels[d.pick];
        bombIcon(c, o.x, d.y - 24 - Math.min(20, (k - 96) * 0.8), true, t);
      }
      if (st.charred) {
        const x = b.x, y = g;
        actor(c, V, 'circus-down', x, y, 1.15, 0, true, 'brightness(0.24) saturate(0.4)');
        for (const side of [-1, 1]) {   // 점 눈이 엑스자
          const ex = x + side * 5.9, ey = y + 2 - 32;
          line(c, ex - 3, ey - 3, ex + 3, ey + 3, '#fff', 2.2);
          line(c, ex - 3, ey + 3, ex + 3, ey - 3, '#fff', 2.2);
        }
        if (k >= 440 && k < 560) {   // 손뼉을 치려던 두 손이 끝내 닿지 못합니다.
          const near = Math.min(1, (k - 440) / 56), fall = k > 500 ? (k - 500) * (k - 500) * 0.012 : 0;
          for (const side of [-1, 1]) disc(c, x + side * lerp(34, 9, near), Math.min(g - 6, y - 58 + fall), 7, '#4a3f4c', INK, 2);
        }
        for (let i = 0; i < 5; i++) { const q = ((k + i * 23) % 90) / 90; disc(c, x - 20 + i * 10 + Math.sin(k * 0.05 + i) * 5, y - 30 - q * 70, 5 + q * 9, 'rgba(150,145,160,' + (1 - q) * 0.4 + ')'); }
      }
      if (st.hatQ !== undefined) {
        const q = st.hatQ;
        prop(c, V, 'ccp-hat', lerp(p.x, b.x, q), lerp(p.y - 46, g - 30, q) - Math.sin(q * Math.PI) * 90, 1.25, q * TAU);
      }
    } else if (!cine && act === 7) {
      for (let i = 0; i < 3; i++) if (d.barrels[i].bomb && d.barrels[i].drop > 0) bombIcon(c, d.barrels[i].x, d.y - 66 - d.barrels[i].drop * 4, false, t);
      if (m.state === 'start') {
        const q = d.hat;
        prop(c, V, 'ccp-hat', lerp(b.x, p.x, q), lerp(b.y - 70, p.y - 46, q) - Math.sin(q * Math.PI) * 110, 1.25, q * TAU);
      } else prop(c, V, 'ccp-hat', p.x, p.y - 46, 1.25, 0);
      if (d.look === 0 && m.state === 'play') {   // 손가락 사이로 훔쳐보기
        for (const k of [-1, 1]) disc(c, b.x + k * 9, b.y - 33, 8, '#fff', INK, 2);
        for (const k of [-1, 1]) disc(c, b.x + k * 9 + clamp((m.mouse.x - b.x) / 200, -2, 2), b.y - 34, 2.6, INK);
      }
    }
    if (cine && (cine.name === 'netcut' || cine.name === 'fall') && cine.name === 'netcut' && cine.t >= 62 && cine.t < 100) {
      line(c, b.x - 40, 322, b.x - 8, 300 + (cine.t % 6), '#fff', 3);
      label(c, '싹둑!', b.x - 46, 292, 18, '#fff');
    }
    c.restore();
  }

  function screen(c, G, V) {
    const m = G.cx, b = find(G);
    if (!m || !b) return;
    const d = m.d;
    c.save();
    if (!m.cine && m.act === 3) {
      // 마우스 = 라그의 눈: 보는 곳만 환하게
      const x = m.mouse.x, y = m.mouse.y;
      const gr = c.createRadialGradient(x, y, 34, x, y, 150);
      gr.addColorStop(0, 'rgba(0,0,12,0)'); gr.addColorStop(1, 'rgba(0,0,12,0.42)');
      c.fillStyle = gr; c.fillRect(0, 0, 640, 360);
      disc(c, x, y, 34, null, 'rgba(255,241,214,0.55)', 2);
      oval(c, x, y - 44, 11, 7, '#fff', INK, 2); disc(c, x, y - 44, 3.5, INK);
    }
    for (const o of m.marks) {   // 광대 주먹 자국
      c.save();
      c.globalAlpha = Math.min(0.62, o.t / 150);
      c.translate(o.x, o.y); c.rotate(o.rot);
      oval(c, 0, 4, 30, 26, '#e8455c');
      for (let i = 0; i < 4; i++) oval(c, -21 + i * 14, -24, 7, 10, '#e8455c');
      oval(c, -33, 8, 8, 12, '#e8455c');
      for (let i = 0; i < 7; i++) disc(c, Math.cos(i * 2.4) * 46, Math.sin(i * 2.4) * 40, 3 + (i % 3), '#e8455c');
      c.restore();
    }
    if (m.cine && m.cine.name === 'ending' && d.stage.boom) {
      const k = m.cine.t - d.stage.boom;
      if (k < 40) { c.fillStyle = 'rgba(255,246,210,' + (1 - k / 40) + ')'; c.fillRect(0, 0, 640, 360); }
      if (k < 70) for (let i = 0; i < 18; i++) disc(c, 320 + Math.cos(i * 2.4) * k * (2 + i % 4), 250 + Math.sin(i * 2.4) * k * (1 + i % 3) * 0.8, 30 - k * 0.3 + (i % 5) * 4, i % 3 ? 'rgba(255,140,50,' + (1 - k / 70) + ')' : 'rgba(255,220,90,' + (1 - k / 70) + ')');
      if (k >= 20 && k < 110) { c.fillStyle = 'rgba(70,66,82,' + 0.7 * (1 - (k - 20) / 90) + ')'; c.fillRect(0, 0, 640, 360); }
    }
    c.restore();
  }

  // ---------- 창밖 바탕화면 ----------
  let shot = null;
  function desktop(c, G, V, m) {
    const d = m.d, z = d.z || 0;
    if (z <= 0) return;
    const cv = c.canvas;
    if (!shot) shot = document.createElement('canvas');
    if (shot.width !== cv.width || shot.height !== cv.height) { shot.width = cv.width; shot.height = cv.height; }
    const s = shot.getContext('2d');
    s.clearRect(0, 0, shot.width, shot.height);
    s.drawImage(cv, 0, 0);

    const pan = d.ox * 1.4;
    const gr = c.createLinearGradient(0, 0, 0, 360);
    gr.addColorStop(0, '#24507a'); gr.addColorStop(1, '#3d8a8a');
    c.fillStyle = gr; c.fillRect(0, 0, 640, 360);
    for (let i = 0; i < 9; i++) oval(c, ((i * 190 - pan * 0.35) % 900 + 900) % 900 - 100, 320 + (i % 3) * 12, 130, 44, i % 2 ? '#4f9a62' : '#418557');
    const names = ['내 PC', '휴지통', '방송 설정', '밀린 알림 47', '새 폴더', '새 폴더 (2)', '추랑이 금지', '대검.zip'];
    names.forEach((name, i) => {
      const x = 46 + i * 106 - pan, y = i % 2 ? 286 : 70 + (i % 3) * 46;
      if (x < -50 || x > 690) return;
      box(c, x - 16, y - 14, 32, 26, i % 3 ? '#f4cf63' : '#dfe6f2', INK, 2, 3);
      label(c, name, x, y + 24, 10, '#fff');
    });
    // 새 폴더 뒤로 삐져나온 엉덩이
    const bx = d.butt.x, by = d.butt.y + (d.seen ? Math.sin(m.t * 0.25) * 2 : 0);
    if (m.state === 'win') {
      oval(c, bx - 6, by, 24, 21, '#f7e3ea', INK, 3);
      oval(c, bx + 12, by, 19, 20, '#f7e3ea', INK, 3);
      oval(c, bx + 2, by - 17, 17, 8, '#d93d52', INK, 2.5);
      disc(c, bx + 28, by - 6, 8, '#fff', INK, 2.5);
      for (const k of [-1, 1]) oval(c, bx + 2 + k * 11, by + 21, 9, 6, '#f7e3ea', INK, 2.5);
      box(c, bx + 24, by - 12, 46, 40, '#f4cf63', INK, 3, 4);
    }
    box(c, 0, 342, 640, 18, '#15203a', null, 0, 0);
    label(c, '▦  라그라이크.exe — 방송 중 아님', 112, 351, 10, '#cfe0ff');

    // 게임 창
    const r = d.rect, w = lerp(640, r.w, z), h = lerp(360, r.h, z), x = lerp(0, r.x, z), y = lerp(0, r.y, z);
    box(c, x - 4, y - 24 * z - 4, w + 8, h + 24 * z + 8, '#1b1830', d.drag ? GOLD : '#8d80d0', 3, 6);
    if (z > 0.6) {
      label(c, '라그라이크 — 부재중 알림 47건', x + 112, y - 12, 11, '#fff');
      label(c, '—  ☐  ✕', x + w - 34, y - 12, 11, '#cfd0e8');
    }
    c.drawImage(shot, 0, 0, shot.width, shot.height, x, y, w, h);
    if (m.state === 'pull') {
      const k = m.st;
      if (k < 56) actor(c, V, 'circus-fly', lerp(d.butt.x, 320, clamp(k / 50, 0, 1)), lerp(d.butt.y + 14, 190, clamp(k / 50, 0, 1)) - Math.sin(clamp(k / 50, 0, 1) * Math.PI) * 120, 1.2, k * 0.25, true);
      if (k < 30) label(c, '뽁!', d.butt.x - 30, d.butt.y - 50, 24, GOLD);
    }
  }

  function top(c, G, V) {
    const m = G.cx, b = find(G);
    if (!m || !b) return;
    const d = m.d;
    c.save();
    if (!m.cine && m.act === 2) desktop(c, G, V, m);

    if (!m.cine && m.act === 0) {
      // 함성 게이지와 마이크 단추
      if (m.state === 'voice' || m.state === 'roar') {
        box(c, 170, 98, 300, 16, '#20183a', '#fff1d6', 2, 6);
        const w = 296 * clamp(d.meter, 0, 1);
        if (w > 1) box(c, 172, 100, w, 12, d.meter > 0.7 ? GOLD : '#ff7aa0', null, 0, 5);
        label(c, '객석 함성 ' + Math.round(d.meter * 100) + '%', 320, 126, 13, CREAM);
      }
      const st = mic.state, r = d.mic;
      box(c, r.x, r.y, r.w, r.h, st === 'on' ? '#2f6b4f' : '#322c55', GOLD, 2, 8);
      label(c, st === 'on' ? '🎤 마이크 켜짐' : st === 'asking' ? '허용을 눌러 주세요' : st === 'denied' ? '마이크 없음 · 스페이스!' : '🎤 마이크 켜기', r.x + r.w / 2, r.y + r.h / 2 + 1, 13, '#fff');
    }
    if (!m.cine && m.act === 7 && m.state === 'play') {
      for (const [r, text, color] of [[d.fwBtn, '🎆 불꽃놀이', d.look > 0 ? '#5a5570' : '#7a3a8c'], [d.pickBtn, '골라! ▶', '#8c3a46']]) {
        box(c, r.x, r.y, r.w, r.h, color, GOLD, 2, 8);
        label(c, text, r.x + r.w / 2, r.y + r.h / 2 + 1, 14, '#fff');
      }
    }

    const lifted = !m.cine && m.act === 2 && d.z > 0;
    if (m.line && !(m.cine && m.cine.name === 'ending' && d.stage.stamp)) {
      c.font = 'bold 15px "Malgun Gothic", sans-serif';
      const w = Math.min(600, c.measureText(m.line.text).width + 40), y = lifted ? 316 : m.act === 0 ? 78 : 66;
      if (!lifted || m.state !== 'win') {
        box(c, 320 - w / 2, y - 15, w, 30, 'rgba(21,10,31,0.9)', '#c89252', 1.5, 8);
        label(c, m.line.text, 320, y, 15, m.line.color);
      }
    }
    for (const o of m.bubbles) {
      c.font = 'bold 13px "Malgun Gothic", sans-serif';
      const w = c.measureText(o.text).width + 18, x = clamp(o.x, w / 2 + 4, 636 - w / 2);
      box(c, x - w / 2, o.y - 12, w, 24, '#fff', INK, 2, 10);
      c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(o.text, x, o.y + 1);
    }
    if (m.hint && !m.cine) {
      const y = m.act === 0 ? 146 : (m.act === 2 ? 330 : m.act === 7 ? 348 : 93);
      c.font = 'bold 12px "Malgun Gothic", sans-serif';
      const w = c.measureText(m.hint).width + 20;
      box(c, 320 - w / 2, y - 10, w, 20, 'rgba(10,8,28,0.78)', null, 0, 8);
      label(c, m.hint, 320, y, 12, '#aef7e6');
    }
    if (m.cine && m.cine.name === 'ending' && d.stage.stamp) {
      const k = m.cine.t - d.stage.stamp, s = k < 8 ? 2.4 - k * 0.175 : 1;
      c.translate(320, 150); c.rotate(-0.17); c.scale(s, s);
      box(c, -120, -36, 240, 72, 'rgba(255,240,230,0.16)', '#ff3d52', 7, 10);
      label(c, '공 연  종 료', 0, 2, 34, '#ff3d52');
    }
    c.restore();
  }

  // ---------- 마이크 ----------
  // 소리 크기만 그 자리에서 재고, 녹음하거나 어디로 보내지 않습니다.
  const mic = { state: 'off', stream: null, ctx: null, node: null, data: null };

  function micStop() {
    if (mic.stream) for (const tr of mic.stream.getTracks()) tr.stop();
    if (mic.ctx) mic.ctx.close().catch(() => {});
    mic.stream = mic.ctx = mic.node = mic.data = null;
    if (mic.state !== 'denied') mic.state = 'off';
  }

  function voice(G) {
    // 겜블러의 "거짓말!"도 같은 마이크를 씁니다.
    const wanted = !!(((G.cx && G.cx.act === 0 && G.cx.micWanted) || (G.gm && G.gm.micWanted) || (G.bd && G.bd.micWanted)) && G.state === 'play');
    if (!wanted) { if (mic.stream) micStop(); return 0; }
    if (mic.state === 'off') {
      const md = root.navigator && root.navigator.mediaDevices;
      if (!md || !md.getUserMedia) { mic.state = 'denied'; return 0; }
      mic.state = 'asking';
      md.getUserMedia({ audio: true }).then((stream) => {
        if (!((G.cx && G.cx.act === 0) || G.gm || (G.bd && G.bd.micWanted))) { for (const tr of stream.getTracks()) tr.stop(); mic.state = 'off'; return; }
        const AC = root.AudioContext || root.webkitAudioContext;
        mic.stream = stream;
        mic.ctx = new AC();
        mic.node = mic.ctx.createAnalyser();
        mic.node.fftSize = 1024;
        mic.data = new Float32Array(mic.node.fftSize);
        mic.ctx.createMediaStreamSource(stream).connect(mic.node);
        mic.state = 'on';
      }).catch(() => { mic.state = 'denied'; });
    }
    if (mic.state !== 'on') return 0;
    mic.node.getFloatTimeDomainData(mic.data);
    let sum = 0;
    for (const v of mic.data) sum += v * v;
    return clamp((Math.sqrt(sum / mic.data.length) - 0.02) * 6, 0, 1);
  }

  // ---------- 효과음 ----------
  // 음악과 별도인 짧은 합성음. 게임 규칙의 난수는 소비하지 않습니다.
  let audioContext = null, bus = null, noiseBuffer = null;

  function setup(audio) {
    if (audioContext === audio && bus) return;
    audioContext = audio;
    bus = audio.createGain();
    bus.gain.value = 0.65;
    const comp = audio.createDynamicsCompressor();
    comp.threshold.value = -15;
    comp.ratio.value = 5;
    bus.connect(comp);
    comp.connect(audio.destination);
    noiseBuffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * 2), audio.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    let seed = 271828;
    for (let i = 0; i < samples.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      samples[i] = seed / 2147483648 - 1;
    }
  }

  function sound(e, G, audio, muted) {
    if (!audio || muted) return;
    setup(audio);
    const t = audio.currentTime + 0.008, n = e.n || 0, pan = clamp(e.pan || 0, -1, 1);

    function env(at, dur, vol, attack, pos) {
      const g = audio.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + (attack || 0.004));
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      if (audio.createStereoPanner && pos) {
        const p = audio.createStereoPanner();
        p.pan.value = clamp(pos, -1, 1);
        g.connect(p);
        p.connect(bus);
      } else g.connect(bus);
      return g;
    }
    function tone(a, z, dur, vol, type, delay, pos, attack) {
      const at = t + (delay || 0), o = audio.createOscillator();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(Math.max(20, a), at);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, z), at + dur);
      o.connect(env(at, dur, vol, attack, pos));
      o.start(at);
      o.stop(at + dur + 0.01);
    }
    function noise(freq, dur, vol, delay, type, pos, endFreq) {
      const at = t + (delay || 0);
      const o = audio.createBufferSource(), f = audio.createBiquadFilter();
      o.buffer = noiseBuffer;
      f.type = type || 'bandpass';
      f.Q.value = 0.85;
      f.frequency.setValueAtTime(freq, at);
      if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, at + dur);
      o.connect(f);
      f.connect(env(at, dur, vol, 0.005, pos));
      o.start(at);
      o.stop(at + dur);
    }
    const drum = (freq, vol, delay, pos) => { tone(freq * 2.4, freq, 0.33, vol, 'sine', delay, pos); noise(520, 0.12, vol * 0.5, delay, 'lowpass', pos); };
    const metal = (freq, vol, delay) => { for (const k of [1, 1.52, 2.74]) tone(freq * k, freq * k * 0.98, 0.36, vol / k, 'sine', delay); noise(3700, 0.055, vol, delay); };
    const boom = (vol) => { drum(48, vol); tone(190, 28, 0.65, vol * 0.7, 'triangle'); noise(1700, 0.65, vol, 0, 'lowpass', 0, 170); noise(4200, 0.16, vol * 0.5); };
    // 말소리 흉내: 음절마다 짧은 '아'
    const voiceBlip = (list, vol, pos) => list.forEach(([f, z, at, dur]) => { tone(f, z, dur, vol, 'sawtooth', at, pos, 0.02); tone(f * 2.01, z * 2.01, dur, vol * 0.45, 'triangle', at, pos, 0.02); });

    switch (e.fx) {
      case 'click': noise(5100, 0.04, 0.25); tone(790, 370, 0.055, 0.14, 'triangle'); break;
      case 'stomp': drum(58, 0.4, 0, pan); noise(300, 0.12, 0.2, 0, 'lowpass', pan); break;
      case 'fanfare': [[523, 0, 0.11], [523, 0.13, 0.11], [523, 0.26, 0.11], [659, 0.39, 0.14], [784, 0.56, 0.55]].forEach(([f, at, dur]) => { tone(f, f, dur, 0.14, 'sawtooth', at, 0, 0.02); tone(f * 1.5, f * 1.5, dur, 0.07, 'square', at, 0, 0.02); }); noise(5000, 0.5, 0.12, 0.56, 'highpass'); break;
      case 'what': voiceBlip([[330, 300, 0, 0.12], [300, 280, 0.14, 0.12], [280, 620, 0.28, 0.3]], 0.1); break;
      case 'cheer':
        for (let i = 0; i < 6 + n * 3; i++) {
          const u = Math.sin(i * 2.4);
          noise(780 + i * 75, 0.6, 0.05 + n * 0.008, i * 0.025, 'bandpass', u);
          tone(340 + i * 29, 600 + i * 26, 0.4, 0.02, 'triangle', i * 0.02, u, 0.1);
        }
        break;
      case 'roar':
        for (let i = 0; i < 28; i++) { const u = Math.sin(i * 2.4); noise(600 + i * 110, 1.1, 0.09, i * 0.03, 'bandpass', u); noise(2500, 0.06, 0.14, 0.1 + i * 0.047, 'highpass', u); }
        for (let i = 0; i < 6; i++) tone(420 + i * 55, 760 + i * 40, 0.7, 0.035, 'sawtooth', i * 0.04, 0, 0.14);
        break;
      case 'murmur': for (let i = 0; i < 16; i++) voiceBlip([[120 + (i * 37) % 90, 110 + (i * 23) % 80, i * 0.06, 0.13]], 0.03, Math.sin(i * 2)); break;
      case 'drag': noise(420, 0.2, 0.28, 0, 'bandpass', pan, 900); noise(1500, 0.05, 0.1, 0.06, 'bandpass', pan); break;
      case 'shill': voiceBlip([[520, 640, 0, 0.11], [600, 520, 0.13, 0.11], [760, 700, 0.27, 0.12], [520, 640, 0.52, 0.11], [600, 520, 0.65, 0.11], [760, 620, 0.79, 0.2]], 0.1); break;
      case 'squish': tone(180, 620, 0.3, 0.2, 'sine', 0, 0, 0.05); tone(620, 300, 0.22, 0.14, 'sine', 0.28); noise(900, 0.3, 0.07, 0.02, 'bandpass', 0, 2400); break;
      case 'bang': metal(330, 0.4); metal(495, 0.2, 0.02); drum(60, 0.55); break;
      case 'punch': drum(90, 0.42); noise(1200, 0.14, 0.34); break;
      case 'giggle': voiceBlip([[780, 700, 0.12, 0.08], [720, 640, 0.23, 0.08], [660, 580, 0.34, 0.08], [600, 520, 0.45, 0.14]], 0.08); break;
      case 'boom': boom(0.45); break;
      case 'patter': noise(1900, 0.04, 0.2, 0, 'bandpass', pan); tone(210, 130, 0.05, 0.14, 'triangle', 0, pan); break;
      case 'clunk': drum(84, 0.3); noise(1400, 0.08, 0.2); break;
      case 'wiggle': tone(360, 560, 0.1, 0.14, 'triangle'); tone(560, 340, 0.14, 0.12, 'triangle', 0.1); break;
      case 'pop': tone(220, 1400, 0.09, 0.34, 'sine'); noise(2600, 0.06, 0.26); break;
      case 'wail': voiceBlip([[880, 240, 0, 0.8]], 0.13); break;
      case 'firework': tone(500, 1900, 0.28, 0.08, 'sine', 0, pan, 0.05); for (let i = 0; i < 9; i++) noise(1500 + i * 520, 0.16, 0.2, 0.28 + i * 0.035, 'bandpass', pan); drum(70, 0.22, 0.28, pan); break;
      case 'sneak': tone(240, 330, 0.17, 0.035, 'triangle', 0, pan, 0.06); noise(2400, 0.12, 0.03, 0, 'bandpass', pan, 900); break;
      case 'grab': noise(3200, 0.05, 0.4); metal(900, 0.18); break;
      case 'splat': drum(52, 0.5); noise(700, 0.3, 0.4, 0, 'lowpass'); noise(2200, 0.1, 0.18, 0.03); break;
      case 'creak': tone(140 + n * 45, 170 + n * 55, 0.13, 0.09, 'sawtooth'); noise(2100 + n * 200, 0.09, 0.07); break;
      case 'cannon': boom(0.62); noise(4500, 0.33, 0.3, 0, 'bandpass', 0, 230); break;
      case 'ring': noise(700, 0.34 + n * 0.08, 0.32, 0, 'bandpass', 0, 3600); tone(300 + n * 120, 900 + n * 240, 0.3, 0.1, 'triangle'); break;
      case 'heave': voiceBlip([[260, 300, 0, 0.14], [330, 420, 0.18, 0.2]], 0.11); voiceBlip([[310, 360, 0.01, 0.13], [392, 500, 0.19, 0.19]], 0.07); break;
      case 'crack': for (let i = 0; i < 5; i++) noise(3200 + i * 500, 0.11, 0.3, i * 0.02); metal(620, 0.24); drum(66, 0.4); break;
      case 'splinter': for (let i = 0; i < 8; i++) { noise(800 + i * 340, 0.14, 0.24, i * 0.03); tone(220 + i * 25, 80, 0.12, 0.07, 'sawtooth', i * 0.03); } break;
      case 'thud': drum(52, 0.5); noise(850, 0.3, 0.3, 0, 'lowpass'); break;
      case 'netcut': noise(6200, 0.09, 0.4); metal(1500, 0.2, 0.02); for (let i = 0; i < 8; i++) noise(3200 - i * 260, 0.1, 0.16, 0.1 + i * 0.04); break;
      case 'snap': noise(5200, 0.08, 0.42); tone(900, 70, 0.45, 0.2, 'sawtooth'); break;
      case 'twang': tone(196, 190, 0.7, 0.2, 'triangle'); tone(392, 370, 0.5, 0.09, 'sawtooth'); tone(203, 196, 0.6, 0.1, 'sine', 0.02); break;
      case 'wobble': for (let i = 0; i < 7; i++) tone(i % 2 ? 440 : 370, i % 2 ? 370 : 440, 0.13, 0.12, 'sawtooth', i * 0.1, 0, 0.04); break;
      case 'gather': tone(160, 420, 0.5, 0.09, 'sawtooth', 0, 0, 0.2); break;
      case 'swish': noise(3600, 0.2, 0.28, 0, 'bandpass', 0, 500); break;
      case 'bonk': tone(330, 72, 0.17, 0.34, 'triangle'); noise(860, 0.16, 0.24); break;
      case 'hop': tone(260, 520, 0.12, 0.14, 'sine'); break;
      case 'thump': drum(46, 0.58); noise(240, 0.2, 0.3, 0, 'lowpass'); break;
      case 'fall': voiceBlip([[760, 300, 0, 0.55]], 0.12); tone(600, 120, 0.7, 0.07, 'sine'); break;
      case 'turn': noise(260, 0.3, 0.2, 0, 'lowpass', 0, 700); tone(520, 500, 0.14, 0.05, 'square', 0.05); break;
      case 'screech': noise(4400, 0.45, 0.26, 0, 'bandpass', 0, 950); tone(1500, 520, 0.4, 0.09, 'sawtooth'); break;
      case 'crash': boom(0.4); for (let i = 0; i < 5; i++) noise(1000 + 450 * i, 0.14, 0.22, i * 0.035); metal(300, 0.18, 0.05); break;
      case 'engine': for (let i = 0; i < clamp(n, 1, 6); i++) { const f = 62 + i * 17; tone(f, f * (1.25 + (i % 2) * 0.2), 0.27, 0.16 / Math.sqrt(clamp(n, 1, 6)) / 1.6, 'sawtooth', i * 0.02, pan || (i - 2.5) / 3, 0.03); } break;
      case 'horn': for (const dt of [0, 0.17]) { tone(370, 365, 0.14, 0.11, 'square', dt); tone(465, 460, 0.14, 0.1, 'square', dt); } break;
      case 'hat': tone(320, 115, 0.12, 0.2, 'triangle'); noise(850, 0.12, 0.12); break;
      case 'fuse': for (let i = 0; i < 12; i++) { noise(4900, 0.18, 0.11, i * 0.11, 'highpass'); noise(2600, 0.1, 0.06, i * 0.11 + 0.04); } break;
      case 'finalBoom': boom(0.8); drum(39, 0.55, 0.12); noise(2400, 1.6, 0.5, 0.02, 'lowpass', 0, 110); break;
      case 'breath': noise(1200, 0.85, 0.15, 0, 'bandpass', 0, 260); tone(185, 74, 0.6, 0.05, 'sine'); break;
      case 'cricket': for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) tone(3950, 4350, 0.045, 0.05, 'sine', i * 0.34 + j * 0.055, 0.6); break;
      case 'stamp': drum(73, 0.55); noise(1300, 0.24, 0.33, 0, 'lowpass'); break;
      case 'whoosh': noise(400, 0.4, 0.3, 0, 'bandpass', 0, 3200); break;
    }
  }

  const view = { camera, under, over, screen, top, sound, voice };
  if (typeof module !== 'undefined') module.exports = view;
  else root.CIRCUS_VIEW = view;
})(this);
