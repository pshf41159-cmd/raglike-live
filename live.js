// 생방송 개입: 주소에 ?live=방번호 가 있을 때만 켜집니다. 없으면 게임은 그대로입니다.
(function () {
  'use strict';
  const room = new URLSearchParams(location.search).get('live');
  if (!room || !/^[0-9a-f]{24}$/.test(room)) return;
  const G = window.RAG, D = window.DATA, L = window.LIVE;
  const COOL = { foes: 15, flip: 30, water: 20, donate: 8, say: 4 };   // 초
  const ready = {};
  const directors = new Set();

  const banner = (text, color) => G.fx.push({ type: 'banner', text, t: 100, life: 100, color });
  const note = (text, color, t) => G.fx.push({ type: 'num', x: G.player.x, y: G.player.y - 62, text, t, color });
  const clean = (s, n) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);

  const ACTIONS = {
    foes() {
      if (G.foes.some((f) => f.boss && f.hp > 0)) return '보스전에는 졸개를 넣지 않아요';
      const pool = D.CHAPTERS[G.chapter].pool.slice(0, 4);
      for (let i = 0; i < 3; i++) {
        const x = Math.max(60, Math.min(G.layout.width - 30, G.player.x + (i - 1) * 130 + 60));
        G.debug.spawnFoe(pool[Math.floor(Math.random() * pool.length)], x, D.GROUND);
      }
      G.clearTimer = 0;
      banner('감독 개입: 졸개 난입!', '#ff8b9f');
    },
    flip() { G.player.dFlip = 300; banner('감독 개입: 조작이 반대로!', '#c9b8ff'); },
    water() {
      const p = G.player;
      p.hp = Math.min(p.max, p.hp + 25);
      G.fx.push({ type: 'ring', x: p.x, y: p.y - 20, r: 40, t: 30, color: '#8fd8ff' });
      note('물병 선물! 생명 +25', '#8fd8ff', 90);
    },
    donate(c) {
      const amount = [1000, 10000, 100000].includes(c.amount) ? c.amount : 1000;
      G.fx.push({ type: 'donation', name: clean(c.name, 12) || '익명의 감독', amount, msg: clean(c.text, 28) || '힘내라!', label: '', good: true, t: 210, life: 210 });
      G.events.push({ type: 'donate' });
    },
    say(c) {
      const text = clean(c.text, 24);
      if (!text) return '할 말을 적어 주세요';
      note('추랑이: ' + text, '#ffd9e6', 150);
    },
  };

  function run(c) {
    if (!Object.prototype.hasOwnProperty.call(ACTIONS, c.cmd)) return '모르는 명령';
    if (G.state !== 'play' || G.paused) return '지금은 안 돼요 (메뉴·대화·일시정지 중)';
    const wait = Math.ceil(((ready[c.cmd] || 0) - Date.now()) / 1000);
    if (wait > 0) return wait + '초 뒤에 다시';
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

  function serve(conn) {
    conn.on('data', async (m) => {
      if (!m || typeof m !== 'object') return;
      if (m.type === 'hello') {
        if (typeof m.key === 'string' && await L.roomOf(m.key) === room) { directors.add(conn); conn.send(status()); }
        else conn.close();
        return;
      }
      if (!directors.has(conn) || m.type !== 'cmd') return;
      const why = run(m);
      conn.send({ type: 'result', cmd: m.cmd, ok: !why, why: why || '', cool: why ? 0 : COOL[m.cmd] });
    });
    conn.on('close', () => directors.delete(conn));
    conn.on('error', () => directors.delete(conn));
  }

  function open() {
    const peer = new window.Peer(L.PREFIX + room);
    peer.on('connection', serve);
    peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => { if (!peer.destroyed) peer.reconnect(); }, 3000); });
    // 방 번호가 아직 잡혀 있으면(새로고침 직후, 게임 창 두 개) 잠시 뒤 다시 엽니다.
    peer.on('error', (e) => { console.warn('live:', e.type); if (peer.destroyed || e.type === 'unavailable-id') { peer.destroy(); setTimeout(open, 5000); } });
  }

  setInterval(() => { for (const c of directors) if (c.open) c.send(status()); }, 1000);
  const start = () => L.load().then(open).catch((e) => { console.warn('live:', e.message); setTimeout(start, 10000); });
  start();
})();
