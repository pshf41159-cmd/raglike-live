/* 청기 백기. 나오는 말대로 파란 깃발과 하얀 깃발을 올리거나 내린다. “올리지 마”와 “내리지 마”에는 그대로 둔다. 갈수록 빨라진다. 세 번 틀리면 끝나고, 끝까지 남은 사람이 이긴다.
   말의 차례는 씨앗으로 만들어 모두가 같고, 맞았는지는 저마다 제 화면에서 본다. 그래서 소식이 늦어도 억울하지 않다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K;
const LEAD = 2600, GAP = 620, MANY = 70, LONE = 4200, NAME = ['청기', '백기'], SAY = [['올려', '올리지 마', '올리고', '올리지 말고'], ['내려', '내리지 마', '내리고', '내리지 말고']];      // 준비 시간, 맞았는지 보여 주는 시간, 말의 수, 혼자 남은 뒤 끝날 때까지
// 말의 차례 [{s 말, to 다 하고 난 깃발(1 청기, 2 백기), from, until}]. 시키는 일은 늘 지금과 반대쪽이라 뜻이 하나로 정해진다
function orders(seed) {
  const r = K.rng(seed), out = []; let st = 0, t = LEAD, calm = 0;
  for (let k = 0; k < MANY; k++) {
    const two = k > 6 && r() < Math.min(.62, .2 + k * .018), first = r.int(2), list = two ? [first, 1 - first] : [first], was = st, words = [];
    list.forEach((f, i) => { const up = was >> f & 1, no = k > 3 && calm < 2 && r() < .36; if (!no) st ^= 1 << f; words.push(NAME[f] + ' ' + SAY[up][(two && !i ? 2 : 0) + (no ? 1 : 0)]); }); calm = st === was ? calm + 1 : 0;
    const span = Math.max(two ? 1500 : 1050, 2500 - k * 62) + (two ? 520 : 0); out.push({ s: words.join(' '), two, was, to: st, from: t, until: t + span }); t += span + GAP;
  }
  return out;
}

function make(A) {
  const all = orders(A.seed), life = A.o.life, R = K.race(A, { most: MANY, unit: '번' }), hands = new Map(), lives = new Map(), raise = [0, 0]; let mine = 0, left = life, k = 0, shown = -1, judged = null, out = false, told = '', sentAt = 0, lonely = 0, moveAt = [0, 0], heard = -1;      // hands {번호: 깃발}, lives {번호: 남은 기회}
  const plays = () => A.play && !out, people = () => [0, ...A.players()], alive = () => people().filter(no => !R.all.get(no)?.done);
  function turn(f) { if (!plays() || A.t() < 0) return; const o = all[k]; if (!o || A.t() < o.from || A.t() > o.until) { A.sfx('wrong', .2); return; } mine ^= 1 << f; moveAt[f] = now(); A.sfx('flag', .5); }
  // 시간이 다 된 말을 맞춰 본다. 틀렸어도 다음 말을 위해 깃발을 바르게 고쳐 준다
  function judge(o) { const ok = mine === o.to; judged = { ok, at: now(), k }; if (ok) { R.add(1); A.sfx('correct', .5); } else { left--; A.sfx('wrong', .8); mine = o.to; moveAt = [now(), now()]; if (left <= 0) { out = true; R.finish(); A.sfx('finish', .5); } } }
  return {
    free: no => (A.host ? !!R.all.get(no)?.done : out), start() { R.start(); },
    tick(T) {
      const t = now(), o = all[k]; if (o && T >= o.from && heard !== k) { heard = k; A.sfx('pop_up', .5); } if (o && T > o.until) { if (plays()) judge(o); k++; if (k >= all.length && plays()) { out = true; R.finish(); } } R.tick();
      const s = mine + '.' + left; if (A.play && s !== told && t - sentAt > 130) { told = s; sentAt = t; if (A.host) { hands.set(0, mine); lives.set(0, left); A.say({ f: [0, mine, left] }); } else A.send('f', mine, left); }
      if (A.host && people().length > 1) { if (alive().length < 2) lonely ||= T; else lonely = 0; }
    },
    key(code, on, again) { const f = { ArrowLeft: 0, KeyA: 0, KeyF: 0, ArrowRight: 1, KeyD: 1, KeyJ: 1 }[code]; if (f === undefined) return false; if (on && !again) turn(f); return true; }, down(x) { if (x < 492) turn(x < 246 ? 0 : 1); },
    hear(no, [q, f, n]) { if (q !== 'f') { R.hear(no, [q, f, n]); return; } if (!(f >= 0 && f < 4) || !Number.isInteger(n)) return; hands.set(no, f); lives.set(no, clamp(n, 0, life)); A.say({ f: [no, f, lives.get(no)] }); }, left(no) { R.drop(no); hands.delete(no); },
    fast(d) { if (d.f) { hands.set(d.f[0], d.f[1]); lives.set(d.f[0], d.f[2]); } else R.fast(d); }, state: () => ({ f: [...hands].map(([no, f]) => [no, f, lives.get(no) ?? life]) }), ...(A.host ? {} : { state(d) { for (const [no, f, n] of d.f || []) { hands.set(no, f); lives.set(no, n); } } }),
    draw(c, T) {
      const t = now(), o = all[k], on = o && T >= o.from, own = A.play, st = own ? mine : hands.get(0) || 0; K.back(c, 'bg_yard'); K.plate(c, 0, 23, 494, 337, 'rgba(18,24,48,.36)', 0);
      // 깃발 하나. up 0 내림, 1 올림
      const flag = (f, x, y, up, k1) => K.put(c, 'flag2', f * 3 + Math.floor(t / 170 + f) % 3, x, y, 40, 176, k1, { rot: (f ? 1 : -1) * (1 - up) * 2.05, flip: !f }), two = (no, x, y, bits, size, ease) => { const up = [0, 1].map(f => (ease ? ease[f] : bits >> f & 1)), n = (bits & 1) + (bits >> 1); flag(0, x - 21 * size, y - (18 + up[0] * 12) * size, up[0], .34 * size); flag(1, x + 21 * size, y - (18 + up[1] * 12) * size, up[1], .34 * size); K.body(c, A, no, x, y, { cell: n > 1 ? 6 + Math.floor(t / 200) % 2 : n ? 4 : Math.floor(t / 300 + no) % 4, rag: ['rag', n > 1 ? 8 : 4], dir: 1, k: .95 * size }); };
      const list = people().filter(no => !(own && no === A.me)), step = Math.min(66, 470 / Math.max(1, list.length)); list.slice(0, 14).forEach((no, i, l) => { const x = 247 + (i - (l.length - 1) / 2) * step, gone = !!R.all.get(no)?.done, y = 352; c.save(); if (gone) c.globalAlpha *= .4; if (gone) K.body(c, A, no, x, y, { cell: 14, rag: ['rag', 9], k: .72 }); else two(no, x, y, hands.get(no) || 0, .72); c.restore(); K.text(c, K.short(A.name(no), 5), x, no ? 303 : 287, 8, C.ivory, 'center', .3); for (let j = 0; j < life; j++) K.plate(c, x - life * 4 + j * 8 + 1, no ? 306 : 290, 6, 4, j < (lives.get(no) ?? life) ? '#a4dacb' : '#33406b', 2); });
      if (own) { for (const f of [0, 1]) { const to = mine >> f & 1, u = clamp((t - moveAt[f]) / 110, 0, 1); raise[f] = moveAt[f] ? raise[f] + (to - raise[f]) * (u >= 1 ? 1 : .4) : to; } c.save(); if (out) c.globalAlpha *= .45; two(A.me, 247, 284, mine, A.me ? 1.9 : 1.5, raise); c.restore(); }
      K.strip(c, A, '청기 백기 · ' + Math.min(k + 1, MANY) + '번째', undefined, 0, {}); K.plate(c, 57, 34, 380, 66, 'rgba(12,16,36,.92)', 15); const wait = !on && judged && t - judged.at < GAP && judged.k === k - 1;
      if (!o) K.text(c, '모두 끝났어요!', 247, 76, 24, C.amber, 'center', .2); else if (T < LEAD) K.text(c, T < 0 ? '준비하세요' : String(Math.max(1, Math.ceil((LEAD - T) / 1000))), 247, 77, 26, C.amber, 'center', .2); else if (on) { K.text(c, o.s, 247, 74, o.two ? 20 : 28, '#fffaf0', 'center', .2); const u = clamp((o.until - T) / (o.until - o.from), 0, 1); K.plate(c, 77, 86, 340, 6, '#2a3560', 3); K.plate(c, 77, 86, Math.max(6, 340 * u), 6, u < .3 ? '#ff8d78' : '#8fe3c4', 3); } else if (wait && own) K.text(c, judged.ok ? '맞았어요' : '틀렸어요', 247, 76, 24, judged.ok ? C.mint : C.red, 'center', .2);
      if (own && !out) { for (const f of [0, 1]) { const x = f ? 402 : 14, over = A.P.over && A.P.y > 110 && A.P.y < 290 && (f ? A.P.x > 246 && A.P.x < 492 : A.P.x < 246), press1 = t - moveAt[f] < 130; if (over) A.ui.cursor = 'pointer'; K.plate(c, x, 196, 78, 54, press1 ? '#ffd08a' : over ? 'rgba(66,84,146,.95)' : 'rgba(22,30,60,.9)', 12); K.text(c, NAME[f], x + 39, 220, 17, press1 ? C.ink : f ? '#fffaf0' : '#8ab8ff', 'center', press1 ? 0 : .2); K.text(c, (mine >> f & 1 ? '내리기 ' : '올리기 ') + (A.P.touch ? '' : f ? '→' : '←'), x + 39, 239, 10.4, press1 ? C.ink : C.soft, 'center', 0); } for (let j = 0; j < life; j++) K.plate(c, 247 - life * 11 + j * 22 + 2, 106, 18, 8, j < left ? '#8fe3c4' : '#33406b', 4); }
      if (out && own && o) { K.plate(c, 147, 160, 200, 40, 'rgba(12,16,36,.92)', 14); K.text(c, R.mine.s + '번 맞혔어요', 247, 187, 19, C.amber, 'center', .2); } K.ranks(c, A, 500, 28, 134, 328, R.rows().map(r => ({ ...r, dim: !!R.all.get(r.no)?.done })), { title: '맞힌 횟수' });
    },
    get over() { return R.over || A.host && !!lonely && A.t() > lonely + LONE; }, result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.flags = { art: ['flag2', 'rag'], make };
})();
