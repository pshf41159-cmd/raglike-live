// 라그 스킨 자동 적용. assets/skins/ 에 PNG를 넣으면 켜 둔 게임에 바로 반영됩니다.
// 우선순위: <해머id>.png > all.png > 기본 그림(assets/rag/<해머id>.png)
(function () {
'use strict';
const NAMES = Object.keys(window.DATA.HAMMERS).concat('all');
const DEFAULT = { cols: 5, rows: 6, width: 100, height: 88, footX: 47, footY: 77, frames: null };
const CHECK_MS = 2500;
// 그림을 고치는 동안만 주소에 ?dev 를 붙여 자동 반영을 켭니다(평소엔 큰 그림을 계속 받지 않게).
const DEV = /[?&]dev\b/.test(location.search);
const slots = {};
let message = '', messageUntil = 0, booted = false;

function notice(text) { if (!booted) return; message = text; messageUntil = Date.now() + 4000; }
function layoutOf(name) {
  return Object.assign({}, DEFAULT, (window.RAG_SKIN_LAYOUT || {})[name]);
}

function check(name) {
  const slot = slots[name] || (slots[name] = { image: null, loading: false, misses: 0, bad: '' });
  if (slot.loading) return;
  slot.loading = true;
  const next = new Image();
  next.onload = () => {
    slot.loading = false;
    slot.misses = 0;
    const { cols, rows } = layoutOf(name);
    const size = next.naturalWidth + 'x' + next.naturalHeight;
    // 칸이 정수로 안 나뉘면 어긋나 보이므로 적용하지 않고 알려 줍니다.
    if (next.naturalWidth % cols || next.naturalHeight % rows) {
      if (slot.bad !== size) notice(name + '.png 크기 ' + size + ' 는 ' + cols + 'x' + rows + ' 칸으로 안 나뉘어요');
      slot.bad = size;
      return;
    }
    slot.bad = '';
    if (!slot.image) notice('스킨 적용: ' + name + '.png (' + size + ')');
    slot.image = next;
  };
  next.onerror = () => {
    slot.loading = false;
    // 저장 중인 파일은 잠깐 못 읽을 수 있어, 연속 두 번 실패해야 뺍니다.
    if (slot.image && ++slot.misses >= 2) { slot.image = null; notice('스킨 해제: ' + name + '.png'); }
  };
  next.src = 'assets/skins/' + name + '.png?v=' + Date.now();
}

const checkAll = () => NAMES.forEach(check);
checkAll();
// 처음 불러올 때는 알리지 않습니다. 그 뒤 바뀐 것만 알려 줍니다.
setTimeout(() => { booted = true; }, CHECK_MS);
if (DEV) setInterval(() => { if (!document.hidden) checkAll(); }, CHECK_MS);

window.SKINS = {
  pick(hammerId) {
    for (const name of [hammerId, 'all']) {
      if (slots[name] && slots[name].image) return { image: slots[name].image, layout: layoutOf(name), own: name === hammerId };
    }
    return null;
  },
  message: () => (Date.now() < messageUntil ? message : ''),
};
})();
