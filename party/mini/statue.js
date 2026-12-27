/* 무궁화 꽃이 피었습니다. 라그가 나무에 기대어 외치는 동안 추랑이들이 다가간다. 외침이 끝나면 라그가 돌아보고, 그때 움직인 추랑이는 처음 자리로 돌아간다.
   언제 외치고 돌아보는지는 라그 화면이 정해서 알린다. 움직였는지는 저마다 맞춰 둔 시계로 제 화면에서 가린다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const CHANT = [...'무궁화꽃이피었습니다'], GAPS = [3, 5], PACE = [4300, 2900, 1700], PACES = ['느리게', '보통', '빠르게'], SPEED = 38, FROM = 62, TO = 500, GRACE = 260, HURRY = 700, TOTAL = 100000;
const RX = 548, RY = 262;                                                           // 라그가 서는 자리

function make(A) {
  // turn: 외침 하나 {n, t0 시작, end 돌아보는 때, look 보는 시간, q 갑자기 빨라진 때, was 그때까지 외친 글자 수}
  let turn = null, pace = 1, wish = -1, walk = false, sentAt = 0, sent = '', shareAt = 0, seen = now(), beat = 0, rang = 0, pointAt = -1e9, doneAt = 0, askAt = 0, still = 1e9;
  const others = new Map(), done = new Map(), caught = new Map(), me = { x: FROM, back: 0, n: 0, step: 0 }, lanes = new Map();
  const runs = () => A.play && !A.host && !doneAt, track = no => { let o = others.get(no); if (!o) others.set(no, o = { way: K.trail(), told: 0 }); return o; };
  const said = T => { if (!turn || T < turn.t0) return 0; if (T >= turn.end) return 10; const from = turn.q ? turn.was : 0, a = turn.q || turn.t0; return clamp(from + (T - a) / (turn.end - a) * (10 - from), 0, 10); };
  const phase = T => (!turn || T < turn.t0 ? 'wait' : T < turn.end ? 'chant' : T < turn.end + turn.look ? 'look' : 'wait');
  function lane(no) { if (!lanes.has(no)) { const all = A.players(), i = Math.max(0, all.indexOf(no)), n = Math.max(1, all.length), order = i * 2 < n ? i * 2 : (n - 1 - i) * 2 + 1; lanes.set(no, 172 + (n === 1 ? .5 : clamp(order, 0, n - 1) / (n - 1)) * 158); } return lanes.get(no); }
  const pack = () => turn && [turn.n, Math.round(turn.t0), Math.round(turn.end), Math.round(turn.look), Math.round(turn.q), turn.was];
  function set(a) { if (!a) return; const [n, t0, end, look, q, was] = a; if (!turn || n > turn.n || n === turn.n && q !== turn.q) { if (!turn || n !== turn.n) { beat = 0; rang = 0; } turn = { n, t0, end, look, q, was }; } }
  function tell() { A.say({ t: pack() }); A.dirty(); }
  function call(T, k) { pace = k; wish = -1; turn = { n: (turn?.n || 0) + 1, t0: T + 350, end: T + 350 + PACE[k], look: 1500 + Math.random() * 1200, q: 0, was: 0 }; beat = 0; rang = 0; tell(); }
  function hurry() { const T = A.t(); if (!turn || turn.q || T < turn.t0 || turn.end - T < HURRY + 150) return; turn.was = Math.round(said(T) * 10) / 10; turn.q = T; turn.end = T + HURRY; A.sfx('ready', .7); tell(); }
  function choose(k) { const T = A.t(); if (phase(T) === 'wait' && (!turn || T > turn.end + turn.look + 300)) call(T, k); else { wish = k; A.sfx('move', .7); } }
  function seenMoving() { me.back = now(); me.n++; A.send('c', turn.n); A.sfx('caught'); A.spark.word(me.x, lane(A.me) - 56, '들켰어요', C.red, 15); }
  return {
    free: no => (A.host ? done.has(no) : !!doneAt && no === A.me), start() { seen = now(); if (A.host) call(A.t() + 900, 1); },
    tick(T) {
      const t = now();
      if (A.host) {
        if (turn && T > turn.end + turn.look + (wish >= 0 ? 450 : 1500)) call(T, wish >= 0 ? wish : pace);
        if (t - shareAt >= Math.max(150, A.gap())) { const p = [...others].filter(([, o]) => o.way.last && o.told !== o.way.last.t).map(([no, o]) => { const v = o.way.last; o.told = v.t; return [no, v.t, v.x, v.s]; }); if (p.length) { shareAt = t; A.say({ p }); } }
        return;
      }
      const dt = Math.min(100, t - seen); seen = t;
      if (!A.play) return;
      if (doneAt) { if (!done.has(A.me) && t - askAt > 900) { askAt = t; A.send('f', doneAt); } }
      else if (me.back) { if (t - me.back > 650) { A.spark.pop(me.x, lane(A.me) - 20, 44); me.x = FROM; me.back = 0; still = 1e9; } }
      else {
        if (walk && T > 0) { me.x += SPEED * dt / 1000; me.step += dt; still = 0; } else still += dt;
        if (phase(T) === 'look' && T > turn.end + GRACE && still < 60) seenMoving();
        else if (me.x >= TO) { me.x = TO; doneAt = Math.round(T); walk = false; A.sfx('win', .8); A.spark.word(me.x - 10, lane(A.me) - 60, '도착!', C.amber, 20); }
      }
      const s = doneAt ? 2 : me.back ? 3 : still < 60 ? 1 : 0, key = Math.round(me.x) + '|' + s;
      if (t - sentAt > (key === sent ? 1200 : 145)) { sentAt = t; sent = key; A.send('p', Math.round(T), Math.round(me.x), s); }
    },
    down() { if (runs()) walk = true; }, up() { walk = false; }, release() { walk = false; },
    key(code, on, again) {
      if (A.host) { const n = /^(?:Digit|Numpad)([1-3])$/.exec(code); if (n) { if (on && !again) choose(n[1] - 1); return true; } if (code === 'Space') { if (on && !again) hurry(); return true; } return false; }
      if (['ArrowRight', 'KeyD', 'Space'].includes(code)) { walk = on; return true; } return ['ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(code);
    },
    draw(c, T) {
      const t = now(), n = said(T), ph = phase(T), after = turn ? T - turn.end : -1e9; K.back(c, 'bg_yard');
      c.fillStyle = 'rgba(247,240,222,.75)'; c.fillRect(FROM + 22, 150, 3, 200);        // 출발선
      if (turn && Math.floor(n) > beat) { beat = Math.floor(n); if (beat < 10) A.sfx('stone', .7); } if (ph === 'look' && !rang) { rang = 1; A.sfx('turn'); }
      const on = A.players(), list = [...others].filter(([no]) => on.includes(no) && (no !== A.me || !A.play || A.host)).map(([no, o]) => [no, o.way.at(T)]).filter(o => o[1]).map(([no, p]) => [no, p.x, p.s]); if (A.play && !A.host) list.push([A.me, me.x, doneAt ? 2 : me.back ? 3 : still < 60 ? 1 : 0]);
      const people = list.map(([no, x, s]) => ({ y: lane(no), run() {
        const y = lane(no), mine = no === A.me && !A.host, cell = s === 1 ? 8 + Math.floor(t / 95 + no) % 6 : s === 2 ? 6 + Math.floor(t / 170 + no) % 2 : s === 3 ? 29 : 0;
        K.person(c, A.look(no), x, y, cell, .95); K.text(c, mine ? '나' : A.name(no), x, y - 48, mine ? 11 : 8.6, mine ? C.mint : C.ivory, 'center'); K.says(c, A, no, x, y - 59);
      } }));
      people.push({ y: RY, run() {
        K.put(c, 'tree', 0, RX + 46, RY + 4, 288, 744, .36);
        const i = ph === 'chant' ? turn.end - T < 170 ? 2 : Math.floor(n * 2) % 2 : ph === 'look' ? after < 150 ? 3 : t - pointAt < 700 ? 6 : 4 : after < (turn?.look || 0) + 200 && turn ? 2 : 0; K.rag(c, i, RX, RY, .43);
      } });
      people.sort((a, b) => a.y - b.y).forEach(o => o.run());
      // 외치는 말. 외친 글자만 밝다
      const w = 372, x0 = 320 - w / 2; K.plate(c, x0, 32, w, 40, 'rgba(12,16,36,.84)', 20); let x = x0 + 34;
      CHANT.forEach((s, i) => { if (GAPS.includes(i)) x += 12; K.text(c, s, x, 60, 21, i < Math.floor(n + .02) ? ph === 'look' ? C.red : C.amber : '#59658f', 'center', .22); x += 31; });
      const [word, color] = ph === 'look' ? ['라그가 보고 있어요. 멈추세요!', C.red] : ['지금 가세요', C.mint];
      K.text(c, A.host ? ph === 'look' ? '움직인 추랑이는 처음 자리로 돌아가요' : ph === 'wait' ? '빠르기를 골라 외치세요' : '' : word, 320, 91, 13, A.host ? C.ivory : color, 'center');
      K.strip(c, A, '무궁화 꽃이 피었습니다', TOTAL - T, TOTAL); K.text(c, '도착 ' + done.size + ' / ' + A.players().length + '명', 144, 16, 10, C.amber, 'left', .2);
      if (A.host) { PACES.forEach((s, i) => A.ui.button('pace' + i, i + 1 + '  ' + s, 140 + i * 78, 328, 74, 25, () => choose(i), { size: 10.4, on: (wish >= 0 ? wish : pace) === i })); A.ui.button('hurry', 'Space  갑자기 빨라지기', 378, 328, 130, 25, hurry, { size: 10, off: ph !== 'chant' || !!turn.q }); }
    },
    hear(no, [k, t, x, s]) {
      if (k === 'p' && [t, x, s].every(Number.isInteger) && s >= 0 && s < 4) track(no).way.push(t, clamp(x, 40, TO), 0, s, A.t());
      if (k === 'f' && Number.isInteger(t) && !done.has(no)) { done.set(no, clamp(t, 5000, A.t() + 500)); A.loud('flag', .8); A.dirty(); }
      if (k === 'c' && turn && caught.get(no) !== t) { caught.set(no, t); pointAt = now(); const p = others.get(no)?.way.last; if (p) A.spark.word(p.x, lane(no) - 56, '들켰어요', C.red, 14); A.sfx('caught', .8); A.say({ c: no }); }
    },
    left(no) { others.delete(no); done.delete(no); }, state: () => ({ t: pack(), f: [...done] }), ...(A.host ? {} : { state(d) { set(d.t); done.clear(); for (const [no, t] of d.f || []) done.set(no, t); } }),
    fast(d) {
      if (d.t) set(d.t); for (const [no, t, x, s] of d.p || []) if (no !== A.me || !A.play) track(no).way.push(t, x, 0, s, A.t());
      if (d.c) { pointAt = now(); if (d.c !== A.me) { const p = others.get(d.c)?.way.last; if (p) A.spark.word(p.x, lane(d.c) - 56, '들켰어요', C.red, 12); } }
    },
    get over() { return A.host && A.t() > 1500 && A.players().every(no => done.has(no)); },
    result() {
      const all = A.players(), ok = all.filter(no => done.has(no)).sort((a, b) => done.get(a) - done.get(b)), far = no => others.get(no)?.way.last?.x || FROM, rest = all.filter(no => !done.has(no)).sort((a, b) => far(b) - far(a));
      const them = [...ok.map(no => [no, K.time(done.get(no))]), ...rest.map(no => [no, Math.round(clamp((far(no) - FROM) / (TO - FROM), 0, .99) * 100) + '%'])], win = all.length > 0 && ok.length * 2 >= all.length, rag = [0, ok.length + '명 도착'];
      return { title: win ? '추랑이들이 이겼어요' : '라그가 이겼어요', list: win ? [...them, rag] : [rag, ...them] };
    },
  };
}
M.GAMES.statue = { art: ['tree', 'rag'], make };
})();
