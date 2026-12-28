// 화면, 소리, 입력. 규칙은 sim.js에만 있습니다.
(function () {
'use strict';
const { HAMMERS, BOSSES, CHAPTERS, ROOMS_PER_CHAPTER, GROUND } = window.DATA;
const W = 640, H = 360;
const cv = document.getElementById('game');
const display = cv.getContext('2d');
let ctx=display, huntBuffer=null;
function drawHunt(){
  if(!huntBuffer)huntBuffer=document.createElement('canvas');
  if(huntBuffer.width!==cv.width||huntBuffer.height!==cv.height){
    huntBuffer.width=cv.width;huntBuffer.height=cv.height;
  }
  ctx=huntBuffer.getContext('2d'); window.PARTY?.wire(ctx);
  const scale=cv.width/W;
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.imageSmoothingEnabled=false;
  ctx.save();
  try{
    draw();
    display.drawImage(huntBuffer,0,0,W,H);
  }catch(error){
    // 표시 중인 프레임은 건드리지 않는다.
    huntBuffer=null;
    throw error;
  }finally{ctx.restore();ctx=display;}
}
const ui = document.getElementById('ui');
const G = window.SIM.createGame();
// 소리 크기, 흔들림, 느려짐은 방송 설정에서 온다. 설정 파일을 읽기 전에는 기본값.
const PLAIN = { bgm: .8, sfx: 1, shake: 1, slow: true };
const opt = () => window.SHOW_SAVE?.data.opts || PLAIN;
// 예전 보스들(테스트창에만 있다)은 원래 화면 그대로 쓴다
const classic = () => !window.SHOW_HUD || !!(G.sp || G.gm || G.gx || G.cx || G.mg || G.sx || G.bd);

// ---------- 그림 ----------
const img = path => window.ENGINE.loadImage(ASSET_BASE_URL + path + '.png');
// 사냥 중 동작이 바뀔 때 빈 프레임이 생기지 않게 미리 읽는다.
for(const pose of ['normal','note','look','cheer','lunge','windup','focus','swing','pant','flop','down','hurt']){
  img('foes/wilds-'+pose);
}
img('fx/donate-alert'); img('fx/bottle-giant');
img('skins/blade');
for(const item of ['rag','rag-moves','maul','fx','core']) img('master/hammer/'+item);
function ragSkin(id,maul) {
  if(!maul) return window.SKINS.pick(id);
  return {image:img('master/hammer/rag'),own:true,
    layout:{cols:5,rows:6,width:100,height:88,footX:47,footY:77}};
}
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
// 매운맛 켜고 끄기. 방송을 시작하기 전에만 되고, 해골 소스를 놓아야 켜진다(테스트창은 언제나).
function toggleHard() {
  if (!['title', 'pick'].includes(G.state)) return;
  if (!G.hard && !window.SHOW_SAVE?.has('sauce') && !document.getElementById('tr')) return;
  G.hard = !G.hard;
  try { localStorage.setItem('rag-remix-hard', G.hard ? '1' : '0'); } catch (e) { /* 무시 */ }
}
function tone(freq, dur, type, vol, slide, delay) {
  vol *= opt().sfx;
  if (muted || !audio || vol <= 0) return;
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
let bgmGain = null, bgmSong = null, bgmPlayer = null, bgmNext = '';
const BGM = window.BGM;
// 다음에 나올 곡을 미리 읽는다. 보스 방 앞에서는 보스 곡과 등장 도입곡까지
function readyBgm(now) {
  const ch = CHAPTERS[G.chapter], key = [G.chapter, G.room, now].join();
  if (key === bgmNext || !ch) return;
  bgmNext = key;
  const list = G.player ? [ch.song || BGM_FOR_CHAPTER[G.chapter]?.[(G.room + 1) % 3]] : ['gate'];
  const name = [].concat(ch.boss)[0], boss = BOSSES[name], tune = boss?.duel ? window.DATA.DUEL[boss.duel].song : name === 'wilds' ? 'wildsHunt' : null;
  if (tune && G.player && G.room >= ROOMS_PER_CHAPTER - 1) { list.push(tune); BGM.prepareCue(audio, boss?.duel ? boss.duel + '_in' : 'gate_in', tune); }
  if (boss?.duel && now === tune) list.push(window.DATA.DUEL[boss.duel].song2);
  if (now === 'wildsHunt') list.push('wildsHunt2');
  if (now === 'wildsHunt2') list.push('wildsHunt3');
  BGM.prepare(audio, list.filter(id => id && id !== now));
}
function updateBgm() {
  if (G.bgmOff) return;   // 생방송 이벤트가 따로 곡을 트는 동안
  if (!audio) return;
  if (!bgmGain) { bgmGain = audio.createGain(); bgmGain.connect(audio.destination); }
  bgmGain.gain.value = muted ? 0 : 0.4*opt().bgm*(paused ? .45 : 1)*impact.gain()*(window.PARTY?.quiet ? 0 : 1);   // 효과음이 묻히지 않는 크기
  window.PARTY?.speaker?.(audio, bgmGain);              // 리듬 게임은 노래를 스스로 튼다
  const tale = G.state === 'story' ? G.tale?.now?.id || 'tale' : '';   // 이야기 장면. 엔딩은 방송실 곡, 막이 오르기 전은 침묵
  const playing = tale && tale !== 'crown_open' || G.state === 'play' || G.state === 'talk' || G.state === 'scene' || G.state === 'reward' || G.state === 'inbox' || G.state === 'shop' || G.state === 'vote';
  // 싸움 밖의 곡: 방송실은 화톳불, 망치를 고를 때는 성벽의 춤, 다시보기는 촛불, 광고는 광대 행진곡
  const replay = !!G.vod && !!window.SHOW_UI?.covers && ['dead', 'over', 'win'].includes(G.state);
  const calm = /^(e\d|crown_(end|again))/.test(tale) ? 'lobby' : G.state === 'pick' ? 'gate' : !G.player || G.state === 'title' ? 'lobby' : replay ? 'replay' : G.state === 'shop' ? 'shop' : null;
  const boss = !calm && G.foes.find((f) => f.boss);
  let want = calm || !playing ? calm : G.isBossRoom() ? (boss ? BOSS_SONG[boss.kind] || 'boss' : 'boss') : CHAPTERS[G.chapter].song || BGM_FOR_CHAPTER[G.chapter][G.room % 3];
  if (G.scene) want = G.scene.step === 'look' ? 'empty' : G.scene.step === 'fly' ? (G.scene.t < 66 ? null : 'sponsor') : 'sponsor';   // 후원이 날아오는 동안은 침묵
  if (G.cx && G.cx.song && want) want = G.cx.song;   // 서커스: 2페이즈 곡
  if (G.cx && G.cx.hush) want = null;   // 서커스: 박수와 북이 멎는 순간
  if (G.sp && G.sp.hush) want = null;
  if (G.sx && G.sx.song && want) want = G.sx.song;   // SNS: 생방송 곡
  if (G.sx && (G.sx.hush || G.sx.paused)) want = null;
  if (G.wx && G.wx.song && want) want = G.wx.song;   // 와일즈: 고기 굽기 곡·폭풍 곡
  const intro=G.wx?.hunt && G.wx.stage==='tension' && G.state==='play';
  const cued = G.wx?.scene?.cue && BGM.on(want);   // 등장 장면의 도입곡이 있으면 침묵 대신 도입곡
  if (G.wx && G.wx.hush && !intro && !cued) want = null;
  if (boss && boss.kind === 'bard') want = null;   // 음유시인: 곡을 박자에 맞춰 bard-view.js가 직접 연주
  if (G.mg && G.mg.hush) want = null;
  if (calm) want = calm;   // 보스 앞에서 방송을 껐어도 방송실에서는 방송실 곡
  const play = window.PARTY?.song; if (play) want = play === '-' ? null : play;   // 온라인 미니게임마다 곡이 다르다
  readyBgm(want);
  const fresh = !!want && BGM.on(want), song = fresh ? 'new/' + want : BGM.OLD[want] || want;
  window.PARTY?.tune(fresh ? want : '', calm || G.state !== 'play' ? 0 : boss ? 2 : G.foes.some(f => f.hp > 0 && !f.bg) ? 1 : 0, paused);
  if (song !== bgmSong) {
    if (bgmPlayer) bgmPlayer.stop();
    bgmSong = song;
    bgmPlayer = !want ? null : fresh ? BGM.player(audio, bgmGain, want, G) : song === 'magician' ? window.MAGICIAN_VIEW.player(audio, bgmGain, G) : window.MUSIC.player(audio, bgmGain, song);
  }
  if (!bgmPlayer || muted) return;
  const rage = !!(boss && (G.wx?.hunt ? G.wx.phase : boss.hp < boss.max / 2) && G.state !== 'scene');
  if (fresh) { bgmPlayer.pump({ hype: G.hype > 0, rage, calm: !!calm, drag: slow.left > 0, still: paused }); return; }
  const m=calm?null:G.wx;
  const layer=intro && !calm?'intro':m?.duel?null:m?.hunt?
    (m.flightAt && m.ending-m.flightAt<30?'loot':m.ending?null:m.phase?'storm':m.stage==='prepare'?'tension':null):
    (G.state==='play' && !boss && (G.hype || G.tension>=70 || G.foes.some(f=>f.state==='tell'))?'tension':null);
  bgmPlayer.pump(0.15, (G.hype > 0 ? 1.15 : 1) * (rage ? 1.07 : 1), rage,layer);
}

const sfx=window.ENGINE.createSfx(SFX_MANIFEST,()=>audio,()=>muted,()=>opt().sfx);
// 라그에게 들리는 소리는 시청자 화면에도 알린다
{ const play=sfx.play; sfx.play=(name,gain=1)=>{ const ok=play(name,gain); if(ok) window.PARTY?.heard(name,gain*(SFX_MANIFEST[name]?.volume??1)); return ok; }; }
const impact=window.createImpact(G,tone,img,ready,sfx);
// 사건을 소리 열 가지에 잇는다. 여기서 재생되면 합성음은 내지 않는다.
const SFX_EVENT={
  dash:['dodge',1], swap:['weapon_swap',1],
  swing:e=>e.heavy||e.maul?['swing_heavy',e.maul?1:.8]:null,
  hit:e=>e.heavy?['hit_heavy',.8]:['hit_light',.9],
  heavy:e=>['rag_'+e.part,1],
  clash:e=>[e.sfx,e.volume??1],
  boom:['ground_slam',1], bossdown:['groggy',1], rage:['phase2_awaken',1]
};
function playEvent(e) {
  let entry=SFX_EVENT[e.type];
  if(typeof entry==='function') entry=entry(e);
  return !!entry && sfx.play(entry[0],entry[1]);
}
const SOUNDS = {
  gamer: (e) => { if (window.GAMER_VIEW) window.GAMER_VIEW.sound(e, G, audio, muted); },
  gambler: (e) => { if (window.GAMBLER_VIEW) window.GAMBLER_VIEW.sound(e, G, audio, muted); },
  sponsor: (e) => { if (window.SPONSOR_VIEW) window.SPONSOR_VIEW.sound(e, G, audio, muted); },
  sns: (e) => { if (window.SNS_VIEW) window.SNS_VIEW.sound(e, G, audio, muted); },
  circus: (e) => { if (window.CIRCUS_VIEW && window.CIRCUS_VIEW.sound) window.CIRCUS_VIEW.sound(e, G, audio, muted); },
  magician: (e) => { if (window.MAGICIAN_VIEW) window.MAGICIAN_VIEW.sound(e, G, audio, muted); },
  bard: (e) => { if (window.BARD_VIEW) window.BARD_VIEW.sound(e, G, audio, muted); },
  just: () => { tone(1760, 0.08, 'triangle', 0.07, 0.5); tone(2637, 0.18, 'sine', 0.05, 0.7, 0.05); },
  super: () => { tone(880, 0.12, 'square', 0.08, 0.5); tone(55, 0.6, 'sawtooth', 0.12, 0.6, 0.05); tone(1320, 0.3, 'triangle', 0.06, 0.4, 0.1); },
  mission: () => { tone(659, 0.1, 'triangle', 0.07, 1); tone(880, 0.1, 'triangle', 0.07, 1, 0.08); tone(1175, 0.25, 'triangle', 0.07, 1, 0.16); },
  donate: () => { tone(988, 0.08, 'square', 0.05, 1); tone(1318, 0.18, 'square', 0.05, 1, 0.07); },
  vote: () => { tone(523, 0.12, 'triangle', 0.07, 1); tone(392, 0.2, 'triangle', 0.07, 1, 0.1); },
  // 와일즈 추랑이
  huntRumble: (e) => {
    const k=Math.max(.08,Math.min(1,e.charge==null?G.wx?.age/G.wx?.span||0:e.charge));
    tone(58, .34, 'sine', .08+.11*k, .28);
    tone(87, .22, 'triangle', .025+.045*k, .24, .035);
  },
  huntRelease: () => { tone(42, .12, 'sine', .09, .18); },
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
  swing: (e) => {
    if(e.maul) {
      tone(e.heavy?116:154,.15,'triangle',.078,.34);
      tone(620,.06,'sine',.026,.43,.025);
    } else tone(e.heavy ? 160 : 240, 0.08, 'triangle', 0.05, 0.5);
  },
  ridgeImpact: e=>{
    tone(e.strong?146:192,.105,'triangle',.19,.27);
    tone(700,.045,'square',.035,.28);
    if(e.strong)tone(103,.13,'sine',.16,.44,.035);
  },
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
// 각성, 클리어, 계약 카드, 사망 직후 0.6초 동안은 새로 누른 키를 받지 않는다.
const inputLock = window.ENGINE.createLock();
function guardInput() {
  const m = G.wx?.hunt ? G.wx : null;
  const moment = G.state === 'dead' ? 'dead' : G.state === 'win' ? 'win' : G.state === 'reward' ? (G.practiceContract ? 'contract' : 'reward')
    : G.state === 'inbox' ? 'inbox'+G.mail.opened : G.state === 'shop' ? 'shop' : m?.scene ? 'awaken' : m?.ending ? 'clear' : '';
  inputLock.watch(moment, !!moment);
}
Object.defineProperty(G, 'inputLocked', { get: () => inputLock.active });
// ---------- 마우스·터치(화면 안 좌표 640×360) ----------
const mouse = { x: 320, y: 180, down: false, wheel: 0 };
function mouseAt(e) {
  const r = cv.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) / r.width * W;
  mouse.y = (e.clientY - r.top) / r.height * H;
}
cv.style.touchAction = 'none';
cv.addEventListener('pointerdown', (e) => {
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
const mouseUp = () => { mouse.down = false; };
// 왼쪽을 누른 채 오른쪽을 눌러도 알아채도록 단추 상태를 함께 봅니다.
cv.addEventListener('pointerup', mouseUp);
cv.addEventListener('pointercancel', mouseUp);
window.addEventListener('blur', mouseUp);
function readInput() {
  const input = Object.assign({}, window.SIM.NO_INPUT);
  input.mouse = { x: mouse.x, y: mouse.y, down: mouse.down, click: tapped.has('click'), wheel: mouse.wheel };
  mouse.wheel = 0;
  if (window.SPONSOR_VIEW) input.typing = window.SPONSOR_VIEW.chatBox(G, cv);
  if (window.SNS_VIEW) input.typing = window.SNS_VIEW.chatBox(G, cv) || input.typing;
  if (window.CIRCUS_VIEW && window.CIRCUS_VIEW.voice) input.voice = window.CIRCUS_VIEW.voice(G);
  for (const code of held) if (KEYMAP[code] && !blocked.has(code)) input[KEYMAP[code]] = true;
  input.space = held.has('Space') && !blocked.has('Space');   // 겜블러: 걸린 판돈 챙기기
  for (const action of tapped) input[action] = true;
  input.taps = new Set(tapped);
  return window.PARTY?.drive(input) || input;      // 도움 추랑이가 빙의했으면 그 사람의 손으로 움직인다
}
function press(code) {
  if (code === 'KeyQ') { if (G.state === 'play' && !paused) window.PARTY?.plead(); return; }      // 온라인을 켰을 때만: 시청자에게 도움 요청
  const action = KEYMAP[code];
  if (!action) return;
  if (inputLock.active) { blocked.add(code); return; }
  if (G.state === 'play' && !paused) tapped.add(action);
  else if (!MOVES.includes(action)) blocked.add(code);
}
function wake() {
  if (!audio) { const C = window.AudioContext || window.webkitAudioContext; if (C) audio = new C(); }
  if (audio && audio.state === 'suspended') audio.resume();
  sfx.unlock();
}
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.altKey) return;
  wake();
  if (window.PARTY?.key(e, true)) return;                // 온라인 미니게임이 열려 있다
  if(window.DAY200?.active && ['Enter','Escape','KeyP','Tab'].includes(e.code)){
    if(e.code==='Enter'&&!e.repeat)window.DAY200.finish();
    e.preventDefault();return;
  }
  // Tab은 넘기기로 쓴다. 테스트창의 고르는 칸에서는 원래대로 둔다.
  const typing = e.target.closest?.('input, select, textarea, #tr');
  if (KEYMAP[e.code] || e.code === 'Space' || e.code === 'Tab' && !typing) e.preventDefault();
  if (G.wx && G.wx.hunt && !G.wx.story && e.code === 'KeyR' && !e.ctrlKey) {
    held.clear(); tapped.clear(); blocked.clear();
    mouse.down = false; mouse.wheel = 0;
    return; // 같은 이벤트를 받은 testroom이 새 판을 연다.
  }
  if (e.repeat) return;
  held.add(e.code);
  press(e.code);
  if (e.code === 'KeyM') { muted = !muted; try { localStorage.setItem('rag-remix-muted', muted ? '1' : '0'); } catch (err) { /* 무시 */ } }
  if (window.DAY200?.active) return;   // 축하방 뒤에 있는 메뉴는 키를 받지 않는다
  const browser = /^F\d+$/.test(e.code) || e.ctrlKey && !e.code.startsWith('Control') && G.state !== 'play';   // 새로고침, 전체 화면
  if (!browser && !typing && window.SHOW_UI?.key(e.code)) { e.preventDefault(); return; }   // 메뉴가 쓴 키는 싸움에 넘기지 않는다
  if (G.wx && G.wx.hunt && !G.wx.story && G.state !== 'play' && !G.practiceContract) return; // 정산서 아래의 보상·대사·망치 선택 입력 차단
  const stoppable = G.state === 'play' || G.state === 'scene' || G.state === 'talk';
  // 게이머 보스전에서 Esc는 보스의 설정창(게임 일시정지는 P), F5·F9는 저장·불러오기입니다.
  const inGamer = G.gx && G.state === 'play' && !paused;
  if (inGamer && (e.code === 'Escape' || e.code === 'F5' || e.code === 'F9')) { e.preventDefault(); tapped.add({ Escape: 'menu', F5: 'save', F9: 'load' }[e.code]); }
  else if ((e.code === 'Escape' || e.code === 'KeyP') && stoppable) paused = !paused;
  menuKey(e.code);
});
window.addEventListener('keyup', (e) => { held.delete(e.code); blocked.delete(e.code); window.PARTY?.key(e, false); });
// 창을 벗어나도 멈추지 않습니다(멈춤은 Esc·P). 눌린 채로 남는 키만 풉니다.
window.addEventListener('blur', () => { held.clear(); tapped.clear(); blocked.clear(); window.PARTY?.rest(); });
window.addEventListener('pointerdown', wake);
// 탭이 가려지면 시간과 소리를 함께 멈추고, 돌아오면 그 순간부터 다시 센다.
let tabHidden = document.hidden;
document.addEventListener('visibilitychange', () => {
  tabHidden = document.hidden;
  held.clear(); tapped.clear(); blocked.clear(); mouse.down = false;
  if (tabHidden) { if (audio && audio.state === 'running') audio.suspend(); return; }
  last = performance.now(); acc = 0;
  if (audio && audio.state === 'suspended') audio.resume();
});

for (const b of document.querySelectorAll('#touch button')) {
  const code = b.dataset.code;
  const up = () => { held.delete(code); blocked.delete(code); window.PARTY?.tap(code, false); };
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (window.PARTY?.tap(code, true)) return; held.add(code); press(code); });
  b.addEventListener('pointerup', up);
  b.addEventListener('pointercancel', up);
  b.addEventListener('pointerleave', up);
}

