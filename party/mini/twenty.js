/* 스무고개. "예"나 "아니요"로 답할 수 있는 질문을 스무 번까지 해서 낱말을 맞힌다.
   방식 둘: rag 추랑이들만 낱말을 알고 라그가 물어본다. 추랑이들은 한꺼번에 답을 누른다. them 라그만 낱말을 알고 추랑이들이 채팅으로 물어본다. 라그는 질문을 골라 답한다.
   낱말은 아는 사람에게만 따로 알린다. 맞히거나 스무 번을 다 쓸 때까지 소식(state)에는 나오지 않는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now } = K, { CHOSUNG } = M.DATA;
const ASK = 60000, VOTE = 11000, READ = 1900, PICK = 20000, TALK = 300000, END = 7000, MOST = 20, TRIES = 3, KEEP = 6, X = 8, W = 408, SAY = ['', '예', '아니요', '애매해요'], TONE = ['', '#3f9c86', '#c4505a', '#8a7a3a'], DROP = ['날씨와 계절', '집 안', '학교', '놀이공원과 축제'];
const plain = s => String(s).normalize('NFC').replace(/[\s.,!?~'"]/g, '').toLowerCase(), any = n => Math.floor(Math.random() * n), pool = () => CHOSUNG.filter(([k, w]) => !DROP.includes(k) && w.length > 1);

function make(A) {
  const them = A.o.mode === 'them', score = new Map(), used = new Set();
  // ph 'pick' 라그가 낱말을 고르는 중 'ask' 묻는 중 'vote' 답을 누르는 중 'read' 답을 읽는 중 'talk' 추랑이들이 묻는 중 'end' 낱말을 밝힌다. log [질문, 답, [예, 아니요, 애매해요의 수], 물은 사람]
  let i = -1, ph = '', until = 0, kind = '', word = '', words = [], log = [], quest = '', votes = new Map(), tries = TRIES, mine = 0, my = '', myOf = -1, queue = [], found = -1, shown = '', done = false, field = null, guess = false, note = '', noteAt = -1e9, askAt = 0, openAt = 0;
  const say = s => { note = s; noteAt = now(); }, drop = () => { if (field) { field = null; A.field(null); } }, knows = () => (them ? A.host : A.play && !A.host), count = () => [1, 2, 3].map(v => [...votes.values()].filter(q => q === v).length);

  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) {
    const all = A.players(); if (i + 1 >= A.o.n || !all.length) { done = true; drop(); return; } i++; log = []; votes = new Map(); quest = shown = note = ''; tries = TRIES; queue = []; found = -1; mine = 0; guess = false; drop(); const list = pool().filter(o => !used.has(o[1]));
    if (them) { words = []; while (words.length < 3) { const o = list[any(list.length)]; if (!words.includes(o)) words.push(o); } kind = word = ''; ph = 'pick'; until = T + PICK; } else { [kind, word] = list[any(list.length)]; used.add(word); for (const no of all) A.tell(no, { i, w: word }); ask(T); } A.loud('ready', .7); A.dirty();
  }
  function choose(k) { const o = words[k]; if (ph !== 'pick' || !o) return; [kind, word] = o; used.add(word); ph = 'talk'; until = A.t() + TALK; A.loud('whistle', .5); A.dirty(); }
  function ask(T) { ph = 'ask'; until = T + ASK; quest = ''; votes = new Map(); mine = 0; A.dirty(); }
  function pose(s) { ph = 'vote'; until = A.t() + VOTE; quest = K.short(s.trim(), 34) || '(말로 물어봤어요)'; votes = new Map(); drop(); A.loud('turn', .7); A.dirty(); }
  function read(T) { const n = count(), top = Math.max(...n), v = !top ? 3 : n.filter(q => q === top).length > 1 ? 3 : n.indexOf(top) + 1; log.push([quest, v, n, 0]); ph = 'read'; until = T + READ; A.loud(v === 1 ? 'correct' : v === 2 ? 'wrong' : 'page', .6); A.dirty(); }
  // no가 맞혔다. -1이면 아무도 못 맞혔다
  function close(no, T) {
    found = no; shown = word; ph = 'end'; until = T + END; drop(); openAt = now(); const give = (q, n) => score.set(q, (score.get(q) || 0) + n); if (them) { if (no > 0) give(no, 5); else give(0, 5); } else if (no === 0) give(0, log.length <= 10 ? 5 : 3); else for (const q of A.players()) give(q, 3); A.loud(no >= 0 ? 'win' : 'reveal', .8); A.dirty();
  }
  function tryIt(s) { if (!plain(s)) return; if (plain(s) === plain(word)) { close(0, A.t()); return; } tries--; guess = log.length >= MOST; say('“' + K.short(s.trim(), 10) + '”은(는) 아니에요. 정답을 말할 기회 ' + tries + '번'); A.loud('wrong', .7); drop(); if (tries < 1) { close(-1, A.t()); return; } A.dirty(); }
  function answer(k, v) { const o = queue[k]; if (ph !== 'talk' || !o) return; queue.splice(k, 1); log.push([o.s, v, null, o.no]); A.loud(v === 1 ? 'correct' : v === 2 ? 'wrong' : 'page', .6); if (log.length >= MOST) say('질문을 다 썼어요. 이제 낱말을 맞혀 보세요'); if (log.length >= MOST) until = Math.min(until, A.t() + 30000); A.dirty(); }
  function vote(v) { if (ph !== 'vote' || !A.play || A.host || mine === v) return; mine = v; votes.set(A.me, v); A.sfx('move', .8); A.send('v', i, log.length, v); }
  return {
    free: () => false, stop: drop, get over() { return A.host && done; }, start() { if (A.host) next(A.t()); },
    // 맞힌 글이나 낱말이 든 글은 채팅에 남기지 않는다
    chat(no, text) {
      const s = String(text).trim(), p = plain(s); if (!word || !p || ph === 'end' || !A.players().includes(no)) return false; const has = p.includes(plain(word)); if (!them) { if (has) A.tell(no, { e: 1 }); return has; } if (ph !== 'talk') return has;
      if (has && p.length <= plain(word).length + 8) { close(no, A.t()); return true; } if (log.length >= MOST || p.length < 3 || !/[?？]|요$|까$|나$|니$|가$|죠$|지$|음$/.test(s)) return has; const old = queue.find(o => o.no === no); if (old) old.s = K.short(s, 30); else { queue.push({ no, s: K.short(s, 30) }); if (queue.length > KEEP) queue.shift(); } A.sfx('pop_up', .4); A.dirty(); return false;
    },
    tick(T) {
      if (!A.host) { if (!them && A.play && ph && ph !== 'end' && myOf !== i && now() - askAt > 1300) { askAt = now(); A.send('q'); } return; }
      if (done || !ph) return; const all = A.players(); if (!all.length && T > 1500) { done = true; drop(); return; }
      if (ph === 'ask' && !field) field = A.field({ x: X + 100, y: 322, w: W - 108, h: 31, hint: guess ? '생각한 낱말을 적고 Enter' : '질문을 적고 Enter (말로 물었다면 그냥 Enter)', max: guess ? 14 : 34, size: 13 }, s => (guess ? tryIt(s) : pose(s))) || {};
      if (ph === 'pick' && T > until) choose(any(3)); else if (ph === 'ask' && T > until) { if (log.length >= MOST) close(-1, T); else until = T + ASK; } else if (ph === 'vote') { if (all.every(no => votes.has(no))) until = Math.min(until, T + 600); if (T > until + 350) read(T); } else if (ph === 'read' && T > until) { ask(T); if (log.length >= MOST) { guess = true; say('질문을 다 썼어요. 정답을 적어 보세요'); until = T + 40000; } } else if (ph === 'talk' && T > until) close(-1, T); else if (ph === 'end' && T > until) next(T);
    },
    key(code, on, again) { const n = /^(?:Digit|Numpad)([1-3])$/.exec(code); if (!n) return false; if (on && !again) { if (A.host) { if (ph === 'pick') choose(n[1] - 1); else if (ph === 'talk') answer(0, +n[1]); } else vote(+n[1]); } return true; },
    hear(no, [k, a, b, v]) { if (k === 'q' && !them && word && ph !== 'end' && A.players().includes(no)) A.tell(no, { i, w: word }); if (k === 'v' && ph === 'vote' && a === i && b === log.length && SAY[v] && v) { votes.set(no, v); A.dirty(); } },
    left(no) { votes.delete(no); score.delete(no); queue = queue.filter(o => o.no !== no); }, told(d) { if (d.w) { my = String(d.w); myOf = d.i; } if (d.e) { A.tip('낱말을 그대로 말할 수는 없어요.'); A.sfx('wrong', .5); } },
    state: () => ({ i, p: ph, u: Math.round(until), k: kind, l: log, q: quest, d: ph === 'vote' ? [...votes.keys()] : [], y: queue.map(o => [o.no, o.s]), r: tries, f: found, w: shown, s: [...score], z: now() - noteAt < 4500 ? note : '' }),
    ...(A.host ? {} : { state(d) {
      if (d.i !== i || (d.l || []).length !== log.length || d.p === 'ask') mine = 0; if (d.p === 'end' && ph !== 'end') openAt = now(); if (d.p === 'vote' && ph !== 'vote' && A.play) A.sfx('ready', .4); i = d.i; ph = d.p; until = d.u; kind = d.k || ''; log = d.l || []; quest = d.q || ''; votes = new Map((d.d || []).map(no => [no, 1])); if (mine) votes.set(A.me, mine);
      queue = (d.y || []).map(([no, s]) => ({ no, s: String(s) })); tries = d.r; found = d.f; shown = d.w || ''; if (d.z) { if (d.z !== note) say(d.z); } else note = ''; score.clear(); for (const [no, n] of d.s || []) score.set(no, n);
    } }),
    draw(c, T) {
      const t = now(), name = '스무고개 ' + Math.max(1, i + 1) + ' / ' + A.o.n, span = { pick: PICK, ask: ASK, vote: VOTE, talk: TALK }[ph]; K.back(c, 'bg_board'); K.strip(c, A, name, span ? until - T : undefined, span || 1, { mid: ph === 'end' ? '낱말 공개' : '' }); if (!ph) return;
      // 위: 갈래와 낱말
      K.plate(c, X, 28, W, 34, 'rgba(12,16,36,.88)', 9); K.text(c, kind ? '갈래: ' + kind : '낱말을 고르는 중', X + 12, 50, 13, C.soft, 'left', .2); const secret = them ? (A.host ? word : '') : myOf === i ? my : ''; if (knows() && secret && ph !== 'end') K.text(c, '낱말: ' + secret, X + W - 12, 51, 17, C.amber, 'right', .2); else if (ph !== 'pick') K.text(c, '질문 ' + log.length + ' / ' + MOST, X + W - 12, 50, 13, C.amber, 'right', .2);
      // 지금까지의 질문과 답
      const low = ph === 'talk' ? 210 : ph === 'vote' ? 232 : 316, rows = Math.floor((low - 68) / 21); K.plate(c, X, 66, W, low - 66, 'rgba(12,16,36,.82)', 9); if (!log.length) K.text(c, them ? '채팅으로 “먹을 수 있나요?”처럼 물어보세요' : '“먹을 수 있나요?”처럼 예, 아니요로 답할 수 있게 물어요', X + W / 2, 66 + (low - 66) / 2 + 4, 12.4, C.soft, 'center', .2);
      log.slice(-rows).forEach(([s, v, n, no], k, list) => { const y = 70 + k * 21, at = log.length - list.length + k + 1; K.plate(c, X + 4, y, W - 8, 19, k === list.length - 1 && ph === 'read' ? '#33447e' : '#222c55', 6); K.text(c, String(at), X + 18, y + 13.6, 10, C.dim, 'center', .2); if (no) K.face(c, A, no, X + 36, y + 9.5, 17); K.text(c, K.short(s, 25), X + (no ? 48 : 32), y + 13.8, 11.4, C.ivory, 'left', .2); if (n) K.text(c, n[0] + ' : ' + n[1], X + W - 74, y + 13.4, 9.4, C.dim, 'right', .2); K.plate(c, X + W - 68, y + 2, 60, 15, TONE[v], 7); K.text(c, SAY[v], X + W - 38, y + 13.2, 10.4, '#fffdf6', 'center', .16); });
      if (ph === 'vote') { K.panel(c, X, 238, W, 116); K.text(c, quest, X + W / 2, 262, quest.length > 22 ? 14 : 18, C.amber, 'center', .22); if (A.play && !A.host) [1, 2, 3].forEach(v => A.ui.button('say' + v, SAY[v], X + 16 + (v - 1) * 127, 276, 122, 40, () => vote(v), { size: 16, on: mine === v })); else K.text(c, '추랑이들이 답을 누르고 있어요', X + W / 2, 302, 14, C.ivory, 'center', .2); K.text(c, votes.size + ' / ' + A.players().length + '명이 답했어요', X + W / 2, 338, 11.4, C.mint, 'center', .2); }
      if (ph === 'ask') { if (A.host) { A.ui.button('mode', guess ? '질문하기' : '정답 말하기', X, 322, 94, 31, () => { if (log.length >= MOST) return; guess = !guess; drop(); A.sfx('move'); }, { size: 11, on: guess, off: log.length >= MOST }); } else K.text(c, log.length >= MOST ? '라그가 정답을 생각하고 있어요' : '라그가 질문을 생각하고 있어요', X + W / 2, 342, 13, C.ivory, 'center', .24); }
      if (ph === 'talk') talk(c); if (ph === 'pick') { K.panel(c, X + 22, 116, W - 44, 126); K.text(c, A.host ? '추랑이들이 맞힐 낱말을 고르세요' : '라그가 낱말을 고르고 있어요', X + W / 2, 146, 16, C.amber, 'center', .22); if (A.host) words.forEach((o, k) => A.ui.button('w' + k, o[1], X + 38 + k * 113, 164, 106, 46, () => choose(k), { size: o[1].length > 5 ? 11.4 : 15 })); if (A.host) words.forEach((o, k) => K.text(c, o[0], X + 91 + k * 113, 226, 9, C.soft, 'center', .2)); }
      if (ph === 'end') { const big = t - openAt < 160 ? 1.2 - (t - openAt) / 800 : 1; K.panel(c, X + 44, 118, W - 88, 116); K.text(c, '낱말', X + W / 2, 144, 11.4, C.soft, 'center', .2); K.text(c, shown, X + W / 2, 184, (shown.length > 7 ? 24 : 34) * big, C.amber, 'center', .2); K.text(c, found < 0 ? (them ? '못 맞혀서 라그가 이겼어요' : '못 맞혀서 추랑이들이 이겼어요') : K.who(A, found) + ' 맞혔어요!', X + W / 2, 216, 14, found < 0 ? C.ivory : C.mint, 'center', .2); }
      if (note && t - noteAt < 4500 && ph !== 'end') { K.plate(c, X + 30, 290, W - 60, 25, 'rgba(120,36,48,.95)', 12); K.text(c, note, X + W / 2, 307, 11.4, '#fffdf6', 'center', .2); }
      // 오른쪽: 말하는 사람과 점수
      const people = A.players(), lead = people[Math.floor(t / 1700) % Math.max(1, people.length)]; K.plate(c, 424, 28, 208, 146, 'rgba(12,16,36,.78)', 9); K.rag(c, ph === 'end' ? (them === (found < 0) || !them && found === 0 ? 8 : 9) : ph === 'ask' || ph === 'pick' ? 11 : 4, 476, 166, .44); if (lead) { K.person(c, A.look(lead), 578, 164, ph === 'end' ? (them ? found > 0 : found < 0) ? 6 + Math.floor(t / 170) % 2 : 39 : ph === 'vote' || ph === 'talk' ? 24 + Math.floor(t / 420) % 2 : Math.floor(t / 280) % 4, 1.5, { dir: -1 }); K.says(c, A, lead, 578, 84); }
      const rows2 = [0, ...people].map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: (ph === 'vote' && votes.has(o.no) ? '답함  ' : '') + o.n + '점' })); K.ranks(c, A, 424, 180, 208, 175, rows2, { title: '점수' });
    },
    result() { const rows = [0, ...A.players()].map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]); return { title: rows[0][1] ? M.first(A, rows[0][0]) : '끝났어요', list: rows.map(([no, n]) => [no, n + '점']) }; },
  };
  // 추랑이들이 묻는 동안 아래쪽: 라그는 질문마다 답을 누르고, 추랑이들은 채팅에 적는다
  function talk(c) {
    K.panel(c, X, 214, W, 142); if (!queue.length) K.text(c, log.length >= MOST ? '이제 낱말을 맞혀 보세요' : A.host ? '채팅에 올라온 질문이 여기에 나와요' : '질문을 기다리고 있어요', X + W / 2, 270, 13, C.soft, 'center', .2);
    queue.slice(0, A.host ? 6 : 4).forEach((o, k) => { const y = 222 + k * 21; K.face(c, A, o.no, X + 22, y + 9.5, 17); K.text(c, K.short(o.s, A.host ? 19 : 30), X + 35, y + 13.8, 11, C.ivory, 'left', .2); if (A.host) [1, 2, 3].forEach(v => A.ui.button('ans' + k + '_' + v, SAY[v], X + W - 166 + (v - 1) * 52, y, 50, 19, () => answer(k, v), { size: 9.2 })); });
    if (!A.host && A.play) A.ui.main('say', '채팅에 질문이나 답 적기', X + W / 2 - 104, 318, 208, 31, () => A.chat(), { size: 13.4 });
  }
}
M.GAMES.twenty = { art: ['rag'], make };
})();
