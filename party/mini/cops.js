/* 경찰과 도둑. 라그는 경찰, 추랑이들은 도둑이다. 도둑은 오른쪽의 보물을 하나씩 왼쪽 집으로 나른다. 잡히면 감옥에 갇히고, 친구가 감옥에 닿으면 갇힌 도둑이 모두 풀려난다.
   시간 안에 정해진 수만큼 나르면 도둑이 이기고, 시간이 다 되거나 모두 갇히면 라그가 이긴다. 집 안에서는 잡히지 않는다.
   잡혔는지, 풀려났는지, 보물을 집었는지는 저마다 제 화면에서 보이는 자리로 정해서 알리고 라그 화면이 센다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// HOME 여기보다 왼쪽이 도둑 집, VAULT 보물이 있는 자리, JAIL 감옥 [왼쪽, 위, 오른쪽, 아래], SAFE 풀려난 뒤 안 잡히는 시간, STUN 잡힌 뒤 감옥으로 옮겨질 때까지, LONG 라그 화면에서 이만큼 붙어 있으면 잡은 것으로 친다, LONE 도둑이 한 명뿐일 때 저절로 풀려나는 시간
const BOX = [26, 104, 614, 346], HOME = 96, VAULT = [[586, 152], [586, 234], [586, 316]], JAIL = [270, 104, 370, 154], RUN = 112, CATCH = 18, PICK = 27, START = 2600, SAFE = 1900, STUN = 900, LONG = 650, LONE = 5000, MANY = { few: .65, mid: 1, many: 1.4 };

function make(A) {
  const total = A.o.time * 1000, cond = new Map(), near = new Map(), sums = new Map(), helps = new Map(), sent = [], me = { s: 0, t: 0, safe: START, load: 0, put: 0 };      // cond {번호: {s 0 자유 1 갇힘, t 언제부터, load 보물을 들었는가}}
  let cop = 120, need = 5, got = 0, caughtN = 0, allAt = 0, endAt = 0, swept = false, last = null;      // cop 라그의 빠르기. 도둑이 많을수록 빠르다
  const home = no => { const r = K.rng(A.seed + no * 4657 + 29); return no ? [BOX[0] + 8 + r() * 50, BOX[1] + 14 + r() * (BOX[3] - BOX[1] - 26)] : [330, 236]; };
  const W = M.walkers(A, { box: BOX, speed: no => (no ? RUN : cop), home, lead: true, stuck: () => A.t() < (A.host ? START : 0) || !A.host && me.s === 1 || !!endAt });
  const runs = () => A.play && !A.host && !endAt, held = no => (no === A.me && A.play && !A.host ? me.s === 1 : cond.get(no)?.s === 1), loaded = no => (no === A.me && A.play && !A.host ? !!me.load : !!cond.get(no)?.load), far = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.25), lone = () => A.players().length < 2;
  const gap = o => Math.hypot(Math.max(JAIL[0] - o.x, o.x - JAIL[2], 0), Math.max(JAIL[1] - o.y, o.y - JAIL[3], 0)), bunk = no => { const i = Math.max(0, A.players().indexOf(no)); return [JAIL[0] + 14 + i % 6 * 14.4, JAIL[1] + 22 + Math.floor(i / 6) % 2 * 19]; }, row = no => { let o = cond.get(no); if (!o) cond.set(no, o = { s: 0, t: 0, load: 0 }); return o; };
  const tell = (s, T, by = 0) => sent.push([s, Math.round(T), by]), word = (p, s, color, size = 16) => A.spark.word(p.x, p.y - 58, s, color, size);      // 알리는 일: 0 풀려남 1 잡힘 2 보물을 집음 3 집에 가져옴

  // ---------- 내 도둑 ----------
  function seized(T, quiet) { const p = W.at(A.me, T); W.halt(T); Object.assign(me, { s: 1, t: T, load: 0, put: 0 }); if (!quiet) tell(1, T); A.sfx('caught'); A.spark.pop(p.x, p.y - 16, 60); word(p, '잡혔어요', C.red, 18); }
  function loose(T, by) { Object.assign(me, { s: 0, t: T, put: 0, safe: T + SAFE }); tell(0, T, by); A.sfx('flag'); word(W.at(A.me, T), '풀려났어요!', C.mint); }
  function run(T) {
    const p = W.at(A.me, T);
    if (me.s) { if (!me.put && T - me.t > STUN) { me.put = 1; W.put(T, ...bunk(A.me)); } if (me.put && T - me.t > STUN + 500) { const pal = A.players().find(no => no !== A.me && !held(no) && gap(W.at(no, T)) < 9); if (pal) loose(T, pal); else if (lone() && T - me.t > LONE) loose(T, 0); } return; }
    if (T > me.safe && p.x > HOME && far(p, W.at(0, T)) < CATCH) { seized(T); return; }
    if (!me.load && VAULT.some(([x, y]) => Math.hypot(p.x - x, p.y - y) < PICK)) { me.load = 1; tell(2, T); A.sfx('found', .8); word(p, '보물을 집었어요', C.amber, 13); }
    if (me.load && p.x < HOME - 4) { me.load = 0; tell(3, T); A.sfx('correct', .9); word(p, '+1', C.mint, 20); }
  }
  // ---------- 라그 화면이 세는 것 ----------
  function arrest(no, T, mine) { const o = row(no); if (o.s) return; Object.assign(o, { s: 1, t: T, load: 0 }); near.delete(no); caughtN++; const p = W.at(no, T, true); A.spark.pop(p.x, p.y - 16, 60); A.loud('caught', .8); word(p, A.name(no) + ' 잡았다!', C.amber, 14); if (mine) A.tell(no, { x: 1 }); A.dirty(); }
  function count(no, s, t, by, T) {
    const o = row(no); if (s === 1) arrest(no, T); else if (s === 0 && o.s) { Object.assign(o, { s: 0, t: T }); if (by !== no && A.players().includes(by) && (!last || last.by !== by || T - last.at > 1500)) { last = { by, at: T }; helps.set(by, (helps.get(by) || 0) + 1); } A.sfx('flag', .7); word(W.at(no, T, true), '풀려났어요!', C.mint, 13); }
    else if (s === 2 && !o.s) o.load = 1; else if (s === 3 && !o.s && o.load) { o.load = 0; got++; sums.set(no, (sums.get(no) || 0) + 1); A.sfx('correct', .6); if (got >= need && !endAt) { endAt = T; A.loud('cheer', .8); } } A.dirty();
  }
  return {
    free: () => false, start() { W.start(); if (!A.host) return; const n = A.players().length; cop = clamp(96 + n * 6, 102, 134); need = clamp(Math.round((1 + n * 2.2) * (MANY[A.o.goal] || 1)), 2, 40); A.dirty(); },
    tick(T) {
      W.tick(T); if (runs() && T > 0) run(T); if (A.play && !A.host && sent.length) A.send('c', ...sent.splice(0, 4)); if (!A.host || T < START || endAt) return;
      const r = W.at(0, T); for (const no of A.players()) { const p = W.at(no, T), touch = !held(no) && p.x > HOME + 8 && T - row(no).t > SAFE + 300 && far(r, p) < CATCH - 3; if (!touch) near.delete(no); else if (!near.has(no)) near.set(no, T); else if (T - near.get(no) > LONG) arrest(no, T, true); }
      // 풀려났다는 소식이 오는 중일 수 있으니 잠깐 기다렸다가 정한다
      if (lone() || !A.players().every(held)) allAt = 0; else if (!allAt) allAt = T; else if (T - allAt > 1500) { swept = true; endAt = T; A.loud('gong', .8); A.dirty(); }
    },
    down: (x, y) => W.down(x, y), move: (x, y) => W.drag(x, y), up: () => W.lift(), release: () => W.release(), key: (code, on) => W.key(code, on),
    draw(c, T) {
      const t = now(), jail = K.ready(K.image('jail')), chest = K.ready(K.image('chest')), prize = (x, y, k, open) => (chest ? K.put(c, 'chest', open, x, y, 128, 236, k) : K.cell(c, 'things', 20, x - 118 * k, y - 220 * k, 236 * k, 236 * k)), tag = (s, x, y, color) => { K.plate(c, x - 27, y - 11, 54, 16, 'rgba(12,16,36,.86)', 8); K.text(c, s, x, y + .8, 10, color, 'center', 0); };
      K.back(c, 'bg_yard'); for (let i = 0; i < 3; i++) K.cell(c, 'mat', 0, 20, 108 + i * 80, 78, 76); tag('도둑 집', 59, 102, C.mint); if (jail) K.put(c, 'jail', 0, 320, JAIL[3] + 8, 160, 240, .42); else { c.fillStyle = 'rgba(38,46,84,.5)'; c.beginPath(); c.roundRect(JAIL[0] - 8, JAIL[1] - 14, 116, 72, 8); c.fill(); }
      const all = [0, ...A.players()].map(no => ({ no, ...W.at(no, T) })), things = [...all, ...VAULT.map(([x, y]) => ({ y: y + 12, draw: () => prize(x, y + 12, .22, 1) })), { y: JAIL[3] + 9, draw: () => { if (jail) K.put(c, 'jail', 1, 320, JAIL[3] + 8, 160, 240, .42); else for (const x of [JAIL[0] - 8, JAIL[2] + 8]) K.put(c, 'crate', 2, x, JAIL[3] + 10, 96, 180, .2); } }].sort((a, b) => a.y - b.y);
      for (const o of things) {
        if (o.draw) { o.draw(); continue; } const { no } = o, mine = no === A.me && A.play; if (mine) { c.strokeStyle = '#fffdf6'; c.lineWidth = 2; c.beginPath(); c.ellipse(o.x, o.y, no ? 16 : 20, 6.5, 0, 0, 7); c.stroke(); }
        if (!no) { const w = o.d ? K.stroll(o.dx, o.dy, t) : { rag: T < START ? ['rag', 0] : endAt ? ['rag', swept ? 8 : 9] : ['rag', 4], dir: 1 }; K.body(c, A, 0, o.x, o.y, { rag: w.rag, dir: w.dir, k: .88 }); K.text(c, '라그', o.x, o.y - 66, 9.6, C.amber, 'center', .34); continue; }
        const shut = held(no), since = T - (mine && !A.host ? me.t : cond.get(no)?.t || 0), fell = shut && since < STUN, load = loaded(no), win = endAt && !swept, safe = mine && !A.host && !shut && T < me.safe && T > START;
        K.body(c, A, no, o.x, o.y, { cell: fell ? 31 : win ? 6 + Math.floor(t / 170 + no) % 2 : shut ? 38 + Math.floor(t / 500 + no) % 2 : o.d ? 8 + Math.floor(t / 75 + no) % 6 : Math.floor(t / 280 + no) % 4, dir: o.dir, k: .8, alpha: safe && Math.floor(t / 80) % 2 ? .5 : 1 });
        if (load && !shut) prize(o.x, o.y - 37, .1, 0); K.text(c, mine ? '나' : A.name(no), o.x, o.y - (load ? 64 : 46), mine ? 10.6 : 8.4, mine ? C.mint : C.ivory, 'center', .34); K.says(c, A, no, o.x, o.y - (load ? 72 : 56));
      }
      tag('감옥', 320, JAIL[1] - 37, C.red); tag('보물', 586, 114, C.amber); K.strip(c, A, '경찰과 도둑', endAt ? undefined : total - T, total, {}); K.text(c, '가져간 보물 ' + got + ' / ' + need, 58, 16, 10.8, C.amber, 'left', .2);
      const inside = A.players().filter(held).length, say = (s, color = C.ivory) => { K.plate(c, 150, 28, 340, 25, 'rgba(12,16,36,.86)', 12); K.text(c, s, 320, 45, 12, color, 'center', .2); };
      if (endAt) say(swept ? '모두 감옥에 갇혀서 라그가 이겼어요' : '보물을 모두 가져갔어요!', C.amber); else if (T < START) say(A.host ? Math.ceil((START - T) / 1000) + '초 뒤에 쫓아가요' : '오른쪽에 있는 보물을 집으로 가져오세요', C.amber); else if (runs()) { if (me.s) say(lone() ? '조금 뒤에 풀려나요' : '친구가 감옥에 닿으면 풀려나요', '#bfe9ff'); else if (me.load) say('보물을 들고 왼쪽 집으로 돌아가세요', C.mint); else if (inside) say('감옥에 닿으면 갇힌 친구 ' + inside + '명이 풀려나요', '#bfe9ff'); else if (T < 12000) say('오른쪽에 있는 보물을 집으로 가져오세요', C.mint); } else if (A.host && T < 9000) say('도둑을 잡아서 보물을 지키세요', C.soft); else if (inside) say('감옥에 갇힌 도둑 ' + inside + '명', C.soft);
    },
    hear(no, [k, ...a]) { const T = A.t(); if (k === 'm') { W.hear(no, a, T); return; } if (k !== 'c' || endAt) return; for (const q of a.slice(0, 5)) { const [s, t, by] = Array.isArray(q) ? q : []; if ([0, 1, 2, 3].includes(s) && Number.isFinite(t)) count(no, s, t, by, T); } },
    left(no) { cond.delete(no); near.delete(no); W.drop(no); }, state: () => ({ c: [...cond].map(([no, o]) => [no, o.s, Math.round(o.t), o.load]), s: [...sums], g: got, n: need, v: cop, e: Math.round(endAt), z: swept ? 1 : 0 }),
    ...(A.host ? {} : { state(d) {
      for (const [no, s, t, load] of d.c || []) { if (no !== A.me && cond.get(no)?.s === 1 && !s) A.sfx('flag', .4); cond.set(no, { s, t, load }); } if (d.g > got && got) A.sfx('correct', .3); got = d.g; need = d.n; cop = d.v; swept = !!d.z; if (d.e && !endAt) W.halt(A.t()); endAt = d.e; sums.clear(); for (const [no, n] of d.s || []) sums.set(no, n);
    }, fast(d) { W.fast(d, A.t()); }, told(d) { if (d.x && runs() && !me.s) seized(A.t(), true); } }),
    get over() { return A.host && !!endAt && A.t() > endAt + 2600; },
    result() {
      const win = got >= need, help = no => helps.get(no) || 0, n = no => sums.get(no) || 0, them = A.players().slice().sort((a, b) => n(b) * 2 + help(b) - n(a) * 2 - help(a)).map(no => [no, '보물 ' + n(no) + '개' + (help(no) ? ' · 구출 ' + help(no) + '번' : '')]), rag = [0, caughtN + '번 잡음'];
      return { title: win ? '도둑들이 보물을 모두 가져갔어요' : swept ? '모두 잡아서 라그가 이겼어요' : '라그가 보물을 지켰어요', list: win ? [...them, rag] : [rag, ...them] };
    },
  };
}
M.GAMES.cops = { art: ['mat', 'chest', 'things', 'jail', 'crate', 'rag4', 'rag'], make };
})();
