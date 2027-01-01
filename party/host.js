/* 방청객 난입의 방송하는 쪽. 초대 링크와 명단, 내보내기와 채팅 막기, 소환, 도움 요청과 빙의, 신의 손, 화면과 소리 보내기를 맡는다.
   일반 방: 시청자는 관람석에서 뛰어다니고, 물건은 저마다 제 쿨타임만 기다렸다가 언제든 넣는다(gifts.js). 보스방에서도 넣을 수 있다.
   보스방: 시청자가 직접 난간을 넘어 무대에 올라온다(stage.js). 라그가 관람석에서 잡아 끌어올리면 일반 방에서도 올라온다(pull). 관람석의 놀이는 play.js.
   켜기 전에는 아무 일도 하지 않는다. 켠 뒤에도 여기서 난 오류가 본 게임을 멈추게 하지 않는다. */
(function () {
'use strict';
const D = window.PARTY_DATA, { N, ITEMS, GIFTS, GRADES, GAMES, SIDES, FAKE, TEXT: T, fill, lookOf } = D;
const NET = window.PARTY_NET, TAPE = window.PARTY_TAPE, PAINT = window.PARTY_PAINT, Y = window.PARTY_GALLERY, { clamp } = window.PARTY_BODY;
const SITE = 'https://pshf41159-cmd.github.io/raglike-live/', STORE = 'rag-party-room', KEEP = 12 * 3600e3;
const LOCAL = !/^https?:$/.test(location.protocol) || /^(localhost|127\.|\[::1\])/.test(location.hostname);
const SOUNDS = ['aim', 'scrape', 'bonk', 'smack', 'push', 'reach', 'fold', 'drop', 'open', 'catch', 'slide', 'lid', 'lens', 'swap', 'head', 'return', 'spring', 'floor', 'leap', 'stamp', 'paper', 'pour', 'freeze', 'crack', 'fuse', 'bang', 'bulge'];
const birth = () => Math.random().toString(36).slice(2, 9);
let boot = birth();                                                            // 이번 방송의 이름. 바뀌면 시청자 화면이 받아 둔 번호를 모두 버린다
const pick = list => list[Math.floor(Math.random() * list.length)], r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, now = () => performance.now();

let G = null, api = null, link = 'off', locked = false, far = false, code = '', version = 0, stage = null, yard = null, gifts = null, encore = null, canvas = null, brush = null;
let mini = null, deck = null, swapped = null;                  // 다 같이 하는 미니게임(party/mini)과, 화면을 갈아 끼우는 가림막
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
  try { const o = JSON.parse(localStorage.getItem(STORE)); if (o?.secret?.dh?.d && o.secret.sign?.d && Date.now() - o.secret.at < KEEP) return o; } catch (e) { /* 없는 것으로 친다 */ }
  return null;
}
let secret = null, turns = 0, strangeAt = 0;
const keep = () => { try { localStorage.setItem(STORE, JSON.stringify({ secret, out: out.slice(-60) })); } catch (e) { /* 이번 방송에서만 쓴다 */ } };
async function connect(next) {
  secret = next; keep();
  const turn = ++turns;                  // 링크를 바꾸면 예전 줄에서 오는 소식은 듣지 않는다
  api = await NET.host(secret, {
    state(s) { if (turn === turns) { link = s; bump(); } },
    message: safe((id, said, first) => { if (turn !== turns || !api) return; if (first) hello(id, said); else hear(id, said); }),
    direct: safe((id, yes) => { const g = guests.get(id); if (turn !== turns || !g) return; g.direct = yes; whole = true; personal(g); bump(); }),
    // 잠깐 끊긴 사이 명단에서 빠진 사람이 그런 줄 모르고 말을 걸었다. 다시 인사하라고 알려 준다
    stranger: safe(id => { const t = now(); if (turn !== turns || !api || t - strangeAt < 200) return; strangeAt = t; api.say({ k: 'who', i: id }, { away: true }); }),
  });
  api.far = far; code = api.code; bump();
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
// 라그의 창이 가려지면 브라우저가 시계를 늦춘다. 따로 도는 일꾼에게 박자를 맡기면 관람석은 계속 돈다
function metronome(run) {
  let timer = 0, worker = null, url = '';
  const plainly = () => { worker?.terminate(); worker = null; if (!timer) timer = setInterval(run, 100); };
  try {
    url = URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},100)'], { type: 'text/javascript' }));
    worker = new Worker(url); worker.onmessage = run; worker.onerror = plainly;
  } catch (e) { plainly(); }
  return () => { worker?.terminate(); clearInterval(timer); if (url) URL.revokeObjectURL(url); };
}
let hush = null;
function begin() {
  const frame = document.getElementById('frame');
  boot = birth(); uiEyes = new MutationObserver(() => { uiDirty = true; }); uiEyes.observe(G.host.root, { childList: true, subtree: true, attributes: true, characterData: true });
  canvas = document.createElement('canvas'); canvas.width = 1280; canvas.height = 820; canvas.className = 'party-top'; brush = canvas.getContext('2d');
  const row = document.createElement('div'); row.className = 'party-row';
  frame.classList.add('party'); frame.append(canvas, row);
  const spot = e => { const r = row.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 640, Y.TOP + (e.clientY - r.top) / r.height * 50]; }, callable = () => mode === 'cards' || mode === 'lobby';
  row.addEventListener('pointermove', e => { hover = Y.at(list(), ...spot(e))?.no || 0; row.style.cursor = hover && callable() ? 'pointer' : ''; });
  row.addEventListener('pointerleave', () => { hover = 0; });
  row.addEventListener('mousedown', e => e.preventDefault());
  row.addEventListener('click', e => { if (now() - draggedAt < 120 || !callable()) return; const g = Y.at(list(), ...spot(e)); if (g) call(g); });
  grabbing(frame); helpBox(frame);
  PAINT.load(); TAPE.wire(document.getElementById('game').getContext('2d'));
  for (const n of SOUNDS) SFX_MANIFEST['show_guest_' + n] ||= { file: D.ART + n + '.wav', volume: .75, pitch: .04, cooldownMs: 60 };
  for (const n of SOUNDS) sound(n, 0);              // 미리 읽어 둔다
  stage = window.PARTY_STAGE.make(G, {
    you: a => { a.ask = true; if (!asked) { asked = true; queueMicrotask(answer); } }, note, sfx: loud, talk: speak, down, toy: (kind, x, vx) => yard.toss(kind, x - G.camX, vx), record, swap, pool() {},
  });
  yard = window.PARTY_PLAY.make({ list, byNo, act, sfx: loud, note: s => { note(s); if (s.startsWith(T.standIn.slice(0, 4))) fake([13], .8); }, wear, prize, rag, changed: bump, jolt(x) { Y.jolt(x); jolts.push(Math.round(x)); }, pad: Y.squash, game(id) { gameOn = id; gameAt = Y.clock(); },
    fall(gift, x, g) { Y.drop(gift, x, g.p); fell.push([gift, Math.round(x), g.no]); } });
  encore = window.PARTY_ENCORE.make((n, v) => sound(n, v));                    // 싸우지 않는 화면 위의 물건. 시청자 쪽은 제 화면에서 따로 소리를 낸다
  gifts = window.PARTY_GIFTS.make(G, stage.kit, {
    say(c, kind) { const g = byNo(c.no); if (!g || kind === 'say' && Math.random() > .4) return; const text = pick(GIFTS[c.gift][kind]); speak(g, text); if (kind === 'back') { g.backs.unshift({ say: text, look: { ...g.look } }); g.backs.length = Math.min(4, g.backs.length); g.hits = (g.hits || 0) + 1; bump(); } },
    back(c, x, dir) { yard.back(c, x, dir); if (c.gift === 'letter') fake([11], .8); else if (yard.names.length) fake([15], .25); },
  });
  // 다 같이 하는 미니게임. 소리는 라그 화면에서 내고, 모두에게 들릴 것(loud)은 이름을 함께 보낸다
  const DING = window.MINI.DATA.SOUNDS, ding = (n, v = 1) => G.host.sfx('guest_mini_' + n, v, 3);
  for (const n of DING) SFX_MANIFEST['show_guest_mini_' + n] ||= { file: 'assets/mini/' + n + '.wav', volume: .75, pitch: .03, cooldownMs: 40 };
  mini = window.MINI.host({
    list: () => [...guests.values()], byNo, say: o => api?.say(o), tell: (id, o) => api?.tell(id, o), gap: () => api?.gap || 0, dirty() {}, box: () => document.getElementById('frame'),
    talk: no => { const s = byNo(no)?.say; return s && Y.clock() - s.at < s.life ? s.text : ''; },
    deck: () => deck, sfx: ding, loud(n, v = 1) { ding(n, v); if (guests.size) { heardNow.push(['mini/' + n, r2(v)]); if (heardNow.length > 24) heardNow.shift(); } }, exit: () => (swapped || (run => run()))(() => mini?.close()),
  });
  G.party = {
    near: safe(f => gifts.near(stage.near(f)), f => f), stomp: safe(feet => gifts.stomp(feet) || stage.stomp(feet), false), quake: safe((...a) => { gifts.quake(...a); stage.quake(...a); }),
    guard: safe((...a) => gifts.guard(...a) || stage.guard(...a), false), tick: safe(tick), room: safe(room), draw: safe((c, part) => { gifts.draw(c, part, between); stage.draw(c, part, between); if (part === 'front') rider(c); }),
    pound: safe(x => { if (!(stage.live && stage.busy)) yard.pound(x - G.camX); }), get slick() { return !!gifts.slick; },
  };
  hush = metronome(safe(beat));
  lastVod = G.vod; mode = ''; last = now(); whole = uiDirty = true; heavy = 2600; ease = 1;
}
function close() {
  if (!api) { link = 'off'; bump(); return; }
  api.say({ k: 'bye' });
  const old = api; setTimeout(() => old.close(), 500);
  mini?.close(); mini = null; turns++; api = null; link = 'off'; locked = false; far = false; hush?.(); hush = null; G.party = null; stage.close(); gifts.cancel(); encore.clear(); handsOff(); plea = null; ride = null; grab = null; yard.reset(); Y.clear(); TAPE.unwire();
  guests.clear(); away.clear(); records = []; notes = []; called = 0; undoing = null; up = []; climbing.clear(); for (const n in slots) delete slots[n];
  uiEyes?.disconnect(); uiEyes = null; uiBody = undefined; shownUi = thumb = picsFor = ''; thumbOf = null; turned = changed = wiping = false;
  const frame = document.getElementById('frame');
  frame.classList.remove('party'); frame.querySelectorAll('.party-top,.party-row,.party-link,.party-help').forEach(e => e.remove()); canvas = null;
  bump();
}
// 새 링크. 안에 있는 사람에게만 새 주소를 따로 알려 준다. 내보낸 사람은 받지 못한다
async function renew() {
  if (!api) return;
  const old = api, next = await NET.newRoom(), to = await NET.codeOf(next);
  for (const g of guests.values()) { old.tell(g.id, { k: 'move', c: to }); g.seen = now() + 9000; g.direct = false; }
  setTimeout(() => old.close(), 900);
  try { await connect(next); } catch (e) { console.warn(e); link = 'fail'; }
  bump();
}
function lock() { locked = !locked; note(locked ? T.locked : T.unlocked); bump(); }
// 인터넷 너머로도 곧바로 잇기. 켜면 들어온 사람이 라그의 인터넷 주소를 알 수 있어서 처음에는 꺼 둔다
function reach(yes) { far = !!yes; if (api) api.far = far; bump(); }
// 나눠 주는 주소는 짧게: 게임 주소 뒤에 여덟 글자. index.html이 시청자 화면으로 보낸다
const address = here => (here ? new URL('join.html', location.href).href.split('#')[0] : LOCAL ? SITE : new URL('.', location.href).href) + '#' + code;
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
    g = old ? Object.assign(old, { id }) : { id, no: nextNo++, came: order++, played: 0, mute: false, epoch: 0, ep: 1, backs: [], p: Y.puppet(60 + Math.random() * 520), say: null, wear: '', wearTill: 0, words: 3, wordAt: 0, last: '', on: false, prize: '', healAt: 0, rides: 0, missed: 0, upAt: 0, dashAt: 0, shotAt: -1e9, blind: false, direct: false };
    guests.set(id, g);
    if (guests.size === 1) { uiBody = undefined; thumbOf = null; shownUi = ''; if (slots.ui) slots.ui.text = null; }      // 아무도 없는 동안에는 화면 글을 베끼지 않았다. 옛 글 대신 다음 장에 새로 보낸다
    Object.assign(g, { name, key, dev, look: lookOf(said.look), direct: false, blind: false, lag: 0 }); carry(g, said.item);
    if (!old) { note(fill(T.came, { 이름: name, 물건: ITEMS[g.item].name })); fake([2, 7, 8], .5); }
  } else { Object.assign(g, { name, key, dev, look: lookOf(said.look) }); if (!g.on) carry(g, said.item); }
  g.watch = false;                                                              // 구경만 하겠다던 사람은 제 화면이 다시 알려 준다
  g.seen = now(); g.on = !!stage.actorOf(g.no); if (!g.on) g.p.hide = false;
  api.tell(id, { k: 'in', b: boot, no: g.no, ep: g.ep, item: g.item, mute: g.mute ? 1 : 0, x: r1(g.p.b.x), far: far ? 1 : 0, s: 1 });      // s: 누른 단추의 번호에 답할 줄 안다(once)
  for (const n of ['css', 'roster', 'mode', 'mini', 'line', 'yard', 'up', 'help', 'tune', 'ui', 'pic', 'pics']) again(id, n);
  personal(g); bandAll = 0; whole = true; bump();
}
const carry = (g, item) => { g.item = ITEMS[item] ? item : g.item || 'bottle'; g.side = ITEMS[g.item].side; g.wants = ''; };
function leave(g, quiet) {
  guests.delete(g.id); mini?.left(g.no); stage.drop(g.no); g.on = false; up = up.filter(no => no !== g.no); climbing.delete(g.no); if (ride?.no === g.no) ride = null; if (grab?.g === g) grab = null; if (g.god) { g.god = 0; handsOff(); }
  if (called === g.no) called = 0;
  if (!quiet) { away.set(g.id, g); if (away.size > 80) away.delete(away.keys().next().value); note(fill(T.left, { 이름: g.name })); }
  api?.forget(g.id); bump();
}
const byNo = no => { for (const g of guests.values()) if (g.no === no) return g; };
function kick(no) {
  const g = byNo(no);
  if (!g) return;
  api.tell(g.id, { k: 'no', why: 'out' });
  undoing = { id: g.id, dev: g.dev, key: g.key, name: g.name, look: { ...g.look }, no: g.no };
  out.push(undoing); keep();
  records = records.filter(o => !o.who.includes(g.no));                       // 내보낸 사람은 다시보기와 등받이에서도 뺀다
  leave(g, true); yard.remove(g.no); note(fill(T.kicked, { 이름: g.name })); gone.push(g.no);
}
function undo(key) { const o = out.find(q => q.key === key); if (!o) return; out = out.filter(q => q !== o); keep(); if (undoing === o) undoing = null; note(fill(T.undone, { 이름: o.name })); bump(); }
function mute(no) { const g = byNo(no); if (!g) return; g.mute = !g.mute; g.say = null; api.tell(g.id, { k: 'mute', on: g.mute ? 1 : 0 }); note(fill(g.mute ? T.mutedDone : T.allowed, { 이름: g.name })); bump(); }

