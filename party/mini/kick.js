/* 승부차기. 추랑이들이 골대의 여섯 자리 가운데 하나를 몰래 골라 한꺼번에 차고, 라그가 한 자리를 막는다. 위쪽은 2점, 아래쪽은 1점이다.
   고른 자리는 공을 찰 때까지 아무 화면에도 보이지 않는다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// 골대 그림은 (GX, GY)에 GK배로 놓는다. 안쪽은 LEFT부터 여섯 자리(WIDE x TALL)로 나뉜다
const TIME = 9000, SHOW = 4300, FLY = 470, DIVE = 150, GX = 68, GY = 42, GK = .42, LEFT = GX + 40 * GK, TOP = GY + 40 * GK, WIDE = 1120 * GK / 3, TALL = 500 * GK / 2, FLOOR = GY + 540 * GK, LINE = 14, SPOT = ['위 왼쪽', '위 가운데', '위 오른쪽', '아래 왼쪽', '아래 가운데', '아래 오른쪽'];
const center = z => [LEFT + (z % 3 + .5) * WIDE, TOP + (z < 3 ? .5 : 1.5) * TALL], worth = z => (z < 3 ? 2 : 1);

function make(A) {
  // hand 라그가 막는 자리, picks {번호: 찬 자리}, chosen 고른 사람, last 지난번에 자리마다 찬 사람 수
  let i = -1, ph = '', until = 0, at = 0, hand = -1, mine = -1, saves = 0, shots = 0, note = '', ended = false, sounds = 0, last = null; let picks = new Map(), chosen = new Set(); const score = new Map();
  const plays = () => ph === 'pick' && (A.host || A.play), points = no => score.get(no) || 0;

  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) { if (i + 1 >= A.o.n || !A.players().length) { ended = true; return; } if (picks.size) { last = Array(6).fill(0); for (const z of picks.values()) last[z]++; } i++; ph = 'pick'; until = T + TIME; hand = mine = -1; note = ''; picks = new Map(); chosen = new Set(); A.loud('ready', .6); A.dirty(); }
  function shoot(T) {
    if (hand < 0) { hand = Math.floor(Math.random() * 6); note = '라그가 고르지 않아서 아무 데나 막았어요'; } ph = 'kick'; at = Math.round(T + 420); until = at + SHOW; sounds = 0;
    for (const [no, z] of picks) { shots++; if (z === hand) saves++; else score.set(no, points(no) + worth(z)); } A.dirty();
  }
  function choose(z) { if (!plays() || z === mine) return; mine = z; A.sfx('move', .8); if (A.host) { hand = z; A.dirty(); } else { A.send('c', i, z); chosen.add(A.me); } }
  const zone = (x, y) => (x < LEFT || x > LEFT + WIDE * 3 || y < TOP || y > FLOOR ? -1 : (y > TOP + TALL ? 3 : 0) + Math.min(2, Math.floor((x - LEFT) / WIDE)));
  const row = j => { const all = A.players(), n = Math.min(all.length, LINE * 2), rows = n > LINE ? 2 : 1, r = rows > 1 ? j % 2 : 0, here = rows > 1 ? Math.ceil((n - r) / 2) : n, k = rows > 1 ? Math.floor(j / 2) : j; return [320 + (k - (here - 1) / 2) * Math.min(48, 590 / Math.max(1, here)) + (r ? 12 : 0), 352 - (rows > 1 ? (1 - r) * 22 : 0), rows > 1 ? .78 : .95]; };
  return {
    free: () => false, start() { if (!A.host) return; for (const no of A.players()) score.set(no, 0); next(A.t()); }, get over() { return ended; },
    tick(T) {
      if (ph === 'kick') { const u = T - at, saved = [...picks.values()].filter(z => z === hand).length; if (sounds < 1 && u >= 0) { sounds = 1; A.sfx('kick', .9); } if (sounds < 2 && u >= FLY) { sounds = 2; if (picks.size > saved) A.sfx('net', .8); if (saved) A.sfx('save', .9); } if (sounds < 3 && u >= FLY + 260) { sounds = 3; const ok = mine >= 0 && mine !== hand; A.sfx(A.host ? (saved ? 'cheer' : 'wrong') : ok ? 'cheer' : 'wrong', .6); } }
      if (!A.host || ended || !ph) return; if (ph === 'pick') { const all = A.players(); if (hand >= 0 && all.length && all.every(no => picks.has(no))) until = Math.min(until, T + 700); if (T > until + (hand >= 0 && all.every(no => picks.has(no)) ? 0 : 450)) shoot(T); } else if (T > until) next(T);
    },
    down(x, y) { const z = zone(x, y); if (z >= 0) choose(z); }, key(code, on, again) { const n = /^(?:Digit|Numpad)([1-6])$/.exec(code); if (!n) return false; if (on && !again) choose(n[1] - 1); return true; },
    hear(no, [k, a, z]) { if (k === 'c' && a === i && ph === 'pick' && Number.isInteger(z) && z >= 0 && z < 6) { picks.set(no, z); if (!chosen.has(no)) { chosen.add(no); A.dirty(); } } },
    left(no) { picks.delete(no); chosen.delete(no); score.delete(no); },
    state: () => ({ i, p: ph, u: Math.round(until), a: at, h: ph === 'kick' ? hand : -1, c: ph === 'kick' ? [...picks] : [], d: [...chosen, ...(hand >= 0 ? [0] : [])], s: [...score], v: [saves, shots], l: last || 0, z: note }),
    ...(A.host ? {} : { state(d) {
      if (d.i !== i) mine = -1; if (d.p === 'kick' && ph !== 'kick') sounds = 0; i = d.i; ph = d.p; until = d.u; at = d.a; hand = d.h; picks = new Map(d.c || []); chosen = new Set(d.d || []); if (mine >= 0) chosen.add(A.me); if (ph === 'kick' && A.play) mine = picks.get(A.me) ?? -1; [saves, shots] = d.v || [0, 0]; last = d.l || null; note = d.z || ''; score.clear(); for (const [no, n] of d.s || []) score.set(no, n);
    } }),
    draw(c, T) {
      const t = now(), kick = ph === 'kick', u = T - at, all = A.players(), rnd = K.rng(A.seed + i * 977); K.back(c, 'bg_yard'); K.cell(c, 'post', 0, GX, GY, 1200 * GK, 560 * GK);
      // 고를 자리
      if (ph === 'pick') for (let z = 0; z < 6; z++) {
        const [x, y] = center(z), hot = !A.host && plays() && A.P.over && zone(A.P.x, A.P.y) === z, on = !A.host && mine === z; if (hot) A.ui.cursor = 'pointer'; K.plate(c, x - WIDE / 2 + 4, y - TALL / 2 + 4, WIDE - 8, TALL - 8, on ? 'rgba(100,190,165,.62)' : hot ? 'rgba(255,253,246,.34)' : 'rgba(16,22,46,.3)', 10);
        const lx = z === 4 ? x - 53 : x; K.text(c, worth(z) + '점', lx, y + 6, 17, on ? '#fffdf6' : C.ivory, 'center', .24); K.text(c, String(z + 1), x - WIDE / 2 + 15, y - TALL / 2 + 20, 11, C.amber, 'center', .24); if (last) K.text(c, '지난번 ' + last[z] + '명', lx + (z === 4 ? 2 : 0), y + 24, z === 4 ? 8.6 : 9.6, C.soft, 'center', .24);
      }
      // 공은 골망 쪽부터 그린다. 들어간 공은 바닥으로 떨어지고 막힌 공은 앞으로 튄다
      const balls = []; all.slice(0, LINE * 2).forEach((no, j) => {
        const jx = rnd() * 2 - 1, jy = rnd() * 2 - 1, z = picks.get(no), [sx, sy] = row(j); if (!kick) { if (chosen.has(no)) balls.push([sx + 15, sy - 3, .13, 0]); return; } if (z === undefined) return; const from = u - (Math.abs(jx) * 90), saved = z === hand, [zx, zy] = center(z), ex = zx + jx * (saved ? 16 : 52), ey = zy + jy * (saved ? 12 : 26); if (from < 0) { balls.push([sx + 15, sy - 3, .13, 0]); return; }
        const p = Math.min(1, from / FLY), bend = Math.sin(p * Math.PI); if (p < 1) { balls.push([sx + 15 + (ex - sx - 15) * p, sy - 3 + (ey - sy + 3) * p - bend * 26, .15 - .035 * p, from / 60]); return; } const v = (from - FLY) / 1000;
        if (saved) { const y = ey - 60 * v + 420 * v * v, low = FLOOR + 24; balls.push([ex + jx * 130 * Math.min(v, .7), Math.min(low, y), .13, y < low ? from / 80 : 0, clamp(3.2 - v * 1.6, 0, 1)]); } else { const y = ey + 380 * v * v; balls.push([ex, Math.min(FLOOR - 7, y), .112, y < FLOOR - 7 ? from / 90 : 0]); }
      });
      const ball = o => K.put(c, 'ball', Math.floor(o[3]) % 4, o[0], o[1], 64, 64, o[2], { alpha: o[4] ?? 1 }); if (kick) balls.filter(o => o[1] < FLOOR).forEach(ball);
      // 라그
      const [hx, hy] = center(Math.max(0, hand)), go = kick ? clamp((u - DIVE) / 230, 0, 1) : 0, ease = 1 - (1 - go) * (1 - go), flip = hand % 3 === 2, side = hand % 3 !== 1, lie = kick && u > FLY + 900, kk = .6, saved = [...picks.values()].filter(z => z === hand).length;
      if (!kick || go <= 0) K.put(c, 'keeper', 0, 320 + (ph === 'pick' ? Math.sin(t / 420) * 7 : 0), FLOOR + 3, 128, 244, kk); else if (lie) K.put(c, saved ? 'rag' : 'keeper', saved ? 8 : 5, 320 + (hx - 320) * .8, FLOOR + 3, 128, 244, saved ? .56 : kk); else if (side) K.put(c, 'keeper', hand < 3 ? 2 : 1, 320 + (hx - 320) * ease, FLOOR - 62 + (hy + (hand < 3 ? 14 : 12) - FLOOR + 62) * ease, 128, hand < 3 ? 130 : 170, kk, { flip }); else K.put(c, 'keeper', hand < 3 ? 3 : 4, 320, FLOOR + 3 - (hand < 3 ? 26 * Math.sin(Math.min(1, go) * Math.PI * .5) : 0), 128, 244, kk);
      if (kick) balls.filter(o => o[1] >= FLOOR).forEach(ball);
      // 추랑이들
      all.slice(0, LINE * 2).map((no, j) => ({ no, j, at: row(j) })).sort((a, b) => a.at[1] - b.at[1]).forEach(({ no, j, at: [x, y, k] }) => {
        const z = picks.get(no), done = kick && u > FLY + 220, goal = done && z !== undefined && z !== hand, me = no === A.me && A.play, cell = !kick ? (chosen.has(no) ? Math.floor(t / 260 + j) % 4 : 24 + Math.floor(t / 420 + j) % 2) : !done ? (z === undefined ? 0 : u < 0 ? 8 + Math.floor(t / 70) % 6 : 17) : goal ? 6 + Math.floor(t / 170 + j) % 2 : 39; K.body(c, A, no, x, y, { cell, k, name: true });
        if (goal && u < FLY + 2600) K.text(c, '+' + worth(z), x, y - 62 * k - Math.min(10, (u - FLY - 220) / 30), 13, C.amber, 'center', .3); else if (!me) K.says(c, A, no, x, y - 60 * k); }); if (!kick) balls.forEach(ball);
      K.strip(c, A, '승부차기 ' + Math.max(1, i + 1) + ' / ' + A.o.n, ph === 'pick' ? until - T : undefined, TIME, { mid: kick && u < 0 ? '찹니다!' : '' }); K.text(c, '라그가 막은 공 ' + saves + '개', 556, 16, 10.4, C.amber, 'right', .2);
      const say = (s, color = C.ivory, size = 12.4) => { K.plate(c, 150, 27, 340, 25, 'rgba(12,16,36,.9)', 12); K.text(c, s, 320, 44, size, color, 'center', .22); };
      if (kick && u > FLY + 200) { const goals = picks.size - saved; say(note || (saved ? saved + '개를 막고 ' : '') + goals + '개가 들어갔어요', saved ? C.mint : C.amber, note ? 11.4 : 13); } else if (ph === 'pick') { if (A.host) say(hand >= 0 ? '골랐어요. 숫자 키로 바꿀 수 있어요' : '막을 자리를 숫자 키 1~6으로 고르세요', hand >= 0 ? C.mint : C.amber); else if (A.play) say(mine >= 0 ? SPOT[mine] + '로 차요. 바꿀 수 있어요' : '찰 곳을 누르세요', mine >= 0 ? C.mint : C.amber); }
      const list = all.map(no => ({ no, n: points(no) })).sort((a, b) => b.n - a.n), me = list.findIndex(o => o.no === A.me); if (list.length) { K.plate(c, 6, 27, 118, 14 + Math.min(3, list.length) * 14 + (me > 2 ? 14 : 0), 'rgba(12,16,36,.78)', 7); K.text(c, '점수', 65, 38, 9, C.dim, 'center', .2); [...list.slice(0, 3), ...(me > 2 ? [list[me]] : [])].forEach((o, r) => { K.text(c, o.no === A.me && A.play ? '나' : A.name(o.no), 14, 51 + r * 14, 9.4, o.no === A.me && A.play ? C.mint : C.ivory, 'left', .2); K.text(c, o.n + '점', 117, 51 + r * 14, 9.4, C.amber, 'right', .2); }); }
    },
    result() {
      const P = M.DATA.POINTS, them = A.players().sort((a, b) => points(b) - points(a)), rows = them.map(no => { const place = 1 + them.filter(q => points(q) > points(no)).length; return [no, points(no) + '점', P[place] || 1]; }), rate = shots ? saves / shots : 0, pay = rate >= .3 ? 5 : rate >= .16 ? 3 : 2;
      const j = rows.findIndex(r => r[2] < pay); rows.splice(j < 0 ? rows.length : j, 0, [0, shots + '개 가운데 ' + saves + '개 막음', pay]); return { title: them.length ? M.first(A, them[0]) : '끝났어요', list: rows };
    },
  };
}
M.GAMES.kick = { art: ['post', 'ball', 'keeper', 'rag'], make };
})();
