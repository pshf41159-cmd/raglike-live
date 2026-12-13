/* 서커스 추랑이 — 조명을 뺏고 뺏기는 곡예사 단장.
   지시서/서커스-원안2.md 기준.
   등장, 조명, 공통 판정, 막 전환과 처치를 담당합니다. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && typeof require === 'function';
  const actsA = () => node ? require('./circus-acts.js') : root.CIRCUS_ACTS;
  const actsB = () => node ? require('./circus-p2.js') : root.CIRCUS_P2;

  const W = 640;
  const INTRO = 216;
  const FLOOR = [0.66, 0.33, 0, 0.01, 0];
  const ACTS = [
    { id: 'ball', name: '1막 · 거대한 공' },
    { id: 'juggle', name: '2막 · 저글링' },
    { id: 'cannon', name: '3막 · 대포와 불타는 링' },
    { id: 'globe', name: '2페이즈 · 죽음의 구체' },
    { id: 'final', name: '마지막 · 달빛 곡예' },
  ];

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, q) => a + (b - a) * q;
  const box = (x, y, w, h) => ({ x: x - w / 2, y: y - h / 2, w, h });
  const body = (e) => ({ x: e.x - e.w / 2, y: e.y - e.h, w: e.w, h: e.h });
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w &&
    a.y < b.y + b.h && b.y < a.y + a.h;

  function create(api) {
    const { G, rng, emit, hurtPlayer, damageFoe, updatePlayer, NO_INPUT, GROUND } = api;
    const boss = () => G.foes.find((f) => f.kind === 'circus' && f.hp > 0);
    const sfx = (fx, n, pan) => emit('circus', { fx, n: n || 0, pan: pan || 0 });
    const quake = (n) => { G.quake = Math.max(G.quake || 0, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop || 0, n); };

    function burst(x, y, r, color) {
      G.fx.push({
        type: 'burst', x, y, r, color: color || '#ffdf70',
        life: 18, t: 18, spokes: 14,
      });
    }

    function say(text, t, color) {
      G.cx.line = { text, t: t || 105, color: color || '#fff1b5' };
    }

    function go(state, len) {
      const m = G.cx;
      m.state = state;
      m.st = m.len = len;
    }

    const elapsed = () => G.cx.len - G.cx.st;
    const progress = () => clamp(elapsed() / Math.max(1, G.cx.len), 0, 1);
    const floorHp = (b) => Math.max(1, Math.ceil(b.max * FLOOR[G.cx.act]));

    // 물건은 수명이 끝나거나 dead가 되면 같은 프레임에 치웁니다.
    function add(o, life) {
      Object.assign(o, { t: 0, life, dead: false });
      G.cx.objs.push(o);
      return o;
    }

    function clearStage() {
      G.shots = [];
      G.waves = [];
      G.zones = [];
      G.fields = [];
      G.layout = { width: W, plats: [], pads: [] };
    }

    function resetPlayer(p, x) {
      Object.assign(p, {
        x, y: GROUND, vx: 0, vy: 0, onGround: true,
        attack: null, cast: null, plunge: false, dash: 0,
        attackBuf: 0, jumpBuf: 0, padT: 0, drop: 0,
        jumps: 0, hurtPose: 0, hidden: false, combo: 0,
        facing: x < 320 ? 1 : -1,
      });
    }

    // sim.js의 body는 scale을 곱하지 않습니다.
    // 원래 판정과 그림을 같은 비율로 키웁니다.
    function size(b) {
      const m = G.cx, n = m.light === 'boss' ? 1.42 : 1;
      b.w = Math.round(m.base.w * n);
      b.h = Math.round(m.base.h * n);
      b.scale = m.base.scale * n;
    }

    function light(who, quiet) {
      const m = G.cx, b = boss();
      if (!b) return;
      const changed = m.light !== who;
      m.light = who;
      size(b);
      if (!changed) return;
      m.lightT = 0;
      if (!quiet) sfx('switch');
    }

    // 해머 원본은 여러 공격이 공유합니다. 이번 공격의 사본만 바꿉니다.
    function goldHammer() {
      const p = G.player, a = p.attack;
      if (!a) return;
      if (!a.cxBase) a.cxBase = a.def;
      if (G.cx.light === 'rag') {
        if (!a.cxGold) {
          a.cxGold = Object.assign({}, a.cxBase, {
            reach: a.cxBase.reach + 23,
            up: a.cxBase.up + 12,
          });
        }
        a.def = a.cxGold;
      } else a.def = a.cxBase;
    }

    function swingBox() {
      const p = G.player, a = p.attack;
      if (a && a.t >= a.def.wind && a.t < a.def.wind + a.def.active) {
        const d = a.def;
        if (d.spin) return box(p.x, p.y - 20, d.reach * 2, d.reach * 2);
        return {
          x: p.facing > 0 ? p.x - 6 : p.x + 6 - d.reach,
          y: p.y - p.h - d.up,
          w: d.reach, h: p.h + d.up,
        };
      }
      if (p.plunge && !p.onGround) {
        return box(p.x, p.y - 3, G.cx.light === 'rag' ? 50 : 34, 26);
      }
      return null;
    }

    // 한 휘두르기로 같은 장치를 여러 번 돌리지 않습니다.
    function struck(key, rect) {
      const m = G.cx, p = G.player, sb = swingBox();
      if (!sb || !overlap(sb, rect)) return false;
      const owner = p.attack || (m.plungeOwner || (m.plungeOwner = {}));
      if (!owner.cxHits) owner.cxHits = new Set();
      if (owner.cxHits.has(key)) return false;
      owner.cxHits.add(key);
      burst(rect.x + rect.w / 2, rect.y + rect.h / 2, 30);
      return true;
    }

    // 방패, 대시, 무적은 조명의 주인을 바꾸지 않습니다.
    // 가시 후드가 hurtPlayer 안에서 반격한 경우 마지막 타격을 존중합니다.
    function danger(o, rect, dmg, fromX) {
      const m = G.cx;
      if (m.cine || o.hit || !overlap(body(G.player), rect)) return false;
      const serial = m.ragHits;
      if (!hurtPlayer(dmg, fromX === undefined ? rect.x + rect.w / 2 : fromX)) return false;
      o.hit = true;
      if (m.ragHits === serial) light('boss');
      return true;
    }

    function dangerCircle(o, x, y, r, dmg) {
      const a = body(G.player);
      const dx = x - clamp(x, a.x, a.x + a.w);
      const dy = y - clamp(y, a.y, a.y + a.h);
      if (dx * dx + dy * dy > r * r) return false;
      return danger(o, box(x, y, r * 2, r * 2), dmg, x);
    }

    // 장치를 역이용한 피해는 엔진의 유물 배율이나 2페이즈 6배와 분리합니다.
    // 처치와 연타 등은 평소처럼 damageFoe를 거칩니다.
    function smack(ratio) {
      const m = G.cx, b = boss();
      if (!b || m.cine) return;
      const old = G.hitSrc;
      m.special = Math.max(1, Math.round(b.max * ratio));
      G.hitSrc = 'ghost';
      try {
        damageFoe(b, 1, Math.sign(b.x - G.player.x) || 1, 0);
      } finally {
        m.special = 0;
        G.hitSrc = old;
      }
      light('rag');
      burst(b.x, b.y - b.h / 2, 72);
      quake(10);
      stop(6);
    }

    function init(b) {
      G.cx = {
        base: { w: b.w, h: b.h, scale: b.scale },
        act: 0, t: 0, actT: 0, intro: 0, cine: null,
        state: 'intro', st: 0, len: 1, data: {}, objs: [],
        light: 'rag', lightT: 0, ragHits: 0,
        special: 0, done: false, hidden: true,
        song: 'circus', hush: true, theme: 'tent',
        camY: 0, dim: 1, line: null, plungeOwner: null,
      };
      G.voted = true;
      clearStage();
      resetPlayer(G.player, 224);
      Object.assign(b, {
        x: 224, y: -80, dir: -1, rot: 0,
        forceHide: true, forcePose: 'fall', state: 'rest',
        vx: 0, vy: 0, stun: 0,
      });
    }

    function setAct(i) {
      const m = G.cx, b = boss(), p = G.player;
      Object.assign(m, {
        act: i, actT: 0, data: {}, objs: [], hidden: false,
        camY: 0, dim: 0, line: null, plungeOwner: null,
        theme: i < 3 ? 'tent' : i === 3 ? 'globe' : 'night',
        song: i < 3 ? 'circus' : 'circus2', hush: false,
      });
      clearStage();
      Object.assign(b, {
        x: 490, y: GROUND, vx: 0, vy: 0, rot: 0, dir: -1,
        state: 'rest', forcePose: null, forceHide: false,
        stun: 0, hurt: 0, flash: 0, p2: i >= 3,
      });
      p.hidden = false;
      p.invuln = Math.max(p.invuln, 38);
      size(b);
      acts[ACTS[i].id].enter(b, m.data);
    }

    // 장면 중에는 일반 공격과 남아 있는 장판을 멈춥니다.
    function cine(name, len, step, end) {
      const m = G.cx, p = G.player;
      m.cine = { name, t: 0, len, step, end };
      m.state = name;
      m.objs = [];
      m.line = null;
      clearStage();
      Object.assign(p, {
        attack: null, cast: null, plunge: false, dash: 0,
        vx: 0, attackBuf: 0, jumpBuf: 0, hidden: false,
      });
    }

    function introStep(b) {
      const m = G.cx, p = G.player, t = ++m.intro;
      p.x = 224;
      p.y = GROUND;
      p.vx = p.vy = 0;
      b.x = p.x;
      if (t <= 64 && t % 8 === 0) sfx('roll', t / 8);
      if (t === 54) sfx('whistle');
      if (t >= 60 && t <= 94) {
        m.hidden = false;
        const q = (t - 60) / 34;
        b.y = lerp(-75, GROUND, q * q);
        b.forcePose = 'fall';
        b.rot = q * Math.PI * 2;
      }
      if (t === 94) {
        b.rot = 0;
        b.forcePose = 'bow';
        p.hidden = true;
        quake(16);
        burst(b.x, GROUND, 94);
        sfx('thud');
      }
      if (t === 101) light('boss');
      if (t === 112) {
        b.forcePose = 'cheer';
        sfx('cheer');
        say('비켜. 그거 내 조명이야!', 100);
      }
      if (t >= 128) {
        const q = clamp((t - 128) / 50, 0, 1);
        b.x = lerp(224, 504, q);
        b.y = GROUND - Math.sin(q * Math.PI) * 95;
        b.forcePose = q < 1 ? 'balance' : 'cheer';
        p.hidden = false;
        m.dim = 1 - q;
      }
      if (t >= INTRO) setAct(0);
    }

    function netFall() {
      const m = G.cx, b = boss();
      const x = b.x, y = b.y;
      m.hidden = false;
      b.rot = 0;
      m.data = {};
      cine('netFall', 272, (f, t) => {
        if (t <= 48) {
          const q = t / 48;
          f.x = lerp(x, 320, q);
          f.y = lerp(y, GROUND, q) - Math.sin(q * Math.PI) * 65;
          f.forcePose = 'fall';
        }
        if (t === 48) {
          sfx('rip');
          quake(13);
          m.hush = true;
        }
        if (t > 48 && t <= 85) {
          const q = (t - 48) / 37;
          f.y = GROUND + 130 * q * q;
          m.camY = -150 * q;
        }
        if (t === 85) {
          f.forcePose = 'cling';
          sfx('heart');
        }
        if (t === 116) sfx('heart');
        if (t === 126) say('진짜 공연은 안전망이 없어야지!', 122);
        if (t > 85 && t < 200) {
          f.y = GROUND + 130 + Math.sin(t * 0.14) * 2;
          f.rot = Math.sin(t * 0.09) * 0.08;
        }
        if (t >= 200) {
          f.rot = 0;
          f.forcePose = 'fall';
          f.y += 8;
          if (t === 212) {
            m.hidden = true;
            sfx('rev');
          }
          m.camY = -150 * (1 - clamp((t - 200) / 62, 0, 1));
          if (t === 238) m.theme = 'globe';
        }
      }, (f) => {
        f.hp = f.max;
        f.p2 = true;
        resetPlayer(G.player, 180);
        setAct(3);
      });
    }

    function breakGlobe() {
      const m = G.cx;
      m.hidden = false;
      m.data = {};
      cine('breakGlobe', 132, (b, t) => {
        if (t === 1) {
          sfx('crack');
          quake(14);
          b.rot = 0;
          b.forcePose = 'cheer';
          light('boss', true);
        }
        if (t <= 42) {
          b.x += (430 - b.x) * 0.12;
          b.y += (GROUND - b.y) * 0.12;
        }
        if (t === 42) {
          m.theme = 'night';
          m.hush = true;
          sfx('shatter');
          quake(22);
          burst(320, 165, 185, '#ffe8bd');
        }
        if (t > 42) {
          b.x = 430;
          b.y = GROUND;
        }
      }, () => {
        resetPlayer(G.player, 220);
        setAct(4);
      });
    }

    function advance() {
      const m = G.cx;
      if (m.act < 2) setAct(m.act + 1);
      else if (m.act === 2) netFall();
      else if (m.act === 3) breakGlobe();
    }

    // 마지막 도장이 충분히 보인 뒤 한 번만 호출합니다.
    function finishBoss(b) {
      const m = G.cx, p = G.player;
      if (!m || m.done) return;
      m.done = true;
      m.hush = false;
      m.song = null;
      m.camY = 0;
      b.forceHide = true;
      b.forcePose = null;
      b.rot = 0;
      Object.assign(b, m.base);
      resetPlayer(p, 320);
      p.invuln = Math.max(p.invuln, 120);
      clearStage();
      const old = G.hitSrc;
      const n = G.fx.length;
      G.hitSrc = 'ghost';
      try {
        damageFoe(b, 1e9, 1, 0);
      } finally {
        G.hitSrc = old;
      }
      // 9999는 이미 끝 장면에서 그렸습니다.
      G.fx = G.fx.filter((e, i) => i < n || e.type !== 'num');
      if (b.hp <= 0) G.cx = null;
    }

    function update(b) {
      if (b.state === 'down' || b.hp <= 0) {
        if (b.t > 0) b.t--;
        return;
      }
      if (!G.cx) init(b);
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      b.stun = b.poise = 0;
      b.vx = b.vy = 0;
      b.forceHide = G.cx.hidden;
    }

    function takeHit(b, dmg) {
      if (!G.cx) init(b);
      const m = G.cx, p = G.player;
      if (m.done) return b.hp;
      if (m.cine || m.intro < INTRO || m.hidden) return 0;

      const act = acts[ACTS[m.act].id];
      const gold = m.light === 'rag';
      if (!m.special && act.hit) {
        const accepted = act.hit(b, m.data, dmg);
        if (accepted === false) return 0;
      }

      // 엔진의 밟기 판정에서 plunge를 먼저 끄고 vy를 -8.6으로 바꿉니다.
      const pogo = !p.onGround && !p.attack && p.vy === -8.6 &&
        Math.abs(p.x - b.x) <= b.w / 2 + 12 &&
        p.y >= b.y - b.h - 5 && p.y <= b.y + 15;

      if (m.act === 4) {
        if (m.state === 'star' && pogo) m.data.plungeHit = true;
        if (m.state === 'meteorRest' && !m.special) {
          const a = p.attack;
          if (a && !a.cxFinal && a.hit && a.hit.has(b)) {
            a.cxFinal = true;
            m.data.finishHits++;
          } else if (pogo && m.t - m.data.lastPogo > 12) {
            m.data.lastPogo = m.t;
            m.data.finishHits++;
          } else if (!a && !pogo && m.t - m.data.lastSkill > 20) {
            m.data.lastSkill = m.t;
            m.data.finishHits++;
          }
        }
        if (m.state === 'meteorRest' || m.data.plungeHit) {
          m.ragHits++;
          light('rag');
        }
        return 0;
      }

      m.ragHits++;
      light('rag');
      let amount = m.special;
      if (!amount) {
        // sim.js가 먼저 적용한 P2_DMG = 6을 상쇄합니다.
        amount = dmg / (b.p2 ? 6 : 1);
        if (gold) amount *= 1.45;
        if (m.data.open) amount *= 1.6;
        amount = Math.max(1, Math.ceil(amount));
      }
      return Math.max(0, Math.min(amount, b.hp - floorHp(b)));
    }

    function timers(m) {
      m.t++;
      m.lightT++;
      if (m.line && --m.line.t <= 0) m.line = null;
    }

    function tick(input) {
      const m = G.cx, b = boss();
      if (!m) return;
      if (!b) {
        G.player.hidden = false;
        G.cx = null;
        return;
      }
      if (m.intro < INTRO || m.cine) return;
      timers(m);
      m.actT++;
      if (!G.player.plunge) m.plungeOwner = null;
      goldHammer();

      for (const o of m.objs) {
        o.t++;
        if (o.t >= o.life) o.dead = true;
      }
      m.objs = m.objs.filter((o) => !o.dead);
      if (m.st > 0) m.st--;

      const act = acts[ACTS[m.act].id];
      act.step(b, m.data, input || NO_INPUT);
      if (G.cx !== m || m.cine || G.state !== 'play') return;
      m.objs = m.objs.filter((o) => !o.dead);
      b.forceHide = m.hidden;
      goldHammer();

      if (m.act < 4 && b.hp <= floorHp(b) &&
          (!act.ready || act.ready(b, m.data))) advance();
    }

    function locked() {
      const m = G.cx;
      return !!(m && boss() && (m.intro < INTRO || m.cine));
    }

    function lockedStep() {
      const m = G.cx, b = boss();
      if (!m || !b) return;
      timers(m);
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      G.shots = [];
      G.zones = [];
      G.waves = [];
      if (m.intro < INTRO) {
        introStep(b);
      } else if (m.cine) {
        const c = m.cine;
        if (c.name !== 'ending') updatePlayer(NO_INPUT);
        c.step(b, ++c.t);
        if (c.t >= c.len && m.cine === c) {
          m.cine = null;
          if (c.end) c.end(b);
        }
      }
      if (G.cx === m) b.forceHide = m.hidden;
    }

    function jump(i) {
      const b = boss();
      if (!b || !Number.isInteger(i) || !ACTS[i]) return;
      if (!G.cx) init(b);
      const m = G.cx;
      m.intro = INTRO;
      m.cine = null;
      m.done = false;
      m.special = 0;
      m.light = 'boss';
      m.lightT = 0;
      m.ragHits = 0;
      G.hitstop = 0;
      G.fx = [];
      b.hp = Math.max(1, Math.ceil(b.max * [1, 0.66, 0.33, 1, 0.01][i]));
      resetPlayer(G.player, i === 4 ? 220 : 155);
      setAct(i);
    }

    const ctx = {
      G, rng, W, GROUND, clamp, lerp, box, body, overlap,
      sfx, quake, stop, burst, say, go, elapsed, progress,
      add, light, struck, swingBox, danger, dangerCircle, smack,
      cine, finishBoss, resetPlayer, floorHp,
    };
    const acts = Object.assign({}, actsA()(ctx), actsB()(ctx));
    return { update, takeHit, tick, locked, lockedStep, jump };
  }

  Object.assign(create, { ACTS, W, INTRO, FLOOR });
  if (typeof module !== 'undefined') module.exports = create;
  else root.CIRCUS = create;
})(this);
