/* 줄다리기. 양쪽에서 오는 표시가 가운데에서 만나는 순간에 누르면 줄을 당긴다. 딱 맞을수록 세게 당긴다. 여럿이 한 편이면 하고 있는 사람들의 평균으로 당긴다.
   박자를 맞췄는지는 저마다 제 화면에서 재고, 줄이 얼마나 움직이는지는 라그 화면이 정한다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// HIT 박자에서 벗어난 만큼(밀리초) 3점 2점 1점, LATE 늦게 오는 소식을 기다리는 시간, GOAL 이만큼 끌려가면 진다, PULL 점수 차이 1에 줄이 움직이는 길이
const HIT = [70, 125, 200], LATE = 800, GOAL = 104, PULL = 5.2, BEATS = 28, READY = 3400, SHOW = 3200, PACE = [820, 720, 640, 570, 510], WORD = ['빗나갔어요', '조금 빨라요', '좋아요', '딱 맞아요'], ROPE = 214, LANE = 316, FAR = 150;

function make(A) {
  // side {번호: 0 왼쪽, 1 오른쪽}, t0 첫 박의 때, pace 한 박의 길이, pos 줄이 움직인 길이(오른쪽이 이기면 커진다), n 지금까지 센 박
  let r = -1, ph = '', until = 0, t0 = 0, pace = PACE[0], pos = 0, shown = 0, n = 0, wins = [0, 0], done = false, last = -1, won = -1, rung = -1, pullAt = -1e9, myPull = -1e9; const side = new Map(), marks = new Map(), sum = new Map(), split = A.o.mode === 'split';
  const team = v => [...side].filter(([no, s]) => s === v && (!no || A.players().includes(no))).map(([no]) => no), sideName = v => (split ? (v ? '오른쪽 편' : '왼쪽 편') : v ? '라그' : '추랑이들');

  // ---------- 라그 화면이 정하는 것 ----------
  function sides() { const all = A.players().slice(); if (!split) { for (const no of all) side.set(no, 0); side.set(0, 1); return; } K.rng(A.seed).mix(all); all.forEach((no, i) => side.set(no, i % 2)); side.set(0, all.length % 2 ? 1 : Math.random() < .5 ? 1 : 0); }
  function round(T) { r++; ph = 'pull'; pace = PACE[Math.min(PACE.length - 1, r)]; t0 = Math.round(T + READY); pos = 0; n = 0; last = -1; won = -1; marks.clear(); A.loud('ready', .7); }
  // 한 박을 센다. 요즘 네 박 동안 한 번도 누르지 않은 사람은 평균에서 뺀다
  function count(T) {
    const pull = [0, 1].map(v => { const on = team(v).filter(no => { const m = marks.get(no); return m && m.last >= n - 4; }); if (!on.length) return 0; const all = on.reduce((a, no) => a + (marks.get(no).at[n] || 0), 0) / on.length; return all * (on.length > 1 ? 1.12 : 1); });
    for (const no of side.keys()) { const o = sum.get(no) || { s: 0, n: 0 }, m = marks.get(no); if (m) { o.s += m.at[n] || 0; o.n++; } sum.set(no, o); }
    pos = clamp(pos + (pull[1] - pull[0]) * PULL, -GOAL, GOAL); n++; if (Math.abs(pos) >= GOAL || n >= BEATS) { won = pos === 0 ? (Math.random() < .5 ? 0 : 1) : pos > 0 ? 1 : 0; wins[won]++; ph = 'show'; until = T + SHOW; A.loud('whistle'); }
  }
  function mark(no, k, s) { let m = marks.get(no); if (!m) marks.set(no, m = { at: [], last: -1 }); if (m.at[k] === undefined) { m.at[k] = s; m.last = Math.max(m.last, k); } }
  // ---------- 누른 것 ----------
  function press() {
    const T = A.t(); if (ph !== 'pull' || !A.play || !side.has(A.me)) return; const k = Math.round((T - t0) / pace), off = T - (t0 + k * pace); if (k < 0 || k >= BEATS || k === last) return;
    last = k; const e = Math.abs(off), s = e <= HIT[0] ? 3 : e <= HIT[1] ? 2 : e <= HIT[2] ? 1 : 0; myPull = now(); A.spark.word(320, LANE - 22, s === 1 && off > 0 ? '조금 늦어요' : WORD[s], [C.red, C.soft, C.mint, C.amber][s], s === 3 ? 17 : 13); A.sfx(s ? 'rope' : 'stumble', s ? .45 + s * .17 : .5);
    if (A.host) mark(0, k, s); else A.send('p', r, k, s);
  }
  return {
    free: () => false, start() { if (A.host) { sides(); round(A.t()); } },
    tick(T) {
      if (ph === 'pull') { const k = Math.floor((T - t0) / pace); if (k > rung && k >= 0 && k < BEATS) { rung = k; pullAt = now(); A.sfx('beat', k % 4 ? .5 : .85); } if (k < 0) rung = -1; }
      if (!A.host || done || !ph) return;
      if (!A.players().length) { done = true; return; } if (ph === 'pull' && T > t0 + n * pace + LATE) count(T); else if (ph === 'show' && T > until) { if (Math.max(...wins) >= 2) done = true; else round(T); }
    },
    down() { press(); }, key(code, on, again) { if (!['Space', 'ArrowUp', 'ArrowDown', 'KeyZ'].includes(code)) return false; if (on && !again) press(); return true; },
    hear(no, [k, rr, b, s]) { if (k === 'p' && rr === r && ph === 'pull' && Number.isInteger(b) && b >= n && b < BEATS && [0, 1, 2, 3].includes(s) && side.has(no)) mark(no, b, s); },
    left(no) { side.delete(no); marks.delete(no); },
    state: () => ({ r, p: ph, t: t0, c: pace, x: Math.round(pos), n, w: wins, o: won, s: [...side] }),
    ...(A.host ? {} : { state(d) { if (d.r !== r) { last = -1; rung = -1; shown = 0; } r = d.r; ph = d.p; t0 = d.t; pace = d.c || PACE[0]; pos = +d.x || 0; n = d.n; wins = d.w || [0, 0]; won = d.o; side.clear(); for (const [no, v] of d.s || []) side.set(no, v); } }),
    draw(c, T) {
      const t = now(); shown += (pos - shown) * .08; const X = 320 + shown, over = ph === 'show', beat = clamp((t - pullAt) / 260, 0, 1), tug = over ? 0 : Math.sin(beat * Math.PI) * 4; K.back(c, 'bg_yard');
      for (const v of [-1, 1]) { K.plate(c, 320 + v * GOAL - 2, ROPE + 26, 4, 34, v < 0 ? '#8fe3c4' : '#ffd08a', 2); } K.plate(c, 319, ROPE + 28, 2, 30, 'rgba(247,240,222,.8)', 1);
      const teams = [team(0), team(1)], ends = [X, X], draws = [];
      teams.forEach((list, v) => {
        const way = v ? 1 : -1, people = list.filter(no => no), rag = list.includes(0), many = people.length, rows = many > 7 ? 2 : 1, per = Math.ceil(many / rows), step = Math.min(38, 190 / Math.max(1, per)), lost = over && won !== v, win = over && won === v; let far = 0;
        if (rag) { const x = X + way * 62 + way * tug; draws.push({ y: ROPE + 32, run() { if (over) K.rag(c, win ? 8 : 9, x + way * 26, ROPE + 32, .4); else K.rag(c, beat < .7 ? 15 : 14, x + way * 26, ROPE + 32, .4, { sheet: 'rag2', flip: !v }); K.text(c, '라그', x + way * 26, ROPE - 56, 9.4, C.ivory, 'center'); } }); far = 92; }
        people.forEach((no, j) => { const row = j % rows, x = X + way * ((rag ? 128 : 64) + Math.floor(j / rows) * step + row * step * .5) + way * tug, y = ROPE + 15 + row * 17; far = Math.max(far, Math.abs(x - X) + 14); draws.push({ y, run() { K.body(c, A, no, x, y, { cell: win ? 6 + Math.floor(t / 160 + j) % 2 : lost ? (Math.floor(t / 700) % 2 ? 31 : 38) : beat < .7 ? 37 : 36, dir: -way, k: 1, name: many < 13 || no === A.me }); K.says(c, A, no, x, y - 58); } }); }); ends[v] = X + way * Math.max(40, far);
      });
      draws.sort((a, b) => a.y - b.y).forEach(o => { if (o.y < ROPE + 16) o.run(); }); rope(c, Math.min(...ends), Math.max(...ends)); K.put(c, 'ribbon', 0, X, ROPE, 48, 26, .4); draws.forEach(o => { if (o.y >= ROPE + 16) o.run(); });
      K.strip(c, A, '줄다리기 · ' + Math.max(1, r + 1) + '번째 판', ph === 'pull' && T > t0 ? t0 + BEATS * pace - T : undefined, BEATS * pace, { mid: over ? '' : '준비' });
      [[0, 14], [1, 446]].forEach(([v, x]) => { K.plate(c, x, 32, 180, 34, 'rgba(12,16,36,.78)', 9); K.text(c, sideName(v), x + 12, 54, 13, v ? C.amber : C.mint, 'left', .2); for (let j = 0; j < 2; j++) K.plate(c, x + 128 + j * 21, 41, 16, 16, j < wins[v] ? '#ffd08a' : '#33406b', 8); });
      if (over) { K.text(c, sideName(won) + (split ? '이 ' : won ? '가 ' : '이 ') + '이겼어요!', 320, 106, 26, C.amber, 'center', .24); return; }
      if (T < t0) { const s = Math.ceil((t0 - T) / 1000); K.text(c, s > 3 ? '줄을 잡으세요' : String(s), 320, 112, s > 3 ? 22 : 42, C.amber, 'center', .24); }
      lane(c, T);
    },
    get over() { return A.host && done; },
    result() {
      const v = wins[1] > wins[0] ? 1 : 0, rate = no => { const o = sum.get(no); return o && o.n ? Math.round(o.s / (o.n * 3) * 100) : 0; }, list = [0, ...A.players()].filter(no => side.has(no)), row = no => [no, (side.get(no) === v ? '이김' : '짐') + ' · 박자 ' + rate(no) + '점', side.get(no) === v ? 3 : 1];
      list.sort((a, b) => (side.get(b) === v) - (side.get(a) === v) || rate(b) - rate(a)); return { title: sideName(v) + (split || !v ? '이 이겼어요' : '가 이겼어요'), list: list.map(row) };
    },
  };
  function rope(c, a, b) { const k = .27, w = 512 * k, h = 64 * k; c.save(); c.beginPath(); c.rect(a, ROPE - h, b - a, h * 2); c.clip(); const from = 320 + shown; for (let x = from - Math.ceil((from - a) / w) * w; x < b; x += w) K.cell(c, 'rope', 0, x, ROPE - h / 2, w + .4, h); c.restore(); }
  // 박자 줄. 양쪽에서 온 표시가 가운데에서 만날 때 누른다
  function lane(c, T) {
    K.plate(c, 320 - FAR - 14, LANE - 14, FAR * 2 + 28, 28, 'rgba(12,16,36,.88)', 14); const hit = clamp(1 - (now() - myPull) / 180, 0, 1); K.plate(c, 320 - 15 - hit * 3, LANE - 15 - hit * 3, 30 + hit * 6, 30 + hit * 6, '#a4dacb', 15 + hit * 3); K.plate(c, 320 - 10, LANE - 10, 20, 20, '#1a2145', 10);
    const k0 = Math.max(0, Math.ceil((T - t0 - 90) / pace)); for (let k = k0; k < Math.min(BEATS, k0 + 4); k++) { const left = (t0 + k * pace - T) / (pace * 2.4); if (left > 1) break; const d = Math.max(0, left) * FAR; for (const v of [-1, 1]) K.plate(c, 320 + v * d - 6, LANE - 9, 12, 18, k % 4 ? '#f7f0de' : '#ffd08a', 5); }
    if (A.play && side.has(A.me)) K.text(c, '두 표시가 가운데에서 만날 때 Space (화면을 눌러도 돼요)', 320, LANE + 31, 10.4, C.ivory, 'center', .26); else K.text(c, '박자에 맞춰 당기고 있어요', 320, LANE + 31, 10.4, C.soft, 'center', .26);
  }
}
M.GAMES.tug = { art: ['rope', 'ribbon', 'rag', 'rag2'], make };
})();
