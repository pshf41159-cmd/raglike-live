/* 방송 이야기의 숫자와 글. 장르, 코너, 알림 종류, 해금, 다시보기 문구는 모두 여기서만 바꾼다.
   시간은 틱(60틱=1초), 거리는 게임 픽셀(640x360). */
(function (root) {
'use strict';
const D = typeof module !== 'undefined' ? require('../data.js') : root.DATA;

// ---------- 장르 여섯 ----------
const GENRES = {
  talk:  { name: '소통',   color: '#a4dacb', verb: '답장',
    sets: ['막타마다 답장을 한 통 쏜다', '답장이 맞고 다른 추랑이에게 한 번 더 튄다', '휘두를 때마다 답장을 쏜다'] },
  eat:   { name: '먹방',   color: '#f0a35e', verb: '음식',
    sets: ['세 마리마다 음식이 떨어진다', '먹으면 10초 배부름. 피해 1.3배, 막타마다 배치기', '맞기 전까지 배부름이 안 꺼지고 그 한 대는 절반'] },
  sport: { name: '스포츠', color: '#7fb4e8', verb: '날리기',
    sets: ['날아간 추랑이의 충돌 피해가 두 배', '막타마다 볼링공이 굴러간다', '셋 이상 넘어뜨리면 스트라이크. 다 같이 넘어진다'] },
  song:  { name: '노래',   color: '#f2a0bd', verb: '연타',
    sets: ['네 번째 타격마다 양쪽으로 음파가 나간다', '음파가 두 배 멀리 가고 추랑이를 띄운다', '열 번 맞힐 때마다 떼창. 화면 전체가 맞는다'] },
  fear:  { name: '공포',   color: '#a99be0', verb: '저스트 회피',
    sets: ['저스트 회피하면 그림자 망치가 내려친다', '그림자가 세 번 내려치고, 저스트 회피가 쉬워진다', '쓰러뜨린 자리에서도 그림자가 내려친다'] },
  asmr:  { name: 'ASMR',   color: '#eadfc6', verb: '모아치기',
    sets: ['1.5배 빨리 모인다', '끝까지 모은 한 방은 1.5배. 닿는 순간 조용해진다', '모으는 동안 맞는 한 대는 없던 일이 된다'] },
};
const ORDER = Object.keys(GENRES);
const STEPS = [2, 4, 6];      // 묶음 효과가 켜지는 코너 수
const GOLD_WORTH = 2;         // 대표 코너 하나는 코너 둘로 친다

// ---------- 코너. 순서가 그림 시트(assets/show/icon/<장르>.png)의 칸 번호다 ----------
const CORNERS = {
  talk: {
    split:      ['단체 답장', '답장이 세 갈래로 갈라진다'],
    bigback:    ['장문 해명', '답장이 터져 옆에 있던 애들까지 날린다'],
    amp:        ['응원봉 확성기', '되친 답장 밑으로 충격파가 달린다. 텐션도 빨리 찬다'],
    banner:     ['응원 현수막', '알림을 되치면 생명 2. 답장만 보내도 조금씩 찬다'],
    dashcut:    ['읽씹 대시', '대시로 지나간 알림을 그대로 돌려보낸다'],
    armband:    ['관리자 완장', '답장에 맞으면 1초 동안 채팅 금지. 방패도 열어 버린다'],
    lightstick: ['야광봉 세트', '답장 곁의 알림이 느려지고 시청자가 8명 온다'],
    read:       ['읽음 표시', '답장에 맞은 추랑이는 5초 동안 30% 더 아프다'],
    all:        ['전체 답장', '답장 열 통마다 화면의 모두에게 한 통씩 더 간다'],
  },
  eat: {
    leech:   ['하트 사탕', '쓰러뜨릴 때마다 생명 3 회복'],
    snack:   ['간식 보급', '쓰러뜨리면 생명 3 회복. 공중이면 점프도 다시 찬다'],
    thermos: ['보온 텀블러', '알림을 열 때 생명 6 회복. 첫 모아치기가 양쪽으로 퍼진다'],
    popbox:  ['팝콘 한 통', '보스전에 음식이 더 자주 떨어진다. 이기면 생명 25 회복'],
    boom:    ['흔든 콜라', '쓰러진 추랑이가 터져 옆에까지 튄다'],
    kettle:  ['휘파람 주전자', '텐션 40을 안고 보스를 만난다'],
    seconds: ['곱빼기', '먹을 때마다 최대 생명 +2. 방송이 끝날 때까지 간다'],
    spicy:   ['매운 소스', '먹고 나서 8초 동안 막타가 불을 뿜는다'],
    fridge:  ['야식 냉장고', '알림을 열 때마다 음식 하나를 들고 시작한다'],
  },
  sport: {
    triple:    ['의자 스프링', '공중에서 한 번 더 뛴다'],
    pogo:      ['점프대 의자', '밟아 튀기 피해 두 배. 밟은 자리 주변도 같이 맞는다'],
    rush:      ['하이라이트 편집', '대시가 두 배 빨리 돌아오고 돌진 일격이 한 번 더 들어간다'],
    firstblow: ['첫 타 이벤트', '알림마다 첫 한 방이 훨씬 멀리 닿는다'],
    spotlight: ['경기장 조명', '보스전에서 망치가 더 멀리 닿는다'],
    dashcoin:  ['대시 코인', '대시한 자리의 알림을 튕겨 내고 시청자가 4명 온다'],
    ground:    ['바닥 쿵', '바닥에 꽂힌 추랑이가 주변을 같이 넘어뜨린다'],
    swap:      ['장비 가방', '망치를 바꿀 때마다 양쪽으로 지진파가 나간다'],
    bowl:      ['볼링 신발', '날아간 추랑이가 부딪혀도 안 멈추고 계속 굴러간다'],
  },
  song: {
    mic:      ['방송 시작 멘트', '알림마다 첫 휘두르기에 지진파. 텐션도 18 찬다'],
    finisher: ['마무리 멘트', '연속기 막타가 앞으로 충격파를 보낸다'],
    fanclub:  ['팬클럽 응원봉', '10연타마다 생명 4 회복. 주변 알림도 튕겨 낸다'],
    combo:    ['클립 각', '20연타부터 막타가 한 번 더 재생된다'],
    lastsong: ['앵콜 직전 곡', '생명이 30% 아래면 막타가 양쪽으로 퍼진다'],
    cheerbox: ['응원 상자', '알림마다 첫 공격을 잔상이 따라 한다'],
    finale:   ['대형 이벤트 예고', '텐션 60을 안고 보스를 만난다'],
    haste:    ['대본 암기', '스킬이 빨리 돌아오고, 쓰는 순간 알림을 튕겨 낸다'],
    loud:     ['황동 확성기', '8연타마다 음파. 음파가 날아오던 알림도 돌려보낸다'],
  },
  fear: {
    mirror:    ['깨진 거울', '저스트 회피한 자리에서 잔상이 터진다'],
    ringtone:  ['검은 전화기', '저스트 회피하면 텐션 12. 가까운 알림은 튕겨 낸다'],
    heartbeat: ['심장 박동 알림', '저스트 회피하면 생명 5 회복'],
    thorn:     ['가시 후드', '맞는 순간 주변도 같이 아프다'],
    encore:    ['앙코르 요청', '쓰러져도 한 번은 생명 40%로 일어난다'],
    nightowl:  ['올빼미 알림', '생명이 절반 아래면 휘두를 때 뒤쪽 알림도 튕겨 낸다'],
    doll:      ['저주 인형', '저스트 회피하면 그림자 망치 하나 더. 맞으면 1.5초 굳는다'],
    ghost:     ['유령 시청자', '대시로 뚫고 지나간 추랑이에게 그림자 망치가 떨어진다'],
    dark:      ['불 끈 방송', '저스트 회피하면 3초 동안 추랑이들이 라그를 못 찾는다'],
  },
  asmr: {
    power:      ['금 간 숫돌', '맞은 자리에서 파편이 튀어 뒤까지 맞힌다'],
    shield:     ['비공개 방', '알림마다 첫 한 대는 없던 일이 된다'],
    cushion:    ['방석 쿠션', '맞으면 방석이 튀어 주변 알림을 튕겨 낸다'],
    cleanbadge: ['무결점 배지', '한 대도 안 맞고 끝내면 생명 8, 시청자 60명'],
    thick:      ['두꺼운 후드', '최대 생명 +20. 알림마다 첫 넉백을 양쪽으로 돌려준다'],
    slow:       ['알림 절전', '라그 근처로 온 알림이 느려진다'],
    whisper:    ['속삭임 마이크', '끝까지 모은 한 방이 닿으면 모두 1.2초 숨을 죽인다'],
    tingle:     ['귀이개', '모으는 동안 주변 추랑이가 슬슬 끌려온다'],
    sock:       ['수면 양말', '모으는 동안 생명이 조금씩 찬다. 알림마다 10까지'],
  },
};
for (const genre of ORDER) Object.entries(CORNERS[genre]).forEach(([id, [name, desc]], cell) => { D.RELICS[id] = { name, desc, genre, cell }; });
// 대표 코너(예전 진화 8종)의 장르
const GOLD = ['sport', 'talk', 'fear', 'sport', 'song', 'asmr', 'sport', 'fear'];

// ---------- 장르 효과의 숫자 ----------
const FX = {
  reply: { dmg: 16, speed: 8.6, life: 70, bounce: 280, mark: 300, markMul: 1.3, all: 10, allMax: 8 },
  food: { every: 9, everySet: 3, heal: 6, life: 600, boss: 840, bossMore: 480, grow: 2, growMax: 40, full: 600, fullMul: 1.3, half: .5, spicy: 480 },
  belly: { r: 92, dmg: 15, kb: 6 },
  flame: { w: 156, h: 62, dmg: 9, at: [3, 9, 15] },
  sport: { bump: 2, keep: .75, keepSet: .95, bowl: .92, strike: 3, strikeDmg: 30, strikeStun: 84, viewers: 20 },
  ball: { speed: 7.4, dmg: 17, r: 13, life: 300, max: 2, back: 8.4 },
  sing: { every: 4, loud: 8, speed: 6.6, life: 26, lifeSet: 50, dmg: 12, dmgSet: 15, w: 46, h: 58, hSet: 84, lift: -6.6 },
  choir: { every: 10, dmg: 20, stun: 40, wait: 5 },
  shadow: { hit: 8, gap: 12, dmg: 32, r: 46, stun: 30, doll: 90, reach: 340, ghost: 90, extra: 5, max: 5 },
  dark: 180,
  asmr: { mul: 1.5, guard: 240, hush: 72, pull: .95, pullR: 190, sock: 36, sockMax: 10, slow: 520 },
  last: 300,      // 마지막 한 마리를 쓰러뜨린 순간 느려지는 시간(밀리초)
  slowRate: .34,
  hurtViewers: .88,   // 맞을 때 남는 시청자 비율
};

// ---------- 오늘의 방송 제목 ----------
const TITLES = {
  none: ['[방송] 일단 켰습니다', '[방송] 마이크 테스트 하나 둘'],
  talk: ['[소통] 석 달 치 답장하는 방송', '[소통] 읽씹 47건 해명합니다'],
  eat: ['[먹방] 알림 다 먹을 때까지', '[먹방] 배부르면 끄겠습니다'],
  sport: ['[스포츠] 오늘 비거리 좋습니다', '[스포츠] 추랑이는 공이 아닙니다'],
  song: ['[노래] 박자 놓치면 맞는 방송', '[노래] 신청곡은 망치로 받아요'],
  fear: ['[공포] 지금 뒤에 있는 거 누구예요', '[공포] 저 혼자 하는 방송입니다'],
  asmr: ['[ASMR] 망치로 귀 파 드려요', '[ASMR] 아주 조용히 때립니다'],
  'talk+eat': ['[소통 먹방] 먹으면서 답장하면 예의 없나요'],
  'talk+sport': ['[소통 체육] 답장은 전부 직구로 갑니다'],
  'talk+song': ['[소통 노래] 악플에 멜로디 붙여 드려요'],
  'talk+fear': ['[소통 괴담] 읽씹한 번호로 전화가 왔다'],
  'talk+asmr': ['[소통 ASMR] 조곤조곤 차단하는 소리'],
  'eat+sport': ['[먹방 체육] 먹은 만큼 날려 보냅니다'],
  'eat+song': ['[먹방 노래] 삼키고 부르겠습니다'],
  'eat+fear': ['[먹방 괴담] 분명히 안 시킨 음식인데'],
  'eat+asmr': ['[먹방 ASMR] 바삭 소리는 과자입니다'],
  'sport+song': ['[체육 노래] 응원가 부르면서 홈런 치기'],
  'sport+fear': ['[체육 괴담] 공이 저절로 돌아오는 구장'],
  'sport+asmr': ['[체육 ASMR] 고요한 홈런'],
  'song+fear': ['[노래 괴담] 아무도 안 불렀는데 화음이 들림'],
  'song+asmr': ['[자장가] 끝까지 모으면 잠들어요'],
  'fear+asmr': ['[심야] 불 끄고 이어폰 끼고 들으세요'],
};

// ---------- 알림 종류 ----------
// icon은 kind.png의 칸, face는 avatar.png의 칸
const KINDS = {
  msg:     { name: '메시지',        icon: 0, hint: '두 무리가 온다. 다 치우면 된다' },
  group:   { name: '단톡방',        icon: 1, face: 1, count: [9, 11], goal: '몰려온 단톡방을 한꺼번에 날리기', hint: '약한 애들이 떼로 온다. 한 마리를 날려 나머지를 쓰러뜨린다',
    from: ['추랑이 모임방 (128)', '방송 언제 켬 단톡', '라그 빼고 다 있는 방'], line: ['얘 지금 보고 있음', '라그님이 나갔어요?', '사진 99장을 보냈습니다', '투표가 올라왔습니다'] },
  call:    { name: '부재중 전화',   icon: 2, face: 2, range: [3, 13], goal: '울리는 전화기를 끊기기 전에 치기', hint: '전화 다섯 통이 차례로 울린다. 놓치면 부재중이 하나 는다',
    from: ['모르는 번호', '추랑이 (집)', '02-0047-0047', '아까 그 번호'], line: ['받을 때까지 검', '부재중 전화 5통', '끊지 말고 좀 받아'] },
  parcel:  { name: '택배',          icon: 3, face: 13, count: [10, 12], goal: '상자를 쳐서 오른쪽 문까지 보내기', hint: '추랑이들이 상자를 도로 민다. 45초 안에 넣으면 당일 배송',
    from: ['택배 추랑이', '배송 추적', '옆집 추랑이'], line: ['문 앞이 어디죠', '무거워서 두고 갑니다', '부재중이라 들고 있음'] },
  spam:    { name: '스팸',          icon: 4, face: 12, range: [4, 11], goal: '날아오는 스팸을 망치로 되받아치기', hint: '빨강은 빠르고, 보라는 느리다 빨라지고, 초록은 튄다',
    from: ['[Web발신]', '고객님', '김민추 대리'], line: ['당첨되셨습니다 (세 번째)', '망치 저금리 대출', '(광고) 무료 뿔 상담'] },
  gold:    { name: '송금',          icon: 5, face: 11, range: [5, 12], goal: '도망가는 송금을 쫓아가서 치기', hint: '때릴 때마다 시청자가 온다. 숨이 차면 잠깐 멈춘다',
    from: ['송금 알림', '잘못 보낸 사람'], line: ['47,000원 잘못 보냄', '돌려주세요 저 뛰는 중', '입금자명: 미안해'] },
  ad:      { name: '광고',          icon: 6, face: 14, count: [2, 2], gift: 'shop', hint: '싸움 없음. 시청자를 내고 코너를 산다',
    from: ['광고 추랑이'], line: ['이 광고는 건너뛸 수 없음', '5초만 보고 가세요', '지금 사면 하나 가격에 하나'] },
  rest:    { name: '충전',          icon: 7, face: 6, hint: '싸움 없음. 생명 45 회복' },
  ghosted: { name: '읽씹 당한 추랑이', icon: 8, face: 15, count: [11, 13], gift: 'gold', goal: '석 달 동안 기다린 추랑이', hint: '날아오는 말을 되받아치면 좋아서 멈춘다',
    from: ['읽씹 당한 추랑이'], line: ['읽고 왜 답 안 해', '석 달째 입력 중…', '자?'] },
  revenge: { name: '복수',          icon: 9, count: [11, 13], gift: 'gold', goal: '지난 방송을 끝낸 추랑이', hint: '지난 방송에서 나를 이긴 애. 왕관까지 썼다',
    from: ['어제 이긴 애'], line: ['또 오셨네요', '어제 이긴 사람입니다', '사인해 드릴까요'] },
};
// 보통 메시지를 보낸 추랑이의 얼굴 칸
const FACES = { guard: 0, shieldy: 1, runner: 2, bow: 3, noter: 4, carrier: 5, soaper: 6, chuter: 7, roper: 8, lighter: 9, winder: 10 };

// ---------- 새 알림의 숫자 ----------
const CALLED = { runner: '돌진 추랑이', bow: '활 추랑이', mini: '단톡방 추랑이', gold: '황금 추랑이', thief: '송금 추랑이' };   // 카드에는 짧게, 댓글과 제목에는 이렇게 부른다
const CROWD = [0, 1, 1, 3, 3, 3];   // 장마다 보통 메시지의 무리에 더 오는 수
const JOB = {
  group: { waves: [6, 7, 8, 9, 9, 10, 10, 11], base: 5, gap: 230, attackers: 3 },   // 1장은 base번, 장마다 한 번씩 더 몰려온다
  call: { calls: 5, ring: [430, 330], gap: 46, first: 50, foes: 2, alive: 5, box: [46, 60], stun: 70 },
  parcel: { start: 130, door: 628, box: [62, 62], push: 2.7, level: 1.5, drag: .94, shove: .5, shovers: 3, wave: 250, alive: 5, same: 2700, bonus: 3, crush: 34,
    heavy: .97, tired: .45, left: 108,   // 장마다 상자가 무거워지는 정도, 당일 배송을 놓친 뒤 미는 힘
    walk: 200, feet: .9 },   // 이만큼 안 맞으면 상자가 제 발로 걸어서 돌아간다
  spam: { pitches: 10, ko: 7, dmg: 7, wind: 40, rest: 30, home: [592, 76], near: 120, rally: .4, rallyMax: 3, speed: [4.3, .2], early: 15 },   // early: 망치가 닿기 몇 틱 전부터 받아치는가
  gold: { hp: 11, time: 1140, speed: 2.9, pant: [250, 46], viewers: 12, coins: 3 },
  ghosted: { hp: 1050, flinch: 240, rest: 40, slam: 46, stuck: 74, charge: 40, dash: 7.6, miss: 48, text: 28, gap: 30, shots: 3, speed: 3.5, daze: 110, dazeGap: 260, dazeMul: 1.8, dmg: { slam: 14, wave: 10, dash: 14, text: 8 },
    says: ['자?', '자니?', '읽었네?', '바빠?', '아니 그냥', '뭐 해?', '이모티콘 샀어', '응 그래', '나도 바빠'] },
  revenge: { hp: 680, flinch: 170, scale: 1.42, viewers: 80 },
};
const NEW_FOES = {
  mini:    { tier: 9, hp: 22,  speed: 1.75, tell: 24, rest: 46, dmg: 6,  w: 22, h: 28, brain: 'mini' },
  pusher:  { tier: 9, hp: 30,  speed: 1.9,  tell: 20, rest: 30, dmg: 0,  w: 30, h: 40, brain: 'pusher' },
  pitcher: { tier: 9, hp: 7,   speed: 2.4,  tell: 40, rest: 30, dmg: 7,  w: 28, h: 40, brain: 'pitcher' },
  thief:   { tier: 9, hp: 11,  speed: 2.9,  tell: 20, rest: 20, dmg: 0,  w: 26, h: 32, brain: 'thief' },
  ghosted: { tier: 9, hp: 1050, speed: 1.1,  tell: 46, rest: 40, dmg: 14, w: 46, h: 62, brain: 'ghosted' },
};
Object.assign(D.FOES, NEW_FOES);
Object.assign(D.MAIL.names, { mini: '단톡방', pusher: '택배 추랑이', pitcher: '스팸 투수', thief: '송금', ghosted: '읽씹 당한 추랑이' });

// ---------- 상점 ----------
const SHOP = { corner: 110, gold: 260, maxhp: 90, heal: 60, hammer: 90, reroll: 40, chapter: 1.18 };

// ---------- 방송실 물건. 구독자가 차면 차례로 열린다 ----------
const UNLOCKS = [
  { id: 'mug',      need: 60,  name: '추랑이 머그컵',   desc: '코너 하나를 고르고 방송을 시작한다' },
  { id: 'battery',  need: 260,  name: '보조 배터리',     desc: '배터리가 네 칸이 된다' },
  { id: 'sauce',    need: 450,  name: '해골 소스',       desc: '매운맛 방송을 켤 수 있다. 구독자 1.5배' },
  { id: 'rack',     need: 700,  name: '망치 걸이',       desc: '망치 여덟 개 전부에서 고른다' },
  { id: 'drawer',   need: 1000, name: '간식 서랍',       desc: '알림 하나를 끝낼 때 생명 10 회복' },
  { id: 'silver',   need: 1400, name: '실버 버튼',       desc: '보상을 한 번씩 다시 뽑을 수 있다' },
  { id: 'adboard',  need: 1900, name: '광고판',          desc: '상점 물건이 20% 싸진다' },
  { id: 'foam',     need: 2500, name: '방음벽',          desc: '최대 생명 +15로 시작한다' },
  { id: 'doll',     need: 3200, name: '추랑이 인형',     desc: '방송마다 한 번, 쓰러질 때 대신 맞는다' },
  { id: 'monitor2', need: 4000, name: '두 번째 모니터',  desc: '망치 두 개를 들고 시작한다' },
  { id: 'chair',    need: 5000, name: '왕좌 의자',       desc: '보스를 만날 때 생명 30 회복' },
  { id: 'gold',     need: 7000, name: '골드 버튼',       desc: '첫 코너가 대표 코너로 바뀐다' },
];
const SUBS = { base: 40, mail: 1.3, kill: .4, boss: 85, clean: 6, strike: 3, hard: 1.5, win: 500, first: 300, again: 70 };
const BATTERY = 3;

// ---------- 다시보기 ----------
// {who} 나를 이긴 추랑이, {min} 방송 시간, {n} 지운 알림, {left} 남은 알림
const VOD = {
  dead: ['{who}한테 지고 방송 끕니다', '방송 {min}분 만에 {who} 만난 썰', '알림 {n}건 지우다 {who}한테 걸림', '{who} 원래 이렇게 셌나요', '오늘은 {who} 때문에 여기까지'],
  boss: ['{who} 이거 깨라고 만든 거 맞나요', '{who} 앞에서 방송 터진 날', '석 달 쉬고 {who} 만나면 생기는 일', '{who}: 1승 / 라그: 연습 중'],
  end: ['오늘은 여기까지 할게요 (진짜)', '알림 {n}건 지웠으면 많이 했다', '목 아파서 끕니다 망치도 아픔'],
  win: ['석 달 만에 방송 켰습니다 (진짜임)', '알림 전부 답장함. 이제 켭니다', '읽씹 해명 영상 (망치 주의)'],
  thumb: { dead: ['{who}한테\n졌습니다', '이게\n진다고?', '{min}분 만에\n끝남', '아니\n잠깐만요'], boss: ['{who}\n실화냐', '깨는 법\n구합니다', '한 번만\n더 하자'], end: ['오늘은\n여기까지', '알림 {n}건\n지움'], win: ['진짜로\n켰습니다', '알림\n0건'] },
  // 이긴 추랑이가 단 고정 댓글
  pin: {
    guard: '방패는 막으라고 준 건데 이겼네요', shieldy: '뒤에서 밀길래 앞으로 갔을 뿐', runner: '브레이크 없는 게 도움이 됐음', bow: '숙일 줄 알았어요', noter: '열네 번째 대시까지 적어 뒀습니다',
    carrier: '택배 왔습니다 (명중)', soaper: '미끄러졌는데 그게 하필', chuter: '착지할 데 사람이 있었음', roper: '당겼더니 진짜 왔음', lighter: '움직이시면 흔들려요', winder: '1초 뒤에 맞는다고 했잖아요',
    mini: '저희 128명이 한 거 맞아요', pusher: '저는 상자만 밀었는데요', pitcher: '삼진이요', ghosted: '이제 답장 안 해도 돼', gold: '저는 도망만 갔어요',
    wilds: '다시보기 다 봤다고 했지', bathman: '다음 손님', pilot: '하늘에서 봬요', skipper: '끌어올리려던 건데', cameraman: '눈 감으셨어요', clocker: '내일 다시 오세요', none: '저 아무것도 안 했는데요',
  },
  // [조건 이름, 기준, 댓글]
  notes: [
    ['strikes', 3, '볼링장인 줄 알고 들어왔어요'], ['strikes', 8, '스트라이크 {v}번. 직업을 바꾸시죠'], ['foods', 8, '알림은 안 보고 먹기만 함'], ['foods', 20, '음식 {v}개 드셨습니다 계산은요'],
    ['replies', 25, '석 달 만에 답장을 {v}통 하네'], ['justs', 6, '피하는 거 하나는 인정'], ['missed', 2, '전화는 끝까지 안 받네'], ['spam', 6, '저 스팸 제가 보낸 건데요'],
    ['hits', 40, '{v}연타면 손목 보험 되나요'], ['hurts', 18, '맞는 방송인가요'], ['shadows', 12, '뒤에 망치 든 사람 있는데 말 안 해 줌'], ['quiets', 5, '이어폰으로 듣다가 심장 떨어짐'],
    ['choirs', 4, '떼창에서 음 이탈 저였어요'], ['bosses', 2, '보스 둘 잡는 동안 밥 다 식음'], ['bosses', 4, '보스 {v}마리째. 저녁 먹고 와도 하고 있음'], ['parcels', 1, '제 택배를 망치로 치신 분'], ['ghosts', 1, '읽씹 당한 애 웃는 거 처음 봄'],
    ['revenge', 1, '복수하는 데 하루 걸린 사람'], ['spent', 200, '광고에 시청자 {v}명 태움'], ['clean', 3, '한 대도 안 맞은 방이 {v}개. 편집인가'],
  ],
  plain: ['1빠', '영상 잘 봤습니다 (안 봄)', '소리 끄고 봤는데 시끄러움', '추랑이 출연료 주나요', '알고리즘이 나를 여기로', '배속으로 봐도 망치가 느림', '이거 보고 알림 껐습니다', '다음 방송은 석 달 뒤인가요', '화면 왼쪽에 엄마 지나감'],
  names: ['망치사랑해', '추랑이본진', '새벽세시', '구독취소함', '라면물올림', '3달기다림', '지나가던뿔', '밤샘확정', '답장주세요', '전남친아님', '방송언제켬', '손목보호대'],
};

// ---------- 알림함 옆 채팅과 상점 주인의 말 ----------
// 채팅은 한 줄에 열네 글자쯤까지 보인다. 알림 종류마다 하나씩, any에서 하나 더 나온다.
const CHATTER = {
  msg: ['답장 하나에 한 대씩', '이제 읽음 표시 뜸', '석 달 전 거네 이거', '답을 망치로 하는 사람'],
  group: ['128명이면 출석 불러야 됨', '나가기 누르면 되는데', '저 방 저도 있어요', '한 명만 날려 봐요'],
  call: ['우리 엄마도 저렇게 검', '전화는 좀 무섭다', '벨소리 아직도 저거임?', '문자로 하면 안 되나'],
  parcel: ['저 택배 제 거 아니죠', '취급 주의라고 써 있음', '반품은 되나요', '문 앞에 두고 가세요'],
  spam: ['저 스팸 저한테도 왔어요', '당첨은 왜 안 눌러요', '차단보다 망치가 빠름', '김민추 대리 아직 다님?'],
  gold: ['47,000원이면 치킨 두 마리', '돌려줄 거죠? 그렇죠?', '일단 쫓아가고 생각함', '입금자명 봤어요?'],
  ad: ['광고 보면 라면 나옴?', '건너뛰기 어디 있어요', '광고도 콘텐츠임'],
  rest: ['쉬어라 좀', '밥은 먹고 하세요', '물 마시세요 물'],
  ghosted: ['아 이건 좀 미안하다', '석 달은 심했다', '답장 좀 해 주지', '쟤 운다'],
  revenge: ['어제 그 애다', '왕관은 어디서 났대', '이번엔 이기겠죠', '또 지면 구독 취소'],
  any: ['오늘 몇 시까지 해요?', '소리 켰더니 시끄럽다', '라그님 밥 먹었어요?', '저 알림 제가 보냄', '망치 어디서 팔아요', '이거 다시보기 남죠?', '화장실 다녀왔는데 왜', '나만 배고픈가', '내일 시험인데 봄', '방송 켠 거 실화?'],
};
const MERCHANT = ['하나 사면 하나 가격', '이 광고는 못 넘겨요', '오늘만 이 가격 (매일)', '교환 환불 답장 안 됨', '라면은 진짜 맛있음', '할인은 말로만 합니다', '5초 뒤에도 안 닫힘'];
const WILDS_HINT = '↓ 숙이기. 공중에서 ↓+Z 강타.\n별 다섯 개를 모으면 부적이 떨어진다';

// ---------- 새 소리 ----------
const SOUND = {
  ui_move: .5, ui_pick: .8, ui_back: .7, ui_deny: .7, ui_buy: .85, ui_sting: .7,
  stamp: 1, count: .5, sub: .7, unlock: .9, battery_down: .9, battery_up: .8, over: .9,
  ring: .75, ring_pick: .9, ring_drop: .8, parcel_hit: .95, parcel_slide: .55, parcel_door: .9, spam_throw: .7, spam_hit: 1, spam_miss: .8, mini_pop: .7,
  reply: .6, food_drop: .6, food_eat: .8, belly: .85, ball: .55, strike: 1, wave: .7, choir: .95, shadow: .9, quiet: .95, slow: .8,
};
if (typeof SFX_MANIFEST !== 'undefined') for (const [name, volume] of Object.entries(SOUND))
  SFX_MANIFEST['show_' + name] = { file: ASSET_BASE_URL + 'show/sfx/' + name + '.wav', volume, pitch: name === 'count' || name === 'ui_move' ? .02 : .03, cooldownMs: name === 'count' ? 20 : 60 };

// 1장도 2~6장처럼 그린 배경과 발판을 쓴다.
D.CHAPTERS[0].art = 'gate';
D.CONCEPTS.length = 1;   // 무작위 컨셉 대신 장르가 방송 제목을 만든다

D.SHOW = { GENRES, ORDER, STEPS, GOLD_WORTH, CORNERS, GOLD, FX, TITLES, KINDS, FACES, CALLED, CROWD, JOB, SHOP, UNLOCKS, SUBS, BATTERY, VOD, CHATTER, MERCHANT, WILDS_HINT };
})(typeof window !== 'undefined' ? window : globalThis);
