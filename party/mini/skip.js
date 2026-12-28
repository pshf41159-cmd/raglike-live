/* 단체 줄넘기. 라그가 돌리는 긴 줄을 추랑이들이 다 같이 넘는다. 세 번 걸리면 탈락한다.
   줄이 언제 돌지는 라그 화면이 두 바퀴쯤 앞서 정해서 알린다. 넘었는지는 저마다 제 화면에서 재고, 남은 기회는 라그 화면이 센다.
   남의 화면에서는 다른 추랑이가 모두 제때 뛰는 것으로 보이고, 걸렸다는 소식이 오면 넘어진다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// AIR 떠 있는 시간, LAND 내려온 뒤 다시 뛸 수 있을 때까지(마구 눌러서는 못 넘는다), HIGH 뛰는 높이, OVER 이만큼 떠 있으면 넘은 것, NEAR 박자에서 봐주는 시간, AHEAD 줄을 앞서 정해 두는 시간
const LIVES = 3, AIR = 310, LAND = 130, HIGH = 33, OVER = 7, NEAR = 30, AHEAD = 1700, FIRST = 2600, FLOOR = 300, RAG = 62, TREE = 566, HAND = 246, COLS = 14;
/* d 한 바퀴의 밀리초, cost 한 바퀴에 드는 힘(음수면 다시 찬다) */
const SPEED = [{ name: '느리게', d: 1240, cost: -11 }, { name: '보통', d: 900, cost: -3 }, { name: '빠르게', d: 620, cost: 9 }], FAKE = { cost: 16, rest: 4600, hold: 430 };
const POSE = [0, 1, 1, 2, 2, 3, 3, 0], FIST = [[173, 110], [192, 135], [183, 190], [152, 140]];

