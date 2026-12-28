/* 참참참. "참, 참, 참!" 셋째 박자에 라그는 한쪽을 가리키고 추랑이들은 고개를 돌린다. 라그가 가리킨 쪽을 본 추랑이는 기회를 하나 잃고, 기회가 없으면 탈락한다. 판이 갈수록 박자가 빨라진다.
   왼쪽과 오른쪽은 모두 화면에서 보이는 쪽이다. 고른 쪽은 셋째 박자가 지날 때까지 아무 화면에도 보이지 않는다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// WAIT 셋째 박자 뒤에 늦게 오는 소식을 기다리는 시간, SOLO 추랑이가 한 명일 때 버틸 판 수
const LEAD = 1500, WAIT = 430, SHOW = 2700, MOST = 20, SOLO = 6, COLS = 12, SIDE = ['왼쪽', '오른쪽'];
const KEYS = { ArrowLeft: 0, KeyA: 0, ArrowRight: 1, KeyD: 1 };

function make(A) {
  // ph 'call' 외치는 중 'show' 보여 주는 중. at 첫 박자, beat 박자 사이, hand 라그가 가리킨 쪽, picks {번호: 고른 쪽}, life 남은 기회
  let i = -1, ph = '', until = 0, at = 0, beat = 700, hand = -1, mine = -1, note = '', done = false, solo = false, rang = 0, showAt = 0; const life = new Map(), out = new Map(); let picks = new Map(), chosen = new Set();
  const full = () => A.o.life, alive = () => A.players().filter(no => !out.has(no)), shut = () => at + beat * 2, plays = () => ph === 'call' && A.t() < shut() + 90 && (A.host || A.play && !out.has(A.me));

  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) {
    const left = alive(); if (!left.length || i >= 0 && !solo && left.length < 2 || i + 1 >= (solo ? SOLO : MOST)) { done = true; return; }
    i++; ph = 'call'; beat = Math.max(350, 720 - i * 42); at = Math.round(T + LEAD); until = at + beat * 2 + WAIT; hand = mine = -1; note = ''; rang = 0; picks = new Map(); chosen = new Set(); A.dirty();
  }
  function show(T) {
    if (hand < 0) { hand = Math.floor(Math.random() * 2); note = '라그가 고르지 않아서 아무 쪽이나 가리켰어요'; } const all = alive(), lost = all.filter(no => !picks.has(no) || picks.get(no) === hand), last = lost.filter(no => (life.get(no) || 0) <= 1);
    if (!solo && all.length > 1 && last.length === all.length) note = '모두 걸려서 이번에는 그대로 다시 해요'; else for (const no of lost) { life.set(no, (life.get(no) || 0) - 1); if (life.get(no) < 1) out.set(no, i); }
    ph = 'show'; until = T + SHOW; showAt = T; A.loud(lost.length * 2 >= all.length ? 'caught' : 'correct', .8); A.dirty();
  }
  function choose(v) { if (!plays() || v === mine) return; mine = v; A.sfx('move', .7); if (A.host) { hand = v; A.dirty(); } else { A.send('c', i, v); chosen.add(A.me); } }
  return {
    free: no => out.has(no) && ph !== 'show', start() { if (!A.host) return; const all = A.players(); solo = all.length < 2; for (const no of all) life.set(no, full()); next(A.t()); }, get over() { return A.host && done; },
    tick(T) {
      if (ph === 'call') { const n = clamp(1 + Math.floor((T - at) / beat), 0, 3); if (n > rang) { rang = n; A.sfx('clap', n === 3 ? 1 : .7); } }
      if (!A.host || done || !ph) return; if (ph === 'call' && !alive().length) { done = true; return; } if (T > until) { if (ph === 'call') show(T); else next(T); }
    },
    down(x) { if (!A.host) choose(x < 320 ? 0 : 1); }, key(code, on, again) { const v = KEYS[code]; if (v === undefined) return false; if (on && !again) choose(v); return true; },
    hear(no, [k, a, v]) { if (k === 'c' && a === i && ph === 'call' && (v === 0 || v === 1) && !out.has(no)) { picks.set(no, v); if (!chosen.has(no)) { chosen.add(no); A.dirty(); } } },
    left(no) { picks.delete(no); chosen.delete(no); life.delete(no); out.delete(no); },
    state: () => ({ i, p: ph, u: Math.round(until), a: at, b: beat, h: ph === 'show' ? hand : -1, c: ph === 'show' ? [...picks] : [], d: [...chosen, ...(hand >= 0 ? [0] : [])], l: [...life], o: [...out], z: note, q: solo ? 1 : 0 }),
    ...(A.host ? {} : { state(d) {
      if (d.i !== i) { mine = -1; rang = 0; } if (d.p === 'show' && ph !== 'show') showAt = A.t(); i = d.i; ph = d.p; until = d.u; at = d.a; beat = d.b; hand = d.h; picks = new Map(d.c || []); chosen = new Set(d.d || []); if (mine >= 0) chosen.add(A.me);
      life.clear(); for (const [no, n] of d.l || []) life.set(no, n); out.clear(); for (const [no, n] of d.o || []) out.set(no, n); note = d.z || ''; solo = !!d.q;
    } }),
    draw(c, T) {
      const t = now(), show = ph === 'show', u = T - showAt, all = A.players().filter(no => !out.has(no) || show && out.get(no) === i), n = ph === 'call' ? clamp(1 + Math.floor((T - at) / beat), 0, 3) : 0; K.back(c, 'bg_yard');
      const pop = show && u < 150 ? 1.12 - u / 150 * .12 : 1; if (show) K.rag(c, hand ? 16 : 3, 320, 214, .66 * pop, { sheet: 'rag2' }); else K.rag(c, 4, 320, 214 - (n ? Math.max(0, 1 - ((T - at) % beat) / 130) * 7 : 0), .66);
      if (show) K.text(c, hand ? '▶' : '◀', 320 + (hand ? 118 : -118), 160, 46, C.amber, 'center', .2); else if (chosen.has(0) || A.host && hand >= 0) K.text(c, '골랐어요', 320, 232, 11, C.mint, 'center', .28);
      const rows = Math.ceil(all.length / COLS), k = rows > 2 ? .72 : rows > 1 ? .86 : 1.08; all.forEach((no, j) => {
        const r = Math.floor(j / COLS), here = Math.min(COLS, all.length - r * COLS), x = 320 + (j % COLS - (here - 1) / 2) * Math.min(56, 600 / here), y = rows > 1 ? 262 + r * (rows > 2 ? 28 : 42) : 292, v = picks.get(no), me = no === A.me && A.play, bad = show && (v === undefined || v === hand), fell = show && out.has(no), dir = show && v !== undefined ? (v ? 1 : -1) : me && mine >= 0 ? (mine ? 1 : -1) : j % 2 ? 1 : -1;
        K.body(c, A, no, x, y, { cell: !show ? (n ? 4 + Math.floor(t / 180 + j) % 2 : Math.floor(t / 260 + j) % 4) : bad ? (u < 300 ? 29 : fell ? 31 : 39) : 6 + Math.floor(t / 170 + j) % 2, k, dir, name: true, alpha: fell ? clamp((SHOW - 300 - u) / 500, .2, 1) : 1 });
        if (show) K.text(c, v === undefined ? '안 고름' : v ? '▶' : '◀', x, y - 63 * k, v === undefined ? 8.6 : 15, bad ? C.red : C.mint, 'center', .3); else if (!me && chosen.has(no)) K.text(c, '✓', x, y - 63 * k, 11, C.mint, 'center', .3);
        for (let q = 0; q < full(); q++) K.plate(c, x - full() * 4 + q * 8 + .5, y + 4, 7, 4, q < (life.get(no) || 0) ? '#8fe3c4' : 'rgba(12,16,36,.6)', 2); if (!show) K.says(c, A, no, x, y - 60 * k);
      });
      K.strip(c, A, '참참참 ' + Math.max(1, i + 1) + (solo ? ' / ' + SOLO : '번째'), undefined, 0, { mid: show ? '' : i > 0 && T < at ? '조금 더 빨라져요' : '' }); K.text(c, '남은 추랑이 ' + alive().length + '명', 552, 16, 10.4, C.amber, 'right', .2);
      if (n) { const age = (T - at) % beat, big = n === 3 ? 62 : 46; K.text(c, n === 3 ? '참!' : '참', 320, 88, big * (age < 110 && T < at + beat * 3 ? 1.22 - age / 500 : 1), n === 3 ? C.amber : C.ivory, 'center', .2); }
      if (show) { const lost = all.filter(no => !picks.has(no) || picks.get(no) === hand).length, s = note || (lost ? lost + '명이 걸렸어요' : '아무도 안 걸렸어요'); K.plate(c, 170, 32, 300, 27, 'rgba(12,16,36,.9)', 13); K.text(c, s, 320, 50.4, note ? 11.4 : 13.4, C.amber, 'center', .2); }
      if (A.play && !A.host && out.has(A.me) && !show) { K.text(c, '탈락했어요', 320, 350, 13, C.red, 'center', .25); return; } if (ph !== 'call') return;
      if (A.host) { K.text(c, hand >= 0 ? '셋째 “참”까지 바꿀 수 있어요' : '← → 키로 가리킬 쪽을 고르세요', 320, 350, 12.4, C.ivory, 'center', .28); return; } if (!A.play) return;
      SIDE.forEach((s, v) => A.ui.button('side' + v, v ? s + ' ▶' : '◀ ' + s, v ? 486 : 12, 312, 142, 40, () => choose(v), { size: 15, on: mine === v })); K.text(c, mine >= 0 ? SIDE[mine] + '을 볼게요' : '어느 쪽을 볼까요?', 320, 350, 12.4, mine >= 0 ? C.mint : C.ivory, 'center', .28);
    },
    result() {
      const all = A.players(), key = no => (out.has(no) ? out.get(no) : 1e3 + (life.get(no) || 0)), rows = all.slice().sort((a, b) => key(b) - key(a)), won = rows.filter(no => !out.has(no)), text = no => (out.has(no) ? out.get(no) + 1 + '번째에 탈락' : '끝까지 남음');
      if (solo && all.length) { const v = all[0], win = !out.has(v); return { title: win ? K.who(A, v) + ' 끝까지 버텼어요' : '라그가 이겼어요', list: win ? [[v, '이김'], [0, '짐']] : [[0, '이김'], [v, '짐']] }; }
      return { title: won.length === 1 ? M.first(A, won[0]) : won.length ? won.length + '명이 끝까지 남았어요' : '라그가 모두 이겼어요', list: rows.map(no => [no, text(no)]) };
    },
  };
}
M.GAMES.cham = { art: ['rag', 'rag2'], make };
})();
