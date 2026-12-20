/* SNS 추랑이 1페이즈 공격: 한눈파는 남자친구, 얼음물 챌린지, 괜찮아, 낚시 링크.
   공격 조각(girl·water·fire·line)은 2페이즈(sns-live.js)에서 겹쳐 씁니다.
   규칙만 담당합니다. 그림은 sns-view.js가 m.d를 읽어 그립니다. */
(function (root) {
  'use strict';

  const SNAP_WARN = 34;       // 게시물이 떨어질 자리 예고
  const SOCKETS = [90, 205, 320, 435, 550];

  // 공격 조각. 각자 d 안에 상태를 두고, 끝나면 비워 둡니다.
  function parts(ctx) {
    const { G, rng, GROUND, around, sfx, quake, burst, say, bubble, hazard, swung, pose, post, sendStack, boss } = ctx;
    const M = () => G.sx;

    // 찰칵: 그 순간 라그가 선 자리에 게시물이 떨어집니다. 더미 위에 서면 한 장이 더 얹힙니다.
    const snap = {
      start(d) { d.snap = { x: G.player.x, t: 0 }; sfx('shutter'); if (M().stun === 0) pose('type', SNAP_WARN); },
      step(d) {
        const s = d.snap;
        if (!s) return;
        if (++s.t >= SNAP_WARN) { post(s.x); d.snap = null; }
      },
    };

    // 기가 막힌 여자친구: 갈 때는 낮게(뛰어넘기), 돌아올 때는 높게(가만히).
    const girl = {
      start(d) {
        const dir = G.player.x < 320 ? -1 : 1;
        d.girl = { x: dir > 0 ? -40 : 680, dir, low: true, t: 0, warn: 40 };
        sfx('heels');
      },
      step(d) {
        const g = d.girl;
        if (!g) return;
        g.t++;
        if (g.warn > 0) { g.warn--; return; }
        g.x += g.dir * 4.6;
        if (g.t % 12 === 0) sfx('heels');
        const box = g.low ? around(g.x + g.dir * 22, GROUND, 34, 24) : around(g.x + g.dir * 22, GROUND - 48, 34, 50);
        hazard(box, 9, g.x);
        if ((g.dir > 0 && g.x > 690) || (g.dir < 0 && g.x < -50)) {
          if (g.low) { Object.assign(g, { dir: -g.dir, low: false, warn: 36 }); sfx('whoosh'); }
          else d.girl = null;
        }
      },
    };

    // 얼음물: 두 번째 물방울에서 자리가 정해지고, 쏟아진 뒤 얼음이 양옆으로 미끄러집니다.
    const water = {
      start(d) { d.water = { t: 0, x: null }; d.cubes = d.cubes || []; if (M().stun === 0) pose('bucket', 80); },
      step(d) {
        const w = d.water;
        d.cubes = d.cubes || [];
        for (const c of d.cubes) {
          c.x += c.vx;
          if (hazard(around(c.x, GROUND, 20, 20), 7, c.x - c.vx * 6)) c.done = true;
          if (c.x < -30 || c.x > 670) c.done = true;
        }
        d.cubes = d.cubes.filter((c) => !c.done);
        if (!w) return;
        w.t++;
        if (w.t === 26) sfx('drop');
        if (w.t === 52) { w.x = G.player.x; sfx('drop'); }
        if (w.t === 82) {
          sfx('splash');
          quake(7);
          if (M().stun === 0) pose('buckethead', 40);
          d.cubes.push({ x: w.x, vx: -3.4 }, { x: w.x, vx: 3.4 });
        }
        if (w.t >= 82 && w.t < 98) hazard(around(w.x, GROUND, 88, GROUND), 10, w.x);
        if (w.t >= 98) d.water = null;
      },
    };

    // 괜찮아: 콘센트 세 곳이 차례로 튀고 같은 순서로 불기둥. 꺼진 자리마다 게시물.
    const fire = {
      start(d) {
        const order = SOCKETS.map((x) => ({ x, k: rng() })).sort((a, b) => a.k - b.k).slice(0, 3);
        d.fire = { t: 0, list: order.map((o) => o.x) };
      },
      step(d) {
        const f = d.fire;
        if (!f) return;
        f.t++;
        f.list.forEach((x, i) => {
          const spark = 10 + i * 34, up = spark + 56, out = up + 34;
          if (f.t === spark) sfx('spark', i);
          if (f.t === up) { sfx('fire', i); quake(4); }
          if (f.t >= up && f.t < out) hazard(around(x, GROUND, 50, GROUND), 9, x);
          if (f.t === out) post(x);
        });
        if (f.t >= 10 + 2 * 34 + 56 + 34) d.fire = null;
      },
    };

    // 낚시 링크: 바닥의 영상이 뚝 끊기고 휴대폰이 끌려가며 게시물을 쓸어 갑니다.
    const line = {
      start(d) {
        const b = boss(), dir = b.x < 320 ? -1 : 1;     // 추랑이 쪽으로 끌려갑니다.
        d.line = { x: dir > 0 ? 70 : 570, dir, t: 0, sheets: 0 };
        sfx('clip');
      },
      step(d) {
        const q = d.line, m = M(), b = boss(), p = G.player;
        if (!q) return;
        q.t++;
        if (q.t === 74) { sfx('cut'); say('거기부터 이탈률이 높아.', 70); bubble(p.x, p.y - 78, '뒷부분 어디 갔어?', 60); }
        if (swung('link', around(q.x, GROUND, 34, 30))) {
          // 정확히 받아치면 딸려 온 것까지 전부 날아갑니다.
          d.line = null;
          burst(q.x, GROUND - 16, 80, '#ffe45c');
          sfx('clink');
          sendStack(q.x, q.sheets + 1, m.swingLv);
          return;
        }
        if (q.t < 80) return;
        q.x += q.dir * Math.min(7, 2 + (q.t - 80) * 0.12);
        if (q.t % 8 === 0) sfx('reel');
        for (const s of m.stacks) if (!s.done && Math.abs(s.x - q.x) < 20) { s.done = true; q.sheets += s.n; sfx('stack', 1); }
        m.stacks = m.stacks.filter((s) => !s.done);
        if (hazard(around(q.x, GROUND, 24, 16), 9, q.x - q.dir * 30)) d.line = null;
        else if ((q.dir > 0 && q.x >= b.x - 20) || (q.dir < 0 && q.x <= b.x + 20)) d.line = null;
      },
    };

    return { snap, girl, water, fire, line };
  }

  // 막 하나: 정해진 순서를 되풀이합니다. 기절하면 공격이 끊깁니다.
  function cycle(ctx, list, script, move) {
    const names = Object.keys(list);
    return {
      enter(b, d) { d.c = 0; d.rest = 50; },
      calm(b, d) { for (const k of names) d[k] = null; d.cubes = []; d.c = 0; d.rest = 40; },
      step(b, d) {
        if (ctx.G.sx.stun > 0) return;
        ctx.hint('Z 꾹: 모아치기 · 게시물을 쳐서 돌려줘');
        if (move) move(b, d);
        for (const k of names) list[k].step(d);
        script(b, d, list);
      },
    };
  }

  function acts(ctx) {
    const { G, GROUND, clamp, say, pose, rng } = ctx;
    const M = () => G.sx;
    const P = parts(ctx);
    // 추랑이는 몸은 앞으로 가며 눈만 라그 쪽으로 돌립니다.
    const stroll = (b, d) => {
      if (M().poseT > 0) return;
      d.walk = d.walk || -1;
      b.x += d.walk * 0.8;
      if (b.x < 90 || b.x > 550) { b.x = clamp(b.x, 90, 550); d.walk = -d.walk; }
      b.dir = d.walk;
      M().pose = 'walk';
    };

    const intro = {
      enter(b) { const m = M(), p = G.player; m.lock = true; p.x = 140; p.facing = 1; b.x = 450; pose('type'); },
      step(b, d, input) {
        const m = M(), p = G.player, t = m.st;
        p.x = 140;
        p.y = GROUND;
        p.vx = p.vy = 0;
        if (t % 8 === 0 && t < 60) ctx.sfx('type');
        if (t === 66) { ctx.sfx('shutter'); pose('walk'); }
        if (t === 86) { ctx.sfx('ding'); say('쌓인 만큼 돌려줘.', 90, '#ffe45c'); }
        const press = input.attack || (input.taps && input.taps.has('attack'));
        if (t >= 150 || (t > 30 && press)) ctx.advance();
      },
    };

    const couple = cycle(ctx, { snap: P.snap, girl: P.girl }, (b, d, L) => {
      if (d.rest > 0) { d.rest--; return; }
      if (d.c === 0) { L.snap.start(d); d.rest = 58; d.c = 1; }
      else if (d.c === 1) { L.snap.start(d); d.rest = 44; d.c = 2; }
      else if (d.c === 2) { L.girl.start(d); say('나 저 사람이랑 아무 사이도 아닌데.', 80); d.c = 3; }
      else if (d.c === 3) { if (!d.girl) { say('그래서 물음표 붙였어.', 70); d.rest = 36; d.c = 4; } }
      else { L.snap.start(d); d.rest = 60; d.c = 0; }
    }, stroll);

    const ice = cycle(ctx, { snap: P.snap, water: P.water }, (b, d, L) => {
      if (d.rest > 0) { d.rest--; return; }
      if (d.c === 0) { L.water.start(d); d.c = 1; if (!d.said) { d.said = true; say('다음 분 지목할게.', 80); ctx.bubble(G.player.x, G.player.y - 78, '그거 끝난 지가 언젠데.', 70); } }
      else if (d.c === 1) { if (!d.water) { d.rest = 14; d.c = 2; } }
      else if (d.c === 2) { L.snap.start(d); d.rest = 60; d.c = 3; }   // 빈 양동이에서 1초 차이로 두 장
      else { L.snap.start(d); d.rest = 80; d.c = 0; if (rng() < 0.3) say('나는 지목을 오늘 봤어.', 80); }
    }, (b) => { if (M().poseT === 0) M().pose = 'bucketidle'; b.dir = G.player.x < b.x ? -1 : 1; });

    const fine = cycle(ctx, { fire: P.fire }, (b, d, L) => {
      // 세 번째 불이 오를 때 커피를 마시려고 휴대폰을 내려놓습니다.
      const sip = !!d.fire && d.fire.t >= 134 && d.fire.t < 168;
      M().guard = !sip;
      M().pose = sip ? 'sip' : 'coffee';
      if (d.rest > 0) { d.rest--; return; }
      if (!d.fire) {
        if (d.c === 0) { L.fire.start(d); d.c = 1; }
        else { d.c = 0; d.rest = 110; if (!d.said) { d.said = true; say('괜찮아. 수익은 나고 있어.', 90); } }
      }
    }, (b) => { b.x += clamp(320 - b.x, -2, 2); });

    const link = cycle(ctx, { snap: P.snap, line: P.line }, (b, d, L) => {
      if (d.rest > 0) { d.rest--; return; }
      if (d.c === 0) { L.snap.start(d); d.rest = 56; d.c = 1; }
      else if (d.c === 1) { L.snap.start(d); d.rest = 56; d.c = 2; }
      else if (d.c === 2) { L.line.start(d); d.c = 3; }
      else if (!d.line) { d.rest = 70; d.c = 0; }
    }, (b, d) => {
      // 낚싯줄을 감는 동안에는 제자리입니다.
      if (!d.line) b.x += clamp((G.player.x < 320 ? 560 : 80) - b.x, -2.4, 2.4);
      b.dir = G.player.x < b.x ? -1 : 1;
      if (M().poseT === 0) M().pose = 'type';
    });

    return { intro, couple, ice, fine, link };
  }

  Object.assign(acts, { parts, cycle, SOCKETS, SNAP_WARN });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.SNS_MOVES = acts;
})(this);
