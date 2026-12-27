/* 관람석. 무대 아래 앞줄을 그리고, 이름표·하트·말풍선·알림을 화면 맨 위에 얹는다. 라그 화면과 시청자 화면이 함께 쓴다.
   자리는 640x410 격자다. 0~360은 방송 화면, 360~410이 관람석. 시간은 틱(60틱=1초). */
(function () {
'use strict';
const D = window.PARTY_DATA, N = D.N, T = D.TEXT, B = window.PARTY_BODY, PAINT = window.PARTY_PAINT, { clamp } = B;
const W = 640, TOP = 360, HIGH = 410, FLOOR = 405, SIZE = .72, HEAD = 34;
const ROOM = { width: W, plats: [], floor: FLOOR, pace: .85, leap: .56 };
const BOX = { half: 17, high: 24, from: 58, to: 582 };          // 대기실의 빈 택배 상자. 양쪽 끝에 쿠션이 있다
const clock = () => performance.now() * .06;

// ---------- 앞줄의 추랑이 한 마리 ----------
// 잠깐 하고 마는 몸짓: 길이, 칸
const ACT = {
  fall: [92, t => t < 5 ? 29 : t < 10 ? 30 : t < 78 ? 31 : 38], cheer: [92, t => B.emote(2, t)], wave: [92, t => B.emote(1, t)], puzzled: [84, () => 39],
  shove: [20, t => t < 5 ? 24 : t < 13 ? 27 : 37], head: [12, t => t < 6 ? 18 : 0], hurt: [18, t => t < 9 ? 29 : 30], stand: [26, t => t < 10 ? 38 : 0],
};
const puppet = x => ({ b: B.born(clamp(x, 14, W - 14), FLOOR), off: { x: 0, y: 0 }, keys: 0, emote: 0, emoteAt: 0, act: '', actAt: 0, seen: 0, moved: 0 });
const play = (p, act, t) => { p.act = act; p.actAt = t; p.emote = 0; };
const busy = (p, t) => !!p.act && t - p.actAt < ACT[p.act][0];
// 남이 보낸 자리. 어긋난 만큼은 몇 틱에 걸쳐 맞춘다
function told(p, [x, y, vx, vy, dir, ground, keys, emote], t) {
  const b = p.b;
  x = clamp(+x || 0, 14, W - 14); y = clamp(+y || 0, FLOOR - 70, FLOOR);
  p.off = { x: clamp(b.x + p.off.x - x, -90, 90), y: clamp(b.y + p.off.y - y, -50, 50) };
  Object.assign(b, { x, y, vx: clamp(+vx || 0, -5, 5), vy: clamp(+vy || 0, -9, 8), dir: dir < 0 ? -1 : 1, ground: !!ground });
  p.keys = keys & 3; p.seen = t;
  emote = emote > 0 && emote < 5 ? emote : 0;
  if (emote !== p.emote) { p.emote = emote; p.emoteAt = t; }
}
function step(p, t) {
  if (t - p.seen > 45) p.keys = 0;
  B.walk(p.b, { left: p.keys & 1, right: p.keys & 2 }, ROOM);
  settle(p, t);
}
function settle(p, t) {
  const b = p.b;
  p.off.x *= .82; p.off.y *= .82;
  if (Math.abs(b.vx) > .5 || !b.ground) { p.moved = t; p.emote = p.emote === 3 || p.emote === 4 ? 0 : p.emote; }
  if (p.emote && t - p.emoteAt > B.lasts(p.emote)) p.emote = 0;
  if (p.act && !busy(p, t)) p.act = '';
}
// 이야기나 미니게임 중에는 모두 앉는다
function cellOf(p, t, seated, no) {
  if (busy(p, t)) return ACT[p.act][1](t - p.actAt);
  if (p.emote) return B.emote(p.emote, t - p.emoteAt);
  if (seated && p.b.ground) return Math.floor((t + no * 53) / 200) % 4 === 3 ? 15 : 14;
  return B.cell(p.b, Math.floor(t) + no * 37);
}

// ---------- 그리기 ----------
const shorten = (s, n) => [...s].length > n ? [...s].slice(0, n - 1).join('') + '…' : s;
/* v: {t, mode, seated, list:[{no, name, side, look, p, say, wear, note}], me, hover, called, zones:[{x, label, n, w}], box, toys, stage:[{no, name, side, x, y, hearts, crack, say, me}], notes, label, hot} */
function draw(c, v) {
  const t = v.t, size = c.canvas.width / W;
  c.setTransform(size, 0, 0, size, 0, 0); c.clearRect(0, 0, W, HIGH);
  c.fillStyle = '#0d1124'; c.fillRect(0, TOP, W, HIGH - TOP);
  const row = PAINT.image('row');
  if (PAINT.ready(row)) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(row, 0, TOP, W, 50); }
  for (const z of v.zones || []) PAINT.stamp(c, 'mat', 2, z.x, FLOOR + 1, { k: (z.w || 84) / 80 });
  if (v.box) {
    PAINT.stamp(c, 'lobby', v.box.wall < 0 ? 1 : 0, 26, FLOOR + 2, { k: .56, dir: -1 }); PAINT.stamp(c, 'lobby', v.box.wall > 0 ? 1 : 0, W - 26, FLOOR + 2, { k: .56 });
    PAINT.stamp(c, 'lobby', v.box.flag ? 3 : 2, v.box.x, FLOOR + 1, { k: .8 });
  }
  const few = v.list.length <= 13, tags = [], says = [];
  for (const g of v.list.slice().sort((a, b) => (a.no === v.me) - (b.no === v.me) || (a.no === v.called) - (b.no === v.called) || a.no - b.no)) {
    const p = g.p, x = p.b.x + p.off.x, y = p.b.y + p.off.y, up = v.called === g.no && Math.abs(x - W / 2) < 70 ? 1 : 0;
    p.big = (p.big || 0) + (up - (p.big || 0)) * .14;
    const k = SIZE * (1 + p.big * 1.5), tall = HEAD * (1 + p.big * 1.5), going = Math.abs(p.b.vx) > .5, props = g.wear ? [g.wear === 'bucket' ? ['props2', going ? 2 : 1, 0, -4, 0, 0, 1] : ['props1', 17 + (going ? Math.floor(t / 6) % 2 : 0), 0, 0, 0, 0, 1]] : [];
    if (p.b.ground) shade(c, x, FLOOR + .5, 13 * k / SIZE);
    PAINT.guest(c, g.look, { x, y, cell: cellOf(p, t, v.seated, g.no), dir: p.b.dir, k, alpha: g.dim ? .45 : 1, hide: !!g.wear, props });
    const show = few || g.no === v.me || g.no === v.hover || g.no === v.called || g.say && t - g.say.at < 200;
    if (show) tags.push([g, x, Math.min(y, FLOOR) - tall - 3.5 - (g.wear ? 7 : 0), 1 + p.big * .7]);
    if (g.say && t - g.say.at < g.say.life) says.push([g.say, x, y - tall - 12, 1 + p.big * .5]);
  }
  for (const o of v.toys || []) PAINT.stamp(c, o.kind === 'bucket' ? 'props2' : 'props1', o.kind === 'bucket' ? 5 : 21, o.x, o.y, { k: .66, rot: o.rot });
  for (const [g, x, y, k] of tags) PAINT.tag(c, shorten(g.name, 10), v.mode === 'stage' || v.mode === 'watch' ? '' : g.side, clamp(x, 24, W - 24), y, 6.6 * k, g.no === v.me ? '#a4dacb' : g.no === v.called ? '#ffe2a8' : '#f4ecd8');
  for (const z of v.zones || []) if (z.n > 0 || z.label) PAINT.txt(c, z.label + (z.n > 0 ? (z.label ? '  ' : '') + z.n + '명' : ''), z.x, TOP + 10, 8, z.n > 0 ? '#ffe2a8' : '#aeb9d6', 'center');
  for (const g of v.stage || []) {
    if (g.x == null) continue;
    const y = Math.max(16, g.y - 53);
    PAINT.tag(c, shorten(g.name, 10), g.side, clamp(g.x, 26, W - 26), y, 7.4, g.me ? '#a4dacb' : '#f4ecd8');
    if (g.hearts < N.hearts || t - g.crack < 60 || g.me) PAINT.hearts(c, g.hearts, clamp(g.x, 26, W - 26), y - 11, .52, t - g.crack < 40);
    if (g.say && t - g.say.at < g.say.life) says.push([g.say, g.x, y - (g.hearts < N.hearts || g.me ? 17 : 9), 1]);
  }
  for (const [s, x, y, k] of says) PAINT.bubble(c, s.text, clamp(x, 8, W - 8), y, { size: 7.8 * k, w: 118 * k, alpha: Math.min(1, (t - s.at) / 5, (s.at + s.life - t) / 14) });
  if (v.label) PAINT.txt(c, v.label, W / 2, TOP + 11, 8.6, '#ffe2a8', 'center');
  // 알림. 싸우는 동안은 왼쪽 위, 고르는 동안은 관람석 위
  (v.notes || []).slice(-3).forEach((o, i, all) => {
    const a = Math.min(1, (t - o.at) / 6, (o.at + o.life - t) / 20);
    if (a <= 0) return;
    c.save(); c.globalAlpha = a;
    if (v.mode === 'stage' || v.mode === 'watch') PAINT.txt(c, o.text, 10, 104 + i * 12.5, 8.4, o.color || '#f4ecd8');
    else PAINT.txt(c, o.text, W / 2, TOP - 5 - (all.length - 1 - i) * 12, 8.8, o.color || '#f4ecd8', 'center');
    c.restore();
  });
}
function shade(c, x, y, r) { c.fillStyle = 'rgba(10,6,14,.42)'; c.beginPath(); c.ellipse(x, y, r, 2.4, 0, 0, Math.PI * 2); c.fill(); }
// 누른 자리에 있는 추랑이
function at(list, x, y) {
  let best = null, near = 20;
  for (const g of list) { const d = Math.abs(g.p.b.x - x); if (d < near && y > g.p.b.y - HEAD * (1 + (g.p.big || 0) * 1.5) - 12 && y < HIGH) { near = d; best = g; } }
  return best;
}

// ---------- 앞줄에서 노는 것. 라그 화면에서만 계산하고 시청자에게는 자리만 알려 준다 ----------
function yard(on) {
  let toys = [], box = null;
  const reset = () => { box = { x: W / 2, vx: 0, wall: 0, flag: 0, rest: 0 }; };
  // 무대에서 넘어온 빈 상자와 빈 양동이. 머리에 닿으면 튀고, 떨어지면 가까운 사람이 거꾸로 쓴다
  function toss(kind, x, vx) { if (toys.length < 4) toys.push({ kind, x: clamp(x, 24, W - 24), y: TOP - 26, vx: clamp(vx || 0, -2, 2), vy: -2.4, rot: 0, hits: 0 }); }
  function tick(list, playing) {
    for (const o of toys) {
      o.vy += .13; o.x += o.vx; o.y += o.vy; o.rot += o.vx * .06 + .015;
      if (o.x < 16 || o.x > W - 16) { o.vx *= -1; o.x = clamp(o.x, 16, W - 16); }
      if (o.vy <= 0) continue;
      const g = playing && list.find(g => !g.wear && !busy(g.p, on.t()) && Math.abs(g.p.b.x - o.x) < 23 && Math.abs(o.y - (g.p.b.y - HEAD + 4)) < 9);
      if (g) {
        const lift = g.p.b.ground ? 0 : .7, side = Math.sign(o.x - g.p.b.x + (Math.random() - .5) * 14) || 1;
        o.vy = -3.1 - lift; o.vx = side * (.5 + Math.random() * 1.5); o.y = g.p.b.y - HEAD; o.hits++; on.head(g, o.hits);
      } else if (o.y > FLOOR - 6) {
        o.gone = true;
        const near = list.filter(g => !g.wear).sort((a, b) => Math.abs(a.p.b.x - o.x) - Math.abs(b.p.b.x - o.x))[0];
        if (near && Math.abs(near.p.b.x - o.x) < 70) on.wear(near, o.kind);
      }
    }
    toys = toys.filter(o => !o.gone);
    if (!box) return;
    if (box.rest > 0) { if (--box.rest === 0) reset(); return; }
    box.x += box.vx; box.vx *= .9;
    if (box.x < BOX.from || box.x > BOX.to) { box.x = clamp(box.x, BOX.from, BOX.to); box.wall = box.x < W / 2 ? -1 : 1; box.flag = 1; box.vx = 0; box.rest = 210; on.flag(box.wall); }
  }
  // Z. 앞에 상자가 있으면 밀고, 옆 사람이 있으면 어깨로 민다
  function shove(g, list) {
    const b = g.p.b;
    if (box && !box.rest && (box.x - b.x) * b.dir > 0 && Math.abs(box.x - b.x) < BOX.half + 26 && b.y > FLOOR - BOX.high) { box.vx = clamp(box.vx + b.dir * 2.5, -7, 7); return 'box'; }
    const o = list.find(o => o !== g && (o.p.b.x - b.x) * b.dir > 0 && Math.abs(o.p.b.x - b.x) < 34 && Math.abs(o.p.b.y - b.y) < 24);
    if (o) { on.push(o, b.dir); return 'push'; }
    return '';
  }
  return { toss, tick, shove, open(yes) { if (yes && !box) reset(); else if (!yes) box = null; }, clear() { toys = []; }, get box() { return box; }, get toys() { return toys; } };
}
window.PARTY_GALLERY = { W, TOP, HIGH, FLOOR, ROOM, BOX, HEAD, ACT, clock, puppet, play, busy, told, step, settle, cellOf, draw, at, yard, shorten };
})();
