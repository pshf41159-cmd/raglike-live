// 화면, 소리, 입력. 규칙은 sim.js에만 있습니다.
(function () {
'use strict';
const { HAMMERS, RELICS, BOSSES, CHAPTERS, ROOMS_PER_CHAPTER, GROUND, FOES, DONOR } = window.DATA;
const W = 640, H = 360;
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const ui = document.getElementById('ui');
const G = window.SIM.createGame();

// ---------- 그림 ----------
const images = {};
function img(path) {
  if (!images[path]) { images[path] = new Image(); images[path].src = 'assets/' + path + '.png'; }
  return images[path];
}
img('fx/donate-alert'); img('fx/bottle-giant');
for (const id of ['blade', 'reed', 'storm', 'bastion']) img('rag/' + id); // 옛 그림은 원래 네 해머만 있음
for (const art of ['guard', 'runner', 'bow', 'bomber', 'pillow', 'dusk', 'roller', 'warden-wall', 'boss', 'churang', 'bigsword', 'parcel', 'sound', 'mega', 'hose', 'editor', 'fish', 'shieldy', 'rider', 'ringlight', 'medic', 'sluice', 'cam', 'dawn', 'tower', 'glow', 'coin', 'pop', 'mic', 'sub', 'sun', 'cotton', 'aud', 'thumb', 'gold', 'subbtn', 'bell', 'glitch', 'party', 'ramen', 'bard', 'slate', 'laser', 'caption', 'balloon', 'roulette', 'zzz', 'fanart', 'caller', 'blink', 'mage', 'donor', 'titan', 'sponsor', 'bystander', 'critic']) for (const s of ['normal', 'tell', 'down']) img('foes/' + art + '-' + s);
// 전용 피격 그림이 있는 적만. 없는 적은 평상시 그림을 젖혀서 씁니다.
const HAS_HURT = ['guard', 'runner', 'bow', 'bomber', 'pillow', 'dusk', 'roller', 'churang', 'warden-wall', 'boss', 'bigsword', 'parcel', 'sound', 'hose', 'editor', 'fish', 'rider', 'ringlight', 'sluice', 'dawn', 'tower', 'coin', 'pop', 'sub', 'sun', 'aud', 'thumb', 'subbtn', 'glitch', 'ramen', 'mega', 'medic', 'cam', 'glow', 'mic', 'cotton', 'shieldy', 'bell', 'slate', 'laser', 'caption', 'balloon', 'roulette', 'zzz', 'fanart', 'caller', 'blink', 'mage', 'donor', 'titan', 'sponsor', 'bystander', 'critic', 'gambler', 'gamer', 'circus', 'magician'];
for (const bg of ['circus', 'night']) img('bg/' + bg); for (const pose of ['bow', 'kick', 'roll', 'cheer', 'balance', 'cling', 'throw', 'clap', 'fall', 'down']) img('foes/circus-' + pose);
for (const n of ['stand', 'toss', 'kick', 'link', 'flat', 'pull']) img('foes/cch-' + n); for (const n of ['hat', 'ball', 'barrel', 'base', 'bike', 'staff']) img('foes/ccp-' + n);
img('bg/theater'); img('bg/backstage');
for (const n of ['normal', 'show', 'bow', 'tell', 'hurt', 'down', 'throw', 'yank', 'snap', 'flat', 'wet', 'cling']) img('foes/magician-' + n);
for (const n of ['mgh-bunny', 'mgh-squash', 'mgh-leap', 'mgh-crew', 'mgh-fan', 'mgh-fanbig', 'mgp-hat', 'mgp-coin', 'mgp-dove1', 'mgp-dove2', 'mgp-card', 'mgp-watch']) img('foes/' + n);
img('foes/gamer-sit'); img('cut/gamer-face');
for (const art of HAS_HURT) img('foes/' + art + '-hurt');
for (const bg of ['gate', 'locks', 'studio', 'roof', 'hub']) img('bg/' + bg);

const ready = (i) => i.complete && i.naturalWidth > 0;

// ---------- 소리 ----------
let audio = null, muted = false;
try { muted = localStorage.getItem('rag-remix-muted') === '1'; G.hard = localStorage.getItem('rag-remix-hard') === '1'; } catch (e) { /* 저장소를 못 쓰면 기본값 */ }
// 고인물 모드 켜고 끄기(시작·선택 화면에서만. 결과 화면을 다시 그리면 기록이 두 번 남습니다).
function toggleHard() {
  if (!['title', 'pick'].includes(G.state)) return;
  G.hard = !G.hard;
  try { localStorage.setItem('rag-remix-hard', G.hard ? '1' : '0'); } catch (e) { /* 무시 */ }
  shownKey = '';
}
function tone(freq, dur, type, vol, slide, delay) {
  if (muted || !audio) return;
  const t = audio.currentTime + (delay || 0);
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + dur);
}
// ---------- 배경음악 ----------
// 곡과 악기는 music.js에 있고, 여기서는 지금 어느 곡을 틀지만 정합니다.
// 장마다 방 세 곳이 서로 다른 곡입니다.
const BGM_FOR_CHAPTER = [['gate', 'gate2', 'gate3'], ['locks', 'locks2', 'locks3'], ['studio', 'studio2', 'studio3'], ['roof', 'roof2', 'roof3']];
const BOSS_SONG = { sponsor: 'sponsor', circus: 'circus', gambler: 'gambler', gamer: 'gamer', sns: 'sns1', magician: 'magician', wilds: 'hunt' };
// 후원 추랑이: 화면 조작형 새 판의 개막 '준비 중'과 잔액 정산 때는 곡이 멎습니다.
let bgmGain = null, bgmSong = null, bgmPlayer = null;
function updateBgm() {
  if (G.bgmOff) return;   // 생방송 이벤트가 따로 곡을 트는 동안
  if (!audio) return;
  if (!bgmGain) { bgmGain = audio.createGain(); bgmGain.connect(audio.destination); }
  bgmGain.gain.value = muted ? 0 : 0.32;   // 효과음이 묻히지 않는 크기
  const playing = G.state === 'play' || G.state === 'talk' || G.state === 'scene' || G.state === 'reward' || G.state === 'vote';
  const boss = G.player && G.foes.find((f) => f.boss);
  let want = !G.player ? 'gate' : !playing ? null : G.isBossRoom() ? (boss ? BOSS_SONG[boss.kind] || 'boss' : 'boss') : BGM_FOR_CHAPTER[G.chapter][G.room % 3];
  if (G.scene) want = G.scene.step === 'look' ? 'empty' : G.scene.step === 'fly' ? (G.scene.t < 66 ? null : 'sponsor') : 'sponsor';   // 후원이 날아오는 동안은 침묵
  if (G.cx && G.cx.song && want) want = G.cx.song;   // 서커스: 2페이즈 곡
  if (G.cx && G.cx.hush) want = null;   // 서커스: 박수와 북이 멎는 순간
  if (G.sp && G.sp.hush) want = null;
  if (G.sx && G.sx.song && want) want = G.sx.song;   // SNS: 생방송 곡
  if (G.sx && (G.sx.hush || G.sx.paused)) want = null;
  if (G.wx && G.wx.song && want) want = G.wx.song;   // 와일즈: 고기 굽기 곡·폭풍 곡
  if (G.wx && G.wx.hush) want = null;
  if (boss && boss.kind === 'bard') want = null;   // 음유시인: 곡을 박자에 맞춰 bard-view.js가 직접 연주
  if (G.mg && G.mg.hush) want = null;
  if (want !== bgmSong) {
    if (bgmPlayer) bgmPlayer.stop();
    bgmSong = want;
    bgmPlayer = want === 'magician' ? window.MAGICIAN_VIEW.player(audio, bgmGain, G) : want ? window.MUSIC.player(audio, bgmGain, want) : null;
  }
  if (!bgmPlayer || muted) return;
  const rage = !!(boss && boss.hp < boss.max / 2 && G.state !== 'scene');
  bgmPlayer.pump(0.15, (G.hype > 0 ? 1.15 : 1) * (rage ? 1.07 : 1), rage);
}

const SOUNDS = {
  gamer: (e) => { if (window.GAMER_VIEW) window.GAMER_VIEW.sound(e, G, audio, muted); },
  gambler: (e) => { if (window.GAMBLER_VIEW) window.GAMBLER_VIEW.sound(e, G, audio, muted); },
  sponsor: (e) => { if (window.SPONSOR_VIEW) window.SPONSOR_VIEW.sound(e, G, audio, muted); },
  sns: (e) => { if (window.SNS_VIEW) window.SNS_VIEW.sound(e, G, audio, muted); },
  wilds: (e) => { if (window.WILDS_VIEW) window.WILDS_VIEW.sound(e, G, audio, muted); },
  circus: (e) => { if (window.CIRCUS_VIEW && window.CIRCUS_VIEW.sound) window.CIRCUS_VIEW.sound(e, G, audio, muted); },
  magician: (e) => { if (window.MAGICIAN_VIEW) window.MAGICIAN_VIEW.sound(e, G, audio, muted); },
  bard: (e) => { if (window.BARD_VIEW) window.BARD_VIEW.sound(e, G, audio, muted); },
  just: () => { tone(1760, 0.08, 'triangle', 0.07, 0.5); tone(2637, 0.18, 'sine', 0.05, 0.7, 0.05); },
  super: () => { tone(880, 0.12, 'square', 0.08, 0.5); tone(55, 0.6, 'sawtooth', 0.12, 0.6, 0.05); tone(1320, 0.3, 'triangle', 0.06, 0.4, 0.1); },
  mission: () => { tone(659, 0.1, 'triangle', 0.07, 1); tone(880, 0.1, 'triangle', 0.07, 1, 0.08); tone(1175, 0.25, 'triangle', 0.07, 1, 0.16); },
  donate: () => { tone(988, 0.08, 'square', 0.05, 1); tone(1318, 0.18, 'square', 0.05, 1, 0.07); },
  vote: () => { tone(523, 0.12, 'triangle', 0.07, 1); tone(392, 0.2, 'triangle', 0.07, 1, 0.1); },
  // 와일즈 추랑이
  clank: () => { tone(196, 0.09, 'square', 0.11, 0.6); tone(1480, 0.14, 'triangle', 0.07, 0.9, 0.03); },
  lock: () => { for (let i = 0; i < 6; i++) tone(1200 + i * 190, 0.04, 'square', 0.035, 1, i * 0.055); },
  scratch: () => { for (let i = 0; i < 5; i++) tone(2400 + (i % 2) * 700, 0.02, 'sawtooth', 0.02, 0.8, i * 0.022); },
  sizzle: () => { for (let i = 0; i < 10; i++) tone(3500 + Math.random() * 3500, 0.05, 'square', 0.006, 0.7, i * 0.02); },
  fizz: () => { for (let i = 0; i < 12; i++) tone(900 + i * 260, 0.05, 'sawtooth', 0.025, 1.4, i * 0.012); },
  thunder: () => { tone(60, 0.6, 'sawtooth', 0.16, 0.5); for (let i = 0; i < 10; i++) tone(400 + Math.random() * 2600, 0.08, 'square', 0.014, 0.4, i * 0.018); },
  drip: () => tone(1900, 0.03, 'sine', 0.025, 0.5),
  // SNS 추랑이
  shutter: () => { tone(2400, 0.03, 'square', 0.06, 0.4); tone(900, 0.05, 'square', 0.05, 0.5, 0.05); },
  focus: () => { tone(1568, 0.05, 'sine', 0.07); tone(2093, 0.08, 'sine', 0.06, 1, 0.07); },
  ding: () => { tone(1760, 0.12, 'sine', 0.05); tone(2637, 0.2, 'sine', 0.035, 1, 0.05); },
  like: () => { tone(120, 0.18, 'sine', 0.16, 0.6); tone(95, 0.24, 'sine', 0.14, 0.6, 0.2); },
  slap: () => { tone(220, 0.07, 'square', 0.09, 0.35); tone(1100, 0.04, 'triangle', 0.05, 0.4); },
  thud: () => tone(70, 0.3, 'sine', 0.18, 0.5),
  rip: () => { for (let i = 0; i < 9; i++) tone(2000 - i * 160, 0.03, 'sawtooth', 0.03, 0.6, i * 0.015); },
  bonk: () => { tone(330, 0.14, 'square', 0.09, 0.5); tone(660, 0.3, 'triangle', 0.07, 0.95, 0.02); },
  tap: () => tone(1400, 0.035, 'sine', 0.06, 0.7),
  swell: () => tone(200, 0.28, 'sine', 0.08, 2.4),
  squish: () => tone(420, 0.14, 'sine', 0.09, 0.35),
  boing: () => { tone(180, 0.2, 'triangle', 0.09, 2.6); tone(360, 0.12, 'sine', 0.05, 1.8, 0.05); },
  click: () => tone(1900, 0.03, 'square', 0.05, 0.6),
  swipe: () => tone(1500, 0.14, 'triangle', 0.05, 0.3),
  crumple: () => { for (let i = 0; i < 10; i++) tone(500 + Math.random() * 900, 0.025, 'square', 0.02, 0.6, i * 0.018); },
  clapp: () => { tone(1500, 0.04, 'square', 0.07, 0.4); tone(2300, 0.03, 'square', 0.04, 0.5, 0.01); },
  rewind: () => { for (let i = 0; i < 8; i++) tone(500 + i * 190, 0.04, 'sawtooth', 0.025, 1.2, i * 0.022); },
  tag: () => { tone(880, 0.08, 'triangle', 0.07, 1.5); tone(1320, 0.14, 'triangle', 0.06, 1, 0.08); },
  glass: () => { for (let i = 0; i < 16; i++) tone(2600 + Math.random() * 4200, 0.12, 'triangle', 0.02, 0.7, i * 0.012); },
  paper: () => { for (let i = 0; i < 6; i++) tone(900 + i * 100, 0.04, 'triangle', 0.035, 0.6, i * 0.04); },
  encore: () => { tone(392, 0.12, 'triangle', 0.08, 1); tone(523, 0.12, 'triangle', 0.08, 1, 0.1); tone(659, 0.12, 'triangle', 0.08, 1, 0.2); tone(784, 0.4, 'triangle', 0.09, 1, 0.3); tone(1568, 0.5, 'sine', 0.04, 1, 0.3); },
  rage: () => { tone(110, 0.4, 'sawtooth', 0.1, 0.5); tone(82, 0.5, 'square', 0.08, 0.7, 0.1); },
  elite: () => { tone(196, 0.18, 'sawtooth', 0.06, 0.9); tone(147, 0.25, 'sawtooth', 0.05, 0.8, 0.12); },
  elitedown: () => { tone(523, 0.1, 'square', 0.06); tone(659, 0.1, 'square', 0.06, 1, 0.08); tone(784, 0.1, 'square', 0.06, 1, 0.16); tone(1047, 0.22, 'square', 0.06, 1, 0.24); },
  pad: () => { tone(330, 0.05, 'sine', 0.07, 2.2); tone(660, 0.12, 'sine', 0.05, 1.6, 0.04); },
  pogo: () => { tone(520, 0.06, 'square', 0.07, 1.6); tone(780, 0.1, 'triangle', 0.05, 1.4, 0.04); },
  bounce: () => { tone(70, 0.18, 'square', 0.1, 0.5); tone(180, 0.08, 'triangle', 0.06, 1.5, 0.05); },
  hits: () => { tone(660, 0.07, 'square', 0.06); tone(990, 0.07, 'square', 0.06, 1, 0.06); tone(1320, 0.16, 'square', 0.06, 1, 0.12); },
  swing: (e) => tone(e.heavy ? 160 : 240, 0.08, 'triangle', 0.05, 0.5),
  hit: (e) => tone(e.heavy ? 90 : 140, e.heavy ? 0.16 : 0.08, 'square', 0.09, 0.4),
  reflect: () => { tone(880, 0.09, 'square', 0.07); tone(1320, 0.14, 'square', 0.06, 1, 0.05); },
  hurt: () => tone(220, 0.25, 'sawtooth', 0.1, 0.3),
  jump: () => tone(300, 0.08, 'sine', 0.05, 1.8),
  dash: () => tone(500, 0.1, 'sine', 0.04, 0.4),
  swap: () => { tone(392, 0.1, 'triangle', 0.08); tone(587, 0.16, 'triangle', 0.08, 1, 0.06); },
  skill: () => tone(200, 0.18, 'sawtooth', 0.06, 2.2),
  bolt: () => tone(1500, 0.12, 'sawtooth', 0.06, 0.1),
  boom: () => tone(80, 0.25, 'square', 0.1, 0.5),
  shoot: () => tone(660, 0.09, 'sine', 0.06, 1.4),
  tell: () => tone(990, 0.12, 'triangle', 0.05),
  kill: () => tone(420, 0.1, 'triangle', 0.05, 0.5),
  block: () => tone(500, 0.2, 'triangle', 0.09),
  stagger: () => { tone(700, 0.2, 'triangle', 0.08, 0.6); tone(520, 0.3, 'triangle', 0.08, 0.6, 0.12); },
  bossdown: () => tone(160, 0.8, 'sawtooth', 0.1, 0.25),
  clear: () => [523, 659, 784].forEach((f, i) => tone(f, 0.2, 'triangle', 0.07, 1, i * 0.09)),
  win: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.08, 1, i * 0.14)),
  dead: () => [330, 262, 196].forEach((f, i) => tone(f, 0.35, 'triangle', 0.08, 1, i * 0.2)),
  select: () => tone(740, 0.1, 'triangle', 0.06, 1.3),
  bell: () => { tone(1568, 0.5, 'sine', 0.08); tone(2093, 0.35, 'sine', 0.04, 1, 0.02); },
  clang: () => { tone(523, 0.16, 'square', 0.06, 0.98); tone(1245, 0.28, 'triangle', 0.07, 0.99); },
  drum: () => tone(96, 0.22, 'sine', 0.18, 0.55),
  drumrip: () => { tone(64, 0.35, 'square', 0.13, 0.4); tone(180, 0.14, 'sawtooth', 0.08, 0.25); },
  applause: () => { for (let i = 0; i < 26; i++) tone(1800 + Math.random() * 2600, 0.03, 'square', 0.014, 0.5, i * 0.045 + Math.random() * 0.03); },
  room: () => {},
  // 서커스: 드럼롤·심벌즈·환호·들이켜는 숨·시동
  roll: () => { for (let i = 0; i < 4; i++) tone(170 + Math.random() * 30, 0.04, 'triangle', 0.06, 0.6, i * 0.035); },
  cymbal: () => { for (let i = 0; i < 14; i++) tone(3000 + Math.random() * 4000, 0.45, 'square', 0.008, 0.8, i * 0.004); },
  cheer: () => { for (let i = 0; i < 18; i++) tone(520 + Math.random() * 700, 0.14, 'sawtooth', 0.008, 1.3, i * 0.022 + Math.random() * 0.04); },
  gasp: () => tone(420, 0.35, 'sine', 0.07, 1.9),
  rev: () => { tone(58, 0.55, 'sawtooth', 0.12, 2.4); tone(87, 0.4, 'square', 0.05, 2.1, 0.05); },
};

