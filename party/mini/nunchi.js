/* 눈치 게임. 다 같이 앉아 있다가 한 명씩 일어나며 1부터 차례로 숫자를 외친다. 외친 숫자만큼 점수를 얻는다. 동시에 일어나거나 마지막까지 앉아 있으면 0점이다.
   누가 먼저 일어났는지는 저마다 제 화면에서 누른 시각으로 견주고, 판정은 라그 화면이 한다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// SAME 이 안에 누르면 동시에 일어난 것이다, WAIT 늦게 오는 소식을 기다리는 시간
const SAME = 360, WAIT = 400, READY = 2600, SHOW = 3600, LEAST = 5, COLS = 7;

function make(A) {
  // list 앉은 차례(0보다 작으면 빈자리를 채운 추랑이), up {번호: {n 외친 숫자, ok, at}}, pend 일어났지만 아직 판정하지 않은 사람 [{no, t}], n 지금까지 나온 숫자
  let i = -1, ph = '', from = 0, until = 0, n = 0, list = [], pend = [], done = false, mine = 0, rang = 0; const up = new Map(), score = new Map(), plan = new Map();
  const sits = no => !up.has(no) && !pend.some(o => o.no === no), here = no => no <= 0 || A.players().includes(no), waiting = () => list.filter(no => here(no) && sits(no));

  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) {
    i++; if (i >= A.o.n || !A.players().length) { done = true; return; }
    const people = [...A.players(), ...Array.from({ length: Math.max(0, LEAST - 1 - A.players().length) }, (_, k) => -1 - k)].sort(() => Math.random() - .5); people.splice(Math.floor(Math.min(COLS, people.length + 1) / 2), 0, 0);
    list = people; up.clear(); pend = []; n = 0; mine = 0; ph = 'ready'; from = Math.round(T + READY); until = from + clamp(9000 + list.length * 1300, 15000, 42000); for (const no of list) if (no < 0) plan.set(no, from + 700 + Math.random() * 6500);
  }
  function rise(no, t) { pend.push({ no, t }); A.say({ u: no, i }); A.sfx('pop_up', .7); for (const [k] of plan) plan.set(k, A.t() + (waiting().length < 3 ? 250 + Math.random() * 1000 : 450 + Math.random() * 4600)); }
  function judge(T) {
    pend.sort((a, b) => a.t - b.t);
    while (pend.length && T > pend[0].t + SAME + WAIT) { const t0 = pend[0].t, group = pend.filter(o => o.t - t0 <= SAME), ok = group.length === 1; pend = pend.filter(o => o.t - t0 > SAME); n++; for (const o of group) { up.set(o.no, { n, ok, at: T }); if (ok) score.set(o.no, (score.get(o.no) || 0) + n); } A.loud(ok ? 'mark' : 'wrong', ok ? .8 : 1); }
  }
  function finish(T) { for (const no of waiting()) up.set(no, { n: 0, ok: false, at: T }); ph = 'show'; until = T + SHOW; }
  // ---------- 누른 것 ----------
  function stand() { const T = A.t(); if (ph !== 'go' && !(ph === 'ready' && T >= from) || !A.play || mine === i + 1 || !list.includes(A.me) || !sits(A.me)) return; mine = i + 1; if (A.host) rise(0, T); else { A.send('u', i, Math.round(T)); A.sfx('pop_up', .8); } }
  return {
    free: () => false, start() { if (A.host) next(A.t()); },
    tick(T) {
      if (ph === 'ready' && T >= from && rang !== i + 1) { rang = i + 1; A.sfx('whistle', .5); }
      if (!A.host || done || !ph) return;
      if (ph === 'ready' && T >= from) ph = 'go';
      if (ph === 'go') { for (const [no, at] of plan) if (T > at && list.includes(no) && sits(no)) rise(no, T); judge(T); if (!pend.length && (waiting().length < 2 || T > until + WAIT)) finish(T); } else if (ph === 'show' && T > until) next(T);
    },
    down(x, y) { if (x < 500 && y > 128) stand(); }, key(code, on, again) { if (code !== 'Space') return false; if (on && !again) stand(); return true; },
    hear(no, [k, n1, t]) { const T = A.t(); if (k === 'u' && n1 === i && ph === 'go' && list.includes(no) && sits(no) && Number.isFinite(t)) rise(no, clamp(t, Math.max(from, T - 2500), T)); },
    left(no) { score.delete(no); pend = pend.filter(o => o.no !== no); },
    state: () => ({ i, p: ph, f: from, u: Math.round(until), n, q: list, w: [...up].map(([no, o]) => [no, o.n, o.ok ? 1 : 0]), h: pend.map(o => o.no), s: [...score] }),
    ...(A.host ? {} : { state(d) {
      const T = A.t(); if (d.i !== i) { up.clear(); pend = []; mine = 0; } i = d.i; ph = d.p; from = d.f; until = d.u; n = d.n; list = d.q || [];
      for (const [no, k, ok] of d.w || []) if (!up.has(no)) up.set(no, { n: k, ok: !!ok, at: T }); const old = pend; pend = (d.h || []).filter(no => !up.has(no)).map(no => old.find(o => o.no === no) || { no, t: T }); score.clear(); for (const [no, k] of d.s || []) score.set(no, k);
    } }),
    fast(d) { if (d.u !== undefined && d.i === i && sits(d.u)) { pend.push({ no: d.u, t: A.t() }); if (d.u !== A.me) A.sfx('pop_up', .7); } },
    draw(c, T) {
      const t = now(), live = ph === 'go' || ph === 'ready' && T >= from; K.back(c, 'bg_yard'); K.strip(c, A, '눈치 게임 ' + Math.max(1, i + 1) + ' / ' + A.o.n, live ? until - T : undefined, Math.max(1, until - from), { mid: ph === 'show' ? '이번 판 끝' : '준비' });
      const rows = Math.ceil(list.length / COLS), gap = Math.min(58, 176 / Math.max(1, rows - 1)), can = A.play && live && list.includes(A.me) && sits(A.me) && mine !== i + 1;
      for (let row = rows - 1; row >= 0; row--) {
        const line = list.slice(row * COLS, row * COLS + COLS), y = 334 - row * gap; line.forEach((no, k) => {
          if (!here(no)) return; const x = 252 + (k - (line.length - 1) / 2) * 68, o = up.get(no), stands = !!o && o.n > 0 || pend.some(q => q.no === no) || no === A.me && A.play && mine === i + 1, bad = o && !o.ok, age = o ? T - o.at : 0;
          const cell = bad ? 39 : stands ? 6 + Math.floor(t / 180) % 2 : 14 + Math.floor(t / 650 + k) % 2; K.body(c, A, no, x, y, { cell, rag: bad ? ['rag', 9] : stands ? ['rag2', 9] : ['rag2', 8], k: .92, name: true });
          if (o) { const s = o.ok ? o.n + '!' : '0점', big = age < 900 ? 1 + (1 - age / 900) * .7 : 1; K.text(c, s, x, y - (no ? 60 : 84), 14 * big, o.ok ? C.amber : C.red, 'center', .3); } else if (stands) K.text(c, '?', x, y - (no ? 60 : 84), 15, C.ivory, 'center', .3); else K.says(c, A, no, x, y - 54);
        });
      }
      K.plate(c, 132, 30, 240, 58, 'rgba(12,16,36,.88)', 12);
      if (ph === 'show') { const bad = [...up.values()].filter(o => !o.ok).length; K.text(c, n ? n + '까지 나왔어요' : '아무도 일어나지 않았어요', 252, 55, 15, C.amber, 'center', .2); K.text(c, bad ? bad + '명이 0점이에요' : '', 252, 76, 11, C.red, 'center', .2); }
      else if (!live) { const s = Math.max(1, Math.ceil((from - T) / 1000)); K.text(c, '곧 시작해요', 252, 51, 12.4, C.ivory, 'center', .2); K.text(c, String(s), 252, 78, 22, C.amber, 'center', .2); }
      else { K.text(c, '다음 숫자', 200, 65, 12.4, C.ivory, 'center', .2); K.text(c, String(n + pend.length + 1), 296, 74, 34, C.amber, 'center', .22); }
      if (can) A.ui.main('stand', '일어나기 (Space)', 170, 93, 164, 29, stand, { size: 13 });
      const all = [...new Set([0, ...A.players()])].map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '점' })); K.ranks(c, A, 510, 28, 124, 328, all, { title: '점수' });
    },
    get over() { return A.host && done; },
    result() { const rows = [0, ...A.players()].sort((a, b) => (score.get(b) || 0) - (score.get(a) || 0)); return { title: M.first(A, rows[0]), list: rows.map(no => [no, (score.get(no) || 0) + '점']) }; },
  };
}
M.GAMES.nunchi = { art: ['rag', 'rag2'], make };
})();
