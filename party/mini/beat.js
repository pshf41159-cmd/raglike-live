/* 리듬 게임. 라그라이크의 보스 노래에 맞춰 네 줄로 음표가 내려온다. 음표가 아래 줄에 닿을 때 그 칸을 누른다. 라그와 모두가 같은 곡을 같은 음표로 한다.
   음표는 노래의 악보에서 뽑아 두었다(beats.js, 제작기록/미니-박자.py). 노래는 저마다 제 화면에서 틀고, 누른 때도 제 화면에서 잰다. 그래서 소식이 늦어도 박자는 어긋나지 않는다. */
(function () {
'use strict';
const M = window.MINI, K = M.kit, { C, now, clamp } = K, SONGS = M.DATA.BEATS;
const X0 = 150, LANE = 62, MID = X0 + LANE * 2, LINE = 302, LEAD = 3600, BEST = 52, NEAR = 118;      // 줄이 시작하는 자리와 너비, 누르는 자리, 첫 음까지의 준비 시간, 완벽과 좋아요로 치는 차이(밀리초)
const FALL = { easy: 1700, normal: 1400, hard: 1120 }, PACE = { slow: 0, mid: 5, fast: 10 }, NOTE = [0, 2, 4, 6], NAME = ['놓침', '좋아요', '완벽'], TINT = [C.red, C.mint, C.amber];
const KEY = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3, Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 };
// 세 글자씩 읽어 음표 [{t 밀리초, k 줄, r 판정(0 아직, 1 좋아요, 2 완벽, -1 놓침), two 함께 누르는 줄}]로 푼다
function read(s) { const out = []; let t = 0; for (let i = 0; i < s.length; i += 3) { t += parseInt(s.slice(i, i + 2), 36) * 4; const bits = parseInt(s[i + 2], 16), lanes = [0, 1, 2, 3].filter(k => bits >> k & 1); lanes.forEach((k, j) => out.push({ t, k, r: 0, two: j ? lanes[0] : -1 })); } return out; }

// ---------- 노래 ----------
const kept = new Map();                                                        // 읽어 둔 곡 둘까지. 곡마다 바탕과 북 두 겹이다
function fetchSong(ctx, id) {
  if (!kept.has(id)) { if (kept.size > 1) kept.delete(kept.keys().next().value); kept.set(id, Promise.all([id, id + '_hot'].map(n => fetch('assets/bgm/' + n + '.mp3').then(r => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then(d => ctx.decodeAudioData(d)).catch(() => null)))); }
  return kept.get(id);
}
// 화면의 시각 at(performance.now)에 귀에 들리게 하려면 소리 장치의 시계로 언제 틀어야 하는가
function heard(ctx, at) { const s = ctx.getOutputTimestamp?.(); return s && s.contextTime > 0 && Math.abs(s.performanceTime - now()) < 400 ? s.contextTime + (at - s.performanceTime) / 1000 : ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0) + (at - now()) / 1000; }
// zero에 첫 박이 들리게 튼다. 늦게 읽었으면 지금 자리부터 이어서 튼다
function reelOf({ ctx, out }, bufs, zero, secs) {
  const from = heard(ctx, zero), when = Math.max(from, ctx.currentTime + .04), end = from + secs, bus = ctx.createGain(), head = (window.BGM?.PAD ?? .5) + (window.BGM?.LAG ?? .014);
  bus.gain.setValueAtTime(1.15, when); bus.gain.setValueAtTime(1.15, Math.max(when, end)); bus.gain.linearRampToValueAtTime(0, Math.max(when, end) + .9); bus.connect(out);
  const all = bufs.filter(Boolean).map((b, i) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = i ? .9 : 1; s.connect(g).connect(bus); s.start(when, head + when - from); s.stop(end + 1); return s; });
  return { stop() { bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setTargetAtTime(0, ctx.currentTime, .06); for (const s of all) try { s.stop(ctx.currentTime + .4); } catch (err) { /* 이미 끝났다 */ } setTimeout(() => bus.disconnect(), 700); } };
}

