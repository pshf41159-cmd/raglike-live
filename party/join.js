/* 방청객 난입의 시청자 쪽. 방청 신청서(닉네임, 꾸미기)와 들어온 뒤의 화면을 맡는다.
   게임 규칙은 라그 화면에만 있다. 여기서는 받은 장면을 그리고, 내 추랑이가 걷고 뛰는 것만 먼저 움직여 보여 준다.
   장면이 늦어도 관람석은 바로 움직인다. 놓친 소식은 번호를 견주어 보고 모자란 것만 다시 달라고 한다. */
(function () {
'use strict';
const D = window.PARTY_DATA, { AS, N, ITEMS, GIFTS, GRADES, GAMES, BUMP, SIDES, OUTFITS, HATS, COLORS, EMOTES, TEXT: T, fill, lookOf } = D, S = N.strip;
const NET = window.PARTY_NET, PAINT = window.PARTY_PAINT, B = window.PARTY_BODY, Y = window.PARTY_GALLERY, { clamp } = B;
const $ = id => document.getElementById(id), now = () => performance.now(), rnd = n => Math.floor(Math.random() * n);
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const make = (tag, cls = '', text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const box = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 이번만 쓴다 */ } } };

let dev = box.get('rag-guest-dev');
if (typeof dev !== 'string' || dev.length < 8) box.set('rag-guest-dev', dev = Array.from(crypto.getRandomValues(new Uint8Array(9)), v => v.toString(36)).join('').slice(0, 14));
const old = box.get('rag-guest-me') || {};
const self = { name: typeof old.name === 'string' ? old.name.slice(0, N.name) : '', look: lookOf(old.look || { o: rnd(OUTFITS.length), h: COLORS[rnd(COLORS.length)][1], c: COLORS[rnd(COLORS.length)][1], d: rnd(HATS.length + 1) - 1 }), item: ITEMS[old.item] ? old.item : Object.keys(ITEMS)[rnd(8)] };
const keep = () => box.set('rag-guest-me', self);
let quiet = !!box.get('rag-guest-quiet'), hush = !!box.get('rag-guest-nosong'), agree = box.get('rag-guest-fast');              // agree: 라그에게 내 인터넷 주소가 보여도 되는가. 아직 안 물어봤으면 null
PAINT.load();
// 그림이 늦게 오면 그때 다시 그린다
const late = new Set();
for (const n of [...OUTFITS.map(o => o.id), ...PAINT.LIST]) PAINT.image(n).addEventListener('load', () => late.forEach(run => run()));

// ---------- 단추에 넣는 그림 ----------
// 시트에서 물건이 실제로 그려진 자리만 잘라 쓴다: [시트, x, y, 너비, 높이, 기울기]
const ICON = {
  palm: ['props1', 27, 28, 105, 120], letter: ['big', 0, 609, 235, 94], rake: ['stick', 106, 33, 188, 34, -.6], stamp: ['big', 26, 38, 188, 164], flood: ['big', 70, 256, 100, 207], frost: ['box2', 645, 35, 152, 114],
  crate: ['box2', 497, 350, 126, 118], bomb: ['box2', 191, 174, 127, 134], water: ['bottle', 173, 37, 54, 28, -.3], meal: ['props2', 186, 205, 108, 103], pail: ['props2', 829, 56, 102, 92], photo: ['props2', 202, 376, 80, 76],
  ribbon: ['props1', 1156, 195, 88, 90], mat: ['mat', 331, 18, 138, 47], bucket: ['props2', 31, 50, 98, 88],
};
const icons = new Map();
function icon(id) {
  if (icons.has(id)) return icons.get(id);
  const [sheet, x, y, w, h, turn = 0] = ICON[id], pic = PAINT.image(sheet);
  if (!PAINT.ready(pic)) return '';
  const cv = document.createElement('canvas'), c = cv.getContext('2d'), size = cv.width = cv.height = 128, a = Math.abs(Math.cos(turn)), b = Math.abs(Math.sin(turn)), k = size * .96 / Math.max(w * a + h * b, w * b + h * a);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.translate(size / 2, size / 2); c.rotate(turn); c.scale(k, k); c.drawImage(pic, x, y, w, h, -w / 2, -h / 2, w, h);
  let url = '';
  try { url = 'url(' + cv.toDataURL() + ')'; } catch (e) { return ''; }
  icons.set(id, url);
  return url;
}
const pict = (id, cls = 'pic') => { const e = make('i', cls); e.style.backgroundImage = icon(id); return e; };

// ---------- 방청 신청서 ----------
// 고른 차림을 크게 보여 주는 창
function preview() {
  const el = make('canvas', 'preview'), c = el.getContext('2d'); el.width = el.height = 640;
  let act = 'wave', from = Y.clock();
  return {
    el, act(kind) { act = kind; from = Y.clock(); },
    draw() {
      const t = Math.floor(Y.clock()), age = t - from, W = 260, row = PAINT.image('row');
      c.setTransform(640 / W, 0, 0, 640 / W, 0, 0); c.clearRect(0, 0, W, W); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      if (PAINT.ready(row)) c.drawImage(row, 478, 0, 325, 100, 0, W - 80, W, 80);
      let cell = B.cell({ ground: true, vx: 0 }, t);
      if (act === 'wave' && age < B.lasts(1)) cell = B.emote(1, age);
      else if (act === 'cheer' && age < B.lasts(2)) cell = B.emote(2, age);
      PAINT.guest(c, self.look, { x: W / 2, y: W - 8, cell, dir: 1, k: 2.2, props: [] });
    },
  };
}
function swatches(title, key, changed) {
  const el = make('section', 'part'), head = make('h3', '', title), name = make('em'), row = make('div', 'swatches');
  head.append(name); el.append(head, row);
  for (const [label, hex] of COLORS) {
    const b = make('button', 'sw'); b.style.setProperty('--c', hex); b.title = label; b.setAttribute('aria-label', title + ' ' + label);
    b.onclick = () => { self.look[key] = hex.toLowerCase(); changed('cheer'); }; row.append(b);
  }
  const free = make('label', 'sw free'), input = make('input'); input.type = 'color'; input.setAttribute('aria-label', title + ' 직접 고르기'); free.title = '직접 고르기';
  input.oninput = () => { self.look[key] = input.value.toLowerCase(); changed(''); }; free.append(input); row.append(free);
  return { el, paint() {
    const v = self.look[key], i = COLORS.findIndex(o => o[1].toLowerCase() === v);
    name.textContent = i < 0 ? '직접 고른 색' : COLORS[i][0]; input.value = v;
    [...row.children].forEach((b, n) => { const on = i < 0 ? b === free : n === i; b.classList.toggle('on', on); if (b !== free) b.setAttribute('aria-pressed', on); });
  } };
}
function dressing(changed) {
  const el = make('div'), helm = swatches(T.helmet, 'h', changed), cloth = swatches(T.clothColor, 'c', changed);
  const hats = make('section', 'part'), hatRow = make('div', 'hats'), wear = make('section', 'part'), wearRow = make('div', 'clothes');
  hats.append(make('h3', '', T.hat), hatRow); wear.append(make('h3', '', T.cloth), wearRow);
  [{ name: T.noHat, desc: '' }, ...HATS].forEach((o, n) => {
    const b = make('button', 'hat' + (n ? '' : ' none')); b.title = o.desc;
    if (n) { const i = make('i'); i.style.backgroundPosition = (n - 1) * 100 / (HATS.length - 1) + '% 0'; b.append(i); }
    b.append(o.name); b.onclick = () => { self.look.d = n - 1; changed('cheer'); }; hatRow.append(b);
  });
  OUTFITS.forEach((o, n) => { const b = make('button', 'cloth'); b.title = o.desc; b.append(make('i'), make('span', '', o.name)); b.onclick = () => { self.look.o = n; changed('cheer'); }; wearRow.append(b); });
  el.append(make('h2', '', T.dress), helm.el, hats, wear, cloth.el);
  return { el, paint() {
    helm.paint(); cloth.paint();
    [...hatRow.children].forEach((b, n) => { b.classList.toggle('on', self.look.d === n - 1); b.setAttribute('aria-pressed', self.look.d === n - 1); });
    [...wearRow.children].forEach((b, n) => { const src = PAINT.photo({ ...self.look, o: n }); if (src) b.firstChild.style.backgroundImage = 'url(' + src + ')'; b.classList.toggle('on', self.look.o === n); b.setAttribute('aria-pressed', self.look.o === n); });
  } };
}
// 보스방에 들고 올라갈 물건. 잡는 점이 물건마다 달라 자리를 맞춘다
const SPOT = { glove: [46, 80, .92], stick: [46, 46, .46, -.5], gift: [46, 78, .86], parcel: [46, 76, .84], bottle: [46, 74, 1.55], bucket: [46, 74, .92], lunch: [46, 78, .92], camera: [46, 48, .92] };
function drawItem(cv, id) { const c = cv.getContext('2d'), [sheet, i] = ITEMS[id].pic, [x, y, k, rot] = SPOT[id]; c.setTransform(cv.width / 92, 0, 0, cv.width / 92, 0, 0); c.clearRect(0, 0, 92, 92); PAINT.stamp(c, sheet, i, x, y, { k, rot }); }
function carrying(chosen, choose) {
  const el = make('div'), all = [];
  el.append(make('h2', '', T.choose));
  for (const side of ['ally', 'foe']) {
    const part = make('section', 'side'), list = make('div', 'things'); part.style.setProperty('--side', SIDES[side].color); part.append(make('h4', '', SIDES[side].name), list);
    for (const [id, o] of Object.entries(ITEMS)) {
      if (o.side !== side) continue;
      const b = make('button', 'thing'), cv = make('canvas'), text = make('div'); cv.width = cv.height = 184;
      text.append(make('b', '', o.name), make('em', '', o.title), make('span', '', o.pick)); b.append(cv, text); b.onclick = () => choose(id); list.append(b); all.push([id, b, cv]);
    }
    el.append(part);
  }
  return { el, paint() { for (const [id, b, cv] of all) { drawItem(cv, id); b.classList.toggle('on', chosen() === id); b.setAttribute('aria-pressed', chosen() === id); } } };
}

const form = (() => {
  const root = $('form'), card = make('section'), rest = make('section'), shot = preview(), wrong = make('p', 'wrong'), who = make('p', 'who'), go = make('button', 'go', T.enter);
  const nick = make('label', 'nick', T.nick), input = make('input'); card.id = 'me-card';
  Object.assign(input, { maxLength: N.name, autocomplete: 'off', spellcheck: false, value: self.name }); nick.append(input);
  const dress = dressing(kind => { if (kind) shot.act(kind); paint(); });
  card.append(make('p', 'warn', T.warn), make('h1', '', T.form), nick, wrong, shot.el, who, go); rest.append(dress.el); root.append(card, rest);
  function paint() { dress.paint(); who.textContent = self.name.trim() || T.nick; go.classList.toggle('shy', !self.name.trim()); keep(); }
  input.oninput = () => { self.name = input.value; wrong.textContent = ''; paint(); };
  input.onchange = () => shot.act('wave');
  input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { input.blur(); go.click(); } };
  go.onclick = () => {
    if (!self.name.trim()) { wrong.textContent = '닉네임을 먼저 적어 주세요.'; input.focus(); return; }
    refused = ''; enter();
  };
  late.add(() => { if (!root.hidden) paint(); });
  paint();
  return { draw: () => shot.draw(), get open() { return !root.hidden; }, show(text = '') { root.hidden = false; $('play').hidden = true; wrong.textContent = text; paint(); if (text) input.focus(); }, hide() { root.hidden = true; $('play').hidden = false; } };
})();

