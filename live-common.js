// 게임(live.js)과 조종판(director.html)이 함께 쓰는 부분.
window.LIVE = {
  PEERJS: 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js',
  PREFIX: 'raglike-live-',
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