// ---------- 말 ----------
let fakeAt = -1e9;
const viewers = () => window.DATA.STREAM_CHAT.viewers;
// 원래 채팅창에 있던 시청자들이 끼어든다
function fake(which, chance) { const t = now(); if (t - fakeAt < 11000 || Math.random() > chance) return; fakeAt = t; const text = FAKE[pick(which)], who = pick(viewers()); setTimeout(() => { if (!api) return; G.liveChat(who, text); api.say({ k: 'talk', w: who, t: text }); }, 700); }
function note(text, color) { notes.push({ text, color, at: Y.clock(), life: 230 }); if (notes.length > 6) notes.shift(); api?.say({ k: 'note', t: text }); }
function utter(g, text) { g.say = { text, at: Y.clock(), life: 170 + [...text].length * 4 }; }
function speak(g, text) { utter(g, text); G.liveChat(g.name, cut(text, 32)); api.say({ k: 'chat', no: g.no, t: text, a: 1 }); if (g.on) { if (g.item === 'parcel') fake([5], .35); if (g.item === 'lunch') fake([4], .5); if (g.item === 'bucket') fake([1], .35); } }
function talk(g, raw) {
  if (/^\s*\/godishere\s*$/i.test(String(raw))) { ascend(g); return; }      // 채팅에는 아무것도 남기지 않는다
  const text = plain(raw, N.chat).replace(/(https?:\/\/|www\.)\S+/gi, '(링크)'), t = now();
  if (!text) return;
  if (g.mute) { api.tell(g.id, { k: 'mute', on: 1 }); return; }
  g.words = Math.min(3, g.words + (t - g.wordAt) / 1400); g.wordAt = t;
  if (g.words < 1 || text === g.last && t - g.lastAt < 6000) { api.tell(g.id, { k: 'slow' }); return; }
  g.words--; g.last = text; g.lastAt = t;
  if (mini?.on && mini.chat(g, text)) return;                                // 그림 맞히기의 답이다. 채팅에 띄우지 않는다
  utter(g, text); G.liveChat(g.name, cut(text, 34)); api.say({ k: 'chat', no: g.no, t: text });
}
const noise = [];
const sound = (n, v = 1) => G.host.sfx('guest_' + n, v, 3);
const loud = (n, v = 1) => { sound(n, v); noise.push([n, r1(v)]); };          // 시청자에게도 들린다

