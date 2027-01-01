/* 미니게임의 시청자 쪽. 라그 화면이 알려 준 형편(state)대로 같은 화면을 띄우고, 내 판을 움직이고, 구경할 때 할 일을 단추로 보여 준다.
   시각은 라그 화면의 시계에 맞춘다. 두 화면이 같은 순간에 시작하고 끝나야 하기 때문이다. */
(function () {
'use strict';
const M = window.MINI, { ORDER, GROUPS, GAMES, ACTS, TEXT } = M.DATA, K = M.kit, V = M.views, { now, clamp } = K;
const make1 = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
// 손가락으로 할 때 쓰는 단추의 이름. 적지 않은 단추는 감춘다
const PAD = { '': { ArrowLeft: '◀', ArrowRight: '▶', ArrowDown: '▼', Space: '점프', KeyZ: '밀기', KeyF: 'F' }, blocks: { ArrowLeft: '◀', ArrowRight: '▶', ArrowDown: '▼', KeyC: '맡기기', KeyZ: '놓기', Space: '돌리기' }, jump: { ArrowLeft: '◀', ArrowRight: '▶', Space: '점프' }, statue: { Space: '걷기' }, hide: { ArrowLeft: '◀', ArrowRight: '▶', ArrowDown: '▼', Space: '▲' },
  dodge: { ArrowLeft: '◀', ArrowRight: '▶', Space: '점프' }, bomb: { ArrowLeft: '◀', ArrowRight: '▶', ArrowDown: '▼', Space: '▲' },
  skip: { Space: '점프' }, paint: { ArrowLeft: '◀', ArrowRight: '▶', ArrowDown: '▼', Space: '▲' }, freeze: { ArrowLeft: '◀', ArrowRight: '▶', ArrowDown: '▼', KeyC: '▲', Space: '얼음' }, maze: { ArrowLeft: '◀', ArrowRight: '▶', ArrowDown: '▼', Space: '▲' }, cham: { ArrowLeft: '◀ 왼쪽', ArrowRight: '오른쪽 ▶' },
  hurdle: { Space: '점프' }, p2048: { ArrowLeft: '◀', ArrowRight: '▶', ArrowDown: '▼', Space: '▲' }, snake: { Space: '달리기' }, bomber: { ArrowLeft: '◀', ArrowRight: '▶', ArrowDown: '▼', KeyC: '▲', Space: '폭탄' } };

/* J: send(배열) 한 번 보낸다, post(배열, 밀리초, 못 갔을 때) 라그 화면의 답이 올 때까지 보낸다, me(), name(no), look(no), talk(no) 지금 하고 있는 말, people(), effect(경로, 크기), deck() 노래를 틀 소리 장치 {ctx, out}(노래를 껐으면 null), tip(글), changed() 옆 칸을 다시 그린다, canvas, dock 단추가 들어갈 자리, pad 손가락 단추들, padBox 그 틀, focusChat() */
function make(J) {
  let st = { s: '' }, play = null, made = 0, began = false, watch = false, aim = '', marks = [], sitters = [], veils = [], rests = {}, off = null, best = 1e9, pings = 0, pingAt = 0, endAt = 0, vote = '', tab = 0, sat = false, padFor = null, ready3 = 0, bet = -1;
  const spark = K.sparks(), clock = () => now() + (off ?? 0), game = () => GAMES[st.g], live = () => st.s === 'play' || st.s === 'ready' && clock() >= st.at;
  const joined = () => !!game() && (game().open || st.s === 'ready' ? !watch : (st.in || []).includes(J.me()));
  const A = {
    host: false, spark, get me() { return J.me(); }, get play() { return joined(); }, get o() { return st.o || {}; }, get seed() { return st.sd; }, get round() { return st.r; }, get ui() { return ui; }, get P() { return ui.P; },
    talk: no => J.talk(no), t: () => clock() - st.at, now: clock, gap: () => 0, players: () => st.in || [], people: J.people, name: no => (no ? K.short(J.name(no), 10) : TEXT.rag), look: no => { const s = A.team(no), l = J.look(no) || K.PLAIN, o = s < 0 ? l : K.teamed(l, s); return st.cr?.includes(no) ? K.crowned(o) : o; },
    team: no => (st.tm ? st.tm.findIndex(l => l.includes(no)) : -1), mate: (a, b = J.me()) => { const s = A.team(a); return a !== b && s >= 0 && s === A.team(b); }, watchers: () => 0,
    deck: () => J.deck?.() || null, sfx: (n, v = 1) => J.effect('mini/' + n, v), loud: (n, v = 1) => J.effect('mini/' + n, v), send: (...a) => J.send(['M', 'g', st.r, ...a]), tip: J.tip, chat: J.focusChat, field: K.writer(() => J.canvas),
  };
  const ui = K.screen(J.canvas, {
    down(x, y, e) { if (!live() || !play) return; if (idle()) { aimed(x, y); return; } play.down?.(x, y, e); },
    move(x, y) { if (live()) play?.move?.(x, y); }, up(x, y) { if (live()) play?.up?.(x, y); }, right(x, y) { if (live() && !idle()) play?.right?.(x, y); }, off: () => play?.out?.(), deny: () => A.sfx('wrong', .5), wheel: dy => live() && !!play?.wheel?.(dy),
  });
  const acts = () => (play?.acts || game()?.acts || []);
  // 놀이에 끼지 않았거나, 끼었지만 먼저 끝났다. 이때는 구경하면서 돕거나 방해할 수 있다
  const idle = () => live() && !!play && (!joined() || !!play.free?.(J.me()));

  // ---------- 시계 ----------
  function ping() { pings--; pingAt = now(); J.send(['M', 'c', Math.round(pingAt * 10) / 10]); }
  function pong(o) { const rtt = now() - o.t; if (!(rtt >= 0 && rtt < 5000)) return; if (rtt < best * 1.15 + 12) { best = Math.min(best, rtt); off = o.h + rtt / 2 - now(); } }

  // ---------- 소식 ----------
  function state(o) {
    const was = st; st = o;
    if (off === null && Number.isFinite(o.h)) off = o.h + 270 - now();
    if (o.s && !was.s) { pings = 4; K.load(['cards', 'cards2', 'cards3', 'cards4', 'cards5', 'cards6', 'cards7', 'cards8', 'cards9', 'cards10', 'cards11', 'cards12', 'bg_pick', 'rag', 'hand', 'puff', 'cup', 'crown']); for (const n of M.DATA.SOUNDS) A.sfx(n, 0); if (watch) J.post(['M', 'j', 0]); }      // 소리는 미리 읽어 둔다
    // 화면이 바뀌거나 후보가 바뀌면 투표는 처음부터다. 라그 쪽도 그때 비운다
    if (o.s !== was.s || String(o.c?.x) !== String(was.c?.x)) { vote = ''; endAt = now(); if (o.s === 'pick' && GAMES[o.g]) tab = V.groupOf(o.g); }
    if ((o.s === 'ready' || o.s === 'play') && GAMES[o.g]) {
      if (made !== o.r) {
        clean(); made = o.r; began = false; rests = {}; sat = false; bet = -1; if (o.s === 'ready') { pings = 3; best *= 1.4; }
        K.load([...M.GAMES[o.g].art, V.BACK[o.g], 'hand', 'puff', 'cloud']); play = M.GAMES[o.g].make(A);
      }
      if (o.d) play.state?.(o.d);
    } else { clean(); made = 0; }
    J.canvas.hidden = !o.s;
    begin(); paint(); if (['s', 'g', 'r', 'in'].some(k => String(was[k]) !== String(o[k]))) J.changed();
  }
  function clean() { play?.stop?.(); A.field(null); play = null; marks = []; sitters = []; veils = []; spark.clear(); }
  function begin() { if (!began && play && live()) { began = true; play.start?.(); if (A.t() < 900) A.sfx('whistle', .6); } }
  function told(o) {
    if (o.k === 'mc') { pong(o); return true; }
    if (o.k === 'ma') {
      if (o.w === 'busy') { J.tip(o.i === 'sit' ? '지금은 앉을 자리가 없어요.' : '지금은 할 수 없어요. 잠깐 뒤에 해 보세요.'); if (o.i === 'sit') sat = false; }
      rests[o.i] = now() + (+o.c || 0); paint(); return true;
    }
    if (o.k !== 'mf' && o.k !== 'mt') return false;
    if (o.r !== st.r || !play) return true;
    if (o.m) { marks = marks.filter(m => m.no !== o.m[0]); marks.push({ no: o.m[0], x: +o.m[1], y: +o.m[2], at: now() }); }
    if (o.w) { sitters = sitters.filter(s => s.no !== o.w[0]); sitters.push({ no: o.w[0], x: +o.w[1], y: +o.w[2], at: now(), off: 0 }); }
    if (o.f) { veils = veils.filter(v => v.no !== o.f[0]); veils.push({ no: o.f[0], y: +o.f[1] || 180, d: o.f[2] < 0 ? -1 : 1, at: now() }); }
    if (o.u !== undefined) for (const s of sitters) if (s.no === o.u && !s.off) s.off = now();
    if (o.d) { if (o.k === 'mf') play.fast?.(o.d); else play.told?.(o.d); }
    return true;
  }

  // ---------- 구경하는 사람의 단추 ----------
  const root = J.dock, join = make1('button', 'mini-act join'), all = {};
  join.onclick = () => { watch = !watch; J.post(['M', 'j', watch ? 0 : 1]); paint(); J.changed(); };
  root.append(join);
  for (const [id, o] of Object.entries(ACTS)) {
    const b = make1('button', 'mini-act'), bar = make1('i', 'cool'); b.append(make1('b', '', o.name), make1('span', '', o.line), bar); b.hidden = true;
    b.onclick = () => { if (rest(id) > 0) return; if (o.aim) { aim = id; paint(); J.tip('화면에서 자리를 누르세요.'); } else use(id); };
    root.append(b); all[id] = { b, bar };
  }
  const rest = id => Math.max(0, (rests[id] || 0) - now());
  function use(id, x, y) {
    if (!idle() || !acts().includes(id) || rest(id) > 0) return false;
    const [wx, wy] = x === undefined ? [] : id !== 'sit' && play.toWorld?.(x, y, id) || [x, y];   // 앉는 자리만은 라그 화면 안의 자리다
    if (!J.post(['M', 'a', id, ...(x === undefined ? [] : [Math.round(wx), Math.round(wy)])], 5000, () => { rests[id] = 0; paint(); })) return false;
    rests[id] = now() + ACTS[id].cool; paint(); return true;
  }
  function aimed(x, y) { const list = acts(), id = list.includes(aim) ? aim : list.find(n => ACTS[n].aim); if (id && !use(id, x, y)) A.sfx('wrong', .4); }
  let sig = '';
  function paint() {
    const open = !!st.s, can = idle(), list = can ? acts() : [], playing = st.s === 'play' && joined() && !can, key = [open, can, watch, aim, list, playing, st.s, st.g].join();
    root.hidden = !open;
    if (key !== sig) {
      sig = key;
      const mid = st.s === 'play' && !game()?.open;
      join.textContent = ''; join.append(make1('b', '', watch ? '같이 하기' : '구경만 하기'), make1('span', '', watch ? (mid ? '다음 판부터 함께해요' : '지금부터 함께해요') : game() && !game().acts.length ? '하지 않고 보기만 해요' : '구경하면서 돕거나 방해할 수 있어요')); join.hidden = playing && mid;
      for (const id in all) { all[id].b.hidden = !list.includes(id); all[id].b.classList.toggle('on', ACTS[id].aim && (list.includes(aim) ? aim : list.find(n => ACTS[n].aim)) === id); }
      pad();
    }
    for (const id of list) { const left = rest(id), o = all[id]; o.b.classList.toggle('cold', left > 0); o.bar.style.transform = 'scaleX(' + (left > 0 ? clamp(1 - left / ACTS[id].cool, 0, 1) : 1) + ')'; }
  }
  function pad() {
    const want = !st.s ? null : live() && joined() && PAD[st.g] ? st.g : '';
    if (want === padFor) return;
    padFor = want; J.padBox.classList.toggle('off', want === '');                       // 키를 쓰지 않는 놀이에서는 화면을 가리지 않게 치운다
    for (const b of J.pad) { b.dataset.name ??= b.textContent; const names = want === null ? null : PAD[want]; b.hidden = !!names && !names[b.dataset.key]; b.textContent = names?.[b.dataset.key] || b.dataset.name; }
  }

  // ---------- 투표 ----------
  // 보이는 놀이 가운데 하나에 투표한다. 한 번 더 누르면 거둔다
  const shown = () => (st.s === 'pick' ? GROUPS[tab][1] : st.s === 'vote' ? st.c?.x || [] : []);
  function choose(id) { if (!shown().includes(id)) return; vote = vote === id ? '' : id; J.post(['M', 'v', id, vote ? 1 : 0]); A.sfx('move', .8); }

  // ---------- 매 장 ----------
  let paintAt = 0;
  function frame() {
    if (!st.s) return false;
    const c = ui.c, t = now();
    if (pings > 0 && t - pingAt > 420) ping();
    if (!began && play && live()) { begin(); J.changed(); }
    if (t - paintAt > 120) { paintAt = t; paint(); }
    if (st.s === 'ready') { const n = Math.ceil((st.at - clock()) / 1000); if (n !== ready3) { ready3 = n; if (n > 0 && n < 4) A.sfx('ready', .7); } }
    ui.begin();
    const run = { look: choose, tab(i) { if (tab !== i) { tab = i; A.sfx('move', .6); } } }, cup = st.c?.i === undefined ? null : { n: st.c.n, i: st.c.i, left: (st.c.u || 0) - clock() };
    if (st.s === 'pick') V.pick(ui, { host: false, id: vote || (GAMES[st.g] ? st.g : ORDER[0]), tab, votes: st.w || {}, mine: vote, people: +st.p || 0, opts: {}, best: st.bt || '', run });
    else if (st.s === 'cup') V.cup(ui, A, { host: false, n: st.c?.n || 5, team: !!st.c?.t, kind: st.c?.q || 0, people: 0, who: J.people(), run });
    else if (st.s === 'vote' && cup) V.vote(ui, A, { host: false, ids: shown().filter(id => GAMES[id]), votes: st.w || {}, mine: vote, left: cup.left, cup, totals: st.t || [], run });
    else if (st.s === 'crown' && cup) V.crown(ui, A, { host: false, totals: st.t || [], team: st.ty, awards: st.aw, n: cup.n, age: t - endAt, run });
    else if (st.s === 'end' && st.e) V.end(ui, A, { host: false, id: st.g, title: st.e.t, list: st.e.l || [], totals: st.t || [], age: t - endAt, best: st.e.b, right: st.e.w, streak: st.e.sk, team: st.e.tm, cup, run });
    else if (!play) K.back(c, 'bg_pick');
    else if (!live()) V.intro(ui, A, { host: false, id: st.g, left: Math.max(0, st.at - clock()), who: st.in || [], playing: !watch, bet, cup, run: { ...run, bet(no) { if (bet === no) return; bet = no; J.post(['M', 'b', st.r, no]); A.sfx('move', .8); } } });
    else {
      play.tick?.(A.t()); play.draw(c, A.t()); const dx = play.camX?.() || 0; spark.draw(c, dx);
      marks = marks.filter(m => t - m.at < 2500); sitters = sitters.filter(s => !s.off || t - s.off < 420); for (const s of sitters) if (!s.off && t - s.at > M.DATA.SIT.stay + 600) s.off = t;
      M.over(c, A, marks, idle() ? sitters : [], dx, play); veils = veils.filter(v => t - v.at < M.VEIL); M.veils(c, A, veils, ui, idle() ? null : v => { veils = veils.filter(q => q !== v); A.sfx('cloud', .7); });
      if (idle()) K.text(c, joined() && !game().open ? '먼저 끝났어요' : '구경하고 있어요', 634, 15.5, 9.4, K.C.mint, 'right', .2);
    }
    ui.end();
    return true;
  }
  // 참이면 여기서 쓴 키다. 놀이에 쓰지 않는 키는 관람석의 추랑이가 받는다
  function key(code, on, again, touch) {
    if (!st.s) return false;
    if (live() && play && joined() && !play.free?.(J.me()) && play.key?.(code, on, again, touch)) return true;
    const n = /^(?:Digit|Numpad)(\d)$/.exec(code);                                 // 0은 열 번째
    if (!n || !shown().length) return false;
    if (on && !again) choose(shown()[(+n[1] + 9) % 10]);
    return true;
  }
  function status() {
    const o = game(), k = (st.in || []).length;
    if (st.s === 'cup') return { title: '미니게임 대회', sub: '라그가 대회를 준비하고 있어요.' };
    if (st.s === 'vote') return { title: '미니게임 대회', sub: '다음 놀이를 투표로 정해요. 숫자 키 1~3으로도 할 수 있어요.' };
    if (st.s === 'crown') return { title: '미니게임 대회', sub: '모두 수고했어요.' };
    if (st.s === 'pick' || !o) return { title: '미니게임', sub: '하고 싶은 놀이에 투표해 주세요. 숫자 키로도 할 수 있어요.' };
    if (st.s === 'end') return { title: o.name, sub: st.c ? '곧 다음으로 넘어가요.' : '라그가 다음 놀이를 고르고 있어요.' };
    if (!live()) return { title: o.name, sub: watch ? '이번 판은 구경해요.' : '곧 시작해요.' };
    return { title: o.name, sub: idle() ? (acts().length ? '단추를 눌러 돕거나 방해할 수 있어요.' : '구경하고 있어요.') : k > 1 ? '라그와 추랑이 ' + k + '명이 하고 있어요.' : V.todo(st.g, 'all', st.o) };
  }
  return {
    state, told, frame, key, status, get on() { return !!st.s; },
    hint: () => (!game() || st.s === 'pick' || st.s === 'end' || idle() ? null : [game().name, st.o?.mode === 'one' && game().one ? game().one : V.todo(st.g, 'all', st.o)]),
    away: no => st.s === 'play' && !!game()?.field && (st.in || []).includes(no),
    // 다시 들어왔을 때: 구경만 하겠다고 해 두었으면 다시 알린다
    again() { if (watch) J.post(['M', 'j', 0]); pings = Math.max(pings, 2); },
    reset() { clean(); st = { s: '' }; made = 0; off = null; best = 1e9; vote = ''; J.canvas.hidden = true; sig = ''; paint(); pad(); },
    release() { play?.release?.(); }, get chatty() { return st.s === 'play' && !!game()?.chat; },
    // 노래는 계속 흐르게 두고 소리만 끈다(의자 뺏기)
    get quiet() { return st.s === 'play' && !!play?.quiet?.(); },
  };
}
M.guest = make;
})();
