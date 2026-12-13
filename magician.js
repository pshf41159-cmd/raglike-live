/* 마술사 추랑이 — 지시서/마술사-원안2.md
   공연 순서, 모자 통로, 등장, 피해와 장면 전환.
   공연 자체는 magician-acts.js와 magician-p2.js에 있습니다. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && typeof require === 'function';
  const first = () => node ? require('./magician-acts.js') : root.MAGICIAN_ACTS;
  const second = () => node ? require('./magician-p2.js') : root.MAGICIAN_P2;

  const ACTS = [
    { id: 'rabbit', name: '1막 · 토끼' },
    { id: 'hands', name: '2막 · 두 손' },
    { id: 'saw', name: '3막 · 자르기' },
    { id: 'magic', name: '2페이즈 · 진짜 마술' },
    { id: 'cape', name: '마지막 · 망토' },
  ];
  const W = 640, INTRO = 360, SLICES = 3;
  const COLORS = ['#ff607c', '#55d8ff', '#ffcf53'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const box = (x, y, w, h) => ({ x: x - w / 2, y: y - h / 2, w, h });
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w &&
    a.y < b.y + b.h && b.y < a.y + a.h;

  function create(api) {
    const { G, rng, emit, hurtPlayer, damageFoe, GROUND } = api;
    const M = () => G.mg;
    const P = () => G.player;
    const boss = () => G.foes.find((f) => f.kind === 'magician' && f.hp > 0);
    const sound = (fx, n) => emit('magician', { fx, n: n || 0 });
    const quake = (n) => { G.quake = Math.max(G.quake, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop, n); };
    const body = () => box(P().x, P().y - P().h / 2, P().w, P().h);
    const foeBox = (b) => box(b.x, b.y - b.h * b.scale / 2, b.w * b.scale, b.h * b.scale);

    function hurt(bx, amount, x) {
      if (!M() || M().cine || M().trip || P().hidden) return false;
      if (!overlap(body(), bx)) return false;
      return hurtPlayer(amount, x === undefined ? bx.x + bx.w / 2 : x);
    }

    function say(text, life) {
      const m = M();
      m.line = text;
      m.lineT = life || 144;
    }

    function burst(x, y, color, r) {
      G.fx.push({ type: 'burst', x, y, color: color || '#ffe477',
        r: r || 54, spokes: 12, t: 16, life: 16 });
    }

    function add(o) {
      o.t = 0;
      o.life = o.life || 180;
      M().objs.push(o);
      return o;
    }

    function go(state, len) {
      const m = M();
      m.state = state;
      m.len = m.st = Math.max(1, len);
    }

    const age = () => M().len - M().st;
    const k = () => clamp(age() / M().len, 0, 1);

    // 공격 한 번에는 같은 물건을 한 번만 칩니다.
    function swingBox() {
      const p = P(), m = M(), at = m.upper || p, a = p.attack;
      if (a && a.t >= a.def.wind && a.t < a.def.wind + a.def.active) {
        const d = a.def;
        if (d.spin) return box(at.x, at.y - 20, d.reach * 2, d.reach * 2);
        return {
          x: at.facing > 0 ? at.x - 6 : at.x + 6 - d.reach,
          y: at.y - p.h - d.up,
          w: d.reach, h: p.h + d.up + 6,
        };
      }
      if (m.dive) return box(m.dive.x, m.dive.y - 5, 38, 32);
      if (p.plunge && !m.upper && !p.onGround && p.vy >= 0)
        return box(p.x, p.y - 5, 38, 32);
      return null;
    }

    function struck(key, bx) {
      const m = M(), p = P(), sb = swingBox();
      if (!sb || !overlap(sb, bx)) return false;
      const owner = p.attack || m.diveOwner;
      if (!owner) return false;
      if (!owner.mg) owner.mg = new Set();
      if (owner.mg.has(key)) return false;
      owner.mg.add(key);
      return true;
    }

    // sim.js의 물리 계산 직후 호출. 착지하면서 사라지는 내리꽂기도 보존합니다.
    function sampleDive() {
      const m = M(), p = P();
      if (!m || m.cine || m.upper || !p.plunge || p.vy < 0) return;
      if (!m.diveOwner) m.diveOwner = {};
      m.dive = { x: p.x, y: p.y };
    }

    // 스킬 소유권과 실제 대기시간은 건드리지 않습니다.
    // 분리 중 대시는 이동을 시작하기 전에 두 위치를 바꿉니다.
    function controls(press) {
      const m = M(), p = P();
      if (!m) return;
      const id = p.hammers[p.active];
      if (m.stolen[id]) press.skill = false;
      if (m.stolen[id + '2']) press.skill2 = false;
      if (press.swap && Object.keys(m.stolen).length) press.skill = press.skill2 = false;   // 바꾸는 순간엔 빼앗긴 스킬이 새지 않게
      if (m.trip || m.cine) {
        for (const key in press) press[key] = false;
        return;
      }
      if (!m.upper) return;
      if (press.dash && p.dashCd === 0) {
        const u = m.upper, x = p.x, y = p.y;
        p.x = u.x; p.y = u.y;
        u.x = x; u.y = y;
        p.vx = p.vy = 0;
        p.onGround = p.y >= GROUND;
        p.dash = 0; p.dashCd = 28;
        p.attack = null; p.cast = null; p.plunge = false;
        p.invuln = Math.max(p.invuln, 12);
        burst(x, y - 18, '#65dcff', 30);
        burst(p.x, p.y - 18, '#ff728d', 30);
        sound('swap');
      }
      press.dash = false;
    }

    function clearPlayer() {
      const m = M(), p = P();
      if (!m || !p) return;
      m.upper = null;
      m.trip = null;
      m.dive = null;
      m.diveOwner = null;
      m.stolen = {};
      m.inside = false;
      m.float = false;
      m.holes = [];
      m.portalCool = 0;
      m.exitHat = null;
      p.hidden = false;
      p.plunge = false;
      if (p.y > GROUND || p.y < 20) {
        p.y = GROUND; p.vy = 0; p.onGround = true;
      }
    }

    function cleanup() {
      const m = M();
      if (!m) return;
      clearPlayer();
      m.objs = []; m.hats = [];
      m.hush = false; m.missing = 0;
      m.cine = null;
      const b = boss();
      if (b) { b.forceHide = false; b.forcePose = null; b.rot = 0; b.sq = 0; }
      G.mg = null;
    }

    function settle(p) {
      Object.assign(p, {
        attack: null, cast: null, attackBuf: 0, jumpBuf: 0,
        dash: 0, dashStrike: 0, plunge: false, vx: 0, vy: 0,
        combo: 0, comboWindow: 0, drop: 0, padT: 0,
      });
    }

    function sweep() {
      G.shots = []; G.waves = []; G.zones = []; G.fields = [];
      G.layout = { width: W, plats: [], pads: [] };
    }

    function init(b) {
      G.mg = {
        act: 0, t: 0, actT: 0, intro: 0, state: 'intro', st: INTRO, len: INTRO,
        data: {}, objs: [], hats: [], holes: [], upper: null, trip: null,
        stolen: {}, inside: false, float: false, hidden: true, hatOn: true,
        hatAir: 0, hatPops: 0, hatUse: 0, portalCool: 0, exitHat: null,
        dive: null, diveOwner: null, cine: null, finish: 0, done: false,
        hush: false, missing: 0, line: '', lineT: 0, special: 0,
        controls, sampleDive, cleanup,
      };
      G.voted = true;
      sweep();
      const p = P();
      settle(p);
      Object.assign(p, { x: 150, y: GROUND, facing: 1, onGround: true, hidden: false });
      Object.assign(b, { x: 320, y: GROUND, dir: -1, forceHide: true,
        forcePose: 'show', state: 'rest', rot: 0, sq: 0 });
      M().hats = [hat(320, GROUND, 'up', 0), hat(150, 45, 'down', 0)];
    }

    // ---------- 모자 ----------
    function hat(x, y, dir, pair) {
      return { x, y, dir, pair, glow: 0, bulge: 0, squash: 0, cool: 0 };
    }

    function vector(h) {
      return {
        x: h.dir === 'left' ? -1 : h.dir === 'right' ? 1 : 0,
        y: h.dir === 'up' ? -1 : h.dir === 'down' ? 1 : 0,
      };
    }

    function mouth(h) {
      const v = vector(h);
      return box(h.x + v.x * 12, h.y + v.y * 12,
        v.x ? 28 : 48, v.x ? 48 : 28);
    }

    const mate = (h) => M().hats.find((a) => a !== h && a.pair === h.pair);

    function signal(h, delay) {
      const o = mate(h);
      if (!o) return null;
      h.squash = 12; h.glow = 15;
      o.bulge = delay; o.glow = delay + 12;
      sound('portal');
      return o;
    }

    // 공격도 몸도 망치도 이 통로에서 출구를 먼저 확정합니다.
    // 이동 중 리본을 바꿔도 이미 들어간 물건의 출구는 바뀌지 않습니다.
    function send(h, kind, delay, out) {
      const exit = signal(h, delay);
      if (!exit) return false;
      add({ k: 'pass', kind, h, exit, life: delay + 1, update(o) {
        if (o.t < delay) return true;
        out(exit, vector(exit));
        return false;
      } });
      return true;
    }

    function popHammer(h, v) {
      const m = M();
      add({ k: 'pophammer', x: h.x, y: h.y, dx: v.x, dy: v.y,
        cx: h.x, cy: h.y, life: 20, hit: false, update(o) {
          const reach = Math.min(70, o.t * 13) * Math.min(1, (20 - o.t) / 6);
          o.cx = o.x + o.dx * reach; o.cy = o.y + o.dy * reach;
          const b = boss();
          if (!b || o.hit || m.hidden || m.finish) return;
          const bx = box(o.cx, o.cy, 58, 54);
          if (m.act === 1 && acts.hands.handHit(b, bx)) { o.hit = true; return; }
          if (m.act === 3 && acts.magic.starHit(b, bx)) { o.hit = true; return; }
          if (!overlap(bx, foeBox(b))) return;
          o.hit = true;
          m.hatPops++;
          const a = acts[ACTS[m.act].id];
          if (a.pop) a.pop(b, h);
          else if (m.act < 4) {
            if (m.act === 3 && m.data.bank) acts.magic.store(b, Math.ceil(b.max * 0.1));
            else smack(b, 0.09);
          }
        } });
    }

    function transport(h) {
      const m = M(), p = P(), exit = signal(h, 12);
      if (!exit) return;
      m.trip = { exit, t: 0, speed: Math.max(6, Math.abs(p.vx), Math.abs(p.vy)) };
      m.hatUse++;
      settle(p);
      p.hidden = true;
      p.invuln = Math.max(p.invuln, 32);
    }

    function arrive() {
      const m = M(), p = P(), tr = m.trip, h = tr.exit, v = vector(h);
      m.trip = null;
      p.hidden = false;
      p.x = clamp(h.x + v.x * 44, 18, W - 18);
      p.y = h.y + (v.y < 0 ? -30 : v.y > 0 ? 58 : 18);
      p.vx = v.x * Math.min(9, tr.speed);
      p.vy = v.y < 0 ? -9 : v.y > 0 ? 2 : -3;
      p.onGround = false; p.jumps = 0; p.padT = 15;
      p.invuln = Math.max(p.invuln, 32);
      m.portalCool = 36;
      m.exitHat = h;
      burst(p.x, p.y - 18, COLORS[h.pair], 38);
      if (m.act === 4 && m.state === 'entrance') acts.cape.inside(boss());
    }

    function hatClocks() {
      const m = M();
      for (const h of m.hats) {
        for (const key of ['glow', 'bulge', 'squash', 'cool'])
          if (h[key] > 0) h[key]--;
      }
      if (m.portalCool > 0) m.portalCool--;
      if (m.exitHat && !overlap(body(), mouth(m.exitHat)) &&
          Math.hypot(P().x - m.exitHat.x, P().y - m.exitHat.y) > 62)
        m.exitHat = null;
    }

    function hatStep(input) {
      const m = M(), p = P();
      if (m.trip || m.upper || m.cine || m.finish || m.hidden && m.act !== 4) return;
      if (m.act === 4 && m.state !== 'entrance') return;
      for (const h of m.hats) {
        if (!mate(h)) continue;
        const mb = mouth(h);
        if (!h.cool && struck('portal', mb)) {
          h.cool = 24;
          send(h, 'hammer', 10, popHammer);
          // 내리꽂기를 입구에서 받았을 때 몸까지 연속으로 넣지 않습니다.
          if (m.dive || p.plunge) {
            p.plunge = false; p.vy = -7; p.onGround = false; p.padT = 10;
            m.portalCool = 18;
          }
          break;
        }
        if (m.portalCool || m.exitHat === h || !overlap(body(), mb)) continue;
        const down = h.dir === 'up' && (p.vy > 0.5 || input.down && p.onGround);
        const up = h.dir === 'down' && p.vy < -0.5;
        const side = h.dir === 'right' && p.vx < -1 || h.dir === 'left' && p.vx > 1;
        if ((down || up || side || p.dash > 0) && !p.plunge && !m.dive) {
          transport(h);
          break;
        }
      }
    }

    // 장치 피해는 엔진의 배수·유물과 무관하게 공연 체력의 일정량입니다.
    function smack(b, ratio) {
      const m = M();
      if (!b || m.done || m.finish || m.cine) return;
      m.special = Math.max(1, Math.round(b.max * ratio));
      const old = G.hitSrc;
      G.hitSrc = 'ghost';
      damageFoe(b, 1, Math.sign(b.x - P().x) || 1, 0);
      G.hitSrc = old;
      m.special = 0;
      burst(b.x, b.y - 30);
      quake(10); stop(6);
    }

    function floorHp(b) {
      const m = M();
      if (!m) return 0;
      if (m.act === 3) return Math.max(1, Math.ceil(b.max * 0.16));
      if (m.act === 4) return 1;
      return Math.max(1, Math.ceil(b.max * (2 - m.act) / SLICES));
    }

    function takeHit(b, dmg) {
      if (!M()) init(b);
      const m = M();
      if (m.done) return dmg;
      if (m.cine || m.intro < INTRO || m.finish || m.hidden || m.act === 4) return 0;
      const a = acts[ACTS[m.act].id];
      if (m.special) dmg = m.special;
      else {
        if (a.hit) dmg = a.hit(b, dmg);
        if (dmg <= 0) return 0;
        // 2페이즈 6배는 엔진이 이미 곱했으므로 평소 한 대 값으로 되돌립니다.
        dmg = Math.max(1, Math.round(dmg / (b.p2 ? 6 : 1)));
      }
      const min = [240, 180, 210, 240][m.act];
      const floor = floorHp(b) + (!m.special && m.actT < min ? 1 : 0);
      return Math.max(0, Math.min(dmg, b.hp - floor));
    }

    function cine(len, step, end) {
      const m = M(), p = P();
      clearPlayer();
      settle(p); sweep();
      m.objs = []; m.hats = [];
      m.cine = { t: 0, len, step, end };
      p.invuln = Math.max(p.invuln, 45);
    }

    function setAct(i) {
      const m = M(), b = boss(), p = P();
      if (!b || !ACTS[i]) return;
      clearPlayer(); settle(p); sweep();
      Object.assign(m, {
        act: i, actT: 0, state: 'idle', st: 1, len: 1,
        data: {}, objs: [], hats: [], holes: [], cine: null, finish: 0,
        hidden: false, hatOn: true, hatAir: 0, special: 0,
        line: '', lineT: 0, hush: false, missing: 0, done: false,
      });
      Object.assign(b, { x: 460, y: GROUND, dir: -1, rot: 0, sq: 0,
        state: 'rest', forcePose: 'normal', forceHide: false,
        stun: 0, poise: 0, vx: 0, vy: 0, p2: i >= 3 });
      Object.assign(p, { y: GROUND, onGround: true, hidden: false,
        x: clamp(p.x, 35, 605), invuln: Math.max(p.invuln, 45) });
      acts[ACTS[i].id].enter(b);
    }

    function advance(b) {
      const m = M();
      if (m.act === 2) { acts.magic.transition(b); return; }
      if (m.act === 3) { setAct(4); return; }
      setAct(m.act + 1);
    }

    function jump(i) {
      const b = boss();
      if (!b || !Number.isInteger(i) || !ACTS[i]) return;
      if (!M()) init(b);
      const m = M();
      m.intro = INTRO;
      m.hatPops = m.hatUse = 0;
      G.hitstop = 0;
      b.hp = i === 4 ? Math.ceil(b.max * 0.16) :
        i === 3 ? b.max : Math.ceil(b.max * (3 - i) / 3);
      setAct(i);
    }

    // ---------- 등장 ----------
    function introStep(b) {
      const m = M(), p = P(), t = ++m.intro;
      m.st = INTRO - t;
      const h = m.hats[0];
      if (t < 70) {
        h.bulge = 3 + Math.floor(7 * Math.abs(Math.sin(t / 7)));
        if (t > 35) {
          m.hidden = false;
          b.y = GROUND + 44 - (t - 35) * 1.2;
          b.forcePose = 'yank';
        }
      }
      if (t === 70) { sound('pop'); m.hidden = false; b.forcePose = 'show'; }
      if (t >= 70 && t <= 108) {
        const q = (t - 70) / 38;
        b.y = GROUND - Math.sin(q * Math.PI) * 120;
        b.rot = q * Math.PI * 2;
      }
      if (t === 109) { b.rot = 0; b.y = GROUND; }
      if (t > 115 && t <= 145) b.x = lerp(320, p.x + 46, (t - 115) / 30);
      if (t === 145) {
        b.forcePose = 'snap';
        m.data.coin = { x: p.x + 13, y: p.y - 34, r: 5 };
      }
      const c = m.data.coin;
      if (t === 161) sound('ting');
      if (t >= 161 && t <= 213) {
        const q = (t - 161) / 52;
        c.x = lerp(p.x + 13, 320, q);
        c.y = lerp(p.y - 34, 78, q) - 65 * Math.sin(q * Math.PI);
        c.r = 5 + 38 * q;
        b.x = lerp(p.x + 46, 420, q);
      }
      if (t > 213 && t <= 245) {
        const q = (t - 213) / 32;
        c.y = 78 + (GROUND - 78) * q * q;
      }
      if (t === 245) {
        sound('coinBoom'); quake(13);
        m.data.coin = null;
        signal(h, 36);
      }
      if (t === 281) {
        const out = mate(h);
        sound('jingle');
        m.data.coin = { x: out.x, y: out.y + 18, r: 43 };
        b.forcePose = 'show';
        say('보셨죠? 사라진 건 반드시 돌아온답니다!', 79);
      }
      if (t > 281 && t <= 313) {
        const q = (t - 281) / 32;
        m.data.coin.y = 63 + 205 * q * q;
        m.data.coin.r = 43 - 37 * q;
      }
      if (t === 314) { m.data.coin = null; burst(p.x, p.y - 44, '#ffcd42', 36); }
      if (t >= INTRO) setAct(0);
    }

    function clocks(m) {
      m.t++;
      if (m.lineT > 0) m.lineT--;
      if (m.hatAir > 0) m.hatAir--;
      hatClocks();
    }

    function objects(m) {
      for (const o of m.objs.slice()) {
        o.t++;
        if (o.t > o.life || o.update && o.update(o) === false) o.dead = true;
        if (G.state !== 'play' || M() !== m || m.cine) return;
      }
      m.objs = m.objs.filter((o) => !o.dead);
    }

    function locked() {
      const m = M();
      return !!(m && boss() && (m.intro < INTRO || m.cine || m.trip));
    }

    function lockedStep() {
      const m = M(), b = boss();
      if (!m || !b) { cleanup(); return; }
      clocks(m);
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      if (m.intro < INTRO) introStep(b);
      else if (m.trip) {
        if (++m.trip.t >= 12) arrive();
      } else if (m.cine) {
        const c = m.cine;
        c.step(b, ++c.t);
        if (M() === m && c === m.cine && c.t >= c.len) {
          m.cine = null;
          if (c.end) c.end(b);
        }
      }
      if (M() === m) b.forceHide = m.hidden;
    }

    function tick(input) {
      const m = M(), b = boss(), p = P();
      if (!m) return;
      if (!b || G.state === 'dead') { cleanup(); return; }
      if (locked()) return;
      clocks(m);
      m.actT++;
      if (!p.plunge && !m.dive) m.diveOwner = null;
      if (p.plunge && !m.diveOwner) m.diveOwner = {};
      if (m.finish) {
        b.forcePose = 'hurt';
        if (--m.finish === 0) advance(b);
        m.dive = null;
        return;
      }
      if (p.y > GROUND + 45) {
        const magic = m.act === 3;
        const x = magic ? b.x : m.data.side === 1 ? 100 : 540;
        p.x = clamp(x, 32, 608); p.y = magic ? b.y - 92 : 125;
        p.vx = magic ? -b.dir * 3 : 0; p.vy = -4;
        p.plunge = false; p.onGround = false;
        hurtPlayer(12, p.x + 1);
        if (G.state !== 'play' || !M()) return;
        p.invuln = Math.max(p.invuln, 60);
        if (magic) { m.holes = []; sound('portal'); }
        burst(p.x, p.y, '#ffe3ae', 40);
      }
      hatStep(input || {});
      if (m.trip) { m.dive = null; return; }
      objects(m);
      if (G.state !== 'play' || M() !== m || m.cine) return;
      m.st--;
      acts[ACTS[m.act].id].step(b, input || {});
      if (G.state !== 'play' || M() !== m) return;
      m.dive = null;
      b.forceHide = m.hidden;
      if (m.cine || m.finish || m.act === 4) return;
      if (b.hp <= floorHp(b)) {
        clearPlayer();
        m.finish = 42; m.objs = []; m.hats = [];
        b.y = GROUND; b.rot = 0; b.sq = 0;
        b.forcePose = 'hurt';
        quake(8);
      }
    }

    function update(b) {
      if (b.hp <= 0 || b.state === 'down') {
        if (M()) cleanup();
        if (b.t > 0) b.t--;
        return;
      }
      if (!M()) init(b);
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      b.stun = 0; b.poise = 0;
      b.forceHide = M().hidden;
    }

    function noFloor(x) {
      return !!M() && !M().cine && M().holes.some((h) =>
        h.open && x > h.x && x < h.x + h.w);
    }

    const ctx = {
      G, M, P, W, GROUND, rng, boss, say, sound, quake, stop, burst,
      clamp, lerp, box, overlap, body, foeBox, hurt, struck, swingBox,
      add, go, age, k, hat, mate, mouth, signal, send, popHammer,
      smack, cine, setAct, settle, clearPlayer, cleanup, damageFoe,
    };
    const acts = Object.assign({}, first()(ctx), second()(ctx));

    return { update, takeHit, tick, locked, lockedStep, jump, noFloor, floorHp };
  }

  create.ACTS = ACTS;
  Object.assign(create, { W, INTRO, SLICES, COLORS });
  if (typeof module !== 'undefined') module.exports = create;
  else root.MAGICIAN = create;
})(this);
