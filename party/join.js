/* 방청객 난입의 시청자 쪽. 방청 신청서(닉네임, 꾸미기, 물건)와 들어온 뒤의 화면을 맡는다.
   게임 규칙은 라그 화면에만 있다. 여기서는 받은 장면을 그리고, 내 추랑이가 걷고 뛰는 것만 먼저 움직여 보여 준다. */
(function () {
'use strict';
const D = window.PARTY_DATA, { N, ITEMS, BUMP, SIDES, OUTFITS, HATS, COLORS, EMOTES, TEXT: T, lookOf } = D;
const NET = window.PARTY_NET, PAINT = window.PARTY_PAINT, B = window.PARTY_BODY, Y = window.PARTY_GALLERY, { clamp } = B;
const LATE = 110;                                              // 받은 화면은 이만큼 늦춰 틀어야 끊기지 않는다(밀리초)
const $ = id => document.getElementById(id), now = () => performance.now(), rnd = n => Math.floor(Math.random() * n);
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const make = (tag, cls = '', text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
const box = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 이번만 쓴다 */ } } };

let dev = box.get('rag-guest-dev');
if (typeof dev !== 'string' || dev.length < 8) box.set('rag-guest-dev', dev = Array.from(crypto.getRandomValues(new Uint8Array(9)), v => v.toString(36)).join('').slice(0, 14));
const old = box.get('rag-guest-me') || {};
const self = { name: typeof old.name === 'string' ? old.name.slice(0, N.name) : '', look: lookOf(old.look || { o: rnd(OUTFITS.length), h: COLORS[rnd(COLORS.length)][1], c: COLORS[rnd(COLORS.length)][1], d: rnd(HATS.length + 1) - 1 }), item: ITEMS[old.item] ? old.item : '' };
const keep = () => box.set('rag-guest-me', self);
let quiet = !!box.get('rag-guest-quiet');
PAINT.load();
// 그림이 늦게 오면 그때 다시 그린다
const late = new Set();
for (const n of [...OUTFITS.map(o => o.id), ...PAINT.LIST]) PAINT.image(n).addEventListener('load', () => late.forEach(run => run()));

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
      let cell = B.cell({ ground: true, vx: 0 }, t), props = [];
      if (act === 'item' && self.item && age < 190) [cell, props] = B.raise(self.item, age);
      else if (act === 'wave' && age < B.lasts(1)) cell = B.emote(1, age);
      else if (act === 'cheer' && age < B.lasts(2)) cell = B.emote(2, age);
      PAINT.guest(c, self.look, { x: W / 2, y: W - 8, cell, dir: 1, k: 2.2, props });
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
// 물건 그림. 잡는 점이 물건마다 달라 자리를 맞춘다
const SPOT = { glove: [46, 80, .92], stick: [46, 46, .46, -.5], gift: [46, 78, .86], parcel: [46, 76, .84], bottle: [46, 74, 1.55], bucket: [46, 74, .92], lunch: [46, 78, .92], camera: [46, 48, .92] };
function drawItem(cv, id) { const c = cv.getContext('2d'), [sheet, i] = ITEMS[id].pic, [x, y, k, rot] = SPOT[id]; c.setTransform(cv.width / 92, 0, 0, cv.width / 92, 0, 0); c.clearRect(0, 0, 92, 92); PAINT.stamp(c, sheet, i, x, y, { k, rot }); }
function carrying(chosen, choose) {
  const el = make('div'), all = [];
  el.append(make('h2', '', T.choose), make('p', 'sub', T.chooseSub));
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
  const root = $('form'), card = make('section'), rest = make('section'), shot = preview(), wrong = make('p', 'wrong'), who = make('p', 'who'), go = make('button', 'go');
  const nick = make('label', 'nick', T.nick), input = make('input'); card.id = 'me-card';
  Object.assign(input, { maxLength: N.name, autocomplete: 'off', spellcheck: false, value: self.name }); nick.append(input);
  const dress = dressing(kind => { if (kind) shot.act(kind); paint(); }), things = carrying(() => self.item, id => { self.item = id; shot.act('item'); paint(); });
  card.append(make('p', 'warn', T.warn), make('h1', '', T.form), nick, wrong, shot.el, who, go); rest.append(dress.el, things.el); root.append(card, rest);
  function paint() {
    dress.paint(); things.paint(); who.textContent = '';
    if (self.item) { const s = SIDES[ITEMS[self.item].side], b = make('b', '', s.name); b.style.color = s.color; who.append(b); }
    who.append(self.name.trim() || T.nick);
    const ok = self.name.trim() && self.item; go.classList.toggle('shy', !ok); go.textContent = ok ? T.enter : self.name.trim() ? T.choose : T.enter;
    keep();
  }
  input.oninput = () => { self.name = input.value; wrong.textContent = ''; paint(); };
  input.onchange = () => shot.act('wave');
  input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { input.blur(); go.click(); } };
  go.onclick = () => {
    if (!self.name.trim()) { wrong.textContent = '닉네임을 먼저 적어 주세요.'; input.focus(); return; }
    if (!self.item) { things.el.scrollIntoView({ behavior: 'smooth' }); return; }
    refused = ''; enter();
  };
  late.add(() => { if (!root.hidden) paint(); });
  paint();
  return { draw: () => shot.draw(), get open() { return !root.hidden; }, show(text = '') { root.hidden = false; $('play').hidden = true; wrong.textContent = text; paint(); if (text) input.focus(); }, hide() { root.hidden = true; $('play').hidden = false; } };
})();