// ---------- 메뉴와 싸움 중 화면에 넘기는 것 ----------
// 메뉴는 show/ui.js, 싸움 중 화면은 show/hud.js가 그린다. 둘은 여기 적힌 것만 빌려 쓴다.
// 마지막으로 연 알림함. 새로고침해도 거기서부터 이어서 할 수 있다.
const SAVE='rag-remix-chapter';
function savedChapter() {
  try {
    const s=JSON.parse(localStorage.getItem(SAVE)||'null');
    const whole=s && s.kept && Array.isArray(s.kept.hammers) && s.kept.hammers.every(id=>HAMMERS[id]) && CHAPTERS[s.chapter];
    return whole && !s.run?.over && (s.chapter>0 || s.boss || s.run)?s:null;
  } catch(e) { return null; }
}
function keepChapter() {
  if(document.getElementById('tr')) return;   // 테스트창의 기록은 본편의 이어하기를 건드리지 않는다
  try {
    if(G.checkpoint) localStorage.setItem(SAVE,JSON.stringify(G.checkpoint)); else localStorage.removeItem(SAVE);
  } catch(e) { /* 저장 실패는 무시 */ }
}
G.host={
  root:ui,
  // 소리 파일을 아직 읽는 중이면 조금 뒤에 다시 낸다(첫 입력 때)
  sfx(name,gain=1,tries=6) {
    if(!sfx.play('show_'+name,gain) && audio && tries>0) setTimeout(()=>G.host.sfx(name,gain,tries-1),70);
  },
  saved:savedChapter,
  paused:()=>paused,
  pause(on) { paused=!!on; tapped.clear(); },
  locked:()=>inputLock.active,
  reduced:()=>impact.reduced(),
  hard:toggleHard
};
// 메뉴가 쓰지 않은 키 가운데 싸움과 옛 장면에서 쓰는 것
function menuKey(code) {
  if(paused || inputLock.active) return;
  const slot={Digit1:'mainSlot',Numpad1:'mainSlot',Digit2:'maulSlot',Numpad2:'maulSlot'}[code];
  if(G.state==='play' && slot) tapped.add(slot);
  else if(G.state==='scene' && code==='Tab') G.skipScene();
}

