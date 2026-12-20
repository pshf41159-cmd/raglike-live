/* 마술사 추랑이 2페이즈(마술사의 선택)와 마지막(손가락을 대 주세요).
   규칙만 담당합니다. 그림은 magician-view.js가 m.d와 m.decks를 읽어 그립니다. */
(function (root) {
  'use strict';

  const node = typeof module !== 'undefined' && typeof require === 'function';
  const COUNT = { one: 70, two: 130, grab: 150, three: 214, hit: 226, end: 262 };
  const MID = 320;

  function acts(ctx) {
    const { G, rng, GROUND, clamp, around, sfx, quake, stop, burst, say, bubble, hint, pose, hurt, swung, openVote, newDeck, deckStart, stepDeck, advance, setState, finishBoss } = ctx;
    const M = () => G.mg;
    const moves = node ? require('./magician-acts.js') : root.MAGICIAN_ACTS;
    const T = moves.tricksOf(ctx);
    const X = moves.THREE;

    function ask(d) {
      const m = M();
      m.decks = X.map(newDeck);
      d.at = Math.floor(rng() * 3);
      d.phase = 'ask';
      openVote(3, 170);
      say('두 군데를 골라 주세요.', 100);
    }

    // ---------- 마술사의 선택: 어떻게 골라도 추랑이가 원하는 뭉치가 남습니다 ----------
    const choice = {
      enter(b, d) { Object.assign(d, { dodges: 0, gap: 70, rounds: 0, keep: 0 }); ask(d); },
      step(b, d) {
        const m = M();
        if (d.phase === 'ask') {
          hint('채팅에 두 곳을 골라 주세요 (1·2·3)');
          b.x = m.decks[d.at].x;
          if (m.poseT === 0) m.pose = 'sit';
          if (m.vote.done) {
            const two = m.vote.result.slice(0, 2);
            d.keep = two.indexOf(d.at) >= 0;
            say(d.keep ? '고르신 곳만 남기겠습니다.' : '고르신 곳을 치우겠습니다.', 90);
            d.phase = 'clear';
            d.t = 0;
            pose('push', 60);
          }
          return;
        }
        if (d.phase === 'clear') {
          if (++d.t === 30) {
            const k = m.decks[d.at];
            sfx('slide'); quake(6);
            m.decks = [k];
            m.vote = null;
            deckStart(k, 90);
            d.rounds++;
            d.cards = 0;
            d.dodged = false;
            if (d.rounds === 1) { bubble(G.player.x, G.player.y - 78, '그럼 투표를 왜 받음?', 80); }
          }
          if (d.t === 100 && d.rounds === 1) say('참여하셨잖아요.', 80);
          if (d.t > 30) d.phase = 'loop';
          return;
        }
        // 카드가 올라오면 추랑이가 곧 옆으로 피합니다. 올라타 있을 때 터뜨려야 합니다.
        const k = m.decks[0];
        const linger = d.dodges >= 2 ? 66 : 30;
        const off = k.state === 'up' && k.age > linger;
        hint(off ? '피했다! 눌러 넣고 다음을 노려' : '모아 둔 망치를 추랑이가 위에 있을 때!');
        if (!d.trick && m.stun === 0) {
          const home = off ? clamp(k.x + (G.player.x < k.x ? 100 : -100), 60, 580) : k.x;
          b.x += clamp(home - b.x, -9, 9);
          if (m.poseT === 0) m.pose = off ? 'talk' : 'sit';
          if (off && !d.dodged) {
            d.dodged = true;
            d.dodges++;
            sfx('vanish');
            if (d.dodges === 2) say('채팅: 손 봤다. 시간 끌어 준다.', 90, '#8be8a8');
          }
        }
        if (k.state === 'wait') d.dodged = false;
        stepDeck(k, {
          onBoss: () => !off && !d.trick && Math.abs(b.x - k.x) < 30,
          rose: () => { d.cards++; },
        });
        if (M() !== m || m.decks[0] !== k) return;
        if (m.launch) d.done = true;
        if (d.done && !m.launch) { d.done = false; d.trick = null; ask(d); return; }
        if (d.cards >= 4 && k.state === 'wait' && k.n === 0) { ask(d); return; }
        if (d.trick) T.step(d);
        else if (m.stun === 0 && k.state === 'wait' && --d.gap <= 0) { T.start(d, ['cups', 'ring', 'saw']); d.gap = 20; }
      },
    };

    // ---------- 마지막: 손가락을 대 주세요 ----------
    const finger = {
      enter(b, d) {
        const m = M(), p = G.player;
        m.decks = [];
        m.lock = true;
        Object.assign(d, { pick: 3, card: 3, stack: 0, count: 0, tries: 0 });
        p.x = 150;
        b.x = 500;
        pose('show');
        openVote(9, 200);
        m.pressing = 0;
        say('공연 전에 결과를 적어 뒀습니다.', 100);
      },
      step(b, d) {
        const m = M(), p = G.player, t = m.st;
        if (m.state === 'start') setState('pick');
        if (m.state === 'pick') {          // 아무 데나 손가락을 대 주세요.
          hint('화면에 손가락 대신 채팅에 1~9');
          if (t === 110) say('아무 데나 손가락을 대 주세요.', 90);
          d.card = m.vote.done ? m.vote.result[0] : d.card;
          if (m.vote.done) { d.pick = d.card; setState('move'); }
        } else if (m.state === 'move') {   // 딱, 딱, 딱 — 한 칸씩 옮기고 접어 없앱니다.
          hint('');
          if (t === 30 || t === 70 || t === 110) { d.card = (d.card + 1) % 9; sfx('snap'); pose('snap', 20); }
          if (t > 140 && t <= 220 && t % 10 === 0) sfx('flick');
          if (t === 222) { sfx('boom'); quake(8); }
          if (t >= 240) {
            m.vote = null;
            m.lock = false;
            p.x = MID;
            d.count = 0;
            pose('sit');
            setState('press');
          }
        } else if (m.state === 'press') {
          const c = ++d.count;
          b.x = MID + 46;
          if (c === 2) say('제가 셋을 세면 손을 떼세요.', 70);
          if (c === COUNT.one) { say('하나,', 50); sfx('clink'); }
          if (c === COUNT.two) { say('둘.', 50); sfx('clink'); }
          if (c === COUNT.three) { say('셋.', 40, '#ff8b9f'); sfx('slide'); }
          // 시청자 손가락과 라그 망치가 같이 눌러 키웁니다.
          if (c % 50 === 0) m.pressing = Math.min(40, m.pressing + 1);
          if (c < COUNT.three && c % 2 === 0 && swung('press', around(MID, GROUND, 96, 34))) {
            if (m.swingLv === 1) { d.stack = Math.min(9, d.stack + 1); sfx('push', d.stack); quake(3 + d.stack); }
          }
          // 장갑이 라그를 붙잡아 가운데에 세우려 합니다. 대시로 빠져나옵니다.
          if (c >= COUNT.two + 2 && c < COUNT.grab + 26) d.grab = d.grab === undefined ? p.x : d.grab;
          if (c === COUNT.grab + 26) {
            if (p.dash === 0 && Math.abs(p.x - d.grab) < 34) { hurt(9, d.grab); say('사진 한 장 찍고 가시죠.', 60); d.count = 0; }
            d.grab = undefined;
          }
          if (d.count) hint(c < COUNT.two ? '짧게 Z: 뭉치 누르기' : c < COUNT.grab + 26 ? '손이 잡으러 온다! 대시(Ctrl)' : '모아 뒀다가 "셋"에 뭉치 가장자리를 쳐!');
          if (c >= COUNT.three && c <= COUNT.end && swung('edge', around(MID, GROUND, 110, 60))) {
            if (m.swingLv >= 2) { advance(); return; }
            sfx('block');
            bubble(p.x, p.y - 78, '더 모아서!', 50);
          }
          if (c >= COUNT.end) {
            d.tries++;
            d.count = 0;
            sfx('crush'); quake(10);
            hurt(8, MID);
            say('박수는 아직입니다. 다시.', 60);
          }
          if (c === COUNT.hit) { sfx('thud'); quake(12); }
        }
      },

      // ---------- 결과: 추랑이 승. 틀리면 뒷면을 보세요 ----------
      ending(b, d, t) {
        const m = M(), p = G.player;
        if (t === 1) {
          m.hush = true;
          p.x = MID - 70; p.facing = 1;
          b.x = MID;
          sfx('boom'); stop(30); quake(26);
          pose('ceiling');
          burst(MID, GROUND - 60, 190);
        }
        if (t === 40) sfx('flop');
        if (t === 90) { sfx('slide'); pose('ceiling'); }      // 장갑이 미끄러집니다.
        if (t === 130) { pose('dead'); sfx('squash'); quake(14); }
        if (t === 210) { sfx('lock'); say('결과: 추랑이 승', 110, '#ff8b9f'); }
        if (t === 290) say('틀리면 뒷면을 보세요', 80, '#cfd6ff');
        if (t === 380) { sfx('flick'); say('아니면 말고', 100, '#ffffff'); }
        if (t === 450) bubble(p.x, p.y - 78, '이걸 맞히네.', 90);
        if (t === 470) for (let i = 0; i < 4; i++) sfx('clink');
        if (t >= 560) { m.cine = null; finishBoss(b); }
      },
    };

    return { choice, finger };
  }

  Object.assign(acts, { COUNT, MID });
  if (typeof module !== 'undefined') module.exports = acts;
  else root.MAGICIAN_P2 = acts;
})(this);
