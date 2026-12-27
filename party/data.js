/* 방청객 난입: 시청자가 추랑이로 들어오는 온라인 방송.
   화면에 나오는 말은 아스트라의 안(제작기록/참여/안.md)을 그대로 옮겼고, 숫자는 여기에서만 고친다.
   방송하는 쪽(host.js)과 시청자 쪽(join.js)이 같은 파일을 읽는다. 시간은 틱(60틱=1초). */
(function () {
'use strict';
const ART = 'assets/guest/';
// 물건마다 편이 정해져 있다. pic: [시트, 칸] 고를 때 보여 줄 그림
const ITEMS = {
  glove:  { side: 'foe', name: '고무장갑', title: '자리 맡았습니다', pick: '라그가 내려올 자리에 손바닥을 대세요.', pic: ['props1', 0],
            say: ['여기 일행 있습니다.', '잠깐만요. 제가 먼저 떨어졌습니다.'], back: ['일행이 저를 쳤습니다.', '자리 났습니다.'], wind: 42, cool: 480 },
  stick:  { side: 'foe', name: '효자손', title: '퇴근길 배웅', pick: '멀찍이 서서 갈퀴 끝에 라그를 걸어 당기세요.', pic: ['stick', 0],
            say: ['가시는 길이 이쪽입니다.', '등에 퇴근이 묻었습니다.'], back: ['제가 마중 나왔네요.', '가까이서 뵈니 더 크시네요. 망치가.'], wind: 48, cool: 520 },
  gift:   { side: 'foe', name: '가짜 선물', title: '뜯어 보셔야 압니다', pick: '길목에 놓고 물러나세요. 들키면 라그 간식입니다.', pic: ['props1', 8],
            say: ['영수증은 안에 있습니다.', '열어 보실 때 저는 좀 떨어져 있겠습니다.'], back: ['포장은 제가 입겠습니다.', '내용물이 바뀐 것 같습니다.'], wind: 36, cool: 540 },
  parcel: { side: 'foe', name: '본인 배송', title: '문 앞에 두고 가세요', pick: '뛰어올라 상자를 쓰세요. 그 아래로 직접 배달됩니다.', pic: ['props1', 17],
            say: ['도착 전에 연락드렸습니다.', '내용물도 지금 떨고 있습니다.'], back: ['보낸 곳도 접니다.', '문 앞이 어디까지입니까.'], wind: 45, cool: 600 },
  bottle: { side: 'ally', name: '물병', title: '뚜껑 따 놨습니다', pick: '적 발에 걸리기 전에 라그에게 굴려 주세요.', pic: ['bottle', 0],
            say: ['발밑에 생수 갑니다.', '입까지는 셀프입니다.'], back: ['빈 병도 받습니다.', '방금 세수까지 하셨습니다.'], wind: 30, cool: 600 },
  bucket: { side: 'ally', name: '양동이', title: '대신 맞아 드립니다', pick: '적과 라그 사이로 뛰어들어 양동이 바닥을 들이대세요.', pic: ['props2', 1],
            say: ['제 뒤에 계시면 됩니다.', '앞은 안 보이는데 앞장서겠습니다.'], back: ['출발 얘기는 없었습니다.', '양동이 먼저 퇴근합니다.'], wind: 30, cool: 540 },
  lunch:  { side: 'ally', name: '도시락', title: '같이 드시죠', pick: '안전한 자리에 펴고 라그가 지나갈 때까지 앉아 계세요.', pic: ['props2', 9],
            say: ['바쁘시면 지나가면서 드세요.', '여기까지가 식탁입니다.'], back: ['식탁이 옮겨졌습니다.', '도시락이 저보다 점프를 잘합니다.'], wind: 30, cool: 660 },
  camera: { side: 'ally', name: '사진기', title: '거기 잠깐 계세요', pick: '졸개들을 옆으로 모아 렌즈 앞에 세우세요.', pic: ['props2', 16],
            say: ['뛰시는 분도 그대로 계세요.', '뒤에 계신 분은 안 나옵니다.'], back: ['제가 나왔습니다.', '잘 나온 쪽이 뒤통수네요.'], wind: 42, cool: 540 },
};
// 머리 위로 들었을 때: 시트, 칸, 발바닥에서 잰 칸 화소
const OVER = { glove: ['props1', 0, 0, -96], stick: ['stick', 0, 0, -104], gift: ['props1', 8, 0, -92], parcel: ['props1', 16, 0, -92], bottle: ['bottle', 0, 0, -94], bucket: ['props2', 0, 0, -120], lunch: ['props2', 8, 0, -92], camera: ['props2', 16, 0, -128] };
const BUMP = { say: '지나가겠습니다.', back: '지나쳤습니다.', wind: 30, dash: 10, cool: 90 };
const SIDES = { foe: { name: '방해', color: '#ff9a86' }, ally: { name: '도움', color: '#8fe3c4' } };
const OUTFITS = [
  { id: 'shirt', name: '출근은 했습니다', desc: '배 아래에 셔츠 자락을 두르고 짧은 넥타이가 배꼽에서 끝난다.' },
  { id: 'towel', name: '목욕 후 정장', desc: '줄무늬 수건을 둥글게 여며 끝을 옆구리에 찔러 넣었다.' },
  { id: 'apron', name: '배달비 포함', desc: '배 앞 주머니가 유난히 큰 작업 앞치마. 모서리에 영수증이 삐져나왔다.' },
  { id: 'overall', name: '소풍 취소', desc: '볼록한 멜빵바지에 단추가 달리고 멜빵은 배에서 금세 끝난다.' },
  { id: 'quilt', name: '이불 밖 근무', desc: '누빈 이불을 배에 돌돌 말아 옆으로 작은 매듭을 지었다.' },
  { id: 'duck', name: '물에 뜨는 편', desc: '오리 부리가 옆으로 돌아간 통통한 허리 튜브.' },
];
// 장식 그림(hats)의 칸 순서와 같다
const HATS = [
  { name: '수신 불량', desc: '한쪽으로 꺾인 짧은 안테나.' }, { name: '막 자람', desc: '투구 틈을 비집고 나온 콩나물.' },
  { name: '배송 완료', desc: '구겨진 택배 송장 끝이 들려 있다.' }, { name: '반숙', desc: '투구 곡면을 따라 흘러내리는 달걀프라이.' },
  { name: '비상식량', desc: '이빨 자국 없는 작은 주먹밥.' }, { name: '근무 중', desc: '엎드려 자는 조그만 흰 솜뭉치.' },
  { name: '바람 방향', desc: '힘없이 축 늘어진 물고기 모양 바람자루.' }, { name: '본체보다 바쁨', desc: '한쪽 날개가 살짝 휜 장난감 바람개비.' },
];
const COLORS = [
  ['새벽 우유', '#F2EDE0'], ['덜 깬 회색', '#9AA0AE'], ['방송실 먹물', '#3A3F58'], ['반송 딸기', '#E0455E'], ['연장 당근', '#F0803C'], ['지각한 버터', '#F2C84B'],
  ['목욕탕 옥빛', '#4FC3A1'], ['잔디 묻은 무릎', '#6FA84A'], ['물병 하늘', '#59B6EE'], ['퇴근 남색', '#3F57B0'], ['멍든 포도', '#7C4FB8'], ['이불 속 분홍', '#F29BC0'],
];
const EMOTES = [
  { name: '손 흔들기', say: '접니다. 아까도 저였습니다.' }, { name: '들썩이기', say: '조용히 기뻐하는 중입니다.' },
  { name: '엎드리기', say: '방금부터 없었습니다.' }, { name: '앉기', say: '장기전으로 이해했습니다.' },
];
const TEXT = {
  title: '방청객 난입', solo: '혼자 시작', online: '온라인 시작', onlineSub: '방청객 난입',
  intro: ['라그가 석 달 만에 방송을 켰다. 기다리던 분들이 직접 받으러 왔다.', '뭘 받으러 왔는지는 망치를 휘둘러 보면 안다.'],
  invite: '초대 링크를 나눠 주세요. 도와주실 분도 망치에 맞습니다.', make: '초대 링크 만들기', copy: '링크 복사', copied: '복사됨', renew: '링크 새로 만들기',
  renewAsk: '새로 만들면 예전 링크로는 들어올 수 없습니다. 바꿀까요?', change: '바꾸기', cancel: '취소',
  lock: '들어오는 문 잠그기', unlock: '들어오는 문 열기', locked: '문을 잠갔습니다. 안에 계신 분은 그대로 계세요.', unlocked: '문을 열었습니다.',
  waiting: '방청객을 기다리는 중입니다. 상자는 벌써 왔습니다.', pushing: '라그가 방송을 켤 때까지 상자를 밀어 보세요.', go: '지금 출발',
  // 시청자 입장
  form: '방청 신청서', warn: '방송에서 쓰는 닉네임 그대로 들어와 주세요. 다르면 분탕과 구별하기 어려워 내보낼 수 있습니다.', nick: '방송 닉네임',
  taken: '이미 들어온 이름입니다. 닉네임을 확인해 주세요.', dress: '추랑이 꾸미기', helmet: '투구 색', hat: '투구 장식', noHat: '장식 없음', cloth: '옷', clothColor: '옷 색',
  choose: '들고 갈 물건 고르기', chooseSub: '물건을 고르면 편이 정해집니다.', enter: '이대로 들어가기', connecting: '방송실에 연결하는 중입니다.',
  full: '무대가 찼습니다. 관람석에서 차례를 기다려 주세요.', closed: '아직 방송이 열리지 않았습니다.', lost: '연결이 끊겼습니다. 다시 들어갈까요?', again: '다시 연결',
  doorShut: '라그가 문을 잠갔습니다.', oldLink: '예전 링크입니다. 새 링크로 들어와 주세요.', out: '이 방에서 내보내졌습니다.', over: '방송이 끝났습니다. 와 주셔서 감사합니다.',
  // 무대와 관람석
  keys: '← → 이동 · ↑ 또는 Space 점프 · Z 부딪치기 · X 물건 쓰기 · C 감정 표현 · Enter 채팅', chatKeys: 'Enter로 보내기 · Esc로 채팅 닫기', chat: '채팅을 입력하세요.',
  stage: '무대', row: '관람석', next: '다음 차례', swapItem: '물건 바꾸기', rest: '이번 방 쉬기', line: '다시 줄 서기',
  trade: '마주 보고 C 길게 · 물건 맞바꾸기', broken: '거래가 깨졌습니다. 망치로요.', inGame: '미니게임 중에는 채팅만 됩니다.', inStory: '이야기 중에는 채팅만 됩니다.',
  aim: '반송 주소 변경 · 보스 앞으로', call: '{이름} 님, 라그가 부릅니다.', same: '같은 분입니다.',
  // Esc 참가자 목록
  list: '방청객 명단', muted: '채팅 막힘', kick: '내보내기', mute: '채팅 막기', allow: '채팅 허용', undo: '되돌리기',
  kickAsk: '{이름} 님을 이 방에서 내보낼까요?', muteAsk: '{이름} 님의 채팅을 막을까요?', kicked: '{이름} 님을 내보냈습니다.', undone: '{이름} 님이 다시 들어올 수 있습니다.',
  mutedDone: '{이름} 님의 채팅을 막았습니다.', allowed: '{이름} 님이 다시 채팅할 수 있습니다.', youMuted: '라그가 채팅을 막았습니다.',
  // 게임 안 알림
  came: '{이름} 님이 들어왔습니다. 손에 든 건 {물건}입니다.', left: '{이름} 님이 나갔습니다.', fell: '{이름} 님, 하트가 다 떨어졌습니다. 앞줄로 모십니다.',
  revived: '{이름} 님이 하트를 가득 채워 돌아왔습니다.', moved: '{이름} 님이 {편} 쪽으로 옮겼습니다. 물건 따라갔습니다.',
  spentFoe: '이 방의 방해는 마감됐습니다. 반송은 받습니다.', spentAlly: '이 방의 도움은 다 썼습니다. 마음만 받겠습니다.',
  today: '오늘 방송에 오신 분들', waited: '끝까지 기다리신 분들',
};
// 다시보기에 남는 말. 실제로 벌어진 일만 적는다
const VOD = {
  parcelBucket: '{a} 님이 본인을 보냈습니다. 라그 님이 수령을 거부했습니다. {b} 님이 양동이에 보관 중입니다.',
  lunchPull: '{a} 님이 차린 밥상을 {b} 님이 당겼습니다. 라그 님은 따라가서 마저 드셨습니다.',
  lastHit: '{a} 님은 방해로 입장해 보스에게 마지막 일격을 가했습니다. 배송 중이었습니다.',
  photo: '{a} 님이 찍은 단체 사진입니다. 사진에 없는 분들이 포즈를 잡았습니다.',
};
// 원래 채팅창에 있던 시청자들
const FAKE = ['잠깐만 저 닉네임 방금 채팅 쳤는데 왜 바닥에 있어', '라그야 저 양동이 어제도 왔던 분이야', '나도 들어가고 싶은데 나는 여기 써 있는 말밖에 못 해', '도와주러 온 분부터 치는 이유가 있을까요',
  '저분 밥 차려 놓고 채팅으로 식사 위치 설명 중임', '택배 받지 마 안에서 채팅 올라와', '아까 내 옆에서 웃던 분 지금 보스한테 날아감', '방송 켜 달랬지 우리를 켜 달랬나'];

/* 균형. 한 방에서 양쪽 편이 저마다 쓸 수 있는 몫은 100이고 보스방은 200이다. 몇 명이 몰려도 이 몫은 늘지 않는다.
   몫을 다 쓰면 소품은 꺼낼 수 있지만 라그와 적에게는 아무 일도 생기지 않는다. */
const N = {
  stage: 6, most: 40, hearts: 3, mercy: 45, name: 12, chat: 80,
  pool: 100, bossPool: 200, alone: .6,                       // 한쪽 편만 있으면 그 편의 몫은 여섯 할
  walk: 2.7, jump: 8.6, gravity: .36, fall: 8, w: 26, h: 40, floor: 312,
  steady: 90,                                                // 라그가 밀리거나 끌린 뒤 다시 밀리지 않는 틱
  cost: { push: 14, pull: 14, pop: 20, drop: 30, bump: 4, drink: 26, block: 16, bite: 3, photo: 14, boss: 22 },
  hurt: { gift: 6, parcel: 10 }, heal: { bottle: 8, lunch: 8 }, boss: .03, hype: 5,
  glove: { on: 10, reach: 76, push: 9, lift: 3 }, stick: { reach: 187, inner: 118, on: 10 }, gift: { away: 70, shake: 36, life: 900 },
  parcel: { up: 96, fall: 11, reach: 27, flat: 50 }, bottle: { v: 3.2, life: 260, catch: 62 }, bucket: { v: 6, on: 44, guard: 66 },
  lunch: { near: 46, every: 24, life: 900, catch: 74 }, camera: { reach: 190, slow: 150 }, trade: { hold: 60, near: 40 },
};
// 꾸밈 한 벌: 옷 번호, 투구 색, 옷 색, 장식 번호(-1은 없음). 남이 보낸 값은 여기서 거른다
function lookOf(o) {
  const hex = (v, or) => /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : or, int = (v, from, to, or) => Number.isInteger(v) && v >= from && v <= to ? v : or;
  return { o: int(o?.o, 0, OUTFITS.length - 1, 0), h: hex(o?.h, '#9aa0ae'), c: hex(o?.c, '#59b6ee'), d: int(o?.d, -1, HATS.length - 1, -1) };
}
window.PARTY_DATA = { ART, ITEMS, OVER, lookOf, BUMP, SIDES, OUTFITS, HATS, COLORS, EMOTES, TEXT, VOD, FAKE, N,
  fill: (s, o) => s.replace(/\{(.+?)\}/g, (_, k) => o[k] ?? '') };
})();
