// 생방송 개입: 주소에 ?live=방번호 가 있을 때만 켜집니다. 없으면 게임은 그대로입니다.
(function () {
  'use strict';
  const room = new URLSearchParams(location.search).get('live');
  if (!room || !/^[0-9a-f]{24}$/.test(room)) return;
  const G = window.RAG, D = window.DATA, L = window.LIVE;
  const directors = new Set();

  const banner = (text, color) => G.fx.push({ type: 'banner', text, t: 100, life: 100, color });
  const note = (text, color, t) => G.fx.push({ type: 'num', x: G.player.x, y: G.player.y - 62, text, t, color });
  const clean = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

  const rand = (a) => a[Math.floor(Math.random() * a.length)];
  const clampX = (x) => Math.max(30, Math.min(G.layout.width - 30, x));
  const boss = () => G.foes.find((f) => f.boss && f.hp > 0);
  // 조종판에서 일으킨 일은 위쪽 후원창으로 알립니다. 창이 떠 있는 동안 같은 것을 또 누르면 글 뒤에 x2, x3이 붙습니다.
  let sender = {}, running = '';                           // 마지막으로 누른 사람의 이름·금액, 지금 실행 중인 명령
  function donation(msg, key, good) {
    const amount = [1000, 10000, 100000].includes(sender.amount) ? sender.amount : 1000, name = clean(sender.name, 12) || '익명';
    key = [key, name, amount].join('|');
    const old = G.fx.find((e) => e.type === 'donation' && e.key === key);
    if (old) { old.count++; old.msg = msg; old.t = Math.round(old.life * 0.85); return; }
    G.fx = G.fx.filter((e) => e.type !== 'donation' || !e.key);   // 다른 일이면 먼저 뜬 창과 바꿔 겹치지 않게
    G.fx.push({ type: 'donation', key, count: 1, name, amount, msg, label: '', good, t: 210, life: 210 });
  }
  const shout = (text, color) => donation(text, running || text, color !== '#ff8b9f');

  // 화면 장난은 게임 화면(#frame)의 모양만 잠깐 바꿉니다. 게임 규칙에는 손대지 않습니다.
  const frame = document.getElementById('frame');
  let fxTimer = 0, cover = null;
  function clearScreen() {
    clearTimeout(fxTimer);
    frame.style.transition = frame.style.transform = frame.style.filter = '';
    if (cover) { cover.remove(); cover = null; }
  }
  function screen(ms, transform, filter) {
    clearScreen();
    frame.style.transition = 'transform .4s, filter .4s';
    frame.style.transform = transform || ''; frame.style.filter = filter || '';
    fxTimer = setTimeout(clearScreen, ms);
  }
  function spawn(n) {
    if (boss()) return '보스전에는 추랑이를 넣지 않아요';
    const pool = D.CHAPTERS[G.chapter].pool.slice(0, 6);
    if (!pool.length) return '여기에는 추랑이를 넣지 않아요';
    for (let i = 0; i < n; i++) G.debug.spawnFoe(rand(pool), clampX(G.player.x + (i % 2 ? 1 : -1) * (110 + i * 35)), D.GROUND);
    G.clearTimer = 0;
  }
  function debuff(key, frames, text) { G.player[key] = frames; shout(text, '#ff8b9f'); }
  function buff(key, frames, text) { G.player[key] = frames; shout(text, '#8be8a8'); }
  function roomMod(id) {
    const m = G.roomMods.find((x) => x.id === id);
    G.debug.applyRoomMod(m);
    G.fx = G.fx.filter((e) => !(e.type === 'banner' && e.text.startsWith('방송 사고: ') && e.t === e.life));   // 자막 대신 후원창
    shout('방송 사고: ' + m.name + '!');
  }

  // ---------- 보스 기술 ----------
  // 게임의 보스 공격 모양을 따라, 보스 없이도 쏩니다. 게임이 멈추면 기다리고, 방이 바뀌면 남은 공격은 버립니다.
  const casts = [];
  const at = (frames, fn) => casts.push({ t: frames, fn, chapter: G.chapter, room: G.room });
  setInterval(() => {
    if (!casts.length || G.paused) return;
    if (G.state === 'talk' || G.state === 'scene' || G.hitstop > 0) return;
    for (let i = casts.length - 1; i >= 0; i--) {
      const c = casts[i];
      if (G.state !== 'play' || c.chapter !== G.chapter || c.room !== G.room) { casts.splice(i, 1); continue; }
      if ((c.t -= 6) <= 0) { casts.splice(i, 1); c.fn(); }
    }
  }, 100);
  const W = () => G.layout.width;
  // 쏘는 자리: 보스가 있으면 보스, 없으면 라그 건너편 공중.
  const origin = () => { const b = boss(); if (b) return { x: b.x, y: b.y - 40 }; return { x: clampX(G.player.x + (G.player.x < W() / 2 ? 240 : -240)), y: D.GROUND - 120 }; };
  const shot = (x, y, vx, vy, o) => G.debug.shoot(x, y, vx, vy, Object.assign({ dmg: 10 }, o));
  const aimed = (o, speed, off, opts) => { const a = Math.atan2(G.player.y - 20 - o.y, G.player.x - o.x) + off; shot(o.x, o.y, Math.cos(a) * speed, Math.sin(a) * speed, opts); };
  const zone = (x, w, h, t, dmg, more) => G.zones.push(Object.assign({ x: clampX(x), y: D.GROUND, w, h, t, t0: t, dmg }, more));
  const shock = (x, dir) => G.waves.push({ x, dir, speed: 3.6, dmg: 12, friendly: false, w: 14, h: 18, life: 110, hit: new Set() });
  const flash = (o) => G.fx.push({ type: 'ring', x: o.x, y: o.y, r: 44, t: 16, color: '#ff8b9f' });
  const SKILLS = {
    stamp: ['신고 도장!', () => { for (let i = 0; i < 3; i++) at(i * 34, () => zone(G.player.x, 64, 150, 42, 11, { silence: true })); }],
    gavel: ['정숙!', () => { for (let i = 0; i < 2; i++) at(i * 52, () => zone(G.player.x, 130, 180, 46, 20)); }],
    ratio: ['장문 악플!', () => { const o = origin(); flash(o); aimed(o, 1.5, 0, { dmg: 22, r: 20, text: '이 방송 아직도 하냐', big: true, life: 520 }); }],
    barrage: ['연속 조준탄!', () => { const o = origin(); flash(o); for (let i = 0; i < 4; i++) at(30 + i * 16, () => { for (const off of [-0.18, 0, 0.18]) aimed(o, 3.7, off, { dmg: 11 }); }); }],
    ring: ['알림 고리!', () => { const o = origin(); flash(o); for (let k = 0; k < 2; k++) at(30 + k * 32, () => { const gap = Math.floor(Math.random() * 14); for (let i = 0; i < 14; i++) { if (i === gap || i === (gap + 1) % 14) continue; const a = (i / 14) * Math.PI * 2; shot(o.x, o.y, Math.cos(a) * 2.6, Math.sin(a) * 2.6, { dmg: 11 }); } }); }],
    spiral: ['소용돌이!', () => { const o = origin(); flash(o); for (let i = 0; i < 26; i++) at(30 + i * 6, () => { for (const arm of [0, Math.PI]) shot(o.x, o.y, Math.cos(i * 0.42 + arm) * 2.2, Math.sin(i * 0.42 + arm) * 2.2); }); }],
    cross: ['교차 사격!', () => { for (let k = 0; k < 3; k++) at(30 + k * 30, () => { const low = k % 2 === 0; shot(8, D.GROUND - (low ? 10 : 64), 3, 0, { dmg: 12, r: 8, text: low ? '쿵' : '삑' }); shot(W() - 8, D.GROUND - (low ? 64 : 10), -3, 0, { dmg: 12, r: 8, text: low ? '삑' : '쿵' }); }); }],
    speaker: ['스피커 폭발!', () => { const x = G.player.x; [0, 100, -100].forEach((off, i) => zone(x + off, 84, 150, 40 + i * 16, 16)); }],
    cut: ['싹둑 편집!', () => { const gap = Math.max(120, Math.min(W() - 120, G.player.x)); for (let k = 0; k * 70 < W() / 2; k++) for (const x of [35 + k * 70, W() - 35 - k * 70]) if (Math.abs(x - gap) >= 66) zone(x, 66, 160, 54 + k * 4, 16); note('✂', '#ffe45c', 60); }],
    parcel: ['택배 왔어요!', () => { const o = origin(); flash(o); for (let k = 0; k < 2; k++) at(30 + k * 30, () => { const T = 58; for (const off of [-60, 40]) shot(o.x, o.y, (clampX(G.player.x + off) - o.x) / T, (D.GROUND - 6 - o.y - 0.5 * 0.18 * T * (T + 1)) / T, { dmg: 13, grav: 0.18, bomb: true, text: '택배 도착', r: 11 }); }); }],
    quake: ['충격파! 점프!', () => { for (let k = 0; k < 2; k++) at(30 + k * 36, () => { shock(10, 1); shock(W() - 10, -1); G.quake = Math.max(G.quake, 8); }); }],
    cheese: ['치즈 폭탄!', () => { if (boss()) { for (let i = 0; i < 8; i++) at(i * 8, () => zone(50 + Math.random() * (W() - 100), 54, 150, 48, 20)); return; } for (let i = 0; i < 8; i++) at(i * 8, () => zone(i % 3 ? 50 + Math.random() * (W() - 100) : G.player.x, 54, 150, 48, 20, { cheese: true })); G.clearTimer = 0; }],
    flood: ['물바다!', () => { G.fx.push({ type: 'bottle', t: 380, life: 380 }); at(140, () => { G.wet = 780; G.quake = Math.max(G.quake, 14); banner('병이 터졌다! 바닥이 미끄럽다!', '#8fd8ff'); }); }],
  };

  // 선택 방해: 고르는 화면에 추랑이가 떨어져 잠시 클릭과 키를 막습니다. 아직 고를 때가 아니면 기다립니다.
  const PICKING = ['pick', 'reward', 'vote'];
  let armed = false, blocker = null;
  function swallow(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.code)) return;   // 새로고침 같은 브라우저 단축키는 둡니다
    e.preventDefault(); e.stopImmediatePropagation();
  }
  function unblock() {
    if (!blocker) return;
    window.removeEventListener('keydown', swallow, true);
    blocker.remove(); blocker = null;
  }
  function drop() {
    armed = false;
    blocker = document.createElement('div');
    blocker.style.cssText = 'position:absolute;inset:0;z-index:10;overflow:hidden;cursor:not-allowed;pointer-events:auto';
    const who = document.createElement('div');
    who.style.cssText = 'position:absolute;left:50%;top:0;transform:translate(-50%,-110%);transition:transform .45s cubic-bezier(.3,1.6,.5,1),top .45s cubic-bezier(.5,0,.8,.6);display:flex;flex-direction:column;align-items:center;gap:1cqw';
    const bubble = document.createElement('div');
    bubble.textContent = '응 미안한데 넌 못골라 ㅋ';
    bubble.style.cssText = 'background:#fff;color:#2a1030;border:3px solid #ff9db5;border-radius:1em;padding:.5em 1em;font-weight:bold;font-size:3.4cqw;white-space:nowrap';
    const img = document.createElement('img');
    img.src = 'assets/foes/churang-normal.png'; img.alt = '추랑이';
    img.style.cssText = 'width:30cqw;image-rendering:pixelated';
    who.append(bubble, img); blocker.appendChild(who); frame.appendChild(blocker);
    window.addEventListener('keydown', swallow, true);
    void who.offsetHeight;
    who.style.top = '55%'; who.style.transform = 'translate(-50%,-50%)';
    // 말풍선을 읽을 시간을 준 뒤, 고르지 못한 채 다음으로 넘어갑니다.
    const mine = blocker;
    const go = () => {
      if (blocker !== mine) return;
      if (G.paused) { setTimeout(go, 300); return; }
      const was = G.state;
      unblock();
      G.skipChoice();
      shout(was === 'pick' ? '해머는 아무거나!' : '선택은 없었던 일로!', '#ff9db5');
    };
    setTimeout(go, 2600);
  }
  setInterval(() => {
    if (armed && !blocker && !G.paused && PICKING.includes(G.state)) drop();
    if (blocker && (G.paused || !PICKING.includes(G.state))) unblock();   // 멈추면 막을 걷어 재개를 가리지 않습니다
  }, 100);

  // ---------- 내 추랑이 ----------
  // 조종판의 키로 움직이는 적 추랑이. 보통 추랑이보다 생명이 조금 많습니다.
  let keys = {}, keysAt = 0;
  const mine = () => G.foes.find((f) => f.drive === drive && f.hp > 0);   // 2~6장 졸개도 drive를 쓴다
  function pad(m) { keys = { left: !!m.left, right: !!m.right, jump: !!m.jump || keys.jump, hit: !!m.hit || keys.hit, shot: !!m.shot || keys.shot, dash: !!m.dash || keys.dash }; keysAt = Date.now(); }
  function drive(f) {
    if (Date.now() - keysAt > 1200) keys = {};   // 소식이 끊기면 멈춥니다
    const p = G.player, move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    if (move) f.dir = move;
    if (f.dashCd > 0) f.dashCd--;
    if (keys.dash && !f.dashCd) {                          // 대시: 길이·빠르기·쉬는 시간이 라그와 같습니다
      f.dashT = 11; f.dashCd = 38;
      G.fx.push({ type: 'dust', x: f.x, y: f.y, t: 14, life: 14, big: true });
    }
    f.vx = move * 3;
    if (f.onGround) f.airJump = 0;
    if (keys.jump && (f.onGround || !f.airJump)) {         // 땅에서 한 번, 공중에서 한 번 더
      if (f.onGround) f.vy = -9.5; else { f.vy = -8.5; f.airJump = 1; }
      f.onGround = false; f.dashT = 0;
    }
    if (f.dashT > 0) { f.dashT--; f.vx = f.dir * 8.4; f.vy = 0; }
    if (f.swing > 0) f.swing--;
    if (f.reload > 0) f.reload--;
    if (keys.hit && !f.swing) {
      f.swing = 24;
      G.fx.push({ type: 'ring', x: f.x + f.dir * 30, y: f.y - 18, r: 30, t: 12, color: '#ffab76' });
    }
    if (f.swing === 16 && (p.x - f.x) * f.dir > -12 && Math.abs(p.x - f.x) < 58 && Math.abs(p.y - f.y) < 46) G.debug.hurtPlayer(13, f.x);
    if (keys.shot && !f.reload) {
      f.reload = 40;
      const a = Math.atan2(p.y - 20 - (f.y - 20), p.x - f.x);
      G.debug.shoot(f.x, f.y - 20, Math.cos(a) * 3, Math.sin(a) * 3, { dmg: 10, text: f.words || '자니?' });
    }
    keys.jump = keys.hit = keys.shot = keys.dash = false;   // 한 번 누른 것은 한 번만
    f.state = f.swing > 14 ? 'tell' : 'move';
  }

  const ACTIONS = {
    me_spawn(c) {
      if (mine()) return '이미 나와 있어요';
      const f = G.debug.spawnFoe('guard', clampX(G.player.x + (G.player.x < G.layout.width / 2 ? 180 : -180)), D.GROUND);
      f.hp = f.max = Math.round(f.max * 1.35); f.scale = 1.15; f.state = 'move'; f.t = 0; f.drive = drive; f.tag = clean(c.name, 10) || '수상한 추랑이';
      keys = {}; G.clearTimer = 0;
      shout('수상한 추랑이 등장!', '#ffcf6b');
    },
    me_leave() {
      const f = mine();
      if (!f) return '나와 있는 추랑이가 없어요';
      G.foes.splice(G.foes.indexOf(f), 1);
      G.fx.push({ type: 'dust', x: f.x, y: f.y, t: 18, life: 18, big: true });
    },
    dance() { if (!window.LIVESHOW.dance(shout)) return '이미 춤추는 중이에요'; },
    block() {
      if (armed || blocker) return '이미 방해 중이에요';
      armed = true;
    },
    foes() { const no = spawn(3); if (no) return no; shout('추랑이 난입!', '#ff8b9f'); },
    swarm() { const no = spawn(8); if (no) return no; shout('추랑이 대행진!!', '#ff8b9f'); },
    elite() { const no = spawn(1); if (no) return no; G.debug.makeElite(G.foes[G.foes.length - 1]); shout('엘리트 등장!', '#ffcf6b'); },
    gold() { const g = G.debug.spawnFoe('gold', clampX(G.player.x + 160), D.GROUND); g.life = 480; G.clearTimer = 0; shout('황금 추랑이!', '#ffe45c'); },
    rain() { for (let i = 0; i < 9; i++) G.debug.shoot(clampX(G.player.x + (i - 4) * 60), 10 - (i % 3) * 30, 0, 1.6, { dmg: 7, grav: 0.02, text: '악플', r: 9 }); shout('악플 소나기!', '#ff8b9f'); },
    cross() { for (const s of [-1, 1]) for (const dy of [14, 40]) G.debug.shoot(clampX(G.player.x + s * 280), D.GROUND - dy, -s * 2.4, 0, { dmg: 8 }); shout('양옆에서 말풍선!', '#ff8b9f'); },
    bossheal() { const b = boss(); if (!b) return '지금은 보스가 없어요'; b.hp = Math.min(b.max, b.hp + Math.round(b.max * 0.1)); shout('보스 체력 회복!', '#ff8b9f'); },
    flip() { debuff('dFlip', 300, '조작이 반대로!'); },
    slow() { debuff('dSlow', 360, '몸이 무거워!'); },
    weak() { debuff('dWeak', 480, '힘이 빠진다!'); },
    fragile() { debuff('dFragile', 480, '유리 몸!'); },
    silence() { debuff('dSilence', 360, '스킬 봉인!'); },
    slip() { G.wet = 780; shout('바닥이 미끄럽다!', '#8fd8ff'); },
    hurt() { const p = G.player; p.hp = Math.max(1, p.hp - 15); G.fx.push({ type: 'num', x: p.x, y: p.y - 44, text: '-15', t: 40, color: '#ff7b7b' }); shout('꿀밤!', '#ff8b9f'); },
    unhype() { G.tension = 0; G.hype = 0; shout('분위기 싸늘…', '#9fb4ff'); },
    lag() { G.hitstop = Math.max(G.hitstop, 90); shout('렉…?', '#b8f0ff'); },
    mirror() { screen(7000, 'scaleX(-1)'); },
    upside() { screen(5000, 'rotate(180deg)'); },
    blur() { screen(5000, '', 'blur(3px)'); },
    gray() { screen(8000, '', 'grayscale(1) contrast(1.3)'); },
    tiny() { screen(7000, 'scale(.45)'); },
    spin() { screen(1600, 'rotate(360deg)'); frame.style.transition = 'transform 1.5s'; },
    cover() {
      clearScreen();
      cover = document.createElement('div');
      cover.style.cssText = 'position:absolute;left:18%;top:14%;width:64%;height:66%;z-index:5;display:flex;align-items:center;justify-content:center;background:#ff9db5;border:6px solid #fff;border-radius:16px;color:#3a1030;font-weight:bold;font-size:4cqw;pointer-events:none';
      cover.textContent = '광고 보고 가세요~';
      frame.appendChild(cover);
      fxTimer = setTimeout(clearScreen, 4000);
    },
    shake() { G.quake = 90; shout('지진이다!', '#ffcf6b'); },
    water() {
      const p = G.player;
      p.hp = Math.min(p.max, p.hp + 25);
      G.fx.push({ type: 'ring', x: p.x, y: p.y - 20, r: 40, t: 30, color: '#8fd8ff' });
      shout('물병 선물! 생명 +25', '#8fd8ff');
    },
    fullheal() { G.player.hp = G.player.max; shout('완전 회복!', '#8be8a8'); },
    shield() { buff('invuln', 300, '무적 5초!'); },
    power() { buff('bPower', 480, '공격력 증가!'); },
    haste() { buff('bHaste', 480, '빨라진다!'); },
    cool() { G.player.skillCd = {}; shout('스킬 재충전!', '#8be8a8'); },
    tension() { G.debug.addTension(30); shout('텐션 선물!', '#ffe45c'); },
    hype() { if (G.hype > 0) return '이미 하이라이트 중이에요'; G.debug.addTension(999); shout('하이라이트!', '#ffe45c'); },
    relic() {
      const left = Object.keys(D.RELICS).filter((id) => !G.player.relics.includes(id));
      if (!left.length) return '줄 유물이 없어요';
      const id = rand(left);
      G.player.relics.push(id); G.debug.gainRelic(id);   // 보상 화면과 같은 순서
      shout('유물 선물: ' + D.RELICS[id].name, '#ffe7a1');
    },
    stun() { for (const f of G.foes) if (f.hp > 0) f.stun = Math.max(f.stun, f.boss ? 90 : 180); shout('전원 정지!', '#b8f0ff'); },
    sweep() {
      const list = G.foes.filter((f) => !f.boss && f.hp > 0);
      if (!list.length) return '치울 추랑이가 없어요';
      for (const f of list) G.debug.damageFoe(f, 99999, 1, 6);
      shout('추랑이 싹쓸이!', '#ffe45c');
    },
    bosshit() { const b = boss(); if (!b) return '지금은 보스가 없어요'; b.hp = Math.max(1, b.hp - Math.round(b.max * 0.1)); shout('하늘에서 일격!', '#ffe45c'); },
    gift() { const d = rand(G.donations); d.apply(); shout(d.text); G.events.push({ type: 'donate' }); },
    mod_blackout() { roomMod('blackout'); },
    mod_donor() { roomMod('donor'); },
    mod_goldrush() { roomMod('goldrush'); G.clearTimer = 0; },
    mod_lag() { roomMod('lag'); },
    mod_cheer() { roomMod('cheer'); },
    mod_trolls() { roomMod('trolls'); },
    mod_off() { G.roomMod = null; clearScreen(); shout('사고 수습 완료', '#8be8a8'); },
    viewersup() { G.viewers = Math.min(99999, G.viewers + 100); G.peakViewers = Math.max(G.peakViewers, G.viewers); shout('시청자 유입!', '#ffd36b'); },
    viewersdown() { G.viewers = Math.max(1, Math.round(G.viewers / 2)); shout('시청자 이탈…', '#9fb4ff'); },
    cine() { G.fx.push({ type: 'cine', t: 150, life: 150 }); G.events.push({ type: 'donate' }); },
    party() {
      for (let i = 0; i < 6; i++) G.fx.push({ type: 'burst', x: clampX(G.player.x + (i - 2.5) * 80), y: 90 + (i % 3) * 45, r: 70, t: 30, life: 30, color: ['#ffe45c', '#ff9de6', '#9ff3ff'][i % 3], spokes: 16 });
    },
    donate(c) {
      const msg = clean(c.text, 28) || '힘내라!';
      donation(msg, 'donate ' + msg, true);
      G.events.push({ type: 'donate' });
    },
    say(c) {
      const text = clean(c.text, 24);
      if (!text) return '할 말을 적어 주세요';
      note('추랑이: ' + text, '#ffd9e6', 150);
    },
    banner(c) {
      const text = clean(c.text, 22);
      if (!text) return '자막을 적어 주세요';
      banner(text, '#ffe7a1');
    },
    chat(c) {
      const text = clean(c.text, 20);
      if (!text) return '채팅을 적어 주세요';
      G.liveChat(clean(c.name, 10) || '익명', text);
    },
  };

  for (const [id, [text, fire]] of Object.entries(SKILLS)) ACTIONS['sk_' + id] = () => { fire(); shout(text, '#ff8b9f'); };

  // 싸우지 않는 미니게임 방에서는 화면 장난과 말만 받습니다. 적이나 공격이 들어오면 놀이가 끝나지 않습니다.
  const MINI = new Set(['block', 'mirror', 'upside', 'blur', 'gray', 'tiny', 'spin', 'cover', 'shake', 'water', 'fullheal', 'viewersup', 'viewersdown', 'cine', 'party', 'donate', 'say', 'banner', 'chat']);
  function run(c) {
    if (!Object.prototype.hasOwnProperty.call(ACTIONS, c.cmd)) return '모르는 명령';
    if (c.cmd !== 'block' && (G.state !== 'play' || G.paused)) return '지금은 안 돼요 (메뉴·대화·일시정지 중)';
    if (G.job?.kind === 'tale' && !MINI.has(c.cmd)) return '미니게임 중에는 안 돼요';
    sender = c; running = c.cmd;
    try { return ACTIONS[c.cmd](c) || ''; } finally { running = ''; }
  }

  const status = () => ({
    type: 'status', state: G.state, paused: G.paused,
    chapter: G.chapter + 1, room: G.room + 1, hidden: !!D.CHAPTERS[G.chapter]?.hidden, mini: G.job?.kind === 'tale',
    hp: G.player ? Math.ceil(G.player.hp) : 0, max: G.player ? G.player.max : 0,
    boss: (G.foes.find((f) => f.boss && f.hp > 0) || {}).kind || '',
    me: mine() ? Math.ceil(mine().hp) + '/' + mine().max : '',
  });

  function serve(peer, conn) {
    conn.on('data', async (m) => {
      if (!m || typeof m !== 'object') return;
      if (m.type === 'hello') {
        if (typeof m.key === 'string' && await L.roomOf(m.key) === room) { directors.add(conn); conn.send(status()); window.LIVESHOW.cast(peer, conn); }
        else conn.close();
        return;
      }
      if (!directors.has(conn)) return;
      if (m.type === 'mouse') { window.LIVESHOW.mouse(m); return; }
      if (m.type === 'pad') { const f = mine(); if (f) { pad(m); if (typeof m.text === 'string') f.words = clean(m.text, 16); } return; }
      if (m.type !== 'cmd') return;
      const why = run(m);
      conn.send({ type: 'result', cmd: m.cmd, ok: !why, why: why || '' });
    });
    conn.on('close', () => directors.delete(conn));
    conn.on('error', () => directors.delete(conn));
  }

  function open() {
    const peer = new window.Peer(L.PREFIX + room);
    peer.on('connection', (c) => serve(peer, c));
    peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => { if (!peer.destroyed) peer.reconnect(); }, 3000); });
    // 방 번호가 아직 잡혀 있으면(새로고침 직후, 게임 창 두 개) 잠시 뒤 다시 엽니다.
    peer.on('error', (e) => { console.warn('live:', e.type); if (peer.destroyed || e.type === 'unavailable-id') { peer.destroy(); setTimeout(open, 5000); } });
  }

  setInterval(() => { if (G.state !== 'play') clearScreen(); }, 300);
  setInterval(() => { for (const c of directors) if (c.open) c.send(status()); }, 1000);
  const start = () => L.load().then(open).catch((e) => { console.warn('live:', e.message); setTimeout(start, 10000); });
  start();
})();