// ---------- 입력 ----------
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down',
  Space: 'jump', ArrowUp: 'jump', KeyW: 'jump', KeyZ: 'attack', KeyJ: 'attack', KeyX: 'skill', KeyC: 'skill2',
  KeyV: 'swap', ControlLeft: 'dash', ControlRight: 'dash', KeyF: 'keyf',
};
const held = new Set();     // 지금 누르고 있는 키
const tapped = new Set();   // 마지막 프레임 뒤에 한 번이라도 눌린 동작
const blocked = new Set();  // 메뉴에서 눌러, 뗄 때까지 전투에 쓰지 않는 키
const MOVES = ['left', 'right', 'down'];
let paused = false;
// ---------- 마우스·터치(화면 안 좌표 640×360) ----------
const mouse = { x: 320, y: 180, down: false, wheel: 0 };
function mouseAt(e) {
  const r = cv.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) / r.width * W;
  mouse.y = (e.clientY - r.top) / r.height * H;
}
cv.style.touchAction = 'none';
cv.addEventListener('pointerdown', (e) => {
  if (e.button === 2) { mouseAt(e); mouse.right = true; return; }   // 와일즈: 누르는 동안 집중 모드
  if (e.button > 0) return;
  mouseAt(e);
  mouse.down = true;
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* 잡지 못해도 진행 */ }
  if (G.state === 'play' && !paused) tapped.add('click');
});
cv.addEventListener('pointermove', mouseAt);
cv.addEventListener('wheel', (e) => {
  if (G.state !== 'play' || !G.sp) return;
  e.preventDefault();
  mouse.wheel += Math.sign(e.deltaY);
}, { passive: false });
const mouseUp = (e) => { if (e && e.button === 2) mouse.right = false; else { mouse.down = false; if (!e || e.type !== 'pointerup') mouse.right = false; } };
cv.addEventListener('contextmenu', (e) => { if (G.wx) e.preventDefault(); });
// 왼쪽을 누른 채 오른쪽을 눌러도 알아채도록 단추 상태를 함께 봅니다.
cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') mouse.right = !!(e.buttons & 2); });
cv.addEventListener('mousedown', (e) => { if (e.button === 2) mouse.right = true; });
cv.addEventListener('mouseup', (e) => { if (e.button === 2) mouse.right = false; });
cv.addEventListener('pointerup', mouseUp);
cv.addEventListener('pointercancel', mouseUp);
window.addEventListener('blur', mouseUp);
function readInput() {
  const input = Object.assign({}, window.SIM.NO_INPUT);
  input.mouse = { x: mouse.x, y: mouse.y, down: mouse.down, click: tapped.has('click'), wheel: mouse.wheel, right: !!mouse.right };
  mouse.wheel = 0;
  if (window.SPONSOR_VIEW) input.typing = window.SPONSOR_VIEW.chatBox(G, cv);
  if (window.SNS_VIEW) input.typing = window.SNS_VIEW.chatBox(G, cv) || input.typing;
  if (window.CIRCUS_VIEW && window.CIRCUS_VIEW.voice) input.voice = window.CIRCUS_VIEW.voice(G);
  for (const code of held) if (KEYMAP[code] && !blocked.has(code)) input[KEYMAP[code]] = true;
  input.space = held.has('Space') && !blocked.has('Space');   // 겜블러: 걸린 판돈 챙기기
  for (const action of tapped) input[action] = true;
  input.taps = new Set(tapped);
  return input;
}
function press(code) {
  const action = KEYMAP[code];
  if (!action) return;
  if (G.state === 'play' && !paused) tapped.add(action);
  else if (!MOVES.includes(action)) blocked.add(code);
}
function wake() {
  if (!audio) { const C = window.AudioContext || window.webkitAudioContext; if (C) audio = new C(); }
  if (audio && audio.state === 'suspended') audio.resume();
}
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.altKey) return;
  wake();
  // 초점이 간 버튼은 브라우저의 클릭에 맡깁니다(두 번 처리 방지).
  if (e.target.closest && e.target.closest('#ui button') && (e.code === 'Enter' || e.code === 'Space')) return;
  if (KEYMAP[e.code] || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  held.add(e.code);
  press(e.code);
  if (e.code === 'KeyM') { muted = !muted; try { localStorage.setItem('rag-remix-muted', muted ? '1' : '0'); } catch (err) { /* 무시 */ } }
  const stoppable = G.state === 'play' || G.state === 'scene' || G.state === 'talk';
  // 게이머 보스전에서 Esc는 보스의 설정창(게임 일시정지는 P), F5·F9는 저장·불러오기입니다.
  const inGamer = G.gx && G.state === 'play' && !paused;
  if (inGamer && (e.code === 'Escape' || e.code === 'F5' || e.code === 'F9')) { e.preventDefault(); tapped.add({ Escape: 'menu', F5: 'save', F9: 'load' }[e.code]); }
  else if ((e.code === 'Escape' || e.code === 'KeyP') && stoppable) paused = !paused;
  if (e.code === 'Tab' && (G.state === 'scene' || G.state === 'talk')) e.preventDefault();
  menuKey(e.code);
});
window.addEventListener('keyup', (e) => { held.delete(e.code); blocked.delete(e.code); });
// 창을 벗어나도 멈추지 않습니다(멈춤은 Esc·P). 눌린 채로 남는 키만 풉니다.
window.addEventListener('blur', () => { held.clear(); tapped.clear(); blocked.clear(); });
window.addEventListener('pointerdown', wake);

for (const b of document.querySelectorAll('#touch button')) {
  const code = b.dataset.code;
  const up = () => { held.delete(code); blocked.delete(code); };
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); held.add(code); press(code); });
  b.addEventListener('pointerup', up);
  b.addEventListener('pointercancel', up);
  b.addEventListener('pointerleave', up);
}

// ---------- 메뉴(HTML) ----------
let shownKey = '';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function best() {
  const blank = { viewers: 0, wins: 0 };
  try {
    const b = JSON.parse(localStorage.getItem('rag-remix-best') || 'null');
    // 저장값이 깨졌거나 객체가 아니면 처음 상태로 돌아갑니다.
    if (!b || typeof b !== 'object' || Array.isArray(b)) return blank;
    if (!Array.isArray(b.bosses)) delete b.bosses;
    return b;
  } catch (e) { return blank; }
}
// 쓰러뜨려 본 보스를 도감에 적어 둡니다.
function noteBoss(kind) {
  if (!kind || !BOSSES[kind]) return;
  const b = best();
  b.bosses = b.bosses || [];
  if (!b.bosses.includes(kind)) b.bosses.push(kind);
  try { localStorage.setItem('rag-remix-best', JSON.stringify(b)); } catch (e) { /* 저장 실패는 무시 */ }
}
function bossBook(b) {
  const all = Object.keys(BOSSES), got = (b.bosses || []).filter((k) => all.includes(k));
  if (!got.length) return '';
  return '<p class="dim">추랑이 도감 ' + got.length + '/' + all.length + ' · ' + got.map((k) => esc(BOSSES[k].name)).join(', ') + '</p>';
}
function record(win) {
  const b = best();
  b.viewers = Math.max(b.viewers, G.peakViewers);
  b.hits = Math.max(b.hits || 0, G.bestHits);
  if (win) b.wins++;
  try { localStorage.setItem('rag-remix-best', JSON.stringify(b)); } catch (e) { /* 저장 실패는 무시 */ }
}
const clock = (t) => { const s = Math.floor((t === undefined ? G.time : t) / 60); return Math.floor(s / 60) + '분 ' + (s % 60) + '초'; };

let lineAt = 0;
function menuKey(code) {
  const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[code];
  const go = code === 'Enter' || code === 'KeyZ' || code === 'KeyJ' || code === 'Space';
  if (paused) return;
  if (code === 'KeyH') toggleHard();
  if (G.state === 'title' && go) G.openPick();
  else if (G.state === 'pick' && n !== undefined) G.start(G.offer[n]);
  else if (G.state === 'scene' && code === 'Tab') G.skipScene();
  else if (G.state === 'talk' && go) { if (performance.now() - lineAt > 350) G.advanceTalk(false); }
  else if (G.state === 'talk' && code === 'Tab') G.advanceTalk(true);
  else if (G.state === 'reward' && n !== undefined) G.chooseReward(n);
  else if (G.state === 'vote' && n !== undefined) G.chooseVote(n);
  else if (G.state === 'win' && code === 'KeyE') G.goEndless();
  else if ((G.state === 'dead' || G.state === 'win') && (code === 'KeyR' || code === 'Enter')) G.openPick();
}

function card(i, kind, name, desc, note, color) {
  return '<button class="card" data-pick="' + i + '" style="--c:' + color + '"><small>' + (i + 1) + ' · ' + esc(kind) + '</small><b>' + esc(name) + '</b><span>' + esc(desc) + '</span>' + (note ? '<em>' + esc(note) + '</em>' : '') + '</button>';
}
function renderUI() {
  const key = [G.state, G.chapter, G.room, G.talk && G.talk.at, G.talk && G.talk.lines[0][1], paused].join('|');
  if (key === shownKey) return;
  shownKey = key;
  lineAt = performance.now();
  let html = '';
  if (paused) {
    const items = G.player.relics.map((id) => '<li><b>' + esc(RELICS[id].name) + '</b> ' + esc(RELICS[id].desc) + '</li>').join('') || '<li>아직 없음</li>';
    const moves = [['Ctrl 대시 중 Z', '돌진 일격'], ['공중 ↓+Z', '내리꽂기·밟아 튀기'], ['맞기 직전 Ctrl', '저스트 회피, 다음 일격 강화'], ['하이라이트 중 X·C', '필살기'], ['Z (말풍선 앞)', '되받아치기']]
      .map((m) => '<li><b>' + m[0] + '</b> ' + m[1] + '</li>').join('');
    html = '<section class="screen"><h3>일시정지</h3><p>기술</p><ul>' + moves + '</ul><p>유물</p><ul>' + items + '</ul><button class="main" data-act="resume">계속 (Esc)</button></section>';
  } else if (G.state === 'title') {
    const b = best();
    html = '<section class="screen title"><h1>라그라이크</h1><h2>부재중 알림 47건</h2>' +
      '<p>하루만 쉰다던 방송, 석 달째. 날아오는 알림을 <strong>망치로 되받아치며</strong> 방송실까지.</p>' +
      '<button class="main" data-act="go">시작 (Enter)</button>' +
      '<p><button data-act="hard">고인물 모드: ' + (G.hard ? '켜짐 🔥' : '꺼짐') + ' (H)</button></p>' +
      '<p class="dim">' + (G.hard ? '적 체력·공격력 1.4배, 엘리트가 더 자주 나온다' : '익숙해지면 켜 보세요') + '</p>' +
      (b.viewers ? '<p class="dim">최고 시청자 ' + b.viewers + '명 · 방송 켜기 ' + b.wins + '회' + (b.hits ? ' · 최고 ' + b.hits + ' HIT' : '') + '</p>' : '') + bossBook(b) + '</section>';
  } else if (G.state === 'pick') {
    html = '<section class="screen"><h3>어떤 망치를 들고 갈까</h3><div class="cards">' +
      G.offer.map((id, i) => { const h = HAMMERS[id]; return card(i, '해머', h.name, h.tag, '스킬: ' + h.skill.name + ' — ' + h.skill.desc, h.color); }).join('') + '</div></section>';
  } else if (G.state === 'reward') {
    html = '<section class="screen"><h3>' + (G.isBossRoom() ? '보스 격파' : '방 정리 완료') + ' — 하나 고르기</h3><div class="cards">' +
      G.rewards.map((r, i) => { const t = G.rewardText(r); return card(i, t.kind, t.name, t.desc, t.note, t.color); }).join('') + '</div></section>';
  } else if (G.state === 'vote') {
    html = '<section class="screen"><h3>관객 투표 — 채팅이 갈렸다!</h3><div class="cards">' +
      G.voteOpts.map((o, i) => card(i, '투표 ' + o.pct + '%', o.name, o.desc, '', o.color)).join('') + '</div></section>';
  } else if (G.state === 'scene') {
    html = '<div class="skiphint" style="position:absolute;right:14px;bottom:10px;color:#fff;font:12px sans-serif;opacity:.8">Tab 건너뛰기 · Esc 일시정지</div>';
  } else if (G.state === 'talk') {
    const [who, line] = G.talk.lines[G.talk.at];
    const face = who === '라그' ? 'rag-portrait-pixel' : who === '추랑이' ? 'churang-portrait-pixel' : who === '큰손' ? 'foes/sponsor-normal' : null;
    html = '<section class="talk">' + (face ? '<img alt="" src="assets/' + face + '.png">' : '') +
      '<div><b>' + esc(who) + '</b><p>' + esc(line) + '</p><button data-act="next">다음 (Enter)</button> <button data-act="skip">건너뛰기 (Tab)</button></div></section>';
  } else if (G.state === 'dead' || G.state === 'win') {
    const win = G.state === 'win';
    record(win);
    const items = G.player.relics.map((id) => RELICS[id].name).join(', ') || '없음';
    const used = G.player.hammers.map((id) => HAMMERS[id].name).join(', ');
    // 오늘 방송의 칭호와 추랑이의 마지막 한마디.
    const title = G.bestHits >= 50 ? '망치의 신' : G.bestHits >= 30 ? '와일즈 해머 장인' : G.reflects >= 60 ? '답장 장인' : G.kills >= 60 ? '추랑이 사냥꾼' : '해머 입문자';
    const last = win ? '추랑이: …망치도 나쁘지 않네. 아주 조금.' : G.bestHits >= 20 ? '추랑이: 콤보는 인정. 근데 망치는 여전히 쓰레기야.' : '추랑이: 거봐, 대검 들었으면 깼잖아.';
    html = '<section class="screen"><h1>' + (win ? 'ON AIR' : '방송 실패') + '</h1><p>' + (win ? '석 달 만에 방송이 켜졌다.' : '오늘도 휴방이 되었다…') + '</p>' +
      '<p><b>오늘의 칭호: ' + esc(title) + '</b>' + (G.hard ? ' · 고인물 모드' : '') + '</p>' +
      '<table><tr><th>도달</th><td>' + esc(CHAPTERS[G.chapter].name) + ' ' + (G.isBossRoom() ? '보스' : (G.room + 1) + '번 방') + '</td></tr>' +
      '<tr><th>최대 연타</th><td>' + G.bestHits + ' HIT</td></tr><tr><th>필살기</th><td>' + (G.supers || 0) + '번</td></tr><tr><th>저스트 회피</th><td>' + (G.justs || 0) + '번</td></tr><tr><th>처치</th><td>' + G.kills + '</td></tr>' +
      '<tr><th>쓴 해머</th><td>' + esc(used) + '</td></tr>' +
      '<tr><th>최고 시청자</th><td>' + G.peakViewers + '명</td></tr><tr><th>되친 알림</th><td>' + G.reflects + '건</td></tr>' +
      '<tr><th>시간</th><td>' + clock() + '</td></tr><tr><th>아이템</th><td>' + esc(items) + '</td></tr></table>' +
      ((G.clips && G.clips.length) ? '<p><b>오늘의 하이라이트 클립</b></p><ul>' + G.clips.map((c) => '<li>' + clock(c.at) + ' ' + esc(c.text) + '</li>').join('') + '</ul>' : '') +
      '<p><small>' + esc(last) + '</small></p>' +
      (win ? '<button data-act="endless">방송 연장 — 적이 더 강해짐 (E)</button> ' : '') +
      '<button class="main" data-act="go">다시 도전 (R)</button></section>';
  }
  ui.innerHTML = html;
}
ui.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  b.blur();
  if (b.dataset.pick !== undefined) {
    const i = Number(b.dataset.pick);
    if (G.state === 'pick') G.start(G.offer[i]); else G.chooseReward(i);
  } else if (b.dataset.act === 'go') G.openPick();
  else if (b.dataset.act === 'endless') G.goEndless();
  else if (b.dataset.act === 'hard') toggleHard();
  else if (b.dataset.act === 'next') G.advanceTalk(false);
  else if (b.dataset.act === 'skip') G.advanceTalk(true);
  else if (b.dataset.act === 'resume') paused = false;
});

// ---------- 그리기 ----------
let camX = 0, shake = 0;
let slowmo = 0, slowMax = 1, focus = { x: 0, y: 0 }; // 마무리 느린 장면

// ---------- 방송 채팅창 ----------
// 시청자(하늘색)와 추랑이(분홍)가 게임 속 일에 반응합니다. 너무 시끄럽지 않게 간격을 둡니다.
const SC = window.DATA.STREAM_CHAT;
const chatLog = [];
let chatQuiet = 0;
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];
function say1(kind, lines, chance) {
  if (Math.random() > chance) return;
  const churang = kind === 'churang';
  chatLog.push({ who: pickOne(churang ? SC.churangs : SC.viewers), text: pickOne(lines), churang, t: 0 });
  if (chatLog.length > 4) chatLog.shift();
  chatQuiet = 40;
}
function streamChat(e) {
  const busy = chatQuiet > 0;
  switch (e.type) {
    case 'kill': if (!busy) say1('viewer', SC.kill, 0.45); break;
    case 'hits': say1('viewer', SC.hits, 1); break;
    case 'hurt': say1('viewer', SC.hurt, 0.5); say1('churang', SC.hurtTaunt, 0.7); break;
    case 'reflect': if (!busy) say1('viewer', SC.reflect, 0.35); break;
    case 'skill': if (!busy) say1('viewer', SC.skill, 0.5); break;
    case 'hype': say1('viewer', SC.hype, 1); break;
    case 'elite': say1('viewer', SC.elite, 0.8); break;
    case 'rage': say1('viewer', SC.rage, 1); break;
    case 'super': say1('viewer', SC.super, 1); say1('churang', SC.superTaunt, 0.6); break;
    case 'elitedown': say1('viewer', SC.elitedown, 1); break;
    case 'just': say1('viewer', SC.just, 0.9); say1('churang', SC.justTaunt, 0.3); break;
    case 'encore': say1('viewer', SC.encore, 1); break;
    case 'mission': say1('viewer', SC.mission, 1); break;
    case 'donate': say1('viewer', SC.donate, 1); break;
    case 'vote': say1('viewer', SC.vote, 1); break;
    case 'bossdown': noteBoss(e.kind); say1('viewer', SC.bossdown, 1); say1('churang', SC.bossTaunt, 1); break;
  }
}
function drawChat() {
  if (chatQuiet > 0) chatQuiet--;
  ctx.save();
  ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  chatLog.forEach((c, i) => {
    c.t++;
    const y = 323 + (i - (chatLog.length - 4)) * 10; // 새 줄이 맨 아래
    const fade = c.t > 600 ? Math.max(0, 1 - (c.t - 600) / 60) : 1;
    if (fade <= 0) return;
    ctx.globalAlpha = fade * (c.t < 8 ? c.t / 8 : 1);
    const name = c.who + ': ';
    ctx.fillStyle = 'rgba(14,10,28,0.55)';
    ctx.fillRect(6, y - 8, Math.min(150, ctx.measureText(name + c.text).width + 6), 10);
    ctx.fillStyle = c.churang ? '#ff9db5' : '#9fd8ff'; ctx.fillText(name, 9, y);
    ctx.fillStyle = '#f2eefc'; ctx.fillText(c.text, 9 + ctx.measureText(name).width, y);
  });
  ctx.restore();
}

function drawBackground(name, cam, width) {
  const bg = img('bg/' + name);
  ctx.fillStyle = '#1b1d2e';
  ctx.fillRect(0, 0, W, H);
  if (!ready(bg)) return;
  const h = 340, w = bg.width * h / bg.height;
  const range = Math.max(1, width - W);
  ctx.drawImage(bg, -(cam / range) * Math.max(0, w - W), 0, w, h);
  ctx.fillStyle = 'rgba(14,12,30,0.28)';
  ctx.fillRect(0, 0, W, H);
}