function make(A) {
  const song = SONGS[(PACE[A.o.pace] || 0) + K.rng(A.seed).int(5)], level = FALL[A.o.level] ? A.o.level : 'easy', fall = FALL[level], notes = read(song[level]), total = notes.length, last = song.secs * 1000;
  const count = [0, 0, 0], held = [-1e9, -1e9, -1e9, -1e9], lock = [0, 0, 0, 0]; let zero = 0, bufs = null, asked = false, reel = null, bias = 0, combo = 0, longest = 0, raw = 0, next = 0, tock = -99, done = false, say = { r: 0, at: -1e9 }, rag = [0, 0, 0, 0];
  const R = K.race(A, { most: 1000, unit: '점', board: () => [combo, ...count].join('.') }), clock = () => now() - zero, plays = () => A.play && !done && zero > 0;
  function load() { const d = A.deck(); if (!d || asked) return; asked = true; fetchSong(d.ctx, song.id).then(b => { bufs = b; }); }
  function judge(o, r) {
    o.r = r || -1; count[r]++; say = { r, at: now() }; if (!r) { combo = 0; return; }
    combo++; longest = Math.max(longest, combo); raw += r === 2 ? 5 : 3; R.add(Math.round(raw / (total * 5) * 1000) - R.mine.s); if (combo % 50 === 0) { A.spark.word(MID, 132, combo + '번 연속!', C.mint, 20); A.sfx('cheer', .4); }
  }
  // 아무 음표도 없을 때 누르면 그 줄은 잠깐 쉰다. 마구 두드려서 맞히지 못하게 하려는 것이다
  function press(k) {
    const t = now(), s = clock(); held[k] = t; if (!plays()) return; if (t < lock[k]) { lock[k] = t + 160; return; }
    let hit = null; for (let i = next; i < total && notes[i].t < s + 400 && !hit; i++) if (notes[i].k === k && !notes[i].r && Math.abs(s - notes[i].t - bias) <= NEAR) hit = notes[i];
    if (!hit) { lock[k] = t + 160; return; } const d = s - hit.t; judge(hit, Math.abs(d - bias) <= BEST ? 2 : 1); bias = clamp(bias + (d - bias) * .05, -70, 90); A.spark.pop(X0 + (k + .5) * LANE, LINE, 58); A.sfx('click', .3);
  }
  const strip = c => K.strip(c, A, A.play || A.host ? '리듬 게임' : '리듬 게임 · 라그의 판', clamp(last - Math.max(0, clock()), 0, last), last);
  load();
  return {
    start() { zero = now() - A.t() + LEAD; R.start(); load(); },
    tick() {
      if (!zero) return; load(); const s = clock(), d = bufs?.[0] ? A.deck() : null, b = Math.floor(s / song.beat); if (reel && bufs && !d) { reel.stop(); reel = null; } else if (!reel && d && d.ctx.state === 'running' && s < last - 500) reel = reelOf(d, bufs, zero, song.secs);
      if (b !== tock) { tock = b; if (b < 0 && b >= -4) A.sfx('tick', .8); }
      if (A.play && !done) { for (; next < total && notes[next].t + NEAR + bias < s; next++) if (!notes[next].r) judge(notes[next], 0); if (s > last + 700) { done = true; R.finish(); A.sfx('finish', .5); if (!count[0]) A.spark.word(MID, 150, '하나도 놓치지 않았어요!', C.amber, 17); } } R.tick();
    },
    key(code, on, again) { const k = KEY[code]; if (k === undefined) return false; if (on && !again) press(k); return true; },
    down(x) { if (x < 490) press(clamp(Math.floor((x - (MID - 216)) / 108), 0, 3)); },
    draw(c) {
      const t = now(), s = clock(), beat = s / song.beat, odd = (Math.floor(beat) % 2 + 2) % 2, bob = Math.abs(Math.sin(Math.PI * beat)) * 5, y = at => LINE - (at - s) / fall * (LINE - 10), mine = A.play || A.host, n = mine ? [combo, ...count] : rag; K.back(c, 'bg_pick'); K.plate(c, X0 - 7, 23, LANE * 4 + 14, 337, 'rgba(12,16,36,.86)', 0);
      for (let k = 0; k < 4; k++) { const near = clamp(1 - (t - held[k]) / 160, 0, 1); K.plate(c, X0 + k * LANE + 1, 23, LANE - 2, 337, 'rgba(164,218,203,' + (.035 + near * .16).toFixed(3) + ')', 0); }
      c.save(); c.beginPath(); c.rect(X0 - 7, 23, LANE * 4 + 14, 337); c.clip();
      for (let b = Math.ceil((s - 200) / song.beat); b * song.beat < s + fall; b++) if (b >= 0) K.plate(c, X0, y(b * song.beat) - .6, LANE * 4, 1.2, b % 4 ? 'rgba(247,240,222,.09)' : 'rgba(247,240,222,.2)', 0);
      K.plate(c, X0 - 7, LINE - 1.5, LANE * 4 + 14, 3, 'rgba(255,208,138,.55)', 0);
      for (let k = 0; k < 4; k++) { const near = clamp(1 - (t - held[k]) / 160, 0, 1), w = 48 + near * 5; K.cell(c, 'tiles', NOTE[k], X0 + (k + .5) * LANE - w / 2, LINE - w / 2, w, w, { alpha: .34 + near * .5 }); }
      for (const o of notes) { if (o.t > s + fall) break; if (o.r > 0 || !A.play && o.t < s) continue; const v = y(o.t), gone = o.r < 0; if (v > 384) continue; if (o.two >= 0 && !gone) K.plate(c, X0 + (o.two + .5) * LANE, v - 3, (o.k - o.two) * LANE, 6, 'rgba(247,240,222,.55)', 3); K.cell(c, 'tiles', NOTE[o.k], X0 + (o.k + .5) * LANE - 23, v - 23, 46, 46, gone ? { alpha: .28 } : undefined); }
      ['D', 'F', 'J', 'K'].forEach((q, k) => K.text(c, q, X0 + (k + .5) * LANE, 350, 12, C.dim, 'center', .2)); c.restore();
      const age = t - say.at; if (A.play && age < 520) { const k = 1 + .3 * Math.max(0, 1 - age / 110); c.save(); c.globalAlpha *= clamp((520 - age) / 160, 0, 1); K.text(c, NAME[say.r], MID, 226, 21 * k, TINT[say.r], 'center', .3); c.restore(); }
      if (n[0] > 4) { K.text(c, String(n[0]), MID, 194, 32, C.ivory, 'center', .24); K.text(c, '연속', MID, 162, 10.4, C.soft, 'center', .24); }
      if (s < 0) K.text(c, s < -song.beat * 4 ? '준비하세요' : String(Math.max(1, Math.ceil(-s / song.beat))), MID, 120, s < -song.beat * 4 ? 20 : 34, C.amber, 'center', .26); else if (done) K.text(c, '끝났어요!', MID, 120, 24, C.amber, 'center', .26);
      strip(c); K.plate(c, 8, 32, 128, 74, 'rgba(12,16,36,.8)', 9); K.text(c, '지금 나오는 노래', 72, 49, 9.6, C.dim, 'center', .2); K.lines(c, song.title, 11.6, 114).slice(0, 3).forEach((q, i, all) => K.text(c, q, 72, (all.length > 2 ? 65 : 72) + i * 15, 11.6, C.amber, 'center', .2));
      const good = combo >= 20, fail = t - say.at < 420 && !say.r; K.rag(c, fail ? 9 : odd ? (good ? 8 : 4) : 5, 72, 354 - bob, .46);
      K.plate(c, 409, 32, 78, 108, 'rgba(12,16,36,.8)', 9); [['완벽', n[3], C.amber], ['좋아요', n[2], C.mint], ['놓침', n[1], C.red]].forEach(([name, v, color], i) => { K.text(c, name, 418, 53 + i * 22, 10.4, color, 'left', .2); K.text(c, String(v), 479, 53 + i * 22, 12, C.ivory, 'right', .2); }); K.text(c, A.play ? R.mine.s + '점' : (R.all.get(0)?.s || 0) + '점', 448, 129, 16, C.ivory, 'center', .2);
      if (A.me && A.play) K.person(c, A.look(A.me), 448, 352 - bob, fail ? 38 : (good ? 6 : 4) + odd, 1.45, { dir: -1 });
      K.ranks(c, A, 496, 28, 136, 328, R.rows(), { title: '점수' });
    },
    hear: (no, a) => R.hear(no, a), left: no => R.drop(no), free: no => (A.host ? !!R.all.get(no)?.done : done), stop() { reel?.stop(); reel = null; },
    fast(d) { R.fast(d); if (typeof d.b === 'string') { const n = d.b.split('.').map(Number); if (n.length === 4 && n.every(Number.isFinite)) rag = n; } },
    get over() { return R.over || zero > 0 && clock() > last + 3600; }, result() { const rows = R.rows(); return { title: M.first(A, rows[0]?.no), list: rows.map(r => [r.no, r.text]) }; },
  };
}
M.GAMES.beat = { art: ['tiles', 'rag'], make };
})();