// ---------- 시청자가 보낸 것 ----------
function hear(id, said) {
  const g = guests.get(id);
  if (!g || !Array.isArray(said)) return;
  g.seen = Math.max(g.seen, now());
  const [k, ...a] = said;
  switch (k) {
    case 'm': stage.report(g.no, a); break;
    case 'b': if (!g.on && a.length === 11 && a.every(Number.isFinite) && a[10] === g.ep && mode !== 'watch') moved(g, a); break;
    case 'x': if (typeof a[0] === 'string') stage.use(g.no, ...a); break;
    case 'z': if (g.on) stage.use(g.no, false, ...a); else dash(g, a); break;
    case 'd': stage.goDown(g.no); break;
    case 'u': rise(g, !!a[0]); break;
    case '!': once(g, a); break;
    case 'o': ordered(g, a[0], a[1]); break;
    case 'h': possess(g); break;
    case 'r': steer(g, a); break;
    case 'G': wield(g, a[0], a[1], a[2]); break;
    case 'P': if (mighty(g) && hands && a.slice(0, 2).every(Number.isFinite)) hands.play.mouse({ x: a[0], y: a[1], down: !!a[2] }); break;
    case 'e': cheer(g, a[0]); break;
    case 't': talk(g, a[0]); break;
    case 'i': want(g, a[0]); break;
    case 'p': g.look = lookOf(a[0]); bump(); break;
    case 'k': whole = true; break;
    case 's': g.shotAt = a[0] ? now() : -1e9; break;                                        // 장면이 안 온다. 사진으로라도 보여 달라
    case 'v': g.blind = !a[0]; break;
    // 놓친 소식을 다시 달라고 한다. 화면 글은 토막으로 이어지므로 다음 장에 모두에게 통째로 보낸다
    case 'g': if (Array.isArray(a[0]) && now() - (g.askAt || 0) > 200) { g.askAt = now(); for (const n of a[0].slice(0, 12)) if (n === 'ui' && now() - frameAt < 300 && !G.host.paused()) uiWhole = true; else again(id, n); } break;
    case 'w': personal(g); break;                                             // 제 처지를 다시 묻는다
    case 'y': g.idle = !!a[0]; if (Number.isFinite(a[1])) g.lag = clamp(a[1], 0, 5000); break;      // 장면이 얼마나 밀려서 오는가
    case 'M': mini?.hear(g, a); break;
    case 'q': leave(g); break;
  }
}
/* 누른 단추. 중간에 사라질 수 있어서 시청자 화면이 답을 받을 때까지 같은 번호(n)로 다시 보낸다. 처음 온 것만 하고, 답은 올 때마다 한다.
   물건을 넣은 것(o)은 어떻게 됐는지(did)가 답이고, 나머지는 받았다는 말(ok)이 답이다 */
function once(g, [n, ...what]) {
  if (!Number.isFinite(n) || what[0] === '!') return;
  const done = g.done ||= [], first = !done.includes(n), d = g.did;
  if (first) { done.push(n); if (done.length > 40) done.shift(); }
  if (what[0] !== 'o') { if (first) hear(g.id, what); api?.tell(g.id, { k: 'ok', n }); return; }
  if (first) ordered(g, what[1], what[2], n);
  else if (d) api.tell(g.id, { k: 'did', ...d, n, c: Math.round(mighty(g) ? 0 : Math.max(0, (g.restTill || 0) - now())), x: d.n === n ? d.x : undefined });
}
// 관람석에서 뛰는 사람. 시청자 화면이 먼저 움직이고, 넘어지거나 끌려가는 동안은 여기서 정한 대로 흘러간다
function moved(g, a) {
  const p = g.p;
  if (Y.hard(p)) { if (p.act.n === 'up') return; p.act = null; }
  Y.told(p, a, Y.clock()); g.fresh = true;
  if (p.b.press > 0) yard.pressed(g, p.b.side);
}
function dash(g, [x, y, dir]) {
  const p = g.p, t = now();
  if (mode === 'watch' || Y.hard(p) || p.hide || t - g.dashAt < 400 || ![x, y].every(Number.isFinite)) return;
  g.dashAt = t; p.b.y = clamp(y, Y.FLOOR - 90, Y.FLOOR); p.b.ground = p.b.y >= Y.FLOOR;
  Y.play(p, 'shove', { dir, x }); acts.push([g.no, 'shove', p.act.dir, 0, r1(p.b.x), g.ep]);
}
// 감정 표현에 붙는 말은 가끔만
function cheer(g, n) { const o = D.EMOTES[n - 1], t = now(); if (!o || t - (g.cheerAt || -1e9) < 14000 || g.mute) return; g.cheerAt = t; utter(g, o.say); api.say({ k: 'chat', no: g.no, t: o.say, a: 2 }); }
// 보스방에 들고 갈 물건. 무대에 있는 동안 고른 것은 내려온 뒤에 바뀐다
function want(g, item) {
  if (!ITEMS[item]) return;
  if (g.on) { g.wants = item; api.tell(g.id, { k: 'next', i: item }); return; }
  carry(g, item); api.tell(g.id, { k: 'next', i: item }); bump();
}
// 관람석에서 물건을 넣는다. 순서는 없고, 하나를 넣으면 그 사람의 물건이 모두 함께 쉰다(restTill)
// 다시보기, 카드 고르기, 대기실, 대화, 멈춤, 이야기 속 미니게임 방처럼 싸우지 않는 화면(offstage)에서는 그 화면 위에 바로 나온다(encore.js).
// 지금 못 내보내는 것(장면이 나오는 중, 방이 끝나는 순간, 라그의 창이 가려짐, 자리가 꽉 참)은 버리지 않는다.
// 한 사람에 하나씩 맡아 두었다가(held) 나갈 수 있게 되는 대로 내보낸다(deliver). 쿨타임은 나갈 때부터 돈다
const offstage = () => !!mode && mode !== 'mini' && G.state !== 'scene' && (G.state !== 'play' || !filming() && (quietRoom() || G.host.paused()));
const dark = () => document.hidden || now() - frameAt > 700;                     // 라그의 창이 가려져 게임이 멈춰 있다
const fighting = () => (mode === 'room' || mode === 'stage') && !waiting && G.state === 'play' && !quietRoom() && !G.host.paused() && !filming() && !(G.clearTimer > 0) && G.player?.hp > 0;
// at 보낸 사람 화면에 먼저 뜬 자리, n 누른 단추의 번호(once). 맡아 두었던 것을 내보낼 때는 번호가 없다
function ordered(g, gift, at, n) {
  if (!Object.hasOwn(GIFTS, gift)) return;
  const o = GIFTS[gift], t = now(), god = mighty(g), left = god ? 0 : Math.max(0, (g.restTill || 0) - t), cool = god ? 0 : GRADES[o.grade].cool;
  const reply = (w, c = left, more) => { g.did = { w, i: gift, n, ...more }; api.tell(g.id, { k: 'did', c: Math.round(c), ...g.did }); };
  const keep = (w, y) => { if (!g.held) g.heldAt = t; g.held = gift; g.heldX = at; reply(w, left, { y }); }, goes = () => { g.held = ''; g.played++; g.restTill = t + cool; };
  if (mini?.on) return reply('busy');                                            // 미니게임에는 물건 대신 저마다 할 일이 따로 있다
  if (left > 1500) return reply('cool');
  if (dark()) return keep('dark');
  if (left > 250) return keep('hold', 'soon');                                   // 두 화면의 시계가 조금 어긋나 일찍 눌렸다
  if (offstage()) {
    if (encore.full) return keep('hold', 'full');
    const x = Math.round(Number.isFinite(at) ? clamp(at, 40, 600) : clamp(g.p.b.x + (Math.random() - .5) * 60, 70, 570));
    goes(); encore.cast(gift, cut(g.name, 10), x, g.look, g.no); api.say({ k: 'cast', g: gift, no: g.no, x });
    return reply('ok', cool, { x });                                             // 아직 제 화면에 띄우지 않았으면 이 답을 받고 띄운다
  }
  if (g.on || !fighting()) return keep('hold');
  if (o.room && G.isBossRoom()) return reply('boss');
  if (!gifts.roomFor(gift, god)) return keep('hold', 'full');
  goes(); gifts.start(gift, g.no, cut(g.name, 10)); reply('ok', cool);
}
// 맡아 둔 것을 오래 기다린 사람부터 하나씩 내보낸다. 자리가 없거나 보스방에 못 넣는 것이면 더 기다린다
let heldNext = 0;
function deliver() {
  const t = now();
  if (t < heldNext || mini?.on || dark()) return;
  const off = offstage();
  if (off ? encore.full : !fighting()) return;
  const boss = !off && G.isBossRoom(), fits = g => off || !g.on && !(boss && GIFTS[g.held].room) && gifts.roomFor(g.held, mighty(g));
  const g = [...guests.values()].filter(g => g.held && (mighty(g) || (g.restTill || 0) <= t) && fits(g)).sort((a, b) => a.heldAt - b.heldAt)[0];
  if (g) { heldNext = t + 230; ordered(g, g.held, g.heldX); }
}
// 예고만 하고 못 들어간 물건은 쿨타임을 돌려주고, 다음 화면까지 맡아 둔다
function refund(list) { for (const [gift, no] of list) { const g = byNo(no); if (!g) continue; g.restTill = 0; if (!g.held) Object.assign(g, { held: gift, heldAt: now(), heldX: undefined }); g.did = { w: 'hold', i: g.held }; api.tell(g.id, { k: 'did', c: 0, ...g.did }); } }
// 라그의 지목. 불린 사람은 가운데로 나오면 크게 보인다
function call(g) { if (mode !== 'cards' && mode !== 'lobby') return; called = called === g.no ? 0 : g.no; if (called) note(fill(T.call, { 이름: g.name }), '#ffe2a8'); G.host.sfx('ui_pick', .7); bump(); }

