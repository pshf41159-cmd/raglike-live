/* 가장 작은 수. 모두가 수를 하나씩 몰래 고른다. 혼자만 고른 수 가운데 가장 작은 수를 고른 사람이 3점, 혼자만 골랐지만 가장 작지는 않은 사람은 1점을 얻는다. 차례와 채점은 rounds.js가 맡는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K, TIME = 10000, STEP = 170, TAIL = '이가이가가이이이가이이가';      // 수를 읽을 때 뒤에 붙는 말(일이, 이가, 삼이 …)

function make(A) {
  let size = 6, seen = 0;                                                      // size 고를 수 있는 가장 큰 수. 사람이 많을수록 크다
  const lone = list => { const n = new Map(); for (const o of list) if (o.v) n.set(o.v, (n.get(o.v) || 0) + 1); return [...n].filter(o => o[1] === 1).map(o => o[0]).sort((a, b) => a - b); };
  const R = M.rounds(A, {
    name: '가장 작은 수', n: A.o.n, lead: 1200, show: 6000, loose: true, make: () => ({}), span: () => TIME, ok: v => v >= 1 && v <= size, begin() { seen = 0; if (A.host) size = clamp(R.everyone().length + 2, 5, 12); }, reveal() { A.sfx('drums', .5); },
    judge(list) { const own = lone(list), pay = new Map(); for (const o of list) if (o.v && own.includes(o.v)) pay.set(o.no, o.v === own[0] ? 3 : 1); return pay; },
  }), state = R.api.state;
  const choose = v => { if (v >= 1 && v <= size && R.can() && R.answer(v)) A.sfx('move', .7); }, at = v => 14 + (v - .5) * 470 / size;
  return {
    ...R.api, get over() { return R.api.over; }, state(d) { if (A.host) return { ...state(), m: size }; if (Number.isInteger(d.m)) size = clamp(d.m, 5, 12); state(d); },
    key(code, on, again) { const n = /^(?:Digit|Numpad)([1-9])$/.exec(code), step = { ArrowLeft: -1, ArrowRight: 1 }[code]; if (!n && !step) return false; if (on && (step || !again)) choose(n ? +n[1] : clamp((R.mine?.v || (step > 0 ? 0 : size + 1)) + step, 1, size)); return true; },
    draw(c, T) {
      const { ph, q } = R, t = now(), w = 470 / size, show = ph === 'show', age = T - R.shownAt; K.back(c, 'bg_yard'); R.strip(c, ph === 'ask' ? R.until - T : undefined, TIME, ''); if (!q) { R.side(c); return; }
      const res = [...R.res].map(([no, o]) => ({ no, v: o.v })), own = show ? lone(res) : [], open = v => show && age > (size - v) * STEP, all = open(1) && age > size * STEP + 250, best = own[0], hero = all && best ? res.find(o => o.v === best) : null;
      if (show) { const n = clamp(Math.floor(age / STEP), 0, size); if (n > seen) { seen = n; A.sfx(n === size && best ? 'found' : 'tile', n === size ? .8 : .4); } }
      K.plate(c, 60, 30, 380, 30, 'rgba(12,16,36,.88)', 15); K.text(c, !show ? '혼자만 고를 것 같은 작은 수를 고르세요' : !all ? '무엇을 골랐을까요?' : hero ? (hero.no ? K.fold(c, A.name(hero.no) + ' 님이', 14, 150, 1)[0] : '라그가') + ' 혼자 고른 ' + best + TAIL[best - 1] + ' 가장 작아요!' : '혼자만 고른 수가 없어요', 250, 50.4, 14, C.amber, 'center', .2);
      for (let v = 1; v <= size; v++) {
        const x = at(v), on = R.mine?.v === v, win = all && v === best, mineOn = A.play && on, over = !show && R.can() && A.ui.spot('low' + v, x - w / 2 + 2, 92, w - 4, 208, () => choose(v)); K.plate(c, x - w / 2 + 2, 92, w - 4, 174, win ? 'rgba(255,208,138,.24)' : over ? 'rgba(164,218,203,.2)' : 'rgba(12,16,36,.4)', 8);
        K.plate(c, x - w / 2 + 2, 268, w - 4, 32, win ? '#ffd08a' : mineOn ? '#a4dacb' : over ? '#3a4a86' : '#26315f', 8); K.text(c, String(v), x, 291, 19, win || mineOn ? C.ink : C.ivory, 'center', win || mineOn ? 0 : .2);
        if (!open(v)) continue; const list = res.filter(o => o.v === v), gap = Math.min(34, 118 / Math.max(1, list.length - 1)), kk = Math.min(.82, w / 56), good = own.includes(v);
        for (let i = list.length - 1; i >= 0; i--) K.body(c, A, list[i].no, x, 262 - i * gap, { k: list[i].no ? kk : kk * .82, cell: win ? 6 + Math.floor(t / 180) % 2 : good ? 4 : 38 + Math.floor(t / 500) % 2, rag: ['rag', win ? 8 : good ? 5 : 9] });
        if (list.length > 1) K.text(c, list.length + '명', x, 84, 11, C.red, 'center', .25); else if (list.length) K.text(c, win ? '3점' : '1점', x, 84, 12, win ? C.amber : C.mint, 'center', .25);
      }
      if (!show) { K.text(c, R.can() ? (R.mine ? '시간 안에 바꿀 수 있어요' : '수를 누르세요') : A.play ? '' : '모두 수를 고르고 있어요', 250, 82, 11, C.soft, 'center', .25); R.row(c); } else K.text(c, '여럿이 같은 수를 고르면 그 수는 셈하지 않아요', 250, 326, 11.4, C.ivory, 'center', .25);
      R.side(c);
    },
  };
}
M.GAMES.low = { art: ['rag'], make };
})();
