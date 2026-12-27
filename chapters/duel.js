/* 2~6장 보스가 함께 쓰는 틀. 기술은 한 틱마다 한 걸음 나아가는 순서 함수(function*)로 적는다.
   보스마다의 규칙은 bath.js, air.js, sea.js, photo.js, clock.js. 숫자는 data.js. 그림은 view.js. */
(function () {
'use strict';
const D = window.DATA, C = window.GAME_CONFIG, N = D.DUEL.common;
const W = 640, F = 312;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const unit = v => clamp(v, 0, 1), mix = (a, b, k) => a + (b - a) * k;
const easeOut = k => 1 - Math.pow(1 - unit(k), 3), easeIO = k => { k = unit(k); return k * k * (3 - 2 * k); };
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// ---------- 라그의 망치가 지금 닿는 자리 ----------
// 휘두름 하나마다 물건 하나를 한 번만 친다. 졸개 방과 보스전이 함께 쓴다.
function swing(G) {
  const p = G.player, a = p.attack;
  if (!a || a.holding) return null;
  if (a.landed) return a.t <= a.def.wind + 2 ? { key: a, x: p.x - 62, y: p.y - 30, w: 124, h: 38, dir: p.facing, level: 1, slam: true } : null;
  if (a.t < a.def.wind || a.t >= a.def.wind + a.def.active) return null;
  const r = a.def.reach + 6;
  return { key: a, x: p.facing > 0 ? p.x - 12 : p.x - r, y: p.y - p.h - 34, w: r + 12, h: p.h + 42, dir: p.facing, level: a.level, slam: false };
}
function struck(G, o, box) {
  const s = swing(G);
  if (!s || o.lastSwing === s.key || !overlap(s, box)) return null;
  o.lastSwing = s.key;
  return s;
}
window.CHAPTER_KIT = { swing, struck, overlap, clamp, unit, mix, easeOut, easeIO, W, F };
window.DUELS = window.DUELS || {};

function install(G, rng) {
  const mine = {}, keep = {};
  let m = null, b = null, p = null, rule = null;
  const emit = (type, extra) => G.events.push(Object.assign({ type }, extra));
  const sfx = (name, volume = 1) => { if (!m?.scene?.skip) emit('clash', { sfx: name, volume }); };
  const kick = (mass = 1, vertical = .6, dir = 1) => { if (!m?.scene?.skip) emit('huntKick', { dir, mass, vertical }); };
  const dust = (x, big = false, y = F) => G.fx.push({ type: 'dust', x, y, t: big ? 18 : 14, life: big ? 18 : 14, big });
  const stop = n => { m.stop = Math.max(m.stop || 0, n); };
  const say = text => { m.say = { text, at: m.t }; };
  const tough = () => (G.hard ? N.hard : 1) * (1 + N.loop * (G.loop || 0));

  // ---------- 그림에 넘기는 것 ----------
  // fx: 효과 시트의 이어지는 칸. at은 태어난 틱.
  function fx(sheet, from, n, x, y, dir = 1, opt = {}) {
    const e = Object.assign({ sheet, from, n, x, y, dir, at: m.t, fps: 18, k: 1, ground: true }, opt);
    m.fx.push(e);
    return e;
  }
  // prop: 날아다니거나 놓여 있는 물건. hurt가 있으면 라그가 닿았을 때 한 번 다친다.
  function prop(sheet, cell, opt = {}) {
    const q = Object.assign({ sheet, cell, x: 0, y: F, dir: 1, vx: 0, vy: 0, g: 0, k: 1, life: 1e9, w: 26, h: 24, alpha: 1, at: m.t, hold: opt.still || 0 }, opt);
    m.props.push(q);
    return q;
  }
  const drop = q => { const i = m.props.indexOf(q); if (i >= 0) m.props.splice(i, 1); };

  // ---------- 맞고 때리기 ----------
  const ragBox = () => ({ x: p.x - 9, y: p.y - p.h + 6, w: 18, h: p.h - 6 });
  function hurt(dmg, from = b.x, shove = 0) {
    if (m.scene || m.ending) return false;
    const hit = G.debug.hurtPlayer(dmg, from, b);
    if (hit) {
      m.hurts++; m.streak = 0;
      if (shove) m.shove = { v: shove, t: 16 };
    }
    return hit;
  }
  // 보스 몸을 기준으로 한 칸. dx는 바라보는 쪽이 앞이다.
  function near(w, h, dx = 0, dy = 0) {
    return overlap({ x: b.x + b.dir * dx - w / 2, y: b.y - h + dy, w, h }, ragBox());
  }
  function bump(dmg, w, h, { dx = 0, dy = 0, shove = 0 } = {}) {
    if (m.touched || !near(w, h, dx, dy)) return false;
    if (!hurt(dmg, b.x, shove)) return false;
    m.touched = true;
    return true;
  }
  const strength = i => i.level ? [.9, 1, 1.25, 1.5][i.level] : i.finished ? .7 : i.plunge || i.slam ? .8 : .45;
  // 규칙을 풀었을 때의 큰 피해. 어디서 불러도 되고, 체력이 바닥나면 다음 장면으로 넘어간다.
  function big(frac, x = b.x, y = b.y - 46, opt = {}) {
    if (m.scene || m.ending || b.hp <= 0) return;
    const n = Math.max(1, Math.round(b.max * frac * (opt.power ?? 1) / tough()));
    m.crit = { t: m.t, at: m.t, x, y, n }; m.lastBig = m.t; m.bigs++; m.poke = 0;
    stop(opt.stop ?? N.stop);
    sfx('crit', opt.volume ?? .9);
    kick(1.35, opt.vertical ?? .7, opt.dir || 1);
    m.raw = n;
    G.debug.damageFoe(b, 1, 0, 0);
    m.raw = 0;
  }

  // 규칙과 상관없이 정해진 만큼만 깎는다.
  function nick(frac) {
    if (m.scene || m.ending || b.hp <= 0) return;
    m.raw = Math.max(1, Math.round(b.max * frac / tough()));
    G.debug.damageFoe(b, 1, 0, 0);
    m.raw = 0;
  }

  mine.takeHit = function (f, dmg) {
    if (m.raw) return m.raw;
    if (m.scene || m.ending) return 0;
    const a = p.attack, src = G.hitSrc;
    const info = { x: p.x, dir: p.facing, level: 0, finished: false, air: !p.onGround, power: 1, side: Math.sign(p.x - b.x) || -p.facing };
    if (src === 'pogo') info.plunge = true;
    else if (!src && a && !a.landed && a.hitTargets?.has(f)) {
      Object.assign(info, { swing: true, level: a.level || 0, finished: !!a.finished });
      info.power = clamp(dmg / Math.max(1, a.def.dmg), ...N.power);
    } else if (!src && !a && p.onGround && p.landAt === G.frame) info.slam = true;
    else { info.skill = true; info.echo = src === 'echo' || !!G.hitBy?.auto; }
    let frac = rule.hit?.(info);
    if (m.scene || m.ending) return 0;
    if (typeof frac === 'object' && frac) {       // { big: 비율 }
      const n = Math.max(1, Math.round(b.max * frac.big * info.power / tough()));
      m.crit = { t: m.t, at: m.t, x: b.x, y: b.y - b.h * .55, n }; m.lastBig = m.t; m.bigs++; m.poke = 0;
      stop(N.stop); sfx('crit', .9); kick(1.35, .7, p.facing);
      return n;
    }
    if (frac === 0) return 0;
    if (frac == null) {
      if (info.skill) {
        if (m.t < m.chipAt) return 0;
        m.chipAt = m.t + N.chipGap; frac = info.echo ? N.chip.echo : N.chip.skill;
      } else frac = info.plunge || info.slam ? N.chip.plunge : info.level ? N.chip.charge[info.level - 1] : info.finished ? N.chip.finish : N.chip.tap;
      if (!info.skill) m.poke++;
    }
    return Math.max(1, Math.round(b.max * frac * info.power / tough()));
  };
  mine.swapHit = function () { if (Math.abs(p.x - b.x) < 74) G.debug.damageFoe(b, 1, 0, 0); };

  // ---------- 순서 함수 ----------
  function* wait(n, each) { for (let t = 0; t < n; t++) { if (each && each(t, t / n) === true) return true; yield; } return false; }
  // 지금 하던 동작을 버리고 새 순서로 넘어간다.
  function go(run) {
    Object.assign(m, { ghost: false, slide: false, open: null, touched: false, tug: null, rope: null, grit: false, resting: false });
    b.vx = 0; b.vy = 0; b.lift = 0;
    m.run = run;
  }
  const tell = n => Math.max(N.tellMin, Math.round(n * N.tell[m.phase] * (m.rush ? .8 : 1)));
  const pose = n => { if (b.pose !== n) { b.pose = n; b.poseAt = m.t; } };
  const face = () => { b.dir = Math.sign(p.x - b.x) || b.dir; };
  // 여러 칸을 번갈아 쓴다.
  const cycle = (cells, every) => pose(cells[Math.floor(m.t / every) % cells.length]);
  function* walkTo(x, v, cells, limit = 90) {
    for (let t = 0; t < limit && Math.abs(b.x - x) > v; t++) {
      b.dir = Math.sign(x - b.x) || b.dir; b.x += b.dir * v; cycle(cells, 9);
      yield;
    }
  }
  // 기술 사이: 거리를 두고 서성인다. 멋대로 계속 때리면 쉬지 않고 바로 다음 기술로 간다.
  function* stroll(n, { keep = 170, v = 1.3, cells, idle }) {
    for (let t = 0; t < n && m.poke < N.poke; t++) {
      face();
      const d = Math.abs(p.x - b.x), want = d > keep + 40 ? 1 : d < keep - 60 && b.x > 70 && b.x < W - 70 ? -1 : 0;
      b.x = clamp(b.x + b.dir * want * v, 60, W - 60);
      if (want) cycle(cells, 9); else pose(idle);
      yield;
    }
  }
  function* fight() {
    while (true) {
      m.resting = true;                      // 빈틈. 시청자의 물건을 보스에게 돌려보낼 수 있다
      yield* rule.rest(m.early ? 10 : N.rest[m.phase]);
      m.resting = false;
      m.rush = !!m.early; m.early = false;
      const name = pickMove();
      if (!m.say && m.t - (m.shoutAt || -999) > 420) { m.shoutAt = m.t; say(rule.shouts[m.shout++ % rule.shouts.length]); }
      m.move = name; m.touched = false; m.poke = 0; m.ghost = false; m.open = null; m.slide = false;
      m.moveAt = m.t;
      yield* rule.moves[name]();
      m.ghost = false; m.slide = false; m.open = null;
    }
  }
  // 한 바퀴 안에서는 같은 기술을 되풀이하지 않는다. 처음은 규칙을 보여 주는 기술.
  function pickMove() {
    const usable = n => !rule.usable || rule.usable(n);
    if (rule.want) { const n = rule.want; rule.want = null; if (usable(n)) return n; }
    if (!m.bag.length) {
      m.bag = Object.keys(rule.moves).sort(() => rng() - .5);
      if (m.bag[0] === m.move) m.bag.push(m.bag.shift());
    }
    const i = m.bag.findIndex(usable);
    return i < 0 ? rule.first : m.bag.splice(i, 1)[0];
  }

  // ---------- 장면 ----------
  // opt: mood(enter·awaken·finish), hide(처음부터 숨길 배우), cue(도입곡), reel(큰 컷이 꽂히는 틱과 한 박의 길이)
  function play(make, then, opt = {}) {
    for (const s of G.shots) s.life = 0;
    for (const w of G.waves) w.life = 0;
    m.props = []; m.fx = []; m.say = null; m.shove = null; m.crit = null; m.early = false;
    G.gadgets = [];
    rule.clear?.();
    go(null);
    Object.assign(p, { attack: null, cast: null, plunge: false, dash: 0, charge: 0, charged: 0, attackBuf: 0, motion: null, loading: null, diveMotion: null, recoil: null, hurtPose: 0, vx: 0, vy: 0, headAt: null });
    const s = m.scene = { film: true, t: 0, show: {}, hide: { ...opt.hide }, cam: { x: 320, y: 180, z: 1 }, card: null, rag: null, then, mood: opt.mood, cue: opt.cue, reel: opt.reel, waited: 0, marks: [] };
    // 라그: 숫자는 장면용 그림(100부터는 두 배로 그린 등장 장면 그림), 글자는 평소 동작 이름. 보스도 100부터 등장 그림이다
    s.setRag = (which, x, y = F, dir = 1) => { Object.assign(p, { x, y, facing: dir, onGround: y >= F }); if (s.rag?.which !== which) s.rag = { which, at: s.t }; s.hide.p = false; };
    // 내려치기는 30틱, 닿는 순간은 18틱째. 든 채로 멈췄다가 다시 이을 수 있다.
    s.hold = age => { s.rag.age = age; };
    s.release = () => { s.rag.at = s.t - s.rag.age; s.rag.age = null; };
    s.setBoss = (n, x, y = F, dir = -1) => { pose(n); Object.assign(b, { x, y, dir }); s.hide.b = false; };
    s.shot = (x, y, z) => { s.cam = { x, y, z }; s.pan = null; };
    s.move = (x, y, z, n) => { s.pan = { from: { ...s.cam }, to: { x, y, z }, at: s.t, n }; };
    s.go = function* (n, each) { for (let t = 0; t < n; t++) { each?.(unit(t / Math.max(1, n - 1)), t); yield; } };
    s.name = (small, name, x, y = 116) => { s.card = { small, big: name, x, y, at: s.t }; };
    if (s.reel) reelOf(s);
    s.run = make(s);
  }
  // 등장 장면은 박자로 적는다. until(박)은 도입곡의 그 박까지 이어 간다. 소리와 그림이 따로 놀지 않는다.
  function reelOf(s) {
    const r = s.reel, at = window.CUT.plan(r), swap = window.CUT.SWAP;
    s.tick = beat => Math.round(beat * r.beat);
    s.until = function* (beat, each) { const from = s.t, n = Math.max(1, s.tick(beat) - from); while (s.t < from + n) { each?.(unit((s.t - from) / Math.max(1, n - 1)), s.t - from); yield; } };
    const wipe = 'in_wipe_' + r.art;
    for (const [t, name, volume] of [[at.wipe - 4, wipe, .55], [-1, 'in_cut_hit', .95], [at.rag - 8, 'in_cut_rag', .8], [at.back - swap - 4, wipe, .5], [at.back + 3, 'in_ready', .7]])
      s.marks.push([r.at + t, () => sfx(name, volume)]);
    // 큰 컷부터 싸움까지는 다섯 보스가 같다. 화면이 다 덮인 사이에 두 사람을 싸울 자리로 옮긴다
    s.big = function* (px, bx, idle, by = F) {
      while (s.t < r.at + at.swap) yield;
      Object.assign(m, { props: [], fx: [], say: null, rope: null, finder: null, snaps: null });
      s.left = s.shade = null;
      s.setRag(114, px); s.setBoss(idle, bx, by, -1); s.shot(320, 196, 1.16);
      while (s.t < r.at + at.back) yield;
      s.move(320, 180, 1, 16);
      yield* s.go(4);
      s.setRag(115, px);
      while (s.t < r.at + at.back + swap + 4) yield;
    };
  }
  mine.locked = () => !!m?.scene;
  mine.lockedStep = function (input) {
    const s = m.scene, r = s.reel;
    // 큰 컷 그림과 도입곡을 다 읽을 때까지 첫 틱에서 기다린다. 길어야 2.5초
    if (r && s.t === 0 && s.waited++ < 150 && !(window.CUT.ready(r.art) && (window.BGM?.cueReady(s.cue, m.song) ?? true))) return;
    // 점프: 한 번 누르면 큰 컷으로, 큰 컷부터는 바로 싸움으로 건너뛴다.
    let goal = s.t + 1;
    if (s.t > 20 && input.taps?.has('jump')) { const cut = r ? r.at + window.CUT.plan(r).wipe - 5 : 0; goal = s.t < cut ? cut : Infinity; s.skip = true; }
    let done = false;
    for (let i = 0; i < 1200 && s.t < goal && !done; i++) {
      m.t++; s.t++;
      if (s.t === goal) s.skip = false;
      for (const [at, act] of s.marks) if (at === s.t) act();
      if (m.say && m.t - m.say.at > 70) m.say = null;
      done = !!s.run.next().done;
      moveProps();
      p.hidden = !!s.hide.p;
      if (s.pan) {
        const k = easeIO((s.t - s.pan.at) / s.pan.n), { from, to } = s.pan;
        s.cam = { x: mix(from.x, to.x, k), y: mix(from.y, to.y, k), z: mix(from.z, to.z, k) };
      }
    }
    if (s.rag) {
      const { which, at, age } = s.rag;
      s.show.p = typeof which !== 'number' ? null : which >= 100 ? { def: C.sprites.film.scene, cell: which - 100 } : C.sprites.film.rag ? { def: C.sprites.film.rag, cell: which } : null;
      if (typeof which === 'string') C.spriteTick(p, p.maul ? 'maul' : 'rag', which, age ?? s.t - at, which === 'overhead' ? 30 : null, null, 'chapter' + which + (age != null ? 'hold' : at));
    }
    G.fx = G.fx.filter(e => --e.t > 0);
    if (!done) return;
    m.scene = null; m.props = []; m.fx = []; p.hidden = false;
    Object.assign(p, { y: F, vx: 0, vy: 0, onGround: true, jumps: 0, dashCd: 0, prev: { ...input } });
    p.invuln = Math.max(p.invuln, 30);
    C.spriteTick(p, p.maul ? 'maul' : 'rag', 'idle', 0, null, null, 'cut');
    s.then();
  };

  // ---------- 시작, 2페이즈, 끝 ----------
  mine.enter = function (key, jump = 0) {
    const info = D.BOSSES[key], num = D.DUEL[info.duel];
    p = G.player; b = G.foes.find(f => f.boss);
    G.layout = { width: W, plats: [], pads: [] };
    G.voted = true; G.gadgets = [];
    Object.assign(b, { x: 470, y: F, w: info.w, h: info.h, hp: 1000, max: 1000, dir: -1, state: 'fight', stun: 0, pose: 0, poseAt: 0, ground: F, lift: 0 });
    Object.assign(p, { x: 170, y: F, facing: 1 });
    m = G.wx = { hunt: true, duel: true, practice: true, story: true, kind: info.duel, title: info.name, hint: num.hint, song: num.song, num,
      stage: 'duel', t: 0, phase: 0, scene: null, stop: 0, ending: 0, settled: false, zones: [], props: [], fx: [], trail: [], bag: [], poke: 0, chipAt: 0,
      lastBig: 0, bigs: 0, hurts: 0, streak: 0, say: null, crit: null, run: null, raw: 0, move: '', keys: {}, shout: 0, rally: 0 };
    rule = window.DUELS[info.duel]({ G, m, b, p, n: num, rng, W, F, clamp, unit, mix, easeOut, easeIO, overlap, emit, sfx, kick, dust, stop, say, fx, prop, drop,
      ragBox, hurt, near, bump, strength, big, nick, wait, go, tell, pose, face, cycle, walkTo, stroll, swing: () => swing(G), struck: (o, box) => struck(G, o, box), fight, hand });
    rule.start?.();
    const begin = () => { b.x = clamp(b.x, 60, 580); m.fightAt = m.t; rule.want = rule.first; rule.settle?.(); go(fight()); };
    if (jump >= 2) { m.phase = 1; b.p2 = true; m.song = num.song2 || m.song; if (rule.second) rule.second(); }
    if (jump === 3) b.hp = 90;
    // 등장: 도입곡이 끝나는 박에 큰 컷이 꽂힌다. 박자표는 노래 쪽(bgm-songs.js)에 적힌 것을 그대로 쓴다
    const cue = window.BGM_SONGS?.[info.duel + '_in'] || { beats: 16, bpm: 168 }, beat = 3600 / cue.bpm;
    if (jump) begin(); else play(rule.enter, begin, { mood: 'enter', hide: { b: true }, cue: info.duel + '_in', reel: { art: info.duel, beat, at: Math.round(cue.beats * beat) } });
  };
  mine.jump = function (act) { const f = G.foes.find(o => o.boss); if (f) mine.enter(f.kind, act); };
  mine.awaken = function () {
    b.hp = 1; m.phase = 1; b.p2 = true; b.state = 'fight';
    emit('rage', { kind: b.kind });
    play(function* (s) {
      yield* rule.awaken(s);
      b.hp = b.max;
    }, () => { m.fightAt = m.t; m.song = m.num.song2 || m.song; m.bag = [];      // 2페이즈는 노래도 다르다
      m.lastBig = m.t; rule.second?.(); rule.settle?.(); say(m.num.rage); go(fight()); }, { mood: 'awaken' });
  };
  // 장면 안에서 새 체력이 차오른다.
  function hand(k) { b.hp = Math.max(1, Math.round(b.max * unit(k))); }
  function finish() {
    m.ending = 1; m.hush = false;
    G.gadgets = [];
    play(rule.finish, () => { m.gone = true; m.settled = true; m.ending = 2; }, { mood: 'finish' });
  }

  // ---------- 매 틱 ----------
  mine.filter = function (input) {
    m.keys = input;
    if (m.tug) return ({ attack: false, left: false, right: false, down: false, jump: false, dash: false, skill: false, skill2: false, swap: false, mainSlot: false, maulSlot: false });
    return rule.filter ? rule.filter(input) : input;
  };
  function moveProps() {
    m.fx = m.fx.filter(e => e.loop || (m.t - e.at) * e.fps / 60 < e.n);
    for (const e of m.fx) { if (e.vx) e.x += e.vx; if (e.on) { e.x = e.on.x + (e.ox || 0); e.y = e.on.y + (e.oy || 0); } }
    for (const q of m.props.slice()) {
      if (q.still > 0) { q.still--; continue; }
      q.x += q.vx; q.vy += q.g; q.y += q.vy;
      if (q.floor && q.y >= F) { q.y = F; q.vy = 0; q.g = 0; const f = q.floor; q.floor = null; f(q); }
      q.each?.(q);
      if (q.hurt && !m.scene && overlap({ x: q.x - q.w / 2, y: q.y - q.h - (q.rise || 0), w: q.w, h: q.h }, ragBox()) && hurt(q.hurt, q.x - q.vx * 4, q.shove || 0)) { q.hurt = 0; q.touch?.(q); }
      if (--q.life <= 0) drop(q);
    }
  }
  mine.tick = function () {
    m.t++;
    if (m.lift) { p.vy = -m.lift; p.onGround = false; m.lift = 0; }
    if (m.say && m.t - m.say.at > 84) m.say = null;
    if (m.shove) {
      p.x = clamp(p.x + m.shove.v, 16, W - 16); m.shove.v *= .92;
      if (--m.shove.t <= 0) m.shove = null;
    }
    moveProps();
    // 빠르게 움직인 자리에 짧은 잔상을 남긴다.
    const last = m.trail.at(-1);
    if (!last || Math.hypot(b.x - last.x, b.y - last.y) > 5) m.trail.push({ x: b.x, y: b.y, dir: b.dir, pose: b.pose, at: m.t });
    m.trail = m.trail.filter(t => m.t - t.at < 7).slice(-4);
  };
  mine.update = function (f) {
    if (m.scene) return;
    if (f.state === 'down') { f.t = 110; if (!m.ending) finish(); return; }
    if (f.flash > 0) f.flash--;
    if (f.hurt > 0) f.hurt--;
    f.stun = 0; f.vx = 0;
    rule.each?.();
    if (m.scene || b.hp <= 0) return;
    const run = m.run;
    if (!run) { go(fight()); return; }
    const done = run.next().done;
    if (done && m.run === run) go(fight());
    b.x = clamp(b.x, 24, W - 24);
    b.onGround = b.y >= F;
  };

  for (const name of ['tick', 'filter', 'update', 'takeHit', 'jump', 'swapHit', 'awaken', 'locked', 'lockedStep']) {
    keep[name] = G.wilds[name];
    G.wilds[name] = (...args) => (G.wx?.duel ? mine : keep)[name]?.(...args);
  }
  keep.enter = G.wilds.enter;
  G.wilds.enter = key => {
    const jump = G.duelJump || 0; G.duelJump = 0;   // 한 번 쓰면 지운다. 다음 보스는 처음부터 등장한다
    if (D.BOSSES[key]?.duel) mine.enter(key, jump);
    else keep.enter?.();
  };
}

window.CHAPTER_DUEL = { install, ACTS: ['처음부터', '등장 빼고', '2페이즈', '마무리 직전'].map(name => ({ name })) };
})();
