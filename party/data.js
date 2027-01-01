/* 방청객 난입: 시청자가 추랑이로 들어오는 온라인 방송.
   화면에 나오는 말은 아스트라의 안(제작기록/참여/안.md)을 그대로 옮겼고, 숫자는 여기에서만 고친다.
   방송하는 쪽(host.js)과 시청자 쪽(join.js)이 같은 파일을 읽는다. 시간은 틱(60틱=1초). */
(function () {
'use strict';
const ART = 'assets/guest/';
// 물건마다 편이 정해져 있다. pic: [시트, 칸] 고를 때 보여 줄 그림
const ITEMS = {
  glove:  { side: 'foe', name: '고무장갑', title: '자리 맡았습니다', pick: '라그가 내려올 자리에 손바닥을 대세요.', pic: ['props1', 0],
            say: ['여기 일행 있습니다.', '잠깐만요. 제가 먼저 떨어졌습니다.'], back: ['일행이 저를 쳤습니다.', '자리 났습니다.'], wind: 42, cool: 240 },
  stick:  { side: 'foe', name: '효자손', title: '퇴근길 배웅', pick: '멀찍이 서서 갈퀴 끝에 라그를 걸어 당기세요.', pic: ['stick', 0],
            say: ['가시는 길이 이쪽입니다.', '등에 퇴근이 묻었습니다.'], back: ['제가 마중 나왔네요.', '가까이서 뵈니 더 크시네요. 망치가.'], wind: 48, cool: 260 },
  gift:   { side: 'foe', name: '가짜 선물', title: '뜯어 보셔야 압니다', pick: '길목에 놓고 물러나세요. 들키면 라그 간식입니다.', pic: ['props1', 8],
            say: ['영수증은 안에 있습니다.', '열어 보실 때 저는 좀 떨어져 있겠습니다.'], back: ['포장은 제가 입겠습니다.', '내용물이 바뀐 것 같습니다.'], wind: 36, cool: 270 },
  parcel: { side: 'foe', name: '본인 배송', title: '문 앞에 두고 가세요', pick: '뛰어올라 상자를 쓰세요. 그 아래로 직접 배달됩니다.', pic: ['props1', 17],
            say: ['도착 전에 연락드렸습니다.', '내용물도 지금 떨고 있습니다.'], back: ['보낸 곳도 접니다.', '문 앞이 어디까지입니까.'], wind: 45, cool: 300 },
  bottle: { side: 'ally', name: '물병', title: '뚜껑 따 놨습니다', pick: '라그에게 굴려 주세요. 라그만 마십니다.', pic: ['bottle', 0],
            say: ['발밑에 생수 갑니다.', '입까지는 셀프입니다.'], back: ['빈 병도 받습니다.', '방금 세수까지 하셨습니다.'], wind: 30, cool: 300 },
  bucket: { side: 'ally', name: '양동이', title: '대신 맞아 드립니다', pick: '적과 라그 사이로 뛰어들어 양동이 바닥을 들이대세요.', pic: ['props2', 1],
            say: ['제 뒤에 계시면 됩니다.', '앞은 안 보이는데 앞장서겠습니다.'], back: ['출발 얘기는 없었습니다.', '양동이 먼저 퇴근합니다.'], wind: 30, cool: 270 },
  lunch:  { side: 'ally', name: '도시락', title: '같이 드시죠', pick: '안전한 자리에 펴고 라그가 지나갈 때까지 앉아 계세요.', pic: ['props2', 9],
            say: ['바쁘시면 지나가면서 드세요.', '여기까지가 식탁입니다.'], back: ['식탁이 옮겨졌습니다.', '도시락이 저보다 점프를 잘합니다.'], wind: 30, cool: 330 },
  camera: { side: 'ally', name: '사진기', title: '거기 잠깐 계세요', pick: '졸개들을 옆으로 모아 렌즈 앞에 세우세요.', pic: ['props2', 16],
            say: ['뛰시는 분도 그대로 계세요.', '뒤에 계신 분은 안 나옵니다.'], back: ['제가 나왔습니다.', '잘 나온 쪽이 뒤통수네요.'], wind: 42, cool: 270 },
};
// 머리 위로 들었을 때: 시트, 칸, 발바닥에서 잰 칸 화소
const OVER = { glove: ['props1', 0, 0, -96], stick: ['stick', 0, 0, -104], gift: ['props1', 8, 0, -92], parcel: ['props1', 16, 0, -92], bottle: ['bottle', 0, 0, -94], bucket: ['props2', 0, 0, -120], lunch: ['props2', 8, 0, -92], camera: ['props2', 16, 0, -128] };
/* 일반 방에 넣는 열두 가지. 시청자가 단추를 누르면 줄에 서고, 차례가 오면 하나씩 들어간다.
   say는 보낼 때, back은 라그가 받아쳤을 때 주인이 채팅에 적는 말. pic: 단추 그림 [시트, 칸] */
const GIFTS = {
  palm:   { side: 'foe', grade: 1, name: '문 좀 잡아 주세요', line: '길목에 손바닥을 세웁니다.', pic: ['props1', 0],
            say: ['뒤에 분도 오십니다.', '닫히면 다시 뛰셔야 합니다.'], back: ['저 먼저 가시랍니다.', '인사는 제가 한 게 아닙니다.'] },
  letter: { side: 'foe', grade: 1, name: '밑줄 친 부분', line: '발목 높이로 장문이 지나갑니다.', pic: ['big', 16],
            say: ['짧게 여쭙겠습니다.', '끝까지 읽으시면 존댓말입니다.'], back: ['지금 켜셨네요.', '제가 쓴 글에 치여 보긴 처음입니다.'] },
  rake:   { side: 'foe', grade: 1, name: '뒤에 뭐 묻었어요', line: '갈퀴 끝으로 뒷걸음질을 시킵니다.', pic: ['stick', 0],
            say: ['가만 계세요. 더 번집니다.', '아뇨. 등보다 좀 뒤예요.'], back: ['제 옷이었네요.', '발은 출근 중입니다.'] },
  stamp:  { side: 'foe', grade: 2, name: '수취인 부재', line: '머리 위에 부재 도장을 찍습니다.', pic: ['big', 0],
            say: ['계신 거 보고 찍겠습니다.', '문 안쪽에서 망치 소리가 납니다.'], back: ['저 여기 있습니다.', '제가 없는 데는 앉지 말아 주세요.'] },
  flood:  { side: 'foe', grade: 2, name: '바닥 다 말랐습니다', line: '큰 물병이 넘어져 길게 미끄럽습니다.', pic: ['big', 8],
            say: ['발자국만 안 남게 부탁드립니다.', '제가 방금 지나가 봤습니다.'], back: ['앉아서도 가네요.', '저쪽 끝도 덜 말랐습니다.'] },
  frost:  { side: 'foe', grade: 2, name: '해동 후 개봉', line: '포장이 벌어지면 발이 업니다.', pic: ['box2', 4],
            say: ['받으시면 바로 뛰세요.', '붙어 있는 건 자연스러운 현상입니다.'], back: ['발 사이에 종이를 넣을걸요.', '방향만 좀 바꿔 주시겠습니까.'] },
  crate:  { side: 'foe', grade: 3, room: true, name: '따로 주문했습니다', line: '상자가 터지면 단단한 추랑이가 나옵니다.', pic: ['box2', 19],
            say: ['사진하고 크기가 좀 다릅니다.', '저희 집에서는 작았습니다.'], back: ['집에 계셨군요.', '방금 안에서 잠갔습니다.'] },
  bomb:   { side: 'foe', grade: 3, name: '취급 주의', line: '폭탄 택배가 제자리에서 터집니다.', pic: ['box2', 9],
            say: ['흔들어 보실 필요 없습니다.', '안에서 알아서 뜯습니다.'], back: ['내용물 이상 없습니다. 제가 좀 멉니다.', '마중 나오실 분은 반대쪽입니다.'] },
  water:  { side: 'ally', grade: 1, name: '물은 셀프', line: '굴러오는 물병을 밟으면 회복합니다.', pic: ['bottle', 2],
            say: ['목마르시면 앞질러 가세요.'], back: ['제가 이렇게 느렸습니까.', '바닥은 많이 지나갔습니다.'] },
  meal:   { side: 'ally', grade: 1, name: '밥 먹고 하세요', line: '도시락을 밟아 기술을 다시 쓰세요.', pic: ['props2', 9],
            say: ['식사도 기술입니다.', '쓰고 오세요. 식기 전에요.'], back: ['다 드신 줄 알았습니다.', '계란이 따라옵니다.'] },
  pail:   { side: 'ally', grade: 2, name: '앞은 제가 봅니다', line: '양동이가 앞에서 오는 공격을 막습니다.', pic: ['props2', 5],
            say: ['등 쪽은 각자 부탁드립니다.', '소리 나면 막은 겁니다.'], back: ['위에 분들 다 모이셨나요.', '아래는 저만 왔습니다.'] },
  photo:  { side: 'ally', grade: 3, room: true, name: '눈 감으셔도 됩니다', line: '렌즈 앞의 적을 얼립니다.', pic: ['props2', 17],
            say: ['움직이시면 그 자세로 나옵니다.', '뒤쪽 분들은 싸우셔도 됩니다.'], back: ['넘어지기 직전으로 한 장 부탁드립니다.', '사진부터 눕네요.'] },
};
// 관람석에서 X, C를 누르면 들고 온 물건이 이 모습으로 라그에게 간다
const AS = { glove: 'palm', stick: 'rake', gift: 'bomb', parcel: 'stamp', bottle: 'water', bucket: 'pail', lunch: 'meal', camera: 'photo' };
// room: 몹이 있는 일반 방에만 넣는다(보스방에는 못 넣는다)
// 약, 중, 강. cool은 하나를 쓰면 그 사람의 모든 물건이 함께 쉬는 시간. rest는 다 같이 쉬는 틱, price는 그 방의 편 몫(100)에서 빠지는 양
const GRADES = [null, { name: '약', wait: '4초', cool: 4000, rest: 480, price: 18 }, { name: '중', wait: '6초', cool: 6000, rest: 780, price: 28 }, { name: '강', wait: '9초', cool: 9000, rest: 1140, price: 42 }];
// 관람석에서 돌아가며 하는 놀이
const GAMES = {
  tail: { name: '꼬리 배송', line: '리본 달고 양쪽 벽을 번갈아 찍으세요. Z에 맞으면 리본이 넘어갑니다.' },
  seat: { name: '라그 발밑에 집합', line: '라그가 점프하면 따라 달려서 착지할 발밑에 앉으세요.' },
  pail: { name: '반품 사절', line: '굴러오는 빈 양동이를 Z로 걷어차서 남에게 씌우세요.' },
};
const BUMP = { say: '지나가겠습니다.', back: '지나쳤습니다.', wind: 14, dash: 10, cool: 40 };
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
  invite: '초대 링크를 나눠 주세요.', make: '초대 링크 만들기', copy: '링크 복사', copied: '복사됨', renew: '링크 새로 만들기',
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
  keys: '← → 이동 · Space 점프(두 번) · Z 부딪치기 · X 기술 · C 기술 2 · Ctrl 대시 · V 기술 바꾸기 · ↓+점프 내려가기 · F 감정 표현 · Enter 채팅', rowKeys: '← → 달리기 · Space 점프 · Z·Ctrl 부딪치기 · X·C 내 기술 · V 기술 바꾸기 · 숫자 물건 넣기 · E 올라가기 · ↓ 앉기 · F 감정 표현 · Enter 채팅', chatKeys: 'Enter로 보내기 · Esc로 채팅 닫기', chat: '채팅을 입력하세요.',
  stage: '무대', row: '관람석', next: '다음 차례', swapItem: '물건 바꾸기', rest: '이번 방 쉬기', line: '다시 줄 서기',
  broken: '거래가 깨졌습니다. 망치로요.', inGame: '라그가 미니게임 중입니다. 물건과 채팅은 쓸 수 있습니다.', inStory: '이야기 중입니다. 물건과 채팅은 쓸 수 있습니다.',
  aim: '반송 주소 변경 · 보스 앞으로', call: '{이름} 님, 라그가 부릅니다.',
  // Esc 참가자 목록
  list: '방청객 명단', muted: '채팅 막힘', kick: '내보내기', mute: '채팅 막기', allow: '채팅 허용', undo: '되돌리기',
  kickAsk: '{이름} 님을 이 방에서 내보낼까요?', muteAsk: '{이름} 님의 채팅을 막을까요?', kicked: '{이름} 님을 내보냈습니다.', undone: '{이름} 님이 다시 들어올 수 있습니다.',
  mutedDone: '{이름} 님의 채팅을 막았습니다.', allowed: '{이름} 님이 다시 채팅할 수 있습니다.', youMuted: '라그가 채팅을 막았습니다.',
  // 게임 안 알림
  came: '{이름} 님이 들어왔습니다. 손에 든 건 {물건}입니다.', left: '{이름} 님이 나갔습니다.', fell: '{이름} 님, 하트가 다 떨어졌습니다. 앞줄로 모십니다.',
  revived: '{이름} 님이 하트를 가득 채워 돌아왔습니다.', moved: '{이름} 님이 {편} 쪽으로 옮겼습니다. 물건 따라갔습니다.',
  spentFoe: '이 방의 방해는 마감됐습니다. 반송은 받습니다.', spentAlly: '이 방의 도움은 다 썼습니다. 마음만 받겠습니다.',
  today: '오늘 방송에 오신 분들', waited: '끝까지 기다리신 분들',
  // 넣기와 대기열
  put: '넣기', restAll: '다 같이 쉬는 중', restLine: '쉬는 동안에도 줄은 섭니다.', canSend: '지금 보낼 수 있습니다.', emptyLine: '줄이 비었습니다.', waitLine: '기다리는 줄',
  nowOn: '지금 · {물건}', sentBy: '보낸 분 · {이름}', withWho: '같이 시킨 분 · {명단}', nextOn: '다음 · {물건} · {이름}', teams: '내 앞에 {수}팀', tidy: '{물건} 정리 중', getUp: '라그가 일어나는 중', inOrder: '앞사람부터 보냅니다.',
  lineUp: '줄 서기', sendWith: '같이 보내기', switchLine: '바꿔 서기', leaveLine: '줄에서 빠지기', asking: '신청 중', lined: '줄에 섰습니다.', joined: '같이 보냅니다.', leftLine: '줄에서 빠졌습니다.',
  same: '같은 분입니다.', sameLine: '이미 이 줄에 있습니다.', moveAsk: '다른 줄로 옮길까요?', move: '옮기기', stay: '그대로 있기', gone: '이미 출발했습니다.', late: '방금 보낸 분은 뒷줄입니다.',
  shutFoe: '이 방의 방해는 마감됐습니다.', shutAlly: '이 방의 도움은 마감됐습니다.', passed: '다음 일반 방으로 넘겼습니다.', lineBack: '기다리던 줄이 돌아왔습니다.',
  sent: '{이름} 님이 보냈습니다. · {물건}', returned: '반송 · {이름} 님 앞으로', standIn: '대리 수령 · {이름} 님', together: '공동 주문입니다. 같이 받으세요.',
  // 마루 소식
  ribbon: '리본 주인 · {이름}', toLeft: '왼쪽 벽으로', toRight: '오른쪽 벽으로', seated: '{이름} 님, 자리 잘 잡으셨습니다.', kicked2: '{보낸} 님이 찼습니다. {받은} 님이 썼습니다.', kickedSelf: '본인이 차고 본인이 썼습니다.',
  quietPlease: '위층에서 조용히 해 달랍니다.', regular: '단골 자리 · {이름}', shareSeat: '합석 · {명단}', absent: '관람석 1번 · 대타 구함', present: '{이름} 님이 출석했습니다.',
  // 방과 보스방
  roomIn: '일반 방입니다. 아래에서 뛰세요.', goUp: '제가 가겠습니다', waitUp: '소환 대기', cancelUp: '소환 취소', carry: '들고 갈 물건 · {물건}', nextUp: '다음 입장 · {이름}', fullStage: '무대가 찼습니다.', firstCome: '처음 오신 분부터 모십니다.',
  toWall: '{이름} 님, 벽으로 모시겠습니다.', useItem: 'X 물건 쓰기', bump: 'Z 부딪치기', waitTurn: '차례 기다리는 중', cancelUse: '사용 취소', bossFirst: '보스가 먼저입니다.', goDown: '내려가기', healing: '하트 채우는 중 · {시간}', upAgain: '다시 올라가기',
  cameDown: '{이름} 님이 내려왔습니다. 방석은 그대로입니다.', lineRest: '일반 방 줄은 잠시 쉽니다.', bossOnly: '직접 입장은 보스방에서만 됩니다.', addressBack: '반송 주소 복구 · 본인 앞으로',
  // 도움 요청과 빙의, 신의 손
  plea: '라그가 도움을 요청했습니다.', possess: '라그에게 빙의하기', driving: '지금 라그를 직접 움직입니다.', drivingKeys: '라그와 같은 키 · 이동 ← → · 점프 Space · 망치 Z · 기술 X, C · 대시 Ctrl · 망치 바꾸기 V',
  pleaOut: '방청객에게 도움을 요청했습니다.', possessed: '{이름} 님이 라그에게 빙의했습니다.', possessEnd: '라그가 돌아왔습니다.', noHelper: '지금은 도움 추랑이가 없습니다.', helpKey: '도움 요청 Q', helpStop: '빙의 풀기 Q',
  god: '신의 손', godPuppet: '내 추랑이', running: '지금 들어간 것', crowded: '지금은 물건이 꽉 찼습니다. 잠시 뒤 다시 눌러 주세요.', fullHeld: '지금은 물건이 꽉 찼습니다. 자리가 나면 저절로 나갑니다.', notNow: '지금 쓰면 이 화면에 나갑니다.', held: '받아 뒀습니다. 나갈 수 있게 되면 저절로 나갑니다.', heldMark: '대기', sending: '보내는 중', sendLater: '연결이 끊겼습니다. 다시 이어지면 바로 보냅니다.', unsent: '라그에게 닿지 않았습니다. 다시 눌러 주세요.', unsaid: '채팅이 가지 않았습니다. 다시 보내 주세요.', notBoss: '보스방에는 못 넣는 물건입니다.', pulled: '라그가 {이름} 님을 무대로 끌어올렸습니다.',
  // 화면이 늦을 때
  entered: '입장했습니다. 아래에서 먼저 뛰세요.', slowStage: '무대 화면이 늦습니다. 관람석은 움직입니다.', holdTurn: '무대가 보일 때까지 내 차례를 맡아 둡니다.', cutOff: '연결이 끊겼습니다. 다시 잇는 중입니다.', reconnect: '다시 연결하기', backOn: '연결이 돌아왔습니다.', yours: '지금부터 직접 움직이세요.',
  hiddenStage: '라그의 게임 창이 가려져 있습니다. 창이 보이면 이어집니다.', farHint: '화면이 늦으면 빠른 연결을 켜 주세요.',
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
  '저분 밥 차려 놓고 채팅으로 식사 위치 설명 중임', '택배 받지 마 안에서 채팅 올라와', '아까 내 옆에서 웃던 분 지금 보스한테 날아감', '방송 켜 달랬지 우리를 켜 달랬나',
  '위에만 보고 있었는데 아래 벌써 왕복하고 옴', '폭탄 누른 사람 손 들랬더니 줄에서 다 빠짐', '저 끝에 혼자 늦게 넘어진 분도 공범이야?', '라그야 지금 방송 언제 켜냐는 글을 망치로 답한 거야',
  '저분은 발밑에 앉으려고 라그 점프 습관을 외웠네', '대신 맞아 주신 분 아까부터 손 흔드는 법 찾고 계셨음', '보스 빈틈 나니까 도시락 들고 있던 분이 제일 급해짐', '나도 단골인데 내 자리는 왜 계속 채팅창이냐'];

/* 균형. 순서와 차례는 없다. 저마다 제 쿨타임만 기다린다. 일반 방에서는 한 방에서 받는 피해가 hurtCap을 넘으면 그 뒤로는 1씩만 아프다.
   보스방에서는 여섯 명까지 직접 올라가고, 양쪽 편의 몫(bossPool)은 틱마다 refill씩 다시 찬다. */
const N = {
  stage: 6, most: 40, hearts: 3, mercy: 45, name: 12, chat: 80,
  pool: 100, bossPool: 170, refill: .085, hurtCap: 45, healCap: 100,
  walk: 3.2, jump: 8.6, gravity: .36, fall: 8, w: 26, h: 40, floor: 312,
  steady: 90,                                                // 라그가 밀리거나 끌린 뒤 다시 밀리지 않는 틱
  cost: { push: 14, pull: 14, pop: 20, drop: 30, bump: 4, drink: 26, block: 16, bite: 3, photo: 14, boss: 22 },
  hurt: { gift: 6, parcel: 10 }, heal: { bottle: 20, lunch: 16 }, boss: .03, hype: 5,
  glove: { on: 10, reach: 76, push: 9, lift: 3 }, stick: { reach: 187, inner: 118, on: 10 }, gift: { away: 70, shake: 36, life: 900 },
  parcel: { up: 96, fall: 11, reach: 27, flat: 50 }, bottle: { v: 3.2, life: 260, catch: 62 }, bucket: { v: 6, on: 44, guard: 66 },
  lunch: { near: 46, every: 24, life: 900, catch: 74 }, camera: { reach: 190, slow: 150 }, trade: { hold: 60, near: 40 },
  // 관람석. 쿠션에 부딪히면 press틱 동안 납작해졌다가 fling의 속도로 튕겨 나간다. coast틱은 그 기세가 간다
  strip: { pace: 1.31, leap: .64, press: 7, fling: 9.4, coast: 36, dash: 7, push: 7.4, cool: 32, game: 2160, gap: 240 },
  // 소환: 한 사람 올라간 뒤 다음까지, 하트를 다시 채우는 시간(밀리초). turn은 물건과 몸통을 쓰는 차례 사이
  summon: { gap: 36, heal: 8000 }, help: { wait: 8000, again: 14000, ride: 600 }, god: 30000,
  // 넣은 물건의 세기. foe는 상자에서 나온 큰 추랑이가 머무는 틱
  put: { letter: 6, stamp: 11, bomb: 16, water: 25, spout: 15, frozen: 66, wet: 430, foe: 1200, photo: 170, pail: 540, palm: 260 },
};
// 꾸밈 한 벌: 옷 번호, 투구 색, 옷 색, 장식 번호(-1은 없음). 남이 보낸 값은 여기서 거른다
function lookOf(o) {
  const hex = (v, or) => /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : or, int = (v, from, to, or) => Number.isInteger(v) && v >= from && v <= to ? v : or;
  return { o: int(o?.o, 0, OUTFITS.length - 1, 0), h: hex(o?.h, '#9aa0ae'), c: hex(o?.c, '#59b6ee'), d: int(o?.d, -1, HATS.length - 1, -1) };
}
window.PARTY_DATA = { ART, AS, ITEMS, OVER, GIFTS, GRADES, GAMES, lookOf, BUMP, SIDES, OUTFITS, HATS, COLORS, EMOTES, TEXT, VOD, FAKE, N,
  fill: (s, o) => s.replace(/\{(.+?)\}/g, (_, k) => o[k] ?? '') };
})();
