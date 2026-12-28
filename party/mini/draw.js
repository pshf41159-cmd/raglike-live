/* 그림 맞히기. 한 사람이 낱말 셋 가운데 하나를 골라 그리고, 나머지는 채팅으로 맞힌다. 라그는 화면 아래의 칸에 답을 적는다.
   차례, 낱말, 답과 점수는 라그 화면이 정한다. 낱말은 그리는 사람에게만 알린다. 선은 0.25초마다 묶어서 보낸다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K, { WORDS } = M.DATA;
const X = 12, Y = 28, PW = 420, PH = 290, FINE = 3, PICK = 11000, DRAW = 70000, SHOW = 5000, MOST = 2600;
const INKS = ['#23262f', '#8b909c', '#e23b3b', '#f08a2c', '#f5c92e', '#4aa84f', '#3f8fe0', '#7a55c7', '#8a5a34', '#f3a6b4'], PAPER = '#fffdf6', WIDE = [3, 7, 15];
const plain = s => String(s).normalize('NFC').replace(/[\s.,!?~'"]/g, '').toLowerCase();
const two = v => clamp(Math.round(v * FINE), 0, 1295).toString(36).padStart(2, '0');
const write = p => { let s = ''; for (const v of p) s += two(v); return s; }, read = s => { const p = []; for (let i = 0; i + 3 < s.length; i += 4) p.push(parseInt(s.slice(i, i + 2), 36) / FINE || 0, parseInt(s.slice(i + 2, i + 4), 36) / FINE || 0); return p; };

// ---------- 종이 한 장. strokes: [{c 색 번호(-1은 지우개), w 굵기 번호, p [x, y, ...]}] ----------
function paper() {
  const pic = document.createElement('canvas'), g = pic.getContext('2d'); pic.width = PW * FINE; pic.height = PH * FINE; let strokes = [];
  function wipe() { g.setTransform(FINE, 0, 0, FINE, 0, 0); g.fillStyle = PAPER; g.fillRect(0, 0, PW, PH); }
  function ink(o, from) {
    const p = o.p, start = Math.max(0, from - 2); g.strokeStyle = g.fillStyle = o.c < 0 ? PAPER : INKS[o.c]; g.lineWidth = WIDE[o.w] * (o.c < 0 ? 2.2 : 1); g.lineCap = g.lineJoin = 'round';
    g.beginPath(); if (p.length === 2) { g.arc(p[0], p[1], g.lineWidth / 2, 0, 7); g.fill(); return; } g.moveTo(p[start], p[start + 1]); for (let i = start + 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke();
  }
  function all() { wipe(); for (const o of strokes) ink(o, 0); }
  wipe();
  return {
    pic, get strokes() { return strokes; }, get size() { return strokes.reduce((n, o) => n + o.p.length / 2, 0); },
    begin(c, w, x, y) { strokes.push({ c, w, p: [x, y] }); ink(strokes[strokes.length - 1], 0); }, add(x, y) { const o = strokes[strokes.length - 1]; o.p.push(x, y); ink(o, o.p.length - 2); },
    cut(n) { if (strokes.length > n) { strokes = strokes.slice(0, n); all(); } }, set(list) { strokes = list; all(); },
    // 묶음 하나를 옮겨 그린다. [번호, 색, 굵기, 몇째 점부터, 점들] 또는 [남길 선의 수]
    take(ops) {
      for (const op of Array.isArray(ops) ? ops.slice(0, 60) : []) {
        if (op.length === 1) { this.cut(clamp(op[0] | 0, 0, 9999)); continue; }
        const [k, c, w, from, s] = op; if (!(k <= strokes.length && k >= 0) || !(c >= -1 && c < INKS.length) || !WIDE[w] || typeof s !== 'string') continue;
        const o = strokes[k] || (strokes[k] = { c, w, p: [] }); if (from * 2 > o.p.length || this.size > MOST + 400) continue;
        const at = from * 2; o.p.length = at; o.p.push(...read(s)); if (o.p.length) ink(o, at);
      }
    },
    save: () => strokes.map(o => [o.c, o.w, write(o.p)]), load(list) { this.set((list || []).filter(o => WIDE[o[1]] && o[0] < INKS.length).map(([c, w, s]) => ({ c, w, p: read(String(s)) })).filter(o => o.p.length)); },
  };
}

function make(A) {
  const sheet = paper(), score = new Map([[0, 0]]), used = new Set(), rnd = Math.random, news = [];
  // i 몇째 그림, d 그리는 사람, ph 'pick' 'draw' 'show', u 끝나는 때, w 낱말(라그 화면과 그리는 사람만), h 글자 수와 귀띔, ok 맞힌 사람
  let cur = { i: -1, d: 0, ph: '', u: 0, w: '', h: '', ok: [] }, order = [], choices = [], early = null, ended = false, color = 0, wide = 1, rub = false, pen = false, sentAt = 0, serial = 0, got = 0, askAt = 0, marks = { n: 0, len: 0 }, cuts = [], field = false, guess = null, winAt = -1e9;
  const drawing = () => cur.ph === 'draw' && A.play && cur.d === A.me, give = (no, n) => score.set(no, (score.get(no) || 0) + n), guessers = () => [...(cur.d ? [0] : []), ...A.players().filter(no => no !== cur.d)];
  function fresh() { sheet.set([]); marks = { n: 0, len: 0 }; cuts = []; serial = got = 0; pen = false; }

  // ---------- 차례(라그 화면) ----------
  function next() {
    const i = cur.i + 1, list = A.players(), n = A.o.n;
    if (i >= n || A.o.who === 'them' && !list.length) { ended = true; return; }
    const viewer = () => { order = order.filter(no => list.includes(no)); if (!order.length) order = list.slice().sort(() => rnd() - .5); return order.shift() ?? 0; };
    const d = A.o.who === 'rag' ? 0 : A.o.who === 'them' ? viewer() : i % 2 ? viewer() : 0;
    choices = []; while (choices.length < 3) { const w = WORDS[Math.floor(rnd() * WORDS.length)]; if (!used.has(w) && !choices.includes(w)) choices.push(w); }
    cur = { i, d, ph: 'pick', u: A.t() + PICK, w: '', h: '', ok: [] }; fresh(); if (d) A.tell(d, { c: choices, i }); A.loud('ready', .7); A.dirty();
  }
  function choose(k) { const w = choices[k]; if (cur.ph !== 'pick' || !w) return; used.add(w); Object.assign(cur, { ph: 'draw', u: A.t() + DRAW, w, h: '○'.repeat([...w].length) }); fresh(); if (cur.d) A.tell(cur.d, { w }); A.loud('whistle', .5); A.dirty(); }
  function reveal() { cur.ph = 'show'; cur.u = A.t() + SHOW; pen = false; A.loud(cur.ok.length ? 'correct' : 'finish', .7); A.dirty(); }
  function correct(no) { const left = clamp((cur.u - A.t()) / DRAW, 0, 1); cur.ok.push(no); give(no, 40 + Math.round(60 * left)); give(cur.d, 25); A.loud('correct'); if (guessers().every(n => cur.ok.includes(n))) reveal(); else A.dirty(); }
  // 답을 적은 글이면 참. 그 글은 채팅에 보이지 않는다
  function judge(no, text) {
    if (cur.ph !== 'draw' || !cur.w) return false;
    const has = plain(text).includes(plain(cur.w)); if (has && no !== cur.d && !cur.ok.includes(no) && (no === 0 || A.players().includes(no))) correct(no); return has;
  }
  function answer(s) { s = String(s).trim().slice(0, 20); if (!s || cur.ph !== 'draw' || !cur.d) return; if (judge(0, s)) return; guess = { s, at: now() }; A.say({ g: s }); A.sfx('wrong', .5); }

  // ---------- 그리기 도구 ----------
  function undo() { if (!drawing() || !sheet.strokes.length) return; sheet.cut(sheet.strokes.length - 1); cuts.push(sheet.strokes.length); marks = { n: Math.min(marks.n, sheet.strokes.length), len: 0 }; }
  function clear() { if (!drawing() || !sheet.strokes.length) return; sheet.cut(0); cuts.push(0); marks = { n: 0, len: 0 }; }
  const ops = () => {
    const out = cuts.map(n => [n]); cuts = [];
    for (let k = marks.n; k < sheet.strokes.length; k++) { const o = sheet.strokes[k], from = k === marks.n ? marks.len : 0; if (o.p.length / 2 > from) out.push([k, o.c, o.w, from, write(o.p.slice(from * 2))]); }
    if (sheet.strokes.length) marks = { n: sheet.strokes.length - 1, len: sheet.strokes[sheet.strokes.length - 1].p.length / 2 }; return out;
  };
  function flush() { if (!drawing() || now() - sentAt < Math.max(240, A.gap())) return; const list = ops(); if (!list.length) return; sentAt = now(); serial++; if (A.host) A.say({ s: [cur.i, serial, list] }); else A.send('s', cur.i, serial, list); }
  function tools(c) {
    INKS.forEach((v, i) => { const x = X + 2 + i * 20, on = !rub && color === i, over = A.ui.spot('ink' + i, x, 323, 19, 30, () => { color = i; rub = false; }); K.plate(c, x + 1, on ? 324 : 328, 17, on ? 28 : 21, v, 5); if (on || over) { c.strokeStyle = on ? C.mint : C.ivory; c.lineWidth = 2; c.beginPath(); c.roundRect(x + 1, on ? 324 : 328, 17, on ? 28 : 21, 5); c.stroke(); } });
    [['pen', 0, () => { rub = false; }, !rub], ['rub', 1, () => { rub = true; }, rub], ['w0', 2, () => { wide = 0; }, wide === 0], ['w1', 3, () => { wide = 1; }, wide === 1], ['w2', 4, () => { wide = 2; }, wide === 2], ['undo', 5, undo, false], ['clear', 6, clear, false]].forEach(([id, i, run, on], k) => {
      const x = X + 210 + k * 30, over = A.ui.spot('tool' + id, x, 323, 28, 30, () => { run(); A.sfx('move', .6); }); K.plate(c, x, 323, 28, 30, on ? '#3b4f8c' : over ? '#2c3a6b' : 'rgba(16,22,46,.88)', 6); if (on) { c.strokeStyle = C.mint; c.lineWidth = 1.6; c.beginPath(); c.roundRect(x + 1, 324, 26, 28, 5); c.stroke(); } K.cell(c, 'tools', i, x + 2, 326, 24, 24);
    });
  }
  const drop = () => { if (field) { field = false; A.field?.(null); } };
  return {
    start() { if (A.host) next(); }, stop: drop, free: () => false, get over() { return ended; }, chat: (no, text) => judge(no, text),
    tick(T) {
      flush();
      if (!A.host) {
        if (cur.ph === 'pick' && cur.d === A.me && A.play && !choices.length && now() - askAt > 1200) { askAt = now(); A.send('c'); }
        if (cur.ph === 'draw' && cur.d === A.me && A.play && !cur.w && now() - askAt > 1200) { askAt = now(); A.send('c'); } return;
      }
      if (T > 1500 && !A.players().length) ended = true;                              // 맞힐 사람이 모두 나갔다
      if (ended) { drop(); return; }
      if (cur.ph === 'pick' && T > cur.u) choose(0); else if (cur.ph === 'draw') { if (T > cur.u) reveal(); else if (T > cur.u - DRAW / 2 && !/[^○]/.test(cur.h)) { const a = [...cur.w], k = Math.floor(rnd() * a.length); if (a.length > 1) { cur.h = a.map((s, i) => (i === k ? s : '○')).join(''); A.dirty(); } else cur.h = '한 글자'; } } else if (cur.ph === 'show' && T > cur.u) next();
      const want = cur.ph === 'draw' && !!cur.d && !cur.ok.includes(0) && !ended; if (want !== field) { field = want; A.field?.(want ? { x: 442, y: 324, w: 188, h: 28, hint: '답을 적고 Enter' } : null, answer); }
    },
    down(x, y) { x -= X; y -= Y; if (!drawing() || x < 0 || y < 0 || x > PW || y > PH) return; if (sheet.size > MOST) { A.sfx('wrong', .5); return; } pen = true; sheet.begin(rub ? -1 : color, wide, x, y); },
    move(x, y) { if (!pen || !drawing()) return; x = clamp(x - X, 0, PW); y = clamp(y - Y, 0, PH); const p = sheet.strokes[sheet.strokes.length - 1]?.p; if (p && sheet.size <= MOST && Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) >= 1.8) sheet.add(x, y); }, up() { pen = false; }, release() { pen = false; },
    key(code, on, again) { if (!drawing() || !on || again) return false; if (code === 'KeyZ') { undo(); return true; } return false; },
    draw(c, T) {
      const mine = A.play && cur.d === A.me, name = cur.d ? A.name(cur.d) : '라그', t = now(); K.back(c, 'bg_board'); K.plate(c, X - 3, Y - 3, PW + 6, PH + 6, '#3a4778', 6); c.drawImage(sheet.pic, X, Y, PW, PH);
      if (cur.ph === 'draw') K.strip(c, A, '그림 맞히기 ' + (cur.i + 1) + ' / ' + A.o.n, cur.u - T, DRAW); else K.strip(c, A, '그림 맞히기 ' + (cur.i + 1) + ' / ' + A.o.n);
      // 오른쪽: 그리는 사람, 낱말, 점수
      K.plate(c, 440, 27, 192, 78, 'rgba(12,16,36,.84)', 8); K.face(c, A, cur.d, 464, 50, 34); K.text(c, name, 488, 47, 12, C.ivory, 'left', .2); K.text(c, '그리는 사람', 488, 60, 8.6, C.dim, 'left', .2);
      const word = cur.ph === 'show' ? cur.w : mine && cur.w ? cur.w : cur.h; if (word) K.text(c, word, 536, 92, word.length > 6 ? 16 : 20, cur.ph === 'show' || mine ? C.amber : C.mint, 'center', .22);
      const rows = [...new Set([0, ...A.players(), ...score.keys()])].filter(no => !no || A.name(no)).map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: (cur.ph === 'draw' && cur.ok.includes(o.no) ? '맞힘 ' : '') + o.n + '점' }));
      K.ranks(c, A, 440, 110, 192, 206, rows, { title: '점수' });
      if (guess && t - guess.at < 3000) { K.plate(c, X + 60, Y + PH - 34, 300, 27, 'rgba(12,16,36,.88)', 13); K.text(c, '라그: ' + guess.s, X + 210, Y + PH - 15.5, 13, C.ivory, 'center', .2); }
      const middle = (a, b, color = C.amber) => { K.plate(c, X + 40, Y + 96, PW - 80, 92, 'rgba(12,16,36,.9)', 12); K.text(c, a, X + PW / 2, Y + 136, 21, color, 'center', .22); if (b) K.text(c, b, X + PW / 2, Y + 165, 12, C.ivory, 'center', .2); };
      if (cur.ph === 'pick') {
        if (!mine) middle(name + (cur.d ? ' 님이' : '가') + ' 낱말을 고르고 있어요', Math.max(0, Math.ceil((cur.u - T) / 1000)) + '초', C.ivory);
        else { K.plate(c, X + 40, Y + 76, PW - 80, 132, 'rgba(12,16,36,.92)', 12); K.text(c, '무엇을 그릴까요?', X + PW / 2, Y + 108, 18, C.amber, 'center', .22); choices.forEach((w, i) => A.ui.button('word' + i, w, X + 56 + i * 105, Y + 128, 99, 42, () => { if (A.host) choose(i); else { A.send('w', i); A.sfx('move'); } }, { size: w.length > 5 ? 11.5 : 15 })); K.text(c, Math.max(0, Math.ceil((cur.u - T) / 1000)) + '초 안에 고르세요', X + PW / 2, Y + 194, 10.4, C.soft, 'center', .2); }
      }
      if (cur.ph === 'show') middle('정답: ' + cur.w, cur.ok.length ? cur.ok.length + '명이 맞혔어요' : '아무도 못 맞혔어요');
      if (cur.ph !== 'draw') return;
      if (mine) { tools(c); if (A.P.x > X && A.P.x < X + PW && A.P.y > Y && A.P.y < Y + PH) A.ui.cursor = 'crosshair'; K.text(c, '글자나 숫자는 쓰지 마세요', 536, 342, 10, C.soft, 'center', .2); return; }
      if (cur.ok.includes(A.me) && A.play) { K.plate(c, X + 110, 324, 200, 27, 'rgba(12,16,36,.86)', 13); K.text(c, '맞혔어요!', X + 210, 342.5, t - winAt < 1500 ? 16 : 13, C.mint, 'center', .22); }
      else { K.text(c, A.host ? '오른쪽 아래 칸에 답을 적으세요' : '채팅에 답을 적으세요', X + 210, 342, 12, C.ivory, 'center', .25); if (!A.host && A.play) A.ui.main('say', '답 적기', 482, 323, 108, 29, () => A.chat(), { size: 12.5 }); }
    },
    hear(no, [k, a, b, list]) {
      if (k === 'c' && no === cur.d) A.tell(no, cur.ph === 'pick' ? { c: choices, i: cur.i } : cur.ph === 'draw' ? { w: cur.w } : {}); if (k === 'w' && no === cur.d && cur.ph === 'pick' && Number.isInteger(a)) choose(a);
      if (k === 'q' && cur.ph === 'draw') A.tell(no, { f: [cur.i, cur.d ? got : serial, sheet.save()] });
      if (k === 's' && no === cur.d && cur.ph === 'draw' && a === cur.i && Number.isInteger(b)) { if (b !== got + 1) A.tell(no, { q: 1 }); got = b; sheet.take(list); A.say({ s: [a, b, list] }); }
      if (k === 'f' && no === cur.d && cur.ph === 'draw' && a === cur.i) { if (b) sheet.load([...sheet.save(), ...(list || [])]); else sheet.load(list); A.say({ f: [cur.i, got, sheet.save()] }); }
    },
    left(no) { score.delete(no); cur.ok = cur.ok.filter(n => n !== no); if (no === cur.d && cur.ph !== 'show' && cur.i >= 0 && no) { if (cur.w) reveal(); else next(); } },
    state: () => ({ i: cur.i, d: cur.d, p: cur.ph, u: Math.round(cur.u), h: cur.h, w: cur.ph === 'show' ? cur.w : '', k: cur.ok, s: [...score] }),
    ...(A.host ? {} : { state(d) {
      const word = d.i === cur.i ? cur.w : ''; if (d.i !== cur.i) { choices = early && early.i === d.i ? early.c : []; fresh(); guess = null; } if (d.p === 'draw' && cur.ph === 'pick') fresh();
      if ((d.k || []).includes(A.me) && !cur.ok.includes(A.me) && d.i === cur.i) winAt = now(); if (d.p !== 'draw') pen = false;
      cur = { i: d.i, d: d.d, ph: d.p, u: d.u, w: d.w || word, h: d.h || '', ok: d.k || [] }; score.clear(); for (const [no, n] of d.s || []) score.set(no, n);
    } }),
    fast(d) {
      if (d.g) guess = { s: String(d.g).slice(0, 20), at: now() }; if (cur.d === A.me && A.play) return;
      if (d.s && d.s[0] === cur.i) { if (d.s[1] !== got + 1 && now() - askAt > 1500) { askAt = now(); A.send('q'); } got = d.s[1]; sheet.take(d.s[2]); }
      if (d.f && d.f[0] === cur.i) { got = d.f[1]; sheet.load(d.f[2]); }
    },
    told(d) {
      if (d.c) { early = { i: d.i, c: d.c.map(String).slice(0, 3) }; if (d.i === cur.i) choices = early.c; } if (d.w) cur.w = String(d.w); if (d.f && d.f[0] === cur.i) { got = d.f[1]; sheet.load(d.f[2]); }
      // 라그 화면이 선을 놓쳤다. 처음부터 나누어 다시 보낸다
      if (d.q && drawing()) { const all = sheet.save(); let part = [], size = 0, n = 0; for (const o of [...all, null]) { if (part.length && (!o || size + o[2].length > 6000)) { A.send('f', cur.i, n++, part); part = []; size = 0; } if (o) { part.push(o); size += o[2].length + 8; } } }
    },
    result() { const rows = [...score].filter(([no]) => !no || A.name(no)).sort((a, b) => b[1] - a[1]); return { title: M.first(A, rows[0]?.[0]), list: rows.map(([no, n]) => [no, n + '점']) }; },
  };
}
M.paper = { paper, INKS, WIDE, PW, PH };                                              // 그림 전달하기(relay.js)도 같은 종이를 쓴다
M.GAMES.draw = { art: ['tools', 'rag'], make };
})();
