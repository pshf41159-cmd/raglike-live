/* SNS 추랑이 — 개막(인증샷), 1막(사진), 2막(피드), 3막(해시태그), 4막(챌린지), 5막(알고리즘). */
(function (root) {
  'use strict';

  const BAR = { x: 170, y: 62, w: 300, h: 14 };   // 챌린지 재생 막대

  function acts(ctx) {
    const { G, rng, W, GROUND, clamp, sfx, quake, burst, say, bubble, hint, like, hurt, smack, struck, touching, inside,
      setState, resetPlayer } = ctx;
    const m = () => G.sx;
    const bodyBox = (b) => ({ x: b.x - 30, y: b.y - 68, w: 60, h: 68 });
    const hot = () => m().likes.boss > m().likes.me ? 0.85 : 1;   // 추랑이 좋아요가 앞서면 더 빨라짐

    // ---------- 개막 · 인증샷 ----------
    const shot = {
      enter(b, d) {
        d.flash = 0; d.photo = false;
        b.x = 440; b.forcePose = 'sit';
        resetPlayer(G.player, 190);
      },
      step(b, d) {
        const s = m().st;
        if (s === 20) say('(한밤 옥상, 링 조명, 삼각대)', 70, '#cfd6ff');
        if (s === 90) { b.forcePose = 'cheer'; say('라그야! 여기 서 봐! 복귀 인증샷 찍자!', 110); }
        if (s === 200) { b.forcePose = 'aim'; sfx('beep'); say('눈 감으면 올린다?', 70); }
        if (s === 260) { sfx('shutter'); d.flash = 16; d.photo = true; }
        if (s > 260 && s < 330 && s % 14 === 0) { like('boss', 12); sfx('ding'); }
        if (d.flash > 0) d.flash--;
        if (s > 370) { d.photo = false; ctx.advance(); }
      },
    };

    // ---------- 1막 · 사진 깔기 ----------
    const photo = {
      enter(b, d) {
        Object.assign(d, { focus: { x: G.player.x, t: 0 }, drop: null, stands: [], frame: null, cool: 0, down: 0, goal: 480 });
        resetPlayer(G.player, 150);
        hint('초점이 초록이 되면 피하고, 선 사진의 모서리를 치기 · 마우스로 추랑이를 네모로 잡아 먼저 찍기');
      },
      step(b, d) {
        const s = m().st, p = G.player, mouse = m().mouse, f = d.focus;
        if (d.cool > 0) d.cool--;
        if (d.down > 0) { d.down--; m().open = true; b.forcePose = 'squeeze'; b.sq = 0.3; if (d.down === 0) { m().open = false; b.sq = 0; b.forcePose = null; } }
        else {
          m().open = false;
          if (Math.abs(b.x - d.goal) < 8) d.goal = 120 + rng() * 400;
          b.x += clamp(d.goal - b.x, -1.7, 1.7);
          b.dir = Math.sign(p.x - b.x) || 1;
          b.forcePose = f.t > 70 * hot() ? 'aim' : null;
        }
        // 추랑이의 초점
        if (!d.drop) {
          f.t++;
          if (f.t < 70 * hot()) f.x += clamp(p.x - f.x, -3, 3);
          if (f.t === Math.round(70 * hot())) sfx('beep');
          if (f.t > 70 * hot() + 26) { d.drop = { x: f.x, y: -170 }; sfx('shutter'); f.t = 0; }
        } else {
          d.drop.y += 22;
          if (d.drop.y >= GROUND - 92) {
            sfx('slam'); quake(14);
            if (Math.abs(p.x - d.drop.x) < 40) hurt(12, d.drop.x + 1);
            d.stands.push({ x: d.drop.x, life: 260 });
            if (d.stands.length > 2) d.stands.shift();
            d.drop = null;
          }
        }
        // 서 있는 사진의 모서리를 치면 넘어갑니다.
        for (const st of d.stands) {
          if (st.fall) {
            st.ang += 0.09;
            if (st.ang >= Math.PI / 2) {
              st.dead = true; sfx('slam'); quake(12);
              const reach = st.x + st.fall * 130;
              if (b.x > Math.min(st.x, reach) - 20 && b.x < Math.max(st.x, reach) + 20 && d.down === 0) { d.down = 90; smack(0.042); say('내 얼굴이 왜 저 각도야! 지워! 지워!', 100, '#ff9db5'); }
            }
            continue;
          }
          if (struck({ x: st.x - 40, y: GROUND - 96, w: 80, h: 96 })) { st.fall = p.x < st.x ? 1 : -1; st.ang = 0; sfx('flap'); }
          else if (--st.life <= 0) st.dead = true;
        }
        d.stands = d.stands.filter((st) => !st.dead);
        // 내가 먼저 찍기: 마우스로 네모를 끌어 추랑이를 담습니다.
        if (mouse.click && d.cool === 0) d.frame = { x: mouse.x, y: mouse.y };
        if (d.frame && !mouse.down) {
          const r = { x: Math.min(d.frame.x, mouse.x), y: Math.min(d.frame.y, mouse.y), w: Math.abs(mouse.x - d.frame.x), h: Math.abs(mouse.y - d.frame.y) };
          if (r.w > 40 && r.h > 40) {
            sfx('shutter'); d.cool = 200;
            if (inside({ x: b.x, y: b.y - 34 }, r) && r.w < 240 && r.h < 220) { d.down = 90; d.shot = { x: b.x, t: 40 }; smack(0.05); say('내 얼굴이 왜 저 각도야! 지워! 지워!', 100, '#ff9db5'); }
            else say(r.w >= 240 || r.h >= 220 ? '너무 넓어서 누군지 안 보임' : '헛찰칵!', 50);
          }
          d.frame = null;
        }
        if (d.shot && --d.shot.t <= 0) d.shot = null;
      },
    };

    // ---------- 2막 · 피드 넘기기 ----------
    function newPost(d) { d.post = { x: W + 20, y: 90, w: 170, h: GROUND - 90, saved: false, up: 0, drag: null, back: rng() < 0.6 }; sfx('whoosh'); }
    const feed = {
      enter(b, d) {
        Object.assign(d, { post: null, wait: 30, down: 0, dots: [] });
        b.x = 540;
        resetPlayer(G.player, 150);
        hint('게시물을 마우스로 쓸어 올리기 · 아래 "저장" 단추를 망치로 치면 박힘');
      },
      step(b, d) {
        const s = m().st, p = G.player, mouse = m().mouse;
        if (d.down > 0) { d.down--; m().open = true; b.forcePose = 'squeeze'; if (d.down === 0) { m().open = false; b.forcePose = null; d.post = null; d.wait = 50; } }
        else { m().open = false; b.forcePose = d.post ? 'tap' : null; b.x += clamp((d.post ? Math.min(600, d.post.x + d.post.w + 36) : 520) - b.x, -4, 4); }
        if (!d.post) { if (d.down === 0 && --d.wait <= 0) newPost(d); return; }
        const q = d.post;
        const save = { x: q.x + 4, y: GROUND - 46, w: 72, h: 30 };   // 앞쪽이라 부딪히기 전에 칠 수 있음
        q.save = save;
        if (q.saved) {
          q.saved++;
          if (q.saved === 40) say('왜 안 넘어가! 인터넷 느려?', 90, '#ff9db5');
          if (q.saved === 90) { sfx('bonk'); quake(14); b.x = q.x + q.w - 4; d.down = 110; smack(0.055); }
          return;
        }
        if (q.up > 0) {   // 위로 넘어가는 중. 추랑이가 되돌리기도 합니다.
          q.y -= 16; q.up--;
          if (q.up === 0) {
            if (q.back) { q.back = false; q.y = 90; sfx('swipe'); say('어딜! 되돌리기!', 60, '#ff9db5'); }
            else { d.post = null; d.wait = 40; like('me', 5); }
          }
          return;
        }
        if (d.down === 0) q.x -= 1.5 / hot();
        if (struck(save)) { q.saved = 1; sfx('click'); say('저장! 게시물이 박혔다', 70, '#8be8a8'); return; }
        if (mouse.click && inside(mouse, q)) q.drag = mouse.y;
        if (q.drag !== null && mouse.down && q.drag - mouse.y > 80) { q.up = 22; q.drag = null; sfx('swipe'); }
        if (!mouse.down) q.drag = null;
        if (p.x + 14 > q.x && p.x - 14 < q.x + q.w && p.y > q.y) { p.x = Math.max(16, q.x - 16); hurt(10, q.x + 8); }
        if (q.x < 40) { d.post = null; d.wait = 30; }
      },
    };

    // ---------- 3막 · 해시태그 ----------
    const tag = {
      enter(b, d) {
        Object.assign(d, { tags: [], next: 40, mob: [], onMe: 0, down: 0 });
        b.x = 500;
        resetPlayer(G.player, 150);
        say('#방송안켬 #도망자', 90);
        hint('날아오는 태그를 망치로 쳐서 추랑이에게 붙이기');
      },
      step(b, d) {
        const s = m().st, p = G.player;
        if (d.down > 0) { d.down--; m().open = true; b.forcePose = 'squeeze'; if (d.down === 0) { m().open = false; b.forcePose = null; } }
        else {
          m().open = false;
          b.forcePose = d.next < 18 ? 'tap' : null;
          b.x += clamp(470 + Math.sin(s * 0.02) * 120 - b.x, -1.8, 1.8);
          b.dir = Math.sign(p.x - b.x) || 1;
          if (--d.next <= 0) {
            d.tags.push({ x: b.x, y: b.y - 50, vx: 0, vy: 0, back: false, text: rng() < 0.5 ? '#방송안켬' : '#도망자', r: 18 });
            d.next = Math.round(80 * hot()); sfx('whoosh');
          }
        }
        for (const q of d.tags) {
          if (q.back) {
            q.x += q.vx;
            if (Math.abs(q.x - b.x) < 30 && d.down === 0) {   // 추랑이에게 붙음: 제 팔로워가 몰려옵니다
              q.dead = true; d.down = 110; sfx('crowd'); say('왜 다 나한테 와! 나야 나! 올린 사람!', 110, '#ff9db5');
              d.mob = d.mob.concat([0, 1, 2, 3].map((i) => ({ x: i % 2 ? -30 - i * 24 : W + 30 + i * 24, to: 'boss', t: 0 })));
              smack(0.055);
            }
            if (q.x < -40 || q.x > W + 40) q.dead = true;
            continue;
          }
          const a = Math.atan2(p.y - 34 - q.y, p.x - q.x);
          q.x += Math.cos(a) * 2.9; q.y += Math.sin(a) * 2.9;
          if (struck(q)) { q.back = true; q.vx = Math.sign(b.x - q.x) * 8; q.y = b.y - 36; sfx('smack'); }
          else if (Math.hypot(q.x - p.x, q.y - (p.y - 34)) < 18) {
            q.dead = true; d.onMe = 180; sfx('crowd'); say('태그 붙음! 다들 몰려온다', 70, '#ff9db5');
            d.mob = d.mob.concat([0, 1, 2].map((i) => ({ x: i % 2 ? -30 - i * 30 : W + 30 + i * 30, to: 'me', t: 0 })));
          }
        }
        d.tags = d.tags.filter((q) => !q.dead);
        if (d.onMe > 0) d.onMe--;
        for (const o of d.mob) {
          o.t++;
          const to = o.to === 'boss' ? b.x : p.x;
          o.x += clamp(to - o.x, -2.6, 2.6);
          if (o.to === 'me') {
            if (struck({ x: o.x, y: GROUND - 16, r: 15 })) { o.dead = true; sfx('smack'); }
            else if (touching(o.x, GROUND - 14, 12)) { o.dead = true; hurt(8, o.x); }
          } else if (Math.abs(o.x - b.x) < 24) { o.dead = true; burst(o.x, GROUND - 20, 30, '#fff'); }
          if (o.t > 600) o.dead = true;
        }
        d.mob = d.mob.filter((o) => !o.dead);
      },
    };

    // ---------- 4막 · 챌린지 ----------
    function record(d) {
      d.marks = []; d.slams = []; d.clock = 0; d.loops = 0; d.loopT = 0; d.n = 0;
      setState('count');
      sfx('beep');
    }
    function slamStep(d, b, frame) {
      // 90프레임마다 굴러와 엉덩이로 찍습니다. 거꾸로 재생할 때 같은 자리가 다시 옵니다.
      for (const o of d.slams) {
        const t = frame - o.at;
        if (t < 0 || t > 60) continue;
        if (t <= 36) { b.x = o.from + (o.x - o.from) * (t / 36); b.y = GROUND - Math.max(0, t - 16) * 5; b.forcePose = t < 16 ? 'roll' : 'butt'; }
        else { b.x = o.x; b.y = Math.min(GROUND, GROUND - 100 + (t - 36) * 20); b.forcePose = 'butt'; }
        if (t === 41) { sfx('slam'); quake(13); if (Math.abs(G.player.x - o.x) < 48 && G.player.y > GROUND - 50) hurt(12, o.x); }
      }
    }
    const challenge = {
      enter(b, d) {
        Object.assign(d, { marks: [], slams: [], clock: 0, loops: 0, loopT: 0, n: 0 });
        b.x = 500;
        resetPlayer(G.player, 150);
        say("'망치 피하기 챌린지' 녹화 시작!", 100);
        hint('녹화 중 때린 것은 거꾸로 돌 때 또 맞는다 · 재생 막대의 ★을 마우스로 붙잡으면 반복');
        record(d);
      },
      step(b, d) {
        const s = m().st, state = m().state, mouse = m().mouse;
        if (state === 'count') {
          b.forcePose = 'cheer';
          if (s % 30 === 0 && s <= 60) sfx('beep');
          if (s >= 90) { setState('record'); sfx('shutter'); }
          return;
        }
        if (state === 'record') {
          d.clock = s;
          if (s % 90 === 1 && s <= 271) { d.slams.push({ at: s, from: b.x, x: clamp(G.player.x, 50, W - 50) }); sfx('whoosh'); }
          b.y = GROUND; b.forcePose = null;
          slamStep(d, b, s);
          m().open = false;
          if (struck(bodyBox(b))) { d.marks.push({ at: s }); sfx('smack'); burst(b.x, b.y - 36, 40, '#fff'); smack(0.012); }
          if (s >= 360) { setState('reverse'); d.clock = 360; sfx('rewind'); say('끼리릭! 거꾸로 재생', 80); }
          return;
        }
        if (state === 'reverse') {
          // 막대 위 ★을 붙잡으면 그 구간만 반복됩니다.
          const held = mouse.down && inside(mouse, { x: BAR.x - 12, y: BAR.y - 12, w: BAR.w + 24, h: BAR.h + 24 });
          const near = held ? d.marks.find((k) => Math.abs(BAR.x + BAR.w * k.at / 360 - mouse.x) < 12) : null;
          if (near && d.loops < 6) {
            d.clock = near.at;
            if (++d.loopT >= 26) { d.loopT = 0; d.loops++; sfx('smack'); burst(b.x, b.y - 36, 50, '#ffe45c'); smack(0.014); if (d.loops === 2) say('그 구간만 돌리지 마!', 90, '#ff9db5'); }
            b.forcePose = 'squeeze';
          } else {
            const before = d.clock;
            d.clock -= 1.4;
            for (const k of d.marks) if (!k.replayed && before >= k.at && d.clock < k.at) { k.replayed = true; sfx('smack'); burst(b.x, b.y - 36, 44, '#ff8fc1'); smack(0.012); }
            b.y = GROUND; b.forcePose = null;
            slamStep(d, b, Math.floor(d.clock));
            if (d.clock <= 0) { b.x = 500; record(d); }
          }
        }
      },
    };

    // ---------- 5막 · 알고리즘 ----------
    const algo = {
      enter(b, d) {
        Object.assign(d, { count: { jump: 0, dash: 0, attack: 0 }, next: 200, ads: [], pick: null, down: 0 });
        b.x = 500;
        resetPlayer(G.player, 160);
        say('추천 알고리즘, 가동!', 100);
        hint('같은 행동(점프·Ctrl 대시·공격)을 5번 반복해 알고리즘 속이기 → 광고가 추랑이한테');
      },
      step(b, d) {
        const s = m().st, p = G.player;
        for (const k of ['jump', 'dash', 'attack']) if (m().pressed[k]) d.count[k]++;
        if (d.down > 0) { d.down--; m().open = true; b.forcePose = 'squeeze'; if (d.down === 0) { m().open = false; b.forcePose = null; } }
        else {
          m().open = false;
          b.x += clamp(430 + Math.sin(s * 0.017) * 150 - b.x, -1.6, 1.6);
          b.dir = Math.sign(p.x - b.x) || 1;
          b.forcePose = d.next < 40 ? 'tap' : null;
        }
        if (--d.next === 50) {
          const top = ['jump', 'dash', 'attack'].sort((x, y) => d.count[y] - d.count[x])[0];
          const fooled = d.count[top] >= 5;
          d.pick = { kind: d.count[top] ? top : 'jump', fooled };
          sfx('horn');
          say(fooled ? '좋아하시는 것 같아서 추랑이님께 광고!' : '당신을 위한 추천 광고', 70, fooled ? '#8be8a8' : '#cfd6ff');
          const x = fooled ? b.x : p.x;
          d.ads.push({ x: clamp(x, 60, W - 60), t: 50, high: d.pick.kind === 'jump', fooled, kind: d.pick.kind });
        }
        if (d.next <= 0) { d.next = Math.round(190 * hot()); d.count = { jump: 0, dash: 0, attack: 0 }; d.pick = null; }
        for (const a of d.ads) {
          if (--a.t === 0) {
            sfx('slam'); quake(14);
            if (a.fooled) {
              if (Math.abs(b.x - a.x) < 80 && d.down === 0) { d.down = 100; smack(0.075); say('왜 나한테 덫 광고가 떠?!', 100, '#ff9db5'); }
            } else if (Math.abs(p.x - a.x) < 58 && (a.high ? p.y > GROUND - 130 : p.y > GROUND - 40)) hurt(13, a.x + 1);
          }
        }
        d.ads = d.ads.filter((a) => a.t > -30);
      },
    };

    return { shot, photo, feed, tag, challenge, algo };
  }

  Object.assign(acts, { BAR });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.SNS_MOVES = acts;
})(this);
