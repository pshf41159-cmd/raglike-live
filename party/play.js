/* 관람석에서 벌어지는 일. 놀이 셋(꼬리 배송, 라그 발밑에 집합, 반품 사절), 떨어지는 반송품과 그 주인, 층간 소음, 단골 자리,
   대기실의 상자 밀기, 무대에서 넘어온 빈 통. 라그의 화면에서만 계산하고 시청자에게는 자리와 결과만 알려 준다. */
(function () {
'use strict';
const D = window.PARTY_DATA, { N, TEXT: T, GAMES, fill } = D, S = N.strip, Y = window.PARTY_GALLERY, { clamp } = window.PARTY_BODY, { W, TOP, FLOOR, LEFT, RIGHT, SEAT, HEAD, BOX } = Y;
// 돌아온 물건마다 주인에게 벌어지는 일(gallery.js의 몸짓)
const FATE = { palm: 'gloved', letter: 'rolled', rake: 'dragged', stamp: 'stamped', flood: 'slide', frost: 'frozen', crate: 'boxed', bomb: 'shot', water: 'mill', meal: 'fed', pail: 'flung', photo: 'posed' };
const ORDER = Object.keys(GAMES);

/* on: list() 관람석에 있는 사람들, byNo(번호), act(사람, 몸짓, {dir, v}), sfx(이름, 크기), note(글), fall(물건, x, 사람) 반송품을 떨어뜨린다,
   wear(사람, 'bucket'|'box'|''), prize(사람, 'ribbon'|'mat'|'bucket'), rag() 라그가 어디서 무엇을 하는가, game(놀이) 놀이가 바뀌었다 */
function make(on) {
  let toys = [], box = null, game = null, gap = 160, next = 0, jobs = [], poundAt = 999, quietAt = 9999, side = 1, mode = 'lobby';
  let seats = Array.from({ length: 12 }, () => new Map()), names = [];
  const free = g => !Y.hard(g.p) && !g.p.hide, later = (n, run) => jobs.push({ n, run }), here = g => on.byNo(g.no) === g && !g.on;
  const far = (g, x) => Math.abs(g.p.b.x - x);

  // ---------- 떨어지는 반송품 ----------
  // 보낸 팀의 맨 앞사람이 정통으로 맞고, 같이 시킨 사람들은 붙은 순서대로 넘어진다. 곁에서 손을 흔들던 사람이 있으면 대신 맞는다
  function back(sent, x, dir) {
    const who = sent.row.who.map(on.byNo).filter(g => g && !g.on), first = who[0];
    side = dir;
    if (!first) return;
    const stand = on.list().filter(g => !who.includes(g) && g.p.emote === 1 && free(g) && far(g, first.p.b.x) < 60).sort((a, b) => far(a, first.p.b.x) - far(b, first.p.b.x))[0], hit = stand || first;
    on.fall(sent.gift, x, hit); on.note(fill(stand ? T.standIn : T.returned, { 이름: hit.name }));
    if (who.length > 1) later(12, () => on.note(T.together));
    later(Y.FALL, () => {
      if (!here(hit)) return;
      const n = FATE[sent.gift], b = hit.p.b, going = Math.abs(b.vx) > .8 ? Math.sign(b.vx) : 0;
      on.sfx('bonk', .8); on.act(hit, n, { dir: n === 'frozen' || n === 'posed' ? going || dir : n === 'dragged' ? -going || dir : dir, v: Math.abs(b.vx) }); count(hit);
    });
    who.slice(1).forEach((g, i) => later(Y.FALL + 14 * (i + 1), () => { if (here(g)) on.act(g, 'trip', { dir: Math.abs(g.p.b.vx) > .8 ? Math.sign(g.p.b.vx) : g.p.b.dir, v: Math.abs(g.p.b.vx) }); }));
  }
  // 단골 자리: 반송을 가장 자주 맞은 등받이에 이름이 붙는다
  function count(g) { const m = seats[clamp(Math.floor(g.p.b.x / SEAT), 0, 11)]; m.set(g.no, { name: g.name, n: (m.get(g.no)?.n || 0) + 1 }); label(true); }
  function label(tell) { const was = new Map(names); names = seats.flatMap((m, i) => { const all = [...m.values()], top = Math.max(0, ...all.map(o => o.n)); return top < 2 ? [] : [[i, all.filter(o => o.n === top).slice(0, 2).map(o => o.name).join(' · ')]]; }); if (tell) for (const [i, s] of names) if (was.get(i) !== s) on.note(fill(s.includes(' · ') ? T.shareSeat : T.regular, { 이름: s, 명단: s })); }

  // ---------- 층간 소음: 라그가 맨바닥을 치면 바로 밑에 발을 붙인 사람만 엉덩방아 ----------
  function pound(x) {
    if (poundAt < 66 || mode !== 'room' && mode !== 'stage') return;
    poundAt = 0; on.sfx('floor', .8); on.jolt(x);
    const down = on.list().filter(g => free(g) && g.p.b.ground && far(g, x) < 34);
    for (const g of down) on.act(g, 'thud', { v: 0 });
    if (down.length && quietAt > 1500) { quietAt = 0; on.note(T.quietPlease); }
  }

  // ---------- 놀이 ----------
  const START = {
    tail: () => ({ lid: { x: 140 + Math.random() * 360, y: TOP - 24, vy: 0 }, holder: 0, wall: 0 }),
    seat: () => ({ mat: { x: W / 2, s: 0, t: 0 } }),
    pail: () => ({ pail: null, wait: 20, worn: 0 }),
  };
  function open(id) { game = { id, t: 0, ...START[id]() }; on.game(id); }
  function stop() { if (game?.worn) { const g = on.byNo(game.worn); if (g) on.wear(g, ''); } game = null; gap = S.gap; on.game(''); }
  const holder = () => { const g = game?.holder && on.byNo(game.holder); return g && !g.on ? g : null; };
  function give(g, quiet) { game.holder = g.no; game.lid = null; if (!game.wall) game.wall = g.p.b.x < W / 2 ? 1 : -1; if (!quiet) on.sfx('swap', .7); on.changed(); }
  const TICK = {
    tail(list) {
      const g = holder(), o = game.lid;
      if (g) { game.at = g.p.b.x; return; }
      if (game.holder) { game.holder = 0; game.lid = { x: game.at || W / 2, y: FLOOR - 40, vy: -2 }; on.changed(); return; }       // 쓰고 있던 사람이 나갔다
      o.vy = Math.min(4, o.vy + .16); o.y = Math.min(FLOOR - 12, o.y + o.vy);
      const near = list.filter(g => free(g) && far(g, o.x) < 22 && Math.abs(g.p.b.y - HEAD * .6 - o.y) < 34).sort((a, b) => far(a, o.x) - far(b, o.x))[0];
      if (near) { give(near, true); on.sfx('catch', .7); on.note(fill(T.ribbon, { 이름: near.name })); }
    },
    // 라그가 뜨면 방석이 따라가고, 내려오기 시작하면 멎는다. 잠시 뒤 그 자리에 앉아 있던 사람이 방석째 납작해진다
    seat(list) {
      const m = game.mat, r = on.rag();
      m.t++;
      if (m.s === 0) {
        m.x += (clamp(r.x, 44, W - 44) - m.x) * (r.air > 2 ? .34 : .07);
        if (m.t > 50 && r.air > 7 && r.vy > 0 || m.t > 300 && r.raised) Object.assign(m, { s: 1, t: 0 });
      } else if (m.s === 1) {
        if (m.t < 76) return;
        Object.assign(m, { s: 3, t: 0 }); on.sfx('floor', .7);
        const g = list.filter(g => free(g) && g.p.emote === 4 && g.p.b.ground && far(g, m.x) < 30).sort((a, b) => far(a, m.x) - far(b, m.x))[0];
        if (g) { on.act(g, 'squash', { v: 0 }); on.prize(g, 'mat'); on.sfx('smack', .6); on.note(fill(T.seated, { 이름: g.name })); }
      } else if (m.t > 52) Object.assign(m, { s: 0, t: 0 });
    },
    // 굴러다니는 빈 양동이. 걷어차면 빨라지고, 서 있던 사람에게 닿으면 뒤집어씌운다
    pail(list) {
      const o = game.pail;
      if (game.worn) {
        const g = on.byNo(game.worn);
        if (g && !g.on && g.wear === 'bucket') { g.wornFar = (g.wornFar || 0) + Math.abs(g.p.b.vx); if (g.wornFar < 430 && ++g.wornFor < 520) return; on.wear(g, ''); game.pail = { x: g.p.b.x, y: FLOOR - 26, vx: g.p.b.dir * 4.4, vy: -2.6, rot: 0, by: 0, safe: g.no, n: 40, hop: 0 }; on.sfx('drop', .5); }
        game.worn = 0;
        if (!game.pail) game.wait = 60;
        return;
      }
      if (!o) { if (--game.wait <= 0) { const s = side || 1; game.pail = { x: s > 0 ? LEFT + 6 : RIGHT - 6, y: FLOOR, vx: s * 3.4, vy: 0, rot: 0, by: 0, safe: 0, n: 20, hop: 0 }; on.sfx('lid', .5); } return; }
      o.vy += .3; o.y = Math.min(FLOOR, o.y + o.vy); if (o.y >= FLOOR) o.vy = 0;
      o.x += o.vx; o.rot += o.vx * .07; if (o.n > 0) o.n--; else o.safe = 0;
      if (Math.abs(o.vx) > 3) o.vx *= .993;
      if (o.x < LEFT || o.x > RIGHT) { o.x = clamp(o.x, LEFT, RIGHT); o.vx *= -.94; o.safe = 0; on.pad(o.x < W / 2 ? -1 : 1); }       // 빈 벽에 맞으면 되돌아온다. 찬 사람도 이제 안전하지 않다
      const g = list.find(g => g.no !== o.safe && !g.wear && free(g) && g.p.b.ground && far(g, o.x) < 17 && Math.abs(g.p.b.y - o.y) < 24);
      if (!g) return;
      game.pail = null; game.worn = g.no; g.wornFar = 0; g.wornFor = 0; on.wear(g, 'bucket'); on.sfx('bonk', .7);
      const by = o.by && on.byNo(o.by);
      if (by) { on.prize(by, 'bucket'); on.note(by === g ? T.kickedSelf : fill(T.kicked2, { 보낸: by.name, 받은: g.name })); }
    },
  };
  // 쿠션을 눌렀다. 리본을 쓴 사람이 맞는 벽을 찍으면 배달 하나
  function pressed(g, wall) {
    if (game?.id !== 'tail' || game.holder !== g.no || game.wall !== wall) return;
    game.wall = -wall; on.prize(g, 'ribbon'); on.sfx('return', .4); on.changed();
  }
  // Z로 파고드는 사람마다 부딪힌 것을 본다. 한 번 파고들어 같은 사람을 두 번 밀지 않는다
  function strikes(list) {
    for (const g of list) {
      const a = g.p.act, b = g.p.b;
      if (a?.n !== 'shove' || a.t > 14) continue;
      a.hit ||= [];
      if (box && !box.rest && !a.box && (box.x - b.x) * a.dir > -6 && far(g, box.x) < BOX.half + 15 && b.y > FLOOR - BOX.high) { a.box = true; box.vx = clamp(box.vx + a.dir * 3.6, -8, 8); on.sfx('push', .4); }
      const o = game?.pail;
      if (o && !a.pail && (o.x - b.x) * a.dir > -12 && far(g, o.x) < 32 && Math.abs(o.y - b.y) < 34) { a.pail = true; Object.assign(o, { vx: a.dir * 8.8, vy: -1.6, by: g.no, safe: g.no, n: 1e9 }); on.sfx('smack', .6); }
      for (const v of list) {
        if (v === g || a.hit.includes(v.no) || !free(v) && v.p.act?.n !== 'shove') continue;
        if ((v.p.b.x - b.x) * a.dir < -8 || far(v, b.x) > 31 || Math.abs(v.p.b.y - b.y) > 28) continue;
        a.hit.push(v.no); on.act(v, 'tumble', { dir: a.dir, v: S.push }); on.sfx('smack', .5);
        if (game?.id === 'tail' && game.holder === v.no) give(g);
      }
    }
  }

  // ---------- 대기실의 상자와 무대에서 넘어온 빈 통 ----------
  const fresh = () => { box = { x: W / 2, vx: 0, wall: 0, flag: 0, rest: 0 }; };
  function toss(kind, x, vx) { if (toys.length < 4) toys.push({ kind, x: clamp(x, 24, W - 24), y: TOP - 26, vx: clamp(vx || 0, -2, 2), vy: -2.4, rot: 0, hits: 0 }); }
  function toyTick(list) {
    for (const o of toys) {
      o.vy += .13; o.x += o.vx; o.y += o.vy; o.rot += o.vx * .06 + .015;
      if (o.x < 16 || o.x > W - 16) { o.vx *= -1; o.x = clamp(o.x, 16, W - 16); }
      if (o.vy <= 0) continue;
      const g = list.find(g => !g.wear && free(g) && far(g, o.x) < 23 && Math.abs(o.y - (g.p.b.y - HEAD + 4)) < 9);
      if (g) { o.vy = -3.1 - (g.p.b.ground ? 0 : .7); o.vx = (Math.sign(o.x - g.p.b.x + (Math.random() - .5) * 14) || 1) * (.5 + Math.random() * 1.5); o.y = g.p.b.y - HEAD; o.hits++; on.act(g, 'head'); on.sfx('head', .6); }
      else if (o.y > FLOOR - 6) { o.gone = true; const near = list.filter(g => !g.wear).sort((a, b) => far(a, o.x) - far(b, o.x))[0]; if (near && far(near, o.x) < 70) { on.wear(near, o.kind); on.sfx('bonk', .4); } }
    }
    toys = toys.filter(o => !o.gone);
  }
  function boxTick() {
    if (box.rest > 0) { if (--box.rest === 0) fresh(); return; }
    box.x += box.vx; box.vx *= .9;
    if (box.x < BOX.from || box.x > BOX.to) { box.x = clamp(box.x, BOX.from, BOX.to); Object.assign(box, { wall: box.x < W / 2 ? -1 : 1, flag: 1, vx: 0, rest: 210 }); on.sfx('open', .7); }
  }

  function tick() {
    const list = on.list(), fight = mode === 'room' || mode === 'stage';
    poundAt++; quietAt++;
    for (const j of jobs) if (--j.n <= 0) { j.done = true; j.run(); }
    jobs = jobs.filter(j => !j.done);
    if (mode !== 'watch') { strikes(list); toyTick(list); }
    if (box) boxTick();
    if (!fight || !list.length) { if (game) stop(); return; }
    if (!game) { if (--gap <= 0) open(ORDER[next++ % ORDER.length]); return; }
    TICK[game.id](list);
    if (++game.t > S.game) stop();
  }
  return {
    tick, back, pound, pressed, toss,
    mode(m) { mode = m; if (m === 'lobby') { if (!box) fresh(); toys = []; } else box = null; if (m !== 'room' && m !== 'stage' && game) stop(); },
    room() { toys = []; jobs = []; },
    // 나간 사람, 내보낸 사람의 흔적을 지운다
    remove(no) { for (const m of seats) m.delete(no); label(); },
    reset() { seats = seats.map(() => new Map()); names = []; toys = []; jobs = []; box = null; game = null; gap = 160; },
    lid: g => game?.id === 'tail' && game.holder === g.no,
    get box() { return box; }, get toys() { return toys; }, get names() { return names; },
    // 천천히 바뀌는 것: 놀이, 리본 주인, 갈 쪽 벽, 등받이 이름
    get slow() { return { g: game?.id || '', h: game?.holder || 0, w: game?.wall || 0, s: names }; },
    // 빨리 움직이는 것: 주인 없는 리본, 방석, 양동이
    get quick() { const o = game || {}; return { r: o.lid ? [o.lid.x, o.lid.y] : 0, m: o.mat ? [o.mat.x, o.mat.s] : 0, b: o.pail ? [o.pail.x, o.pail.y, o.pail.rot, o.pail.vx] : 0 }; },
  };
}
window.PARTY_PLAY = { make };
})();
