/* 「옆방에서 왔습니다」의 규칙. 날아간 추랑이가 벽에 부딪히면 벽이 뜯어지고 옆집이 소파째 들어온다.
   앞을 치면 들어온 벽으로 돌아갔다가 둘이 더 타고 다시 온다. 위에서 내려찍으면 끼어 있던 코너를 가져간다.
   방 안의 소파는 E(방을 나가면 버린다), 빌린 코너와 장마다의 차례는 G.run.next, 다음 방송까지 남는 것은 SHOW_SAVE.data.next.
   숫자와 글은 data.js, 그림은 view.js. sim.js와 show/run.js는 정해진 자리에서 G.next의 함수를 부르기만 한다. */
(function () {
'use strict';
const D = window.DATA, S = D.SHOW, N = D.NEXT.NUM, TEXT = D.NEXT.TEXT, SAVE = window.SHOW_SAVE;
const F = D.GROUND, W = 640, GRAV = .36;
const UNTIL = ['next', 'chapter', 'run', 'run'];      // 단계마다 코너를 쓰는 동안

function install(G, rng) {
  const B = G.debug, K = G.show.kit, { pick, shuffle, emit, has, clamp, overlap, later } = K;
  const sfx = (name, volume = 1) => emit('clash', { sfx: 'next_' + name, volume });
  const kick = (mass, vertical = .6, dir = 1) => emit('huntKick', { dir, mass, vertical });
  const stop = n => { G.player.stop = Math.max(G.player.stop || 0, n); };
  const dust = (x, big = false) => G.fx.push({ type: 'dust', x, y: F, t: big ? 18 : 14, life: big ? 18 : 14, big });
  const count = (key, n = 1) => { const s = G.run.stats; s[key] = (s[key] || 0) + n; };
  const most = (key, n) => { const s = G.run.stats; s[key] = Math.max(s[key] || 0, n); };

  // ---------- 방송 하나 동안 남는 것 ----------
  const run = () => {
    const r = G.run;
    if (!r) return null;
    return r.next ||= { visit: SAVE.data.next.house, house: null, loans: [], plan: null, extras: null, got: null, ch: null, tale: {} };
  };
  const chapter = n => n.ch?.at === G.chapter ? n.ch : n.ch = { at: G.chapter, inbox: null, rolled: false, tries: 0, owed: false, used: false };
  const loan = id => G.run?.next?.loans.find(o => o.id === id) || null;
  const open = genre => Object.keys(S.CORNERS[genre]).filter(id => !has(id));      // 빌려 쓰는 코너도 뺀다

  // ---------- 무엇이 끼어 있는지. 알림함에 한 번 보여 준 것은 바꾸지 않는다 ----------
  function makePlan(genre, house) {
    const n = G.show.counts(), first = !SAVE.data.next.count, left = S.ORDER.filter(g => open(g).length);
    const close = left.filter(g => [1, 3, 5].includes(n[g]));      // 하나만 더 있으면 묶음이 켜지는 장르부터
    const from = [close.filter(g => g !== genre), close, left.filter(g => g !== genre), left].find(list => list.length);
    const id = first && N.firstCorners.find(o => !has(o)) || from && pick(open(pick(from)));
    if (!id) return null;
    const mine = D.RELICS[id].genre, extras = shuffle(left.filter(g => g !== mine)).slice(0, 2).map(g => pick(open(g)));
    if (extras.length === 1) extras.push(...shuffle(open(D.RELICS[extras[0]].genre).filter(o => o !== extras[0])).slice(0, 1));
    const normal = house === 'normal';
    return { id, extras, house, first, from: normal ? first ? TEXT.inbox.from[0] : pick(TEXT.inbox.from) : TEXT.houses[house],
      line: normal ? first ? TEXT.inbox.lines[0] : pick(TEXT.inbox.lines) : pick(TEXT.inbox.returnLines) };
  }
  // 알림함의 메시지나 단톡방 하나에 붙는다. 한 장에 한 번만 온다.
  function deal(cards, twist = 0) {
    const n = run(), m = G.mail;
    if (!n || !m || G.run.solo || D.CHAPTERS[G.chapter].hidden) return;
    const ch = chapter(n), first = !SAVE.data.next.count, list = cards.filter(c => c.kind === 'msg' || c.kind === 'group');
    if (ch.used || !list.length) return;
    if (!first && !ch.owed && ch.inbox !== m.opened) {      // 쓰러져서 다시 연 같은 알림함이면 그대로 다시 붙는다
      if (ch.inbox != null) return;                          // 보고도 고르지 않았다
      if (!ch.rolled) { ch.rolled = true; if (rng() < .5) return; }
    }
    const messages = list.filter(c => c.kind === 'msg'), card = pick(first && messages.length ? messages : list);
    if (!n.plan || has(n.plan.id)) {
      const house = n.plan?.house || n.visit || 'normal';
      n.visit = null; n.plan = makePlan(card.genre, house);
    }
    if (!n.plan) return;
    n.plan.extras = n.plan.extras.filter(id => !has(id));
    ch.inbox = m.opened;
    if (n.plan.first && card.mod) { card.mod = null; card.count = Math.max(1, card.count - twist); }      // 처음에는 방송 사고와 겹치지 않는다
    card.next = n.plan;
  }

  // ---------- 빌리고 돌려주기 ----------
  function grant(id, until) {
    const n = run(), p = G.player;
    if (has(id)) return false;
    p.relics.push(id); B.gainRelic(id);
    if (until !== 'run') n.loans.push({ id, until });
    G.show.gained();
    return true;
  }
  function expire(...kinds) {
    const n = run(), p = G.player, back = n ? n.loans.filter(o => kinds.includes(o.until)).map(o => o.id) : [];
    if (!back.length) return;
    n.loans = n.loans.filter(o => !back.includes(o.id));
    p.relics = p.relics.filter(id => !back.includes(id));      // 새 배열이라 묶음 수도 다시 센다
    if (back.includes('thick')) { p.max -= 20; p.hp = Math.min(p.hp, p.max); }
    G.show.gained();
    emit('next', { key: 'expired', ids: back });
  }
  // 빌려 쓰던 코너를 제 손으로 얻었다. 참이면 이미 들고 있으니 또 넣지 않는다.
  function own(id) {
    const o = loan(id);
    if (!o) return false;
    const n = run();
    n.loans = n.loans.filter(q => q !== o); n.tale.owned = true;
    count('owned'); emit('next', { key: 'kept', id });
    return true;
  }
  // 알림 하나가 끝났다. 정규 보상보다 먼저 부른다.
  function settle(card) {
    const n = run();
    if (!n) return;
    n.got = null;
    if (card.kind !== 'tale') expire('next');      // 미니게임은 전투로 치지 않는다
    if (!card.next || !E) return;
    const ch = chapter(n);
    if (E.phase === 'wait') { ch.owed = ++ch.tries < 2; ch.used = !ch.owed; return; }      // 벽을 못 뚫었다. 이 장에서 한 번 더 온다
    ch.used = true; ch.owed = false; n.plan = null;
    if (E.plan.house !== 'normal' || n.house) SAVE.data.next.house = n.house;
    if (E.won || E.stage > 1) n.tale.fixed = true;      // 방송실 벽에 새 벽지가 남는다
    SAVE.store();
    if (!E.won) { n.got = { lost: true, id: E.plan.id }; return; }
    if (grant(E.won.id, E.won.until)) n.got = { id: E.won.id, until: E.won.until };
    if (E.won.extra) n.extras = E.plan.extras.slice();
  }
  // 들고 온 소파까지 찍었으면 정규 보상 다음에 하나를 더 고른다
  function extra() {
    const n = run(), list = n?.extras?.filter(id => !has(id));
    next.picking = false;
    if (n) n.extras = null;
    if (!list?.length) return false;
    next.picking = true; n.got = null;
    G.rewards = list.map(id => ({ type: 'relic', id }));
    G.rerolled = true; G.state = 'reward';
    return true;
  }

  // ================================================================
  // 방 안의 소파
  // ================================================================
  let E = null;
  const go = phase => { E.phase = phase; E.t = 0; };
  const film = name => { E.sofa.film = name; E.sofa.ft = 0; };
  const effect = (row, x, y, o) => { E.fx.push(Object.assign({ row, x, y, dir: 1, k: .8, fps: 18, t: 0 }, o)); };
  const look = (side, name) => Object.assign(E.walls[side], { look: name, t: 0 });
  const shout = key => { const p = G.player; K.say(pick(TEXT.shout[key]), clamp(p.x, 80, W - 80), p.y - 68, '#f4ecd8', 84); };
  const chat = key => emit('next', { key, plan: E.plan });
  const half = s => s.up ? N.moving.half : E.stage > 2 ? N.runner.half : N.half;
  const pass = (level = 0) => ({ seen: new Set(), chain: { pairs: new Map() }, n: 0, level });
  const flying = f => !f.boss && !f.heavy && !f.bg && !f.liveHit && !f.liveObj && !f.noClear;

  function arrive(card) {
    E = null;
    if (!card?.next || G.isBossRoom()) return;
    E = { plan: card.next, stage: 0, phase: 'wait', t: 0, age: 0, side: 1, walls: { 1: { look: 'whole', t: 0 }, '-1': { look: 'whole', t: 0 } },
      sofa: null, pass: null, how: null, lost: false, won: null, item: null, remote: null, cushion: null, puff: null, hint: 0, over: 0, fx: [], best: 0 };
  }

  // ---------- 벽 ----------
  // 날아온 몸이 벽을 때렸다(sim.js의 fly)
  function wall(f, side) {
    if (!E || E.phase !== 'wait' || !flying(f)) return;
    E.side = side; go('open'); look(side, 'dent');
    if (f.flight && !f.flight.pull) { f.flight.left = 12; f.vx = -side * 1.3; f.vy = -.6; }
    sfx('dent'); kick(1.2, .5, side); stop(5);
    if (!SAVE.data.next.count) E.debut = true;
    SAVE.data.next.count++; SAVE.store();
    run().tale.open = true; if (E.plan.house !== 'normal') run().tale.back = true;
    count('sofa'); most('riders', 3);
  }
  // 벽에 조금 못 미치게 날아갔으면 끝까지 밀어 준다. 참이면 더 난다.
  function help(f, a) {
    if (!E || E.phase !== 'wait' || a.wall || a.helped || a.pull || !flying(f) || Math.abs(f.vx) < 1.6) return false;
    const side = Math.sign(f.vx), gap = side > 0 ? W - f.w / 2 - f.x : f.x - f.w / 2;
    if (gap > (E.plan.first ? N.wall.helpFirst : N.wall.help)) return false;
    a.helped = true; a.left = Math.ceil(gap / 9) + 3;
    f.vx = side * N.wall.helpSpeed; f.vy = Math.min(f.vy, -1.8); f.onGround = false;
    return true;
  }

  // ---------- 움직임 ----------
  function build() {
    return { kind: 'sofa', x: E.side > 0 ? W + N.half + 6 : -N.half - 6, y: F, vx: 0, vy: 0, w: N.half * 2, h: 56, dir: -E.side, up: false, film: 'slide', ft: 0,
      extra: 0, rush: 1, wait: 0, slow: 0, lag: 0, squash: 0, hops: 0, squat: 0, tip: 0, tug: 0, loose: 0, gear: new Set() };
  }
  function cross() {
    const s = E.sofa, house = E.stage < 3 ? E.plan.house : 'normal';
    Object.assign(s, { dir: -E.side, up: house === 'moving', extra: 0, rush: 1, wait: 0, slow: 0, hops: 0, squat: 0, tip: 0, tug: 0, tugged: false, loose: 0, kind: E.stage > 2 ? 'carry' : 'sofa' });
    s.gear.clear(); film('slide');
    E.pass = pass(); go('cross');
  }
  // 이번 틱의 속도. 지난 방송에 만난 집은 저마다 오는 법이 다르다.
  function gait(s) {
    const k = E.side > 0 ? s.x / W : 1 - s.x / W;      // 들어온 벽이 1, 반대편 벽이 0
    let v = Math.min(N.fastest, N.speed[E.stage] * (G.hard ? 1.12 : 1) * s.rush + s.extra);
    const house = E.stage < 3 && !E.lost ? E.plan.house : 'normal';
    if (house === 'downstairs') {
      const c = N.downstairs;
      if (s.y === F && !s.squat && k < c.at[s.hops]) { s.squat = c.squat; s.hops++; }
      if (s.squat > 0) { v *= .25; if (!--s.squat) { s.vy = -c.up; sfx('springs', .6); dust(s.x); } }
    } else if (house === 'moving' && s.up) {
      const c = N.moving;
      v *= c.speed;
      if (!s.tip && k < c.at) s.tip = c.fall;
      else if (s.tip > 0) { v = 0; if (!--s.tip) topple(s); }
    } else if (house === 'office') {
      const c = N.office;
      if (!s.tugged && k < c.at) { s.tugged = true; s.tug = c.tug; }
      if (s.tug > 0) { v = s.tug % 24 < 9 ? c.pull : .45; if (!--s.tug) { s.rush = c.dash; s.loose = 16; sfx('slide'); } }
    } else if (house === 'night') {
      v *= N.night.speed;
      if (loud() && s.y === F) { s.vy = -N.night.up; sfx('springs'); dust(s.x, true); }
    }
    if (s.loose > 0) s.loose--;
    s.vx = s.dir * v;
  }
  // 망치가 크게 떨어지는 소리. 야간 근무 집은 여기에 깬다.
  function loud() {
    const q = window.CHAPTER_KIT.swing(G);
    if (!q || q.key === E.heard || !(q.slam || q.level >= N.night.level)) return false;
    E.heard = q.key;
    return true;
  }
  // 세워 온 소파가 앞으로 쓰러진다
  function topple(s) {
    const p = G.player;
    s.up = false; s.x += s.dir * N.moving.throwX; s.wait = 8; film('land');
    sfx('slam', .8); kick(1.4, 1, s.dir); dust(s.x - 50, true); dust(s.x + 50, true);
    if (Math.abs(p.x - s.x) < N.half + 6 && p.y > F - 44) squashed();
    for (const f of K.alive()) if (flying(f) && Math.abs(f.x - s.x) < N.half && f.y > F - 40) { K.hit(f, 20 * K.power(), s.dir, 0, 40); K.toss(f, -5); }
  }
  function move(s) {
    if (s.lag > 0) { s.lag--; return; }
    if (s.wait > 0) s.wait--;
    else { s.x += s.vx * (s.slow > 0 ? N.shove.shieldSlow : 1); if (s.slow > 0) s.slow--; }
    if (s.y < F || s.vy < 0) {
      s.vy += GRAV; s.y += s.vy;
      if (s.y >= F) { s.y = F; s.vy = 0; s.squash = 8; dust(s.x - 44); dust(s.x + 44); sfx('squash', .5); kick(.7, .8, s.dir); }
    }
    if (s.squash > 0) s.squash--;
    if (E.age % (E.stage > 2 ? 17 : 21) === 0 && s.y === F && !s.wait && Math.abs(s.vx) > 1) sfx(E.stage > 2 ? 'feet' : 'drag');
  }

  // ---------- 라그와 닿는 곳 ----------
  function danger(s) {
    const h = half(s), box = (x, w, tall) => ({ x, y: s.y - tall, w, h: tall });
    if (E.stage > 2) return box(s.x - h, h * 2, N.runner.tall);
    if (s.up) return box(s.x - h, h * 2, N.moving.tall);
    if (s.y < F - 3) return s.vy > 0 ? box(s.x - h, h * 2, 26) : null;      // 떠 있는 동안에는 내려올 때 밑이 위험하다
    return box(s.dir > 0 ? s.x + h - N.front : s.x - h, N.front, N.tall);
  }
  function squashed() {
    const s = E.sofa, p = G.player;
    if (E.lost || !B.hurtPlayer(N.dmg[E.stage], s.x, s)) return;
    E.lost = true; E.over = 1;
    p.vx = 0; p.vy = 0;                      // 날아가지 않고 그 자리에 깔린다
    count('flat'); run().tale.lose = true;
    sfx('flat'); kick(1.1, .9, s.dir); stop(5);
    if (G.state === 'play') { shout('crushed'); chat('failure'); }
  }
  function touch(s) {
    if (E.lost || s.lag > 0 || s.wait > 0 || s.tip > 0 || Math.abs(s.vx) < 1 && s.y === F) return;
    const p = G.player, box = danger(s);
    if (!box || p.vy >= 0 && p.y <= s.y - N.seat.y + 2 && Math.abs(p.x - s.x) <= N.seat.half) return;      // 좌석으로 내려오는 중이면 팔걸이에 걸리지 않는다
    if (overlap(box, K.ragBox())) squashed();
  }
  // 망치나 몸이 직접 닿은 한 방만 센다. 답장, 음파, 잔상, 불기둥은 소파를 건드리지 않는다.
  function blow(s) {
    const p = G.player, h = half(s), tall = s.up ? N.moving.tall : 58, box = { x: s.x - h - 4, y: s.y - tall, w: h * 2 + 8, h: tall };
    const hit = K.struck(G, s, box), c = p.cast;
    if (hit) return hit.slam ? null : hit;
    if (!c || s.lastCast === c) return null;
    const age = c.t - c.wind, rush = c.second && c.id === 'bastion' && age >= 0 && age < 8, flurry = !c.second && c.id === 'wilds' && age >= 0 && age < 3;
    if (!rush && !flurry) return null;
    const reach = rush ? 36 : 76;
    if (!overlap({ x: p.facing > 0 ? p.x - 8 : p.x - reach, y: p.y - 46, w: reach + 8, h: 48 }, box)) return null;
    s.lastCast = c;
    return { dir: p.facing, level: rush ? 2 : 1 };
  }
  function strike(s) {
    const hit = blow(s), p = G.player;
    if (!hit || E.stage > 2) return;         // 머리 위로 들었으면 팔걸이에 닿지 않는다
    const ahead = (p.x - s.x) * s.dir;       // 라그가 소파 앞에 있으면 양수
    if (hit.dir === -s.dir && ahead > -10 && E.phase === 'cross') sendBack(s, hit);
    else if (hit.dir === s.dir && ahead < 12) {      // 뒤에서 치면 가던 쪽으로 빨라지기만 한다
      s.extra += N.behind * (1 + hit.level * .25); s.squash = 6;
      if (E.phase === 'home') s.vx = s.dir * Math.min(N.fastest, Math.abs(s.vx) + N.behind);
      sfx('squash', .8); stop(3); effect(0, s.x - s.dir * half(s), s.y - 26, { dir: hit.dir, k: .36 });
    }
  }
  function sendBack(s, hit) {
    const p = G.player, front = s.x + s.dir * half(s), full = hit.level >= 2, tale = run().tale;
    E.how = { x: front, swap: G.frame - p.swapAt < 45, air: !p.onGround, full: hit.level >= 3 };
    if (E.stage === 2 && !E.plan.extras.length) { collapse(); return; }      // 더 꺼낼 것이 없는 집은 여기서 무너진다
    Object.assign(s, { dir: E.side, vx: E.side * Math.min(N.fastest, N.speed[E.stage] * (N.home.base + N.home.level * hit.level)), up: false, tip: 0, tug: 0, squat: 0, slow: 0, lag: 0, wait: 4, vy: full ? -2.6 : -1.3 });
    film('hit'); go('home');
    E.pass = pass(hit.level); E.remote = { t: 0 };
    effect(0, front, s.y - 26, { dir: hit.dir, k: full ? .58 : .46 });
    if (p.attack) G.show.struck(p.attack, s, { x: front, y: s.y - 26 });      // 노래는 이것도 한 박으로 센다
    stop(5 + hit.level); kick(.9 + hit.level * .22, .5, E.side);
    sfx('squash'); later(6, () => sfx('springs')); later(12, () => sfx('slide'));
    if (full) later(2, () => sfx('slam'));
    if (!tale.sent) { tale.sent = true; shout('firstReturn'); }
    if (!E.stage) chat('return');
  }

  // ---------- 졸개와 방 장치 ----------
  function shove(s) {
    if (Math.abs(s.vx) < 1 || s.wait > 0 || s.lag > 0 || s.tip > 0) return;
    const c = N.shove, h = half(s), home = E.phase === 'home', tall = E.stage > 2 ? N.runner.tall : 54;
    const box = { x: s.dir > 0 ? s.x - 12 : s.x - h, y: s.y - tall, w: h + 12, h: tall };
    for (const f of G.foes) {
      if (f.hp <= 0 || f.state === 'down' || f.state === 'spawn' || f.boss || f.bg || f.liveHit || f.liveObj || f.noClear) continue;
      if (f.brain === 'soaper' && f.state === 'act' || !overlap(box, K.boxOf(f))) continue;      // 비누칠이는 소파 밑으로 빠져나간다
      if (E.pass.seen.has(f)) {      // 한 번 치인 애는 밀려만 간다
        if (!f.heavy && !f.flight && f.state !== 'come') { f.x = clamp(s.x + s.dir * (h + f.w / 2 - 6), f.w / 2, W - f.w / 2); f.vx = s.vx * .6; f.stun = Math.max(f.stun, 5); }
        continue;
      }
      if (f.kind === 'shieldy' && f.dir === -s.dir && f.state !== 'tell' && (!(f.openGuard > 0) || s.slow > 0 && s.block === f)) {
        if (s.block !== f) { s.block = f; s.slow = c.shield; f.vx = s.dir * 2; sfx('squash', .6); emit('contact', { target: f, dir: s.dir, ms: 40 }); }
        if (s.slow > 0) continue;      // 큰방패는 정면에서 잠깐 버틴다
        f.openGuard = 60;
      }
      E.pass.seen.add(f); E.pass.n++;
      if (f.brain === 'chuter' && f.state === 'act') { f.state = 'up'; f.t = 40; f.x += s.dir * 30; s.squash = 8; sfx('squash', .5); continue; }      // 등 위로 떨어진 낙하산이는 튕겨 오른다
      if (f.brain === 'roper' && f.state === 'tied') { f.state = 'come'; f.t = f.tellTotal = 7; f.goal = G.player.x + G.player.facing * 40; continue; }
      K.hit(f, home ? c.home[Math.min(2, E.stage)] * (1 + E.pass.level * .15) * K.power() : c.come, s.dir, 0, 20);
      B.launch(f, s.dir * clamp(Math.abs(s.vx) * c.launch + (home ? 1.4 : 2.6), 6.4, c.max), E.pass.chain);
      if (G.frame - (E.bumpAt || -99) > 7) { E.bumpAt = G.frame; stop(home ? 3 : 1); sfx('squash', .45); }
      E.best = Math.max(E.best, E.pass.n); most('swept', E.pass.n);
    }
    for (const o of G.gadgets || []) {
      if (s.gear.has(o) || o.state === 'gone' || o.off > 0 || Math.abs(o.x - s.x) > h + 8) continue;
      if (o.kind === 'stool' && o.state !== 'flip') { o.v = s.dir * 4.4; o.state = 'flip'; o.t = 0; s.vy = -N.gadget.hop; emit('clash', { sfx: 'bath_stool', volume: .8 }); }
      else if (o.kind === 'vent' && o.state === 'open') { if (Math.abs(o.x - s.x) > 36) continue; s.vy = -N.gadget.vent; }
      else if (o.kind === 'post' && o.state === 'fly') { o.v *= -.2; o.vy = 2; s.wait = N.gadget.wait; sfx('squash', .8); kick(.8, .4, s.dir); }
      else if (o.kind === 'mirror') { o.v = s.dir * 9; o.t = 0; o.state = 'roll'; }
      else continue;
      s.gear.add(o);
    }
  }

  // ---------- 좌석 ----------
  // 이번 틱에 라그가 좌석 높이를 지나 내려왔다(sim.js의 updatePlayer). 그냥 앉으면 튀어 오르고, 내려찍으면 코너가 나온다.
  function ride(y0) {
    const s = E?.sofa, p = G.player;
    if (!s || s.up || s.tip > 0 || p.dash > 0 || p.vy < 0 || p.hurtPose > 0) return;
    const top = s.y - (E.stage > 2 && E.phase === 'cross' ? N.seat.carry : N.seat.y);
    if (y0 > top + 1 + Math.max(0, -s.vy) || p.y < top || Math.abs(p.x - s.x) > N.seat.half) return;      // 소파가 튀어 오르며 발에 닿아도 앉은 것이다
    const dive = p.plunge && !E.lost && !E.won && (E.phase === 'cross' || E.phase === 'home' || E.phase === 'join');
    p.y = top; p.onGround = false; p.plunge = false; p.diveMotion = null; p.jumps = 0; p.coyote = 0;
    if (p.attack?.def.dive) p.attack = null;
    p.vy = -(dive ? N.stomp : N.bounce); p.padT = 26;      // 점프를 누르고 있지 않아도 끝까지 튀어 오른다
    s.squash = 9;
    if (dive) collapse(); else { E.puff = { t: 0, x: p.x, y: top }; sfx('squash', .5); sfx('springs', .4); }
  }
  // 소파가 주저앉고 끼어 있던 코너가 튀어나온다
  function collapse() {
    const s = E.sofa, p = G.player, c = N.stompFoes, jackpot = E.stage > 2, tale = run().tale;
    E.won = { id: E.plan.id, until: UNTIL[E.stage], extra: jackpot };
    Object.assign(s, { vx: 0, vy: 0, y: F, wait: 0, slow: 0, lag: 0, up: false, tip: 0 });
    film('crush'); go('collapse');
    p.invuln = Math.max(p.invuln, 44); p.dashCd = 0;
    effect(1, s.x, F, { k: jackpot ? .72 : .58 });
    stop(8); kick(jackpot ? 1.7 : 1.35, 1.2, E.side); sfx('crush');
    later(7, () => { if (!E) return; sfx('pop'); E.item = { t: 0, id: E.won.id, until: E.won.until, x: s.x, y: F - 40 }; });
    for (const f of K.alive()) if (flying(f) && K.near(s.x, F - 14, c.r, f)) { K.hit(f, c.dmg * K.power(), Math.sign(f.x - s.x) || 1, c.kb); K.toss(f, -4.4); }
    if (jackpot) { count('moved'); tale.win = true; }
    shout(jackpot ? 'jackpot' : 'success'); chat('success');
  }

  // ---------- 순서 ----------
  const phases = {
    wait() {},
    open() {
      const n = N.wall, w = E.walls[E.side], x = E.side > 0 ? W : 0;
      if (E.t === 4) sfx('frame');
      if (E.t === n.peek) { look(E.side, 'peek'); sfx('peek'); }
      if (E.t === n.leg) { look(E.side, 'tear'); sfx('tear'); sfx('drag'); effect(2, x, F - 6, { dir: E.side, k: .5 }); kick(1, .5, E.side); }
      if (E.t < n.out) return;
      look(E.side, 'open'); E.sofa = build(); cross();
      chat(E.plan.house === 'normal' ? 'reveal' : E.plan.house);
      if (E.debut || !run().tale.said) { run().tale.said = true; shout('open'); }
      E.hint = E.plan.first ? 1 : 0;
    },
    cross() {
      const s = E.sofa;
      gait(s); move(s); shove(s); touch(s);
      if (G.state !== 'play') return;
      if (!E.lost) strike(s);
      if (E.phase !== 'cross') return;
      const front = s.x + s.dir * half(s);
      if (!s.gone && (front - (s.dir > 0 ? W - 18 : 18)) * s.dir >= 0) {      // 반대편 벽도 뜯고 나간다
        s.gone = true; look(-E.side, 'burst'); sfx('tear'); effect(2, s.dir > 0 ? W : 0, F - 6, { dir: s.dir, k: .5 }); kick(1, .5, s.dir);
      }
      if ((s.x - (s.dir > 0 ? W + N.half + 16 : -N.half - 16)) * s.dir >= 0) {
        if (!E.lost && E.stage) { shout('miss'); chat('failure'); }
        leave();
      }
    },
    home() {
      const s = E.sofa, at = E.side > 0 ? W - 48 : 48;
      if (E.t === 5) film('back');
      move(s); shove(s); strike(s);
      if ((s.x - at) * E.side < 0) return;
      // 들어온 벽에 도로 박혔다
      s.x = at; s.vx = 0; s.y = F; s.vy = 0;
      sfx('slam', .85); kick(1.4, .8, E.side); stop(4); effect(3, E.side > 0 ? W : 0, F - 4, { dir: E.side, k: .52 });
      const chain = { pairs: new Map() };
      for (const f of K.alive()) if (flying(f) && E.pass.seen.has(f) && Math.abs(f.x - s.x) < 96) { B.launch(f, -E.side * 7.4, chain); K.toss(f, -4.2); }      // 벽에서 튕겨 라그 쪽으로 돌아온다
      const n = run();
      if (E.stage === 2) { look(E.side, 'gone'); sfx('tear'); effect(2, E.side > 0 ? W : 0, F - 20, { dir: E.side, k: .64 }); film('lift'); go('lift'); return; }
      E.stage++; look(E.side, 'wide'); film('join'); go('join');
      most('riders', N.riders[E.stage]);
      if (E.stage === 2 && !n.tale.seven) {
        n.tale.seven = true;
        n.house ||= E.how.swap ? 'office' : E.how.air ? 'downstairs' : E.how.full ? 'moving' : 'night';      // 다음 방송에 이 집이 온다
      }
    },
    join() {
      if (E.t === 8) sfx('more');
      if (E.plan.house === 'moving' && E.t > 12) E.sofa.x += E.side * 9;      // 이삿날 집은 들어가서 다시 세워 온다
      if (E.t < N.join[E.stage - 1]) return;
      shout(E.stage > 1 ? 'seven' : 'five'); chat(E.stage > 1 ? 'greed' : 'crowd');
      cross();
    },
    // 일곱이 소파 밑으로 들어가 번쩍 든다
    lift() {
      if (E.t === 16) sfx('lift');
      if (E.t === N.lift - 14) sfx('feet');
      if (E.t < N.lift) return;
      E.stage = 3; run().tale.carry = true;
      shout('carry'); chat('carry'); cross();
    },
    collapse() {
      if (E.t < N.collapse) return;
      sfx('drag'); film('out'); E.sofa.dir = E.side; go('out');
    },
    // 주저앉은 채로 들어온 구멍으로 끌려 나간다
    out() {
      const s = E.sofa;
      s.vx = E.side * Math.min(4.6, .4 + E.t * .09); move(s);
      if ((s.x - (E.side > 0 ? W + N.half + 16 : -N.half - 16)) * E.side >= 0) leave();
    },
    gone() {
      if (E.t !== 26) return;
      for (const side of [1, -1]) if (E.walls[side].look !== 'whole') look(side, 'patch');
      sfx('patch', E.stage > 1 ? 1 : .6);
    },
  };
  function leave() { E.sofa = null; E.over = 0; E.remote = null; go('gone'); }

  function tick() {
    if (!E) return;
    const p = G.player, s = E.sofa;
    E.t++; E.age++;
    E.walls[1].t++; E.walls[-1].t++;
    for (const e of E.fx) e.t++;
    E.fx = E.fx.filter(e => e.t * e.fps / 60 < 8);
    if (E.item && ++E.item.t > 110) E.item = null;
    if (E.cushion && ++E.cushion.t > 60) E.cushion = null;
    if (E.puff && ++E.puff.t > 18) E.puff = null;
    if (E.remote && ++E.remote.t === 20) sfx('remote');      // 한 박자 늦게, 옆자리 투구 위에
    else if (E.remote?.t > 60) E.remote = null;
    if (E.hint && ++E.hint > 170) E.hint = 0;
    if (s) {
      s.ft++;
      s.above = !p.onGround && p.y < s.y - (E.stage > 2 ? 96 : 62) && Math.abs(p.x - s.x) < 70 ? (s.above || 0) + 1 : 0;      // 머리 위에 라그가 있으면 다 같이 올려다본다
      if (G.roomMod?.id === 'lag' && G.modT % 210 === 150) s.lag = 70;      // 렉은 소파도 멈춘다
      if (E.over && Math.abs(p.x - s.x) > half(s) + 8 && ++E.over > 4) { E.over = 0; E.cushion = { t: 0 }; }
    }
    if (E.t > N.over && E.phase !== 'wait' && E.phase !== 'gone') { leave(); return; }
    phases[E.phase]();
  }

  // ---------- 다시보기 ----------
  // 코너 이름이 들어간 말은 그 코너가 끼어 있던 날에만 쓴다
  const fits = (line, ids) => Object.entries(D.RELICS).every(([id, r]) => !line.includes(r.name) || ids.includes(id));
  const lines = (list, plan = E?.plan) => { const ids = plan ? [plan.id, ...plan.extras] : []; return list.filter(t => fits(t, ids)); };
  function vod(foe, taken) {
    const t = G.run?.next?.tale || {}, T = TEXT.vod, lose = foe === 'sofa' || foe === 'carry';
    SAVE.data.next.patch = !!t.fixed;
    const key = lose ? 'lose' : t.win ? 'win' : t.carry ? 'carry' : t.seven ? 'seven' : t.back ? 'return' : t.owned ? 'borrow' : t.open ? 'first' : null;
    if (!key) return null;
    const chance = { lose: 1, win: .7, carry: .6, seven: .45, return: .45, borrow: .4, first: SAVE.data.next.told ? .2 : 1 }[key], show = !taken && rng() < chance;
    if (show) SAVE.data.next.told = true;
    const cell = { first: 3, seven: 0, carry: 1, win: 1, lose: 2, return: 3, borrow: 0 }[key];
    return { comment: pick(T.comments[key] || T.comments.win), title: show ? pick(lines(T.titles[key])) : null, thumb: show ? pick(T.thumb[key] || T.thumb.win) : null, cell: show ? cell : null };
  }

  const next = G.next = {
    get on() { return E; }, picking: false, lines,
    loaned: id => !!loan(id), until: id => loan(id)?.until || null, got: () => G.run?.next?.got || null,
    busy: () => !!E && E.phase !== 'wait' && E.phase !== 'gone',
    clear() { E = null; next.picking = false; },
    boss() { expire('next', 'chapter'); if (G.run?.next) G.run.next.got = null; },
    deal, arrive, wall, help, tick, ride, settle, extra, own, vod,
    // 테스트창에서 이 방만 해 본다
    practice(house) {
      const f = pick({ ...D.MAIL, ...D.CHAPTERS[G.chapter].mail }.fights.filter(q => q.tier === 2));
      run().plan = null;
      G.mail.card = { ...f, kind: 'msg', mod: null, gift: 'corner', count: 8, next: makePlan(null, house) };
      G.room = f.room; B.enterRoom();
    },
  };
}
window.NEXT_RUN = { install };
})();
