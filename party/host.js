/* 방청객 난입의 방송하는 쪽. 초대 링크와 명단, 내보내기와 채팅 막기, 누가 무대에 오를지, 화면 보내기를 맡는다.
   켜기 전에는 아무 일도 하지 않는다. 켠 뒤에도 여기서 난 오류가 본 게임을 멈추게 하지 않는다. */
(function () {
'use strict';
const D = window.PARTY_DATA, { N, ITEMS, SIDES, FAKE, TEXT: T, fill, lookOf } = D;
const NET = window.PARTY_NET, TAPE = window.PARTY_TAPE, PAINT = window.PARTY_PAINT, Y = window.PARTY_GALLERY, { clamp } = window.PARTY_BODY;
const SITE = 'https://pshf41159-cmd.github.io/raglike-live/', STORE = 'rag-party-room', KEEP = 12 * 3600e3;
const LOCAL = !/^https?:$/.test(location.protocol) || /^(localhost|127\.|\[::1\])/.test(location.hostname);
const SOUNDS = ['aim', 'scrape', 'bonk', 'smack', 'push', 'reach', 'fold', 'drop', 'open', 'catch', 'slide', 'lid', 'lens', 'swap', 'head', 'return'];
const boot = Math.random().toString(36).slice(2, 9);
const pick = list => list[Math.floor(Math.random() * list.length)], r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, now = () => performance.now();

let G = null, api = null, link = 'off', locked = false, code = '', version = 0, stage = null, yard = null, canvas = null, brush = null;
let mode = 'lobby', waiting = false, called = 0, hover = 0, copied = 0, lastVod = null, roomNo = 0, order = 0, nextNo = 1;
const guests = new Map(), away = new Map();       // 들어와 있는 사람, 잠깐 나간 사람(다시 오면 이어진다)
let out = [], notes = [], records = [], undoing = null;                   // 내보낸 사람, 알림, 다시보기에 실릴 일
const bump = () => { version++; };
let oops = false;                      // 로컬판에서는 처음 난 오류를 화면 아래에 적게 한다(index.html)
const safe = (run, other) => (...a) => { try { return run(...a); } catch (e) { console.warn('방청객 난입:', e); if (LOCAL && !oops) { oops = true; setTimeout(() => { throw e; }); } return typeof other === 'function' ? other(...a) : other; } };

// ---------- 글 다듬기 ----------
const plain = (s, n) => [...String(s ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\u2028\u2029]/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim()].slice(0, n).join('');
const keyOf = s => s.normalize('NFKC').toLowerCase().replace(/[\s._\-]/g, '');
const cut = (s, n) => [...s].length > n ? [...s].slice(0, n - 1).join('') + '…' : s;

// ---------- 켜고 끄기 ----------
function saved() {
  try { const o = JSON.parse(localStorage.getItem(STORE)); if (o?.secret?.dh?.d && Date.now() - o.secret.at < KEEP) return o; } catch (e) { /* 없는 것으로 친다 */ }
  return null;
}
let secret = null, turns = 0;
const keep = () => { try { localStorage.setItem(STORE, JSON.stringify({ secret, out: out.slice(-60) })); } catch (e) { /* 이번 방송에서만 쓴다 */ } };
async function connect(next) {
  secret = next; keep();
  const turn = ++turns;                  // 링크를 바꾸면 예전 줄에서 오는 소식은 듣지 않는다
  api = await NET.host(secret, { state(s) { if (turn === turns) { link = s; bump(); } }, message: safe((id, said, first) => { if (turn !== turns || !api) return; if (first) hello(id, said); else hear(id, said); }) });
  code = api.code; bump();
}
async function open() {
  if (api || link === 'making') return;
  if (location.protocol === 'file:') { link = 'file'; bump(); return; }        // 파일로 바로 연 화면에서는 옷 색을 입힐 수 없다
  link = 'making'; bump();
  try {
    if (!NET.able()) throw new Error('old');
    const old = saved();
    out = (Array.isArray(old?.out) ? old.out : []).filter(o => o && typeof o.key === 'string').map(o => ({ ...o, look: lookOf(o.look) }));
    await connect(old?.secret || await NET.newRoom());
    begin();
  } catch (e) { console.warn(e); api = null; link = 'fail'; bump(); }
}
function begin() {
  const frame = document.getElementById('frame');
  canvas = document.createElement('canvas'); canvas.width = 1280; canvas.height = 820; canvas.className = 'party-top'; brush = canvas.getContext('2d');
  const row = document.createElement('div'); row.className = 'party-row';
  frame.classList.add('party'); frame.append(canvas, row);
  const spot = e => { const r = row.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 640, Y.TOP + (e.clientY - r.top) / r.height * 50]; };
  row.addEventListener('pointermove', e => { hover = Y.at(list(), ...spot(e))?.no || 0; row.style.cursor = hover && mode !== 'stage' ? 'pointer' : ''; });
  row.addEventListener('pointerleave', () => { hover = 0; });
  row.addEventListener('mousedown', e => e.preventDefault());
  row.addEventListener('click', e => { const g = Y.at(list(), ...spot(e)); if (g) call(g); });
  PAINT.load(); TAPE.wire(document.getElementById('game').getContext('2d'));
  for (const n of SOUNDS) SFX_MANIFEST['show_guest_' + n] ||= { file: D.ART + n + '.wav', volume: .75, pitch: .04, cooldownMs: 60 };
  for (const n of SOUNDS) sound(n, 0);              // 미리 읽어 둔다
  stage = window.PARTY_STAGE.make(G, {
    you: a => { a.ask = true; if (!asked) { asked = true; queueMicrotask(answer); } }, note, sfx: (n, v) => { sound(n, v); noise.push([n, r1(v)]); }, talk: line, down, toy: (kind, x, vx) => yard.toss(kind, x - G.camX, vx), record, swap, pool() {},
  });
  yard = Y.yard({ t: Y.clock, head(g, n) { Y.play(g.p, 'head', Y.clock()); acts.push([g.no, 'head']); noise.push(['head', .8]); sound('head', .6); if (n === 6) note(cut(g.name, 10) + ' 님, 여섯 번째 튕겼습니다.'); },
    wear(g, kind) { g.wear = kind; g.wearTill = Y.clock() + 420; noise.push(['bonk', .5]); sound('bonk', .4); }, push(g, dir) { api?.tell(g.id, { k: 'hit', d: dir }); g.p.b.vx = dir * 4; Y.play(g.p, 'hurt', Y.clock()); acts.push([g.no, 'hurt']); noise.push(['smack', .4]); sound('smack', .3); }, flag() { noise.push(['open', .7]); sound('open', .7); } });
  G.party = { near: safe(stage.near, f => f), stomp: safe(stage.stomp, false), quake: safe(stage.quake), guard: safe(stage.guard, false), tick: safe(tick), room: safe(room), draw: safe((c, part) => stage.draw(c, part, between)) };
  timer = setInterval(safe(beat), 100);
  lastVod = G.vod; mode = ''; last = now(); whole = true;
}
let timer = 0;
function close() {
  if (!api) { link = 'off'; bump(); return; }
  api.say({ k: 'bye' });
  const old = api; setTimeout(() => old.close(), 500);
  turns++; api = null; link = 'off'; locked = false; clearInterval(timer); G.party = null; stage.close(); TAPE.unwire();
  guests.clear(); away.clear(); records = []; notes = []; called = 0; undoing = null;
  const frame = document.getElementById('frame');
  frame.classList.remove('party'); frame.querySelectorAll('.party-top,.party-row,.party-link').forEach(e => e.remove()); canvas = null;
  bump();
}
// 새 링크. 안에 있는 사람에게만 새 주소를 따로 알려 준다. 내보낸 사람은 받지 못한다
async function renew() {
  if (!api) return;
  const old = api, next = await NET.newRoom(), to = await NET.codeOf(next);
  for (const g of guests.values()) { old.tell(g.id, { k: 'move', c: to }); g.seen = now() + 9000; }
  setTimeout(() => old.close(), 900);
  try { await connect(next); } catch (e) { console.warn(e); link = 'fail'; }
  bump();
}
function lock() { locked = !locked; note(locked ? T.locked : T.unlocked); bump(); }
const address = here => (here && /^https?:$/.test(location.protocol) ? new URL('join.html', location.href).href.split('#')[0] : LOCAL ? SITE + 'join.html' : new URL('join.html', location.href).href.split('#')[0]) + '#' + code;
async function copy(url) {
  let ok = false;
  try { await navigator.clipboard.writeText(url); ok = true; } catch (e) {
    const el = document.createElement('textarea'); el.value = url; el.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(el); el.select();
    try { ok = document.execCommand('copy'); } catch (err) { /* 아래에서 직접 고르게 한다 */ } el.remove();
  }
  if (ok) { copied = now(); bump(); setTimeout(bump, 1700); return; }
  // 복사를 막아 둔 브라우저. 주소를 보여 주고 직접 복사하게 한다
  document.querySelector('.party-link')?.remove();
  const el = document.createElement('input'); el.className = 'party-link'; el.readOnly = true; el.value = url;
  for (const n of ['keydown', 'keyup']) el.addEventListener(n, e => { e.stopPropagation(); if (e.key === 'Escape' || e.key === 'Enter') el.remove(); });
  el.addEventListener('blur', () => el.remove()); document.getElementById('frame').appendChild(el); el.focus(); el.select();
}

// ---------- 들어오고 나가기 ----------
const refuse = (id, why) => { api.tell(id, { k: 'no', why }); setTimeout(() => { if (!guests.has(id)) api?.forget(id); }, 400); };
function hello(id, said) {
  if (said?.h !== 1) return;
  const name = plain(said.name, N.name), key = keyOf(name), dev = plain(said.dev, 24);
  let g = guests.get(id);
  if (!key || key === '라그' || key === 'rag') return refuse(id, 'name');
  if (out.some(o => o.id === id || o.dev && o.dev === dev || o.key === key)) return refuse(id, 'out');
  const twin = [...guests.values()].find(o => o.key === key && o.id !== id);
  if (twin && !(dev && twin.dev === dev) && now() - twin.seen < 7000) return refuse(id, 'taken');
  if (!g) {
    if (locked && !away.has(id) && !(twin && twin.dev === dev)) return refuse(id, 'shut');
    if (twin) { api.tell(twin.id, { k: 'no', why: 'twice' }); leave(twin, true); }
    if (guests.size >= N.most) return refuse(id, 'full');
    const old = away.get(id) || twin; away.delete(id);
    g = old ? Object.assign(old, { id }) : { id, no: nextNo++, sat: 0, came: order++, played: 0, rest: false, mute: false, epoch: 0, backs: [], p: Y.puppet(60 + Math.random() * 520), say: null, wear: '', wearTill: 0, words: 3, wordAt: 0, last: '', on: false };
    guests.set(id, g);
    Object.assign(g, { name, key, dev, look: lookOf(said.look) }); carry(g, said.item);
    if (!old) { note(fill(T.came, { 이름: name, 물건: ITEMS[g.item].name })); fake([2, 7], .5); }
  } else { Object.assign(g, { name, key, dev, look: lookOf(said.look) }); if (!g.on) carry(g, said.item); }
  g.seen = now(); g.on = !!stage.actorOf(g.no);
  api.tell(id, { k: 'in', no: g.no, item: g.item, rest: g.rest ? 1 : 0, mute: g.mute ? 1 : 0, x: r1(g.p.b.x) });
  api.tell(id, { k: 'css', s: window.SHOW_UI.css || '' }); api.tell(id, { k: 'ui', h: shownUi }); api.tell(id, state());
  const a = stage.actorOf(g.no); if (a) { a.ask = true; answer(); }
  roster = 0; bandAll = 0; whole = true; bump();
}
const carry = (g, item) => { g.item = ITEMS[item] ? item : g.item || 'bottle'; g.side = ITEMS[g.item].side; g.wants = ''; };
function leave(g, quiet) {
  guests.delete(g.id); stage.drop(g.no); g.on = false;
  if (called === g.no) called = 0;
  if (!quiet) { away.set(g.id, g); if (away.size > 80) away.delete(away.keys().next().value); note(fill(T.left, { 이름: g.name })); }
  api?.forget(g.id); roster = 0; bump();
}
const byNo = no => [...guests.values()].find(g => g.no === no);
function kick(no) {
  const g = byNo(no);
  if (!g) return;
  api.tell(g.id, { k: 'no', why: 'out' });
  undoing = { id: g.id, dev: g.dev, key: g.key, name: g.name, look: { ...g.look }, no: g.no };
  out.push(undoing); keep();
  records = records.filter(o => !o.who.includes(g.no));                       // 내보낸 사람은 다시보기에서도 뺀다
  leave(g, true); note(fill(T.kicked, { 이름: g.name })); gone.push(g.no);
}
function undo(key) { const o = out.find(q => q.key === key); if (!o) return; out = out.filter(q => q !== o); keep(); if (undoing === o) undoing = null; note(fill(T.undone, { 이름: o.name })); bump(); }
function mute(no) { const g = byNo(no); if (!g) return; g.mute = !g.mute; g.say = null; api.tell(g.id, { k: 'mute', on: g.mute ? 1 : 0 }); note(fill(g.mute ? T.mutedDone : T.allowed, { 이름: g.name })); roster = 0; bump(); }

// ---------- 말 ----------
let fakeAt = -1e9;
const viewers = () => window.DATA.STREAM_CHAT.viewers;
// 원래 채팅창에 있던 시청자들이 끼어든다
function fake(list, chance) { const t = now(); if (t - fakeAt < 11000 || Math.random() > chance) return; fakeAt = t; const text = FAKE[pick(list)], who = pick(viewers()); setTimeout(() => { if (!api) return; G.liveChat(who, text); api.say({ k: 'talk', w: who, t: text }); }, 700); }
function note(text, color) { notes.push({ text, color, at: Y.clock(), life: 230 }); if (notes.length > 6) notes.shift(); api?.say({ k: 'note', t: text }); }
function utter(g, text) { g.say = { text, at: Y.clock(), life: 170 + [...text].length * 4 }; }
function line(g, text) { utter(g, text); G.liveChat(g.name, cut(text, 32)); api.say({ k: 'chat', no: g.no, t: text, a: 1 }); if (g.item === 'parcel') fake([5], .35); if (g.item === 'lunch') fake([4], .5); if (g.item === 'bucket') fake([1], .35); }
function talk(g, raw) {
  const text = plain(raw, N.chat).replace(/(https?:\/\/|www\.)\S+/gi, '(링크)'), t = now();
  if (!text) return;
  if (g.mute) { api.tell(g.id, { k: 'mute', on: 1 }); return; }
  g.words = Math.min(3, g.words + (t - g.wordAt) / 1400); g.wordAt = t;
  if (g.words < 1 || text === g.last && t - g.lastAt < 6000) { api.tell(g.id, { k: 'slow' }); return; }
  g.words--; g.last = text; g.lastAt = t;
  utter(g, text); G.liveChat(g.name, cut(text, 34)); api.say({ k: 'chat', no: g.no, t: text });
}
const noise = [];
const sound = (n, v = 1) => G.host.sfx('guest_' + n, v, 3);

// ---------- 시청자가 보낸 것 ----------
function hear(id, said) {
  const g = guests.get(id);
  if (!g || !Array.isArray(said)) return;
  g.seen = Math.max(g.seen, now());
  const [k, ...a] = said, t = Y.clock();
  switch (k) {
    case 'm': stage.report(g.no, a); break;
    case 'b': if (!g.on && a.length === 8 && a.every(Number.isFinite) && mode !== 'watch') { Y.told(g.p, a, t); g.p.fresh = true; } break;
    case 'x': stage.use(g.no, true, ...a); break;
    case 'z': if (g.on) stage.use(g.no, false, ...a); else if (mode === 'lobby' || mode === 'cards') { g.p.b.dir = a[2] < 0 ? -1 : 1; if (!Y.busy(g.p, t)) { Y.play(g.p, 'shove', t); acts.push([g.no, 'shove']); const hit = yard.shove(g, list()); if (hit === 'box') { sound('push', .3); noise.push(['push', .4]); } } } break;
    case 'e': cheer(g, a[0]); break;
    case 't': talk(g, a[0]); break;
    case 'i': want(g, a[0]); break;
    case 'r': g.rest = !!a[0]; roster = 0; bump(); break;
    case 'p': g.look = lookOf(a[0]); roster = 0; bump(); break;
    case 'k': if (now() - wholeAt > 2000) whole = true; break;
    case 'w': { const s = stage.actorOf(g.no); if (s) { s.ask = true; answer(); } else api.tell(id, { k: 'row', x: r1(g.p.b.x) }); break; }      // 제 처지를 다시 묻는다
    case 'y': g.idle = !!a[0]; break;
    case 'q': leave(g); break;
  }
}
// 감정 표현에 붙는 말은 가끔만
function cheer(g, n) { const o = D.EMOTES[n - 1], t = now(); if (!o || t - (g.cheerAt || -1e9) < 14000 || g.mute) return; g.cheerAt = t; utter(g, o.say); api.say({ k: 'chat', no: g.no, t: o.say, a: 2 }); }
// 무대에 있는 동안 고른 물건은 다음 방부터 든다
function want(g, item) {
  if (!ITEMS[item]) return;
  if (g.on) { g.wants = item; api.tell(g.id, { k: 'next', i: item }); return; }
  const was = g.side; carry(g, item); if (was !== g.side) note(fill(T.moved, { 이름: g.name, 편: SIDES[g.side].name }));
  api.tell(g.id, { k: 'next', i: item }); roster = 0; bump();
}
// 라그의 지목. 불린 사람은 가운데로 나오면 크게 보인다
function call(g) { if (mode === 'stage' || mode === 'watch') return; called = called === g.no ? 0 : g.no; if (called) note(fill(T.call, { 이름: g.name }), '#ffe2a8'); G.host.sfx('ui_pick', .7); bump(); }

// ---------- 무대에 오르기 ----------
const quietRoom = () => G.job?.kind === 'tale';
function room() {
  off(); stage.close(); yard.clear(); roomNo++;
  waiting = !quietRoom() && (G.isBossRoom() || !!G.mail?.card);
}
// 앞방에서 쉰 사람 먼저, 그다음 오래 기다린 사람. 양쪽 편에서 셋씩 부르고 빈자리는 다른 쪽이 채운다
function nextUp() {
  const by = (a, b) => b.sat - a.sat || a.came - b.came, side = g => g.wants ? ITEMS[g.wants].side : g.side, ready = [...guests.values()].filter(g => !g.rest && !g.idle && now() - g.seen < 6500).sort(by);
  const foe = ready.filter(g => side(g) === 'foe'), ally = ready.filter(g => side(g) === 'ally'), half = N.stage / 2, up = [...foe.splice(0, half), ...ally.splice(0, half)];
  for (const g of [...foe, ...ally].sort(by)) if (up.length < N.stage) up.push(g);
  return up;
}
function lineup() {
  for (const g of guests.values()) if (g.wants) { const was = g.side; carry(g, g.wants); if (was !== g.side) note(fill(T.moved, { 이름: g.name, 편: SIDES[g.side].name })); }
  const up = nextUp();
  for (const g of guests.values()) { const on = up.includes(g); g.on = on; g.wear = ''; if (on) { if (g.fellIn) note(fill(T.revived, { 이름: g.name })); g.fellIn = false; g.sat = 0; g.came = order++; g.played++; } else if (!g.rest) g.sat++; }
  return up;
}
function tick() {
  if (G.state !== 'play') return;
  if (waiting) { waiting = false; stage.enter(lineup()); roster = 0; bump(); }
  stage.tick();
}
function off() { for (const g of guests.values()) { if (!g.on) continue; const a = stage.actorOf(g.no); if (a) sit(g, a.b.x - G.camX); else g.on = false; } roster = 0; }
function sit(g, x) { g.on = false; const p = g.p; p.b.x = clamp(x, 16, 624); p.b.y = Y.FLOOR; p.b.vx = 0; p.b.vy = 0; p.b.ground = true; p.off = { x: 0, y: 0 }; Y.play(p, 'stand', Y.clock()); api?.tell(g.id, { k: 'row', x: r1(p.b.x) }); p.fresh = true; }
function down(g, x) { g.fellIn = true; sit(g, x - G.camX); Y.play(g.p, 'fall', Y.clock()); acts.push([g.no, 'fall']); fake([0], .8); roster = 0; bump(); }
let asked = false;
function answer() {
  asked = false;
  if (!api) return;
  for (const a of stage.actors) if (a.ask) { a.ask = false; const b = a.b; api.tell(a.g.id, { k: 'you', ep: a.epoch, f: a.free ? 1 : 0, x: r1(b.x), y: r1(b.y), vx: r2(b.vx), vy: r2(b.vy), d: b.dir, h: a.hearts, c: Math.round(a.cool), i: a.item, s: a.slow > 0 ? 1 : 0, w: a.swapped ? 1 : 0 }); }
}
function swap(a, o) { for (const s of [a, o]) { carry(s.g, s.item); note(fill(T.moved, { 이름: s.g.name, 편: SIDES[s.g.side].name })); } roster = 0; bump(); }
function record(kind, a, b, turned) {
  const g = a?.g;
  if (!g) return;
  const put = (key, who, words) => { records.unshift({ key, room: roomNo, who: who.map(q => q.no), looks: who.map(q => ({ ...q.look })), name: g.name, text: fill(D.VOD[key], words) }); records = records.filter((o, i) => i < 24); };
  if (kind === 'back') { g.backs.unshift({ item: a.item, look: { ...g.look } }); g.backs.length = Math.min(4, g.backs.length); g.hits = (g.hits || 0) + 1; if (g.side === 'ally') fake([3], .5); bump(); }
  if (kind === 'boss' || kind === 'lastHit') fake([6], 1);
  if (kind === 'lastHit' && ITEMS[b].side === 'foe') put('lastHit', [g], { a: g.name });
  if (kind === 'ride') put('parcelBucket', [g, b.g], { a: g.name, b: b.g.name });
  if (kind === 'pull' && b?.g) put('lunchPull', [g, b.g], { a: g.name, b: b.g.name });
  if (kind === 'photo') put('photo', [g, ...b.map(o => o.g)], { a: g.name });
}

// ---------- 라그가 고를 때 ----------
// 고르는 화면마다 관람석에 깔리는 자리
function zones() {
  if (mode !== 'cards') return [];
  switch (G.state) {
    case 'inbox': return G.mail.offer.map((o, i, all) => ({ x: 320 + (i - (all.length - 1) / 2) * 150, label: i + 1 + '번', w: 104 }));
    case 'reward': return G.rewards.map((o, i, all) => ({ x: 320 + (i - (all.length - 1) / 2) * 176, label: '', w: 110 }));
    case 'shop': return G.shop.items.map((o, i) => ({ x: [295, 426, 554][i], label: '', w: 96, sold: !!o.sold }));
    case 'vote': return G.voteOpts.map((o, i) => ({ x: 226 + i * 188, label: '', w: 110 }));
  }
  return [];
}
const inside = (z, g) => Math.abs(g.p.b.x - z.x) < z.w / 2 + 3;
let acts = [], gone = [];
function chose(kind, i) {
  if (!api) return;
  const all = zones(), t = Y.clock();
  if (!all[i] && (kind !== 'reward' || i >= 0)) return;
  for (const g of guests.values()) {
    const n = all.findIndex(z => inside(z, g));
    if (g.on || n < 0) continue;
    const act = n === i ? { inbox: 'fall', reward: 'cheer', shop: 'wave' }[kind] : kind === 'reward' ? 'puzzled' : '';
    if (act) { Y.play(g.p, act, t); acts.push([g.no, act]); }
  }
}

// ---------- 다시보기 ----------
function vod(v) {
  const near = v.kind === 'dead' ? records.filter(o => o.room === roomNo) : records, seen = new Set(), lines = [];
  for (const o of near.length ? near : records) if (!seen.has(o.key) && o.who.every(no => byNo(no) || [...away.values()].some(g => g.no === no)) && lines.length < 2) { seen.add(o.key); lines.push({ name: o.name, text: o.text, looks: o.looks, group: o.key === 'photo' }); }
  if (lines.length) { const pins = v.comments.filter(c => c.pin), rest = v.comments.filter(c => !c.pin); v.comments = [...pins, ...lines, ...rest].slice(0, 4); }
  vodAt = Y.clock(); records = [];
}
let vodAt = 0;
function label() {
  if (G.vod && ['dead', 'over', 'win'].includes(G.state) && vodAt) { const n = Y.clock() - vodAt; return n > 420 && [...guests.values()].some(g => !g.played) && Math.floor(n / 360) % 2 ? T.waited : T.today; }
  if (mode === 'watch' && G.state === 'play' && quietRoom()) return T.inGame;
  if (mode === 'watch' && ['story', 'talk', 'scene'].includes(G.state)) return T.inStory;
  if (mode === 'lobby') return guests.size ? T.pushing : T.waiting;
  if (stage?.live && stage.opening()) return T.aim;
  return '';
}

// ---------- 매 장 ----------
const list = () => [...guests.values()].filter(g => !g.on);
const filming = () => { const m = G.wx; return !!(m && (m.scene || m.ending) || G.scene); };
function modeNow() {
  const s = G.state;
  if (s === 'title' || s === 'pick') return 'lobby';
  if (s === 'play') return stage.live || waiting ? 'stage' : 'watch';
  return ['inbox', 'reward', 'shop', 'vote'].includes(s) ? 'cards' : 'watch';
}
let last = 0, lag = 0, taping = false, whole = false, wholeAt = -1e9, tapeAt = 0, fuel = 0, fuelAt = 0, sending = Promise.resolve();
let between = 1;                       // 지난 틱과 이번 틱 사이의 어디쯤인가
const before = safe(alpha => {
  if (!api || !stage) return;
  between = alpha;
  const t = now(), next = modeNow();
  if (next !== mode) {
    if (next !== 'cards') called = 0;
    if (next !== 'watch') vodAt = 0;
    mode = next; yard.open(mode === 'lobby'); if (mode === 'lobby') yard.clear(); if (mode === 'watch') for (const g of guests.values()) g.p.keys = 0;
    bump();
  }
  // 대사나 이야기가 끼어들어도 무대는 그대로 두고, 방이 끝났을 때만 내려온다
  if (stage.live && !['play', 'talk', 'story', 'scene', 'vote'].includes(G.state)) { off(); stage.close(); }
  if (G.vod !== lastVod) { lastVod = G.vod; if (G.vod) vod(G.vod); }
  lag = Math.min(8, lag + (t - last) * .06); last = t;
  while (lag >= 1) {
    lag--;
    const ticks = Y.clock();
    for (const g of guests.values()) { if (!g.on) Y.step(g.p, ticks); if (g.wear && ticks > g.wearTill) { g.wear = ''; Y.play(g.p, 'stand', ticks); } }
    yard.tick(list(), mode !== 'watch');
  }
  for (const a of stage.actors) a.sx = null;
  // 화면 보내기. 보낼 수 있는 양을 넘기면 장수를 줄인다
  const rate = clamp(400 / Math.max(1, guests.size), 10, 26) * 1024;
  fuel = Math.min(rate * 1.2, fuel + (t - fuelAt) / 1000 * rate); fuelAt = t;
  taping = guests.size > 0 && api.open && mode !== 'lobby' && t - tapeAt > 64 && (fuel > 0 || whole) && api.load() < 65536;
  if (taping) TAPE.begin();
});
const after = safe(() => {
  if (!api || !stage) return;
  if (taping) {
    taping = false;
    const frame = TAPE.end(), t = now();
    if (frame) {
      const full = whole && t - wholeAt > 1500 || t - wholeAt > 20000, bytes = TAPE.encode(frame, t, full), to = api;
      if (full) { whole = false; wholeAt = t; }
      tapeAt = t;
      sending = sending.then(() => NET.squeeze(bytes)).then(z => { fuel -= z.length; to.cast(NET.TAPE, z); }).catch(() => {});
    }
  }
  const t = Y.clock(), shut = G.host.paused() || filming() || G.state !== 'play', all = zones();
  notes = notes.filter(o => t - o.at < o.life);
  for (const z of all) z.n = list().filter(g => inside(z, g)).length;
  const waited = label() === T.waited;
  for (const g of guests.values()) g.dim = waited && g.played > 0;
  Y.draw(brush, { t, mode, seated: mode === 'watch', list: list(), hover, called, zones: all, box: yard.box, toys: yard.toys, label: label(), notes: G.host.paused() ? [] : notes,
    stage: shut ? [] : stage.actors.map(a => ({ no: a.no, name: a.g.name, side: ITEMS[a.item].side, x: a.sx, y: a.sy, hearts: a.hearts, crack: a.crack || -999, say: a.g.say })) });
});

// ---------- 0.1초마다: 명단, 처지, 관람석 ----------
let roster = 0, modeWas = '', modeAt = 0, bandAt = 0, bandAll = 0, uiAt = 0, uiWas = '', shownUi = '', thumbAt = 0;
function state() {
  const m = { k: 'mode', b: boot, m: mode, sc: filming() ? 1 : 0, p: G.host.paused() || document.hidden ? 1 : 0, lb: label(), cl: called, bx: yard.box ? 1 : 0, z: zones().map(z => [r1(z.x), z.w, z.label]), on: stage.actors.map(a => [a.no, a.hearts, a.item]) };
  if (stage.live) { m.w = stage.room.width; m.pl = stage.room.plats.map(q => q.slice(0, 3)); }
  return m;
}
function beat() {
  if (!api) return;
  const t = now(), ticks = Y.clock();
  for (const g of [...guests.values()]) if (t - g.seen > 13000) leave(g);
  if (!guests.size) { if (t - modeAt > 3000) { modeAt = t; api.say({ k: 'up', b: boot }); } return; }      // 라그가 화면을 새로 열었으면 시청자가 이걸 듣고 다시 인사한다
  if (gone.length) { api.say({ k: 'gone', l: gone }); gone = []; }
  if (roster === 0 || t - roster > 9000) { roster = t; const next = nextUp(); api.say({ k: 'roster', b: boot, l: [...guests.values()].map(g => [g.no, g.name, g.look.o, g.look.h, g.look.c, g.look.d, g.item, g.rest ? 1 : 0, next.includes(g) ? 1 : 0, g.played]) }); }
  const m = state(), text = JSON.stringify(m);
  if (text !== modeWas || t - modeAt > 4000) { modeWas = text; modeAt = t; api.say(m); }
  if (t - bandAt > 160) {
    const every = t - bandAll > 3000, near = list().filter(g => every || g.p.fresh), o = { k: 'band' };
    if (every) bandAll = t;
    if (near.length && mode !== 'watch' || every) o.l = near.map(g => { const b = g.p.b; g.p.fresh = false; return [g.no, r1(b.x), r1(b.y), r2(b.vx), r2(b.vy), b.dir, b.ground ? 1 : 0, g.p.keys, g.p.emote]; });
    if (yard.toys.length || toysWere) o.t = yard.toys.map(q => [q.kind === 'bucket' ? 1 : 0, r1(q.x), r1(q.y), r2(q.vx), r2(q.vy), r2(q.rot)]);
    toysWere = yard.toys.length;
    if (yard.box) { const q = [r1(yard.box.x), r2(yard.box.vx), yard.box.wall, yard.box.flag], s = q.join(); if (s !== boxWas || every) { boxWas = s; o.x = q; } }
    const worn = list().filter(g => g.wear).map(g => [g.no, g.wear]), w = JSON.stringify(worn);
    if (w !== wornWas || every) { wornWas = w; o.w = worn; }
    if (acts.length) { o.a = acts; acts = []; }
    if (noise.length) o.s = noise.splice(0, noise.length).slice(-6);
    if (Object.keys(o).length > 1) { bandAt = t; api.say(o); }
  }
  if (t - uiAt > 200) { uiAt = t; mirror(t); }
}
let toysWere = 0, boxWas = '', wornWas = '[]';
// 고르는 화면은 그림이 아니라 글과 단추라서 그대로 베껴 보낸다. 방송실과 멈춤 화면은 보내지 않는다
function mirror(t) {
  if (G.host.paused() || window.SHOW_UI.busy) return;
  const root = G.host.root, html = mode === 'lobby' ? '' : root.innerHTML.replace(/ data-(act|dig|spin|n)="[^"]*"/g, '').replace(/background-image:\s*url\((&quot;|'|)data:[^)]*\)/g, '');
  if (html === uiWas || html.length > 90000) return;
  uiWas = shownUi = html; api.say({ k: 'ui', h: html });
  const cv = root.querySelector('canvas[data-vod="now"]');
  if (cv && t - thumbAt > 8000) { thumbAt = t; setTimeout(() => { try { const small = document.createElement('canvas'); small.width = 480; small.height = 270; small.getContext('2d').drawImage(cv, 0, 0, 480, 270); api?.say({ k: 'pic', s: small.toDataURL('image/webp', .7) }); } catch (e) { /* 파일로 연 화면에서는 보내지 않는다 */ } }, 1400); }
}

const CSS = `
#frame.party{width:min(100vw,calc((100vh - 12px)*64/41));aspect-ratio:64/41}
#frame.party #game{height:87.804878%}
#frame.party #ui{inset:0 0 auto 0;height:87.804878%}
#frame .party-top{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}
#frame .party-row{position:absolute;left:0;right:0;bottom:0;height:12.195122%;z-index:4}
#frame .party-link{position:absolute;z-index:7;left:10%;top:42%;width:80%;padding:.7em 1em;font:700 15px "Malgun Gothic",sans-serif;background:#10162e;color:#f4ecd8;border:2px solid #a4dacb;border-radius:6px}
@media(pointer:coarse){#frame.party{width:min(100vw,calc((100vh - 76px)*64/41))}}
`;
function install(game) {
  G = game;
  if (document.getElementById('tr')) return;      // 시험방에서는 켜지 않는다
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  // 라그가 무엇을 골랐는지 관람석이 알아야 한다
  const mail = G.openMail, take = G.chooseReward, buy = G.show.buy;
  G.openMail = i => { safe(chose)('inbox', i); return mail(i); };
  G.chooseReward = i => { safe(chose)('reward', i); return take(i); };
  G.show.buy = (...a) => { const i = a[0], was = G.shop?.items?.[i]?.sold, back = buy.apply(G.show, a); if (typeof i === 'number' && !was && G.shop?.items?.[i]?.sold) safe(chose)('shop', i); return back; };
}
window.PARTY = {
  install, before, after, wire: c => { if (api) TAPE.wire(c); }, open, close, renew, lock, kick, undo, mute, call,
  copy: () => copy(address()), tab: () => window.open(address(true), '_blank'), LOCAL, SITE,
  get on() { return !!api; }, get link() { return link; }, get locked() { return locked; }, get version() { return version; }, get copied() { return now() - copied < 1600; },
  get list() { return [...guests.values()].sort((a, b) => b.on - a.on || a.came - b.came); }, get out() { return out; }, get undoing() { return undoing; }, get mode() { return mode; },
  get votes() { const all = list(); return zones().map(z => all.filter(g => inside(z, g)).length); },
};
})();
