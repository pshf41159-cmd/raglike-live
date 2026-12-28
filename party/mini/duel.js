/* 라그 대 추랑이 모두가 번갈아 두는 판놀이의 차례와 투표. 사목과 오셀로가 함께 쓴다.
   판과 차례, 표 세기, 이긴 쪽은 라그 화면이 정한다. 시청자 화면은 고른 자리만 보내고, 라그 화면이 알려 준 수를 차례대로 다시 두어 같은 판을 만든다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
/* G: {reset() 판을 처음으로, legal(i, who) 둘 수 있는가, play(i, who, live) 둔다. live면 움직임과 소리를 낸다. 돌려주는 값 {won 이긴 쪽(없으면 -1, 비기면 2), next 다음 차례(없으면 상대), note},
   at(x, y) 화면의 자리 → 둘 곳(-1 없음), chip(c, who, x, y, 크기) 알 그림, more(who) 이름 아래에 적을 글, name 놀이 이름, rule 아래에 적을 규칙, no 둘 수 없는 곳을 눌렀을 때의 글} */
M.duel = function (A, G) {
  const span = A.o.time * 1000; let moves = [], turn = A.o.first === 'them' ? 1 : 0, until = 0, won = -1, wonAt = 0, votes = new Map(), mine = -1, note = '', noteAt = 0, skips = 0, began = false, tellAt = 0, told = '', warnAt = -1e9;
  const count = () => { const n = new Map(); for (const i of votes.values()) n.set(i, (n.get(i) || 0) + 1); return n; }, say = s => { note = s; noteAt = A.now(); }, my = () => won < 0 && (A.host ? turn === 0 : A.play && turn === 1);
  function go(v) { turn = v; votes.clear(); mine = -1; until = A.now() + span; A.dirty(); }
  function place(i) { const r = G.play(i, turn, true); moves.push(i); skips = 0; if (r.won >= 0) { won = r.won; wonAt = A.now(); A.dirty(); return; } if (r.note) say(r.note); go(r.next ?? 1 - turn); }
  function skip() { if (++skips >= 4) { won = 2; wonAt = A.now(); A.dirty(); return; } go(1 - turn); }
  // 가장 표가 많은 자리에 둔다. 표가 같으면 그중 하나를 뽑는다
  function close() { const n = count(), best = Math.max(0, ...n.values()), list = [...n].filter(o => o[1] === best).map(o => o[0]); if (!list.length) { say('아무도 고르지 않아 차례가 넘어가요'); skip(); return; } if (list.length > 1) say('표가 같아서 하나를 뽑았어요'); place(list[Math.floor(Math.random() * list.length)]); }
  function pick(i) { if (!my() || i < 0) return; if (!G.legal(i, turn)) { warnAt = now(); A.sfx('wrong', .6); return; } if (A.host) { place(i); return; } if (mine === i) return; mine = i; A.send('v', i); A.sfx('move', .9); }
  const self = {
    get turn() { return turn; }, get won() { return won; }, get wonAt() { return wonAt; }, get mine() { return mine; }, my, pick, count, dark: () => (A.o.first === 'them' ? 1 : 0),
    // 오른쪽: 누구 차례인가
    side(c) {
      const T = A.now(), t = now(), people = A.players(), them = people.slice(0, 7); K.strip(c, A, G.name, undefined, 0, { mid: '라그 대 추랑이 모두' }); K.panel(c, 352, 27, 280, 329);
      [['라그', 0], ['추랑이들', 1]].forEach(([name, w], i) => {
        const y = 44 + i * 62, on = turn === w && won < 0; K.plate(c, 366, y, 252, 54, on ? 'rgba(164,218,203,.24)' : 'rgba(12,16,36,.5)', 9); G.chip(c, w, 385, y + 27, 24);
        if (w) them.forEach((no, k) => K.person(c, A.look(no), 420 + k * Math.min(20, 96 / them.length), y + 47, won === 1 ? 6 + Math.floor(t / 180 + k) % 2 : on ? 4 + Math.floor(t / 240 + k) % 2 : 0, .8)); else K.ragFace(c, 422, y + 27, 46);
        K.text(c, name, 610, y + 24, 13, on ? C.mint : C.ivory, 'right', .2); K.text(c, on ? '둘 차례' : G.more?.(w) || '', 610, y + 42, 10.4, on ? C.amber : C.soft, 'right', .2); if (on && G.more) K.text(c, G.more(w), 610 - 48, y + 42, 10.4, C.soft, 'right', .2);
      });
      if (won >= 0) { K.text(c, won === 2 ? '비겼어요' : won ? '추랑이들이 이겼어요!' : '라그가 이겼어요!', 492, 226, 19, C.amber, 'center', .25); return; }
      const left = clamp((until - T) / span, 0, 1); K.plate(c, 370, 178, 244, 11, '#2a3560', 5.5); if (left > .02) K.plate(c, 370, 178, Math.max(11, 244 * left), 11, left < .3 ? '#ff8d78' : '#8fe3c4', 5.5); K.text(c, Math.ceil(Math.max(0, until - T) / 1000) + '초', 492, 211, 17, left < .3 ? C.red : C.ivory, 'center', .25);
      K.text(c, t - warnAt < 1400 ? G.no : A.host ? (turn ? '추랑이들이 투표하고 있어요 · ' + votes.size + '표' : '둘 자리를 누르세요') : !A.play ? '' : turn ? (mine >= 0 ? '골랐어요. 시간 안에 바꿀 수 있어요' : '둘 자리를 눌러 투표하세요') : '라그가 두는 중이에요', 492, 236, 12, t - warnAt < 1400 ? C.red : my() ? C.mint : C.soft, 'center', .2);
      if (note && T - noteAt < 4000) K.text(c, note, 492, 262, 11, C.amber, 'center', .2); K.block(c, G.rule, 492, 306, 9.8, 236, { color: C.dim, align: 'center' });
    },
    // 놀이가 그대로 돌려줄 것들
    api: {
      start() { began = true; if (A.host) { until = A.now() + span; A.dirty(); } }, down(x, y) { pick(G.at(x, y)); },
      tick() {
        if (!A.host || !began || won >= 0) return; const t = A.now(); if (!A.players().length) { if (turn && t > until) skip(); return; }
        if (turn === 1 && votes.size && votes.size >= A.players().length && until > t + 1100) { until = t + 1100; A.dirty(); }
        if (t > until + (turn ? 350 : 0)) { if (turn) close(); else { say('시간이 다 되어 차례가 넘어가요'); skip(); } }
        if (now() - tellAt > Math.max(330, A.gap() * 1.5)) { const v = [...count()], s = JSON.stringify(v); if (s !== told) { told = s; tellAt = now(); A.say({ v }); } }
      },
      hear(no, [k, i]) { if (k === 'v' && turn === 1 && won < 0 && Number.isInteger(i) && G.legal(i, 1)) votes.set(no, i); }, left(no) { votes.delete(no); },
      state: () => ({ m: moves, t: turn, u: Math.round(until), w: won, n: note && A.now() - noteAt < 5000 ? note : '', k: owners() }),
      ...(A.host ? {} : { state(d) {
        const list = d.m || [], who = String(d.k || ''), same = moves.length <= list.length && moves.every((m, k) => m === list[k]); if (!same) { G.reset(); moves = []; }
        if (turn !== d.t || moves.length !== list.length) { mine = -1; votes.clear(); if (d.t === 1 && d.w < 0 && A.play) A.sfx('turn', .6); } while (moves.length < list.length) { const k = moves.length; G.play(list[k], +who[k] || 0, k === list.length - 1); moves.push(list[k]); }
        if (d.w >= 0 && won < 0) wonAt = A.now(); turn = d.t; until = d.u; won = d.w; if (d.n !== note) { note = d.n || ''; noteAt = A.now(); }
      } }),
      fast(d) { if (Array.isArray(d.v)) { votes = new Map(); let n = 0; for (const [i, v] of d.v) for (let k = 0; k < v && k < 99; k++) votes.set('v' + n++, i); } },
      get over() { return A.host && won >= 0 && A.now() - wonAt > 3000; },
      result() { const text = won === 2 ? '비김' : '', pay = v => (won === 2 ? 2 : v ? 3 : 1), them = A.players().map(no => [no, text || (won === 1 ? '이김' : '짐'), pay(won === 1)]), rag = [0, text || (won === 0 ? '이김' : '짐'), won === 0 ? 5 : pay(false)]; return { title: won === 2 ? '비겼어요' : won ? '추랑이들이 이겼어요' : '라그가 이겼어요', list: won === 1 ? [...them, rag] : [rag, ...them] }; },
    },
  };
  // 수마다 누가 두었는가. 차례가 한 번씩 넘어가기도 하므로 따로 적어 둔다
  const byWho = [], owners = () => byWho.join(''), play = G.play; G.play = (i, who, live) => { if (A.host) byWho.push(who); return play(i, who, live); };
  return self;
};
})();