function make(A) {
  const total = M.DATA.GAMES.skip.time(A.o), lives = new Map(), out = new Map(), fell = new Map(), lost = [];
  // turns 줄이 도는 한 바퀴씩 {i, s 시작, h 위에서 멈칫하는 시간, d 도는 시간}
  let turns = [], serial = 0, speed = 0, power = 100, fakeAt = -1e9, fake = false, askAt = 0, judged = 0, rang = 0, stun = -1e9, life = LIVES, dead = 0, count = 0, wish = 0; const jumps = [];
  const plays = () => A.play && !A.host, runs = () => plays() && !dead, low = o => o.s + o.h + o.d / 2, end = o => o.s + o.h + o.d, alive = () => A.players().filter(no => !out.has(no)), high = (at, T) => { const u = (T - at) / AIR; return u > 0 && u < 1 ? 4 * HIGH * u * (1 - u) : 0; };
  const small = o => [o.i, Math.round(o.s), o.h, o.d];

  // ---------- 줄 돌리기(라그 화면) ----------
  function spin(T) {
    while (serial < 9999 && (turns.length ? end(turns[turns.length - 1]) : FIRST - 1240) < Math.min(total, T + AHEAD)) {
      const last = turns[turns.length - 1], s = Math.max(last ? end(last) : FIRST - 620, T > FIRST + 400 ? T - 200 : 0); let v = SPEED[serial < 3 ? 0 : speed]; if (v.cost > 0 && power < v.cost) v = SPEED[speed = 1]; power = clamp(power - v.cost, 0, 100);
      const o = { i: ++serial, s, h: fake ? FAKE.hold : 0, d: Math.round(v.d * (1 - .2 * clamp(s / total, 0, 1))) }; fake = false; turns.push(o); A.say({ n: [small(o)] });
    }
  }
  const canFake = () => serial > 3 && !fake && power >= FAKE.cost && now() - fakeAt > FAKE.rest;
  function trick() { if (!canFake()) { A.sfx('wrong', .4); return; } fake = true; fakeAt = now(); power -= FAKE.cost; A.sfx('move'); }
  function pick(n) { if (speed === n) return; speed = n; A.sfx('move', .8); }

  // ---------- 뛰기(제 화면에서만) ----------
  function jump() { const T = A.t(); if (!runs() || T < stun) return; const last = jumps[jumps.length - 1]; if (last !== undefined && T < last + AIR + LAND) { if (T > last + AIR - 20) wish = last + AIR + LAND; return; } leap(T); }
  function leap(T) { wish = 0; jumps.push(T); if (jumps.length > 4) jumps.shift(); A.sfx('hop', .6); }
  function judge(T) {
    for (const o of turns) {
      const b = low(o); if (o.i <= judged || T < b + NEAR) continue; judged = o.i; if (T > b + 900 || b < stun + 260) continue;
      if (jumps.some(j => [b - NEAR, b, b + NEAR].some(at => high(j, at) >= OVER))) { count++; continue; }
      life--; stun = T + 620; wish = 0; fell.set(A.me, T); lost.push([o.i, life, Math.round(T)]); A.sfx('stumble', .9); A.spark.word(320, 150, life > 0 ? '걸렸어요! 남은 기회 ' + life : '탈락했어요', C.red, 18); if (life < 1) { dead = T; return; }
    }
  }
  // ---------- 그리기 ----------
  const nowTurn = T => { for (let i = turns.length - 1; i >= 0; i--) if (T >= turns[i].s) return turns[i]; return null; };
  function rope(c, f, pose) {
    const pic = K.image('swing'); if (!K.ready(pic)) return; const [gx, gy] = FIST[pose], x = RAG + (gx - 128) * .5, y = FLOOR + 2 - (244 - gy) * .5, ky = pose === 2 ? .214 : .293;
    c.save(); c.transform((TREE - 9 - x) / 864, (HAND - y) / 864, 0, ky, x, y); c.drawImage(pic, f % 2 * 960, Math.floor(f / 2) * 420, 960, 420, -48, -210, 960, 420); c.restore();
  }
  function draw(c, T) {
    const t = now(), o = nowTurn(T), u = o ? clamp((T - o.s - o.h) / o.d, 0, .999) : 0, f = Math.round(u * 8) % 8, pose = POSE[f], front = u < .5; K.back(c, 'bg_yard'); K.put(c, 'tree', 0, TREE, FLOOR + 6, 288, 744, .36);
    const gone = A.players().filter(no => out.has(no)); gone.forEach((no, i) => { const step = Math.min(34, 380 / gone.length); K.person(c, A.look(no), 320 + (i - (gone.length - 1) / 2) * step, 176, 14 + Math.floor(t / 650 + i) % 2, .62); });
    if (!front && o) rope(c, f, pose); K.rag(c, pose, RAG, FLOOR + 2, .5, { sheet: 'rag3' }); K.text(c, '라그', RAG, FLOOR - 122, 9.6, C.ivory, 'center');
    const list = alive(), rows = Math.ceil(list.length / COLS), near = turns.reduce((a, q) => (Math.abs(low(q) - T) < Math.abs(a - T) ? low(q) : a), 1e9), k = rows > 1 ? .84 : .98;
    for (let row = rows - 1; row >= 0; row--) {
      const line = list.slice(row * COLS, row * COLS + COLS), step = Math.min(40, 310 / Math.max(1, line.length)); line.forEach((no, i) => {
        const me = no === A.me && plays(), x = 322 + (i - (line.length - 1) / 2) * step + (row % 2 ? step / 2 : 0), base = FLOOR + 6 - row * 11, hit = T - (fell.get(no) ?? -1e9), h = me ? Math.max(0, ...jumps.map(j => high(j, T))) : high(near - AIR / 2 + (no * 37 % 50 - 25), T), n = me ? life : lives.get(no) ?? LIVES;
        const cell = hit < 620 ? (hit < 240 ? 29 : 31) : h > 3 ? 17 : Math.floor(t / 260 + no) % 4; K.person(c, A.look(no), x, base - (hit < 620 ? 0 : h), cell, k, { dir: -1, alpha: me || !runs() ? 1 : .8 });
        K.text(c, me ? '나' : A.name(no), x, base - 54 * k, me ? 10.4 : 8.2, me ? C.mint : C.ivory, 'center'); for (let j = 0; j < n; j++) K.plate(c, x - n * 4 + j * 8 + .5, base - 50 * k, 7, 3.6, me ? '#8fe3c4' : '#d6dcec', 1.8); K.says(c, A, no, x, base - 62 * k);
      });
    }
    if (front && o) rope(c, f, pose);
    K.strip(c, A, '단체 줄넘기', total - T, total); K.text(c, '남은 추랑이 ' + list.length + ' / ' + A.players().length, 92, 16, 10.4, C.amber, 'left', .2);
    if (T < FIRST - 600) { K.plate(c, 210, 96, 220, 34, 'rgba(12,16,36,.9)', 17); K.text(c, '곧 줄을 돌려요', 320, 118, 15, C.amber, 'center', .22); }
    if (A.host) tools(c); else if (runs()) { K.plate(c, 232, 326, 176, 26, 'rgba(12,16,36,.86)', 13); K.text(c, count + '번 넘었어요', 320, 343.6, 12.4, C.mint, 'center', .2); }
  }
  function tools(c) {
    K.plate(c, 112, 318, 416, 38, 'rgba(12,16,36,.86)', 10); SPEED.forEach((s, i) => { A.ui.button('spd' + i, i + 1 + ' ' + s.name, 118 + i * 76, 323, 73, 28, () => pick(i), { size: 10.4, on: speed === i, off: s.cost > power }); });
    A.ui.button('fake', fake ? '멈칫 준비' : 'F 멈칫', 350, 323, 74, 28, trick, { size: 10.4, off: !canFake() && !fake, on: fake }); K.text(c, '힘', 432, 341, 10, C.soft, 'left', .2); K.plate(c, 446, 332, 74, 10, '#33406b', 5); if (power > 4) K.plate(c, 446, 332, Math.max(10, 74 * power / 100), 10, power < 25 ? '#ff8d78' : '#8fe3c4', 5);
  }
  return {
    free: no => (A.host ? out.has(no) : !!dead && no === A.me && A.t() > dead + 1000), draw,
    start() { if (A.host) for (const no of A.players()) lives.set(no, LIVES); },
    tick(T) {
      if (A.host) spin(T); const o = nowTurn(T); if (o && o.i > rang && T > low(o) - 130) { rang = o.i; if (T < low(o) + 300) A.sfx('swing', clamp(1.15 - o.d / 1600, .35, .9)); }
      if (runs()) { if (wish && T >= wish) leap(wish); judge(T); } while (turns.length && end(turns[0]) < T - 1500) turns.shift();
      if (plays() && lost.length) A.send('h', ...lost.splice(0, 2)); if (plays() && dead && !out.has(A.me) && now() - askAt > 900) { askAt = now(); A.send('h', [judged, 0, Math.round(dead)]); }
    },
    down() { jump(); },
    key(code, on, again) {
      if (A.host) { const n = /^(?:Digit|Numpad)([1-3])$/.exec(code); if (n) { if (on && !again) pick(n[1] - 1); return true; } if (code === 'KeyF') { if (on && !again) trick(); return true; } return false; }
      if (!['Space', 'ArrowUp', 'KeyW', 'KeyZ'].includes(code)) return false; if (on && !again) jump(); return true;
    },
    hear(no, [k, ...a]) {
      if (k !== 'h') return; const T = A.t();
      for (const o of a.slice(0, 3)) { if (!Array.isArray(o) || !o.every(Number.isInteger) || out.has(no) || !A.players().includes(no)) continue; const was = lives.get(no) ?? LIVES, n = clamp(o[1], 0, was); if (n >= was) continue; lives.set(no, n); fell.set(no, T); A.sfx('caught', .5); if (!n) { out.set(no, clamp(o[2], 0, T)); A.loud('wrong', .7); } A.dirty(); }
    },
    left(no) { lives.delete(no); out.delete(no); fell.delete(no); }, state: () => ({ n: turns.map(small), l: [...lives], o: [...out] }),
    ...(A.host ? {} : { state(d) {
      take(d.n); const old = new Map(lives); lives.clear(); for (const [no, n] of d.l || []) { lives.set(no, n); if (n < (old.get(no) ?? LIVES) && no !== A.me) fell.set(no, A.t()); } out.clear(); for (const [no, t] of d.o || []) out.set(no, t);
    }, fast(d) { take(d.n); } }),
    get over() { const all = A.players(); return A.host && A.t() > 1500 && all.every(no => out.has(no)) && (!all.length || A.t() > Math.max(...all.map(no => out.get(no))) + 1700); },
    result() {
      const all = A.players(), key = no => (out.has(no) ? out.get(no) : 1e7 + (lives.get(no) || 0)), rows = all.slice().sort((a, b) => key(b) - key(a)), ok = rows.filter(no => !out.has(no));
      const them = rows.map(no => [no, out.has(no) ? Math.round(out.get(no) / 1000) + '초 버팀' : '끝까지 넘음']), rag = [0, all.length - ok.length + '명 탈락시킴']; return { title: ok.length ? '추랑이 ' + ok.length + '명이 끝까지 넘었어요' : '라그가 모두 탈락시켰어요', list: ok.length ? [...them.slice(0, ok.length), rag, ...them.slice(ok.length)] : [rag, ...them] };
    },
  };
  function take(list) { for (const [i, s, h, d] of list || []) if ([i, s, h, d].every(Number.isFinite) && !turns.some(o => o.i === i)) { turns.push({ i, s, h, d }); turns.sort((a, b) => a.i - b.i); } }
}
M.GAMES.skip = { art: ['swing', 'rag3', 'tree'], make };
})();
