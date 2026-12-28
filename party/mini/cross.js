/* 가로세로 낱말. 풀이를 보고 낱말을 알아맞혀 빈칸을 채운다. 시청자는 채팅에, 라그는 아래 칸에 답을 적으면 맞는 자리에 저절로 들어간다. 먼저 맞힌 사람이 1점을 얻는다.
   낱말판은 제작기록/미니-낱말판.py가 엮어 둔 것(crosses.js)이고, 누가 먼저 맞혔는지는 라그 화면이 정한다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now } = K, plain = s => String(s).normalize('NFC').replace(/[\s.,!?~'"]/g, '');
const SHOW = 4200, HELP = 32000, INK = ['#c2382c', '#138a68', '#6b52c4', '#b3611a', '#1c6fb8', '#a8357e', '#4c7a1f', '#8a5a2b'];      // 다 채운 판을 보여 주는 시간, 이만큼 아무도 못 맞히면 한 글자를 알려 준다
// [가로 칸 수, 세로 칸 수, [[x, y, 0 가로 1 세로, 낱말, 풀이]...]]을 읽어 번호를 매긴다
function read([w, h, list]) { const at = [...new Set(list.map(o => o[1] * w + o[0]))].sort((a, b) => a - b), words = list.map(([x, y, d, s, clue]) => ({ d, s, clue, n: at.indexOf(y * w + x) + 1, cells: [...s].map((_, i) => (y + (d ? i : 0)) * w + x + (d ? 0 : i)) })).sort((a, b) => a.d - b.d || a.n - b.n), letters = new Map(); for (const o of words) o.cells.forEach((q, i) => letters.set(q, o.s[i])); return { w, h, words, letters, at }; }

function make(A) {
  const order = K.rng(A.seed).mix(M.DATA.CROSS.map((_, i) => i)), solved = new Map(), help = new Set(), score = new Map(), people = () => [0, ...A.players()]; let k = 0, pz = read(M.DATA.CROSS[order[0]]), until = 0, end = 0, over = false, field = false, lastAt = 0, sum = 0, later = [], miss = null;      // solved {낱말 차례: {no, at}}, help 알려 준 칸
  const open = n => { k = n; pz = read(M.DATA.CROSS[order[n % order.length]]); solved.clear(); help.clear(); until = 0; }, drop = () => { if (field) { field = false; A.field?.(null); } }, FAIR = 300;
  function note(j, no) { if (solved.has(j)) return false; solved.set(j, { no, at: now() }); const S = size(), [x, y] = mid(pz.words[j].cells[Math.floor(pz.words[j].cells.length / 2)], S); A.spark.word(x, y - 14, pz.words[j].s + '!', C.mint, 16); A.sfx('correct', no === A.me && A.play ? .9 : .55); return true; }
  function solve(j, no, T) { if (!note(j, no)) return; sum++; score.set(no, (score.get(no) || 0) + 1); lastAt = T; if (solved.size === pz.words.length) { until = Math.round(T + SHOW); if (k + 1 >= A.o.n) end = Math.round(T); A.loud('cheer', .8); } A.dirty(); }
  // 맞은 답이면 참. 그 글은 채팅에 보이지 않는다
  function judge(no, text) { if (until || over || no && !A.players().includes(no)) return false; const s = plain(text), j = pz.words.findIndex((o, i) => o.s === s && !solved.has(i)); if (j < 0) return false; solve(j, no, A.t()); return true; }
  const size = () => Math.min(31, 258 / pz.w, 282 / pz.h), corner = S => [16 + (258 - pz.w * S) / 2, 36 + (282 - pz.h * S) / 2], mid = (q, S) => { const [x, y] = corner(S); return [x + (q % pz.w + .5) * S, y + (Math.floor(q / pz.w) + .5) * S]; };
  return {
    free: () => false, stop: drop, start() { lastAt = 0; }, chat: (no, text) => judge(no, text),
    tick(T) {
      if (!A.host || over) return; for (const o of later) if (T > o.at) { o.done = true; if (!judge(0, o.s)) { miss = { s: o.s, at: now() }; A.sfx('wrong', .4); } } later = later.filter(o => !o.done);
      if (until && T > until) { if (k + 1 < A.o.n) { open(k + 1); lastAt = T; A.loud('ready', .6); A.dirty(); } else { over = true; drop(); return; } }
      if (!until && T - lastAt > HELP) { lastAt = T; const o = pz.words.find((w, j) => !solved.has(j) && w.cells.some(q => !shown(q))); const q = o?.cells.find(v => !shown(v)); if (q !== undefined) { help.add(q); A.loud('reveal', .6); A.dirty(); } }
      const want = !until; if (want !== field) { field = want; A.field?.(want ? { x: 16, y: 326, w: 258, h: 27, hint: '답을 적고 Enter' } : null, s => { s = String(s).trim().slice(0, 12); if (s) later.push({ s, at: A.t() + FAIR }); }); }
    },
    left() {}, state: () => ({ k, w: [...solved].map(([j, o]) => [j, o.no]), h: [...help], s: [...score], u: until, e: end }),
    ...(A.host ? {} : { state(d) { if (d.k !== k) open(d.k); const fresh = (d.w || []).filter(([j]) => !solved.has(j)); for (const [j, no] of fresh) if (fresh.length > 2) solved.set(j, { no, at: now() - 5000 }); else note(j, no); for (const q of d.h || []) help.add(q); score.clear(); for (const [no, n] of d.s || []) score.set(no, n); until = d.u; end = d.e; } }),
    draw(c, T) {
      const t = now(), S = size(), [ox, oy] = corner(S); K.back(c, 'bg_board'); K.plate(c, 10, 30, 270, 294, 'rgba(22,30,60,.9)', 9);
      for (const [q, s] of pz.letters) { const x = ox + q % pz.w * S, y = oy + Math.floor(q / pz.w) * S, hits = pz.words.map((o, j) => [o, solved.get(j)]).filter(([o, v]) => v && o.cells.includes(q)), v = hits[hits.length - 1]?.[1], fresh = v && t - v.at < 260, n = pz.at.indexOf(q) + 1; K.plate(c, x + .8, y + .8, S - 1.6, S - 1.6, v ? (fresh ? '#ffe3a6' : '#fffaf0') : '#dfe4f4', 3); if (n) K.text(c, String(n), x + 3, y + 9.4, 7.6, '#5d679a', 'left', 0); if (v) K.text(c, s, x + S / 2, y + S * .74, S * .56, INK[v.no % INK.length], 'center', 0); else if (help.has(q)) K.text(c, s, x + S / 2, y + S * .74, S * .56, '#9aa2c4', 'center', 0); }
      K.strip(c, A, '가로세로 낱말 ' + (k + 1) + ' / ' + A.o.n, undefined, 0, { mid: K.time(end || Math.max(0, T)) }); K.text(c, '남은 낱말 ' + (pz.words.length - solved.size) + '개', 490, 16, 11.4, C.ivory, 'right', .2);
      // 풀이. 맞힌 것은 한 줄로 줄어든다
      const X = 286, wide = 206; K.plate(c, X, 30, wide, 324, 'rgba(12,16,36,.9)', 9); let fs = 10; const tall = z => pz.words.reduce((a, o, j) => a + (solved.has(j) ? z * 1.5 : K.lines(c, o.n + '. ' + o.clue + ' (' + o.s.length + '글자)', z, wide - 18).length * z * 1.32 + 2.6), 34); while (fs > 7.6 && tall(fs) > 312) fs -= .3;
      let y = 45, kind = -1; pz.words.forEach((o, j) => { if (o.d !== kind) { kind = o.d; K.text(c, kind ? '세로' : '가로', X + 9, y, 11, C.amber, 'left', .2); y += 14; } const v = solved.get(j); if (v) { K.text(c, o.n + '. ' + o.s, X + 9, y, fs, C.mint, 'left', .1); K.face(c, A, v.no, X + wide - 14, y - 4, 13); y += fs * 1.5; return; } for (const s of K.lines(c, o.n + '. ' + o.clue + ' (' + o.s.length + '글자)', fs, wide - 18)) { K.text(c, s, X + 9, y, fs, C.ivory, 'left', .1); y += fs * 1.32; } y += 2.6; });
      if (until) { K.plate(c, 40, 158, 210, 44, 'rgba(12,16,36,.94)', 14); K.text(c, '모두 맞혔어요!', 145, 187, 20, C.amber, 'center', .2); } else if (!A.host && A.play) A.ui.main('say', '채팅에 답 적기', 70, 327, 150, 27, () => A.chat(), { size: 12.4 }); else if (!A.host) K.text(c, '채팅과 함께 풀고 있어요', 145, 345, 11, C.soft, 'center', .2); if (miss && t - miss.at < 1500 && !until) { K.plate(c, 60, 294, 170, 26, 'rgba(12,16,36,.94)', 12); K.text(c, K.short(miss.s, 8) + ': 아니에요', 145, 311, 12, C.red, 'center', .2); }
      K.ranks(c, A, 500, 28, 134, 328, people().map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '개' })), { title: '맞힌 낱말' });
    },
    get over() { return A.host && over; },
    result() { const list = people().map(no => [no, score.get(no) || 0]).sort((a, b) => b[1] - a[1]).map(([no, n]) => [no, n + '개']); return { title: end ? K.time(end) + ' 만에 모두 맞혔어요' : '낱말 ' + sum + '개를 맞혔어요', best: [0, end ? Math.max(1, Math.round(end / 1000)) + '초' : '-'], list }; },
  };
  function shown(q) { return help.has(q) || pz.words.some((o, j) => solved.has(j) && o.cells.includes(q)); }
}
M.GAMES.cross = { art: [], make };
})();
