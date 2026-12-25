/* 알림마다의 싸움. 단톡방, 부재중 전화, 택배, 스팸, 송금, 읽씹 당한 추랑이, 복수.
   여기 나오는 추랑이 다섯(mini, pusher, pitcher, thief, ghosted)의 움직임도 이 파일에 있다.
   숫자는 data.js의 JOB, 그림은 hud.js. */
(function () {
'use strict';
const D = window.DATA, S = D.SHOW, J = S.JOB, SAVE = window.SHOW_SAVE;
const F = D.GROUND;

function install(G, rng) {
  const B = G.debug, K = G.show.kit;
  const { pick, sfx, say, boxOf, ragBox, alive, overlap, struck, clamp, hit, toss, fx, emit } = K;
  const width = () => G.layout.width;
  const stop = n => { G.player.stop = Math.max(G.player.stop || 0, n); };
  const kick = (dir = 1, mass = .9, vertical = .4) => emit('huntKick', { dir, mass, vertical });
  const dust = (x, y = F, big = false) => G.fx.push({ type: 'dust', x, y, t: 14, life: 14, big });
  const dirTo = f => Math.sign(G.player.x - f.x) || f.dir || 1;
  // 잘한 만큼(0~1) 카드에 적힌 범위 안에서 지워진다.
  const score = (j, k) => { j.count = Math.round(j.range[0] + (j.range[1] - j.range[0]) * clamp(k, 0, 1)); };

  // 그 장에 맞는 보통 졸개 하나가 라그의 반대편에서 온다.
  function mob(wait = 44) {
    const own = D.CHAPTERS[G.chapter].pool[0], right = G.player.x < width() / 2;
    const f = B.spawnFoe(pick(G.chapter ? [own, own, 'guard', 'runner', 'noter'] : ['guard', 'guard', 'runner', 'bow']), right ? width() - 36 - rng() * 60 : 36 + rng() * 60, F);
    f.t = wait + Math.floor(rng() * 26); f.dir = right ? -1 : 1;
    return f;
  }
  // 할 일이 끝났다. 남은 애들은 그 자리에 주저앉는다.
  function wrap(j, stamp = 0) {
    if (j.done) return;
    j.done = true; j.stamp = stamp;
    for (const f of G.foes) if (f.hp > 0) Object.assign(f, { hp: 0, killed: true, state: 'down', t: 46, vx: 0, flight: null, stun: 0, cue: false, hook: null });
    for (const s of G.shots) if (!s.friendly) s.life = 0;
  }
  function coins(x, y, n) {
    for (let i = 0; i < n; i++) K.now.coins.push({ x, y, vx: (rng() - .5) * 5, vy: -3.4 - rng() * 3, t: 0, spin: Math.floor(rng() * 4) });
    fx('coins', x, y - 8, { n: 4, fps: 14, k: .62 });
  }

  // ---------- 전화가 놓일 자리: 발판 가운데와 바닥 세 곳 ----------
  const spots = () => [...(G.layout.plats || []).map(([x, y, w]) => [x + w / 2, y]), [96, F], [width() / 2, F], [width() - 96, F]];
  function dial(j) {
    const c = J.call, p = G.player, last = j.spot;
    const list = spots().filter(([x, y]) => Math.hypot(x - p.x, y - p.y) > 150 && !(last && last[0] === x && last[1] === y));
    j.spot = pick(list.length ? list : spots());
    const k = j.dialed / Math.max(1, c.calls - 1);
    j.phone = { x: j.spot[0], y: j.spot[1], t: 0, state: 'ring', life: Math.round(c.ring[0] + (c.ring[1] - c.ring[0]) * k) };
    j.dialed++;
    for (let i = 0; i < c.foes && alive().length < c.alive; i++) mob();
  }

  const jobs = {
    // ----- 단톡방: 약한 애들이 떼로 온다. 하나를 날려 나머지를 쓰러뜨린다 -----
    group: {
      start(j) { const waves = J.group.waves.slice(0, J.group.base + G.chapter); Object.assign(j, { waves, of: waves.reduce((a, b) => a + b, 0), wave: 0, next: 1, sent: 0, best: 3 }); },
      step(j) {
        const c = J.group, left = G.foes.filter(f => f.brain === 'mini' && f.hp > 0).length;
        j.now = j.sent - left;
        if (j.wave < j.waves.length && (--j.next <= 0 || left < 2)) {
          const n = j.waves[j.wave], both = j.wave >= 2, side = !j.wave || G.player.x < width() / 2;
          for (let i = 0; i < n; i++) {
            const right = both ? i % 2 === 0 : side, k = both ? i >> 1 : i;
            const f = B.spawnFoe('mini', right ? width() - 18 - k * 25 : 18 + k * 25, F);
            Object.assign(f, { dir: right ? -1 : 1, t: 24 + k * 5, seat: i });
          }
          j.sent += n; j.wave++; j.next = c.gap; j.last = j.wave >= j.waves.length;
          sfx('mini_pop');
        } else if (j.wave >= j.waves.length && !left) wrap(j, 5);
      },
    },
    // ----- 부재중 전화: 끊기기 전에 전화기를 친다 -----
    call: {
      start(j) { Object.assign(j, { of: J.call.calls, dialed: 0, wait: J.call.first, phone: null, missed: 0 }); mob(30); mob(60); },
      step(j) {
        const c = J.call, o = j.phone;
        if (!o) {
          if (j.dialed >= c.calls) { if (!j.missed) { j.bonus = 2; say('한 통도 안 놓침', G.player.x, G.player.y - 70, '#eac580', 80); } wrap(j, j.now ? 1 : 5); return; }
          if (--j.wait <= 0) dial(j);
          return;
        }
        o.t++;
        if (o.state !== 'ring') { if (o.t > 48) { j.phone = null; j.wait = c.gap; } return; }
        if (o.t % 72 === 1) sfx('ring', o.life - o.t < 120 ? 1 : .75);
        if (struck(G, o, { x: o.x - c.box[0] / 2, y: o.y - c.box[1], w: c.box[0], h: c.box[1] })) {
          Object.assign(o, { state: 'answer', t: 0 });
          j.now++; stop(5); kick(G.player.facing); sfx('ring_pick');
          say(pick(['여보세요', '방송 중이라서요', '네 접니다', '지금 켰어요']), o.x, o.y - 62, '#a4dacb', 60);
          for (const f of alive()) if (!f.boss && !f.heavy && Math.abs(f.x - o.x) < 120 && Math.abs(f.y - o.y) < 90) { f.stun = Math.max(f.stun, c.stun); toss(f, -4.4); }
          B.addViewers(10);
        } else if (o.t >= o.life) {
          Object.assign(o, { state: 'missed', t: 0 });
          j.missed++; G.run.stats.missed++; sfx('ring_drop');
          say('부재중 +1', o.x, o.y - 62, '#ee9383', 60);
        }
        score(j, (j.now - j.missed * .5) / c.calls);
      },
    },
    // ----- 택배: 상자를 쳐서 오른쪽 문까지 보낸다 -----
    parcel: {
      start(j) {
        const c = J.parcel;
        G.layout.plats = []; G.layout.pads = []; G.gadgets = [];   // 발판이 있으면 튀는 망치가 상자를 두고 올라가 버린다
        G.player.x = 60; G.player.facing = 1;
        Object.assign(j, { of: 100, limit: c.same, box: { x: c.start, y: F, w: c.box[0], h: c.box[1], v: 0, shock: 0, idle: 0, feet: false, back: 0 }, door: { x: c.door, y: F, open: 0, got: false } });
      },
      step(j) {
        const c = J.parcel, o = j.box, d = j.door, h = struck(G, o, boxOf(o));
        if (d.open > 0) d.open--;
        if (h) {
          const way = G.player.x < o.x + o.w / 2 ? 1 : h.dir;   // 상자에 붙어서 치면 어디를 보든 문 쪽으로 민다
          Object.assign(o, { v: way * (c.push + h.level * c.level) * c.heavy ** G.chapter, shock: 11, idle: 0, feet: false });
          sfx('parcel_hit'); stop(4); kick(way); dust(o.x);
        }
        if (o.shock > 0) o.shock--;
        o.idle++;
        const crew = alive().filter(f => f.brain === 'pusher');
        if (Math.abs(o.v) > .9) {
          o.x += o.v; o.v *= c.drag; o.feet = false;
          if (G.frame % 18 === 0 && Math.abs(o.v) > 2.4) { sfx('parcel_slide'); dust(o.x - Math.sign(o.v) * 26); }
          for (const f of alive()) if (Math.abs(o.v) > 2 && G.frame - (f.boxAt || -99) > 30 && overlap(boxOf(o, o.w + 6, o.h - 10), boxOf(f))) {
            f.boxAt = G.frame; o.v *= .93;
            if (f.brain === 'pusher') hit(f, f.hp, Math.sign(o.v), 0); else hit(f, c.crush * K.power(), Math.sign(o.v), 6);
          }
        } else {
          o.v = 0;
          const n = Math.min(c.shovers, crew.filter(f => f.state === 'push').length);
          if (n) { o.x -= c.shove * n * (j.t > c.same ? c.tired : 1); o.feet = false; o.back++; }
          else if (o.idle > c.walk) { if (!o.feet) say('발이 있네', o.x, F - 76, '#F8FAFC', 60); o.feet = true; o.x -= c.feet; }
        }
        o.x = clamp(o.x, c.left, c.door);   // 상자 뒤에 설 자리는 늘 남긴다
        j.now = Math.round(clamp((o.x - c.start) / (c.door - 30 - c.start), 0, 1) * 100);
        if (o.x >= c.door - 30) {
          o.in = true; d.got = true; j.now = 100;
          sfx('parcel_door'); kick(1, 1.2); G.run.stats.parcels++;
          if (j.t <= c.same) { j.bonus = c.bonus; say('당일 배송 +' + c.bonus + '건', c.door - 60, F - 120, '#eac580', 90); }
          wrap(j, 2);
          return;
        }
        // 미는 애들은 문에서 나온다
        if (j.t % c.wave === 40 || !crew.length && j.t % 100 === 0) {
          const n = Math.min(c.shovers - crew.length, G.chapter ? 2 : 1 + (j.t > 300 ? 1 : 0));
          for (let i = 0; i < n; i++) { const f = B.spawnFoe('pusher', c.door - 20 - i * 26, F); f.t = 26 + i * 12; f.dir = -1; }
          if (n > 0) d.open = 60;
          if (alive().length < c.alive && j.t > 60) mob();
        }
      },
    },
    // ----- 스팸: 하나씩 날아오는 스팸을 되받아친다 -----
    spam: {
      start(j) {
        const c = J.spam, p = G.player;
        G.layout.plats = []; G.layout.pads = []; G.gadgets = [];
        p.x = 300; p.facing = 1;
        const f = B.spawnFoe('pitcher', c.home[0], F);
        Object.assign(f, { hp: c.ko, max: c.ko, heavy: true, dir: -1, t: 56, home: 0 });
        Object.assign(j, { of: c.pitches, thrown: 0, ball: null, pitcher: f, last: true });
      },
      step(j) {
        const c = J.spam, b = j.ball, f = j.pitcher;
        if (f.hp <= 0) { j.bonus = 2; wrap(j, 3); return; }
        if (b) {
          b.age++;
          if (!b.friendly) {
            // 보라는 느리다가 빨라지고, 초록은 바닥에서 튄다
            if (b.spam === 2 && b.age > 40) b.vx = Math.sign(b.vx) * Math.min(b.v * 1.75, Math.abs(b.vx) + .34);
            if (b.spam === 3 && b.y > F - 13 && b.vy > 0) { b.y = F - 13; b.vy = -4.1; }
          }
          if (b.life <= 0 || !G.shots.includes(b)) {
            if (!b.friendly) { sfx('spam_miss'); if (!b.hurt) say('놓침', clamp(b.x, 40, width() - 40), F - 60, '#ee9383', 40); }
            if (j.ball === b) j.ball = null;
          }
        } else if (j.thrown >= c.pitches && f.state === 'idle') wrap(j, j.now >= 4 ? 5 : 0);
        score(j, j.now / c.ko);
      },
    },
    // ----- 송금: 도망가는 돈자루를 쫓아가 친다 -----
    gold: {
      start(j) {
        const c = J.gold;
        G.player.x = 110;
        const f = B.spawnFoe('thief', 400, F);
        Object.assign(f, { hp: c.hp, max: c.hp, heavy: true, dir: -1, t: 40, pant: c.pant[0], inv: 0 });
        Object.assign(j, { of: c.hp, thief: f, limit: c.time, last: true });
      },
      step(j) {
        const c = J.gold, f = j.thief;
        j.now = c.hp - Math.max(0, f.hp);
        score(j, j.now / c.hp);
        if (f.hp <= 0) { j.bonus = 2; coins(f.x, f.y - 20, 6); wrap(j, 0); return; }
        if (j.t < c.time || !f.onGround) return;
        if (f.state !== 'bye') { f.state = 'bye'; f.t = 54; f.vx = 0; say('시간 끝. 입금 취소요', f.x, f.y - 48, '#F8FAFC', 60); }
        else if (--f.t <= 0) wrap(j, 0);
      },
    },
    // ----- 읽씹 당한 추랑이: 일대일 -----
    ghosted: {
      start(j) {
        const c = J.ghosted, f = B.spawnFoe('ghosted', 520, F);
        G.player.x = 130;
        Object.assign(f, { hp: Math.round(c.hp * D.CHAPTERS[G.chapter].hpMul * (G.hard ? 1.3 : 1)), heavy: true, flinch: c.flinch, guts: 0, t: 60, dir: -1, name: '읽씹 당한 추랑이' });
        f.max = f.hp;
        Object.assign(j, { boss: f, last: true });
      },
      step(j) { if (j.boss.hp <= 0) { G.run.stats.ghosts++; say('답장 받음', j.boss.x, F - 92, '#a4dacb', 90); wrap(j, 0); } },
    },
    // ----- 복수: 지난 방송에서 나를 이긴 추랑이 -----
    revenge: {
      start(j, card) {
        const c = J.revenge, kind = D.FOES[card.who] ? card.who : 'guard', f = B.spawnFoe(kind, 520, F);
        G.player.x = 130;
        Object.assign(f, { hp: Math.round(c.hp * D.CHAPTERS[G.chapter].hpMul * (G.hard ? 1.3 : 1)), heavy: true, flinch: c.flinch, guts: 0, crown: true, t: 64, dir: -1,
          scale: (f.scale || 1) * c.scale, w: Math.round(f.w * c.scale), h: Math.round(f.h * c.scale), name: '어제 이긴 ' + (D.MAIL.names[kind] || '추랑이') });
        f.max = f.hp;
        Object.assign(j, { boss: f, who: kind, last: true, more: 420 });
      },
      step(j) {
        if (j.boss.hp <= 0) {
          G.run.stats.revenge++; G.run.beat = SAVE.data.killer; SAVE.data.killer = null; SAVE.store();
          B.addViewers(J.revenge.viewers); say('어제 일은 갚음', j.boss.x, F - 100, '#eac580', 90);
          wrap(j, 5);
        } else if (--j.more <= 0 && alive().length < 3) { j.more = 480; mob(); }
      },
    },
  };

  // ---------- 추랑이 다섯 ----------
  const touch = (f, dmg, w = f.w, h = f.h, dx = 0) => {
    if (f.hitDone || !overlap(boxOf(f, w, h, f.dir * dx), ragBox()) || !B.hurtPlayer(dmg, f.x, f)) return false;
    return f.hitDone = true;
  };
  const set = (f, state, t) => { f.state = state; f.t = f.tellTotal = t; f.hitDone = false; f.since = 0; };

  // 단톡방: 우르르 와서 하나씩 박치기한다. 뒤에 선 애들은 폴짝거리며 기다린다.
  function mini(f) {
    const p = G.player, s = D.FOES.mini, dx = p.x - f.x, gap = Math.abs(dx), seat = f.seat || 0;
    f.age = (f.age || 0) + 1;
    if (f.state === 'spawn') { f.vx = 0; f.cell = 4; if (--f.t <= 0) f.state = 'move'; return; }
    if (f.state === 'move') {
      f.dir = Math.sign(dx) || f.dir;
      const mates = G.foes.filter(o => o !== f && o.brain === 'mini' && o.hp > 0);
      const packed = mates.some(o => (o.x - f.x) * f.dir > 0 && Math.abs(o.x - f.x) < 17 && Math.abs(o.y - f.y) < 20);
      if (f.onGround) f.vx = gap > 38 + seat % 3 * 15 && !packed ? f.dir * s.speed * (.85 + seat % 4 * .08) * (G.heat || 1) : 0;
      // 구석에서 한 점에 겹치지 않게, 너무 붙으면 방 안쪽으로 물러나 줄을 선다
      if (f.onGround && gap < 16 + seat % 5 * 11 && Math.abs(p.y - f.y) < 46) f.vx = (p.x < width() / 2 ? 1 : -1) * (f.x === p.x || (f.x - p.x) * (width() / 2 - p.x) > 0 ? 1.3 : 2.2);
      f.cell = f.vx ? Math.floor(f.age / 5) % 4 : f.onGround ? 5 : 4;
      if (f.onGround && p.y < f.y - 60 && gap < 130 && (f.age + seat * 9) % 54 === 0) { f.vy = -9.3; f.vx = f.dir * 1.8; f.onGround = false; }
      else if (f.onGround && !f.vx && (f.age + seat * 11) % 48 === 0) f.vy = -3.4;
      if (gap < 86 && Math.abs(p.y - f.y) < 46 && f.onGround && mates.filter(o => o.state === 'tell' || o.state === 'act').length < J.group.attackers) set(f, 'tell', s.tell);
    } else if (f.state === 'tell') {
      f.vx = 0; f.cell = 5; f.dir = Math.sign(dx) || f.dir;
      if (--f.t <= 0) { set(f, 'act', 20); f.vx = f.dir * 4.7; f.vy = -3.4; f.onGround = false; }
    } else if (f.state === 'act') {
      f.cell = 6; touch(f, s.dmg);
      if (--f.t <= 0) set(f, 'rest', s.rest + seat * 3);
    } else { f.vx *= .8; f.cell = f.onGround ? 0 : 4; if (--f.t <= 0) f.state = 'move'; }
  }
  // 택배: 상자 오른쪽에 붙어 왼쪽으로 민다. 싸우지는 않는다.
  function pusher(f) {
    const j = G.job, o = j?.box, s = D.FOES.pusher;
    f.age = (f.age || 0) + 1;
    if (f.state === 'spawn') { f.vx = 0; f.cell = 6; f.dir = -1; if (--f.t <= 0) f.state = 'move'; return; }
    if (!o || j.done) { f.vx = 0; return; }
    const crew = G.foes.filter(q => q.brain === 'pusher' && q.hp > 0), goal = o.x + 46 + crew.indexOf(f) * 21, gap = goal - f.x;
    if (Math.abs(gap) < 6 && Math.abs(o.v) < 1) { f.state = 'push'; f.vx = gap * .5; f.dir = -1; f.cell = 6 + Math.floor(f.age / 9) % 2; }
    else { f.state = 'move'; f.vx = clamp(gap, -s.speed, s.speed); f.dir = Math.sign(gap) || -1; f.cell = 6 + Math.floor(f.age / 6) % 2; }
  }
  // 스팸: 던지고, 가까이 오면 라그를 뛰어넘어 반대편으로 간다.
  function pitcher(f) {
    const j = G.job, c = J.spam, p = G.player;
    f.age = (f.age || 0) + 1;
    if (!j || j.kind !== 'spam' || j.done) { f.vx = 0; return; }
    if (f.state === 'spawn') { f.vx = 0; f.cell = 0; if (--f.t <= 0) set(f, 'idle', 20); return; }
    const flee = () => {
      f.home = 1 - f.home; set(f, 'leap', 0); sfx('mini_pop', .8);
      f.vy = -8.4; f.onGround = false; f.vx = (c.home[f.home] - f.x) / 46;
    };
    if (f.state === 'leap') {
      f.cell = 9; f.dir = Math.sign(f.vx) || f.dir;
      if (++f.since > 8 && f.onGround) { f.vx = 0; f.x = c.home[f.home]; dust(f.x); set(f, 'idle', 26); }
      return;
    }
    f.vx = 0; f.dir = dirTo(f);
    if (f.state === 'idle') {
      f.cell = f.age % 96 < 30 ? 6 : 0;
      if (Math.abs(p.x - f.x) < c.near && f.onGround) { set(f, 'startle', 12); return; }
      if (!j.ball && j.thrown < c.pitches && --f.t <= 0) set(f, 'wind', Math.max(26, c.wind - j.thrown));
    } else if (f.state === 'startle') { f.cell = 7; if (--f.t <= 0) flee(); }
    else if (f.state === 'wind') {
      const k = 1 - f.t / f.tellTotal;
      f.cell = k < .34 ? 1 : k < .7 ? 2 : 3;
      if (--f.t <= 0) {
        const n = j.thrown++, v = c.speed[0] + c.speed[1] * n + G.chapter * .12, type = n < 2 ? 1 : n < 4 ? 2 : n < 6 ? 3 : 1 + Math.floor(rng() * 3);
        throwBall(f, type, v, 0); set(f, 'throw', 22);
      }
    } else if (f.state === 'throw') { f.cell = f.t > 15 ? 4 : 5; if (--f.t <= 0) set(f, 'idle', c.rest); }
    else if (f.state === 'bat') { f.cell = f.t > 8 ? 4 : 5; if (--f.t <= 0) set(f, 'idle', c.rest); }
    else if (f.state === 'hit') { f.cell = 8; if (--f.t <= 0) set(f, 'idle', 18); }
  }
  function throwBall(f, type, v, rally) {
    const c = J.spam, s = B.shoot(f.x + f.dir * 26, F - 31, f.dir * v * (type === 2 ? .55 : 1), type === 3 ? -2.8 : 0,
      { spam: type, dmg: c.dmg, life: 420, text: '', grav: type === 3 ? .2 : 0, source: f, from: f.x, v, rally, age: 0 });
    s.r = 11; G.job.ball = s;
    sfx('spam_throw');
  }
  // 송금: 도망가고, 몰리면 머리 위로 넘어가고, 숨이 차면 잠깐 멈춘다.
  function thief(f) {
    const p = G.player, c = J.gold, s = D.FOES.thief, dx = f.x - p.x, away = Math.sign(dx) || 1;
    f.age = (f.age || 0) + 1;
    if (f.inv > 0) f.inv--;
    if (f.state === 'spawn') { f.vx = 0; f.cell = 7; if (--f.t <= 0) f.state = 'run'; return; }
    if (f.state === 'bye') { f.vx = 0; f.cell = 11; f.dir = -away; return; }
    if (f.state === 'pant') { f.vx = 0; f.dir = away; f.cell = f.t > 14 ? 6 : 7; if (--f.t <= 0) { f.state = 'run'; f.pant = c.pant[0]; } return; }
    if (f.state === 'leap') {
      f.cell = f.vy < 0 ? 4 : 5; f.dir = Math.sign(f.vx) || f.dir;
      if (++f.since > 6 && f.onGround) { f.state = 'run'; dust(f.x); }
      return;
    }
    if (--f.pant <= 0 && f.onGround) { set(f, 'pant', c.pant[1]); f.vx = 0; return; }
    if (Math.abs(dx) > 230) { f.vx = 0; f.cell = 11; f.dir = -away; return; }
    if ((away > 0 ? width() - f.x : f.x) < 46) { set(f, 'leap', 0); f.vy = -9.2; f.onGround = false; f.vx = -away * Math.max(4.6, (Math.abs(dx) + 170) / 51); return; }
    f.dir = away; f.vx = away * s.speed * (1 + G.chapter * .03); f.cell = Math.floor(f.age / 5) % 4;
  }
  // 읽씹 당한 추랑이: 휴대폰 내려치기, 이불 돌진, 말 던지기. 내려치고 나면 휴대폰이 바닥에 박힌다.
  function ghosted(f) {
    const p = G.player, c = J.ghosted, dx = p.x - f.x, gap = Math.abs(dx);
    f.age = (f.age || 0) + 1; f.since = (f.since || 0) + 1;
    if (f.calm > 0) f.calm--;
    if (f.state === 'spawn') { f.vx = 0; f.cell = 0; if (--f.t <= 0) { set(f, 'think', 26); say(pick(c.says), f.x, f.y - 84, '#F8FAFC', 60); } return; }
    if (f.state === 'think' || f.state === 'rest' || f.state === 'move') {
      f.dir = Math.sign(dx) || f.dir;
      const walk = gap > 96;
      f.vx = walk ? f.dir * D.FOES.ghosted.speed * (G.heat || 1) : 0;
      f.cell = walk ? 1 + Math.floor(f.age / 10) % 2 : 0;
      if (--f.t > 0) return;
      const list = ['slam', 'dash', 'text'].filter(m => m !== f.lastMove && !(m === 'slam' && gap > 190) && !(m === 'text' && gap < 90));
      f.lastMove = pick(list.length ? list : ['dash']);
      set(f, f.lastMove, { slam: c.slam, dash: c.charge, text: c.text }[f.lastMove]);
      f.shots = 0;
    } else if (f.state === 'slam') {
      f.cell = 3; f.vx = 0; if (f.t > 14) f.dir = Math.sign(dx) || f.dir;
      if (--f.t <= 0) {
        set(f, 'stuck', c.stuck); f.x = clamp(f.x + f.dir * 14, 30, width() - 30);
        touch(f, c.dmg.slam, 70, 58, 34);
        B.wave(f.x + f.dir * 40, f.dir, 3.3, c.dmg.wave, false);
        dust(f.x + f.dir * 38, F, true); sfx('stamp', .8); kick(f.dir, 1.2, .9);
      }
    } else if (f.state === 'stuck') { f.vx = 0; f.cell = f.since < 9 ? 4 : 5; if (--f.t <= 0) set(f, 'think', c.rest); }
    else if (f.state === 'dash') {
      f.cell = 6; f.vx = 0; if (f.t > 10) f.dir = Math.sign(dx) || f.dir;
      if (--f.t <= 0) { set(f, 'run', 74); f.from = f.x; }
    } else if (f.state === 'run') {
      f.cell = 7; f.vx = f.dir * c.dash * (1 + G.chapter * .03); touch(f, c.dmg.dash, 58, 52);
      const over = (f.x - p.x) * f.dir > 90, wall = f.x < 40 || f.x > width() - 40;
      if (f.hitDone || over || wall || --f.t <= 0) { set(f, 'miss', c.miss); if (wall) kick(f.dir, 1, .4); }
    } else if (f.state === 'miss') { f.vx *= .84; f.cell = 8; if (--f.t <= 0) set(f, 'think', c.rest); }
    else if (f.state === 'text') {
      f.vx = 0; f.dir = Math.sign(dx) || f.dir; f.cell = 3;
      if (--f.t > 0) return;
      const x = f.x + f.dir * 26, y = f.y - 46, a = Math.atan2(p.y - 24 - y, p.x - x);
      B.shoot(x, y, Math.cos(a) * c.speed, Math.sin(a) * c.speed, { text: pick(c.says), dmg: c.dmg.text, r: 12, source: f, life: 260, word: true });
      sfx('reply', .7);
      if (++f.shots >= c.shots) set(f, 'think', c.rest); else f.t = c.gap;
    } else if (f.state === 'daze') { f.vx = 0; f.cell = 11; if (--f.t <= 0) { f.calm = c.dazeGap; set(f, 'think', 24); } }
    else if (f.state === 'reel') { f.vx *= .8; f.cell = 9; if (--f.t <= 0) set(f, 'think', 14); }
  }
  G.brains = Object.assign(G.brains || {}, { mini, pusher, pitcher, thief, ghosted });

  // ---------- 맞았을 때 ----------
  const takes = {
    mini: (f, dmg) => Math.max(dmg, f.hp),
    // 스팸 투수는 자기가 던진 것에만 아프다
    pitcher(f) {
      const s = G.hitBy, j = G.job, c = J.spam;
      if (!j || j.kind !== 'spam') return 1;
      if (!s?.spam) { if (!s && !G.hitSrc && f.state === 'idle') { set(f, 'startle', 10); say('반칙', f.x, f.y - 52, '#F8FAFC', 40); } return 0; }
      if (f.state !== 'leap' && f.hp > 1 && j.thrown > 2 && (s.rally || 0) < c.rallyMax && rng() < c.rally) {
        f.dir = dirTo(f); set(f, 'bat', 16);
        throwBall(f, s.spam === 3 ? 1 : s.spam, Math.min(8.6, (s.v || 5) + .9), (s.rally || 0) + 1);
        say('받아침', f.x, f.y - 52, '#F8FAFC', 36);
        return 0;
      }
      j.now++; G.run.stats.spam++; B.addViewers(8);
      if (f.state !== 'leap') set(f, 'hit', 36);
      sfx('spam_hit'); kick(-f.dir, 1);
      return 1;
    },
    thief(f) {
      const c = J.gold, a = G.player.attack, away = Math.sign(f.x - G.player.x) || 1;
      if (f.inv > 0 || f.state === 'bye' || f.state === 'spawn') return 0;
      const n = 1 + (a?.level >= 2 ? 1 : 0) + (f.state === 'pant' ? 1 : 0);
      f.inv = 26; set(f, 'leap', 0); f.vy = -6.2; f.onGround = false;
      f.vx = (away > 0 ? width() - f.x : f.x) < 90 ? -away * 5.4 : away * 5;
      coins(f.x, f.y - 26, c.coins); B.addViewers(c.viewers * n); sfx('ui_buy', .6);
      return Math.min(n, f.hp);
    },
    ghosted(f, dmg) {
      const c = J.ghosted, s = G.hitBy;
      if (s?.reply && f.state !== 'daze' && f.state !== 'spawn' && !(f.calm > 0) && (!s.auto || rng() < .3)) {
        set(f, 'daze', c.daze); f.vx = 0; f.guts = 0;
        say('답장 왔다', f.x, f.y - 84, '#a4dacb', 70); sfx('unlock', .5);
      }
      return Math.round(dmg * (f.state === 'daze' ? c.dazeMul : f.state === 'stuck' || f.state === 'miss' ? 1.25 : 1));
    },
  };
  function take(f, dmg) {
    const own = takes[f.brain];
    if (own) { dmg = own(f, dmg); if (dmg <= 0) return 0; }
    // 큰 애들은 웬만해서는 안 밀리고, 많이 맞았을 때만 휘청한다
    if (f.heavy && f.flinch) {
      f.guts = (f.guts || 0) + dmg;
      if (f.guts >= f.flinch && f.state !== 'daze') { f.guts = 0; if (f.brain === 'ghosted') set(f, 'reel', 34); else f.reel = 34; f.vx = Math.sign(f.x - G.player.x) * 3; }
    }
    return dmg;
  }

  G.show.jobs = {
    take,
    add(kind, def) { jobs[kind] = def; },          // story/의 방들이 제 규칙을 넣는다
    tools: { wrap, score, coins, mob, stop, kick, dust },
    enter(card) {
      const kind = card.kind, j = G.job = { kind, goal: S.KINDS[kind].goal, t: 0, now: 0, of: 0, done: false, bonus: 0, count: card.count, range: card.range, stamp: 0 };
      G.waveLeft = 0; G.mission = null;
      if (j.range) j.count = j.range[0];
      jobs[kind].start(j, card);
      return true;
    },
    step() { const j = G.job; if (!j) return; j.t++; if (!j.done) jobs[j.kind].step(j); else jobs[j.kind].after?.(j); },
    // 한 번에 여럿이 넘어갔다
    chain(n, x) {
      const j = G.job;
      if (j?.kind !== 'group' || n <= j.best) return;
      j.best = n;
      if (j.tag?.t > 40) { j.tag.text = n + '명 같이 퇴장'; j.tag.t = 70; return; }   // 떠 있는 글자를 고쳐 쓴다
      say(n + '명 같이 퇴장', clamp(x, 80, width() - 80), F - 104, '#eac580', 70); j.tag = G.fx[G.fx.length - 1];
    },
  };
}
window.SHOW_JOBS = { install };
})();
