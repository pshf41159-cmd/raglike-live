/* 윷놀이. 라그와 추랑이들이 편을 갈라 겨룬다. 추랑이는 차례로 한 명씩 윷을 던지고, 어느 말을 옮길지는 모두가 투표로 정한다.
   윷이 어떻게 떨어졌는지, 말의 자리, 표 세기는 라그 화면이 정한다. 시청자 화면은 던지기와 고른 것만 보낸다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const X = 12, Y = 27, SIZE = 329, L = X + 38, R = X + SIZE - 38, UP = Y + 36, LOW = Y + SIZE - 42, OFF = -1, OUT = 99, STEP = 210, SWAY = 760;
const NAME = { '-1': '빽도', 1: '도', 2: '개', 3: '걸', 4: '윷', 5: '모' };
/* 자리 번호: 0 참먹이(출발이자 도착), 1~19 바깥을 도는 길, 5 10 15는 모서리, 20~24 오른쪽 위에서 왼쪽 아래로 가는 지름길, 25~28 왼쪽 위에서 참먹이로 가는 지름길, 22는 한가운데 */
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], HOME = [R, LOW], NE = [R, UP], NW = [L, UP], SW = [L, LOW], MID = [(L + R) / 2, (UP + LOW) / 2], SPOT = [];
for (let i = 0; i < 5; i++) { SPOT[i] = mix(HOME, NE, i / 5); SPOT[5 + i] = mix(NE, NW, i / 5); SPOT[10 + i] = mix(NW, SW, i / 5); SPOT[15 + i] = mix(SW, HOME, i / 5); }
for (const i of [1, 2]) { SPOT[19 + i] = mix(NE, MID, i / 3); SPOT[22 + i] = mix(MID, SW, i / 3); SPOT[24 + i] = mix(NW, MID, i / 3); SPOT[26 + i] = mix(MID, HOME, i / 3); }
SPOT[22] = MID;
const where = s => (s === OUT ? [R, LOW + 30] : SPOT[s < 0 ? 0 : s]);
// 한 칸 앞. first는 멈춰 있다가 떼는 첫걸음인가(모서리와 한가운데에 멈췄을 때만 지름길로 든다), before는 바로 앞에 지난 자리
function step(s, first, before) {
  if (s === OFF) return 1; if (s === 0) return OUT;
  if (first) { if (s === 5) return 20; if (s === 10) return 25; if (s === 22) return 27; }
  return s === 19 || s === 28 ? 0 : s === 21 || s === 26 ? 22 : s === 22 ? (before === 21 ? 23 : 27) : s === 24 ? 15 : s + 1;
}
const last = p => (p.length ? p[p.length - 1] : OFF);
// 지나온 길이 p인 말이 v칸 가면 밟는 자리들. 갈 수 없으면 빈 줄
function route(p, v) {
  let s = last(p), before = p[p.length - 2]; const out = [];
  if (s === OUT) return out;
  if (v < 0) return p.length > 1 ? [before] : s > 0 ? [0] : out;
  for (let i = 0; i < v; i++) { const next = step(s, !i, before); out.push(next); if (next === OUT) break; before = s; s = next; }
  return out;
}

