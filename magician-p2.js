/* 마술사 추랑이 — 진짜 마술, 마지막 망토와 공연 종료 */
(function (root) {
  'use strict';

  function factory(C) {
    const { G, M, P, GROUND: g, rng, say, sound, quake, stop, burst,
      clamp, lerp, box, overlap, hurt, struck, add, go, age, k,
      hat, signal, send, smack, cine, setAct, settle, clearPlayer,
      cleanup, damageFoe } = C;

    // ---------- 진짜 마술 ----------
    function magicHats(d) {
      const m = M();
      m.hats = [
        hat(105, g, 'up', 0), hat(535, g, 'up', 0),
        hat(240, g, 'up', 1), hat(400, g, 'up', 1),
        hat(320, g, 'up', 2),
        hat(d.side > 0 ? 22 : 618, g - 37, d.side > 0 ? 'right' : 'left', 2),
      ];
    }

    function eraseStart(b) {
      const m = M(), d = m.data;
      d.side = d.side ? -d.side : rng() < 0.5 ? 1 : -1;
      d.round++;
      magicHats(d);
      b.x = d.side > 0 ? 535 : 105;
      b.y = g; b.dir = -d.side; b.forcePose = 'tell';
      d.bank = null; d.star = null; d.flip = 0;
      d.rect = {
        x: clamp(P().x - 80, 22, 458),
        y: d.round % 2 ? 175 : 95,
        w: 160, h: d.round % 2 ? 137 : 145,
        open: false,
      };
      m.holes = [];
      go('draw', 90);
    }

    function erase(b) {
      const m = M(), d = m.data, r = d.rect;
      b.forcePose = 'snap';
      sound('snap'); quake(6);
      r.open = true;
      if (r.y + r.h >= g) m.holes = [{ x: r.x, w: r.w, open: true }];
      // 지워지는 순간에 한 번만 판정합니다.
      hurt(r, 13, r.x + r.w / 2);
      if (!M() || G.state !== 'play') return;
      for (let i = 0; i < 13; i++) {
        const x = r.x + rng() * r.w, y = r.y + rng() * r.h;
        add({ k: 'scrap', x, y, sx: x, sy: y, life: 42, update(o) {
          const q = o.t / 42;
          o.x = lerp(o.sx, b.x, q * q);
          o.y = lerp(o.sy, b.y - 70, q) - Math.sin(q * Math.PI) * 32;
        } });
      }
      go('erased', 104);
    }

    function stealStart(b) {
      const m = M(), d = m.data;
      m.holes = []; d.rect = null;
      b.x = d.round % 2 ? 390 : 250;
      b.dir = Math.sign(P().x - b.x) || -1;
      b.forcePose = 'show';
      d.bank = { n: 0, sum: 0 };
      d.star = null;
      say('더 때려 봐! 전부 내가 가질게!', 148);
      go('steal', 190);
    }

    function store(b, dmg) {
      const d = M().data, s = d.bank;
      if (!s) return;
      s.n++;
      s.sum = Math.min(b.max, s.sum + Math.max(1, dmg));
      sound('miss');
      sound('rise', Math.min(16, s.n));
      add({ k: 'stolenStar', x: b.x, y: b.y - 24, life: 26, update(o) {
        o.y -= 2.5;
        o.x = b.x + Math.sin(o.t / 5) * 16;
      } });
    }

    function turnHat(b) {
      const m = M(), d = m.data;
      if (m.state !== 'aim' || !d.star) return false;
      const saved = d.bank;
      d.bank = null; d.star = null;
      d.flip = 1;
      d.back = { total: saved.sum, n: saved.n, paid: false };
      m.objs = m.objs.filter((o) => o.k !== 'magicStar' && o.kind !== 'magicStar');
      sound('ratchet'); quake(8); stop(5);
      b.forcePose = 'hurt';
      go('pour', 84);
      return true;
    }

    function starHit(b, bx) {
      const m = M(), d = m.data;
      return m.state === 'aim' && !!d.star &&
        overlap(bx, box(d.star.x, d.star.y, 43, 43)) && turnHat(b);
    }

    function spillAttack(b) {
      const m = M(), d = m.data, s = d.bank;
      // 못 뒤집어도 훔친 타격이 조금 새고, 뒤에 때릴 틈이 생깁니다.
      d.bank = null; d.star = null;
      if (s && s.sum) smack(b, Math.min(0.11, s.sum * 0.35 / b.max));
      const h = m.hats[4];
      b.forcePose = 'throw';
      send(h, 'magicStar', 48, (exit, v) => {
        sound('whoosh');
        for (let i = 0; i < 3; i++) {
          add({ k: 'magicStar', x: exit.x + v.x * 24, y: exit.y,
            dir: v.x, wait: i * 18, life: 165, hit: false, update(o) {
              if (o.t <= o.wait) return;
              o.x += o.dir * 6.8;
              if (!o.hit && hurt(box(o.x, o.y, 32, 32), 8, o.x)) o.hit = true;
              return o.x > -30 && o.x < 670;
            } });
        }
      });
      go('leak', 205);
    }

    const magic = {
      transition(b) {
        const m = M(), p = P();
        m.data = { collapse: 0 };
        m.hush = true; m.hatOn = true;
        m.state = 'collapse';
        b.x = 420; b.y = g; b.forcePose = 'bow';
        p.x = 138; p.y = g;
        cine(244, (f, t) => {
          m.data.collapse = t;
          if (t === 1) { sound('collapse'); quake(16); }
          if (t === 76) f.forcePose = 'snap';
          if (t === 92) sound('drySnap');
          if (t === 128) {
            sound('hum'); quake(12); f.forcePose = 'show';
            m.data.halfGone = true;
          }
          if (t === 156) say('…어? 됐네?', 86);
          if (t === 186) sound('laugh');
        }, (f) => {
          f.p2 = true; f.hp = f.max;
          setAct(3);
        });
      },

      enter(b) {
        const m = M();
        m.data = { round: 0, side: 0, bank: null, star: null, flip: 0 };
        m.hush = false;
        eraseStart(b);
      },

      store,
      starHit,

      hit(b, dmg) {
        const m = M(), d = m.data;
        if (d.bank && (m.state === 'steal' || m.state === 'aim')) {
          store(b, Math.max(1, Math.round(dmg / 6)));
          return 0;
        }
        return dmg;
      },

      step(b) {
        const m = M(), d = m.data;
        switch (m.state) {
          case 'draw':
            if (age() === 48) b.forcePose = 'snap';
            if (m.st <= 0) erase(b);
            break;

          case 'erased':
            if (m.st <= 0) {
              m.holes = []; d.rect = null;
              if (P().y > g) { P().y = g; P().vy = 0; }
              stealStart(b);
            }
            break;

          case 'steal':
            if (m.st <= 0 || d.bank.n >= 7 && age() > 65) {
              // 겨누기 시작하면 방향을 고정합니다.
              b.dir = Math.sign(P().x - b.x) || -1;
              b.forcePose = 'throw';
              d.star = { x: b.x - b.dir * 53, y: b.y - 66 };
              sound('ding'); go('aim', 138);
            }
            break;

          case 'aim':
            if (d.star && struck('backStar', box(d.star.x, d.star.y, 43, 43)) &&
                (P().x - b.x) * b.dir < 0) {
              turnHat(b); return;
            }
            if (m.st <= 0) spillAttack(b);
            break;

          case 'pour':
            d.flip = Math.min(1, age() / 20);
            if (!d.back.paid && age() >= 22) {
              d.back.paid = true;
              sound('barrage', d.back.n);
              smack(b, Math.min(0.55, 0.13 + d.back.total / b.max));
            }
            if (m.st <= 0) {
              d.flip = 0; b.forcePose = 'down';
              go('exposed', 132);
            }
            break;

          case 'leak':
          case 'exposed':
            if (m.st <= 0) eraseStart(b);
            break;
        }
      },
    };

    // ---------- 망토 ----------
    function stealSkills() {
      const m = M(), d = m.data, p = P();
      d.icons = [];
      p.hammers.forEach((id, i) => {
        for (let j = 0; j < 2; j++) {
          const key = id + (j ? '2' : '');
          m.stolen[key] = true;
          d.icons.push({ id, key, slot: i, keyName: j ? 'C' : 'X',
            x: 116 + i * 305 + j * 99, y: 220 - j * 45, got: false });
        }
      });
      p.cast = null;
      G.fields = [];
    }

    function entrance(b) {
      const m = M(), d = m.data;
      m.hidden = true;
      d.capeY = 300;
      m.hats = [hat(170, g, 'up', 0), hat(470, 82, 'down', 0)];
      m.hats[0].glow = 60;
      // 바닥 모자는 망토 안쪽 모자와 한 쌍입니다.
      b.forceHide = true;
      go('entrance', 600);
    }

    function inside(b) {
      const m = M(), d = m.data, p = P();
      m.inside = true; m.hidden = false;
      m.hats = []; m.objs = [];
      b.forceHide = false; b.forcePose = 'cling';
      b.x = 320; b.y = 214; b.dir = -1;
      p.x = 470; p.y = 146; p.vy = 2; p.vx = 0;
      p.onGround = false; p.invuln = 50;
      d.hands = [
        { x: 234, y: 242, loose: false },
        { x: 406, y: 242, loose: false },
      ];
      d.which = p.x > 320 ? 1 : 0;
      d.handT = 0; d.finger = 0;
      d.rain = null;
      say('보지 마! 무대 뒤는 보는 거 아니야!', 175);
      go('inside', 720);
    }

    function release(b, index) {
      const m = M(), d = m.data, h = d.hands[index];
      if (h.loose) return;
      h.loose = true;
      d.which = 1 - index;
      d.handT = 0;
      sound('clang'); quake(11); stop(7);
      burst(h.x, h.y, '#ffdf66', 65);
      if (d.hands.every((a) => a.loose)) swallow(b);
    }

    function swallow(b) {
      const m = M(), d = m.data, p = P();
      m.state = 'swallow';
      d.rain = null;
      cine(152, (f, t) => {
        if (t === 1) {
          sound('suck');
          say('괜찮아, 들어간 건 반드시 나오니까.', 144);
          f.forcePose = 'show';
        }
        if (t <= 76) {
          f.x = 320 + Math.sin(t / 4) * 9;
          f.y = lerp(214, 279, t / 76);
          f.sq = Math.min(0.85, t / 90);
        }
        if (t === 76) {
          m.hidden = true; m.inside = false;
          p.x = 270; p.y = g; p.facing = 1; p.onGround = true;
          d.ox = 328;
          m.hats = [hat(500, 80, 'down', 0), hat(d.ox, g, 'up', 0)];
          signal(m.hats[0], 76);
        }
        if (t === 92 || t === 123) sound('bulge');
        if (t === 134) m.hush = true;
      }, (f) => {
        f.sq = 0; f.x = d.ox; f.y = g;
        m.hidden = true; m.hush = true; m.hatOn = false;
        m.hats[1].glow = 90;
        d.exitHits = 0;
        go('exit', 360);
        say('어… 아니… 거긴 내 출구…', 155);
      });
      m.inside = true;
      m.hush = true;
    }

    function ending(b) {
      const m = M(), d = m.data, p = P();
      const x = d.ox;
      m.state = 'ending';
      m.hush = true; m.missing = 8;
      d.end = 1;
      d.crumple = x;
      cine(315, (f, t) => {
        d.end = t;
        if (t === 1) {
          sound('crack'); quake(18);
          m.hidden = false; m.hatOn = false;
          f.forcePose = 'hurt'; f.x = x; f.y = g; f.sq = 0;
          p.x = x - 76; p.y = g; p.facing = 1;
        }
        if (t <= 52) {
          const q = t / 52;
          f.x = x + 102 * q;
          f.y = g - Math.sin(q * Math.PI) * 143;
          f.rot = q * Math.PI * 2;
        }
        if (t === 52) {
          f.rot = 0; f.y = g; f.forcePose = 'down';
          sound('barrage', 12); quake(16);
          burst(f.x, f.y - 26, '#ffe351', 110);
        }
        if (t === 83) say('박수… 아직… 안 끝났는데…', 121);
        if (t === 128) sound('breath');
        if (t === 163) { sound('drop'); d.eyes = true; }
        if (t === 254) { sound('stamp'); quake(12); d.stamp = true; }
      }, (f) => {
        m.done = true;
        clearPlayer();
        f.forcePose = 'down'; f.forceHide = false; f.sq = f.rot = 0;
        const old = G.hitSrc, n = G.fx.length;
        G.hitSrc = 'ghost';
        damageFoe(f, 1e9, 1, 0);
        G.hitSrc = old;
        G.fx = G.fx.filter((e, i) => i < n || e.type !== 'num');   // 9999는 이미 끝 장면에서 그렸습니다
        cleanup();
      });
      m.hush = true; m.missing = 8;
    }

    const cape = {
      enter(b) {
        const m = M();
        m.data = { capeY: 0, icons: [], hands: [], end: 0, ox: 328 };
        b.x = 320; b.y = g; b.forcePose = 'show';
        sound('suck');
        go('cloak', 240);
      },

      inside,

      step(b) {
        const m = M(), d = m.data, p = P();
        switch (m.state) {
          case 'cloak':
            d.capeY = 300 * k();
            m.missing = Math.min(8, Math.floor(age() / 28));
            if (age() === 158) stealSkills();
            if (age() >= 224) m.hush = true;
            if (m.st <= 0) entrance(b);
            break;

          case 'entrance':
            if (age() % 90 === 1) m.hats[0].glow = 45;
            // 오래 망설이면 바닥 입구가 라그 쪽으로 미끄러집니다.
            if (age() > 240) {
              const h = m.hats[0];
              h.x += clamp(p.x - h.x, -1.3, 1.3);
            }
            if (m.st <= 0) {
              const h = m.hats[0];
              h.x = p.x;
              signal(h, 36);
              go('drawIn', 36);
            }
            break;

          case 'drawIn':
            if (m.st <= 0) inside(b);
            break;

          case 'inside': {
            d.handT++;
            for (const icon of d.icons) {
              if (icon.got) continue;
              const y = icon.y + Math.sin((m.t + icon.x) / 20) * 11;
              if (struck('icon' + icon.key, box(icon.x, y, 42, 42))) {
                icon.got = true;
                delete m.stolen[icon.key];
                sound('ding'); burst(icon.x, y, '#9affd5', 42);
              }
            }
            const h = d.hands[d.which];
            const bx = box(h.x, h.y, 62, 57);
            if (d.handT > 30 && struck('hand' + d.which, bx)) {
              const dive = m.dive || p.plunge;
              const above = p.y < h.y + 22 && Math.abs(p.x - h.x) < 55;
              // 일찍 공략하려면 위에서 내리치기. 오래 붙잡으면 손이 내려옵니다.
              if (dive || above || d.handT >= 240) {
                release(b, d.which);
                if (m.cine) return;
              }
            }
            if (d.handT > 180) h.y = Math.min(g - 24, h.y + 0.6);
            if (d.handT >= 480) {
              release(b, d.which);
              if (m.cine) return;
            }
            const n = age() % 165;
            if (n === 25) d.rain = { x: clamp(p.x, 45, 595), warn: 54 };
            if (d.rain && --d.rain.warn <= 0) {
              const x = d.rain.x;
              d.rain = null;
              add({ k: 'scrapFall', x, y: 40, life: 80, hit: false, update(o) {
                o.y += 5.4;
                if (!o.hit && hurt(box(o.x, o.y, 39, 39), 8, o.x)) o.hit = true;
                return o.y < 365;
              } });
            }
            if (m.st <= 0) go('inside', 720);
            break;
          }

          case 'exit': {
            const h = m.hats[1];
            if (age() % 66 === 1) { h.bulge = 24; h.glow = 40; }
            if (struck('lastHat', box(d.ox, g - 14, 62, 42))) {
              ending(b);
              return;
            }
            if (m.st <= 0) {
              // 출구가 멀어졌으면 다시 라그 앞에서 기다립니다.
              d.ox = clamp(p.x + (p.x > 540 ? -1 : 1) * 42, 48, 592);
              h.x = d.ox; h.glow = 65;
              go('exit', 240);
            }
            break;
          }
        }
      },
    };

    return { magic, cape };
  }

  if (typeof module !== 'undefined') module.exports = factory;
  else root.MAGICIAN_P2 = factory;
})(this);