// ---------- 연결 ----------
let room = null, code = location.hash.slice(1), boot = '', welcome = false, welcomeAt = 0, helloAt = 0, refused = '', saidAt = 0, turn = 0;
const me = { no: 0, on: false, free: false, epoch: 0, item: 'bottle', wants: '', hearts: N.hearts, cool: 0, tired: 0, slow: false, rest: false, mute: false, b: B.born(320, 200), px: 320, py: 200, p: Y.puppet(320), ask: null, emote: 0, emoteAt: 0, hold: false, switchAt: 0, lostAt: 0 };
const who = new Map();
let mode = { m: '', on: [], z: [] }, onStage = new Map(), world = null, player = null, notes = [], toys = [], crate = null;
const send = value => { if (room && welcome && room.send(value)) saidAt = now(); };
function veil(text, label, run) {
  const el = $('veil'), b = el.querySelector('button'); el.hidden = !text; el.querySelector('p').textContent = text || '';
  b.hidden = !label; b.textContent = label || ''; b.onclick = run || null;
}
async function enter(moved) {
  form.hide(); if (moved !== true) chat.clear(); forget(); refused = ''; veil(T.connecting);
  if (!NET.able()) { veil('이 브라우저로는 들어갈 수 없습니다. 크롬이나 엣지에서 열어 주세요.', '신청서로', back); return; }
  const mine = ++turn;
  try {
    const got = await NET.guest(code, { state: s => { if (mine === turn) linked(s); }, wide: o => { if (mine === turn) hear(o); }, tape: b => { if (mine === turn) watch(b); }, close: o => { if (mine === turn) told(o); } });
    if (mine === turn) room = got; else got.stop();
  } catch (e) { veil(T.oldLink, '신청서로', back); }
}
function forget() { Object.assign(me, { no: 0, on: false, free: false, ask: null, hold: false, emote: 0 }); who.clear(); welcome = false; boot = ''; mode = { m: '', on: [], z: [] }; onStage = new Map(); player = window.PARTY_TAPE.player(onGuest); notes = []; toys = []; crate = null; mirror.html(''); }
function stop() { turn++; room?.stop(); room = null; welcome = false; }
function back(text) { stop(); form.show(typeof text === 'string' ? text : ''); }
function linked(s) {
  if (s === 'open') { welcome = false; hello(); return; }
  if (refused) return;
  if (s === 'lost') { welcome = false; veil(T.lost, T.again, () => { veil(T.connecting); room?.scan(); }); }
  else veil(s === 'closed' ? T.closed : T.connecting);
}
function hello() { helloAt = now(); room?.hello({ h: 1, name: self.name.trim(), look: self.look, item: self.item, dev }); }

