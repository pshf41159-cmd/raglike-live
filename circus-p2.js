/* 서커스 추랑이 — 죽음의 구체와 달빛 아래 마지막 곡예. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const CX = 320, CY = 172, RX = 254, RY = 132;

  // 바닥과 천장이 조금 평평한 철망 구체.
  function rail(a) {
    const shape = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.72);
    return { x: CX + RX * shape(Math.cos(a)), y: CY + RY * shape(Math.sin(a)) };
  }

  function make(ctx) {
    const {
      G, GROUND, clamp, lerp, box,
      sfx, quake, stop, burst, say, go, elapsed, progress,
      add, light, struck, danger, dangerCircle, smack,
      cine, finishBoss, resetPlayer, floorHp,
    } = ctx;

    // ---------- 죽음의 구체 ----------
    function bikePose(b, d, a) {
      const v = rail(a);
      const angle = Math.atan2(CX - v.x, -(CY - v.y));
      d.bike = { x: v.x, y: v.y, rot: angle, dir: d.dir, lift: 0 };
      // 회전한 그림의 중심과 실제 직사각형 판정의 중심을 맞춥니다.
      const h = b.h * 0.5 + 8;
      b.x = v.x + Math.sin(angle) * h;
      b.y = v.y - Math.cos(angle) * h + b.h / 2;
      b.rot = angle;
      b.dir = d.dir;
      b.forcePose = 'balance';
    }

    function road(b, d) {
      const p = G.player;
      d.dir = p.x < 320 ? -1 : 1;
      if (d.round % 2) d.dir *= -1;
      d.startX = d.dir > 0 ? 78 : 562;
      d.endX = d.dir > 0 ? 562 : 78;
      d.open = false;
      d.hit = false;
      d.flipped = false;
      d.star = false;
      d.path = [];
      d.helper = null;
      d.wheelHit = false;

      const a0 = d.dir > 0 ? Math.PI / 2 : Math.PI / 2;
      // 먼저 천장과 벽을 한 바퀴 돌아온 뒤 바닥을 가로지릅니다.
      for (let i = 0; i <= 48; i++) {
        d.path.push(rail(a0 + i / 48 * TAU * d.dir));
      }
      d.path.push({ x: d.startX, y: GROUND - 10 });
      d.path.push({ x: d.endX, y: GROUND - 10 });
      bikePose(b, d, a0);
      go('roadTell', 62);
      sfx('rev');
      if (d.round % 2 === 0) say('야!! 내 거야! 내놔!', 86);
      else say('앙코르! 앙코르!', 86, '#ffd77d');
    }

    function summon(d) {
      if (G.cx.light !== 'boss' || d.helper) return;
      d.helper = add({
        k: 'helperBike', x: d.endX, y: GROUND - 19,
        dir: -d.dir, mode: 'tell', hit: false, age: 0,
        rot: 0, sx: d.endX, sy: GROUND - 19,
      }, 218);
      sfx('horn');
    }

    function overturn(b, d, helper) {
      if (d.flipped) return;
      d.flipped = true;
      d.star = false;
      d.open = true;
      d.round++;
      d.cracks = Math.min(5, d.cracks + 1);
      d.fallX = clamp(b.x, 55, 585);
      d.fallY = b.y;
      if (d.helper) d.helper.dead = true;
      d.helper = null;
      d.path = [];
      d.bike = null;
      b.forcePose = 'fall';
      sfx('clang');
      sfx('crack');
      smack(helper ? 0.21 : 0.25);
      go('bikeFlip', 38);
    }

    function helperStep(b, d) {
      const o = d.helper;
      if (!o || o.dead) return;
      o.age++;
      if (o.mode === 'tell') {
        o.rot = Math.sin(o.age * 0.3) * 0.06;
        if (o.age >= 52) {
          o.mode = 'drive';
          o.age = 0;
          sfx('horn');
        }
        return;
      }
      if (o.mode === 'drive') {
        o.x += o.dir * 4.5;
        o.rot = 0;
        if (struck(o, box(o.x, o.y - 8, 63, 49))) {
          o.mode = 'return';
          o.age = 0;
          o.sx = o.x;
          o.sy = o.y;
          o.life = o.t + 50;
          sfx('clang');
          stop(4);
          return;
        }
        danger(o, box(o.x, o.y - 5, 54, 36), 12, o.x);
        if (o.x < 30 || o.x > 610 || o.hit) o.dead = true;
        return;
      }
      if (o.mode === 'return') {
        const q = clamp(o.age / 27, 0, 1);
        o.x = lerp(o.sx, b.x, q);
        o.y = lerp(o.sy, b.y - b.h / 2, q) - Math.sin(q * Math.PI) * 65;
        o.rot += 0.36;
        if (q >= 1) overturn(b, d, true);
      }
    }

    function groundBike(b, d, x, lift) {
      d.bike = { x, y: GROUND - 5, rot: 0, dir: d.dir, lift };
      b.x = x;
      b.y = GROUND - 20 - lift * 8;
      b.rot = -d.dir * lift * 0.22;
      b.dir = d.dir;
      b.forcePose = 'balance';
    }

    const globe = {
      enter(b, d) {
        Object.assign(d, { round: 0, cracks: 0, open: false });
        road(b, d);
      },

      hit(b, d) {
        // 먼저 sim.js에서 본체가 맞아도 같은 휘두르기의 앞바퀴 판정을 남깁니다.
        if (G.cx.state === 'wheelie' && d.star) {
          const p = G.player, a = p.attack;
          if (a && a.hit && a.hit.has(b) &&
              a.t >= a.def.wind && a.t < a.def.wind + a.def.active) {
            d.wheelHit = true;
          }
        }
        return true;
      },

      ready(b, d) {
        return d.round >= 3 &&
          (G.cx.state === 'bikeDown' || G.cx.state === 'bikeRest') &&
          elapsed() >= 25;
      },

      step(b, d) {
        const m = G.cx, t = elapsed(), q = progress();
        if (d.helper) helperStep(b, d);
        if (G.state !== 'play') return;
        if (d.flipped && m.state !== 'bikeFlip' && m.state !== 'bikeDown') return;

        if (m.state === 'roadTell') {
          bikePose(b, d, Math.PI / 2);
          if (t === 22) summon(d);
          if (!m.st) go('wallRide', 112);
          return;
        }

        if (m.state === 'wallRide') {
          const a = Math.PI / 2 + q * TAU * d.dir;
          bikePose(b, d, a);
          if (t % 12 === 0) sfx('engine', t / 112, (b.x - 320) / 270);
          if (t > 8 && t < 104) {
            dangerCircle(d, b.x, b.y - b.h / 2, 26, 12);
          }
          if (!m.st) {
            d.fromX = b.x;
            d.fromY = b.y;
            go('bikeApproach', 43);
            sfx('skid');
          }
          return;
        }

        if (m.state === 'bikeApproach') {
          groundBike(b, d, lerp(d.fromX, d.startX, q), q);
          if (t === 8 && !d.helper) summon(d);
          if (!m.st) {
            d.hit = false;
            d.star = true;
            sfx('ding');
            go('wheelie', 74);
          }
          return;
        }

        if (m.state === 'wheelie') {
          const x = lerp(d.startX, d.endX, q);
          groundBike(b, d, x, 1);
          if (t % 13 === 0) sfx('engine', 1, (x - 320) / 270);
          const wheel = box(x + d.dir * 22, GROUND - 40, 55, 57);
          if (d.wheelHit || struck(d.bikeKey || (d.bikeKey = {}), wheel)) {
            overturn(b, d, false);
            return;
          }
          if (t >= 6) danger(d, box(x, GROUND - 28, 56, 48), 16, x);
          if (!m.st) {
            d.star = false;
            d.round++;
            d.open = true;
            d.path = [];
            d.bike = null;
            b.rot = 0;
            b.y = GROUND;
            b.forcePose = 'bow';
            sfx('skid');
            go('bikeRest', 52);
          }
          return;
        }

        if (m.state === 'bikeFlip') {
          b.x = d.fallX;
          b.y = lerp(d.fallY, GROUND, q) - Math.sin(q * Math.PI) * 60;
          b.rot = q * TAU;
          b.forcePose = 'fall';
          if (!m.st) {
            b.rot = 0;
            b.y = GROUND;
            b.forcePose = 'down';
            quake(9);
            sfx('thud');
            go('bikeDown', 118);
          }
          return;
        }

        if (m.state === 'bikeDown' || m.state === 'bikeRest') {
          b.y = GROUND;
          b.rot = 0;
          b.forcePose = m.st > 28 ? 'down' : 'hurt';
          if (!m.st && (b.hp > floorHp(b) || d.round < 3)) {
            if (d.helper) d.helper.dead = true;
            d.bikeKey = {};
            road(b, d);
          }
        }
      },
    };

    // ---------- 마지막 곡예 ----------
    // 세 번의 반동. 다음 물건은 현재 라그 위치를 기준으로 한 번만 정합니다.
    const ORDER = ['moonRing', 'swing', 'moonRing'];

    function nextDevice(d) {
      const p = G.player;
      const first = d.index === 0;
      const dir = p.x < 320 ? 1 : -1;
      const x = clamp(p.x + dir * (first ? 35 : 27), 75, 565);
      const y = first ? GROUND - 92 : p.y - 159;
      d.device = add({
        k: ORDER[d.index], x, y, startY: y,
        r: 24, beat: first ? 44 : 30,
        index: d.index, dir,
      }, first ? 92 : 77);
      d.beat = d.device.beat;
      d.beatFlash = 0;
      go('climb', first ? 92 : 77);
    }

    function startClimb(b, d) {
      const m = G.cx;
      m.objs = [];
      m.hush = true;
      d.index = 0;
      d.device = null;
      d.perfect = 0;
      d.plungeHit = false;
      d.hit = false;
      d.open = false;
      d.star = false;
      d.meteorX = clamp(G.player.x, 90, 550);
      d.meteorY = 40;   // 유성은 처음부터 화면 위쪽에 보입니다.
      b.x = d.meteorX;
      b.y = d.meteorY;
      b.forcePose = 'roll';
      b.rot = 0;
      m.hidden = false;
      nextDevice(d);
    }

    function rebound(b, d, o) {
      const p = G.player;
      const perfect = Math.abs(o.t - o.beat) <= 6;
      o.dead = true;
      d.device = null;
      d.index++;
      if (perfect) d.perfect++;
      p.attack = null;
      p.attackBuf = 0;
      p.plunge = false;
      p.onGround = false;
      p.vy = perfect ? -11.2 : -9.7;
      p.vx *= 0.3;
      p.padT = 36;
      p.jumps = 0;
      p.dashCd = 0;
      p.invuln = Math.max(p.invuln, 12);
      sfx('chime', d.index - 1);
      burst(o.x, o.y, perfect ? 66 : 42, perfect ? '#fff9ce' : '#ffe083');
      stop(3);
      if (d.index < ORDER.length) {
        nextDevice(d);
        return;
      }

      d.launchY = p.y;
      d.meteorX = clamp(p.x, 50, 590);
      d.meteorY = p.y - 245;
      b.x = d.meteorX;
      b.y = d.meteorY;
      d.star = false;
      go('meet', 22);
    }

    function miss(b, d) {
      const m = G.cx, p = G.player;
      if (d.device) d.device.dead = true;
      d.device = null;
      d.star = false;
      d.hit = false;
      d.open = false;
      d.meteorX = clamp(p.x, 44, 596);
      d.meteorY = Math.min(p.y - 155, -m.camY + 25);
      b.x = d.meteorX;
      b.y = d.meteorY;
      b.forcePose = 'roll';
      b.rot = 0;
      go('meteorTell', 55);
    }

    function ending(b, d, fromSky) {
      const m = G.cx, p = G.player;
      const bx = b.x, by = b.y, px = p.x, py = p.y, cam = m.camY;
      const landX = clamp(bx, 195, 445);
      const ragX = landX < 320 ? landX + 105 : landX - 105;
      d.star = false;
      d.device = null;
      d.fromSky = fromSky;
      d.landX = landX;
      d.ragX = ragX;
      m.hush = true;
      m.hidden = false;
      light('rag', true);
      p.vx = p.vy = 0;
      b.rot = 0;
      b.forcePose = 'hurt';
      G.fx = [];
      sfx('silence');
      cine('ending', 464, (f, t) => {
        if (t <= 38) {
          // 완전히 멈춘 한 컷.
          p.x = px;
          p.y = py;
          f.x = bx;
          f.y = by;
          m.camY = cam;
          return;
        }

        if (t === 39) {
          sfx('finalBoom');
          quake(23);
          burst(bx, by - 25, 150, '#fff2b2');
        }
        if (t <= 95) {
          const q = (t - 38) / 57;
          f.x = lerp(bx, landX, q);
          f.y = lerp(by, GROUND, q * q);
          f.rot = q * TAU * 2;
          f.forcePose = 'fall';
          p.x = lerp(px, ragX, q);
          p.y = lerp(py, GROUND, q * q) - Math.sin(q * Math.PI) * 35;
          m.camY = cam * (1 - q * q);
          if (t === 46) say('어… 조명… 어디 갔어…', 97);
        }
        if (t === 95) {
          f.y = GROUND;
          f.x = landX;
          f.rot = 0;
          f.dir = 1;
          f.forcePose = 'down';
          resetPlayer(p, ragX);
          p.facing = Math.sign(landX - ragX);
          m.camY = 0;
          quake(20);
          sfx('thud');
          burst(landX, GROUND - 10, 110, '#ffcb80');
        }
        if (t === 155) say('박수… 더… 쳐 줘…', 104);
        if (t === 218) sfx('breath');
        if (t === 249) sfx('cricket');
        if (t === 285) sfx('click');
        if (t === 302) {
          m.hidden = true;
          resetPlayer(p, 320);
        }
        if (t === 328) sfx('click');
        if (t === 369) sfx('hat');
        if (t === 395) {
          sfx('stamp');
          quake(11);
        }
      }, finishBoss);
    }

    const final = {
      enter(b, d) {
        const m = G.cx;
        Object.assign(d, {
          index: 0, perfect: 0, attempts: 0,
          finishHits: 0, lastPogo: -100, lastSkill: -100,
          star: false, open: false, plungeHit: false,
        });
        m.hush = true;
        light('boss', true);
        b.x = 430;
        b.y = GROUND;
        b.forcePose = 'cheer';
        say('아무도 성공 못 한 마지막 곡예다. 이거 맞고 살아남으면 인정해 줄게!', 176);
        go('moonShow', 180);
      },

      hit(b, d) {
        const s = G.cx.state;
        return s === 'star' || s === 'meteorRest';
      },

      step(b, d) {
        const m = G.cx, p = G.player, t = elapsed(), q = progress();
        const target = Math.max(0, 212 - p.y);
        m.camY += (target - m.camY) * 0.18;
        if (d.beatFlash > 0) d.beatFlash--;

        if (m.state === 'moonShow') {
          if (t > 100) {
            const k = (t - 100) / 80;
            b.y = GROUND - 440 * k * k;
            b.rot = k * TAU;
            b.forcePose = 'roll';
          }
          if (!m.st) startClimb(b, d);
          return;
        }

        if (m.state === 'climb') {
          const o = d.device;
          if (!o || o.dead || !m.st) {
            miss(b, d);
            return;
          }
          o.y = o.startY + o.t * (o.index === 0 ? 0.92 : 1.05);
          if (o.t === o.beat) {
            sfx('drum', d.index);
            d.beatFlash = 10;
          }
          d.beat = o.beat - o.t;
          b.x = d.meteorX;
          b.y = Math.min(p.y - 125, b.y + 1.2);
          b.rot += 0.12;
          d.meteorY = b.y;
          const rect = box(o.x, o.y, o.k === 'swing' ? 78 : 58, 56);
          if (struck(o, rect)) {
            if (o.t < o.beat - 6) sfx('drum', d.index);
            rebound(b, d, o);
          }
          return;
        }

        if (m.state === 'meet') {
          b.x = d.meteorX;
          b.y = lerp(d.launchY - 245, d.launchY + 4, q);
          b.rot += 0.24;
          d.meteorY = b.y;
          if (!m.st) {
            d.star = true;
            d.plungeHit = false;
            sfx('ding');
            go('star', 43);
          }
          return;
        }

        if (m.state === 'star') {
          b.x = d.meteorX;
          b.y = d.launchY + 4 + t * 0.5;
          b.rot += 0.05;
          d.meteorY = b.y;
          // 엔진이 먼저 밟기를 처리한 경우와 별의 윗부분을 찍은 경우.
          const dx = Math.abs(p.x - b.x);
          const top = b.y - b.h;
          const direct = p.plunge && !p.onGround && p.vy > 0 &&
            dx <= b.w / 2 + 13 && p.y >= top - 25 && p.y <= top + 16;
          if (d.plungeHit || direct) {
            ending(b, d, true);
            return;
          }
          if (!m.st) miss(b, d);
          return;
        }

        if (m.state === 'meteorTell') {
          b.x = d.meteorX;
          b.y = d.meteorY;
          b.rot += 0.12;
          if (t === 10 || t === 30) sfx('drum', 0);
          if (!m.st) {
            d.dropY = b.y;
            go('meteorFall', Math.max(34, Math.ceil((GROUND - b.y) / 10)));
          }
          return;
        }

        if (m.state === 'meteorFall') {
          b.y = lerp(d.dropY, GROUND, q * q);
          b.x = d.meteorX;
          b.rot += 0.33;
          dangerCircle(d, b.x, b.y - 30, 33, 18);
          if (!m.st) {
            b.y = GROUND;
            b.rot = 0;
            b.forcePose = 'down';
            d.open = true;
            d.attempts++;
            d.finishHits = 0;   // 이번에 떨어진 유성을 친 것만 셉니다
            sfx('crash');
            burst(b.x, GROUND - 8, 85, '#ff9354');
            quake(11);
            go('meteorRest', 155);
          }
          return;
        }

        if (m.state === 'meteorRest') {
          b.y = GROUND;
          b.rot = 0;
          b.forcePose = 'down';
          // 링과 별을 건너뛰지 못하게, 세 번 떨어진 뒤부터 평타로 끝낼 수 있습니다.
          if (d.finishHits >= 4 && d.attempts >= 3) {
            ending(b, d, false);
            return;
          }
          if (!m.st) {
            d.open = false;
            b.forcePose = 'cheer';
            go('moonRetry', 70);
          }
          return;
        }

        if (m.state === 'moonRetry') {
          b.y = GROUND - 440 * q * q;
          b.rot = q * TAU;
          if (!m.st) startClimb(b, d);
        }
      },
    };

    return { globe, final };
  }

  Object.assign(make, { rail, CX, CY, RX, RY });
  if (typeof module !== 'undefined') module.exports = make;
  else root.CIRCUS_P2 = make;
})(this);
