/* 끝말잇기. 라그와 추랑이들이 번갈아 앞 낱말의 끝 글자로 시작하는 낱말을 말한다. 추랑이들은 채팅에 적고, 가장 먼저 맞게 적은 낱말로 이어진다.
   사전(dict.js)에 있는 낱말만 받는다. 뒤를 이을 낱말이 거의 없는 낱말도 받지 않는다. 모든 것은 라그 화면이 정하므로 사전도 라그 화면에만 있다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K, { STARTS } = M.DATA;
// NEXT 뒤를 이을 낱말이 사전에 이만큼은 남아 있어야 그 낱말을 받는다
const REST = 3400, END = 4400, LEAST = 7000, NEXT = 2, X = 8, W = 470;
// 두음 법칙: '력'은 '역'으로도, '로'는 '노'로도 이어진다
function heads(ch) {
  const code = ch.charCodeAt(0) - 0xAC00, first = Math.floor(code / 588), vowel = Math.floor(code % 588 / 28), soft = [2, 3, 6, 7, 12, 17, 20].includes(vowel), to = first === 5 ? (soft ? 11 : 2) : first === 2 && soft ? 11 : -1;
  return to < 0 ? [ch] : [ch, String.fromCharCode(0xAC00 + to * 588 + code % 588)];
}
const tail = w => w[w.length - 1], WHY = { head: '첫 글자가 달라요', used: '이미 나온 낱말이에요', none: '사전에 없는 낱말이에요', dead: '뒤를 이을 낱말이 거의 없어요', form: '한글로 두 글자 이상 적어 주세요', twice: '방금 말한 사람은 한 번 쉬어요' };
// 사전을 처음 한 번만 편다. 한 줄에 첫 글자 하나이고, 막대 앞이 누구나 아는 낱말이다. all 모든 낱말, easy 누구나 아는 낱말, live {첫 글자: 이어도 뒤가 끊기지 않는 낱말들}
let book = null;
function dict() {
  if (book) return book; const all = new Set(), easy = new Set(), live = new Map();
  for (const line of M.DATA.DICT.split('\n')) { const set = new Set(); live.set(line[0], set); line.slice(1).split('|').forEach((part, i) => { for (const s of part ? part.split(' ') : []) { const w = line[0] + s; all.add(w); set.add(w); if (!i) easy.add(w); } }); }
  // 뒤를 이을 말이 없는 낱말을 빼고, 그래서 새로 끊기는 낱말도 뺀다
  for (let cut = true; cut;) { cut = false; const n = new Map(); for (const set of live.values()) for (const w of set) { const ch = tail(w); if (!n.has(ch)) n.set(ch, heads(ch).reduce((sum, h) => sum + (live.get(h)?.size || 0), 0)); if (n.get(ch) < NEXT) { set.delete(w); cut = true; } } }
  return book = { all, easy, live };
}

function make(A) {
  const base = A.o.time * 1000, score = new Map(), used = new Set(); if (A.host) dict();
  // team 지금 말할 편(0 라그, 1 추랑이들), word 이어야 할 낱말, by 그 낱말을 말한 사람(-1은 게임이 낸 첫 낱말), said 말한 차례대로 [낱말, 누가]
  let ph = '', team = 0, until = 0, span = base, word = '', by = -1, said = [], life = [A.o.life, A.o.life], n = 0, note = '', noteAt = -1e9, won = -1, ended = false, field = null, wordAt = 0, could = '';      // could 못 이었을 때 보여 주는, 이을 수 있던 낱말
  const say = s => { note = s; noteAt = now(); }, mySide = () => (A.host ? 0 : 1), before = () => said[said.length - 2];
  const drop = () => { if (field) { field = null; A.field?.(null); } };
  const after = w => heads(tail(w)).flatMap(h => [...(dict().live.get(h) || [])]).filter(s => s !== w && !used.has(s));      // 그 낱말의 뒤를 이을 수 있는 낱말들
  function check(w) { if (!/^[가-힣]{2,8}$/.test(w)) return 'form'; if (!heads(tail(word)).includes(w[0])) return 'head'; if (used.has(w)) return 'used'; if (!dict().all.has(w)) return 'none'; return after(w).length < NEXT ? 'dead' : ''; }
  function samples() { const all = after(word).filter(w => w.length < 5), known = all.filter(w => dict().easy.has(w)); return (known.length > 2 ? known : all).sort(() => Math.random() - .5).slice(0, 3).join(', '); }

  // ---------- 라그 화면이 정하는 것 ----------
  function turn(v, T) { team = v; ph = 'turn'; span = Math.max(LEAST, base - Math.floor(n / 6) * 1000); until = T + span; could = ''; drop(); A.dirty(); }
  function first(v, T) { const list = STARTS.filter(w => !used.has(w) && after(w).length > 9); word = list[Math.floor(Math.random() * list.length)] || '기차'; used.add(word); by = -1; said.push([word, -1]); wordAt = now(); A.loud('page', .8); turn(v, T); }
  function accept(no, w) { used.add(w); word = w; by = no; said.push([w, no]); if (said.length > 40) said.shift(); n++; wordAt = now(); note = ''; score.set(no, (score.get(no) || 0) + 1); A.loud('wordok'); turn(1 - team, A.t()); }
  function miss(T) { life[team]--; could = samples(); note = ''; drop(); A.loud('wrong'); if (life[team] < 1) { won = 1 - team; ph = 'end'; until = T + END; } else { ph = 'rest'; until = T + REST; } A.dirty(); }
  function mine(s) { const w = String(s).trim().normalize('NFC'); if (!w || ph !== 'turn' || team) return; const e = check(w); if (e) { say(WHY[e] + (e === 'none' ? ': ' + w : '')); A.sfx('wrong', .5); A.dirty(); return; } accept(0, w); }
  return {
    free: () => false, stop: drop, start() { if (A.host) first(Math.random() < .5 ? 0 : 1, A.t()); },
    chat(no, text) {
      const w = String(text).trim().normalize('NFC').replace(/[.!?~]+$/, ''); if (ph !== 'turn' || team !== 1 || !A.players().includes(no) || !/^[가-힣]+$/.test(w) || !heads(tail(word)).includes(w[0])) return false;
      const e = check(w) || (A.players().length > 1 && by === 0 && before()?.[1] === no ? 'twice' : ''); if (e) { A.tell(no, { w: e }); return e === 'used' || e === 'dead'; } accept(no, w); return true;      // 사전에 없는 말은 그냥 채팅으로 보인다
    },
    tick(T) {
      if (!A.host || ended || !ph) return; if (!A.players().length && T > 1500) { ended = true; drop(); return; }
      if (ph === 'turn') { if (T > until + (team ? 450 : 0)) { miss(T); return; } if (!team && !field) field = A.field({ x: 96, y: 322, w: 292, h: 30, hint: '‘' + heads(tail(word)).join('’ 또는 ‘') + '’(으)로 시작하는 낱말', max: 10, size: 14 }, mine) || true; }
      else if (ph === 'rest' && T > until) first(team, T); else if (ph === 'end' && T > until) ended = true;
    },
    state: () => ({ p: ph, b: team, u: Math.round(until), a: span, w: word, y: by, l: life, h: said.slice(-7), s: [...score], z: now() - noteAt < 4000 ? note : '', x: could, o: won }),
    ...(A.host ? {} : { state(d) {
      if (d.w !== word) wordAt = now(); if (d.p === 'turn' && d.b === 1 && (team !== 1 || ph !== 'turn') && A.play) A.sfx('turn', .6);
      ph = d.p; team = d.b; until = d.u; span = d.a || base; word = d.w || ''; by = d.y; life = d.l || life; said = d.h || []; could = d.x || ''; score.clear(); for (const [no, k] of d.s || []) score.set(no, k); won = d.o; if (d.z) say(d.z); else note = '';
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
      // 못 이었을 때와 끝났을 때. 이을 수 있던 낱말을 함께 보여 준다
      if (lostNow) { const y = could ? 234 : 240; K.plate(c, cx - 136, y, 272, could ? 62 : 42, 'rgba(12,16,36,.92)', 15); if (ph === 'end') K.text(c, won ? '추랑이들이 이겼어요!' : '라그가 이겼어요!', cx, y + 28, 19, C.amber, 'center', .22); else K.text(c, (team ? '추랑이들이' : '라그가') + ' 못 이었어요', cx, y + 27, 15.4, C.red, 'center', .22); if (could) K.text(c, '이을 수 있던 낱말: ' + could, cx, y + 49, 11.4, C.ivory, 'center', .2); }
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
