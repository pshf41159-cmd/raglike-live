/* 마지막 공연. 관람석 1번 보스추랑이의 장, 숫자, 대사, 소리, 그림 칸. 원안은 답/자원-막보스안.md(아스트라).
   시간은 틱(60틱=1초), 피해 비율은 체력 한 줄을 1로 본 값이다. 난이도 숫자는 모두 이 파일에서만 바꾼다. */
(function () {
'use strict';
const D = window.DATA, CROWN = D.STORY.CROWN;

const NUM = {
  hint: CROWN.hint, song: 'lastSeat', rage: '순서는 상관없어.',
  // 막 넷. 체력 한 줄에 두 막씩이고, 반이 깎이면 막이 바뀐다.
  split: .5,
  pace: [1, .93, .87, .82],                      // 예고 시간의 배율
  rest: [34, 28, 24, 20],                        // 기술 사이의 숨
  breath: [92, 80, 62, 52],                      // 제 얼굴을 친 다음 본 순서가 쉬는 시간. 얼굴의 사고는 뒤에서 계속된다
  heal: [.16, .3, .2],                           // 막이 바뀔 때마다 손님들의 손뼉에 라그가 되찾는 체력

  // ---------- 방울 ----------
  bell: [.115, .105, .088, .08],                 // 방울 하나의 피해
  bellFor: [90, 78, 70, 64], bellFirst: 126,     // 방울이 보이는 시간. 첫 방울은 오래 보여 준다
  level: [1, 1.05, 1.12, 1.2],                   // 모아친 만큼 더
  twin: 2.15, twinFor: 132,                      // 두 방울을 한 번에 쳤을 때의 배율, 두 방울이 떠 있는 시간
  clash: .013, both: .024, stomp: .012, hold: .01,   // 받아치기, 남긴 망치와 앞뒤로, 내려찍기, 줄다리기
  smash: [.012, .026, .036, .05],                // 굳은 손을 그냥, 1, 2, 3단으로
  solo: .008,                                    // 남긴 망치만 맞았을 때

  // ---------- 받아치기 ----------
  // 무기 넷: 0 대검 1 랜스 2 태도(붉은 손) 3 닻 해머(푸른 손). 딱, 딱, 쾅에서 두 번째 딱에 누르면 맞는다
  strike: {
    tell: [40, 26, 34, 46], raise: [58, 42, 50, 64], wide: [46, 32, 36, 58], dmg: [15, 13, 13, 16],
    early: [10, 9, 8, 8], late: [4, 4, 3, 3],    // 막마다 앞뒤로 봐주는 틱
    reach: 80, stuck: 40, fake: 34,              // 남긴 망치가 닿는 거리, 바닥에 박힌 시간, 멈칫하는 시간
  },

  // ---------- 줄다리기 ----------
  tug: { grace: 34, slack: 5, pull: [[46, 62], [42, 60], [38, 54], [36, 50]], fake: [26, 24, 22, 20], open: [32, 28, 25, 23], drag: .45, dmg: 13 },

  // ---------- 날개 단 손 ----------
  wing: { v: [4.4, 4.8, 5.2, 5.6], back: [4.6, 5.2, 5.6, 6], y: 64, lift: [9.4, 7.4], dmg: 13, land: 16, wait: 84 },

  // ---------- 사진 ----------
  photo: { focus: [104, 98, 92, 86], still: .7, frozen: [96, 86, 78, 72], sync: 50, near: 13, echoWarn: 20, echoV: 8.6, dmg: 12 },

  // ---------- 의자, 물, 닻 ----------
  stool: { v: [5.2, 5.8, 6.4, 7], fly: 14, dmg: 12 },
  wave: { v: 4.6, dmg: 10 },
  anchor: { v: [5, 5.2, 5.8, 6.2], dmg: 14 },
  slip: 7,                                       // 비누 바닥에서 라그가 낼 수 있는 가장 빠른 속도

  // ---------- 손의 평범한 공격 ----------
  poke:  { tell: 40, lock: 19, dmg: 13, wide: 40, stuck: 56, again: [0, 0, 1, 1] },          // again: 한 번 더 찌르는 막
  sweep: { tell: 40, v: [8.6, 9.2, 10, 10.6], dmg: 12, high: 56, look: 60 },
  flick: { tell: 40, lock: 19, v: [9.4, 10, 11, 11.6], dmg: 12, fumble: 58, again: [0, 0, 1, 1] },
  walk:  { step: 25, stride: 72, last: 104, dmg: 12, fall: 15, flat: 66 },
  pinch: { tell: 42, close: 21, dmg: 9, wide: 33, look: 60 },

  // ---------- 공연 순서 ----------
  // [기술, 조건]. plain은 평범한 공격 하나. off는 그동안 반대 손이 곁들이는 공격
  acts: [
    [['again', { w: [0, 0] }], ['poke'], ['stool'], ['sweep'], ['fly'], ['flick'], ['again', { w: [3, 3] }], ['walk'], ['stool'], ['pinch']],
    [['hammer', { w: 3 }], ['pinch'], ['still'], ['poke'], ['mirror'], ['walk'], ['anchor'], ['flick'], ['hammer', { w: 1 }], ['sweep'], ['still']],
    [['five'], ['sweep'], ['encore'], ['again', { w: [0, 2], off: 'poke' }], ['stool', { off: 'sweep' }], ['fly', { off: 'walk' }], ['still', { off: 'flick' }], ['mirror', { off: 'pinch' }], ['anchor', { off: 'sweep' }]],
    [['seats'], ['poke'], ['landing'], ['flick'], ['train'], ['encore'], ['walk']],
  ],

  // ---------- 말 ----------
  say: {
    first: '가까이서 봐.', swap: '이거 쉬워 보이던데.', fake: '지금은 아니고.', stool: '그거 내 발 올려놓는 건데.', soap: '누가 이렇게 닦았어?', again: '왜 또 올라와?',
    tug: '먼저 놓는 쪽이 지는 거야.', photo: '이건 남겨야지.', echo: '너 아까 저기 있었잖아.', twin: '둘 다 내 손인데.', last: '한 번만 더 보자.',
    shift: '원래 움직이는 무대야.', encore: '다 봤잖아. 그치?', dry: '거긴 아직 안 닦았는데.', plate: '거긴 착륙하는 데가 아니야.', pull: '잠깐, 아직 안 뽑았어.',
  },
  gags: CROWN.gags,                              // 아홉 가지 사고마다 한마디
  // 같은 기술에서 두 번 넘게 놓치면 그 기술을 할 때 위쪽에 한 줄 보여 준다
  tips: {
    again: '남은 망치 건너편에서 두 번째 무기를 받아친다', stool: '의자를 쳐서 벽에 박고, 손가락이 둘 다 뜰 때 Z를 놓는다', fly: '바람을 타고 손등에 공중 ↓+Z 두 번',
    hammer: '손가락이 둘 다 뜰 때 Z를 놓고, 날아오는 무기를 받아친다', still: '모은 채로 멈춘다. 찰칵 뒤에 굳은 손에 놓는다', mirror: '초침이 박힌 거울 밑을 치고, 건너편에서 모은 채 멈춘다',
    anchor: '닻을 뛰어넘고, 줄을 놓고, 바람을 타고 두 번 내려찍는다', five: '받아쳐서 별 다섯. 떨어진 부적을 치고, 찰칵 뒤에 모아친다', encore: '의자, 줄, 대검, 바람, 찰칵. 배운 순서 그대로',
  },
};
D.DUEL.last = NUM;
D.SHOW.VOD.pin.last = CROWN.pin; D.SHOW.FACES.last = D.SHOW.FACES.guard;      // 졌을 때 다시보기에 남는 댓글과 얼굴
D.BOSSES.last = { name: '보스추랑이', duel: 'last', art: 'churang', hp: 1000, w: 70, h: 84, scale: 1, moves: [] };

// 이야기가 끝난 뒤에만 열리는 장. 알림이 하나뿐이라 코너를 고르고 나면 바로 막이 오른다.
D.CHAPTERS.push({ name: CROWN.label, art: 'last', bg: 'gate', song: 'lobby', pool: [], boss: ['last'], hpMul: 2, dmgMul: 1.25, heat: 1.3, hidden: true,
  rooms: [{ plats: [], gear: [], bare: true }], mail: { total: 1 } });

// ---------- 소리 ----------
const SOUND = { sit: .95, hinge: .8, glove: .75, slam: .95, poke: .85, sweep: .85, flick: .95, step: .7, pinch: .8, arm: .8, bell_r: .75, bell_b: .75, bell_hit: 1, face: 1, both: 1, scope: .7, fold: 1, peek: .8 };
for (const [name, volume] of Object.entries(SOUND)) SFX_MANIFEST['last_' + name] = { file: ASSET_BASE_URL + 'last/sfx_' + name + '.wav', volume, pitch: /bell|both/.test(name) ? 0 : .03, cooldownMs: 90 };
SFX_MANIFEST.in_wipe_last = { ...SFX_MANIFEST.in_wipe_gate };

// ---------- 그림 칸 ----------
// 시트마다 [칸 너비, 높이, 가로 칸 수]. 손 그림은 모두 반으로 줄여 놓는다.
const SHEET = { hand: [480, 440, 6], hand2: [480, 440, 5], arms: [800, 640, 4] };
// 바닥을 짚은 칸은 [바닥에 닿는 x, 바닥선 y]가, 떠 있는 칸은 손바닥 한가운데가 기준점이다. 앞은 붉은 손, 뒤는 푸른 손.
const TOUCH = {
  hand: [{ 6: [240, 400], 8: [240, 400], 10: [240, 400], 11: [240, 400], 12: [218, 402], 13: [213, 400], 15: [240, 400], 16: [240, 400], 17: [240, 400] },
    { 6: [240, 396], 8: [240, 394], 10: [240, 400], 11: [240, 380], 12: [209, 374], 13: [200, 388], 15: [240, 388], 16: [240, 388], 17: [240, 388] }],
  // 11은 손끝이 맞닿은 자리(라그가 잡히는 곳)
  hand2: [{ 4: [240, 400], 5: [240, 397], 6: [240, 397], 7: [240, 397], 8: [240, 397], 10: [240, 398], 11: [165, 170], 19: [240, 398] },
    { 4: [240, 392], 5: [240, 391], 6: [240, 391], 7: [240, 391], 8: [240, 384], 10: [240, 394], 11: [242, 330], 19: [240, 391] }],
};
const anchor = (sheet, cell, blue) => sheet === 'arms' ? cell >= 16 ? [400, 300] : [400, 560] : TOUCH[sheet][blue ? 1 : 0][cell] || [240, 220];
// 얼굴 시트에서 칸마다 얼굴 한가운데의 x
const FACE_X = [377, 469, 412, 380, 373, 397, 378, 380, 378, 391, 368, 378, 375, 376, 374, 406, 383, 423, 347, 384];
window.LAST_ART = { SHEET, FACE_X, anchor };
})();
