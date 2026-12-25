// 생방송 조종모드 「추랑이의 방송국 점거 사건」: 내 추랑이, 소품 가방, 잡았다 요놈, 택배 반송.
// live.js 가 ?live= 일 때만 부릅니다. 그림은 assets/live/ 의 손그림 시트이고, 코드는 자르고 얹기만 합니다.
// 시트가 아직 없으면 그 칸만 건너뛰고(내 추랑이는 보통 추랑이 그림으로) 게임은 멈추지 않습니다.
(function () {
  'use strict';
  const G = window.RAG, D = window.DATA;
  const BASE = 'assets/live/';
  const W = 640, H = 360, SCALE = 0.5;

  // ---------- 시트 규격 (spec_*.json 이 있으면 그 숫자를 씁니다) ----------
  const SHEETS = {
    me_idle: [4, 8, 10, true], me_run: [4, 8, 14, true], me_jump: [4, 8, 12, false], me_dash: [4, 8, 16, true],
    me_hit: [4, 8, 15, false], me_charge: [4, 12, 12, false], me_shoot: [4, 8, 14, false], me_hurt: [4, 8, 12, false],
    me_faint: [4, 8, 10, false], me_tease: [4, 8, 10, true], me_exit: [4, 12, 10, true], me_win: [4, 8, 10, true],
    ui_portrait: [4, 8, 1, false],
    prop_bucket: [4, 8, 12, false], prop_glove: [4, 8, 14, false], prop_water: [4, 8, 12, false], prop_gift: [4, 8, 12, false],
    prop_camera: [4, 8, 10, false], prop_stick: [4, 8, 14, false], prop_flag: [4, 8, 9, false], prop_lunch: [4, 8, 8, false],
    ui_props: [4, 8, 1, false],
    grab_hold: [4, 8, 12, true], grab_throw: [4, 8, 14, false], grab_escape: [4, 8, 12, false], grab_pat: [4, 8, 12, true],
    parcel_fall: [4, 8, 10, true], parcel_open: [4, 8, 12, false], parcel_return: [4, 8, 16, true], parcel_contents: [3, 6, 1, false],
    parcel_crash: [4, 8, 10, false],
    fx_impact: [4, 8, 24, false], fx_dust: [4, 8, 20, false], fx_water: [4, 8, 16, false], fx_bump: [4, 8, 12, true], ui_donation: [4, 8, 8, true],
  };
  const FLOAT = new Set(['fx_impact', 'fx_bump', 'parcel_return', 'parcel_contents']);
  const spec = {};
  for (const n of ['me1', 'me2', 'prop', 'grab', 'fx']) {
    fetch(BASE + 'spec_' + n + '.json').then((r) => (r.ok ? r.text() : '')).then((txt) => {
      let j; try { j = JSON.parse(txt); } catch (e) { j = txt.split('\n').filter((l) => l.trim()).map((l) => { try { return JSON.parse(l); } catch (e2) { return null; } }); }   // 줄마다 하나씩 적힌 규격표도 읽습니다
      for (const s of [].concat(j && (j.sheets || j) || [])) if (s && s.file) spec[String(s.file).replace(/^.*\//, '').replace(/\.png$/, '')] = s;
    }).catch(() => {});
  }
  const imgs = {}, warned = new Set();
  function sheet(name) {
    let im = imgs[name];
    if (!im) {
      im = imgs[name] = new Image();
      im.onerror = () => { if (!warned.has(name)) { warned.add(name); console.warn('live: 그림 없음 ' + BASE + name + '.png'); } };
      im.src = BASE + name + '.png';
    }
    return im.complete && im.naturalWidth ? im : null;
  }
  for (const n in SHEETS) sheet(n);
  function info(name) {
    const d = SHEETS[name], s = spec[name] || {};
    const cols = s.cols || d[0], n = s.frames || d[1];
    return { cols, n, rows: Math.ceil(n / cols), fps: s.fps || d[2], loop: s.loop ?? d[3], ax: s.anchorX, ay: s.anchorY };
  }
  // 이름의 i번째 칸을 (x, y)에 그립니다. 기본은 발 한가운데, FLOAT 은 그림 한가운데. dir -1 이면 좌우만 뒤집습니다.
  function draw(ctx, name, i, x, y, dir, alpha, size) {
    const im = sheet(name); if (!im) return false;
    const k = info(name), fw = im.naturalWidth / k.cols, fh = im.naturalHeight / k.rows;
    i = Math.max(0, Math.min(k.n - 1, Math.floor(i)));
    const ax = k.ax ?? 0.5, ay = k.ay ?? (FLOAT.has(name) ? 0.5 : (fh - 16) / fh), s = SCALE * (size || 1);
    ctx.save();
    if (alpha != null) ctx.globalAlpha *= alpha;
    ctx.translate(Math.round(x), Math.round(y));
    if (dir < 0) ctx.scale(-1, 1);
    ctx.drawImage(im, (i % k.cols) * fw, Math.floor(i / k.cols) * fh, fw, fh, -fw * ax * s, -fh * ay * s, fw * s, fh * s);
    ctx.restore();
    return true;
  }
  const per = (name) => 60 / info(name).fps;              // 칸 하나가 몇 틱인지
  const frameOf = (name, t) => { const k = info(name), i = Math.floor(t / per(name)); return k.loop ? i % k.n : Math.min(k.n - 1, i); };
  const length = (name) => Math.round(info(name).n * per(name));

  // ---------- 소리 ----------
  let audio = null;
  const sounds = {};
  function wake() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!audio && C) audio = new C();
    if (audio && audio.state === 'suspended') audio.resume();
  }
  window.addEventListener('keydown', wake); window.addEventListener('pointerdown', wake);
  const lastPlay = {};
  function sfx(name, vol) {
    if (!audio || localStorage.getItem('rag-remix-muted') === '1') return;
    const now = performance.now(); if (now - (lastPlay[name] || 0) < 70) return; lastPlay[name] = now;   // 연타해도 겹쳐 터지지 않게
    if (!sounds[name]) sounds[name] = fetch(BASE + name + '.wav').then((r) => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then((b) => audio.decodeAudioData(b)).catch(() => { if (!warned.has(name)) { warned.add(name); console.warn('live: 소리 없음 ' + BASE + name + '.wav'); } return null; });
    sounds[name].then((buf) => {
      if (!buf) return;
      const s = audio.createBufferSource(), g = audio.createGain();
      s.buffer = buf; s.playbackRate.value = 0.95 + Math.random() * 0.1; g.gain.value = vol ?? 0.8;
      s.connect(g); g.connect(audio.destination); s.start();
    });
  }

  // ---------- 공통 ----------
  const rand = (a) => a[Math.floor(Math.random() * a.length)];
  const clampX = (x) => Math.max(30, Math.min(G.layout.width - 30, x));
  const ground = () => D.GROUND;
  const live = (f) => f && f.hp > 0 && f.state !== 'down';
  const boss = () => G.foes.find((f) => f.boss && f.hp > 0);
  let tell = () => {};                                     // 조종판에 결과 알리기 (live.js 가 넣어 줌)
  let shout = () => {};                                    // 후원창 (live.js 가 넣어 줌)
  const stats = { spawn: 0, faint: 0, grab: 0, escape: 0, sent: 0, returned: 0 };
  function say(x, y, text, color) { G.fx.push({ type: 'num', x, y, text, t: 120, color: color || '#ffe1ec' }); }
  function log(text, extra) { tell(Object.assign({ type: 'event', text }, extra)); }
  const objs = [];                                         // 게임 규칙 밖에서 이 파일이 그리는 것들(날아가는 물병, 들것, 이펙트)
  function fx(name, x, y, dir, size, hold) { objs.push({ kind: 'fx', name, x, y, dir: dir || 1, t: 0, life: hold || length(name), size }); }
  function healRag(n) { const p = G.player; p.hp = Math.min(p.max, p.hp + n); G.fx.push({ type: 'num', x: p.x, y: p.y - 50, text: '+' + n, t: 40, color: '#8be8a8' }); }
  function healMe(n) { const f = me(); if (f) { f.hp = Math.min(f.max, f.hp + n); G.fx.push({ type: 'num', x: f.x, y: f.y - 60, text: '+' + n, t: 40, color: '#8be8a8' }); } }

  // ============================================================
  //  내 추랑이 「내가 직접 간다」
  // ============================================================
  const LINES = {
    first: '오늘부터 제가 진행합니다.', again: '퇴근 안 했는데요?', last: '이번엔 진짜 마지막입니다.', idle: '저기요. 저도 좀 봐 주세요.',
    tease: ['여기까지 와 보시든가.', '망치가 좀 짧으시네요.', '방금 일부러 맞아 준 거예요.', '방송 그렇게 하실 거예요?'],
    faint: '이미 죽었습니다.', faintHit: '죽었다니까요!', landed: '아픈가요?', charge: '잠깐만 가만히 있어 봐요.',
    half: '잠깐만요. 대화로 하죠.', low: '진짜 때리실 거예요?',
    dead: ['노동 환경이 너무 열악합니다.', '산재 처리 부탁드립니다.', '이 방송 신고할게요.', '엄마 나 집에 갈래.'],
    leave: '오늘은 여기까지만 하겠습니다.',
  };
  const PROPS = {
    bucket: ['양동이', '안전 제일.', '안에서 소리가 너무 커요.'], glove: ['고무장갑', '잠시 비켜 주세요.', '제가 밀렸는데요?'],
    water: ['물병', '물 드실 분?', '그거 제 건데요.'], gift: ['가짜 선물', '진심을 담았습니다.', '어떻게 아셨어요?'],
    camera: ['사진기', '하나, 둘, 셋!', '사람이 어디 갔지?'], stick: ['효자손', '거기까지 닿습니다.', '어제 산 건데.'],
    flag: ['흰 깃발', '항복합니다. 진짜로.', '항복했잖아요!'], lunch: ['도시락', '일단 밥부터 먹죠.', '밥 먹을 때는 좀.'],
  };
  const PROP_IDS = Object.keys(PROPS);
  let keys = {}, keysAt = 0, myName = '수상한 추랑이', myProp = 'bucket', face = 0, faceUntil = 0;
  const me = () => G.foes.find((f) => f.liveMe && live(f));
  function setFace(n, ms) { face = n; faceUntil = Date.now() + (ms || 2500); }
  function pad(m) {
    keys = {
      left: !!m.left, right: !!m.right, down: !!m.down, hold: m.hold === undefined ? null : !!m.hold,
      jump: !!m.jump || keys.jump, hit: !!m.hit || keys.hit, shot: !!m.shot || keys.shot, dash: !!m.dash || keys.dash,
      up: !!m.up || keys.up, prop: !!m.prop || keys.prop, leave: !!m.leave || keys.leave,
    };
    keysAt = Date.now();
    const f = me(); if (f && typeof m.text === 'string') f.words = String(m.text).replace(/\s+/g, ' ').trim().slice(0, 16);
  }
  function act(f, name, more) { f.act = name; f.actT = 0; f.hitDone = false; Object.assign(f, more || {}); }
  const near = (a, b, dx, dy) => Math.abs(a.x - b.x) < dx && Math.abs(a.y - b.y) < (dy || 46);
  const inFront = (f, p, reach) => (p.x - f.x) * f.dir > -14 && Math.abs(p.x - f.x) < reach && Math.abs(p.y - f.y) < 46;

  function drive(f) {
    const p = G.player;
    if (Date.now() - keysAt > 1200) keys = {};             // 소식이 끊기면 멈춥니다
    if (f.dashCd > 0) f.dashCd--;
    if (f.reload > 0) f.reload--;
    f.idleT = (f.idleT || 0) + 1;
    if (keys.left || keys.right || keys.jump || keys.hit || keys.dash || keys.prop) f.idleT = 0;
    if (f.idleT === 600) say(f.x, f.y - 70, LINES.idle);
    if (keys.leave) { keys = {}; leave(); return; }

    // Z: 짧게 떼면 때리기, 길게 누르면 모아서 내려치기 (옛 조종판은 hold 를 안 보내므로 바로 때립니다)
    if (keys.hit) { keys.hit = false; if (!f.act) { if (keys.hold === null) act(f, 'hit'); else { f.zT = 0; f.zWait = true; } } }
    if (f.zWait) {
      if (keys.hold) { if (++f.zT >= 16 && !f.act) { f.zWait = false; act(f, 'charge', { held: true }); say(f.x, f.y - 70, LINES.charge); sfx('me_charge'); } }
      else { f.zWait = false; if (!f.act) act(f, 'hit'); }
    }
    if (keys.down && !f.act && f.onGround) { act(f, 'faint'); stats.faint++; say(f.x, f.y - 50, LINES.faint); }
    if (keys.up && !f.act && f.onGround) { act(f, 'tease'); say(f.x, f.y - 70, rand(LINES.tease)); sfx('me_tease'); setFace(1); }
    if (keys.prop && !f.act) useProp(f);
    if (keys.shot && !f.act && !f.reload) act(f, 'shoot');

    let move = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const free = !f.act || f.act === 'shoot';
    if (!free) move = 0;
    if (move) f.dir = move;
    if (keys.dash && free && !f.dashCd) {                  // 대시: 길이·빠르기·쉬는 시간이 라그와 같습니다
      f.dashT = 11; f.dashCd = 38; fx('fx_dust', f.x - f.dir * 14, f.y, -f.dir, 0.8); sfx('me_dash');
    }
    f.vx = move * 3;
    if (f.onGround) { if (f.airJump && f.wasAir) { fx('fx_dust', f.x, f.y, 1, 0.7); } f.airJump = 0; }
    f.wasAir = !f.onGround;
    if (keys.jump && free && (f.onGround || !f.airJump)) {   // 땅에서 한 번, 공중에서 한 번 더
      if (f.onGround) f.vy = -9.5; else { f.vy = -8.5; f.airJump = 1; f.flipT = 20; }
      f.onGround = false; f.dashT = 0; sfx('me_jump');
    }
    if (f.flipT > 0) f.flipT--;
    if (f.dashT > 0) { f.dashT--; f.vx = f.dir * 8.4; f.vy = 0; }
    if (move && f.onGround && G.frame % 14 === 0) sfx('me_step', 0.35);
    keys.jump = keys.shot = keys.dash = keys.up = keys.prop = false;   // 한 번 누른 것은 한 번만

    if (f.act) { f.actT++; runAct(f, p); }
    f.state = 'move';
    // 체력 말: 절반, 10%
    if (!f.saidHalf && f.hp <= f.max / 2) { f.saidHalf = true; say(f.x, f.y - 70, LINES.half); setFace(2); }
    if (!f.saidLow && f.hp <= f.max * 0.1) { f.saidLow = true; say(f.x, f.y - 70, LINES.low); setFace(4, 5000); }
  }

  function runAct(f, p) {
    const t = f.actT, a = f.act;
    if (a === 'hit') {
      const fr = frameOf('me_hit', t);
      if (fr === 3 && !f.hitDone) {
        f.hitDone = true; sfx('me_slap');
        if (inFront(f, p, 64)) { if (G.debug.hurtPlayer(13, f.x) !== false) { fx('fx_impact', p.x, p.y - 24, f.dir, 0.7); say(f.x, f.y - 70, LINES.landed); setFace(1); log('내 추랑이가 라그를 때렸어요'); } }
      }
      if (t >= length('me_hit')) f.act = null;
    } else if (a === 'charge') {
      // 0~5 모으기, 누르는 동안 4~5 반복, 떼면 6~11 내려치기(7이 바닥을 친 순간)
      if (f.held && !keys.hold && t > per('me_charge') * 4) { f.held = false; f.actT = Math.round(per('me_charge') * 6); }
      if (f.held && t >= per('me_charge') * 6) f.actT = Math.round(per('me_charge') * 4);
      const fr = frameOf('me_charge', f.actT);
      if (!f.held && fr === 7 && !f.hitDone) {
        f.hitDone = true; G.quake = Math.max(G.quake || 0, 10); sfx('me_smash');
        fx('fx_impact', f.x + f.dir * 34, f.y - 8, f.dir, 1.1); fx('fx_dust', f.x + f.dir * 34, f.y, 1, 1.2);
        if (Math.abs(p.x - (f.x + f.dir * 30)) < 80 && Math.abs(p.y - f.y) < 50) { if (G.debug.hurtPlayer(24, f.x) !== false) { setFace(1); log('내 추랑이의 모아치기가 들어갔어요!'); } }
      }
      if (!f.held && f.actT >= length('me_charge')) f.act = null;
    } else if (a === 'shoot') {
      if (frameOf('me_shoot', t) === 4 && !f.hitDone) {
        f.hitDone = true; f.reload = 30;
        const ang = Math.atan2(p.y - 20 - (f.y - 20), p.x - f.x);
        G.debug.shoot(f.x + f.dir * 16, f.y - 24, Math.cos(ang) * 3, Math.sin(ang) * 3, { dmg: 10, text: f.words || '자니?' });
      }
      if (t >= length('me_shoot')) f.act = null;
    } else if (a === 'hurt') {
      if (t >= length('me_hurt')) f.act = null;
    } else if (a === 'faint') {
      // 0~2 엎드림, ↓를 누르는 동안 3~5, 떼면 6~7 일어남
      const P = per('me_faint');
      if (keys.down && t >= P * 6) f.actT = Math.round(P * 3);
      if (!keys.down && !f.rising && t >= P * 3) { f.rising = true; f.actT = Math.round(P * 6); }
      if (f.rising && f.actT >= length('me_faint')) { f.act = null; f.rising = false; }
    } else if (a === 'tease') {
      if (t >= length('me_tease')) f.act = null;
    } else if (a.startsWith('prop_')) propTick(f, p, a.slice(5), t);
  }

  // ---------- 소품 가방 ----------
  function useProp(f) {
    const id = myProp, line = PROPS[id][1];
    if (id === 'bucket' && f.bucket) return;              // 이미 쓰고 있음
    if (id === 'flag' && f.kneel) { act(f, 'prop_flag', { smack: true, actT: Math.round(per('prop_flag') * 6) }); return; }
    act(f, 'prop_' + id);
    say(f.x, f.y - 70, line);
    if (id === 'glove') sfx('glove_push'); if (id === 'flag') sfx('flag_wave'); if (id === 'lunch') sfx('lunch_open');
  }
  function propTick(f, p, id, t) {
    const name = 'prop_' + id, P = per(name), fr = frameOf(name, t);
    if (id === 'bucket') {
      if (t >= P * 3) { f.bucket = true; f.act = null; }
    } else if (id === 'glove') {
      if ((fr === 3 || fr === 4) && !f.hitDone && inFront(f, p, 76)) {
        f.hitDone = true;
        if (p.onGround) { p.vx = f.dir * 9; p.vy = -3; p.onGround = false; fx('fx_impact', p.x, p.y - 20, f.dir, 0.6); log('고무장갑이 라그를 밀었어요'); }
      }
      if (t >= length(name)) f.act = null;
    } else if (id === 'water') {
      if (fr === 2 && !f.hitDone) {
        f.hitDone = true;
        objs.push({ kind: 'bottle', x: f.x + f.dir * 16, y: f.y - 34, vx: f.dir * 3.6, vy: -5.5, t: 0, life: 900, dir: f.dir, landed: false });
      }
      if (t >= P * 3) f.act = null;
    } else if (id === 'gift') {
      if (t === 1) placeGift(f);
      if (t >= P * 2) f.act = null;
    } else if (id === 'camera') {
      if (fr === 3 && !f.hitDone) {
        f.hitDone = true; sfx('camera_click');
        if (inFront(f, p, 170)) {
          if (p.dash > 0) { say(f.x, f.y - 70, PROPS.camera[2]); log('라그가 사진을 피했어요'); }
          else { p.dSlow = Math.max(p.dSlow || 0, 120); say(p.x, p.y - 60, '찰칵! 눈부셔!', '#fff6c8'); setFace(1); log('라그 사진을 찍었어요'); }
        }
      }
      if (t >= length(name)) f.act = null;
    } else if (id === 'stick') {
      if ((fr === 2 || fr === 3) && !f.hitDone && inFront(f, p, 150)) {
        f.hitDone = true;
        if (p.y > ground() - 34) { if (G.debug.hurtPlayer(10, f.x) !== false) { fx('fx_impact', p.x, p.y - 22, f.dir, 0.6); log('효자손이 닿았어요'); } }
      }
      if (f.broken && t >= length(name)) { f.broken = false; f.act = null; }
      if (!f.broken && t >= P * 6) f.act = null;
    } else if (id === 'flag') {
      if (f.smack) {
        if (fr === 7 && !f.hitDone) { f.hitDone = true; if (near(f, p, 70)) { if (G.debug.hurtPlayer(14, f.x) !== false) { fx('fx_impact', p.x, p.y - 30, f.dir, 0.7); log('항복한 척하다 뒤통수를 쳤어요!'); setFace(1); } } }
        if (t >= length(name)) { f.act = null; f.smack = false; f.kneel = false; }
      } else {
        if (t >= P * 4) f.kneel = true;
        if (f.kneel && t >= P * 6) f.actT = Math.round(P * 4);   // 무릎 꿇은 채 반복, C를 다시 누르면 뒤통수
        if (keys.left || keys.right) { f.act = null; f.kneel = false; }
      }
    } else if (id === 'lunch') {
      if (t >= P * 8) f.actT = Math.round(P * 3);           // 앉아서 먹는 칸 반복
      if (t > P * 3 && G.frame % 20 === 0) { if (f.hp < f.max) f.hp++; if (near(f, p, 70)) { if (p.hp < p.max) p.hp++; } }
      if (keys.left || keys.right || keys.jump) f.act = null;
    }
  }
  // 맞기 전에: 양동이, 죽은 척, 깃발, 효자손
  function hitMe(f, amount, kbDir) {
    const front = kbDir === -f.dir;
    if (f.bucket) {
      if (front && !f.bucketDent) { f.bucketDent = true; f.bucketT = 0; sfx('bucket_hit'); say(f.x, f.y - 70, PROPS.bucket[2]); fx('fx_impact', f.x + f.dir * 10, f.y - 50, 1, 0.6); log('양동이가 망치를 막았어요'); return false; }
      f.bucket = false; f.bucketDent = false; f.bucketOff = 1;
    }
    if (f.act === 'faint') say(f.x, f.y - 50, LINES.faintHit);
    if (f.kneel) { say(f.x, f.y - 70, PROPS.flag[2]); f.kneel = false; }
    if (f.act === 'prop_stick' && !f.broken) { f.broken = true; f.actT = Math.round(per('prop_stick') * 6); sfx('stick_break'); say(f.x, f.y - 70, PROPS.stick[2]); return true; }
    if (f.act === 'prop_lunch') say(f.x, f.y - 70, PROPS.lunch[2]);
    sfx('me_hurt'); setFace(2);
    if (f.act !== 'charge' || f.held) act(f, 'hurt');
    return true;
  }

  function drawMe(ctx, f, part) {
    if (!sheet('me_idle')) return false;                   // 전용 그림이 없으면 보통 추랑이 그림으로
    if (f.hp <= 0 || f.exited) return true;                // 쓰러지면 들것이 대신 나옵니다
    if (part && part !== 'body') return true;
    let name = 'me_idle', fr = frameOf('me_idle', G.frame);
    if (f.act === 'hit') { name = 'me_hit'; fr = frameOf(name, f.actT); }
    else if (f.act === 'charge') { name = 'me_charge'; fr = frameOf(name, f.actT); }
    else if (f.act === 'shoot') { name = 'me_shoot'; fr = frameOf(name, f.actT); }
    else if (f.act === 'hurt') { name = 'me_hurt'; fr = frameOf(name, f.actT); }
    else if (f.act === 'faint') { name = 'me_faint'; fr = frameOf(name, f.actT); if (fr >= 3 && fr <= 5 && f.actT % 180 > 150) fr = 5; else if (fr === 5 && !f.rising) fr = 4; }
    else if (f.act === 'tease') { name = 'me_tease'; fr = frameOf(name, f.actT); }
    else if (f.act && f.act.startsWith('prop_')) {
      name = f.act; fr = frameOf(name, f.actT);
      if (name === 'prop_water' && fr >= 3) name = null;   // 3~6은 날아가는 물병 칸
      if (name === 'prop_gift') name = null;
    } else if (f.dashT > 0) { name = 'me_dash'; fr = 1 + (frameOf('me_dash', G.frame) % 6); }
    else if (!f.onGround) { name = 'me_jump'; fr = f.flipT > 0 ? (f.flipT > 10 ? 4 : 5) : f.vy < -2 ? 3 : f.vy < 1 ? 2 : 6; }
    else if (Math.abs(f.vx) > 0.2) { name = 'me_run'; fr = frameOf(name, G.frame); }
    if (!name) { name = 'me_idle'; fr = frameOf('me_idle', G.frame); }
    if (f.bucket || f.bucketOff) {
      // 양동이: 3번 칸(쓰고 두리번), 막은 뒤 4~5, 벗겨지면 6~7
      let bf = 3;
      if (f.bucketDent) { f.bucketT = (f.bucketT || 0) + 1; bf = f.bucketT < per('prop_bucket') * 2 ? 4 + Math.floor(f.bucketT / per('prop_bucket')) : 3; }
      if (f.bucketOff) { bf = 6 + Math.min(1, Math.floor(f.bucketOff / per('prop_bucket'))); if (++f.bucketOff > per('prop_bucket') * 2) f.bucketOff = 0; }
      if (!f.act || f.act === 'hurt') { name = 'prop_bucket'; fr = bf; }
    }
    if (f.act === 'prop_flag' && f.kneel && !f.smack) fr = 4 + (Math.floor(f.actT / per('prop_flag')) % 2);
    const blink = f.flash > 0 && f.flash % 4 < 2 ? 0.55 : 1;
    if (!draw(ctx, name, fr, f.x, f.y, f.dir, blink)) draw(ctx, 'me_idle', frameOf('me_idle', G.frame), f.x, f.y, f.dir, blink);
    ctx.save(); ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#1b1426'; ctx.fillStyle = '#ffd98a';
    const tag = (f.tag || '') + '  ' + Math.ceil(f.hp) + '/' + f.max;
    ctx.strokeText(tag, f.x, f.y - 74); ctx.fillText(tag, f.x, f.y - 74); ctx.restore();
    return true;
  }

  function spawnMe(name, x) {
    const old = me(); if (old) return '이미 나와 있어요';
    const p = G.player;
    const f = G.debug.spawnFoe('guard', clampX(x ?? p.x + (p.x < G.layout.width / 2 ? 180 : -180)), ground());
    f.hp = f.max = Math.round(p.max * 1.15);               // 라그 최대 체력의 115%
    Object.assign(f, { liveMe: true, noClear: true, state: 'move', t: 0, drive, liveDraw: drawMe, liveHit: hitMe, onDown: meDown, dir: Math.sign(p.x - f.x) || 1, act: null });
    f.tag = myName = String(name || '').trim().slice(0, 10) || '수상한 추랑이';
    keys = {};
    stats.spawn++;
    say(f.x, f.y - 70, stats.spawn === 1 ? LINES.first : stats.spawn === 2 ? LINES.again : LINES.last);
    fx('fx_dust', f.x, f.y, 1, 1.1); sfx('me_enter'); setFace(1);
    return '';
  }
  function meDown(f) {                                     // 쓰러짐: 반창고 붙이고 들것에 실려 나갑니다
    if (f.exited) return; f.exited = true;
    say(f.x, f.y - 60, rand(LINES.dead));
    objs.push({ kind: 'exit', x: f.x, y: f.y, dir: Math.sign(f.x - G.player.x) || 1, t: 0, life: 200 });
    sfx('me_exit'); setFace(6, 6000);
    log('추랑이가 쓰러졌어요. 다시 부를 수 있어요.');
  }
  function leave(silent) {
    const f = me(); if (!f) return '나와 있는 추랑이가 없어요';
    if (!silent) say(f.x, f.y - 70, LINES.leave);
    fx('fx_dust', f.x, f.y, 1, 1.1);
    f.exited = true; f.hp = 0; f.state = 'down'; f.t = 1; f.killed = true;
    return '';
  }
  function setProp(id) { if (!PROPS[id]) return '모르는 소품'; myProp = id; const f = me(); if (f) { f.bucket = false; if (f.act && f.act.startsWith('prop_')) f.act = null; f.kneel = false; } return ''; }

  // ---------- 가짜 선물 (망치로 칠 수 있게 게임의 적 칸을 빌립니다) ----------
  function liveThing(x, y, more) {
    const f = G.debug.spawnFoe('guard', clampX(x), y);
    Object.assign(f, { noClear: true, liveObj: true, state: 'move', t: 0, act: null, vx: 0, dir: 1 }, more);
    const paint = more.liveDraw; f.liveDraw = (ctx, g, part) => (g.gone ? true : paint(ctx, g, part));
    f.tag = '';
    return f;
  }
  const gone = (f) => { f.hp = 0; f.state = 'down'; f.t = 1; f.killed = true; f.gone = true; };
  function placeGift(f) {
    liveThing(f.x + f.dir * 46, ground(), {
      phase: 'wait', pt: 0,
      drive(g) {
        const p = G.player; g.vx = 0; g.pt++;
        if (g.phase === 'wait' && g.pt > 30 && Math.abs(p.x - g.x) < 56 && Math.abs(p.y - g.y) < 50) { g.phase = 'shake'; g.pt = 0; }
        if (g.phase === 'shake' && g.pt >= per('prop_gift') * 2) {
          g.phase = 'pop'; g.pt = 0; sfx('parcel_open');
          const m = me();
          if (m) { m.x = g.x; m.y = g.y; m.vx = 0; m.vy = -6; m.onGround = false; m.act = null; }
          if (Math.abs(p.x - g.x) < 64) { if (G.debug.hurtPlayer(12, g.x) !== false) { fx('fx_impact', p.x, p.y - 26, 1, 0.7); log('가짜 선물에 속았어요!'); setFace(1); } }
        }
        if (g.phase === 'pop' && g.pt >= per('prop_gift') * 3) { g.phase = 'flat'; g.pt = 0; }
        if ((g.phase === 'flat' || g.phase === 'open') && g.pt > 70) gone(g);
        if (g.phase === 'wait' && g.pt > 1800) gone(g);
      },
      liveHit(g) {
        if (g.phase === 'wait' || g.phase === 'shake') { g.phase = 'open'; g.pt = 0; healRag(20); say(g.x, g.y - 60, PROPS.gift[2]); fx('fx_impact', g.x, g.y - 20, 1, 0.6); log('라그가 선물을 먼저 열었어요'); }
        return false;
      },
      liveDraw(ctx, g, part) {
        if (part && part !== 'body') return true;
        const P = per('prop_gift');
        const fr = g.phase === 'shake' ? 1 + Math.floor(g.pt / (P / 2)) % 2 : g.phase === 'pop' ? 3 + Math.min(2, Math.floor(g.pt / P)) : g.phase === 'open' ? 6 : g.phase === 'flat' ? 7 : 0;
        return draw(ctx, 'prop_gift', fr, g.x, g.y, 1, g.pt > 50 && (g.phase === 'flat' || g.phase === 'open') ? 1 - (g.pt - 50) / 20 : 1);
      },
    });
  }

  // ============================================================
  //  잡았다, 요놈 (조종판 화면을 누른 채 끌기)
  // ============================================================
  const GRAB_LINES = ['잠깐만 빌려 갈게요.', '어디로 모셔다 드릴까요?', '생각보다 무거우시네요.', '발버둥 치지 마세요.'];
  let target = null, lastMove = 0, prevTarget = null, vel = { x: 0, y: 0 }, holding = false, blocked = false, swings = 0, lastAttack = null, after = null, grabSaid = 0;
  function mouse(m) {
    if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
    const x = Math.max(0, Math.min(1, m.x)) * W, y = Math.max(0, Math.min(1, m.y)) * H;
    lastMove = Date.now();
    if (!m.down) { if (target && holding && !blocked) letGo(); target = null; blocked = false; return; }
    if (blocked) return;                                   // 탈출 뒤에는 한 번 떼었다 다시 눌러야 잡힙니다
    if (prevTarget) { vel.x = vel.x * 0.5 + (x - prevTarget.x) * 0.5; vel.y = vel.y * 0.5 + (y - prevTarget.y) * 0.5; }
    prevTarget = { x, y };
    target = { x, y };
  }
  function release() { if (holding) letGo(true); target = null; blocked = false; }
  function letGo(quiet) {
    const p = G.player; holding = false; prevTarget = null;
    if (quiet || !p) return;
    const speed = Math.hypot(vel.x, vel.y);
    const hx = p.x, hy = p.y - 48;
    if (speed > 5) {
      p.vx = Math.max(-12, Math.min(12, vel.x * 1.1)); p.vy = Math.max(-9, Math.min(-3, vel.y * 0.6 - 3)); p.onGround = false;
      after = { name: 'grab_throw', x: hx, y: hy, dir: Math.sign(vel.x) || 1, t: 0, life: length('grab_throw') };
      say(hx, hy - 40, '택배 내려놓고 갑니다.'); sfx('grab_throw'); log('추랑이가 라그를 던졌습니다!');
    } else if (p.y >= ground() - 10) {
      after = { name: 'grab_pat', follow: true, t: 0, life: length('grab_pat') * 2, dir: 1 };
      say(hx, hy - 40, '안전하게 모셨습니다.');
    } else {
      after = { name: 'grab_throw', x: hx, y: hy, dir: 1, t: Math.round(per('grab_throw') * 4), life: length('grab_throw') };
    }
    vel = { x: 0, y: 0 };
  }
  function grabTick() {
    const p = G.player;
    if (window.DAY200?.active || Date.now() - lastMove > 2500) { if (holding) letGo(true); target = null; }
    const on = !!(target && p && G.state === 'play' && !G.paused);
    if (on && !holding) { holding = true; swings = 0; lastAttack = p.attack; stats.grab++; after = null; sfx('grab_start'); if (Date.now() - grabSaid > 3000) { grabSaid = Date.now(); say(p.x, p.y - 100, rand(GRAB_LINES)); log('추랑이가 라그를 붙잡았습니다!'); } }
    if (!on && holding) letGo(true);
    if (!on) return;
    const camX = G.camX || 0;
    const x = Math.max(12, Math.min(G.layout.width - 12, target.x + camX)), y = Math.max(50, Math.min(ground(), target.y + 20));
    p.x += (x - p.x) * 0.3; p.y += (y - p.y) * 0.3; p.vx = 0; p.vy = 0; p.dash = 0;
    // 붙잡힌 라그가 망치를 세 번 휘두르면 손을 놓습니다
    if (p.attack && p.attack !== lastAttack) { swings++; sfx('me_slap', 0.5); }
    lastAttack = p.attack;
    if (swings >= 3) {
      holding = false; target = null; blocked = true; stats.escape++;
      after = { name: 'grab_escape', x: p.x, y: p.y - 48, dir: 1, t: 0, life: length('grab_escape'), rise: true };
      fx('fx_bump', p.x, p.y - 96, 1, 0.8, 60);
      say(p.x, p.y - 100, rand(['아야! 손 놨어요!', '머리에 혹 났잖아요!'])); sfx('grab_escape'); setFace(2);
      log('라그가 탈출했습니다!');
    }
  }

  // ============================================================
  //  후원 반송 서비스 (택배)
  // ============================================================
  const PARCEL = {
    water: [0, '물병 세트! 생명 +30'], bundle: [1, '추랑이 다섯 마리 묶음 배송!'], bomb: [2, '폭발물 주의!'],
    frozen: [3, '냉동 배송입니다!'], mystery: [4, '수상한 선물이 열렸습니다!'], self: [5, '보낸 사람이 직접 도착했습니다!'],
  };
  const PARCEL_TALK = ['택배 왔어요!', '문 앞에 두고 갑니다.', '배송비는 마음으로 받습니다.', '취급 주의. 살아 있습니다.', '흔들지 마세요.', '안에 뭐가 들었을까요?'];
  function parcel(what, x01) {
    if (!PARCEL[what]) return '모르는 택배';
    if (what === 'bundle' && boss()) return '보스전에는 일반 추랑이를 부를 수 없어요';
    const x = clampX((Number.isFinite(x01) ? Math.max(0, Math.min(1, x01)) : (G.player.x - (G.camX || 0)) / W) * W + (G.camX || 0));
    stats.sent++;
    liveThing(x, -30, {
      phase: 'fall', pt: 0, what,
      drive(g) {
        g.pt++; g.vx = 0;
        if (g.phase === 'fall') { g.vy = Math.min(g.vy, 1.2); if (g.pt === 1) sfx('parcel_fall', 0.6); if (g.onGround) { g.phase = 'land'; g.pt = 0; sfx('parcel_land'); fx('fx_dust', g.x, g.y, 1, 1); } }
        else if (g.phase === 'land' && g.pt >= 90) { g.phase = 'open'; g.pt = 0; sfx('parcel_open'); }   // 닿고 1.5초는 반송할 수 있습니다
        else if (g.phase === 'open' && g.pt === Math.round(per('parcel_open') * 6)) openParcel(g);
        else if (g.phase === 'open' && g.pt > per('parcel_open') * 6 + 80) gone(g);
      },
      liveHit(g, amount, kbDir) {
        if (g.phase === 'open') return false;
        returnParcel(g, kbDir || (Math.sign(g.x - G.player.x) || 1));
        return false;
      },
      liveDraw(ctx, g, part) {
        if (part && part !== 'body') return true;
        if (g.phase === 'fall') return draw(ctx, 'parcel_fall', frameOf('parcel_fall', g.pt), g.x, g.y, 1);
        if (g.phase === 'land') return draw(ctx, 'parcel_open', Math.min(1, Math.floor(g.pt / per('parcel_open'))), g.x, g.y, 1);
        const fr = 2 + Math.min(5, Math.floor(g.pt / per('parcel_open')));
        const fade = g.pt > per('parcel_open') * 6 + 60 ? 1 - (g.pt - per('parcel_open') * 6 - 60) / 20 : 1;
        draw(ctx, 'parcel_open', fr, g.x, g.y, 1, fade);
        if (g.pt >= per('parcel_open') * 6) draw(ctx, 'parcel_contents', PARCEL[g.shown || g.what][0], g.x, g.y - 46 - Math.min(14, (g.pt - per('parcel_open') * 6) * 0.6), 1, fade, 0.7);
        return true;
      },
    });
    say(x, 40, rand(PARCEL_TALK), '#fff1c9');
    return '';
  }
  function openParcel(g) {
    const p = G.player; let what = g.what;
    if (what === 'mystery') { what = rand(['water', 'bomb', 'frozen', 'water', 'self']); }
    g.shown = g.what;
    shout(PARCEL[g.what][1]);
    if (what === 'water') healRag(30);
    else if (what === 'bundle') { const pool = (D.CHAPTERS[G.chapter].pool || []).slice(0, 6); for (let i = 0; i < 5 && pool.length; i++) G.debug.spawnFoe(rand(pool), clampX(g.x + (i - 2) * 40), ground()); G.clearTimer = 0; }
    else if (what === 'bomb') { fx('fx_impact', g.x, g.y - 20, 1, 1.4); fx('fx_dust', g.x, g.y, 1, 1.4); G.quake = Math.max(G.quake || 0, 12); if (Math.abs(p.x - g.x) < 84) G.debug.hurtPlayer(20, g.x); }
    else if (what === 'frozen') { p.dSlow = Math.max(p.dSlow || 0, 240); say(p.x, p.y - 60, '꽁꽁!', '#bfe8ff'); }
    else if (what === 'self') { const m = me(); if (m) { m.x = g.x; m.y = g.y - 10; m.vy = -6; m.onGround = false; } else spawnMe(myName, g.x); say(g.x, g.y - 80, '제가 내용물이었습니다.'); }
    log('라그가 택배를 받았어요: ' + PARCEL[g.what][1]);
  }
  function returnParcel(g, dir) {
    gone(g); stats.returned++;
    sfx('parcel_return');
    objs.push({ kind: 'fly', x: g.x, y: g.y - 30, vx: dir * 7, vy: -6, t: 0, life: 70 });
    fx('fx_impact', g.x, g.y - 30, dir, 0.8);
    say(g.x, g.y - 70, rand(['수취인 부재중입니다.', '반송 신청하셨습니다.', '반송비는 보내신 분 부담입니다.']), '#fff1c9');
    const w = g.what;
    if (w === 'water') { if (me()) { healMe(30); say(me().x, me().y - 70, '그거 제 건데요.'); } }
    else if (w === 'bomb') {
      const t = G.foes.filter((f) => live(f) && !f.liveObj && !f.liveMe).sort((a, b) => Math.abs(a.x - g.x) - Math.abs(b.x - g.x))[0];
      if (t) setTimeout(() => { if (live(t)) { G.debug.damageFoe(t, 40, dir, 5); objs.push({ kind: 'fx', name: 'fx_impact', x: t.x, y: t.y - 30, dir: 1, t: 0, life: length('fx_impact'), size: 1.3 }); } }, 450);
    } else if (w === 'frozen') { for (const f of G.foes) if (live(f) && !f.liveObj && !f.liveMe) f.stun = Math.max(f.stun || 0, f.boss ? 90 : 180); }
    else if (w === 'self') { const m = me(); if (m) { m.hp = Math.max(1, m.hp - 15); act(m, 'hurt'); say(m.x, m.y - 70, '파손된 상품입니다.'); } }
    else if (w === 'mystery') say(g.x, g.y - 90, '정체: ' + rand(['물병 세트', '폭탄', '냉동식품', '보낸 사람']), '#fff1c9');
    log('방송인이 택배를 반송했어요!', { crash: true, what: w });
  }

  // ============================================================
  //  그리기 (월드 위, 화면 위)
  // ============================================================
  function world(ctx) {
    const p = G.player;
    for (let i = objs.length - 1; i >= 0; i--) {
      const o = objs[i];
      if (!G.paused) o.t++;
      if (o.kind === 'fx') draw(ctx, o.name, frameOf(o.name, o.t), o.x, o.y, o.dir, 1, o.size);
      else if (o.kind === 'bottle') {
        if (!G.paused && !o.landed) { o.vy += 0.25; o.x += o.vx; o.y += o.vy; if (o.y >= ground() - 6) { o.y = ground() - 6; o.landed = true; } }
        draw(ctx, 'prop_water', o.landed ? 7 : 3 + Math.floor(o.t / 4) % 4, o.x, o.y, o.dir, 1, 0.6);
        const m = me();
        if (o.t > 12 && Math.abs(p.x - o.x) < 26 && Math.abs(p.y - o.y) < 40) { healRag(20); say(o.x, o.y - 40, PROPS.water[2]); fx('fx_water', o.x, ground(), 1, 0.7); sfx('parcel_open', 0.4); log('라그가 물병을 가로챘어요'); o.t = o.life; }
        else if (m && o.t > 30 && Math.abs(m.x - o.x) < 26 && Math.abs(m.y - o.y) < 40) { healMe(20); fx('fx_water', o.x, ground(), 1, 0.7); log('내 추랑이가 물병을 마셨어요'); o.t = o.life; }
      } else if (o.kind === 'exit') {
        if (!G.paused && o.t > per('me_exit') * 4) o.x += o.dir * 1.8;
        const fr = o.t < per('me_exit') * 4 ? frameOf('me_exit', o.t) : 4 + Math.floor((o.t - per('me_exit') * 4) / per('me_exit')) % 8;
        draw(ctx, 'me_exit', fr, o.x, o.y, o.dir, o.t > o.life - 20 ? (o.life - o.t) / 20 : 1);
      } else if (o.kind === 'fly') {
        if (!G.paused) { o.x += o.vx; o.y += o.vy; o.vy += 0.15; }
        draw(ctx, 'parcel_return', 2 + Math.floor(o.t / 4) % 6, o.x, o.y, 1);
      }
      if (o.t >= o.life) objs.splice(i, 1);
    }
    // 잡았다 요놈
    if (holding && p) {
      const still = Math.hypot(vel.x, vel.y) < 0.8;
      if (!draw(ctx, 'grab_hold', (still ? 4 : 0) + Math.floor(G.frame / per('grab_hold')) % 4, p.x, p.y - 48, 1)) oldHolder(true);
      else oldHolder(false);
    } else oldHolder(false);
    if (after) {
      if (!G.paused) after.t++;
      const x = after.follow ? p.x : after.x, y = after.follow ? p.y - 48 : after.y - (after.rise ? after.t * 1.6 : 0);
      draw(ctx, after.name, frameOf(after.name, after.t), x, y, after.dir);
      if (after.t >= after.life) after = null;
    }
  }
  // grab 시트가 아직 없을 때만 예전 붙잡기 그림(화면 위 DOM)을 씁니다.
  let holderEl = null;
  function oldHolder(show) {
    const frame = document.getElementById('frame');
    if (!show) { if (holderEl) holderEl.hidden = true; return; }
    if (!holderEl) {
      holderEl = document.createElement('div');
      holderEl.style.cssText = 'position:absolute;z-index:4;width:12.5%;aspect-ratio:1;pointer-events:none;background:url(assets/fx/grab-churang.png) 0 0/200% 100%;image-rendering:pixelated';
      frame.appendChild(holderEl);
    }
    const p = G.player;
    holderEl.hidden = false;
    holderEl.style.left = (p.x - (G.camX || 0) - 40) / W * 100 + '%';
    holderEl.style.top = (p.y - 46 - 64) / H * 100 + '%';
    holderEl.style.backgroundPositionX = Math.floor(Date.now() / 180) % 2 ? '100%' : '0';
  }
  // 화면 위: 조종판에서 보낸 후원창 오른쪽 끝에서 고개를 내미는 내 추랑이
  function screen(ctx) {
    for (const e of G.fx) {
      if (e.type !== 'donation' || !e.key) continue;
      const k = e.t / e.life, slide = Math.min(1, (1 - k) * 8, k * 8), y = 30 - (1 - slide) * 130, x = W / 2 + 170;
      const age = e.life - e.t, dead = Date.now() < faceUntil && face === 6;
      const fr = dead ? 6 + Math.floor(age / 8) % 2 : e.good ? 4 + Math.floor(age / 8) % 2 : Math.floor(age / 8) % 4;
      ctx.save(); ctx.globalAlpha = Math.min(1, slide * 1.2);
      draw(ctx, 'ui_donation', fr, x - 6, y + 92, 1, 1, 0.55);
      ctx.restore();
    }
  }

  function tick() {
    if (G.state === 'play' && !G.paused) grabTick();
    const f = G.foes.find((x) => x.liveMe && !x.exited && x.hp <= 0);
    if (f) meDown(f);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  function status() {
    const f = me(), b = boss();
    const faceNow = Date.now() < faceUntil ? face : f ? (f.idleT > 900 ? 7 : f.hp < f.max * 0.3 ? 4 : 0) : 0;
    return { prop: myProp, face: faceNow, bossHp: b ? Math.round(b.hp / b.max * 100) : -1, bossName: b ? (b.tag || b.kind) : '', holding, stats };
  }

  window.LIVEPLAY = {
    me, pad, spawnMe, leave, setProp, parcel, mouse, release, world, screen, status, sfx,
    props: PROP_IDS, parcels: Object.keys(PARCEL),
    hook(o) { if (o.tell) tell = o.tell; if (o.shout) shout = o.shout; },
  };
})();
