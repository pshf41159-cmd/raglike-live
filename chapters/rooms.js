/* 2~6장의 졸개 다섯과 방 장치 다섯. 졸개 방에서 익힌 장치가 그 장의 보스전에도 나온다.
   판정과 움직임만 둔다. 그림은 view.js, 숫자는 data.js의 FOES와 아래 GEAR. */
(function () {
'use strict';
const { struck, overlap, clamp, unit, mix, F } = window.CHAPTER_KIT;
const FOES = window.DATA.FOES;
const FALL = .36;
// 장치마다의 세기와 시간(틱, px)
const GEAR = {
  stool: { box: [52, 38], push: 8.4, level: 1.5, drag: .984, dmg: 26, flip: 44 },
  vent: { box: [80, 40], open: 270, width: 38, reach: 226, lift: .98, max: 5.8 },
  post: { box: [34, 58], dmg: 34, v: 9.5, back: 260 },
  mirror: { box: [48, 92], push: 9.5, level: 1.4, drag: .915 },
  stopper: { box: [54, 34], near: 62 },
};

function install(G, rng) {
  const hurt = (dmg, x, f) => G.debug.hurtPlayer(dmg, x, f);
  const sfx = (name, volume = 1) => G.events.push({ type: 'clash', sfx: name, volume });
  const dust = (x, y = F, big = false) => G.fx.push({ type: 'dust', x, y, t: 14, life: 14, big });
  const pause = n => { if (G.wx) G.wx.stop = Math.max(G.wx.stop || 0, n); else G.player.stop = Math.max(G.player.stop || 0, n); };
  const ragBox = () => { const p = G.player; return { x: p.x - 9, y: p.y - p.h + 6, w: 18, h: p.h - 6 }; };
  const boxOf = (o, w, h, dx = 0) => ({ x: o.x + dx - w / 2, y: o.y - h, w, h });
  const foes = () => G.foes.filter(f => f.hp > 0 && !f.boss && f.state !== 'spawn');
  const wall = o => o.x < 26 || o.x > G.layout.width - 26;

  // ---------- 장치 ----------
  const make = (kind, x) => ({ kind, x, y: F, v: 0, t: 0, state: 'idle', cell: 0 });
  const act = {
    // 목욕 의자: 치면 미끄러지고, 부딪친 졸개는 위로 뜬다.
    stool(o, n) {
      if (o.off > 0) { if (--o.off === 0) { o.x = o.back; o.v = 0; o.state = 'idle'; dust(o.x); } return; }
      const hit = struck(G, o, boxOf(o, ...n.box));
      if (hit) {
        o.v = hit.dir * (n.push + hit.level * n.level); o.state = 'slide'; o.t = 0;
        sfx('bath_stool'); pause(3);
      }
      if (o.state === 'flip') { if (++o.t > n.flip) { o.state = 'idle'; o.t = 0; } }
      if (Math.abs(o.v) < .5) { o.v = 0; if (o.state === 'slide') o.state = 'idle'; return; }
      o.x += o.v; o.v *= n.drag;
      if (wall(o)) { o.x = clamp(o.x, 26, G.layout.width - 26); o.v *= -.62; sfx('bath_stool', .6); }
      if (G.wx?.onGear?.(o)) return;
      if (Math.abs(o.v) < 3) return;
      for (const f of foes()) {
        if (!overlap(boxOf(o, 44, 30), boxOf(f, f.w, f.h))) continue;
        G.debug.damageFoe(f, f.state === 'act' || f.state === 'back' ? n.dmg * 1.6 : n.dmg, Math.sign(o.v), 4);
        f.vy = -7.4; f.onGround = false; f.stun = Math.max(f.stun, 34);
        o.v *= -.3; o.state = 'flip'; o.t = 0; sfx('bath_stool'); pause(4);
        break;
      }
    },
    // 갑판 송풍구: 덮개를 치면 열리고, 바람이 라그와 졸개를 함께 띄운다.
    vent(o, n) {
      o.t++;
      if (struck(G, o, boxOf(o, ...n.box))) { o.state = 'open'; o.t = 0; sfx('air_rig'); pause(3); }
      if (o.state !== 'open') return;
      if (o.t > n.open) { o.state = 'shut'; o.t = 0; return; }
      const lift = (a, extra) => {
        if (Math.abs(a.x - o.x) > n.width || a.y < F - n.reach || a.plunge || a.dash > 0) return;
        a.vy = Math.max(a.vy - n.lift - extra, -n.max); if (a.vy < 0) a.onGround = false;
      };
      if (o.t > 8) {
        lift(G.player, G.player.vy > 0 ? .7 : 0);
        for (const f of foes()) if (f.kind !== 'chuter') lift(f, .1);
      }
    },
    // 계류 말뚝: 세게 치면 뽑혀 날아간다. 팽팽한 줄은 여기에 걸린다.
    post(o, n) {
      if (o.state === 'gone') {
        if (--o.t <= 0) { Object.assign(o, { state: 'idle', x: o.home, y: F, t: 0 }); dust(o.x, F, true); }
        return;
      }
      if (o.state === 'fly') {
        o.x += o.v; o.vy += .3; o.y = Math.min(F, o.y + o.vy);
        for (const f of foes()) if (!o.hit.has(f) && overlap(boxOf(o, 44, 30), boxOf(f, f.w, f.h))) {
          o.hit.add(f); G.debug.damageFoe(f, n.dmg, Math.sign(o.v), 6); pause(5);
        }
        if (G.wx?.onGear?.(o) || o.y >= F && o.vy > 0 || wall(o)) { dust(o.x, F, true); o.state = 'gone'; o.t = n.back; }
        return;
      }
      const hit = struck(G, o, boxOf(o, ...n.box));
      if (!hit || G.wx?.tug || G.wx?.onPost?.(o, hit)) return;
      sfx('sea_anchor', .6); pause(4);
      if (hit.level < 1 && !hit.key.finished) return;
      o.home ??= o.x; Object.assign(o, { state: 'fly', v: hit.dir * n.v, vy: -3.6, hit: new Set() });
    },
    // 바퀴 달린 전신 거울
    mirror(o, n) {
      const hit = struck(G, o, boxOf(o, ...n.box));
      if (hit) { o.v = hit.dir * (n.push + hit.level * n.level); o.t = 0; o.state = 'roll'; sfx('photo_bellows', .5); pause(3); }
      if (Math.abs(o.v) < .4) { o.v = 0; o.state = 'idle'; return; }
      o.t++; o.x = clamp(o.x + o.v, 30, G.layout.width - 30); o.v *= n.drag;
    },
    // 멈춤쇠: 근처에 남은 다음 공격 하나를 붙잡고, 다시 치면 바로 놓는다.
    stopper(o, n) {
      if (o.held && (o.held.done || !o.held.held)) o.held = null;
      const hit = struck(G, o, boxOf(o, ...n.box));
      o.state = o.held ? 'held' : 'idle';
      if (!hit) return;
      if (G.wx?.onStopper) { G.wx.onStopper(o); return; }
      sfx('clock_wind', .8); pause(3);
      if (o.held) { o.held.held = false; o.held.t = 2; o.held = null; return; }
      const g = G.gadgets.find(q => q.kind === 'glove' && !q.held && Math.abs(q.x - o.x) < n.near);
      if (g) { g.held = true; o.held = g; }
    },
    // 태엽이가 남긴 작은 망치. 조금 뒤 같은 자리를 한 번 더 친다.
    glove(o) {
      if (o.held) return;
      o.t--;
      if (o.t === 34 || o.t === 17) sfx('clock_tick', .45);
      if (o.t === 0) {
        const box = { x: o.x - 34, y: F - 62, w: 68, h: 62 };
        dust(o.x); sfx('clock_needle', .7);
        if (overlap(box, ragBox())) hurt(11, o.x - o.dir * 20, o.owner);
        for (const f of foes()) if (overlap(box, boxOf(f, f.w, f.h))) {
          G.debug.damageFoe(f, 38, o.dir, 6);
          if (f === o.owner) { f.state = 'dizzy'; f.t = 66; f.cell = 9; }
        }
      }
      if (o.t < -14) o.done = true;
    },
  };
  G.openRoom = own => { G.gadgets = own ? own.gear.map(([kind, x]) => make(kind, x)) : []; };
  G.addGear = (kind, x) => { const o = make(kind, x); G.gadgets.push(o); return o; };
  G.roomStep = () => {
    if (!G.gadgets?.length && !G.foes.some(f => f.brain)) return;
    for (const o of G.gadgets.slice()) act[o.kind]?.(o, GEAR[o.kind]);
    if (G.gadgets.some(o => o.done)) G.gadgets = G.gadgets.filter(o => !o.done);
    for (const f of G.foes) if (f.brain && f.hp > 0 && f.hurt === 14 && !f.seen) { f.seen = true; reaction[f.brain]?.(f); } else if (f.hurt !== 14) f.seen = false;
  };

  // ---------- 졸개 ----------
  const speed = f => FOES[f.kind].speed * (G.heat || 1);
  const span = (f, n) => Math.max(26, Math.round(n / Math.min(1.35, G.heat || 1)));
  // 한꺼번에 둘까지만 덤빈다.
  const mayStart = f => G.foes.filter(o => o !== f && o.hp > 0 && (o.state === 'tell' || o.state === 'act')).length < 2;
  const set = (f, state, t) => { f.state = state; f.t = t; f.tellTotal = t; f.age = 0; f.hitDone = false; };
  const touch = (f, w, h, dmg, dx = 0) => {
    if (f.hitDone || !overlap(boxOf(f, w, h, f.dir * dx), ragBox()) || !hurt(dmg, f.x, f)) return false;
    return f.hitDone = true;
  };
  // 공통: 나타나기, 쉬기, 다가가기. 준비가 되면 참을 돌려준다.
  function common(f, walk, reach) {
    const p = G.player, dx = p.x - f.x;
    f.age = (f.age || 0) + 1;
    if (f.state === 'spawn' || f.state === 'rest') { f.vx *= .7; f.cell = walk[2] ?? 0; if (--f.t <= 0) { f.state = 'move'; f.age = 0; } return false; }
    if (f.state !== 'move') return false;
    f.dir = Math.sign(dx) || f.dir;
    const far = Math.abs(dx) > reach;
    f.vx = far ? f.dir * speed(f) : 0;
    f.cell = far ? walk[Math.floor(f.age / 9) % 2] : walk[2] ?? 0;
    return !far && Math.abs(p.y - f.y) < 90 && mayStart(f);
  }
  const film = (f, cells) => { f.cell = cells[Math.min(cells.length - 1, Math.floor((1 - f.t / f.tellTotal) * cells.length))]; };

  // 비누칠이: 발바닥에 비누를 바르고 반대쪽 벽까지 미끄러진다.
  function soaper(f) {
    const s = FOES.soaper;
    if (common(f, [0, 3, 0], 300)) set(f, 'tell', span(f, s.tell));
    if (f.state === 'tell') {
      f.vx = 0; f.dir = Math.sign(G.player.x - f.x) || f.dir; film(f, [1, 2, 3, 4, 5]);
      if (--f.t <= 0) { set(f, 'act', 150); sfx('bath_rub', .5); }
    } else if (f.state === 'act') {
      f.cell = f.age++ < 6 ? 6 : 7; f.vx = f.dir * 7.6;
      touch(f, 34, 36, s.dmg);
      if (wall(f) || --f.t <= 0) { set(f, 'rest', s.rest); f.cell = 8; }
    } else if (f.state === 'back') {
      f.cell = 8; f.vx = f.back * 10.5;
      if (wall(f)) {
        G.debug.damageFoe(f, 30, 0, 0); f.stun = 0; f.flight = null; f.vx = 0;
        sfx('bath_tile', .6); pause(4);
        if (f.hp > 0) { set(f, 'flat', 58); f.dir = f.back; }
      }
    } else if (f.state === 'flat') {
      f.vx = 0; f.cell = f.t > 24 ? 10 : 11;
      if (--f.t <= 0) set(f, 'rest', 20);
    }
  }

  // 낙하산이: 위에서 떠 내려오다 줄을 당겨 곧장 떨어진다. 펴진 등은 밟을 수 있다.
  function chuter(f) {
    const s = FOES.chuter, p = G.player;
    const sink = v => { f.vy = v - FALL; f.onGround = false; };
    f.age = (f.age || 0) + 1;
    if (f.state === 'spawn') { f.y = -50; f.vx = 0; sink(0); f.cell = 0; if (--f.t <= 0) set(f, 'float', 200); return; }
    if (f.state === 'float') {
      f.dir = Math.sign(p.x - f.x) || f.dir;
      f.vx = clamp((p.x - f.x) * .03, -1.7, 1.7) * (G.heat || 1) + Math.sin(f.age * .07) * .8;
      sink(f.y < F - 170 ? 1.7 : f.y < F - 138 ? .5 : 0);
      f.cell = f.age < 10 ? 0 : Math.sin(f.age * .07) < 0 ? 1 : 2;
      if (f.y > F - 160 && f.age > 46 && Math.abs(p.x - f.x) < 34 && mayStart(f)) set(f, 'tell', span(f, s.tell));
    } else if (f.state === 'tell') {
      f.vx *= .6; sink(-.25); film(f, [3, 4, 5]);
      if (--f.t <= 0) { set(f, 'act', 60); f.fellAt = null; sfx('air_pass', .5); }
    } else if (f.state === 'act') {
      const perched = f.fellAt === f.y; f.fellAt = f.y;   // 발판에 걸려 더 내려가지 않는다
      f.vx = 0; f.cell = 6; f.vy = 10.5; f.onGround = false;
      touch(f, 34, 40, s.dmg);
      if (f.y >= F - 11 || perched) { set(f, 'land', s.rest); dust(f.x, perched ? f.y : F, true); sfx('air_deck', .4); }
    } else if (f.state === 'land') {
      f.vx = 0; f.cell = f.t > s.rest - 14 ? 7 : 10;
      if (--f.t <= 0) set(f, 'up', 60);
    } else if (f.state === 'up') {
      f.vx = 0; f.cell = 0; sink(-3.4);
      if (f.y < F - 176 || --f.t <= 0) set(f, 'float', 200);
    } else set(f, f.onGround ? 'land' : 'float', 30);
  }

  // 밧줄이: 갈고리가 망치에 걸리면 당긴다. 두 발이 뜰 때 손을 놓으면 라그의 망치로 날아온다.
  function roper(f) {
    const s = FOES.roper, p = G.player;
    if (common(f, [0, 1, 0], 210)) set(f, 'tell', span(f, s.tell));
    if (f.state === 'tell') {
      f.vx = 0; f.dir = Math.sign(p.x - f.x) || f.dir;
      f.cell = f.t > f.tellTotal - 10 ? 2 : 3;
      if (--f.t <= 0) { set(f, 'act', 40); f.hook = { x: f.x + f.dir * 20, y: f.y - 24, v: f.dir * 9.4 }; sfx('sea_harpoon', .45); }
    } else if (f.state === 'act') {
      f.vx = 0; f.cell = 4; f.hook.x += f.hook.v;
      if (overlap({ x: f.hook.x - 9, y: f.hook.y - 9, w: 18, h: 18 }, ragBox())) {
        if (p.prev.attack || p.attack) { set(f, 'tug', 34 + Math.floor(rng() * 22)); f.hold = 0; sfx('sea_reel', .5); }
        else if (hurt(s.dmg, f.x + f.dir * 400, f)) { p.vx = -f.dir * 8; set(f, 'rest', s.rest); f.hook = null; }
      } else if (--f.t <= 0) { f.hook = null; set(f, 'tied', 74); sfx('sea_strain', .4); }   // 헛던지면 자기 밧줄에 묶인다
    } else if (f.state === 'tug') {
      f.vx = 0; f.hook.x = p.x; f.hook.y = p.y - 26;
      f.dir = Math.sign(p.x - f.x) || f.dir;
      const open = f.t <= 0, z = p.prev.attack;
      p.vx = 0; p.x = clamp(p.x - f.dir * .5, 20, G.layout.width - 20);
      f.cell = open ? 7 : f.t > 12 ? 5 : 6; f.t--;
      if (f.t === 0) sfx('sea_strain', .6);
      if (p.hurtPose > 0 || p.dash > 0) { f.hook = null; set(f, 'rest', s.rest); return; }
      if (!z) {
        const post = G.gadgets.some(o => o.kind === 'post' && o.state === 'idle' && (o.x - f.x) * (o.x - p.x) < 0);
        if (open || post) { f.hook = null; f.goal = p.x + p.facing * 40; set(f, 'come', 7); p.charged = 0; p.facing = Math.sign(f.x - p.x) || p.facing; if (!p.attack) { p.charged = 1; p.attackBuf = 9; } }
        else { f.hook = null; hurt(9, f.x + f.dir * 400, f); set(f, 'rest', s.rest); }
      } else if (f.t < -30) { f.hook = null; hurt(11, f.x + f.dir * 400, f); set(f, 'rest', s.rest); }
    } else if (f.state === 'come') {
      f.cell = 8; f.vx = (f.goal - f.x) / Math.max(1, f.t); f.vy = -1.6;
      if (--f.t <= 0) { f.vx = 0; set(f, 'tied', 52); }
    } else if (f.state === 'tied') {
      f.vx = 0; f.cell = 10; if (--f.t <= 0) set(f, 'rest', 16);
    }
  }

  // 조명이: 반사판을 펼치는 순간 움직이는 라그만 친다. 가만히 서 있으면 지나친다.
  function lighter(f) {
    const s = FOES.lighter, p = G.player;
    if (common(f, [1, 2, 0], 84)) set(f, 'tell', span(f, s.tell));
    if (f.state === 'tell') {
      f.vx = 0; f.dir = Math.sign(p.x - f.x) || f.dir; f.cell = f.t > 13 ? 3 : 4;
      if (--f.t > 0) return;
      const mirror = G.gadgets.find(o => o.kind === 'mirror' && (o.x - f.x) * (o.x - p.x) < 0);
      f.fooled = mirror ? mirror : null;
      f.moving = !mirror && (Math.abs(p.vx) > .8 || !p.onGround || p.dash > 0 || p.attack && !p.attack.holding);
      set(f, 'act', 22); sfx('photo_bulb', .4);
      f.goal = mirror ? mirror.x : f.moving ? p.x + Math.sign(p.vx) * 14 : p.x + f.dir * 120;
    } else if (f.state === 'act') {
      f.cell = f.t > 16 ? 5 : f.t > 6 ? 6 : 7;
      f.vx = f.t > 6 ? clamp((f.goal - f.x) / Math.max(1, f.t - 6), -13, 13) : 0;
      if (f.moving && f.t > 4 && f.t < 18) touch(f, 74, 44, s.dmg, 16);
      if (f.fooled && Math.abs(f.fooled.x - f.x) < 24) { sfx('photo_lens', .4); f.fooled.v = f.dir * 5; set(f, 'dizzy', 70); return; }
      if (--f.t <= 0) set(f, 'rest', s.rest);
    } else if (f.state === 'dizzy') {
      f.vx = 0; f.cell = f.t > 50 ? 8 : f.t > 26 ? 9 : 10; if (--f.t <= 0) set(f, 'rest', 16);
    }
  }

  // 태엽이: 주먹이 지나간 자리에 작은 망치가 남아 한 번 더 친다.
  function winder(f) {
    const s = FOES.winder, p = G.player;
    if (common(f, [0, 6, 0], 62)) set(f, 'tell', span(f, s.tell));
    if (f.state === 'tell') {
      f.vx = 0; f.dir = f.t > 14 ? Math.sign(p.x - f.x) || f.dir : f.dir; film(f, [1, 2, 3, 4]);
      if (f.t === f.tellTotal - 4) sfx('clock_wind', .4);
      if (--f.t <= 0) {
        set(f, 'act', 14);
        G.gadgets.push({ kind: 'glove', x: f.x + f.dir * 42, y: F, dir: f.dir, t: 58, owner: f, small: true });
      }
    } else if (f.state === 'act') {
      f.vx = f.t > 9 ? f.dir * 3 : 0; f.cell = f.t > 3 ? 5 : 6;
      if (f.t > 4) touch(f, 56, 42, s.dmg, 26);
      if (--f.t <= 0) set(f, 'rest', s.rest);
    } else if (f.state === 'spin') {
      const g = G.gadgets.find(o => o.kind === 'glove' && o.owner === f && !o.done);
      f.cell = f.t > 40 ? 7 : 8;
      f.vx = g ? clamp((g.x - f.x) * .3, -7, 7) : 0;
      if (--f.t <= 0) set(f, 'rest', 20);
    } else if (f.state === 'dizzy') {
      f.vx = 0; f.cell = f.t > 48 ? 9 : f.t > 24 ? 10 : 11; if (--f.t <= 0) set(f, 'rest', 16);
    }
  }
  G.brains = { soaper, chuter, roper, lighter, winder };

  // 망치에 맞은 순간의 반응. 그 장의 보스 규칙을 졸개가 먼저 보여 준다.
  const reaction = {
    soaper(f) {
      if (f.state !== 'act') return;
      f.back = G.player.facing; f.flight = null; f.stun = 0; f.vy = 0; f.dir = -f.back;
      set(f, 'back', 90); sfx('bath_rub', .7);
    },
    chuter(f) { if (f.state !== 'land') { f.hook = null; set(f, 'land', 70); } },
    roper(f) { if (f.state !== 'spawn') { f.hook = null; set(f, 'rest', 40); } },
    lighter(f) {
      if (f.state !== 'tell') return;
      f.flight = null; f.stun = 0; set(f, 'dizzy', 74); sfx('photo_print', .6);
    },
    winder(f) {
      const behind = (G.player.x - f.x) * f.dir < 0;
      if (behind && G.gadgets.some(o => o.kind === 'glove' && o.owner === f && !o.done && o.t > 0)) { f.flight = null; f.stun = 0; f.vy = 0; set(f, 'spin', 60); }
      else if (f.state === 'tell' || f.state === 'act') set(f, 'rest', 30);
    },
  };
}

window.CHAPTER_ROOMS = { install, GEAR };
})();