function make(A) {
  const n = A.o.n, path = [0, 1].map(() => Array.from({ length: n }, () => [])); let spot = [0, 1].map(() => Array(n).fill(OFF));
  // ph: throw 던질 차례, roll 윷이 구르는 중, move 옮길 말 고르기, walk 말이 가는 중, pass 차례 넘기기, end 끝. team 0 라그 1 추랑이, who 던질 사람
  let ph = '', team = A.o.first === 'them' ? 1 : 0, who = 0, until = 0, rolls = [], throws = 0, roll = null, moved = null, cand = [], turnNo = 0, votes = new Map(), note = '', noteAt = -1e9, won = -1, wonAt = 0;
  let serial = 0, order = [], mine = -1, empty = 0, gone = false, sent = 0, phAt = 0, told = '', tellAt = 0, hover = -1, over = -1;
  const say = s => { note = s; noteAt = A.t(); }, count = () => { const m = new Map(); for (const i of votes.values()) m.set(i, (m.get(i) || 0) + 1); return m; };
  const canThrow = () => ph === 'throw' && !sent && (A.host ? !team : A.play && team === 1 && who === A.me), canPick = () => ph === 'move' && cand.length > 1 && (A.host ? !team : A.play && team === 1);
  const enter = (to, T, wait) => { ph = to; phAt = T; until = T + wait; sent = 0; };

  // ---------- 차례(라그 화면) ----------
  function next() { const list = A.players(); order = order.filter(no => list.includes(no)); if (!order.length) order = list.slice().sort(() => Math.random() - .5); return order.shift() || 0; }
  function toThrow(T) { enter('throw', T, team ? 9500 : 15000); }
  function turn(t, T) { team = t; rolls = []; throws = 1; who = t ? next() : 0; toThrow(T); }
  function toss(T, power) {
    const luck = Math.random() < clamp(power, 0, 100) / 100 * .2, s = luck ? Array(4).fill(Math.random() < .65 ? 1 : 0) : [0, 0, 0, 0].map(() => (Math.random() < .55 ? 1 : 0)), up = s.reduce((a, b) => a + b, 0);
    throws--; roll = { n: ++serial, s, v: !up ? 5 : up === 1 && s[0] ? -1 : up, at: T, rang: 0 }; enter('roll', T, 1800); A.sfx('yut_throw');
  }
  function landed(T) { rolls.push(roll.v); if (roll.v > 3) { throws++; say(NAME[roll.v] + '! 한 번 더 던져요'); } if (throws > 0) toThrow(T); else toMove(T); }
  // 옮길 수 있는 말들 [윷, 말 번호, 닿을 자리]. 같은 자리에 업힌 말은 하나로 센다
  function choices() {
    const out = [], seen = new Set();
    for (const v of new Set(rolls)) path[team].forEach((p, i) => { const s = last(p), key = v + '|' + s; if (s === OUT || seen.has(key)) return; seen.add(key); const way = route(p, v); if (way.length) out.push([v, i, last(way)]); });
    return out;
  }
  function toMove(T) {
    cand = choices(); votes.clear(); mine = -1; turnNo = ++serial;
    if (!cand.length) { const stuck = rolls.length > 0; if (stuck) say('옮길 말이 없어요'); rolls = []; enter('pass', T, stuck ? 1500 : 500); return; }
    enter('move', T, cand.length === 1 ? 800 : team ? 11000 : 25000);
  }
  function go(i, T) {
    const [v, m] = cand[i], s = last(path[team][m]), way = route(path[team][m], v), ids = s === OFF ? [m] : path[team].map((_, k) => k).filter(k => last(path[team][k]) === s);
    rolls.splice(rolls.indexOf(v), 1); moved = { n: ++serial, team, ids, from: s, way, v, at: T, steps: 0 }; enter('walk', T, way.length * STEP + 420);
  }
  function arrive(T) {
    const { ids, way, v } = moved, was = path[team][ids[0]], p = v < 0 ? (was.length > 1 ? was.slice(0, -1) : [0]) : [...was, ...way], s = last(p), foe = 1 - team; let hit = 0;
    for (const k of ids) { path[team][k] = p.slice(); spot[team][k] = s; }
    if (s !== OUT) path[foe].forEach((q, k) => { if (last(q) === s) { path[foe][k] = []; spot[foe][k] = OFF; hit++; } });
    if (hit) { throws++; say('잡았어요! 한 번 더 던져요'); A.loud('beat'); } else if (s === OUT) { say(ids.length > 1 ? '말 ' + ids.length + '개가 도착했어요' : '말이 도착했어요'); A.loud('correct'); } else if (path[team].filter(q => last(q) === s).length > ids.length) say('업었어요! 같이 움직여요');
    if (spot[team].every(q => q === OUT)) { won = team; wonAt = T; enter('end', T, 0); A.loud('win', .8); return; }
    if (throws > 0) toThrow(T); else toMove(T);
  }
  // 표가 가장 많은 말을 옮긴다. 표가 같으면 그중 하나를 뽑는다
  function close(T) { const m = count(), best = Math.max(0, ...m.values()), list = best ? [...m].filter(([, k]) => k === best).map(([i]) => i) : cand.map((_, i) => i); if (best && list.length > 1) say('표가 같아서 하나를 뽑았어요'); go(list[Math.floor(Math.random() * list.length)], T); }

  // ---------- 하는 사람이 누른 것 ----------
  const power = T => { const k = (T - phAt) / SWAY % 2, v = k < 1 ? k : 2 - k; return Math.round((1 - Math.abs(v - .5) * 2) * 100); };
  function press() { if (!canThrow()) return; const T = A.t(), p = power(T); if (A.host) toss(T, p); else { sent = 1; A.send('t', p); A.sfx('yut_throw'); } }
  function choose(i) { if (!canPick() || !cand[i]) return; if (A.host) { go(i, A.t()); A.sfx('move'); return; } mine = i; A.send('v', turnNo, i); A.sfx('move', .9); }
  return {
    free: () => false, start() { if (A.host) turn(team, A.t()); },
    tick(T) {
      if (!A.host || !ph || won >= 0) return;
      if (!A.players().length) { empty ||= T; if (T - empty > 2500) gone = true; return; } empty = 0;
      if (ph === 'move' && team && cand.length > 1 && votes.size && votes.size >= A.players().length) until = Math.min(until, T + 800);
      if (T > until) { if (ph === 'throw') toss(T, 35); else if (ph === 'roll') landed(T); else if (ph === 'move') close(T); else if (ph === 'walk') arrive(T); else if (ph === 'pass') turn(1 - team, T); }
      if (ph === 'move' && team && now() - tellAt > Math.max(330, A.gap() * 1.5)) { const v = [...count()], s = turnNo + JSON.stringify(v); if (s !== told) { told = s; tellAt = now(); A.say({ v, k: turnNo }); } }
    },
    down(x, y) { if (!canPick()) return; const i = near(x, y); if (i >= 0) choose(i); },
    key(code, on, again) { if (code !== 'Space') return false; if (on && !again) press(); return true; },
    hear(no, [k, a, b]) {
      if (k === 't' && ph === 'throw' && team === 1 && no === who && Number.isFinite(a)) toss(A.t(), a);
      if (k === 'v' && ph === 'move' && team === 1 && a === turnNo && cand[b] && cand.length > 1) votes.set(no, b);
    },
    left(no) { votes.delete(no); if (no === who && ph === 'throw' && team === 1) who = next(); },
    state: () => ({ p: ph, t: team, w: who, u: Math.round(until), l: rolls.slice(), r: roll ? [roll.n, roll.v, ...roll.s] : 0, c: ph === 'move' ? cand : [], k: turnNo, x: spot, m: ph === 'walk' ? [moved.n, moved.team, moved.ids, moved.from, moved.way] : 0, z: A.t() - noteAt < 2800 ? note : '', n: won }),
    ...(A.host ? {} : { state(d) {
      const T = A.t(); if (d.p !== ph || d.w !== who) { phAt = T; sent = 0; } if (d.k !== turnNo) { mine = -1; votes.clear(); }
      if (d.p === 'throw' && d.w === A.me && A.play && (ph !== 'throw' || who !== d.w)) A.sfx('turn', .8);
      if (d.r && d.r[0] !== roll?.n) { const own = d.w === A.me; roll = { n: d.r[0], v: d.r[1], s: d.r.slice(2), at: T, rang: 0 }; if (!own) A.sfx('yut_throw'); }
      if (d.m && d.m[0] !== moved?.n) moved = { n: d.m[0], team: d.m[1], ids: d.m[2], from: d.m[3], way: d.m[4], at: T, steps: 0 };
      if (d.n >= 0 && won < 0) wonAt = T; if (d.z !== note) { note = d.z || ''; noteAt = T; }
      ph = d.p; team = d.t; who = d.w; until = d.u; rolls = d.l || []; cand = d.c || []; turnNo = d.k; if (Array.isArray(d.x) && d.x.length === 2) spot = d.x; won = d.n;
    } }),
    fast(d) { if (d.k !== turnNo || !Array.isArray(d.v)) return; votes = new Map(); let k = 0; for (const [i, v] of d.v) for (let j = 0; j < v && j < 99; j++) votes.set('v' + k++, i); },
    draw(c, T) {
      K.back(c, 'bg_board'); K.cell(c, 'mat', 0, X, Y, SIZE, SIZE); board(c); targets(c); men(c, T);
      K.strip(c, A, '윷놀이', undefined, 0, { mid: '라그 대 추랑이들' }); K.panel(c, 352, 27, 280, 329);
      sides(c); stage(c, T); below(c, T);
    },
    get over() { return A.host && (gone || won >= 0 && A.t() - wonAt > 2800); },
    result() {
      const all = A.players(), them = all.map(no => [no, won === 1 ? '이김' : '짐', won === 1 ? 3 : 1]), rag = [0, won === 1 ? '짐' : '이김', won === 1 ? 1 : 3];
      return { title: won === 1 ? '추랑이들이 이겼어요' : '라그가 이겼어요', list: won === 1 ? [...them, rag] : [rag, ...them] };
    },
  };

  // ---------- 그리기 ----------
  function near(x, y) { let best = -1, gap = 17; cand.forEach(([, , s], i) => { const [a, b] = where(s), d = Math.hypot(a - x, b - y); if (d < gap) { gap = d; best = i; } }); return best; }
  function board(c) {
    c.strokeStyle = 'rgba(74,43,20,.72)'; c.lineWidth = 2; c.beginPath(); c.rect(L, UP, R - L, LOW - UP); c.moveTo(R, UP); c.lineTo(L, LOW); c.moveTo(L, UP); c.lineTo(R, LOW); c.stroke();
    SPOT.forEach(([x, y], i) => { const big = i % 5 === 0 && i < 16 || i === 22, s = big ? 41 : 35; K.cell(c, 'spots', big ? 1 : 0, x - s / 2, y - s / 2, s, s); });
    K.text(c, '출발', R, LOW + 4, 9, '#5a351a', 'center', 0);
  }
  function targets(c) {
    hover = -1; if (ph !== 'move' || cand.length < 2) return;
    const can = canPick(), m = count(), top = Math.max(0, ...m.values()); if (can) { hover = near(A.P.x, A.P.y); if (hover >= 0) A.ui.cursor = 'pointer'; }
    cand.forEach(([v, , s], i) => {
      const [x, y] = where(s), on = i === hover || i === over || i === mine, k = m.get(i) || 0; c.fillStyle = on ? 'rgba(164,218,203,.95)' : can ? 'rgba(164,218,203,.6)' : 'rgba(164,218,203,.32)'; c.beginPath(); c.arc(x, y, on ? 14 : 12.5, 0, 7); c.fill();
      K.text(c, NAME[v], x, y + 4, v < 0 ? 8.6 : 11, C.ink, 'center', 0); if (s === OUT) K.text(c, '도착', x - 18, y + 4, 9.4, '#5a351a', 'right', 0); if (k) K.text(c, k + '표', x, y - 14, 9.4, k === top ? C.amber : C.ivory, 'center', .36);
    });
  }
  // 말 하나. 추랑이 편은 추랑이, 라그 편은 작은 라그다. 같은 자리에 업힌 말은 겹쳐 세운다
  function man(c, t, x, y, k = 1, alpha = 1, hop = 0) {
    c.save(); c.globalAlpha *= alpha; c.fillStyle = t ? '#2f9e57' : '#d9892f'; c.beginPath(); c.ellipse(x, y + 5, 11 * k, 4.6 * k, 0, 0, 7); c.fill(); c.restore();
    if (t) K.person(c, K.PLAIN, x, y + 6 - hop, hop ? 17 : 0, .7 * k, { alpha }); else K.rag(c, 4, x, y + 6 - hop, .17 * k, { alpha });
  }
  function men(c, T) {
    const list = [], run = ph === 'walk' ? moved : null;
    for (const t of [0, 1]) { const heap = new Map(); spot[t].forEach((s, i) => { if (s === OFF || s === OUT || run && run.team === t && run.ids.includes(i)) return; const o = heap.get(s); if (o) o[0]++; else heap.set(s, [1, i]); }); for (const [s, [k, first]] of heap) { const [x, y] = where(s); if (ph === 'move' && t === team) list.push({ y: y + .2, run: () => K.text(c, first + 1 + '번', x, y + 17, 9, C.ivory, 'center', .4) }); for (let i = k - 1; i >= 0; i--) list.push({ y: y - i * .1, run: () => man(c, t, x + i * 6, y - i * 4) }); if (k > 1) list.push({ y: y + .1, run: () => K.text(c, '×' + k, x + 17, y - 14, 10, C.amber, 'center', .36) }); } }
    if (run) {
      const all = [run.from, ...run.way], u = clamp((T - run.at) / STEP, 0, run.way.length), i = Math.min(run.way.length - 1, Math.floor(u)), k = u - i, [ax, ay] = where(all[i]), [bx, by] = where(all[i + 1]), out = all[i + 1] === OUT ? 1 - k : 1;
      if (Math.floor(u) > run.steps) { run.steps = Math.floor(u); A.sfx('piece', .9); }
      const e = k * k * (3 - 2 * k), x = ax + (bx - ax) * e, y = ay + (by - ay) * e, hop = Math.sin(Math.min(1, k) * Math.PI) * 11; for (let j = run.ids.length - 1; j >= 0; j--) list.push({ y: y + 1 - j * .1, run: () => man(c, run.team, x + j * 6, y - j * 4, 1.12, clamp(out * 1.6, 0, 1), hop) });
    }
    list.sort((a, b) => a.y - b.y).forEach(o => o.run());
  }
  function sides(c) {
    const crew = A.players(), rows = [['추랑이들', 1], ['라그', 0]];
    rows.forEach(([name, t], i) => {
      const y = 36 + i * 38, on = team === t && won < 0, out = spot[t].filter(s => s === OUT).length, wait = spot[t].filter(s => s === OFF).length; K.plate(c, 366, y, 252, 34, on ? 'rgba(164,218,203,.24)' : 'rgba(12,16,36,.5)', 8);
      if (t) crew.slice(0, 4).forEach((no, k) => K.person(c, A.look(no), 384 + k * 12, y + 31, on && no === who ? 4 + Math.floor(now() / 200) % 2 : 0, .62)); else K.ragFace(c, 386, y + 17, 32);
      K.text(c, name, t ? 436 : 408, y + 22, 12.4, on ? C.mint : C.ivory, 'left', .2); K.text(c, '도착 ' + out + ' / ' + n, 610, y + 22, 11, C.amber, 'right', .2); for (let k = 0; k < wait; k++) man(c, t, 540 - k * 17, y + 24, .78);
    });
  }
  // 윷을 던지는 자리
  function stage(c, T) {
    K.plate(c, 366, 116, 252, 100, 'rgba(12,16,36,.55)', 8);
    if (ph === 'throw') {
      const left = Math.max(0, Math.ceil((until - T) / 1000));
      if (canThrow()) {
        const k = (T - phAt) / SWAY % 2, v = k < 1 ? k : 2 - k, x = 384, w = 216; K.text(c, '바늘이 가운데에 올 때 던지면 윷과 모가 잘 나와요', 492, 134, 9.2, C.ivory, 'center', .2);
        K.plate(c, x, 143, w, 13, '#2a3560', 6.5); K.plate(c, x + w * .3, 143, w * .4, 13, '#3f6f7a', 3); K.plate(c, x + w * .43, 143, w * .14, 13, '#8fe3c4', 3); K.plate(c, x + v * w - 2.5, 139, 5, 21, '#f7f0de', 2.5);
        A.ui.main('toss', '윷 던지기', 416, 168, 152, 36, press, { size: 15 }); K.text(c, 'Space · ' + left + '초', 612, 209, 8.8, C.dim, 'right', .2);
      } else { if (team) { K.person(c, A.look(who), 492, 176, sent ? 6 + Math.floor(now() / 150) % 2 : Math.floor(now() / 260) % 4, 1.1); K.text(c, who === A.me && A.play ? '던졌어요' : A.name(who) + ' 님이 던질 차례예요', 492, 199, 12, C.mint, 'center', .2); } else { K.put(c, 'rag2', 13, 492, 186, 128, 244, .28); K.text(c, '라그가 던질 차례예요', 492, 203, 12, C.mint, 'center', .2); } K.text(c, left + '초', 610, 132, 10, C.soft, 'right', .2); }
    } else if (roll) {
      const u = T - roll.at, big = ph === 'roll'; roll.s.forEach((up, i) => {
        const y = 131 + i * 23.5, kind = up ? (i ? 0 : 2) : 1, S = 86; if (u < 760 && big) { const p = u / 760, e = 1 - (1 - p) * (1 - p); K.cell(c, 'yut', (i * 2 + Math.floor(u / 52)) % 6, 492 + (i - 1.5) * 34 * (1 - e) + (436 - 492) * e - S / 2, y * e + 214 * (1 - e) - Math.sin(p * Math.PI) * 104 - S / 2, S, S); return; }
        K.cell(c, 'yut', 6 + kind + (u < 900 && big ? 3 : 0), 436 - S / 2 + (i % 2 ? 7 : -5), y - S / 2, S, S);
      });
      if (big && u > 740 && !roll.rang) { roll.rang = 1; A.sfx('yut_land'); }
      if (!big || u > 860) { const k = big ? clamp((u - 860) / 140, 0, 1) : 1; K.text(c, NAME[roll.v], 556, 172, (roll.v < 0 ? 30 : 40) * (1.5 - .5 * k), C.amber, 'center', .24); K.text(c, roll.v < 0 ? '뒤로 한 칸' : roll.v + '칸', 556, 196, 11.4, C.ivory, 'center', .2); }
    }
    if (won < 0 && T - noteAt < 2600 && note) { K.plate(c, 376, 100, 232, 22, 'rgba(12,16,36,.94)', 11); K.text(c, note, 492, 115, 11.4, C.amber, 'center', .2); }
  }
  // 아래: 옮길 말 고르기
  function below(c, T) {
    if (won >= 0) { K.text(c, won ? '추랑이들이 이겼어요!' : '라그가 이겼어요!', 492, 284, 20, C.amber, 'center', .25); return; }
    if (rolls.length) K.text(c, '남은 윷: ' + rolls.map(v => NAME[v]).join(', '), 368, 233, 10, C.soft, 'left', .2);
    if (ph !== 'move' || cand.length < 2) { K.block(c, '말 ' + n + '개가 먼저 한 바퀴를 돌아 나오면 이겨요. 모서리나 한가운데에 멈추면 지름길로 가요.', 492, 284, 10, 232, { color: C.dim, align: 'center' }); return; }
    const can = canPick(), m = count(), top = Math.max(0, ...m.values()), left = Math.max(0, Math.ceil((until - T) / 1000)), cols = cand.length > 8 ? 3 : 2, w = 256 / cols, h = Math.min(27, 88 / Math.ceil(cand.length / cols));
    K.text(c, can ? (A.host ? '어느 말을 옮길까요?' : '옮길 말에 투표하세요') : team ? '추랑이들이 고르고 있어요' : '라그가 고르고 있어요', 368, 253, 12.4, can ? C.mint : C.ivory, 'left', .2); K.text(c, left + '초', 616, 253, 11, left < 4 ? C.red : C.soft, 'right', .2);
    over = -1; cand.forEach(([v, i, s], k) => {
      const x = 366 + k % cols * w, y = 262 + Math.floor(k / cols) * h, tally = m.get(k) || 0, label = NAME[v] + ' · ' + (spot[team][i] === OFF ? '새 말' : (i + 1) + '번 말') + (s === OUT ? ' 도착' : '') + (tally ? '  ' + tally + '표' : '');
      if (A.ui.button('cand' + k, label, x, y, w - 4, h - 2, () => choose(k), { size: cols > 2 ? 8 : 9.8, on: k === mine || k === hover, off: !can, color: tally && tally === top ? C.amber : '' })) over = k;
    });
  }
}
M.GAMES.yut = { art: ['mat', 'spots', 'yut', 'rag', 'rag2'], make };
})();
