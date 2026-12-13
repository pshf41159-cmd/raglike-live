// 생방송 연출: 화면 보내기, 조종판의 마우스, 포탈 댄스 파티. live.js 가 부를 때만 움직입니다.
(function () {
  'use strict';
  const G = window.RAG, D = window.DATA;
  const W = 640, H = 360;
  const frame = document.getElementById('frame'), cv = document.getElementById('game');

  // ---------- 화면 보내기 ----------
  let stream = null;
  const calls = new Map();
  function cast(peer, conn) {
    if (!cv.captureStream) return;
    if (!stream) stream = cv.captureStream(20);
    if (calls.has(conn)) calls.get(conn).close();
    calls.set(conn, peer.call(conn.peer, stream));
    conn.on('close', () => { const c = calls.get(conn); if (c) c.close(); calls.delete(conn); });
  }

  // ---------- 마우스 ----------
  // 조종하는 사람의 커서는 보여 주지 않습니다. 누르고 있는 동안만 추랑이가 라그를 붙잡고 옮기는 모습이 나옵니다.
  let grab = null, target = null, lastMove = 0;
  function mouse(m) {
    if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
    const x = Math.max(0, Math.min(1, m.x)), y = Math.max(0, Math.min(1, m.y));
    target = m.down ? { x: x * W, y: y * H } : null;
    lastMove = Date.now();
  }
  function holder(show) {
    if (!show) { if (grab) grab.hidden = true; return; }
    if (!grab) {
      grab = document.createElement('div');
      grab.style.cssText = 'position:absolute;z-index:4;width:12.5%;aspect-ratio:1;pointer-events:none;background:url(assets/fx/grab-churang.png) 0 0/200% 100%;image-rendering:pixelated';
      frame.appendChild(grab);
    }
    const p = G.player;
    grab.hidden = false;
    grab.style.left = (p.x - (G.camX || 0) - 40) / W * 100 + '%';
    grab.style.top = (p.y - 46 - 64) / H * 100 + '%';          // 앞발이 라그 머리에 닿는 높이
    grab.style.backgroundPositionX = Math.floor(Date.now() / 180) % 2 ? '100%' : '0';
  }
  function drag() {
    if (Date.now() - lastMove > 2500) target = null;   // 소식이 끊기면 놓습니다
    const on = !!(target && G.player && G.state === 'play' && !G.paused);
    if (on) {
      const p = G.player;
      const x = Math.max(12, Math.min(G.layout.width - 12, target.x + (G.camX || 0))), y = Math.max(50, Math.min(D.GROUND, target.y + 20));
      p.x += (x - p.x) * 0.3; p.y += (y - p.y) * 0.3; p.vx = 0; p.vy = 0; p.dash = 0;
    }
    holder(on);
    requestAnimationFrame(drag);
  }
  requestAnimationFrame(drag);

  // ---------- 포탈 댄스 파티 ----------
  // 그림은 사람 몸을 한 추랑이의 8프레임 춤 시트. 곡은 이 게임용으로 지은 80년대풍 댄스곡입니다(기존 노래를 옮긴 것이 아닙니다).
  const BEAT = 60 / 113, STEPS = 64, DANCE_AT = 2.2;          // 박자(초), 8분음표 수, 춤이 시작되는 때
  const ROOTS = [45, 41, 48, 43];                             // 가단조 진행: Am F C G
  const TUNE = [
    76, 0, 72, 74, 76, 79, 0, 76,   77, 0, 76, 72, 0, 69, 72, 0,
    79, 79, 0, 76, 72, 0, 74, 76,   74, 0, 71, 0, 67, 69, 71, 74,
  ];
  let audio = null;
  window.addEventListener('keydown', wake); window.addEventListener('pointerdown', wake);
  function wake() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!audio && C) audio = new C();
    if (audio && audio.state === 'suspended') audio.resume();
  }
  function note(out, midi, at, len, type, vol) {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + len);
    o.connect(g); g.connect(out); o.start(at); o.stop(at + len);
  }
  let hiss = null;
  function snare(out, at, vol) {                              // 80년대식 '착' 하고 퍼지는 스네어
    if (!hiss) { hiss = audio.createBuffer(1, audio.sampleRate * 0.3, audio.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
    s.buffer = hiss; f.type = 'highpass'; f.frequency.value = 1400;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
    s.connect(f); f.connect(g); g.connect(out); s.start(at); s.stop(at + 0.22);
  }
  function song() {
    wake();
    if (!audio || localStorage.getItem('rag-remix-muted') === '1') return null;
    const out = audio.createGain(); out.connect(audio.destination);
    const step = BEAT / 2, t0 = audio.currentTime + 0.05;
    for (let i = 0; i < 8; i++) snare(out, t0 + i * step / 2, 0.06 + i * 0.02);      // 따다다닥 도입
    for (let i = 4; i < STEPS; i++) {
      const at = t0 + i * step, root = ROOTS[Math.floor(i / 8) % 4];
      for (const [k, up] of [[0, 0], [0.5, 12]]) note(out, root + (i % 4 === 3 ? 7 : up), at + k * step, step * 0.45, 'sawtooth', 0.06);   // 통통 튀는 베이스
      if (i % 2 === 0) { note(out, 33, at, 0.14, 'sine', 0.35); note(out, 100, at + step, 0.04, 'square', 0.02); }             // 킥, 하이햇
      if (i % 4 === 2) snare(out, at, 0.18);
      if (i % 8 === 0 || i % 8 === 3 || i % 8 === 6) for (const n of [12, 16, 19]) for (const bend of [-0.08, 0.08]) note(out, root + n + bend, at, step * 0.8, 'sawtooth', 0.016);   // 신스 브라스
      if (TUNE[i % TUNE.length]) { note(out, TUNE[i % TUNE.length], at, step * 1.4, 'square', 0.05); note(out, TUNE[i % TUNE.length] - 12, at, step * 1.4, 'triangle', 0.05); }
    }
    return out;
  }

  let dancing = false;
  const sheet = new Image(); sheet.src = 'assets/fx/rick-churang.png';
  function dance(shout) {
    if (dancing) return false;
    dancing = true;
    const show = document.createElement('canvas');
    show.width = W; show.height = H;
    show.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:6;image-rendering:pixelated;pointer-events:none';
    frame.appendChild(show);
    const c = show.getContext('2d');
    c.imageSmoothingEnabled = false;
    const total = DANCE_AT + STEPS * BEAT / 2 + 0.8;
    const cx = W / 2;
    let started = null, out = null, played = false;
    G.bgmOff = true;
    const hold = setInterval(() => { if (G.state === 'play') G.hitstop = Math.max(G.hitstop, 20); }, 100);
    function end() {
      clearInterval(hold); show.remove(); G.bgmOff = false; G.hitstop = 0; dancing = false;
      if (out) out.disconnect();
    }
    function draw(now) {
      if (started === null) started = now;
      const t = (now - started) / 1000;
      if (t >= total || G.state !== 'play') { end(); return; }
      c.clearRect(0, 0, W, H);
      c.fillStyle = 'rgba(10,4,30,' + Math.min(0.6, t) + ')'; c.fillRect(0, 0, W, H);
      const open = Math.max(0, Math.min(1, (t - 0.5) / 0.8, (total - t) / 0.5));
      c.save(); c.translate(cx, 190);                       // 포탈
      for (let i = 6; i > 0; i--) {
        c.strokeStyle = 'hsl(' + ((t * 160 + i * 40) % 360) + ',90%,65%)'; c.lineWidth = 7;
        c.beginPath(); c.ellipse(0, 0, open * i * 19, open * i * 24, 0, t * i, t * i + 5); c.stroke();
      }
      c.restore();
      const k = Math.max(0, Math.min(1, (t - 1.2) / 0.8, (total - t) / 0.5));   // 포탈에서 나오고, 끝에 작아집니다
      const d = t - DANCE_AT, beat = d > 0 ? d / BEAT : 0;
      if (d > 0 && !played) { played = true; out = song(); }
      if (d > 0) {                                             // 바닥 조명
        for (let i = 0; i < 12; i++) {
          c.fillStyle = 'hsla(' + ((i * 30 + Math.floor(beat) * 70) % 360) + ',90%,60%,.55)';
          c.fillRect(i * 54, 324, 50, 36);
        }
      }
      if (k > 0 && sheet.naturalWidth) {
        const fw = sheet.naturalWidth / 4, fh = sheet.naturalHeight / 2;
        const n = Math.floor(beat * 2) % 8;                    // 반 박자에 한 동작
        const size = 290 * k;
        const step = d > 0 ? Math.sin(beat * Math.PI / 4) * 60 : 0;    // 여덟 박자에 걸쳐 좌우로 스텝
        const bob = d > 0 ? Math.abs(Math.sin(beat * Math.PI)) * 7 : 0;
        c.drawImage(sheet, (n % 4) * fw, Math.floor(n / 4) * fh, fw, fh, cx + step - size / 2, 340 - size + bob - 7, size, size);
      }
      if (d > 0) {
        c.font = 'bold 26px sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#2a0a3a'; c.fillStyle = '#fff';
        c.strokeText('♪ 낚였지? 추랑롤! ♪', W / 2, 40); c.fillText('♪ 낚였지? 추랑롤! ♪', W / 2, 40);
      }
      requestAnimationFrame(draw);
    }
    shout('화면이 멈췄다…?!', '#b8f0ff');
    requestAnimationFrame(draw);
    return true;
  }

  window.LIVESHOW = { cast, mouse, dance };
})();
