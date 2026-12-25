/* 2~6장. 이야기와 규칙의 원안은 답/자원-다섯장안.md(아스트라). 난이도 숫자는 모두 이 파일에서만 바꾼다.
   시간은 틱(60틱=1초), 피해 비율은 보스 체력 전체를 1로 본 값이다. */
(function () {
'use strict';
const D = window.DATA;

// ---------- 다섯 보스가 함께 쓰는 숫자 ----------
const COMMON = {
  // 보통 망치질은 1% 안팎. 규칙을 풀었을 때만 크게 깎인다.
  chip: { tap: .008, finish: .011, charge: [.014, .019, .024], plunge: .011, skill: .007, echo: .0035 },   // echo: 장르 효과가 혼자 때린 것
  chipGap: 16,            // 스킬과 후속타가 다시 깎을 수 있을 때까지
  power: [.75, 1.5],      // 유물과 진화로 달라지는 피해 폭
  hard: 1.2, loop: .2,    // 고인물과 회차가 거듭될 때 보스가 단단해지는 정도
  stop: 10,               // 큰 피해가 들어간 순간 멈추는 시간
  rest: [40, 24],         // 기술 사이의 숨 고르기(1, 2페이즈)
  tell: [1, .86], tellMin: 30,   // 2페이즈의 예고 배율과 가장 짧은 예고
  poke: 4,                // 규칙을 풀지 않고 이만큼 때리면 쉬지 않고 바로 다음 기술을 쓴다
  hintFor: 330, hintAfter: 1500, // 처음과, 오래 헤맬 때 규칙 한 줄을 보여 주는 시간
};

const DUEL = {
  common: COMMON,
  bath: {
    hint: '미끄러지는 추랑이를 쳐서 벽에 박는다', song: 'bathBoss', song2: 'bathBoss2', rage: '맨발로 간다.',
    tell: { towel: 42, bucket: 46, foot: 38, ride: 40, mop: 44 },
    dmg: { towel: 13, water: 11, soap: 10, foot: 13, ride: 14, mop: 13, back: 13 },
    v: { towel: 8.4, wave: 6.4, soap: 9, ride: 8.2, mop: 7.2, slip: 4.4, back: 7.6 },
    fly: [11, 5],                                  // 맞고 날아가는 기본 속도와 세기에 따라 더해지는 속도
    crash: [[.1], [.05, .065, .085, .11]],         // 벽에 박히는 피해. 2페이즈는 왕복할수록 커진다
    mop: .09,                                      // 물밀대가 벽에 걸렸을 때 등을 모아친 피해
    seat: .035,                                    // 의자에 앉은 채 날아가면 더해지는 피해
    stuck: 46, mopStuck: 64, douse: 26,            // 벽에 붙은 시간, 물밀대가 걸린 시간, 양동이를 뒤집을 수 있는 시간
  },
  air: {
    hint: '땅을 밟지 않고 등을 두 번 내려찍는다 (공중 ↓+Z)', song: 'airBoss', song2: 'airBoss2', rage: '비상 날개 전개!',
    tell: { skim: 40, land: 46, turn: 40, rise: 40, crash: 40 },
    dmg: { skim: 13, land: 15, turn: 13, rise: 13, crash: 14 },
    v: { skim: 8.8, drop: 15, turn: 9.6, rise: 9.4, idle: 1.5 },
    hover: 132,                                    // 평소에 떠 있는 높이
    first: .022, second: [.1, .1], again: .025, againMax: .05, // 첫 강타, 두 번째 강타, 안 내려오고 이어 갈 때마다 더해지는 피해
    sag: [78, 84], drift: [1.7, 3.1],              // 첫 강타 뒤 밑에서 비틀거리는 시간과 옆으로 흐르는 속도
    down: [86, 66], stuck: 84, pull: .06, lift: 11.4,         // 갑판에 처박힌 시간, 발이 박힌 시간, 그때 땅에서 세게 친 피해, 송풍구가 올려 주는 힘
  },
  sea: {
    hint: '작살이 감기면 Z로 버티고, 선장의 두 발이 뜰 때 놓는다', song: 'seaBoss', song2: 'seaBoss2', rage: '이 배는 내가 책임진다!',
    tell: { harpoon: 42, anchor: 46, rope: 40, fish: 46, kick: 42 },
    dmg: { harpoon: 11, yank: 13, late: 13, anchor: 15, drag: 12, rope: 12, kick: 14 },
    v: { harpoon: 12.5, run: 7.4, kick: 10.5, fly: 6.4 },
    pull: [[44, 76], [36, 66]], fake: 30, window: [30, 24], // 당기는 시간, 가짜 당김, 두 발이 뜬 시간
    letGo: 24, letGoOdds: .45,                     // 2페이즈에 선장이 먼저 놓는 비율과 따라 놓을 수 있는 시간
    big: .1, post: .03, rail: .085,                // 날아가는 선장, 말뚝까지 딸려 갈 때 더, 난간에 처박을 때
    anchorStay: 96, anchorOpen: 40, stun: 54,
  },
  photo: {
    hint: '찰칵 하는 순간 멈춘다. 사진사만 찍히면 모아 둔 망치를 놓는다', song: 'photoBoss', song2: 'photoBoss2', rage: '한 장만 더.',
    tell: { lens: 40, comb: 40, curtain: 44, mirror: 42, two: 46 },
    dmg: { lens: 13, comb: 13, curtain: 12, camera: 14, echo: 12, ghost: 11 },
    v: { comb: 8, curtain: 6.2, camera: 9.2, echo: 8.6 },
    focus: 34, after: [38, 34], second: 46,        // 찍히기까지, 찍힌 뒤 사진이 튀어나오기까지, 두 번째 셔터까지
    still: .7,                                     // 이보다 느리면 멈춘 것으로 본다
    caught: [56, 50], big: .1, tap: .02,           // 사진사가 찍힌 뒤 굳어 있는 시간, 모아친 피해, 그냥 친 피해
    fake: [24, 58], echoWarn: 20,
  },
  clock: {
    hint: '친 자리에 망치가 남아 한 번 더 친다. 앞뒤에서 동시에', song: 'clockBoss', song2: 'clockBoss2', rage: '한 칸만 뒤로.',
    tell: { noon: 42, pendulum: 42, three: 44, borrow: 34, today: 34 },
    dmg: { noon: 13, pendulum: 12, three: 14, turned: 14, counter: 10, today: 16, needle: 10 },
    v: { noon: 10.5, pendulum: 6.4, today: 9.6 },
    echo: 74, tick: [38, 19], reach: 52,           // 남긴 망치가 내려오기까지, 딱 소리 두 번, 닿는 폭
    both: 11, big: .1, solo: .014, lock: .12, tool: .08, // 동시로 치는 폭, 앞뒤 동시, 남긴 망치만, 맞부딪친 채, 공구 든 채
    hold: 40, watch: 58, needle: 62,               // 받아친 뒤 굳는 시간, 시계를 보는 시간, 검붉은 초침이 다시 지나가기까지
    stare: [54, 118], lastStare: 96,
  },
};

// ---------- 새 졸개 ----------
Object.assign(D.FOES, {
  soaper: { tier: 9, hp: 34, speed: 1,    tell: 44, rest: 52, dmg: 12, w: 28, h: 38, brain: 'soaper' },
  chuter: { tier: 9, hp: 30, speed: .8,   tell: 30, rest: 60, dmg: 12, w: 28, h: 38, brain: 'chuter' },
  roper:  { tier: 9, hp: 36, speed: .95,  tell: 40, rest: 54, dmg: 12, w: 28, h: 38, brain: 'roper' },
  lighter:{ tier: 9, hp: 34, speed: 1.35, tell: 38, rest: 50, dmg: 13, w: 28, h: 38, brain: 'lighter' },
  winder: { tier: 9, hp: 40, speed: 1.05, tell: 36, rest: 56, dmg: 13, w: 28, h: 38, brain: 'winder' },
});
Object.assign(D.MAIL.names, { soaper: '비누칠이', chuter: '낙하산이', roper: '밧줄이', lighter: '조명이', winder: '태엽이' });

// ---------- 보스 ----------
Object.assign(D.BOSSES, {
  bathman:  { name: '목욕관리사 추랑이', duel: 'bath',  art: 'churang', hp: 1000, w: 44, h: 78, scale: 1, moves: [] },
  pilot:    { name: '항공대장 추랑이',   duel: 'air',   art: 'churang', hp: 1000, w: 92, h: 40, scale: 1, moves: [] },
  skipper:  { name: '선장 추랑이',       duel: 'sea',   art: 'churang', hp: 1000, w: 46, h: 80, scale: 1, moves: [] },
  cameraman:{ name: '사진사 추랑이',     duel: 'photo', art: 'churang', hp: 1000, w: 44, h: 80, scale: 1, moves: [] },
  clocker:  { name: '시계공 추랑이',     duel: 'clock', art: 'churang', hp: 1000, w: 44, h: 80, scale: 1, moves: [] },
});

// ---------- 장 ----------
// 알림 하나가 싸움 하나. waves: [종류, x, 나올 때까지 틱, y]. rooms: 발판과 방 장치.
const fight = (tier, room, from, line, waves, elite) => ({ tier, room, from, line, waves, elite });
const mail = fights => ({ total: 24, noHit: 3, count: { 1: [6, 8], 2: [8, 10], 3: [10, 12] }, tiers: [[1, 2], [1, 3], [2, 3], [2, 3]], restMax: 1, fights });

D.CHAPTERS.push(
  { name: '마지막 손님', art: 'bath', bg: 'gate', song: 'bathRoom', pool: ['soaper'], boss: ['bathman'], hpMul: 1.2, dmgMul: 1, heat: 1.05,
    talk: [['라그', '석 달 동안 안 나왔더니 일단 불려야 된대.']],
    rooms: [
      { plats: [[110, 222, 130], [440, 222, 130]], gear: [['stool', 320]] },
      { plats: [[60, 226, 120], [260, 196, 160], [500, 226, 120]], gear: [['stool', 230], ['stool', 450]] },
      { plats: [[180, 218, 120], [380, 218, 120]], gear: [['stool', 130], ['stool', 550]] },
    ],
    mail: mail([
      fight(1, 0, '온탕이', '물 다 식었어요', [[['soaper', 420, 36], ['guard', 300, 50]], [['soaper', 470, 30], ['soaper', 610, 96]]]),
      fight(1, 2, '수건두장', '한 장은 어디 갔죠', [[['guard', 300, 36], ['soaper', 480, 60]], [['soaper', 460, 30], ['runner', 600, 80]]]),
      fight(2, 1, '회원권', '기간만 연장됐네요', [[['soaper', 420, 36], ['soaper', 600, 90]], [['shieldy', 450, 36], ['soaper', 540, 60], ['bow', 560, 90, 226]]]),
      fight(2, 0, '야간반', '저희도 집에 가요', [[['noter', 330, 36], ['soaper', 500, 60]], [['soaper', 430, 30], ['noter', 520, 60], ['soaper', 620, 110]]]),
      fight(3, 2, '때밀이', '예약은 어제였고요', [[['soaper', 340, 30], ['shieldy', 470, 50], ['soaper', 610, 90]], [['carrier', 460, 36], ['soaper', 540, 60], ['soaper', 620, 120]]], true),
      fight(3, 1, '사장대리', '일단 들어오세요', [[['soaper', 400, 30], ['noter', 500, 50], ['bow', 560, 90, 226]], [['soaper', 430, 30], ['soaper', 520, 70], ['shieldy', 610, 100]]], true),
    ]) },
  { name: '구름 아래 금지구역', art: 'air', bg: 'gate', song: 'airRoom', pool: ['chuter'], boss: ['pilot'], hpMul: 1.4, dmgMul: 1.05, heat: 1.1,
    talk: [['라그', '방송 기다리다 하늘까지 올라간 사람이 있대. 내려오는 법은 안 배웠고.']],
    rooms: [
      { plats: [[90, 214, 130], [460, 214, 130]], gear: [['vent', 330]] },
      { plats: [[250, 176, 180]], gear: [['vent', 160], ['vent', 520]] },
      { plats: [[60, 220, 110], [300, 160, 110], [520, 220, 110]], gear: [['vent', 240], ['vent', 440]] },
    ],
    mail: mail([
      fight(1, 0, '창가자리', '구름밖에 안 보여', [[['chuter', 400, 30], ['guard', 300, 50]], [['chuter', 440, 30], ['chuter', 580, 100]]]),
      fight(1, 1, '탑승마감', '뛰어오시면 돼요', [[['runner', 380, 40], ['chuter', 480, 60]], [['chuter', 400, 30], ['runner', 600, 80]]]),
      fight(2, 2, '기내방송', '방송은 정상입니다', [[['chuter', 380, 30], ['bow', 560, 70, 220]], [['chuter', 360, 30], ['chuter', 520, 80], ['guard', 600, 60]]]),
      fight(2, 0, '고소공포', '저 내릴게요', [[['chuter', 300, 30], ['chuter', 480, 80]], [['noter', 440, 36], ['chuter', 520, 60], ['bow', 540, 90, 214]]]),
      fight(3, 1, '부기장', '기장이 없어요', [[['chuter', 320, 30], ['shieldy', 460, 50], ['chuter', 580, 100]], [['runner', 440, 30], ['chuter', 380, 60], ['chuter', 540, 120]]], true),
      fight(3, 2, '정비완료', '한 개 남았습니다', [[['carrier', 460, 36], ['chuter', 360, 50], ['bow', 560, 90, 220]], [['chuter', 330, 30], ['noter', 500, 50], ['chuter', 590, 110]]], true),
    ]) },
  { name: '닻이 닿지 않는 바다', art: 'sea', bg: 'gate', song: 'seaRoom', pool: ['roper'], boss: ['skipper'], hpMul: 1.6, dmgMul: 1.1, heat: 1.15,
    talk: [['라그', '석 달 전부터 날 끌어올리겠다고 줄을 내렸대. 지금까지 한 번도 안 당겨 봤고.']],
    rooms: [
      { plats: [[120, 220, 130], [430, 220, 130]], gear: [['post', 210], ['post', 470]] },
      { plats: [[70, 214, 120], [500, 214, 120]], gear: [['post', 340]] },
      { plats: [[260, 200, 160]], gear: [['post', 160], ['post', 540]] },
    ],
    mail: mail([
      fight(1, 0, '갑판청소', '물이 또 들어와요', [[['roper', 420, 36], ['guard', 300, 50]], [['roper', 460, 30], ['roper', 610, 110]]]),
      fight(1, 1, '갑판장', '닻 올리셨나요', [[['guard', 320, 36], ['roper', 500, 60]], [['roper', 450, 30], ['runner', 600, 80]]]),
      fight(2, 2, '기관실', '아직 안 올렸대요', [[['roper', 420, 36], ['noter', 580, 70]], [['shieldy', 450, 36], ['roper', 560, 70]]]),
      fight(2, 0, '멀미약', '두 알 남았습니다', [[['roper', 380, 36], ['bow', 480, 80, 220]], [['runner', 440, 30], ['roper', 540, 60], ['roper', 620, 130]]]),
      fight(3, 1, '선원모집', '수영 가능하신 분', [[['roper', 380, 30], ['carrier', 520, 50], ['noter', 610, 90]], [['roper', 440, 30], ['shieldy', 520, 60], ['bow', 550, 90, 214]]], true),
      fight(3, 2, '선장본인', '내가 직접 당긴다', [[['shieldy', 420, 40], ['roper', 560, 60]], [['roper', 430, 30], ['noter', 530, 60], ['roper', 620, 120]]], true),
    ]) },
  { name: '눈 감으셨습니다', art: 'photo', bg: 'gate', song: 'photoRoom', pool: ['lighter'], boss: ['cameraman'], hpMul: 1.8, dmgMul: 1.15, heat: 1.2,
    talk: [['라그', '석 달 만에 얼굴 좀 보자고 해서 왔더니 증명사진을 찍겠대.']],
    rooms: [
      { plats: [[100, 218, 130], [450, 218, 130]], gear: [['mirror', 300]] },
      { plats: [[230, 190, 220]], gear: [['mirror', 200], ['mirror', 480]] },
      { plats: [[60, 216, 120], [290, 186, 100], [500, 216, 120]], gear: [['mirror', 400]] },
    ],
    mail: mail([
      fight(1, 0, '예약담당', '작년 사진 쓰실래요', [[['lighter', 420, 36], ['guard', 300, 50]], [['lighter', 460, 30], ['lighter', 610, 100]]]),
      fight(1, 1, '증명사진', '본인 맞으세요', [[['guard', 330, 36], ['lighter', 500, 60]], [['lighter', 450, 30], ['noter', 600, 80]]]),
      fight(2, 2, '보정담당', '뿔은 못 지워요', [[['lighter', 420, 36], ['bow', 550, 80, 216]], [['runner', 440, 30], ['lighter', 540, 60], ['lighter', 620, 120]]]),
      fight(2, 0, '인화실', '같은 분이 마흔 분', [[['lighter', 340, 30], ['lighter', 500, 80]], [['guard', 440, 30], ['guard', 500, 50], ['lighter', 590, 80]]]),
      fight(3, 1, '액자주인', '한 자리 비워 뒀음', [[['shieldy', 420, 40], ['lighter', 540, 60], ['noter', 620, 90]], [['lighter', 440, 30], ['carrier', 540, 60], ['lighter', 620, 110]]], true),
      fight(3, 2, '원장님', '웃지 않으셔도 돼요', [[['lighter', 360, 30], ['lighter', 500, 70], ['bow', 550, 100, 216]], [['noter', 440, 30], ['lighter', 520, 60], ['shieldy', 610, 90]]], true),
    ]) },
  { name: '내일', art: 'clock', bg: 'gate', song: 'clockRoom', pool: ['winder'], boss: ['clocker'], hpMul: 2, dmgMul: 1.2, heat: 1.25,
    talk: [['라그', '여기 시계는 전부 내가 방송 켜겠다고 한 시각에 멈춰 있네.']],
    rooms: [
      { plats: [[110, 220, 130], [440, 220, 130]], gear: [['stopper', 340]] },
      { plats: [[250, 186, 180]], gear: [['stopper', 200], ['stopper', 480]] },
      { plats: [[70, 216, 120], [490, 216, 120]], gear: [['stopper', 270], ['stopper', 410]] },
    ],
    mail: mail([
      fight(1, 0, '월요일', '오늘은 아니시죠', [[['winder', 420, 36], ['guard', 300, 50]], [['winder', 460, 30], ['winder', 610, 100]]]),
      fight(1, 1, '화요일', '어제도 내일이던데', [[['noter', 330, 36], ['winder', 500, 60]], [['winder', 450, 30], ['runner', 600, 80]]]),
      fight(2, 2, '수요일', '요일은 맞습니다', [[['winder', 420, 36], ['bow', 540, 80, 216]], [['shieldy', 450, 36], ['winder', 560, 60], ['noter', 620, 100]]]),
      fight(2, 0, '내일모레', '저까지 오셨네요', [[['winder', 340, 30], ['winder', 500, 80]], [['runner', 440, 30], ['winder', 540, 60], ['carrier', 610, 90]]]),
      fight(3, 1, '태엽감는애', '제가 계속 돌려요', [[['winder', 380, 30], ['shieldy', 480, 50], ['winder', 600, 100]], [['winder', 440, 30], ['noter', 520, 50], ['winder', 620, 110]]], true),
      fight(3, 2, '내일', '나도 내일 쉰다', [[['winder', 360, 30], ['noter', 500, 60], ['bow', 540, 90, 216]], [['shieldy', 430, 30], ['winder', 520, 60], ['winder', 620, 110]]], true),
    ]) },
);

// 끝나는 말은 이제 와일즈가 아니라 시계공 앞에서 나온다.
D.TALK.win = [['시계공', '…그래서, 내일은 켜?'], ['라그', '오늘 켰어. 지금.'], ['시계공', '시계 다시 맞춰야겠네.']];

// ---------- 새 소리 ----------
const SOUND = {
  bath: { rub: .7, towel: .9, bucket: .85, stool: .8, tile: 1 },
  air: { rig: .6, pass: .85, wing: .9, bounce: .95, deck: 1 },
  sea: { harpoon: .9, reel: .7, strain: .8, anchor: 1, brass: 1 },
  photo: { bellows: .75, bulb: .8, shutter: 1, print: .75, lens: 1 },
  clock: { wind: .7, tick: 1, needle: .85, both: 1, watch: 1 },
};
for (const [id, list] of Object.entries(SOUND))
  for (const [name, volume] of Object.entries(list))
    SFX_MANIFEST[id + '_' + name] = { file: ASSET_BASE_URL + 'ch/' + id + '/sfx_' + name + '.wav', volume, pitch: name === 'tick' ? 0 : .035, cooldownMs: 90 };

// 등장 장면이 함께 쓰는 소리. assets/film
const SCENE = {
  bow: .7, burst: .95, coat: .75, cut_hit: 1, cut_rag: 1, dive: .8, drape: .8, draw: .85, fish: .75, flail: .75, ready: .8, skid: .8, snap: .85, spin: .7, splat: .95,
  wipe_gate: 1, wipe_bath: 1, wipe_air: 1, wipe_sea: 1, wipe_photo: 1, wipe_clock: 1,
};
for (const [name, volume] of Object.entries(SCENE)) SFX_MANIFEST['in_' + name] = { file: ASSET_BASE_URL + 'film/sfx_' + name + '.wav', volume, pitch: 0, cooldownMs: 60 };

D.DUEL = DUEL;
})();
