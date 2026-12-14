/* 와일즈 추랑이 — 개막(의뢰서), 1막(모아베기), 2막(집중), 3막(상쇄), 4막(덫·섬광), 5막(고기·뚱발이). */
(function (root) {
  'use strict';

  const REACH = 210;               // 대검이 닿는 거리
  const PEAK = 100;                // 빛이 칼끝에 닿는 때
  const WINDOW = [84, 108];        // 역상쇄가 되는 박자

  function acts(ctx) {
    const { G, rng, W, GROUND, clamp, sfx, quake, stop, burst, say, bubble, hint, hurt, smack, hitPart, struck, touching,
      setState, resetPlayer } = ctx;
    const m = () => G.wx;
    const bodyBox = (b) => ({ x: b.x - 32, y: b.y - 70, w: 64, h: 70 });
    const face = (b) => { b.dir = Math.sign(G.player.x - b.x) || 1; };
    const inFront = (b, reach) => { const d = (G.player.x - b.x) * b.dir; return d > -26 && d < reach; };

    // 모아베기: 느낌표 세 개가 되면 방향이 굳습니다. 1막과 2페이즈·마지막에서 함께 씁니다.
    function slashStart(b, o) { Object.assign(o, { t: 0, stuck: 0 }); face(b); b.forcePose = 'windup'; }
    function slashStep(b, o, speed) {
      o.t += speed || 1;
      if (o.t < 108) {
        face(b);
        for (const [at, text] of [[30, '모으기!'], [60, '더 모으기!!'], [90, '진짜 마지막!!!']]) if (o.t >= at && o.t - (speed || 1) < at) { bubble(b.x, b.y - 92, text, 34); sfx('charge', at / 30); }
        return false;
      }
      if (o.t < 132) { b.forcePose = 'focus'; return false; }   // 방향 고정: 뒤로 피할 틈
      b.forcePose = 'swing';
      sfx('slam'); quake(24); burst(b.x + b.dir * 150, GROUND - 12, 90, '#ffd35a');
      if (inFront(b, REACH) && G.player.y > GROUND - 90) hurt(18, b.x);
      return true;
    }
    const tipOf = (b) => ({ x: clamp(b.x + b.dir * 150, 20, W - 20), y: GROUND - 16 });

    // ---------- 개막 ----------
    const quest = {
      enter(b, d) {
        Object.assign(d, { poster: 0, blade: 0 });
        b.x = 470; b.forcePose = 'grill';
        resetPlayer(G.player, 150);
      },
      step(b, d) {
        const s = m().st;
        if (s === 10) { d.poster = 1; sfx('stamp'); quake(14); }
        if (s === 30) sfx('sizzle');
        if (s === 100) { b.forcePose = 'beckon'; }
        if (s === 130 || s === 150 || s === 175) { d.blade++; sfx('unfold'); }
        if (s === 205) { b.forcePose = 'flop'; d.fall = 1; sfx('thud'); quake(18); }
        if (s === 250) say('…야 너 잠깐만 가만히 있어 봐. 나 이거 처음 써 봐.', 130);
        if (s > 370) { d.poster = 0; ctx.advance(); }
      },
    };

    // ---------- 1막 · 모아베기 ----------
    const charge = {
      enter(b, d) {
        Object.assign(d, { slash: {}, wait: 50, stuck: 0, tip: null, handle: null });
        b.x = 470;
        resetPlayer(G.player, 160);
        hint('느낌표 세 개 뒤에 뒤로 피하기 → 박힌 대검·헬멧 때리기 · 우클릭은 집중 모드');
        setState('rest');
      },
      step(b, d) {
        const state = m().state;
        if (state === 'rest') {
          m().open = false; b.forcePose = null;
          b.x += clamp(G.player.x + (G.player.x < 320 ? 200 : -200) - b.x, -1.6, 1.6);
          if (--d.wait <= 0) { setState('charge'); slashStart(b, d.slash); }
        } else if (state === 'charge') {
          if (slashStep(b, d.slash)) { setState('stuck'); d.stuck = 170; d.tip = tipOf(b); d.part = { name: 'sword', x: d.tip.x, y: d.tip.y - 8, r: 22 }; bubble(b.x, b.y - 92, '아 안 뽑혀!', 80); }
        } else {
          d.stuck--; m().open = true; m().factor = G.player.plunge ? 0.6 : 0.3; b.forcePose = 'pant';
          m().part = d.part;
          if (hitPart(d.part) === true) { sfx('clang'); smack(0.012); }
          if (d.stuck <= 0) { m().part = null; m().open = false; d.tip = null; d.wait = 46; setState('rest'); }
        }
      },
    };

    // ---------- 2막 · 집중 대 집중 ----------
    const focus = {
      enter(b, d) {
        Object.assign(d, { mark: null, t: 0, dashTo: 0, wall: 0, warn: 0 });
        b.x = 500;
        resetPlayer(G.player, 160);
        say('집중 모드는 너만 있는 줄 알아?', 110);
        hint('돌진은 표시에서 벗어나 피하기 → 벽에 박힌 고글을 치고, 상처가 나면 우클릭 조준으로 파괴');
        setState('aim');
      },
      step(b, d) {
        const state = m().state, p = G.player, s = m().st;
        const speed = m().broken.goggles ? 0.7 : 1;   // 고글이 깨지면 조준이 느려짐
        if (state === 'aim') {
          m().open = false; face(b); b.forcePose = 'focus';
          if (s < 60 / speed) d.mark = { x: p.x, y: p.y - 24 };   // 조준선이 따라다니다가
          if (s === Math.round(60 / speed)) sfx('lock');           // 굳습니다
          if (s > 92 / speed) { setState('dash'); b.dir = Math.sign(d.mark.x - b.x) || 1; sfx('whoosh'); }
        } else if (state === 'dash') {
          b.forcePose = 'lunge';
          b.x += b.dir * 11;
          if (touching(b.x, b.y - 28, 22)) hurt(14, b.x);
          if (b.x < 40 || b.x > W - 40) {
            b.x = clamp(b.x, 40, W - 40); setState('wall'); sfx('crash'); quake(20);
            d.wall = 150;
          }
        } else {
          d.wall--; m().open = true; m().factor = 0.3; b.forcePose = 'hurt';
          const part = d.part || (d.part = { name: 'goggles', r: 18 });
          part.x = b.x - b.dir * 6; part.y = b.y - 50; m().part = part;
          if (hitPart(part) === true) smack(0.016);
          if (d.wall <= 0) { m().part = null; m().open = false; d.mark = null; setState('aim'); }
        }
      },
    };

    // ---------- 3막 · 상쇄 ----------
    const clash = {
      enter(b, d) {
        Object.assign(d, { light: 0, fly: 0, box: null, open: 0, drop: null });
        b.x = 460;
        resetPlayer(G.player, 200);
        say('쳐 봐ㅋㅋㅋ 한 대만 쳐 봐.', 110);
        hint('대검의 하얀 빛이 칼끝에 닿는 박자에 대검을 맞받아치기');
        setState('rise');
      },
      step(b, d) {
        const state = m().state, s = m().st, p = G.player;
        const slow = m().broken.sword ? 0.75 : 1;
        if (state === 'rise') {
          m().open = false; b.forcePose = 'windup';
          if (s < 24) face(b);
          b.x += clamp(p.x + (p.x < 320 ? 96 : -96) - b.x, -1.2, 1.2);
          const light = Math.round(s * slow);
          d.light = light / PEAK;
          if (light % 20 === 0) sfx('charge', light / 20);
          const blade = d.box || (d.box = {});
          Object.assign(blade, { x: b.dir > 0 ? b.x : b.x - 96, y: b.y - 90, w: 96, h: 80 });
          if (struck(blade)) {
            if (light >= WINDOW[0] && light <= WINDOW[1]) {
              sfx('parry'); quake(28); stop(14); burst(p.x + p.facing * 40, p.y - 40, 130, '#fff');
              d.fly = 1; d.open = 150; d.drop = null; smack(0.055); setState('open');
              say('아니… 내 무기가…', 120, '#cfd6ff');
            } else { sfx('clang'); hurt(8, b.x); bubble(b.x, b.y - 92, '아직 아니야ㅋㅋ', 40); }
            return;
          }
          if (light > WINDOW[1] + 4) { b.forcePose = 'swing'; sfx('slam'); quake(20); if (inFront(b, 150)) hurt(15, b.x); setState('rest'); }
        } else if (state === 'rest') {
          b.forcePose = 'pant';
          if (s > 60) { d.light = 0; setState('rise'); }
        } else {
          d.open--; m().open = true; m().factor = 0.35; b.forcePose = 'look';
          if (d.open === 60) { d.drop = 1; }
          if (d.open === 30) { sfx('tock'); bubble(b.x, b.y - 92, '콩', 40); }
          if (d.open <= 0) { m().open = false; d.fly = 0; d.drop = null; d.light = 0; setState('rise'); }
        }
      },
    };

    // ---------- 4막 · 덫과 섬광 ----------
    const trapAct = {
      enter(b, d) {
        Object.assign(d, { trap: null, orb: null, wait: 40, hang: 0, swing: 0, blind: 0, ang: 0 });
        b.x = 520;
        resetPlayer(G.player, 130);
        hint('섬광구슬은 터지기 전에 망치로 치기 · 눈먼 추랑이를 제 덫에 걸리게 → 그네처럼 때리기');
        setState('rest');
      },
      step(b, d) {
        const state = m().state, p = G.player, s = m().st;
        if (state === 'rest') {
          m().open = false; b.forcePose = 'note';
          b.x += clamp((p.x < 320 ? 540 : 100) - b.x, -4, 4);
          if (--d.wait <= 0) {
            if (!d.trap) { d.trap = { x: clamp((b.x + p.x) / 2, 120, W - 120) }; sfx('lock'); bubble(d.trap.x, GROUND - 40, '밟지 마시오', 70); }
            setState('throw');
          }
        } else if (state === 'throw') {
          b.forcePose = 'windup'; face(b);
          if (s === 20 && !m().broken.trap) { d.orb = { x: b.x, y: b.y - 40, t: 0, r: 13, back: false }; sfx('throw'); }
          if (!d.orb) { if (s > 90) { d.wait = 60; setState('rest'); } return; }
          const o = d.orb;
          if (!o.back) {
            o.t++;
            o.x += clamp(p.x + p.facing * 34 - o.x, -5, 5); o.y += clamp(p.y - 34 - o.y, -4, 4);
            if (o.t === 24 || o.t === 48) sfx('beep');
            if (struck(o)) { o.back = true; sfx('parry'); }
            else if (o.t >= 72) { d.orb = null; sfx('flash'); m().confuse = 100; hurt(7, o.x); say('눈이! 좌우가 뒤집혔다', 80, '#ff9db5'); d.wait = 90; setState('rest'); }
          } else {
            o.x += clamp(b.x - o.x, -9, 9); o.y += clamp(b.y - 40 - o.y, -9, 9);
            if (Math.abs(o.x - b.x) < 10) { d.orb = null; sfx('flash'); bubble(b.x, b.y - 92, '★ ★ 계획대로…!', 60); d.blind = 0; setState('blind'); b.dir = Math.sign(p.x - b.x) || 1; }
          }
        } else if (state === 'blind') {
          b.forcePose = 'lunge';
          b.x += b.dir * 4.4;
          if (touching(b.x, b.y - 26, 20)) hurt(12, b.x);
          if (d.trap && Math.abs(b.x - d.trap.x) < 12) { setState('hang'); d.hang = 260; d.swing = 0; d.ang = 0; sfx('snap'); say('야!!! 이거 설치한 사람이 나야!', 120, '#ff9db5'); }
          else if (b.x < 30 || b.x > W - 30) { b.x = clamp(b.x, 30, W - 30); d.trap = null; d.wait = 40; setState('rest'); }
        } else {
          d.hang--; m().open = true; m().factor = 0.3;
          b.forcePose = 'down';
          d.ang = Math.sin(s * 0.09) * Math.min(1.1, d.swing * 0.34);
          b.x = d.trap.x + Math.sin(d.ang) * 74; b.y = GROUND - 120 + Math.cos(d.ang) * 90;
          const part = d.part || (d.part = { name: 'trap', r: 24 });
          part.x = b.x; part.y = b.y - 34; m().part = part;
          if (hitPart(part) === true) { d.swing++; sfx('thud'); smack(0.014); if (d.swing >= 4) { sfx('snap'); quake(24); smack(0.05); d.hang = Math.min(d.hang, 50); b.y = GROUND; d.fell = true; } }
          if (d.fell) { b.y = GROUND; b.x += clamp(d.trap.x - b.x, -4, 4); b.forcePose = 'hurt'; }
          if (d.hang <= 0) { m().part = null; m().open = false; d.trap = null; d.fell = false; b.y = GROUND; d.wait = 50; setState('rest'); }
        }
        if (d.trap && m().state !== 'hang' && p.onGround && Math.abs(p.x - d.trap.x) < 14) { d.trap = null; sfx('snap'); hurt(10, p.x + 1); }
      },
    };

    // ---------- 5막 · 고기와 뚱발이 ----------
    const meat = {
      enter(b, d) {
        Object.assign(d, { grill: { x: 452, y: GROUND - 34, w: 44, h: 34 }, gauge: 0, open: 0, mount: null, reins: 0 });
        b.x = 500;
        resetPlayer(G.player, 120);
        m().song = 'bbq';
        say('잠깐. 고기 좀 굽고.', 100);
        hint('완벽해지기 전에 화로를 치기 · 뚱발이는 위에서 내려찍어 올라타 ←→ 로 벽에 처박기');
        setState('grill');
      },
      step(b, d) {
        const state = m().state, p = G.player, s = m().st;
        if (state === 'grill') {
          m().open = false; b.forcePose = 'grill'; b.x = d.grill.x + 46; m().song = 'bbq';
          d.gauge = s / 260;
          if (s % 40 === 0) sfx('sizzle');
          if (struck(d.grill)) {
            sfx('clang'); d.open = 160; setState('sad'); smack(0.05); say('……어?', 120, '#cfd6ff');
          } else if (s >= 260) { setState('ride'); m().song = null; d.mount = { x: b.x, v: -5, t: 0 }; sfx('horn'); say('뚱발이!', 70, '#fff1b5'); }
        } else if (state === 'sad') {
          d.open--; m().open = true; m().factor = 0.4; b.forcePose = 'look'; m().song = null;
          if (d.open <= 0) { m().open = false; d.gauge = 0; setState('grill'); }
        } else if (state === 'ride') {
          const q = d.mount;
          m().open = false; b.forcePose = 'ride';
          q.t++; q.x += q.v;
          if (q.x < 60 || q.x > W - 60) { q.x = clamp(q.x, 60, W - 60); q.v = -q.v; sfx('thud'); }
          b.x = q.x; b.y = GROUND - 34; b.dir = Math.sign(q.v) || 1;
          if (q.t % 110 === 70) { q.high = (q.t / 110 | 0) % 2 === 1; bubble(b.x, b.y - 90, q.high ? '높이!' : '낮게!', 30); }
          if (q.t % 110 === 100) { sfx('whoosh'); if (Math.abs(p.x - b.x) < 120 && (q.high ? p.y < GROUND - 26 || !m().prev.down : p.y > GROUND - 40) && !(q.high && m().prev.down)) hurt(12, b.x); }
          if ((p.plunge || (!p.onGround && p.vy > 0)) && Math.abs(p.x - q.x) < 40 && p.y > GROUND - 96 && p.y < GROUND - 30) {
            setState('reins'); d.reins = 260; p.plunge = false; sfx('grab'); say('내 뚱발이야! 내려!', 100, '#ff9db5'); q.v = 0;
          } else if (touching(q.x, GROUND - 18, 26)) hurt(10, q.x);
          if (q.t > 560) { d.mount = null; b.y = GROUND; setState('grill'); }
        } else {
          const q = d.mount;
          d.reins--;
          q.v = clamp(q.v + (m().prev.right ? 0.3 : 0) - (m().prev.left ? 0.3 : 0), -7, 7);
          q.x += q.v;
          b.x = q.x + 14; b.y = GROUND - 34; b.forcePose = 'swing';
          p.x = q.x - 16; p.y = GROUND - 40; p.vx = 0; p.vy = 0; p.onGround = false; p.plunge = false;
          m().open = true; m().factor = 0.2;
          const part = d.part || (d.part = { name: 'mount', r: 22 });
          part.x = q.x + 4; part.y = GROUND - 30; m().part = part;
          if (hitPart(part) === true) smack(0.012);
          if (q.x < 60 || q.x > W - 60) {
            const hard = Math.abs(q.v) > 3.5;
            q.x = clamp(q.x, 60, W - 60); q.v = -q.v * 0.3;
            if (hard) { sfx('crash'); quake(30); stop(10); burst(q.x, GROUND - 40, 120, '#ffd35a'); smack(0.085); say('뚱발이이이!', 90, '#ff9db5'); d.reins = 0; }
          }
          if (d.reins <= 0) { m().part = null; m().open = false; d.mount = null; b.y = GROUND; b.x = clamp(b.x, 80, W - 80); p.vy = -8; setState('grill'); }
        }
      },
    };

    return { quest, charge, focus, clash, trap: trapAct, meat };
  }

  Object.assign(acts, { REACH, PEAK, WINDOW });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.WILDS_ACTS = acts;
})(this);
