/* 숫자 색칠하기. 칸마다 적힌 번호의 색을 골라 칠해서 다 같이 그림을 완성한다. 번호가 맞는 칸만 칠해진다. 먼저 칠한 사람의 칸으로 센다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, W, H, now, clamp } = K;
const S = 16, X0 = 20, Y0 = 34, TALL = 19, WIDE = 24, NEXT = 3400;               // 칸의 크기, 그림의 자리, 다 칠한 그림을 보여 주는 시간

function make(A) {
  const picks = K.rng(A.seed).mix(M.DATA.PIXELS.map((_, i) => i)).slice(0, A.o.n), score = new Map(), people = () => [0, ...A.players()]; let k = -1, w = 0, h = 0, name = '', want = [], color = [], ox = 0, oy = 0, done = [], left = [], tint = 0, last = -1, queue = [], out = [], sentAt = 0, until = 0, over = false, stamp = 0, drawn = -1, end = 0, count = 0;
  const sheet = document.createElement('canvas'), fresh = new Map();              // sheet 칸 그림을 한 번 그려 둔 것, fresh 방금 칠한 칸
  function open(n) { k = n; const [title, wide, s, tones] = M.DATA.PIXELS[picks[n]]; name = title; w = wide; want = [...s].map(v => (v === '.' ? 0 : +v)); h = want.length / w; color = ['', ...tones.split(' ')]; ox = X0 + Math.floor((WIDE - w) / 2) * S; oy = Y0 + Math.floor((TALL - h) / 2) * S; done = want.map(v => !v); left = color.map((_, v) => want.filter(q => q === v).length); tint = 1; queue = []; until = 0; fresh.clear(); stamp++; }
  open(0); const rest = () => done.reduce((n, d) => n + (d ? 0 : 1), 0), plays = () => A.play && !until && !over;
  // 칠한다. 이미 칠한 칸이면 거짓
  function mark(i, mine) { if (done[i]) return false; done[i] = true; left[want[i]]--; fresh.set(i, now()); stamp++; if (mine && !left[tint]) { const v = color.findIndex((_, j) => j && left[j] > 0); if (v > 0) tint = v; } return true; }
  function take(no, n, cells) { if (n !== k || until) return; const ok = []; for (const i of cells) if (Number.isInteger(i) && i >= 0 && i < want.length && owner[i] === undefined && want[i]) { owner[i] = no; mark(i, false); ok.push(i); } if (!ok.length) return; score.set(no, (score.get(no) || 0) + ok.length); out.push([no, ok, score.get(no)]); if (want.every((v, i) => !v || owner[i] !== undefined)) { until = Math.round(A.t() + NEXT); count++; if (k + 1 >= picks.length) end = Math.round(A.t()); A.loud('cheer', .8); A.dirty(); } }
  let owner = []; const at = (x, y) => { const a = Math.floor((x - ox) / S), b = Math.floor((y - oy) / S); return a >= 0 && b >= 0 && a < w && b < h ? b * w + a : -1; };
  function dab(x, y, first) {
    if (!plays()) return; const i = at(x, y); if (i < 0) { last = -1; return; } const from = first || last < 0 ? i : last, [ax, ay, bx, by] = [from % w, Math.floor(from / w), i % w, Math.floor(i / w)], n = Math.max(Math.abs(bx - ax), Math.abs(by - ay), 1); last = i; let hit = 0;
    for (let j = 0; j <= n; j++) { const q = Math.round(ay + (by - ay) * j / n) * w + Math.round(ax + (bx - ax) * j / n); if (want[q] === tint && !done[q]) { mark(q, false); queue.push(q); hit++; } }
    if (hit) { A.sfx('tile', .28); if (!left[tint]) { const v = color.findIndex((_, j) => j && left[j] > 0); if (v > 0) { tint = v; stamp++; A.sfx('found', .5); } } } else if (first && !done[i]) A.sfx('wrong', .3);
  }
  function paint() {
    const q = 3; if (drawn === stamp) return; drawn = stamp; sheet.width = w * S * q; sheet.height = h * S * q; const g = sheet.getContext('2d'); g.scale(q, q); g.font = '900 8.6px "Malgun Gothic",sans-serif'; g.textAlign = 'center';
    want.forEach((v, i) => { if (!v) return; const x = i % w * S, y = Math.floor(i / w) * S; if (done[i]) { g.fillStyle = color[v]; g.fillRect(x, y, S + .4, S + .4); return; } const on = v === tint && A.play; g.fillStyle = on ? '#ffdf9e' : '#f4f1e8'; g.fillRect(x + .5, y + .5, S - 1, S - 1); g.fillStyle = on ? '#6b3d10' : '#8c90a8'; g.fillText(String(v), x + S / 2, y + S * .69); });
  }
  const choose = v => { if (left[v] > 0 && v !== tint) { tint = v; stamp++; A.sfx('move', .3); } };
  return {
    free: () => false, start() {},
    tick(T) {
      const t = now(); if (!A.host) { if (queue.length && t - sentAt > 140) { sentAt = t; A.send('p', k, ...queue.splice(0, 60)); } return; } if (queue.length) take(0, k, queue.splice(0)); if (out.length && t - sentAt > Math.max(110, A.gap())) { sentAt = t; A.say({ q: out, k }); out = []; }
      if (until && T > until && !over) { if (k + 1 < picks.length) { owner = []; out = []; open(k + 1); A.dirty(); } else over = true; }
    },
    down(x, y) { dab(x, y, true); }, move(x, y) { if (A.P.down) dab(x, y, false); }, up() { last = -1; },
    key(code, on) { const v = /^(?:Digit|Numpad)([1-8])$/.exec(code); if (!v) return false; if (on && +v[1] < color.length) choose(+v[1]); return true; },
    hear(no, [q, n, ...cells]) { if (q === 'p') take(no, n, cells.slice(0, 80)); }, left() {},
    fast(d) { if (d.k !== k) return; for (const [no, list, total] of d.q || []) { score.set(no, total); for (const i of list) { owner[i] = no; mark(i, true); } } },
    state: () => ({ k, d: K.pack(want.map((v, i) => !!v && owner[i] !== undefined)), s: [...score], u: until, e: end }),
    ...(A.host ? {} : { state(d) { if (d.k !== k) { owner = []; open(d.k); } K.unpack(d.d, want.length).forEach((v, i) => { if (v) { owner[i] ??= -1; mark(i, true); } }); score.clear(); for (const [no, n] of d.s || []) score.set(no, n); until = d.u; end = d.e; } }),
    draw(c, T) {
      const t = now(), n = rest(), over1 = plays() && A.P.over ? at(A.P.x, A.P.y) : -1; K.back(c, 'bg_board'); K.plate(c, X0 - 7, Y0 - 6, WIDE * S + 14, TALL * S + 12, until ? 'rgba(24,32,66,.96)' : 'rgba(214,220,238,.96)', 9); paint(); c.drawImage(sheet, ox, oy, w * S, h * S);
      for (const [i, s] of fresh) { const age = t - s; if (age > 180) { fresh.delete(i); continue; } const g = 1 + .5 * (1 - age / 180), z = S * g; c.fillStyle = color[want[i]]; c.fillRect(ox + (i % w + .5) * S - z / 2, oy + (Math.floor(i / w) + .5) * S - z / 2, z, z); }
      if (over1 >= 0 && want[over1] && !done[over1]) { A.ui.cursor = 'pointer'; c.strokeStyle = want[over1] === tint ? '#138a68' : '#c2382c'; c.lineWidth = 2; c.strokeRect(ox + over1 % w * S + 1, oy + Math.floor(over1 / w) * S + 1, S - 2, S - 2); }
      K.strip(c, A, '숫자 색칠하기 ' + (k + 1) + ' / ' + picks.length, undefined, 0, { mid: K.time(end || Math.max(0, T)) }); K.text(c, '남은 칸 ' + n + '개', 490, 16, 11.4, C.ivory, 'right', .2); K.plate(c, 418, 28, 74, 326, 'rgba(12,16,36,.84)', 9);
      for (let v = 1; v < color.length; v++) { const y = 34 + (v - 1) * 39.5, on = v === tint && A.play, empty = !left[v]; if (A.play && A.ui.spot('tint' + v, 422, y, 66, 36, () => choose(v), empty) && !on) K.plate(c, 422, y, 66, 36, 'rgba(164,218,203,.28)', 8); if (on) K.plate(c, 422, y, 66, 36, '#ffd08a', 8); c.save(); if (empty) c.globalAlpha *= .4; K.plate(c, 426, y + 4, 28, 28, '#f7f0de', 6); K.plate(c, 428, y + 6, 24, 24, color[v], 4); c.restore(); K.text(c, String(v), 471, y + 17, 14, on ? C.ink : empty ? C.dim : C.ivory, 'center', on ? 0 : .2); K.text(c, empty ? '끝' : left[v] + '칸', 471, y + 29, 8.4, on ? C.ink : empty ? C.mint : C.soft, 'center', 0); }
      if (until) { K.plate(c, 92, 316, 240, 36, 'rgba(12,16,36,.94)', 14); K.text(c, name + ' 완성!', 212, 340, 18, C.amber, 'center', .2); } else if (T < 6000 && A.play) { K.plate(c, 72, 326, 280, 26, 'rgba(12,16,36,.9)', 13); K.text(c, '색을 고르고 같은 번호의 칸을 칠하세요', 212, 344, 12, C.amber, 'center', .2); }
      K.ranks(c, A, 500, 28, 134, 328, people().map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '칸' })), { title: '칠한 칸' });
    },
    get over() { return A.host && over; },
    result() { const list = people().map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]).map(([no, n]) => [no, n + '칸']); return end ? { title: K.time(end) + ' 만에 ' + (picks.length > 1 ? '그림 ' + picks.length + '장을 ' : '') + '다 칠했어요', best: [0, Math.max(1, Math.round(end / 1000)) + '초'], list } : { title: '그림 ' + count + '장을 완성했어요', best: [0, '-'], list }; },
  };
}
M.GAMES.pixel = { art: [], make };
})();
