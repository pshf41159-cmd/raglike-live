/* 게이머 보스전의 그림과 효과음. 그림은 규칙의 상태(G.gx)를 읽기만 합니다. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const INK = '#24152e', GOLD = '#ffda52', CREAM = '#fff1d6', CYAN = '#9ff3ff', RED = '#e24b5f';
  const BLOCKS = ['#4aa3e0', '#f2b23a', '#8be8a8', '#c98bff'];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const node = typeof module !== 'undefined' && typeof require === 'function';
  const A = () => node ? require('./gamer-acts.js') : root.GAMER_ACTS;
  const P = () => node ? require('./gamer-p2.js') : root.GAMER_P2;
  const GX = () => node ? require('./gamer.js') : root.GAMER;
  const ground = () => root.DATA ? root.DATA.GROUND : 312;
  const find = (G) => G.foes.find((f) => f.kind === 'gamer' && f.hp > 0);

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
  const key = (c, x, y, text, fill, r) => { disc(c, x, y, r || 14, fill || '#3b4a7c', '#fff', 2.5); label(c, text, x, y + 1, (r || 14) * 0.9, '#fff'); };
  const ICON = { jump: ['A', '#3fae6e'], attack: ['B', '#d8414f'], left: ['←', '#3f7fd8'], right: ['→', '#3f7fd8'] };
  function cursor(c, x, y, s, fill) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 22); c.lineTo(6, 17); c.lineTo(10, 26); c.lineTo(15, 24); c.lineTo(11, 15); c.lineTo(18, 14); c.closePath();
    c.fillStyle = fill || '#fff'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    c.restore();
  }

  // ---------- 무대 ----------
  function under(c, G, V) {
    const m = G.gx, b = m && find(G);
    if (!b) return;
    const d = m.d, id = GX().ACTS[m.act].id, g = ground(), Ac = A(), Pb = P();
    c.save();
    if (id === 'puzzle') {
      for (let i = 0; i < Ac.SLOTS; i++) {
        const x = Ac.ROW_X + i * Ac.SLOT;
        box(c, x + 2, g - 24, Ac.SLOT - 4, 24, d.row[i] ? BLOCKS[i % 4] : 'rgba(255,255,255,0.08)', d.row[i] ? INK : 'rgba(255,255,255,0.45)', 2, 3);
      }
      if (d.width < 638) { c.fillStyle = 'rgba(4,2,10,0.9)'; c.fillRect(0, 0, d.left, 360); c.fillRect(d.left + d.width, 0, 640 - d.left - d.width, 360); line(c, d.left, 0, d.left, 360, RED, 4); line(c, d.left + d.width, 0, d.left + d.width, 360, RED, 4); }
    } else if (id === 'shooter') {
      c.fillStyle = '#0b0a24'; c.fillRect(0, 0, 640, 360);
      for (let i = 0; i < 46; i++) { const x = 640 - ((i * 97 + d.scroll * (1 + i % 3)) % 660), y = (i * 53) % 340; line(c, x, y, x + 6 + (i % 3) * 5, y, '#8d9be0', 1.5); }
    } else if (id === 'system' && m.paused > 0) {
      c.fillStyle = 'rgba(8,10,30,0.45)'; c.fillRect(0, 0, 640, 360);
    } else if (id === 'save' && (d.phase === 'charge' || d.blast > 0)) {
      for (let i = 0; i < 5; i++) {
        const x = i * 128, lanes = d.blast > 0 ? d.hitLanes : d.lanes;
        const show = d.blast > 0 || d.known || d.charge < 16;
        if (d.blast > 0) { if (lanes[i]) { c.fillStyle = 'rgba(255,110,90,0.75)'; c.fillRect(x + 6, 40, 116, g - 40); } }
        else {
          c.fillStyle = show ? (lanes[i] ? 'rgba(226,75,95,0.35)' : 'rgba(139,232,168,0.35)') : 'rgba(255,218,82,' + (0.1 + 0.08 * Math.sin(m.t * 0.3 + i)) + ')';
          c.fillRect(x + 6, g - 14, 116, 14);
        }
      }
    }
    c.restore();
  }

  function over(c, G, V) {
    const m = G.gx, b = m && find(G);
    if (!b) return;
    const d = m.d, id = GX().ACTS[m.act].id, g = ground(), Pb = P(), p = G.player, t = m.t;
    c.save();
    if (id === 'new' && d.cable) {
      line(c, b.x - 20, b.y - 20, (b.x + p.x) / 2, g - 2, INK, 7); line(c, (b.x + p.x) / 2, g - 2, p.x + 6, p.y - 6, INK, 7);
      box(c, p.x - 8, p.y - 14, 18, 12, '#c3c8da', INK, 2.5, 3);
    } else if (id === 'buttons') {
      c.setLineDash && c.setLineDash([6, 6]);
      line(c, b.x - 20, b.y - 20, p.x + 6, p.y - 6, 'rgba(159,243,255,0.6)', 3);
      c.setLineDash && c.setLineDash([]);
      for (const h of d.hazards) {
        const y = h.high ? g - 92 : g - 28;
        if (h.t > 0) box(c, h.x - 24, y, 48, 24, 'rgba(226,75,95,0.25)', RED, 2, 4);
        else { box(c, h.x - 26, y - 2, 52, 28, RED, INK, 3, 4); label(c, 'OVER', h.x, y + 13, 12, '#fff'); }
      }
      for (const o of d.icons) {
        key(c, o.x, o.y, ICON[o.kind][0], o.back ? '#2f9e6b' : ICON[o.kind][1], o.r);
        if (o.star && !o.back) label(c, '★', o.x + 13, o.y - 13, 16, GOLD);
      }
    } else if (id === 'puzzle') {
      for (const q of d.falling) { c.save(); c.translate(q.x, q.y); c.rotate(q.spin); box(c, -16, -16, 32, 32, BLOCKS[q.c], INK, 3, 5); c.restore(); }
      for (const q of d.loose) box(c, q.x - 18, q.y - 16, 36, 32, BLOCKS[q.c], INK, 3, 5);
      if (d.drag) box(c, m.mouse.x - 16, m.mouse.y - 16, 32, 32, BLOCKS[d.drag.c], '#fff', 3, 5);
      if (d.stuck > 0) for (const side of [-1, 1]) for (let i = 0; i < 3; i++) box(c, b.x + side * 42 - 16, b.y - 20 - i * 26, 32, 24, BLOCKS[i + (side > 0 ? 1 : 0)], INK, 3, 4);
    } else if (id === 'shooter') {
      // 타고 나는 망치
      line(c, p.x - 22, p.y + 4, p.x + 14, p.y + 4, '#6d4a35', 7); box(c, p.x + 12, p.y - 6, 18, 20, '#c3c8da', INK, 3, 4);
      line(c, p.x - 26, p.y + 4, p.x - 40 - (t % 8), p.y + 4, '#ffb13b', 4);
    } else if (id === 'fight') {
      for (const q of d.shots) { disc(c, q.x, q.y, 14, '#7fd8ff', '#fff', 3); disc(c, q.x - Math.sign(q.vx) * 10, q.y, 8, 'rgba(127,216,255,0.6)'); }
      for (const z of d.zones) {
        if (z.t > 0) box(c, z.x - 32, g - 6, 64, 6, 'rgba(226,75,95,0.8)', null, 0, 2);
        else box(c, z.x - 30, g - z.h, 60, z.h, 'rgba(255,218,82,0.6)', '#fff', 2, 14);
      }
      if (d.power > 0) disc(c, p.x, p.y - 24, 30 + Math.sin(t * 0.4) * 4, null, GOLD, 4);
    } else if (id === 'system') {
      for (const q of d.shots) { box(c, q.x - 8, q.y - 8, 16, 16, RED, '#fff', 2, 2); }
      if (m.paused > 0) for (const q of Pb.MENU_PLATS) { box(c, q[0], q[1], q[2], 14, '#3b4a7c', CYAN, 2.5, 4); }
      if (d.bar) {
        line(c, b.x - 20, b.y - 70, d.bar.x + d.bar.w, d.bar.y + 8, '#ff9db5', 6);
        box(c, d.bar.x, d.bar.y, d.bar.w, d.bar.h, RED, '#fff', 2.5, 4);
        label(c, '늘린 체력', d.bar.x + d.bar.w / 2, d.bar.y + 9, 11, '#fff');
      }
    } else if (id === 'save') {
      if (d.cursor) { cursor(c, d.cursor.x - 6, d.cursor.y - 10, 1.4); disc(c, d.cursor.x, d.cursor.y, 17, null, (t >> 3) % 2 ? RED : '#fff', 2); }
    }
    c.restore();
  }

  function screen(c, G, V) {
    const m = G.gx, b = m && find(G);
    if (!b) return;
    const d = m.d, id = GX().ACTS[m.act].id, g = ground();
    c.save();
    // 밝기 설정. 어두워도 탄 끝의 불빛은 보입니다.
    if (m.set.bright < 0.98) {
      c.fillStyle = 'rgba(2,1,8,' + (1 - m.set.bright) * 0.96 + ')'; c.fillRect(0, 0, 640, 360);
      if (id === 'shooter') { for (const q of d.shots) disc(c, q.x, q.y, 3.5, '#fff6a8'); disc(c, G.player.x, G.player.y - 20, 3, CYAN); }
    }
    if (m.lowres > 0) {   // 화질 낮추기: 굵은 네모 눈
      for (let y = 0; y < 360; y += 16) for (let x = 0; x < 640; x += 16) {
        c.fillStyle = ['rgba(0,0,0,0.28)', 'rgba(120,140,220,0.16)', 'rgba(255,255,255,0.08)', 'rgba(0,0,0,0.05)'][(x * 7 + y * 13 + (m.t >> 4) * 5) / 16 % 4 | 0];
        c.fillRect(x, y, 15, 15);
      }
    }
    if (id === 'exit' && !m.cine && d.off) { c.fillStyle = '#000'; c.fillRect(0, 360 - d.off * 70, 640, d.off * 70); }
    if (m.cine && m.cine.name === 'ending') {
      const k = m.cine.t, st = d.stage;
      c.fillStyle = 'rgba(0,0,0,' + clamp(k / 120, 0, st.over ? 1 : 0.7) + ')'; c.fillRect(0, 0, 640, 360);
      if (!st.over) {
        const n = 56;
        for (let i = 0; i < n * st.dissolve; i++) {
          const x = 440 + (i % 8) * 8 + (i * 13 % 7 - 3) * (k - 40) * 0.12, y = g - 6 - Math.floor(i / 8) * 8 - (i * 11 % 5) * (k - 40) * 0.08;
          c.fillStyle = i % 2 ? CREAM : CYAN; c.fillRect(x, y, 6, 6);
        }
        if (k >= 190) label(c, 'CONTINUE? ' + Math.max(0, st.count), 320, 150, 40, GOLD);
      } else {
        label(c, 'GAME OVER', 320, 150, 56, '#ff6b7d');
        const x = 470, y = g - 34;
        for (const side of [-9, 9]) { line(c, x + side - 4, y - 4, x + side + 4, y + 4, '#fff', 3); line(c, x + side - 4, y + 4, x + side + 4, y - 4, '#fff', 3); }
      }
    }
    c.restore();
  }

  function menuPanel(c, m) {
    const M = GX().MENU, set = m.set;
    box(c, M.panel.x, M.panel.y, M.panel.w, M.panel.h, m.paused > 0 ? 'rgba(20,24,60,0.55)' : 'rgba(20,24,60,0.95)', CYAN, 3, 12);
    label(c, '⏸ 설정', 320, 70, 14, '#fff');
    for (const [k, name] of [['volume', '음량'], ['bright', '밝기'], ['size', '화면 크기']]) {
      const r = M[k], v = k === 'size' ? (set.size - 0.45) / 0.55 : set[k];
      label(c, name, r.x - 14, r.y + r.h / 2, 12, CREAM, 'right');
      box(c, r.x, r.y + 4, r.w, 6, '#2c3158', null, 0, 3);
      box(c, r.x, r.y + 4, Math.max(1, r.w * v), 6, CYAN, null, 0, 3);
      disc(c, r.x + r.w * v, r.y + r.h / 2, 7, '#fff', INK, 2);
    }
    const btn = (r, text, fill) => { box(c, r.x, r.y, r.w, r.h, fill, '#fff', 2, 6); label(c, text, r.x + r.w / 2, r.y + r.h / 2 + 1, 12, '#fff'); };
    btn(M.keys, set.swap ? '조작키: 점프 ↔ 공격 바꿈' : '조작키 설정: 기본 (눌러서 바꾸기)', set.swap ? '#2f9e6b' : '#3b4a7c');
    const canSave = GX().ACTS[m.act].id === 'save';
    btn(M.save, canSave ? '저장 (F5)' : '저장 (5막에서)', canSave ? '#3b4a7c' : '#3a3654');
    btn(M.load, canSave ? '불러오기 (F9)' : '불러오기 (5막에서)', canSave ? '#3b4a7c' : '#3a3654');
    btn(M.close, '닫기 (ESC)', '#7a3a5c');
    disc(c, m.mouse.x, m.mouse.y, 4, '#fff', INK, 1.5);
  }

  function top(c, G, V) {
    const m = G.gx, b = m && find(G);
    if (!b) return;
    const d = m.d, id = GX().ACTS[m.act].id, Ac = A(), Pb = P(), M = GX().MENU;
    c.save();
    if (!m.cine) {
      if (id !== 'new') {
        box(c, M.open.x, M.open.y, M.open.w, M.open.h, m.menuCd > 0 ? '#3a3654' : '#3b4a7c', CYAN, 2, 6);
        label(c, 'ESC 설정', M.open.x + M.open.w / 2, M.open.y + 12, 11, m.menuCd > 0 ? '#8d87ac' : '#fff');
      }
      if (id === 'fight') {
        // 입력 기록과 비밀 코드
        if (d.open === 0 && d.wait === 0) {
          label(c, d.move.name, b.x, b.y - 108, 13, '#ff9db5');
          d.move.keys.forEach((k, i) => { box(c, 236 + i * 44, 316, 38, 20, i < d.typed ? RED : '#2c3158', '#fff', 2, 4); label(c, k, 255 + i * 44, 327, 13, i < d.typed ? '#fff' : '#8d87ac'); });
        }
        const marks = ['↑', '↑', '↓', '↓', '←', '→', '←', '→', 'X', 'Z'];
        if (d.power > 0) label(c, '무적 ' + Math.ceil(d.power / 60), 320, 66, 14, GOLD);
        else marks.forEach((k, i) => label(c, k, 248 + i * 16, 66, 12, i < d.code ? GOLD : 'rgba(255,255,255,0.35)'));
      }
      if (id === 'save') {
        const r = Pb.SAVE_ICON;
        box(c, r.x, r.y, r.w, r.h, d.deleted > 0 ? '#4a2433' : d.file ? '#2f6b4f' : '#2c3158', '#fff', 2.5, 5);
        label(c, d.deleted > 0 ? '삭제됨' : d.file ? '💾 ✔' : '💾', r.x + r.w / 2, r.y + r.h / 2 + 1, d.deleted > 0 ? 11 : 15, '#fff');
        if (d.phase === 'charge') { box(c, 220, 60, 200, 12, '#20183a', CREAM, 2, 5); box(c, 222, 62, Math.max(1, 196 * clamp(d.charge / 170, 0, 1)), 8, RED, null, 0, 4); label(c, '큰 공격 — F5 저장!', 320, 84, 12, '#fff1b5'); }
      }
      if (id === 'exit') {
        const r = Pb.TASK;
        box(c, r.x, r.y, r.w, r.h, '#e9ecf6', INK, 3, 6);
        box(c, r.x, r.y, r.w, 24, '#3b4a7c', null, 0, 4); label(c, '작업 관리자', r.x + 56, r.y + 13, 12, '#fff');
        for (const [row, name, hot] of [[Pb.ROW_RAG, '라그.exe', d.kill > 0], [Pb.ROW_BOSS, '추랑이.exe', d.cur.y >= Pb.ROW_BOSS.y]]) {
          box(c, row.x, row.y, row.w, row.h, hot ? (name === '라그.exe' ? '#ffb3bd' : '#b8f0c8') : '#fff', '#8a90a8', 1.5, 3);
          label(c, name, row.x + 60, row.y + 15, 13, INK);
        }
        if (d.kill > 0) { box(c, Pb.ROW_RAG.x + 130, Pb.ROW_RAG.y + 9, 150, 9, '#fff', INK, 1.5, 3); box(c, Pb.ROW_RAG.x + 131, Pb.ROW_RAG.y + 10, 148 * clamp(d.kill / 420, 0, 1), 7, RED, null, 0, 2); }
        cursor(c, d.cur.x, d.cur.y, 1.5, d.held ? GOLD : '#fff');
        const k = Pb.END_KEY;
        box(c, k.x, k.y, k.w, k.h, RED, '#fff', 3, 6); label(c, '끝내기', k.x + k.w / 2, k.y + k.h / 2 + 1, 14, '#fff');
        disc(c, m.mouse.x, m.mouse.y, 4, '#fff', INK, 1.5);
      }
      if (id === 'puzzle' || id === 'buttons') disc(c, m.mouse.x, m.mouse.y, 4, '#fff', INK, 1.5);
      if (m.paused > 0 && !m.menu) label(c, '⏸ 일시정지 — ESC!', 320, 120, 26, (m.t >> 3) % 2 ? '#fff' : GOLD);
      if (m.menu) menuPanel(c, m);
    }
    if (m.line && !(m.cine && m.cine.name === 'ending' && d.stage.over)) {
      c.font = 'bold 14px "Malgun Gothic", sans-serif';
      const w = Math.min(600, c.measureText(m.line.text).width + 36), y = m.menu || id === 'exit' ? 36 : 40;
      box(c, 320 - w / 2, y - 13, w, 26, 'rgba(21,10,31,0.92)', CYAN, 1.5, 8);
      label(c, m.line.text, 320, y, 14, m.line.color);
    }
    for (const o of m.bubbles) {
      c.font = 'bold 12px "Malgun Gothic", sans-serif';
      const w = c.measureText(o.text).width + 16, x = clamp(o.x, w / 2 + 4, 636 - w / 2);
      box(c, x - w / 2, o.y - 11, w, 22, '#fff', INK, 2, 10);
      c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.text, x, o.y + 1);
    }
    if (m.hint && !m.cine) {
      c.font = 'bold 11px "Malgun Gothic", sans-serif';
      const w = Math.min(636, c.measureText(m.hint).width + 18);
      box(c, 320 - w / 2, 340, w, 18, 'rgba(10,8,28,0.82)', null, 0, 8);
      c.fillStyle = '#aef7e6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m.hint, 320, 349.5);
    }
    if (m.cine && m.cine.name === 'ending' && d.stage.stamp) {
      const k = m.cine.t - d.stage.stamp, s = k < 8 ? 2.4 - k * 0.175 : 1;
      c.translate(320, 230); c.rotate(-0.15); c.scale(s, s);
      box(c, -100, -30, 200, 60, 'rgba(255,240,230,0.12)', '#ff3d52', 6, 10);
      label(c, '전 원  종 료', 0, 2, 26, '#ff3d52');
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
    let seed = 772211;
    for (let i = 0; i < s.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; s[i] = seed / 2147483648 - 1; }
  }

  function sound(e, G, audio, muted) {
    if (!audio || muted) return;
    setup(audio);
    const t = audio.currentTime + 0.008, n = e.n || 0;
    // 음량 설정을 내리면 이 보스의 소리도 작아집니다.
    const master = G.gx ? G.gx.set.volume : 1;
    if (master <= 0.001) return;
    function env(at, dur, vol, attack) {
      const g = audio.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * master), at + (attack || 0.004));
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      g.connect(bus);
      return g;
    }
    function tone(a, z, dur, vol, type, delay, attack) {
      const at = t + (delay || 0), o = audio.createOscillator();
      o.type = type || 'square';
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
    const notes = (list, vol, type) => list.forEach(([f, at, dur]) => tone(f, f, dur, vol, type || 'square', at, 0.008));

    switch (e.fx) {
      case 'boot': notes([[523, 0, 0.09], [784, 0.1, 0.09], [659, 0.2, 0.09], [1046, 0.3, 0.3]], 0.11); break;
      case 'clank': noise(2400, 0.08, 0.35); tone(240, 110, 0.2, 0.2); break;
      case 'press': noise(4200, 0.03, 0.2); tone(700, 520, 0.05, 0.08); break;
      case 'cart': noise(900, 0.1, 0.4); drum(80, 0.35, 0.08); notes([[880, 0.2, 0.08], [1318, 0.3, 0.2]], 0.1); break;
      case 'ding': tone(1568, 1568, 0.4, 0.2, 'sine'); break;
      case 'clang': for (const k of [1, 1.52, 2.74]) tone(520 * k, 500 * k, 0.3, 0.2 / k, 'sine'); noise(3700, 0.05, 0.2); break;
      case 'clink': tone(1700, 1300, 0.07, 0.09, 'sine'); break;
      case 'punch': drum(90, 0.36); noise(1100, 0.09, 0.3); break;
      case 'thud': drum(52, 0.45); noise(700, 0.2, 0.25, 0, 'lowpass'); break;
      case 'menu': notes(n ? [[988, 0, 0.05], [659, 0.05, 0.07]] : [[659, 0, 0.05], [988, 0.05, 0.05], [1318, 0.1, 0.09]], 0.09); break;
      case 'select': notes([[880, 0, 0.05], [1760, 0.06, 0.09]], 0.09); break;
      case 'tick': tone(1400, 1100, 0.025, 0.07); break;
      case 'creak': tone(130, 260, 0.6, 0.12, 'sawtooth', 0, 0.2); noise(700, 0.5, 0.1); break;
      case 'grab': noise(2600, 0.05, 0.35); tone(500, 760, 0.07, 0.1, 'triangle'); break;
      case 'click': noise(5200, 0.04, 0.3); tone(820, 390, 0.05, 0.14, 'triangle'); break;
      case 'fanfare': notes([[523, 0, 0.1], [659, 0.11, 0.1], [784, 0.22, 0.1], [1046, 0.34, 0.45]], 0.12); break;
      case 'pew': tone(1600, 240, 0.14, 0.1); break;
      case 'whoosh': noise(420, 0.3, 0.26, 0, 'bandpass', 3000); break;
      case 'gong': for (const k of [1, 1.41, 2.2]) tone(160 * k, 150 * k, 1.1, 0.18 / k, 'sine'); noise(2000, 0.3, 0.14); break;
      case 'beep': tone(n ? 500 + n * 70 : 660, n ? 500 + n * 70 : 660, 0.09, 0.11); break;
      case 'boom': drum(46, 0.55); noise(1600, 0.6, 0.45, 0, 'lowpass', 170); break;
      case 'pause': tone(1800, 1800, 0.04, 0.16, 'sine'); break;
      case 'play': notes([[660, 0, 0.06], [990, 0.07, 0.1]], 0.1); break;
      case 'static': noise(3200, 0.7, 0.2, 0, 'highpass'); for (let i = 0; i < 6; i++) tone(110 + i * 45, 90, 0.06, 0.07, 'square', i * 0.1); break;
      case 'erase': noise(5200, 0.35, 0.22, 0, 'bandpass', 700); break;
      case 'snip': noise(6500, 0.05, 0.3); noise(6000, 0.06, 0.35, 0.08); tone(2200, 900, 0.09, 0.08, 'triangle', 0.08); break;
      case 'save': notes([[988, 0, 0.06], [1319, 0.07, 0.14]], 0.11); break;
      case 'rewind': tone(180, 1500, 0.55, 0.11, 'sawtooth', 0, 0.2); noise(400, 0.55, 0.14, 0, 'bandpass', 3600); break;
      case 'charge': tone(90, 420, 1.6, 0.09, 'sawtooth', 0, 0.9); break;
      case 'crash': noise(1200, 0.4, 0.45); tone(300, 60, 0.5, 0.2, 'sawtooth'); break;
      case 'slam': drum(56, 0.55); noise(900, 0.3, 0.35, 0, 'lowpass'); break;
      case 'stamp': drum(73, 0.55); noise(1300, 0.24, 0.33, 0, 'lowpass'); break;
    }
  }

  const view = { under, over, screen, top, sound };
  if (typeof module !== 'undefined') module.exports = view;
  else root.GAMER_VIEW = view;
})(this);
