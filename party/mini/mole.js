/* 두더지 잡기. 추랑이는 구멍을 누르고 있으면 나오고 떼면 숨는다. 오래 나와 있을수록 큰 점수를 얻지만 라그의 망치에 맞으면 그 점수는 사라진다.
   누가 어느 구멍에 나와 있고 맞았는지는 라그 화면이 정한다. 빈 구멍에서는 아무도 조종하지 않는 추랑이가 나온다(번호가 0보다 작다). */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const HOLES = []; for (const y of [150, 228, 306]) for (let i = 0; i < 5; i++) HOLES.push([60 + i * 98, y]);
const RISE = 150, SINK = 300, MOST = 2500, REST = 900, HURT = 2400, SWING = 360, CATCH = 20, EXTRA = 5;
const worth = ms => (ms < 500 ? 0 : Math.round(5 + clamp((ms - 600) / 1900, 0, 1) * 35));   // 나와 있던 시간의 점수
const holeAt = (x, y) => HOLES.findIndex(([a, b]) => Math.abs(x - a) < 47 && y > b - 58 && y < b + 20);

function make(A) {
  // slots: 구멍마다 {no, at 나온 때, end 숨기 시작한 때(0이면 아직), hit, up, down} up과 down은 이 화면에서 본 때
  const slots = HOLES.map(() => null), score = new Map([[0, 0]]), rest = new Map(), strikes = []; let mine = null, coolAt = 0, swingAt = -1e9, serial = 0, sayAt = 0, sent = '', extraAt = 0, lastHole = -1;
  const busy = (i, T) => slots[i] && !(slots[i].end && T > slots[i].end + SINK + 80), give = (no, n) => score.set(no, Math.max(0, (score.get(no) || 0) + n));
  // 얼마나 올라와 있는가(0~1)
  const height = (o, T) => Math.min(clamp((T - o.up) / RISE, 0, 1), o.down ? 1 - clamp((T - o.down - (o.hit ? 220 : 0)) / SINK, 0, 1) : 1);
  function share(T, force) {
    if (!force && now() - sayAt < Math.max(300, A.gap() * 1.5)) return;
    const d = { h: slots.map((o, i) => o && [i, o.no, Math.round(o.at), Math.round(o.end), o.hit]).filter(Boolean), s: [...score] }, s = JSON.stringify(d);
    if (s !== sent || now() - sayAt > 1500) { sent = s; sayAt = now(); A.say(d); }
  }
  function come(i, no, T) { slots[i] = { no, at: T, end: 0, hit: 0, up: T, down: 0 }; }
  function hide(o, T, dur) { if (o.end) return; o.end = o.down = T; if (o.no > 0) { rest.set(o.no, T + REST); const n = o.hit ? 0 : worth(dur); if (n) { give(o.no, n); A.tell(o.no, { p: n }); } } }
  // 라그가 망치를 내리친다
  function swing(x, y) {
    const T = A.t(), i = holeAt(x, y), o = i >= 0 && busy(i, T) ? slots[i] : null, [hx, hy] = i >= 0 ? HOLES[i] : [x, y];
    if (T < swingAt + SWING) return;
    swingAt = T; strikes.push({ x: i >= 0 ? hx : x, y: i >= 0 ? hy - 20 : y, at: now() }); A.sfx('drop', .8); let hit = 0;
    if (o && !o.hit && height(o, T) > .3) {
      hit = 1; o.hit = 1; const n = o.no > 0 ? CATCH : EXTRA; give(0, n); if (o.end) o.down = T; else hide(o, T, 0); if (o.no > 0) rest.set(o.no, T + HURT);
      A.spark.word(hx, hy - 66, '+' + n, C.amber, o.no > 0 ? 19 : 13); A.spark.pop(hx, hy - 24, 66); A.sfx('caught');
    }
    A.say({ w: [Math.round(i >= 0 ? hx : x), Math.round(i >= 0 ? hy - 20 : y), hit] }); share(T, true);
  }
  function extras(T) {
    const out = slots.filter((o, i) => busy(i, T) && !o.end).length, want = A.players().length < 4 ? 4 : 3;
    for (const o of slots) if (o && o.no < 0 && !o.end && T > o.at + o.stay) hide(o, T, 0);
    if (out >= want || T < extraAt) return;
    const free = HOLES.map((_, i) => i).filter(i => !busy(i, T) && i !== lastHole); if (!free.length) return;
    const i = lastHole = free[Math.floor(Math.random() * free.length)]; come(i, -1 - serial++ % 9, T); slots[i].stay = 800 + Math.random() * 1200; extraAt = T + 160 + Math.random() * 420;
  }
  function drop(T) { if (!mine || mine.end) return; mine.end = mine.down = T; coolAt = T + REST; A.send('d', Math.round(T)); A.sfx('move', .6); }
  return {
    tick(T) {
      if (A.host) { extras(T); for (const o of slots) if (o && o.no > 0 && !o.end && T > o.at + MOST + 500) hide(o, T, MOST); share(T); return; }
      if (mine && !mine.end && T > mine.at + MOST) drop(T); if (mine && !mine.end && !mine.ok && T > mine.at + 1500) { mine.end = mine.down = T; }
    },
    down(x, y) {
      if (A.host) { swing(x, y); return; }
      const T = A.t(), i = holeAt(x, y);
      if (!A.play || i < 0 || T < 0) return;
      if (T < coolAt) { A.sfx('wrong', .4); return; }
      if (busy(i, T) && slots[i].no !== A.me) { A.sfx('wrong', .5); A.spark.word(HOLES[i][0], HOLES[i][1] - 66, '다른 추랑이가 있어요', C.red, 10); coolAt = T + 250; return; }
      mine = { i, no: A.me, at: T, end: 0, hit: 0, up: T, down: 0, ok: false }; A.send('u', i, Math.round(T)); A.sfx('pop_up', .8);
    },
    up() { if (!A.host) drop(A.t()); }, release() { if (!A.host) drop(A.t()); },
    draw(c, T) {
      const t = now(); K.back(c, 'bg_yard');
      HOLES.forEach(([x, y], i) => {
        const self = mine && mine.i === i && height(mine, T) > 0 ? mine : null, o = self || (slots[i] && slots[i].no !== A.me ? slots[i] : null), h = o ? height(o, T) : 0;
        K.put(c, 'hole', 0, x, y, 128, 62, .4);
        if (h > 0) {
          const e = 1 - (1 - h) * (1 - h); c.save(); c.beginPath(); c.rect(x - 50, y - 100, 100, 110); c.clip();
          K.person(c, A.look(o.no), x, y + 15 + (1 - e) * 66, o.hit ? 29 : self ? 4 + Math.floor(t / 150) % 2 : Math.floor(t / 230 + i) % 4, 1.36, { dir: i % 2 ? -1 : 1 }); c.restore();
        }
        K.put(c, 'hole', 1, x, y, 128, 62, .4);
        if (h > .6 && o.no > 0 && !o.hit) K.text(c, self ? '나' : A.name(o.no), x, y - 52, self ? 11 : 9, self ? C.mint : C.ivory, 'center');
        if (self && !self.end && !self.hit) { const n = worth(T - self.at); if (n) K.text(c, '+' + n, x, y - 65, 13, C.amber, 'center'); }
      });
      while (strikes.length && t - strikes[0].at > 340) strikes.shift();
      for (const s of strikes) { const u = t - s.at; K.put(c, 'hammer', u < 45 ? 1 : u < 130 ? 2 : u < 230 ? 3 : 4, s.x, s.y + 8, 110, 206, .46, { alpha: clamp((340 - u) / 70, 0, 1) }); }
      if (A.host && A.P.over && !strikes.length && A.P.x < 512) { K.put(c, 'hammer', 0, A.P.x, A.P.y + 8, 110, 206, .46, { alpha: T < swingAt + SWING ? .5 : 1 }); A.ui.cursor = 'crosshair'; }
      if (A.play && !A.host && A.P.x < 512 && holeAt(A.P.x, A.P.y) >= 0) A.ui.cursor = 'pointer';
      const total = M.DATA.GAMES.mole.time(A.o); K.strip(c, A, '두더지 잡기', total - T, total);
      K.ranks(c, A, 524, 27, 111, 330, [...score].filter(([no]) => !no || A.name(no)).sort((a, b) => b[1] - a[1]).map(([no, n]) => ({ no, text: n + '점' })), { title: '점수' });
      if (A.play && !A.host) { const text = T < coolAt ? '잠깐 쉬는 중이에요' : mine && !mine.end ? '떼면 숨어요' : '구멍을 누르고 있으면 나와요'; K.plate(c, 150, 336, 212, 19, 'rgba(12,16,36,.8)', 9.5); K.text(c, text, 256, 349.6, 10.4, T < coolAt ? C.soft : C.mint, 'center', .2); }
    },
    hear(no, [k, a, t]) {
      const T = A.t(), i = slots.findIndex(o => o && o.no === no && !o.end);
      if (k === 'u' && HOLES[a] && i < 0 && !busy(a, T) && T >= (rest.get(no) || 0) - 500) { come(a, no, T); slots[a].from = Number.isInteger(t) ? clamp(t, T - 900, T) : T; if (!score.has(no)) score.set(no, 0); share(T, true); }
      if (k === 'd' && i >= 0) { const o = slots[i]; hide(o, T, clamp((Number.isInteger(a) ? a : T) - o.from, 0, Math.min(MOST, T - o.from))); share(T, true); }
    },
    left(no) { score.delete(no); const o = slots.find(s => s && s.no === no && !s.end); if (o) hide(o, A.t(), 0); },
    fast(d) {
      const T = A.t();
      if (d.w) { strikes.push({ x: +d.w[0], y: +d.w[1], at: now() }); A.sfx(d.w[2] ? 'caught' : 'drop', .6); if (d.w[2]) A.spark.pop(+d.w[0], +d.w[1] - 4, 66); }
      if (d.s) { score.clear(); for (const [no, n] of d.s) score.set(no, +n || 0); }
      if (!d.h) return;
      const on = new Map(d.h.map(h => [h[0], h]));
      slots.forEach((o, i) => {
        const h = on.get(i); if (!h) { if (o && !o.down) o.end = o.down = T; return; }
        const [, no, at, end, hit] = h; if (!o || o.at !== at || o.no !== no) { if (end && !hit) return; o = slots[i] = { no, at, end: 0, hit: 0, up: T, down: 0 }; }
        if (end && !o.end) { o.end = end; o.down = T; } if (hit && !o.hit) { o.hit = 1; o.down = T; }
        if (no === A.me && mine && mine.i === i) { mine.ok = true; if (hit && !mine.hit) { mine.hit = 1; if (!mine.end) mine.end = T; mine.down = T; coolAt = T + HURT - 300; A.spark.word(HOLES[i][0], HOLES[i][1] - 70, '잡혔어요', C.red, 14); } }
        else if (mine && mine.i === i && !mine.ok && !mine.end && !end) mine.end = mine.down = T;                 // 다른 추랑이가 먼저 들어갔다
      });
    },
    told(d) { if (d.p && mine) A.spark.word(HOLES[mine.i][0], HOLES[mine.i][1] - 60, '+' + d.p + '점', C.amber, 16); },
    result() { const rows = [...score].filter(([no]) => !no || A.name(no)).sort((a, b) => b[1] - a[1]); return { title: M.first(A, rows[0]?.[0]), list: rows.map(([no, n]) => [no, n + '점']) }; },
  };
}
M.GAMES.mole = { art: ['hole', 'hammer'], make };
})();
