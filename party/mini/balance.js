/* 밸런스 게임. 둘 중 하나를 고르는 문제에서 라그가 무엇을 골랐을지 맞히거나(guess), 더 많은 사람이 고른 쪽에 서면(most) 점수를 얻는다.
   고른 것은 모두 고를 때까지 아무 화면에도 보이지 않는다. 문제와 고른 것은 라그 화면이 모은다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const TIME = 14000, LOCK = 1300, SHOW = 6200, WAIT = 12000, MID = [166, 474], TOP = 44, TALL = 128, RAG = 1500;      // RAG 추랑이들이 먼저 서고 라그가 나중에 걸어 나온다
const used = new Set();
function draws() { const { EITHER } = M.DATA; if (used.size > EITHER.length - 10) used.clear(); let i; do i = Math.floor(Math.random() * EITHER.length); while (used.has(i)); used.add(i); return EITHER[i]; }

function make(A) {
  const own = A.o.src === 'rag', guess = A.o.mode !== 'most', crowd = K.crowd(.34), score = new Map(); let i = -1, ph = '', until = 0, pair = null, picks = new Map(), chosen = new Set(), mine = 0, field = false, done = false, showAt = 0, rang = 0, seats = [];
  const everyone = () => [0, ...A.players()], drop = () => { if (field) { field = false; A.field?.(null); } };
  const winner = () => { if (guess) return picks.get(0) || 0; let a = 0, b = 0; for (const v of picks.values()) if (v === 1) a++; else b++; return a === b ? 3 : a > b ? 1 : 2; };      // 1 왼쪽 2 오른쪽 3 똑같이 나뉨

  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) { i++; if (i >= A.o.n || !A.players().length) { done = true; drop(); return; } picks = new Map(); chosen = new Set(); mine = 0; if (own) { ph = 'ask'; pair = null; } else open(draws(), T); }
  function open(q, T) { pair = q; ph = 'pick'; until = T + TIME; drop(); A.loud('ready', .7); }
  function write(s) { const at = String(s).split(/\s*[/|]\s*|\s+vs\.?\s+/i).map(v => v.trim().slice(0, 24)).filter(Boolean); if (at.length < 2) { A.sfx('wrong', .6); return; } open([at[0], at[1]], A.t()); }
  function reveal(T) { const w = winner(); for (const [no, v] of picks) if ((!guess || no) && (w === 3 || v === w)) score.set(no, (score.get(no) || 0) + 1); ph = 'show'; until = T + SHOW; showAt = T; }
  // ---------- 누른 것 ----------
  function choose(v) { if (ph !== 'pick' || !A.play || mine === v) return; mine = v; A.sfx('move', .8); if (A.host) { picks.set(0, v); chosen.add(0); } else { chosen.add(A.me); A.send('c', i, v); } }
  return {
    free: () => false, stop: drop, start() { if (A.host) next(A.t()); },
    tick(T) {
      if (ph === 'show' && rang !== i + 1 && T > showAt + (guess ? RAG + 900 : 900)) { rang = i + 1; const w = winner(); A.sfx(!A.play || w === 3 || picks.get(A.me) === w || A.host && guess ? 'correct' : 'wrong', .8); }
      if (!A.host || done || !ph) return;
      if (ph === 'ask') { if (!field) { field = true; A.field?.({ x: 110, y: 92, w: 420, h: 32, hint: '둘을 / 로 나누어 적고 Enter (예: 산으로 가기 / 바다로 가기)', max: 52 }, write); } return; }
      if (ph === 'pick') { if (picks.has(0) && A.players().every(no => picks.has(no))) until = Math.min(until, T + 900); if (T > until && (picks.has(0) || T > until + WAIT)) { if (!picks.has(0)) picks.set(0, 1 + Math.floor(Math.random() * 2)); ph = 'lock'; until = T + LOCK; A.loud('drums', .8); } }
      else if (ph === 'lock' && T > until) reveal(T); else if (ph === 'show' && T > until) next(T);
    },
    down(x, y) { if (y > TOP && y < TOP + TALL) choose(x < 320 ? 1 : 2); }, key(code, on, again) { const v = { ArrowLeft: 1, KeyA: 1, ArrowRight: 2, KeyD: 2 }[code]; if (!v) return false; if (on && !again) choose(v); return true; },
    hear(no, [k, n, v]) { if (k === 'c' && n === i && (ph === 'pick' || ph === 'lock') && (v === 1 || v === 2)) { picks.set(no, v); chosen.add(no); } },
    left(no) { picks.delete(no); chosen.delete(no); score.delete(no); crowd.drop(no); },
    state: () => ({ i, p: ph, u: Math.round(until), q: pair || 0, c: ph === 'show' ? [...picks] : [], d: [...chosen], s: [...score] }),
    ...(A.host ? {} : { state(d) {
      if (d.i !== i) mine = 0; if (d.p === 'show' && ph !== 'show') showAt = A.t(); i = d.i; ph = d.p; until = d.u; pair = d.q || null; picks = new Map(d.c || []); chosen = new Set(d.d || []); if (mine && ph === 'pick') chosen.add(A.me); score.clear(); for (const [no, n] of d.s || []) score.set(no, n);
    } }),
    draw(c, T) {
      const t = now(), show = ph === 'show', u = T - showAt, tell = show && u > (guess ? RAG + 900 : 900), w = tell ? winner() : 0; K.back(c, 'bg_yard'); K.strip(c, A, '밸런스 게임 ' + Math.max(1, Math.min(A.o.n, i + 1)) + ' / ' + A.o.n, ph === 'pick' ? Math.max(0, until - T) : undefined, TIME, { mid: ph === 'lock' ? '과연…' : '' });
      if (ph === 'ask') { K.panel(c, 60, 44, 520, 100); if (A.host) K.text(c, '둘 중 하나를 고르는 문제를 적어 주세요', 320, 76, 14, C.amber, 'center', .22); else K.text(c, '라그가 문제를 내고 있어요', 320, 100, 18, C.ivory, 'center', .22); if (A.host) A.ui.button('ready', '준비된 문제 내기', 508, 27, 122, 19, () => { A.sfx('move'); open(draws(), A.t()); }, { size: 9.4 }); }
      else if (pair) {
        const seen = !A.host || show, total = Math.max(1, picks.size); [1, 2].forEach(v => {
          const x = v === 1 ? 14 : 324, on = seen && mine === v, over = ph === 'pick' && A.play && A.P.over && A.P.y > TOP && A.P.y < TOP + TALL && A.P.x < 320 === (v === 1), dim = w && w !== 3 && w !== v; if (over) A.ui.cursor = 'pointer';
          c.save(); if (dim) c.globalAlpha *= .5; K.plate(c, x, TOP, 302, TALL, v === 1 ? (over || on ? '#3568c4' : '#28529e') : over || on ? '#cb4a55' : '#a53843', 12); if (on || w === v) { c.strokeStyle = w === v ? '#ffd08a' : C.mint; c.lineWidth = 3.4; c.beginPath(); c.roundRect(x + 2, TOP + 2, 298, TALL - 4, 11); c.stroke(); }
          const size = pair[v - 1].length > 16 ? 16 : 20, n = K.lines(c, pair[v - 1], size, 272).length, high = show ? 50 : 72; K.block(c, pair[v - 1], x + 151, TOP + high - (n - 1) * size * .66, size, 272, { align: 'center', gap: 1.32, color: '#fffdf6', edge: .22 });
          if (show) { let k = 0; for (const q of picks.values()) if (q === v) k++; const p = clamp((u - 200) / 700, 0, 1), rate = Math.round(k / total * 100 * p); K.plate(c, x + 20, TOP + 96, 262, 9, 'rgba(12,16,36,.5)', 4.5); if (rate > 1) K.plate(c, x + 20, TOP + 96, Math.max(9, 262 * rate / 100), 9, '#fffdf6', 4.5); K.text(c, k + '명', x + 151, TOP + 88, 13, '#fffdf6', 'center', .22); }
          else if (ph === 'pick') K.text(c, v === 1 ? '← 왼쪽' : '오른쪽 →', x + 151, TOP + 117, 9.6, 'rgba(255,253,246,.75)', 'center', .1); c.restore();
        });
        K.plate(c, 303, TOP + 48, 34, 28, '#10162e', 10); K.text(c, 'VS', 320, TOP + 67, 13, C.amber, 'center', 0);
      }
      place(T, show, u); const list = [...crowd.all].filter(([no]) => everyone().includes(no)).sort((a, b) => a[1].y - b[1].y);
      for (const [no, o] of list) {
        const v = picks.get(no), good = tell && v && (w === 3 || v === w), bad = tell && !good && !(guess && !no), cell = o.go ? 8 + Math.floor(t / 85 + no) % 6 : good ? 6 + Math.floor(t / 170 + no) % 2 : bad ? 39 : ph === 'pick' && chosen.has(no) ? 4 : Math.floor(t / 260 + no) % 4;
        K.body(c, A, no, o.x, o.y, { cell, rag: guess && show && tell ? ['rag2', v === 1 ? 3 : 16] : good ? ['rag', 8] : bad ? ['rag', 9] : o.go ? K.stroll(1, 0, now()).rag : chosen.has(no) ? ['rag', 5] : ['rag', 11], k: .88, dir: o.dir, name: true });
        if (ph === 'pick' && chosen.has(no)) { const y = o.y - (no ? 62 : 80); K.plate(c, o.x - 18, y - 9, 36, 13, '#8fe3c4', 6.5); K.text(c, '골랐음', o.x, y + 1, 8.4, C.ink, 'center', 0); } else if (good && (!guess || no) && u < SHOW - 600) K.text(c, '+1', o.x, o.y - 62, 12, C.amber, 'center', .3); else K.says(c, A, no, o.x, o.y - 58);
      }
      const s = ph === 'pick' ? (T > until ? '라그가 고르고 있어요' : A.host ? (mine ? '골랐어요. 시간이 다 되기 전에는 바꿀 수 있어요' : guess ? '← → 키로 고르세요. 무엇을 골랐는지는 화면에 드러나지 않아요' : '← → 키로, 더 많은 사람이 고를 것 같은 쪽을 고르세요') : !A.play ? '' : mine ? '골랐어요. 시간이 다 되기 전에는 바꿀 수 있어요' : guess ? '라그가 어느 쪽을 골랐을까요?' : '더 많은 사람이 고를 것 같은 쪽을 누르세요')
        : tell ? (w === 3 ? '똑같이 나뉘었어요. 모두 1점!' : guess ? '라그는 “' + pair[w - 1] + '” 쪽이에요' : '“' + pair[w - 1] + '” 쪽이 더 많아요') : '';
      if (s) { K.plate(c, 110, TOP + TALL + 7, 420, 23, 'rgba(12,16,36,.86)', 11); K.text(c, s, 320, TOP + TALL + 22.5, s.length > 32 ? 10.2 : 11.6, tell ? C.amber : mine ? C.mint : C.ivory, 'center', .2); }
      if (A.play && !(A.host && guess)) K.text(c, (score.get(A.me) || 0) + '점', A.host ? 552 : 628, 16, 11, C.amber, 'right', .2);
    },
    get over() { return A.host && done; },
    result() { const rows = (guess ? A.players() : everyone()).slice().sort((a, b) => (score.get(b) || 0) - (score.get(a) || 0)); return { title: M.first(A, rows[0]), list: rows.map(no => [no, (score.get(no) || 0) + '점']) }; },
  };
  // 고르는 동안은 아래에 모여 있고, 답이 나오면 고른 쪽으로 뛰어간다
  function place(T, show, u) {
    for (const no of everyone()) if (!seats.includes(no)) seats.push(no); const side = [[], [], []];
    for (const no of seats) { if (!everyone().includes(no)) { crowd.drop(no); continue; } const v = show && picks.has(no) && (no || !guess || u > RAG) ? picks.get(no) : 0; side[v].push(no); }
    side.forEach((list, v) => list.forEach((no, k) => { const cols = v ? 7 : 12, row = Math.floor(k / cols), n = Math.min(cols, list.length - row * cols), gap = v ? Math.min(42, 270 / n) : Math.min(50, 580 / n); crowd.go(no, (v ? MID[v - 1] : 320) + (k % cols - (n - 1) / 2) * gap + (row % 2 ? 10 : 0), 346 - row * 40, !crowd.get(no)); })); crowd.tick();
  }
}
M.GAMES.balance = { art: ['rag', 'rag2', 'rag4'], make };
})();
