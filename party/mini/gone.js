/* 사라진 것 찾기. 물건들을 잠깐 보고 외운다. 잠시 뒤에 자리가 섞이고 하나가 없어진다. 없어진 물건을 넷 가운데에서 고른다. 갈수록 물건이 많아진다. 차례와 채점은 rounds.js가 맡는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const HIDE = 1100, PICK = 11000, X = 14, Y = 62, WIDE = 472, TALL = 138, NAME = ['빨간 공', '파란 공', '노란 컵', '초록 컵', '분홍 꽃', '노란 꽃', '빨간 책', '파란 책', '곰 인형', '토끼 인형', '빨간 우산', '파란 우산', '시계', '시계', '초록 병', '빨간 병', '딸기 케이크', '초콜릿 케이크', '수박', '바나나', '빨간 선물', '파란 선물', '노란 전등', '하얀 전등', '기타', '북', '나팔', '카메라', '지구본', '어항', '주전자', '물뿌리개', '빨간 장화', '노란 장화', '털모자', '가방', '비행기', '기차', '촛불', '종'];
const twin = i => (i < 24 && ![8, 9, 18, 19].includes(i) || i === 32 || i === 33 ? i ^ 1 : -1);      // 색만 다른 짝

function make(A) {
  let wiped = 0;
  const R = M.rounds(A, {
    name: '사라진 것 찾기', n: A.o.n, lead: 1800, show: 5200, ok: (v, q) => q.four.includes(v), begin() { wiped = 0; }, reveal() { A.sfx('reveal', .7); },
    make(k, r) {
      const n = Math.min(14, 6 + k * 2), all = r.mix(Array.from({ length: 40 }, (_, i) => i).filter(i => i !== 13)), list = []; for (const i of all) if (list.length < n && !list.includes(twin(i))) list.push(i); const lost = r.pick(list), rest = all.filter(i => !list.includes(i)), four = [lost], other = twin(lost); if (other >= 0 && other !== 13) four.push(other); for (const i of rest) if (four.length < 4 && !four.includes(i)) four.push(i);
      return { list, after: r.mix(list.filter(i => i !== lost)), lost, four: r.mix(four), look: 3200 + n * 420 };
    },
    span: q => q.look + HIDE + PICK, judge: (list, q) => R.quick(list, o => o.v === q.lost),
  });
  const choose = i => { const { q } = R; if (!q || !R.can(q.look + HIDE)) return; if (R.answer(i, A.t() - R.at - q.look - HIDE)) A.sfx('pop_up', .8); };
  // 물건 n개를 두 줄로 놓는 자리
  const seat = (j, n) => { const up = Math.ceil(n / 2), row = j < up ? 0 : 1, here = row ? n - up : up, i = row ? j - up : j; return [X + WIDE / 2 + (i - (here - 1) / 2) * Math.min(66, 452 / up), Y + 39 + row * 62]; }, thing = (c, i, x, y, size, o) => K.cell(c, 'things', i, x - size / 2, y - size / 2, size, size, o);
  return {
    ...R.api, get over() { return R.api.over; }, key(code, on, again) { const n = /^(?:Digit|Numpad)([1-4])$/.exec(code); if (!n) return false; if (on && !again && R.q) choose(R.q.four[n[1] - 1]); return true; },
    draw(c, T) {
      const { q, ph, at, mine } = R, t = now(), u = T - at; K.back(c, 'bg_board'); const open = ph === 'ask' && q && u >= q.look + HIDE, seeing = ph === 'ask' && q && u >= 0 && u < q.look; R.strip(c, open ? R.until - T : seeing ? q.look - u : undefined, open ? PICK : q?.look || 1, ''); R.side(c); if (!q) return;
      const s = ph === 'show' ? '사라진 것은 ' + NAME[q.lost] + '!' : u < 0 ? '물건들을 잘 보고 외우세요' : seeing ? '물건 ' + q.list.length + '개를 외우세요' : !open ? '하나가 사라져요' : mine ? '골랐어요' : A.play ? '무엇이 사라졌을까요?' : '모두 고르고 있어요'; K.plate(c, 90, 28, 320, 29, 'rgba(12,16,36,.88)', 14.5); K.text(c, s, 250, 47.6, 14.6, open && !mine ? C.mint : C.amber, 'center', .2); K.panel(c, X, Y, WIDE, TALL);
      if (seeing) { q.list.forEach((i, j) => { const [x, y] = seat(j, q.list.length), k = clamp((u - j * 45) / 160, 0, 1); if (k > 0) thing(c, i, x, y - (1 - k) * 14, 58, { alpha: k }); }); } else if (ph === 'ask' && u >= q.look && !open) { if (!wiped) { wiped = 1; q.list.forEach((_, j) => { const [x, y] = seat(j, q.list.length); A.spark.pop(x, y, 60); }); A.sfx('swing', .7); } } else if (open || ph === 'show') { const n = q.after.length; q.after.forEach((i, j) => { const [x, y] = seat(j, n); thing(c, i, x, y, 58); }); }
      if (open) q.four.forEach((i, j) => { const x = 34 + j * 110, can = !mine && A.play, over = can && A.ui.spot('gone' + j, x, 206, 102, 72, () => choose(i)), on = mine?.v === i; K.plate(c, x, 206, 102, 72, on ? '#2f6f66' : over ? '#33427a' : '#1c2549', 10); thing(c, i, x + 51, 242, over || on ? 66 : 60, { alpha: mine && !on ? .5 : 1 }); K.text(c, String(j + 1), x + 11, 221, 11, on ? C.mint : C.soft, 'center', .2); });
      if (ph === 'show') { const age = T - R.shownAt; K.plate(c, 176, 204, 148, 78, 'rgba(12,16,36,.9)', 14); thing(c, q.lost, 250, 243 - Math.abs(Math.sin(t / 200)) * 4, 62 * Math.min(1, .5 + age / 300)); const right = [...R.res.values()].filter(o => o.p).length; K.text(c, right ? right + '명이 맞혔어요' : '아무도 못 맞혔어요', 400, 248, 12, right ? C.mint : C.soft, 'center', .24); }
      R.row(c, { y: 354 });
    },
  };
}
M.GAMES.gone = { art: ['things', 'rag'], make };
})();