// ---------- 관람석의 몸짓 ----------
let acts = [], gone = [], fell = [], jolts = [], gameOn = '', gameAt = -999;
// 여기서 시키는 몸짓은 번호(ep)를 매긴다. 그 번호를 모르는 시청자 화면이 보낸 예전 자리는 받지 않는다
function act(g, n, o = {}) {
  if (!Y.ACT[n].soft) g.ep++;
  Y.play(g.p, n, o);
  const a = g.p.act; acts.push([g.no, n, a.dir, r1(a.v), r1(g.p.b.x), g.ep]);
}
function wear(g, kind) { g.wear = kind; g.wearTill = Y.clock() + 620; }
function prize(g, kind) { g.prize = kind; if (kind === 'mat') fake([12], .8); bump(); }
function rag() { const q = G.player, a = q?.attack; return q ? { x: q.x - (G.camX || 0), air: q.onGround ? 0 : q.airT || 0, vy: q.vy, raised: !!a && a.t < a.def.wind && (a.level > 0 || !!a.def.slam) } : { x: 320, air: 0, vy: 0, raised: false }; }
const list = () => [...guests.values()].filter(g => !g.on);

// ---------- 일반 방 ----------
const quietRoom = () => G.job?.kind === 'tale';
const filming = () => { const m = G.wx; return !!(m && (m.scene || m.ending) || G.scene); };
function lane() { gifts.tick(); if (G.clearTimer > 0 && gifts.now.some(c => c.tell)) refund(gifts.cancel(true)); }

// ---------- 도움 요청과 빙의 ----------
/* 라그가 Q를 누르면 도움 추랑이 모두에게 알린다. 먼저 나선 한 사람이 라그의 몸을 잠깐(N.help.ride) 대신 움직인다.
   그동안 라그의 단추는 듣지 않고, 라그가 Q를 다시 누르면 바로 돌아온다. plea: 부르는 중 {id, till}, ride: 빙의 중 {no, name, left, keys, taps, at, seq} */
let plea = null, ride = null, pleaNext = 0, pleas = 0;
const RIDE = ['left', 'right', 'down', 'jump', 'attack', 'skill', 'skill2', 'dash', 'swap'], canPlead = () => (mode === 'room' || mode === 'stage') && G.state === 'play' && !filming();
function plead() {
  if (!api) return;
  if (ride) { endRide(); return; }
  const t = now();
  if (!canPlead() || plea || t < pleaNext) return;
  if (![...guests.values()].some(g => g.side === 'ally' && !g.idle)) { note(T.noHelper); return; }
  plea = { id: ++pleas, till: t + N.help.wait }; pleaNext = t + N.help.again;
  note(T.pleaOut, '#8fe3c4'); loud('aim', 1); bump();
}
function possess(g) {
  if (!plea || ride || g.side !== 'ally' || !canPlead() || now() > plea.till) return;
  plea = null; ride = { no: g.no, name: g.name, left: N.help.ride, keys: 0, taps: 0, at: now(), seq: 0 };
  note(fill(T.possessed, { 이름: g.name }), '#8fe3c4'); loud('swap', 1); g.played++; bump();
}
function endRide() { ride = null; pleaNext = now() + N.help.again; note(T.possessEnd); loud('open', .6); bump(); }
// 누르고 있는 키(bits)와 방금 누른 키(tap). 빙의한 사람은 라그를, 신의 손은 불러낸 추랑이를 움직인다
function steer(g, [seq, bits, tap]) {
  if (![seq, bits, tap].every(Number.isInteger)) return;
  if (ride?.no === g.no) { ride.taps |= tap; ride.at = now(); if (seq > ride.seq) { ride.seq = seq; ride.keys = bits; } return; }
  if (!mighty(g) || !hands) return;
  if (!hands.play.me()) { if (g.puppet) tellGod(g); return; }
  const on = (v, i) => !!(v >> i & 1);
  hands.play.pad({ left: on(bits, 0), right: on(bits, 1), down: on(bits, 2), hold: on(bits, 4), jump: on(tap, 3), hit: on(tap, 4), shot: on(tap, 5), prop: on(tap, 6), dash: on(tap, 7) });
}
function drive(input) {
  if (!ride || G.state !== 'play') return input;
  const quiet = now() - ride.at;
  if (quiet > 3500) { endRide(); return input; }
  const o = { ...input }, bits = (quiet > 900 ? 0 : ride.keys) | ride.taps;
  RIDE.forEach((k, i) => { o[k] = !!(bits >> i & 1); });
  o.taps = new Set(RIDE.filter((k, i) => ride.taps >> i & 1)); ride.taps = 0;
  return o;
}
// 빙의한 추랑이는 라그 머리 위에 올라앉아 있다
function rider(c) {
  const q = G.player, g = ride && byNo(ride.no);
  if (!g || !q || q.hidden || filming()) return;
  if (!g.on) TAPE.guest(c, g.no, g.look, { x: q.x, y: q.y - 42, cell: 14, dir: q.facing, k: .62, alpha: 1, props: [] });
  PAINT.tag(c, cut(g.name, 10), 'ally', q.x, q.y - (g.on ? 60 : 84), 7.6);
}
let helpEl = null;
function helpBox(frame) { helpEl = document.createElement('button'); helpEl.type = 'button'; helpEl.className = 'party-help'; helpEl.hidden = true; helpEl.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); }); helpEl.addEventListener('mousedown', e => e.preventDefault()); helpEl.addEventListener('click', () => { safe(plead)(); helpEl.blur(); }); frame.append(helpEl); }
function helpPaint() {
  const t = now(); if (plea && t > plea.till) plea = null;
  helpEl.hidden = !(guests.size && canPlead() && !G.host.paused());
  const wait = plea ? plea.till - t : ride ? ride.left / .06 : pleaNext - t, text = (ride ? T.helpStop : T.helpKey) + (wait > 0 ? ' · ' + Math.ceil(wait / 1000) : '');
  if (helpEl.textContent !== text) helpEl.textContent = text;
  helpEl.classList.toggle('ride', !!ride); helpEl.classList.toggle('wait', !ride && wait > 0);
}

// ---------- 신의 손 ----------
/* 채팅에 /godishere 를 치면 친 사람만 30초 동안 조종모드(live.js)의 모든 명령을 쿨타임 없이 쓴다. 채팅에도 알림에도 누구인지 남지 않는다. */
let hands = null;
const mighty = g => g.god > now();
function tellGod(g, why, more) { g.puppet = !!hands?.play.me(); api.tell(g.id, { k: 'god', ms: Math.max(0, Math.round(g.god - now())), me: g.puppet ? 1 : 0, w: why || '', ...more }); }
// 신의 손이 쓸 명령 묶음. 200일 축하방은 뺀다
const wonders = () => (window.LIVE?.GROUPS || []).map(([name, , list]) => [name, list.filter(([cmd]) => !cmd.startsWith('day200')).map(o => o.slice(0, 3))]).filter(([, list]) => list.length);
function ascend(g) {
  hands ||= window.LIVE_WAKE?.() || null;
  g.god = now() + N.god; g.restTill = 0; g.healAt = 0;
  const a = stage.actorOf(g.no); if (a) { a.cools = {}; a.tired = 0; tellActor(a); }
  note(T.god, '#ffe2a8'); G.fx.push({ type: 'banner', text: T.god, t: 100, life: 100, color: '#ffe2a8' });
  tellGod(g, '', { g: wonders() });
}
// 신의 손이 끝났다. 붙잡고 있던 라그와 불러낸 추랑이를 놓는다
function handsOff() { if (hands && ![...guests.values()].some(mighty)) { hands.play.release(); if (hands.play.me()) hands.play.leave(true); } }
function wield(g, cmd, x, text) {
  if (!mighty(g) || !hands || typeof cmd !== 'string' || !/^[a-z_\d]+$/.test(cmd) || cmd.startsWith('day200') || now() - (g.wieldAt || 0) < 40) return;
  g.wieldAt = now();
  tellGod(g, hands.run({ type: 'cmd', cmd, name: T.god, amount: 1000, x: Number.isFinite(x) ? clamp(x, 0, 1) : undefined, text: plain(text, 28) }));
}

