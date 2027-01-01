/* 미니게임의 바깥 화면들: 고르는 화면, 규칙을 보여 주는 화면, 끝난 화면, 그리고 여러 놀이를 이어서 하는 대회의 화면 셋. 라그 화면과 시청자 화면이 같이 쓴다. */
(function () {
'use strict';
const M = window.MINI, { ORDER, GROUPS, TEAM, SIDE, CUPS, GAMES, TEXT } = M.DATA, K = M.kit, PAINT = window.PARTY_PAINT, { C, W, H, now, clamp } = K;
const BACK = { tiles: 'bg_board', apple: 'bg_board', blocks: 'bg_board', omok: 'bg_board', draw: 'bg_board', jump: 'bg_sky', mole: 'bg_yard', statue: 'bg_yard', hide: 'bg_yard',
  yut: 'bg_board', ox: 'bg_yard', chairs: 'bg_yard', dodge: 'bg_sky', bomb: 'bg_yard', cho: 'bg_board', spot: 'bg_board', nunchi: 'bg_yard', rps: 'bg_yard', bingo: 'bg_board', balance: 'bg_yard', tug: 'bg_yard',
  melon: 'bg_board', chain: 'bg_board', liar: 'bg_yard', paint: 'bg_yard', relay: 'bg_board', skip: 'bg_yard', pairs: 'bg_board', fifty: 'bg_board', flick: 'bg_board', kick: 'bg_field', typing: 'bg_yard', freeze: 'bg_yard', cham: 'bg_yard', maze: 'bg_board',
  wheel: 'bg_board', ladder: 'bg_board', hurdle: 'bg_yard', tower: 'bg_sky', mines: 'bg_board', p2048: 'bg_board', bulls: 'bg_board', twenty: 'bg_board', darts: 'bg_board',
  marble: 'bg_board', snake: 'bg_yard', bomber: 'bg_yard', golf: 'bg_board', mafia: 'bg_yard', bell: 'bg_board', four: 'bg_board', othello: 'bg_board', claw: 'bg_board',
  ten: 'bg_board', react: 'bg_board', count: 'bg_yard', shells: 'bg_yard', simon: 'bg_board', stroop: 'bg_board', pieces: 'bg_board', speed: 'bg_board', gone: 'bg_board',
  beat: 'bg_pick', bridge: 'bg_sky', three: 'bg_board', sacheon: 'bg_board', fill: 'bg_board', brick: 'bg_board', seek: 'bg_yard', clap: 'bg_yard', low: 'bg_yard',
  jigsaw: 'bg_board', sudoku: 'bg_board', cross: 'bg_board', search: 'bg_board', pixel: 'bg_board', volley: 'bg_yard', baton: 'bg_yard', gather: 'bg_yard', flags: 'bg_yard',
  cops: 'bg_yard', dalgona: 'bg_board', odd: 'bg_board', calc: 'bg_board', chimp: 'bg_board', aim: 'bg_yard', yacht: 'bg_board', updown: 'bg_board', mind: 'bg_board', highlow: 'bg_board', wiki: 'bg_board' };
const frame = (c, x, y, w, h, color, thick = 2) => { c.strokeStyle = color; c.lineWidth = thick; c.beginPath(); c.roundRect(x, y, w, h, 7); c.stroke(); };
const groupOf = id => Math.max(0, GROUPS.findIndex(([, ids]) => ids.includes(id))), ruleOf = (id, o) => GAMES[id].rules?.[o?.mode] || (o?.mode === 'one' && GAMES[id].one) || GAMES[id].rule;
const colsOf = tab => (GROUPS[tab][1].length > 9 ? 4 : 3);                      // 갈래의 카드를 한 줄에 몇 장씩 놓는가
// 할 일(rag 라그, all 추랑이). 방식마다 다르면 rags와 alls에 적혀 있다
const todo = (id, key, o) => GAMES[id][key + 's']?.[o?.mode] || GAMES[id][key];
// 놀이 카드 한 장. o: {on 고른 것, over, few 사람이 모자란가, n 표, mine 내가 투표했는가, size 이름 글자}
function card(c, id, x, y, w, h, o) {
  const name = GAMES[id].name, tall = h - 28; K.plate(c, x, y, w, h, o.on ? '#2a3763' : o.over ? '#223057' : '#161e3c', 8); c.save(); if (o.few) c.globalAlpha *= .45;
  c.save(); c.beginPath(); c.roundRect(x + 4, y + 4, w - 8, tall, 5); c.clip(); const pw = Math.max(w - 8, tall * 2), ph = pw / 2; K.card(c, id, x + w / 2 - pw / 2, y + 4 + tall / 2 - ph / 2, pw, ph); c.restore();
  const size = o.size || 12.4; K.text(c, name, x + w / 2, y + h - 8.4, name.length > 9 ? size * .84 : size, o.on ? C.mint : C.ivory, 'center', .2); c.restore();
  if (o.on) frame(c, x + 1, y + 1, w - 2, h - 2, C.mint);
  if (o.n) { const bw = o.n > 9 ? 36 : 31; K.plate(c, x + w - bw - 6, y + 7, bw, 17, o.mine ? '#a4dacb' : '#ffd08a', 8.5); K.text(c, o.n + '표', x + w - bw / 2 - 6, y + 19.4, 10, C.ink, 'center', 0); }
}
/* 고르는 화면. v: {host, id 보고 있는 놀이, tab 펼친 갈래, votes {놀이: 표}, mine 내가 고른 것, people 시청자 수, opts 고른 값, best 최고 기록의 글, team 팀전을 켰는가, run: {look(id), tab(번호), start(), exit(), cup(), any(), team(), opt(열쇠, 값)}} */
function pick(ui, v) {
  const { c } = ui, X = 12, Y = 56, CH = 96, GAP = 6, cols = colsOf(v.tab), CW = (450 - GAP * (cols - 1)) / cols, ids = GROUPS[v.tab][1], best = ORDER.filter(id => v.votes[id]).sort((a, b) => v.votes[b] - v.votes[a])[0], tw = 450 / GROUPS.length;
  K.back(c, 'bg_pick');
  K.text(c, '미니게임', 14, 22, 17, C.ivory);
  if (v.host && best && ui.spot('best', 92, 7, 186, 19, () => v.run.look(best))) K.plate(c, 92, 8, 186, 18, 'rgba(164,218,203,.26)', 7);          // 누르면 그 놀이로 간다
  K.text(c, K.fold(c, best ? '투표 1위: ' + GAMES[best].name + ' ' + v.votes[best] + '표' : v.host ? '시청자 ' + v.people + '명' : '하고 싶은 놀이를 누르면 투표돼요', 10.4, v.host ? 176 : 360, 1)[0], 98, 21, 10.4, C.amber);
  if (v.host) { ui.button('any', '아무거나', 282, 5, 62, 22, v.run.any, { size: 10.6 }); ui.button('team', '팀전', 348, 5, 48, 22, v.run.team, { size: 10.6, on: v.team, off: !v.people || !TEAM.includes(v.id) }); ui.button('cup', '대회 열기', 400, 5, 66, 22, v.run.cup, { size: 10.6, off: !v.people }); ui.button('exit', '라그라이크로 돌아가기', 472, 5, 158, 22, v.run.exit, { size: 9.6 }); }
  GROUPS.forEach(([name, list], i) => {
    const x = X + i * tw, on = i === v.tab, n = list.reduce((a, id) => a + (v.votes[id] || 0), 0), over = ui.spot('tab' + i, x, 31, tw - 4, 21, () => v.run.tab(i));
    K.plate(c, x, 31, tw - 4, 21, on ? '#a4dacb' : over ? '#2f3d70' : 'rgba(22,30,60,.92)', 7); K.text(c, name, x + tw / 2 - 2, 45.6, 11.2, on ? C.ink : C.ivory, 'center', on ? 0 : .2);
    if (n) { K.plate(c, x + tw - 17, 26, 15, 11.5, '#ffd08a', 5.7); K.text(c, String(n), x + tw - 9.5, 34.9, 8.8, C.ink, 'center', 0); }
  });
  ids.forEach((id, i) => {
    const x = X + i % cols * (CW + GAP), y = Y + Math.floor(i / cols) * (CH + GAP), over = ui.spot('card' + id, x, y, CW, CH, () => v.run.look(id));
    card(c, id, x, y, CW, CH, { on: v.id === id, over, few: v.people < GAMES[id].min, n: v.votes[id] || 0, mine: v.mine === id, size: cols > 3 ? 11 : 0 });
  });
  // 오른쪽 설명
  const o = GAMES[v.id], x = 472, w = 158, few = v.people < o.min; let y = 50;
  K.panel(c, x, 34, w, 322);
  K.lines(c, o.name, 14.5, w - 24).forEach(s => { K.text(c, s, x + w / 2, y + 8, 14.5, C.amber, 'center', .2); y += 18; });
  y = K.block(c, ruleOf(v.id, v.opts), x + 13, y + 11, 9.6, w - 26, { gap: 1.5 }) - 2;
  if (v.host) {
    for (const [label, key, all] of o.opts) {
      const bw = (w - 24 - (all.length - 1) * 3) / all.length, now1 = v.opts[key] ?? all[0][0];
      K.text(c, label, x + 13, y + 8, 9, C.dim, 'left', .15);
      all.forEach(([value, name], i) => ui.button('opt' + key + i, name, x + 12 + i * (bw + 3), y + 11, bw, 20, () => v.run.opt(key, value), { size: name.length > 5 ? 8.4 : 9.4, on: value === now1 })); y += 37;
    }
    if (few) K.block(c, TEXT.need.replace('{수}', o.min), x + w / 2, 306, 9.4, w - 26, { color: C.red, align: 'center' }); else if (v.best && y < 306) K.text(c, v.best, x + w / 2, 311, 9.2, C.amber, 'center', .2);
    ui.main('start', '시작', x + 14, 318, w - 28, 28, v.run.start, { off: few });
  } else { if (v.best) K.text(c, v.best, x + w / 2, 316, 9.2, C.amber, 'center', .2); K.text(c, '라그가 고르고 있어요', x + w / 2, 338, 10.4, C.mint, 'center', .2); }
}
// 팀의 점수를 나란히 적는다. s: {v 두 팀의 점수, q 사람 수가 같은가, w 이긴 팀}
function versus(c, s, x, y, size) { c.save(); c.font = PAINT.font(size); const a = SIDE[0][0] + ' ' + s.v[0] + '점', w = c.measureText(a).width; c.restore(); K.text(c, a, x, y, size, '#ff8d84', 'left', .22); K.text(c, ':', x + w + 11, y, size, C.ivory, 'center', .22); K.text(c, s.v[1] + '점 ' + SIDE[1][0], x + w + 22, y, size, '#8ab8ff', 'left', .22); }
// 팀전에서는 두 팀이 아래에 나란히 선다. choice(번호, x, 폭)는 구경하는 사람이 1등을 고르는 자리
function both(c, A, who, choice, picked) {
  const t = Math.floor(now() / 180);
  SIDE.forEach(([name, color], s) => {
    const all = [0, ...who].filter(no => A.team(no) === s), x = s ? 324 : 12, list = all.slice(0, 10), step = Math.min(30, 226 / Math.max(1, list.length)); K.plate(c, x, 315, 304, 43, s ? 'rgba(28,54,112,.95)' : 'rgba(112,32,42,.95)', 9); K.plate(c, x + 6, 323, 54, 27, color, 8); K.text(c, name, x + 33, 341, 12, '#fffdf6', 'center', .2);
    list.forEach((no, i) => { const px = x + 80 + i * step; choice(no, px, step); if (no) K.person(c, A.look(no), px, 354, 6 + (t + i) % 2, .62); else K.ragFace(c, px, 335, 28); if (picked(no)) K.text(c, A.name(no), px, 313, 9, C.mint, 'center', .3); K.says(c, A, no, px, 316); }); if (all.length > 10) K.text(c, '+' + (all.length - 10), x + 292, 341, 10, C.ivory, 'center', .2);
  });
}
/* 시작하기 전. v: {host, id, left 남은 밀리초, who 하는 사람의 번호, playing 나도 하는가, bet 구경하는 내가 고른 1등(안 골랐으면 -1), cup 대회라면 {n, i}, run: {go(), cancel(), bet(번호)}} */
function intro(ui, A, v) {
  const { c } = ui, o = GAMES[v.id], n = Math.ceil(v.left / 1000);
  K.back(c, BACK[v.id]); K.plate(c, 0, 0, W, H, 'rgba(10,13,26,.45)', 0);
  K.panel(c, 70, 24, 500, 262);
  c.save(); c.beginPath(); c.roundRect(90, 44, 208, 104, 7); c.clip(); K.card(c, v.id, 90, 44, 208, 104); c.restore();
  const names = K.lines(c, o.name, 21, 236); names.forEach((s, i) => K.text(c, s, 312, 66 + i * 26, 21, C.amber, 'left', .22));
  K.block(c, ruleOf(v.id, A.o), 312, 66 + names.length * 26 - 4, 10.6, 240, { gap: 1.5 });
  const row = (name, s, y, color) => { K.text(c, name, 92, y, 12, color, 'left', .2); return K.block(c, s, 140, y, 11.4, 404, { gap: 1.45 }); };
  const y = row('라그', todo(v.id, 'rag', A.o), 180, C.mint); row('추랑이', todo(v.id, 'all', A.o), y + 6, C.green);
  const guess = !v.playing && v.who.length > 0, split = A.team(0) >= 0, side = split && v.playing ? A.team(A.me) : -1; if (n > 3 || guess && v.bet < 0) K.text(c, v.playing ? (side < 0 ? '곧 시작해요' : (v.host ? '라그는 ' : '나는 ') + SIDE[side][0] + '이에요') : guess ? (v.bet < 0 ? '누가 1등을 할까요? 아래에서 골라 맞히면 2점을 얻어요' : '골랐어요. 맞히면 2점을 얻어요') : '이번 판은 구경해요', 320, 272, 14, guess && v.bet < 0 ? C.amber : C.ivory, 'center', .25);
  else { const k = 1 - (v.left % 1000) / 1000, size = 40 - 10 * Math.min(1, k * 5); K.text(c, String(Math.max(1, n)), 320, 279, size, C.amber, 'center', .25); }
  if (v.cup || split) { const last = v.cup && v.cup.i === v.cup.n - 1, s = !v.cup ? '팀전 · 팀끼리 점수를 더해서 겨뤄요' : '대회 ' + (v.cup.i + 1) + ' / ' + v.cup.n + (last ? ' · 마지막 놀이는 점수가 두 배예요' : split ? ' · 팀전' : ''), bw = last ? 236 : !v.cup ? 212 : split ? 132 : 92; K.plate(c, 320 - bw / 2, 13, bw, 21, '#ffd08a', 10.5); K.text(c, s, 320, 27.4, 11, C.ink, 'center', 0); }
  const who = v.who.slice(0, 14), step = Math.min(40, 460 / Math.max(1, who.length + 1)), from = 320 - step * who.length / 2;
  const choice = (no, x) => { if (!guess) return; const over = ui.spot('bet' + no, x - step / 2, 296, step, 56, () => v.run.bet(no)); if (over || v.bet === no) K.plate(c, x - step / 2 + 1, 297, step - 2, 54, v.bet === no ? 'rgba(164,218,203,.45)' : 'rgba(164,218,203,.2)', 8); };
  if (split) both(c, A, v.who, (no, x, w) => { if (!guess) return; const over = ui.spot('bet' + no, x - w / 2, 316, w, 41, () => v.run.bet(no)); if (over || v.bet === no) K.plate(c, x - w / 2, 317, w, 39, v.bet === no ? 'rgba(164,218,203,.5)' : 'rgba(164,218,203,.24)', 7); }, no => guess && (v.bet === no || ui.hot === 'bet' + no)); else {
  choice(0, from); K.ragFace(c, from, 322, Math.min(40, step));
  who.forEach((no, i) => { const x = from + step * (i + 1); choice(no, x); K.person(c, A.look(no), x, 344, 6 + Math.floor(now() / 180 + i) % 2, .78); if (guess && (v.bet === no || ui.hot === 'bet' + no)) K.text(c, A.name(no), x, 357, 9, C.mint, 'center', .3); K.says(c, A, no, x, 298); });
  if (v.who.length > 14) K.text(c, '+' + (v.who.length - 14), 612, 330, 12, C.ivory, 'center');
  }
  if (v.host) { ui.button('cancel', v.cup ? '다른 놀이로' : '고르는 화면으로', 74, 291, 104, 21, v.run.cancel, { size: 9.2 }); if (n > 3) ui.button('go', '바로 시작', 474, 291, 92, 21, v.run.go, { size: 9.6 }); }
}
// 앞의 셋이 서는 단. rows [[번호, 글, 등수, 이름]...], x 가운데, crown 1등의 머리에 왕관을 씌우는가
function podium(c, A, rows, x0, age, o = {}) {
  const t = Math.floor(now() / 180), k = o.k || 1, spots = [[x0, 250, 78, 74], [x0 - 88 * k, 268, 70, 56], [x0 + 88 * k, 278, 70, 46]];
  [1, 2, 0].forEach(i => {
    const r = rows[i], [x, y, w0, h] = spots[i], w = w0 * k, up = clamp((age - (2 - i) * 260) / 260, 0, 1), drop = (1 - up) * (1 - up) * 60, big = k * (i ? 1.35 : 1.7), tall = k * (i ? .36 : .44);
    if (!r || up <= 0) return;
    K.plate(c, x - w / 2, y, w, h, i ? '#33406b' : '#45558c', 6); K.text(c, r[2] + '등', x, y + 22, 14, C.amber, 'center', .2);
    c.save(); c.globalAlpha *= up;
    if (r[0]) K.person(c, A.look(r[0]), x, y + 2 - drop, i ? 4 + Math.floor(t / 2) % 2 : 6 + t % 2, big); else K.rag(c, i ? 5 : t % 6 < 3 ? 8 : 5, x, y + 3 - drop, tall);
    if (o.crown && r[2] === 1) K.put(c, 'crown', 0, x, y + 2 - drop - (r[0] ? 42 * big : 196 * tall), 48, 70, r[0] ? .42 * k : .5 * k); c.restore(); if (r[0]) K.says(c, A, r[0], x, y - 2 - drop - 62 * big);
    K.text(c, K.short(r[3], 8), x, y + h - 21, 10, C.ivory, 'center', .2); K.text(c, K.short(r[1], 12), x, y + h - 8, 9.4, C.soft, 'center', .2);
  });
}
/* 끝난 뒤. v: {host, id, title, list [[번호, 글, 점수, 이름, 등수]...], totals [[번호, 점수, 이름]...], age 끝난 지, best 기록의 글 [글, 새 기록인가], right 1등을 맞힌 구경꾼의 이름들, streak 이어서 1등이면 [번호, 몇 번, 이름], team 팀전이라면 {v, q, w}, cup 대회라면 {n, i, left}, run: {again(), other(), exit(), next()}} */
const nameOf = (A, no, kept) => (no ? A.name(no) || kept || '' : TEXT.rag);
function end(ui, A, v) {
  const { c } = ui, cup = v.cup, s2 = v.team, title = !s2 ? v.title : s2.w < 0 ? '두 팀이 비겼어요!' : SIDE[s2.w][0] + '이 이겼어요!', low = s2 ? 105 : 71;
  K.back(c, BACK[v.id]); K.plate(c, 0, 0, W, H, 'rgba(10,13,26,.5)', 0);
  K.text(c, GAMES[v.id].name + (cup ? ' · 대회 ' + (cup.i + 1) + ' / ' + cup.n : ''), 24, 28, 11, C.soft); K.text(c, title, 24, 52, title.length > 17 ? 16 : 20, C.amber, 'left', .24);
  if (s2) { versus(c, s2, 24, 73, 14); K.text(c, (s2.q ? '' : '한 사람 평균으로 견줬어요 · ') + (s2.w < 0 ? '비겨서 더 받는 점수가 없어요' : '이긴 팀은 모두 2점을 더 얻어요'), 24, 89, 10, C.soft, 'left', .2); }
  if (v.best) K.text(c, v.best[0], 24, low, 11.4, v.best[1] ? C.mint : C.soft, 'left', .22); if (v.right?.length) K.text(c, K.fold(c, '1등을 맞힌 사람: ' + v.right.join(', ') + ' · 2점', 10, 300, 1)[0], 24, v.best ? low + 16 : low, 10, C.soft, 'left', .2);
  if (v.streak && !s2) { const s = (v.streak[0] ? K.short(v.streak[2], 8) + ' 님이 ' : '라그가 ') + v.streak[1] + '번 이어서 1등이에요!', y = low + (v.best ? 16 : 0) + (v.right?.length ? 15 : 0); K.text(c, s, 24, y, 11.4, C.amber, 'left', .22); }
  podium(c, A, v.list.slice(0, 3).map(r => [r[0], r[1], r[4], nameOf(A, r[0], r[3])]), 180, v.age);
  const rows = v.list.map(r => ({ no: r[0], text: r[1] + (r[2] ? '  +' + r[2] : ''), rank: r[4] }));
  K.ranks(c, A, 340, 22, 170, 286, rows, { title: '이번 판', step: 22 });
  K.ranks(c, A, 516, 22, 114, 286, v.totals.map(r => ({ no: r[0], text: r[1] + '점' })), { title: cup ? '대회 점수' : '합계', step: 22 });
  if (cup) { const last = cup.i === cup.n - 1, s = Math.max(0, Math.ceil(cup.left / 1000)); if (v.host) { ui.main('next', last ? '우승 발표' : '다음 놀이', 340, 317, 170, 29, v.run.next, { size: 12.6 }); K.text(c, s + '초 뒤에 저절로 넘어가요', 573, 336, 9.6, C.soft, 'center', .2); } else K.text(c, last ? '곧 우승자를 발표해요' : '곧 다음 놀이를 골라요', 485, 336, 11.4, C.mint, 'center'); }
  else if (v.host) { ui.main('again', '한 판 더', 340, 317, 122, 29, v.run.again, { size: 12 }); ui.button('other', '다른 놀이', 468, 319, 78, 25, v.run.other); ui.button('exit', '나가기', 552, 319, 78, 25, v.run.exit); }
  else K.text(c, '라그가 다음 놀이를 고르고 있어요', 485, 336, 11, C.mint, 'center');
}
/* 대회 준비. v: {host, n 놀이 수, team 팀전인가, people, who 함께할 사람, run: {n(수), team(참 거짓), start(), back()}} */
function cup(ui, A, v) {
  const { c } = ui, t = Math.floor(now() / 180); K.back(c, 'bg_pick'); K.panel(c, 60, 22, 520, 256); K.cell(c, 'cup', Math.floor(now() / 700) % 2, 92, 62, 144, 180); K.text(c, '미니게임 대회', 402, 62, 23, C.amber, 'center', .22);
  K.block(c, '여러 놀이를 이어서 하고 점수를 모아요. 다음 놀이는 시청자가 셋 가운데 하나를 투표로 정해요. 마지막 놀이는 점수가 두 배예요.', 258, 84, 11, 296, { gap: 1.45 }); K.text(c, '놀이 수', 258, 153, 11.4, C.soft, 'left', .2); K.text(c, '겨루기', 258, 184, 11.4, C.soft, 'left', .2); K.text(c, '종류', 258, 215, 11.4, C.soft, 'left', .2);
  if (v.host) { [3, 5, 7].forEach((n, i) => ui.button('cup' + n, n + '가지', 304 + i * 84, 136, 78, 26, () => v.run.n(n), { size: 12, on: n === v.n })); [['저마다', false], ['두 팀으로', true]].forEach(([s, on], i) => ui.button('cupteam' + i, s, 304 + i * 126, 167, 120, 26, () => v.run.team(on), { size: 12, on: on === !!v.team })); CUPS.forEach(([s], i) => ui.button('cupkind' + i, s, 304 + i * 62.6, 198, 58.6, 26, () => v.run.kind(i), { size: 11, on: i === v.kind })); ui.main('cupgo', '대회 시작', 304, 233, 162, 33, v.run.start, { size: 15, off: !v.people }); ui.button('cupback', '돌아가기', 474, 235, 80, 29, v.run.back, { size: 10.6 }); if (!v.people) K.text(c, TEXT.need.replace('{수}', 1), 402, 296, 10.4, C.red, 'center', .2); }
  else { K.text(c, v.n + '가지', 312, 154, 15, C.ivory, 'left', .2); K.text(c, v.team ? '두 팀으로' : '저마다', 312, 185, 15, C.ivory, 'left', .2); K.text(c, CUPS[v.kind]?.[0] || '', 312, 216, 15, C.ivory, 'left', .2); K.text(c, '라그가 대회를 준비하고 있어요', 402, 254, 13, C.mint, 'center', .22); }
  const who = v.who.slice(0, 13), step = Math.min(42, 480 / Math.max(1, who.length + 1)), from = 320 - step * who.length / 2; K.rag(c, 5, from, 350, .3); who.forEach((no, i) => K.person(c, A.look(no), from + step * (i + 1), 350, 6 + (t + i) % 2, .92));
}
/* 다음 놀이 투표. v: {host, ids 후보 셋, votes, mine, left 남은 밀리초, cup {n, i}, totals, run: {look(id), stop()}} */
function vote(ui, A, v) {
  const { c } = ui, last = v.cup.i === v.cup.n - 1, s = Math.max(0, Math.ceil(v.left / 1000)); K.back(c, 'bg_pick'); K.text(c, '대회 ' + (v.cup.i + 1) + ' / ' + v.cup.n, 22, 30, 17, C.ivory, 'left', .24); K.text(c, last ? '마지막 놀이를 골라 주세요. 점수가 두 배예요' : '다음 놀이를 골라 주세요', 118, 29, 13.4, C.amber, 'left', .24); K.text(c, s + '초', 462, 30, 17, s < 4 ? C.red : C.ivory, 'right', .24);
  v.ids.forEach((id, i) => { const x = 16 + i * 151, over = ui.spot('cand' + id, x, 46, 145, 178, () => v.run.look(id)); K.plate(c, x, 46, 145, 178, v.mine === id ? '#2a3763' : over ? '#223057' : '#161e3c', 9); card(c, id, x, 46, 145, 100, { on: false, over, n: v.votes[id] || 0, mine: v.mine === id, size: 12.6 }); K.block(c, GAMES[id].rule, x + 8, 160, 8.2, 130, { gap: 1.42, color: C.soft }); if (v.mine === id) frame(c, x + 1, 47, 143, 176, C.mint, 2.6); });
  K.text(c, v.host ? '라그가 누르면 그 놀이로 바로 정해져요' : '누르면 투표돼요 (숫자 키 1 2 3)', 240, 244, 11, C.mint, 'center', .24);
  const rows = v.totals.map(r => ({ no: r[0], text: r[1] + '점' })); if (rows.length) K.ranks(c, A, 478, 14, 152, 236, rows, { title: '대회 점수', step: 22 }); else { K.plate(c, 478, 14, 152, 236, 'rgba(12,16,36,.78)', 7); K.text(c, '대회 점수', 554, 28, 10, C.amber, 'center'); K.text(c, '아직 없어요', 554, 134, 11, C.dim, 'center', .2); }
  const who = A.people(), step = Math.min(42, 560 / Math.max(1, who.length + 1)), from = 320 - step * Math.min(14, who.length) / 2, t = Math.floor(now() / 200); K.rag(c, 11, from, 350, .33); who.slice(0, 14).forEach((no, i) => { const x = from + step * (i + 1); K.person(c, A.look(no), x, 350, Math.floor(t / 2 + i) % 4, .92); K.says(c, A, no, x, 300); });
  if (v.host) ui.button('cupstop', v.sure ? '정말 그만두기' : '대회 그만두기', 540, 326, 94, 23, v.run.stop, { size: 9.4, color: v.sure ? C.red : '' });
}
/* 우승 발표. v: {host, totals [[번호, 점수, 이름]...], team 팀전이라면 {v, q, w}, awards 상 [글...], age, n 놀이 수, run: {done(), fine() 돌림판으로 벌칙을 정한다}} */
function crown(ui, A, v) {
  const { c } = ui, rows = []; v.totals.forEach((r, i) => rows.push([r[0], r[1] + '점', i && v.totals[i - 1][1] === r[1] ? rows[i - 1][2] : i + 1, nameOf(A, r[0], r[2])])); K.back(c, 'bg_pick'); const first = rows.filter(r => r[2] === 1), shown = v.age > 900, s2 = v.team;
  K.text(c, '미니게임 대회 · ' + v.n + '가지 놀이', 226, 30, 12, C.soft, 'center'); if (shown && s2) { K.text(c, s2.w < 0 ? '두 팀이 함께 우승했어요!' : SIDE[s2.w][0] + '이 우승했어요!', 226, 60, 23, C.amber, 'center', .24); versus(c, s2, 118, 82, 14); if (!s2.q) K.text(c, '한 사람 평균', 386, 81, 9.6, C.soft, 'center', .2); } else if (shown && first.length) K.text(c, first.length > 1 ? first.length + '명이 함께 우승했어요!' : (first[0][0] ? K.short(first[0][3], 10) + ' 님이' : '라그가') + ' 우승했어요!', 226, 62, 23, C.amber, 'center', .24);
  if (shown) { K.cell(c, 'cup', Math.floor(now() / 600) % 2, 14, 92, 76, 95); K.cell(c, 'cup', Math.floor(now() / 600 + 1) % 2, 362, 92, 76, 95); } if (v.age > 2600 && v.awards?.length) { const u = v.age - 2600, s = v.awards[Math.floor(u / 2800) % v.awards.length]; K.plate(c, 94, 91, 264, 20, 'rgba(12,16,36,.84)', 10); K.text(c, s, 226, 105, s.length > 26 ? 9.4 : 10.6, C.mint, 'center', .2); }
  podium(c, A, rows.slice(0, 3), 226, v.age - 300, { crown: !s2, k: 1.12 });
  K.ranks(c, A, 452, 20, 176, 292, rows.map(r => ({ no: r[0], text: r[1], rank: r[2] })), { title: '대회 점수', step: 23 }); if (shown && (s2 || first.some(r => r[0]))) K.text(c, s2 ? '우승한 팀은 다음 대회까지 왕관을 써요' : '우승한 추랑이는 다음 대회까지 왕관을 써요', 226, 348, 10.6, C.soft, 'center', .2);
  if (v.host) { ui.button('cupfine', '벌칙 정하기', 452, 321, 86, 28, v.run.fine, { size: 11 }); ui.main('cupend', '끝내기', 544, 320, 84, 30, v.run.done, { size: 12.6 }); } else K.text(c, '함께해 줘서 고마워요', 540, 340, 12, C.mint, 'center', .24);
}
/* 가리키는 손과 앉은 추랑이. 라그 화면과 구경하는 화면에 같은 모습으로 나온다 */
M.over = (c, A, list, sitters, dx, play) => {
  const marks = play?.place ? list.flatMap(m => { const p = play.place(m.x, m.y, m.at); return p ? [{ ...m, x: p[0], y: p[1] }] : []; }) : list;      // 글처럼 흘러가는 화면에서는 놀이가 지금 자리를 알려 준다
  const t = now();
  for (const m of marks) {
    const age = t - m.at, tap = Math.floor(age / 260) % 2, a = Math.min(1, age / 120, (2500 - age) / 300);
    K.put(c, 'hand', tap, m.x - dx, m.y + 2, 64, 118, .3, { alpha: a }); c.save(); c.globalAlpha *= Math.max(0, a); K.text(c, A.name(m.no), clamp(m.x - dx, 30, W - 30), m.y - 39, 8.6, C.mint, 'center'); c.restore();
  }
  for (const s of sitters) {
    const age = t - s.at, out = s.off ? (t - s.off) / 420 : 0, come = Math.min(1, age / 170);
    if (out >= 1) continue;
    const y = s.y - (1 - come * come) * 70 - Math.sin(out * Math.PI) * 26 + out * 30;
    K.person(c, A.look(s.no), s.x + out * 46, y, out ? 30 : come < 1 ? 19 : age < 320 ? 15 : 14 + Math.floor(age / 700) % 2, 1.5, { alpha: 1 - out });
    if (!out) K.text(c, A.name(s.no), s.x, s.y - 68, 8.6, C.mint, 'center');
  }
};
// 지나가는 구름. 보낸 추랑이가 타고 있다. 놀이를 하는 사람은 눌러서 제 화면의 구름을 걷을 수 있다(off가 있을 때)
M.VEIL = 6400;
M.veils = (c, A, list, ui, off) => {
  const t = now();
  for (const v of list) {
    const u = (t - v.at) / M.VEIL, x = v.d > 0 ? -170 + 980 * u : 810 - 980 * u, y = v.y + Math.sin(t / 420 + v.no) * 3; if (u >= 1) continue;
    for (const [a, b, k] of [[-88, 14, .44], [84, 12, .46], [-44, -6, .56], [46, -8, .54]]) K.put(c, 'cloud', 1, x + a, y + b, 120, 58, k);
    K.person(c, A.look(v.no), x, y - 4, 14 + Math.floor(t / 600) % 2, 1.05, { dir: v.d }); K.put(c, 'cloud', 1, x, y + 12, 120, 58, .66); K.text(c, A.name(v.no), x, y - 58, 9.6, C.mint, 'center', .34);
    if (off) { K.text(c, '누르면 걷혀요', x, y + 20, 9.6, C.ink, 'center', 0); ui.spot('veil' + v.no, x - 112, y - 50, 224, 92, () => { for (const [a, b] of [[-66, 8], [0, -10], [66, 8]]) A.spark.pop(x + a, y + b, 76); off(v); }); }
  }
};
M.views = { pick, intro, end, cup, vote, crown, groupOf, colsOf, todo, BACK };
})();
