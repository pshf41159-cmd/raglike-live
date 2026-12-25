/* 미니게임 열둘이 함께 쓰는 틀. 알림 카드, 시작 대사, 시간, 점수, 별, 결과, 최고 기록, 방송실에서 다시 하기를 맡는다.
   놀이 하나하나는 story/games-a.js(1~3장)와 story/games-b.js(4~6장), 글과 숫자는 story/data.js, 그림은 story/view.js. */
(function () {
'use strict';
const D = window.DATA, M = D.STORY.MINI, ROOMS = D.STORY.ROOMS, SAVE = window.SHOW_SAVE;
const { swing, overlap, clamp, unit, mix, easeOut, easeIO } = window.CHAPTER_KIT;
const LOADS = window.HEAVY_SPEC.chargeThresholds;
const F = D.GROUND, SEC = 60;
const MUTE = ['skill', 'skill2', 'swap', 'mainSlot', 'maulSlot'];       // 미니게임에서는 쓰지 않는 단추
const MOVES = ['left', 'right', 'down', 'jump', 'dash', 'attack'];
const LATE = 180;       // 시간이 다 됐어도 하던 한 번은 이만큼까지 기다려 준다
const RAG = .47;        // mrag 시트에서 라그의 크기
const GIFT = ['maxhp', 'maxhp', 'corner', 'gold'];                      // 별 수마다 고르는 보상

function install(G, rng) {
  const K = G.show.kit, tools = G.show.jobs.tools, put = G.tale.put, emit = K.emit;
  const flags = () => G.tale.flags();
  const solo = () => !!G.run?.solo;
  const partner = id => id.slice(0, 2) + 'a';
  // 뒤의 방은 같은 장 앞 방에서 얻은 것이 있어야 엔딩에 쓰는 표시를 준다. 방송실에서 다시 할 때는 전에 해냈으면 된다.
  const paired = id => id[2] === 'a' || !!flags()[M[partner(id)].mark[0]] || solo() && (SAVE.data.mini[partner(id)]?.star > 1 || !!SAVE.data.mini[partner(id)]?.mark);
  const chat = (j, key) => emit('mini', { id: j.id, key });

  // ---------- 알림 카드 ----------
  const did = () => { flags(); return G.run?.tale ? G.run.tale.rooms ||= {} : {}; };
  const waiting = () => ['a', 'b'].map(s => 'c' + (G.chapter + 1) + s).find(id => ROOMS[id] && !did()[id]);   // 앞의 방부터, 할 때까지 기다린다
  const payOf = id => M.mails[id[1] === '1' ? 0 : 1];
  function card(id) {
    const r = ROOMS[id], pay = payOf(id);
    return { kind: 'tale', game: id, job: true, waves: [], room: 0, from: r.from, line: r.line, title: r.name, goal: r.goal, tip: r.tip, range: [pay[0], pay[3]], count: pay[0], gift: 'stars' };
  }

  // ---------- 놀이가 쓰는 도구 ----------
  function kit(j) {
    const p = G.player, N = j.num;
    const k = {
      G, p, F, N, j, clamp, unit, mix, easeOut, easeIO, rng,
      get t() { return j.age; }, get left() { return j.left; }, get rush() { return j.rush; },
      get hold() { return j.hold; }, get hit() { return j.hit; },       // 공격 단추를 누르고 있는지, 지금 막 눌렀는지
      has: key => !!flags()[key], paired: () => paired(j.id),
      sfx: (name, volume = 1) => emit('clash', { sfx: 'tale_' + name, volume }),
      raw: (name, volume = 1) => emit('clash', { sfx: name, volume }),
      kick: tools.kick, dust: tools.dust, stop: n => { p.stop = Math.max(p.stop || 0, n); },
      put: (sheet, cell, x, y, o) => put({ sheet, cell, x, y, ...o }),
      word: (text, x, y, size, o) => put({ text, x, y, size, layer: 'over', ...o }),
      // 여러 틱에 걸친 일. 순서 함수(function*)를 받아 한 틱에 한 걸음씩 나아간다
      run(make) { const r = { it: make() }; j.runs.push(r); return r; },
      *wait(n) { while (n-- > 0) yield; },
      *glide(o, to, n, ease = easeIO) {
        const from = {};
        for (const key in to) from[key] = o[key];
        for (let i = 1; i <= n; i++) { const e = ease(i / n); for (const key in to) o[key] = mix(from[key], to[key], e); yield; }
      },
      *arc(o, x, y, n, high, spin = 0) {
        const x0 = o.x, y0 = o.y;
        for (let i = 1; i <= n; i++) { const q = i / n; o.x = mix(x0, x, q); o.y = mix(y0, y, q) - high * 4 * q * (1 - q); o.angle += spin; yield; }
      },
      // 칸을 차례로 넘기고 사라지는 그림
      fx(sheet, cells, x, y, o = {}) {
        const q = k.put(sheet, cells[0], x, y, { layer: 'over', ...o });
        k.run(function* () { for (const c of cells) { q.cell = c; yield* k.wait(o.per || 4); } q.gone = true; });
        return q;
      },
      // 던져진 물건. floor에 닿거나 n틱이 지나면 끝난다
      toss(o, vx, vy, { g = .34, spin = 0, floor = null, n = 240, then = null } = {}) {
        return k.run(function* () {
          for (let i = 0; i < n; i++) {
            o.x += vx; o.y += vy; vy += g; o.angle += spin;
            if (floor != null && vy > 0 && o.y >= floor) { o.y = floor; break; }
            yield;
          }
          if (then) then(o); else o.gone = true;
        });
      },
      fade(o, n = 14) { k.run(function* () { yield* k.glide(o, { alpha: 0 }, n); o.gone = true; }); },
      // 추랑이 하나. be는 평소 칸, act는 잠깐 짓는 자세
      actor(sheet, cell, x, o) {
        const a = k.put(sheet, cell, x, F, { shade: 38, ...o });
        let base = [sheet, cell], left = 0;
        a.be = (c, s = base[0]) => { base = [s, c]; if (!left) [a.sheet, a.cell] = base; return a; };
        a.act = (c, n = 40, s = base[0]) => { [a.sheet, a.cell] = [s, c]; left = n; return a; };
        a.beat = () => { if (left > 0 && !--left) [a.sheet, a.cell] = base; };
        a.busy = () => left > 0;
        j.cast.push(a);
        return a;
      },
      step2: (a, cells, per = 7) => { a.cell = cells[Math.floor(j.age / per) % cells.length]; },
      // 라그의 특별한 자세. null이면 원래 라그로 돌아간다
      pose(cell, o = {}) {
        if (cell == null) { if (j.pose) j.pose.gone = true; j.pose = null; p.hidden = false; return; }
        if (!j.pose) j.pose = put({ sheet: 'mrag', x: p.x, y: p.y, k: RAG, layer: 'over', shade: 44 });
        Object.assign(j.pose, { cell, dx: 0, face: 0, ...o });
      },
      // 망치가 지금 이 상자에 닿았는가. 휘두름마다 한 번
      struck(o, box) { const s = swing(G); if (!s || o.lastSwing === s.key || !overlap(s, box)) return null; o.lastSwing = s.key; return s; },
      slam: () => p.landAt === G.frame && G.quake === 14,               // 내려찍어 막 땅에 닿은 틱
      level: () => LOADS.filter(n => p.charge >= n).length,             // 지금까지 모은 힘 0~3
      // 라그가 지나갈 수 없는 물건. 위로는 넘어간다
      wall(x0, x1, high) {
        if (p.y < F - high || p.x < x0 - 9 || p.x > x1 + 9) return;
        p.x = p.x < (x0 + x1) / 2 ? x0 - 9 : x1 + 9; if (!p.dash) p.vx = 0;
      },
      // 추랑이의 한마디. 같은 말은 잠깐 쉬었다가 나온다
      call(key, who, now = false) {
        const text = j.room.calls[key];
        if (!text || j.age - (j.said[key] ?? -999) < (now ? 60 : 420) || !now && j.age - j.wordAt < 76) return;
        j.said[key] = j.wordAt = j.age;
        j.words = { text, who, t: 0, life: 88 };
      },
      add(n, x, y, note = '') {
        j.score = Math.max(0, j.score + n); j.popAt = j.age;
        K.say((note ? note + ' ' : '') + (n > 0 ? '+' : '') + n, clamp(x, 60, 620), y, n < 0 ? '#ee9383' : n >= 40 ? '#eac580' : '#f4ecd8', 48);
      },
      gain(n) { j.score += n; },                                          // 말없이 쌓이는 점수
      say: (text, x, y, color = '#f4ecd8') => K.say(text, x, y, color, 40),
      good() { if (j.age - j.goodAt > 200) { j.goodAt = j.age; chat(j, 'good'); } },
      bad() { if (j.age - j.badAt > 200) { j.badAt = j.age; chat(j, 'bad'); } },
      special() { if (!j.special) { j.special = true; claim(j); } },
      finish(n = 60) { if (!j.quit) j.quit = n; },
    };
    return k;
  }
  // 엔딩에 쓰는 표시를 챙긴다. 특별 행동은 그 자리에서, 별 둘은 끝날 때
  function claim(j) {
    const [key, name] = j.num.mark, can = paired(j.id);
    if (j.claimed || can && flags()[key]) return;
    j.claimed = true;
    if (can && !solo()) { G.tale.mark(key); j.got = true; }
    emit('gate', { text: name, sub: solo() ? '다시 하기라서 구경만' : can ? '챙겼다' : '짝이 없어서 못 챙겼다' });
  }

  // ---------- 한 판 ----------
  function start(j, c) {
    const id = c.game, r = ROOMS[id], n = M[id];
    G.layout = { width: 680, plats: [], pads: [], bare: true };
    G.gadgets = [];
    Object.assign(j, { id, room: r, num: n, silent: true, phase: 'talk', age: 0, at: 0, left: n.secs * SEC, score: 0, star: 0, starAt: -99, popAt: -99, goodAt: -999, badAt: -999,
      special: false, got: false, rush: false, late: 0, quit: 0, lit: 0, record: false, past: SAVE.data.mini[id] || null,
      runs: [], cast: [], words: null, said: {}, wordAt: -99, raw: {}, hold: false, hit: false, was: true, pose: null });
    j.kit = kit(j);
    j.play = window.STORY_GAMES[id](j.kit);
    if (solo()) return;
    G.talk = { lines: (id[2] === 'b' && paired(id) && r.introMark || r.intro).slice(), at: 0, after: null };
    G.state = 'talk';
  }
  function advance(j) {
    for (const r of j.runs.slice()) if (r.it.next().done) r.off = true;
    j.runs = j.runs.filter(r => !r.off);
    for (const a of j.cast) a.beat();
    j.cast = j.cast.filter(a => !a.gone);
    if (j.words && ++j.words.t > j.words.life) j.words = null;
  }
  function step(j) {
    G.donateT = Math.max(G.donateT, 120);                               // 후원 띠가 놀이를 가리지 않게 미룬다
    if (j.phase === 'talk') { j.phase = 'on'; j.kit.sfx('m_call', .8); chat(j, 'start'); }
    j.age++; j.at++;
    if (j.phase === 'on') {
      if (j.left > 0) j.left--;
      if (j.left === M.rush) { j.rush = true; j.kit.sfx('m_hurry', .8); chat(j, 'rush'); j.play.rush?.(); }
      advance(j);
      j.play.step();
      const s = j.num.star.filter(q => j.score >= q).length;
      if (s > j.star) { j.star = s; j.starAt = j.age; j.kit.sfx('m_star', .8); }
      if (j.quit && !--j.quit || !j.left && !(j.play.busy?.() && ++j.late < LATE)) close(j);
    } else if (j.phase === 'stars') { advance(j); ceremony(j); }
    if (j.pose) { const p = G.player, o = j.pose; o.x = p.x + o.dx; o.y = o.floor = p.y; o.dir = o.face || p.facing; p.hidden = true; }
  }
  function close(j) {
    const p = G.player, d = SAVE.data.mini, old = d[j.id];
    j.phase = 'stars'; j.at = 0; j.words = null; j.left = 0;
    if (j.pose && ![6, 7, 11].includes(j.pose.cell)) j.kit.pose(null);    // 하던 동작은 멈춘다. 의자에 앉은 것 같은 마무리는 그대로 둔다
    j.play.end?.();
    j.record = !!old && j.score > old.score;
    if (j.star > 1) claim(j);
    d[j.id] = { score: Math.max(j.score, old?.score || 0), star: Math.max(j.star, old?.star || 0), mark: old?.mark || j.special ? 1 : 0 };
    SAVE.store();
    if (!j.pose && p.onGround && (j.star > 2 || !j.star)) j.kit.pose(j.star ? 16 : 17);
    j.kit.sfx(j.star ? 'm_claps' : 'm_murmur', .8);
    chat(j, j.record ? 'record' : j.star > 2 ? 'top' : j.star ? 'good' : 'zero');
  }
  // 별이 하나씩 박히고 나서 결과 대사
  function ceremony(j) {
    if (j.lit < j.star && j.at >= 30 + j.lit * 20) { j.lit++; j.litAt = j.at; j.kit.sfx('m_star'); j.kit.kick(1, .5, .6); }
    if (j.at !== 30 + j.star * 20 + (j.star ? 40 : 34)) return;
    if (solo()) { over(j.id); return; }
    const r = j.room;
    G.talk = { lines: [...(j.star > 2 ? r.best : j.star > 1 ? r.good : r.low), ...(j.got ? r.mark : [])], at: 0, after: () => settle(j) };
    G.state = 'talk';
  }
  function settle(j) {
    did()[j.id] = 1;
    j.count = payOf(j.id)[j.star];
    G.mail.card.gift = GIFT[j.star];
    tools.wrap(j);
    G.clearTimer = 40;      // 결과는 이미 봤다. 바로 보상으로
  }
  G.show.jobs.add('tale', { start, step, after(j) { advance(j); } });
  G.tale.parts.push({ card: () => { const id = waiting(); return id ? card(id) : null; } });

  // ---------- 방송실에서 하나만 다시 하기. 하던 방송의 저장과 보상에는 손대지 않는다 ----------
  // leave(놀이, 나가기): 화면을 넘기는 쪽이 받아서 알맞은 때에 나가기를 부른다
  let leave = null;
  G.tale.arcade = (id, go) => { leave = go || null; G.debug.solo(+id[1] - 1, card(id)); };
  function over(id) {
    const out = () => { G.player.hidden = false; G.job = null; G.run = null; G.mail = null; G.tale.clear(); G.state = 'title'; };
    if (leave) leave(id, out); else out();
  }
  G.tale.soloOver = () => over(G.job?.id);
  // 해 본 놀이만 목록에 나온다
  G.tale.minis = () => Object.keys(ROOMS).map(id => ({ id, name: ROOMS[id].name, chapter: +id[1], mark: M[id].mark[1], best: SAVE.data.mini[id] || null }));

  // ---------- 입력. 놀이마다 쓰지 않는 단추를 빼고 라그에게 넘긴다 ----------
  G.tale.keys = input => {
    const j = G.job;
    if (j?.kind !== 'tale') return input;
    j.hit = j.age > 8 && (!!input.attack && !j.was || !!input.taps?.has('attack'));   // 대사를 넘기던 손은 세지 않는다
    j.hold = !!input.attack; j.was = j.hold;
    const out = { ...input, taps: new Set(input.taps) };
    const list = j.phase === 'on' ? [...MUTE, ...(j.play.mute || [])] : [...MUTE, ...MOVES];
    for (const key of list) { out[key] = false; out.taps.delete(key); }
    return out;
  };
}
window.STORY_ROOMS = { install };
})();