// ---------- 라그가 추랑이를 잡아 옮긴다 ----------
// 관람석에서 잡은 추랑이를 방송 화면까지 끌어올리면 그대로 무대에 올린다. 줄도 하트 채우는 시간도 보지 않는다
const pullable = () => (mode === 'room' || mode === 'stage') && !waiting && G.state === 'play' && !quietRoom() && !filming() && !(G.clearTimer > 0);
function pull(o, x, y) {
  const g = o.g;
  if (!stage.live) stage.enter();
  if (stage.actors.length + climbing.size >= N.stage) { const old = stage.actors.filter(a => a.free && a.no !== ride?.no).sort((a, b) => a.since - b.since)[0]; if (old) stage.goDown(old.no); }
  up = up.filter(no => no !== g.no); climbing.delete(g.no); g.wear = ''; g.p.act = null; g.p.hide = true;
  g.on = true; g.rides++; g.played++; g.missed = 0; g.healAt = 0; carry(g, g.wants || g.item);
  const a = stage.spawn(g, (G.camX || 0) + x, y + 14, 0, true);
  Object.assign(o, { a, g: null, bx: a.b.x, by: a.b.y, x0: x, y0: y, k: 1, fresh: true });
  note(fill(T.pulled, { 이름: g.name })); loud('leap', .8); bump();
}
// 마우스로 누른 채 끌면 들리고, 놓으면 움직이던 쪽으로 던져진다. grab: {g 관람석 사람 | a 무대 배우, live 들었는가, ...}
let grab = null, draggedAt = -1e9;
function grabbing(frame) {
  const at = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 640, (e.clientY - r.top) / r.height * 410]; };
  frame.addEventListener('pointerdown', safe(e => {
    if (!api || grab || e.button > 0 || G.host.paused() || mode === 'watch' || mode === '' || e.target.closest?.('button')) return;
    const [x, y] = at(e), a = stage.live ? stage.actors.filter(a => a.free && a.sx != null && Math.abs(a.sx - x) < 22 && y > a.sy - 52 && y < a.sy + 6).sort((p, q) => Math.abs(p.sx - x) - Math.abs(q.sx - x))[0] : null;
    const g = a ? null : y > Y.TOP - (mode === 'mini' ? 0 : 14) ? Y.at(list(), x, y) : null;
    if (!a && (!g || Y.hard(g.p) || g.p.hide)) return;
    grab = { a, g, id: e.pointerId, x0: x, y0: y, x, y, v: 0, live: false, at: now() };
    if (a) { e.stopPropagation(); e.preventDefault(); }
  }), true);
  const move = safe(e => {
    if (!grab || !api || e.pointerId !== grab.id) return;
    const [x, y] = at(e), t = now(), o = grab;
    if (!o.live) {
      if (Math.hypot(x - o.x0, y - o.y0) < 6) return;
      if (o.a ? !stage.grab(o.a.no) : guests.get(o.g.id) !== o.g || o.g.on || Y.hard(o.g.p)) { grab = null; return; }
      o.live = true; if (o.a) { o.bx = o.a.b.x; o.by = o.a.b.y; o.k = o.a.sk || 1; } else act(o.g, 'held'); loud('catch', .7);
    }
    o.v = o.v * .6 + (x - o.x) / Math.max(4, t - o.at) * 16.7 * .4; o.x = x; o.y = y; o.at = t; draggedAt = t;
    if (o.g && y < Y.TOP - 10 && o.g.p.act?.n === 'held' && pullable()) { pull(o, x, y); return; }
    if (o.fresh && o.a.sk && o.a.carry) { Object.assign(o, { fresh: false, k: o.a.sk, bx: o.a.carry.x, by: o.a.carry.y, x0: x, y0: y }); }      // 화면 배율을 알게 되면 거기서부터 다시 잰다
    if (o.a) { if (o.a.carry) o.a.carry = { x: o.bx + (x - o.x0) / o.k, y: o.by + (y - o.y0) / o.k }; }
    else if (o.g.p.act?.n === 'held') { const b = o.g.p.b; b.x = clamp(x, Y.LEFT, Y.RIGHT); b.y = clamp(y + 14, 40, Y.FLOOR); }
  });
  const drop = safe(e => {
    const o = grab;
    if (!o || e.pointerId !== o.id) return;
    grab = null;
    if (!o.live || !api) return;
    draggedAt = now(); const v = clamp(now() - o.at > 120 ? 0 : o.v, -10, 10); loud('leap', .6);
    if (o.a) stage.letGo(o.a, v); else if (o.g.p.act?.n === 'held') { act(o.g, 'tossed', { dir: Math.sign(v) || o.g.p.b.dir, v: Math.max(1.2, Math.abs(v)) }); }
  });
  if (!grabbing.on) { grabbing.on = true; window.addEventListener('pointermove', move); window.addEventListener('pointerup', drop); window.addEventListener('pointercancel', drop); }
}

// ---------- 소리 보내기 ----------
// 라그 화면에서 난 효과음은 파일 이름으로, 노래는 곡 이름으로 알린다. 시청자 화면이 같은 파일을 튼다
const heardNow = [], heardAt = {};
let tuned = { s: '', h: 0, p: 0 };
function heard(name, loud) {
  if (!api || !guests.size || name.startsWith('show_guest_')) return;
  const file = /assets\/([\w/]+)\.wav$/.exec(SFX_MANIFEST[name]?.file || '')?.[1], t = now();
  if (!file || t - (heardAt[name] || 0) < 70) return;
  heardAt[name] = t; heardNow.push([file, r2(loud)]); if (heardNow.length > 24) heardNow.shift();
}
// hot: 0 싸움이 없다, 1 몹이 있다, 2 보스가 있다
function tune(song, hot, still) { if (tuned.s !== song || tuned.h !== hot || tuned.p !== (still ? 1 : 0)) tuned = { s: song, h: hot, p: still ? 1 : 0 }; }

