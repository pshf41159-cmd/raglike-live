/* 음유시인 보스전의 그림과 곡. 촛불 선술집, 돌의자와 모루, 네 갈래 음표, 마지막 장면. 그림은 G.bd를 읽기만 합니다. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const INK = '#24123c', GOLD = '#ffd45e', CREAM = '#fff1d6', RED = '#e24b5f';
  const LANE = ['#ff8a80', '#80d8ff', '#a5ffb0', '#ffe45c'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const hash = (i, n) => ((i * 7919 + 104729) % n);
  const node = typeof module !== 'undefined' && typeof require === 'function';
  const B = () => node ? require('./bard.js') : root.BARD;
  const find = (G) => G.foes.find((f) => f.kind === 'bard' && f.hp > 0);
  const g = 312;

  function line(c, x, y, u, v, color, w) { c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.strokeStyle = color; c.lineWidth = w || 2; c.stroke(); }
  function disc(c, x, y, r, fill, edge, w) {
    c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU);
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
  function arrow(c, x, y, lane, size) {
    const a = [Math.PI, Math.PI / 2, -Math.PI / 2, 0][lane];
    c.save(); c.translate(x, y); c.rotate(a);
    c.beginPath(); c.moveTo(size, 0); c.lineTo(0, -size); c.lineTo(0, -size * 0.4); c.lineTo(-size, -size * 0.4); c.lineTo(-size, size * 0.4); c.lineTo(0, size * 0.4); c.lineTo(0, size); c.closePath();
    c.fillStyle = '#fff'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke();
    c.restore();
  }
  function lute(c, x, y, s, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(s, s);
    c.beginPath(); c.ellipse(0, 8, 13, 17, 0, 0, TAU); c.fillStyle = '#b9763c'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke();
    disc(c, 0, 8, 4, INK);
    box(c, -3, -30, 6, 24, '#6d4a35', INK, 2, 2);
    line(c, -1.5, -28, -1.5, 20, CREAM, 1); line(c, 1.5, -28, 1.5, 20, CREAM, 1);
    c.restore();
  }
  const candle = (c, x, y, lit, size, t) => {
    box(c, x - 4, y, 8, 20, CREAM, INK, 2, 2);
    if (lit) { disc(c, x, y - 6 - size, 4 + size + Math.sin(t * 0.3 + x) * 1, '#ffb13b'); disc(c, x, y - 5 - size, 2 + size * 0.5, '#fff6a8'); }
  };

  function under(c, G, V) {
    const m = G.bd, b = m && find(G);
    if (!b) return;
    const d = m.d, id = B().ACTS[m.act].id, t = m.t;
    c.save();
    const roofless = id === 'long' || !!m.cine;
    if (roofless) {   // 지붕이 날아간 달빛
      c.fillStyle = 'rgba(30,36,80,0.78)'; c.fillRect(0, 0, 640, g);
      disc(c, 530, 70, 40, '#f4f1ff'); disc(c, 545, 60, 34, 'rgba(30,36,80,0.6)');
      for (let i = 0; i < 30; i++) disc(c, hash(i, 640), hash(i + 7, 150), 1.4, '#fff');
    } else if (m.p2) {   // 무너진 벽과 유령 악단
      c.fillStyle = 'rgba(40,16,64,0.6)'; c.fillRect(0, 0, 640, g);
      const n = id === 'frenzy' ? d.players : 3;
      const ghost = [['북', 250], ['피리', 350], ['종', 450]];
      for (let i = 0; i < n; i++) { const [name, x] = ghost[i], y = 120 + Math.sin(t * 0.06 + i * 2) * 8; c.globalAlpha = 0.6; disc(c, x, y, 20, '#cfe0ff', '#fff', 2); box(c, x - 14, y + 16, 28, 26, '#cfe0ff', null, 0, 10); disc(c, x - 6, y - 3, 2.5, INK); disc(c, x + 6, y - 3, 2.5, INK); c.globalAlpha = 1; label(c, name, x, y + 56, 12, CREAM); }
    } else {
      c.fillStyle = 'rgba(60,32,18,0.55)'; c.fillRect(0, 0, 640, g);
      for (let i = 0; i < 9; i++) line(c, i * 80, 0, i * 80, g, 'rgba(0,0,0,0.3)', 6);
    }
    const candles = m.cine ? 5 - d.stage.candles : 5;
    for (let i = 0; i < 5; i++) candle(c, 40 + i * 140, 116, i < candles, id === 'tune' && d.beat >= i && i >= 1 && i <= 3 ? 5 : 1, t);
    // 돌의자와 모루
    box(c, 112, g - 16, 36, 16, '#8a8696', INK, 3, 4);
    c.restore();
  }

  function over(c, G, V) {
    const m = G.bd, b = m && find(G);
    if (!b) return;
    const d = m.d, id = B().ACTS[m.act].id, t = m.t, p = G.player;
    c.save();
    // 모루와 망치
    box(c, 152, g - 20, 34, 9, '#565266', INK, 2.5, 3); box(c, 161, g - 12, 16, 12, '#565266', INK, 2.5, 2);
    const a = m.swing > 0 ? 0.25 - (10 - m.swing) * 0.01 : -1.1;
    const hx = p.x + 8 + Math.cos(a) * 40, hy = p.y - 26 + Math.sin(a) * 40;
    line(c, p.x + 8, p.y - 26, hx, hy, '#6d4a35', 5); box(c, hx - 9, hy - 9, 18, 18, '#c3c8da', INK, 2.5, 4);
    // 추랑이의 류트
    if (!m.cine) {
      if (id === 'lute' && d.phase === 'toss') lute(c, b.x - 40 - d.fly * 200, b.y - 40 - d.fly * 190, 1, d.t * 0.2);
      else if (id === 'lute') lute(c, p.x - 4, p.y - 22, 0.9, 0.9);
      else if (!m.p2) lute(c, b.x - 22, b.y - 30, 1, -0.7);
      else { line(c, b.x - 20, b.y - 34, b.x - 44, b.y - 66 + Math.sin(t * 0.3) * 12, CREAM, 3); }
    } else lute(c, b.x - 40, g - 8, 0.9, 1.6);
    if (id === 'round' && !m.cine) for (const dx of [46, 84]) { c.globalAlpha = 0.5; box(c, b.x + dx - 16, g - 46, 32, 46, '#f0dcae', INK, 2, 10); disc(c, b.x + dx - 6, g - 30, 2, INK); disc(c, b.x + dx + 6, g - 30, 2, INK); c.globalAlpha = 1; }
    if (id === 'dragon' && !m.cine) {
      const big = d.phase === 'breath' ? 1.15 : 1;
      disc(c, 420, 150, 34 * big, '#f0dcae', INK, 3); disc(c, 392, 138, 5, INK); line(c, 440, 118, 456, 96, INK, 5); line(c, 415, 114, 418, 90, INK, 5);
      for (let i = 0; i < 5; i++) disc(c, 455 + i * 26, 150 + Math.sin(t * 0.1 + i) * 16, 18 - i * 2.4, '#f0dcae', INK, 2);
      if (d.phase === 'breath' && d.t > 50) for (let i = 0; i < 12; i++) { const x = 386 - i * 20; disc(c, x, 150 + i * 6 + Math.sin(t * 0.5 + i) * 6, 8 + i, ['rgba(255,120,60,0.8)', 'rgba(255,200,80,0.8)'][i % 2]); }
      if (d.shield) disc(c, p.x + 6, p.y - 26, 42, 'rgba(128,216,255,0.25)', '#80d8ff', 4);
      if (d.cough > 30) label(c, '콜록!', b.x, b.y - 96, 20, CREAM);
    }
    if (id === 'call' && d.phase === 'show') label(c, '🎵', b.x - 44, b.y - 70 - (d.showT || 0), 20, CREAM);
    c.restore();
  }

  function track(c, m, d, id) {
    const K = B(), keys = id === 'lute' ? ['A', 'S', 'D', 'F'] : null;
    for (let i = 0; i < 4; i++) {
      const y = K.LANE_Y[i];
      line(c, K.HIT_X, y, 620, y, 'rgba(255,255,255,0.14)', 2);
      disc(c, K.HIT_X, y, 12 + m.flashLane[i] * 0.4, m.flashLane[i] > 0 ? LANE[i] : 'rgba(20,14,40,0.75)', LANE[i], 2.5);
      if (keys) label(c, keys[i], K.HIT_X, y + 1, 11, '#fff'); else { c.globalAlpha = 0.6; arrow(c, K.HIT_X, y, i, 6); c.globalAlpha = 1; }
    }
    for (const n of m.notes) {
      let x = K.HIT_X + (n.at - m.clock) * K.SPEED, y = K.LANE_Y[n.lane];
      if (n.hold) {
        const end = Math.min(660, K.HIT_X + (n.at + n.hold - m.clock) * K.SPEED), start = n.held ? K.HIT_X : x;
        if (start < 660) box(c, start, y - 5, Math.max(2, end - start), 10, LANE[n.lane], INK, 1.5, 5);
        if (n.held) x = K.HIT_X;
      }
      if (x > 660 || n.hidden) continue;
      if (n.kind === 'pipe') y += Math.sin((n.at - m.clock) * 0.13) * 14 * clamp((x - K.HIT_X) / 120, 0, 1);
      if (n.ghost) c.globalAlpha = 0.3;
      if (n.ribbon) { disc(c, x, y, 11, RED, '#fff', 2.5); line(c, x - 9, y - 9, x + 9, y + 9, '#fff', 2); }
      else if (n.kind === 'drum') { box(c, x - 11, y - 11, 22, 22, LANE[n.lane], INK, 2.5, 3); arrow(c, x, y, n.lane, 7); }
      else if (n.kind === 'bell') { c.beginPath(); c.moveTo(x, y - 13); c.lineTo(x + 13, y + 10); c.lineTo(x - 13, y + 10); c.closePath(); c.fillStyle = LANE[n.lane]; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); arrow(c, x, y + 1, n.lane, 6); }
      else { disc(c, x, y, 11, LANE[n.lane], INK, 2.5); if (id === 'lute') label(c, keys[n.lane], x, y + 1, 11, '#fff'); else arrow(c, x, y, n.lane, 7); }
      c.globalAlpha = 1;
    }
  }

  function screen(c, G, V) {
    const m = G.bd, b = m && find(G);
    if (!b) return;
    const d = m.d, id = B().ACTS[m.act].id;
    c.save();
    if (id === 'rest' && !d.done) {
      c.fillStyle = 'rgba(4,2,10,0.55)'; c.fillRect(0, 0, 640, 360);
      label(c, '𝄽', 320, 130, 92, CREAM); label(c, '쉼표', 320, 196, 22, CREAM);
      if (d.t < 360) label(c, String(3 - Math.floor(d.t / 120)), 320, 230, 26, GOLD);
      disc(c, G.player.x + 70 + Math.sin(d.t * 0.1) * 10, 270, 12, GOLD, INK, 2.5);
    }
    if (m.cine && d.stage.stamp) { c.fillStyle = 'rgba(4,2,10,0.55)'; c.fillRect(0, 0, 640, 360); }
    c.restore();
  }

  function top(c, G, V) {
    const m = G.bd, b = m && find(G);
    if (!b) return;
    const d = m.d, id = B().ACTS[m.act].id, K = B();
    c.save();
    if (!m.cine) {
      // 추랑이 체력
      box(c, 220, 44, 200, 9, 'rgba(18,14,34,0.8)', CREAM, 1, 3);
      box(c, 222, 46, Math.max(1, 196 * clamp(b.hp / b.max, 0, 1)), 5, m.p2 ? '#ff2f52' : '#ff6b8a', null, 0, 2);
      label(c, '음유시인 추랑이' + (m.p2 ? ' · 2페이즈' : ''), 320, 36, 11, m.p2 ? '#ff9db5' : '#fff');
      if (id === 'knight' || id === 'call' || id === 'round' || id === 'frenzy' || (id === 'lute' && d.phase === 'play')) track(c, m, d, id);
      if (id === 'tune') { for (let i = 1; i <= 4; i++) disc(c, 260 + i * 30, 190, 10, d.beat >= i ? GOLD : 'rgba(255,255,255,0.2)', INK, 2); label(c, 'Z', 380, 191, 12, '#fff'); }
      if (id === 'dragon') {
        const r = K.MIC;
        box(c, r.x, r.y, r.w, r.h, d.mic ? '#2f9e6b' : '#3b4a7c', '#fff', 2, 6); label(c, d.mic ? '마이크 켜짐' : '마이크 켜기', r.x + r.w / 2, r.y + 13, 12, '#fff');
        if (d.phase === 'breath') { box(c, 180, 200, 280, 14, '#20183a', CREAM, 2, 5); box(c, 182, 202, Math.max(1, 276 * clamp(d.held / (d.need * 0.75), 0, 1)), 10, d.held >= d.need * 0.75 ? '#8be8a8' : '#80d8ff', null, 0, 4); label(c, d.t < 50 ? '숨을 들이쉰다…' : 'Space 꾹! (또는 "음—")', 320, 186, 14, CREAM); }
        if (d.phase === 'clap') { disc(c, 186, 220, 14, null, GOLD, 3); for (const q of d.claps) if (!q.done) { const x = 186 + (q.at - d.t) * 4; if (x < 660) label(c, '👏', x, 220, 20, '#fff'); } label(c, 'Space 톡! (또는 손뼉)', 320, 186, 14, CREAM); }
      }
      if (id === 'lute' && d.phase === 'toss') label(c, '가장 높을 때 Z!', 320, 150, 15, GOLD);
      if (id === 'frenzy' && d.speed > 0) { label(c, '🎼 화면을 잡고 좌우로 흔들어!', 320, 130, 16, GOLD); box(c, 220, 144, 200, 10, '#20183a', CREAM, 2, 4); box(c, 222, 146, Math.max(1, 196 * clamp(d.shake / 700, 0, 1)), 6, '#8be8a8', null, 0, 3); }
      if (id === 'long') {
        const k = clamp(d.held / K.HOLD_NEED, 0, 1);
        if (d.phase === 'sing') { for (let i = 0; i < 4; i++) disc(c, b.x - 40, b.y - 40, 30 + ((m.t * 3 + i * 40) % 160) * (0.5 + k), null, 'rgba(255,241,214,0.35)', 2 + k * 3); disc(c, b.x - 10, b.y - 30, 3 + k * 8, '#ff9db5'); disc(c, b.x + 10, b.y - 30, 3 + k * 8, '#ff9db5'); }
        box(c, 180, 96, 280, 14, '#20183a', CREAM, 2, 5); box(c, 182, 98, Math.max(1, 276 * k), 10, GOLD, null, 0, 4);
        label(c, d.phase === 'gasp' ? '지금! 손 떼고 다시 Z!' : 'Z 를 누른 채 버텨!', 320, 126, 15, d.phase === 'gasp' ? '#ff9db5' : CREAM);
      }
      if (m.verse && id !== 'rest' && id !== 'long' && id !== 'tune') label(c, '♪ ' + m.verse + ' ♪', 320, 68, 16, CREAM);
      if (m.combo > 2) label(c, m.combo + ' 연속', 70, 200, 14, GOLD);
    }
    if (m.line && m.line.text && !(m.cine && d.stage.stamp)) {
      c.font = 'bold 14px "Malgun Gothic", sans-serif';
      const w = Math.min(610, c.measureText(m.line.text).width + 36), y = 94;
      box(c, 320 - w / 2, y - 13 + (id === 'long' ? 58 : 0), w, 26, 'rgba(21,10,31,0.92)', GOLD, 1.5, 8);
      label(c, m.line.text, 320, y + (id === 'long' ? 58 : 0), 14, m.line.color);
    }
    if (m.hint && !m.cine) {
      c.font = 'bold 11px "Malgun Gothic", sans-serif';
      const w = Math.min(636, c.measureText(m.hint).width + 18);
      box(c, 320 - w / 2, 340, w, 18, 'rgba(10,8,28,0.82)', null, 0, 8);
      c.fillStyle = '#ffeeb8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m.hint, 320, 349.5);
    }
    if (m.cine && d.stage.stamp) {
      const k = m.cine.t - d.stage.stamp, s = k < 8 ? 2.4 - k * 0.175 : 1;
      for (const side of [-10, 10]) { const x = b.x + side, y = g - 40; line(c, x - 4, y - 4, x + 4, y + 4, '#fff', 3); line(c, x - 4, y + 4, x + 4, y - 4, '#fff', 3); }
      c.translate(320, 160); c.rotate(-0.15); c.scale(s, s);
      box(c, -90, -36, 180, 72, 'rgba(255,240,230,0.14)', '#ff3d52', 7, 10);
      label(c, 'F I N E', 0, 2, 34, '#ff3d52');
    }
    c.restore();
  }

  // ---------- 곡과 효과음 ----------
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
    const soft = G.bd && G.bd.d && G.bd.d.phase === 'show' ? 0.35 : 1;   // 따라 하기 때는 작게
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
    anvil: (t, n) => { beep(t, 2100, 0.12, 'triangle', 0.1, 0.9); beep(t, 3150, 0.08, 'sine', 0.05); band.lute(t, [62, 66, 69, 74][n % 4], 0.3, (n - 1.5) / 3, 0.6); },
    lane: (t, n) => { beep(t, [392, 494, 587, 784][n % 4], 0.3, 'triangle', 0.16); band.lute(t, [67, 71, 74, 79][n % 4], 0.3, 0, 0.8); },
    sour: (t) => { beep(t, 180, 0.25, 'sawtooth', 0.09, 0.7); beep(t, 191, 0.25, 'sawtooth', 0.07, 0.7); },
    inhale: (t) => { beep(t, 120, 0.9, 'sine', 0.1, 3); },
    flame: (t) => { for (let i = 0; i < 8; i++) band.hat(t + i * 0.1, 0.12, true); band.drone(t, 33, 1.6, 0.07); },
    cough: (t) => { band.snare(t, 0.2); band.snare(t + 0.18, 0.16); beep(t, 140, 0.2, 'square', 0.08, 0.5); },
    clap: (t) => { band.clap(t, 0.25); },
    throw: (t) => { beep(t, 300, 0.7, 'sine', 0.07, 3); },
    catch: (t) => { band.frame(t, 0.4); [62, 66, 69, 74].forEach((m, i) => band.lute(t + 0.06 + i * 0.05, m, 0.25, 0, 1)); },
    whip: (t) => { beep(t, 1800, 0.12, 'sawtooth', 0.07, 0.2); band.crash(t, 0.14); },
    drop: (t) => { beep(t, 900, 0.3, 'triangle', 0.1, 0.3); band.frame(t + 0.3, 0.4); },
    fall: (t) => { beep(t, 500, 0.6, 'sine', 0.1, 0.25); band.timp(t + 0.5, 30, 0.5); },
    wax: (t) => { beep(t, 1500, 0.06, 'sine', 0.1, 0.6); },
    boom: (t) => { band.timp(t, 26, 1); band.crash(t, 0.35); beep(t, 60, 0.9, 'sawtooth', 0.18, 0.5); },
    long: (t, n) => { band.choir(t, [62, 69, 74].map((m) => m + n), 2.1, 0.07); beep(t, hz(74 + n), 2.1, 'sine', 0.07); },
    tap: (t) => { band.frame(t, 0.12); },
    puff: (t) => { beep(t, 500, 0.12, 'sine', 0.06, 0.4); },
    stamp: (t) => { band.timp(t, 28, 1); band.snare(t, 0.25); },
    verse: (t) => { [62, 66, 69, 74].forEach((m, i) => band.horn(t + i * 0.09, m, 0.25, 0.07, 0)); },
    smash: (t) => { band.crash(t, 0.35); for (let i = 0; i < 6; i++) beep(t + i * 0.04, 900 - i * 110, 0.3, 'sawtooth', 0.08, 0.3); band.timp(t, 28, 0.9); },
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



  const view = { under, over, screen, top, sound };
  if (typeof module !== 'undefined') module.exports = view;
  else root.BARD_VIEW = view;
})(this);
