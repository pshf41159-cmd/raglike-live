/* 겜블러 보스전의 그림. view.js가 under(무대 위) → over(캐릭터 위) → screen(화면 좌표) 순서로 부릅니다. */
(function () {
  'use strict';
  const GM = window.GAMBLER;
  const find = (G) => G.foes.find((f) => f.kind === 'gambler' && f.hp > 0);

  function chip(ctx, x, y, r, color) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
  }
  function bar(ctx, x, y, w, k, color) {
    ctx.fillStyle = 'rgba(18,14,34,0.8)'; ctx.fillRect(x - w / 2, y, w, 4);
    ctx.fillStyle = color; ctx.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, k)), 4);
  }
  function plate(ctx, V, x, y, label, color, size) {
    ctx.font = 'bold ' + (size || 11) + 'px sans-serif';
    const w = ctx.measureText(label).width + 14, h = (size || 11) + 8;
    ctx.fillStyle = 'rgba(24,14,40,0.9)'; ctx.fillRect(x - w / 2, y - h + 5, w, h);
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.strokeRect(x - w / 2, y - h + 5, w, h);
    V.text(label, x, y, size || 11, color, 'center');
  }

  function under(ctx, G, V) {
    const m = G.gm;
    if (!m) return;
    const ground = window.DATA.GROUND, width = G.layout.width;
    if (m.dark) {   // 모든 것을 잃은 빈 공간
      ctx.fillStyle = '#4a4368'; ctx.fillRect(-20, 0, width + 40, V.H);
      ctx.fillStyle = '#8d84b8'; ctx.fillRect(-20, ground, width + 40, 2);
      for (const [px, py, pw] of G.layout.plats) ctx.fillRect(px, py, pw, 2);   // 발판은 선으로만 남음
    }
    if (m.gaps) for (const [a, c] of m.gaps) {
      ctx.fillStyle = '#05030c'; ctx.fillRect(a, ground, c - a, V.H - ground);
      ctx.fillStyle = '#ff6b8a'; ctx.fillRect(a - 2, ground, 3, 12); ctx.fillRect(c - 1, ground, 3, 12);
    }
    if (m.ice) {
      ctx.fillStyle = 'rgba(184,240,255,0.55)';
      for (let x = 0; x < width; x += 40) if (!(m.gaps && m.gaps.some(([a, c]) => x + 26 > a && x < c))) ctx.fillRect(x, ground, 26, 3);
    }
    if (m.wrap) {
      ctx.globalAlpha = 0.35 + 0.2 * Math.sin(G.frame / 7); ctx.fillStyle = '#c9b8ff';
      ctx.fillRect(0, 0, 8, ground); ctx.fillRect(width - 8, 0, 8, ground); ctx.globalAlpha = 1;
    }
    if (m.pit) {
      ctx.globalAlpha = Math.min(1, m.pit.t / 40); ctx.fillStyle = '#05030c';
      ctx.beginPath(); ctx.ellipse(m.pit.x, ground + 2, 62, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ff6b8a'; ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(m.pit.x + i * 22, ground + 2); ctx.lineTo(m.pit.x + i * 34, ground + 14 + Math.abs(i) * 4); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
    const b = find(G);
    if (b && m.act === 1) {   // 정산기와 칩 더미
      const x = GM.DEVICE_X;
      if (m.broken) {
        ctx.fillStyle = '#4a4058'; ctx.fillRect(x - 22, ground - 10, 18, 10); ctx.fillRect(x + 2, ground - 16, 14, 16); ctx.fillRect(x - 4, ground - 6, 24, 6);
      } else {
        ctx.fillStyle = '#7a2440'; ctx.fillRect(x - 22, ground - 46, 44, 46);
        ctx.fillStyle = '#ffd45e'; ctx.fillRect(x - 24, ground - 50, 48, 6);
        ctx.fillStyle = '#10241c'; ctx.fillRect(x - 16, ground - 40, 32, 18);
        V.text(String(Math.round(m.pot * m.mult)), x, ground - 27, 10, '#8be8a8', 'center');
        ctx.fillStyle = Math.floor(G.frame / 20) % 2 ? '#ff6b8a' : '#ffd45e'; ctx.beginPath(); ctx.arc(x, ground - 11, 6, 0, Math.PI * 2); ctx.fill();
        const n = Math.min(36, Math.ceil(m.pot / 25));
        for (let i = 0; i < n; i++) chip(ctx, x + (i % 2 ? 1 : -1) * (34 + Math.floor(i / 12) * 14), ground - 3 - (Math.floor(i / 2) % 6) * 4, 7, ['#d8414f', '#3f7fd8', '#2f9e6b'][i % 3]);
      }
    }
    if (m.act === 3) for (const e of m.echoNow) V.echo(e);
  }

  // 보스 머리 위: 작게 보이는 표시만 (화면 밖으로 나갈 수 있음)
  function over(ctx, G, V) {
    const m = G.gm, b = m && find(G);
    if (!b) return;
    const top = b.y - b.h * b.scale;
    if (m.act === 0) {
      for (let i = 0; i < GM.DEBT_MAX; i++) { ctx.fillStyle = i < m.debt ? '#ff6b8a' : '#3a3454'; ctx.fillRect(b.x - 20 + i * 11, top - 11, 8, 8); }
      if (m.bet) chip(ctx, b.x, top - 24, 12, '#d8414f');
    }
  }

  // 지금 막의 상황은 화면 위쪽 가운데에 늘 보이게
  function screen(ctx, G, V) {
    const m = G.gm, b = m && find(G);
    if (!b) return;
    const x = V.W / 2;
    if (m.warp) {
      ctx.save(); ctx.globalAlpha = 0.08; ctx.fillStyle = m.warpNow > 1 ? '#ff6b8a' : '#6bd8ff'; ctx.fillRect(0, 0, V.W, V.H); ctx.restore();
    }
    if (m.act === 0) {
      if (m.bet) {
        const label = m.bet.seq.map((s, i) => (i < m.bet.i ? '✔ ' : '') + GM.LABEL[s]).join(' → ');
        plate(ctx, V, x, 66, '보스의 예측: ' + label + '  (다르게 움직여!)', '#ffe45c', 13);
        bar(ctx, x, 74, 160, m.bet.t / (m.bet.seq.length > 1 ? 260 : 190), '#ffe45c');
      } else plate(ctx, V, x, 66, '행운 빚 ' + m.debt + ' / ' + GM.DEBT_MAX + (m.invert > 0 ? '  — 확률 역전 중!' : '  (때려서 빚을 쌓아)'), '#8be8a8', 11);
    }
    if (m.act === 1) plate(ctx, V, x, 66, m.broken ? '정산기가 부서졌다… 복구 중' : m.pot ? '쌓인 칩 ' + m.pot + ' × ' + m.mult.toFixed(1) + ' — 가운데 기계를 때려 정산' : '보스를 때려 칩을 쌓아', '#ffe27a', 12);
    if (m.act === 2) {
      if (m.law) {
        plate(ctx, V, x, 66, '판돈: ' + GM.LAW_NAME[m.law] + ' — 시간 안에 ' + m.lawHits + '/' + GM.LAW_HITS + ' 맞히기', '#c9b8ff', 13);
        bar(ctx, x, 74, 160, m.lawT / 600, '#c9b8ff');
      } else plate(ctx, V, x, 66, '다음 판을 기다리는 중…', '#c9b8ff', 11);
      const lost = [m.gaps && '바닥', m.lowG && '중력', m.warp && (m.warpNow > 1 ? '시간(빨라짐)' : '시간(느려짐)'), m.ice && '마찰력', m.wrap && '경계'].filter(Boolean);
      if (lost.length) V.text('사라진 법칙: ' + lost.join(' · '), x, 92, 10, '#c9b8ff', 'center');
    }
    if (m.act === 3) plate(ctx, V, x, 66, '되감기까지 ' + Math.ceil((GM.LOOP - m.k) / 60) + '초' + (m.cycle ? ' — 지난 나와 동시에 때려!' : ' — 지금 움직임이 분신이 된다'), '#9ff3ff', 12);
  }

  window.GAMBLER_VIEW = { under, over, screen };
})();