// 나에게만 온 말
function told(o) {
  const b = me.b, t = Y.clock();
  switch (o.k) {
    case 'in':
      welcome = true; welcomeAt = now(); refused = ''; Object.assign(me, { no: o.no, rest: !!o.rest, mute: !!o.mute, on: false, fresh: true }); if (ITEMS[o.item]) me.item = o.item;
      me.p.b.x = clamp(+o.x || 320, 14, 626); veil(''); send(['y', document.hidden ? 1 : 0]); card(); break;
    case 'no': welcome = false;
      if (o.why === 'taken') back(T.taken); else if (o.why === 'name') back('쓸 수 없는 닉네임입니다. 다르게 적어 주세요.');
      else if (o.why === 'out') { stop(); veil(T.out); }
      else if (o.why === 'twice') { stop(); veil('다른 창에서 같은 이름으로 들어왔습니다.', T.again, enter); }
      else { refused = o.why; veil(o.why === 'full' ? '자리가 꽉 찼습니다. 자리가 나면 바로 들어갑니다.' : T.doorShut); }
      break;
    case 'you': {
      const news = o.ep !== me.epoch;
      if (!me.on) shown = null;                                                  // 새 방이다. 앞 방의 자리에서 미끄러져 오지 않게
      if (o.h < me.hearts) me.crackAt = t;
      Object.assign(me, { on: true, epoch: o.ep, hearts: o.h, cool: o.c, slow: !!o.s, wants: news && me.item !== o.i ? '' : me.wants, item: ITEMS[o.i] ? o.i : me.item, lostAt: 0 });
      if (o.f) {
        // 같은 번호로 다시 온 것은 형편만 바뀐 것이라 자리는 그대로 둔다
        if (news && me.free) { slip.x += clamp(b.x - o.x, -140, 140); slip.y += clamp(b.y - o.y, -110, 110); }
        if (news || !me.free) { Object.assign(b, { x: o.x, y: o.y, vx: o.vx, vy: o.vy, dir: o.d, ground: false, roll: 0 }); me.px = b.x; me.py = b.y; me.emote = 0; }
        me.free = true; me.ask = null; if (!me.told) { me.told = true; tip(T.trade); }
      } else { if (me.free) me.switchAt = now() + LATE + (me.ask && me.ask.act !== 'parcel' ? 150 : 0); me.free = false; me.emote = 0; me.forcedAt = now(); }
      card(); break;
    }
    case 'row': me.on = me.free = false; me.ask = null; me.hold = false; Object.assign(me.p.b, { x: clamp(+o.x || 320, 14, 626), y: Y.FLOOR, vx: 0, vy: 0, ground: true }); me.p.off = { x: 0, y: 0 }; Y.play(me.p, 'stand', t); card(); break;
    case 'hit': me.p.b.vx = o.d < 0 ? -4 : 4; Y.play(me.p, 'hurt', t); break;
    case 'next': if (ITEMS[o.i]) { if (me.on) { me.wants = o.i; tip('다음 방부터 ' + ITEMS[o.i].name + (closed(ITEMS[o.i].name) ? '을' : '를') + ' 듭니다.'); } else { me.item = o.i; me.wants = ''; } card(); } break;
    case 'mute': me.mute = !!o.on; tip(o.on ? T.youMuted : '다시 채팅할 수 있습니다.'); card(); break;
    case 'slow': tip('채팅을 조금만 천천히 보내 주세요.'); break;
    case 'css': mirror.css(o.s); break;
    // 라그가 링크를 바꿨다. 안에 있던 사람은 그대로 따라간다
    case 'move': if (/^[\w-]{40,90}$/.test(o.c)) { code = o.c; history.replaceState(null, '', '#' + code); stop(); setTimeout(() => enter(true), 700); } break;
    default: hear(o);
  }
}
// 받침이 있는 말인가
const closed = s => { const c = s.charCodeAt(s.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 > 0; };

// 모두에게 온 말
function hear(o) {
  const t = Y.clock();
  if (document.hidden && now() - saidAt > 2500) send(['y', 1]);                 // 가려진 창에서는 시계가 느려져서 소식을 들을 때 대답한다
  // 라그가 화면을 새로 열면 번호가 바뀐다. 다시 인사한다
  if (o.b && o.b !== boot) { if (boot) welcome = false; boot = o.b; if (!welcome && !refused && now() - helloAt > 900) hello(); }
  switch (o.k) {
    case 'mode': {
      const was = mode.m; mode = o; o.on = Array.isArray(o.on) ? o.on : []; o.z = Array.isArray(o.z) ? o.z : [];
      if (o.pl) { world = { width: +o.w || 680, plats: o.pl, floor: N.floor }; }
      const next = new Map();
      for (const [no, hearts, item] of o.on) { const g = onStage.get(no); next.set(no, { hearts, item, crack: g && hearts < g.hearts ? t : g?.crack ?? -999 }); }
      onStage = next;
      if (was !== o.m) { if (o.m === 'lobby') mirror.html(''); card(); }
      if (me.fresh && welcome) { me.fresh = false; if (o.m === 'stage' && next.size >= N.stage) tip(T.full); }
      break;
    }
    case 'roster': {
      const seen = new Set();
      for (const [no, name, lo, lh, lc, ld, item, rest, next, played] of o.l) {
        let g = who.get(no); seen.add(no);
        if (!g) who.set(no, g = { no, p: Y.puppet(320), say: null, wear: '' });
        if (no === me.no) g.p = me.p;
        Object.assign(g, { name: String(name), look: lookOf({ o: lo, h: lh, c: lc, d: ld }), item: ITEMS[item] ? item : 'bottle', rest, next, played }); g.side = ITEMS[g.item].side;
      }
      for (const no of [...who.keys()]) if (!seen.has(no)) who.delete(no);
      if (welcome && !seen.has(me.no) && now() - welcomeAt > 2500) { welcome = false; hello(); }      // 잠깐 끊긴 사이 명단에서 빠졌다
      card(); break;
    }
    case 'band':
      for (const [no, ...a] of o.l || []) { const g = who.get(no); if (g && no !== me.no) Y.told(g.p, a, t); }
      if (o.t) toys = o.t.map(([kind, x, y, vx, vy, rot]) => ({ kind: kind ? 'bucket' : 'box', x, y, vx, vy, rot }));
      if (o.x) crate = { x: o.x[0], vx: o.x[1], wall: o.x[2], flag: o.x[3] };
      if (o.w) { const worn = new Map(o.w); for (const g of who.values()) g.wear = worn.get(g.no) || ''; }
      for (const [no, act] of o.a || []) { const g = who.get(no); if (g && Y.ACT[act] && !(no === me.no && (act === 'shove' || act === 'hurt'))) Y.play(g.p, act, t); }
      for (const [n, v] of o.s || []) noise(n, v);
      break;
    case 'chat': { const g = who.get(o.no), text = String(o.t).slice(0, 90); if (!g) break; g.say = { text, at: t, life: 170 + [...text].length * 4 }; if (!o.a) chat.add(g.name, text, SIDES[g.side].color); break; }
    case 'talk': chat.add(String(o.w), String(o.t), '#c8d2ea'); break;
    case 'note': note(String(o.t)); chat.add('', String(o.t)); break;
    case 'ui': mirror.html(o.h); break;
    case 'pic': mirror.pic(o.s); break;
    case 'gone': for (const no of o.l) who.delete(no); break;
    case 'bye': stop(); veil(T.over, '신청서로', back); break;
  }
}
function note(text, color) { notes.push({ text, color, at: Y.clock(), life: 230 }); if (notes.length > 6) notes.shift(); }
const tip = text => note(text, '#a4dacb');
function watch(bytes) { let ok = false; try { ok = player.push(bytes); } catch (e) { /* 깨진 장 */ } if (!ok && now() - (watch.at || 0) > 1500) { watch.at = now(); send(['k']); } }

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
  function fill() {
    for (const e of ui.querySelectorAll('[data-look]')) { const [o, h, c, d, i] = e.dataset.look.split('|'), src = PAINT.photo(lookOf({ o: +o, h, c, d: +d }), clamp(+i || 0, 0, 39)); if (src) e.style.backgroundImage = 'url(' + src + ')'; }
    const cv = ui.querySelector('canvas[data-vod=now]');
    if (cv && thumb?.complete && thumb.naturalWidth) cv.getContext('2d').drawImage(thumb, 0, 0, cv.width, cv.height);
  }
  late.add(() => fill());
  return {
    css(s) { s = String(s).replace(/@(keyframes|media)/g, '\u0001$1'); if (!outside(s) && s.length < 2e5) style.textContent = s.replace(/\u0001/g, '@'); },
    html(s) { const next = make('div'); next.append(clean(new DOMParser().parseFromString('<body>' + String(s ?? ''), 'text/html').body)); kids(ui, next); fill(); },
    pic(s) { if (!/^data:image\/(webp|png|jpeg);base64,[\w+/=]+$/.test(s)) return; thumb = new Image(); thumb.onload = fill; thumb.src = s; },
  };
})();

