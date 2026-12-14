/* 와일즈 보스전의 그림: 의뢰서, 대검, 덫·섬광구슬·뚱발이, 날씨, 마지막 장면과 효과음. 그림은 G.wx를 읽기만 합니다. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const INK = '#24123c', GOLD = '#ffd35a', RED = '#e24b5f', CREAM = '#fff1d6';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const node = typeof module !== 'undefined' && typeof require === 'function';
  const A = () => node ? require('./wilds-acts.js') : root.WILDS_ACTS;
  const P = () => node ? require('./wilds-p2.js') : root.WILDS_P2;
  const W0 = () => node ? require('./wilds.js') : root.WILDS;
  const find = (G) => G.foes.find((f) => f.kind === 'wilds' && f.hp > 0);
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
  function art(c, V, name, x, y, s, flip) {
    const im = V.img('foes/' + name);
    if (!V.ready(im)) return;
    const w = im.width * s, h = im.height * s;
    c.save(); c.translate(x, y); if (flip) c.scale(-1, 1); c.drawImage(im, -w / 2, -h + 2, w, h); c.restore();
  }
  // 대검: (x,y)가 손잡이, a가 방향, len이 길이
  function sword(c, x, y, a, len, glow, cracked, broken) {
    c.save(); c.translate(x, y); c.rotate(a);
    box(c, -18, -4, 24, 8, '#6d4a35', INK, 2.5, 3);
    box(c, 4, -13, 9, 26, GOLD, INK, 2.5, 3);
    if (!broken) {
      c.beginPath(); c.moveTo(13, -12); c.lineTo(len - 14, -12); c.lineTo(len, 0); c.lineTo(len - 14, 12); c.lineTo(13, 12); c.closePath();
      c.fillStyle = '#c3c8da'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
      if (glow > 0) { c.fillStyle = 'rgba(255,255,255,0.95)'; c.fillRect(13, -6, (len - 22) * clamp(glow, 0, 1), 12); }
      if (cracked) { line(c, len * 0.4, -11, len * 0.52, 2, RED, 2); line(c, len * 0.52, 2, len * 0.46, 11, RED, 2); }
    }
    c.restore();
  }
  function poster(c, V, x, y, s, zeros) {
    c.save(); c.translate(x, y); c.scale(s, s);
    box(c, -74, -92, 148, 184, '#f0dcae', '#6d4a35', 4, 6);
    label(c, '의 뢰 서', 0, -74, 17, '#7a2a1c');
    box(c, -46, -56, 92, 66, '#d9c08c', INK, 2, 4);
    label(c, '라그', 0, -22, 22, '#fff');
    label(c, '위험도 ★★★★★', 0, 28, 12, GOLD);
    label(c, zeros ? '보수 50,000,000원' : '보수 50,000원', 0, 52, 13, '#fff');
    label(c, '(별 하나는 추랑이 펜)', 0, 74, 9, '#cfd6ff');
    c.restore();
  }

  function camera(c, G) {
    const m = G.wx;
    if (!m || !(m.zoom > 1.001)) return;
    c.translate(m.zx, m.zy); c.scale(m.zoom, m.zoom); c.translate(-m.zx, -m.zy);
  }

  function under(c, G, V) {
    const m = G.wx, b = m && find(G);
    if (!b) return;
    const d = m.d, id = W0().ACTS[m.act].id, t = m.t;
    c.save();
    if (m.cine && m.cine.name === 'weather' && d.clouds) { c.fillStyle = 'rgba(25,25,55,0.6)'; c.fillRect(0, 0, 640, 360); }
    if (id === 'storm' || id === 'final') {
      c.fillStyle = 'rgba(30,28,64,0.4)'; c.fillRect(0, 0, 640, 360);
      for (let i = 0; i < 7; i++) disc(c, (i * 110 + t * 0.6) % 720 - 40, 36 + (i % 3) * 8, 44, '#3b3a60');
    }
    if (id === 'trap' && d.trap) { box(c, d.trap.x - 24, g - 6, 48, 8, '#7a5a3a', INK, 2.5, 3); for (let i = -2; i <= 2; i++) line(c, d.trap.x + i * 9, g - 6, d.trap.x + i * 9, g - 14, '#c3c8da', 3); label(c, '밟지 마시오', d.trap.x, g - 30, 10, CREAM); }
    if (id === 'meat') {
      const q = d.grill;
      box(c, q.x, g - 14, q.w, 14, '#4a4a5c', INK, 3, 4);
      line(c, q.x - 4, g - 34, q.x + q.w + 4, g - 34, '#6d4a35', 5);
      const burnt = m.state === 'sad';
      disc(c, q.x + q.w / 2, g - 34, 14, burnt ? '#1d1612' : d.gauge > 0.8 ? '#c4722f' : '#e08a7a', INK, 3);
      for (let i = 0; i < 4; i++) disc(c, q.x + 8 + i * 10, g - 16 - (t * 0.6 + i * 5) % 10, 3, '#ff8a3b');
    }
    if (id === 'quest' && d.poster) poster(c, V, 320, 150, Math.min(1, m.st / 10), false);
    c.restore();
  }

  function over(c, G, V) {
    const m = G.wx, b = m && find(G);
    if (!b) return;
    const d = m.d, id = W0().ACTS[m.act].id, Ac = A(), p = G.player, t = m.t, dir = b.dir || -1;
    const hand = { x: b.x + dir * 14, y: b.y - 34 };
    const up = -Math.PI / 2, fwd = dir > 0 ? 0 : Math.PI, back = up - dir * 0.9;
    const cracked = (m.wound.sword || 0) >= 3, broken = !!m.broken.sword;
    c.save();
    // 대검: 추랑이 자세에 맞춰
    if (!b.forceHide && !m.cine) {
      if (id === 'quest') { if (d.blade) sword(c, hand.x, hand.y, d.fall ? fwd + dir * 0.25 : up, 34 + d.blade * 34); }
      else if (id === 'charge' && m.state === 'stuck') { const q = d.tip; sword(c, hand.x, hand.y, Math.atan2(q.y - hand.y, q.x - hand.x), Math.hypot(q.x - hand.x, q.y - hand.y), 0, cracked, broken); }
      else if (id === 'clash' && d.fly) { c.save(); c.translate(320 + Math.sin(t * 0.2) * 40, 80); c.rotate(t * 0.6); if (d.drop) box(c, -12, -4, 24, 8, '#6d4a35', INK, 2.5, 3); else sword(c, 0, 0, 0, 110, 0, cracked, broken); c.restore(); }
      else if (b.forcePose === 'grill' || id === 'trap' && (m.state === 'hang' || m.state === 'rest')) { /* 대검을 내려놓음 */ }
      else {
        const big = id === 'storm' || id === 'final', len = big ? 170 : 118;
        const a = b.forcePose === 'windup' ? back : b.forcePose === 'swing' || b.forcePose === 'lunge' ? fwd + dir * 0.18 : b.forcePose === 'cheer' ? up : up - dir * 0.5;
        sword(c, hand.x, hand.y, a, len, id === 'clash' ? d.light : d.charged > 0 || d.raise > 0 ? 1 : 0, cracked, broken);
      }
    }
    if (id === 'charge' && m.state === 'charge') for (let i = 0; i < Math.min(3, d.slash.t / 30 | 0); i++) label(c, '!', b.x - 14 + i * 14, b.y - 112, 24, RED);
    if (id === 'focus') {
      if (d.mark && m.state === 'aim') {
        const hard = m.st > 60;
        line(c, b.x, b.y - 48, d.mark.x, d.mark.y, hard ? RED : 'rgba(226,75,95,0.45)', hard ? 3 : 1.5);
        disc(c, d.mark.x, d.mark.y, 14, null, RED, 3); line(c, d.mark.x - 20, d.mark.y, d.mark.x + 20, d.mark.y, RED, 2); line(c, d.mark.x, d.mark.y - 20, d.mark.x, d.mark.y + 20, RED, 2);
      }
      if (d.mark && m.state !== 'aim') { c.globalAlpha = 0.45; disc(c, d.mark.x, d.mark.y, 16, '#cfd6ff'); label(c, '✖', d.mark.x, d.mark.y, 16, RED); c.globalAlpha = 1; }
    }
    if (id === 'clash' && m.state === 'rise') {
      const w = Ac.WINDOW;
      box(c, b.x - 50, b.y - 124, 100, 10, '#20183a', CREAM, 2, 4);
      box(c, b.x - 50 + w[0] / 110 * 100, b.y - 124, (w[1] - w[0]) / 110 * 100, 10, 'rgba(139,232,168,0.8)', null, 0, 2);
      line(c, b.x - 50 + clamp(d.light * Ac.PEAK / 110, 0, 1) * 100, b.y - 127, b.x - 50 + clamp(d.light * Ac.PEAK / 110, 0, 1) * 100, b.y - 111, '#fff', 4);
    }
    const orb = d.orb;
    if (orb) { const blink = (orb.t > 20 && orb.t < 30) || orb.t > 44; disc(c, orb.x, orb.y, 12, blink && (t >> 2) % 2 ? '#fff' : GOLD, INK, 3); label(c, '✦', orb.x, orb.y, 12, '#fff'); }
    if (id === 'trap' && m.state === 'hang' && !d.fell) line(c, d.trap.x, g - 130, b.x, b.y - 60, '#c9a15a', 4);
    if (id === 'meat' && d.mount) {
      const x = d.mount.x;
      disc(c, x, g - 24, 28, '#d9c3a5', INK, 3);
      for (const s of [-14, 14]) box(c, x + s - 5, g - 8, 10, 10, '#b89a78', INK, 2.5, 3);
      const front = Math.sign(d.mount.v) || 1;
      disc(c, x + front * 20, g - 32, 3, INK); disc(c, x + front * 8, g - 34, 3, INK);
      if (m.state === 'ride') label(c, '위에서 내려찍어 올라타기', x, g - 128, 10, GOLD);
    }
    if (id === 'storm' || id === 'final') {
      if (d.arc) { line(c, b.x, g - 18, d.arc.x, g - 18, 'rgba(255,255,255,0.35)', 16); disc(c, d.arc.x, g - 18, 18, 'rgba(255,240,180,0.85)', '#fff', 3); }
      if (d.raise > 0) { const q = { x: b.x + dir * 12, y: b.y - 170 }; disc(c, q.x, q.y, 24, null, (t >> 3) % 2 ? '#fff' : GOLD, 3); label(c, '클릭!', q.x, q.y - 32, 13, GOLD); for (let i = 0; i < 3; i++) line(c, q.x + (i - 1) * 24, 20, q.x + Math.sin(t + i) * 8, q.y - 26, '#fff6a8', 2); }
      if (d.zap) { box(c, d.zap.x - 30, g - 6, 60, 6, 'rgba(255,246,168,0.9)', null, 0, 2); if (d.zap.t < 8) line(c, d.zap.x, 0, d.zap.x, g, '#fff6a8', 6); }
      if (id === 'final' && m.state === 'clash' && !m.cine) {
        sword(c, b.x - 14, b.y - 36, Math.PI + 0.25, 74, 0, true, broken);
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + t * 0.3; line(c, 318, g - 56, 318 + Math.cos(a) * 28, g - 56 + Math.sin(a) * 28, GOLD, 3); }
      }
    }
    if (id === 'quest' && d.blade) label(c, ['', '철컥', '철컥', '철커덕!'][Math.min(3, d.blade)], b.x, b.y - 130, 18, CREAM);
    c.restore();
  }

  function screen(c, G, V) {
    const m = G.wx, b = m && find(G);
    if (!b) return;
    const d = m.d, id = W0().ACTS[m.act].id, t = m.t;
    c.save();
    if (id === 'storm') {
      const w = P().WEATHER[d.weather].id;
      if (w === 'rain') for (let i = 0; i < 80; i++) { const x = (i * 83 + t * 7) % 700 - 30, y = (i * 47 + t * 13) % 360; line(c, x, y, x - 5, y + 14, 'rgba(170,200,255,0.55)', 1.5); }
      if (w === 'sand') {
        c.fillStyle = 'rgba(166,128,74,0.9)'; c.fillRect(0, 0, 640, 360);
        for (const s of [-7, 7]) disc(c, b.x + s, b.y - 40, 3.5, INK);
        disc(c, b.x + (b.dir || -1) * 100, b.y - 40, 6, '#ff8a3b', '#ffe45c', 3);
        const p = G.player; disc(c, p.x, p.y - 24, 20, 'rgba(255,255,255,0.35)'); label(c, '라그', p.x, p.y - 24, 11, '#fff');
      }
      if (d.flashT > 0) { c.fillStyle = 'rgba(255,255,240,' + d.flashT / 26 + ')'; c.fillRect(0, 0, 640, 360); }
    }
    if (m.confuse > 80) { c.fillStyle = 'rgba(255,255,255,' + (m.confuse - 80) / 24 + ')'; c.fillRect(0, 0, 640, 360); }
    if (m.focus && !m.cine) { c.fillStyle = 'rgba(30,60,140,0.18)'; c.fillRect(0, 0, 640, 360); }
    if (m.cine && m.cine.name === 'ending') {
      const k = m.cine.t, st = d.stage;
      c.fillStyle = 'rgba(8,4,18,' + clamp(k / 80, 0, 0.55) + ')'; c.fillRect(0, 0, 640, 360);
      art(c, V, k >= 250 ? 'wilds-dead' : k >= 150 ? 'wilds-down' : 'wilds-hurt', b.x, g, 1.4);
      if (st.shards) for (let i = 0; i < 14; i++) { const q = k - 90, x = 320 + (i - 7) * q * 0.9, y = Math.min(g - 6, g - 70 - q * (3 + (i % 4)) + q * q * 0.09); c.save(); c.translate(x, y); c.rotate(q * 0.2 + i); box(c, -9, -4, 18, 8, '#c3c8da', INK, 2, 1); c.restore(); }
      if (st.hit) { const q = k - 150; if (q < 70) label(c, '9999', 372, 330 - Math.min(q, 30), 46, GOLD); disc(c, b.x + 30 + Math.min(q, 130), g - 12, 13, '#8d8f9e', INK, 3); }
      if (k >= 250) for (const s of [-10, 10]) { const x = b.x + s, y = g - 46; line(c, x - 4, y - 4, x + 4, y + 4, '#fff', 3); line(c, x - 4, y + 4, x + 4, y - 4, '#fff', 3); }
      if (k >= 390) poster(c, V, 190, Math.min(150, (k - 390) * 5 - 100), 0.9, true);
    }
    c.restore();
  }

  function top(c, G, V) {
    const m = G.wx, b = m && find(G);
    if (!b) return;
    const d = m.d, id = W0().ACTS[m.act].id, names = W0().PARTS;
    c.save();
    if (!m.cine) {
      if (id !== 'quest') {
        // 부위 표시와 조준
        let i = 0;
        for (const k of Object.keys(names)) {
          const n = m.wound[k] || 0, broke = m.broken[k];
          box(c, 438 + i * 49, 56, 46, 18, broke ? '#5a2434' : n >= 3 ? '#8a4a1c' : 'rgba(20,16,40,0.8)', broke ? RED : n >= 3 ? GOLD : '#6c668a', 1.5, 4);
          label(c, broke ? '파괴' : names[k].slice(0, 2) + (n >= 3 ? '!' : ''), 461 + i * 49, 65, 10, '#fff'); i++;
        }
        const q = m.part;
        if (q && !m.broken[q.name]) { disc(c, q.x, q.y, q.r, null, (m.wound[q.name] || 0) >= 3 ? RED : 'rgba(255,255,255,0.7)', (m.wound[q.name] || 0) >= 3 ? 3 : 1.5); if ((m.wound[q.name] || 0) >= 3) label(c, '상처! 우클릭 조준', q.x, q.y - q.r - 10, 10, GOLD); }
      }
      if (m.focus) { disc(c, m.mouse.x, m.mouse.y, 18, null, '#9ff3ff', 2); line(c, m.mouse.x - 26, m.mouse.y, m.mouse.x + 26, m.mouse.y, '#9ff3ff', 1.5); line(c, m.mouse.x, m.mouse.y - 26, m.mouse.x, m.mouse.y + 26, '#9ff3ff', 1.5); }
      else if (id !== 'quest') disc(c, m.mouse.x, m.mouse.y, 3.5, '#fff', INK, 1.5);
      if (id === 'meat' && m.state === 'grill') {
        const names2 = ['설익음', '적당함', '완벽함', '숯덩이'], k = clamp(d.gauge, 0, 0.99);
        for (let i = 0; i < 4; i++) box(c, 220 + i * 50, 60, 48, 12, k * 4 >= i ? ['#e08a7a', GOLD, '#8be8a8', '#3a302a'][i] : '#2c3158', '#fff', 1.5, 3);
        label(c, names2[Math.floor(k * 4)], 320, 86, 12, CREAM);
      }
      if (id === 'final' && m.state === 'clash') {
        const n = P().NEED;
        for (const [y, v, name] of [[92, d.mouse, '마우스 클릭'], [116, d.keys, 'Z 키']]) { box(c, 220, y, 200, 14, '#20183a', CREAM, 2, 5); box(c, 222, y + 2, Math.max(1, 196 * v / n), 10, v >= n ? '#8be8a8' : GOLD, null, 0, 4); label(c, name, 214, y + 7, 11, '#fff', 'right'); }
        label(c, '둘 다 연타!', 320, 144, 18, (m.t >> 3) % 2 ? GOLD : '#fff');
      }
    }
    if (m.line && !(m.cine && m.cine.name === 'ending' && d.stage.stamp)) {
      c.font = 'bold 14px "Malgun Gothic", sans-serif';
      const w = Math.min(610, c.measureText(m.line.text).width + 36), y = id === 'final' || id === 'meat' ? 44 : 96;
      box(c, 320 - w / 2, y - 13, w, 26, 'rgba(21,10,31,0.92)', GOLD, 1.5, 8);
      label(c, m.line.text, 320, y, 14, m.line.color);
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
      c.translate(200, 160); c.rotate(-0.16); c.scale(s, s);
      box(c, -100, -32, 200, 64, 'rgba(255,240,230,0.14)', '#ff3d52', 7, 10);
      label(c, '토 벌  완 료', 0, 2, 28, '#ff3d52');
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
    let seed = 975311;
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
    const metal = (freq, vol) => { for (const k of [1, 1.52, 2.74]) tone(freq * k, freq * k * 0.96, 0.34, vol / k); };

    switch (e.fx) {
      case 'stamp': drum(73, 0.55); noise(1300, 0.24, 0.33, 0, 'lowpass'); break;
      case 'sizzle': noise(6200, 0.8, 0.12, 0, 'highpass'); for (let i = 0; i < 6; i++) noise(2400 + i * 300, 0.03, 0.1, i * 0.11); break;
      case 'unfold': noise(2400, 0.07, 0.35); metal(220, 0.2); break;
      case 'thud': drum(52, 0.45); noise(700, 0.2, 0.25, 0, 'lowpass'); break;
      case 'charge': tone(150 + n * 90, 230 + n * 110, 0.3, 0.13, 'sawtooth', 0, 0.12); break;
      case 'slam': drum(44, 0.6); noise(900, 0.5, 0.45, 0, 'lowpass', 160); break;
      case 'clang': metal(480, 0.22); noise(3700, 0.05, 0.2); break;
      case 'hit': drum(96, 0.3); noise(2200, 0.06, 0.3); break;
      case 'wound': tone(900, 450, 0.2, 0.2, 'square'); noise(4200, 0.12, 0.2, 0.03); break;
      case 'break': noise(5200, 0.5, 0.4, 0, 'highpass'); metal(300, 0.25); drum(50, 0.5); for (let i = 0; i < 8; i++) tone(2600 + i * 320, 2000, 0.1, 0.06, 'triangle', 0.03 + i * 0.03); break;
      case 'next': tone(392, 392, 0.12, 0.12, 'triangle'); tone(587, 587, 0.25, 0.12, 'triangle', 0.12); break;
      case 'lock': noise(2400, 0.05, 0.3); tone(1568, 1568, 0.09, 0.1, 'square', 0.06); break;
      case 'whoosh': noise(420, 0.3, 0.26, 0, 'bandpass', 3000); break;
      case 'crash': noise(1200, 0.4, 0.45); drum(58, 0.45); break;
      case 'parry': metal(880, 0.3); tone(2640, 2640, 0.6, 0.14); noise(5000, 0.07, 0.35); drum(60, 0.4); break;
      case 'tock': tone(420, 200, 0.1, 0.3, 'triangle'); break;
      case 'throw': noise(1100, 0.16, 0.2, 0, 'bandpass', 3800); break;
      case 'beep': tone(1760, 1760, 0.08, 0.13, 'square'); break;
      case 'flash': tone(3000, 500, 0.4, 0.2); noise(6000, 0.4, 0.3, 0, 'highpass'); break;
      case 'snap': noise(3200, 0.05, 0.45); metal(260, 0.2); break;
      case 'horn': tone(196, 190, 0.6, 0.15, 'sawtooth', 0, 0.06); tone(294, 288, 0.6, 0.1, 'sawtooth', 0, 0.06); for (let i = 0; i < 6; i++) drum(60, 0.2, 0.3 + i * 0.09); break;
      case 'grab': noise(2600, 0.05, 0.35); tone(500, 760, 0.07, 0.12, 'triangle'); break;
      case 'thunder': noise(3000, 0.12, 0.5); noise(700, 1.3, 0.45, 0.06, 'lowpass', 90); drum(38, 0.5); break;
      case 'gulp': for (let i = 0; i < 3; i++) tone(320, 160, 0.12, 0.18, 'sine', i * 0.2); break;
      case 'drum': for (let i = 0; i < 8; i++) drum(64, 0.3 + i * 0.03, i * 0.09); break;
    }
  }

  const view = { under, over, screen, top, camera, sound };
  if (typeof module !== 'undefined') module.exports = view;
  else root.WILDS_VIEW = view;
})(this);
