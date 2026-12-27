/* 추랑이 몸의 움직임. 시청자 화면과 라그 화면이 같은 규칙으로 걷고 뛰어야 자리가 어긋나지 않는다.
   몸: {x, y, vx, vy, dir, ground, roll}, 방: {width, plats:[[x, y, 폭]], floor, pad(양쪽 벽에서 띄울 만큼)} */
(function () {
'use strict';
const { N, OVER } = window.PARTY_DATA;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const born = (x, y, dir = 1) => ({ x, y, vx: 0, vy: 0, dir, ground: false, roll: 0 });
function fall(b, room, drop) {
  b.vy = Math.min(b.vy + N.gravity, N.fall);
  const edge = N.w / 2 + (room.pad || 0);
  b.x = clamp(b.x + b.vx, edge, room.width - edge);
  const was = b.y;
  b.y += b.vy; b.ground = false;
  if (b.vy >= 0 && !drop) for (const [px, py, pw] of room.plats) if (was <= py + .01 && b.y >= py && b.x + 10 > px && b.x - 10 < px + pw) { b.y = py; b.vy = 0; b.ground = true; break; }
  if (b.y >= room.floor) { b.y = room.floor; b.vy = 0; b.ground = true; }
}
// keys: left, right, jump(누른 순간), drop(발판에서 내려가기)
function walk(b, keys, room) {
  const want = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), top = N.walk * (room.pace || 1) * (b.slow ? .45 : 1), was = b.x;
  if (want) b.dir = want;
  // 쿠션에서 튕겨 나온 기세. 잠깐은 방향 단추보다 이 힘이 세다
  if (b.fling > 0) { b.fling--; b.vx = b.vx * .985 + (want * b.vx < 0 ? want * .2 : 0); }
  else b.vx += clamp(want * top - b.vx, b.ground ? -.6 : -.34, b.ground ? .6 : .34);
  const through = keys.drop && b.ground && b.y < room.floor - 1;
  if (keys.jump && b.ground && !through) { b.vy = -N.jump * (room.leap || 1); b.ground = false; }
  fall(b, room, through);
  b.roll = b.ground && Math.abs(b.vx) > .5 ? b.roll + Math.abs(b.x - was) / (room.pace || 1) : 0;
}
// 걷고 뛰는 자세. 옷 시트의 칸 번호
function cell(b, t) {
  if (!b.ground) return b.vy < -6 ? 16 : b.vy < -1.6 ? 17 : b.vy < 2 ? 18 : 19;
  if (Math.abs(b.vx) > .5) return 8 + Math.floor(b.roll / 9.5) % 6;
  const k = t % 226;
  return k > 217 ? 3 : [0, 1, 2, 1][Math.floor(t / 15) % 4];
}
// 감정 표현 넷. n은 1부터, 0이면 없음
const emote = (n, t) => n === 1 ? 4 + Math.floor(t / 11) % 2 : n === 2 ? 6 + Math.floor(t / 9) % 2 : n === 3 ? (t < 10 ? 28 : Math.floor(t / 70) % 3 === 2 ? 31 : 38) : n === 4 ? (t < 8 ? 16 : Math.floor(t / 90) % 4 === 3 ? 15 : 14) : 0;
const lasts = n => (n === 1 ? 88 : n === 2 ? 90 : 1e9);
// 물건을 머리 위로 드는 자세와 소품
function raise(item, t) { const [sheet, i, dx, dy] = OVER[item], k = Math.min(1, (t + 2) / 9); return [t < 6 ? 32 : t % 46 > 37 ? 34 : 33, [[sheet, i, dx, dy * (.5 + .5 * k), 0, 0, 1]]]; }
window.PARTY_BODY = { raise, born, fall, walk, cell, emote, lasts, clamp };
})();
