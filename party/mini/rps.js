/* 가위바위보. 라그 한 명과 추랑이 모두가 한꺼번에 겨룬다. 라그에게 지거나 내지 않으면 기회를 하나 잃고, 기회가 없으면 탈락한다. 추랑이가 한 명뿐이면 라그도 똑같은 기회를 갖는다.
   하나 빼기에서는 두 손에 서로 다른 것을 내고, 모두의 두 손을 본 다음 하나를 뺀다. 고른 것은 낼 때까지 아무 화면에도 보이지 않는다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// CALL "가위, 바위, 보"를 외치는 동안. 늦게 오는 소식도 이때까지 기다린다
const TIME = 7000, BEAT = 430, CALL = BEAT * 3, SHOW = 3800, BARE = 6500, MOST = 20, NAME = ['가위', '바위', '보'], POSE = [6, 5, 7], COLS = 8;
const beats = (a, b) => (a + 2) % 3 === b, both = p => [0, 1, 2].filter(k => k !== p), PAIRS = [2, 1, 0];      // 0 가위 1 바위 2 보. 하나 빼기에서 두 손에 낸 것은 내지 않은 것의 번호로 적는다

function make(A) {
  // ph: pick 고르는 중, call 외치는 중, bare 하나 빼기에서 두 손을 보이고 남길 손을 고르는 중, drop 빼는 중, show 낸 것. duo와 own 라그와 내가 두 손에 낸 것, pairs {번호: 두 손에 낸 것}. picks {번호: 낸 것}, chosen 고른 사람, life 남은 기회(0은 추랑이가 한 명일 때의 라그)
  let i = -1, ph = '', until = 0, callAt = 0, hand = -1, mine = -1, note = '', done = false, solo = false, beat = 0, showAt = 0, duo = -1, own = -1; const two = A.o.mode === 'drop', life = new Map(), out = new Map(); let picks = new Map(), pairs = new Map(), chosen = new Set();
  const alive = () => A.players().filter(no => !out.has(no)), full = () => A.o.life, plays = () => (ph === 'pick' || ph === 'bare') && (A.host || A.play && !out.has(A.me));

  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) {
    const left = alive(); if (!left.length || i >= 0 && (solo ? life.get(0) < 1 : left.length < 2) || i + 1 >= MOST) { done = true; return; }
    i++; ph = 'pick'; until = T + TIME; hand = mine = duo = own = -1; note = ''; picks = new Map(); pairs = new Map(); chosen = new Set(); A.loud('ready', .6);
  }
  function call(p, T) { ph = p; callAt = Math.round(T + 250); beat = 0; until = callAt + CALL; }
  function bare(T) { if (duo < 0) { duo = Math.floor(Math.random() * 3); note = '라그가 고르지 않아서 아무거나 냈어요'; } own = duo; ph = 'bare'; until = T + BARE; chosen = new Set(); A.loud('reveal', .7); }
  function show(T) {
    const any = p => both(p)[Math.floor(Math.random() * 2)]; if (two) { if (hand < 0) { hand = any(duo); note = '라그가 고르지 않아서 아무거나 남겼어요'; } for (const [no, p] of pairs) if (!picks.has(no)) picks.set(no, any(p)); }
    if (hand < 0) { hand = Math.floor(Math.random() * 3); note = '라그가 고르지 않아서 아무거나 냈어요'; }
    const all = alive(), lost = all.filter(no => !picks.has(no) || beats(hand, picks.get(no))), last = lost.filter(no => (life.get(no) || 0) <= 1);
    if (!solo && all.length > 1 && last.length === all.length) note = '모두 져서 이번에는 그대로 다시 해요'; else for (const no of lost) { life.set(no, (life.get(no) || 0) - 1); if (life.get(no) < 1) out.set(no, i); }
    if (solo && all.length && picks.has(all[0]) && beats(picks.get(all[0]), hand)) life.set(0, life.get(0) - 1);
    ph = 'show'; until = T + SHOW; showAt = T; A.loud(lost.length * 2 >= all.length ? 'caught' : 'correct', .8);
  }
  function choose(k) {
    if (!plays()) return; if (two && ph === 'pick') { if (k === own) return; own = k; A.sfx('move', .8); if (A.host) duo = k; else { A.send('t', i, k); chosen.add(A.me); } return; }
    if (k === mine || two && (own < 0 || k === own)) return; mine = k; A.sfx('move', .8); if (A.host) hand = k; else { A.send('c', i, k); chosen.add(A.me); }
  }
  const early = () => ph === 'pick' || ph === 'call', choices = () => (!two ? [0, 1, 2] : ph === 'pick' ? PAIRS : own < 0 ? [] : both(own));
  return {
    free: no => out.has(no), start() { if (!A.host) return; const all = A.players(); solo = all.length < 2; for (const no of all) life.set(no, full()); if (solo) life.set(0, full()); next(A.t()); },
    tick(T) {
      if (ph === 'call' || ph === 'drop') { const n = Math.min(3, 1 + Math.floor((T - callAt) / BEAT)); if (n > beat && T >= callAt) { beat = n; A.sfx('beat', .9); } }
      if (!A.host || done) return;
      if (ph === 'pick') { if ((two ? duo : hand) >= 0 && alive().every(no => (two ? pairs : picks).has(no))) until = Math.min(until, T + 700); if (T > until || !alive().length) call('call', T); } else if (ph === 'call') { if (T > until) (two ? bare : show)(T); }
      else if (ph === 'bare') { if (hand >= 0 && alive().every(no => picks.has(no) || !pairs.has(no))) until = Math.min(until, T + 700); if (T > until) call('drop', T); } else if (ph === 'drop') { if (T > until) show(T); } else if (ph === 'show' && T > until) next(T);
    },
    key(code, on, again) { const n = /^(?:Digit|Numpad)([1-3])$/.exec(code); if (!n) return false; const v = choices()[n[1] - 1]; if (on && !again && v !== undefined) choose(v); return true; },
    hear(no, [k, n, v]) {
      if (n !== i || ![0, 1, 2].includes(v) || out.has(no)) return; const early = ph === 'pick' || ph === 'call';
      if (two && k === 't' && early) { pairs.set(no, v); chosen.add(no); } if (k === 'c' && (two ? (ph === 'bare' || ph === 'drop') && pairs.has(no) && pairs.get(no) !== v : early)) { picks.set(no, v); chosen.add(no); }
    },
    left(no) { picks.delete(no); pairs.delete(no); chosen.delete(no); life.delete(no); out.delete(no); },
    state: () => ({ i, p: ph, u: Math.round(until), a: callAt, h: ph === 'show' ? hand : -1, c: ph === 'show' ? [...picks] : [], d: [...chosen, ...((two && early() ? duo : hand) >= 0 ? [0] : [])], y: two && !early() ? duo : -1, x: two && !early() ? [...pairs] : [], l: [...life], o: [...out], z: note, q: solo ? 1 : 0 }),
    ...(A.host ? {} : { state(d) {
      if (d.i !== i) { mine = own = -1; beat = 0; } if (d.p === 'show' && ph !== 'show') showAt = A.t(); if (d.p !== ph && (d.p === 'call' || d.p === 'drop')) beat = 0; pairs = new Map(d.x || []); duo = d.y ?? -1; i = d.i; ph = d.p; until = d.u; callAt = d.a; hand = d.h; picks = new Map(d.c || []); chosen = new Set(d.d || []); if ((two && ph === 'pick' ? own : mine) >= 0 && (ph === 'pick' || ph === 'bare')) chosen.add(A.me); if (two && !early() && A.play) own = pairs.get(A.me) ?? -1;
      life.clear(); for (const [no, n] of d.l || []) life.set(no, n); out.clear(); for (const [no, n] of d.o || []) out.set(no, n); note = d.z || ''; solo = !!d.q;
    } }),
    draw(c, T) {
      const t = now(), show = ph === 'show', wide = ph === 'bare' || ph === 'drop', u = T - showAt, all = A.players().filter(no => !out.has(no) || show && out.get(no) === i); K.back(c, 'bg_yard');
      // 라그
      const lost = show && solo && all.length && picks.has(all[0]) && beats(picks.get(all[0]), hand); K.rag(c, show ? POSE[hand] : wide && duo >= 0 ? POSE[both(duo)[0]] : 4, 92, 318, .66, { sheet: 'rag2' });
      if (show) { const k = u < 160 ? 1.25 - u / 160 * .25 : 1; K.put(c, 'hands', hand, 176, 168, 96, 96, .56 * k); K.text(c, NAME[hand], 176, 236, 15, C.amber, 'center', .25); } else if (wide && duo >= 0) { both(duo).forEach((v, j) => { K.put(c, 'hands', v, 150 + j * 66, 172, 96, 96, .36); K.text(c, NAME[v], 150 + j * 66, 218, 12, C.amber, 'center', .25); }); if (chosen.has(0)) K.text(c, '골랐어요', 183, 236, 11, C.mint, 'center', .25); } else if (chosen.has(0) || A.host && (two ? duo : hand) >= 0) { K.put(c, 'hands', 3, 176, 176, 96, 96, .42); K.text(c, '골랐어요', 176, 232, 11, C.mint, 'center', .25); }
      if (solo) chances(c, 92, 326, life.get(0) || 0, 9); if (lost) K.text(c, '졌어요', 92, 160, 14, C.red, 'center', .3);
      // 추랑이들
      const cols = Math.min(COLS, Math.max(1, all.length)), rows = Math.ceil(all.length / COLS), k = rows > 3 ? .74 : rows > 1 ? .86 : 1.05, gapY = rows > 1 ? Math.min(66, 180 / (rows - 1)) : 0;
      all.forEach((no, j) => {
        const row = Math.floor(j / COLS), here = Math.min(COLS, all.length - row * COLS), x = 430 + (j % COLS - (here - 1) / 2) * Math.min(52, 400 / cols), y = (rows > 1 ? 122 : 236) + row * gapY, v = picks.get(no), mineNow = no === A.me && A.play, bad = show && (v === undefined || beats(hand, v)), win = show && !bad && beats(v, hand), fell = show && out.has(no);
        const cell = !show ? (ph === 'call' || ph === 'drop' ? 6 + Math.floor(t / 200) % 2 : Math.floor(t / 260 + j) % 4) : bad ? (u < 300 ? 29 : fell ? 31 : 39) : win ? 6 + Math.floor(t / 170) % 2 : Math.floor(t / 260) % 4; K.body(c, A, no, x, y, { cell, k, name: true, alpha: fell ? clamp((SHOW - 500 - u) / 500, .2, 1) : 1 });
        const hy = y - 71 * k, s = .19 * k; if (show) { if (v !== undefined) K.put(c, 'hands', v, x, hy, 96, 96, s * (u < 160 ? 1.4 : 1), { alpha: bad ? .6 : 1 }); else K.text(c, '안 냄', x, hy + 4, 9, C.red, 'center'); }
        else if (wide || two && mineNow && own >= 0) { const p = wide ? pairs.get(no) : own; if (p === undefined) K.text(c, '안 냄', x, hy + 4, 9, C.red, 'center'); else both(p).forEach((h, q) => K.put(c, 'hands', h, x + (q ? 12 : -12) * k, hy, 96, 96, s * .78, { alpha: mineNow && mine >= 0 && mine !== h ? .3 : 1 })); if (wide && chosen.has(no)) K.plate(c, x - 3, hy - 20 * k, 6, 6, '#8fe3c4', 3); }
        else if (mineNow && mine >= 0) K.put(c, 'hands', mine, x, hy, 96, 96, s); else if (chosen.has(no)) K.put(c, 'hands', 3, x, hy, 96, 96, s * .9);
        chances(c, x, y + 4, life.get(no) || 0, 7); if (!show) K.says(c, A, no, x, y - 60 * k);
      });
      K.strip(c, A, '가위바위보 ' + Math.max(1, i + 1) + '번째', ph === 'pick' || ph === 'bare' ? until - T : undefined, ph === 'bare' ? BARE : TIME, { mid: show ? '' : wide ? '하나 빼기' : '안 내면 져요' }); if (!solo) K.text(c, '남은 추랑이 ' + alive().length + '명', 552, 16, 10.4, C.amber, 'right', .2);
      if (ph === 'call' || ph === 'drop') { const n = Math.min(2, Math.max(0, beat - 1)); if (beat) K.text(c, (ph === 'drop' ? ['하나', '빼기', '일'] : NAME)[n] + '!', 320, 92, 44, C.amber, 'center', .24); } else if (show && note) { K.plate(c, 180, 30, 280, 24, 'rgba(12,16,36,.9)', 12); K.text(c, note, 320, 46, 11, C.amber, 'center', .2); }
      if (!plays()) { if (A.play && out.has(A.me) && !show) K.text(c, '탈락했어요', 430, 346, 13, C.red, 'center', .25); return; }
      if (two) {
        const all = choices(), first = ph === 'pick', w = first ? 134 : 150, from = 422 - (all.length - 1) * (w + 8) / 2; all.forEach((v, j) => {
          const x = from + j * (w + 8) - w / 2, l = first ? both(v) : [v]; A.ui.button('two' + j, ' ', x, 312, w, 40, () => choose(v), { size: 12, on: !A.host && (first ? own : mine) === v }); l.forEach((h, q) => K.put(c, 'hands', h, x + (first ? 20 + q * 23 : 30), 332, 96, 96, first ? .13 : .17));
          K.text(c, first ? l.map(h => NAME[h]).join(' · ') : NAME[v] + ' 남기기', x + (first ? 88 : 92), 336.5, first ? 11.4 : 13.4, C.ivory, 'center', .2); K.text(c, String(j + 1), x + w - 6, 323, 8.6, C.dim, 'right', .2);
        });
        const set = (first ? own : mine) >= 0; K.text(c, !first && own < 0 ? '두 손을 내지 않아서 이번에는 져요' : set ? '골랐어요. 시간이 다 되기 전에는 바꿀 수 있어요' : first ? (A.host ? '두 손에 낼 것을 숫자 키로 고르면 화면에 드러나지 않아요' : '두 손에 무엇을 낼까요?') : A.host ? '남길 손을 숫자 키로 고르면 화면에 드러나지 않아요' : '라그의 두 손을 보고, 남길 손을 고르세요', 422, 306, 10.4, C.ivory, 'center', .28); return;
      }
      NAME.forEach((s, v) => { const x = 212 + v * 140, on = !A.host && mine === v; A.ui.button('hand' + v, '     ' + s, x, 312, 132, 40, () => choose(v), { size: 15, on }); K.put(c, 'hands', v, x + 34, 332, 96, 96, .17); K.text(c, String(v + 1), x + 119, 326, 9, C.dim, 'right', .2); });
      K.text(c, A.host ? (hand >= 0 ? '골랐어요. 시간이 다 되기 전에는 바꿀 수 있어요' : '숫자 키 1 2 3으로 고르면 화면에 드러나지 않아요') : mine >= 0 ? '골랐어요. 시간이 다 되기 전에는 바꿀 수 있어요' : '무엇을 낼까요? (숫자 키 1 2 3)', 422, 306, 10.4, C.ivory, 'center', .28);
    },
    get over() { return A.host && done; },
    result() {
      const all = A.players(), key = no => (out.has(no) ? out.get(no) : 1e3 + (life.get(no) || 0)), rows = all.slice().sort((a, b) => key(b) - key(a)), won = rows.filter(no => !out.has(no));
      if (solo && all.length) { const v = all[0], win = (life.get(0) || 0) < (life.get(v) || 0); return { title: win ? K.who(A, v) + ' 이겼어요' : '라그가 이겼어요', list: win ? [[v, '이김'], [0, '짐']] : [[0, '이김'], [v, '짐']] }; }
      return { title: won.length === 1 ? M.first(A, won[0]) : won.length ? won.length + '명이 끝까지 남았어요' : '라그가 모두 이겼어요', list: rows.map(no => [no, out.has(no) ? out.get(no) + 1 + '번째에 탈락' : '끝까지 남음']) };
    },
  };
  function chances(c, x, y, n, w) { for (let j = 0; j < full(); j++) K.plate(c, x - full() * (w + 1) / 2 + j * (w + 1) + .5, y, w, 4, j < n ? '#8fe3c4' : 'rgba(12,16,36,.6)', 2); }
}
M.GAMES.rps = { art: ['hands', 'rag2'], make };
})();