function drawStage() {
  ctx.fillStyle = '#2b2740';
  ctx.fillRect(0, GROUND, G.layout.width, H - GROUND);
  ctx.fillStyle = '#c9a56b';
  ctx.fillRect(0, GROUND, G.layout.width, 3);
  ctx.fillStyle = '#3a3454';
  for (let x = 0; x < G.layout.width; x += 48) ctx.fillRect(x + ((x / 48) % 2) * 12, GROUND + 14, 30, 6);
  for (const [x, y, w] of G.layout.plats) {
    ctx.fillStyle = '#3a3454'; ctx.fillRect(x, y, w, 10);
    ctx.fillStyle = '#e0c084'; ctx.fillRect(x, y, w, 3);
    ctx.fillStyle = 'rgba(20,16,36,0.35)'; ctx.fillRect(x + 4, y + 10, w - 8, 4);
  }
  // 점프 패드: 민트색 스프링 받침과 위로 흐르는 화살표. 방금 밟았으면 눌렸다 튀어나옵니다.
  const p = G.player;
  for (const x of G.layout.pads || []) {
    const pressed = p.padT > 30 && Math.abs(p.x - x) < 60 ? 4 : 0;
    ctx.fillStyle = '#2f5a55'; ctx.fillRect(x - 15, GROUND - 6 + pressed, 30, 6 - pressed);
    ctx.fillStyle = '#aef7e6'; ctx.fillRect(x - 14, GROUND - 9 + pressed, 28, 3);
    ctx.fillStyle = '#5fd3bc';
    for (let i = -2; i <= 2; i++) ctx.fillRect(x + i * 6 - 1, GROUND - 6 + pressed, 2, 6 - pressed);
    for (let k = 0; k < 3; k++) {
      const t = ((G.frame + k * 20) % 60) / 60, yy = GROUND - 16 - t * 40;
      ctx.globalAlpha = 0.6 * (1 - t);
      ctx.fillStyle = '#aef7e6';
      ctx.beginPath(); ctx.moveTo(x - 6, yy + 5); ctx.lineTo(x, yy); ctx.lineTo(x + 6, yy + 5); ctx.lineTo(x + 6, yy + 7); ctx.lineTo(x, yy + 2); ctx.lineTo(x - 6, yy + 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

// 전용 스킨이 없는 해머는 기본 스킨의 색을 돌려 구별합니다.
const HUE = { ember: -25, frost: 160, wilds: 60, gong: 40 };
let ghosts = []; // 잔상 목록(화면 연출 전용)
let hitsSeen = 0, hitPop = 0; // 연타 수 튀어 오름

function drawRag() {
  const p = G.player;
  if (p.hidden) return;   // 마술사의 상자 안
  const at = p;
  const id = p.hammers[p.active];
  const skin = window.SKINS.pick(id);
  const sheet = skin ? skin.image : img('rag/' + id);
  let frame = 0;
  if (G.state === 'dead') frame = 26;
  else if (p.dash > 0) frame = 11;
  else if (p.hurtPose > 0) frame = 23;
  else if (p.attack) {
    const a = p.attack;
    frame = a.t < a.def.wind ? a.def.frames[0] : a.t < a.def.wind + a.def.active + 3 ? a.def.frames[1] : a.def.frames[2];
  } else if (p.cast) frame = id === 'bastion' ? 12 : p.cast.t < HAMMERS[id].skill.wind ? 18 : 19;
  else if (p.plunge) frame = p.vy < 0 ? 7 : 19;
  else if (!p.onGround) frame = p.vy < -4 ? 7 : p.vy < 0 ? 8 : 9;
  else if (Math.abs(p.vx) > 0.6) frame = 1 + Math.floor(G.frame / 5) % 5;
  // 해머 전용 동작 시트: 칸 0 대기, 콤보 단계마다 3칸(준비·타격·거두기), 끝에 스킬 3칸.
  const moves = img('skins/' + id + '-moves');
  let useMoves = false;
  if (ready(moves) && G.state !== 'dead' && !p.dash && !p.hurtPose) {
    const n = HAMMERS[id].combo.length, sk = 1 + n * 3;
    if (p.attack) {
      const at = p.attack, d = at.def;
      frame = 1 + at.step * 3 + (at.t < d.wind ? 0 : at.t < d.wind + d.active + 3 ? 1 : 2); useMoves = true;
    } else if (p.cast) {
      const s = HAMMERS[id].skill;
      frame = sk + (p.cast.t < s.wind ? 0 : p.cast.t < s.wind + 10 ? 1 : 2); useMoves = true;
    } else if (p.plunge && id === 'reed') { frame = sk + (p.vy < 0 ? 1 : 2); useMoves = true; }
  }
  const blink = p.invuln > 0 && p.dash === 0 && Math.floor(G.frame / 4) % 2 === 0 && G.state === 'play';
  // 해머별 몸짓: 회전, 공중제비, 찌르기, 미끄러지기, 짓눌림을 그림 변형으로 보여 줍니다.
  const a = p.attack;
  let rot = 0, sx = 1, sy = 1, flick = false;
  if (a) {
    const d = a.def, k = Math.max(0, Math.min(1, (a.t - d.wind) / Math.max(1, d.active)));
    const on = a.t >= d.wind && a.t < d.wind + d.active;
    const after = a.t >= d.wind + d.active && a.t < d.wind + d.active + 6;
    const wave = Math.sin(k * Math.PI), pre = a.t < d.wind ? a.t / Math.max(1, d.wind) : 0;
    switch (d.motion) {
      case 'spin': if (on) rot = k * Math.PI * 2; break;
      case 'spin2': if (on) rot = k * Math.PI * 4; break;
      case 'flip': if (on) rot = -k * Math.PI * 2; break;
      case 'thrust': sx = 1 + 0.3 * wave; sy = 1 - 0.12 * wave; break;
      case 'slide': if (on || after) { sx = 1.22; sy = 0.84; rot = 0.22; } break;
      case 'rise': rot = -0.4 * wave; sy = 1 + 0.18 * wave; break;
      case 'hop': sy = 1 + 0.22 * wave; sx = 1 - 0.1 * wave; break;
      case 'dive': if (on) rot = 0.5 + k * 0.4; break;
      case 'blink': flick = on && a.t % 2 === 0; break;
      case 'grab': if (on) { sx = 1.15; rot = 0.25 * k; } break;
      case 'quake': case 'slam':
        if (a.t < d.wind) { rot = -0.3 * pre; sy = 1 + 0.08 * pre; } else if (after) { sx = 1.25; sy = 0.78; }
        break;
      default: if (a.t < d.wind) rot = -0.15 * pre;
    }
  } else if (p.cast) {   // 스킬: 그림 몇 장이 뚝뚝 바뀌지 않게, 움츠렸다가 뻗으며 출렁이는 탄력을 얹습니다.
    const w = HAMMERS[id].skill.wind || 1, ct = p.cast.t;
    if (ct < w) { const q = Math.sin(ct / w * Math.PI / 2); sy = 1 - 0.1 * q; sx = 1 + 0.07 * q; }
    else { const wob = Math.cos((ct - w) * 0.55) * Math.max(0, 1 - (ct - w) / 16); sy = 1 + 0.16 * wob; sx = 1 - 0.1 * wob; }
  } else if (p.plunge) rot = 0.7;
  // 전용 동작 그림은 기울기를 이미 담고 있어, 한 바퀴 도는 회전만 얹습니다.
  if (useMoves && !(a && ['spin', 'spin2', 'flip'].includes(a.def.motion))) rot = 0;
  // 잔상: 빠른 동작 중의 모습을 잠깐 남깁니다.
  const fast = p.dash > 0 || p.plunge || (a && a.t >= a.def.wind && a.t < a.def.wind + a.def.active);
  if (fast && G.state === 'play') ghosts.push({ x: p.x, y: p.y, facing: p.facing, frame, rot, sx, sy, t: 12, mv: useMoves });
  // 기본 시트는 100x88 칸, 발이 (47,77)에 있습니다. 스킨은 layout.js로 바꿀 수 있습니다.
  const l = skin ? skin.layout : { cols: 5, rows: 6, width: 100, height: 88, footX: 47, footY: 77 };
  const blit = (fr, mv) => {
    if (mv) {
      const rows = Math.round(moves.naturalHeight / 176) || 1, cw = moves.naturalWidth / 5, ch = moves.naturalHeight / rows;
      ctx.drawImage(moves, (fr % 5) * cw, Math.floor(fr / 5) * ch, cw, ch, -47, -77, 100, 88);
      return;
    }
    const cell = l.frames && l.frames[fr] !== undefined ? l.frames[fr] : fr;
    const cw = sheet.naturalWidth / l.cols, ch = sheet.naturalHeight / l.rows;
    ctx.drawImage(sheet, (cell % l.cols) * cw, Math.floor(cell / l.cols) * ch, cw, ch, -l.footX, -l.footY, l.width, l.height);
  };
  // 몸 중심(발에서 22px 위)을 축으로 돌리고 늘립니다.
  const pose = (x, y, facing, r, ax, ay) => {
    ctx.translate(Math.round(x), Math.round(y)); ctx.scale(facing, 1);
    ctx.translate(0, -22); ctx.rotate(r); ctx.scale(ax, ay); ctx.translate(0, 22);
  };
  if (ready(sheet)) {
    const filt = HUE[id] && !(skin && skin.own) ? 'hue-rotate(' + HUE[id] + 'deg)' : 'none';
    for (const g of ghosts) {
      ctx.save(); pose(g.x, g.y, g.facing, g.rot, g.sx, g.sy);
      ctx.globalAlpha = 0.3 * g.t / 12; ctx.filter = (filt === 'none' || g.mv ? '' : filt + ' ') + 'brightness(1.9)';
      blit(g.frame, g.mv); ctx.restore(); g.t--;
    }
    ghosts = ghosts.filter((g) => g.t > 0);
    // 저스트 회피 강화 중: 발밑에서 하늘빛 기운이 피어오릅니다.
    if (p.justT > 0) {
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(G.frame * 0.4);
      ctx.fillStyle = '#9ff3ff';
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 22, 20, 30, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const body = (x, y, facing, clipY, clipH) => {
      ctx.save();
      if (clipY !== undefined) { ctx.beginPath(); ctx.rect(x - 80, clipY, 160, clipH); ctx.clip(); }
      pose(x, y, facing, rot, sx, sy);
      if (blink || flick) ctx.globalAlpha = 0.45;
      ctx.filter = useMoves ? 'none' : filt; blit(frame, useMoves); ctx.filter = 'none';
      ctx.restore();
    };
    body(p.x, p.y, p.facing);
  } else { ctx.fillStyle = '#8be8c8'; ctx.fillRect(p.x - 9, p.y - 38, 18, 38); }

  if (p.guardAura > 0) {
    ctx.strokeStyle = 'rgba(196,230,173,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y - 20, 34 + Math.sin(G.frame / 5) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  if (p.shieldUp) { ctx.fillStyle = '#c4e6ad'; ctx.fillRect(p.x - 3, p.y - 54, 6, 6); }
  // 해머 궤적: 동작마다 모양이 다릅니다. 앞쪽이 0도, 위가 -90도인 '오른쪽을 보는' 좌표에서 그립니다.
  if (a && a.t >= a.def.wind && a.t < a.def.wind + a.def.active) {
    const d = a.def, k = (a.t - d.wind) / Math.max(1, d.active), R = d.reach - 8;
    ctx.save();
    ctx.translate(at.x, at.y - 22); ctx.scale(at.facing, 1);
    ctx.strokeStyle = HAMMERS[id].color; ctx.lineCap = 'round';
    const arc = (r, from, to, w, back) => { ctx.lineWidth = w; ctx.beginPath(); ctx.arc(0, 0, r, from, to, back); ctx.stroke(); };
    switch (d.motion) {
      case 'spin': case 'spin2': case 'flip':
        ctx.globalAlpha = 0.5; arc(R, 0, Math.PI * 2, 3);
        ctx.globalAlpha = 0.95; arc(R + 4, k * 7, k * 7 + 2.4, 7);
        break;
      case 'thrust': case 'slide':
        for (let i = 0; i < 3; i++) {
          ctx.globalAlpha = 0.9 - i * 0.25; ctx.lineWidth = 4 - i;
          ctx.beginPath(); ctx.moveTo(-14, -10 + i * 10); ctx.lineTo(R * (0.6 + 0.6 * k), -10 + i * 10); ctx.stroke();
        }
        break;
      case 'rise': arc(R, 1.5, -1.5 + (1 - k) * 2, 6, true); break;
      case 'hop': arc(R * 0.85, -0.9, 0.9, 4); break;
      case 'grab':
        ctx.globalAlpha = 0.6; ctx.lineWidth = 3;
        ctx.strokeRect(-6, -d.up, d.reach, d.up + 22);
        ctx.globalAlpha = 1; arc(R, -2.2, -2.2 + 3.4 * k, 6);
        break;
      case 'quake': case 'slam': case 'dive': case 'blink':
        arc(R + 6, -2.3, -2.3 + 3.6 * k, a.finished ? 9 : 6);
        ctx.globalAlpha = 0.45; arc(R + 16, -2.3, -2.3 + 3.6 * k, 3);
        break;
      default: arc(R, -1.3, -1.3 + 2.2 * k, a.finished ? 5 : 3);
    }
    ctx.restore();
  }
}

const AD_TEXT = [['지금 가입하면', '₩100 쿠폰!'], ['클릭 금지', '(진짜 아님)'], ['오늘만 특가!', '구독 99%↓']];
// 겜블러 4막: 지난 시간의 라그(반투명 분신)
function drawEcho(e) {
  const id = G.player.hammers[G.player.active], skin = window.SKINS.pick(id), sheet = skin ? skin.image : img('rag/' + id);
  if (!ready(sheet)) return;
  const l = skin ? skin.layout : { cols: 5, rows: 6, width: 100, height: 88, footX: 47, footY: 77 };
  const fr = e.dash ? 11 : e.swing ? HAMMERS[id].combo[0].frames[1] : 0, cell = l.frames && l.frames[fr] !== undefined ? l.frames[fr] : fr;
  const cw = sheet.naturalWidth / l.cols, ch = sheet.naturalHeight / l.rows;
  ctx.save(); ctx.translate(Math.round(e.x), Math.round(e.y)); ctx.scale(e.facing, 1);
  if (!e.flat) { ctx.globalAlpha = 0.5; ctx.filter = 'brightness(1.7) hue-rotate(150deg)'; }   // flat: 부르는 쪽의 필터를 그대로
  ctx.drawImage(sheet, (cell % l.cols) * cw, Math.floor(cell / l.cols) * ch, cw, ch, -l.footX, -l.footY, l.width, l.height);
  ctx.restore();
}
// 보스 전용 그림(gambler-view.js)에 넘기는 도구
const bossArt = (part) => { for (const a of [window.SPONSOR_VIEW, window.GAMBLER_VIEW, window.GAMER_VIEW, window.CIRCUS_VIEW, window.MAGICIAN_VIEW, window.SNS_VIEW, window.WILDS_VIEW, window.BARD_VIEW]) if (a && a[part]) a[part](ctx, G, { W, H, text, img, ready, echo: drawEcho }); };

function drawFoe(f) {
  if (f.forceHide) return;   // 게이머 5막: 화면 밖에서 조작 중
  const down = f.state === 'down';
  let pose = down ? 'down' : f.state === 'tell' || f.bg || f.state === 'counter' || (f.state === 'act' && f.kind !== 'bow') ? 'tell' : 'normal';
  // 맞는 중: 전용 피격 그림이 있으면 쓰고, 몸을 뒤로 젖히고 찌그러뜨립니다.
  const hurt = !down && (f.hurt > 0 || (f.stun > 0 && !f.onGround));
  // 보스는 세게 맞은 직후와 휘청(기절) 동안만 피격 그림을 씁니다.
  const showHurt = f.boss ? !down && (f.stun > 0 || f.hurt > 9) : hurt;
  if (showHurt && HAS_HURT.includes(f.art) && ready(img('foes/' + f.art + '-hurt'))) pose = 'hurt';
  if (f.kind === 'gamer' && !down && pose !== 'hurt') pose = f.forcePose || 'normal';
  if ((f.kind === 'sponsor' || f.kind === 'circus' || f.kind === 'magician' || f.kind === 'sns' || f.kind === 'wilds' || f.kind === 'bard') && !down && f.forcePose) pose = f.forcePose;
  const sprite = img('foes/' + f.art + '-' + pose);
  ctx.save();
  ctx.translate(Math.round(f.x), Math.round(f.y));
  if (f.rot) { ctx.translate(0, -f.h * f.scale * 0.5); ctx.rotate(f.rot); ctx.translate(0, f.h * f.scale * 0.5); }   // 거꾸로 매달리기·튕겨 돌기
  if (f.sq) ctx.scale(1 + f.sq * 0.6, 1 - f.sq * 0.6);   // SNS: 깔리거나 내려찍으며 납작
  if (f.shadow) ctx.filter = 'brightness(0)';   // 겜블러 5막: 그림자만 남음
  if (f.bg) {   // 배경으로 물러난 보스: 작고 흐리게, 몸이 뒤쪽 바닥선에 선 것처럼
    ctx.globalAlpha = 0.42 + 0.08 * Math.sin(G.frame * 0.2); ctx.translate(0, f.boss ? -34 : -16); ctx.scale(0.62, 0.62);
    ctx.fillStyle = 'rgba(10,6,24,0.25)'; ctx.beginPath(); ctx.ellipse(0, 34, 34, 7, 0, 0, 6.3); ctx.fill();
  }
  if (f.state === 'counter') ctx.translate((G.frame % 2 ? 1 : -1) * 1.5, 0);
  if (f.kind === 'blink' && f.state === 'tell') ctx.globalAlpha = 0.3 + 0.2 * Math.abs(Math.sin(f.t * 0.5));
  // 공격 연출(졸개): 예고 때 웅크려 힘을 모으고, 공격 순간 몸이 쭉 늘어나며 휘두르고, 쏘는 쪽은 반동으로 물러납니다.
  if (f._a === undefined || f._st !== f.state) { f._st = f.state; f._a = 0; } else f._a++;
  if (!f.boss && !down && !hurt) {
    const tellTot = (FOES[f.kind] && FOES[f.kind].tell) || 40;
    const pivot = (fn) => { ctx.translate(0, -f.h / 2); fn(); ctx.translate(0, f.h / 2); };
    if (f.state === 'tell') {
      const k = Math.min(1, 1 - f.t / tellTot), sq = 0.17 * Math.min(1, k * 2.2);
      ctx.scale(1 + sq * 0.7, 1 - sq);
      pivot(() => ctx.rotate(-f.dir * 0.14 * k));
      if (k > 0.7) ctx.translate((Math.random() - 0.5) * 2 * (k - 0.7) * 5, 0);
    } else if (f.state === 'act') {
      const melee = ['guard', 'shieldy', 'runner', 'roller', 'pillow', 'blink'].includes(f.kind);
      const k = Math.max(0, 1 - f._a / 9);
      if (melee) {
        ctx.scale(1 + 0.2 * k, 1 - 0.14 * k);
        pivot(() => ctx.rotate(f.dir * (0.2 * k + (f.kind === 'pillow' && !f.onGround ? 0.2 : 0))));
      } else {
        ctx.translate(-f.dir * 4 * k, 0);
        ctx.scale(1 - 0.12 * k, 1 + 0.1 * k);
      }
    }
  }
  if (hurt) {
    const k = Math.max(f.hurt || 0, 6) / 14, side = f.vx === 0 ? -f.dir : Math.sign(f.vx);
    const tilt = (f.onGround ? 0.25 : 0.6) * (f.boss ? 0.3 : 1);
    ctx.translate(0, -f.h / 2); ctx.rotate(side * tilt * k); ctx.scale(1 + 0.15 * k, 1 - 0.15 * k); ctx.translate(0, f.h / 2);
  }
  // 회전 돌진 중인 보스는 몸을 굴립니다.
  if (f.boss && f.move === 'spin' && f.state === 'act') {
    ctx.translate(0, -f.h * f.scale * 0.45);
    ctx.rotate(f.dir * G.frame * 0.5);
    ctx.translate(0, f.h * f.scale * 0.45);
  }
  if (down && f.t < 15) ctx.globalAlpha = f.boss ? 1 : f.t / 15;
  if (f.state === 'spawn') ctx.globalAlpha = 0.55;
  if (ready(sprite)) {
    const w = sprite.width * f.scale, h = sprite.height * f.scale;
    ctx.scale(f.dir, 1);
    if (f.boss && f.full) ctx.scale(1 + 0.06 * f.full, 1 + 0.045 * f.full);
    const bob = f.state === 'move' ? Math.abs(Math.sin(G.frame / 6)) * 2 : 0;
    const wobble = f.state === 'tell' ? Math.sin(G.frame * 1.4) * 1.5 : 0;
    // 돌진 잔상(졸개): 달려드는 동안 뒤에 흐릿한 그림이 남습니다.
    if (!f.boss && f.state === 'act' && Math.abs(f.vx) > 2) {
      const al = ctx.globalAlpha;
      for (let i = 3; i >= 1; i--) { ctx.globalAlpha = al * 0.22 / (i * 0.7); ctx.drawImage(sprite, -w / 2 - i * 8, -h + 2, w, h); }
      ctx.globalAlpha = al;
    }
    ctx.drawImage(sprite, -w / 2 + wobble, -h - bob + 2, w, h);
    if (f.flash > 4) { ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(sprite, -w / 2 + wobble, -h - bob + 2, w, h); }
  } else { ctx.fillStyle = '#e8e8f5'; ctx.fillRect(-f.w / 2, -f.h, f.w, f.h); }
  ctx.restore();
  if (down) return;
  // 근접 휘두르기 궤적: 공격 직후 몇 프레임 동안 앞쪽에 하얀 초승달 궤적이 번쩍입니다.
  if (!f.boss && f.state === 'act' && f._a < 10 && ['guard', 'shieldy', 'blink', 'pillow'].includes(f.kind)) {
    const k = 1 - f._a / 10, r = f.kind === 'blink' ? 30 : 22;
    ctx.save(); ctx.translate(f.x + f.dir * 6, f.y - f.h * 0.55); ctx.globalAlpha = 0.85 * k; ctx.lineCap = 'round';
    for (const [w, c] of [[6, 'rgba(255,170,200,0.6)'], [3, '#fff']]) {
      ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath();
      ctx.arc(0, 0, r * (0.8 + 0.4 * (1 - k)), f.dir > 0 ? -1.15 : Math.PI - 1.15 + 0, f.dir > 0 ? 1.15 : Math.PI + 1.15, f.dir < 0 ? false : false);
      ctx.stroke();
    }
    ctx.restore();
  }
  // 확성기 응원을 받은 졸개: 머리 위에서 분홍 음표가 흔들립니다.
  if (f.rally > 0 && !f.boss) {
    ctx.save();
    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff9db5';
    ctx.globalAlpha = Math.min(1, f.rally / 30);
    ctx.fillText('♪', f.x + Math.sin(G.frame / 5) * 4, f.y - f.h - 6 - Math.abs(Math.sin(G.frame / 8)) * 3);
    ctx.restore();
  }
  // 분노한 보스: 발밑의 붉은 기운과 위로 피어오르는 불티.
  if (f.boss && f.raged) {
    ctx.save();
    const bw = f.w * f.scale;
    ctx.globalAlpha = 0.3 + 0.15 * Math.sin(G.frame / 5);
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath(); ctx.ellipse(f.x, f.y + 1, bw * 0.7, 7, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 6; i++) {
      const t = ((G.frame * 1.5 + i * 23) % 60) / 60;
      ctx.globalAlpha = 0.8 * (1 - t);
      ctx.fillRect(f.x + Math.sin(i * 2.4 + G.frame / 20) * bw * 0.45 - 1, f.y - t * f.h * f.scale * 1.1, 3, 3);
    }
    ctx.restore();
  }
  // 엘리트: 발밑의 금빛 기운과 파벌 이름표.
  if (f.elite) {
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.15 * Math.sin(G.frame / 8);
    ctx.fillStyle = '#ffcf6b';
    ctx.beginPath(); ctx.ellipse(f.x, f.y + 1, f.w * 0.75, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center';
    const tag = '★ ' + f.elite, ty = f.y - f.h - 14;
    ctx.lineWidth = 3; ctx.strokeStyle = '#30182a'; ctx.strokeText(tag, f.x, ty);
    ctx.fillStyle = '#ffcf6b'; ctx.fillText(tag, f.x, ty);
    ctx.restore();
  }
  // 후배 추랑이 이름표
  if (f.tag && f.state !== 'spawn') {
    ctx.save(); ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#2a1030';
    const ty = f.y - f.h - (f.elite ? 25 : 8);
    ctx.strokeText(f.tag, f.x, ty); ctx.fillStyle = '#ffb3d9'; ctx.fillText(f.tag, f.x, ty); ctx.restore();
  }
  if (f.state === 'tell') {
    ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = '#30182a'; ctx.strokeText('!', f.x, f.y - f.h - 8);
    ctx.fillStyle = '#ff6b6b'; ctx.fillText('!', f.x, f.y - f.h - 8);
  }
  if (f.stun > 0) {
    ctx.fillStyle = '#fff2a8';
    for (let i = 0; i < 3; i++) { const a = G.frame / 8 + i * 2.1; ctx.fillRect(f.x + Math.cos(a) * 14 - 2, f.y - f.h - 4 + Math.sin(a) * 4, 4, 4); }
  }
  if (!f.boss && f.hp < f.max) {
    ctx.fillStyle = '#2a1e30'; ctx.fillRect(f.x - 14, f.y + 5, 28, 4);
    ctx.fillStyle = '#ff7b7b'; ctx.fillRect(f.x - 14, f.y + 5, 28 * f.hp / f.max, 4);
  }
}

function drawShot(s) {
  if (s.pixel) {   // 게이머의 픽셀 조각
    ctx.fillStyle = '#1a1230'; ctx.fillRect(s.x - s.r - 1, s.y - s.r - 1, s.r * 2 + 2, s.r * 2 + 2);
    ctx.fillStyle = s.friendly ? '#ffe45c' : s.pixel; ctx.fillRect(s.x - s.r + 1, s.y - s.r + 1, s.r * 2 - 2, s.r * 2 - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(s.x - s.r + 3, s.y - s.r + 3, s.r - 2, 3);
    return;
  }
  const fs = s.big ? (s.mega ? 20 : 14) : 10;
  ctx.font = 'bold ' + fs + 'px sans-serif';
  ctx.textAlign = 'center';
  const w = Math.max(18, ctx.measureText(s.text).width + (s.big ? 22 : 10)), hh = s.big ? fs + 14 : 18;
  ctx.fillStyle = s.friendly ? '#ffe45c' : s.coin ? '#ffe27a' : s.yellow ? '#fff04a' : s.fromCritic ? '#e8e0ff' : s.bomb ? '#ffab76' : '#ffffff';
  ctx.strokeStyle = s.friendly ? '#7a5200' : s.coin ? '#9a6200' : '#4b2b63';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(s.x - w / 2, s.y - hh / 2, w, hh, 8); else ctx.rect(s.x - w / 2, s.y - hh / 2, w, hh);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = s.coin ? '#4a2c00' : '#2c1a3d';
  ctx.fillText(s.text, s.x, s.y + fs * 0.4);
  if (s.coin) { ctx.fillStyle = '#fff6c4'; ctx.fillRect(s.x - w / 2 + 3, s.y - 6, 3, 3); }
}

// 생성 효과 시트는 마젠타 배경이라, 처음 쓸 때 그 색을 투명하게 바꿔 캐시합니다.
const keyedCache = {};
function keyedSheet(path) {
  if (keyedCache[path]) return keyedCache[path];
  const src = img(path);
  if (!ready(src)) return null;
  const c = document.createElement('canvas');
  c.width = src.naturalWidth; c.height = src.naturalHeight;
  const x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) if (p[i] > 200 && p[i + 1] < 60 && p[i + 2] > 200) p[i + 3] = 0;
  x.putImageData(d, 0, 0);
  return (keyedCache[path] = c);
}
// 효과 시트 4x4 중 한 칸을 (cx, cy) 가운데에 size 너비로 그립니다.
function drawFxCell(path, row, col, cx, cy, size, flip) {
  const s = keyedSheet(path);
  if (!s) return false;
  const cw = Math.floor(s.width / 4), ch = Math.floor(s.height / 4);
  ctx.save();
  ctx.translate(cx, cy);
  if (flip < 0) ctx.scale(-1, 1);
  ctx.drawImage(s, col * cw, row * ch, cw, ch, -size / 2, -size / 2, size, size * ch / cw);
  ctx.restore();
  return true;
}

// 스킬 효과를 코드로 직접 그립니다(그림이 아직 없을 때와 작은 타격 효과). 원칙: 채운 모양 + 밝은 심지 + 은은한 빛.
// (x, y)는 바닥 기준점, size는 크기, k는 0→1 진행도.
function drawSig(e) {
  const k = 1 - e.t / e.life, s = e.size, x = e.x, y = e.y;
  const out = 1 - Math.pow(1 - Math.min(1, k * 1.6), 3);        // 빠르게 퍼지다 멈추는 값(0→1)
  const fade = k < 0.25 ? 1 : Math.max(0, 1 - (k - 0.25) / 0.75); // 처음엔 선명, 뒤로 갈수록 투명
  const seed = (e.id.charCodeAt(0) * 7 + (e.id.length * 31)) % 97;
  const rnd = i => { const v = Math.sin((i + 1) * 91.7 + seed * 13.1) * 43758.5453; return v - Math.floor(v); };
  const hid = e.id.replace(/2$/, ''), col = (HAMMERS[hid] && HAMMERS[hid].color) || '#fff';
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // 둥근 빛 번짐
  const halo = (cx, cy, r, c, al) => {
    if (r <= 0) return;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = Math.max(0, al); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  };
  // 반짝이 별(네 갈래)
  const star = (cx, cy, r, c, al, rot) => {
    ctx.globalAlpha = Math.max(0, al); ctx.fillStyle = c;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = (rot || 0) + i * Math.PI / 4, rr = i % 2 ? r * 0.22 : r; ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  };
  // 바닥에 납작하게 퍼지는 충격 고리(채운 고리)
  const ground = (r, c, al, thick) => {
    if (r <= 1) return;
    const g = ctx.createRadialGradient(x, y, r * (1 - thick), x, y, r);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.7, c); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.22); ctx.translate(-x, -y);
    ctx.globalAlpha = Math.max(0, al); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  // 반달(끝이 뾰족한 초승달) 채우기
  const crescent = (cx, cy, r, th, a0, a1, c0, c1, al) => {
    const g = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
    g.addColorStop(0, c0); g.addColorStop(0.5, c1); g.addColorStop(1, c0);
    ctx.globalAlpha = Math.max(0, al); ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1);
    ctx.arc(cx, cy + th, r * 0.96, a1, a0, true); ctx.closePath(); ctx.fill();
  };
  // 바닥 마법진: 해머 색 이중 고리 + 눈금 + 회전하는 육각별. 스킬마다 깔려서 '필살기' 느낌을 줍니다.
  const magic = (r, c, al) => {
    if (r <= 2 || al <= 0) return;
    ctx.save(); ctx.translate(x, y + 2); ctx.scale(1, 0.26);
    ctx.strokeStyle = c; ctx.fillStyle = c; ctx.globalAlpha = al * 0.9;
    ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 36; i++) { const a = i * Math.PI / 18 + k * 1.2, l = i % 3 ? 0.05 : 0.1; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9); ctx.lineTo(Math.cos(a) * r * (0.9 - l), Math.sin(a) * r * (0.9 - l)); ctx.stroke(); }
    ctx.lineWidth = 2;
    for (let t = 0; t < 2; t++) { ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = t * Math.PI / 3 + i * Math.PI * 2 / 3 - k * 1.6; ctx.lineTo(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55); } ctx.closePath(); ctx.stroke(); }
    ctx.globalAlpha = al; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + k * 1.2; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, 3.2, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  };
  if (HAMMERS[hid]) {
    const env = k < 0.12 ? k / 0.12 : Math.max(0, 1 - (k - 0.55) / 0.45);
    magic(s * 0.58 * (0.7 + 0.3 * Math.min(1, k * 5)), '#ffffff', env * 0.55);
    magic(s * 0.6 * (0.7 + 0.3 * Math.min(1, k * 5)), HAMMERS[hid].color, env);
    // 위로 떠오르는 빛 알갱이(고급스러운 반짝임)
    for (let i = 0; i < 22; i++) {
      const t2 = (k * 0.9 + rnd(i + 50)) % 1, px = x + (rnd(i + 60) - 0.5) * s * 0.7, py = y - t2 * s * (0.5 + rnd(i + 70) * 0.7);
      star(px, py, 2 + rnd(i + 80) * 3, i % 3 ? HAMMERS[hid].color : '#ffffff', (1 - t2) * env * 0.9, t2 * 3);
    }
  }
  if (e.id === 'blade' || e.id === 'quake') {
    // 묵철 대지 강타: 번쩍 → 위로 솟는 황금 빛살 + 좌우로 뻗는 충격 칼날 + 날아오르는 돌조각
    halo(x, y - 8, s * 0.42 * (1.25 - k), '#fff1c8', fade * 0.95);
    ground(s * 0.7 * out, 'rgba(255,205,100,1)', fade * 0.95, 0.55);
    ground(s * 0.42 * out, 'rgba(255,255,255,1)', fade * 0.8, 0.45);
    // 위로 솟는 빛살(부채꼴)
    const rays = 7;
    for (let i = 0; i < rays; i++) {
      const u = (i - (rays - 1) / 2) / ((rays - 1) / 2), ang = -Math.PI / 2 + u * 0.75, L = s * (0.55 + 0.35 * (1 - Math.abs(u))) * Math.min(1, k * 4.5) * (1 - k * 0.3);
      const g = ctx.createLinearGradient(x, y, x + Math.cos(ang) * L, y + Math.sin(ang) * L);
      g.addColorStop(0, 'rgba(255,248,215,0.95)'); g.addColorStop(1, 'rgba(255,190,70,0)');
      ctx.globalAlpha = fade * 0.9; ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x + Math.cos(ang) * L, y + Math.sin(ang) * L); ctx.lineTo(x + 7, y); ctx.closePath(); ctx.fill();
    }
    for (const d of [-1, 1]) {            // 좌우 충격 칼날(뾰족한 쐐기, 두껍게)
      const L = s * 0.72 * out, H = s * 0.26 * (1 - k * 0.5);
      const g = ctx.createLinearGradient(x, 0, x + d * L, 0);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,214,110,0.9)'); g.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.globalAlpha = fade; ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x, y - H * 0.35); ctx.quadraticCurveTo(x + d * L * 0.5, y - H * 1.25, x + d * L, y); ctx.quadraticCurveTo(x + d * L * 0.5, y - H * 0.2, x, y + 3); ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';   // 돌조각은 어둡게 보이도록 일반 합성
    for (let i = 0; i < 11; i++) {
      const d = (rnd(i) - 0.5) * 2, vx = d * s * 0.55, vy = s * (0.4 + rnd(i + 4) * 0.55);
      const px = x + vx * out * 0.95, py = y - vy * 4 * k * (1 - k) - 3;
      const sz = 3 + rnd(i + 8) * 4.5;
      ctx.save(); ctx.translate(px, py); ctx.rotate(k * 7 * (rnd(i) - 0.5)); ctx.globalAlpha = fade;
      ctx.fillStyle = '#5a4630'; ctx.beginPath(); ctx.moveTo(-sz, sz * 0.5); ctx.lineTo(0, -sz); ctx.lineTo(sz, sz * 0.4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8c27a'; ctx.beginPath(); ctx.moveTo(-sz, sz * 0.5); ctx.lineTo(0, -sz); ctx.lineTo(0, sz * 0.45); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'lighter';
    star(x, y - s * 0.14, s * 0.24 * (1 - k), '#ffffff', fade, 0.3);
  } else if (e.id === 'ember') {
    // 용암 불기둥: 바닥이 달아오르고 겹겹의 불꽃(빨강→주황→노랑 심지)이 솟았다 줄어듦
    const rise = Math.min(1, k * 4), shrink = 1 - Math.max(0, (k - 0.55) / 0.45);
    const H = s * 0.95 * rise * shrink, W = s * 0.2 * (0.6 + 0.4 * rise) * (0.6 + 0.4 * shrink);
    ground(s * 0.5 * Math.min(1, k * 3), 'rgba(255,110,30,1)', fade * 0.9, 0.55);
    halo(x, y - H * 0.45, s * 0.55, '#ff6a1f', fade * 0.55);
    const flame = (w, h, sway, c0, c1, c2, al) => {
      const g = ctx.createLinearGradient(0, y, 0, y - h);
      g.addColorStop(0, c0); g.addColorStop(0.55, c1); g.addColorStop(1, c2);
      ctx.globalAlpha = al; ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - w, y);
      ctx.bezierCurveTo(x - w * 1.2 + sway * 0.3, y - h * 0.45, x - w * 0.5 + sway, y - h * 0.75, x + sway * 1.3, y - h);
      ctx.bezierCurveTo(x + w * 0.5 + sway, y - h * 0.75, x + w * 1.2 + sway * 0.3, y - h * 0.45, x + w, y); ctx.closePath(); ctx.fill();
    };
    const sw = Math.sin(k * 40) * 6 * rise;
    flame(W * 1.25, H, sw, 'rgba(255,60,10,0.9)', 'rgba(255,100,20,0.75)', 'rgba(255,60,0,0)', fade);
    flame(W * 0.95, H * 0.88, -sw * 0.7, 'rgba(255,170,40,1)', 'rgba(255,150,30,0.85)', 'rgba(255,90,10,0)', fade);
    flame(W * 0.6, H * 0.68, sw * 0.5, 'rgba(255,255,200,1)', 'rgba(255,230,110,0.9)', 'rgba(255,200,60,0)', fade);
    for (let i = 0; i < 14; i++) {          // 튀는 불똥
      const t2 = (k * 1.2 + rnd(i) * 0.6) % 1, px = x + (rnd(i + 3) - 0.5) * W * 3.2 * (0.4 + t2), py = y - t2 * s * (0.5 + rnd(i + 6) * 0.8);
      ctx.globalAlpha = (1 - t2) * fade; ctx.fillStyle = i % 3 ? '#ffb347' : '#fff0a0';
      ctx.beginPath(); ctx.arc(px, py, 1.5 + rnd(i + 9) * 2, 0, Math.PI * 2); ctx.fill();
    }
  } else if (e.id === 'frost') {
    // 서리: 바닥에서 솟는 얼음 결정(밝은 면/어두운 면) + 차가운 안개 + 눈꽃 반짝임
    halo(x, y - s * 0.2, s * 0.5, '#9fdcff', fade * 0.45);
    ground(s * 0.62 * out, 'rgba(190,235,255,1)', fade * 0.8, 0.55);
    const pop = Math.min(1, k * 3.5), n = 9;
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) / ((n - 1) / 2), cx = x + u * s * 0.4 + (rnd(i) - 0.5) * 6;
      const h = s * (0.55 - Math.abs(u) * 0.3) * (0.7 + rnd(i + 2) * 0.5) * pop, w = (9 + rnd(i + 5) * 6) * (1 - Math.abs(u) * 0.3);
      const lean = u * 10;
      ctx.globalAlpha = fade * 0.95;
      ctx.fillStyle = '#e4f6ff';   // 밝은 면
      ctx.beginPath(); ctx.moveTo(cx - w, y); ctx.lineTo(cx + lean, y - h); ctx.lineTo(cx, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#78c4f0';   // 어두운 면
      ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx + lean, y - h); ctx.lineTo(cx + w, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';   // 끝 반짝
      ctx.beginPath(); ctx.moveTo(cx + lean - 1.2, y - h * 0.7); ctx.lineTo(cx + lean, y - h); ctx.lineTo(cx + lean + 1.2, y - h * 0.7); ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 7; i++) star(x + (rnd(i + 20) - 0.5) * s * 0.9, y - rnd(i + 30) * s * 0.55 - k * 14, 4 + rnd(i + 40) * 5, '#ffffff', fade * (0.5 + 0.5 * Math.sin(k * 18 + i)), k * 2);
  } else if (e.id === 'storm' || e.id === 'zap') {
    // 벼락: 굵은 푸른 빛 + 하얀 심지 번개, 바닥 폭발 번쩍임
    const flick = 0.7 + 0.3 * Math.sin(k * 60);
    halo(x, y - s * 0.1, s * 0.5, '#9fd8ff', fade * 0.8);
    const bolt = (bx, w, c, al, jit) => {
      ctx.strokeStyle = c; ctx.lineWidth = w; ctx.globalAlpha = al;
      ctx.beginPath(); let xx = bx, yy = y - s * 1.0; ctx.moveTo(xx, yy);
      const N = 8; for (let i = 1; i <= N; i++) { yy = y - s * 1.0 + (s * 1.0) * i / N; xx = bx + (i === N ? 0 : (rnd(i + bx * 0.1) - 0.5) * jit); ctx.lineTo(xx, yy); }
      ctx.stroke();
    };
    const grow = Math.min(1, k * 5);
    ctx.save(); ctx.beginPath(); ctx.rect(x - s, y - s * 1.1, s * 2, s * 1.1 * grow); ctx.clip();
    bolt(x, 22, 'rgba(110,190,255,0.35)', fade * flick, 40);
    bolt(x, 11, 'rgba(150,215,255,0.85)', fade * flick, 40);
    bolt(x, 4.5, '#ffffff', fade, 40);
    if (e.id === 'storm') { bolt(x - s * 0.26, 6, 'rgba(255,248,170,0.8)', fade * flick, 30); bolt(x + s * 0.26, 6, 'rgba(255,248,170,0.8)', fade * flick, 30); }
    ctx.restore();
    ground(s * 0.4 * out, 'rgba(200,235,255,1)', fade * 0.9, 0.5);
    star(x, y - 4, s * 0.22 * (1.1 - k), '#ffffff', fade, 0.4);
    for (let i = 0; i < 6; i++) { const a = -Math.PI * (0.1 + rnd(i) * 0.8), r = s * 0.35 * out * (0.5 + rnd(i + 3)); ctx.globalAlpha = fade; ctx.fillStyle = '#fff6b0'; ctx.fillRect(x + Math.cos(a) * r - 1, y + Math.sin(a) * r - 1, 3, 3); }
  } else if (e.id === 'wilds') {
    // 와일즈: 초록-흰 바람 베기 세 줄이 차례로 휩쓸고 잎사귀가 흩날림(일반 합성으로 선명하게)
    halo(x, y - s * 0.2, s * 0.45, '#8be06a', fade * 0.5);
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) {
      const kk = Math.max(0, Math.min(1, k * 2.6 - i * 0.2)); if (kk <= 0) continue;
      const r = s * (0.34 + i * 0.08) * (0.6 + 0.4 * kk), cy = y - s * (0.1 + i * 0.12), sweep = 0.35 + kk * 0.65;
      const a0 = Math.PI * (1.02 - 0.06 * i), a1 = Math.PI * (1.02 + 0.95 * sweep);
      const R2 = r * 1.25;
      crescent(x, cy, R2, R2 * 0.5, a0, a1, 'rgba(30,120,40,0)', '#2f9a3a', fade * 0.95);
      crescent(x, cy, R2, R2 * 0.34, a0, a1, 'rgba(110,220,90,0)', '#8be860', fade);
      crescent(x, cy, R2, R2 * 0.14, a0, a1, 'rgba(255,255,255,0)', '#ffffff', fade);
    }
    for (let i = 0; i < 10; i++) {
      const t2 = (k * 1.1 + rnd(i) * 0.5) % 1, ang = rnd(i + 2) * 6.28 + t2 * 5, r = s * (0.12 + t2 * 0.42) * (0.6 + rnd(i + 5) * 0.6);
      const px = x + Math.cos(ang) * r, py = y - s * 0.18 - t2 * s * 0.4 + Math.sin(ang) * r * 0.3;
      ctx.globalAlpha = (1 - t2) * fade; ctx.fillStyle = i % 2 ? '#4fb83a' : '#9be86a';
      ctx.save(); ctx.translate(px, py); ctx.rotate(ang); ctx.beginPath(); ctx.ellipse(0, 0, 7, 3.4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2f7a28'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(6, 0); ctx.stroke(); ctx.restore();
    }
  } else if (e.id === 'gong') {
    // 징: 황금 원반이 쿵 울리며 두꺼운 음파가 겹겹이 퍼짐
    const cy = y - s * 0.22;
    halo(x, cy, s * 0.55, '#ffd45c', fade * 0.7);
    for (let i = 0; i < 4; i++) {
      const kk = Math.max(0, Math.min(1, k * 1.5 - i * 0.12)); if (kk <= 0) continue;
      const r = s * 0.52 * (1 - Math.pow(1 - kk, 2.2)) + 6;
      ctx.globalAlpha = (1 - kk) * 0.95; ctx.strokeStyle = i % 2 ? '#fff3c0' : '#ffcf4a'; ctx.lineWidth = 7 * (1 - kk) + 1.5;
      ctx.beginPath(); ctx.ellipse(x, cy, r, r * 0.72, 0, 0, Math.PI * 2); ctx.stroke();
    }
    const dr = 17 * (1 + 0.25 * Math.sin(k * 30) * (1 - k)) * (1 - k * 0.4);
    const g = ctx.createRadialGradient(x - 4, cy - 4, 1, x, cy, dr);
    g.addColorStop(0, '#fffbe0'); g.addColorStop(0.6, '#ffd45c'); g.addColorStop(1, '#c98a1a');
    ctx.globalAlpha = fade; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, cy, dr, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 6; i++) star(x + Math.cos(i * 1.05 + k * 3) * s * 0.4 * out, cy + Math.sin(i * 1.05 + k * 3) * s * 0.28 * out, 4, '#fff6c8', fade * 0.9, 0);
  } else if (e.id === 'bastion') {
    // 성벽: 연두 육각 방벽 돔이 펼쳐지며 테두리가 번쩍임
    const R = s * 0.4 * (0.5 + 0.5 * out), cy = y - 4;
    halo(x, cy - R * 0.3, R * 1.3, '#c9f5a8', fade * 0.4);
    const dome = ctx.createRadialGradient(x, cy, R * 0.2, x, cy, R);
    dome.addColorStop(0, 'rgba(210,245,185,0.05)'); dome.addColorStop(1, 'rgba(190,240,160,0.5)');
    ctx.globalAlpha = fade; ctx.fillStyle = dome; ctx.beginPath(); ctx.arc(x, cy, R, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(x, cy, R, Math.PI, 0); ctx.closePath(); ctx.clip();
    ctx.globalAlpha = fade * 0.55; ctx.strokeStyle = '#e8ffd2'; ctx.lineWidth = 1.2;
    const hw = R / 3.2;
    for (let row = 0; row < 4; row++) for (let col = -4; col <= 4; col++) {
      const hx = x + col * hw * 1.5, hy = cy - row * hw * 0.87 * 1.0 + (col % 2 ? hw * 0.43 : 0);
      ctx.beginPath(); for (let j = 0; j < 6; j++) { const a = j * Math.PI / 3; ctx.lineTo(hx + Math.cos(a) * hw * 0.5, hy + Math.sin(a) * hw * 0.5); } ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = fade; ctx.strokeStyle = '#f4ffe6'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(x, cy, R, Math.PI, 0); ctx.stroke();
    ground(R * 1.15 * out, 'rgba(200,245,170,1)', fade * 0.8, 0.5);
    star(x, cy - R, 9 * (1 - k), '#ffffff', fade, 0);
  } else if (e.id === 'reed') {
    // 민트: 통통 튀는 민트 방울들과 바닥 물결, 반짝 하이라이트
    halo(x, y - s * 0.15, s * 0.45, '#8ff0d8', fade * 0.45);
    ground(s * 0.5 * out, 'rgba(160,250,230,1)', fade * 0.8, 0.5);
    for (let i = 0; i < 10; i++) {
      const t2 = Math.min(1, k * 1.3 + rnd(i) * 0.1), ang = (i / 10) * Math.PI * 2 + rnd(i + 1), dist = s * 0.3 * out * (0.4 + rnd(i + 2));
      const px = x + Math.cos(ang) * dist, bounce = Math.abs(Math.sin(t2 * Math.PI * 1.5)) * s * (0.12 + rnd(i + 4) * 0.2);
      const r = 5 + rnd(i + 6) * 6;
      const g = ctx.createRadialGradient(px - r * 0.3, y - bounce - r * 0.4, 0.5, px, y - bounce - r * 0.5, r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#b8fbec'); g.addColorStop(1, 'rgba(110,235,205,0.5)');
      ctx.globalAlpha = fade; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, y - bounce - r * 0.5, r, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 4; i++) star(x + (rnd(i + 12) - 0.5) * s * 0.7, y - s * (0.15 + rnd(i + 14) * 0.35), 5 + rnd(i + 16) * 3, '#ffffff', fade * (0.5 + 0.5 * Math.sin(k * 16 + i)), 0);
  } else if (e.id === 'blade2') {
    // 철벽 회전: 황금 칼날 네 줄이 제자리에서 소용돌이치며 바깥으로 퍼지는 회전 베기
    const cy = y - 24, R = s * (0.3 + 0.2 * out), spin = (1 - Math.pow(1 - k, 2)) * Math.PI * 5;
    halo(x, cy, R * 1.5, '#ffe7a0', fade * 0.8);
    for (let i = 0; i < 4; i++) {
      ctx.save(); ctx.translate(x, cy); ctx.rotate(spin + i * Math.PI / 2);
      crescent(0, 0, R, R * 0.22, -1.15, 1.15, 'rgba(255,200,80,0)', '#ffe9a8', fade);
      crescent(0, 0, R * 1.02, R * 0.08, -1.0, 1.0, 'rgba(255,255,255,0)', '#ffffff', fade);
      ctx.restore();
    }
    ctx.globalAlpha = fade * 0.85; ctx.strokeStyle = '#fff3c8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, cy, R * 1.12, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = fade * 0.5; ctx.strokeStyle = '#ffc94a'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(x, cy, R * 1.22 * (0.8 + 0.2 * out), 0, Math.PI * 2); ctx.stroke();
    ground(s * 0.6 * out, 'rgba(255,214,120,1)', fade * 0.8, 0.5);
    for (let i = 0; i < 12; i++) { const a = spin * 0.7 + i * Math.PI / 6, r = R * (1.1 + 0.5 * out * rnd(i)); star(x + Math.cos(a) * r, cy + Math.sin(a) * r, 3 + rnd(i + 5) * 3, '#fff7d0', fade, a); }
  } else if (e.id === 'reed2') {
    // 스프링 돌진: 앞으로 튀어 나가는 민트 잔상 줄무늬 + 앞쪽 충격 호 + 바닥 물결
    const d = e.dir || 1, cy = y - 26, reach = s * 0.9 * out;
    halo(x + d * reach * 0.5, cy, s * 0.5, '#9ff5df', fade * 0.5);
    for (let i = 0; i < 7; i++) {      // 속도 줄무늬(뾰족한 쐐기)
      const yy = cy + (i - 3) * 8, L = reach * (0.45 + rnd(i) * 0.55), g = ctx.createLinearGradient(x, 0, x + d * L, 0);
      g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(140,240,215,0)');
      ctx.globalAlpha = fade * 0.9; ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x, yy - 2.5); ctx.lineTo(x + d * L, yy); ctx.lineTo(x, yy + 2.5); ctx.closePath(); ctx.fill();
    }
    const fx = x + d * reach * 0.9;
    ctx.globalAlpha = fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5 * (1 - k * 0.6);
    ctx.beginPath(); ctx.arc(fx - d * 14, cy, 38, d > 0 ? -1.0 : Math.PI - 1.0, d > 0 ? 1.0 : Math.PI + 1.0); ctx.stroke();
    ctx.strokeStyle = '#8ff0d8'; ctx.lineWidth = 9 * (1 - k * 0.6); ctx.globalAlpha = fade * 0.45; ctx.stroke();
    for (let i = 0; i < 4; i++) { const px = x + d * reach * (0.2 + i * 0.25); ground(24 + 22 * k * (1 + i * 0.2), 'rgba(160,250,230,1)', fade * 0.7, 0.5); ctx.save(); ctx.translate(px - x, 0); ctx.restore(); }
    for (let i = 0; i < 10; i++) star(x + d * reach * rnd(i), cy + (rnd(i + 4) - 0.5) * 50, 3 + rnd(i + 8) * 3, '#ffffff', fade * (0.5 + 0.5 * Math.sin(k * 20 + i)), i);
  } else if (e.id === 'storm2') {
    // 전기 사슬: 나에게서 적들로 이어지는 굵은 번개 사슬, 마디마다 번쩍
    const nodes = [{ x, y: y - 26 }].concat(e.pts && e.pts.length ? e.pts : [{ x: x - 90, y: y - 40 }, { x: x + 90, y: y - 50 }, { x: x - 150, y: y - 20 }, { x: x + 160, y: y - 28 }]);
    const flick = 0.65 + 0.35 * Math.sin(k * 70);
    halo(x, y - 30, s * 0.5, '#bfe6ff', fade * 0.5);
    const zig = (a, b, w, c, al, jit) => {
      ctx.strokeStyle = c; ctx.lineWidth = w; ctx.globalAlpha = al; ctx.beginPath(); ctx.moveTo(a.x, a.y);
      const N = 7; for (let i = 1; i < N; i++) { const t = i / N; ctx.lineTo(a.x + (b.x - a.x) * t + (rnd(i * 3 + a.x * 0.1 + Math.floor(k * 9)) - 0.5) * jit, a.y + (b.y - a.y) * t + (rnd(i * 5 + b.y * 0.1 + Math.floor(k * 9)) - 0.5) * jit); }
      ctx.lineTo(b.x, b.y); ctx.stroke();
    };
    for (let i = 1; i < nodes.length; i++) {
      const a = i === 1 ? nodes[0] : nodes[i - 1], b = nodes[i], grow = Math.min(1, k * 6 - (i - 1) * 0.5), bb = { x: a.x + (b.x - a.x) * Math.max(0, grow), y: a.y + (b.y - a.y) * Math.max(0, grow) };
      if (grow <= 0) continue;
      zig(a, bb, 16, 'rgba(110,190,255,0.4)', fade * flick, 26); zig(a, bb, 8, 'rgba(180,225,255,0.9)', fade * flick, 26); zig(a, bb, 3, '#ffffff', fade, 26);
      star(b.x, b.y, 16 * (1 - k * 0.5), '#ffffff', fade * Math.min(1, grow + 0.2), k * 3);
      halo(b.x, b.y, 28, '#8fd0ff', fade * 0.8);
    }
  } else if (e.id === 'bastion2') {
    // 방벽 돌진: 앞으로 밀고 나가는 방패 문양 + 연두 충격 호와 육각 파편
    const d = e.dir || 1, cy = y - 26, fx = x + d * s * 0.3 * out;
    halo(fx, cy, s * 0.5, '#c9f5a8', fade * 0.55);
    for (let i = 0; i < 5; i++) {       // 뒤로 끌리는 연두 줄무늬
      const yy = cy + (i - 2) * 10, L = s * 0.5 * out * (0.5 + rnd(i) * 0.6), g = ctx.createLinearGradient(fx, 0, fx - d * L, 0);
      g.addColorStop(0, 'rgba(230,255,210,0.9)'); g.addColorStop(1, 'rgba(160,230,130,0)');
      ctx.globalAlpha = fade; ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx, yy - 3); ctx.lineTo(fx - d * L, yy); ctx.lineTo(fx, yy + 3); ctx.closePath(); ctx.fill();
    }
    ctx.save(); ctx.translate(fx, cy); ctx.scale(d, 1);          // 방패
    const sc = 1 + 0.25 * (1 - out), W2 = 24 * sc, H2 = 32 * sc;
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = fade;
    const gr = ctx.createLinearGradient(-W2, -H2, W2, H2); gr.addColorStop(0, '#f2ffe0'); gr.addColorStop(1, '#78c15a');
    ctx.fillStyle = gr; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-W2, -H2 * 0.8); ctx.lineTo(W2, -H2 * 0.8); ctx.quadraticCurveTo(W2, H2 * 0.3, 0, H2); ctx.quadraticCurveTo(-W2, H2 * 0.3, -W2, -H2 * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#3f8a35'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -H2 * 0.6); ctx.lineTo(0, H2 * 0.55); ctx.moveTo(-W2 * 0.6, -H2 * 0.15); ctx.lineTo(W2 * 0.6, -H2 * 0.15); ctx.stroke();
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = fade; ctx.strokeStyle = '#f0ffe0'; ctx.lineWidth = 4 * (1 - k * 0.5);
    ctx.beginPath(); ctx.arc(fx + d * 6, cy, 46 + 30 * out, d > 0 ? -0.9 : Math.PI - 0.9, d > 0 ? 0.9 : Math.PI + 0.9); ctx.stroke();
    ground(s * 0.5 * out, 'rgba(200,245,170,1)', fade * 0.8, 0.5);
    for (let i = 0; i < 7; i++) star(fx + d * (20 + rnd(i) * 70) * out, cy + (rnd(i + 3) - 0.5) * 70, 4, '#ffffff', fade, i);
  } else if (e.id === 'ember2') {
    // 불씨 폭죽: 앞쪽 세 곳에서 시간차로 터지는 불꽃 폭죽(주황·노랑·분홍) + 떨어지는 불똥
    const d = e.dir || 1, cols = ['#ff8a2a', '#ffd24a', '#ff6fa0'];
    for (let i = 1; i <= 3; i++) {
      const kk = Math.max(0, Math.min(1, k * 1.9 - (i - 1) * 0.2)); if (kk <= 0) continue;
      const bx = x + d * 70 * i, by = y - 55 - i * 14, rr = 52 * (1 - Math.pow(1 - kk, 3)) * (0.85 + i * 0.1), c = cols[i - 1];
      halo(bx, by, 70, c, fade * (1 - kk) * 0.9);
      halo(bx, y - 4, 26, '#ffcf6a', fade * (1 - kk));
      ctx.globalAlpha = fade * (1 - kk); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx, by + 8 * kk); ctx.stroke();   // 쏘아 올린 줄기
      for (let j = 0; j < 16; j++) {
        const a = j * Math.PI / 8 + i, r0 = rr * 0.55, r1 = rr;
        ctx.globalAlpha = fade * (1 - kk); ctx.strokeStyle = j % 2 ? c : '#fff1b0'; ctx.lineWidth = 2.6 * (1 - kk) + 0.8;
        ctx.beginPath(); ctx.moveTo(bx + Math.cos(a) * r0, by + Math.sin(a) * r0); ctx.lineTo(bx + Math.cos(a) * r1, by + Math.sin(a) * r1); ctx.stroke();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(bx + Math.cos(a) * r1, by + Math.sin(a) * r1 + kk * kk * 20, 2.4 * (1 - kk) + 0.6, 0, Math.PI * 2); ctx.fill();
      }
      star(bx, by, 14 * (1 - kk), '#ffffff', fade * (1 - kk), kk * 2);
    }
  } else if (e.id === 'frost2') {
    // 빙결 구슬: 푸른 얼음 구슬이 터지며 눈꽃 결정과 서리 파동이 넓게 퍼짐
    const cy = y - 34, R = s * (0.22 + 0.5 * out);
    halo(x, cy, R * 1.6, '#8fd6ff', fade * 0.7);
    ground(s * 0.95 * out, 'rgba(190,235,255,1)', fade * 0.9, 0.45);
    ctx.globalAlpha = fade * 0.9; ctx.strokeStyle = '#e8f8ff'; ctx.lineWidth = 6 * (1 - k * 0.6);
    ctx.beginPath(); ctx.arc(x, cy, s * 0.7 * out, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = fade * 0.4; ctx.lineWidth = 16 * (1 - k * 0.6); ctx.strokeStyle = '#8fd6ff'; ctx.stroke();
    ctx.save(); ctx.translate(x, cy); ctx.rotate(k * 1.2); ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.save(); ctx.rotate(i * Math.PI / 3); ctx.globalAlpha = fade; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4 * (1 - k * 0.5);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R, 0); ctx.stroke();
      ctx.lineWidth = 2.4; for (const t of [0.45, 0.72]) { ctx.beginPath(); ctx.moveTo(R * t, 0); ctx.lineTo(R * t + R * 0.2, R * 0.2); ctx.moveTo(R * t, 0); ctx.lineTo(R * t + R * 0.2, -R * 0.2); ctx.stroke(); }
      ctx.restore();
    }
    ctx.restore();
    const og = ctx.createRadialGradient(x - 6, cy - 6, 2, x, cy, 24 * (1 - k * 0.5));
    og.addColorStop(0, '#ffffff'); og.addColorStop(0.5, '#a8e0ff'); og.addColorStop(1, '#4ea3e8');
    ctx.globalAlpha = fade; ctx.fillStyle = og; ctx.beginPath(); ctx.arc(x, cy, 24 * (1 - k * 0.5), 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 14; i++) { const a = rnd(i) * 6.28, r = s * 0.7 * out * (0.4 + rnd(i + 2) * 0.7); star(x + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6 + k * 20, 3 + rnd(i + 6) * 4, '#ffffff', fade * (0.5 + 0.5 * Math.sin(k * 14 + i)), a); }
  } else if (e.id === 'wilds2') {
    // 야성의 포효: 거대한 발톱 자국 세 줄 + 일그러진 충격 고리가 사방으로 밀어냄
    const cy = y - 30;
    halo(x, cy, s * 0.6 * out, '#ffd27a', fade * 0.8 * (k < 0.35 ? 1 : 0.5));
    for (let r = 0; r < 3; r++) {
      const kk = Math.max(0, Math.min(1, k * 1.9 - r * 0.12)); if (kk <= 0) continue;
      const R = s * (0.25 + 0.55 * (1 - Math.pow(1 - kk, 2)));
      ctx.globalAlpha = fade * (1 - kk * 0.8); ctx.strokeStyle = r % 2 ? '#fff0c0' : '#ffc24a'; ctx.lineWidth = 9 * (1 - kk) + 2;
      ctx.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, rr = R * (1 + (rnd(i + r * 7) - 0.5) * 0.12); ctx.lineTo(x + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.62); } ctx.closePath(); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 3; i++) {          // 발톱 자국: 굵은 주황 테 + 흰 심지, 위에서 아래로 그어짐
      const kk = Math.max(0, Math.min(1, k * 4 - i * 0.18)); if (kk <= 0) continue;
      const ox = (i - 1) * 34, x0 = x + ox - 40, y0 = cy - 80, ex = x0 + 70 * kk, ey = y0 + 150 * kk;
      ctx.lineCap = 'round'; ctx.globalAlpha = fade;
      for (const [w, c] of [[16, '#d9701a'], [11, '#ffb02e'], [5, '#ffffff']]) { ctx.strokeStyle = c; ctx.lineWidth = w * (1 - i * 0.12); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + 8, y0 + 80 * kk, ex, ey); ctx.stroke(); }
    }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, r0 = s * 0.2 + out * s * 0.25, r1 = r0 + 24 + rnd(i) * 40; ctx.globalAlpha = fade * 0.7; ctx.strokeStyle = '#fff0b0'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.62); ctx.lineTo(x + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.62); ctx.stroke(); }
    ground(s * 0.8 * out, 'rgba(255,200,90,1)', fade * 0.8, 0.5);
  } else if (e.id === 'gong2') {
    // 징 메아리: 화면 끝까지 번지는 황금 음파 고리 여러 겹 + 가운데서 반짝이는 징
    const cy = y - 30;
    halo(x, cy, s * 0.7, '#ffd45c', fade * 0.8);
    for (let i = 0; i < 6; i++) {
      const kk = Math.max(0, Math.min(1, k * 1.5 - i * 0.1)); if (kk <= 0) continue;
      const r = s * 2.0 * (1 - Math.pow(1 - kk, 2.2)) + 8;
      ctx.globalAlpha = (1 - kk) * 0.95; ctx.strokeStyle = i % 2 ? '#fff6cc' : '#ffcc40'; ctx.lineWidth = 9 * (1 - kk) + 1.5;
      ctx.beginPath(); ctx.ellipse(x, cy, r, r * 0.55, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = (1 - kk) * 0.35; ctx.lineWidth = 22 * (1 - kk); ctx.stroke();
    }
    const dr = 22 * (1 + 0.3 * Math.sin(k * 36) * (1 - k));
    const g = ctx.createRadialGradient(x - 5, cy - 5, 1, x, cy, dr); g.addColorStop(0, '#fffbe0'); g.addColorStop(0.55, '#ffd45c'); g.addColorStop(1, '#c98a1a');
    ctx.globalAlpha = fade; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, cy, dr, 0, Math.PI * 2); ctx.fill();
    star(x, cy, s * 0.3 * (1 - k), '#ffffff', fade, k);
    for (let i = 0; i < 16; i++) { const a = i * 0.39 + k * 2, r = s * 1.3 * out * (0.3 + rnd(i) * 0.7); star(x + Math.cos(a) * r, cy + Math.sin(a) * r * 0.55, 4 + rnd(i + 3) * 3, '#fff3b8', fade * 0.9, a); }
    ground(s * 1.3 * out, 'rgba(255,214,110,1)', fade * 0.7, 0.4);
  } else {
    halo(x, y - s * 0.2, s * 0.4, col, fade * 0.7);
  }
  ctx.restore();
}

