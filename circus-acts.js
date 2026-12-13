/* 서커스 추랑이 — 거대한 공, 저글링, 대포와 불타는 링. */
(function (root) {
  'use strict';

  function make(ctx) {
    const {
      G, rng, W, GROUND, clamp, lerp, box,
      sfx, quake, stop, burst, say, go, elapsed, progress,
      add, struck, danger, dangerCircle, smack, floorHp,
    } = ctx;

    const toward = (b) => Math.sign(G.player.x - b.x) || 1;

    function fallToFloor(b) {
      b.rot *= 0.83;
      b.y = Math.min(GROUND, b.y + 9);
      b.forcePose = b.y < GROUND ? 'fall' : 'down';
    }

    // ---------- 1막 ----------
    function mount(b, d) {
      const p = G.player;
      const x = p.x < 320 ? 542 : 98;
      const dir = x < 320 ? 1 : -1;
      d.open = false;
      d.ball = add({
        k: 'bigBall', x, y: GROUND - 49, r: 49,
        vx: dir * 3.45, roll: 0, hits: 0,
        safe: 0, hit: false, gold: false,
      }, 340);
      b.x = x;
      b.y = GROUND - 98;
      b.dir = dir;
      b.forcePose = 'balance';
      go('ballTell', 68);
    }

    function crash(b, d, counter) {
      const o = d.ball;
      o.dead = true;
      d.ball = null;
      b.x = clamp(o.x, 54, W - 54);
      b.forcePose = 'fall';
      b.rot = -b.dir * 0.8;
      d.open = true;
      d.round++;
      sfx('crash');
      quake(counter ? 13 : 6);
      burst(b.x, GROUND - 42, 75, '#ffe39c');
      if (counter) {
        smack(o.gold ? 0.24 : 0.17);
        sfx('cheer');
      }
      go('ballDown', counter ? 145 : 78);
    }

    function batBall(b, d, o) {
      if (!struck(o, box(o.x, o.y, o.r * 2, o.r * 2))) return false;
      o.hits++;
      o.gold = G.cx.light === 'rag';
      o.vx = -Math.sign(o.vx) *
        (o.gold ? 17 : Math.min(12, Math.abs(o.vx) + 2.5));
      o.safe = 19;
      b.dir = Math.sign(o.vx);
      sfx('bounce', Math.min(6, o.hits + 2));
      stop(4);
      quake(4);
      return true;
    }

    const ball = {
      enter(b, d) {
        d.round = 0;
        say('이건 어때! 깔리면 납작해진다?', 115);
        mount(b, d);
      },

      ready(b, d) {
        return d.round >= 2 && (G.cx.state !== 'ballDown' || elapsed() >= 35);
      },

      step(b, d) {
        const m = G.cx, o = d.ball;
        if (m.state === 'ballDown') {
          fallToFloor(b);
          if (m.st <= 0 && (b.hp > floorHp(b) || d.round < 2)) mount(b, d);
          return;
        }
        if (!o || o.dead) {
          d.round++;
          d.open = true;
          go('ballDown', 72);
          return;
        }

        if (m.state === 'ballTell') {
          const t = elapsed();
          if (t === 8 || t === 28 || t === 48) sfx('bounce', (t - 8) / 20);
          o.y = GROUND - o.r - Math.abs(Math.sin(t * Math.PI / 20)) * 8;
          b.x = o.x;
          b.y = o.y - o.r;
          if (batBall(b, d, o) || m.st <= 0) go('ballRide', 230);
          return;
        }

        if (m.state === 'ballRide') {
          if (!o.gold) batBall(b, d, o);
          if (o.safe > 0) o.safe--;
          o.x += o.vx;
          o.roll += o.vx / o.r;
          o.y = GROUND - o.r;
          b.x = o.x;
          b.y = o.y - o.r;
          b.dir = Math.sign(o.vx);
          b.rot = Math.sin(m.actT * 0.12) * 0.09;
          if (o.x <= o.r || o.x >= W - o.r || m.st <= 0) {
            crash(b, d, o.hits > 0);
            return;
          }
          if (!o.safe && !o.gold && o.t >= 30) {
            dangerCircle(o, o.x, o.y, o.r - 3, 14);
          }
        }
      },
    };

    // ---------- 2막 ----------
    // 먼저 착지 위치를 정합니다. 예고가 끝나면 라그를 따라가지 않습니다.
    function prepareThrow(b, d) {
      const p = G.player;
      const human = d.angry;
      const k = human ? 'assistant' : d.throws % 3 === 1 ? 'bomb' : 'yellow';
      const r = k === 'assistant' ? 20 : k === 'bomb' ? 17 : 15;
      const x = clamp(p.x + p.vx * 10, 42, W - 42);
      b.dir = toward(b);
      b.forcePose = 'throw';
      d.throwing = add({
        k, r, x: b.x + b.dir * 25, y: b.y - b.h - 12,
        tx: x, ty: GROUND - r, mode: 'tell',
        hit: false, flight: 0, turn: 0,
      }, 205);
      d.throws++;
      if (k === 'bomb') sfx('fuse');
      else if (k === 'assistant') sfx('yell');
      else sfx('ping', d.throws % 3);
      go('juggleTell', k === 'bomb' ? 56 : 45);
    }

    function spill(b, d, human) {
      const m = G.cx;
      for (const o of m.objs) o.dead = true;
      d.throwing = null;
      d.open = true;
      d.returns++;
      for (let i = 0; i < 7; i++) {
        add({
          k: 'spill', x: b.x, y: b.y - b.h - 12,
          vx: (rng() - 0.5) * 8, vy: -3 - rng() * 5,
          r: 7 + i % 3, bounce: 0,
        }, 85);
      }
      b.forcePose = 'hurt';
      sfx('bonk');
      sfx('spill');
      smack(human ? 0.16 : 0.19);
      go('spill', 132);
    }

    function reflect(o) {
      if (o.k === 'bomb' || o.mode !== 'fly') return false;
      if (!struck(o, box(o.x, o.y, o.r * 2 + 5, o.r * 2 + 5))) return false;
      o.mode = 'return';
      o.flight = 0;
      o.sx = o.x;
      o.sy = o.y;
      o.life = o.t + 55;
      sfx('ping', 4);
      stop(4);
      return true;
    }

    function stepThrow(b, d, o) {
      if (o.k === 'spill') {
        o.x += o.vx;
        o.y += o.vy;
        o.vy += 0.34;
        if (o.y >= GROUND - o.r) {
          o.y = GROUND - o.r;
          o.vy = -Math.abs(o.vy) * 0.46;
          if (++o.bounce > 3) o.dead = true;
        }
        return;
      }

      if (o.mode === 'tell') {
        o.x = b.x + b.dir * 25;
        o.y = b.y - b.h - 12 + Math.sin(o.t * 0.17) * 4;
        return;
      }

      if (o.mode === 'return') {
        const q = clamp(++o.flight / 23, 0, 1);
        o.x = lerp(o.sx, b.x, q);
        o.y = lerp(o.sy, b.y - b.h / 2, q) - Math.sin(q * Math.PI) * 35;
        o.turn += 0.32;
        if (q >= 1) {
          o.dead = true;
          spill(b, d, o.k === 'assistant');
        }
        return;
      }

      if (o.mode === 'blast') {
        if (o.t - o.blastAt <= 8) dangerCircle(o, o.x, GROUND - 12, 45, 15);
        else o.dead = true;
        return;
      }

      if (o.mode !== 'fly') return;
      const q = clamp(++o.flight / o.duration, 0, 1);
      o.x = lerp(o.sx, o.tx, q);
      o.y = lerp(o.sy, o.ty, q) - Math.sin(q * Math.PI) * o.arc;
      o.turn += 0.19;
      if (reflect(o)) return;

      if (o.k === 'bomb') {
        if (q >= 1) {
          o.mode = 'blast';
          o.blastAt = o.t;
          quake(6);
          sfx('bomb');
          burst(o.x, GROUND - 12, 55, '#ff624f');
          dangerCircle(o, o.x, GROUND - 12, 45, 15);
        }
      } else {
        if (dangerCircle(o, o.x, o.y, o.r - 2, o.k === 'assistant' ? 13 : 10)) {
          o.dead = true;
          sfx('bonk');
        }
        if (q >= 1) {
          o.dead = true;
          burst(o.x, o.y, 25);
        }
      }
    }

    const juggle = {
      enter(b, d) {
        Object.assign(d, {
          throws: 0, returns: 0, angry: false,
          open: false, throwing: null, humanThrown: false,
        });
        b.x = G.player.x < 320 ? 500 : 140;
        b.dir = toward(b);
        b.forcePose = 'balance';
        say('더! 더! 눈으로 따라올 수 있겠어?', 112);
        go('juggle', 65);
      },

      ready(b, d) {
        return d.humanThrown &&
          (G.cx.state !== 'spill' || elapsed() >= 44);
      },

      step(b, d) {
        const m = G.cx;
        for (const o of m.objs.slice()) {
          if (!o.dead) stepThrow(b, d, o);
          if (G.state !== 'play') return;
        }

        if (m.state === 'spill') {
          b.forcePose = elapsed() < 38 ? 'hurt' : 'down';
          if (m.st > 0) return;
          d.open = false;
          b.forcePose = 'throw';
          if (!d.angry) {
            d.angry = true;
            say('어? 이거 좋은데?', 95);
            go('angry', 63);
          } else go('juggle', 43);
          return;
        }

        if (m.state === 'juggleTell') {
          if (m.st > 0) return;
          const o = d.throwing;
          if (o && !o.dead) {
            o.mode = 'fly';
            o.sx = o.x;
            o.sy = o.y;
            o.duration = o.k === 'bomb' ? 60 : 54;
            o.arc = o.k === 'bomb' ? 115 : 80;
            if (o.k === 'assistant') d.humanThrown = true;
            if (o.k !== 'bomb') sfx('ping', 2);
          }
          d.throwing = null;
          b.forcePose = 'balance';
          go('juggleWait', 80);
          return;
        }

        if (m.state === 'juggleWait') {
          if (m.st > 0 || m.objs.some((o) => !o.dead && o.mode === 'return')) return;
          if (!d.angry && (d.throws >= 4 || b.hp <= floorHp(b))) {
            d.angry = true;
            say('어? 이거 좋은데?', 95);
            go('angry', 65);
            return;
          }
          // 조수를 던진 뒤에도 노란 공과 폭탄을 다시 섞습니다.
          if (d.angry && d.humanThrown) {
            d.angry = false;
            d.throws = 0;
          }
          b.x = G.player.x < 320 ? 490 : 150;
          b.dir = toward(b);
          go('juggle', 35);
          return;
        }

        if (m.state === 'juggle' || m.state === 'angry') {
          b.dir = toward(b);
          b.forcePose = 'balance';
          if (m.st <= 0) prepareThrow(b, d);
        }
      },
    };

    // ---------- 3막 ----------
    // 두 링은 각각 두 방향을 가집니다.
    // 첫 링을 돌리면 두 번째 링을 거치지 않고 대포로,
    // 두 번째 링을 돌리면 두 링을 모두 거쳐 대포로 돌아갑니다.
    function buildPath(d) {
      const a = d.rings[0], b = d.rings[1], c = d.cannon;
      const points = [{ x: c.x, y: c.y }, { x: a.x, y: a.y }];
      if (!a.turn) points.push({ x: b.x, y: b.y });
      d.returning = !!(a.turn || b.turn);
      points.push(d.returning ?
        { x: c.x, y: c.y } :
        { x: d.exitX, y: GROUND - 28 });
      d.path = points;
      d.lengths = [];
      d.total = 0;
      for (let i = 1; i < points.length; i++) {
        const u = points[i - 1], v = points[i];
        const n = Math.hypot(v.x - u.x, v.y - u.y);
        d.lengths.push(n);
        d.total += n;
      }
    }

    function load(b, d) {
      const right = d.round % 2 === 1;
      const mirror = (x) => right ? W - x : x;
      d.open = false;
      d.cannon = { x: mirror(78), y: GROUND - 35, dir: right ? -1 : 1 };
      d.rings = [
        add({ k: 'fireRing', x: mirror(228), y: 191, turn: 0, spin: 0 }, 330),
        add({ k: 'fireRing', x: mirror(414), y: 245, turn: 0, spin: 0 }, 330),
      ];
      d.exitX = mirror(575);
      d.locked = false;
      d.distance = 0;
      d.segment = 0;
      d.hit = false;
      d.broken = false;
      d.warning = 0;
      buildPath(d);
      b.x = d.cannon.x;
      b.y = GROUND;
      b.dir = d.cannon.dir;
      b.rot = 0;
      b.forcePose = 'bow';
      G.cx.hidden = true;
      sfx('longFuse');
      say('셋 세기 전에 도망가 봐.', 113);
      go('cannonAim', 145);
    }

    function turnRings(d) {
      for (const o of d.rings) {
        if (o.spin > 0) o.spin--;
        if (d.locked || o.dead) continue;
        if (struck(o, box(o.x, o.y, 57, 61))) {
          o.turn ^= 1;
          o.spin = 15;
          buildPath(d);
          // 마지막 조작 뒤에도 바뀐 길을 볼 시간을 남깁니다.
          G.cx.st = Math.max(G.cx.st, 35);
          sfx('ratchet');
          stop(3);
        }
      }
    }

    function fly(b, d) {
      d.distance = Math.min(d.total, d.distance + 11);
      let n = d.distance, i = 0;
      while (i < d.lengths.length - 1 && n >= d.lengths[i]) {
        n -= d.lengths[i++];
      }
      const a = d.path[i], z = d.path[i + 1];
      const q = clamp(n / d.lengths[i], 0, 1);
      b.x = lerp(a.x, z.x, q);
      b.y = lerp(a.y, z.y, q) + b.h / 2;
      b.dir = Math.sign(z.x - a.x) || 1;
      b.rot += 0.27;
      if (i !== d.segment) {
        d.segment = i;
        sfx('whoosh');
        burst(a.x, a.y, 46, '#ff9a39');
      }
      if (d.distance > 36) dangerCircle(d, b.x, b.y - b.h / 2, 25, 16);
      if (d.distance < d.total && G.cx.st > 0) return;

      b.rot = 0;
      b.y = GROUND;
      b.x = clamp(b.x, 50, W - 50);
      d.round++;
      d.open = true;
      for (const o of d.rings) o.dead = true;
      if (d.returning) {
        d.broken = true;
        b.forcePose = 'down';
        sfx('splinter');
        quake(16);
        burst(b.x, GROUND - 30, 100);
        say('내… 내 대포가…', 115);
        smack(0.29);
        go('cannonCrash', 152);
      } else {
        b.forcePose = 'hurt';
        sfx('thud');
        quake(7);
        go('cannonLand', 96);
      }
    }

    const cannon = {
      enter(b, d) {
        d.round = 0;
        d.open = false;
        b.x = G.player.x < 320 ? 470 : 170;
        b.dir = toward(b);
        b.forcePose = 'cheer';
        go('cannonReady', 48);
      },

      ready(b, d) {
        return d.round >= 2 &&
          (G.cx.state === 'cannonLand' || G.cx.state === 'cannonCrash') &&
          elapsed() >= 48;
      },

      step(b, d) {
        const m = G.cx;
        if (m.state === 'cannonReady') {
          if (!m.st) load(b, d);
          return;
        }

        if (m.state === 'cannonAim') {
          // 110프레임 뒤 조작을 닫아 계속 돌려 시간을 늘릴 수 없게 합니다.
          d.warning++;
          if (d.warning >= 110) d.locked = true;
          turnRings(d);
          if (m.st === 30 || m.st === 20 || m.st === 10) sfx('beep');
          if (m.st <= 0) {
            m.hidden = false;
            b.forcePose = 'roll';
            b.y = d.cannon.y + b.h / 2;
            say('하나!', 35);
            sfx('cannon');
            quake(13);
            burst(d.cannon.x, d.cannon.y, 63, '#ffbf70');
            go('cannonFly', 120);
          }
          return;
        }

        if (m.state === 'cannonFly') {
          fly(b, d);
          return;
        }

        if (m.state === 'cannonCrash' || m.state === 'cannonLand') {
          b.y = GROUND;
          b.rot = 0;
          b.forcePose = m.st > 28 ? 'down' : 'hurt';
          if (!m.st && (b.hp > floorHp(b) || d.round < 2)) {
            m.objs = [];
            load(b, d);
          }
        }
      },
    };

    return { ball, juggle, cannon };
  }

  if (typeof module !== 'undefined') module.exports = make;
  else root.CIRCUS_ACTS = make;
})(this);
