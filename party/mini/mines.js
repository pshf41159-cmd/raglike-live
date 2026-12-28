/* 지뢰 찾기. 숫자는 둘레 여덟 칸에 있는 지뢰의 수다. 지뢰가 없는 칸을 모두 열면 끝난다. 라그와 모두가 똑같은 판을, 똑같이 열린 자리에서 시작한다. 지뢰를 열면 잠깐 쉰다.
   점수 하나로 센다: 끝내기 전에는 연 칸의 수, 끝낸 뒤에는 모든 칸에 남은 시간(0.1초)을 더한 값. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now } = K;
const S = 29, X = 12, Y = 30, STOP = 4000, SIZE = { easy: [16, 11, 24], hard: [16, 11, 33] }, TONE = ['', '#2f6fd0', '#2f8a4a', '#d23c3c', '#5b3fb0', '#9a4a1f', '#1f8f98', '#23262f', '#6b7080'];
// 판 하나. 가운데에서 시작하고, 시작하는 자리의 둘레에는 지뢰가 없다
function build(seed, level) {
  const [cols, rows, many] = SIZE[level] || SIZE.easy, rnd = K.rng(seed), all = cols * rows, x0 = Math.floor(cols / 2), y0 = Math.floor(rows / 2), near = i => { const x = i % cols, y = Math.floor(i / cols), out = []; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if ((a || b) && x + a >= 0 && x + a < cols && y + b >= 0 && y + b < rows) out.push(i + b * cols + a); return out; };
  const start = y0 * cols + x0, clear = new Set([start, ...near(start)]), mine = Array(all).fill(false); for (const i of rnd.mix(Array.from({ length: all }, (_, i) => i).filter(i => !clear.has(i))).slice(0, many)) mine[i] = true;
  const count = mine.map((_, i) => near(i).filter(j => mine[j]).length); return { cols, rows, many, all, mine, count, near, start, safe: all - many };
}
function make(A) {
  const b = build(A.seed, A.o.level), total = M.DATA.GAMES.mines.time(A.o), open = Array(b.all).fill(false), flag = Array(b.all).fill(false), burnt = new Set(), most = b.safe + total / 100; let done = false, stop = 0, flags = false, rag = null, boomAt = -1e9, boom = -1;
  const text = s => (s > b.safe ? ((total - (s - b.safe) * 100) / 1000).toFixed(1) + '초' : s + '칸'), R = K.race(A, { most, unit: '', board: () => K.pack(open) + '|' + K.pack(flag) + '|' + [...burnt].join('.') });
  const plays = () => A.play && !done, at = (x, y) => { const a = Math.floor((x - X) / S), d = Math.floor((y - Y) / S); return a < 0 || d < 0 || a >= b.cols || d >= b.rows ? -1 : d * b.cols + a; };
  // i를 연다. 둘레에 지뢰가 없으면 이어진 빈칸도 함께 열린다. 새로 연 칸의 수를 돌려준다
  function dig(i) { let n = 0; const list = [i]; while (list.length) { const j = list.pop(); if (open[j] || flag[j] || b.mine[j]) continue; open[j] = true; n++; if (!b.count[j]) list.push(...b.near(j)); } return n; }
  function blow(i) { burnt.add(i); boom = i; boomAt = now(); stop = now() + STOP; A.sfx('boom', .6); A.spark.word(X + (i % b.cols + .5) * S, Y + (Math.floor(i / b.cols) + .5) * S, '지뢰!', C.red, 18); }
  function take(list) { let n = 0; for (const i of list) { if (flag[i] || open[i] || burnt.has(i)) continue; if (b.mine[i]) { blow(i); break; } n += dig(i); } if (!n) return; A.sfx('dig', .6); R.add(n); if (R.mine.s < b.safe) return; done = true; R.add(Math.max(1, Math.floor((total - A.t()) / 100))); R.finish(); A.sfx('win', .8); A.spark.word(X + b.cols * S / 2, Y + b.rows * S / 2, '모두 찾았어요!', C.amber, 28); }
  function mark(i) { if (!plays() || i < 0 || open[i] || burnt.has(i)) return; flag[i] = !flag[i]; A.sfx(flag[i] ? 'piece' : 'move', .6); }
  function press(i) {
    if (!plays() || i < 0 || now() < stop) return; if (flags && !open[i]) { mark(i); return; } if (!open[i]) { if (!flag[i]) take([i]); return; }
    // 숫자만큼 깃발이 꽂혀 있으면 나머지 칸을 한꺼번에 연다
    const list = b.near(i), known = list.filter(j => flag[j] || burnt.has(j)).length; if (b.count[i] && known === b.count[i]) take(list);
  }
  dig(b.start);
  return {
    start() { R.start(); R.add(open.filter(Boolean).length); }, tick(t) { if (plays() && t >= total) { done = true; R.finish(); A.sfx('finish', .6); } R.tick(); },
    down(x, y) { press(at(x, y)); }, right(x, y) { mark(at(x, y)); }, key(code, on, again) { if (code !== 'Space' && code !== 'KeyF') return false; if (on && !again) { flags = !flags; A.sfx('move', .7); } return true; },
    draw(c, T) {
      const t = now(), own = A.play || A.host, view = own || !rag ? { open, flag, burnt } : rag, still = plays() && t < stop, hot = plays() && !still && A.P.over ? at(A.P.x, A.P.y) : -1; K.back(c, 'bg_board'); K.plate(c, X - 5, Y - 5, b.cols * S + 10, b.rows * S + 10, '#1a2145', 7);
      for (let i = 0; i < b.all; i++) {
        const x = X + i % b.cols * S, y = Y + Math.floor(i / b.cols) * S, up = view.open[i], hit = view.burnt.has(i); K.cell(c, 'mines', hit ? 4 : up ? 1 : 0, x, y, S + .4, S + .4); if (hit) K.cell(c, 'mines', 3, x + 2, y + 2, S - 4, S - 4); else if (up && b.count[i]) K.text(c, String(b.count[i]), x + S / 2, y + S / 2 + 6.4, 17.5, TONE[b.count[i]], 'center', .06); else if (view.flag[i]) { K.cell(c, 'mines', 2, x, y, S, S); if (done && own && !b.mine[i]) K.cell(c, 'mines', 5, x + 3, y + 3, S - 6, S - 6, { alpha: .9 }); } else if (done && own && b.mine[i]) K.cell(c, 'mines', 3, x + 3, y + 3, S - 6, S - 6, { alpha: .85 });
        if (i === hot && !up && !hit) { A.ui.cursor = 'pointer'; c.strokeStyle = flags ? '#ff8d78' : '#fffdf6'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, S - 2, S - 2); }
      }
      if (t - boomAt < 560) K.put(c, 'boom', Math.min(7, Math.floor((t - boomAt) / 70)), X + (boom % b.cols + .5) * S, Y + (Math.floor(boom / b.cols) + .5) * S, 160, 190, .32);
      if (still) { K.plate(c, X + b.cols * S / 2 - 88, Y + b.rows * S / 2 - 19, 176, 38, 'rgba(12,16,36,.93)', 14); K.text(c, Math.ceil((stop - t) / 1000) + '초 쉬어요', X + b.cols * S / 2, Y + b.rows * S / 2 + 6.4, 17, C.red, 'center', .2); }
      K.strip(c, A, own ? '지뢰 찾기' : '지뢰 찾기 · 라그의 판', total - T, total); const left = b.many - view.flag.filter(Boolean).length - view.burnt.size; K.plate(c, 486, 28, 148, 40, 'rgba(12,16,36,.84)', 8); K.cell(c, 'mines', 3, 492, 33, 30, 30); K.text(c, '남은 지뢰 ' + left, 528, 53, 13, C.ivory, 'left', .2);
      const low = plays() ? 86 : 0; if (plays()) { A.ui.button('flag', flags ? '깃발 꽂는 중' : '칸 여는 중', 486, 72, 148, 30, () => { flags = !flags; A.sfx('move', .7); }, { size: 12, on: flags }); K.text(c, A.P.touch ? '눌러서 바꿔요' : '마우스 오른쪽으로도 꽂아요', 560, 113, 8.8, C.soft, 'center', .2); } K.ranks(c, A, 486, 33 + (low || 40), 148, 322 - (low || 40), R.rows().map(r => ({ ...r, text: text(R.all.get(r.no).s) })), { title: '연 칸' });
    },
    hear: (no, a) => R.hear(no, a), left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done), get over() { return R.over; },
    fast(d) { R.fast(d); if (typeof d.b !== 'string') return; const [o, f, h] = d.b.split('|'), hits = new Set(h ? h.split('.').map(Number) : []); if (rag) for (const i of hits) if (!rag.burnt.has(i)) { boom = i; boomAt = now(); A.sfx('boom', .4); } rag = { open: K.unpack(o, b.all), flag: K.unpack(f, b.all), burnt: hits }; },
    result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, text(R.all.get(r.no).s)]) }; },
  };
}
M.GAMES.mines = { art: ['mines', 'boom'], make };
})();
