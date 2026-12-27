/* 미니게임의 라그 쪽: 고르기 → 규칙 → 놀이 → 결과. 누가 하는지, 언제 시작하고 끝나는지, 구경하는 사람의 가리키기와 앉기를 맡는다.
   놀이마다의 규칙은 tiles.js, omok.js 같은 파일에 있다. 방청객 난입(party/host.js)이 빌려 준 것만 쓴다. */
(function () {
'use strict';
const M = window.MINI, { ORDER, GAMES, ACTS, SIT, POINTS, READY, TEXT } = M.DATA, K = M.kit, V = M.views, { C, W, now, clamp } = K;
const r1 = v => Math.round(v * 10) / 10;

/* X: list() 들어와 있는 사람, byNo, talk(번호) 지금 하고 있는 말, say(모두에게), tell(id, 한 사람에게), gap(), sfx(이름, 크기) 라그에게만, loud 모두에게 들리는 소리, dirty() 형편이 바뀌었다, box() 화면 틀, exit() 라그라이크로 */
function make(X) {
  let phase = '', picked = ORDER[0], game = '', round = 0, seed = 1, at = 0, endAt = 0, sureAt = -1e9, canvas = null, ui = null, play = null, players = [], result = null, marks = [], sitters = [];
  const opts = {}, totals = new Map(), known = new Map(), spark = K.sparks();
  const optsOf = id => Object.fromEntries(GAMES[id].opts.map(([, key, all]) => [key, opts[id]?.[key] ?? all[0][0]]));
  const able = () => X.list().filter(g => !g.watch && !g.idle).map(g => g.no);                 // 같이 하겠다는 사람
  const crew = () => (phase === 'ready' || GAMES[game]?.open ? able() : players);
  const who = no => X.byNo(no) || known.get(no);
  // 놀이들이 쓰는 창구. guest.js에도 같은 이름의 것이 있다
  const A = {
    host: true, me: 0, play: true, o: {}, spark, get seed() { return seed; }, get round() { return round; }, get ui() { return ui; }, get P() { return ui.P; },
    t: () => now() - at, now, gap: () => X.gap(), players: crew, people: () => X.list().filter(g => !g.idle).map(g => g.no),
    talk: no => X.talk(no), name: no => (no ? K.short(who(no)?.name || '', 10) : TEXT.rag), look: no => who(no)?.look || K.PLAIN,
    watchers: () => X.list().filter(g => !g.idle && (!crew().includes(g.no) || play?.free?.(g.no))).length,
    sfx: (n, v = 1) => X.sfx(n, v), loud: (n, v = 1) => X.loud(n, v),
    say: d => X.say({ k: 'mf', r: round, d }), tell(no, d) { const g = X.byNo(no); if (g) X.tell(g.id, { k: 'mt', r: round, d }); }, dirty: () => X.dirty(),
  };

  // 글을 적는 칸 하나. at {x, y, w, h, hint} 화면 격자의 자리(null이면 치운다), run(적은 글)
  let input = null;
  function field(place, run) {
    input?.remove(); input = null; if (!place || !canvas) return;
    input = document.createElement('input'); input.className = 'party-mini-in'; input.maxLength = 20; input.placeholder = place.hint || ''; input.autocomplete = 'off'; input.spellcheck = false;
    const r = canvas.offsetHeight / K.H, l = canvas.offsetLeft, t = canvas.offsetTop, box = X.box();
    const pc = (v, all) => (v / all * 100).toFixed(4) + '%', bw = box.clientWidth || 1, bh = box.clientHeight || 1, s = canvas.offsetWidth / W;
    Object.assign(input.style, { left: pc(l + place.x * s, bw), top: pc(t + place.y * r, bh), width: pc(place.w * s, bw), height: pc(place.h * r, bh) });
    input.addEventListener('keydown', e => { e.stopPropagation(); if (e.isComposing) return; if (e.key === 'Enter') { const v = input.value; input.value = ''; run(v); } if (e.key === 'Escape') input.blur(); });
    input.addEventListener('keyup', e => e.stopPropagation());
    box.append(input); input.focus();
  }
  A.field = field;

  // ---------- 넘어가기 ----------
  function attach() {
    canvas = document.createElement('canvas'); canvas.className = 'party-mini'; X.box().append(canvas); X.box().classList.add('minigame');
    ui = K.screen(canvas, { down: (x, y, e) => { if (phase === 'play') play.down?.(x, y, e); }, move: (x, y) => { if (phase === 'play') play.move?.(x, y); }, up: (x, y) => { if (phase === 'play') play.up?.(x, y); }, off: () => play?.out?.(), deny: () => X.sfx('wrong', .5) });
  }
  function clean() { play?.stop?.(); field(null); play = null; marks = []; sitters = []; spark.clear(); }
  function open() { if (phase) return; if (!canvas) attach(); K.load(['cards', 'bg_pick', 'rag', 'hand', 'puff']); phase = 'pick'; X.dirty(); }
  function close() { if (!phase && !canvas) return; clean(); phase = ''; result = null; canvas?.remove(); X.box().classList.remove('minigame'); canvas = ui = null; for (const g of X.list()) g.vote = ''; X.dirty(); }
  function toPick() { clean(); phase = 'pick'; X.dirty(); }
  function begin(id) {
    if (able().length < GAMES[id].min) { X.sfx('wrong'); return; }
    clean(); result = null; game = picked = id; round++; seed = 1 + Math.floor(Math.random() * 2 ** 31); at = now() + READY; phase = 'ready'; A.o = optsOf(id);
    for (const g of X.list()) { g.vote = ''; g.rests = {}; }
    K.load([...M.GAMES[id].art, V.BACK[id], 'hand', 'puff']); play = M.GAMES[id].make(A); X.loud('ready'); X.dirty();
  }
  function start() { players = able(); phase = 'play'; at = Math.min(at, now()); play.start?.(); X.sfx('whistle', .7); X.dirty(); }
  function finish() {
    if (phase !== 'play') return;
    const r = play.result(), many = r.list.length > 1;
    result = { t: r.title, l: r.list.map(([no, text], i) => { const pay = many ? POINTS[i + 1] || 1 : 0; if (pay) totals.set(no, (totals.get(no) || 0) + pay); return [no, text, pay, no ? A.name(no) : '']; }) };
    clean(); phase = 'end'; endAt = now(); X.loud('win', .8); X.dirty();
  }
  const sums = () => [...totals].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([no, n]) => [no, n, no ? A.name(no) : '']);
  let counted = 0;
  function tick() {
    if (!phase) return;
    for (const g of X.list()) known.set(g.no, { name: g.name, look: g.look });
    if (phase === 'ready') {
      const n = Math.ceil((at - now()) / 1000); if (n !== counted) { counted = n; if (n > 0 && n < 4) X.sfx('ready', .8); }           // 셋 둘 하나와 시작 소리는 시청자 화면도 제 시계로 낸다
      if (now() >= at) start();
    }
    if (phase !== 'play') return;
    const t = now() - at, o = GAMES[game], most = o.time?.(A.o);
    play.tick?.(t);
    marks = marks.filter(m => now() - m.at < 2500); sitters = sitters.filter(s => (s.off ? now() - s.off < 420 : true)); for (const s of sitters) if (!s.off && now() - s.at > SIT.stay) s.off = now();
    if (play.over || most && t > most + (o.grace || 0)) finish();
  }

  // ---------- 구경하는 사람이 하는 일 ----------
  function act(g, id, x, y) {
    const o = ACTS[id], rests = g.rests ||= {}, t = now();
    if (phase !== 'play' || !o || !(play.acts || GAMES[game].acts).includes(id) || crew().includes(g.no) && !play.free?.(g.no) || (rests[id] || 0) > t + 400) return;
    if (o.aim && ![x, y].every(Number.isFinite)) return;
    let why = '';
    if (id === 'point') { marks = marks.filter(m => m.no !== g.no); marks.push({ no: g.no, x, y, at: t }); X.say({ k: 'mf', r: round, m: [g.no, Math.round(x), Math.round(y)] }); X.sfx('pop_up', .5); }
    else if (id === 'sit') {
      if (sitters.filter(s => !s.off).length >= SIT.most || sitters.some(s => s.no === g.no && !s.off)) why = 'busy';
      else { x = clamp(x, 26, W - 26); y = clamp(y + 26, 66, 356); sitters.push({ no: g.no, x, y, at: t, off: 0 }); X.say({ k: 'mf', r: round, w: [g.no, Math.round(x), Math.round(y)] }); X.loud('sit'); }
    } else why = play.act?.(g.no, id, x, y) || '';
    if (!why) rests[id] = t + o.cool;
    X.tell(g.id, { k: 'ma', i: id, w: why, c: why ? 700 : o.cool });
  }
  // 라그가 눌러서 치운다
  function shoo(s) { if (s.off) return; s.off = now(); X.loud('caught', .6); X.say({ k: 'mf', r: round, u: s.no }); }
  function hear(g, [kind, ...a]) {
    if (kind === 'c') { X.tell(g.id, { k: 'mc', t: a[0], h: r1(now()) }); return; }
    if (kind === 'j') { const off = !a[0]; if (!!g.watch !== off) { g.watch = off; if (phase === 'play' && off && crew().includes(g.no) === false) play.left?.(g.no); X.dirty(); } return; }
    if (kind === 'v' && phase === 'pick') { g.vote = GAMES[a[0]] && g.vote !== a[0] ? a[0] : ''; X.sfx('move', .8); X.dirty(); return; }
    if (kind === 'a') { act(g, a[0], a[1], a[2]); return; }
    if (kind === 'g' && a[0] === round && phase === 'play' && play.hear && crew().includes(g.no)) play.hear(g.no, a.slice(1));
  }
  function left(no) { players = players.filter(n => n !== no); if (phase === 'play') play.left?.(no); if (phase) X.dirty(); }

  // ---------- 그리기 ----------
  // 두 번 눌러야 그만둔다. 순위가 있는 놀이는 그때까지의 결과를 보여 준다
  const quit = () => { if (now() - sureAt >= 2600) { sureAt = now(); X.sfx('move'); return; } sureAt = -1e9; if (GAMES[game].cut && now() - at > 8000) finish(); else { X.sfx('wrong', .6); toPick(); } };
  const votes = () => { const o = {}; for (const g of X.list()) if (g.vote) o[g.vote] = (o[g.vote] || 0) + 1; return o; };
  const RUN = {
    look(id) { if (picked !== id) { picked = id; X.sfx('move'); X.dirty(); } }, start: () => begin(picked), opt(key, value) { (opts[picked] ||= {})[key] = value; X.sfx('move'); X.dirty(); }, exit() { X.exit(); },
    go() { at = Math.min(at, now() + 3000); X.dirty(); }, cancel: toPick, again: () => begin(game), other: toPick,
  };
  function frame() {
    if (!phase || !canvas) return;
    if (phase === 'play' || phase === 'ready' && now() >= at) tick();
    ui.begin(); const c = ui.c;
    if (phase === 'pick') V.pick(ui, { host: true, id: picked, votes: votes(), people: able().length, opts: opts[picked] || {}, run: RUN });
    else if (phase === 'ready') V.intro(ui, A, { host: true, id: game, left: Math.max(0, at - now()), who: able(), playing: true, run: RUN });
    else if (phase === 'end') V.end(ui, A, { host: true, id: game, title: result.t, list: result.l, totals: sums(), age: now() - endAt, run: RUN });
    else {
      play.draw(c, A.t()); const dx = play.camX?.() || 0;
      spark.draw(c, dx); M.over(c, A, marks, sitters, dx);
      for (const s of sitters) if (!s.off) ui.spot('sit' + s.no, s.x - 27, s.y - 66, 54, 70, () => shoo(s));
      const sure = now() - sureAt < 2600; ui.button('quit', sure ? '정말 끝내기' : '그만하기', 570, 2, 66, 19, quit, { size: 9, color: sure ? C.red : '' });
    }
    ui.end();
  }
  // 참이면 이 키는 여기서 썼다. 새로고침과 소리 끄기는 그대로 둔다
  const GO = ['Enter', 'NumpadEnter', 'Space', 'KeyZ'], BACK = ['Escape', 'KeyX', 'Backspace'];
  function key(code, on, again) {
    if (!phase || /^F\d+$/.test(code) || code === 'KeyM') return false;
    if (phase === 'play') { if (play.key?.(code, on, again)) return true; if (on && !again && code === 'Escape') quit(); return true; }
    if (!on || again) return true;
    if (phase === 'pick') {
      const i = ORDER.indexOf(picked), move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[code];
      if (move && ORDER[i + move] && !(Math.abs(move) === 1 && Math.floor(i / 3) !== Math.floor((i + move) / 3))) RUN.look(ORDER[i + move]);
      if (GO.includes(code)) begin(picked); if (BACK.includes(code)) RUN.exit();
    } else if (phase === 'ready') { if (GO.includes(code)) RUN.go(); if (code === 'Escape') toPick(); }
    else if (phase === 'end' && now() - endAt > 900) { if (GO.includes(code)) begin(game); if (BACK.includes(code)) toPick(); }
    return true;
  }
  function state() {
    const o = { s: phase };
    if (phase === 'pick') Object.assign(o, { g: picked, w: votes(), p: able().length });
    if (phase === 'ready' || phase === 'play' || phase === 'end') Object.assign(o, { g: game, r: round, sd: seed, at: Math.round(at), o: A.o, in: phase === 'end' ? [] : crew() });
    if (phase === 'play' && play.state) o.d = play.state();
    if (phase === 'end') Object.assign(o, { e: result, t: sums() });
    return o;
  }
  return {
    open, close, tick, frame, hear, left, key, state, get on() { return !!phase; }, get song() { return !phase ? '' : phase === 'pick' || phase === 'end' ? 'lobby' : GAMES[game].song; },
    // 놀이판 위에 서 있어서 관람석에는 없는 사람
    release() { if (phase === 'play') play.release?.(); },
    away: no => phase === 'play' && !!GAMES[game].field && players.includes(no),
    // 그림 맞히기의 답은 채팅에 남기지 않는다. 참이면 여기서 먹었다
    chat: (g, text) => phase === 'play' && !!play.chat?.(g.no, text),
  };
}
/* 가리키는 손과 앉은 추랑이. 라그 화면과 구경하는 화면에 같은 모습으로 나온다 */
M.over = (c, A, marks, sitters, dx) => {
  const t = now();
  for (const m of marks) {
    const age = t - m.at, tap = Math.floor(age / 260) % 2, a = Math.min(1, age / 120, (2500 - age) / 300);
    K.put(c, 'hand', tap, m.x - dx, m.y + 2, 64, 118, .3, { alpha: a }); c.save(); c.globalAlpha *= Math.max(0, a); K.text(c, A.name(m.no), clamp(m.x - dx, 30, W - 30), m.y - 39, 8.6, C.mint, 'center'); c.restore();
  }
  for (const s of sitters) {
    const age = t - s.at, out = s.off ? (t - s.off) / 420 : 0, come = Math.min(1, age / 170);
    if (out >= 1) continue;
    const y = s.y - (1 - come * come) * 70 - Math.sin(out * Math.PI) * 26 + out * 30;
    K.person(c, A.look(s.no), s.x + out * 46, y, out ? 30 : come < 1 ? 19 : age < 320 ? 15 : 14 + Math.floor(age / 700) % 2, 1.5, { alpha: 1 - out });
    if (!out) K.text(c, A.name(s.no), s.x, s.y - 68, 8.6, C.mint, 'center');
  }
};
M.host = make;
})();
