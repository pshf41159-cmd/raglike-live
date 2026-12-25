/* 2~6장의 화면. 배경, 발판, 졸개, 장치, 보스, 효과, 이름표를 그린다. 그림은 모두 assets/ch/<장>/의 시트이고
   여기서는 칸을 골라 제자리에 놓기만 한다. 판정과 시간은 rooms.js와 각 보스 파일이 정한다. */
(function () {
'use strict';
const C = window.GAME_CONFIG, E = window.ENGINE, H = window.WILDS_HUNT_VIEW, D = window.DATA;
const W = 640, F = 312;
const INK = '#172339', NAVY = '#0F172A', IVORY = '#F8FAFC', GOLD = '#eac580', MINT = '#a4dacb';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
const ready = i => i && i.complete && i.naturalWidth > 0;
const pic = path => E.loadImage(ASSET_BASE_URL + path + '.png');

// 칸 크기, 가로 칸 수, 칸 안의 기준점, 기본 크기
const CELL = {
  foe: [128, 128, 4, 64, 116, .5], prop_a: [128, 128, 4, 64, 116, .85], prop_b: [128, 128, 4, 64, 116, .8], hammer: [128, 128, 4, 64, 116, .8],
  mirror: [128, 192, 4, 64, 180, .8], curtain: [256, 320, 4, 128, 316, 1], finder: [128, 128, 4, 64, 64, 1], needle: [256, 64, 1, 128, 32, .56],
  fx_a: [256, 256, 4, 128, 236, .7], fx_b: [256, 256, 4, 128, 236, .75], fx_c: [256, 256, 4, 128, 128, .8],
};
const OWN = {
  bath: { fx_a: .62, fx_b: .85, prop_b: .7 }, air: { fx_a: .88, fx_b: .75, prop_a: 1 }, sea: { prop_a: .9, prop_b: 1 },
  photo: { prop_b: 1 }, clock: { fx_a: .75, prop_b: 1 },
};
const PHOTO_GHOST = [128, 128, 4, 64, 116, 1];
const FILES = {
  all: ['bg', 'plat', 'boss_a', 'boss_b', 'boss_c', 'foe', 'fx_a', 'fx_b', 'prop_b'],
  bath: ['prop_a'], air: ['prop_a'], sea: ['prop_a', 'rope'], photo: ['mirror', 'curtain', 'finder', 'fx_c'], clock: ['hammer', 'needle'],
};
const loaded = new Set();
function load(art) {
  if (loaded.has(art)) return;
  loaded.add(art);
  // 1장은 배경과 발판만 새로 그렸고 졸개와 보스는 원래 그림을 쓴다
  for (const name of FILES[art] ? [...FILES.all, ...FILES[art]] : ['bg', 'plat']) pic('ch/' + art + '/' + name);
}
const artOf = g => g.wx?.duel ? g.wx.kind : D.CHAPTERS[g.chapter]?.art;

// 시트의 한 칸을 기준점이 (x,y)에 오도록 놓는다. center면 칸 한가운데.
function cell(c, art, name, index, x, y, dir = 1, k = 1, { center = false, alpha = 1 } = {}) {
  const image = pic('ch/' + art + '/' + name);
  if (!ready(image) || alpha <= 0) return;
  const [w, h, cols, ax, ay, base] = art === 'photo' && name === 'fx_a' ? PHOTO_GHOST : CELL[name], s = (OWN[art]?.[name] ?? base) * k;
  // 거울 두 칸은 다른 칸보다 바닥이 18px 위에 그려져 있다.
  const lift = name === 'mirror' && (index === 0 || index === 3) ? 18 : 0;
  c.save();
  c.globalAlpha *= alpha; c.imageSmoothingEnabled = true;
  c.translate(x, y); if (dir < 0) c.scale(-1, 1);
  c.drawImage(image, index % cols * w, Math.floor(index / cols) * h, w, h, -(center ? w / 2 : ax) * s, (lift - (center ? h / 2 : ay)) * s, w * s, h * s);
  c.restore();
}
// 줄과 쇠사슬: 같은 그림을 이어 붙여 두 점 사이에 건다. row 0 팽팽 1 떨림 2 느슨 3 풀림
function line(c, art, x1, y1, x2, y2, row, chain) {
  const image = pic('ch/' + (chain ? 'sea/prop_a' : 'sea/rope'));
  const length = Math.hypot(x2 - x1, y2 - y1);
  if (!ready(image) || length < 6) return;
  const [sx, sy, sw, sh, k] = chain ? [1, 46, 126, 36, .34] : [0, row * 32, 128, 32, .62], step = sw * k;
  c.save(); c.imageSmoothingEnabled = true;
  c.translate(x1, y1); c.rotate(Math.atan2(y2 - y1, x2 - x1));
  for (let at = 0; at < length; at += step) {
    const part = Math.min(1, (length - at) / step);
    c.drawImage(image, sx, sy, sw * part, sh, at, -sh * k / 2, step * part + .4, sh * k);
  }
  c.restore();
}
function label(c, t, x, y, size, col, align = 'center') {
  c.font = '900 ' + size + 'px "Malgun Gothic",sans-serif'; c.textAlign = align; c.lineJoin = 'round';
  c.lineWidth = Math.max(3, size * .2); c.strokeStyle = INK; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y);
}
function brush(c, x, y, w, h) {
  const i = pic('master/lettering');
  if (ready(i)) c.drawImage(i, 0, 0, 1024, 300, x - w / 2, y - h / 2, w, h);
}

// ---------- 무대 ----------
let cutOf = null;
function stage(c, g) {
  const art = artOf(g);
  if (art === 'last') { window.LAST_VIEW?.room(c); return; }         // 숨은 장은 last/view.js가 그린다
  const bg = pic('ch/' + art + '/bg'), plat = pic('ch/' + art + '/plat');
  load(art);
  if (cutOf !== art && (g.wx?.duel || g.room >= D.ROOMS_PER_CHAPTER - 1)) { cutOf = art; window.CUT.load(art); }   // 보스 방 앞에서 큰 컷을 미리 읽는다
  c.save(); c.imageSmoothingEnabled = true;
  if (ready(bg)) {
    if (g.layout.width > 640) c.drawImage(bg, -10, F - 331.3, 700, 387.5);
    else c.drawImage(bg, -16, -6, 672, 372);
  }
  if (ready(plat) && !g.layout.bare) for (const [x, y, w] of g.layout.plats) {
    const end = Math.min(32, w / 2);
    c.drawImage(plat, 0, 0, 32, 40, x, y - 4, end, 40);
    c.drawImage(plat, 32, 0, 96, 40, x + end, y - 4, w - end * 2, 40);
    c.drawImage(plat, 128, 0, 32, 40, x + w - end, y - 4, end, 40);
  }
  c.restore();
}

// ---------- 방 장치 ----------
const LOOP = [1, 2, 3, 2];
function gear(c, g, part) {
  if (!g.gadgets?.length) return;
  const own = artOf(g), art = own === 'last' ? 'air' : own, at = g.frame;   // 마지막 보스는 항공대장의 송풍구를 빌려 쓴다
  for (const o of g.gadgets) {
    if (o.off > 0) continue;
    if (part === 'over') {
      if (o.kind === 'vent' && o.state === 'open' && o.t > 4) {
        const fade = Math.min(1, (o.t - 4) / 10, (270 - o.t) / 20);
        cell(c, art, 'fx_a', LOOP[Math.floor(at / 7) % 4], o.x, o.y - 6, 1, 1, { alpha: .8 * fade });
      }
      if (o.kind === 'glove') {
        const n = o.t > 40 ? 1 : o.t > 34 ? 2 : o.t > 17 ? 3 : o.t > 4 ? 4 : o.t > 0 ? 5 : o.t > -8 ? 6 : 8;
        cell(c, art, 'hammer', n, o.x - o.dir * 22, F, o.dir, .72);
      }
      continue;
    }
    if (o.kind === 'stool') cell(c, art, 'prop_a', o.state === 'flip' ? 2 : o.state === 'slide' ? 1 : 0, o.x, o.y, Math.sign(o.v) || 1);
    else if (o.kind === 'vent') cell(c, art, 'prop_a', o.state === 'open' ? (o.t < 5 ? 1 : o.t < 10 ? 2 : 3 + Math.floor(o.t / 5) % 3) : o.state === 'shut' && o.t < 12 ? 6 : 0, o.x, o.y + 3);
    else if (o.kind === 'post') { if (o.state !== 'gone') cell(c, art, 'prop_b', o.state === 'fly' ? 2 : o.taut ? 1 : 0, o.x, o.y + 2, Math.sign(o.v) || 1); }
    else if (o.kind === 'mirror') {
      const near = Math.abs(g.player.x - o.x) < 60;
      cell(c, art, 'mirror', o.show != null && g.wx && g.wx.t - o.show < 90 ? 4 : Math.abs(o.v) > 4 ? 2 : Math.abs(o.v) > 1 ? 1 : near ? 3 : 0, o.x, o.y + 2, Math.sign(o.v) || 1);
    }
    else if (o.kind === 'stopper') cell(c, art, 'prop_b', o.held ? 1 : 0, o.x, o.y + 3, 1, 1.15);
  }
}

// ---------- 졸개 ----------
const LAST = { soaper: 11, chuter: 10, roper: 11, lighter: 11, winder: 9 };
const HIT = { soaper: 9, chuter: 8, roper: 9, lighter: 8, winder: 7 };
function foe(c, g, f) {
  const art = { soaper: 'bath', chuter: 'air', roper: 'sea', lighter: 'photo', winder: 'clock' }[f.brain];
  load(art);
  const down = f.state === 'down', hurt = !down && (f.hurt > 4 && f.state !== 'back' && f.state !== 'spin' && f.state !== 'dizzy' && f.state !== 'flat');
  const n = down ? LAST[f.brain] : hurt ? HIT[f.brain] : f.cell || 0;
  if (f.hook) line(c, art, f.x + f.dir * 22, f.y - 25, f.hook.x, f.hook.y, f.state === 'tug' && f.t < 12 ? 1 : 0);
  c.save();
  if (down) c.globalAlpha *= Math.min(1, f.t / 14);
  if (f.state === 'spawn' && f.brain !== 'chuter') c.globalAlpha *= .55;
  if (f.flash > 5) c.filter = 'brightness(1.3)';
  cell(c, art, 'foe', n, f.x, f.y + 1, f.dir, f.scale || 1);
  c.restore();
  if (f.elite && !down) { c.save(); label(c, f.elite, f.x, f.y - f.h - (f.brain === 'chuter' ? 26 : 12), 10, GOLD); c.restore(); }
}

// ---------- 보스 ----------
function pose(c, art, n, x, y, dir, alpha = 1) {
  if (n >= 100) { window.CUT.figure(c, art, n - 100, x, y, dir, alpha); return; }   // 등장 장면용 두 배 그림
  const image = pic('ch/' + art + '/boss_' + 'abc'[Math.floor(n / 12)]);
  if (!ready(image)) return;
  c.save(); c.globalAlpha *= alpha; c.imageSmoothingEnabled = true;
  c.translate(x, y); if (dir < 0) c.scale(-1, 1);
  const i = n % 12;
  c.drawImage(image, i % 4 * 384, Math.floor(i / 4) * 288, 384, 288, -192, -268, 384, 288);
  c.restore();
}
function boss(c, g, b) {
  const m = g.wx;
  if (!m || m.gone || m.kind === 'last' || m.scene?.hide.b) return;
  if (!m.scene) for (const t of m.trail) if (m.t - t.at > 1) pose(c, m.kind, t.pose, t.x, t.y, t.dir, .2 * (1 - (m.t - t.at) / 7));
  c.save();
  if (b.flash > 5 && !m.scene) c.filter = 'brightness(1.22)';
  const shiver = !m.scene && b.hurt > 9 ? (b.hurt % 2 ? 1 : -1) : 0;
  pose(c, m.kind, b.pose, b.x + shiver, b.y, b.dir);
  c.restore();
}

// ---------- 보스전의 물건과 효과 ----------
function drawProp(c, m, q) {
  if (q.ghost && q.still > 0) return;
  let n = q.cell;
  if (q.n) { const i = Math.floor((m.t - q.at - q.hold) * (q.fps || 10) / 60); n = (q.from ?? q.cell) + (q.once ? clamp(i, 0, q.n - 1) : ((i % q.n) + q.n) % q.n); }
  const shake = q.shake ? (m.t % 4 < 2 ? 1 : -1) : 0;
  const x = q.sheet === 'hammer' ? q.x - q.dir * 36 * q.k : q.x;
  const real = { foe: .5, hammer: .8 }[q.sheet] || 1;   // 이 둘은 규칙 쪽에서 실제 배율을 적는다
  cell(c, q.art || m.kind, q.sheet, n, x + shake, q.y + 1, q.dir, q.k / real, { alpha: Math.min(q.alpha, q.life < 10 ? q.life / 10 : 1) });
}
function drawFx(c, m, e) {
  const i = Math.floor((m.t - e.at) * e.fps / 60);
  cell(c, e.art || m.kind, e.sheet, e.from + (e.loop ? i % e.n : Math.min(e.n - 1, i)), e.x, e.y + (e.ground ? 2 : 0), e.dir, e.k, { center: !e.ground });
}
// 줄의 한쪽 끝
function knot(m, b, p, o, low) {
  if (o === p) return [p.x + p.facing * 15, p.y - 25];
  if (o === b) return [b.x - b.dir * 6, b.y - (low ? 13 : 34)];
  if (o.sheet) return [o.x - o.dir * (o.cell === 0 ? 36 * o.k : 0), o.y - (o.cell === 0 ? 46 : 62) * o.k];
  return [o.x, o.y];
}
function rope(c, g) {
  const m = g.wx, r = m.rope, p = g.player, b = g.foes.find(f => f.boss);
  if (!r || !b || m.kind !== 'sea') return;
  const a = r.from ? [r.from.x, r.from.y] : [b.x + b.dir * 30, b.y - 38];
  const z = r.post ? [r.post.x, F - 44] : knot(m, b, p, r.to, r.low);
  const tremble = r.state === 1 ? (m.t % 4 < 2 ? .8 : -.8) : 0;
  line(c, m.kind, a[0], a[1] + tremble, z[0], z[1] - tremble, r.state, r.chain);
}
// 남긴 망치와 검붉은 초침
function clockwork(c, m) {
  const e = m.echo, s = m.needle;
  if (e) {
    let n = e.shown ?? (e.stopper && e.held ? 11 : e.turned ? 10 : e.t > 66 ? 0 : e.t > 56 ? 1 : e.t > 38 ? 2 : e.t > 19 ? 3 : e.t > 4 ? 4 : 5);
    const tick = !e.held && !e.pause && (e.t === 38 || e.t === 37 || e.t === 19 || e.t === 18) ? -e.dir * 2 : 0;
    cell(c, 'clock', 'hammer', n, e.x - e.dir * 30 + tick, F + 1, e.dir, 1 + (e.level || 0) * .06);
  }
  if (s) {
    const row = s.t > 38 ? 0 : s.t > 0 ? 1 : s.t > -7 ? 2 : 3, alpha = s.t < -12 ? (22 + s.t) / 10 : 1;
    const shake = s.t > 0 && s.t < 20 ? (s.t % 4 < 2 ? 1 : -1) : 0;
    cell(c, 'clock', 'needle', row, s.x + s.dir * (s.t > 0 ? 6 : 48) + shake, F - 31, s.dir, 1, { alpha: Math.max(0, alpha) });
  }
}
function finder(c, m, p) {
  const f = m.finder;
  if (!f) return;
  const since = m.t - f.at, n = f.done ? 3 : f.k < .4 ? 0 : f.k < .78 ? 1 : 2;
  if (f.done && since > 16) return;
  cell(c, 'photo', 'finder', n, f.x ?? p.x, f.y ?? p.y - 24, 1, f.done ? 1.05 : .95, { alpha: f.done ? 1 - since / 16 : .92 });
}
function bubble(c, m, b) {
  if (!m.say || m.scene?.hide.b || m.gone) return;
  const age = m.t - m.say.at, z = m.scene ? Math.max(1, m.scene.cam.z) : 1, size = 14 / Math.sqrt(z);
  c.save();
  c.globalAlpha = Math.min(1, age / 5, (84 - age) / 12);
  c.font = '900 ' + size + 'px "Malgun Gothic",sans-serif';
  const w = c.measureText(m.say.text).width, x = clamp(b.x, w / 2 + 10, W - w / 2 - 10), y = Math.max(m.scene ? 60 : 82, b.y - (m.kind === 'air' && b.y < F ? 78 : 104)) - ease(age / 8) * 4;
  brush(c, x, y - size * .35, w + 54, size * 3);
  label(c, m.say.text, x, y, size, IVORY);
  c.restore();
}
function crit(c, m) {
  const e = m.crit, def = C.sprites.vfx.crit;
  if (!e || m.scene) return;
  const age = m.t - e.at, i = Math.floor(age * (def?.fps || 20) / 60);
  if (def && i < def.frames) {
    const image = E.loadImage(def.path);
    if (ready(image)) { const r = C.spriteRect(def, i); c.save(); c.imageSmoothingEnabled = true; c.drawImage(image, r.sx, r.sy, r.sw, r.sh, e.x - 104, e.y - 104, 208, 208); c.restore(); }
  }
  if (age < 46) { c.save(); c.globalAlpha = Math.min(1, (46 - age) / 12); label(c, String(e.n), e.x, e.y - 46 - ease(age / 14) * 16, 25, IVORY); c.restore(); }
}

const mine = {
  under(c, g) {
    const m = g.wx, p = g.player, b = g.foes.find(f => f.boss), s = m.scene;
    stage(c, g);
    if (b && !m.gone && !s?.hide.b) H.groundShadow(c, b.x, F, m.kind === 'air' ? 128 : 88, F - b.y);
    if (s?.shade) H.groundShadow(c, s.shade.x, F, s.shade.w);   // 위로 지나가는 것의 그림자
    if (s?.left) for (const q of s.left) window.CUT.piece(c, 'ch/' + m.kind + '/boss_in', q.i, q.box, q.x, F, q.dir);   // 두고 간 작업대와 의자
    if (!p.hidden) H.groundShadow(c, p.x, F, 50, F - p.y);
    if (m.kind === 'sea') rope(c, g);
    for (const q of m.props) if (q.sheet === 'curtain' || q.sheet === 'prop_a' && !q.hurt || q.sheet === 'hammer') drawProp(c, m, q);
    if (m.kind === 'clock') clockwork(c, m);
  },
  over(c, g) {
    const m = g.wx, b = g.foes.find(f => f.boss);
    for (const q of m.props) if (!(q.sheet === 'curtain' || q.sheet === 'prop_a' && !q.hurt || q.sheet === 'hammer')) drawProp(c, m, q);
    for (const e of m.fx) drawFx(c, m, e);
    crit(c, m);
    if (m.kind === 'photo') finder(c, m, g.player);
    if (b) bubble(c, m, b);
  },
  stance() {},
  fieldHUD(c, g) {
    const m = g.wx, p = g.player, b = g.foes.find(f => f.boss);
    if (!b || m.ending || g.state === 'dead' || m.scene) return;
    c.save(); c.textBaseline = 'alphabetic';
    for (const [actor, x, name, color] of [[p, 138, '라그', MINT], [b, 502, m.title + (m.phase ? ' Ⅱ' : ' Ⅰ'), GOLD]]) {
      const k = clamp(actor.hp / actor.max, 0, 1);
      brush(c, x, 19, 296, 45);
      label(c, name, x - 105, 21, 12, IVORY, 'left');
      label(c, actor === p ? Math.ceil(p.hp) + ' / ' + p.max : Math.ceil(k * 100) + '%', x + 105, 21, 12, color, 'right');
      c.font = 'bold 12px monospace'; c.textAlign = 'left';
      const bar = '━'.repeat(28);
      c.fillStyle = '#586275'; c.fillText(bar, x - 105, 33, 210);
      c.fillStyle = color; c.fillText(bar.slice(0, Math.ceil(k * 28)), x - 105, 33, 210 * k);
    }
    // 규칙 한 줄. 시작할 때와, 한참 동안 풀지 못했을 때만 나온다.
    const n = D.DUEL.common, since = m.t - m.fightAt, lost = m.t - Math.max(m.lastBig, m.fightAt);
    const show = m.phase === 0 && since < n.hintFor ? Math.min(1, since / 14, (n.hintFor - since) / 20) : lost > n.hintAfter ? Math.min(1, (lost - n.hintAfter) / 20) : 0;
    if (show > 0) { c.globalAlpha = show; label(c, m.hint, 320, 86, 13, IVORY); }
    c.restore();
  },
  top(c, g) {
    const m = g.wx, s = m.scene;
    if (!s) return;
    const h = 27 * ease(s.t / 10);
    c.save();
    c.fillStyle = NAVY; c.fillRect(0, 0, W, h); c.fillRect(0, 360 - h, W, h);
    if (s.card) {
      const age = s.t - s.card.at, k = ease(age / 12), z = Math.max(1, s.cam.z);
      const half = 320 / z, high = 180 / z, sx = clamp(s.cam.x, half, W - half), sy = clamp(s.cam.y, high, 360 - high);
      const x = clamp((s.card.x - sx) * z + 320, 178, W - 178), y = clamp((s.card.y - sy) * z + 180, 76, 270);
      c.globalAlpha = Math.min(1, age / 5);
      brush(c, x - (1 - k) * 50, y, 356, 98);
      label(c, s.card.small, x + (1 - k) * 34, y - 20, 14, '#c9d6e6');
      label(c, s.card.big, x - (1 - k) * 22, y + 14, 29, IVORY);
      c.globalAlpha = 1;
    }
    if (m.snaps) for (const q of m.snaps) window.CUT.photo(c, q.n, q.x, q.y + (q.gone ? Math.pow(m.t - q.gone, 2) * 1.1 : 0), q.tilt, m.t - q.at, q.w);
    window.CUT.draw(c, s);
    const until = s.reel ? s.reel.at + window.CUT.plan(s.reel).wipe : 150;
    if (s.t > 20 && s.t < until) { c.globalAlpha = .7 * Math.min(1, (s.t - 20) / 10); label(c, '점프로 넘기기', W - 14, 350, 10, '#c9d6e6', 'right'); }
    c.restore();
  },
};

// 새 장에 들어설 때 잠깐 나오는 장 이름
let cardOf = null, cardAt = 0, titled = false;
function title(c, g) {
  titled = false;
  if (g.chapterCard == null || g.wx || g.isBossRoom() || D.CHAPTERS[g.chapter]?.hidden) return;
  const key = g.chapter + ':' + g.chapterCard;
  if (key !== cardOf) { cardOf = key; cardAt = performance.now(); }
  const t = (performance.now() - cardAt) / 1000;
  if (t > 3.4) return;
  titled = true;
  const k = ease(t / .3);
  c.save(); c.textBaseline = 'alphabetic';
  c.globalAlpha = Math.min(1, t / .12, (3.4 - t) / .3);
  brush(c, 320 - (1 - k) * 60, 112, 420, 112);
  label(c, (g.chapter + 1) + '장', 320 + (1 - k) * 36, 92, 14, '#c9d6e6');
  label(c, D.CHAPTERS[g.chapter].name, 320 - (1 - k) * 24, 126, 30, IVORY);
  c.restore();
}

function install() {
  const keep = Object.assign({}, window.WILDS_VIEW);
  for (const name in mine) window.WILDS_VIEW[name] = function (c, g) { return (g.wx?.duel ? mine : keep)[name].apply(this, arguments); };
  // 다음 장의 그림을 한가할 때 미리 불러 둔다.
  Object.keys(OWN).forEach((art, i) => setTimeout(() => load(art), 5000 + i * 2500));
}
window.CHAPTER_VIEW = { install, title, stage, gear, foe, boss, load, get titled() { return titled; },
  line, label, brush, drawProp, drawFx, clockwork, finder, crit };        // last/view.js가 빌려 쓰는 것
})();
