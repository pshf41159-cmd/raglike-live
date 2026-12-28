/* 요트 다이스. 주사위 다섯 개를 굴려 점수 칸 열두 개를 하나씩 채운다. 한 차례에 두 번까지 다시 굴릴 수 있고, 남길 주사위는 고정한다. 저마다 제 화면에서 한꺼번에 한다.
   몇째 차례, 몇 번째 굴림, 몇째 주사위인지로 눈이 정해져서 모두에게 같은 눈이 나온다. 시간 안에 점수를 가장 많이 모은 사람이 이긴다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now } = K;
const NAMES = ['1의 합', '2의 합', '3의 합', '4의 합', '5의 합', '6의 합', '모두 더하기', '같은 눈 네 개', '풀하우스 (셋과 둘)', '이어진 수 네 개', '이어진 수 다섯 개', '요트 (모두 같은 눈)'], TURNS = 12, ROLL = 460, GOAL = 63, BONUS = 35;
const DX = 74, DY = 30, DS = 66, STEP = 70, RY = 156, RH = 28;                 // 주사위와 점수 칸의 자리
function worth(k, d) {
  const n = [0, 0, 0, 0, 0, 0, 0]; let sum = 0; for (const v of d) { n[v]++; sum += v; } const run = (a, m) => Array.from({ length: m }, (_, i) => n[a + i]).every(Boolean);
  if (k < 6) return n[k + 1] * (k + 1); if (k === 6) return sum; if (k === 7) return n.some(v => v >= 4) ? sum : 0; if (k === 8) return n.includes(3) && n.includes(2) || n.includes(5) ? sum : 0;
  if (k === 9) return run(1, 4) || run(2, 4) || run(3, 4) ? 15 : 0; if (k === 10) return run(1, 5) || run(2, 5) ? 30 : 0; return n.includes(5) ? 50 : 0;
}
function make(A) {
  const total = A.o.time * 1000, own = { turn: 0, left: 0, dice: [1, 2, 3, 4, 5], hold: Array(5).fill(false), table: Array(TURNS).fill(null) }, upper = g => g.table.slice(0, 6).reduce((a, v) => a + (v || 0), 0);
  const R = K.race(A, { most: 500, unit: '점', board: () => [own.turn, own.left, own.dice.join(''), own.hold.map(Number).join(''), own.table.map(v => (v === null ? '' : v)).join(',')] });
  let seen = null, rollAt = -1e9, moved = [], next = 1, sure = { k: -1, at: -1e9 }, bonus = false, done = false; const plays = () => A.play && !done, rolling = () => now() - rollAt < ROLL, die = (t, r, j) => 1 + Math.floor(K.rng(A.seed + t * 7919 + r * 613 + j * 37 + 5)() * 6);
  function roll(first) {
    if (!plays() || next && !first || !first && (own.left < 1 || rolling() || own.hold.every(Boolean))) return; if (first) { own.hold.fill(false); own.left = 3; } const r = 3 - own.left; own.left--; moved = own.hold.map(h => !h); own.dice = own.dice.map((v, j) => (own.hold[j] ? v : die(own.turn, r, j))); rollAt = now(); sure.k = -1; A.sfx('scatter', .55);
  }
  function hold(j) { if (!plays() || next || rolling() || own.left < 1) return; own.hold[j] = !own.hold[j]; A.sfx('tile', .5); }
  function fill(k) {
    if (!plays() || next || rolling() || own.table[k] !== null) return; const p = worth(k, own.dice), x = k < 6 ? 131 : 371, y = RY + k % 6 * RH + 10;
    if (!p && (sure.k !== k || now() - sure.at > 2600)) { sure = { k, at: now() }; A.sfx('wrong', .35); return; }
    own.table[k] = p; R.add(p); A.sfx(p >= 30 ? 'win' : p ? 'mark' : 'move', .7); if (p) A.spark.word(x, y, '+' + p, p >= 30 ? C.amber : C.mint, p >= 30 ? 26 : 17);
    if (!bonus && upper(own) >= GOAL) { bonus = true; R.add(BONUS); A.spark.word(250, 336, '보너스 +' + BONUS, C.amber, 20); A.sfx('found', .8); }
    own.turn++; if (own.turn >= TURNS) { done = true; R.finish(); A.sfx('finish', .5); } else next = now() + 520;
  }
  return {
    start() { R.start(); next = now() + 500; }, tick(T) { R.tick(); if (!plays()) return; if (T >= total) { done = true; R.finish(); return; } if (next && now() > next) { next = 0; roll(true); } },
    key(code, on, again) { const n = /^(?:Digit|Numpad)([1-5])$/.exec(code), go = code === 'Space' || code === 'Enter'; if (!n && !go) return false; if (on && !again) n ? hold(n[1] - 1) : roll(); return true; },
    draw(c, T) {
      const t = now(), mine = plays(), g = mine || A.host || !seen ? own : seen, turning = g === own && rolling(), ready = mine && !next && !turning; K.back(c, 'bg_board'); K.plate(c, 14, 28, 474, 122, 'rgba(12,16,36,.86)', 12);
      g.dice.forEach((v, j) => {
        const x = DX + j * STEP, spin = turning && moved[j], u = (t - rollAt) / ROLL, over = ready && g.left > 0 && A.ui.spot('die' + j, x + 4, DY + 2, DS - 8, DS + 14, () => hold(j)), y = DY + (spin ? -Math.abs(Math.sin(u * Math.PI)) * 9 : 0) - (over && !g.hold[j] ? 1.5 : 0);
        if (g.hold[j]) K.plate(c, x + 3, DY + 3, DS - 6, DS - 6, '#a4dacb', 12); K.cell(c, 'dice', spin ? 6 + (Math.floor(u * 7) + j) % 4 : v - 1, x, y, DS, DS, { alpha: mine && next > 1 ? .45 : 1 }); if (g.hold[j]) { K.plate(c, x + 14, DY + DS - 3, DS - 28, 14, '#a4dacb', 7); K.text(c, '고정', x + DS / 2, DY + DS + 7.6, 10, C.ink, 'center', 0); }
      });
      if (mine) A.ui.main('roll', g.left ? '다시 굴리기 · ' + g.left + '번 남음' : '아래에서 칸을 고르세요', 148, 115, 204, 28, () => roll(), { size: 13, off: !ready || !g.left || g.hold.every(Boolean) }); else K.text(c, A.play && g === own ? '끝났어요. ' + R.mine.s + '점이에요' : '라그의 판이에요', 250, 134, 13, C.ivory, 'center', .2);
      NAMES.forEach((name, k) => {
        const x = k < 6 ? 14 : 254, y = RY + k % 6 * RH, w = 234, had = g.table[k] !== null, p = had ? g.table[k] : worth(k, g.dice), over = ready && !had && A.ui.spot('cat' + k, x, y, w, RH - 3, () => fill(k)), ask = ready && sure.k === k && t - sure.at < 2600;
        K.plate(c, x, y, w, RH - 3, ask ? '#7a3040' : had ? 'rgba(12,16,36,.9)' : over ? '#3b4c90' : '#26315f', 8); K.text(c, ask ? '한 번 더 누르면 0점으로 채워요' : name, x + 12, y + 17, 12, had ? C.dim : C.ivory, 'left', .2); if (!ask && (had || !turning && !(mine && next))) K.text(c, String(p), x + w - 14, y + 17.6, 14, had ? C.ivory : p ? C.mint : C.dim, 'right', .2);
      });
      const up = upper(g); K.text(c, up >= GOAL ? '1부터 6의 합이 ' + GOAL + '점을 넘어서 ' + BONUS + '점을 더 받았어요' : '1부터 6의 합 ' + up + ' / ' + GOAL + ' · 다 모으면 ' + BONUS + '점을 더 받아요', 250, 342, 11.2, up >= GOAL ? C.amber : C.soft, 'center', .24);
      K.strip(c, A, '요트 다이스 ' + Math.min(TURNS, g.turn + 1) + ' / ' + TURNS, total - T, total); K.ranks(c, A, 500, 28, 134, 328, R.rows(), { title: '점수' });
    },
    hear: (no, a) => R.hear(no, a), fast(d) { R.fast(d); if (Array.isArray(d.b)) { const [turn, left, dice, held, table] = d.b; seen = { turn, left, dice: [...String(dice)].map(Number), hold: [...String(held)].map(v => v === '1'), table: String(table).split(',').map(v => (v === '' ? null : +v)) }; } },
    left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done), get over() { return R.over; },
    result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.yacht = { art: ['dice', 'rag'], make };
})();
