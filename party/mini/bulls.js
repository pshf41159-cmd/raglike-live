/* 숫자 야구. 1부터 9까지의 서로 다른 숫자로 된 비밀 숫자를 맞힌다. 숫자와 자리가 모두 맞으면 S(스트라이크), 숫자만 맞으면 B(볼)다.
   방식 둘: all 모두가 한꺼번에 적고 결과를 다 같이 본다. 먼저 맞힌 사람이 점수를 얻는다. rag 라그가 정한 숫자를 추랑이들이 차례로 한 명씩 말해서 맞힌다.
   비밀 숫자는 라그 화면만 안다. 밝혀질 때까지 소식(state)에도 나오지 않는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now } = K;
const SET = 40000, TIME = 32000, TURN = 24000, OPEN = 2600, END = 6000, X = 8, W = 430, PX = 446, PW = 186;
const judge = (code, g) => { let s = 0, b = 0; for (let k = 0; k < code.length; k++) if (g[k] === code[k]) s++; else if (code.includes(g[k])) b++; return [s, b]; }, fair = (g, n) => typeof g === 'string' && g.length === n && /^[1-9]+$/.test(g) && new Set(g).size === n, make1 = n => Array.from({ length: 9 }, (_, i) => String(i + 1)).sort(() => Math.random() - .5).slice(0, n).join('');

function make(A) {
  const rag = A.o.mode === 'rag', len = A.o.len, most = rag ? (len > 3 ? 11 : 9) : 9, score = new Map();
  // ph 'set' 라그가 정하는 중 'guess' 적는 중 'open' 결과 'end' 이번 숫자 끝. log [몇째 차례, 누가, 숫자, S, B], sent 이번 차례에 적은 사람
  let i = -1, ph = '', until = 0, code = '', turn = 0, log = [], sent = new Set(), hold = new Map(), who = 0, line = [], won = [], word = '', mine = '', put = false, done = false, note = '', openAt = 0;
  const span = () => (rag ? TURN : TIME), writes = () => ph === 'set' ? A.host : ph === 'guess' && A.play && !put && (rag ? who === A.me && !A.host : true), wrong = () => { const out = new Set(); for (const [, , g, s, b] of log) if (!s && !b) for (const v of g) out.add(v); return out; };

  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) { if (i + 1 >= A.o.n || !A.players().length) { done = true; return; } i++; code = ''; log = []; won = []; turn = 0; word = mine = note = ''; put = false; if (rag) { ph = 'set'; until = T + SET; A.loud('ready', .6); A.dirty(); } else { code = make1(len); go(T); } }
  function go(T) {
    turn++; ph = 'guess'; until = T + span(); sent = new Set(); hold = new Map(); mine = ''; put = false; if (rag) { const all = A.players(); if (!all.length) { done = true; return; } line = line.filter(no => all.includes(no)); if (!line.length) line = all.slice(); who = line.shift(); } A.loud('turn', .6); A.dirty();
  }
  function take(no, g) { if (ph !== 'guess' || sent.has(no) || !fair(g, len) || rag && no !== who) return; sent.add(no); hold.set(no, g); A.sfx('move', .5); A.dirty(); }
  function open(T) {
    const rows = [...hold].map(([no, g]) => [turn, no, g, ...judge(code, g)]).sort((a, b) => b[3] * 10 + b[4] - a[3] * 10 - a[4]); log = [...rows, ...log]; won = rows.filter(o => o[3] === len).map(o => o[1]); openAt = now(); if (!rows.length) note = rag ? K.short(A.name(who), 7) + ' 님은 넘어가요' : '아무도 적지 않았어요'; else note = '';
    if (won.length || turn >= most) { word = code; for (const no of won) score.set(no, (score.get(no) || 0) + (rag ? 3 : Math.max(1, 6 - turn))); if (rag && won.length) { for (const no of A.players()) if (!won.includes(no)) score.set(no, (score.get(no) || 0) + 1); } else if (rag) score.set(0, (score.get(0) || 0) + 3); ph = 'end'; until = T + END; A.loud(won.length ? 'correct' : 'reveal'); } else { ph = 'open'; until = T + OPEN + (rag ? 0 : Math.min(3000, rows.length * 260)); A.loud('page', .8); } A.dirty();
  }
  function submit() { if (!writes() || mine.length < len) { A.sfx('wrong', .4); return; } A.sfx('piece', .7); if (ph === 'set') { code = mine; mine = ''; go(A.t()); return; } put = true; if (A.host) take(0, mine); else A.send('g', i, turn, mine); }
  function add(v) { if (!writes()) return; if (mine.includes(v)) { mine = mine.replace(v, ''); A.sfx('move', .5); return; } if (mine.length >= len) { A.sfx('wrong', .3); return; } mine += v; A.sfx('move', .7); } const back = () => { if (writes() && mine) { mine = mine.slice(0, -1); A.sfx('move', .5); } };
  return {
    free: () => false, get over() { return A.host && done; }, start() { if (A.host) next(A.t()); },
    tick(T) {
      if (!A.host || done || !ph) return; const all = A.players(); if (!all.length && T > 1500) { done = true; return; }
      if (ph === 'set') { if (T > until) { code = make1(len); mine = ''; note = '저절로 정해진 숫자예요'; go(T); } } else if (ph === 'guess') { if (rag ? sent.has(who) || !all.includes(who) : [0, ...all].every(no => sent.has(no))) until = Math.min(until, T + 500); if (T > until + 450) open(T); } else if (T > until) { if (ph === 'end') next(T); else go(T); }
    },
    key(code1, on, again) { const n = /^(?:Digit|Numpad)([1-9])$/.exec(code1); if (n) { if (on && !again) add(n[1]); return true; } if (code1 === 'Backspace') { if (on) back(); return true; } if (code1 === 'Enter' || code1 === 'NumpadEnter' || code1 === 'Space') { if (on && !again) submit(); return true; } return false; },
    hear(no, [k, a, b, g]) { if (k === 'g' && a === i && b === turn && A.players().includes(no)) take(no, g); }, left(no) { sent.delete(no); hold.delete(no); score.delete(no); },
    state: () => ({ i, p: ph, u: Math.round(until), t: turn, l: log.slice(0, 60), d: [...sent], w: who, o: won, c: word, s: [...score], z: note }),
    ...(A.host ? {} : { state(d) {
      if (d.i !== i || d.t !== turn) { mine = ''; put = false; } if (d.p !== ph && (d.p === 'open' || d.p === 'end')) openAt = now(); if (d.p === 'guess' && rag && d.w === A.me && A.play && (ph !== 'guess' || who !== A.me)) A.sfx('ready', .8); i = d.i; ph = d.p; until = d.u; turn = d.t; log = d.l || []; sent = new Set(d.d || []); if (put) sent.add(A.me); who = d.w; won = d.o || []; word = d.c || ''; note = d.z || ''; score.clear(); for (const [no, n] of d.s || []) score.set(no, n);
    } }),
    draw(c, T) {
      const t = now(), left = most - turn + (ph === 'guess' || ph === 'set' ? 1 : 0); K.back(c, 'bg_board'); K.strip(c, A, '숫자 야구 ' + Math.max(1, i + 1) + ' / ' + A.o.n, ph === 'guess' || ph === 'set' ? until - T : undefined, ph === 'set' ? SET : span(), { mid: ph === 'open' ? turn + '번째 결과' : '' });
      // 지금까지 적은 숫자와 결과
      K.plate(c, X, 28, W, 326, 'rgba(12,16,36,.84)', 9); K.text(c, '숫자와 자리가 모두 맞으면 S, 숫자만 맞으면 B, 하나도 없으면 아웃', X + W / 2, 43, 9.8, C.soft, 'center', .2); let y = 51, seen = 0; const cols = rag ? 2 : 3, w = (W - 12) / cols;
      for (let n = turn; n > 0 && y < 330; n--) {
        const rows = log.filter(o => o[0] === n); if (!rows.length) { if (n === turn && ph === 'guess') { K.text(c, n + '번째 · ' + (rag ? A.name(who) + ' 님 차례' : sent.size + '명이 적었어요'), X + 12, y + 11, 10.6, C.mint, 'left', .2); y += 17; } continue; } K.text(c, n + '번째', X + 12, y + 11, 10.6, C.amber, 'left', .2); y += 15;
        rows.forEach(([, no, g, s, b], k) => { const x = X + 6 + k % cols * w, yy = y + Math.floor(k / cols) * 21; if (yy > 332) return; const fresh = n === turn && (ph === 'open' || ph === 'end') && t - openAt < 1200, hit = s === len; K.plate(c, x + 1, yy, w - 3, 19, hit ? '#7a5a1f' : no === A.me && A.play ? '#2b4a55' : fresh ? '#33447e' : '#222c55', 6); K.face(c, A, no, x + 12, yy + 9.5, 17); K.text(c, [...g].join(' '), x + 26, yy + 14.2, 12.6, hit ? C.amber : C.ivory, 'left', .2); K.text(c, hit ? '정답!' : s || b ? (s ? s + 'S ' : '') + (b ? b + 'B' : '') : '아웃', x + w - 9, yy + 14, 11, hit ? C.amber : s ? '#ffd08a' : b ? C.green : C.dim, 'right', .2); }); y += Math.ceil(rows.length / cols) * 21 + 3; seen++;
      }
      if (!seen && ph !== 'set') { K.text(c, '비밀 숫자 ' + '● '.repeat(len).trim(), X + W / 2, 176, 24, C.amber, 'center', .2); K.text(c, '1부터 9까지의 서로 다른 숫자 ' + (len > 3 ? '네' : '세') + ' 개예요', X + W / 2, 206, 12.4, C.ivory, 'center', .2); }
      if (ph === 'set') { K.text(c, A.host ? '추랑이들이 맞힐 숫자를 정하세요' : '라그가 숫자를 정하고 있어요', X + W / 2, 186, 18, C.amber, 'center', .22); if (A.host) K.text(c, '정하고 나면 화면에 나오지 않아요', X + W / 2, 212, 11.6, C.soft, 'center', .2); }
      if (ph === 'end') { const age = t - openAt, big = age < 160 ? 1.2 - age / 800 : 1; K.panel(c, X + 65, 128, 300, 104); K.text(c, '비밀 숫자', X + W / 2, 152, 11.4, C.soft, 'center', .2); K.text(c, [...word].join(' '), X + W / 2, 190, 34 * big, C.amber, 'center', .2); K.text(c, won.length ? (won.length > 1 ? won.length + '명이 함께 맞혔어요!' : K.who(A, won[0]) + ' 맞혔어요!') : rag ? '못 맞혀서 라그가 이겼어요' : '아무도 못 맞혔어요', X + W / 2, 218, 13.4, won.length ? C.mint : C.ivory, 'center', .2); }
      // 오른쪽: 내가 적는 칸과 숫자 단추
      const can = writes(), out = wrong(); K.panel(c, PX, 28, PW, 206); K.text(c, ph === 'set' ? '비밀 숫자' : '내가 적은 숫자', PX + PW / 2, 47, 10.4, C.soft, 'center', .2); for (let k = 0; k < len; k++) { const x = PX + PW / 2 + (k - (len - 1) / 2) * 36, on = k === mine.length && can; K.plate(c, x - 16, 54, 32, 34, put ? '#2b4a55' : '#1a2145', 7); if (on) { c.strokeStyle = C.mint; c.lineWidth = 2; c.beginPath(); c.roundRect(x - 15, 55, 30, 32, 6); c.stroke(); } if (mine[k]) K.text(c, mine[k], x, 80, 24, put ? C.mint : C.amber, 'center', .2); }
      for (let n = 1; n <= 9; n++) { const v = String(n), x = PX + 14 + (n - 1) % 3 * 54, yy = 95 + Math.floor((n - 1) / 3) * 34; A.ui.button('num' + v, v, x, yy, 50, 31, () => add(v), { size: 17, off: !can, on: mine.includes(v), color: out.has(v) ? '#6f7898' : '' }); }
      A.ui.button('back', '지우기', PX + 14, 199, 66, 27, back, { size: 11, off: !can || !mine }); A.ui.main('ok', put ? '적었어요' : ph === 'set' ? '정하기' : '적기', PX + 86, 199, 86, 27, submit, { size: 13, off: !can || mine.length < len });
      const say = note && (ph === 'open' || turn < 2) ? note : ph === 'guess' && rag && A.play && who === A.me && !A.host ? '내 차례예요! 숫자를 적으세요' : rag && ph === 'guess' ? '남은 기회 ' + left + '번' : ''; if (say) K.text(c, K.short(say, 24), PX + PW / 2, 248, 9.8, C.amber, 'center', .24);
      const rows = [0, ...A.players()].map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: (ph === 'guess' && sent.has(o.no) ? '적음  ' : '') + o.n + '점' })); K.ranks(c, A, PX, 254, PW, 102, rows, { title: '점수', step: 19 });
    },
    result() { const rows = [0, ...A.players()].map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]); return { title: rows[0][1] ? M.first(A, rows[0][0]) : '아무도 못 맞혔어요', list: rows.map(([no, n]) => [no, n + '점']) }; },
  };
}
M.GAMES.bulls = { art: [], make };
})();
