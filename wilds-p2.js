/* 와일즈 추랑이 — 2페이즈(이상 기후)와 마지막(있는 거 다 쓰기). */
(function (root) {
  'use strict';

  const WEATHER = [{ id: 'rain', name: '폭우' }, { id: 'sand', name: '모래바람' }, { id: 'thunder', name: '뇌우' }];
  const NEED = 12;   // 마지막 힘겨루기: 클릭과 키를 각각

  function acts(ctx) {
    const { G, rng, W, GROUND, clamp, sfx, quake, stop, burst, say, bubble, hint, hurt, smack, hitPart, struck, touching,
      setState, finishBoss, resetPlayer, transition } = ctx;
    const m = () => G.wx;
    const bodyBox = (b) => ({ x: b.x - 32, y: b.y - 70, w: 64, h: 70 });
    const face = (b) => { b.dir = Math.sign(G.player.x - b.x) || 1; };
    const tipUp = (b) => ({ x: b.x + b.dir * 12, y: b.y - 170 });

    // 2페이즈와 마지막이 함께 쓰는 기술. 부서진 장비의 기술은 빠집니다.
    function pickMove(d) {
      const list = ['wide', 'charge'];
      if (!m().broken.trap) list.push('flash');
      if (!m().broken.mount) list.push('rush');
      if (!m().broken.sword) list.push('spin');
      return list[d.n++ % list.length];
    }
    function startMove(b, d) {
      d.move = pickMove(d); d.mt = 0; face(b);
      if (d.move === 'charge') bubble(b.x, b.y - 92, '모으기!!!', 50);
    }
    // 한 기술이 끝나면 true
    function moveStep(b, d, rain) {
      const p = G.player, s = ++d.mt;
      if (d.move === 'wide') {          // 화면 절반을 쓰는 가로 베기: 뛰어넘기
        if (s < 46) { face(b); b.forcePose = 'windup'; }
        else {
          b.forcePose = 'swing';
          if (s === 46) sfx('whoosh');
          d.arc = { x: b.x + b.dir * Math.min(rain ? 640 : 320, (s - 46) * (rain ? 24 : 16)) };
          if (s < 66 && Math.abs(p.x - d.arc.x) < 20 && p.y > GROUND - 30) hurt(14, b.x);
          if (s > 70) { d.arc = null; return true; }
        }
      } else if (d.move === 'charge') { // 모아베기: 뒤로 피하기
        if (s < 56) { face(b); b.forcePose = 'windup'; }
        else if (s < 74) b.forcePose = 'focus';
        else if (s === 74) {
          b.forcePose = 'swing'; sfx('slam'); quake(24); burst(b.x + b.dir * 140, GROUND - 10, 90, '#ffd35a');
          const front = (p.x - b.x) * b.dir;
          if (front > -26 && front < 260 && p.y > GROUND - 90) hurt(17, b.x);
        } else if (s > 90) return true;
      } else if (d.move === 'flash') {  // 섬광구슬: 터지기 전에 치기
        b.forcePose = 'windup';
        if (s === 14) { d.orb = { x: b.x, y: b.y - 40, r: 13, t: 0, back: false }; sfx('throw'); }
        const o = d.orb;
        if (o) {
          if (!o.back) {
            o.t++; o.x += clamp(p.x + p.facing * 34 - o.x, -5.5, 5.5); o.y += clamp(p.y - 34 - o.y, -4, 4);
            if (o.t === 20 || o.t === 40) sfx('beep');
            if (struck(o)) { o.back = true; sfx('parry'); }
            else if (o.t >= 62) { d.orb = null; sfx('flash'); m().confuse = 90; hurt(7, o.x); }
          } else {
            o.x += clamp(b.x - o.x, -10, 10); o.y += clamp(b.y - 40 - o.y, -10, 10);
            if (Math.abs(o.x - b.x) < 12) { d.orb = null; sfx('flash'); d.dazed = 60; return true; }
          }
        } else if (s > 20) return true;
      } else if (d.move === 'rush') {   // 뚱발이 돌진: 뛰어넘기
        if (s < 34) { face(b); b.forcePose = 'ride'; if (s === 1) sfx('horn'); }
        else {
          b.forcePose = 'ride'; b.x += b.dir * (rain ? 10 : 8.5);
          if (touching(b.x, b.y - 20, 26)) hurt(13, b.x);
          if (b.x < 40 || b.x > W - 40) { b.x = clamp(b.x, 40, W - 40); quake(12); sfx('thud'); return true; }
        }
      } else {                          // 회전 베기: 떨어져 있기
        if (s < 40) b.forcePose = 'windup';
        else {
          b.forcePose = 'swing'; b.rot = (s - 40) * 0.5; b.x += Math.sign(p.x - b.x) * 2.4;
          if (s % 14 === 0) sfx('whoosh');
          if (Math.abs(p.x - b.x) < 70 && p.y > GROUND - 70) hurt(11, b.x);
          if (s > 96) { b.rot = 0; return true; }
        }
      }
      return false;
    }

    // ---------- 2페이즈 · 이상 기후 ----------
    const storm = {
      enter(b, d) {
        Object.assign(d, { n: 0, weather: 0, wt: 0, rest: 50, move: null, mt: 0, arc: null, orb: null, bolt: 0, boltCd: 200, raise: 0, open: 0, dazed: 0, flashT: 0 });
        b.x = 470;
        resetPlayer(G.player, 160);
        say('이번엔 니가 때릴 차례 없어.', 110, '#ff9db5');
        hint('기술 사이의 빈틈을 치기 · 번개 칠 때 치켜든 칼끝을 마우스로 클릭(망치 던지기)');
      },
      step(b, d) {
        const p = G.player, mouse = m().mouse;
        if (++d.wt > 480) { d.wt = 0; d.weather = (d.weather + 1) % WEATHER.length; sfx('thunder'); say(WEATHER[d.weather].name + '!', 80, '#cfd6ff'); }
        const rain = WEATHER[d.weather].id === 'rain';
        if (rain && p.onGround) p.vx += p.facing * 0.12;   // 미끄러움
        if (d.flashT > 0) d.flashT--;
        if (d.raise > 0) {   // 번개를 받으려 대검을 높이
          d.raise--; b.forcePose = 'cheer'; m().open = false;
          const tip = tipUp(b);
          if (mouse.click && Math.hypot(mouse.x - tip.x, mouse.y - tip.y) < 34) {
            sfx('thunder'); d.flashT = 24; quake(30); stop(12); burst(tip.x, tip.y, 130, '#fff6a8');
            d.raise = 0; d.open = 100; smack(0.08); say('오? 오오오? 야 이거 봐… 앗 따가!', 120, '#ff9db5');
          } else if (d.raise === 0) {
            sfx('thunder'); d.flashT = 18; quake(20);
            d.charged = 320; say('대검에 번개가 붙었다', 80, '#ff9db5');
          }
          return;
        }
        if (d.charged > 0) d.charged--;
        if (d.open > 0) { d.open--; m().open = true; m().factor = 0.5; b.forcePose = 'hurt'; if (d.open === 0) { m().open = false; d.rest = 30; d.move = null; b.forcePose = null; } return; }
        if (WEATHER[d.weather].id === 'thunder' && --d.boltCd <= 0 && !d.move) { d.raise = 100; d.boltCd = 260; sfx('charge', 4); bubble(b.x, b.y - 92, '번개야 와라!', 60); return; }
        if (!d.move) {
          m().open = true; m().factor = d.dazed > 0 ? 0.7 : 0.35; b.forcePose = d.dazed > 0 ? 'hurt' : 'pant';
          if (d.dazed > 0) { d.dazed--; if (d.dazed === 30) smack(0.04); return; }
          if (--d.rest <= 0) { startMove(b, d); m().open = false; }
          return;
        }
        m().open = false;
        if (moveStep(b, d, rain)) {
          if (d.charged > 0 && d.move !== 'flash') { sfx('thunder'); d.zap = { x: clamp(p.x, 30, W - 30), t: 34 }; }
          d.move = null; d.rest = 56;
        }
        if (d.zap && --d.zap.t <= 0) { if (Math.abs(p.x - d.zap.x) < 34) hurt(12, d.zap.x + 1); burst(d.zap.x, GROUND - 20, 60, '#fff6a8'); d.zap = null; }
      },
    };

    // ---------- 마지막 · 있는 거 다 쓰기 ----------
    const final = {
      enter(b, d) {
        const all = ['sword', 'goggles', 'trap', 'mount'].every((k) => m().broken[k]);
        Object.assign(d, { n: 0, move: null, mt: 0, rest: 40, arc: null, orb: null, dazed: 0, left: all ? 150 : 520, mouse: 0, keys: 0, clash: 0 });
        b.x = 500;
        resetPlayer(G.player, 160);
        m().song = 'hunt2';
        say('오천만 원. 너 오늘 무조건 잡는다.', 130, '#ff9db5');
        hint('버텨 내기 → 마지막 정면 충돌에서 마우스 클릭과 Z를 함께 연타');
        setState('hunt');
      },
      step(b, d) {
        const p = G.player, mouse = m().mouse;
        if (m().state === 'hunt') {
          d.left--;
          if (d.dazed > 0) { d.dazed--; m().open = true; m().factor = 0.5; b.forcePose = 'hurt'; return; }
          if (!d.move) {
            m().open = true; m().factor = 0.3; b.forcePose = 'pant';
            if (d.left <= 0) { setState('clash'); m().open = false; d.clash = 620; d.mouse = 0; d.keys = 0; sfx('drum'); say('마지막이다!', 80, '#fff1b5'); return; }
            if (--d.rest <= 0) { startMove(b, d); m().open = false; }
            return;
          }
          if (moveStep(b, d, false)) { d.move = null; d.rest = 34; }
          return;
        }
        // 정면 충돌
        m().open = false; b.rot = 0; b.forcePose = 'swing'; b.dir = -1;
        b.x = 372; b.y = GROUND; p.x = 268; p.y = GROUND; p.vx = 0; p.vy = 0; p.facing = 1;
        p.invuln = Math.max(p.invuln, 2);
        d.clash--;
        if (mouse.click) { d.mouse = Math.min(NEED, d.mouse + 1); sfx('hit'); }
        if (m().pressed.attack) { d.keys = Math.min(NEED, d.keys + 1); sfx('hit'); }
        if (d.clash % 50 === 0) { d.mouse = Math.max(0, d.mouse - 1); d.keys = Math.max(0, d.keys - 1); }
        if (d.mouse >= NEED && d.keys >= NEED) {
          sfx('break'); quake(34); stop(18); burst(320, GROUND - 60, 160, '#fff');
          transition('ending');
          d.stage = { shards: 0, hit: 0, stamp: 0 };
        } else if (d.clash <= 0) {
          p.invuln = 0; hurt(20, b.x); p.vx = -9; say('밀렸다! 다시!', 80, '#ff9db5');
          d.left = 150; d.rest = 40; d.move = null; setState('hunt');
        }
      },
      ending(b, d, t) {
        const st = d.stage;
        b.x = 372; b.y = GROUND; b.rot = 0;
        if (t === 1) { m().barGone = true; b.forcePose = 'hurt'; say('ㅋㅋㅋ 이번엔… 내가… 쩍… 어?', 100, '#fff1d6'); }
        if (t === 90) { st.shards = 1; sfx('break'); quake(26); }
        if (t === 150) { st.hit = 1; b.forcePose = 'down'; sfx('slam'); quake(34); }
        if (t === 230) say('……오천만 원……', 140, '#cfd6ff');
        if (t >= 250) b.forcePose = 'dead';
        if (t === 390) sfx('tock');
        if (t === 440) { st.stamp = t; sfx('stamp'); quake(20); }
        if (t >= 560) finishBoss(b);
      },
    };

    return { storm, final };
  }

  Object.assign(acts, { WEATHER, NEED });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.WILDS_P2 = acts;
})(this);
