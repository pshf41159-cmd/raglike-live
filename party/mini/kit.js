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
  coin: [96, 96, 6], hand: [128, 128, 2], tools: [128, 128, 7], board: [1024, 1024, 1],
  cards2: [512, 256, 3], cards3: [512, 256, 3], mat: [1024, 1024, 1], spots: [128, 128, 2], yut: [192, 192, 6], ox: [576, 384, 2], chair: [160, 192, 2], radio: [256, 256, 4], hands: [192, 192, 4], bomb: [160, 160, 6], boom: [320, 320, 8], soot: [160, 160, 2],
  rope: [512, 64, 1], ribbon: [96, 128, 1], cup: [256, 320, 2], crown: [96, 80, 1], things: [128, 128, 8], room0: [900, 840, 1], room1: [900, 840, 1], room2: [900, 840, 1], rag2: [256, 256, 6], rag3: [256, 256, 4],
  fruit: [256, 256, 6], jar: [800, 900, 1], swing: [960, 420, 2], roller: [192, 192, 2], flips: [128, 160, 3],
  cards4: [512, 256, 3], rag4: [256, 256, 4], keeper: [256, 256, 6], post: [1200, 560, 1], ball: [128, 128, 4], ice: [160, 160, 2], maze: [128, 128, 4], bucket: [128, 128, 2], splat: [192, 192, 6],
  cards5: [512, 256, 3], wheel: [1024, 1024, 1], needle: [160, 200, 1], hurdle: [192, 192, 4], tower: [320, 160, 4], mines: [128, 128, 6], target: [900, 900, 1], dart: [160, 160, 4],
  cards6: [512, 256, 3], orb: [128, 128, 1], bar: [288, 96, 1], pegs: [128, 128, 4], grass: [512, 512, 1], sand: [256, 256, 1], pond: [256, 256, 1], lane: [256, 256, 1], golf: [128, 192, 4], roles: [192, 192, 4], bell: [192, 192, 2], fruitcard: [192, 256, 2], rack: [980, 840, 1], disc: [128, 128, 2], othello: [960, 960, 1], claw: [192, 256, 3], machine: [1000, 840, 1], pickup: [128, 128, 3],
  cards7: [512, 256, 3], watch: [576, 640, 2], signal: [256, 512, 3],
  cards8: [512, 256, 3], glass: [192, 128, 4], chest: [256, 256, 2],
  cards9: [512, 256, 3], baton: [96, 96, 1], flag2: [128, 192, 6],
  cards10: [512, 256, 3], dalgona: [512, 512, 4], needle2: [160, 160, 1], jail: [320, 256, 2], cards11: [512, 256, 2], dice: [128, 128, 10], cards12: [512, 256, 1],
  bg_field: [1920, 1080, 1], bg_board: [1920, 1080, 1], bg_pick: [1920, 1080, 1], bg_sky: [1920, 1080, 1], bg_yard: [1920, 1080, 1] };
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
// 0.5도씩 도는 방향 720개. 같은 곱셈을 되풀이해서 만들므로 어느 화면에서나 같은 값이다(구슬 경주와 미니 골프의 도는 막대)
const TURN = []; for (let i = 0, a = 1, b = 0; i < 720; i++) { TURN.push([a, b]); [a, b] = [a * .9999619230641713 - b * .008726535498373935, a * .008726535498373935 + b * .9999619230641713]; }
// 막대 그림을 (x0, y0)에서 (x1, y1)까지 놓는다. r 두께의 반. 양 끝은 두고 가운데만 되풀이한다. row 0 나무, 1 도는 막대, 2 오가는 발판
function stick(c, row, x0, y0, x1, y1, r) { const k = r / 30, d = Math.hypot(x1 - x0, y1 - y0); c.save(); c.translate(x0, y0); c.rotate(Math.atan2(y1 - y0, x1 - x0)); slab(c, 'bar', row, -r - 4 * k, -24 * k, d + 2 * r + 8 * k, k); c.restore(); }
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
// 글자 사이에서 줄을 바꾼다(가까이에 띄어쓴 곳이 있으면 거기서). most줄을 넘으면 끝을 …로 줄인다
function fold(c, s, size, w, most = 2) {
  const key = 'f' + size + '|' + w + '|' + most + '|' + s; if (wraps.has(key)) return wraps.get(key);
  c.font = PAINT.font(size); const out = [], wide = a => c.measureText(a.join('')).width; let rest = [...String(s).trim()];
  while (rest.length && out.length < most) {
    let n = 1; while (n < rest.length && wide(rest.slice(0, n + 1)) <= w) n++;
    if (n < rest.length) { if (out.length === most - 1) { out.push(rest.slice(0, Math.max(1, n - 1)).join('') + '…'); break; } const cut = rest.lastIndexOf(' ', n); if (cut > n * .5) n = cut; }
    out.push(rest.slice(0, n).join('').trim()); rest = [...rest.slice(n).join('').trim()];
  }
  if (wraps.size > 200) wraps.clear(); wraps.set(key, out); return out;
}
const short = (s, n) => { const a = [...String(s ?? '')]; return a.length > n ? a.slice(0, n - 1).join('') + '…' : a.join(''); };
const time = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