// ---------- 소리 ----------
const sounds = {};
function noise(n, v = 1) {
  if (quiet || document.hidden || !/^[a-z]+$/.test(n)) return;
  const first = sounds[n] ||= new Audio(D.ART + n + '.wav'), a = first.cloneNode(); a.volume = clamp(v * .5, 0, 1); a.play().catch(() => {});
}

// ---------- 내 추랑이 ----------
const held = { left: false, right: false, down: false };
let jumpAt = -99, moodAt = 0, moodTimer = 0, sentAt = 0, sentAs = '', slip = { x: 0, y: 0 }, shown = null, wasOwn = true;
const can = () => welcome && mode.m && mode.m !== 'watch' && !(mode.p && mode.m === 'stage') && $('picker').hidden;
const deny = () => { const el = $('hand'); el.classList.remove('deny'); void el.offsetWidth; el.classList.add('deny'); };
function use() {
  const b = me.b, t = Y.clock();
  if (!me.on || !can() || mode.sc) return;
  if (!me.free || me.ask || me.cool > 0) { if (me.cool > 0) deny(); return; }
  me.ask = { act: me.item, at: t }; me.emote = 0; me.hold = false; b.vx = 0; send(['x', r1(b.x), r1(b.y), b.dir, me.epoch]);
}
function bump() {
  const b = me.b, t = Y.clock();
  if (!can()) return;
  if (!me.on) { if (mode.m !== 'stage' && !Y.busy(me.p, t)) { Y.play(me.p, 'shove', t); send(['z', r1(me.p.b.x), r1(me.p.b.y), me.p.b.dir, 0]); } return; }
  if (!me.free || me.ask || me.tired > 0 || mode.sc) return;
  me.ask = { act: 'bump', at: t }; me.tired = BUMP.cool; me.emote = 0; me.hold = false; b.vx = 0; send(['z', r1(b.x), r1(b.y), b.dir, me.epoch]);
}
let lastMood = 1;
function mood(n) {
  const t = Y.clock();
  if (!can() || n < 1 || n > 4) return;
  lastMood = n; $('moods').classList.remove('open');
  if (me.on) { if (!me.free || me.ask) return; me.emote = n; me.emoteAt = t; } else { me.p.emote = n; me.p.emoteAt = t; me.p.act = ''; }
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
  const live = can(), k = { left: held.left && live, right: held.right && live, down: held.down && live, jump: false }, leap = b => live && t - jumpAt < 7 && b.ground && (jumpAt = -99, true);
  if (me.cool > 0 && !mode.p) me.cool--; if (me.tired > 0) me.tired--;
  if (me.on) {
    const b = me.b; me.px = b.x; me.py = b.y; b.slow = me.slow;
    if (me.free && !me.ask && world) {
      if (me.hold || mode.sc) k.left = k.right = false; else k.jump = leap(b);
      B.walk(b, k, world);
      if (me.emote && (Math.abs(b.vx) > .5 || !b.ground || t - me.emoteAt > B.lasts(me.emote))) me.emote = 0;
    } else if (me.free && t - me.ask?.at > 70) me.ask = null;              // 답이 오지 않았다
  } else {
    const p = me.p, stuck = p.act === 'fall' || p.act === 'hurt' || p.act === 'shove';
    if (stuck) k.left = k.right = false; else k.jump = leap(p.b);
    p.keys = (k.left ? 1 : 0) | (k.right ? 2 : 0); B.walk(p.b, k, Y.ROOM); Y.settle(p, t);
  }
  slip.x *= .8; slip.y *= .8;
  for (const g of who.values()) if (g.no !== me.no) Y.step(g.p, t);
  for (const o of toys) { o.vy += .13; o.x += o.vx; o.y += o.vy; o.rot += o.vx * .06 + .015; }
  if (crate) { crate.x = clamp(crate.x + crate.vx, Y.BOX.from, Y.BOX.to); crate.vx *= .9; }
  report();
}
// 내 자리를 알린다. 라그 화면도 같은 규칙으로 걸리므로 자주 보낼 필요는 없다
function report() {
  const at = now(), on = me.on, b = on ? me.b : me.p.b, live = can() && !(on && (me.hold || mode.sc)), keys = live ? (held.left ? 1 : 0) | (held.right ? 2 : 0) | (held.down ? 4 : 0) : 0, em = on ? me.hold ? -1 : me.emote : me.p.emote;
  if (!welcome || !on && mode.m === 'watch') return;
  const as = [on, keys, b.dir, b.ground, em, me.epoch].join(), moving = Math.abs(b.vx) > .3 || !b.ground, gap = at - sentAt;
  if (!(as !== sentAs && gap > 34 || moving && gap > (on ? 100 : 320) || gap > (on ? 700 : 3000))) return;
  sentAs = as; sentAt = at;
  const spot = [r1(b.x), r1(b.y), r2(b.vx), r2(b.vy), b.dir, b.ground ? 1 : 0];
  send(on ? ['m', ...spot, me.epoch, em, keys] : ['b', ...spot, keys & 3, em]);
}
// 물건을 쓴 순간부터 라그의 답이 올 때까지 먼저 보여 주는 자세
function ready(act, t) {
  if (act === 'bump') return [t < 9 ? 24 : 25, []];
  if (act === 'parcel') return [16, []];
  if (act === 'bottle') return [14, [['bottle', 0, 46, 0, 0, 0, 1]]];
  if (act === 'camera') return [37, [['props2', t < 14 ? 16 : t < 28 ? 17 : 18, 40, -44, 0, 0, 1]]];
  return B.raise(act, t);
}
function ownPose(m) {
  const b = me.b, t = Y.clock();
  let cell = me.emote ? B.emote(me.emote, t - me.emoteAt) : B.cell(b, Math.floor(t)), props = [];
  if (me.ask) [cell, props] = ready(me.ask.act, t - me.ask.at); else if (me.hold && b.ground && Math.abs(b.vx) < .5) { me.holdAt ||= t; [cell, props] = B.raise(me.item, t - me.holdAt); }
  if (!me.hold) me.holdAt = 0;
  return { x: me.px + (b.x - me.px) * lag, y: me.py + (b.y - me.py) * lag, cell, dir: b.dir, k: m.k, alpha: m.alpha, rot: 0, hide: false, props: props.concat(m.hide ? [] : m.props.filter(p => p[0] === 'props1' && p[1] === 15)) };
}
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
// 방송을 켜기 전에는 라그의 방송실이 보인다
function lobby() {
  const c = game, ok = i => i.complete && i.naturalWidth > 0;
  c.setTransform(2, 0, 0, 2, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.clearRect(0, 0, 640, 360);
  if (ok(art.room)) c.drawImage(art.room, 0, 0, 640, 360);
  if (ok(art.rag)) { const w = art.rag.naturalWidth / 3, h = art.rag.naturalHeight / 2, i = now() % 3700 < 130 ? 1 : 0; c.drawImage(art.rag, i * w, 0, w, h, 238, 140, 168, 184); }
  if (ok(art.logo)) c.drawImage(art.logo, 228, 3, 186, 69.75);
}
let last = now(), lag = 0, wasLobby = true;
function frame() {
  requestAnimationFrame(frame);
  const at = now(); lag = Math.min(8, lag + (at - last) * .06); last = at;
  if (form.open) { lag = 0; form.draw(); return; }
  if (!$('picker').hidden) sheet.shot?.draw();
  while (lag >= 1) { lag--; tick(Y.clock()); }
  const t = Y.clock(), stage = mode.m === 'stage' && !mode.sc && !mode.p;
  spots.clear();
  if (mode.m && mode.m !== 'lobby') { if (wasLobby) { wasLobby = false; game.setTransform(1, 0, 0, 1, 0, 0); game.fillStyle = '#0d1124'; game.fillRect(0, 0, 1280, 720); } player.draw(game, at, LATE); } else { if (!wasLobby) { wasLobby = true; if (game.reset) game.reset(); } lobby(); }
  notes = notes.filter(o => t - o.at < o.life);
  const list = [...who.values()].filter(g => g.no === me.no ? !me.on : !onStage.has(g.no)), zones = mode.z.map(([x, w, label]) => ({ x, w, label: String(label || ''), n: 0 }));
  for (const z of zones) z.n = list.filter(g => Math.abs(g.p.b.x - z.x) < z.w / 2 + 3).length;
  const waited = mode.lb === T.waited; for (const g of who.values()) g.dim = waited && g.played > 0;
  const label = mode.p && mode.m !== 'lobby' ? '잠시 멈춤' : mode.m && mode.m !== 'lobby' && player.behind > 4000 && welcome ? '화면을 기다리는 중입니다.' : String(mode.lb || '');
  Y.draw(top, { t, mode: mode.m || 'lobby', seated: mode.m === 'watch', list, me: me.no, called: mode.cl, zones, box: mode.bx ? crate : null, toys, notes, label,
    stage: !stage ? [] : [...spots].filter(([no]) => who.has(no)).map(([no, [x, y]]) => { const g = who.get(no), s = onStage.get(no), mine = no === me.no; return { no, name: g.name, side: ITEMS[s?.item || g.item]?.side || g.side, x, y, me: mine, hearts: mine ? me.hearts : s?.hearts ?? N.hearts, crack: mine ? me.crackAt ?? -999 : s?.crack ?? -999, say: g.say }; }) });
  gauge();
}

// ---------- 옆 칸: 내 형편, 물건, 채팅 ----------
function card() {
  const g = who.get(me.no), item = ITEMS[me.item], side = SIDES[item.side], photo = PAINT.photo(self.look), badge = $('badge'), hand = $('hand');
  if (photo) $('face').style.backgroundImage = 'url(' + photo + ')';
  $('name').textContent = self.name.trim(); badge.textContent = me.rest ? '쉬는 중' : me.on ? T.stage + ' ' : g?.next ? T.next : T.row;
  if (me.on) for (let i = 0; i < N.hearts; i++) badge.append(make('i', i < me.hearts ? '' : 'gone'));
  if (me.mute) badge.append(' · ' + T.muted);
  hand.style.setProperty('--side', side.color); drawItem(hand.querySelector('canvas'), me.item);
  const b = hand.querySelector('b'), tag = make('em', '', side.name); tag.style.color = side.color; b.textContent = ''; b.append(tag, item.name + (me.wants ? ' → ' + ITEMS[me.wants].name : ''));
  hand.querySelector('span').textContent = item.pick; tools.paint(); chat.paint();
}
let gaugeAt = 0;
function gauge() {
  if (now() - gaugeAt < 90) return;
  gaugeAt = now(); const full = me.cool <= 0, el = $('hand'); el.classList.toggle('wait', !full);
  el.querySelector('#cool i').style.transform = 'scaleX(' + (full ? 1 : clamp(1 - me.cool / ITEMS[me.item].cool, 0, 1)) + ')';
}
const tools = (() => {
  const root = $('tools'), swap = make('button', '', T.swapItem), dress = make('button', '', T.dress), rest = make('button'), loud = make('button'), out = make('button', '', '나가기');
  swap.onclick = () => sheet.open('item'); dress.onclick = () => sheet.open('dress');
  rest.onclick = () => { me.rest = !me.rest; send(['r', me.rest ? 1 : 0]); card(); };
  loud.onclick = () => { quiet = !quiet; box.set('rag-guest-quiet', quiet); paint(); };
  out.onclick = () => { send(['q']); const r = room; room = null; turn++; welcome = false; setTimeout(() => r?.stop(), 400); form.show(); };
  root.append(swap, rest, dress, loud, out);
  function paint() { rest.textContent = me.rest ? T.line : T.rest; loud.textContent = quiet ? '소리 켜기' : '소리 끄기'; }
  return { paint };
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
  const log = $('log'), line = $('say').querySelector('input'); let pending = false;
  const send1 = () => { const text = line.value.trim(); line.value = ''; if (text) { if (me.mute) tip(T.youMuted); else send(['t', text.slice(0, N.chat)]); } if (!text || me.on && mode.m === 'stage') line.blur(); };
  $('say').onsubmit = e => { e.preventDefault(); if (!pending) send1(); };
  line.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'Escape') { line.blur(); return; }
    if (e.key !== 'Enter') return;
    if (e.isComposing) { pending = true; return; }                    // 한글을 쓰던 중이면 글자가 다 맺힌 뒤에 보낸다
    e.preventDefault(); send1();
  };
  line.onkeyup = e => e.stopPropagation();
  line.addEventListener('compositionend', () => { if (pending) setTimeout(() => { pending = false; send1(); }); });
  line.onfocus = () => { release(); $('hint').textContent = T.chatKeys; }; line.onblur = () => { $('hint').textContent = T.keys; };
  $('hint').textContent = T.keys;
  return {
    focus: () => line.focus(), clear() { log.textContent = ''; },
    paint() { line.placeholder = me.mute ? T.youMuted : T.chat; line.disabled = me.mute; },
    add(name, text, color) {
      const near = log.scrollHeight - log.scrollTop - log.clientHeight < 60, p = make('p', name ? '' : 'note');
      if (name) { const b = make('b', '', name); b.style.color = color; p.append(b); }
      p.append(text); log.append(p); while (log.childNodes.length > 90) log.firstChild.remove();
      if (near) log.scrollTop = log.scrollHeight;
    },
  };
})();

