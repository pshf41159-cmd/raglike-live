/* 초성 퀴즈. 갈래와 첫소리만 보고 낱말을 맞힌다. 추랑이는 채팅에, 라그는 화면 아래의 칸에 답을 적는다. 한 명이 맞히면 조금 뒤에 답을 보여 준다.
   같은 갈래에서 첫소리가 같은 다른 낱말도 맞은 것으로 친다. 맞았는지는 라그 화면이 정한다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// MORE 첫 정답이 나온 뒤에 더 받아 주는 시간, FAIR 채팅은 조금 늦게 도착하므로 라그의 답도 그만큼 늦춘다
const TIME = 25000, HINT = 10000, MORE = 5000, SHOW = 4600, FAIR = 300, PAY = [10, 7, 5, 4, 3, 2], CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const first = s => [...s].map(v => { const n = v.charCodeAt(0) - 0xAC00; return n >= 0 && n < 11172 ? CHO[Math.floor(n / 588)] : v; }).join(''), plain = s => String(s).normalize('NFC').replace(/[\s.,!?~'"]/g, '');
const used = new Set();
function pick() { const { CHOSUNG } = M.DATA; if (used.size > CHOSUNG.length - 16) used.clear(); let i; do i = Math.floor(Math.random() * CHOSUNG.length); while (used.has(i)); used.add(i); return CHOSUNG[i]; }

function make(A) {
  // ph: ask 맞히는 중, show 답. word 답(시청자 화면은 답이 나온 뒤에만 안다), got [[번호, 점수]...] 맞힌 차례
  let i = -1, ph = '', until = 0, open = 0, kind = '', word = '', cho = '', hint = '', got = [], done = false, field = false, later = [], guess = null, winAt = -1e9, bang = 0; const score = new Map([[0, 0]]);
  const drop = () => { if (field) { field = false; A.field?.(null); } };

  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) { i++; if (i >= A.o.n || !A.players().length) { done = true; drop(); return; } [kind, word] = pick(); cho = first(word); hint = ''; got = []; later = []; guess = null; ph = 'ask'; open = T; until = T + TIME; A.loud('ready', .7); }
  function right(s) { s = plain(s); return s === word || first(s) === cho && M.DATA.CHOSUNG.some(([k, w]) => k === kind && w === s); }
  function correct(no, T) { const pay = PAY[got.length] || 1; got.push([no, pay]); score.set(no, (score.get(no) || 0) + pay); if (got.length === 1) until = Math.min(until, T + MORE); A.loud('correct', got.length > 1 ? .6 : 1); if ([0, ...A.players()].every(n => got.some(([k]) => k === n))) reveal(T); }
  function reveal(T) { ph = 'show'; until = T + SHOW; if (!got.length) A.loud('finish', .6); }
  // 답을 적은 글이면 참. 그 글은 채팅에 보이지 않는다
  function judge(no, text) { if (ph !== 'ask' || !word) return false; const has = right(text); if (has && !got.some(([n]) => n === no) && (no === 0 || A.players().includes(no))) correct(no, A.t()); return has; }
  function answer(s) { s = String(s).trim().slice(0, 20); if (!s || ph !== 'ask') return; if (right(s)) { later.push({ s, at: A.t() + FAIR }); return; } guess = { s, at: now() }; A.say({ g: s }); A.sfx('wrong', .5); }
  return {
    free: () => false, stop: drop, start() { if (A.host) next(A.t()); }, chat: (no, text) => judge(no, text),
    tick(T) {
      if (!A.host || done || !ph) return;
      for (const o of later) if (T > o.at) { o.done = true; judge(0, o.s); } later = later.filter(o => !o.done);
      if (ph === 'ask') { if (T > until) reveal(T); else if (!hint && !got.length && T > open + HINT) { const a = [...word], k = a.length > 1 ? Math.floor(Math.random() * a.length) : -1; hint = k < 0 ? '한 글자예요' : a.map((s, j) => (j === k ? s : cho[j])).join(''); A.loud('mark', .6); } } else if (ph === 'show' && T > until) next(T);
      const want = !done && ph === 'ask' && !got.some(([no]) => !no); if (want !== field) { field = want; A.field?.(want ? { x: 132, y: 318, w: 236, h: 30, hint: '답을 적고 Enter' } : null, answer); }
    },
    left(no) { score.delete(no); got = got.filter(([n]) => n !== no); },
    state: () => ({ i, p: ph, u: Math.round(until), k: kind, c: cho, h: hint, a: ph === 'show' ? word : '', g: got, s: [...score] }),
    ...(A.host ? {} : { state(d) {
      if (d.i !== i) guess = null; if (d.i === i && (d.g || []).some(([no]) => no === A.me) && !got.some(([no]) => no === A.me)) winAt = now();
      i = d.i; ph = d.p; until = d.u; kind = d.k || ''; cho = d.c || ''; hint = d.h || ''; word = d.a || ''; got = d.g || []; score.clear(); for (const [no, n] of d.s || []) score.set(no, n);
    } }),
    fast(d) { if (d.g) guess = { s: String(d.g).slice(0, 20), at: now() }; },
    draw(c, T) {
      const t = now(), ask = ph === 'ask'; K.back(c, 'bg_board'); K.strip(c, A, '초성 퀴즈 ' + Math.max(1, Math.min(A.o.n, i + 1)) + ' / ' + A.o.n, ask ? until - T : undefined, TIME);
      K.panel(c, 14, 32, 472, 180); K.plate(c, 180, 46, 140, 27, '#a4dacb', 13.5); K.text(c, kind, 250, 64.5, 14.5, C.ink, 'center', 0);
      const list = [...(ask && hint && hint !== '한 글자예요' ? hint : ask ? cho : word)], w = Math.min(74, 430 / Math.max(1, list.length)); if (ph === 'show' && bang !== i) { bang = i; A.sfx('mark', .6); }
      list.forEach((s, j) => { const x = 250 + (j - (list.length - 1) / 2) * w, shown = !ask || !!hint && s !== cho[j]; K.plate(c, x - w / 2 + 3, 86, w - 6, 84, shown ? '#3d8f74' : '#2a3667', 10); K.text(c, s, x, 128 + w * .28, w * .72, shown ? '#fffdf6' : C.amber, 'center', .16); });
      const n = got.length; K.text(c, ask ? (n ? n + '명이 맞혔어요. 곧 정답이 나와요' : hint ? '귀띔: ' + (hint === '한 글자예요' ? hint : '한 글자를 보여 줬어요') : '첫소리만 보고 낱말을 맞혀 보세요') : n ? '정답: ' + word : '정답: ' + word + ' · 아무도 못 맞혔어요', 250, 196, 13, n ? C.mint : ask ? C.soft : C.amber, 'center', .22);
      // 맞힌 사람들
      K.plate(c, 14, 220, 472, 88, 'rgba(12,16,36,.74)', 10); if (!n) K.text(c, '먼저 맞힐수록 점수가 커요', 250, 268, 12, C.dim, 'center', .2);
      got.slice(0, 8).forEach(([no, pay], j) => { const x = 46 + j * 58; K.body(c, A, no, x, 292, { cell: 6 + Math.floor(t / 180 + j) % 2, rag: ['rag', 8], k: no ? .95 : .74 }); K.text(c, no === A.me && A.play ? '나' : K.short(A.name(no), 5), x, 304, 9, C.ivory, 'center', .25); K.text(c, '+' + pay, x, 236, 11.4, C.amber, 'center', .25); }); if (n > 8) K.text(c, '+' + (n - 8) + '명', 474, 236, 10, C.ivory, 'right', .2);
      const mine = A.play && got.find(([no]) => no === A.me); if (guess && t - guess.at < 2600) { K.plate(c, 380, 320, 106, 26, 'rgba(12,16,36,.9)', 13); K.text(c, '라그: ' + K.short(guess.s, 7), 433, 337.5, 11, C.ivory, 'center', .2); }
      if (mine) { K.plate(c, 150, 319, 200, 28, 'rgba(12,16,36,.88)', 14); K.text(c, '맞혔어요! +' + mine[1], 250, 338, t - winAt < 1400 ? 16 : 13.4, C.mint, 'center', .2); } else if (ask && !A.host && A.play) { A.ui.main('say', '채팅에 답 적기', 180, 318, 140, 30, () => A.chat(), { size: 13 }); }
      const rows = [0, ...A.players()].map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '점' })); K.ranks(c, A, 496, 28, 136, 328, rows, { title: '점수' });
    },
    get over() { return A.host && done; },
    result() { const rows = [0, ...A.players()].sort((a, b) => (score.get(b) || 0) - (score.get(a) || 0)); return { title: M.first(A, rows[0]), list: rows.map(no => [no, (score.get(no) || 0) + '점']) }; },
  };
}
M.GAMES.cho = { art: ['rag'], make };
})();
