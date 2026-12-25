/* 미니게임 방과 조건 물건의 그림. 무엇이 어디 있는지는 gates.js, rooms.js, games-a.js, games-b.js가 G.tale.things에 적어 두고,
   여기서는 시트의 칸을 골라 제자리에 놓기만 한다. show/hud.js가 정해진 순서에 under, over, screen을 부른다. */
(function () {
'use strict';
const D = window.DATA, E = window.ENGINE, H = window.WILDS_HUNT_VIEW;
const F = D.GROUND, MINT = '#a4dacb', IVORY = '#f4ecd8', RED = '#ee9383', GOLD = '#eac580', INK = 'rgba(16,22,46,.93)';
const ready = i => i && i.complete && i.naturalWidth > 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);

// 그림 파일, 칸 너비, 칸 높이, 가로 칸 수, 바닥에 닿는 점
const PEOPLE = Object.fromEntries(['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'm1', 'm2', 'm3', 'm3b', 'm4', 'm5', 'm6', 'm7', 'mrag'].map(n => [n, ['story/' + n + '.webp', 192, 192, 6, 96, 176]]));
const SHEET = {
  ...PEOPLE,
  big: ['story/big.webp', 384, 320, 4, 192, 300], icon: ['story/icon.webp', 96, 96, 10, 48, 48],
  towel: ['story/towel.webp', 384, 192, 4, 0, 176], cloud: ['story/cloud.webp', 960, 240, 1, 480, 70], under: ['story/under.webp', 1344, 744, 1, 0, 0], film: ['story/film.webp', 192, 128, 6, 0, 0],
  hammer: ['ch/clock/hammer.png', 128, 128, 4, 64, 116], airfx: ['ch/air/fx_b.png', 256, 256, 4, 128, 236], photofx: ['ch/photo/fx_c.png', 256, 256, 4, 128, 128],
};
// 이어 그리는 줄: 칸에서 줄이 있는 띠의 자리와 두께, 세로로 그려진 줄이면 1
const ROPE = { m3: [146, 34, 0], m4: [88, 16, 1] };
const pic = name => E.loadImage(ASSET_BASE_URL + SHEET[name][0]);

/* 놓인 것 하나를 그린다. 보통은 칸 하나이고, 적힌 것에 따라 달라진다.
   wide 너비: 왼쪽 끝, 가운데 토막, 오른쪽 끝 세 칸을 이어 그 너비로(line이면 한 칸을 되풀이)
   to [x, y]: 거기까지 줄을 잇는다 · crop [x, y, 폭, 높이]: 칸의 일부만 · top: 매달린 점 기준 · mid: 가운데 기준 · text: 글자 */
function draw(c, o) {
  if (o.alpha <= 0 || o.hide) return;
  if (!o.sheet) { if (o.text) { c.save(); c.globalAlpha *= o.alpha; txt(c, o.text, o.x, o.y, o.size, o.color, o.align); c.restore(); } return; }
  const s = SHEET[o.sheet], image = s && pic(o.sheet);
  if (!ready(image)) return;
  const [, w, h, cols, ax, ay] = s, k = o.k, n = o.cell || 0, at = i => [i % cols * w, Math.floor(i / cols) * h], [sx, sy] = at(n);
  const left = -(o.mid ? w / 2 : ax) * k, up = -(o.mid ? h / 2 : o.top ? 16 : ay) * k;
  c.save();
  c.globalAlpha *= o.alpha; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.translate(o.x, o.y);
  if (o.to) {
    const [from, thick, down] = ROPE[o.sheet], dx = o.to[0] - o.x, dy = o.to[1] - o.y, far = Math.hypot(dx, dy) / k;
    c.rotate(Math.atan2(dy, dx) - (down ? Math.PI / 2 : 0));
    for (let i = 0; i < far; i += w) {
      const part = Math.min(w, far - i);
      if (down) c.drawImage(image, sx + from, sy, thick, part, -thick * k / 2, i * k, thick * k, part * k + .3);
      else c.drawImage(image, sx, sy + from, part, thick, i * k, -thick * k / 2, part * k + .3, thick * k);
    }
  } else if (o.wide) {
    const all = o.wide / k, end = Math.min(w, all / 2), mid = all - end * 2, [ax2, ay2] = o.line ? [sx, sy] : at(n + 1), [bx, by] = o.line ? [sx, sy] : at(n + 2);
    c.drawImage(image, sx, sy, end, h, 0, up, end * k + .3, h * k);
    for (let i = 0; i < mid; i += w) { const part = Math.min(w, mid - i); c.drawImage(image, ax2, ay2, part, h, (end + i) * k, up, part * k + .3, h * k); }
    c.drawImage(image, bx + w - end, by, end, h, (end + mid) * k, up, end * k, h * k);
  } else if (o.crop) {
    const [x, y, p, q] = o.crop;
    if (p > 0) c.drawImage(image, sx + x, sy + y, p, q, 0, 0, p * k, q * k);
  } else {
    if (o.angle) c.rotate(o.angle);
    if (o.dir < 0) c.scale(-1, 1);
    c.drawImage(image, sx, sy, w, h, left, up, w * k, h * k);
  }
  c.restore();
}
const font = size => '900 ' + size + 'px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
function txt(c, s, x, y, size, color = IVORY, align = 'left', edge = .3) {
  c.font = font(size); c.textAlign = align; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  c.lineWidth = Math.max(1.8, size * edge); c.strokeStyle = INK; c.strokeText(s, x, y);
  c.fillStyle = color; c.fillText(s, x, y);
}

let G = null;
const layer = (c, name) => { for (const o of G.tale.things.filter(q => q.layer === name).sort((a, b) => (a.z || 0) - (b.z || 0))) draw(c, o); };
function under(c) {
  if (!G.tale?.things.length) return;
  layer(c, 'back');
  // 발밑 그림자: shade에 적힌 너비만큼. 떠 있으면 옅고 작아진다
  for (const o of G.tale.things) if (o.shade && !o.hide && o.alpha > .4 && o.layer !== 'back') H.groundShadow(c, o.x, o.floor ?? F, o.shade, Math.max(0, (o.floor ?? F) - o.y));
  layer(c, 'under');
}
function over(c) {
  if (!G.tale?.things.length) return;
  layer(c, 'over');
  // 추랑이의 한마디는 그 추랑이 머리 위에
  const w = G.job?.kind === 'tale' && G.job.words, o = w && w.who;
  if (!w || !o || o.gone && w.t > 60) return;
  const k = o.k || .5, y = o.y - (o.mid ? 40 * k + 14 : o.top ? 8 : 108 * k + 8), pop = 1 - Math.pow(1 - clamp(w.t / 7, 0, 1), 2);
  c.save(); c.globalAlpha *= Math.min(1, (w.life - w.t) / 12);
  c.translate(clamp(o.x, 84, 596), Math.max(76, y)); c.scale(pop, pop);
  txt(c, w.text, 0, 0, 9.4, IVORY, 'center');
  c.restore();
}

// ---------- 화면 위쪽 ----------
let popAt = -999, was = -1, T = 0;
// 양 끝 장식은 그대로 두고 가운데만 늘린 띠
function band(c, cell, x, y, w, k) {
  const image = pic('m1');
  if (!ready(image)) return;
  const half = 80, mid = w / k - half * 2;
  c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.translate(x, y - 96 * k);
  c.drawImage(image, cell * 192, 0, half, 192, 0, 0, half * k + .3, 192 * k);
  for (let i = 0; i < mid; i += 180) { const p = Math.min(180, mid - i); c.drawImage(image, (cell + 1) * 192 + 6, 0, p, 192, (half + i) * k, 0, p * k + .3, 192 * k); }
  c.drawImage(image, (cell + 2) * 192 + 192 - half, 0, half, 192, (half + mid) * k, 0, half * k, 192 * k);
  c.restore();
}
const medal = (c, cell, x, y, k) => draw(c, { sheet: 'm1', cell, x, y, k, dir: 1, alpha: 1, mid: true });
// 미니게임: 왼쪽에 할 일과 별, 오른쪽에 점수와 남은 시간
function game(c, j) {
  if (j.done) return;
  const secs = Math.ceil(j.left / 60), late = j.rush && j.phase === 'on', star = j.num.star;
  band(c, 0, 4, 24, 226, .62);
  txt(c, j.room.name, 32, 21, 9.6); txt(c, j.room.goal, 32, 32, 7.6, '#c6cfe6');
  if (j.phase !== 'stars') {
    for (let i = 0; i < 3; i++) {
      const fresh = i === j.star - 1 ? j.age - j.starAt : 99, pop = fresh < 12 ? Math.sin(fresh / 12 * Math.PI) * .07 : 0;
      medal(c, i >= j.star ? 6 : fresh < 6 ? 8 : 9, 22 + i * 25, 54, .19 + pop);
    }
    if (j.star < 3) txt(c, '다음 별 ' + star[j.star], 92, 57.5, 7.4, '#c6cfe6');
    else txt(c, '별 셋', 92, 57.5, 7.8, GOLD);
  }
  band(c, 3, 484, 25, 152, .56);
  const hop = Math.max(0, 8 - (j.age - j.popAt));
  txt(c, j.score, 504, 31 + (hop ? -1 : 0), 15 + hop * .35, IVORY);
  medal(c, 10, 578, 25, .15);
  txt(c, secs, 590, 31, late ? 16 + (j.left % 60 > 50 ? 2 : 0) : 14, late ? RED : IVORY);
  // 시작 한마디
  if (j.phase === 'on' && j.age < 78) {
    const k = ease(j.age / 9), out = Math.min(1, (78 - j.age) / 14);
    c.save(); c.globalAlpha *= out; c.translate(320, 150); c.scale(1.6 - .6 * k, 1.6 - .6 * k); txt(c, j.room.call, 0, 0, 27, IVORY, 'center', .24); c.restore();
  }
  // 끝나고 별이 하나씩 박힌다
  if (j.phase === 'stars') {
    const come = ease(j.at / 14);
    c.save(); c.globalAlpha *= come;
    for (let i = 0; i < 3; i++) {
      const on = i < j.lit, fresh = on && i === j.lit - 1 ? j.at - j.litAt : 99, pop = fresh < 14 ? Math.sin(fresh / 14 * Math.PI) * .12 : 0;
      medal(c, !on ? 6 : fresh < 6 ? 8 : 9, 320 + (i - 1) * 78, 112 - (i === 1 ? 8 : 0), .52 + pop);
    }
    txt(c, j.score + '점', 320, 172, 17, IVORY, 'center');
    if (j.record) txt(c, '최고 기록', 320, 188, 9.4, MINT, 'center');
    else if (j.past) txt(c, '최고 ' + Math.max(j.past.score, j.score), 320, 188, 8.4, '#c6cfe6', 'center');
    c.restore();
  }
}
// 싸우는 방: 다음 장으로 가는 조건. 다 모으면 잠깐 보이고 사라진다
function screen(c) {
  if (G.job?.kind === 'tale') { was = -1; if (G.job.room) game(c, G.job); return; }
  const card = G.mail?.card, g = card?.kind === 'msg' && G.tale?.on() ? G.tale.gate?.() : null;
  if (!g) { was = -1; return; }
  if (was >= 0 && g.n !== was) popAt = T;
  was = g.n;
  const age = T - popAt;
  if (g.full && age > 150) return;
  const y = G.mission && G.state === 'play' ? 66 : 53, pop = age < 16 ? Math.sin(age / 16 * Math.PI) * 5 : 0;
  c.save();
  if (g.full) c.globalAlpha *= Math.min(1, (150 - age) / 20);
  draw(c, { sheet: 'icon', cell: g.icon, x: 362, y: y - 3, k: .2 + pop * .012, dir: 1, alpha: 1, mid: true });
  txt(c, g.n + ' / ' + g.need, 376, y + .6, 9 + pop * .5, age < 60 ? MINT : IVORY);
  c.restore();
}
function install(game) {
  G = game;
  for (const name of ['icon']) pic(name);
}
// 그 장의 시트만 미리 읽는다
const USES = [['r1', 'm1', 'm7'], ['r2', 'm2', 'towel'], ['r3', 'airfx', 'm3', 'm3b', 'cloud'], ['r4', 'm4', 'under', 'm6'], ['r5', 'photofx', 'm5', 'film'], ['r6', 'hammer', 'm6']];
const warm = chapter => { for (const name of [...USES[chapter] || [], 'big', 'm1', 'mrag']) pic(name); };
let read = -1;
function tick() {
  T++;
  if (G?.chapter !== read && USES[G?.chapter]) { read = G.chapter; warm(read); }
}
window.STORY_VIEW = { install, under, over, screen, tick, draw, txt, SHEET, pic, warm };
})();
