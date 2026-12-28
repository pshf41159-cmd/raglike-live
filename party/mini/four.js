/* 사목. 세워 둔 판의 위에서 알을 떨어뜨려 네 개를 먼저 나란히 만든다. 라그와 추랑이들이 번갈아 두고, 추랑이들은 어느 줄에 넣을지 투표한다. 차례와 투표는 duel.js가 맡는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now } = K;
const N = 7, H = 6, S = 47, X = 12, Y = 70, FALL = 1900, KR = S / 140, KD = 112 / 140 * S / 118 * 1.05;
function make(A) {
  const board = Array(N * H).fill(-1); let last = -1, dropAt = -1e9, rang = true, row = [];
  const spot = i => [X + (i % N + .5) * S, Y + (Math.floor(i / N) + .5) * S], room = a => { for (let b = H - 1; b >= 0; b--) if (board[b * N + a] < 0) return b * N + a; return -1; }, chip = (c, w, x, y, size, o) => K.put(c, 'disc', w, x, y, 64, 64, size / 118, o);
  function four(i, who) { for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const line = [i]; for (const s of [1, -1]) for (let n = 1; n < 4; n++) { const a = i % N + dx * n * s, b = Math.floor(i / N) + dy * n * s; if (a < 0 || b < 0 || a >= N || b >= H || board[b * N + a] !== who) break; line.push(b * N + a); } if (line.length > 3) return line; } return null; }
  const D = M.duel(A, {
    name: '사목', rule: '알 네 개를 먼저 나란히 만들면 이겨요. 가로, 세로, 대각선 모두 돼요.', no: '이 줄은 꽉 찼어요', chip, reset() { board.fill(-1); last = -1; row = []; }, legal: a => a >= 0 && a < N && room(a) >= 0,
    play(a, who, live) { const i = room(a); if (i < 0) return { won: -1 }; board[i] = who; last = i; dropAt = live ? now() : -1e9; rang = !live; if (live) A.sfx('move', .6); const line = four(i, who); if (line) { row = line; return { won: who }; } return { won: board.every(v => v >= 0) ? 2 : -1 }; },
    at: (x, y) => (x >= X && x < X + N * S && y > 24 ? Math.floor((x - X) / S) : -1),
  });
  return {
    ...D.api, get over() { return D.api.over; }, key(code, on, again) { const n = /^(?:Digit|Numpad)([1-7])$/.exec(code); if (!n) return false; if (on && !again) D.pick(n[1] - 1); return true; },
    draw(c) {
      const t = now(), hot = A.P.over ? Math.floor((A.P.x - X) / S) : -1, inside = hot >= 0 && hot < N && A.P.y > 24, who = A.host ? 0 : 1; K.back(c, 'bg_board'); K.plate(c, X - 5, Y - 3, N * S + 10, H * S + 8, '#1a2145', 9);
      board.forEach((w, i) => { if (w < 0) return; const [x, y] = spot(i); let yy = y; if (i === last) { const u = (t - dropAt) / 1000, far = y - 44, fall = Math.sqrt(2 * far / FALL); if (u < fall) yy = 44 + FALL * u * u / 2; else { if (!rang) { rang = true; A.sfx('disc', .9); } const v = u - fall, up = FALL * fall * .22, span = 2 * up / FALL; if (v < span) yy = y - (up * v - FALL * v * v / 2); } } const win = row.includes(i) && t - dropAt > 700; chip(c, w, x, win ? yy - Math.abs(Math.sin(t / 190 - i)) * 3 : yy, 118 * KD); });
      K.put(c, 'rack', 0, X, Y, 0, 0, KR); if (row.length && t - dropAt > 700) for (const i of row) { const [x, y] = spot(i); c.strokeStyle = '#fffdf6'; c.lineWidth = 2.6; c.beginPath(); c.arc(x, y, S * .4, 0, 7); c.stroke(); }
      const n = D.count(), best = Math.max(0, ...n.values()); if (D.turn === 1 && D.won < 0) for (const [a, v] of n) { const x = X + (a + .5) * S; K.plate(c, x - 15, 27, 30, 15, v === best ? '#ffd08a' : '#d6dcec', 7.5); K.text(c, v + '표', x, 38.4, 9.6, C.ink, 'center', 0); }
      for (let a = 0; a < N; a++) K.text(c, String(a + 1), X + (a + .5) * S, 352 + 3, 9, C.dim, 'center', .2); if (D.mine >= 0 && D.won < 0) { c.strokeStyle = C.mint; c.lineWidth = 2.4; c.beginPath(); c.roundRect(X + D.mine * S + 1, Y - 1, S - 2, H * S + 2, 7); c.stroke(); }
      if (D.my() && inside && room(hot) >= 0) { A.ui.cursor = 'pointer'; chip(c, who, X + (hot + .5) * S, 53, 34, { alpha: .8 }); } D.side(c);
    },
  };
}
M.GAMES.four = { art: ['rack', 'disc'], make };
})();
