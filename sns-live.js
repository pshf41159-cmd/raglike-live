/* SNS 추랑이 — 2페이즈(라이브)와 마지막(실시간 1위). */
(function (root) {
  'use strict';

  const BTN_CHEER = { x: 96, y: 62, w: 90, h: 26 }, BTN_TAUNT = { x: 194, y: 62, w: 90, h: 26 };
  const CHAT = { x: 500, y: 96, w: 134, h: 130 };
  const CHEER_WORDS = ['힘내', '화이팅', '파이팅', '응원', '좋아', '멋', '귀여'];
  const TAUNT_WORDS = ['노잼', '별로', '재미없', '못하', '싫', '구려', '해지', '구취'];
  const POSES = ['cheer', 'normal', 'aim', 'squeeze', 'sit', 'tap'];

  function acts(ctx) {
    const { G, rng, W, GROUND, clamp, sfx, quake, stop, burst, say, bubble, hint, like, hurt, smack, struck, touching, inside,
      setState, finishBoss, resetPlayer, transition, floorHp } = ctx;
    const m = () => G.sx;

    // ---------- 2페이즈 · 라이브 ----------
    function chat(d, text, who) {
      if (!text) return false;
      const plain = text.replace(/\s/g, '');
      const bad = TAUNT_WORDS.some((w) => plain.includes(w)), good = !bad && CHEER_WORDS.some((w) => plain.includes(w));
      d.comments.push({ who: who || '시청자', text, good, bad });
      if (d.comments.length > 7) d.comments.shift();
      sfx('type');
      if (good && d.shieldCool <= 0) { d.shield = 170; d.shieldCool = 420; sfx('ding'); say('긍정 댓글이 방패가 됐다!', 70, '#8be8a8'); }
      if (bad && d.tauntCool <= 0) {
        d.open = 150; d.tauntCool = 460; sfx('horn');
        say("'" + text.slice(0, 12) + "'? 누구야! 누가 썼어!", 110, '#ff9db5');
      }
      return true;
    }
    const live = {
      chat,
      enter(b, d) {
        Object.assign(d, { comments: [], shield: 0, shieldCool: 0, tauntCool: 0, open: 0, items: [], next: 60, n: 0, block: null, blockT: 260, black: 0, clearT: 0 });
        b.x = 440;
        resetPlayer(G.player, 160);
        m().typingOn = true;
        say('LIVE! 댓글 많이 달아 줘!', 90);
        hint("댓글: '힘내' 방패 · '노잼' 흥분시키기 · 날아오는 '차단' 단추는 망치로 되치기");
        chat(d, '오 라그다', '시청자1'); d.shield = 0; d.shieldCool = 0;
      },
      step(b, d) {
        const s = m().st, p = G.player, mouse = m().mouse;
        if (d.shield > 0) { d.shield--; p.invuln = Math.max(p.invuln, 2); }
        if (d.shieldCool > 0) d.shieldCool--;
        if (d.tauntCool > 0) d.tauntCool--;
        if (mouse.click && inside(mouse, BTN_CHEER)) chat(d, '추랑아 힘내… 아니 라그 힘내', '나');
        if (mouse.click && inside(mouse, BTN_TAUNT)) chat(d, '추랑이 방송 노잼', '나');
        m().typingOn = d.black === 0;
        if (d.black > 0) {   // 자기를 차단해 화면이 검게
          d.black--; m().open = true; m().factor = 0.5; b.forcePose = 'lie';
          if (d.black === 0) { m().open = false; m().factor = 0.3; b.forcePose = null; }
          return;
        }
        if (d.open > 0) { d.open--; m().open = true; m().factor = 0.45; b.forcePose = 'squeeze'; if (d.open === 0) { m().open = false; b.forcePose = null; } }
        else {
          m().open = true; m().factor = 0.12;
          b.x += clamp(420 + Math.sin(s * 0.02) * 150 - b.x, -2.2, 2.2);
          b.dir = Math.sign(p.x - b.x) || 1;
          b.forcePose = d.next < 20 ? 'aim' : null;
          // 사진·게시물·태그·챌린지가 겹쳐 옵니다
          if (--d.next <= 0) {
            const kind = ['photo', 'post', 'tag', 'butt'][d.n++ % 4];
            if (kind === 'photo') d.items.push({ kind, x: p.x, y: -90, t: 46 });
            else if (kind === 'post') d.items.push({ kind, x: W + 40, y: GROUND - 26, vx: -4.2 });
            else if (kind === 'tag') d.items.push({ kind, x: b.x, y: b.y - 50 });
            else d.items.push({ kind, x: p.x, y: GROUND, t: 40 });
            d.next = 52; sfx('whoosh');
          }
        }
        for (const q of d.items) {
          if (q.kind === 'photo') { if (--q.t <= 0) { q.y += 18; if (q.y >= GROUND - 46) { q.dead = true; sfx('slam'); quake(9); if (Math.abs(p.x - q.x) < 36) hurt(10, q.x + 1); } } }
          else if (q.kind === 'post') { q.x += q.vx; if (struck({ x: q.x - 22, y: q.y - 30, w: 44, h: 56 })) { q.dead = true; sfx('smack'); like('me', 4); } else if (touching(q.x, q.y, 22)) { q.dead = true; hurt(9, q.x); } if (q.x < -50) q.dead = true; }
          else if (q.kind === 'tag') { const a = Math.atan2(p.y - 30 - q.y, p.x - q.x); q.x += Math.cos(a) * 3; q.y += Math.sin(a) * 3; if (struck({ x: q.x, y: q.y, r: 16 })) { q.dead = true; sfx('smack'); like('me', 4); } else if (Math.hypot(q.x - p.x, q.y - (p.y - 30)) < 18) { q.dead = true; hurt(8, q.x); } }
          else if (--q.t === 0) { q.dead = true; sfx('slam'); quake(11); burst(q.x, GROUND - 10, 60, '#ff8fc1'); if (Math.abs(p.x - q.x) < 44 && p.y > GROUND - 50) hurt(11, q.x + 1); }
        }
        d.items = d.items.filter((q) => !q.dead);
        // 차단 단추: 되치면 추랑이가 자기를 차단합니다
        if (!d.block && --d.blockT <= 0) { d.block = { x: b.x, y: b.y - 60, back: false, r: 20 }; say('댓글창 차단!', 70, '#ff9db5'); sfx('beep'); d.blockT = 330; }
        if (d.block) {
          const q = d.block, tx = q.back ? b.x : p.x, ty = q.back ? b.y - 34 : p.y - 30;
          const a = Math.atan2(ty - q.y, tx - q.x), sp = q.back ? 8 : 3;
          q.x += Math.cos(a) * sp; q.y += Math.sin(a) * sp;
          if (!q.back && struck(q)) { q.back = true; sfx('smack'); }
          else if (Math.hypot(tx - q.x, ty - q.y) < 18) {
            d.block = null;
            if (q.back) { d.black = 200; d.items = []; sfx('block'); say('어? 내 화면! 내 화면!', 120, '#ff9db5'); smack(0.11); }
            else { d.comments = []; d.shield = 0; d.shieldCool = 360; d.tauntCool = Math.max(d.tauntCool, 360); sfx('block'); say('댓글창이 막혔다', 70, '#ff9db5'); }
          }
        }
      },
    };

    // ---------- 마지막 · 실시간 1위 ----------
    function newHeart(b, d) {
      d.heart = { x: b.x, y: 60, fall: 0, flip: false, up: 0 };
      d.face = 0; d.faceT = 0; d.shots = 0;
      setState('heart');
    }
    const heart = {
      enter(b, d) {
        b.x = 440;
        resetPlayer(G.player, 160);
        say('이거 맞으면 너 영원히 짤이야!', 130, '#ff9db5');
        hint('추랑이 얼굴이 가장 웃긴(납작) 순간에 마우스 클릭 → 색이 바뀐 하트를 뛰어올라 치기');
        newHeart(b, d);
      },
      step(b, d) {
        const s = m().st, p = G.player, mouse = m().mouse, h = d.heart;
        if (m().state !== 'heart') return;
        if (++d.faceT >= (POSES[d.face] === 'squeeze' ? 34 : 26)) { d.faceT = 0; d.face = (d.face + 1) % POSES.length; }
        b.forcePose = h.flip ? 'squeeze' : POSES[d.face];
        h.x = b.x;
        if (!h.flip) {
          if (mouse.click && d.shots <= 0 && inside(mouse, { x: b.x - 34, y: b.y - 78, w: 68, h: 76 })) {   // 카메라 화각 안에 얼굴을 담아야 함
            sfx('shutter');
            if (POSES[d.face] === 'squeeze') { h.flip = true; sfx('crowd'); like('me', 400); say('그 사진 올리지 마… 올리지 마!', 130, '#ff9db5'); }
            else { d.shots = 60; say('평범한 사진… 아무도 안 본다', 50); }
          }
          if (d.shots > 0) d.shots--;
        }
        if (h.up > 0) {   // 쳐 올린 하트가 되떨어집니다
          h.up--; h.y -= 7;
          if (h.up === 0) {
            sfx('boom'); quake(30); stop(12);
            burst(b.x, b.y - 40, 140, '#ff5d8f');
            transition('ending');
            d.stage = { tiles: 0, pull: 0, stamp: 0 };
          }
          return;
        }
        h.y += (h.flip ? 0.55 : 0.5) * (m().likes.boss > m().likes.me ? 1.15 : 1);
        if (struck({ x: h.x - 52, y: h.y - 44, w: 104, h: 92 })) {
          if (h.flip) { h.up = 14; sfx('smack'); }
          else { sfx('clink'); say('아직 무거워서 안 밀린다!', 50, '#fff1b5'); }
        }
        if (h.y > GROUND - 96) {
          sfx('slam'); quake(20); p.invuln = 0; hurt(22, b.x);
          say('실패! 다시 올린다!', 70, '#ff9db5');
          newHeart(b, d);
        }
      },
      ending(b, d, t) {
        const st = d.stage;
        b.x = 440; b.y = GROUND; b.sq = 0;
        if (t === 1) { b.forcePose = 'squeeze'; sfx('crash'); }
        if (t <= 100) { st.tiles = t / 100; if (t % 8 === 0) sfx('shutter'); }
        if (t === 140) { b.forcePose = 'tap'; st.pull = 1; sfx('swipe'); say('이게… 1위…?', 130, '#cfd6ff'); }
        if (t > 150 && t < 300 && t % 36 === 0) sfx('ding');
        if (t === 330) { b.forcePose = 'down'; st.pull = 0; st.dead = true; sfx('thud'); }
        if (t === 420) { st.stamp = t; sfx('stamp'); quake(20); }
        if (t >= 530) finishBoss(b);
      },
    };

    return { live, heart };
  }

  Object.assign(acts, { BTN_CHEER, BTN_TAUNT, CHAT, POSES });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.SNS_LIVE = acts;
})(this);
