/* 미니게임들이 함께 쓰는 연장: 그림 읽기와 놓기, 글과 단추, 난수, 자리 고르기, 순위표.
   라그 화면과 시청자 화면이 같은 파일을 쓴다. 좌표는 모두 640x360 격자다(아래 관람석은 빼고). */
(function () {
'use strict';
const M = window.MINI, PAINT = window.PARTY_PAINT, B = window.PARTY_BODY, { clamp } = B;
const W = 640, H = 360, ART = 'assets/mini/', now = () => performance.now();
const C = { ink: '#10162e', ivory: '#f7f0de', soft: '#d6dcec', dim: '#9aa6c6', mint: '#a4dacb', amber: '#ffd08a', red: '#ff9a86', green: '#8fe3c4' };
// 시트: 칸 너비, 칸 높이, 가로 칸 수
const SHEET = { cards: [512, 256, 3], tiles: [96, 96, 10], apple: [128, 128, 4], stone: [128, 128, 3], puff: [192, 192, 8], plat: [288, 128, 1], ground: [288, 480, 1], flag: [128, 192, 6], goal: [384, 384, 1],
  spike: [192, 128, 5], log: [144, 144, 8], glove: [384, 160, 6], crate: [192, 192, 4], cloud: [240, 112, 4], icons: [128, 128, 5], rag: [256, 256, 6], hammer: [256, 256, 5], hole: [256, 128, 2], tree: [576, 768, 1],
  coin: [96, 96, 6], hand: [128, 128, 2], tools: [128, 128, 7], board: [1024, 1024, 1], bg_board: [1920, 1080, 1], bg_pick: [1920, 1080, 1], bg_sky: [1920, 1080, 1], bg_yard: [1920, 1080, 1] };
const art = {}, frames = {};
const image = name => { if (!art[name]) { art[name] = new Image(); art[name].src = ART + name + '.webp'; } return art[name]; };
const load = names => names.forEach(image);
const ready = i => i.complete && i.naturalWidth > 0;
const skin = name => { if (!frames[name]) { frames[name] = new Image(); frames[name].src = 'assets/show/ui/' + name + '.png'; } return frames[name]; };
const smooth = c => { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; };
// 시트의 한 칸을 왼쪽 위 (x, y), 크기 w x h로 놓는다
function cell(c, name, i, x, y, w, h, o) {
  const pic = image(name), [cw, ch, cols] = SHEET[name];
  if (!ready(pic) || o && o.alpha <= 0) return;
  if (o) { c.save(); if (o.alpha < 1) c.globalAlpha *= o.alpha; if (o.flip) { c.translate(x + w, y); c.scale(-1, 1); x = y = 0; } if (o.rot) { c.translate(x + w / 2, y + h / 2); c.rotate(o.rot); x = -w / 2; y = -h / 2; } }
  c.drawImage(pic, i % cols * cw, Math.floor(i / cols) * ch, cw, ch, x, y, w, h);
  if (o) c.restore();
}
// 시트의 칸 안에서 잰 점 (gx, gy)가 (x, y)에 오게 k배로 놓는다
function put(c, name, i, x, y, gx, gy, k, o = {}) {
  const pic = image(name), [cw, ch, cols] = SHEET[name];
  if (!ready(pic) || o.alpha <= 0) return;
  c.save(); if (o.alpha < 1) c.globalAlpha *= o.alpha;
  c.translate(x, y); if (o.rot) c.rotate(o.rot); c.scale(o.flip ? -k : k, k);
  c.drawImage(pic, i % cols * cw, Math.floor(i / cols) * ch, cw, ch, -gx, -gy, cw, ch); c.restore();
}
// 가로로만 늘어나는 조각(발판, 땅): 양 끝 72칸은 그대로, 가운데만 늘린다. row는 줄 번호, tall은 그릴 높이(그림의 화소)
function slab(c, name, row, x, y, w, k, tall, o = {}) {
  const pic = image(name), [cw, ch] = SHEET[name], end = Math.min(72 * k, w / 2), sy = row * ch, h = tall || ch;
  if (!ready(pic) || o.alpha <= 0) return;
  c.save(); if (o.alpha < 1) c.globalAlpha *= o.alpha;
  const top = y - 24 * k;
  c.drawImage(pic, 0, sy, 72, h, x, top, end, h * k); c.drawImage(pic, cw - 72, sy, 72, h, x + w - end, top, end, h * k);
  const mid = w - end * 2, step = 144 * k, n = Math.max(1, Math.round(mid / step));
  if (mid > .5) for (let i = 0; i < n; i++) c.drawImage(pic, 72, sy, 144, h, x + end + mid / n * i - .15, top, mid / n + .3, h * k);
  c.restore();
}
function back(c, name) { const pic = image(name); c.fillStyle = '#151a38'; c.fillRect(0, 0, W, H); if (ready(pic)) c.drawImage(pic, 0, 0, W, H); }
// 틀 그림의 모서리는 두고 가운데만 늘린다. s 그림에서 모서리 크기, e 화면에서 모서리 크기
function nine(c, pic, s, x, y, w, h, e) {
  if (!ready(pic)) { c.fillStyle = 'rgba(16,22,46,.92)'; c.fillRect(x, y, w, h); return; }
  const iw = pic.naturalWidth, ih = pic.naturalHeight, ey = Math.min(e, h / 2), ex = Math.min(e, w / 2);
  const xs = [[0, s, 0, ex], [s, iw - 2 * s, ex, w - 2 * ex], [iw - s, s, w - ex, ex]], ys = [[0, s, 0, ey], [s, ih - 2 * s, ey, h - 2 * ey], [ih - s, s, h - ey, ey]];
  for (const [sy, sh, dy, dh] of ys) for (const [sx, sw, dx, dw] of xs) if (dw > 0 && dh > 0) c.drawImage(pic, sx, sy, sw, sh, x + dx, y + dy, dw + .2, dh + .2);
}
const panel = (c, x, y, w, h) => nine(c, skin('panel_0'), 48, x, y, w, h, 12);
function plate(c, x, y, w, h, color = 'rgba(12,16,36,.72)', r = 6) { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }
const text = (c, s, x, y, size, color = C.ivory, align = 'left', edge = .3) => PAINT.txt(c, s, x, y, size, color, align, edge);
// 띄어쓴 자리에서만 줄을 바꾼다
const wraps = new Map();
function lines(c, s, size, w) {
  const key = size + '|' + w + '|' + s;
  if (wraps.has(key)) return wraps.get(key);
  c.font = PAINT.font(size); const out = [];
  for (const part of String(s).split('\n')) {
    let line = '';
    for (const word of part.split(' ')) { const next = line ? line + ' ' + word : word; if (line && c.measureText(next).width > w) { out.push(line); line = word; } else line = next; }
    out.push(line);
  }
  if (wraps.size > 200) wraps.clear();
  wraps.set(key, out); return out;
}
function block(c, s, x, y, size, w, o = {}) { const all = lines(c, s, size, w), gap = size * (o.gap || 1.5); all.forEach((line, i) => text(c, line, x, y + i * gap, size, o.color, o.align, o.edge ?? .2)); return y + all.length * gap; }
const short = (s, n) => { const a = [...String(s ?? '')]; return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join(''); };
const time = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

// ---------- 난수. 같은 씨앗이면 라그 화면과 시청자 화면에서 같은 값이 나온다 ----------
function rng(seed) { let a = seed >>> 0; const f = () => { a = a + 0x6D2B79F5 >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.int = n => Math.floor(f() * n); f.pick = list => list[f.int(list.length)]; f.mix = list => { for (let i = list.length - 1; i > 0; i--) { const j = f.int(i + 1); [list[i], list[j]] = [list[j], list[i]]; } return list; }; return f; }
// 참거짓 줄을 짧은 글로, 짧은 글을 다시 참거짓 줄로
function pack(bits) { let s = ''; for (let i = 0; i < bits.length; i += 5) { let n = 0; for (let j = 0; j < 5; j++) if (bits[i + j]) n |= 1 << j; s += n.toString(32); } return s; }
function unpack(s, n) { const out = []; for (let i = 0; i < n; i++) { const v = parseInt(String(s)[Math.floor(i / 5)] || '0', 32) || 0; out.push(!!(v >> i % 5 & 1)); } return out; }

// ---------- 사람 ----------
const PLAIN = { o: 0, h: '#e53d8f', c: '#2f9e57', d: -1 };                      // 아무 표시도 없는 추랑이
const person = (c, look, x, y, i, k, o = {}) => PAINT.guest(c, look || PLAIN, { x, y, cell: i, dir: o.dir || 1, k, alpha: o.alpha ?? 1, rot: o.rot || 0, props: [] });
// 라그의 얼굴만. 가운데가 (x, y), 너비 w
function ragFace(c, x, y, w) { const pic = image('rag'); if (ready(pic)) c.drawImage(pic, 4 * 256 + 66, 38, 128, 100, x - w / 2, y - w * .39, w, w * .78); }
const rag = (c, i, x, y, k, o) => put(c, 'rag', i, x, y, 128, 244, k, o);
// 놀이판에 서 있는 사람이 채팅으로 한 말
const says = (c, A, no, x, y) => { const s = no && A.talk(no); if (s) PAINT.bubble(c, s, clamp(x, 8, W - 8), y, { size: 7.4, w: 116, alpha: 1 }); };
const face = (c, A, no, x, y, w) => { if (no) person(c, A.look(no), x, y + w * .46, 0, w / 62); else ragFace(c, x, y, w); };
/* 순위표. rows: [{no, text, dim, mark}] 좋은 차례로. 내 줄이 밖으로 밀리면 맨 아래에 따로 적는다 */
function ranks(c, A, x, y, w, h, rows, o = {}) {
  plate(c, x, y, w, h, 'rgba(12,16,36,.78)', 7);
  let top = y + 5;
  if (o.title) { text(c, o.title, x + w / 2, y + 14, 10, C.amber, 'center'); top = y + 20; }
  const step = o.step || 21, most = Math.max(1, Math.floor((y + h - top - 2) / step)), mine = rows.findIndex(r => r.no === A.me), list = rows.slice(0, most).map((r, i) => [r, i]);
  if (mine >= most) list[most - 1] = [rows[mine], mine];
  list.forEach(([r, i], n) => {
    const yy = top + n * step, me = r.no === A.me;
    if (me) plate(c, x + 3, yy, w - 6, step - 1, 'rgba(164,218,203,.22)', 5);
    text(c, String(i + 1), x + 12, yy + step * .7, 10, i < 3 ? C.amber : C.dim, 'center', .2);
    c.save(); if (r.dim) c.globalAlpha *= .5; face(c, A, r.no, x + 29, yy + step / 2, step * .92); c.restore();
    c.font = PAINT.font(9.4); const tail = c.measureText(r.text).width, room = w - 46 - tail - 8; let name = r.no === A.me && r.no ? '나' : A.name(r.no);
    while (name.length > 1 && c.measureText(name).width > room) name = name.replace(/…$/, '').slice(0, -1) + '…';
    text(c, name, x + 42, yy + step * .7, 9.4, r.dim ? C.dim : me ? C.mint : C.ivory, 'left', .2);
    text(c, r.text, x + w - 7, yy + step * .7, 9.4, r.dim ? C.dim : C.amber, 'right', .2);
  });
}
// 놀이 화면 맨 위의 띠: 이름, 남은 시간
function strip(c, A, name, left, total, o = {}) {
  c.fillStyle = 'rgba(12,16,36,.86)'; c.fillRect(0, 0, W, 23);
  text(c, name, 10, 16, 12, C.ivory, 'left', .2);
  if (left === undefined) { if (o.mid) text(c, o.mid, 320, 16, 12, C.amber, 'center', .2); return; }
  const k = clamp(left / total, 0, 1), hot = left < 10000, x = 206, w = 200;
  plate(c, x, 8, w, 8, '#2a3560', 4); if (k > .01) plate(c, x, 8, Math.max(8, w * k), 8, hot ? '#ff8d78' : '#8fe3c4', 4);
  text(c, time(left), x + w + 10, 16.5, 13, hot ? C.red : C.ivory, 'left', .2);
}

/* ---------- 화면 하나 ----------
   canvas 위의 단추와 마우스를 맡는다. on: {down(x, y, e), move(x, y), up(x, y), off()} 단추를 누르지 않았을 때만 불린다 */
function screen(canvas, on) {
  const c = canvas.getContext('2d'), P = { x: -99, y: -99, down: false, over: false, touch: false }; let hits = [], next = [], hot = '', pressed = '', pressedAt = 0, k = 2, cursor = '';
  const at = e => { const r = canvas.getBoundingClientRect(); P.x = (e.clientX - r.left) / r.width * W; P.y = (e.clientY - r.top) / r.height * H; P.touch = e.pointerType !== 'mouse'; };
  const under = () => { for (let i = hits.length - 1; i >= 0; i--) { const q = hits[i]; if (P.x >= q.x && P.x <= q.x + q.w && P.y >= q.y && P.y <= q.y + q.h) return q; } return null; };
  canvas.style.touchAction = 'none';
  canvas.addEventListener('mousedown', e => e.preventDefault());
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    at(e); P.over = true; const q = under();
    if (q) { if (!q.off) { pressed = q.id; pressedAt = now(); q.run?.(); } else on.deny?.(); return; }
    P.down = true; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 잡지 못해도 진행 */ }
    on.down?.(P.x, P.y, e);
  });
  canvas.addEventListener('pointermove', e => { at(e); P.over = true; on.move?.(P.x, P.y); });
  const lift = e => { at(e); if (P.down) { P.down = false; on.up?.(P.x, P.y); } };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('pointerleave', () => { P.over = false; if (!P.down) { P.x = P.y = -99; on.off?.(); } });
  const self = {
    c, P, get k() { return k; }, get hot() { return hot; }, set cursor(v) { cursor = v; },
    begin() {
      const px = canvas.clientWidth * (window.devicePixelRatio || 1), want = clamp(Math.ceil(px / W * 2) / 2, 2, 3), w = Math.round(W * want), h = Math.round(H * want);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      k = want; next = []; c.setTransform(k, 0, 0, k, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; smooth(c); cursor = '';
    },
    end() { hits = next; const q = P.over ? under() : null; hot = q ? q.id : ''; const want = q ? q.off ? 'default' : 'pointer' : cursor || 'default'; if (canvas.style.cursor !== want) canvas.style.cursor = want; },
    // 누를 수 있는 자리만 잡는다
    spot(id, x, y, w, h, run, off) { next.push({ id, x, y, w, h, run, off }); return hot === id && !off; },
    button(id, label, x, y, w, h, run, o = {}) {
      const over = self.spot(id, x, y, w, h, run, o.off), tap = pressed === id && now() - pressedAt < 130;
      c.save(); if (o.off) c.globalAlpha *= .5;
      nine(c, skin(tap ? 'btn_2' : over || o.on ? 'btn_1' : 'btn_0'), 28, x, y, w, h, Math.min(9, h * .4));
      text(c, label, x + w / 2, y + h / 2 + (o.size || 10) * .36 + (tap ? .8 : 0), o.size || 10, o.color || (o.on ? C.mint : C.ivory), 'center', .22); c.restore();
      return over;
    },
    // 밝은 단추. 한 화면에 하나만 쓴다
    main(id, label, x, y, w, h, run, o = {}) {
      const over = self.spot(id, x, y, w, h, run, o.off), tap = pressed === id && now() - pressedAt < 130;
      plate(c, x, y + (tap ? 1 : 0), w, h, o.off ? '#33406b' : over ? '#c4f0e3' : '#a4dacb', h / 2);
      text(c, label, x + w / 2, y + h / 2 + (o.size || 13) * .36 + (tap ? 1 : 0), o.size || 13, o.off ? C.dim : '#10162e', 'center', 0);
      return over;
    },
  };
  return self;
}

// ---------- 사라질 때 나오는 솜과 떠오르는 글 ----------
function sparks() {
  let pops = [], words = [];
  return {
    pop(x, y, size = 40) { pops.push({ x, y, size, at: now() }); if (pops.length > 90) pops.shift(); },
    word(x, y, s, color = C.amber, size = 14) { words.push({ x, y, s, color, size, at: now() }); if (words.length > 24) words.shift(); },
    draw(c, dx = 0) {
      const t = now();
      pops = pops.filter(o => t - o.at < 400); words = words.filter(o => t - o.at < 1000);
      for (const o of pops) cell(c, 'puff', Math.min(7, Math.floor((t - o.at) / 50)), o.x - o.size / 2 - dx, o.y - o.size / 2, o.size, o.size);
      for (const o of words) { const n = (t - o.at) / 1000; c.save(); c.globalAlpha = Math.min(1, (1 - n) * 3); text(c, o.s, o.x - dx, o.y - 16 * (1 - (1 - n) * (1 - n)), o.size, o.color, 'center', .34); c.restore(); }
    },
    clear() { pops = []; words = []; },
  };
}

/* ---------- 점수 겨루기 ----------
   저마다 제 판을 하고 점수만 라그 화면에 모은다. 라그 화면은 모은 점수와 라그의 판(구경하는 사람에게 보여 줄 것)을 0.5초마다 알린다 */
function race(A, { most, unit, board }) {
  const all = new Map(), mine = { s: 0, done: false }; let sent = '', at = 0;
  const row = no => { let o = all.get(no); if (!o) all.set(no, o = { s: 0, done: false }); return o; };
  return {
    mine, all,
    start() { for (const no of A.players()) if (!all.has(no)) all.set(no, { s: 0, done: false }); if (!all.has(0)) all.set(0, { s: 0, done: false }); },
    add(n) { mine.s = clamp(mine.s + n, 0, most); if (A.play) Object.assign(row(A.me), mine); },
    finish() { mine.done = true; if (A.play) Object.assign(row(A.me), mine); at = 0; },
    // 시청자: 바뀐 점수를 보낸다. 라그: 모인 점수를 알린다
    tick() {
      if (now() - at < Math.max(480, A.gap() * 2)) return;
      if (!A.host) { const s = mine.s + '|' + mine.done; if (A.play && s !== sent) { sent = s; at = now(); A.send('s', mine.s, mine.done ? 1 : 0); } return; }
      Object.assign(row(0), mine);
      const d = { s: [...all].map(([no, o]) => [no, o.s, o.done ? 1 : 0]) }; if (A.watchers() && board) d.b = board();
      const s = JSON.stringify(d); if (s !== sent) { sent = s; at = now(); A.say(d); }
    },
    hear(no, [k, s, done]) { if (k !== 's' || !Number.isInteger(s)) return; const o = row(no); o.s = clamp(s, o.s, most); if (done) o.done = true; },
    fast(d) { for (const [no, s, done] of d.s || []) { const o = row(no); if (no === A.me && A.play) continue; o.s = +s || 0; o.done = !!done; } },
    drop: no => all.delete(no),
    get over() { return [...all.values()].every(o => o.done); },
    rows: () => [...all].sort((a, b) => b[1].s - a[1].s).map(([no, o]) => ({ no, text: o.s + unit })),
  };
}
/* 다른 사람의 움직임. 드문드문 오는 자리를 조금 늦게 이어서 매끄럽게 보여 준다. 얼마나 늦게 볼지는 소식이 늦는 만큼 스스로 맞춘다
   t 보낸 사람이 잰 때, T 지금(둘 다 놀이가 시작된 뒤의 밀리초), every 자리를 보내는 간격 */
function trail(every = 170) {
  let list = [], lag = 200;
  return {
    push(t, x, y, s, T) {
      if (![t, x, y].every(Number.isFinite) || list.length && t <= list[list.length - 1].t) return;
      const late = clamp(T - t, 0, 1200); lag = Math.max(late, lag + (late - lag) * .05);
      list.push({ t, x, y, s }); if (list.length > 14) list.shift();
    },
    at(T) {
      if (!list.length) return null;
      const t = T - lag - every; let i = list.length - 1; while (i > 0 && list[i].t > t) i--;
      const a = list[i], b = list[i + 1];
      if (!b || t <= a.t) return a;
      if (Math.hypot(b.x - a.x, b.y - a.y) > 220) return a;                         // 깃발로 돌아간 것이다. 날아가는 것처럼 그리지 않는다
      const k = (t - a.t) / (b.t - a.t); return { t, x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, s: k < .5 ? a.s : b.s };
    },
    get last() { return list[list.length - 1] || null; },
  };
}
M.kit = { trail, W, H, C, SHEET, image, load, ready, skin, cell, put, slab, back, nine, panel, plate, text, lines, block, short, time, rng, pack, unpack, PLAIN, person, ragFace, rag, says, face, ranks, strip, screen, sparks, race, smooth, now, clamp };
})();
