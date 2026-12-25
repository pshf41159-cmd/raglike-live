/* 2~6장의 곡 열 개. 제목, 빠르기, 편성은 아스트라의 메모(제작기록/다섯장/악보.json), 선율과 화음은 새로 지은 것.
   모두 중세 음유시인 편성(류트, 피리, 깽깽이, 숌, 손북, 탬버린)이다. */
(function () {
'use strict';
const { TRACKS, make, tune, strum } = window.MUSIC;
const duel = () => window.RAG && window.RAG.wx && window.RAG.wx.duel ? window.RAG.wx : null;
const add = (id, level, track) => { track.level = level; TRACKS[id] = track; };

// ---------- 2장 마지막 손님 (2/4) ----------
add('bathRoom', 1.5, make('물장구 금지', '2장 방', 112, tune(8, 'G C G D G C D G Em Am D G C G D G', [
  'D5:2 B4:1 D5:1 G5:2 D5:2', 'E5:2 C5:1 E5:1 G5:4', 'D5:1 E5:1 D5:1 B4:1 G4:2 B4:2', 'A4:3 B4:1 A4:2 -:2',
  'D5:2 B4:1 D5:1 G5:2 A5:2', 'G5:1 E5:1 C5:2 E5:4', 'F#5:2 D5:1 E5:1 F#5:2 A5:2', 'G5:4 -:4',
  'B5:3 A5:1 G5:2 E5:2', 'C6:3 B5:1 A5:2 E5:2', 'F#5:1 G5:1 A5:2 D5:4', 'B5:2 G5:1 A5:1 B5:2 D5:2',
  'E5:2 G5:2 C6:2 B5:1 A5:1', 'B5:2 G5:2 D5:4', 'A5:2 F#5:1 E5:1 D5:2 F#5:2', 'G5:2 D5:2 G4:2 -:2',
]), {
  sing: (b, t, m, d) => b.flute(t, m, d, .19, .15),
  answer: (b, t, m, d) => b.lute(t + d * .5, m, .1, -.4, .3),
  backing(b, t, c, i, spb, at) {
    if (i === 0) { b.lute(t, c.r + 12, .3, -.2, .35); b.frame(t, .32); }
    if (i === 4) { b.lute(t, c.r + 19, .2, -.2, .28); b.tamb(t, .034); }
    if (i === 2 || i === 6) strum(b, t, c, .08);
    if (at.second && i === 7) b.tabor(t, .05);
    if (at.fill && i % 2 === 0) b.tabor(t, .07);
  },
}));
add('bathBoss', 1.4, make('대리석 위의 큰걸음', '목욕관리사 추랑이', 124, tune(8, 'Dm Dm A Dm Gm Dm A Dm F C Gm Dm Bb Gm A A', [
  'D4:2 D4:1 E4:1 F4:2 D4:2', 'A3:2 A3:1 Bb3:1 A3:2 F3:2', 'E4:2 C#4:1 E4:1 A4:2 G4:2', 'F4:2 E4:2 D4:4',
  'G4:2 G4:1 A4:1 Bb4:2 G4:2', 'F4:2 D4:1 F4:1 A4:4', 'G4:1 F4:1 E4:2 C#4:2 A3:2', 'D4:4 D4:2 -:2',
  'A4:3 G4:1 F4:2 C4:2', 'G4:3 F4:1 E4:2 C4:2', 'D4:1 G4:1 Bb4:2 A4:2 G4:2', 'F4:3 E4:1 D4:4',
  'Bb4:2 F4:1 A4:1 Bb4:2 D5:2', 'D5:1 C5:1 Bb4:2 G4:4', 'A4:2 E4:2 C#4:2 E4:2', 'A3:2 C#4:1 E4:1 A4:2 -:2',
]), {
  sing: (b, t, m, d) => { b.reed(t, m, d * .82, .075, 0); b.lute(t, m, .11, .35, .22); },
  answer: (b, t, m, d) => b.flute(t, m + 12, d, .07, -.4),
  backing(b, t, c, i, spb, at) {
    if (i === 0) { b.timp(t, c.r, .24); b.tabor(t, .13); b.lute(t, c.r + 12, .3, -.2, .3); }
    if (i === 4) { b.lute(t, c.r + 7, .22, -.2, .26); b.frame(t, .24); }
    if (i === 2 || i === 6) { strum(b, t, c, .07); b.tamb(t, .028); }
    // 추랑이의 발이 미끄러지는 동안 류트와 북이 짧게 따라붙는다.
    if (duel()?.slide) { b.lute(t, c.v[i % 3] + 12, .11, .45, .12); if (i % 2) b.tabor(t, .07); }
    if (at.fill) b.tabor(t, .04 + i * .012);
  },
}));

// ---------- 3장 구름 아래 금지구역 (6/8) ----------
add('airRoom', 1.5, make('낙하산 말리는 날', '3장 방', 108, tune(12, 'F C Dm Bb F C Bb F Dm Am Bb F Gm C Bb C', [
  'C5:4 F5:2 A5:6', 'G5:4 E5:2 C5:6', 'D5:4 F5:2 A5:4 G5:2', 'F5:8 -:4',
  'C5:4 F5:2 A5:4 C6:2', 'Bb5:4 G5:2 E5:6', 'F5:4 D5:2 Bb4:4 D5:2', 'C5:10 -:2',
  'D6:4 C6:2 A5:6', 'C6:4 A5:2 E5:6', 'Bb5:4 A5:2 G5:4 F5:2', 'A5:10 -:2',
  'Bb5:4 G5:2 D5:4 G5:2', 'A5:2 G5:2 E5:2 C5:6', 'D5:4 F5:2 Bb5:4 A5:2', 'G5:8 E5:2 C5:2',
]), {
  sing: (b, t, m, d) => b.flute(t, m, d, .19, .1),
  answer: (b, t, m, d) => b.flute(t, m, d, .06, -.45),
  backing(b, t, c, i, spb, at) {
    const roll = [c.r + 12, c.v[0], c.v[1], c.v[2], c.v[1], c.v[0]];
    if (i % 2 === 0) b.lute(t, roll[i / 2], i ? .15 : .28, i % 4 ? .3 : -.3, .5);
    if (i === 0) { b.fiddle(t, c.r + 24, spb * 11.5, .028, -.35); b.frame(t, .3); }
    if (i === 6) b.frame(t, .16);
    if (at.second && i % 6 === 4) b.tamb(t, .024);
  },
}));
add('airBoss', 1.35, make('무사고 0일', '항공대장 추랑이', 126, tune(12, 'D G D A D G A D Bm F# G D Em G A A', [
  'D5:2 F#5:2 A5:2 D6:4 C#6:2', 'B5:2 D6:2 B5:2 G5:4 B5:2', 'A5:4 F#5:2 D5:4 F#5:2', 'E5:2 F#5:2 G5:2 A5:6',
  'D5:2 F#5:2 A5:2 D6:4 E6:2', 'F#6:2 E6:2 D6:2 B5:6', 'C#6:2 B5:2 A5:2 G5:2 F#5:2 E5:2', 'D5:8 -:4',
  'B5:4 F#5:2 D6:4 B5:2', 'F#5:2 A#5:2 C#6:2 F#6:6', 'E6:2 D6:2 B5:2 G5:4 B5:2', 'A5:4 F#5:2 A5:6',
  'G5:2 B5:2 E6:2 G6:4 F#6:2', 'D6:2 B5:2 G5:2 D5:6', 'E5:2 A5:2 C#6:2 E6:4 C#6:2', 'A5:6 -:2 A5:2 C#6:2',
]), {
  sing: (b, t, m, d) => { b.flute(t, m, d, .2, .12); if (d > .3) b.fiddle(t, m - 12, d, .04, -.4); },
  answer: (b, t, m, d) => b.lute(t, m, .08, -.45, .3),
  backing(b, t, c, i, spb, at) {
    if (i === 0) { b.fiddle(t, c.r + 24, spb * 11.5, .04, -.3); b.lute(t, c.r + 12, .3, -.15, .35); }
    // 한 마디에 두 번, 쿵쿵 발을 구른다.
    if (i === 0 || i === 2) b.frame(t, i ? .24 : .42);
    if (i === 6 || i === 8) b.frame(t, i === 6 ? .3 : .18);
    if (i === 4 || i === 10) strum(b, t, c, .08);
    if (i === 6) b.lute(t, c.r + 19, .22, -.15, .3);
    if (at.second && i % 2 === 0) b.tamb(t, i % 6 ? .02 : .034);
    if (at.fill && i % 2 === 0) b.tabor(t, .06 + (i - 6) * .012);
  },
}));

// ---------- 4장 닻이 닿지 않는 바다 (12/8) ----------
add('seaRoom', 1.5, make('닻이 닿지 않는 바다', '4장 방', 114, tune(24, 'Em D Em Bm C G Am Bm G D Em Bm C D Em Em', [
  'E5:6 G5:4 F#5:2 E5:6 B4:6', 'D5:6 F#5:4 E5:2 D5:6 A4:6', 'E5:4 F#5:2 G5:4 A5:2 B5:6 G5:6', 'F#5:4 D5:2 B4:6 -:12',
  'C5:6 E5:4 G5:2 C6:6 B5:6', 'B5:4 A5:2 G5:4 D5:2 G5:12', 'A5:6 G5:4 E5:2 C5:6 E5:6', 'D5:4 C#5:2 B4:6 F#5:6 D5:6',
  'G5:6 B5:4 A5:2 G5:6 D5:6', 'A5:6 F#5:4 G5:2 A5:6 D6:6', 'B5:4 A5:2 G5:4 F#5:2 E5:12', 'F#5:4 G5:2 F#5:4 D5:2 B4:12',
  'E5:6 G5:6 C6:6 B5:4 A5:2', 'A5:6 F#5:6 D5:6 F#5:6', 'G5:4 F#5:2 E5:6 B4:6 D5:6', 'E5:18 -:6',
]), {
  sing: (b, t, m, d) => b.fiddle(t, m, d, .09, .1),
  answer: (b, t, m, d) => b.flute(t, m, d, .06, -.4),
  backing(b, t, c, i, spb, at) {
    if (i === 0) { b.drone(t, c.r, spb * 24, .03); b.timp(t, c.r, .24); b.frame(t, .3); }
    if (i === 12) { b.timp(t, c.r, .15); b.frame(t, .2); }
    if (i % 6 === 0) b.lute(t, i ? c.v[(i / 6) % 3] : c.r + 12, .2, i % 12 ? .3 : -.3, .5);
    if (i % 6 === 4) b.lute(t, c.v[(i >> 1) % 3], .1, .1, .35);
    if (at.second && i % 12 === 10) b.tabor(t, .045);
  },
}));
add('seaBoss', 1.3, make('줄을 당겨라', '선장 추랑이', 132, tune(24, 'Am G Am Em F C Dm E Am Am G G F Dm E E', [
  'A4:4 A4:2 C5:4 D5:2 E5:6 A5:6', 'G5:4 E5:2 D5:4 B4:2 D5:12', 'A4:4 A4:2 C5:4 E5:2 A5:6 B5:6', 'G5:4 F#5:2 E5:6 B4:12',
  'A5:4 G5:2 F5:4 C5:2 F5:6 A5:6', 'G5:4 E5:2 C5:6 E5:12', 'D5:4 E5:2 F5:4 D5:2 A5:6 F5:6', 'E5:6 G#5:6 B5:6 -:6',
  'C6:6 B5:4 A5:2 E5:6 A5:6', 'C6:4 D6:2 E6:6 C6:4 B5:2 A5:6', 'B5:6 D6:6 B5:4 A5:2 G5:6', 'D5:4 G5:2 B5:4 D6:2 G6:6 D6:6',
  'C6:6 A5:6 F5:6 A5:6', 'D6:4 C6:2 A5:4 F5:2 D5:12', 'E5:4 G#5:2 B5:4 D6:2 E6:6 B5:6', 'G#5:6 E5:6 -:6 E5:4 G#5:2',
]), {
  sing: (b, t, m, d) => { b.fiddle(t, m, d, .085, .1); if (d > .6) b.reed(t, m, d * .7, .045, -.3); },
  answer: (b, t, m, d) => b.fiddle(t, m, d, .035, -.45),
  backing(b, t, c, i, spb, at) {
    if (i === 0) { b.drone(t, c.r, spb * 24, .04); b.timp(t, c.r, .32); b.tabor(t, .11); }
    if (i % 6 === 0) { b.frame(t, i ? .24 : .42); b.lute(t, c.r + (i % 12 ? 19 : 12), .24, -.2, .4); }
    if (i % 6 === 4) strum(b, t, c, .06);
    if (i % 2 === 0) b.tamb(t, i % 6 ? .014 : .028);
    // 줄이 감기면 숌이 위로 치고 올라간다.
    const m = duel();
    if (m && (m.tug || m.open === 'feet') && i % 6 === 0) b.reed(t, c.v[(i / 6) % 3] + 12, spb * 4, m.open === 'feet' ? .085 : .05, .35);
    if (at.fill && i % 3 === 0) b.tabor(t, .05 + (i - 12) * .006);
  },
}));

// ---------- 5장 눈 감으셨습니다 (3/4) ----------
add('photoRoom', 1.6, make('커튼 뒤의 왈츠', '5장 방', 108, tune(12, 'Am Am Dm Am F C E Am C G F C Dm Am E Am', [
  'E5:6 D5:2 C5:4', 'A4:8 C5:4', 'F5:6 E5:2 D5:4', 'E5:12', 'A5:6 G5:2 F5:4', 'E5:8 G5:4', 'G#5:6 B5:2 E5:4', 'A5:8 -:4',
  'G5:4 C6:4 E6:4', 'D6:6 C6:2 B5:4', 'C6:4 A5:4 F5:4', 'G5:12', 'F5:4 A5:4 D6:4', 'C6:6 B5:2 A5:4', 'B5:4 G#5:4 E5:4', 'A5:8 -:4',
]), {
  sing: (b, t, m, d) => b.fiddle(t, m, d, .088, .1),
  answer: (b, t, m, d) => b.flute(t, m, d, .06, -.4),
  backing(b, t, c, i, spb, at) {
    if (i === 0) { b.lute(t, c.r + 12, .3, -.2, .5); b.frame(t, .24); b.drone(t, c.r, spb * 12, .012); }
    if (i === 4 || i === 8) strum(b, t, c, .085);
    if (at.second && i === 10) b.lute(t, c.v[1] + 12, .08, .4, .3);
    if (at.second && i === 8) b.tamb(t, .018);
  },
}));
add('photoBoss', 1.45, make('움직이면 흐려져', '사진사 추랑이', 96, tune(12, 'Dm Gm Dm A Dm Bb Gm A F C Gm Dm Bb Gm A A', [
  'D4:4 F4:4 A4:4', 'Bb4:6 A4:2 G4:4', 'F4:4 D4:4 A4:4', 'C#5:4 A4:4 -:4', 'D5:6 C5:2 A4:4', 'Bb4:4 D5:4 F5:4', 'G5:6 F5:2 D5:4', 'E5:4 C#5:4 -:4',
  'A5:6 G5:2 F5:4', 'G5:4 E5:4 C5:4', 'Bb4:4 D5:4 G5:4', 'F5:4 D5:4 -:4', 'F5:6 E5:2 D5:4', 'Bb5:4 A5:4 G5:4', 'A5:4 G5:2 E5:2 C#5:4', 'A4:8 -:4',
]), {
  // 셔터가 닫히기 직전에는 악단이 숨을 멈춘다.
  sing: (b, t, m, d) => { if (duel()?.quiet) return; b.fiddle(t, m, d, .085, .08); b.reed(t, m - 12, d * .8, .028, -.3); },
  answer: (b, t, m, d) => { if (!duel()?.quiet) b.lute(t, m, .1, -.45, .3); },
  backing(b, t, c, i, spb, at) {
    if (duel()?.quiet) return;
    if (at.n % 4 === 3 && i >= 8) return;
    if (at.n % 4 === 0 && i === 0) { c.v.forEach((m, k) => { b.fiddle(t + k * .018, m, spb * 1.4, .05, -.4 + k * .4); b.lute(t + k * .014, m + 12, .14, -.3 + k * .3, .2); }); }
    if (i === 0) { b.frame(t, .4); b.lute(t, c.r + 12, .28, -.2, .35); b.fiddle(t, c.r + 12, spb * 7.5, .036, -.25); }
    if (i === 4 || i === 8) { strum(b, t, c, .09); b.tabor(t, .05); }
    if (i % 4 === 2) b.lute(t, c.v[(i >> 2) % 3], .1, .35, .2);
    if (at.second && i % 4 === 0) b.tamb(t, .024);
  },
}));

// ---------- 6장 내일 (5/4 = 셋 더하기 둘) ----------
add('clockRoom', 1.5, make('다섯 걸음마다', '6장 방', 110, tune(20, 'Dm Am Bb F Gm Dm A Dm F C Dm Am Bb C Dm Dm', [
  'D5:4 A4:4 D5:4 F5:4 E5:4', 'E5:6 C5:2 A4:4 C5:8', 'D5:4 F5:4 Bb5:4 A5:4 F5:4', 'A5:8 G5:4 F5:8',
  'G5:4 D5:4 G5:4 Bb5:4 A5:4', 'A5:6 F5:2 D5:4 F5:8', 'E5:4 C#5:4 A4:4 E5:4 G5:4', 'F5:4 E5:4 D5:4 -:8',
  'C6:4 A5:4 F5:4 A5:4 C6:4', 'G5:6 A5:2 G5:4 E5:8', 'F5:4 A5:4 D6:4 C6:4 A5:4', 'C6:8 B5:4 A5:8',
  'Bb5:4 F5:4 D5:4 F5:4 Bb5:4', 'C6:4 G5:4 E5:4 G5:8', 'A5:6 G5:2 F5:4 E5:4 F5:4', 'D5:12 -:8',
]), {
  sing: (b, t, m, d) => { b.lute(t, m, .24, .2, .6); b.lute(t + .012, m + 12, .07, .35, .4); },
  answer: (b, t, m, d) => b.flute(t, m, d, .06, -.4),
  backing(b, t, c, i, spb, at) {
    if (i === 0) { b.fiddle(t, c.r + 12, spb * 19, .034, -.25); b.frame(t, .32); b.lute(t, c.r + 12, .24, -.25, .5); }
    if (i === 12) { b.frame(t, .22); b.lute(t, c.r + 19, .18, -.25, .45); }
    if (i === 4 || i === 8 || i === 16) b.lute(t, c.v[(i / 4) % 3], .11, -.4, .4);
    if (at.second && i % 4 === 2) b.tamb(t, .012);
  },
}));
add('clockBoss', 1.45, make('자정에 남은 두 사람', '시계공 추랑이', 110, tune(20, 'Dm Dm Bb A Gm Dm A Dm Dm F C Gm Bb Gm A Dm', [
  'D4:8 A4:4 F4:8', 'E4:4 F4:4 D4:4 A3:8', 'Bb3:8 D4:4 F4:8', 'E4:8 C#4:4 A3:8', 'G4:8 Bb4:4 D5:8', 'A4:8 F4:4 D4:8', 'C#4:4 E4:4 G4:4 Bb4:4 A4:4', 'D4:12 -:8',
  'D5:8 F5:4 A5:8', 'C5:8 A4:4 F4:8', 'E5:8 G5:4 C5:8', 'Bb4:4 A4:4 G4:4 D4:8', 'F5:8 D5:4 Bb4:8', 'G4:8 Bb4:4 G5:8', 'E5:4 C#5:4 A4:4 C#5:4 E5:4', 'D5:12 -:8',
]), {
  // 음 하나가 울리고, 조금 뒤 다른 악기가 짧게 대답한다. 끝이 가까우면 악기가 하나씩 빠진다.
  sing: (b, t, m, d) => {
    const thin = duel()?.thin || 0;
    if (thin >= 4) return;
    if (thin < 3) b.fiddle(t, m, d * .8, .092, -.15);
    b.lute(t + d * .5, m + 12, .2, .3, .5);
  },
  backing(b, t, c, i, spb, at) {
    const thin = duel()?.thin || 0;
    if (thin < 1) {
      if (i === 0) { b.frame(t, .42); b.timp(t, c.r, .16); }
      if (i === 12) b.frame(t, .3);
      if (at.second && (i === 6 || i === 18)) b.tabor(t, .05);
    }
    if (thin < 2) {
      if (i === 0) b.drone(t, c.r, spb * 20, .016);
      if (i === 4 || i === 8 || i === 16) b.lute(t, c.v[(i / 4) % 3], .13, -.4, .35);
      if (at.second && i % 4 === 2) b.tamb(t, .014);
    }
    // 끝까지 남는 것은 태엽 소리뿐이다.
    if (i % 4 === 0) b.tabor(t, thin ? .045 : .018);
  },
}));
})();
