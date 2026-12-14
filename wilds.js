/* 몬스터 헌터 와일즈 추랑이: 라그를 토벌 대상으로 점찍은 헌터 추랑이. 접이식 대검·덫·섬광구슬·고기·탈것 뚱발이를 다 씁니다.
   원안 지시서/와일즈-원안.md, 설계 지시서/와일즈-설계.md.
   이 파일은 틀(등장·기술 차례·공통 판정·2페이즈 전환). 1페이즈 기술은 wilds-acts.js, 2페이즈와 마지막은 wilds-p2.js.
   규칙만 담당하고 그림은 wilds-view.js. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && typeof require === 'function';
  const partA = () => (node ? require('./wilds-acts.js') : root.WILDS_ACTS);
  const partB = () => (node ? require('./wilds-p2.js') : root.WILDS_P2);

  const ACTS = [
    { id: 'charge', name: '1페이즈 · 모아베기' },
    { id: 'focus', name: '1페이즈 · 집중 모드' },
    { id: 'counter', name: '1페이즈 · 상쇄' },
    { id: 'trap', name: '1페이즈 · 포획 작전' },
    { id: 'ride', name: '1페이즈 · 고기와 뚱발이' },
    { id: 'slide', name: '2페이즈 · 폭우 가로 베기' },
    { id: 'chain', name: '2페이즈 · 연속 압박' },
    { id: 'sand', name: '2페이즈 · 모래바람' },
    { id: 'cook', name: '2페이즈 · 달리며 굽기' },
    { id: 'thunder', name: '2페이즈 · 뇌우 연속기' },
    { id: 'final', name: '마지막 · 있는 거 다 쓰기' },
  ];
  const W = 640, INTRO = 780, FINAL_AT = 0.06;
  const FIRST = ['charge', 'focus', 'counter', 'trap', 'ride'];
  // 2페이즈: 날씨마다 기술 두 개, 폭우 → 모래바람 → 뇌우 순환
  const PLAN = [['rain', ['slide', 'chain']], ['sand', ['sand', 'cook']], ['thunder', ['thunder', 'chain']]];
  const WEATHER_NAME = { rain: '폭우', sand: '모래바람', thunder: '뇌우' };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  // 처음부터 다시 시작할 때 지우는 화면 상태
  const fresh = () => ({
    hush: false, song: null, white: 0, bw: 0, black: 0, dim: 0, zoom: 1, zx: 320, zy: 250, confuse: 0, wound: false, reticle: null,
    shouts: [], bubble: null, crack: null, gauge: null, stamina: 0, speed: null, total: null, openPart: null, freeze: false, sandHide: false,
    paper: null, board: 'stand', barGone: false, boardX: 320, zeros: 0, stack: null, flat: 0, brk: 0, helmet: null, sw: null, gone: false, done: false,
  });

  function create(api) {
    const { G, rng, hurtPlayer, damageFoe, emit, updatePlayer, NO_INPUT, GROUND } = api;
    const boss = () => G.foes.find((f) => f.kind === 'wilds' && f.hp > 0);

    // ---------- 공통 도구 ----------
    const fx = (o) => G.fx.push(o);
    const num = (x, y, text, color, t) => fx({ type: 'num', x, y, text, t: t || 50, color: color || '#fff' });
    // 큰 글자: 그림은 wilds-view.js
    function shout(text, size, color, o) {
      const s = Object.assign({ text, size, color: color || '#fff', t: 0, life: 70, x: 320, y: 120, tilt: 0 }, o || {});
      G.wx.shouts.push(s);
      if (G.wx.shouts.length > 7) G.wx.shouts.shift();
      return s;
    }
    const bubble = (who, text, t) => { G.wx.bubble = { who, text, t: t || 80 }; };
    const quake = (n) => { G.quake = Math.max(G.quake, n); };
    const stop = (n) => { G.hitstop = Math.max(G.hitstop, n); };
    const body = () => { const p = G.player; return { x: p.x - p.w / 2, y: p.y - p.h, w: p.w, h: p.h }; };
    const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const box = (cx, cy, w, h) => ({ x: cx - w / 2, y: cy - h / 2, w, h });
    // x에서 dir 쪽으로 from~to, 바닥에서 높이 h까지(위로 lift만큼 띄움)
    const front = (x, dir, from, to, h, lift) => ({ x: dir > 0 ? x + from : x - to, y: GROUND - h - (lift || 0), w: to - from, h });
    const bossBox = (b) => ({ x: b.x - b.w / 2, y: b.y - b.h, w: b.w, h: b.h });
    const burst = (x, y, r, color) => fx({ type: 'burst', x, y, r, t: 18, life: 18, color: color || '#ffd45e', spokes: 14 });
    const ring = (x, y, r, color) => fx({ type: 'ring', x, y, r, t: 16, color: color || '#ffd45e' });
    const dust = (x, y) => fx({ type: 'dust', x, y: y === undefined ? GROUND : y, t: 18, life: 18, big: true });
    const add = (o) => { o.t = o.t || 0; G.wx.objs.push(o); return o; };
    const find = (k) => G.wx.objs.filter((o) => o.k === k && !o.dead);
    const toPlayer = (b) => Math.sign(G.player.x - b.x) || 1;
    // 보스를 tx로 걷게 함. 도착하면 true
    function walkBoss(b, tx, v, pose) {
      const dx = tx - b.x;
      b.y = GROUND; b.rot = 0;
      if (Math.abs(dx) <= v) { b.x = tx; b.forcePose = 'normal'; b.dir = toPlayer(b); return true; }
      b.x += Math.sign(dx) * v; b.dir = Math.sign(dx); b.forcePose = pose || (Math.floor(G.wx.t / 7) % 2 ? 'lunge' : 'normal');
      return false;
    }
    // 대검 자세: a는 앞쪽을 0으로 한 각도(위가 음수), (ox, oy)는 보스 발밑에서 손 위치
    function sword(a, ox, oy, o) { G.wx.sw = Object.assign({ a, ox, oy }, o || {}); }

    // 지금 라그의 망치가 닿는 네모
    function swingBox() {
      const p = G.player, a = p.attack;
      if (a && a.t >= a.def.wind && a.t <= a.def.wind + a.def.active) {
        const up = a.def.up + 8;
        return { x: p.facing > 0 ? p.x - 10 : p.x + 10 - a.def.reach - 6, y: p.y - p.h - up, w: a.def.reach + 6, h: p.h + up + 6 };
      }
      if (p.plunge && !p.onGround) return { x: p.x - 18, y: p.y - 14, w: 36, h: 26 };
      return null;
    }
    // 물건을 치는 판정: 한 번 휘두를 때 같은 물건은 한 번만
    function struck(key, rect, quiet) {
      const sb = swingBox();
      if (!sb || G.wx.held || !overlap(sb, rect)) return false;
      const p = G.player, owner = p.attack || (G.wx.plungeSet = G.wx.plungeSet || {});
      if (!owner.wx) owner.wx = new Set();
      if (owner.wx.has(key)) return false;
      owner.wx.add(key);
      if (!quiet) { stop(4); emit('hit', { heavy: true }); fx({ type: 'spark', x: clamp(G.player.x + G.player.facing * 30, rect.x, rect.x + rect.w), y: rect.y + rect.h / 2, t: 10, color: '#fff2a8' }); }
      return true;
    }
    // 위험한 판정 하나(같은 공격 o는 한 번만 맞음)
    function danger(o, rect, dmg, fromX) {
      if (G.wx.held || (o && o.done)) return false;
      if (!overlap(body(), rect)) return false;
      if (!hurtPlayer(dmg, fromX === undefined ? rect.x + rect.w / 2 : fromX)) return false;
      if (o) o.done = true;
      return true;
    }
    // 보스에게 직접 피해(역이용). ratio는 최대 체력의 비율.
    function smack(ratio, why) {
      const b = boss();
      if (!b) return;
      G.hitSrc = 'ghost';
      damageFoe(b, b.max * ratio * (b.p2 ? 0.5 : 1), Math.sign(b.x - G.player.x) || 1, 0);
      G.hitSrc = null;
      stop(7); quake(10); burst(b.x, b.y - 34, 70);
      emit('bonk');
      if (why) shout(why, 32, '#aef7e6', { y: 96 });
    }
    // ---------- 붙잡힘(날아감·박힘·그물) ----------
    function hold(kind, frames, update) {
      const p = G.player;
      p.attack = null; p.cast = null; p.plunge = false; p.dash = 0; p.vx = 0; p.vy = 0;
      p.hidden = true;
      G.wx.held = { kind, t: 0, life: frames, update, rot: 0, x: p.x, y: p.y };
    }
    function release(vx, vy) {
      const m = G.wx, p = G.player;
      if (!m.held) return;
      m.held = null; p.hidden = false; p.vx = vx || 0; p.vy = vy || 0; p.onGround = false; p.invuln = Math.max(p.invuln, 50);
      p.x = clamp(p.x, 10, W - 10); p.y = clamp(p.y, 60, GROUND);
    }
    // 피해는 붙잡힌 동안에도 들어가게(무적 시간과 상관없이 한 번)
    function crush(dmg, fromX) {
      const p = G.player, keep = { x: p.x, y: p.y };
      p.invuln = 0; p.dash = 0;
      hurtPlayer(dmg, fromX === undefined ? p.x : fromX);
      p.x = keep.x; p.y = keep.y; p.vx = 0; p.vy = 0;
      if (p.hp <= 0) { p.hidden = false; G.wx.held = null; }
    }

    // ---------- 상태 ----------
    function init(b) {
      G.wx = Object.assign({ t: 0, intro: 0, cine: null, move: null, state: 'idle', st: 0, len: 1, rest: 60, held: null, objs: [], data: {}, first: 0, wi: 0, wj: 0, weather: null, broken: {} }, fresh());
      G.voted = true;   // 중간 시청자 투표는 흐름을 끊어서 끕니다.
      G.layout = { width: W, plats: [], pads: [] };
      G.player.x = -20; G.player.facing = 1; G.player.vx = 0;
      Object.assign(b, { x: 440, y: GROUND, dir: -1, forcePose: 'grill', rot: 0, sq: 0 });
    }
    function go(state, frames) { const m = G.wx; m.state = state; m.st = frames; m.len = Math.max(1, frames); }
    const k = () => 1 - G.wx.st / G.wx.len;

    function startMove(name, data) {
      const m = G.wx, b = boss();
      m.move = name; m.data = data || {}; m.reticle = null; m.dim = 0; m.sandHide = false; m.gauge = null; m.speed = null; m.stack = null; m.stamina = 0;
      Object.assign(b, { y: GROUND, rot: 0, sq: 0, vx: 0, vy: 0, forcePose: null, state: 'rest' });
      m.state = 'idle';
      moves[name].start(b);
    }
    // 기술이 끝남: rest 프레임 뒤 다음 기술
    function done(rest) {
      const m = G.wx;
      m.move = null; m.data = {}; m.rest = rest === undefined ? 46 : rest;
      m.reticle = null; m.dim = 0; m.sandHide = false; m.gauge = null; m.speed = null; m.stack = null; m.hush = false; m.wound = false; m.stamina = 0; m.total = null;
      m.objs = m.objs.filter((o) => o.k === 'crack');
    }
    function setWeather(w) {
      const m = G.wx;
      if (m.weather === w) return;
      m.weather = w;
      shout(WEATHER_NAME[w], 40, w === 'sand' ? '#ffd9a0' : w === 'thunder' ? '#fff27a' : '#bfe3ff', { y: 92, life: 80 });
      emit(w === 'thunder' ? 'thunder' : 'swipe');
    }
    function nextMove(b) {
      const m = G.wx;
      if (!b.p2) {
        if (m.first < FIRST.length) return FIRST[m.first++];
        const list = FIRST.filter((x) => x !== m.last);
        return (m.last = list[Math.floor(rng() * list.length)]);
      }
      if (b.hp <= Math.ceil(b.max * FINAL_AT)) return 'final';
      const [w, list] = PLAN[m.wi % PLAN.length];
      setWeather(w);
      const name = list[m.wj];
      if (++m.wj >= list.length) { m.wj = 0; m.wi++; }
      return name;
    }

    // ---------- 장면 ----------
    function cine(len, step, end) {
      const p = G.player, m = G.wx;
      release();
      p.attack = null; p.cast = null; p.plunge = false; p.dash = 0; p.vx = 0; p.vy = 0; p.hidden = false; p.y = GROUND; p.onGround = true;
      done(0);
      m.cine = { t: 0, len, step, end };
      m.objs = []; m.bubble = null; m.confuse = 0; m.openPart = null;
      G.shots = []; G.waves = [];
    }
    const walk = (p, to, v) => { const d = to - p.x; if (Math.abs(d) <= v) { p.x = to; p.vx = 0; return true; } p.x += Math.sign(d) * v; p.vx = Math.sign(d) * 1.2; p.facing = Math.sign(d); return false; };

    // 등장: 고기 굽기 → 의뢰서 → 대검 세 번 펼치기 → 철퍼덕 → 제목과 도장
    function introStep(b) {
      const m = G.wx, p = G.player, t = ++m.intro;
      b.rot = 0; b.sq = 0; b.y = GROUND; m.sw = null;
      if (t < 150) {
        b.x = 440; b.dir = -1; b.forcePose = 'grill';
        if (t < 100) walk(p, 150, 2.2); else { p.vx = 0; p.facing = 1; }
        if (t % 26 === 0) emit('sizzle');
      } else if (t < 300) {   // 게시판에 의뢰서를 쾅
        p.vx = 0; p.facing = 1;
        if (t < 180) walkBoss(b, 372, 3.4);
        else { b.forcePose = t < 196 ? 'swing' : 'normal'; b.dir = -1; }
        if (t === 188) { m.paper = { stars: 1, t: 0 }; emit('boom'); quake(12); dust(320, 200); }
        if (t >= 204 && t < 250 && t % 11 === 0 && m.paper.stars < 5) { m.paper.stars++; emit('scratch'); }
        if (t === 258) bubble('boss', '오 ㅋㅋㅋ 이거 잡으면 오만원이네?', 58);
      } else if (t < 480) {   // 고기를 던지고 철컥, 철컥, 철커덕
        b.dir = -1; b.x = 420; b.forcePose = t < 330 ? 'beckon' : 'windup';
        if (t === 312) { add({ k: 'meat', x: b.x, y: b.y - 56, vx: 6, vy: -7, burnt: false }); emit('swing', { heavy: true }); }
        const stage = t < 350 ? 1 : t < 390 ? 2 : t < 430 ? 3 : 3;
        if (t === 350 || t === 390 || t === 430) { emit('clank'); quake(8 + (t - 350) / 10); m.zoom = t === 350 ? 1.3 : t === 390 ? 1.16 : 1; }
        if (t === 331) m.zoom = 1.45;
        m.zx = 380; m.zy = 270;
        if (t >= 330) sword(-0.5 - Math.min(1, (t - 330) / 100) * 0.9, 6, -30, { len: stage, flash: t >= 432 && t < 452 });
        if (t === 432) { emit('cymbal'); m.white = 8; }
      } else if (t < 560) {   // 무게를 못 이기고 앞으로 철퍼덕
        const q = Math.min(1, (t - 480) / 22);
        b.x = lerp(420, 384, q); b.dir = -1; b.forcePose = q < 1 ? 'windup' : 'flop';
        sword(lerp(-1.4, 0.04, q), lerp(6, 40, q), lerp(-30, -6, q), { len: 3 });
        if (t === 502) { emit('slap'); emit('boom'); quake(20); dust(330); dust(270); dust(210); }
      } else if (t < 650) {
        b.x = 420; b.dir = -1; b.forcePose = t < 572 ? 'cheer' : 'normal';
        sword(-2.3, -6, -34, { len: 3 });
        if (t === 562) emit('pad');
        if (t === 576) bubble('boss', '야 ㅋㅋㅋ 잠깐만 가만히 있어 봐. 나 이거 처음 써 봐.', 72);
      } else {   // 제목
        b.x = 420; b.forcePose = 'windup'; b.dir = -1;
        sword(-2.4, -6, -34, { len: 3 });
        if (t === 652) { emit('swing', { heavy: true }); m.title = { t: 0 }; }
        if (t === 680) { emit('boom'); quake(14); }
        if (t === 700) { emit('pad'); }
        if (t === 738) { m.paper.stamp = true; emit('slap'); quake(16); }
      }
      if (t >= INTRO) finishIntro(b);
    }
    function finishIntro(b) {
      const m = G.wx;
      m.intro = INTRO; m.zoom = 1; m.title = null; m.paper = { stars: 5, t: 99, stamp: true }; m.bubble = null; m.objs = [];
      Object.assign(b, { x: 440, y: GROUND, forcePose: null, rot: 0, dir: -1 });
      G.player.x = 150; G.player.invuln = 60; m.rest = 40;
    }

    // 1페이즈 끝: 헉헉 → 빗방울 → 이상 기후 → 수첩 → 물약 → 네 번째 칼날 → 암전 → 번개
    function goStorm() {
      const m = G.wx;
      let from = 0;
      m.song = null;
      cine(640, (b, t) => {
        const p = G.player;
        m.sw = null; b.rot = 0; b.sq = 0;
        if (t === 1) { from = clamp(b.x, 160, 480); b.x = from; b.y = GROUND; m.hush = true; m.wound = false; m.zeros = 0; }
        if (t < 440) { p.facing = Math.sign(b.x - p.x) || 1; if (Math.abs(p.x - b.x) < 120) walk(p, clamp(b.x + (from < 320 ? 150 : -150), 20, 620), 2.4); else p.vx = 0; }
        b.dir = Math.sign(p.x - b.x) || -1;
        if (t < 180) {   // 대검을 지팡이처럼 짚고 헉헉
          b.forcePose = 'pant'; sword(1.5, 22, -40, { len: 3 });
          if (t % 34 === 10) emit('gasp');
          if (t === 80) { add({ k: 'drop', x: b.x + 4, y: -10, vy: 3 }); }
          if (t === 130) { m.weather = 'rain'; m.clouds = 0; emit('thunder'); }
          if (t > 130) m.clouds = Math.min(1, (t - 130) / 50);
        } else if (t < 270) {
          b.forcePose = 'pant'; sword(1.5, 22, -40, { len: 3 }); m.clouds = 1;
          if (t === 182) { m.banner = { t: 0 }; }
          if (t === 224) { emit('boom'); quake(14); }
        } else if (t < 360) {   // 수첩 마지막 장
          b.forcePose = 'note';
          if (t === 272) { m.banner = null; bubble('boss', '상위 사냥은… 어디 보자…', 40); emit('paper'); }
          if (t === 316) { m.note = true; emit('paper'); }
          if (t === 344) bubble('boss', '아 ㅋㅋㅋ 이렇게 하는 거였네!', 34);
        } else if (t < 440) {   // 수첩을 던지고 물약을 통째로
          b.forcePose = 'potion';
          if (t === 362) { m.note = false; add({ k: 'book', x: b.x, y: b.y - 50, vx: 7, vy: -6 }); emit('swing'); }
          if (t > 376 && t < 430) {
            if (t % 3 === 0) num(b.x + (rng() - 0.5) * 70, b.y - 30 - rng() * 60, '+' + (200 + Math.floor(rng() * 800)), '#7dffa0', 34);
            if (t % 12 === 0) emit('like');
          }
          if (t === 420) { b.p2 = true; b.hp = b.max; emit('cheer'); }
        } else if (t < 520) {   // 네 번째 칼날: 무기만 화면 절반
          b.forcePose = 'windup'; sword(-0.35, 4, -34, { len: 4, grow: clamp((t - 448) / 30, 0, 1) });
          if (t === 448) { emit('clank'); quake(16); banner2('잠금 해제'); }
          if (t === 476) { emit('cymbal'); m.white = 6; }
          if (t > 496) m.black = Math.min(1, (t - 496) / 10);
        } else if (t < 604) {   // 암전, 빗소리만
          m.black = 1;
          if (t === 524) bubble('boss', '이번엔 니가 때릴 차례 없어.', 66);
          if (t % 6 === 0) emit('drip');
          if (t === 598) { b.x = clamp(p.x + (p.x < 320 ? 96 : -96), 40, 600); b.dir = Math.sign(p.x - b.x) || 1; }
        } else {   // 번개 한 프레임, 이미 코앞
          b.forcePose = 'windup'; sword(-2.2, -4, -34, { len: 3 });
          if (t === 604) { m.black = 0; m.white = 14; emit('thunder'); quake(18); m.song = 'hunt2'; m.hush = false; }
          if (t === 618) shout('상위 개체 출현', 44, '#ff6b4a', { y: 100, life: 70 });
        }
      }, (b) => {
        b.p2 = true; b.hp = b.max; b.forcePose = null;
        m.clouds = 1; m.black = 0; m.song = 'hunt2'; m.weather = 'rain'; m.wi = 0; m.wj = 1; m.banner = null; m.note = false;
        G.player.invuln = 20;
        startMove('chain', { dir: toPlayer(b), opener: true });
      });
    }
    function banner2(text) { shout(text, 26, '#fff27a', { y: 90, life: 36 }); }

    // ---------- 매 프레임 ----------
    function tick(input) {
      const m = G.wx, b = boss();
      if (!m) return;
      if (!b) { m.objs = []; m.held = null; G.player.hidden = false; return; }
      b.forceHide = m.sandHide || m.gone;
      m.t++;
      timers();
      if (m.intro < INTRO || m.cine) return;
      m.sw = null;
      // 붙잡힌 라그: 정해진 시간이 지나면 반드시 풀립니다.
      if (m.held) {
        const h = m.held;
        h.t++;
        if (h.update(G.player, h, input) === false || h.t >= h.life) { if (m.held === h) release(); }
        else { G.player.vx = 0; G.player.vy = 0; }
        if (G.state !== 'play') return;
      }
      for (const o of m.objs.slice()) { o.t++; if (objStep(o) === false) o.dead = true; if (G.state !== 'play' || m.cine) return; }
      m.objs = m.objs.filter((o) => !o.dead);
      if (!b.p2 && b.hp <= 1) { goStorm(); return; }
      if (b.p2 && m.move && m.move !== 'final' && b.hp <= Math.ceil(b.max * FINAL_AT) && !m.held) { done(0); startMove('final'); return; }
      if (m.move) { m.st--; moves[m.move].step(b, input); }
      else {   // 다음 기술을 고르는 동안: 자리를 옮김
        b.y = Math.min(GROUND, b.y + 9); b.rot = 0; b.sq = 0;
        if (b.p2) m.rest = Math.min(m.rest, 8);   // 2페이즈는 쉬지 않습니다.
        const spot = G.player.x < W / 2 ? 480 : 160;
        walkBoss(b, spot, b.p2 ? 5 : 2.8);
        if (--m.rest <= 0) startMove(nextMove(b));
      }
    }
    // 무대 위의 물건: 그림만 있는 것(던진 고기·수첩·빗방울)과 스스로 움직이는 것
    function objStep(o) {
      if (o.k === 'meat' || o.k === 'book' || o.k === 'shard') { o.vy += o.g || 0.36; o.x += o.vx; o.y += o.vy; return o.y < 420 && o.x > -60 && o.x < W + 60; }
      if (o.k === 'drop') { o.y += o.vy; o.vy += 0.3; if (o.y >= GROUND - 70) { emit('drip'); ring(o.x, o.y, 12, '#bfe3ff'); return false; } return true; }
      if (o.k === 'dnum') {   // 땅에 처박혔다가 튕겨 올라오는 숫자
        o.vy += 0.9; o.y += o.vy;
        if (o.y >= GROUND - 2) { o.y = GROUND - 2; if (o.vy > 5) emit('thud'); o.vy = -o.vy * 0.46; }
        return o.t < 66;
      }
      return o.update ? o.update(o) !== false : true;
    }
    function timers() {
      const m = G.wx;
      if (m.bubble && --m.bubble.t <= 0) m.bubble = null;
      for (const s of m.shouts) s.t++;
      m.shouts = m.shouts.filter((s) => s.t < s.life);
      if (m.stack) for (const s of m.stack) s.t++;
      if (m.white > 0) m.white--;
      if (m.bw > 0) m.bw--;
      if (m.confuse > 0) m.confuse--;
      if (m.crack && --m.crack.t <= 0) m.crack = null;
      if (m.title) m.title.t++;
      if (m.paper) m.paper.t++;
      if (m.banner) m.banner.t++;
      if (m.request) m.request.t++;
      const h = m.helmet;
      if (h && h.roll) { h.vy += 0.5; h.y += h.vy; if (h.y > GROUND - 2) { h.y = GROUND - 2; if (h.vy > 2) emit('clang'); h.vy = -h.vy * 0.45; } h.x += h.roll * 1.7; h.rot += h.roll * 0.13; }
      else if (h && h.y > GROUND - 130) { h.y += h.vy; h.rot += 0.004; }
    }
    function update(b) {
      if (!G.wx) init(b);
      if (b.flash > 0) b.flash--;
      if (b.hurt > 0) b.hurt--;
      if (b.state === 'down') { b.t--; return; }
      b.stun = 0; b.poise = 0;
    }
    // 0보다 크면 그만큼 체력을 깎음, 0은 규칙이 대신 처리
    function takeHit(b, dmg) {
      if (!G.wx) init(b);
      const m = G.wx;
      if (m.done) return dmg;
      if (m.intro < INTRO || m.cine) return 0;
      if (m.sandHide && G.hitSrc !== 'ghost') return 0;
      const move = m.move && moves[m.move];
      if (move && move.hit && G.hitSrc !== 'ghost') { dmg = move.hit(b, dmg); if (dmg <= 0) return 0; }
      if (b.p2) dmg /= 3;
      dmg = Math.ceil(dmg);
      const floor = !b.p2 ? 1 : m.move === 'final' ? Math.max(1, Math.ceil(b.max * 0.02)) : Math.ceil(b.max * FINAL_AT);
      const out = Math.max(0, Math.min(dmg, b.hp - floor));
      if (m.total) { m.total.sum += Math.max(1, out) * 137; m.total.pop = 8; }   // 화면에 보이는 합계(부위 파괴 뒤)
      return out;
    }
    function locked() {
      const m = G.wx;
      return !!m && !!boss() && (m.intro < INTRO || !!m.cine);
    }
    function lockedStep() {
      const m = G.wx, b = boss();
      for (const e of G.fx) e.t--;
      G.fx = G.fx.filter((e) => e.t > 0);
      G.shots = []; G.zones = []; G.waves = [];
      updatePlayer(NO_INPUT);
      m.t++;
      timers();
      for (const o of m.objs.slice()) { o.t++; if (objStep(o) === false) o.dead = true; }
      m.objs = m.objs.filter((o) => !o.dead);
      if (m.intro < INTRO) { introStep(b); b.forceHide = false; return; }
      const c = m.cine;
      c.t++;
      c.step(b, c.t);
      b.forceHide = m.gone;
      if (c.t >= c.len && m.cine === c) { m.cine = null; if (c.end) c.end(b); }
    }
    // 섬광을 마주 본 라그는 잠깐 좌우가 뒤집힙니다.
    function filter(input) {
      const m = G.wx;
      if (!m || !(m.confuse > 0)) return input;
      const out = Object.assign({}, input, { left: input.right, right: input.left });
      if (input.taps) { out.taps = new Set(input.taps); const l = input.taps.has('left'), r = input.taps.has('right'); out.taps.delete('left'); out.taps.delete('right'); if (l) out.taps.add('right'); if (r) out.taps.add('left'); }
      return out;
    }

    // 테스트창: 원하는 곳부터
    function jump(i) {
      const b = boss();
      if (!b) return;
      if (!G.wx) init(b);
      const m = G.wx, id = ACTS[i].id;
      release();
      finishIntro(b);
      Object.assign(m, fresh(), { cine: null, objs: [], move: null, title: null, banner: null, note: false, broken: {}, paper: { stars: 5, t: 99, stamp: true } });
      G.player.hidden = false; b.forceHide = false;
      G.layout = { width: W, plats: [], pads: [] };
      const live = i >= FIRST.length;
      b.p2 = live; m.clouds = live ? 1 : 0; m.song = live ? 'hunt2' : null;
      m.first = live ? FIRST.length : i + 1; m.last = id;
      m.weather = null; m.wj = 0; m.wi = 0;
      if (live && id !== 'final') {
        const at = PLAN.findIndex(([, l]) => l.includes(id));
        m.wi = at; m.weather = PLAN[at][0]; m.wj = PLAN[at][1].indexOf(id) + 1;
        if (m.wj >= PLAN[at][1].length) { m.wj = 0; m.wi = at + 1; }
      } else if (id === 'final') m.weather = 'rain';
      b.hp = id === 'final' ? Math.ceil(b.max * FINAL_AT) : b.max;
      G.player.x = 180; G.player.facing = 1; G.player.invuln = 60;
      startMove(id);
    }

    const ctx = {
      api, G, rng, W, GROUND, FINAL_AT, lerp, clamp, emit, hurtPlayer, damageFoe, boss, fx, num, shout, bubble, quake, stop, body, overlap, box, front, bossBox, burst, ring, dust, add, find,
      swingBox, struck, danger, smack, hold, release, crush, go, k, done, startMove, cine, walk, walkBoss, sword, toPlayer,
    };
    const moves = {};
    Object.assign(moves, partA()(ctx, moves));
    Object.assign(moves, partB()(ctx, moves));

    return { update, takeHit, tick, locked, lockedStep, jump, filter };
  }

  create.ACTS = ACTS;
  Object.assign(create, { W, INTRO, FINAL_AT, PLAN });
  if (typeof module !== 'undefined') module.exports = create;
  else root.WILDS = create;
})(this);
