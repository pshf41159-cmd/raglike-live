/* 나무위키 찾기가 쓰는 문서. 문서 하나를 불러와서 글과, 다른 문서로 이어지는 이름만 남긴다. 그림, 색, 표의 꾸밈은 버린다.
   나무위키(namu.wiki)는 다른 누리집이 제 글을 읽지 못하게 막아 둔다. 그래서 누구나 쓸 수 있게 공개된 2021년 3월 사본을 읽는다(허깅페이스의 heegyu/namuwiki, CC BY-NC-SA 2.0 KR).
   사본은 줄 번호로만 꺼낼 수 있다. 제목으로 줄 번호를 찾는 차례표(assets/mini/namu)는 제작기록/미니-나무위키.py가 만든다. 차례표가 없거나 사본이 답하지 않으면 한국어 위키백과를 읽는다(CC BY-SA 4.0).
   문서의 글은 어디에도 저장하지 않는다. 보는 사람의 브라우저가 그때그때 불러온다.

   문서 { title 제목, blocks 덩이들, names 이어지는 이름들(나온 차례대로), lead 첫머리 글 }
   덩이 { id 차례 번호, k 종류, r 글 토막들 ... }
     k: 'h' 제목(n 크기 1~4), 'p' 글(d 들여 쓴 칸, m 앞에 붙는 점이나 번호, s 작은 글), 'q' 따온 글, 't' 표의 한 줄(c 칸마다 글 토막들), 'f' 접어 둔 글(b 안의 덩이들), ' ' 빈 줄, '-' 가로줄
   글 토막 [글, 이어지는 이름(없으면 ''), 꾸밈]. 꾸밈은 1 굵게, 2 지운 글, 4 작은 글을 더한 수. 글 속의 줄바꿈은 그 자리에서 줄을 바꾸라는 뜻이다 */
