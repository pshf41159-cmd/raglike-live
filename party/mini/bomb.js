/* 폭탄 돌리기. 둥글게 서서, 폭탄을 받으면 화살표 넷을 차례로 눌러 옆 사람에게 넘긴다. 터질 때 들고 있던 사람이 탈락하고, 마지막까지 남으면 이긴다.
   폭탄이 누구에게 있는지, 언제 터지는지는 라그 화면이 정한다. 남은 심지는 세 단계로만 보여 준다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// LATE 넘겼다는 소식이 늦게 올 때를 위해 터뜨리기를 미루는 시간, BANG 터진 뒤 다음 판까지
const CX = 320, CY = 206, RX = 238, RY = 82, LEAST = 5, COUNT = 4, FLY = 280, SLIP = 420, LATE = 520, BANG = 3000;
const ARROW = ['←', '→', '↑', '↓'], CODE = { ArrowLeft: 0, KeyA: 0, ArrowRight: 1, KeyD: 1, ArrowUp: 2, KeyW: 2, ArrowDown: 3, KeyS: 3 };
const FRAMES = [40, 95, 245, 360, 470, 590, 720, 860];                              // 터지는 그림이 바뀌는 때. 가장 큰 셋째 장에서 잠깐 멈춘다

function make(A) {
  // ring 둥글게 선 차례(0보다 작으면 빈자리를 채운 추랑이), out {번호: 몇째로 탈락했는가}, bombs [{id, who 든 사람, n 넘어간 횟수, stage 심지, bang 터진 때, from 바로 앞에 든 사람, at 받은 때}]
  let ph = '', r = -1, ring = [], bombs = [], dir = 1, until = 0, done = false, serial = 0, fell = 0, typed = 0, typedFor = '', slip = -1e9, tickAt = 0, turnAt = -1e9;
  const out = new Map(), crowd = K.crowd(.24), here = no => no <= 0 || A.players().includes(no), playing = () => A.play && ring.includes(A.me) && !out.has(A.me);
  const held = () => (playing() && ph === 'hold' ? bombs.find(b => !b.bang && b.who === A.me && !(b.guess > A.t())) : null), key = b => b.id + '|' + b.n;
  const seq = b => { const f = K.rng(A.seed + b.id * 977 + b.n * 7919); return Array.from({ length: COUNT }, () => f.int(4)); };
  // 다음에 받을 사람. 이미 폭탄을 든 사람은 건너뛴다
  function after(no) { const i = ring.indexOf(no), len = ring.length; for (let k = 1; k < len; k++) { const n = ring[((i + dir * k) % len + len) % len]; if (!out.has(n) && here(n) && !bombs.some(b => !b.bang && b.who === n)) return n; } return null; }

  // ---------- 라그 화면이 정하는 것 ----------
  function deal(T) {
    const mix = K.rng(A.seed + r * 31 + 7);
    ring = r < 0 ? mix.mix([0, ...A.players(), ...Array.from({ length: Math.max(0, LEAST - 1 - A.players().length) }, (_, i) => -1 - i)]) : ring.filter(no => !out.has(no) && here(no));
    if (ring.length < 2 || !ring.some(no => no >= 0)) { done = true; return; }
    r++; ph = 'hold'; const n = Math.min(ring.length - 1, Math.ceil(ring.length / 6)), who = ring.slice().sort(() => Math.random() - .5).slice(0, n);
    bombs = who.map(no => ({ id: ++serial, who: no, from: null, n: 0, stage: 0, bang: 0, at: T, born: T, end: T + 9000 + Math.random() * 7500, act: T + 2000 + Math.random() * 1200 })); A.loud('ready', .8);
  }
  function hand(b, T) { const to = after(b.who); b.n++; b.at = T; b.act = T + 1000 + Math.random() * 1500; if (to === null) return; b.from = b.who; b.who = to; A.sfx('toss', .6); A.say({ p: [b.id, b.who, b.n, b.from] }); }
  function burst(b, T) { b.bang = T; out.set(b.who, ++fell); A.loud('boom'); }

  // ---------- 누른 것 ----------
  function press(d) {
    const b = held(), T = A.t(); if (!b || now() < slip || T < b.at + FLY * .6) return;
    if (typedFor !== key(b)) { typedFor = key(b); typed = 0; } if (seq(b)[typed] !== d) { typed = 0; slip = now() + SLIP; A.sfx('stumble', .7); return; }
    typed++; A.sfx('move', .8); if (typed < COUNT) return;
    if (A.host) { hand(b, T); return; }
    A.send('p', b.id, b.n); A.sfx('toss', .8); const to = after(b.who); if (to !== null) { b.from = b.who; b.who = to; } b.n++; b.at = T; b.guess = T + 1500;      // 라그 화면의 대답이 오기 전에 먼저 보여 준다
  }
  function merge([id, who, n, stage, bang, from]) {
    const T = A.t(); let b = bombs.find(o => o.id === id); if (!b) bombs.push(b = { id, who, n, from: null, at: T, stage: 0, bang: 0 });
    if (bang || n >= b.n || !(b.guess > T)) { if (who !== b.who) { b.from = from; b.at = T; A.sfx('toss', .5); } else if (n !== b.n) b.at = T; b.who = who; b.n = n; b.guess = 0; }
    if (stage !== undefined) b.stage = stage; if (bang && !b.bang) b.bang = T; return b;
  }
  return {
    get acts() { return ['turn', 'point', 'sit']; }, free: no => out.has(no), start() { if (A.host) deal(A.t()); },
    tick(T) {
      if (!A.host || done || !ph) return;
      if (ph === 'bang') { if (T > until) deal(T); return; }
      for (const b of bombs) {
        if (b.bang) continue; const k = (T - b.born) / (b.end - b.born), min = b.who > 0 ? 1600 : 1000; b.stage = k > .78 ? 2 : k > .42 ? 1 : 0;
        if (b.who < 0 && T > b.act) hand(b, T); else if (T > b.end + (b.who > 0 ? LATE : 0) && T > b.at + min) burst(b, T);
      }
      if (bombs.every(b => b.bang)) { ph = 'bang'; until = T + BANG; }
    },
    key(code, on, again, touch) { const d = touch && code === 'Space' ? 2 : CODE[code]; if (d === undefined) return false; if (on && !again) press(d); return true; },
    hear(no, [k, id, n]) { const b = bombs.find(o => o.id === id); if (k === 'p' && ph === 'hold' && b && !b.bang && b.who === no && b.n === n) hand(b, A.t()); },
    act(no, id) { const T = A.t(); if (id !== 'turn' || ph !== 'hold' || T - turnAt < 1500) return 'busy'; dir = -dir; turnAt = T; A.loud('turn'); return ''; },
    left(no) { for (const b of bombs) if (b.who === no && !b.bang) hand(b, A.t()); crowd.drop(no); },
    state: () => ({ p: ph, r, g: ring, o: [...out], d: dir, b: bombs.map(b => [b.id, b.who, b.n, b.stage, b.bang ? 1 : 0, b.from]) }),
    ...(A.host ? {} : { state(d) {
      if (d.r !== r) bombs = []; if (d.d !== dir) turnAt = A.t(); ph = d.p; r = d.r; ring = d.g || []; dir = d.d; out.clear(); for (const [no, n] of d.o || []) out.set(no, n); bombs = (d.b || []).map(merge);
    } }),
    fast(d) { if (d.p && bombs.some(b => b.id === d.p[0])) merge([d.p[0], d.p[1], d.p[2], undefined, 0, d.p[3]]); },
    draw(c, T) {
      const t = now(), all = ring.filter(here), live = all.filter(no => !out.has(no)), k = clamp(1.16 - all.length * .014, .7, 1.05), hot = Math.max(0, ...bombs.filter(b => !b.bang).map(b => b.stage)); K.back(c, 'bg_yard');
      if (ph === 'hold' && T - tickAt > [900, 560, 300][hot]) { tickAt = T; A.sfx('tick', .4); }
      const spot = no => { const a = -Math.PI / 2 + ring.indexOf(no) / Math.max(1, ring.length) * Math.PI * 2; return [CX + Math.cos(a) * RX, CY + Math.sin(a) * RY + 22]; }, head = no => { const o = crowd.get(no), [x, y] = o ? [o.x, o.y] : spot(no); return [x, y - (no ? 56 : 82) * k]; };
      for (const no of all) crowd.go(no, ...spot(no), !crowd.get(no)); for (const no of [...crowd.all.keys()]) if (!all.includes(no)) crowd.drop(no); crowd.tick();
      K.text(c, dir > 0 ? '↻' : '↺', CX, CY + 24, T - turnAt < 700 ? 54 : 40, T - turnAt < 700 ? C.amber : 'rgba(247,240,222,.6)', 'center', .2); K.text(c, '넘기는 방향', CX, CY + 42, 9.6, C.soft, 'center', .25);
      const next = new Set(bombs.filter(b => !b.bang).map(b => after(b.who)));
      for (const no of all.slice().sort((a, b) => crowd.get(a).y - crowd.get(b).y)) {
        const o = crowd.get(no), b = bombs.find(q => q.who === no && (q.bang || T > q.at + FLY * .7)), bang = b && b.bang ? T - b.bang : -1, holds = b && !b.bang, fade = bang > BANG - 700 ? clamp((BANG - bang) / 600, 0, 1) : 1;
        const cell = bang >= 0 ? (bang < 700 ? 29 : 30) : holds ? 33 + Math.floor(t / 130) % 2 : o.go ? 8 + Math.floor(t / 85) % 6 : next.has(no) ? 24 + Math.floor(t / 200) % 2 : Math.floor(t / 260 + no * no) % 4;
        K.body(c, A, no, o.x, o.y, { cell, rag: bang >= 0 ? ['rag2', 12] : holds ? ['rag2', 17] : next.has(no) ? ['rag', 7] : ['rag', 4], k, dir: o.x > CX ? -1 : 1, alpha: fade, name: !holds });
        if (bang >= 0 && no) K.put(c, 'soot', Math.floor(t / 160) % 2, o.x, o.y, 80, 138, .5 * k, { alpha: fade, flip: o.x > CX }); K.says(c, A, no, o.x, o.y - 58 * k);
      }
      for (const b of bombs) {
        const [x, y] = head(b.who), u = clamp((T - b.at) / FLY, 0, 1);
        if (b.bang) { const v = T - b.bang, i = FRAMES.findIndex(n => v < n); if (i >= 0) K.put(c, 'boom', i, x, y + 34 * k, 160, 190, .66); continue; }
        const [fx, fy] = b.from === null || b.from === undefined ? [x, -30] : head(b.from), size = .3 * k * (1 + Math.sin(t / [230, 130, 70][b.stage]) * [.03, .06, .1][b.stage]);
        K.put(c, 'bomb', b.stage * 2 + Math.floor(t / 110) % 2, fx + (x - fx) * u, fy + (y - fy) * u - (b.from === null ? 0 : Math.sin(u * Math.PI) * 44), 80, 100, size, { rot: u < 1 ? u * Math.PI * 2 : 0 });
        if (u >= 1 && b.who >= 0) K.text(c, b.who === A.me && A.play ? '나' : A.name(b.who), x, y - 26 * k, b.who === A.me && A.play ? 11 : 9, C.amber, 'center');
      }
      K.strip(c, A, '폭탄 돌리기', undefined, 0, { mid: '남은 사람 ' + live.length + '명' }); panel(c, T);
    },
    get over() { return A.host && done; },
    result() {
      const rank = no => out.get(no) || 1e6, rows = [0, ...A.players()].sort((a, b) => rank(b) - rank(a)), won = rows.filter(no => !out.has(no));
      return { title: won.length ? M.first(A, won[0]) : K.who(A, rows[0]) + ' 가장 오래 버텼어요', list: rows.map(no => [no, out.has(no) ? out.get(no) + '번째로 탈락' : '끝까지 남음']) };
    },
  };
  function panel(c, T) {
    const b = held(); if (!b || T < b.at + FLY * .6) { const gone = A.play && out.has(A.me); if (gone || ph === 'bang') { K.plate(c, 210, 322, 220, 26, 'rgba(12,16,36,.86)', 13); K.text(c, gone ? '탈락했어요' : '폭탄이 터졌어요', 320, 339.5, 12.4, gone ? C.red : C.amber, 'center', .2); } return; }
    const shake = now() < slip ? Math.sin(now() / 17) * 4 : 0, n = typedFor === key(b) ? typed : 0, x0 = 208 + shake; K.plate(c, x0 - 12, 288, 248, 68, 'rgba(12,16,36,.93)', 12); K.text(c, '화살표를 왼쪽부터 차례로 누르세요!', 320 + shake, 303, 11.4, C.amber, 'center', .2);
    seq(b).forEach((d, i) => {
      const x = x0 + i * 57, on = i < n, cur = i === n; K.plate(c, x, 309, 52, 41, on ? '#3d8f74' : cur ? '#a4dacb' : '#2a3667', 8); K.text(c, ARROW[d], x + 26, 338, 25, cur ? C.ink : C.ivory, 'center', cur ? 0 : .15); A.ui.spot('arrow' + i, x, 309, 52, 41, () => { if (i >= n) press(i === n ? d : -1); });
    });
  }
}
M.GAMES.bomb = { art: ['bomb', 'boom', 'soot', 'rag', 'rag2'], make };
})();