// ---------- 연결 ----------
let room = null, code = location.hash.slice(1), boot = '', welcome = false, welcomeAt = 0, helloAt = 0, askAt = 0, refused = '', saidAt = 0, turn = 0, cut = false, dialed = null, dialAt = -1e9, offered = false;
/* 내 처지. on 무대에 있다, free 무대에서 내 뜻대로 움직일 수 있다, epoch 무대의 몸 번호, ep 관람석에서 라그가 시킨 마지막 몸짓 번호(acted는 그것을 실제로 한 번호) */
const me = { no: 0, on: false, free: false, epoch: 0, ep: 0, acted: 0, item: self.item, base: self.item, wants: '', hearts: N.hearts, cools: {}, of: 0, rest: { till: 0, of: 1 }, held: '', page: 0, hop: 1, tired: 0, slow: false, mute: false, up: false, upAt: 0, rode: false, healAt: 0, dashAt: -99,
  b: B.born(320, 200), px: 320, py: 200, p: Y.puppet(320), emote: 0, emoteAt: 0, hold: false, switchAt: 0, lostAt: 0 };
const who = new Map(), seen = {};                                              // 명단, 받은 소식의 번호
const EMPTY = { l: [] };
/* 화면 넘기기. cues 장면과 때를 맞춰 할 일, uiText와 uiNo 라그 화면의 글과 그 화면의 번호, aimed와 playing 방송 화면을 보일 것인가(정해진 것, 지금),
   playAt 방송 화면이 열린 때, switched 마지막으로 화면이 바뀐 때, waits 새 화면에 쓰는 그림, tossed 답을 기다리지 않고 먼저 띄운 물건 */
let cues = [], uiText = '', uiNo = 0, aimed = false, playing = false, playAt = -1e9, switched = -1e9, waits = [], tossed = [], missAt = 0, lagAt = 0, picsAsk = 0;
let mode = { m: '', on: [], z: [] }, onStage = new Map(), world = null, player = window.PARTY_TAPE.player(onGuest), notes = [], toys = [], crate = null, line = EMPTY, ups = { l: [], c: [] }, help = { n: 0, by: 0, till: 0, left: 0 }, god = { till: 0, me: false, groups: [] };
let yard = { slow: {}, ribbon: null, mat: null, pail: null }, still = null, eyes = { dark: false, sees: null, at: 0 };          // eyes: 무대 장면이 보이는가
const send = (value, both) => { if (!room || !welcome || !room.send(value, both)) return false; saidAt = now(); return true; };
/* 누른 단추는 꼭 닿게 한다. 중계소로 한 번만 보내면 가끔 사라져서, 누른 것마다 번호(n)를 붙여 두고 라그 화면의 답이 올 때까지 다시 보낸다.
   라그 화면은 같은 번호를 한 번만 한다(host.js의 once). 연결이 끊긴 사이에 누른 것도 들고 있다가 이어지면 보낸다.
   sure 라그 화면이 번호에 답할 줄 아는가(예전에 열어 둔 화면이면 전처럼 한 번만 보낸다), stay 언제까지 들고 있는가, lost 끝내 못 갔을 때 할 일 */
let posts = [], postNo = 0, sure = false;
const arrived = n => { posts = posts.filter(o => o.n !== n); };
function push(o) { o.at = now(); if (send(['!', o.n, ...o.what], o.tries > 0)) o.tries++; }
function post(what, stay = 6000, lost) {
  if (!sure) return send(what);
  const kind = a => a[0] + (a[0] === 'M' ? a[1] : ''), o = { n: postNo = Math.max(postNo + 1, Date.now()), what, born: now(), at: 0, till: now() + stay, tries: 0, lost };
  if (['u', 'i', 'p', 'Mj', 'Mv', 'Mb'].includes(kind(what))) posts = posts.filter(q => kind(q.what) !== kind(what));      // 마음을 바꾼 것은 마지막 것만 보낸다
  posts.push(o); if (posts.length > 30) posts.shift();
  push(o); return true;
}
function repost(at) {
  for (const o of posts.filter(o => at > o.till)) { arrived(o.n); o.lost?.(); }
  if (welcome) posts.filter(o => at - o.at > 750).slice(0, 6).forEach(o => push(o));
}
function veil(text, label, run) {
  const el = $('veil'), b = el.querySelector('button'); el.hidden = !text; el.querySelector('p').textContent = text || '';
  b.hidden = !label; b.textContent = label || ''; b.onclick = run || null;
}
async function enter(moved) {
  wakeAudio();
  form.hide(); if (moved !== true) chat.clear(); forget(); refused = ''; veil(T.connecting);
  if (!NET.able()) { veil('이 브라우저로는 들어갈 수 없습니다. 크롬이나 엣지에서 열어 주세요.', '신청서로', back); return; }
  const mine = ++turn, only = run => o => { if (mine === turn) run(o); };
  try {
    const got = await NET.guest(code, { state: only(linked), wide: only(hear), tape: only(watch), shot: only(snapshot), close: only(told), direct: only(() => card()) });
    if (mine === turn) room = got; else got.stop();
  } catch (e) { veil(T.oldLink, '신청서로', back); }
}
function forget() {
  Object.assign(me, { no: 0, on: false, free: false, epoch: 0, ep: 0, acted: 0, up: false, rode: false, healAt: 0, hold: false, emote: 0, cools: {}, rest: { till: 0, of: 1 }, held: '' }); who.clear(); welcome = false; cut = false; dialed = null; ask = null; bits = 0; help = { n: 0, by: 0, till: 0, left: 0 }; god = { till: 0, me: false, groups: [] }; tuned = { s: '', h: 0, p: 0 };
  mode = { m: '', on: [], z: [] }; onStage = new Map(); line = EMPTY; ups = { l: [], c: [] }; notes = []; toys = []; crate = null; yard = { slow: {}, ribbon: null, mat: null, pail: null }; Y.clear(); reborn(''); mirror.clear(); sting.stop(); aimed = playing = false; tossed = []; posts = []; sure = false; card();
}
// 라그가 화면을 새로 열면 번호가 바뀐다. 받아 둔 번호와 장면을 모두 버린다
function reborn(b) { boot = b; for (const k in seen) delete seen[k]; player.clear(); still = null; eyes = { dark: false, sees: null, at: 0 }; cues = []; uiText = ''; uiNo = 0; waits = []; picsAsk = 0; aimed = playing; mini.reset(); }
function stop() { turn++; room?.stop(); room = null; welcome = false; }
function back(text) { stop(); form.show(typeof text === 'string' ? text : ''); }
function linked(s) {
  if (s === 'open') { hello(); return; }
  if (refused) return;
  // 이미 들어와 있었으면 화면을 가리지 않는다. 관람석에서는 계속 뛸 수 있다
  if (s === 'lost') { if (me.no) { cut = true; welcome = false; card(); } else veil(T.connecting); } else if (!me.no) veil(s === 'closed' ? T.closed : T.connecting);
}
function hello() { helloAt = now(); room?.hello({ h: 1, name: self.name.trim(), look: self.look, item: self.item, dev }); }
// 곧바로 잇기. 같은 집이면 저절로 되고, 인터넷 너머는 라그와 내가 둘 다 켰을 때만 건다
function wire(first) {
  const want = !!(mode.far && agree);
  if (!room || !welcome || !first && dialed === want) return;
  dialed = want; dialAt = now(); room.dial(want);
}

