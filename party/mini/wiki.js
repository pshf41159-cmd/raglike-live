/* 나무위키 찾기. 모두 똑같은 문서에서 출발해 파란 글자를 눌러 옮겨 다니며, 목표 문서에 먼저 닿으면 이긴다.
   문서를 불러와 글만 추리는 일은 wikidoc.js가 한다. 여기서는 글을 펼쳐 그리고, 누르고, 겨룬다.
   출발과 목표는 라그 화면이 고르고, 누가 어느 문서에 있는지도 라그 화면이 모아서 알린다. 문서는 저마다 제 브라우저로 불러온다.
   먼저 닿은 사람이 나오면 30초만 더 준다. 시간이 반쯤 지나거나 누가 닿으면, 목표로 이어지는 문서의 이름이 초록색이 되어 길을 알려 준다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, DOC = M.wiki, { C, now, clamp } = K, { WIKI } = M.DATA;
const LEAD = 3800, LAST = 30000, CALM = 12000, LONG = 60;                      // 목표를 보여 주는 시간, 첫 사람이 닿은 뒤 남는 시간, 되돌리기를 다시 당할 때까지, 소식에 싣는 이름의 길이
const QUICK = { ms: 6000, tries: 1 }, YEAR = /^(?:기원전 )?\d+(?:년대?|세기|월|일)(?: \d+일)?$/, PAD = 12;
const PAPER = '#fdfcf7', INK = '#20242f', LINK = '#0b57d0', NEAR = '#08783c', DIM = '#8b909c', HEAD = [1.7, 1.38, 1.2, 1.08, 1.02], ALL = ['veil', 'point', 'sit', 'undo'];
const clock = ms => { const d = Math.round(ms / 100), m = Math.floor(d / 600), s = ((d - m * 600) / 10).toFixed(1) + '초'; return m ? m + '분 ' + s : s; };
const used = [];                                                               // 요즈음 나온 목표. 되풀이하지 않는다

// ---------- 글 펼치기 ----------
const font = (size, b) => (b ? '700 ' : '400 ') + size + 'px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif', wide = [new Map(), new Map()];
// 글자 하나의 너비(크기가 1일 때). 한 번 잰 것은 기억한다. b 굵은 글인가
function span(c, ch, b) { let w = wide[b].get(ch); if (w === undefined) { c.font = font(100, b); wide[b].set(ch, w = c.measureText(ch).width / 100); } return w; }
/* 글 토막을 너비 w 안에 줄줄이 놓는다. 줄마다 조각 {s 글, x, w, run 어느 토막인가, b 굵은가}의 줄. 낱말이 줄 끝에 걸리면 다음 줄로 보내고, 남는 자리가 넓거나 낱말이 아주 길면 글자 사이에서 나눈다 */
function flow(c, runs, x0, w, size, bold) {
  const lines = []; let line = [], x = 0, last = null;
  const turn = () => { lines.push(line); line = []; x = 0; last = null; }, put = (s, n, run, b) => { if (last?.run === run) { last.s += s; last.w += n; } else line.push(last = { s, x: x0 + x, w: n, run, b }); x += n; };
  for (const run of runs) {
    const b = bold || run[2] & 1 ? 1 : 0;
    for (const bit of run[0].split(/(\n| )/)) {
      if (!bit) continue; if (bit === '\n') { turn(); continue; } if (bit === ' ') { if (x > 0) put(' ', span(c, ' ', b) * size, run, b); continue; }
      const list = [...bit], each = list.map(ch => span(c, ch, b) * size), n = each.reduce((a, q) => a + q, 0);
      if (x + n <= w || x > 0 && list.length < 2 && /[.,)\]!?…」』”’%]/.test(bit)) { put(bit, n, run, b); continue; }
      if (n <= w && w - x <= w * .3) { turn(); put(bit, n, run, b); continue; }
      let s = '', m = 0; list.forEach((ch, i) => { if (x + m + each[i] > w && (s || x > 0)) { if (s) put(s, m, run, b); turn(); s = ''; m = 0; } s += ch; m += each[i]; }); if (s) put(s, m, run, b);
    }
  }
  if (line.length || !lines.length) turn(); return lines;
}
/* 문서를 펼친다. {boxes 덩이들, h 모두 높이, size, w}. 덩이 {id, y, h, s 글자 크기, x, lines [{y 글의 밑줄, h 줄 높이, parts}]} */
function lay(c, doc, size, w, open) {
  const boxes = []; let y = 0; const put = (id, lines, h, o) => { boxes.push({ id, y, h, lines, s: size, x: 0, ...o }); y += h; }, rowsOf = (rows, line, top) => rows.map((parts, i) => ({ y: top + line * i + line * .72, h: line, parts }));
  const title = (id, r, n, x) => { const s = size * HEAD[n], line = s * 1.36, top = size * (n ? 1 : .5), rows = flow(c, r, x, w - x, s, 1); put(id, rowsOf(rows, line, top), top + rows.length * line + size * .6, { s, x, head: n }); };
  const go = (list, deep) => {
    const x = deep * size, room = w - x;
    for (const b of list) {
      if (b.k === ' ') put(b.id, [], size * .55); else if (b.k === '-') put(b.id, [], size * 1.2, { rule: 1, x }); else if (b.k === 'h') title(b.id, b.r, b.n, x);
      else if (b.k === 'f') { const line = size * 1.9; put(b.id, rowsOf(flow(c, b.r, x + size * 1.9, 1e6, size, 1).slice(0, 1), line, 0), line + 3, { x, run: ['', '', 0, { fold: b.id }], open: open.has(b.id) }); if (open.has(b.id)) go(b.b, deep + 1); }
      else if (b.k === 't') {
        // 표의 한 줄. 다섯 칸까지는 나란히 놓고, 더 많으면 이어서 적는다
        const s = size * .95, line = s * 1.55, lines = [], n = b.c.length, one = n > 5 ? [b.c.flatMap((r, i) => (i ? [['  |  ', '', 4], ...r] : r))] : b.c, part = one.length === 2 ? [.3, .7] : one.map(() => 1 / one.length); let at = x + 6, tall = 1;
        one.forEach((r, i) => { const cw = (room - 12) * part[i], rows = flow(c, r, at, cw - (i < one.length - 1 ? 8 : 0), s, 0); lines.push(...rowsOf(rows, line, 3)); tall = Math.max(tall, rows.length); at += cw; }); put(b.id, lines, tall * line + 6, { s, x, table: 1 });
      } else {
        const s = b.s ? size * .9 : size, line = s * 1.62, left = x + (b.k === 'q' ? size * 1.1 : Math.min(5, b.d || 0) * size * .9), gap = b.m ? [...b.m].reduce((a, ch) => a + span(c, ch, 0), .45) * s : 0, rows = flow(c, b.r, left + gap, w - left - gap, s, 0);
        put(b.id, rowsOf(rows, line, 0), rows.length * line, { s, x: left, mark: b.m || '', quote: b.k === 'q' });
      }
    }
  };
  title(-1, [[doc.title, '', 1]], 0, 0); go(doc.blocks, 0); return { boxes, h: y, size, w };
}
// y가 들어 있는 덩이, 번호가 id인 덩이(접혀서 없으면 바로 앞의 것)
const seek = (L, key, v) => { let a = 0, b = L.boxes.length - 1; while (a < b) { const m = a + b + 1 >> 1; if (L.boxes[m][key] <= v) a = m; else b = m - 1; } return a; };
const leaf = () => ({ doc: null, L: null, y: 0, to: 0, v: 0, open: new Set(), at: 0 }), turn = (p, doc, y = 0, open = new Set()) => Object.assign(p, { doc, L: null, y, to: y, v: 0, open, at: now() });
const bottom = (p, V) => Math.max(0, p.L.h + 14 - V.h);
// 문서가 놓이는 자리. 휴대전화처럼 화면이 작으면 글자를 키우고 오른쪽 칸을 없앤다
function room(c) { const px = c.canvas.clientWidth || 1280, size = Math.round(clamp(12.8 * K.W / px, 9.8, 19) * 4) / 4, big = size > 12.8, head = big ? 48 : 25, foot = big ? 15 : 11; return { x: 8, y: 27, w: big ? 624 : 492, head, foot, top: 27 + head, h: 327 - head - foot, size, big }; }
const fix = (c, p, V) => { const w = V.w - PAD - 20; if (p.L?.size === V.size && p.L.w === w) return; const old = p.L; p.L = lay(c, p.doc, V.size, w, p.open); if (old) p.y = p.to = p.to * p.L.h / Math.max(1, old.h); };
const roll = (p, V, dt) => { const max = bottom(p, V); if (p.v) { p.to += p.v * dt; p.v *= Math.exp(-dt / 300); if (Math.abs(p.v) < .01 || p.to < 0 || p.to > max) p.v = 0; p.y = p.to; } p.to = clamp(p.to, 0, max); p.y += (p.to - p.y) * (1 - Math.exp(-dt / 55)); if (Math.abs(p.to - p.y) < .3) p.y = p.to; p.y = clamp(p.y, 0, max); };
const thumb = (p, V) => Math.max(22, V.h * V.h / (p.L.h + 14));
// 누른 자리에서 가장 가까운 글 토막. ok(토막) 누를 수 있는가, near 벗어나도 봐주는 거리
function hit(p, V, x, y, near, ok) {
  if (!p?.L || x < V.x || x > V.x + V.w - 10 || y < V.top || y > V.top + V.h) return null; const L = p.L, yy = y - V.top + p.y, xx = x - V.x - PAD, i = seek(L, 'y', yy), at = L.boxes[i]; if (at.run && yy < at.y + at.h) return at.run; let best = null;
  for (let j = Math.max(0, i - 1); j <= Math.min(L.boxes.length - 1, i + 1); j++) for (const l of L.boxes[j].lines) {
    const low = L.boxes[j].y + l.y + l.h * .26, dy = Math.max(0, low - l.h - yy, yy - low); if (dy > near) continue; for (const q of l.parts) { const d = Math.hypot(Math.max(0, q.x - xx, xx - q.x - q.w), dy); if (d <= near && ok(q.run)) { near = d; best = q.run; } }
  }
  return best;
}
/* 글 속의 자리를 [덩이 번호, 그 안에서 몇 번째 글자]로 바꾸고, 다시 화면의 자리로 바꾼다. 화면마다 글자 크기가 달라도 같은 낱말을 가리키게 하려는 것이다 */
function toWord(p, V, x, y) {
  const yy = y - V.top + p.y, xx = x - V.x - PAD; let i = seek(p.L, 'y', yy), line = null, far = 1e9, n = 0; while (i > 0 && !p.L.boxes[i].lines.length) i--; const o = p.L.boxes[i];
  for (const l of o.lines) { const a = l.parts[0], z = l.parts[l.parts.length - 1], d = Math.round(Math.abs(o.y + l.y - l.h * .24 - yy) / l.h - .01) * 1e4 + (a ? Math.max(0, a.x - xx, xx - z.x - z.w) : 9e3); if (d < far) { far = d; line = l; } }
  for (const l of o.lines) { for (const q of l.parts) { let at = q.x; for (const ch of q.s) { at += (wide[q.b].get(ch) ?? .9) * o.s; if (ch === ' ') continue; if (l === line && xx < at) return [o.id, n]; n++; } } if (l === line) break; } return [o.id, Math.max(0, n - 1)];
}
function toSpot(p, V, id, n) {
  const o = p.L?.boxes[seek(p.L, 'id', id)]; if (o?.id !== id) return null;
  for (const l of o.lines) for (const q of l.parts) { let at = q.x; for (const ch of q.s) { const w = (wide[q.b].get(ch) ?? .9) * o.s; if (ch !== ' ' && !n--) { const y = V.top + o.y + l.y - p.y; return y < V.top + 4 || y > V.top + V.h ? null : [V.x + PAD + at + w / 2, y - o.s * .25]; } at += w; } } return null;
}

