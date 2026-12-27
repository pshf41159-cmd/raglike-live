// 테스트창: 보스를 골라 바로 싸워 보는 시험 방. 본 게임(index.html)에는 영향이 없습니다.
// 새 보스는 data.js의 BOSSES에 test: true 로 넣으면 여기 '시험 중'에 나오고, CHAPTERS에 넣기 전까지 본 게임에는 안 나옵니다.
(function () {
  'use strict';
  const G = window.RAG, D = window.DATA;
  const $ = (id) => document.getElementById(id);
  const inGame = new Set(D.CHAPTERS.flatMap((c) => [].concat(c.boss).flat()));
  // 본 게임에서 이어 나오는 조는 테스트창에서도 이어 나옵니다.
  const teamOf = (key) => D.CHAPTERS.flatMap((c) => [].concat(c.boss)).find((t) => Array.isArray(t) && t[0] === key) || key;
  const groups = { '시험 중': [], '게임에 넣은 보스': [], '보관 중': [] };
  for (const [key, b] of Object.entries(D.BOSSES)) {
    if (key === 'report') continue;   // 그림이 없는 미완성분
    groups[b.test ? '시험 중' : inGame.has(key) ? '게임에 넣은 보스' : '보관 중'].push([key, b.name]);
  }
  for (const [label, list] of Object.entries(groups)) {
    if (!list.length) continue;
    const g = document.createElement('optgroup'); g.label = label;
    for (const [key, name] of list) g.appendChild(new Option(name, key));
    $('tr-boss').appendChild(g);
  }
  // 싸우지 않는 미니게임 열둘. 고르면 바로 시작하고, 끝나면 같은 놀이를 다시 한다.
  const games = document.createElement('optgroup'); games.label = '미니게임';
  for (const [id, r] of Object.entries(D.STORY.ROOMS)) games.appendChild(new Option(id[1] + '장 ' + r.name, 'game:' + id));
  $('tr-boss').appendChild(games);
  // 옆방에서 온 소파. 첫 방송에는 옆집만 오고, 나머지 넷은 지난 방송에 만난 집이 다시 올 때의 모습이다.
  const next = document.createElement('optgroup'); next.label = D.NEXT.TEXT.name;
  for (const [id, name] of Object.entries(D.NEXT.TEXT.houses)) next.appendChild(new Option(name, 'next:' + id));
  $('tr-boss').appendChild(next);
  // 엔딩과 이야기 장면. 조건을 채우지 않아도 볼 수 있고, 한 장면이 끝나면 다음 장면이 이어진다. 본편의 기록은 건드리지 않는다.
  const tales = document.createElement('optgroup'); tales.label = '엔딩과 이야기';
  D.STORY.ENDINGS.forEach((e, i) => tales.appendChild(new Option('엔딩 ' + (i + 1) + ' ' + e.name, 'tale:' + e.id)));
  for (const id of Object.keys(D.STORY.SCENES)) if (id[0] === 'c') tales.appendChild(new Option(id === 'crown_open' ? '숨은 보스 앞' : id === 'crown_end' ? '숨은 보스 뒤' : id[1] + '장 ' + (id.endsWith('open') ? '여는 장면' : '닫는 장면'), 'tale:' + id));
  $('tr-boss').appendChild(tales);
  for (const [id, h] of Object.entries(D.HAMMERS)) $('tr-hammer').appendChild(new Option(h.name, id));
  D.CHAPTERS.forEach((c, i) => $('tr-chapter').appendChild(new Option(c.hidden ? c.name : (i + 1) + '장 ' + c.name, i)));
  const ACT_BOSS = { gambler: window.GAMBLER, gamer: window.GAMER, circus: window.CIRCUS, magician: window.MAGICIAN, sns: window.SNS, wilds: window.WILDS, bard: window.BARD, sponsor: window.SPONSOR_BOSS };   // 막을 고를 수 있는 보스
  function fillActs() {
    const def = $('tr-boss').value === 'wilds' ? window.WILDS_HUNT : D.BOSSES[$('tr-boss').value]?.duel ? window.CHAPTER_DUEL : ACT_BOSS[$('tr-boss').value], sel = $('tr-act'), keep = sel.value;
    sel.textContent = '';
    if (def) def.ACTS.forEach((a, i) => sel.appendChild(new Option(a.name, i)));
    if (def && keep && keep < def.ACTS.length) sel.value = keep;
    $('tr-act-label').hidden = !def;
  }

  // 고른 것은 새로고침해도 남겨 둡니다.
  const saved = JSON.parse(sessionStorage.getItem('testroom') || '{}');
  $('tr-chapter').value = D.CHAPTERS[saved.chapter] ? saved.chapter : 0;
  for (const id of ['tr-boss', 'tr-hammer']) if (saved[id] && [...$(id).options].some((o) => o.value === saved[id])) $(id).value = saved[id];
  for (const id of ['tr-god', 'tr-skip']) if (saved[id] !== undefined) $(id).checked = saved[id];
  fillActs();
  if (saved.act && $('tr-act').querySelector('option[value="' + saved.act + '"]')) $('tr-act').value = saved.act;
  const remember = () => sessionStorage.setItem('testroom', JSON.stringify({ chapter: $('tr-chapter').value, 'tr-boss': $('tr-boss').value, 'tr-hammer': $('tr-hammer').value, 'tr-god': $('tr-god').checked, 'tr-skip': $('tr-skip').checked, act: $('tr-act').value }));

  // 시험방 전용. 본편에서 쓰는 팩토리와 전투 입력은 그대로 두고 이 방의 인스턴스만 다룬다.
  // 규칙은 wilds-hunt.js, 그림·소리는 wilds-hunt-view.js. 본편과 같은 사냥을 쓰고 장면 바로 가기만 별도로 둔다.
  const asked = location.hash.slice(1);
  if (asked === 'wilds' || D.BOSSES[asked]?.duel) {
    $('tr-boss').value = asked; fillActs(); $('tr-act').value = '0';
    $('tr-chapter').value = D.CHAPTERS.findIndex(c => [].concat(c.boss).flat().includes(asked));
  }
  const scene = ['tale:' + asked, 'game:' + asked, 'next:' + asked].find(v => [...$('tr-boss').options].some(o => o.value === v));   // 주소 끝에 #e3, #c2_open처럼 적으면 그 장면부터
  if (scene) $('tr-boss').value = scene;
  // 다른 보스로 돌아가면 원래 무적 설정을 돌려준다.
  let inHunt = false, previousGod, huntGod = false;
  const huntLike = key => key === 'wilds' || !!D.BOSSES[key]?.duel;   // 와일즈와 2~6장 보스는 무적을 끄고 싸운다
  const huntFooter = document.querySelectorAll('footer')[0];
  const previousFooter = huntFooter?.hidden;
  window.addEventListener('keydown', e => {
    if (inHunt && e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) $('tr-act').value = $('tr-boss').value === 'wilds' ? '0' : $('tr-act').value === '0' ? '1' : $('tr-act').value;   // 새 보스는 다시 할 때 등장 장면을 건너뛴다
  });
  $('tr-boss').addEventListener('change', () => {
    if (inHunt || huntLike($('tr-boss').value)) $('tr-act').selectedIndex = 0;
    const home = D.CHAPTERS.findIndex(c => [].concat(c.boss).flat().includes($('tr-boss').value));
    if (home >= 0) $('tr-chapter').value = home;   // 제 장의 배경과 음악으로 싸운다
    if (inHunt && !huntLike($('tr-boss').value)) {
      huntGod = $('tr-god').checked; $('tr-god').checked = previousGod; inHunt = false;
      if (huntFooter) huntFooter.hidden = previousFooter;
    }
  });
  const resetHunt = window.WILDS_HUNT.install(G);
  window.WILDS_HUNT_VIEW.install(G);
  window.CHAPTER_ROOMS.install(G, Math.random);
  window.SHOW_RUN.install(G, Math.random);
  window.STORY_RUN.install(G, Math.random);
  window.STORY_GATES.install(G, Math.random);
  window.STORY_ROOMS.install(G, Math.random);
  window.NEXT_RUN.install(G, Math.random);
  window.STORY_VIEW.install(G);
  window.NEXT_VIEW.install(G);
  window.CHAPTER_DUEL.install(G, Math.random);
  window.CHAPTER_VIEW.install(G);
  window.LAST_VIEW.install(G);
  window.SHOW_UI.install(G);
  window.SHOW_HUD.install(G);
  window.SHOW_PAD.install(G);
  let ended = 0;
  function begin() {
    remember(); ended = 0; G.paused = false;   // 멈춘 채 다시 시작해도 바로 움직인다
    const key = $('tr-boss').value, ch = +$('tr-chapter').value;
    if (key.startsWith('game:')) { $('tr-chapter').value = +key[6] - 1; $('tr-act-label').hidden = true; G.tale.arcade(key.slice(5), () => begin()); return; }
    if (key.startsWith('next:')) {
      $('tr-act-label').hidden = true;
      G.openPick(); G.start($('tr-hammer').value); G.advanceTalk(true); G.chapter = ch;
      G.next.practice(key.slice(5));
      return;
    }
    if (key.startsWith('tale:')) {
      const id = key.slice(5), all = [...tales.children], at = all.findIndex(o => o.value === key);
      if (/^c\d/.test(id)) $('tr-chapter').value = +id[1] - 1;
      $('tr-act-label').hidden = true;
      G.openPick(); G.start($('tr-hammer').value); G.chapter = +$('tr-chapter').value;
      G.tale.play(id, () => { $('tr-boss').value = all[(at + 1) % all.length].value; begin(); });
      return;
    }
    if (!D.TALK[key]) D.TALK[key] = [[D.BOSSES[key].name, '…']];
    G.openPick(); G.start($('tr-hammer').value); G.advanceTalk(true);
    G.duelJump = D.BOSSES[key].duel ? +$('tr-act').value || ($('tr-skip').checked ? 1 : 0) : 0;
    const keep = D.CHAPTERS[ch].boss;
    D.CHAPTERS[ch].boss = [teamOf(key)];
    G.chapter = ch; G.room = D.ROOMS_PER_CHAPTER; G.foes = [];
    G.debug.enterRoom();
    D.CHAPTERS[ch].boss = keep;
    fillActs();
    if ($('tr-skip').checked) { G.skipScene(); G.advanceTalk(true); }
    if (D.BOSSES[key].duel) {
      if (huntFooter) huntFooter.hidden = true;
      if (!inHunt) { previousGod = $('tr-god').checked; $('tr-god').checked = huntGod; inHunt = true; }
      return;
    }
    if (key === 'wilds') {
      // 처음부터 입장할 때는 본편과 동일한 계약 선택을 거친다.
      if (huntFooter) huntFooter.hidden = true;
      if (!inHunt) { previousGod = $('tr-god').checked; $('tr-god').checked = huntGod; inHunt = true; }
      G.skipScene(); G.advanceTalk(true);
      const jump = +$('tr-act').value;
      if (jump) G.wilds.jump(jump);
      else { resetHunt(); G.offerContract(true); }
      if (jump === 22 || jump === 23) $('tr-act').value = '0';  // 전리품·정산 미리보기 뒤 처음부터 다시 도전
      return;
    }
    if (ACT_BOSS[key] && +$('tr-act').value) { G.advanceTalk(true); G[key].jump(+$('tr-act').value); }
    else if (key === 'sponsor' && $('tr-skip').checked) { G.step(window.SIM.NO_INPUT); G.sponsor.jump(1); }   // 개막 건너뛰기
    else if (key === 'magician' && $('tr-skip').checked) { G.step(window.SIM.NO_INPUT); G.magician.jump(1); }
    else if (key === 'bard' && $('tr-skip').checked) { G.step(window.SIM.NO_INPUT); G.bard.jump(1); }
    else if (key === 'gamer' && $('tr-skip').checked) { G.step(window.SIM.NO_INPUT); G.gamer.jump(1); }
    else if (key === 'gambler' && $('tr-skip').checked) { G.step(window.SIM.NO_INPUT); G.gambler.jump(1); }
  }
  $('tr-start').onclick = begin;
  $('tr-half').onclick = () => { const b = G.foes.find((f) => f.boss && f.hp > 0); if (b) { G.voted = true; b.hp = Math.min(b.hp, Math.floor(b.max * 0.49)); } };
  for (const id of ['tr-boss', 'tr-hammer', 'tr-chapter', 'tr-act']) $(id).onchange = () => { $(id).blur(); begin(); };
  for (const id of ['tr-god', 'tr-skip']) $(id).onchange = () => { $(id).blur(); remember(); };
  // 버튼에 초점이 남으면 Space(점프)가 버튼을 다시 누르므로, 초점을 주지 않습니다.
  for (const b of document.querySelectorAll('#tr button')) b.addEventListener('mousedown', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && !e.repeat && !G.inputLocked) begin(); });

  setInterval(() => {
    if (!G.player || G.practiceContract || (G.wx && G.wx.hunt && !G.wx.duel && G.wx.ending)) return;  // 정산서는 R을 누를 때까지 유지
    if ($('tr-god').checked && G.state === 'play') G.player.hp = G.player.max;
    // 보스를 잡으면 보상 화면 대신 같은 보스로 다시 시작합니다.
    if (G.state === 'reward' || G.state === 'win') { if (++ended > ($('tr-boss').value.startsWith('next:') ? 150 : 30)) begin(); }   // 옆방은 무엇을 빌렸는지 볼 틈을 둔다
  }, 40);
  begin();
})();
