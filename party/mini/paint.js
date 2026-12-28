/* 땅 색칠하기. 두 편으로 나뉘어 지나간 칸을 우리 편 색으로 칠한다. 시간이 끝났을 때 더 많이 칠한 편이 이긴다. 물감 통을 밟으면 둘레가 한꺼번에 칠해진다.
   누가 어느 칸을 칠했는지는 라그 화면이 모두의 걸음을 차례대로 따라가며 정하고, 바뀐 칸만 알린다. 내가 밟은 칸은 소식을 기다리지 않고 먼저 칠해 보인다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const S = 24, COLS = 26, ROWS = 11, X = 8, Y = 90, ALL = COLS * ROWS, SPEED = 126, BEHIND = 320, WET = 1100, INK = ['', '#8fe3c4', '#f19ac0'], DARK = ['', '#5fc3a0', '#dd7ba8'], NAME = ['', '민트 편', '분홍 편'], POT = 5200;
const tile = (x, y) => clamp(Math.floor((y - Y) / S), 0, ROWS - 1) * COLS + clamp(Math.floor((x - X) / S), 0, COLS - 1), mid = i => [X + (i % COLS + .5) * S, Y + (Math.floor(i / COLS) + .5) * S];
const pack = own => { let s = ''; for (let i = 0; i < ALL; i += 3) s += ((own[i] || 0) + (own[i + 1] || 0) * 3 + (own[i + 2] || 0) * 9).toString(27); return s; };
const unpack = s => { const out = []; for (let i = 0; i < ALL; i++) { const v = parseInt(String(s)[Math.floor(i / 3)] || '0', 27) || 0; out.push(Math.floor(v / 3 ** (i % 3)) % 3); } return out; };

function make(A) {
  const total = A.o.time * 1000, team = new Map(), mine = new Map(), done = new Map(), sum = new Map(); let own = Array(ALL).fill(0), news = new Map(), snapAt = 0, tellAt = 0, pot = null, potAt = 6000, pots = 0, splats = [], stepAt = 0;
  // 처음 서는 자리는 씨앗과 번호로 정해서 모든 화면에서 같다
  const home = no => { const r = K.rng(A.seed + no * 5003 + 17); return [X + 24 + r() * (COLS * S - 48), Y + 24 + r() * (ROWS * S - 40)]; };
  const W = M.walkers(A, { box: [X + 7, Y + 12, X + COLS * S - 7, Y + ROWS * S - 3], speed: () => SPEED, home }), here = no => !no || A.players().includes(no);

  // ---------- 라그 화면이 정하는 것 ----------
  function sides() { const all = [0, ...A.players()], rnd = K.rng(A.seed); rnd.mix(all).forEach((no, i) => team.set(no, i % 2 + 1)); }
  function dye(i, v, no) { if (own[i] === v) return; own[i] = v; news.set(i, v); if (no !== undefined) sum.set(no, (sum.get(no) || 0) + 1); }
  // 모두가 걸은 길을 조금 뒤에서 따라가며 칠한다. 소식이 아직 덜 왔을 수 있어서 그만큼 기다린다
  function follow(T) {
    const to = T - BEHIND; for (const no of team.keys()) {
      if (!here(no)) continue; let t = done.get(no) ?? 0; for (; t < to; t += 55) { const p = W.at(no, t, true); dye(tile(p.x, p.y - 2), team.get(no), no); if (pot && Math.hypot(p.x - pot.x, p.y - 4 - pot.y) < 19) spill(no); } done.set(no, t);
    }
  }
  function spill(no) { const v = team.get(no), at = tile(pot.x, pot.y), cx = at % COLS, cy = Math.floor(at / COLS); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (Math.abs(dx) + Math.abs(dy) < 4 && cx + dx >= 0 && cx + dx < COLS && cy + dy >= 0 && cy + dy < ROWS) dye((cy + dy) * COLS + cx + dx, v, no); splats.push({ x: pot.x, y: pot.y, v, at: now() }); A.say({ b: [Math.round(pot.x), Math.round(pot.y), v, no] }); A.sfx('splash', .8); pot = null; potAt = A.t() + POT; A.dirty(); }
  function flush() { if (now() - tellAt < Math.max(230, A.gap() * 1.4)) return; if (news.size) { tellAt = now(); A.say({ p: [...news].map(([i, v]) => i * 3 + v) }); news = new Map(); } if (now() - snapAt > 3500) { snapAt = now(); A.dirty(); } }                       // 놓친 칸이 있어도 이때 온 판으로 맞춰진다
  const count = () => { const n = [0, 0, 0]; for (const v of own) n[v]++; return n; };
  return {
    free: () => false, start() { if (A.host) sides(); W.start(); },
    tick(T) {
      W.tick(T); if (A.play && T > 0 && T < total) { const p = W.at(A.me, T), i = tile(p.x, p.y - 2), v = team.get(A.me); if (v && own[i] !== v && !(mine.get(i) > now())) { mine.set(i, now() + WET); if (now() - stepAt > 260) { stepAt = now(); A.sfx('roller', .3); } } }
      for (const [i, t] of mine) if (t < now() || own[i] === team.get(A.me)) mine.delete(i);
      if (!A.host) return; if (T < total + BEHIND) follow(Math.min(T, total + BEHIND)); if (!pot && T > potAt && T < total - 3000) { const [x, y] = mid(Math.floor(Math.random() * (ROWS - 2) + 1) * COLS + 2 + Math.floor(Math.random() * (COLS - 4))); pot = { x, y, n: ++pots }; A.loud('pop_up', .7); A.dirty(); } flush();
    },
    down: (x, y) => W.down(x, y), move: (x, y) => W.drag(x, y), up: () => W.lift(), release: () => W.release(), key(code, on, again, touch) { if (code === 'Space' && touch) { W.up(on); return true; } return W.key(code, on); },
    draw(c, T) {
      const t = now(), n = count(), my = team.get(A.me); K.back(c, 'bg_yard');
      for (let i = 0; i < ALL; i++) { const v = mine.has(i) ? my : own[i]; if (!v) continue; const x = X + i % COLS * S, y = Y + Math.floor(i / COLS) * S; c.fillStyle = INK[v]; c.fillRect(x, y, S + .3, S + .3); if (i >= ALL - COLS || (mine.has(i + COLS) ? my : own[i + COLS]) !== v) { c.fillStyle = DARK[v]; c.fillRect(x, y + S - 3, S + .3, 3.3); } }
      c.strokeStyle = 'rgba(16,22,46,.35)'; c.lineWidth = 2; c.strokeRect(X - 1, Y - 1, COLS * S + 2, ROWS * S + 2);
      splats = splats.filter(o => t - o.at < 480); for (const o of splats) K.cell(c, 'splat', (o.v - 1) * 6 + Math.min(5, Math.floor((t - o.at) / 80)), o.x - 74, o.y - 74, 148, 148);
      if (pot) { const hop = Math.abs(Math.sin(t / 260)) * 3; if (K.ready(K.image('bucket'))) K.put(c, 'bucket', Math.floor(t / 400) % 2, pot.x, pot.y + 9 - hop, 64, 118, .34); else K.put(c, 'roller', Math.floor(t / 400) % 2, pot.x, pot.y - hop, 96, 146, .3); }
      const list = [...team.keys()].filter(here).map(no => ({ no, ...W.at(no, T) })).sort((a, b) => a.y - b.y);
      for (const o of list) {
        const v = team.get(o.no), me = o.no === A.me && A.play, walk = o.no ? null : o.d ? K.stroll(o.dx, o.dy, t) : { rag: ['rag', 4], dir: 1 }; if (me) { c.strokeStyle = '#fffdf6'; c.lineWidth = 2; c.beginPath(); c.ellipse(o.x, o.y, 15, 6, 0, 0, 7); c.stroke(); }
        const back = o.dy < 0 && !o.dx; const tool = () => K.put(c, 'roller', v - 1, o.x + o.dir * 7, o.y - 9 - (o.d ? Math.abs(Math.sin(t / 90 + o.no)) * 1.6 : 0), 62, 150, .24, { flip: o.dir < 0 }); if (back) tool();
        K.body(c, A, o.no, o.x, o.y, { cell: o.d ? 8 + Math.floor(t / 80 + o.no) % 6 : Math.floor(t / 280 + o.no) % 4, rag: walk?.rag, dir: o.no ? o.dir : walk.dir, k: .74 }); if (!back) tool();
        K.text(c, me ? '나' : A.name(o.no), o.x, o.y - (o.no ? 41 : 56), me ? 10.6 : 8.4, INK[v], 'center', .34); K.says(c, A, o.no, o.x, o.y - 50);
      }
      K.strip(c, A, '땅 색칠하기', total - T, total); const w = 300, a = n[1] + n[2] ? n[1] / (n[1] + n[2]) : .5; K.plate(c, 320 - w / 2 - 78, 29, w + 156, 32, 'rgba(12,16,36,.84)', 10); K.plate(c, 320 - w / 2, 38, w, 14, INK[2], 7); if (a > .03) K.plate(c, 320 - w / 2, 38, Math.max(14, w * a), 14, INK[1], 7);
      for (const v of [1, 2]) { const x = v === 1 ? 320 - w / 2 - 8 : 320 + w / 2 + 8; K.text(c, String(n[v]), x, 50.5, 15, INK[v], v === 1 ? 'right' : 'left', .2); K.text(c, NAME[v] + (my === v && A.play ? ' (나)' : ''), v === 1 ? 14 : 626, 50, 10.6, INK[v], v === 1 ? 'left' : 'right', .3); }
      if (T < 3200 && my && A.play) { K.plate(c, 200, 180, 240, 38, 'rgba(12,16,36,.9)', 19); K.text(c, '나는 ' + NAME[my] + '이에요', 320, 205, 17, INK[my], 'center', .22); }
    },
    hear(no, [k, ...a]) { if (k === 'm') { W.hear(no, a, A.t()); const first = a[0]?.[0]; if (Number.isFinite(first) && first < (done.get(no) ?? 0)) done.set(no, Math.max(0, first)); } },
    left(no) { team.delete(no); W.drop(no); }, state: () => ({ t: [...team], b: pot ? [pot.x, pot.y] : 0, z: pack(own) }),
    ...(A.host ? {} : { state(d) {
      team.clear(); for (const [no, v] of d.t || []) team.set(no, v === 2 ? 2 : 1); if (d.b && !pot) A.sfx('pop_up', .5); pot = d.b ? { x: +d.b[0], y: +d.b[1] } : null; if (d.z) own = unpack(d.z);
    } }),
    fast(d) {
      W.fast(d, A.t()); if (d.b) { splats.push({ x: +d.b[0], y: +d.b[1], v: d.b[2] === 2 ? 2 : 1, at: now() }); pot = null; A.sfx('splash', .7); }
      for (const q of d.p || []) if (Number.isInteger(q) && q >= 0 && q < ALL * 3) own[Math.floor(q / 3)] = q % 3;
    },
    result() {
      const n = count(), v = n[1] === n[2] ? 0 : n[1] > n[2] ? 1 : 2, list = [...team.keys()].filter(here).sort((a, b) => (team.get(b) === v) - (team.get(a) === v) || (sum.get(b) || 0) - (sum.get(a) || 0));
      return { title: v ? NAME[v] + '이 ' + n[v] + '칸으로 이겼어요' : '똑같이 칠해서 비겼어요', list: list.map(no => [no, (sum.get(no) || 0) + '칸 · ' + NAME[team.get(no)], !v ? 2 : team.get(no) === v ? 3 : 1]) };
    },
  };
}
M.GAMES.paint = { art: ['roller', 'rag4', 'rag', 'bucket', 'splat'], make };
})();
