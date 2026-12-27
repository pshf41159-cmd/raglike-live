/* 메뉴 화면 전부. 방송실(시작 화면), 망치 고르기, 알림함, 보상, 상점, 대사, 투표, 쓰러짐, 다시보기, 멈춤.
   자리는 모두 640x360 격자의 숫자이고 --u 하나가 격자 한 칸이다. 틀과 아이콘은 assets/show의 그림이다.
   규칙은 바꾸지 않는다. G의 함수를 부르고, 입력과 소리는 view.js가 넘겨준 G.host를 쓴다. */
(function () {
'use strict';
const D = window.DATA, S = D.SHOW, SAVE = window.SHOW_SAVE, E = window.ENGINE;
const SHOW = ASSET_BASE_URL + 'show/';
const IVORY = '#f4ecd8', SOFT = '#cdd4e8', DIM = '#94a0c0', MINT = '#a4dacb', RED = '#ee9383', GOLD = '#eac580';
const HAMMER_IDS = Object.keys(D.HAMMERS), BOSS_IDS = ['wilds', 'bathman', 'pilot', 'skipper', 'cameraman', 'clocker'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = k => 1 - Math.pow(1 - clamp(k, 0, 1), 3);
const fmt = n => Math.round(n).toLocaleString('ko-KR');
const pick = list => list[Math.floor(Math.random() * list.length)];
const josa = s => { const c = s.charCodeAt(s.length - 1) - 0xac00; return s + (c >= 0 && c < 11172 && c % 28 ? '이' : '가'); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- 화면을 짜는 조각 ----------
const u = n => 'calc(' + Math.round(n * 100) / 100 + '*var(--u))';
const at = (x, y, w, h) => 'left:' + u(x) + ';top:' + u(y) + ';' + (w != null ? 'width:' + u(w) + ';' : '') + (h != null ? 'height:' + u(h) + ';' : '');
const url = path => "url('" + SHOW + path + ".png')";
const pic = (path, x, y, w, h, more = '', cls = '') => '<i class="p ' + cls + '" style="' + at(x, y, w, h) + 'background-image:' + url(path) + ';' + more + '"></i>';
const spot = (cols, rows, i) => (cols > 1 ? i % cols * 100 / (cols - 1) : 0) + '% ' + (rows > 1 ? Math.floor(i / cols) * 100 / (rows - 1) : 0) + '%';
const cell = (path, cols, rows, i, x, y, w, h = w, more = '', cls = '') =>
  pic(path, x, y, w, h, 'background-size:' + cols * 100 + '% ' + rows * 100 + '%;background-position:' + spot(cols, rows, i) + ';' + more, cls);
const genreIcon = (g, x, y, w, more) => cell('ui/genre', 6, 1, S.ORDER.indexOf(g), x, y, w, w, more);
const stat = (i, x, y, w, more) => cell('ui/stat', 12, 1, i, x, y, w, w, more);
const kindIcon = (i, x, y, w, more) => cell('ui/kind', 10, 1, i, x, y, w, w, more);
const avatar = (i, x, y, w) => cell('vod/avatar', 4, 4, i, x, y, w);
const hammerIcon = (id, x, y, w, more) => cell('icon/hammer', 4, 2, HAMMER_IDS.indexOf(id), x, y, w, w, more);
const battery = n => n >= 3 ? 3 : n === 2 ? 4 : n === 1 ? 5 : 6;
// 글. al 정렬, c 색, lh 줄 높이, raw면 이미 만든 HTML
const t = (s, x, y, size, o = {}) => '<p class="t ' + (o.cls || '') + '" style="' + at(x, y, o.w, o.h) + '--s:' + size + ';' + (o.c ? 'color:' + o.c + ';' : '') +
  (o.al ? 'text-align:' + o.al + ';' : '') + (o.lh ? 'line-height:' + o.lh + ';' : '') + (o.more || '') + '">' + (o.raw ? s : esc(s)) + '</p>';
const bg = (kind, more = '') => '<i class="bg ' + kind + '" style="' + more + '"></i>';
const box = (x, y, w, h, inner = '', cls = '', more = '') => '<div class="bx ' + cls + '" style="' + at(x, y, w, h) + more + '">' + inner + '</div>';
const panel = (x, y, w, h, inner = '', kind = 'panel') => box(x, y, w, h, bg(kind) + inner);
const slab = (x, y, w, h, color, r = 0, inner = '', cls = '') => '<div class="bx ' + cls + '" style="' + at(x, y, w, h) + 'background:' + color + ';border-radius:' + u(r) + '">' + inner + '</div>';
const dim = a => '<div class="bx" style="inset:0;background:rgba(8,11,24,' + a + ')"></div>';
// 고를 수 있는 것. cur면 망치 커서가 옆에 붙는다.
const item = (act, x, y, w, h, inner, o = {}) => '<button tabindex="-1" class="i ' + (o.cls || '') + (o.cur ? ' cur' : '') + '" data-act="' + act + '"' + (o.dig ? ' data-dig="' + o.dig + '"' : '') +
  (o.spin ? ' data-spin="1"' : '') + ' style="' + at(x, y, w, h) + (o.more || '') + '">' + inner + '</button>';
const button = (act, label, x, y, w, h, size = 8.6, o = {}) => item(act, x, y, w, h, bg('btn') + '<span class="lb" style="--s:' + size + (o.c ? ';color:' + o.c : '') + '">' + (o.raw ? label : esc(label)) + '</span>', Object.assign({ cur: true }, o));
const pips = (x, y, n, color, add = 0) => { let s = ''; for (let i = 0; i < 6; i++) s += slab(x + i * 9, y, 7, 4, i < n ? color : i < n + add ? '#fff' : '#3c4868', 1); return s; };
const keycap = (k, x, y) => { const wide = k.length > 2, w = wide ? 40 : 20;
  return [pic('ui/key', x, y, w, 20, 'background-size:' + u(60) + ' ' + u(20) + ';background-position:' + u(wide ? -20 : 0) + ' 0;') + t(k, x, y + 3, wide ? 7.4 : 8.4, { w, al: 'center' }), w]; };

const CSS = `
#ui{--u:calc(100cqw/640);position:absolute;inset:0;pointer-events:none;font:700 calc(9*var(--u))/1.4 "Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif;color:${IVORY};user-select:none;-webkit-user-select:none}
#frame{overflow:hidden}
#ui *,#frame>.sting{box-sizing:border-box}
#ui .scr{position:absolute;inset:0;overflow:hidden;pointer-events:auto}
#ui .body{position:absolute;inset:0}
#ui .p,#ui .bx{position:absolute;display:block;background-repeat:no-repeat;background-size:100% 100%}
#ui .p{pointer-events:none}
#ui .t{position:absolute;margin:0;white-space:pre-line;word-break:keep-all;overflow-wrap:anywhere;font-size:calc(var(--s)*var(--u));text-shadow:0 calc(.6*var(--u)) 0 #0a0d1acc;pointer-events:none}
#ui .one{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#ui .paper{color:#2a2438;text-shadow:none}
#ui .bg{position:absolute;inset:0;border:0 solid transparent;pointer-events:none}
#ui .panel{border-width:calc(15*var(--u));border-image:${url('ui/panel_0')} 48 fill}
#ui .sheet{border-width:calc(15*var(--u));border-image:${url('ui/panel_1')} 48 fill}
#ui .note{border-width:calc(11*var(--u));border-image:${url('ui/note_0')} 36 fill}
#ui .n2{border-image-source:${url('ui/note_2')}} #ui .n3{border-image-source:${url('ui/note_3')}} #ui .n4{border-image-source:${url('ui/note_4')}}
#ui .btn{border-width:calc(9*var(--u));border-image:${url('ui/btn_0')} 28 fill}
#ui .say{border-width:calc(14*var(--u));border-image:${url('ui/bubble_0')} 28 fill}
#ui .i{position:absolute;margin:0;padding:0;border:0;border-radius:0;background:none;box-shadow:none;color:inherit;font:inherit;text-align:left;cursor:pointer;touch-action:manipulation}
#ui .i:focus{outline:none}
#ui .lb{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:calc(var(--s)*var(--u));text-shadow:0 calc(.6*var(--u)) 0 #0a0d1acc;white-space:pre}
#ui .on>.note{border-image-source:${url('ui/note_1')}} #ui .on>.btn{border-image-source:${url('ui/btn_1')}} #ui .hit>.btn{border-image-source:${url('ui/btn_2')}}
#ui .off2{opacity:.45}
#ui .card{transition:transform .13s ease-out} #ui .card.on{transform:translateY(calc(-5*var(--u)))} #ui .card.hit{transform:translateY(calc(1*var(--u)))}
#ui .ring{opacity:0} #ui .on>.ring{opacity:1}
#ui .lit{opacity:0;transition:opacity .1s} #ui .on>.lit{opacity:1}
#ui .ham{position:absolute;width:calc(32.5*var(--u));height:calc(26*var(--u));background:${url('ui/pick')} 0 0/200% 100%;pointer-events:none;transition:left .09s,top .09s;z-index:5}
#ui.strike .ham{background-position:100% 0}
#ui .home .dark{opacity:0;transition:opacity .7s}
#ui .home.unlit .dark{opacity:1}
#ui .home .logo{transition:left .75s cubic-bezier(.3,.9,.3,1),top .75s cubic-bezier(.3,.9,.3,1),width .75s cubic-bezier(.3,.9,.3,1),height .75s cubic-bezier(.3,.9,.3,1)}
#ui .home.unlit .logo{left:calc(302*var(--u))!important;top:calc(92*var(--u))!important;width:calc(308*var(--u))!important;height:calc(115.5*var(--u))!important}
#ui .home .phone{transition:transform .62s cubic-bezier(.2,.9,.25,1) .16s} #ui .home.unlit .phone{transform:translateX(calc(210*var(--u)))}
#ui .home .press{opacity:0;transition:opacity .2s} #ui .home.unlit .press{opacity:1}
#ui .home.unlit .ham{opacity:0}
#ui .home.sit .it-chair{opacity:0}
#ui .fresh .rise{animation:ui-rise .3s cubic-bezier(.2,.85,.3,1) backwards;animation-delay:calc(var(--i,0)*55ms)}
#ui .fresh .slide{animation:ui-slide .3s cubic-bezier(.2,.85,.3,1) backwards}
#ui .fresh .drop{animation:ui-drop .36s cubic-bezier(.2,.85,.3,1) backwards;animation-delay:calc(var(--i,0)*70ms)}
#ui .late{animation:ui-late .25s backwards .75s}
#ui .slam{animation:ui-slam .16s cubic-bezier(.5,0,.9,.4) backwards}
@keyframes ui-rise{from{opacity:0;transform:translateY(calc(16*var(--u)))}}
@keyframes ui-slide{from{opacity:0;transform:translateX(calc(-22*var(--u)))}}
@keyframes ui-drop{from{opacity:0;transform:translateY(calc(-26*var(--u)))}}
@keyframes ui-late{from{opacity:0}}
@keyframes ui-slam{from{opacity:0;transform:scale(1.7)}}
#frame>.sting{position:absolute;z-index:6;top:0;height:100%;width:132.8125%;left:0;background:${url('ui/sting')} 0 0/100% 100%;animation:ui-sting .66s linear both}
@keyframes ui-sting{0%{transform:translateX(-100%)}44%{transform:translateX(-12.4%)}56%{transform:translateX(-12.4%)}100%{transform:translateX(75.3%)}}
@media(prefers-reduced-motion:reduce){#ui *{animation:none!important;transition:none!important}}
`;

let G = null, host = null, root = null, ui = null, tale = null, net = null;      // tale: 이야기 화면(story/ui.js), net: 온라인 시작과 방청객 명단(party/ui.js)
let name = '', key = '', sel = 0, items = [], firing = false, busy = false;
let lit = false, page = 'menu', inputAt = 0;      // 방송실 불, 휴대폰(또는 멈춤 화면) 안의 쪽
let fallAt = 0, vod = null;                       // 다시보기: 넘어가기까지, 지금 보여 주는 단계
let left = null;                                  // 직전에 보인 남은 알림 수
const lab = !!document.getElementById('tr');      // 테스트창
const LAST = () => D.LAST_CHAPTER ?? D.CHAPTERS.length - 1;   // 이야기가 끝나는 장
const storyIcon = (i, x, y, w, more = '') => '<i class="p" style="' + at(x, y, w, w) + "background-image:url('" + ASSET_BASE_URL + "story/icon.webp');background-size:1000% 100%;background-position:" + spot(10, 1, i) + ';' + more + '"></i>';
// 옆방(neighbor): 뜯긴 벽지, 방석, 빌린 표시. 그림은 neighbor/view.js가 안다
const NB = D.NEXT.TEXT, nb = (i, x, y, w, more = '', cls = '') => '<i class="p ' + cls + '" style="' + at(x, y, w, w) + window.NEXT_VIEW.ui.style(i) + more + '"></i>';
const sfx = (n, v) => host.sfx(n, v);

// ---------- 화면 넘기기: 방송 전환 그림이 훑고 지나가는 사이에 바꾼다 ----------
function wipe(run) {
  if (busy) return;
  if (host.reduced()) { run(); return; }
  busy = true; sfx('ui_sting');
  const el = document.createElement('div');
  el.className = 'sting'; ui.parentNode.appendChild(el);
  setTimeout(run, 320);
  setTimeout(() => { el.remove(); busy = false; }, 660);
}

// ---------- 카드에 적을 것 ----------
function look(r) {
  const p = G.player;
  if (r.type === 'relic') {
    const o = D.RELICS[r.id], lent = G.next?.loaned(r.id);
    return { frame: 0, icon: (x, y, w) => (o.genre ? cell('icon/' + o.genre, 3, 3, o.cell, x, y, w) : cell('icon/gift', 4, 1, 3, x, y, w)) + (lent ? nb(24, x + w * .3, y - w * .06, w * .8) : ''), name: o.name, desc: o.desc, genre: o.genre, add: lent ? 0 : 1, lent };
  }
  if (r.type === 'evolution') {
    const [title, desc] = D.EVOLUTIONS[r.id], link = D.SYNERGIES.find(([a, b]) => a === r.id && p.evolutions.includes(b) || b === r.id && p.evolutions.includes(a));
    return { frame: 1, icon: (x, y, w) => cell('icon/gold', 4, 2, r.id, x, y, w), name: title, desc, note: link ? link[2] : '', genre: S.GOLD[r.id], add: S.GOLD_WORTH, gold: true };
  }
  if (r.type === 'hammer') {
    const h = D.HAMMERS[r.id];
    return { frame: 2, icon: (x, y, w) => hammerIcon(r.id, x - w * .18, y - w * .1, w * 1.36), name: h.name, desc: h.tag, note: 'X ' + h.skill.name + ' · C ' + h.skill2.name, foot: p.hammers.length < 2 ? '두 번째 망치로 든다' : D.HAMMERS[p.hammers[1]].name + ' 대신 든다' };
  }
  if (r.type === 'curse') {
    const [title, bad, good] = (r.encore ? D.ENCORE : D.CURSES)[r.id];
    return { frame: 2, icon: (x, y, w) => cell('icon/curse', 3, 3, r.encore ? 6 + r.id : r.id, x, y, w), name: title, bad, good };
  }
  if (r.type === 'heal') return { frame: 0, icon: (x, y, w) => cell('icon/gift', 4, 1, 0, x, y, w), name: '라면', desc: '생명 45 회복' };
  return { frame: 0, icon: (x, y, w) => cell('icon/gift', 4, 1, 1, x, y, w), name: '장비 점검', desc: '최대 생명 +15. 생명도 15 찬다' };
}
// 이 장르를 더 모으면 무엇이 켜지는지
function nextSet(g, add = 0) {
  const n = G.show.counts()[g], after = n + add, step = S.STEPS.find(k => k > n);
  if (step == null) return { head: S.GENRES[g].name + ' 끝까지 모음', line: S.GENRES[g].sets[2], tail: '' };
  return { head: S.GENRES[g].name + ' ' + step + '개', line: S.GENRES[g].sets[S.STEPS.indexOf(step)], tail: after >= step ? '이걸로 켜진다' : step - after + '개 더', on: after >= step };
}
const countWord = n => ['영', '한', '두', '세', '네', '다섯', '여섯'][n] || n;

// ---------- 지금 방송: 제목, 장르 묶음, 가진 코너 ----------
function ownIcons(x, y, w, cols, size) {
  const p = G.player, list = [...p.evolutions.map(id => ({ type: 'evolution', id })), ...p.relics.map(id => ({ type: 'relic', id }))];
  return list.map((r, i) => look(r).icon(x + i % cols * w, y + Math.floor(i / cols) * w, size)).join('');
}
function build(x, y, w, h) {
  const n = G.show.counts(), top = G.show.ranked().slice(0, 4);
  let s = t('오늘 방송', 14, 13, 7.2, { c: DIM }) + t(G.run?.title || '', 14, 23, 8.4, { w: w - 26, lh: 1.32 });
  top.forEach((g, i) => {
    const yy = 53 + i * 24, step = S.STEPS.find(k => k > n[g]);
    s += genreIcon(g, 12, yy, 20) + t(S.GENRES[g].name, 35, yy, 8.2, { c: S.GENRES[g].color }) + pips(35, yy + 13, n[g], S.GENRES[g].color) + t(step ? n[g] + '/' + step : '끝', w - 46, yy + 5, 7.2, { w: 32, al: 'right', c: SOFT });
  });
  if (!top.length) s += t('아직 정한 코너가 없다', 14, 56, 7.6, { c: DIM, w: w - 28 });
  const many = G.player.relics.length + G.player.evolutions.length, from = 60 + Math.max(1, top.length) * 24;
  if (many) s += ownIcons(13, from, many > 20 ? 17 : 24, many > 20 ? 7 : 5, many > 20 ? 15.5 : 22);
  return box(x, y, w, h, bg('panel') + s, 'slide');
}
const CHAT_COLOR = ['#9fd8ff', '#ffb3cc', '#c4e6ad', '#d9c8ff'];
function chatter(lines, x, y, w) {
  const names = S.VOD.names.slice().sort(() => Math.random() - .5);
  return lines.map((line, i) => t(names[i], x, y + i * 24, 6.6, { c: CHAT_COLOR[i % 4] }) + t(line, x, y + 8.5 + i * 24, 7.6, { w, cls: 'one' })).join('');
}
function status(x, y, w, h, lines) {
  const p = G.player, r = G.run, bonus = G.viewerBonus();
  return box(x, y, w, h, bg('panel') +
    stat(0, 11, 13, 17) + t(Math.ceil(p.hp) + ' / ' + p.max, 32, 15.5, 8.8) +
    stat(battery(r?.battery ?? 3), 11, 33, 17) + t('배터리 ' + (r?.battery ?? 3) + '칸', 32, 35.5, 8.2) +
    stat(1, 11, 53, 17) + t('시청자 ' + fmt(G.viewers), 32, 55.5, 8.2) + (bonus > 1 ? t('피해 ' + bonus + '배', w - 52, 56, 7, { w: 40, al: 'right', c: '#ffb3cc' }) : '') +
    p.hammers.map((id, i) => hammerIcon(id, 11 + i * 34, 74, 32)).join('') +
    t('채팅', 14, 116, 7, { c: DIM }) + chatter(lines, 14, 128, w - 26), 'slide');
}
// 큰 휴대폰의 윗부분
const bigPhone = inner => {
  const q = 336 / 680;
  return '<div class="bx drop" style="' + at(160, 6, 336, 354) + 'overflow:hidden">' +
    pic('ui/phone_wall', 30 * q, 34 * q, 620 * q, 340, 'background-size:' + u(620 * q) + ' ' + u(1292 * q) + ';background-position:0 ' + u(-300 * q) + ';border-radius:' + u(34) + ' ' + u(34) + ' 0 0;') +
    slab(30 * q, 34 * q, 620 * q, 340, 'rgba(8,11,30,.46)', 0, '', '') + pic('ui/phone', 0, 0, 336, 672) + inner + '</div>';
};

// ---------- 다시보기 썸네일 ----------
const load = (path, ext = '.png') => { const i = E.loadImage(ASSET_BASE_URL + path + ext); return i.decode ? i.decode().then(() => i, () => null) : Promise.resolve(i); };
function thumbnail(canvas, v) {
  const art = D.CHAPTERS[v.chapter || 0]?.art || 'gate', boss = BOSS_IDS.indexOf(v.foe), seat = v.end === 'crown' || v.foe === 'last';   // 마지막 공연은 뒤에 앉은 큰 얼굴이 그대로 나온다
  return Promise.all([seat ? load('last/bg1', '.webp') : load('ch/' + art + '/bg'), load('show/vod/rag'), seat ? load('last/face', '.webp') : load(boss >= 0 ? 'show/vod/bosses' : 'show/vod/churang'), load('show/vod/deco'), load('show/vod/churang'), v.next != null ? load('next/vod', '.webp') : null]).then(([back, rag, foe, deco, plain, sofa]) => {
    const c = canvas.getContext('2d'), k = canvas.width / 1280;
    c.setTransform(k, 0, 0, k, 0, 0); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    if (back) c.drawImage(back, -80, -90, 1500, 1500 * back.height / back.width);
    // 아래쪽 어두운 띠. 글자가 읽히게 비스듬히 깐다
    c.fillStyle = 'rgba(18,24,58,.86)'; c.beginPath(); c.moveTo(0, 720); c.lineTo(0, 440); c.lineTo(1280, 252); c.lineTo(1280, 720); c.fill();
    const place = [[600, 60, 260], [930, -10, 320]];
    if (deco) (v.deco || []).forEach((d, i) => c.drawImage(deco, d % 4 * 320, Math.floor(d / 4) * 320, 320, 320, ...place[i % 2], place[i % 2][2]));
    const who = foe || plain, n = foe && boss >= 0 ? boss : v.chu;
    if (sofa) { const under = v.next === 2; c.drawImage(sofa, v.next % 2 * 640, Math.floor(v.next / 2) * 480, 640, 480, ...(under ? [230, 6, 820, 615] : [548, 22, 720, 540])); }      // 옆집이 온 방송. 깔린 날에는 라그가 소파 밑에 있다
    else if (seat && foe) { const f = v.kind === 'win' ? 19 : 7; c.drawImage(foe, f % 5 * 760, Math.floor(f / 5) * 480, 760, 480, 470, -14, 838, 529); }
    else if (who) c.drawImage(who, n % 3 * 480, Math.floor(n / 3) * 480, 480, 480, 704, 30, 590, 590);
    if (rag && !(sofa && v.next === 2)) c.drawImage(rag, v.rag % 3 * 480, Math.floor(v.rag / 3) * 480, 480, 480, -70, 14, 748, 748);
    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
    String(v.thumb).split('\n').forEach((line, i) => {
      let size = 132;
      do { c.font = '900 ' + size + 'px "Malgun Gothic","Apple SD Gothic Neo",sans-serif'; size -= 6; } while (c.measureText(line).width > 720 && size > 60);
      c.lineWidth = 30; c.strokeStyle = '#141833'; c.strokeText(line, 890, 520 + i * 146);
      c.fillStyle = i ? '#ffd34e' : '#fff'; c.fillText(line, 890, 520 + i * 146);
    });
    c.setTransform(1, 0, 0, 1, 0, 0);
  });
}

// ---------- 휴대폰 안의 쪽: 방송실 화면과 멈춤 화면이 함께 쓴다 ----------
const OPTS = [['bgm', '음악'], ['sfx', '효과음'], ['shake', '화면 흔들림'], ['slow', '느린 순간']];
function optRows(x, y, w) {
  const o = SAVE.data.opts;
  let s = OPTS.map(([id, label], i) => {
    const v = o[id];
    const value = id === 'bgm' || id === 'sfx' ? [0, 1, 2, 3, 4].map(j => slab(w - 66 + j * 11, 9.5, 9, 8, j < Math.round(v * 5) ? MINT : '#343e5e', 1.5)).join('')
      : t(id === 'shake' ? ['끔', '약하게', '보통'][Math.round(v * 2)] : v ? '켜짐' : '꺼짐', w - 80, 7.5, 8, { w: 68, al: 'right', c: MINT });
    return item('opt:' + id, x, y + i * 31, w, 27, bg('btn') + t(label, 11, 7, 8.8) + value, { cur: true, spin: true });
  }).join('');
  return s;
}
function spin(id, dir) {
  const o = SAVE.data.opts;
  if (id === 'bgm' || id === 'sfx') o[id] = Math.round(clamp(o[id] + dir * .2, 0, 1) * 5) / 5;
  else if (id === 'shake') o.shake = clamp(o.shake + dir * .5, 0, 1);
  else o.slow = !o.slow;
  SAVE.store(); sfx('ui_move');
}
const KEYS = [[['←', '→'], '이동'], [['Space'], '점프. 두 번 뛴다'], [['Z'], '망치. 꾹 누르면 모은다'], [['X', 'C'], '기술'], [['Ctrl'], '대시. 맞기 직전이 좋다'],
  [['↓', 'Z'], '공중에서 내려찍기'], [['V'], '망치 바꾸기'], [['Esc'], '멈춤'], [['M'], '소리 끄기']];
const keyRows = (x, y, gap) => KEYS.map(([caps, what], i) => {
  let xx = x, s = '';
  for (const k of caps) { const [html, w] = keycap(k, xx, y + i * gap); s += html; xx += w + 2; }
  return s + t(what, x + 46, y + 4 + i * gap, 7.6, { c: SOFT });
}).join('');

// 방송실에 놓이는 물건의 자리(1280x720 픽셀). 뒤에 있는 것부터.
const ROOM = { foam: [232, 108, 136, 136], rack: [716, 150, 130, 114], silver: [436, 163, 71, 90], gold: [514, 163, 71, 90], doll: [600, 148, 82, 105], monitor2: [406, 337, 128, 103],
  mug: [154, 403, 40, 36], sauce: [242, 390, 22, 49], battery: [486, 398, 55, 39], drawer: [716, 466, 146, 144], adboard: [14, 470, 132, 134], chair: [222, 424, 153, 195] };
const phoneShell = inner => { const q = 176 / 680;
  return '<div class="bx phone" style="' + at(452, 4, 176, 352) + '">' + pic('ui/phone_wall', 30 * q, 34 * q, 620 * q, 1292 * q, 'border-radius:' + u(17) + ';') + '<div class="body">' + inner + '</div>' + pic('ui/phone', 0, 0, 176, 352) + '</div>'; };
const shade = () => { const q = 176 / 680; return slab(30 * q, 34 * q, 620 * q, 1292 * q, 'rgba(9,13,34,.76)', 17); };

function phoneMenu() {
  const now = new Date(), d = SAVE.data, saved = host.saved(), next = SAVE.next(), rows = [];
  if (saved) rows.push(['resume', '이어하기', (D.CHAPTERS[saved.chapter].hidden ? D.CHAPTERS[saved.chapter].name : (saved.chapter + 1) + '장') + ' · ' + (saved.boss ? '보스 앞' : saved.mail ? '남은 알림 ' + saved.mail.left + '건' : D.CHAPTERS[saved.chapter].name), saved.run ? stat(battery(saved.run.battery), 128, 3, 16) : '', kindIcon(7, 7, 6.5, 22)]);
  if (net?.on) rows.push(['page:party-start', window.MINI.DATA.TEXT.begin, window.MINI.DATA.TEXT.either, '', kindIcon(0, 7, 6.5, 22)]);      // 온라인에서는 무엇을 할지부터 고른다
  else rows.push(['new', net ? net.start : '방송 켜기', d.runs ? pick(['오늘은 진짜 켠다', '어제보다 한 건 더', '알림이 또 쌓였다']) : '석 달 밀린 알림 47건', '', kindIcon(0, 7, 6.5, 22)]);
  if (net) rows.push(net.row());
  rows.push(['page:room', '방송실', '구독자 ' + fmt(d.subs) + '명', next.item ? t(fmt(next.to) + '명', 100, 6.5, 6.2, { w: 42, al: 'right', c: DIM }) : '', stat(9, 7, 6.5, 22)]);
  if (tale) rows.push(...tale.rows());
  if (d.vods.length) rows.push(['page:vods', '지난 방송', d.vods[0].title, '', kindIcon(4, 7, 6.5, 22, 'filter:none;')]);
  rows.push(['page:opts', '설정', '소리, 화면, 조작', '', stat(2, 7, 6.5, 22)]);
  const n = rows.length, [y0, gap, high] = n > 8 ? [62, 30.2, 29] : n > 7 ? [65, 33.4, 32] : [68, n > 6 ? 37 : 38, 35];
  return t(now.getHours() + ':' + String(now.getMinutes()).padStart(2, '0'), 0, 15, 29, { w: 176, al: 'center', lh: 1.15 }) +
    t((now.getMonth() + 1) + '월 ' + now.getDate() + '일 ' + '일월화수목금토'[now.getDay()] + '요일', 0, 49, 7.4, { w: 176, al: 'center', c: '#c6cfe6' }) +
    rows.map(([act, label, sub, side, icon], i) => item(act, 12, y0 + i * gap, 152, high, bg('note') + icon + t(label, 33, 5.2, 9) + t(sub, 33, 17.4, 6.7, { w: 108, c: '#b9c4dc', cls: 'one' }) + side, { cur: true, dig: i + 1 })).join('');
}
function phoneRoom() {
  const d = SAVE.data, next = SAVE.next();
  return shade() + t('방송실', 0, 19, 10.5, { w: 176, al: 'center' }) + t('구독자 ' + fmt(d.subs) + '명', 0, 36, 8.6, { w: 176, al: 'center' }) +
    slab(24, 51, 128, 5, '#0a0f22', 2.5) + slab(24.5, 51.5, 127 * next.k, 4, '#5fcf9d', 2) +
    S.UNLOCKS.map((o, i) => {
      const own = SAVE.has(o.id), [, , w, h] = ROOM[o.id], f = 23 / Math.max(w, h);
      return item('look:' + o.id, 17 + i % 4 * 36, 62 + Math.floor(i / 4) * 36, 34, 34, cell('ui/hud_slot', 3, 1, own ? 1 : 2, 0, 0, 34) + cell('ui/hud_slot', 3, 1, 0, 0, 0, 34, 34, '', 'ring') +
        pic('room/' + o.id, 17 - w * f / 2, 17 - h * f / 2, w * f, h * f, own ? '' : 'opacity:.2;') + (own ? '' : stat(10, 10, 10, 14)));
    }).join('') +
    panel(14, 174, 148, 82, '<div class="detail"></div>') + button('page:menu', '뒤로 X', 38, 306, 100, 22);
}
const phoneVods = () => shade() + t('지난 방송', 0, 19, 10.5, { w: 176, al: 'center' }) +
  SAVE.data.vods.slice(0, 5).map((v, i) => box(12, 40 + i * 51, 152, 48, slab(0, 0, 152, 48, 'rgba(22,31,60,.85)', 3) + '<canvas class="p" data-vod="' + i + '" width="320" height="180" style="' + at(4, 4, 71, 40) + '"></canvas>' +
    t(v.title, 79, 4, 7, { w: 69, lh: 1.3, h: 27.5, more: 'overflow:hidden;' }) + t('조회수 ' + fmt(v.views) + '회', 79, 34, 6.2, { c: DIM }))).join('') + button('page:menu', '뒤로 X', 38, 306, 100, 22);
const phoneSure = () => shade() + t('하던 방송이 있다', 0, 96, 11, { w: 176, al: 'center' }) + t('새로 켜면 그 방송은\n다시보기 없이 사라진다', 0, 116, 8, { w: 176, al: 'center', c: SOFT }) +
  button('page:menu', '하던 거 하기', 26, 152, 124, 28) + button('pick', '새로 켜기', 26, 186, 124, 28);

const SCREENS = {
  // ----- 방송실 -----
  home: {
    key: () => [page, JSON.stringify(SAVE.data.opts), SAVE.data.subs, !!host.saved(), new Date().getMinutes(), net?.key()].join(),
    cls: () => 'home' + (lit ? '' : ' unlit'),
    base: () => pic('room/room', 0, 0, 640, 360) + (SAVE.data.next.patch || SAVE.data.next.house ? nb(20, 372, 146, 74, '', 'patch') : '') +
      Object.entries(ROOM).filter(([id]) => SAVE.has(id)).map(([id, [x, y, w, h]]) => pic('room/' + id, x / 2, y / 2, w / 2, h / 2, '', 'it-' + id)).join('') + tale.keeps() +
      (SAVE.data.vods[0] ? '<canvas class="p" data-vod="0" width="320" height="180" style="' + at(137, 168.3, 52.5, 31.2) + '"></canvas>' : '') +
      cell('room/rag', 3, 2, 0, 238, 140, 168, 184, '', 'rag') + tale.seat() + pic('room/dark', 0, 0, 640, 360, '', 'dark') + pic('room/logo', 228, 3, 186, 69.75, '', 'logo') +
      t('아무 키나 눌러 방송실 불 켜기', 302, 226, 10, { w: 308, al: 'center', cls: 'press' }) + phoneShell(''),
    body: () => ({ menu: phoneMenu, room: phoneRoom, vods: phoneVods, sure: phoneSure, ends: () => tale.ends(), mini: () => tale.minis(), ...net?.pages(() => !!host.saved()),
      opts: () => shade() + t('설정', 0, 19, 10.5, { w: 176, al: 'center' }) + optRows(16, 44, 144) + button('page:keys', '조작 보기', 16, 168, 144, 27) + button('page:menu', '뒤로 X', 38, 306, 100, 22),
      keys: () => shade() + t('조작', 0, 19, 10.5, { w: 176, al: 'center' }) + keyRows(16, 40, 27.5) + button('page:opts', '뒤로 X', 38, 306, 100, 22) })[page](),
    def: () => Math.max(0, items.findIndex(el => el.dataset.act === 'party:copy')),
    back: () => { if (page.startsWith('party') && net.back()) { sfx('ui_back'); return; } if (page !== 'menu') go(page === 'keys' ? 'opts' : page.startsWith('party-') && page !== 'party-start' ? 'party' : 'menu', 'ui_back'); },
    pick(el) {
      const id = el.dataset.act.split(':');
      if (id[0] === 'end') tale.about(root.querySelector('.detail'), id[1]);
      if (id[0] === 'game') tale.aboutGame(root.querySelector('.detail'), id[1]);
      if (id[0] !== 'look') return;
      const o = S.UNLOCKS.find(q => q.id === id[1]), own = SAVE.has(o.id);
      root.querySelector('.detail').innerHTML = t(own ? o.name : '???', 14, 11, 10) + t(own ? o.desc : '아직 방에 없다', 14, 26, 7.8, { w: 122, c: SOFT }) + t('구독자 ' + fmt(o.need) + '명' + (own ? '에 열림' : '이 되면 온다'), 14, 59, 6.8, { c: own ? MINT : DIM });
    },
    // 라그는 고른 메뉴에 맞춰 자세를 바꾸고, 한참 내버려 두면 잔다
    tick(now) {
      const act = items[sel]?.dataset.act || '', chair = SAVE.has('chair');
      let n = !lit ? 5 : now - inputAt > 40000 ? 5 : page === 'vods' || page === 'ends' || act === 'page:vods' || act === 'page:ends' ? 2 : page === 'room' || act === 'page:room' ? (chair ? 4 : 0) : act === 'new' || act === 'pick' ? 3 : 0;
      if (n === 0 && now % 3700 < 130) n = 1;
      tale.sit(root, now);
      const patch = SAVE.data.next.house && root.querySelector('.patch'), q = now % 7400, peep = q > 1900 ? 20 : q < 130 ? 21 : q < 1750 ? 22 : 23;
      if (patch && patch.dataset.n !== String(peep)) { patch.dataset.n = peep; patch.style.backgroundPosition = window.NEXT_VIEW.ui.spotOf(peep); }
      const el = root.querySelector('.rag');
      if (el && el.dataset.n !== String(n)) { el.dataset.n = n; el.style.backgroundPosition = spot(3, 2, n); root.classList.toggle('sit', n === 4); }
    },
  },
  // ----- 망치 고르기 -----
  pick: {
    key: () => [G.offer.join(), G.show.startAt, G.hard].join(),
    body() {
      const wide = G.offer.length > 3, far = G.show.startAt > LAST() ? 0 : Math.min(SAVE.data.far, LAST()), sauce = SAVE.has('sauce');
      let s = '<i class="p" style="inset:0;background-image:url(\'' + ASSET_BASE_URL + 'ch/gate/bg.png\');background-size:105% auto;background-position:50% 30%"></i>' + dim(.5) + t('어떤 망치로 답장할까', 0, 13, 14, { w: 640, al: 'center' });
      if (G.show.startAt > LAST()) s += t('코너 ' + ((SAVE.has('mug') ? 1 : 0) + G.show.startAt * 2) + '개를 고르고 나면 막이 오른다', 0, 32, 8, { w: 640, al: 'center', c: MINT });
      if (wide) s += G.offer.map((id, i) => item('start:' + id, 60 + i % 4 * 78, 46 + Math.floor(i / 4) * 78, 72, 72, cell('ui/hud_slot', 3, 1, 1, 0, 0, 72) + cell('ui/hud_slot', 3, 1, 0, 0, 0, 72, 72, '', 'ring') + hammerIcon(id, 8, 8, 56), { cur: true, dig: i + 1, cls: 'rise', more: '--i:' + i % 4 })).join('') +
        box(384, 40, 166, 220, '<div class="detail"></div>');
      else s += G.offer.map((id, i) => { const h = D.HAMMERS[id];
        return item('start:' + id, 81 + i * 164, 46, 150, 198.75, cell('ui/cue', 4, 1, 2, 0, 0, 150, 198.75) + cell('ui/cue', 4, 1, 3, 0, 0, 150, 198.75, '', 'ring') + hammerCard(h, id, 150), { cls: 'card rise', dig: i + 1, more: '--i:' + i }); }).join('');
      if (far > 0 || sauce) {
        const n = G.show.startAt, drafts = (SAVE.has('mug') ? 1 : 0) + n * 2;
        let q = '';
        if (far > 0) q += item('from', 12, 7, sauce ? 262 : 482, 40, t('시작하는 곳', 10, 1, 7.2, { c: DIM }) + t('◀   ' + (n + 1) + '장 ' + D.CHAPTERS[n].name + '   ▶', 10, 11, 10.4) + t(drafts ? '코너 ' + countWord(drafts) + ' 개를 고르고 시작한다' : '처음부터 하나씩 모은다', 10, 26, 7, { c: '#b9c4dc' }) , { cur: true, spin: true });
        if (sauce) q += item('hard', far > 0 ? 286 : 12, 7, 200, 40, pic('job/skull', 8, 5, 28, 28, G.hard ? '' : 'filter:grayscale(1) brightness(.7);') + t('매운맛 방송', 44, 6, 10) + t(G.hard ? '켜짐. 구독자 1.5배' : '꺼짐. 켜면 구독자 1.5배', 44, 21, 7.2, { c: G.hard ? RED : '#b9c4dc' }), { cur: true });
        s += panel(67, 272, 506, 54, q);
      } else { const next = SAVE.next().item; if (next) s += t('구독자 ' + fmt(next.need) + '명이 되면 방송실에 ' + josa(next.name) + ' 온다', 0, 286, 8, { w: 640, al: 'center', c: '#b9c4dc' }); }
      return s;
    },
    pick(el) {
      const [verb, id] = el.dataset.act.split(':'), d = root.querySelector('.detail');
      if (d && verb === 'start') d.innerHTML = cell('ui/cue', 4, 1, 2, 0, 0, 166, 220) + hammerCard(D.HAMMERS[id], id, 166);
    },
    back: () => { G.state = 'title'; page = 'menu'; sfx('ui_back'); },
  },
  // ----- 대사 -----
  talk: {
    key: () => G.talk ? G.talk.at + G.talk.lines[G.talk.at][1] : '',
    body() {
      const [who, line] = G.talk.lines[G.talk.at], rag = who === '라그', boss = BOSS_IDS.indexOf({ 와일즈: 'wilds' }[who] || '');
      const art = rag ? cell('vod/rag', 3, 2, G.talk.at ? 3 : 5, -6, 176, 190, 190, '', G.talk.at ? '' : 'rise') : boss >= 0 ? cell('vod/bosses', 3, 2, boss, -2, 172, 190) : cell('vod/churang', 3, 2, G.talk.at % 2 ? 0 : 5, -2, 178, 186);
      return dim(.18) + art + panel(150, 268, 478, 82, t(line, 28, 20, 11.5, { w: 424, lh: 1.45 }) + t('Z 다음    Tab 건너뛰기', 24, 62, 7, { w: 432, al: 'right', c: DIM })) +
        box(168, 257, 104, 21, bg('btn') + '<span class="lb" style="--s:9.2;color:' + (rag ? MINT : '#ffb3cc') + '">' + esc(who) + '</span>') + '<button tabindex="-1" class="i" data-act="next" style="inset:0"></button>';
    },
    keys: { Tab: () => G.advanceTalk(true) },
  },
  // ----- 부재중 알림함 -----
  inbox: {
    key: () => [G.mail.opened, G.mail.rests, G.mail.left].join(),
    body() {
      const m = G.mail, q = 336 / 680;
      const cards = m.offer.map((c, i) => {
        const k = S.KINDS[c.kind], g = c.genre, first = c.waves?.[0]?.[0]?.[0];
        const face = c.face != null ? c.face : c.kind === 'msg' ? S.FACES[first] ?? 0 : c.kind === 'revenge' ? S.FACES[c.who] ?? 0 : k.face;
        const frame = c.rest ? 'n4' : c.kind === 'revenge' || c.mod ? 'n3' : c.gift === 'gold' ? 'n2' : '';
        const goal = c.goal || c.rest ? c.goal || '싸움 없음. 생명 ' + (c.heal || 45) + ' 회복' : c.kind === 'msg' ? crowd(c) : k.goal || '싸움 없음';
        const play = c.kind === 'tale', torn = c.next, dx = torn ? 48 : 0;
        const gift = play ? ['별만큼', GOLD, tale.starIcon(true, 264, 8, 26)] : c.rest ? ['회복', '#9dd5bf', cell('icon/gift', 4, 1, 0, 264, 8, 26)] : c.gift === 'corner' ? [S.GENRES[g].name + ' 코너', S.GENRES[g].color, genreIcon(g, 264 - dx, 9, 24)] :
          c.gift === 'gold' ? ['대표 코너', GOLD, stat(9, 264 - dx, 9, 24)] : c.gift === 'hammer' ? ['새 망치', '#c9d6e6', hammerIcon('blade', 263 - dx, 7, 28)] : c.gift === 'shop' ? ['상점', '#ffb3cc', stat(1, 264, 9, 24)] : ['최대 생명', RED, cell('icon/gift', 4, 1, 1, 264 - dx, 8, 26)];
        return item('mail:' + i, 18, 76 + i * 66, 300, 62, bg('note ' + frame) + (play ? tale.gameIcon(c.game, 13, 11, 40) : avatar(face, 13, 11, 40)) + (c.kind === 'revenge' ? pic('job/crown', 19, 2, 26, 17) : '') + (play ? '' : kindIcon(k.icon, 37, 33, 18)) +
          t(c.from, 60, 9, 7.2, { c: '#9fb0d2', w: 130, cls: 'one' }) + t(c.line, 60, 18.5, 11, { w: 160 - dx * .7, cls: 'one' }) + t(goal + (c.mod ? ' · 방송 사고: ' + c.mod.name : ''), 60, 37.5, 7.4, { w: 150 - dx, c: c.mod ? '#ffc0b4' : '#c3cbe0', cls: 'one' }) +
          t(c.range ? '-' + c.range[0] + '~' + c.range[1] : '-' + c.count, 200 - dx, c.range ? 11 : 9, c.range ? 12 : 15, { w: 60, al: 'right' }) + gift[2] + t(gift[0], 206 - dx, 37.5, 7.4, { w: 84, al: 'right', c: gift[1] }) + (torn ? tear(torn) : ''), { dig: i + 1, cls: 'drop', more: '--i:' + (i + 1) });
      }).join('');
      return dim(.35) + build(8, 40, 146, 276) + status(502, 40, 130, 276, chatFor(m.offer)) +
        bigPhone(toll() + t('부재중 알림', 0, 36, 8.6, { w: 336, al: 'center', c: '#c6cfe6' }) + t(m.left + '건', 0, 45, 20, { w: 336, al: 'center', lh: 1.25, cls: 'roll' }) + cards +
          slab(30 * q, 276, 620 * q, 78, 'rgba(8,11,30,.72)') + '<div class="detail"></div>');
    },
    pick(el) {
      const c = G.mail.offer[+el.dataset.act.split(':')[1]];
      if (!c) return;
      if (c.kind === 'tale') { root.querySelector('.detail').innerHTML = tale.gameIcon(c.game, 30, 285, 30) + t('미니게임 「' + c.title + '」', 66, 283, 9.4) + t(c.tip, 66, 297, 8, { w: 246, c: SOFT }); return; }
      root.querySelector('.detail').innerHTML = kindIcon(S.KINDS[c.kind].icon, 30, 285, 30) + t(S.KINDS[c.kind].name, 66, 283, 9.4) + t(c.mod ? '방송 사고 ' + c.mod.name + '. ' + c.mod.desc : S.KINDS[c.kind].hint, 66, 297, 8, { w: 246, c: SOFT }) + (c.next ? wedged(c.next) : '');
    },
    after() { if (left != null && left > G.mail.left) roll(root.querySelector('.roll'), left, G.mail.left, 620, n => n + '건', true); left = G.mail.left; },
  },
  // ----- 보상 고르기, 방송 준비, 계약 -----
  reward: {
    key: () => G.rewards.map(r => r.type + r.id).join() + G.rerolled + G.drafting + (G.run?.draft ?? '') + !!G.next?.picking,
    body() {
      const curse = G.rewards[0]?.type === 'curse', m = G.mail, n = G.rewards.length, W = 164, H = 217.3, x0 = 320 - (n * W + (n - 1) * 12) / 2;
      const head = curse ? [G.encoreOffer ? '방송 연장 계약' : '와일즈가 계약서를 내밀었다', G.encoreOffer ? '고르면 다음 회차 내내 간다' : '나쁜 일 하나와 좋은 일 하나. 이 보스전에만 간다']
        : G.next?.picking ? [NB.reward.extra, NB.reward.choice]
        : G.drafting ? ['방송 준비', '오늘 할 코너를 고른다' + (G.run.draft ? ' · 이것 말고 ' + countWord(G.run.draft) + ' 개 더' : '')]
        : G.isBossRoom() ? [G.show.whoIs(G.foes.find(f => f.boss)?.kind || 'wilds') + ' 격파', '알림함 하나를 다 비웠다'] : ['-' + (m?.cleared ?? 0) + '건', '남은 알림 ' + (m?.left ?? 0) + '건'];
      return dim(.55) + t(head[0], 0, 9, 19, { w: 640, al: 'center', lh: 1.25 }) + t(head[1], 0, 35, 8.4, { w: 640, al: 'center', c: '#c6cfe6' }) + (G.next?.picking ? offering() : curse || G.drafting ? '' : borrowed(x0)) +
        G.rewards.map((r, i) => {
          const o = look(r), now = o.genre ? G.show.counts()[o.genre] : 0;
          let s = cell('ui/cue', 4, 1, o.frame, 0, 0, W, H) + cell('ui/cue', 4, 1, 3, 0, 0, W, H, '', 'ring') + o.icon(W / 2 - 32, 22, 64) + t(o.name, 10, 88, 11.5, { w: W - 20, al: 'center' });
          if (o.bad) s += t(o.bad, 20, 112, 8.4, { w: W - 40, al: 'center', c: RED }) + slab(34, 144, W - 68, .7, 'rgba(140,160,200,.5)') + t(o.good, 20, 151, 8.4, { w: W - 40, al: 'center', c: MINT });
          else s += t(o.desc, 18, 106, 8, { w: W - 36, al: 'center', c: '#d3d9ea', lh: 1.42 }) + (o.note ? t(o.note, 18, 137, 7.4, { w: W - 36, al: 'center', c: MINT }) : '');
          if (o.genre) s += genreIcon(o.genre, 22, 162, 22) + t(S.GENRES[o.genre].name, 47, 162, 8, { c: S.GENRES[o.genre].color }) + pips(47, 175, now, S.GENRES[o.genre].color, o.add) + t(o.gold ? '두 개로 침' : o.lent ? NB.reward.kept : now + 1 + '번째', W - 72, 165, 7.2, { w: 50, al: 'right', c: '#b9c4dc' });
          else if (o.foot) s += t(o.foot, 18, 166, 7.8, { w: W - 36, al: 'center', c: '#b9c4dc' });
          return item('take:' + i, x0 + i * (W + 12), 58, W, H, s, { cls: 'card rise', dig: i + 1, more: '--i:' + i });
        }).join('') + '<div class="detail"></div>' +
        (!G.rerolled && !curse && SAVE.has('silver') ? button('reroll', '다시 뽑기 R', 232, 324, 84, 22) : '') + button('skip', curse ? '거절 Tab' : '넘기기 Tab', !G.rerolled && !curse && SAVE.has('silver') ? 324 : 278, 324, 84, 22);
    },
    def: () => Math.floor((G.rewards.length - 1) / 2),
    pick(el) {
      const [verb, i] = el.dataset.act.split(':'), d = root.querySelector('.detail'), o = verb === 'take' ? look(G.rewards[+i]) : null;
      if (!o?.genre) { d.innerHTML = ''; return; }
      const q = nextSet(o.genre, o.add);
      d.innerHTML = slab(120, 288, 400, 27, 'rgba(12,18,40,.88)', 4) + genreIcon(o.genre, 126, 289, 25) + t(q.head, 155, 290, 8, { c: S.GENRES[o.genre].color }) + t(q.line, 155, 301, 7.6, { c: '#d3d9ea' }) + t(q.tail, 420, 295, 8.2, { w: 92, al: 'right', c: q.on ? '#fff' : DIM });
    },
    keys: { KeyR: () => G.show.reroll(), Tab: () => take(-1) },
  },
  // ----- 광고(상점) -----
  shop: {
    key: () => [G.viewers, G.shop.healed, G.shop.reroll, ...G.shop.items.map(o => o.type + o.id + !!o.sold)].join(),
    base: () => pic('ui/shop', 0, 0, 640, 360) + box(70, 104, 132, 34, bg('say') + t(pick(S.MERCHANT), 8, 8, 8.2, { w: 116, al: 'center', cls: 'paper' }), 'late', 'animation-delay:.3s;') + '<div class="body"></div>',
    body() {
      const o = G.shop, p = G.player, no = n => G.viewers < n;
      const slots = [[237.5, 300], [368.5, 426.5], [497, 556.5]];
      const price = (n, x, w, y, off) => { const s = fmt(n), wide = s.length * 6.4 + 17; return stat(1, x + w / 2 - wide / 2, y, 15) + t(s, x + w / 2 - wide / 2 + 17, y + .5, 10.5, { c: off ? RED : IVORY }); };
      return slab(8, 8, 104, 24, 'rgba(10,14,32,.8)', 5) + stat(1, 12, 9, 22) + t(fmt(G.viewers) + '명', 38, 10.5, 13) +
        o.items.map((r, i) => {
          const [x, cx] = slots[i], w = 115, q = look(r), a = r.sold ? 'opacity:.25;' : '';
          return item('buy:' + i, x, 68, w, 177, slab(0, 0, w, 177, 'rgba(164,218,203,.24)', 2, '<div class="bx" style="inset:0;border:' + u(1.3) + ' solid #a4dacb;border-radius:' + u(2) + '"></div>', 'lit') + '<div class="bx" style="inset:0;' + a + '">' + q.icon(cx - x - 30, 25, 60) + t(q.name, 3, 88, 10, { w: w - 6, al: 'center' }) + t(q.desc, 8, 103, 7.4, { w: w - 16, al: 'center', c: SOFT, lh: 1.38 }) + (q.genre ? genreIcon(q.genre, w - 23, 4, 18) : '') + '</div>' +
            (r.sold ? t('팔림', 0, 154, 11, { w, al: 'center', c: DIM }) : price(r.price, 0, w, 153, no(r.price))), { dig: i + 1 });
        }).join('') +
        button('buy:heal', o.healed ? '라면 품절' : '라면 한 그릇   ' + o.heal, 238, 286, 116, 24, 8.2, { cur: false, cls: o.healed || p.hp >= p.max || no(o.heal) ? 'off2' : '' }) + button('buy:reroll', '다시 진열   ' + o.reroll, 369, 286, 116, 24, 8.2, { cur: false, cls: no(o.reroll) ? 'off2' : '' }) + button('leave', '그냥 나가기 X', 498, 286, 110, 24, 8.2, { cur: false }) +
        slab(14, 322, 206, 28, 'rgba(10,14,32,.8)', 5) + stat(0, 19, 326, 19) + t(Math.ceil(p.hp) + ' / ' + p.max, 42, 329.5, 9) + G.show.ranked().slice(0, 4).map((g, i) => genreIcon(g, 100 + i * 29, 326, 19) + t(G.show.counts()[g], 118 + i * 29, 330, 8, { c: S.GENRES[g].color })).join('');
    },
    back: () => leave(), keys: { Tab: () => leave() },
  },
  // ----- 관객 투표(보관 중인 보스들) -----
  vote: {
    key: () => G.voteOpts.map(o => o.id).join() + (net?.on ? net.votes : ''),
    // 온라인에서는 카드 아래 관람석에 서 있는 방청객 수가 그대로 득표율이 된다
    share(i) { const n = net?.on ? net.votes : [], all = n.reduce((a, b) => a + b, 0); return all ? Math.round(n[i] * 100 / all) : G.voteOpts[i].pct; },
    body() { return dim(.55) + t('관객 투표', 0, 16, 18, { w: 640, al: 'center' }) + G.voteOpts.map((o, i) => item('vote:' + i, 144 + i * 188, 66, 164, 217.3, cell('ui/cue', 4, 1, 0, 0, 0, 164, 217.3) + cell('ui/cue', 4, 1, 3, 0, 0, 164, 217.3, '', 'ring') +
      t(this.share(i) + '%', 10, 40, 26, { w: 144, al: 'center' }) + t(o.name, 10, 96, 12, { w: 144, al: 'center', c: MINT }) + t(o.desc, 20, 120, 8.6, { w: 124, al: 'center', c: SOFT }), { cls: 'card rise', dig: i + 1, more: '--i:' + i })).join(''); },
  },
  // ----- 쓰러졌지만 배터리가 남았다 -----
  down: {
    key: () => 'down',
    body() {
      const r = G.run, who = G.show.whoIs(r?.foe || 'none');
      if (lab) return box(180, 128, 280, 92, bg('panel') + t(who + '한테 맞고 쓰러짐', 0, 18, 11, { w: 280, al: 'center' }) + button('again-lab', '다시 도전 R', 82, 50, 116, 24), 'late');
      return box(180, 112, 280, 124, bg('panel') + t(who + '한테 맞고 쓰러짐', 0, 15, 11, { w: 280, al: 'center' }) + stat(battery(r?.battery ?? 0), 116, 29, 48) + t('배터리 ' + countWord(r?.battery ?? 0) + ' 칸 남음', 0, 73, 8, { w: 280, al: 'center', c: SOFT }) +
        button('retry', '이어서 하기 Z', 20, 90, 116, 22) + button('quit', '방송 끄기', 144, 90, 116, 22), 'late');
    },
    keys: { KeyR: () => lab ? 0 : retry(), Enter: () => lab ? again() : retry() },
  },
  fallen: { key: () => 'fallen', body: () => '' },
  lost: { key: () => 'lost', body: () => button('again-lab', '다시 도전 R', 414, 243, 96, 22, 8.4), keys: { KeyR: () => 0 } },
  // ----- 다시보기 -----
  vod: {
    key: () => vod.stage + vod.open,
    base() {
      const v = G.vod;
      const stats = [['지운 알림', v.stats.mails, '건'], ['쓰러뜨림', v.stats.kills, ''], ['최대 연타', v.stats.hits, ''], ['최고 시청자', v.stats.viewers, '명']];
      const talk = v.comments.map((c, i) => {
        const y = 28 + i * 45, boss = BOSS_IDS.indexOf(v.foe), hash = [...c.name].reduce((a, ch) => a * 31 + ch.charCodeAt(0) & 1023, 7);
        const face = c.looks && net ? net.faces(c.looks, 16, y + 4) : c.pin ? c.face != null ? avatar(c.face, 16, y + 4, 30) : boss >= 0 ? cell('vod/bosses', 3, 2, boss, 14, y + 3, 33) : avatar(0, 16, y + 4, 30) : avatar(hash % 11, 18, y + 5, 26);
        return '<div class="bx rise" style="inset:0;--i:' + (6 + i * 4) + '">' + (c.pin ? slab(12, y - 1, 266, 43, 'rgba(164,218,203,.13)', 4) + t('라그 님이 고정함', 50, y + 1, 6.4, { c: MINT }) : '') + face + t(c.name, 50, y + (c.pin ? 9.5 : 4), 7.2, { c: c.pin ? '#ffb3cc' : '#9fd8ff' }) + t(c.text, 50, y + (c.pin ? 19 : 14), c.text.length > 50 ? 7.7 : 8.8, { w: 226, lh: 1.32 }) + '</div>';
      }).join('');
      return pic('room/dark', 0, 0, 640, 360) + dim(.42) + slab(18, 20, 304, 173, '#e6deC8', 5, '', 'rise') + '<canvas class="p rise" data-vod="now" width="1280" height="720" style="' + at(20, 22, 300, 169) + '"></canvas>' +
        (v.end ? ending(v.end) : '') + t(v.title, 22, 196, 11.4, { w: 300, cls: 'one' }) + t('조회수 <b class="views">0</b>회 · ' + (v.hard ? '매운맛 · ' : '') + esc(v.show || ''), 22, 213, 7.2, { w: 300, c: DIM, cls: 'one', raw: true }) +
        stats.map(([label, n, unit], i) => t(label, 24 + i * 75, 229, 7, { c: DIM }) + t(fmt(n) + unit, 24 + i * 75, 238.5, 11, {})).join('') +
        panel(336, 16, 290, 214, t('댓글 ' + v.comments.length, 16, 12, 9) + talk) + '<div class="body"></div>';
    },
    body() {
      const v = G.vod, done = vod.stage !== 'count', next = SAVE.next(done ? v.to : v.from), shut = vod.stage === 'open';
      let s = panel(16, 256, 610, 62, cell('ui/stat', 12, 1, 7, 12, 15, 32) + t('구독자 <b class="subs">' + fmt(done ? v.to : v.from) + '</b>명<b style="color:' + MINT + ';font-size:.84em">  +' + fmt(v.gain) + '</b>', 50, 10, 12, { raw: true }) +
        slab(50, 31, 330, 9, '#0a0f22', 4) + '<div class="bx bar" style="' + at(51, 32, 328 * next.k, 7) + 'background:#5fcf9d;border-radius:' + u(3) + '"></div>' + t(next.item ? fmt(next.to) + '명이 되면 하나 더 온다' : '방송실이 꽉 찼다', 50, 42, 7.2, { c: '#b9c4dc', cls: 'goal' }) +
        '<div class="coming">' + coming(next.item) + '</div>' + (vod.stage === 'done' ? button('fresh', '새 방송 Z', 512, 10, 86, 20) + button('room', '방송실로 X', 512, 33, 86, 20) : ''));
      if (vod.stage === 'done') s += button('save', '썸네일 저장', 16, 324, 84, 20, 7.6) + (G.state === 'win' ? button('endless', '방송 연장. 적이 더 세진다', 108, 324, 130, 20, 7.6) : '');
      if (shut) {
        const kept = /^keep:(.+)/.exec(v.opened[vod.open]), o = kept ? tale.gift(kept[1]) : S.UNLOCKS.find(q => q.id === v.opened[vod.open]), [, , w, h] = ROOM[o.id] || [0, 0, 1, 1], f = Math.min(84 / w, 84 / h, 1.7);
        s += dim(.6) + box(210, 74, 220, 200, bg('panel') + t(o.head || '방송실에 새 물건', 0, 16, 8.4, { w: 220, al: 'center', c: MINT }) + (o.art || pic('room/' + o.id, 110 - w * f / 2, 76 - h * f / 2, w * f, h * f)) + t(o.name, 0, 124, 13, { w: 220, al: 'center' }) + t(o.desc, 24, 144, 8.4, { w: 172, al: 'center', c: SOFT }) + button('unlock', o.button || '방에 두기 Z', 62, 168, 96, 22), 'slam');
      }
      return s;
    },
    back: () => { if (vod.stage === 'done') run('room'); },
    tick(now) {
      if (vod.stage !== 'count') return;
      const v = G.vod, k = clamp((now - vod.at - 500) / 1500, 0, 1), subs = v.from + (v.to - v.from) * ease(k), next = SAVE.next(subs);
      const put = (q, s) => { const el = root.querySelector(q); if (el) el.textContent = s; };
      put('.views', fmt(v.views * ease(k))); put('.subs', fmt(subs));
      const bar = root.querySelector('.bar'); if (bar) bar.style.width = u(328 * next.k);
      if (next.item?.id !== vod.next) { if (vod.next !== undefined) sfx('sub'); vod.next = next.item?.id; const c = root.querySelector('.coming'); if (c) c.innerHTML = coming(next.item); put('.goal', next.item ? fmt(next.to) + '명이 되면 하나 더 온다' : '방송실이 꽉 찼다'); }
      if (k > 0 && k < 1 && now - vod.tock > 70) { vod.tock = now; sfx('count', .7); }
      if (k >= 1) settle();
    },
  },
  // ----- 멈춤 -----
  pause: {
    key: () => [page, JSON.stringify(SAVE.data.opts), net?.on && net.key()].join(),
    // 왼쪽 판: 지금 방송과 가진 코너. 온라인에서는 방청객 명단이 먼저 나온다
    own(x, y, more = '') {
      const n = G.show.counts(), top = G.show.ranked().slice(0, 5), p = G.player;
      const mine = [...p.evolutions.map(id => ({ type: 'evolution', id })), ...p.relics.map(id => ({ type: 'relic', id }))], tight = mine.length > 33, w = tight ? 21 : 27, y0 = 42 + Math.max(1, top.length) * 24;
      return box(x, y, 330, 304, bg('panel') + t(G.run?.title || '', 18, 13, 9.2, { w: more ? 210 : 296, cls: 'one' }) +
        (top.length ? top.map((g, i) => { const lv = G.show.tier(g), y = 33 + i * 24; return genreIcon(g, 16, y, 20) + t(S.GENRES[g].name, 39, y, 8.2, { c: S.GENRES[g].color }) + pips(39, y + 13, n[g], S.GENRES[g].color) + t(lv ? S.GENRES[g].sets[lv - 1] : '하나 더 모으면 켜진다', 102, y + 4.5, 7.4, { w: 216, c: lv ? SOFT : '#8794b4', cls: 'one' }); }).join('') : t('아직 정한 코너가 없다', 18, 36, 8, { c: DIM })) +
        slab(16, y0 - 6, 298, .7, 'rgba(120,140,180,.45)') +
        mine.map((r, i) => item('own:' + r.type + ':' + r.id, 16 + i % (tight ? 14 : 11) * w, y0 + Math.floor(i / (tight ? 14 : 11)) * w, w - 2, w - 2, slab(0, 0, w - 2, w - 2, 'rgba(164,218,203,.3)', 3, '', 'lit') + look(r).icon(1, 1, w - 4))).join('') +
        slab(16, 238, 298, 52, 'rgba(9,13,32,.68)', 4) + '<div class="detail"></div>' + more);
    },
    base() {
      const p = G.player, rules = [p.curse >= 0 ? D.CURSES[p.curse] : null, p.encore >= 0 ? D.ENCORE[p.encore] : null].filter(Boolean).map(c => c.join('. ')).join('\n');
      return dim(.62) + (net?.on ? '' : this.own(16, 28)) + '<div class="body" style="left:' + u(384) + ';top:' + u(28) + '">' + '</div>' +
        (rules ? t(rules, 384, 296, 7, { w: 212, al: 'center', c: '#e4aca6' }) : '');
    },
    body() { return this.right() + (net?.on ? net.mine ? this.own(-368, 0, net.list()) : net.list(-368, 0) : ''); },
    right() {
      const m = G.mail, r = G.run, play = G.job?.kind === 'tale' && G.job.room, foot = play ? t(play.name, 16, 226, 8, { w: 180, al: 'center', c: MINT }) + t(play.tip, 0, 239, 7.4, { w: 212, al: 'center', c: '#c6cfe6' }) : t((r ? '배터리 ' + r.battery + '칸' : '') + (m ? ' · 남은 알림 ' + m.left + '건' : ''), 16, 226, 8, { w: 180, al: 'center', c: '#b9c4dc' }) + (G.wx?.hunt ? t(G.wx.hint || S.WILDS_HINT, 0, 242, 8, { w: 212, al: 'center', c: MINT }) : '');
      if (page === 'opts') return t('설정', 16, 24, 14, { w: 180, al: 'center' }) + optRows(16, 60, 180) + button('page:menu', '뒤로 X', 56, 192, 100, 24);
      if (page === 'keys') return t('조작', 16, 4, 14, { w: 180, al: 'center' }) + keyRows(30, 32, 25) + button('page:menu', '뒤로 X', 56, 264, 100, 24);
      if (page === 'sure') return t('방송을 끌까', 16, 44, 14, { w: 180, al: 'center' }) + t('여기까지 한 만큼 구독자를 받고\n다시보기가 올라간다', 0, 68, 8.2, { w: 212, al: 'center', c: SOFT }) + button('page:menu', '더 하기', 16, 106, 180, 30, 10) + button('quit', '끄기', 16, 142, 180, 30, 10);
      return slab(4, 220, 204, play ? 36 : G.wx?.hunt ? (S.WILDS_HINT || G.wx.hint ? 64 : 22) : 22, 'rgba(9,13,32,.78)', 5) + t('잠깐 멈춤', 16, 30, 15, { w: 180, al: 'center' }) + button('resume-play', '계속하기', 16, 66, 180, 31, 10) + button('page:opts', '설정', 16, 104, 180, 31, 10) + button('page:keys', '조작 보기', 16, 142, 180, 31, 10) + (lab || !r ? '' : r.solo ? button('solo-out', '그만하기', 16, 180, 180, 31, 10) : button('page:sure', '방송 끄기', 16, 180, 180, 31, 10)) + foot;
    },
    def: () => items.findIndex(el => !el.dataset.act.startsWith('own:')),
    pick(el) {
      const [verb, type, id] = el.dataset.act.split(':'), d = root.querySelector('.detail');
      if (!d) return;
      if (verb !== 'own') { d.innerHTML = t('왼쪽으로 가면 가진 코너를 볼 수 있다', 28, 257, 7.6, { c: DIM }); return; }
      const o = look({ type, id: type === 'evolution' ? +id : id });
      d.innerHTML = o.icon(22, 244, 40) + t(o.name, 68, 244, 10) + (o.lent ? t(NB.reward.borrowed + ' · ' + NB.reward[G.next.until(id)], 68, 246, 7, { w: 238, al: 'right', c: window.NEXT_VIEW.ui.CLOTH }) : '') + t(o.desc, 68, 259, 7.8, { w: 238, c: SOFT });
    },
    back: () => { if (net?.on && net.back()) { sfx('ui_back'); return; } if (page === 'menu') resume(); else go('menu', 'ui_back'); },
  },
};
// 옆방이 붙은 알림: 뜯긴 귀퉁이(고르고 있으면 고글이 나와 본다)와, 아래쪽에 적는 옆집의 말
const relic = (id, x, y, w, more = '', cls = '') => cell('icon/' + D.RELICS[id].genre, 3, 3, D.RELICS[id].cell, x, y, w, w, more, cls);
const tear = plan => nb(0, 243, 5, 57) + nb(2, 243, 5, 57, '', 'lit') + relic(plan.id, 266, 26, 25) + t(NB.inbox.tag, 246, 4, 7.4, { c: window.NEXT_VIEW.ui.CLOTH });
const wedged = plan => relic(plan.id, 32, 321, 26) + t(plan.from + ' 「' + plan.line + '」', 66, 319, 7.8, { w: 246, c: window.NEXT_VIEW.ui.CLOTH, cls: 'one' }) + t(NB.inbox.reward + ' · ' + D.RELICS[plan.id].name + '. ' + D.RELICS[plan.id].desc, 66, 330, 7.2, { w: 246, c: SOFT, lh: 1.3 });
// 보상 화면 왼쪽에 먼저 꽂혀 있는 것
function borrowed(x) {
  const got = G.next?.got?.();
  if (!got) return '';
  const o = D.RELICS[got.id], w = Math.min(x - 6, 74), left = x - w - 3;
  if (got.lost) return relic(got.id, left + w / 2 - 15, 146, 30, 'opacity:.35;', 'rise') + t(NB.reward.lost, left, 180, 7, { w, al: 'center', c: DIM });
  return '<div class="bx rise" style="inset:0">' + t(got.until === 'run' ? NB.reward.owned : NB.reward.borrowed, left, 112, 7.2, { w, al: 'center', c: window.NEXT_VIEW.ui.CLOTH }) +
    nb(got.until === 'next' ? 3 : got.until === 'chapter' ? 4 : 5, left + w / 2 - 29, 124, 58) + relic(got.id, left + w / 2 - 19, 127, 38) + t(o.name, left, 184, 8.4, { w, al: 'center' }) + t(NB.reward[got.until], left, 196, 7, { w, al: 'center', c: MINT }) + '</div>';
}
// 하나 더 고를 때: 팔걸이에 앉아 있던 둘이 양옆에서 하나씩 내민다
const offering = () => G.rewards.map((r, i) => '<div class="bx rise" style="inset:0">' + nb(14 + i, i ? 500 : 28, 132, 112) + relic(r.id, i ? 533 : 61, 144, 46) + '</div>').join('');

// 알림함 위쪽: 다음 장으로 가는 조건이 얼마나 찼는지
function toll() {
  const g = G.tale?.on() ? G.tale.gate?.() : null;
  if (!g) return '';
  return storyIcon(g.icon, 22, 43, 23) + t(g.name, 48, 43.5, 6.8, { w: 76, c: '#c6cfe6', cls: 'one' }) + t(g.full ? '다 모음' : g.n + ' / ' + g.need, 48, 53, 9.2, { c: g.full ? MINT : IVORY }) +
    t(g.full ? '이제 보스에게 갈 수 있다' : g.how, 212, 43, 6.2, { w: 104, c: g.full ? MINT : '#9fb0d2', lh: 1.36 });
}
const hammerCard = (h, id, W) => hammerIcon(id, W / 2 - 46, 16, 92) + t(h.name, 0, 103, 13, { w: W, al: 'center' }) + t(h.tag, 14, 121, 7.8, { w: W - 28, al: 'center', c: '#c3cbe0' }) + slab(22, 146, W - 44, .7, 'rgba(120,140,180,.5)') +
  t('X ' + h.skill.name + '　C ' + h.skill2.name, 10, 150, 7.8, { w: W - 20, al: 'center', c: MINT }) + t(h.skill.desc, 17, 163, 7.2, { w: W - 34, al: 'center', c: '#c3cbe0' });
// 다시보기 썸네일 위에 붙는 엔딩 이름
const ending = id => { const n = D.STORY.ENDINGS.findIndex(e => e.id === id), s = n < 0 ? D.STORY.CROWN.label : '엔딩 ' + (n + 1) + '  ' + D.STORY.ENDINGS[n].name; return slab(26, 28, 16 + s.length * 8.6, 18, 'rgba(12,18,40,.88)', 3) + t(s, 34, 30, 8.6, { c: MINT }); };
const coming = o => { if (!o) return ''; const [, , w, h] = ROOM[o.id], f = 36 / Math.max(w, h); return pic('room/' + o.id, 408 - w * f / 2, 31 - h * f / 2, w * f, h * f, 'filter:brightness(.35);') + t('다음 물건', 432, 17, 7, { c: DIM }) + t(o.name, 432, 27, 8, { w: 78, c: SOFT }); };
function crowd(c) {
  const n = {};
  for (const [kind] of c.waves.flat()) n[kind] = (n[kind] || 0) + 1;
  return Object.entries(n).map(([k, v]) => D.MAIL.names[k] + ' ' + v).join(' · ') + (c.elite ? ' · 정예' : '');
}
function chatFor(offer) {
  const out = offer.map(c => pick(S.CHATTER[c.kind] || S.CHATTER.msg));
  out.push(pick(S.CHATTER.any));
  return [...new Set(out)].slice(0, 4);
}

// ---------- 숫자 굴리기 ----------
function roll(el, from, to, ms, text, tick) {
  if (!el || host.reduced()) return;
  const start = performance.now(); let last = from;
  el.textContent = text(from);
  (function step() {
    if (!el.isConnected) return;
    const k = clamp((performance.now() - start - 160) / ms, 0, 1), n = Math.round(from + (to - from) * ease(k));
    if (n !== last) { last = n; el.textContent = text(n); if (tick) sfx('count'); }
    if (k < 1) requestAnimationFrame(step);
  })();
}

// ---------- 고르기 ----------
function place(el) {
  let x = 0, y = 0;
  for (let n = el; n && n !== ui; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
  const k = 640 / ui.offsetWidth;
  return { x: x * k, y: y * k, w: el.offsetWidth * k, h: el.offsetHeight * k };
}
function mark(n, loud) {
  if (!items.length) { root.querySelector('.ham')?.remove(); return; }
  sel = clamp(n, 0, items.length - 1);
  items.forEach((el, i) => el.classList.toggle('on', i === sel));
  const el = items[sel];
  let ham = root.querySelector('.ham');
  if (el.classList.contains('cur')) {
    if (!ham) { ham = document.createElement('i'); ham.className = 'ham'; root.appendChild(ham); }
    const r = place(el); ham.style.left = u(r.x - 27); ham.style.top = u(r.y + r.h / 2 - 13);
  } else ham?.remove();
  SCREENS[name].pick?.(el);
  if (loud) sfx('ui_move');
}
// 누른 방향에서 가장 가까운 것으로. 없으면 반대쪽 끝으로 돈다.
function step(dx, dy) {
  if (items[sel]?.dataset.spin && dx) { const id = items[sel].dataset.act; if (id === 'from') shiftStart(dx); else spin(id.split(':')[1], dx); return; }
  const mid = el => { const r = place(el); return [r.x + r.w / 2, r.y + r.h / 2]; }, [cx, cy] = mid(items[sel] || items[0]);
  let best = -1, cost = 1e9, wrap = -1, reach = -1e9;
  items.forEach((el, i) => {
    if (i === sel) return;
    const [x, y] = mid(el), along = dx ? (x - cx) * dx : (y - cy) * dy, across = Math.abs(dx ? y - cy : x - cx);
    if (along > 3) { const c = along + across * 2.4; if (c < cost) { cost = c; best = i; } }
    else if (along < -3) { const c = -along - across * 2.4; if (c > reach) { reach = c; wrap = i; } }
  });
  const next = best >= 0 ? best : wrap;
  if (next >= 0) mark(next, true);
}
function shiftStart(dir) {
  const n = Math.min(SAVE.data.far, LAST()) + 1;
  G.show.startAt = (G.show.startAt + dir + n) % n; sfx('ui_move');
}
function fire(el) {
  if (!el || firing) return;
  firing = true; el.classList.add('hit'); ui.classList.add('strike');
  setTimeout(() => { firing = false; el.classList.remove('hit'); ui.classList.remove('strike'); if (el.isConnected) run(el.dataset.act); }, 85);
}
let cameFrom = '';      // 뒤로 오면 들어갔던 줄에 커서를 둔다
const go = (to, sound) => { cameFrom = to === 'menu' ? 'page:' + page : ''; page = to; sel = -1; if (sound) sfx(sound); };
const resume = () => { host.pause(false); page = 'menu'; sfx('ui_back'); };
const retry = () => wipe(() => G.retryChapter());
// 테스트창: 와일즈는 처음부터, 새 보스는 등장 장면을 건너뛰고 다시 한다
const again = () => {
  const act = document.getElementById('tr-act');
  if (act && G.wx?.hunt) act.value = G.wx.duel ? act.value === '0' ? '1' : act.value : '0';
  document.getElementById('tr-start')?.click();
};
const leave = () => wipe(() => G.show.leaveShop());
// 보스를 만나러 가거나 보스를 잡고 나올 때만 화면을 넘긴다
const take = i => {
  const cut = G.isBossRoom() || G.rewards[0]?.type === 'curse' || G.mail?.left <= 1 && !G.run?.draft;
  if (i >= 0) sfx('ui_pick');
  if (cut) wipe(() => G.chooseReward(i)); else G.chooseReward(i);
};
const openPick = () => { G.show.startAt = Math.min(G.show.startAt, SAVE.data.far); G.openPick(); };
// 숫자가 다 올라갔다. 새 물건이 있으면 하나씩 보여 준다.
function settle() {
  const v = G.vod;
  if (vod.stage === 'count') { vod.open = 0; vod.stage = v.opened.length ? 'open' : 'done'; if (v.opened.length) sfx('unlock'); }
  else if (vod.stage === 'open') { if (++vod.open < v.opened.length) sfx('unlock'); else vod.stage = 'done'; }
}
function saveThumb() {
  const canvas = document.createElement('canvas');
  canvas.width = 1280; canvas.height = 720;
  const fail = () => { const el = root?.querySelector('[data-act=save] .lb'); if (el) el.textContent = '여기선 저장이 안 됨'; sfx('ui_deny'); };
  thumbnail(canvas, G.vod).then(() => canvas.toBlob(blob => {
    if (!blob) return fail();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = '라그라이크 ' + G.vod.title.replace(/[\\/:*?"<>|]/g, '') + '.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  })).catch(fail);
}
function run(act) {
  const [verb, a] = act.split(':');
  switch (verb) {
    case 'page': go(a, a === 'menu' ? 'ui_back' : 'ui_pick'); break;
    case 'opt': spin(a, a === 'bgm' || a === 'sfx' ? SAVE.data.opts[a] >= 1 ? -5 : 1 : a === 'shake' ? SAVE.data.opts.shake >= 1 ? -2 : 1 : 1); break;
    case 'resume': { const saved = host.saved(); if (saved) { sfx('ui_pick'); left = null; wipe(() => G.retryChapter(saved)); } break; }
    case 'new': if (host.saved()) go('sure', 'ui_pick'); else { sfx('ui_pick'); openPick(); } break;
    case 'pick': sfx('ui_pick'); openPick(); break;
    case 'start': sfx('ui_pick'); left = null; wipe(() => G.start(a)); break;
    case 'from': shiftStart(1); break;
    case 'hard': host.hard(); sfx('ui_pick'); break;
    case 'next': if (performance.now() - lineAt > 260) G.advanceTalk(false); break;
    case 'mail': { const c = G.mail?.offer[+a]; sfx('ui_pick'); if (!c || c.rest && G.mail.left - c.count > 1) G.openMail(+a); else wipe(() => G.openMail(+a)); break; }
    case 'take': take(+a); break;
    case 'reroll': G.show.reroll(); break;
    case 'skip': sfx('ui_back'); take(-1); break;
    case 'buy': G.show.buy(a === 'heal' || a === 'reroll' ? a : +a); break;
    case 'leave': leave(); break;
    case 'vote': sfx('ui_pick'); G.chooseVote(+a); break;
    case 'retry': sfx('battery_up'); retry(); break;
    case 'again-lab': again(); break;
    case 'resume-play': resume(); break;
    case 'quit': wipe(() => { G.show.finish('end'); host.pause(false); page = 'menu'; G.state = 'over'; }); sfx('over'); break;
    case 'unlock': settle(); break;
    case 'fresh': sfx('ui_pick'); wipe(openPick); break;
    case 'room': sfx('ui_back'); wipe(() => { G.state = 'title'; page = 'menu'; }); break;
    case 'endless': sfx('ui_pick'); left = null; wipe(() => G.goEndless()); break;
    case 'save': saveThumb(); break;
    case 'look': case 'own': sfx('ui_move'); break;
    case 'tale-next': if (performance.now() - lineAt > 260) G.tale.next(); break;
    case 'tale': sfx('ui_pick'); G.tale.choose(+a); break;
    case 'end': tale.replay(a, wipe); break;
    case 'game': if (!SAVE.data.mini[a]) { sfx('ui_deny'); break; } sfx('ui_pick'); left = null; wipe(() => G.tale.arcade(a, (id, out) => wipe(() => { out(); page = 'mini'; cameFrom = 'game:' + id; }))); break;
    case 'solo-out': sfx('ui_back'); host.pause(false); G.tale.soloOver(); break;
    case 'crown': sfx('ui_pick'); left = null; wipe(() => G.tale.crown()); break;
    default: { const to = net?.run(verb, a, { sfx, page: go, pick: openPick, wipe }); if (to) { cameFrom = to; sel = -1; } }
  }
}

// ---------- 지금 보여 줄 화면 ----------
function current(now) {
  const s = G.state, m = G.wx;
  if (host.paused()) return 'pause';
  if (m?.hunt && !m.story && m.ending && s !== 'play') return '';      // 시험방 정산서
  if (s === 'title') return 'home';
  if (s === 'dead') {
    if (m?.hunt && !m.story) return 'lost';
    if (!G.vod) return 'down';
    if (!fallAt) fallAt = now;
    if (!vod && now - fallAt > 1500 && !busy) wipe(() => { vod = { stage: 'count', open: 0, at: performance.now(), tock: 0 }; });
    return vod ? 'vod' : 'fallen';
  }
  if (s === 'over' || s === 'win') { if (!G.vod) return ''; if (!vod) vod = { stage: 'count', open: 0, at: now, tock: 0 }; return 'vod'; }
  return SCREENS[s] ? s : '';
}
let lineAt = 0, opened = false;
function render() {
  if (!G) return;
  if (!opened) { opened = true; ui.innerHTML = ''; }   // '방송 준비 중' 글을 지운다
  const now = performance.now(), next = current(now);
  if (next !== 'vod' && next !== 'fallen') { vod = null; fallAt = 0; }
  if (next !== name) {
    name = next; key = ''; sel = -1; root = null;
    if (next !== 'home' && next !== 'pause') page = 'menu';
    if (!next) { ui.innerHTML = ''; items = []; return; }
    const scr = SCREENS[next];
    ui.innerHTML = '<section class="scr fresh ' + (scr.cls?.() || '') + '">' + (scr.base ? scr.base() : '<div class="body"></div>') + '</section>';
    root = ui.firstChild;
    const born = root; setTimeout(() => born.classList.remove('fresh'), 1900);
  }
  if (!next) return;
  const scr = SCREENS[next], k = scr.key();
  if (k !== key) {
    const first = !key; key = k; lineAt = now;
    if (!first) root.classList.remove('fresh');
    root.querySelector('.body').innerHTML = scr.body();
    items = [...root.querySelectorAll('[data-act]')];
    for (const cv of root.querySelectorAll('canvas[data-vod]')) if (!cv.dataset.done) { const v = cv.dataset.vod === 'now' ? G.vod : SAVE.data.vods[+cv.dataset.vod]; cv.dataset.done = 1; if (v) thumbnail(cv, v).then(() => { cv.dataset.done = 2; }, () => {}); }      // 2: 다 그렸다. 방청객에게는 이때 보낸다
    const back = cameFrom ? items.findIndex(el => el.dataset.act === cameFrom) : -1; cameFrom = '';
    mark(sel >= 0 ? sel : back >= 0 ? back : scr.def ? scr.def() : 0);
    scr.after?.();
  }
  scr.tick?.(now);
}

// ---------- 입력 ----------
const DIR = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
const GO = new Set(['Enter', 'NumpadEnter', 'KeyZ', 'KeyJ', 'Space']), BACK = new Set(['Escape', 'KeyX', 'Backspace']);
function wakeRoom() { lit = true; root.classList.remove('unlit'); sfx('unlock', .7); }
// 참이면 이 키는 여기서 썼다
function pressed(code) {
  if (!G || !name) return false;
  inputAt = performance.now();
  if (name === 'home' && !lit) { wakeRoom(); return true; }
  if (busy) return G.state !== 'play';
  if (firing) return true;
  if (host.locked() && name !== 'pause') return true;
  const scr = SCREENS[name], dig = /^(Digit|Numpad)([1-9])$/.exec(code);
  if (name === 'vod' && vod.stage === 'count') { if (GO.has(code) || BACK.has(code)) vod.at = -1e9; return true; }
  if (name === 'story' && !items.some(el => el.dataset.dig)) { if (code === 'Escape' || code === 'KeyP') return false; if (GO.has(code)) run('tale-next'); else scr.keys[code]?.(); return true; }
  if (name === 'talk') { if (code === 'Escape' || code === 'KeyP') return false; if (GO.has(code)) run('next'); else scr.keys[code]?.(); return true; }
  if (scr.keys?.[code]) { scr.keys[code](); return true; }
  if (DIR[code] && items.length) { step(...DIR[code]); return true; }
  if (GO.has(code)) { fire(items[sel]); return true; }
  if (BACK.has(code) && scr.back) { scr.back(); return true; }
  if (name === 'pause' && code === 'KeyP') { resume(); return true; }
  if (dig) { const el = items.find(o => o.dataset.dig === dig[2]); if (el) { mark(items.indexOf(el)); fire(el); } return true; }
  // 알림함, 보상, 상점에서도 멈춤 화면을 열 수 있다
  if ((code === 'Escape' || code === 'KeyP') && ['inbox', 'reward', 'shop'].includes(name)) { host.pause(true); return true; }
  return !['KeyM'].includes(code);
}
function install(game) {
  G = game; host = G.host; ui = host.root;
  const style = document.createElement('style');
  style.textContent = CSS + (window.STORY_UI?.CSS || ''); document.head.appendChild(style);
  if (G.tale && window.STORY_UI) {
    tale = window.STORY_UI.make({ G, t, slab, box, panel, item, button, cell, pic, stat, kindIcon, avatar, shade, bg, dim, fmt, sfx, root: () => root, colors: { IVORY, SOFT, DIM, MINT, RED, GOLD } });
    Object.assign(SCREENS, tale.screens);
  }
  window.SHOW_UI.css = style.textContent;
  if (window.PARTY_UI && !lab) net = window.PARTY_UI.make({ t, slab, box, item, button, kindIcon, shade, bg, colors: { SOFT, DIM, MINT, RED }, fresh: () => { sel = -1; } });
  if (!SAVE.has('sauce') && !lab) G.hard = false;
  const mine = e => e.target.closest?.('[data-act]');
  ui.addEventListener('pointermove', e => { const el = mine(e), i = items.indexOf(el); inputAt = performance.now(); if (i >= 0 && i !== sel && !busy && e.pointerType === 'mouse') mark(i, true); });
  ui.addEventListener('mousedown', e => e.preventDefault());
  ui.addEventListener('click', e => {
    inputAt = performance.now();
    if (name === 'home' && !lit) { wakeRoom(); return; }
    if (busy || firing || host.locked() && name !== 'pause') return;
    if (name === 'vod' && vod.stage === 'count') { vod.at = -1e9; return; }
    const el = mine(e);
    if (!el) return;
    const i = items.indexOf(el);
    if (i !== sel) mark(i);
    fire(el);
  });
  const first = ['room/room', 'room/dark', 'room/rag', 'room/logo', 'ui/phone', 'ui/phone_wall', 'ui/note_0', 'ui/note_1', 'ui/pick'].map(n => E.loadImage(SHOW + n + '.png')), others = G.huntReady;
  G.huntReady = () => (!others || others()) && first.every(i => i.complete);
  // 자주 쓰는 그림은 미리 읽어 둔다
  ['ui/phone', 'ui/phone_wall', 'ui/note_0', 'ui/note_1', 'ui/note_2', 'ui/note_3', 'ui/note_4', 'ui/btn_0', 'ui/btn_1', 'ui/btn_2', 'ui/panel_0', 'ui/cue', 'ui/kind', 'ui/genre', 'ui/stat', 'ui/pick', 'ui/sting', 'ui/hud_slot', 'vod/avatar', 'vod/rag', 'icon/hammer', 'icon/gold', 'icon/gift', 'room/room', 'room/dark', 'room/rag', 'room/logo',
    ...S.ORDER.map(g => 'icon/' + g)].forEach(n => E.loadImage(SHOW + n + '.png'));
}
window.SHOW_UI = { install, render, key: pressed, thumbnail, get covers() { return !!name && name !== 'fallen'; }, get screen() { return name; }, get busy() { return busy; } };
})();
