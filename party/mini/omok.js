/* 오목. 라그가 상대를 고른다: 추랑이 모두와(눌러서 투표하고 표가 가장 많은 자리에 둔다) 또는 뽑힌 한 명과.
   판과 차례, 표 세기, 이긴 사람은 라그 화면이 정한다. 시청자 화면은 누른 자리만 보낸다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K, { TEXT } = M.DATA;
const N = 15, X = 12, Y = 27, SIZE = 329, S = 21, EDGE = (SIZE - S * (N - 1)) / 2, DIR = [[1, 0], [0, 1], [1, 1], [1, -1]];
const spot = i => [X + EDGE + i % N * S, Y + EDGE + Math.floor(i / N) * S];
const at = (x, y) => { const a = Math.round((x - X - EDGE) / S), b = Math.round((y - Y - EDGE) / S); return a >= 0 && a < N && b >= 0 && b < N && Math.hypot(x - spot(b * N + a)[0], y - spot(b * N + a)[1]) < 11 ? b * N + a : -1; };
// i에서 한 방향으로 -5~5칸을 읽는다. 1 내 돌, 0 빈칸, 2 막힘
function line(board, i, [dx, dy], who) { const x = i % N, y = Math.floor(i / N), out = []; for (let n = -5; n <= 5; n++) { const a = x + dx * n, b = y + dy * n, v = a < 0 || b < 0 || a >= N || b >= N ? 2 : board[b * N + a]; out.push(n === 0 ? 1 : v === 2 ? 2 : v < 0 ? 0 : v === who ? 1 : 2); } return out; }
// 그 자리에 두면 나란히 놓이는 돌들(다섯 개 이상이면)
function five(board, i, who) { for (const d of DIR) { const row = [i]; for (const s of [1, -1]) for (let n = 1; ; n++) { const a = i % N + d[0] * n * s, b = Math.floor(i / N) + d[1] * n * s; if (a < 0 || b < 0 || a >= N || b >= N || board[b * N + a] !== who) break; row.push(b * N + a); } if (row.length >= 5) return row; } return null; }
// 열린 3: 한 개를 더 두면 양 끝이 빈 4가 되는 줄
function openThree(row) {
  for (let p = 1; p < 10; p++) {
    if (row[p] !== 0) continue;
    const r = row.slice(); r[p] = 1; let a = 5, b = 5;
    while (a > 0 && r[a - 1] === 1) a--; while (b < 10 && r[b + 1] === 1) b++;
    if (b - a === 3 && p >= a && p <= b && a > 0 && b < 10 && r[a - 1] === 0 && r[b + 1] === 0) return true;
  }
  return false;
}
const banned = (board, i, who) => !five(board, i, who) && DIR.filter(d => openThree(line(board, i, d, who))).length > 1;

function make(A) {
  const board = Array(N * N).fill(-1), turnTime = A.o.time * 1000, solo = A.o.mode === 'one';
  // 라그 화면만 고친다. turn 0 라그 1 추랑이, foe 1:1로 두는 사람, hands 손 든 사람, won 이긴 쪽
  let moves = [], turn = A.o.first === 'them' ? 1 : 0, until = 0, foe = 0, hands = [], won = -1, row = [], wonAt = 0, note = '', noteAt = 0, passes = 0, tied = false, votes = new Map(), mine = -1, warnAt = -1e9, tellAt = 0, told = '', began = false, page = 0;
  const dark = () => (A.o.first === 'them' ? 1 : 0);                             // 먼저 두는 쪽이 검은 돌
  const count = () => { const n = new Map(); for (const i of votes.values()) n.set(i, (n.get(i) || 0) + 1); return n; };
  const say = text => { note = text; noteAt = A.now(); };
  function pass() { turn = 1 - turn; votes.clear(); until = A.now() + turnTime; A.dirty(); }
  function place(i, who) {
    row = five(board, i, who) || []; board[i] = who; moves.push([i, who]); passes = 0; A.loud('stone');
    if (row.length) { won = who; wonAt = A.now(); A.dirty(); return; }
    if (moves.length >= N * N) { won = 2; wonAt = A.now(); A.dirty(); return; }
    pass();
  }
  // 가장 표가 많은 자리에 둔다. 표가 같으면 그중 하나를 뽑는다
  function close() {
    const n = count(), best = Math.max(0, ...n.values()), list = [...n].filter(([, v]) => v === best).map(([i]) => i);
    if (!list.length) { say(solo ? '시간이 다 되어 차례가 넘어가요' : '아무도 고르지 않아 차례가 넘어가요'); skip(); return; }
    if (list.length > 1) say('표가 같아서 하나를 뽑았어요'); place(list[Math.floor(Math.random() * list.length)], 1);
  }
  function skip() { if (++passes >= 4) { won = 2; wonAt = A.now(); A.dirty(); return; } pass(); }
  function choose(no) { if (foe || !A.people().includes(no)) return; foe = no; hands = []; until = A.now() + turnTime; say(A.name(no) + ' 님과 둬요'); A.loud('ready'); A.dirty(); }
  const mayVote = () => A.play && turn === 1 && won < 0 && (!solo || foe === A.me);
  function warn(text) { warnAt = now(); warn.text = text; A.sfx('wrong', .7); }
  const waiting = () => solo && !foe;
  return {
    get acts() { return waiting() ? [] : ['point', 'sit']; },
    // 1:1에서는 뽑히지 않은 사람이 구경하는 사람이다
    free: no => solo && !!foe && foe !== no,
    start() { began = true; if (A.host) { until = A.now() + turnTime; A.dirty(); } },
    tick() {
      if (!A.host || !began || won >= 0 || waiting()) return;
      const t = A.now();
      if (turn === 1 && !solo && votes.size && votes.size >= A.players().length && until > t + 1100) { until = t + 1100; A.dirty(); }      // 모두 골랐으면 바로 둔다
      if (t > until + (turn ? 350 : 0)) { if (turn) close(); else { say('시간이 다 되어 차례가 넘어가요'); skip(); } }
      if (now() - tellAt > Math.max(330, A.gap() * 1.5)) { const v = [...count()], s = JSON.stringify(v); if (s !== told) { told = s; tellAt = now(); A.say({ v }); } }
    },
    down(x, y) {
      const i = at(x, y);
      if (i < 0 || board[i] >= 0 || won >= 0 || waiting()) return;
      if (A.host) { if (turn) return; if (banned(board, i, 0)) { warn('3·3은 둘 수 없어요'); return; } place(i, 0); return; }
      if (!mayVote()) return;
      if (banned(board, i, 1)) { warn('3·3은 둘 수 없어요'); return; }
      mine = i; A.send('v', i); A.sfx('move', .9);
    },
    hear(no, [k, i]) {
      if (k === 'h' && waiting()) { hands = hands.includes(no) ? hands.filter(n => n !== no) : [...hands, no]; A.sfx('pop_up', .7); A.dirty(); }
      if (k === 'v' && turn === 1 && won < 0 && (!solo || no === foe) && Number.isInteger(i) && board[i] === -1 && !banned(board, i, 1)) { if (solo) { place(i, 1); return; } votes.set(no, i); }
    },
    left(no) { votes.delete(no); hands = hands.filter(n => n !== no); if (no === foe && won < 0) { foe = 0; say('상대가 나갔어요. 다시 골라 주세요'); } A.dirty(); },
    state: () => ({ m: moves.map(([i, w]) => (i * 2 + w).toString(36).padStart(2, '0')).join(''), t: turn, u: Math.round(until), f: foe, h: hands, w: won, l: row, n: note && A.now() - noteAt < 5000 ? note : '' }),
    // 시청자 화면은 라그 화면이 알려 준 판을 그대로 옮긴다
    ...(A.host ? {} : { state(d) {
      const was = moves.length, m = String(d.m || ''); board.fill(-1); moves = [];
      for (let i = 0; i + 1 < m.length; i += 2) { const v = parseInt(m.slice(i, i + 2), 36); if (v >= 0 && v < N * N * 2) { board[v >> 1] = v & 1; moves.push([v >> 1, v & 1]); } }
      if (turn !== d.t || was !== moves.length) { mine = -1; votes.clear(); if (d.t === 1 && d.w < 0 && A.play && (!d.f || d.f === A.me)) A.sfx('turn', .6); }
      if (d.w >= 0 && won < 0) wonAt = A.now(); turn = d.t; until = d.u; foe = d.f; hands = d.h || []; won = d.w; row = d.l || []; if (d.n !== note) { note = d.n || ''; noteAt = A.now(); }
    } }),
    fast(d) { if (Array.isArray(d.v)) { votes = new Map(); let n = 0; for (const [i, v] of d.v) for (let k = 0; k < v && k < 99; k++) votes.set('v' + n++, i); } },
    draw(c, t) {
      const T = A.now(), hot = at(A.P.x, A.P.y), my = A.host ? turn === 0 : mayVote(), stone = w => (w === dark() ? 0 : 1);
      K.back(c, 'bg_board'); K.cell(c, 'board', 0, X, Y, SIZE, SIZE);
      c.strokeStyle = 'rgba(74,43,20,.8)'; c.lineWidth = 1; c.beginPath();
      for (let i = 0; i < N; i++) { const a = X + EDGE + i * S, b = Y + EDGE + i * S, far = S * (N - 1); c.moveTo(a, Y + EDGE); c.lineTo(a, Y + EDGE + far); c.moveTo(X + EDGE, b); c.lineTo(X + EDGE + far, b); } c.stroke();
      c.fillStyle = 'rgba(74,43,20,.9)'; for (const [a, b] of [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]]) { c.beginPath(); c.arc(X + EDGE + a * S, Y + EDGE + b * S, 2.2, 0, 7); c.fill(); }
      board.forEach((w, i) => { if (w >= 0) { const [x, y] = spot(i); K.cell(c, 'stone', stone(w), x - 10.5, y - 10.5, 21, 21); } });
      if (moves.length) { const [x, y] = spot(moves[moves.length - 1][0]); K.cell(c, 'stone', 2, x - 10, y - 10, 20, 20); }
      const n = count(), best = Math.max(0, ...n.values());
      if (turn === 1 && won < 0 && !solo) for (const [i, v] of n) { const [x, y] = spot(i); K.cell(c, 'stone', stone(1), x - 10.5, y - 10.5, 21, 21, { alpha: v === best ? .8 : .5 }); K.text(c, String(v), x, y + 4, 11, v === best ? C.amber : C.ivory, 'center', .36); }
      if (mine >= 0 && turn === 1 && won < 0) { const [x, y] = spot(mine); c.strokeStyle = C.mint; c.lineWidth = 2; c.beginPath(); c.arc(x, y, 11.4, 0, 7); c.stroke(); }
      if (my && won < 0 && !waiting() && hot >= 0 && board[hot] < 0) { const [x, y] = spot(hot), no = banned(board, hot, A.host ? 0 : 1); A.ui.cursor = 'pointer'; if (no) K.text(c, '3·3', x, y + 4, 10, C.red, 'center', .36); else K.cell(c, 'stone', stone(A.host ? 0 : 1), x - 10.5, y - 10.5, 21, 21, { alpha: .55 }); }
      if (won === 0 || won === 1) row.forEach((i, k) => { const [x, y] = spot(i), up = Math.abs(Math.sin((T - wonAt) / 190 - k * .5)) * 3.4; K.cell(c, 'stone', stone(won), x - 12, y - 12 - up, 24, 24); });
      if (now() - warnAt < 1300) { K.plate(c, X + SIZE / 2 - 76, Y + SIZE / 2 - 17, 152, 34, 'rgba(12,16,36,.92)', 17); K.text(c, warn.text, X + SIZE / 2, Y + SIZE / 2 + 5, 13, C.red, 'center', .2); }
      // 오른쪽: 누구 차례인가
      K.strip(c, A, '오목', undefined, 0, { mid: solo && foe ? '라그 대 ' + A.name(foe) : solo ? '' : '라그 대 추랑이 모두' });
      K.panel(c, 352, 27, 280, 329);
      const them = solo && foe ? [foe] : A.players().slice(0, 7), who = [['라그', 0], [solo && foe ? A.name(foe) : '추랑이들', 1]];
      who.forEach(([name, w], i) => {
        const y = 44 + i * 62, on = turn === w && won < 0 && !waiting(); K.plate(c, 366, y, 252, 54, on ? 'rgba(164,218,203,.24)' : 'rgba(12,16,36,.5)', 9);
        K.cell(c, 'stone', stone(w), 374, y + 16, 22, 22); if (w) them.forEach((no, k) => K.person(c, A.look(no), 420 + k * Math.min(20, 96 / them.length), y + 47, on ? 4 + Math.floor(now() / 240 + k) % 2 : 0, .8)); else K.ragFace(c, 422, y + 27, 46);
        K.text(c, name, 610, y + 24, 13, on ? C.mint : C.ivory, 'right', .2); K.text(c, on ? '둘 차례' : '', 610, y + 42, 10.4, C.amber, 'right', .2);
      });
      if (waiting()) { pickFoe(c); return; }
      const left = clamp((until - T) / turnTime, 0, 1);
      if (won < 0) {
        K.plate(c, 370, 178, 244, 11, '#2a3560', 5.5); if (left > .02) K.plate(c, 370, 178, Math.max(11, 244 * left), 11, left < .3 ? '#ff8d78' : '#8fe3c4', 5.5);
        K.text(c, Math.ceil(Math.max(0, until - T) / 1000) + '초', 492, 211, 17, left < .3 ? C.red : C.ivory, 'center', .25);
        const text = A.host ? turn ? solo ? A.name(foe) + ' 님이 두는 중이에요' : '추랑이들이 투표하고 있어요 · ' + votes.size + '표' : '둘 자리를 누르세요' : !A.play ? '' : turn ? solo && foe !== A.me ? A.name(foe) + ' 님이 두는 중이에요' : mine >= 0 ? solo ? '두었어요' : '골랐어요. 시간 안에 바꿀 수 있어요' : solo ? '둘 자리를 누르세요' : '둘 자리를 눌러 투표하세요' : '라그가 두는 중이에요';
        K.text(c, text, 492, 236, 12, my ? C.mint : C.soft, 'center', .2);
        K.text(c, note && T - noteAt < 4000 ? note : '', 492, 262, 11, C.amber, 'center', .2);
        K.block(c, '다섯 개를 먼저 나란히 만들면 이겨요. 3·3 자리에는 둘 수 없어요.', 492, 312, 9.8, 236, { color: C.dim, align: 'center' });
      } else K.text(c, won === 2 ? '비겼어요' : won ? '추랑이가 이겼어요!' : '라그가 이겼어요!', 492, 226, 20, C.amber, 'center', .25);
    },
    get over() { return A.host && won >= 0 && A.now() - wonAt > 2600; },
    result() {
      const all = solo ? [foe].filter(Boolean) : A.players(), text = won === 2 ? '비김' : '';
      const pay = win => (won === 2 ? 2 : win ? (solo ? 5 : 3) : solo ? 2 : 1), them = all.map(no => [no, text || (won === 1 ? '이김' : '짐'), pay(won === 1)]), rag = [0, text || (won === 0 ? '이김' : '짐'), pay(won === 0)];
      return { title: won === 2 ? '비겼어요' : won ? (solo ? A.name(foe) + ' 님이 이겼어요' : '추랑이들이 이겼어요') : '라그가 이겼어요', list: won === 1 ? [...them, rag] : [rag, ...them] };
    },
  };
  // 1:1 상대 고르기
  function pickFoe(c) {
    K.text(c, A.host ? TEXT.whoAsk : '라그와 한 판 둘 사람?', 492, 190, 14, C.ivory, 'center', .2);
    const per = 6, pages = Math.max(1, Math.ceil(hands.length / per)); page = Math.min(page, pages - 1);
    if (A.host) {
      hands.slice(page * per, page * per + per).forEach((no, i) => { const x = 368 + i % 2 * 126, y = 202 + Math.floor(i / 2) * 32; A.ui.button('foe' + no, '    ' + A.name(no), x, y, 122, 28, () => choose(no), { size: 9.8 }); K.person(c, A.look(no), x + 16, y + 26, 0, .56); });
      if (!hands.length) K.text(c, TEXT.noHand, 492, 236, 11, C.soft, 'center', .2);
      const list = A.players(); A.ui.main('anyone', '아무나 뽑기', 400, 318, 124, 26, () => { const from = hands.length ? hands : list; if (from.length) choose(from[Math.floor(Math.random() * from.length)]); }, { off: !list.length, size: 11.5 });
      if (pages > 1) A.ui.button('more', '다음 쪽', 530, 319, 62, 24, () => { page = (page + 1) % pages; }, { size: 9.4 });
    } else {
      const up = hands.includes(A.me); if (A.play) A.ui.main('hand', up ? '손 내리기' : TEXT.hand, 418, 214, 148, 36, () => A.send('h'), { size: 15 });
      K.text(c, '손 든 사람 ' + hands.length + '명', 492, 276, 11.5, C.soft, 'center', .2);
    }
  }
}
M.GAMES.omok = { art: ['board', 'stone'], make };
})();
