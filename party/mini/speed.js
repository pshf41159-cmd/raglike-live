/* 스피드 퀴즈. 낱말을 설명하고 맞히기를 시간이 다 될 때까지 되풀이한다.
   방식 둘: them 추랑이들만 낱말을 알고 채팅으로 설명하면 라그가 맞힌다. rag 라그만 낱말을 알고 말이나 글로 설명하면 추랑이들이 채팅으로 맞힌다.
   낱말은 아는 사람에게만 따로 알린다. 맞히거나 넘긴 뒤에만 소식(state)에 나온다. 맞힌 뒤 잠깐 쉬는 동안에는 시간이 가지 않는다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now } = K, { WORDS } = M.DATA;
const READY = 3000, REST = 1700, PASS = 3, KEEP = 5, X = 8, W = 408, plain = s => String(s).normalize('NFC').replace(/[\s.,!?~'"]/g, '').toLowerCase();

function make(A) {
  const them = A.o.mode !== 'rag', total = A.o.time * 1000, score = new Map(), used = new Set();
  // ph 'talk' 설명하는 중 'rest' 맞히거나 넘긴 뒤 'end' 끝. n 몇째 낱말, left 남은 시간(쉬는 동안), until 이 차례가 끝나는 때, lines 설명 [{no, s, at}], last 지난 낱말 {w, no 맞힌 사람(-1은 넘김)}
  let ph = '', n = -1, word = '', size = 0, left = total, until = 0, hits = 0, pass = PASS, lines = [], last = null, helped = new Set(), wrong = null, field = null, done = false, my = '', myOf = -1, askAt = 0, popAt = -1e9;
  const drop = () => { if (field) { field = null; A.field?.(null); } }, give = (no, k) => score.set(no, (score.get(no) || 0) + k), knows = () => (them ? A.play && !A.host : A.host), secret = () => (A.host ? word : myOf === n ? my : '');

  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) {
    let w; if (used.size > WORDS.length - 9) used.clear(); do w = WORDS[Math.floor(Math.random() * WORDS.length)]; while (used.has(w)); used.add(w); word = w; size = [...w].length; n++; ph = 'talk'; until = T + left; lines = []; helped = new Set(); wrong = null; if (them) for (const no of A.players()) A.tell(no, { n, w }); A.loud('ready', .5); A.dirty();
  }
  function rest(no) {
    const T = A.t(); if (ph !== 'talk') return; left = Math.max(0, until - T); last = { w: word, no }; ph = 'rest'; until = T + REST; popAt = now(); if (no >= 0) { hits++; if (them) { give(0, 2); for (const q of helped) give(q, 1); } else { give(no, 2); give(0, 1); } } A.loud(no < 0 ? 'page' : 'correct', .9); A.dirty();
  }
  function skip() { if (ph !== 'talk' || pass < 1) return; pass--; rest(-1); }
  // 라그가 칸에 적은 글. 맞히는 쪽이면 답이고, 설명하는 쪽이면 설명이다
  function write(s) {
    s = String(s).trim(); if (!s || ph !== 'talk') return;
    if (them) { if (plain(s) === plain(word)) rest(0); else { wrong = { no: 0, s: K.short(s, 10), at: now() }; A.say({ g: [0, wrong.s] }); A.sfx('wrong', .5); } return; }
    if (plain(s).includes(plain(word))) { A.tip?.('낱말을 그대로 말할 수는 없어요.'); wrong = { no: -1, s: '낱말을 그대로 말할 수는 없어요', at: now() }; A.sfx('wrong', .6); return; } line(0, s);
  }
  function line(no, s) { lines.push({ no, s: K.short(s, 30) }); if (lines.length > KEEP) lines.shift(); A.loud('pop_up', .4); A.dirty(); }
  return {
    free: () => false, stop: drop, get over() { return A.host && done; },
    start() { if (!A.host) return; ph = 'wait'; until = A.t() + READY; },
    // 답이나 낱말이 그대로 든 글은 채팅에 남기지 않는다
    chat(no, text) {
      if (ph !== 'talk' || !A.players().includes(no)) return false; const s = String(text).trim(), has = plain(s).includes(plain(word)); if (them) { if (has) { A.tell(no, { e: 1 }); return true; } if (s) { helped.add(no); line(no, s); } return false; }
      if (has) { rest(no); return true; } if (s) { wrong = { no, s: K.short(s, 10), at: now() }; A.say({ g: [no, wrong.s] }); } return false;
    },
    tick(T) {
      if (!A.host) { if (them && A.play && ph === 'talk' && myOf !== n && now() - askAt > 1300) { askAt = now(); A.send('q'); } return; } if (done || !ph) return; if (!A.players().length && T > 1500) { done = true; drop(); return; }
      if (ph === 'wait' && T > until) next(T); else if (ph === 'talk' && T > until) { left = 0; last = { w: word, no: -2 }; ph = 'end'; until = T + 4200; popAt = now(); A.loud('finish', .8); A.dirty(); } else if (ph === 'rest' && T > until) next(T); else if (ph === 'end' && T > until) done = true;
      const want = ph === 'talk' || ph === 'rest'; if (want && !field) field = A.field?.({ x: X + 6, y: 322, w: 300, h: 31, hint: them ? '답을 적고 Enter' : '설명을 적고 Enter (말로 해도 돼요)', max: them ? 14 : 30, size: 14 }, write) || {}; else if (!want) drop();
    },
    hear(no, [k]) { if (k === 'q' && them && ph === 'talk' && A.players().includes(no)) A.tell(no, { n, w: word }); },
    told(d) { if (d.w) { my = String(d.w); myOf = d.n; } if (d.e) { A.tip('낱말을 그대로 말할 수는 없어요.'); A.sfx('wrong', .5); } }, left(no) { score.delete(no); helped.delete(no); },
    state: () => ({ p: ph, n, u: Math.round(until), l: Math.round(left), z: size, y: hits, q: pass, x: lines.map(o => [o.no, o.s]), a: last ? [last.w, last.no] : 0, s: [...score] }),
    ...(A.host ? {} : { state(d) { if (d.p !== ph && (d.p === 'rest' || d.p === 'end')) popAt = now(); if (d.n !== n) wrong = null; ph = d.p; n = d.n; until = d.u; left = d.l; size = d.z || 0; hits = d.y || 0; pass = d.q; lines = (d.x || []).map(([no, s]) => ({ no, s: String(s) })); last = d.a ? { w: String(d.a[0]), no: d.a[1] } : null; score.clear(); for (const [no, k] of d.s || []) score.set(no, k); } }),
    fast(d) { if (d.g) wrong = { no: d.g[0], s: String(d.g[1]).slice(0, 12), at: now() }; },
    draw(c, T) {
      const t = now(), talk = ph === 'talk', all = A.players(), shows = ph === 'rest' || ph === 'end'; K.back(c, 'bg_board'); K.strip(c, A, '스피드 퀴즈', talk ? until - T : ph === 'wait' ? total : left, total); K.text(c, '맞힌 낱말 ' + hits + '개', 512, 16, 12, C.amber, 'center', .2); if (!ph) return;
      // 낱말. 모르는 사람에게는 글자 수만 보인다
      const know = knows() && secret(), big = shows && t - popAt < 170 ? 1.16 - (t - popAt) / 1060 : 1, tone = shows ? (last.no >= 0 ? '#2f7a63' : '#5a3a4c') : know ? '#33447e' : '#1c2549'; K.plate(c, X, 28, W, 84, tone, 12); const word2 = shows ? last.w : ph === 'wait' ? '준비하세요' : know ? secret() : '○'.repeat(size), head = shows ? (ph === 'end' ? '끝! 마지막 낱말은' : last.no < 0 ? '넘긴 낱말' : last.no ? K.short(A.name(last.no), 8) + ' 정답!' : '라그 정답!') : ph === 'wait' ? '' : know ? (them ? '이 낱말을 채팅으로 설명하세요' : '이 낱말을 설명하세요') : size + '글자 낱말이에요';
      K.text(c, head, X + W / 2, 49, 13, shows && last.no >= 0 ? '#c9ffe6' : C.soft, 'center', .2); K.text(c, word2, X + W / 2, 94, (word2.length > 7 ? 27 : 37) * big, shows ? '#fffdf6' : C.amber, 'center', .2);
      // 설명
      K.plate(c, X, 118, W, 196, 'rgba(12,16,36,.84)', 10); if (!lines.length) K.text(c, them ? (A.host ? '추랑이들의 설명이 여기에 나와요' : '채팅에 설명을 적으면 여기에 나와요') : A.host ? '말로 설명하거나 아래 칸에 적으세요' : '라그의 설명을 듣고 채팅에 답을 적으세요', X + W / 2, 220, 14, C.soft, 'center', .2);
      lines.forEach((o, k) => { const y = 124 + k * 37, s = o.s; K.plate(c, X + 5, y, W - 10, 33, k === lines.length - 1 ? '#33447e' : '#222c55', 8); K.face(c, A, o.no, X + 25, y + 16.5, 27); K.text(c, s, X + 45, y + 22.4, s.length > 22 ? 12.6 : 17, C.ivory, 'left', .2); });
      if (wrong && t - wrong.at < 2300) { K.plate(c, X + 60, 286, W - 120, 25, 'rgba(120,36,48,.95)', 12); K.text(c, wrong.no < 0 ? wrong.s : (wrong.no ? K.short(A.name(wrong.no), 7) : '라그') + ': ' + wrong.s, X + W / 2, 303.4, 12.6, '#fffdf6', 'center', .2); }
      if (A.host && (talk || ph === 'rest')) A.ui.button('pass', '넘기기 ' + pass + '번', X + 314, 322, 88, 31, skip, { size: 12.4, off: !talk || pass < 1 }); else if (!A.host && A.play && talk) A.ui.main('say', them ? '채팅에 설명 적기' : '채팅에 답 적기', X + W / 2 - 90, 321, 180, 32, () => A.chat(), { size: 14 });
      // 오른쪽: 말하는 사람과 점수
      const lead = lines.length && lines[lines.length - 1].no || all[Math.floor(t / 1700) % Math.max(1, all.length)], won = shows && last.no >= 0; K.plate(c, 424, 28, 208, 146, 'rgba(12,16,36,.78)', 9); K.rag(c, won ? 8 : ph === 'end' ? 5 : them ? 11 : 4, 476, 166, .44); if (lead) { K.person(c, A.look(lead), 578, 164, won ? 6 + Math.floor(t / 170) % 2 : them && talk ? 24 + Math.floor(t / 420) % 2 : Math.floor(t / 280) % 4, 1.5, { dir: -1 }); K.says(c, A, lead, 578, 84); }
      const rows = [0, ...all].map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '점' })); K.ranks(c, A, 424, 180, 208, 175, rows, { title: '점수' });
    },
    result() { const rows = [0, ...A.players()].map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]); return { title: '모두 ' + hits + '개를 맞혔어요', best: [0, hits + '개'], list: rows.map(([no, k]) => [no, k + '점']) }; },
  };
}
M.GAMES.speed = { art: ['rag'], make };
})();
