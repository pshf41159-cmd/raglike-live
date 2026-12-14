/* SNS 보스전의 그림, 댓글 입력칸, 효과음. 그림은 규칙의 상태(G.sx)를 읽기만 합니다. */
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
  function art(c, V, name, x, y, s, rot) {
    const im = V.img('foes/' + name);
    if (!V.ready(im)) return;
    const w = im.width * s, h = im.height * s;
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.drawImage(im, -w / 2, -h + 2, w, h); c.restore();
  }
  // 폴라로이드 사진 한 장
  function photo(c, V, x, y, w, h, pose) {
    box(c, x - w / 2, y, w, h, CREAM, INK, 3, 3);
    box(c, x - w / 2 + 6, y + 6, w - 12, h - 24, '#2b2350', null, 0, 2);
    art(c, V, pose, x, y + h - 20, Math.min(0.9, (h - 30) / 70));
  }

  function under(c, G, V) {
    const m = G.sx, b = m && find(G);
    if (!b) return;
    const d = m.d, id = list()[m.act].id, g = ground();
    c.save();
    if (id === 'shot' || id === 'live') {   // 링 조명과 삼각대
      disc(c, 320, 150, 54, null, 'rgba(255,240,200,0.55)', 12);
      for (const dx of [-22, 0, 22]) line(c, 320, 204, 320 + dx, g, '#4a4366', 4);
    } else if (id === 'algo') {   // 거대한 눈알
      const t = m.t;
      c.beginPath(); c.ellipse(320, 100, 80, 46, 0, 0, TAU); c.fillStyle = CREAM; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
      const ex = clamp((G.player.x - 320) / 10, -30, 30);
      disc(c, 320 + ex, 104, 24, d.pick && d.pick.fooled ? '#2f9e6b' : '#6a4bd6', INK, 3); disc(c, 320 + ex, 104, 10, INK); disc(c, 312 + ex, 96, 5, '#fff');
      label(c, '추천 알고리즘', 320, 158 + Math.sin(t * 0.05) * 2, 11, '#cfd6ff');
    }
    if (id === 'photo') for (const st of d.stands) {
      c.save();
      c.translate(st.x + (st.fall ? st.fall * 40 : 0), g); c.rotate((st.ang || 0) * (st.fall || 0)); c.translate(st.fall ? -st.fall * 40 : 0, 0);
      photo(c, V, 0, -96, 80, 96, 'sns-cheer');
      c.restore();
    }
    c.restore();
  }

  function over(c, G, V) {
    const m = G.sx, b = m && find(G);
    if (!b) return;
    const d = m.d, id = list()[m.act].id, g = ground(), p = G.player, t = m.t;
    c.save();
    if (id === 'photo') {
      const f = d.focus, locked = f.t >= 70 * (m.likes.boss > m.likes.me ? 0.85 : 1);   // 따라오기를 멈춘 때부터 초록
      if (!d.drop) { const s = locked ? 26 : 30 + Math.sin(t * 0.3) * 4; c.strokeStyle = locked ? '#5dff8f' : '#fff'; c.lineWidth = 3; c.strokeRect(f.x - s, p.y - 24 - s, s * 2, s * 2); }
      else photo(c, V, d.drop.x, d.drop.y, 80, 96, 'sns-aim');
      if (d.shot) photo(c, V, d.shot.x, b.y - 100 + Math.max(0, d.shot.t - 24) * -6, 80, 96, 'sns-squeeze');
    } else if (id === 'feed' && d.post) {
      const q = d.post;
      box(c, q.x, q.y, q.w, q.h, CREAM, INK, 3, 8);
      disc(c, q.x + 18, q.y + 16, 9, PINK, INK, 2); label(c, '추랑이_official', q.x + 34, q.y + 16, 10, '#fff', 'left');
      box(c, q.x + 8, q.y + 30, q.w - 16, q.h - 92, '#2b2350', null, 0, 4);
      art(c, V, 'sns-cheer', q.x + q.w / 2, q.y + q.h - 68, 1.1);
      label(c, '▲ 쓸어 올리기', q.x + q.w / 2, q.y + 48, 11, GOLD);
      if (q.save) { box(c, q.save.x, q.save.y, q.save.w, q.save.h, q.saved ? '#2f9e6b' : '#3b4a7c', '#fff', 2.5, 7); label(c, q.saved ? '저장됨' : '저장', q.save.x + q.save.w / 2, q.save.y + 16, 13, '#fff'); }
    } else if (id === 'tag') {
      for (const o of d.mob) art(c, V, 'sns-run', o.x, g - Math.abs(Math.sin(o.t * 0.3)) * 5, 0.55);
      for (const q of d.tags) { c.font = '900 13px sans-serif'; const w = c.measureText(q.text).width + 16; box(c, q.x - w / 2, q.y - 11, w, 22, q.back ? '#8be8a8' : '#5aa8ff', INK, 2, 11); label(c, q.text, q.x, q.y + 1, 12, '#fff'); }
      if (d.onMe > 0) label(c, '#태그됨', p.x, p.y - 62, 12, '#5aa8ff');
    } else if (id === 'challenge') {
      for (const o of d.slams) if (d.clock - o.at >= 0 && d.clock - o.at < 41) box(c, o.x - 48, g - 6, 96, 6, 'rgba(226,75,95,0.8)', null, 0, 2);
    } else if (id === 'algo') {
      for (const a of d.ads) {
        const y = a.high ? g - 120 : g - 40, h = a.high ? 60 : 40;
        if (a.t > 0) { box(c, a.x - 56, g - 6, 112, 6, a.fooled ? 'rgba(139,232,168,0.85)' : 'rgba(226,75,95,0.85)', null, 0, 2); box(c, a.x - 56, y - a.t * 3, 112, h, 'rgba(255,255,255,0.3)', '#fff', 2, 6); }
        else { box(c, a.x - 58, y, 116, h, GOLD, INK, 3, 6); label(c, a.kind === 'jump' ? '천장 광고' : '바닥 광고', a.x, y + h / 2, 14, '#fff'); }
      }
    } else if (id === 'live') {
      for (const q of d.items) {
        if (q.kind === 'photo') { if (q.t > 0) box(c, q.x - 34, g - 6, 68, 6, 'rgba(226,75,95,0.8)', null, 0, 2); else photo(c, V, q.x, q.y - 40, 68, 80, 'sns-aim'); }
        else if (q.kind === 'post') { box(c, q.x - 22, q.y - 30, 44, 56, CREAM, INK, 3, 5); disc(c, q.x, q.y - 4, 11, PINK); }
        else if (q.kind === 'tag') { box(c, q.x - 22, q.y - 10, 44, 20, '#5aa8ff', INK, 2, 10); label(c, '#노잼', q.x, q.y + 1, 11, '#fff'); }
        else { box(c, q.x - 44, g - 6, 88, 6, 'rgba(226,75,95,0.8)', null, 0, 2); art(c, V, 'sns-butt', q.x, g - q.t * 6, 0.8); }
      }
      if (d.block) { disc(c, d.block.x, d.block.y, 20, d.block.back ? '#2f9e6b' : '#e24b5f', '#fff', 3); label(c, '차단', d.block.x, d.block.y + 1, 12, '#fff'); }
      if (d.shield > 0) disc(c, p.x, p.y - 24, 30 + Math.sin(t * 0.4) * 3, 'rgba(139,232,168,0.18)', '#8be8a8', 3);
    } else if (id === 'heart' && !m.cine) {
      const h = d.heart;
      heartShape(c, h.x, h.y, 50 + Math.sin(t * 0.15) * 3, h.flip ? '#8be8a8' : PINK);
      label(c, '♥ 좋아요', h.x, h.y - 6, 14, '#fff');
      if (h.flip && (t >> 3) % 2) label(c, '지금 쳐 올려!', h.x, h.y + 58, 13, GOLD);
    }
    c.restore();
  }

  function screen(c, G, V) {
    const m = G.sx, b = m && find(G);
    if (!b) return;
    const d = m.d, id = list()[m.act].id;
    c.save();
    if (id === 'shot') {
      if (d.photo) { photo(c, V, 320, 70, 170, 190, 'sns-cheer'); label(c, '(라그, 눈 감음)', 320, 248, 12, PINK); label(c, '♥ ' + m.likes.boss, 320, 276, 20, PINK); }
      if (d.flash > 0) { c.fillStyle = 'rgba(255,255,255,' + d.flash / 16 + ')'; c.fillRect(0, 0, 640, 360); }
    }
    if (id === 'live' && d.black > 0 && !m.cine) {
      c.fillStyle = 'rgba(0,0,0,' + clamp(d.black / 30, 0, 0.88) + ')'; c.fillRect(0, 0, 640, 360);
      label(c, '추랑이님이 추랑이님을 차단했습니다', 320, 150, 18, '#ff6b7d');
      disc(c, b.x - 8, b.y - 36, 3, '#fff'); disc(c, b.x + 8, b.y - 36, 3, '#fff');
    }
    if (m.cine && m.cine.name === 'ending') {
      const k = m.cine.t, st = d.stage, g = ground();
      c.fillStyle = 'rgba(8,4,18,' + clamp(k / 60, 0, 0.82) + ')'; c.fillRect(0, 0, 640, 360);
      const n = Math.floor(st.tiles * 60);
      for (let i = 0; i < n; i++) {
        const x = 14 + (i * 149) % 610, y = -40 + Math.min(st.tiles * 500, 300 - (i % 6) * 22) + (i * 17) % 30;
        c.save(); c.translate(x, y); c.rotate(((i % 7) - 3) * 0.14); box(c, -20, -24, 40, 48, CREAM, INK, 2, 2); box(c, -16, -20, 32, 30, ['#2b2350', '#6a4bd6', '#d8414f'][i % 3], null, 0, 1); c.restore();
      }
      art(c, V, st.dead ? 'sns-down' : st.pull ? 'sns-tap' : 'sns-squeeze', b.x, g, 1.5);
      if (st.pull) { disc(c, 320, 40 + (k % 40), 9, null, '#fff', 3); label(c, '♥ ' + (m.likes.me + m.likes.boss + k * 37), 320, 110, 30, PINK); }
      if (st.dead) for (const side of [-12, 12]) { const x = b.x + side, y = g - 54; line(c, x - 4, y - 4, x + 4, y + 4, '#fff', 3); line(c, x - 4, y + 4, x + 4, y - 4, '#fff', 3); }
    }
    c.restore();
  }

  function top(c, G, V) {
    const m = G.sx, b = m && find(G);
    if (!b) return;
    const d = m.d, id = list()[m.act].id, Ac = A(), Pl = P();
    c.save();
    if (!m.cine) {
      if (id !== 'shot') {
        box(c, 236, 30, 168, 20, 'rgba(16,11,32,0.85)', PINK, 2, 10);
        label(c, '라그 ♥' + m.likes.me, 278, 40, 11, m.likes.me > m.likes.boss ? GOLD : '#fff');
        label(c, '추랑이 ♥' + m.likes.boss, 362, 40, 11, m.likes.boss >= m.likes.me ? GOLD : '#fff');
      }
      if (id === 'photo' && d.frame) { c.strokeStyle = GOLD; c.lineWidth = 3; c.strokeRect(Math.min(d.frame.x, m.mouse.x), Math.min(d.frame.y, m.mouse.y), Math.abs(m.mouse.x - d.frame.x), Math.abs(m.mouse.y - d.frame.y)); }
      if (id === 'challenge') {
        const r = Ac.BAR;
        box(c, r.x - 6, r.y - 6, r.w + 12, r.h + 12, 'rgba(16,11,32,0.9)', PINK, 2, 8);
        box(c, r.x, r.y + 4, r.w, 6, '#3b2a5c', null, 0, 3);
        const at = clamp(d.clock / 360, 0, 1);
        box(c, r.x, r.y + 4, Math.max(1, r.w * at), 6, m.state === 'reverse' ? '#5aa8ff' : '#e24b5f', null, 0, 3);
        for (const k of d.marks) label(c, '★', r.x + r.w * k.at / 360, r.y + 7, 14, GOLD);
        disc(c, r.x + r.w * at, r.y + 7, 8, '#fff', INK, 2);
        label(c, m.state === 'record' ? '● 녹화 중' : m.state === 'reverse' ? '◀◀ 거꾸로 재생 (' + d.loops + '/6)' : '셋, 둘, 하나…', 320, r.y + 30, 12, m.state === 'record' ? '#ff6b7d' : '#cfd6ff');
      }
      if (id === 'live') {
        for (const [r, text, cool] of [[Pl.BTN_CHEER, '힘내!', d.shieldCool], [Pl.BTN_TAUNT, '노잼', d.tauntCool]]) { box(c, r.x, r.y, r.w, r.h, cool > 0 ? '#3a3654' : '#7a3a8c', GOLD, 2, 8); label(c, text, r.x + r.w / 2, r.y + 14, 13, cool > 0 ? '#8d87ac' : '#fff'); }
        const q = Pl.CHAT;
        box(c, q.x, q.y, q.w, q.h, 'rgba(16,11,32,0.82)', PINK, 2, 8);
        label(c, '● LIVE 댓글', q.x + q.w / 2, q.y + 11, 11, '#ff6b7d');
        d.comments.forEach((o, i) => label(c, (o.who + ': ' + o.text).slice(0, 14), q.x + 6, q.y + 28 + i * 15, 10, o.good ? '#8be8a8' : o.bad ? '#ff9db5' : '#fff', 'left'));
      }
      if (id === 'photo' || id === 'feed' || id === 'heart' || id === 'challenge' || id === 'live') disc(c, m.mouse.x, m.mouse.y, 4, '#fff', INK, 1.5);
      if (id === 'heart') { c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2; c.strokeRect(b.x - 34, b.y - 78, 68, 76); if (m.d.heart && !m.d.heart.flip) label(c, '📷 클릭', b.x, b.y - 88, 11, '#fff'); }
    }
    if (m.line && !(m.cine && m.cine.name === 'ending' && d.stage.stamp)) {
      c.font = 'bold 14px "Malgun Gothic", sans-serif';
      const w = Math.min(600, c.measureText(m.line.text).width + 36), y = id === 'challenge' ? 112 : 96;
      if (!(id === 'shot' && d.photo)) { box(c, 320 - w / 2, y - 13, w, 26, 'rgba(21,10,31,0.92)', PINK, 1.5, 8); label(c, m.line.text, 320, y, 14, m.line.color); }
    }
    for (const o of m.bubbles) { c.font = 'bold 12px sans-serif'; const w = c.measureText(o.text).width + 16; box(c, o.x - w / 2, o.y - 11, w, 22, '#fff', INK, 2, 10); label(c, o.text, o.x, o.y + 1, 12, '#fff'); }
    if (m.hint && !m.cine) {
      c.font = 'bold 11px "Malgun Gothic", sans-serif';
      const w = Math.min(636, c.measureText(m.hint).width + 18);
      box(c, 320 - w / 2, 340, w, 18, 'rgba(10,8,28,0.82)', null, 0, 8);
      c.fillStyle = '#aef7e6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m.hint, 320, 349.5);
    }
    if (m.cine && m.cine.name === 'ending' && d.stage.stamp) {
      const k = m.cine.t - d.stage.stamp, s = k < 8 ? 2.4 - k * 0.175 : 1;
      c.translate(320, 160); c.rotate(-0.16); c.scale(s, s);
      box(c, -110, -34, 220, 68, 'rgba(255,240,230,0.14)', '#ff3d52', 7, 10);
      label(c, '계 정  삭 제', 0, 2, 30, '#ff3d52');
    }
    c.restore();
  }

  // ---------- 댓글 입력칸 ----------
  let input = null;
  function chatBox(G, cv) {
    if (!root.document) return false;
    const m = G.sx, want = !!(m && !m.cine && m.typingOn && G.state === 'play' && !G.paused);
    if (!want) {
      if (input && input.style.display !== 'none') { input.style.display = 'none'; input.value = ''; input.blur(); }
      return false;
    }
    if (!input) {
      input = root.document.createElement('input');
      input.id = 'sx-chat';
      input.maxLength = 30;
      input.autocomplete = 'off';
      input.placeholder = '댓글 달기… (Enter)';
      input.style.cssText = 'position:fixed;z-index:30;box-sizing:border-box;border:2px solid #ff5d8f;border-radius:8px;background:#161022;color:#fff;font:13px "Malgun Gothic",sans-serif;padding:2px 8px;outline:none';
      input.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') { input.blur(); return; }
        if (e.key !== 'Enter' || e.isComposing) return;
        e.preventDefault();
        if (input.value.trim() && G.sns) G.sns.chat(input.value.trim(), '나');
        input.value = '';
        input.blur();   // 바로 다시 움직일 수 있게
      });
      input.addEventListener('keyup', (e) => e.stopPropagation());
      input.addEventListener('focus', () => root.dispatchEvent(new root.Event('blur')));
      root.document.body.appendChild(input);
    }
    const r = cv.getBoundingClientRect(), k = r.width / 640;
    input.style.display = 'block';
    input.style.left = r.left + 500 * k + 'px';
    input.style.top = r.top + 230 * k + 'px';
    input.style.width = 134 * k + 'px';
    input.style.height = 24 * k + 'px';
    return root.document.activeElement === input;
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
