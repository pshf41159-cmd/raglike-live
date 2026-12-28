/* 그림 전달하기. 문장을 보고 그림을 그리고, 다음 사람은 그 그림만 보고 문장을 적는다. 이야기 하나가 사람들을 차례로 지나가고, 마지막에 처음부터 다 같이 넘겨 본다.
   이야기 b는 step째에 ring[(b + step) % 사람 수]에게 간다. 그림과 문장은 라그 화면에 모으고, 다음 사람에게만 따로 보낸다. 다 같이 볼 때는 한 장씩 앞서 보내 둔다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K, { SCENES } = M.DATA, { paper, INKS, WIDE, PW, PH } = M.paper;
const X = 12, Y = 28, DRAW = 60000, WRITE = 32000, GRACE = 2800, MOST = 1500, PART = 5600, LONG = 40, SHOW = 170000;
const tidy = s => K.short(String(s ?? '').replace(/\s+/g, ' ').trim(), LONG);
// 받은 선 묶음에서 쓸 수 있는 것만 남긴다
function sound(list) { let n = 0; const out = []; for (const o of Array.isArray(list) ? list.slice(0, 500) : []) { if (!Array.isArray(o) || !Number.isInteger(o[0]) || o[0] < -1 || o[0] >= INKS.length || !WIDE[o[1]] || typeof o[2] !== 'string' || !/^[0-9a-z]+$/.test(o[2])) continue; n += o[2].length; if (n > MOST * 4 + 1200) break; out.push([o[0], o[1], o[2]]); } return out; }

function make(A) {
  // ph 'work' 그리거나 적는 중, 'album' 다 같이 보는 중. step 몇째 차례, kind 'd' 그리기 't' 적기. 한 장은 {k, by 만든 사람(-1은 게임), t 문장 또는 s 선들}
  let ph = '', step = -1, steps = 0, kind = 'd', until = 0, ring = [], books = [], done = new Set(), parts = new Map(), ended = false, many = 0;
  let task = null, sent = -1, draft = '', field = null, fieldFor = -1, askAt = 0, color = 0, wide = 1, rub = false, pen = false; const sheet = paper(), seen = paper(), example = SCENES[Math.floor(Math.random() * SCENES.length)];
  let order = [], b = -1, g = 0, count = 0, long = 0, pace = 1, shownAt = 0, loved = new Set(), total = 0; const store = new Map(), pics = new Map(), hearts = new Map(), key = (x, y) => x + '.' + y;       // 다 같이 볼 때: order 볼 이야기, b 몇째 이야기, g 몇째 장, count 이야기의 장 수
  const kindOf = s => ((A.o.src === 'own' ? s + 1 : s) % 2 ? 't' : 'd'), here = no => !no || A.players().includes(no), active = () => ring.filter(here), inRing = () => (A.host || A.play) && ring.includes(A.me), busy = () => ph === 'work' && inRing() && sent !== step && task?.n === step;

  // ---------- 차례(라그 화면) ----------
  const bookOf = (no, s) => ((ring.indexOf(no) - s) % ring.length + ring.length) % ring.length;
  function give(no) { const from = [...books[bookOf(no, step)]].reverse().find(p => p.k !== kind), t = { n: step, k: kind, ...(from ? (from.k === 't' ? { t: from.t } : { s: from.s }) : {}) }; if (no) A.tell(no, { t }); else take(t); }
  function work(T) { step++; if (step >= steps) { album(T); return; } ph = 'work'; kind = kindOf(step); until = T + (kind === 'd' ? DRAW : WRITE); done = new Set(); parts = new Map(); for (const no of active()) give(no); A.loud('ready', .7); A.dirty(); }
  function put(no, s, page) { if (ph !== 'work' || s !== step || !ring.includes(no) || done.has(no)) return; done.add(no); parts.set(no, page); A.sfx('move', .6); A.dirty(); }
  function gather(T) {
    for (const no of ring) {
      const p = parts.get(no), page = !p ? null : Array.isArray(p) ? { k: 'd', s: sound(p.flat()) } : p, book = books[bookOf(no, step)]; if (page && page.k === kind && (page.t || page.s?.length)) book.push({ ...page, by: no });
      else if (!book.length) book.push({ k: 't', by: -1, t: SCENES[Math.floor(Math.random() * SCENES.length)] });
    }
    work(T);
  }
  function album(T) { drop(); ph = 'album'; order = books.map((_, i) => i).filter(i => books[i].length > 1); if (!order.length) { ended = true; return; } const all = order.reduce((n, i) => n + books[i].reduce((m, p) => m + time(p), 2400), 0); pace = clamp(SHOW / all, .5, 1); b = 0; g = -1; post(0, 0); turn(T); }
  const time = p => (p.k === 'd' ? 4200 : 2100 + p.t.length * 55), page = (x, y) => books[order[x]]?.[y];
  function post(x, y) { const p = page(x, y); if (p) A.say({ a: [x, y, p] }); }
  function turn(T) {
    if (page(b, g + 1)) g++; else if (order[b + 1] !== undefined) { b++; g = 0; } else { ended = true; return; }
    const p = page(b, g); count = books[order[b]].length; long = (time(p) + (g === count - 1 ? 2400 : 0)) * pace; until = T + long; shown(); if (page(b, g + 1)) post(b, g + 1); else post(b + 1, 0); A.dirty();
  }
  function shown() { shownAt = now(); A.sfx(g ? 'page' : 'reveal', .7); for (const k of [...pics.keys(), ...store.keys()]) if (parseInt(k, 10) < b) { pics.delete(k); store.delete(k); } }
  const at = (x, y) => (A.host ? page(x, y) : store.get(key(x, y)));
  function love() { const p = at(b, g), k = key(b, g); if (ph !== 'album' || !p || p.by < 0 || p.by === A.me || loved.has(k) || !(A.host || A.play)) return; loved.add(k); A.sfx('coin', .6); if (A.host) heart(0, b, g); else { total++; A.send('h', b, g); } }
  function heart(no, x, y) { const p = page(x, y), k = key(x, y); if (!p || p.by < 0 || p.by === no) return; if (!hearts.has(k)) hearts.set(k, new Set()); hearts.get(k).add(no); A.dirty(); }

  // ---------- 내가 할 일 ----------
  function take(t) { if (task?.n === t.n) return; task = t; draft = ''; sheet.set([]); pen = false; seen.set([]); if (t.s) seen.load(t.s); }
  function drop() { if (field) { field = null; fieldFor = -1; A.field(null); } }
  function submit() {
    if (!busy()) return; sent = step; pen = false; const own = kind === 'd' ? sheet.save() : tidy(field && field.text !== undefined ? field.text : draft); drop(); if (kind === 't') draft = own;
    if (A.host) { put(0, step, kind === 'd' ? { k: 'd', s: own } : { k: 't', t: own }); return; } done.add(A.me);
    if (kind === 't') { A.send('t', step, own); return; } let part = [], size = 0, n = 0; own.forEach(o => { if (part.length && size + o[2].length > PART) { A.send('d', step, n++, 0, part); part = []; size = 0; } part.push(o); size += o[2].length + 8; }); A.send('d', step, n, 1, part);
  }
  const drawing = () => busy() && kind === 'd', undo = () => { if (drawing() && sheet.strokes.length) sheet.cut(sheet.strokes.length - 1); }, clear = () => { if (drawing()) sheet.cut(0); };
  return {
    free: () => false, stop: drop, get over() { return ended; },
    start() { if (!A.host) return; ring = [0, ...A.players()].sort(() => Math.random() - .5); steps = Math.min(A.o.n, ring.length); const all = SCENES.slice().sort(() => Math.random() - .5); books = ring.map((_, i) => (A.o.src === 'own' ? [] : [{ k: 't', by: -1, t: all[i % all.length] }])); work(A.t()); },
    tick(T) {
      if (ph === 'work' && inRing()) {
        if (task?.n !== step) { if (!A.host && now() - askAt > 1300) { askAt = now(); A.send('q'); } } else if (sent !== step && T > until) submit();
        if (busy() && kind === 't' && fieldFor !== step) { fieldFor = step; field = A.field({ x: X, y: 324, w: PW, h: 30, hint: step || A.o.src !== 'own' ? '그림을 보고 문장을 적으세요' : '첫 문장을 적으세요', max: LONG, size: 15, keep: true, live: s => { draft = s; } }, () => { if (tidy(draft = field.text)) submit(); }); }
      }
      if (ph === 'album' && !A.host) { for (let y = 0; y <= g; y++) if (!store.has(key(b, y)) && now() - shownAt > 500 && now() - askAt > 800) { askAt = now(); A.send('p', b, y); } }
      if (!A.host || ended || !ph) return; if (ph === 'work') { const all = active(); if (all.length < 2) { ended = true; return; } if (all.every(no => done.has(no)) || T > until + GRACE) gather(T); } else if (T > until) turn(T);
    },
    down(x, y) { x -= X; y -= Y; if (!drawing() || x < 0 || y < 0 || x > PW || y > PH) return; if (sheet.size > MOST || sheet.strokes.length > 480) { A.sfx('wrong', .5); return; } pen = true; sheet.begin(rub ? -1 : color, wide, x, y); },
    move(x, y) { if (!pen || !drawing()) return; x = clamp(x - X, 0, PW); y = clamp(y - Y, 0, PH); const p = sheet.strokes[sheet.strokes.length - 1]?.p; if (p && sheet.size <= MOST && Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) >= 2.4) sheet.add(x, y); }, up() { pen = false; }, release() { pen = false; },
    key(code, on, again) { if (!on || again) return false; if (drawing() && code === 'KeyZ') { undo(); return true; } if (A.host && ph === 'album' && ['Space', 'ArrowRight', 'Enter'].includes(code) && now() - shownAt > 350) { turn(A.t()); return true; } return false; },
    hear(no, [k, a, x, last, list]) {
      if (k === 'q' && ph === 'work' && ring.includes(no)) give(no); if (k === 'p' && ph === 'album' && page(a, x)) A.tell(no, { a: [a, x, page(a, x)] }); if (k === 'h' && ph === 'album') heart(no, a, x);
      if (k === 't' && kind === 't' && typeof x === 'string') put(no, a, { k: 't', t: tidy(x) });
      if (k === 'd' && kind === 'd' && ph === 'work' && a === step && ring.includes(no) && !done.has(no) && Number.isInteger(x) && x >= 0 && x < 6) { const p = parts.get(no) || []; p[x] = sound(list); parts.set(no, p); if (last) p.end = x; if (p.end !== undefined && Array.from({ length: p.end + 1 }, (_, i) => p[i]).every(Boolean)) { done.add(no); A.sfx('move', .6); A.dirty(); } }
    },
    state: () => (ph === 'album' ? { p: ph, b, g, c: count, m: order.length, u: Math.round(until), h: hearts.get(key(b, g))?.size || 0 } : { p: ph, n: step, e: steps, k: kind, u: Math.round(until), d: [...done], r: ring }),
    ...(A.host ? {} : { state(d) {
      until = d.u; if (d.p === 'album') { const moved = ph !== 'album' || d.b !== b || d.g !== g; if (ph !== 'album') drop(); ph = d.p; b = d.b; g = d.g; count = d.c; many = d.m; total = Math.max(d.h || 0, loved.has(key(b, g)) ? 1 : 0); if (moved) shown(); return; }
      if (d.n !== step) { pen = false; drop(); } ph = d.p; step = d.n; steps = d.e; kind = d.k; done = new Set(d.d || []); if (sent === step) done.add(A.me); ring = d.r || [];
    } }),
    fast(d) { if (d.a) keep(d.a); }, told(d) { if (d.t && Number.isInteger(d.t.n)) take({ n: d.t.n, k: d.t.k, t: d.t.t && String(d.t.t), s: d.t.s && sound(d.t.s) }); if (d.a) keep(d.a); },
    draw(c, T) { K.back(c, 'bg_board'); if (ph === 'album') look(c); else if (ph) desk(c, T); else K.strip(c, A, '그림 전달하기'); },
    result() {
      const n = new Map([0, ...A.players()].map(no => [no, 0])); for (const [k, who] of hearts) { const [x, y] = k.split('.').map(Number), p = page(x, y); if (p && n.has(p.by)) n.set(p.by, n.get(p.by) + who.size); }
      const rows = [...n].sort((a, z) => z[1] - a[1]), best = rows[0]?.[1] || 0; return { title: best ? M.first(A, rows[0][0]) : '끝까지 잘 전달했어요', list: rows.map(([no, v]) => [no, '하트 ' + v + '개']) };
    },
  };
  function keep([x, y, p]) { if (p && (p.k === 't' || p.k === 'd') && x >= b) store.set(key(x, y), { k: p.k, by: +p.by, t: String(p.t ?? ''), s: p.k === 'd' ? sound(p.s) : null }); }

  // ---------- 그리고 적는 화면 ----------
  function desk(c, T) {
    const mine = inRing(), work = busy(), name = '그림 전달하기 ' + (step + 1) + ' / ' + steps; K.strip(c, A, name, until - T, kind === 'd' ? DRAW : WRITE); K.plate(c, X - 3, Y - 3, PW + 6, PH + 6, '#3a4778', 6);
    const middle = (a, s) => { K.plate(c, X, Y, PW, PH, '#1c2550', 4); K.text(c, a, X + PW / 2, Y + 138, 20, C.amber, 'center', .2); if (s) K.fold(c, s, 13, PW - 60, 3).forEach((q, i) => K.text(c, q, X + PW / 2, Y + 172 + i * 20, 13, C.ivory, 'center', .2)); };
    if (!mine) middle(kind === 'd' ? '모두 그림을 그리고 있어요' : '모두 문장을 적고 있어요', '다 끝나면 처음부터 같이 봐요'); else if (task?.n !== step) middle('다음 장을 받는 중'); else if (kind === 'd') c.drawImage(sheet.pic, X, Y, PW, PH); else if (task.s) c.drawImage(seen.pic, X, Y, PW, PH); else middle(step ? '앞 그림이 없어요' : '첫 문장을 적어 주세요', step ? '떠오르는 문장을 적어 주세요' : '예: ' + example);
    if (sent === step && mine) { K.plate(c, X + 90, Y + PH - 46, PW - 180, 34, 'rgba(12,16,36,.9)', 17); K.text(c, '다 했어요. 다른 사람을 기다려요', X + PW / 2, Y + PH - 24, 13, C.mint, 'center', .2); if (kind === 't') { K.plate(c, X, 324, PW, 30, 'rgba(12,16,36,.86)', 15); K.text(c, draft || '적지 못했어요', X + PW / 2, 343.5, 13, C.ivory, 'center', .2); } }
    // 오른쪽: 할 일과 다 한 사람
    K.plate(c, 440, 27, 192, 128, 'rgba(12,16,36,.86)', 8); if (mine && task?.n === step) { K.text(c, kind === 'd' ? '이 문장을 그려 주세요' : step || A.o.src !== 'own' ? '무슨 그림일까요?' : '첫 문장', 536, 46, 11, C.mint, 'center', .2); const s = kind === 'd' ? task.t || '자유롭게 그려 주세요' : step || A.o.src !== 'own' ? '아래 칸에 문장으로 적어 주세요' : '그림으로 그릴 만한 문장이 좋아요', size = kind === 'd' ? 16.5 : 13; K.fold(c, s, size, 174, 4).forEach((q, i, all) => K.text(c, q, 536, 90 - (all.length - 1) * size * .66 + i * size * 1.32, size, kind === 'd' ? C.amber : C.ivory, 'center', .2)); }
    if (work) A.ui.main('done', '다 했어요', 456, 122, 160, 27, () => { if (kind === 't' && !tidy(field ? field.text : draft)) { A.sfx('wrong', .5); return; } if (kind === 'd' && !sheet.strokes.length) { A.sfx('wrong', .5); return; } submit(); A.sfx('move'); }, { size: 13 }); else if (!mine) K.text(c, '이번 판은 구경해요', 536, 94, 13, C.soft, 'center', .2);
    const all = active(), cols = all.length > 20 ? 8 : 6, w = 180 / cols; K.plate(c, 440, 161, 192, 193, 'rgba(12,16,36,.78)', 8); K.text(c, '다 한 사람 ' + all.filter(no => done.has(no)).length + ' / ' + all.length, 536, 178, 11, C.amber, 'center', .2);
    all.forEach((no, i) => { const x = 446 + (i % cols + .5) * w, y = 200 + Math.floor(i / cols) * (w + 5), ok = done.has(no); if (y > 346) return; c.save(); if (!ok) c.globalAlpha *= .38; K.face(c, A, no, x, y, w * .86); c.restore(); if (ok) { c.strokeStyle = C.mint; c.lineWidth = 1.6; c.beginPath(); c.roundRect(x - w / 2 + 1, y - w / 2 + 1, w - 2, w - 2, 7); c.stroke(); } });
    if (drawing()) { tools(c); if (A.P.x > X && A.P.x < X + PW && A.P.y > Y && A.P.y < Y + PH) A.ui.cursor = 'crosshair'; }
  }
  function tools(c) {
    INKS.forEach((v, i) => { const x = X + 2 + i * 20, on = !rub && color === i, over = A.ui.spot('ink' + i, x, 323, 19, 30, () => { color = i; rub = false; }); K.plate(c, x + 1, on ? 324 : 328, 17, on ? 28 : 21, v, 5); if (on || over) { c.strokeStyle = on ? C.mint : C.ivory; c.lineWidth = 2; c.beginPath(); c.roundRect(x + 1, on ? 324 : 328, 17, on ? 28 : 21, 5); c.stroke(); } });
    [['pen', () => { rub = false; }, !rub], ['rub', () => { rub = true; }, rub], ['w0', () => { wide = 0; }, wide === 0], ['w1', () => { wide = 1; }, wide === 1], ['w2', () => { wide = 2; }, wide === 2], ['undo', undo, false], ['clear', clear, false]].forEach(([id, run, on], i) => {
      const x = X + 210 + i * 30, over = A.ui.spot('tool' + id, x, 323, 28, 30, () => { run(); A.sfx('move', .6); }); K.plate(c, x, 323, 28, 30, on ? '#3b4f8c' : over ? '#2c3a6b' : 'rgba(16,22,46,.88)', 6); if (on) { c.strokeStyle = C.mint; c.lineWidth = 1.6; c.beginPath(); c.roundRect(x + 1, 324, 26, 28, 5); c.stroke(); } K.cell(c, 'tools', i, x + 2, 326, 24, 24);
    });
  }

  // ---------- 다 같이 보는 화면 ----------
  function picture(x, y) { const k = key(x, y), p = at(x, y); if (!p?.s) return null; let o = pics.get(k); if (!o) { o = paper(); o.load(p.s); pics.set(k, o); } return o.pic; }
  function look(c) {
    const t = now(), n = A.host ? order.length : many, p = at(b, g), age = t - shownAt, u = clamp(age / 200, 0, 1), dx = (1 - u) * (1 - u) * 46, mine = p && p.by === A.me && (A.host || A.play), h = A.host ? hearts.get(key(b, g))?.size || 0 : total;
    K.strip(c, A, '그림 전달하기', undefined, 0, { mid: (b + 1) + ' / ' + n + '번째 이야기' }); K.plate(c, X - 3, Y - 3, PW + 6, PH + 6, '#3a4778', 6);
    c.save(); c.beginPath(); c.rect(X, Y, PW, PH); c.clip(); c.globalAlpha *= .3 + .7 * u; const pic = p && picture(b, g);
    if (pic) c.drawImage(pic, X + dx, Y, PW, PH); else { K.plate(c, X, Y, PW, PH, '#fffdf6', 4); if (p) K.fold(c, p.t, 27, PW - 50, 4).forEach((s, i, all) => K.text(c, s, X + PW / 2 + dx, Y + PH / 2 + 10 - (all.length - 1) * 19 + i * 38, 27, '#23262f', 'center', 0)); else K.text(c, '불러오는 중', X + PW / 2, Y + PH / 2, 14, '#8b909c', 'center', 0); } c.restore();
    // 만든 사람과 하트
    K.plate(c, X, 324, PW, 31, 'rgba(12,16,36,.88)', 10); if (p) { if (p.by >= 0) K.face(c, A, p.by, X + 20, 339, 24); K.text(c, p.by < 0 ? '처음 문장' : K.who(A, p.by) + (p.k === 'd' ? ' 그렸어요' : ' 적었어요'), X + (p.by < 0 ? 14 : 38), 344, 12.6, C.ivory, 'left', .2); }
    if (p && p.by >= 0) { const on = loved.has(key(b, g)), can = (A.host || A.play) && !mine && !on; A.ui.button('love', '     ' + (h ? h : can ? '좋아요' : '0'), X + PW - 104, 326, 100, 27, love, { size: 12, off: !can && !on, on }); K.put(c, 'stone', 2, X + PW - 82, 339.5, 64, 64, .56); }
    // 지나온 장들
    const from = Math.max(0, g - 6), H = 40; for (let y = from; y <= g; y++) {
      const q = at(b, y), yy = 28 + (y - from) * H, on = y === g; K.plate(c, 440, yy, 192, H - 3, on ? 'rgba(58,79,140,.95)' : 'rgba(12,16,36,.84)', 6); if (!q) continue; const pic = picture(b, y);
      if (pic) { c.drawImage(pic, 444, yy + 2, 48, 33); K.text(c, q.by < 0 ? '' : A.name(q.by), 500, yy + 23, 10.6, on ? C.amber : C.soft, 'left', .2); } else K.fold(c, q.t, 10.4, 178, 2).forEach((s, i, all) => K.text(c, s, 448, yy + (all.length > 1 ? 16 : 22.5) + i * 13.5, 10.4, on ? C.amber : C.ivory, 'left', .2));
    }
    if (A.host) A.ui.button('next', g < count - 1 ? '다음 장' : b < n - 1 ? '다음 이야기' : '끝내기', 520, 325, 112, 29, () => { if (now() - shownAt > 350) turn(A.t()); }, { size: 12 });
  }
}
M.GAMES.relay = { art: ['tools', 'stone', 'rag'], make };
})();
