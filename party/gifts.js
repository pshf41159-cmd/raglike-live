/* 일반 방에 들어가는 물건 열두 가지. 여러 개가 한꺼번에 있을 수 있다. 도움 물건은 라그에게만 듣고 망치에 맞지 않는다. 방해 물건에 닿은 몹은 기운이 난다. 라그의 화면에서만 돈다.
   물건마다 순서 함수 하나: 크게 예고 → 효과 → 치우기. 예고하는 동안 자리를 정하고 나면 라그를 따라가지 않는다.
   망치로 맞받으면 물건은 보낸 사람에게 돌아가고(returned), 관람석에서 벌어지는 일은 play.js와 gallery.js가 맡는다.
   방해로 라그의 마지막 체력은 깎지 않는다(stage.js의 bruise). */
(function () {
'use strict';
const D = window.PARTY_DATA, { N, GIFTS } = D, P = N.put, PAINT = window.PARTY_PAINT, Y = window.PARTY_GALLERY, { clamp } = window.PARTY_BODY;
const out3 = k => 1 - (1 - clamp(k, 0, 1)) ** 3;

/* kit: stage.js의 연장. on: say(보낸 것, 'say'|'back') 주인의 말, back(보낸 것, 화면 x, 방향) 관람석으로 돌아간다 */
function make(G, kit, on) {
  let live = [], bits = [], grip = null, harm = 0, fed = 0;      // live: 지금 방에 들어와 있는 물건들
  const { sfx, event, stop, flash, dust, num, shove, bruise, feed, target, small, rouse } = kit;
  const calm = () => G.state === 'play' && !kit.scene();
  const ready = () => kit.open() && !(G.clearTimer > 0);                 // 지금 라그에게 손댈 수 있는가
  const view = () => { const L = clamp(G.camX || 0, 0, Math.max(0, G.layout.width - 640)); return [L, L + 640]; };
  // 라그가 선 발판이면 그 발판에, 아니면 바닥에 놓인다
  function floorAt(x) { let y = N.floor; for (const [px, py, pw] of G.layout.plats || []) if (x > px + 8 && x < px + pw - 8 && py >= G.player.y - 6 && py < y) y = py; return y; }
  // 라그가 보는 쪽 앞. 화면 밖이면 등 뒤
  function ahead(c, far, edge) {
    const q = G.player, [L, R] = view(), x0 = q.x + q.facing * far, x = x0 > L + edge && x0 < R - edge ? x0 : clamp(q.x - q.facing * far, L + edge, R - edge);
    const free = x => !live.some(o => o !== c && o.o && !o.o.dead && !o.back && Math.abs(o.o.x - x) < 52);
    for (let i = 0; i < 9; i++) { const at = x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 56; if (at > L + edge && at < R - edge && free(at)) return at; }
    return x;
  }
  // 같은 물건이 이미 지나가는 중이면 반대쪽에서 온다
  const alt = c => live.some(o => o !== c && o.gift === c.gift && o.t < 160) ? -1 : 1;
  // 한 방에서 받는 피해와 회복은 어느 선을 넘으면 조금씩만
  const ouch = (n, x) => { n = harm >= N.hurtCap ? 1 : n; harm += n; bruise(n, x); }, give = n => { n = fed >= N.healCap ? 8 : n; fed += n; feed(n); };
  // 방해 물건은 몹 편이다. 닿은 몹은 회복하고 잠깐 빨라진다
  const cheer = (c, from, to, y, h = 60) => { for (const f of G.foes) if (!f.boss && f.x + f.w / 2 > from && f.x - f.w / 2 < to && f.y > y - h && f.y < y + 10) rouse(f, c); };
  const beside = (o, w, h) => { const q = G.player; return Math.abs(q.x - o.x) < w && q.y > o.y - h && q.y < o.y + 8; };
  const add = o => { o = Object.assign({ x: 0, y: 0, dir: 1, rot: 0, k: 1, alpha: 1, layer: 'back', t: 0, tall: 60 }, o); o.px = o.x; o.py = o.y; bits.push(o); return o; };
  const at = (o, x, y) => { o.x = o.px = x; o.y = o.py = y; };
  // 저절로 흘러가다 사라지는 그림. cells: [칸, 여기까지 머무는 틱]
  function film(sheet, cells, x, y, o = {}) { const end = cells[cells.length - 1][1]; return add({ sheet, cell: cells[0][0], x, y, layer: 'front', ...o, tick() { this.cell = (cells.find(q => this.t < q[1]) || cells[cells.length - 1])[0]; if (o.fade) this.alpha = Math.min(1, (end - this.t) / o.fade); return this.t < end; } }); }
  // 망치가 닿는 자리. low는 잡는 점에서 물건 밑까지
  function hit(c, o, w, h, low, run) { o.hit = target(w, h, dir => { if (c.o === o && !c.back) run(dir || G.player.facing); }); o.low = low; }

  // 예고가 끝나고 효과가 시작된다
  function go(c) { c.tell = false; }
  function* falling(o, y) { let v = 2; while (o.y < y) { v = Math.min(13, v + .62); o.y = Math.min(y, o.y + v); yield; } }
  function* hold(n, each) { for (let t = 0; t < n; t++) { each?.(t, t / n); yield; } }
  function land(o, cell, y) { o.cell = cell; at(o, o.x, y); o.shade = 0; sfx('drop', .7); dust(o.x, y, true); event('huntKick', { dir: 1, mass: .6, vertical: .7 }); }
  // 라그를 잠깐 붙든다(발이 얼거나 끌려간다). 회피하면 풀린다
  function hang(n, dir, speed) { shove(dir, speed * 6, 0); grip = { n, dir, push: speed * 6 }; }

  // ---------- 맞받았다: 물건이 보낸 사람에게 돌아간다 ----------
  function returned(c, dir, up = 0) {
    const o = c.o, [sheet, cell] = Y.FLY[c.gift];
    c.back = true; go(c);
    stop(6); flash(o.x, o.y - Math.min(40, o.tall * .5), dir); sfx('return', .75); event('huntKick', { dir, mass: 1, vertical: .6 }); G.debug.addTension(N.hype);
    on.say(c, 'back');
    c.run = (function* () {
      Object.assign(o, { hit: null, sheet, cell, draw: null, layer: 'front', shade: 0, clip: 0, dir, alpha: 1, k: 1 }); at(o, o.x, o.y - up);
      for (let t = 0, vy = -6.8; o.y < 376 && t < 90; t++) { vy += .6; o.y += vy; o.x += dir * 3.4; o.rot += dir * .3; yield; }
      o.dead = true; on.back(c, clamp(o.x - view()[0], 24, 616), dir);
    })();
  }

  // ---------- 물건 열두 가지 ----------
  // 긴 종이. 글은 어느 쪽으로 가든 바로 읽힌다
  function paper(c, x, y, o) {
    const d = o.dir;
    PAINT.stamp(c, 'big', 20, x - d * 240, y + 1, { dir: d }); PAINT.stamp(c, 'big', o.cell, x - d * 120, y + 1, { dir: d });
    PAINT.txt(c, '방송 언제 켜세요', x - d * 146, y - 7, 13.5, '#43384f', 'center', 0);
  }
  function freeze() {
    const q = G.player;
    hang(P.frozen, 1, 0);
    add({ sheet: 'box2', cell: 6, x: q.x, y: q.y + 2, layer: 'front', k: .92, tick() {
      if (this.cell === 6) { at(this, q.x, q.y + 2); if (!grip || this.t > P.frozen + 4) { this.cell = 7; this.t = 0; sfx('crack', .8); } return true; }
      this.alpha = 1 - this.t / 18; return this.t < 18;
    } });
  }
  function refill() { const q = G.player; q.skillCd = {}; q.dashCd = 0; sfx('catch'); num('기술 준비', q.x, q.y - 62, '#9ff0d0'); }
  // 찰칵. 렌즈 앞의 졸개가 뛰던 자세로 언다. 빛은 터지지 않는다
  function shoot(o, dir) { event('shutter'); for (const f of G.foes) if (small(f) && (f.x - o.x) * dir > 0 && (f.x - o.x) * dir < 380) { f.iceT = P.photo; f.vx = 0; num('찰칵', f.x, f.y - f.h - 12, '#aef7e6'); } }
  const RUN = {
    // 손가락부터 올라와 활짝 편다. 손바닥으로 뛰어들면 오던 쪽으로 튕기고, 넘어가면 그만이다
    *palm(c) {
      const q = G.player, x = ahead(c, 132, 60), y = floorAt(x), face = Math.sign(q.x - x) || -q.facing;
      const o = c.o = add({ sheet: 'props1', cell: 0, x, y: y + 66, dir: face, clip: y + 2, tall: 64 });
      hit(c, o, 48, 60, 0, dir => returned(c, dir, 30)); o.base = y; sfx('reach', .8);
      yield* hold(56, t => { o.y = y + 66 * (1 - out3(t / 44)); o.rot = Math.sin(t * .4) * .07 * (1 - t / 56); });
      go(c); sfx('push', .5);
      for (let t = 0, slap = 0; t < P.palm; t++) {
        const dx = (q.x - x) * face;
        cheer(c, x - 30, x + 30, y);
        if (!slap && kit.steady <= 0 && ready() && dx > 2 && dx < 30 && q.y > y - 54 && q.y < y + 8) { slap = 18; shove(face, 63, 3); sfx('smack', .9); flash(q.x, q.y - 24, face); }
        if (slap > 0) { slap--; o.cell = slap > 13 ? 1 : 2; at(o, x - face * 16, y - 26); o.rot = 0; if (!slap) { o.cell = 0; at(o, x, y); } } else o.rot = face * .1 + Math.sin(t * .13) * .05;
        yield;
      }
      yield* hold(22, t => { o.y = y + 66 * out3(t / 22); });
    },
    // 가장자리에서 말린 끝을 펴고, 살짝 물러났다가 바닥을 쓸고 간다
    *letter(c) {
      const q = G.player, [L, R] = view(), d = (q.x - L > R - q.x ? 1 : -1) * alt(c), from = d > 0 ? L : R, to = d > 0 ? R : L, y = N.floor;
      const o = c.o = add({ x: from, y, dir: d, cell: 16, layer: 'front', draw: paper, tall: 44, hx: -d * 28 });
      hit(c, o, 62, 46, 0, dir => returned(c, dir, 22)); sfx('paper', .9);
      yield* hold(58, t => { o.x = from + d * (78 * out3(t / 26) + Math.sin(t * .3) * 2 - Math.max(0, t - 42) * 1.7); });
      go(c); sfx('slide', .6);
      for (let t = 0, hurt = false; (o.x - d * 240 - to) * d < 0; t++) {
        o.x += d * Math.min(6.6, 2 + t * .5); o.cell = 17 + Math.floor(t / 5) % 2; cheer(c, Math.min(o.x, o.x - d * 236), Math.max(o.x, o.x - d * 236), y, 24);
        if (!hurt && ready() && (o.x - q.x) * d > -9 && (o.x - q.x) * d < 236 && q.y > y - 18) { hurt = true; ouch(P.letter, q.x - d * 20); }
        yield;
      }
    },
    // 갈퀴가 라그 너머까지 뻗었다가 접힌다. 끝에 걸리면 벽 쪽으로 끌려간다. 자루 안쪽으로 파고들면 헛친다
    *rake(c) {
      const q = G.player, [L, R] = view(), d = q.x - L < R - q.x ? 1 : -1, from = d > 0 ? L : R;
      let y = floorAt(q.x);
      const o = c.o = add({ sheet: 'stick', cell: 4, x: from, y: y - 16, dir: d, k: 1.5, layer: 'front', tall: 46 });
      sfx('aim', .7);
      yield* hold(34, t => { o.x = from + d * (t < 20 ? -40 + 46 * out3(t / 16) : 6 - (t - 20) * 3.4); });
      y = floorAt(q.x);
      const tip = clamp(q.x + d * 24, L + 76, R - 76), k = clamp((Math.abs(tip - from) + 24) / 179, .92, 1.85), end = tip - d * 179 * k;
      Object.assign(o, { cell: 1, k }); at(o, end - d * 190, y - 16); o.tag = tip; sfx('reach');
      yield* hold(11, t => { o.x = end - d * 190 * (1 - out3((t + 1) / 10)); o.cell = t < 6 ? 1 : 2; });
      hit(c, o, 52, 48, 16, dir => returned(c, dir, 6)); o.hx = tip - end; o.cell = 2; at(o, end, y - 16);
      yield* hold(24, t => { o.rot = Math.sin(t * .5) * .012; });
      go(c); o.cell = 3; o.hit = null; sfx('fold', .8); cheer(c, tip - 30, tip + 30, y);
      const caught = kit.steady <= 0 && ready() && (q.x - tip) * d > -38 && (q.x - tip) * d < 13 && Math.abs(q.y - y) < 30;
      if (caught) { hang(20, -d, 6.2); sfx('smack', .7); stop(3); }
      yield* hold(20, () => { if (!caught || grip) o.x -= d * 6.2; });
      yield* hold(20, t => { o.cell = t < 6 ? 3 : 4; o.x -= d * (6 + t * 1.6); });
    },
    // 머리 위에서 인쇄면을 아래로 돌리고, 그림자가 멎은 자리에 내리찍는다
    *stamp(c) {
      const q = G.player, o = c.o = add({ sheet: 'big', cell: 0, x: q.x, y: -70, layer: 'front', tall: 54, shade: 84 });
      hit(c, o, 90, 96, 43, dir => returned(c, dir, o.low ? 0 : 44)); sfx('aim', .8);
      yield* hold(44, t => { o.x += (q.x - o.x) * .15; o.y += (floorAt(o.x) - 146 - o.y) * .13; o.cell = t < 18 ? 0 : t < 28 ? 1 : 2; });
      const y = floorAt(o.x), top = o.y;
      yield* hold(27, t => { o.y = top - 17 * out3(t / 20); });
      o.cell = 3; o.low = 0; at(o, o.x, o.y + 43);
      for (let v = 9; o.y < y;) { v += 3.4; o.y = Math.min(y, o.y + v); yield; }
      go(c); cheer(c, o.x - 46, o.x + 46, y); o.shade = 0; sfx('stamp'); stop(3); dust(o.x - 34, y, true); dust(o.x + 34, y, true); event('huntKick', { dir: 1, mass: 1.2, vertical: 1.1 });
      if (ready() && beside({ x: o.x, y }, 43, 46)) ouch(P.stamp, o.x);
      add({ x: o.x, y, draw(cx, x, fy, m) { cx.save(); cx.globalAlpha *= Math.min(1, (430 - m.t) / 30); cx.translate(x, fy + 3); cx.scale(1, .5); PAINT.txt(cx, '부재', 0, 0, 27, '#ff7a72', 'center', .2); cx.restore(); }, tick() { return this.t < 430; } });
      yield* hold(18, () => { o.cell = 4; });
      yield* hold(18, t => { o.cell = 5; o.y = y - t * 2.2; });
      o.hit = null; o.cell = 2; at(o, o.x, o.y - 43);
      yield* hold(24, t => { o.y -= 4 + t; });
    },
    // 병 입구가 라그 쪽을 본다. 물이 나오면 멈춰도 쭉 간다. 병 밑으로 돌아서면 마른 땅이다
    *flood(c) {
      const q = G.player, x = ahead(c, 156, 74), y = N.floor, d = Math.sign(q.x - x) || -q.facing, o = c.o = add({ sheet: 'big', cell: 8, x, y: -10, dir: d, tall: 106, shade: 64 }); let wet = null;
      yield* falling(o, y); land(o, 8, y);
      hit(c, o, 66, 88, 0, dir => returned(c, dir, 6));
      yield* hold(14); o.cell = 9; o.tall = 98; sfx('scrape', .6);
      yield* hold(26); o.cell = 10; o.tall = 66; sfx('lid', .8);
      yield* hold(24);
      go(c); o.hit = null; sfx('pour');
      wet = c.wet = { x: x + d * 56, d, y, t: 0, long: 0 };
      yield* hold(48, t => { o.cell = 11 + Math.floor(t / 6) % 2; wet.long = 320 * out3((t + 1) / 40); });
      o.cell = 13; o.tall = 50;
      yield* hold(40, t => { o.alpha = 1 - Math.max(0, t - 16) / 24; });
      o.dead = true;
      while (wet.t < P.wet) { const to = wet.x + d * wet.long; cheer(c, Math.min(wet.x, to), Math.max(wet.x, to), y, 20); yield; }
      c.wet = null;
    },
    // 상자 귀가 벌어지는 동안 멀어지면 된다
    *frost(c) {
      const x = ahead(c, 62, 46), y = floorAt(x), o = c.o = add({ sheet: 'box2', cell: 0, x, y: -40, tall: 48, shade: 54 });
      yield* falling(o, y - 28); land(o, 1, y); o.tall = 70;
      hit(c, o, 60, 58, 0, dir => returned(c, dir, 30));
      yield* hold(14); o.cell = 2; sfx('crack', .4);
      yield* hold(26); o.cell = 3; sfx('lid', .5);
      yield* hold(28, t => { o.x = x + (t > 12 ? Math.sin(t * 1.9) * 1.3 : 0); });
      go(c); o.hit = null; o.x = x; o.cell = 4; sfx('freeze'); cheer(c, x - 62, x + 62, y);
      for (let t = 0, got = false; t < 52; t++) { o.cell = 4 + Math.floor(t / 7) % 2; if (!got && t < 16 && kit.steady <= 0 && ready() && beside({ x, y }, 62, 54)) { got = true; freeze(); } o.alpha = Math.min(1, (52 - t) / 14); yield; }
    },
    // 옆이 불룩거리다 뚜껑이 들린다. 그때까지 안 치면 단단한 추랑이가 나온다
    *crate(c) {
      const q = G.player, x = ahead(c, 150, 60), y = N.floor, lean = Math.sign(q.x - x) || 1, o = c.o = add({ sheet: 'box2', cell: 16, x, y: -40, tall: 48, shade: 62, k: 1.15 });
      yield* falling(o, y - 32); land(o, 17, y); o.tall = 74;
      hit(c, o, 74, 64, 0, dir => returned(c, dir, 34));
      for (let t = 0, was = 0; t < 86; t++) { const side = Math.floor(t / (t < 48 ? 13 : 7)) % 2; if (side !== was) { was = side; sfx('bulge', t < 48 ? .5 : .75); } o.cell = 17 + side; yield; }
      o.cell = lean > 0 ? 18 : 17; yield* hold(8);
      o.cell = 19; sfx('lid'); yield* hold(32);
      go(c); o.hit = null; o.cell = 21; sfx('open'); dust(x, y, true); event('huntKick', { dir: lean, mass: 1, vertical: .8 });
      const f = c.foe = G.debug.spawnFoe('runner', x, y);
      G.debug.makeElite(f); f.t = 14; f.dir = lean;
      yield* hold(54, t => { o.alpha = Math.min(1, (54 - t) / 18); });
      o.dead = true;
      for (let t = 0; t < P.foe && f.hp > 0 && G.foes.includes(f); t++) yield;
      if (f.hp > 0 && G.foes.includes(f)) { sfx('lid', .8); film('box2', [[19, 14], [20, 60]], f.x, f.y, { fade: 16, k: 1.15 }); Object.assign(f, { hp: 0, state: 'down', t: 1, gone: true, vx: 0 }); }      // 싸움이 길어지면 상자를 들고 물러난다
      c.foe = null;
    },
    // 심지가 짧아지며 상자 옆판이 벌어진다
    *bomb(c) {
      const x = ahead(c, 54, 50), y = floorAt(x), o = c.o = add({ sheet: 'box2', cell: 8, x, y: -40, tall: 56, shade: 56 });
      yield* falling(o, y - 26); land(o, 9, y); o.tall = 74; sfx('fuse', .9);
      hit(c, o, 60, 58, 0, dir => returned(c, dir, 28));
      yield* hold(42); o.cell = 10;
      yield* hold(36, t => { o.x = x + (t % 12 < 2 ? 1 : 0); }); o.cell = 11; o.tall = 62; sfx('fuse', .7);
      yield* hold(30, t => { o.x = x + Math.sin(t * 2.3) * (1 + t * .05); });
      go(c); o.dead = true; sfx('bang'); stop(4); event('huntKick', { dir: 1, mass: 1.5, vertical: 1.3 });
      film('burst', [[0, 3], [1, 8], [2, 14], [3, 22], [4, 30], [5, 40]], x, y + 2, { k: 1.12 }); film('box2', [[13, 150]], x, y, { fade: 40, layer: 'back' });
      const inside = (tx, ty, r) => Math.hypot(tx - x, ty - (y - 24)) < r;
      if (ready() && inside(G.player.x, G.player.y - 20, 86)) ouch(P.bomb, x);
      for (const f of G.foes) if (!f.boss && inside(f.x, f.y - f.h / 2, 100)) rouse(f, c);
      yield* hold(40);
    },
    // 옆에서 목을 까딱이다 구른다. 라그만 마신다. 몹은 그냥 지나친다
    *water(c) {
      const q = G.player, [L, R] = view(), d = q.x - L > R - q.x ? 1 : -1, y = N.floor, o = c.o = add({ sheet: 'bottle', cell: 1, x: (d > 0 ? L : R) + d * 26, y, dir: d, k: 1.5, tall: 30 });
      sfx('aim', .5);
      yield* hold(50, t => { o.rot = Math.sin(t * .36) * .16; });
      go(c); o.rot = 0; sfx('slide', .5);
      for (let t = 0, roll = 0; o.x > L - 30 && o.x < R + 30 && t < 420; t++) {
        o.x += d * 2.75; roll += 2.75; o.cell = 1 + Math.floor(roll / 10) % 4;
        if (calm() && !q.hidden && q.hp < q.max && beside(o, 24, 34)) { give(P.water); sfx('catch'); o.cell = 5; break; }
        yield;
      }
      o.hit = null;
      yield* hold(34, t => { o.alpha = 1 - t / 34; });
    },
    // 열려 있을 때 지나가면 쉬던 기술이 다시 준비된다
    *meal(c) {
      const q = G.player, x = ahead(c, 118, 50), y = floorAt(x), o = c.o = add({ sheet: 'props2', cell: 8, x, y: -10, tall: 44, shade: 44 });
      yield* falling(o, y); land(o, 8, y);
      yield* hold(24, t => { o.rot = Math.sin(t * .8) * .05; });
      o.rot = 0; o.cell = 9; sfx('lid'); go(c);
      let eaten = false;
      for (let t = 0; t < 310 && !eaten; t++) { o.cell = t < 280 ? 9 : 14; if (t === 280) sfx('lid', .4); if (t < 280 && calm() && !q.hidden && q.onGround && beside(o, 30, 14)) { eaten = true; refill(); } yield; }
      o.hit = null;
      if (eaten) { o.cell = 10; yield* hold(12); o.cell = 11; }
      yield* hold(36, t => { o.alpha = Math.min(1, (36 - t) / 16); });
    },
    // 라그 앞에 떠서 바닥 면으로 막는다. 세 번 받아내면 떨어진다
    *pail(c) {
      const q = G.player, o = c.o = add({ sheet: 'props2', cell: 5, x: q.x + q.facing * 38, y: q.y - 170, dir: q.facing, layer: 'front', tall: 34 });
      sfx('aim', .5);
      yield* hold(48, t => { o.x += (q.x + q.facing * 38 - o.x) * .14; o.y += (q.y - 22 - o.y) * .09; if (t > 34) { o.cell = 0; o.dir = q.facing; } });
      go(c); sfx('swap', .7);
      Object.assign(o, { side: q.facing, block: 3, shake: 0 });
      for (let t = 0, turn = 0; t < P.pail && o.block > 0; t++) {
        turn = q.facing !== o.side ? turn + 1 : 0;
        if (turn > 14) o.side = q.facing;
        o.dir = o.side; o.x += (q.x + o.side * 38 - o.x) * .3; o.y += (q.y - 22 + Math.sin(t * .1) * 2.4 - o.y) * .3;
        o.shake *= .84; o.rot = Math.sin(t * 1.7) * .3 * o.shake;
        for (const s of G.shots) if (!s.friendly && s.life > 0 && Math.abs(s.x - o.x) < 24 && Math.abs(s.y - o.y) < 34 && s.vx * o.side < 0) { s.life = 0; clang(o); break; }
        yield;
      }
      o.hit = null; o.side = 0; sfx('drop', .7);
      yield* hold(24, t => { o.y += t * .7; o.rot += .2; });
    },
    // 라그 곁에서 렌즈를 길게 빼며 초점을 맞춘다. 찰칵 하면 앞의 적이 언다
    *photo(c) {
      const q = G.player, side = q.facing, o = c.o = add({ sheet: 'props2', cell: 16, x: q.x - side * 46, y: q.y - 130, dir: side, layer: 'front', tall: 34 });
      sfx('lens', .8);
      yield* hold(76, t => { if (t < 40) { o.x += (q.x - side * 46 - o.x) * .16; o.y += (q.y - 36 - o.y) * .12; } o.cell = t < 26 ? 16 : t < 52 ? 17 : 18; if (t === 26 || t === 52) sfx('lens', .5); });
      go(c); o.hit = null; shoot(o, side); o.cell = 19;
      yield* hold(9); o.cell = 21;
      yield* hold(26); add({ sheet: 'props2', cell: 22, x: o.x + side * 18, y: o.y + 12, layer: 'front', tick() { this.y += .7; this.x += Math.sin(this.t * .16) * .8; this.rot = Math.sin(this.t * .16) * .4; this.alpha = Math.min(1, (60 - this.t) / 18); return this.t < 60; } });
      yield* hold(22, t => { o.alpha = 1 - t / 22; });
    },
  };
  function clang(o) { o.block--; o.shake = 1; event('clank'); flash(o.x + o.side * 12, o.y, -o.side); stop(3); }
  // ---------- 바깥에서 부르는 것 ----------
  const MOST = { rake: 1, frost: 1, pail: 1, flood: 2, photo: 2 };       // 같은 물건이 한꺼번에 있을 수 있는 수. 나머지는 셋
  // 지금 더 들어갈 자리가 있는가. mighty는 신의 손
  function roomFor(gift, mighty) {
    if (mighty) return live.length < 16;
    const side = GIFTS[gift].side;
    return live.filter(c => c.gift === gift).length < (MOST[gift] || 3) && live.filter(c => c.side === side && c.t < 260).length < 6;
  }
  function start(gift, no, name) { const c = { gift, no, row: { gift, who: [no] }, name, side: GIFTS[gift].side, tell: true, back: false, t: 0, o: null, foe: null, wet: null, run: null }; c.run = RUN[gift](c); live.push(c); }
  const fadeOut = o => { o.hit = null; o.tick = function () { this.alpha -= .08; return this.alpha > 0; }; };
  function finish(c) { live = live.filter(o => o !== c); const o = c.o; if (!o) return; if (!o.dead && o.alpha > 0 && !c.back) fadeOut(o); else o.dead = true; }
  function tick() {
    for (const o of bits) { o.px = o.x; o.py = o.y; o.t++; }
    if (grip) { const r = G.player.recoil; if (!r || !calm() || --grip.n <= 0) { if (r) r.lock = 0; grip = null; } else Object.assign(r, { t: 12, lock: 2, dir: grip.dir, push: grip.push }); }
    for (const c of live.slice()) {
      if (c.wet) c.wet.t++;
      if (++c.t === 14) on.say(c, 'say');
      const run = c.run;
      if (run.next().done && c.run === run) finish(c);
    }
    const mine = new Set(live.map(c => c.o));
    bits = bits.filter(o => !o.dead && (!o.tick || mine.has(o) || o.tick() !== false));
    for (const { o } of live) if (o?.hit) { o.hit.x = o.x + (o.hx || 0); o.hit.y = o.base ?? o.y + (o.low || 0); }
  }
  // 방이 바뀌거나 끝났다. 예고만 하던 것은 돌려준다: [[물건, 보낸 사람]]
  function cancel(fade) {
    const undone = live.filter(c => c.tell && !c.back).map(c => [c.gift, c.no]);
    live = []; grip = null;
    if (!fade) bits = []; else for (const o of bits) { o.hit = null; if (!o.tick) fadeOut(o); }
    return undone;
  }
  const hittable = () => live.filter(c => c.o?.hit && !c.back && !c.o.dead).map(c => c.o.hit);
  return {
    start, tick, cancel, roomFor,
    fresh() { harm = fed = 0; },
    near(foes) { const l = hittable(); return l.length ? foes.concat(l) : foes; },
    stomp(feet) { const f = hittable().find(f => kit.over(feet, { x: f.x - f.w / 2, y: f.y - f.h, w: f.w, h: f.h })); if (!f) return false; f.liveHit(f, 0, Math.sign(f.x - G.player.x)); return true; },
    quake(x, y, r) { for (const f of hittable()) if (Math.hypot(clamp(x, f.x - f.w / 2, f.x + f.w / 2) - x, clamp(y, f.y - f.h, f.y) - y) < r) f.liveHit(f, 0, Math.sign(f.x - x)); },
    // 양동이가 막거나, 상자에서 나온 추랑이가 때렸다(정해진 만큼만 아프다)
    guard(amount, fromX, source) {
      const q = G.player;
      for (const c of live) {
        const o = c.o;
        if (c.gift === 'pail' && o?.side && o.block > 0 && (Math.sign(fromX - q.x) || q.facing) === o.side) { clang(o); q.invuln = Math.max(q.invuln, 36); return true; }
        if (c.foe && source === c.foe) { ouch(Math.min(12, Math.round(amount)), fromX); return true; }
      }
      return false;
    },
    draw(c, part, k) {
      if (!bits.length && !live.length || kit.scene()) return;
      if (part === 'back') {
        for (const { wet: w } of live) if (w && w.long > 4) {
          const left = w.d > 0 ? w.x : w.x - w.long;
          c.save(); c.beginPath(); c.rect(left, w.y - 30, w.long, 50); c.clip();
          PAINT.stamp(c, 'puddle', Math.floor(w.t / 9) % 3, w.x + w.d * 160, w.y + 3, { alpha: Math.min(1, (P.wet - w.t) / 40) }); c.restore();
        }
        for (const o of bits) if (o.shade) { const y = floorAt(o.x); window.WILDS_HUNT_VIEW?.groundShadow(c, o.x, y, o.shade, Math.max(0, (y - o.y) * .35)); }
      }
      for (const o of bits) {
        if (o.layer !== part) continue;
        const x = o.px + (o.x - o.px) * k, y = o.py + (o.y - o.py) * k;
        if (o.clip) { c.save(); c.beginPath(); c.rect(x - 90, 0, 180, o.clip); c.clip(); }
        if (o.draw) o.draw(c, x, y, o); else PAINT.stamp(c, o.sheet, o.cell, x, y, { rot: o.rot, dir: o.dir, alpha: o.alpha, k: o.k });
        if (o.clip) c.restore();
      }
      // 누가 보냈는지는 물건 위에 붙는다
      if (part === 'front') for (const g of live) { const o = g.o; if (!o || o.dead || g.back || !g.tell && g.t > 260) continue; const [L, R] = view(); PAINT.tag(c, g.name, g.side, clamp(o.tag ?? o.x + (o.hx || 0), L + 50, R - 50), Math.max(20, Math.min(o.y, o.base ?? 1e9) - o.tall - 7), 8.4); }
    },
    get now() { return live; },
    // 젖은 바닥 위에 서 있는가
    get slick() { const q = G.player; return live.some(({ wet }) => !!wet && wet.t < P.wet - 20 && q.y > wet.y - 3 && (q.x - wet.x) * wet.d > 0 && (q.x - wet.x) * wet.d < wet.long); },
  };
}
window.PARTY_GIFTS = { make };
})();