function make(A) {
  const O = A.o, time = (O.time || 180) * 1000, rows = new Map(), none = new Set(), mine = leaf(), other = leaf(), index = leaf();           // rows {번호: {n 옮긴 횟수, t 지금 보는 문서, ms 닿기까지 걸린 시간, w 지나온 길}}, none 열어 보니 없던 이름
  // q 형편: set 라그가 적는 중, load 고르는 중, fail 못 골랐다, go 겨루는 중, show 지나온 길을 보는 중
  let q = A.host && O.mode === 'rag' ? 'set' : 'load', src = '', from = '', goal = '', go = 0, end = 0, showAt = 0, until = 0, gone = false, pair = null, failed = false;
  let n = 0, done = 0, toc = false, stack = [], route = [], busy = null, bad = '', aim = null, near = null, soft = null, lit = {}, aimAt = -1e9, hint = false, first = false, notes = [];
  let box = null, shown = null, grab = null, hold = 0, last = now(), over = null, overAt = 0, ahead = 0, aheadAt = 0, counted = -1, ticked = 0;
  let fresh = false, list = [], listAt = 0, queue = [], sentAt = 0, viewAt = 0, viewWas = '', pushAt = -1e9, heard = [0, 0], saidAt = 0, said = '';        // 소식 나르기
  let eye = 0, ragAt = null, looked = '', lookAt = 0;                                     // 구경할 때: 누구의 화면인가, 라그가 보는 자리, 불러온 문서
  const row = no => { let o = rows.get(no); if (!o) rows.set(no, o = { n: 0, t: from, ms: 0, w: [from] }); return o; }, mark = no => (no === A.me && A.play ? 0 : no ? 2 + no : 1), board = () => [...rows].sort((a, b) => (a[1].ms || 1e9 + mark(a[0])) - (b[1].ms || 1e9 + mark(b[0])));
  const running = T => q === 'go' && T >= go && T < end && A.play && !done && !!mine.doc, tell = (s, color = C.ivory) => { notes = notes.filter(o => o.s !== s).slice(-2); notes.push({ s, color, at: 0 }); }, nameOf = no => (no === A.me && no && A.play ? '나' : A.name(no));
  const clean = s => { const t = String(s).replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e]/g, '').slice(0, LONG); return DOC.fit(t) ? t : '…'; };
  // 누르면 이어지는 글인가. 차례표에 없는 이름은 누를 수 없는 글로 보인다
  const path = run => { if (run[3]) return true; const to = run[1]; if (!to || none.has(to)) return false; if (run.gone === undefined) { const k = DOC.knows(src, to); if (k !== undefined) run.gone = !k; } return !run.gone; };

  // ---------- 출발과 목표 ----------
  function meet(s, a, z) { if (!s || src === s && from === a && goal === z) return; src = s; from = a; goal = z; aim = near = soft = null; aimAt = -1e9; if (s === 'n') DOC.warm().catch(() => {}); DOC.open(s, a).catch(() => {}); target(); }
  // 목표 문서도 미리 읽는다. 첫머리 글은 길잡이로 보여 준다. near는 목표로 바로 이어지는 문서들, soft는 목표 문서에 나오는 이름들이고 둘 다 귀띔에 쓴다
  function target() {
    if (!goal || aim || now() - aimAt < 5000) return; const z = goal; aimAt = now();
    DOC.open(src, z).then(d => { if (gone || !d || goal !== z) return; aim = d; soft = new Set([z, ...[...d.names].filter(s => !YEAR.test(s)).slice(0, 160)]); near ||= new Set([z]); }).catch(() => {});
    DOC.into(src, z).then(all => { if (!gone && all && goal === z) near = new Set([z, ...all.filter(s => !YEAR.test(s))]); }).catch(() => {});
  }
  // 이 문서에서 초록색으로 보일 이름들. 목표로 바로 이어지는 문서가 하나도 나오지 않으면 목표 문서에 나오는 이름들로 대신한다
  function glow(doc) { if (!hint || !near || !doc.names) return null; if (lit.doc !== doc || lit.near !== near || lit.soft !== soft) { let some = false; for (const s of doc.names) if (near.has(s)) { some = true; break; } lit = { doc, near, soft, set: some ? near : soft }; } return lit.set; }
  async function choose() {
    const pick = all => all[Math.floor(Math.random() * all.length)], hard = WIKI[O.lv] || WIKI.보통, easy = O.lv === '쉬움' ? WIKI.쉬움 : [...WIKI.쉬움, ...WIKI.보통], left = hard.filter(t => !used.includes(t)), goals = left.length > 9 ? left : hard;
    for (const s of DOC.NAMU ? ['n', 'w'] : ['w']) try {
      for (let i = 0; i < 8; i++) {
        const z = pick(goals), a = pick(easy); if (a === z) continue; const [x, y] = await Promise.all([a, z].map(t => DOC.open(s, t, s === 'n' ? QUICK : undefined))); if (gone) return null;
        if (!x || !y || x.title === y.title || x.names.size < 12 || y.names.size < 6 || x.names.has(y.title) || x.names.has(z)) continue;            // 출발 문서에서 바로 갈 수 있으면 싱겁다
        const all = await DOC.into(s, y.title).catch(() => null); if (gone) return null; if (all && all.length < 20) continue;                       // 목표로 이어지는 문서가 적으면 너무 어렵다
        used.push(z); if (used.length > 60) used.shift(); return [s, x.title, y.title];
      }
    } catch (err) { /* 이 자료가 답하지 않는다. 다음 자료로 넘어간다 */ }
    throw new Error('문서를 고르지 못했다');
  }
  function settle(s, a, z) { pair = [s, a, z]; A.say({ s, a, z }); meet(s, a, z); }
  function search() { failed = false; q = 'load'; choose().then(p => { if (!gone && p) settle(...p); }, () => { failed = true; }); }
  // 라그가 이름을 직접 적는다
  const ask = { i: 0, doc: [], wait: false, why: '', box: null, src: DOC.NAMU ? 'n' : 'w' };
  function form() { ask.box = A.field({ x: 170, y: ask.i ? 196 : 132, w: 300, h: 32, hint: ask.i ? '목표 문서의 이름' : '출발 문서의 이름', max: 60, size: 15, keep: true }, give); }
  async function probe(s) { if (ask.src === 'n') try { return await DOC.open('n', s, QUICK); } catch (err) { if (ask.i) throw err; ask.src = 'w'; } return DOC.open('w', s); }
  async function give() {
    const s = String(ask.box?.text || '').trim(); if (!s || ask.wait) return; ask.wait = true; ask.why = '';
    try {
      const d = await probe(s), all = d && ask.i ? await DOC.into(ask.src, d.title).catch(() => null) : null; if (gone || q !== 'set') return;
      ask.why = !d ? '그런 이름의 문서가 없어요.' : ask.i && d.title === ask.doc[0].title ? '출발 문서와 다른 문서를 적어 주세요.' : all && all.length < 3 ? '그 문서로 가는 길이 거의 없어요. 다른 문서를 적어 주세요.' : ''; if (ask.why) { A.sfx('wrong', .5); return; }
      A.sfx('correct', .7); ask.doc[ask.i] = d; if (!ask.i) { ask.i = 1; form(); return; } A.field(null); ask.box = null; q = 'load'; settle(ask.src, ask.doc[0].title, d.title);
    } catch (err) { if (!gone) { ask.why = '문서를 불러오지 못했어요. 한 번 더 눌러 보세요.'; A.sfx('wrong', .5); } } finally { ask.wait = false; }
  }

  // ---------- 옮겨 다니기 ----------
  function visit(to, step) {
    if (busy?.to === to) return; const job = busy = { to, at: now() }; bad = '';
    DOC.open(src, to).then(doc => {
      if (gone || busy !== job) return; busy = null; if (step && !running(A.t())) return; if (!doc && !step) { bad = to; return; } if (!doc) { none.add(to); tell('이어지는 문서가 없어요.', C.red); A.sfx('wrong', .4); return; }
      if (step) { if (doc.title === mine.doc.title) { mine.to = 0; return; } stack.push({ doc: mine.doc, y: mine.to, open: mine.open }); if (stack.length > 80) stack.shift(); } turn(mine, doc); moved(step);
    }).catch(() => { if (gone || busy !== job) return; busy = null; bad = to; tell('안 열려요. 다시 누르거나 앞 문서로 돌아가세요.', C.red); A.sfx('wrong', .5); });
  }
  function moved(step) {
    toc = false; over = null; if (step) n++; route.length = n; route[n] = mine.doc.title; A.sfx('page', .8); if (step && mine.doc.title === goal) { done = Math.max(1, Math.round(A.t() - go)); tell('목표 문서에 도착했어요!', C.green); A.sfx('win', .9); }
    Object.assign(row(A.me), { n, t: mine.doc.title, ms: done, w: route }); fresh = true; if (A.host && done) won();
  }
  function undo() {
    if (toc) { toc = false; return; } if (busy) { busy = null; return; }                       // 여는 중이면 그만둔다
    const was = stack.pop(); if (!was) { A.sfx('wrong', .4); return; } turn(mine, was.doc, was.y, was.open); moved(true);
  }
  function contents() {
    if (toc) { toc = false; return; } const heads = mine.doc.blocks.filter(b => b.k === 'h'); if (!heads.length) { tell('목차가 없는 문서예요.'); return; } A.sfx('flip', .5);
    turn(index, { title: '목차', blocks: [[-1, '맨 위로', 0], ...heads.map(b => [b.id, DOC.plain(b.r), (b.n - 1) * 1.5])].map(([id, s, d], i) => ({ id: i, k: 'p', d, m: '', r: [[s, '', 0, { jump: id }]] })) }); toc = true;
  }
  function tap(x, y) {
    const p = shown, run = hit(p, box, x, y, A.P.touch ? 13 : 1.5, path), o = run?.[3]; if (!run) return;
    if (o?.fold !== undefined) { if (!p.open.delete(o.fold)) p.open.add(o.fold); const y0 = p.y; p.L = null; fix(A.ui.c, p, box); p.y = p.to = y0; A.sfx('flip', .5); return; }
    if (o) { toc = false; const b = mine.L?.boxes[seek(mine.L, 'id', o.jump)]; mine.y = mine.to = b ? Math.max(0, b.y - 2) : 0; A.sfx('move', .6); return; } A.sfx('click', .5); visit(run[1], true);
  }

  // ---------- 라그 화면이 하는 일 ----------
  const won = () => { if (!first) end = Math.min(end, A.t() + LAST); A.loud(first ? 'found' : 'bell', .8); listAt = 0; };
  const brief = w => { const l = [...w].map(s => K.short(s || '…', 24)); return l.length > 26 ? [...l.slice(0, 12), '…', ...l.slice(-13)] : l; };
  function close(T) { q = 'show'; showAt = Math.round(T); until = Math.round(T + clamp(4500 + rows.size * 1700, 6500, 15000)); queue = [...rows].map(([no, o]) => [no, brief(o.w)]); toc = false; busy = null; A.loud('finish', .7); listAt = 0; fresh = true; }
  function chief(T) {
    if (q === 'load' && pair) { for (const no of [0, ...A.players()]) row(no); go = Math.round(T + LEAD); end = go + time; q = 'go'; listAt = 0; fresh = true; } else if (q === 'load' && failed) { q = 'fail'; A.dirty(); }
    if (q === 'go') { for (const no of A.players()) if (!rows.has(no)) { row(no); fresh = true; } if (T > go && [0, ...A.players()].every(no => rows.get(no)?.ms)) end = Math.min(end, T + 1200); if (T > end + 700) close(T); }         // 늦게 오는 도착 소식을 잠깐 기다린다
    if (queue.length && now() - sentAt > 120) { sentAt = now(); A.say({ w: queue.shift() }); }
    if (fresh && now() - listAt > 600) { fresh = false; listAt = now(); list = [...rows].map(([no, o]) => [no, o.n, o.t, o.ms]); A.dirty(); }
    // 구경하는 사람에게 라그가 보는 자리를 알린다
    if (q === 'go' && !done && mine.L && now() - viewAt > Math.max(280, A.gap() * 2) && A.watchers()) { const b = mine.L.boxes[seek(mine.L, 'y', mine.to)], r = [mine.doc.title, b.id, Math.round((mine.to - b.y) / Math.max(1, b.h) * 1000) / 1000, [...mine.open].slice(0, 30)], s = JSON.stringify(r); if (s !== viewWas || now() - viewAt > 3000) { viewAt = now(); viewWas = s; A.say({ r }); } }
  }
  // 시청자 화면: 내가 어디까지 갔는지 라그 화면에 알린다. 라그 화면이 알아들을 때까지 되풀이한다
  function report() { if (!A.play || !mine.doc || heard[0] === n && heard[1] === done) return; const s = n + '|' + done; if (now() - saidAt < (s === said ? 1500 : 250)) return; said = s; saidAt = now(); A.send('p', n, done, route.slice(-4).map(t => t.slice(0, LONG))); }

  // ---------- 구경하기 ----------
  const alive = no => rows.has(no) && !rows.get(no).ms && (!no || A.players().includes(no));
  function watch(V) {
    if (!alive(eye)) eye = alive(0) ? 0 : board().map(r => r[0]).find(alive) ?? -1; const to = eye < 0 ? goal : eye ? rows.get(eye).t : ragAt?.[0] || rows.get(0)?.t || from;
    if (to && to !== '…' && other.doc?.title !== to && (looked !== to || now() - lookAt > 4000)) { looked = to; lookAt = now(); DOC.open(src, to).then(d => { if (!gone && d && looked === to && other.doc !== d) turn(other, d); }).catch(() => {}); }
    if (eye || !ragAt || other.doc?.title !== ragAt[0]) return; const open = ragAt[3] || []; if (open.length !== other.open.size || open.some(id => !other.open.has(id))) { other.open = new Set(open); other.L = null; }
    if (other.L) { const b = other.L.boxes[seek(other.L, 'id', ragAt[1])]; other.to = b.y + b.h * ragAt[2]; if (Math.abs(other.to - other.y) > V.h * 2) other.y = other.to; }
  }
  const watching = () => !A.play || !!done, atRag = () => q === 'go' && alive(0) && (A.host ? !done : eye === 0);

  // ---------- 그리기 ----------
  function paper(c, V, p, T, hot) {
    const L = p.L, x0 = V.x + PAD, y0 = V.top - p.y, lamp = glow(p.doc); let set = ''; const use = (s, b) => { const f = font(s, b); if (f !== set) c.font = set = f; };
    c.save(); c.beginPath(); c.rect(V.x, V.top, V.w, V.h); c.clip(); c.textAlign = 'left'; c.textBaseline = 'alphabetic'; if ('fontKerning' in c) c.fontKerning = 'none';
    for (let i = seek(L, 'y', p.y); i < L.boxes.length && L.boxes[i].y < p.y + V.h; i++) {
      const o = L.boxes[i], y = y0 + o.y;
      if (o.table) { c.fillStyle = '#efeee6'; c.fillRect(x0 + o.x, y, L.w - o.x, o.h - 1.4); } if (o.rule) { c.fillStyle = '#cbc8bc'; c.fillRect(x0 + o.x, y + o.h / 2, L.w - o.x, .9); } if (o.quote) { c.fillStyle = '#a9b7dc'; c.fillRect(x0 + o.x - V.size * .8, y, 2.2, o.h); }
      if (o.head < 2) { c.fillStyle = '#cbc8bc'; c.fillRect(x0 + o.x, y + o.h - V.size * .35, L.w - o.x, .9); }
      if (o.run) { K.plate(c, x0 + o.x, y + 1, L.w - o.x, o.h - 4, hot === o.run ? '#cfd9f2' : '#e2e7f4', 4); use(o.s, 1); c.fillStyle = '#33406b'; c.fillText(o.open ? '▼' : '▶', x0 + o.x + o.s * .5, y + o.lines[0].y); }
      if (o.mark) { use(o.s, 0); c.fillStyle = INK; c.fillText(o.mark, x0 + o.x, y + o.lines[0].y); }
      for (const l of o.lines) {
        const ly = y + l.y; if (ly < V.top - 4 || ly - l.h > V.top + V.h) continue;
        for (const r of l.parts) {
          const run = r.run, ok = path(run), green = ok && !!lamp?.has(run[1]), x = x0 + r.x; if (ok && !o.run && (green || hot === run || busy?.to === run[1] && run[1])) K.plate(c, x - 1, ly - o.s * .93, r.w + 2, o.s * 1.24, busy?.to === run[1] && run[1] ? '#ffe3b0' : hot === run ? '#d5e2ff' : '#d3f0df', 2.5);
          use(o.s, r.b); c.fillStyle = o.run ? '#33406b' : ok ? green ? NEAR : LINK : run[2] & 2 ? DIM : run[2] & 4 ? '#6b7180' : INK; c.fillText(r.s, x, ly); if (run[2] & 2) c.fillRect(x, ly - o.s * .32, r.w, .8); if (hot === run && ok && !o.run) c.fillRect(x, ly + o.s * .14, r.w, .9);
        }
      }
    }
    c.restore(); const max = bottom(p, V); if (max > 0) { const h = thumb(p, V); K.plate(c, V.x + V.w - 9, V.top + 2, 5, V.h - 4, '#e7e4da', 2.5); K.plate(c, V.x + V.w - 9, V.top + 2 + (V.h - 4 - h) * p.y / max, 5, h, grab?.bar ? '#5d6a94' : '#a9afc2', 2.5); }
  }
  function sheet(c, V, p, T) {
    const see = watching(), z = V.big ? 1.75 : 1, mid = V.y + V.head / 2, hot = running(T) && A.P.over && !A.P.touch && !grab?.moved ? hit(p, V, A.P.x, A.P.y, 1.5, path) : null; K.plate(c, V.x - 2, V.y - 2, V.w + 4, 331, '#10162e', 9); K.plate(c, V.x, V.y, V.w, 327, PAPER, 7); K.plate(c, V.x, V.y, V.w, V.head, '#dde3f3', 7); c.fillStyle = '#dde3f3'; c.fillRect(V.x, V.y + V.head - 8, V.w, 8);
    if (p?.doc) { fix(c, p, V); roll(p, V, last0); paper(c, V, p, T, hot); } else if (q === 'go') { K.text(c, bad ? '문서가 안 열려요.' : '문서를 열고 있어요.', V.x + V.w / 2, 190, 13 * z, '#5d6785', 'center', 0); if (bad && !see) A.ui.main('wk-again', '다시 열기', V.x + V.w / 2 - 50, 206, 100, 28, () => visit(bad, false)); }
    c.fillStyle = '#e7e4da'; c.fillRect(V.x + 6, V.top + V.h, V.w - 12, .8); if (src) K.text(c, DOC.CREDIT[src], V.x + PAD, V.top + V.h + V.foot * .76, V.big ? 10 : 6.8, '#6b7180', 'left', 0);
    // 머리: 뒤로, 지금 보는 문서(작은 화면에서는 목표), 목차
    let a = V.x + 6, b = V.x + V.w - 6; const can = running(T);
    if (see) { if (eye >= 0) { K.face(c, A, eye, a + 13 * z, mid, 20 * z); const s = A.name(eye) + '의 화면'; K.text(c, s, a + 27 * z, mid + 4 * z, 11 * z, '#27305c', 'left', 0); c.font = window.PARTY_PAINT.font(11 * z); a += 36 * z + c.measureText(s).width; } }
    else { A.ui.button('wk-back', toc ? '닫기' : '뒤로', a, V.y + 3, 46 * z, V.head - 6, () => { if (running(A.t())) undo(); }, { size: 10.6 * z, off: !can || !toc && !busy && !stack.length }); a += 54 * z; b -= 46 * z; A.ui.button('wk-toc', '목차', b, V.y + 3, 46 * z, V.head - 6, () => { if (running(A.t())) contents(); }, { size: 10.6 * z, on: toc, off: !can }); b -= 8 * z; }
    const s = V.big ? '목표: ' + goal : see ? (p?.doc ? '· ' + p.doc.title : '') : toc ? mine.doc?.title : p?.doc?.title; if (s && goal) K.text(c, K.fold(c, s, 12 * z, Math.max(40, b - a), 1)[0], a, mid + 4.3 * z, 12 * z, V.big ? '#a33a10' : '#1d2745', 'left', 0);
    if (hot) A.ui.cursor = 'pointer';
    // 마우스를 잠깐 올려 둔 문서는 미리 읽어 둔다. 누르면 바로 열린다
    if (hot !== over) { over = hot; overAt = now(); } else if (hot?.[1] && now() - overAt > 170 && !busy && ahead < 40 && now() - aheadAt > 900 && !DOC.has(src, hot[1])) { ahead++; aheadAt = now(); DOC.open(src, hot[1]).catch(() => {}); }
  }
  // 오른쪽: 목표 문서와 저마다 보고 있는 문서. 구경할 때는 이름을 눌러 그 사람의 화면을 본다
  function side(c) {
    const x = 506, w = 128, mid = x + w / 2, see = watching() && q === 'go'; K.panel(c, x, 27, w, 93); K.text(c, '목표 문서', mid, 42, 9.4, C.mint, 'center', .2); const name = K.fold(c, goal, 14.5, w - 16, 2); name.forEach((s, i) => K.text(c, s, mid, 59 + i * 16, 14.5, C.amber, 'center', .22));
    const y0 = 62 + name.length * 16 - 8, many = Math.floor((116 - y0) / 10.4); if (aim?.lead && many > 0) K.fold(c, aim.lead, 7.8, w - 20, many).forEach((s, i) => K.text(c, s, x + 10, y0 + 5 + i * 10.4, 7.8, C.soft, 'left', .15));
    K.plate(c, x, 123, w, 231, 'rgba(12,16,36,.86)', 7); K.text(c, see ? '누르면 그 화면을 봐요' : '지금 보는 문서', mid, 136, 9.4, C.mint, 'center', .2); const all = board(), MOST = 8, show = all.slice(0, MOST), me = all.findIndex(r => r[0] === A.me); if (A.play && me >= MOST) show[MOST - 1] = all[me];
    show.forEach(([no, o], i) => {
      const y = 141 + i * 26.4, on = see && eye === no, hot = see && !o.ms && A.ui.spot('eye' + no, x + 3, y, w - 6, 25.4, () => { eye = no; A.sfx('move', .6); }); if (on || hot || no === A.me && A.play) K.plate(c, x + 3, y, w - 6, 25.4, on ? 'rgba(255,208,138,.26)' : 'rgba(164,218,203,.2)', 5);
      K.face(c, A, no, x + 17, y + 12.6, 22); K.text(c, K.short(nameOf(no), 7), x + 31, y + 10.6, 8.6, no === A.me && A.play ? C.mint : C.soft, 'left', .2); K.text(c, o.ms ? clock(o.ms) : o.n ? o.n + '번' : '', x + w - 7, y + 10.6, 8, o.ms ? C.amber : C.dim, 'right', .2); K.text(c, K.fold(c, o.ms ? '도착했어요!' : o.t || from, 9.4, w - 38, 1)[0], x + 31, y + 21.6, 9.4, o.ms ? C.amber : C.ivory, 'left', .2);
    });
  }
  // 출발하기 전에 목표를 크게 보여 준다
  function announce(c, V, T) {
    const cx = V.x + V.w / 2, y = 82, k = Math.ceil((go - T) / 1000), s = goal.length > 12 ? 20 : 28, name = K.fold(c, goal, s, 306, 2); K.panel(c, cx - 176, y, 352, 196); K.text(c, '이 문서를 찾아요!', cx, y + 30, 14, C.mint, 'center', .22); name.forEach((l, i) => K.text(c, l, cx, y + 64 + i * s * 1.15, s, C.amber, 'center', .24));
    const low = y + 64 + name.length * s * 1.15 - s * .25; if (aim?.lead) K.fold(c, aim.lead, 10.4, 300, 3).forEach((l, i) => K.text(c, l, cx, low + i * 15, 10.4, C.soft, 'center', .2)); if (k > 0 && k < 4) K.text(c, String(k), cx, y + 183, 28, C.ivory, 'center', .25);
  }
  function banner(c, V) {
    const wait = busy && now() - busy.at > 260 && mine.doc && !done, o = wait ? null : notes[0]; if (o && !o.at) o.at = now(); if (o && now() - o.at > 2700) { notes.shift(); return; } const s = wait ? '문서를 열고 있어요.' : o?.s; if (!s) return;
    const size = V.big ? 17 : 12.4, cx = V.x + V.w / 2, y = V.top + V.h - size * 2.9; c.font = window.PARTY_PAINT.font(size); const w = c.measureText(s).width + size * 2.4; K.plate(c, cx - w / 2, y, w, size * 2.1, 'rgba(16,22,46,.94)', size); K.text(c, s, cx, y + size * 1.4, size, wait ? C.ivory : o.color, 'center', .2);
  }
  // 끝난 뒤: 저마다 지나온 문서를 차례대로 보여 준다
  function ways(c, T) {
    K.panel(c, 12, 27, 616, 328); K.text(c, '이렇게 왔어요', 320, 53, 17, C.amber, 'center', .22); let y = 0; const top = 68, low = 346, part = board().map(([no, o]) => { const l = K.fold(c, brief(no === A.me && A.play && route.length ? route : o.w || []).join(' › ') || o.t || from, 11.4, 540, 4), at = y; y += 26 + l.length * 15.6; return { no, o, l, at }; });
    const slide = Math.max(0, y - (low - top)) * clamp((T - showAt - 2200) / Math.max(1, until - showAt - 4200), 0, 1); c.save(); c.beginPath(); c.rect(14, top - 6, 612, low - top + 6); c.clip();
    for (const { no, o, l, at } of part) { const yy = top + at - slide; if (yy > low || yy < top - 110) continue; K.face(c, A, no, 40, yy + 15, 27); K.text(c, nameOf(no), 60, yy + 13, 11.6, no === A.me && A.play ? C.mint : C.ivory, 'left', .2); K.text(c, o.ms ? clock(o.ms) + ' · ' + o.n + '번 만에 도착' : '못 찾았어요', 612, yy + 13, 10.8, o.ms ? C.amber : C.dim, 'right', .2); l.forEach((s, i) => K.text(c, s, 60, yy + 29 + i * 15.6, 11.4, o.ms ? C.ivory : C.dim, 'left', .18)); }
    c.restore(); if (A.host) A.ui.main('wk-skip', '결과 보기', 522, 34, 94, 24, () => { until = 0; }, { size: 11.6 });
  }
  // 라그가 이름을 적는 화면
  function paste(c) {
    K.panel(c, 120, 60, 400, 228); K.text(c, '출발 문서와 목표 문서의 이름을 적어 주세요', 320, 92, 13.4, C.amber, 'center', .22); ['출발', '목표'].forEach((s, i) => { const y = i ? 217 : 153; K.text(c, s, 138, y, 13, i <= ask.i ? C.mint : C.dim, 'left', .2); if (ask.doc[i]) K.text(c, K.fold(c, ask.doc[i].title, 17, 290, 1)[0], 180, y, 17, C.ivory, 'left', .2); });
    if (ask.why || ask.wait) K.text(c, ask.wait ? '찾아보고 있어요.' : ask.why, 320, 184, 11, ask.wait ? C.soft : C.red, 'center', .2); A.ui.main('wk-ok', '확인', 270, 244, 100, 30, give, { off: ask.wait });
  }
  let last0 = 16;
  if (A.host && q === 'load') search();
  return {
    get acts() { return q !== 'go' ? [] : atRag() ? ALL : ['veil']; }, get over() { return q === 'show' && A.t() > until; }, free: no => (A.host ? !!rows.get(no)?.ms : !!done),
    start() { if (A.host && q === 'set') form(); }, stop() { gone = true; A.field(null); }, release() { hold = 0; grab = null; },
    tick(T) {
      if (A.host) chief(T); else if (q === 'go' || q === 'show') report(); if (q !== 'go') return; target(); if (A.play && !done && !mine.doc && !busy && !bad) visit(from, false);
      if (T < go) { const k = Math.ceil((go - T) / 1000); if (k !== counted) { counted = k; if (k < 4) A.sfx('ready', .7); } } else if (counted >= 0) { counted = -1; A.sfx('whistle', .6); }
      const lead = first ? null : board()[0]; if (lead?.[1].ms) { first = true; if (lead[0] !== A.me || !A.play) tell(K.who(A, lead[0]) + ' 먼저 도착했어요! ' + Math.max(1, Math.ceil((end - T) / 1000)) + '초 남았어요.', C.amber); }
      if (!hint && (first || T > go + time / 2)) { hint = true; if (!done) tell('목표에 가까운 글자가 초록색이 됐어요.', C.green); } const s = Math.ceil((end - T) / 1000); if (s > 0 && s < 6 && s !== ticked && running(T)) { ticked = s; A.sfx('tick', .7); }
    },
    draw(c, T) {
      const t = now(); last0 = Math.min(80, t - last); last = t; K.back(c, 'bg_board'); const V = box = room(c);
      if (q === 'show') ways(c, T);
      else if (q === 'set' && A.host) paste(c);
      else if (q !== 'go') {
        K.panel(c, 130, 110, 380, 130); K.text(c, q === 'set' ? '라그가 출발 문서와 목표 문서의 이름을 적고 있어요' : q === 'fail' ? '문서를 불러오지 못했어요' : '문서를 고르고 있어요', 320, q === 'fail' ? 158 : 181, 13.4, q === 'fail' ? C.red : C.ivory, 'center', .22);
        if (q === 'fail') { K.text(c, A.host ? '인터넷 연결을 살펴본 다음 다시 눌러 주세요' : '라그가 다시 불러오고 있어요', 320, 180, 11, C.soft, 'center', .2); if (A.host) A.ui.main('wk-retry', '다시 불러오기', 255, 196, 130, 30, () => { search(); A.dirty(); }); }
      } else {
        if (hold && shown?.L) { shown.v = 0; shown.to += hold * last0 * .36; } const see = watching(); if (see) watch(V); shown = see ? other : toc ? index : mine; sheet(c, V, shown, T); if (!V.big) side(c); if (T < go) announce(c, V, T); else banner(c, V);
      }
      K.strip(c, A, M.DATA.GAMES.wiki.name, q === 'go' ? Math.max(0, end - Math.max(T, go)) : undefined, time);
    },
    down(x, y) { const p = shown, V = box; if (q !== 'go' || !p?.L || y < V.top || y > V.top + V.h || x < V.x || x > V.x + V.w) return; p.v = 0; p.to = p.y; grab = { p, x, y, y0: p.y, moved: false, bar: bottom(p, V) > 0 && x > V.x + V.w - (A.P.touch ? 22 : 12), last: [[now(), y]] }; if (grab.bar) this.move(x, y); },
    move(x, y) {
      const g = grab, V = box; if (!g) return; if (g.p !== shown || !g.p.L) { grab = null; return; } const max = bottom(g.p, V); if (g.bar) { const h = thumb(g.p, V); g.p.to = g.p.y = clamp((y - V.top - h / 2) / Math.max(1, V.h - h), 0, 1) * max; return; }
      if (!g.moved && Math.hypot(x - g.x, y - g.y) < (A.P.touch ? 6 : 4)) return; g.moved = true; g.p.to = g.p.y = clamp(g.y0 - (y - g.y), 0, max); g.last.push([now(), y]); if (g.last.length > 8) g.last.shift();
    },
    up() { const g = grab; grab = null; if (!g || g.bar || g.p !== shown) return; if (!g.moved) { if (running(A.t())) tap(g.x, g.y); return; } const t = now(), a = g.last.find(o => t - o[0] < 110), b = g.last[g.last.length - 1]; if (a && b[0] > a[0]) g.p.v = clamp((a[1] - b[1]) / (b[0] - a[0]), -3.2, 3.2); },
    wheel(dy) { if (q !== 'go' || !shown?.L || shown === other && !eye) return false; shown.v = 0; shown.to += dy * 1.3; return true; },
    key(code, on, again) {
      if (q === 'show') { if (!A.host || !['Enter', 'NumpadEnter', 'Space'].includes(code)) return false; if (on && !again) until = 0; return true; } if (q !== 'go') return false;
      const way = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 }[code], leap = { PageDown: .86, Space: .86, PageUp: -.86, Home: -1e6, End: 1e6 }[code], tap1 = on && !again && running(A.t());
      if (way) { hold = on ? way : hold === way ? 0 : hold; return true; } if (leap) { if (on && shown?.L) { shown.v = 0; shown.to = clamp(shown.to + leap * box.h, 0, bottom(shown, box)); } return true; }
      if (code === 'Backspace' || code === 'ArrowLeft') { if (tap1) undo(); return true; } if (code === 'KeyC') { if (tap1) contents(); return true; } return false;
    },
    // 손으로 가리킨 자리는 글 속의 자리로 바꿔서 보낸다. 가리킨 낱말이 저마다의 화면에서 같은 곳에 보인다
    toWorld: (x, y, id) => (id !== 'point' ? null : other.L && box ? toWord(other, box, x, y) : [-9, 0]),
    place(x, y, at) { const p = A.host ? mine : other; return atRag() && !(A.host ? toc : !watching()) && p.L && box && at > p.at ? toSpot(p, box, x, y) : null; },
    act(no, id) { const T = A.t(); if (id !== 'undo' || !running(T) || T - pushAt < CALM || !stack.length) return 'busy'; pushAt = T; busy = null; toc = false; undo(); tell(K.who(A, no) + ' 앞 문서로 돌려보냈어요.', C.red); A.loud('turnover', .8); return ''; },
    hear(no, [k, count, ms, tail]) {
      if (k !== 'p' || q !== 'go' && !(q === 'show' && A.t() < showAt + 1500) || !Number.isInteger(count) || count < 0 || count > 999 || !Array.isArray(tail)) return; const o = row(no); if (o.ms || count < o.n) return;
      const some = tail.slice(-4); some.forEach((s, i) => { const at = count - (some.length - 1 - i); if (at >= 0 && typeof s === 'string') o.w[at] = clean(s); }); o.n = count; o.t = o.w[count] || o.t; fresh = true; if (!(ms > 0) || o.t !== clean(goal)) return; o.ms = clamp(Math.round(ms), 1, Math.max(1, Math.round(A.t() - go + 300))); if (q === 'go') won(); else { listAt = 0; queue.push([no, brief(o.w)]); }
    },
    left(no) { if (rows.delete(no)) fresh = true; },
    fast(d) { if (d.a) meet(d.s, d.a, d.z); if (d.r) ragAt = d.r; if (d.w && rows.has(d.w[0])) rows.get(d.w[0]).w = d.w[1]; },
    state(d) {
      if (A.host) return { q, s: src, a: from, z: goal, g: go, e: Math.round(end), p: list, ...(q === 'show' ? { u: [showAt, until || showAt] } : {}) };
      if (d.q !== q && d.q === 'show') { toc = false; busy = null; } q = d.q; go = d.g; end = d.e; if (d.u) [showAt, until] = d.u; if (d.a && d.z) meet(d.s, d.a, d.z); const here = new Set();
      // 도중에 다시 들어왔으면 라그 화면이 세던 수를 이어서 센다
      for (const [no, k, t, ms] of d.p || []) { here.add(no); if (no === A.me && A.play) { const o = row(no); if (!mine.doc) { Object.assign(o, { n: k, t, ms }); n = k; done = ms; } heard = [k, ms > 0 ? done : 0]; continue; } Object.assign(row(no), { n: k, t, ms }); } for (const no of [...rows.keys()]) if (!here.has(no) && !(no === A.me && A.play)) rows.delete(no);
    },
    result() {
      const all = board(), some = all.filter(r => r[1].ms); if (!some.length) return { title: q === 'go' || q === 'show' ? '아무도 못 찾았어요' : '끝났어요', list: [] };
      return { title: M.first(A, some[0][0]), list: all.map(([no, o]) => (o.ms ? [no, clock(o.ms)] : [no, '못 찾았어요', 0])) };
    },
  };
}
M.GAMES.wiki = { art: ['rag'], make };
})();
