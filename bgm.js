/* 배경음악. assets/bgm의 녹음을 틀고 싸움에 맞춰 바꾼다. 곡 목록은 bgm-songs.js, 악보와 녹음 도구는 제작기록/노래.
   곡마다 두 겹이다. 바탕은 늘 흐르고, 북과 손뼉이 든 두 번째 겹은 싸울 때만 붙는다.
   2026-12-25 사용자가 19곡을 모두 통과시켜서 새 곡이 기본이다. songs.html에서 '다시'로 돌린 곡과 읽지 못한 곡만 예전 곡(music.js)이 나온다.
   같은 날 밤 사용자가 보스 노래가 발랄하기만 하다고 해서 보스 곡을 전투곡으로 다시 만들었다. 첫 판은 서로 비슷하다고 퇴짜,
   지금 것은 보스마다 장르와 박자가 다른 열다섯 곡이다(검사 중). 1페이즈와 와일즈 곡은 '다시'로 돌리면 바로 앞의 춤곡판(assets/bgm/before)이 나온다. */
(function () {
'use strict';
const SONGS = window.BGM_SONGS || {};
const PAD = .5, LAG = .014;             // 녹음 앞에 붙은 여분 0.5초, mp3로 바꾸며 밀린 시간
const LEVEL = 1.15, HALF = Math.pow(2, 1 / 12);
const KEEP = 'rag-bgm-picks-3', LIMIT = 7; // 풀어 둔 소리는 일곱 개까지만 갖고 있는다
// 새 곡 대신 예전 곡으로 돌아갈 때 쓰는 이름
const OLD = { lobby: 'bbq', shop: 'circus', replay: 'studio2', lastSeat: 'clockBoss', lastSeat2: 'clockBoss', bathBoss2: 'bathBoss', airBoss2: 'airBoss', seaBoss2: 'seaBoss', photoBoss2: 'photoBoss', clockBoss2: 'clockBoss' };
// 싸움 한가운데서 바뀌는 곡은 후렴부터 터진다
const LATER = /^(wildsHunt|(bath|air|sea|photo|clock)Boss|lastSeat)[23]$/;      // 2페이즈와 3페이즈 노래

const force = new URLSearchParams(location.search).get('song');   // ?song=new 전부 새 곡, ?song=old 전부 예전 곡
let picked = {};
const read = () => { try { picked = JSON.parse(localStorage.getItem(KEEP) || '{}') || {}; } catch (e) { picked = {}; } };
read();
window.addEventListener('storage', e => { if (e.key === KEEP) read(); });
const bad = new Set();                  // 읽지 못한 곡. 파일로 바로 연 판에서도 예전 곡으로 돌아간다
const back = id => !!SONGS[id]?.before && !bad.has('before/' + id) && force !== 'new' && picked[id]?.vote === 'again';      // 바로 앞 판으로 돌린 보스 곡
const on = id => !!SONGS[id] && force !== 'old' && (back(id) || !bad.has(id) && (force === 'new' || picked[id]?.vote !== 'again'));
const take = id => back(id) ? { ...SONGS[id], ...SONGS[id].before, file: 'before/' + id } : { ...SONGS[id], file: id };

// ---------- 읽어 두기 ----------
const files = new Map();
let voice = null;
function load(ctx, name) {
  voice = ctx;
  let f = files.get(name);
  if (!f) {
    files.set(name, f = { buffer: null, failed: false, used: 0 });
    fetch(ASSET_BASE_URL + 'bgm/' + name + '.mp3', { cache: 'no-cache' })
      .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); })
      .then(data => ctx.decodeAudioData(data))
      .then(buffer => { f.buffer = buffer; })
      .catch(() => { f.failed = true; if (SONGS[name]?.seconds || name.startsWith('before/')) bad.add(name); });
  }
  f.used = performance.now();
  if (files.size > LIMIT) {
    const old = [...files].filter(([, o]) => (o.buffer || o.failed) && f.used - o.used > 4000).sort((a, b) => a[1].used - b[1].used);
    for (const [key] of old.slice(0, files.size - LIMIT)) files.delete(key);
  }
  return f;
}
const both = (ctx, id, song = take(id)) => [load(ctx, song.file), song.hot ? load(ctx, song.file + '_hot') : null];
// 곧 나올 곡을 미리 읽는다
function prepare(ctx, ids) { for (const id of ids) if (on(id)) both(ctx, id); }
function prepareCue(ctx, id, song) { if (id && on(song)) load(ctx, id); }
// 도입곡과 본곡이 준비됐는지. 안 쓰는 곡이거나 소리가 아직 잠겨 있으면 기다리지 않는다
function cueReady(id, song) {
  if (!voice || voice.state !== 'running' || !on(song)) return true;
  return [load(voice, id), ...both(voice, song)].every(f => !f || f.buffer || f.failed);
}

