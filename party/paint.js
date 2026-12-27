/* 시청자 추랑이와 소품을 그린다. 라그 화면과 시청자 화면이 함께 쓴다.
   그림은 모두 assets/guest의 시트이고, 여기서는 투구와 옷의 표식 색을 고른 색으로 바꾸고 칸을 골라 놓기만 한다. */
(function () {
'use strict';
const D = window.PARTY_DATA, ANCHOR = window.PARTY_ART.anchor;
// 시트: 칸 너비, 칸 높이, 가로 칸 수. 칸 하나는 화면에서 절반 크기로 그린다
const SHEET = { props1: [160, 160, 8], props2: [160, 160, 8], stick: [400, 100, 1], bottle: [80, 80, 8], water: [160, 160, 8], mat: [160, 80, 4], frame: [320, 160, 2], hats: [80, 80, 8], hearts: [32, 32, 3], lobby: [160, 160, 4],
  // 일반 방에 넣는 물건들. 화면 베끼기가 순서를 번호로 쓰므로 새 시트는 늘 맨 뒤에 붙인다
  big: [240, 240, 8], puddle: [640, 80, 1], box2: [160, 160, 8], burst: [320, 320, 6] };
const LIST = Object.keys(SHEET);
// 칸마다 손에 쥐거나 바닥에 닿는 점
const GRIP = {
  props1: i => i === 0 ? [80, 148] : i < 5 ? [10, 87.5] : i === 5 ? [80, 80] : i === 15 ? [80, 84] : i === 17 || i === 18 ? [80, 138] : i === 22 ? [80, 80] : i === 23 ? [80, 72] : [80, 147],
  props2: i => i === 0 ? [80, 94] : i < 4 ? [80, 123] : i === 12 ? [80, 72] : i === 13 ? [80, 80] : i > 15 ? [80, 94] : [80, 148],
  stick: i => i ? [12.5, 50] : [200, 50], bottle: i => i > 0 && i < 5 ? [40, 65] : [40, 67], water: i => i < 4 ? [80, 147] : [15, 125], mat: () => [80, 65],
  frame: () => [160, 80], hats: () => [40, 67.5], hearts: () => [16, 16], lobby: () => [80, 148],
  big: i => i < 3 || i === 6 ? [120, 120] : i < 16 ? [120, 222.5] : i < 21 ? [0, 222.5] : i < 23 ? [120, 169] : [139, 222.5],
  puddle: () => [320, 73.75], box2: i => i === 0 || i === 8 || i === 12 || i === 16 ? [80, 80] : i === 15 ? [80, 107] : [80, 147.5], burst: () => [160, 275],
};
const art = {};
const image = name => {
  if (!art[name]) { const i = art[name] = new Image(); i.src = D.ART + name + '.webp'; }
  return art[name];
};
const ready = i => i.complete && i.naturalWidth > 0;
function load() { for (const o of D.OUTFITS) image(o.id); for (const n of LIST) image(n); image('row'); bubbleArt(); }

// ---------- 색 바꾸기 ----------
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const WHITE = [255, 255, 255], HELM = [.25, .426, .61], CLOTH = [.314, .545, .751];
const ramps = new Map();
function ramp(color, steps) {
  const key = color + steps[0];
  if (ramps.has(key)) return ramps.get(key);
  const mid = rgb(color), lum = (mid[0] * .3 + mid[1] * .59 + mid[2] * .11) / 255, dark = mid.map((v, i) => v * (.5 + .24 * lum) + (i === 2 ? 5 : 0)), light = mix(mid, WHITE, .3 + .3 * lum), [a, b, c] = steps;
  const table = Array.from({ length: 256 }, (_, i) => { const l = i / 255; return (l <= a ? dark.map(v => v * l / a) : l <= b ? mix(dark, mid, (l - a) / (b - a)) : l <= c ? mix(mid, light, (l - b) / (c - b)) : mix(light, WHITE, (l - c) / (1 - c))).map(Math.round); });
  if (ramps.size > 200) ramps.clear();
  ramps.set(key, table);
  return table;
}
let bench = null;
const cells = new Map();          // 물들인 칸. 오래 안 쓴 것부터 버린다
/* look: {o: 옷 번호, h: 투구 색, c: 옷 색, d: 장식 번호(-1은 없음)} */
function cellOf(look, i) {
  const key = look.o + look.h + look.c + i, kept = cells.get(key);
  if (kept) { cells.delete(key); cells.set(key, kept); return kept; }
  const sheet = image(D.OUTFITS[look.o].id);
  if (!ready(sheet)) return null;
  const out = document.createElement('canvas'); out.width = out.height = 160;
  if (!bench) { const b = document.createElement('canvas'); b.width = b.height = 160; bench = b.getContext('2d', { willReadFrequently: true }); }
  bench.clearRect(0, 0, 160, 160);
  bench.drawImage(sheet, i % 8 * 160, Math.floor(i / 8) * 160, 160, 160, 0, 0, 160, 160);
  try {
    const shot = bench.getImageData(0, 0, 160, 160), p = shot.data, helm = ramp(look.h, HELM), cloth = ramp(look.c, CLOTH);
    for (let n = 0; n < p.length; n += 4) {
      if (!p[n + 3]) continue;
      const r = p[n], g = p[n + 1], b = p[n + 2], pink = Math.min(r, b) - g, green = g - Math.max(r, b);
      const table = pink > 14 && pink > Math.max(r, b) * .15 ? helm : green > 14 && green > g * .15 ? cloth : null;
      if (!table) continue;
      const to = table[Math.min(255, Math.round(r * .3 + g * .59 + b * .11))];
      p[n] = to[0]; p[n + 1] = to[1]; p[n + 2] = to[2];
    }
    out.getContext('2d').putImageData(shot, 0, 0);
  } catch (e) { out.getContext('2d').drawImage(bench.canvas, 0, 0); }      // 파일로 바로 연 화면에서는 색을 읽지 못한다
  cells.set(key, out);
  if (cells.size > 420) cells.delete(cells.keys().next().value);
  return out;
}

// ---------- 놓기 ----------
function smooth(c) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; }
// 소품 한 칸을 화면 좌표에 놓는다. 잡는 점이 (x, y)에 온다
function stamp(c, name, i, x, y, o = {}) {
  const sheet = image(name), [w, h, cols] = SHEET[name], [gx, gy] = GRIP[name](i), k = .5 * (o.k || 1);
  if (!ready(sheet) || o.alpha <= 0) return;
  c.save(); smooth(c);
  if (o.alpha < 1) c.globalAlpha *= o.alpha;
  c.translate(x, y); if (o.rot) c.rotate(o.rot); c.scale((o.dir < 0 ? -1 : 1) * k, k * (o.sy || 1));
  c.drawImage(sheet, i % cols * w, Math.floor(i / cols) * h, w, h, -gx, -gy, w, h);
  c.restore();
}
/* 추랑이 한 마리. m: {x, y(발바닥), cell, dir, k, alpha, rot, hide, props:[[시트, 칸, dx, dy, 기울기, 표시, 크기]...]}
   dx, dy는 오른쪽을 볼 때 발바닥에서 잰 칸 화소. 표시: 1 몸 뒤, 2 투구 위에서 잰 자리 */
function guest(c, look, m) {
  const pic = cellOf(look, m.cell);
  if (!pic || m.alpha <= 0) return;
  const k = .5 * (m.k || 1), spot = ANCHOR[D.OUTFITS[look.o].id][m.cell], ax = spot[0] - 80, ay = spot[1] - 137.5, turn = spot[2] * Math.PI / 180;
  c.save(); smooth(c);
  if (m.alpha < 1) c.globalAlpha *= m.alpha;
  c.translate(m.x, m.y); c.scale((m.dir < 0 ? -1 : 1) * k, k);
  if (m.rot) { c.translate(0, -47); c.rotate(m.rot); c.translate(0, 47); }
  const hold = back => {
    for (const [sheet, i, dx, dy, rot, flag, size] of m.props || []) {
      if (!!(flag & 1) !== back) continue;
      c.save();
      if (flag & 2) { c.translate(ax, ay); c.rotate(turn); }
      stamp(c, sheet, i, dx, dy, { rot, k: 2 * (size || 1) });
      c.restore();
    }
  };
  hold(true);
  if (!m.hide) {
    c.drawImage(pic, -80, -137.5);
    const hats = image('hats');
    if (look.d >= 0 && ready(hats)) { c.save(); c.translate(ax, ay); c.rotate(turn); c.drawImage(hats, look.d * 80, 0, 80, 80, -36, -61, 72, 72); c.restore(); }
  }
  hold(false);
  c.restore();
}

// ---------- 이름표와 말풍선 ----------
const INK = 'rgba(16,22,46,.93)', IVORY = '#f4ecd8';
const font = size => '900 ' + size + 'px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
function txt(c, s, x, y, size, color = IVORY, align = 'left', edge = .32) {
  c.font = font(size); c.textAlign = align; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  if (edge) { c.lineWidth = Math.max(1.6, size * edge); c.strokeStyle = INK; c.strokeText(s, x, y); }
  c.fillStyle = color; c.fillText(s, x, y);
}
// [방해] 이름. 편은 옷 색이 아니라 글자로 알린다
function tag(c, name, side, x, y, size = 7.6, color = IVORY) {
  const s = D.SIDES[side], small = size * .8;
  c.font = font(small); const a = s ? c.measureText(s.name).width + 3 : 0;
  c.font = font(size); const from = x - (a + c.measureText(name).width) / 2;
  if (s) txt(c, s.name, from, y, small, s.color);
  txt(c, name, from + a, y, size, color);
}
function hearts(c, n, x, y, k = .5, crack) { for (let i = 0; i < D.N.hearts; i++) stamp(c, 'hearts', i < n ? 0 : i === n && crack ? 2 : 1, x + (i - 1) * 17 * k, y, { k }); }
let bubbles = null;
function bubbleArt() { if (!bubbles) { bubbles = new Image(); bubbles.src = 'assets/show/ui/bubble_0.png'; } return bubbles; }
const wraps = new Map();
function wrap(c, text, size, most) {
  const key = size + '|' + most + '|' + text;
  if (wraps.has(key)) return wraps.get(key);
  c.font = font(size);
  const lines = [];
  let line = '';
  for (const ch of text) {
    if (line && c.measureText(line + ch).width > most) {
      const cut = line.lastIndexOf(' ');
      if (cut > line.length * .45 && ch !== ' ') { lines.push(line.slice(0, cut)); line = line.slice(cut + 1) + ch; } else { lines.push(line); line = ch === ' ' ? '' : ch; }
    } else line += ch;
  }
  if (line) lines.push(line);
  const out = { lines: lines.slice(0, 4), wide: Math.max(...lines.map(s => c.measureText(s).width), 8) };
  if (wraps.size > 240) wraps.clear();
  wraps.set(key, out);
  return out;
}
// 종이 말풍선. 꼬리 끝이 (x, y)에 온다. 모서리는 늘리지 않는다
function bubble(c, text, x, y, o = {}) {
  const pic = bubbleArt(), size = o.size || 7.6, { lines, wide } = wrap(c, text, size, o.w || 112), right = o.right || 640;
  if (!ready(pic) || !lines.length) return;
  const k = .36, s = 28, e = s * k, gap = size * 1.3, w = Math.max(30, wide + 13), h = lines.length * gap + 6 + 17 * k, flip = x - 5 + w > right - 3;
  c.save(); smooth(c);
  if (o.alpha < 1) c.globalAlpha *= o.alpha;
  const left = Math.max(3, flip ? Math.min(x + 5, right - 3) - w : x - 5), top = Math.max(2, y - h);
  c.save(); c.translate(flip ? left + w : left, top); if (flip) c.scale(-1, 1);
  const xs = [[0, s, 0, e], [s, 136, e, w - 2 * e], [164, s, w - e, e]], ys = [[0, s, 0, e], [s, 8, e, h - 2 * e], [36, s, h - e, e]];
  for (const [sy, sh, dy, dh] of ys) for (const [sx, sw, dx, dw] of xs) if (dh > 0 && dw > 0) c.drawImage(pic, sx, sy, sw, sh, dx, dy, dw + .2, dh + .2);
  c.restore();
  lines.forEach((line, i) => txt(c, line, left + w / 2, top + 4 + size * .86 + i * gap, size, '#2a2438', 'center', 0));
  c.restore();
}
// 명단에 넣을 얼굴. 같은 차림이면 한 번만 만든다
const shots = new Map();
function photo(look, i = 0) {
  const key = [look.o, look.h, look.c, look.d, i].join();
  if (shots.has(key)) return shots.get(key);
  if (!ready(image(D.OUTFITS[look.o].id)) || !ready(image('hats'))) return '';
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  guest(cv.getContext('2d'), look, { x: 60, y: 122, cell: i, dir: 1, k: 1.62 });
  let out = '';
  try { out = cv.toDataURL(); } catch (e) { return ''; }
  if (shots.size > 160) shots.clear();
  shots.set(key, out);
  return out;
}
window.PARTY_PAINT = { load, image, ready, stamp, guest, txt, tag, hearts, bubble, photo, font, LIST, fresh: () => cells.clear() };
})();
