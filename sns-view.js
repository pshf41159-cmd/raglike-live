/* SNS 추랑이 보스전의 그림: 옥상, 거대한 휴대폰 화면, 링 조명, 사진·하트·게시물·이름표, 생방송, 마지막 장면.
   view.js가 under(무대 뒤) → over(캐릭터 위) → screen(화면 좌표) → top(HUD까지 덮음) 순서로 부릅니다. 무대 폭은 화면 폭(640)과 같습니다. */
(function () {
  'use strict';
  const INK = '#24123c', TAU = Math.PI * 2, PINK = '#ff5c9d';
  const SCR = { x: 150, y: 54, w: 340, h: 170 };
  const find = (G) => G.foes.find((f) => f.kind === 'sns' && (f.hp > 0 || f.state === 'down'));
  const ground = () => window.DATA.GROUND;
  const lerp = (a, b, k) => a + (b - a) * k;
  const hash = (i, n) => ((i * 7919 + 104729) % n);

  // ---------- 작은 그리기 도구 ----------
  function spr(ctx, V, name, x, y, o) {   // y는 발밑
    const im = V.img('foes/' + name);
    if (!V.ready(im)) return;
    const s = (o && o.s) || 1, w = (o && o.w) || im.width * s, h = (o && o.h) || im.height * s;
    ctx.save(); ctx.translate(Math.round(x), Math.round(y - h / 2));
    if (o && o.rot) ctx.rotate(o.rot);
    if (o && o.flip) ctx.scale(-1, 1);
    if (o && o.a !== undefined) ctx.globalAlpha *= o.a;
    ctx.drawImage(im, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  // 밝은 바탕 위의 글씨(테두리 없이)
  function ink(ctx, t, x, y, size, color, align) { ctx.font = 'bold ' + size + 'px sans-serif'; ctx.textAlign = align || 'center'; ctx.fillStyle = color || INK; ctx.fillText(t, x, y); }
  function line(ctx, x0, y0, x1, y1, color, w) { ctx.strokeStyle = color; ctx.lineWidth = w || 2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
  function disc(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); ctx.fill(); }
  function pill(ctx, x, y, w, h, r, fill, edge) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); }
  }
  function heartPath(ctx, x, y, r) {
    ctx.beginPath(); ctx.moveTo(x, y + r * 0.9);
    ctx.bezierCurveTo(x - r * 1.5, y - r * 0.05, x - r * 0.85, y - r * 1.15, x, y - r * 0.42);
    ctx.bezierCurveTo(x + r * 0.85, y - r * 1.15, x + r * 1.5, y - r * 0.05, x, y + r * 0.9);
    ctx.closePath();
  }
  function star(ctx, x, y, r, fill) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * 0.45 : r; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  }
  // 사진 한 장(즉석 사진 틀). cx는 가운데, y는 위.
  function card(ctx, V, n, cx, y, w, h, o) {
    ctx.save(); ctx.translate(cx, y);
    ctx.fillStyle = INK; ctx.fillRect(-w / 2 - 2, -2, w + 4, h + 4);
    ctx.fillStyle = '#fffaf2'; ctx.fillRect(-w / 2, 0, w, h);
    const b = Math.max(2, w * 0.045), foot = Math.max(3, h * 0.08);
    const im = V.img('foes/snph-' + n);
    if (V.ready(im)) ctx.drawImage(im, -w / 2 + b, b, w - b * 2, Math.max(1, h - b - foot));
    else { ctx.fillStyle = '#3a3470'; ctx.fillRect(-w / 2 + b, b, w - b * 2, h - b - foot); }
    if (o && o.tint) { ctx.fillStyle = o.tint; ctx.fillRect(-w / 2, 0, w, h); }
    ctx.restore();
  }

  // ---------- 배경 ----------
  function backdrop(ctx, G, V, m) {
    const bg = V.img('bg/rooftop'), g = ground();
    if (V.ready(bg)) ctx.drawImage(bg, -40, (m.sink ? 3 : 0), 720, 360);
    else { ctx.fillStyle = '#1b1438'; ctx.fillRect(-40, 0, 720, 360); }
    if (m.lights < 1) {   // 노란 전구가 꺼지고, 온 동네가 생방송
      ctx.fillStyle = 'rgba(8,6,24,' + 0.42 * (1 - m.lights) + ')'; ctx.fillRect(-40, 0, 720, 360);
    }
    if (m.city > 0) {
      ctx.save(); ctx.globalAlpha = m.city * (m.hush ? 0.25 : 0.85);
      for (let i = 0; i < 26; i++) {
        const left = i % 2 === 0, x = (left ? 14 : 540) + hash(i, 96), y = 60 + hash(i * 3, 150), lit = (G.frame + i * 17) % 140 < 120;
        ctx.fillStyle = lit ? '#ff8fc7' : '#7a3d6e'; ctx.fillRect(x, y, 10, 7);
        ctx.fillStyle = '#fff'; ctx.fillRect(x + 1, y + 1, 3, 2);
      }
      ctx.restore();
    }
    if (m.pink > 0) {   // 바닥을 달리는 분홍 조명
      ctx.save(); ctx.globalAlpha = m.pink * (m.hush ? 0.15 : 0.7);
      for (let i = 0; i < 12; i++) { const x = ((i * 58 + G.frame * 2.2) % 700) - 30; ctx.fillStyle = PINK; ctx.fillRect(x, g + 8 + (i % 3) * 12, 26, 3); }
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(255,200,230,0.22)'; ctx.fillRect(0, g, 640, 2);
  }

  // ---------- 거대한 휴대폰 화면 ----------
  function miniStage(ctx, G, V, m, b, mode) {
    const s = 0.5, g = ground();
    ctx.save(); ctx.translate(SCR.x + SCR.w / 2 - 320 * s, SCR.y + SCR.h - 12 - g * s); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(0, g, 640, 4);
    const p = G.player;
    if (b && !m.hidden) spr(ctx, V, 'sns-' + (b.forcePose || 'normal'), b.x, b.y, { s: 1.15, flip: b.dir < 0 });
    if (!p.hidden) V.echo({ x: p.x, y: p.y, facing: p.facing, swing: !!p.attack, flat: true });
    ctx.restore();
    void mode;
  }
  function post(ctx, V, kind, t, views) {
    const { x, y, w, h } = SCR, slide = Math.max(0, 1 - t / 14) * h;
    ctx.save(); ctx.translate(0, slide);
    const n = { flat: 2, heart: 3, bat: 2, tag: 3, rewind: 1, face: 2, cake: 0, today: 4 }[kind];
    if (kind === 'cake') { spr(ctx, V, 'snp-cake', x + w / 2, y + h - 40, { s: 2.4 }); V.text('어제의 딸기케이크', x + w / 2, y + 30, 13, '#fff', 'center'); }
    else if (kind === 'bat') {
      spr(ctx, V, 'sns-down', x + w / 2 + Math.min(40, t * 3), y + h - 44, { s: 1.6, rot: t * 0.2 });
      V.text('깡!', x + w / 2 - 90, y + 80, 34, '#fff2a8', 'center'); V.text('떨어지는 추랑이 받아치기', x + w / 2, y + 30, 13, '#fff', 'center');
    } else {
      card(ctx, V, n || 1, x + w / 2, y + 36, 80, 112);
      V.text({ flat: '사진에 깔린 추랑이', heart: '하트가 얼굴에', tag: '자기를 태그함', rewind: '되감기 망치', face: '종이 뚫은 얼굴' }[kind] || '오늘의 사진', x + w / 2, y + 24, 13, '#fff', 'center');
    }
    V.text('▶ 조회 ' + views.toLocaleString(), x + w / 2, y + h - 8, 11, '#ffd3ea', 'center');
    ctx.restore();
  }
  function screen(ctx, G, V, m, b) {
    if (m.screen <= 0 || m.shatter > 0) return;
    const { x, y, w, h } = SCR;
    ctx.save(); ctx.globalAlpha = m.screen;
    pill(ctx, x - 9, y - 7, w + 18, h + 14, 14, '#110a24', '#6b4a8f');
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    const grd = ctx.createLinearGradient(x, y, x, y + h);
    grd.addColorStop(0, '#2b1c55'); grd.addColorStop(1, '#5a2b63');
    ctx.fillStyle = grd; ctx.fillRect(x, y, w, h);
    const video = m.move === 'video';
    if (m.paused) {
      miniStage(ctx, G, V, m, b);
      ctx.fillStyle = 'rgba(8,6,20,0.62)'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#fff'; ctx.fillRect(x + w / 2 - 20, y + 50, 13, 46); ctx.fillRect(x + w / 2 + 7, y + 50, 13, 46);
      V.text('일시 정지', x + w / 2, y + 132, 18, '#fff', 'center');
    } else if (m.highlight) {
      const i = Math.floor(G.frame / 56) % Math.max(1, m.clips.length);
      post(ctx, V, m.clips[i] || 'today', 14 + (G.frame % 56), m.views);
      V.text('오늘의 하이라이트', x + 62, y + 14, 12, '#ffd45e', 'center');
    } else if (video && m.data.on !== undefined) {
      miniStage(ctx, G, V, m, b);
      V.text('요즘 유행하는 망치 피하기 챌린지', x + w / 2, y + 22, 13, '#fff', 'center');
      if (m.data.comments) { pill(ctx, x + 14, y + 40, 190, 22, 8, 'rgba(12,8,28,0.82)'); V.text('“망치 하나도 못 피하는데?”', x + 22, y + 55, 11, '#ffd3ea', 'left'); pill(ctx, x + 60, y + 68, 210, 22, 8, 'rgba(12,8,28,0.82)'); V.text('“한 번만 더 해 줘 ㅋㅋㅋㅋ”', x + 68, y + 83, 11, '#cfe0ff', 'left'); }
      if (m.state === 'rewind') V.text('◀◀', x + w - 34, y + 44, 20, '#cfd6ff', 'center');
    } else if (m.live && m.post.t > 80) {
      miniStage(ctx, G, V, m, b);
      for (let i = 0; i < 3; i++) V.text(['ㅋㅋㅋㅋ', '망치 각', '추랑이 또 맞음?'][(Math.floor(G.frame / 70) + i) % 3], x + w - 8, y + 24 + i * 15, 10, '#ffd3ea', 'right');
      pill(ctx, x + 8, y + 8, 42, 16, 5, '#ff2f52'); V.text('LIVE', x + 29, y + 20, 11, '#fff', 'center');
    } else if (m.post.t < 100 && (m.clips.length || m.post.kind === 'cake')) post(ctx, V, m.post.kind, m.post.t, m.views);
    else card(ctx, V, 1 + Math.floor(G.frame / 190) % 3, x + w / 2, y + 16, 100, 140);
    // 좋아요
    const beat = m.likeT > 0 ? 1 + 0.5 * (m.likeT / 30) : 1;
    ctx.fillStyle = PINK; heartPath(ctx, x + 18, y + h - 14, 7 * beat); ctx.fill();
    V.text(String(m.likes.toLocaleString()), x + 30, y + h - 9, 11, '#fff', 'left');
    ctx.restore();
    if (m.crack) {   // 둥근 균열
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.5;
      const c = m.crack;
      for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + 0.3, r = 30 + hash(i, 34); line(ctx, c.x, c.y, c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, 'rgba(255,255,255,0.85)', 1.5); }
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(c.x, c.y, 18, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(c.x, c.y, 34, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }
  function shards(ctx, G, V, m) {   // 화면이 수천 장의 작은 사진으로
    if (!m.shatter) return;
    const t = m.shatter;
    for (let i = 0; i < 150; i++) {
      const x0 = SCR.x + (i % 15) * 23 + 8, y0 = SCR.y + Math.floor(i / 15) * 17 + 4;
      const vx = (hash(i, 41) - 20) * 0.09, y = y0 + t * (0.4 + hash(i, 13) * 0.08) + t * t * 0.006;
      if (y > 370) continue;
      card(ctx, V, 1 + i % 4, x0 + vx * t, y, 13, 17);
    }
    void G;
  }

  // ---------- 무대 소품 ----------
  function props(ctx, G, V, m) {
    const g = ground();
    spr(ctx, V, 'snp-pots', 34, g + 2, { s: 0.8 }); spr(ctx, V, 'snp-pots', 612, g + 2, { s: 0.7, flip: true });
    if (!m.live && !m.snow) {
      spr(ctx, V, 'snp-ringlight', 262, g + 1);
      if (m.data.tripod === undefined) spr(ctx, V, 'snp-tripod', 418, g + 1, { s: 0.9 });
      for (let i = 0; i < 7; i++) { ctx.save(); ctx.translate(86 + i * 13 + hash(i, 9), g - 4 - hash(i, 5)); ctx.rotate((hash(i, 21) - 10) * 0.07); ctx.fillStyle = '#fffaf2'; ctx.fillRect(-7, -5, 14, 10); ctx.fillStyle = '#7a5a9a'; ctx.fillRect(-5, -4, 10, 6); ctx.restore(); }
    } else if (m.live) {
      ctx.save(); ctx.globalAlpha = m.hush ? 0.15 : 0.32;
      disc(ctx, 40, 190, 60, 'rgba(255,240,250,0.5)'); ctx.restore();
      spr(ctx, V, 'snp-ringlight', 40, g + 1, { s: 1.15 });
    }
  }

  // ---------- 하트 ----------
  function heart(ctx, G, V, o) {
    const g = ground(), pulse = 1 + Math.sin(G.frame / 3) * 0.06;
    if (o.st === 'outline') { ctx.save(); ctx.strokeStyle = '#ff8fc7'; ctx.lineWidth = 2.5; ctx.translate(o.x, o.mode === 'up' ? g - 4 : o.y); ctx.scale(1, o.mode === 'up' ? 0.35 : 1); heartPath(ctx, 0, 0, 22 * pulse); ctx.stroke(); ctx.restore(); return; }
    if (o.st === 'swell' || o.st === 'dimple') {
      const k = o.st === 'swell' ? Math.min(1, (o.t - o.at) / 14) : 1, big = o.big ? 1.6 : 1;
      const w = (20 + 40 * k) * big, h = (10 + 28 * k) * big;
      spr(ctx, V, o.st === 'dimple' ? 'snp-dent' : 'snp-heart', o.x, o.mode === 'up' ? g : o.y + h / 2, { w: w * pulse, h });
      if (o.st === 'dimple') V.text('지금!', o.x, (o.mode === 'up' ? g - h : o.y - h / 2) - 6, 10, '#fff', 'center');
      return;
    }
    if (o.st === 'flat') { spr(ctx, V, 'snp-dent', o.x, g + 2, { w: 74, h: 14 }); return; }
    if (o.st === 'shot') { spr(ctx, V, 'snp-heart', o.x, o.y + 18, { w: 38, h: 35, rot: Math.sin(o.t) * 0.2 }); return; }
    if (o.st === 'rise') {
      if (o.mode === 'up') { const h = Math.max(8, o.h); spr(ctx, V, 'snp-heart', o.x, g - Math.max(0, h - 62), { w: 66, h: Math.min(h, 62) }); if (h > 62) { ctx.fillStyle = 'rgba(255,92,157,0.75)'; ctx.fillRect(o.x - 9, g - h + 58, 18, h - 58); } }
      else { for (let i = 1; i < 4; i++) spr(ctx, V, 'snp-heart', o.x - o.dir * i * 14, o.y + 22, { w: 44, h: 42, a: 0.22 }); spr(ctx, V, 'snp-heart', o.x, o.y + 24, { w: 52, h: 48, rot: o.dir * 0.25 }); }
    }
  }

  // ---------- 게시물 ----------
  function post3(ctx, G, V, o) {
    const g = ground(), h = o.y1 - o.y0, shake = o.shake > 0 ? Math.sin(o.shake * 2) * 3 : 0;
    ctx.save();
    ctx.translate(o.x + shake, o.y0 + o.slide);
    if (o.st === 'crumple') { const k = Math.min(1, (o.t - o.at) / 24); ctx.globalAlpha = 1 - k; ctx.rotate(k * o.dir * 0.3); ctx.scale(Math.max(0.1, 1 - k * 0.8), 1 - k * 0.3); }
    const w = o.w;
    ctx.fillStyle = INK; ctx.fillRect(-w / 2 - 2, -2, w + 4, h + 4);
    ctx.fillStyle = o.st === 'pinned' ? '#fff3c9' : '#fdf6ff'; ctx.fillRect(-w / 2, 0, w, h);
    disc(ctx, -w / 2 + 9, 8, 5, PINK);
    ctx.fillStyle = '#c8bfe0'; ctx.fillRect(-w / 2 + 18, 5, 42, 3); ctx.fillRect(-w / 2 + 18, 10, 26, 2);
    const top = 16, ph = h - top - 4;
    if (ph > 6) {
      ctx.fillStyle = { cake: '#ffd9e6', roof: '#2b2a5e', hammer: '#cdeadb', foot: '#e9dcff', today: '#ffe7b8' }[o.pic] || '#ffd9e6'; ctx.fillRect(-w / 2 + 4, top, w - 8, ph);
      ctx.save(); ctx.beginPath(); ctx.rect(-w / 2 + 4, top, w - 8, ph); ctx.clip();
      if (o.pic === 'cake') spr(ctx, V, 'snp-cake', 0, top + ph, { s: Math.min(1.5, ph / 34) });
      else if (o.pic === 'roof') { for (let i = 0; i < 9; i++) { ctx.fillStyle = '#ffd45e'; ctx.fillRect(-w / 2 + 12 + i * 12, top + 6 + hash(i, 14), 4, 4); } }
      else spr(ctx, V, o.pic === 'hammer' ? 'sns-run' : o.pic === 'foot' ? 'sns-lie' : 'sns-cheer', 0, top + ph + 6, { s: 0.9 });
      ctx.restore();
    }
    if (o.print) {   // 종이 너머의 얼굴 자국
      ctx.save(); ctx.globalAlpha = 0.75; spr(ctx, V, 'sns-hurt', 0, h / 2 + 24, { s: 0.85 }); ctx.restore();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, h / 2, 22, 20, 0, 0, TAU); ctx.stroke();
      for (let i = 0; i < o.print.hits; i++) line(ctx, -18 + i * 10, h / 2 - 22, -8 + i * 10, h / 2 - 10, INK, 2);
    }
    ctx.restore();
    if (o.st === 'slow' || o.st === 'fast' || o.st === 'back' || o.st === 'hold') {
      const bx = o.x + o.dir * (o.w / 2 + 9), by = o.band === 'low' ? g - 13 : g - 33;
      pill(ctx, bx - 9, by - 11, 18, 22, 4, '#fff', INK);
      ctx.fillStyle = '#ffd45e'; ctx.beginPath(); ctx.moveTo(bx - 5, by - 7); ctx.lineTo(bx + 5, by - 7); ctx.lineTo(bx + 5, by + 7); ctx.lineTo(bx, by + 3); ctx.lineTo(bx - 5, by + 7); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke();
    }
  }

  // ---------- 사진 ----------
  function photo(ctx, G, V, m, o) {
    const g = ground(), n = o.shot || 1;
    if (o.st === 'hang') { card(ctx, V, n, o.x, o.y + Math.sin(G.frame / 7) * 2, o.w, o.h); }
    else if (o.st === 'fall') { ctx.save(); ctx.globalAlpha = 0.3; card(ctx, V, n, o.x, o.y - 30, o.w, o.h); ctx.restore(); card(ctx, V, n, o.x, o.y, o.w, o.h); }
    else if (o.st === 'topple') {
      ctx.save(); const px = o.x + o.dir * o.w / 2; ctx.translate(px, g); ctx.rotate(o.dir * o.ang); ctx.translate(-px, -g);
      card(ctx, V, n, o.x, o.y, o.w, o.h); ctx.restore();
    } else if (o.st === 'flat') {
      const w = o.to - o.from;
      ctx.fillStyle = INK; ctx.fillRect(o.from - 2, g - 13, w + 4, 15);
      ctx.fillStyle = '#fffaf2'; ctx.fillRect(o.from, g - 11, w, 11);
      ctx.fillStyle = '#7a5a9a'; ctx.fillRect(o.from + 8, g - 9, w - 20, 6);
      for (const bx of o.bumps || []) { disc(ctx, bx, g - 13, 15, '#fffaf2'); disc(ctx, bx - 9, g - 26, 4, '#fffaf2'); disc(ctx, bx + 9, g - 26, 4, '#fffaf2'); line(ctx, bx - 5, g - 16, bx - 3, g - 16, INK, 2); line(ctx, bx + 3, g - 16, bx + 5, g - 16, INK, 2); }
      if (o.under) { const fx = o.dir > 0 ? o.to + 4 : o.from - 4, k = Math.sin(G.frame / 3) * 3; disc(ctx, fx, g - 6 + k, 5, '#ffd9e6'); disc(ctx, fx + o.dir * 9, g - 6 - k, 5, '#ffd9e6'); }
    } else if (o.st === 'rip') {
      const k = o.age / 34;
      for (const d of [-1, 1]) { ctx.save(); ctx.globalAlpha = 1 - k; ctx.translate(o.x + d * (6 + k * 40), (o.from !== undefined ? g - 30 : o.y + o.h / 2) + k * k * 50); ctx.rotate(d * k * 1.4); ctx.beginPath(); ctx.rect(d < 0 ? -o.w / 2 : 0, -o.h / 2, o.w / 2, o.h); ctx.clip(); card(ctx, V, n, 0, -o.h / 2, o.w, o.h); ctx.restore(); }
    } else if (o.st === 'ramp') {
      ctx.save(); ctx.translate(o.x, g); ctx.transform(1, 0, -o.dir * 0.95, 0.56, 0, 0); card(ctx, V, n, 0, -o.h, o.w, o.h); ctx.restore();
      V.text('경사', o.x + o.dir * 20, g - 68, 10, '#aef7e6', 'center');
    } else if (o.st === 'taut') {
      const k = m.state === 'stretch' ? 1.75 : 1, j = m.state === 'stretch' ? Math.sin(G.frame) * 1.5 : 0;
      card(ctx, V, n, o.x + j, o.y, o.w * k, o.h);
      if (k > 1) for (const d of [-1, 1]) { disc(ctx, o.x + d * (o.w * k / 2 + 8), o.y + o.h / 2, 10, '#ffd9c8'); line(ctx, o.x + d * (o.w * k / 2 + 16), o.y + o.h / 2, o.x + d * (o.w * k / 2 + 40), o.y + o.h / 2, '#ffd9c8', 10); }
    } else if (o.st === 'slide') { card(ctx, V, n, o.x - Math.sign(o.vx) * 18, o.y, o.w, o.h, { tint: 'rgba(40,20,60,0.45)' }); card(ctx, V, n, o.x, o.y, o.w, o.h); }
    else if (o.st === 'fade') { ctx.save(); ctx.globalAlpha = Math.max(0, 1 - o.age / 30); card(ctx, V, n, o.x, o.y, o.w, o.h); ctx.restore(); }
    else { card(ctx, V, n, o.x, o.y, o.w, o.h, o.st === 'pinned' ? { tint: 'rgba(255,212,94,0.18)' } : null); }
    // ★ 저장 표시
    if (o.save && (o.st === 'stand' || o.st === 'pinned')) star(ctx, o.x, o.y - 4, 10, o.st === 'pinned' ? '#ffd45e' : '#fffaf2');
  }

  // ---------- 채팅 말풍선(발판) ----------
  function chat(ctx, V, o) {
    pill(ctx, o.x, o.y, o.w, o.h, 8, o.w > 200 ? 'rgba(255,240,250,0.96)' : 'rgba(236,228,255,0.94)', INK);
    ink(ctx, o.text, o.x + o.w / 2, o.y + o.h / 2 + o.size * 0.36, o.size, INK);
  }

  // ---------- 초점·이름표 ----------
  function focus(ctx, G, f, w, h) {
    const color = f.lock ? '#6dff9a' : '#ffffff', s = f.lock ? 1 : 1.08 + Math.sin(G.frame / 4) * 0.06;
    const hw = w / 2 * s, hh = h / 2 * s;
    ctx.strokeStyle = color; ctx.lineWidth = 2.5;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.beginPath(); ctx.moveTo(f.x + sx * hw, f.y + sy * (hh - 13)); ctx.lineTo(f.x + sx * hw, f.y + sy * hh); ctx.lineTo(f.x + sx * (hw - 13), f.y + sy * hh); ctx.stroke(); }
    ctx.lineWidth = 1; ctx.strokeRect(f.x - 5, f.y - 5, 10, 10);
  }
  function tag(ctx, G, V, o) {
    const p = G.player, w = o.text.length * 11 + 12;
    if (o.st === 'on') {
      const t = o.on === 'rag' ? p : o.on, ty = o.on === 'rag' ? p.y - p.h - 2 : t.y + 20;
      ctx.setLineDash([3, 3]); line(ctx, o.x, o.y + 9, t.x, ty, '#fff', 1.5); ctx.setLineDash([]);
    }
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.spin || 0);
    pill(ctx, -w / 2, -10, w, 20, 6, '#fff', INK); ink(ctx, o.text, 0, 5, 12, '#3b5bd6');
    ctx.restore();
  }

  // ---------- 붙잡힌 라그 ----------
  function heldRag(ctx, G, V, m) {
    const h = m.held, p = G.player;
    if (!h) return;
    ctx.save(); ctx.translate(Math.round(p.x), Math.round(p.y));
    if (h.rot) { ctx.translate(0, -20); ctx.rotate(h.rot); ctx.translate(0, 20); }
    ctx.scale(h.sx, h.sy);
    V.echo({ x: 0, y: 0, facing: p.facing, flat: true });
    ctx.restore();
  }

  function under(ctx, G, V) {
    const m = G.sx, b = find(G);
    if (!m || !b) return;
    backdrop(ctx, G, V, m);
    screen(ctx, G, V, m, b);
    props(ctx, G, V, m);
    const g = ground();
    for (const o of m.objs) {
      if (o.k === 'chat') chat(ctx, V, o);
      else if (o.k === 'heart' && (o.st === 'outline' || o.st === 'swell' || o.st === 'dimple')) heart(ctx, G, V, o);
      else if (o.k === 'photo' && o.st === 'stair') { card(ctx, V, o.shot || 1, o.x, o.y, o.w - 8, o.h); ctx.fillStyle = '#aef7e6'; ctx.fillRect(o.x - o.w / 2 + 6, g - o.step, o.w - 12, 3); }
    }
    const d = m.data;
    if (d.ramp) {   // 길고 높은 경사로
      const foot = d.ramp.high + d.ramp.dir * 340;
      ctx.fillStyle = '#fdf6ff'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(d.ramp.high, g - 118); ctx.lineTo(foot, g); ctx.lineTo(d.ramp.high, g); ctx.closePath(); ctx.fill(); ctx.stroke();
      for (let i = 1; i < 6; i++) line(ctx, lerp(d.ramp.high, foot, i / 6), lerp(g - 118, g, i / 6), lerp(d.ramp.high, foot, i / 6), g, '#c8bfe0', 2);
    }
    if (d.big && d.big.r) {   // 떨어질 자리의 거대한 하트
      const k = 1 + Math.sin(G.frame / 4) * 0.04;
      if (d.big.flat) spr(ctx, V, 'snp-dent', d.big.x, g + 6, { w: d.big.r * 1.5, h: 20 });
      else spr(ctx, V, 'snp-heart', d.big.x, g + 2, { w: d.big.r * 1.1 * k, h: d.big.r });
    }
    if (m.state === 'dive' && b.hp > 0) { const q = Math.min(1, (m.len - m.st) / m.len); ctx.fillStyle = 'rgba(8,4,20,' + (0.2 + q * 0.3) + ')'; ctx.beginPath(); ctx.ellipse(b.x, g + 3, 14 + q * 44, 4 + q * 7, 0, 0, TAU); ctx.fill(); }
    if (d.dent) { ctx.fillStyle = 'rgba(8,4,20,0.5)'; ctx.beginPath(); ctx.ellipse(d.dent, g + 4, 40, 7, 0, 0, TAU); ctx.fill(); }
    if (d.flip) for (let x = 20; x < 640; x += 40) { ctx.save(); ctx.translate(x, g + 4 - Math.sin((30 - d.flip) / 30 * Math.PI) * 16); ctx.scale(1, Math.cos((30 - d.flip) / 5)); ctx.fillStyle = '#6b4a8f'; ctx.fillRect(-17, -4, 34, 8); ctx.restore(); }
    if (d.trail) { ctx.save(); ctx.lineCap = 'round'; line(ctx, d.trail.x0, d.trail.y0, b.x, b.y - 26, 'rgba(255,92,157,0.55)', 18); line(ctx, d.trail.x0, d.trail.y0, b.x, b.y - 26, 'rgba(255,220,240,0.8)', 6); ctx.restore(); }
    if (d.wrap) { ctx.save(); ctx.globalAlpha = 0.7; spr(ctx, V, 'snp-heart', b.x, b.y + 14, { w: 96, h: 90 }); ctx.restore(); }
  }

  function over(ctx, G, V) {
    const m = G.sx, b = find(G);
    if (!m || !b) return;
    const g = ground(), p = G.player, d = m.data;
    for (const o of m.objs) {
      if (o.k === 'post') post3(ctx, G, V, o);
      else if (o.k === 'tile') { ctx.save(); ctx.translate(o.x, g - 8 - Math.abs(Math.sin(o.t / 3)) * 10); ctx.rotate(Math.sin(o.t / 2) * 0.5); ctx.fillStyle = INK; ctx.fillRect(-13, -9, 26, 18); ctx.fillStyle = '#8b6bb0'; ctx.fillRect(-11, -7, 22, 14); ctx.restore(); }
    }
    for (const o of m.objs) if (o.k === 'photo' && o.st !== 'stair') photo(ctx, G, V, m, o);
    for (const o of m.objs) if (o.k === 'heart' && !(o.st === 'outline' || o.st === 'swell' || o.st === 'dimple')) heart(ctx, G, V, o);
    heldRag(ctx, G, V, m);
    // 녹화 중 때린 라그의 모습(되감기·반복에서 다시 칩니다)
    if (d.ghost) V.echo({ x: d.ghost.x, y: d.ghost.y, facing: d.ghost.facing, swing: true });
    if (d.hx !== undefined && (m.state === 'aim' || m.state === 'pull')) { ctx.save(); ctx.translate(d.hx, g - 4); ctx.scale(1, 0.4); ctx.strokeStyle = '#ff8fc7'; ctx.lineWidth = 3; heartPath(ctx, 0, 0, 24); ctx.stroke(); ctx.restore(); }
    for (const o of m.objs) if (o.k === 'tag') tag(ctx, G, V, o);
    if (d.focus) focus(ctx, G, d.focus, 78, 96);
    for (const f of d.focuses || []) focus(ctx, G, f, 70, 88);
    if (d.face) focus(ctx, G, d.face, 108, 92);
    if (d.phone) { ctx.save(); ctx.translate(d.phone.x, d.phone.y - 6); ctx.rotate(-0.3); pill(ctx, -12, -7, 24, 13, 3, '#ffb6d5', INK); disc(ctx, -6, -1, 2.5, INK); ctx.restore(); V.text('휴대폰', d.phone.x, d.phone.y - 18, 9, '#fff', 'center'); }
    if (d.tripod !== undefined) {   // 촬영 중인 삼각대
      spr(ctx, V, 'snp-tripod', d.tripod, g + 1);
      if (d.on && G.frame % 30 < 20) { disc(ctx, d.tripod - 14, g - 86, 4, '#ff2f52'); V.text('REC', d.tripod + 4, g - 82, 9, '#ff2f52', 'center'); }
    }
    if (d.pinch) {   // 두 손가락과 양옆에서 접히는 앨범
      const lx = lerp(-4, d.pinch.x, d.pinch.k), rx = lerp(644, d.pinch.x, d.pinch.k);
      for (const [a, z] of [[0, lx], [rx, 640]]) { if (z - a < 1) continue; ctx.fillStyle = 'rgba(255,246,232,0.95)'; ctx.fillRect(a, g - 140, z - a, 140); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(a, g - 140, z - a, 140); for (let y = g - 126; y < g; y += 34) line(ctx, a + 6, y, z - 6, y, '#d9c9b0', 2); }
      const bob = Math.sin(G.frame / 5) * 3;
      for (const [x, dir] of [[Math.max(22, lx) + bob, 1], [Math.min(618, rx) - bob, -1]]) { disc(ctx, x, g - 160, 13, '#ffd9c8'); line(ctx, x, g - 160, x - dir * 34, g - 186, '#ffd9c8', 20); }
      ctx.setLineDash([5, 5]); line(ctx, d.pinch.x, g - 140, d.pinch.x, g, PINK, 1.5); ctx.setLineDash([]);
    }
    // 등장: 진짜 라그의 흰 선택 테두리
    if (m.select) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.lineDashOffset = -G.frame / 2; ctx.strokeRect(p.x - 18, p.y - p.h - 12, 36, p.h + 16); ctx.setLineDash([]); ctx.lineDashOffset = 0; }
    if (m.sticker && !p.hidden) card(ctx, V, 4, p.x + p.facing * 15, p.y - 26, 8, 11);
    if (m.pile > 0) {   // 오늘 찍은 사진 더미
      for (let i = 0; i < 46; i++) {
        const spread = (hash(i, 101) - 50) * 1.6, high = Math.max(0, 1 - Math.abs(spread) / 86) * 30 * m.pile;
        ctx.save(); ctx.translate(b.x + spread + (m.pile < 1 ? 0 : 0), g + 4 - hash(i, 17) / 17 * high); ctx.rotate((hash(i, 29) - 14) * 0.09);
        card(ctx, V, 1 + i % 3, 0, -9, 14, 18); ctx.restore();
      }
      if (m.cine && b.y > g) card(ctx, V, 1, b.x + 6, b.y - b.h - 16, 14, 17);   // 머리 위에 얹힌 사진
    }
  }

  function screenLayer(ctx, G, V) {
    const m = G.sx, b = find(G);
    if (!m || !b) return;
    shards(ctx, G, V, m);
    if (m.snow) {   // 오늘 찍은 사진이 눈처럼
      for (let i = 0; i < 34; i++) {
        const x = (hash(i, 613) + Math.sin((m.snow + i * 30) / 40) * 14) % 640, y = ((m.snow * (0.5 + hash(i, 7) * 0.1) + hash(i, 419)) % 400) - 30;
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin((m.snow + i * 11) / 22) * 0.6); ctx.globalAlpha = 0.9; card(ctx, V, 1 + i % 4, 0, -6, 10, 13); ctx.restore();
      }
    }
    if (m.seek) {   // 큰 영상의 재생 막대: 손가락이 끄는 방향과 반복 구간
      const x = 140, w = 360, y = 236, s = m.seek;
      pill(ctx, x - 12, y - 12, w + 24, 24, 10, 'rgba(12,8,28,0.82)');
      ctx.fillStyle = '#5a5080'; ctx.fillRect(x, y - 3, w, 6);
      ctx.fillStyle = PINK; ctx.fillRect(x + s.a * w, y - 3, (s.b - s.a) * w, 6);
      for (const [v, dir] of [[s.a, 1], [s.b, -1]]) { const hx = x + v * w; line(ctx, hx, y - 9, hx, y + 9, '#fff', 3); line(ctx, hx, y - 9, hx + dir * 6, y - 9, '#fff', 3); line(ctx, hx, y + 9, hx + dir * 6, y + 9, '#fff', 3); }
      const hx = x + s.pos * w;
      disc(ctx, hx, y, 8, '#fff'); disc(ctx, hx, y + 17, 7, '#ffd9c8'); line(ctx, hx, y + 17, hx - s.dir * 6, y + 34, '#ffd9c8', 11);
      V.text(s.dir > 0 ? '▶▶' : '◀◀', hx + s.dir * 24, y + 22, 14, '#fff', 'center');
    }
    if (m.comment) { pill(ctx, 186, 180, 268, 34, 12, 'rgba(255,255,255,0.95)', INK); ink(ctx, '💬 근데 진짜 라그랑 친한 거 맞음?', 320, 202, 13, INK); }
    for (let i = 0; i < Math.min(9, m.noti); i++) { const y = 44 + i * 22; pill(ctx, 470, y, 160, 19, 6, 'rgba(255,255,255,0.92)', INK); ink(ctx, '띵  ♥ ' + (m.noti * 137 + i * 53) + '명이 좋아해요', 550, y + 14, 10, INK); }
    if (m.card) {
      const k = Math.min(1, m.card.t / 8), w = (m.card.n === 4 ? 170 : 108) * (0.7 + 0.3 * k), h = w * 1.36;
      card(ctx, V, m.card.n, 320, 150 - h / 2, w, h);
      if (m.card.n !== 4) V.text(['', '라그가 눈을 감음', '망치가 얼굴을 가림', '추랑이가 반쯤 잘림'][m.card.n], 320, 150 + h / 2 + 18, 12, '#fff', 'center');
    }
    if (m.draft) { pill(ctx, 232, 60, 176, 236, 16, '#fdf6ff', INK); card(ctx, V, 4, 320, 90, 116, 154); ink(ctx, '새 게시물', 320, 80, 12, INK); pill(ctx, 272, 260, 96, 24, 10, '#3b82f6'); V.text('게시하기', 320, 277, 12, '#fff', 'center'); }
    if (m.lastPost) {
      const slide = Math.max(0, 1 - m.lastPost / 14) * 80;
      pill(ctx, 392 + slide, 96, 232, 108, 12, 'rgba(255,255,255,0.96)', INK);
      card(ctx, V, 1, 426 + slide, 104, 52, 74);
      ink(ctx, '오늘 드디어 라그 만났다!', 540 + slide, 126, 12, INK);
      ink(ctx, '추랑이: 우리 진짜 친함.', 540 + slide, 154, 11, '#c2367a');
      ctx.fillStyle = PINK; heartPath(ctx, 408 + slide, 191, 7); ctx.fill(); ink(ctx, '좋아요 1', 438 + slide, 195, 11, INK);
    }
    if (m.timer) V.text(['', '하나', '둘', '셋'][m.timer], 320, 150, 54, m.timer === 1 ? '#ff5c9d' : '#fff', 'center');
    if (m.bubble) {
      const q = m.bubble, at = q.who === 'rag' ? G.player : b, t = q.text;
      const w = Math.min(600, t.length * 12 + 20), x = Math.max(8, Math.min(632 - w, at.x - w / 2)), y = Math.max(26, Math.min(286, at.y - (q.who === 'rag' ? 80 : 92)));
      pill(ctx, x, y, w, 24, 10, q.who === 'rag' ? '#e3f3ff' : '#fff0f7', INK);
      ink(ctx, t, x + w / 2, y + 17, 12, INK);
    }
    if (m.white > 0) { ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.92, m.white / 9) + ')'; ctx.fillRect(0, 0, 640, 360); }
  }

  function top(ctx, G, V) {
    const m = G.sx, b = find(G);
    if (!m || !b) return;
    const c = m.cine;
    if (c && !b.p2 && c.t >= 630 && c.t < 700) {   // 빈 체력바가 왼쪽부터 다시 참
      const k = (c.t - 630) / 70;
      ctx.fillStyle = '#ff2f52'; ctx.fillRect(162, 338, 316 * k, 6);
    }
    if ((b.p2 && m.live && !m.barGone) || (c && c.t >= 630 && !b.p2)) { pill(ctx, 486, 334, 40, 14, 4, '#ff2f52'); V.text('LIVE', 506, 345, 10, '#fff', 'center'); }
  }

  window.SNS_VIEW = { under, over, screen: screenLayer, top };
})();
