/* 겜블러 보스전의 그림과 효과음. 그림은 규칙의 상태(G.gm)를 읽기만 합니다. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const INK = '#24152e', GOLD = '#ffda52', CREAM = '#fff1d6', RED = '#d8414f', GREEN = '#2f9e6b';
  const CHIPS = ['#d8414f', '#3f7fd8', '#2f9e6b'];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const node = typeof module !== 'undefined' && typeof require === 'function';
  const A = () => node ? require('./gambler-acts.js') : root.GAMBLER_ACTS;
  const P = () => node ? require('./gambler-p2.js') : root.GAMBLER_P2;
  const list = () => (node ? require('./gambler.js') : root.GAMBLER).ACTS;
  const ground = () => root.DATA ? root.DATA.GROUND : 312;
  const find = (G) => G.foes.find((f) => f.kind === 'gambler' && f.hp > 0);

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
  const button = (c, r, text, fill) => { box(c, r.x, r.y, r.w, r.h, fill || '#4c2a6e', GOLD, 2.5, 9); label(c, text, r.x + r.w / 2, r.y + r.h / 2 + 1, 14, '#fff'); };

  function chip(c, x, y, r, k) {
    oval(c, x, y, r, r * 0.45, CHIPS[k % 3], '#fff', 1.2);
    line(c, x - r * 0.5, y, x + r * 0.5, y, 'rgba(255,255,255,0.7)', 1);
  }
  function stack(c, x, y, n, r) {
    for (let i = 0; i < n; i++) chip(c, x + (Math.floor(i / 7) - Math.floor((n - 1) / 14)) * (r * 2 + 1), y - (i % 7) * 4, r, Math.floor(i / 7));
  }
  function die(c, x, y, s, value, fill, spin) {
    c.save(); c.translate(x, y); c.rotate(spin || 0);
    box(c, -s / 2, -s / 2, s, s, fill || '#fff', INK, 2.5, s * 0.18);
    const at = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[value] || [];
    for (const [dx, dy] of at) disc(c, dx * s * 0.24, dy * s * 0.24, s * 0.09, value === 4 ? RED : INK);
    c.restore();
  }
  function card(c, x, y, w, h, mark, back) {
    box(c, x - w / 2, y - h / 2, w, h, back ? '#7a2440' : '#fff8ec', back ? GOLD : INK, 2.5, 4);
    label(c, back ? '?' : mark, x, y, Math.min(w, h) * 0.55, back ? GOLD : mark === '♥' || mark === '♦' ? RED : INK);
  }
  function bossArt(c, V, name, x, y, s, flip) {
    const im = V.img('foes/' + name);
    if (!V.ready(im)) return;
    const w = im.width * s, h = im.height * s;
    c.save(); c.translate(x, y); if (flip) c.scale(-1, 1);
    c.drawImage(im, -w / 2, -h + 2, w, h);
    c.restore();
  }

  // ---------- 무대 ----------
  function under(c, G, V) {
    const m = G.gm, b = m && find(G);
    if (!b) return;
    const d = m.d, id = list()[m.act].id, g = ground(), Ac = A(), Pb = P(), t = m.t;
    c.save();
    if (id === 'coin') {   // 어둠 속 탁자
      c.fillStyle = 'rgba(6,3,14,' + (m.state === 'start' ? clamp(0.9 - m.st / 260, 0.55, 0.9) : 0.55) + ')'; c.fillRect(0, 0, 640, 360);
      poly(c, [[b.x - 92, g - 30], [b.x + 92, g - 30], [b.x + 76, g], [b.x - 76, g]], '#1f6b4a', GOLD, 3);
    } else if (id === 'double' || (m.cine && m.cine.name === 'flip' && m.cine.t > 80)) {
      for (let i = 0; i * Pb.BAND < 640; i++) {
        box(c, i * Pb.BAND, g - 4, Pb.BAND, 14, i % 2 ? '#1b1526' : '#a62b3b', GOLD, 1.5, 0);
      }
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + t * 0.02; line(c, 320, g + 70, 320 + Math.cos(a) * 400, g + 70 + Math.sin(a) * 120, 'rgba(255,218,82,0.13)', 3); }
    } else if (id === 'dice') {
      const r = Ac.TABLE;
      box(c, r.x - 6, r.y, r.w + 12, 12, '#1f6b4a', GOLD, 3, 5);
      for (const x of [r.x + 8, r.x + r.w - 18]) box(c, x, r.y + 12, 10, g - r.y - 12, '#6d4a35', INK, 2, 2);
    } else if (id === 'cards') {
      box(c, 210, g - 30, 190, 10, '#1f6b4a', GOLD, 3, 5);
      box(c, 296, g - 20, 16, 20, '#6d4a35', INK, 2, 2);
    } else if (id === 'last' && !m.cine) {
      for (const [r, fill, name] of [[Pb.RED, '#a62b3b', '빨강'], [Pb.BLACK, '#1b1526', '검정']]) {
        box(c, r.x, g - 22, r.w, 26, fill, GOLD, 3, 4);
        label(c, name, r.x + r.w / 2, g - 9, 13, '#fff');
      }
    }
    c.restore();
  }

  function over(c, G, V) {
    const m = G.gm, b = m && find(G);
    if (!b) return;
    const d = m.d, id = list()[m.act].id, g = ground(), Ac = A(), t = m.t, p = G.player;
    c.save();
    // 칩 더미: 남은 체력만큼
    if (id !== 'coin' && !(m.cine && m.cine.name === 'ending')) {
      stack(c, clamp(p.x - 34, 24, 616), g - 3, Math.ceil(Math.max(0, p.hp) / p.max * 14), 6);
      if (id !== 'last' && id !== 'slot') stack(c, clamp(b.x + 62, 24, 612), g - 3, Math.ceil(Math.max(0, b.hp) / b.max * 28), 7);
    }
    for (const o of m.spill) chip(c, o.x, o.y, 6, o.c);
    for (const r of m.rain) {
      if (r.wait > 0 || r.y < g - 20) oval(c, r.x, g - 2, 13, 4, 'rgba(216,65,79,0.55)');
      if (r.wait <= 0) card(c, r.x, r.y, 20, 30, ['♠', '♥', '♦', '♣'][Math.floor(r.x) % 4]);
    }
    for (const o of d.chips && id !== 'slot' ? d.chips : []) { disc(c, o.x, o.y, 12, CHIPS[0], '#fff', 3); line(c, o.x, o.y, o.x + Math.cos(o.x * 0.1) * 11, o.y + Math.sin(o.x * 0.1) * 11, '#fff', 3); }

    if (id === 'cards') {
      const bluffing = m.state === 'tell' && d.bluff;
      card(c, d.card.x, d.card.y - 26, 46, 66, '♠', m.state === 'deal' || m.state === 'tell');
      if (m.state === 'tell' && !d.bluff) {   // 모자를 만지작
        const hx = b.x - 20 + Math.sin(t * 0.3) * 5;
        line(c, b.x - 30, b.y - 34, hx, b.y - 66, INK, 9); line(c, b.x - 30, b.y - 34, hx, b.y - 66, '#f7e3ea', 5);
        disc(c, hx, b.y - 67, 6, '#fff', INK, 2);
      }
      if (bluffing && m.st % 66 < 30) for (let i = -2; i <= 2; i++) line(c, b.x - 60 + i * 10, g - 20, b.x - 60 + i * 18, g - 34 - Math.abs(i) * 2, '#fff', 2.5);
      if (m.state === 'rain' && d.choice !== 'fold') card(c, b.x - 54, b.y - 66, 26, 38, '♥');
    } else if (id === 'dice') {
      // 컵과 주사위: 라그 것은 보이고, 상대 것은 열기 전엔 컵
      const shake = d.last !== null ? Math.sin(t * 1.3) * 4 : 0;
      for (let i = 0; i < 5; i++) die(c, 40 + i * 22, g - 62, 18, d.mine[i]);
      label(c, '내 컵', 84, g - 82, 11, '#9fd8ff');
      if (d.opened) for (let i = 0; i < 5; i++) die(c, 462 + i * 22, g - 100, 18, d.theirs[i], '#ffe9c4');
      else poly(c, [[364 + shake, g - 40], [412 + shake, g - 40], [404 + shake, g - 84], [372 + shake, g - 84]], '#7a2440', GOLD, 3);
      if (d.showLoad && !d.opened) for (let i = 0; i < 2; i++) die(c, 366 + i * 24, g - 100, 20, 4, '#c9c4d8');
      if (d.hand) {
        line(c, b.x - 26, b.y - 40, d.hand.x, d.hand.y, INK, 12); line(c, b.x - 26, b.y - 40, d.hand.x, d.hand.y, '#f7e3ea', 8);
        disc(c, d.hand.x, d.hand.y, 11, '#fff', INK, 2.5);
        die(c, d.hand.x, d.hand.y, 12, 4);
        if ((t >> 3) % 2) disc(c, d.hand.x, d.hand.y, 22, null, GOLD, 3);
      }
      if (d.die && m.state === 'drop') die(c, d.die.x, d.die.y - 8, 58, 4, '#fff1d6', d.die.y < g - 30 ? d.die.y * 0.03 : 0);
    } else if (id === 'slot') {
      const lx = b.x - 16 + 16, pulled = m.state === 'spin';
      line(c, lx, b.y - 66, lx + (pulled ? 14 : 0), b.y - (pulled ? 66 : 92), INK, 8);
      line(c, lx, b.y - 66, lx + (pulled ? 14 : 0), b.y - (pulled ? 66 : 92), '#c3c8da', 4);
      disc(c, lx + (pulled ? 14 : 0), b.y - (pulled ? 66 : 94), 10, RED, INK, 3);
      const icons = { bomb: '💣', chip: '●', face: '추' };
      box(c, Ac.REELS[0].x - 8, Ac.REELS[0].y - 8, 178, 70, '#3a1f55', GOLD, 3, 10);
      Ac.REELS.forEach((r, i) => {
        box(c, r.x, r.y, r.w, r.h, d.stopped[i] !== null ? '#fff8ec' : '#e6e0f4', INK, 2.5, 6);
        const s = d.symbols ? d.symbols[i] : 'chip';
        if (s === 'face') bossArt(c, V, 'gambler-normal', r.x + r.w / 2, r.y + r.h - 5, 0.55);
        else if (s === 'chip') { disc(c, r.x + r.w / 2, r.y + r.h / 2, 17, CHIPS[1], '#fff', 3); label(c, '₩', r.x + r.w / 2, r.y + r.h / 2 + 1, 15, '#fff'); }
        else { disc(c, r.x + r.w / 2 - 2, r.y + r.h / 2 + 3, 15, INK); line(c, r.x + r.w / 2 + 8, r.y + 18, r.x + r.w / 2 + 16, r.y + 8, INK, 3); disc(c, r.x + r.w / 2 + 17, r.y + 7, 4, GOLD); }
        if (!icons[s]) label(c, '?', r.x + r.w / 2, r.y + r.h / 2, 20, INK);
      });
      for (const o of d.minis) bossArt(c, V, 'gambler-normal', o.x, g, 0.55, o.vx > 0);
      for (const o of d.chips) { disc(c, o.x, o.y, 12, CHIPS[2], '#fff', 3); }
    } else if (id === 'double') {
      if (d.hits > 0) {
        label(c, '걸린 피해 ×' + 2 ** (d.hits - 1), b.x, b.y - 108, 14 + Math.min(8, d.hits), GOLD);
        label(c, 'SPACE 챙기기', b.x, b.y - 90, 10, '#fff');
      }
    } else if (id === 'habit') {
      // 수첩
      const nx = b.x + 34, ny = b.y - 70;
      box(c, nx - 13, ny - 16, 26, 32, '#fff8ec', INK, 2.5, 3);
      if (d.lost > 0) label(c, '?', nx, ny, 18, RED);
      else for (let i = 0; i < 4; i++) line(c, nx - 8, ny - 9 + i * 6, nx + 8 - (i % 2) * 5, ny - 9 + i * 6, '#8a7fa8', 1.5);
      if (m.dragging) { line(c, m.mouse.x, m.mouse.y, p.x, p.y - 24, 'rgba(174,247,230,0.9)', 2); disc(c, m.mouse.x, m.mouse.y, 7, '#aef7e6', INK, 2); }
    } else if (id === 'last' && !m.cine) {
      const Pb = P(), pile = d.pile;
      // 룰렛과 구슬
      disc(c, 320, 130, 58, '#6d4a35', GOLD, 4);
      for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(320, 130); c.arc(320, 130, 50, i * TAU / 12, (i + 1) * TAU / 12); c.closePath(); c.fillStyle = i < 3 || i > 8 ? '#1b1526' : '#a62b3b'; c.fill(); }
      disc(c, 320, 130, 17, GOLD, INK, 2);
      disc(c, 320 + Math.cos(d.ball.a) * 40, 130 + Math.sin(d.ball.a) * 40, 7, '#fff', INK, 2);
      for (let row = 0; row < 6; row++) for (let i = 0; i < 7 - row; i++) chip(c, pile.x - (6 - row) * 6 + i * 12, g - 26 - row * 6, 8, row + i);
      if (pile.held) disc(c, m.mouse.x, m.mouse.y, 9, '#fff', INK, 2.5);
      if (d.glance.state !== 'away') label(c, d.glance.state === 'warn' ? '?' : '👀', b.x - 4, b.y - 96, d.glance.state === 'warn' ? 26 : 20, d.glance.state === 'warn' ? GOLD : '#ff6b7d');
      if (d.rake) {
        const r = d.rake;
        line(c, -20, r.y - 60, r.x + 8, r.y + 30, '#6d4a35', 9);
        box(c, r.x, r.y + 30, r.w, 14, '#c3c8da', INK, 3, 3);
        for (let i = 0; i < 5; i++) line(c, r.x + 3 + i * 7, r.y + 44, r.x + 3 + i * 7, r.y + 70, '#c3c8da', 4);
        if ((t >> 3) % 2) label(c, '▼ 내려쳐!', r.x + 17, r.y + 6, 12, GOLD);
      }
    }
    c.restore();
  }

  function screen(c, G, V) {
    const m = G.gm, b = m && find(G);
    if (!b || !m.cine || m.cine.name !== 'ending') return;
    const k = m.cine.t, st = m.d.stage, g = ground(), x = 430;
    c.save();
    c.fillStyle = 'rgba(4,2,10,' + clamp(k / 90, 0, 0.6) + ')'; c.fillRect(0, 0, 640, 360);
    const rows = Math.floor(st.bury * 9);
    for (let row = 0; row < rows; row++) for (let i = 0; i < 13 - row; i++) chip(c, x - (12 - row) * 9 + i * 18, g - 5 - row * 9, 11, row + i);
    if (k > 90) {   // 삐져나온 손과 못 튕긴 동전
      const fall = st.drop ? 1 : 0, hx = x - 66, hy = g - 78 + fall * 44 + (fall ? 0 : Math.sin(k * 0.4) * 2);
      line(c, x - 40, g - 40, hx, hy, INK, 13); line(c, x - 40, g - 40, hx, hy, '#f7e3ea', 9);
      disc(c, hx, hy, 11, '#fff', INK, 2.5);
      if (!fall) disc(c, hx - 4, hy - 14, 7, GOLD, INK, 2);
      else {
        const ex = x - 6, ey = g - 66;
        for (const side of [-12, 12]) { line(c, ex + side - 4, ey - 4, ex + side + 4, ey + 4, '#fff', 3); line(c, ex + side - 4, ey + 4, ex + side + 4, ey - 4, '#fff', 3); }
      }
    }
    if (st.coin) {
      const roll = clamp((k - 330) / 80, 0, 1), cx = x - 90 - roll * 170;
      if (roll < 1) oval(c, cx, g - 10, 10 * Math.abs(Math.cos(k * 0.25)) + 1, 10, GOLD, INK, 2);
      else { oval(c, cx, g - 3, 11, 4, '#b98a2a', INK, 2); label(c, '뒷면', cx, g - 18, 11, CREAM); }
    }
    c.restore();
  }

  function top(c, G, V) {
    const m = G.gm, b = m && find(G);
    if (!b) return;
    const d = m.d, id = list()[m.act].id, Ac = A(), t = m.t;
    c.save();
    if (!m.cine) {
      if (id === 'coin' && d.coin.live) {
        const x = d.coin.x, y = d.coin.y;
        oval(c, x, y, 4 + Math.abs(Math.cos(d.coin.spin * 0.3)) * 12, 16, GOLD, INK, 3);
        label(c, '₩', x, y + 1, 12, INK);
        disc(c, m.mouse.x, m.mouse.y, 9, null, '#fff', 2);
      } else if (id === 'coin' && d.coin.caught) disc(c, m.mouse.x, m.mouse.y - 4, 12, GOLD, INK, 3);
      if (id === 'cards' && m.state === 'tell') {
        button(c, Ac.BTN_CALL, 'A 따라가기', '#2f6b4f');
        button(c, Ac.BTN_LIE, m.voice > 0.55 ? '거짓말!!' : '🎤 거짓말!', '#8c3a46');
        button(c, Ac.BTN_FOLD, 'D 접기', '#4d4766');
        button(c, Ac.BTN_MIC, d.mic ? '마이크 켜짐 (끄기)' : '마이크 켜기', d.mic ? '#2f6b4f' : '#322c55');
        if (m.voice > 0.02) box(c, 256, 217, 128 * clamp(m.voice, 0, 1), 5, GOLD, null, 0, 2);
      }
      if (id === 'dice') {
        box(c, 268, 68, 104, 40, 'rgba(16,11,32,0.9)', GOLD, 2.5, 9);
        label(c, '4 가 ' + d.n + '개', 320, 82, 18, '#fff');
        label(c, d.by === 'me' ? '라그가 부름' : '추랑이가 부름', 320, 99, 10, d.by === 'me' ? '#9fd8ff' : '#ff9db5');
        if (m.state === 'turn') { button(c, Ac.BTN_RAISE, 'A 하나 올려', '#2f6b4f'); button(c, Ac.BTN_OPEN, 'D 컵 열기', '#8c3a46'); }
      }
      if (id === 'double') {
        box(c, 214, 62, 212, 34, '#140d24', RED, 3, 6);
        const text = d.pick ? '검정 ' + d.streak + '연속! 다음은 빨강!' : d.landT > 0 ? '결과: ' + (d.land === 'red' ? '빨강' : '검정') : '다음 판 ' + Math.ceil(Math.max(0, d.wheelT - 150) / 60) + '초';
        label(c, text, 320, 79, 13, d.pick && (t >> 3) % 2 ? '#ff6b7d' : GOLD);
        if (d.pick) label(c, '맞는 색 위에 서기', 320, 108, 11, CREAM);
      }
    }
    if (m.line && !(m.cine && m.cine.name === 'ending' && d.stage.stamp)) {
      c.font = 'bold 14px "Malgun Gothic", sans-serif';
      const w = Math.min(600, c.measureText(m.line.text).width + 36), y = 40;
      box(c, 320 - w / 2, y - 13, w, 26, 'rgba(21,10,31,0.92)', '#c89252', 1.5, 8);
      label(c, m.line.text, 320, y, 14, m.line.color);
    }
    for (const o of m.bubbles) {
      c.font = 'bold 12px "Malgun Gothic", sans-serif';
      const w = c.measureText(o.text).width + 16, x = clamp(o.x, w / 2 + 4, 636 - w / 2);
      box(c, x - w / 2, o.y - 11, w, 22, '#fff', INK, 2, 10);
      c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.text, x, o.y + 1);
    }
    if (m.hint && !m.cine) {
      c.font = 'bold 11px "Malgun Gothic", sans-serif';
      const w = Math.min(636, c.measureText(m.hint).width + 18);
      box(c, 320 - w / 2, 340, w, 18, 'rgba(10,8,28,0.8)', null, 0, 8);
      c.fillStyle = '#aef7e6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m.hint, 320, 349.5);
    }
    if (m.cine && m.cine.name === 'ending' && d.stage.stamp) {
      const k = m.cine.t - d.stage.stamp, s = k < 8 ? 2.4 - k * 0.175 : 1;
      c.translate(320, 130); c.rotate(-0.17); c.scale(s, s);
      box(c, -90, -36, 180, 72, 'rgba(255,240,230,0.14)', '#ff3d52', 7, 10);
      label(c, '파  산', 0, 2, 36, '#ff3d52');
    }
    c.restore();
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
    let seed = 468213;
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
    const chime = (notes, vol, type) => notes.forEach(([f, at, dur]) => tone(f, f, dur, vol, type || 'triangle', at, 0.008));
    const jingle = (count, gap, vol) => { for (let i = 0; i < count; i++) tone(1900 + (i * 431) % 1500, 1800 + (i * 431) % 1500, 0.09, vol, 'sine', i * gap); };

    switch (e.fx) {
      case 'ting': tone(2400, 2300, 0.5, 0.2, 'sine'); tone(3600, 3500, 0.3, 0.08, 'sine'); break;
      case 'clink': metal(1700, 0.09); break;
      case 'coins': jingle(12, 0.045, 0.1); break;
      case 'spill': jingle(18, 0.03, 0.09); noise(5200, 0.4, 0.08, 0, 'highpass'); break;
      case 'grab': noise(2600, 0.05, 0.45); drum(110, 0.2); break;
      case 'slam': drum(56, 0.55); noise(900, 0.3, 0.35, 0, 'lowpass'); break;
      case 'heart': drum(52, 0.3); drum(48, 0.24, 0.17); break;
      case 'lie': tone(320, 760, 0.28, 0.2, 'sawtooth', 0, 0.02); tone(640, 900, 0.2, 0.09, 'square', 0.12); break;
      case 'cardflip': noise(3600, 0.07, 0.24); noise(5200, 0.05, 0.16, 0.05); break;
      case 'whoosh': noise(420, 0.3, 0.26, 0, 'bandpass', 3000); break;
      case 'rattle': for (let i = 0; i < 6; i++) noise(2200 + i * 350, 0.035, 0.2, i * 0.05); break;
      case 'thud': drum(44, 0.6); noise(300, 0.2, 0.3, 0, 'lowpass'); break;
      case 'open': noise(1500, 0.08, 0.3); metal(400, 0.2, 0.05); break;
      case 'click': noise(5200, 0.04, 0.3); tone(820, 390, 0.05, 0.16, 'triangle'); break;
      case 'lever': noise(1200, 0.06, 0.35); metal(220, 0.2, 0.07); break;
      case 'reel': noise(1900, 0.04, 0.12); tone(300, 240, 0.04, 0.08, 'square'); break;
      case 'ding': chime([[1318 + n * 180, 0, 0.4]], 0.2, 'sine'); break;
      case 'slip': tone(900, 260, 0.4, 0.14, 'sawtooth', 0, 0.02); break;
      case 'laugh': [0, 0.13, 0.26, 0.42].forEach((at, i) => tone(640 - i * 50, 560 - i * 50, 0.11, 0.1, 'sawtooth', at, 0.02)); break;
      case 'fanfare': chime([[523, 0, 0.12], [659, 0.13, 0.12], [784, 0.26, 0.12], [1046, 0.4, 0.55]], 0.15, 'sawtooth'); break;
      case 'cymbal': noise(6000 + n * 300, 0.3, 0.2, 0, 'highpass'); tone(330 * 2 ** (n / 6), 330 * 2 ** (n / 6), 0.2, 0.14, 'triangle'); break;
      case 'cash': metal(1300, 0.18); chime([[1760, 0.06, 0.1], [2349, 0.15, 0.35]], 0.13, 'square'); jingle(8, 0.035, 0.07); break;
      case 'beep': tone(330, 320, 0.45, 0.14, 'square'); break;
      case 'scribble': for (let i = 0; i < 6; i++) noise(3400 + (i % 2) * 900, 0.05, 0.13, i * 0.07); break;
      case 'pages': for (let i = 0; i < 4; i++) noise(2400 + i * 500, 0.08, 0.16, i * 0.09); break;
      case 'punch': drum(90, 0.34); noise(1100, 0.09, 0.3); break;
      case 'marble': for (let i = 0; i < 14; i++) noise(1600, 0.03, 0.09, i * 0.055); tone(700, 620, 0.8, 0.04, 'sine'); break;
      case 'tick': tone(1500, 1100, 0.03, 0.09, 'square'); break;
      case 'creak': tone(190, 290, 0.6, 0.11, 'sawtooth', 0, 0.2); noise(800, 0.6, 0.08); break;
      case 'rake': for (let i = 0; i < 5; i++) noise(2600, 0.07, 0.15, i * 0.05); break;
      case 'boom': boom(0.6); jingle(20, 0.03, 0.08); break;
      case 'stamp': drum(73, 0.55); noise(1300, 0.24, 0.33, 0, 'lowpass'); break;
    }
  }

  const view = { under, over, screen, top, sound };
  if (typeof module !== 'undefined') module.exports = view;
  else root.GAMBLER_VIEW = view;
})(this);
