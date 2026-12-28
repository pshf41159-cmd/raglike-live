/* 끝말잇기. 라그와 추랑이들이 번갈아 앞 낱말의 끝 글자로 시작하는 낱말을 말한다. 추랑이들은 채팅에 적고, 가장 먼저 맞게 적은 낱말로 이어진다.
   낱말이 진짜 있는지는 게임이 알 수 없다. 그래서 상대편이 "없는 낱말"이라고 하면(추랑이들은 절반이 넘게) 그 낱말은 무르고 다시 말한다. 모든 것은 라그 화면이 정한다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K, { STARTS } = M.DATA;
const DOUBTS = 3, REST = 2600, END = 3600, LEAST = 7000, X = 8, W = 470;
// 이 글자로 시작하는 낱말이 없어서, 이 글자로 끝나는 낱말은 받지 않는다
const DEAD = new Set('녘슭릇늄륨튬슘듐븀쁨픔엌읒갗깥켓킨닝팅딩깅븐슨눔뭄섯귿');
// 두음 법칙: '력'은 '역'으로도, '로'는 '노'로도 이어진다
function heads(ch) {
  const code = ch.charCodeAt(0) - 0xAC00, first = Math.floor(code / 588), vowel = Math.floor(code % 588 / 28), soft = [2, 3, 6, 7, 12, 17, 20].includes(vowel), to = first === 5 ? (soft ? 11 : 2) : first === 2 && soft ? 11 : -1;
  return to < 0 ? [ch] : [ch, String.fromCharCode(0xAC00 + to * 588 + code % 588)];
}
const tail = w => w[w.length - 1], WHY = { head: '첫 글자가 달라요', used: '이미 나온 낱말이에요', dead: '뒤를 이을 수 없는 낱말이에요', form: '한글로 두 글자 이상 적어 주세요', twice: '방금 말한 사람은 한 번 쉬어요' };

function make(A) {
  const base = A.o.time * 1000, score = new Map(), used = new Set(), doubts = new Set();
  // team 지금 말할 편(0 라그, 1 추랑이들), word 이어야 할 낱말, by 그 낱말을 말한 사람(-1은 게임이 낸 첫 낱말), said 말한 차례대로 [낱말, 누가]
  let ph = '', team = 0, until = 0, span = base, word = '', by = -1, said = [], life = [A.o.life, A.o.life], left = [DOUBTS, DOUBTS], n = 0, note = '', noteAt = -1e9, won = -1, ended = false, field = null, wordAt = 0, marked = false, doubted = 0;
  const say = s => { note = s; noteAt = now(); }, mySide = () => (A.host ? 0 : 1), before = () => said[said.length - 2];
  const drop = () => { if (field) { field = null; A.field?.(null); } };
  function check(w) { if (!/^[가-힣]{2,8}$/.test(w)) return 'form'; if (!heads(tail(word)).includes(w[0])) return 'head'; if (used.has(w)) return 'used'; return DEAD.has(tail(w)) ? 'dead' : ''; }

  // ---------- 라그 화면이 정하는 것 ----------
  function turn(v, T) { team = v; ph = 'turn'; span = Math.max(LEAST, base - Math.floor(n / 6) * 1000); until = T + span; doubts.clear(); drop(); A.dirty(); }
  function first(v, T) { const list = STARTS.filter(w => !used.has(w) && !DEAD.has(tail(w))); word = list[Math.floor(Math.random() * list.length)] || '기차'; used.add(word); by = -1; said.push([word, -1]); wordAt = now(); A.loud('page', .8); turn(v, T); }
  function accept(no, w) { used.add(w); word = w; by = no; said.push([w, no]); if (said.length > 40) said.shift(); n++; wordAt = now(); note = ''; score.set(no, (score.get(no) || 0) + 1); A.loud('wordok'); turn(1 - team, A.t()); }
  function miss(T) { life[team]--; drop(); A.loud('wrong'); if (life[team] < 1) { won = 1 - team; ph = 'end'; until = T + END; } else { ph = 'rest'; until = T + REST; } A.dirty(); }
  // 방금 나온 낱말을 무른다. 말한 편이 앞 낱말부터 다시 잇는다
  function undo() {
    const old = before(); if (by < 0 || !old || ph !== 'turn' || left[team] < 1) return; left[team]--; score.set(by, Math.max(0, (score.get(by) || 0) - 1)); say('“' + word + '”은(는) 없는 낱말이라서 다시 말해요'); said.pop(); [word, by] = old; n = Math.max(0, n - 1); wordAt = now(); A.loud('turn', .8); turn(1 - team, A.t());
  }
  function mine(s) { const w = String(s).trim().normalize('NFC'); if (!w || ph !== 'turn' || team) return; const e = check(w); if (e) { say(WHY[e]); A.sfx('wrong', .5); return; } accept(0, w); }
  const need = () => Math.floor(A.players().length / 2) + 1;
  function doubt() { if (ph !== 'turn' || team !== mySide() || by < 0 || left[team] < 1) return; if (A.host) undo(); else if (A.play && !marked) { marked = true; A.send('n', n); A.sfx('move'); } }
  return {
    free: () => false, stop: drop, start() { if (A.host) first(Math.random() < .5 ? 0 : 1, A.t()); },
    chat(no, text) {
      const w = String(text).trim().normalize('NFC').replace(/[.!?~]+$/, ''); if (ph !== 'turn' || team !== 1 || !A.players().includes(no) || !/^[가-힣]+$/.test(w) || !heads(tail(word)).includes(w[0])) return false;
      const e = check(w) || (A.players().length > 1 && by === 0 && before()?.[1] === no ? 'twice' : ''); if (e) { A.tell(no, { w: e }); return e !== 'form' && e !== 'twice'; } accept(no, w); return true;
    },
    tick(T) {
      if (!A.host || ended || !ph) return; if (!A.players().length && T > 1500) { ended = true; drop(); return; }
      if (ph === 'turn') { if (T > until + (team ? 450 : 0)) { miss(T); return; } if (!team && !field) field = A.field({ x: 96, y: 322, w: 292, h: 30, hint: '‘' + heads(tail(word)).join('’ 또는 ‘') + '’(으)로 시작하는 낱말', max: 10, size: 14 }, mine) || true; if (team && doubts.size >= need()) undo(); }
      else if (ph === 'rest' && T > until) first(team, T); else if (ph === 'end' && T > until) ended = true;
    },
    hear(no, [k, a]) { if (k === 'n' && a === n && ph === 'turn' && team === 1 && by === 0 && left[1] > 0) { doubts.add(no); A.dirty(); } },
    left(no) { doubts.delete(no); },
    state: () => ({ p: ph, b: team, u: Math.round(until), a: span, w: word, y: by, l: life, q: left, n, h: said.slice(-7), s: [...score], z: now() - noteAt < 4000 ? note : '', d: doubts.size, o: won }),
    ...(A.host ? {} : { state(d) {
      if (d.w !== word) wordAt = now(); if (d.n !== n || d.b !== team) marked = false; if (d.p === 'turn' && d.b === 1 && (team !== 1 || ph !== 'turn') && A.play) A.sfx('turn', .6);
      ph = d.p; team = d.b; until = d.u; span = d.a || base; word = d.w || ''; by = d.y; life = d.l || life; left = d.q || left; n = d.n; said = d.h || []; score.clear(); for (const [no, k] of d.s || []) score.set(no, k); doubted = +d.d || 0; won = d.o; if (d.z) say(d.z); else note = '';
    } }),
    told(d) { if (WHY[d.w]) { A.tip(WHY[d.w] + '.'); A.sfx('wrong', .4); } },
    draw(c, T) {
      const t = now(), live = ph === 'turn', mineTurn = live && team === mySide() && (A.host || A.play); K.back(c, 'bg_board'); K.strip(c, A, '끝말잇기', live ? until - T : undefined, span, { mid: ph === 'end' ? '끝' : ph === 'rest' ? '새 낱말로 다시 시작해요' : '준비' });
      // 지나온 낱말들
      const old = said.slice(0, -1).slice(-4); K.plate(c, X, 28, W, 24, 'rgba(12,16,36,.72)', 8); K.text(c, old.length ? old.map(o => o[0]).join('  →  ') + '  →' : '낱말을 이어 보세요', X + W / 2, 44.5, 12, C.soft, 'center', .2);
      // 지금 낱말. 끝 글자를 밝게
      const age = t - wordAt, size = (word.length > 5 ? 32 : 44) * (age < 160 ? 1.2 - age / 800 : 1), cx = X + W / 2; K.panel(c, cx - 146, 60, 292, 92); if (word) { c.font = window.PARTY_PAINT.font(size); const all = c.measureText(word).width, head = word.slice(0, -1), w0 = c.measureText(head).width; K.text(c, head, cx - all / 2, 122, size, C.ivory, 'left', .16); K.text(c, tail(word), cx - all / 2 + w0, 122, size, C.amber, 'left', .16); K.text(c, by < 0 ? '첫 낱말' : by ? A.name(by) : '라그', cx, 143, 9.6, C.dim, 'center', .2); }
      if (live && word) K.text(c, '‘' + heads(tail(word)).join('’ 또는 ‘') + '’(으)로 시작하는 낱말', cx, 176, 14.4, C.mint, 'center', .24);
      if (note && t - noteAt < 4000) K.text(c, note, cx, 197, 11.6, C.red, 'center', .26);
      // 두 편
      const people = A.players(), face0 = by > 0 && people.includes(by) ? by : people[Math.floor(t / 1600) % Math.max(1, people.length)] || 0, rest = people.filter(no => no !== face0).slice(0, 6), side = (v, x) => { const on = live && team === v; K.plate(c, x - 62, 206, 124, 22, on ? '#a4dacb' : 'rgba(12,16,36,.8)', 11); K.text(c, v ? '추랑이들' : '라그', x - 50, 221, 11.4, on ? C.ink : C.ivory, 'left', on ? 0 : .2); for (let j = 0; j < A.o.life; j++) K.plate(c, x + 50 - j * 12 - 8, 212, 9, 9, j < life[v] ? (on ? '#d6505c' : '#ff8d78') : on ? 'rgba(16,22,46,.3)' : '#33406b', 4.5); };
      side(0, 78); side(1, 408); const lostNow = ph === 'rest' || ph === 'end'; K.rag(c, lostNow && team === 0 ? 9 : ph === 'end' && won === 0 ? 8 : live && team === 0 ? 11 : 4, 78, 318, .34);
      rest.forEach((no, i) => K.person(c, A.look(no), 408 + (i - (rest.length - 1) / 2) * 30, 296, Math.floor(t / 280 + i) % 4, .72)); if (face0) { K.person(c, A.look(face0), 408, 318, lostNow && team === 1 ? 39 : ph === 'end' && won === 1 ? 6 + Math.floor(t / 170) % 2 : live && team === 1 ? 24 + Math.floor(t / 400) % 2 : Math.floor(t / 280) % 4, 1.25, { dir: -1 }); K.says(c, A, face0, 408, 250); }
      // 없는 낱말이라고 하기
      if (mineTurn && by >= 0) { const k = left[team], s = A.host ? '없는 낱말이에요 (' + k + '번 남음)' : marked ? '없는 낱말 ' + Math.max(1, doubted) + ' / ' + need() + '명' : '없는 낱말이에요 (' + k + '번 남음)'; A.ui.button('doubt', s, cx - 84, 212, 168, 25, doubt, { size: 10.6, off: k < 1 || marked, on: marked }); }
      if (ph === 'end') { K.plate(c, cx - 130, 236, 260, 50, 'rgba(12,16,36,.92)', 16); K.text(c, won ? '추랑이들이 이겼어요!' : '라그가 이겼어요!', cx, 268, 20, C.amber, 'center', .22); }
      else if (ph === 'rest') { K.plate(c, cx - 110, 240, 220, 40, 'rgba(12,16,36,.92)', 14); K.text(c, (team ? '추랑이들이' : '라그가') + ' 못 이었어요', cx, 265, 15, C.red, 'center', .22); }
      else if (mineTurn && !A.host) A.ui.main('say', '채팅에 낱말 적기', cx - 92, 320, 184, 32, () => A.chat(), { size: 14 }); else if (live && !mineTurn) K.text(c, team ? '추랑이들이 낱말을 찾고 있어요' : '라그가 낱말을 적고 있어요', cx, 342, 12, C.ivory, 'center', .24);
      const rows = [0, ...people].map(no => ({ no, n: score.get(no) || 0 })).sort((a, b) => b.n - a.n).map(o => ({ no: o.no, text: o.n + '개' })); K.ranks(c, A, 486, 28, 146, 328, rows, { title: '이은 낱말' });
    },
    get over() { return ended; },
    result() {
      const v = won >= 0 ? won : life[0] === life[1] ? -1 : life[0] > life[1] ? 0 : 1, them = A.players().sort((a, b) => (score.get(b) || 0) - (score.get(a) || 0)), best = score.get(them[0]) || 0, row = no => { const k = score.get(no) || 0; return [no, k + '개', no ? (v === 1 ? 3 : 1) + (k && k === best ? 2 : 0) : v === 0 ? 5 : 2]; };
      return { title: v < 0 ? '비겼어요' : v ? '추랑이들이 이겼어요' : '라그가 이겼어요', list: v === 1 ? [...them.map(row), row(0)] : [row(0), ...them.map(row)] };
    },
  };
}
M.GAMES.chain = { art: ['rag'], make };
})();
