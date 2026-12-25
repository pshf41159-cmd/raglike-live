// 라그라이크 재구성 — 수치와 글. 밸런스는 여기만 고치면 됩니다.
// 시간 단위는 프레임(60fps), 거리 단위는 게임 픽셀(640x360 화면).
(function (root) {
'use strict';

const HAMMERS = {
  blade: {
    name: '묵철 망치', color: '#ffd6a0', tag: '느리고 무겁다. 한 방이 크다.',
    speed: 3.3,
    combo: [
      { wind: 6, active: 5, rec: 5, dmg: 12, reach: 50, up: 8, kb: 2, lunge: 2.2, frames: [12, 13, 14], motion: 'swing' },
      { wind: 6, active: 7, rec: 5, dmg: 12, reach: 56, up: 12, kb: 2, lunge: 1.4, frames: [15, 16, 17], motion: 'spin', spin: true },
      { wind: 7, active: 9, rec: 6, dmg: 18, reach: 58, up: 24, kb: 2, lunge: 2, frames: [18, 19, 19], motion: 'flip', hop: -7, dive: true },
      { wind: 6, active: 6, rec: 6, dmg: 14, reach: 54, up: 34, kb: 2, lunge: 1.4, frames: [20, 21, 22], motion: 'rise', launch: -7.5 },
      { wind: 8, active: 6, rec: 6, dmg: 16, reach: 76, up: 60, kb: 2, lunge: 1, frames: [18, 19, 19], motion: 'grab', grab: true },
      { wind: 13, active: 7, rec: 18, dmg: 36, reach: 70, up: 26, kb: 8, lunge: 3, frames: [18, 19, 19], motion: 'quake', slam: true },
    ],
    skill: { name: '대지 강타', desc: '내려찍어 양쪽으로 충격파', cd: 300, wind: 18, rec: 20 },
    skill2: { name: '철벽 회전', desc: '제자리에서 크게 돌아 주변을 쓸고 탄을 되친다', cd: 420 },
  },
  reed: {
    name: '민트 스프링', color: '#aef7e6', tag: '빠르다. 공중에서 논다.',
    speed: 4.0,
    combo: [
      { wind: 3, active: 4, rec: 4, dmg: 9, reach: 44, up: 10, kb: 2, lunge: 2.4, frames: [12, 13, 14], motion: 'hop', hop: -3.5 },
      { wind: 3, active: 4, rec: 4, dmg: 9, reach: 44, up: 10, kb: 2, lunge: 2.4, frames: [15, 16, 17], motion: 'hop', hop: -3.5 },
      { wind: 3, active: 6, rec: 4, dmg: 10, reach: 50, up: 16, kb: 2, lunge: 2, frames: [7, 8, 9], motion: 'spin', spin: true, hop: -6 },
      { wind: 6, active: 7, rec: 14, dmg: 22, reach: 54, up: 34, kb: 5, lunge: 2, frames: [18, 19, 19], motion: 'dive', launch: -8.5, hop: -7, dive: true, slam: true },
    ],
    skill: { name: '용수철 도약', desc: '튀어올랐다가 내리꽂기', cd: 180, wind: 0, rec: 0 },
    skill2: { name: '스프링 돌진', desc: '앞으로 튀어 나가며 부딪힌 적을 날린다', cd: 300 },
  },
  storm: {
    name: '벼락 망치', color: '#b3e5ff', tag: '멀리 있는 적도 때린다.',
    speed: 3.5,
    combo: [
      { wind: 6, active: 7, rec: 5, dmg: 12, reach: 56, up: 14, kb: 2, lunge: 1.4, frames: [15, 16, 17], motion: 'spin', spin: true, launch: -6.5 },
      { wind: 5, active: 5, rec: 5, dmg: 13, reach: 54, up: 50, kb: 2, lunge: 1.2, frames: [18, 19, 19], motion: 'slam' },
      { wind: 10, active: 6, rec: 16, dmg: 26, reach: 60, up: 26, kb: 6, lunge: 1, frames: [18, 19, 17], motion: 'blink', teleport: true, slam: true, bolt: 14 },
    ],
    skill: { name: '낙뢰', desc: '벼락 세 발을 가까운 적부터 나눠 꽂기', cd: 360, wind: 16, rec: 16 },
    skill2: { name: '전기 사슬', desc: '가까운 적 네 마리를 전기로 묶어 감전', cd: 420 },
  },
  bastion: {
    name: '성벽 해머', color: '#c4e6ad', tag: '단단하다. 되치기가 넉넉하다.',
    speed: 3.1,
    reflectPad: 12, guard: 0.8,
    combo: [
      { wind: 7, active: 8, rec: 6, dmg: 13, reach: 54, up: 18, kb: 4, lunge: 1.5, frames: [12, 13, 14], motion: 'thrust', dash: 5 },
      { wind: 7, active: 8, rec: 7, dmg: 15, reach: 54, up: 18, kb: 4, lunge: 1.5, frames: [15, 16, 17], motion: 'thrust', dash: 5 },
      { wind: 14, active: 9, rec: 20, dmg: 27, reach: 62, up: 26, kb: 8, lunge: 2, frames: [18, 19, 19], motion: 'quake', pull: 60, slam: true },
    ],
    skill: { name: '방벽', desc: '잠시 알림을 자동으로 튕겨낸다', cd: 480, wind: 0, rec: 8 },
    skill2: { name: '방벽 돌진', desc: '방패를 들고 밀어붙이며 탄을 되친다', cd: 360 },
  },
  ember: {
    name: '용암 망치', color: '#ffb07a', tag: '무겁게 내려꽂고 바닥을 달군다.',
    speed: 2.9,
    combo: [
      { wind: 8, active: 6, rec: 7, dmg: 14, reach: 52, up: 10, kb: 3, lunge: 1.8, frames: [12, 13, 14], motion: 'swing' },
      { wind: 8, active: 10, rec: 7, dmg: 15, reach: 58, up: 14, kb: 3, lunge: 1.2, frames: [15, 16, 17], motion: 'spin2', spin: true },
      { wind: 10, active: 10, rec: 20, dmg: 30, reach: 60, up: 22, kb: 7, lunge: 2.4, frames: [18, 19, 19], motion: 'flip', hop: -8, dive: true, slam: true },
    ],
    skill: { name: '화염 낙하', desc: '앞쪽 바닥에 불기둥을 꽂는다', cd: 420, wind: 20, rec: 20 },
    skill2: { name: '불씨 폭죽', desc: '앞쪽 세 곳에 연달아 불꽃이 터진다', cd: 360 },
  },
  frost: {
    name: '서리 망치', color: '#bfeaff', tag: '얼려서 멈춘다. 느리지만 발을 묶는다.',
    speed: 2.7,
    combo: [
      { wind: 6, active: 6, rec: 6, dmg: 12, reach: 50, up: 10, kb: 2, lunge: 1.6, frames: [12, 13, 14], motion: 'slide', dash: 6 },
      { wind: 6, active: 6, rec: 6, dmg: 13, reach: 50, up: 10, kb: 2, lunge: 1.6, frames: [15, 16, 17], motion: 'slide', dash: 6 },
      { wind: 12, active: 6, rec: 18, dmg: 24, reach: 58, up: 30, kb: 6, lunge: 2, frames: [20, 21, 22], motion: 'rise', launch: -6 },
    ],
    skill: { name: '서리 파동', desc: '주변 적을 얼려 잠시 멈춘다', cd: 360, wind: 16, rec: 16 },
    skill2: { name: '빙결 구슬', desc: '넓게 얼려 적을 오래 멈춘다', cd: 480 },
  },
  wilds: {
    name: '와일즈 해머', color: '#ffe7a1', tag: '몬헌 와일즈 한정판. 가볍게 들고 무겁게 찍는다.',
    speed: 3.4,
    combo: [
      { wind: 3, active: 4, rec: 4, dmg: 8, reach: 46, up: 8, kb: 1, lunge: 1.8, frames: [12, 13, 14], motion: 'thrust', dash: 3.5 },
      { wind: 3, active: 4, rec: 4, dmg: 8, reach: 46, up: 8, kb: 1, lunge: 1.8, frames: [15, 16, 17], motion: 'thrust', dash: 3.5 },
      { wind: 4, active: 7, rec: 4, dmg: 12, reach: 52, up: 20, kb: 2, lunge: 1.5, frames: [7, 8, 9], motion: 'flip', spin: true, hop: -6.5 },
      { wind: 5, active: 6, rec: 14, dmg: 20, reach: 56, up: 16, kb: 4, lunge: 2.2, frames: [18, 19, 19], motion: 'dive', dive: true, slam: true },
    ],
    skill: { name: '몰아치기', desc: '크게 한 번 내려찍고, 뒤이어 파동이 터진다', cd: 300, wind: 14, rec: 18 },
    skill2: { name: '야성의 포효', desc: '사방의 적을 밀어내고 텐션을 올린다', cd: 420 },
  },
  gong: {
    name: '징 해머', color: '#ffd27a', tag: '소리로 밀어낸다. 한 방은 가볍다.',
    speed: 3.0,
    combo: [
      { wind: 7, active: 6, rec: 6, dmg: 11, reach: 56, up: 14, kb: 3, lunge: 1.5, frames: [12, 13, 14], motion: 'swing' },
      { wind: 7, active: 7, rec: 6, dmg: 11, reach: 58, up: 14, kb: 3, lunge: 1.5, frames: [15, 16, 17], motion: 'spin', spin: true },
      { wind: 13, active: 6, rec: 18, dmg: 20, reach: 60, up: 30, kb: 6, lunge: 1.8, frames: [20, 21, 22], motion: 'rise', launch: -5, slam: true },
    ],
    skill: { name: '징 울림', desc: '화면 안 적을 멈추고 말풍선을 되친다', cd: 540, wind: 14, rec: 20 },
    skill2: { name: '징 메아리', desc: '화면의 탄을 모두 되치고 적을 잠깐 멈춘다', cd: 480 },
  },
};

const EVOLUTIONS = [
  ['반송 완료','벽에 튕긴 추랑이가 내 앞으로 돌아온다.'],
  ['낚시 방송','답장에 걸린 첫 상대를 코앞까지 낚는다.'],
  ['재방송','교체한 자리에 직전 한 방이 18틱 뒤 재생된다.'],
  ['이륙 허가','달리다 막타를 꽂으면 둘이 같이 뜬다.'],
  ['종 쳤다','착지파가 알림을 쳐낸다. 뇌각추 완충 시 적에게서도 두 갈래로 퍼진다.'],
  ['자석 손','모을 때 답장을 저장해 발사한다. 뇌각추 모아치기는 주변 적까지 당긴다.'],
  ['멀티탭','몸통끼리 부딪힌 둘을 다음 답장이 꿰뚫는다.'],
  ['조금 이따','저스트 회피 자리에 다음 한 방이 24틱 늦게 터진다.']
];
const WALL_ROOMS = ['자리 좀요','답장 왔다','단체 반송'];
// 부재중 알림 47건. 알림 하나가 싸움 하나다. 세 개 가운데 골라 열고, 47번째는 와일즈 추랑이.
// waves: 무리마다 [종류, x, 나올 때까지 틱, y(발판)]. 둘째 무리부터는 라그의 반대편에서 나온다. room은 발판 배치 번호.
const MAIL = {
  total: 47, noHit: 3, heal: 6,       // 전체 건수, 안 맞고 끝냈을 때 더 지워지는 건수, 싸움마다 회복
  count: { 1: [7, 9], 2: [9, 12], 3: [12, 15] }, twist: 3, rest: 4,   // 어려울수록 많이 지워진다
  heat: .45, restHeal: 45, restMax: 2, restAt: .7,   // 끝으로 갈수록 졸개가 바빠지는 정도, 쉬는 알림의 회복·횟수·나오는 체력
  tiers: [[1, 1], [1, 2], [2, 2], [2, 3], [3, 3]],
  names: { guard: '방패병', shieldy: '큰방패', runner: '돌진', bow: '활', noter: '받아적이', carrier: '운반이' },
  rests: [['보건실 추랑이', '손목 좀 돌리고 와'], ['간식 추랑이', '단백질은 내가 먹었어'], ['매점 추랑이', '파스 하나 남았어요'], ['졸린 추랑이', '다음 패턴은 낮잠입니다']],
  fights: [
    { tier: 1, room: 0, from: '방패병 추랑이', line: '오늘은 제가 선빵입니다', waves: [[['guard', 200, 36], ['guard', 300, 54]], [['guard', 470, 30], ['guard', 540, 50], ['runner', 610, 80]]] },
    { tier: 1, room: 0, from: '돌진 추랑이', line: '브레이크는 안 배웠음', waves: [[['runner', 340, 40], ['guard', 220, 40]], [['runner', 460, 30], ['runner', 600, 84]]] },
    { tier: 1, room: 1, from: '활 추랑이', line: '또 숙일 거 다 알아요', waves: [[['guard', 300, 40], ['bow', 440, 60, 276]], [['guard', 420, 36], ['guard', 500, 60], ['bow', 565, 44, 196]]] },
    { tier: 1, room: 0, from: '운반이', line: '취급주의가 무슨 뜻임', waves: [[['carrier', 430, 40], ['guard', 230, 40]], [['carrier', 580, 36], ['guard', 430, 40], ['guard', 500, 64]]] },
    { tier: 2, room: 2, from: '큰방패 추랑이', line: '뒤에 누가 자꾸 밀어요', waves: [[['shieldy', 430, 50], ['runner', 590, 70]], [['shieldy', 450, 36], ['guard', 540, 50], ['bow', 540, 70, 220]]] },
    { tier: 2, room: 0, from: '받아적이', line: '오른쪽 대시만 열두 번', waves: [[['noter', 340, 40], ['guard', 230, 40]], [['noter', 460, 30], ['noter', 600, 90], ['bow', 500, 60, 216]]] },
    { tier: 2, room: 1, from: '돌진 추랑이', line: '산재 되나요', waves: [[['carrier', 470, 40], ['runner', 600, 90]], [['runner', 450, 30], ['carrier', 540, 60], ['runner', 620, 100]]] },
    { tier: 2, room: 1, from: '활 추랑이', line: '줄 좀 잡아주실 분', waves: [[['guard', 300, 36], ['bow', 440, 60, 276], ['bow', 565, 100, 196]], [['shieldy', 440, 40], ['bow', 400, 64, 276], ['bow', 565, 110, 196]]] },
    { tier: 2, room: 2, from: '큰방패 추랑이', line: '택배가 저를 쳤어요', waves: [[['shieldy', 420, 44], ['carrier', 590, 60]], [['shieldy', 450, 36], ['guard', 520, 60], ['carrier', 620, 76]]] },
    { tier: 3, room: 0, from: '와일즈 추랑이', line: '석 달 치 분석 끝났다', elite: true, waves: [[['noter', 330, 36], ['runner', 480, 60], ['noter', 600, 100]], [['shieldy', 440, 36], ['noter', 530, 60], ['bow', 500, 80, 216], ['runner', 630, 120]]] },
    { tier: 3, room: 2, from: '와일즈 추랑이', line: '망치 들고 나와', elite: true, waves: [[['shieldy', 420, 40], ['guard', 500, 50], ['carrier', 610, 80]], [['runner', 450, 30], ['shieldy', 520, 60], ['runner', 620, 90], ['bow', 540, 100, 220]]] },
    { tier: 3, room: 1, from: '받아적이', line: '이번엔 어디로 가세요', waves: [[['noter', 340, 36], ['bow', 440, 70, 276], ['runner', 600, 90]], [['noter', 440, 30], ['bow', 565, 60, 196], ['carrier', 600, 80], ['noter', 540, 120]]] },
    { tier: 3, room: 2, from: '큰방패 추랑이', line: '공략집에 님 나왔어요', waves: [[['shieldy', 400, 40], ['shieldy', 520, 70], ['noter', 610, 90]], [['carrier', 480, 30], ['shieldy', 540, 50], ['bow', 540, 70, 220], ['noter', 620, 110]]] },
  ],
};
const RELICS = {
  split:   { name: '단체 답장', desc: '되친 알림이 세 갈래로 갈라진다' },
  bigback: { name: '장문 해명', desc: '답장이 터져 옆 사람까지 날린다' },
  leech:   { name: '하트 후원', desc: '적을 쓰러뜨리면 생명 +3' },
  triple:  { name: '의자 스프링', desc: '3단 점프' },
  dashcut: { name: '읽씹 대시', desc: '대시에 닿은 알림을 되친다' },
  finisher:{ name: '마무리 멘트', desc: '연속기 마지막 타에 충격파' },
  swap:    { name: '장비 가방', desc: '교체가 빨라지고 양쪽으로 지진파가 나간다' },
  haste:   { name: '대본 암기', desc: '스킬이 빨리 돌아오고 시전 순간 알림을 되친다' },
  power:   { name: '금 간 숫돌', desc: '망치에 맞으면 파편이 뒤로 튄다' },
  shield:  { name: '비공개 방', desc: '방마다 첫 피격 무효' },
  loyal:   { name: '고정 시청자', desc: '맞아도 시청자가 거의 안 빠진다' },
  encore:  { name: '앙코르 요청', desc: '쓰러져도 한 번은 생명 40%로 다시 일어난다' },
  thorn:   { name: '가시 후드', desc: '맞는 순간 주변 적에게 피해' },
  sub:     { name: '구독 알림음', desc: '시청자가 1.5배로 늘어난다' },
  clipper: { name: '요청 게시판', desc: '시청자 요청 보상이 2배' },
  mic:     { name: '방송 시작 멘트', desc: '입장 텐션과 함께 첫 휘두르기에 지진파' },
  snack:   { name: '간식 보급', desc: '처치 시 생명 3 회복. 공중이면 점프도 충전' },
  cushion: { name: '방석 쿠션', desc: '맞으면 쿠션이 튀어 주변 알림을 되친다' },
  lastsong: { name: '앵콜 직전 곡', desc: '빈사 때 막타가 양쪽으로 퍼진다' },
  thermos: { name: '보온 텀블러', desc: '입장 시 생명 6 회복. 첫 모아치기에 반사파' },
  ringtone: { name: '알림음 커스텀', desc: '저스트 회피 때 텐션이 12 찬다' },
  popbox:  { name: '팝콘 한 통', desc: '보스를 쓰러뜨리면 생명 25 회복' },
  banner: { name: '응원 현수막', desc: '반송하면 생명 2 회복. 잠깐 자동 반사' },
  piggy: { name: '후원 저금통', desc: '추랑이를 쓰러뜨리면 30% 확률로 시청자 +15' },
  kettle: { name: '긴장 완화 주전자', desc: '보스 방에 들어가면 텐션 +40' },
  spotlight: { name: '보스 전용 조명', desc: '보스 쪽으로 휘두르면 빛이 한 뼘 더 뻗는다' },
  armband: { name: '관리자 완장', desc: '평타로도 방패를 열어 버린다' },
  cleanbadge: { name: '무결점 배지', desc: '피해 없이 방을 클리어하면 시청자 +60, 생명 +8' },
  nightowl: { name: '올빼미 알림', desc: '반피 아래에선 휘두르면 뒤쪽 알림도 반송' },
  cheerbox: { name: '응원 상자', desc: '시청자 12명과 첫 공격을 따라 하는 잔상이 온다' },
  heartbeat: { name: '심장 박동 알림', desc: '저스트 회피에 성공하면 생명 5 회복' },
  tracker: { name: '시선 추적 렌즈', desc: '보스가 피하려는 확률이 반으로 줄어든다' },
  ghostlens: { name: '배경 확대경', desc: '보스가 배경에 숨어 있는 시간이 짧아진다(약 40%)' },
  earmuffs: { name: '반격 귀마개', desc: '보스의 반격 충격파 피해가 절반' },
  firstblow: { name: '첫 타 이벤트', desc: '방마다 첫 타가 가로로 쭉 뻗는다' },
  dashcoin: { name: '대시 코인', desc: '대시 출발점에서 알림 반송. 시청자 4명 합류' },
  overtime: { name: '연장 방송권', desc: '보스를 쓰러뜨리면 시청자 +200' },
  lightstick: { name: '야광봉 세트', desc: '반송하면 근처 탄이 느려지고 시청자 8명 합류' },
  goldbell: { name: '황금 방울', desc: '황금 추랑이가 훨씬 자주 나타남' },
  sticker: { name: '스티커 북', desc: '추랑이를 쓰러뜨릴 때마다 시청자 +3' },
  bell:    { name: '기상 알람', desc: '보스 방에 들어가면 생명 15 회복' },
  fanclub: { name: '팬클럽 응원봉', desc: '10연타마다 생명 4 회복. 맞은 적 주변 알림 반송' },
  finale:  { name: '대형 이벤트 예고', desc: '보스 방에 들어가면 텐션이 크게 찬다' },
  magnet:  { name: '후원 자석', desc: '후원이 더 자주 오고 생명을 더 채운다' },
  amp:     { name: '응원봉 증폭', desc: '텐션이 빨리 차고 답장 밑으로 충격파가 달린다' },
  thick:   { name: '두꺼운 후드', desc: '생명 20 추가. 방마다 첫 넉백을 양쪽으로 돌려준다' },
  slow:    { name: '알림 절전', desc: '라그 근처의 알림이 느려진다' },
  boom:    { name: '짤방 폭탄', desc: '쓰러진 적이 터져 주변에 피해' },
  pogo:    { name: '점프대 의자', desc: '밟아 튀기 피해 2배, 밟으면 주변에 충격파' },
  rush:    { name: '하이라이트 편집', desc: '대시가 빨리 돌아오고 돌진 일격을 잔상이 따라 친다' },
  combo:   { name: '클립 각', desc: '20연타부터 막타가 한 번 더 재생된다' },
  ground:  { name: '바닥 쿵', desc: '내리꽂혀 튕긴 적이 주변에 충격을 준다' },
  mirror:  { name: '잔상 편집', desc: '저스트 회피하면 잔상이 터져 주변 적을 띄운다' },
};

// hp, 접근 속도, 예고 시간, 휴식 시간, 피해
const FOES = {
  guard:  { tier: 1, hp: 34, speed: 1.0,  tell: 30, rest: 36, dmg: 12, w: 28, h: 30 },
  // 받아적이: 라그의 대시가 끝나는 순간을 노려 발목으로 미끄러진다. 적는 동안 맞으면 수첩을 놓친다.
  noter:  { tier: 2, hp: 32, speed: 1.1,  tell: 36, rest: 40, dmg: 12, w: 28, h: 30 },
  // 운반이: 상자를 굴린다. 되받아치면 상자가 돌아간다.
  carrier:{ tier: 2, hp: 36, speed: 0.75, tell: 40, rest: 84, dmg: 13, w: 28, h: 30 },
  runner: { tier: 1, hp: 27, speed: 1.3,  tell: 34, rest: 44, dmg: 12, w: 28, h: 28 },
  bow:    { tier: 1, hp: 24, speed: 0.8,  tell: 40, rest: 68, dmg: 10, w: 28, h: 30 },
  bomber: { tier: 2, hp: 29, speed: 0.8,  tell: 36, rest: 76, dmg: 15, w: 24, h: 28 },
  pillow: { tier: 3, hp: 47, speed: 0.7,  tell: 32, rest: 56, dmg: 12, w: 28, h: 30 },
  dusk:   { tier: 3, hp: 32, speed: 0.9,  tell: 30, rest: 72, dmg: 10, w: 28, h: 28 },
  blink:  { tier: 4, hp: 28, speed: 0.9, tell: 44, rest: 70, dmg: 14, w: 24, h: 26 },
  bystander: { tier: 3, hp: 28, speed: 0.55, tell: 46, rest: 120, dmg: 8, w: 24, h: 26 },
  mage:   { tier: 4, hp: 30, speed: 0.7, tell: 58, rest: 130, dmg: 12, w: 24, h: 26 },
  donor:  { tier: 3, hp: 26, speed: 0.7, tell: 70, rest: 200, dmg: 0, w: 24, h: 26 },
  titan:  { tier: 3, hp: 105, speed: 0.55, tell: 54, rest: 90, dmg: 18, w: 50, h: 46 },
  caller: { tier: 3, hp: 26, speed: 0.8, tell: 56, rest: 150, dmg: 0, w: 24, h: 26 },
  zzz:    { tier: 2, hp: 30, speed: 0.6, tell: 62, rest: 160, dmg: 10, w: 24, h: 26 },
  balloon: { tier: 2, hp: 22, speed: 1.1, tell: 40, rest: 110, dmg: 11, w: 24, h: 30 },
  laser:  { tier: 4, hp: 24, speed: 0.7, tell: 66, rest: 150, dmg: 13, w: 24, h: 26 },
  party:  { tier: 2, hp: 28, speed: 0.8, tell: 44, rest: 140, dmg: 9, w: 24, h: 26 },
  bell:   { tier: 2, hp: 26, speed: 0.8, tell: 42, rest: 130, dmg: 8, w: 24, h: 26 },
  gold: { hp: 30, speed: 1.5, tell: 30, rest: 20, dmg: 0, w: 22, h: 24 },
  cotton: { tier: 2, hp: 24, speed: 0.8, tell: 46, rest: 150, dmg: 8, w: 24, h: 26 },
  mic:    { tier: 2, hp: 22, speed: 0.8, tell: 36, rest: 120, dmg: 8, w: 24, h: 26 },
  glow:   { tier: 3, hp: 20, speed: 0.7, tell: 44, rest: 140, dmg: 7, w: 24, h: 26 },
  medic:  { tier: 2, hp: 24, speed: 0.8, tell: 40, rest: 150, dmg: 0, w: 24, h: 26 },
  cam:    { tier: 4, hp: 28, speed: 0.9, tell: 38, rest: 100, dmg: 9, w: 24, h: 26 },
  mega:   { tier: 3, hp: 22, speed: 0.8,  tell: 36, rest: 120, dmg: 0, w: 24, h: 26 },
  shieldy:{ tier: 2, hp: 40, speed: 0.9,  tell: 26, rest: 54, dmg: 12, w: 28, h: 28 },
  roller: { tier: 4, hp: 39, speed: 0.7,  tell: 28, rest: 48, dmg: 13, w: 26, h: 28 },
  // 후배 추랑이: 보스를 잡으면 다음 방부터 그 보스의 기술을 배워 온 작은 추랑이가 섞여 나옵니다.
  h_sponsor: { tier: 9, hp: 38, speed: 0.8, tell: 38, rest: 88,  dmg: 9,  w: 30, h: 32, art: 'sponsor', scale: 0.68, name: '소액 후원' },
};
// 어느 보스를 잡으면 어떤 후배가 나오는지. 새 보스를 만들면 여기에 한 줄을 더합니다.
const HEIRS = { sponsor: 'h_sponsor' };

const BOSSES = {
  warden:  { name: '갑문의 방패장', art: 'warden-wall', hp: 210, w: 60, h: 68, scale: 1.4, moves: ['charge', 'toss', 'spin', 'quake'] },
  captain: { name: '송신소 경비 대장', art: 'boss', hp: 656, w: 60, h: 62, scale: 1.2, moves: ['leap', 'volley', 'summon', 'drop', 'quake'] },
  sound: { name: '음향 감독 추랑이', art: 'sound', hp: 600, w: 56, h: 62, scale: 1, moves: ['speaker', 'ring', 'volley', 'speaker', 'rain', 'drop'] },
  hose: { name: '소화 호스 추랑이', art: 'hose', hp: 860, w: 58, h: 62, scale: 1, moves: ['hose', 'charge', 'ring', 'hose', 'quake'] },
  editor: { name: '컷 편집자 추랑이', art: 'editor', hp: 255, w: 56, h: 62, scale: 1, moves: ['cut', 'volley', 'charge', 'cut', 'ring', 'leap'] },
  rider: { name: '배달 라이더 추랑이', art: 'rider', hp: 880, w: 54, h: 56, scale: 1, moves: ['charge', 'parcel', 'charge', 'ring', 'leap'] },
  ringlight: { name: '링라이트 방송 추랑이', art: 'ringlight', hp: 620, w: 54, h: 58, scale: 1, moves: ['ring', 'rain', 'volley', 'drop', 'speaker'] },
  coin: { name: '후원알림 추랑이', art: 'coin', hp: 1000, w: 56, h: 60, scale: 1, moves: ['rain', 'volley', 'ring', 'drop', 'charge', 'quake'] },
  pop: { name: '팝콘 추랑이', art: 'pop', hp: 920, w: 52, h: 58, scale: 1, moves: ['rain', 'volley', 'ring', 'drop'] },
  sub: { name: '자막 추랑이', art: 'sub', hp: 1000, w: 54, h: 60, scale: 1, moves: ['volley', 'ring', 'rain', 'drop', 'charge', 'quake'] },
  sun: { name: '일출 추랑이', art: 'sun', hp: 780, w: 58, h: 64, scale: 1, moves: ['ring', 'rain', 'volley', 'charge', 'quake', 'drop'] },
  aud: { name: '방청객 추랑이', art: 'aud', hp: 1000, w: 54, h: 58, scale: 1, moves: ['volley', 'ring', 'rain', 'charge', 'quake'] },
  thumb: { name: '썸네일 추랑이', art: 'thumb', hp: 1000, w: 52, h: 56, scale: 1, moves: ['volley', 'ring', 'rain', 'drop', 'charge'] },
  subbtn: { name: '구독버튼 추랑이', art: 'subbtn', hp: 960, w: 54, h: 58, scale: 1, moves: ['charge', 'volley', 'ring', 'quake', 'drop', 'rain'] },
  glitch: { name: '방송사고 추랑이', art: 'glitch', hp: 1000, w: 54, h: 58, scale: 1, moves: ['volley', 'charge', 'ring', 'rain', 'quake', 'drop'] },
  ramen: { name: '라면 추랑이', art: 'ramen', hp: 900, w: 54, h: 58, scale: 1, moves: ['hose', 'volley', 'ring', 'rain', 'charge', 'drop'] },
  slate: { name: '슬레이트 추랑이', art: 'slate', hp: 1050, w: 54, h: 58, scale: 1, moves: ['charge', 'volley', 'ring', 'quake', 'rain', 'drop'] },
  caption: { name: '자막 추랑이', art: 'caption', hp: 980, w: 50, h: 56, scale: 1, moves: ['spiral', 'cross', 'wall', 'barrage', 'volley', 'ring'] },
  fanart: { name: '팬아트 추랑이', art: 'fanart', hp: 920, w: 50, h: 56, scale: 1, moves: ['cross', 'wall', 'ring', 'rain', 'spiral', 'charge'] },
  critic: { name: '악플러 추랑이', art: 'critic', hp: 250, w: 52, h: 58, scale: 1.1, moves: ['flame', 'type', 'ratio', 'flame', 'type', 'ratio'] },
  report: { name: '신고 추랑이', art: 'report', hp: 270, w: 54, h: 60, scale: 1.1, moves: ['stamp', 'gavel', 'yellow', 'timeout', 'gavel', 'stamp'] },
  circus: { name: '서커스 추랑이', art: 'circus', hp: 250, w: 54, h: 58, scale: 1.15, moves: [] },   // 규칙은 circus.js
  magician: { name: '마술사 추랑이', art: 'magician', hp: 260, w: 54, h: 58, scale: 1.15, moves: [] },   // 규칙은 magician.js
  sns: { name: 'SNS 추랑이', art: 'sns', hp: 180, w: 40, h: 50, scale: 1.15, moves: [] },   // 규칙은 sns.js
  wilds: { name: '몬스터 헌터 와일즈 추랑이', art: 'wilds', hp: 180, w: 40, h: 52, scale: 1.15, moves: [] },   // 규칙은 wilds.js
  bard: { name: '음유시인 추랑이', art: 'bard', hp: 190, w: 40, h: 52, scale: 1.15, moves: [] },   // 규칙은 bard.js
  gamer: { name: '게이머 추랑이', art: 'gamer', hp: 430, w: 54, h: 58, scale: 1.2, moves: [] },   // 규칙은 gamer.js
  gambler: { name: '겜블러 추랑이', art: 'gambler', hp: 420, w: 54, h: 58, scale: 1.2, moves: [] },   // 규칙은 gambler.js
  sponsor: { name: '큰손 후원 추랑이', show: true, art: 'sponsor', hp: 285, w: 56, h: 62, scale: 1.1, moves: ['volley', 'don1', 'ring', 'don10', 'don100', 'rain', 'don1', 'don10'] },
  roulette: { name: '룰렛 추랑이', art: 'roulette', hp: 330, w: 50, h: 56, scale: 1, moves: ['spiral', 'barrage', 'volley', 'ring', 'drop', 'rain'] },
  sluice: { name: '수문지기 추랑이', art: 'sluice', hp: 800, w: 54, h: 58, scale: 1, moves: ['hose', 'quake', 'ring', 'rain', 'charge'] },
  dawn: { name: '새벽 편성 추랑이', art: 'dawn', hp: 640, w: 54, h: 58, scale: 1, moves: ['rain', 'leap', 'quake', 'ring', 'volley'] },
  tower: { name: '송출탑 수호 추랑이', art: 'tower', hp: 760, w: 64, h: 70, scale: 1, moves: ['ring', 'speaker', 'rain', 'volley', 'drop', 'quake'] },
  fish: { name: '월척 낚시꾼 추랑이', art: 'fish', hp: 315, w: 58, h: 62, scale: 1, moves: ['reel', 'rain', 'charge', 'reel', 'ring', 'leap'] },
  parcel: { name: '택배 추랑이', art: 'parcel', hp: 880, w: 58, h: 60, scale: 1, moves: ['parcel', 'charge', 'ring', 'parcel', 'spin'] },
  bigsword: { name: '대검파 두목 추랑이', art: 'bigsword', hp: 624, w: 62, h: 64, scale: 1, moves: ['charge', 'sweep', 'ring', 'drop', 'sweep'] },
  churang: { name: '기다리다 지친 추랑이', art: 'churang', hp: 608, w: 58, h: 58, scale: 1.25, moves: ['volley', 'charge', 'rain', 'ring', 'leap'] },
};

const CHAPTERS = [
  { name: '바람받이 성벽', bg: 'gate',  pool: ['guard', 'bow', 'runner', 'shieldy'], boss: ['wilds'], hpMul: 1, dmgMul: 1 },
  // 2026-12-20 사용자: 2~4장을 지움. 1장의 와일즈 추랑이를 잡으면 엔딩입니다.
  // boss는 차례대로 나오는 보스 방입니다. 안쪽 배열은 한 방에서 이어 싸우는 조. 목록에 없는 보스 정의와 그림은 보관만 합니다.
];
const ROOMS_PER_CHAPTER = 3;
// 추랑이 난이도 등급(tier)은 FOES에 있습니다. 진행할수록 쉬운 추랑이는 빠지고 어려운 추랑이가 늘어납니다.
// 진행도 p = 장*(방 수+1) + 방. 쉬운 쪽 하한은 장마다 한 등급씩 오르고(최대 3), 어려운 쪽 상한은 3칸마다 한 등급씩 열립니다.
const foeTierRange = (chapter, room, loop) => {
  if (loop > 0) return [3, 5];
  const p = chapter * (ROOMS_PER_CHAPTER + 1) + room;
  return [Math.min(3, 1 + Math.floor(p / 4)), 2 + Math.floor(p / 3)];
};

// 오늘의 방송 컨셉: 시작할 때 무작위로 하나가 걸립니다.
const CONCEPTS = [
  { id: 'normal', name: '평범한 방송', desc: '' },
  { id: 'rush',   name: '급발진 방송', desc: '적이 빠르지만 시청자가 1.3배' },
  { id: 'tank',   name: '든든 방송',   desc: '적이 단단하지만 최대 생명 +25' },
  { id: 'donor',  name: '후원 폭주 방송', desc: '후원이 두 배로 자주, 대신 받는 피해 1.2배' },
  { id: 'chill',  name: '느긋한 방송', desc: '적이 느리지만 시청자가 0.8배' },
  { id: 'combo',  name: '연타 방송', desc: '연타가 오래 이어지지만 받는 피해 1.15배' },
  { id: 'skill',  name: '스킬 방송', desc: '스킬 대기 40% 감소, 대신 일반 피해 0.9배' },
  { id: 'horde',  name: '떼거리 방송', desc: '추랑이가 한 무리 더 오고, 처치 시청자 2배' },
  { id: 'glass',  name: '유리대포 방송', desc: '내 공격 1.3배, 받는 피해 1.4배' },
];

// 시청자 요청: 방마다 가끔 채팅이 미션을 던집니다. 성공하면 시청자와 생명을 얻습니다.
const MISSIONS = [
  { id: 'nohit', text: '시청자 요청: 한 대도 안 맞고 클리어' },
  { id: 'combo', text: '시청자 요청: 10 HIT 연타 보여줘' },
  { id: 'just',  text: '시청자 요청: 저스트 회피 한 번만' },
  { id: 'kills', text: '시청자 요청: 추랑이 6마리 쓰러뜨려' },
  { id: 'super', text: '시청자 요청: 필살기 한 번 보여줘' },
  { id: 'reflect', text: '시청자 요청: 탄을 세 번 쳐내줘' },
  { id: 'pogo', text: '시청자 요청: 적을 밟고 튀어 올라 보여줘' },
  { id: 'just2', text: '시청자 요청: 저스트 회피 두 번' },
  { id: 'skill2', text: '시청자 요청: 보조 스킬(C) 한 번 보여줘' },
  { id: 'dashes', text: '시청자 요청: 대시 세 번 해봐' },
  { id: 'air', text: '시청자 요청: 공중에서 네 번 휘둘러봐' },
  { id: 'fast',  text: '시청자 요청: 40초 안에 정리' },
];

const GROUND = 312;
// 발판 [x, y, 너비]. 모두 아래에서 통과해 올라갈 수 있습니다.
const LAYOUTS = [
  { width: 1400, plats: [[110, 252, 130], [300, 196, 120], [470, 140, 130], [680, 196, 120], [860, 252, 130], [1040, 140, 120], [1220, 196, 140]] },
  { width: 1500, plats: [[80, 240, 140], [290, 180, 130], [500, 120, 120], [700, 180, 130], [900, 240, 140], [1100, 160, 130], [1300, 230, 140]] },
  { width: 1450, plats: [[160, 252, 110], [330, 196, 120], [540, 140, 110], [740, 252, 140], [950, 196, 120], [1150, 140, 120], [1330, 236, 120]] },
  { width: 1350, plats: [[60, 216, 140], [260, 276, 120], [450, 186, 130], [660, 126, 120], [850, 200, 140], [1060, 276, 120], [1230, 176, 140]] },
  { width: 1500, plats: [[130, 250, 200], [420, 170, 130], [640, 110, 120], [860, 190, 160], [1080, 250, 200], [1300, 160, 140]] },
  { width: 1400, plats: [[200, 252, 110], [380, 196, 110], [560, 140, 110], [740, 196, 120], [930, 252, 110], [1110, 190, 120], [1280, 130, 110]] },
];
const BOSS_LAYOUT = { width: 1000, plats: [[90, 236, 120], [330, 180, 110], [560, 236, 120], [780, 150, 140]] };
// 점프 패드: 가장 높은 발판 두 개 아래 바닥에 놓여, 밟으면 그 발판까지 한 번에 튀어 오릅니다.
const PAD = { w: 28, launch: 12.6 };
for (const l of LAYOUTS.concat([BOSS_LAYOUT])) {
  l.pads = l.plats.slice().sort((a, b) => a[1] - b[1]).slice(0, 2).map(([x, , w]) => Math.round(x + w / 2));
}

const MESSAGES = ['오늘 켜?', '언제 켜', '켜라', '??', '자니?', 'ㅠㅠ', '1일차', '90일차', '알림 확인'];

const TALK = {
  start: [
    ['라그', '"하루만 쉴게" 하고 석 달. 알림이 47개… 아니, 지금도 늘고 있네.'],
    ['추랑이', '[새 알림] 방송실에서 기다릴게. 오늘은 진짜 켜.'],
    ['라그', '가자. 날아오는 알림은 망치로 되받아치면서.'],
  ],
  warden: [['방패장', '석 달 미접속자는 통과 불가다.'], ['라그', '그 규칙 방금 만들었지?']],
  captain: [['경비 대장', '방송 켜러 왔다고? 그 말 지난달에도 들었는데.'], ['라그', '이번엔 망치까지 들고 왔잖아.']],
  hose: [['소화 호스 추랑이', '불 났다고 해서 왔는데요! …어? 불이 안 났네? 그럼 지금 꺼 드릴게요, 방송!'], ['라그', '꺼야 할 건 알림이지 방송이 아닌데.'], ['소화 호스 추랑이', '다 같이 시원하게 가자구요!']],
  rider: [['배달 라이더', '알림 47건, 총알배송 중입니다! 수취인 부재중이시라면 직접 전해 드리죠!'], ['라그', '난 주문한 적 없는데.'], ['배달 라이더', '착불입니다, 망치로요!']],
  ringlight: [['링라이트 추랑이', '구독자 여러분 안녕! 오늘은 라이벌 방송 특집, 라그 방송을 제가 접수합니다~'], ['라그', '내 방송인데.'], ['링라이트 추랑이', '조명이 좋아서 제가 더 잘 나와요!']],
  coin: [['후원알림', '띠링! 라그 님께 후원이 도착했… 아, 제가 받는 쪽이었네요!'], ['라그', '그럼 나한테 줘.'], ['후원알림', '안 돼요! 이건 추랑이 팬 후원금이에요!']],
  pop: [['팝콘', '상영 시작합니다! 입장권 확인해 주세요~'], ['라그', '나 표 없는데.'], ['팝콘', '그럼 팝콘 세례를 받으세요!']],
  sub: [['자막', '(자막) 지금부터 이 구역은 자막이 나갑니다.'], ['라그', '그거 네가 말로 하고 있는데.'], ['자막', '(자막) 맞습니다. (자막) 그래도 못 지나갑니다.']],
  sun: [['일출', '띠리리리링! 아침입니다! 방송 끝날 시간이에요!'], ['라그', '아직 시작도 안 했는데.'], ['일출', '그럼 알람 한 번만 더 듣고 가세요!']],
  aud: [['방청객', '와아아! 박수 소리 크게! 라그 님 입장입니다!'], ['라그', '박수는 고마운데 왜 길을 막아.'], ['방청객', '앵콜 요청이라 그렇습니다! 하트 폭풍 받으세요!']],
  thumb: [['썸네일', '클릭! 클릭! 이번 방송 썸네일 모델은 바로 저예요!'], ['라그', '나 제목도 안 정했는데.'], ['썸네일', '제목은 "충격! 보스전"으로 하죠! 느낌표 받으세요!']],
  slate: [['슬레이트', '조용! 레디... 액션! 지금부터 이 구역 촬영 중입니다!'], ['라그', '엑스트라 구하는 거면 다른 데 가 봐.'], ['슬레이트', '컷! 아니, 이번엔 컷이 안 나오네요. 한 번 더 갑니다!']],
  caption: [['자막', '(자막) 지금부터 이 추랑이가 방송을 지켜보고 있습니다...'], ['라그', '자막이 왜 이렇게 길어. 망치 간다.'], ['자막', '(자막) ...오타가 났네요. 다시 갑니다!']],
  fanart: [['팬아트', '라그님 그려 왔어요! 이 하트, 어때요?'], ['라그', '망치가 없는데?'], ['팬아트', '아... 다시 그릴게요! 크레용 돌진!']],
  critic: [['악플러', 'ㅋㅋ 아직도 방송해? 석 달 쉬었으면 접지 그랬어.'], ['라그', '그 말풍선, 되받아쳐 줄게.'], ['악플러', '어디 해 보든가. 내 말은 안 맞아야 정상이거든!']],
  report: [['신고', '방송 정지 사유 접수. 석 달 미접속 및 무단 복귀입니다.'], ['라그', '내 방송인데 무단이 어딨어.'], ['신고', '심의 중에는 말씀 금지! 신고 도장 찍겠습니다!']],
  sponsor: [['큰손', '라그 너... 내가 얼마나 후원을 했는데, 지금까지 안 나타났다고?'], ['라그', '석 달 쉰 건 미안한데, 그게 후원이랑 무슨...'], ['큰손', '무슨 상관이냐고? 전부 상관있지! 알림 47개 중 절반이 내 거야!'], ['큰손', '됐어! 후원 맛 좀 받아봐!']],
  sns: [['SNS', '왔어? 잠깐 나가 있어 봐. 너 없는 사진이 필요해.'], ['라그', '거기 내 의자야.'], ['SNS', '어제 안 켰더라. 덕분에 나 오늘 출근했어.']],
  wilds: [['와일즈', '47번째 알림이다. 네 방송 다시보기 다 봤다.'], ['라그', '석 달 치를?'], ['와일즈', '어디로 구르는지도 안다. 무기 설명서는 버렸지만.']],
  bard: [['음유시인', '선술집에서 잘 팔리려면 영웅담에 악당이 있어야 하거든.'], ['라그', '내가 악당이야?'], ['음유시인', '오늘부터!']],
  magician: [['마술사', '오늘 방송 안 켜셨죠? 조수 좀 해 주세요.'], ['라그', '얼마 줘?'], ['마술사', '노출이 많이 됩니다.']],
  circus: [['서커스', '방송을 안 켠 애가 너지? 오늘 공연의 광대로 모셔 왔어!'], ['라그', '광대 지원한 적 없는데.'], ['서커스', '지원 안 해도 돼. 잡아 왔으니까!']],
  gamer: [['게이머', '…'], ['라그', '저기, 사람이 왔으면 화면에서 눈 좀 떼지?'], ['게이머', '사람? 너는 내가 하는 게임의 캐릭터잖아.']],
  gambler: [['겜블러', '어서 와. 네 판돈은 받아 뒀어. 석 달 치 알림 전부.'], ['라그', '내 알림을 걸고 뭘 하겠다는 건데?'], ['겜블러', '네 다음 행동을 맞히는 거지. 자, 걸 준비 됐어?']],
  roulette: [['룰렛', '자, 오늘의 이벤트는! 라그 때리기 룰렛, 돌립니다!'], ['라그', '내가 걸리는 칸밖에 없네.'], ['룰렛', '어머, 꽝도 있었는데... 다시 돌릴게요!']],
  ramen: [['라면', '방송 전에 든든히 먹고 가세요! 면은 3분이면 불어요!'], ['라그', '나 지금 3분도 못 기다리거든.'], ['라면', '그럼 국물부터 맞으세요, 뜨거운 걸로!']],
  glitch: [['방송사고', '어, 화면이 왜 이래? 아니 이건 내 탓이 아니에요!'], ['라그', '그 케이블 네가 뽑은 거 아냐?'], ['방송사고', '지지직... 사고는 생방송의 꽃이죠!']],
  subbtn: [['구독버튼', '구독! 좋아요! 알림 설정까지 누르고 가세요!'], ['라그', '그건 부탁이 아니라 협박 같은데.'], ['구독버튼', '알림 종 울립니다! 안 누르면 계속 울려요!']],
  sluice: [['수문지기', '수문 점검 중입니다! 이 구역은 알림 홍수 주의보가 발령됐어요.'], ['라그', '나 방송실 가야 하는데.'], ['수문지기', '그럼 통행료는 망치 한 대!']],
  dawn: [['새벽 편성', '으음… 지금 몇 시예요? 새벽 3시 편성이라 다들 졸려요…'], ['라그', '그럼 자러 가.'], ['새벽 편성', '그건 안 돼요, 방송이 끝나야 자죠… 베개 맞고 주무세요!']],
  tower: [['송출탑 수호', '여기는 마지막 송출 구역입니다. 이 신호를 끊으려면 저를 넘어가셔야 해요!'], ['라그', '신호 끊으러 온 거 아닌데. 방송 켜러 왔는데.'], ['송출탑 수호', '그럼 더더욱 못 지나가요, 전파가 아깝잖아요!']],
  fish: [['월척 낚시꾼', '오늘은 월척 한 마리만 낚고 퇴근하려고 했는데… 어, 방송인이 걸려 있네요?'], ['라그', '난 물고기가 아닌데.'], ['월척 낚시꾼', '괜찮아요, 미끼가 알림이면 다 걸려요!']],
  editor: [['컷 편집자', '이 방송, 통편집 대상입니다. 라그 씨 부분만 싹둑이요.'], ['라그', '주인공을 자르면 방송이 안 되잖아…'], ['컷 편집자', '그럼 시청자 반응 장면만 남기겠습니다!']],
  sound: [['음향 감독', '마이크 테스트, 하나 둘. …방송 중에 접속이 끊긴 사람이 있다던데?'], ['라그', '음소거 걸어 놓은 건 너희였잖아.'], ['음향 감독', '그럼 볼륨, 최대로 올려 드립니다!']],
  parcel: [['택배 추랑이', '부재중 47건! 수령인 본인 맞으시죠?'], ['라그', '그거 전부 네가 보낸 거잖아.'], ['택배 추랑이', '서명하시면 돌려보내 드릴게요. 안 하시면… 던집니다.']],
  bigsword: [['대검파 두목', '대검파 두목이다. 그 둔기 내려놓고 가면 봐준다.'], ['라그', '둔기 아니고 해머.'], ['대검파 두목', '같은 말이잖아!']],
  churang: [['추랑이', '왔네. 석 달 만에.'], ['라그', '미안. 하루가 좀 길었어.'], ['추랑이', '내 답장, 하나도 빠짐없이 받아.']],
  taunt: [['추랑이', '망치는 쓰레기래도 그러네.'], ['라그', '몬헌 와일즈에서도 망치가 제일 좋거든?']],
  win: [['추랑이', '…그래서, 오늘 켜?'], ['라그', '켰어. 지금.'], ['추랑이', '늦었어. 그래도 첫 시청자는 나야.']],
};

// 방송 텐션: 되치기·처치로 차오르고, 맞으면 떨어집니다. 가득 차면 '하이라이트'.
const TENSION = { max: 100, perReflect: 12, perKill: 6, perBoss: 40, hurtDrop: 25, hypeFrames: 300, hypeMul: 1.5 };
// 되치기 연속 10번마다 시청자가 응원해 라그의 생명을 조금 채웁니다.
const FAN = { every: 10, heal: 5 };
// 해머 덕후: 같은 해머로 처치를 쌓으면 '익숙함'이 생깁니다.
const MASTERY = { at: 12, mul: 1.1 };

// 라그는 해머만 씁니다. 해머를 들 때마다 한마디.
const HAMMER_QUOTE = {
  blade: '묵직한 게 제일이지. 한 방에 보내 준다.',
  reed: '튕겨 올라가는 거 봐. 이게 해머의 맛이야.',
  storm: '번쩍! 벼락 해머 나왔다, 채팅 켜 줘.',
  bastion: '막는 건 나한테 맡겨. 이건 방패가 아니라 해머야.',
};
// 처치 때 뜨는 시청자 채팅.
const CHAT = ['ㅋㅋㅋㅋ', '해머 미쳤다', 'ㄷㄷ', '방송 켜졌다!!', '그 망치 어디서 샀음', '추랑이 보고 있어?', '아 손맛'];

// 추랑이들은 망치를 무시합니다. 라그가 해머를 쓸 때 이따금 튀어나오는 놀림.
const TAUNT = [
  '추랑이: 망치는 쓰레기 무기지. 대검 들어, 대검.',
  '추랑이: 몬헌 와일즈 하더니 아직도 망치야?',
  '추랑이: 활이면 적어도 거리는 재잖아.',
  '추랑이: 그거 들고 방송하면 손목 나가.',
  '추랑이: 와일즈 해머? 한정판이라 뭐가 특별한데.',
  '추랑이: 쌍검 쓰면 나도 응원해 줄게.',
];

// 연타 수(HIT). 1.6초 안에 다시 맞히면 이어지고, 맞으면 끊깁니다. 고비마다 시청자가 외치고 긴장도가 오릅니다.
const HITS = { keep: 100, tension: 4, shout: { 10: '탕탕탕탕!', 20: '망치 장인!', 30: '해머가 쓰레기라며?', 50: '와일즈 해머 마스터', 80: '채팅창 폭발' } };

// 방송 채팅창: 게임에서 일어난 일에 시청자와 추랑이들이 반응합니다(화면 연출 전용).
const STREAM_CHAT = {
  viewers: ['망치사랑', '와일즈3회차', '라그팬1호', '퇴근한직장인', '고인물헌터', '해머교신도', '새벽반', '쿵쿵따'],
  churangs: ['추랑이', '대검추랑', '활추랑', '쌍검추랑', '태도추랑'],
  kill: ['ㅋㅋㅋㅋ 날아갔다', '쿵!!', '손맛 미쳤네', '해머 폼 미쳤다', 'ㄷㄷㄷ', '한 방 컷', '이게 해머지'],
  hits: ['콤보 미쳤다', '탕탕탕탕', '이거 손가락 몇 개임?', '클립 따 주세요', '와 안 끊기네'],
  hurt: ['아 아프겠다', '방금 그거 피할 수 있었는데', '괜찮아 괜찮아', '체력 관리 ㅠ'],
  hurtTaunt: ['거봐 대검이었으면 막았지', '해머라서 느린 거임', '활 들었으면 안 맞았음', '그러니까 쌍검 쓰라고'],
  reflect: ['되치기 각 ㄷㄷ', '말풍선 반사 ㅋㅋ', '추랑이 말 돌려받음'],
  skill: ['스킬 이펙트 뭐야', '화면 터졌다', '방금 거 뭐임??'],
  bossdown: ['보스 잡았다!!!', '해머의 승리', '추랑이들 조용해짐 ㅋㅋ', '오늘 방송 레전드'],
  bossTaunt: ['…해머도 쓸 만하네', '이번만 인정해 줌', '다음엔 대검으로 이긴다'],
  hype: ['하이라이트 각!!', '채팅창 폭발', '라그 각성'],
  elite: ['파벌 싸움 시작이다', '엘리트 떴다 ㄷㄷ', '망치 vs 다른 무기 매치업'],
  super: ['필살기 떴다!!!', '화면 다 쓸었네', '이게 해머 필살기다', '클립 확정'],
  donate: ['후원 갑니다!!', '치킨값 쏜다', '라그 힘내라 ㅋㅋ', '후원했으니 이겨라', '도네 읽어주세요~'],
  vote: ['1번!! 1번이다', '2번 가자 2번', '투표 박빙인데ㅋㅋ', '채팅 갈렸다', '이거 다수결이다'],
  mission: ['요청 들어줬다ㅋㅋ', '오 진짜 해주네', '라그 말 잘 듣네 ㅋㅋㅋ', '다음 요청은 뭘로 하지', '시청자 사랑받는 방송'],
  encore: ['앙코르!! 앙코르!!', '안 죽었다ㅋㅋㅋ', '방송 다시 켜졌다', '일어나 일어나!!', '한 번 더 한 번 더'],
  just: ['저스트 회피 ㄷㄷ', '프레임 회피 미쳤다', '방금 그거 봤음?', '회피 성능 무엇', '반응속도 실화냐'],
  justTaunt: ['운 좋았네', '그거 우연이지?', '랜스였으면 그냥 막았음'],
  superTaunt: ['…방금 건 대검보다 셌다', '반칙 아니냐 그거', '망치가 저렇게 세면 안 되지'],
  rage: ['보스 화났다 ㄷㄷ', '2페이즈 간다', '여기서부터 진짜임'],
  elitedown: ['파벌 정리 완료', '역시 해머가 최강', '말로만 강했네 ㅋㅋ'],
};

// 엘리트 추랑이: 다른 무기를 미는 '무기 파벌'. 크고 단단하며 등장할 때 자기 무기 자랑을 합니다.
const ELITE = {
  chance: [0.25, 0.4, 0.55, 0.65], hpMul: 2.2, size: 1.25, tension: 15, viewers: 20,
  factions: [
    { name: '대검파', line: '대검 한 방이면 끝나는데 왜 망치를 휘둘러?' },
    { name: '활파', line: '멀리서 쏘면 맞을 일도 없지~' },
    { name: '쌍검파', line: '손이 빨라야 진짜 헌터지.' },
    { name: '태도파', line: '간파 베기 한 번 보여 줄까?' },
    { name: '랜스파', line: '막고 찌르고, 그게 정석이야.' },
    { name: '건랜스파', line: '용격포 앞에서도 망치 타령 해 봐.' },
  ],
};

// 보스가 체력 절반 아래로 떨어지는 순간의 한마디(이후 빨라짐).
const BOSS_RAGE = {
  critic: '장문 악플 간다!!',
  report: '영구 정지 심의!!',
  sponsor: '후원 취소할 거야!!',
  bigsword: '대검 진심 모드!',
  parcel: '전부 당일 배송!',
  sound: '볼륨 최대!',
  hose: '수압 최대!',
  editor: '통편집 들어간다!',
  rider: '총알배송!',
  ringlight: '조명 최대!',
  coin: '후원 폭탄 투하!',
  pop: '팝콘 폭죽!',
  sub: '자막 폭주!',
  sun: '기상 알람!',
  aud: '앵콜! 앵콜!',
  thumb: '충격! 느낌표 폭탄!',
  slate: '레디, 액션!',
  caption: '(자막) 폭발!',
  fanart: '낙서 폭발!',
  roulette: '룰렛 돌려!',
  ramen: '국물 폭발!',
  glitch: '화면 지지직!',
  subbtn: '알림 설정까지 누르세요!',
  sluice: '수문 개방!',
  dawn: '졸음 폭발!',
  tower: '전파 최대 출력!',
  fish: '월척이다!',
  warden: '방패장: 망치 따위에 금이 가다니… 이제 봐주지 않는다!',
  captain: '경비 대장: 내 망치가 진짜 망치다. 보여 주지!',
  churang: '추랑이: 망치는 쓰레기라니까! 왜 안 쓰러져!',
};

// 하이라이트 필살기: 하이라이트 중에 스킬을 쓰면 하이라이트를 다 쓰고 화면 안의 적 모두를 친다.
const SUPER = { dmg: 45, range: 340, invuln: 60 };

// 고인물 모드: 시작 화면에서 켜는 어려운 방송. 적 체력·공격력과 엘리트 확률이 오릅니다.
const HARD = { hpMul: 1.4, dmgMul: 1.4, eliteAdd: 0.15 };

// 저스트 회피: 대시 시작 직후(window 프레임 안) 공격을 흘리면 다음 일격 강화.
const JUST = { window: 6, buff: 100, mul: 1.8, tension: 10, viewers: 6 };

// 큰손 후원 추랑이(보스): 공격이 전부 후원 알림. 돈을 주면서 나쁜 말을 던집니다.
const SPONSOR = {
  amounts: [1000, 3000, 5000, 10000],
  insults: ['방송 좀 켜라', '망치나 내려놔', '왜 이제 와', '은퇴각이다', '이게 방송이냐', '잠수 탄 값', '또 지각이네', '손 느리네', '고인물 아님?'],
  asks: ['후원했는데 읽어 주지도 않냐', '47건 읽었냐고', '내 후원이 우습냐', '이 정도는 받아야지', '방송은 내가 살린다'],
};

// 후원 추랑이: 화면에 후원 알림을 띄우고, 반반 확률로 버프(보상) 또는 벌칙을 줍니다. 쓰러뜨리면 받지 않습니다.
const DONOR = {
  names: ['별빛후원러', '야식요정', '익명의 팬', '고인물 형님', '새벽감성', '치킨값 쏜다', '망치덕후'],
  amounts: [1000, 3000, 5000, 10000],
  good: [
    { id: 'power', field: 'bPower', frames: 480, label: '공격력 +40% (8초)', msg: '라그 힘내라 ㅋㅋ 이겨라!!' },
    { id: 'haste', field: 'bHaste', frames: 480, label: '이동 속도 +30% (8초)', msg: '빨리 좀 뛰어다녀 봐~' },
    { id: 'heal', heal: 22, label: '생명 +22', msg: '밥은 먹고 하는 거지?' },
    { id: 'shield', invuln: 240, label: '잠시 무적 (4초)', msg: '오늘만 지켜 줄게!' },
  ],
  bad: [
    { id: 'fragile', field: 'dFragile', frames: 420, label: '받는 피해 +50% (7초)', msg: '후원했으니 벌칙 수행~ ㅋㅋ' },
    { id: 'flip', field: 'dFlip', frames: 300, label: '좌우 조작 반전 (5초)', msg: '키보드 거꾸로 쓰기 ㄱㄱ' },
    { id: 'slow', field: 'dSlow', frames: 420, label: '이동 속도 -30% (7초)', msg: '렉 걸린 척 해 봐 ㅋㅋ' },
    { id: 'weak', field: 'dWeak', frames: 480, label: '공격력 -30% (8초)', msg: '한 손으로만 치기~' },
  ],
};

const CURSES = [
  ['가시 보험','상처 파괴 시 회복 없음','파괴 피해 25% 증가'],
  ['묶음 배송','1단 모아치기 무효','2단 이상 피해 35% 증가'],
  ['동전 앞면','기술마다 첫 정면 약타 차단','첫 뒤쪽 약타 피해 두 배'],
  ['급발진','대시 끝에 쭉 미끄러짐','그때 맞히면 대시 충전'],
  ['무사고 특약','맞고 첫 약타는 빈손','무사 통과 뒤 한 타 50% 증가'],
  ['방패 반납','교체 무적 없음','교체 타격 피해 두 배']
];
const ENCORE = [
  ['낙뢰 임대','체력 4 이상에서 교체 시 3 소모','소모한 자리에 양방향 반사파'],
  ['벼랑 끝','피격 후 무적 시간 절반','저스트 회피 후 첫 적중으로 체력 8 회복'],
  ['피의 공명','모으는 동안 이동 속도 절반','모아치기 적중 시 흡혈과 대시 충전']
];
const SYNERGIES = [
  [0,4,'벽 반송 지점에서 반사파'],
  [1,5,'저장한 답장이 주변 적까지 견인'],
  [2,7,'회피 후 교체하면 양쪽에서 직전 공격 재생'],
  [3,6,'동반 이륙 시 연결된 적도 함께 이륙']
];
const DATA = { MAIL, ENCORE, SYNERGIES, CURSES, EVOLUTIONS, WALL_ROOMS, HEIRS, SPONSOR, DONOR, JUST, HARD,SUPER, BOSS_RAGE, ELITE, PAD, STREAM_CHAT, HAMMERS, RELICS, FOES, BOSSES, CHAPTERS, ROOMS_PER_CHAPTER, MISSIONS, CONCEPTS, foeTierRange, GROUND, LAYOUTS, BOSS_LAYOUT, MESSAGES, TALK, TENSION, FAN, MASTERY, HAMMER_QUOTE, CHAT, TAUNT, HITS };
if (typeof module !== 'undefined') module.exports = DATA;
else root.DATA = DATA;
})(this);
