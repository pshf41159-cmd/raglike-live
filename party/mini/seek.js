/* 보물찾기. 풀밭 어딘가에 보물 상자가 묻혀 있다. 칸을 파면 보물까지 몇 칸 떨어졌는지 숫자가 나온다. 남이 판 숫자도 함께 보인다. 먼저 찾은 사람이 3점, 바로 옆을 판 사람은 1점이다.
   보물이 어디 있는지는 라그 화면만 안다. 한 번 파고 나면 잠깐 쉬어야 한다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const COLS = 12, ROWS = 8, S = 38, X0 = 24, Y0 = 44, COOL = 2400, TIME = 60000, SHOW = 4200;      // 풀밭의 칸 수와 크기, 자리, 한 번 파고 쉬는 시간, 한 판의 시간, 결과를 보여 주는 시간
const TINT = ['#ffd08a', '#ff8d84', '#ffb27a', '#ffe08a', '#b9e59a', '#9fdcc9', '#9fc8f0', '#a9b4ea'];
const PRIZE = [20, 21, 8, 9];                                                  // 상자에서 나오는 물건(things의 칸)

function make(A) {
  // dug {칸: {no, d 떨어진 칸 수, at}}, box 보물 자리(라그 화면만 알고, 찾은 뒤에 모두가 안다), rest 저마다 다시 팔 수 있는 때
  let i = -1, ph = '', until = 0, box = -1, won = -1, done = false, mine = { cell: -1, at: -1e9 }; const dug = new Map(), score = new Map(), rest = new Map(), people = () => [0, ...A.players()];
  const far = (a, b) => Math.max(Math.abs(a % COLS - b % COLS), Math.abs(Math.floor(a / COLS) - Math.floor(b / COLS))), hit = (x, y) => { const a = Math.floor((x - X0) / S), b = Math.floor((y - Y0) / S); return a >= 0 && b >= 0 && a < COLS && b < ROWS ? b * COLS + a : -1; }, mid = c => [X0 + (c % COLS + .5) * S, Y0 + (Math.floor(c / COLS) + .5) * S];
  function next(T) { if (i + 1 >= A.o.n || i >= 0 && !A.players().length) { done = true; return; } i++; dug.clear(); rest.clear(); won = -1; box = Math.floor(Math.random() * COLS * ROWS); ph = 'ready'; until = Math.round(T + 1500); mine = { cell: -1, at: -1e9 }; A.dirty(); }
  function dig(no, cell, T) {
    if (ph !== 'dig' || !Number.isInteger(cell) || cell < 0 || cell >= COLS * ROWS || dug.has(cell) || (rest.get(no) || 0) > T + 250) return; const d = far(cell, box); rest.set(no, T + COOL); dug.set(cell, { no, d, at: now() }); A.say({ d: [no, cell, d], i }); if (no || !d) A.sfx(d ? 'dig' : 'found', d ? .5 : 1);
    if (d < 2) score.set(no, (score.get(no) || 0) + (d ? 1 : 3)); if (!d) { won = no; ph = 'show'; until = Math.round(T + SHOW); A.loud('cheer', .7); } if (d < 2) A.dirty();
  }
  function press(cell) { if (!A.play || ph !== 'dig' || cell < 0 || dug.has(cell) || now() - mine.at < COOL) return; mine = { cell, at: now() }; A.sfx('dig', .7); if (A.host) dig(0, cell, A.t()); else A.send('d', i, cell); }
  return {
    free: () => false, start() { if (A.host) next(A.t()); },
    tick(T) { if (!A.host || done || !ph || T < until) return; if (ph === 'ready') { ph = 'dig'; until = Math.round(T + TIME); A.dirty(); } else if (ph === 'dig') { ph = 'show'; until = Math.round(T + SHOW); A.loud('wrong', .7); A.dirty(); } else next(T); },
    down(x, y) { press(hit(x, y)); }, hear(no, [k, n, cell]) { if (k === 'd' && n === i) dig(no, cell, A.t()); }, left(no) { score.delete(no); },
    state: () => ({ i, p: ph, u: until, w: won, b: ph === 'show' ? box : -1, d: [...dug].map(([cell, o]) => [cell, o.no, o.d]), s: [...score] }),
    ...(A.host ? {} : { state(d) { if (d.i !== i) { dug.clear(); mine = { cell: -1, at: -1e9 }; } i = d.i; ph = d.p; until = d.u; won = d.w; box = d.b; for (const [cell, no, far1] of d.d || []) if (!dug.has(cell)) dug.set(cell, { no, d: far1, at: now() }); score.clear(); for (const [no, v] of d.s || []) score.set(no, v); } }),
    fast(d) { if (!d.d || d.i !== i || dug.has(d.d[1])) return; const [no, cell, d1] = d.d; dug.set(cell, { no, d: d1, at: now() }); if (!d1) A.sfx('found'); else if (no !== A.me || !A.play) A.sfx('dig', .5); },
    draw(c, T) {
      const t = now(), w = COLS * S, h = ROWS * S, over = A.play && ph === 'dig' && A.P.over ? hit(A.P.x, A.P.y) : -1, left = clamp(1 - (t - mine.at) / COOL, 0, 1), show = ph === 'show'; K.back(c, 'bg_yard'); K.plate(c, X0 - 6, Y0 - 6, w + 12, h + 12, '#46603a', 9); c.save(); c.beginPath(); c.roundRect(X0, Y0, w, h, 5); c.clip(); for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) K.cell(c, 'grass', 0, X0 + a * 160, Y0 + b * 160, 160.5, 160.5); c.restore();
      for (let k = 0; k < COLS * ROWS; k++) if ((k % COLS + Math.floor(k / COLS)) % 2) { const [x, y] = mid(k); K.plate(c, x - S / 2, y - S / 2, S, S, 'rgba(20,44,30,.16)', 0); }
      if (over >= 0 && !dug.has(over)) { const [x, y] = mid(over); K.plate(c, x - S / 2 + 1, y - S / 2 + 1, S - 2, S - 2, left ? 'rgba(20,26,50,.3)' : 'rgba(255,240,200,.4)', 6); if (!left) A.ui.cursor = 'pointer'; }
      if (mine.cell >= 0 && !dug.has(mine.cell) && t - mine.at < 900) { const [x, y] = mid(mine.cell); K.put(c, 'hole', 0, x, y + 3, 128, 62, .12, { alpha: .6 }); }
      for (const [cell, o] of dug) { const [x, y] = mid(cell), age = t - o.at, pop = age < 160 ? .7 + age / 160 * .3 : 1; K.put(c, 'hole', 0, x, y + 5, 128, 62, .145 * pop); if (o.d) K.text(c, String(o.d), x, y + 8, 18 * pop, TINT[Math.min(o.d, TINT.length - 1)], 'center', .34); if (age < 60 && !o.hit) { o.hit = true; A.spark.pop(x, y, 34); } }
      // 누가 팠는지 작은 얼굴로 알려 준다
      for (const [cell, o] of dug) if (t - o.at < 2600 || o.no === A.me && A.play) { const [x, y] = mid(cell); c.save(); c.globalAlpha *= o.no === A.me && A.play ? .9 : clamp((2600 - (t - o.at)) / 500, 0, 1); K.face(c, A, o.no, x + 11, y - 10, 15); c.restore(); }
      if (show && box >= 0) { const [x, y] = mid(box); if (K.ready(K.image('chest'))) K.put(c, 'chest', won < 0 ? 0 : 1, x, y + 14, 128, 236, .3); else K.cell(c, 'things', PRIZE[i % PRIZE.length], x - 23, y - 30, 46, 46); }
      K.strip(c, A, '보물찾기 ' + clamp(i + 1, 1, A.o.n) + ' / ' + A.o.n, ph === 'dig' ? until - T : undefined, TIME, {}); const say = ph === 'ready' ? '보물을 묻었어요!' : show ? (won < 0 ? '아무도 못 찾았어요' : (won ? K.short(A.name(won), 9) + ' 님이' : '라그가') + ' 찾았어요!') : '';
      if (say) { K.plate(c, 112, 162, 280, 44, 'rgba(12,16,36,.92)', 15); K.text(c, say, 252, 191, 19, C.amber, 'center', .2); } if (A.play && ph === 'dig') { const [x, y] = [A.P.x, A.P.y]; if (left && A.P.over && !A.P.touch) { K.plate(c, x - 18, y + 16, 36, 6, 'rgba(12,16,36,.9)', 3); K.plate(c, x - 17, y + 17, Math.max(4, 34 * (1 - left)), 4, C.mint, 2); } else if (left) { K.plate(c, 180, 350, 144, 6, 'rgba(12,16,36,.9)', 3); K.plate(c, 181, 351, Math.max(4, 142 * (1 - left)), 4, C.mint, 2); } }
      const rows = people().map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '점' })); K.ranks(c, A, 500, 28, 134, 328, rows, { title: '점수' });
    },
    get over() { return A.host && done; }, result() { const rows = people().map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]); return { title: M.first(A, rows[0][0]), list: rows.map(([no, v]) => [no, v + '점']) }; },
  };
}
M.GAMES.seek = { art: ['hole', 'things', 'grass', 'chest', 'rag'], make };
})();
