/* 보스 등장의 큰 컷. 장마다 다른 그림이 화면을 쓸고 지나가면 한 장짜리 그림으로 바뀌고,
   보스 컷 → 라그 컷 → 다시 쓸려 나가며 싸움터로 돌아온다. 그림은 assets/ch/<장>/의 webp와 assets/film/rag_cut.webp.
   시간은 모두 큰 컷이 꽂히는 틱(reel.at)에서 잰다. 그 틱에 노래의 후렴이 터진다(bgm.js). */
(function () {
'use strict';
const W = 640, H = 360;
const unit = v => Math.max(0, Math.min(1, v)), mix = (a, b, k) => a + (b - a) * k;
const out = k => 1 - Math.pow(1 - unit(k), 3);
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
// 쓸고 지나가는 그림의 폭, 화면을 꽉 채우는 구간의 처음과 끝(화소)
const WIPE = { gate: [2280, 430, 1830], bath: [2080, 210, 1780], air: [2090, 110, 1810], sea: [2170, 120, 2010], photo: [2090, 80, 1990], clock: [2110, 80, 1990], last: [2200, 160, 2040] };
const SWEEP = 20, SWAP = 10;             // 지나가는 데 걸리는 틱, 화면이 다 덮여 그림을 바꾸는 틱
const LEAD = 12;                         // 그림을 바꾼 뒤 컷이 꽂히기까지: 예비 동작 8, 스미어 4
const BOSS = 3, RAG = 2;                 // 보스 컷과 라그 컷의 길이(박)

// ---------- 그림 ----------
// 큰 시트는 칸마다 잘라 둔다. 처음 그리는 순간에 화면이 멈칫하지 않는다.
const bank = new Map();
function sheet(path, cols = 1, rows = 1) {
  if (bank.has(path)) return bank.get(path);
  const e = { cells: [], done: false }, image = new Image();
  bank.set(path, e);
  image.onload = async () => {
    const w = image.naturalWidth / cols, h = image.naturalHeight / rows, n = cols * rows;
    try {
      const all = await Promise.all(Array.from({ length: n }, (_, i) => createImageBitmap(image, i % cols * w, Math.floor(i / cols) * h, w, h)));
      if (bank.get(path) === e) e.cells = all; else for (const cell of all) cell.close();
    } catch (error) {                    // 칸으로 자르지 못하는 브라우저
      e.cells = Array.from({ length: n }, (_, i) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(image, -(i % cols) * w, -Math.floor(i / cols) * h); return cv; });
    }
    e.cells.forEach((cell, i) => { cell.tapeId = 'cut|assets/' + path + '.webp|' + i + '|' + cols + '|' + rows; });      // 시청자 화면이 같은 그림을 찾는 이름
    e.done = true;
  };
  image.onerror = () => { e.done = true; };
  image.src = ASSET_BASE_URL + path + '.webp';
  return e;
}
const PARTS = { cut: [2, 2], cut_bg: [1, 1], cut_name: [1, 1], cut_tag: [1, 1], wipe: [1, 1], boss_in: [4, 3] };
let order = [];
function load(art) {
  if (!WIPE[art]) return [];
  if (order[0] !== art) {
    order = [art, ...order.filter(a => a !== art)];
    for (const old of order.splice(2)) for (const path of [...bank.keys()]) if (path.startsWith('ch/' + old + '/')) { for (const cell of bank.get(path).cells) cell.close?.(); bank.delete(path); }
  }
  const list = Object.entries(PARTS).filter(([name]) => !(/gate|last/.test(art) && name === 'boss_in')).map(([name, size]) => sheet('ch/' + art + '/' + name, ...size));
  if (art === 'photo') list.push(sheet('ch/photo/snap', 3, 1));
  list.push(sheet('film/rag_cut', 2, 2));
  return list;
}
const ready = art => load(art).every(e => e.done);
function put(c, path, i, x, y, w, h) {
  const cell = bank.get(path)?.cells[i];
  if (cell) c.drawImage(cell, x, y, w, h);
  return !!cell;
}

// ---------- 시간표 ----------
// 꽂히는 틱을 0으로 본 자리들
const plan = r => ({ wipe: -LEAD - SWAP, swap: -LEAD, rag: Math.round(r.beat * BOSS), back: Math.round(r.beat * (BOSS + RAG)) });

// ---------- 그리기 ----------
function wipe(c, art, t, back) {
  const [width, from, to] = WIPE[art].map(v => v / 2);
  // 빠르게 덮고, 덮은 채로 조금 흐르다가, 빠르게 빠져나간다
  const a = -from, b = W - to, slow = 4, fast = (SWEEP - slow) / 2;
  const x = t < fast ? mix(W, a, Math.pow(unit((t + 1) / fast), .72)) : t < fast + slow ? mix(a, b, (t - fast + 1) / slow) : mix(b, -width, Math.pow(unit((t - fast - slow + 1) / fast), 1.35));
  c.save();
  if (back) { c.translate(W, 0); c.scale(-1, 1); }
  put(c, 'ch/' + art + '/wipe', 0, x, 0, width, H);
  c.restore();
}
function picture(c, r, t, at) {
  const boss = t < at.rag, u = boss ? t : t - at.rag, still = calm.matches;
  const hit = boss ? 0 : 10, n = boss ? (u < -4 ? 0 : u < 0 ? 1 : u < at.rag - 14 ? 2 : 3) : (u < 7 ? 0 : u < 10 ? 1 : u < at.back - at.rag - 9 ? 2 : 3);
  const age = u - hit, slam = age >= 0 && age < 9 && !still ? (9 - age) * .6 * (age % 2 ? -1 : 1) : 0, punch = age >= 0 ? 1 + .045 * (1 - out(age / 8)) : 1;
  c.save();
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  // 배경은 인물이 바라보는 반대쪽으로 흐른다. 라그 차례에는 좌우를 뒤집는다
  c.save();
  if (!boss) { c.translate(W, 0); c.scale(-1, 1); }
  put(c, 'ch/' + r.art + '/cut_bg', 0, -8 - (still ? 20 : (u + LEAD) * .5), -22 + slam * .5, W * 1.13, H * 1.13);
  c.restore();
  c.translate(W / 2, H / 2 + slam); c.scale(punch, punch); c.translate(-W / 2, -H / 2);
  const side = boss ? 1 : -1, drift = still || age < 0 ? 0 : age * .11, come = age < 0 ? (1 - out((u + (boss ? LEAD : 2)) / 8)) * 34 : 0;
  put(c, boss ? 'ch/' + r.art + '/cut' : 'film/rag_cut', n, side * (come - drift), 0, W, H);
  c.restore();
  if (!boss || u < 0) return;
  // 손으로 쓴 이름이 먼저 꽂히고 별명이 따라온다
  c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  const k = out((u + 1) / 6), q = out((u - 10) / 7), slide = still ? 0 : u * .09;
  c.globalAlpha = unit(k * 1.6); put(c, 'ch/' + r.art + '/cut_name', 0, 12 - (1 - k) * 150 + slide, 258 + slam, 360, 90);
  c.globalAlpha = unit(q * 1.4); put(c, 'ch/' + r.art + '/cut_tag', 0, 20 - (1 - q) * 70 + slide * .6, 225 + slam, 250, 35);
  c.restore();
}
// 화면을 통째로 덮고 있으면 true
function draw(c, s) {
  const r = s?.reel;
  if (!r) return false;
  const t = s.t - r.at, at = plan(r);
  if (t < at.wipe || t >= at.back + SWAP) return false;
  if (t >= at.swap && t < at.back) picture(c, r, t, at);
  if (t < at.wipe + SWEEP) wipe(c, r.art, t - at.wipe, false);
  else if (t >= at.back - SWAP) wipe(c, r.art, t - at.back + SWAP, true);
  return t >= at.swap && t < at.back;
}
// 등장 장면의 보스 한 칸(두 배로 그린 그림). 기준점은 보통 보스 그림과 같다
function figure(c, art, n, x, y, dir, alpha = 1) {
  c.save(); c.globalAlpha *= alpha; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.translate(x, y); if (dir < 0) c.scale(-1, 1);
  put(c, 'ch/' + art + '/boss_in', n, -192, -268, 384, 288);
  c.restore();
}
// 등장 그림의 한 칸에서 일부만 떼어 놓는다. box는 칸 안의 화소, (x, y)는 아래 가운데
function piece(c, path, i, [sx, sy, sw, sh], x, y, dir = 1) {
  const cell = bank.get(path)?.cells[i];
  if (!cell) return;
  c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.translate(x, y); if (dir < 0) c.scale(-1, 1);
  c.drawImage(cell, sx, sy, sw, sh, -sw / 4, -sh / 2, sw / 2, sh / 2);
  c.restore();
}
// 찰칵 찍힌 사진 한 장. k는 붙은 뒤 지난 틱
function photo(c, n, x, y, tilt, k, w = 176) {
  const pop = 1 + .28 * (1 - out((k + 1) / 5)), h = w * 500 / 450;
  c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.globalAlpha *= unit((k + 1) / 2); c.translate(x, y); c.rotate(tilt); c.scale(pop, pop);
  put(c, 'ch/photo/snap', n, -w / 2, -h / 2, w, h);
  c.restore();
}
// 큰 컷에 쓰는 그림 파일. 방청객 화면이 보스 방 앞에서 미리 받는다
const files = art => (WIPE[art] ? [...Object.keys(PARTS).filter(name => !(/gate|last/.test(art) && name === 'boss_in')).map(name => 'assets/ch/' + art + '/' + name + '.webp'), ...(art === 'photo' ? ['assets/ch/photo/snap.webp'] : []), 'assets/film/rag_cut.webp'] : []);
window.CUT = { load, ready, draw, figure, piece, photo, plan, SWAP, files };
})();