// ---------- 난수. 같은 씨앗이면 라그 화면과 시청자 화면에서 같은 값이 나온다 ----------
function rng(seed) { let a = seed >>> 0; const f = () => { a = a + 0x6D2B79F5 >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f.int = n => Math.floor(f() * n); f.pick = list => list[f.int(list.length)]; f.mix = list => { for (let i = list.length - 1; i > 0; i--) { const j = f.int(i + 1); [list[i], list[j]] = [list[j], list[i]]; } return list; }; return f; }
// 참거짓 줄을 짧은 글로, 짧은 글을 다시 참거짓 줄로
function pack(bits) { let s = ''; for (let i = 0; i < bits.length; i += 5) { let n = 0; for (let j = 0; j < 5; j++) if (bits[i + j]) n |= 1 << j; s += n.toString(32); } return s; }
function unpack(s, n) { const out = []; for (let i = 0; i < n; i++) { const v = parseInt(String(s)[Math.floor(i / 5)] || '0', 32) || 0; out.push(!!(v >> i % 5 & 1)); } return out; }

// ---------- 사람 ----------
const PLAIN = { o: 0, h: '#e53d8f', c: '#2f9e57', d: -1 };                      // 아무 표시도 없는 추랑이
// 팀전에서는 투구가 팀의 색이 된다
const dyed = new WeakMap(), teamed = (look, side) => { let o = dyed.get(look); if (!o) dyed.set(look, o = []); return o[side] ||= { ...look, h: M.DATA.SIDE[side][1] }; };
const person = (c, look, x, y, i, k, o = {}) => { PAINT.guest(c, look || PLAIN, { x, y, cell: i, dir: o.dir || 1, k, alpha: o.alpha ?? 1, rot: o.rot || 0, props: [] }); if (look?.crown && !(o.alpha <= 0)) wear(c, look, x, y, i, k, o); };
// 지난 대회에서 우승한 추랑이는 다음 대회까지 왕관을 쓴다. 투구에서 잰 자리에 얹어 자세를 따라간다
const crowns = new WeakMap(), crowned = look => { let o = crowns.get(look); if (!o) crowns.set(look, o = { ...look, d: -1, crown: true }); return o; };
function wear(c, look, x, y, i, k, o) { const a = window.PARTY_ART.anchor[window.PARTY_DATA.OUTFITS[look.o].id]?.[i], s = .5 * k; if (!a) return; c.save(); if (o.alpha < 1) c.globalAlpha *= o.alpha; c.translate(x, y); c.scale(o.dir < 0 ? -s : s, s); if (o.rot) { c.translate(0, -47); c.rotate(o.rot); c.translate(0, 47); } c.translate(a[0] - 80, a[1] - 137.5); c.rotate(a[2] * Math.PI / 180); put(c, 'crown', 0, 0, -4, 48, 70, .84); c.restore(); }
// 라그의 얼굴만. 가운데가 (x, y), 너비 w
function ragFace(c, x, y, w) { const pic = image('rag'); if (ready(pic)) c.drawImage(pic, 4 * 256 + 66, 38, 128, 100, x - w / 2, y - w * .39, w, w * .78); }
const rag = (c, i, x, y, k, o) => put(c, o?.sheet || 'rag', i, x, y, 128, 244, k, o);
/* 놀이판에 선 사람 하나. 0은 라그, 0보다 크면 시청자, 0보다 작으면 빈자리를 채운 추랑이다
   o: {cell 추랑이의 자세, rag [시트, 칸] 라그의 자세, k 크기, dir, alpha, flip 라그를 뒤집는가, name 이름표를 붙이는가} */
function body(c, A, no, x, y, o = {}) {
  const k = o.k || .95, mine = no === A.me && A.play;
  if (no) person(c, no > 0 ? A.look(no) : PLAIN, x, y, o.cell || 0, k, { dir: o.dir, alpha: o.alpha }); else { const [sheet, i] = o.rag || ['rag', 4]; rag(c, i, x, y, k * .33, { sheet, alpha: o.alpha, flip: o.flip ?? o.dir < 0 }); }
  if (o.name && no >= 0) { const tag = mine ? '나' : A.name(no); c.save(); if (o.alpha < 1) c.globalAlpha *= o.alpha; text(c, tag, x, y - (no ? 51 : 70) * k, mine ? 10.6 : 8.6, mine ? C.mint : C.ivory, 'center'); c.restore(); }
}
// 자리를 옮기는 사람들. 어디로 갈지만 정하면 화면마다 따로 걸어간다. speed는 1밀리초에 가는 길이
function crowd(speed = .3) {
  const all = new Map(); let seen = now();
  return {
    all, get: no => all.get(no), drop: no => all.delete(no),
    go(no, x, y, jump) { const o = all.get(no); if (!o || jump) all.set(no, { x, y, tx: x, ty: y, dir: 1, go: false }); else { o.tx = x; o.ty = y; } },
    tick() {
      const t = now(), dt = Math.min(80, t - seen); seen = t;
      for (const o of all.values()) { const dx = o.tx - o.x, dy = o.ty - o.y, d = Math.hypot(dx, dy); o.go = d > 1; if (!o.go) { o.x = o.tx; o.y = o.ty; continue; } const k = Math.min(1, speed * dt / d); o.x += dx * k; o.y += dy * k; if (Math.abs(dx) > 2) o.dir = dx > 0 ? 1 : -1; }
    },
  };
}
const who = (A, no) => (no ? A.name(no) + ' 님이' : '라그가');
// 놀이 카드 그림. 순서대로 cards에 아홉, cards2에 열둘, cards3에 여덟, cards4에 여섯, cards5부터 cards9까지 아홉씩, cards10에 여섯, cards11에 넷, cards12에 하나 있다
const DECK = [['cards', 0], ['cards2', 9], ['cards3', 21], ['cards4', 29], ['cards5', 35], ['cards6', 44], ['cards7', 53], ['cards8', 62], ['cards9', 71], ['cards10', 80], ['cards11', 86], ['cards12', 90]];
// 이어 붙이는 무늬 그림으로 네모를 채운다. s 무늬 한 장의 크기, shift 왼쪽으로 흘러간 만큼. 그림이 아직 없으면 아무것도 하지 않는다
function weave(c, name, x, y, w, h, s, shift = 0) { const pic = image(name); if (!ready(pic)) return; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); for (let a = x - ((shift % s) + s) % s; a < x + w; a += s) for (let b = y; b < y + h; b += s) c.drawImage(pic, a, b, s + .4, s + .4); c.restore(); }
const card = (c, id, x, y, w, h) => { const i = M.DATA.ORDER.indexOf(id), [name, from] = DECK.filter(o => o[1] <= i).pop() || DECK[0]; cell(c, name, i - from, x, y, w, h); };
// 걷는 라그의 자세. (dx, dy) 걷는 쪽, t 시각. body의 rag와 dir에 그대로 넣는다
const stroll = (dx, dy, t) => { const f = Math.floor(t / 110) % 4; return dx ? { rag: ['rag4', 4 + f], dir: dx } : { rag: ['rag4', (dy < 0 ? 8 : 0) + f], dir: 1 }; };
// 놀이판에 서 있는 사람이 채팅으로 한 말
const says = (c, A, no, x, y) => { const s = no && A.talk(no); if (s) PAINT.bubble(c, s, clamp(x, 8, W - 8), y, { size: 7.4, w: 116, alpha: 1 }); };
const face = (c, A, no, x, y, w) => { if (no) person(c, A.look(no), x, y + w * .46, 0, w / 62); else ragFace(c, x, y, w); };
/* 순위표. rows: [{no, text, dim, rank 등수(없으면 차례대로)}] 좋은 차례로. 내 줄이 밖으로 밀리면 맨 아래에 따로 적는다. 순위가 바뀌면 줄이 새 자리로 미끄러져 간다 */
const boards = new Map();                                                      // 순위표마다 줄이 지금 있는 자리 {at 마지막으로 그린 때, y {번호: 자리}}
function ranks(c, A, x, y, w, h, rows, o = {}) {
  plate(c, x, y, w, h, 'rgba(12,16,36,.78)', 7);
  let top = y + 5;
  if (o.title) { text(c, o.title, x + w / 2, y + 14, 10, C.amber, 'center'); top = y + 20; }
  const step = o.step || 21, most = Math.max(1, Math.floor((y + h - top - 2) / step)), mine = rows.findIndex(r => r.no === A.me), list = rows.slice(0, most).map((r, i) => [r, i]);
  if (mine >= most) list[most - 1] = [rows[mine], mine];
  const id = x + ',' + y + ',' + (o.title || ''), t = now(), old = boards.get(id), book = old && t - old.at < 400 ? old : { at: t, y: new Map() }, pull = 1 - Math.exp(-(t - book.at) / 90); book.at = t; boards.set(id, book);
  list.map(([r, i], n) => { const to = top + n * step, was = book.y.get(r.no), yy = was === undefined || Math.abs(was - to) < .5 ? to : was + (to - was) * pull; book.y.set(r.no, yy); return [r, i, yy, yy < to]; }).sort((a, b) => a[3] - b[3]).reverse().forEach(([r, i, yy]) => {
    const me = r.no === A.me;
    if (me) plate(c, x + 3, yy, w - 6, step - 1, 'rgba(164,218,203,.22)', 5); const side = A.team ? A.team(r.no) : -1; if (side >= 0) plate(c, x + 2, yy + 3, 3.6, step - 7, M.DATA.SIDE[side][1], 1.8);
    text(c, String(r.rank || i + 1), x + 12, yy + step * .7, 10, (r.rank || i + 1) < 4 ? C.amber : C.dim, 'center', .2);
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
   canvas 위의 단추와 마우스를 맡는다. on: {down(x, y, e), move(x, y), up(x, y), right(x, y) 마우스 오른쪽, off(), wheel(내려간 만큼) 마우스 휠을 썼으면 참} 단추를 누르지 않았을 때만 불린다 */
function screen(canvas, on) {
  const c = canvas.getContext('2d'), P = { x: -99, y: -99, down: false, over: false, touch: false }; let hits = [], next = [], hot = '', pressed = '', pressedAt = 0, k = 2, cursor = '';
  const at = e => { const r = canvas.getBoundingClientRect(); P.x = (e.clientX - r.left) / r.width * W; P.y = (e.clientY - r.top) / r.height * H; P.touch = e.pointerType !== 'mouse'; };
  const under = () => { for (let i = hits.length - 1; i >= 0; i--) { const q = hits[i]; if (P.x >= q.x && P.x <= q.x + q.w && P.y >= q.y && P.y <= q.y + q.h) return q; } return null; };
  canvas.style.touchAction = 'none';
  canvas.addEventListener('mousedown', e => e.preventDefault());
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (e.button > 0) { if (e.button === 2) { at(e); P.over = true; if (!under()) on.right?.(P.x, P.y); } return; }
    at(e); P.over = true; const q = under();
    if (q) { if (!q.off) { pressed = q.id; pressedAt = now(); q.run?.(); } else on.deny?.(); return; }
    P.down = true; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 잡지 못해도 진행 */ }
    on.down?.(P.x, P.y, e);
  });
  canvas.addEventListener('pointermove', e => { at(e); P.over = true; on.move?.(P.x, P.y); });
  const lift = e => { at(e); if (P.down) { P.down = false; on.up?.(P.x, P.y); } };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('pointerleave', () => { P.over = false; if (!P.down) { P.x = P.y = -99; on.off?.(); } });
  // 휠을 놀이가 썼을 때만 창이 따라 내려가지 않게 막는다
  canvas.addEventListener('wheel', e => { if (e.ctrlKey || !on.wheel) return; const h = canvas.clientHeight || H; if (on.wheel(e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? h : 1) / h * H)) e.preventDefault(); }, { passive: false });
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