// ---------- 그리기 ----------
let camX = 0, shake = 0;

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
    case 'bossdown': say1('viewer', SC.bossdown, 1); say1('churang', SC.bossTaunt, 1); break;
    case 'crown': say1('viewer', [window.DATA.STORY.CROWN.chat[e.i]], 1); break;   // 마지막 보스
    case 'mini': { const T = window.DATA.STORY.CHAT; say1('viewer', T[e.key] || (Math.random() < .16 && e.key !== 'start' ? T.any : T[e.id][e.key]), 1); break; }   // 미니게임 방
    case 'next': { const list = window.DATA.NEXT.TEXT.chat[e.key]; if (list) say1('viewer', G.next.lines(list, e.plan), 1); break; }   // 옆방에서 온 소파
  }
}
function drawChat() {
  ctx.save();
  ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  chatLog.forEach((c, i) => {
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
  const range = Math.max(1, width - W, (w-W)*1.8);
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
}

// 전용 스킨이 없는 해머는 기본 스킨의 색을 돌려 구별합니다.
let ghosts = [];
let visualTick=0, previous=new Map(), camera=0, oldCamera=0, sceneToken=null;
const traces=new WeakMap();
function hammerArt(x,y,row,age,size,dir=1) {
  const sheet=img('remake/hammer');
  if(!ready(sheet)) return;
  const col=age<2?0:age<5?1:age<7?2:age<10?3:4;
  ctx.save(); ctx.translate(x,y); ctx.scale(dir,1);
  ctx.drawImage(sheet,col*104,row*104,104,104,-size/2,row===5?-99*size/104:-size/2,size,size);
  ctx.restore();
}
function slotIcon(i,x,y,size) {
  const sheet=img('remake/icons');
  if(ready(sheet)) ctx.drawImage(sheet,i%4*36,Math.floor(i/4)*36,36,36,x,y,size,size);
}
img('remake/hammer'); img('remake/icons'); img('master/bow-fx'); img('master/lettering');
function cameraGoal() {
  if(!G.player || !G.layout) return 0;
  if(G.job?.kind==='tale') return (G.layout.width-W)/2;   // 미니게임은 한 화면에 다 보인다
  const star=G.scene?.step==='climb' && G.foes.find(f=>f.boss);
  const x=star?star.x:G.player.x+(G.scene?0:G.player.facing*40);
  return Math.max(0,Math.min(G.layout.width-W,x-W/2));
}
function capture() {
  previous.clear();
  for(const o of [G.player,G.player?.attack,G.wx,G.wx?.ally,G.wx?.bat,G.wx?.mount,...(G.wx?.props||[]),...G.foes,...G.shots,...G.waves,...(G.wx?.loose||[]),...(G.gadgets||[]),...(G.now?.food||[]),...(G.now?.balls||[]),...(G.now?.sings||[]),...(G.now?.coins||[]),G.job?.box,G.next?.on?.sofa]) {
    if(!o) continue;
    const pose={};
    for(const key of ['x','y','rot','angle','vx','vy','cx','cy','roll']) if(Number.isFinite(o[key])) pose[key]=o[key];
    if(o===G.player?.attack || o===G.wx?.bat) pose.t=o.t;
    if(o.motion && typeof o.motion==='object' && o!==G.wx) pose.weight=o.motion;
    if(o===G.wx && o.hunt) {
      pose.age=o.age; pose.left=o.left; pose.ending=o.ending;
    }
    previous.set(o,pose);
  }
  const m=G.wx;
  if(m?.hunt && m.field) {
    previous.set('hunt',{field:m.field,motion:m.motion,zone:m.zones[0]});
  }
  oldCamera=camera;
}
function advanceVisuals() {
  if(sceneToken!==G.layout || G.events.some(e=>e.type==='room')) {
    sceneToken=G.layout; previous.clear(); ghosts=[]; oldCamera=camera=cameraGoal();
  }
  camera+=(cameraGoal()-camera)*(1-Math.exp(-12/60));
  visualTick++;

  for(const f of G.foes) {
    f._a=f._st===f.state?(f._a||0)+1:0; f._st=f.state;
    const history=(traces.get(f)||[]).filter(s=>visualTick-s.at<8);
    const before=previous.get(f);
    const hunt=G.wx?.hunt && f.kind==='wilds'?G.wx:null;
    const speed=before?Math.hypot(f.x-before.x,f.y-before.y):Math.hypot(f.vx||0,f.vy||0);
    if(hunt?.scene) history.length=0;
    if(hunt && !hunt.scene && !impact.reduced() && !hunt.ending && !hunt.cancelled) {
      const swing=hunt.stage==='attack' && (hunt.motion?.speed>0 || hunt.sprite?.smear);
      if((speed>5 || swing) && speed<90) {
        history.push({at:visualTick,x:f.x,y:f.y,dir:f.dir,onGround:f.onGround,
          strength:Math.min(1,speed/16+(swing ? .6:0)),
          hunt:{sprite:hunt.sprite,phase:hunt.phase,motion:hunt.motion,stage:hunt.stage,move:hunt.move,weapon:hunt.weapon,pose:hunt.pose,
            t:hunt.t,age:hunt.age,span:hunt.span,left:hunt.left,active:hunt.active,field:hunt.field,trace:true}});
      }
    }
    if(!impact.reduced() && !f.boss && (f.flight || f.state==='act' || f.stun>0) && speed>2 && visualTick%(speed>8?1:2)===0) {
      history.push({strength:Math.min(1,speed/9),motion:f.motion,x:f.x,y:f.y,dir:f.dir,at:visualTick,pose:f.state==='down'?'down':f.flight && HAS_HURT.includes(f.art)?'hurt':'tell'});
    }
    traces.set(f,history.slice(-3));
  }
  ghosts=ghosts.filter(g=>visualTick-g.at<8);
  const p=G.player,a=G.wx?.bat||p?.attack;
  const prev=previous.get(p);
  const speed=p && prev?Math.hypot(p.x-prev.x,p.y-prev.y):0;
  if(!impact.reduced() && p && G.state==='play' && visualTick%(speed>7 || a?1:2)===0 &&
      (p.dash || p.plunge || (p.hurtPose && Math.abs(p.vx)>1) || (a && !a.landed && a.t>=a.def.lift && a.t<a.def.wind+a.def.active))) {
    const step=G.wx?.bat?(a.heavy?HAMMERS[p.hammers[p.active]].combo.length-1:0):a?.step;
    ghosts.push({strength:Math.min(1,.46+speed/14),at:visualTick,pose:{...p,hammers:p.hammers.slice(),facing:a?.dir||p.facing,
      invuln:0,attack:a?{...a,step}:null,trace:true}});
    ghosts=ghosts.slice(-3);
  }
}
function paintWorld(alpha) {
  if(paused || G.state!=='play' || sceneToken!==G.layout) alpha=1;
  camX=oldCamera+(camera-oldCamera)*alpha;
  const restore=[];
  try {
    function blend(o,before) {
      if(!o || !before) return;
      for(const key in before) {
        if(key==='weight' || key==='fixed') continue;
        const value=o[key],delta=value-before[key];
        if(!Number.isFinite(delta) || !delta || Math.abs(delta)>90) continue;
        if((key==='age'||key==='left'||key==='ending') && Math.abs(delta)>1) continue;
        restore.push([o,key,value]); o[key]=before[key]+delta*alpha;
      }
    }
    if(alpha<1) {
      const m=G.wx, last=previous.get('hunt');
      const fixed=m?.field?.planted && !m.field.homer;
      for(const [o,before] of previous) {
        if(o==='hunt' || o.motion?.fixed || (o===G.player.attack && G.player.motion?.fixed) || (fixed && o.kind==='wilds')) continue;
        blend(o,before);
        if(o.motion && before.weight && o.motion!==before.weight) blend(o.motion,before.weight);
      }
      if(last && last.field===m?.field) {
        if(!fixed) blend(m.motion,last.motion);
        if(!fixed || m.field.echo || m.field.style==='high') blend(m.zones[0],last.zone);
      }
    }
    if(G.wx) drawHunt(); else draw();
  } finally {
    for(const [o,key,value] of restore) o[key]=value;
  }
}
let hitsSeen = 0, hitPop = 0; // 연타 수 튀어 오름

function maulArt(row,t,x,y,w,h=w,dir=1) {
  const sheet=img('master/hammer/fx');
  if(!ready(sheet)) return;
  const col=t<2?0:t<7?1:2;
  ctx.save(); ctx.translate(x,y); ctx.scale(dir,1);
  ctx.drawImage(sheet,col*256,row*256,256,256,-w/2,row===2?-h*.93:-h/2,w,h);
  ctx.restore();
}
function maulSlot(p,x,y) {
  ctx.save();
  ctx.globalAlpha=p.maul?1:.62;
  slotIcon(15,x,y,32);
  if(p.ownsMaul && !(G.wx?.ending && !G.wx.freeAt)) {
    const icon=img('master/hammer/maul');
    if(ready(icon)) {
      ctx.drawImage(icon,x+1,y+2,30,28);
    }
    text('뇌각추',x+35,y+20,10,p.maul?'#aedacf':'#cac3da');
    if(p.boostUntil>G.frame) huntCell('glint',G.frame%10,x+25,y+6,1,.32,56,48);
  }
  ctx.restore();
}
// 스킨별 보행 칸의 중앙 발바닥을 한 번만 읽는다. 로컬 파일 제한 시 시트 기준점을 쓴다.
const soles=new WeakMap();
function soleY(sheet,l,cell,cw,ch) {
  if(!soles.has(sheet)) soles.set(sheet,new Map());
  const cache=soles.get(sheet);
  if(cache.has(cell)) return cache.get(cell);
  let y=l.footY;
  try {
    const tile=document.createElement('canvas');
    tile.width=cw; tile.height=ch;
    const c=tile.getContext('2d');
    c.drawImage(sheet,cell%l.cols*cw,Math.floor(cell/l.cols)*ch,cw,ch,0,0,cw,ch);
    const pixels=c.getImageData(0,0,cw,ch).data;
    const mid=cw*l.footX/l.width, radius=cw*GAME_CONFIG.motion.footBand;
    outer: for(let row=ch-1;row>=ch/2;row--) {
      for(let x=Math.max(0,Math.floor(mid-radius));x<Math.min(cw,mid+radius);x++) {
        if(pixels[(row*cw+x)*4+3]>=GAME_CONFIG.motion.alpha) {
          y=(row+1)*l.height/ch;
          break outer;
        }
      }
    }
  } catch { /* file:// 원화는 지정된 발 기준점을 유지 */ }
  cache.set(cell,y);
  return y;
}
// 발밑 그림자는 한 장의 그림으로 통일한다. 서 있는 바닥에 놓고 뜬 높이만큼 옅게 한다.
function footShadow(actor,width) {
  let floor=GROUND;
  for(const [x,y,w] of G.layout.plats||[]) if(actor.x>=x && actor.x<=x+w && y>=actor.y) floor=Math.min(y,floor);
  window.WILDS_HUNT_VIEW.groundShadow(ctx,actor.x,floor,width,Math.max(0,floor-actor.y));
}
function drawRag(p = G.player, part) {
  if(p.hidden) return;
  window.WILDS_HUNT_VIEW.maulBody(ctx,p,part);
  if(p.trace || part && part!=='front') return;
  if(p.guardAura>0) hammerArt(p.x,p.y-20,3,G.frame%15,82);
  if(p.shieldUp) slotIcon(13,p.x-8,p.y-65,16);
  if(p.stored) slotIcon(5,p.x-10,p.y-74,20);
}
// 직접 DEBUG_MODE를 켰을 때만 몸 판정, 망치 머리, 피벗을 선으로 보인다.
function drawDebug() {
  if(!GAME_CONFIG.DEBUG_MODE) return;
  ctx.save(); ctx.lineWidth=1;
  for(const o of [G.player,...G.foes]) {
    ctx.strokeStyle='#4ade80'; ctx.strokeRect(o.x-o.w/2,o.y-o.h,o.w,o.h);
    ctx.fillStyle='#f472b6'; ctx.fillRect(o.x-1,o.y-1,3,3);
  }
  const head=G.player.attack?.head;
  if(head) { ctx.strokeStyle='#f87171'; ctx.beginPath(); ctx.arc(head.x,head.y,head.r,0,Math.PI*2); ctx.stroke(); }
  for(const z of G.wx?.zones||[]) { ctx.strokeStyle='#fbbf24'; ctx.strokeRect(z.x,z.y,z.w,z.h); }
  ctx.restore();
}

// 겜블러 4막: 지난 시간의 라그(반투명 분신)
function drawEcho(e) {
  const id = G.player.hammers[G.player.active], skin = ragSkin(id,G.player.maul), sheet = skin ? skin.image : img('skins/blade');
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
const bossArt = (part) => { for (const a of [window.SPONSOR_VIEW, window.GAMBLER_VIEW, window.GAMER_VIEW, window.MAGICIAN_VIEW, window.SNS_VIEW, window.WILDS_VIEW, window.BARD_VIEW]) if (a && a[part]) a[part](ctx, G, { W, H, text, img, ready, soleY, echo: drawEcho }); };

function laneCue(f) {
  const k=Math.min(1,Math.max(0,1-f.t/(f.tellTotal||40)));
  const runner=f.kind==='runner', [vx,vy]=runner?[f.dir,0]:f.aimLock||[f.dir,0];
  const length=runner?f.laneLength??GAME_CONFIG.motion.advance.runner:342;
  const ink=img('master/lettering');
  ctx.save();
  ctx.translate(runner?f.x:f.launchX??f.x,f.y-(runner?7:f.h-6));
  ctx.rotate(Math.atan2(vy,vx));
  // 겨눈 길은 어두운 먹 자국으로만 알린다. 금빛 줄기는 쓰지 않는다.
  ctx.globalAlpha=.2+.4*k;
  if(ready(ink)) ctx.drawImage(ink,0,0,1024,300,0,-8,length,16);
  ctx.globalAlpha=.34+.6*k;
  if(runner) huntCell('ride',k*12,8,4,1,.44+.28*k,174,80);
  else {
    const bow=img('master/bow-fx'),size=combatSize('projectile');
    if(ready(bow)) ctx.drawImage(bow,0,0,480,448,5,-size/2,size*1.5,size);
  }
  ctx.restore();
}
function drawFoe(f,part) {
  if(f.liveDraw && f.liveDraw(ctx,f,part)) return;   // 생방송 조종모드의 내 추랑이, 택배, 선물(live-play.js)
  const show=classic()?null:window.SHOW_HUD, mark=()=>{ if(show && !f.boss && (!part || part==='front')) show.tag(ctx,f); };
  if(f.brain || G.wx?.duel && f.boss) {
    if(!part || part==='body') {
      if(show?.owns(f)) show.foe(ctx,f); else window.CHAPTER_VIEW[f.boss?'boss':'foe'](ctx,G,f);
    }
    mark(); return;
  }
  if (f.forceHide) return;   // 게이머 5막: 화면 밖에서 조작 중
  const down = f.state === 'down';
  if(G.wx?.hunt && f.kind==='wilds'){
    if(!part || part==='back') for(const past of traces.get(f)||[]){
      const age=visualTick-past.at;
      if(!past.hunt || age<=0 || G.wx.ending || impact.reduced()) continue;
      ctx.save(); ctx.translate(past.x,past.y);
      ctx.globalAlpha=GAME_CONFIG.trail*past.strength*Math.exp(-.46*(age-1));
      ctx.filter='blur('+(GAME_CONFIG.huntFX.blur*past.strength)+'px)';
      window.WILDS_HUNT_VIEW.link(ctx,past.hunt,past);
      ctx.restore();
    }
    ctx.save(); ctx.translate(f.x,f.y);
    window.WILDS_HUNT_VIEW.link(ctx,G.wx,f,part);
    ctx.restore();
    return;
  }
  const armed=!f.boss && GAME_CONFIG.sprites.gear[f.kind];
  if(part==='back' && !armed) return;
  ctx.save();
  if(armed){
    if(down) ctx.globalAlpha*=Math.min(1,f.t/15);
    if(f.state==='spawn') ctx.globalAlpha*=.55;
    if(f.scale && f.scale!==1) { ctx.translate(f.x,f.y); ctx.scale(f.scale,f.scale); ctx.translate(-f.x,-f.y); }   // 정예와 왕관 쓴 애는 몸집이 크다
    window.WILDS_HUNT_VIEW.actorBody(ctx,f,'churang',GAME_CONFIG.actorTiming.troop,part);
  } else if(part!=='front') {
  let pose = down ? 'down' : f.state === 'tell' || f.bg || f.state === 'counter' || (f.state === 'act' && f.kind !== 'bow') ? 'tell' : 'normal';
  // 맞는 중: 전용 피격 그림이 있으면 쓰고, 몸을 뒤로 젖히고 찌그러뜨립니다.
  const hurt = !down && (f.hurt > 0 || (f.stun > 0 && !f.onGround));
  // 보스는 세게 맞은 직후와 휘청(기절) 동안만 피격 그림을 씁니다.
  const showHurt = f.boss ? !down && (f.stun > 0 || f.hurt > 9) : hurt;
  if (showHurt && HAS_HURT.includes(f.art) && ready(img('foes/' + f.art + '-hurt'))) pose = 'hurt';
  if (f.kind === 'gamer' && !down && pose !== 'hurt') pose = f.forcePose || 'normal';
  if ((f.kind === 'sponsor' || f.kind === 'circus' || f.kind === 'magician' || f.kind === 'sns' || f.kind === 'wilds' || f.kind === 'bard') && !down && f.forcePose) pose = f.forcePose;
  let sprite = img('foes/' + f.art + '-' + pose);
  if (f.kind==='wilds'&&!ready(sprite)) sprite=img('foes/wilds-normal');
  for(const past of traces.get(f)||[]) {
    const art=img('foes/'+f.art+'-'+past.pose);
    if(!ready(art)) continue;
    ctx.save(); ctx.globalAlpha=.28*past.strength*Math.exp(-.32*(visualTick-past.at));
    ctx.translate(past.x,past.y); ctx.scale(past.dir*f.scale,f.scale);
    ctx.drawImage(art,-art.width/2,2-art.height); ctx.restore();
  }
  ctx.translate(f.x,f.y);
  if(!f.boss && (f.flight || f.stun>0)) {
    const k=1+Math.min(.12,Math.abs(f.vx)*.012);
    ctx.scale(k,1/k);
  }
  if (G.wx && f.kind === "wilds") {
    window.WILDS_VIEW.stance(ctx,G,f,pose);
  }
  if (f.rot) { ctx.translate(0, -f.h * f.scale * 0.5); ctx.rotate(f.rot); ctx.translate(0, f.h * f.scale * 0.5); }   // 거꾸로 매달리기·튕겨 돌기
  if (f.sq) ctx.scale(1 + f.sq * 0.6, 1 - f.sq * 0.6);   // SNS: 깔리거나 내려찍으며 납작
  if (f.shadow) ctx.filter = 'brightness(0)';   // 겜블러 5막: 그림자만 남음
  if (f.bg) {   // 배경으로 물러난 보스: 작고 흐리게, 몸이 뒤쪽 바닥선에 선 것처럼
    ctx.globalAlpha = 0.42 + 0.08 * Math.sin(G.frame * 0.2); ctx.translate(0, f.boss ? -34 : -16); ctx.scale(0.62, 0.62);
    ctx.fillStyle = 'rgba(10,6,24,0.25)'; ctx.beginPath(); ctx.ellipse(0, 34, 34, 7, 0, 0, 6.3); ctx.fill();
  }
  if (f.kind === 'blink' && f.state === 'tell') ctx.globalAlpha = 0.3 + 0.2 * Math.abs(Math.sin(f.t * 0.5));
  if (hurt && f.kind!=='wilds') {
    const k = Math.max(f.hurt || 0, 6) / 14, side = f.vx === 0 ? -f.dir : Math.sign(f.vx);
    const tilt = (f.onGround ? 0.25 : 0.6) * (f.boss ? 0.3 : 1);
    ctx.rotate(side * tilt * k); ctx.scale(1 + 0.15 * k, 1 - 0.15 * k);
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
    if(f.boss && f.roll && !impact.reduced()) ctx.transform(1,0,-f.roll,1,0,0);
    ctx.drawImage(sprite, -w / 2, -h + 2, w, h);
  }
  }
  ctx.restore();
  if (down || part && part!=='front') return;
  if(!f.boss && f.state==='act' && f.motion && !f.stun && f._a<10 && ['guard','shieldy','blink','pillow'].includes(f.kind))
    hammerArt(f.x+f.dir*f.w*f.motion.drive,f.y-f.h*.55,1,f._a,58,f.dir);
  if(f.kind==='shieldy' && f.openGuard>0) hammerArt(f.x,f.y-f.h,0,G.frame%15,36);
  if(f.markUntil>G.frame) {
    for(let i=0;i<f.marks;i++) huntCell('glint',5,f.x+(i-(f.marks-1)/2)*13,f.y-f.h-10,1,.2,56,48);
  }
  if(f.linkUntil>G.frame) slotIcon(6,f.x-9,f.y-f.h-30,18);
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
  if (!show && f.elite) {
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
  if (!show && f.tag && f.state !== 'spawn') {
    ctx.save(); ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#2a1030';
    const ty = f.y - f.h - (f.elite ? 25 : 8);
    ctx.strokeText(f.tag, f.x, ty); ctx.fillStyle = '#ffb3d9'; ctx.fillText(f.tag, f.x, ty); ctx.restore();
  }
  if(f.state==='tell' && (f.kind==='runner' || f.kind==='bow')) {
    if(!f.stun) laneCue(f);
  } else if (!show && f.state === 'tell') {
    ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = '#30182a'; ctx.strokeText('!', f.x, f.y - f.h - 8);
    ctx.fillStyle = '#ff6b6b'; ctx.fillText('!', f.x, f.y - f.h - 8);
  }
  if(f.stun>0 && !f.flight) huntCell('glint',G.frame%15,f.x,f.y-f.h-8,1,.38,56,48);
  mark();
  if (!show && !f.boss && f.hp < f.max) {
    ctx.fillStyle = '#2a1e30'; ctx.fillRect(f.x - 14, f.y + 5, 28, 4);
    ctx.fillStyle = '#ff7b7b'; ctx.fillRect(f.x - 14, f.y + 5, 28 * f.hp / f.max, 4);
  }
}

function drawShot(s) {
  if(!classic() && window.SHOW_HUD.shot(ctx,s)) return;
  if(s.crate) {
    // 상자는 굴러간 거리만큼 칸이 넘어간다.
    const crate=img('sprites/weapons/crate'),turn=Math.floor(Math.abs(s.x)/7)%8,i=s.vx>0?turn:7-turn;
    if(ready(crate)) ctx.drawImage(crate,i%4*64,Math.floor(i/4)*64,64,64,s.x-32,s.y-32,64,64);
    return;
  }
  if(s.shard) {
    const shard=img('foes/wh-shard');
    if(ready(shard)) ctx.drawImage(shard,s.x-s.r,s.y-s.r,s.r*2,s.r*2);
    return;
  }
  if(s.arrow) {
    const art=img('master/bow-fx'),size=s.r*2;
    if(ready(art)) {
      ctx.save(); ctx.translate(s.x,s.y); ctx.rotate(Math.atan2(s.vy,s.vx));
      ctx.drawImage(art,s.friendly?960:480,0,480,448,-size*.75,-size/2,size*1.5,size);
      ctx.restore(); return;
    }
  }
  if(s.arrow || s.reply) huntCell('glint',G.frame%12,s.x+Math.sign(s.vx)*24,s.y,Math.sign(s.vx)||1,s.reply?.52:.36,56,48);
  if (s.pixel) {   // 게이머의 픽셀 조각
    ctx.fillStyle = '#1a1230'; ctx.fillRect(s.x - s.r - 1, s.y - s.r - 1, s.r * 2 + 2, s.r * 2 + 2);
    ctx.fillStyle = s.friendly ? '#ffe45c' : s.pixel; ctx.fillRect(s.x - s.r + 1, s.y - s.r + 1, s.r * 2 - 2, s.r * 2 - 2);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(s.x - s.r + 3, s.y - s.r + 3, s.r - 2, 3);
    return;
  }
  const fs = s.big ? (s.mega ? 20 : 14) : 10;
  ctx.font = 'bold ' + fs + 'px sans-serif';
  ctx.textAlign = 'center';
  const w = Math.max(s.r*2, ctx.measureText(s.text).width + (s.big ? 22 : 10)), hh = s.r*2;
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
  c.tapeId = 'key:assets/' + path + '.png';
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

// 기존 스킬별 시트와 성벽의 충돌 시트를 같은 판정 위치에 합성한다.
function huntCell(name,age,x,y,dir,size,ox,oy) {
  const image=img('fx/wilds-'+name);
  if(!ready(image)) return;
  const w=image.naturalWidth/8,h=image.naturalHeight/4;
  const index=Math.min(15,6+Math.floor(age*.65));
  ctx.save(); ctx.translate(x,y); ctx.scale(dir,1);
  for(const layer of [0,2]) {
    if(layer) ctx.globalCompositeOperation='lighter';
    ctx.drawImage(image,index%8*w,(Math.floor(index/8)+layer)*h,w,h,-ox*size,-oy*size,w*size,h*size);
  }
  ctx.restore();
}
function drawSig(e) {
  const {id,x,y,size:s}=e;
  const age=Math.max(0,15*(1-e.t/e.life)),dir=e.dir||1;
  const col=Math.min(3,Math.floor(age/3.75));
  const skill=(row,scale=1)=>drawFxCell('fx/skill-new',row,col,x,y-s*.3,s*scale,dir);
  switch(id) {
    case 'storm': case 'zap': case 'storm2':
      huntCell('bolt',age,x,y,dir,id==='zap'?.48:.86,153,326);
      if(id==='storm2') hammerArt(x,y-20,1,age,s,dir);
      break;
    case 'blade': case 'quake': case 'blade2':
      hammerArt(x,y,5,age,s*1.3,dir);
      if(id!=='quake') hammerArt(x,y-s*.28,id==='blade'?0:1,age,s,dir);
      break;
    case 'ember': case 'ember2': skill(1,id==='ember'?1:1.3); break;
    case 'frost': case 'frost2': skill(0,id==='frost'?1:1.3); break;
    case 'gong': case 'gong2': skill(3,id==='gong'?1:1.3); break;
    case 'wilds': case 'wilds2':
      skill(2); hammerArt(x,y-s*.3,1,age,s,id==='wilds'?dir:-dir); break;
    case 'bastion': case 'bastion2':
      hammerArt(x,y-s*.23,id==='bastion'?3:4,age,s,dir); break;
    case 'reed': case 'reed2':
      hammerArt(x,y,5,age,s,dir);
      if(id==='reed2') hammerArt(x,y-s*.26,1,age,s,dir);
      break;
    default: hammerArt(x,y-s*.25,0,age,s,dir);
  }
}
// 충전 광원은 손잡이 기준으로 몸 시트와 함께 그린다.

function drawEffects() {
  for(const w of G.waves) {
    const t=(110-w.life)%15;
    hammerArt(w.x,GROUND,5,t,w.h,w.dir);
    drawFxCell('fx/fx',w.friendly?3:2,Math.floor(t/4),w.x,GROUND-w.h/2,w.h,w.dir);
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
    if(G.wx?.hunt && ['spark','ring','burst','shock','embers','crescent','cheeseburst'].includes(e.type)) continue;
    ctx.globalAlpha = Math.min(1, e.t / 10);
    if (e.type === 'num') {
      const [across, up] = GAME_CONFIG.engine.numberSpread;
      ctx.globalAlpha = Math.min(1, e.t / GAME_CONFIG.engine.numberFade);
      e.from ??= e.t;
      const pop = Math.max(0, 1 - (e.from - e.t) / 7), size = (/^\d+$/.test(e.text) ? Math.min(21, 11 + e.text / 8) : 11.5) * (1 + .45 * pop * pop);
      ctx.font = '900 ' + size.toFixed(1) + 'px "Malgun Gothic",sans-serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(3, size * .28); ctx.strokeStyle = '#161a30';
      // 연달아 뜬 피해 숫자는 좌우와 높이를 번갈아 벌린다.
      const slot = e.slot || 0, x = e.x + [0, 1, -1, 2, -2][slot % 5] * across;
      const y = e.y - (40 - Math.min(40, e.t)) * 0.4 - slot % 3 * up;
      ctx.strokeText(e.text, x, y); ctx.fillStyle = e.color; ctx.fillText(e.text, x, y);
    } else if(e.type==='weaponStroke') {
      ctx.save(); ctx.globalAlpha=.58*e.t/e.life;
      drawRag({...e,trace:true,hammers:[e.id],active:0,invuln:0});
      ctx.restore();
    } else if(e.type==='wire') {
      ctx.save(); ctx.translate(e.x,e.y); ctx.rotate(Math.atan2(e.y2-e.y,e.x2-e.x));
      const len=Math.max(24,Math.hypot(e.x2-e.x,e.y2-e.y));
      maulArt(3,15-e.t,len/2,0,len+22,40); ctx.restore();
    } else if(e.type==='maulSwap') {
      maulArt(3,15-e.t,e.x,e.y,148,128,e.dir);
    } else if(e.type==='hammerSheet') {
      hammerArt(e.x,e.y,e.row,e.life-e.t,e.size,e.dir);
    } else if(e.type==='replay') {
      // 되풀이하는 잔상도 넘기기부터 눌러앉기까지 원래 그림 네 칸을 쓴다.
      const actor=e.def.maul?'maul':'rag',at=5+Math.min(3,Math.floor(4*(1-e.t/e.life)));
      ctx.save();ctx.globalAlpha=.46*e.t/e.life;
      drawRag({...G.player,x:e.x,y:e.y,trace:true,motion:null,roll:0,plunge:false,cast:null,maul:!!e.def.maul,hammers:[e.id],active:0,dash:0,hurtPose:0,invuln:0,
        facing:e.facing,attack:null,sprite:{actor,state:'heavy',frame:at,...GAME_CONFIG.sprites.actors[actor].heavy.onFrame[at]}});
      ctx.restore();
    } else if(e.type==='ring' || e.type==='spark') {
      hammerArt(e.x,e.y,0,15*(1-e.t/(e.life||10)),e.type==='spark'?60:e.r*2);
    } else if (e.type === 'bolt') {
      huntCell('bolt',Math.max(0,15-e.t),e.x,e.y,1,.94,153,326);
    } else if(e.type==='burst') {
      hammerArt(e.x,e.y,0,15*(1-e.t/e.life),e.r*2);
      hammerArt(e.x,e.y+16,5,15*(1-e.t/e.life),e.r*1.7);
    } else if (e.type === 'sig') {
      drawSig(e);
    } else if (e.type === 'skill') {
      // 스킬 전용 효과 시트(행: 0얼음 1화염 2연타 3징). 4프레임을 수명 동안 넘깁니다.
      const col = Math.min(3, Math.floor((1 - e.t / e.life) * 4));
      drawFxCell('fx/skill-' + (e.sheet || 'new'), e.row, col, e.x, e.y, e.size, 1);
    } else if (e.type === 'pillar') {
      huntCell('bolt',15*(1-e.t/e.life),e.x,e.y,1,e.h/326,153,326);
    } else if(e.type==='shock') {
      hammerArt(e.x,e.y,5,15*(1-e.t/e.life),e.r*2);
    } else if (e.type === 'embers') {
      hammerArt(e.x,e.y-10,0,6+9*(1-e.t/e.life),Math.max(42,e.spread*2));
    } else if (e.type === 'crescent') {
      hammerArt(e.x,e.y,1,15*(1-e.t/e.life),e.r*2,e.dir||1);
    } else if(e.type==='dust') {
      window.WILDS_HUNT_VIEW.footDust(ctx,e.x,e.y,1-e.t/e.life,e.big?92:58);
    } else if (e.type === 'banner' && classic()) {
      // 예전 보스들의 이름 띠. 본편의 띠는 show/hud.js가 그린다.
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


// 시청자 요청(예전 보스 화면에서만. 본편은 show/hud.js)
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
  const trem = !burst && el > 100 ? Math.sin(el * 2.3) * 2.2 : 0;
  const hh = 282, cx = W * 0.66, dh = hh * 0.965;   // 시트 맨 아래 가장자리 번짐은 잘라 냅니다
  const MOUTH = [[0.2, 0.48], [0.26, 0.04], [0.35, 0.7], [0.28, 0.19], [0.18, 0.33]][fr];
  const top = GROUND - 2 - dh + (1 - rise) * dh * 0.7 + (burst ? Math.min(6, (el - BOTTLE_BURST) * 0.8) : 0);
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
  if (e.count > 1) {                                        // 같은 후원이 이어지면 글 뒤에 x2, x3. 늘어날 때마다 톡 커집니다
    const end = tx + ctx.measureText(msg).width + 6, fits = end < x + cw - 50;
    ctx.font = 'bold ' + (16 + Math.max(0, Math.min(8, e.t - e.life * 0.85 + 8))) + 'px sans-serif';
    ctx.strokeText('x' + e.count, fits ? end : tx, base + (fits ? 17 : 32)); ctx.fillStyle = col; ctx.fillText('x' + e.count, fits ? end : tx, base + (fits ? 17 : 32));
  }
  if (e.label) { ctx.font = 'bold 10px sans-serif'; const lb = (e.good ? '버프! ' : '벌칙! ') + e.label; ctx.strokeText(lb, tx, base + 29); ctx.fillStyle = col; ctx.fillText(lb, tx, base + 29); }
  ctx.restore();
}
// 본편의 싸움 화면은 show/hud.js가 그린다. 아래는 테스트창에 남아 있는 예전 보스들의 화면이다.
function drawHUD() {
  if (!classic()) {
    window.SHOW_HUD.screen(ctx, chatLog);
    for (const e of G.fx) if (e.type === 'donation') drawDonation(e);
    return;
  }
  const p = G.player;
  drawBuffs();
  for (const e of G.fx) if (e.type === 'donation') drawDonation(e);
  drawChat();

  drawMission();
  ctx.fillStyle = 'rgba(15,23,42,.82)'; ctx.fillRect(10, 10, 164, 12);
  ctx.fillStyle = p.hp > 30 ? '#9dd5bf' : '#ee9383'; ctx.fillRect(12, 12, 160 * p.hp / p.max, 8);
  text('생명 ' + p.hp + '/' + p.max, 12, 35, 11);

  p.hammers.forEach((id,i)=>{
    const h=HAMMERS[id], active=!p.maul && i===p.active, x=11+i*123, y=42;
    ctx.save();
    ctx.globalAlpha=active?1:.72;
    ctx.fillStyle='rgba(15,23,42,.84)';ctx.fillRect(x,y,117,33);
    ctx.strokeStyle=active?h.color:'#655c84';ctx.strokeRect(x+.5,y+.5,116,32);
    slotIcon(14,x+1,y+1,31);
    text(h.name,x+33,y+13,10,active?h.color:'#d3c9eb');
    const cooldown=k=>p.skillCd[k]>0?Math.ceil(p.skillCd[k]/60)+'초':'준비';
    text(cooldown(id)+'  /  '+cooldown(id+'2'),x+33,y+26,9,'#e4dcff');
    if(G.gx?.stolen && active) text('뜯김',x+113,y+26,8,'#ff6b8a','right');
    if(!active && p.swapCd>0) text((p.swapCd/60).toFixed(1)+'초',x+113,y+26,8,'#fff','right');
    ctx.restore();
  });
  if(p.ownsMaul) maulSlot(p,258,42);
  (p.evolutions||[]).forEach((id,i)=>slotIcon(id,10+i*21,78,20));
  const ch = CHAPTERS[G.chapter];
  text((G.hard ? '[고인물] ' : '') + (G.loop ? G.loop + '회차 ' : '') + (G.chapter + 1) + '장 ' + ch.name, W - 12, 20, 12, G.hard ? '#ffab76' : '#fff', 'right');
  text(G.isBossRoom() ? '보스' : G.mail ? '부재중 알림 '+G.mail.left+'건' : (G.roomTitle||'성벽')+'   '+(G.room+1)+'/'+ROOMS_PER_CHAPTER, W - 12, 35, 10, '#cfc8ee', 'right');
  const bonus = G.viewerBonus();
  text('● 시청자 ' + G.viewers + '명' + (bonus > 1 ? '  피해 x' + bonus : ''), W - 12, 52, 11, bonus > 1 ? '#ff9db5' : '#cfc8ee', 'right');
  // 방송 텐션 바: 가득 차면 하이라이트
  const tmax = 100;
  ctx.fillStyle = 'rgba(15,23,42,.82)'; ctx.fillRect(W - 142, 62, 130, 10);
  ctx.fillStyle = G.hype > 0 ? '#ffe45c' : '#ff9db5';
  ctx.fillRect(W - 140, 64, 126 * (G.hype > 0 ? G.hype / 300 : G.tension / tmax), 6);
  text(G.hype > 0 ? '하이라이트 x1.5' : '텐션', W - 12, 84, 10, G.hype > 0 ? '#ffe45c' : '#cfc8ee', 'right');
  // 하이라이트 중에는 스킬로 필살기를 쓸 수 있다고 깜빡여 알려 줍니다.
  if (G.hype > 0 && Math.floor(G.frame / 15) % 2 === 0) text('필살기 준비', W - 150, 84, 10, '#ffe45c', 'right');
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


  const boss = G.foes.find((f) => f.boss && (f.hp > 0 || (f.kind==='wilds' && G.wx?.scene)));
  const gx = boss && boss.kind === 'gamer' && G.gx;
  const gone = (boss && boss.kind === 'magician' && G.mg && G.mg.barGone) || (boss && boss.kind === 'sns' && G.sx && G.sx.barGone) || (boss && (boss.kind === 'wilds' || G.wx?.duel) && G.wx && window.WILDS_VIEW) || (boss && boss.kind === 'bard');   // 마지막 장면: 체력바 없음
  if (boss && !gone && !(gx && (gx.act === 0 || (gx.cine && gx.cine.name === 'ending')))) {
    {
      ctx.fillStyle = 'rgba(18,14,34,0.8)'; ctx.fillRect(160, 336, 320, 10);
      ctx.fillStyle = boss.p2 ? '#ff2f52' : '#ff6b8a'; ctx.fillRect(162, 338, 316 * boss.hp / boss.max, 6);
    }
    text(BOSSES[boss.kind].name + (boss.p2 ? ' · 2페이즈' : ''), W / 2, 332, 11, boss.p2 ? '#ff9db5' : '#fff', 'center');
    for (let i = 0; i < 6 && !G.gm && !gx && boss.kind !== 'magician' && boss.kind !== 'circus' && !G.sp && boss.kind !== 'sns' && boss.kind !== 'wilds'; i++) { ctx.fillStyle = i < boss.poise || boss.stun > 0 ? '#ffe45c' : '#4a4366'; ctx.fillRect(285 + i * 12, 350, 9, 4); }
  }

}

function draw() {
  if (!G.player || G.state === 'title' || G.state === 'pick') {
    // 시작 화면과 망치 고르기는 show/ui.js가 통째로 덮는다
    ctx.fillStyle = '#10162e'; ctx.fillRect(0, 0, W, H);
    return;
  }
  const p = G.player;

  const own = !!CHAPTERS[G.chapter].art && window.CHAPTER_VIEW;
  const ridge = G.wx?.duel || G.wx && window.WILDS_VIEW && G.foes.some(f=>f.kind==='wilds'&&(f.hp>0||G.wx.scene||f.state==='down'));
  if (!ridge && !own) drawBackground(CHAPTERS[G.chapter].bg, camX, G.layout.width);
  ctx.save();
  impact.camera(ctx,W,H);
  if (G.quake > 0) shake = Math.max(shake, G.quake);
  const jitter = G.wx || impact.reduced() || G.mail ? 0 : Math.sin(visualTick*1.4)*Math.min(2,shake/5);
  ctx.translate(-camX+jitter,0);
  // 서커스: 추락할 때 바닥으로 한 번 꺼지고, 연결대가 내려올 때는 천장 쪽이 열립니다.
  if (window.CIRCUS_VIEW) ctx.translate(0, window.CIRCUS_VIEW.camera(G));
  if (window.WILDS_VIEW) window.WILDS_VIEW.camera(ctx, G);   // 와일즈: 대검이 펼쳐질 때 화면이 뒤로 밀림
  if (!ridge) { if(own) own.stage(ctx,G); else drawStage(); }
  const skillH = { W, H, GROUND, img, ready, camX };
  window.SKILL_VIEW.under(ctx, G, skillH);
  bossArt('under');
  if(own) own.gear(ctx,G,'under');
  window.SHOW_HUD?.under(ctx);
  if(!G.wx?.hunt) {
    for(const f of G.foes) if(!f.forceHide && !f.bg && f.state!=='down') footShadow(f,f.w*(f.scale||1)*1.25);
    if(!G.player.hidden) footShadow(G.player,50);
  }
  for (const e of G.fx) if (e.type === 'bottle') drawBottle(e);
  for(const e of G.fx) if(e.type==='ragLayer' && e.id!=='flash') window.WILDS_HUNT_VIEW.hammerFX(ctx,e,G.frame);
  // 잔상도 원래 동작 칸을 그대로 표시한다.
  for(const g of ghosts) {
    const age=visualTick-g.at;
    if(!age || impact.reduced()) continue;
    ctx.save(); ctx.globalAlpha=GAME_CONFIG.trail*g.strength*Math.exp(-.38*(age-1));
    if(G.wx?.hunt) ctx.filter='blur('+(GAME_CONFIG.huntFX.blur*g.strength)+'px)';
    drawRag(g.pose); ctx.restore();
  }
  // 뒤쪽 무기 → 몸 → 앞쪽 무기. 보스, 동료, 라그가 같은 순서를 함께 지킨다.
  for(const part of ['back','body','front']) {
    for(const f of G.foes) drawFoe(f,part);
    if(G.wx?.hunt) window.WILDS_HUNT_VIEW.allyBody(ctx,G,part);
    G.party?.draw(ctx,part);
    drawRag(p,part);
  }
  window.LIVEPLAY?.world(ctx);
  window.SKILL_VIEW.over(ctx, G, skillH);
  bossArt('over');
  if(own) own.gear(ctx,G,'over');
  window.SHOW_HUD?.over(ctx);
  drawEffects();
  if(!p.hidden) window.WILDS_HUNT_VIEW.ragStroke(ctx,p);
  for(const e of G.fx) if(e.type==='ragLayer' && e.id==='flash') window.WILDS_HUNT_VIEW.hammerFX(ctx,e,G.frame);
  impact.paint(ctx,hammerArt,maulArt);
  for (const s of G.shots) drawShot(s);
  drawDebug();
  ctx.restore();
  window.SKILL_VIEW.screen(ctx, G, skillH);
  drawWet();
  // 정전: 라그 주변만 밝고 나머지는 어둡습니다. HUD 위에 덮지 않도록 월드 그린 직후에 그립니다.
  if (G.roomMod && G.roomMod.id === 'blackout') {
    const px = G.player.x - camX, py = G.player.y - 20;
    const gr = ctx.createRadialGradient(px, py, 70, px, py, 190);
    gr.addColorStop(0, 'rgba(4,6,24,0)'); gr.addColorStop(1, 'rgba(4,6,24,0.86)');
    ctx.save(); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  bossArt('screen');
  drawHUD();
  window.LIVEPLAY?.screen(ctx);
  bossArt('top');
  for (const e of G.fx) if (e.type === 'cine') drawCine(e);
  drawSceneCard();
  window.CHAPTER_VIEW?.title(ctx,G);
  const skinNews = window.SKINS.message();
  if (skinNews) text(skinNews, W / 2, 128, 11, '#aef7e6', 'center');
  drawPov();
}

// ---------- 반복 ----------
const STEP = 1000 / 60;
let acc = 0, last = performance.now(), wasPaused=false;
const slow = { left: 0, rate: 1 };   // 마지막 한 마리, 끝까지 모은 한 방에서 잠깐 느려진다(밀리초, 배속)
const VIEW = GAME_CONFIG.view, MAX_STEP = GAME_CONFIG.engine.maxDt * 1000;
const gate = window.ENGINE.createGate(() => !!G.huntReady && G.huntReady());
const booting = document.querySelector('#ui .boot');   // 그림을 받는 동안 보이는 글
// 가상 화면은 1280x720으로 고정한다. 창 크기와 화소 배율은 마지막 배율에만 쓴다.
// 도트가 뭉개지지 않게 배율은 반 칸 단위로 맞춘다.
function resize() {
  const wanted = (window.devicePixelRatio || 1) * cv.clientWidth / VIEW.width;
  const scale = Math.min(G.wx ? 1 : VIEW.maxScale, Math.max(1 / VIEW.unit, Math.round(wanted * VIEW.unit) / VIEW.unit));
  const width = VIEW.width * scale, height = VIEW.height * scale;
  if (cv.width !== width) { cv.width = width; cv.height = height; }
  // 창 크기와 딱 나누어떨어지지 않을 때 도트 방식으로 늘리고 줄이면 글자가 깨진다.
  const fit = wanted / scale, smooth = Math.abs(fit - Math.round(fit)) < .01 && fit > .5 ? 'pixelated' : 'auto';
  if (cv.style.imageRendering !== smooth) cv.style.imageRendering = smooth;
  const unit = VIEW.unit * scale;
  ctx.setTransform(unit, 0, 0, unit, 0, 0);
  ctx.imageSmoothingEnabled = false;
}
function tick() {
  const frozen=G.wx?.hunt && G.wx.stop>0;
  capture();
  G.step(readInput());
  impact.receive();
  window.SHOW_HUD?.tick(window.CHAPTER_VIEW?.titled);
  if(!frozen) advanceVisuals();
  tapped.clear();
  if (shake > 0) shake--;
  for (const e of G.events) {
    if(e.type==='checkpoint' || e.type==='runover') keepChapter();   // 방송이 끝나면 G.checkpoint가 비어 저장도 지워진다
    if(e.type==='slow') { slow.left=Math.max(slow.left,e.ms); slow.rate=e.rate; }
    window.SHOW_HUD?.event(e); window.SHOW_PAD?.event(e);
    if(['checkpoint','runover','slow','stamp','retitle','set','battery','doll','shop'].includes(e.type)) continue;
    if (G.wx && G.wx.hunt && e.type === 'huntBeat') {
      tone(156, .19, 'sine', .24, .31);
      tone(294, .065, 'triangle', .075, .42);
      continue;
    }
    if (!playEvent(e) && SOUNDS[e.type] && (!(G.mg && G.mg.hush) || e.type === 'magician')) SOUNDS[e.type](e);
    if (e.type === 'hurt' || e.type === 'boom' || e.type === 'bossdown' || e.type === 'rage' || e.type === 'super') shake = 10 * opt().shake;
    streamChat(e);
  }
  G.events.length = 0;
}
let celebrating=false;
function partyFrame(){
  const party=window.DAY200;
  if(!celebrating){
    celebrating=true;ghosts=[];tapped.clear();mouse.down=false;G.host.root.style.display='none';
    for(const name of ['bell','cotton','churang','party','glow','fanart'])img('foes/'+name+'-normal');
    img('bg/day200');
    if(bgmGain)bgmGain.gain.value=0;
  }
  while(acc>=STEP && party.active){
    const input={};
    for(const code of held)if(KEYMAP[code])input[KEYMAP[code]]=true;
    for(const key of tapped)input[key]=true;
    tapped.clear();party.step(input,tone);acc-=STEP;
  }
  if(!party.active){
    celebrating=false;ghosts=[];tapped.clear();held.clear();blocked.clear();mouse.down=false;mouse.wheel=0;acc=0;G.host.root.style.display='';
    updateBgm();return;
  }
  resize();party.draw(ctx,img,ready,drawRag);
}
function frame(now) {
  // 일시적인 효과음·그리기 오류가 다음 프레임까지 끊지 않도록 먼저 예약한다.
  requestAnimationFrame(frame);
  if(tabHidden || !gate(now)) {
    if(booting?.isConnected) booting.textContent='방송 준비 중 '+Math.floor(window.ENGINE.arrived()*100)+'%';
    last=now; acc=0; return;
  }
  if(wasPaused!==paused) { capture(); last=now; acc=0; wasPaused=paused; }
  const elapsed=Math.min(MAX_STEP,Math.max(0,now-last));
  let budget=paused?0:elapsed;
  if(slow.left>0 && budget>0) {
    const spent=Math.min(slow.left,budget);
    slow.left-=spent; budget-=spent*(1-slow.rate);
  }
  const uiTicks=budget/STEP;
  hitPop=Math.max(0,hitPop-uiTicks);
  chatQuiet=Math.max(0,chatQuiet-uiTicks);
  for(const c of chatLog) c.t+=uiTicks;
  last = now;
  if(window.DAY200?.active){acc+=elapsed;partyFrame();return;}
  if (G.wx && G.wx.hunt && !G.wx.story && G.wx.ending && G.state !== 'play') {
    // 정산이 끝난 캔버스는 해상도가 바뀔 때만 다시 그린다.
    const width = cv.width;
    acc = 0;
    resize();
    if (width !== cv.width) drawHunt();
    updateBgm();
    return;
  }

  impact.sync();
  guardInput();
  if(G.wx?.scene?.slow && !G.wx.stop) budget*=GAME_CONFIG.filmRate;
  if(G.wx?.scene && !G.wx.stop && G.wx.scene.age<GAME_CONFIG.knee+GAME_CONFIG.roar) budget*=GAME_CONFIG.sceneRate;
  while(budget>0) {
    const spent=Math.min(budget,STEP-acc);
    impact.advance(spent);
    acc+=spent; budget-=spent;
    if(acc>=STEP-1e-7) {
      acc=0;
      tick();
    }
  }
  guardInput();
  resize();
  window.PARTY?.before(paused || G.state!=='play' ? 1 : acc/STEP);      // 온라인을 켰을 때만 일한다
  if (!window.PARTY?.playing) { paintWorld(acc/STEP); window.SHOW_UI?.render(); }      // 미니게임이 화면을 덮고 있으면 뒤는 그리지 않는다
  window.PARTY?.after();
  updateBgm();
}
requestAnimationFrame(frame);
Object.defineProperty(G, 'paused', { get: () => paused, set: (v) => { paused = !!v; }, configurable: true }); // 생방송 개입(live.js)이 읽습니다
Object.defineProperty(G, 'camX', { get: () => camX, configurable: true });
// 규칙 쪽 resetGame()이 부른다. 화면에 남은 흔들림, 잔상, 눌린 키를 함께 지운다.
G.onReset = () => {
  shake = 0; slow.left = 0; ghosts = []; traces.clear?.(); previous.clear();
  hitsSeen = 0; hitPop = 0; acc = 0; last = performance.now();
  tapped.clear(); mouse.down = false; mouse.wheel = 0;
  for (const code of held) blocked.add(code);
  impact.clear();
  window.SHOW_HUD?.reset();
};
G.liveChat = (who, text) => { chatLog.push({ who, text, churang: false, t: 0 }); if (chatLog.length > 4) chatLog.shift(); if (G.sp) G.sponsor.chat(text, who); if (G.sx) G.sns.chat(text, who); if (G.mg) G.magician.chat(text, who); };   // 후원 추랑이 투표
window.RAG = G; // 점검용
})();
