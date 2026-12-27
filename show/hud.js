/* 싸우는 동안의 화면. 체력과 보스 막대, 도장, 알림 띠, 장르 효과, 그리고 jobs.js에 나오는 추랑이 다섯과 물건들.
   view.js가 정해진 순서에 부른다: under(발밑) → foe → over(앞) → screen(화면 고정). 시간은 틱(60틱=1초).
   그림은 모두 assets/show의 시트이고 여기서는 칸을 골라 놓기만 한다. 판정은 하지 않는다. */
(function () {
'use strict';
const D = window.DATA, S = D.SHOW, SAVE = window.SHOW_SAVE, E = window.ENGINE, H = window.WILDS_HUNT_VIEW;
const W = 640, F = D.GROUND, INK = 'rgba(16,22,46,.93)', IVORY = '#f4ecd8', MINT = '#a4dacb', RED = '#ee9383', GOLD = '#eac580';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
const pic = path => E.loadImage(ASSET_BASE_URL + 'show/' + path + '.png');
const ready = i => i && i.complete && i.naturalWidth > 0;
const HAMMERS = Object.keys(D.HAMMERS);

// 칸 너비, 칸 높이, 가로 칸 수, 칸 안의 기준점
const SHEET = {
  'job/mini': [96, 96, 4, 48, 88], 'job/pitcher': [128, 128, 4, 64, 116], 'job/thief': [128, 128, 4, 64, 116], 'job/ghosted': [192, 192, 4, 96, 176], 'job/parcel': [160, 160, 4, 80, 148],
  'job/phone': [128, 128, 4, 64, 116], 'job/door': [192, 256, 3, 96, 248], 'job/spam': [96, 96, 4, 48, 48], 'job/food': [96, 96, 4, 48, 80], 'job/ball': [96, 96, 4, 48, 48],
  'job/coin': [64, 64, 4, 32, 32], 'job/pad': [128, 64, 4, 64, 58], 'job/huh': [64, 64, 4, 32, 60], 'job/crown': [96, 64, 1, 48, 60],
  'fx/shadow': [256, 256, 4, 128, 236], 'fx/wave': [256, 256, 4, 128, 236], 'fx/belly': [256, 256, 4, 128, 236], 'fx/quiet': [256, 256, 4, 128, 128], 'fx/flame': [256, 256, 4, 40, 236],
  'fx/strike': [512, 288, 2, 256, 268], 'fx/reply': [128, 128, 4, 64, 64], 'fx/munch': [128, 128, 4, 64, 64], 'job/coins': [128, 128, 4, 64, 64],
};
function put(c, path, i, x, y, k = 1, dir = 1, alpha = 1, angle = 0) {
  const image = pic(path), [w, h, cols, ax, ay] = SHEET[path];
  if (!ready(image) || alpha <= 0) return;
  c.save();
  c.globalAlpha *= alpha; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.translate(x, y); if (angle) c.rotate(angle); if (dir < 0) c.scale(-1, 1);
  c.drawImage(image, i % cols * w, Math.floor(i / cols) * h, w, h, -ax * k, -ay * k, w * k, h * k);
  c.restore();
}
// 화면에 붙는 그림. [sx, sy, sw, sh]가 있으면 그 부분만
function plate(c, path, x, y, w, h, from) {
  const image = pic(path);
  if (!ready(image) || w <= 0) return;
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  if (from) c.drawImage(image, ...from, x, y, w, h); else c.drawImage(image, x, y, w, h);
}
const cell = (c, path, size, cols, i, x, y, w) => plate(c, path, x, y, w, w, [i % cols * size, Math.floor(i / cols) * size, size, size]);
const stat = (c, i, x, y, w) => cell(c, 'ui/stat', 96, 12, i, x, y, w);
const genre = (c, g, x, y, w) => cell(c, 'ui/genre', 128, 6, S.ORDER.indexOf(g), x, y, w);
// 막대는 k만큼만 잘라 그린다
function bar(c, path, x, y, w, h, k, alpha = 1, from = 0) {
  const image = pic(path);
  if (!ready(image) || k <= from) return;
  const { naturalWidth: iw, naturalHeight: ih } = image;
  c.save(); c.globalAlpha *= alpha;
  plate(c, path, x + w * from, y, w * (k - from), h, [iw * from, 0, iw * (k - from), ih]);
  c.restore();
}
function mini(c, x, y, w, k, row) {
  const h = w / 6;
  plate(c, 'ui/mini_bar', x, y, w, h, [0, 0, 96, 16]);
  if (k > 0) plate(c, 'ui/mini_bar', x, y, w * (3 + 90 * k) / 96, h, [0, row * 16, 3 + 90 * k, 16]);
}
// 양 끝은 그대로 두고 가운데만 늘린다
function strip(c, path, x, y, w, h, end, from) {
  const image = pic(path);
  if (!ready(image)) return;
  const [sx, sy, sw, sh] = from || [0, 0, image.naturalWidth, image.naturalHeight], e = end * h / sh;
  plate(c, path, x, y, e, h, [sx, sy, end, sh]);
  plate(c, path, x + e - .3, y, w - e * 2 + .6, h, [sx + end, sy, sw - end * 2, sh]);
  plate(c, path, x + w - e, y, e, h, [sx + sw - end, sy, end, sh]);
}
const font = size => '900 ' + size + 'px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
function txt(c, s, x, y, size, color = IVORY, align = 'left', edge = .3) {
  c.font = font(size); c.textAlign = align; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
  if (edge) { c.lineWidth = Math.max(1.8, size * edge); c.strokeStyle = INK; c.strokeText(s, x, y); }
  c.fillStyle = color; c.fillText(s, x, y);
}
const wide = (c, s, size) => { c.font = font(size); return c.measureText(s).width; };

let G = null, T = 0;
let hurtAt = -99, ghost = 1, wait = 0, bossGhost = 1, bossOf = null, seen = 0, popAt = -99, hitsWere = 0, titleAt = -999, batteryAt = -999;
let mission = null, missionAt = 0, shout = null, move = null, roomAt = 0, tip = null;
let stamps = [], notes = [], due = [];
const now = () => G.now;
const later = (n, run) => due.push({ at: T + n, run });

// ---------- 새 추랑이 다섯 ----------
const FOE = {
  mini:    { sheet: 'job/mini', k: .5, cell: f => f.state === 'down' ? !f.onGround ? 8 : f.seat % 5 === 4 ? 10 : 11 : f.flight || f.stun > 0 && !f.onGround ? 8 + (G.frame >> 2) % 2 : f.stun > 0 ? 7 : f.cell || 0 },
  pusher:  { sheet: 'job/parcel', k: .42, flip: -1, cell: f => f.state === 'down' ? G.frame - (f.boxAt ?? -99) < 90 ? 9 : 8 : f.stun > 0 || f.hurt > 4 ? 8 : f.cell || 6 },
  pitcher: { sheet: 'job/pitcher', k: .5, cell: f => f.state === 'down' ? f.t > 26 ? 10 : 11 : f.cell || 0 },
  thief:   { sheet: 'job/thief', k: .42, cell: f => f.state === 'down' ? f.t > 30 ? 9 : 10 : f.inv > 15 ? 8 : f.cell || 0 },
  ghosted: { sheet: 'job/ghosted', k: .5, cell: f => f.state === 'down' ? 10 : f.cell || 0 },
};
function foe(c, f) {
  const o = FOE[f.brain];
  c.save();
  if (f.state === 'down') c.globalAlpha *= Math.min(1, f.t / 14);
  if (f.state === 'spawn') c.globalAlpha *= .55;
  if (f.flash > 5) c.filter = 'brightness(1.3)';
  put(c, o.sheet, o.cell(f), f.x, f.y + 1, o.k * (f.scale || 1), f.dir * (o.flip || 1));
  c.restore();
}
const LOST = new Set(['move', 'rest', 'float', 'think', 'push', 'idle', 'run', 'note']);
// 머리 위와 발밑의 표시: 왕관, 체력, 물음표와 쉿, 읽음
function tag(c, f) {
  if (f.state === 'down' || f.state === 'spawn' || f.bg) return;
  const N = now(), top = f.y - (f.kind === 'ghosted' ? 74 : f.h + 9), x = f.x;
  if (f.crown) put(c, 'job/crown', 0, x + f.dir * 2, f.y - (f.brain ? 50 : 40), .38);
  if (f.elite && !f.brain) txt(c, f.elite, x, top - 3, 9, GOLD, 'center');
  if (N.quiet > 0 && !f.heavy) put(c, 'job/huh', 3, x, top, .3);
  else if (N.dark > 0 && LOST.has(f.state)) put(c, 'job/huh', 0, x, top + Math.sin(T / 9 + x) * 1.5, .3);
  else if (f.state === 'tell' && f.brain !== 'mini' && f.kind !== 'runner' && f.kind !== 'bow') put(c, 'job/huh', 1, x, top, .3 * Math.min(1, .55 + ((f.tellTotal || 20) - f.t) * .09));
  if (f.readUntil > G.frame) txt(c, '읽음', x - f.dir * (f.w / 2 + 5), f.y - f.h + 4, 6.6, MINT, f.dir > 0 ? 'right' : 'left');
  if (f.hp < f.max && f !== G.job?.boss) mini(c, x - 16, f.y + 5, 32, clamp(f.hp / f.max, 0, 1), f.elite || f.heavy ? 2 : 1);
}

// ---------- 발밑: 문, 전화기, 상자, 점프대, 음식 ----------
function under(c) {
  const j = G.job, p = G.player, N = now();
  window.STORY_VIEW?.under(c); window.NEXT_VIEW?.under(c);
  for (const x of G.layout.pads || []) {
    const mine = p.padT > 0 && Math.abs(p.x - x) < 90;
    put(c, 'job/pad', !mine ? 0 : p.padT > 36 ? 1 : p.padT > 24 ? 2 : p.padT > 12 ? 3 : 0, x, F + 1, .5);
  }
  if (j?.door) put(c, 'job/door', j.door.got ? 2 : j.door.open > 0 ? 1 : 0, j.door.x, F + 3, .56);
  if (j?.phone) {
    const o = j.phone, left = o.life - o.t, ringing = o.t % 72 < 46;
    H.groundShadow(c, o.x, o.y, 44);
    const n = o.state === 'answer' ? o.t < 7 ? 4 : 5 : o.state === 'missed' ? 6 : ringing ? left < 120 && (o.t >> 3) % 2 ? 7 : 1 + (o.t >> 2) % 3 : 0;
    put(c, 'job/phone', n, o.x, o.y + 1, .46, 1, o.state !== 'ring' && o.t > 36 ? (48 - o.t) / 12 : 1);
    if (o.state === 'ring') mini(c, o.x - 18, o.y - 60, 36, clamp(left / o.life, 0, 1), left < 120 ? 1 : 2);
  }
  if (j?.box && !j.box.in) {
    const o = j.box, n = o.shock > 7 ? 5 : o.shock > 0 ? 1 : Math.abs(o.v) > .9 ? 2 : o.feet ? 3 : 0;
    H.groundShadow(c, o.x, F, 74);
    put(c, 'job/parcel', n, o.x, F + 1 - (o.feet && (j.t >> 3) % 2 ? 1.5 : 0), .6);
  }
  for (const o of N.food) {
    if (o.life < 120 && (o.life >> 2) % 2) continue;
    H.groundShadow(c, o.x, F, 22, F - o.y);
    put(c, 'job/food', o.cell, o.x, o.y + 1, .36);
  }
}

// ---------- 앞: 장르 효과 ----------
const FX = { quiet: 'fx/quiet', belly: 'fx/belly', flame: 'fx/flame', strike: 'fx/strike', munch: 'fx/munch', reply: 'fx/reply', coins: 'job/coins' };
function over(c) {
  const N = now();
  for (const o of N.balls) put(c, 'job/ball', Math.floor(o.roll / 9) % 4, o.x, o.y - 14, .37, o.vx < 0 ? -1 : 1);
  for (const o of N.sings) {
    const k = o.t / o.life;
    put(c, 'fx/wave', 1 + Math.min(5, Math.floor(k * 6)), o.x, o.y + 2, o.big ? .5 : .36, o.dir, Math.min(1, (o.life - o.t) / 5));
  }
  for (const o of N.shadows) if (o.t >= 0) put(c, 'fx/shadow', o.t < 4 ? 0 : o.t < 8 ? 1 : o.t < 12 ? 2 : o.t < 15 ? 3 : o.t < 18 ? 4 : o.t < 21 ? 5 : o.t < 24 ? 6 : 7, o.x, o.y + 2, .46, o.dir);
  for (const o of N.coins) put(c, 'job/coin', (o.spin + (o.t >> 2)) % 4, o.x, o.y - 5, .27, 1, Math.min(1, (60 - o.t) / 12));
  for (const e of N.fx) put(c, FX[e.sheet], e.from + Math.min(e.n - 1, Math.floor(e.t * e.fps / 60)), e.x, e.y, e.k, e.dir);
  window.STORY_VIEW?.over(c); window.NEXT_VIEW?.over(c);
}

// ---------- 날아가는 말 ----------
// 그렸으면 참. 화살, 상자, 동전처럼 원래 그림이 있는 것은 view.js가 그린다.
function shot(c, s) {
  if (s.spam) {
    const n = (s.spam - 1) * 4 + (s.age >> 2) % 4, dir = Math.sign(s.vx) || 1;
    if (s.friendly) put(c, 'fx/reply', (s.age >> 2) % 4, s.x - dir * 14, s.y, .42, dir, .8);
    put(c, 'job/spam', n, s.x, s.y, .42, dir);
    return true;
  }
  if (s.friendly && s.reply && !s.text) {
    put(c, 'fx/reply', (G.frame - (s.born || 0) >> 2) % 4, s.x, s.y, s.bounced ? .42 : .36, 1, 1, Math.atan2(s.vy, s.vx));
    return true;
  }
  if (!s.text || s.coin || s.yellow || s.fromCritic || s.bomb || s.pixel || s.arrow || s.crate || s.shard) return false;
  const size = s.mega ? 17 : s.big ? 13 : 9.5, h = Math.max(s.r * 2.3, size * 2), w = Math.max(h * 1.7, wide(c, s.text, size) + size * 2.2);
  const row = s.friendly ? 1 : s.big ? 2 : 0, left = s.vx > 0;   // 꼬리는 말한 쪽에 달린다
  c.save();
  c.translate(s.x, s.y - h * .5);
  if (left === (row === 1)) c.scale(-1, 1);
  strip(c, 'job/bubble', -w / 2, 0, w, h * 1.3, 28, [0, row * 64, 192, 64]);
  c.restore();
  txt(c, s.text, s.x, s.y + size * .42, size, row === 2 ? '#fff' : '#241f36', 'center', 0);
  return true;
}

// ---------- 화면 고정: 왼쪽 위, 가운데 위, 오른쪽 위 ----------
const FACE = { calm: 0, happy: 1, hurt: 2, low: 3 };
const STATES = [['bPower', '공격↑', 1], ['bHaste', '이속↑', 1], ['dFragile', '피해↑'], ['dFlip', '좌우 반대'], ['dSlow', '이속↓'], ['dWeak', '공격↓'], ['dSilence', '스킬 봉인'], ['wet', '젖음'], ['scopeT', '내려찍기↑', 1]];
function vitals(c) {
  const p = G.player, r = G.run, x = 6, y = 5, k = clamp(p.hp / p.max, 0, 1);
  plate(c, 'ui/hud_hp', x, y, 220, 50);
  bar(c, 'ui/bar_hp', x + 56, y + 15, 156, 13, ghost, .4, k);
  bar(c, 'ui/bar_hp', x + 56, y + 15, 156, 13, k);
  bar(c, 'ui/bar_ten', x + 56, y + 33, 124, 6, G.hype > 0 ? G.hype / D.TENSION.hypeFrames : clamp(G.tension / D.TENSION.max, 0, 1));
  const face = T - hurtAt < 26 ? 'hurt' : G.hype > 0 || r?.full > 0 ? 'happy' : k < .32 ? 'low' : 'calm', kick = T - hurtAt < 8 ? (T % 4 < 2 ? 1.5 : -1.5) : 0;
  cell(c, 'vod/face', 96, 4, FACE[face], x + 7 + kick, y + 7, 36);
  txt(c, Math.ceil(p.hp) + ' / ' + p.max, x + 134, y + 25, 9, IVORY, 'center');
  if (r) {
    const pop = T - batteryAt < 90 ? 4 * Math.abs(Math.sin((T - batteryAt) / 9)) : 0;
    stat(c, r.battery >= 3 ? 3 : r.battery === 2 ? 4 : r.battery === 1 ? 5 : 6, x + 184 - pop / 2, y + 27 - pop / 2, 20 + pop);
  }
  const n = G.show.counts(), top = G.show.ranked().slice(0, 5);
  top.forEach((g, i) => { genre(c, g, x + 4 + i * 29, 57, 18); txt(c, n[g], x + 22 + i * 29, 71, 8.5, S.GENRES[g].color); });
  let at = x + 8 + top.length * 29;
  if (r?.full > 0) { cell(c, 'job/food', 96, 4, 1, at, 57, 18); txt(c, G.show.tier('eat') >= 3 ? '배부름' : Math.ceil(r.full / 60), at + 20, 71, 8.5, S.GENRES.eat.color); at += 46; }
  if (p.curse >= 0) cell(c, 'icon/curse', 192, 3, p.curse, at, 56, 20);
  if (p.encore >= 0) cell(c, 'icon/curse', 192, 3, 6 + p.encore, at + 22, 56, 20);
  // 후원과 방송 사고로 잠깐 걸린 것
  let x0 = 11;
  for (const [id, label, good] of STATES) {
    const n = id === 'wet' ? G.wet : p[id];
    if (!(n > 0)) continue;
    const text = label + ' ' + Math.ceil(n / 60);
    txt(c, text, x0, 87, 8.2, good ? MINT : RED); x0 += wide(c, text, 8.2) + 9;
  }
}
function goal(j) {
  const J = S.JOB, sec = n => Math.max(0, Math.ceil(n / 60)) + '초';
  switch (j.kind) {
    case 'group': return j.goal + '  ' + Math.max(0, j.now) + '/' + j.of;
    case 'call': return j.goal + '  ' + j.now + '/' + j.of;
    case 'parcel': return j.goal + '  ' + j.now + '%' + (j.t < J.parcel.same ? '  ' + sec(J.parcel.same - j.t) : '');
    case 'spam': return j.goal + '  ' + j.now + '/' + J.spam.ko;
    case 'gold': return j.goal + '  ' + sec(J.gold.time - j.t);
    case 'gate': return j.goal + '  ' + j.now + '/' + j.of;
  }
  return j.goal || '';
}
// 마지막 보스의 체력은 무대 앞턱에 둔다. 위쪽은 얼굴 자리다
function footlight(c, m, k) {
  const w = 206, x = 224, y = 336, s = w / 720, n = D.DUEL.common, since = m.t - m.fightAt;
  plate(c, 'ui/hud_boss', x, y, w, 76 * s);
  bar(c, 'ui/bar_boss', x + 40 * s, y + 34 * s, 640 * s, 22 * s, bossGhost, .42, k);
  bar(c, 'ui/bar_boss', x + 40 * s, y + 34 * s, 640 * s, 22 * s, k);
  const first = m.phase === 0 && since < n.hintFor, line = m.tip ? m.tip.text : first ? m.hint : '', age = m.tip ? m.t - m.tip.at : since;
  if (line) { c.save(); c.globalAlpha *= Math.min(1, age / 14, m.tip ? 1 : (n.hintFor - since) / 20); txt(c, line, 327, 334, 9.6, IVORY, 'center'); c.restore(); }
  else txt(c, m.title + (m.phase ? ' Ⅱ' : ' Ⅰ'), 327, 335, 8.2, IVORY, 'center');
}
const ASK = { fast: m => Math.max(0, 40 - Math.floor(m.t / 60)) + '초', kills: m => Math.min(m.n || 0, 6) + '/6', reflect: m => Math.min(m.n || 0, 3) + '/3', just2: m => Math.min(m.n || 0, 2) + '/2',
  air: m => Math.min(m.n || 0, 4) + '/4', dashes: m => Math.min(m.n || 0, 3) + '/3', combo: () => Math.min(G.hits, 10) + '/10' };
function middle(c) {
  const m = G.wx, b = G.foes.find(f => f.boss && f.hp > 0) || G.job?.boss, x = 232, s = 296 / 720;
  if (b && b.hp > 0 && !m?.ending) {
    const k = clamp(b.hp / b.max, 0, 1);
    if (bossOf !== b) { bossOf = b; bossGhost = k; }
    if (m?.kind === 'last') { footlight(c, m, k); return; }
    plate(c, 'ui/hud_boss', x, 4, 296, 76 * s);
    bar(c, 'ui/bar_boss', x + 40 * s, 4 + 34 * s, 640 * s, 22 * s, bossGhost, .42, k);
    bar(c, 'ui/bar_boss', x + 40 * s, 4 + 34 * s, 640 * s, 22 * s, k);
    const name = m?.duel ? m.title + (m.phase ? ' Ⅱ' : ' Ⅰ') : m?.hunt ? '와일즈 추랑이' + (m.finale ? ' Ⅱ · 결전' : m.phase ? ' Ⅱ · 폭우' : ' Ⅰ') : b.name || D.BOSSES[b.kind]?.name || '';
    txt(c, name, 380, 46, 9.4, IVORY, 'center');
    if (m?.hunt && !m.duel && m.stars != null) for (let i = 0; i < 5; i++) txt(c, '★', 352 + i * 14, 61, 12, i < m.stars ? GOLD : '#66718c', 'center');
    // 규칙 한 줄. 시작할 때와, 한참 동안 풀지 못했을 때만 나온다.
    if (m?.duel) {
      const n = D.DUEL.common, since = m.t - m.fightAt, lost = m.t - Math.max(m.lastBig, m.fightAt);
      const show = m.phase === 0 && since < n.hintFor ? Math.min(1, since / 14, (n.hintFor - since) / 20) : lost > n.hintAfter ? Math.min(1, (lost - n.hintAfter) / 20) : 0;
      if (show > 0) { c.save(); c.globalAlpha *= show; txt(c, m.hint, 380, 63, 11, IVORY, 'center'); c.restore(); }
    }
    return;
  }
  if (m?.ending) return;
  plate(c, 'ui/hud_title', x, 5, 296, 296 * 60 / 560);
  const j = G.job, fresh = T - titleAt < 150;
  let line = j && !j.done ? goal(j) : G.run?.title || D.CHAPTERS[G.chapter].name, size = 8.4;
  while (size > 6.4 && wide(c, line, size) > 262) size -= .3;
  txt(c, line, 380, 24, size, fresh ? MINT : IVORY, 'center', .2);
  // 시청자 요청
  const q = G.mission;
  if (!q || G.state !== 'play') return;
  if (q !== mission || q.state !== mission.was) { mission = q; q.was = q.state; missionAt = T; }
  const age = T - missionAt, ended = q.state !== 'on';
  if (ended && age > 130) return;
  const text = q.text.replace('시청자 요청: ', '');
  c.save();
  if (ended) c.globalAlpha *= Math.min(1, (130 - age) / 20);
  txt(c, q.state === 'done' ? '요청 들어줌: ' + text : q.state === 'fail' ? '요청 실패: ' + text : '요청: ' + text + (ASK[q.id] ? '  ' + ASK[q.id](q) : ''), 380, 48, 8.2, q.state === 'done' ? MINT : q.state === 'fail' ? '#9098b4' : '#e7dcc0', 'center');
  c.restore();
}
function tally(c) {
  plate(c, 'ui/hud_count', 534, 5, 100, 55);
  const boss = G.isBossRoom(), bonus = G.viewerBonus();
  txt(c, boss ? '보스' : G.mail ? G.mail.left + '건' : '', 584, 31, boss ? 15 : 17, IVORY, 'center', .2);
  txt(c, '시청자 ' + Math.round(seen).toLocaleString('ko-KR'), 584, 46.5, 7.4, '#c6cfe6', 'center', .2);
  if (bonus > 1) txt(c, '시청자 덕분에 피해 ' + bonus + '배', 630, 71, 7.6, '#ffb3cc', 'right');
  if (G.chain >= 2) txt(c, '되치기 ' + G.chain + '연속', 630, bonus > 1 ? 82 : 71, 8.4, '#c4e6ad', 'right');
  if (!G.hard) return;
  const skull = pic('job/skull'); if (ready(skull)) plate(c, 'job/skull', 529, 34, 21, 21);
}

// ---------- 왼쪽 아래: 망치와 기술 ----------
function key(c, name, x, y, w, on = true) {
  c.save(); if (!on) c.globalAlpha *= .6;
  plate(c, 'ui/key', x, y, w, w, [0, 0, 64, 64]);
  txt(c, name, x + w / 2, y + w * .56, w * .4, IVORY, 'center', 0);
  c.restore();
}
function tool(c, o, x, y, w) {
  if (!o.maul) { cell(c, 'icon/hammer', 192, 4, HAMMERS.indexOf(o.id), x, y, w); return; }
  const art = E.loadImage(ASSET_BASE_URL + 'master/hammer/maul.png');
  if (ready(art)) { c.imageSmoothingEnabled = true; c.drawImage(art, x + w * .04, y + w * .08, w * .92, w * .86); }
}
function kit(c) {
  const p = G.player, list = p.hammers.map((id, i) => ({ id, on: !p.maul && p.active === i }));
  if (p.ownsMaul) list.push({ maul: true, on: p.maul });
  const main = list.find(o => o.on) || list[0], rest = list.filter(o => o !== main), id = main.id || p.hammers[p.active], hype = G.hype > 0;
  cell(c, 'ui/hud_slot', 96, 3, 0, 8, 317, 38);
  tool(c, main, 11, 320, 32);
  [['X', id], ['C', id + '2']].forEach(([name, slot], i) => {
    const cd = p.skillCd[slot] || 0, x = 50 + i * 25;
    key(c, name, x, 333, 21, cd <= 0 || hype);
    if (hype && !i) txt(c, '필살', x + 10.5, 330, 8.4, (T >> 3) % 2 ? GOLD : IVORY, 'center');
    else if (cd > 0) txt(c, (cd / 60).toFixed(cd < 600 ? 1 : 0), x + 10.5, 330, 7.4, '#c6cfe6', 'center');
  });
  rest.forEach((o, i) => {
    const x = 104 + i * 33;
    c.save(); c.globalAlpha *= p.swapCd > 0 ? .5 : .85;
    cell(c, 'ui/hud_slot', 96, 3, 1, x, 323, 31); tool(c, o, x + 2.5, 325.5, 26);
    c.restore();
  });
  if (rest.length) key(c, 'V', 106 + rest.length * 33, 336, 18, !(p.swapCd > 0));
  if (move && T - move.at < 60) { c.save(); c.globalAlpha *= Math.min(1, (60 - T + move.at) / 14); txt(c, move.text, 10, 312, 10, move.color); c.restore(); }
}
// ---------- 오른쪽 아래: 채팅 ----------
function chat(c, log) {
  log.slice(-3).forEach((o, i, all) => {
    const fade = o.t > 600 ? 1 - (o.t - 600) / 60 : Math.min(1, o.t / 8);
    if (fade <= 0) return;
    const y = 352 - (all.length - 1 - i) * 11.5, w = wide(c, o.text, 7.8);
    c.save(); c.globalAlpha *= fade;
    txt(c, o.text, 632, y, 7.8, IVORY, 'right');
    txt(c, o.who, 632 - w - 6, y, 7.8, o.churang ? '#ff9db5' : '#9fd8ff', 'right');
    c.restore();
  });
}
// ---------- 연타 ----------
function hits(c) {
  const n = G.hits, pop = Math.max(0, 8 - (T - popAt));
  if (n >= 3) {
    const color = n >= 50 ? '#ff7f9b' : n >= 30 ? '#f79a72' : n >= 10 ? '#f3cf96' : IVORY;
    txt(c, n, 602, 118, Math.min(36, 20 + n * .36) + pop * 1.1, color, 'right', .2);
    txt(c, '연타', 630, 118, 11, color, 'right');
    mini(c, 566, 123, 64, clamp(G.hitT / 100, 0, 1), 2);
  }
  if (shout && T - shout.at < 80) { c.save(); c.globalAlpha *= Math.min(1, (80 - T + shout.at) / 16); txt(c, shout.text, 630, 146, 11, '#f3cf96', 'right'); c.restore(); }
}

// ---------- 띠와 도장 ----------
function ribbon(c, o) {
  const age = T - o.at, left = o.life - age, open = Math.min(ease(age / 9), ease(left / 7));
  if (open <= 0) return;
  const full = Math.max(200, Math.max(wide(c, o.text, 13), o.sub ? wide(c, o.sub, 9) : 0) + (o.genre ? 128 : 96)), w = 60 + (full - 60) * open, h = o.sub ? 46 : 36, y = (G.fx.some(e => e.type === 'donation') ? 158 : 92) - h / 2;
  strip(c, 'ui/ribbon', 320 - w / 2, y, w, h, 80);
  if (open < .9) return;
  c.save(); c.globalAlpha *= (open - .9) * 10;
  const x = 320 + (o.genre ? 14 : 0);
  if (o.genre) genre(c, o.genre, 320 - full / 2 + 30, y + h / 2 - 14, 28);
  txt(c, o.text, x, y + (o.sub ? 21 : h / 2 + 5), 13, o.color || IVORY, 'center', 0);
  if (o.sub) txt(c, o.sub, x, y + 35, 9, SOFT, 'center', 0);
  c.restore();
}
const SOFT = '#cdd4e8';
function stamp(c, o) {
  const age = T - o.at, w = o.small ? 132 : 258, down = clamp(age / 5, 0, 1), k = 1 + (1 - down * down) * .9, alpha = Math.min(1, age / 3, (o.life - age) / 12);
  if (age < 0 || alpha <= 0) return;
  const image = pic('ui/stamp');
  if (!ready(image)) return;
  c.save();
  c.globalAlpha *= alpha; c.translate(320, o.small ? 126 : 166); c.rotate(-.085);
  plate(c, 'ui/stamp', -w * k / 2, -w * k / 5, w * k, w * k * .4, [o.cell % 2 * 640, Math.floor(o.cell / 2) * 256, 640, 256]);
  c.restore();
}

// ---------- 화면 전체에 얹히는 것 ----------
function mood(c) {
  const N = now(), p = G.player;
  if (N.dark > 0) {
    // 불 끈 방송: 라그 곁만 밝다
    const a = Math.min(1, N.dark / 20, (S.FX.dark - N.dark) / 14) * .62, x = p.x - G.camX, y = p.y - 24, g = c.createRadialGradient(x, y, 46, x, y, 250);
    g.addColorStop(0, 'rgba(10,12,34,0)'); g.addColorStop(1, 'rgba(10,12,34,' + a + ')');
    c.fillStyle = g; c.fillRect(0, 0, W, 360);
  }
  if (N.choir) {
    const t = N.choir.t, row = t < 3 ? 1 : t < 14 ? 4 : t > 68 ? 0 : t > 60 ? 1 : t > 54 ? 5 : (t >> 3) % 2 ? 2 : 3;
    plate(c, 'fx/crowd', 0, 260, 640, 100, [0, row * 200, 1280, 200]);
  }
}
// 처음 켠 사람에게만 아래쪽에 조작을 한 줄 보여 준다
function lesson(c) {
  if (SAVE.data.runs || G.wx || !G.mail || G.mail.opened > 2) return;
  const row = G.mail.opened === 1 && T - roomAt < 900 ? [['←', '→'], '이동', ['Space'], '점프', ['Z'], '망치', ['Ctrl'], '대시'] : tip && T - tip.at < 300 ? [tip.text] : null;
  if (!row) return;
  const size = 8.6, gap = 7;
  let w = 0;
  for (const o of row) w += Array.isArray(o) ? o.reduce((a, k) => a + (k.length > 2 ? 36 : 18) + 2, 0) + 2 : wide(c, o, size) + gap * 2;
  let x = 330 - w / 2;
  for (const o of row) {
    if (!Array.isArray(o)) { txt(c, o, x, 349, size, SOFT); x += wide(c, o, size) + gap * 2; continue; }
    for (const k of o) { const big = k.length > 2, kw = big ? 36 : 18; plate(c, 'ui/key', x, 336, kw, 18, big ? [64, 0, 128, 64] : [0, 0, 64, 64]); txt(c, k, x + kw / 2, 346.5, big ? 6.6 : 7.4, IVORY, 'center', 0); x += kw + 2; }
    x += 2;
  }
}
function screen(c, log) {
  const m = G.wx, quiet = G.state === 'dead' || G.host.paused() || m?.paper || (m?.duel ? m.scene : m?.scene?.film) || window.SHOW_UI?.covers && G.state !== 'play';
  c.save();
  mood(c);
  if (!quiet && G.job?.kind === 'tale') {   // 미니게임 방: 점수판과 채팅만
    chat(c, log); window.STORY_VIEW?.screen(c);
    if (notes[0]?.at != null) ribbon(c, notes[0]);
  } else if (!quiet) {
    if (m?.kind === 'last') {
      c.save(); c.scale(.82, .82); vitals(c); c.restore();
      c.save(); c.translate(640, 0); c.scale(.82, .82); c.translate(-640, 0); tally(c); c.restore();
      middle(c);
    } else { vitals(c); middle(c); tally(c); }
    kit(c); chat(c, log); hits(c); lesson(c); window.STORY_VIEW?.screen(c);
    const loud = G.fx.filter(e => e.type === 'banner' && !e.small).at(-1);
    if (loud) ribbon(c, { text: loud.text, color: loud.color, at: T - (loud.life - loud.t), life: loud.life });
    else if (notes[0]?.at != null) ribbon(c, notes[0]);
  }
  for (const o of stamps) stamp(c, o);
  c.restore();
}

// ---------- 매 틱, 사건 ----------
function tick(titled) {
  T++; window.STORY_VIEW?.tick(); window.NEXT_VIEW?.tick();
  const p = G.player;
  if (!p) return;
  for (const o of due) if (T >= o.at) o.run();
  due = due.filter(o => T < o.at);
  stamps = stamps.filter(o => T - o.at < o.life);
  const k = clamp(p.hp / p.max, 0, 1);
  if (k >= ghost) ghost = k; else if (wait > 0) wait--; else ghost = Math.max(k, ghost - .014);
  if (bossOf) { const q = clamp(bossOf.hp / bossOf.max, 0, 1); bossGhost = q >= bossGhost ? q : Math.max(q, bossGhost - .004); }
  seen = Math.abs(G.viewers - seen) < 1 ? G.viewers : seen + (G.viewers - seen) * .14;
  if (G.hits !== hitsWere) { if (G.hits > hitsWere) popAt = T; hitsWere = G.hits; }
  // 기술 이름과 연타 구호는 띠 대신 제자리에 작게 띄운다
  for (const e of G.fx) if (e.type === 'banner' && e.small == null) {
    const combo = /^\d+ HIT · (.+)$/.exec(e.text), skill = Object.values(D.HAMMERS).some(h => h.skill.name === e.text || h.skill2.name === e.text);
    e.small = !!combo || skill;
    if (combo) shout = { text: combo[1], at: T };
    if (skill) move = { text: e.text, color: e.color, at: T };
  }
  if (G.state !== 'play' || titled) return;
  if (notes[0]) { const o = notes[0]; if (o.at == null) { o.at = T; if (o.sfx) G.host.sfx(o.sfx, .6); } else if (T - o.at > o.life) notes.shift(); }
  if (!SAVE.data.runs && !tip && G.shots.some(s => !s.friendly)) tip = { text: '날아오는 것은 망치로 되받아친다', at: T };
}
const note = o => { notes.push({ life: 130, at: null, ...o }); if (notes.length > 3) notes.shift(); };
function press(n, small) { stamps = stamps.filter(o => o.small !== small); stamps.push({ cell: n, small, at: T, life: small ? 50 : 62 }); later(4, () => G.host.sfx('stamp', small ? .6 : 1)); }
function event(e) {
  switch (e.type) {
    case 'hurt': hurtAt = T; wait = 22; break;
    case 'room': roomAt = T; ghost = 1; wait = 0; shout = move = null; bossOf = null; stamps = []; break;
    case 'stamp': press(e.cell, !!e.small); break;
    case 'retitle': titleAt = T; break;
    case 'set': note({ genre: e.genre, text: S.GENRES[e.genre].name + ' ' + S.STEPS[e.tier - 1] + '개', sub: S.GENRES[e.genre].sets[e.tier - 1], color: S.GENRES[e.genre].color, life: 170, sfx: 'unlock' }); break;
    case 'doll': note({ text: '추랑이 인형이 대신 맞았다', life: 100 }); break;
    case 'gate': note({ text: e.text, sub: e.sub, color: MINT, life: 160, sfx: 'unlock' }); break;
    case 'next': window.NEXT_VIEW?.event(e, note); break;
    case 'battery': if (e.up) { batteryAt = T; G.host.sfx('battery_up', .8); } break;
    case 'dead': if (G.run && !G.run.over) later(40, () => G.host.sfx('battery_down')); break;
    case 'runover': if (G.vod?.kind === 'dead') { later(26, () => press(6, false)); later(30, () => G.host.sfx('over')); } break;
  }
}
// 새 판이 시작될 때 화면에 남은 것을 지운다
function reset() { stamps = []; due = []; notes = []; ghost = bossGhost = 1; bossOf = mission = shout = move = null; seen = G.viewers || 1; hurtAt = popAt = titleAt = batteryAt = -999; }
function install(game) {
  G = game;
  for (const path of [...Object.keys(SHEET), 'ui/hud_hp', 'ui/bar_hp', 'ui/bar_ten', 'ui/hud_boss', 'ui/bar_boss', 'ui/hud_title', 'ui/hud_count', 'ui/hud_slot', 'ui/key', 'ui/mini_bar', 'ui/ribbon', 'ui/stamp', 'job/bubble', 'job/skull', 'fx/crowd', 'vod/face', 'icon/curse']) pic(path);
}
window.SHOW_HUD = { install, under, over, foe, tag, shot, screen, tick, event, reset, owns: f => !!FOE[f.brain] };
})();
