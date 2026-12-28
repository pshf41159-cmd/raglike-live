/* 라이어 게임. 추랑이들이 같은 낱말을 받고 라이어 한 명만 낱말을 모른다. 저마다 채팅으로 한 줄씩 설명하고, 이야기를 나눈 뒤 투표로 라이어를 찾는다. 라그도 낱말을 모르는 채로 찾는다.
   낱말은 한 사람씩 따로 알린다. 누가 라이어인지와 낱말은 밝혀질 때까지 소식(state)에도, 라그가 방송하는 화면에도 나오지 않는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K, { CHOSUNG } = M.DATA;
// 하는 일마다의 밀리초: 낱말 보기, 설명 적기, 이야기, 투표, 밝히기, 라이어가 낱말 맞히기, 결과
const LONG = { deal: 6000, hint: 45000, talk: 30000, vote: 16000, open: 5000, guess: 13000, show: 9000 }, LEAST = 3, TOP = 68, LOW = 310, TURN = 1900, DROP = ['악기와 음악', '날씨와 계절', '집 안', '학교', '놀이공원과 축제'];
const plain = s => String(s).normalize('NFC').replace(/[\s.,!?~'"]/g, '').toLowerCase(), any = n => Math.floor(Math.random() * n);

function make(A) {
  const score = new Map(), used = new Set();
  // ph 지금 하는 일, kind 갈래, word 낱말, liar 라이어(시청자 화면에서는 밝혀질 때까지 -1), hints {번호: 설명}, wrote 설명을 적은 사람, votes {번호: 고른 사람}, voted 투표한 사람, picked 표를 가장 많이 받은 사람, gain 이번 판에 얻은 점수
  let i = -1, ph = '', until = 0, kind = '', word = '', liar = -1, hints = new Map(), wrote = new Set(), votes = new Map(), voted = new Set(), picks = [], picked = -1, hit = false, guess = '', gain = [], broken = false, ended = false, note = '';
  let mine = null, my = '', vote = -1, askAt = 0, seenAt = 0;                            // 시청자: mine {i, w 낱말 또는 l 라이어}, my 내가 적은 설명
  const plays = () => A.play && !A.host, isLiar = () => plays() && !!mine?.l, shown = () => ph === 'open' || ph === 'guess' || ph === 'show', known = T => ph === 'guess' || ph === 'show' || ph === 'open' && T > until - LONG.open + TURN;

  // ---------- 라그 화면이 정하는 것 ----------
  function go(p, T) { ph = p; until = T + LONG[p]; seenAt = now(); A.dirty(); }
  const deal = no => A.tell(no, no === liar ? { i, l: 1 } : { i, w: word });
  function next(T) {
    const all = A.players(); if (all.length < LEAST || i + 1 >= A.o.n) { ended = true; return; }
    i++; const list = CHOSUNG.filter(([a, w]) => !DROP.includes(a) && w.length > 1 && !used.has(w)); [kind, word] = list[any(list.length)]; used.add(word); liar = all[any(all.length)];
    const near = CHOSUNG.filter(([a, w]) => a === kind && w !== word).map(o => o[1]).sort(() => Math.random() - .5).slice(0, 7); picks = [...near, word].sort(() => Math.random() - .5);
    hints = new Map(); wrote = new Set(); votes = new Map(); voted = new Set(); picked = -1; hit = broken = false; guess = note = ''; gain = []; vote = -1; for (const no of all) deal(no); A.loud('ready', .7); go('deal', T);
  }
  function count(T) {
    const n = new Map(); for (const v of votes.values()) n.set(v, (n.get(v) || 0) + 1); const most = Math.max(0, ...n.values()), top = [...n].filter(o => o[1] === most).map(o => o[0]); picked = -1; note = '';
    if (!most) note = '아무도 투표하지 않았어요'; else if (top.length === 1) picked = top[0]; else if (top.includes(votes.get(0))) { picked = votes.get(0); note = '표가 같아서 라그가 고른 사람으로 정했어요'; } else note = '표가 갈려서 아무도 뽑히지 않았어요';
    A.loud('drums', .8); go('open', T);
  }
  // 라이어를 맞게 고르면 2점, 라이어를 잡으면 나머지 모두 1점. 라이어는 안 잡히거나 낱말을 맞히면 4점
  function settle(T) {
    const won = picked === liar && !hit; gain = [];
    if (!broken) for (const no of [0, ...A.players()]) { const n = no === liar ? (won ? 0 : 4) : (votes.get(no) === liar ? 2 : 0) + (won ? 1 : 0); if (n) { gain.push([no, n]); score.set(no, (score.get(no) || 0) + n); } }
    A.loud(won ? 'correct' : 'reveal'); go('show', T);
  }
  function choose(no) { if (ph !== 'vote' || no === A.me && !A.host || no === vote || !(A.host || A.play)) return; vote = no; A.sfx('move'); if (A.host) { votes.set(0, no); voted.add(0); A.dirty(); } else { voted.add(A.me); A.send('v', i, no); } }
  function skip() { const T = A.t(); if (!A.host || now() - seenAt < 800) return; A.sfx('move'); if (ph === 'hint' && wrote.size) go('talk', T); else if (ph === 'talk') go('vote', T); else if (ph === 'show') next(T); }
  return {
    free: () => false, start() { if (A.host) next(A.t()); },
    chat(no, text) {
      const s = String(text).trim(), has = no !== liar && !!word && plain(s).includes(plain(word)); if (!A.players().includes(no)) return ph !== 'show' && has;
      if (has && ph !== 'show') { A.tell(no, { e: 1 }); return true; } if (ph !== 'hint' || !s) return false;
      hints.set(no, K.short(s, 40)); wrote.add(no); A.tell(no, { m: hints.get(no) }); A.sfx('move', .5); A.dirty(); return true;
    },
    tick(T) {
      if (!A.host) { if (plays() && ph && ph !== 'show' && mine?.i !== i && now() - askAt > 1300) { askAt = now(); A.send('q'); } return; }
      if (ended || !ph) return; const all = A.players(); if (all.length < LEAST && ph !== 'show') { ended = true; return; }
      if (ph === 'hint' && all.every(no => wrote.has(no))) until = Math.min(until, T + 900); if (ph === 'vote' && [0, ...all].every(no => voted.has(no))) until = Math.min(until, T + 900); if (T < until) return;
      if (ph === 'deal') go('hint', T); else if (ph === 'hint') { A.loud('page', .8); go('talk', T); } else if (ph === 'talk') { A.loud('turn', .8); go('vote', T); } else if (ph === 'vote') count(T); else if (ph === 'open') { if (picked === liar) { A.loud('ready', .7); go('guess', T); } else settle(T); } else if (ph === 'guess') settle(T); else next(T);
    },
    hear(no, [k, a, b]) {
      if (k === 'q' && ph && A.players().includes(no)) { deal(no); if (hints.has(no)) A.tell(no, { m: hints.get(no) }); }
      if (k === 'v' && ph === 'vote' && a === i && b !== no && A.players().includes(b)) { votes.set(no, b); voted.add(no); A.dirty(); }
      if (k === 'g' && ph === 'guess' && a === i && no === liar && picks[b]) { guess = picks[b]; hit = guess === word; settle(A.t()); }
    },
    left(no) { score.delete(no); hints.delete(no); wrote.delete(no); voted.delete(no); votes.delete(no); for (const [a, v] of [...votes]) if (v === no) { votes.delete(a); voted.delete(a); } if (vote === no) vote = -1; if (no === liar && ph && ph !== 'show') { broken = true; note = '라이어가 나가서 이번 판은 점수가 없어요'; settle(A.t()); } },
    state: () => ({ i, p: ph, u: Math.round(until), k: kind, d: ph === 'hint' ? [...wrote] : ph === 'vote' ? [...voted] : [], n: ph === 'deal' || ph === 'hint' ? [] : [...hints], v: shown() ? [...votes] : [], c: picked, l: shown() ? liar : -1, w: ph === 'show' ? word : '', q: ph === 'guess' ? picks : [], g: guess, h: hit ? 1 : 0, a: gain, s: [...score], z: note }),
    ...(A.host ? {} : { state(d) {
      if (d.i !== i) { my = ''; vote = -1; } if (d.p !== ph) seenAt = now();
      i = d.i; ph = d.p; until = d.u; kind = d.k; hints = new Map(d.n || []); wrote = new Set(ph === 'hint' ? d.d : []); voted = new Set(ph === 'vote' ? d.d : []); if (vote >= 0) voted.add(A.me); votes = new Map(d.v || []); picked = d.c; liar = d.l; word = d.w || ''; picks = d.q || []; guess = d.g || ''; hit = !!d.h; gain = d.a || []; note = d.z || ''; score.clear(); for (const [no, n] of d.s || []) score.set(no, n);
    } }),
    told(d) { if (d.w || d.l) { mine = { i: d.i, w: d.w && String(d.w), l: !!d.l }; } if (d.m) { my = String(d.m); wrote.add(A.me); } if (d.e) { A.tip('낱말을 그대로 말할 수는 없어요.'); A.sfx('wrong', .5); } },
    draw(c, T) {
      const t = now(), all = A.players(); K.back(c, 'bg_yard'); if (!ph) { K.strip(c, A, '라이어 게임'); return; }
      const MID = { deal: '낱말을 확인하세요', open: '투표 결과', show: '결과' }; K.strip(c, A, '라이어 게임 ' + (i + 1) + ' / ' + A.o.n, MID[ph] ? undefined : until - T, LONG[ph], { mid: MID[ph] });
      // 갈래와 낱말
      const got = mine?.i === i ? mine : null; K.plate(c, 90, 28, 460, 34, 'rgba(12,16,36,.86)', 12); K.text(c, '갈래: ' + kind, 106, 50.5, 13, C.soft, 'left', .2);
      if (plays()) K.text(c, got ? (got.l ? '나는 라이어예요' : '낱말: ' + got.w) : '', 534, 51.5, 17, got?.l ? C.red : C.amber, 'right', .22); else K.text(c, A.host ? '라그는 낱말을 몰라요' : '구경하고 있어요', 534, 50.5, 12, C.mint, 'right', .2);
      if (ph === 'show') { result(c, t); return; }
      // 사람마다 한 장
      const n = all.length, cols = n <= 4 ? 2 : n <= 12 ? 3 : n <= 24 ? 4 : 5, rows = Math.ceil(n / cols), h = Math.min(58, (LOW - TOP) / rows), w = 624 / cols, top = TOP + (LOW - TOP - h * rows) / 2, open = known(T), from = new Map(); for (const [a, v] of votes) from.set(v, [...(from.get(v) || []), a]);
      all.forEach((no, j) => {
        const x = 8 + j % cols * w + 3, y = top + Math.floor(j / cols) * h + 2, ww = w - 6, hh = h - 4, me = no === A.me && plays(), can = ph === 'vote' && !me && (A.host || A.play), hot = can && A.ui.spot('who' + no, x, y, ww, hh, () => choose(no)), found = open && no === liar, k = Math.min(.92, hh / 58), big = hh > 42;
        K.plate(c, x, y, ww, hh, found ? 'rgba(150,44,58,.94)' : vote === no && ph === 'vote' ? 'rgba(58,96,110,.95)' : hot ? 'rgba(44,58,107,.95)' : 'rgba(12,16,36,.86)', 8); if (vote === no && ph === 'vote' || ph === 'open' && no === picked) { c.strokeStyle = ph === 'open' ? C.amber : C.mint; c.lineWidth = 2; c.beginPath(); c.roundRect(x + 1, y + 1, ww - 2, hh - 2, 7); c.stroke(); }
        K.person(c, A.look(no), x + 24 * k + 2, y + hh - 3, ph === 'hint' && !wrote.has(no) ? 24 + Math.floor(t / 420 + j) % 2 : found ? 39 : Math.floor(t / 280 + j) % 4, k); const tx = x + 48 * k + 4; K.text(c, me ? '나' : A.name(no), tx, y + (big ? 14 : 11), big ? 9.8 : 8.4, me ? C.mint : C.soft, 'left', .2);
        const line = me && ph === 'hint' ? my : hints.get(no), size = big ? 11.4 : 9; if (ph === 'hint' && !line) K.text(c, wrote.has(no) ? '적었어요' : '적는 중', tx, y + (big ? 32 : 22), size, wrote.has(no) ? C.mint : C.dim, 'left', .2); else if (ph !== 'deal') { const s = line || '설명을 적지 않았어요'; K.fold(c, s, size, ww - 48 * k - 12, big ? 2 : 1).forEach((q, r) => K.text(c, q, tx, y + (big ? 29 + r * 14.5 : 22), size, line ? C.ivory : C.red, 'left', .2)); }
        if (ph === 'vote' && voted.has(no)) K.text(c, '투표함', x + ww - 7, y + 12, 8.4, C.mint, 'right', .2);
        const votesHere = ph === 'open' || ph === 'guess' ? from.get(no) || [] : []; votesHere.slice(0, 7).forEach((a, q) => K.face(c, A, a, x + ww - 12 - q * 15, y + 10, 15)); if (votesHere.length) K.text(c, votesHere.length + '표', x + ww - 14 - Math.min(7, votesHere.length) * 15, y + 14, 9.6, C.amber, 'right', .2);
        if (ph === 'talk' || ph === 'vote') K.says(c, A, no, x + ww / 2, y + 4);
      });
      K.rag(c, ph === 'open' ? 10 : 11, 34, 358, .19);
      const low = (s, color = C.ivory) => K.text(c, s, 320, 338, 12.6, color, 'center', .26);
      if (ph === 'deal') {
        K.panel(c, 160, 116, 320, 128); const a = plays() ? (got ? (got.l ? ['라이어예요', '낱말을 모르는 척 들키지 않게 설명하세요', C.red] : [got.w, '낱말을 그대로 말하지 말고 설명하세요', C.amber]) : ['낱말을 받는 중', '', C.soft]) : ['낱말을 받았어요', '추랑이 한 명만 낱말을 몰라요', C.amber];
        K.text(c, plays() ? (got?.l ? '이번 판의 나는' : '이번 판의 낱말') : '추랑이들이', 320, 146, 12, C.soft, 'center', .2); K.text(c, a[0], 320, 190, 32, a[2], 'center', .2); K.text(c, a[1], 320, 222, 12, C.ivory, 'center', .2);
      } else if (ph === 'hint') {
        if (plays()) { A.ui.main('say', my ? '설명 고치기' : '채팅에 설명 적기', 232, 318, 176, 32, () => A.chat(), { size: 13.6 }); } else low('설명을 적고 있어요 · ' + wrote.size + ' / ' + n); if (A.host) A.ui.button('skip', '바로 보기', 540, 320, 90, 28, skip, { off: !wrote.size });
      } else if (ph === 'talk') { low(plays() ? '채팅으로 이야기하며 라이어를 찾으세요' : '설명을 읽고 라이어를 찾아보세요'); if (A.host) A.ui.button('skip', '바로 투표하기', 530, 320, 100, 28, skip); }
      else if (ph === 'vote') low(A.host || plays() ? (vote >= 0 ? '투표했어요. 시간이 끝나기 전에는 바꿀 수 있어요' : '라이어 같은 추랑이를 누르세요') : '라이어를 투표로 찾고 있어요', vote >= 0 ? C.mint : C.amber);
      else if (ph === 'open') { const s = picked < 0 ? note : open ? A.name(picked) + (picked === liar ? ' 님은 라이어가 맞아요!' : ' 님은 라이어가 아니에요') : '가장 많은 표를 받은 사람은 ' + A.name(picked) + ' 님'; K.plate(c, 120, 318, 400, 32, 'rgba(12,16,36,.9)', 16); K.text(c, s, 320, 340, 15, open && picked === liar ? C.mint : C.amber, 'center', .22); }
      else if (ph === 'guess') {
        if (!isLiar()) { K.plate(c, 120, 318, 400, 32, 'rgba(12,16,36,.9)', 16); K.text(c, '라이어가 마지막으로 낱말을 맞히고 있어요', 320, 339, 13.4, C.amber, 'center', .22); return; }
        K.panel(c, 96, 104, 448, 158); K.text(c, '낱말을 맞히면 라이어가 이겨요', 320, 134, 16, C.amber, 'center', .22); picks.forEach((q, j) => A.ui.button('pick' + j, q, 112 + j % 4 * 105, 150 + Math.floor(j / 4) * 50, 101, 42, () => { A.sfx('move'); A.send('g', i, j); }, { size: q.length > 6 ? 10.4 : 13 }));
      }
    },
    get over() { return ended; },
    result() { const rows = [...new Set([0, ...A.players()])].map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]); return { title: M.first(A, rows[0][0]), list: rows.map(([no, n]) => [no, n + '점']) }; },
  };
  function result(c, t) {
    const won = picked === liar && !hit, line = broken ? note : won ? '라이어를 찾아냈어요!' : picked === liar ? '라이어가 낱말을 맞혀서 이겼어요' : '라이어가 들키지 않고 이겼어요'; K.panel(c, 12, 76, 410, 212);
    if (!broken) { K.person(c, A.look(liar), 92, 246, won ? 39 : 6 + Math.floor(t / 170) % 2, 2.1); K.text(c, '라이어', 178, 116, 11.4, C.soft, 'left', .2); K.text(c, A.name(liar), 178, 144, 23, C.red, 'left', .2); } else K.rag(c, 4, 92, 246, .4);
    K.text(c, '낱말', 178, 172, 11.4, C.soft, 'left', .2); K.text(c, word, 178, 200, 23, C.amber, 'left', .2); K.fold(c, line, 13, 230, 2).forEach((s, j) => K.text(c, s, 178, 230 + j * 18, 13, won ? C.mint : C.ivory, 'left', .2)); if (guess) K.text(c, '라이어가 고른 낱말: ' + guess, 178, 270, 11, hit ? C.amber : C.dim, 'left', .2);
    const got = new Map(gain), rows = [0, ...A.players()].map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: (got.get(o.no) ? '+' + got.get(o.no) + '  ' : '') + o.n + '점' })); K.ranks(c, A, 432, 68, 200, 288, rows, { title: '점수' });
    if (A.host) A.ui.button('skip', i + 1 < A.o.n ? '다음 판' : '끝내기', 172, 306, 96, 30, skip, { size: 12 });
  }
}
M.GAMES.liar = { art: ['rag'], make };
})();
