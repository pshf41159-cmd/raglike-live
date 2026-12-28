/* 돌림판. 라그가 판을 돌리고 바늘이 멈춘 칸으로 정한다.
   방식 셋: guess 어느 칸에 멈출지 맞히기, write 다 같이 적은 것으로 돌리기, who 추랑이 한 명 뽑기. 어디에 멈출지는 돌리는 순간 라그 화면이 정하고, 모든 화면이 같은 시각에 같은 각도로 돈다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K, FULL = Math.PI * 2;
// 판의 가운데, 테 그림의 배율(바깥 지름 1000, 안쪽 지름 880), 조각의 반지름
const X = 188, Y = 192, RIM = .3, R = 440 * RIM + 1, PICK = 16000, LEAST = 3500, ASK = 80000, HOLD = 1100, SHOW = 4300, MOST = 30, EACH = 2, MINE = 12, LONG = 12, PEGS = 24;
// 맞히기 판: 칸마다 점수의 번호. 1점 8칸, 2점 5칸, 3점 4칸, 5점 2칸, 10점 1칸
const PAY = [1, 2, 3, 5, 10], TONE = ['#4f78cf', '#3f9c86', '#d98f2f', '#c9588f', '#cf3f49'], RING = [0, 1, 0, 2, 0, 3, 0, 1, 2, 0, 1, 0, 4, 0, 1, 2, 0, 3, 1, 2];
const MIX = ['#d9605a', '#d98f2f', '#b9a02c', '#4f9f5e', '#3f97a6', '#4f78cf', '#8a63c4', '#c9588f'], AX = 372, AW = 260;
const plain = s => String(s).normalize('NFC').replace(/\s/g, '').toLowerCase(), ease = u => 1 - Math.pow(1 - u, 2.7);

function make(A) {
  const mode = A.o.mode || 'guess', score = new Map(), bets = new Map(), blocked = new Set(), picks = [];
  // items [{s 글, by 적은 사람들}], spin {a 처음 각도, to 멈출 각도, t 시작, d 걸리는 시간}, hit 멈춘 칸
  let i = -1, ph = '', from = 0, until = 0, items = [], spin = null, hit = -1, done = false, hold = 0, mine = -1, field = false, peg = 0, kickAt = -1e9, pegAt = 0, pic = null, picOf = '', pickAt = 0;
  const parts = () => (mode === 'guess' ? RING.map(k => ({ s: PAY[k] + '점', n: 1, c: TONE[k] })) : items.map((o, j, all) => ({ s: o.s, n: Math.max(1, o.by.length), c: MIX[j && j === all.length - 1 && j % 8 === 0 ? 3 : j % 8] })));
  const angle = T => (spin ? spin.a + (spin.to - spin.a) * ease(clamp((T - spin.t) / spin.d, 0, 1)) : 0), drop = () => { if (field) { field = false; A.field?.(null); } };
  // 바늘(맨 위) 아래에 있는 칸과, 그 칸의 가까운 끝까지 남은 각도
  function under(rot) { const all = parts(), sum = all.reduce((n, o) => n + o.n, 0); let v = ((-rot % FULL) + FULL) % FULL; for (let k = 0; k < all.length; k++) { const w = all[k].n / sum * FULL; if (v < w || k === all.length - 1) return [k, Math.min(v, w - v)]; v -= w; } return [0, 1]; }

  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) {
    const people = A.players(); if (mode === 'who') items = people.filter(no => !picks.includes(no)).map(no => ({ s: A.name(no), by: [no] }));
    if (i + 1 >= A.o.n || !people.length || mode === 'who' && !items.length) { done = true; drop(); return; } i++; ph = 'pick'; from = T; until = T + (mode === 'write' ? ASK : PICK); hit = mine = -1; hold = 0; bets.clear(); A.loud('ready', .6); A.dirty();
  }
  const able = T => ph === 'pick' && (mode === 'guess' ? T > from + LEAST || A.players().every(no => bets.has(no)) : items.length > (mode === 'write' ? 1 : 0));
  function go(p) {
    const T = A.t(); if (!able(T)) { A.sfx('wrong', .5); return; } drop(); const a = angle(T) % FULL; let to = a + FULL * (3.4 + p * 3.4 + Math.random()); if (under(to)[1] < .014) to += .03;
    spin = { a, to, t: Math.round(T + 120), d: Math.round(5000 + p * 2600) }; ph = 'spin'; until = spin.t + spin.d + 450; A.loud('swing', .7); A.dirty();
  }
  function settle(T) {
    hit = under(spin.to)[0]; if (mode === 'guess') { for (const [no, k] of bets) if (k === RING[hit]) score.set(no, (score.get(no) || 0) + PAY[k]); } else if (mode === 'write') { for (const no of items[hit]?.by || []) score.set(no, (score.get(no) || 0) + 1); } else if (items[hit]) picks.push(items[hit].by[0]);
    ph = 'show'; until = T + SHOW; pickAt = now(); A.loud('correct'); A.dirty();
  }
  function add(no, text) {
    const s = K.short(String(text ?? '').replace(/\s+/g, ' ').trim(), LONG), p = plain(s), no1 = why => (no ? A.tell(no, { e: why }) : A.sfx('wrong', .5)); if (!p || ph !== 'pick' || mode !== 'write') return; if (blocked.has(p)) { no1('라그가 뺀 것은 다시 넣을 수 없어요.'); return; }
    const same = items.find(o => plain(o.s) === p), own = items.filter(o => o.by.includes(no)); if (same?.by.includes(no)) return; if (!same && items.length >= MOST) { no1('돌림판이 꽉 찼어요.'); return; }
    if (own.length >= (no ? EACH : MINE)) { own[0].by = own[0].by.filter(q => q !== no); items = items.filter(o => o.by.length); } if (same) same.by.push(no); else items.push({ s, by: [no] }); A.loud('pop_up', .6); A.dirty();
  }
  function cut(k) { const o = items[k]; if (!o || !A.host || ph !== 'pick' || mode !== 'write') return; blocked.add(plain(o.s)); items = items.filter(q => q !== o); A.sfx('drop', .7); A.dirty(); }
  function bet(k) { if (ph !== 'pick' || mode !== 'guess' || !A.play || mine === k) return; mine = k; bets.set(A.me, k); A.sfx('move', .8); if (A.host) A.dirty(); else A.send('b', i, k); }
  const power = () => { const u = (now() - hold) / HOLD % 2; return u < 1 ? u : 2 - u; }, near = (x, y) => Math.hypot(x - X, y - Y) < R + 20;
  function grab() { if (!A.host || hold || ph !== 'pick') return; if (!able(A.t())) { A.sfx('wrong', .5); return; } hold = now(); } function free() { if (!hold) return; const p = power(); hold = 0; go(p); }

  // ---------- 판 그림. 칸이 바뀔 때만 다시 그린다 ----------
  function disk() {
    const all = parts(), key = JSON.stringify(all); if (pic && picOf === key) return pic; picOf = key; const z = 3, g = (pic ||= document.createElement('canvas')).getContext('2d'); pic.width = pic.height = Math.ceil(R * 2 * z); g.setTransform(z, 0, 0, z, R * z, R * z); K.smooth(g);
    const sum = all.reduce((n, o) => n + o.n, 0); let a = -Math.PI / 2; if (!all.length) { g.fillStyle = '#33406b'; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill(); }
    for (const o of all) { const w = o.n / sum * FULL; g.fillStyle = o.c; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a, a + w); g.closePath(); g.fill(); if (all.length > 1) { g.strokeStyle = 'rgba(16,22,46,.55)'; g.lineWidth = 1.4; g.stroke(); } a += w; }
    a = -Math.PI / 2; for (const o of all) { const w = o.n / sum * FULL, size = clamp(Math.min(w * R * .62, 98 / Math.max(3, [...o.s].length)), 5.5, mode === 'guess' ? 17 : 16); g.save(); g.rotate(a + w / 2); K.text(g, o.s, R - 9, size * .36, size, '#fffdf6', 'right', .2); g.restore(); a += w; } return pic;
  }
  return {
    free: () => false, stop: drop, get over() { return A.host && done; }, start() { if (A.host) next(A.t()); },
    tick(T) {
      if (ph === 'spin' && spin) { const n = Math.floor(angle(T) / FULL * PEGS); if (n !== peg) { peg = n; kickAt = now(); if (now() - pegAt > 42) { pegAt = now(); A.sfx('peg', .55); } } }
      const want = ph === 'pick' && mode === 'write' && A.play; if (want !== field) { field = want; A.field?.(want ? { x: AX, y: 322, w: AW, h: 30, hint: '넣고 싶은 것을 적고 Enter', max: LONG, size: 13 } : null, s => { if (A.host) add(0, s); else if (s.trim()) A.send('w', K.short(s.trim(), LONG)); }); }
      if (!A.host || done || !ph) return; if (mode === 'who' && ph === 'pick' && T > until - 100) { go(Math.random()); return; }
      if (ph === 'pick' && T > until) { if (able(T)) go(Math.random()); else if (mode === 'write') until = T + 15000; } else if (ph === 'spin' && T > until) settle(T); else if (ph === 'show' && T > until) next(T);
    },
    down(x, y) { if (A.host) { if (near(x, y)) grab(); } }, up: free, release: free,
    key(code, on, again) {
      if (code === 'Space' && A.host) { if (on && !again) grab(); else if (!on) free(); return true; } const n = /^(?:Digit|Numpad)([1-5])$/.exec(code); if (!n || mode !== 'guess') return false; if (on && !again) bet(n[1] - 1); return true;
    },
    hear(no, [k, a, b]) { if (k === 'b' && a === i && ph === 'pick' && Number.isInteger(b) && PAY[b]) { bets.set(no, b); A.dirty(); } if (k === 'w') add(no, a); },
    left(no) { bets.delete(no); score.delete(no); if (mode === 'who' && ph === 'pick') { items = items.filter(o => o.by[0] !== no); A.dirty(); } }, told(d) { if (d.e) { A.tip(String(d.e)); A.sfx('wrong', .5); } },
    state: () => ({ i, p: ph, f: Math.round(from), u: Math.round(until), b: [...bets], q: items.map(o => [o.s, o.by]), z: spin, h: hit, s: [...score], k: picks }),
    ...(A.host ? {} : { state(d) {
      if (d.i !== i) mine = -1; if (d.p === 'show' && ph !== 'show') pickAt = now(); i = d.i; ph = d.p; from = d.f; until = d.u; items = (d.q || []).map(([s, by]) => ({ s: String(s), by: by || [] })); spin = d.z || null; hit = d.h; picks.splice(0, 99, ...(d.k || []));
      bets.clear(); for (const [no, k] of d.b || []) bets.set(no, k); if (mine >= 0 && ph === 'pick') bets.set(A.me, mine); score.clear(); for (const [no, n] of d.s || []) score.set(no, n);
    } }),
    draw(c, T) {
      const t = now(), rot = angle(T), show = ph === 'show', all = parts(); K.back(c, 'bg_board'); K.strip(c, A, '돌림판 ' + Math.max(1, i + 1) + ' / ' + A.o.n, ph === 'pick' ? until - T : undefined, mode === 'write' ? ASK : PICK, { mid: ph === 'spin' ? '돌아가는 중' : '' });
      c.save(); c.translate(X, Y); c.rotate(rot); c.drawImage(disk(), -R, -R, R * 2, R * 2); c.restore(); K.put(c, 'wheel', 0, X, Y, 512, 512, RIM, { rot }); K.put(c, 'needle', 0, X, Y - R - 24, 80, 40, .2, { rot: ph === 'spin' ? -.45 * Math.exp((kickAt - t) / 80) : 0 });
      if (A.host && able(T) && A.P.over && near(A.P.x, A.P.y)) A.ui.cursor = 'pointer';
      if (hold) { const p = power(); K.plate(c, X - 74, Y + 40, 148, 24, 'rgba(12,16,36,.92)', 12); K.plate(c, X - 66, Y + 48, 132, 8, '#33406b', 4); K.plate(c, X - 66, Y + 48, Math.max(8, 132 * p), 8, p > .75 ? '#ff8d78' : '#8fe3c4', 4); }
      if (show && all[hit]) { const big = Math.min(26, 210 / Math.max(4, [...all[hit].s].length) * 1.5), pop = t - pickAt < 140 ? 1.18 - (t - pickAt) / 780 : 1; K.plate(c, X - 122, Y - 27, 244, 54, all[hit].c, 16); c.strokeStyle = '#fffdf6'; c.lineWidth = 3; c.beginPath(); c.roundRect(X - 122, Y - 27, 244, 54, 16); c.stroke(); K.text(c, all[hit].s + (mode === 'guess' ? ' 칸!' : ''), X, Y + big * .37, big * pop, '#fffdf6', 'center', .2); }
      if (mode === 'guess') table(c, show); else if (mode === 'write') list(c, show); else line(c, show);
      if (mode === 'write' && ph === 'pick') return; const say = foot(T); K.plate(c, AX, 316, AW, 38, 'rgba(12,16,36,.86)', 10); K.fold(c, say[0], 11.6, AW - 20, 2).forEach((s, k, two) => K.text(c, s, AX + AW / 2, 339 - (two.length - 1) * 7 + k * 14, 11.6, say[1], 'center', .2));
    },
    result() {
      if (mode === 'who') return { title: picks.length > 1 ? '추랑이 ' + picks.length + '명을 뽑았어요' : picks.length ? A.name(picks[0]) + ' 님이 뽑혔어요' : '아무도 안 뽑혔어요', list: picks.map((no, k) => [no, k + 1 + '번째로 뽑힘', 0]) };
      const rows = [0, ...A.players()].map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]); return { title: rows[0][1] ? M.first(A, rows[0][0]) : '아무도 못 맞혔어요', list: rows.map(([no, n]) => [no, n + '점']) };
    },
  };
  function foot(T) {
    if (ph === 'spin') return ['어디에 멈출까요?', C.amber]; if (ph === 'show') { if (mode === 'guess') { const n = [...bets.values()].filter(k => k === RING[hit]).length; return [n ? n + '명이 맞혔어요. ' + PAY[RING[hit]] + '점!' : '아무도 못 맞혔어요', n ? C.mint : C.ivory]; } return mode === 'who' ? [(items[hit]?.s || '') + ' 님이 뽑혔어요', C.amber] : ['“' + (items[hit]?.s || '') + '” 당첨!', C.amber]; }
    if (A.host) return able(T) ? [hold ? '놓으면 돌아가요' : '돌림판을 누르고 있다가 놓으면 돌아가요 (Space)', C.mint] : ['추랑이들이 고르고 있어요', C.soft];
    return mode === 'guess' && A.play ? [mine < 0 ? '바늘이 멈출 칸을 고르세요' : PAY[mine] + '점 칸을 골랐어요. 돌리기 전에는 바꿀 수 있어요', mine < 0 ? C.amber : C.mint] : ['라그가 곧 돌려요', C.soft];
  }
  // 맞히기: 칸마다 고른 사람
  function table(c, show) {
    PAY.forEach((n, k) => {
      const y = 30 + k * 56, who = [...bets].filter(o => o[1] === k).map(o => o[0]), can = ph === 'pick' && A.play, over = can && A.ui.spot('bet' + k, AX, y, AW, 52, () => bet(k)), on = mine === k, win = show && RING[hit] === k; c.save(); if (show && !win) c.globalAlpha *= .45; K.plate(c, AX, y, AW, 52, win || on ? '#2f4075' : over ? '#26325f' : 'rgba(16,22,46,.9)', 9); K.plate(c, AX + 7, y + 7, 62, 38, TONE[k], 8); K.text(c, n + '점', AX + 38, y + 32, 17, '#fffdf6', 'center', .2);
      if (win || on) { c.strokeStyle = win ? '#ffd08a' : C.mint; c.lineWidth = 2.4; c.beginPath(); c.roundRect(AX + 1, y + 1, AW - 2, 50, 8); c.stroke(); } K.text(c, RING.filter(q => q === k).length + '칸', AX + 78, y + 19, 10, C.dim, 'left', .2); const most = 8; who.slice(0, most).forEach((no, j) => K.face(c, A, no, AX + 88 + j * 19, y + 34, 18)); if (who.length > most) K.text(c, '+' + (who.length - most), AX + 88 + most * 19, y + 38, 10, C.ivory, 'left', .2);
      K.text(c, who.length ? who.length + '명' : '', AX + AW - 10, y + 19, 10.4, C.amber, 'right', .2); c.restore();
    });
  }
  // 적기: 지금까지 적힌 것. 라그가 누르면 빠진다
  function list(c, show) {
    K.plate(c, AX, 28, AW, 288, 'rgba(12,16,36,.86)', 9); K.text(c, items.length ? '적힌 것 ' + items.length + '가지' : '아직 적힌 것이 없어요', AX + AW / 2, 44, 10.6, C.amber, 'center', .2); const tall = 16.4;
    items.forEach((o, k) => { const x = AX + 6 + k % 2 * 125, y = 50 + Math.floor(k / 2) * tall, own = o.by.includes(A.me) && A.play, hot = A.host && ph === 'pick' && A.ui.spot('cut' + k, x, y, 123, tall - 1.5, () => cut(k)), win = show && k === hit; K.plate(c, x, y, 123, tall - 1.5, win ? '#7a5a1f' : hot ? '#6b2f3a' : own ? '#2b4a55' : '#222c55', 5); K.plate(c, x + 3, y + 3.4, 8, 8, parts()[k].c, 3); K.text(c, o.s, x + 15, y + 11.4, [...o.s].length > 9 ? 7.4 : 9, own ? C.mint : C.ivory, 'left', .2); K.text(c, hot ? '빼기' : o.by.length > 1 ? '×' + o.by.length : '', x + 118, y + 11.2, 8.4, hot ? C.red : C.amber, 'right', .2); });
    if (ph === 'pick') K.text(c, A.host ? (items.length > 1 ? '돌림판을 누르면 돌아가요. 적힌 것을 누르면 빠져요' : '두 가지가 넘으면 돌릴 수 있어요') : '한 사람이 두 가지까지 넣을 수 있어요. 같은 것은 칸이 커져요', AX + AW / 2, 309, 8.8, C.soft, 'center', .2);
  }
  // 뽑기: 지금까지 뽑힌 사람
  function line(c, show) {
    K.plate(c, AX, 28, AW, 280, 'rgba(12,16,36,.86)', 9); K.text(c, '뽑힌 추랑이', AX + AW / 2, 45, 11, C.amber, 'center', .2); if (!picks.length) K.text(c, '아직 없어요', AX + AW / 2, 168, 12, C.dim, 'center', .2);
    const last = picks[picks.length - 1]; if (show && last) { K.person(c, A.look(last), AX + AW / 2, 196, 6 + Math.floor(now() / 170) % 2, 2.4); K.text(c, A.name(last), AX + AW / 2, 222, 17, C.mint, 'center', .2); } else if (last) { K.person(c, A.look(last), AX + AW / 2, 176, Math.floor(now() / 280) % 4, 1.7); K.text(c, A.name(last), AX + AW / 2, 200, 13, C.ivory, 'center', .2); }
    picks.slice(0, 8).forEach((no, k) => { const x = AX + 30 + k % 4 * 66, y = 252 + Math.floor(k / 4) * 32; K.face(c, A, no, x - 12, y, 20); K.text(c, k + 1 + '. ' + K.short(A.name(no), 4), x, y + 4, 8.8, C.soft, 'left', .2); });
  }
}
M.GAMES.wheel = { art: ['wheel', 'needle', 'rag'], make };
})();
