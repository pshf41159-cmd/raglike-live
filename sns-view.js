/* SNS 보스전의 그림과 효과음. 그림은 규칙의 상태(G.sx)를 읽기만 합니다. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const INK = '#24152e', GOLD = '#ffda52', PINK = '#ff5d8f', CREAM = '#fff8ec';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const node = typeof module !== 'undefined' && typeof require === 'function';
  const A = () => node ? require('./sns-moves.js') : root.SNS_MOVES;
  const P = () => node ? require('./sns-live.js') : root.SNS_LIVE;
  const list = () => (node ? require('./sns.js') : root.SNS).ACTS;
  const ground = () => root.DATA ? root.DATA.GROUND : 312;
  const find = (G) => G.foes.find((f) => f.kind === 'sns' && f.hp > 0);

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
  function heartShape(c, x, y, r, fill) {
    c.beginPath();
    c.moveTo(x, y + r * 0.9);
    c.bezierCurveTo(x - r * 1.5, y, x - r * 0.9, y - r * 1.1, x, y - r * 0.35);
    c.bezierCurveTo(x + r * 0.9, y - r * 1.1, x + r * 1.5, y, x, y + r * 0.9);
    c.fillStyle = fill; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
  }
  // ---------- 그림 조각 ----------
  const pic = (V, name) => { const im = V.img('foes/sn2-' + name); return V.ready(im) ? im : null; };
  // 바닥 가운데를 기준으로 그립니다. flip은 좌우 뒤집기.
  function put(c, V, name, x, y, o) {
    const im = pic(V, name);
    if (!im) return;
    const q = o || {}, w = q.w || im.width * (q.s || 1), h = q.h || im.height * (q.s || 1);
    c.save(); c.translate(x, y); c.rotate(q.rot || 0); if (q.flip) c.scale(-1, 1);
    if (q.alpha !== undefined) c.globalAlpha = q.alpha;
    c.drawImage(im, -w / 2, -h, w, h); c.restore();
  }
  const shadow = (c, x, r, a) => { c.beginPath(); c.ellipse(x, ground() - 1, r, 5, 0, 0, TAU); c.fillStyle = 'rgba(14,6,26,' + (a === undefined ? 0.35 : a) + ')'; c.fill(); };

  // 게시물 한 장: 두꺼운 종이, 사진, 좋아요 줄
  function card(c, V, x, y, n, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0);
    c.fillStyle = 'rgba(20,8,36,0.35)'; c.fillRect(-18, -32, 40, 35);
    box(c, -20, -34, 40, 34, CREAM, INK, 2, 3);
    const im = pic(V, 'photo' + (1 + (n % 4)));
    if (im) c.drawImage(im, -16, -31, 32, 22);
    heartShape(c, -12, -5, 3, PINK);
    line(c, -5, -6, 12, -6, '#b7aecb', 2);
    c.restore();
  }
  // 남은 시간: 테두리를 한 바퀴 도는 빨간 불
  function ring(c, x, y, w, h, q, t) {
    const pts = [[x, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h], [x - w / 2, y], [x, y]];
    let left = q * 2 * (w + h);
    c.save(); c.lineCap = 'round';
    c.strokeStyle = q > 0.7 && t % 12 < 6 ? '#fff2a8' : '#ff3552'; c.lineWidth = 3.5;
    c.beginPath(); c.moveTo(x, y);
    for (let i = 1; i < pts.length && left > 0; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay), k = Math.min(1, left / len);
      c.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k);
      left -= len;
    }
    c.stroke(); c.restore();
  }
  function stack(c, V, s, t) {
    const g = ground(), n = s.n;
    shadow(c, s.x, 24);
    for (let i = 0; i < n; i++) card(c, V, s.x + ((i * 7 + s.id * 3) % 7) - 3, g - i * 9, s.id + i, (((i * 5 + s.id) % 5) - 2) * 0.045);
    const top = g - 34 - (n - 1) * 9;
    ring(c, s.x, top - 3, 48, g - top + 4, 1 - s.t / 420, t);
    label(c, n + '장 · ' + Math.ceil(s.t / 60), s.x, top - 13, 11, s.t < 120 ? '#ff6b7d' : n >= 3 ? GOLD : '#fff');
  }

  const POSES = { idle: 'idle', type: 'type', cover: 'cover', hit: 'hit', walk: 'walk', dizzy: 'dizzy', bucket: 'bucket', bucketidle: 'bucket', buckethead: 'buckethead', coffee: 'coffee', sip: 'coffee', cupko: 'cupko', second: 'second', dual: 'dual', face: 'face', wall: 'wall', rush: 'rush', broken: 'broken', dead: 'dead' };
  function churang(c, V, m, b, p) {
    const g = ground(), name = POSES[m.pose] || 'idle';
    const flip = m.pose === 'walk' ? b.dir > 0 : p.x > b.x;     // 그림은 왼쪽을 봅니다.
    let dx = 0, dy = 0;
    if (m.pose === 'walk') dy = -Math.abs(Math.sin(m.t * 0.2)) * 3;
    else if (m.pose === 'bucket' || m.pose === 'bucketidle') dx = Math.sin(m.t * 0.9) * 1.2;
    else if (m.pose === 'type' || m.pose === 'dual') dy = -(m.t % 10 < 5 ? 1 : 0);
    if (b.flash > 0) dx += b.flash % 2 ? 4 : -4;
    shadow(c, b.x, 30);
    put(c, V, name, b.x + dx, g + dy + (name === 'dizzy' || name === 'cupko' ? 3 : 0), { flip });
    if (m.guard === false && m.pose === 'sip') { label(c, '지금!', b.x, g - 96, 14, GOLD); put(c, V, 'phone', b.x + (flip ? -38 : 38), g, { s: 0.8, rot: 1.3 }); }
    if (m.stun > 0) {
      for (let i = 0; i < 3; i++) {   // 기절: 알림 아이콘이 빙글빙글
        const a = m.t * 0.12 + i * TAU / 3, x = b.x + Math.cos(a) * 30, y = g - 86 + Math.sin(a) * 8;
        box(c, x - 8, y - 8, 16, 16, ['#ff5d8f', '#6a8bff', '#ffc53d'][i], INK, 1.5, 4);
        heartShape(c, x, y, 4, '#fff');
      }
    }
  }

  function girl(c, V, q, p) {
    const g = ground();
    if (q.warn > 0) {
      const x = q.dir > 0 ? 24 : 616;
      if (q.warn % 10 < 6) { label(c, q.dir > 0 ? '▶' : '◀', x, g - 30, 22, '#ff6b7d'); label(c, q.low ? '낮게!' : '높게!', x, g - 56, 12, GOLD); }
      return;
    }
    const near = Math.abs(q.x - p.x) < 130;
    const name = near ? (q.low ? 'girllow' : 'girlhigh') : (Math.floor(q.t / 8) % 2 ? 'girl1' : 'girl2');
    shadow(c, q.x, 22);
    put(c, V, name, q.x, g + 1, { flip: q.dir > 0 });
  }

  // 지금 진행 중인 공격들. 1·2페이즈가 같은 조각을 씁니다.
  function hazards(c, G, V, m, b) {
    const d = m.d, g = ground(), t = m.t, p = G.player, Mv = A();
    if (ACT(m).id === 'fine') for (const x of Mv.SOCKETS) put(c, V, 'strip', x, g + 3, { w: 34, h: 24 });
    if (d.snap) {
      const q = d.snap.t / Mv.SNAP_WARN, r = 46 - q * 22, x = d.snap.x;
      shadow(c, x, 10 + q * 14, 0.5);
      for (const sx of [-1, 1]) for (const sy of [0, 1]) {
        const cx = x + sx * r, cy = g - 6 - sy * r * 1.4;
        line(c, cx, cy, cx - sx * 10, cy, GOLD, 2.5); line(c, cx, cy, cx, cy + (sy ? 10 : -10), GOLD, 2.5);
      }
    }
    if (d.water) {
      const w = d.water;
      if (w.t >= 20 && w.t < 40) put(c, V, 'drop', p.x, 40 + (w.t - 20) * 9);
      if (w.x !== null) {
        if (w.t < 82) { c.fillStyle = 'rgba(90,190,255,' + (0.14 + (t % 10 < 5 ? 0.08 : 0)) + ')'; c.fillRect(w.x - 44, 0, 88, g); shadow(c, w.x, 44, 0.5); put(c, V, 'drop', w.x, 40 + (w.t - 52) * 8); }
        else put(c, V, 'pour', w.x, g + 6, { w: 100, h: g + 6 });
      }
    }
    for (const q of d.cubes || []) put(c, V, 'ice', q.x, g + 2, { rot: q.x * 0.02 });
    if (d.fire) {
      const f = d.fire;
      f.list.forEach((x, i) => {
        const spark = 10 + i * 34, up = spark + 56, out = up + 34;
        if (ACT(m).id !== 'fine') put(c, V, 'strip', x, g + 3, { w: 34, h: 24 });
        if (f.t >= spark && f.t < up) {
          c.fillStyle = 'rgba(255,90,60,' + (0.08 + 0.12 * (f.t - spark) / 56) + ')'; c.fillRect(x - 25, 0, 50, g);
          label(c, String(i + 1), x, g - 46, 16, f.t % 8 < 4 ? GOLD : '#ff8b5c');
          for (let k = 0; k < 4; k++) line(c, x, g - 10, x + Math.cos(t * 1.7 + k * 1.6) * 18, g - 14 - Math.abs(Math.sin(t * 2.3 + k)) * 16, '#ffe45c', 2);
        } else if (f.t >= up && f.t < out) put(c, V, 'flame', x, g + 8, { w: 64 + Math.sin(t) * 6, h: g - 4 + Math.sin(t * 0.7) * 10 });
        else if (f.t >= out) put(c, V, 'scorch', x, g + 6);
      });
    }
    if (d.line) {
      const q = d.line, live = q.t >= 80, hx = q.x, hy = g - (live ? 40 : 30);
      line(c, b.x, g - 44, hx, hy, '#f1e6d0', 1.5);
      shadow(c, q.x, 18);
      for (let i = 0; i < Math.min(5, q.sheets); i++) card(c, V, q.x - q.dir * (26 + i * 12), g, i, -q.dir * 0.3);
      put(c, V, live ? 'hooked' : 'phone', q.x, g + 2, { rot: live ? q.dir * 0.25 : 0 });
      if (!live) label(c, q.t < 74 ? '▶ 라그 어제 몰래 방송 켬' : '…', q.x, g - 58, 11, '#fff');
      else if (Math.abs(q.x - p.x) < 130) label(c, '쳐!', q.x, g - 58, 13, GOLD);
    }
    if (d.girl) girl(c, V, d.girl, p);
  }
  const ACT = (m) => list()[m.act];

  // 마지막 더미
  function pile(c, V, x, t) {
    const g = ground();
    shadow(c, x, 52, 0.5);
    for (let i = 0; i < 46; i++) {
      const row = Math.floor(i / 6), k = i % 6;
      card(c, V, x - 30 + k * 12 + ((i * 13) % 9) - 4, g - row * 17 + ((i * 7) % 5), i, (((i * 11) % 9) - 4) * 0.07);
    }
  }

  // 처음 나오는 동작이 한순간 비지 않게 미리 불러 둡니다.
  const ALL = 'idle type cover hit walk dizzy bucket buckethead coffee cupko second dual face wall rush broken dead girl1 girl2 girllow girlhigh table cup strip phone cracked hooked ice pour drop flame scorch mint pizza bread mintpop pizzapop breadpop photo1 photo2 photo3 photo4'.split(' ');
  let warmed = false;
  function under(c, G, V) {
    const m = G.sx, b = m && find(G);
    if (!b) return;
    if (!warmed) { warmed = true; for (const n of ALL) V.img('foes/sn2-' + n); }
    const d = m.d, id = ACT(m).id, g = ground(), t = m.t, p = G.player;
    c.save();
    if (id === 'fine' && !m.cine) { put(c, V, 'table', b.x + 46, g + 2); if (m.pose !== 'sip' && m.pose !== 'coffee') put(c, V, 'cup', b.x + 46, g - 38); }
    if (m.cine && m.cine.name === 'phase2') put(c, V, 'cracked', b.x - 46, g + 2, { rot: -1.2 });
    if (!(m.cine && m.cine.name === 'ending' && m.cine.t >= 90)) churang(c, V, m, b, p);
    if (id === 'final' && !(m.cine && m.cine.t > 34)) pile(c, V, m.cine ? m.cine.d.x || d.x : d.x, t);
    if (!m.cine) for (const s of m.stacks) stack(c, V, s, t);
    c.restore();
  }

  function over(c, G, V) {
    const m = G.sx, b = m && find(G);
    if (!b) return;
    const d = m.d, id = ACT(m).id, g = ground(), t = m.t, p = G.player, Mv = A();
    c.save();
    if (!m.cine) {
      if (id !== 'intro' && id !== 'final') hazards(c, G, V, m, b);
      for (const s of m.falling) { shadow(c, s.x, 8 + 14 * Math.max(0, Math.min(1, s.y / g))); card(c, V, s.x, s.y, 1, Math.sin(s.y * 0.04) * 0.2); }
      for (const f of m.flying) {
        for (let i = 0; i < Math.min(6, f.n); i++) card(c, V, f.x - Math.sign(b.x - f.x) * i * 11, f.y + Math.sin(t * 0.6 + i) * 6, i, t * 0.4 + i);
        if (f.lv > 1) { c.strokeStyle = f.lv === 3 ? '#ffb03a' : '#fff2a8'; c.lineWidth = f.lv; for (let i = -1; i <= 1; i++) line(c, f.x - Math.sign(b.x - f.x) * 20, f.y - 16 + i * 11, f.x - Math.sign(b.x - f.x) * (46 + f.lv * 12), f.y - 16 + i * 11, c.strokeStyle, f.lv); }
      }
      for (const f of m.foods) {
        const name = ['mint', 'pizza', 'bread'][f.kind], swell = 0.62 + 0.38 * (1 - f.t / 180), sq = f.hurtT > 0 ? 1 - f.hurtT * 0.018 : 1;
        const im = pic(V, name);
        shadow(c, f.x, 46 * swell);
        if (im) put(c, V, name, f.x + (f.t < 60 ? Math.sin(t * 1.4) * 3 : 0), g - 2, { w: im.width * swell * (2 - sq), h: im.height * swell * sq });
        box(c, f.x - 36, g - 112, 72, 9, '#1b0f2c', INK, 1.5, 3);
        box(c, f.x - 34, g - 110, 68 * Math.max(0, f.t / 180), 5, f.t < 60 ? '#ff3552' : GOLD, null, 0, 2);
        label(c, '해명 ' + Math.min(3, f.pts) + '/3', f.x, g - 122, 12, '#fff');
      }
      for (const s of m.splat) {
        const q = Math.min(1, s.t / 12), x = s.x + (b.x - s.x) * q, name = ['mintpop', 'pizzapop', 'breadpop'][s.kind];
        put(c, V, name, x, g - 4 - Math.sin(q * Math.PI) * 50, { s: 0.7 + q * 0.3, alpha: s.t > 22 ? (30 - s.t) / 8 : 1 });
      }
      if (id === 'final') ring(c, d.x, g - 140, 100, 142, 1 - Math.min(1, d.t / d.max), t);
      if (m.charge > 4) {   // 모으기 3단계
        const C = root.SNS ? root.SNS.CHARGE : [0, 28, 56], lv = m.charge >= C[2] ? 3 : m.charge >= C[1] ? 2 : 1;
        const col = ['#cfe9ff', '#ffe45c', '#ff8a2a'][lv - 1];
        c.beginPath(); c.arc(p.x, p.y - 26, 26 + lv * 2 + (t % 6 < 3 ? 1 : 0), -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, m.charge / C[2])); c.strokeStyle = col; c.lineWidth = 2 + lv; c.stroke();
        for (let i = 0; i < lv * 3; i++) { const a = t * 0.2 + i * TAU / (lv * 3), r = 34 - (t * 2 + i * 7) % 16; line(c, p.x + Math.cos(a) * r, p.y - 26 + Math.sin(a) * r, p.x + Math.cos(a) * (r + 7), p.y - 26 + Math.sin(a) * (r + 7), col, 2); }
        label(c, lv + '단', p.x, p.y - 66, 11, col);
      }
    } else if (m.cine.name === 'ending') {
      const k = m.cine.t;
      if (k > 34 && k < 100) pile(c, V, 590, t);
      if (k >= 100) for (let i = 0; i < 14; i++) {   // 사진이 팔랑팔랑 내려앉습니다.
        const y = 90 + (k - 100) * 3 - (i * 37) % 90, down = y >= g;
        card(c, V, 440 + (i * 31) % 100, Math.min(g, y), i, down ? ((i % 5) - 2) * 0.2 : i + k * 0.1);
      }
      if (k >= 90) { churang(c, V, m, b, p); put(c, V, 'cracked', 500, g + 2, { rot: 0.2 }); }
      if (k >= 180 && k < 420) { const q = Math.min(1, (k - 180) / 20); card(c, V, 500, g - 30 - q * 46, 1, 0); label(c, '예약 게시', 500, g - 90 - q * 20, 11, GOLD); }
    } else if (m.cine.name === 'phase2') {
      if (m.cine.t > 80 && m.cine.t < 260) label(c, '…', b.x, g - 98, 16, '#fff');
    }
    c.restore();
  }

  function screen(c, G, V) {
    const m = G.sx, b = m && find(G);
    if (!b || !m.cine || m.cine.name !== 'ending') return;
    const k = m.cine.t;
    if (k < 2 || k > 80) return;
    c.save();
    const s = k < 10 ? 2.4 - (k - 2) * 0.17 : 1;
    c.translate(320, 150); c.rotate(-0.12); c.scale(s, s);
    box(c, -130, -42, 260, 84, 'rgba(255,248,236,0.93)', '#e0294a', 6, 10);
    box(c, -120, -32, 240, 64, null, '#e0294a', 2, 6);
    c.font = '900 42px "Malgun Gothic", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#e0294a'; c.fillText('해명 완료', 0, 2);
    c.restore();
  }

  function top(c, G, V) {
    const m = G.sx, b = m && find(G);
    if (!b) return;
    c.save();
    if (m.line) {
      c.font = 'bold 14px "Malgun Gothic", sans-serif';
      const w = Math.min(624, c.measureText(m.line.text).width + 36), y = 64;
      box(c, 320 - w / 2, y - 13, w, 26, 'rgba(21,10,31,0.92)', PINK, 1.5, 8);
      label(c, m.line.text, 320, y, w > 600 ? 12 : 14, m.line.color);
    }
    for (const o of m.bubbles) { c.font = 'bold 12px sans-serif'; const w = c.measureText(o.text).width + 16, x = clamp(o.x, w / 2 + 4, 636 - w / 2); box(c, x - w / 2, o.y - 11, w, 22, '#fff', INK, 2, 10); c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.text, x, o.y + 1); }
    if (m.hint) {
      c.font = 'bold 11px "Malgun Gothic", sans-serif';
      const w = Math.min(636, c.measureText(m.hint).width + 18);
      box(c, 320 - w / 2, 340, w, 18, 'rgba(10,8,28,0.82)', null, 0, 8);
      c.fillStyle = '#aef7e6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m.hint, 320, 349.5);
    }
    c.restore();
  }

  // 댓글 입력칸은 없습니다. 예전 입력칸이 남아 있으면 지웁니다.
  function chatBox() {
    const el = root.document && root.document.getElementById && root.document.getElementById('sx-chat');
    if (el && el.remove) el.remove();
    return false;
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
    let seed = 135791;
    for (let i = 0; i < s.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; s[i] = seed / 2147483648 - 1; }
  }

  function sound(e, G, audio, muted) {
    if (!audio || muted) return;
    setup(audio);
    const t = audio.currentTime + 0.008;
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
    const notes = (seq, vol, type) => seq.forEach(([f, at, dur]) => tone(f, f, dur, vol, type || 'triangle', at, 0.008));

    switch (e.fx) {
      case 'snip': noise(6400, 0.05, 0.4); tone(2400, 900, 0.09, 0.14, 'square'); noise(5200, 0.04, 0.3, 0.06); break;
      case 'tick': tone(1900, 1800, 0.03, 0.14, 'square'); break;
      case 'creak': tone(150, 190, 0.18, 0.1, 'sawtooth'); noise(2100, 0.12, 0.07); break;
      case 'charge': tone(260 * (e.n || 2), 340 * (e.n || 2), 0.16, 0.16, 'triangle'); noise(3200 + (e.n || 2) * 600, 0.1, 0.12); break;
      case 'stack': noise(1400, 0.05, 0.35); tone(300 + (e.n || 1) * 130, 280 + (e.n || 1) * 130, 0.08, 0.2, 'square'); break;
      case 'alarm': for (let i = 0; i < 6; i++) tone(980 + (i % 2) * 340, 980 + (i % 2) * 340, 0.06, 0.12, 'square', i * 0.07); break;
      case 'pop': noise(900, 0.09, 0.4); tone(420, 150, 0.1, 0.25, 'sine'); break;
      case 'heels': noise(3800, 0.025, 0.25); noise(3000, 0.025, 0.18, 0.11); break;
      case 'drop': tone(1500, 500, 0.09, 0.2, 'sine'); break;
      case 'splash': noise(2600, 0.45, 0.4); noise(900, 0.5, 0.3, 0.05); break;
      case 'spark': noise(5600, 0.06, 0.3); noise(4200, 0.05, 0.22, 0.09); break;
      case 'fire': noise(600, 0.55, 0.35); noise(1500, 0.4, 0.2, 0.05); tone(90, 60, 0.4, 0.2, 'sawtooth'); break;
      case 'cut': tone(700, 90, 0.07, 0.3, 'square'); break;
      case 'clip': tone(520, 660, 0.12, 0.14, 'triangle'); tone(660, 880, 0.14, 0.14, 'triangle', 0.13); break;
      case 'reel': noise(4800, 0.04, 0.16); tone(2100, 1700, 0.04, 0.07, 'square'); break;
      case 'flutter': for (let i = 0; i < 9; i++) noise(2400 + (i % 3) * 700, 0.05, 0.2 - i * 0.015, i * 0.055); break;
      case 'beep': tone(1560, 1560, 0.08, 0.12, 'square'); break;
      case 'shutter': noise(5200, 0.035, 0.4); noise(2600, 0.06, 0.35, 0.07); break;
      case 'ding': tone(1760, 1760, 0.35, 0.16); break;
      case 'like': notes([[1318, 0, 0.07], [1760, 0.07, 0.07], [2349, 0.14, 0.2]], 0.09); break;
      case 'live': notes([[988, 0, 0.1], [1318, 0.11, 0.1], [1976, 0.22, 0.4]], 0.14, 'square'); break;
      case 'slam': drum(56, 0.55); noise(900, 0.3, 0.35, 0, 'lowpass'); break;
      case 'flap': for (let i = 0; i < 5; i++) noise(1800 + i * 200, 0.04, 0.2, i * 0.06); break;
      case 'whoosh': noise(420, 0.3, 0.26, 0, 'bandpass', 3000); break;
      case 'swipe': noise(1000, 0.2, 0.22, 0, 'bandpass', 4200); break;
      case 'click': noise(5200, 0.04, 0.3); tone(820, 390, 0.05, 0.16, 'triangle'); break;
      case 'bonk': tone(330, 70, 0.2, 0.42, 'triangle'); noise(860, 0.16, 0.24); break;
      case 'smack': drum(90, 0.3); noise(1300, 0.08, 0.3); break;
      case 'crowd': for (let i = 0; i < 12; i++) drum(70 + (i % 3) * 14, 0.16, i * 0.055); break;
      case 'rewind': tone(180, 1500, 0.55, 0.11, 'sawtooth', 0, 0.2); noise(400, 0.55, 0.14, 0, 'bandpass', 3600); break;
      case 'horn': tone(165, 160, 0.7, 0.14, 'sawtooth', 0, 0.06); tone(247, 240, 0.7, 0.08, 'sawtooth', 0, 0.06); break;
      case 'type': for (let i = 0; i < 4; i++) noise(3800 + i * 300, 0.025, 0.12, i * 0.06); break;
      case 'block': tone(440, 430, 0.45, 0.15, 'square'); break;
      case 'clink': tone(1700, 1300, 0.07, 0.09); break;
      case 'boom': drum(46, 0.55); noise(1600, 0.6, 0.45, 0, 'lowpass', 170); break;
      case 'crash': noise(2400, 0.7, 0.3); drum(60, 0.45); break;
      case 'thud': drum(52, 0.45); noise(700, 0.2, 0.25, 0, 'lowpass'); break;
      case 'stamp': drum(73, 0.55); noise(1300, 0.24, 0.33, 0, 'lowpass'); break;
    }
  }

  const view = { under, over, screen, top, sound, chatBox };
  if (typeof module !== 'undefined') module.exports = view;
  else root.SNS_VIEW = view;
})(this);