// 나에게만 온 말
const SAID = { busy: T.crowded, full: T.fullHeld, hold: T.held, boss: T.notBoss, dark: T.hiddenStage };
function told(o) {
  const b = me.b, t = Y.clock();
  switch (o.k) {
    case 'in': {
      const known = welcome;
      if (o.b && o.b !== boot) reborn(o.b);
      welcome = true; welcomeAt = now(); refused = ''; sure = !!o.s; Object.assign(me, { no: o.no, ep: o.ep, acted: o.ep, mute: !!o.mute, on: false, free: false }); if (ITEMS[o.item]) me.item = me.base = o.item;
      if (who.has(me.no)) who.get(me.no).p = me.p;                             // 명단이 먼저 와 있었으면 거기 있는 나와 지금 움직이는 나를 하나로 잇는다
      Object.assign(me.p, { act: null, hide: false }); Y.shift(me.p, clamp(+o.x || 320, Y.LEFT, Y.RIGHT), Y.FLOOR); me.p.off = { x: 0, y: 0 };
      veil('');
      if (cut) { cut = false; tip(T.backOn); } else if (!known) tip(T.entered);
      if (!known || !room.direct && now() - dialAt > 9000) { if (o.far !== undefined) mode.far = o.far; wire(true); }
      send(['y', document.hidden ? 1 : 0]); posts.slice().forEach(o => push(o)); eyes.sees = null; mini.again(); card(); break;
    }
    case 'no': welcome = false;
      if (o.why === 'taken') back(T.taken); else if (o.why === 'name') back('쓸 수 없는 닉네임입니다. 다르게 적어 주세요.');
      else if (o.why === 'out') { stop(); veil(T.out); }
      else if (o.why === 'twice') { stop(); veil('다른 창에서 같은 이름으로 들어왔습니다.', T.again, enter); }
      else { refused = o.why; veil(o.why === 'full' ? '자리가 꽉 찼습니다. 자리가 나면 바로 들어갑니다.' : T.doorShut); }
      break;
    // 무대에 있는 내 몸
    case 'you': {
      const news = o.ep !== me.epoch, came = !me.on;
      if (came) { shown = null; me.p.act = null; me.p.hide = true; me.rode = true; me.up = false; me.told = false; }                     // 관람석의 자리에서 미끄러져 오지 않게
      if (o.h < me.hearts && !came) me.crackAt = t;
      Object.assign(me, { on: true, epoch: o.ep, hearts: o.h, cools: { ...o.c }, slow: !!o.s, item: ITEMS[o.i] ? o.i : me.item, lostAt: 0 });
      if (ITEMS[me.base].side !== ITEMS[me.item].side) me.base = me.item;
      if (o.f) {
        // 같은 번호로 다시 온 것은 형편만 바뀐 것이라 자리는 그대로 둔다
        if (news && me.free) { slip.x += clamp(b.x - o.x, -140, 140); slip.y += clamp(b.y - o.y, -110, 110); }
        if (news || !me.free) { Object.assign(b, { x: o.x, y: o.y, vx: o.vx, vy: o.vy, dir: o.d, ground: false, roll: 0, fling: 0 }); me.px = b.x; me.py = b.y; me.emote = 0; }
        me.free = true; if (!me.told) { me.told = true; tip(T.yours); }
      } else { if (me.free) me.switchAt = now() + player.late; me.free = false; me.emote = 0; me.forcedAt = now(); }
      card(); break;
    }
    // 관람석에 있는 나
    case 'row': {
      if (o.ep > me.ep || me.on && me.acted !== o.ep) { me.ep = o.ep; me.p.act = null; Y.shift(me.p, clamp(+o.x || 320, Y.LEFT, Y.RIGHT), Y.FLOOR); me.p.off = { x: 0, y: 0 }; Object.assign(me.p.b, { vx: 0, vy: 0, ground: true, press: 0, fling: 0 }); }
      Object.assign(me, { on: false, free: false, cools: {}, hold: false, up: !!o.up, healAt: now() + (+o.heal || 0) }); if (!me.p.act) me.p.hide = !!o.hide;
      if (me.wants) { me.base = me.wants; me.wants = ''; } me.item = me.base;
      card(); break;
    }
    case 'next': if (ITEMS[o.i]) { if (me.on) { me.wants = o.i; tip('내려갔다 다시 올라가면 ' + ITEMS[o.i].name + (closed(ITEMS[o.i].name) ? '을' : '를') + ' 듭니다.'); } else { me.item = me.base = o.i; me.page = 0; me.wants = ''; } card(); } break;
    case 'ok': arrived(o.n); break;
    // 물건을 넣은 답. n 누른 단추의 번호(맡아 두었던 것이 나갔을 때는 없다), c 남은 쿨타임, y 맡아 둔 까닭
    case 'did': {
      if (o.n) { if (!posts.some(p => p.n === o.n)) break; arrived(o.n); }      // 다시 보낸 것의 답이 겹쳐 왔다
      if (!GIFTS[o.i]) break;
      const shown = early(o.i), why = SAID[o.y || o.w];
      me.rest = { till: now() + (+o.c || 0), of: Math.max(+o.c || 0, GRADES[GIFTS[o.i].grade].cool) };
      if (o.w === 'hold' || o.w === 'dark') me.held = o.i; else if (o.w === 'ok') { me.held = ''; if (Number.isFinite(o.x) && !shown) cast(o.i, me.no, o.x); } else dock.deny(o.i);
      panel.say(why || ''); dock.tick(); break;
    }
    // 신의 손. ms 남은 시간, me 불러낸 추랑이가 나와 있는가, w 안 된 까닭, g 명령 묶음
    case 'god': { const was = god.me; god.till = now() + (+o.ms || 0); god.me = !!o.me; if (Array.isArray(o.g)) { god.groups = o.g; me.rest = { till: 0, of: 1 }; me.cools = {}; } if (was !== god.me) release(); if (o.w) tip(String(o.w)); card(); break; }
    case 'mute': me.mute = !!o.on; tip(o.on ? T.youMuted : '다시 채팅할 수 있습니다.'); card(); break;
    case 'slow': tip('채팅을 조금만 천천히 보내 주세요.'); break;
    // 라그가 링크를 바꿨다. 안에 있던 사람은 그대로 따라간다
    case 'move': if (NET.CODE.test(o.c)) { code = o.c; history.replaceState(null, '', '#' + code); stop(); setTimeout(() => enter(true), 700); } break;
    default: hear(o);
  }
}
// 받침이 있는 말인가
const closed = s => { const c = s.charCodeAt(s.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 > 0; };

// 번호가 붙은 소식. 뒤처진 것은 버리고 새것만 받는다
const STATE = {
  mode(o) {
    const was = mode.m, t = Y.clock(); if (mode.en && !o.en) encore.clear(); mode = o; o.on = Array.isArray(o.on) ? o.on : []; o.z = Array.isArray(o.z) ? o.z : [];
    if (o.pl) world = { width: +o.w || 680, plats: o.pl, floor: N.floor };
    const next = new Map();
    for (const [no, hearts, item, q] of o.on) { const g = onStage.get(no); next.set(no, { hearts, item, q, crack: g && hearts < g.hearts ? t : g?.crack ?? -999 }); }
    onStage = next;
    // 방송실과 방송 화면은 그 장면이 보이는 순간에 갈아 끼운다
    const want = o.m !== 'lobby' && o.m !== 'mini';
    if (want !== aimed || was !== o.m) { aimed = want; cue(o.t, () => { switched = now(); if (playing === want) return; playing = want; playAt = switched; if (!want) { mirror.clear(); player.empty(); } }); }
    if (was !== o.m) {
      if (o.m !== 'stage') Object.assign(me, { rode: false, up: false, healAt: 0 }); 
      if (o.m === 'room' && was && was !== 'cards') tip(T.roomIn);
    }
    if (!o.far) offered = false;
    wire();
  },
  roster(o) {
    const here = new Set();
    for (const [no, name, lo, lh, lc, ld, item, played, prize] of o.l) {
      let g = who.get(no); here.add(no);
      if (!g) who.set(no, g = { no, p: Y.puppet(320), say: null, wear: '' });
      if (no === me.no) g.p = me.p;
      Object.assign(g, { name: String(name), look: lookOf({ o: lo, h: lh, c: lc, d: ld }), item: ITEMS[item] ? item : 'bottle', played, prize: ICON[prize] ? prize : '' }); g.side = ITEMS[g.item].side;
    }
    for (const no of [...who.keys()]) if (!here.has(no)) who.delete(no);
    if (welcome && !here.has(me.no) && now() - welcomeAt > 2500) { welcome = false; hello(); }      // 잠깐 끊긴 사이 명단에서 빠졌다
  },
  line(o) { line = { l: (Array.isArray(o.l) ? o.l : []).filter(r => GIFTS[r[0]]) }; },
  yard(o) { if (o.g !== yard.slow.g) { yard.ribbon = yard.mat = yard.pail = null; } yard.slow = { g: GAMES[o.g] ? o.g : '', h: o.h, w: o.w, s: Array.isArray(o.s) ? o.s : [] }; },
  help(o) { const was = riding(); help = { n: o.n, by: +o.by || 0, till: now() + (+o.t || 0), left: now() + (+o.left || 0) }; if (riding() !== was) { held.left = held.right = held.down = false; bits = 0; } },
  tune(o) { tuned = { s: typeof o.s === 'string' ? o.s : '', h: +o.h || 0, p: o.p ? 1 : 0 }; },
  up(o) { ups = { l: o.l || [], c: Array.isArray(o.c) ? o.c : [] }; if (now() - me.upAt > 1500 && !me.on) me.up = ups.l.includes(me.no); },
  mini(o) { mini.state(o); },
  ui(o) { uiText = String(o.h ?? ''); uiNo = o.n; repaint(o.t); }, css(o) { mirror.css(o.s); }, pic(o) { mirror.pic(o.s, o.n); }, pics(o) { if (Array.isArray(o.l)) player.stock(o.l); },
};
// ---------- 때 맞추기 ----------
/* 장면은 고르게 움직이도록 조금 늦춰서 튼다. 글과 단추, 가림막, 방송실로 넘어가는 것도 그 장면과 같은 순간에 바꾼다.
   t 라그 화면의 시각(없으면 바로 한다), need 그때까지 와 있어야 할 그림. 그림이 늦어도 0.7초 넘게 기다리지 않는다 */
function cue(t, run, need) {
  if (document.hidden || !Number.isFinite(t) || player.time(now()) === null) { while (cues.length) cues.shift().run(); run(); return; }
  cues.push({ t, run, need, till: now() + 700 }); while (cues.length > 14) cues.shift().run();
}
function due(at) { const t = player.time(at); while (cues.length && (t === null || at > cues[0].till || t >= cues[0].t && (cues[0].need || []).every(n => player.got(n)))) cues.shift().run(); }
// 라그 화면의 글과 단추를 새로 그린다. 거기 쓰는 그림은 소식을 들은 지금부터 받는다
function repaint(t) {
  const text = uiText, n = uiNo, need = [...new Set(Array.from(text.matchAll(/url\((?:&quot;|["'])?(?:\.\/)?(assets\/[\w\-/.]+)/g), m => m[1]))];
  player.fetch(need);
  cue(t, () => { if (mirror.html(text, n)) { switched = now(); waits = need; } }, n !== undefined && n !== mirror.no ? need : null);
}
// 놓친 소식을 다시 달라고 한다
function miss(names) { if (names.length && welcome && now() - missAt > 350) { missAt = now(); send(['g', names.slice(0, 12)]); } }
/* 라그 화면이 장면을 갈아 끼울 때 훑고 지나가는 그림. 같은 그림이 같은 빠르기로 지나간다(show/ui.js의 ui-sting).
   다 가린 자리에서 새 화면과 그 그림이 와 있는지 보고, 덜 왔으면 가린 채로 잠깐 기다린다 */
const sting = (() => {
  const el = $('wipe') || make('div'), PIC = 'assets/show/ui/sting.png', LONG = 660, FULL = 352, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const MOVE = [[0, -100], [.44, -12.4], [.56, -12.4], [1, 75.3]].map(([offset, x]) => ({ offset, transform: 'translateX(' + x + '%)' }));
  let run = null, since = 0, passed = false, timer = 0;
  function stop() { clearTimeout(timer); run?.cancel(); run = null; el.hidden = true; }
  return {
    stop,
    start() { stop(); if (calm.matches || document.hidden || !player.has(PIC) || !el.animate) return; el.hidden = false; since = now(); passed = false; run = el.animate(MOVE, { duration: LONG, fill: 'both' }); timer = setTimeout(stop, 3400); },
    tick(at) {
      if (!run) return;
      const here = +run.currentTime || 0;
      if (here >= LONG) { stop(); return; }
      if (passed || here < FULL) return;
      const come = Math.max(switched, player.turned) >= since && (!playing || drew && !player.lacking) && waits.every(n => player.got(n));
      if (come || at - since > 1900) { passed = true; run.play(); } else if (run.playState === 'running') { run.pause(); run.currentTime = FULL; }
    },
  };
})();
// 싸우지 않는 화면 위에 나오는 물건
const encore = window.PARTY_ENCORE.make((n, v) => noise(n, v));
const early = gift => { tossed = tossed.filter(o => now() - o.at < 26000); const i = tossed.findIndex(o => o.gift === gift); if (i >= 0) tossed.splice(i, 1); return i >= 0; };      // 누른 순간에 이미 띄운 것인가
function cast(gift, no, x) { if (Object.hasOwn(GIFTS, gift) && Number.isFinite(x) && !document.hidden) encore.cast(gift, Y.shorten(who.get(no)?.name || self.name.trim(), 10), clamp(x, 40, 600), who.get(no)?.look || null); }
// 모두에게 온 말
function hear(o) {
  const t = Y.clock();
  if (document.hidden && now() - saidAt > 2500) send(['y', 1]);                 // 가려진 창에서는 시계가 느려져서 소식을 들을 때 대답한다
  if (o.b && o.b !== boot) { const first = !boot; reborn(o.b); if (!first) { welcome = false; hello(); } }
  if (Object.hasOwn(STATE, o.k)) { if (!(o.v > (seen[o.k] || 0))) return; seen[o.k] = o.v; STATE[o.k](o); if (!['ui', 'css', 'pic', 'pics', 'mini'].includes(o.k)) card(); return; }
  if (mini.told(o)) return;
  switch (o.k) {
    // 0.9초마다 오는 번호표. 내가 못 받은 소식이 있으면 그것만 다시 달라고 한다
    case 'beat': miss(Object.keys(o.v || {}).filter(k => o.v[k] > (seen[k] || 0))); break;
    // 라그 화면의 글에서 바뀐 토막: 앞에서 그대로인 글자 수, 뒤에서 그대로인 글자 수, 새 글. 사이의 것을 놓쳤으면 통째로 다시 받는다
    case 'uid': {
      if (!(o.v > (seen.ui || 0)) || !Array.isArray(o.d)) break;
      if (o.v !== (seen.ui || 0) + 1 || o.n !== uiNo) { miss(['ui']); break; }
      const [a, z, mid] = o.d; seen.ui = o.v; uiText = uiText.slice(0, a) + String(mid) + (z ? uiText.slice(-z) : ''); repaint(o.t); break;
    }
    case 'who': if (welcome && o.i === room?.id) { welcome = false; hello(); } break;      // 라그 화면의 명단에서 내가 빠졌다. 다시 인사한다
    case 'wipe': cue(o.t, sting.start); break;
    case 'band': band(o, t); break;
    case 'cast': if (o.no !== me.no) cast(o.g, o.no, o.x); break;                 // 내 것은 'did'를 받을 때 띄웠다
    case 'chat': { const g = who.get(o.no), text = String(o.t).slice(0, 90); if (!g) break; g.say = { text, at: t, life: 170 + [...text].length * 4 }; if (!o.a) chat.add(g.name, text, '#f7f0de'); break; }
    case 'talk': chat.add(String(o.w), String(o.t), '#c8d2ea'); break;
    case 'note': note(String(o.t)); chat.add('', String(o.t)); break;
    case 'gone': for (const no of o.l) who.delete(no); break;
    case 'bye': stop(); veil(T.over, '신청서로', back); break;
  }
}
// 관람석의 자리와 몸짓
function band(o, t) {
  for (const [no, n, dir, v, x, ep] of o.a || []) {
    const g = who.get(no), A = Y.ACT[n];
    if (!g || !A) continue;
    if (no === me.no) {
      if (n === 'shove') continue;                                             // 내가 먼저 움직였다
      if (A.soft) { if (Y.hard(me.p)) continue; }
      else { if (ep < me.ep || ep === me.acted) continue; me.ep = me.acted = ep; if (me.on) me.on = me.free = false; }
    }
    Y.play(g.p, n, { dir, v, x });
  }
  for (const [no, ...a] of o.l || []) {
    const g = who.get(no);
    if (!g) continue;
    // 나에게 시킨 몸짓을 놓쳤다. 라그 화면의 자리로 맞춘다
    if (no === me.no) { if (a[10] > me.ep && !me.on) { me.ep = me.acted = a[10]; Object.assign(me.p, { act: null, hide: false }); Y.shift(me.p, clamp(a[0], Y.LEFT, Y.RIGHT), Y.FLOOR); } continue; }
    if (Y.hard(g.p)) { if (a[11]) continue; g.p.act = null; }
    Y.told(g.p, a, t);
  }
  for (const [gift, x, no] of o.f || []) { const g = who.get(no); if (g && GIFTS[gift]) Y.drop(gift, x, g.p); }
  for (const x of o.j || []) Y.jolt(+x || 0);
  if (o.t) toys = o.t.map(([kind, x, y, vx, vy, rot]) => ({ kind: kind ? 'bucket' : 'box', x, y, vx, vy, rot }));
  if (o.x) crate = { x: o.x[0], vx: o.x[1], wall: o.x[2], flag: o.x[3] };
  if (o.w) { const worn = new Map(o.w); for (const g of who.values()) g.wear = worn.get(g.no) || ''; }
  if (o.q) {
    const [r, m, b] = o.q, q = yard;
    q.ribbon = r ? { x: r[0], y: r[1], vy: q.ribbon?.vy || 0 } : null; q.mat = m ? { x: q.mat ? q.mat.x : m[0], to: m[0], s: m[1] } : null;
    q.pail = b ? { x: b[0], y: b[1], rot: b[2], vx: b[3], off: q.pail ? clamp(q.pail.x + q.pail.off - b[0], -70, 70) : 0 } : null;
  }
  if (o.h) { const p = who.get(o.h[0])?.p; if (p?.act?.n === 'held') Y.shift(p, clamp(+o.h[1] || 0, Y.LEFT, Y.RIGHT), clamp(+o.h[2] || 0, 30, Y.FLOOR)); }      // 라그가 들고 있다
  for (const [n, v] of o.s || []) noise(n, v);
  for (const [n, v] of (o.g || []).slice(0, 9)) effect(n, v);
}
function note(text, color) { notes.push({ text, color, at: Y.clock(), life: 230 }); if (notes.length > 6) notes.shift(); }
const tip = text => note(text, '#a4dacb');
function watch(bytes) { let ok = false; try { ok = player.push(bytes); } catch (e) { /* 깨진 장 */ } if (!ok && now() - (watch.at || 0) > 500) { watch.at = now(); send(['k']); } }
function snapshot(bytes) { createImageBitmap(new Blob([bytes], { type: 'image/webp' })).then(pic => { still?.pic.close?.(); still = { pic, at: now() }; }).catch(() => {}); }
// 무대 장면이 끊겼는지 본다. 끊겼으면 작은 사진이라도 달라고 하고, 그동안 내 소환 차례는 맡아 둔다
function look(at) {
  const dark = !!mode.m && mode.m !== 'lobby' && mode.m !== 'mini' && mode.p !== 2 && at - Math.max(welcomeAt, playAt) > 1900 && player.behind > 2600;
  if (dark !== eyes.dark) { eyes.dark = dark; room.shots(dark); send(dark ? ['k'] : ['s', 0]); card(); }
  if (dark && at - eyes.at > 1800) { eyes.at = at; send(['s', 1]); }
  const sees = !dark || !!still && at - still.at < 3000;
  if (sees !== eyes.sees && send(['v', sees ? 1 : 0])) eyes.sees = sees;
}

// ---------- 라그 화면의 글과 단추를 그대로 비추는 유리. 남의 글이라 허락한 것만 들인다 ----------
const mirror = (() => {
  const root = $('mirror').attachShadow({ mode: 'closed' }), style = make('style'), ui = make('div'); ui.id = 'ui'; root.append(style, ui);
  const TAGS = new Set(['SECTION', 'DIV', 'P', 'I', 'B', 'SPAN', 'BUTTON', 'BR', 'CANVAS']);
  const outside = s => /[\\@]|expression|javascript|image-set|url\((?!\s*(['"]?)(?:\.\/)?assets\/[\w\-/.]+\1\s*\))/i.test(s);
  let thumb = null, thumbNo, no;                                               // 다시보기 표지와 그것이 나온 화면의 번호, 지금 화면의 번호
  function clean(from) {
    const to = document.createDocumentFragment();
    for (const n of from.childNodes) {
      if (n.nodeType === 3) { to.append(n.data); continue; }
      if (n.nodeType !== 1 || !TAGS.has(n.tagName)) continue;
      const e = document.createElement(n.tagName);
      for (const a of ['class', 'style', 'data-look', 'data-vod', 'width', 'height']) { const v = n.getAttribute(a); if (v != null && !(a === 'style' && outside(v))) e.setAttribute(a, v); }
      e.append(clean(n)); to.append(e);
    }
    return to;
  }
  // 바뀐 곳만 고친다. 통째로 갈면 들어오는 움직임이 처음부터 다시 돈다
  function morph(a, b) {
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
    for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
    kids(a, b);
  }
  function kids(a, b) {
    const to = [...b.childNodes], from = [...a.childNodes];
    // 이야기의 컷처럼 앞의 것만 빠졌으면 그것만 뺀다. 남은 그림의 움직임이 끊기지 않는다
    while (to.length && from.length > to.length && !from[0].isEqualNode(to[0]) && from.some(n => n.isEqualNode(to[0]))) from.shift().remove();
    to.forEach((n, i) => {
      const o = from[i];
      if (!o) a.append(n); else if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) o.replaceWith(n);
      else if (n.nodeType === 3) { if (o.data !== n.data) o.data = n.data; } else morph(o, n);
    });
    from.slice(to.length).forEach(n => n.remove());
  }
  function fillIn() {
    for (const e of ui.querySelectorAll('[data-look]')) { const [o, h, c, d, i] = e.dataset.look.split('|'), src = PAINT.photo(lookOf({ o: +o, h, c, d: +d }), clamp(+i || 0, 0, 39)); if (src) e.style.backgroundImage = 'url(' + src + ')'; }
    const cv = ui.querySelector('canvas[data-vod=now]');
    if (cv && cv.shows !== thumb && thumb?.complete && thumb.naturalWidth && (thumbNo === undefined || thumbNo === no)) { cv.getContext('2d').drawImage(thumb, 0, 0, cv.width, cv.height); cv.shows = thumb; }
  }
  late.add(() => fillIn());
  return {
    css(s) { s = String(s).replace(/@(keyframes|media)/g, '\u0001$1'); if (!outside(s) && s.length < 2e5) style.textContent = s.replace(/\u0001/g, '@'); },
    // n은 화면의 번호. 번호가 바뀌면 통째로 갈아 끼워서 들어오는 움직임도 라그 화면처럼 처음부터 돈다. 갈아 끼웠으면 참
    html(s, n) {
      const next = make('div'), fresh = n !== undefined && n !== no; next.append(clean(new DOMParser().parseFromString('<body>' + String(s ?? ''), 'text/html').body));
      if (fresh) { no = n; ui.replaceChildren(...next.childNodes); } else kids(ui, next);
      fillIn(); return fresh;
    },
    clear() { no = undefined; ui.replaceChildren(); }, get no() { return no; },
    pic(s, n) { if (!/^data:image\/(webp|png|jpeg);base64,[\w+/=]+$/.test(s)) return; thumbNo = n; thumb = new Image(); thumb.onload = fillIn; thumb.src = s; },
  };
})();

// ---------- 소리 ----------
/* 관람석 소리와, 라그 화면에서 난 효과음과 노래. 라그 화면은 무슨 소리가 났는지만 알려 주고 여기서 같은 파일을 튼다.
   효과음(quiet)과 노래(hush)는 따로 끄고 켠다. 노래는 게임과 같은 연주기(bgm.js)를 쓴다 */
window.ASSET_BASE_URL ||= './assets/';
const sounds = {}, heardFiles = new Map();
let springAt = 0, audio = null, musicOut = null, song = null, tuned = { s: '', h: 0, p: 0 };
function wakeAudio() {
  if (!audio) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; audio = new C(); musicOut = audio.createGain(); musicOut.connect(audio.destination); }
  if (audio.state === 'suspended') audio.resume().catch(() => {});
}
for (const n of ['pointerdown', 'keydown']) addEventListener(n, wakeAudio, true);
function noise(n, v = 1) {
  if (quiet || document.hidden || !/^[a-z]+$/.test(n)) return;
  const first = sounds[n] ||= new Audio(D.ART + n + '.wav'), a = first.cloneNode(); a.volume = clamp(v * .5, 0, 1); a.play().catch(() => {});
}
// 게임 효과음. 처음 듣는 소리는 읽어 오느라 한 번 늦으므로, 너무 늦었으면 내지 않고 다음부터 낸다
function effect(name, v) {
  if (quiet || document.hidden || !audio || audio.state !== 'running' || typeof name !== 'string' || !/^\w+(\/\w+)*$/.test(name)) return;
  let f = heardFiles.get(name); const at = now();
  if (!f) {
    if (heardFiles.size > 160) return;
    heardFiles.set(name, f = { buffer: null });
    f.ready = fetch('assets/' + name + '.wav').then(r => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then(d => audio.decodeAudioData(d)).then(b => { f.buffer = b; }).catch(() => {});
  }
  const play = () => { if (!f.buffer || now() - at > 350) return; const s = audio.createBufferSource(), g = audio.createGain(); s.buffer = f.buffer; g.gain.value = clamp(+v || 0, 0, 1.2) * .8; s.connect(g).connect(audio.destination); s.start(); };
  if (f.buffer) play(); else f.ready.then(play);
}
function music() {
  if (!audio || !window.BGM) return;
  const want = !hush && welcome && !form.open && window.BGM.on(tuned.s) ? tuned.s : '';
  if ((song?.id || '') !== want) { song?.stop(); song = want ? window.BGM.player(audio, musicOut, want, tunes) : null; }
  if (!song || audio.state !== 'running') return;
  musicOut.gain.value = mini.quiet ? 0 : tuned.p ? .15 : .33;
  tunes.foes = tuned.h ? [{ boss: tuned.h === 2, hp: 1 }] : [];
  song.pump({ hype: false, rage: false, calm: false, drag: false, still: !!tuned.p });
}
const tunes = { state: 'play', foes: [], wx: null, tension: 0 };
// 쿠션에서 튕기는 소리. 남의 것은 작게, 너무 자주 나지 않게
function spring(mine) { const at = now(); if (!mine && at - springAt < 260) return; springAt = at; noise('spring', mine ? .6 : .16); }

// ---------- 내 추랑이 ----------
const held = { left: false, right: false, down: false };
let jumpAt = -99, sentAt = 0, sentAs = '', slip = { x: 0, y: 0 }, shown = null, wasOwn = true;
const mighty = () => god.till > now(), riding = () => !!me.no && help.by === me.no, steering = () => riding() || mighty() && god.me;
const can = () => welcome && !!mode.m && mode.m !== 'watch' && !(mode.p && me.on) && $('picker').hidden;
const healing = () => Math.max(0, me.healAt - now());
// 내 편의 물건 넷. 고른 것이 맨 앞이다. X와 C가 앞의 둘, V를 누르면 뒤의 둘로 바뀐다
const kit = () => { const side = ITEMS[me.base].side; return [me.base, ...Object.keys(ITEMS).filter(id => id !== me.base && ITEMS[id].side === side)]; };
const slot = n => kit()[(me.page * 2 + n) % 4];
// 무대에서 물건을 쓴다. 순서도 차례도 없이 그 물건의 쿨타임만 끝났으면 된다
function use(id) {
  const b = me.b;
  if (!can() || !me.on || mode.sc) return;
  if (!me.free || !mighty() && me.cools[id] > 0) { dock.deny(id); return; }
  me.emote = 0;
  if (post(['x', id, r1(b.x), r1(b.y), b.dir, me.epoch], 1500, () => { me.cools = {}; }) && !mighty()) { me.of = ITEMS[id].cool; for (const n in ITEMS) me.cools[n] = me.of; }      // 하나를 쓰면 모두 쉰다
  dock.tick();
}
const inBoss = () => mode.m === 'stage' && !!mode.bs;
// X와 C. 무대에서도 관람석에서도 지금 고른 내 기술 둘을 쓴다
function skill(n) { if (me.on) use(slot(n)); else order(AS[slot(n)]); }
function flipKit() { if (!can()) return; me.page = 1 - me.page; noise('swap', .5); dock.paint(); }
function bump() {
  const b = me.b, t = Y.clock(), p = me.p;
  if (!can()) return;
  if (!me.on) { if (t - me.dashAt < S.cool || Y.hard(p) || p.hide) return; me.dashAt = t; Y.play(p, 'shove'); send(['z', r1(p.b.x), r1(p.b.y), p.act.dir]); return; }
  if (mode.sc || !me.free || !mighty() && me.tired > 0) return;
  me.emote = 0; if (send(['z', r1(b.x), r1(b.y), b.dir, me.epoch])) me.tired = BUMP.cool;
  dock.tick();
}
// 대시. 라그처럼 앞으로 훅 나간다. 관람석에서는 부딪치기와 같다
function dash() {
  const b = me.b, t = Y.clock();
  if (!me.on) { bump(); return; }
  if (!can() || mode.sc || !me.free || !mighty() && t - me.dashAt < 42) return;
  me.dashAt = t; me.emote = 0; if (held.left !== held.right) b.dir = held.left ? -1 : 1;
  b.vx = b.dir * 8.4; b.fling = 9; if (!b.ground) b.vy = Math.min(b.vy, -.6); noise('leap', .5);
}
// 제가 가겠습니다. 한 번 더 누르면 줄에서 빠진다
function rise() {
  if (!can() || !inBoss() || me.on || ups.c.includes(me.no) || !me.up && !mighty() && healing() > 400) return;
  if (post(['u', me.up ? 0 : 1], 6000, () => { if (!me.on) me.up = ups.l.includes(me.no); card(); })) { me.up = !me.up; me.upAt = now(); }
  card();
}
let lastMood = 1;
function mood(n) {
  const t = Y.clock();
  if (!can() || n < 1 || n > 4) return;
  lastMood = n; $('moods').classList.remove('open');
  if (me.on) { if (!me.free) return; me.emote = n; me.emoteAt = t; } else { if (Y.hard(me.p)) return; me.p.emote = n; me.p.emoteAt = t; me.p.act = null; }
  send(['e', n]);
}
// F: 감정 표현 칸을 연다. 열린 채로 또 누르면 방금 한 것을 한다
function moods() {
  if (!can()) return;
  const row = $('moods'); if (row.classList.contains('open')) { mood(lastMood); return; }
  row.classList.add('open'); clearTimeout(moods.hide); moods.hide = setTimeout(() => row.classList.remove('open'), 4000);
}

// ---------- 빙의와 신의 손 ----------
/* help: 라그의 도움 요청(till까지)과 지금 빙의한 사람(by, left까지). god: 신의 손(till까지), me 불러낸 추랑이가 나와 있는가, groups 쓸 수 있는 명령.
   빙의한 동안과 불러낸 추랑이가 나와 있는 동안은 키를 그대로 라그 화면에 보낸다. 차례는 host.js의 RIDE와 같다 */
const RIDE = ['left', 'right', 'down', 'jump', 'bump', 'skill', 'skill2', 'dash', 'swap'];
let bits = 0, rideSeq = 0, rideAt = 0;
function steer(tap = 0) { rideAt = now(); send(['r', ++rideSeq, bits, tap]); }
function answer() { if (help.n && !help.by && help.till > now() && ITEMS[me.base].side === 'ally') post(['h'], 4000); }
function command(cmd, x) { if (mighty()) post(['G', cmd, x ?? null, gods.words()], 4000); }

function tick(t) {
  const live = can(), k = { left: held.left && live, right: held.right && live, down: held.down && live, jump: false, drop: false }, wants = live && t - jumpAt < 7;
  if (steering() && now() - rideAt > 150) steer();
  if (!mode.p) for (const n in me.cools) if (me.cools[n] > 0) me.cools[n]--; if (me.tired > 0) me.tired--;
  if (me.on) {
    const b = me.b; me.px = b.x; me.py = b.y; b.slow = me.slow;
    if (me.free && world) {
      if (b.ground) me.hop = 1;
      if (mode.sc) k.left = k.right = false;
      else if (wants && b.ground) { if (k.down && b.y < world.floor - 1) k.drop = true; else k.jump = true; jumpAt = -99; }
      else if (wants && me.hop > 0) { me.hop--; jumpAt = -99; b.vy = -N.jump * .92; b.fling = 0; noise('leap', .4); }      // 공중에서 한 번 더
      B.walk(b, k, world);
      if (me.emote && (Math.abs(b.vx) > .5 || !b.ground || t - me.emoteAt > B.lasts(me.emote))) me.emote = 0;
    }
  } else {
    const p = me.p, b = p.b, stuck = Y.hard(p);
    // ↓를 누르고 있으면 멈춰서 앉는다. 앉은 뒤에는 움직일 때까지 앉아 있는다
    if (k.down && !stuck) { k.left = k.right = false; if (b.ground && Math.abs(b.vx) < .5 && !(b.press > 0) && p.emote !== 4) { p.emote = 4; p.emoteAt = t; } }
    if (wants && (stuck || b.ground)) { k.jump = true; if (!stuck) jumpAt = -99; }
    p.keys = (k.left ? 1 : 0) | (k.right ? 2 : 0);
    const news = Y.step(p, t, k);
    if (news === 'free') jumpAt = -99; if (news === 'press') spring(true); if (news) sentAs = '';
  }
  slip.x *= .8; slip.y *= .8;
  for (const g of who.values()) if (g.no !== me.no && !onStage.has(g.no) && Y.step(g.p, t) === 'press') spring(false);
  for (const o of toys) { o.vy += .13; o.x += o.vx; o.y += o.vy; o.rot += o.vx * .06 + .015; }
  if (crate) { crate.x = clamp(crate.x + crate.vx, Y.BOX.from, Y.BOX.to); crate.vx *= .9; }
  const { ribbon: r, mat: m, pail: q } = yard;
  if (r) { r.vy = Math.min(4, r.vy + .16); r.y = Math.min(Y.FLOOR - 12, r.y + r.vy); }
  if (m) m.x += (m.to - m.x) * .24;
  if (q) { q.x += q.vx; q.rot += q.vx * .07; q.off *= .84; if (q.y < Y.FLOOR) q.y = Math.min(Y.FLOOR, q.y + 2.4); if (q.x < Y.LEFT || q.x > Y.RIGHT) { q.x = clamp(q.x, Y.LEFT, Y.RIGHT); q.vx *= -.94; } }
  Y.tick(); encore.tick(); report();
}
// 내 자리를 알린다. 라그 화면도 같은 규칙으로 걸리므로 자주 보낼 필요는 없다
function report() {
  const at = now(), on = me.on;
  if (!welcome || !on && (mode.m === 'watch' || !mode.m || me.p.hide || Y.hard(me.p))) return;          // 넘어지거나 달려드는 동안은 라그 화면도 같은 몸짓을 하고 있다
  const b = on ? me.b : me.p.b, live = can() && !(on && (me.hold || mode.sc)), keys = live ? (held.left ? 1 : 0) | (held.right ? 2 : 0) | (held.down && on ? 4 : 0) : 0, em = on ? me.hold ? -1 : me.emote : me.p.emote;
  const as = [on, on ? keys : me.p.keys, b.dir, b.ground, em, on ? me.epoch : me.ep, b.press > 0, b.fling > 0].join(), moving = Math.abs(b.vx) > .3 || !b.ground, gap = at - sentAt;
  if (!(as !== sentAs && gap > 34 || moving && gap > (on ? 100 : room?.direct ? 110 : 230) || gap > (on ? 700 : 2600))) return;
  sentAs = as; sentAt = at;
  const spot = [r1(b.x), r1(b.y), r2(b.vx), r2(b.vy), b.dir, b.ground ? 1 : 0];
  send(on ? ['m', ...spot, me.epoch, em, keys] : ['b', ...spot, me.p.keys & 3, em, b.fling | 0, b.press | 0, me.ep]);
}
function ownPose(m) {
  const b = me.b, t = Y.clock();
  let cell = me.emote ? B.emote(me.emote, t - me.emoteAt) : B.cell(b, Math.floor(t)), props = [];
  if (me.hold && b.ground && Math.abs(b.vx) < .5) { me.holdAt ||= t; [cell, props] = B.raise(me.item, t - me.holdAt); }
  if (!me.hold) me.holdAt = 0;
  return { x: me.px + (b.x - me.px) * lag, y: me.py + (b.y - me.py) * lag, cell, dir: b.dir, k: m.k, alpha: m.alpha, rot: 0, hide: false, props: props.concat(m.hide ? [] : m.props.filter(p => p[0] === 'props1' && p[1] === 15)) };
}
// 받은 장면에 나오는 시청자 추랑이. 내 것은 받은 자리가 아니라 지금 내가 움직인 자리에 그린다
const spots = new Map();
function onGuest(c, no, m) {
  const g = who.get(no);
  if (!g) return;
  if (no === me.no && me.on) {
    const own = me.free || now() < me.switchAt;
    if (own) m = ownPose(m);
    if (own !== wasOwn) { slip = shown ? { x: clamp(shown.x - m.x, -140, 140), y: clamp(shown.y - m.y, -110, 110) } : { x: 0, y: 0 }; wasOwn = own; }
    m.x += slip.x; m.y += slip.y; shown = { x: m.x, y: m.y };
  }
  const q = c.getTransform(), u = c.canvas.width / 640;
  spots.set(no, [(q.a * m.x + q.c * m.y + q.e) / u, (q.b * m.x + q.d * m.y + q.f) / u]);
  PAINT.guest(c, g.look, no === me.no ? m : { ...m, alpha: (m.alpha ?? 1) * .35 });      // 나 말고 다른 추랑이는 비치게
}

// ---------- 그리기 ----------
const game = $('game').getContext('2d'), top = $('top').getContext('2d'), art = {};
for (const n of ['room', 'rag', 'logo']) { art[n] = new Image(); art[n].src = 'assets/show/room/' + n + '.png'; }
function wipe() { game.setTransform(2, 0, 0, 2, 0, 0); game.globalAlpha = 1; game.globalCompositeOperation = 'source-over'; game.filter = 'none'; game.imageSmoothingEnabled = true; game.imageSmoothingQuality = 'high'; game.clearRect(0, 0, 640, 360); }
// 방송을 켜기 전에는 라그의 방송실이 보인다
function lobby() {
  const c = game, ok = i => i.complete && i.naturalWidth > 0;
  wipe();
  if (ok(art.room)) c.drawImage(art.room, 0, 0, 640, 360);
  if (ok(art.rag)) { const w = art.rag.naturalWidth / 3, h = art.rag.naturalHeight / 2, i = now() % 3700 < 130 ? 1 : 0; c.drawImage(art.rag, i * w, 0, w, h, 238, 140, 168, 184); }
  if (ok(art.logo)) c.drawImage(art.logo, 228, 3, 186, 69.75);
}
// 라그의 무대. 장면이 끊겼으면 마지막 사진을 대신 보여 준다. 방송 화면이 막 열려 첫 장면이 오는 중이면 앞 화면을 잠깐 그대로 둔다
let drew = false;
function scene(at) {
  if (eyes.dark && still && at - still.at < 6000) { drew = true; wipe(); game.drawImage(still.pic, 0, 0, 640, 360); return true; }
  drew = player.draw(game, at);
  if (drew) return !eyes.dark;
  if (at - playAt < 2500) return true;
  wipe(); game.fillStyle = '#0d1124'; game.fillRect(0, 0, 640, 360);
  return false;
}
// 관람석 한가운데에 뜨는 글
function label(clear) {
  const q = yard.slow;
  if (cut) return T.cutOff;
  if (mode.p === 2) return T.hiddenStage;
  if (mode.p && mode.m !== 'lobby') return '잠시 멈춤';
  if (!clear && mode.m && mode.m !== 'lobby' && now() - welcomeAt > 1500) return T.slowStage;
  if (q.g === 'tail' && q.h === me.no && !me.on) return q.w < 0 ? T.toLeft : T.toRight;
  return mode.va ? T.absent : String(mode.lb || '');
}
let last = now(), lag = 0;
function frame() {
  requestAnimationFrame(frame);
  const at = now(); lag = Math.min(8, lag + (at - last) * .06); last = at;
  if (form.open) { lag = 0; form.draw(); return; }
  if (!$('picker').hidden) sheet.shot?.draw();
  while (lag >= 1) { lag--; tick(Y.clock()); }
  const t = Y.clock(), q = yard;
  spots.clear(); due(at);
  let clear = true;
  if (mini.frame()) clear = true; else if (playing) clear = scene(at); else lobby();
  sting.tick(at);
  notes = notes.filter(o => t - o.at < o.life);
  const list = [...who.values()].filter(g => g.no !== help.by && !mini.away(g.no) && (g.no === me.no ? !me.on : !onStage.has(g.no))), zones = mode.z.map(([x, w, text]) => ({ x, w, label: String(text || ''), n: 0 })), waited = mode.lb === T.waited;
  for (const z of zones) z.n = list.filter(g => Math.abs(g.p.b.x - z.x) < z.w / 2 + 3).length;
  if (mode.va) zones.push({ x: 594, w: 46, n: 0, label: '' });                    // 관람석 1번의 빈자리
  for (const g of who.values()) { g.dim = waited && g.played > 0; g.lid = q.slow.g === 'tail' && q.slow.h === g.no; }
  Y.draw(top, { t, mix: clamp(lag, 0, 1), mode: mode.m || 'lobby', seated: mode.m === 'watch', list, me: me.no, called: mode.cl, zones, box: mode.m === 'lobby' ? crate : null, toys, notes, label: label(clear),
    yard: { ...q.slow, r: q.ribbon ? [q.ribbon.x, q.ribbon.y] : 0, m: q.mat ? [q.mat.x, q.mat.s] : 0, b: q.pail ? [q.pail.x + q.pail.off, q.pail.y, q.pail.rot] : 0 },
    stage: mode.m !== 'stage' || mode.sc || mode.p ? [] : [...spots].filter(([no]) => who.has(no) && no !== help.by).map(([no, [x, y]]) => { const g = who.get(no), s = onStage.get(no), mine = no === me.no; return { no, name: g.name, side: ITEMS[s?.item || g.item]?.side || g.side, x, y, me: mine, hearts: mine ? me.hearts : s?.hearts ?? N.hearts, crack: mine ? me.crackAt ?? -999 : s?.crack ?? -999, say: g.say }; }) });
  encore.draw(top);
  if (at - gaugeAt > 90) { gaugeAt = at; panel.tick(); dock.tick(); calls(); music(); }
}
let gaugeAt = 0;

// ---------- 물건 넣기 ----------
let ask = null;                                                                // 지금 묻는 것 {text, yes, run, no}
const nameOf = no => who.get(no)?.name || '';
const folded = () => mode.m !== 'room' && mode.m !== 'stage', barred = gift => inBoss() && !!GIFTS[gift].room;
const resting = () => mighty() ? 0 : Math.max(0, me.rest.till - now());
const unsent = gift => posts.some(o => o.what[0] === 'o' && o.what[1] === gift && now() - o.born > 900);      // 눌렀는데 아직 답이 없다
function order(gift) {
  if (!me.no || mini.on) return;
  if (barred(gift)) { panel.say(T.notBoss); dock.deny(gift); return; }
  if (resting() > 0) { dock.deny(gift); return; }
  const x = Math.round(clamp(me.p.b.x + (Math.random() - .5) * 60, 70, 570)), ms = GRADES[GIFTS[gift].grade].cool, away = !welcome;
  if (!post(['o', gift, x], 25000, () => { early(gift); panel.say(T.unsent); dock.deny(gift); })) { panel.say(T.cutOff); return; }
  // 라그 화면까지 갔다 오는 답(did)을 기다리지 않는다. 싸우지 않는 화면이면 물건을 바로 띄우고, 싸우는 중이면 무대로 던져 올린다. 끊긴 사이에 누른 것은 이어지면 간다
  if (away) panel.say(T.sendLater); else if (mode.en) { tossed.push({ gift, at: now() }); cast(gift, me.no, x); } else if (folded()) return; else if (!me.on) { Y.drop(gift, x, me.p, true); noise('leap', .4); }
  me.rest = { till: now() + (mighty() ? 0 : ms), of: ms };
  dock.tick();
}
const panel = (() => {
  const root = $('line'), head = make('div', 'head'), title = make('b'), clock = make('em'), sub = make('p', 'sub'), list = make('ol'), said = make('p', 'said'), asks = make('div', 'ask'), foot = make('div', 'foot'), again = make('button', '', T.reconnect);
  let sig = '', saidUntil = 0;
  head.append(title, clock); foot.append(again); root.append(head, sub, asks, said, list, foot);
  again.onclick = () => room?.scan();
  function person(no) { const g = who.get(no), e = make('span', no === me.no ? 'me' : '', g?.name || ''); if (g?.prize) e.append(pict(g.prize, 'won')); return e; }
  // 지금 들어가 있는 물건들. 보스방에서는 올라갈 사람들
  function rows() {
    list.textContent = '';
    if (inBoss()) ups.l.slice(0, 4).forEach((no, i) => { const li = make('li', 'one' + (no === me.no ? ' mine' : '')); li.append(make('em', '', i + 1), person(no)); list.append(li); });
    if (folded()) return;
    line.l.slice(0, 8).forEach(([gift, no]) => {
      const o = GIFTS[gift], li = make('li', no === me.no ? 'mine' : ''), text = make('div'), names = make('p');
      li.style.setProperty('--side', SIDES[o.side].color); names.append(person(no)); text.append(make('b', '', o.name), names); li.append(pict(gift), text); list.append(li);
    });
  }
  function paint() {
    const key = JSON.stringify([mode.m, mode.bs, cut, line.l, ups.l, ups.c, onStage.size, me.no, ask?.text, [...who.values()].map(g => [g.no, g.name, g.prize]), icons.size]);
    tick();
    if (key === sig) return;
    sig = key; rows();
    asks.textContent = ''; asks.hidden = !ask;
    if (ask) { const o = ask, yes = make('button', 'yes', o.yes), no = make('button', '', o.no); yes.onclick = () => { ask = null; o.run(); card(); }; no.onclick = () => { ask = null; o.skip?.(); card(); }; asks.append(make('p', '', o.text), yes, no); }
    foot.hidden = !cut;
  }
  function tick() {
    const next = ups.c[0] || ups.l[0], text = now() < saidUntil ? said.dataset.text : '', game = !cut && mini.on ? mini.status() : null;
    write(title, game ? game.title : cut ? T.cutOff : inBoss() ? next ? fill(ups.c.length ? T.toWall : T.nextUp, { 이름: nameOf(next) }) : T.goUp : T.running);
    write(clock, !cut && inBoss() ? onStage.size + ' / ' + N.stage : '');
    write(sub, game ? game.sub : cut || inBoss() ? '' : !folded() ? line.l.length ? '' : T.canSend : mode.lb || T.notNow);
    write(said, text); said.hidden = !text;
  }
  return { paint, tick, say(text) { said.dataset.text = text; saidUntil = text ? now() + 3200 : 0; tick(); } };
})();

// ---------- 화면 아래의 단추들 ----------
const shake = el => { el.classList.remove('deny'); void el.offsetWidth; el.classList.add('deny'); };
const secs = ms => (ms > 9500 ? Math.ceil(ms / 1000) : (Math.ceil(ms / 100) / 10).toFixed(1)) + '초';
const dock = (() => {
  const root = $('dock'), gifts = $('gifts'), boss = $('boss'), all = {}, tools4 = [], LABEL = '1234567890-=';
  Object.entries(GIFTS).forEach(([id, o], i) => {
    const b = make('button', 'gift'), pic = pict(id), mark = make('u'), bar = make('i', 'cool'), g = GRADES[o.grade];
    b.style.setProperty('--side', SIDES[o.side].color); b.title = o.line; b.append(pic, make('em', '', g.name + ' · ' + g.wait), make('b', '', o.name), make('kbd', '', LABEL[i]), mark, bar);
    b.onclick = () => order(id); b.onpointerenter = e => { if (e.pointerType === 'mouse') hint.about(id); }; b.onpointerleave = () => hint.about('');
    gifts.append(b); all[id] = { b, pic, mark, bar, key: b.querySelector('kbd'), n: LABEL[i] };
  });
  const act = (cls, run, name) => { const b = make('button', 'act ' + cls), text = make('div'), title = make('b', '', name), sub = make('span'); text.append(title, sub); b.append(text); b.onclick = run; boss.append(b); return { b, title, sub }; };
  const up = act('up', rise, T.goUp);
  for (let i = 0; i < 4; i++) { const o = act('item', () => use(kit()[i]), ''), pic = make('canvas'), bar = make('i', 'cool'), key = make('kbd'); pic.width = pic.height = 184; o.b.prepend(pic); o.b.append(bar, key); tools4.push({ ...o, pic, bar, key, drew: '' }); }
  const hit = act('hit', bump, T.bump), down = act('down', () => post(['d'], 3000), T.goDown);
  function paint() {
    const own = gods.away;
    gifts.hidden = own || me.on || mini.on; boss.hidden = own || mini.on || !me.on && !inBoss(); root.classList.toggle('fold', folded());
    for (const [id, o] of Object.entries(all)) if (!o.pic.style.backgroundImage) o.pic.style.backgroundImage = icon(id);
    for (const [id, o] of Object.entries(all)) { const n = [0, 1].findIndex(i => AS[slot(i)] === id); write(o.key, o.n + (n < 0 ? '' : ' · ' + 'XC'[n])); }
    if (!me.on && !inBoss()) { tick(); return; }
    up.b.hidden = me.on; for (const o of [hit, down, ...tools4]) o.b.hidden = !me.on;
    kit().forEach((id, i) => {
      const o = tools4[i], key = id + PAINT.ready(PAINT.image(ITEMS[id].pic[0])), at = Math.floor(i / 2) === me.page ? i % 2 : -1;
      if (key !== o.drew) { o.drew = key; drawItem(o.pic, id); }
      o.b.style.setProperty('--side', SIDES[ITEMS[id].side].color); write(o.title, ITEMS[id].name); write(o.key, at < 0 ? 'V' : 'XC'[at]); o.b.classList.toggle('ready', at >= 0);
    });
    tick();
  }
  function tick() {
    if (!me.on) {
      for (const [id, o] of Object.entries(all)) { const left = resting(); o.b.style.opacity = barred(id) ? .35 : ''; write(o.mark, unsent(id) ? T.sending : left > 0 ? secs(left) : me.held === id ? T.heldMark : ''); o.b.classList.toggle('cold', left > 0); o.bar.style.transform = 'scaleX(' + (left > 0 ? clamp(1 - left / me.rest.of, 0, 1) : 0) + ')'; }
      if (!inBoss()) return;
    }
    if (me.on) {
      kit().forEach((id, i) => { const o = tools4[i], left = mighty() ? 0 : me.cools[id] || 0; write(o.sub, left > 0 ? secs(left / .06) : ITEMS[id].title); o.b.classList.toggle('cold', left > 0); o.bar.style.transform = 'scaleX(' + (left > 0 ? clamp(1 - left / (me.of || ITEMS[id].cool), 0, 1) : 1) + ')'; });
      hit.b.classList.toggle('cold', me.tired > 0 && !mighty());
      return;
    }
    const heal = mighty() ? 0 : healing(), climbing = ups.c.includes(me.no), place = ups.l.indexOf(me.no);
    write(up.title, climbing ? fill(T.toWall, { 이름: self.name.trim() }) : heal > 400 ? fill(T.healing, { 시간: Math.ceil(heal / 1000) + '초' }) : me.up ? T.waitUp + (place > 0 ? ' · ' + (place + 1) + '번째' : '') : me.rode ? T.upAgain : T.goUp);
    write(up.sub, climbing || heal > 400 ? '' : me.up ? T.cancelUp : 'E · ' + (onStage.size >= N.stage ? T.fullStage : ITEMS[me.base].name));
    up.b.classList.toggle('waiting', me.up || climbing); up.b.classList.toggle('cold', heal > 400);
  }
  late.add(() => { for (const o of tools4) o.drew = ''; });
  return { paint, tick, deny(id) { const i = kit().indexOf(id), el = all[id]?.b || tools4[i]?.b; if (el) shake(el); } };
})();

// 신의 손: 조종모드의 명령을 묶음별로 펼친다. 첫 칸은 원래 쓰던 물건 단추
const gods = (() => {
  const root = $('gods'), tabs = make('div', 'tabs'), grid = make('div', 'cmds'), input = make('input'); let at = 0, made = null, aim = '';
  input.maxLength = 28; input.placeholder = '적을 말'; input.onkeydown = input.onkeyup = e => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') input.blur(); }; input.onfocus = () => release();
  const OWN = [[T.godPuppet, [['me_spawn', '🐶', '불러내기'], ['me_leave', '👋', '들여보내기'], ['prop_glove', '🧤', '고무장갑'], ['prop_bucket', '🪣', '양동이'], ['prop_water', '💧', '물병'], ['prop_gift', '🎁', '가짜 선물'], ['prop_camera', '📷', '사진기'], ['prop_stick', '🥢', '효자손'], ['prop_flag', '🏳️', '흰 깃발'], ['prop_lunch', '🍱', '도시락']]]];
  const groups = () => [['내 물건', []], ...OWN, ...god.groups];
  function fillGrid() {
    const all = groups(); at = Math.min(at, all.length - 1); grid.textContent = ''; grid.hidden = !at;
    [...tabs.children].forEach((b, i) => b.classList.toggle('on', i === at));
    if (all[at][1].some(([cmd]) => cmd === 'say')) grid.append(input);
    for (const [cmd, pic, name] of all[at][1]) { const b = make('button', aim === cmd ? 'on' : ''); b.append(make('i', '', pic), name); b.onclick = () => { if (cmd.startsWith('parcel_')) { aim = aim === cmd ? '' : cmd; if (aim) tip('떨어뜨릴 자리를 화면에서 누르세요.'); fillGrid(); } else command(cmd); }; grid.append(b); }
  }
  function paint() {
    const on = mighty() && !mini.on; root.hidden = !on; $('show').classList.toggle('mighty', on);
    if (!on) { if (made) { made = null; at = 0; aim = ''; } return; }
    if (made !== god.groups) { made = god.groups; tabs.textContent = ''; groups().forEach(([name], i) => { const b = make('button', '', name); b.onclick = () => { at = i; aim = ''; fillGrid(); dock.paint(); }; tabs.append(b); }); if (!at) at = 1; fillGrid(); }
  }
  root.append(tabs, grid);
  // 화면 위에서 끌면 라그든 몹이든 잡아 끈다. 택배를 골랐으면 누른 자리에 떨어진다
  const show = $('show'), spot = e => { const r = $('game').getBoundingClientRect(); return [r2((e.clientX - r.left) / r.width * 100) / 100, r2((e.clientY - r.top) / r.height * 100) / 100]; };
  let drag = 0, dragAt = 0;
  show.addEventListener('pointerdown', e => { if (!mighty() || mini.on || e.button > 0 || e.target.closest('button')) return; const [x, y] = spot(e); if (y > 1) return; e.preventDefault(); if (aim) { command(aim, x); aim = ''; fillGrid(); return; } drag = e.pointerId + 1; show.setPointerCapture?.(e.pointerId); send(['P', x, y, 1]); });
  show.addEventListener('pointermove', e => { if (drag !== e.pointerId + 1 || now() - dragAt < 45) return; dragAt = now(); send(['P', ...spot(e), 1]); });
  for (const n of ['pointerup', 'pointercancel']) show.addEventListener(n, e => { if (drag !== e.pointerId + 1) return; drag = 0; send(['P', ...spot(e), 0]); });
  return { paint, words: () => input.value.trim(), get away() { return mighty() && at > 0; } };
})();
// 화면 위쪽에 뜨는 알림: 라그의 도움 요청, 빙의한 남은 시간, 신의 손
const calls = (() => {
  const root = $('call'), text = make('b'), go = make('button', '', T.possess + ' Q'); let was = false;
  go.onclick = answer; root.append(text, go);
  return function tick() {
    const t = now(), ride = riding(), plead = !ride && help.n && !help.by && help.till > t && welcome && ITEMS[me.base].side === 'ally', power = mighty();
    root.hidden = !(ride || plead || power); go.hidden = !plead; root.classList.toggle('ride', ride);
    write(text, ride ? T.driving + ' ' + secs(Math.max(0, help.left - t)) : plead ? T.plea + ' ' + Math.ceil((help.till - t) / 1000) + '초' : power ? T.god + ' ' + Math.ceil((god.till - t) / 1000) + '초' : '');
    if (power !== was) { was = power; release(); card(); }
  };
})();
const hint = (() => {
  const el = $('hint'); let gift = '', typing = false, sig = '';
  function paint() {
    const o = GIFTS[gift], g = GAMES[yard.slow.g], play = mini.hint();
    let name = '', text = T.rowKeys, keys = true;
    if (typing) text = T.chatKeys; else if (play) { [name, text] = play; keys = false; } else if (riding()) { name = T.driving; text = T.drivingKeys; } else if (o) { name = o.name; text = o.line; keys = false; } else if (me.on) text = T.keys; else if (mode.m === 'watch') { text = mode.lb || T.notNow; keys = false; } else if (g) { name = g.name; text = g.line; keys = false; }
    if (name + text === sig) return;
    sig = name + text; el.textContent = ''; el.classList.toggle('keys', keys); if (name) el.append(make('b', '', name)); el.append(text);
  }
  return { paint, about(id) { gift = id; paint(); }, typing(yes) { typing = yes; paint(); } };
})();

// ---------- 옆 칸: 내 형편, 채팅 ----------
function card() {
  const g = who.get(me.no), photo = PAINT.photo(self.look), badge = $('badge');
  if (photo) $('face').style.backgroundImage = 'url(' + photo + ')';
  write($('name'), self.name.trim()); badge.textContent = me.on ? T.stage + ' ' : T.row;
  if (me.on) for (let i = 0; i < N.hearts; i++) badge.append(make('i', i < me.hearts ? '' : 'gone'));
  if (g?.prize) badge.append(pict(g.prize, 'won'));
  if (me.mute) badge.append(' · ' + T.muted);
  if (room?.direct) badge.append(' · 바로 연결됨');
  $('play').dataset.mode = me.on ? 'on' : mode.m || 'lobby';
  tools.paint(); chat.paint(); gods.paint(); dock.paint(); panel.paint(); hint.paint();
}
const tools = (() => {
  const root = $('tools'), dress = make('button', '', T.dress), change = make('button', '', T.swapItem), loud = make('button'), tune = make('button'), fast = make('button'), out = make('button', '', '나가기');
  dress.onclick = () => sheet.open('dress');
  change.onclick = () => sheet.open('item');
  loud.onclick = () => { quiet = !quiet; box.set('rag-guest-quiet', quiet); paint(); };
  tune.onclick = () => { hush = !hush; box.set('rag-guest-nosong', hush); music(); paint(); };
  const set = yes => { agree = yes; box.set('rag-guest-fast', agree); wire(); card(); };
  const offer = () => { ask = { text: '빠른 연결을 켜면 화면이 거의 안 밀립니다. 대신 라그가 내 인터넷 주소를 알 수 있습니다.', yes: '켜기', no: T.stay, run: () => set(true), skip: () => set(false) }; };
  fast.onclick = () => { if (agree) set(false); else { offer(); card(); } };
  out.onclick = () => { send(['q']); const r = room; room = null; turn++; welcome = false; setTimeout(() => r?.stop(), 400); form.show(); music(); };
  root.append(loud, tune, change, dress, fast, out);
  function paint() { write(loud, '효과음 ' + (quiet ? '꺼짐' : '켜짐')); write(tune, '노래 ' + (hush ? '꺼짐' : '켜짐')); for (const [b, off] of [[loud, quiet], [tune, hush]]) { b.classList.toggle('off', off); b.setAttribute('aria-pressed', !off); } fast.hidden = !mode.far; write(fast, agree ? '빠른 연결 끄기' : '빠른 연결 켜기'); }
  return { paint, offer };
})();
EMOTES.forEach((o, i) => { const b = make('button'), pic = make('i'); b.append(pic, i + 1 + ' ' + o.name); b.onclick = () => mood(i + 1); $('moods').append(b); const paint = () => { const src = PAINT.photo(self.look, B.emote(i + 1, 12)); if (src) pic.style.backgroundImage = 'url(' + src + ')'; }; late.add(paint); paint(); });
late.add(() => { if (!form.open) card(); });

// 들어온 뒤에 물건을 바꾸거나 다시 꾸미는 창
const sheet = { shot: null, open(kind) {
  const root = $('picker'), done = make('button', 'go', '이대로'); root.textContent = ''; let part = null;
  const close = () => { root.hidden = true; sheet.shot = null; sheet.close = null; late.delete(paint); keep(); card(); }, paint = () => part.paint();
  if (kind === 'dress') { sheet.shot = preview(); part = dressing(act => { if (act) sheet.shot.act(act); paint(); }); root.append(sheet.shot.el, part.el, done); done.onclick = () => { post(['p', self.look], 12000); close(); }; }
  else { part = carrying(() => me.wants || me.base, id => { self.item = id; post(['i', id], 12000); close(); }); done.textContent = '그대로 들기'; done.onclick = close; root.append(part.el, done); }
  release(); late.add(paint); paint(); root.hidden = false; root.scrollTop = 0; sheet.close = () => done.click();
}, close: null };

const chat = (() => {
  const log = $('log'), input = $('say').querySelector('input'); let waiting = false;
  const send1 = () => { const text = input.value.trim(); input.value = ''; if (text) { if (me.mute) tip(T.youMuted); else post(['t', text.slice(0, N.chat)], 9000, () => tip(T.unsaid)); } if (!text || mode.m === 'stage' || mode.m === 'room' || mini.on && !mini.chatty) input.blur(); };
  $('say').onsubmit = e => { e.preventDefault(); if (!waiting) send1(); };
  input.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'Escape') { input.blur(); return; }
    if (e.key !== 'Enter') return;
    if (e.isComposing) { waiting = true; return; }                    // 한글을 쓰던 중이면 글자가 다 맺힌 뒤에 보낸다
    e.preventDefault(); send1();
  };
  input.onkeyup = e => e.stopPropagation();
  input.addEventListener('compositionend', () => { if (waiting) setTimeout(() => { waiting = false; send1(); }); });
  input.onfocus = () => { release(); hint.typing(true); }; input.onblur = () => hint.typing(false);
  return {
    focus: () => input.focus(), clear() { log.textContent = ''; },
    paint() { input.placeholder = me.mute ? T.youMuted : T.chat; input.disabled = me.mute; },
    add(name, text, color) {
      const near = log.scrollHeight - log.scrollTop - log.clientHeight < 60, p = make('p', name ? '' : 'note');
      if (name) { const b = make('b', '', name); b.style.color = color; p.append(b); }
      p.append(text); log.append(p); while (log.childNodes.length > 90) log.firstChild.remove();
      if (near) log.scrollTop = log.scrollHeight;
    },
  };
})();

// ---------- 다 같이 하는 미니게임 ----------
const mini = window.MINI.guest({
  send, post, me: () => me.no, name: no => who.get(no)?.name || '', look: no => who.get(no)?.look, people: () => [...who.keys()], effect, deck() { if (!audio || hush || audio.state !== 'running') return null; musicOut.gain.value = .42; return { ctx: audio, out: musicOut }; }, tip, changed: () => card(),
  talk: no => { const s = who.get(no)?.say; return s && Y.clock() - s.at < s.life ? s.text : ''; },
  canvas: $('mini'), dock: $('games'), pad: [...document.querySelectorAll('#pad button')], padBox: $('pad'), focusChat: () => chat.focus(),
});

// ---------- 입력 ----------
// 라그와 같은 키다(view.js의 KEYMAP). 거기에 도움 요청에 답하는 Q와 감정 표현 F가 더 있다
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyZ: 'bump', KeyJ: 'bump', KeyX: 'skill', KeyC: 'skill2', KeyV: 'swap', ControlLeft: 'dash', ControlRight: 'dash', KeyF: 'mood', KeyQ: 'help', KeyE: 'rise' };
// 숫자 줄: 평소에는 넣을 물건 열두 가지, 무대에서는 내 물건 넷, 감정 표현 칸이 열려 있으면 감정 표현
const DIGITS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5, Digit7: 6, Digit8: 7, Digit9: 8, Digit0: 9, Minus: 10, Equal: 11, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3, Numpad5: 4, Numpad6: 5, Numpad7: 6, Numpad8: 7, Numpad9: 8, Numpad0: 9 };
function press(act) {
  if (act === 'help') { answer(); return; }
  if (act === 'rise') { rise(); return; }
  const n = RIDE.indexOf(act);
  if (n >= 0 && steering()) { bits |= 1 << n; steer(1 << n); return; }
  if (act in held) held[act] = true; else if (act === 'jump') jumpAt = Y.clock(); else if (act === 'bump') bump(); else if (act === 'skill') skill(0); else if (act === 'skill2') skill(1); else if (act === 'swap') flipKit(); else if (act === 'dash') dash(); else if (act === 'mood') moods();
}
function lift(act) { if (act in held) held[act] = false; const n = RIDE.indexOf(act); if (n >= 0 && bits >> n & 1) { bits &= ~(1 << n); if (steering()) steer(); } }
function release() { held.left = held.right = held.down = false; mini.release(); if (bits) { bits = 0; if (steering()) steer(); } }
const typing = e => !!e.target.closest?.('input, textarea');
addEventListener('keydown', e => {
  if (form.open || typing(e) || e.metaKey || e.altKey || e.ctrlKey && !KEYS[e.code]) return;      // Ctrl은 대시라서 누른 채로 다른 키도 듣는다
  if (sheet.close) { if (e.code === 'Escape') sheet.close(); return; }
  if (e.code === 'Enter' || e.code === 'NumpadEnter') { if (e.target.closest?.('button')) return; e.preventDefault(); if (welcome) chat.focus(); return; }
  const act = KEYS[e.code], n = DIGITS[e.code], feeling = n !== undefined && $('moods').classList.contains('open');
  if (!feeling && mini.key(e.code, true, e.repeat)) { e.preventDefault(); return; }             // 하고 있는 미니게임이 먼저 듣는다
  if (act === undefined && n === undefined) return;
  e.preventDefault();
  if (e.repeat) return;
  if (act) press(act); else if (feeling) mood(n + 1); else if (me.on) { if (n < 4) use(kit()[n]); } else order(Object.keys(GIFTS)[n]);
});
addEventListener('keyup', e => { const act = KEYS[e.code]; if (typing(e)) return; mini.key(e.code, false); if (act !== undefined) lift(act); });
addEventListener('blur', release);
for (const b of document.querySelectorAll('#pad button')) {
  const act = KEYS[b.dataset.key];
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); if (!mini.key(b.dataset.key, true, false, true)) press(act); });
  for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { mini.key(b.dataset.key, false, false, true); lift(act); });
}
$('pad').addEventListener('contextmenu', e => e.preventDefault());
// 누른 단추에 초점이 남으면 Space가 그 단추를 다시 누른다
$('play').addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.closest('#say, #picker')) b.blur(); });
document.addEventListener('visibilitychange', () => { release(); send(['y', document.hidden ? 1 : 0]); if (!document.hidden) { send(['k']); last = now(); } });
addEventListener('hashchange', () => { const next = location.hash.slice(1); if (next && next !== code) { code = next; if (!form.open) { stop(); enter(); } } });