// ---------- 보스방: 제가 가겠습니다 ----------
let up = [], upGap = 0;
const climbing = new Map();                        // 벽으로 달려가 난간을 넘는 중인 사람들
const healing = g => Math.max(0, g.healAt - now());
// 처음 올라가는 사람, 지난 보스전에서 못 올라간 사람, 누른 순서
const upLine = () => up.map(byNo).filter(g => g && !g.on).sort((a, b) => a.rides - b.rides || b.missed - a.missed || a.upAt - b.upAt);
function rise(g, yes) {
  if (g.on || climbing.has(g.no)) { personal(g); return; }
  up = up.filter(no => no !== g.no);
  if (yes && mode === 'stage' && G.isBossRoom() && (healing(g) < 400 || mighty(g))) { up.push(g.no); g.upAt = order++; }
  personal(g); bump();
}
function climbs() {
  for (const [no, t] of climbing) { climbing.set(no, t + 1); if (t > 460) { climbing.delete(no); const g = byNo(no); if (g && !g.on) { g.p.act = null; g.p.hide = false; } } }
  if (upGap > 0) { upGap--; return; }
  if (!up.length || filming()) return;
  const g = upLine().find(g => !g.idle && now() - g.seen < 6500 && !Y.hard(g.p) && !g.p.hide);
  if (!g) return;
  upGap = N.summon.gap;
  // 무대가 찼으면 가장 오래 서 있던 사람이 자리를 내준다
  if (stage.actors.length + climbing.size >= N.stage) { const old = stage.actors.filter(a => a.free && a.no !== ride?.no && G.frame - a.since > 1500).sort((a, b) => a.since - b.since)[0]; if (old) stage.goDown(old.no); return; }
  const b = g.p.b;
  up = up.filter(no => no !== g.no); climbing.set(g.no, 0); g.wear = '';
  act(g, 'up', { dir: Math.abs(b.vx) > .5 ? Math.sign(b.vx) : b.x < 320 ? -1 : 1 }); loud('leap', .8); bump();
}
// 난간을 넘었다. 여기부터는 무대에서 움직인다
function climb(g) {
  climbing.delete(g.no);
  if (!stage.live) { land(g, g.p.b.x, 'fall'); return; }
  g.on = true; g.rides++; g.played++; g.missed = 0; carry(g, g.wants || g.item);
  stage.spawn(g, (G.camX || 0) + g.p.b.x, Y.TOP - 58, -8.6); bump();
}
function room() {
  off(); stage.close(); yard.room(); Y.clear(); roomNo++; roomsHere = roomsOf === G.chapter ? roomsHere + 1 : 0; roomsOf = G.chapter;
  refund(gifts.cancel()); gifts.fresh(); plea = null; if (ride) endRide(); grab = null;
  for (const g of guests.values()) g.missed = up.includes(g.no) ? 1 : 0;
  up = []; climbing.clear(); waiting = !quietRoom() && G.isBossRoom();
}
function tick() {
  if (G.state !== 'play') return;
  if (ride && --ride.left <= 0) endRide();
  if (waiting) { waiting = false; stage.enter(); upGap = 80; for (const g of guests.values()) { g.rides = 0; g.healAt = 0; } bump(); }
  stage.tick();
  if (stage.live) climbs();
  if (mode === 'room' || mode === 'stage') lane();
}
// 관람석으로 돌아온다
function land(g, x, how) {
  const p = g.p;
  g.on = false; Object.assign(p.b, { x: clamp(x, Y.LEFT, Y.RIGHT), y: Y.FLOOR, vx: 0, vy: 0, ground: true, press: 0, fling: 0 }); Object.assign(p, { off: { x: 0, y: 0 }, hide: false, act: null });
  if (g.wants) carry(g, g.wants);
  act(g, how); personal(g); g.fresh = true;
}
function off() { for (const g of guests.values()) { if (!g.on) continue; const a = stage.actorOf(g.no); land(g, a ? a.b.x - (G.camX || 0) : 320, 'stand'); } }
function down(g, x, byself) { g.healAt = now() + (byself ? 1500 : N.summon.heal); land(g, x - (G.camX || 0), 'fall'); if (byself) note(fill(T.cameDown, { 이름: g.name })); fake([0], .8); bump(); }
let asked = false;
function answer() { asked = false; if (api) for (const a of stage.actors) if (a.ask) { a.ask = false; tellActor(a); } }
function tellActor(a) { const b = a.b; api.tell(a.g.id, { k: 'you', ep: a.epoch, f: a.free ? 1 : 0, x: r1(b.x), y: r1(b.y), vx: r2(b.vx), vy: r2(b.vy), d: b.dir, h: a.hearts, c: a.cools, i: a.item, s: a.slow > 0 ? 1 : 0, w: a.swapped ? 1 : 0 }); }
// 한 사람에게 제 처지를 알려 준다. 무대에 있으면 무대의 몸, 아니면 관람석의 자리
function personal(g) {
  const a = stage.actorOf(g.no);
  if (a) tellActor(a); else api?.tell(g.id, { k: 'row', x: r1(g.p.b.x), ep: g.ep, heal: Math.round(healing(g)), up: up.includes(g.no) ? 1 : 0, hide: g.p.hide || climbing.has(g.no) ? 1 : 0 });
}
function swap(a, o) { for (const s of [a, o]) { carry(s.g, s.item); note(fill(T.moved, { 이름: s.g.name, 편: SIDES[s.g.side].name })); } bump(); }
function record(kind, a, b, turned) {
  const g = a?.g;
  if (!g) return;
  const add = (key, who, words) => { records.unshift({ key, room: roomNo, who: who.map(q => q.no), looks: who.map(q => ({ ...q.look })), name: g.name, text: fill(D.VOD[key], words) }); records = records.filter((o, i) => i < 24); };
  if (kind === 'back') { g.backs.unshift({ say: pick(ITEMS[a.item].back), look: { ...g.look } }); g.backs.length = Math.min(4, g.backs.length); g.hits = (g.hits || 0) + 1; bump(); }
  if (kind === 'boss' || kind === 'lastHit') { fake([6, 14], 1); roll(); }
  if (kind === 'lastHit' && ITEMS[b].side === 'foe') add('lastHit', [g], { a: g.name });
  if (kind === 'ride') add('parcelBucket', [g, b.g], { a: g.name, b: b.g.name });
  if (kind === 'pull' && b?.g) add('lunchPull', [g, b.g], { a: g.name, b: b.g.name });
  if (kind === 'photo') add('photo', [g, ...b.map(o => o.g)], { a: g.name });
}
// 결석 확인: 마지막 보스 「관람석 1번」이 빈틈을 보이는 동안 맨 끝 자리가 빈다. 거기 앉아 있던 사람은 보스가 맞을 때 방석이 빠진다
const VACANT = 594, vacant = () => !!stage?.live && G.wx?.kind === 'last' && !!stage.opening();
function roll() { if (!vacant()) return; const g = list().find(g => g.p.emote === 4 && Math.abs(g.p.b.x - VACANT) < 26 && !Y.hard(g.p)); if (g) { act(g, 'squash'); note(fill(T.present, { 이름: g.name }), '#ffe2a8'); } }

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
function chose(kind, i) {
  if (!api) return;
  const all = zones();
  if (!all[i] && (kind !== 'reward' || i >= 0)) return;
  for (const g of list()) {
    const n = all.findIndex(z => inside(z, g));
    if (n < 0 || g.p.hide) continue;
    const what = n === i ? { inbox: 'fall', reward: 'cheer', shop: 'wave' }[kind] : kind === 'reward' ? 'puzzled' : '';
    if (what) act(g, what);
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
  if (mode === 'mini') return '';
  if (G.vod && ['dead', 'over', 'win'].includes(G.state) && vodAt) { const n = Y.clock() - vodAt; return n > 420 && [...guests.values()].some(g => !g.played) && Math.floor(n / 360) % 2 ? T.waited : T.today; }
  if (mode === 'watch' && G.state === 'play' && quietRoom()) return T.inGame;
  if (mode === 'watch' && ['story', 'talk', 'scene'].includes(G.state)) return T.inStory;
  if (mode === 'lobby') return guests.size ? T.pushing : T.waiting;
  if (stage?.live && stage.opening()) return T.aim;
  if (gameOn && Y.clock() - gameAt < 260 && (mode === 'room' || mode === 'stage')) return GAMES[gameOn].name;
  return '';
}

// ---------- 매 장 ----------
function modeNow() {
  const s = G.state;
  if (mini?.on) return 'mini';
  if (s === 'title' || s === 'pick') return 'lobby';
  if (s === 'play') return stage.live || waiting ? 'stage' : quietRoom() ? 'watch' : 'room';
  if (s === 'talk' && (mode === 'room' || mode === 'stage')) return mode;          // 싸우다 잠깐 나오는 말에는 관람석이 멈추지 않는다
  return ['inbox', 'reward', 'shop', 'vote'].includes(s) ? 'cards' : 'watch';
}
let last = 0, lag = 0, frameAt = 0, springAt = 0, between = 1;                       // between: 지난 틱과 이번 틱 사이의 어디쯤인가
function pump(t) {
  lag = Math.min(14, lag + (t - last) * .06); last = t;
  for (; lag >= 1; lag--) {
    const ticks = Y.clock();
    for (const g of guests.values()) {
      if (g.on) continue;
      const news = Y.step(g.p, ticks);
      if (news === 'press') { yard.pressed(g, g.p.b.side); if (ticks - springAt > 16 && !(stage.live && stage.busy)) { springAt = ticks; sound('spring', .16); } } else if (news === 'up') climb(g);
      if (g.wear && ticks > g.wearTill) g.wear = '';
    }
    yard.tick(); Y.tick(); encore.tick();
  }
}
let taping = false, whole = false, wholeAt = -1e9, baseAt = -1e9, wideAt = -1e9, tapeAt = 0, shotAt = 0, shooting = false, sending = Promise.resolve();
// turned 장면이 바뀌었다(다음 장을 곧바로 새 본으로 보낸다), changed 화면의 종류가 바뀌었다, wiping 가림막이 지나가는 중, pace 장면 사이의 밀리초, heavy 요즘 한 장의 크기, ease 시청자 쪽이 밀릴 때 줄이는 비율
let turned = false, changed = false, wiping = false, tapedRoom = 0, sceneNo = 1, pace = 74, heavy = 2600, ease = 1, easeAt = 0;
// 화면 앞을 무엇이 덮고 있는가. 2 다 덮였다(다시보기, 이야기), 1 어둡게 깔렸다(고르는 화면). 뒤의 장면은 그만큼 성기게 보내도 된다
const veiled = () => (['vod', 'story'].includes(window.SHOW_UI.screen) ? 2 : mode === 'cards' ? 1 : 0);
const before = safe(alpha => {
  if (!api || !stage) return;
  between = alpha;
  const t = frameAt = now(), next = modeNow();
  if (next !== mode) {
    if (next !== 'cards') called = 0;
    if (next !== 'watch') vodAt = 0;
    if (mode === 'lobby' || mode === '') whole = true;
    mode = next; turned = changed = true; yard.mode(mode); if (mode === 'watch') for (const g of guests.values()) g.p.keys = 0;
    if (mode === 'lobby') gifts.cancel();
    if (mode !== 'room' && mode !== 'stage') { plea = null; if (ride) endRide(); }
    bump();
  }
  // 대사나 이야기가 끼어들어도 무대는 그대로 두고, 방이 끝났을 때만 내려온다
  if (stage.live && !['play', 'talk', 'story', 'scene', 'vote'].includes(G.state)) { off(); stage.close(); }
  if (G.vod !== lastVod) { lastVod = G.vod; if (G.vod) vod(G.vod); }
  if (!offstage()) { const back = encore.clear(); if (mode !== 'mini') refund(back); }      // 막 나오던 것은 다음 화면에서 다시 나온다
  if (tapedRoom !== roomNo) { tapedRoom = roomNo; turned = true; }
  pump(t);
  for (const a of stage.actors) a.sx = null;
  /* 화면 보내기. 곧바로 이어진 사람에게는 매 장, 중계소로는 고른 간격으로 보낸다. 예전에는 큰 장을 보내고 나면 1초 가까이 쉬어서 화면이 멈칫했다.
     간격은 요즘 한 장의 크기와 보는 사람 수로 정하고, 절반 넘는 사람이 밀리면 늘린다 */
  const wired = api.wired, apart = [...guests.values()].filter(g => !g.direct && !g.idle);
  if (t - easeAt > 1000) { easeAt = t; ease = apart.length && apart.filter(g => g.lag > 450).length * 2 >= apart.length ? Math.max(.3, ease * .75) : Math.min(1, ease + .06); }
  pace = Math.max(clamp(heavy / (clamp(480 / Math.max(1, guests.size - wired), 12, 60) * 1.024 * ease), 48, 180), api.gap, [0, 110, 240][veiled()]);
  taping = guests.size > 0 && (api.open || wired > 0) && mode !== 'lobby' && mode !== 'mini' && (turned || t - tapeAt > (wired ? 29 : pace - 4)) && api.load() < 24000;
  if (taping) TAPE.begin();
});
const after = safe(() => {
  if (!api || !stage) return;
  // 글과 단추, 화면의 종류, 장면에 모두 같은 시각을 적는다. 시청자 화면은 셋을 같은 순간에 바꾼다
  const t0 = now(), busy = !!window.SHOW_UI.busy;
  if (guests.size) {
    if (busy && !wiping) api.say({ k: 'wipe', t: Math.round(t0) });
    if (mirror(t0)) turned = true;
    poster();
    if (changed) { changed = false; const m = MAKE.mode(); share('mode', { ...m, t: Math.round(t0) }, JSON.stringify(m)); beatAt = Math.min(beatAt, t0 - 650); }      // 번호표도 곧 보낸다. 이 소식을 놓친 화면이 바로 알아챈다
  }
  wiping = busy;
  if (taping) {
    taping = false;
    const frame = TAPE.end(), wired = api.wired, relayed = guests.size > wired && api.open;
    if (frame) {
      const kind = whole && t0 - wholeAt > 600 || TAPE.crowded ? 2 : turned || t0 - baseAt > 620 ? 1 : 0, wide = relayed && (kind > 0 || t0 - wideAt > pace - 4);
      if (kind || wide || wired) {
        if (turned) sceneNo = sceneNo % 60 + 1;
        const bytes = TAPE.encode(frame, t0, kind, sceneNo * 2 + (veiled() ? 1 : 0)), to = api;
        if (kind) baseAt = t0; if (kind === 2) { whole = false; wholeAt = t0; } if (wide) wideAt = t0;
        tapeAt = t0; turned = false;
        sending = sending.then(() => NET.squeeze(bytes)).then(z => { if (wide) heavy += (z.length - heavy) * .08; to.cast(NET.TAPE, z, wide ? {} : { near: true }); }).catch(() => {});
      }
    }
  }
  if (guests.size) band(t0);
  snap(); helpPaint();
  const t = Y.clock(), shut = G.host.paused() || filming() || G.state !== 'play', all = zones();
  notes = notes.filter(o => t - o.at < o.life);
  for (const z of all) z.n = list().filter(g => inside(z, g)).length;
  const waited = label() === T.waited, some = list().filter(g => g.no !== ride?.no && !mini?.away(g.no));
  for (const g of guests.values()) { g.dim = waited && g.played > 0; g.lid = yard.lid(g); }
  if (vacant()) all.push({ x: VACANT, w: 46, n: 0, label: '' });
  Y.draw(brush, { t, mix: clamp(lag, 0, 1), mode, seated: mode === 'watch', list: some, hover, called, zones: all, box: yard.box, toys: yard.toys, yard: { ...yard.slow, ...yard.quick }, label: vacant() ? T.absent : label(), notes: G.host.paused() ? [] : notes,
    stage: shut ? [] : stage.actors.filter(a => a.no !== ride?.no).map(a => ({ no: a.no, name: a.g.name, side: ITEMS[a.item].side, x: a.sx, y: a.sy, hearts: a.hearts, crack: a.crack || -999, say: a.g.say })) });
  encore.draw(brush); mini?.frame();
});
// 장면이 끊긴 사람에게만 보내는 작은 사진
function snap() {
  const t = now(), who = new Set();
  if (shooting || t - shotAt < 480 || mode === 'lobby' || mode === 'mini') return;
  for (const g of guests.values()) if (t - g.shotAt < 4500) who.add(g.id);
  if (!who.size) return;
  shotAt = t; shooting = true;
  const small = snap.cv ||= Object.assign(document.createElement('canvas'), { width: 480, height: 270 }), to = api;
  small.getContext('2d').drawImage(document.getElementById('game'), 0, 0, 480, 270);
  small.toBlob(safe(b => { if (!b) { shooting = false; return; } b.arrayBuffer().then(z => to.cast(NET.SHOT, new Uint8Array(z), { only: id => who.has(id) })).catch(() => {}).then(() => { shooting = false; }); }), 'image/webp', .5);
}

/* ---------- 상태 알리기 ----------
   명단, 처지, 줄 같은 것은 저마다 번호를 매긴다. 0.9초마다 모든 번호를 알려 주고, 뒤처진 화면은 모자란 것만 다시 달라고 한다.
   예전에는 바뀔 때 한 번만 보내서, 그 한 번을 놓친 화면이 옛 화면에 멈춰 있었다. */
const slots = {};
let uiEyes = null, uiDirty = true, uiWhole = false, uiBody, uiNo = 0, thumbOf = null, thumbNo = 0, picsFor = '', picsAt = 0;      // 화면 글: 바뀌었는가, 통째로 보낼 것인가, 지금 화면과 그 번호. 표지를 뜬 그림판. 미리 받을 그림을 정한 형편
let shownUi = '', thumb = '', beatAt = 0, uiAt = 0, bandAt = 0, bandAll = 0, wornWas = '[]', toysWere = 0, quickWas = '', boxWas = '';
const MAKE = {
  mode() {
    const m = { m: mode || 'lobby', sc: filming() ? 1 : 0, p: document.hidden ? 2 : G.host.paused() ? 1 : 0, lb: label(), cl: called, z: zones().map(z => [r1(z.x), z.w, z.label]), on: stage.actors.map(a => [a.no, a.hearts, a.item]), far: far ? 1 : 0, va: vacant() ? 1 : 0 };
    m.en = offstage() ? 1 : 0;                                                    // 물건이 화면 위에 바로 나오는 때인가
    m.bs = m.m === 'stage' && G.isBossRoom() ? 1 : 0;                            // 보스방인가. 스스로 올라가는 것은 보스방에서만
    if (stage.live) { m.w = stage.room.width; m.pl = stage.room.plats.map(q => q.slice(0, 3)); }
    return m;
  },
  roster: () => ({ l: [...guests.values()].map(g => [g.no, g.name, g.look.o, g.look.h, g.look.c, g.look.d, g.item, g.played, g.prize]) }),
  line: () => ({ l: gifts.now.filter(c => c.t < 420).map(c => [c.gift, c.no]) }),
  yard: () => yard.slow,
  up: () => ({ l: upLine().map(g => g.no), c: [...climbing.keys()] }),
  help: () => ({ n: plea ? 1 : 0, t: plea ? Math.max(0, Math.round(plea.till - now())) : 0, by: ride?.no || 0, left: ride ? Math.round(ride.left / .06) : 0 }),
  tune: () => tuned, mini: () => ({ ...(mini?.state() || { s: '' }), h: r1(now()) }),
  ui: () => ({ h: shownUi, n: uiNo }), css: () => ({ s: window.SHOW_UI.css || '' }), pic: () => ({ s: thumb, n: thumbNo }), pics: () => ({ l: ahead() }),
};
/* 시청자 화면이 미리 받아 둘 그림을 급한 차례로 적는다: 곧 나올 이야기 컷, 고르는 화면, 이번 장과 그 몹, 늘 쓰는 것.
   이 장의 두 번째 방부터는 보스와 큰 컷, 장이 바뀔 때의 이야기, 다음 장까지. 들어오자마자 한꺼번에 받느라 줄이 막히지 않게 나눈다.
   라그 화면은 켤 때 다 받아 두지만 시청자 화면은 처음 나오는 순간에야 받기 시작해서, 새 방이나 보스가 나올 때마다 앞 화면에 멈춰 있었다 */
let roomsOf = -1, roomsHere = 0;                                               // 어느 장에서 몇 번째 방인가
function ahead() {
  const all = window.DATA, n = G.chapter || 0, c = all.CHAPTERS[n] || {}, next = all.CHAPTERS[n + 1], short = p => p.replace(/^\.\//, '').split('?')[0], sting = 'assets/show/ui/sting.png';
  const have = window.ENGINE.paths().map(short), out = new Set();
  const add = list => { for (const p of list || []) if (p.startsWith('assets/')) out.add(p); }, from = (...heads) => add(have.filter(p => heads.some(h => p.startsWith('assets/' + h))));
  const story = id => add((all.STORY?.SCENES[id] || []).filter(o => o.pic).map(o => 'assets/story/' + o.pic + '.webp'));
  const chapter = o => { const named = JSON.stringify([o.pool, o.mail]) || ''; from('ch/' + o.art + '/', ...Object.keys(all.FOES).filter(k => named.includes('"' + k + '"')).map(k => 'foes/' + (all.FOES[k].art || k) + '-')); };
  add((window.STORY_UI?.paths() || []).slice(-4).map(short)); from('show/ui/', 'show/icon/'); out.delete(sting);
  chapter(c); from('master/hammer/', 'master/lettering', 'skins/', 'remake/'); add((G.player?.hammers || []).map(id => 'assets/skins/' + id + '.png'));
  add([sting]); from('show/room/dark', 'show/vod/avatar', 'show/fx/', 'show/job/');
  if (c.art === 'last') from('last/');
  if (!roomsHere && !G.isBossRoom()) return [...out];
  add(window.CUT?.files(c.art)); story('c' + (n + 1) + '_end');
  if (!n) from('bg_hunt', 'hunter', 'sol', 'rag_', 'vfx_', 'prop_', 'item_', 'sprites/', 'master/', 'foes/mw-', 'foes/wh-');
  if (next && !next.hidden) { story('c' + (n + 2) + '_open'); chapter(next); add(window.CUT?.files(next.art)); }
  return [...out].slice(0, 420);
}
function share(name, value = MAKE[name](), text = JSON.stringify(value), force) {
  const s = slots[name] ||= { v: 0, text: null };
  if (s.text === text && !force) return false;
  s.text = text; s.v++; api.say({ k: name, b: boot, v: s.v, ...value });
  return true;
}
const again = (id, name) => { if (Object.hasOwn(slots, name)) api.tell(id, { k: name, b: boot, v: slots[name].v, ...MAKE[name]() }); };
function beat() {
  if (!api || !stage) return;
  const t = now();
  if (document.hidden || t - frameAt > 250) pump(t);
  safe(() => mini?.tick())();
  for (const g of [...guests.values()]) if (t - g.seen > 13000) leave(g);
  for (const g of guests.values()) if (g.god && !mighty(g)) { g.god = 0; g.puppet = false; handsOff(); }
  if (t - beatAt > (guests.size ? 900 : 3000)) { beatAt = t; api.say({ k: 'beat', b: boot, v: Object.fromEntries(Object.entries(slots).filter(([n]) => n !== 'pics').map(([n, s]) => [n, s.v])) }); }      // 그림 목록은 번호표에 넣지 않는다. 그것을 모르는 옛 시청자 화면이 끝없이 다시 달라고 한다
  if (!guests.size) { acts = []; fell = []; jolts = []; noise.length = 0; heardNow.length = 0; gone = []; return; }
  if (gone.length) { api.say({ k: 'gone', l: gone }); gone = []; }
  safe(deliver)();
  share('css'); share('roster'); share('mode'); share('yard'); share('up'); share('line'); share('tune'); share('help', MAKE.help(), JSON.stringify([plea?.id || 0, ride?.no || 0]));
  if (mini && (mini.on || slots.mini)) { const m = mini.state(); share('mini', { ...m, h: r1(t) }, JSON.stringify(m)); }
  if (t - picsAt > 1000) { picsAt = t; const s = [G.chapter, roomNo, window.ENGINE.paths().length, window.STORY_UI?.paths().length, G.player?.hammers].join(); if (s !== picsFor) { picsFor = s; share('pics'); } }
  band(t);
}
// 관람석의 자리와 몸짓. 몸짓은 기다리지 않고 보낸다
function band(t) {
  const lifted = grab?.live && grab.g?.p.act?.n === 'held' ? grab.g : null, busy = acts.length || fell.length || jolts.length || lifted;
  if (t - bandAt < Math.max(busy ? 66 : api.wired >= guests.size ? 62 : heardNow.length || noise.length ? 98 : 150, api.gap && 240)) return;
  const every = t - bandAll > 3000, here = list(), near = here.filter(g => every || g.fresh), o = { k: 'band' }, q = yard.quick;
  if (every) bandAll = t;
  if (near.length && mode !== 'watch' || every) o.l = near.map(g => { const b = g.p.b; g.fresh = false; return [g.no, r1(b.x), r1(b.y), r2(b.vx), r2(b.vy), b.dir, b.ground ? 1 : 0, g.p.keys, g.p.emote, b.fling | 0, b.press | 0, g.ep, Y.hard(g.p) || g.p.hide ? 1 : 0]; });
  if (yard.toys.length || toysWere) o.t = yard.toys.map(q => [q.kind === 'bucket' ? 1 : 0, r1(q.x), r1(q.y), r2(q.vx), r2(q.vy), r2(q.rot)]);
  toysWere = yard.toys.length;
  if (yard.box) { const v = [r1(yard.box.x), r2(yard.box.vx), yard.box.wall, yard.box.flag], s = v.join(); if (s !== boxWas || every) { boxWas = s; o.x = v; } }
  const quick = [q.r && q.r.map(r1), q.m && [r1(q.m[0]), q.m[1]], q.b && q.b.map(r2)], s = JSON.stringify(quick);
  if (s !== quickWas || every) { quickWas = s; o.q = quick; }
  const worn = here.filter(g => g.wear).map(g => [g.no, g.wear]), w = JSON.stringify(worn);
  if (w !== wornWas || every) { wornWas = w; o.w = worn; }
  if (acts.length) { o.a = acts; acts = []; }
  if (fell.length) { o.f = fell; fell = []; }
  if (jolts.length) { o.j = jolts; jolts = []; }
  if (lifted) o.h = [lifted.no, r1(lifted.p.b.x), r1(lifted.p.b.y)];
  if (heardNow.length) o.g = heardNow.splice(0, heardNow.length).slice(-9);
  if (noise.length) o.s = noise.splice(0, noise.length).slice(-6);
  if (Object.keys(o).length > 1) { bandAt = t; api.say(o); }
}
// 앞뒤로 몇 글자씩 같은지 세어, 바뀐 가운데 토막만 남긴다
function differ(a, b) {
  const most = Math.min(a.length, b.length); let i = 0, j = 0;
  while (i < most && a.charCodeAt(i) === b.charCodeAt(i)) i++;
  while (j < most - i && a.charCodeAt(a.length - 1 - j) === b.charCodeAt(b.length - 1 - j)) j++;
  return [i, j, b.slice(i, b.length - j)];
}
/* 고르는 화면은 그림이 아니라 글과 단추라서 그대로 베껴 보낸다. 방송실과 멈춤 화면은 보내지 않는다.
   화면이 통째로 바뀌면(번호 n이 오른다) 그 자리에서 보내고, 같은 화면에서 숫자나 고른 카드만 바뀌면 바뀐 토막(uid)만 보낸다. 통째로 바뀌었으면 참 */
function mirror(t) {
  if (uiEyes?.takeRecords().length) uiDirty = true;
  if (G.host.paused()) return false;
  const root = G.host.root, body = mode === 'lobby' || mode === 'mini' || !mode ? null : root.firstElementChild, fresh = body !== uiBody;
  if (!fresh && (!uiDirty && !uiWhole || t - uiAt < Math.max(110, api.gap * 1.5))) return false;
  uiAt = t; uiDirty = false;
  let html = body ? root.innerHTML.replace(/ data-(act|dig|spin|n|done)="[^"]*"/g, '').replace(/background-image:\s*url\((&quot;|'|)data:[^)]*\)/g, '') : '';
  if (html.length > 6e5) html = '';
  const s = slots.ui ||= { v: 0, text: null };
  if (fresh) { uiBody = body; uiNo++; } else if (html === s.text && !uiWhole) return false;
  const d = fresh || uiWhole || s.text === null ? null : differ(s.text, html), part = !!d && d[2].length < html.length * .6;
  uiWhole = false; s.text = shownUi = html; s.v++;
  api.say({ k: part ? 'uid' : 'ui', b: boot, v: s.v, t: Math.round(t), n: uiNo, ...(part ? { d } : { h: html }) });
  return fresh;
}
// 다시보기의 표지 그림. 다 그려지는 대로 한 번 보낸다
function poster() {
  const cv = uiBody && G.host.root.querySelector('canvas[data-vod="now"]');
  if (!cv || cv === thumbOf || cv.dataset.done !== '2') return;
  thumbOf = cv;
  try { const small = document.createElement('canvas'); small.width = 480; small.height = 270; small.getContext('2d').drawImage(cv, 0, 0, 480, 270); thumb = small.toDataURL('image/webp', .7); thumbNo = uiNo; share('pic'); } catch (e) { /* 파일로 연 화면에서는 보내지 않는다 */ }
}

const CSS = `
#frame.party{width:min(100vw,calc((100vh - 12px)*64/41));aspect-ratio:64/41}
#frame.party #game{height:87.804878%}
#frame.party #ui{inset:0 0 auto 0;height:87.804878%}
#frame .party-top{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}
#frame .party-row{position:absolute;left:0;right:0;bottom:0;height:12.195122%;z-index:4}
#frame .party-help{position:absolute;z-index:5;right:1%;bottom:13.4%;padding:.42em .95em;border:0;border-radius:99px;background:#a4dacb;color:#10162e;font:900 clamp(12px,1.5vw,19px) "Malgun Gothic",sans-serif;cursor:pointer}
#frame .party-help[hidden]{display:none}#frame .party-help.wait{background:#33406b;color:#cdd4e8}#frame .party-help.ride{background:#ffd08a}
#frame .party-link{position:absolute;z-index:7;left:10%;top:42%;width:80%;padding:.7em 1em;font:700 15px "Malgun Gothic",sans-serif;background:#10162e;color:#f4ecd8;border:2px solid #a4dacb;border-radius:6px}
#frame .party-mini{position:absolute;left:0;top:0;width:100%;height:87.804878%;z-index:2}#frame.minigame #saveBtn{display:none}
#frame .party-mini-in{position:absolute;z-index:5;box-sizing:border-box;padding:0 .8em;border:2px solid #a4dacb;border-radius:99px;background:#10162e;color:#f7f0de;font:900 clamp(12px,1.7vw,21px) "Malgun Gothic",sans-serif;outline:none}
@media(pointer:coarse){#frame.party{width:min(100vw,calc((100vh - 76px)*64/41))}}
`;
// 미니게임이 열려 있으면 키는 모두 거기로 간다. 참이면 게임은 이 키를 듣지 않는다
function minikey(e, on) {
  if (!mini?.on) return false;
  if (e.target?.closest?.('input, select, textarea')) return true;               // 답을 적는 중이다
  if (on && e.ctrlKey && !e.code.startsWith('Control')) return true;              // 새로고침 같은 브라우저의 키
  const used = mini.key(e.code, on, e.repeat); if (used && on) e.preventDefault(); return used;
}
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
  install, before, after, plead: safe(plead), drive: safe(drive, x => x), heard: safe(heard), tune: safe(tune), wire: c => { if (api) TAPE.wire(c); }, open, close, renew, lock, kick, undo, mute, call, reach,
  // 다 같이 하는 미니게임: 열기(wipe는 화면을 갈아 끼우는 함수), 열려 있는가, 키, 단추, 배경 노래('-'는 조용히)
  speaker(ctx, out) { if (deck?.out !== out) deck = { ctx, out }; },              // 라그의 노래 소리 크기를 그대로 쓰게 빌려 준다
  mini(wipe) { swapped = wipe || null; if (mini) { for (const n of window.MINI.DATA.SOUNDS) sound('mini_' + n, 0); mini.open(); } }, get playing() { return !!mini?.on; }, get quiet() { return !!mini?.quiet; }, key: safe(minikey, false), tap: safe((code, on) => !!mini?.on && mini.key(code, on, false), false), rest: safe(() => mini?.release()), get song() { return mini?.song || ''; },
  // 라그의 창이 가려지지 않게 따로 뜨는 창으로 연다
  copy: () => copy(address()), tab: () => window.open(address(true), 'raglike-viewer', 'width=1180,height=820'), LOCAL, SITE,
  get on() { return !!api; }, get link() { return link; }, get locked() { return locked; }, get far() { return far; }, get version() { return version; }, get copied() { return now() - copied < 1600; },
  get list() { return [...guests.values()].sort((a, b) => b.on - a.on || a.came - b.came); }, get out() { return out; }, get undoing() { return undoing; }, get mode() { return mode; },
  get votes() { const all = list(); return zones().map(z => all.filter(g => inside(z, g)).length); },
};
})();
