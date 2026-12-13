// 게임(live.js)과 조종판(director.html)이 함께 쓰는 부분.
window.LIVE = {
  PEERJS: 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
  PREFIX: 'raglike-live-',
  // 조종 목록: [명령, 버튼 이름, 다시 누르기까지(초)]
  GROUPS: [
    ['적 부르기', [['foes', '추랑이 3마리', 15], ['swarm', '추랑이 8마리', 40], ['elite', '엘리트 추랑이', 20], ['gold', '황금 추랑이', 20], ['rain', '악플 소나기', 15], ['cross', '양옆 말풍선 공격', 15], ['bossheal', '보스 체력 +10%', 30]]],
    ['방해', [['flip', '좌우 반전 5초', 30], ['slow', '느려짐 6초', 25], ['weak', '공격력 감소 8초', 25], ['fragile', '받는 피해 증가 8초', 30], ['silence', '스킬 봉인 6초', 30], ['slip', '바닥 미끌미끌', 30], ['hurt', '생명 -15', 15], ['unhype', '텐션 비우기', 20], ['lag', '가짜 렉 1.5초', 20]]],
    ['화면 장난', [['mirror', '화면 좌우 뒤집기', 30], ['upside', '화면 거꾸로', 30], ['blur', '화면 흐리게', 25], ['gray', '흑백 화면', 15], ['tiny', '화면 작아지기', 20], ['spin', '화면 한 바퀴', 20], ['cover', '화면 가리기', 30], ['shake', '지진', 8]]],
    ['도움', [['water', '물병 (+25)', 20], ['fullheal', '완전 회복', 60], ['shield', '무적 5초', 30], ['power', '공격력 증가', 25], ['haste', '빨라짐', 25], ['cool', '스킬 재충전', 20], ['tension', '텐션 +30', 10], ['hype', '하이라이트 발동', 45], ['relic', '유물 선물', 60], ['stun', '적 모두 얼리기', 25], ['sweep', '추랑이 싹쓸이', 45], ['bosshit', '보스 체력 -10%', 30], ['gift', '랜덤 후원 효과', 15]]],
    ['방송 사고 (이 방 동안)', [['mod_blackout', '정전', 20], ['mod_donor', '도네 소나기', 20], ['mod_goldrush', '황금 소동', 20], ['mod_lag', '렉 걸림', 20], ['mod_cheer', '응원 폭주', 30], ['mod_trolls', '악플 폭격', 20], ['mod_off', '사고 끝내기', 3]]],
    ['이벤트', [['dance', '포탈 댄스 파티', 45]]],
    ['선택 방해', [['block', '넌 못 골라 ㅋ (넘어감)', 30]]],
    ['연출', [['viewersup', '시청자 +100', 10], ['viewersdown', '시청자 반토막', 30], ['cine', '100만 원 후원 연출', 30], ['party', '폭죽', 5]]],
    // 아래 넷은 글을 적어 보내는 명령
    ['글', [['donate', '가짜 후원 알림', 8], ['say', '추랑이 말풍선', 4], ['banner', '큰 자막', 8], ['chat', '채팅창에 글', 3]]],
  ],
  // 조종 비밀값 → 방 번호. 방송인 링크에는 방 번호만 들어가므로 링크를 받은 사람은 조종할 수 없습니다.
  async roomOf(secret) {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
    return [...new Uint8Array(d)].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
  },
  load() {
    return new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = this.PEERJS; s.onload = ok; s.onerror = () => { s.remove(); fail(new Error('연결 도구를 불러오지 못했습니다')); };
      document.head.appendChild(s);
    });
  },
};
