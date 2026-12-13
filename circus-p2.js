/* 서커스 추랑이 2페이즈: 외줄 결투, 죽음의 구체, 마지막 '네가 단장'.
   규칙만 담당합니다. 그림은 circus-view.js가 m.d를 읽어 그립니다. */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;
  const ROPE_Y = 252, RAG_X = 252, BOSS_X = 392;
  const GLOBE = { x: 320, y: 170, r: 148 };
  const SLOT = [230, 320, 410], BARREL_Y = 286, BW = 58, BH = 66;
  const FW_BTN = { x: 36, y: 318, w: 132, h: 30 };
  const PICK_BTN = { x: 472, y: 318, w: 132, h: 30 };

  function acts(ctx) {
    const {
      G, rng, GROUND, clamp, lerp, dist, sfx, quake, stop, burst, say, bubble, hint,
      hurt, smack, floorHp, setState, advance, transition, finishBoss,
    } = ctx;
    const M = () => G.cx;
    const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    const edgeOf = (input, d, key, taps) => {
      const now = !!input[key], edge = (now && !d[taps]) || !!(input.taps && input.taps.has(key));
      d[taps] = now;
      return edge;
    };

    // ---------- 외줄 결투 ----------
    const rope = {
      enter(b, d) {
        const m = M(), p = G.player;
        m.hidden = true;
        m.rope = true;
        m.netCut = true;
        p.hidden = true;
        p.x = RAG_X;
        Object.assign(d, {
          y: ROPE_Y, ragX: RAG_X, bossX: BOSS_X, th: 0.06, w: 0, bth: -0.04, bw: 0, ext: 0,
          charge: 0, swing: 0, power: 0, stomp: 0, prevJump: true, arm: 0, next: 170,
          stagger: 0, wind: 0, fall: null,  // 2026-12-14 사용자 "너무 어려워"로 완화
        });
        say('줄 위에선 먼저 떨어지는 쪽이 광대야!', 110);
      },
      step(b, d, input) {
        const m = M(), p = G.player, mouse = m.mouse;
        p.x = RAG_X;
        p.y = ROPE_Y;
        p.vx = p.vy = 0;
        p.facing = 1;
        p.hidden = true;
        b.x = BOSS_X;
        b.y = ROPE_Y;
        const jump = edgeOf(input, d, 'jump', 'prevJump');
        if (d.fall) {
          d.fall.t++;
          if (d.fall.t >= 80) {
            if (d.fall.who === 'rag') { d.th = 0; d.w = 0; } else { d.bth = 0; d.bw = 0; d.stagger = 0; d.arm = 0; d.next = 130; }
            d.fall = null;
          }
          if (b.hp <= floorHp(b) && !d.fall) advance();
          return;
        }
        hint('마우스를 멀리 = 장대를 뻗어 안정 · 눌렀다 놓으면 휘두르기 · 스페이스: 줄 쿵 밟기');
        const gathering = (mouse.down || !!input.attack) && d.stomp === 0 && d.swing === 0;
        const reach = gathering ? 0 : clamp(Math.abs(mouse.x - RAG_X) / 150, 0, 1);
        d.ext += (reach - d.ext) * 0.16;
        if (m.t % 50 === 0) d.wind = (rng() - 0.5) * 0.0008;
        const keys = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        const lean = (gathering ? 0 : clamp((mouse.x - RAG_X) / 160, -1, 1) * 0.0006 * d.ext) + keys * 0.0012;
        // 장대를 뻗으면 저절로 바로 섭니다.
        let accel = Math.sin(d.th) * 0.0009 * (1.5 - d.ext) - d.th * 0.0022 * d.ext + d.wind * (1.5 - d.ext) + lean;
        if (gathering) {
          accel = d.wind - d.th * 0.0004 + Math.sin(m.t * 0.23) * 0.0007;   // 모으는 중엔 흔들리되 넘어지진 않게
          if (d.charge === 0) sfx('creak', 1);
          d.charge = Math.min(60, d.charge + 1);
        }
        d.w = (d.w + accel) * (0.984 - d.ext * 0.032);
        d.th += d.w;

        if (!gathering) {
          if (d.charge >= 10 && d.swing === 0 && d.stomp === 0) { d.swing = 20; d.power = d.charge; sfx('swish'); }
          d.charge = 0;
        }
        if (d.swing > 0) {
          d.swing--;
          if (d.swing === 10) {
            if (d.stagger > 0) {
              sfx('crack');
              burst(BOSS_X, ROPE_Y - 34, 86);
              quake(14);
              stop(7);
              smack(0.1 + d.power * 0.001);
              d.stagger = Math.max(1, d.stagger - 30);
              bubble(BOSS_X, ROPE_Y - 96, '아야야!', 50);
            } else {
              sfx('bonk');
              burst(BOSS_X - 30, ROPE_Y - 34, 40);
              smack(d.arm > 0 ? 0.075 : 0.05);
              d.bw += d.arm > 0 ? 0.022 : 0.01;
            }
            d.w += 0.004;
          }
        }

        // 쿵 밟기: 착지하는 순간 줄이 출렁입니다.
        if (jump && d.stomp === 0 && !gathering && d.swing === 0) { d.stomp = 26; sfx('hop'); }
        if (d.stomp > 0) {
          d.stomp--;
          p.y = ROPE_Y - Math.sin((26 - d.stomp) / 26 * Math.PI) * 30;
          if (d.stomp === 0) {
            sfx('thump');
            sfx('twang');
            quake(9);
            if (d.arm > 0 && d.stagger === 0) {
              d.arm = 0;
              d.stagger = 150;
              d.bw += (d.bth < 0 ? -1 : 1) * 0.04;
              sfx('wobble');
              say('흔들지 마! 흔들지 말랬지!', 90);
            } else {
              d.w += (rng() - 0.5) * 0.018;
              d.bw += (rng() - 0.5) * 0.02;
            }
          }
        }

        // 추랑이의 균형과 공격
        if (d.stagger > 0) {
          d.stagger--;
          d.bw = (d.bw + Math.sin(d.bth) * 0.0012 - d.bth * 0.0012) * 0.962;
        } else {
          d.bw = (d.bw - d.bth * 0.0065 + (rng() - 0.5) * 0.0022) * 0.93;
          if (d.arm === 0) {
            if (--d.next <= 0) {
              d.arm = 80;
              bubble(BOSS_X, ROPE_Y - 96, '받아라~!', 60);
              sfx('gather');
            }
          } else {
            d.arm--;
            d.bw += Math.sin(m.t * 0.3) * 0.0022;
            if (d.arm === 0) {
              sfx('swish');
              if (d.ext > 0.6 && !gathering) {
                d.w += (rng() < 0.5 ? -1 : 1) * 0.008;
                bubble(RAG_X, ROPE_Y - 90, '버텼다!', 40, '#aef7e6');
              } else {
                d.w += (rng() < 0.5 ? -1 : 1) * 0.026;
                sfx('punch');
                hurt(7, BOSS_X);
              }
              d.next = 180 + Math.floor(rng() * 70);
            }
          }
        }
        d.bth += d.bw;

        if (Math.abs(d.th) > 1.05) {
          d.fall = { who: 'rag', t: 0, side: Math.sign(d.th) };
          d.charge = d.swing = d.stomp = 0;
          sfx('fall');
          hurt(10, BOSS_X);
          say('하하! 광대가 매달렸네~', 80);
        } else if (Math.abs(d.bth) > 1.05) {
          d.fall = { who: 'boss', t: 0, side: Math.sign(d.bth) };
          sfx('fall');
          quake(14);
          smack(0.12);
          say('어어어?!', 80);
        }
        if (!d.fall && b.hp <= floorHp(b)) advance();
      },
    };

    // ---------- 죽음의 구체 ----------
    // 궤도는 구의 큰 원입니다. 앞의 셋은 가로, 뒤의 셋은 세로로 돕니다.
    const ORBITS = [-0.55, 0.05, 0.62].map((a) => ({ u: [1, 0, 0], v: [0, Math.sin(a), Math.cos(a)] }))
      .concat([0.25, 1.3, 2.35].map((f) => ({ u: [0, 1, 0], v: [Math.cos(f), 0, Math.sin(f)] })));

    function orbitPoint(o, th) {
      const c = Math.cos(th), s = Math.sin(th);
      return [0, 1, 2].map((i) => GLOBE.r * (o.u[i] * c + o.v[i] * s));
    }

    // 사람이 돌린 만큼 진짜가 타는 철망이 돌아갑니다.
    function turned(q, yaw, pitch) {
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const x = q[0] * cy + q[2] * sy, z = -q[0] * sy + q[2] * cy;
      return [x, q[1] * cp + z * sp, -q[1] * sp + z * cp];
    }

    function bikePos(d, bike) {
      let q = orbitPoint(ORBITS[bike.orbit], bike.th);
      if (bike.real) q = turned(q, d.yaw, d.pitch);
      return q;
    }

    const globe = {
      enter(b, d) {
        const m = M(), p = G.player;
        m.hidden = true;
        m.globe = true;
        p.x = 244;
        const real = Math.floor(rng() * 6);
        Object.assign(d, {
          ball: GLOBE, yaw: 0, pitch: 0, turnT: 0, last: null, crashCd: 60, left: 5, ride: null, run: null, rams: 0, ramCd: 0, prevJump: true,
          bikes: ORBITS.map((o, i) => ({ orbit: i, th: i * TAU / 6 + 0.4, speed: (i % 2 ? -1 : 1) * (0.017 + i * 0.0012), real: i === real, alive: true, x: 0, y: 0, z: 0, ang: 0 })),
        });
        say('여섯 대 중에 진짜를 찾아보시지!', 110);
      },
      step(b, d, input) {
        const m = M(), p = G.player, mouse = m.mouse;
        b.x = 320;
        b.y = GROUND;
        if (m.state === 'start') setState('spin');
        if (m.state === 'spin') {
          p.x = clamp(p.x, 214, 426);
          if (mouse.down) {
            if (d.last) {
              const dx = mouse.x - d.last.x, dy = mouse.y - d.last.y;
              d.yaw += dx * 0.012;
              d.pitch += dy * 0.012;
              if (Math.abs(dx) + Math.abs(dy) > 1.5) {
                if (d.turnT === 0) sfx('turn');
                d.turnT = 34;
              }
            }
            d.last = { x: mouse.x, y: mouse.y };
          } else d.last = null;
          if (d.turnT > 0) d.turnT--;
          if (d.crashCd > 0) d.crashCd--;
          let real = null;
          for (const bike of d.bikes) {
            if (!bike.alive) continue;
            bike.th += bike.speed;
            const q = bikePos(d, bike), prev = { x: bike.x, y: bike.y };
            bike.x = GLOBE.x + q[0];
            bike.y = GLOBE.y + q[1];
            bike.z = q[2];
            bike.ang = Math.atan2(bike.y - prev.y, bike.x - prev.x);
            bike.q = q;
            if (bike.real) real = bike;
          }
          // 앞쪽을 지나는 오토바이는 라그를 칩니다.
          for (const bike of d.bikes) {
            if (bike.alive && bike.z > -40 && Math.abs(bike.x - p.x) < 18 && Math.abs(bike.y - (p.y - 20)) < 24) {
              if (hurt(9, bike.x)) sfx('horn');
            }
          }
          if (real && d.turnT > 0 && d.crashCd === 0) {
            const hit = d.bikes.find((o) => o.alive && !o.real && Math.hypot(o.q[0] - real.q[0], o.q[1] - real.q[1], o.q[2] - real.q[2]) < 30);
            if (hit) {
              hit.alive = false;
              d.left--;
              d.crashCd = 46;
              sfx('screech');
              sfx('crash');
              burst(hit.x, hit.y, 74, '#ff8a3d');
              quake(13);
              stop(7);
              smack(0.066);
              bubble(hit.x, hit.y - 24, '콰광!', 40, '#ffd45e');
            }
          }
          if (m.t % 16 === 0) sfx('engine', d.left + 1, real ? (real.x - 320) / 200 : 0);
          hint(m.st > 420 && d.left === 5 ? '진짜는 눈을 깜빡이는 한 대! 구체를 끌어 가짜에 부딪치게 해' : '구체를 마우스로 끌어 진짜의 길을 가짜 앞으로!');
          if (d.left <= 0) {
            d.drop = real ? { x: real.x, y: real.y } : { x: 320, y: 170 };
            m.hint = null;
            sfx('screech');
            setState('drop');
          }
        } else if (m.state === 'drop') {
          const t = m.st, q = clamp(t / 40, 0, 1);
          p.x = clamp(p.x, 214, 426);
          d.bikeAt = { x: lerp(d.drop.x, 300, q), y: lerp(d.drop.y, GROUND - 14, q * q) };
          if (t === 40) {
            sfx('crash');
            quake(15);
            d.run = { x: 390, y: 0, vy: 0, vx: 1.6 };
            say('내 오토바이! 그거 할부 안 끝났어!', 100);
          }
          if (t >= 70) {
            d.ride = { x: 250, vx: 0, dir: 1 };
            sfx('horn');
            setState('ride');
          }
        } else if (m.state === 'ride') {
          const ride = d.ride, run = d.run;
          hint('A · D (← →)로 오토바이를 몰아 힘껏 들이받아!');
          ride.vx = clamp((ride.vx + ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * 0.27) * 0.975, -6.5, 6.5);
          ride.x += ride.vx;
          if (ride.x < 204 || ride.x > 436) {
            ride.x = clamp(ride.x, 204, 436);
            if (Math.abs(ride.vx) > 2) { sfx('bonk'); quake(6); }
            ride.vx *= -0.55;
          }
          if (Math.abs(ride.vx) > 0.3) ride.dir = Math.sign(ride.vx);
          if (m.t % 12 === 0 && Math.abs(ride.vx) > 1) sfx('engine', 1, (ride.x - 320) / 200);
          // 도망치는 추랑이: 벽에 몰리면 뛰어넘습니다.
          if (d.ramCd > 0) d.ramCd--;
          const gap = run.x - ride.x;
          if (run.y === 0 && d.ramCd === 0) {
            if (Math.abs(gap) < 96) run.vx = Math.sign(gap || 1) * 1.9;
            if ((run.x < 222 && run.vx < 0) || (run.x > 418 && run.vx > 0)) {
              run.vx = -run.vx;
              if (Math.abs(gap) < 120) { run.vy = -7.2; sfx('hop'); }
            }
          }
          run.x = clamp(run.x + run.vx, 214, 426);
          run.vy += 0.34;
          run.y = Math.min(0, run.y + run.vy);
          if (run.y === 0) run.vy = 0;
          if (d.ramCd === 0 && Math.abs(ride.x - run.x) < 32 && Math.abs(ride.vx) > 2.8 && run.y > -26) {
            d.rams++;
            d.ramCd = 70;
            run.vx = Math.sign(ride.vx) * 3.4;
            run.vy = -6;
            run.y = -1;
            sfx('crash');
            sfx('horn');
            burst(run.x, GROUND - 26, 90);
            quake(16);
            stop(9);
            smack(0.06);
            say('으아아! 빵빵 하지 마!', 70);
            if (d.rams >= 2) setState('done');
          }
          p.x = ride.x;
          p.y = GROUND - 16;
          p.vx = p.vy = 0;
          p.facing = ride.dir;
        } else if (m.state === 'done') {
          p.x = d.ride.x;
          p.y = GROUND - 16;
          p.vx = p.vy = 0;
          d.run.x = clamp(d.run.x + d.run.vx * 0.5, 214, 426);
          d.run.vy += 0.34;
          d.run.y = Math.min(0, d.run.y + d.run.vy);
          if (m.st >= 50) advance();
        }
      },
    };

    // ---------- 마지막: 네가 단장 ----------
    const bySlot = (d, slot) => d.barrels.find((o) => o.slot === slot);
    const rect = (o) => ({ x: o.x - BW / 2, y: o.y - BH, w: BW, h: BH });
    const loaded = (d) => d.barrels.filter((o) => o.bomb).length;

    function fresh(d) {
      d.barrels = [0, 1, 2].map((slot) => ({ slot, x: SLOT[slot], y: BARREL_Y, lift: 0, bomb: false }));
      d.drag = null;
      d.swaps = 0;
      d.look = 0;
      d.uses = 0;
      d.full = 0;
    }

    function choose(b, d) {
      const m = M(), empty = d.barrels.filter((o) => !o.bomb);
      m.hint = null;
      d.look = 0;
      d.drag = null;
      for (const o of d.barrels) o.x = SLOT[o.slot];
      if (empty.length) {
        d.pick = d.barrels.indexOf(empty[Math.floor(rng() * empty.length)]);
        setState('caught');
      } else {
        d.pick = Math.floor(rng() * 3);
        transition('ending');
      }
    }

    const final = {
      enter(b, d) {
        const m = M(), p = G.player;
        p.x = 110;
        p.facing = 1;
        b.x = 520;
        b.forcePose = 'clap';
        fresh(d);
        Object.assign(d, { slots: SLOT, y: BARREL_Y, w: BW, h: BH, fwBtn: FW_BTN, pickBtn: PICK_BTN, hat: 0, pick: -1, stage: {} });
        sfx('whoosh');
      },
      step(b, d) {
        const m = M(), p = G.player, mouse = m.mouse, t = m.st;
        p.x = 110;
        p.y = GROUND;
        p.vx = p.vy = 0;
        b.x = 520;
        b.y = GROUND;
        if (m.state === 'start') {
          d.hat = clamp(t / 46, 0, 1);
          if (t === 46) { sfx('hat'); sfx('cheer', 3); }
          if (t === 56) say('그, 그래! 마지막 승부다. 네가 섞어.', 80);
          if (t === 140) say('내가 빈 통을 고르면 내가 사는 거야!', 100);
          if (t >= 150) setState('play');
          return;
        }
        d.hat = 1;
        if (m.state === 'caught') {
          const o = d.barrels[d.pick];
          if (t === 1) { say('내가 다 봤지롱! 여기가 빈 통!', 90); b.forcePose = 'cheer'; }
          if (t > 40) o.lift = Math.min(58, (t - 40) * 5);
          if (t === 70) {
            sfx('punch');
            sfx('giggle');
            hurt(22, b.x);
            m.marks.push({ x: 140 + rng() * 360, y: 100 + rng() * 130, t: 600, rot: rng() - 0.5 });
            quake(10);
          }
          if (t >= 140) {
            fresh(d);
            b.forcePose = 'clap';
            say('처음부터 다시! 이번에도 볼 거야~', 90);
            setState('play');
          }
          return;
        }

        const count = loaded(d);
        if (d.look > 0) {
          d.look--;
          b.forcePose = 'tell';
          b.dir = 1;   // 불꽃 쪽(오른쪽 끝)을 봅니다.
          if (d.look === 0) { b.forcePose = 'clap'; b.dir = -1; bubble(b.x, b.y - 92, '…방금 뭐 했어?', 60); }
        } else {
          b.forcePose = 'clap';
          b.dir = -1;
        }

        if (mouse.click && inRect(mouse, FW_BTN) && d.look === 0) {
          d.uses++;
          d.look = Math.max(110, 200 - d.uses * 24);
          sfx('click');
          sfx('firework', 0, 0.8);
          bubble(p.x, p.y - 76, '저기 봐!', 60, '#aef7e6');
          say('어? 어디, 어디?', 60);
        } else if (mouse.click && inRect(mouse, PICK_BTN)) {
          if (!count) bubble(b.x, b.y - 92, '아직 아무것도 안 넣었잖아!', 70);
          else { sfx('click'); choose(b, d); return; }
        } else if (mouse.click && !d.drag) {
          const o = d.barrels.find((x) => inRect(mouse, rect(x)));
          if (o) d.drag = { i: d.barrels.indexOf(o), x0: mouse.x, moved: false };
        }

        if (d.drag) {
          const o = d.barrels[d.drag.i];
          if (mouse.down) {
            if (Math.abs(mouse.x - d.drag.x0) > 16) d.drag.moved = true;
            if (d.drag.moved) {
              o.x = clamp(mouse.x, SLOT[0], SLOT[2]);
              // 다른 자리에 닿으면 그 통과 자리를 맞바꿉니다.
              const near = SLOT.findIndex((x) => Math.abs(o.x - x) < 24);
              if (near >= 0 && near !== o.slot) {
                const other = bySlot(d, near);
                other.slot = o.slot;
                o.slot = near;
                d.swaps++;
                sfx('drag', 0, (SLOT[near] - 320) / 320);
              }
            }
          } else {
            if (!d.drag.moved && !o.bomb) {
              if (count === 0 || d.look > 0) {
                o.bomb = true;
                o.drop = 14;
                sfx('click');
                sfx('clunk');
              } else {
                bubble(b.x, b.y - 92, '다 보고 있거든?!', 60);
                sfx('what');
              }
            }
            o.x = SLOT[o.slot];
            d.drag = null;
          }
        }
        for (const o of d.barrels) {
          if (d.drag && d.barrels[d.drag.i] === o && d.drag.moved) continue;
          o.x += (SLOT[o.slot] - o.x) * 0.35;
          if (o.drop > 0) o.drop--;
        }

        const n = loaded(d);
        if (n === 3 && d.look === 0 && !d.drag) {
          if (++d.full >= 110) { choose(b, d); return; }
        } else d.full = 0;
        hint(n === 0 ? '통 하나를 클릭해 폭탄 넣기' :
          n === 3 ? '다 넣었다! [골라!] 단추를 눌러' :
            d.look > 0 ? '지금! 남은 통을 클릭해 폭탄 넣기' : '통을 끌어 섞고, [불꽃놀이] 단추로 시선을 돌려');
      },

      // 끝 장면: 추랑이가 고른 통에서 도화선이 올라옵니다.
      ending(b, d, t) {
        const m = M(), p = G.player;
        p.x = 110;
        p.y = GROUND;
        p.vx = p.vy = 0;
        const stage = d.stage, chosen = d.barrels[d.pick];
        if (t < 330) { b.x = lerp(b.x, 490, 0.1); b.y = GROUND; }
        if (t === 1) { b.forcePose = 'cheer'; b.dir = -1; say('내가 다 봤지롱! 여기가 빈 통!', 95); sfx('fanfare'); }
        if (t >= 80 && t < 330) chosen.lift = Math.min(58, (t - 80) * 5);
        if (t === 96) { stage.fuse = true; sfx('fuse'); }
        if (t === 130) { b.forcePose = 'hurt'; bubble(b.x, b.y - 92, '?!', 40); }
        const others = d.barrels.filter((o) => o !== chosen);
        others.forEach((o, i) => {
          if (t >= 150 + i * 28 && t < 330) o.lift = Math.min(58, (t - 150 - i * 28) * 6);
          if (t === 150 + i * 28) { sfx('pop'); sfx('fuse'); }
        });
        if (t === 205) { say('전부…? 이건 사기잖아…!', 80); b.forcePose = 'fall'; }
        if (t === 290) { say('관객 여러분, 이건 연출이 아니—', 60); sfx('murmur'); }
        if (t === 312) m.hush = true;
        if (t === 350) {
          m.line = null;
          stage.boom = t;
          sfx('finalBoom');
          quake(34);
          b.forcePose = 'down';
          burst(320, 250, 260, '#ffb14a');
        }
        if (t === 352) { stage.charred = true; m.hidden = true; b.x = 420; b.y = GROUND; b.rot = 0; }
        if (t === 452) sfx('breath');
        if (t === 480) say('박수… 더…', 80);
        if (t === 566) sfx('roar');
        if (t === 600) { sfx('cricket'); }
        if (t >= 640) stage.hatQ = clamp((t - 640) / 34, 0, 1);
        if (t === 674) { sfx('thud'); sfx('hat'); }
        if (t === 720) { stage.stamp = t; sfx('stamp'); quake(12); }
        if (t >= 830) { m.cine = null; finishBoss(b); }
      },
    };

    return { rope, globe, final };
  }

  if (typeof module !== 'undefined') module.exports = acts;
  else root.CIRCUS_P2 = acts;
})(this);
