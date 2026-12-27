/* 방송을 껐다 켜도 남는 것. 구독자, 방송실 물건, 가 본 장, 나를 이긴 추랑이, 본 엔딩, 설정.
   한 판 안의 상태는 G.run에 있고 여기에는 두지 않는다. */
(function () {
'use strict';
const S = window.DATA.SHOW, KEY = 'rag-remix-show';
const blank = () => ({
  subs: 0, runs: 0, wins: 0, far: 0, killer: null, vods: [],
  best: { mails: 0, viewers: 0, hits: 0 },
  ends: {}, tale: {}, crown: 0,        // 본 엔딩, 이야기에서 남은 것, 마지막 보스를 이긴 횟수
  crownKit: null,                      // 마지막 보스 앞에 들고 갔던 장비
  mini: {},                            // 미니게임마다 최고 점수와 별
  next: { count: 0, house: null, patch: false, told: false },      // 옆방: 벽을 뚫은 횟수, 다음 방송에 올 집, 방송실 벽지, 첫 다시보기 제목을 썼는지
  opts: { bgm: .8, sfx: 1, shake: 1, slow: true },
});
const read = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { return null; } };

function load() {
  const base = blank(), old = read(KEY);
  if (old && typeof old === 'object' && !Array.isArray(old)) {
    const data = { ...base, ...old, best: { ...base.best, ...old.best }, opts: { ...base.opts, ...old.opts } };
    if (!Number.isFinite(data.subs)) data.subs = 0;
    if (!Array.isArray(data.vods)) data.vods = [];
    for (const key of ['ends', 'tale', 'mini']) if (!data[key] || typeof data[key] !== 'object') data[key] = {};
    data.next = { ...base.next, ...(old.next && typeof old.next === 'object' ? old.next : null) };
    return data;
  }
  // 예전부터 하던 사람은 그동안의 기록만큼 구독자를 안고 시작한다.
  const best = read('rag-remix-best'), chapter = read('rag-remix-chapter');
  if (best && typeof best === 'object') {
    base.subs = Math.min(2400, (best.wins || 0) * 900 + (best.bosses?.length || 0) * 110 + Math.round((best.viewers || 0) / 5));
    base.wins = best.wins || 0; base.runs = 1;
    base.best.viewers = best.viewers || 0; base.best.hits = best.hits || 0;
  }
  if (chapter && Number.isInteger(chapter.chapter)) base.far = chapter.chapter;
  return base;
}
const data = load();

window.SHOW_SAVE = {
  data,
  store() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* 저장 실패는 무시 */ } },
  has(id) { const u = S.UNLOCKS.find(o => o.id === id); return !!u && data.subs >= u.need; },
  // 다음에 열릴 물건과, 지금까지 온 만큼(0~1)
  next(subs = data.subs) {
    const i = S.UNLOCKS.findIndex(o => subs < o.need);
    if (i < 0) return { item: null, from: 0, to: 0, k: 1 };
    const from = i ? S.UNLOCKS[i - 1].need : 0, to = S.UNLOCKS[i].need;
    return { item: S.UNLOCKS[i], from, to, k: (subs - from) / (to - from) };
  },
};
})();
