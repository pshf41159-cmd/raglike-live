/* SNS 추랑이 2페이즈(겹쳐 오는 공격)와 마지막("7초 줄게").
   규칙만 담당합니다. 그림은 sns-view.js가 m.d를 읽어 그립니다. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && typeof require === 'function';
  const PILE_X = 462;
  const LIMIT = 420;

  function acts(ctx) {
    const { G, GROUND, clamp, around, sfx, quake, stop, burst, say, bubble, hint, hurt, swung, pose, finishBoss } = ctx;
    const M = () => G.sx;
    const moves = node ? require('./sns-moves.js') : root.SNS_MOVES;
    const P = moves.parts(ctx);

    function food(x) {
      const m = M();
      m.foods.push({ id: ++m.uid, kind: m.foodNo++ % 3, x, t: 180, pts: 0, hurtT: 0 });
      sfx('alarm');
    }
    function twoFoods(d) {
      const left = G.player.x > 320 ? 150 : 490;
      food(left);
      d.second = { t: 90, x: left < 320 ? 490 : 150 };           // 1.5초 차이
    }

    const combo = moves.cycle(ctx, { snap: P.snap, girl: P.girl, water: P.water, fire: P.fire, line: P.line }, (b, d, L) => {
      // 쉬는 시간이 거의 없습니다. 예고와 7초는 1페이즈와 같습니다.
      const m = M();
      if (d.second && --d.second.t <= 0) { food(d.second.x); d.second = null; }
      if (d.rest > 0) { d.rest--; return; }
      if (d.c === 0) { L.girl.start(d); L.snap.start(d); d.c = 1; }
      else if (d.c === 1) {   // 가방을 뛰어넘는 순간 물방울이 떨어집니다.
        if (d.girl && d.girl.warn === 0 && Math.abs(d.girl.x - G.player.x) < 90) { L.water.start(d); d.c = 2; } else if (!d.girl) d.c = 2;
      } else if (d.c === 2) { if (!d.water) { L.snap.start(d); d.rest = 40; d.c = 3; } }
      else if (d.c === 3) { if (!d.girl) { L.fire.start(d); d.rest = 40; d.c = 4; } }
      else if (d.c === 4) { L.line.start(d); d.c = 5; }
      else if (d.c === 5) { if (!d.line && !d.fire) { twoFoods(d); d.c = 6; } }
      else if (!d.second && !m.foods.length) { d.c = 0; d.rest = 10; }
    }, (b, d) => {
      const m = M();
      if (m.poseT === 0) m.pose = 'dual';
      if (!d.line) b.x += clamp((G.player.x < 320 ? 540 : 100) - b.x, -1.6, 1.6);
      b.dir = G.player.x < b.x ? -1 : 1;
      m.guard = true;
    });
    const enter = combo.enter;
    combo.enter = (b, d) => { enter(b, d); d.second = null; };

    const final = {
      enter(b, d) {
        Object.assign(d, { x: PILE_X, t: LIMIT + 90, max: LIMIT });
        b.x = 578;
        pose('rush');
        sfx('crash');
        quake(16);
      },
      step(b, d) {
        const m = M(), p = G.player, t = m.st;
        if (t === 30) say('일부 표현에 오해의 소지가 있었던 점은…', 90);
        if (t === 130) say('7초 줄게.', 70, '#ffe45c');
        if (t % 6 === 0 && t < 90) sfx('stack', 3);
        if (t > 90) hint('Z를 끝까지 모아서(3단계) 더미를 쳐!');
        if (--d.t <= 0) {
          d.t = LIMIT;
          sfx('crash');
          quake(14);
          burst(d.x, GROUND - 60, 140, '#ff5f74');
          hurt(12, d.x);
        }
        if (d.t % 60 === 0 && d.t <= 300) sfx('tick');
        if (p.x > d.x - 46) { p.x = d.x - 46; p.vx = 0; }
        if (t > 90 && swung('pile', around(d.x, GROUND, 74, 130))) {
          if (m.swingLv >= 3) { ctx.advance(); return; }
          sfx('block');
          stop(3);
          bubble(p.x, p.y - 78, '약해. 끝까지 모아.', 60);
        }
      },

      // ---------- 해명 완료 ----------
      ending(b, d, t) {
        const m = M(), p = G.player;
        b.y = GROUND;
        if (t === 1) {
          p.x = PILE_X - 70;
          p.facing = 1;
          b.x = 578;
          d.x = PILE_X;
          m.hush = true;
          pose('rush');
          sfx('boom');
          stop(34);
          quake(24);
        }
        if (t === 2) sfx('stamp');
        if (t >= 24) d.x = Math.min(590, PILE_X + (t - 24) * 14);
        if (t === 34) { pose('wall'); sfx('thud'); quake(22); burst(578, GROUND - 60, 130, '#fff3c9'); }
        if (t === 90) { pose('dead'); sfx('flutter'); }
        if (t === 180) sfx('ding');
        if (t === 182) say('라그 오늘도 방송 안 켜나요?', 100, '#cfd6ff');
        if (t === 290) bubble(p.x, p.y - 78, '지금 세 시간째 하고 있는데.', 100);
        if (t >= 420) { m.cine = null; finishBoss(b); }
      },
    };

    return { combo, final };
  }

  Object.assign(acts, { PILE_X, LIMIT });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.SNS_LIVE = acts;
})(this);
