/* 싸우지 않는 화면(다시보기, 카드 고르기, 대기실, 대화) 위에 나오는 시청자의 물건.
   일반 방의 물건(gifts.js)을 그대로 쓰되 라그도 몹도 없는 빈 무대에서 돌려 그림만 보여 준다. 게임에는 아무 영향이 없다.
   라그 화면과 시청자 화면이 저마다 따로 돌린다. 무엇을 어디에 넣었는지만 host.js가 알려 준다. */
(function () {
'use strict';
const D = window.PARTY_DATA, N = D.N, PAINT = window.PARTY_PAINT, MOST = 14, KEEP = 24, LINGER = 450, none = () => {};      // MOST 한꺼번에 움직이는 수, KEEP 남은 자국까지 더한 수
/* sfx(이름, 크기) */
function make(sfx) {
  let acts = [];
  // 추랑이 상자에서는 보낸 사람이 직접 튀어나와 달려간다
  function runner(x, y, look) { const dir = x < 320 ? 1 : -1; return { x, y: y - 20, vy: -6.4, dir, t: 0, look, floor: y }; }
  function cast(gift, name, x, look, no = 0) {
    const player = { x, y: N.floor, vx: 0, vy: 0, facing: x < 320 ? 1 : -1, hp: 100, max: 100, hidden: true, onGround: true, dash: 0, invuln: 0, recoil: null, skillCd: {} };
    const act = { set: null, left: LINGER, out: [], look };
    const G = { state: 'play', camX: 0, clearTimer: 0, layout: { width: 640, plats: [] }, foes: [], shots: [], player, debug: { addTension: none, makeElite: none, spawnFoe(kind, fx, fy) { if (look) act.out.push(runner(fx, fy, look)); return { hp: 0, x: fx, y: fy }; } } };
    const kit = { sfx, event: none, stop: none, flash: none, dust: none, num: none, shove: none, bruise: none, feed: none, rouse: none, small: () => false, open: () => false, over: () => false, scene: () => false, steady: 0,
      target: (w, h) => ({ x: 0, y: 0, w, h }) };
    act.set = window.PARTY_GIFTS.make(G, kit, { say: none, back: none });
    act.set.start(gift, no, name); acts.push(act);
    if (acts.length > KEEP) acts.splice(Math.max(0, acts.findIndex(o => !o.set.now.length)), 1);
  }
  const safely = (act, run) => { try { run(act); } catch (e) { console.warn('방청객 난입:', e); act.left = 0; } };
  return {
    cast,
    tick() {
      for (const act of acts) safely(act, () => {
        act.set.tick(); if (!act.set.now.length) act.left--;
        for (const r of act.out) { r.t++; r.vy = Math.min(8, r.vy + .36); r.y = Math.min(r.floor, r.y + r.vy); r.x += r.dir * (r.y < r.floor ? 1.6 : 4.2); }
        act.out = act.out.filter(r => r.x > -40 && r.x < 680);
      });
      acts = acts.filter(act => act.left > 0);
    },
    // c는 640x410 격자로 맞춰 둔 붓. 관람석은 덮지 않는다
    draw(c) {
      if (!acts.length) return;
      const size = c.canvas.width / 640;
      c.save(); c.setTransform(size, 0, 0, size, 0, 0); c.beginPath(); c.rect(0, 0, 640, 360); c.clip();
      for (const part of ['back', 'front']) for (const act of acts) safely(act, () => {
        act.set.draw(c, part, 1);
        if (part === 'front') for (const r of act.out) PAINT.guest(c, r.look, { x: r.x, y: r.y, cell: r.y < r.floor ? (r.vy < 0 ? 17 : 18) : 8 + Math.floor(r.t / 4) % 6, dir: r.dir, k: 1.3 });
      });
      c.restore();
    },
    // 모두 치운다. 아직 예고만 하던 것은 돌려준다: [[물건, 보낸 사람]]
    clear() { const back = acts.flatMap(act => act.set.cancel()); acts = []; return back; },
    get full() { return acts.filter(act => act.set.now.length).length >= MOST; },
  };
}
window.PARTY_ENCORE = { make };
})();
