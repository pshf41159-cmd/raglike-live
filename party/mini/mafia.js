/* 마피아. 추랑이들이 역할을 하나씩 받는다. 밤마다 마피아가 한 명을 잡고, 낮에는 다 같이 이야기한 뒤 투표로 한 명을 내보낸다. 라그는 사회자로 함께 이야기하고 투표한다.
   역할은 한 사람씩 따로 알린다. 라그가 방송하는 화면에는 끝날 때까지 누가 무슨 역할인지 나오지 않는다. 밤에는 역할이 없는 시민도 의심 가는 사람을 고르므로 누가 무엇을 하는지 티가 나지 않는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const LONG = { deal: 8500, night: 20000, dawn: 7000, vote: 16000, open: 7500, show: 11000 }, LEAST = 4, TOP = 66, LOW = 306, TURN = 1900, any = n => Math.floor(Math.random() * n);
// 이름, 그림 번호, 할 일, 밤에 고를 때의 글
const ROLE = { c: ['시민', 0, '이야기를 나누고 투표로 마피아를 찾으세요', '가장 의심스러운 사람을 고르세요'], m: ['마피아', 1, '들키지 말고 밤마다 한 명씩 잡으세요', '오늘 밤 잡을 사람을 고르세요'], d: ['의사', 2, '밤마다 한 사람을 골라 지켜 주세요', '오늘 밤 지켜 줄 사람을 고르세요'], p: ['경찰', 3, '밤마다 한 사람이 마피아인지 알아보세요', '마피아인지 알아볼 사람을 고르세요'] };

function make(A) {
  // roles {번호: 역할}(라그 화면에만), alive 남은 사람, acts 밤에 고른 것, votes 투표, day 며칠째, note 알릴 말, seen 끝에서 모두에게 밝히는 역할
  let i = -1, ph = '', until = 0, day = 0, roles = new Map(), alive = [], acts = new Map(), votes = new Map(), voted = new Set(), picked = -1, wasBad = false, lost = -1, doubt = [], note = '', won = '', ended = false, seenAt = 0, pick = -1, askAt = 0, all = []; const score = new Map();
  let mine = null, known = new Map(), pals = new Map(), book = null, logs = [];                         // 시청자: mine {i, r 역할, m 마피아 동료}, known 경찰이 알아낸 것, pals 동료 마피아가 고른 사람, book 탈락한 뒤에 보이는 모두의 역할, logs 몰래 나누는 말
  const talkTime = A.o.talk * 1000, long = p => (p === 'day' ? talkTime : LONG[p]), plays = () => A.play && !A.host && all.includes(A.me), living = no => alive.includes(no), bad = no => roles.get(no) === 'm', role = () => (mine?.i === i ? mine.r : ''), here = no => A.players().includes(no), open = T => ph !== 'open' || T > until - LONG.open + TURN;

  // ---------- 라그 화면이 정하는 것 ----------
  function go(p, T) { ph = p; until = T + long(p); seenAt = now(); pick = -1; A.dirty(); }
  const deal = no => { const r = roles.get(no); if (r) A.tell(no, { r, i, m: r === 'm' ? all.filter(bad) : [], b: living(no) ? 0 : [...roles] }); }, bury = no => { alive = alive.filter(q => q !== no); A.tell(no, { i, b: [...roles] }); };
  function next(T) {
    all = A.players().slice(); if (all.length < LEAST || i + 1 >= A.o.n) { ended = true; return; } i++; day = 0; alive = all.slice(); won = note = ''; lost = picked = -1; doubt = []; roles = new Map(); const n = all.length, line = all.slice().sort(() => Math.random() - .5), many = n < 7 ? 1 : n < 12 ? 2 : n < 18 ? 3 : 4;
    line.forEach((no, k) => roles.set(no, k < many ? 'm' : k === many ? 'p' : k === many + 1 && n > 4 ? 'd' : 'c')); for (const no of all) deal(no); A.loud('ready', .7); go('deal', T);
  }
  const judge = () => { const m = alive.filter(bad).length; return !m ? 'c' : m >= alive.length - m ? 'm' : ''; };
  function finish(w, T) { won = w; for (const no of [0, ...all.filter(here)]) { const good = no && roles.get(no) === 'm' ? w === 'm' : w === 'c'; score.set(no, (score.get(no) || 0) + (good ? (w === 'm' ? 4 : 3) : 1)); } A.loud(w === 'c' ? 'fanfare' : 'gong', .9); go('show', T); }
  function night(T) { day++; acts = new Map(); A.loud('night', .8); go('night', T); }
  // 표가 가장 많은 사람들
  const most = list => { const n = new Map(); for (const v of list) n.set(v, (n.get(v) || 0) + 1); const top = Math.max(0, ...n.values()); return [[...n].filter(o => o[1] === top).map(o => o[0]), top]; };
  function dawn(T) {
    const by = r => [...acts].filter(([no]) => (no ? living(no) && (roles.get(no) === r || day < 2 && r === 'c' && bad(no)) : r === 'c')).map(o => o[1]), [aim] = most(by('m')), save = by('d')[0], [who, n] = most(by('c')); lost = -1; doubt = n ? [who[any(who.length)], n] : [];
    if (day < 2) note = '첫날 밤이 지나갔어요'; else if (!aim.length) note = '지난밤에는 아무도 잡히지 않았어요'; else { const no = aim[any(aim.length)]; if (no === save) note = '의사가 지켜 줘서 아무도 잡히지 않았어요'; else { lost = no; bury(no); note = A.name(no) + ' 님이 마피아에게 잡혔어요'; } } A.loud(lost < 0 ? 'dawn' : 'reveal', .8); go('dawn', T);
  }
  function count(T) {
    const [top, n] = most(votes.values()); picked = -1; note = ''; wasBad = false; if (!n) note = '아무도 투표하지 않았어요'; else if (top.length === 1) picked = top[0]; else if (top.includes(votes.get(0))) { picked = votes.get(0); note = '표가 같아서 라그가 고른 사람으로 정했어요'; } else note = '표가 갈려서 아무도 나가지 않아요';
    if (picked >= 0) { wasBad = bad(picked); bury(picked); } A.loud('drums', .8); go('open', T);
  }
  function after(T) { const w = judge(); if (w) finish(w, T); else if (ph === 'open') night(T); else { lost = -1; votes = new Map(); go('day', T); } }
  const canPick = no => (ph === 'night' ? living(no) && (A.host ? no > 0 : plays() && living(A.me) && role() && !(role() === 'p' && known.has(no)) && (no !== A.me || role() === 'd') && !(role() === 'm' && mine.m.includes(no)) && !(role() === 'p' && pick >= 0)) : ph === 'vote' && living(no) && (A.host || plays() && living(A.me) && no !== A.me));
  function choose(no) { if (!canPick(no) || pick === no) return; pick = no; A.sfx('move'); if (A.host) { if (ph === 'vote') { votes.set(0, no); voted.add(0); } else acts.set(0, no); A.dirty(); } else { voted.add(A.me); A.send(ph === 'vote' ? 'v' : 'a', i, day, no); } }
  function skip() { const T = A.t(); if (!A.host || now() - seenAt < 800) return; A.sfx('move'); if (ph === 'day') { votes = new Map(); voted = new Set(); go('vote', T); } else if (ph === 'show') next(T); }

  return {
    free: () => false, get over() { return ended; }, start() { if (A.host) next(A.t()); },
    // 밤에는 마피아끼리만, 탈락한 사람은 탈락한 사람끼리만 이야기한다
    chat(no, text) {
      if (!roles.has(no) || !ph || ph === 'show' || ph === 'deal') return false; const s = K.short(text, 60); if (!living(no)) { for (const q of all) if (!living(q)) A.tell(q, { c: [no, s] }); return true; }
      if (ph !== 'night') return false; if (bad(no)) { for (const q of alive) if (bad(q)) A.tell(q, { c: [no, s] }); } else A.tell(no, { e: 1 }); return true;
    },
    tick(T) {
      if (!A.host) { if (plays() && ph && ph !== 'show' && mine?.i !== i && now() - askAt > 1300) { askAt = now(); A.send('q'); } return; } if (ended || !ph) return; if (all.filter(here).length < LEAST - 1 && ph !== 'show') { ended = true; return; }
      if (ph === 'night' && alive.every(no => acts.has(no))) until = Math.min(until, T + 1200); if (ph === 'vote' && [0, ...alive].every(no => voted.has(no))) until = Math.min(until, T + 900); if (T < until) return;
      if (ph === 'deal') night(T); else if (ph === 'night') { if (T > until + 400) dawn(T); } else if (ph === 'day') { votes = new Map(); voted = new Set(); A.loud('turn', .8); go('vote', T); } else if (ph === 'vote') { if (T > until + 400) count(T); } else if (ph === 'show') next(T); else after(T);
    },
    hear(no, [k, a, b, v]) {
      if (k === 'q' && ph) { deal(no); return; } if (a !== i || b !== day || !living(no) || !living(v)) return;
      if (k === 'v' && ph === 'vote' && v !== no) { votes.set(no, v); voted.add(no); A.dirty(); }
      if (k === 'a' && ph === 'night') { const r = roles.get(no); if (r === 'm' && bad(v) || r !== 'd' && v === no || r === 'p' && acts.has(no)) return; const fresh = !acts.has(no); acts.set(no, v); if (r === 'p') A.tell(no, { x: [v, bad(v) ? 1 : 0] }); if (r === 'm' && day > 1) for (const q of alive) if (bad(q)) A.tell(q, { k: [no, v] }); if (fresh) A.dirty(); }
    },
    left(no) { score.delete(no); acts.delete(no); votes.delete(no); voted.delete(no); for (const m of [acts, votes]) for (const [a, v] of [...m]) if (v === no) { m.delete(a); voted.delete(a); } if (pick === no) pick = -1; if (!living(no)) return; alive = alive.filter(q => q !== no); if (ph && ph !== 'show' && ph !== 'open') { const w = judge(); if (w) finish(w, A.t()); else A.dirty(); } },
    state: () => ({ i, p: ph, u: Math.round(until), d: day, w: all, a: alive, n: ph === 'night' ? acts.size : 0, q: ph === 'vote' ? [...voted] : [], v: ph === 'open' ? [...votes] : [], c: picked, b: wasBad ? 1 : 0, k: lost, o: doubt, z: note, h: won, r: ph === 'show' ? [...roles] : [], s: [...score] }),
    ...(A.host ? {} : { state(d) {
      if (d.i !== i) { known = new Map(); book = null; logs = []; } if (d.p !== ph || d.d !== day) { seenAt = now(); pick = -1; pals = new Map(); if (d.p !== 'night' && !book) logs = []; } i = d.i; ph = d.p; until = d.u; day = d.d; all = d.w || []; alive = d.a || []; acts = new Map(Array.from({ length: d.n || 0 }, (_, k) => [-k - 1, 0])); voted = new Set(d.q); if (pick >= 0) voted.add(A.me); votes = new Map(d.v); picked = d.c; wasBad = !!d.b; lost = d.k; doubt = d.o || []; note = d.z || ''; won = d.h || ''; if (ph === 'show') book = new Map(d.r); score.clear(); for (const [no, n] of d.s || []) score.set(no, n);
    } }),
    told(d) { if (d.r) { mine = { i: d.i, r: d.r, m: d.m || [] }; } if (d.b) book = new Map(d.b); if (d.x) { known.set(d.x[0], !!d.x[1]); A.sfx(d.x[1] ? 'reveal' : 'correct', .7); } if (d.k) pals.set(d.k[0], d.k[1]); if (d.c) { logs.push(d.c); if (logs.length > 4) logs.shift(); A.sfx('move', .4); } if (d.e) { A.tip('밤에는 마피아끼리만 이야기할 수 있어요.'); A.sfx('wrong', .4); } },
    draw(c, T) {
      const t = now(), dark = ph === 'night' ? clamp((t - seenAt) / 700, 0, 1) : ph === 'dawn' ? clamp(1 - (t - seenAt) / 1200, 0, 1) : 0; K.back(c, 'bg_yard'); if (dark) { c.fillStyle = 'rgba(20,26,76,' + dark * .62 + ')'; c.fillRect(0, 0, 640, 360); } if (!ph) { K.strip(c, A, '마피아'); return; }
      const NAME = { deal: '역할을 확인하세요', dawn: '아침', open: '투표 결과', show: '결과' }, MID = { night: '밤', day: '낮', vote: '투표' }; K.strip(c, A, '마피아 ' + (i + 1) + ' / ' + A.o.n, NAME[ph] ? undefined : until - T, long(ph), { mid: NAME[ph] });
      if (ph === 'show') { result(c, t); return; } const me = plays() ? role() : '', gone = plays() && !living(A.me);
      K.plate(c, 90, 28, 460, 32, 'rgba(12,16,36,.86)', 12); K.text(c, ph === 'deal' ? '추랑이 ' + all.length + '명' : day + '일째 ' + (MID[ph] || (ph === 'dawn' ? '아침' : '낮')), 106, 49.5, 14, C.ivory, 'left', .2); K.text(c, '남은 사람 ' + alive.length + '명', 320, 49, 11.4, C.soft, 'center', .2); K.text(c, A.host ? '라그는 사회자예요' : gone ? '탈락해서 지켜보고 있어요' : me ? '나는 ' + ROLE[me][0] : '구경하고 있어요', 534, 49.5, me && !gone ? 15 : 11.4, me === 'm' && !gone ? C.red : C.mint, 'right', .22);
      // 사람마다 한 칸
      const n = all.length, cols = n <= 4 ? n : n <= 10 ? Math.ceil(n / 2) : n <= 18 ? 6 : 8, rows = Math.ceil(n / cols), h = Math.min(112, (LOW - TOP) / rows), w = Math.min(120, 624 / cols), left = 320 - w * cols / 2, top = TOP + (LOW - TOP - h * rows) / 2, from = new Map(), clear = open(T); for (const [a, v] of votes) from.set(v, [...(from.get(v) || []), a]);
      all.forEach((no, j) => {
        const x = left + j % cols * w + 3, y = top + Math.floor(j / cols) * h + 2, ww = w - 6, hh = h - 4, own = no === A.me && plays(), here2 = living(no) || ph === 'open' && no === picked || ph === 'dawn' && no === lost && t - seenAt < 1500, can = canPick(no), hot = can && A.ui.spot('who' + no, x, y, ww, hh, () => choose(no)), on = pick === no && (ph === 'night' || ph === 'vote'), k = Math.min(1.15, (hh - 22) / 56), cx = x + ww / 2, tell = book?.get(no) || (mine?.i === i && me === 'm' && mine.m.includes(no) ? 'm' : known.has(no) ? (known.get(no) ? 'm' : 'x') : '');
        K.plate(c, x, y, ww, hh, on ? 'rgba(58,96,110,.95)' : hot ? 'rgba(44,58,107,.95)' : here2 ? 'rgba(12,16,36,.8)' : 'rgba(12,16,36,.45)', 9); if (on || ph === 'open' && no === picked) { c.strokeStyle = on ? C.mint : C.amber; c.lineWidth = 2; c.beginPath(); c.roundRect(x + 1, y + 1, ww - 2, hh - 2, 8); c.stroke(); }
        const cell = !here2 ? 31 : ph === 'open' && no === picked && clear ? 39 : ph === 'night' && !own ? 14 + Math.floor(t / 900 + j) % 2 : own && ph === 'night' ? 24 + Math.floor(t / 420) % 2 : Math.floor(t / 280 + j) % 4; K.person(c, A.look(no), cx, y + hh - 17, cell, k, { alpha: here2 ? 1 : .45 }); K.text(c, own ? '나' : A.name(no), cx, y + hh - 5, hh > 60 ? 10 : 8.6, own ? C.mint : here2 ? C.ivory : C.dim, 'center', .24);
        if (tell) { const s = tell === 'x' ? '마피아 아님' : ROLE[tell][0]; K.plate(c, x + 4, y + 4, s.length * 9 + 8, 14, tell === 'm' ? '#a2384a' : '#33406b', 7); K.text(c, s, x + 8 + s.length * 4.5, y + 14.4, 8.6, C.ivory, 'center', 0); } if (ph === 'vote' && voted.has(no)) K.text(c, '투표함', x + ww - 6, y + 13, 8.4, C.mint, 'right', .2);
        if (ph === 'open' && from.has(no)) { const list = from.get(no); list.slice(0, 5).forEach((a, q) => K.face(c, A, a, x + ww - 11 - q * 13, y + 11, 14)); K.text(c, list.length + '표', x + ww - 7, y + 29, 10, C.amber, 'right', .24); } if (me === 'm' && ph === 'night') { const by = [...pals].filter(o => o[1] === no && o[0] !== A.me); by.slice(0, 4).forEach(([a], q) => K.face(c, A, a, x + ww - 11 - q * 13, y + 11, 14)); }
        if (living(no) && (ph === 'day' || ph === 'vote')) K.says(c, A, no, cx, y + 6);
      });
      K.rag(c, ph === 'open' ? 10 : ph === 'night' ? 11 : 4, 34, 358, .19); const low = (s, color = C.ivory) => { K.plate(c, 130, 316, 380, 30, 'rgba(12,16,36,.86)', 15); K.text(c, s, 320, 336, 13, color, 'center', .2); };
      if (ph === 'deal') {
        K.panel(c, 150, 96, 340, 176); if (me) { K.put(c, 'roles', ROLE[me][1], 226, 252, 96, 178, .74); K.text(c, '나의 역할', 290, 134, 12, C.soft, 'left', .2); K.text(c, ROLE[me][0], 290, 172, 31, me === 'm' ? C.red : C.amber, 'left', .2); K.fold(c, me === 'm' && mine.m.length > 1 ? '동료: ' + mine.m.filter(q => q !== A.me).map(A.name).join(', ') : ROLE[me][2], 12, 176, 3).forEach((s, q) => K.text(c, s, 290, 198 + q * 18, 12, C.ivory, 'left', .2)); }
        else { K.text(c, plays() ? '역할을 받는 중' : '역할을 나누어 주었어요', 320, 150, 18, C.amber, 'center', .2); const m = all.length < 7 ? 1 : all.length < 12 ? 2 : all.length < 18 ? 3 : 4; K.text(c, '마피아 ' + m + '명, 경찰 1명' + (all.length > 4 ? ', 의사 1명' : ''), 320, 186, 14, C.ivory, 'center', .2); K.text(c, '나머지는 모두 시민이에요', 320, 212, 12, C.soft, 'center', .2); }
      } else if (ph === 'night') { if (gone || !me && !A.host) low('밤이에요. 고른 사람 ' + acts.size + '명'); else if (me === 'p' && known.has(pick)) low(A.name(pick) + (known.get(pick) ? ' 님은 마피아예요!' : ' 님은 마피아가 아니에요'), known.get(pick) ? C.red : C.mint); else low((me === 'm' && day < 2 ? '첫날 밤에는 잡지 않아요. 의심할 사람을 고르세요' : A.host ? ROLE.c[3] : ROLE[me][3]) + (pick >= 0 ? ' · 골랐어요' : ''), pick >= 0 ? C.mint : C.amber); }
      else if (ph === 'dawn') { K.panel(c, 130, 116, 380, doubt.length ? 124 : 92); K.text(c, day + '일째 아침', 320, 144, 12, C.soft, 'center', .2); K.fold(c, note, 18, 350, 2).forEach((s, q) => K.text(c, s, 320, 176 + q * 23, 18, lost >= 0 ? C.red : C.mint, 'center', .2)); if (doubt.length) K.text(c, '밤사이 가장 의심받은 사람: ' + A.name(doubt[0]) + ' 님 · ' + doubt[1] + '표', 320, 221, 12, C.amber, 'center', .2); }
      else if (ph === 'day') { low(gone ? '탈락한 사람끼리 채팅할 수 있어요' : '이야기를 나누며 마피아를 찾으세요', C.amber); if (A.host) A.ui.button('skip', '바로 투표하기', 530, 318, 100, 28, skip); else if (plays()) A.ui.button('say', '채팅', 530, 318, 80, 28, () => A.chat(), { size: 12 }); }
      else if (ph === 'vote') low(gone || !A.host && !me ? '마피아를 투표로 찾고 있어요' : pick >= 0 ? '투표했어요. 시간 안에 바꿀 수 있어요' : '마피아 같은 사람을 누르세요', pick >= 0 ? C.mint : C.amber);
      else if (ph === 'open') { const s = picked < 0 ? note : clear ? A.name(picked) + (wasBad ? ' 님은 마피아였어요!' : ' 님은 마피아가 아니었어요') : '가장 많은 표를 받은 사람은 ' + A.name(picked) + ' 님'; low(s, clear && wasBad ? C.mint : C.amber); }
      if (logs.length && (me === 'm' && ph === 'night' || gone)) logs.forEach(([no, s], q) => { const y = 300 - (logs.length - 1 - q) * 15; K.plate(c, 8, y - 10, 232, 14, 'rgba(12,16,36,.86)', 6); K.text(c, K.fold(c, (no === A.me ? '나' : A.name(no)) + ': ' + s, 9, 220, 1)[0], 14, y, 9, C.amber, 'left', .2); });
    },
    result() { const rows = [...new Set([0, ...A.players()])].map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]); return { title: A.o.n > 1 ? M.first(A, rows[0][0]) : won === 'm' ? '마피아가 이겼어요' : won ? '시민이 이겼어요' : '끝났어요', list: rows.map(([no, n]) => [no, n + '점', ...(A.o.n > 1 ? [] : [n])]) }; },
  };
  function result(c, t) {
    const list = [...(A.host ? roles : book || new Map())], bads = list.filter(o => o[1] === 'm').map(o => o[0]); K.panel(c, 12, 34, 410, 254); K.text(c, won === 'm' ? '마피아가 이겼어요!' : '시민이 이겼어요!', 217, 68, 22, won === 'm' ? C.red : C.mint, 'center', .22); K.text(c, '마피아는', 217, 90, 11.4, C.soft, 'center', .2);
    const gap = Math.min(96, 380 / Math.max(1, bads.length)); bads.forEach((no, k) => { const x = 217 + (k - (bads.length - 1) / 2) * gap; K.person(c, A.look(no), x, 176, won === 'm' ? 6 + Math.floor(t / 170 + k) % 2 : 39, 1.45); K.text(c, A.name(no), x, 194, 12, C.red, 'center', .24); });
    const rest = list.filter(o => o[1] !== 'm'), wide = Math.min(62, 390 / Math.max(1, Math.min(rest.length, 9))); rest.slice(0, 18).forEach(([no, r], k) => { const x = 217 + (k % 9 - (Math.min(9, rest.length - Math.floor(k / 9) * 9) - 1) / 2) * wide, y = 236 + Math.floor(k / 9) * 40; K.face(c, A, no, x, y - 12, 22); K.text(c, A.name(no), x, y + 9, 7.6, C.ivory, 'center', .2); if (r !== 'c') K.text(c, ROLE[r][0], x, y + 18, 7.6, C.amber, 'center', .2); });
    K.ranks(c, A, 432, 34, 200, 316, [0, ...A.players()].map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '점' })), { title: '점수' }); if (A.host) A.ui.button('skip', i + 1 < A.o.n ? '다음 판' : '끝내기', 169, 306, 96, 30, skip, { size: 12 });
  }
}
M.GAMES.mafia = { art: ['roles', 'rag'], make };
})();
