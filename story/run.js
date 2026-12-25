/* 이야기 장면, 다음 장으로 넘어가는 조건, 엔딩의 규칙. 글과 숫자는 story/data.js, 화면은 story/ui.js,
   싸우지 않는 알림의 방은 story/rooms.js. sim.js와 show/run.js는 정해진 자리에서 G.tale의 함수를 부르기만 한다. */
(function () {
'use strict';
const D = window.DATA, T = D.STORY, SAVE = window.SHOW_SAVE;

function install(G, rng) {
  const emit = (type, extra) => G.events.push(Object.assign({ type }, extra));
  const sfx = (name, volume = 1) => emit('clash', { sfx: name, volume });
  const mine = () => G.run ? G.run.tale ||= { seen: {}, flags: {}, gate: {} } : null;   // 이 판에서 고르고 해낸 것. G.run과 함께 저장된다
  const flags = () => mine()?.flags || {};

  // ---------- 장면 ----------
  // 컷 하나: { pic, from, to, secs, sfx, lines: [[누구, 말]], ask: [{ label, set, say }] }
  // set은 이 판에 남기는 표시, say는 고른 뒤 이어지는 말. 말이나 컷은 함수로 적으면 그때의 상태를 보고 고른다.
  function play(id, after) {
    const list = typeof id === 'string' ? T.SCENES[id] : id;
    const cuts = (typeof list === 'function' ? list(flags(), G) : list || []).filter(Boolean);
    if (!cuts.length) { after?.(); return; }
    G.tale.now = { id: typeof id === 'string' ? id : '', cuts: cuts.map(c => ({ ...c, lines: (typeof c.lines === 'function' ? c.lines(flags(), G) : c.lines || []).slice() })), at: 0, line: 0, after, keep: G.state };
    G.state = 'story';
    opened();
  }
  function opened() {
    const c = G.tale.now.cuts[G.tale.now.at];
    if (c.sfx) for (const [name, volume] of [].concat(typeof c.sfx === 'string' ? [[c.sfx, .8]] : c.sfx)) sfx(name, volume);
  }
  const asking = () => { const s = G.tale.now, c = s?.cuts[s.at]; return c?.ask && !c.done && s.line >= Math.max(0, c.lines.length - 1) ? c.ask : null; };
  function next() {
    const s = G.tale.now;
    if (!s || G.state !== 'story' || asking()) return;
    const c = s.cuts[s.at];
    if (s.line + 1 < c.lines.length) { s.line++; return; }
    let at = s.at + 1;
    while (at < s.cuts.length && s.cuts[at].when && !s.cuts[at].when(flags(), G)) at++;   // 고른 것에 따라 안 나오는 컷
    if (at < s.cuts.length) { s.at = at; s.line = 0; opened(); return; }
    close();
  }
  function close() {
    const s = G.tale.now;
    G.tale.now = null; G.state = 'play';
    s.after?.();
  }
  function choose(i) {
    const list = asking(), s = G.tale.now, o = list?.[i];
    if (!o) return;
    const c = s.cuts[s.at];
    c.done = true;
    if (o.set) mark(o.set);
    o.run?.(G);
    if (o.say) { c.lines.push(...o.say); s.line++; return; }
    next();
  }
  // 남은 말은 건너뛰되, 골라야 할 것이 있으면 거기서 멈춘다.
  function skip() {
    const s = G.tale.now;
    if (!s || G.state !== 'story') return;
    for (let i = 0; i < 99 && G.tale.now === s; i++) {
      const c = s.cuts[s.at];
      if (c.ask && !c.done) { s.line = Math.max(0, c.lines.length - 1); return; }
      s.line = c.lines.length; next();
    }
  }
  function mark(set) {
    const f = mine();
    if (!f) return;
    for (const [key, value] of Object.entries(typeof set === 'string' ? { [set]: 1 } : set)) f.flags[key] = typeof value === 'number' && value > 0 ? Math.max(f.flags[key] || 0, value) : value;
  }

  // ---------- 한 판의 흐름 ----------
  const on = () => !(G.loop > 0) && !!mine();               // 방송 연장 회차에는 이야기도 조건도 없다
  const seen = id => !!SAVE.data.tale[id];
  function remember(id) { SAVE.data.tale[id] = 1; SAVE.store(); const f = mine(); if (f) f.seen[id] = 1; }
  // 장을 여는 장면. 처음이면 틀고 참을 돌려준다. 본 적이 있으면 거짓이고, 부른 쪽이 짧은 인사말을 쓴다.
  function open(after) {
    const id = D.CHAPTERS[G.chapter].hidden ? 'crown_open' : 'c' + (G.chapter + 1) + '_open';
    if (!on() || !T.SCENES[id] || seen(id)) return false;
    play(id, () => { remember(id); after(); });
    return true;
  }
  // 그 장의 이야기 방 둘에서 표시를 다 얻었는가
  const ready = e => !!e?.need && e.need.every(key => flags()[key]);
  // 보스를 이기고 나가는 길. 표시를 다 얻었으면 다음 장으로 가는 길 옆에 출구가 하나 더 열린다.
  function leave(chapter, after) {
    const id = 'c' + (chapter + 1) + '_end', list = T.SCENES[id], e = T.ENDINGS.find(q => q.need && q.chapter === chapter), way = T.EXITS[chapter];
    const fork = on() && !!way && ready(e);
    if (!on() || !list || seen(id) && !fork) { after(); return; }
    const cuts = (seen(id) ? list.slice(-1) : list).map(c => ({ ...c }));
    let out = false;
    if (fork) cuts.at(-1).ask = [{ label: way.end, run: () => { out = true; } }, { label: way.next }];
    play(cuts, () => { remember(id); if (out) end(e.id); else after(); });
  }
  // 마지막 장. 날짜 없는 예약표가 있으면 여기서 엔딩이 갈린다.
  function finale() {
    delete mine()?.flags.last;
    play('c6_end', () => { remember('c6_end'); end(flags().last === 'e7' ? 'e7' : 'e1'); });
  }
  function end(id) {
    play(id, () => {
      SAVE.data.ends[id] = (SAVE.data.ends[id] || 0) + 1; SAVE.store();
      G.state = 'win'; G.show?.finish('win', id); emit('win');
    });
  }
  // 방송실의 엔딩 모음에서 다시 볼 때
  const replay = id => play(id, () => { G.state = 'title'; });

  // ---------- 마지막 공연 ----------
  // 숨은 장은 last/data.js가 넣는다. 그 파일이 없으면 전화 알림도 오지 않는다.
  const crowned = () => !!D.CHAPTERS[D.LAST_CHAPTER + 1] && T.ENDINGS.every(e => SAVE.data.ends[e.id]);
  // 한 번 막이 올랐으면 그때 들고 간 장비가 남아 있다. 코너를 다시 고르지 않고 바로 앉을 수 있다.
  function crown() {
    window.LAST_VIEW?.load();               // 고르는 동안 큰 그림을 읽어 둔다
    const fresh = () => { G.show.startAt = D.LAST_CHAPTER + 1; G.openPick(); }, kit = SAVE.data.crownKit;
    if (!kit?.run?.stats || !D.CHAPTERS[kit.chapter]?.hidden || !kit.kept?.hammers?.every(id => D.HAMMERS[id])) { fresh(); return; }
    let same = false;
    play([{ ...T.SCENES.crown_open[0], hold: null, ask: [{ label: '저번에 쓰던 장비 그대로', run: () => { same = true; } }, { label: '장비부터 다시 고르기' }] }],
      () => { if (!same || !G.retryChapter(JSON.parse(JSON.stringify(kit)))) fresh(); });
    G.tale.now.id = 'crown_again';          // 노래는 방송실 곡 그대로 둔다
  }
  // 막이 오를 때 들고 있던 것을 남긴다. last/boss.js가 부른다.
  function kit() {
    const c = G.checkpoint;
    if (!c?.boss || !c.run || !D.CHAPTERS[c.chapter]?.hidden) return;
    const copy = JSON.parse(JSON.stringify(c));
    Object.assign(copy.run, { over: false, battery: copy.run.batteryMax, paid: 0 });
    SAVE.data.crownKit = copy; SAVE.store();
  }

  // 마지막 공연을 이겼다
  function curtain() {
    play('crown_end', () => {
      SAVE.data.crown = (SAVE.data.crown || 0) + 1; SAVE.store();
      G.state = 'win'; G.show?.finish('win', 'crown'); emit('win');
    });
  }

  // ---------- 조건 물건과 미니게임 방 ----------
  // story/gates.js와 story/rooms.js가 G.tale.parts에 제 몫을 넣는다: { hold(m), card(T), arrive(card), tick(), impact(a) }
  const parts = [];
  const first = (name, ...a) => { for (const q of parts) { const r = q[name]?.(...a); if (r) return r; } return null; };
  const all = (name, ...a) => { for (const q of parts) q[name]?.(...a); };

  // 방에 놓인 그림들. gates.js와 rooms.js가 넣고 view.js가 그린다.
  // { sheet, cell, x, y, k 크기, dir, alpha, angle, mid 가운데 기준, layer 'back' 배경 앞 | 'under' 발밑 | 'over' 앞, gone 치우기 }
  const put = o => { const q = Object.assign({ k: .5, dir: 1, alpha: 1, angle: 0, layer: 'under' }, o); G.tale.things.push(q); return q; };

  G.tale = { now: null, play, next, choose, skip, asking, mark, flags, on, seen, ready, open, leave, finale, end, replay, crowned, crown, curtain, kit, parts, things: [], put,
    clear() { G.tale.things = []; },
    hold: m => on() && !!first('hold', m), card: rules => on() ? first('card', rules) : null,
    arrive: card => all('arrive', card), impact: a => all('impact', a),
    tick() { all('tick'); if (G.tale.things.some(o => o.gone)) G.tale.things = G.tale.things.filter(o => !o.gone); } };
}
window.STORY_RUN = { install };
})();
