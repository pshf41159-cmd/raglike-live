/* 마술사 추랑이 — 무대, 손전등, 트릭, 마지막 장면과 효과음. 그림은 규칙의 상태(G.mg)를 읽기만 합니다. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const INK = '#20152f', GOLD = '#ffe17a', RED = '#c23b55', CREAM = '#fff1d6';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const node = typeof module !== 'undefined' && typeof require === 'function';
  const A = () => node ? require('./magician-acts.js') : root.MAGICIAN_ACTS;
  const P = () => node ? require('./magician-p2.js') : root.MAGICIAN_P2;
  const M = () => node ? require('./magician.js') : root.MAGICIAN;
  const boss = (G) => G.foes.find((f) => f.kind === 'magician' && f.hp > 0);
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
  function art(c, V, name, x, y, s, rot, flip) {
    const im = V.img('foes/' + name);
    if (!V.ready(im)) return;
    const w = im.width * s, h = im.height * s;
    c.save(); c.translate(x, y); c.rotate(rot || 0); if (flip) c.scale(-1, 1); c.drawImage(im, -w / 2, -h + 2, w, h); c.restore();
  }
  function tophat(c, x, y, s, ribbon, tag) {
    c.save(); c.translate(x, y); c.scale(s, s);
    box(c, -20, -30, 40, 30, '#2b2140', INK, 2.5, 3);
    box(c, -20, -11, 40, 8, ribbon || RED, null, 0, 0);
    box(c, -30, -4, 60, 7, '#2b2140', INK, 2.5, 3);
    if (tag) label(c, tag, 0, -20, 13, GOLD);
    c.restore();
  }
  function glove(c, x, y, s) {
    disc(c, x, y, 9 * s, '#fff', INK, 2);
    for (let i = 0; i < 4; i++) disc(c, x - 7 * s + i * 5 * s, y - 9 * s, 3 * s, '#fff', INK, 1.5);
  }

  // ---------- 무대 ----------
  function under(c, G, V) {
    const m = G.mg, b = m && boss(G);
    if (!b) return;
    const d = m.d, id = M().ACTS[m.act].id, Ac = A();
    c.save();
    // 커튼과 객석
    for (const side of [0, 1]) for (let i = 0; i < 4; i++) box(c, side ? 640 - 22 * (i + 1) : 22 * i, 0, 22, g, i % 2 ? '#7a2038' : '#8f2743', null, 0, 0);
    if (!(id === 'cape' && m.state !== 'fall') && !(m.cine && m.d.gone)) for (let i = 0; i < 16; i++) art(c, V, 'magician-normal', 30 + i * 39, 346 + (i % 2) * 6, 0.34);
    if (id === 'hat' && !d.rolled) {
      art(c, V, 'magician-normal', 296, 348, 0.4); art(c, V, 'magician-normal', 344, 348, 0.4, 0, true);
    } else if (id === 'portal') {
      Ac.HATS.forEach((x) => tophat(c, x, g, 1, '#55d8ff', '★'));
    } else if (id === 'mirror') {
      Ac.MIRRORS.forEach((x, i) => {
        const fake = d.seen[i] && i !== d.real, dx = d.slide * (i - 1) * 3;
        box(c, x - 40 + dx, g - 128, 80, 128, fake ? 'rgba(160,220,255,0.12)' : '#7d8fc4', GOLD, 4, 30);
        if (fake) art(c, V, 'magician-bow', x + dx, g - 2, 0.6); else art(c, V, 'magician-show', x + dx, g - 6, 0.85);
        if (!fake) line(c, x - 26 + dx, g - 100, x - 8 + dx, g - 118, 'rgba(255,255,255,0.8)', 4);
      });
      const q = Ac.PLATE, tx = Ac.MIRRORS[d.plate], a = Math.atan2(g - 60 - q.y, tx - q.x);
      line(c, q.x - Math.sin(a) * 24, q.y + Math.cos(a) * 24, q.x + Math.sin(a) * 24, q.y - Math.cos(a) * 24, '#bfe9ff', 7);
      c.setLineDash && c.setLineDash([5, 7]); line(c, q.x, q.y, tx, g - 60, 'rgba(191,233,255,0.55)', 2); c.setLineDash && c.setLineDash([]);
    } else if (id === 'tank' && d.phase === 'tank') {
      const t = d.glass;
      box(c, t.x, t.y, t.w, t.h, 'rgba(90,170,230,0.3)', '#cfefff', 4, 8);
      disc(c, t.x + t.w / 2, t.y - 24, 20, CREAM, INK, 3);
      const a = -Math.PI / 2 + TAU * (1 - d.clock / 620);
      line(c, t.x + t.w / 2, t.y - 24, t.x + t.w / 2 + Math.cos(a) * 15, t.y - 24 + Math.sin(a) * 15, RED, 3);
    }
    c.restore();
  }

  function over(c, G, V) {
    const m = G.mg, b = m && boss(G);
    if (!b) return;
    const d = m.d, id = M().ACTS[m.act].id, Ac = A(), P2 = P(), p = G.player, t = m.t;
    c.save();
    if (id === 'hat' && !d.rolled) {
      tophat(c, b.x, g, 1.8, RED);
      glove(c, b.x - 40, g - 30 - Math.sin(t * 0.2) * 8, 1);
    } else if (id === 'portal') {
      if (d.top > 0) tophat(c, b.x, b.y - 60 - d.top * 1.6, 1, RED);
      for (const o of d.objs) {
        if (o.kind === 'coin') { disc(c, o.x, o.y, 17, GOLD, INK, 3); label(c, '★', o.x, o.y + 1, 14, '#a5761d'); }
        else if (o.kind === 'card') { c.save(); c.translate(o.x, o.y); c.rotate(t * 0.3); box(c, -9, -12, 18, 24, '#fff', INK, 2, 3); label(c, '♠', 0, 1, 12, INK); c.restore(); }
        else art(c, V, 'magician-normal', o.x, o.y + 16 - Math.abs(Math.sin(t * 0.25)) * 8, 0.42);
      }
      for (const h of d.heads) { box(c, h.x - 34, g - 92 + h.t, 68, 44, '#b98a52', INK, 4, 8); box(c, h.x - 7, g - 48 + h.t, 14, 24, '#6d4a35', INK, 3, 3); }
      if (d.stretch > 0) line(c, p.x, p.y - 20, p.x, p.y + 30, 'rgba(255,255,255,0.7)', 14);
    } else if (id === 'mirror') {
      for (const o of d.orbs) { disc(c, o.x, o.y, 13, o.back ? '#8be8a8' : '#c98bff', '#fff', 3); disc(c, o.x, o.y, 5, '#fff'); }
    } else if (id === 'gaze') {
      if (d.caught <= 0) {
        const side = -d.side, x = b.x + side * 54;
        for (let i = 3; i >= 0; i--) disc(c, x, g - 120, 20 + i * 9 + Math.sin(t * 0.25 + i) * 4, ['#fff6c8', '#ffd35a', 'rgba(255,140,60,0.6)', 'rgba(255,90,60,0.3)'][i]);
        label(c, '🔥', x, g - 120, 24);
        line(c, b.x + side * 20, b.y - 40, x, g - 108, '#fff', 4);
      } else label(c, '♪ 휘~', b.x + 34, b.y - 78, 15, '#cfd6ff');
      for (const o of d.birds) { disc(c, o.x, o.y, 11, '#ff8a3b', '#ffe45c', 3); line(c, o.x, o.y, o.x - o.vx * 4, o.y - o.vy * 4, 'rgba(255,150,60,0.7)', 6); }
      // 접히는 바닥
      box(c, 0, g, 640, 8, 'rgba(255,255,255,0.12)', null, 0, 0);
      box(c, 0, g, 640 * clamp(d.fold / 520, 0, 1), 8, d.fold > 380 ? RED : '#8a6ad6', null, 0, 0);
    } else if (id === 'tank') {
      for (const o of d.drops) disc(c, o.x, o.y, 8, '#7fd0ff', '#fff', 2);
      if (d.phase === 'flood') {
        c.fillStyle = 'rgba(70,150,230,0.35)'; c.fillRect(0, g - 42 + Math.sin(t * 0.08) * 6, 640, 90);
        for (const q of G.layout.plats) { disc(c, q[0] + q[2] / 2, q[1] + 8, 22, GOLD, INK, 3); box(c, q[0], q[1], q[2], 8, '#ffe9a0', INK, 2, 3); }
        if (d.flood < 70) { const fy = b.y - 70 - Math.abs(Math.sin(t * 0.3)) * 14; disc(c, b.x + 26, fy, 7, '#ff9d5c', INK, 2); line(c, b.x + 33, fy, b.x + 40, fy - 6, '#ff9d5c', 3); line(c, b.x + 33, fy, b.x + 40, fy + 6, '#ff9d5c', 3); disc(c, b.x + 23, fy - 2, 1.5, INK); }
      } else {
        const t0 = d.glass;
        c.fillStyle = 'rgba(70,150,230,0.4)'; c.fillRect(t0.x + 2, t0.y + t0.h * (1 - 0.3 - d.water * 0.6), t0.w - 4, t0.h * (0.3 + d.water * 0.6) - 2);
        c.fillStyle = 'rgba(70,150,230,0.25)'; c.fillRect(0, 346 - d.water * 26, 640, 14 + d.water * 26);
        for (let i = 0; i < d.hits; i++) line(c, t0.x + 20 + i * 26, t0.y + 8, t0.x + 40 + i * 20, t0.y + 70, '#fff', 2);
        if (d.found) { box(c, d.hinge.x - 9, d.hinge.y - 14, 18, 28, d.locked ? '#4b4b5e' : '#c9a15a', INK, 3, 3); label(c, d.locked ? '🔒' : '문', d.hinge.x, d.hinge.y + 1, 12, '#fff'); }
      }
    } else if (id === 'saw') {
      if (d.box > 0) {
        box(c, p.x - 30, g - 66, 60, 66, '#7a4a35', INK, 4, 6); line(c, p.x - 46, g - 33 - d.box * 0.6, p.x + 46, g - 33 - d.box * 0.6, '#dfe6f2', 5);
      } else {
        // 상반신: 왼쪽 상자 위의 몸과 망치
        const u = d.upper.x, face = d.face || 1;
        box(c, u - 20, g - 20, 40, 20, '#7a4a35', INK, 3, 4);
        disc(c, u, g - 44, 15, CREAM, INK, 3); disc(c, u - 5, g - 46, 2.2, INK); disc(c, u + 5, g - 46, 2.2, INK);
        box(c, u - 11, g - 32, 22, 14, '#5a4a9e', INK, 2.5, 5);
        const a = d.swing > 0 ? (14 - d.swing) / 14 * 2.2 - 0.6 : -0.9;
        const hx = u + face * Math.cos(a) * 42, hy = g - 30 + Math.sin(a) * 42;
        line(c, u, g - 30, hx, hy, '#6d4a35', 5); box(c, hx - 10, hy - 9, 20, 18, '#c3c8da', INK, 3, 4);
        label(c, '상반신 (마우스)', u, g - 70, 9, GOLD);
      }
      for (const o of d.blades) { disc(c, o.x, g - 14, 14, '#dfe6f2', INK, 3); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + t * 0.4; line(c, o.x, g - 14, o.x + Math.cos(a) * 19, g - 14 + Math.sin(a) * 19, '#dfe6f2', 2); } }
    } else if (id === 'magic') {
      for (const q of d.shots) { c.save(); c.translate(q.x, q.y); c.rotate(t * 0.2); box(c, -7, -9, 14, 18, '#fff', INK, 2, 2); c.restore(); }
      if (d.rect) {
        const r = d.rect;
        if (r.t > 0) { box(c, r.x, r.y, r.w, r.h, 'rgba(255,255,255,0.12)', '#fff', r.t < 20 ? 5 : 2.5, 2); }
        else box(c, r.x, r.y, r.w, r.h, '#fff', null, 0, 0);
      }
      tophat(c, b.x, b.y - 66 + (d.heavy > 0 ? 8 : 0), 0.7 + d.stars * 0.08, RED);
      for (let i = 0; i < d.stars; i++) label(c, '★', b.x - 30 + i * 12, b.y - 100 - (i % 2) * 7, 13, GOLD);
      if (d.heavy > 0) { disc(c, b.x, b.y - 92, P2.BRIM.r, null, (t >> 3) % 2 ? '#fff' : GOLD, 3); label(c, '챙을 클릭!', b.x, b.y - 128, 12, GOLD); }
    } else if (id === 'cape' && !m.cine) {
      if (m.state === 'fall') {
        const h = d.fall * 190;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(640, 0); c.lineTo(640, h); for (let i = 8; i >= 0; i--) c.quadraticCurveTo(i * 80 + 40, h + 26 + Math.sin(t * 0.1 + i) * 8, i * 80, h); c.closePath(); c.fillStyle = '#2a0f3a'; c.fill();
        tophat(c, P2.ENTRY, g, 1.1, '#c98bff', '↓');
      } else if (m.state === 'inside') {
        for (const q of G.layout.plats) box(c, q[0], q[1], q[2], 10, '#4a2b6b', GOLD, 2, 4);
        for (const h of d.holds) {
          if (h.done) continue;
          line(c, b.x, b.y - 30, h.x, h.y, '#8a6ad6', 5);
          glove(c, h.x, h.y, 1.3);
          if (h.seen > 0) disc(c, h.x, h.y, 20, null, GOLD, 3);
        }
        for (const o of d.drops) { box(c, o.x - 8, o.y - 8, 16, 16, ['#ff607c', '#55d8ff', GOLD][Math.abs(o.x | 0) % 3], INK, 2, 3); }
        if (d.pour > 0) for (let i = 0; i < 18; i++) disc(c, b.x + Math.sin(i * 9.1) * 70, b.y - 90 + (40 - d.pour) * 3 + i * 4, 5, [GOLD, '#55d8ff', '#ff607c'][i % 3]);
      } else {
        P2.EXITS.forEach((x, i) => tophat(c, x, g, 1.1, d.lit[i] ? (i === d.pair ? '#55d8ff' : '#77717f') : '#3b3350', d.lit[i] ? (i === d.pair ? '★' : '·') : '?'));
      }
    }
    c.restore();
  }

  // 손전등: 마우스 둘레만 밝게 남깁니다.
  function screen(c, G, V) {
    const m = G.mg, b = m && boss(G);
    if (!b) return;
    const d = m.d, id = M().ACTS[m.act].id, mouse = m.mouse, R = M().LIGHT;
    c.save();
    if (m.dark > 0.02) {
      for (const [r, k] of [[R + 16, 0.5], [R, 0.95]]) {
        c.beginPath(); c.rect(-10, -10, 660, 380); c.arc(mouse.x, mouse.y, r, 0, TAU, true);
        c.fillStyle = 'rgba(5,2,12,' + (m.dark * k * 0.85) + ')'; c.fill('evenodd');
      }
      disc(c, mouse.x, mouse.y, R, 'rgba(255,240,190,0.07)', 'rgba(255,240,190,0.45)', 2);
    }
    // 어둠 속에서 손전등에 걸린 것
    if (id === 'hat' && !d.rolled && Math.hypot(mouse.x - A().ASSIST.x, mouse.y - A().ASSIST.y) < 70) {
      art(c, V, 'magician-normal', 296, 348, 0.4); art(c, V, 'magician-normal', 344, 348, 0.4, 0, true);
      label(c, '끙차!', 320, 318, 12, GOLD);
    }
    if (id === 'cape' && m.cine) {
      const st = d.stage;
      tophat(c, st.x, g, 1.1, '#55d8ff'); box(c, st.x - 40, g - 8, 80, 10, '#2b2140', INK, 3, 4);
      if (m.cine.t > 130) {
        art(c, V, 'magician-down', b.x, g, 1.2);
        for (const side of [-10, 10]) { const x = b.x + side, y = g - 42; line(c, x - 4, y - 4, x + 4, y + 4, '#fff', 3); line(c, x - 4, y + 4, x + 4, y - 4, '#fff', 3); }
      }
    }
    c.restore();
  }

  function top(c, G, V) {
    const m = G.mg, b = m && boss(G);
    if (!b) return;
    const d = m.d;
    c.save();
    if (!m.cine) disc(c, m.mouse.x, m.mouse.y, 3.5, '#fff6c8', INK, 1.5);
    if (m.line && !(m.cine && m.cine.name === 'ending' && d.stage.stamp)) {
      c.font = 'bold 14px "Malgun Gothic", sans-serif';
      const w = Math.min(610, c.measureText(m.line.text).width + 36);
      box(c, 320 - w / 2, 66, w, 26, 'rgba(21,10,31,0.92)', GOLD, 1.5, 8);
      label(c, m.line.text, 320, 79, 14, m.line.color);
    }
    for (const o of m.bubbles) { c.font = 'bold 12px sans-serif'; const w = c.measureText(o.text).width + 16, x = clamp(o.x, w / 2 + 4, 636 - w / 2); box(c, x - w / 2, o.y - 11, w, 22, '#fff', INK, 2, 10); label(c, o.text, x, o.y + 1, 12, '#fff'); }
    if (m.hint && !m.cine) {
      c.font = 'bold 11px "Malgun Gothic", sans-serif';
      const w = Math.min(636, c.measureText(m.hint).width + 18);
      box(c, 320 - w / 2, 340, w, 18, 'rgba(10,8,28,0.82)', null, 0, 8);
      c.fillStyle = '#ffeeb8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m.hint, 320, 349.5);
    }
    if (m.cine && m.cine.name === 'ending' && d.stage.stamp) {
      const k = m.cine.t - d.stage.stamp, s = k < 8 ? 2.4 - k * 0.175 : 1;
      c.translate(320, 140); c.rotate(-0.15); c.scale(s, s);
      box(c, -110, -34, 220, 68, 'rgba(255,240,230,0.14)', '#ff3d52', 7, 10);
      label(c, '공 연  종 료', 0, 2, 30, '#ff3d52');
    }
    c.restore();
  }

  // ---------- 효과음 ----------
  let audioContext = null, bus = null, noiseBuffer = null;
  function setup(audio) {
    if (audioContext === audio && bus) return;
    audioContext = audio;
    bus = audio.createGain();
    bus.gain.value = 0.55;
    const comp = audio.createDynamicsCompressor();
    comp.threshold.value = -15; comp.ratio.value = 5;
    bus.connect(comp); comp.connect(audio.destination);
    noiseBuffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * 2), audio.sampleRate);
    const s = noiseBuffer.getChannelData(0);
    let seed = 246813;
    for (let i = 0; i < s.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; s[i] = seed / 2147483648 - 1; }
  }

  function sound(e, G, audio, muted) {
    if (!audio || muted) return;
    setup(audio);
    const t = audio.currentTime + 0.008, n = e.n || 0;
    function env(at, dur, vol, attack) {
      const gn = audio.createGain();
      gn.gain.setValueAtTime(0.0001, at);
      gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + (attack || 0.004));
      gn.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      gn.connect(bus);
      return gn;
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
    const notes = (seq, vol, type) => seq.forEach(([f, at, dur]) => tone(f, f, dur, vol, type || 'triangle', at, 0.008));

    switch (e.fx) {
      case 'squeak': for (let i = 0; i < 3; i++) tone(900, 1500, 0.08, 0.1, 'triangle', i * 0.11); break;
      case 'click': noise(5200, 0.04, 0.3); tone(820, 390, 0.05, 0.16, 'triangle'); break;
      case 'thud': drum(52, 0.45); noise(700, 0.2, 0.25, 0, 'lowpass'); break;
      case 'snap': noise(3600, 0.04, 0.45); tone(1900, 500, 0.05, 0.16, 'square'); break;
      case 'slide': noise(900, 0.45, 0.16, 0, 'bandpass', 4200); break;
      case 'flick': noise(2600, 0.09, 0.2, 0, 'bandpass', 5200); break;
      case 'pop': tone(240, 900, 0.09, 0.2); noise(1800, 0.05, 0.2); break;
      case 'clang': for (const k of [1, 1.52, 2.74]) tone(520 * k, 500 * k, 0.32, 0.2 / k); noise(3700, 0.05, 0.2); break;
      case 'clink': tone(1700, 1300, 0.07, 0.09); break;
      case 'stretch': tone(200, 1100, 0.2, 0.18, 'sawtooth'); noise(700, 0.15, 0.14, 0.05); break;
      case 'ting': tone(2350, 2350, 0.5, 0.13); tone(3520, 3520, 0.3, 0.05); break;
      case 'boom': drum(46, 0.55); noise(1600, 0.6, 0.45, 0, 'lowpass', 170); break;
      case 'scratch': noise(4200, 0.06, 0.07); noise(3600, 0.05, 0.06, 0.09); break;
      case 'whistle': tone(1200, 1900, 0.3, 0.1); tone(1900, 1500, 0.35, 0.09, 'sine', 0.34); break;
      case 'fire': noise(300, 0.4, 0.22, 0, 'bandpass', 1800); break;
      case 'water': noise(800, 0.9, 0.16, 0, 'lowpass', 1800); break;
      case 'lock': noise(2400, 0.06, 0.35); noise(1800, 0.08, 0.35, 0.1); tone(200, 120, 0.2, 0.2, 'square', 0.1); break;
      case 'splash': noise(1400, 0.8, 0.45, 0, 'lowpass', 300); drum(60, 0.4); noise(5200, 0.3, 0.2, 0.05); break;
      case 'drip': tone(1600, 800, 0.05, 0.07); break;
      case 'flop': for (let i = 0; i < 4; i++) { noise(1500, 0.04, 0.2, i * 0.13); tone(500, 200, 0.05, 0.1, 'triangle', i * 0.13); } break;
      case 'saw': for (let i = 0; i < 8; i++) noise(i % 2 ? 2000 : 3400, 0.08, 0.2, i * 0.075); break;
      case 'squash': tone(400, 60, 0.3, 0.35, 'triangle'); noise(500, 0.25, 0.3, 0, 'lowpass'); break;
      case 'vanish': tone(1400, 60, 0.5, 0.2, 'sine'); noise(6000, 0.3, 0.15, 0, 'highpass'); break;
      case 'steal': tone(660 * Math.pow(1.12, n), 660 * Math.pow(1.12, n), 0.3, 0.14, 'triangle'); break;
      case 'creak': tone(130, 260, 0.6, 0.12, 'sawtooth', 0, 0.2); noise(700, 0.5, 0.1); break;
      case 'draw': tone(300, 900, 0.8, 0.07, 'sine', 0, 0.3); break;
      case 'rain': for (let i = 0; i < 10; i++) drum(90 + (i % 4) * 30, 0.2, i * 0.045); notes([[1047, 0.05, 0.08], [1568, 0.2, 0.3]], 0.1); break;
      case 'inhale': noise(200, 1.1, 0.3, 0, 'bandpass', 2600); tone(60, 220, 1.1, 0.14, 'sine', 0, 0.8); break;
      case 'crush': drum(40, 0.6); noise(2200, 0.3, 0.45); noise(500, 0.5, 0.4, 0.02, 'lowpass'); break;
      case 'stamp': drum(73, 0.55); noise(1300, 0.24, 0.33, 0, 'lowpass'); break;
    }
  }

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
