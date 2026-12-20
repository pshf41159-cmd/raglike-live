/* 마술사 추랑이 1페이즈: 개막, 올라오는 카드, 컵·고리·톱·총알, 어디서 올라올까요.
   규칙만 담당합니다. 그림은 magician-view.js가 m.d와 m.decks를 읽어 그립니다. */
(function (root) {
  'use strict';

  const DECK_X = 320;
  const THREE = [110, 320, 530];

  // 카드가 내려가 있는 동안의 마술 네 가지. 2페이즈에서도 씁니다.
  function tricksOf(ctx) {
    const { G, rng, GROUND, clamp, lerp, around, sfx, quake, stop, burst, say, bubble, pose, hazard, swung, smack, boss } = ctx;
    const M = () => G.mg;
    const side = () => (G.player.x < 320 ? 1 : -1);      // 라그 반대편에서 시작합니다.
    const trap = (kind, x, t) => {                        // 추랑이가 자기 마술에 걸립니다.
      const m = M(), b = boss();
      m.stun = t; m.stunWhy = kind; m.chops = 0;
      b.x = clamp(x, 60, 580);
      pose(kind, t);
      sfx('lock');
      quake(8);
    };

    const list = {
      // 컵과 공: 섞다가 들어 올리면 쇠공이 굴러 나옵니다. 가끔 병아리.
      cups: {
        start(o) { const d = side(); Object.assign(o, { d, order: [0, 1, 2], ball: Math.floor(rng() * 3), chick: null, x: d > 0 ? 520 : 120 }); sfx('slide'); },
        step(o) {
          const t = o.t;
          if (t < 56 && t % 14 === 0) { o.order.push(o.order.shift()); sfx('slide'); }
          if (t === 60) {
            sfx('clink');
            const left = [0, 1, 2].filter((i) => i !== o.ball);
            o.chick = left[Math.floor(rng() * 2)];
            o.ballX = o.x + (o.ball - 1) * 56;
          }
          if (t === 70) say('이건 마지막에 나오는 건데.', 70);
          if (t > 76) {
            o.ballX -= o.d * 4.2;
            hazard(around(o.ballX, GROUND, 26, 26), 9, o.ballX + o.d * 20);
            if (t % 9 === 0) sfx('thud');
          }
          return t > 76 && (o.ballX < -30 || o.ballX > 670);
        },
      },
      // 링킹 링: 따로 오면 사이에 내려서고, 걸리면 높이 뜁니다. 확인용 고리는 되돌려 보냅니다.
      ring: {
        start(o) { const d = side(); Object.assign(o, { d, a: d > 0 ? 660 : -20, b: d > 0 ? 780 : -140, linked: false, link: rng() < 0.5, give: null }); sfx('clang'); },
        step(o) {
          const p = G.player, b = boss();
          if (!o.give) {
            const v = o.d * 3.6;
            o.a -= v; o.b -= v;
            if (o.link && !o.linked && Math.abs(o.a - p.x) < 170) { o.linked = true; o.b = o.a + o.d * 40; sfx('clang'); quake(5); }
            if (o.linked) hazard(around((o.a + o.b) / 2, GROUND, 74, 62), 9, o.a);
            else { hazard(around(o.a, GROUND, 24, 34), 8, o.a); hazard(around(o.b, GROUND, 24, 34), 8, o.b); }
            if ((o.d > 0 && o.b < -40) || (o.d < 0 && o.b > 680)) {
              o.give = { x: b.x, y: GROUND - 46, vx: (p.x < b.x ? -2.6 : 2.6), back: false };
              say('확인만 하시라니까요.', 70);
            }
            return false;
          }
          const g = o.give;
          if (g.back) {
            g.x += Math.sign(b.x - g.x) * 11;
            g.y = lerp(g.y, GROUND - 46, 0.2);
            if (Math.abs(g.x - b.x) < 14) { sfx('boom'); stop(6); smack(0.03); trap('ringneck', b.x, 130); say('…이 순서 누가 짰어.', 80); return true; }
            return false;
          }
          g.x += g.vx;
          if (swung('ring', around(g.x, g.y + 18, 34, 36))) { g.back = true; sfx('clang'); stop(4); return false; }
          hazard(around(g.x, g.y + 14, 26, 28), 7, g.x - g.vx * 8);
          return g.x < -30 || g.x > 670;
        },
      },
      // 톱 절단: 톱을 대시로 지나가면 추랑이가 상자를 닫으러 옵니다. 뚜껑을 올려치면 대신 갇힙니다.
      saw: {
        start(o) { const d = side(); Object.assign(o, { d, x: d > 0 ? 600 : 40, box: d > 0 ? 80 : 560, lid: 0 }); sfx('creak'); },
        step(o) {
          const b = boss();
          if (o.t < 40) return false;
          if (!o.closing) {
            o.x -= o.d * 4.6;
            if (o.t % 6 === 0) sfx('saw');
            hazard(around(o.x, GROUND, 34, 30), 10, o.x + o.d * 20);
            if ((o.d > 0 && o.x < -20) || (o.d < 0 && o.x > 660)) { o.closing = o.t; b.x = o.box + o.d * 46; pose('lean', 90); sfx('creak'); }
            return false;
          }
          const k = o.t - o.closing;
          o.lid = Math.min(1, k / 80);
          if (k < 84 && swung('lid', around(o.box, GROUND, 66, 60))) { sfx('boom'); stop(8); smack(0.035); trap('boxed', o.box, 140); return true; }
          if (k === 84) { sfx('lock'); hazard(around(o.box, GROUND, 66, 60), 8, o.box); }
          return k > 100;
        },
      },
      // 총알 잡기: 유리판 뒤에서 장담하지만 총알은 라그 쪽으로 샙니다. 되쳐서 돌려줍니다.
      gun: {
        start(o) { const d = side(), b = boss(); Object.assign(o, { d, gx: d > 0 ? 600 : 40, shots: [], n: 0 }); b.x = d > 0 ? 215 : 425; pose('catch', 190); },
        step(o) {
          const p = G.player, b = boss();
          if (o.t === 20) say('제가 잡겠습니다.', 60);
          if (o.t >= 60 && o.n < 3 && (o.t - 60) % 36 === 0) {
            o.n++;
            const x = o.gx - o.d * 30, y = GROUND - 30, q = Math.max(24, Math.abs(p.x - x) / 6);
            o.shots.push({ x, y, vx: (p.x - x) / q, vy: (p.y - 24 - y) / q, back: false });
            sfx('bang'); quake(4);
          }
          for (const s of o.shots) {
            if (s.back) {
              s.x += s.vx; s.y += s.vy;
              if (Math.abs(s.x - b.x) < 22) { s.done = true; sfx('clang'); burst(b.x, GROUND - 40, 50); smack(0.02); pose('dazed', 30); }
              continue;
            }
            s.x += s.vx; s.y += s.vy;
            if (swung('shot' + o.shots.indexOf(s), around(s.x, s.y + 14, 30, 28))) {
              const q = Math.max(10, Math.abs(b.x - s.x) / 12);
              s.back = true; s.vx = (b.x - s.x) / q; s.vy = (GROUND - 46 - s.y) / q;
              sfx('clink'); stop(4);
              continue;
            }
            if (hazard(around(s.x, s.y + 6, 12, 12), 7, s.x - s.vx * 6)) s.done = true;
            if (s.x < -20 || s.x > 660 || s.y > GROUND + 10) s.done = true;
          }
          o.shots = o.shots.filter((s) => !s.done);
          if (o.n >= 3 && !o.shots.length) { bubble(p.x, p.y - 78, '입이 없잖아.', 60); return true; }
          return false;
        },
      },
    };
    const names = ['cups', 'ring', 'saw', 'gun'];
    return {
      // d.trick 하나를 차례로 돌립니다.
      start(d, only) {
        const pool = only || names;
        d.turn = (d.turn === undefined ? -1 : d.turn) + 1;
        const id = pool[d.turn % pool.length];
        d.trick = { id, t: 0 };
        list[id].start(d.trick);
      },
      step(d) {
        const o = d.trick;
        if (!o) return false;
        o.t++;
        if (list[o.id].step(o)) { d.trick = null; d.gap = 40; }
        return true;
      },
    };
  }

  function acts(ctx) {
    const { G, GROUND, clamp, sfx, say, bubble, hint, pose, openVote, newDeck, deckStart, stepDeck, advance, setState } = ctx;
    const M = () => G.mg;
    const T = tricksOf(ctx);

    // 추랑이가 마술 중이 아니면 뭉치 위에 앉아 있습니다.
    const sit = (b, deck) => {
      const m = M(), d = m.d;
      if (d.trick || m.stun > 0) return false;
      b.x = deck.x;
      if (m.poseT === 0) m.pose = 'sit';
      return true;
    };
    const help = (deck) => {
      if (M().stun > 0) return '걸렸다! 직접 때려 (Z)';
      if (deck && deck.state === 'up') return '짧게 Z: 눌러 넣기 · 꾹 눌렀다 놓기: 터뜨리기';
      return '카드가 올라오면 망치로!';
    };

    const intro = {
      enter(b) { const m = M(), p = G.player; m.lock = true; p.x = 150; p.facing = 1; b.x = 420; pose('hat'); },
      step(b, d, input) {
        const m = M(), p = G.player, t = m.st;
        p.x = 150;
        p.y = GROUND;
        p.vx = p.vy = 0;
        if (t === 20) sfx('rain');
        if (t === 70) { sfx('pop'); pose('show'); }
        if (t === 90) say('라그 생방송 · 오늘 휴방입니다', 90, '#cfd6ff');
        if (t === 150) bubble(p.x, p.y - 78, '너 내 방송 어떻게 켰어?', 60);
        if (t === 200) { sfx('click'); say('마이크부터 끄겠습니다.', 60); }
        const press = input.attack || (input.taps && input.taps.has('attack'));
        if (t >= 250 || (t > 40 && press)) advance();
      },
    };

    // ---------- 첫 번째: 맨 위로 올라오는 카드 ----------
    const card = {
      enter(b) {
        const m = M();
        m.decks = [newDeck(DECK_X)];
        b.x = DECK_X + 110;
        pose('fan');
        openVote(3, 250, 3);      // 채팅은 굳이 3번을 고릅니다.
        say('편하게 고르세요. 편하게 이거.', 130);
      },
      step(b, d) {
        const m = M(), k = m.decks[0];
        if (m.state === 'start') setState('pick');
        if (m.state === 'pick') {
          hint('채팅에 1·2·3 (조용하면 객석 추랑이가 고릅니다)');
          if (m.vote.done) {
            d.picked = m.vote.result[0];
            d.names = m.vote.names.slice(0, 3);
            sfx('flick');
            setState('insert');
          }
        } else if (m.state === 'insert') {
          hint('');
          if (m.st === 50) say(d.picked === 1 ? '역시. 편한 걸 고르셨네요.' : '…그것도 연습했습니다.', 80);
          if (m.st === 110) { sfx('snap'); pose('snap', 30); }
          if (m.st >= 140) { m.vote = null; deckStart(k, 30); setState('loop'); say('눌러 넣을수록 세게 튀어 오릅니다. 건드리지 마세요.', 110); }
        } else {
          hint(help(k));
          sit(b, k);
          stepDeck(k);
        }
      },
    };

    // ---------- 카드가 내려가 있는 동안: 컵·고리·톱·총알 ----------
    const tricks = {
      enter(b, d) {
        const m = M();
        m.decks = [newDeck(DECK_X)];
        d.gap = 30;
        deckStart(m.decks[0], 200);
        say('카드는 잠시 맡겨 두시고요.', 80);
      },
      step(b, d) {
        const m = M(), k = m.decks[0];
        hint(help(k));
        sit(b, k);
        stepDeck(k);
        if (M() !== m || m.decks[0] !== k) return;
        if (d.trick) T.step(d);
        else if (m.stun === 0 && k.state === 'wait' && --d.gap <= 0) T.start(d);
      },
    };

    // ---------- 두 번째: 어디서 올라올까요 ----------
    function ask(d) {
      const m = M();
      openVote(3, 140);
      d.asked = true;
      if (m.decks.length) say('다음은 어디서 올라올까요?', 70);
    }
    const which = {
      enter(b, d) {
        const m = M();
        m.decks = THREE.map(newDeck);
        d.at = 1; d.n = 0; d.gap = 60;
        ask(d);
        bubble(G.player.x, G.player.y - 78, '너네 지금 어디서 단체로 왔어?', 90);
      },
      step(b, d) {
        const m = M();
        hint('표를 보고 카드가 올라올 뭉치로 달려! (채팅 1·2·3)');
        const k = m.decks[d.at];
        // 투표 중에는 아직 어느 뭉치에서도 올라오지 않습니다.
        if (d.asked) {
          if (m.vote.done) {
            const next = m.vote.result[0];
            const n = k.n;
            k.n = 0; k.state = 'idle';
            d.at = next;
            m.decks[next].n = n;
            deckStart(m.decks[next], 70);      // 조명이 먼저 비춥니다.
            d.asked = false;
            sfx('lock');
          }
        } else {
          stepDeck(k);
          if (M() !== m || m.decks[d.at] !== k) return;
          if (k.state === 'wait' && k.t === waitTime(k.n) - 1) ask(d);   // 다음 표를 다시 받습니다.
          if (k.state === 'wait' && k.t > 100) ask(d);
        }
        sit(b, m.decks[d.at]);
        if (d.trick) T.step(d);
        else if (m.stun === 0 && d.asked && --d.gap <= 0) T.start(d, ['gun', 'cups', 'saw']);
      },
    };
    const waitTime = (n) => Math.max(84, 150 - n * 14);

    return { intro, card, tricks, which };
  }

  Object.assign(acts, { tricksOf, DECK_X, THREE });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.MAGICIAN_ACTS = acts;
})(this);
