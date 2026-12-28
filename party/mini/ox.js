/* OX 퀴즈. 문제를 보고 O 천이나 X 천으로 뛰어간다. 시간이 다 되면 그 자리에 서 있는 것이 답이다.
   문제와 답, 누가 틀렸는지는 라그 화면이 정한다. 답은 시간이 다 된 뒤에야 알린다. 사람들이 뛰어가는 모습은 화면마다 따로 그린다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const TIME = 11000, WAIT = 1350, SHOW = 5200, MOST = 12, SCORED = 8, WIDE = 290, TALL = 193, TOP = 146, MID = [166, 474];
const used = new Set();                                                             // 한 번 나온 문제는 다 떨어질 때까지 다시 내지 않는다
function draws() { const { QUIZ } = M.DATA; if (used.size > QUIZ.length - 14) used.clear(); let i; do i = Math.floor(Math.random() * QUIZ.length); while (used.has(i)); used.add(i); return QUIZ[i]; }

function make(A) {
  const own = A.o.src === 'rag', score = new Map(), out = new Map(), crowd = K.crowd(.3), count = A.o.mode === 'score' ? SCORED : MOST;
  // ph: ask 라그가 문제를 적는 중, q 고르는 중, lock 늦게 온 답을 기다리는 중, show 정답. pick {번호: 1(O) 또는 2(X)}
  let ph = '', i = -1, until = 0, quiz = null, pick = new Map(), wrong = new Set(), text = '', field = false, done = false, showAt = 0, mine = 0, seats = [], note = '', noteAt = -1e9;
  const everyone = () => (own ? A.players() : [0, ...A.players()]), alive = () => everyone().filter(no => !out.has(no)), runs = () => (ph === 'q' && A.play && !(own && A.host) && !out.has(A.me));
  const drop = () => { if (field) { field = false; A.field?.(null); } };

  // ---------- 차례(라그 화면) ----------
  function next(T) {
    i++; pick = new Map(); wrong = new Set(); mine = 0; const left = alive();
    if (i >= count || A.o.mode === 'out' && (left.length < 1 || i > 0 && left.length < 2 && everyone().length > 1)) { done = true; return; }
    if (own) { ph = 'ask'; quiz = null; text = ''; until = 0; } else open(draws(), T);
  }
  function open(q, T) { quiz = q; ph = 'q'; until = T + TIME; drop(); A.loud('ready', .8); }
  function reveal(T) {
    const all = alive(); for (const no of all) if (pick.get(no) !== (quiz[0] === 'O' ? 1 : 2)) wrong.add(no); else score.set(no, (score.get(no) || 0) + 1);
    if (A.o.mode === 'out') { if (wrong.size === all.length && all.length > 1) say('모두 틀려서 아무도 탈락하지 않아요'); else for (const no of wrong) out.set(no, i); }
    ph = 'show'; until = T + SHOW; A.loud(wrong.size === all.length ? 'wrong' : 'correct');
  }
  const say = s => { note = s; noteAt = A.t(); };
  function write(s) { s = String(s).trim().slice(0, 60); if (s) { text = s; A.sfx('move'); } }
  function choose(v) { if (!runs() || mine === v) return; mine = v; pick.set(A.me, v); if (!A.host) A.send('c', i, v); A.sfx('pop_up', .6); }

  // ---------- 자리 ----------
  function place() {
    for (const no of everyone()) if (!seats.includes(no)) seats.push(no);
    const side = [[], [], []]; for (const no of seats) if (everyone().includes(no)) { const v = out.has(no) && !(ph === 'show' && out.get(no) === i) ? -1 : pick.get(no) || 0; if (v >= 0) side[v].push(no); else crowd.drop(no); }
    side.forEach((list, v) => list.forEach((no, k) => {
      const cols = v ? 7 : 21, rows = Math.ceil(list.length / cols), row = Math.floor(k / cols), here = Math.min(cols, list.length - row * cols), gap = v ? Math.min(37, 238 / Math.max(1, here)) : Math.min(29, 600 / Math.max(1, here));
      const x = (v ? MID[v - 1] : 320) + (k % cols - (here - 1) / 2) * gap + (row % 2 ? 8 : 0), y = v ? TOP + 108 + (row - (rows - 1) / 2) * 34 : 352; crowd.go(no, x, y, !crowd.get(no));
    }));
    crowd.tick();
  }
  return {
    free: no => out.has(no), start() { if (A.host) next(A.t()); }, stop: drop,
    tick(T) {
      if (!A.host || done) return;
      if (!A.players().length && T > 1500) { done = true; return; }
      if (ph === 'ask') { const want = !text; if (want !== field) { field = want; A.field?.(want ? { x: 120, y: 74, w: 400, h: 30, hint: '문제를 적고 Enter (예: 라그는 오늘 라면을 먹었다)', max: 60 } : null, write); } return; }
      if (ph === 'q') { const all = alive(); if (all.length && all.every(no => pick.has(no))) until = Math.min(until, T + 2600); if (T > until) { ph = 'lock'; until = T + WAIT; A.loud('drums', .7); } }
      else if (ph === 'lock' && T > until) reveal(T); else if (ph === 'show' && T > until) next(T);
    },
    down(x, y) { if (y > TOP - 8 && y < TOP + TALL + 6) choose(x < 320 ? 1 : 2); },
    key(code, on, again) { const v = { ArrowLeft: 1, KeyA: 1, KeyO: 1, ArrowRight: 2, KeyD: 2, KeyX: 2 }[code]; if (!v || code === 'KeyX' && ph !== 'q') return false; if (on && !again) choose(v); return true; },
    hear(no, [k, n, v]) { if (k === 'c' && n === i && (ph === 'q' || ph === 'lock') && (v === 1 || v === 2) && !out.has(no)) pick.set(no, v); },
    left(no) { pick.delete(no); out.delete(no); score.delete(no); crowd.drop(no); },
    state: () => ({ p: ph, i, u: Math.round(until), q: quiz ? quiz[1] : '', c: [...pick], o: [...out], s: [...score], w: [...wrong], a: ph === 'show' ? [quiz[0], quiz[2] || ''] : 0, z: A.t() - noteAt < SHOW ? note : '' }),
    ...(A.host ? {} : { state(d) {
      if (d.i !== i) mine = 0; pick = new Map(d.c || []); if (mine && (d.p === 'q' || d.p === 'lock')) pick.set(A.me, mine); out.clear(); for (const [no, n] of d.o || []) out.set(no, n); score.clear(); for (const [no, n] of d.s || []) score.set(no, n);
      wrong = new Set(d.w || []); if (d.p === 'show' && ph !== 'show') showAt = A.t(); ph = d.p; i = d.i; until = d.u; quiz = d.q ? [d.a ? d.a[0] : '', d.q, d.a ? d.a[1] : ''] : null; note = d.z || '';
    } }),
    draw(c, T) {
      const t = now(), show = ph === 'show'; if (A.host && show && showAt < until - SHOW - 50) showAt = T;
      K.back(c, 'bg_yard'); place();
      const right = show && quiz ? (quiz[0] === 'O' ? 1 : 2) : 0, hot = runs() && A.P.y > TOP - 8 && A.P.y < TOP + TALL + 6 && A.P.over ? (A.P.x < 320 ? 1 : 2) : 0; if (hot) A.ui.cursor = 'pointer';
      MID.forEach((x, k) => { const v = k + 1; K.cell(c, 'ox', k, x - WIDE / 2, TOP, WIDE, TALL, { alpha: right && right !== v ? .42 : 1 }); if (mine === v && runs() || hot === v) { c.strokeStyle = mine === v ? C.mint : 'rgba(247,240,222,.8)'; c.lineWidth = 3; c.beginPath(); c.roundRect(x - WIDE / 2 + 2, TOP + 5, WIDE - 4, TALL - 10, 12); c.stroke(); } });
      const list = [...crowd.all].filter(([no]) => everyone().includes(no)).sort((a, b) => a[1].y - b[1].y);
      for (const [no, o] of list) {
        const bad = show && wrong.has(no), good = show && !bad, fell = bad && out.has(no), u = T - showAt, cell = o.go ? 8 + Math.floor(t / 85 + no) % 6 : good ? 6 + Math.floor(t / 170 + no) % 2 : bad ? (u < 260 ? 29 : fell ? 31 : 38) : Math.floor(t / 260 + no) % 4;
        K.body(c, A, no, o.x, o.y, { cell, rag: good ? ['rag', 8] : bad ? ['rag', fell ? 7 : 9] : o.go ? K.stroll(1, 0, now()).rag : ['rag', 11], k: .92, dir: o.dir, alpha: fell ? clamp((SHOW - 900 - u) / 500, .25, 1) : 1, name: true }); K.says(c, A, no, o.x, o.y - 60);
      }
      head(c, T, right); const n = alive().length; K.strip(c, A, 'OX 퀴즈 ' + Math.max(1, Math.min(i + 1, count)) + ' / ' + count, ph === 'q' ? until - T : undefined, TIME, { mid: ph === 'lock' ? '정답은?' : '' });
      K.text(c, A.o.mode === 'out' ? '남은 사람 ' + n + '명' : (score.get(A.me) || 0) + '점', 552, 16, 10.4, C.amber, 'right', .2);
    },
    get over() { return A.host && done; },
    result() {
      const list = everyone(), key = no => (A.o.mode === 'out' ? (out.has(no) ? out.get(no) : 99) * 100 : 0) + (score.get(no) || 0), rows = list.slice().sort((a, b) => key(b) - key(a)), live = rows.filter(no => !out.has(no));
      return { title: A.o.mode === 'out' && live.length > 1 ? live.length + '명이 끝까지 남았어요' : M.first(A, rows[0]), list: rows.map(no => [no, (A.o.mode === 'out' ? (out.has(no) ? out.get(no) + 1 + '번 문제 탈락' : '끝까지 남음') : (score.get(no) || 0) + '문제 맞힘')]) };
    },
  };

  // ---------- 문제 판 ----------
  function head(c, T, right) {
    K.panel(c, 26, 28, 588, 112);
    if (ph === 'ask') {
      if (!A.host) { K.rag(c, 2, 96, 134, .44, { sheet: 'rag2' }); K.text(c, '라그가 문제를 내고 있어요', 336, 92, 18, C.ivory, 'center', .22); return; }
      if (!text) { K.text(c, 'O나 X로 답할 수 있는 문제를 적어 주세요', 320, 58, 13, C.amber, 'center', .22); A.ui.button('ready', '준비된 문제 내기', 262, 111, 116, 22, () => { A.sfx('move'); open(draws(), A.t()); }, { size: 9.6 }); return; }
      K.block(c, text, 320, 58, 14, 540, { align: 'center', color: C.ivory }); K.text(c, '정답은 무엇인가요?', 168, 121, 11.4, C.amber, 'center', .2);
      A.ui.main('isO', 'O', 236, 103, 84, 28, () => open(['O', text, ''], A.t()), { size: 17 }); A.ui.main('isX', 'X', 328, 103, 84, 28, () => open(['X', text, ''], A.t()), { size: 17 }); A.ui.button('redo', '다시 적기', 424, 105, 72, 24, () => { text = ''; }, { size: 9.6 }); return;
    }
    if (!quiz) return;
    const big = quiz[1].length > 30 ? 16 : 19, rows = K.lines(c, quiz[1], big, 540).length; K.text(c, '문제 ' + (i + 1), 320, 50, 10.4, C.amber, 'center', .2); K.block(c, quiz[1], 320, rows > 1 ? 72 : 82, big, 540, { align: 'center', gap: 1.34, edge: .24 });
    if (right) { const say1 = note || quiz[2]; K.text(c, '정답은 ' + quiz[0] + (say1 ? ' · ' + say1 : ''), 320, 126, say1.length > 38 ? 10.4 : 12, C.mint, 'center', .22); }
    else K.text(c, runs() ? (mine ? '골랐어요. 시간이 다 되기 전에는 바꿀 수 있어요' : '맞으면 O, 틀리면 X를 누르세요 (← →)') : out.has(A.me) && A.play || out.has(0) && A.host ? '탈락했어요. 구경하면서 남은 사람을 지켜보세요' : ph === 'lock' ? '정답은…' : '', 320, 126, 11, mine ? C.mint : C.soft, 'center', .2);
  }
}
M.GAMES.ox = { art: ['ox', 'rag', 'rag2', 'rag4'], make };
})();
