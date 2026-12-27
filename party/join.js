/* 방청객 난입의 시청자 쪽. 방청 신청서(닉네임, 꾸미기)와 들어온 뒤의 화면을 맡는다.
   게임 규칙은 라그 화면에만 있다. 여기서는 받은 장면을 그리고, 내 추랑이가 걷고 뛰는 것만 먼저 움직여 보여 준다.
   장면이 늦어도 관람석은 바로 움직인다. 놓친 소식은 번호를 견주어 보고 모자란 것만 다시 달라고 한다. */
(function () {
'use strict';
const D = window.PARTY_DATA, { N, ITEMS, GIFTS, GRADES, GAMES, BUMP, SIDES, OUTFITS, HATS, COLORS, EMOTES, TEXT: T, fill, lookOf } = D, S = N.strip;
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
let quiet = !!box.get('rag-guest-quiet'), agree = box.get('rag-guest-fast');              // agree: 라그에게 내 인터넷 주소가 보여도 되는가. 아직 안 물어봤으면 null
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
const me = { no: 0, on: false, free: false, epoch: 0, ep: 0, acted: 0, item: self.item, wants: '', hearts: N.hearts, cool: 0, tired: 0, slow: false, mute: false, turn: 0, wait: false, up: false, upAt: 0, rode: false, healAt: 0, dashAt: -99,
  b: B.born(320, 200), px: 320, py: 200, p: Y.puppet(320), emote: 0, emoteAt: 0, hold: false, switchAt: 0, lostAt: 0 };
const who = new Map(), seen = {};                                              // 명단, 받은 소식의 번호
const EMPTY = { now: 0, rest: 0, of: 1, go: 0, why: '', rows: [], shut: [0, 0], at: 0 };
let mode = { m: '', on: [], z: [] }, onStage = new Map(), world = null, player = window.PARTY_TAPE.player(onGuest), notes = [], toys = [], crate = null, line = EMPTY, ups = { l: [], c: 0, sh: [0, 0] };
let yard = { slow: {}, ribbon: null, mat: null, pail: null }, still = null, eyes = { dark: false, sees: null, at: 0 };          // eyes: 무대 장면이 보이는가
const send = value => { if (!room || !welcome || !room.send(value)) return false; saidAt = now(); return true; };
function veil(text, label, run) {
  const el = $('veil'), b = el.querySelector('button'); el.hidden = !text; el.querySelector('p').textContent = text || '';
  b.hidden = !label; b.textContent = label || ''; b.onclick = run || null;
}
async function enter(moved) {
  form.hide(); if (moved !== true) chat.clear(); forget(); refused = ''; veil(T.connecting);
  if (!NET.able()) { veil('이 브라우저로는 들어갈 수 없습니다. 크롬이나 엣지에서 열어 주세요.', '신청서로', back); return; }
  const mine = ++turn, only = run => o => { if (mine === turn) run(o); };
  try {
    const got = await NET.guest(code, { state: only(linked), wide: only(hear), tape: only(watch), shot: only(snapshot), close: only(told), direct: only(() => card()) });
    if (mine === turn) room = got; else got.stop();
  } catch (e) { veil(T.oldLink, '신청서로', back); }
}
function forget() {
  Object.assign(me, { no: 0, on: false, free: false, epoch: 0, ep: 0, acted: 0, turn: 0, up: false, rode: false, healAt: 0, hold: false, emote: 0 }); who.clear(); welcome = false; cut = false; dialed = null; ask = null; pending = null;
  mode = { m: '', on: [], z: [] }; onStage = new Map(); line = EMPTY; ups = { l: [], c: 0, sh: [0, 0] }; notes = []; toys = []; crate = null; yard = { slow: {}, ribbon: null, mat: null, pail: null }; Y.clear(); reborn(''); mirror.html(''); card();
}
// 라그가 화면을 새로 열면 번호가 바뀐다. 받아 둔 번호와 장면을 모두 버린다
function reborn(b) { boot = b; for (const k in seen) delete seen[k]; player.clear(); still = null; eyes = { dark: false, sees: null, at: 0 }; }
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
const SAID = { lined: T.lined, joined: T.joined, same: T.sameLine, late: T.late, left: T.leftLine, gone: T.gone, fold: T.lineRest };
function told(o) {
  const b = me.b, t = Y.clock();
  switch (o.k) {
    case 'in': {
      const known = welcome;
      if (o.b && o.b !== boot) reborn(o.b);
      welcome = true; welcomeAt = now(); refused = ''; Object.assign(me, { no: o.no, ep: o.ep, acted: o.ep, mute: !!o.mute, on: false, free: false, turn: 0 }); if (ITEMS[o.item]) me.item = o.item;
      if (who.has(me.no)) who.get(me.no).p = me.p;                             // 명단이 먼저 와 있었으면 거기 있는 나와 지금 움직이는 나를 하나로 잇는다
      Object.assign(me.p, { act: null, hide: false }); Y.shift(me.p, clamp(+o.x || 320, Y.LEFT, Y.RIGHT), Y.FLOOR); me.p.off = { x: 0, y: 0 };
      veil('');
      if (cut) { cut = false; tip(T.backOn); } else if (!known) tip(T.entered);
      if (!known || !room.direct && now() - dialAt > 9000) { if (o.far !== undefined) mode.far = o.far; wire(true); }
      send(['y', document.hidden ? 1 : 0]); eyes.sees = null; card(); break;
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
      Object.assign(me, { on: true, epoch: o.ep, hearts: o.h, cool: o.c, slow: !!o.s, turn: o.q || 0, wait: !!o.bf, wants: news && me.item !== o.i ? '' : me.wants, item: ITEMS[o.i] ? o.i : me.item, lostAt: 0 });
      if (o.f) {
        // 같은 번호로 다시 온 것은 형편만 바뀐 것이라 자리는 그대로 둔다
        if (news && me.free) { slip.x += clamp(b.x - o.x, -140, 140); slip.y += clamp(b.y - o.y, -110, 110); }
        if (news || !me.free) { Object.assign(b, { x: o.x, y: o.y, vx: o.vx, vy: o.vy, dir: o.d, ground: false, roll: 0 }); me.px = b.x; me.py = b.y; me.emote = 0; }
        me.free = true; if (!me.told) { me.told = true; tip(T.yours); }
      } else { if (me.free) me.switchAt = now() + player.late; me.free = false; me.emote = 0; me.forcedAt = now(); }
      card(); break;
    }
    // 관람석에 있는 나
    case 'row': {
      if (o.ep > me.ep || me.on && me.acted !== o.ep) { me.ep = o.ep; me.p.act = null; Y.shift(me.p, clamp(+o.x || 320, Y.LEFT, Y.RIGHT), Y.FLOOR); me.p.off = { x: 0, y: 0 }; Object.assign(me.p.b, { vx: 0, vy: 0, ground: true, press: 0, fling: 0 }); }
      Object.assign(me, { on: false, free: false, turn: 0, hold: false, up: !!o.up, healAt: now() + (+o.heal || 0) }); if (!me.p.act) me.p.hide = !!o.hide;
      if (me.wants) { me.item = me.wants; me.wants = ''; }
      card(); break;
    }
    case 'next': if (ITEMS[o.i]) { if (me.on) { me.wants = o.i; tip('내려갔다 다시 올라가면 ' + ITEMS[o.i].name + (closed(ITEMS[o.i].name) ? '을' : '를') + ' 듭니다.'); } else { me.item = o.i; me.wants = ''; } card(); } break;
    // 줄 서기에 대한 답
    case 'did': pending = null; if (o.w === 'ask' && GIFTS[o.i]) moveTo(o.i); else { ask = null; panel.say((SAID[o.w] || '') + (['lined', 'joined', 'late'].includes(o.w) && GIFTS[o.i] ? ' ' + GIFTS[o.i].line : '')); } card(); break;
    case 'mute': me.mute = !!o.on; tip(o.on ? T.youMuted : '다시 채팅할 수 있습니다.'); card(); break;
    case 'slow': tip('채팅을 조금만 천천히 보내 주세요.'); break;
    // 라그가 링크를 바꿨다. 안에 있던 사람은 그대로 따라간다
    case 'move': if (/^[\w-]{40,90}$/.test(o.c)) { code = o.c; history.replaceState(null, '', '#' + code); stop(); setTimeout(() => enter(true), 700); } break;
    default: hear(o);
  }
}
// 받침이 있는 말인가
const closed = s => { const c = s.charCodeAt(s.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 > 0; };

// 번호가 붙은 소식. 뒤처진 것은 버리고 새것만 받는다
const STATE = {
  mode(o) {
    const was = mode.m, t = Y.clock(); mode = o; o.on = Array.isArray(o.on) ? o.on : []; o.z = Array.isArray(o.z) ? o.z : [];
    if (o.pl) world = { width: +o.w || 680, plats: o.pl, floor: N.floor };
    const next = new Map();
    for (const [no, hearts, item, q] of o.on) { const g = onStage.get(no); next.set(no, { hearts, item, q, crack: g && hearts < g.hearts ? t : g?.crack ?? -999 }); }
    onStage = next;
    if (was !== o.m) {
      if (o.m === 'lobby') mirror.html('');
      if (o.m !== 'stage') Object.assign(me, { rode: false, up: false, healAt: 0 }); else { ask = null; pending = null; }
      if (o.m === 'room' && was && was !== 'cards') { const mine = line.rows.some(r => r[3].includes(me.no)); tip(mine && (was === 'stage' || was === 'watch') ? T.lineBack : T.roomIn); }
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
  line(o) { line = { ...EMPTY, ...o, rows: (o.rows || []).filter(r => GIFTS[r[1]]), now: o.now && GIFTS[o.now[0]] ? o.now : 0, at: now() }; if (pending && line.rows.some(r => r[3].includes(me.no))) pending = null; },
  yard(o) { if (o.g !== yard.slow.g) { yard.ribbon = yard.mat = yard.pail = null; } yard.slow = { g: GAMES[o.g] ? o.g : '', h: o.h, w: o.w, s: Array.isArray(o.s) ? o.s : [] }; },
  up(o) { ups = { l: o.l || [], c: o.c || 0, sh: o.sh || [0, 0] }; if (now() - me.upAt > 1500 && !me.on) me.up = ups.l.includes(me.no); },
  ui(o) { mirror.html(o.h); }, css(o) { mirror.css(o.s); }, pic(o) { mirror.pic(o.s); },
};
// 모두에게 온 말
function hear(o) {
  const t = Y.clock();
  if (document.hidden && now() - saidAt > 2500) send(['y', 1]);                 // 가려진 창에서는 시계가 느려져서 소식을 들을 때 대답한다
  if (o.b && o.b !== boot) { const first = !boot; reborn(o.b); if (!first) { welcome = false; hello(); } }
  if (Object.hasOwn(STATE, o.k)) { if (!(o.v > (seen[o.k] || 0))) return; seen[o.k] = o.v; STATE[o.k](o); if (!['ui', 'css', 'pic'].includes(o.k)) card(); return; }
  switch (o.k) {
    // 0.9초마다 오는 번호표. 내가 못 받은 소식이 있으면 그것만 다시 달라고 한다
    case 'beat': { const behind = Object.keys(o.v || {}).filter(k => o.v[k] > (seen[k] || 0)); if (behind.length && welcome && now() - askAt > 850) { askAt = now(); send(['g', behind.slice(0, 9)]); } break; }
    case 'band': band(o, t); break;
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
      else { if (ep < me.ep || ep === me.acted) continue; me.ep = me.acted = ep; if (me.on) { me.on = me.free = false; me.turn = 0; } }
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
  for (const [n, v] of o.s || []) noise(n, v);
}
function note(text, color) { notes.push({ text, color, at: Y.clock(), life: 230 }); if (notes.length > 6) notes.shift(); }
const tip = text => note(text, '#a4dacb');
function watch(bytes) { let ok = false; try { ok = player.push(bytes); } catch (e) { /* 깨진 장 */ } if (!ok && now() - (watch.at || 0) > 1400) { watch.at = now(); send(['k']); } }
function snapshot(bytes) { createImageBitmap(new Blob([bytes], { type: 'image/webp' })).then(pic => { still?.pic.close?.(); still = { pic, at: now() }; }).catch(() => {}); }
// 무대 장면이 끊겼는지 본다. 끊겼으면 작은 사진이라도 달라고 하고, 그동안 내 소환 차례는 맡아 둔다
function look(at) {
  const dark = !!mode.m && mode.m !== 'lobby' && mode.p !== 2 && at - welcomeAt > 1900 && player.behind > 2600;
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
  let thumb = null;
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
    if (cv && thumb?.complete && thumb.naturalWidth) cv.getContext('2d').drawImage(thumb, 0, 0, cv.width, cv.height);
  }
  late.add(() => fillIn());
  return {
    css(s) { s = String(s).replace(/@(keyframes|media)/g, '\u0001$1'); if (!outside(s) && s.length < 2e5) style.textContent = s.replace(/\u0001/g, '@'); },
    html(s) { const next = make('div'); next.append(clean(new DOMParser().parseFromString('<body>' + String(s ?? ''), 'text/html').body)); kids(ui, next); fillIn(); },
    pic(s) { if (!/^data:image\/(webp|png|jpeg);base64,[\w+/=]+$/.test(s)) return; thumb = new Image(); thumb.onload = fillIn; thumb.src = s; },
  };
})();

// ---------- 소리 ----------
const sounds = {};
let springAt = 0;
function noise(n, v = 1) {
  if (quiet || document.hidden || !/^[a-z]+$/.test(n)) return;
  const first = sounds[n] ||= new Audio(D.ART + n + '.wav'), a = first.cloneNode(); a.volume = clamp(v * .5, 0, 1); a.play().catch(() => {});
}
// 쿠션에서 튕기는 소리. 남의 것은 작게, 너무 자주 나지 않게
function spring(mine) { const at = now(); if (!mine && at - springAt < 260) return; springAt = at; noise('spring', mine ? .6 : .16); }

// ---------- 내 추랑이 ----------
const held = { left: false, right: false, down: false };
let jumpAt = -99, moodAt = 0, moodTimer = 0, sentAt = 0, sentAs = '', slip = { x: 0, y: 0 }, shown = null, wasOwn = true;
const can = () => welcome && !!mode.m && mode.m !== 'watch' && !(mode.p && me.on) && $('picker').hidden;
const healing = () => Math.max(0, me.healAt - now());
// X. 무대에서는 물건을 쓰고(기다리는 중에 다시 누르면 빠진다), 보스방 관람석에서는 소환을 신청한다
function use() {
  const b = me.b;
  if (!can()) return;
  if (!me.on) { if (mode.m === 'stage') rise(); return; }
  if (mode.sc) return;
  if (me.turn) { me.turn = 0; send(['x', r1(b.x), r1(b.y), b.dir, me.epoch]); dock.paint(); return; }
  if (!me.free || me.cool > 0) { if (me.cool > 0) dock.deny(); return; }
  me.emote = 0; me.hold = false; if (send(['x', r1(b.x), r1(b.y), b.dir, me.epoch])) { me.turn = 9; me.turnAt = now(); } dock.paint();
}
function bump() {
  const b = me.b, t = Y.clock(), p = me.p;
  if (!can()) return;
  if (!me.on) { if (t - me.dashAt < S.cool || Y.hard(p) || p.hide) return; me.dashAt = t; Y.play(p, 'shove'); send(['z', r1(p.b.x), r1(p.b.y), p.act.dir]); return; }
  if (mode.sc) return;
  if (me.turn) { me.turn = 0; send(['z', r1(b.x), r1(b.y), b.dir, me.epoch]); dock.paint(); return; }
  if (!me.free || me.tired > 0) return;
  me.tired = BUMP.cool; me.emote = 0; me.hold = false; if (send(['z', r1(b.x), r1(b.y), b.dir, me.epoch])) { me.turn = 9; me.turnAt = now(); } dock.paint();
}
// 제가 가겠습니다. 한 번 더 누르면 줄에서 빠진다
function rise() {
  if (!can() || mode.m !== 'stage' || me.on || ups.c === me.no || !me.up && healing() > 400) return;
  if (send(['u', me.up ? 0 : 1])) { me.up = !me.up; me.upAt = now(); }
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
// C를 짧게 누르면 감정 표현, 길게 누르면 물건을 내민다
function moodDown() { if (!can() || moodAt) return; moodAt = now(); moodTimer = setTimeout(() => { if (me.on) { me.hold = true; me.emote = 0; } }, 240); }
function moodUp() {
  clearTimeout(moodTimer);
  if (!moodAt) return;
  const tapped = now() - moodAt < 260; moodAt = 0; me.hold = false;
  if (!tapped) return;
  const row = $('moods'); if (row.classList.contains('open')) mood(lastMood); else { row.classList.add('open'); clearTimeout(mood.hide); mood.hide = setTimeout(() => row.classList.remove('open'), 4000); }
}
function tick(t) {
  const live = can(), k = { left: held.left && live, right: held.right && live, down: held.down && live, jump: false }, wants = live && t - jumpAt < 7;
  if (me.cool > 0 && !mode.p) me.cool--; if (me.tired > 0) me.tired--;
  if (me.on) {
    const b = me.b; me.px = b.x; me.py = b.y; b.slow = me.slow;
    if (me.free && world) {
      if (me.hold || mode.sc) k.left = k.right = false; else if (wants && b.ground) { k.jump = true; jumpAt = -99; }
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
  Y.tick(); report();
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
  PAINT.guest(c, g.look, m);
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
// 라그의 무대. 장면이 끊겼으면 마지막 사진을 대신 보여 준다
function scene(at) {
  if (eyes.dark && still && at - still.at < 6000) { wipe(); game.drawImage(still.pic, 0, 0, 640, 360); return true; }
  if (player.draw(game, at)) return !eyes.dark;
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
  const t = Y.clock(), play = !!mode.m && mode.m !== 'lobby', q = yard;
  spots.clear();
  let clear = true;
  if (play) clear = scene(at); else lobby();
  notes = notes.filter(o => t - o.at < o.life);
  const list = [...who.values()].filter(g => g.no === me.no ? !me.on : !onStage.has(g.no)), zones = mode.z.map(([x, w, text]) => ({ x, w, label: String(text || ''), n: 0 })), waited = mode.lb === T.waited;
  for (const z of zones) z.n = list.filter(g => Math.abs(g.p.b.x - z.x) < z.w / 2 + 3).length;
  if (mode.va) zones.push({ x: 594, w: 46, n: 0, label: '' });                    // 관람석 1번의 빈자리
  for (const g of who.values()) { g.dim = waited && g.played > 0; g.lid = q.slow.g === 'tail' && q.slow.h === g.no; }
  Y.draw(top, { t, mix: clamp(lag, 0, 1), mode: mode.m || 'lobby', seated: mode.m === 'watch', list, me: me.no, called: mode.cl, zones, box: mode.m === 'lobby' ? crate : null, toys, notes, label: label(clear),
    yard: { ...q.slow, r: q.ribbon ? [q.ribbon.x, q.ribbon.y] : 0, m: q.mat ? [q.mat.x, q.mat.s] : 0, b: q.pail ? [q.pail.x + q.pail.off, q.pail.y, q.pail.rot] : 0 },
    stage: mode.m !== 'stage' || mode.sc || mode.p ? [] : [...spots].filter(([no]) => who.has(no)).map(([no, [x, y]]) => { const g = who.get(no), s = onStage.get(no), mine = no === me.no; return { no, name: g.name, side: ITEMS[s?.item || g.item]?.side || g.side, x, y, me: mine, hearts: mine ? me.hearts : s?.hearts ?? N.hearts, crack: mine ? me.crackAt ?? -999 : s?.crack ?? -999, say: g.say }; }) });
  if (at - gaugeAt > 90) { gaugeAt = at; panel.tick(); dock.tick(); }
}
let gaugeAt = 0;

// ---------- 줄 ----------
let ask = null, pending = null;                                                // 지금 묻는 것 {text, yes, run, no}, 답을 기다리는 신청 {gift, at}
const nameOf = no => who.get(no)?.name || '', first = list => list.map(nameOf).find(Boolean) || '';
const crowd = (list, n) => { const l = list.map(nameOf).filter(Boolean); return l.length > n ? l.slice(0, n).join(', ') + ' 외 ' + (l.length - n) + '명' : l.join(', '); };
const resting = () => (line.go ? Math.max(0, line.rest - (now() - line.at)) : line.rest);
const myRow = () => line.rows.findIndex(r => r[3].includes(me.no)), shut = gift => !!line.shut[GIFTS[gift].side === 'foe' ? 0 : 1];
const folded = () => mode.m === 'stage' || mode.m === 'watch';
function moveTo(gift) { ask = { text: T.moveAsk, yes: T.move, no: T.stay, run() { pending = { gift, at: now() }; send(['o', gift, 1]); } }; }
function order(gift) {
  if (!welcome || !mode.m) return;
  const mine = line.rows[myRow()];
  if (cut) panel.say(T.cutOff); else if (folded()) panel.say(T.lineRest); else if (mine?.[1] === gift) panel.say(T.sameLine);
  else if (mine) moveTo(gift); else if (send(['o', gift, 0])) pending = { gift, at: now() };
  card();
}
const panel = (() => {
  const root = $('line'), head = make('div', 'head'), title = make('b'), clock = make('em'), bar = make('div', 'bar'), run = make('i'), sub = make('p', 'sub'), list = make('ol'), said = make('p', 'said'), asks = make('div', 'ask'), foot = make('div', 'foot'), place = make('span'), out = make('button', '', T.leaveLine);
  let sig = '', saidUntil = 0;
  head.append(title, clock); bar.append(run); foot.append(place, out); root.append(head, bar, sub, asks, said, list, foot);
  out.onclick = () => { if (cut) room?.scan(); else send(['o', 0]); };
  function heading() {
    const rest = resting(), n = line.now;
    if (cut) return [T.cutOff, ''];
    if (mode.m === 'stage') { const next = ups.c || ups.l[0]; return [next ? fill(ups.c ? T.toWall : T.nextUp, { 이름: nameOf(next) }) : T.goUp, onStage.size + ' / ' + N.stage]; }
    if (mode.m === 'watch') return [T.lineRest, ''];
    const time = rest > 0 ? Math.ceil(rest / 1000) + '초' : '';
    if (n) return [line.why === 'tidy' && !time ? fill(T.tidy, { 물건: GIFTS[n[0]].name }) : fill(T.nowOn, { 물건: GIFTS[n[0]].name }), time];
    if (rest > 0) return [T.restAll, time];
    if (mode.m !== 'room') return [line.rows.length ? T.waitLine : T.emptyLine, ''];
    return [line.why === 'getUp' ? T.getUp : line.rows.length ? T.inOrder : T.canSend, ''];
  }
  const detail = () => {
    if (cut) return '';
    if (mode.m === 'stage') return onStage.size >= N.stage ? T.fullStage : ups.l.length ? T.firstCome : T.lineRest;
    if (mode.m === 'watch') return mode.lb || '';
    const n = line.now;
    if (n) return fill(T.sentBy, { 이름: first(n[2]) }) + (n[2].length > 1 ? '\n' + fill(T.withWho, { 명단: crowd(n[2].slice(1), 4) }) : '');
    return resting() > 0 || mode.m !== 'room' ? T.restLine : line.rows.length ? '' : T.emptyLine;
  };
  function person(no) { const g = who.get(no), e = make('span', no === me.no ? 'me' : '', g?.name || ''); if (g?.prize) e.append(pict(g.prize, 'won')); return e; }
  // 줄에 선 팀들. 보스방에서는 올라갈 사람들
  function rows() {
    list.textContent = '';
    if (mode.m === 'stage') { ups.l.slice(0, 8).forEach((no, i) => { const li = make('li', 'one' + (no === me.no ? ' mine' : '')); li.append(make('em', '', i + 1), person(no)); list.append(li); }); return; }
    if (mode.m === 'watch') return;
    line.rows.slice(0, 8).forEach(([, gift, tired, nos]) => {
      const o = GIFTS[gift], li = make('li', (nos.includes(me.no) ? 'mine' : '') + (tired ? ' tired' : '') + (shut(gift) ? ' shut' : '')), text = make('div'), names = make('p');
      li.style.setProperty('--side', SIDES[o.side].color); nos.slice(0, 4).forEach(no => names.append(person(no))); if (nos.length > 4) names.append(make('span', '', '외 ' + (nos.length - 4) + '명'));
      text.append(make('b', '', o.name), names); li.append(pict(gift), text); if (shut(gift)) li.append(make('small', '', '다음 방')); list.append(li);
    });
  }
  function paint() {
    const mine = myRow(), fold = folded(), key = JSON.stringify([mode.m, cut, line.rows, line.shut, line.now && line.now[2], ups.l, ups.c, onStage.size, me.no, ask?.text, pending?.gift, [...who.values()].map(g => [g.no, g.name, g.prize]), icons.size]);
    tick();
    if (key === sig) return;
    sig = key; root.classList.toggle('fold', fold); rows();
    asks.textContent = ''; asks.hidden = !ask;
    if (ask) { const o = ask, yes = make('button', 'yes', o.yes), no = make('button', '', o.no); yes.onclick = () => { ask = null; o.run(); card(); }; no.onclick = () => { ask = null; o.skip?.(); card(); }; asks.append(make('p', '', o.text), yes, no); }
    const show = cut || !fold && mine >= 0;
    foot.hidden = !show; write(out, cut ? T.reconnect : T.leaveLine);
    write(place, cut ? '' : show ? shut(line.rows[mine][1]) ? T.passed : mine ? fill(T.teams, { 수: mine }) : T.next : '');
  }
  function tick() {
    const [a, b] = heading(), rest = resting(), text = now() < saidUntil ? said.dataset.text : pending && now() - pending.at < 4000 ? T.asking : '';
    write(title, a); write(clock, b); write(sub, detail()); write(said, text); said.hidden = !text;
    bar.hidden = folded() || cut || !(rest > 0); run.style.transform = 'scaleX(' + clamp(rest / Math.max(1, line.of), 0, 1) + ')';
  }
  return { paint, tick, say(text) { said.dataset.text = text; saidUntil = text ? now() + 4200 : 0; tick(); } };
})();

// ---------- 화면 아래의 단추들 ----------
const dock = (() => {
  const root = $('dock'), gifts = $('gifts'), boss = $('boss'), all = {}, LABEL = '1234567890-=';
  Object.entries(GIFTS).forEach(([id, o], i) => {
    const b = make('button', 'gift'), pic = pict(id), mark = make('u'), g = GRADES[o.grade];
    b.style.setProperty('--side', SIDES[o.side].color); b.title = o.line; b.append(pic, make('em', '', g.name + ' · ' + g.wait), make('b', '', o.name), make('kbd', '', LABEL[i]), mark);
    b.onclick = () => order(id); b.onpointerenter = e => { if (e.pointerType === 'mouse') hint.about(id); }; b.onpointerleave = () => hint.about('');
    gifts.append(b); all[id] = { b, pic, mark };
  });
  const act = (cls, run, name) => { const b = make('button', 'act ' + cls), text = make('div'), title = make('b', '', name), sub = make('span'); text.append(title, sub); b.append(text); b.onclick = run; boss.append(b); return { b, title, sub }; };
  const up = act('up', rise, T.goUp), item = act('item', use, T.useItem), hit = act('hit', bump, T.bump), swap = act('swap', () => sheet.open('item'), T.swapItem), down = act('down', () => send(['d']), T.goDown);
  const pic = make('canvas'), cool = make('i', 'cool'); pic.width = pic.height = 184; item.b.prepend(pic); item.b.append(cool);
  let drew = '';
  function paint() {
    const inBoss = mode.m === 'stage', mine = line.rows[myRow()]?.[1], n = line.now;
    gifts.hidden = inBoss; boss.hidden = !inBoss; root.classList.toggle('fold', mode.m === 'watch');
    for (const [id, o] of Object.entries(all)) {
      if (!o.pic.style.backgroundImage) o.pic.style.backgroundImage = icon(id);
      const going = n && n[0] === id, wait = pending?.gift === id;
      o.b.classList.toggle('mine', mine === id || wait); o.b.classList.toggle('now', !!going); o.b.classList.toggle('shut', shut(id));
      write(o.mark, going ? '지금' : wait ? T.asking : mine === id ? (myRow() ? myRow() + 1 + '번째' : T.next) : shut(id) ? '다음 방' : '');
    }
    if (!inBoss) return;
    const key = me.item + PAINT.ready(PAINT.image(ITEMS[me.item].pic[0])), side = SIDES[ITEMS[me.item].side];
    if (key !== drew) { drew = key; drawItem(pic, me.item); }
    item.b.style.setProperty('--side', side.color); up.b.hidden = me.on; for (const o of [item, hit, down]) o.b.hidden = !me.on;
    write(swap.sub, me.wants ? ITEMS[me.item].name + ' → ' + ITEMS[me.wants].name : fill(T.carry, { 물건: ITEMS[me.item].name }));
    tick();
  }
  function tick() {
    if (pending && now() - pending.at > 4000) { pending = null; paint(); return; }
    if (mode.m !== 'stage') return;
    if (me.on) {
      const wait = me.turn > 0;
      write(item.sub, wait ? (me.wait ? T.bossFirst : T.waitTurn) + ' · ' + T.cancelUse : ITEMS[me.item].name); item.b.classList.toggle('waiting', wait);
      item.b.classList.toggle('cold', me.cool > 0); cool.style.transform = 'scaleX(' + (me.cool > 0 ? clamp(1 - me.cool / ITEMS[me.item].cool, 0, 1) : 1) + ')';
      return;
    }
    const heal = healing(), climbing = ups.c === me.no, place = ups.l.indexOf(me.no);
    write(up.title, climbing ? fill(T.toWall, { 이름: self.name.trim() }) : heal > 400 ? fill(T.healing, { 시간: Math.ceil(heal / 1000) + '초' }) : me.up ? T.waitUp + (place > 0 ? ' · ' + (place + 1) + '번째' : '') : me.rode ? T.upAgain : T.goUp);
    write(up.sub, climbing || heal > 400 ? '' : eyes.sees === false ? T.holdTurn : me.up ? T.cancelUp : onStage.size >= N.stage ? T.fullStage : T.firstCome);
    up.b.classList.toggle('waiting', me.up || climbing); up.b.classList.toggle('cold', heal > 400);
  }
  late.add(() => { drew = ''; });
  return { paint, tick, deny() { const el = item.b; el.classList.remove('deny'); void el.offsetWidth; el.classList.add('deny'); } };
})();
const hint = (() => {
  const el = $('hint'); let gift = '', typing = false, sig = '';
  function paint() {
    const o = GIFTS[gift], g = GAMES[yard.slow.g];
    let name = '', text = T.rowKeys, keys = true;
    if (typing) text = T.chatKeys; else if (o) { name = o.name; text = o.line; keys = false; } else if (me.on) text = T.keys; else if (mode.m === 'watch') { text = mode.lb || T.lineRest; keys = false; } else if (g) { name = g.name; text = g.line; keys = false; }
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
  tools.paint(); chat.paint(); dock.paint(); panel.paint(); hint.paint();
}
const tools = (() => {
  const root = $('tools'), dress = make('button', '', T.dress), loud = make('button'), fast = make('button'), out = make('button', '', '나가기');
  dress.onclick = () => sheet.open('dress');
  loud.onclick = () => { quiet = !quiet; box.set('rag-guest-quiet', quiet); paint(); };
  const set = yes => { agree = yes; box.set('rag-guest-fast', agree); wire(); card(); };
  const offer = () => { ask = { text: '빠른 연결을 켜면 화면이 거의 안 밀립니다. 대신 라그가 내 인터넷 주소를 알 수 있습니다.', yes: '켜기', no: T.stay, run: () => set(true), skip: () => set(false) }; };
  fast.onclick = () => { if (agree) set(false); else { offer(); card(); } };
  out.onclick = () => { send(['q']); const r = room; room = null; turn++; welcome = false; setTimeout(() => r?.stop(), 400); form.show(); };
  root.append(dress, loud, fast, out);
  function paint() { write(loud, quiet ? '소리 켜기' : '소리 끄기'); fast.hidden = !mode.far; write(fast, agree ? '빠른 연결 끄기' : '빠른 연결 켜기'); }
  return { paint, offer };
})();
EMOTES.forEach((o, i) => { const b = make('button'), pic = make('i'); b.append(pic, i + 1 + ' ' + o.name); b.onclick = () => mood(i + 1); $('moods').append(b); const paint = () => { const src = PAINT.photo(self.look, B.emote(i + 1, 12)); if (src) pic.style.backgroundImage = 'url(' + src + ')'; }; late.add(paint); paint(); });
late.add(() => { if (!form.open) card(); });

// 들어온 뒤에 물건을 바꾸거나 다시 꾸미는 창
const sheet = { shot: null, open(kind) {
  const root = $('picker'), done = make('button', 'go', '이대로'); root.textContent = ''; let part = null;
  const close = () => { root.hidden = true; sheet.shot = null; sheet.close = null; late.delete(paint); keep(); card(); }, paint = () => part.paint();
  if (kind === 'dress') { sheet.shot = preview(); part = dressing(act => { if (act) sheet.shot.act(act); paint(); }); root.append(sheet.shot.el, part.el, done); done.onclick = () => { send(['p', self.look]); close(); }; }
  else { part = carrying(() => me.wants || me.item, id => { self.item = id; send(['i', id]); close(); }); done.textContent = '그대로 들기'; done.onclick = close; root.append(part.el, done); }
  release(); late.add(paint); paint(); root.hidden = false; root.scrollTop = 0; sheet.close = () => done.click();
}, close: null };

const chat = (() => {
  const log = $('log'), input = $('say').querySelector('input'); let waiting = false;
  const send1 = () => { const text = input.value.trim(); input.value = ''; if (text) { if (me.mute) tip(T.youMuted); else send(['t', text.slice(0, N.chat)]); } if (!text || mode.m === 'stage' || mode.m === 'room') input.blur(); };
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

// ---------- 입력 ----------
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyZ: 'bump', KeyJ: 'bump', KeyX: 'use', KeyK: 'use', KeyC: 'mood', KeyL: 'mood' };
// 숫자 줄: 평소에는 넣을 물건 열두 가지, 감정 표현 칸이 열려 있거나 보스방이면 감정 표현
const DIGITS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5, Digit7: 6, Digit8: 7, Digit9: 8, Digit0: 9, Minus: 10, Equal: 11, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3, Numpad5: 4, Numpad6: 5, Numpad7: 6, Numpad8: 7, Numpad9: 8, Numpad0: 9 };
function press(act) { if (act in held) held[act] = true; else if (act === 'jump') jumpAt = Y.clock(); else if (act === 'bump') bump(); else if (act === 'use') use(); else if (act === 'mood') moodDown(); }
function lift(act) { if (act in held) held[act] = false; else if (act === 'mood') moodUp(); }
function release() { held.left = held.right = held.down = false; clearTimeout(moodTimer); moodAt = 0; me.hold = false; }
const typing = e => !!e.target.closest?.('input, textarea');
addEventListener('keydown', e => {
  if (form.open || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (sheet.close) { if (e.code === 'Escape') sheet.close(); return; }
  if (e.code === 'Enter' || e.code === 'NumpadEnter') { if (e.target.closest?.('button')) return; e.preventDefault(); if (welcome) chat.focus(); return; }
  const act = KEYS[e.code], n = DIGITS[e.code];
  if (act === undefined && n === undefined) return;
  e.preventDefault();
  if (e.repeat) return;
  if (act) press(act); else if (mode.m === 'stage' || $('moods').classList.contains('open')) mood(n + 1); else order(Object.keys(GIFTS)[n]);
});
addEventListener('keyup', e => { const act = KEYS[e.code]; if (act !== undefined && !typing(e)) lift(act); });
addEventListener('blur', release);
for (const b of document.querySelectorAll('#pad button')) {
  const act = KEYS[b.dataset.key];
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); press(act); });
  for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => lift(act));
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
  if (!welcome) { if (helloAt && at - helloAt > (refused ? 8000 : 1700)) hello(); return; }
  if (at - saidAt > 2000) send(['y', document.hidden ? 1 : 0]);
  if (!document.hidden) look(at);
  // 라그가 빠른 연결을 켜 두었으면 한 번만 물어본다. 같은 집이라 이미 바로 이어졌으면 물을 것이 없다
  if (mode.far && agree === null && !offered && !ask && !room.direct && at - welcomeAt > 6000) { offered = true; tools.offer(); card(); }
  if (me.turn === 9 && at - me.turnAt > 1500) { me.turn = 0; send(['w']); }                      // 대답이 안 왔다
  const odd = me.on !== onStage.has(me.no) || me.on && !me.free && at - (me.forcedAt || at) > 4500 || !me.on && me.p.hide && !me.p.act;
  if (!odd) me.lostAt = 0; else if (!me.lostAt) me.lostAt = at; else if (at - me.lostAt > 1300) { me.lostAt = 0; me.forcedAt = at; send(['w']); }
}, 400);
if (!code) form.show(T.oldLink);
// 로컬판에서는 처음 난 오류 한 줄을 화면 아래에 적는다
if (/^(localhost|127\.)/.test(location.hostname)) addEventListener('error', e => { if (!e.message) return; const p = make('p', '', '오류: ' + e.message + ' (' + (e.filename || '').split('/').pop().split('?')[0] + ':' + e.lineno + ')'); p.style.cssText = 'position:fixed;left:8px;bottom:4px;margin:0;font-size:12px;color:#ee9383;z-index:9'; document.body.append(p); }, { once: true });
requestAnimationFrame(frame);
})();
