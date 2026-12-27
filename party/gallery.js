/* 관람석 마루. 무대 아래에서 추랑이들이 뛰어다니는 곳이다. 라그 화면과 시청자 화면이 같은 규칙으로 움직이고 같은 그림을 그린다.
   자리는 640x410 격자다. 0~360은 방송 화면, 360~410이 마루. 시간은 틱(60틱=1초).
   놀이의 승패와 누가 넘어지는지는 라그 화면(play.js, host.js)만 정한다. 여기에는 '넘어지면 어떻게 움직이는가'만 있다. */
(function () {
'use strict';
const D = window.PARTY_DATA, N = D.N, S = N.strip, T = D.TEXT, B = window.PARTY_BODY, PAINT = window.PARTY_PAINT, { clamp } = B;
const W = 640, TOP = 360, HIGH = 410, FLOOR = 405, SIZE = .72, HEAD = 34, LEFT = 28, RIGHT = W - LEFT, SEAT = W / 12;
const ROOM = { width: W, plats: [], floor: FLOOR, pace: S.pace, leap: S.leap, pad: 15 };
const BOX = { half: 17, high: 24, from: 54, to: W - 54 };          // 대기실의 빈 택배 상자. 양쪽 끝에 쿠션이 있다
const clock = () => performance.now() * .06;

// ---------- 마루에 남는 것 ----------
const pads = [-99, -99];               // 왼쪽, 오른쪽 쿠션이 마지막으로 눌린 때
let marks = [], drops = [], jolted = { seat: -1, at: -99 };            // 바닥에 남은 글과 상자, 위에서 떨어지는 반송품, 덜컥한 등받이
const jolt = x => { jolted = { seat: clamp(Math.floor(x / SEAT), 0, 11), at: clock() }; };
const squash = side => { pads[side < 0 ? 0 : 1] = clock(); };
const mark = (kind, x, life, more) => { marks.push({ kind, x, t: 0, life, ...more }); if (marks.length > 14) marks.shift(); };
const FALL = 26;
// 반송품이 무대에서 이 사람에게 떨어진다. up이면 거꾸로 이 사람이 무대로 던져 올린다(누른 순간 제 화면에서만 보인다)
function drop(gift, x, p, up) { drops.push({ gift, x: clamp(+x || 0, 20, W - 20), p, up: !!up, from: p.b.x, t: 0 }); if (drops.length > 6) drops.shift(); }
function tick() { for (const o of marks) o.t++; for (const o of drops) o.t++; marks = marks.filter(o => o.t < o.life); drops = drops.filter(o => o.t < FALL); }
const clear = () => { marks = []; drops = []; };

// ---------- 몸 ----------
const puppet = x => ({ b: Object.assign(B.born(clamp(x, LEFT, RIGHT), FLOOR), { ground: true, press: 0, fling: 0, side: 1 }), off: { x: 0, y: 0 }, lx: x, ly: FLOOR, keys: 0, emote: 0, emoteAt: 0, act: null, deco: null, ep: 0, seen: 0, hide: false, big: 0 });
// 자리를 옮기되 보이는 그림은 미끄러지듯 따라오게 한다
function shift(p, x, y) { const b = p.b; p.off = { x: clamp(b.x + p.off.x - x, -110, 110), y: clamp(b.y + p.off.y - y, -50, 50) }; b.x = x; b.y = y; }
const wall = b => (b.x <= LEFT && b.vx < 0 ? -1 : b.x >= RIGHT && b.vx > 0 ? 1 : 0);
const rebound = (b, k) => { const side = wall(b); if (side) { b.vx *= -k; squash(side); } return side; };
const glide = (b, k) => { if (b.ground) b.vx *= k; B.fall(b, ROOM, false); };
const rolling = t => 20 + Math.floor(t / 4) % 4;
function press(b, side) { b.press = S.press; b.side = side; b.vx = 0; b.fling = 0; squash(side); return 'press'; }

/* 몸짓. n 길이, move(몸, t, a, 인형) 한 틱의 움직임, cell(t, a, 몸) 그림 칸, hide(t) 몸을 감춤, under/over(그릴 곳, x, y, t, a) 앞뒤에 붙는 그림.
   soft면 하던 대로 움직일 수 있고, loose틱이 지나면 점프로 바로 일어난다. a: {dir 방향, v 세기, x 시작한 자리}.
   어느 화면에서나 똑같이 흘러가야 하므로 난수와 시계를 쓰지 않는다 */
const knocked = {
  n: 64, loose: 12,
  start(p, b, a) { b.vx = a.dir * (a.v || S.push); b.vy = -3.4; b.ground = false; b.dir = -a.dir; },
  move(b) { glide(b, .945); rebound(b, .7); },
  cell: (t, a, b) => t < 4 ? 29 : t < 44 && Math.abs(b.vx) > .9 ? rolling(t) : t < 56 ? 31 : 38,
};
const ACT = {
  cheer: { n: 92, soft: true, cell: t => B.emote(2, t) }, wave: { n: 92, soft: true, cell: t => B.emote(1, t) }, puzzled: { n: 84, soft: true, cell: () => 39 }, head: { n: 12, soft: true, cell: t => t < 6 ? 18 : 0 },
  stand: { n: 26, move: b => glide(b, .5), cell: t => t < 10 ? 38 : 0 },
  // 무대에서 떨어졌다
  fall: { n: 96, start(p, b) { b.y = TOP - 14; b.vy = 2; b.ground = false; p.off.y = 0; }, move: b => glide(b, .8), cell: (t, a, b) => !b.ground ? 19 : t < 22 ? 30 : t < 82 ? 31 : 38 },
  // Z. 어깨로 파고든다. 쿠션에 박으면 그대로 튕겨 나온다
  shove: { n: 17, start(p, b, a) { b.dir = a.dir; }, move(b, t, a, p) { b.vx = t < 13 ? a.dir * S.dash : b.vx * .84; B.fall(b, ROOM, false); const side = wall(b); if (side) { p.act = null; return press(b, side); } }, cell: t => t < 3 ? 25 : t < 14 ? 27 : 37 },
  tumble: knocked,
  // 라그가 마우스로 들고 있다. 자리는 라그 화면이 정한다
  held: { n: 420, move(b) { b.vx = b.vy = 0; b.ground = false; }, cell: t => 29 + Math.floor(t / 7) % 2 },
  tossed: { ...knocked, n: 84, start(p, b, a) { b.vx = a.dir * a.v; b.vy = -3; b.ground = false; b.dir = -a.dir; }, move(b) { glide(b, .955); rebound(b, .75); }, cell: (t, a, b) => !b.ground || t < 60 && Math.abs(b.vx) > .9 ? rolling(t) : t < 74 ? 31 : 38 },
  // 같이 시킨 분들. 뛰던 기세 그대로 배로 마루를 닦는다
  trip: { n: 72, start(p, b, a) { b.vx = a.dir * Math.max(4.6, a.v); b.dir = a.dir; b.vy = -2.2; b.ground = false; }, move(b) { glide(b, .955); rebound(b, .6); }, cell: (t, a, b) => t < 5 ? 29 : t < 46 ? 28 : t < 62 ? 31 : 38 },
  // 층간 소음. 엉덩방아
  thud: { n: 42, loose: 16, start(p, b) { b.vy = -3; b.vx *= .4; b.ground = false; }, move: b => glide(b, .8), cell: (t, a, b) => !b.ground ? 30 : t < 32 ? 15 : 38 },
  // 방석째 납작
  squash: { n: 62, start(p, b) { b.vx = 0; }, move: b => glide(b, .4), cell: t => t < 46 ? 31 : 38 },

  // ---------- 반송품을 받은 주인 ----------
  gloved: { ...knocked, start(p, b, a) { knocked.start(p, b, a); p.deco = { n: 'glove', t: 0, life: 460 }; } },
  fed: { n: 24, start(p, b) { b.vx *= .3; p.deco = { n: 'egg', t: 0, life: 460, x: b.x - b.dir * 60 }; }, move: b => glide(b, .7), cell: t => t < 12 ? 29 : 38 },
  rolled: {
    n: 152, start(p, b, a) { b.vx = a.dir * 7.4; b.vy = -2; b.ground = false; b.dir = a.dir; a.turn = 0; },
    move(b, t, a) { glide(b, t < 104 ? .988 : .8); rebound(b, .85); a.turn += b.vx * .055; }, hide: t => t < 104, cell: t => t < 134 ? 31 : 38,
    over(c, x, y, t, a) {
      if (t < 104) PAINT.stamp(c, 'big', 21 + Math.floor(t / 6) % 2, x, y - 16, { k: .64, rot: a.turn });
      else { const k = Math.min(1, (t - 104) / 32); PAINT.txt(c, '요', x + (1 - k * (2 - k)) * (x > W / 2 ? -170 : 170) + (x > W / 2 ? -26 : 26), y - 2, 13); }      // 문장 끝의 '요'만 늦게 도착한다
    },
  },
  // 앞으로 달리며 뒤로 퇴장한다
  dragged: {
    n: 240, start(p, b, a) { b.dir = -a.dir; a.hit = 0; },
    move(b, t, a, p) {
      const k = t - a.hit;
      if (!a.hit) { b.dir = -a.dir; b.vx += (a.dir * 6.8 - b.vx) * .22; B.fall(b, ROOM, false); if (wall(b) === a.dir) { a.hit = t || 1; b.vx = 0; squash(a.dir); } return; }
      if (k < 9) { squash(a.dir); return; }
      if (k === 9) { b.vx = -a.dir * 6; b.vy = -3; b.ground = false; }
      glide(b, .93);
      if (k > 72) p.act = null;
    },
    cell: (t, a, b) => { const k = t - a.hit; return !a.hit ? 8 + Math.floor(t / 3) % 6 : k < 9 ? 29 : k < 44 && Math.abs(b.vx) > .9 ? rolling(k) : k < 62 ? 31 : 38; },
    props: (t, a) => (a.hit ? [] : [['stick', 3, -372, -34, 0, 1, 1]]),
  },
  // 납작 엎어진다. 일어나 뛰어가도 그 자리에는 '부재'가 남는다
  stamped: {
    n: 122, start(p, b) { b.vx = 0; mark('text', b.x, 1500, { text: '부재' }); }, move: b => glide(b, .5), cell: t => t < 104 ? 31 : 38,
    over(c, x, y, t) { if (t < 24) PAINT.stamp(c, 'big', 4, x, y + 2, { k: .56 }); else if (t < 46) PAINT.stamp(c, 'big', 5, x, y + 2 - (t - 24) * 2.6, { k: .56, alpha: 1 - (t - 24) / 22 }); },
  },
  // 앉은 채로 벽까지 갔다가 되돌아온다
  slide: {
    n: 134, start(p, b, a) { b.vx = a.dir * 9; b.dir = a.dir; mark('splash', b.x, 28); }, move(b, t) { b.vx *= t < 100 ? .99 : .9; B.fall(b, ROOM, false); rebound(b, .95); }, cell: t => t < 116 ? 14 + Math.floor(t / 10) % 2 : 38,
    under(c, x, y, t) { if (t < 116) PAINT.stamp(c, 'puddle', Math.floor(t / 8) % 3, x, FLOOR + 3, { k: .42 }); },
  },
  // 두 발이 한 덩어리로 얼었다. 꼿꼿이 선 채 사람들 사이를 지나간다
  frozen: {
    n: 150, start(p, b, a) { b.vx = a.dir * Math.max(6, a.v); b.dir = a.dir; }, move(b, t) { b.vx *= t < 118 ? .993 : .8; B.fall(b, ROOM, false); rebound(b, .95); }, cell: t => t < 118 ? 0 : 39,
    over(c, x, y, t) { if (t < 118) PAINT.stamp(c, 'box2', 6, x, y + 2, { k: .74 }); else if (t < 136) PAINT.stamp(c, 'box2', 7, x, y + 2, { k: .74, alpha: 1 - (t - 118) / 18 }); },
  },
  // 상자가 털썩 앉는다. 주인이 기어 나오면 안에 있던 분이 뚜껑을 닫는다
  boxed: {
    n: 118, start(p, b) { b.vx = 0; mark('crate', b.x, 184); }, move(b, t, a) { if (t < 56) b.vx = 0; else b.vx = t < 100 ? a.dir * 1.25 : b.vx * .7; b.dir = a.dir; B.fall(b, ROOM, false); }, hide: t => t < 56, cell: t => t < 100 ? 28 : 38,
  },
  // 주인만 수평으로 발사된다. 쿠션이 펴지면 반대편까지 마저 간다
  shot: {
    n: 300, start(p, b, a) { Object.assign(a, { walls: 0, wait: 0, side: 0, land: 0 }); mark('burst', b.x, 30); b.y = FLOOR - 13; b.vx = a.dir * 13.5; b.vy = 0; b.ground = false; b.dir = a.dir; },
    move(b, t, a, p) {
      if (a.wait > 0) { squash(a.side); if (--a.wait === 0) { b.dir = -a.side; b.vx = -a.side * (a.walls < 2 ? 13.5 : 1.4); b.vy = 0; } return; }
      if (a.walls < 2) { b.x = clamp(b.x + b.vx, LEFT, RIGHT); const side = b.x <= LEFT ? -1 : b.x >= RIGHT ? 1 : 0; if (side && side * b.vx > 0) { a.walls++; a.side = side; a.wait = 10; b.vx = 0; squash(side); } return; }
      glide(b, .8); if (b.ground && !a.land) a.land = t;
      if (a.land && t - a.land > 58) p.act = null;
    },
    cell: (t, a) => a.wait > 0 ? 29 : a.walls < 2 ? 28 : !a.land ? 30 : t - a.land < 44 ? 31 : 38,
  },
  // 빈 병 위에서 열심히 달린다. 자리는 그대로다
  mill: {
    n: 146, start(p, b) { b.vx = 0; }, move(b, t, a) { if (t < 98) { b.vx = 0; b.vy = 0; b.y = FLOOR - 9; b.ground = true; return; } if (t === 98) { b.vx = -b.dir * 3.4; b.vy = -2.6; b.ground = false; } glide(b, .85); },
    cell: (t, a, b) => t < 98 ? 8 + Math.floor(t / 2.6) % 6 : !b.ground ? 30 : t < 132 ? 31 : 38,
    under(c, x, y, t) { if (t < 98) PAINT.stamp(c, 'bottle', 1 + Math.floor(t / 3) % 4, x, FLOOR + 1, { k: .95 }); },
  },
  // 양동이 손잡이에 걸려 같은 거리를 날아간다
  flung: { ...knocked, n: 78, loose: 0, start(p, b, a) { knocked.start(p, b, { ...a, v: 11 }); }, over(c, x, y, t, a) { if (t < 34) PAINT.stamp(c, 'props2', 0, x + a.dir * 24, y - 14, { k: .58, rot: t * .3 * a.dir }); } },
  // 달리던 자세로 얼고, 사진이 먼저 넘어간다
  posed: {
    n: 172, start(p, b) { b.vx = 0; }, move: b => glide(b, .4), cell: t => t < 116 ? 11 : t < 124 ? 30 : t < 156 ? 31 : 38, rot: t => (t < 116 ? .16 : 0),
    over(c, x, y, t, a) { if (t < 26) return; const k = t < 84 ? 0 : Math.min(1, (t - 84) / 14); PAINT.stamp(c, 'props2', 22, x + a.dir * 25, FLOOR + 1, { k: .62 * Math.min(1, (t - 20) / 18), rot: k * k * 1.45 * a.dir, alpha: Math.min(1, (172 - t) / 14) }); },
  },
  // 제가 가겠습니다: 벽으로 달려가 쿠션을 누르고 난간을 넘는다
  up: {
    n: 420, start(p, b, a) { a.hit = 0; },
    move(b, t, a, p) {
      const k = t - a.hit;
      if (!a.hit) { b.dir = a.dir; b.vx += clamp(a.dir * 7.8 - b.vx, -1, 1); B.fall(b, ROOM, false); if (wall(b) === a.dir) { a.hit = t || 1; b.vx = 0; squash(a.dir); return 'lean'; } return; }
      if (k < 10) { squash(a.dir); return; }
      if (k === 10) { b.vy = -11; b.dir = -a.dir; b.ground = false; }
      b.vy += .3; b.y += b.vy; b.x -= a.dir * .9;
      if (b.y < TOP - 60) { p.act = null; p.hide = true; b.vy = 0; b.y = FLOOR; b.ground = true; return 'up'; }
    },
    cell: (t, a, b) => !a.hit ? 8 + Math.floor(t / 4) % 6 : t - a.hit < 10 ? 25 : 16,
  },
};
const hard = p => !!p.act && !ACT[p.act.n].soft;           // 지금은 제 뜻대로 움직일 수 없다
function play(p, n, o = {}) {
  const A = ACT[n], b = p.b;
  if (!A) return;
  const a = { n, t: 0, dir: o.dir < 0 || !o.dir && b.dir < 0 ? -1 : 1, v: Math.abs(+o.v || 0), x: 0 };
  if (!A.soft) {
    if (Number.isFinite(o.x)) shift(p, clamp(o.x, LEFT, RIGHT), b.y);
    p.emote = 0; p.keys = 0; p.hide = false; b.press = 0; b.fling = 0;
  }
  a.x = b.x; p.act = a; A.start?.(p, b, a);
}
// 남이 보낸 자리. 어긋난 만큼은 몇 틱에 걸쳐 맞춘다
function told(p, [x, y, vx, vy, dir, ground, keys, emote, fling, pressed], t) {
  const b = p.b;
  shift(p, clamp(+x || 0, LEFT, RIGHT), clamp(+y || 0, FLOOR - 90, FLOOR));
  Object.assign(b, { vx: clamp(+vx || 0, -14, 14), vy: clamp(+vy || 0, -9, 9), dir: dir < 0 ? -1 : 1, ground: !!ground, fling: clamp(fling | 0, 0, S.coast), press: clamp(pressed | 0, 0, S.press) });
  if (b.press) { b.side = b.x < W / 2 ? -1 : 1; squash(b.side); }
  p.keys = keys & 3; p.seen = t; p.hide = false;
  emote = emote > 0 && emote < 5 ? emote : 0;
  if (emote !== p.emote) { p.emote = emote; p.emoteAt = t; }
}
/* 한 틱. k는 내 추랑이의 단추(남의 것은 보내온 단추로 걷는다).
   돌려주는 소식: press 쿠션을 눌렀다, spring 튕겨 나갔다, lean 소환을 앞두고 벽에 기댔다, up 난간을 넘었다, free 구르다 뛰어 일어났다 */
function step(p, t, k) {
  const b = p.b;
  let news = '';
  p.lx = b.x + p.off.x; p.ly = b.y + p.off.y;
  if (!k) { if (t - p.seen > 45) p.keys = 0; k = { left: p.keys & 1, right: p.keys & 2, jump: false }; }
  p.off.x *= .82; p.off.y *= .82;
  if (p.deco) { const d = p.deco; if (++d.t >= d.life) p.deco = null; else if (d.n === 'egg') d.x += clamp((b.x - b.dir * 30 - d.x) * .09, -5.2, 5.2); }
  let a = p.act, A = a && ACT[a.n];
  if (A && !A.soft && A.loose && a.t > A.loose && k.jump) { p.act = a = A = null; b.ground = true; news = 'free'; }
  if (A && !A.soft) { news = A.move(b, a.t, a, p) || ''; a.t++; if (p.act === a && a.t >= A.n) p.act = null; b.roll = 0; return news; }
  if (b.press > 0) {
    B.fall(b, ROOM, false);
    if (--b.press === 0) { b.dir = -b.side; b.vx = -b.side * S.fling; b.fling = S.coast; news = 'spring'; }
  } else {
    const v = b.vx; B.walk(b, k, ROOM);
    const side = b.x <= LEFT ? -1 : b.x >= RIGHT ? 1 : 0;
    if (side && v * side > 2.4) news = press(b, side);
  }
  const still = Math.abs(b.vx) < .5 && b.ground && !b.press;
  if (!still && p.emote > 2) p.emote = 0;
  if (p.emote && t - p.emoteAt > B.lasts(p.emote)) p.emote = 0;
  if (A && ++a.t >= A.n) p.act = null;
  return news;
}
// 이야기나 미니게임 중에는 모두 앉는다
function cellOf(p, t, seated, no) {
  const b = p.b, a = p.act, still = Math.abs(b.vx) < .5 && b.ground;
  if (a && (!ACT[a.n].soft || still)) return ACT[a.n].cell(a.t, a, b);
  if (b.press > 0) return 25;
  if (p.emote && still) return B.emote(p.emote, t - p.emoteAt);
  if (seated && still) return Math.floor((t + no * 53) / 200) % 4 === 3 ? 15 : 14;
  if (b.ground && b.fling > 0 && Math.abs(b.vx) > 6.6) return 27;
  return B.cell(b, Math.floor(t) + no * 37);
}

// ---------- 그리기 ----------
const shorten = (s, n) => [...s].length > n ? [...s].slice(0, n - 1).join('') + '…' : s;
// 반송품이 떨어지는 동안의 모습: 시트, 칸, 크기
const FLY = { palm: ['props1', 5, .8], letter: ['big', 21, .64], rake: ['stick', 4, .6], stamp: ['big', 6, .56], flood: ['big', 14, .5], frost: ['box2', 0, .8], crate: ['box2', 16, .86], bomb: ['box2', 12, .8], water: ['bottle', 5, 1.1], meal: ['props2', 13, .8], pail: ['props2', 0, .7], photo: ['props2', 20, .8] };
const BURST = [3, 7, 12, 18, 24, 30];
function drawMarks(c, front) {
  for (const o of marks) {
    const alpha = Math.min(1, (o.life - o.t) / 20);
    if (o.kind === 'text') { if (!front) { c.save(); c.globalAlpha *= alpha * .92; c.translate(o.x, FLOOR + 3); c.scale(1, .62); PAINT.txt(c, o.text, 0, 0, 17, '#ff8f86', 'center', .22); c.restore(); } }
    else if (!front) continue;
    else if (o.kind === 'splash') PAINT.stamp(c, 'water', Math.min(3, Math.floor(o.t / 7)), o.x, FLOOR + 2, { k: .8 });
    else if (o.kind === 'burst') PAINT.stamp(c, 'burst', BURST.findIndex(n => o.t < n), o.x, FLOOR + 3, { k: .52 });
    else PAINT.stamp(c, 'box2', o.t < 56 ? 17 + Math.floor(o.t / 9) % 2 : o.t < 104 ? 19 : 20, o.x, FLOOR + 1, { k: .86, alpha });
  }
}
/* v: {t, mix 틱 사이, mode, seated, list:[{no, name, side, look, p, say, wear, lid, dim}], me, hover, called, zones:[{x, label, n, w}], box, toys, yard, stage:[{no, name, side, x, y, hearts, crack, say, me}], notes, label, next} */
function draw(c, v) {
  const t = v.t, mix = v.mix ?? 1, size = c.canvas.width / W, Q = v.yard || {}, fight = v.mode === 'room' || v.mode === 'stage' || v.mode === 'watch';
  c.setTransform(size, 0, 0, size, 0, 0); c.clearRect(0, 0, W, HIGH);
  c.fillStyle = '#0d1124'; c.fillRect(0, TOP, W, HIGH - TOP);
  const row = PAINT.image('row');
  if (PAINT.ready(row)) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(row, 0, TOP, W, 50); }
  if (t - jolted.at < 16 && PAINT.ready(row)) { const w = row.naturalWidth / 12, x = jolted.seat * SEAT; c.fillRect(x, TOP, SEAT, 50); c.drawImage(row, jolted.seat * w, 0, w, row.naturalHeight, x, TOP - Math.abs(Math.sin((t - jolted.at) * .55)) * 4 * (1 - (t - jolted.at) / 16), SEAT, 50); }
  for (const [seat, text] of Q.s || []) PAINT.txt(c, shorten(text, 9), (seat + .5) * SEAT, TOP + 9, 6.4, '#ffe2a8', 'center', .3);      // 등받이에 붙은 단골 이름
  for (const z of v.zones || []) PAINT.stamp(c, 'mat', 2, z.x, FLOOR + 1, { k: (z.w || 84) / 80 });
  // 양쪽 끝의 쿠션. 리본을 배달할 쪽은 미리 움푹 들어가 있다
  for (const side of [-1, 1]) PAINT.stamp(c, 'lobby', t - pads[side < 0 ? 0 : 1] < 9 || v.box && v.box.wall === side || Q.g === 'tail' && Q.w === side ? 1 : 0, side < 0 ? 13 : W - 13, FLOOR + 2, { k: .62, dir: side });
  drawMarks(c, false);
  if (Q.m) PAINT.stamp(c, 'mat', Q.m[1] > 2 ? 3 : 2, Q.m[0], FLOOR + 1, { k: 1.1, alpha: Q.m[1] ? 1 : .5 });      // 흐릿하면 아직 라그를 따라가는 중
  if (v.box) PAINT.stamp(c, 'lobby', v.box.flag ? 3 : 2, v.box.x, FLOOR + 1, { k: .8 });
  const few = v.list.length <= 13, tags = [], says = [];
  for (const g of v.list.slice().sort((a, b) => (a.no === v.me) - (b.no === v.me) || (a.no === v.called) - (b.no === v.called) || a.no - b.no)) {
    const p = g.p;
    if (p.hide) continue;
    const x = p.lx + (p.b.x + p.off.x - p.lx) * mix, y = p.ly + (p.b.y + p.off.y - p.ly) * mix, up = v.called === g.no && Math.abs(x - W / 2) < 70 ? 1 : 0, a = p.act, A = a ? ACT[a.n] : null;
    p.big = (p.big || 0) + (up - (p.big || 0)) * .14;
    const k = SIZE * (1 + p.big * 1.5), tall = HEAD * (1 + p.big * 1.5), going = Math.abs(p.b.vx) > .5, gone = !!A?.hide?.(a.t), props = [];
    if (g.wear) props.push(g.wear === 'bucket' ? ['props2', going ? 2 : 1, 0, -4, 0, 0, 1] : ['props1', 17 + (going ? Math.floor(t / 6) % 2 : 0), 0, 0, 0, 0, 1]);
    if (A?.props) props.push(...A.props(a.t, a));
    if (p.deco?.n === 'glove') props.push(['props1', 5, -34, -66 + Math.sin(t * .22) * 5, Math.sin(t * .22) * .34, 1, .86]);
    if (p.deco?.n === 'egg') props.push(['props2', 11, 0, -86, 0, 0, .8]);
    if (g.lid) props.push(['props1', 15, 0, 16, 0, 2, 1]);
    if (p.b.ground && !gone) shade(c, x, FLOOR + .5, 13 * k / SIZE);
    A?.under?.(c, x, y, a.t, a);
    PAINT.guest(c, g.look, { x, y, cell: cellOf(p, t, v.seated, g.no), dir: p.b.dir, k, alpha: g.dim ? .45 : v.me && g.no !== v.me ? .34 : 1, rot: A?.rot ? A.rot(a.t) : 0, hide: !!g.wear || gone, props });
    A?.over?.(c, x, y, a.t, a);
    if (p.deco?.n === 'egg') { const hop = Math.abs(Math.sin(p.deco.t * .16)); PAINT.stamp(c, 'box2', hop > .25 ? 15 : 14, p.deco.x, FLOOR + (hop > .25 ? -5 - hop * 9 : 1), { k: .95, rot: hop > .25 ? p.deco.t * .12 : 0 }); }
    if (few || g.no === v.me || g.no === v.hover || g.no === v.called || g.say && t - g.say.at < 200) tags.push([g, x, Math.min(y, FLOOR) - tall - 3.5 - (g.wear || g.lid ? 8 : 0), 1 + p.big * .7]);
    if (g.say && t - g.say.at < g.say.life) says.push([g.say, x, y - tall - 12, 1 + p.big * .5]);
  }
  drawMarks(c, true);
  if (Q.r) PAINT.stamp(c, 'props1', 15, Q.r[0], Q.r[1], { k: .72, rot: Math.sin(t * .08) * .3 });                       // 아무도 안 쓴 리본
  if (Q.b) PAINT.stamp(c, 'props2', 0, Q.b[0], Q.b[1] - 14, { k: .64, rot: Q.b[2] });                                 // 굴러다니는 양동이
  for (const o of v.toys || []) PAINT.stamp(c, o.kind === 'bucket' ? 'props2' : 'props1', o.kind === 'bucket' ? 5 : 21, o.x, o.y, { k: .66, rot: o.rot });
  for (const o of drops) {
    const k = Math.min(1, (o.t + mix) / FALL), [sheet, cell, s] = FLY[o.gift] || FLY.pail, low = FLOOR - 22, high = TOP - (o.up ? 78 : 34), [from, to] = o.up ? [o.from, o.x] : [o.x, o.p.b.x];
    PAINT.stamp(c, sheet, cell, from + (to - from) * k, o.up ? low - (1 - (1 - k) * (1 - k)) * (low - high) : high + k * k * (low - high), { k: s, rot: k * 5 * (to < from ? -1 : 1) });
  }
  for (const [g, x, y, k] of tags) faint(c, v.me && g.no !== v.me, () => PAINT.tag(c, shorten(g.name, 10), fight ? '' : g.side, clamp(x, 24, W - 24), y, 6.6 * k, g.no === v.me ? '#a4dacb' : g.no === v.called ? '#ffe2a8' : '#f4ecd8'));
  for (const z of v.zones || []) if (z.n > 0 || z.label) PAINT.txt(c, z.label + (z.n > 0 ? (z.label ? '  ' : '') + z.n + '명' : ''), z.x, TOP + 10, 8, z.n > 0 ? '#ffe2a8' : '#aeb9d6', 'center');
  for (const g of v.stage || []) {
    if (g.x == null) continue;
    const y = Math.max(16, g.y - 53);
    c.save(); if (!g.me) c.globalAlpha = .5;
    PAINT.tag(c, shorten(g.name, 10), g.side, clamp(g.x, 26, W - 26), y, 7.4, g.me ? '#a4dacb' : '#f4ecd8');
    if (g.hearts < N.hearts || t - g.crack < 60 || g.me) PAINT.hearts(c, g.hearts, clamp(g.x, 26, W - 26), y - 11, .52, t - g.crack < 40);
    c.restore();
    if (g.say && t - g.say.at < g.say.life) says.push([g.say, g.x, y - (g.hearts < N.hearts || g.me ? 17 : 9), 1]);
  }
  for (const [s, x, y, k] of says) PAINT.bubble(c, s.text, clamp(x, 8, W - 8), y, { size: (v.mode === 'mini' ? 6.8 : 7.8) * k, w: 118 * k, alpha: Math.min(1, (t - s.at) / 5, (s.at + s.life - t) / 14) });
  if (v.label) PAINT.txt(c, v.label, W / 2, TOP + 11, 8.6, '#ffe2a8', 'center');
  // 알림. 싸우는 동안은 왼쪽 위, 고르는 동안은 관람석 위
  const small = v.mode === 'mini';                                              // 미니게임에서는 놀이판을 가리지 않게 마지막 하나만 관람석에 적는다
  (v.notes || []).slice(small ? -1 : -3).forEach((o, i, all) => {
    const a = Math.min(1, (t - o.at) / 6, (o.at + o.life - t) / 20);
    if (a <= 0) return;
    c.save(); c.globalAlpha = a;
    if (fight) PAINT.txt(c, o.text, 10, 104 + i * 12.5, 8.4, o.color || '#f4ecd8');
    else PAINT.txt(c, o.text, W / 2, small ? TOP + 11 : TOP - 5 - (all.length - 1 - i) * 12, 8.8, o.color || '#f4ecd8', 'center');
    c.restore();
  });
}
// 시청자 화면에서는 나 말고 다른 추랑이를 흐리게 둔다
function faint(c, yes, run) { if (!yes) { run(); return; } c.save(); c.globalAlpha = .45; run(); c.restore(); }
function shade(c, x, y, r) { c.fillStyle = 'rgba(10,6,14,.42)'; c.beginPath(); c.ellipse(x, y, r, 2.4, 0, 0, Math.PI * 2); c.fill(); }
// 누른 자리에 있는 추랑이
function at(list, x, y) {
  let best = null, near = 20;
  for (const g of list) { const d = Math.abs(g.p.b.x - x); if (!g.p.hide && d < near && y > g.p.b.y - HEAD * (1 + (g.p.big || 0) * 1.5) - 12 && y < HIGH) { near = d; best = g; } }
  return best;
}
window.PARTY_GALLERY = { FLY, squash, jolt, W, TOP, HIGH, FLOOR, LEFT, RIGHT, SEAT, FALL, ROOM, BOX, HEAD, ACT, clock, puppet, shift, play, hard, told, step, drop, tick, clear, draw, at, shorten };
})();