// 스킬 기 모으기: 해머 색 고리가 줄어들며 조여 옵니다(발동 직전까지).
function drawCharge(p) {
  if (!p.cast) return;
  const h = HAMMERS[p.cast.id], s = h.skill;
  if (!s.wind || p.cast.t >= s.wind) return;
  const k = p.cast.t / s.wind;
  ctx.save();
  ctx.strokeStyle = h.color; ctx.lineWidth = 2 + k * 2; ctx.globalAlpha = 0.45 + 0.5 * k;
  ctx.beginPath(); ctx.arc(p.x, p.y - 20, 40 - k * 16, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawEffects() {
  for (const w of G.waves) {
    const col = Math.min(3, Math.floor((110 - w.life) / 12));
    if (!drawFxCell('fx/fx', w.friendly ? 3 : 2, col, w.x, GROUND - 14, 60, w.dir)) {
      ctx.fillStyle = w.friendly ? '#ffe7a1' : '#ff5f6d';
      ctx.beginPath();
      ctx.moveTo(w.x - 10, GROUND); ctx.lineTo(w.x + w.dir * 4, GROUND - w.h); ctx.lineTo(w.x + 10, GROUND); ctx.fill();
    }
  }
  for (const z of G.zones) if (z.cheese) {
    // 치즈 낙하: 바닥에 노란 경고, 위에서 치즈 덩어리가 점점 빨라지며 떨어집니다.
    const k = 1 - z.t / (z.t0 || 48);
    ctx.fillStyle = 'rgba(255,214,80,' + (0.12 + 0.22 * k) + ')'; ctx.fillRect(z.x - z.w / 2, z.y - z.h, z.w, z.h);
    ctx.fillStyle = 'rgba(40,20,0,' + (0.15 + 0.35 * k) + ')'; ctx.beginPath(); ctx.ellipse(z.x, z.y - 1, 22 * (0.4 + k), 5, 0, 0, Math.PI * 2); ctx.fill();
    drawCheese(z.x, -40 + (z.y - 18 + 40) * k * k, 17, k * 3 + z.x);
  }
  for (const z of G.zones) if (z.slow) {
    ctx.fillStyle = 'rgba(120,200,255,' + (0.22 + 0.1 * Math.sin(G.frame * 0.15)) + ')'; ctx.fillRect(z.x - z.w / 2, z.y - z.h, z.w, z.h);
    ctx.fillStyle = '#8fd8ff'; ctx.fillRect(z.x - z.w / 2, z.y - 3, z.w, 3);
    ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#e8f8ff'; ctx.fillText('⏱ 타임아웃', z.x, z.y - z.h / 2 + 4);
  }
  for (const z of G.zones) if (!z.cheese && !z.slow) {
    if (z.silence) { ctx.fillStyle = 'rgba(255,230,80,0.22)'; ctx.fillRect(z.x - z.w / 2, z.y - z.h, z.w, z.h); ctx.fillStyle = '#e8453c'; ctx.beginPath(); ctx.arc(z.x, z.y - z.h * Math.min(1, 0.2 + (1 - z.t / (z.t0 || 42))), 16, 0, 6.3); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('신고', z.x, z.y - z.h * Math.min(1, 0.2 + (1 - z.t / (z.t0 || 42))) + 4); }
    ctx.fillStyle = 'rgba(255,80,100,' + (0.18 + (z.t % 10 < 5 ? 0.14 : 0)) + ')';
    ctx.fillRect(z.x - z.w / 2, z.y - z.h, z.w, z.h);
    ctx.fillStyle = '#ff5f6d'; ctx.fillRect(z.x - z.w / 2, z.y - 3, z.w, 3);
  }
  for (const e of G.fx) {
    ctx.globalAlpha = Math.min(1, e.t / 10);
    if (e.type === 'num') {
      ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 3; ctx.strokeStyle = '#1d1430';
      const y = e.y - (40 - Math.min(40, e.t)) * 0.4;
      ctx.strokeText(e.text, e.x, y); ctx.fillStyle = e.color; ctx.fillText(e.text, e.x, y);
    } else if (e.type === 'ring') {
      ctx.strokeStyle = e.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.r * (1 - e.t / 30), 0, Math.PI * 2); ctx.stroke();
    } else if (e.type === 'spark') {
      const col = Math.min(3, Math.floor((10 - e.t) / 2.5));
      if (!drawFxCell('fx/fx', 0, col, e.x, e.y, 40, 1)) {
        ctx.strokeStyle = e.color; ctx.lineWidth = 2;
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05, r = 16 - e.t;
          ctx.beginPath(); ctx.moveTo(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r); ctx.lineTo(e.x + Math.cos(a) * (r + 8), e.y + Math.sin(a) * (r + 8)); ctx.stroke();
        }
      }
    } else if (e.type === 'bolt') {
      // 굵은 빛줄기(바깥 번짐 + 안쪽 흰 심)가 번쩍이며 꽂힙니다.
      const jag = (w) => {
        ctx.beginPath(); ctx.moveTo(e.x + 8, 0);
        for (let y = 40; y < e.y; y += 40) ctx.lineTo(e.x + ((y / 40) % 2 ? -9 : 9) * (1 + (e.t % 3) * 0.1), y);
        ctx.lineTo(e.x, e.y); ctx.lineWidth = w; ctx.stroke();
      };
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(120,200,255,0.55)'; jag(10);
      ctx.strokeStyle = '#eaf8ff'; jag(3);
      ctx.fillStyle = 'rgba(234,248,255,0.8)';
      ctx.beginPath(); ctx.arc(e.x, e.y, 10 + (e.t % 4) * 2, 0, Math.PI * 2); ctx.fill();
    } else if (e.type === 'burst') {
      // 해머 색 방사선: 중심에서 퍼지며 짧게 남습니다.
      const k = 1 - e.t / e.life, n = e.spokes || 12, len = e.r * (0.35 + 0.65 * k);
      ctx.strokeStyle = e.color; ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + e.t * 0.02, r0 = len * 0.55;
        ctx.moveTo(e.x + Math.cos(a) * r0, e.y + Math.sin(a) * r0 * 0.6);
        ctx.lineTo(e.x + Math.cos(a) * len, e.y + Math.sin(a) * len * 0.6);
      }
      ctx.stroke();
    } else if (e.type === 'sig') {
      drawSig(e);
    } else if (e.type === 'skill') {
      // 스킬 전용 효과 시트(행: 0얼음 1화염 2연타 3징). 4프레임을 수명 동안 넘깁니다.
      const col = Math.min(3, Math.floor((1 - e.t / e.life) * 4));
      drawFxCell('fx/skill-' + (e.sheet || 'new'), e.row, col, e.x, e.y, e.size, 1);
    } else if (e.type === 'pillar') {
      // 하늘에서 바닥까지 내리꽂는 빛기둥: 갑자기 굵어졌다가 가늘게 사라집니다.
      const k = 1 - e.t / e.life, wd = e.w * 1.7 * (k < 0.2 ? 0.5 + k / 0.4 : 1 - (k - 0.2) / 0.9) + 3;
      const g = ctx.createLinearGradient(0, e.y - e.h, 0, e.y);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.55, e.color); g.addColorStop(1, e.color);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, e.t / 8) * 0.85;
      ctx.fillStyle = g; ctx.fillRect(e.x - wd / 2, e.y - e.h, wd, e.h);
      ctx.globalAlpha = Math.min(1, e.t / 8) * 0.9; ctx.fillStyle = '#fff'; ctx.fillRect(e.x - wd / 8, e.y - e.h * 0.8, wd / 4, e.h * 0.8);
      ctx.globalAlpha = Math.min(1, e.t / 8) * 0.6; ctx.fillStyle = e.color;
      ctx.beginPath(); ctx.ellipse(e.x, e.y, wd * 1.1, wd * 0.28, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (e.type === 'shock') {
      // 바닥을 훑는 충격 고리: 두꺼운 빛 테두리가 납작한 타원으로 퍼집니다.
      const k = 1 - e.t / e.life, r = e.r * Math.sqrt(k);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - k) * 0.9;
      ctx.strokeStyle = e.color; ctx.lineWidth = 7 * (1 - k) + 1.5;
      ctx.beginPath(); ctx.ellipse(e.x, e.y, r, r * 0.22, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * (1 - k) + 0.5;
      ctx.beginPath(); ctx.ellipse(e.x, e.y, r * 0.96, r * 0.2, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    } else if (e.type === 'embers') {
      // 반짝이 가루: 모양은 번호로 정해져 있고, 위로 솟았다가 흩어집니다.
      const k = 1 - e.t / e.life, n = e.n || 18;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const a = Math.sin(i * 12.9898) * 43758.5453, rnd = a - Math.floor(a), b = Math.sin(i * 78.233) * 12345.678, rn2 = b - Math.floor(b);
        const px = e.x + (rnd - 0.5) * 2 * e.spread * (0.4 + k), py = e.y - (e.up || 40) * k * (0.5 + rn2) + (e.fall || 0) * k * k * 30;
        ctx.globalAlpha = (1 - k) * 0.95; ctx.fillStyle = i % 3 === 0 ? '#fff' : e.color;
        const s = (2 + rn2 * 3) * (1 - k * 0.6);
        ctx.fillRect(Math.round(px - s / 2), Math.round(py - s / 2), Math.ceil(s), Math.ceil(s));
      }
      ctx.restore();
    } else if (e.type === 'crescent') {
      // 휘두른 초승달 궤적: 앞쪽으로 번쩍 그어지고 얇아집니다.
      const k = 1 - e.t / e.life, d = e.dir || 1, r = e.r * (0.7 + 0.5 * k);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (1 - k) * 0.95;
      ctx.lineCap = 'round';
      ctx.strokeStyle = e.color; ctx.lineWidth = 9 * (1 - k) + 2;
      ctx.beginPath(); ctx.arc(e.x - d * r * 0.3, e.y, r, d > 0 ? -1.15 : Math.PI - 1.15, d > 0 ? 1.15 : Math.PI + 1.15); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(e.x - d * r * 0.3, e.y, r, d > 0 ? -1.0 : Math.PI - 1.0, d > 0 ? 1.0 : Math.PI + 1.0); ctx.stroke();
      ctx.restore();
    } else if (e.type === 'dust') {
      // 착지 먼지: 발밑에서 작은 덩어리가 바깥으로 퍼집니다.
      const k = 1 - e.t / e.life, n = e.big ? 7 : 5, r = (e.big ? 16 : 10) * (0.4 + k);
      ctx.fillStyle = '#e9dcc4';
      for (let i = 0; i < n; i++) {
        const dir = (i / (n - 1)) * 2 - 1;
        ctx.beginPath(); ctx.arc(e.x + dir * r * 1.6, e.y - 2 - (1 - k) * 4, 2 + (1 - k) * 3, 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.type === 'banner') {
      // 스킬 이름 띠: 위에서 밀고 들어와 잠깐 멈추고 사라집니다.
      const k = 1 - e.t / e.life, slide = k < 0.15 ? (1 - k / 0.15) * -60 : 0;
      const y = 166 + slide;
      ctx.save(); ctx.translate(Math.round(camX), 0);
      ctx.fillStyle = 'rgba(14,10,26,0.72)'; ctx.fillRect(0, y - 26, W, 40);
      ctx.fillStyle = e.color; ctx.fillRect(0, y - 26, W, 3); ctx.fillRect(0, y + 11, W, 3);
      ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = '#120a1e'; ctx.strokeText(e.text, W / 2, y + 4);
      ctx.fillStyle = e.color; ctx.fillText(e.text, W / 2, y + 4);
      ctx.restore();

    } else if (e.type === 'cheeseburst') {
      const k = 1 - e.t / e.life;
      ctx.fillStyle = '#ffd34e';
      for (let i = 0; i < 12; i++) { const a = i * 0.52 + 0.3, r = 8 + k * 38 * (0.6 + (i % 3) * 0.25); ctx.fillRect(e.x + Math.cos(a) * r - 2, e.y - 10 - Math.abs(Math.sin(a)) * r * 0.9 + k * k * 22, 4, 4); }
    } else if (e.type === 'slam') {
      // 발바닥이 찍힌 칸(오른쪽 절반)을 쓰고, 바닥에 깔리며 사라집니다.
      const s = keyedSheet('fx/paw');
      if (s) {
        ctx.globalAlpha = Math.min(1, e.t / 8);
        ctx.drawImage(s, s.width / 2, 0, s.width / 2, s.height, e.x - e.w / 2, e.y - 56, e.w, 56);
        ctx.globalAlpha = 1;
      }
    }
    ctx.globalAlpha = 1;
  }
}

function text(s, x, y, size, color, align) {
  ctx.font = 'bold ' + size + 'px sans-serif'; ctx.textAlign = align || 'left';
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,12,36,0.85)'; ctx.strokeText(s, x, y);
  ctx.fillStyle = color || '#fff'; ctx.fillText(s, x, y);
}

