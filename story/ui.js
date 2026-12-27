/* 이야기 장면, 엔딩 모음, 마지막 알림의 화면. 틀을 짜는 조각(k)은 show/ui.js가 넘겨준다.
   그림은 assets/story의 webp이고 여기서는 카메라처럼 천천히 옮겨 비추기만 한다. 규칙은 story/run.js에 있다. */
(function () {
'use strict';
const D = window.DATA, T = D.STORY, SAVE = window.SHOW_SAVE;
const ROOT = ASSET_BASE_URL + 'story/';
const kept = new Map();                       // 미리 읽어 둔 그림
const preload = names => names.forEach(n => { if (!n || kept.has(n)) return; const i = new Image(); i.src = ROOT + n + '.webp'; kept.set(n, i); });

const CSS = `
#ui .film{background:#0b0f20}
#ui .film .shots{position:absolute;inset:0;overflow:hidden}
#ui .film .shots>div{position:absolute;inset:0;animation:tale-in .28s both}
#ui .film .pan{position:absolute;inset:0;transform-origin:0 0;animation:tale-pan var(--n) cubic-bezier(.3,.05,.35,1) both}
#ui .film .pan>.full{position:absolute;inset:0;display:block;background-size:cover;background-position:50% 50%}
#ui .film .word{animation:tale-word .22s both}
#ui .film .title{animation:tale-title .5s cubic-bezier(.2,.9,.25,1) both}
#ui .thumb{background-size:cover!important;background-position:50% 50%}
@keyframes tale-pan{from{transform:var(--a)}to{transform:var(--b)}}
@keyframes tale-in{from{opacity:0}}
@keyframes tale-word{from{opacity:0;transform:translateY(calc(5*var(--u)))}}
@keyframes tale-title{from{opacity:0;transform:translateX(calc(-24*var(--u)))}}
#ui .sail{animation:keep-sail 84s linear infinite}
#ui .seat{animation:keep-pull .9s cubic-bezier(.3,.7,.3,1) both}
@keyframes keep-sail{0%{transform:translateX(calc(74*var(--u)))}49.99%{transform:translateX(calc(-70*var(--u)))}50%{transform:translateX(calc(-70*var(--u))) scaleX(-1)}99.99%{transform:translateX(calc(74*var(--u))) scaleX(-1)}100%{transform:translateX(calc(74*var(--u)))}}
@keyframes keep-pull{from{transform:translateX(var(--from))}}
@media(prefers-reduced-motion:reduce){#ui .film .pan{animation:none!important;transform:var(--b)}#ui .sail,#ui .seat{animation:none!important}}
`;

function make(k) {
  const { G, t, slab, box, panel, item, button, cell, stat, kindIcon, shade, colors } = k;
  const { SOFT, DIM, MINT } = colors;
  const COLOR = { 라그: MINT };
  const art = (pic, x, y, w, h, more = '') => '<i class="p thumb" style="left:calc(' + x + '*var(--u));top:calc(' + y + '*var(--u));width:calc(' + w + '*var(--u));height:calc(' + h + '*var(--u));background-image:url(\'' + ROOT + pic + '.webp\');' + more + '"></i>';

  // ---------- 이야기 장면 ----------
  // 640x360 자리에서 (x, y)를 가운데 두고 z배로 비춘다. 그림 밖은 비치지 않는다.
  const view = ([x = 320, y = 180, z = 1] = []) => {
    const tx = Math.max(640 - 640 * z, Math.min(0, 320 - x * z)), ty = Math.max(360 - 360 * z, Math.min(0, 180 - y * z));
    return 'translate(calc(' + tx.toFixed(1) + '*var(--u)),calc(' + ty.toFixed(1) + '*var(--u))) scale(' + z + ')';
  };
  let shown = null, since = 0;
  function shot(root, cut) {
    const box = root.querySelector('.shots');
    if (!box || shown === cut) return;
    shown = cut; since = performance.now();
    const old = [...box.children], el = document.createElement('div'), from = cut.from || [320, 180, 1.05], to = cut.to || [320, 180, 1];
    const image = cut.pic ? ROOT + cut.pic + '.webp' : ASSET_BASE_URL + cut.stage;
    // cast: 있던 그림의 인물을 무대에 세운다 [시트, 가로 칸, 세로 칸, 몇 번째, x, y, 폭, 높이, 뒤집기]
    el.innerHTML = '<div class="pan" style="--n:' + (cut.secs || 7) + 's;--a:' + view(from) + ';--b:' + view(to) + '"><i class="full" style="background-image:url(\'' + image + '\')"></i>' +
      (cut.cast || []).map(([path, cols, rows, n, x, y, w, h = w, flip]) => cell(path, cols, rows, n, x, y, w, h, flip ? 'transform:scaleX(-1);' : '')).join('') + '</div>';
    box.appendChild(el);
    setTimeout(() => old.forEach(o => o.remove()), 300);
  }
  const story = {
    cls: () => 'film',
    base: () => { shown = null; return '<div class="shots"></div><div class="body"></div>'; },
    key: () => { const s = G.tale.now; return s ? [s.id, s.at, s.line, !!G.tale.asking()].join() : ''; },
    body() {
      const s = G.tale.now, c = s.cuts[s.at], line = c.lines[s.line], ask = G.tale.asking();
      shot(k.root(), c);
      preload(s.cuts.slice(s.at + 1, s.at + 3).map(q => q.pic));
      let out = '';
      if (c.card && !s.line) out += box(0, 214, 640, 92, slab(0, 0, 640, 92, 'rgba(9,13,30,.72)') + '<div class="bx title" style="inset:0">' + t(c.card[0], 40, 14, 9, { c: MINT }) + t(c.card[1], 40, 27, 27, { w: 560, lh: 1.25 }) + (c.card[2] ? t(c.card[2], 40, 66, 9, { w: 560, c: SOFT }) : '') + '</div>');
      if (line || ask) out += slab(0, 300, 640, 60, 'rgba(9,13,30,.8)');
      if (line) out += '<div class="bx word" style="inset:0">' + (line[0] ? t(line[0], 84, 305, 8.4, { c: COLOR[line[0]] || '#ffb3cc' }) : '') + t(line[1], 84, line[0] ? 316 : 312, 13, { w: 486, c: line[0] ? '' : SOFT }) + '</div>';
      if (ask) return out + ask.map((o, i) => button('tale:' + i, o.label, 150, 258 - (ask.length - 1 - i) * 36 - 30, 340, 31, 10.4, { dig: i + 1 })).join('');
      return out + t('Z 다음    Tab 건너뛰기', 440, 345, 6.8, { w: 188, al: 'right', c: '#8e9abb' }) + '<button tabindex="-1" class="i" data-act="tale-next" style="inset:0"></button>';
    },
    keys: { Tab: () => G.tale.skip() },
    // 말이 없는 컷은 적힌 시간이 지나면 저절로 넘어간다
    tick(now) {
      const s = G.tale.now, c = s?.cuts[s.at];
      if (c && c.hold && !c.lines.length && !G.tale.asking() && now - since > c.hold * 1000) G.tale.next();
    },
  };

  // ---------- 그림 조각: 미니게임 아이콘(아래 줄은 아직 안 해 본 것)과 별 ----------
  const piece = (pic, cols, rows, i, x, y, w, more = '', cls = '') => '<i class="p ' + cls + '" style="left:calc(' + x + '*var(--u));top:calc(' + y + '*var(--u));width:calc(' + w + '*var(--u));height:calc(' + w + '*var(--u));background-image:url(\'' + ROOT + pic + '.webp\');background-size:' + cols * 100 + '% ' + rows * 100 + '%;background-position:' + i % cols * 100 / (cols - 1) + '% ' + Math.floor(i / cols) * 100 / (rows - 1) + '%;' + more + '"></i>';
  const IDS = Object.keys(T.ROOMS);
  const gameIcon = (id, x, y, w, dark, more) => piece('mini', 12, 2, IDS.indexOf(id) + (dark ? 12 : 0), x, y, w, more);
  const starIcon = (on, x, y, w) => piece('m1', 6, 5, on ? 9 : 6, x, y, w);

  // ---------- 방송실에 남는 것: 엔딩마다 하나, 마지막 공연을 이기면 관람석 1번 ----------
  // [keep 시트의 칸, x, y, 크기, 걸린 것이면 1]. 자리는 1280x720 픽셀이고 바닥에 닿거나 걸린 점이다
  const KEEP = { e7: [6, 396, 128, .76, 1], e6: [5, 818, 276, 1, 1], e4: [3, 270, 22, .8, 1], e1: [0, 398, 458, 1, 0], e2: [1, 456, 462, .85, 0], e3: [2, 318, 466, .62, 1], e5: [4, 436, 640, .8, 0], crown: [8, 846, 694, 1.25, 0] };
  const BOX = [[104, 170, 135, 220], [90, 174, 151, 220], [70, 20, 170, 110], [64, 20, 176, 150], [63, 70, 177, 220], [56, 20, 183, 140], [84, 20, 155, 104], [91, 140, 149, 220], [90, 124, 150, 220]];   // 칸 안에서 그림이 있는 네모
  const keepsake = ([i, x, y, z, hang], cls) => piece('keep', 4, 3, i, (x - 120 * z) / 2, (y - (hang ? 20 : 220) * z) / 2, 120 * z, '', cls);
  let seatAt = 0;
  function keeps() {
    const desk = !SAVE.has('chair');
    return Object.entries(KEEP).filter(([id]) => own(id)).map(([id, o]) => id === 'e3' ? desk ? keepsake([2, 500, 450, .75, 1]) : keepsake(o, 'it-chair') : keepsake(o, id === 'e4' ? 'sail' : '')).join('');
  }
  // 방송실에 올 때마다 의자를 조금씩 당겨 앉는다
  function seat() {
    const d = SAVE.data;
    if (!d.crown) return '';
    const was = d.tale.seat || 0, n = Math.min(6, was + 1), [, x, y, z] = KEEP.crown;
    if (n !== was) { d.tale.seat = n; SAVE.store(); }
    seatAt = performance.now();
    return '<div class="bx seat" style="inset:0;--from:calc(' + (n - was) * 7 + '*var(--u))">' + keepsake([11, x - n * 14, y, z, 0]) + '</div>';
  }
  function sit(root, now) {
    const el = root.querySelector('.seat i'), t = now - seatAt;
    if (!el) return;
    const n = t < 1100 ? 11 : t % 11000 > 2600 && t % 11000 < 4000 ? 9 + Math.floor(t / 170) % 2 : 8;
    if (el.dataset.n !== String(n)) { el.dataset.n = n; el.style.backgroundPosition = n % 4 * 100 / 3 + '% ' + Math.floor(n / 4) * 50 + '%'; }
  }
  // 다시보기 화면에서 새로 생긴 것 하나를 크게 보여 준다. call은 마지막 공연의 알림
  function gift(id) {
    const e = T.ENDINGS.find(q => q.id === id), C = T.CROWN, i = id === 'call' ? 7 : KEEP[id][0], [x0, y0, x1, y1] = BOX[i], f = Math.min(84 / (x1 - x0), 84 / (y1 - y0), 1.15);
    return { name: e ? e.keep : C.label, desc: e ? e.left : id === 'call' ? C.sub : C.again, head: id === 'call' ? '새 알림 1건' : '방송실에 새 물건', button: id === 'call' ? '확인 Z' : '방에 두기 Z',
      art: piece('keep', 4, 3, i, 110 - (x0 + x1) / 2 * f, 76 - (y0 + y1) / 2 * f, 240 * f) };
  }

  // ---------- 휴대폰: 해 본 미니게임 다시 하기 ----------
  function minis() {
    preload(['mini', 'm1']);
    return shade() + t('미니게임', 0, 19, 10.5, { w: 176, al: 'center' }) +
      G.tale.minis().map((o, i) => item('game:' + o.id, 13 + i % 3 * 51, 38 + Math.floor(i / 3) * 45, 48, 42,
        slab(0, 0, 48, 42, 'rgba(14,20,44,.9)', 3) + gameIcon(o.id, 8, o.best ? 1 : 5, 32, !o.best, o.best ? '' : 'opacity:.75;') + (o.best ? [0, 1, 2].map(n => starIcon(n < o.best.star, 9 + n * 10, 30, 11)).join('') : '') +
        '<div class="bx lit" style="inset:0;border:calc(1.4*var(--u)) solid ' + MINT + ';border-radius:calc(3*var(--u))"></div>')).join('') +
      panel(12, 220, 152, 82, '<div class="detail"></div>') + button('page:menu', '뒤로 X', 38, 306, 100, 22);
  }
  function aboutGame(el, id) {
    const o = G.tale.minis().find(q => q.id === id), r = T.ROOMS[id];
    if (!el || !o) return;
    el.innerHTML = o.best ? t(o.name, 13, 9, 9.6, { w: 128, cls: 'one' }) + t(r.goal, 13, 24, 7.3, { w: 128, c: SOFT, cls: 'one' }) + t('최고 ' + o.best.score + '점', 13, 38, 8.4) + t('Z 하기', 13, 58, 7, { c: MINT })
      : t('아직 안 해 봄', 13, 9, 9.6) + t(o.chapter + '장 알림함에서\n먼저 한 번 해야 한다', 13, 25, 7.3, { w: 128, c: SOFT });
  }

  // ---------- 휴대폰: 엔딩 모음과 마지막 알림 ----------
  const list = T.ENDINGS, own = id => SAVE.data.ends[id], count = () => list.filter(e => own(e.id)).length;
  function rows() {
    const d = SAVE.data, out = [], n = count();
    if (G.tale.crowned()) out.push(['crown', T.CROWN.label, d.crown ? T.CROWN.again : T.CROWN.sub, '', kindIcon(7, 7, 6.5, 22)]);
    if (d.runs || n) out.push(['page:ends', '엔딩 모음', n < list.length ? n + ' / ' + list.length + '개 열림' : '전부 열림', '', stat(8, 7, 6.5, 22)]);
    const played = G.tale.minis?.().filter(o => o.best) || [];
    if (played.length) out.push(['page:mini', window.PARTY?.on ? window.MINI.DATA.TEXT.alone : '미니게임', '별 ' + played.reduce((a, o) => a + o.best.star, 0) + ' / ' + IDS.length * 3 + '개', '', gameIcon(played.at(-1).id, 7, 6.5, 22)]);
    return out;
  }
  function ends() {
    preload(list.filter(e => own(e.id)).map(e => e.pic));
    const wide = list.length > 6, gap = wide ? 45 : 52, h = wide ? 41 : 48;
    return shade() + t('엔딩 모음', 0, 19, 10.5, { w: 176, al: 'center' }) + t(count() + ' / ' + list.length, 118, 22, 7.6, { w: 40, al: 'right', c: DIM }) +
      list.map((e, i) => item('end:' + e.id, 14 + i % 2 * 75, 40 + Math.floor(i / 2) * gap, 73, h,
        slab(0, 0, 73, h, own(e.id) ? '#0c1226' : 'rgba(14,20,44,.9)', 3) + (own(e.id) ? art(e.pic, 1.5, 1.5, 70, h - 3, 'border-radius:calc(2.5*var(--u));') : stat(10, 26.5, h / 2 - 10, 20, 'opacity:.55;')) +
        '<div class="bx lit" style="inset:0;border:calc(1.4*var(--u)) solid ' + MINT + ';border-radius:calc(3*var(--u))"></div>')).join('') +
      panel(12, wide ? 222 : 200, 152, wide ? 80 : 98, '<div class="detail"></div>') + button('page:menu', '뒤로 X', 38, 306, 100, 22);
  }
  function about(el, id) {
    const e = list.find(q => q.id === id), i = list.indexOf(e);
    if (!el || !e) return;
    el.innerHTML = own(id) ? t('엔딩 ' + (i + 1), 13, 9, 6.8, { c: DIM }) + t(e.name, 13, 18, 9.6, { w: 128 }) + t(e.left || '', 13, 33, 7.3, { w: 128, c: SOFT }) + t('Z 다시 보기', 13, 61, 6.6, { c: MINT })
      : t('엔딩 ' + (i + 1), 13, 9, 6.8, { c: DIM }) + t('아직 못 봄', 13, 18, 9.6) + t(e.hint, 13, 33, 7.3, { w: 128, c: SOFT });
  }
  function replay(id, wipe) {
    if (!own(id)) { k.sfx('ui_deny'); return; }
    k.sfx('ui_pick');
    wipe(() => G.tale.replay(id));
  }
  return { screens: { story }, rows, ends, about, replay, minis, aboutGame, gameIcon, starIcon, keeps, seat, sit, gift };
}
window.STORY_UI = { make, preload, CSS, paths: () => [...kept.keys()].map(n => ROOT + n + '.webp') };
})();
