/* 얼음땡. 라그가 쫓아가서 잡고, 추랑이는 잡히기 전에 “얼음”으로 버틴다. 얼음이 된 추랑이는 친구가 와서 닿으면 녹는다. 남은 추랑이가 모두 얼음이 되면 라그가 이긴다.
   한 명만 남았을 때는 구해 줄 친구가 없으니 금방 저절로 녹고, 대신 얼음을 다시 하기까지 오래 걸린다.
   잡혔는지, 녹았는지는 저마다 제 화면에서 보이는 자리로 정한다. 그래야 눈앞에서 얼음을 한 사람이 억울하게 잡히지 않는다. 시각 T는 시작한 뒤의 밀리초다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
// AUTO 아무도 안 와도 저절로 녹는 시간[여럿, 한 명], SAFE 녹은 뒤 안 잡히는 시간, REST 녹은 뒤 다시 얼음을 할 수 있을 때까지[여럿, 한 명], LONG 라그 화면에서 이만큼 붙어 있으면 잡은 것으로 친다
const BOX = [26, 112, 614, 346], RAG = 133, RUN = 108, CATCH = 18, TOUCH = 23, AUTO = [15000, 3500], SAFE = 1400, REST = [1400, 4200], LONG = 600, START = 2600;

function make(A) {
  const total = A.o.time * 1000, cond = new Map(), out = new Map(), helps = new Map(), broken = [], near = new Map(), sent = [];      // cond {번호: {s 0 달리는 중 1 얼음, t 언제부터}}
  const me = { s: 0, t: 0, safe: START, ready: 0, dead: 0 }; let askAt = 0, allAt = 0, swept = false;       // swept 모두 얼음이 되어 끝났다
  const home = no => { const r = K.rng(A.seed + no * 5003 + 17); return no ? [BOX[0] + 20 + r() * (BOX[2] - BOX[0] - 40), BOX[1] + 10 + r() * (BOX[3] - BOX[1] - 20)] : [320, 228]; };
  const W = M.walkers(A, { box: BOX, speed: no => (no ? RUN : RAG), home, lead: true, stuck: () => A.t() < (A.host ? START : 0) || !A.host && (me.s === 1 || !!me.dead) });
  const runs = () => A.play && !A.host && !me.dead, iced = no => (no === A.me && runs() ? me.s === 1 : cond.get(no)?.s === 1), far = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.25), alive = () => A.players().filter(no => !out.has(no)), lone = () => (alive().length < 2 ? 1 : 0);
  function turn(T, s, by = 0) { me.s = s; me.t = T; sent.push([s, Math.round(T), by]); }
  function ice() { const T = A.t(); if (!runs() || me.s || T < 0) return; if (T < me.ready) { A.sfx('wrong', .4); return; } W.halt(T); turn(T, 1); A.sfx('freeze', .8); A.spark.word(W.at(A.me, T).x, W.at(A.me, T).y - 56, '얼음!', '#bfe9ff', 16); }
  function melt(T, by) { turn(T, 0, by); me.safe = T + SAFE; me.ready = T + REST[lone()]; const p = W.at(A.me, T); broken.push({ x: p.x, y: p.y, at: now() }); A.sfx('thaw', .8); A.spark.word(p.x, p.y - 56, by ? '땡!' : '녹았어요', C.mint, 16); }
  function caught(no, T) { if (out.has(no)) return; out.set(no, T); cond.delete(no); near.delete(no); const p = W.at(no, T, true); A.spark.pop(p.x, p.y - 16, 60); A.loud('caught'); A.spark.word(p.x, p.y - 58, A.name(no) + ' 잡았다!', C.amber, 14); A.dirty(); }
  return {
    free: no => (A.host ? out.has(no) : !!me.dead && no === A.me && A.t() > me.dead + 900), start() { W.start(); },
    tick(T) {
      W.tick(T);
      if (runs() && T > 0) {
        const p = W.at(A.me, T);
        if (me.s) { const friend = T - me.t > 350 && alive().find(no => no !== A.me && !iced(no) && far(p, W.at(no, T)) < TOUCH); if (friend) melt(T, friend); else if (T - me.t > AUTO[lone()]) melt(T, 0); }
        else if (T > me.safe && far(p, W.at(0, T)) < CATCH) { me.dead = T; W.halt(T); turn(T, 2); A.sfx('caught'); A.spark.pop(p.x, p.y - 16, 60); A.spark.word(p.x, p.y - 58, '잡혔어요', C.red, 18); }
        if (me.dead && !out.has(A.me) && now() - askAt > 900) { askAt = now(); if (T - me.dead > 900) sent.push([2, Math.round(me.dead), 0]); }
      }
      if (A.play && !A.host && sent.length) A.send('c', ...sent.splice(0, 4));
      if (!A.host || T < START) return; const r = W.at(0, T);
      for (const no of alive()) { const touch = !iced(no) && T - (cond.get(no)?.t || 0) > SAFE + 300 && far(r, W.at(no, T)) < CATCH - 3; if (!touch) near.delete(no); else if (!near.has(no)) near.set(no, T); else if (T - near.get(no) > LONG) caught(no, T); }
      // 녹았다는 소식이 오는 중일 수 있으니 잠깐 기다렸다가 정한다
      const left = alive(); if (left.length < 2 || !left.every(iced)) allAt = 0; else if (!allAt) allAt = T; else if (T - allAt > 900) { swept = true; for (const no of left) out.set(no, T); A.loud('gong', .8); A.dirty(); }
    },
    down: (x, y) => W.down(x, y), move: (x, y) => W.drag(x, y), up: () => W.lift(), release: () => W.release(),
    key(code, on, again, touch) { if (code === 'Space' && !A.host) { if (on && !again) ice(); return true; } if (code === 'KeyC' && touch) { W.up(on); return true; } return W.key(code, on); },
    draw(c, T) {
      const t = now(); K.back(c, 'bg_yard'); const gone = A.players().filter(no => out.has(no) && T > out.get(no) + 900); gone.forEach((no, i) => { const step = Math.min(34, 560 / gone.length); K.person(c, A.look(no), 320 + (i - (gone.length - 1) / 2) * step, 100, 14 + Math.floor(t / 650 + i) % 2, .6); });
      const list = [0, ...A.players().filter(no => !(out.has(no) && T > out.get(no) + 900))].map(no => ({ no, ...W.at(no, T) })).sort((a, b) => a.y - b.y);
      for (const o of list) {
        const { no } = o, mine = no === A.me && A.play, fell = !swept && (out.has(no) || mine && !!me.dead), cold = !fell && no && (swept || iced(no)); if (mine && !fell) { c.strokeStyle = '#fffdf6'; c.lineWidth = 2; c.beginPath(); c.ellipse(o.x, o.y, no ? 16 : 20, 6.5, 0, 0, 7); c.stroke(); }
        if (!no) { const w = o.d ? K.stroll(o.dx, o.dy, t) : { rag: T < START ? ['rag', 0] : ['rag', 4], dir: 1 }; K.body(c, A, 0, o.x, o.y, { rag: w.rag, dir: w.dir, k: .88 }); K.text(c, '라그', o.x, o.y - 66, 9.6, C.amber, 'center', .34); continue; }
        const safe = mine && !cold && T < me.safe && T > START, blink = safe && Math.floor(t / 80) % 2; K.body(c, A, no, o.x, o.y, { cell: fell ? 31 : cold ? 6 : o.d ? 8 + Math.floor(t / 75 + no) % 6 : Math.floor(t / 280 + no) % 4, dir: o.dir, k: .8, alpha: blink ? .5 : 1 });
        if (cold) K.put(c, 'ice', 0, o.x, o.y + 5, 80, 146, .47); K.text(c, mine ? '나' : A.name(no), o.x, o.y - (cold ? 52 : 46), mine ? 10.6 : 8.4, mine ? C.mint : C.ivory, 'center', .34); K.says(c, A, no, o.x, o.y - 56);
      }
      while (broken.length && t - broken[0].at > 260) broken.shift(); for (const o of broken) K.put(c, 'ice', 1, o.x, o.y + 5, 80, 146, .47 + (t - o.at) / 260 * .14, { alpha: 1 - (t - o.at) / 300 });
      K.strip(c, A, '얼음땡', total - T, total); K.text(c, '남은 추랑이 ' + alive().length + ' / ' + A.players().length, 58, 16, 10.4, C.amber, 'left', .2); const say = (s, color = C.ivory) => { K.plate(c, 160, 28, 320, 25, 'rgba(12,16,36,.86)', 12); K.text(c, s, 320, 45, 12, color, 'center', .2); };
      if (swept) say('모두 얼음이 돼서 라그가 이겼어요', C.amber); else if (T < START) say(A.host ? Math.ceil((START - T) / 1000) + '초 뒤에 쫓아가요' : '라그가 곧 쫓아와요. 달아나세요!', C.amber); else if (runs()) { if (me.s) say('친구가 오면 녹아요 · 저절로 녹기까지 ' + Math.max(1, Math.ceil((AUTO[lone()] - T + me.t) / 1000)) + '초', '#bfe9ff'); else if (alive().length > 1 && alive().filter(no => !iced(no)).length === 1) say('나만 남았어요. 친구에게 닿아서 녹여 주세요!', C.red); else if (T < me.ready) say('얼음을 다시 하려면 ' + Math.ceil((me.ready - T) / 1000) + '초', C.soft); else if (T < 9000) say('라그가 다가오면 Space로 얼음!', C.mint); } else if (A.host && T < 7000) say('얼음이 된 추랑이는 잡을 수 없어요', C.soft);
    },
    hear(no, [k, ...a]) {
      const T = A.t(); if (k === 'm') { if (!out.has(no)) W.hear(no, a, T); return; } if (k !== 'c') return;
      for (const q of a.slice(0, 5)) {
        const [s, t, by] = Array.isArray(q) ? q : []; if (![0, 1, 2].includes(s) || !Number.isFinite(t) || out.has(no)) continue; if (s === 2) { caught(no, clamp(t, 0, T)); continue; }
        const was = iced(no); cond.set(no, { s, t: clamp(t, 0, T) }); near.delete(no); const p = W.at(no, T, true); if (s && !was) A.sfx('freeze', .6); if (!s && was) { broken.push({ x: p.x, y: p.y, at: now() }); A.sfx('thaw', .6); if (by && by !== no && A.players().includes(by)) helps.set(by, (helps.get(by) || 0) + 1); } A.dirty();
      }
    },
    left(no) { cond.delete(no); out.delete(no); near.delete(no); W.drop(no); }, state: () => ({ c: [...cond].map(([no, o]) => [no, o.s, Math.round(o.t)]), o: [...out].map(([no, t]) => [no, Math.round(t)]), z: swept ? 1 : 0 }),
    ...(A.host ? {} : { state(d) {
      const T = A.t(); for (const [no, s, t] of d.c || []) { if (no !== A.me && cond.get(no)?.s === 1 && !s) { const p = W.at(no, T); broken.push({ x: p.x, y: p.y, at: now() }); A.sfx('thaw', .4); } cond.set(no, { s, t }); } swept = !!d.z;
      out.clear(); for (const [no, t] of d.o || []) { out.set(no, t); if (no === A.me && A.play && !me.dead) { me.dead = T; W.halt(T); if (!swept) A.spark.word(W.at(no, T).x, W.at(no, T).y - 58, '잡혔어요', C.red, 18); } }
    }, fast(d) { W.fast(d, A.t()); } }),
    get over() { const all = A.players(); return A.host && A.t() > 1500 && all.every(no => out.has(no)) && (!all.length || A.t() > Math.max(...all.map(no => out.get(no))) + 1700); },
    result() {
      const all = A.players(), help = no => helps.get(no) || 0, key = no => (out.has(no) ? out.get(no) : 1e7 + help(no)), rows = all.slice().sort((a, b) => key(b) - key(a)), ok = rows.filter(no => !out.has(no));
      const them = rows.map(no => [no, (out.has(no) ? Math.round(out.get(no) / 1000) + '초 버팀' : '안 잡힘') + (help(no) ? ' · 땡 ' + help(no) + '번' : '')]), rag = [0, all.length - ok.length + '명 잡음']; return { title: ok.length ? '추랑이 ' + ok.length + '명이 끝까지 안 잡혔어요' : swept ? '모두 얼음이 돼서 라그가 이겼어요' : '라그가 모두 잡았어요', list: ok.length ? [...them.slice(0, ok.length), rag, ...them.slice(ok.length)] : [rag, ...them] };
    },
  };
}
M.GAMES.freeze = { art: ['ice', 'rag4', 'rag'], make };
})();