// 살아 있다는 신호와, 어긋난 것 바로잡기
setInterval(() => {
  const at = now();
  if (!room || form.open) return;
  repost(at);
  if (!welcome) { if (helloAt && at - helloAt > (refused ? 8000 : 1700)) hello(); return; }
  if (at - saidAt > 2000 || at - lagAt > 2500) { lagAt = at; send(['y', document.hidden ? 1 : 0, player.lag]); }      // 장면이 밀려서 오면 라그 화면이 덜 보낸다
  if (!seen.pics && picsAsk < 3 && at - welcomeAt > 4000 && at - askAt > 4000) { askAt = at; picsAsk++; send(['g', ['pics']]); }      // 미리 받을 그림 목록을 놓쳤다
  if (!document.hidden) look(at);
  // 라그가 빠른 연결을 켜 두었으면 한 번만 물어본다. 같은 집이라 이미 바로 이어졌으면 물을 것이 없다
  if (mode.far && agree === null && !offered && !ask && !room.direct && at - welcomeAt > 6000) { offered = true; tools.offer(); card(); }
  const odd = me.on !== onStage.has(me.no) || me.on && !me.free && at - (me.forcedAt || at) > 4500 || !me.on && me.p.hide && !me.p.act;
  if (!odd) me.lostAt = 0; else if (!me.lostAt) me.lostAt = at; else if (at - me.lostAt > 1300) { me.lostAt = 0; me.forcedAt = at; send(['w']); }
}, 400);
if (!NET.CODE.test(code)) form.show(T.oldLink);
// 로컬판에서는 처음 난 오류 한 줄을 화면 아래에 적는다
if (/^(localhost|127\.)/.test(location.hostname)) addEventListener('error', e => { if (!e.message) return; const p = make('p', '', '오류: ' + e.message + ' (' + (e.filename || '').split('/').pop().split('?')[0] + ':' + e.lineno + ')'); p.style.cssText = 'position:fixed;left:8px;bottom:4px;margin:0;font-size:12px;color:#ee9383;z-index:9'; document.body.append(p); }, { once: true });
requestAnimationFrame(frame);
})();
