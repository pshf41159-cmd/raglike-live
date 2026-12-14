/* 마술사 추랑이 — 2페이즈(진짜 마술)와 마지막(망토). */
(function (root) {
  'use strict';

  const BRIM = { r: 24 };
  const ENTRY = 150;                                  // 마지막: 망토 안으로 가는 모자
  const HOLD = [{ x: 210, y: 236 }, { x: 430, y: 236 }, { x: 250, y: 298 }, { x: 390, y: 298 }];   // 두 손 두 발
  const EXITS = [130, 320, 510];

  function acts(ctx) {
    const { G, rng, W, GROUND, clamp, sfx, quake, stop, burst, say, bubble, hint, hurt, smack, struck, touching, inside, lit,
      setState, finishBoss, resetPlayer, transition } = ctx;
    const m = () => G.mg;
    const bodyBox = (b) => ({ x: b.x - 34, y: b.y - 74, w: 68, h: 74 });
    const brim = (b) => ({ x: b.x, y: b.y - 92 });

    // ---------- 2페이즈 · 진짜 마술 ----------
    const magic = {
      enter(b, d) {
        Object.assign(d, { rect: null, next: 90, stars: 0, heavy: 0, open: 0, shots: [], fire: 70 });
        b.x = 440;
        resetPlayer(G.player, 160);
        m().dark = 0.14;
        say('더 때려 봐! 전부 내가 가질게!', 130, '#ff9db5');
        hint('흰 사각형 밖으로 · 때린 별은 모자에 쌓임 → 모자가 무거워지면 챙을 마우스로 클릭해 뒤집기');
      },
      step(b, d) {
        const s = m().st, p = G.player, mouse = m().mouse;
        if (d.open > 0) { d.open--; m().open = true; m().factor = 0.5; b.forcePose = 'flat'; if (d.open === 0) { m().open = false; b.forcePose = null; } return; }
        m().open = false;
        if (d.rect) {
          const r = d.rect;
          if (--r.t === 0) {
            sfx('vanish'); quake(14); r.gone = 26;
            if (inside({ x: p.x, y: p.y - 22 }, r)) { p.invuln = 0; hurt(14, r.x + r.w / 2); }
            d.shots = d.shots.filter((q) => !inside(q, r));
          }
          if (r.t < 0 && --r.gone <= 0) d.rect = null;
        }
        if (d.heavy > 0) {   // 모자가 무거워 낑낑
          d.heavy--; b.forcePose = 'tell';
          b.x += Math.sin(s * 0.4) * 0.6;
          if (mouse.click && lit(brim(b), BRIM.r + 10)) {
            sfx('rain'); quake(22); stop(8); burst(b.x, b.y - 50, 120, '#ffe45c');
            smack(Math.min(0.17, 0.022 * d.stars)); d.stars = 0; d.heavy = 0; d.open = 70;
            say('뒤집지는 말고!', 100, '#ff9db5');
          } else if (d.heavy === 0) {
            sfx('boom'); p.invuln = 0; hurt(18, b.x); d.stars = 0; say('모은 걸 전부 돌려줄게!', 90, '#ff9db5');
          }
          return;
        }
        b.x += clamp(360 + Math.sin(s * 0.02) * 200 - b.x, -2, 2);
        b.dir = Math.sign(p.x - b.x) || 1;
        b.forcePose = d.next < 26 ? 'snap' : null;
        if (struck(bodyBox(b))) {
          d.stars++; sfx('steal', d.stars); bubble(b.x, b.y - 100, '★' + d.stars, 40);
          if (d.stars >= 6) { d.heavy = 220; d.rect = null; sfx('creak'); say('(모자가 너무 무겁다)', 90, '#cfd6ff'); return; }
        }
        if (!d.rect && --d.next <= 0) {
          const x = clamp(p.x - 110, 0, W - 220);
          d.rect = { x, y: p.y - 130, w: 220, h: 150, t: 62, gone: 0 };
          d.next = 84; sfx('draw');
        }
        if (--d.fire <= 0) {
          const a = Math.atan2(p.y - 24 - (b.y - 40), p.x - b.x);
          d.shots.push({ x: b.x, y: b.y - 40, vx: Math.cos(a) * 3.4, vy: Math.sin(a) * 3.4, r: 9 });
          d.fire = 74; sfx('flick');
        }
        for (const q of d.shots) {
          q.x += q.vx; q.y += q.vy;
          if (struck(q)) { q.dead = true; sfx('clink'); }
          else if (touching(q.x, q.y, 6)) { q.dead = true; hurt(9, q.x); }
        }
        d.shots = d.shots.filter((q) => !q.dead && q.x > -20 && q.x < W + 20 && q.y > -20 && q.y < GROUND + 20);
      },
    };

    // ---------- 마지막 · 망토 ----------
    function placeExit(d) {
      d.pair = Math.floor(rng() * 3); d.exitT = 560; d.lit = [false, false, false]; d.boxes = [];
      setState('exit');
    }
    const cape = {
      enter(b, d) {
        Object.assign(d, { fall: 0, holds: HOLD.map((h) => ({ x: h.x, y: h.y, r: 16, done: false, seen: 0 })), pour: 0, next: 80, drops: [], freed: 0 });
        b.x = 320; b.forceHide = true;
        resetPlayer(G.player, 520);
        m().dark = 0.3;
        setState('fall');
        say('마지막 마술이야.', 100, '#ffffff');
        hint('망토가 내려오면 남은 모자 위에서 ↓ 로 뛰어들기');
      },
      step(b, d) {
        const s = m().st, p = G.player, state = m().state;
        if (state === 'fall') {
          d.fall = Math.min(1, s / 150);
          m().dark = 0.3 + 0.65 * d.fall;
          m().missing = Math.floor(d.fall * 7);
          if (s === 90) { m().barGone = true; sfx('inhale'); }
          if (s > 150 && Math.abs(p.x - ENTRY) < 26 && m().pressed.down) {
            setState('inside'); sfx('stretch'); b.forceHide = false; b.y = 270; b.x = 320; p.x = 100;
            say('보지 마! 무대 뒤는 보는 거 아니야!', 140, '#ff9db5');
            hint('손전등으로 붙잡고 있는 손발을 비춘 뒤 하나씩 내려치기');
            G.layout.plats = [[150, 270, 76], [414, 270, 76]];
          }
          return;
        }
        if (state === 'inside') {
          m().dark = 0.82;
          b.forcePose = 'cling'; b.y = 270 + Math.sin(s * 0.05) * 3; b.x = 320;
          for (const h of d.holds) {
            if (h.done) continue;
            if (lit(h, 44)) h.seen = 90; else if (h.seen > 0) h.seen--;
            if (h.seen > 0 && struck(h)) {
              h.done = true; d.freed++; d.pour = 40; sfx('rain'); quake(16); burst(b.x, b.y - 40, 90, '#ffe45c');
              m().missing = Math.max(0, m().missing - 2);
              smack(0.075);
              bubble(b.x, b.y - 90, ['손! 손!', '발이 미끄러져!', '안 돼, 객석이!', '내 체력바!'][d.freed - 1], 60);
            }
          }
          if (d.pour > 0) d.pour--;
          if (--d.next <= 0) { d.drops.push({ x: clamp(p.x + (rng() - 0.5) * 70, 20, W - 20), y: -16, r: 10 }); d.next = 62; }
          for (const o of d.drops) { o.y += 3; if (struck(o)) o.dead = true; else if (touching(o.x, o.y, 7)) { o.dead = true; hurt(8, o.x); } if (o.y > GROUND) o.dead = true; }
          d.drops = d.drops.filter((o) => !o.dead);
          if (d.freed === 4 && d.pour === 0) {
            d.drops = []; G.layout.plats = []; b.forceHide = true; m().barGone = true;
            placeExit(d);
            say('내가 사라지면… 다시 나타나겠지…?', 160, '#ffffff');
            hint('손전등으로 같은 리본(★)의 짝 모자를 찾아 망치로 눌러 버리기');
            sfx('inhale');
          }
          return;
        }
        // 출구 찾기
        m().dark = 0.9;
        d.exitT--;
        EXITS.forEach((x, i) => {
          if (lit({ x, y: GROUND - 16 }, 44)) d.lit[i] = true;
          const h = d.boxes[i] || (d.boxes[i] = { x: x - 26, y: GROUND - 34, w: 52, h: 34 });
          if (m().cine || !struck(h)) return;
          if (i === d.pair) {
            sfx('crush'); quake(30); stop(14); burst(x, GROUND - 16, 120, '#fff');
            transition('ending');
            d.stage = { x, stamp: 0 };
          } else { sfx('clink'); bubble(x, GROUND - 60, '빈 모자', 50); }
        });
        if (!m().cine && d.exitT <= 0) {
          sfx('boom'); p.invuln = 0; hurt(18, p.x + 1); say('짠! 다시 나타났습니다!', 90, '#ff9db5'); placeExit(d);
        }
      },
      ending(b, d, t) {
        const st = d.stage;
        b.x = st.x; b.y = GROUND;
        if (t === 1) { b.forceHide = true; m().hush = true; m().dark = 0.9; }
        if (t === 50) { say('어… 내 출구…', 110, '#cfd6ff'); sfx('creak'); }
        if (t === 130) { m().dark = 0.1; m().barGone = true; b.forceHide = false; b.forcePose = 'down'; b.x = st.x < 500 ? st.x + 70 : st.x - 70; sfx('rain'); }
        if (t > 130) { b.x = st.x < 500 ? st.x + 70 : st.x - 70; }
        if (t === 210) say('박수… 아직…', 110, '#cfd6ff');
        if (t === 300) sfx('thud');
        if (t === 420) { st.stamp = t; sfx('stamp'); quake(20); }
        if (t >= 530) finishBoss(b);
      },
    };

    return { magic, cape };
  }

  Object.assign(acts, { BRIM, ENTRY, HOLD, EXITS });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.MAGICIAN_P2 = acts;
})(this);
