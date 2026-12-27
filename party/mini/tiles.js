/* 컬러타일. 23x15 판에 열 가지 색의 타일이 스무 장씩 있다. 빈칸을 누르면 네 방향에서 처음 만나는 타일을 보고, 색이 같은 것끼리 사라진다.
   모두 같은 판을 받아 저마다 풀고 점수를 겨룬다. 구경하는 사람은 라그의 판을 본다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, clamp } = K;
const COLS = 23, ROWS = 15, S = 22, X = 6, Y = 27, KINDS = 10, EACH = 20, MISS = 10000, SIDE = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const spot = i => [X + (i % COLS + .5) * S, Y + (Math.floor(i / COLS) + .5) * S];
const at = (x, y) => { const a = Math.floor((x - X) / S), b = Math.floor((y - Y) / S); return a >= 0 && a < COLS && b >= 0 && b < ROWS ? b * COLS + a : -1; };
// 빈칸 i를 누르면 사라질 타일들
function hits(board, i) {
  const x = i % COLS, y = Math.floor(i / COLS), out = [];
  for (const [dx, dy] of SIDE) for (let a = x + dx, b = y + dy; a >= 0 && a < COLS && b >= 0 && b < ROWS; a += dx, b += dy) { const n = b * COLS + a; if (board[n] >= 0) { out.push(n); break; } }
  return out.filter(n => out.some(m => m !== n && board[m] === board[n]));
}
function make(A) {
  const mine = K.rng(A.seed).mix(Array.from({ length: COLS * ROWS }, (_, i) => (i < KINDS * EACH ? i % KINDS : -1))), rag = mine.slice(), total = A.o.time * 1000;
  const R = K.race(A, { most: KINDS * EACH, unit: '점', board: () => K.pack(mine.map(v => v >= 0)) });
  let misses = 0, done = false, why = '';
  const left = t => total - t - misses * MISS, shown = () => (A.play && !done ? mine : A.host ? mine : rag);
  function stop(text) { if (done) return; done = true; why = text; R.finish(); }
  return {
    start() { R.start(); },
    tick(t) { if (A.play && !done && left(t) <= 0) { stop('시간이 다 됐어요'); A.sfx('finish', .6); } R.tick(); },
    down(x, y) {
      const i = at(x, y);
      if (!A.play || done || i < 0 || mine[i] >= 0 || left(A.t()) <= 0) return;
      const gone = hits(mine, i), [cx, cy] = spot(i);
      if (!gone.length) { misses++; A.spark.word(cx, cy - 6, '−10초', C.red, 14); A.sfx('wrong'); return; }
      for (const n of gone) { mine[n] = -1; A.spark.pop(...spot(n), 40); }
      R.add(gone.length); A.spark.word(cx, cy - 6, '+' + gone.length); A.sfx('tile');
      if (!mine.some((v, n) => v < 0 && hits(mine, n).length)) stop('더 없앨 수 있는 타일이 없어요');
    },
    draw(c, t) {
      const board = shown(), self = A.play && !done, hot = self ? at(A.P.x, A.P.y) : -1;
      K.back(c, 'bg_board'); K.plate(c, X - 3, Y - 3, COLS * S + 6, ROWS * S + 6, '#0e1330', 5);
      board.forEach((v, i) => {
        const x = X + i % COLS * S, y = Y + Math.floor(i / COLS) * S;
        if (v >= 0) K.cell(c, 'tiles', v, x + .5, y + .5, S - 1, S - 1); else { c.fillStyle = i === hot ? '#5a6da6' : (i % COLS + Math.floor(i / COLS)) % 2 ? '#1a2145' : '#212a54'; c.fillRect(x, y, S, S); }
      });
      if (hot >= 0 && mine[hot] < 0) A.ui.cursor = 'pointer';
      const time = A.play && !done ? left(t) : total - t;
      K.strip(c, A, A.play && !done || A.host ? '컬러타일' : '컬러타일 · 라그의 판', time, total);
      K.ranks(c, A, 518, 27, 117, 330, R.rows(), { title: '점수' });
      if (A.play && done) { const top = A.host ? 176 : 330; K.plate(c, 120, top - 20, 280, 34, 'rgba(12,16,36,.9)', 17); K.text(c, why + ' · ' + R.mine.s + '점', 260, top + 2, 12.5, C.amber, 'center', .2); }
    },
    hear: (no, a) => R.hear(no, a), left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done),
    fast(d) {
      R.fast(d);
      if (!d.b) return;
      const on = K.unpack(d.b, rag.length), gone = []; rag.forEach((v, i) => { if (v >= 0 && !on[i]) { rag[i] = -1; gone.push(i); } });
      if (shown() === rag && gone.length < 9) for (const i of gone) A.spark.pop(...spot(i), 40);
    },
    get over() { return R.over; },
    result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.first = (A, no) => (no === undefined ? '끝났어요' : no ? A.name(no) + ' 님이 1등이에요' : '라그가 1등이에요');
M.GAMES.tiles = { art: ['tiles'], make };
})();
