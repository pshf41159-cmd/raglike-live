/* 방송실 휴대폰의 온라인 쪽과, Esc를 누르면 나오는 방청객 명단. 틀을 짜는 조각(k)은 show/ui.js가 넘겨준다. */
(function () {
'use strict';
const D = window.PARTY_DATA, { ITEMS, SIDES, TEXT: T, fill } = D, PLAY = window.MINI.DATA.TEXT, PAINT = window.PARTY_PAINT, P = window.PARTY;
const WAIT = [{ o: 0, h: '#e0455e', c: '#59b6ee', d: 5 }, { o: 5, h: '#4fc3a1', c: '#f2c84b', d: 1 }, { o: 1, h: '#f2c84b', c: '#7c4fb8', d: 7 }];

function make(k) {
  const { t, slab, box, item, button, kindIcon, shade, bg, colors } = k, { SOFT, DIM, MINT, RED } = colors;
  let view = 'list', ask = null, from = 0;              // view: list 명단, out 내보낸 사람, mine 코너. ask: 지금 묻는 것
  const face = (look, x, y, w, i = 0) => { const src = PAINT.photo(look, i); return src ? '<i class="p" data-look="' + [look.o, look.h, look.c, look.d, i].join('|') + '" style="left:calc(' + x + '*var(--u));top:calc(' + y + '*var(--u));width:calc(' + w + '*var(--u));height:calc(' + w + '*var(--u));background-image:url(' + src + ')"></i>' : ''; };
  // 첫 화면에서는 한 벌만, 온라인 쪽을 열면 세 벌을 다 읽는다
  let opened = false;
  const ready = () => WAIT.filter((o, i) => (!i || opened) && PAINT.photo(o)).length;
  const side = g => SIDES[ITEMS[g.item].side];
  const same = (a, b) => a.o === b.o && a.h === b.h && a.c === b.c && a.d === b.d;

  // ---------- 휴대폰 ----------
  function rows() {
    PAINT.image('shirt'); PAINT.image('hats');
    const n = P.list.length;
    return ['page:party', T.online, P.on ? (n ? n + '명 들어옴' : '링크를 나눠 주세요') : T.onlineSub, '', ready() ? face(WAIT[0], 5, 4, 26) : kindIcon(7, 7, 6.5, 22)];
  }
  const head = s => shade() + t(T.title, 0, 19, 10.5, { w: 176, al: 'center' }) + (s ? t(s, 0, 36, 8, { w: 176, al: 'center', c: MINT }) : '');
  const back = (to = 'page:menu') => button(to, '뒤로 X', 38, 306, 100, 22);
  let was = false;
  // 큰 단추 둘: 라그라이크, 미니게임
  const art = (src, x, y, w, h, more = '') => '<i class="p" style="left:calc(' + x + '*var(--u));top:calc(' + y + '*var(--u));width:calc(' + w + '*var(--u));height:calc(' + h + '*var(--u));background-image:url(' + src + ');' + more + '"></i>';
  const card = (i, x, y) => art('assets/mini/cards.webp', x, y, 62, 31, 'border-radius:calc(3*var(--u));background-size:300% 300%;background-position:' + i % 3 * 50 + '% ' + Math.floor(i / 3) * 50 + '%;');
  const choice = (act, y, pics, name, sub) => item(act, 14, y, 148, 119, bg('btn') + pics + t(name, 6, 81, 12, { w: 136, al: 'center' }) + t(sub, 4, 98, 6.9, { w: 140, al: 'center', c: SOFT }), { cur: true });
  function page(name, saved) {
    opened = true;
    if (view === 'mine') view = 'list';
    if (P.on !== was) { was = P.on; k.fresh(); }          // 링크가 생기면 커서를 '링크 복사'에 둔다
    if (name === 'party-renew') return head() + t(T.renewAsk, 18, 96, 9, { w: 140, al: 'center', lh: 1.5 }) + button('party:renew', T.change, 26, 152, 124, 28, 9.4) + button('page:party', T.cancel, 26, 186, 124, 28, 9.4) + roster();
    if (name === 'party-end') return head() + t('온라인을 끄면\n들어온 분들이 모두 나간다', 14, 100, 9, { w: 148, al: 'center', lh: 1.5 }) + button('party:close', '온라인 끄기', 26, 152, 124, 28, 9.4) + button('page:party', T.cancel, 26, 186, 124, 28, 9.4) + roster();
    if (name === 'party-far') return head() + t('켜면 화면이 거의 안 밀린다.\n대신 들어온 사람이\n내 인터넷 주소를 알 수 있다.\n아는 사람들과 할 때만 켜기', 14, 84, 9, { w: 148, al: 'center', lh: 1.5 }) + button('party:far', '빠른 연결 켜기', 26, 152, 124, 28, 9.4) + button('page:party', T.cancel, 26, 186, 124, 28, 9.4) + roster();
    if (name === 'party-go') return head() + t('하던 방송이 있다', 0, 104, 10, { w: 176, al: 'center' }) + button('resume', '이어하기', 26, 134, 124, 30, 10) + button('pick', '새로 켜기', 26, 170, 124, 30, 10) + back('page:party') + roster();
    if (name === 'party-start' && P.on) return shade() + t(PLAY.which, 0, 19, 11, { w: 176, al: 'center' }) + choice(saved ? 'page:party-go' : 'party:go', 44, art('assets/show/room/logo.png', 9, 16, 130, 48.75), PLAY.main, PLAY.mainSub) +
      choice('party:mini', 170, card(0, 10, 9) + card(3, 76, 9) + card(4, 10, 44) + card(5, 76, 44), PLAY.games, PLAY.gamesSub) + back() + roster();
    if (P.on) {
      const n = P.list.length;
      return head((P.link === 'open' ? '' : '중계소를 찾는 중 · ') + n + '명 들어옴' + (P.locked ? ' · 문 잠김' : '')) + button(saved ? 'page:party-go' : 'party:go', PLAY.start, 16, 50, 144, 31, 11.5) + button('party:mini', PLAY.mini, 16, 84, 144, 31, 11.5) + button('party:copy', P.copied ? T.copied : T.copy, 16, 121, 144, 26, 9.4, P.copied ? { c: MINT } : {}) +
        button('party:lock', P.locked ? T.unlock : T.lock, 16, 150, 144, 23, 8.2) + button('page:party-renew', T.renew, 16, 175, 144, 23, 8.2) + button('party:tab', '내가 방청객으로 들어가 보기', 16, 200, 144, 23, 8) + button(P.far ? 'party:near' : 'page:party-far', P.far ? '빠른 연결 끄기' : '빠른 연결 켜기', 16, 225, 144, 23, 8.2, P.far ? { c: MINT } : {}) + button('page:party-end', '온라인 끄기', 16, 250, 144, 23, 8.2) +
        t(T.invite + (P.far ? '' : '\n' + T.farHint), 10, 278, 7.8, { w: 156, al: 'center', c: SOFT, lh: 1.45 }) + back() + roster();
    }
    const busy = P.link === 'making' || P.link === 'connecting', bad = P.link === 'fail' ? '여기서는 온라인을 켤 수 없다.\n크롬이나 엣지에서 열어 달라' : P.link === 'file' ? '파일로 연 화면에서는\n온라인을 켤 수 없다.\n사이트에서 켜 달라' : '';
    return head() + WAIT.map((o, i) => face(o, 14 + i * 49, 38, 50, [4, 0, 6][i])).join('') + t(T.intro.join('\n'), 16, 96, 8.6, { w: 144, al: 'center', lh: 1.5 }) + t(bad || T.invite, 16, 170, 8, { w: 144, al: 'center', c: bad ? RED : SOFT, lh: 1.5 }) +
      (busy ? t(T.connecting, 0, 226, 8.6, { w: 176, al: 'center', c: MINT }) : button('party:open', T.make, 16, 214, 144, 34, 11)) + back();
  }
  // 방송실 왼쪽에 붙는 명단. 휴대폰 안쪽에서 잰 자리다
  const roster = () => panelOf(-438, 78, 214, 264, 7);

  // ---------- 명단 ----------
  function panelOf(x, y, w, h, most) {
    const list = view === 'out' ? P.out.slice().reverse() : P.list, wide = w > 300, pages = Math.max(1, Math.ceil(list.length / most));
    from = Math.min(from, pages - 1);
    if (ask) { const s = asking(w, h, wide); if (s) return box(x, y, w, h, bg('panel') + s); ask = null; }
    let s = t(view === 'out' ? '내보낸 사람' : T.list, 15, 11, wide ? 12 : 10) + t(list.length + '명', w - 66, wide ? 13 : 12, 8.6, { w: 50, al: 'right', c: DIM });
    const cap = wide ? 29 : 28, top = wide ? 33 : 29;
    if (!list.length) s += t(view === 'out' ? '아무도 내보내지 않았다' : T.waiting, 18, h / 2 - 14, 9, { w: w - 36, al: 'center', c: SOFT, lh: 1.5 });
    list.slice(from * most, from * most + most).forEach((g, i) => {
      const yy = top + i * cap;
      if (view === 'out') { s += face(g.look, 9, yy - 1, 27) + t(g.name, 38, yy + 7, 9.4, { w: w - 116, cls: 'one' }) + button('pundo:' + encodeURIComponent(g.key), T.undo, w - 70, yy + 3, 56, 21, 7.8, { cur: false }); return; }
      const bw = wide ? 54 : 39, size = wide ? 7.8 : 6.7;
      s += item('pwho:' + g.no, 7, yy, w - 24 - bw * 2, cap - 2, slab(0, 0, w - 24 - bw * 2, cap - 2, 'rgba(164,218,203,.22)', 3, '', 'lit') + face(g.look, 1, -1, 28) + t(g.name, 31, 3.5, wide ? 9.6 : 8.6, { w: w - 58 - bw * 2, cls: 'one', c: g.mute ? DIM : '' }) +
        t('<b style="color:' + side(g).color + '">' + side(g).name + '</b> ' + ITEMS[g.item].name + (wide ? ' · ' + (g.on ? T.stage : T.row) + (g.direct ? ' · 바로 연결' : '') : '') + (g.mute ? ' · ' + T.muted : ''), 31, 15, wide ? 7.2 : 6.6, { w: w - 58 - bw * 2, cls: 'one', c: SOFT, raw: true })) +
        button('pmute:' + g.no, g.mute ? T.allow : T.mute, w - 13 - bw * 2, yy + 3, bw - 2, cap - 8, size, { cur: false }) + button('pkick:' + g.no, T.kick, w - 11 - bw, yy + 3, bw - 2, cap - 8, size, { cur: false, c: RED });
    });
    const y0 = h - (wide ? 30 : 27);
    const own = wide && view === 'list' ? button('pview:mine', '가진 코너', pages > 1 ? 78 : 13, y0, 64, 20, 7.6, { cur: false }) : '';
    if (P.undoing && view === 'list') s += t(fill(T.kicked, { 이름: P.undoing.name }), 15, y0 + 5, 7.4, { w: w - 92, c: MINT, cls: 'one' }) + button('pundo:' + encodeURIComponent(P.undoing.key), T.undo, w - 70, y0, 58, 20, 7.8, { cur: false });
    else s += (pages > 1 ? button('pturn', from + 1 + ' / ' + pages + ' 쪽', 13, y0, 60, 20, 7.6, { cur: false }) : '') + (P.out.length || view === 'out' ? button('pview:' + (view === 'out' ? 'list' : 'out'), view === 'out' ? T.list : '내보낸 사람 ' + P.out.length, w - 92, y0, 80, 20, 7.6, { cur: false }) : '') + own;
    return box(x, y, w, h, bg('panel') + s);
  }
  function asking(w, h, wide) {
    const g = P.list.find(o => o.no === ask.no);
    if (!g) return '';
    const mid = w / 2, big = wide ? 104 : 88, y = wide ? 26 : 16, x = mid - big / 2, o = { w: w - 28, al: 'center' };
    if (ask.kind === 'who') {
      const was = g.backs.find(b => !same(b.look, g.look)), last = g.backs[0];
      let s = was ? face(was.look, mid - big, y, big) + face(g.look, mid, y, big) : face(g.look, x, y, big, 4);
      s += t(g.name, 14, y + big + 2, 12, o) + t('<b style="color:' + side(g).color + '">' + side(g).name + '</b> ' + ITEMS[g.item].name + ' · ' + g.played + '번 무대에 섬', 14, y + big + 18, 8.2, { ...o, c: SOFT, raw: true });
      if (last) s += t(was ? T.same : '「' + ITEMS[last.item].back[0] + '」', 14, y + big + 34, 9.6, { ...o, c: MINT }) + t('망치로 ' + g.hits + '번 돌려보냄', 14, y + big + 48, 7.6, { ...o, c: DIM });
      return s + button('pmute:' + g.no, g.mute ? T.allow : T.mute, mid - 92, h - 58, 88, 22, 8.4) + button('pkick:' + g.no, T.kick, mid + 8, h - 58, 84, 22, 8.4, { c: RED }) + button('pno', '뒤로', mid - 34, h - 31, 68, 20, 8.2);
    }
    const kick = ask.kind === 'kick';
    return face(g.look, x, y, big, kick ? 31 : 38) + t(fill(kick ? T.kickAsk : T.muteAsk, { 이름: g.name }), 14, y + big + 10, wide ? 11 : 9.6, { ...o, lh: 1.45 }) + button('pyes', kick ? T.kick : T.mute, mid - 90, h - 62, 84, 28, 10, { c: kick ? RED : '' }) + button('pno', T.cancel, mid + 8, h - 62, 84, 28, 10);
  }

  // ---------- 단추 ----------
  // 돌려주는 글이 있으면 그 단추에 커서를 둔다
  function run(verb, a, act) {
    const { sfx, pick, page: turn, wipe } = act;
    switch (verb) {
      case 'party':
        if (a === 'go') { sfx('ui_pick'); pick(); return ''; }
        if (a === 'mini') { sfx('ui_pick'); wipe(() => P.mini(wipe)); return ''; }
        sfx(a === 'close' ? 'ui_back' : 'ui_pick');
        if (a === 'open') P.open(); if (a === 'copy') P.copy(); if (a === 'lock') P.lock(); if (a === 'tab') P.tab(); if (a === 'near') P.reach(false);
        if (a === 'far') { P.reach(true); turn('party'); }
        if (a === 'renew') { P.renew(); turn('party'); } if (a === 'close') { P.close(); turn('party'); }
        return a === 'open' ? 'party:copy' : '';
      case 'pwho': sfx('ui_pick'); ask = { kind: 'who', no: +a }; return 'pno';
      case 'pkick': sfx('ui_pick'); ask = { kind: 'kick', no: +a }; return 'pyes';
      case 'pmute': { const g = P.list.find(o => o.no === +a); sfx('ui_pick'); if (g?.mute) { P.mute(+a); return ''; } ask = { kind: 'mute', no: +a }; return 'pyes'; }
      case 'pyes': if (ask) { sfx(ask.kind === 'kick' ? 'ui_sting' : 'ui_pick'); P[ask.kind](ask.no); } ask = null; return '';
      case 'pno': sfx('ui_back'); ask = null; return '';
      case 'pundo': sfx('ui_pick'); P.undo(decodeURIComponent(a)); return '';
      case 'pturn': sfx('ui_move'); from++; if (from * 7 >= P.list.length && from * 9 >= P.list.length) from = 0; return 'pturn';
      case 'pview': sfx('ui_pick'); view = a; from = 0; ask = null; return '';
    }
  }
  return {
    row: rows, run,
    get start() { return P.on ? T.go : T.solo; },
    pages: saved => Object.fromEntries(['party', 'party-renew', 'party-end', 'party-far', 'party-go', 'party-start'].map(n => [n, () => page(n, saved())])),
    // 멈춤 화면 왼쪽 판. 자리를 안 주면 가진 코너 판에 얹을 단추만 준다
    list: (x, y) => (x === undefined ? button('pview:list', T.list, 236, 9, 80, 20, 7.6, { cur: false }) : panelOf(x, y, 330, 304, 8)),
    get on() { return P.on; }, get mine() { return view === 'mine'; }, get votes() { return P.votes; },
    // 묻는 중이었으면 그것부터 닫는다
    back() { if (ask) { ask = null; return true; } if (view !== 'list') { view = 'list'; return true; } return false; },
    key: () => [P.version, P.on, P.copied, view, from, ask && ask.kind + ask.no, ready()].join(),
    // 다시보기 댓글 옆 얼굴
    faces: (looks, x, y) => looks.slice(0, 3).map((o, i, all) => face(o, x - 9 + i * (all.length > 2 ? 7.5 : 13), y - 2, all.length > 1 ? 28 : 38, i % 2 ? 6 : 0)).join(''),
  };
}
window.PARTY_UI = { make };
})();
