/* 가려진 그림 맞히기. 그림을 덮은 조각이 하나씩 걷힌다. 무슨 그림인지 먼저 맞힐수록 점수가 크다. 추랑이는 채팅에, 라그는 화면 아래의 칸에 답을 적는다.
   어떤 그림인지와 맞았는지는 라그 화면이 정한다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// MORE 첫 정답이 나온 뒤에 더 받아 주는 시간, FAIR 채팅은 조금 늦게 도착하므로 라그의 답도 그만큼 늦춘다
const N = 8, SIZE = 224, X = 138, Y = 36, STEP = 520, MORE = 4500, SHOW = 4600, FAIR = 300, PAY = [10, 7, 5, 4, 3, 2], plain = s => String(s).normalize('NFC').replace(/[\s.,!?~'"]/g, '').toLowerCase();
// [시트, 칸, [첫째는 화면에 적을 이름, 그다음은 맞은 것으로 치는 다른 이름]]
const PICS = [['things', 0, ['공', '빨간공']], ['things', 2, ['컵', '머그컵', '머그잔', '잔', '커피', '커피잔', '노란컵']], ['things', 4, ['꽃', '화분', '꽃화분', '분홍꽃']], ['things', 6, ['책', '빨간책', '책더미']], ['things', 8, ['곰인형', '곰', '인형', '곰돌이', '테디베어', '곰돌이인형']], ['things', 9, ['토끼 인형', '토끼', '인형']], ['things', 10, ['우산', '빨간우산']], ['things', 12, ['시계', '알람시계', '자명종', '탁상시계']], ['things', 14, ['병', '유리병', '물약', '포션', '초록병']], ['things', 16, ['케이크', '딸기케이크', '조각케이크', '케익', '딸기케익', '생크림케이크']], ['things', 17, ['초콜릿 케이크', '초코케이크', '케이크', '초코케익', '케익', '초콜렛케이크', '조각케이크']],
  ['things', 18, ['수박']], ['things', 19, ['바나나']], ['things', 20, ['선물', '선물상자', '선물박스']], ['things', 22, ['전등', '램프', '스탠드', '조명', '전기스탠드', '스탠드조명', '등']], ['things', 24, ['기타', '통기타']], ['things', 25, ['북', '드럼', '작은북']], ['things', 26, ['나팔', '트럼펫', '트럼팻']], ['things', 27, ['카메라', '사진기']], ['things', 28, ['지구본', '지구의', '지구']], ['things', 29, ['어항', '금붕어', '물고기', '금붕어어항']], ['things', 30, ['주전자']], ['things', 31, ['물뿌리개', '조리개', '물조리개']], ['things', 32, ['장화', '빨간장화', '부츠', '신발']], ['things', 34, ['털모자', '모자', '비니']], ['things', 35, ['가방', '배낭', '책가방', '백팩']], ['things', 36, ['비행기']], ['things', 37, ['기차', '증기기관차', '기관차', '증기기차']], ['things', 38, ['촛불', '초', '양초', '촛대']], ['things', 39, ['종', '핸드벨']],
  ['fruit', 2, ['포도']], ['fruit', 4, ['레몬']], ['fruit', 5, ['키위', '다래', '참다래']], ['fruit', 6, ['사과']], ['fruit', 7, ['복숭아']], ['fruit', 9, ['멜론']], ['cup', 0, ['트로피', '우승컵', '우승트로피']], ['crown', 0, ['왕관']], ['chair', 0, ['의자', '나무의자']], ['bomb', 1, ['폭탄']], ['ball', 0, ['축구공', '공']], ['radio', 3, ['라디오', '카세트', '카세트라디오', '카세트플레이어', '붐박스']], ['tools', 0, ['연필']], ['tools', 1, ['지우개']], ['flag', 3, ['깃발', '초록깃발']], ['crate', 2, ['상자', '나무상자', '박스']], ['cloud', 1, ['구름']], ['maze', 0, ['덤불', '풀숲', '나무', '수풀', '풀']]];
const used = new Set();
function pick() { if (used.size > PICS.length - 14) used.clear(); let i; do i = Math.floor(Math.random() * PICS.length); while (used.has(i)); used.add(i); return i; }

function make(A) {
  // ph: ask 맞히는 중, show 답. pic 그림 번호, got [[번호, 점수]...] 맞힌 차례
  let i = -1, ph = '', open = 0, until = 0, pic = -1, order = [], got = [], done = false, field = false, later = [], guess = null, winAt = -1e9, heard = 0; const score = new Map([[0, 0]]), TIME = N * N * STEP + 3500;
  const drop = () => { if (field) { field = false; A.field?.(null); } }, names = () => PICS[pic]?.[2] || [''], begin = () => { order = K.rng(A.seed + i * 311 + 5).mix(Array.from({ length: N * N }, (_, k) => k)); heard = 0; };

  // ---------- 라그 화면이 정하는 것 ----------
  function next(T) { i++; if (i >= A.o.n || !A.players().length) { done = true; drop(); return; } pic = pick(); begin(); got = []; later = []; guess = null; ph = 'ask'; open = Math.round(T + 900); until = open + TIME; A.loud('ready', .7); }
  const right = s => { s = plain(s); return names().some(w => plain(w) === s); };
  function correct(no, T) { const pay = PAY[got.length] || 1; got.push([no, pay]); score.set(no, (score.get(no) || 0) + pay); if (got.length === 1) until = Math.min(until, T + MORE); A.loud('correct', got.length > 1 ? .6 : 1); if ([0, ...A.players()].every(n => got.some(([k]) => k === n))) reveal(T); }
  function reveal(T) { ph = 'show'; until = T + SHOW; if (!got.length) A.loud('finish', .6); }
  // 답을 적은 글이면 참. 그 글은 채팅에 보이지 않는다
  function judge(no, text) { if (ph !== 'ask' || pic < 0) return false; const has = right(text); if (has && !got.some(([n]) => n === no) && (no === 0 || A.players().includes(no))) correct(no, A.t()); return has; }
  function answer(s) { s = String(s).trim().slice(0, 20); if (!s || ph !== 'ask') return; if (right(s)) { later.push({ s, at: A.t() + FAIR }); return; } guess = { s, at: now() }; A.say({ g: s }); A.sfx('wrong', .5); }
  return {
    free: () => false, stop: drop, start() { if (A.host) next(A.t()); }, chat: (no, text) => judge(no, text),
    tick(T) {
      if (!A.host || done || !ph) return; for (const o of later) if (T > o.at) { o.done = true; judge(0, o.s); } later = later.filter(o => !o.done);
      if (ph === 'ask') { if (T > until) reveal(T); } else if (T > until) next(T); const want = !done && ph === 'ask' && !got.some(([no]) => !no); if (want !== field) { field = want; A.field?.(want ? { x: 132, y: 324, w: 236, h: 28, hint: '답을 적고 Enter' } : null, answer); }
    },
    left(no) { score.delete(no); got = got.filter(([n]) => n !== no); },
    state: () => ({ i, p: ph, o: open, u: Math.round(until), c: pic, g: got, s: [...score] }),
    ...(A.host ? {} : { state(d) { if (d.g?.some(([no]) => no === A.me) && d.i === i && !got.some(([no]) => no === A.me)) winAt = now(); const fresh = d.i !== i; i = d.i; if (fresh) { guess = null; begin(); } ph = d.p; open = d.o; until = d.u; pic = PICS[d.c] ? d.c : -1; got = d.g || []; score.clear(); for (const [no, n] of d.s || []) score.set(no, n); } }),
    fast(d) { if (d.g) guess = { s: String(d.g).slice(0, 20), at: now() }; },
    draw(c, T) {
      const t = now(), ask = ph === 'ask', gone = ask ? clamp(Math.floor((T - open) / STEP), 0, N * N) : N * N, S = SIZE / N; K.back(c, 'bg_board'); K.strip(c, A, '가려진 그림 맞히기 ' + clamp(i + 1, 1, A.o.n) + ' / ' + A.o.n, ask ? until - T : undefined, TIME); K.panel(c, X - 10, Y - 9, SIZE + 20, SIZE + 18); c.fillStyle = '#f7f0de'; c.fillRect(X, Y, SIZE, SIZE);
      if (pic >= 0) { const [sheet, cell] = PICS[pic], [w, h] = K.SHEET[sheet], k = SIZE * .92 / Math.max(w, h); c.save(); c.imageSmoothingEnabled = w > 200; K.cell(c, sheet, cell, X + SIZE / 2 - w * k / 2, Y + SIZE / 2 - h * k / 2, w * k, h * k); c.restore(); }
      if (gone > heard && ask) { heard = gone; if (gone % 2) A.sfx('tile', .22); }
      order.forEach((q, j) => { if (j < gone) return; const x = X + q % N * S, y = Y + Math.floor(q / N) * S, soon = ask && j === gone && T > open ? ((T - open) % STEP) / STEP : 0; K.cell(c, 'tiles', 10 + (q % N + Math.floor(q / N)) % 2 * 5, x + soon * 2, y + soon * 2, S - soon * 4, S - soon * 4, soon > .7 ? { alpha: 1 - (soon - .7) * 2.6 } : undefined); });
      const n = got.length; K.plate(c, 96, 270, 308, 24, 'rgba(12,16,36,.86)', 12); K.text(c, ask ? (n ? n + '명이 맞혔어요. 곧 정답이 나와요' : '무슨 그림일까요? 먼저 맞힐수록 점수가 커요') : '정답: ' + names()[0] + (n ? '' : ' · 아무도 못 맞혔어요'), 250, 286.6, 12.6, ask ? (n ? C.mint : C.ivory) : C.amber, 'center', .2);
      // 맞힌 사람들은 양옆에 선다
      got.slice(0, 8).forEach(([no, pay], j) => { const x = j % 2 ? 392 + Math.floor(j / 4) * 48 : 100 - Math.floor(j / 4) * 48, y = 124 + Math.floor(j % 4 / 2) * 92; K.body(c, A, no, x, y, { cell: 6 + Math.floor(t / 180 + j) % 2, rag: ['rag', 8], k: no ? .92 : .74 }); K.text(c, no === A.me && A.play ? '나' : K.short(A.name(no), 5), x, y + 12, 9, C.ivory, 'center', .3); K.text(c, '+' + pay, x, y - (no ? 58 : 66), 11.4, C.amber, 'center', .3); }); if (n > 8) K.text(c, '+' + (n - 8) + '명', 440, 262, 10, C.ivory, 'center', .24);
      if (guess && t - guess.at < 2600) { K.plate(c, 380, 325, 106, 26, 'rgba(12,16,36,.9)', 13); K.text(c, '라그: ' + K.short(guess.s, 7), 433, 342.5, 11, C.ivory, 'center', .2); }
      const mine = A.play && got.find(([no]) => no === A.me); if (mine) { K.plate(c, 150, 324, 200, 28, 'rgba(12,16,36,.88)', 14); K.text(c, '맞혔어요! +' + mine[1], 250, 343, t - winAt < 1400 ? 16 : 13.4, C.mint, 'center', .2); } else if (ask && !A.host && A.play) A.ui.main('say', '채팅에 답 적기', 180, 323, 140, 30, () => A.chat(), { size: 13 });
      const rows = [0, ...A.players()].map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '점' })); K.ranks(c, A, 496, 28, 136, 328, rows, { title: '점수' });
    },
    get over() { return A.host && done; }, result() { const rows = [0, ...A.players()].sort((a, b) => (score.get(b) || 0) - (score.get(a) || 0)); return { title: M.first(A, rows[0]), list: rows.map(no => [no, (score.get(no) || 0) + '점']) }; },
  };
}
M.GAMES.pieces = { art: ['tiles', 'things', 'fruit', 'cup', 'crown', 'chair', 'bomb', 'ball', 'radio', 'tools', 'flag', 'crate', 'cloud', 'maze', 'rag'], make };
})();
