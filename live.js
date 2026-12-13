// 생방송 개입: 주소에 ?live=방번호 가 있을 때만 켜집니다. 없으면 게임은 그대로입니다.
(function () {
  'use strict';
  const room = new URLSearchParams(location.search).get('live');
  if (!room || !/^[0-9a-f]{24}$/.test(room)) return;
  const G = window.RAG, D = window.DATA, L = window.LIVE;
  const COOL = Object.fromEntries(L.GROUPS.flatMap(([, list]) => list.map(([cmd, , sec]) => [cmd, sec])));
  const ready = {};
  const directors = new Set();

  const banner = (text, color) => G.fx.push({ type: 'banner', text, t: 100, life: 100, color });
  const note = (text, color, t) => G.fx.push({ type: 'num', x: G.player.x, y: G.player.y - 62, text, t, color });
  const clean = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

  const rand = (a) => a[Math.floor(Math.random() * a.length)];
  const clampX = (x) => Math.max(30, Math.min(G.layout.width - 30, x));
  const boss = () => G.foes.find((f) => f.boss && f.hp > 0);
  const shout = (text, color) => banner('이벤트 발생! ' + text, color || '#c9b8ff');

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
    for (let i = 0; i < n; i++) G.debug.spawnFoe(rand(pool), clampX(G.player.x + (i % 2 ? 1 : -1) * (110 + i * 35)), D.GROUND);
    G.clearTimer = 0;
  }
  function debuff(key, frames, text) { G.player[key] = frames; shout(text, '#ff8b9f'); }
  function buff(key, frames, text) { G.player[key] = frames; shout(text, '#8be8a8'); }
  function roomMod(id) {
    const m = G.roomMods.find((x) => x.id === id);
    G.debug.applyRoomMod(m);
  }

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

  const ACTIONS = {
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
    gift() { const d = rand(G.donations); d.apply(); G.fx.push({ type: 'banner', text: d.text, t: 80, life: 80, color: '#ffd36b' }); G.events.push({ type: 'donate' }); },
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
      const amount = [1000, 10000, 100000].includes(c.amount) ? c.amount : 1000;
      G.fx.push({ type: 'donation', name: clean(c.name, 12) || '익명', amount, msg: clean(c.text, 28) || '힘내라!', label: '', good: true, t: 210, life: 210 });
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

  function run(c) {
    if (!Object.prototype.hasOwnProperty.call(ACTIONS, c.cmd)) return '모르는 명령';
    if (c.cmd !== 'block' && (G.state !== 'play' || G.paused)) return '지금은 안 돼요 (메뉴·대화·일시정지 중)';
    const wait = Math.ceil(((ready[c.cmd] || 0) - Date.now()) / 1000);
    if (wait > 0 && !c.nocool) return wait + '초 뒤에 다시';
    const why = ACTIONS[c.cmd](c);
    if (why) return why;
    ready[c.cmd] = Date.now() + COOL[c.cmd] * 1000;
    return '';
  }

  const status = () => ({
    type: 'status', state: G.state, paused: G.paused,
    chapter: G.chapter + 1, room: G.room + 1,
    hp: G.player ? Math.ceil(G.player.hp) : 0, max: G.player ? G.player.max : 0,
    boss: (G.foes.find((f) => f.boss && f.hp > 0) || {}).kind || '',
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
      if (m.type !== 'cmd') return;
      const why = run(m);
      conn.send({ type: 'result', cmd: m.cmd, ok: !why, why: why || '', cool: why || m.nocool ? 0 : COOL[m.cmd] });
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
