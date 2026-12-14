/* 서커스 추랑이 — 무대, 소품, 마이크(다른 보스와 공용), 효과음.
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
  const ids = ['intro', 'cups', 'drop', 'juggle', 'globe', 'cannon', 'rope', 'all'];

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

  function audience(c, V, m, id) {
    if (m.theme === 'high' || m.theme === 'globe') return;
    const d = m.d, cheering = id === 'rope' && d.clap > 0;
    const stomp = id === 'intro' ? Math.max(0, 1 - (m.st % 30) / 8) * 5 : 0;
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
  function crown(c, x, y, s, rot, dent) {
    c.save();
    c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
    poly(c, [[-15, 0], [-17, -16], [-8, -9 + (dent || 0) * 5], [0, -20 + (dent || 0) * 9], [8, -9], [17, -16], [15, 0]], GOLD, INK, 2.5);
    box(c, -15, -3, 30, 7, '#e0a52c', INK, 2, 2);
    disc(c, 0, 0.5, 2.6, RED);
    if (!dent) disc(c, -9, 0.5, 2, '#5fd0ff');
    disc(c, 9, 0.5, 2, '#5fd0ff');
    c.restore();
  }
  // 은색 컵. (x, y)는 입이 닿는 바닥 가운데. up이면 입이 위를 봅니다.
  function cup(c, x, y, w, h, up, shake) {
    const u = x + (shake ? Math.sin(shake * 2.4) * 4 : 0);
    const top = up ? w * 0.5 : w * 0.36, bot = up ? w * 0.36 : w * 0.5;
    oval(c, x, y + 1, w * 0.52, 6, 'rgba(0,0,0,0.35)');
    poly(c, [[u - bot, y], [u - top, y - h], [u + top, y - h], [u + bot, y]], '#c6ccdc', INK, 3);
    poly(c, [[u - bot * 0.55, y - 3], [u - top * 0.62, y - h + 3], [u - top * 0.28, y - h + 3], [u - bot * 0.2, y - 3]], '#eef2fb');
    oval(c, u, up ? y - h : y, up ? top : bot, 6, up ? '#3a3550' : '#9aa0b4', INK, 2.5);
    if (!up) oval(c, u, y - h, top, 5, '#dfe4f0', INK, 2);
    box(c, u - w * 0.42, y - h * 0.55, w * 0.84, 7, '#8d93a8', INK, 1.5, 3);
  }
  const bean = (c, x, y) => { oval(c, x, y, 7, 5, '#e8354e', INK, 2); disc(c, x - 2, y - 2, 1.4, '#fff'); };
  function table(c, y) {
    box(c, 164, y, 312, 12, '#7a4330', INK, 3, 4);
    for (const x of [184, 448]) box(c, x, y + 11, 8, ground() - y - 11, '#5b2f25', INK, 2, 1);
    for (let x = 172; x < 470; x += 22) poly(c, [[x, y + 12], [x + 11, y + 22], [x + 22, y + 12]], '#d93d52', INK, 1.5);
  }
  function drum(c, x, y, rot) {
    c.save();
    c.translate(x, y - 46); c.rotate(rot);
    disc(c, 0, 0, 46, '#d93d52', INK, 4);
    disc(c, 0, 0, 34, CREAM, INK, 3);
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; line(c, Math.cos(a) * 34, Math.sin(a) * 34, Math.cos(a) * 45, Math.sin(a) * 45, GOLD, 4); }
    star(c, 0, 0, 14, RED);
    c.restore();
  }
  function item(c, kind, x, y, rot) {
    c.save();
    c.translate(x, y); c.rotate(rot || 0);
    if (kind === 'club') { line(c, -12, 10, 6, -6, '#f7e3ea', 6); oval(c, 9, -9, 8, 11, RED, INK, 2); }
    else if (kind === 'plate') { oval(c, 0, 0, 17, 6, '#fff', INK, 2.5); oval(c, 0, -1, 9, 3, '#5fd0ff'); }
    else if (kind === 'chicken') {
      oval(c, 0, 2, 13, 9, '#ffd45e', INK, 2); disc(c, 10, -7, 7, '#ffd45e', INK, 2);
      poly(c, [[16, -8], [23, -6], [16, -3]], '#ff8a3d', INK, 1.5); disc(c, 11, -9, 1.6, INK); poly(c, [[7, -13], [10, -18], [13, -13]], RED);
    } else if (kind === 'bowling') { disc(c, 0, 0, 15, '#2b2a4a', INK, 3); for (const [u, v] of [[-4, -5], [3, -7], [1, -1]]) disc(c, u, v, 2, '#8c86a8'); }
    else { disc(c, 0, 0, 10, '#5fd0ff', INK, 2.5); line(c, -9, 0, 9, 0, CREAM, 3); }
    c.restore();
  }
  function bike(c, V, x, y, s, ang, rider, facing) {
    c.save();
    c.translate(x, y - 14 * s);
    c.rotate(ang || 0);
    c.scale((facing || 1) * s, s);
    if (!prop(c, V, 'ccp-bike', 0, 0, 0.72)) { disc(c, -13, 6, 7, INK); disc(c, 13, 6, 7, INK); box(c, -14, -5, 28, 9, RED, INK, 2); }
    if (rider) actor(c, V, 'circus-kick', -3, 4, 0.78, 0, false);
    c.restore();
  }
  // 떨어질 자리 그림자
  function shadow(c, x, r, q) {
    const g = ground();
    oval(c, x, g - 2, r * (0.55 + 0.45 * q), 7, 'rgba(12,6,24,' + (0.3 + 0.45 * q) + ')', q > 0.6 ? RED : 'rgba(255,218,82,0.8)', 2);
  }
  function pole(c, x0, y0, x1, y1) {
    line(c, x0, y0, x1, y1, INK, 8);
    line(c, x0, y0, x1, y1, '#c79b63', 4);
    disc(c, x1, y1, 7, RED, INK, 2.5);
  }

  // ---------- 화면 순서 ----------
  function under(c, G, V) {
    const m = G.cx, b = find(G);
    if (!m || !b) return;
    const d = m.d, t = m.t, g = ground(), s = m.st, id = ids[m.act];
    c.save();
    backdrop(c, V, m);
    if (!(m.cine && m.cine.name === 'ending' && m.cine.d.leave && m.cine.t - m.cine.d.leave > 90)) audience(c, V, m, id);

    if (!m.cine && id === 'intro') { spot(c, 140, g, 44, 0.16); if (s > 118) spot(c, 140, g, 56, 0.3); else spot(c, clamp(s * 5, 40, 600), g, 50, 0.3); }
    else if (!m.cine && id === 'cups') {
      box(c, 290, 228, 60, g - 228, '#5b2f25', INK, 3, 4);
      spot(c, 320, g, 130, 0.14);
    } else if (!m.cine && id === 'globe') cage(c, d.ball, t);
    else if (!m.cine && id === 'cannon') {
      // 양쪽 안전망
      for (const [x, k] of [[d.walls.l - 22, 1], [d.walls.r + 22, -1]]) {
        for (let y = 196; y < g; y += 16) { line(c, x, y, x + 20 * k, y + 16, '#e0cbb8', 1.3); line(c, x + 20 * k, y, x, y + 16, '#e0cbb8', 1.3); }
        line(c, x, 196, x, g, GOLD, 4);
      }
    } else if (!m.cine && id === 'rope') {
      const sway = d.shake > 0 ? Math.sin(t * 1.4) * 5 : 0;
      for (const x of d.posts) { box(c, x - 6, d.y - 14, 12, g - d.y + 14, '#7a4330', INK, 3, 3); disc(c, x, d.y - 16, 8, GOLD, INK, 2); }
      c.beginPath();
      c.moveTo(d.posts[0], d.y - 8);
      c.quadraticCurveTo(b.x, d.y + 14 + sway * 3, d.posts[1], d.y - 8);
      c.strokeStyle = INK; c.lineWidth = 6; c.stroke();
      c.strokeStyle = '#f3dcae'; c.lineWidth = 2.5; c.stroke();
    } else if (m.cine && m.cine.name === 'ending') cage(c, { x: 320, y: 166, r: 150 }, t);
    c.restore();
  }
  function cage(c, ball, t) {
    disc(c, ball.x, ball.y, ball.r, 'rgba(10,16,38,0.5)', '#2b2942', 11);
    disc(c, ball.x, ball.y, ball.r, null, '#c4c3cf', 3);
    c.save();
    c.beginPath(); c.arc(ball.x, ball.y, ball.r, 0, TAU); c.clip();
    for (let i = 0; i < 8; i++) oval(c, ball.x, ball.y, Math.abs(Math.cos(i * Math.PI / 8)) * ball.r, ball.r, null, 'rgba(185,215,232,0.24)', 1.4);
    for (let i = -3; i <= 3; i++) line(c, ball.x - ball.r, ball.y + i * 40, ball.x + ball.r, ball.y + i * 40, 'rgba(185,215,232,0.16)', 1.2);
    c.restore();
  }

  function over(c, G, V) {
    const m = G.cx, b = find(G);
    if (!m || !b) return;
    const d = m.d, t = m.t, p = G.player, s = m.st, g = ground(), id = ids[m.act], cine = m.cine;
    c.save();
    // 왕관: 추랑이 머리 위 (마지막 장면에서는 따로 굴러갑니다)
    if (!cine || cine.name !== 'ending') {
      const hide = m.hidden || (!cine && id === 'cups' && false);
      if (!hide) crown(c, b.x, b.y - 58 * (1 - (b.sq || 0) * 0.6), 1, b.rot || 0, cine || id === 'all' ? 1 : 0);
    }

    if (cine) {
      if (cine.name === 'ending') ending(c, G, V, m, b);
      else if (cine.t >= 28 && cine.t < 70) disc(c, b.x - 8 + (cine.t - 28), b.y - 58 + (cine.t - 28) * (cine.t - 28) * 0.06, 4, '#5fd0ff', INK, 1.5);
    } else if (id === 'intro') {
      if (d.drum < 780) drum(c, d.drum, g, -d.drum / 46);
    } else if (id === 'cups') {
      table(c, d.y);
      if (d.bean === 'crown') bean(c, b.x, b.y - 66);
      const list = d.cups.slice().sort((a, z) => a.y - z.y);
      for (const o of list) {
        if (o === d.cups[d.target] && o.lift > 18 && (d.bean === 'cup' || (d.bean === 'back' && s < 24))) bean(c, o.x, d.y - 6);
        cup(c, o.x, o.y - o.lift, d.w, d.h, false, 0);
      }
      if (d.bean === 'glove') { const o = d.cups[d.target]; disc(c, o.x + 30, d.y - 40, 11, '#fff', INK, 2.5); bean(c, o.x + 30, d.y - 40); }
      if (d.bean === 'fly') { const o = d.cups[d.target], q = clamp((s - 58) / 16, 0, 1); bean(c, lerp(o.x + 30, b.x, q), lerp(d.y - 40, b.y - 66, q) - Math.sin(q * Math.PI) * 50); }
      if (d.bean === 'out') { const q = clamp(s / 30, 0, 1); bean(c, b.x + 26 * q, lerp(b.y - 66, d.y - 4, q * q) - Math.sin(q * Math.PI) * 30); }
      if (d.round === 1 && m.state === 'show' && s > 30) {   // 바람잡이가 먼저 틀립니다
        actor(c, V, 'aud-tell', 120, g, 1.05, 0, false);
        line(c, 110, g - 40, 130, g - 40, INK, 5);
      }
    } else if (id === 'drop') {
      for (const o of d.cups) {
        if (!o.landed) { shadow(c, o.x, d.w * 0.55, 1 - o.warn / 46); if (o.warn === 0) cup(c, o.x, o.y, d.w, d.h); }
        else { cup(c, o.x, o.y, d.w, d.h, false, o.stuck < 40 ? o.stuck : 0); star(c, o.x, o.y - d.h - 14, 7 + Math.sin(t * 0.3) * 2, GOLD); }
      }
      if (d.trap && d.trap.t > 30) {
        cup(c, d.trap.x, g, d.w, d.h, false, d.trap.shake);
        for (const k of [-1, 1]) { const q = clamp((d.trap.t - 34) / 14, 0, 1); if (q > 0) cup(c, d.trap.x + k * 74, lerp(-20, g, q * q), d.w * 0.7, d.h * 0.7); }
        for (const k of [-1, 1]) disc(c, d.trap.x + k * 9, g - 30, 3, '#fff', INK, 1.5);
      }
    } else if (id === 'juggle') {
      const h = d.hand;
      if (m.state !== 'fold') {
        for (const [x, side] of [[h.l, -1], [h.r, 1]]) {
          disc(c, x, h.y, 9, '#fff', d.flash && d.side === side ? GOLD : INK, 3);
          label(c, side < 0 ? '←' : '→', x, h.y + 22, 14, '#aef7e6');
        }
      }
      const now = m.actT;
      for (const o of d.items) {
        const q = clamp((now - o.born) / Math.max(1, o.due - o.born), 0, 1.15);
        const tx = o.side < 0 ? h.l : h.r;
        const x = lerp(o.from.x, tx, Math.min(1, q)), y = lerp(o.from.y, h.y - 8, Math.min(1, q)) - Math.sin(Math.min(1, q) * Math.PI) * 150 + Math.max(0, q - 1) * 200;
        item(c, o.kind, x, y, now * 0.18);
        if (Math.abs(now - o.due) <= d.window) disc(c, tx, h.y - 8, 18, null, GOLD, 3);
      }
      for (const f of d.fly) { const q = f.t / 30; item(c, f.kind, lerp(f.from.x, b.x, q), lerp(f.from.y, b.y - 40, q) - Math.sin(q * Math.PI) * 110, f.t * 0.3); }
      if (m.state === 'solo') label(c, d.catches + ' / 12', p.x, 130, 16, CREAM);
      if (m.state === 'pass') label(c, d.passes + ' / 10', b.x, 130, 16, CREAM);
      if (m.state === 'ball') { const q = clamp(s / 46, 0, 1); item(c, 'bowling', lerp(200, b.x, q), lerp(250, b.y - 60, q) - Math.sin(q * Math.PI) * 180, s * 0.3); }
      if (m.state === 'fold') {
        item(c, 'bowling', b.x + 2, b.y - 40, 0.3); item(c, 'plate', b.x - 2, b.y - 20, 0.1); item(c, 'chicken', b.x - 12, b.y - 50, -0.2);
        for (let i = 0; i < 3; i++) line(c, b.x - 24, b.y - 8 - i * 9, b.x + 24, b.y - 12 - i * 9, 'rgba(36,21,46,0.5)', 2);
      }
    } else if (id === 'globe') {
      const k = d.bike, face = k.dir;
      if (m.state === 'start') {
        const q = clamp(s / 40, 0, 1);
        bike(c, V, lerp(90, k.x, q), g, 1.2, s > 40 ? Math.min(1.5, (s - 40) * 0.12) : 0, s <= 40, 1);
        if (s > 40) actor(c, V, 'circus-down', k.x + 40, g, 1.1, 0, true);
      } else if (m.state === 'roll' || (m.state === 'seat' && d.roll)) {
        bike(c, V, k.x, k.y, 1.2, k.ang - 0.5, false, face);
        const r = d.roll;
        actor(c, V, 'circus-roll', r.x, r.y, 1.1, r.a, false);
        crown(c, r.x, r.y - 56, 0.9, r.a * 0.3, 0);
      } else if (m.state === 'twist') {
        bike(c, V, k.x, k.y, 1.2, k.ang, false, face);
        actor(c, V, 'circus-fall', 320, lerp(k.y + 30, g - 90, clamp(s / 40, 0, 1)), 1.1, s * 0.2, false);
      } else {
        const inward = k.x > 320 ? -1 : 1;
        const wob = m.state === 'wait' ? Math.sin(t * 0.5) * 0.12 : m.state === 'ready' ? Math.sin(t * 1.7) * 0.04 : k.ang;
        bike(c, V, k.x, k.y, 1.2, wob, true, m.state === 'wait' ? (k.x > 320 ? 1 : -1) : face);
        crown(c, k.x - 4 * face, k.y - 50, 0.9, wob, 0);
        if (d.blind) box(c, k.x - 16, k.y - 62, 32, 14, '#8f93a8', INK, 2, 6);
        if (m.state === 'wait') { disc(c, k.x + inward * 22, g - 12, 13, null, GOLD, 2.5); disc(c, k.x, g - 50, 13, null, '#aef7e6', 2.5); }
        if (m.state === 'ready') {   // 전조등 높이 예고
          const y = d.high ? g - 79 : g - 13, x0 = k.x + face * 28;
          c.save(); c.globalAlpha = 0.35 + 0.2 * Math.sin(t * 0.6);
          poly(c, [[x0, y - 4], [x0 + face * 300, y - 16], [x0 + face * 300, y + 16], [x0, y + 4]], d.kind === 'v' ? '#ffd45e' : d.high ? '#5fd0ff' : '#ff8a3d');
          c.restore();
          disc(c, x0, y, 6, '#fff', GOLD, 2);
        }
      }
    } else if (id === 'cannon') {
      const o = d.ball;
      const nose = (x, k) => { prop(c, V, 'ccp-barrel', x, g - 22, 1.05, k > 0 ? Math.PI : 0); prop(c, V, 'ccp-base', x, g - 14, 1); };
      if (o && (m.state === 'load' || (m.state === 'fly' && s < 20))) nose(d.side > 0 ? d.walls.r : d.walls.l, d.side);
      if (m.state === 'load' && o) {
        actor(c, V, 'circus-tell', o.x, g - 6, 0.7, 0, d.side > 0);
        line(c, o.x, g - 22, o.x - d.side * 260, g - 22, 'rgba(255,90,90,' + (0.3 + 0.3 * Math.sin(t * 0.5)) + ')', 3);
      } else if (m.state === 'fly') {
        actor(c, V, 'circus-fly', o.x, o.y + 6, 1, Math.atan2(0, o.vx) * 0 , o.vx < 0);
        crown(c, o.x, o.y - 42, 0.8, 0, 0);
        for (let i = 1; i < 6; i++) disc(c, o.x - o.vx * i * 2.4, o.y - 16, 8 - i, 'rgba(255,212,94,0.6)');
      } else if (m.state === 'up') {
        const u = d.up;
        if (s >= 10) shadow(c, u.sx, 40, clamp(s / 74, 0, 1));
        if (b.y > -60) { actor(c, V, 'circus-fly', b.x, b.y, 1, s > 74 ? Math.PI : 0, false); }
      } else if (m.state === 'stuck') {
        const sunk = d.sunk ? clamp((s - d.sunk) / 10, 0, 1) - clamp((s - d.sunk - 60) / 20, 0, 1) : 0;
        c.save();
        c.beginPath(); c.rect(0, 0, 640, g + 2); c.clip();
        actor(c, V, 'circus-kick', b.x, g - 40 + sunk * 34, 1, Math.PI + Math.sin(t * 0.5) * 0.12, false);
        c.restore();
        oval(c, b.x, g, 30, 6, 'rgba(10,6,20,0.8)');
      }
    } else if (id === 'rope') {
      if (d.pole && m.state === 'sweep') pole(c, b.x + b.dir * 10, b.y - 30, d.pole.x || b.x, d.pole.y || b.y - 26);
      else if (m.state === 'walk') pole(c, b.x - 52, b.y - 26, b.x + 52, b.y - 30 + Math.sin(t * 0.2) * 5);
      if (m.state === 'run') for (let i = 0; i < 4; i++) line(c, b.x - 36 - i * 8, b.y - 6 - i * 9, b.x - 20 - i * 8, b.y - 6 - i * 9, 'rgba(255,255,255,0.6)', 2);
      if (d.clap > 0) for (let i = 0; i < 6; i++) label(c, '짝!', 60 + i * 104, 300 + (i % 2) * 14 - Math.abs(Math.sin(t * 0.4 + i)) * 8, 13, GOLD);
    } else if (id === 'all') {
      const a = d.atk, o = d.cup;
      if (o) {
        if (!o.landed) { shadow(c, o.x, d.w * 0.55, 1 - o.warn / 46); if (o.warn === 0) cup(c, o.x, o.y, d.w, d.h); }
        else { cup(c, o.x, o.y, d.w, d.h, o.flipped, o.life < 40 ? o.life : 0); if (!o.flipped) star(c, o.x, o.y - d.h - 14, 7, GOLD); }
      }
      if (a && a.id === 'bike') {
        bike(c, V, a.x, g, 1.2, 0, true, -a.dir);
        crown(c, a.x, g - 50, 0.9, 0, 1);
        if (a.t <= 50) line(c, a.x, g - 13, a.x - a.dir * 260, g - 13, 'rgba(255,212,94,' + (0.3 + 0.3 * Math.sin(t * 0.5)) + ')', 4);
      } else if (a && a.id === 'ball') {
        const mx = a.x;
        if (!a.shot) {
          prop(c, V, 'ccp-barrel', mx, g - 26, 1.1, a.dir < 0 ? Math.PI : 0);
          prop(c, V, 'ccp-base', mx, g - 14, 1);
          if (a.peek) { actor(c, V, 'circus-tell', mx + a.dir * -36, g, 1, 0, a.dir > 0); crown(c, mx - a.dir * 36, g - 56, 0.9, 0, 1); }
          else label(c, '소품 ' + d.in + ' / 2', clamp(mx, 60, 580), g - 70, 13, CREAM);
          if (a.t > 210) line(c, mx, g - 22, mx - a.dir * 260, g - 22, 'rgba(255,90,90,' + (0.3 + 0.3 * Math.sin(t * 0.5)) + ')', 3);
        } else { actor(c, V, 'circus-fly', a.shot.x, g, 1, 0, a.dir > 0); crown(c, a.shot.x, g - 48, 0.8, 0, 1); }
        for (const q of d.props) if (!q.done) item(c, q.kind, q.x, q.y, q.fly ? q.fly.t * 0.4 : 0);
      } else if (a && a.id === 'sweep') {
        line(c, 0, b.y, 640, b.y, INK, 5);
        line(c, 0, b.y, 640, b.y, '#f3dcae', 2);
        pole(c, b.x + b.dir * 8, b.y - 30, a.tipX || b.x, a.t > 40 ? g - 6 : b.y - 20);
      }
    }
    c.restore();
  }

  // 마지막: 왕관이 구르고, 은색 컵이 내려찍고, 조각을 줍다가 쓰러집니다.
  function ending(c, G, V, m, b) {
    const d = m.cine.d, k = m.cine.t, g = ground(), p = G.player;
    if (d.crown && !d.smashed) crown(c, d.crown.x, d.crown.y, 1.4, d.crown.rot || 0, 1);
    if (d.cup) {
      if (!d.smashed) { line(c, 320, 0, 320, d.cup.y - 78, '#b9bccb', 3); for (let y = 6; y < d.cup.y - 78; y += 12) oval(c, 320, y, 4, 6, null, '#d8dae6', 1.6); }
      if (k < 420) cup(c, 320, d.cup.y, 84, 78);
    }
    if (d.smashed) {
      const q = clamp((k - d.smashed) / 24, 0, 1), got = d.picked || 0;
      if (d.hitAt === undefined) for (let i = got; i < 6; i++) {
        const x = i === 5 ? p.x + 22 : 320 + (i - 2.5) * 34 * q, y = g - 5 - Math.sin(q * Math.PI) * (30 + i * 6);
        poly(c, [[x - 7, y], [x - 1, y - 9], [x + 7, y - 3], [x + 2, y + 2]], GOLD, INK, 1.5);
      } else {
        const h = Math.min(90, k - d.hitAt);
        for (let i = 0; i < 6; i++) {
          const x = p.x + 30 + i * 42 * (h / 90) + (i === 0 ? 0 : 20), y = g - 5 - Math.abs(Math.sin(h / 90 * Math.PI * (1 + i % 3))) * (60 - i * 6);
          const near = i === 5 ? Math.min(b.x - 34, 620) : x;
          poly(c, [[near - 7, y], [near - 1, y - 9], [near + 7, y - 3], [near + 2, y + 2]], GOLD, INK, 1.5);
        }
      }
    }
    if (d.hitAt !== undefined && k - d.hitAt >= 150) {
      const h = k - d.hitAt, reach = d.dead ? clamp((k - d.dead) / 18, 0, 1) : 0;
      disc(c, b.x - 30 + reach * 6, g - 26 + reach * 22, 6, '#f7e3ea', INK, 2);
      if (d.dead) for (const side of [-1, 1]) {
        const ex = b.x + side * 6, ey = g - 24;
        line(c, ex - 3, ey - 3, ex + 3, ey + 3, INK, 2.4);
        line(c, ex - 3, ey + 3, ex + 3, ey - 3, INK, 2.4);
      }
      void h;
    }
  }

  function screen(c, G, V) {
    const m = G.cx, b = find(G);
    if (!m || !b || !m.cine || m.cine.name !== 'ending') return;
    const d = m.cine.d;
    c.save();
    if (d.smashed) {
      const k = m.cine.t - d.smashed;
      if (k < 26) { c.globalCompositeOperation = 'saturation'; c.fillStyle = '#808080'; c.fillRect(0, 0, 640, 360); c.globalCompositeOperation = 'difference'; c.fillStyle = 'rgba(255,255,255,' + (k < 8 ? 1 : 0) + ')'; c.fillRect(0, 0, 640, 360); c.globalCompositeOperation = 'source-over'; }
      if (k < 30) label(c, '쨍', 320, 120, 46, '#fff');
    }
    if (d.curtain) {   // 커튼이 반쯤 내려오다 걸립니다.
      const q = clamp((m.cine.t - d.curtain) / 40, 0, 1), y = q * 168 + (q >= 1 ? Math.sin(m.cine.t * 0.3) * 2 : 0);
      for (let x = 0; x < 640; x += 40) box(c, x, -10, 42, y + (x > 400 ? (x - 400) * 0.18 * q : 0), x % 80 ? '#a5263c' : '#c2324a', INK, 2, 6);
    }
    c.restore();
  }

  function top(c, G, V) {
    const m = G.cx, b = find(G);
    if (!m || !b) return;
    c.save();
    if (m.line) {
      c.font = 'bold 15px "Malgun Gothic", sans-serif';
      const w = Math.min(600, c.measureText(m.line.text).width + 40), y = 62;
      box(c, 320 - w / 2, y - 15, w, 30, 'rgba(21,10,31,0.9)', '#c89252', 1.5, 8);
      label(c, m.line.text, 320, y, 15, m.line.color);
    }
    for (const o of m.bubbles) {
      c.font = 'bold 13px "Malgun Gothic", sans-serif';
      const w = c.measureText(o.text).width + 18, x = clamp(o.x, w / 2 + 4, 636 - w / 2);
      box(c, x - w / 2, o.y - 12, w, 24, '#fff', INK, 2, 10);
      c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(o.text, x, o.y + 1);
    }
    if (m.hint && !(m.cine && m.cine.d && m.cine.d.hitAt !== undefined)) {
      const y = 91;
      c.font = 'bold 12px "Malgun Gothic", sans-serif';
      const w = c.measureText(m.hint).width + 20;
      box(c, 320 - w / 2, y - 10, w, 20, 'rgba(10,8,28,0.78)', null, 0, 8);
      label(c, m.hint, 320, y, 12, '#aef7e6');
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
    // 겜블러의 "거짓말!"과 음유시인이 이 마이크를 씁니다.
    const wanted = !!(((G.gm && G.gm.micWanted) || (G.bd && G.bd.micWanted)) && G.state === 'play');
    if (!wanted) { if (mic.stream) micStop(); return 0; }
    if (mic.state === 'off') {
      const md = root.navigator && root.navigator.mediaDevices;
      if (!md || !md.getUserMedia) { mic.state = 'denied'; return 0; }
      mic.state = 'asking';
      md.getUserMedia({ audio: true }).then((stream) => {
        if (!(G.gm || (G.bd && G.bd.micWanted))) { for (const tr of stream.getTracks()) tr.stop(); mic.state = 'off'; return; }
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
      case 'gem': tone(1200, 1800, 0.12, 0.14, 'sine'); tone(2400, 2300, 0.3, 0.07, 'sine', 0.07); break;
      case 'clink': tone(1900, 1850, 0.14, 0.16, 'sine', 0, pan); tone(2850, 2800, 0.1, 0.08, 'sine', 0.02, pan); break;
      case 'dingdong': tone(880, 875, 0.35, 0.2, 'sine'); tone(698, 694, 0.55, 0.2, 'sine', 0.26); break;
      case 'grow': tone(120, 620, 0.6, 0.14, 'sawtooth', 0, 0, 0.3); noise(700, 0.5, 0.12, 0, 'bandpass', 0, 2600); break;
      case 'clang': metal(420, 0.34); drum(80, 0.3); break;
      case 'bell': for (const k of [1, 2.01, 2.93, 4.1]) tone((250 - n * 30) * k, (248 - n * 30) * k, 1.1 + n * 0.3, 0.2 / k, 'sine'); noise(3000, 0.06, 0.2); break;
      case 'toss': noise(900, 0.22, 0.16, 0, 'bandpass', 0, 2400); tone(330 + n * 40, 660 + n * 60, 0.16, 0.09, 'triangle'); break;
      case 'catch': tone(520, 390, 0.07, 0.2, 'triangle', 0, pan); noise(2400, 0.05, 0.16, 0, 'bandpass', pan); break;
      case 'chicken': tone(900, 1500, 0.12, 0.16, 'sawtooth', 0, pan); tone(1500, 500, 0.22, 0.14, 'sawtooth', 0.12, pan); break;
      case 'accordion': for (const f of [220, 277, 330]) tone(f * (1 + n * 0.12), f * 0.8, 0.4, 0.08, 'sawtooth', 0, 0, 0.08); break;
      case 'drumroll': for (let i = 0; i < 18; i++) drum(120 + i * 2, 0.1 + i * 0.006, i * 0.05); break;
      case 'rev': for (const dt of [0, 0.18]) tone(70 + n * 60, 190 + n * 160, 0.16, 0.14, 'sawtooth', dt, pan, 0.03); break;
      case 'spring': for (let i = 0; i < 6; i++) tone(200 + i * 40, 520 - i * 20, 0.09, 0.13 - i * 0.012, 'sine', i * 0.07); break;
      case 'net': tone(170, 420, 0.14, 0.2, 'triangle'); noise(1300, 0.12, 0.14); break;
      case 'whistle': tone(1900, 500, 0.45, 0.1, 'sine', 0, 0, 0.05); break;
      case 'scrape': noise(2600, 0.14, 0.14, 0, 'bandpass', pan, 900); break;
      case 'smash': metal(980, 0.42); metal(1470, 0.24, 0.03); for (let i = 0; i < 8; i++) noise(2400 + i * 420, 0.16, 0.2, i * 0.028); drum(55, 0.5); break;
    }
  }

  const view = { camera, under, over, screen, top, sound, voice };
  if (typeof module !== 'undefined') module.exports = view;
  else root.CIRCUS_VIEW = view;
})(this);