// ---------- 처음 하는 사람을 위한 조작 도움말 ----------
// 1장 앞 방들에서 한 번씩만 보여 줍니다. 본 개수는 브라우저에 남깁니다.
// 첫 방에는 이미 조작 안내가 있으니 둘째 방부터 하나씩 보여 줍니다.
const TIPS = [
  '맞기 직전에 대시하면 저스트 회피! 다음 일격이 1.8배',
  '적을 밟아 튀어 오른 뒤 다시 ↓+Z — 공중에서 계속 밟을 수 있다',
  '텐션이 꽉 차 하이라이트가 되면 X로 필살기',
];
let tipsSeen = 0, tipText = '', tipT = 0;
try { tipsSeen = +(localStorage.getItem('rag-remix-tips') || 0) || 0; } catch (e) { /* 저장소를 못 쓰면 처음부터 */ }
function roomTip() {
  if (G.chapter !== 0 || G.room !== tipsSeen + 1 || tipsSeen >= TIPS.length) return;
  tipText = TIPS[tipsSeen]; tipT = 360;
  tipsSeen++;
  try { localStorage.setItem('rag-remix-tips', tipsSeen); } catch (e) { /* 무시 */ }
}
// 시청자 요청: 화면 위쪽 가운데에 작게 표시합니다(진행 중 · 성공 · 실패).
// 오늘의 방송 컨셉: 왼쪽 아래에 작게 표시합니다.
function drawConcept() {
  const c = G.concept;
  if (!c || c.id === 'normal' || G.state !== 'play') return;
  ctx.save();
  ctx.font = 'bold 10px sans-serif';
  const label = '컨셉 · ' + c.name;
  const w = ctx.measureText(label).width + 14;
  ctx.fillStyle = 'rgba(18,14,34,0.7)'; ctx.fillRect(10, 70, w, 15);
  text(label, 17, 81, 10, '#ffd9a8');
  ctx.restore();
}
function drawMission() {
  const m = G.mission;
  if (!m || G.state !== 'play') return;
  const done = m.state === 'done', fail = m.state === 'fail';
  let label = m.text;
  if (m.id === 'fast' && m.state === 'on') label += ' · ' + Math.max(0, 40 - Math.floor(m.t / 60)) + '초';
  if (m.id === 'kills' && m.state === 'on') label += ' · ' + Math.min(m.n || 0, 6) + '/6';
  if (m.id === 'reflect' && m.state === 'on') label += ' · ' + Math.min(m.n || 0, 3) + '/3';
  if (m.id === 'just2' && m.state === 'on') label += ' · ' + Math.min(m.n || 0, 2) + '/2';
  if (m.id === 'air' && m.state === 'on') label += ' · ' + Math.min(m.n || 0, 4) + '/4';
  if (m.id === 'dashes' && m.state === 'on') label += ' · ' + Math.min(m.n || 0, 3) + '/3';
  if (m.id === 'combo' && m.state === 'on') label += ' · ' + Math.min(G.hits, 10) + '/10';
  if (done) label = '✔ 달성! ' + m.text.replace('시청자 요청: ', '');
  if (fail) label = '✖ ' + m.text.replace('시청자 요청: ', '') + ' (실패)';
  ctx.save();
  ctx.globalAlpha = fail ? 0.55 : 1;
  ctx.font = 'bold 11px sans-serif';
  const w = ctx.measureText(label).width + 24;
  ctx.fillStyle = 'rgba(18,14,34,0.8)'; ctx.fillRect(W / 2 - w / 2, 8, w, 20);
  ctx.strokeStyle = done ? '#8be8a8' : fail ? '#7a7490' : '#ffe45c'; ctx.lineWidth = 1; ctx.strokeRect(W / 2 - w / 2 + 0.5, 8.5, w - 1, 19);
  text(label, W / 2, 22, 11, done ? '#d6ffe3' : fail ? '#a8a2c0' : '#fff3b0', 'center');
  ctx.restore();
}
function drawTip() {
  if (tipT <= 0 || G.state !== 'play') return;
  tipT--;
  ctx.save();
  ctx.globalAlpha = Math.min(1, tipT / 30, (360 - tipT) / 15);
  ctx.font = 'bold 11px sans-serif';
  const w = ctx.measureText(tipText).width + 24;
  ctx.fillStyle = 'rgba(18,14,34,0.8)'; ctx.fillRect(W / 2 - w / 2, 46, w, 20);
  ctx.strokeStyle = '#9ff3ff'; ctx.lineWidth = 1; ctx.strokeRect(W / 2 - w / 2 + 0.5, 46.5, w - 1, 19);
  text('도움말 · ' + tipText, W / 2, 60, 11, '#e8fbff', 'center');
  ctx.restore();
}


