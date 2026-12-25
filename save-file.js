// 세이브 파일: 슬롯 3칸과 세이브 링크.
// 게임이 저절로 남기는 이어하기 지점(장 시작, 보스 앞)과 방송실 기록(구독자, 본 엔딩, 미니게임 별 등)을 한 덩어리로 묶는다.
// 링크는 주소의 # 뒤에 담겨서 서버로 가지 않고, 링크를 연 사람의 브라우저에만 들어간다.
(function () {
  'use strict';
  const CHAPTER_KEY = 'rag-remix-chapter', SHOW_KEY = 'rag-remix-show', SLOT_KEY = 'rag-save-slots', SLOTS = 3;
  const G = window.RAG, D = window.DATA;
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
  const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  // ---------- 지금 진행을 한 덩어리로 ----------
  function current() {
    const chapter = (G && G.checkpoint) || read(CHAPTER_KEY);
    const show = (window.SHOW_SAVE && window.SHOW_SAVE.data) || read(SHOW_KEY);
    return { v: 1, at: Date.now(), chapter: chapter && !chapter.run?.over ? JSON.parse(JSON.stringify(chapter)) : null, show: show ? JSON.parse(JSON.stringify(show)) : null };
  }
  function label(save) {
    if (!save) return '비어 있음';
    const c = save.chapter, ch = c && D.CHAPTERS[c.chapter];
    const where = !ch ? '새 방송 대기' : (ch.hidden ? ch.name : (c.chapter + 1) + '장 ' + ch.name) + (c.boss ? ' · 보스 앞' : c.mail ? ' · 남은 알림 ' + c.mail.left + '건' : ' · 처음');
    const subs = save.show && Number.isFinite(save.show.subs) ? ' · 구독자 ' + save.show.subs.toLocaleString('ko-KR') : '';
    return where + subs;
  }
  const when = (t) => new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  function valid(save) {
    if (!save || typeof save !== 'object' || save.v !== 1) return false;
    const c = save.chapter;
    if (c && !(c.kept && Array.isArray(c.kept.hammers) && c.kept.hammers.every((id) => D.HAMMERS[id]) && D.CHAPTERS[c.chapter])) return false;
    return !!(c || save.show);
  }
  // 불러오면 페이지를 새로 열어 처음 화면의 '이어하기'에서 바로 시작한다.
  function apply(save) {
    if (!valid(save)) return false;
    write(CHAPTER_KEY, save.chapter);
    if (save.show) write(SHOW_KEY, save.show);
    sessionStorage.setItem('rag-save-loaded', label(save));
    location.replace(location.href.split('#')[0]);
    return true;
  }

  // ---------- 링크 ----------
  // 압축(deflate) 뒤 주소에 넣을 수 있는 글자로. 압축을 못 하는 브라우저는 그대로 담는다.
  const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = (t) => { const s = atob(t.replace(/-/g, '+').replace(/_/g, '/')); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
  async function pipe(bytes, Stream, kind) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new Stream(kind))).arrayBuffer()); }
  async function pack(save) {
    let json = JSON.stringify(save);
    if (json.length > 20000 && save.show) { save = JSON.parse(json); save.show.vods = []; json = JSON.stringify(save); }   // 다시보기 목록이 너무 길면 링크에서만 뺀다
    const raw = new TextEncoder().encode(json);
    if (window.CompressionStream) try { return 'z' + b64(await pipe(raw, CompressionStream, 'deflate-raw')); } catch (e) { /* 아래로 */ }
    return 'j' + b64(raw);
  }
  async function unpack(text) {
    const kind = text[0], bytes = unb64(text.slice(1));
    const raw = kind === 'z' ? await pipe(bytes, DecompressionStream, 'deflate-raw') : bytes;
    return JSON.parse(new TextDecoder().decode(raw));
  }
  async function link(save = current()) {
    return location.href.split('#')[0] + '#save=' + await pack(save);
  }
  async function fromLink(text) {
    const m = /#save=([A-Za-z0-9_-]+)/.exec(String(text || '').trim()) || /^([zj][A-Za-z0-9_-]{8,})$/.exec(String(text || '').trim());
    if (!m) return null;
    try { const save = await unpack(m[1]); return valid(save) ? save : null; } catch (e) { return null; }
  }

  // ---------- 슬롯 ----------
  const slots = () => { const s = read(SLOT_KEY); return Array.from({ length: SLOTS }, (_, i) => (Array.isArray(s) && valid(s[i]) ? s[i] : null)); };
  function saveSlot(i) { const s = slots(); s[i] = current(); return write(SLOT_KEY, s); }

  // ---------- 창 ----------
  const css = `
  #saveBtn { position:absolute; right:1.2cqw; top:1.2cqw; z-index:6; width:4.6cqw; height:4.6cqw; min-width:30px; min-height:30px; padding:0; border:2px solid #4b5a86; border-radius:6px; background:rgba(27,36,64,.82); color:#f4ecd8; font-size:max(15px,2.2cqw); line-height:1; cursor:pointer; opacity:.55; transition:opacity .15s; }
  #saveBtn:hover, #saveBtn:focus-visible { opacity:1; border-color:#ffd98a; outline:none; }
  #saveBox { position:absolute; inset:0; z-index:7; display:grid; place-items:center; background:rgba(6,8,18,.72); font-size:max(12px,1.9cqw); }
  #saveBox .win { width:min(92%,620px); max-height:94%; overflow:auto; background:#141b33; border:3px solid #4b5a86; border-radius:10px; box-shadow:0 0 0 3px #0a0d1a, 0 10px 0 #05070f; padding:2.2cqw 2.6cqw; color:#f4ecd8; }
  #saveBox h2 { margin:0 0 .3em; font-size:1.35em; color:#ffd98a; letter-spacing:.04em; }
  #saveBox .tip { margin:0 0 .9em; color:#94a0c0; font-size:.88em; line-height:1.45; }
  #saveBox .now { display:flex; gap:.5em; align-items:center; padding:.6em .8em; margin-bottom:.8em; background:#0e1428; border:2px dashed #3a4670; border-radius:8px; }
  #saveBox .now b { flex:1; }
  #saveBox .slot { display:grid; grid-template-columns:3.2em 1fr auto; gap:.3em .7em; align-items:center; padding:.6em .8em; margin-bottom:.45em; background:#1b2440; border:2px solid #2e3b64; border-radius:8px; }
  #saveBox .slot .no { grid-row:1/3; font-weight:900; font-size:1.5em; color:#ffd98a; text-align:center; }
  #saveBox .slot .what { font-weight:700; }
  #saveBox .slot .time { color:#94a0c0; font-size:.85em; }
  #saveBox .slot .acts { grid-row:1/3; grid-column:3; display:flex; gap:.35em; }
  #saveBox .slot.empty .what { color:#6b769a; }
  #saveBox button { font:inherit; font-weight:700; color:#f4ecd8; background:#2a3560; border:2px solid #4b5a86; border-radius:6px; padding:.35em .7em; cursor:pointer; white-space:nowrap; }
  #saveBox button:hover:not(:disabled), #saveBox button:focus-visible { border-color:#ffd98a; outline:none; }
  #saveBox button:disabled { opacity:.35; cursor:default; }
  #saveBox button.main { background:#ffd98a; border-color:#ffd98a; color:#33240c; }
  #saveBox .paste { display:flex; gap:.5em; margin-top:.8em; }
  #saveBox .paste input { flex:1; min-width:0; font:inherit; color:#f4ecd8; background:#0e1428; border:2px solid #3a4670; border-radius:6px; padding:.35em .6em; }
  #saveBox .foot { display:flex; justify-content:space-between; align-items:center; gap:.6em; margin-top:.9em; }
  #saveBox .msg { color:#8fe3bd; font-size:.9em; min-height:1.3em; }
  #saveBox .msg.bad { color:#ff9f8f; }
  #saveToast { position:absolute; left:50%; top:3cqw; transform:translateX(-50%); z-index:7; padding:.5em 1.2em; background:#141b33; border:2px solid #ffd98a; border-radius:99px; color:#ffd98a; font-weight:700; font-size:max(12px,1.8cqw); pointer-events:none; transition:opacity .4s; }`;
  const frame = document.getElementById('frame');
  if (!frame) return;
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };

  const btn = el('button', '💾'); btn.id = 'saveBtn'; btn.title = '세이브 (F2)'; btn.setAttribute('aria-label', '세이브 파일 열기');
  frame.appendChild(btn);
  let box = null, wasPaused = false;

  function toast(text) {
    const t = el('div', text); t.id = 'saveToast'; frame.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; }, 2600); setTimeout(() => t.remove(), 3100);
  }
  async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; } }

  function close() {
    if (!box) return;
    box.remove(); box = null;
    if (!wasPaused) G.host?.pause(false);
    btn.focus();
  }
  function open() {
    if (box) { close(); return; }
    wasPaused = !!G.host?.paused?.(); G.host?.pause(true);
    box = el('div'); box.id = 'saveBox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '세이브 파일');
    const win = el('div', '', 'win'); box.appendChild(win);
    box.addEventListener('pointerdown', (e) => { if (e.target === box) close(); });
    frame.appendChild(box);
    draw(win);
    win.querySelector('button')?.focus();
  }
  function draw(win, note, bad) {
    win.textContent = '';
    const now = current(), has = valid(now);
    const live = /[?&]live=/.test(location.search);
    win.append(el('h2', '💾 세이브 파일'), el('p', '게임이 마지막으로 기록한 곳(장 시작이나 보스 앞)부터 이어져요. 세이브 링크를 열면 다른 컴퓨터에서도 같은 진행을 이어 할 수 있어요.' + (live ? ' 지금은 생방송 링크로 들어와 있어서, 세이브 링크로 다시 들어와도 조종판과 그대로 이어져요.' : ''), 'tip'));

    const nowRow = el('div', '', 'now'), nowLink = el('button', '🔗 지금 진행 링크 복사', 'main');
    nowRow.append(el('b', '지금: ' + (has ? label(now) : '아직 기록이 없어요')), nowLink);
    nowLink.disabled = !has;
    nowLink.onclick = async () => { const ok = await copy(await link(now)); draw(win, ok ? '세이브 링크를 복사했어요. 메모장이나 채팅에 붙여 두세요.' : '복사하지 못했어요. 다시 눌러 주세요.', !ok); };
    win.append(nowRow);

    slots().forEach((s, i) => {
      const row = el('div', '', 'slot' + (s ? '' : ' empty')), acts = el('div', '', 'acts');
      const bSave = el('button', '저장'), bLoad = el('button', '불러오기'), bLink = el('button', '🔗');
      bLink.title = '이 슬롯의 세이브 링크 복사'; bLink.setAttribute('aria-label', '슬롯 ' + (i + 1) + ' 세이브 링크 복사');
      bSave.disabled = !has; bLoad.disabled = bLink.disabled = !s;
      bSave.onclick = () => {
        if (s && bSave.textContent !== '덮어쓸까요?') { bSave.textContent = '덮어쓸까요?'; return; }
        const ok = saveSlot(i); draw(win, ok ? '슬롯 ' + (i + 1) + '에 저장했어요.' : '저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요.', !ok);
      };
      bLoad.onclick = () => { if (!apply(s)) draw(win, '이 세이브는 지금 게임과 맞지 않아 불러올 수 없어요.', true); };
      bLink.onclick = async () => { const ok = await copy(await link(s)); draw(win, ok ? '슬롯 ' + (i + 1) + '의 세이브 링크를 복사했어요.' : '복사하지 못했어요.', !ok); };
      acts.append(bSave, bLoad, bLink);
      row.append(el('div', String(i + 1), 'no'), el('div', s ? label(s) : '비어 있음', 'what'), el('div', s ? when(s.at) + ' 저장' : '—', 'time'), acts);
      win.append(row);
    });

    const paste = el('div', '', 'paste'), input = el('input'), bPaste = el('button', '링크로 불러오기');
    input.placeholder = '받은 세이브 링크를 붙여 넣으세요'; input.setAttribute('aria-label', '세이브 링크');
    bPaste.onclick = async () => { const s = await fromLink(input.value); if (!s || !apply(s)) draw(win, '세이브 링크를 읽지 못했어요. 링크 전체를 붙여 넣었는지 확인해 주세요.', true); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') bPaste.click(); });
    paste.append(input, bPaste); win.append(paste);

    const foot = el('div', '', 'foot'), msg = el('div', note || '', 'msg' + (bad ? ' bad' : '')), bClose = el('button', '닫기 (Esc)');
    bClose.onclick = close; foot.append(msg, bClose); win.append(foot);
  }
  btn.addEventListener('click', open);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'F2') { e.preventDefault(); open(); return; }
    if (box && e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (box && !/^(Tab|Enter|Space)$/.test(e.code)) e.stopPropagation();   // 창이 열린 동안 게임으로 키가 새지 않게
  }, true);

  // ---------- 링크로 들어왔을 때 ----------
  const hash = location.hash;
  if (hash.startsWith('#save=')) {
    fromLink(hash).then((s) => {
      if (s) apply(s);
      else { history.replaceState(null, '', location.href.split('#')[0]); toast('세이브 링크가 깨져 있어 불러오지 못했어요'); }
    });
  } else {
    const loaded = sessionStorage.getItem('rag-save-loaded');
    if (loaded) { sessionStorage.removeItem('rag-save-loaded'); setTimeout(() => toast('세이브를 불러왔어요 · ' + loaded + ' · 처음 화면에서 이어하기를 누르세요'), 600); }
  }

  window.SAVEFILE = { current, label, link, code: (save = current()) => pack(save), fromLink, apply, open };
})();
