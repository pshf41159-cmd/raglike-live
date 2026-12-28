/* 유리 다리 건너기. 칸마다 유리가 위아래로 두 장 있고 하나는 밟으면 깨진다. 한 명씩 차례로 건너고, 떨어지면 맨 뒤로 간다. 건너는 사람이 고르는 동안 나머지도 어느 쪽이 안전할지 맞힌다.
   처음 밟은 칸이 안전하면 2점, 옆에서 맞히면 1점이다. 라그가 정하기에서는 라그가 안전한 유리를 미리 정하고, 추랑이들이 다리 칸의 절반 넘게 떨어지면 라그가 이긴다.
   어느 유리가 안전한지는 라그 화면만 안다. 시청자 화면에는 밟아서 알려진 것만 보낸다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const HOP = 420, HOLD = 420, DROP = 1100, THINK = 8000, SOON = 2400, SET = 25000, UP = 142, DOWN = 218, X0 = 62, X1 = 434;      // 한 칸 뛰는 시간, 밟고 나서 숨죽이는 시간, 떨어지는 시간, 고르는 시간, 적어도 이만큼은 기다렸다가 뛴다, 라그가 정하는 시간, 두 줄의 높이, 다리의 양 끝

function make(A) {
  const n = A.o.n, boss = A.o.mode === 'rag', gap = (X1 - X0) / (n + 1), wide = Math.min(56, gap * .94), px = i => X0 + gap * (i + 1), py = s => (s ? DOWN : UP), side = v => (v ? '아래' : '위');
  // safe 안전한 쪽(라그 화면만), known 알려진 안전한 쪽(-1 아직), broke 깨진 유리가 있는 칸, queue 기다리는 차례, cur 건너는 사람, pos 서 있는 칸, hop 마지막으로 뛴 것 {i, s, at, ok}, picks 이번 칸에서 고른 쪽
  let safe = Array.from({ length: n }, () => (Math.random() < .5 ? 0 : 1)), known = Array(n).fill(-1), broke = Array(n).fill(false), queue = [], cur = -1, pos = -1, hop = null, ph = '', until = 0, asked = 0, falls = 0, done = false, will = -1, mine = -1, rushAt = 0, fellAt = -1e9, heard = '';
  const picks = new Map(), score = new Map(), people = () => (boss ? A.players() : [0, ...A.players()]), here = no => !no || A.players().includes(no), gain = (no, k) => score.set(no, (score.get(no) || 0) + k);

  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) { if (cur >= 0 && here(cur)) queue.push(cur); queue = queue.filter(here); for (const no of people()) if (!queue.includes(no)) queue.push(no); if (!queue.length) { done = true; return; } cur = queue.shift(); pos = -1; hop = null; walk(T + 500); }
  // 알려진 칸은 저절로 건너고, 모르는 칸 앞에서 멈춘다
  function walk(T) {
    picks.clear(); will = mine = -1; const i = pos + 1;
    if (i >= n) { ph = 'rush'; rushAt = Math.round(T); until = rushAt + 2600 + people().length * 130; A.loud('cheer'); } else if (known[i] >= 0) { hop = { i, s: known[i], at: Math.round(T), ok: true }; ph = 'walk'; until = hop.at + HOP; } else { ph = 'ask'; asked = Math.round(T); until = asked + THINK; } A.dirty();
  }
  function jump(T) {
    const i = pos + 1, s = will >= 0 ? will : Math.random() < .5 ? 0 : 1, ok = s === safe[i]; hop = { i, s, at: Math.round(T), ok }; ph = 'jump'; until = hop.at + HOP + HOLD; A.dirty();
  }
  function land(T) {
    const { i, s, ok } = hop; known[i] = ok ? s : 1 - s; for (const [no, v] of picks) if (no !== cur && v === known[i]) gain(no, 1);
    if (ok) { pos = i; gain(cur, 2); walk(T + 260); } else { broke[i] = true; falls++; ph = 'fall'; fellAt = until = Math.round(T); until += DROP; A.dirty(); }
  }
  function choose(s) {
    const T = A.t(); if (!A.play || ph !== 'ask' || boss && A.host || mine === s && cur !== A.me) return; if (cur === A.me && mine >= 0) return; mine = s; A.sfx('move', .7); if (A.host) take(0, s, T); else A.send('p', pos + 1, s);
  }
  function take(no, s, T) { if (no === cur) { if (will < 0) { will = s; until = Math.min(until, Math.max(T, asked + SOON)); } } else { picks.set(no, s); A.say({ p: [no, s] }); } }
  const sure = () => { if (ph === 'set') { ph = 'wait'; until = A.t() + 300; A.loud('ready', .6); A.dirty(); } };
  return {
    start() { if (!A.host) return; queue = K.rng(A.seed).mix(people().slice()); if (boss) { ph = 'set'; until = A.t() + SET; } else { ph = 'wait'; until = A.t() + 700; } A.dirty(); },
    tick(T) {
      // 소리는 화면마다 뛰는 때에 맞춰 낸다
      if (hop) { const u = T - hop.at, tag = hop.i + '|' + hop.at; if (u >= 0 && heard !== tag + 'a' && heard !== tag + 'b') { heard = tag + 'a'; A.sfx('hop', .6); } if (u >= HOP && heard === tag + 'a') { heard = tag + 'b'; A.sfx('glass', .7); } }
      if (!A.host || done || !ph) return;
      if (ph !== 'set' && ph !== 'rush' && ph !== 'fall' && cur > 0 && !here(cur)) { cur = -1; next(T); return; }
      if (T < until) return; if (ph === 'set') sure(); else if (ph === 'wait') next(T); else if (ph === 'walk') { pos = hop.i; walk(T); } else if (ph === 'ask') jump(T); else if (ph === 'jump') { const ok = hop.ok; land(T); A.loud(ok ? 'found' : 'shatter', ok ? .7 : 1); } else if (ph === 'fall') next(T); else if (ph === 'rush') done = true;
    },
    down(x, y) {
      if (ph === 'set' && A.host) { for (let i = 0; i < n; i++) if (Math.abs(x - px(i)) < gap / 2 && y > UP - 40 && y < DOWN + 40) { safe[i] = y < (UP + DOWN) / 2 ? 0 : 1; A.sfx('move', .7); } return; }
      if (ph === 'ask' && Math.abs(x - px(pos + 1)) < Math.max(30, gap * .7) && y > UP - 44 && y < DOWN + 44) choose(y < (UP + DOWN) / 2 ? 0 : 1);
    },
    key(code, on, again) { const s = { ArrowUp: 0, KeyW: 0, ArrowDown: 1, KeyS: 1 }[code]; if (code === 'Enter' && ph === 'set' && A.host) { if (on && !again) sure(); return true; } if (s === undefined) return false; if (on && !again) choose(s); return true; },
    hear(no, [k, i, s]) { if (k === 'p' && ph === 'ask' && i === pos + 1 && (s === 0 || s === 1)) take(no, s, A.t()); },
    left(no) { picks.delete(no); queue = queue.filter(q => q !== no); }, free: () => false,
    state: () => ({ p: ph, u: Math.round(until), a: asked, c: cur, i: pos, k: known, b: broke.map(Number), q: queue, h: hop && [hop.i, hop.s, hop.at, ph === 'jump' ? 2 : hop.ok ? 1 : 0], f: falls, g: rushAt, e: fellAt, s: [...score], v: [...picks] }),
    ...(A.host ? {} : { state(d) {
      if (d.p === 'ask' && (ph !== 'ask' || d.i !== pos || d.c !== cur)) mine = -1; ph = d.p; until = d.u; asked = d.a; cur = d.c; pos = d.i; known = d.k; broke = d.b.map(Boolean); queue = d.q || []; const h = d.h; hop = h ? { i: h[0], s: h[1], at: h[2], ok: h[3] > 0 } : null; falls = d.f; rushAt = d.g; fellAt = d.e;
      score.clear(); for (const [no, v] of d.s || []) score.set(no, v); picks.clear(); for (const [no, v] of d.v || []) picks.set(no, v);
    } }),
    fast(d) { if (d.p && ph === 'ask') picks.set(d.p[0], d.p[1]); },
    draw(c, T) {
      const t = now(), ask = ph === 'ask', rush = ph === 'rush', seat = i => (i < 0 ? [X0 - 24, (UP + DOWN) / 2] : i >= n ? [X1 + 26, (UP + DOWN) / 2] : [px(i), py(known[i])]), can = ask && A.play && !(boss && A.host) && !(cur === A.me && mine >= 0); K.back(c, 'bg_sky');
      K.strip(c, A, '유리 다리 건너기', ph === 'set' || ask ? until - T : undefined, ph === 'set' ? SET : THINK, { mid: '' }); K.slab(c, 'ground', 0, -30, 172, 74, .3, 300); K.slab(c, 'ground', 0, X1 + 2, 172, 90, .3, 300);
      // 다리
      for (let i = 0; i < n; i++) for (const s of [0, 1]) {
        const x = px(i), y = py(s), hit = hop && hop.i === i && hop.s === s, u = hit ? T - hop.at - HOP : -1, gone = broke[i] && known[i] !== s, near = ask && i === pos + 1, set = ph === 'set' && A.host && safe[i] === s, over = near && can && Math.abs(A.P.x - x) < Math.max(30, gap * .7) && Math.abs(A.P.y - y) < 38, dip = hit && u > 0 && u < 200 ? Math.sin(u / 200 * Math.PI) * 3 : 0;
        if (over) A.ui.cursor = 'pointer'; const cell = gone ? 3 : hit && ph === 'jump' && !hop.ok && A.host && u > HOLD - 130 ? 2 : known[i] === s || set ? 1 : 0; K.cell(c, 'glass', cell, x - wide / 2, y - wide * .36 + dip, wide, wide * 2 / 3, { alpha: gone ? .8 : 1 }); if (over || near && mine === s && cur !== A.me) K.cell(c, 'glass', 1, x - wide / 2, y - wide * .36 + dip, wide, wide * 2 / 3, { alpha: .6 });
      }
      if (ask) { const x = px(pos + 1), count = s => [...picks].filter(o => o[1] === s).length; for (const s of [0, 1]) { const k = count(s); if (k) { K.plate(c, x - 17, py(s) + (s ? 26 : -46), 34, 17, '#ffd08a', 8.5); K.text(c, k + '명', x, py(s) + (s ? 38.4 : -33.6), 10.6, C.ink, 'center', 0); } } }
      // 건너는 사람
      const pose = (no, x, y, o) => K.body(c, A, no, x, y + 6, { k: no ? .92 : .78, name: true, ...o });
      if (cur >= 0 && !rush && ph !== 'set' && ph !== 'wait') {
        const u = hop ? T - hop.at : -1; let [x, y] = seat(pos);
        if (ph === 'fall') { const v = clamp((T - fellAt) / DROP, 0, 1), a = v * v; x = px(hop.i); y = py(hop.s) + a * 320; if (y < 400) { c.save(); c.translate(x, y); c.rotate(a * 2.4 * (hop.s ? 1 : -1)); K.body(c, A, cur, 0, 6, { k: cur ? .92 : .78, cell: 19, rag: ['rag', 7] }); c.restore(); } }
        else if (hop && (ph === 'walk' || ph === 'jump') && u >= 0) { const v = clamp(u / HOP, 0, 1), [a, b] = seat(hop.i - 1); x = a + (px(hop.i) - a) * v; y = b + (py(hop.s) - b) * v - Math.sin(v * Math.PI) * 30; pose(cur, x, y, { cell: v < 1 ? (v < .5 ? 17 : 19) : 24, rag: ['rag', v < 1 ? 7 : 11] }); }
        else { pose(cur, x, y, { cell: ask ? 24 + Math.floor(t / 400) % 2 : 4, rag: ['rag', ask ? 11 : 5] }); K.says(c, A, cur, x, y - 56); }
      }
      if (rush) people().forEach((no, j) => { const u = (T - rushAt - j * 130) / 1500, v = clamp(u, 0, 1), i = v * (n + 1) - 1, a = Math.floor(i), [x0, y0] = seat(a), [x1, y1] = seat(Math.min(n, a + 1)), f = i - a, off = u >= 1; if (u < 0) return; const x = x0 + (x1 - x0) * f + (off ? (j % 5 - 2) * 9 : 0), y = y0 + (y1 - y0) * f - (off ? 0 : Math.sin(f * Math.PI) * 20) + (off ? Math.floor(j / 5) * 5 : 0); K.body(c, A, no, x, y + 6, { k: no ? .8 : .68, cell: off ? 6 + Math.floor(t / 180 + j) % 2 : 8 + Math.floor(t / 70) % 6, rag: off ? ['rag', 8] : ['rag', 7] }); });
      // 위쪽 안내
      const me = cur === A.me && A.play, name = cur < 0 ? '' : me ? '내' : cur ? K.short(A.name(cur), 7) + ' 님' : '라그', say = ph === 'set' ? (A.host ? '밟아도 되는 유리를 칸마다 눌러서 정하세요' : '라그가 안전한 유리를 정하고 있어요') : rush ? '모두 건넜어요!' : ask ? (me ? (mine < 0 ? '내 차례예요. 위와 아래 가운데 하나를 고르세요' : side(mine) + '쪽으로 뛰어요!') : name + ' 차례 · ' + (boss && A.host ? '어디로 뛸까요?' : '어느 쪽이 안전할까요?')) : ph === 'jump' ? '두근두근' : ph === 'fall' ? name + (me ? '가' : cur ? '이' : '가') + ' 떨어졌어요!' : ph === 'walk' ? name + ' 차례' : '';
      if (say) { K.plate(c, 90, 31, 320, 30, 'rgba(12,16,36,.88)', 15); K.text(c, say, 250, 51.4, 14, me && ask && mine < 0 ? C.amber : C.ivory, 'center', .2); } if (ph === 'set' && A.host) A.ui.main('set', '다 정했어요', 190, 262, 120, 26, sure, { size: 12.6 });
      // 아래쪽: 기다리는 사람들
      K.slab(c, 'ground', 0, -20, 344, 540, .3, 300); const wait = people().filter(no => no !== cur || ph === 'set' || ph === 'wait').sort((a, b) => queue.indexOf(a) - queue.indexOf(b)), list = rush ? [] : wait.slice(0, 16), step = Math.min(46, 468 / Math.max(1, list.length)), from = 250 - step * (list.length - 1) / 2;
      list.forEach((no, j) => { const x = from + j * step, v = no === A.me && mine >= 0 ? mine : picks.has(no) ? picks.get(no) : -1; K.body(c, A, no, x, 346, { k: (list.length > 11 ? .74 : .9) * (no ? 1 : .84), cell: ask && v >= 0 ? 4 + Math.floor(t / 220 + j) % 2 : Math.floor(t / 280 + j) % 4, rag: ['rag', ask && v >= 0 ? 5 : 11], name: list.length < 10 || no === A.me }); K.says(c, A, no, x, 290); });
      if (can && !me) { [0, 1].forEach(s => A.ui.button('side' + s, side(s), 178 + s * 76, 262, 68, 24, () => choose(s), { size: 12, on: mine === s })); } else if (can) [0, 1].forEach(s => A.ui.main('side' + s, side(s) + '로 뛰기', 146 + s * 108, 260, 100, 28, () => choose(s), { size: 13 }));
      const rows = people().map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '점' })); K.ranks(c, A, 504, 28, 130, 328, rows, { title: boss ? '떨어짐 ' + falls + ' / ' + (Math.floor(n / 2) + 1) : '점수' });
    },
    get over() { return A.host && done; },
    result() {
      const rows = people().map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]).map(([no, v]) => [no, v + '점']); if (!boss) return { title: M.first(A, rows[0]?.[0]), list: rows };
      const won = falls <= Math.floor(n / 2), rag = [0, falls + '번 떨어뜨림', won ? 2 : 5]; return { title: won ? '추랑이들이 이겼어요' : '라그가 이겼어요', list: won ? [...rows, rag] : [rag, ...rows] };
    },
  };
}
M.GAMES.bridge = { art: ['glass', 'ground', 'rag'], make };
})();