// ---------- 연주 ----------
function player(ctx, out, id, G) {
  const song = take(id), [base, hot] = both(ctx, id, song);
  const bus = ctx.createGain(), tone = ctx.createBiquadFilter(), heat = ctx.createGain();
  tone.type = 'lowpass'; tone.frequency.value = 20000; heat.gain.value = 0; bus.gain.value = LEVEL;
  tone.connect(bus); heat.connect(bus); bus.connect(out);
  let voices = [], startAt = 0, rate = 1, began = false, scene = null, cue = null, stopped = false, finale = null;
  const goal = new Map();                 // 값이 바뀔 때만 예약한다
  const glide = (param, value, time) => { if (Math.abs((goal.get(param) ?? -1) - value) < .003) return; goal.set(param, value); param.setTargetAtTime(value, ctx.currentTime, time); };
  function source(buffer, to, when, offset, loop, gain = 1) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buffer; g.gain.value = gain; s.connect(g).connect(to);
    if (loop) { s.loop = true; s.loopStart = PAD + LAG; s.loopEnd = PAD + LAG + song.seconds; s.playbackRate.value = rate; }
    s.start(when, offset);
    return { s, g };
  }
  function end(v, fade) { if (!v) return; v.g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3); try { v.s.stop(ctx.currentTime + fade * 2); } catch (e) { /* 이미 끝남 */ } }
  const halt = (fade = .06) => { for (const v of voices) end(v, fade); voices = []; };
  // 곡을 pos초 자리에서 시작한다. 두 겹은 같은 순간에 출발해 끝까지 어긋나지 않는다
  function start(pos, when = ctx.currentTime + .015) {
    halt(); began = true; startAt = when;
    voices.push(source(base.buffer, tone, when, PAD + LAG + pos, true));
    if (hot?.buffer) voices.push(source(hot.buffer, heat, when, PAD + LAG + pos, true));
  }
  const setRate = r => { if (Math.abs(r - rate) < .002) return; rate = r; for (const v of voices) glide(v.s.playbackRate, r, .05); };

  // 등장 장면: 도입곡의 박자가 대본의 틱과 맞물린다. 큰 컷이 꽂히는 순간 후렴이 이어받는다
  function entrance(s, still) {
    const f = load(ctx, s.cue), now = ctx.currentTime;
    if (f.failed) { s.cue = null; return; }
    if (!f.buffer || s.t < 1) return;
    // 잠깐 멈췄다: 장면이 서 있는 동안 도입곡도 선다. 다시 움직이면 그 자리부터 잇는다
    if (still && s.t < s.reel.at) { if (cue) { end(cue.s && cue, .08); halt(); cue = null; } return; }
    if (cue && cue.scene === s && Math.abs(now - s.t / 60 - cue.zero) < .12) return;
    if (s.t >= s.reel.at) { if (!cue || cue.scene !== s || startAt > now) { end(cue, .08); cue = { scene: s, zero: now - s.t / 60 }; start(song.drop); } return; }
    // 처음이거나, 건너뛰어서 자리가 달라졌다
    end(cue?.s && cue, .05);
    const zero = now + .015 - s.t / 60;
    cue = { scene: s, zero, ...source(f.buffer, bus, now + .015, LAG + s.t / 60, false) };
    start(song.drop, zero + s.reel.at / 60);
  }

  return {
    id,
    // hype: 분위기가 터진 동안, rage: 2페이즈, calm: 싸움 밖(방송실, 상점, 다시보기), drag: 화면이 느려지는 순간, still: 잠깐 멈춤
    pump({ hype, rage, calm, drag, still }) {
      if (stopped || base.failed) return;
      if (!base.buffer || hot && !hot.buffer && !hot.failed) return;   // 읽는 중
      base.used = performance.now(); if (hot) hot.used = base.used;
      const m = calm ? null : G.wx, s = m?.scene || null, foes = calm ? [] : G.foes, boss = foes.some(f => f.boss && f.hp > 0);
      const lift = rage && m?.duel && !LATER.test(id) ? HALF : 1;      // 제 노래가 따로 있으면 반음 올리지 않는다
      if (s?.cue && s.reel) { rate = 1; entrance(s, still); }
      if (s !== scene) {
        // 장면이 끝났다. 2페이즈로 넘어가는 장면이었다면 반음 올려 후렴부터 다시 터진다
        if (!s && scene?.mood === 'awaken') { rate = lift; start(song.drop); }
        else if (!s && startAt > ctx.currentTime + .05) { end(cue, .06); start(song.drop); }   // 큰 컷 전에 통째로 넘겼다
        scene = s;
      }
      if (!began) { if (s?.cue) return; start(LATER.test(id) ? song.drop : 0); }

      // 두 번째 겹: 졸개가 있거나 보스와 싸우는 동안 붙고, 다 잡으면 빠진다
      const fighting = G.state === 'play' && (boss || foes.some(f => f.hp > 0 && !f.bg));
      let h = !fighting ? 0 : rage || hype || G.tension >= 70 ? 1.1 : boss ? .9 : .75;
      let level = 1, cut = 20000, soft = .12, r = lift * (hype ? HALF : 1) * (drag ? .84 : 1);
      if (s) {
        h = s.cue && s.t >= (s.reel?.at ?? 1e9) ? 1.1 : s.cue ? 0 : .35;
        if (s.mood === 'awaken') { h = 0; level = .7; cut = 420; soft = .07; r = 1; }
        if (s.mood === 'finish') {                // 마지막 한 방: 노래가 푹 꺼졌다가, 끝나면 팡파르
          h = 0; level = Math.max(0, .5 - s.t / 60); cut = 700; r = Math.max(.55, 1 - s.t / 70); soft = .05;
        }
        if (s.film?.ask || s.slow) { level = Math.min(level, .75); }
      } else if (m?.ending) { h = 0; level = .62; r = 1; }
      if (!s && m) {
        if (m.quiet) { level = .3; cut = 520; soft = .03; }                       // 사진사: 셔터 직전의 숨
        if (m.tug) { cut = 760; h = 1.25; soft = .05; }                           // 선장: 큰 북과 합창만 남는다
        if (m.kind === 'bath' && m.slide) { r *= 1 + .022 * Math.sin(m.t * .42); h = 1.2; }   // 목욕탕: 미끄러지는 동안 노래도 휘청
        if (m.thin) { r *= 1 + .022 * Math.min(3, m.thin); if (m.thin > 3) { level = .35; cut = 900; } }   // 시계탑: 정각이 다가올수록 빨라진다
        if (m.slick) r *= 1 + .022 * Math.sin(m.t * .42);                         // 마지막 보스: 비누 바닥에서도 휘청
        if (m.finale || m.act === 3) h = 1.2;
      }
      if (!calm && G.state === 'dead') { level = .45; cut = 600; h = 0; r = .9; soft = .2; }
      setRate(r);
      glide(tone.frequency, cut, soft); glide(bus.gain, LEVEL * level, soft); glide(heat.gain, h, h ? .06 : .35);
      // 보스를 잡고 장면까지 끝나면 팡파르 한 번. 노래는 처음부터 조용히 다시 흐른다
      if (m?.ending && finale !== m && SONGS.win) {
        const f = load(ctx, 'win'), won = m.duel ? m.gone : m.paper;
        if (won && f.buffer) { finale = m; halt(.05); const at = ctx.currentTime + .02; end(cue?.s && cue, .05); cue = { scene: null, zero: 0, ...source(f.buffer, out, at, LAG, false, LEVEL) }; rate = 1; start(0, at + SONGS.win.cue); }
        else if (f.failed) finale = m;
      }
    },
    stop() {
      stopped = true;
      for (const v of voices) end(v, .22);
      if (cue?.s) end(cue, .22);
      setTimeout(() => { bus.disconnect(); tone.disconnect(); heat.disconnect(); }, 900);
    },
  };
}
window.BGM = { SONGS, OLD, KEEP, on, prepare, prepareCue, cueReady, player, load, PAD, LAG, LEVEL, force };
})();
