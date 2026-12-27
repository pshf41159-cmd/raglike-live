/* 「옆방에서 왔습니다」의 그림. 무엇이 어디 있는지는 run.js가 G.next.on에 적어 두고, 여기서는 시트의 칸을 골라 놓기만 한다.
   show/hud.js가 under(라그와 졸개보다 뒤), over(앞)를 부르고, 메뉴에서 쓰는 조각은 show/ui.js가 ui로 가져간다.
   시트의 소파는 모두 오른쪽으로 가는 모습이다. 오른쪽 벽에서 나온 집은 뒤집어 그린다. 시간은 틱(60틱=1초). */
(function () {
'use strict';
const D = window.DATA, E = window.ENGINE, H = window.WILDS_HUNT_VIEW, N = D.NEXT.NUM, TEXT = D.NEXT.TEXT;
const F = D.GROUND, W = 640, K = .5, IVORY = '#f4ecd8', MINT = '#a4dacb', CLOTH = '#ffd9b8';
const ready = i => i && i.complete && i.naturalWidth > 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);

// 칸 너비, 칸 높이, 가로 칸 수, 기준점
const SHEET = {
  sofa3: [320, 240, 4, 160, 224], sofa5: [320, 240, 4, 160, 224], sofa7: [320, 240, 4, 160, 224], carry: [320, 240, 4, 160, 224],
  visit_a: [320, 288, 4, 160, 272], visit_b: [320, 240, 4, 160, 224], visit_c: [320, 288, 4, 160, 272],
  wall: [192, 320, 6, 192, 304], props: [192, 192, 6, 96, 96], ui: [192, 192, 6, 96, 96], fx: [256, 256, 8, 128, 236],
};
const pic = name => E.loadImage(ASSET_BASE_URL + 'next/' + name + '.webp');
function put(c, name, n, x, y, o = {}) {
  const image = pic(name), [w, h, cols, ax, ay] = SHEET[name], k = o.k ?? K, alpha = o.alpha ?? 1;
  if (!ready(image) || alpha <= 0) return;
  c.save();
  c.globalAlpha *= alpha; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.translate(x, y); if (o.dir < 0) c.scale(-1, 1); if (o.angle) c.rotate(o.angle);
  c.drawImage(image, n % cols * w, Math.floor(n / cols) * h, w, h, -(o.ax ?? ax) * k, -(o.ay ?? ay) * k, w * k, h * k);
  c.restore();
}
// 코너 그림 하나. 가운데 기준
function corner(c, id, x, y, w, angle = 0, alpha = 1) {
  const r = D.RELICS[id], image = E.loadImage(ASSET_BASE_URL + 'show/icon/' + r.genre + '.png');
  if (!ready(image) || alpha <= 0) return;
  const s = image.naturalWidth / 3;
  c.save();
  c.globalAlpha *= alpha; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.translate(x, y); if (angle) c.rotate(angle);
  c.drawImage(image, r.cell % 3 * s, Math.floor(r.cell / 3) * s, s, s, -w / 2, -w / 2, w, w);
  c.restore();
}
const step = (t, list) => (list.find(([until]) => t < until) || list.at(-1))[1];      // [이 틱까지, 칸]

let G = null, T = 0;

// ---------- 벽 ----------
const WALL = {
  dent: [[2, 2], [5, 3], [8, 4], [10, 5], [99, 6]], peek: [[6, 7], [99, 8]], tear: [[4, 9], [9, 10], [14, 11], [99, 12]],
  open: [[99, 13]], burst: [[3, 10], [6, 11], [10, 12], [99, 13]], gone: [[99, 16]], patch: [[99, 17]],
};
function wall(c, e, side) {
  const o = e.walls[side], n = o.look === 'whole' ? (T + (side > 0 ? 0 : 70)) % 150 < 16 ? 1 : 0      // 성한 벽은 벽지 귀퉁이만 가끔 들썩인다
    : o.look === 'wide' ? e.stage > 1 ? 15 : 14 : step(o.t, WALL[o.look]);
  put(c, 'wall', n, side > 0 ? W + 2 : -2, F, { k: .46, dir: side });
}
// 뜯긴 벽지 조각이 떨어져 잠깐 바닥에 남는다
const SCRAP = { tear: 1, burst: 1, wide: 1, gone: 1 };
function scraps(c, e, side) {
  const o = e.walls[side], t = o.t;
  if (!SCRAP[o.look] || t > 96) return;
  const x = side > 0 ? W - 46 : 46;
  if (t < 26) put(c, 'props', 16 + Math.min(2, Math.floor(t / 9)), x - side * t * .5, F - 62 + t * t * .06, { k: .36, dir: side });
  else put(c, 'props', 19, x - side * 13, F, { k: .36, dir: side, ay: 180, alpha: (96 - t) / 20 });
}

// ---------- 소파 ----------
// 지금 보일 칸: [시트, 칸, 소파 가운데가 칸의 어디인지(적지 않으면 기준점)]
const RIDERS = ['sofa3', 'sofa5', 'sofa7'];
function frame(e, s) {
  const st = e.stage, sheet = RIDERS[st], t = e.t, up = s.y < F - 1 || s.vy < 0;
  if (e.phase === 'lift') return ['carry', t < 18 ? 0 : t < 36 ? 1 : t < 54 ? 2 : 3];
  if (e.phase === 'collapse') return st > 2 ? ['carry', t < 3 ? 12 : 15] : [sheet, t < 5 ? 10 : t < 12 ? 11 : 12];
  if (e.phase === 'out') return st > 2 ? ['carry', 15] : [sheet, 12];
  if (e.phase === 'join') { const n = N.join[st - 1]; return [sheet, t < n * .5 ? 13 : t < n * .8 ? 14 : 15]; }
  if (e.phase === 'home') return [sheet, t < 4 ? 4 : t < 12 ? 5 : t < 20 ? 6 : st ? 7 : t < 30 ? 13 : 14];      // 팔걸이가 먼저 찌그러지고, 몸은 뒤늦게 젖혀진다
  if (st > 2) return ['carry', s.above > 3 ? 14 : 4 + Math.floor(e.age / 3.5) % 8];
  // 저번에 그 집은 오는 모습이 저마다 다르다
  const house = e.lost ? 'normal' : e.plan.house;
  if (s.up) {
    if (!s.tip) return ['visit_a', st * 2 + (e.age >> 3) % 2];
    const n = s.tip > N.moving.fall * .55 ? 0 : 1;
    return st && ready(pic('visit_c')) ? ['visit_c', (st - 1) * 2 + n] : ['visit_a', 6 + n];
  }
  if (s.film === 'land' && s.ft < 14) return st ? ['visit_a', 11 + st * 2] : ['visit_a', 8, 190];
  if (house === 'downstairs') {
    if (s.squat > 0) return ['visit_a', [9, 12, 14][st]];
    if (up) return ['visit_a', [10, 13, 15][st]];
    if (s.squash > 0 && s.hops) return ['visit_a', [11, 12, 14][st]];
  }
  if (house === 'office') {
    if (s.tug > 0) return ['visit_b', st ? 10 + st : 9 + (e.age >> 3) % 2];
    if (s.loose > 0) return ['visit_b', 13 + st];
  }
  if (house === 'night') return ['visit_b', up ? 6 + st : st * 2 + (e.age >> 4) % 2];
  if (s.above > 3) return [sheet, s.above < 9 ? 8 : 9];
  return [sheet, s.squash > 3 ? 2 : Math.floor(e.age / 6) % 4];
}
// 끼어 있는 코너의 자리. 바닥 가운데에서 잰 칸 속의 거리. 세 단계는 놓인 모양으로만 구별한다: 틈에 낌, 천으로 묶임, 두 팔로 듦
const LIFT_Y = [-90, -107, -126, -160];
// 몸이 크게 움직이는 칸은 자리를 따로 적는다: 코너 x, y, 그리고 일곱일 때 양옆 둘이 든 것의 x, y, x, y
const PLACE = {
  visit_a9: [34, -114], visit_a10: [34, -134], visit_a12: [0, -128], visit_a13: [0, -148], visit_a14: [0, -142, -124, -104, 130, -92],
  visit_b4: [2, -116, -128, -93, 128, -93], visit_b5: [2, -116, -128, -93, 128, -93], visit_b6: [27, -150], visit_b7: [0, -158], visit_b8: [-16, -180, -126, -74, 117, -74],
  visit_b12: [0, -168, -127, -80, 117, -80], visit_b13: [34, -138], visit_b15: [-50, -157, -122, -136, 131, -92],
};
function spot(e, sheet, n) {
  if (PLACE[sheet + n]) return PLACE[sheet + n];
  if (sheet === 'carry') return [0, n < 4 ? LIFT_Y[n] : -160 + (n % 2 ? 2 : 0)];
  if (sheet === 'visit_c' || sheet === 'visit_a' && n < 8) return n > 5 || sheet === 'visit_c' ? [n % 2 ? 10 : 12, n % 2 ? -130 : -165] : [-32, -144];
  const high = sheet === 'visit_b' ? n < 4 ? 22 : 26 : 0, bob = n < 4 ? [0, 1, 4, -1][n] : 0;
  return [e.stage ? 0 : 34, [-120, -122, -142][e.stage] - high + bob];
}
function goods(c, e, s, sheet, n, dir, back) {
  if (e.won || e.phase === 'out' || e.phase === 'collapse') return;
  const flat = e.stage === 0 && !s.up && sheet !== 'carry';
  if (back !== flat) return;      // 셋이 탄 소파에서는 등받이 뒤로 반쯤 끼어 있다
  const [dx, dy] = spot(e, sheet, n), hop = e.phase === 'home' && e.t > 4 && e.t < 14 ? Math.sin((e.t - 4) / 10 * Math.PI) * 9 : 0;
  const at = (x, y) => [s.x + dir * x * K, s.y + y * K - hop], [x, y] = at(dx, dy);
  const tied = e.stage === 1 && !s.up;
  corner(c, e.plan.id, x, y + (tied ? 3 : 0), 24, flat ? dir * -.22 : 0);
  if (tied) put(c, 'ui', 7, x, y, { k: .21, ay: 92 });
  if (e.stage < 2) return;
  // 하나 더 고를 둘은 팔걸이에 앉은 둘이 하나씩 내민다. 들고 뛸 때는 좌석 양옆에 놓인다
  const own = PLACE[sheet + n]?.slice(2), hands = own?.length ? own : sheet === 'carry' ? [-64, dy + 3, 64, dy + 3] : s.up ? [-98, -178, 62, -178] : [-122, dy + 30, 122, dy + 30];
  if (!s.tip) e.plan.extras.forEach((id, i) => { const [ex, ey] = at(hands[i * 2], hands[i * 2 + 1]); corner(c, id, ex, ey, 21); });
}
function sofa(c, e) {
  const s = e.sofa, dir = -e.side, [sheet, n, ax] = frame(e, s), wide = s.up ? 60 : e.stage > 2 ? 112 : 126;
  H.groundShadow(c, s.x, F, wide, F - s.y);
  // 놓친 리모컨은 떠올랐다가 한 박자 늦게 떨어진다
  if (e.remote && e.remote.t > 11 && e.remote.t < (e.stage ? 25 : 20)) {
    const q = (e.remote.t - 4) / 16;
    put(c, 'props', 8 + (e.remote.t >> 1) % 4, s.x + dir * 24, s.y - 58 - Math.sin(clamp(q, 0, 1.2) * Math.PI) * 30, { k: .2 });
  }
  goods(c, e, s, sheet, n, dir, true);
  put(c, sheet, n, s.x, s.y, { dir, ax });
  goods(c, e, s, sheet, n, dir, false);
}

function under(c) {
  const e = G.next?.on;
  if (!e) return;
  for (const side of [-1, 1]) wall(c, e, side);
  if (e.sofa && !e.over) sofa(c, e);
  for (const side of [-1, 1]) scraps(c, e, side);
}

// ---------- 앞에 그리는 것 ----------
const ANCHOR = [[96, 150], [128, 236], [256, 236], [256, 236]];      // 효과 줄마다 닿는 점
function over(c) {
  const e = G.next?.on, p = G.player;
  if (!e) return;
  if (e.sofa && e.over) sofa(c, e);      // 라그가 밑에 깔려 있다
  // 맞은 자리에서 나무 다리 하나가 튕겨 나간다
  if (e.how && e.stage && e.phase === 'home' && e.t > 1 && e.t < 44) {
    const q = Math.min(1, e.t / 30);
    put(c, 'props', e.t < 30 ? 12 + (e.t >> 2) % 4 : 13, e.how.x - e.side * 64 * q, F - 7 - Math.sin(q * Math.PI) * 44, { k: .24, alpha: (44 - e.t) / 8 });
  }
  for (const o of e.fx) { const [ax, ay] = ANCHOR[o.row]; put(c, 'fx', o.row * 8 + Math.min(7, Math.floor(o.t * o.fps / 60)), o.x, o.y, { k: o.k, dir: o.dir, ax, ay }); }
  if (e.puff) put(c, 'props', 24 + Math.min(2, Math.floor(e.puff.t / 6)), e.puff.x, e.puff.y + 4, { k: .3, alpha: (18 - e.puff.t) / 5 });
  // 좌석 천이 코너를 밀어 올린다
  if (e.phase === 'collapse' && e.t > 4 && e.sofa) put(c, 'props', step(e.t, [[8, 20], [12, 21], [18, 22], [99, 23]]), e.sofa.x, F - (e.stage > 2 ? 16 : 12), { k: .36, ay: 170 });
  if (e.item) prize(c, e.item, p);
  if (e.cushion) {
    const t = e.cushion.t, fall = Math.max(0, t - 30);
    put(c, 'props', t < 20 ? 4 : t < 26 ? 5 : t < 32 ? 6 : 7, p.x - p.facing * fall * .8, p.y - 43 + fall * fall * .07, { k: .3, ay: 120, dir: p.facing, alpha: (60 - t) / 8 });
  }
  if (e.hint && e.sofa && e.phase === 'cross' && !e.won) {      // 처음 만났을 때 한 번만. 글 대신 그림으로
    const t = e.hint;
    put(c, 'ui', 16 + step(t % 56, [[16, 0], [26, 1], [40, 2], [99, 3]]), clamp(e.sofa.x, 60, W - 60), e.sofa.y - 104, { k: .34, alpha: Math.min(1, t / 8, (170 - t) / 14) });
  }
}
// 튀어나온 코너. 잠깐 떠 있다가 라그에게 간다
function prize(c, o, p) {
  const t = o.t, up = ease(t / 16) * 58, go = clamp((t - 78) / 20, 0, 1), k = go * go;
  const x = o.x + (p.x - o.x) * k, y = o.y - up + Math.sin(t * .09) * 1.6 * (1 - go) + (p.y - 26 - (o.y - up)) * k;
  const w = (t < 8 ? 16 + t * 2.4 : t < 14 ? 35 - (t - 8) * .8 : 30) * (1 - k * .55), alpha = clamp((101 - t) / 6, 0, 1);
  if (t < 26) put(c, 'props', Math.min(3, Math.floor(t / 7)), o.x + t * 1.5, o.y - 10 - Math.sin(t / 26 * Math.PI) * 40, { k: .3, angle: t * .05, alpha: (26 - t) / 8 });      // 등받이 쿠션도 하나 딸려 나온다
  corner(c, o.id, x, y, w, 0, alpha);
  if (t < 12 || go > 0) return;
  const show = Math.min(1, (t - 12) / 6, (78 - t) / 8), { txt } = window.STORY_VIEW, tx = clamp(x, 70, W - 70);
  c.save(); c.globalAlpha *= clamp(show, 0, 1);
  txt(c, D.RELICS[o.id].name, tx, y - 23, 10.4, IVORY, 'center');
  txt(c, TEXT.reward[o.until], tx, y + 26, 8, MINT, 'center');
  c.restore();
}

// ---------- 메뉴에서 쓰는 조각(show/ui.js) ----------
const url = "url('" + ASSET_BASE_URL + "next/ui.webp')";
const spotOf = i => i % 6 * 20 + '% ' + Math.floor(i / 6) * 25 + '%';
const ui = {
  spotOf,
  style: i => 'background-image:' + url + ';background-size:600% 500%;background-position:' + spotOf(i) + ';',
  CLOTH,
};

// ---------- 매 틱, 사건 ----------
let warm = false;
function tick() {
  T++;
  if (warm || !(G.next?.on || G.mail?.offer?.some(c => c.next))) return;      // 옆방이 붙은 알림이 처음 보일 때 읽는다
  warm = true;
  for (const name of Object.keys(SHEET)) pic(name);
}
function event(e, note) {
  if (e.key === 'expired') note({ text: TEXT.reward.expired, sub: e.ids.map(id => D.RELICS[id].name).join(', '), color: CLOTH, life: 130 });
  if (e.key === 'kept') note({ text: TEXT.reward.kept, sub: D.RELICS[e.id].name, color: MINT, life: 130, sfx: 'unlock' });
}
function install(game) { G = game; pic('ui'); }
window.NEXT_VIEW = { install, under, over, tick, event, ui, SHEET, pic };
})();
