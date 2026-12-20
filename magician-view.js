/* 마술사 추랑이 — 무대, 카드 뭉치, 마술, 마지막 장면과 효과음. 그림은 규칙의 상태(G.mg)를 읽기만 합니다.
   그림: assets/foes/mg2-*.png (art-source/mg2-cut.js). */
(function (root) {
  'use strict';

  const INK = '#20152f', GOLD = '#ffe17a', CREAM = '#fff1d6', MID = 320;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const node = typeof module !== 'undefined' && typeof require === 'function';
  const P = () => node ? require('./magician-p2.js') : root.MAGICIAN_P2;
  const M = () => node ? require('./magician.js') : root.MAGICIAN;
  const boss = (G) => G.foes.find((f) => f.kind === 'magician' && f.hp > 0);
  const g = 312;
  const NAMES = ['idle', 'show', 'fan', 'snap', 'hat', 'shock', 'sit', 'cups', 'ringneck', 'boxed', 'catch', 'ceiling', 'fly', 'dead', 'bow', 'dazed', 'lean', 'talk',
    'gfan', 'gpinch', 'gpoint', 'gsnap', 'ggrab', 'glimp', 'finger', 'finger2', 'gun', 'bullet', 'glass', 'envelope', 'cup', 'ball', 'chick', 'ring', 'rings', 'saw',
    'ace', 'back', 'deck', 'bent', 'burst', 'box', 'curtain', 'lamp', 'crack', 'aud', 'screen', 'stand'];

  function line(c, x, y, u, v, color, w) { c.beginPath(); c.moveTo(x, y); c.lineTo(u, v); c.strokeStyle = color; c.lineWidth = w || 2; c.stroke(); }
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
  // (x, y)는 그림의 아래 가운데.
  function art(c, V, name, x, y, o) {
    const im = V.img('foes/mg2-' + name);
    if (!V.ready(im)) return;
    const q = o || {}, s = q.s || 1, w = im.width * s, h = im.height * s;
    c.save();
    if (q.a !== undefined) c.globalAlpha *= q.a;
    c.translate(x, y - h / 2); c.rotate(q.rot || 0); c.scale(q.flip ? -1 : 1, q.sy || 1);
    c.drawImage(im, -w / 2, -h / 2, w, h);
    c.restore();
  }
  function glow(c, x, y, r, color) {
    const gr = c.createRadialGradient(x, y, 2, x, y, r);
    gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function beam(c, x, w, color) {
    c.fillStyle = color;
    c.beginPath(); c.moveTo(x - 8, 0); c.lineTo(x + 8, 0); c.lineTo(x + w, g); c.lineTo(x - w, g); c.closePath(); c.fill();
  }
  const talliesOf = (v) => (v.real.some((x) => x) ? v.real : v.tally);
  const deckHeight = (k) => 30 + k.n * 6 - (k.squash > 8 ? 8 : 0);

  function deck(c, V, k, t) {
    const jit = k.squash > 0 ? Math.sin(k.squash * 2.2) * k.squash / 4 : 0;
    art(c, V, 'stand', k.x, g + 6, { s: 0.8 });
    if (k.n >= 3) art(c, V, 'bent', k.x + jit, g - 20, { s: 0.8 + (k.n - 3) * 0.14, sy: k.squash > 8 ? 0.7 : 1 });
    else for (let i = 0; i <= k.n; i++) art(c, V, 'deck', k.x + (i % 2 ? jit : -jit), g - 20 - i * 7, { sy: k.squash > 8 ? 0.75 : 1 });
    if (k.n > 0) label(c, '×' + k.n, k.x + 44, g - 34 - k.n * 6, 13 + k.n * 2, k.n >= 4 ? '#ff8b9f' : GOLD);
  }

  // ---------- 추랑이 ----------
  function magician(c, G, V) {
    const m = G.mg, b = boss(G), d = m.d, p = G.player;
    const id = M().ACTS[m.act].id;
    let pose = m.pose === 'normal' ? 'idle' : m.pose === 'push' ? 'lean' : m.pose;
    let x = b.x, y = g, rot = 0, sy = 1;
    const trick = d.trick;
    if (trick && m.stun === 0) pose = trick.id === 'cups' && trick.t < 76 ? 'cups' : trick.id === 'gun' ? 'catch' : trick.id === 'saw' && trick.closing ? 'lean' : 'talk';
    const k = m.decks && m.decks.find((q) => Math.abs(q.x - b.x) < 30);
    if (pose === 'sit') y = g - (k ? deckHeight(k) + 8 : 26);
    if (m.launch) {
      const q = m.launch.t / 56;
      x = m.launch.x + Math.sin(q * 9) * 6; y = g - 30 - Math.sin(Math.PI * q) * (60 + m.launch.n * 30); pose = 'fly'; rot = q * Math.PI * 4;
    }
    if (pose === 'ceiling') y = 82;
    if (id === 'intro') {
      const t = m.st;
      if (t < 70) return;                               // 모자에서 나오기 전
      y = g - Math.sin(Math.PI * clamp((t - 70) / 30, 0, 1)) * 50;
    }
    if (id === 'finger' && !(m.cine && m.cine.name === 'ending')) y = g - 40;
    if (m.stun > 0 && pose !== 'boxed') x += Math.sin(m.t * 0.6) * 2;
    if (b.flash > 0 && b.flash % 4 < 2) sy = 0.9;
    art(c, V, pose, x, y + (pose === 'idle' || pose === 'show' ? Math.sin(m.t / 14) * 2 : 0), { flip: p.x > x, rot, sy });
    if (m.stun > 0) label(c, '직접 때려! ' + (4 - m.chops), x, y - 92, 12, '#ff8b9f');
  }

  // ---------- 무대 ----------
  function stage(c, G, V) {
    const m = G.mg;
    const bg = c.createLinearGradient(0, 0, 0, g);
    bg.addColorStop(0, '#1b0d24'); bg.addColorStop(1, '#4a1830');
    c.fillStyle = bg; c.fillRect(0, 0, 640, g);
    art(c, V, 'screen', MID, 196, { s: 0.82 });
    c.fillStyle = '#5a3320'; c.fillRect(0, g, 640, 360 - g);
    for (let i = 0; i < 9; i++) line(c, i * 80 + 10, g + 4, i * 80 - 14, 360, 'rgba(0,0,0,0.3)', 2);
    line(c, 0, g + 1, 640, g + 1, '#d9a352', 3);
    art(c, V, 'curtain', 40, 250); art(c, V, 'curtain', 600, 250, { flip: true });
    for (const x of [130, 510]) { art(c, V, 'lamp', x, 46); beam(c, x, 46, 'rgba(255,225,150,0.06)'); }
  }
  function onScreen(c, G) {
    const m = G.mg, v = m.vote, id = M().ACTS[m.act].id;
    if (id === 'intro' && m.st >= 90) { label(c, '라그 생방송', MID, 66, 18, '#ff8b9f'); label(c, '오늘 휴방입니다', MID, 92, 14, '#cfd6ff'); return; }
    if (v && !v.done) {
      label(c, id === 'choice' ? '두 곳을 골라 주세요' : id === 'finger' ? '아무 데나 손가락' : '골라 주세요', MID, 52, 12, CREAM);
      const t = talliesOf(v), n = Math.min(v.n, 3);
      if (v.n === 3) for (let i = 0; i < n; i++) label(c, (i + 1) + '번  ' + t[i], MID - 56 + i * 56, 72, 12, GOLD);
      box(c, MID - 60, 84, 120 * clamp(v.t / v.max, 0, 1), 4, v.t < 45 ? '#ff6b7a' : GOLD, null, 0, 2);
      v.names.slice(-4).forEach((s, i) => label(c, s, MID - 66 + i * 44, 100, 9, '#cfd6ff'));
    } else label(c, '마술사 추랑이 단독 공연', MID, 70, 13, CREAM);
  }
  function crowd(c, G, V) {
    const m = G.mg, v = m.vote;
    if (M().ACTS[m.act].id === 'finger' && m.cine) return;
    for (let i = 0; i < 14; i++) {
      const up = v && !v.done && (i * 7 + Math.floor(v.t / 9)) % 3 === 0;
      art(c, V, 'aud', 24 + i * 46, 366 + (i % 2) * 6 - (up ? 8 : 0), { s: up ? 0.9 : 0.75, a: 0.92 });
      if (up) label(c, String(1 + (i % Math.min(v.n, 9))), 24 + i * 46, 328 + (i % 2) * 6, 10, INK);
    }
  }

  // ---------- 카드 고르기 ----------
  function pickCards(c, G, V) {
    const m = G.mg, d = m.d;
    if (m.state === 'pick') {
      beam(c, MID, 40, 'rgba(255,235,160,0.2)');
      [MID - 70, MID, MID + 70].forEach((x, i) => {
        art(c, V, i === 1 ? 'ace' : 'back', x, i === 1 ? 222 : 214, { s: i === 1 ? 1.5 : 1 });
        label(c, String(i + 1), x, 232, 13, GOLD);
      });
      art(c, V, 'gpoint', MID - 6, 290 - Math.abs(Math.sin(m.t / 9)) * 14, { rot: -0.5, s: 0.8 });
    } else if (m.state === 'insert') {
      const q = clamp((m.st - 40) / 50, 0, 1), x0 = MID + (d.picked - 1) * 70;
      const x = x0 + (MID - x0) * q, y = 214 + (g - 24 - 214) * q;
      art(c, V, d.picked === 1 ? 'ace' : 'back', x, y, { s: 1.2 - q * 0.4 });
      (d.names || []).forEach((s, i) => label(c, s, x, y - 44 + i * 11, 9, '#8be8a8'));
      art(c, V, 'gpinch', x + 26, y - 6, { s: 0.6 });
    }
  }
  function nineCards(c, G, V) {
    const m = G.mg, d = m.d, t = m.st;
    for (let i = 0; i < 9; i++) {
      let x = 96 + i * 56, a = 1;
      if (m.state === 'move' && t > 140) {
        const q = clamp((t - 140 - ((i + 8 - d.card) % 9) * 8) / 30, 0, 1);
        x += (MID - x) * q; if (q >= 1 && i !== d.card) a = 0;
      }
      if (!a) continue;
      art(c, V, i === d.card ? 'ace' : 'back', x, i === d.card ? 252 : 260, { s: i === d.card ? 1.25 : 1 });
      if (m.state === 'pick') label(c, String(i + 1), x, 272, 11, GOLD);
    }
  }
  function pressStage(c, G, V) {
    const m = G.mg, d = m.d, C = P().COUNT, cnt = d.count;
    const stack = d.stack || 0, squeeze = clamp((m.pressing || 0) / 40, 0, 1);
    art(c, V, 'stand', MID, g + 8, { s: 1.4 });
    art(c, V, stack >= 5 ? 'bent' : 'deck', MID, g - 14, { s: 1.5, sy: 1 - squeeze * 0.35 });
    art(c, V, 'ace', MID, g - 34 + squeeze * 8, { s: 0.7 });
    label(c, '힘 ' + (stack + (m.pressing || 0)), MID + 78, g - 40, 13 + stack, GOLD);
    const fingers = Math.min(14, 3 + Math.floor((m.pressing || 0) / 3));
    const drop = cnt >= C.hit ? g - 30 : cnt >= C.three ? 140 + (cnt - C.three) * 12 : 80 + Math.min(1, cnt / C.three) * 60;
    for (let i = 0; i < fingers; i++) {
      const x = MID + ((i % 2 ? 1 : -1) * (20 + (i >> 1) * 22));
      art(c, V, cnt >= C.hit ? 'finger2' : 'finger', x, drop - (i >> 1) * 6 + Math.sin(m.t / 8 + i) * 4, { s: 0.8, a: 0.45 });
    }
  }

  // ---------- 그리기 순서: 바닥·뒤 → (라그) → 위협 → 글자 ----------
  let loaded = false;
  function under(c, G, V) {
    const m = G.mg, b = m && boss(G);
    if (!loaded) { loaded = true; NAMES.forEach((n) => V.img('foes/mg2-' + n)); }
    if (!b) return;
    const d = m.d, id = M().ACTS[m.act].id;
    c.save();
    stage(c, G, V);
    onScreen(c, G);
    if (id === 'intro') {
      const t = m.st;
      art(c, V, 'gpinch', 424, 196 + Math.sin(t * 0.5) * (t < 70 ? 6 : 0), { rot: Math.PI, s: 1.1 });
      art(c, V, 'hat', 420, 236, { s: 0.6, a: t < 70 ? 1 : 0.3 });
      if (t > 20) for (let i = 0; i < Math.min(8, (t - 20) / 6); i++) art(c, V, i % 3 === 2 ? 'chick' : 'ball', 390 + i * 9, Math.min(g, 190 + (t - 20 - i * 6) * 5), { s: i % 3 === 2 ? 1 : 0.4 });
    }
    if (id === 'card') pickCards(c, G, V);
    if (id === 'finger') {
      art(c, V, 'envelope', 96, 70 + Math.sin(m.t / 30) * 3);
      line(c, 96, 0, 96, 34, GOLD, 2);
      if (m.cine) { art(c, V, 'crack', MID, 76); art(c, V, 'burst', MID, g - 20, { s: 1.6, a: clamp(1 - m.cine.t / 160, 0, 1) }); }
      else if (m.state === 'press') pressStage(c, G, V);
      else nineCards(c, G, V);
    }
    // 카드 뭉치와 조명
    const showDecks = !(id === 'card' && m.state !== 'loop');
    if (showDecks) for (const k of m.decks || []) {
      if ((k.state === 'wait' && k.t < 45) || k.state === 'up') beam(c, k.x, 54, 'rgba(255,240,180,0.16)');
      deck(c, V, k, m.t);
    }
    if (m.vote && !m.vote.done && (id === 'which' || id === 'choice')) {
      const t = talliesOf(m.vote);
      (m.decks || []).forEach((k, i) => label(c, (i + 1) + '번 ' + t[i], k.x, g - 120, 14, GOLD));
    }
    // 뒤에 서는 마술 도구
    const o = d.trick;
    if (o && o.id === 'saw' && o.closing) { art(c, V, 'box', o.box, g + 6); if (o.t - o.closing < 84) label(c, '뚜껑을 올려쳐!', o.box, g - 76, 11, GOLD); }
    magician(c, G, V);
    if (m.blast) { const q = m.blast.t / 30; art(c, V, 'burst', m.blast.x, g - 10, { s: 0.6 + q * (0.6 + m.blast.n * 0.2), a: 1 - q * 0.7 }); if (m.blast.n >= 3) art(c, V, 'crack', m.blast.x, 76, { a: 1 - q * 0.5 }); }
    crowd(c, G, V);
    c.restore();
  }

  function over(c, G, V) {
    const m = G.mg, b = m && boss(G);
    if (!b) return;
    const d = m.d, p = G.player, o = d.trick;
    c.save();
    for (const k of m.decks || []) {
      if (k.state === 'up' || k.state === 'strike') {
        const red = k.state === 'strike';
        if (!red) line(c, k.x, g - 36, k.cx, k.cy + 16, 'rgba(255,225,140,0.45)', 2);
        glow(c, k.cx, k.cy, 34, red ? 'rgba(255,70,90,0.7)' : 'rgba(255,230,140,0.45)');
        art(c, V, 'ace', k.cx, k.cy + 20, { rot: red ? m.t * 0.4 : Math.sin(m.t / 7) * 0.12 });
        if (!red) box(c, k.cx - 18, k.cy - 28, 36 * clamp(k.t / 120, 0, 1), 3, k.t < 30 ? '#ff6b7a' : GOLD, null, 0, 1);
      }
    }
    if (o && o.id === 'cups') {
      for (let i = 0; i < 3; i++) {
        const mix = o.t < 56 ? Math.sin(o.t * 0.35 + i * 2.1) * 42 : 0, up = o.t >= 60 ? 46 : 0;
        const x = o.x + (i - 1) * 56;
        if (o.chick === i) art(c, V, 'chick', x, g);
        art(c, V, 'cup', x + mix, g - up, { s: 0.9 });
      }
      if (o.t >= 60) art(c, V, 'ball', o.ballX, g, { rot: -o.ballX / 14 });
    } else if (o && o.id === 'ring') {
      if (o.give) art(c, V, 'ring', o.give.x, o.give.y + 34, { rot: o.give.x / 30 });
      else if (o.linked) art(c, V, 'rings', (o.a + o.b) / 2, g);
      else { art(c, V, 'ring', o.a, g, { rot: o.a / 40 }); art(c, V, 'ring', o.b, g, { rot: -o.b / 40 }); }
    } else if (o && o.id === 'saw') {
      if (!o.closing) {
        if (o.t < 40) { art(c, V, 'box', o.d > 0 ? 610 : 30, g + 6, { s: 0.7 }); label(c, '대시로 지나가!', o.x, g - 56, 11, '#ff8b9f'); }
        else { art(c, V, 'saw', o.x, g + 4, { rot: o.t * 0.5 }); line(c, o.x + o.d * 20, g - 1, o.x + o.d * 120, g - 1, 'rgba(255,240,200,0.6)', 2); }
      }
    } else if (o && o.id === 'gun') {
      art(c, V, 'glass', b.x - o.d * -38, g + 2, { a: 0.75 });
      art(c, V, 'gpinch', o.gx + o.d * 12, g - 4, { s: 0.7, flip: o.d < 0 });
      art(c, V, 'gun', o.gx - o.d * 10, g - 18, { flip: o.d < 0 });
      for (const s of o.shots) { line(c, s.x - s.vx * 4, s.y - s.vy * 4, s.x, s.y, 'rgba(255,220,130,0.6)', 3); art(c, V, 'bullet', s.x, s.y + 3, { flip: s.vx > 0 }); }
    }
    if (m.act && d.phase === 'clear') art(c, V, 'ggrab', (d.t * 14) % 640, g - 30);
    if (d.grab !== undefined) {
      const C = P().COUNT, q = clamp((d.count - C.two) / (C.grab + 26 - C.two), 0, 1);
      art(c, V, 'ggrab', d.grab, 60 + q * (g - 90), { s: 1.2 });
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(d.grab - 30, g - 3, 60, 4);
    }
    if (m.cine && m.cine.name === 'ending') {
      const t = m.cine.t;
      if (t >= 90 && t < 200) art(c, V, 'glimp', 420, 120 + (t - 90) * 2, { rot: (t - 90) / 90, a: clamp((200 - t) / 40, 0, 1) });
      for (let i = 0; i < 18; i++) art(c, V, i % 4 ? 'back' : 'ace', 40 + (i * 37) % 560, Math.min(g + 10, 40 + t * (1 + (i % 3) * 0.5) + (i * 23) % 90), { s: 0.55, rot: t / 20 + i });
    }
    // 모아치기 표시
    if (m.charge > 4) {
      const C = M().CHARGE, lv = m.charge >= C[2] ? 3 : m.charge >= C[1] ? 2 : 1;
      box(c, p.x - 18, p.y - 62, 36, 5, 'rgba(0,0,0,0.5)', null, 0, 2);
      box(c, p.x - 18, p.y - 62, 36 * clamp(m.charge / C[2], 0, 1), 5, lv === 3 ? '#ff8b5f' : lv === 2 ? GOLD : '#cfd6ff', null, 0, 2);
      if (lv > 1) glow(c, p.x + p.facing * 16, p.y - 26, 12 + lv * 5, 'rgba(255,220,120,0.65)');
    }
    c.restore();
  }

  function screen() {}

  function top(c, G, V) {
    const m = G.mg;
    if (!m || !boss(G)) return;
    c.save();
    if (m.line) {
      c.font = '900 14px "Malgun Gothic", sans-serif';
      const w = Math.min(600, c.measureText(m.line.text).width + 34);
      box(c, MID - w / 2, 112, w, 26, 'rgba(20,10,34,0.82)', GOLD, 1.5, 8);
      label(c, m.line.text, MID, 125, 14, m.line.color);
    }
    for (const q of m.bubbles) {
      c.font = '900 12px "Malgun Gothic", sans-serif';
      const w = c.measureText(q.text).width + 16, x = clamp(q.x, w / 2 + 4, 636 - w / 2);
      box(c, x - w / 2, q.y - 11, w, 22, '#fff', INK, 2, 8);
      c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(q.text, x, q.y);
    }
    if (m.hint && !m.cine) label(c, m.hint, MID, 30, 12, CREAM);
    if (m.cine && m.cine.name === 'ending' && m.cine.t >= 210) {
      const t = m.cine.t, turn = clamp((t - 380) / 24, 0, 1), sx = Math.abs(Math.cos(Math.PI * turn));
      c.fillStyle = 'rgba(8,4,16,0.45)'; c.fillRect(0, 0, 640, 360);
      c.save(); c.translate(MID, 180); c.scale(Math.max(0.02, sx), 1);
      box(c, -120, -66, 240, 132, CREAM, '#b88a2a', 4, 10);
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK;
      if (turn < 0.5) {
        c.font = '900 26px "Malgun Gothic", sans-serif'; c.fillText('결과: 추랑이 승', 0, -8);
        if (t >= 290) { c.font = '700 11px "Malgun Gothic", sans-serif'; c.fillText('틀리면 뒷면을 보세요', 0, 40); }
      } else { c.font = '900 30px "Malgun Gothic", sans-serif'; c.fillText('아니면 말고', 0, 0); }
      c.restore();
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
      case 'vote': notes([[660, 0, 0.09], [880, 0.09, 0.14]], 0.1); break;
      case 'charge': tone(200 * n, 420 * n, 0.14, 0.12, 'sawtooth'); break;
      case 'push': drum(120 - n * 12, 0.3 + n * 0.05); tone(240 + n * 110, 120 + n * 60, 0.18, 0.18, 'triangle'); if (n >= 3) tone(90, 180, 0.5, 0.1, 'sawtooth', 0.05, 0.15); break;
      case 'alarm': tone(880, 880, 0.08, 0.2, 'square'); tone(880, 880, 0.08, 0.2, 'square', 0.13); break;
      case 'bang': noise(3200, 0.22, 0.5, 0, 'lowpass', 300); drum(90, 0.4); break;
      case 'block': tone(150, 100, 0.12, 0.25, 'square'); break;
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
        const m = G.mg;
        const spb = 60 / (track.bpm * (rate || 1)) / 4;
        if (next < audio.currentTime) next = audio.currentTime + 0.02;
        while (next < audio.currentTime + ahead) {
          music.schedule(bands[0], track, n++, next, spb, rage);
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
