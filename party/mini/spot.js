/* 틀린 그림 찾기. 두 그림에서 다른 곳 다섯 군데를 누른다. 다 찾으면 다음 그림이 나온다. 시간 안에 많이 찾은 사람이 이긴다.
   그림은 씨앗 하나로 만들어서 모두 같은 문제를 같은 차례로 푼다. 구경하는 사람은 라그의 판을 본다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const RW = 900, RH = 840, PW = 252, PH = PW * RH / RW, Y = 58, LEFT = 8, RIGHT = 266, NEED = 5, STOP = 2000, S = PW / RW, SHELF = [220, 410, 600, 808];
// 물건 그림의 짝: 앞의 24칸은 둘씩 색만 다르다(8 곰과 9 토끼, 18 수박과 19 바나나는 짝이 아니다). TURN 뒤집으면 티가 나는 물건
const twin = i => (i < 24 && ![8, 9, 18, 19].includes(i) || i === 32 || i === 33 ? i ^ 1 : -1), TURN = [19, 24, 26, 30, 31, 32, 33, 36, 37], TALL = [24, 35];
// n번째 그림. things [{i 물건, x, y, k 크기, flip}], diffs {things의 번호: 오른쪽 그림에서의 모습(null이면 없다)}
function scene(seed, n) {
  const f = K.rng(seed + n * 7919), things = [], used = new Set(), take = ok => { let i; do i = f.int(40); while (used.has(i) || twin(i) >= 0 && used.has(twin(i)) || ok && !ok(i)); used.add(i); return i; };
  SHELF.forEach((y, row) => { const count = row === 3 ? 3 : 4, gap = (row === 3 ? 760 : 800) / count, from = row === 3 ? 70 : 50; for (let k = 0; k < count; k++) { const i = take(row === 3 ? null : j => !TALL.includes(j)), big = row === 3 ? 1.36 : 1.18; things.push({ i, x: from + gap * (k + .5) + (f() - .5) * (gap - 150) * .7, y, k: big, flip: TURN.includes(i) && f() < .5 }); } });
  const diffs = new Map(), order = f.mix(things.map((_, j) => j)), ways = f.mix(['color', 'gone', 'other', 'color', 'turn', 'big', 'gone', 'other']);
  for (const way of ways) {
    if (diffs.size >= NEED) break;
    const j = order.find(q => !diffs.has(q) && (way !== 'color' || twin(things[q].i) >= 0) && (way !== 'turn' || TURN.includes(things[q].i))); if (j === undefined) continue; const o = things[j];
    diffs.set(j, way === 'gone' ? null : way === 'color' ? { ...o, i: twin(o.i) } : way === 'other' ? { ...o, i: take(q => !TALL.includes(q)), flip: false } : way === 'turn' ? { ...o, flip: !o.flip } : { ...o, k: o.k * .68 });
  }
  return { room: 'room' + f.int(3), things, diffs, swap: f() < .5 };
}

function make(A) {
  const total = A.o.time * 1000, R = K.race(A, { most: 400, unit: '개', board: () => [level, [...found]] }), kept = new Map(); let level = 0, found = new Set(), done = false, stop = -1e9, doneAt = 0, ragLevel = 0, ragFound = new Set(), miss = null;
  const get = n => { if (!kept.has(n)) { if (kept.size > 6) kept.clear(); kept.set(n, scene(A.seed, n)); } return kept.get(n); }, own = () => A.host || A.play && !done;
  function hit(x, y) {
    if (!A.play || done || doneAt || now() < stop || y < Y || y > Y + PH) return; const side = x >= LEFT && x <= LEFT + PW ? LEFT : x >= RIGHT && x <= RIGHT + PW ? RIGHT : 0; if (!side) return;
    const px = (x - side) / S, py = (y - Y) / S, { things, diffs } = get(level); let best = -1, gap = 96;
    for (const j of diffs.keys()) { const o = things[j], d = Math.hypot(o.x - px, o.y - 62 * o.k - py); if (d < gap) { gap = d; best = j; } }
    if (best < 0) { stop = now() + STOP; miss = { x, y }; A.sfx('wrong', .8); return; } if (found.has(best)) return;
    found.add(best); R.add(1); A.sfx(found.size === NEED ? 'correct' : 'found'); const o = things[best]; for (const at of [LEFT, RIGHT]) A.spark.word(at + o.x * S, Y + (o.y - 130 * o.k) * S - 4, '찾았어요', C.mint, 11); if (found.size === get(level).diffs.size) doneAt = now();
  }
  return {
    start() { R.start(); }, down: hit,
    tick(T) { if (doneAt && now() - doneAt > 900) { level++; found = new Set(); doneAt = 0; } if (A.play && !done && T >= total) { done = true; R.finish(); A.sfx('finish', .6); } R.tick(); },
    draw(c, T) {
      const t = now(), mine = own(), n = mine ? level : ragLevel, got = mine ? found : ragFound, { room, things, diffs, swap } = get(n); K.back(c, 'bg_board');
      for (const [x, second] of [[LEFT, false], [RIGHT, true]]) {
        K.plate(c, x - 3, Y - 3, PW + 6, PH + 6, '#151b38', 6); c.save(); c.beginPath(); c.rect(x, Y, PW, PH); c.clip(); K.cell(c, room, 0, x, Y, PW, PH);
        things.forEach((o, j) => { const p = second !== swap && diffs.has(j) ? diffs.get(j) : o; if (p) K.put(c, 'things', p.i, x + p.x * S, Y + p.y * S, 64, 120, p.k * S, { flip: p.flip }); }); c.restore();
        for (const j of got) { const o = things[j]; if (!o) continue; c.strokeStyle = '#fffdf6'; c.lineWidth = 4.4; c.beginPath(); c.arc(x + o.x * S, Y + (o.y - 62 * o.k) * S, 25, 0, 7); c.stroke(); c.strokeStyle = '#1f9d6b'; c.lineWidth = 2.4; c.stroke(); }
      }
      const cold = mine && t < stop; if (cold) { K.plate(c, LEFT, Y, RIGHT + PW - LEFT, PH, 'rgba(12,16,36,.55)', 4); K.plate(c, 163, Y + 96, 200, 44, 'rgba(12,16,36,.92)', 12); K.text(c, '여기는 같아요', 263, Y + 114, 13, C.red, 'center', .2); K.text(c, Math.ceil((stop - t) / 1000) + '초 뒤에 다시 누를 수 있어요', 263, Y + 131, 10, C.ivory, 'center', .2); if (miss) K.text(c, '✕', miss.x, miss.y + 7, 20, C.red, 'center', .3); }
      else if (mine && A.play && A.P.over && A.P.y > Y && A.P.y < Y + PH && A.P.x > LEFT && A.P.x < RIGHT + PW) A.ui.cursor = 'crosshair';
      K.strip(c, A, mine ? '틀린 그림 찾기' : '틀린 그림 찾기 · 라그의 판', total - T, total); K.text(c, n + 1 + '번째 그림', LEFT + 2, 46, 11.4, C.ivory, 'left', .25); K.text(c, '다른 곳 ' + diffs.size + '군데 가운데 ' + got.size + '군데 찾음', RIGHT + PW - 2, 46, 11.4, C.amber, 'right', .25);
      for (let j = 0; j < diffs.size; j++) K.plate(c, 263 - diffs.size * 13 + j * 26 + 2, Y + PH + 12, 22, 10, j < got.size ? '#8fe3c4' : '#33406b', 5); K.text(c, '두 그림에서 서로 다른 곳을 누르세요', 263, Y + PH + 42, 12, C.soft, 'center', .22); K.ranks(c, A, 526, 27, 109, 330, R.rows(), { title: '찾은 수' });
    },
    hear: (no, a) => R.hear(no, a), left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done),
    fast(d) { R.fast(d); if (Array.isArray(d.b)) { if (d.b[0] !== ragLevel) ragFound = new Set(); ragLevel = clamp(d.b[0] | 0, 0, 999); ragFound = new Set(d.b[1] || []); } },
    get over() { return R.over; }, result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.spot = { art: ['things', 'room0', 'room1', 'room2'], make };
})();