// 치즈 덩어리(구멍 숭숭 뚫린 쐐기 모양).
function drawCheese(x, y, s, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(rot) * 0.5);
  ctx.lineWidth = 2; ctx.strokeStyle = '#8a5a12'; ctx.lineJoin = 'round';
  ctx.fillStyle = '#ffdc5e';
  ctx.beginPath(); ctx.moveTo(-s, s * 0.55); ctx.lineTo(s, s * 0.55); ctx.lineTo(s * 0.75, -s * 0.5); ctx.lineTo(-s * 0.95, -s * 0.15); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffeb9a'; ctx.beginPath(); ctx.moveTo(-s * 0.95, -s * 0.15); ctx.lineTo(s * 0.75, -s * 0.5); ctx.lineTo(s * 0.55, -s * 0.72); ctx.lineTo(-s * 0.7, -s * 0.4); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#e8a82a';
  for (const [hx, hy, hr] of [[-0.45, 0.15, 0.2], [0.2, 0.25, 0.26], [0.5, -0.1, 0.14], [-0.1, -0.2, 0.12]]) { ctx.beginPath(); ctx.arc(hx * s, hy * s, hr * s, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
// 물병 연출: 배경에 상체만 거대하게 나온 라그가 오른손 물병을 위아래로 마구 흔들다가(0~140프레임)
// 입구가 펑 터지며 물이 솟구치고 바닥이 물바다가 됩니다(라그 모습은 그림 시트, 물과 뚜껑은 코드).
const BOTTLE_BURST = 140;
function drawBottle(e) {
  const el = e.life - e.t, rise = Math.min(1, el / 22), leave = Math.min(1, e.t / 26), a = Math.min(rise, leave);
  const sheet = keyedSheet('fx/bottle-giant');
  ctx.save(); ctx.translate(camX, 0);   // 월드 안에서 그리므로 화면 고정 위치로 되돌립니다.
  // 라그: 바닥선 아래로 잘려 배경 속에 서 있는 느낌
  ctx.beginPath(); ctx.rect(0, 0, W, GROUND - 6); ctx.clip();
  const burst = el >= BOTTLE_BURST;
  const fr = el < 14 ? 0 : burst ? 4 : el < 100 ? (Math.floor(el / 8) % 2 ? 2 : 1) : (Math.floor(el / 6) % 2 ? 2 : 3);
  const amp = el < 14 ? 0 : burst ? 0 : 6 + Math.min(1, el / 100) * 22;
  const bob = Math.sin(el * 0.75) * amp, trem = !burst && el > 100 ? Math.sin(el * 2.3) * 2.2 : 0;
  const hh = 282, cx = W * 0.66, dh = hh * 0.965;   // 시트 맨 아래 가장자리 번짐은 잘라 냅니다
  const MOUTH = [[0.2, 0.48], [0.26, 0.04], [0.35, 0.7], [0.28, 0.19], [0.18, 0.33]][fr];
  const top = GROUND - 2 - dh + (1 - rise) * dh * 0.7 + (burst ? Math.min(6, (el - BOTTLE_BURST) * 0.8) : 0) + bob * 0.35;
  let ww = 160;
  if (sheet) {
    const fw = sheet.width / 5; ww = fw * dh / (sheet.height * 0.965);
    ctx.globalAlpha = a * 0.97;
    ctx.drawImage(sheet, fr * fw, 0, fw, sheet.height * 0.965, cx - ww / 2 + trem, top, ww, dh);
  }
  const mx = cx - ww / 2 + MOUTH[0] * ww + trem, my = top + MOUTH[1] * dh;
  ctx.globalAlpha = a;
  if (!burst && el > 70) {   // 흔들수록 병에서 거품과 물방울이 새어 나옴
    const n = Math.floor((el - 70) / 6);
    for (let i = 0; i < n && i < 10; i++) { const ph = (el * 1.3 + i * 17) % 40; ctx.fillStyle = '#d6f3ff'; ctx.beginPath(); ctx.arc(mx + (i % 5 - 2) * 5, my - ph * 0.8, 1.5 + (i % 3), 0, 6.3); ctx.fill(); }
  }
  if (burst) {
    const k = el - BOTTLE_BURST;
    // 뚜껑이 포물선으로 날아감
    if (k < 60) { ctx.fillStyle = '#3a7bd5'; ctx.fillRect(mx - 140 * k / 60 + 40 * k / 60, my - Math.sin(k / 60 * Math.PI) * 120 + k * k * 0.01, 6, 4); }
    // 솟구치는 물기둥과 쏟아지는 물줄기
    for (let i = 0; i < 90; i++) {
      const ph = (k * 1.6 + i * 7.7) % 80, ang = -1.57 + (((i * 53) % 21) - 10) / 10 * 0.55 - 0.35, sp = 4.2 + (i % 6) * 0.6;
      const x = mx + Math.cos(ang) * sp * ph * 0.5 - ph * 0.9, y = my + Math.sin(ang) * sp * ph * 0.62 + 0.085 * ph * ph;
      if (y > GROUND + 6 || k > 150 + (i % 10) * 4) continue;
      ctx.globalAlpha = a * Math.min(1, (150 - k) / 60) * (0.9 - ph / 130);
      ctx.fillStyle = i % 3 ? '#8fd8ff' : '#e8f8ff';
      ctx.beginPath(); ctx.arc(x, y, 2 + (i % 4) * 0.8, 0, 6.3); ctx.fill();
    }
    // 위에서 바닥으로 쏟아지는 폭포
    ctx.globalAlpha = a * Math.min(1, k / 12) * Math.max(0, 1 - Math.max(0, k - 120) / 40) * 0.55;
    ctx.fillStyle = '#9fdcff';
    const fx0 = mx - 150, fw0 = 70;
    ctx.fillRect(fx0, my + 20, fw0, GROUND - my);
    ctx.globalAlpha *= 0.8; ctx.fillStyle = '#e8f8ff';
    for (let i = 0; i < 8; i++) ctx.fillRect(fx0 + 6 + i * 8, my + 20 + ((el * 9 + i * 29) % (GROUND - my)), 3, 14);
  }
  ctx.restore();
}
// 젖은 상태: 위에서 물방울이 떨어지고 바닥이 반짝입니다.
function drawWet() {
  if (!(G.wet > 0)) return;
  const k = Math.min(1, G.wet / 60);
  ctx.save();
  // 홍수: 병이 터진 직후 바닥에 물이 차올랐다가 천천히 빠집니다.
  const fl = 22 * Math.min(1, (780 - G.wet) / 50) * Math.min(1, G.wet / 160);
  if (fl > 0.5) {
    ctx.beginPath(); ctx.moveTo(0, GROUND + 30);
    for (let x = 0; x <= W; x += 8) ctx.lineTo(x, GROUND + 2 - fl + Math.sin(x * 0.06 + G.frame * 0.12) * 2.5 + Math.sin(x * 0.13 - G.frame * 0.2) * 1.2);
    ctx.lineTo(W, GROUND + 30); ctx.closePath();
    const wg = ctx.createLinearGradient(0, GROUND - fl, 0, GROUND + 30);
    wg.addColorStop(0, 'rgba(150,220,255,0.55)'); wg.addColorStop(1, 'rgba(60,140,210,0.62)');
    ctx.fillStyle = wg; ctx.fill();
    ctx.strokeStyle = 'rgba(235,250,255,0.8)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.globalAlpha = 0.5 * k; ctx.fillStyle = '#9fdcff';
  for (let i = 0; i < 40; i++) {
    const x = (i * 97 + (G.frame * (0.6 + (i % 3) * 0.2))) % W, y = (G.frame * (3 + (i % 4)) + i * 53) % (GROUND + 12);
    ctx.fillRect(x, y, 1.5, 6);
  }
  const g = ctx.createLinearGradient(0, GROUND - 4, 0, GROUND + 16);
  g.addColorStop(0, 'rgba(150,215,255,' + 0.38 * k + ')'); g.addColorStop(1, 'rgba(150,215,255,0)');
  ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, GROUND - 4, W, 20);
  ctx.globalAlpha = 0.45 * k; ctx.fillStyle = '#fff';
  for (let i = 0; i < 6; i++) ctx.fillRect(((i * 131 + G.frame * 1.3) % W), GROUND + 2 + (i % 3) * 4, 16, 1.5);
  ctx.restore();
}
// 백만 원 후원 연출: 화면이 어두워지며 금빛 동전이 쏟아지고 큰 금액이 번쩍입니다.
function drawCine(e) {
  const k = 1 - e.t / e.life, inK = Math.min(1, k * 6), outK = Math.min(1, e.t / 24), a = inK * outK;
  ctx.save();
  ctx.fillStyle = 'rgba(8,4,22,' + 0.62 * a + ')'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, 46 * a); ctx.fillRect(0, H - 46 * a, W, 46 * a);
  // 금빛 방사선
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.28 * a;
  ctx.translate(W / 2, H / 2 - 6);
  for (let i = 0; i < 14; i++) { ctx.rotate(Math.PI * 2 / 14); ctx.fillStyle = i % 2 ? '#ffd36b' : '#ff9de6'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, -20 - Math.sin(e.t * 0.1 + i) * 8); ctx.lineTo(W, 20); ctx.fill(); }
  ctx.restore();
  // 쏟아지는 동전
  for (let i = 0; i < 46; i++) {
    const x = (i * 71 + 13) % W, sp = 3 + (i % 5) * 1.1, y = ((k * 200 * sp + i * 37) % (H + 40)) - 20;
    ctx.globalAlpha = a; ctx.fillStyle = '#ffd36b'; ctx.beginPath(); ctx.ellipse(x, y, 5 * Math.abs(Math.cos(e.t * 0.2 + i)) + 1, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6c4'; ctx.fillRect(x - 1, y - 3, 1.5, 3);
  }
  // 큰 금액
  const pop = 1 + 0.18 * Math.max(0, Math.sin(Math.min(1, k * 5) * Math.PI)) + 0.03 * Math.sin(e.t * 0.5);
  ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.translate(W / 2, H / 2 - 4); ctx.scale(pop, pop);
  ctx.font = 'bold 46px sans-serif'; ctx.lineWidth = 8; ctx.strokeStyle = '#3a1a00'; ctx.strokeText('₩1,000,000', 0, 10);
  const hue = (e.t * 8) % 360; ctx.fillStyle = 'hsl(' + hue + ',95%,66%)'; ctx.fillText('₩1,000,000', 0, 10);
  ctx.font = 'bold 15px sans-serif'; ctx.lineWidth = 4; ctx.strokeText('큰손 후원 추랑이의 폭탄 후원!', 0, 40); ctx.fillStyle = '#fff'; ctx.fillText('큰손 후원 추랑이의 폭탄 후원!', 0, 40);
  ctx.restore();
}
// ----- 큰손 등장 장면: 날아와 박히는 후원 알림, 올려다보기·내려다보기 컷 -----
const CARD = { x: W / 2 - 150, y: 18, w: 300, h: 214 };
function paintCard() {
  const { w, h } = CARD;
  ctx.fillStyle = '#ffd36b'; ctx.fillRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12);
  ctx.fillStyle = '#2a1438'; ctx.fillRect(-w / 2, -h / 2, w, h);
  const art = img('cut/bighand-donate'), iw = w - 16, ih = h - 62;
  ctx.save(); ctx.beginPath(); ctx.rect(-w / 2 + 8, -h / 2 + 8, iw, ih); ctx.clip();
  if (ready(art)) {
    const s = Math.max(iw / art.naturalWidth, ih / art.naturalHeight);
    ctx.drawImage(art, -art.naturalWidth * s / 2, -h / 2 + 8 + (ih - art.naturalHeight * s) / 2, art.naturalWidth * s, art.naturalHeight * s);
  } else {
    ctx.fillStyle = '#ffb3d9'; ctx.fillRect(-w / 2 + 8, -h / 2 + 8, iw, ih);
    const face = img('foes/sponsor-normal');
    if (ready(face)) ctx.drawImage(face, -face.width * 2.1, -h / 2 + 14, face.width * 4.2, face.height * 4.2);
  }
  ctx.restore();
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 15px sans-serif'; ctx.fillStyle = '#ffe45c'; ctx.fillText('★ 큰손 님이 1,000,000원 후원!', 0, h / 2 - 30);
  ctx.font = '12px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('"라그 너, 내가 누군지 알지?"', 0, h / 2 - 11);
}
function drawSceneCard() {
  const sc = G.scene;
  if (!sc || (sc.step !== 'fly' && sc.step !== 'burst')) return;
  const cx = CARD.x + CARD.w / 2, cy = CARD.y + CARD.h / 2;
  const t = G.state === 'talk' ? 0 : sc.t;
  let scale = 1, rot = -0.045, dx = 0, dy = 0;
  if (sc.step === 'fly' && G.state !== 'talk') {
    if (t < 20) return;
    const k = Math.min(1, (t - 20) / 46), e = k * k * k;   // 멀리서 점점 빨라지며 다가옵니다
    scale = 0.03 + 0.97 * e; rot = -0.045 + (1 - k) * 2.4;
    dx = (1 - e) * 170; dy = -(1 - e) * 60;
  }
  if (sc.step === 'burst' && G.state !== 'talk') {
    if (t >= 70 && t > 96) return;
    if (t < 70) { const a = t / 70 * 6; dx = (t % 2 ? a : -a); }
  }
  const broken = sc.step === 'burst' && G.state !== 'talk' && t >= 70;
  // 박힌 자리의 금
  if ((sc.step === 'burst' || sc.t >= 66) && !broken) {
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const a = i * 0.449 + 0.2, r0 = 96 + (i % 3) * 20;
      let x = cx + Math.cos(a) * r0 * 1.45, y = cy + Math.sin(a) * r0;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 1; j <= 3; j++) { x += Math.cos(a + (j % 2 ? 0.5 : -0.45)) * 18; y += Math.sin(a + (j % 2 ? 0.5 : -0.45)) * 18; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    ctx.restore();
  }
  if (!broken) {
    ctx.save(); ctx.translate(cx + dx, cy + dy); ctx.rotate(rot); ctx.scale(scale, scale); paintCard(); ctx.restore();
  } else {
    // 알림이 조각나며 터집니다.
    const k = (t - 70) / 26;
    for (let i = 0; i < 12; i++) {
      const gx = i % 4, gy = Math.floor(i / 4), pw = CARD.w / 4, ph = CARD.h / 3;
      const ox = -CARD.w / 2 + gx * pw + pw / 2, oy = -CARD.h / 2 + gy * ph + ph / 2;
      ctx.save(); ctx.globalAlpha = 1 - k;
      ctx.translate(cx + ox * (1 + k * 2.2), cy + oy * (1 + k * 2.2) + k * k * 60); ctx.rotate((i % 2 ? 1 : -1) * k * 2.5);
      ctx.beginPath(); ctx.rect(-pw / 2, -ph / 2, pw, ph); ctx.clip();
      ctx.translate(-ox, -oy); paintCard(); ctx.restore();
    }
    ctx.fillStyle = 'rgba(255,240,190,' + Math.max(0, 0.7 - k) + ')'; ctx.fillRect(0, 0, W, H);
  }
}
let povStart = 0, povKind = null;
function drawPov() {
  let kind = null;
  if (G.scene && G.scene.step === 'povLow') kind = 'low';
  else if (G.scene && G.scene.step === 'povHigh') kind = 'high';
  else if (G.povTalk && G.state === 'talk') kind = G.talk.lines[G.talk.at][0] === '라그' ? 'high' : 'low';
  if (kind !== povKind) { povKind = kind; povStart = performance.now(); }
  if (!kind) return;
  const age = (performance.now() - povStart) / 1000, zoom = 1.02 + Math.min(0.1, age * 0.02);
  const art = img('cut/bighand-' + kind);
  ctx.save();
  ctx.fillStyle = '#0b0716'; ctx.fillRect(0, 0, W, H);
  if (ready(art)) {
    const s = Math.max(W / art.naturalWidth, H / art.naturalHeight) * zoom, aw = art.naturalWidth * s, ah = art.naturalHeight * s;
    // 올려다볼 때는 화면이 위로, 내려다볼 때는 아래로 천천히 흐릅니다.
    const drift = Math.min(1, age / 3);
    ctx.drawImage(art, (W - aw) / 2, (H - ah) * (kind === 'low' ? 0.7 - 0.5 * drift : 0.2 + 0.4 * drift), aw, ah);
  } else if (kind === 'low') {
    const face = img('foes/sponsor-tell');
    ctx.fillStyle = '#2b1c4a'; ctx.fillRect(0, 0, W, H);
    if (ready(face)) ctx.drawImage(face, W / 2 - face.width * 3 * zoom, 250 - face.height * 6 * zoom, face.width * 6 * zoom, face.height * 6 * zoom);
    ctx.fillStyle = '#4b3a7a'; ctx.fillRect(60, 250, W - 120, 40);
  } else {
    ctx.strokeStyle = '#3a2a66';
    for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 14, 140); ctx.lineTo(W / 2 + i * 120, H); ctx.stroke(); }
    const rag = img('rag-portrait-pixel');
    if (ready(rag)) ctx.drawImage(rag, W / 2 - 22 * zoom, 130, 44 * zoom, 60 * zoom);
  }
  // 위아래 검은 띠와 시점 이름
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, 24);
  ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#ffe45c';
  ctx.fillText(kind === 'low' ? '▲ 라그가 올려다본 큰손' : '▼ 큰손이 내려다본 라그', 12, 16);
  ctx.restore();
}
function drawBuffs() {
  const p = G.player, list = [['bPower', '공격↑', '#ffe45c', 1], ['bHaste', '이속↑', '#9ff3ff', 1], ['dFragile', '피해↑', '#ff8b9f', 0], ['dFlip', '반전', '#ff8b9f', 0], ['dSlow', '이속↓', '#ff8b9f', 0], ['dWeak', '공격↓', '#ff8b9f', 0], ['dSilence', '스킬 봉인', '#ff8b9f', 0]];
  let x = 180;
  ctx.save(); ctx.font = 'bold 10px sans-serif'; ctx.textBaseline = 'middle';
  if (G.wet > 0) { ctx.fillStyle = 'rgba(18,14,34,0.8)'; ctx.fillRect(x, 10, 62, 12); ctx.fillStyle = '#6cc8ff'; ctx.fillRect(x, 10, 62 * Math.min(1, G.wet / 780), 12); ctx.fillStyle = '#10243a'; ctx.fillText('▼ 젖음 ' + Math.ceil(G.wet / 60) + 's', x + 3, 16.5); x += 65; }
  for (const [k, name, col, good] of list) if (p[k] > 0) {
    const w = 62;
    ctx.fillStyle = 'rgba(18,14,34,0.8)'; ctx.fillRect(x, 10, w, 12);
    ctx.fillStyle = col; ctx.globalAlpha = 0.9; ctx.fillRect(x, 10, w * Math.min(1, p[k] / 480), 12); ctx.globalAlpha = 1;
    ctx.fillStyle = good ? '#1d1a2c' : '#fff'; ctx.fillText((good ? '▲ ' : '▼ ') + name + ' ' + Math.ceil(p[k] / 60) + 's', x + 3, 16.5);
    x += w + 3;
  }
  ctx.restore();
}
// 후원 알림 카드: 화면 위에서 내려와 잠시 머뭅니다. 바탕은 GPT가 그린 움짤 시트(6프레임)를 3조각으로 늘려 쓰고,
// 금액에 따라 색을 바꿉니다(1천=금색, 1만=청록, 10만=분홍, 100만=무지개). 글자는 코드로 얹습니다.
function drawDonation(e) {
  const k = e.t / e.life, slide = Math.min(1, (1 - k) * 8, k * 8), y = (e.sponsor && e.amount >= 1000000 ? 54 : 30) - (1 - slide) * 130, x = W / 2 - 170, cw = 340;
  const tier = e.sponsor ? (e.amount >= 1000000 ? 3 : e.amount >= 100000 ? 2 : e.amount >= 10000 ? 1 : 0) : (e.good ? 0 : 2);
  const col = ['#ffd36b', '#7fe3ff', '#ff9de6', 'hsl(' + ((G.frame * 6) % 360) + ',95%,70%)'][tier];
  const sheet = keyedSheet('fx/donate-alert');
  ctx.save(); ctx.globalAlpha = Math.min(1, slide * 1.2);
  if (sheet) {
    const fw = sheet.width / 6, fr = Math.floor((e.life - e.t) / 5) % 6, sy = sheet.height * (235 / 724), sh = sheet.height * (260 / 724), s = 0.42;
    const sx0 = fr * fw, L = fw * (150 / 362), R = fw * (82 / 362), M = fw - L - R;
    ctx.filter = ['none', 'hue-rotate(150deg)', 'hue-rotate(290deg)', 'hue-rotate(' + ((G.frame * 6) % 360) + 'deg)'][tier];
    const dh = sh * s;
    ctx.drawImage(sheet, sx0, sy, L, sh, x, y, L * s, dh);
    ctx.drawImage(sheet, sx0 + L, sy, M, sh, x + L * s, y, cw - L * s - R * s, dh);
    ctx.drawImage(sheet, sx0 + L + M, sy, R, sh, x + cw - R * s, y, R * s, dh);
    ctx.filter = 'none';
  } else { ctx.fillStyle = 'rgba(24,16,40,0.92)'; ctx.fillRect(x, y + 20, cw, 70); }
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const tx = x + 74, base = y + 38;
  ctx.font = 'bold 11px sans-serif'; ctx.lineWidth = 3; ctx.strokeStyle = '#06101f';
  const head = '★ ' + e.name + '님이 ' + e.amount.toLocaleString() + '원 후원!';
  ctx.strokeText(head, tx, base); ctx.fillStyle = col; ctx.fillText(head, tx, base);
  ctx.font = '11px sans-serif'; const msg = '"' + e.msg + '"';
  ctx.strokeText(msg, tx, base + 15); ctx.fillStyle = '#fff'; ctx.fillText(msg, tx, base + 15);
  if (e.label) { ctx.font = 'bold 10px sans-serif'; const lb = (e.good ? '버프! ' : '벌칙! ') + e.label; ctx.strokeText(lb, tx, base + 29); ctx.fillStyle = col; ctx.fillText(lb, tx, base + 29); }
  ctx.restore();
}
function drawHUD() {
  const p = G.player;
  drawBuffs();
  for (const e of G.fx) if (e.type === 'donation') drawDonation(e);
  drawChat();
  drawTip();
  drawMission();
  drawConcept();
  ctx.fillStyle = 'rgba(18,14,34,0.75)'; ctx.fillRect(10, 10, 164, 12);
  ctx.fillStyle = p.hp > 30 ? '#8be8a8' : '#ff7b7b'; ctx.fillRect(12, 12, 160 * p.hp / p.max, 8);
  text('생명 ' + p.hp + '/' + p.max, 12, 35, 11);

  p.hammers.forEach((id, i) => {
    const active = i === p.active, x = 12 + i * 102, y = 42, h = HAMMERS[id];
    ctx.fillStyle = 'rgba(18,14,34,0.75)'; ctx.fillRect(x, y, 96, 24);
    ctx.strokeStyle = active ? h.color : '#555070'; ctx.lineWidth = active ? 2 : 1; ctx.strokeRect(x, y, 96, 24);
    text(h.name, x + 44, y + 11, 10, active ? h.color : '#9a95b5', 'center');
    const cd = p.skillCd[id] || 0, full = h.skill.cd;
    if (cd > 0) { ctx.fillStyle = 'rgba(10,8,20,0.6)'; ctx.beginPath(); ctx.moveTo(x + 84, y + 12); ctx.arc(x + 84, y + 12, 9, -Math.PI / 2, -Math.PI / 2 + (1 - cd / full) * Math.PI * 2); ctx.closePath(); ctx.fill(); }
    else { ctx.strokeStyle = h.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 84, y + 12, 9, 0, Math.PI * 2); ctx.stroke(); }
    text(cd > 0 ? 'X ' + Math.ceil(cd / 60) + '초' : 'X ' + h.skill.name, x + 22, y + 21, 8, cd > 0 ? '#9a95b5' : '#fff', 'center');
    const cd2 = p.skillCd[id + '2'] || 0;
    text(cd2 > 0 ? 'C ' + Math.ceil(cd2 / 60) + '초' : 'C ' + h.skill2.name, x + 66, y + 21, 8, cd2 > 0 ? '#9a95b5' : '#ffe9a8', 'center');
    if (active && G.gx && G.gx.stolen) {   // 뜯겨 나간 스킬 자리
      const sx = G.gx.stolen === 'skill' ? x + 2 : x + 48;
      ctx.fillStyle = '#05030c'; ctx.fillRect(sx, y + 13, 46, 10);
      text('뜯김', sx + 23, y + 21, 8, '#ff6b8a', 'center');
    }
  });
  if (p.hammers.length > 1) text(p.swapCd > 0 ? 'V 교체 ' + Math.ceil(p.swapCd / 60) + '초' : 'V 교체 가능', 12, 78, 9, p.swapCd > 0 ? '#9a95b5' : '#fff2a8');

  const ch = CHAPTERS[G.chapter];
  text((G.hard ? '[고인물] ' : '') + (G.loop ? G.loop + '회차 ' : '') + (G.chapter + 1) + '장 ' + ch.name, W - 12, 20, 12, G.hard ? '#ffab76' : '#fff', 'right');
  text(G.isBossRoom() ? '보스' : '방 ' + (G.room + 1) + '/' + ROOMS_PER_CHAPTER, W - 12, 35, 10, '#cfc8ee', 'right');
  const bonus = G.viewerBonus();
  text('● 시청자 ' + G.viewers + '명' + (bonus > 1 ? '  피해 x' + bonus : ''), W - 12, 52, 11, bonus > 1 ? '#ff9db5' : '#cfc8ee', 'right');
  // 방송 텐션 바: 가득 차면 하이라이트
  const tmax = 100;
  ctx.fillStyle = 'rgba(18,14,34,0.75)'; ctx.fillRect(W - 142, 62, 130, 10);
  ctx.fillStyle = G.hype > 0 ? '#ffe45c' : '#ff9db5';
  ctx.fillRect(W - 140, 64, 126 * (G.hype > 0 ? G.hype / 300 : G.tension / tmax), 6);
  text(G.hype > 0 ? '하이라이트 x1.5' : '텐션', W - 12, 84, 10, G.hype > 0 ? '#ffe45c' : '#cfc8ee', 'right');
  // 하이라이트 중에는 스킬로 필살기를 쓸 수 있다고 깜빡여 알려 줍니다.
  if (G.hype > 0 && Math.floor(G.frame / 15) % 2 === 0) text('X: 필살기!', W - 150, 84, 10, '#ffe45c', 'right');
  if (G.chain >= 2) text('되치기 ' + G.chain + '연속', W - 12, 98, 10, '#c4e6ad', 'right');
  // 연타 수: 맞힐 때마다 튀어 오르고, 많을수록 크고 뜨거운 색이 됩니다.
  if (G.hits !== hitsSeen) { if (G.hits > hitsSeen) hitPop = 8; hitsSeen = G.hits; }
  if (G.hits >= 3) {
    const n = G.hits, size = Math.min(40, 20 + n * 0.4) + hitPop * 1.2;
    const col = n >= 50 ? '#ff5c8a' : n >= 30 ? '#ff9d4a' : n >= 10 ? '#ffe45c' : '#ffffff';
    ctx.save(); ctx.translate(W - 16, 150); ctx.rotate(-0.08);
    ctx.font = 'bold ' + Math.round(size) + 'px sans-serif'; ctx.textAlign = 'right'; ctx.lineJoin = 'round';
    ctx.lineWidth = 5; ctx.strokeStyle = '#1a1230'; ctx.strokeText(n, -34, 0);
    ctx.fillStyle = col; ctx.fillText(n, -34, 0);
    ctx.font = 'bold 13px sans-serif'; ctx.strokeText('HIT', 0, 0); ctx.fillStyle = col; ctx.fillText('HIT', 0, 0);
    ctx.fillStyle = 'rgba(18,14,34,0.7)'; ctx.fillRect(-90, 7, 90, 4);
    ctx.fillStyle = col; ctx.fillRect(-90, 7, 90 * G.hitT / 100, 4);
    ctx.restore();
  }
  if (hitPop > 0) hitPop--;

  const boss = G.foes.find((f) => f.boss && f.hp > 0);
  const gx = boss && boss.kind === 'gamer' && G.gx;
  const gone = (boss && boss.kind === 'magician' && G.mg && G.mg.barGone) || (boss && boss.kind === 'sns' && G.sx && G.sx.barGone) || (boss && boss.kind === 'wilds' && G.wx && G.wx.barGone) || (boss && boss.kind === 'bard');   // 마지막 장면: 체력바 없음
  if (boss && !gone && !(gx && (gx.act === 0 || (gx.cine && gx.cine.name === 'ending')))) {
    {
      ctx.fillStyle = 'rgba(18,14,34,0.8)'; ctx.fillRect(160, 336, 320, 10);
      ctx.fillStyle = boss.p2 ? '#ff2f52' : '#ff6b8a'; ctx.fillRect(162, 338, 316 * boss.hp / boss.max, 6);
    }
    text(BOSSES[boss.kind].name + (boss.p2 ? ' · 2페이즈' : ''), W / 2, 332, 11, boss.p2 ? '#ff9db5' : '#fff', 'center');
    for (let i = 0; i < 6 && !G.gm && !gx && boss.kind !== 'magician' && boss.kind !== 'circus' && !G.sp && boss.kind !== 'sns' && boss.kind !== 'wilds'; i++) { ctx.fillStyle = i < boss.poise || boss.stun > 0 ? '#ffe45c' : '#4a4366'; ctx.fillRect(285 + i * 12, 350, 9, 4); }
  }
  if (G.chapter === 0 && G.room === 0 && G.state === 'play') {
    text('←→ 이동 · Space 점프 · Z 공격 · X 스킬 · C 보조스킬 · V 교체 · Ctrl 대시 → Z 돌진 · 공중 ↓+Z 밟기', W / 2, 90, 10, '#fff', 'center');
    text('날아오는 말풍선은 Z로 되받아칠 수 있어요. 빨간 충격파는 점프나 대시로!', W / 2, 108, 12, '#ffe45c', 'center');
  }
}