(function () {
'use strict';
const M = window.MINI, NAMU = M.DATA.NAMU || 0;                               // 차례표에 든 문서 수. 0이면 차례표가 아직 없다
const ROWS = 'https://datasets-server.huggingface.co/rows?dataset=heegyu%2Fnamuwiki&config=default&split=train&length=1&offset=';
const PAGE = 'https://ko.wikipedia.org/w/api.php?action=parse&prop=text&redirects=1&disableeditsection=1&disabletoc=1&format=json&formatversion=2&origin=*&page=';
// 방송에 나오면 곤란한 문서로는 이어 주지 않는다. 그 이름은 그냥 글로 보인다
const SHY = /성인물|성인 ?(?:용품|영화|만화|게임)|포르노|야동|야겜|야설|에로|섹스|성관계|성행위|성교|자위|음란|음경|음부|성기(?:$|[^가-힣])|생식기|콘돔|오르가|나체|누드|노출증|매춘|성매매|매매춘|유흥업소|집창촌|강간|성폭|성추행|성희롱|성범죄|성노예|변태|페티시|근친|수간|소아성애|자살|자해|살인|살해|학살|고문|참수|사형|마약|필로폰|대마초|일베|워마드|메갈리아/;
const fit = s => !!s && s.length < 90 && !SHY.test(s);

// ---------- 글 토막 ----------
function add(out, s, to, st) { if (!s) return; const last = out[out.length - 1]; if (last && last[1] === to && last[2] === st) last[0] += s; else out.push([s, to, st]); }
// 앞뒤의 빈칸과 겹친 빈칸을 없앤다. 글자가 하나도 없으면 빈 줄([])을 돌려준다
function tidy(runs) {
  const out = []; let open = true;                                             // open 앞에 글이 없다(줄의 맨 앞)
  for (const [s, to, st] of runs) {
    let t = s.replace(/[\u200b-\u200f\ufeff]/g, '').replace(/[ \t\u00a0\u3000]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n');
    if (open) t = t.replace(/^\s+/, ''); if (!t) continue; add(out, t, to, st); open = /\s$/.test(t);
  }
  while (out.length) { const last = out[out.length - 1], t = last[0].replace(/\s+$/, ''); if (t) { last[0] = t; break; } out.pop(); }
  return out.some(r => /[^\s|·,()[\]]/.test(r[0])) ? out : [];
}
const plain = runs => runs.map(r => r[0]).join('');

// ---------- 나무위키의 글 ----------
// i에서 여는 표시 a가 닫히는 자리의 바로 뒤. 닫히지 않으면 -1
function shut(s, i, a, b) { let n = 0, j = i; while (j < s.length) { if (s.startsWith(a, j)) { n++; j += a.length; } else if (s.startsWith(b, j)) { n--; j += b.length; if (!n) return j; } else j++; } return -1; }
const brace = (s, i) => shut(s, i, '{{{', '}}}'), pair = (s, i) => { const end = shut(s.slice(i, i + 1500), 0, '[[', ']]'); return end < 0 ? -1 : i + end; };
const bracket = (s, i) => { let n = 0; for (let j = i; j < s.length && j - i < 9000; j++) { const ch = s[j]; if (ch === '\\') j++; else if (ch === '[') n++; else if (ch === ']' && !--n) return j + 1; } return -1; };
// i에서 시작하는 한 줄의 끝. 줄을 넘어가는 괄호는 닫힐 때까지를 한 줄로 친다
function tail(s, i) {
  for (let j = i; j < s.length;) {
    if (s[j] === '\n') return j; let end = -1;
    if (s[j] === '{' && s.startsWith('{{{', j)) end = brace(s, j); else if (s[j] === '[' && s[j + 1] === '*') end = bracket(s, j);
    j = end > 0 ? end : j + 1;
  }
  return s.length;
}
const GONE = /^:?(?:파일|이미지|file|image|분류|category)\s*:/i, AWAY = /^(?:https?:|ftp:|mailto:|\/\/|#|:|(?:틀|템플릿|사용자|나무위키|더미|휴지통|파일휴지통|위키백과|wiki|wikipedia)\s*:)/i;
// 적힌 이름이 가리키는 문서. null이면 그림이나 갈래라서 통째로 버리고, ''이면 이어지지 않는 글로 둔다
function aim(raw, from) {
  let s = raw.trim(); if (GONE.test(s)) return null; if (!s || AWAY.test(s)) return '';
  s = s.replace(/^문서:/, '').replace(/\\#/g, '\u0001').replace(/#.*$/, '').replace(/\u0001/g, '#').replace(/\\(.)/g, '$1').trim();
  if (s.startsWith('../')) { s = s.slice(3); const up = from.split('/').slice(0, -1).join('/') || from; s = s ? up + '/' + s : up; } else if (s.startsWith('/')) s = from + s;
  s = s.normalize('NFC'); return fit(s) ? s : '';
}
function link(body, st, env, out) {
  let cut = -1; for (let j = 0, n = 0; j < body.length; j++) { if (body[j] === '\\') j++; else if (body.startsWith('[[', j)) { n++; j++; } else if (body.startsWith(']]', j)) { n--; j++; } else if (body[j] === '|' && !n) { cut = j; break; } }
  const head = cut < 0 ? body : body.slice(0, cut), to = aim(head, env.title); if (to === null) return;
  const name = cut < 0 ? (to || !AWAY.test(head.trim()) ? [[head.trim().replace(/\\(.)/g, '$1'), to, st]] : []) : inline(body.slice(cut + 1), st, to, { ...env, lift: null });
  if (!/[^\s#*※]/.test(plain(name))) return;                                   // 그림만 있던 자리, 출처를 단 '#' 표시
  for (const r of name) add(out, r[0], r[1] || to, r[2]);
}
// 틀 가운데 다른 문서를 알려 주는 것만 글로 바꾼다
function include(args, st, env, out) {
  const [name, ...rest] = args.split(','), o = {}; for (const p of rest) { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i).trim()] = p.slice(i + 1).trim(); }
  const kind = name.replace(/^\s*틀\s*:/, '').trim(), all = head => Object.keys(o).filter(k => k.startsWith(head)).map(k => aim(o[k], env.title)).filter(Boolean);
  const say = (before, list, after) => { if (!list.length) return; add(out, before, '', st); list.forEach((to, i) => { if (i) add(out, ', ', '', st); add(out, to, to, st); }); add(out, after, '', st); };
  if (kind === '상세 내용') say('자세한 내용은 ', all('문서명'), ' 문서에 있어요.'); else if (/^다른 ?뜻/.test(kind)) say('이름이 같은 다른 문서: ', all('rd'), ''); else if (/^(?:상위|하위|관련) ?문서/.test(kind)) say(kind.replace(/\d+$/, '') + ': ', all('top'), '');
}
// 아는 표시만 처리한다. 모르는 것은 글로 남는다. 참이면 여기서 치웠다
function macro(name, args, st, to, env, out) {
  const n = name.toLowerCase(); if (n === 'br') { add(out, '\n', '', 0); return true; } if (n === 'include') { include(args || '', st, env, out); return true; }
  if (n === 'ruby') { const [s, ...more] = (args || '').split(','), up = more.map(p => /^\s*ruby\s*=(.*)/.exec(p)?.[1].trim()).find(Boolean); inline(s + (up ? '(' + up + ')' : ''), st, to, env, out); return true; }
  return /^(?:목차|tableofcontents|각주|footnote|clearfix|youtube|kakaotv|nicovideo|vimeo|navertv|nvideo|tving|math|age|dday|date|datetime|anchor|pagecount|펼접)$/.test(n);
}
// 여러 줄로 된 글을 한 덩이로 잇는다(표의 칸 안)
function many(s, st, to, env, out) {
  for (let i = 0, first = true; i < s.length;) {
    const end = tail(s, i), line = s.slice(i, end).trim(); i = end + 1; if (!line || line.startsWith('##')) continue; if (!first) add(out, '\n', '', 0); first = false;
    if (line.startsWith('||')) line.split('||').forEach(q => { const r = tidy(inline(q.replace(CELL, ''), st, to, env)); if (r.length) { for (const p of r) add(out, ...p); add(out, '  ', '', st); } }); else inline(line.replace(/^\*\s*/, '• '), st, to, env, out);
  }
}
const MARKS = [["'''", 1], ["''", 0], ['__', 0], ['~~', 2], ['--', 2], ['^^', 0], [',,', 0]], even = s => s.split('[[').length === s.split(']]').length && s.split('{{{').length === s.split('}}}').length;
/* 한 줄의 글을 토막으로 나눈다. env {title 문서 제목, notes 각주, lift 글 속에서 나온 접힌 글을 모으는 곳} */
function inline(s, st, to, env, out = []) {
  let buf = ''; const flush = () => { add(out, buf, to, st); buf = ''; };
  for (let i = 0; i < s.length;) {
    const ch = s[i];
    if (ch === '\\' && i + 1 < s.length) { buf += s[i + 1]; i += 2; continue; }
    if (ch === '[') {
      if (s[i + 1] === '[') { const end = pair(s, i); if (end > 0) { flush(); link(s.slice(i + 2, end - 2), st, env, out); i = end; continue; } }
      else if (s[i + 1] === '*') {
        const end = bracket(s, i), m = end > 0 && /^(\S*)(?:\s+([\s\S]*))?$/.exec(s.slice(i + 2, end - 1));
        if (m) { flush(); if (m[2]) { const n = env.notes.push(null); env.notes[n - 1] = inline(m[2], 0, '', { ...env, lift: null }); add(out, '[' + n + ']', '', 4); } i = end; continue; }
      } else { const m = /^\[([a-zA-Z가-힣]+)(?:\(([^\]]*)\))?\]/.exec(s.slice(i, i + 600)); if (m) { flush(); if (macro(m[1], m[2], st, to, env, out)) { i += m[0].length; continue; } } }
    } else if (ch === '{' && s.startsWith('{{{', i)) {
      const end = brace(s, i);
      if (end > 0) {
        flush(); const body = s.slice(i + 3, end - 3), tag = /^#!(\w+)[ \t]*([^\n]*)\n?/.exec(body), dye = /^(?:[+-][1-5]|#[^\s{}]+) /.exec(body); i = end;
        if (!tag) { if (dye) many(body.slice(dye[0].length), st, to, env, out); else add(out, body, to, st); } else if (tag[1] === 'wiki') many(body.slice(tag[0].length), st, to, env, out); else if (tag[1] === 'folding') env.lift?.push(folded(tag[2], body.slice(tag[0].length), env));
        continue;
      }
    } else if ("'_~-^,".includes(ch)) {
      const mark = MARKS.find(m => s.startsWith(m[0], i));
      if (mark) {
        const n = mark[0].length, end = s.indexOf(mark[0], i + n), inner = end > 0 ? s.slice(i + n, end) : '';
        if (inner.trim() && !inner.includes('\n') && even(inner)) { flush(); inline(inner, st | mark[1], to, env, out); i = end + n; continue; }
        if (ch === "'") { i += n; continue; }
      }
    }
    buf += ch; i++;
  }
  flush(); return out;
}
const folded = (name, body, env) => ({ k: 'f', r: [[plain(tidy(inline(name, 0, '', { ...env, lift: null }))) || '접어 둔 글', '', 1]], b: read(body, env) });
const CELL = /^\s*(?:<(?:-\d+|[\^v]?\|\d+|[(:)]|#[\w,#]+|(?:table|tb|row|col)?\s*(?:bg|border|text|width|height|align|color|class|style)[^<>\n]*|nopad|(?:row|col)?keepall)>\s*)+/i;
/* 표. i는 첫 세로줄의 자리. 한 줄씩 out에 넣고 표가 끝난 자리를 돌려준다 */
function table(s, i, env, out) {
  const cap = /^\|([^|\n]+)\|(?!\|)/.exec(s.slice(i, i + 300)); let cells = [], j = i + 2; if (cap) { const r = tidy(inline(cap[1], 1, '', { ...env, lift: null })); if (r.length) out.push({ k: 'p', d: 0, m: '', r }); j = i + cap[0].length; }
  const row = () => { const lift = [], c = cells.map(q => tidy(many2(q.replace(CELL, ''), { ...env, lift }))).filter(r => r.length); if (c.length) out.push({ k: 't', c }); out.push(...lift); cells = []; };
  for (let from = j; ;) {
    if (j >= s.length) { cells.push(s.slice(from)); row(); return s.length; } const ch = s[j]; let end = -1;
    if (ch === '\\') { j += 2; continue; } if (ch === '{' && s.startsWith('{{{', j)) end = brace(s, j); else if (ch === '[') end = s[j + 1] === '[' ? pair(s, j) : s[j + 1] === '*' ? bracket(s, j) : -1;
    if (end > 0) { j = end; continue; } if (ch !== '|' || s[j + 1] !== '|') { j++; continue; }
    cells.push(s.slice(from, j)); j += 2; const stop = /^[ \t]*(?:\n|$)/.exec(s.slice(j, j + 80)); if (stop) { row(); j += stop[0].length; const next = /^[ \t]*\|\|/.exec(s.slice(j, j + 80)); if (!next) return j; j += next[0].length; } from = j;
  }
}
const many2 = (s, env) => { const out = []; many(s, 0, '', env, out); return out; };
const DOT = ['•', '◦', '▪'];
// 글 한 뭉치를 덩이들로
function read(s, env) {
  const out = []; let nums = [];
  for (let i = 0; i < s.length;) {
    const end = tail(s, i), line = s.slice(i, end), cut = line.trim(); let m;
    if (!cut) { if (out.length && out[out.length - 1].k !== ' ') out.push({ k: ' ' }); i = end + 1; continue; }
    if (cut.startsWith('##')) { i = end + 1; continue; }
    // 줄 전체가 꾸밈이나 접힌 글이면 안의 글을 그대로 이어 읽는다
    if (cut.startsWith('{{{#!')) {
      const at = i + line.indexOf('{{{'), to = brace(s, at), tag = to > 0 && /^#!(\w+)[ \t]*([^\n]*)\n?/.exec(s.slice(at + 3, to - 3));
      if (tag) { const body = s.slice(at + 3 + tag[0].length, to - 3); if (tag[1] === 'wiki') out.push(...read(body, env)); else if (tag[1] === 'folding') out.push(folded(tag[2], body, env)); i = s[to] === '\n' ? to + 1 : to; continue; }
    }
    if (cut.startsWith('||') || /^\|[^|\n]+\|(?!\|)/.test(cut) && cut.includes('||')) { i = table(s, i + line.indexOf('|'), env, out); continue; }
    i = end + 1; const lift = [], way = { ...env, lift }, put = (o, text) => { const r = tidy(inline(text, 0, '', way)); if (r.length) out.push({ ...o, r }); out.push(...lift); };
    if ((m = /^(={1,6})#? (.+?) #?\1$/.exec(cut))) { put({ k: 'h', n: Math.min(4, Math.max(1, m[1].length - 1)) }, m[2]); nums = []; continue; }
    if (/^-{4,10}$/.test(cut)) { out.push({ k: '-' }); continue; }
    if ((m = /^( +)(\*|[1aAiI]\.)(?:#\d+)?\s*([\s\S]*)$/.exec(line))) { const d = m[1].length; nums.length = Math.min(nums.length, d + 1); if (m[2] !== '*') nums[d] = (nums[d] || 0) + 1; put({ k: 'p', d, m: m[2] === '*' ? DOT[Math.min(2, d - 1)] : nums[d] + '.' }, m[3]); continue; }
    nums = []; if (cut.startsWith('>')) { put({ k: 'q' }, cut.replace(/^(?:>\s?)+/, '')); continue; }
    put({ k: 'p', d: /^ */.exec(line)[0].length, m: '' }, cut);
  }
  return out;
}
function namumark(title, raw) {
  const env = { title, notes: [], lift: null }, blocks = read(raw.replace(/\r/g, ''), env), n = [0, 0, 0, 0, 0];
  for (const b of blocks) if (b.k === 'h') { n[b.n]++; n.fill(0, b.n + 1); b.r = [[n.slice(1, b.n + 1).filter(Boolean).join('.') + '. ', '', 0], ...b.r]; }
  if (env.notes.length) { blocks.push({ k: 'h', n: 1, r: [['각주', '', 0]] }); env.notes.forEach((r, i) => { const t = tidy(r || []); if (t.length) blocks.push({ k: 'p', d: 0, m: '[' + (i + 1) + ']', s: 1, r: t }); }); }
  return finish(title, blocks, true);
}

// ---------- 위키백과의 글 ----------
const JUNK = 'style,script,link,meta,noscript,figure,audio,video,math,.mwe-math-element,.mw-editsection,.reference,.references,.mw-references-wrap,.reflist,.toc,.ambox,.noprint,.thumb,.gallery,.metadata,.navbar,.sistersitebox,.side-box,.authority-control,.mw-empty-elt,.error,[style*="display:none"],[style*="display: none"]';
const ROOM = /^(?:파일|File|분류|Category|위키백과|Wikipedia|백|틀|Template|포털|Portal|사용자|User|특수|Special|도움말|Help|미디어위키|MediaWiki|모듈|Module|초안|미디어|Media|(?:[가-힣]+)?토론)\s*:/i;
function where(a) { const h = a.getAttribute('href') || ''; if (!h.startsWith('/wiki/')) return ''; let t = a.getAttribute('title'); if (!t) try { t = decodeURIComponent(h.slice(6).split('#')[0]).replace(/_/g, ' '); } catch (err) { return ''; } return !ROOM.test(t) && fit(t) ? t : ''; }
function words(e, st, to, out) {
  if (e.nodeType === 3) { add(out, e.nodeValue.replace(/\s+/g, ' '), to, st); return; } if (e.nodeType !== 1 || e.tagName === 'IMG') return; const tag = e.tagName; if (tag === 'BR') { add(out, '\n', '', 0); return; }
  if (tag === 'A') to = where(e); if (tag === 'B' || tag === 'STRONG' || tag === 'TH') st |= 1; if (tag === 'S' || tag === 'DEL') st |= 2;
  if (tag === 'LI' && e.closest('.hlist,.navbox,.sidebar')) { add(out, e.previousElementSibling ? ' · ' : ' ', '', st); for (const q of e.childNodes) words(q, st, to, out); return; }      // 옆으로 늘어놓은 목록
  const block = /^(?:P|DIV|LI|TR|DT|DD|CAPTION)$/.test(tag); if (block && out.length) add(out, '\n', '', 0); if (tag === 'LI') add(out, '• ', '', st); for (const q of e.childNodes) { words(q, st, to, out); if (/^T[DH]$/.test(q.tagName)) add(out, '  ', '', st); } if (block) add(out, '\n', '', 0);
}
const LIST = /^(?:UL|OL|DL)$/, BOX = /^(?:DIV|SECTION|CENTER|ARTICLE|MAIN|ASIDE|DETAILS)$/;
function list(e, out, d) {
  let n = +e.getAttribute('start') || 1;
  for (const li of e.children) {
    if (LIST.test(li.tagName)) { list(li, out, d); continue; } const r = [], deep = []; for (const q of li.childNodes) if (q.nodeType === 1 && (LIST.test(q.tagName) || q.tagName === 'TABLE')) deep.push(q); else words(q, li.tagName === 'DT' ? 1 : 0, '', r);
    const t = tidy(r); if (t.length) out.push({ k: 'p', d: li.tagName === 'DT' ? d - 1 : d, m: e.tagName === 'OL' ? n++ + '.' : e.tagName === 'UL' ? DOT[Math.min(2, d - 1)] : '', r: t }); for (const q of deep) if (q.tagName === 'TABLE') grid(q, out); else list(q, out, d + 1);
  }
}
// 표를 한 줄씩. nest면 칸 안에 든 표를 따로 풀어서 그 아래에 잇는다
function grid(e, out, nest) {
  for (const tr of e.querySelectorAll('tr')) {
    if (tr.closest('table') !== e || nest && tr.querySelector('.navbox-title')?.closest('tr') === tr) continue; const c = [], deep = [];
    for (const td of tr.children) { const inner = nest ? [...td.querySelectorAll('table')].filter(t => t.parentElement.closest('td,th') === td) : []; if (inner.length) { deep.push(...inner); continue; } const r = []; words(td, 0, '', r); const t = tidy(r); if (t.length) c.push(t); }
    if (c.length) out.push({ k: 't', c }); for (const t of deep) grid(t, out, true);
  }
}
function walk(box, out) {
  let loose = []; const drop = () => { const r = tidy(loose); if (r.length) out.push({ k: 'p', d: 0, m: '', r }); loose = []; };
  for (const e of box.childNodes) {
    const tag = e.nodeType === 1 ? e.tagName : ''; if (!tag) { words(e, 0, '', loose); continue; } const head = /^H[1-6]$/.test(tag) ? e : e.classList.contains('mw-heading') ? e.querySelector('h1,h2,h3,h4,h5,h6') : null;
    if (head) { drop(); const r = []; words(head, 0, '', r); const t = tidy(r); if (t.length) out.push({ k: 'h', n: Math.min(4, Math.max(1, +head.tagName[1] - 1)), r: t }); }
    else if (e.classList.contains('navbox') || e.classList.contains('sidebar')) { drop(); const name = tidy([[(e.querySelector('.navbox-title,.sidebar-title,.sidebar-title-with-pretitle')?.textContent || '').replace(/\s+/g, ' '), '', 1]]), b = []; for (const t of tag === 'TABLE' ? [e] : [...e.querySelectorAll('table')].filter(t => !t.parentElement.closest('table'))) grid(t, b, true); if (b.length) out.push({ k: 'f', r: name.length ? name : [['관련 문서', '', 1]], b }); }
    else if (LIST.test(tag)) { drop(); list(e, out, 1); } else if (tag === 'TABLE') { drop(); const b = []; grid(e, b); if (e.classList.contains('infobox') && b.length > 12) out.push({ k: 'f', r: [['한눈에 보기', '', 1]], b }); else out.push(...b); out.push({ k: ' ' }); } else if (tag === 'HR') { drop(); out.push({ k: '-' }); }
    else if (tag === 'BLOCKQUOTE') { drop(); const r = []; words(e, 0, '', r); const t = tidy(r); if (t.length) out.push({ k: 'q', r: t }); } else if (tag === 'P') { drop(); words(e, 0, '', loose); drop(); out.push({ k: ' ' }); } else if (BOX.test(tag)) { drop(); walk(e, out); } else words(e, 0, '', loose);
  }
  drop();
}
function pedia(title, html) { const root = new DOMParser().parseFromString(html, 'text/html'), box = root.querySelector('.mw-parser-output') || root.body, out = []; for (const e of box.querySelectorAll(JUNK)) e.remove(); walk(box, out); return finish(title, out); }

// ---------- 문서 하나로 묶기 ----------
// skip이면 첫머리 글을 첫 제목 다음에서 찾는다(나무위키는 '개요'부터가 설명이고, 위키백과는 맨 위가 설명이다)
function finish(title, blocks, skip) {
  const names = new Set(), doc = { title, blocks: blocks.filter((b, i) => b.k !== ' ' || i && blocks[i - 1].k !== ' '), names, lead: '' }; let id = 0;
  const each = list => { for (const b of list) { b.id = id++; for (const r of b.c || (b.r ? [b.r] : [])) for (const q of r) if (q[1]) { if (q[1] === title) q[1] = ''; else names.add(q[1]); } if (b.b) each(b.b); } }; each(doc.blocks);
  const says = b => b.k === 'p' && !b.m && plain(b.r).length > 24 && !/문서에 있어요\.$|^(?:상위|하위|관련) ?문서: |^이름이 같은|참고하십시오|다른 뜻/.test(plain(b.r)), from = skip ? Math.max(0, doc.blocks.findIndex(b => b.k === 'h')) : 0, lead = doc.blocks.slice(from).find(says) || doc.blocks.find(says);
  if (lead) doc.lead = lead.r.filter(r => !(r[2] & 6)).map(r => r[0]).join('').replace(/\s+/g, ' ').trim(); return doc;
}

// ---------- 불러오기 ----------
const rest = ms => new Promise(go => setTimeout(go, ms));
async function pull(url, kind, { ms = 9000, tries = 3 } = {}) {
  for (let i = 1; ; i++) {
    const stop = new AbortController(), cut = setTimeout(() => stop.abort(), ms); let wait = 400 * i * i;
    try { const r = await fetch(url, { signal: stop.signal, credentials: 'omit' }); if (r.ok) return await r[kind](); if (r.status === 429) wait = Math.min(8, +r.headers.get('retry-after') || 3) * 1000; throw new Error('답 ' + r.status); } catch (err) { if (i >= tries) throw err; } finally { clearTimeout(cut); }
    await rest(wait);                                                          // 너무 자주 물었다는 답(429)이 오면 그쪽이 바라는 만큼 쉰다
  }
}
/* 차례표. 제목을 섞어 만든 두 수 가운데 앞의 것의 위 16자리로 칸을 찾고, 뒤의 것의 위 20자리가 같은 줄을 고른다. 열여섯 토막으로 나뉘어 있고 한 토막에 4096칸이 있다.
   토막: 칸마다 든 줄 수(1바이트씩 4096개), 그다음은 줄마다 5바이트(섞은 수 20자리, 줄 번호 20자리) */
const WAYS = 4096, pieces = [];
function blend(s) {
  let a = 0x811c9dc5, b = 0x50c5d1f; for (let i = 0; i < s.length; i++) { const u = s.charCodeAt(i); a = Math.imul(a ^ u, 0x01000193); b = Math.imul(b ^ u, 0x5bd1e995); b ^= b >>> 15; }
  const mix = n => { n ^= n >>> 16; n = Math.imul(n, 0x85ebca6b); n ^= n >>> 13; n = Math.imul(n, 0xc2b2ae35); return (n ^ n >>> 16) >>> 0; }; return [mix(a), mix(b)];
}
function piece(n) {
  const it = pieces[n] ||= { book: null, from: null, wait: null };
  return it.wait ||= pull('assets/mini/namu/' + n.toString(16) + '.bin', 'arrayBuffer', { ms: 30000 }).then(raw => { const book = new Uint8Array(raw), from = new Uint32Array(WAYS + 1); for (let i = 0; i < WAYS; i++) from[i + 1] = from[i] + book[i]; if (WAYS + from[WAYS] * 5 !== book.length) throw new Error('차례표가 깨졌다'); it.from = from; it.book = book; return it; }).catch(err => { it.wait = null; throw err; });
}
function look(it, a, b) { const way = a >>> 16 & 4095, out = [], want = b >>> 12; for (let i = it.from[way]; i < it.from[way + 1]; i++) { const p = WAYS + i * 5, q = it.book; if ((q[p] << 12 | q[p + 1] << 4 | q[p + 2] >> 4) === want) out.push((q[p + 2] & 15) << 16 | q[p + 3] << 8 | q[p + 4]); } return out; }
// 이 이름의 문서가 있는가. 아직 모르면 undefined
function knows(src, title) { if (src !== 'n') return undefined; const [a, b] = blend(title), it = pieces[a >>> 28]; return it?.book ? look(it, a, b).length > 0 : undefined; }
// 차례표를 모두 받아 둔다. 한꺼번에 네 토막씩
async function warm() { if (!NAMU) return; const left = Array.from({ length: 16 }, (_, i) => i); await Promise.all([0, 1, 2, 3].map(async () => { while (left.length) await piece(left.shift()).catch(() => {}); })); }
async function fromNamu(title, how, deep = 0) {
  const [a, b] = blend(title);
  for (const no of look(await piece(a >>> 28), a, b)) {
    const o = (await pull(ROWS + no, 'json', how)).rows?.[0]?.row; if (!o || String(o.title).normalize('NFC') !== title) continue;
    const go = /^\s*#(?:redirect|넘겨주기)\s+([^\n]+)/i.exec(o.text), to = go && aim(go[1], title); if (!go) return namumark(title, String(o.text)); return to && deep < 4 ? fromNamu(to, how, deep + 1) : null;
  }
  return null;
}
async function fromPedia(title, how) {
  const o = await pull(PAGE + encodeURIComponent(title), 'json', how); if (o.error?.code === 'missingtitle' || o.error?.code === 'invalidtitle') return null; if (!o.parse) throw new Error('위키백과의 답이 없다');
  return fit(o.parse.title) && !ROOM.test(o.parse.title) ? pedia(o.parse.title, o.parse.text) : null;
}
// 이 문서로 바로 이어지는 문서들의 이름(500개까지). 위키백과만 알려 준다. 사본에서는 알 수 없어서 null
const BACK = 'https://ko.wikipedia.org/w/api.php?action=query&prop=linkshere&lhnamespace=0&lhshow=!redirect&lhprop=title&lhlimit=500&format=json&formatversion=2&origin=*&titles=', roads = new Map();
function into(src, title) {
  if (src !== 'w') return Promise.resolve(null); let it = roads.get(title);
  if (!it) { it = pull(BACK + encodeURIComponent(title), 'json').then(o => { const page = o.query?.pages?.[0]; if (!page) throw new Error('위키백과의 답이 없다'); return (page.linkshere || []).map(p => p.title).filter(fit); }); roads.set(title, it); it.catch(() => roads.delete(title)); }
  return it;
}
/* 문서를 연다. src 'n' 나무위키 사본, 'w' 위키백과. 그런 문서가 없으면 null, 읽지 못했으면 실패한다. 한 번 연 것은 기억해 둔다 */
const kept = new Map();
function open(src, title, how) {
  const name = String(title).trim().normalize('NFC'), key = src + name; let it = kept.get(key);
  if (!it) { it = (src === 'n' ? fromNamu(name, how) : fromPedia(name, how)).then(doc => { if (doc) kept.set(src + doc.title, it); return doc; }); kept.set(key, it); it.catch(() => kept.delete(key)); while (kept.size > 90) kept.delete(kept.keys().next().value); }
  return it;
}
const CREDIT = { n: '글: 나무위키(namu.wiki) 2021년 3월 공개 사본 · CC BY-NC-SA 2.0 KR', w: '글: 위키백과(ko.wikipedia.org) · CC BY-SA 4.0' };
M.wiki = { NAMU, CREDIT, open, into, knows, warm, fit, plain, namumark, has: (src, title) => kept.has(src + title) };
})();
