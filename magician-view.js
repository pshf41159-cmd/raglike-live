/* 마술사 추랑이 — 무대, 소품, 예고, 마지막 장면과 효과음 */
(function (root) {
  'use strict';

  const PI = Math.PI, TAU = PI * 2, g = 312;
  const colors = ['#ff607c', '#55d8ff', '#ffcf53'];
  const ink = '#20152f', gold = '#ffe17a';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const boss = (G) => G.foes.find((f) => f.kind === 'magician' && f.hp > 0);

  function line(c, x, y, a, b, w, color) {
    c.strokeStyle = color; c.lineWidth = w;
    c.beginPath(); c.moveTo(x, y); c.lineTo(a, b); c.stroke();
  }

  function oval(c, x, y, a, b, color, edge) {
    c.beginPath(); c.ellipse(x, y, Math.max(0.1, a), Math.max(0.1, b), 0, 0, TAU);
    c.fillStyle = color; c.fill();
    if (edge) { c.lineWidth = 2; c.strokeStyle = edge; c.stroke(); }
  }

  function poly(c, points, color, edge) {
    c.beginPath();
    points.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
    c.closePath(); c.fillStyle = color; c.fill();
    if (edge) { c.strokeStyle = edge; c.lineWidth = 2; c.stroke(); }
  }

  function star(c, x, y, r, color, rot) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = (rot || 0) + i * PI / 5 - PI / 2;
      const s = r * (i % 2 ? 0.48 : 1);
      pts.push([x + Math.cos(a) * s, y + Math.sin(a) * s]);
    }
    poly(c, pts, color, '#48273d');
  }

  function sprite(c, V, name, x, y, s, dir, rot, alpha) {
    const img = V.img('foes/' + name);
    if (!V.ready(img)) return;
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    c.scale((dir || 1) * (s || 1), s || 1);
    c.globalAlpha *= alpha === undefined ? 1 : alpha;
    c.drawImage(img, -img.width / 2, -img.height);
    c.restore();
  }

  function background(c, V, name) {
    const img = V.img('bg/' + name);
    if (V.ready(img)) c.drawImage(img, 0, 0, 640, 360);
    else { c.fillStyle = '#1d102f'; c.fillRect(0, 0, 640, 360); }
  }

  function label(c, V, str, x, y, color, size) {
    c.save();
    const w = Math.min(620, str.length * (size || 12) + 22);
    c.fillStyle = 'rgba(15,8,29,0.88)';
    c.fillRect(x - w / 2, y - (size || 12) - 4, w, (size || 12) + 10);
    V.text(str, x, y, size || 12, color || '#fff4c7', 'center');
    c.restore();
  }

  // 모자의 입을 원점에 둡니다. 빨강은 나비, 파랑은 마름모, 금색은 세 줄.
  function portal(c, h, t, scale) {
    c.save();
    c.translate(h.x, h.y);
    c.rotate(({ up: 0, down: PI, left: -PI / 2, right: PI / 2 })[h.dir]);
    const bounce = h.bulge ? Math.sin(t * 0.58) * 4 - 5 : 0;
    const s = scale || 1;
    c.translate(0, bounce); c.scale(s, s * (h.squash ? 0.55 : 1));
    const col = colors[h.pair];
    if (h.glow || h.bulge) {
      c.shadowColor = col; c.shadowBlur = 18;
      oval(c, 0, 0, 33 + Math.sin(t / 4) * 3, 11, col);
      c.shadowBlur = 0;
      for (let i = -1; i <= 1; i++) {
        const y = -18 - (t + 7 * i + 21) % 18;
        line(c, i * 17, y, i * 18, y - 6, 2, '#fff6ca');
      }
    }
    poly(c, [[-21, 0], [-17, 24], [17, 24], [21, 0]], '#3b244c', '#0e091b');
    c.fillStyle = col; c.fillRect(-19, 6, 38, 8);
    oval(c, 0, 0, 29, 8, '#24132e', col);
    oval(c, 0, 0, 22, 5, '#060412');
    if (h.pair === 0) {
      poly(c, [[0, 10], [-13, 3], [-13, 17]], '#fff1ee', ink);
      poly(c, [[0, 10], [13, 3], [13, 17]], '#fff1ee', ink);
      oval(c, 0, 10, 4, 4, col, ink);
    } else if (h.pair === 1) {
      poly(c, [[0, 1], [10, 10], [0, 19], [-10, 10]], '#e8fbff', ink);
    } else {
      for (let i = -1; i <= 1; i++) line(c, i * 7, 5, i * 7, 15, 3, ink);
    }
    c.restore();
  }

  function silk(c, V, x, y, s, rotation, flat) {
    c.save(); c.translate(x, y); c.rotate(rotation || 0);
    c.scale(s || 1, (s || 1) * (flat ? 0.23 : 1));
    const a = V.img('foes/mgp-hat');
    if (V.ready(a)) {
      c.scale(1, -1);
      c.drawImage(a, -22, -4, 44, 34);
    } else {
      c.fillStyle = '#362142'; c.fillRect(-16, -26, 32, 26);
      c.fillStyle = '#d6406d'; c.fillRect(-16, -10, 32, 7);
      oval(c, 0, 0, 24, 5, '#1a1028', '#ad78b9');
    }
    c.restore();
  }

  function glove(c, x, y, s, dir, open) {
    c.save(); c.translate(x, y); c.scale((dir || 1) * s, s);
    c.lineJoin = 'round';
    oval(c, 0, 2, 15, 12, '#fff2e8', ink);
    for (let i = 0; i < 4; i++) {
      const a = -10 + i * 6;
      oval(c, a, -7 - (open ? 5 : 0) + Math.abs(i - 1.5) * 2,
        4, open ? 10 : 6, '#fff6eb', ink);
    }
    oval(c, 13, 1, 6, 9, '#ffefe6', ink);
    c.fillStyle = '#bd384e'; c.fillRect(-11, 11, 22, 6);
    c.restore();
  }

  function coin(c, o, t) {
    c.save(); c.translate(o.x, o.y);
    c.scale(0.65 + Math.abs(Math.sin(t / 7)) * 0.35, 1);
    oval(c, 3, 2, o.r, o.r, '#b06a14', '#6b3517');
    oval(c, 0, 0, o.r, o.r, '#ffd64e', '#fff6aa');
    if (o.r > 12) {
      oval(c, 0, 0, o.r * 0.74, o.r * 0.74, '#e8a72d', '#fff084');
      star(c, 0, 0, o.r * 0.56, '#fff0a0', t / 27);
    }
    c.restore();
  }

  function hammer(c, o) {
    c.save(); c.translate(o.cx, o.cy);
    c.rotate(Math.atan2(o.dy, o.dx) + PI / 2);
    c.fillStyle = '#673c26'; c.fillRect(-5, 0, 10, 45);
    c.fillStyle = '#b9c6e1'; c.fillRect(-29, -19, 58, 36);
    c.strokeStyle = ink; c.lineWidth = 3; c.strokeRect(-29, -19, 58, 36);
    c.fillStyle = '#fff'; c.fillRect(-25, -15, 50, 5);
    c.fillStyle = '#e9aa3d'; c.fillRect(-7, -19, 14, 36);
    star(c, 0, -1, 9, '#fff9ad');
    c.restore();
  }

  function phoenix(c, x, y, s, t) {
    c.save(); c.translate(x, y); c.scale(s, s);
    for (const dir of [-1, 1]) {
      c.save(); c.scale(dir, 1);
      c.rotate(Math.sin(t / 7) * 0.16);
      for (let i = 0; i < 5; i++) {
        const a = 64 - i * 8, b = -47 + i * 14;
        poly(c, [[0, 4], [a, b], [a - 16, b + 24], [10, 18]],
          i % 2 ? '#ffab29' : '#f45228', '#872b37');
      }
      c.restore();
    }
    for (let i = -1; i <= 1; i++)
      poly(c, [[-10, 5], [i * 13, 56 + Math.sin(t / 6 + i) * 9], [10, 5]],
        i ? '#ff7728' : '#ffdc53');
    oval(c, 0, 0, 13, 23, '#ffb42e', '#8f3234');
    oval(c, 2, -21, 13, 12, '#fff080', '#9d3a28');
    poly(c, [[12, -25], [23, -20], [12, -17]], '#ff7433');
    oval(c, 6, -24, 2, 2, ink);
    c.restore();
  }

  function saw(c, x, y, r, t) {
    c.save(); c.translate(x, y); c.rotate(t / 4);
    const pts = [];
    for (let i = 0; i < 28; i++) {
      const a = i * TAU / 28, z = i % 2 ? r * 0.73 : r;
      pts.push([Math.cos(a) * z, Math.sin(a) * z]);
    }
    poly(c, pts, '#eff7ff', '#484366');
    oval(c, 0, 0, r * 0.48, r * 0.48, '#a4a6bf', '#484366');
    oval(c, 0, 0, 4, 4, ink);
    c.restore();
  }

  function warning(c, x, y, w, h, t, col) {
    c.save();
    const color = col || '#ff6885';
    c.globalAlpha = 0.13 + 0.09 * Math.sin(t / 4);
    c.fillStyle = color; c.fillRect(x, y, w, h);
    c.globalAlpha = 0.85;
    c.setLineDash([8, 5]); c.lineDashOffset = -t;
    c.strokeStyle = color; c.lineWidth = 2;
    c.strokeRect(x, y, w, h);
    c.restore();
  }

  function drawBox(c, m, V) {
    const d = m.data, x = d.boxX;
    const t = m.cine ? m.cine.t : 0;
    const gap = m.state === 'cut' ? Math.max(0, t - 80) * 2.4 : 0;
    for (let i = 0; i < 2; i++) {
      const a = x - 62 + i * 62 + (i ? gap : -gap);
      c.fillStyle = i ? '#3873ca' : '#c23d64';
      c.fillRect(a, g - 66, 62, 66);
      c.strokeStyle = '#ffe296'; c.lineWidth = 3;
      c.strokeRect(a, g - 66, 62, 66);
      star(c, a + 31, g - 31, 13, '#ffe9a3');
    }
    if (m.state === 'cut' && t >= 30 && t < 82) {
      const y = g - 92 + d.cut * 90;
      line(c, x - 42, y, x + 42, y, 8, '#76506c');
      saw(c, x + Math.sin(t / 2) * 13, y, 29, t);
    }
    if (m.state === 'boxTell') {
      for (const dir of [-1, 1]) {
        const a = x + dir * (75 + (m.st % 22));
        line(c, a, g - 25, a - dir * 14, g - 25, 3, '#fff2bf');
      }
    }
  }

  function carpet(c, d, t) {
    if (!d.roll) return;
    const w = d.roll, x = d.side > 0 ? 640 - w : 0;
    const edge = d.side > 0 ? x : w;
    c.save();
    c.fillStyle = '#31061e'; c.fillRect(x, g - 1, w, 49);
    for (let i = 0; i < w; i += 12) {
      const h = 10 + Math.sin(t / 6 + i) * 5;
      poly(c, [[x + i, 360], [x + i + 6, g + h], [x + i + 12, 360]], '#d42949');
    }
    line(c, x, g, x + w, g, 4, '#ff4060');
    oval(c, edge, g - 12, 18, 22, '#bd3b50', '#f5b658');
    oval(c, edge, g - 12, 11, 14, '#63263f', '#f7c36a');
    line(c, edge, g - 12, edge + Math.cos(t / 5) * 11,
      g - 12 + Math.sin(t / 5) * 12, 3, '#ef9e5e');
    c.restore();
  }

  function rectangle(c, m) {
    const d = m.data, r = d.rect;
    if (!r) return;
    if (r.open) {
      c.fillStyle = '#070510'; c.fillRect(r.x, r.y, r.w, r.h + (r.y + r.h >= g ? 48 : 0));
      c.strokeStyle = '#efeaff'; c.lineWidth = 1; c.strokeRect(r.x, r.y, r.w, r.h);
      return;
    }
    const t = m.len - m.st, q = Math.min(1, t / 46);
    c.save();
    c.globalAlpha = t < 46 ? 1 : 0.45 + 0.55 * Math.abs(Math.sin(t / 3));
    c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(r.x, r.y, r.w, r.h);
    c.strokeStyle = '#fff'; c.lineWidth = 3;
    c.setLineDash([2 * (r.w + r.h) * q, 2000]);
    c.strokeRect(r.x, r.y, r.w, r.h);
    c.restore();
  }

  function cloak(c, m) {
    const d = m.data, y = d.capeY || 0;
    c.save();
    c.beginPath(); c.moveTo(0, 0); c.lineTo(640, 0);
    for (let x = 640; x >= 0; x -= 8)
      c.lineTo(x, y + Math.sin(x / 24 + m.t / 19) * 8);
    c.closePath(); c.clip();
    const grad = c.createLinearGradient(0, 0, 0, Math.max(1, y));
    grad.addColorStop(0, '#080415'); grad.addColorStop(1, '#47204e');
    c.fillStyle = grad; c.fillRect(0, 0, 640, 360);
    for (let i = 0; i < 14; i++) {
      const x = i * 49;
      poly(c, [[x, 0], [x + 13, 0], [x + 35, y + 15]], '#281233');
    }
    c.restore();
    for (let x = 0; x < 640; x += 8)
      line(c, x, y + Math.sin(x / 24 + m.t / 19) * 8,
        x + 8, y + Math.sin((x + 8) / 24 + m.t / 19) * 8, 3, '#dca557');
  }

  function stageLoss(c, V, m) {
    const t = m.len - m.st;
    const suck = (x, y, start) => {
      const q = clamp((t - start) / 48, 0, 1);
      return [x + (320 - x) * q, y - (y + 60) * q, 1 - q];
    };
    for (let i = 0; i < 5; i++) {
      const a = suck(76 + i * 122, 74, i * 5);
      if (a[2] > 0) {
        oval(c, a[0], a[1], 13 * a[2], 8 * a[2], '#ffedac', '#654964');
        c.save(); c.globalAlpha = 0.12 * a[2];
        poly(c, [[a[0], a[1]], [a[0] - 55, g], [a[0] + 55, g]], '#fff4c7');
        c.restore();
      }
    }
    for (let i = 0; i < 12; i++) {
      const a = suck(25 + i * 54, 349, 54 + i * 3);
      if (a[2] > 0) sprite(c, V, 'mgh-fan', a[0], a[1], a[2] * 0.8);
    }
    if (t > 110) {
      c.fillStyle = 'rgba(8,4,22,' + Math.min(1, (t - 110) / 50) + ')';
      c.fillRect(0, 0, 640, 360);
    }
  }

  function under(c, G, V) {
    const m = G.mg, b = boss(G);
    if (!m || !b) return;
    const d = m.data;
    c.save();
    background(c, V, m.inside ? 'backstage' : 'theater');
    if (m.state === 'collapse') {
      const t = d.collapse || 0;
      for (let i = 0; i < 4; i++) {
        const a = Math.max(0, t - i * 10);
        const x = 320 + (i % 2 ? 1 : -1) * (50 + a * 4);
        sprite(c, V, 'mgh-crew', x, g - Math.abs(Math.sin(a / 4)) * 7,
          1.2, i % 2 ? 1 : -1);
      }
      for (let i = 0; i < 6; i++) {
        const y = Math.min(340, 20 + Math.max(0, t - i * 10) ** 2 * 0.07);
        line(c, i * 110, y, i * 110 + 86, y + 25, 8, '#6b4152');
      }
      if (d.halfGone) {
        c.fillStyle = '#060411'; c.fillRect(320, 0, 320, 360);
        line(c, 320, 0, 320, 360, 2, '#fff');
      }
    }
    if (m.act === 1) {
      carpet(c, d, m.t);
      if (m.state === 'roll' && !d.fired)
        warning(c, d.aim - 32, 42, 64, g - 42, m.t, '#ffae45');
    }
    if (m.act === 2 && m.state === 'split' && d.warn > 0)
      warning(c, d.attackX - 32, g - 44, 64, 44, m.t);
    if (m.act === 3) rectangle(c, m);
    if (m.act === 4) {
      if (m.state === 'cloak') stageLoss(c, V, m);
      if (['cloak', 'entrance', 'drawIn'].includes(m.state)) cloak(c, m);
      if (m.inside) {
        c.fillStyle = 'rgba(15,4,31,0.55)'; c.fillRect(0, 0, 640, 360);
        oval(c, 320, 258, 115, 38, '#643568', '#e2b85e');
        oval(c, 320, 253, 102, 30, '#090419', '#d7a3f7');
        for (let i = 0; i < 14; i++)
          star(c, 320 + Math.sin(i * 4 + m.t / 60) * 81,
            253 + Math.cos(i * 7 + m.t / 38) * 18, 4 + i % 5, '#ffdc73', m.t / 24);
        if (d.rain) warning(c, d.rain.x - 23, 36, 46, g - 36, m.t);
      }
    }
    for (const h of m.hats) portal(c, h, m.t);
    for (const o of m.objs) {
      if (o.k === 'pass' && (o.kind === 'rabbit' || o.kind === 'magicStar')) {
        const h = o.exit;
        warning(c, 0, h.y - 30, 640, 60, m.t, '#ffbd69');
        const dir = h.dir === 'right' ? 1 : -1;
        for (let i = 0; i < 5; i++) {
          const x = h.x + dir * (48 + i * 65 + m.t % 26);
          line(c, x, h.y - 8, x + dir * 12, h.y, 3, '#ffdf91');
          line(c, x, h.y + 8, x + dir * 12, h.y, 3, '#ffdf91');
        }
      }
    }
    c.restore();
  }

  function object(c, V, o, m) {
    switch (o.k) {
      case 'pophammer': hammer(c, o); break;
      case 'rabbit':
        sprite(c, V, 'mgh-leap', o.x, o.y + 33, 1.65, o.dir);
        break;
      case 'phoenix': phoenix(c, o.x, o.y, 0.69, m.t); break;
      case 'saw': saw(c, o.x, o.y, 26, m.t); break;
      case 'magicStar':
        if (o.t > o.wait) star(c, o.x, o.y, 19, '#ffd657', m.t / 7);
        break;
      case 'stolenStar': star(c, o.x, o.y, 8, '#fff299', m.t / 6); break;
      case 'scrap':
        c.save(); c.translate(o.x, o.y); c.rotate(m.t / 8);
        c.fillStyle = '#eeedff'; c.fillRect(-4, -4, 8, 8); c.restore();
        break;
      case 'scrapFall':
        c.save(); c.translate(o.x, o.y); c.rotate(m.t / 9);
        c.fillStyle = '#f7eaff'; c.fillRect(-17, -17, 34, 34);
        star(c, 0, 0, 12, '#e65381'); c.restore();
        break;
    }
  }

  function drawMagic(c, V, m, b) {
    const d = m.data;
    if (d.bank) {
      const n = Math.min(d.bank.n, 14);
      for (let i = 0; i < n; i++) {
        const a = i * 2.4 + m.t / 48;
        star(c, b.x + Math.sin(a) * (19 + n), b.y - 82 + Math.cos(a) * 13,
          5 + i % 3, '#ffe589', a);
      }
    }
    if (d.star) {
      const a = d.star;
      c.save(); c.shadowColor = '#ffef77'; c.shadowBlur = 15;
      star(c, a.x, a.y, 20 + Math.sin(m.t / 5) * 3, '#fff07a', 0);
      c.restore();
      const dir = -b.dir;
      line(c, b.x + dir * 9, b.y - 74, a.x, a.y, 2, '#ffe16a');
    }
    if (m.state === 'pour') {
      const t = m.len - m.st;
      for (let i = 0; i < Math.min(16, d.back.n + 4); i++) {
        const q = (t * 4 + i * 17) % 80;
        star(c, b.x + Math.sin(i * 4) * (80 - q) * 0.48,
          b.y - 112 + q, 7, gold, q / 7);
      }
    }
    if (m.state === 'draw' && d.rect) {
      const r = d.rect, t = m.len - m.st;
      const z = Math.min(1, t / 46) * 2 * (r.w + r.h);
      let x = r.x, y = r.y;
      if (z < r.w) x += z;
      else if (z < r.w + r.h) { x += r.w; y += z - r.w; }
      else if (z < 2 * r.w + r.h) { x += 2 * r.w + r.h - z; y += r.h; }
      else y += 2 * (r.w + r.h) - z;
      glove(c, x, y, 0.66, 1, true);
    }
  }

  function icon(c, V, a, x, y, s) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.fillStyle = '#281740'; c.fillRect(-19, -19, 38, 38);
    c.strokeStyle = a.keyName === 'X' ? '#73efd8' : '#ffe477';
    c.lineWidth = 2; c.strokeRect(-19, -19, 38, 38);
    V.text(a.keyName, 0, 4, 17, '#fff', 'center');
    V.text(String(a.slot + 1), 12, 15, 8, gold, 'center');
    c.restore();
  }

  function drawCape(c, V, m, b) {
    const d = m.data;
    if (m.state === 'inside') {
      for (const a of d.icons) {
        if (!a.got) icon(c, V, a, a.x, a.y + Math.sin((m.t + a.x) / 20) * 11, 1);
      }
      d.hands.forEach((h, i) => {
        if (h.loose) return;
        line(c, b.x + (i ? 16 : -16), b.y - 24, h.x, h.y, 12, '#823658');
        glove(c, h.x, h.y, 1.35, i ? -1 : 1, false);
        if (i === d.which) {
          star(c, h.x, h.y - 30, 14 + Math.sin(m.t / 7) * 2, '#fff07e');
          line(c, h.x, h.y - 65, h.x, h.y - 48, 3, '#fff');
          line(c, h.x - 6, h.y - 54, h.x, h.y - 48, 3, '#fff');
          line(c, h.x + 6, h.y - 54, h.x, h.y - 48, 3, '#fff');
        }
      });
    }
    if (m.state === 'ending') {
      const t = d.end;
      silk(c, V, d.crumple, g - 2, 1.8, -0.08, true);
      if (t >= 52 && t < 135) {
        V.text('9999', b.x, b.y - 54 - (t - 52) * 0.78, 30, '#ffe85e', 'center');
      }
      if (t >= 100 && t < 164) {
        const a = Math.min(1, (t - 100) / 32);
        glove(c, b.x - 19, g - 12 - a * 23, 0.55, -1, true);
      }
      if (d.eyes) {
        // 倒地圖片的眼睛用叉號蓋住，不畫嘴。
        for (const x of [b.x - 4, b.x + 10]) {
          oval(c, x, g - 14, 6, 6, '#ffb7c2');
          line(c, x - 3, g - 17, x + 3, g - 11, 2, ink);
          line(c, x + 3, g - 17, x - 3, g - 11, 2, ink);
        }
      }
      if (d.stamp) {
        c.save(); c.translate(d.crumple, g - 33); c.rotate(-0.18);
        const q = 1 + Math.max(0, 264 - t) * 0.06;
        c.scale(q, q);
        c.strokeStyle = '#ff4563'; c.lineWidth = 4;
        c.strokeRect(-64, -24, 128, 45);
        c.strokeRect(-59, -19, 118, 35);
        V.text('공연 종료', 0, 7, 21, '#ff5369', 'center');
        c.restore();
      }
    }
  }

  function over(c, G, V) {
    const m = G.mg, b = boss(G);
    if (!m || !b) return;
    const d = m.data;
    c.save();
    if (m.intro < 360) {
      if (m.intro < 70) portal(c, m.hats[0], m.t, 1.4);
      if (m.intro >= 109 && m.intro < 145) {
        glove(c, b.x - 33, b.y - 25, 0.65, -1, true);
        glove(c, b.x + 33, b.y - 25, 0.65, 1, true);
      }
      if (d.coin) coin(c, d.coin, m.t);
    }
    if (!m.hidden && m.hatOn && m.intro >= 70 &&
        m.state !== 'inside' && m.state !== 'swallow' && m.state !== 'ending') {
      const size = d.bank ? 1 + Math.min(0.9, d.bank.n * 0.075) : 1;
      silk(c, V, b.x, b.y - 58 + (b.sq || 0) * 36, size,
        (b.rot || 0) + (d.flip || 0) * PI);
    }
    if (m.act === 0 && m.intro >= 360) {
      if (d.rabbit) sprite(c, V, 'mgh-' + d.rabbit.pose,
        d.rabbit.x, d.rabbit.y, d.rabbit.s, -1);
      if (m.hatAir) silk(c, V, d.hatX, d.hatY, 1.1, Math.sin(m.t / 9) * 0.15);
      if (m.state === 'ribbon') {
        for (let i = 0; i < 8; i++) {
          const q = (i / 8 + (m.len - m.st) / 45) % 1;
          star(c, 396 + q * 140, g - 24 - Math.sin(q * PI) * 65,
            6, colors[i % 2], m.t / 5);
        }
      }
    }
    if (m.act === 1 && d.hand) {
      const h = d.hand, a = d.bird;
      if (!d.fired || d.small) phoenix(c, a.x, a.y, a.s, m.t);
      if (['phoenix', 'roll'].includes(m.state)) {
        glove(c, h.x, h.y, 0.92, -d.side, false);
        star(c, h.x + 9, h.y - 19, 4 + 3 * Math.abs(Math.sin(m.t / 7)), gold);
      }
    }
    if (m.act === 2) {
      if (m.state === 'boxTell' || m.state === 'cut') drawBox(c, m, V);
      if (m.upper && (d.merge || m.state === 'merge')) {
        const p = G.player, u = m.upper;
        for (let i = 0; i < 7; i++) {
          const q = (i / 7 + m.t / 28) % 1;
          star(c, p.x + (u.x - p.x) * q,
            p.y - 18 + (u.y - p.y) * q + Math.sin(m.t / 3 + i) * 5,
            4, '#a7faff');
        }
      }
    }
    if (m.act === 3) drawMagic(c, V, m, b);
    if (m.act === 4) drawCape(c, V, m, b);
    for (const o of m.objs) object(c, V, o, m);
    c.restore();
  }

  function screen(c, G, V) {
    const m = G.mg;
    if (!m || !boss(G)) return;
    const d = m.data;
    if (m.state === 'cloak' && d.icons && m.len - m.st >= 158) {
      const q = clamp((m.len - m.st - 158) / 60, 0, 1);
      for (const a of d.icons) {
        const x = 34 + a.slot * 102 + (a.keyName === 'C' ? 44 : 0);
        icon(c, V, a, x + (320 - x) * q, 62 + 100 * Math.sin(q * PI) - 72 * q,
          Math.max(0.01, 1 - q));
      }
    }
    if (m.state === 'collapse' && d.collapse >= 128 && d.collapse < 141) {
      c.fillStyle = 'rgba(255,255,255,' + (141 - d.collapse) / 17 + ')';
      c.fillRect(0, 0, 640, 360);
    }
  }

  function top(c, G, V) {
    const m = G.mg, b = boss(G);
    if (!m || !b) return;
    c.save();
    if (!b.p2 && m.intro >= 360 && !m.cine) {
      c.fillStyle = '#1d1027';
      for (let i = 1; i < 3; i++) c.fillRect(162 + 316 * i / 3, 337, 2, 8);
    }
    if (m.lineT > 0) label(c, V, m.line, 320, 106, '#ffedaf', 13);
    if (!m.cine && m.intro >= 360 && !m.finish) {
      let hint = '';
      if (m.state === 'pull' && m.data.turn <= 2) hint = '같은 리본 · 모자에 Z';
      if (m.state === 'rabbitTell') hint = 'Space 점프 / 모자 위 ↓';
      if (m.state === 'split') hint = '←→·Space 하반신   Z 상반신   Ctrl 위치 교환';
      if (m.state === 'draw') hint = '흰 선 밖으로!';
      if (m.state === 'aim') hint = 'Ctrl로 뒤로 넘어가서 ★에 Z';
      if (m.state === 'entrance') hint = '바닥 모자에 뛰어들기 · ↓';
      if (m.state === 'inside') hint = '아이콘에 Z · ★ 손 위에서 ↓+Z';
      if (m.state === 'exit') hint = '들썩이는 모자에 Z';
      if (hint) label(c, V, hint, 320, 127, '#bff8ff', 11);
    }
    c.restore();
  }

  // ---------- 효과음 ----------
  // 음원 파일 없이 짧은 음과 필터를 거친 잡음을 합성합니다.
  // 잡음 표본도 고정된 수열을 사용합니다.
  const noises = new WeakMap();

  function noiseBuffer(audio) {
    if (noises.has(audio)) return noises.get(audio);
    const buf = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const a = buf.getChannelData(0);
    let seed = 15485863;
    for (let i = 0; i < a.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      a[i] = seed / 2147483648 - 1;
    }
    noises.set(audio, buf);
    return buf;
  }

  function sound(e, G, audio, muted) {
    if (!audio || muted || !e.fx) return;
    const now = audio.currentTime + 0.006;
    function env(node, t, dur, vol) {
      const a = audio.createGain();
      a.gain.setValueAtTime(0.0001, t);
      a.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.006);
      a.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      node.connect(a); a.connect(audio.destination);
      return a;
    }
    function tone(f, end, dur, vol, type, wait) {
      const o = audio.createOscillator(), t = now + (wait || 0);
      o.type = type || 'sine';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(15, end), t + dur);
      env(o, t, dur, vol);
      o.start(t); o.stop(t + dur + 0.015);
    }
    function hiss(f, end, dur, vol, wait, type) {
      const o = audio.createBufferSource(), a = audio.createBiquadFilter();
      const t = now + (wait || 0);
      o.buffer = noiseBuffer(audio); o.loop = true;
      a.type = type || 'bandpass'; a.Q.value = 1.3;
      a.frequency.setValueAtTime(f, t);
      a.frequency.exponentialRampToValueAtTime(end, t + dur);
      o.connect(a); env(a, t, dur, vol);
      o.start(t); o.stop(t + dur + 0.015);
    }
    const bell = (f, t, v) => {
      tone(f, f * 0.995, 0.46, v, 'sine', t);
      tone(f * 2.02, f * 2, 0.25, v * 0.45, 'sine', t);
    };
    const thud = (v, t) => {
      tone(145, 32, 0.38, v, 'sine', t);
      hiss(950, 80, 0.28, v * 0.7, t, 'lowpass');
    };
    const click = (t) => {
      hiss(4200, 1200, 0.047, 0.26, t);
      tone(880, 240, 0.065, 0.092, 'triangle', t);
    };
    switch (e.fx) {
      case 'pop':
        tone(175, 830, 0.16, 0.2); tone(740, 560, 0.19, 0.09, 'sine', 0.09);
        break;
      case 'ting': bell(1580, 0, 0.16); bell(2360, 0.04, 0.07); break;
      case 'coinBoom': thud(0.38, 0); bell(360, 0, 0.1); break;
      case 'portal':
        hiss(3800, 320, 0.22, 0.24); tone(730, 170, 0.18, 0.065);
        break;
      case 'jingle': bell(1770, 0, 0.12); bell(2240, 0.09, 0.1); break;
      case 'creak':
        for (let i = 0; i < 4; i++)
          tone(285 + i * 33, 465 + i * 40, 0.16, 0.042, 'triangle', i * 0.11);
        hiss(1400, 800, 0.5, 0.07);
        break;
      case 'squish':
        tone(260, 46, 0.4, 0.22, 'triangle'); hiss(700, 120, 0.3, 0.12);
        break;
      case 'whoosh':
        hiss(400, 4800, 0.26, 0.29); hiss(4200, 350, 0.27, 0.19, 0.14);
        break;
      case 'clang':
        bell(1060, 0, 0.18); bell(1573, 0, 0.095); thud(0.17, 0);
        break;
      case 'tap': tone(620, 370, 0.08, 0.12, 'triangle'); break;
      case 'ribbon':
        for (let i = 0; i < 4; i++) hiss(650, 4300, 0.15, 0.13, i * 0.07);
        break;
      case 'flame':
        hiss(280, 2600, 1.25, 0.28, 0, 'lowpass');
        tone(110, 245, 0.85, 0.055, 'triangle');
        break;
      case 'rustle':
        for (let i = 0; i < 5; i++) hiss(2800, 4700, 0.09, 0.048, i * 0.065);
        break;
      case 'slap': click(0); thud(0.13, 0); break;
      case 'unroll':
        for (let i = 0; i < 7; i++) hiss(2200, 480, 0.12, 0.14, i * 0.055);
        break;
      case 'puff': hiss(1800, 110, 0.22, 0.19); break;
      case 'whistle':
        tone(1050, 1790, 0.19, 0.075); tone(1790, 870, 0.32, 0.08, 'sine', 0.15);
        break;
      case 'saw':
        hiss(1100, 4900, 0.13, 0.18);
        hiss(4400, 850, 0.14, 0.16, 0.12);
        tone(150, 240, 0.21, 0.035, 'sawtooth');
        break;
      case 'bang': thud(0.26, 0); hiss(3200, 190, 0.22, 0.25); break;
      case 'magnet':
        tone(150, 1470, 0.48, 0.095, 'triangle');
        tone(155, 1487, 0.48, 0.065);
        break;
      case 'crush':
        thud(0.32, 0); tone(680, 72, 0.16, 0.14, 'triangle');
        break;
      case 'swap':
      case 'zip': tone(1230, 280, 0.12, 0.1); tone(280, 1420, 0.16, 0.1, 'sine', 0.1); break;
      case 'collapse':
        thud(0.3, 0); thud(0.25, 0.23); hiss(1200, 100, 0.86, 0.23);
        break;
      case 'drySnap':
      case 'snap': click(0); break;
      case 'hum':
        tone(44, 68, 1.65, 0.21); tone(49, 73, 1.65, 0.13);
        hiss(120, 340, 1.4, 0.1);
        break;
      case 'laugh':
        [0, 0.34, 0.57, 0.74, 0.9].forEach((t, i) => {
          const f = [320, 390, 445, 410, 490][i];
          tone(f, f * 0.64, 0.19, 0.09, 'triangle', t);
          tone(f * 2, f * 1.5, 0.17, 0.04, 'sine', t);
          hiss(1100, 500, 0.14, 0.055, t);
        });
        break;
      case 'miss': hiss(650, 120, 0.15, 0.16); tone(125, 60, 0.11, 0.1); break;
      case 'rise': bell(510 * Math.pow(2, (e.n || 0) / 12), 0.045, 0.09); break;
      case 'ding': bell(1480, 0, 0.17); break;
      case 'ratchet':
        for (let i = 0; i < 7; i++) click(i * 0.044);
        tone(210, 710, 0.29, 0.065, 'triangle');
        break;
      case 'barrage': {
        const n = Math.max(5, Math.min(14, e.n || 8));
        for (let i = 0; i < n; i++) {
          const t = i * 0.049;
          tone(260 + i * 12, 78, 0.09, 0.125, 'triangle', t);
          hiss(1800, 420, 0.07, 0.12, t);
        }
        thud(0.35, n * 0.049);
        break;
      }
      case 'suck':
        hiss(210, 3600, 1.62, 0.3);
        tone(82, 380, 1.3, 0.085, 'triangle');
        break;
      case 'bulge': tone(90, 240, 0.13, 0.15); tone(230, 90, 0.15, 0.09, 'sine', 0.09); break;
      case 'crack':
        hiss(5500, 180, 0.26, 0.35);
        click(0); click(0.035); thud(0.34, 0.05);
        break;
      case 'breath': hiss(2500, 600, 0.48, 0.08); break;
      case 'drop': tone(175, 70, 0.125, 0.12, 'triangle'); break;
      case 'stamp': thud(0.36, 0); hiss(2200, 280, 0.18, 0.24); break;
    }
  }

  // music.js의 기존 악단과 악보를 사용합니다.
  // 예약할 때 빠진 악기만 무음 함수로 바꿉니다.
  function player(audio, out, G) {
    const music = root.MUSIC, track = music.TRACKS.magician;
    const gain = audio.createGain();
    gain.gain.value = track.level || 1;
    gain.connect(out);
    const band = music.makeBand(audio, gain);
    band.delay.delayTime.value = 45 / track.bpm;
    const order = ['tamb', 'tabor', 'crash', 'frame', 'lute', 'flute', 'drone', 'fiddle'];
    const silent = () => {};
    const bands = [];
    for (let i = 0; i <= order.length; i++) {
      const a = Object.create(band);
      for (let j = 0; j < i; j++) a[order[j]] = silent;
      bands.push(a);
    }
    let n = 0, next = audio.currentTime + 0.06, stopped = false;
    return {
      pump(ahead, rate, rage) {
        if (stopped) return;
        const m = G.mg, missing = m ? clamp(m.missing || 0, 0, 8) : 0;
        const spb = 60 / (track.bpm * (rate || 1)) / 4;
        if (next < audio.currentTime) next = audio.currentTime + 0.02;
        while (next < audio.currentTime + ahead) {
          music.schedule(bands[missing], track, n++, next, spb, rage);
          next += spb;
        }
      },
      stop() {
        if (stopped) return;
        stopped = true;
        gain.gain.cancelScheduledValues(audio.currentTime);
        gain.gain.setValueAtTime(0, audio.currentTime);
        gain.disconnect();
      },
    };
  }

  const view = { under, over, screen, top, sound, player };
  if (typeof module !== 'undefined') module.exports = view;
  else root.MAGICIAN_VIEW = view;
})(this);
