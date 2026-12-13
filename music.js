/* 배경음악: 전자음 연주 장치와 곡. 16칸 = 1마디, 한 바퀴 = 16마디. 게임(view.js)과 music-room.html이 함께 씁니다. */
(function () {
  'use strict';
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // ---------- 악기 ----------
  function makeBand(ctx, out) {
    const master = ctx.createDynamicsCompressor();
    master.threshold.value = -16; master.ratio.value = 4; master.attack.value = 0.004; master.release.value = 0.18;
    const level = ctx.createGain(); level.gain.value = 0.8;
    master.connect(level); level.connect(out);

    const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

    // 잔향: 줄어드는 잡음을 방 울림으로 씁니다.
    const verb = ctx.createConvolver();
    const ir = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.6), ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
    verb.buffer = ir;
    const verbOut = ctx.createGain(); verbOut.gain.value = 0.32; verb.connect(verbOut); verbOut.connect(master);

    // 메아리
    const delay = ctx.createDelay(2), back = ctx.createGain(), dull = ctx.createBiquadFilter(), delayOut = ctx.createGain();
    delay.delayTime.value = 0.33; back.gain.value = 0.34; dull.type = 'lowpass'; dull.frequency.value = 2400; delayOut.gain.value = 0.5;
    delay.connect(dull); dull.connect(back); back.connect(delay); dull.connect(delayOut); delayOut.connect(master);

    const duck = ctx.createGain(); duck.connect(master);   // 킥이 칠 때 잠깐 눌리는 줄(베이스·패드)

    function panned(node, pan, dest) {
      if (!pan || !ctx.createStereoPanner) { node.connect(dest); return; }
      const p = ctx.createStereoPanner(); p.pan.value = pan; node.connect(p); p.connect(dest);
    }
    // 소리 크기 곡선: 올라갔다가 버티고 사라짐
    function env(t, peak, attack, hold, release, pan, dest, sends) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + attack);
      g.gain.setValueAtTime(peak, t + attack + hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release);
      panned(g, pan, dest || master);
      for (const [bus, amount] of sends || []) { const s = ctx.createGain(); s.gain.value = amount; g.connect(s); s.connect(bus); }
      return { in: g, end: t + attack + hold + release + 0.02 };
    }
    function osc(type, freq, cents, t, end, dest) {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = cents;
      o.connect(dest); o.start(t); o.stop(end);
      return o;
    }
    function lowpass(t, from, to, time, q, dest) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.Q.value = q;
      f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + time);
      f.connect(dest);
      return f;
    }
    function hiss(t, dur, vol, type, freq, pan, sends) {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
      const e = env(t, vol, 0.001, 0, dur, pan, master, sends);
      s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = 0.8;
      s.connect(f); f.connect(e.in); s.start(t, Math.random()); s.stop(e.end);
    }

    return {
      delay,
      kick(t, vol) {
        const e = env(t, vol, 0.002, 0.02, 0.22, 0, master);
        const o = osc('sine', 165, 0, t, e.end, e.in);
        o.frequency.exponentialRampToValueAtTime(46, t + 0.11);
        hiss(t, 0.012, vol * 0.25, 'highpass', 2500, 0);
        duck.gain.setValueAtTime(0.45, t); duck.gain.linearRampToValueAtTime(1, t + 0.17);
      },
      snare(t, vol) {
        hiss(t, 0.17, vol, 'bandpass', 1900, 0, [[verb, 0.6]]);
        const e = env(t, vol * 0.8, 0.001, 0, 0.11, 0, master);
        osc('triangle', 215, 0, t, e.end, e.in).frequency.exponentialRampToValueAtTime(150, t + 0.1);
      },
      clap(t, vol) { for (const d of [0, 0.012, 0.025]) hiss(t + d, d ? 0.05 : 0.18, vol * 0.7, 'bandpass', 1300, 0, [[verb, 0.8]]); },
      hat(t, vol, open) { hiss(t, open ? 0.2 : 0.035, vol, 'highpass', 8200, open ? -0.25 : 0.25); },
      crash(t, vol) { hiss(t, 1.3, vol, 'highpass', 4800, 0.1, [[verb, 0.5]]); },
      bass(t, m, dur, vol) {
        const e = env(t, vol, 0.004, dur * 0.7, dur * 0.3 + 0.04, 0, duck);
        const f = lowpass(t, 1500, 240, Math.min(0.18, dur), 6, e.in);
        osc('sawtooth', hz(m), 0, t, e.end, f);
        osc('square', hz(m - 12), 0, t, e.end, f);
        osc('sine', hz(m), 0, t, e.end, e.in);
      },
      pad(t, notes, dur, vol) {
        notes.forEach((m, i) => {
          const e = env(t, vol, 0.12, dur - 0.14, 0.35, (i - 1) * 0.45, duck, [[verb, 0.6]]);
          const f = lowpass(t, 900, 2000, dur, 0.7, e.in);
          for (const c of [-12, 11]) osc('sawtooth', hz(m), c, t, e.end, f);
        });
      },
      pluck(t, m, vol, pan) {
        const e = env(t, vol, 0.002, 0.01, 0.13, pan, master, [[delay, 0.55]]);
        osc('sawtooth', hz(m), 0, t, e.end, lowpass(t, 3800, 500, 0.12, 5, e.in));
      },
      lead(t, m, dur, vol) {
        const e = env(t, vol, 0.012, Math.max(0.03, dur - 0.05), 0.09, 0, master, [[delay, 0.3], [verb, 0.35]]);
        const f = lowpass(t, 5200, 2300, Math.min(0.3, dur), 2, e.in);
        const lfo = ctx.createOscillator(), depth = ctx.createGain();   // 긴 음은 뒤늦게 떨림
        lfo.frequency.value = 5.6; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(dur > 0.3 ? 16 : 0, t + 0.35);
        lfo.connect(depth); lfo.start(t); lfo.stop(e.end);
        for (const [type, cents] of [['sawtooth', -8], ['sawtooth', 8], ['square', 0]]) depth.connect(osc(type, hz(m), cents, t, e.end, f).detune);
      },
    };
  }

  // ---------- 곡 ----------
  const chord = (r, ...v) => ({ r, v });
  const Am = chord(33, 57, 60, 64), F = chord(41, 57, 60, 65), C = chord(36, 55, 60, 64), G = chord(31, 55, 59, 62), Dm = chord(38, 57, 62, 65);
  const E = chord(40, 56, 59, 64), Gm = chord(31, 58, 62, 67), Eb = chord(39, 58, 63, 67), Bb = chord(34, 58, 62, 65), Cm = chord(36, 55, 60, 63);
  const D = chord(38, 57, 62, 66), Em = chord(40, 55, 59, 64), B = chord(35, 54, 59, 63), Fsm = chord(42, 57, 61, 66), A = chord(33, 57, 61, 64);
  const Bm = chord(35, 59, 62, 66), Fs = chord(42, 58, 61, 66), Ab = chord(32, 56, 60, 63), Fm = chord(41, 56, 60, 65), Db = chord(37, 56, 61, 65);
  const at = (line, i) => line.filter((n) => n[0] === i);

  // 무늬 문자열은 16칸. 베이스: x 근음, o 한 옥타브 위, 5 다섯째 음.
  function song(o) {
    o.swing = o.swing || 0;
    o.play = function (b, t, spb, bar, i) {
      const c = o.chords[bar % o.chords.length], back = bar >= 8;
      const on = (p) => !!p && p[i] === 'x';
      if (i === 0 && bar % 8 === 0 && o.crash) b.crash(t, o.crash);
      if (on(o.kick)) b.kick(t, o.kickVol || 0.55);
      if (on(o.snare)) b.snare(t, o.snareVol || 0.16);
      if (on(o.clap)) b.clap(t, 0.13);
      if (o.fill && bar % 8 === 7 && i >= 12) b.snare(t, 0.05 + (i - 12) * 0.03);   // 여덟 마디 끝 몰아치기
      if (on(o.open)) b.hat(t, 0.06, true); else if (on(o.hat)) b.hat(t, i % 4 === 0 ? 0.045 : 0.03);
      const n = o.bass && o.bass[i];
      if (n && n !== '.') b.bass(t, c.r + (n === 'o' ? 12 : n === '5' ? 7 : 0), spb * o.bassLen, o.bassVol || 0.18);
      if (i === 0 && o.pad) b.pad(t, c.v, spb * 16, o.pad);
      const arp = back ? o.arpBack || o.arp : o.arp;   // 뒷부분은 반주가 더 촘촘해짐
      if (on(arp)) {
        const k = arp.slice(0, i).split('x').length - 1;
        b.pluck(t, c.v[k % 3] + (k % 6 < 3 ? 12 : 24), o.arpVol || 0.024, k % 2 ? 0.5 : -0.5);
      }
      for (const note of at(o.lead[bar % o.lead.length], i)) {
        b.lead(t, note[1], spb * note[2], o.leadVol || 0.04);
        if (back) b.pluck(t + spb * 2, note[1] + 12, 0.012, 0.45);
      }
    };
    return o;
  }

  // 큰손전: 2번 시안 그대로
  const sponsor = {
    name: '큰손전', desc: '큰손 후원 추랑이 (고르신 2번 그대로)', bpm: 126, swing: 0,
    chords: [Dm, Dm, Bb, C, Dm, Dm, Gm, A, Bb, C, Dm, Dm, Bb, C, Gm, A],
    lead: [
      [[0, 69, 6], [6, 74, 2], [8, 72, 8]],
      [[2, 69, 2], [4, 70, 2], [6, 69, 2], [8, 65, 6]],
      [[0, 70, 6], [6, 74, 2], [8, 77, 8]],
      [[0, 76, 4], [4, 74, 4], [8, 72, 4], [12, 67, 4]],
      [[0, 69, 6], [6, 74, 2], [8, 81, 8]],
      [[0, 79, 2], [2, 77, 2], [4, 76, 2], [6, 77, 8]],
      [[0, 74, 6], [6, 70, 2], [8, 79, 8]],
      [[0, 81, 6], [6, 79, 2], [8, 76, 4], [12, 73, 4]],
      [[0, 82, 4], [6, 81, 2], [8, 77, 8]],
      [[0, 84, 4], [6, 82, 2], [8, 79, 8]],
      [[0, 81, 3], [3, 77, 3], [6, 74, 2], [8, 81, 3], [11, 84, 5]],
      [[0, 86, 12], [12, 84, 2], [14, 81, 2]],
      [[0, 82, 4], [6, 81, 2], [8, 77, 4], [12, 82, 4]],
      [[0, 84, 4], [6, 86, 2], [8, 88, 8]],
      [[0, 89, 4], [4, 86, 4], [8, 82, 4], [12, 79, 4]],
      [[0, 81, 8], [8, 85, 4], [12, 88, 4]],
    ],
    play(b, t, spb, bar, i) {
      const c = this.chords[bar], back = bar >= 8;
      if (i === 0 && bar % 8 === 0) b.crash(t, 0.11);
      if (i % 4 === 0 && !(bar === 15 && i >= 8)) b.kick(t, 0.62);
      if (i === 4 || i === 12) b.clap(t, 0.14);
      if (bar === 15 && i >= 8) b.snare(t, 0.04 + (i - 8) * 0.022);          // 되돌아가기 전 몰아치기
      if (i % 4 === 2) b.hat(t, 0.07, true); else if (i % 2 === 1) b.hat(t, 0.03);
      if (i % 4 >= 2) b.bass(t, c.r + (i === 7 || i === 14 ? 12 : 0), spb * 0.9, 0.19);
      if (i === 0) b.pad(t, c.v, spb * 16, 0.018);
      if (back) b.pluck(t, c.v[[0, 1, 2, 1][i % 4]] + (i % 8 < 4 ? 12 : 24), 0.028, i % 2 ? 0.5 : -0.5);
      else if ([0, 3, 6, 10, 13].includes(i)) b.pluck(t, c.v[i % 3] + 12, 0.026, -0.35);
      for (const n of at(this.lead[bar], i)) b.lead(t, n[1] - (back ? 12 : 0), spb * n[2], 0.042);
    },
  };

  const gate = song({
    name: '바람받이 성벽', desc: '시작 화면과 1장', bpm: 100, chords: [Am, F, C, G, Am, F, Dm, E],
    kick: 'x.........x.....', snare: '....x.......x...', snareVol: 0.09, hat: '..x...x...x...x.',
    bass: 'x.....x...5.....', bassLen: 3, pad: 0.02, arp: 'x..x..x...x..x..', arpBack: 'x.x.x.x.x.x.x.x.',
    lead: [
      [[0, 69, 4], [6, 72, 2], [8, 76, 8]],
      [[0, 77, 6], [6, 76, 2], [8, 72, 6]],
      [[0, 76, 4], [4, 74, 2], [6, 72, 2], [8, 67, 8]],
      [[0, 71, 6], [6, 74, 2], [8, 74, 4], [12, 71, 4]],
      [[0, 69, 4], [6, 72, 2], [8, 81, 8]],
      [[0, 81, 4], [4, 79, 2], [6, 77, 2], [8, 72, 8]],
      [[0, 74, 4], [6, 77, 2], [8, 81, 4], [12, 77, 4]],
      [[0, 80, 8], [8, 76, 4], [12, 71, 4]],
    ],
  });
  const locks = song({
    name: '범람한 수로', desc: '2장', bpm: 112, chords: [Gm, Eb, Bb, F, Gm, Eb, Cm, D], crash: 0.07,
    kick: 'x...x...x...x...', clap: '....x.......x...', hat: '..x...x...x...x.',
    bass: '..x...x...x...o.', bassLen: 1.8, pad: 0.018, arp: 'x..x..x.x..x..x.', arpBack: 'x.xxx.xxx.xxx.xx',
    lead: [
      [[0, 74, 3], [3, 74, 3], [6, 70, 2], [8, 67, 6]],
      [[0, 75, 3], [3, 75, 3], [6, 70, 2], [8, 67, 4], [12, 70, 4]],
      [[0, 74, 3], [3, 77, 3], [6, 74, 2], [8, 70, 8]],
      [[0, 72, 6], [6, 69, 2], [8, 72, 4], [12, 77, 4]],
      [[0, 79, 3], [3, 79, 3], [6, 74, 2], [8, 70, 6]],
      [[0, 79, 3], [3, 75, 3], [6, 79, 2], [8, 82, 8]],
      [[0, 79, 4], [4, 75, 4], [8, 72, 4], [12, 75, 4]],
      [[0, 78, 8], [8, 74, 4], [12, 69, 4]],
    ],
  });
  const studio = song({
    name: '불 꺼진 방송실', desc: '3장', bpm: 118, chords: [Em, C, Am, B], crash: 0.07, fill: true,
    kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx',
    bass: 'x..x..x...x.o.x.', bassLen: 1.4, pad: 0.016, arp: '..x...x...x...x.', arpBack: '.xx..xx..xx..xx.',
    lead: [
      [[0, 71, 2], [3, 71, 1], [6, 76, 2], [10, 74, 2], [12, 71, 4]],
      [[0, 72, 2], [3, 72, 1], [6, 76, 2], [8, 79, 8]],
      [[0, 81, 2], [3, 79, 1], [6, 76, 2], [10, 72, 2], [12, 69, 4]],
      [[0, 71, 6], [8, 75, 4], [12, 78, 4]],
      [[0, 71, 2], [3, 71, 1], [6, 76, 2], [10, 79, 2], [12, 83, 4]],
      [[0, 84, 2], [3, 83, 1], [6, 79, 2], [8, 76, 8]],
      [[0, 76, 3], [3, 72, 3], [6, 76, 2], [8, 81, 6], [14, 79, 2]],
      [[0, 78, 8], [8, 75, 8]],
    ],
  });
  const roof = song({
    name: '새벽 전의 옥상', desc: '4장', bpm: 122, chords: [Fsm, D, A, E], crash: 0.09, fill: true,
    kick: 'x...x...x...x...', clap: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', open: '..x...x...x...x.',
    bass: '..xo..xo..xo..xo', bassLen: 0.9, pad: 0.019, arp: 'x..x..x...x..x..', arpBack: 'xxxxxxxxxxxxxxxx', arpVol: 0.02,
    lead: [
      [[0, 73, 4], [4, 78, 4], [8, 81, 6], [14, 80, 2]],
      [[0, 78, 6], [6, 74, 2], [8, 78, 8]],
      [[0, 76, 4], [4, 81, 4], [8, 85, 6], [14, 83, 2]],
      [[0, 83, 8], [8, 80, 4], [12, 76, 4]],
      [[0, 81, 4], [4, 80, 2], [6, 78, 2], [8, 73, 8]],
      [[0, 74, 4], [4, 78, 4], [8, 81, 4], [12, 86, 4]],
      [[0, 85, 6], [6, 83, 2], [8, 81, 8]],
      [[0, 83, 4], [4, 80, 4], [8, 76, 4], [12, 80, 4]],
    ],
  });
  const warden = song({
    name: '방패장전', desc: '갑문의 방패장: 느리고 묵직함', bpm: 104, chords: [Cm, Cm, Ab, G], crash: 0.11, fill: true,
    kick: 'x..x......x.....', kickVol: 0.66, snare: '........x.......', snareVol: 0.26, hat: 'x.x.x.x.x.x.x.x.',
    bass: 'x..x..x...x..x..', bassLen: 2.2, bassVol: 0.2, pad: 0.02, arpBack: 'x.....x.....x...',
    lead: [
      [[0, 60, 3], [3, 60, 3], [6, 63, 2], [8, 60, 8]],
      [[0, 67, 6], [6, 65, 2], [8, 63, 4], [12, 62, 4]],
      [[0, 63, 3], [3, 63, 3], [6, 68, 2], [8, 72, 8]],
      [[0, 71, 8], [8, 67, 4], [12, 62, 4]],
      [[0, 72, 3], [3, 72, 3], [6, 75, 2], [8, 72, 8]],
      [[0, 79, 6], [6, 77, 2], [8, 75, 4], [12, 74, 4]],
      [[0, 75, 6], [6, 72, 2], [8, 68, 8]],
      [[0, 74, 4], [4, 71, 4], [8, 67, 8]],
    ],
  });
  const fish = song({
    name: '낚시꾼전', desc: '월척 낚시꾼: 통통 튀는 쪽', bpm: 124, swing: 0.14, chords: [Am, D, Am, D, F, G, E, E], crash: 0.08, fill: true,
    kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.', open: '..............x.',
    bass: 'x..o..x.x..o..5.', bassLen: 1.3, pad: 0.013, arp: '..x...x...x...x.', arpBack: '..x.x.x...x.x.x.',
    lead: [
      [[0, 69, 1], [2, 72, 1], [4, 76, 2], [8, 72, 1], [10, 69, 1], [12, 76, 2]],
      [[0, 78, 2], [3, 74, 1], [6, 69, 2], [10, 74, 1], [12, 78, 4]],
      [[0, 81, 1], [2, 79, 1], [4, 76, 2], [8, 72, 1], [10, 76, 1], [12, 81, 2]],
      [[0, 78, 3], [3, 81, 3], [6, 86, 2], [8, 81, 6]],
      [[0, 77, 1], [2, 81, 1], [4, 84, 2], [8, 81, 1], [10, 77, 1], [12, 72, 4]],
      [[0, 79, 1], [2, 83, 1], [4, 86, 2], [8, 83, 1], [10, 79, 1], [12, 74, 4]],
      [[0, 80, 2], [4, 76, 2], [8, 71, 2], [12, 68, 2]],
      [[0, 76, 1], [2, 80, 1], [4, 83, 1], [6, 88, 6]],
    ],
  });
  const editor = song({
    name: '편집자전', desc: '컷 편집자: 뚝뚝 끊는 쪽', bpm: 134, chords: [Bm, G, Em, Fs], crash: 0.09, fill: true,
    kick: 'x.....x...xx....', snare: '....x.......x..x', hat: 'xxxxxxxxxxxxxxxx',
    bass: 'x.x...x.x.x...o.', bassLen: 1, pad: 0.014, arp: 'x..x....x..x....', arpBack: 'xx..xx..xx..xx..',
    lead: [
      [[0, 71, 1], [2, 71, 1], [3, 71, 1], [6, 74, 2], [10, 78, 1], [12, 74, 2]],
      [[0, 79, 1], [1, 79, 1], [4, 74, 2], [7, 71, 1], [10, 74, 4]],
      [[0, 76, 1], [2, 76, 1], [3, 76, 1], [6, 79, 2], [10, 83, 4]],
      [[0, 82, 3], [4, 78, 3], [8, 73, 1], [9, 73, 1], [10, 73, 1], [12, 70, 4]],
      [[0, 83, 1], [2, 83, 1], [3, 83, 1], [6, 81, 2], [10, 78, 2], [12, 74, 4]],
      [[0, 79, 2], [3, 83, 2], [6, 86, 6]],
      [[0, 83, 1], [1, 81, 1], [2, 79, 2], [6, 76, 2], [10, 71, 1], [11, 76, 1], [12, 79, 4]],
      [[0, 78, 8], [10, 82, 1], [11, 82, 1], [12, 85, 4]],
    ],
  });
  const roulette = song({
    name: '룰렛전', desc: '룰렛: 번쩍이는 춤곡 쪽', bpm: 126, chords: [Fm, Db, Eb, C], crash: 0.1, fill: true,
    kick: 'x...x...x...x...', clap: '....x.......x...', open: '..x...x...x...x.', hat: 'xx.xxx.xxx.xxx.x',
    bass: 'x.o.x.o.x.o.x.o.', bassLen: 1.2, pad: 0.015, arp: '...x..x....x..x.', arpBack: 'x.xx.x.xx.x.x.xx',
    lead: [
      [[0, 72, 2], [3, 77, 1], [6, 80, 2], [10, 77, 2], [12, 72, 2]],
      [[0, 73, 2], [3, 77, 1], [6, 80, 4], [12, 85, 4]],
      [[0, 82, 2], [3, 79, 1], [6, 75, 2], [10, 79, 2], [12, 82, 2]],
      [[0, 84, 6], [8, 76, 2], [10, 79, 2], [12, 84, 4]],
      [[0, 84, 2], [3, 80, 1], [6, 77, 2], [10, 80, 2], [12, 84, 2]],
      [[0, 85, 4], [4, 80, 4], [8, 77, 4], [12, 73, 4]],
      [[0, 75, 2], [2, 79, 2], [4, 82, 2], [6, 87, 6]],
      [[0, 88, 4], [4, 84, 4], [8, 79, 4], [12, 76, 4]],
    ],
  });
  const chat = song({
    name: '악플러전', desc: '악플러: 빠르고 다급한 쪽', bpm: 142, chords: [Em, F, Em, D, Em, F, G, F], crash: 0.1, fill: true,
    kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx',
    bass: 'xxoxxxoxxxoxxxox', bassLen: 0.8, bassVol: 0.15, pad: 0.014, arp: 'x.x.x.x.x.x.x.x.', arpBack: 'xxxxxxxxxxxxxxxx', arpVol: 0.018,
    lead: [
      [[0, 76, 1], [2, 79, 1], [4, 76, 1], [6, 83, 2], [10, 79, 1], [12, 76, 2]],
      [[0, 77, 1], [2, 81, 1], [4, 77, 1], [6, 84, 2], [10, 81, 1], [12, 77, 2]],
      [[0, 88, 3], [3, 83, 3], [6, 79, 2], [8, 76, 4], [12, 79, 4]],
      [[0, 78, 3], [3, 81, 3], [6, 86, 2], [8, 81, 8]],
      [[0, 76, 1], [2, 79, 1], [4, 83, 1], [6, 88, 2], [8, 83, 1], [10, 79, 1], [12, 76, 2]],
      [[0, 89, 4], [4, 84, 4], [8, 81, 4], [12, 77, 4]],
      [[0, 86, 3], [3, 83, 3], [6, 79, 2], [8, 83, 4], [12, 86, 4]],
      [[0, 84, 6], [6, 81, 2], [8, 77, 8]],
    ],
  });
  const empty = song({
    name: '텅 빈 방송실', desc: '큰손이 나타나기 전', bpm: 70, chords: [Dm, Dm, Bb, A],
    bass: 'x...............', bassLen: 15, bassVol: 0.09, pad: 0.013, leadVol: 0.03,
    lead: [
      [[0, 74, 8]], [[4, 73, 8]], [[0, 72, 6], [10, 77, 6]], [[0, 76, 12]],
      [[0, 74, 8]], [[4, 70, 8]], [[0, 69, 16]], [],
    ],
  });

  const boss = Object.assign({}, sponsor, { name: '그 밖의 보스전', desc: '따로 곡이 없는 보스' });
  // 서커스: 1페이즈는 행진곡풍, 2페이즈는 같은 가락에 어두운 전자음과 묵직한 베이스
  const circusSong = song({
    name: '서커스전', desc: '서커스: 쿵짝 행진', bpm: 132, chords: [Am, E, Am, E, F, G, E, E], crash: 0.09, fill: true,
    kick: 'x.......x.......', clap: '....x.......x...', open: '..x...x...x...x.', hat: 'x...x...x...x...',
    bass: 'x...o...x...o...', bassLen: 1.6, pad: 0.012, arp: '..x...x...x...x.', arpBack: 'x.x.x.x.x.x.x.x.',
    lead: [
      [[0, 81, 2], [2, 80, 2], [4, 81, 4], [10, 76, 2], [12, 72, 4]],
      [[0, 76, 2], [2, 75, 2], [4, 76, 4], [10, 80, 2], [12, 83, 4]],
      [[0, 84, 2], [2, 83, 2], [4, 81, 4], [8, 76, 2], [10, 81, 2], [12, 84, 4]],
      [[0, 83, 4], [4, 80, 4], [8, 76, 8]],
      [[0, 77, 2], [3, 81, 1], [4, 84, 4], [8, 81, 4], [12, 77, 4]],
      [[0, 79, 2], [3, 83, 1], [4, 86, 4], [8, 83, 4], [12, 79, 4]],
      [[0, 80, 2], [2, 83, 2], [4, 88, 4], [8, 86, 2], [10, 83, 2], [12, 80, 4]],
      [[0, 76, 8], [12, 75, 2], [14, 76, 2]],
    ],
  });
  const circusDark = song({
    name: '서커스전 2', desc: '서커스 2페이즈: 어두운 전자음', bpm: 140, chords: [Am, Am, F, E], crash: 0.11, fill: true,
    kick: 'x...x...x...x.x.', clap: '....x.......x...', open: '..x...x...x...x.', hat: 'xxxxxxxxxxxxxxxx',
    bass: 'xx.oxx.oxx.oxxoo', bassLen: 1.1, pad: 0.022, arp: 'x..x..x..x..x.x.', arpBack: 'x.xx.x.xx.x.xx.x',
    lead: [
      [[0, 69, 6], [6, 68, 2], [8, 69, 4], [12, 64, 4]],
      [[0, 72, 6], [6, 71, 2], [8, 69, 8]],
      [[0, 77, 6], [6, 76, 2], [8, 72, 4], [12, 69, 4]],
      [[0, 76, 8], [8, 68, 4], [12, 71, 4]],
    ],
  });
  const snsSong = song({
    name: 'SNS전', desc: 'SNS: 옥상의 반짝 팝', bpm: 126, chords: [F, G, E, Am, F, G, Am, Am], crash: 0.08, fill: true,
    kick: 'x.......x.x.....', clap: '....x.......x...', open: '..x...x...x...x.', hat: 'x.x.x.x.x.x.x.x.',
    bass: 'x..o..x.x..o..x.', bassLen: 1.4, pad: 0.014, arp: 'x.x..x.x..x.x..x', arpBack: 'xx.xx.xx.xx.xx.x',
    lead: [
      [[0, 81, 3], [3, 84, 3], [6, 81, 2], [8, 77, 4], [12, 79, 4]],
      [[0, 79, 3], [3, 83, 3], [6, 79, 2], [8, 74, 8]],
      [[0, 76, 3], [3, 80, 3], [6, 83, 2], [8, 80, 4], [12, 76, 4]],
      [[0, 81, 6], [8, 72, 2], [10, 76, 2], [12, 81, 4]],
    ],
  });
  const snsLive = song({
    name: 'SNS 생방송', desc: 'SNS 2페이즈: 알림 박자의 낮은 전자음', bpm: 134, chords: [Am, Am, F, E], crash: 0.1, fill: true,
    kick: 'x..x..x.x..x.x..', clap: '....x.......x..x', open: '..x...x...x...x.', hat: 'xxxxxxxxxxxxxxxx',
    bass: 'xx.x..xx.xx.x.oo', bassLen: 0.9, pad: 0.024, arp: 'x.......x.......', arpBack: 'x.x.....x.x.....',
    lead: [
      [[0, 57, 2], [3, 57, 1], [4, 64, 4], [10, 57, 2], [12, 62, 4]],
      [[0, 57, 2], [3, 57, 1], [4, 60, 4], [10, 57, 2], [12, 59, 4]],
      [[0, 53, 2], [3, 53, 1], [4, 60, 4], [10, 65, 2], [12, 64, 4]],
      [[0, 52, 4], [6, 56, 2], [8, 59, 4], [12, 64, 4]],
    ],
  });
  const huntSong = song({
    name: '사냥전', desc: '와일즈: 북이 쿵쿵 달리는 행진', bpm: 138, chords: [Am, Am, F, G, Am, Am, F, E], crash: 0.1, fill: true,
    kick: 'x..x..x.x..x..x.', clap: '....x.......x.x.', open: '..x...x...x...x.', hat: 'x.x.x.x.x.x.x.x.',
    bass: 'x.xo..x.x.xo..x.', bassLen: 1.2, pad: 0.018, arp: 'x..x..x...x..x..', arpBack: 'x.x.x.x.x.x.x.x.',
    lead: [
      [[0, 69, 4], [4, 72, 2], [6, 76, 6], [12, 74, 4]],
      [[0, 72, 4], [4, 71, 2], [6, 69, 10]],
      [[0, 77, 4], [4, 76, 2], [6, 72, 6], [12, 74, 4]],
      [[0, 79, 6], [8, 74, 4], [12, 71, 4]],
      [[0, 69, 2], [2, 72, 2], [4, 76, 4], [8, 81, 8]],
      [[0, 79, 4], [4, 76, 4], [8, 72, 4], [12, 69, 4]],
      [[0, 77, 4], [4, 81, 4], [8, 77, 4], [12, 72, 4]],
      [[0, 76, 8], [8, 68, 4], [12, 71, 4]],
    ],
  });
  const huntStorm = song({
    name: '사냥전 2', desc: '와일즈 2페이즈: 폭풍 속의 낮은 전자음', bpm: 150, chords: [Am, Am, F, E], crash: 0.13, fill: true,
    kick: 'x.x.x...x.x.x.x.', clap: '....x.......x...', open: '..x...x...x...x.', hat: 'xxxxxxxxxxxxxxxx',
    bass: 'xxoxxxoxxxoxxxoo', bassLen: 0.9, pad: 0.026, arp: 'x..x..x..x..x.x.', arpBack: 'x.xx.x.xx.x.xx.x',
    lead: [
      [[0, 57, 3], [3, 57, 1], [4, 64, 4], [8, 69, 4], [12, 68, 4]],
      [[0, 57, 3], [3, 57, 1], [4, 60, 4], [8, 64, 8]],
      [[0, 65, 4], [4, 69, 4], [8, 72, 4], [12, 69, 4]],
      [[0, 64, 4], [4, 68, 4], [8, 71, 4], [12, 76, 4]],
    ],
  });
  const bbqSong = song({
    name: '고기 굽기', desc: '통통 튀는 화로 앞 콧노래', bpm: 120, chords: [F, G, E, Am], crash: 0, fill: false,
    kick: 'x.......x.......', clap: '....x.......x...', open: '................', hat: 'x...x...x...x...',
    bass: 'x...o...x...o...', bassLen: 0.8, pad: 0.008, arp: 'x.x...x.x.x...x.', arpBack: 'x.x...x.x.x...x.',
    lead: [
      [[0, 77, 2], [3, 77, 1], [4, 81, 2], [8, 84, 2], [12, 81, 2]],
      [[0, 79, 2], [3, 79, 1], [4, 83, 2], [8, 86, 2], [12, 83, 2]],
      [[0, 76, 2], [3, 76, 1], [4, 80, 2], [8, 83, 2], [12, 80, 2]],
      [[0, 81, 4], [8, 76, 2], [10, 79, 2], [12, 81, 4]],
    ],
  });
  const TRACKS = { gate, locks, studio, roof, empty, sponsor, warden, fish, editor, roulette, chat, boss, circus: circusSong, circus2: circusDark, sns1: snsSong, sns2: snsLive, hunt: huntSong, hunt2: huntStorm, bbq: bbqSong };

  // n번째 16분음표를 t 시각에 예약. rage는 보스 2페이즈(하이햇이 빽빽해지고 선율이 위에 겹침).
  function schedule(band, track, n, t, spb, rage) {
    const i = n % 16, bar = Math.floor(n / 16) % 16, at16 = t + (i % 2 ? spb * track.swing : 0);
    track.play(band, at16, spb, bar, i);
    if (!rage) return;
    if (i % 2 === 1) band.hat(at16, 0.035);
    for (const note of at(track.lead[bar % track.lead.length], i)) band.pluck(at16, note[1] + 12, 0.018, -0.45);
  }

  // ---------- 이어서 연주하기 ----------
  // out에 연결된 악단 하나를 만들어, pump()를 부를 때마다 조금 앞까지 예약합니다.
  function player(ctx, out, id) {
    const track = TRACKS[id], gain = ctx.createGain();
    gain.connect(out);
    const band = makeBand(ctx, gain);
    band.delay.delayTime.value = 45 / track.bpm;   // 점8분음표 메아리
    let n = 0, next = ctx.currentTime + 0.06;
    return {
      pump(ahead, rate, rage) {
        const spb = 60 / (track.bpm * (rate || 1)) / 4;
        if (next < ctx.currentTime) next = ctx.currentTime + 0.02;   // 탭이 잠들었다 깨면 밀린 음은 건너뜀
        while (next < ctx.currentTime + ahead) { schedule(band, track, n++, next, spb, rage); next += spb; }
      },
      stop() { gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04); setTimeout(() => gain.disconnect(), 400); },
    };
  }

  window.MUSIC = { TRACKS, makeBand, schedule, player };
})();
