/* 게이머 보스전의 그림. view.js가 under(무대 위) → over(캐릭터 위) → screen(화면 좌표, HUD 아래) → top(HUD까지 덮음) 순서로 부릅니다.
   이 보스전의 무대 폭은 화면 폭(640)과 같아서 world 좌표와 화면 좌표가 같습니다. */
(function () {
  'use strict';
  const GM = window.GAMER;
  const find = (G) => G.foes.find((f) => f.kind === 'gamer' && (f.hp > 0 || f.state === 'down'));
  const COLORS = ['#888', '#4fc3ff', '#ffd45e', '#ff6b8a', '#8be8a8', '#c9a0ff'];
  const GENRE = ['격투 액션', '퍼즐 블록', '횡스크롤 슈팅'];
  let small = null;
  const hash = (i) => { const v = Math.sin(i * 12.9898) * 43758.5453; return v - Math.floor(v); };

  function block(ctx, x, y, w, h, color) {
    ctx.fillStyle = color; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(x + 2, y + 2, w - 4, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x + 2, y + h - 5, w - 4, 3);
    ctx.strokeStyle = '#24123c'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }
  // 지금 누르는 버튼이 보이는 큼직한 게임 패드
  function pad(ctx, x, y, btn, k) {
    const lit = (b) => (btn === b ? '#ffe45c' : '#8d87a8');
    ctx.fillStyle = 'rgba(28,20,48,0.92)'; ctx.strokeStyle = btn ? '#ffe45c' : '#8d87a8'; ctx.lineWidth = 2;
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - 34, y - 16, 68, 32, 12); else ctx.rect(x - 34, y - 16, 68, 32); ctx.fill(); ctx.stroke();
    const d = (b, dx, dy) => { const s = btn === b ? 8 + 3 * k : 6; ctx.fillStyle = lit(b); ctx.fillRect(x - 18 + dx - s / 2, y + dy - s / 2, s, s); };
    d('left', -8, 0); d('right', 8, 0); d('up', 0, -8); d('down', 0, 8);
    const c = (b, dx, dy, color) => { ctx.fillStyle = btn === b ? '#ffe45c' : color; ctx.beginPath(); ctx.arc(x + dx, y + dy, btn === b ? 5 + 2 * k : 4, 0, Math.PI * 2); ctx.fill(); };
    c('A', 25, 2, '#d8414f'); c('B', 15, 8, '#d8a83f'); c('start', 3, -6, '#6c6890');
  }
  function arrowCursor(ctx, x, y, s, color) {
    ctx.fillStyle = color; ctx.strokeStyle = '#1a1230'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (const [px, py] of [[0, 0], [-22, -34], [-8, -32], [-12, -60], [4, -62], [6, -34], [20, -36]]) ctx.lineTo(x + px * s, y + py * s);
    ctx.closePath(); ctx.stroke(); ctx.fill();
  }

  function under(ctx, G, V) {
    const m = G.gx, ground = window.DATA.GROUND;
    if (!m || !find(G)) return;
    const b = find(G);
    if (m.act === 2 && m.intro >= GM.INTRO) {   // 슈팅: 흘러가는 별과 왼쪽 위험선
      ctx.fillStyle = 'rgba(6,6,30,0.65)'; ctx.fillRect(0, 0, V.W, ground);
      ctx.fillStyle = '#cfe9ff';
      for (let i = 0; i < 60; i++) ctx.fillRect((hash(i) * V.W - m.scroll * (0.4 + hash(i + 7)) % V.W + V.W * 3) % V.W, hash(i + 31) * ground, 2 + hash(i + 5) * 6, 1);
      ctx.fillStyle = Math.floor(G.frame / 12) % 2 ? '#ff6b8a' : '#8a2a48'; ctx.fillRect(0, 0, 6, ground);
    }
    if (m.act === 1) {   // 퍼즐: 판의 칸과 쌓인 블록
      ctx.fillStyle = 'rgba(8,6,28,0.7)'; ctx.fillRect(0, 0, V.W, ground);
      ctx.strokeStyle = 'rgba(160,150,220,0.14)'; ctx.lineWidth = 1;
      for (let x = 0; x <= V.W; x += GM.CELL_W) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, ground); ctx.stroke(); }
      for (let y = ground; y > 0; y -= GM.CELL_H) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(V.W, y); ctx.stroke(); }
      m.grid.forEach((row, r) => row.forEach((c, i) => { if (c) block(ctx, i * GM.CELL_W, ground - (r + 1) * GM.CELL_H, GM.CELL_W, GM.CELL_H, COLORS[c]); }));
      for (const q of m.pieces) {
        ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(q.c * GM.CELL_W, ground - (q.row + 1) * GM.CELL_H, q.w * GM.CELL_W, GM.CELL_H);
      }
    }
    if (m.act === 4 && m.exit) {
      ctx.fillStyle = 'rgba(0,0,0,' + Math.min(0.9, m.erode * 2.5) + ')'; ctx.fillRect(0, 0, V.W, ground);
      if (m.noFloor) { ctx.fillStyle = '#000'; ctx.fillRect(0, ground - 1, V.W, V.H - ground + 1); }
      if (m.exit === 'climb') {
        for (const [x, y, w] of G.layout.plats) { ctx.fillStyle = '#e8e0ff'; ctx.fillRect(x, y, w, 6); ctx.fillStyle = '#6c5aa8'; ctx.fillRect(x, y + 6, w, 4); }
        const shake = m.hitCd > 4 ? (G.frame % 2 ? 3 : -3) : 0;
        block(ctx, 245 + shake, 52, 150, 46, '#d8414f');
        V.text('✕ 강제 종료', 320 + shake, 81, 17, '#fff', 'center');
        ctx.fillStyle = '#1a1230'; ctx.fillRect(245, 102, 150, 6);
        ctx.fillStyle = '#ffe45c'; ctx.fillRect(245, 102, 150 * (1 - m.hits / GM.BUTTON_HITS), 6);
      }
    }
    if (m.smashed && m.act === 3) {   // 부숴 버린 게임기
      for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 3 ? '#3a3450' : '#d8414f'; ctx.fillRect(470 + hash(i) * 70, ground - 3 - hash(i + 3) * 5, 5 + hash(i + 9) * 8, 4); }
    }
    // 솟는 블록: 누른 순간부터 자리가 보임
    for (const q of m.pillars) {
      if (q.t > 0) {
        ctx.fillStyle = 'rgba(255,107,138,' + (0.18 + 0.14 * (G.frame % 8 < 4)) + ')'; ctx.fillRect(q.x - 22, ground - q.h, 44, q.h);
        ctx.fillStyle = '#ff6b8a'; ctx.fillRect(q.x - 22, ground - 3, 44, 3);
      } else {
        const h = q.h * Math.min(1, (80 - q.life) / 6) * Math.min(1, q.life / 10);
        for (let y = 0; y < h; y += 28) block(ctx, q.x - 22, ground - h + y, 44, Math.min(28, h - y), '#7a6ad8');
      }
    }
    if (m.cursor) {
      const c = m.cursor, locked = c.t <= GM.TELL;
      ctx.fillStyle = locked ? 'rgba(255,107,138,0.3)' : 'rgba(255,255,255,0.1)'; ctx.fillRect(c.x - 32, 0, 64, ground);
    }
    void b;
  }

  function over(ctx, G, V) {
    const m = G.gx, b = m && find(G);
    if (!b) return;
    const ground = window.DATA.GROUND;
    for (const q of m.pieces) for (let i = 0; i < q.w; i++) block(ctx, (q.c + i) * GM.CELL_W, q.y - GM.CELL_H, GM.CELL_W, GM.CELL_H, COLORS[q.color]);
    if (m.cursor) arrowCursor(ctx, m.cursor.x, m.cursor.t <= GM.TELL ? 90 + (GM.TELL - Math.min(GM.TELL, m.cursor.t)) * 0.3 : 90, 1.4, '#fff');
    for (const e of G.fx) if (e.type === 'slam' && e.w === 70 && m.act !== 3) arrowCursor(ctx, e.x, ground, 2.2, '#ffe45c');
    for (const q of m.bombs) {
      ctx.strokeStyle = '#ff6b8a'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#1a1230'; ctx.beginPath(); ctx.arc(q.x, q.y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = G.frame % 10 < 5 ? '#ffe45c' : '#ff6b8a'; ctx.fillRect(q.x - 2, q.y - 15, 4, 6);
    }
    // 버튼을 누를 때마다 머리 위에 패드가 떠서 어느 버튼인지 보임
    if (!m.smashed && !b.forceHide && m.intro >= GM.INTRO && m.pressT > 0 && m.press !== 'cart') {
      pad(ctx, Math.max(40, Math.min(V.W - 40, b.x)), Math.max(24, b.y - b.h * b.scale - 24), m.press, m.pressT / 22);
    }
    if (m.intro > 70 && m.intro < 90) pad(ctx, b.x, b.y - b.h * b.scale - 24, 'start', 1);
  }

  function screen(ctx, G, V) {
    const m = G.gx, b = m && find(G);
    if (!b) return;
    if (m.lowres > 0 && ctx.canvas && ctx.canvas.width) {   // 해상도 강제 하향: 화면을 작게 찍어 다시 키움
      const k = m.lowres > 280 || m.lowres < 20 ? 3 : 6;
      small = small || document.createElement('canvas');
      small.width = Math.ceil(V.W / k); small.height = Math.ceil(V.H / k);
      const s = small.getContext('2d');
      s.drawImage(ctx.canvas, 0, 0, small.width, small.height);
      ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(small, 0, 0, V.W, V.H); ctx.restore();
    }
    if (m.frozen) {
      ctx.save(); ctx.globalCompositeOperation = 'saturation'; ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, V.W, V.H); ctx.restore();
      ctx.fillStyle = 'rgba(20,20,40,0.18)'; ctx.fillRect(0, 0, V.W, V.H);
      for (const a of m.aims) {
        ctx.strokeStyle = '#ff6b8a'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + Math.cos(a.a) * 420, a.y + Math.sin(a.a) * 420); ctx.stroke(); ctx.setLineDash([]);
      }
      for (const q of m.bombs) {   // 색이 빠진 화면에서도 범위는 빨갛게
        ctx.fillStyle = 'rgba(255,80,110,0.28)'; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ff4466'; ctx.lineWidth = 2; ctx.stroke();
      }
      V.text('❚❚ 일시정지', V.W / 2, 66, 20, '#fff', 'center');
      V.text(m.pauseT < GM.REVEAL ? '보스가 공격 방향을 돌리는 중… (이동·점프·대시 가능)' : '빨간 범위를 피해! 곧 재생', V.W / 2, 86, 11, '#ffe45c', 'center');
      ctx.fillStyle = '#3a3454'; ctx.fillRect(V.W / 2 - 90, 94, 180, 5);
      ctx.fillStyle = '#ff6b8a'; ctx.fillRect(V.W / 2 - 90, 94, 180 * (1 - m.pauseT / GM.PAUSE), 5);
    }
    if (m.act === 4 && m.exit === 'face') face(ctx, G, V, m);
  }

  // 화면에 금이 가고 그 사이로 보스의 거대한 얼굴
  function face(ctx, G, V, m) {
    const k = Math.min(1, m.faceT / 70), cx = V.W / 2, cy = 160;
    const pts = [];
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, r = (i % 2 ? 0.72 : 1) * (0.86 + hash(i) * 0.28);
      pts.push([cx + Math.cos(a) * 250 * r * k, cy + Math.sin(a) * 150 * r * k]);
    }
    ctx.save();
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    ctx.save(); ctx.clip();
    ctx.fillStyle = '#2a1c44'; ctx.fillRect(0, 0, V.W, V.H);
    const img = V.img('cut/gamer-face');
    if (V.ready(img)) {
      const w = 440, h = w * img.naturalHeight / img.naturalWidth;
      ctx.drawImage(img, cx - w / 2 + Math.sin(G.frame / 40) * 4, cy - h / 2 + 10, w, h);
    }
    ctx.restore();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    ctx.lineWidth = 1.5;
    pts.forEach(([x, y], i) => { if (i % 2) return; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (x - cx) * 0.5 + hash(i) * 30 - 15, y + (y - cy) * 0.5 + hash(i + 2) * 30 - 15); ctx.stroke(); });
    ctx.restore();
    if (m.faceT > 70) V.text('마지막 일격! 얼굴을 때려!', cx, 336, 14, G.frame % 20 < 10 ? '#ffe45c' : '#fff', 'center');
  }

  // 픽셀 조각이 화면을 덮는 정도 k(0~1)
  function pixels(ctx, V, k, color) {
    const s = 32;
    let i = 0;
    for (let y = 0; y < V.H; y += s) for (let x = 0; x < V.W; x += s, i++) if (hash(i) < k) { ctx.fillStyle = color || COLORS[1 + (i % 5)]; ctx.fillRect(x, y, s, s); ctx.fillStyle = 'rgba(10,6,24,0.55)'; ctx.fillRect(x + 2, y + 2, s - 4, s - 4); }
  }

  function top(ctx, G, V) {
    const m = G.gx, b = m && find(G);
    if (!b) return;
    if (m.intro < GM.INTRO) {
      const t = m.intro;
      if (t >= 90) {
        const black = t < 210 ? 1 : 0;
        if (black) {
          ctx.fillStyle = '#000'; ctx.fillRect(0, 0, V.W, V.H);
          if (t < 100) { ctx.fillStyle = '#fff'; ctx.fillRect(0, V.H / 2 - 1, V.W * Math.min(1, (t - 90) / 8), 2); }
          if (t > 105) {
            const y = Math.min(150, -20 + (t - 105) * 4);
            V.text('CHURANG  BOY', V.W / 2, y, 30, '#8be8a8', 'center');
            if (t > 150) V.text('ⓒ 내 게임 · 플레이어 1명', V.W / 2, 176, 11, '#4a8a68', 'center');
            ctx.strokeStyle = '#8be8a8'; ctx.lineWidth = 2; ctx.strokeRect(220, 200, 200, 12);
            ctx.fillStyle = '#8be8a8'; ctx.fillRect(223, 203, 194 * Math.min(1, (t - 120) / 80), 6);
            if (t > 160) V.text('캐릭터 데이터 불러오는 중: 라그', V.W / 2, 232, 10, '#8be8a8', 'center');
          }
        } else pixels(ctx, V, (GM.INTRO - t) / 40);
      }
      return;
    }
    if (m.trans > 0) {
      const half = GM.TRANS / 2, k = m.trans > half ? (GM.TRANS - m.trans) / half : m.trans / half;
      pixels(ctx, V, Math.min(1, k * 1.25));
      if (m.next < 4 && m.next !== 3) {   // 카트리지 교체
        const y = m.trans > half ? 150 - (GM.TRANS - m.trans) * 3 : 0 + (half - m.trans) * 3;
        block(ctx, V.W / 2 - 60, Math.max(20, Math.min(150, y)), 120, 80, '#5a4a8c');
        V.text(GENRE[m.next] || '', V.W / 2, Math.max(20, Math.min(150, y)) + 46, 14, '#fff', 'center');
      }
    }
    if (m.act === 4 && m.exit === 'climb') {   // 가장자리부터 검은 공간이 밀려옴(HUD도 먹힘)
      const dx = Math.min(1, m.erode * 1.6) * 62, dy = Math.min(1, m.erode * 1.6) * 44, s = 16;
      ctx.fillStyle = '#000';
      let i = 0;
      for (let y = 0; y < V.H; y += s) for (let x = 0; x < V.W; x += s, i++) {
        const edge = Math.min(x + s / 2, V.W - x - s / 2) - dx, edgeY = Math.min(y + s / 2, V.H - y - s / 2) - dy;
        if (Math.min(edge, edgeY) < hash(i) * 26 - 8) ctx.fillRect(x, y, s, s);
      }
    }
    if (m.exit === 'outro' && ctx.canvas && ctx.canvas.width) {   // 카메라가 물러나면 전장은 게임기 화면이었다
      const t = m.outro, z = Math.max(0.34, 1 - Math.min(1, t / 150) * 0.66);
      small = small || document.createElement('canvas');
      small.width = V.W; small.height = V.H;
      small.getContext('2d').drawImage(ctx.canvas, 0, 0, V.W, V.H);
      ctx.fillStyle = '#140c24'; ctx.fillRect(0, 0, V.W, V.H);
      if (t < 200) {
        const w = V.W * z, h = V.H * z, x = (V.W - w) / 2 + (t > 150 ? (t % 2 ? 3 : -3) : 0), y = (V.H - h) / 2;
        ctx.fillStyle = '#6a5aa8'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - w * 0.42, y - h * 0.12, w * 1.84, h * 1.24, 30 * z); else ctx.rect(x - w * 0.42, y - h * 0.12, w * 1.84, h * 1.24); ctx.fill();
        ctx.fillStyle = '#24123c'; ctx.fillRect(x - 6, y - 6, w + 12, h + 12);
        ctx.drawImage(small, x, y, w, h);
        ctx.fillStyle = '#24123c'; ctx.fillRect(x - w * 0.3, y + h * 0.4, w * 0.18, h * 0.08); ctx.fillRect(x - w * 0.25, y + h * 0.31, w * 0.08, h * 0.26);
        for (const [dx, dy, c] of [[1.14, 0.38, '#d8414f'], [1.26, 0.52, '#d8a83f']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + w * dx, y + h * dy, w * 0.045, 0, Math.PI * 2); ctx.fill(); }
      } else {
        const e = (t - 200) / 130;
        for (let i = 0; i < 70; i++) {
          const a = hash(i) * Math.PI * 2, r = (60 + hash(i + 4) * 420) * e;
          block(ctx, V.W / 2 + Math.cos(a) * r, V.H / 2 + Math.sin(a) * r + 160 * e * e, 8 + hash(i + 8) * 18, 8 + hash(i + 12) * 12, COLORS[i % 6]);
        }
        ctx.fillStyle = 'rgba(255,255,255,' + Math.max(0, 1 - e * 2.5) + ')'; ctx.fillRect(0, 0, V.W, V.H);
        if (t > 250) V.text('게이머 GAME OVER — 캐릭터의 승리!', V.W / 2, 180, 18, '#fff', 'center');
      }
    }
  }

  window.GAMER_VIEW = { under, over, screen, top };
})();
