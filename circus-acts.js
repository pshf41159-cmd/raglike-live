/* 서커스 추랑이 앞부분: 개막 광대 행진, 1막 사기 야바위, 창밖 도주, 2막 시선 돌리기, 3막 인간 대포.
   규칙만 담당합니다. 그림은 circus-view.js가 m.d를 읽어 그립니다. */
(function (root) {
  'use strict';

  const SLOT = [220, 320, 420];            // 통 자리
  const BARREL_Y = 286, BW = 58, BH = 66;  // 통 바닥 높이와 크기
  const MIC = { x: 246, y: 318, w: 148, h: 30 };
  const CANNON = { x: 96, y: 278 };
  const WINDOW = { x: 144, y: 40, w: 352, h: 198 };
  const G_SHOT = 0.22, PULL = 0.105, PULL_MAX = 120;

  function acts(ctx) {
    const {
      G, rng, GROUND, clamp, lerp, dist, sfx, quake, stop, burst, say, bubble, hint,
      hurt, smack, setState, advance,
    } = ctx;
    const M = () => G.cx;
    const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    const barrelRect = (o) => ({ x: o.x - BW / 2, y: o.y - BH, w: BW, h: BH });

    // ---------- 개막 ----------
    const intro = {
      enter(b, d) {
        const p = G.player;
        p.x = 170;
        p.facing = 1;
        b.x = 430;
        Object.assign(d, { meter: 0, prevJump: true, quiet: 0, step: 0, pulse: 0, mic: MIC });
      },
      step(b, d, input) {
        const m = M(), p = G.player;
        p.x = 170;
        p.y = GROUND;
        p.vx = p.vy = 0;
        const jump = !!input.jump, edge = (jump && !d.prevJump) || !!(input.taps && input.taps.has('jump'));
        d.prevJump = jump;
        if (d.pulse > 0) d.pulse--;
        if (m.mouse.click && inRect(m.mouse, MIC)) {
          m.micWanted = true;
          sfx('click');
        }
        if (m.st % 30 === 0 && m.state !== 'roar') sfx('stomp', 0, m.st % 60 ? -0.4 : 0.4);
        if (m.state === 'start') {
          if (m.st === 1) sfx('fanfare');
          if (m.st === 40) { b.forcePose = 'throw'; say('오늘의 광대를 소개합니다!', 95); }
          if (m.st >= 140) {
            say('이름이 뭐라고? 안 들려!', 150);
            sfx('what');
            setState('voice');
          }
        } else if (m.state === 'voice') {
          hint('소리를 지르거나(아래 단추로 마이크 켜기) 스페이스바를 연타!');
          let gain = edge ? 0.072 : 0;
          if (m.voice > 0.1) gain += Math.min(1, m.voice) * 0.028;
          d.meter = clamp(d.meter + gain - 0.0015, 0, 1);
          if (gain > 0) {
            d.quiet = 0;
            d.pulse = 14;
            const step = Math.floor(d.meter * 5);
            if (step > d.step) {
              d.step = step;
              sfx('cheer', step);
              b.forcePose = 'cheer';
            }
          } else if (++d.quiet >= 110) {
            d.quiet = 0;
            b.forcePose = 'balance';
            say('뭐라고~? 모기 소리야?', 90);
            sfx('what');
          }
          if (d.meter >= 1 || m.st > 900) {
            say(d.meter >= 1 ? '와아아! 좋아, 첫 번째 광대!' : '안 들려! 됐고, 시작해!', 100);
            sfx('cheer', 6);
            b.forcePose = 'cheer';
            m.hint = null;
            setState('roar');
          }
        } else if (m.state === 'roar' && m.st >= 90) {
          advance();
        }
      },
    };

    // ---------- 1막: 사기 야바위 ----------
    const bySlot = (d, slot) => d.barrels.findIndex((o) => o.slot === slot);

    function place(d) {
      for (const o of d.barrels) { o.x = SLOT[o.slot]; o.y = BARREL_Y; o.lift = 0; }
    }

    function newRound(d) {
      const m = M();
      d.target = bySlot(d, d.round === 1 ? 1 : Math.floor(rng() * 3));
      d.choice = -1;
      d.result = null;
      d.hammer = 0;
      d.stretch = null;
      d.swap = null;
      place(d);
      setState('show');
      say(d.round === 1 ? '처음이니까 살살 할게. 봐, 여기 있지?' :
        d.round === 2 ? '여기 넣었어. 잘 봐~' : '이번엔 눈 크게 떠야 할걸?', 110);
      m.hint = null;
    }

    function planSwaps(d) {
      const count = [0, 2, 5, 7][d.round];
      d.swaps = [];
      let last = -1;
      for (let i = 0; i < count; i++) {
        let pair = Math.floor(rng() * 3);
        if (pair === last) pair = (pair + 1) % 3;
        last = pair;
        d.swaps.push([[0, 1], [1, 2], [0, 2]][pair]);
      }
    }

    // 바람잡이는 늘 가운데를 가리키고, 가운데는 늘 폭탄입니다.
    function keepOffMiddle(d) {
      if (d.round !== 2 || d.barrels[d.target].slot !== 1) return false;
      d.swaps.push(rng() < 0.5 ? [0, 1] : [1, 2]);
      return true;
    }

    const cups = {
      enter(b, d) {
        const m = M(), p = G.player;
        m.hidden = true;
        p.x = 100;
        p.facing = 1;
        Object.assign(d, {
          round: 1, barrels: [0, 1, 2].map((slot) => ({ slot })), slots: SLOT, y: BARREL_Y, w: BW, h: BH,
        });
        newRound(d);
      },
      step(b, d) {
        const m = M(), t = m.st;
        b.x = 320;
        b.y = GROUND;
        if (m.state === 'show') {
          const o = d.barrels[d.target];
          o.lift = t < 12 ? t / 12 * 54 : t > 62 ? Math.max(0, (80 - t) / 18 * 54) : 54;
          if (t >= 82) {
            o.lift = 0;
            planSwaps(d);
            d.swapAt = 0;
            d.dur = [0, 34, 19, 15][d.round];
            setState('shuffle');
          }
        } else if (m.state === 'shuffle') {
          if (!d.swap) {
            if (d.swapAt >= d.swaps.length && !keepOffMiddle(d)) {
              setState(d.round === 3 ? 'squeeze' : d.round === 2 ? 'shill' : 'pick');
              return;
            }
            const [a, c] = d.swaps[d.swapAt++];
            d.swap = { a: bySlot(d, a), b: bySlot(d, c), from: a, to: c, t: 0 };
            sfx('drag', 0, (SLOT[a] + SLOT[c] - 640) / 640);
          }
          const s = d.swap, q = Math.min(1, ++s.t / d.dur), arc = Math.sin(q * Math.PI);
          const A = d.barrels[s.a], B = d.barrels[s.b];
          A.x = lerp(SLOT[s.from], SLOT[s.to], q);
          B.x = lerp(SLOT[s.to], SLOT[s.from], q);
          A.y = BARREL_Y - arc * 34;
          B.y = BARREL_Y + arc * 10;
          if (q >= 1) {
            A.slot = s.to;
            B.slot = s.from;
            d.swap = null;
            place(d);
          }
        } else if (m.state === 'squeeze') {
          // 통을 미는 척하면서 뒤로 몸을 쭉 짜내 옆 통으로 옮겨 탑니다.
          if (t === 1) {
            const from = d.barrels[d.target].slot;
            const to = from === 0 ? 2 : from === 2 ? 0 : rng() < 0.5 ? 0 : 2;
            d.stretch = { from, to, q: 0 };
            say('영차, 마지막으로 살짝 밀고~', 80);
          }
          const at = d.barrels[bySlot(d, d.stretch.from)];
          at.x = SLOT[d.stretch.from] + (t < 30 ? Math.sin(t * 0.9) * 4 : 0);
          if (t === 24) sfx('squish');
          d.stretch.q = clamp((t - 24) / 40, 0, 1);
          if (t >= 76) {
            d.target = bySlot(d, d.stretch.to);
            d.stretch = null;
            place(d);
            setState('shill');
          }
        } else if (m.state === 'shill') {
          if (t === 8) {
            sfx('shill');
            bubble(320, 208, '가운데! 가운데야!', 130, '#ffd45e');
          }
          if (t >= 52) setState('pick');
        } else if (m.state === 'pick') {
          hint('마우스로 통을 골라 클릭!');
          let choice = -1;
          if (m.mouse.click) choice = d.barrels.findIndex((o) => inRect(m.mouse, barrelRect(o)));
          if (choice >= 0 || t > 540) {
            d.choice = choice;
            if (d.round === 1 && choice >= 0) d.target = choice;   // 첫 판은 일부러 져 줍니다.
            m.hint = null;
            sfx('click');
            setState('reveal');
          }
        } else if (m.state === 'reveal') {
          const o = d.choice >= 0 ? d.barrels[d.choice] : null;
          if (o) o.lift = Math.min(62, t * 5);
          if (t === 20) {
            if (o && d.choice === d.target) {
              d.result = 'win';
              d.hammer = 1;
            } else if (o && d.round >= 2 && o.slot === 1) {
              d.result = 'bomb';
              sfx('boom');
              burst(o.x, o.y - 30, 70, '#ff8a3d');
              quake(12);
              hurt(18, o.x);
              say('가운데라며? 누가 그랬어~ 키득', 90);
            } else {
              d.result = 'punch';
              sfx('punch');
              sfx('giggle');
              hurt(14, o ? o.x : 320);
              m.marks.push({ x: 120 + rng() * 400, y: 90 + rng() * 150, t: 600, rot: rng() * 1.2 - 0.6 });
              say(o ? '거기 아닌데~ 키득' : '시간 끝! 꽝!', 90);
              quake(9);
            }
          }
          if (d.result === 'win') {
            d.hammer++;
            if (t === 34) {
              sfx('bang');
              smack([0, 0.09, 0.11, 0.16][d.round]);
              burst(o.x, o.y - 24, 84);
              quake(14);
              stop(8);
              say(['', '와~ 천재 아니야? 그럼 목숨도 좀 걸어 볼까?', '어?! 이걸 맞혀?', '어떻게 봤어?! 눈이 몇 개야!'][d.round], 110);
            }
          }
          if (t >= 118) {
            if (d.result === 'win') {
              if (d.round >= 3) { advance(); return; }
              d.round++;
            }
            newRound(d);
          }
        }
      },
    };

    // ---------- 1막 끝: 창밖 도주 ----------
    const windowAct = {
      enter(b, d) {
        const m = M(), p = G.player;
        m.hidden = true;
        p.x = 100;
        Object.assign(d, { ox: 0, drag: false, grab: 0, seen: false, taunt: false, z: 0, rect: Object.assign({}, WINDOW), butt: { x: 800, y: 300 }, run: 320 });
        say('앗, 들켰다! 난 몰라~', 80);
      },
      step(b, d) {
        const m = M(), p = G.player, t = m.st, mouse = m.mouse;
        p.x = 100;
        p.y = GROUND;
        p.vx = p.vy = 0;
        if (m.state === 'start') {
          if (t > 24) d.run = 320 + (t - 24) * 6;
          if (t > 24 && t % 7 === 0 && d.run < 700) sfx('patter', 0, clamp((d.run - 320) / 320, -1, 1));
          if (t >= 96) setState('win');
        } else if (m.state === 'win') {
          d.z = clamp(t / 28, 0, 1);
          if (t > 28) {
            if (!d.drag && mouse.down && inRect(mouse, d.rect)) {
              d.drag = true;
              d.grab = mouse.x - d.ox;
              sfx('clunk');
            }
            if (!mouse.down) d.drag = false;
            if (d.drag) d.ox = clamp(mouse.x - d.grab, -110, 240);
            d.rect.x = WINDOW.x + d.ox * 0.25;
            d.butt.x = 800 - d.ox * 1.4;
            const seen = d.butt.x < 612;
            if (seen && !d.seen) {
              sfx('wiggle');
              bubble(d.butt.x - 10, d.butt.y - 46, '흠칫', 50);
            }
            d.seen = seen;
            if (d.ox < -70 && !d.taunt) {
              d.taunt = true;
              say('거긴 아니지롱~', 80);
            }
            hint(seen ? '삐져나온 엉덩이를 클릭!' : t > 300 ? '창을 잡고 → 오른쪽으로 끌어 보세요' : '창을 마우스로 잡아서 도망간 쪽으로 끌어!');
            if (seen && mouse.click && dist(mouse.x, mouse.y, d.butt.x, d.butt.y) < 40) setState('pull');
            else if (t > 1500) {   // 못 찾으면 제 발로 돌아옵니다.
              say('에취! …앗, 들켰나?', 80);
              d.butt.x = 560;
              setState('pull');
            }
          }
        } else if (m.state === 'pull') {
          m.hint = null;
          if (t === 2) { sfx('pop'); burst(d.butt.x, d.butt.y - 10, 60); quake(10); }
          if (t === 12) sfx('wail');
          if (t === 34) say('거긴 무대 밖이잖아! 따라오지 마!', 110);
          d.z = 1 - clamp((t - 56) / 28, 0, 1);
          if (t >= 130) advance();
        }
      },
    };

    // ---------- 2막: 시선 돌리기 ----------
    const handAt = (b, p, prog) => ({
      x: lerp(b.x - 22, p.x + 8 * p.facing, prog),
      y: lerp(b.y - 40, p.y - 20, prog) + Math.sin(prog * Math.PI) * 26,
    });

    const eyes = {
      enter(b, d) {
        const p = G.player;
        p.x = 180;
        p.facing = 1;
        b.x = 462;
        b.forcePose = 'throw';
        Object.assign(d, { prog: 0, fw: null, next: 40, catches: 0, embers: [], emberT: 190, talkT: 0, onHand: false, hand: handAt(b, p, 0), shoulder: { x: 440, y: GROUND - 40 } });
        say('저기 봐! 불꽃놀이야!', 90);
      },
      step(b, d) {
        const m = M(), p = G.player, t = m.st, mouse = m.mouse;
        if (d.fw && ++d.fw.t > 64) d.fw = null;
        if (d.talkT > 0) d.talkT--;
        if (--d.next <= 0) {
          d.next = 78;
          d.fw = { x: rng() < 0.5 ? 80 + rng() * 150 : 420 + rng() * 170, y: 74 + rng() * 70, t: 0, hue: Math.floor(rng() * 4) };
          sfx('firework', 0, (d.fw.x - 320) / 320);
          if (rng() < 0.45 && m.state === 'play') bubble(b.x, b.y - 92, '저기 봐!', 50);
        }
        // 불티: 움직여 피합니다.
        if (--d.emberT <= 0) {
          d.emberT = 135;
          for (const dx of [0, (rng() < 0.5 ? -1 : 1) * (52 + rng() * 40)]) d.embers.push({ x: clamp(p.x + dx, 24, 420), y: 20, vy: 1, warn: 36 });
        }
        for (const e of d.embers) {
          if (e.warn > 0) { e.warn--; continue; }
          e.vy += 0.16;
          e.y += e.vy;
          if (Math.abs(e.x - p.x) < 14 && e.y > p.y - p.h && e.y < p.y + 6) {
            if (hurt(8, e.x)) e.y = 999;
          }
        }
        d.embers = d.embers.filter((e) => e.y < GROUND);

        d.shoulder = { x: b.x - 22, y: b.y - 40 };
        d.onHand = dist(mouse.x, mouse.y, d.hand.x, d.hand.y) < 46;
        const onFw = !!d.fw && dist(mouse.x, mouse.y, d.fw.x, d.fw.y) < 90;
        if (m.state === 'start') setState('play');
        if (m.state === 'play') {
          hint('마우스는 라그의 눈! 손이 망치를 잡는 순간 손을 클릭');
          if (d.onHand && d.prog < 0.94) {
            d.prog = Math.max(0, d.prog - 0.012);
            if (d.talkT === 0 && d.prog > 0.2) {
              d.talkT = 170;
              say('아무것도 안 했어! 그냥 인사하려던 거야!', 85);
              sfx('what');
            }
          } else {
            d.prog = Math.min(1, d.prog + 0.0042 + (onFw ? 0.0055 : 0) + d.catches * 0.0009);
            if (m.t % 46 === 0 && d.prog > 0.1) sfx('sneak', 0, -0.2);
          }
          d.hand = handAt(b, p, d.prog);
          if (d.prog >= 1) setState('grab');
        } else if (m.state === 'grab') {
          d.hand = handAt(b, p, 1);
          d.hand.x += Math.sin(t * 1.3) * 2.5;
          if (mouse.click && dist(mouse.x, mouse.y, d.hand.x, d.hand.y) < 50) {
            m.hint = null;
            sfx('grab');
            d.from = { x: b.x, y: b.y };
            setState('caught');
          } else if (t > 46) {
            setState('stolen');
          }
        } else if (m.state === 'caught') {
          // 팔을 낚아채서 바닥에 메칩니다.
          const q = clamp(t / 26, 0, 1);
          b.x = lerp(d.from.x, p.x + 92, q);
          b.y = GROUND - Math.sin(q * Math.PI) * 120;
          b.rot = q < 1 ? -q * Math.PI * 2 : 0;
          b.forcePose = q < 1 ? 'fall' : 'down';
          d.hand = q < 1 ? { x: p.x + 14, y: p.y - 26 } : { x: b.x - 20, y: b.y - 12 };
          if (t === 26) {
            sfx('splat');
            burst(b.x, GROUND - 6, 80);
            quake(15);
            stop(8);
            m.open = true;
            smack(0.11);
          }
          if (t >= 96) {
            m.open = false;
            d.catches++;
            if (d.catches >= 3) { advance(); return; }
            b.x = 462;
            b.y = GROUND;
            b.forcePose = 'throw';
            d.prog = 0;
            d.next = 30;
            d.hand = handAt(b, p, 0);
            setState('play');
          }
        } else if (m.state === 'stolen') {
          if (t === 1) {
            hurt(16, b.x);
            sfx('giggle');
            say('망치 겟~! …무거워. 돌려줄게!', 90);
            b.forcePose = 'cheer';
          }
          d.hand = handAt(b, p, Math.max(0, 1 - t / 30));
          if (t >= 70) {
            b.forcePose = 'throw';
            d.prog = 0;
            setState('play');
          }
        }
      },
    };

    // ---------- 3막: 인간 대포 ----------
    function arrange(d) {
      const x = 236 + rng() * 60;
      d.rings = [{ x, y: 88 + rng() * 80 }, { x: x + 90 + rng() * 40, y: 92 + rng() * 96 }];
      d.fakes = [{ x: 424 + rng() * 30, y: 190 + rng() * 66 }, { x: 560 + rng() * 40, y: 122 + rng() * 40 }];
      d.shot = null;
      d.pull = null;
      d.drag = null;
      d.flame = 0;
    }

    function fire(d, dx, dy) {
      const len = Math.hypot(dx, dy), k = len > PULL_MAX ? PULL_MAX / len : 1;
      d.shot = { x: CANNON.x + 18, y: CANNON.y - 14, vx: dx * k * PULL, vy: dy * k * PULL, rot: 0 };
      d.pull = null;
      d.drag = null;
      sfx('cannon');
      quake(12);
      burst(CANNON.x + 30, CANNON.y - 22, 56, '#ffcf7a');
      M().hint = null;
      setState('fly');
    }

    const cannon = {
      enter(b, d) {
        const m = M(), p = G.player;
        m.hidden = true;
        p.x = CANNON.x;
        p.hidden = true;
        Object.assign(d, { hits: 0, target: { x: 515, y: 210 }, clock: 0, cannon: CANNON, g: G_SHOT, k: PULL, max: PULL_MAX });
        arrange(d);
        say('이번 대포알은 너!', 90);
      },
      step(b, d) {
        const m = M(), p = G.player, t = m.st, mouse = m.mouse;
        p.vx = p.vy = 0;
        p.invuln = 0;
        d.clock++;
        if (m.state !== 'hit') {
          d.target.x = 505 + Math.sin(d.clock * 0.021) * 74;
          d.target.y = 214 + Math.sin(d.clock * 0.047) * 34;
        }
        b.x = d.target.x;
        b.y = d.target.y + 34;
        if (m.state === 'start') {
          p.hidden = true;
          p.x = CANNON.x;
          if (t >= 60) setState('aim');
        } else if (m.state === 'aim') {
          p.hidden = true;
          p.x = CANNON.x;
          p.y = GROUND;
          hint('마우스를 누른 채 뒤(왼쪽 아래)로 당겼다가 놓기');
          if (t === 30 && d.hits === 0) bubble(d.target.x, d.target.y - 46, '여기야 여기~', 80);
          if (!d.drag && mouse.click) { d.drag = { x: mouse.x, y: mouse.y }; d.notch = 0; }
          if (d.drag) {
            const dx = d.drag.x - mouse.x, dy = d.drag.y - mouse.y;
            d.pull = { dx, dy, len: Math.min(PULL_MAX, Math.hypot(dx, dy)) };
            const notch = Math.floor(d.pull.len / 30);
            if (notch > d.notch) sfx('creak', notch);
            d.notch = notch;
            if (!mouse.down) {
              if (d.pull.len > 18) fire(d, dx, dy);
              else d.drag = d.pull = null;
            }
          }
          if (m.state === 'aim' && t > 960) fire(d, 72, -66);   // 오래 망설이면 알아서 발사
        } else if (m.state === 'fly') {
          const s = d.shot;
          s.vy += G_SHOT;
          s.x += s.vx;
          s.y += s.vy;
          s.rot += 0.25;
          p.hidden = false;
          p.x = s.x;
          p.y = s.y + 20;
          p.facing = s.vx < 0 ? -1 : 1;
          if (d.flame > 0) d.flame--;
          for (const r of d.rings) {
            if (!r.used && dist(s.x, s.y, r.x, r.y) < 30) {
              r.used = true;
              s.vx *= 1.2;
              s.vy *= 1.08;
              d.flame = 90;
              sfx('ring', d.rings.filter((o) => o.used).length);
              burst(r.x, r.y, 40, '#ff8a3d');
            }
          }
          if (dist(s.x, s.y, d.target.x, d.target.y) < 36) setState('hit');
          else if (d.fakes.some((f) => dist(s.x, s.y, f.x, f.y) < 28)) setState('fake');
          else if ((s.y > 296 && s.vy > 0) || s.x > 648 || s.x < -10) setState('heave');
        } else if (m.state === 'hit') {
          p.hidden = false;
          p.x = d.target.x - 34;
          p.y = d.target.y + 24;
          if (t === 1) {
            d.hits++;
            sfx('crack');
            burst(d.target.x, d.target.y, 100);
            stop(9);
            quake(16);
            smack(0.12);
            say('…진짜 맞히면 어떡해!', 90);
          }
          if (t >= 90) {
            if (d.hits >= 3) { advance(); return; }
            arrange(d);
            setState('aim');
          }
        } else if (m.state === 'fake') {
          if (t === 1) {
            sfx('splinter');
            say('속았지~ 그건 발이 없잖아!', 90);
            d.from = { x: p.x, y: p.y };
            hurt(10, d.shot.x + 20);
          }
          p.x = d.from.x;
          p.y = Math.min(GROUND, d.from.y + t * t * 0.08);
          if (t >= 70) { arrange(d); setState('aim'); }
        } else if (m.state === 'heave') {
          // 관객석에 처박히면 헹가래로 다시 대포에.
          if (t === 1) {
            d.from = { x: clamp(d.shot.x, 40, 600), y: 322 };
            sfx('thud');
            quake(8);
          }
          p.hidden = false;
          if (t < 30) {
            p.x = d.from.x;
            p.y = d.from.y - Math.abs(Math.sin(t / 30 * Math.PI)) * 26;
          } else {
            const q = clamp((t - 30) / 44, 0, 1);
            p.x = lerp(d.from.x, CANNON.x, q);
            p.y = lerp(d.from.y, CANNON.y, q) - Math.sin(q * Math.PI) * 130;
          }
          if (t === 8 || t === 30) { sfx('heave'); bubble(d.from.x, 290, '영차!', 30, '#ffd45e'); }
          if (t >= 78) { arrange(d); setState('aim'); }
        }
      },
    };

    return { intro, cups, window: windowAct, eyes, cannon };
  }

  if (typeof module !== 'undefined') module.exports = acts;
  else root.CIRCUS_ACTS = acts;
})(this);
