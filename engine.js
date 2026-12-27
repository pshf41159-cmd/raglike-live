// 화면, 로더, 소리, 입력 잠금, 상태 우선순위처럼 모든 장면이 함께 쓰는 기반. game-config.js 다음에 읽는다.
(function (root) {
'use strict';
const C = typeof module !== 'undefined' ? require('./game-config.js').GAME_CONFIG : root.GAME_CONFIG;
const E = C.engine;

// ---------- 그림 로더 ----------
// 없는 그림은 정확한 경로를 한 번만 알리고, 그 그림을 쓰는 칸만 건너뛴다.
// 인터넷으로 받다가 끊긴 그림은 조금 뒤 두 번 더 불러 본다.
const images = new Map(), missing = new Set(), RETRY = [700, 2500];
function warnOnce(path) {
  if (missing.has(path)) return;
  missing.add(path);
  console.warn('에셋 없음: ' + path);
}
function loadImage(path) {
  let image = images.get(path);
  if (!image) {
    let tries = 0;
    image = new Image();
    image.onerror = () => {
      if (tries === RETRY.length) { warnOnce(path); return; }
      setTimeout(() => { image.src = path + '?again=' + tries; }, RETRY[tries++]);
    };
    images.set(path, image);
    image.src = path;
  }
  return image;
}
// 지금까지 부른 그림 가운데 얼마나 왔는지(0~1)
function arrived() {
  let done = 0;
  for (const image of images.values()) if (image.complete) done++;
  return images.size ? done / images.size : 0;
}
const isReady = image => !!image && image.complete && image.naturalWidth > 0;

// 핵심 시트를 모두 읽었거나 제한 시간이 지나면 첫 화면을 연다.
function createGate(settled) {
  const from = performance.now();
  let open = false;
  return now => {
    if (!open && (settled() || now - from >= E.preloadMs)) open = true;
    return open;
  };
}

// ---------- 상태 우선순위 ----------
// 앞에 있을수록 먼저다. 이동 입력은 각성, 피격, 빈틈, 대공격을 끊지 못한다.
const STATE_PRIORITY = ['dead','phase2_awaken','dodge','hit','recovery_groggy','joint_attack','swing_active','windup','walk','idle'];
const rank = Object.fromEntries(STATE_PRIORITY.map((name, i) => [name, i]));
// 후보는 [우선순위 이름, 실행 함수]. 조건이 맞은 것 가운데 가장 높은 하나만 고른다.
function pickState(candidates) {
  let best = null;
  for (const item of candidates) {
    if (!item || !item[1]) continue;
    if (!best || rank[item[0]] < rank[best[0]]) best = item;
  }
  return best;
}

// ---------- 연속 충돌 ----------
// 두 틱 사이의 발 위치를 짧은 간격으로 나눠, 빠른 날이 상대를 건너뛰지 않게 한다.
function sweep(from, to, test) {
  const steps = Math.max(1, Math.ceil(Math.abs(to - from) / E.sweepStep));
  for (let i = 1; i <= steps; i++) {
    const hit = test(from + (to - from) * i / steps);
    if (hit) return hit;
  }
  return null;
}

// ---------- 효과음 ----------
// 파일이 있으면 파일을, 없으면 부른 쪽의 합성음을 쓴다. 재생했을 때만 true를 돌려준다.
function createSfx(manifest, context, muted, master = () => 1) {
  const banks = new Map(), lastAt = new Map();
  let unlocked = false;
  function load(name) {
    if (banks.has(name)) return banks.get(name);
    const spec = manifest[name], bank = { spec, buffer: null, element: null, failed: false };
    banks.set(name, bank);
    const useElement = () => {
      const element = new Audio();
      element.preload = 'auto';
      element.oncanplaythrough = () => { bank.element = element; };
      element.onerror = () => { bank.failed = true; warnOnce(spec.file); };
      element.src = spec.file;
    };
    fetch(spec.file)
      .then(reply => { if (!reply.ok) throw new Error(String(reply.status)); return reply.arrayBuffer(); })
      .then(data => context().decodeAudioData(data))
      .then(buffer => { bank.buffer = buffer; })
      .catch(useElement);
    return bank;
  }
  function unlock() {
    if (unlocked || !context()) return;
    unlocked = true;
    for (const name in manifest) load(name);
  }
  function play(name, gain = 1) {
    const audio = context(), bank = banks.get(name) || unlocked && manifest[name] && load(name);      // 나중에 더해진 소리는 처음 찾을 때 읽는다
    if (!bank || bank.failed || !audio) return false;
    if (!bank.buffer && !bank.element) return false;
    const { volume, pitch, cooldownMs } = bank.spec, now = performance.now();
    // 같은 소리가 한순간에 겹쳐 뭉개지지 않게 한다.
    if (now - (lastAt.get(name) ?? -Infinity) < cooldownMs) return true;
    lastAt.set(name, now);
    const loud = volume * gain * master();
    if (muted() || loud <= 0) return true;
    const rate = 1 + (Math.random() * 2 - 1) * pitch;
    if (bank.buffer) {
      const source = audio.createBufferSource(), level = audio.createGain();
      source.buffer = bank.buffer;
      source.playbackRate.value = rate;
      level.gain.value = loud;
      source.connect(level).connect(audio.destination);
      source.start();
    } else {
      const voice = bank.element.cloneNode();
      voice.volume = Math.min(1, loud);
      voice.preservesPitch = false;
      voice.playbackRate = rate;
      voice.play().catch(() => {});
    }
    return true;
  }
  return { unlock, play };
}

// ---------- 입력 잠금 ----------
// 각성, 클리어, 계약 카드, 사망 직후에는 누르고 있던 손이 다음 선택까지 넘어가지 않는다.
function createLock() {
  let until = 0, last = '';
  return {
    watch(signature, guarded) {
      if (signature === last) return;
      last = signature;
      if (guarded) until = performance.now() + E.inputLockMs;
    },
    get active() { return performance.now() < until; }
  };
}

// ---------- 이펙트 상한 ----------
// 만료된 것은 바로 버리고, 넘치면 오래된 파편과 숫자부터 회수한다.
let numberSlot = 0;
const KEEP = new Set(['banner','cine','cutin','donation','donate','bottle','maulSwap','ragLayer']);
function trimFx(list) {
  let numbers = 0, effects = 0, write = list.length;
  for (let read = list.length - 1; read >= 0; read--) {
    const e = list[read];
    if (!(e.t > 0)) continue;
    // 피해 숫자만 번갈아 벌린다. 대사는 제자리에 둔다.
    if (e.type === 'num' && e.slot === undefined) {
      const number = /^-?\d+$/.test(e.text);
      if (!number) {   // 새 대사는 이미 떠 있는 대사 위로 올린다
        const reach = o => (String(o.text).length + String(e.text).length) * 5.5;
        for (let i = 0; i < 4 && list.some(o => o !== e && o.type === 'num' && o.t > 0 && o.slot === 0 && Math.abs(o.x - e.x) < reach(o) && Math.abs(o.y - e.y) < 14); i++) e.y -= 15;
      }
      e.slot = number ? ++numberSlot % 15 : 0;
    }
    if (e.type === 'num') { if (++numbers > E.maxNumbers) continue; }
    else if (!KEEP.has(e.type) && ++effects > E.maxFx) continue;
    list[--write] = e;
  }
  if (write) list.splice(0, write);
  return list;
}

const ENGINE = { loadImage, isReady, arrived, createGate, STATE_PRIORITY, pickState, sweep, createSfx, createLock, trimFx,
  paths: () => [...images.keys()] };                       // 지금까지 부른 그림의 주소. 방청객 화면이 미리 받아 두는 데 쓴다
if (typeof module !== 'undefined') module.exports = ENGINE;
else root.ENGINE = ENGINE;
})(this);
