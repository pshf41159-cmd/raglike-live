/* 마지막 보스의 화면. 뒤에서부터 배경 → 손님 → 난간 → 몸 → 얼굴 → 먼 손 → 무대 바닥 → 바닥의 물건 → 가까운 손, 그 앞에 라그.
   그림은 assets/last의 시트이고 여기서는 칸을 골라 제자리에 놓기만 한다. 다른 보스에게 빌린 물건은 각 장의 시트에서 그린다. */
(function () {
'use strict';
const E = window.ENGINE, H = window.WILDS_HUNT_VIEW, V = window.CHAPTER_VIEW, A = window.LAST_ART;
const W = 640, F = 312, IVORY = '#F8FAFC';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
const pic = name => E.loadImage(ASSET_BASE_URL + 'last/' + name + '.webp');
const ready = i => i && i.complete && i.naturalWidth > 0;

const SHEETS = ['bg1', 'stage', 'body', 'face', 'hand_r', 'hand_b', 'hand2_r', 'hand2_b', 'arms', 'guest', 'fx', 'tool', 'face2', 'bg2', 'bg3', 'bg4', 'bg5'];
let loaded = false, warmed = 0;
function load() {
  if (loaded) return;
  loaded = true;
  for (const name of SHEETS) pic(name).decode?.().catch(() => {});      // 처음 나오는 순간에 멈칫하지 않도록 미리 풀어 둔다
  for (const art of ['clock', 'sea', 'bath', 'air', 'photo']) V.load(art);
  window.CUT.load('last');
}

// 큰 그림은 처음 그릴 때 그래픽 카드로 옮기느라 한 박자 걸린다. 장면이 시작될 때 한 장씩 보이지 않을 만큼 흐리게 그려 둔다
function warm(c) {
  const image = SHEETS[warmed] && pic(SHEETS[warmed]);
  if (!ready(image)) return;
  c.save(); c.globalAlpha = .004; c.drawImage(image, 0, 0, 2, 2, 0, 0, 2, 2); c.restore();
  warmed++;
}

// 시트의 한 칸을 기준점(ax, ay)이 (x, y)에 오도록 놓는다
function put(c, name, index, [w, h, cols], ax, ay, x, y, s, { dir = 1, alpha = 1, turn = 0 } = {}) {
  const image = pic(name);
  if (!ready(image) || alpha <= 0) return;
  c.save();
  c.globalAlpha *= alpha; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  c.translate(x, y); if (turn) c.rotate(turn); if (dir < 0) c.scale(-1, 1);
  c.drawImage(image, index % cols * w, Math.floor(index / cols) * h, w, h, -ax * s, -ay * s, w * s, h * s);
  c.restore();
}
const TOOL = [256, 256, 6], FX = [384, 384, 6], FACE = [760, 480, 5], BODY = [960, 480, 4], GUEST = [200, 200, 6];
const tool = (c, i, x, y, k, opt = {}) => put(c, 'tool', i, TOOL, 128, opt.center ? 128 : 236, x, y, k, opt);

// ---------- 뒤쪽 ----------
const SEAT = [[4, 206], [27, 203], [47, 200], [596, 200], [616, 203], [639, 206]];
function hall(c, m) {
  const back = m.back, k = clamp((m.t - back.at) / 44, 0, 1);
  const draw = (n, alpha) => { const i = pic('bg' + n); if (ready(i)) { c.save(); c.globalAlpha *= alpha; c.imageSmoothingEnabled = true; c.drawImage(i, -16, -6, 672, 372); c.restore(); } };
  if (k < 1) draw(back.was, 1);
  draw(back.n, k);
  // 양옆의 손님 여섯. 손뼉은 저마다 조금씩 어긋난다
  const row = m.guests.until > m.t ? m.guests.row : 0;
  SEAT.forEach(([x, y], i) => {
    const beat = (m.t + i * 5) >> 3 & 1, n = row === 1 ? beat : row, out = row === 3 ? Math.max(0, m.t - (m.guests.until - 900) - i * 9) : 0;
    put(c, 'guest', n * 6 + i, GUEST, 100, 176, x + (i < 3 ? -1 : 1) * out * .5, y - (row === 1 && beat ? 2 : 0), .27, { alpha: 1 - out / 90 });
  });
  // 손님 앞의 난간
  const i = pic('bg' + (k < .5 ? back.was : back.n));
  if (ready(i)) for (const sx of [0, 1204]) c.drawImage(i, sx, 404, 140, 66, -16 + sx / 2, 196, 70, 33);
}
let gaze = 320, side = -1, turned = -99;     // 라그가 있는 쪽으로 고개를 돌린다. 한가운데를 오갈 때 고개가 떨리지 않게 조금 지나쳐야 돌린다
function giant(c, m, p) {
  if (m.away || m.gone) return;
  const dy = (m.drop || 0) + (m.shut || 0) * 190, cracked = m.act >= 2;
  // 눈이 먼저 라그를 따라가고 몸은 한참 뒤에 기운다
  gaze += clamp((p.x - gaze) * .16, -14, 14);
  const lean = m.body.until > m.t ? m.body.cell : [[0, 1], [0, 1], [7, 8], [9, 10]][m.act][m.t >> 5 & 1];
  put(c, 'body', lean, BODY, 480, 70, 320, 188 + dy, .5);
  const own = m.face.until > m.t, sheet = own ? m.face.sheet : 'face', d = gaze - 320;
  if (m.t < turned) turned = -99;                                      // 새 판이 시작되면 시계가 0부터 다시 간다
  if (d * side < -36) { side = -side; turned = m.t; }
  const n = own ? m.face.cell : (m.t - turned < 7 ? 0 : side < 0 ? 1 : 2) + (cracked ? 16 : 0);      // 돌리는 사이에 정면이 잠깐 지나간다
  put(c, sheet, n, FACE, 380, 0, 320, dy + Math.sin(m.t * .045) * 1.4, .5);
  // 투구의 부적과 별 다섯
  const s = m.stars;
  if (!s) return;
  if (s.tag) tool(c, 0, 320, 118 + Math.sin(m.t * .08) * 1.5, .26);
  for (let i = 0; i < 5; i++) {
    const on = i < s.n, pop = on && i >= s.n - 2 ? 1 + .5 * (1 - ease((m.t - s.at) / 12)) : 1;
    tool(c, on ? 3 : 2, 320 + (i - 2) * 31, 40 + Math.abs(i - 2) * 6, .125 * pop, { center: true });
  }
}
function hand(c, m, h, b) {
  const s = A.SHEET[h.sheet], blue = h.side === 1, [ax, ay] = A.anchor(h.sheet, h.cell, blue), dy = h.z === 'far' ? (m.shut || 0) * 60 : 0;
  c.save();
  if (m.aimed === h && b?.flash > 5 && !m.scene) c.filter = 'brightness(1.2)';
  put(c, h.sheet === 'arms' ? 'arms' : h.sheet + (blue ? '_b' : '_r'), h.cell, s, ax, ay, h.x + (h.shake ? (m.t % 4 < 2 ? h.shake : -h.shake) : 0), h.y + dy, .5 * h.k, { dir: h.dir });
  c.restore();
  if (h.tag) tool(c, 1, h.x, h.y + 58, .26);
}

// ---------- 무대 바닥 ----------
function boards(c, act) {
  const i = pic('stage');
  if (!ready(i)) return;
  c.save(); c.imageSmoothingEnabled = true;
  c.drawImage(i, 0, act >= 2 ? 260 : 0, 1344, 260, -16, 236, 672, 130);
  c.restore();
}
// 비누가 지나간 자리와 마른 자리
function soap(c, m) {
  const f = m.floor;
  if (!f) return;
  const alpha = f.on ? 1 : clamp(1 - (m.t - f.at) / 26, 0, 1), to = clamp(f.to, 0, W);
  const strip = (cell, spans) => {
    if (!spans.length) return;
    c.save(); c.beginPath();
    for (const [a, z] of spans) c.rect(a, F - 40, z - a, 60);
    c.clip();
    for (let x = 58; x < W + 58; x += 116) tool(c, cell, x, F + 8, .5, { alpha });
    c.restore();
  };
  const dry = f.dry.map(([a, z]) => [clamp(a, 0, to), clamp(z, 0, to)]).filter(([a, z]) => z > a).sort((a, b) => a[0] - b[0]), soaped = [];
  let at = 0;
  for (const [a, z] of dry) { if (a > at) soaped.push([at, a]); at = Math.max(at, z); }
  if (to > at) soaped.push([at, to]);
  strip(20, soaped); strip(21, dry);
}

// ---------- 물건과 효과 ----------
function thing(c, m, q) {
  if (q.art !== 'last') { V.drawProp(c, m, q); return; }
  const shake = q.shake ? (m.t % 4 < 2 ? 1 : -1) : 0;
  tool(c, q.cell, q.x + shake, q.y + 1, q.k, { dir: q.dir, alpha: Math.min(q.alpha, q.life < 10 ? q.life / 10 : 1) });
}
function burst(c, m, e) {
  if (e.art !== 'last') { V.drawFx(c, m, e); return; }
  const i = Math.floor((m.t - e.at) * e.fps / 60);
  put(c, 'fx', e.from + Math.min(e.n - 1, i), FX, 192, e.ground ? 352 : 192, e.x, e.y + (e.ground ? 2 : 0), .5 * e.k, { dir: e.dir });
}
function ropes(c, m, p) {
  const r = m.rope, l = m.chain;
  if (r?.hand) {
    const h = r.hand, side = Math.sign(h.x - p.x) || 1, tremble = r.state === 1 ? (m.t % 4 < 2 ? .8 : -.8) : 0, x = h.x - side * 26, y = h.y - 52;
    if (m.seat) V.line(c, 'sea', x, y, m.seat.x, F - 20, 2);
    V.line(c, 'sea', x, y + tremble, p.x + p.facing * 15, p.y - 25 - tremble, r.state);
  }
  if (l) V.line(c, 'sea', l.hand.x, l.hand.y + 36, l.to.x, l.to.y - 24, 0, true);
}
// 보스의 말은 얼굴 아래에, 라그의 말은 라그 머리 위에 붓글씨로
function bubble(c, m, p) {
  if (!m.say) return;
  const age = m.t - m.say.at, z = m.scene ? Math.max(1, m.scene.cam.z) : 1, mine = m.say.who === 'rag', size = (mine ? 14 : 18) / Math.sqrt(z);
  c.save();
  c.globalAlpha = Math.min(1, age / 5, (84 - age) / 12);
  c.font = '900 ' + size + 'px "Malgun Gothic",sans-serif';
  const w = c.measureText(m.say.text).width, x = mine ? clamp(p.x, w / 2 + 10, W - w / 2 - 10) : 320, y = (mine ? p.y - 84 : 232) - ease(age / 8) * 4;
  V.brush(c, x, y - size * .35, w + 58, size * 3);
  V.label(c, m.say.text, x, y, size, IVORY);
  c.restore();
}

const mine = {
  under(c, g) {
    const m = g.wx, p = g.player, b = g.foes.find(f => f.boss), seen = !m.away && !m.gone;
    load(); warm(c);
    hall(c, m);
    giant(c, m, p);
    if (seen) for (const h of m.hands) if (h.z === 'far') hand(c, m, h, b);
    for (const q of m.props) if (q.back) thing(c, m, q);
    for (const e of m.fx) if (e.back) burst(c, m, e);
    boards(c, m.act);
    soap(c, m);
    for (const h of m.hands) if (h.shade && seen) H.groundShadow(c, h.shade.x, F + 1, h.shade.w);
    if (!p.hidden) H.groundShadow(c, p.x, F, 50, F - p.y);
    for (const q of m.props) if (q.low) thing(c, m, q);
    V.clockwork(c, m);
    if (seen) for (const h of m.hands) if (h.z === 'near') hand(c, m, h, b);
    ropes(c, m, p);
  },
  over(c, g) {
    const m = g.wx;
    for (const q of m.props) if (!q.back && !q.low) thing(c, m, q);
    for (const e of m.fx) if (!e.back) burst(c, m, e);
    V.crit(c, m);
    V.finder(c, m, g.player);
    bubble(c, m, g.player);
  },
};
// 막이 오르기 전. 아직 아무도 앉지 않은 방처럼 보인다
function room(c) {
  load();
  const i = pic('bg1');
  if (ready(i)) c.drawImage(i, -16, -6, 672, 372);
  boards(c, 0);
}
function install() {
  const keep = { ...window.WILDS_VIEW };
  for (const name in mine) window.WILDS_VIEW[name] = function (c, g) { return (g.wx?.kind === 'last' ? mine : keep)[name].apply(this, arguments); };
}
window.LAST_VIEW = { install, load, room };
})();
