/* 오셀로. 가로세로 여섯 칸짜리 판에서 한다. 내 알로 상대 알을 양쪽에서 끼우면 내 색으로 뒤집힌다. 둘 곳이 모두 없어졌을 때 알이 더 많은 쪽이 이긴다. 추랑이들은 둘 자리를 투표한다. 차례와 투표는 duel.js가 맡는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now } = K;
const N = 6, X = 13, Y = 28, SIZE = 326, KB = SIZE / 960, E = 45 * KB, S = 145 * KB, STEP = 75, WAY = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
function make(A) {
  const board = Array(N * N).fill(-1); let last = -1, turned = new Map(), beat = 0;       // turned {자리: [바뀌는 때, 옛 색]}
  const first = A.o.first === 'them' ? 1 : 0, spot = i => [X + E + (i % N + .5) * S, Y + E + (Math.floor(i / N) + .5) * S], stone = w => (w === first ? 0 : 1), total = w => board.filter(v => v === w).length;
  function flips(i, who) { if (i < 0 || i >= N * N || board[i] >= 0) return []; const out = []; for (const [dx, dy] of WAY) { const line = []; for (let a = i % N + dx, b = Math.floor(i / N) + dy; a >= 0 && b >= 0 && a < N && b < N; a += dx, b += dy) { const v = board[b * N + a]; if (v < 0) break; if (v === who) { out.push(...line); break; } line.push(b * N + a); } } return out; }
  const any = who => board.some((v, i) => v < 0 && flips(i, who).length > 0), chip = (c, w, x, y, size, o) => K.put(c, 'stone', stone(w), x, y, 62, 63, size / 118, o);
  function reset() { board.fill(-1); last = -1; turned.clear(); board[14] = board[21] = 1 - first; board[15] = board[20] = first; } reset();
  const D = M.duel(A, {
    name: '오셀로', rule: '상대 알을 양쪽에서 끼우면 내 알로 뒤집혀요. 끝났을 때 알이 더 많으면 이겨요.', no: '뒤집을 알이 있는 자리에만 둘 수 있어요', chip, reset, legal: (i, who) => flips(i, who).length > 0, more: w => total(w) + '개',
    play(i, who, live) {
      const list = flips(i, who); turned.clear(); board[i] = who; last = i; if (live) { A.sfx('stone', .8); const t = now(), far = j => Math.max(Math.abs(j % N - i % N), Math.abs(Math.floor(j / N) - Math.floor(i / N))); for (const j of list) turned.set(j, [t + 120 + far(j) * STEP, board[j]]); beat = 0; } for (const j of list) board[j] = who;
      const foe = 1 - who; if (any(foe)) return { won: -1 }; if (any(who)) return { won: -1, next: who, note: (foe ? '추랑이들은' : '라그는') + ' 둘 곳이 없어서 넘어가요' }; const a = total(0), b = total(1); return { won: a === b ? 2 : a > b ? 0 : 1 };
    },
    at(x, y) { const a = Math.floor((x - X - E) / S), b = Math.floor((y - Y - E) / S); return a < 0 || b < 0 || a >= N || b >= N ? -1 : b * N + a; },
  });
  return {
    ...D.api, get over() { return D.api.over; },
    draw(c) {
      const t = now(), who = A.host ? 0 : 1, hot = A.P.over ? Math.floor((A.P.x - X - E) / S) : -1, hy = Math.floor((A.P.y - Y - E) / S), at = hot >= 0 && hot < N && hy >= 0 && hy < N ? hy * N + hot : -1; K.back(c, 'bg_board'); K.cell(c, 'othello', 0, X, Y, SIZE, SIZE); let rang = 0;
      board.forEach((w, i) => { if (w < 0) return; const [x, y] = spot(i), q = turned.get(i), u = q ? t - q[0] : 1e9, big = u >= 0 && u < 150 ? 1.16 - u / 150 * .16 : 1; if (q && u >= 0) rang++; chip(c, u < 0 ? q[1] : w, x, y, S * .84 * big); }); if (rang > beat) { beat = rang; A.sfx('turnover', .7); }
      if (last >= 0) { const [x, y] = spot(last); K.cell(c, 'stone', 2, x - S * .4, y - S * .4, S * .8, S * .8); }
      if (D.my()) for (let i = 0; i < N * N; i++) if (flips(i, who).length) { const [x, y] = spot(i); if (i === at) { A.ui.cursor = 'pointer'; chip(c, who, x, y, S * .84, { alpha: .6 }); } else K.plate(c, x - 3, y - 3, 6, 6, 'rgba(247,240,222,.6)', 3); }
      if (D.turn === 1 && D.won < 0) { const n = D.count(), best = Math.max(0, ...n.values()); for (const [i, v] of n) { const [x, y] = spot(i); chip(c, 1, x, y, S * .84, { alpha: v === best ? .8 : .5 }); K.text(c, String(v), x, y + 5, 14, v === best ? C.amber : C.ivory, 'center', .36); } if (D.mine >= 0) { const [x, y] = spot(D.mine); c.strokeStyle = C.mint; c.lineWidth = 2.2; c.beginPath(); c.arc(x, y, S * .46, 0, 7); c.stroke(); } }
      D.side(c);
    },
  };
}
M.GAMES.othello = { art: ['othello', 'stone'], make };
})();
