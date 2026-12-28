/* 짝짓기. 마당을 걸어 다니다가 “세 명!” 하고 나오면 돗자리 하나에 꼭 그 수만큼 모여야 한다. 모자라거나 넘치면 그 돗자리는 모두 실패다. 성공할 때마다 1점을 얻고, 떨어져 나가는 사람은 없다.
   몇 명인지와 돗자리의 자리는 라그 화면이 정한다. 시간이 다 된 때의 자리는 소식이 다 온 뒤에 맞춰 본다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const BOX = [22, 78, 474, 342], WORD = ['', '한 명', '두 명', '세 명', '네 명', '다섯 명', '여섯 명'], CALL = 6500, WAIT = 700, SHOW = 3000, FLAT = .8;      // 걷는 곳, 모이는 시간, 소식을 기다리는 시간, 결과를 보여 주는 시간, 돗자리가 눕혀 보이는 정도

function make(A) {
  // ph 'walk' 걷는 중, 'call' 모이는 중, 'show' 결과. mats [[x, y]], res {번호: [돗자리, 성공했는가]}
  let i = -1, ph = '', until = 0, n = 0, mats = [], done = false, heard = ''; const score = new Map(), res = new Map(), people = () => [0, ...A.players()], half = () => 27 + n * 5.5;
  const home = no => { const r = K.rng(A.seed + no * 4099 + 7); return [BOX[0] + 30 + r() * (BOX[2] - BOX[0] - 60), BOX[1] + 30 + r() * (BOX[3] - BOX[1] - 50)]; }, W = M.walkers(A, { box: BOX, speed: () => 128, home, stuck: () => ph === 'show' || A.t() < 0 });
  const on = p => mats.findIndex(([x, y]) => Math.abs(p.x - x) < half() && Math.abs(p.y - y) < half() * FLAT);
  function next(T) { if (i + 1 >= A.o.n || i >= 0 && !A.players().length) { done = true; return; } i++; ph = 'walk'; mats = []; res.clear(); until = Math.round(T + (i ? 2200 : 3200) + Math.random() * 2600); A.dirty(); }
  function call(T) {
    const all = people().length, most = Math.min(6, all), pick = K.rng(A.seed + i * 977), list = []; for (let v = all > 2 ? 2 : 1; v <= most; v++) for (let q = v === n ? 1 : 3; q > 0; q--) list.push(v); n = pick.pick(list);
    // 되도록 모두 들어갈 만큼 놓되, 가끔은 한 자리가 모자란다
    let many = Math.floor(all / n); if (many > 1 && all % n === 0 && pick() < .45) many--; many = clamp(many, 1, 7); mats = []; const h = half();
    for (let tries = 0; mats.length < many && tries < 500; tries++) { const x = Math.round(BOX[0] + h + pick() * (BOX[2] - BOX[0] - h * 2)), y = Math.round(BOX[1] + h * FLAT + 6 + pick() * (BOX[3] - BOX[1] - h * FLAT * 2 - 6)), gap = tries < 300 ? 16 : 3; if (mats.every(([a, b]) => Math.abs(a - x) > h * 2 + gap || Math.abs(b - y) > h * 2 * FLAT + gap)) mats.push([x, y]); }
    ph = 'call'; until = Math.round(T + CALL); A.loud('whistle', .8); A.dirty();
  }
  function judge(T) { const at = new Map(), sum = mats.map(() => 0); for (const no of people()) { const m = on(W.at(no, until, true)); at.set(no, m); if (m >= 0) sum[m]++; } res.clear(); let good = 0; for (const [no, m] of at) { const ok = m >= 0 && sum[m] === n; res.set(no, [m, ok]); if (ok) { good++; score.set(no, (score.get(no) || 0) + 1); } } ph = 'show'; until = Math.round(T + SHOW); A.loud(good ? 'correct' : 'wrong', .8); A.dirty(); }
  return {
    free: () => false, start() { W.start(); if (A.host) next(A.t()); },
    tick(T) { W.tick(T); const s = i + ph; if (s !== heard) { heard = s; if (ph === 'show') W.halt(T); } if (!A.host || done || !ph) return; if (ph === 'walk' && T > until) call(T); else if (ph === 'call' && T > until + WAIT) judge(T); else if (ph === 'show' && T > until) next(T); },
    down: (x, y) => W.down(x, y), move: (x, y) => W.drag(x, y), up: () => W.lift(), release: () => W.release(), key: (code, on1) => W.key(code, on1), hear(no, [k, ...a]) { if (k === 'm') W.hear(no, a, A.t()); }, left(no) { W.drop(no); score.delete(no); res.delete(no); },
    fast(d) { if (d.m) W.fast(d, A.t()); }, state: () => ({ i, p: ph, u: until, n, m: mats, r: [...res].map(([no, o]) => [no, ...o]), s: [...score] }),
    ...(A.host ? {} : { state(d) { i = d.i; ph = d.p; until = d.u; n = d.n; mats = d.m || []; res.clear(); for (const [no, m, ok] of d.r || []) res.set(no, [m, ok]); score.clear(); for (const [no, v] of d.s || []) score.set(no, v); } }),
    draw(c, T) {
      const t = now(), all = people().map(no => ({ no, ...W.at(no, T) })).sort((a, b) => a.y - b.y), sum = mats.map(() => 0), h = half(), show = ph === 'show'; if (show) for (const [m] of res.values()) { if (m >= 0) sum[m]++; } else for (const p of all) { const m = on(p); if (m >= 0) sum[m]++; } K.back(c, 'bg_yard');
      mats.forEach(([x, y], m) => { const ok = sum[m] === n; K.cell(c, 'mat', 0, x - h, y - h * FLAT, h * 2, h * 2 * FLAT); if (show || ok) K.plate(c, x - h + 3, y - h * FLAT + 3, h * 2 - 6, h * 2 * FLAT - 6, ok ? 'rgba(80,196,150,.42)' : 'rgba(226,84,70,.4)', 5); });
      for (const p of all) { const own = p.no === A.me && A.play, r = show && res.get(p.no), run = !show && p.d, w = run && !p.no ? K.stroll(p.dx, p.dy, t) : null; K.body(c, A, p.no, p.x, p.y, { cell: r ? (r[1] ? 6 + Math.floor(t / 180 + p.no) % 2 : 38) : run ? 8 + Math.floor(t / 90 + p.no) % 6 : Math.floor(t / 300 + p.no) % 4, rag: r ? ['rag', r[1] ? 8 : 9] : w ? w.rag : ['rag', 4], dir: w ? w.dir : p.dir, k: .82 }); K.text(c, own ? '나' : K.short(A.name(p.no), 6), p.x, p.y - (p.no ? 43 : 58), own ? 10.6 : 8.2, own ? C.mint : C.ivory, 'center', .32); }
      mats.forEach(([x, y], m) => { const yy = y - h * FLAT - 5, ok = sum[m] === n; K.plate(c, x - 23, yy - 12, 46, 16, ok ? '#a4dacb' : sum[m] > n ? '#ff9d90' : 'rgba(12,16,36,.9)', 8); K.text(c, sum[m] + ' / ' + n, x, yy, 10.6, ok || sum[m] > n ? C.ink : C.ivory, 'center', 0); });
      K.strip(c, A, '짝짓기 ' + clamp(i + 1, 1, A.o.n) + ' / ' + A.o.n, ph === 'call' ? Math.max(0, until - T) : undefined, CALL, {}); const good = [...res.values()].filter(r => r[1]).length;
      if (ph === 'call') { const k = 1 + .35 * clamp(1 - (T - until + CALL) / 260, 0, 1); K.plate(c, 168, 27, 160, 42, 'rgba(12,16,36,.92)', 15); K.text(c, WORD[n] + '!', 248, 58, 26 * k, C.amber, 'center', .22); } else if (show) { K.plate(c, 138, 27, 220, 38, 'rgba(12,16,36,.92)', 14); K.text(c, good ? good + '명이 짝을 지었어요' : '아무도 짝을 못 지었어요', 248, 52, 16, good ? C.mint : C.red, 'center', .2); } else if (ph === 'walk') { K.plate(c, 118, 28, 260, 27, 'rgba(12,16,36,.86)', 13); K.text(c, '몇 명인지 나올 때까지 돌아다니세요', 248, 46, 12.4, C.ivory, 'center', .2); }
      K.ranks(c, A, 500, 28, 134, 328, people().map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '점' })), { title: '점수' });
    },
    get over() { return A.host && done; }, result() { const list = people().map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]); return { title: M.first(A, list[0][0]), list: list.map(([no, v]) => [no, v + '점']) }; },
  };
}
M.GAMES.gather = { art: ['mat', 'rag', 'rag4'], make };
})();