/* 글을 적는 칸 하나를 놀이판 위에 올린다. canvas() 놀이판. 돌려주는 함수는 field(place, run)이다
   place {x, y, w, h 화면 격자의 자리, hint, max 글자 수, size 글자 크기, keep Enter를 눌러도 글을 남기는가, live(글) 적을 때마다}, null이면 치운다. run(적은 글)은 Enter를 눌렀을 때
   field가 돌려주는 {text, focus()}로 적던 글을 읽거나 바꾼다. 한글을 쓰던 중에 Enter를 누르면 글자가 다 맺힌 뒤에 보낸다 */
function writer(canvas) {
  let input = null;
  return (place, run) => {
    input?.remove(); input = null; const pad = canvas(), box = pad?.parentNode; if (!place || !box) return null;
    const it = input = document.createElement('input'), s = pad.offsetWidth / W, r = pad.offsetHeight / H, pc = (v, all) => (v / (all || 1) * 100).toFixed(4) + '%'; let waiting = false;
    Object.assign(it, { className: 'party-mini-in', maxLength: place.max || 20, placeholder: place.hint || '', autocomplete: 'off', spellcheck: false });
    Object.assign(it.style, { left: pc(pad.offsetLeft + place.x * s, box.clientWidth), top: pc(pad.offsetTop + place.y * r, box.clientHeight), width: pc(place.w * s, box.clientWidth), height: pc(place.h * r, box.clientHeight), fontSize: Math.max(matchMedia('(pointer: coarse)').matches ? 16 : 12, (place.size || 12) * s).toFixed(1) + 'px' });
    const send = () => { waiting = false; const v = it.value; if (!place.keep) it.value = ''; run?.(v); };
    it.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') { it.blur(); return; } if (e.key !== 'Enter') return; if (e.isComposing) { waiting = true; return; } e.preventDefault(); send(); });
    it.addEventListener('compositionend', () => { if (waiting) setTimeout(() => { if (waiting && it === input) send(); }); });
    it.addEventListener('keyup', e => e.stopPropagation()); it.addEventListener('paste', e => { if (place.live) e.preventDefault(); }); if (place.live) it.addEventListener('input', () => place.live(it.value));
    box.append(it); it.focus({ preventScroll: true });
    return { get text() { return it.value; }, set text(v) { waiting = false; it.value = v; }, focus: () => it.focus({ preventScroll: true }) };
  };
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
M.kit = { TURN, stick, fold, weave, stroll, writer, trail, W, H, C, SHEET, image, load, ready, skin, cell, put, slab, back, nine, panel, plate, text, lines, block, short, time, rng, pack, unpack, PLAIN, crowned, teamed, person, body, crowd, card, who, ragFace, rag, says, face, ranks, strip, screen, sparks, race, smooth, now, clamp };
})();