// ---------- 입력 ----------
const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyZ: 'bump', KeyJ: 'bump', KeyX: 'use', KeyK: 'use', KeyC: 'mood', KeyL: 'mood', Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Numpad1: 1, Numpad2: 2, Numpad3: 3, Numpad4: 4 };
function press(act) {
  if (act in held) held[act] = true; else if (act === 'jump') jumpAt = Y.clock(); else if (act === 'bump') bump(); else if (act === 'use') use(); else if (act === 'mood') moodDown(); else mood(act);
}
function lift(act) { if (act in held) held[act] = false; else if (act === 'mood') moodUp(); }
function release() { held.left = held.right = held.down = false; clearTimeout(moodTimer); moodAt = 0; me.hold = false; }
const typing = e => !!e.target.closest?.('input, textarea');
addEventListener('keydown', e => {
  if (form.open || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (sheet.close) { if (e.code === 'Escape') sheet.close(); return; }
  if (e.code === 'Enter' || e.code === 'NumpadEnter') { if (e.target.closest?.('button')) return; e.preventDefault(); if (welcome) chat.focus(); return; }
  const act = KEYS[e.code];
  if (act === undefined) return;
  e.preventDefault(); if (!e.repeat) press(act);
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
  if (!welcome) { if (at - helloAt > (refused ? 8000 : 3000) && helloAt) hello(); return; }
  if (at - saidAt > 2000) send(['y', document.hidden ? 1 : 0]);
  const odd = me.on !== onStage.has(me.no) || me.on && !me.free && at - (me.forcedAt || at) > 4500;
  if (!odd) me.lostAt = 0; else if (!me.lostAt) me.lostAt = at; else if (at - me.lostAt > 1300) { me.lostAt = 0; me.forcedAt = at; send(['w']); }
}, 500);
if (!code) form.show(T.oldLink);
// 로컬판에서는 처음 난 오류 한 줄을 화면 아래에 적는다
if (/^(localhost|127\.)/.test(location.hostname)) addEventListener('error', e => { if (!e.message) return; const p = make('p', '', '오류: ' + e.message + ' (' + (e.filename || '').split('/').pop().split('?')[0] + ':' + e.lineno + ')'); p.style.cssText = 'position:fixed;left:8px;bottom:4px;margin:0;font-size:12px;color:#ee9383;z-index:9'; document.body.append(p); }, { once: true });
requestAnimationFrame(frame);
})();
