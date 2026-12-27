/* 방송 화면 베끼기. 영상을 찍어 보내지 않고 '어떤 그림을 어디에 그렸는지'만 적어 보낸다.
   시청자는 같은 그림 파일로 똑같이 그리고, 두 장 사이의 움직임은 이어서 부드럽게 채운다.
   라그 쪽: wire(그릴 곳) → begin → (게임이 평소대로 그린다) → end → encode
   시청자 쪽: player().push(받은 것), draw(그릴 곳, 시각) */
(function () {
'use strict';
const PROTO = window.CanvasRenderingContext2D.prototype, PAINT = window.PARTY_PAINT;
/* 인수의 뜻: p 자리(이어서 움직인다) q 자리(그대로) f 비율 a 각도 n 정수 s 글
   끝에 !가 붙은 것은 화면에 무언가 찍는 명령. 여기까지를 한 토막으로 묶어 앞 장의 같은 토막과 견준다 */
const OPS = [
  ['save', ''], ['restore', ''], ['translate', 'pp'], ['rotate', 'a'], ['scale', 'ff'], ['transform', 'ffffpp'], ['setTransform', 'ffffpp'],
  ['beginPath', ''], ['closePath', ''], ['moveTo', 'pp'], ['lineTo', 'pp'], ['quadraticCurveTo', 'pppp'], ['bezierCurveTo', 'pppppp'], ['arc', 'pppaan'], ['ellipse', 'ppppaaan'], ['rect', 'pppp'], ['roundRect', 'ppppp'],
  ['fill', '', 1], ['stroke', '', 1], ['clip', '', 1], ['fillRect', 'pppp', 1], ['strokeRect', 'pppp', 1], ['clearRect', 'pppp', 1], ['fillText', 'sppq', 1], ['strokeText', 'sppq', 1],
  ['image2', 'pp', 1], ['image4', 'pppp', 1], ['image8', 'qqqqpppp', 1],
  ['setLineDash', '*q'], ['fillGradient', 'npppppp*fs'], ['strokeGradient', 'npppppp*fs'], ['guest', 'nppnnffan*nnppanf', 1],
];
const PROPS = [['fillStyle', 's', '#000000'], ['strokeStyle', 's', '#000000'], ['lineWidth', 'p', 1], ['lineCap', 's', 'butt'], ['lineJoin', 's', 'miter'], ['miterLimit', 'q', 10], ['lineDashOffset', 'p', 0],
  ['globalAlpha', 'f', 1], ['globalCompositeOperation', 's', 'source-over'], ['font', 's', '10px sans-serif'], ['textAlign', 's', 'start'], ['textBaseline', 's', 'alphabetic'], ['filter', 's', 'none'],
  ['imageSmoothingEnabled', 'n', true], ['imageSmoothingQuality', 's', 'low']];
const FIRST = OPS.length, ALL = OPS.concat(PROPS), CODE = Object.fromEntries(ALL.map((o, i) => [o[0], i]));
const IMAGE = CODE.image2, GUEST = CODE.guest;
const UNIT = { p: 16, q: 16, f: 1024, a: 1024, n: 1 };
// 별표 뒤는 되풀이되는 부분. 몇 번 되풀이하는지는 토막 모양에 적는다
const kindsOf = (code, extra) => { const k = ALL[code][1], star = k.indexOf('*'); return star < 0 ? k : k.slice(0, star) + k.slice(star + 1).repeat(extra); };
const access = Object.fromEntries(PROPS.map(([name]) => [name, Object.getOwnPropertyDescriptor(PROTO, name)]).filter(([, d]) => d));

// ---------- 적기 ----------
const wired = new Set();
let on = false, hush = 0, target = null, unit = 1, items = [], nums = [], key = '';
const strings = { map: new Map(), fresh: [] };
const idOf = (table, s) => { let i = table.map.get(s); if (i === undefined) { i = table.map.size; table.map.set(s, i); table.fresh.push(s); } return i; };
const pictures = { map: new Map(), fresh: [] };
const whole = (v, k) => { const n = Math.round(v * k); return n > 5e8 ? 5e8 : n < -5e8 ? -5e8 : n || 0; };
function put(code, extra, args) {
  key += code + (extra === null ? ' ' : ':' + extra + ' ');
  const kinds = ALL[code][1];
  if (extra === null || code >= IMAGE && code < IMAGE + 3) { for (let i = 0; i < kinds.length; i++) nums.push(kinds[i] === 's' ? idOf(strings, String(args[i])) : whole(+args[i] || 0, UNIT[kinds[i]])); }
  else { const all = kindsOf(code, extra); for (let i = 0; i < all.length; i++) nums.push(all[i] === 's' ? idOf(strings, String(args[i])) : whole(+args[i] || 0, UNIT[all[i]])); }
  if (ALL[code][2] === 1 && code < FIRST) { items.push({ key, nums }); key = ''; nums = []; }
}
// 이번 장을 처음 그리는 곳을 화면으로 삼고, 남아 있던 붓 상태부터 적는다
function open(c) {
  target = c; unit = c.canvas.width / 640 || 1;
  const m = PROTO.getTransform.call(c);
  put(CODE.setTransform, null, [m.a / unit, m.b / unit, m.c / unit, m.d / unit, m.e / unit, m.f / unit]);
  for (const [name, , plain] of PROPS) { const v = access[name]?.get.call(c); if (v !== undefined && v !== plain) prop(name, v); }
  return true;
}
const mine = c => on && !hush && (target === c || !target && open(c));
function prop(name, v) {
  if (v && v.tape && (name === 'fillStyle' || name === 'strokeStyle')) put(CODE[name === 'fillStyle' ? 'fillGradient' : 'strokeGradient'], v.stops.length / 2, [...v.tape, ...v.stops]);
  else if (typeof v !== 'object') put(CODE[name], null, [v]);
}
function nameOf(source) {
  if (source.tapeId !== undefined) return source.tapeId;
  const src = (source.getAttribute?.('src') || '').replace(/^\.\//, '');
  return (source.tapeId = /^assets\//.test(src) ? src.split('?')[0] : null);
}
const SPECIAL = {
  drawImage(a) {
    const name = a[0] && nameOf(a[0]);
    if (name) put(a.length > 5 ? IMAGE + 2 : a.length > 3 ? IMAGE + 1 : IMAGE, idOf(pictures, name), Array.prototype.slice.call(a, 1));
  },
  setTransform(a) { const m = a.length > 1 ? a : a[0] ? [a[0].a, a[0].b, a[0].c, a[0].d, a[0].e, a[0].f] : [1, 0, 0, 1, 0, 0]; put(CODE.setTransform, null, Array.from(m, v => v / unit)); },
  resetTransform() { put(CODE.setTransform, null, [1 / unit, 0, 0, 1 / unit, 0, 0]); },
  setLineDash(a) { put(CODE.setLineDash, a[0].length, a[0]); },
  roundRect(a) { put(CODE.roundRect, null, [a[0], a[1], a[2], a[3], Array.isArray(a[4]) ? a[4][0] : a[4]]); },
};
const METHODS = OPS.map(o => o[0]).filter(n => PROTO[n]).concat('drawImage', 'resetTransform');
function wire(c) {
  if (!c || wired.has(c)) return;
  wired.add(c);
  for (const name of METHODS) {
    const raw = PROTO[name], special = SPECIAL[name], code = CODE[name];
    c[name] = function () {
      if (on && mine(c)) { if (special) special(arguments); else put(code, null, arguments); }
      return raw.apply(c, arguments);
    };
  }
  for (const [name] of PROPS) {
    const d = access[name];
    if (d) Object.defineProperty(c, name, { configurable: true, enumerable: true, get: () => d.get.call(c), set(v) { if (on && mine(c)) prop(name, v); d.set.call(c, v); } });
  }
  for (const [name, kind] of [['createLinearGradient', 0], ['createRadialGradient', 1]]) {
    c[name] = function (...a) {
      const g = PROTO[name].apply(c, a), add = g.addColorStop;
      g.tape = [kind, ...a, 0, 0].slice(0, 7); g.stops = [];
      g.addColorStop = (at, color) => { g.stops.push(at, color); add.call(g, at, color); };
      return g;
    };
  }
}
function unwire() {
  for (const c of wired) { for (const name of [...METHODS, 'createLinearGradient', 'createRadialGradient', ...Object.keys(access)]) delete c[name]; }
  wired.clear(); on = false;
}
function begin() { forget(); on = true; target = null; items = []; nums = []; key = ''; }
function end() {
  on = false;
  if (key) { items.push({ key, nums }); key = ''; nums = []; }
  return target ? items : null;
}
// 라그 화면에서는 라그와 보스가 또렷하도록 시청자 추랑이를 반쯤 비치게 그린다.
// 시청자 추랑이는 그림이 아니라 '몇 번 손님이 어떤 자세인지'로 적는다. 꾸밈은 시청자 화면이 명단을 보고 입힌다
function guest(c, no, look, m) {
  if (on && mine(c)) {
    const props = m.props || [];
    put(GUEST, props.length, [no, m.x, m.y, m.cell, m.dir, m.k || 1, m.alpha ?? 1, m.rot || 0, m.hide ? 1 : 0, ...props.flatMap(([sheet, i, dx, dy, rot, flag, size]) => [PAINT.LIST.indexOf(sheet), i, dx, dy, rot || 0, flag || 0, size || 1])]);
  }
  hush++;
  try { PAINT.guest(c, look, { ...m, alpha: (m.alpha ?? 1) * .5 }); } finally { hush--; }
}
const quiet = run => { hush++; try { run(); } finally { hush--; } };

// ---------- 묶기 ----------
/* 한 장은 바로 앞 장이 아니라 '본'에 견주어 적는다. 본은 0.6초쯤마다 새로 잡는다.
   종류: 0 보통 장(본을 바꾸지 않는다), 1 새 본이 되는 장, 2 처음부터 볼 수 있는 장.
   그래서 보통 장은 몇 장을 놓쳐도 다음 장이 그대로 보인다. 놓치면 멈추던 예전 방식이 화면을 세웠다. */
const enc = new TextEncoder(), dec = new TextDecoder();
function writer() {
  let b = new Uint8Array(1 << 15), n = 0;
  const w = {
    byte(v) { if (n === b.length) { const more = new Uint8Array(n * 2); more.set(b); b = more; } b[n++] = v; },
    uint(v) { while (v > 127) { w.byte(v & 127 | 128); v = Math.floor(v / 128); } w.byte(v); },
    int(v) { w.uint(v < 0 ? -v * 2 - 1 : v * 2); },
    text(s) { const t = enc.encode(s); w.uint(t.length); for (const v of t) w.byte(v); },
    done: () => b.slice(0, n),
  };
  return w;
}
function reader(b) {
  let n = 0;
  const r = {
    uint() { let v = 0, k = 1, c; do { if (n >= b.length) throw new Error('short'); c = b[n++]; v += (c & 127) * k; k *= 128; } while (c & 128); return v; },
    int() { const v = r.uint(); return v % 2 ? -(v + 1) / 2 : v / 2; },
    text() { const size = r.uint(), s = dec.decode(b.subarray(n, n + size)); n += size; return s; },
  };
  return r;
}
let base = null, seq = 0;                      // base: {n 몇 번째 장인가, shapes 토막 모양, order, groups}
// 앞 장에서 이 토막 다음에 오던 토막이면 0, 아니면 번호를 적는다
function follow(list, at, shape) { for (let i = at; i < Math.min(list.length, at + 60); i++) if (list[i] === shape) return i + 1; return at; }
// 본에 없던 글과 그림 이름을 표에서 도로 뺀다. 보내지 않은 장이나 보통 장은 표에 흔적을 남기지 않는다
function forget() { for (const table of [strings, pictures]) { for (const s of table.fresh) table.map.delete(s); table.fresh = []; } }
function encode(frame, time, kind) {
  if (!base || strings.map.size > 4000 || base.shapes.size > 2600) kind = 2;
  if (kind === 2) {
    // 표를 모두 비우고 이번 장에 쓴 것만 다시 싣는다
    const old = [...strings.map.keys()], pics = [...pictures.map.keys()];
    base = { n: 0, shapes: new Map(), order: [], groups: new Map() };
    strings.map = new Map(); strings.fresh = []; pictures.map = new Map(); pictures.fresh = [];
    frame = frame.map(({ key, nums }) => {
      const out = nums.slice(); let at = 0, name = '';
      for (const part of key.trim().split(' ')) {
        const [code, extra] = part.split(':').map(Number), pic = code >= IMAGE && code < IMAGE + 3, kinds = pic || extra === undefined ? ALL[code][1] : kindsOf(code, extra);
        for (let i = 0; i < kinds.length; i++, at++) if (kinds[i] === 's') out[at] = idOf(strings, old[nums[at]]);
        name += code + (extra === undefined ? ' ' : ':' + (pic ? idOf(pictures, pics[extra]) : extra) + ' ');
      }
      return { key: name, nums: out };
    });
  }
  const w = writer(), born = new Map(), list = [], next = new Map(), count = new Map(), n = ++seq;
  for (const it of frame) {
    let id = base.shapes.get(it.key) ?? born.get(it.key);
    if (id === undefined) { id = base.shapes.size + born.size; born.set(it.key, id); }
    list.push(id);
  }
  w.uint(kind); w.uint(n); w.uint(kind === 2 ? 0 : n - base.n); w.uint(Math.round(time));
  for (const table of [strings, pictures]) { w.uint(table.fresh.length); for (const s of table.fresh) w.text(s); }
  w.uint(born.size);
  for (const k of born.keys()) { const parts = k.trim().split(' '); w.uint(parts.length); for (const p of parts) { const [code, extra] = p.split(':'); w.uint(+code * 2 + (extra === undefined ? 0 : 1)); if (extra !== undefined) w.uint(+extra); } }
  w.uint(list.length);
  let at = 0;
  for (const id of list) { if (base.order[at] === id) { w.uint(0); at++; } else { w.uint(id + 1); at = follow(base.order, at, id); } }
  frame.forEach((it, i) => {
    const id = list[i], k = count.get(id) || 0, ref = base.groups.get(id)?.[k];
    count.set(id, k + 1);
    if (!next.has(id)) next.set(id, []);
    next.get(id).push(it.nums);
    for (let j = 0; j < it.nums.length; j++) w.int(it.nums[j] - (ref ? ref[j] : 0));
  });
  if (kind) { for (const [k, id] of born) base.shapes.set(k, id); base = { n, shapes: base.shapes, order: list, groups: next }; strings.fresh = []; pictures.fresh = []; } else forget();
  return w.done();
}

// ---------- 다시 그리기 ----------
const SAFE = /^(key:|cut\|)?assets\/[\w\-/]+(\.[a-z]+)?(\|\d+){0,3}$/;
function picture(name) {
  const p = { name, image: null };
  if (!SAFE.test(name)) return p;
  const [path, i, cols, rows] = name.replace(/^(key:|cut\|)/, '').split('|'), image = new Image();
  image.onload = () => {
    if (name.startsWith('assets/')) { p.image = image; return; }
    const cv = document.createElement('canvas'), key = name.startsWith('key:'), w = image.naturalWidth / (key ? 1 : cols), h = image.naturalHeight / (key ? 1 : rows);
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    c.drawImage(image, key ? 0 : -(i % cols) * w, key ? 0 : -Math.floor(i / cols) * h);
    if (key) try { const d = c.getImageData(0, 0, w, h), q = d.data; for (let n = 0; n < q.length; n += 4) if (q[n] > 200 && q[n + 1] < 60 && q[n + 2] > 200) q[n + 3] = 0; c.putImageData(d, 0, 0); } catch (e) { return; }
    p.image = cv;
  };
  let tries = 0;
  image.onerror = () => { if (tries++ < 2) setTimeout(() => { image.src = path + '?again=' + tries; }, 900 * tries); };
  image.src = path;
  return p;
}
const rank = (list, k) => { const l = list.slice().sort((a, b) => a - b); return l.length ? l[Math.min(l.length - 1, Math.floor(l.length * k))] : 0; };
function player(onGuest) {
  const bank = new Map(), forms = new Map();                // 그림, 토막 모양. 같은 모양은 어느 장에서 왔든 같은 물건 하나다
  let bases = new Map(), frames = [], lead = null, late = 130, lates = [], gaps = [], shown = -1e9;
  // 받은 한 장을 푼다. 견줄 본을 못 받았으면 false
  function push(bytes) {
    const r = reader(bytes), kind = r.uint(), n = r.uint(), back = r.uint(), time = r.uint();
    const from = kind === 2 ? { words: [], pics: [], shapes: [], order: [], groups: new Map() } : bases.get(n - back);
    if (!from) return false;
    const more = (table, make) => { const list = []; for (let i = r.uint(); i > 0; i--) list.push(make(r.text())); return list.length ? table.concat(list) : table; };
    const words = more(from.words, s => s), pics = more(from.pics, name => { if (!bank.has(name)) bank.set(name, picture(name)); return bank.get(name); }), fresh = [];
    if (forms.size > 6000) forms.clear();
    for (let i = r.uint(); i > 0; i--) {
      const ops = []; let size = 0, name = '';
      for (let k = r.uint(); k > 0; k--) {
        const v = r.uint(), code = v >> 1, extra = v & 1 ? r.uint() : null, pic = code >= IMAGE && code < IMAGE + 3, kinds = pic || extra === null ? ALL[code][1] : kindsOf(code, extra), art = pic ? pics[extra] : null;
        ops.push({ code, extra, kinds, art, at: size }); size += kinds.length;
        name += code + (extra === null ? ' ' : ':' + (pic ? art.name : extra) + ' ');
      }
      let form = forms.get(name);
      if (!form) forms.set(name, form = { ops, size });
      fresh.push(form);
    }
    const shapes = fresh.length ? from.shapes.concat(fresh) : from.shapes, total = r.uint(), list = [], next = new Map(), count = new Map();
    let at = 0;
    for (let i = 0; i < total; i++) { const v = r.uint(); if (!v) list.push(from.order[at++]); else { list.push(v - 1); at = follow(from.order, at, v - 1); } }
    const items = list.map(id => {
      const k = count.get(id) || 0, ref = from.groups.get(id)?.[k] || null, form = shapes[id], nums = new Array(form.size);
      count.set(id, k + 1);
      for (let j = 0; j < form.size; j++) nums[j] = r.int() + (ref ? ref[j] : 0);
      if (!next.has(id)) next.set(id, []);
      next.get(id).push(nums);
      return { form, nums, ref: null };
    });
    if (kind) { bases.set(n, { words, pics, shapes, order: list, groups: next }); while (bases.size > 3) bases.delete(bases.keys().next().value); }
    // 언제 틀지. 가장 빨리 온 장을 기준으로 삼고 아주 천천히 늦춘다
    const here = performance.now() - time;
    if (lead === null || kind === 2 && Math.abs(here - lead) > 1500) { lead = here; frames = []; lates = []; gaps = []; shown = -1e9; } else lead = Math.min(here, lead + .6);
    const last = frames[frames.length - 1];
    if (last && time <= last.time) return true;                                        // 늦게 온 옛 장. 본으로만 쓴다
    lates.push(here - lead); if (lates.length > 36) lates.shift();
    if (last) { gaps.push(Math.min(400, time - last.time)); if (gaps.length > 24) gaps.shift(); }
    // 다음 장이 와 있을 만큼만 늦춘다. 줄이 고르면 짧아지고, 들쭉날쭉하면 길어진다
    const want = Math.max(40, Math.min(420, rank(gaps, .7) + rank(lates, .85) + 10));
    late += (want - late) * (want > late ? .3 : .05);
    frames.push({ time, items, words, groups: null, from: null, solid: !last || time - last.time > 600 });
    if (frames.length > 40) frames.splice(0, frames.length - 40);
    return true;
  }
  // 앞 장에서 같은 모양으로 같은 차례에 그린 것을 짝지어, 그 사이를 이어 움직인다
  function pair(a, b) {
    if (!a.groups) { a.groups = new Map(); for (const it of a.items) { const l = a.groups.get(it.form); if (l) l.push(it.nums); else a.groups.set(it.form, [it.nums]); } }
    const count = new Map(); b.from = a;
    for (const it of b.items) { const k = count.get(it.form) || 0; count.set(it.form, k + 1); it.ref = a.groups.get(it.form)?.[k] || null; }
  }
  const args = [];
  function run(c, op, nums, ref, k, size, words) {
    const { code, extra, kinds, at, art } = op;
    args.length = kinds.length;
    for (let i = 0; i < kinds.length; i++) {
      const kind = kinds[i];
      let v = nums[at + i];
      if (kind === 's') { args[i] = words[v] ?? ''; continue; }
      if (ref && k < 1 && kind !== 'n' && kind !== 'q') {
        const from = ref[at + i], gap = v - from;
        if (gap && (kind === 'p' ? Math.abs(gap) < 1440 : kind === 'a' ? Math.abs(gap) < 700 : Math.abs(gap) < 360 && from * v >= 0)) v = from + gap * k;
      }
      args[i] = v / UNIT[kind];
    }
    if (code >= FIRST) { const name = ALL[code][0]; c[name] = name === 'imageSmoothingEnabled' ? !!args[0] : args[0]; return; }
    if (art) { if (art.image) c.drawImage(art.image, ...args); return; }
    switch (code) {
      case CODE.setTransform: c.setTransform(args[0] * size, args[1] * size, args[2] * size, args[3] * size, args[4] * size, args[5] * size); return;
      case CODE.fillText: case CODE.strokeText: if (args[3]) c[ALL[code][0]](args[0], args[1], args[2], args[3]); else c[ALL[code][0]](args[0], args[1], args[2]); return;
      case CODE.arc: c.arc(args[0], args[1], Math.max(0, args[2]), args[3], args[4], !!args[5]); return;
      case CODE.ellipse: c.ellipse(args[0], args[1], Math.max(0, args[2]), Math.max(0, args[3]), args[4], args[5], args[6], !!args[7]); return;
      case CODE.setLineDash: c.setLineDash(args.slice()); return;
      case CODE.fillGradient: case CODE.strokeGradient: {
        const g = args[0] ? c.createRadialGradient(args[1], args[2], Math.max(0, args[3]), args[4], args[5], Math.max(0, args[6])) : c.createLinearGradient(args[1], args[2], args[3], args[4]);
        for (let i = 7; i < args.length; i += 2) g.addColorStop(Math.max(0, Math.min(1, args[i])), args[i + 1]);
        c[code === CODE.fillGradient ? 'fillStyle' : 'strokeStyle'] = g; return;
      }
      case GUEST: {
        const props = [];
        for (let i = 9; i + 6 < args.length; i += 7) props.push([PAINT.LIST[args[i]], args[i + 1], args[i + 2], args[i + 3], args[i + 4], args[i + 5], args[i + 6]]);
        onGuest(c, args[0], { x: args[1], y: args[2], cell: args[3], dir: args[4], k: args[5], alpha: args[6], rot: args[7], hide: args[8] > 0, props: props.filter(p => p[0]) }); return;
      }
      default: c[ALL[code][0]](...args);
    }
  }
  // now는 이 컴퓨터의 시각
  function draw(c, now) {
    if (!frames.length) return false;
    const t = shown = Math.max(shown, now - lead - late);              // 늦추는 폭이 바뀌어도 거꾸로 가지는 않는다
    let i = 0;
    while (i < frames.length - 1 && frames[i].time < t) i++;
    const b = frames[i], a = frames[i - 1], k = a && !b.solid ? Math.max(0, Math.min(1, (t - a.time) / Math.max(1, b.time - a.time))) : 1;
    if (a && b.from !== a) pair(a, b);
    if (i > 1) frames.splice(0, i - 1);
    const size = c.canvas.width / 640;
    if (c.reset) c.reset(); else c.canvas.width = c.canvas.width;
    c.setTransform(size, 0, 0, size, 0, 0);
    for (const it of b.items) for (const op of it.form.ops) { try { run(c, op, it.nums, it.ref, k, size, b.words); } catch (e) { /* 이 한 획만 건너뛴다 */ } }
    return true;
  }
  return {
    push, draw, clear() { bases = new Map(); frames = []; lead = null; lates = []; gaps = []; shown = -1e9; },
    get late() { return late; },
    // 마지막으로 온 장이 몇 밀리초 묵었는가
    get behind() { return frames.length ? performance.now() - lead - frames[frames.length - 1].time : 1e9; },
  };
}
window.PARTY_TAPE = { wire, unwire, begin, end, encode, forget, guest, quiet, player, get recording() { return on; }, get crowded() { return !base || strings.map.size > 4000 || base.shapes.size > 2600; } };
})();