function draw() {
  if (!G.player || G.state === 'title' || G.state === 'pick') {
    drawBackground('hub', 0, W);
    return;
  }
  const p = G.player;
  const star = G.scene && G.scene.step === 'climb' && G.foes.find((f) => f.boss);
  const target = Math.max(0, Math.min(G.layout.width - W, star ? star.x - W / 2 : p.x - W / 2 + (G.scene ? 0 : p.facing * 40)));
  camX = Math.abs(target - camX) > 300 && !G.scene ? target : camX + (target - camX) * (G.scene ? 0.07 : 0.12);
  drawBackground(CHAPTERS[G.chapter].bg, camX, G.layout.width);
  ctx.save();
  if (G.quake > 0) shake = Math.max(shake, G.quake);
  const jitter = shake > 0 ? (shake % 2 ? 1 : -1) * Math.min(4, shake / 2) : 0;
  ctx.translate(-Math.round(camX) + jitter, 0);
  if (slowmo > 0) {
    // 처음엔 확 당기고 끝날 즈음 풀어 줍니다.
    const k = slowmo / slowMax, z = 1 + 0.28 * Math.sin(Math.min(1, (1 - k) * 4) * Math.PI / 2) * Math.min(1, k * 3);
    ctx.translate(focus.x, focus.y); ctx.scale(z, z); ctx.translate(-focus.x, -focus.y);
  }
  // 서커스: 추락할 때 바닥으로 한 번 꺼지고, 연결대가 내려올 때는 천장 쪽이 열립니다.
  if (window.CIRCUS_VIEW) ctx.translate(0, window.CIRCUS_VIEW.camera(G));
  if (window.WILDS_VIEW) window.WILDS_VIEW.camera(ctx, G);   // 와일즈: 대검이 펼쳐질 때 화면이 뒤로 밀림
  drawStage();
  const skillH = { W, H, GROUND, img, ready, camX };
  window.SKILL_VIEW.under(ctx, G, skillH);
  bossArt('under');
  for (const e of G.fx) if (e.type === 'bottle') drawBottle(e);
  for (const f of G.foes) drawFoe(f);
  drawCharge(p);
  drawRag();
  window.SKILL_VIEW.over(ctx, G, skillH);
  bossArt('over');
  drawEffects();
  for (const s of G.shots) drawShot(s);
  ctx.restore();
  window.SKILL_VIEW.screen(ctx, G, skillH);
  drawWet();
  bossArt('screen');
  drawHUD();
  bossArt('top');
  for (const e of G.fx) if (e.type === 'cine') drawCine(e);
  drawSceneCard();
  // 정전: 라그 주변만 밝고 나머지는 어둡습니다. HUD 위에 덮지 않도록 월드 그린 직후에 그립니다.
  if (G.roomMod && G.roomMod.id === 'blackout') {
    const px = G.player.x - camX, py = G.player.y - 20;
    const gr = ctx.createRadialGradient(px, py, 70, px, py, 190);
    gr.addColorStop(0, 'rgba(4,6,24,0)'); gr.addColorStop(1, 'rgba(4,6,24,0.86)');
    ctx.save(); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  // 스킬 발동 번쩍임: 화면 전체를 해머 색으로 잠깐 물들입니다.
  for (const e of G.fx) if (e.type === 'flash') {
    ctx.save(); ctx.globalAlpha = 0.32 * (e.t / e.life); ctx.fillStyle = e.color; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  // 필살기 연출: 가장자리가 어두워지며 해머 색으로 물들고, 화면 가장자리에서 집중선이 모입니다.
  for (const e of G.fx) if (e.type === 'cutin') {
    const k = 1 - e.t / e.life, env = k < 0.15 ? k / 0.15 : Math.max(0, 1 - (k - 0.3) / 0.7);
    ctx.save();
    const g = ctx.createRadialGradient(W / 2, H * 0.62, H * 0.25, W / 2, H * 0.62, H * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(8,4,24,0.62)');
    ctx.globalAlpha = env; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = e.color; ctx.lineWidth = 1.5; ctx.globalAlpha = env * 0.7;
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + 0.3, r0 = H * (0.62 - 0.22 * k) + (i % 3) * 18, r1 = r0 + 40 + (i % 5) * 16;
      ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(a) * r0 * 1.55, H * 0.62 + Math.sin(a) * r0); ctx.lineTo(W / 2 + Math.cos(a) * r1 * 1.55, H * 0.62 + Math.sin(a) * r1); ctx.stroke();
    }
    ctx.restore();
  }
  const skinNews = window.SKINS.message();
  if (skinNews) text(skinNews, W / 2, 128, 11, '#aef7e6', 'center');
  drawPov();
}

// ---------- 반복 ----------
const STEP = 1000 / 60;
let acc = 0, last = performance.now();
function resize() {
  const dpr = Math.min(3, Math.max(1, Math.round((window.devicePixelRatio || 1) * cv.clientWidth / W)));
  if (cv.width !== W * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;
}
function tick() {
  const before = G.hitstop;
  G.step(readInput());
  // 타격 정지 중에는 눌린 버튼을 남겨 두었다가 풀린 뒤 전달합니다.
  if (before === 0) tapped.clear();
  if (shake > 0) shake--;
  for (const e of G.events) {
    if (SOUNDS[e.type] && (!(G.mg && G.mg.hush) || e.type === 'magician')) SOUNDS[e.type](e);
    if (e.type === 'hurt' || e.type === 'boom' || e.type === 'bossdown' || e.type === 'rage' || e.type === 'super') shake = 10;
    streamChat(e);
    if (e.type === 'room') roomTip();
    // 방의 마지막 적이나 보스를 쓰러뜨리면 잠깐 느려지며 그 자리를 당겨 봅니다.
    const last = e.type === 'kill' && G.waveLeft === 0 && !G.foes.some((f) => f.hp > 0);
    if (e.type === 'just' && slowmo <= 0) { slowmo = 24; slowMax = 24; focus = { x: e.x, y: e.y }; }
    if (e.type === 'super') { slowmo = 40; slowMax = 40; focus = { x: e.x, y: e.y - 30 }; }
    if (last || e.type === 'bossdown') { slowmo = e.type === 'bossdown' ? 90 : 48; slowMax = slowmo; focus = { x: e.x, y: e.y - 20 }; }
  }
  G.events.length = 0;
}
function frame(now) {
  acc += Math.min(100, now - last);
  last = now;
  while (acc >= STEP) {
    // 느린 장면: 세 번에 한 번만 진행합니다.
    if (!paused && (slowmo <= 0 || slowmo % 3 === 0)) tick();
    if (!paused && slowmo > 0) slowmo--;
    acc -= STEP;
  }
  resize();
  draw();
  renderUI();
  updateBgm();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
Object.defineProperty(G, 'paused', { get: () => paused, configurable: true }); // 생방송 개입(live.js)이 읽습니다
Object.defineProperty(G, 'camX', { get: () => camX, configurable: true });
G.liveChat = (who, text) => { chatLog.push({ who, text, churang: false, t: 0 }); if (chatLog.length > 4) chatLog.shift(); if (G.sp) G.sponsor.chat(text, who); if (G.sx) G.sns.chat(text, who); };   // 후원 추랑이 투표
window.RAG = G; // 점검용
})();
