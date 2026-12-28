/* 의자 뺏기. 노래가 나오는 동안 의자 둘레를 돌다가, 노래가 멈추면 의자에 앉는다. 못 앉으면 탈락한다. 라그가 노래를 멈추고, 멈추는 척도 한다.
   노래가 멈추는 때를 조금 앞서 알려서 모든 화면에서 같은 순간에 멈춘다. 누가 먼저 앉았는지는 누른 때와 뛰어갈 거리로 라그 화면이 정한다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// LEAD 멈춤을 얼마나 앞서 알리는가, HOLD 멈추는 척이 이어지는 시간(진짜로 멈춰도 이 동안은 다들 걷고 있어서 가려낼 수 없다), LATE 늦게 오는 소식을 기다리는 시간
const CX = 320, CY = 238, RX = 262, RY = 96, RUN = .3, PACE = .52, LEAD = 600, HOLD = 380, LATE = 380, TRIP = 1500, LEAST = 5;
const need = n => (n < 6 ? n - 1 : Math.ceil(n * .66)), ringOf = m => { const a = m < 2 ? 0 : clamp(34 + m * 9, 52, 166); return Array.from({ length: m }, (_, i) => { const v = -Math.PI / 2 + i / m * Math.PI * 2; return [CX + Math.cos(v) * a, CY + Math.sin(v) * a * .43]; }); };

function make(A) {
  // ph: walk 노래가 나오는 중, grab 앉는 중, show 탈락. ring 이번 판에 도는 사람(0보다 작으면 빈자리를 채운 추랑이), runs {번호: 의자로 뛰는 중}, taken {의자: 앉은 사람}
  let ph = '', r = -1, chairs = [], ring = [], t0 = 0, stop = 0, dir = 1, fake = -1e9, tricks = 2, until = 0, done = false, rang = '', hush = false;
  const runs = new Map(), taken = new Map(), out = new Map(), trips = new Map(), think = new Map(), crowd = K.crowd(.37), seated = no => [...taken.values()].includes(no);
  const inRing = () => A.play && !A.host && ring.includes(A.me) && !out.has(A.me);
  function circle(no, T) { const a = ring.indexOf(no) / Math.max(1, ring.length) * Math.PI * 2 + dir * (PACE + Math.min(r, 6) * .05) * Math.max(0, (stop ? Math.min(T, stop + HOLD) : T) - t0) / 1000; return [CX + Math.cos(a) * RX, CY + Math.sin(a) * RY]; }
  function pos(no, T) { const o = runs.get(no), to = o && chairs[o.i]; if (!to || T < o.t) return circle(no, T); const d = Math.hypot(to[0] - o.x, to[1] - o.y), k = d ? clamp((T - o.t) * RUN / d, 0, 1) : 1; return [o.x + (to[0] - o.x) * k, o.y + (to[1] - o.y) * k]; }
  function rush(no, i, t) { const [x, y] = pos(no, t), [a, b] = chairs[i]; runs.set(no, { i, x, y, t, eta: t + Math.hypot(a - x, b - y) / RUN, lost: false }); }
  function nearest(x, y, far = 1e9) { let best = -1, gap = far; chairs.forEach(([a, b], i) => { if (taken.has(i)) return; const d = Math.hypot(a - x, b - y); if (d < gap) { gap = d; best = i; } }); return best; }
  const silent = T => !!stop && T >= stop || T >= fake && T < fake + HOLD || ph === 'show' || T < t0;

  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) {
    ring = r < 0 ? K.rng(A.seed).mix([...A.players(), ...Array.from({ length: Math.max(0, LEAST - A.players().length) }, (_, i) => -1 - i)]) : ring.filter(no => !out.has(no) && (no < 0 || A.players().includes(no)));
    if (ring.length < 2 || !ring.some(no => no > 0)) { done = true; return; }
    r++; chairs = ringOf(need(ring.length)); runs.clear(); taken.clear(); trips.clear(); think.clear(); t0 = T + 1500; stop = 0; dir = r % 2 ? -1 : 1; tricks = 2; ph = 'walk';
  }
  function halt(T) { if (ph !== 'walk' || stop || T < t0 + 2200) return false; stop = Math.round(Math.max(T + LEAD, fake + HOLD + 500)); A.say({ h: [r, stop] }); return true; }
  function trick(T) { if (ph !== 'walk' || stop || T < t0 + 1400 || T < fake + 2800) return false; fake = Math.round(T + LEAD); A.say({ f: fake }); return true; }
  function judge(T) { for (const no of ring) if (!seated(no)) out.set(no, r); ph = 'show'; until = T + 3000; A.loud('caught'); }
  function grab(T) {
    for (const [no, at] of think) if (T > at && !seated(no)) { const o = runs.get(no); think.set(no, T + 420 + Math.random() * 500); if (!o || o.lost) { const i = nearest(...pos(no, T)); if (i >= 0) rush(no, i, T); } }
    chairs.forEach((_, i) => {
      if (taken.has(i)) return; const first = [...runs].filter(([, o]) => o.i === i && !o.lost).sort((a, b) => a[1].eta - b[1].eta)[0];
      if (first && T > first[1].eta + LATE) { taken.set(i, first[0]); A.sfx('chair', .8); for (const [no, o] of runs) if (o.i === i && no !== first[0]) o.lost = true; }
    });
    if (taken.size >= chairs.length || T > until) judge(T);
  }

  // ---------- 추랑이가 누른 것 ----------
  function sit(i) {
    const T = A.t(); if (!inRing() || seated(A.me) || T < (trips.get(A.me) || 0) || ph === 'show') return;
    if (!stop || T < stop) { if (T > t0 + 500) { trips.set(A.me, T + TRIP); A.send('f', r); A.sfx('stumble'); const [x, y] = pos(A.me, T); A.spark.word(x, y - 56, '아직 노래가 나와요', C.red, 12); } return; }
    const o = runs.get(A.me); if (o && !o.lost) return; if (i < 0) i = nearest(...pos(A.me, T)); if (i < 0) return; if (taken.has(i)) { A.sfx('wrong', .5); return; }
    rush(A.me, i, Math.round(T)); A.send('s', r, i, Math.round(T)); A.sfx('pop_up', .7);
  }
  return {
    get acts() { return ['fake', 'point', 'sit']; }, free: no => out.has(no), quiet: () => silent(A.t()), start() { if (A.host) next(A.t()); },
    tick(T) {
      if (!A.host || done || !ph) return;
      if (ph === 'walk') { if (!stop && T > t0 + 15000) halt(T); if (stop && T >= stop) { ph = 'grab'; until = stop + 6500; for (const no of ring) if (no < 0) think.set(no, stop + 520 + Math.random() * 620); } }
      if (ph === 'grab') grab(T); else if (ph === 'show' && T > until) next(T);
    },
    down(x, y) { if (inRing()) { const i = nearest(x, y + 16, 32); if (i >= 0 || y > 140) sit(i); } },
    key(code, on, again) {
      if (A.host) { if (code === 'Space') { if (on && !again && !halt(A.t())) A.sfx('wrong', .4); return true; } if (code === 'KeyF') { if (on && !again) feint(); return true; } return false; }
      if (code === 'Space') { if (on && !again) sit(-1); return true; } return false;
    },
    hear(no, [k, n, i, t]) {
      const T = A.t(); if (n !== r || !ring.includes(no) || out.has(no) || seated(no)) return;
      if (k === 'f' && ph === 'walk') { trips.set(no, T + TRIP); A.say({ t: no }); }
      if (k === 's' && ph !== 'show' && stop && chairs[i] && !taken.has(i) && Number.isInteger(t)) { const o = runs.get(no); if (o && !o.lost) return; rush(no, i, clamp(t, Math.max(stop, o ? o.t + 100 : 0, (trips.get(no) || 0) - 400), Math.max(stop, T))); }
    },
    act(no, id) { return id === 'fake' && trick(A.t()) ? '' : 'busy'; },
    left(no) { runs.delete(no); if (ph !== 'grab') return; for (const [i, n] of taken) if (n === no) taken.delete(i); },
    state: () => ({ p: ph, r, m: chairs.length, g: ring, z: [Math.round(t0), stop, dir, fake > 0 ? fake : 0], k: [...taken], u: [...runs].map(([no, o]) => [no, o.i, Math.round(o.x), Math.round(o.y), Math.round(o.t), o.lost ? 1 : 0]), o: [...out] }),
    ...(A.host ? {} : { state(d) {
      if (d.r !== r) { runs.clear(); trips.clear(); taken.clear(); chairs = ringOf(+d.m || 0); }
      ph = d.p; r = d.r; ring = d.g || []; [t0, stop, dir] = d.z; if (d.z[3]) fake = d.z[3]; const old = taken.size; taken.clear(); for (const [i, no] of d.k || []) taken.set(i, no); if (taken.size > old) A.sfx('chair', .8);
      out.clear(); for (const [no, n] of d.o || []) out.set(no, n);
      const mine = runs.get(A.me); runs.clear(); for (const [no, i, x, y, t, lost] of d.u || []) { const to = chairs[i]; if (to) runs.set(no, { i, x, y, t, eta: t + Math.hypot(to[0] - x, to[1] - y) / RUN, lost: !!lost }); }
      if (mine && A.play && (!runs.has(A.me) || runs.get(A.me).t < mine.t)) runs.set(A.me, mine);
      const o = runs.get(A.me); if (o && !o.lost && taken.has(o.i) && taken.get(o.i) !== A.me) o.lost = true; if (o && o.lost && !o.told && ph === 'grab' && inRing()) { o.told = true; const [a, b] = chairs[o.i]; A.spark.word(a, b - 58, '늦었어요. 다른 의자로!', C.red, 12); A.sfx('wrong', .6); }
    } }),
    fast(d) { if (d.h && d.h[0] === r) stop = d.h[1]; if (d.f) fake = d.f; if (d.t && d.t !== A.me) trips.set(d.t, A.t() + TRIP); },
    draw(c, T) {
      const t = now(), quiet = silent(T), beat = Math.floor(t / 170) % 3; K.back(c, 'bg_yard'); if (quiet !== hush) { hush = quiet; if (quiet && ph !== 'show' && T >= t0) A.sfx('click'); }
      const pressed = stop && T >= stop - 60 && ph !== 'show' && T < stop + 900 || T >= fake - 60 && T < fake + HOLD + 120, list = [];
      list.push({ y: 126, run() { K.put(c, 'radio', quiet ? 3 : beat, 286, 129, 128, 244, .24); K.rag(c, pressed ? 1 : 0, 318, 128, .43, { sheet: 'rag2' }); } });
      const hot = inRing() && A.P.over ? nearest(A.P.x, A.P.y + 16, 32) : -1; if (hot >= 0) A.ui.cursor = 'pointer';
      chairs.forEach(([x, y], i) => { const no = taken.get(i); list.push({ y, run() { K.put(c, 'chair', no ? 1 : 0, x, y, 80, 180, i === hot ? .34 : .31); if (no) K.body(c, A, no, x, y - 17, { cell: 14 + Math.floor(t / 600 + i) % 2, k: .8, name: true }); } }); });
      for (const no of ring) {
        if (seated(no)) { const [x, y] = chairs[[...taken].find(([, n]) => n === no)[0]] || [CX, CY]; crowd.go(no, x, y, true); continue; }
        const gone = out.has(no), down = T < (trips.get(no) || 0); if (gone && ph !== 'show') continue;
        const [x, y] = pos(no, T), had = crowd.get(no); if (!down && !gone || !had) crowd.go(no, x, y, !had); const o = crowd.get(no), u = 3000 - (until - T), fell = gone && ph === 'show';
        list.push({ y: o.y, run() { K.body(c, A, no, o.x, o.y, { cell: fell || down ? 31 : o.go ? 8 + Math.floor(t / 85 + no * no) % 6 : Math.floor(t / 260 + no * no) % 4, dir: o.dir, k: .85, name: true, alpha: fell && A.host ? clamp((3000 - u) / 500, .2, 1) : 1 }); K.says(c, A, no, o.x, o.y - 54); } });
      }
      crowd.tick(); list.sort((a, b) => a.y - b.y).forEach(o => o.run());
      K.strip(c, A, '의자 뺏기', undefined, 0, { mid: '남은 사람 ' + ring.filter(no => !out.has(no)).length + '명 · 의자 ' + chairs.length + '개' });
      const say = ph === 'show' ? ['못 앉은 추랑이는 탈락이에요', C.red] : stop && T > stop + HOLD ? ['의자에 앉으세요!', C.amber] : null; if (say) { K.plate(c, 210, 142, 220, 27, 'rgba(12,16,36,.9)', 13); K.text(c, say[0], 320, 160.5, 14, say[1], 'center', .22); }
      if (A.host) { const go = ph === 'walk' && !stop && T > t0 + 2200; A.ui.main('halt', '노래 멈추기 (Space)', 170, 327, 170, 27, () => { if (!halt(A.t())) A.sfx('wrong', .4); }, { size: 12, off: !go }); A.ui.button('trick', '멈추는 척 (F) ' + tricks + '번', 350, 328, 122, 25, feint, { size: 10.4, off: !go || tricks < 1 }); }
      else if (inRing()) { K.plate(c, 152, 335, 336, 20, 'rgba(12,16,36,.84)', 10); K.text(c, '노래가 멈추면 빈 의자를 누르세요. Space는 가장 가까운 의자예요', 320, 349, 10.2, C.mint, 'center', .2); }
    },
    get over() { return A.host && done; },
    result() {
      const all = A.players(), key = no => (out.has(no) ? out.get(no) : 99), rows = all.slice().sort((a, b) => key(b) - key(a)), won = rows.filter(no => !out.has(no));
      return { title: won.length ? M.first(A, won[0]) : rows.length ? A.name(rows[0]) + ' 님이 가장 오래 버텼어요' : '끝났어요', list: rows.map(no => [no, out.has(no) ? out.get(no) + 1 + '번째 판 탈락' : '끝까지 앉음']) };
    },
  };
  function feint() { if (tricks < 1 || !trick(A.t())) { A.sfx('wrong', .4); return; } tricks--; A.sfx('move'); }
}
M.GAMES.chairs = { art: ['chair', 'radio', 'rag2'], make };
})();
