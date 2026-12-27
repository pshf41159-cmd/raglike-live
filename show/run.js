/* 한 판의 규칙. 장르 효과, 알림 고르기와 보상, 상점, 배터리, 다시보기를 맡는다.
   sim.js는 정해진 자리에서 G.show의 함수를 부르기만 한다. 숫자와 글은 data.js, 알림마다의 싸움은 jobs.js,
   그림은 hud.js와 ui.js에 있다. */
(function () {
'use strict';
const D = window.DATA, S = D.SHOW, X = S.FX, SAVE = window.SHOW_SAVE;
const { struck, overlap, clamp } = window.CHAPTER_KIT;
const F = D.GROUND, GRAV = .36;
const copy = o => JSON.parse(JSON.stringify(o));
// 라그를 놓치면 멈추는 동작들. 겨누던 중이면 겨누기를 버리고 적힌 상태로 돌아간다.
const LOST = { move: 1, rest: 1, float: 1, think: 1, push: 1, idle: 1, run: 1, note: 'move', tell: 'rest', slam: 'think', dash: 'think', text: 'think' };
const STATS = ['mails', 'kills', 'bosses', 'foods', 'replies', 'strikes', 'justs', 'hurts', 'missed', 'spam', 'parcels', 'ghosts', 'revenge', 'spent', 'clean', 'choirs', 'shadows', 'quiets', 'hits', 'viewers'];

function install(G, rng) {
  const B = G.debug;
  const pick = list => list[Math.floor(rng() * list.length)];
  const shuffle = list => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const between = ([a, b]) => a + Math.floor(rng() * (b - a + 1));
  const emit = (type, extra) => G.events.push(Object.assign({ type }, extra));
  const sfx = (name, volume = 1) => emit('clash', { sfx: 'show_' + name, volume });
  const say = (text, x, y, color = '#F8FAFC', t = 50) => G.fx.push({ type: 'num', x, y, text, t, color });
  const has = id => G.player.relics.includes(id);
  const boxOf = (o, w = o.w, h = o.h, dx = 0, dy = 0) => ({ x: o.x + dx - w / 2, y: o.y + dy - h, w, h });
  const ragBox = () => { const p = G.player; return { x: p.x - 10, y: p.y - p.h + 4, w: 20, h: p.h - 4 }; };
  const alive = () => G.foes.filter(f => f.hp > 0 && !f.bg && f.state !== 'down');
  const near = (x, y, r, f) => { const b = boxOf(f), dx = x - clamp(x, b.x, b.x + b.w), dy = y - clamp(y, b.y, b.y + b.h); return dx * dx + dy * dy <= r * r; };
  const heal = n => { const p = G.player; p.hp = Math.min(p.max, p.hp + n); };
  const power = () => B.power();

  // ---------- 한 싸움 동안만 있는 것 ----------
  const fresh = () => ({ food: [], balls: [], sings: [], shadows: [], flames: [], coins: [], fx: [], later: [], beats: 0, sent: 0, odd: 0, sock: 0,
    quiet: 0, dark: 0, guardCd: 0, soft: 0, choirAt: -999, choir: null, strikeAt: -999, snack: 0, crit: null, stamped: false, lastSlow: -999 });
  let N = G.now = fresh();
  let own = 0;   // 장르 효과가 때리는 동안에는 박자를 세지 않는다

  // ---------- 장르 묶음 ----------
  const memo = {};
  function counts() {
    const { relics: r, evolutions: e } = G.player;
    if (memo.r === r && memo.rl === r.length && memo.e === e && memo.el === e.length) return memo.n;
    const n = {};
    for (const g of S.ORDER) n[g] = 0;
    for (const id of r) if (D.RELICS[id]?.genre) n[D.RELICS[id].genre]++;
    for (const i of e) if (S.GOLD[i]) n[S.GOLD[i]] += S.GOLD_WORTH;
    Object.assign(memo, { r, rl: r.length, e, el: e.length, n });
    return n;
  }
  const level = n => S.STEPS.filter(k => n >= k).length;
  const tier = g => level(counts()[g]);
  // 많이 모은 장르부터
  const ranked = () => { const n = counts(); return S.ORDER.filter(g => n[g] > 0).sort((a, b) => n[b] - n[a]); };

  function title() {
    const n = counts(), top = ranked().filter(g => n[g] >= 2).slice(0, 2).sort((a, b) => S.ORDER.indexOf(a) - S.ORDER.indexOf(b));
    const pool = S.TITLES[top.join('+') || 'none'] || S.TITLES.none;
    return pool[(G.run?.seed || 0) % pool.length];
  }
  function retitle(silent) {
    const t = title();
    if (!G.run || G.run.title === t) return;
    G.run.title = t;
    if (!silent) emit('retitle', { title: t });
  }

  // ---------- 때리기 ----------
  // 장르 효과의 피해. 보스에게는 흠집만 낸다(각 보스 파일의 skill 칸).
  function hit(f, dmg, dir = 0, kb = 0, stun = 0) {
    if (f.hp <= 0 || G.wx?.scene) return false;
    const keep = G.hitSrc;
    own++; G.hitSrc = 'echo';
    const ok = B.damageFoe(f, dmg, dir, kb);
    G.hitSrc = keep; own--;
    if (ok && stun && !f.boss && !f.heavy && f.hp > 0) f.stun = Math.max(f.stun, stun);
    return ok;
  }
  const toss = (f, vy) => { if (!f.boss && !f.heavy) { f.vy = vy; f.onGround = false; } };
  // 그림 효과. 시트마다의 칸 크기와 기준점은 hud.js가 안다.
  function fx(sheet, x, y, opt = {}) {
    const e = Object.assign({ sheet, x, y, dir: 1, k: 1, fps: 20, from: 0, n: 8, t: 0 }, opt);
    N.fx.push(e);
    return e;
  }
  const slow = (ms, rate = X.slowRate) => { if (SAVE.data.opts.slow) emit('slow', { ms, rate }); };
  const later = (n, run) => N.later.push({ n, run });

  // ---------- 소통: 답장 ----------
  function aimAt(x, y) {
    const p = G.player;
    let best = null, score = 460;
    for (const f of alive()) {
      const dx = f.x - x, d = Math.hypot(dx, f.y - f.h / 2 - y) + (dx * p.facing < -10 ? 150 : 0);
      if (d < score) { score = d; best = f; }
    }
    return best;
  }
  function shot(x, y, angle, dmg, push) {
    const v = X.reply.speed, s = B.shoot(x, y, Math.cos(angle) * v, Math.sin(angle) * v,
      { friendly: true, reply: true, auto: true, dmg, push, life: X.reply.life, text: '', from: x + Math.cos(angle) * 4000, born: G.frame });
    s.r = 10;
    return s;
  }
  function send(big, target, x = G.player.x + G.player.facing * 20, y = G.player.y - 26) {
    const p = G.player, t = target || aimAt(x, y);
    const a = t ? Math.atan2(t.y - t.h / 2 - y, t.x - x) : p.facing > 0 ? 0 : Math.PI;
    const dmg = X.reply.dmg * power();
    shot(x, y, a, dmg, big ? 8 : 0);
    if (has('split')) for (const off of [-.32, .32]) shot(x, y, a + off, dmg * .5, big ? 6 : 0);
    sfx('reply', big ? .9 : .6);
  }
  function countReply(auto) {
    const r = G.run;
    r.stats.replies++; N.sent++;
    if (auto && has('banner')) heal(.25);
    if (!has('all') || N.sent % X.reply.all) return;
    // 전체 답장: 화면의 모두에게 한 통씩
    alive().slice(0, X.reply.allMax).forEach((f, i) => later(4 + i * 4, () => { if (f.hp > 0) send(false, f); }));
    say('전체 답장', G.player.x, G.player.y - 62, S.GENRES.talk.color, 54);
  }

  // ---------- 먹방: 음식 ----------
  function drop(x, y) {
    if (N.food.length > 5) N.food.shift();
    N.food.push({ x: clamp(x, 34, G.layout.width - 34), y, vx: (rng() - .5) * 2.4, vy: -4.6, cell: Math.floor(rng() * 8), life: X.food.life, age: 0 });
    sfx('food_drop');
  }
  const likesFood = () => tier('eat') > 0 || ['seconds', 'spicy', 'fridge', 'popbox'].some(has);
  function eat(o) {
    const p = G.player, r = G.run, t = tier('eat');
    heal(X.food.heal);
    r.stats.foods++;
    if (has('seconds') && r.grown < X.food.growMax) { r.grown += X.food.grow; p.max += X.food.grow; heal(X.food.grow); }
    if (has('spicy')) r.spicy = X.food.spicy;
    if (t >= 2) { if (!(r.full > 0)) say('배부름', p.x, p.y - 60, S.GENRES.eat.color, 54); r.full = X.food.full; }
    fx('munch', p.x + p.facing * 6, p.y - 34, { k: .42, fps: 22 });
    say('+' + X.food.heal, o.x, o.y - 26, '#a4dacb', 34);
    sfx('food_eat');
  }
  function belly() {
    const p = G.player, b = X.belly;
    fx('belly', p.x, p.y, { k: .82, fps: 22 });
    sfx('belly');
    for (const f of alive()) if (near(p.x, p.y - 18, b.r, f)) hit(f, b.dmg * power(), Math.sign(f.x - p.x) || p.facing, b.kb);
  }
  function flame() {
    const p = G.player;
    N.flames.push({ x: p.x + p.facing * 14, y: p.y, dir: p.facing, t: 0, dmg: X.flame.dmg * power() });
    fx('flame', p.x + p.facing * 14, p.y, { dir: p.facing, k: .74, fps: 18 });
  }

  // ---------- 스포츠: 볼링공과 스트라이크 ----------
  function bowl() {
    const p = G.player, b = X.ball;
    while (N.balls.length >= b.max) N.balls.shift();
    N.balls.push({ x: p.x + p.facing * 30, y: p.y, vx: p.facing * b.speed, vy: 0, roll: 0, life: b.life, hit: new Set(), banks: 0, dmg: b.dmg * power(), lastSwing: p.attack, chain: { pairs: new Map() } });
    sfx('ball');
  }
  function strike(x, y = F) {
    if (tier('sport') < 3 || G.frame - N.strikeAt < 150) return;
    const c = X.sport;
    N.strikeAt = G.frame; G.run.stats.strikes++;
    fx('strike', clamp(x, 120, G.layout.width - 120), y, { k: .7, fps: 14 });
    sfx('strike'); emit('stamp', { cell: 4, small: true }); emit('huntKick', { dir: 1, mass: 1.3, vertical: .8 });
    for (const f of alive()) if (!f.boss) { hit(f, c.strikeDmg * power(), Math.sign(f.x - x) || 1, 0, c.strikeStun); if (f.hp > 0) toss(f, -6.4); }
    B.addViewers(c.viewers);
  }

  // ---------- 노래: 음파와 떼창 ----------
  function sing() {
    const p = G.player, c = X.sing, big = tier('song') >= 2;
    for (const dir of [-1, 1]) N.sings.push({ x: p.x + dir * 18, y: p.y, dir, t: 0, life: big ? c.lifeSet : c.life, big, dmg: (big ? c.dmgSet : c.dmg) * power(), hit: new Set() });
    sfx('wave', .85);
  }
  function choir() {
    N.choirAt = G.frame; N.choir = { t: 0 };
    G.run.stats.choirs++;
    sfx('choir');
  }

  // ---------- 공포: 그림자 망치 ----------
  function shade(target, wait = 0, stun = X.shadow.stun) {
    const c = X.shadow;
    if (N.shadows.length >= c.max || !target) return;
    N.shadows.push({ on: target.hp == null ? null : target, x: target.x, y: target.hp == null ? target.y : Math.min(F, target.y), t: -wait, stun, dir: target.x < G.player.x ? -1 : 1 });
    G.run.stats.shadows++;
  }

  // ---------- 매 틱 ----------
  const land = o => {
    const y0 = o.y;
    o.vy = Math.min(8, o.vy + GRAV); o.y += o.vy;
    if (o.vy >= 0) for (const [x, y, w] of G.layout.plats || []) if (y0 <= y + .01 && o.y >= y && o.x > x && o.x < x + w) { o.y = y; o.vy = 0; return true; }
    if (o.y >= F) { o.y = F; o.vy = 0; return true; }
    return false;
  };
  function moveThings() {
    const W = G.layout.width, rag = ragBox();
    // 음식: 튀어나와 바닥에 놓인다. 닿으면 먹는다.
    for (const o of N.food) {
      o.age++; o.life--; o.x = clamp(o.x + o.vx, 24, W - 24);
      if (land(o)) o.vx *= .6;
      if (o.age > 14 && overlap({ x: o.x - 15, y: o.y - 26, w: 30, h: 28 }, rag)) { o.life = 0; eat(o); }
    }
    N.food = N.food.filter(o => o.life > 0);
    // 볼링공: 벽에서 한 번 돌아온다. 망치로 다시 치면 더 세게 간다.
    const b = X.ball;
    for (const o of N.balls) {
      o.life--; o.x += o.vx; o.roll += Math.abs(o.vx); land(o);
      const s = struck(G, o, { x: o.x - b.r - 4, y: o.y - b.r * 2 - 6, w: b.r * 2 + 8, h: b.r * 2 + 8 });
      if (s) { o.vx = s.dir * (b.back + s.level * .8); o.hit.clear(); o.banks = 0; o.life = b.life; o.chain = { pairs: new Map() }; sfx('ball', 1); }
      if (o.x < b.r || o.x > W - b.r) { o.x = clamp(o.x, b.r, W - b.r); o.vx *= -.86; o.hit.clear(); if (++o.banks > 1) o.life = 0; }
      for (const f of alive()) {
        if (o.hit.has(f) || !overlap({ x: o.x - b.r, y: o.y - b.r * 2, w: b.r * 2, h: b.r * 2 }, boxOf(f))) continue;
        o.hit.add(f);
        hit(f, o.dmg, Math.sign(o.vx), 0, 20);
        if (f.boss || f.heavy) { o.vx *= -.8; o.vy = -3; if (++o.banks > 1) o.life = 0; break; }
        B.launch(f, Math.sign(o.vx) * b.back, o.chain); o.vx *= .95;
        if (o.hit.size >= X.sport.strike) strike(o.x, o.y);
      }
      if (o.life <= 0) G.fx.push({ type: 'dust', x: o.x, y: o.y, t: 14, life: 14, big: false });
    }
    N.balls = N.balls.filter(o => o.life > 0);
    // 음파
    const c = X.sing;
    for (const w of N.sings) {
      w.t++; w.x += w.dir * c.speed;
      const box = { x: w.x - c.w / 2, y: w.y - (w.big ? c.hSet : c.h), w: c.w, h: (w.big ? c.hSet : c.h) + 6 };
      if (has('loud')) B.reflectInBox(box);
      for (const f of alive()) if (!w.hit.has(f) && overlap(box, boxOf(f))) {
        w.hit.add(f); hit(f, w.dmg, w.dir, w.big ? 0 : 3, w.big ? 26 : 14);
        if (w.big && f.hp > 0) toss(f, c.lift);
      }
    }
    N.sings = N.sings.filter(w => w.t < w.life && w.x > -30 && w.x < W + 30);
    // 불
    for (const q of N.flames) if (X.flame.at.includes(++q.t)) {
      const box = { x: q.dir > 0 ? q.x : q.x - X.flame.w, y: q.y - X.flame.h, w: X.flame.w, h: X.flame.h + 4 };
      for (const f of alive()) if (overlap(box, boxOf(f))) hit(f, q.dmg, q.dir, 2, 10);
    }
    N.flames = N.flames.filter(q => q.t < 20);
    // 그림자 망치
    const d = X.shadow;
    for (const s of N.shadows) {
      s.t++;
      if (s.t < 2 && s.on && s.on.hp > 0) { s.x = s.on.x; s.y = Math.min(F, s.on.y); }
      if (s.t === 1) sfx('shadow', .8);
      if (s.t !== d.hit) continue;
      for (const f of alive()) if (near(s.x, s.y - 18, d.r, f)) hit(f, d.dmg * power(), Math.sign(f.x - s.x) || s.dir, 3, s.stun);
    }
    N.shadows = N.shadows.filter(s => s.t < 26);
    // 떼창
    if (N.choir && ++N.choir.t === X.choir.wait) for (const f of alive()) hit(f, X.choir.dmg * power(), 0, 0, X.choir.stun);
    if (N.choir?.t > 74) N.choir = null;
    // 동전
    for (const o of N.coins) { o.t++; o.x += o.vx; o.vy += .3; o.y += o.vy; if (o.y > F - 4 && o.vy > 0) { o.y = F - 4; o.vy *= -.5; o.vx *= .7; } }
    N.coins = N.coins.filter(o => o.t < 60);
  }
  function charging() {
    const p = G.player, c = X.asmr;
    if (!(p.charge > 8) || p.plunge) return;
    if (has('sock') && N.sock < c.sockMax && p.hp < p.max && ++N.soft % c.sock === 0) { N.sock++; heal(1); }
    if (has('tingle')) for (const f of alive()) {
      const gap = p.x - f.x;
      if (f.boss || f.heavy || f.flight || f.state === 'spawn' || Math.abs(gap) > c.pullR || Math.abs(gap) < 36 || Math.abs(p.y - f.y) > 70) continue;
      f.x += Math.sign(gap) * c.pull;
    }
  }
  function hush(n) {
    N.quiet = Math.max(N.quiet, n);
    for (const s of G.shots) if (!s.friendly) s.slowUntil = G.frame + n;
  }
  function arriveBoss() {
    if (SAVE.has('chair')) heal(30);
    N.snack = has('popbox') ? X.food.bossMore : X.food.boss;
  }
  function bossSnack() {
    const w = G.wx;
    if (!w || !likesFood() || G.state !== 'play') return;
    const b = G.foes.find(f => f.boss && f.hp > 0);
    if (!b || w.ending) return;
    if (--N.snack <= 0) { N.snack = has('popbox') ? X.food.bossMore : X.food.boss; drop(b.x + (G.player.x < b.x ? -60 : 60), F - 60); }
    // 크게 한 방 먹이면 음식도 튀어나온다
    if (w.crit && w.crit !== N.crit) { N.crit = w.crit; if (tier('eat')) drop(b.bg ? w.crit.x ?? b.x : b.x, b.bg ? 210 : Math.min(F, b.y) - 40); }
  }

  // ---------- 알림 고르기 ----------
  const free = genre => Object.keys(S.CORNERS[genre]).filter(id => !has(id) || G.next?.loaned(id));      // 옆집에서 빌린 것은 제 것으로 얻을 수 있다
  function genreSet(n) {
    const open = S.ORDER.filter(g => free(g).length), top = ranked().filter(g => open.includes(g));
    const out = [];
    if (top.length && rng() < .62) out.push(top[0]);
    if (top.length > 1 && rng() < .35) out.push(top[1]);
    for (const g of shuffle(open)) if (out.length < n && !out.includes(g)) out.push(g);
    return shuffle(out.slice(0, n));
  }
  const some = (chapter, n) => Math.max(1, Math.round(n * (chapter ? .8 : 1)));
  function special(kind) {
    const k = S.KINDS[kind], card = { kind, job: kind !== 'ad', from: pick(k.from), line: pick(k.line), tier: 2, room: Math.floor(rng() * 3), waves: [], mod: null };
    if (k.range) card.range = k.range.map(n => some(G.chapter, n)); else card.count = some(G.chapter, between(k.count));
    if (kind === 'revenge') card.who = SAVE.data.killer;
    return card;
  }
  function deal(T) {
    const m = G.mail, p = G.player, r = G.run;
    const [lo, hi] = T.tiers[Math.min(m.opened, T.tiers.length - 1)];
    const unused = T.fights.filter(f => f.tier >= lo && f.tier <= hi && !m.used.includes(f.line));
    const fights = shuffle(unused.length > 1 ? unused : T.fights.filter(f => f.tier >= lo - 1 && f.tier <= hi));
    let at = 0;
    // 장이 넘어갈수록 무리마다 한둘이 더 온다. 정예는 늘 마지막 자리라 앞에 끼워 넣는다.
    const more = S.CROWD[G.chapter] || 0;
    const crowd = waves => waves.map(list => {
      const base = list.filter(e => e[3] == null), out = list.slice();
      for (let i = 0; i < more && base.length; i++) { const e = pick(base), side = rng() < .5 ? -1 : 1; out.unshift([e[0], clamp(e[1] + side * (70 + rng() * 60), 210, 630), e[2] + 60 + i * 50]); }
      return out;
    });
    const message = () => {
      const f = fights[at++ % fights.length], mod = f.tier > 1 && rng() < .3 ? pick(G.roomMods) : null;
      return { ...f, waves: crowd(f.waves), kind: 'msg', mod, count: between(T.count[f.tier]) + (mod ? T.twist : 0) };
    };
    const early = !G.chapter && !m.opened;
    const bag = [], add = (kind, n) => { if (!r.recent.includes(kind)) for (let i = 0; i < n; i++) bag.push(kind); };
    add('group', 6);
    if (!early || SAVE.data.runs) { add('call', 6); add('spam', 6); add('parcel', 6); }
    if (!early) {
      add('gold', 5);
      if (r.ad !== G.chapter && G.viewers >= 90) add('ad', 6);
      if (r.ghost !== G.chapter && (G.chapter || m.opened > 1)) add('ghosted', 5);
      if (!r.revenge && SAVE.data.killer && r.beat !== SAVE.data.killer) add('revenge', 12);
    }
    const cards = [message()];
    if (early && !SAVE.data.runs) cards.push(message());
    while (cards.length < 3) {
      const left = bag.filter(k => !cards.some(c => c.kind === k));
      cards.push(left.length ? special(pick(left)) : message());
    }
    if (p.hp < p.max * T.restAt && m.rests < T.restMax) {
      const [from, line] = T.rests[(m.opened + m.rests) % T.rests.length];
      cards[2] = { kind: 'rest', from, line, rest: true, gift: 'heal', count: T.rest, heal: T.restHeal };
    }
    // 셋 가운데 하나는 싸우지 않는 미니게임. 그 장의 둘을 다 할 때까지 기다린다. 맨 처음 알림함만 싸움을 먼저 보여 준다.
    const tale = early && !SAVE.data.runs ? null : G.tale?.card(T);
    if (tale) cards[1] = tale;
    // 카드마다 줄 것을 미리 정해 보여 준다. 장르를 고르는 것이 곧 길을 고르는 것이다.
    const genres = genreSet(3), corners = [];
    cards.forEach((c, i) => {
      if (c.rest || c.kind === 'tale') return;
      c.gift = S.KINDS[c.kind].gift || (genres[i] ? 'corner' : 'maxhp');
      if (c.gift === 'corner') { c.genre = genres[i]; corners.push(c); }
    });
    if (corners.length > 1) {
      const c = corners.at(-1);
      if (p.hammers.length < 2 && (m.opened === 1 || rng() < .16)) c.gift = 'hammer';
      else if (rng() < .13) c.gift = 'maxhp';
      if (c.gift !== 'corner') delete c.genre;
    }
    const out = shuffle(cards);
    G.next?.deal(out, T.twist);
    return out;
  }

  // ---------- 보상 ----------
  function corners(genre, n, skip = []) {
    const mine = shuffle(free(genre)).filter(id => !skip.includes(id)).slice(0, n);
    if (mine.length < n) for (const g of shuffle(S.ORDER.filter(o => o !== genre))) for (const id of shuffle(free(g)).slice(0, 1)) if (mine.length < n) mine.push(id);
    return mine.map(id => ({ type: 'relic', id }));
  }
  function golds(n) {
    const own = G.player.evolutions, rank = ranked();
    const list = shuffle(D.EVOLUTIONS.map((_, i) => i).filter(i => !own.includes(i)));
    const best = list.filter(i => rank.indexOf(S.GOLD[i]) >= 0).sort((a, b) => rank.indexOf(S.GOLD[a]) - rank.indexOf(S.GOLD[b]))[0];
    const out = best == null ? list : [best, ...list.filter(i => i !== best)];
    return out.slice(0, n).map(id => ({ type: 'evolution', id }));
  }
  const spareHammers = n => shuffle(Object.keys(D.HAMMERS).filter(id => !G.player.hammers.includes(id))).slice(0, n).map(id => ({ type: 'hammer', id }));
  const topGenre = () => ranked().find(g => free(g).length) || shuffle(S.ORDER).find(g => free(g).length);
  const fallback = list => list.length ? list : [{ type: 'maxhp' }];
  let source = null;   // 다시 뽑을 때 같은 규칙으로 뽑는다
  const present = make => { source = make; G.rerolled = !SAVE.has('silver'); return fallback(make()); };
  function gifts(card) {
    const g = card.gift;
    if (g === 'gold') return present(() => { const list = golds(3); return list.length > 1 ? list : [...list, ...corners(topGenre(), 3 - list.length)]; });
    if (g === 'hammer') return present(() => spareHammers(3));
    if (g === 'maxhp') return present(() => [{ type: 'maxhp' }, ...corners(topGenre(), 2)]);
    return present(() => corners(card.genre || topGenre(), 3));
  }
  // 보스를 잡으면 대표 코너 둘과 다른 것 하나
  function bossGifts() {
    return present(() => {
      const list = golds(2);
      if (G.player.hammers.length < 2) list.push(...spareHammers(1));
      return [...list, ...corners(topGenre(), 3 - list.length)];
    });
  }
  function reroll() {
    if (G.state !== 'reward' || G.rerolled || !source) return false;
    G.rerolled = true; G.rewards = fallback(source());
    sfx('ui_pick');
    return true;
  }
  // 방송을 켜기 전에 고르는 코너. 가 본 장에서 시작하면 그만큼 더 고른다.
  function draft() {
    const r = G.run;
    G.drafting = false;
    if (!r || !(r.draft > 0)) return false;
    r.draft--;
    const gold = r.goldFirst; r.goldFirst = false;
    G.rewards = present(() => gold ? golds(3) : genreSet(3).map(g => corners(g, 1)[0]));
    G.drafting = true; G.state = 'reward';
    return true;
  }
  // 무엇을 얻은 뒤. 묶음이 새로 켜지면 알린다.
  let before = {};
  function gained() {
    const now = counts();
    for (const g of S.ORDER) if (level(now[g]) > level(before[g] || 0)) emit('set', { genre: g, tier: level(now[g]) });
    before = { ...now };
    retitle();
  }

  // ---------- 상점 ----------
  const price = type => Math.max(5, Math.round(S.SHOP[type] * Math.pow(S.SHOP.chapter, G.chapter) * (SAVE.has('adboard') ? .8 : 1) / 5) * 5);
  function stock() {
    const top = topGenre(), out = [];
    if (top) out.push({ ...corners(top, 1)[0], price: price('corner') });
    const other = corners(shuffle(S.ORDER.filter(g => g !== top && free(g).length))[0] || top, 1, out.map(o => o.id))[0];
    if (other) out.push({ ...other, price: price('corner') });
    const gold = golds(1)[0], hammer = spareHammers(1)[0];
    if (gold && (rng() < .6 || !hammer)) out.push({ ...gold, price: price('gold') });
    else if (hammer) out.push({ ...hammer, price: price('hammer') });
    while (out.length < 3) out.push({ type: 'maxhp', price: price('maxhp') });
    return out.slice(0, 3);
  }
  function openShop(card) {
    G.run.ad = G.chapter;
    G.shop = { card, items: stock(), heal: price('heal'), reroll: price('reroll'), healed: false };
    G.state = 'shop';
    emit('shop');
  }
  function pay(n) {
    if (G.viewers < n) { sfx('ui_deny'); return false; }
    G.viewers -= n; G.run.stats.spent += n;
    sfx('ui_buy');
    return true;
  }
  function buy(i) {
    const shop = G.shop, p = G.player;
    if (G.state !== 'shop' || !shop) return false;
    if (i === 'heal') { if (shop.healed || p.hp >= p.max || !pay(shop.heal)) return false; shop.healed = true; heal(45); return true; }
    if (i === 'reroll') { if (!pay(shop.reroll)) return false; shop.items = stock(); shop.reroll = Math.round(shop.reroll * 1.5 / 5) * 5; return true; }
    const o = shop.items[i];
    if (!o || o.sold || !pay(o.price)) return false;
    o.sold = true;
    if (o.type === 'relic' && !G.next?.own(o.id)) { p.relics.push(o.id); B.gainRelic(o.id); }
    if (o.type === 'evolution') p.evolutions.push(o.id);
    if (o.type === 'maxhp') { p.max += 15; heal(15); }
    if (o.type === 'hammer') { if (p.hammers.length < 2) p.hammers.push(o.id); else { p.hammers[1] = o.id; if (p.active === 1) p.combo = 0; } }
    gained();
    return true;
  }
  function leaveShop() {
    if (G.state !== 'shop') return;
    G.mail.left = Math.max(1, G.mail.left - (G.shop.card.count || 2));
    G.run.stats.mails += G.shop.card.count || 2;
    G.shop = null;
    B.openInbox();
  }

  // ---------- 방송 하나 ----------
  function makeRun() {
    const battery = S.BATTERY + (SAVE.has('battery') ? 1 : 0), stats = {};
    for (const k of [...STATS, ...(D.NEXT?.STATS || [])]) stats[k] = 0;
    return { battery, batteryMax: battery, draft: (SAVE.has('mug') ? 1 : 0) + G.chapter * 2, goldFirst: SAVE.has('gold'), doll: SAVE.has('doll'),
      seed: Math.floor(rng() * 97), title: '', eaten: 0, grown: 0, full: 0, spicy: 0, time: 0, recent: [], ad: -1, ghost: -1, revenge: false, beat: null,
      foe: null, over: false, paid: 0, stats };
  }
  // 새 방송. 방송실에 놓인 물건이 여기서 힘을 낸다.
  function begin() {
    const p = G.player;
    G.run = makeRun();
    if (SAVE.has('foam')) { p.max += 15; p.hp = p.max; }
    if (SAVE.has('monitor2')) { const h = spareHammers(1)[0]; if (h) p.hammers.push(h.id); }
    G.vod = null; before = { ...counts() };
    retitle(true);
  }
  function keep(boss) {
    const m = G.mail;
    return { run: G.run || null, mail: boss || !m ? null : { left: m.left, total: m.total, opened: m.opened, rests: m.rests, used: m.used } };
  }
  function restore(from) {
    G.run = from.run?.stats ? { ...makeRun(), ...copy(from.run) } : { ...makeRun(), draft: 0 };
    G.run.over = false; G.vod = null; memo.r = null; before = { ...counts() };
    retitle(true);
  }
  const best = s => { s.hits = Math.max(s.hits || 0, G.bestHits || 0); s.viewers = Math.max(s.viewers || 0, G.peakViewers || 0); };
  const kindOf = o => o?.kind && (D.FOES[o.kind] || D.BOSSES[o.kind] || D.NEXT?.KINDS.includes(o.kind)) ? o.kind : null;
  function fell(source) {
    const r = G.run;
    if (!r || r.over) return;
    const boss = G.foes.find(f => f.boss && f.hp > 0);
    r.foe = kindOf(source) || (boss ? boss.kind : r.foe) || kindOf(alive().sort((a, b) => Math.abs(a.x - G.player.x) - Math.abs(b.x - G.player.x))[0]) || 'none';
    r.full = r.spicy = 0;
    r.battery = Math.max(0, r.battery - 1);
    best(r.stats);
    if (G.checkpoint) { G.checkpoint.run = copy(r); emit('checkpoint'); }
    if (!r.battery) finish('dead');
  }

  // ---------- 다시보기 ----------
  const whoIs = kind => D.BOSSES[kind]?.name || S.CALLED[kind] || D.MAIL.names[kind] || '추랑이';
  const faceOf = kind => S.FACES[kind] ?? { gold: 11, thief: 11, pitcher: 12, pusher: 13, ghosted: 15, mini: 1, sofa: 0, carry: 5 }[kind] ?? null;
  // 엔딩 하나의 기록. 마지막 공연은 'crown'
  const endOf = id => !id || !D.STORY ? null : id === 'crown' ? { ...D.STORY.CROWN, name: D.STORY.CROWN.label, title: pick(D.STORY.CROWN.win), thumb: pick(D.STORY.CROWN.thumb), whole: true }
    : D.STORY.ENDINGS.find(e => e.id === id) || null;
  function subsOf(kind, end) {
    const s = G.run.stats, c = S.SUBS;
    // 중간에서 끝나는 엔딩은 처음 볼 때 크게, 다시 볼 때는 간 만큼 준다
    const won = kind !== 'win' ? 0 : !end || end.whole || end.chapter >= (D.LAST_CHAPTER ?? 5) ? c.win : SAVE.data.ends[end.id] > 1 ? c.again * (end.chapter + 1) : c.first;
    return Math.round((c.base + s.mails * c.mail + s.kills * c.kill + s.bosses * c.boss + s.clean * c.clean + s.strikes * c.strike + won) * (G.hard ? c.hard : 1));
  }
  function comments(kind, foe, end, next) {
    const V = S.VOD, s = G.run.stats, out = [], names = shuffle(V.names);
    for (const line of shuffle(end?.comments || []).slice(0, 2)) out.push({ name: names[out.length], text: line });
    if (kind === 'dead') out.push({ name: whoIs(foe), text: V.pin[foe] || V.pin.none, pin: true, face: faceOf(foe) });
    if (next) out.push({ name: names[out.length], text: next.comment });
    // 같은 항목은 더 높은 기준의 말만 남긴다
    const said = new Map();
    for (const [key, min, line] of V.notes) if ((s[key] || 0) >= min) said.set(key, line.replace('{v}', Math.round(s[key])));
    for (const line of shuffle([...said.values()]).slice(0, 3)) out.push({ name: names[out.length], text: line });
    for (const line of shuffle(V.plain)) if (out.length < 4) out.push({ name: names[out.length], text: line });
    return out.slice(0, 4);
  }
  // 처음 본 엔딩은 방송실에 물건 하나를 남기고, 일곱을 다 보면 마지막 알림이 온다
  function keepsakes(kind, id) {
    const n = id === 'crown' ? SAVE.data.crown : SAVE.data.ends[id];
    if (kind !== 'win' || n !== 1) return [];
    return ['keep:' + id, ...(id !== 'crown' && G.tale?.crowned() ? ['keep:call'] : [])];
  }
  // 방송이 끝났다. 구독자를 더하고 다시보기 하나를 남긴다. kind: dead 짐, end 스스로 끔, win 다 깸
  function finish(kind, id) {
    const r = G.run, end = endOf(id);
    if (!r || r.over && kind !== 'win') return G.vod;
    const s = r.stats, V = S.VOD, foe = r.foe || 'none', bossed = !!D.BOSSES[foe], group = kind === 'dead' && bossed ? 'boss' : kind;
    best(s);
    const total = subsOf(kind, end), gain = Math.max(1, total - (r.paid || 0)), min = Math.max(1, Math.round(r.time / 3600));
    const fill = t => t.replaceAll('{who}', whoIs(foe)).replaceAll('{min}', min).replaceAll('{n}', s.mails);
    const from = SAVE.data.subs, to = from + gain;
    const poses = { dead: [[0, 0], [1, 1], [4, 3], [5, 0]], boss: [[0, 0], [1, 5], [4, 1]], end: [[5, 2], [2, 3]], win: [[3, 4], [2, 2]] }[group];
    const [rag, chu] = pick(poses);
    const crown = D.STORY?.CROWN, fallen = kind === 'dead' && foe === 'last', next = G.next?.vod(kind === 'dead' ? foe : null, !!end || fallen);      // 옆집이 왔던 방송
    const title = end?.title || (fallen ? pick(crown.lose) : next?.title || fill(pick(V[group])));
    G.vod = {
      kind, foe: kind === 'dead' ? foe : null, end: id || null, title, thumb: end?.thumb || next?.thumb || fill(pick(V.thumb[group])), next: next?.cell ?? null, rag, chu, face: faceOf(foe),
      deco: shuffle(kind === 'win' ? [0, 1, 2, 4] : [0, 1, 2, 3, 5, 6, 7]).slice(0, 2), genre: ranked()[0] || null, show: r.title,
      views: Math.round((gain * 37 + s.viewers * 6 + s.mails * 20) * (.85 + rng() * .3)), min, chapter: end?.chapter ?? Math.min(G.chapter, D.LAST_CHAPTER ?? 99), gain, from, to,
      stats: { mails: s.mails, kills: s.kills, bosses: s.bosses, hits: s.hits, viewers: s.viewers }, comments: comments(kind, foe, end, next),
      opened: [...keepsakes(kind, id), ...S.UNLOCKS.filter(u => u.need > from && u.need <= to).map(u => u.id)], hard: !!G.hard,
    };
    r.over = true; r.paid = total;
    const d = SAVE.data;
    d.subs = to; d.runs++; if (kind === 'win') d.wins++;
    d.far = Math.max(d.far, Math.min(G.chapter, D.LAST_CHAPTER ?? 99));
    if (kind === 'dead') d.killer = bossed ? { wilds: 'noter', bathman: 'soaper', pilot: 'chuter', skipper: 'roper', cameraman: 'lighter', clocker: 'winder', last: 'guard' }[foe] || null
      : { mini: 'guard', pusher: 'carrier', pitcher: 'bow', thief: 'runner', gold: 'runner', ghosted: 'shieldy', none: null }[foe] ?? (S.FACES[foe] != null ? foe : null);
    d.best.mails = Math.max(d.best.mails, s.mails); d.best.viewers = Math.max(d.best.viewers, s.viewers); d.best.hits = Math.max(d.best.hits, s.hits);
    d.vods.unshift({ title: G.vod.title, thumb: G.vod.thumb, rag, chu, deco: G.vod.deco, foe: G.vod.foe, next: G.vod.next, end: id || null, chapter: G.vod.chapter, views: G.vod.views, gain, kind, at: Date.now() });
    d.vods.length = Math.min(d.vods.length, 6);
    SAVE.store();
    // 이어하기를 지운다. 다 깬 뒤 방송 연장을 고르면 그때 다시 생긴다.
    G.checkpoint = null; emit('runover');
    return G.vod;
  }

  // ---------- sim.js가 부르는 자리 ----------
  const show = G.show = {
    startAt: 0,        // 몇 장부터 시작할지. 시작 화면이 적는다
    counts, tier, level, ranked, title, price, whoIs, faceOf, reroll, buy, leaveShop, openShop, finish, bossGifts, gifts, draft, deal, begin, keep, restore, fell, gained,
    // 다른 파일이 쓰는 도구
    kit: { pick, shuffle, between, emit, sfx, say, has, boxOf, ragBox, alive, near, heal, power, hit, toss, fx, slow, later, drop, clamp, overlap, struck, get now() { return N; } },
    wide: () => SAVE.has('rack'),
    clear() { N = G.now = fresh(); G.job = null; G.shop = null; G.drafting = false; G.tale?.clear(); G.next?.clear(); },
    // 방에 들어섰다
    arrive() {
      const r = G.run;
      const card = G.mail?.card;
      if (!r) return;
      G.tale?.arrive(card);
      G.next?.arrive(card);
      if (G.isBossRoom()) { arriveBoss(); return; }
      if (!card) return;
      if (has('fridge') && !S.KINDS[card.kind].quiet) drop(G.player.x + 46, F - 40);
      if (card.kind !== 'msg' && !S.KINDS[card.kind].quiet) r.recent = [...r.recent, card.kind].slice(-2);
      if (card.kind === 'ghosted') r.ghost = G.chapter;
      if (card.kind === 'revenge') r.revenge = true;
    },
    enter(card) { return !!card.job && show.jobs.enter(card); },
    // 이 알림이 끝나 몇 건이 지워지는지
    tally(card, clean, bonus) {
      const r = G.run, j = G.job;
      let n = (j?.count ?? card.count ?? 8) + (clean && !S.KINDS[card.kind].quiet ? bonus : 0) + (j?.bonus || 0);
      n = Math.max(1, Math.round(n));
      if (r) { r.stats.mails += n; if (clean) r.stats.clean++; }
      if (SAVE.has('drawer')) heal(10);
      return n;
    },
    // 마지막 한 마리가 쓰러지고 처음 조용해진 순간
    cleared() {
      if (N.stamped || G.isBossRoom() || !G.mail?.card || G.job?.silent) return;
      N.stamped = true;
      emit('stamp', { cell: G.job?.stamp ?? 0 });
    },
    tick() {
      const r = G.run;
      if (!r) return;
      r.time++;
      if (r.spicy > 0) r.spicy--;
      if (r.full > 0 && tier('eat') < 3) r.full--;
      if (N.quiet > 0) N.quiet--;
      if (N.dark > 0) N.dark--;
      if (N.guardCd > 0) N.guardCd--;
      for (const o of N.later) o.n--;
      const due = N.later.filter(o => o.n <= 0);
      N.later = N.later.filter(o => o.n > 0);
      for (const o of due) o.run();
      charging();
      const p = G.player;
      if (p.dash > 0 && has('ghost')) for (const f of alive()) if (!f.boss && G.frame - (f.shadeAt || -999) > X.shadow.ghost && overlap(ragBox(), boxOf(f))) { f.shadeAt = G.frame; shade(f, 4); }
      moveThings();
      if (G.wx) bossSnack();
      if (G.state === 'play') show.jobs.step();
      if (G.state === 'play') G.tale?.tick();
      if (G.state === 'play') G.next?.tick();
      for (const e of N.fx) e.t++;
      N.fx = N.fx.filter(e => e.t * e.fps / 60 < e.n);
    },

    // ----- 휘두르기 -----
    power: () => G.run?.full > 0 && tier('eat') >= 2 ? X.food.fullMul : 1,
    blow: a => a.level === 3 && tier('asmr') >= 2 ? X.asmr.mul : 1,
    // 망치가 떨어진 순간. 맞혔는지와 상관없이 한 번
    impact(a) {
      G.tale?.impact(a);
      const talk = tier('talk');
      if (talk && (a.finished || talk >= 3)) { send(a.finished); countReply(true); }
      if (!a.finished) return;
      if (G.run?.full > 0 && tier('eat') >= 2) belly();
      if (G.run?.spicy > 0) flame();
      if (tier('sport') >= 2) bowl();
    },
    // 망치에 하나가 맞을 때마다
    struck(a, f, point) {
      const song = tier('song'), c = X.sing;
      N.beats++;
      if (song && N.beats % c.every === 0) sing();
      if (has('loud') && N.beats % c.loud === 0) { if (song) later(9, sing); else sing(); }
      if (a.level === 3 && !a.hushed) {
        a.hushed = true;
        const set = tier('asmr') >= 2, whisper = has('whisper');
        if (set || whisper) { fx('quiet', point.x, point.y, { k: .8, fps: 15 }); sfx('quiet'); G.run.stats.quiets++; }
        if (set) slow(X.asmr.slow);
        if (whisper) hush(X.asmr.hush);
      }
      if (a.hitTargets.size >= X.sport.strike && !a.stroke3) { a.stroke3 = true; strike(point.x); }
    },
    // 연타 수가 오를 때마다
    combo() { if (tier('song') >= 3 && G.hits % X.choir.every === 0 && G.frame - N.choirAt > 75) choir(); },
    chargeSteps() { if (tier('asmr') < 1) return 1; N.odd ^= 1; return 1 + N.odd; },

    // ----- 날리기 -----
    bump(o) {
      const s = tier('sport'), c = X.sport, roll = has('bowl');
      return { dmg: o.brain === 'mini' ? 999 : 12 * (s ? c.bump : 1), keep: s ? c.keepSet : c.keep, self: roll ? c.bowl : .3, hop: roll ? -.8 : -3, roll };
    },
    bumped(chain, x) { if (chain.pairs.size >= X.sport.strike) { strike(x); show.jobs.chain?.(chain.pairs.size, x); } },

    // ----- 답장 -----
    replied() { countReply(false); },
    // 답장이 누군가를 맞혔다. 참을 돌려주면 답장이 살아서 다음 상대에게 간다.
    replyHit(s, f) {
      const c = X.reply;
      if (has('read')) f.readUntil = G.frame + c.mark;
      if (has('armband') && !f.boss && !f.heavy) { f.stun = Math.max(f.stun, 60); f.openGuard = 60; }
      fx('reply', s.x, s.y, { from: 4, n: 4, fps: 18, k: s.auto ? .5 : .74 });
      if (tier('talk') < 2 || s.bounced || s.route?.length) return false;
      let best = null, d = c.bounce;
      for (const o of alive()) { const q = Math.hypot(o.x - s.x, o.y - o.h / 2 - s.y); if (o !== f && q < d) { d = q; best = o; } }
      if (!best) return false;
      const a = Math.atan2(best.y - best.h / 2 - s.y, best.x - s.x);
      Object.assign(s, { bounced: true, skip: f, vx: Math.cos(a) * c.speed, vy: Math.sin(a) * c.speed, life: 60, source: null, from: s.x + Math.cos(a) * 4000 });
      return true;
    },

    // ----- 맞을 때 -----
    marked: f => f.readUntil > G.frame ? f.boss ? 1.1 : X.reply.markMul : 1,
    take: (f, dmg) => show.jobs.take(f, dmg),
    killed(f) {
      const r = G.run;
      if (!r) return;
      r.stats.kills++;
      if (f.boss) { r.stats.bosses++; const up = r.battery < r.batteryMax; if (up) r.battery++; emit('battery', { up }); return; }
      if (likesFood() && ++r.eaten >= (tier('eat') ? X.food.everySet : X.food.every)) { r.eaten = 0; drop(f.x, f.y - 14); }
      if (tier('fear') >= 3) shade({ x: f.x, y: Math.min(F, f.y) }, 5);
      const rest = G.foes.some(o => o !== f && o.hp > 0);
      if (!rest && !(G.waveLeft > 0) && !(G.job && !G.job.last) && G.mail?.card && G.frame - N.lastSlow > 90) { N.lastSlow = G.frame; slow(X.last); }
    },
    leeway: () => tier('fear') >= 2 ? X.shadow.extra : 0,
    dodged(fromX) {
      const n = [0, 1, 3, 3][tier('fear')] + (has('doll') ? 1 : 0), c = X.shadow;
      G.run && G.run.stats.justs++;
      if (n) {
        const x = Number.isFinite(fromX) ? fromX : G.player.x;
        const list = alive().filter(f => Math.abs(f.x - G.player.x) < c.reach).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
        for (let i = 0; i < n && list.length; i++) shade(list[i % list.length], 3 + i * c.gap, has('doll') ? c.doll : c.stun);
      }
      if (has('dark')) { N.dark = X.dark; say('어디 갔지', G.player.x, G.player.y - 66, S.GENRES.fear.color, 60); }
    },
    // 참이면 이 한 대는 없던 일
    guard() {
      const p = G.player;
      if (tier('asmr') < 3 || N.guardCd > 0 || !(p.charge > 10)) return false;
      N.guardCd = X.asmr.guard; p.invuln = Math.max(p.invuln, 34);
      fx('quiet', p.x, p.y - 26, { k: .5, fps: 18 }); sfx('quiet', .6);
      say('쉿', p.x, p.y - 62, S.GENRES.asmr.color, 44);
      return true;
    },
    soften() {
      const r = G.run;
      if (!(r?.full > 0) || tier('eat') < 3) return 1;
      r.full = 0; say('배 꺼짐', G.player.x, G.player.y - 66, S.GENRES.eat.color, 50);
      return X.food.half;
    },
    hurt(source) { const r = G.run; if (!r) return; r.stats.hurts++; const k = kindOf(source); if (k) r.foe = k; },
    // 쓰러지기 직전. 인형이 대신 맞는다
    spare(dmg) {
      const r = G.run, p = G.player;
      if (!r?.doll) return;
      r.doll = false; p.hp = Math.max(1, p.hp + dmg); p.invuln = Math.max(p.invuln, 130);
      emit('doll'); sfx('unlock', .8);
      say('인형이 대신 맞았다', p.x, p.y - 66, '#eac580', 80);
    },
    // 참이면 이 추랑이는 이번 틱에 아무것도 안 한다
    hold(f) {
      if (f.state === 'spawn') return false;
      if (N.quiet > 0 && !f.heavy) { f.vx *= .6; return true; }
      // 불 꺼진 동안에는 이미 휘두르기 시작한 것 말고는 멈춘다
      if (N.dark > 0 && LOST[f.state]) { if (LOST[f.state] !== 1) { f.state = LOST[f.state]; f.t = 24; } f.vx *= .7; return true; }
      return false;
    },
  };
  window.SHOW_JOBS.install(G, rng);
}
window.SHOW_RUN = { install };
})();
