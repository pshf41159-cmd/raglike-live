// 생방송 연출: 화면 보내기, 포탈 댄스 파티. live.js 가 부를 때만 움직입니다.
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

  // 마우스(잡았다 요놈)는 live-play.js 로 옮겼습니다.


  // ---------- 포탈 댄스 파티 ----------
  // 그림은 사람 몸을 한 추랑이의 8프레임 춤 시트. 노래는 사용자가 준 8비트 곡(assets/live/dance_8bit.mp3)을 처음부터 틉니다.
  const BEAT = 60 / 113, STEPS = 64, DANCE_AT = 2.2;          // 박자(초), 8분음표 수, 춤이 시작되는 때
  let audio = null;
  window.addEventListener('keydown', wake); window.addEventListener('pointerdown', wake);
  function wake() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!audio && C) audio = new C();
    if (audio && audio.state === 'suspended') audio.resume();
  }
  const track = new Audio('assets/live/dance_8bit.mp3'); track.preload = 'auto';
  function song() {
    if (localStorage.getItem('rag-remix-muted') === '1') return null;
    clearInterval(track.fade); track.currentTime = 0; track.volume = 0.85;
    track.play().catch(() => {});
    // 춤이 끝나면 0.6초 동안 줄이고 멈춥니다
    return { disconnect() { clearInterval(track.fade); track.fade = setInterval(() => { track.volume = Math.max(0, track.volume - 0.07); if (track.volume <= 0) { clearInterval(track.fade); track.pause(); } }, 50); } };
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
        c.strokeText('ㅋ', W / 2, 40); c.fillText('ㅋ', W / 2, 40);
      }
      requestAnimationFrame(draw);
    }
    shout('화면이 멈췄다…?!', '#b8f0ff');
    requestAnimationFrame(draw);
    return true;
  }

  window.LIVESHOW = { cast, dance, mouse: (m) => window.LIVEPLAY?.mouse(m) };
})();
