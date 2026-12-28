/* 숨은 낱말 찾기. 글자가 가득한 판에서 낱말을 찾아 첫 글자부터 끝 글자까지 긋는다. 가로, 세로, 비스듬히 숨어 있다. 먼저 찾은 사람이 1점을 얻는다. 판은 씨앗으로 만들어 모두가 같은 판을 본다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const N = 10, S = 31.4, X0 = 18, Y0 = 34, MANY = 9, SHOW = 3800, HINT = 30000;    // 한 줄의 글자 수, 칸의 크기, 판의 자리, 숨기는 낱말의 수, 다 찾은 판을 보여 주는 시간, 이만큼 아무도 못 찾으면 한 낱말의 첫 글자를 알려 준다
const WAY = [[1, 0], [0, 1], [1, 1], [1, -1]], BAND = ['#ffb3a7', '#a8d8ff', '#bdebb0', '#ffe08a', '#d9c2ff', '#ffc9e3', '#a9ecdf', '#ffd2a1'];
const KINDS = (() => { const all = new Map(); for (const [kind, word] of M.DATA.CHOSUNG) if (word.length > 1 && word.length < 6) (all.get(kind) || all.set(kind, []).get(kind)).push(word); return [...all].filter(o => o[1].length > 24); })();
const step = (from, to) => { const dx = to % N - from % N, dy = Math.floor(to / N) - Math.floor(from / N), n = Math.max(Math.abs(dx), Math.abs(dy)); return n && (dx && dy && Math.abs(dx) !== Math.abs(dy)) ? null : [Math.sign(dx), Math.sign(dy), n]; };
const read = (letters, from, to) => { const s = step(from, to); if (!s) return ''; let out = ''; for (let i = 0; i <= s[2]; i++) out += letters[from + i * (s[1] * N + s[0])]; return out; };

function board(seed, k) {
  const r = K.rng(seed + k * 6007 + 3), [kind, all] = K.rng(seed).mix(KINDS)[k % KINDS.length], letters = Array(N * N).fill(''), words = [];
  for (const word of r.mix(all.slice())) {
    if (words.length >= MANY) break; if (words.some(o => o.includes(word) || word.includes(o))) continue;
    for (let tries = 0; tries < 70; tries++) {
      const [dx, dy] = WAY[r.int(4)], n = word.length - 1, x = r.int(N - n * dx), y = dy < 0 ? n + r.int(N - n) : r.int(N - n * dy), at = [...word].map((_, i) => (y + i * dy) * N + x + i * dx); if (!at.every((q, i) => !letters[q] || letters[q] === word[i]) || at.every(q => letters[q])) continue; at.forEach((q, i) => { letters[q] = word[i]; }); words.push(word); break;
    }
  }
  const pool = all.join(''); return { kind, words, letters: letters.map(s => s || pool[r.int(pool.length)]) };
}

function make(A) {
  const score = new Map(), found = new Map(), people = () => [0, ...A.players()]; let k = 0, b = board(A.seed, 0), until = 0, end = 0, over = false, from = -1, tap = -1, sum = 0, foundAt = now(), bad = null; const plays = () => A.play && !until && !over;      // found {낱말 번호: {no, from, to, at}}
  function open(n) { k = n; b = board(A.seed, n); found.clear(); until = 0; from = tap = -1; foundAt = now(); }
  const at = (x, y) => { const a = Math.floor((x - X0) / S), c = Math.floor((y - Y0) / S); return a >= 0 && c >= 0 && a < N && c < N ? c * N + a : -1; }, mid = i => [X0 + (i % N + .5) * S, Y0 + (Math.floor(i / N) + .5) * S];
  // 끌고 있는 곳을 여덟 방향 가운데 가까운 쪽으로 맞춘다
  function aim(x, y) { const [ax, ay] = mid(from), dx = x - ax, dy = y - ay, d = Math.hypot(dx, dy); if (d < S * .5) return from; const q = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)), ux = Math.round(Math.cos(q * Math.PI / 4)), uy = Math.round(Math.sin(q * Math.PI / 4)), fx = from % N, fy = Math.floor(from / N); let n = Math.round(Math.max(Math.abs(dx), Math.abs(dy)) / S); while (n > 0 && (fx + ux * n < 0 || fx + ux * n >= N || fy + uy * n < 0 || fy + uy * n >= N)) n--; return (fy + uy * n) * N + fx + ux * n; }
  function note(j, no, a, z, points) { if (found.has(j)) return; found.set(j, { no, from: a, to: z, at: now() }); score.set(no, points); foundAt = now(); const [x, y] = mid(a), [x1, y1] = mid(z); A.spark.word((x + x1) / 2, (y + y1) / 2 - 12, b.words[j], C.mint, 15); A.sfx('found', no === A.me && A.play ? .9 : .45); }
  function claim(no, n, a, z) { if (n !== k || until || over || ![a, z].every(i => Number.isInteger(i) && i >= 0 && i < N * N)) return; const s = read(b.letters, a, z), j = b.words.findIndex(w => w === s || w === [...s].reverse().join('')); if (j < 0 || found.has(j)) return; note(j, no, a, z, (score.get(no) || 0) + 1); sum++; A.say({ f: [j, no, a, z, score.get(no)], k }); if (found.size === b.words.length) { until = Math.round(A.t() + SHOW); if (k + 1 >= A.o.n) end = Math.round(A.t()); A.loud('cheer', .7); A.dirty(); } }
  function check(a, z) { const s = read(b.letters, a, z), j = b.words.findIndex(w => w === s || w === [...s].reverse().join('')); if (j < 0 || found.has(j)) { bad = { a, z, at: now() }; A.sfx('wrong', .35); return; } if (A.host) claim(0, k, a, z); else { A.send('w', k, a, z); A.sfx('click', .5); } }
  function band(c, a, z, color, alpha, wide = 24) { const [x, y] = mid(a), [x1, y1] = mid(z); c.save(); c.globalAlpha *= alpha; c.strokeStyle = color; c.lineWidth = wide; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x1 + .01, y1); c.stroke(); c.restore(); }
  return {
    free: () => false, start() { foundAt = now(); },
    tick(T) { if (A.host && until && T > until && !over) { if (k + 1 < A.o.n) { open(k + 1); A.dirty(); } else over = true; } },
    down(x, y) { if (!plays()) return; from = at(x, y); if (from < 0) tap = -1; else A.sfx('move', .3); }, move() {},
    // 끌어서 긋거나, 첫 글자와 끝 글자를 차례로 누른다
    up(x, y) { if (from < 0) return; const a = from, z = aim(x, y); from = -1; if (!plays()) return; if (z !== a) { tap = -1; check(a, z); return; } if (tap >= 0 && tap !== a && step(tap, a)) { const first = tap; tap = -1; check(first, a); } else tap = tap === a ? -1 : a; },
    hear(no, [q, n, a, z]) { if (q === 'w') claim(no, n, a, z); }, left() {}, fast(d) { if (d.f && d.k === k) { const [j, no, a, z, n] = d.f; note(j, no, a, z, n); } },
    state: () => ({ k, f: [...found].map(([j, o]) => [j, o.no, o.from, o.to]), s: [...score], u: until, e: end }),
    ...(A.host ? {} : { state(d) { if (d.k !== k) open(d.k); for (const [j, no, a, z] of d.f || []) if (!found.has(j)) found.set(j, { no, from: a, to: z, at: now() - 5000 }); score.clear(); for (const [no, n] of d.s || []) score.set(no, n); until = d.u; end = d.e; } }),
    draw(c, T) {
      const t = now(), over1 = plays() && A.P.over ? at(A.P.x, A.P.y) : -1; K.back(c, 'bg_board'); K.plate(c, X0 - 7, Y0 - 6, N * S + 14, N * S + 12, '#fffaf0', 9); if (over1 >= 0) A.ui.cursor = 'pointer';
      for (const [, o] of found) band(c, o.from, o.to, BAND[o.no % BAND.length], t - o.at < 200 ? .4 + (t - o.at) / 200 * .5 : .9); if (bad && t - bad.at < 380) band(c, bad.a, bad.z, '#ff8d84', .6 * (1 - (t - bad.at) / 380)); if (tap >= 0 && !until) band(c, tap, tap, '#ffd08a', .95); if (from >= 0 && !until) band(c, from, aim(A.P.x, A.P.y), '#ffd08a', .95);
      const quiet = !until && t - foundAt > HINT ? b.words.findIndex((_, j) => !found.has(j)) : -1; let clue = -1; if (quiet >= 0 && Math.floor(t / 500) % 2) for (let i = 0; i < N * N && clue < 0; i++) for (const [dx, dy] of WAY) { const n = b.words[quiet].length - 1, x = i % N + dx * n, y = Math.floor(i / N) + dy * n; if (x < N && y >= 0 && y < N && read(b.letters, i, y * N + x) === b.words[quiet]) clue = i; } if (clue >= 0) band(c, clue, clue, '#a4dacb', 1);
      b.letters.forEach((s, i) => { const [x, y] = mid(i); K.text(c, s, x, y + 6, i === over1 ? 17.5 : 16, '#27305c', 'center', 0); });
      K.strip(c, A, '숨은 낱말 찾기 ' + (k + 1) + ' / ' + A.o.n, undefined, 0, { mid: K.time(end || Math.max(0, T)) }); K.plate(c, 346, 28, 146, 326, 'rgba(12,16,36,.86)', 9); K.text(c, b.kind, 419, 49, 13.4, C.amber, 'center', .2); K.text(c, '남은 낱말 ' + (b.words.length - found.size) + '개', 419, 65, 9.6, C.soft, 'center', .2);
      b.words.forEach((w, j) => { const o = found.get(j), y = 88 + j * 26.5; if (o) { K.plate(c, 354, y - 14, 130, 21, 'rgba(164,218,203,.16)', 7); K.face(c, A, o.no, 367, y - 4, 17); } K.text(c, A.o.show || o || until ? w : '○'.repeat(w.length), 419 + (o ? 6 : 0), y + 1, 13, o ? C.mint : C.ivory, 'center', .2); });
      if (T < 7000 && A.play) K.block(c, '첫 글자부터 끝 글자까지 그으세요', 419, 334, 9.6, 132, { color: C.amber, align: 'center' }); else if (quiet >= 0) K.block(c, '반짝이는 글자에서 시작해요', 419, 334, 9.6, 132, { color: C.mint, align: 'center' });
      if (until) { K.plate(c, 75, 168, 200, 44, 'rgba(12,16,36,.94)', 14); K.text(c, '모두 찾았어요!', 175, 197, 20, C.amber, 'center', .2); }
      K.ranks(c, A, 500, 28, 134, 328, people().map(no => ({ no, n: score.get(no) || 0 })).sort((a, z) => z.n - a.n).map(o => ({ no: o.no, text: o.n + '개' })), { title: '찾은 낱말' });
    },
    get over() { return A.host && over; },
    result() { const list = people().map(no => [no, score.get(no) || 0]).sort((a, z) => z[1] - a[1]).map(([no, n]) => [no, n + '개']); return { title: end ? K.time(end) + ' 만에 모두 찾았어요' : '낱말 ' + sum + '개를 찾았어요', best: [0, end ? Math.max(1, Math.round(end / 1000)) + '초' : '-'], list }; },
  };
}
M.GAMES.search = { art: [], make };
})();
