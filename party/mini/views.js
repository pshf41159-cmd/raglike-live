/* 미니게임의 바깥 화면 셋: 고르는 화면, 규칙을 보여 주는 화면, 끝난 화면. 라그 화면과 시청자 화면이 같이 쓴다. */
(function () {
'use strict';
const M = window.MINI, { ORDER, GAMES, TEXT } = M.DATA, K = M.kit, { C, W, H, now, clamp } = K;
const BACK = { tiles: 'bg_board', apple: 'bg_board', blocks: 'bg_board', omok: 'bg_board', draw: 'bg_board', jump: 'bg_sky', mole: 'bg_yard', statue: 'bg_yard', hide: 'bg_yard' };
const frame = (c, x, y, w, h, color, thick = 2) => { c.strokeStyle = color; c.lineWidth = thick; c.beginPath(); c.roundRect(x, y, w, h, 7); c.stroke(); };
/* 고르는 화면. v: {host, id 보고 있는 놀이, votes {놀이: 표}, mine 내가 고른 것, people 시청자 수, opts 고른 값, run: {look(id), start(), exit(), opt(열쇠, 값)}} */
function pick(ui, v) {
  const { c } = ui, X = 12, Y = 34, CW = 146, CH = 97, GAP = 6;
  K.back(c, 'bg_pick');
  K.text(c, '미니게임', 14, 23, 17, C.ivory);
  K.text(c, v.host ? '시청자 ' + v.people + '명' : '하고 싶은 놀이를 누르면 투표돼요', 98, 22, 10, C.amber);
  if (v.host) ui.button('exit', '라그라이크로 돌아가기', 472, 5, 158, 23, v.run.exit, { size: 9.6 });
  ORDER.forEach((id, i) => {
    const o = GAMES[id], x = X + i % 3 * (CW + GAP), y = Y + Math.floor(i / 3) * (CH + GAP), few = v.people < o.min, n = v.votes[id] || 0, on = v.id === id;
    const over = ui.spot('card' + id, x, y, CW, CH, () => v.run.look(id));
    K.plate(c, x, y, CW, CH, on ? '#2a3763' : over ? '#223057' : '#161e3c', 8);
    c.save(); if (few) c.globalAlpha *= .45;
    c.save(); c.beginPath(); c.roundRect(x + 4, y + 4, CW - 8, 69, 5); c.clip(); K.cell(c, 'cards', i, x + 4, y + 4, CW - 8, 69); c.restore();
    K.text(c, o.name, x + CW / 2, y + 89, o.name.length > 9 ? 10.4 : 12.4, on ? C.mint : C.ivory, 'center', .2); c.restore();
    if (on) frame(c, x + 1, y + 1, CW - 2, CH - 2, C.mint);
    if (n) { const mine = v.mine === id, w = n > 9 ? 36 : 31; K.plate(c, x + CW - w - 6, y + 7, w, 17, mine ? '#a4dacb' : '#ffd08a', 8.5); K.text(c, n + '표', x + CW - w / 2 - 6, y + 19.4, 10, C.ink, 'center', 0); }
  });
  // 오른쪽 설명
  const o = GAMES[v.id], x = 472, w = 158, few = v.people < o.min; let y = 50;
  K.panel(c, x, Y, w, 303);
  K.lines(c, o.name, 14.5, w - 24).forEach(s => { K.text(c, s, x + w / 2, y + 8, 14.5, C.amber, 'center', .2); y += 18; });
  y = K.block(c, o.rule, x + 13, y + 11, 9.6, w - 26, { gap: 1.52 }) - 2;
  if (v.host) {
    for (const [label, key, all] of o.opts) {
      const bw = (w - 24 - (all.length - 1) * 3) / all.length, now1 = v.opts[key] ?? all[0][0];
      K.text(c, label, x + 13, y + 8, 9, C.dim, 'left', .15);
      all.forEach(([value, name], i) => ui.button('opt' + key + i, name, x + 12 + i * (bw + 3), y + 11, bw, 20, () => v.run.opt(key, value), { size: name.length > 5 ? 8.4 : 9.4, on: value === now1 })); y += 38;
    }
    if (few) K.block(c, TEXT.need.replace('{수}', o.min), x + w / 2, 288, 9.4, w - 26, { color: C.red, align: 'center' });
    ui.main('start', '시작', x + 14, 299, w - 28, 28, v.run.start, { off: few });
  } else { K.text(c, '라그가 고르고 있어요', x + w / 2, 318, 10.4, C.mint, 'center', .2); }
}
/* 시작하기 전. v: {host, id, left 남은 밀리초, who 하는 사람의 번호, playing 나도 하는가, run: {go(), cancel()}} */
function intro(ui, A, v) {
  const { c } = ui, o = GAMES[v.id], n = Math.ceil(v.left / 1000);
  K.back(c, BACK[v.id]); K.plate(c, 0, 0, W, H, 'rgba(10,13,26,.45)', 0);
  K.panel(c, 70, 24, 500, 262);
  c.save(); c.beginPath(); c.roundRect(90, 44, 208, 104, 7); c.clip(); K.cell(c, 'cards', ORDER.indexOf(v.id), 90, 44, 208, 104); c.restore();
  const names = K.lines(c, o.name, 21, 236); names.forEach((s, i) => K.text(c, s, 312, 66 + i * 26, 21, C.amber, 'left', .22));
  K.block(c, A.o.mode === 'one' && o.one ? o.one : o.rule, 312, 66 + names.length * 26 - 4, 10.6, 240, { gap: 1.5 });
  const row = (name, s, y, color) => { K.text(c, name, 92, y, 12, color, 'left', .2); return K.block(c, s, 140, y, 11.4, 404, { gap: 1.45 }); };
  const y = row('라그', o.rag, 180, C.mint); row('추랑이', o.all, y + 6, C.green);
  if (n > 3) K.text(c, v.playing ? '곧 시작해요' : '이번 판은 구경해요', 320, 272, 14, C.ivory, 'center', .25);
  else { const k = 1 - (v.left % 1000) / 1000, size = 40 - 10 * Math.min(1, k * 5); K.text(c, String(Math.max(1, n)), 320, 279, size, C.amber, 'center', .25); }
  const who = v.who.slice(0, 14), step = Math.min(40, 460 / Math.max(1, who.length + 1)), from = 320 - step * who.length / 2;
  K.ragFace(c, from, 322, 40);
  who.forEach((no, i) => { K.person(c, A.look(no), from + step * (i + 1), 344, 6 + Math.floor(now() / 180 + i) % 2, .78); });
  if (v.who.length > 14) K.text(c, '+' + (v.who.length - 14), 612, 330, 12, C.ivory, 'center');
  if (v.host) { ui.button('cancel', '고르는 화면으로', 74, 291, 104, 21, v.run.cancel, { size: 9.2 }); if (n > 3) ui.button('go', '바로 시작', 474, 291, 92, 21, v.run.go, { size: 9.6 }); }
}
/* 끝난 뒤. v: {host, id, title, list [[번호, 글, 점수, 이름]...], totals [[번호, 점수, 이름]...], age 끝난 지, run: {again(), other(), exit()}} */
function end(ui, A, v) {
  const { c } = ui, t = Math.floor(now() / 180), name = r => (r[0] ? A.name(r[0]) || r[3] || '' : TEXT.rag);
  K.back(c, BACK[v.id]); K.plate(c, 0, 0, W, H, 'rgba(10,13,26,.5)', 0);
  K.text(c, GAMES[v.id].name, 24, 28, 11, C.soft); K.text(c, v.title, 24, 52, 20, C.amber, 'left', .24);
  // 앞의 셋은 단 위에 선다
  const spots = [[180, 250, 78, 74], [92, 268, 70, 56], [268, 278, 70, 46]];
  [1, 2, 0].forEach(i => {
    const r = v.list[i], [x, y, w, h] = spots[i], up = clamp((v.age - (2 - i) * 260) / 260, 0, 1), drop = (1 - up) * (1 - up) * 60;
    if (!r || up <= 0) return;
    K.plate(c, x - w / 2, y, w, h, i ? '#33406b' : '#45558c', 6); K.text(c, i + 1 + '등', x, y + 22, 14, C.amber, 'center', .2);
    c.save(); c.globalAlpha *= up;
    if (r[0]) K.person(c, A.look(r[0]), x, y + 2 - drop, i ? 4 + Math.floor(t / 2) % 2 : 6 + t % 2, i ? 1.35 : 1.7); else K.rag(c, i ? 5 : t % 6 < 3 ? 8 : 5, x, y + 3 - drop, i ? .36 : .44);
    c.restore();
    K.text(c, K.short(name(r), 8), x, y + h - 21, 10, C.ivory, 'center', .2); K.text(c, r[1], x, y + h - 8, 9.4, C.soft, 'center', .2);
  });
  const rows = v.list.map(r => ({ no: r[0], text: r[1] + (r[2] ? '  +' + r[2] : '') }));
  K.ranks(c, A, 340, 22, 170, 286, rows, { title: '이번 판', step: 22 });
  K.ranks(c, A, 516, 22, 114, 286, v.totals.map(r => ({ no: r[0], text: r[1] + '점' })), { title: '합계', step: 22 });
  if (v.host) { ui.main('again', '한 판 더', 340, 317, 122, 29, v.run.again, { size: 12 }); ui.button('other', '다른 놀이', 468, 319, 78, 25, v.run.other); ui.button('exit', '나가기', 552, 319, 78, 25, v.run.exit); }
  else K.text(c, '라그가 다음 놀이를 고르고 있어요', 485, 336, 11, C.mint, 'center');
}
M.views = { pick, intro, end, BACK };
})();
