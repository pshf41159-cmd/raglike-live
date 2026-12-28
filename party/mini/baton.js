/* 이어달리기. 두 편으로 나뉘어 한 사람이 한 구간씩 달린다. 내 차례에는 왼쪽과 오른쪽을 번갈아 눌러 달리고, 다른 때에는 눌러서 응원한다. 응원이 많으면 우리 편이 조금 더 빨라진다. 먼저 마지막 구간을 끝낸 편이 이긴다.
   달리는 것은 그 사람의 화면에서 셈하고, 다음 사람에게 넘어가는 것은 라그 화면이 정한다. 달리는 사람의 소식이 끊기면 라그 화면이 대신 천천히 달려 준다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, W, now, clamp } = K;
// FAR 한 구간의 길이, JOG 가만히 있어도 이만큼은 달린다, TOP 가장 빠를 때, PUSH 한 번 누를 때 붙는 빠르기, DRAG 1초에 줄어드는 정도, CHEER 응원이 가득일 때 빨라지는 정도, LOST 소식이 끊겼다고 보는 시간
const FAR = 900, JOG = 42, TOP = 270, PUSH = 32, DRAG = .95, CHEER = .2, LOST = 2600, START = 3000, G = [262, 330], EYE = 200, NAME = ['빨강 편', '파랑 편'], INK = ['#ff8d84', '#8ab8ff'], TRACK = ['#c4704f', '#b9654a'];

function make(A) {
  const people = () => [0, ...A.players()], cheers = [[], []], sums = new Map(), shown = [0, 0], line = [null, null]; let sides = [[], []], legs = 0, run = [], best = '', won = -1, wonAt = 0, over = false, cam = -EYE, seen = now(), sentAt = 0, cheerAt = 0, level = [0, 0], put = 0;      // sides 편마다 달리는 차례, run 편마다 {leg, from, x, v, t, end}
  const q = { leg: -1, x: 0, v: 0, last: -1, stepAt: 0, over: false }, team = no => (sides[0].includes(no) ? 0 : sides[1].includes(no) ? 1 : -1), runner = s => sides[s].length ? sides[s][run[s].leg % sides[s].length] : -1, turn = () => { const s = team(A.me); return A.play && s >= 0 && won < 0 && run[s].leg < legs && runner(s) === A.me ? s : -1; };
  function deal() { const l = K.rng(A.seed).mix(people()), fixed = l.map(no => A.team(no)), split = fixed.every(v => v === 0 || v === 1); l.forEach((no, i) => sides[split ? fixed[i] : i % 2].push(no)); legs = Math.max(3, sides[0].length, sides[1].length); }
  run = [0, 1].map(() => ({ leg: 0, from: START, x: 0, v: 0, t: START, end: 0 }));
  // ---------- 달리기 ----------
  function tap(side) {
    const s = turn(); if (s >= 0) { if (A.t() < run[s].from) return; if (side === q.last) { q.v *= .93; return; } q.last = side; q.v += PUSH * (1 - q.v / TOP) * (1 + CHEER * level[s]); if (now() - q.stepAt > 70) { q.stepAt = now(); A.sfx('step', .3); } return; }
    if (!A.play || won >= 0 || team(A.me) < 0 || now() - cheerAt < 180) return; cheerAt = now(); if (A.host) cheer(0); else A.send('c'); A.sfx('clap', .22);
  }
  const cheer = no => { const s = team(no); if (s >= 0) { cheers[s].push(now()); sums.set(no, (sums.get(no) || 0) + 1); } };
  function pass(s, T) {                                                         // 라그 화면: 한 구간이 끝났다
    const o = run[s]; if (o.leg >= legs) return; o.leg++; if (o.leg >= legs) { o.end = Math.round(T); if (won < 0) { won = s; wonAt = Math.round(T); A.loud('win'); } } else { Object.assign(o, { from: Math.round(T), x: 0, v: Math.min(120, o.v * .7), t: Math.round(T) }); A.loud('swing', .5); } A.dirty();
  }
  const far = (s, T) => { const o = run[s], me = turn() === s && q.leg === o.leg; return o.leg >= legs ? legs * FAR + Math.min(90, Math.max(0, T - o.end) * .08) : o.leg * FAR + clamp(me ? q.x : o.x + o.v * clamp(T - o.t, 0, 700) / 1000, 0, FAR); };
  return {
    free: () => false, start() { if (A.host) { deal(); A.dirty(); } },
    tick(T) {
      const t = now(), dt = Math.min(100, t - seen) / 1000; seen = t; if (!legs) return; const s = turn();
      if (s >= 0) {
        const o = run[s]; if (q.leg !== o.leg) Object.assign(q, { leg: o.leg, x: o.x, v: o.leg ? 70 : 0, last: -1, over: false }); if (T >= o.from && !q.over) { q.v = Math.max(JOG, q.v * Math.exp(-DRAG * dt)); q.x += q.v * dt; if (q.x >= FAR) { q.over = true; if (A.host) pass(s, T); else A.send('e', o.leg); } }
        if (t - sentAt > Math.max(170, A.host ? A.gap() : 0) && !q.over) { sentAt = t; if (A.host) Object.assign(o, { x: q.x, v: q.v, t: Math.round(T) }); else A.send('p', o.leg, Math.round(T), Math.round(q.x), Math.round(q.v)); }
      } else q.leg = -1;
      if (!A.host) return; for (const v of [0, 1]) { const o = run[v]; if (o.leg >= legs || runner(v) < 1 || T < o.from || won >= 0) continue; if (T - o.t > LOST) { o.x += JOG * 1.6 * dt; o.v = 0; if (o.x >= FAR) pass(v, T); } }
      for (const v of [0, 1]) { cheers[v] = cheers[v].filter(a => t - a < 1200); const want = Math.max(1, sides[v].length - 1); level[v] = clamp(cheers[v].length / (want * 3), 0, 1); }
      const s1 = JSON.stringify([run.map(o => [o.leg, o.t, Math.round(o.x), Math.round(o.v)]), level.map(v => Math.round(v * 10) / 10)]); if (s1 !== best && t - put > Math.max(150, A.gap())) { best = s1; put = t; const [p, l] = JSON.parse(s1); A.say({ p, l }); } if (won >= 0 && T > wonAt + 4200) over = true;
    },
    key(code, on, again) { const v = { ArrowLeft: 0, KeyA: 0, KeyF: 0, ArrowRight: 1, KeyD: 1, KeyJ: 1, Space: 2 }[code]; if (v === undefined) return false; if (on && !again) { if (v < 2) tap(v); else if (turn() < 0) tap(0); } return true; }, down(x) { if (x < W) tap(x < W / 2 ? 0 : 1); },
    hear(no, [k, leg, T, x, v]) { if (k === 'c') { cheer(no); return; } const s = team(no); if (s < 0 || run[s].leg !== leg || runner(s) !== no) return; const o = run[s]; if (k === 'e') { if (A.t() - o.from > FAR / TOP * 700) pass(s, A.t()); } else if (k === 'p' && [T, x, v].every(Number.isFinite) && T >= o.t) Object.assign(o, { t: Math.min(T, A.t()), x: clamp(x, o.x, FAR), v: clamp(v, 0, TOP * 1.3) }); },
    // 나간 사람의 차례는 그다음 사람이 잇는다
    left(no) { const s = team(no); if (s < 0) return; const next = sides[s].find((n, i, l) => n !== no && l.indexOf(no) < i) ?? sides[s].find(n => n !== no), had = runner(s) === no; sides[s] = next === undefined ? [] : sides[s].map(n => (n === no ? next : n)); if (had) Object.assign(run[s], { t: Math.round(A.t()), v: 0 }); if (!sides[s].length && won < 0) { won = 1 - s; wonAt = Math.round(A.t()); } A.dirty(); },
    fast(d) { if (!d.p) return; d.p.forEach(([leg, t, x, v], s) => { const o = run[s]; if (o.leg === leg) Object.assign(o, { t, x, v }); }); level = d.l; },
    state: () => ({ a: sides, n: legs, r: run.map(o => [o.leg, o.from, Math.round(o.x), Math.round(o.v), Math.round(o.t), o.end]), w: won, z: wonAt }),
    ...(A.host ? {} : { state(d) { sides = d.a; legs = d.n; run = d.r.map(([leg, from, x, v, t, end]) => ({ leg, from, x, v, t, end })); won = d.w; wonAt = d.z; } }),
    draw(c, T) {
      const t = now(); c.fillStyle = '#b8c96a'; c.fillRect(0, 0, W, 360); if (!legs) return; const my = team(A.me), focus = A.play && my >= 0 ? my : far(0, T) > far(1, T) ? 0 : 1; for (const s of [0, 1]) { const to = far(s, T); shown[s] += (to - shown[s]) * (turn() === s ? 1 : Math.abs(to - shown[s]) > 500 ? 1 : .18); } cam += (shown[focus] - EYE - cam) * (Math.abs(shown[focus] - EYE - cam) > 600 ? 1 : .2);
      const pic = K.image('bg_yard'); if (K.ready(pic)) { const from = (cam + EYE) * .22, k0 = Math.floor(from / W); for (let k = k0; k < k0 + 2; k++) { c.save(); c.translate(k * W - from, 0); if (k % 2) { c.translate(W, 0); c.scale(-1, 1); } c.drawImage(pic, 0, 0, W + .5, 360); c.restore(); } }
      for (const s of [0, 1]) { const y = G[s] - 34; c.fillStyle = TRACK[s]; c.fillRect(0, y, W, 60); K.weave(c, 'lane', 0, y, W, 60, 96, cam); c.fillStyle = '#f7f0de'; c.fillRect(0, y, W, 2); c.fillRect(0, y + 58, W, 2); } for (let k = 0; k <= legs; k++) { const x = k * FAR - cam; if (x < -30 || x > W + 30) continue; c.fillStyle = 'rgba(247,240,222,.85)'; for (const s of [0, 1]) c.fillRect(x - 2, G[s] - 33, 4, 58); if (k === legs) { K.put(c, 'goal', 0, x + 12, G[1] + 20, 192, 376, .5); K.text(c, '도착', x + 12, G[0] - 50, 16, C.ivory, 'center', .26); } }
      for (const s of [0, 1]) {
        const o = run[s], size = sides[s].length, y = G[s] + 14, live = o.leg < legs ? o.leg : -1, x = shown[s] - cam; if (!size) continue;
        // 넘겨받으려고 기다리는 사람과 방금 넘긴 사람
        for (const [leg, at] of [[o.leg - 1, o.leg * FAR - 34], [o.leg + 1, (o.leg + 1) * FAR + 6]]) { if (leg < 0 || leg >= legs || live < 0 || size < 2) continue; const no = sides[s][leg % size], px = at - cam; if (px < -40 || px > W + 40 || no === runner(s)) continue; const soon = leg > o.leg && shown[s] > leg * FAR - 260; K.body(c, A, no, px, y, { cell: leg < o.leg ? 6 + Math.floor(t / 180) % 2 : soon ? 25 : Math.floor(t / 300) % 4, rag: ['rag', leg < o.leg ? 8 : soon ? 7 : 4], dir: leg < o.leg ? 1 : -1, k: .95 }); K.text(c, no === A.me && A.play ? '나' : K.short(A.name(no), 6), px, y - (no ? 49 : 68), 8.8, no === A.me && A.play ? C.mint : C.ivory, 'center', .3); }
        const no = live >= 0 ? runner(s) : sides[s][(legs - 1) % size], go = T > o.from && live >= 0, end = live < 0; K.body(c, A, no, x, y, { cell: end ? 6 + Math.floor(t / 170) % 2 : go ? 8 + Math.floor(shown[s] / 13) % 6 : Math.floor(t / 300) % 4, rag: end ? ['rag', won === s ? 8 : 9] : go ? K.stroll(1, 0, shown[s] * 6).rag : ['rag', 4], dir: 1, k: 1.05 }); if (!end && K.ready(K.image('baton'))) K.put(c, 'baton', 0, x + 15, y - 21 - Math.abs(Math.sin(shown[s] / 26)) * 3, 48, 48, .24); K.text(c, no === A.me && A.play ? '나' : A.name(no), x, y - (no ? 55 : 76), 10.6, no === A.me && A.play ? C.mint : INK[s], 'center', .32);
        // 뒤에서 응원하는 같은 편
        const rest = [...new Set(sides[s])].filter(n => n !== no).slice(0, 9); rest.forEach((n, i) => { const px = 28 + i * 25, hop = level[s] > .05 ? Math.abs(Math.sin(t / 130 + i)) * 7 * (.4 + level[s]) : 0; c.save(); c.globalAlpha *= .95; K.body(c, A, n, px, (s ? 214 : 172) - hop, { cell: level[s] > .05 ? 6 + Math.floor(t / 150 + i) % 2 : 24 + Math.floor(t / 400 + i) % 2, rag: ['rag', level[s] > .05 ? 8 : 10], k: .56 }); c.restore(); });
      }
      K.strip(c, A, '이어달리기', undefined, 0, {}); [0, 1].forEach(s => { const y = 29 + s * 27, size = sides[s].length; K.plate(c, 10, y, 620, 24, 'rgba(12,16,36,.86)', 11); K.text(c, NAME[s], 20, y + 16.5, 11.6, INK[s], 'left', .2); K.plate(c, 78, y + 10, 460, 4, '#3a487e', 2); for (let k = 1; k < legs; k++) K.plate(c, 78 + 460 * k / legs - 1, y + 7, 2, 10, '#8a96c8', 1); K.plate(c, 78, y + 10, Math.max(4, 460 * shown[s] / (legs * FAR)), 4, INK[s], 2); if (size) K.face(c, A, runner(s) >= 0 && run[s].leg < legs ? runner(s) : sides[s][(legs - 1) % size], 78 + 460 * clamp(shown[s] / (legs * FAR), 0, 1), y + 12, 20); K.text(c, '응원', 552, y + 16, 9, C.soft, 'left', .16); K.plate(c, 576, y + 9, 46, 6, '#2a3560', 3); if (level[s] > .04) K.plate(c, 576, y + 9, Math.max(6, 46 * level[s]), 6, '#ffd08a', 3); });
      const me = turn(), s = my; if (won >= 0) { K.plate(c, 180, 92, 280, 54, 'rgba(12,16,36,.94)', 16); K.text(c, NAME[won] + '이 이겼어요!', 320, 127, 24, INK[won], 'center', .22); return; }
      if (T < START) { K.plate(c, 200, 88, 240, 56, 'rgba(12,16,36,.92)', 16); K.text(c, s >= 0 && A.play ? '나는 ' + NAME[s] + '이에요' : '준비하세요', 320, 109, 13, s >= 0 ? INK[s] : C.ivory, 'center', .2); K.text(c, String(Math.max(1, Math.ceil((START - T) / 1000))), 320, 136, 22, C.amber, 'center', .2); return; }
      if (!A.play || s < 0) return; if (me >= 0) { K.plate(c, 176, 88, 288, 34, 'rgba(12,16,36,.92)', 15); K.text(c, A.P.touch ? '왼쪽과 오른쪽을 번갈아 누르세요!' : '← → 를 번갈아 누르세요!', 320, 110, 15, C.amber, 'center', .2); for (const v of [0, 1]) { const on = q.last === 1 - v || q.last < 0 && !v; K.plate(c, v ? 474 : 122, 86, 44, 38, on ? '#ffd08a' : 'rgba(22,30,60,.9)', 11); K.text(c, v ? '→' : '←', v ? 496 : 144, 111, 19, on ? C.ink : C.dim, 'center', 0); } }
      else { const next = run[s].leg + 1 < legs && sides[s][(run[s].leg + 1) % sides[s].length] === A.me; K.plate(c, 190, 88, 260, 30, next ? 'rgba(90,62,16,.94)' : 'rgba(12,16,36,.88)', 14); K.text(c, next ? '다음이 내 차례예요!' : A.P.touch ? '화면을 눌러 응원하세요' : 'Space를 눌러 응원하세요', 320, 108, 13.4, next ? C.amber : C.ivory, 'center', .2); }
    },
    get over() { return A.host && over; },
    result() { const v = won >= 0 ? won : far(1, A.t()) > far(0, A.t()) ? 1 : 0, list = people().filter(no => team(no) >= 0).sort((a, b) => (team(b) === v) - (team(a) === v) || (sums.get(b) || 0) - (sums.get(a) || 0)); return { title: NAME[v] + '이 이겼어요', list: list.map(no => [no, (team(no) === v ? '이김' : '짐') + ' · 응원 ' + (sums.get(no) || 0) + '번', team(no) === v ? 3 : 1]) }; },
  };
}
M.GAMES.baton = { art: ['goal', 'lane', 'baton', 'rag', 'rag4'], make };
})();
