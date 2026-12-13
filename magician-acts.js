/* 마술사 추랑이 — 토끼, 두 손, 반으로 자르기 */
(function (root) {
  'use strict';

  function factory(C) {
    const { G, M, P, GROUND: g, rng, say, sound, quake, stop, burst,
      clamp, lerp, box, overlap, hurt, struck, add, go, age, k,
      hat, send, smack, cine, settle } = C;

    // ---------- 1막 ----------
    // 두 쌍은 망치와 몸을 위한 바닥 모자.
    // 세 번째 금색 쌍은 토끼가 뛰어드는 입구와 수평 출구입니다.
    function rabbitHats(d) {
      const m = M(), flip = d.flip;
      m.hats = [
        hat(104, g, 'up', 0),
        hat(244, g, 'up', 1),
        hat(396, g, 'up', flip ? 0 : 1),
        hat(536, g, 'up', flip ? 1 : 0),
        hat(320, g, 'up', 2),
        hat(d.side > 0 ? 22 : 618, g - 38, d.side > 0 ? 'right' : 'left', 2),
      ];
      d.target = d.target === 396 ? 396 : 536;
    }

    function pull(b) {
      const m = M(), d = m.data;
      d.side = d.side ? -d.side : rng() < 0.5 ? 1 : -1;
      d.turn++;
      d.target = rng() < 0.5 ? 396 : 536;   // 정답 모자가 한쪽으로 고정되지 않게
      rabbitHats(d);
      b.x = d.target; b.y = g; b.dir = -1;
      b.sq = 0; b.rot = 0; b.forcePose = 'yank';
      d.rabbit = { x: b.x, y: g, s: 0.1, pose: 'bunny' };
      sound('creak');
      go('pull', 72);
    }

    function fireRabbit(h, v) {
      sound('whoosh');
      add({ k: 'rabbit', x: h.x + v.x * 30, y: h.y,
        dir: v.x, life: 105, hit: false, update(o) {
          o.x += o.dir * 7.6;
          if (!o.hit && hurt(box(o.x, o.y, 65, 57), 12, o.x)) o.hit = true;
          return o.x > -70 && o.x < 710;
        } });
    }

    const rabbit = {
      enter(b) {
        M().data = { turn: 0, flip: false, side: 0, target: 536, caught: 0 };
        pull(b);
      },

      pop(b, h) {
        const m = M(), d = m.data;
        if (m.state === 'chin' || m.state === 'ribbon' || h.dir !== 'up') return;
        if (Math.abs(b.x - h.x) > 34 || b.y < g - 64) return;
        d.caught++;
        d.rabbit = null;
        d.hatX = b.x; d.hatY = b.y - 67;
        m.hatOn = false; m.hatAir = 64;
        m.objs = m.objs.filter((o) => o.k !== 'rabbit' && o.kind !== 'rabbit');
        b.sq = 0; b.forcePose = 'hurt';
        sound('clang');
        say('그건 내 마술이야! 따라 하지 마!', 128);
        smack(b, 0.205);
        go('chin', 64);
      },

      step(b) {
        const m = M(), d = m.data, q = k();
        switch (m.state) {
          case 'pull':
            d.rabbit.s = 0.15 + q * 1.85;
            d.rabbit.y = g - q * 80 + Math.sin(age() / 3) * 4;
            b.sq = 0.12 * Math.sin(age() / 4);
            if (m.st <= 0) {
              sound('squish');
              d.rabbit.pose = 'squash';
              d.rabbit.y = g - 8; b.sq = 0.75; b.forcePose = 'flat';
              quake(8); go('squash', 44);
            }
            break;

          case 'squash':
            if (m.st <= 0) {
              b.sq = 0; b.forcePose = 'show';
              d.from = d.rabbit.x; d.rabbit.pose = 'leap';
              go('leap', 52);
            }
            break;

          case 'leap':
            d.rabbit.x = lerp(d.from, 320, q);
            d.rabbit.y = g - 10 - Math.sin(q * Math.PI) * 144;
            if (m.st <= 0) {
              d.rabbit = null;
              b.forcePose = 'throw';
              send(m.hats[4], 'rabbit', 48, fireRabbit);
              go('rabbitTell', 48);
            }
            break;

          case 'rabbitTell':
            if (m.st <= 0) { b.forcePose = 'show'; go('rabbitRun', 120); }
            break;

          case 'rabbitRun':
            if (m.st <= 0) pull(b);
            break;

          case 'chin':
            b.y = g - Math.sin(q * Math.PI) * 114;
            b.rot = Math.sin(q * Math.PI) * -0.48;
            if (age() > 34) d.hatY = lerp(g - 150, g - 62, (age() - 34) / 30);
            else d.hatY = g - 150 - Math.sin(age() / 34 * Math.PI) * 22;
            if (m.st <= 0) {
              sound('tap'); b.y = g; b.rot = 0;
              m.hatOn = true; m.hatAir = 0;
              b.forcePose = 'snap';
              d.flip = !d.flip;
              // 오른쪽 두 모자만 바꿉니다. 왼쪽 입구 색은 그대로입니다.
              const a = m.hats[2], c = m.hats[3];
              if (a && c) {
                const old = a.pair; a.pair = c.pair; c.pair = old;
                a.glow = c.glow = 40;
              }
              sound('ribbon'); go('ribbon', 45);
            }
            break;

          case 'ribbon':
            if (m.st <= 0) pull(b);
            break;
        }
      },
    };

    // ---------- 2막 ----------
    // 손은 펼쳐진 바닥 쪽에 있습니다. 끝이 말려 와도 손은 계속 칠 수 있습니다.
    function handsStart(b) {
      const m = M(), d = m.data;
      d.side = d.side ? -d.side : rng() < 0.5 ? 1 : -1;
      d.roll = 0; d.small = false; d.caught = false;
      d.hand = { x: d.side > 0 ? 590 : 50, y: g - 30 };
      d.bird = { x: 320, y: 156, s: 0.12 };
      d.fired = false;
      m.holes = [];
      b.x = d.side > 0 ? 426 : 214; b.y = g;
      b.dir = -d.side; b.forcePose = 'show';
      sound('flame'); sound('rustle');
      go('phoenix', 84);
    }

    function catchHand(b) {
      const m = M(), d = m.data;
      if (d.caught || !['phoenix', 'roll'].includes(m.state)) return false;
      d.caught = true; d.small = true; d.oldRoll = d.roll;
      m.holes = [];
      m.objs = m.objs.filter((o) => o.k !== 'phoenix');
      b.forcePose = 'hurt';
      sound('slap'); sound('unroll');
      smack(b, 0.23);
      go('unroll', 72);
      return true;
    }

    const hands = {
      enter(b) {
        M().data = { side: 0 };
        say('여길 보세요~ 여기! …안 했어. 아무것도.', 180);
        handsStart(b);
      },

      handHit(b, bx) {
        const d = M().data;
        return !!d.hand && overlap(bx, box(d.hand.x, d.hand.y, 54, 49)) && catchHand(b);
      },

      step(b) {
        const m = M(), d = m.data, q = k();
        const h = d.hand, a = d.bird;
        if (['phoenix', 'roll'].includes(m.state) &&
            struck('secretHand', box(h.x, h.y, 54, 49))) {
          catchHand(b);
          return;
        }
        switch (m.state) {
          case 'phoenix':
            a.s = 0.12 + q * 1.4;
            a.x = b.x + b.dir * 70;
            a.y = g - 85 - q * 83;
            if (age() === 42) sound('rustle');
            if (m.st <= 0) {
              d.aim = clamp(P().x, 60, 580);
              sound('rustle');
              go('roll', 156);
            }
            break;

          case 'roll':
            d.roll = Math.min(325, age() * 2.15);
            h.x = d.side > 0 ? 590 - d.roll : 50 + d.roll;
            h.y = g - 30 + Math.sin(age() / 5) * 3;
            m.holes = [{ x: d.side > 0 ? 640 - d.roll : 0,
              w: d.roll, open: age() >= 30 }];
            if (age() === 48) {
              d.fired = true;
              const x = d.aim;
              add({ k: 'phoenix', x, y: 46, life: 60, hit: false, update(o) {
                o.y += 6.6;
                if (!o.hit && hurt(box(o.x, o.y, 56, 62), 10, o.x)) o.hit = true;
                return o.y < 365;
              } });
            }
            if (m.st <= 0) {
              m.holes = [];
              d.oldRoll = d.roll;
              go('resetFloor', 54);
            }
            break;

          case 'unroll':
            d.roll = d.oldRoll * Math.max(0, 1 - q * 3);
            b.y = g - 126 * Math.sin(q * Math.PI);
            b.rot = Math.sin(q * Math.PI) * 0.65;
            a.s = Math.max(0.12, a.s - 0.09);
            if (age() === 12) sound('puff');
            if (age() === 38) sound('whistle');
            if (m.st <= 0) {
              b.rot = 0; b.y = g; b.forcePose = 'bow';
              go('handsRest', 76);
            }
            break;

          case 'resetFloor':
            d.roll = d.oldRoll * (1 - q);
            if (m.st <= 0) go('handsRest', 42);
            break;

          case 'handsRest':
            if (m.st <= 0) handsStart(b);
            break;
        }
      },
    };

    // ---------- 3막 ----------
    // 잘리면 상반신은 그 자리에 남고, 하반신을 가까이 대면 끌려가며 합쳐집니다.
    function boxStart(b) {
      const m = M(), d = m.data;
      d.boxX = clamp(P().x, 108, 532);
      d.boxY = g;
      d.cut = 0;
      d.fromX = P().x;
      b.x = d.boxX < 320 ? 460 : 180;
      b.dir = Math.sign(d.boxX - b.x);
      b.forcePose = 'show';
      go('boxTell', 64);
    }

    function cut(b) {
      const m = M(), p = P(), d = m.data;
      const startX = p.x, startY = p.y;
      cine(100, (f, t) => {
        if (t <= 30) {
          p.x = lerp(startX, d.boxX, t / 30);
          p.y = lerp(startY, g, t / 30);
        }
        if (t === 30) { p.hidden = true; f.forcePose = 'yank'; }
        if (t === 34 || t === 49 || t === 64) sound('saw');
        if (t >= 34) d.cut = Math.min(1, (t - 34) / 46);
        if (t === 82) { sound('bang'); quake(8); }
      }, (f) => {
        p.hidden = false;
        const left = d.turn++ % 2 === 0;
        p.x = left ? 115 : 525; p.y = g;
        p.onGround = true; p.dashCd = 0; p.invuln = 45;
        m.upper = { x: left ? 505 : 135, y: g, facing: left ? -1 : 1 };
        f.x = 320; f.y = g; f.forcePose = 'tell';
        d.nextX = m.upper.x + (left ? -62 : 62);
        d.lastX = f.x;
        d.attackX = null; d.warn = 0;
        d.merge = 0;
        say('잠깐, 왜 둘 다 움직여?!', 140);
        go('split', 480);
      });
      m.state = 'cut';
    }

    function merge(b, automatic) {
      const m = M(), d = m.data, p = P(), u = m.upper;
      if (!u) return;
      const a = { x: p.x, y: p.y }, c = { x: u.x, y: u.y };
      const x = (a.x + c.x) / 2, y = Math.min(g, (a.y + c.y) / 2);
      const crush = !automatic && b.x > Math.min(a.x, c.x) &&
        b.x < Math.max(a.x, c.x) && Math.abs(b.y - y) < 60;
      d.crush = crush; d.warn = 0;
      sound('magnet');
      // cine는 임시 상태를 정리하므로 장면용 상반신을 다시 둡니다.
      cine(30, (f, t) => {
        const q = (t / 30) ** 2;
        p.x = lerp(a.x, x, q); p.y = lerp(a.y, y, q);
        m.upper.x = lerp(c.x, x, q); m.upper.y = lerp(c.y, y, q);
        if (t === 24 && crush) {
          sound('crush'); quake(14);
          f.forcePose = 'flat'; f.sq = 0.87;
        }
      }, (f) => {
        m.upper = null; p.hidden = false;
        p.x = x; p.y = y; p.onGround = y >= g;
        p.invuln = 40; p.vy = -3;
        sound('zip'); burst(x, y - 18, '#eaffff', 68);
        if (crush) smack(f, 0.27);
        go('joined', crush ? 112 : 130);
      });
      m.upper = { x: c.x, y: c.y, facing: c.x > a.x ? -1 : 1 };
      m.state = 'merge';
    }

    const saw = {
      enter(b) {
        M().data = { turn: 0 };
        boxStart(b);
      },

      step(b) {
        const m = M(), d = m.data, p = P(), u = m.upper;
        switch (m.state) {
          case 'boxTell':
            if (m.st <= 0) cut(b);
            break;

          case 'split': {
            if (!u) { go('joined', 90); break; }
            if (!p.attack) u.facing = Math.sign(b.x - u.x) || u.facing;
            const n = age() % 180;
            if (n === 1) {
              d.lastX = b.x;
              d.nextX = clamp(u.x + (p.x < u.x ? -56 : 56), 60, 580);
              b.forcePose = 'show';
            }
            if (n <= 65) b.x = lerp(d.lastX, d.nextX, n / 65);
            b.dir = Math.sign(p.x - b.x) || 1;
            if (n === 76) {
              d.attackX = p.x;
              d.warn = 48;
              b.forcePose = 'snap';
            }
            if (d.warn > 0 && --d.warn === 0) {
              const x = d.attackX;
              add({ k: 'saw', x, y: g - 19, life: 22, hit: false, update(o) {
                if (o.t < 12 && !o.hit && hurt(box(x, g - 21, 64, 42), 9, x))
                  o.hit = true;
              } });
              sound('saw');
            }
            const distance = Math.hypot(p.x - u.x, p.y - u.y);
            if (distance < 116 && Math.abs(p.y - u.y) < 55) {
              d.merge++;
              if (d.merge >= 7) { merge(b, false); return; }
            } else d.merge = 0;
            if (m.st <= 0) merge(b, true);
            break;
          }

          case 'joined':
            b.sq = Math.max(0, b.sq - 0.025);
            if (age() > 36) b.forcePose = 'normal';
            if (m.st <= 0) boxStart(b);
            break;
        }
      },
    };

    return { rabbit, hands, saw };
  }

  if (typeof module !== 'undefined') module.exports = factory;
  else root.MAGICIAN_ACTS = factory;
})(this);
