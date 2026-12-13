/* 서커스 추랑이 — 무대, 조명, 곡예 장치와 효과음.
   그림은 규칙의 상태를 읽기만 합니다. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const INK = '#24152e', GOLD = '#ffda52', RED = '#ff445b';
  const node = typeof module !== 'undefined' && typeof require === 'function';
  const P2 = () => node ? require('./circus-p2.js') : root.CIRCUS_P2;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, q) => a + (b - a) * q;
  const ground = () => root.DATA ? root.DATA.GROUND : 312;
  const find = (G) => G.foes.find((f) => f.kind === 'circus' && f.hp > 0);
  const camera = (G) => G.cx && find(G) ? Math.round(G.cx.camY || 0) : 0;

  // ---------- 그림 도구 ----------
  function line(c, x, y, u, v, color, w) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.strokeStyle = color;
    c.lineWidth = w || 2;
    c.stroke();
  }

  function disc(c, x, y, r, fill, edge, w) {
    c.beginPath();
    c.arc(x, y, Math.max(0.1, r), 0, TAU);
    c.fillStyle = fill;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = w || 2;
      c.stroke();
    }
  }

  function oval(c, x, y, rx, ry, fill, edge, w) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.fillStyle = fill;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = w || 2;
      c.stroke();
    }
  }

  function poly(c, pts, fill, edge, w) {
    c.beginPath();
    pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = w || 2;
      c.stroke();
    }
  }

  function star(c, x, y, r, color, rot) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - Math.PI / 2 + (rot || 0);
      const n = i % 2 ? r * 0.45 : r;
      pts.push([x + Math.cos(a) * n, y + Math.sin(a) * n]);
    }
    poly(c, pts, color || GOLD, '#fff6ce', 1.3);
  }

  function glow(c, x, y, r, color) {
    const g = c.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,185,65,0)');
    disc(c, x, y, r, g);
  }

  function arrow(c, x, y, a, color, n) {
    const r = n || 8;
    c.save();
    c.translate(x, y);
    c.rotate(a);
    poly(c, [[r, 0], [-r, -r * 0.65], [-r * 0.4, 0], [-r, r * 0.65]], color);
    c.restore();
  }

  function spr(c, V, name, x, y, s, rot, flip) {
    const im = V.img('foes/' + name);
    if (!V.ready(im)) return;
    c.save();
    c.translate(x, y);
    c.rotate(rot || 0);
    c.scale(flip ? -(s || 1) : s || 1, s || 1);
    c.drawImage(im, -im.width / 2, -im.height / 2);
    c.restore();
  }

  function label(c, text, x, y, size, color) {
    c.save();
    c.font = '900 ' + size + 'px "Malgun Gothic", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.strokeStyle = '#180e28';
    c.lineWidth = 4;
    c.lineJoin = 'round';
    c.strokeText(text, x, y);
    c.fillStyle = color || '#fff';
    c.fillText(text, x, y);
    c.restore();
  }

  function dotted(c, pts, color, w, offset) {
    if (!pts || pts.length < 2) return;
    c.save();
    c.lineCap = 'round';
    c.setLineDash([4, 8]);
    c.lineDashOffset = offset || 0;
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y));
    c.stroke();
    c.restore();
  }

  function sparks(c, x, y, t, r, color, count) {
    for (let i = 0; i < count; i++) {
      const a = i * 2.39996 + t * 0.025;
      const q = ((t + i * 11) % 32) / 32;
      const u = x + Math.cos(a) * r * q;
      const v = y + Math.sin(a) * r * q;
      c.save();
      c.globalAlpha *= 1 - q;
      line(c, u, v, u + Math.cos(a) * 5, v + Math.sin(a) * 5, color, 2);
      c.restore();
    }
  }

  function target(c, x, y, r, t) {
    oval(c, x, y, r, 8, 'rgba(255,43,72,0.25)', RED, 2);
    oval(c, x, y, r * (0.8 + Math.sin(t * 0.2) * 0.12), 5,
      'rgba(255,80,50,0.1)', '#ffab82', 1);
    for (const s of [-1, 1]) {
      line(c, x + s * (r + 8), y - 8, x + s * r, y + 1, RED, 3);
    }
  }

  // ---------- 무대 ----------
  function backdrop(c, G, V, m) {
    const cam = camera(G), y = -cam, g = ground();
    const night = m.theme === 'night';
    c.fillStyle = night ? '#100e30' : '#190d24';
    c.fillRect(-8, y - 5, 656, 374);
    const im = V.img('bg/' + (night ? 'night' : 'circus'));
    if (V.ready(im)) c.drawImage(im, 0, y, 640, 360);

    if (night) {
      c.fillStyle = 'rgba(9,9,36,0.25)';
      c.fillRect(0, y, 640, 360);
      for (let i = 0; i < 62; i++) {
        const x = (i * 173 + 31) % 638;
        const v = y + ((i * 61 + cam * 0.16 + 6600) % 300);
        const a = 0.45 + 0.4 * Math.sin(m.t * 0.045 + i);
        c.fillStyle = 'rgba(255,245,206,' + a + ')';
        c.fillRect(x, v, i % 4 ? 1 : 2, i % 4 ? 1 : 2);
      }
      glow(c, 505, y + 78, 86, 'rgba(208,228,255,0.26)');
      disc(c, 505, y + 78, 32, '#ece6cf');
      disc(c, 494, y + 68, 6, '#d7d6c8');
      disc(c, 517, y + 88, 8, '#dcddcc');
      if (cam > 12) {
        c.fillStyle = 'rgba(14,13,45,0.65)';
        c.fillRect(0, y + 300, 640, 60);
      }
    } else {
      c.fillStyle = 'rgba(25,8,36,0.28)';
      c.fillRect(0, y, 640, 360);
    }

    if (m.theme !== 'night' || g + cam < 360) {
      c.fillStyle = night ? '#353151' : '#59233a';
      c.fillRect(0, g, 640, 64);
      line(c, 0, g, 640, g, night ? '#9d9bbf' : '#f2b971', 3);
      for (let x = 0; x < 640; x += 32) {
        line(c, x, g + 3, x - 12, g + 33, 'rgba(15,9,34,0.27)', 2);
      }
    }
    if (m.dim > 0) {
      c.fillStyle = 'rgba(3,3,14,' + m.dim * 0.91 + ')';
      c.fillRect(0, y, 640, 360);
    }
  }

  function spotlight(c, G, m, b) {
    const rag = m.light === 'rag';
    const e = rag ? G.player : b;
    const x = e.x, y = e.y, top = -camera(G) - 22;
    const r = rag ? 48 : 68;
    const color = rag ? '255,216,74' : '255,150,86';
    const g = c.createLinearGradient(0, top, 0, Math.max(top + 1, y));
    g.addColorStop(0, 'rgba(' + color + ',0.62)');
    g.addColorStop(1, 'rgba(' + color + ',0.14)');
    poly(c, [[x - 8, top], [x + 8, top], [x + r, y], [x - r, y]], g);
    oval(c, x, y, r, 12, 'rgba(' + color + ',0.27)', '#ffe5a0', 1.5);
    glow(c, x, y - e.h * 0.6, r + 23, 'rgba(' + color + ',0.22)');
    if (m.lightT < 18) {
      const q = m.lightT / 18;
      oval(c, x, y, r + q * 35, 12 + q * 9,
        'rgba(255,245,190,0)', 'rgba(255,245,190,' + (1 - q) + ')', 3);
    }
  }

  function safetyNet(c, t) {
    const y = ground(), torn = t >= 48;
    for (let x = 0; x < 640; x += 16) {
      if (torn && x >= 272 && x <= 368) continue;
      const k = torn ? Math.max(0, 1 - Math.abs(x - 320) / 130) * 56 : 0;
      line(c, x, y + k, x + 16, y + k + 12, '#c8b1a2', 1.4);
      line(c, x, y + k + 12, x + 16, y + k, '#c8b1a2', 1.4);
    }
    if (torn) {
      line(c, 270, y + 28, 303, y + 63, '#e8cfab', 3);
      line(c, 370, y + 28, 345, y + 56, '#e8cfab', 3);
      line(c, 303, y + 63, 309, y + 73, '#e8cfab', 2);
    }
  }

  function sphere(c, m) {
    const P = P2();
    const rail = P.rail;
    const pts = [];
    for (let i = 0; i <= 96; i++) pts.push(rail(i * TAU / 96));
    c.save();
    c.beginPath();
    pts.forEach((o, i) => i ? c.lineTo(o.x, o.y) : c.moveTo(o.x, o.y));
    c.closePath();
    c.fillStyle = 'rgba(9,15,35,0.37)';
    c.fill();
    c.strokeStyle = '#25243b';
    c.lineWidth = 12;
    c.stroke();
    c.strokeStyle = '#b9b8c2';
    c.lineWidth = 3;
    c.stroke();
    c.clip();
    for (let i = -280; i < 880; i += 17) {
      line(c, i, 28, i + 275, 315, 'rgba(174,205,218,0.13)', 1);
      line(c, i, 28, i - 275, 315, 'rgba(174,205,218,0.13)', 1);
    }
    for (let i = -2; i <= 2; i++) {
      oval(c, 320, 172, 252, 35 + Math.abs(i) * 42,
        'rgba(0,0,0,0)', 'rgba(170,203,223,0.17)', 2);
    }
    c.restore();

    const cracks = m.state === 'breakGlobe' ? 6 : m.data.cracks || 0;
    for (let i = 0; i < cracks; i++) {
      const a = i * 1.19 + 0.38, p = rail(a);
      let x = p.x, y = p.y;
      for (let j = 0; j < 5; j++) {
        const u = x + Math.cos(a + Math.PI) * 10 + (j % 2 ? 7 : -7);
        const v = y + Math.sin(a + Math.PI) * 10 + (j % 2 ? -4 : 5);
        line(c, x, y, u, v, '#fff2cb', 2);
        x = u;
        y = v;
      }
    }
  }

  function tentOff(c, G, V, m) {
    const t = m.cine.t;
    if (t < 42) return;
    const q = clamp((t - 42) / 80, 0, 1);
    const im = V.img('bg/circus');
    if (V.ready(im) && q < 1) {
      for (const s of [-1, 1]) {
        c.save();
        c.translate(320 + s * q * 360, 135 - q * 260);
        c.rotate(s * q * 0.65);
        c.globalAlpha *= 1 - q;
        c.drawImage(im, s < 0 ? 0 : im.width / 2, 0,
          im.width / 2, im.height, s < 0 ? -320 : 0, -135, 320, 360);
        c.restore();
      }
    }
    for (let i = 0; i < 42; i++) {
      const a = i * 2.39996;
      const r = q * (160 + i % 7 * 32);
      const x = 320 + Math.cos(a) * r;
      const y = 170 + Math.sin(a) * r + 100 * q * q;
      line(c, x, y, x + Math.cos(a + q * 9) * 13,
        y + Math.sin(a + q * 9) * 13, '#b6c3cb', 2);
    }
  }

  // ---------- 공과 저글링 ----------
  function bigBall(c, o, t, bright) {
    c.save();
    c.translate(o.x, o.y);
    c.rotate(o.roll);
    disc(c, 0, 0, o.r, '#f7c143', INK, 4);
    for (let i = 0; i < 8; i++) {
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, o.r - 3, i * TAU / 8, (i + 1) * TAU / 8);
      c.closePath();
      c.fillStyle = i % 2 ? '#e84b54' : '#fff0ac';
      c.fill();
    }
    disc(c, 0, 0, 22, '#f6a84a', '#fff0b6', 3);
    star(c, 0, 0, 15, '#fff9b4');
    c.restore();
    const a = t * 0.08;
    star(c, o.x + Math.cos(a) * 40, o.y + Math.sin(a) * 40, 7, GOLD, a);
    if (o.gold || bright) sparks(c, o.x, o.y, t, 65, '#ffdb7a', 11);
  }

  function yellow(c, x, y, r, t) {
    disc(c, x, y, r, '#ffcf37', INK, 2.5);
    disc(c, x - r * 0.27, y - r * 0.3, r * 0.32, '#fff4b3');
    star(c, x + 1, y + 1, r * 0.65, '#fff6c5', t * 0.06);
    star(c, x + r * 0.85, y - r * 0.8, 4 + Math.sin(t * 0.2), GOLD);
  }

  function bomb(c, o, t) {
    const pts = [];
    for (let i = 0; i < 24; i++) {
      const a = i * TAU / 24 + o.turn;
      const r = i % 2 ? o.r - 4 : o.r + 5;
      pts.push([o.x + Math.cos(a) * r, o.y + Math.sin(a) * r]);
    }
    poly(c, pts, '#171722', RED, 2);
    disc(c, o.x, o.y, o.r - 4, '#232139', '#8d3c58');
    line(c, o.x - 5, o.y - 5, o.x + 5, o.y + 5, RED, 3);
    line(c, o.x - 5, o.y + 5, o.x + 5, o.y - 5, RED, 3);
    line(c, o.x, o.y - 13, o.x + 7, o.y - 24, '#ecaa64', 3);
    sparks(c, o.x + 7, o.y - 24, t, 14, '#ff6d3c', 7);
  }

  function juggleProps(c, G, V, b, m) {
    if (m.state === 'spill') return;
    const d = m.data;
    for (let i = 0; i < 3; i++) {
      const a = m.actT * 0.065 + i * TAU / 3;
      const x = b.x + Math.cos(a) * 42;
      const y = b.y - b.h - 13 - Math.abs(Math.sin(a)) * 42;
      if (d.angry) spr(c, V, 'cch-toss', x, y, 0.68, a);
      else yellow(c, x, y, 9, m.t + i);
    }
  }

  function throwPath(c, o, t) {
    const pts = [];
    const arc = o.k === 'bomb' ? 115 : 80;
    for (let i = 0; i <= 18; i++) {
      const q = i / 18;
      pts.push({
        x: lerp(o.x, o.tx, q),
        y: lerp(o.y, o.ty, q) - Math.sin(q * Math.PI) * arc,
      });
    }
    dotted(c, pts, o.k === 'bomb' ? '#ff7081' : '#ffe46d', 2, -t * 0.45);
  }

  // ---------- 링과 대포 ----------
  function fireRing(c, x, y, t, turn, spin, bright) {
    c.save();
    c.translate(x, y);
    c.rotate((turn ? Math.PI : 0) - (spin || 0) * Math.PI / 15);
    for (let i = 0; i < 20; i++) {
      const a = i * TAU / 20;
      const n = 6 + 4 * Math.sin(t * 0.23 + i * 2);
      const u = Math.cos(a) * 23, v = Math.sin(a) * 28;
      poly(c, [
        [u - 4, v], [u + Math.cos(a) * n, v + Math.sin(a) * n - 5],
        [u + 4, v + 2],
      ], i % 2 ? '#ff5a2e' : '#ffac30');
    }
    oval(c, 0, 0, 23, 28, 'rgba(0,0,0,0)', '#972f31', 7);
    oval(c, 0, 0, 23, 28, 'rgba(0,0,0,0)', '#ffdd63', 3);
    arrow(c, 0, -27, 0, '#fff5bc', 7);
    c.restore();
    star(c, x + 19, y - 24, 7, GOLD, t * 0.055);
    if (bright) sparks(c, x, y, t, 44, '#ffb445', 10);
  }

  function cannon(c, d, t) {
    const o = d.cannon;
    if (!o) return;
    const x = o.x, y = o.y;
    c.save();
    c.translate(x, y);
    c.scale(o.dir, 1);
    if (d.broken) {
      for (let i = 0; i < 7; i++) {
        const u = (i - 3) * 14;
        line(c, u, 28, u + (i % 2 ? 10 : -12), 13 + i % 3 * 5, '#73424d', 7);
      }
      disc(c, -25, 23, 12, '#43283d', '#bd7660', 3);
      c.restore();
      return;
    }
    disc(c, -12, 20, 15, '#48293b', '#d39a66', 4);
    disc(c, 15, 20, 15, '#48293b', '#d39a66', 4);
    line(c, -20, 12, 21, 12, '#b04940', 12);
    c.rotate(-0.55);
    c.fillStyle = '#382944';
    c.fillRect(-24, -18, 57, 36);
    c.fillStyle = '#b84943';
    c.fillRect(-21, -14, 51, 28);
    c.fillStyle = '#efad48';
    c.fillRect(-15, -16, 7, 32);
    c.fillRect(20, -17, 8, 34);
    oval(c, 33, 0, 7, 20, '#1a1427', '#f3bc64', 4);
    star(c, 5, 0, 8, GOLD);
    c.restore();
    if (!d.locked) sparks(c, x - o.dir * 24, y - 14, t, 16, '#ff9a32', 8);
  }

  function cannonPath(c, d, t) {
    if (!d.path) return;
    const color = d.returning ? '#ff4253' : '#fff0bb';
    dotted(c, d.path, 'rgba(28,14,35,0.8)', 6, -t * 0.8);
    dotted(c, d.path, color, 3.3, -t * 0.8);
    for (let i = 1; i < d.path.length; i++) {
      const a = d.path[i - 1], b = d.path[i];
      arrow(c, lerp(a.x, b.x, 0.67), lerp(a.y, b.y, 0.67),
        Math.atan2(b.y - a.y, b.x - a.x), color, 7);
    }
    if (d.returning) {
      const a = d.cannon;
      disc(c, a.x, a.y, 42 + Math.sin(t * 0.2) * 3,
        'rgba(255,55,62,0.09)', RED, 2);
    }
  }

  // ---------- 오토바이 ----------
  function bike(c, V, o, helper) {
    c.save();
    c.translate(o.x, o.y);
    c.rotate(o.rot || 0);
    c.scale(o.dir || 1, 1);
    c.rotate(-(o.lift || 0) * 0.33);
    if (helper) {
      spr(c, V, 'cch-kick', 0, -35, 0.9, -0.15);
      c.filter = 'hue-rotate(145deg)';
    }
    spr(c, V, 'ccp-bike', 0, -15, 1);
    c.restore();
  }

  function road(c, m) {
    const d = m.data;
    if (!d.path || !d.path.length) return;
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    c.beginPath();
    d.path.forEach((v, i) => i ? c.lineTo(v.x, v.y) : c.moveTo(v.x, v.y));
    c.strokeStyle = 'rgba(255,37,67,0.25)';
    c.lineWidth = 10;
    c.stroke();
    c.strokeStyle = '#ff4657';
    c.lineWidth = 3;
    c.stroke();
    c.restore();
    for (let i = 4; i < 48; i += 8) {
      const a = d.path[i], b = d.path[i + 1];
      arrow(c, a.x, a.y, Math.atan2(b.y - a.y, b.x - a.x), '#ff9e93', 6);
    }
    for (let x = 130; x < 550; x += 70) {
      arrow(c, x, ground() - 10, d.dir > 0 ? 0 : Math.PI, '#ff9e93', 7);
    }
  }

  // ---------- 달빛과 유성 ----------
  function meteor(c, b, t, bright) {
    const x = b.x, y = b.y - b.h / 2;
    const r = b.h * 0.55;
    glow(c, x, y, r * 2.5, 'rgba(255,115,34,0.48)');
    for (let i = 0; i < 16; i++) {
      const a = i * TAU / 16;
      const u = Math.cos(a) * r;
      const v = Math.sin(a) * r;
      const n = 27 + 19 * Math.sin(i * 7 + t * 0.18);
      poly(c, [
        [x + u - 9, y + v],
        [x + u * 0.65 + 7 * Math.sin(t * 0.13 + i), y + v - n - 20],
        [x + u + 9, y + v + 6],
      ], i % 2 ? '#f3492f' : '#ffad30');
    }
    disc(c, x, y, r, '#df482b', '#ffe381', 4);
    if (bright) sparks(c, x, y, t, r + 45, '#ffcf56', 18);
  }

  function moonDevice(c, o, t) {
    const x = o.x, y = o.y;
    if (o.k === 'moonRing') {
      oval(c, x, y, 25, 28, 'rgba(255,217,93,0.05)', INK, 8);
      oval(c, x, y, 25, 28, 'rgba(0,0,0,0)', '#f6b13e', 5);
      oval(c, x, y, 24, 27, 'rgba(0,0,0,0)', '#fff4bf', 1.5);
    } else {
      line(c, x - 30, y - 43, x - 30, y, '#dfbd87', 3);
      line(c, x + 30, y - 43, x + 30, y, '#dfbd87', 3);
      line(c, x - 35, y, x + 35, y, INK, 12);
      line(c, x - 35, y, x + 35, y, '#f6b84b', 8);
      line(c, x - 30, y - 2, x + 30, y - 2, '#fff3bb', 2);
    }
    const q = Math.max(0, o.beat - o.t);
    const r = 29 + Math.min(38, q * 1.1);
    disc(c, x, y, r, 'rgba(0,0,0,0)',
      Math.abs(o.t - o.beat) <= 6 ? '#fff' : '#ffdf78', 2);
    star(c, x, y, 10 + Math.sin(t * 0.17) * 2, GOLD, t * 0.04);
  }

  function goldHammer(c, p, t) {
    const a = p.attack;
    const active = a && a.t >= a.def.wind && a.t < a.def.wind + a.def.active;
    const lift = a && a.t < a.def.wind;
    const plunge = p.plunge && !p.onGround;
    const reach = a ? a.def.reach : 58;
    const dx = plunge ? 0 : p.facing * (active ? reach - 16 : lift ? -10 : 23);
    const dy = plunge ? 5 : active ? -27 : lift ? -60 : -43;
    const x = p.x + dx, y = p.y + dy;
    const hx = p.x + p.facing * 5, hy = p.y - 21;
    glow(c, x, y, active ? 38 : 26, 'rgba(255,206,61,0.43)');
    line(c, hx, hy, x, y, INK, 7);
    line(c, hx, hy, x, y, '#e8a235', 4);
    c.save();
    c.translate(x, y);
    c.rotate(plunge ? 0 : active ? Math.PI / 2 : p.facing * 0.4);
    c.fillStyle = INK;
    c.fillRect(-18, -11, 36, 22);
    c.fillStyle = '#f5a923';
    c.fillRect(-16, -9, 32, 18);
    c.fillStyle = '#fff2a4';
    c.fillRect(-15, -8, 30, 5);
    c.fillStyle = '#ffda52';
    c.fillRect(-15, -3, 30, 7);
    for (const s of [-1, 1]) {
      c.fillStyle = '#fff0a6';
      c.fillRect(s * 13 - 2, -10, 4, 20);
    }
    star(c, 0, 0, 6, '#fff9cf');
    c.restore();
    if (active) sparks(c, x, y, t, 37, '#ffe477', 10);
  }

  function topHat(c, x, y, rot) {
    c.save();
    c.translate(x, y);
    c.rotate(rot);
    oval(c, 0, 0, 18, 5, '#171326', '#bd9151', 1.5);
    c.fillStyle = '#171326';
    c.fillRect(-11, -20, 22, 20);
    c.fillStyle = '#393048';
    c.fillRect(-8, -18, 4, 13);
    oval(c, 0, -20, 11, 3, '#393048', '#b6a2b8', 1);
    c.fillStyle = '#b63948';
    c.fillRect(-11, -6, 22, 5);
    star(c, 6, -4, 3, GOLD);
    c.restore();
  }

  function stamp(c, t) {
    const q = clamp((t - 395) / 11, 0, 1);
    const s = 1 + (1 - q) * 1.3;
    c.save();
    c.translate(320, 145);
    c.rotate(-0.13);
    c.scale(s, s);
    c.globalAlpha = 0.96;
    c.fillStyle = 'rgba(47,8,28,0.72)';
    c.fillRect(-116, -33, 232, 66);
    c.strokeStyle = '#fb4f4f';
    c.lineWidth = 5;
    c.strokeRect(-116, -33, 232, 66);
    c.lineWidth = 1.5;
    c.strokeRect(-109, -26, 218, 52);
    label(c, '공연 종료', 0, 1, 33, '#ff6460');
    for (let i = 0; i < 32; i++) {
      c.fillStyle = 'rgba(45,9,29,0.42)';
      c.fillRect((i * 43 % 218) - 109, (i * 59 % 50) - 25, 2, 1);
    }
    c.restore();
  }

  // ---------- 화면 순서 ----------
  function under(c, G, V) {
    const m = G.cx, b = find(G);
    if (!m || !b) return;
    const d = m.data, t = m.t, g = ground();
    const bright = m.light === 'boss';
    c.save();
    backdrop(c, G, V, m);
    if (m.theme === 'globe') sphere(c, m);
    if (m.state === 'netFall') safetyNet(c, m.cine.t);
    if (m.state === 'breakGlobe') tentOff(c, G, V, m);

    const endT = m.state === 'ending' ? m.cine.t : 0;
    if (!endT || endT < 285 || endT >= 328) spotlight(c, G, m, b);

    if (m.state === 'intro' && m.intro >= 38 && m.intro < 94) {
      target(c, 224, g, 39, t);
      dotted(c, [{ x: 224, y: 15 }, { x: 224, y: g - 45 }], '#ffeab7', 2, -t);
    }

    if (!m.cine && m.act === 0 && d.ball) {
      const o = d.ball;
      if (m.state === 'ballTell') {
        const dir = Math.sign(o.vx);
        for (let i = 1; i <= 6; i++) {
          arrow(c, o.x + dir * (62 + 47 * i), g - 36,
            dir > 0 ? 0 : Math.PI, '#ff7765', 8);
        }
      }
      bigBall(c, o, t, bright);
    }

    if (!m.cine && m.act === 1) {
      juggleProps(c, G, V, b, m);
      for (const o of m.objs) {
        if (o.mode === 'tell') throwPath(c, o, t);
        if (o.k === 'bomb' && o.mode !== 'blast') target(c, o.tx, g, 45, t);
      }
    }

    if (!m.cine && m.act === 2 && d.cannon) {
      if (m.state === 'cannonAim' || m.state === 'cannonFly') cannonPath(c, d, t);
      cannon(c, d, t);
    }

    if (!m.cine && m.act === 3) {
      road(c, m);
      if (d.bike) bike(c, V, d.bike, false);
      if (d.helper && d.helper.mode === 'tell') {
        const o = d.helper;
        dotted(c, [{ x: o.x, y: o.y }, { x: 640 - o.x, y: o.y }],
          '#ff7676', 3, -t);
        arrow(c, o.x + o.dir * 45, o.y, o.dir > 0 ? 0 : Math.PI, RED, 9);
      }
    }

    if (m.act === 4) {
      if (['climb', 'meet', 'star', 'meteorTell', 'meteorFall'].includes(m.state)) {
        meteor(c, b, t, bright);
      }
      if (m.state === 'meteorTell' || m.state === 'meteorFall') {
        const x = d.meteorX;
        c.fillStyle = 'rgba(255,42,64,0.14)';
        c.fillRect(x - 34, -camera(G), 68, 360);
        for (const s of [-1, 1]) {
          dotted(c, [{ x: x + s * 34, y: -camera(G) }, { x: x + s * 34, y: g }],
            RED, 2, -t);
        }
        target(c, x, g, 36, t);
      }
    }
    c.restore();
  }

  function over(c, G, V) {
    const m = G.cx, b = find(G);
    if (!m || !b) return;
    const d = m.data, t = m.t, p = G.player;
    const g = ground(), bright = m.light === 'boss';
    c.save();

    for (const o of m.objs) {
      if (o.dead) continue;
      if (o.k === 'yellow' || o.k === 'spill') {
        yellow(c, o.x, o.y, o.r, t);
      } else if (o.k === 'bomb') {
        if (o.mode === 'blast') {
          const q = clamp((o.t - o.blastAt) / 9, 0, 1);
          disc(c, o.x, g - 12, 45, 'rgba(255,89,29,' + (1 - q) * 0.5 + ')', RED);
          sparks(c, o.x, g - 12, t, 56, '#ffdb77', 20);
        } else bomb(c, o, t);
      } else if (o.k === 'assistant') {
        spr(c, V, 'cch-toss', o.x, o.y, 1, o.turn);
        star(c, o.x + 16, o.y - 20, 7, GOLD);
      } else if (o.k === 'fireRing') {
        fireRing(c, o.x, o.y, t, o.turn, o.spin, bright);
      } else if (o.k === 'helperBike') {
        bike(c, V, {
          x: o.x, y: o.y + 15, dir: o.dir, rot: o.rot,
        }, true);
        star(c, o.x, o.y - 48, 9, GOLD, t * 0.07);
      } else if (o.k === 'moonRing' || o.k === 'swing') {
        moonDevice(c, o, t);
      }
      if (o.mode === 'return') sparks(c, o.x, o.y, t, 35, '#fff09a', 10);
      if (bright && o.mode === 'fly') sparks(c, o.x, o.y, t, 30, '#ffb44b', 7);
    }

    if (m.state === 'wheelie' && d.star && d.bike) {
      const x = d.bike.x + d.dir * 24;
      glow(c, x, g - 55, 35, 'rgba(255,218,58,0.53)');
      star(c, x, g - 55, 14 + Math.sin(t * 0.25) * 2, GOLD, t * 0.03);
    }

    if (m.state === 'star') {
      const x = b.x, y = b.y - b.h - 12;
      glow(c, x, y, 46, 'rgba(255,241,133,0.68)');
      star(c, x, y, 17, '#fff28b', t * 0.04);
      label(c, '↓ + Z', x, y - 28, 14, '#fff6ad');
      arrow(c, x, y - 13, Math.PI / 2, GOLD, 6);
    }

    if (m.state === 'cannonFly' || m.state === 'wallRide' || m.state === 'wheelie') {
      sparks(c, b.x, b.y - b.h / 2, t, bright ? 61 : 38,
        bright ? '#ff9653' : '#ffcf92', bright ? 16 : 7);
    }

    const endT = m.state === 'ending' ? m.cine.t : 0;
    if (m.light === 'rag' && !p.hidden && (!endT || endT < 95)) goldHammer(c, p, t);

    if (endT >= 95 && endT < 178) {
      const q = (endT - 95) / 83;
      c.save();
      c.globalAlpha = Math.min(1, (1 - q) * 3);
      label(c, '9999', b.x, g - 74 - 65 * q, 34 + 10 * (1 - q), '#ffde61');
      c.restore();
    }

    if (endT >= 230 && endT < 302) {
      // circus-down.png의 점 눈 위에 엑스 두 개만 덧그립니다.
      const s = b.scale;
      for (const side of [-1, 1]) {
        const x = b.x + side * 5.1 * s, y = b.y + 2 - 28 * s;
        disc(c, x, y, 3.25 * s, '#f5d7d5');
        line(c, x - 2.1 * s, y - 2.1 * s, x + 2.1 * s, y + 2.1 * s, INK, 1.8);
        line(c, x - 2.1 * s, y + 2.1 * s, x + 2.1 * s, y - 2.1 * s, INK, 1.8);
      }
    }

    if (endT >= 328) {
      const q = clamp((endT - 328) / 41, 0, 1);
      const bounce = endT > 369 && endT < 383 ?
        Math.sin((endT - 369) / 14 * Math.PI) * 5 : 0;
      topHat(c, p.x, lerp(40, p.y - 37, q * q) - bounce, (1 - q) * 2.1);
    }
    c.restore();
  }

  function screen(c, G, V) {
    const m = G.cx, b = find(G);
    if (!m || !b) return;
    c.save();
    if (m.state === 'ending') {
      const t = m.cine.t;
      if (t < 39) {
        c.fillStyle = 'rgba(9,7,23,0.28)';
        c.fillRect(0, 0, 640, 360);
        for (let i = 0; i < 32; i++) {
          const a = i * TAU / 32;
          const x = b.x, y = b.y - b.h / 2 + camera(G);
          line(c, x + Math.cos(a) * 73, y + Math.sin(a) * 73,
            x + Math.cos(a) * 420, y + Math.sin(a) * 420,
            'rgba(255,239,170,0.48)', 2);
        }
      } else if (t < 50) {
        c.fillStyle = 'rgba(255,246,201,' + (50 - t) / 12 + ')';
        c.fillRect(0, 0, 640, 360);
      }
    }
    if (m.state === 'climb' && m.data.beatFlash > 0) {
      c.strokeStyle = 'rgba(255,222,113,' + m.data.beatFlash / 13 + ')';
      c.lineWidth = 5;
      c.strokeRect(3, 3, 634, 354);
    }
    c.restore();
  }

  function top(c, G, V) {
    const m = G.cx, b = find(G);
    if (!m || !b) return;
    c.save();
    const endT = m.state === 'ending' ? m.cine.t : 0;
    if (endT && endT >= 95) {
      c.fillStyle = '#17152d';
      c.fillRect(156, 320, 328, 40);
    }

    if (m.line) {
      const a = m.line;
      const long = a.text.length > 30;
      const lines = long ?
        ['아무도 성공 못 한 마지막 곡예다.', '이거 맞고 살아남으면 인정해 줄게!'] :
        [a.text];
      c.font = 'bold 15px "Malgun Gothic", sans-serif';
      const w = Math.min(608, Math.max(...lines.map((x) => c.measureText(x).width)) + 38);
      const y = 66, h = 29 + (lines.length - 1) * 20;
      c.fillStyle = 'rgba(21,10,31,0.88)';
      c.fillRect(320 - w / 2, y - 15, w, h);
      line(c, 320 - w / 2, y - 15, 320 + w / 2, y - 15, '#c89252', 1.5);
      lines.forEach((x, i) => label(c, x, 320, y + i * 20, 15, a.color));
    }

    if (m.state === 'climb' && m.data.device) {
      const o = m.data.device;
      const y = o.y + camera(G);
      if (y < 43) {
        arrow(c, o.x, 47, -Math.PI / 2, GOLD, 9);
        star(c, o.x, 60, 6, GOLD);
      }
    }

    if (endT >= 285 && endT < 345) {
      const a = endT < 302 ? (endT - 285) / 17 :
        endT < 328 ? 1 : 1 - (endT - 328) / 17;
      c.fillStyle = 'rgba(2,2,9,' + a + ')';
      c.fillRect(0, 0, 640, 360);
    }
    if (endT >= 395) stamp(c, endT);
    c.restore();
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
    if (!audio) return;
    setup(audio);
    const now = audio.currentTime;
    if (e.fx === 'silence') {
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(0, now);
      return;
    }
    if (muted) return;
    bus.gain.setValueAtTime(0.65, now);
    const t = now + 0.008, n = e.n || 0;
    const pan = clamp(e.pan || 0, -1, 1);

    function output(g, pos) {
      if (audio.createStereoPanner && pos) {
        const p = audio.createStereoPanner();
        p.pan.value = pos;
        g.connect(p);
        p.connect(bus);
      } else g.connect(bus);
    }

    function env(at, dur, vol, attack, pos) {
      const g = audio.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + (attack || 0.004));
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      output(g, pos);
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

    function drum(freq, vol, delay) {
      tone(freq * 2.4, freq, 0.33, vol, 'sine', delay);
      noise(520, 0.12, vol * 0.5, delay, 'lowpass');
    }

    function metal(freq, vol, delay) {
      for (const k of [1, 1.52, 2.74]) {
        tone(freq * k, freq * k * 0.98, 0.36, vol / k, 'sine', delay);
      }
      noise(3700, 0.055, vol, delay);
    }

    function boom(vol) {
      drum(48, vol);
      tone(190, 28, 0.65, vol * 0.7, 'triangle');
      noise(1700, 0.65, vol, 0, 'lowpass', 0, 170);
      noise(4200, 0.16, vol * 0.5);
    }

    switch (e.fx) {
      case 'roll':
        drum(112 + n * 5, 0.17);
        noise(1750, 0.078, 0.15);
        break;
      case 'whistle':
        tone(1750, 360, 0.65, 0.21, 'sine', 0, 0, 0.08);
        tone(1850, 390, 0.64, 0.06);
        break;
      case 'thud':
        drum(55, 0.52);
        noise(850, 0.31, 0.35, 0, 'lowpass');
        break;
      case 'switch':
        noise(3800, 0.055, 0.4);
        tone(730, 350, 0.065, 0.22, 'square');
        metal(1140, 0.13, 0.045);
        break;
      case 'cheer':
        for (let i = 0; i < 12; i++) {
          const u = Math.sin(i * 2.4);
          noise(780 + i * 95, 0.77, 0.09, i * 0.025, 'bandpass', u);
          tone(340 + i * 31, 620 + i * 28, 0.48, 0.025,
            'triangle', i * 0.021, u, 0.12);
          noise(2400, 0.08, 0.12, 0.08 + i * 0.045, 'highpass', u);
        }
        break;
      case 'bounce': {
        const f = 170 * Math.pow(2, n / 6);
        tone(f * 1.5, f, 0.2, 0.32, 'triangle');
        tone(f * 2, f * 2.4, 0.12, 0.12);
        break;
      }
      case 'crash':
        boom(0.39);
        for (let i = 0; i < 5; i++) noise(1000 + 450 * i, 0.14, 0.24, i * 0.037);
        break;
      case 'ping':
        metal(680 * Math.pow(2, n / 8), 0.17);
        break;
      case 'fuse':
      case 'longFuse':
        for (let i = 0; i < (e.fx === 'fuse' ? 7 : 15); i++) {
          noise(4900, 0.18, 0.13, i * 0.1, 'highpass');
          noise(2600, 0.12, 0.08, i * 0.1 + 0.035);
        }
        break;
      case 'bonk':
        tone(330, 72, 0.17, 0.38, 'triangle');
        noise(860, 0.16, 0.28);
        break;
      case 'spill':
        for (let i = 0; i < 9; i++) {
          tone(420 - i * 22, 125, 0.09, 0.16, 'triangle',
            i * 0.042, Math.sin(i * 2) * 0.6);
        }
        break;
      case 'yell':
        tone(510, 930, 0.24, 0.12, 'sawtooth');
        tone(930, 310, 0.5, 0.11, 'triangle', 0.2);
        tone(1020, 410, 0.53, 0.055, 'sine', 0.18);
        break;
      case 'bomb':
        boom(0.42);
        break;
      case 'ratchet':
        for (let i = 0; i < 3; i++) {
          noise(3200, 0.052, 0.19, i * 0.035);
          tone(580, 240, 0.05, 0.12, 'square', i * 0.035);
        }
        break;
      case 'beep':
        tone(1350, 1350, 0.095, 0.15, 'square');
        break;
      case 'cannon':
        boom(0.62);
        noise(4500, 0.33, 0.3, 0, 'bandpass', 0, 230);
        break;
      case 'whoosh':
        noise(4000, 0.31, 0.35, 0, 'bandpass', 0, 300);
        break;
      case 'splinter':
        for (let i = 0; i < 9; i++) {
          noise(800 + i * 340, 0.16, 0.28, i * 0.032);
          tone(220 + i * 25, 80, 0.13, 0.085, 'sawtooth', i * 0.032);
        }
        drum(64, 0.38, 0.11);
        break;
      case 'rip':
        for (let i = 0; i < 14; i++) {
          noise(4500 - i * 200, 0.12, 0.19, i * 0.025);
        }
        tone(470, 95, 0.37, 0.11, 'sawtooth');
        break;
      case 'heart':
        drum(51, 0.47);
        drum(63, 0.25, 0.13);
        break;
      case 'rev':
        tone(48, 165, 0.92, 0.22, 'sawtooth', 0, 0, 0.11);
        tone(96, 330, 0.88, 0.12, 'triangle');
        noise(260, 0.92, 0.32, 0, 'lowpass', 0, 1100);
        break;
      case 'engine':
        tone(75 + n * 35, 105 + n * 50, 0.24, 0.12, 'sawtooth', 0, pan);
        tone(155, 195, 0.2, 0.08, 'triangle', 0, pan);
        noise(470, 0.23, 0.17, 0, 'lowpass', pan);
        break;
      case 'skid':
        noise(4400, 0.5, 0.25, 0, 'bandpass', 0, 950);
        tone(1400, 450, 0.42, 0.08, 'sawtooth');
        break;
      case 'ding':
        metal(1320, 0.21);
        break;
      case 'clang':
        metal(485, 0.31);
        metal(720, 0.15, 0.035);
        drum(100, 0.24);
        break;
      case 'horn':
        for (const dt of [0, 0.17]) {
          tone(370, 365, 0.14, 0.105, 'square', dt);
          tone(465, 460, 0.14, 0.095, 'square', dt);
        }
        break;
      case 'crack':
        for (let i = 0; i < 6; i++) noise(3500 + i * 450, 0.13, 0.23, i * 0.029);
        metal(780, 0.15);
        break;
      case 'shatter':
        boom(0.52);
        for (let i = 0; i < 16; i++) {
          metal(450 + (i * 331 % 1700), 0.065, i * 0.025);
        }
        break;
      case 'drum':
        drum(62 + n * 7, 0.44);
        break;
      case 'chime':
        metal([660, 880, 1175][n] || 1175, 0.26);
        break;
      case 'finalBoom':
        boom(0.75);
        drum(39, 0.52, 0.12);
        noise(2400, 1.4, 0.45, 0.02, 'lowpass', 0, 110);
        break;
      case 'breath':
        noise(1200, 0.85, 0.15, 0, 'bandpass', 0, 260);
        tone(185, 74, 0.6, 0.045, 'sine');
        break;
      case 'cricket':
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 4; j++) {
            tone(3950, 4350, 0.045, 0.047, 'sine', i * 0.32 + j * 0.055, 0.42);
          }
        }
        break;
      case 'click':
        noise(5100, 0.04, 0.25);
        tone(790, 370, 0.055, 0.12, 'triangle');
        break;
      case 'hat':
        tone(320, 115, 0.12, 0.2, 'triangle');
        noise(850, 0.12, 0.12);
        break;
      case 'stamp':
        drum(73, 0.55);
        noise(1300, 0.24, 0.33, 0, 'lowpass');
        break;
    }
  }

  const view = { camera, under, over, screen, top, sound };
  if (typeof module !== 'undefined') module.exports = view;
  else root.CIRCUS_VIEW = view;
})(this);
