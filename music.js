/* 배경음악: 연주 장치와 곡. 한 마디 = 16칸(6/8 곡은 12칸), 한 바퀴 = 16마디. 게임(view.js)과 music-room.html이 함께 씁니다. */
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

    const strung = new Map();   // 류트 줄 소리 보관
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
      huntRain(t,duration,amount,pan) {
        hiss(t,duration,amount,'bandpass',3250,pan,[[verb,.32]]);
        hiss(t,duration*.74,amount*.47,'highpass',6400,-pan);
      },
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
      // ---------- 중세 판타지 악기 ----------
      lute(t, m, vol, pan, ring) {   // 뜯는 줄(류트·하프): 줄의 떨림을 계산해 만든 소리
        const e = env(t, vol, 0.002, ring || 0.25, 0.6, pan || 0, master, [[verb, 0.4]]);
        const s = ctx.createBufferSource(), sr = ctx.sampleRate, size = Math.max(2, Math.round(sr / hz(m) - 0.5));
        let buf = strung.get(m);
        if (!buf) {
          buf = ctx.createBuffer(1, Math.floor(sr * 1.6), sr);
          const d = buf.getChannelData(0); let last = 0;
          for (let i = 0; i < size; i++) { last = last * 0.45 + (Math.random() * 2 - 1) * 0.55; d[i] = last; }
          for (let i = size; i < d.length; i++) d[i] = 0.498 * (d[i - size] + d[i - size + 1]);
          strung.set(m, buf);
        }
        s.buffer = buf; s.playbackRate.value = hz(m) * (size + 0.5) / sr;
        s.connect(e.in); s.start(t); s.stop(e.end);
      },
      flute(t, m, dur, vol, pan) {   // 피리
        const e = env(t, vol, 0.04, Math.max(0.02, dur - 0.07), 0.1, pan || 0, master, [[verb, 0.55]]);
        const lfo = ctx.createOscillator(), depth = ctx.createGain(), second = ctx.createGain();
        lfo.frequency.value = 5.2; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(dur > 0.25 ? 14 : 0, t + 0.3);
        lfo.connect(depth); lfo.start(t); lfo.stop(e.end);
        second.gain.value = 0.18; second.connect(e.in);
        depth.connect(osc('sine', hz(m), 0, t, e.end, e.in).detune);
        depth.connect(osc('triangle', hz(m) * 2, 0, t, e.end, second).detune);
        hiss(t, Math.min(0.09, dur), vol * 0.22, 'bandpass', Math.min(9000, hz(m) * 2), pan || 0);
      },
      fiddle(t, m, dur, vol, pan) {   // 깽깽이(활로 켜는 줄)
        const e = env(t, vol, 0.035, Math.max(0.02, dur - 0.07), 0.09, pan || 0, master, [[verb, 0.4]]);
        const body = ctx.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 1300; body.Q.value = 1.1; body.gain.value = 7;
        body.connect(lowpass(t, 4200, 3000, Math.max(0.05, dur), 0.7, e.in));
        const lfo = ctx.createOscillator(), depth = ctx.createGain();
        lfo.frequency.value = 6; depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(18, t + 0.18);
        lfo.connect(depth); lfo.start(t); lfo.stop(e.end);
        for (const c of [-4, 5]) depth.connect(osc('sawtooth', hz(m), c, t, e.end, body).detune);
      },
      reed(t, m, dur, vol, pan) {   // 겹리드 나팔(숌)
        const e = env(t, vol, 0.02, Math.max(0.02, dur - 0.05), 0.08, pan || 0, master, [[verb, 0.4]]);
        const nose = ctx.createBiquadFilter(), thin = ctx.createBiquadFilter();
        nose.type = 'peaking'; nose.frequency.value = 1150; nose.Q.value = 1.6; nose.gain.value = 10;
        thin.type = 'highpass'; thin.frequency.value = 320;
        thin.connect(nose); nose.connect(lowpass(t, 3200, 2600, Math.max(0.05, dur), 0.7, e.in));
        osc('sawtooth', hz(m), 0, t, e.end, thin); osc('square', hz(m), 7, t, e.end, thin);
      },
      horn(t, m, dur, vol, pan) {   // 뿔나팔
        const e = env(t, vol, 0.06, Math.max(0.03, dur - 0.1), 0.18, pan || 0, master, [[verb, 0.6]]);
        const f = lowpass(t, 450, 1900, 0.14, 0.8, e.in);
        for (const c of [-6, 6]) osc('sawtooth', hz(m), c, t, e.end, f);
        osc('sine', hz(m), 0, t, e.end, e.in);
      },
      drone(t, m, dur, vol) {   // 길게 깔리는 지속음(백파이프·돌림악기)
        const e = env(t, vol, 0.08, Math.max(0.05, dur - 0.16), 0.14, 0, duck, [[verb, 0.3]]);
        const f = lowpass(t, 1100, 900, dur, 0.7, e.in);
        for (const [n, c] of [[m, -5], [m + 7, 4], [m + 12, 0]]) osc('sawtooth', hz(n), c, t, e.end, f);
      },
      choir(t, notes, dur, vol) {   // 합창 "아"
        notes.forEach((m, i) => {
          const e = env(t, vol, 0.25, Math.max(0.05, dur - 0.3), 0.45, (i - 1) * 0.5, master, [[verb, 0.9]]);
          for (const [freq, q] of [[700, 5], [1150, 6]]) {
            const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; f.connect(e.in);
            for (const c of [-11, 9]) osc('sawtooth', hz(m), c, t, e.end, f);
          }
        });
      },
      strings(t, m, dur, vol, pan) {   // 현악
        const e = env(t, vol, 0.012, dur * 0.5, dur * 0.5, pan || 0, duck, [[verb, 0.6]]);
        const f = lowpass(t, 2600, 1300, dur, 0.6, e.in);
        for (const c of [-9, 9]) osc('sawtooth', hz(m), c, t, e.end, f);
      },
      timp(t, m, vol) {   // 큰북(팀파니)
        const e = env(t, vol, 0.003, 0.02, 0.5, 0, master, [[verb, 0.5]]);
        osc('sine', hz(m) * 1.35, 0, t, e.end, e.in).frequency.exponentialRampToValueAtTime(hz(m), t + 0.07);
        hiss(t, 0.05, vol * 0.3, 'lowpass', 500, 0);
      },
      frame(t, vol) {   // 손북
        const e = env(t, vol, 0.002, 0.01, 0.2, 0, master, [[verb, 0.25]]);
        osc('sine', 135, 0, t, e.end, e.in).frequency.exponentialRampToValueAtTime(72, t + 0.09);
        hiss(t, 0.03, vol * 0.35, 'lowpass', 900, 0);
      },
      tabor(t, vol) {   // 작은 북
        hiss(t, 0.09, vol, 'bandpass', 1100, 0.1, [[verb, 0.3]]);
        const e = env(t, vol * 0.6, 0.001, 0, 0.07, 0.1, master);
        osc('triangle', 230, 0, t, e.end, e.in);
      },
      tamb(t, vol) { hiss(t, 0.07, vol, 'highpass', 7600, 0.35); hiss(t + 0.018, 0.05, vol * 0.6, 'highpass', 8800, 0.35); },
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

  // ---------- 곡: 중세 음유시인 편성 (2026-12-14 사용자가 고른 시안 1번). 선율은 모두 새로 만든 것 ----------
  const chord = (r, ...v) => ({ r, v });
  const CHORD = {
    C: chord(36, 60, 64, 67), D: chord(38, 57, 62, 66), Dm: chord(38, 62, 65, 69), E: chord(40, 56, 59, 64), Em: chord(40, 59, 64, 67),
    F: chord(41, 57, 60, 65), 'F#': chord(42, 58, 61, 66), G: chord(43, 59, 62, 67), Gm: chord(43, 58, 62, 67),
    A: chord(45, 57, 61, 64), Am: chord(45, 57, 60, 64), Bb: chord(46, 58, 62, 65), B: chord(35, 54, 59, 63), Bm: chord(35, 59, 62, 66),
  };
  const PITCH = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  // 한 마디를 '음이름:칸수'로 적습니다. '-'는 쉼표.
  function line(text) {
    let step = 0;
    const out = [];
    for (const token of text.trim().split(/\s+/)) {
      const [name, len] = token.split(':');
      if (name !== '-') {
        const m = /^([A-G])(#|b)?(\d)$/.exec(name);
        out.push([step, 12 * (+m[3] + 1) + PITCH[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0), +len]);
      }
      step += +len;
    }
    out.steps = step;
    return out;
  }
  const tune = (steps, chords, bars) => ({ steps, chords: chords.trim().split(/\s+/).map((n) => CHORD[n]), lead: bars.map(line) });
  // 둘째 소리: 지금 화음의 음 가운데 선율보다 조금 아래 것
  const below = (c, m) => { for (let n = m - 3; n > m - 12; n--) if (c.v.some((v) => (v - n) % 12 === 0)) return n; return m - 12; };

  // 16마디(앞 8 = 주제, 뒤 8 = 둘째 주제). steps가 12면 6/8 춤곡 박자.
  function make(name, desc, bpm, song, band) {
    const o = Object.assign({ name, desc, bpm, swing: 0, band }, song);
    o.play = (b, t, spb, bar, i) => {
      const n = bar % 16, c = o.chords[n], second = n >= 8;
      band.backing(b, t, c, i, spb, { n, second, steps: o.steps, fill: n % 8 === 7 && i >= o.steps / 2 });
      for (const [step, m, len] of o.lead[n]) {
        if (step !== i) continue;
        band.sing(b, t, m, spb * len);
        if (second && band.answer) band.answer(b, t, below(c, m), spb * len);
      }
    };
    o.rage = (b, t, bar, i) => {   // 보스 2페이즈: 탬버린이 빽빽해지고 류트가 선율을 따라 침
      if (i % 2 === 0) b.tamb(t, 0.03);
      for (const [step, m] of o.lead[bar % 16]) if (step === i) b.lute(t, m, 0.07, -0.45);
    };
    return o;
  }

  // 류트 화음 긁기: 줄을 살짝 차례로
  const strum = (b, t, c, vol) => c.v.forEach((m, k) => b.lute(t + k * 0.014, m, vol, -0.35 + k * 0.1));

  // ---------- 편성 ----------
  const tavern = {   // 1장: 선술집 춤곡
    sing: (b, t, m, d) => b.flute(t, m, d, 0.2, 0.1),
    answer: (b, t, m, d) => b.fiddle(t, m, d, 0.035, -0.45),
    backing(b, t, c, i, spb, at) {
      if (i === 0) { b.lute(t, c.r + 12, 0.32, -0.2, 0.4); b.drone(t, c.r, spb * at.steps, at.second ? 0.022 : 0.014); b.frame(t, 0.34); }
      if (i === 6) { b.lute(t, c.r + 19, 0.24, -0.2, 0.3); b.frame(t, 0.2); }
      if (i === 2 || i === 4 || i === 8 || i === 10) strum(b, t, c, 0.085);
      if (i === 4 || i === 10) b.tabor(t, 0.05);
      if (i % 2 === 0) b.tamb(t, i % 6 === 0 ? 0.02 : 0.038);
      if (at.fill && i % 2 === 0) b.tabor(t, 0.05 + (i - 6) * 0.012);
    },
  };
  const river = {   // 2장: 물결처럼 흐르는 뱃노래
    sing: (b, t, m, d) => b.flute(t, m, d, 0.2, 0.1),
    answer: (b, t, m, d) => b.flute(t, m, d, 0.07, -0.4),
    backing(b, t, c, i, spb, at) {
      const wave = [c.r + 12, c.v[0], c.v[1], c.v[2], c.v[1], c.v[0]];
      if (i % 2 === 0) b.lute(t, wave[i / 2], i === 0 ? 0.3 : 0.16, i % 4 ? 0.3 : -0.3, 0.45);
      if (i === 0) { b.drone(t, c.r, spb * 12, 0.012); b.frame(t, 0.22); }
      if (i === 6) { b.frame(t, 0.11); b.tamb(t, 0.022); }
      if (at.second && i === 10) b.tabor(t, 0.035);
    },
  };
  const hall = {   // 3장: 불 꺼진 옛 연회장, 깽깽이가 이끄는 느린 노래
    sing: (b, t, m, d) => b.fiddle(t, m, d, 0.085, 0.1),
    answer: (b, t, m, d) => b.flute(t, m, d, 0.075, -0.4),
    backing(b, t, c, i, spb, at) {
      const roll = [c.r + 12, c.v[0], c.v[2], c.v[1], c.v[0] + 12, c.v[1], c.v[2], c.v[1]];
      if (i % 2 === 0) b.lute(t, roll[i / 2], i === 0 ? 0.28 : 0.15, i % 4 ? 0.35 : -0.35, 0.45);
      if (i === 0) { b.drone(t, c.r, spb * 16, 0.017); b.frame(t, 0.26); }
      if (i === 10) b.frame(t, 0.12);
      if (at.second && i === 8) b.tabor(t, 0.04);
      if (at.fill && i % 2 === 0) b.tabor(t, 0.025 + (i - 8) * 0.008);
    },
  };
  const dawn = {   // 4장: 피리와 깽깽이가 함께 부는 새벽 춤
    sing: (b, t, m, d) => { b.flute(t, m, d, 0.14, 0.15); b.fiddle(t, m - 12, d, 0.05, -0.15); },
    answer: (b, t, m, d) => b.reed(t, m - 12, d, 0.018, -0.5),
    backing(b, t, c, i, spb, at) {
      const half = at.steps / 2, six = at.steps === 12;
      if (i === 0) { b.lute(t, c.r + 12, 0.3, -0.2, 0.4); b.drone(t, c.r, spb * at.steps, 0.017); b.frame(t, 0.4); if (at.n % 8 === 0) b.crash(t, 0.04); }
      if (i === half) { b.lute(t, c.r + 19, 0.24, -0.2, 0.3); b.frame(t, 0.26); }
      if (six ? i === 2 || i === 4 || i === 8 || i === 10 : i % 4 === 2) strum(b, t, c, 0.08);
      if (six ? i === 4 || i === 10 : i === 4 || i === 12) b.tabor(t, 0.08);
      if (i % 2 === 0) b.tamb(t, i % half === 0 ? 0.02 : 0.038);
      if (at.fill) b.tabor(t, 0.03 + (i - half) * 0.012);
    },
  };
  // 보스전: 깽깽이가 앞장서고 북이 몰아침. hard는 2페이즈(겹리드와 큰북이 더해짐)
  const war = (hard) => ({
    sing: (b, t, m, d) => {
      b.fiddle(t, m, d, 0.1, 0.15); b.flute(t, m, d, 0.07, -0.1);
      if (hard) b.reed(t, m - 12, d, 0.04, 0);
    },
    answer: (b, t, m, d) => b.fiddle(t, m, d, 0.045, -0.45),
    backing(b, t, c, i, spb, at) {
      const half = at.steps / 2, six = at.steps === 12;
      if (i === 0) { b.drone(t, c.r, spb * at.steps, 0.03); if (at.n % 8 === 0) b.crash(t, 0.07); }
      if (i === 0 || i === half) b.lute(t, c.r + 12, 0.3, -0.2, 0.3);
      if (i % 2 === 0) strum(b, t, c, i % half === 0 ? 0.075 : 0.045);
      if (six ? i === 0 || i === 4 || i === 6 || i === 10 : i === 0 || i === 6 || i === 8 || i === 14) b.frame(t, i % half === 0 ? 0.45 : 0.24);
      if (six ? i === 4 || i === 10 : i === 4 || i === 12) b.tabor(t, 0.12);
      b.tamb(t, i % 2 ? 0.012 : 0.03);
      if (hard && i % half === 0) b.timp(t, c.r + 12, 0.24);
      if (at.fill) b.tabor(t, 0.04 + (i - half) * 0.015);
    },
  });
  const battle = war(false), siege = war(true);
  // 서커스 행진: 큰북-작은북의 '쿵짝', 뿔나팔과 겹리드. 재난 행진곡은 하이햇과 큰북이 몰아칩니다.
  const parade = (panic) => ({
    sing: (b, t, m, d) => {
      b.reed(t, m, d, 0.05, 0.1); b.horn(t, m - 12, d, 0.06, -0.15);
      if (panic) b.fiddle(t, m, d, 0.05, 0.3);
    },
    backing(b, t, c, i, spb, at) {
      if (i % 8 === 0) { b.kick(t, 0.5); b.bass(t, c.r + 12, spb * 3, 0.16); }
      if (i % 8 === 4) { b.snare(t, 0.12); b.bass(t, c.r + 19, spb * 2, 0.1); strum(b, t, c, 0.09); }
      if (i === 14 || i === 15) b.snare(t, 0.06);
      if (i === 0 && at.n % 8 === 0) b.crash(t, panic ? 0.09 : 0.06);
      if (at.fill && i % 2 === 0) b.snare(t, 0.04 + (i - 8) * 0.012);
      if (panic) { b.hat(t, i % 4 === 2 ? 0.05 : 0.025); if (i % 8 === 0) b.timp(t, c.r + 12, 0.22); }
    },
  });
  const march = parade(false), panic = parade(true);
  const cookfire = {   // 화톳불 앞 콧노래
    sing: (b, t, m, d) => b.flute(t, m, d, 0.18, 0.1),
    backing(b, t, c, i) {
      if (i === 0) { b.lute(t, c.r + 12, 0.3, -0.2, 0.3); b.frame(t, 0.18); }
      if (i === 8) b.lute(t, c.r + 19, 0.24, -0.2, 0.3);
      if (i === 4 || i === 12) strum(b, t, c, 0.09);
      if (i % 4 === 2) b.tamb(t, 0.035);
    },
  };
  const alone = {   // 류트 혼자
    sing: (b, t, m) => b.lute(t, m, 0.24, 0.1, 0.9),
    backing(b, t, c, i) { if (i === 0) b.lute(t, c.r + 12, 0.11, -0.3, 0.9); },
  };

  // ---------- 선율 ----------
  // 1장 바람받이 성벽 (6/8)
  const rampart1 = tune(12, 'Dm C Dm Am F C G Dm F C Dm Am F G Am Dm', [
    'D5:2 F5:2 A5:2 A5:4 B5:2', 'C6:4 B5:2 G5:4 E5:2', 'F5:4 A5:2 F5:2 E5:2 D5:2', 'E5:4 C5:2 A4:6',
    'C5:2 F5:2 A5:2 C6:4 A5:2', 'G5:4 E5:2 C5:4 E5:2', 'G5:2 B5:2 D6:2 B5:2 A5:2 G5:2', 'A5:6 D5:6',
    'C6:4 C6:2 A5:2 C6:2 F6:2', 'E6:4 D6:2 C6:6', 'D6:4 A5:2 D6:2 C6:2 A5:2', 'C6:4 B5:2 A5:6',
    'A5:2 C6:2 A5:2 F5:4 A5:2', 'B5:4 G5:2 D5:4 G5:2', 'A5:2 E5:2 A5:2 C6:4 B5:2', 'A5:6 D6:6',
  ]);
  const rampart2 = tune(12, 'F C Dm C F C Am Dm Bb F C Dm Bb C Am Dm', [
    'F5:4 A5:2 C6:4 A5:2', 'G5:4 E5:2 C5:6', 'D5:2 E5:2 F5:2 A5:4 F5:2', 'G5:4 E5:2 G5:6',
    'F5:4 A5:2 C6:4 D6:2', 'E6:4 D6:2 C6:6', 'A5:2 C6:2 B5:2 A5:4 E5:2', 'D5:6 D5:4 E5:2',
    'D6:4 D6:2 Bb5:4 F5:2', 'C6:4 A5:2 F5:6', 'E5:2 G5:2 C6:2 E6:4 C6:2', 'D6:6 A5:6',
    'F6:4 D6:2 Bb5:4 D6:2', 'E6:4 C6:2 G5:6', 'A5:2 B5:2 C6:2 E6:4 C6:2', 'D6:6 -:2 A5:2 D5:2',
  ]);
  const rampart3 = tune(12, 'Dm G Dm Am Dm G Am Dm F G Am Am F C G Dm', [
    'A5:2 A5:2 D6:2 C6:4 A5:2', 'B5:4 G5:2 D5:6', 'F5:2 G5:2 A5:2 D6:4 A5:2', 'C6:4 B5:2 A5:6',
    'A5:2 A5:2 D6:2 E6:4 F6:2', 'D6:4 B5:2 G5:6', 'E6:2 D6:2 C6:2 B5:4 G5:2', 'A5:6 D5:6',
    'C6:6 A5:4 F5:2', 'D6:6 B5:4 G5:2', 'E6:6 C6:4 A5:2', 'E6:4 D6:2 C6:6',
    'A5:4 C6:2 F6:4 C6:2', 'E6:4 C6:2 G5:6', 'B5:4 D6:2 G6:4 D6:2', 'D6:6 -:6',
  ]);
  // 2장 범람한 수로 (6/8 뱃노래)
  const canal1 = tune(12, 'G D Em C G C D G C G Am Em C G D G', [
    'B4:4 D5:2 G5:6', 'A5:4 G5:2 F#5:6', 'G5:4 F#5:2 E5:4 B4:2', 'C5:6 E5:4 G5:2',
    'D5:4 G5:2 B5:6', 'C6:4 B5:2 A5:4 G5:2', 'A5:6 F#5:4 D5:2', 'G5:6 -:6',
    'E5:4 G5:2 C6:6', 'B5:4 A5:2 G5:6', 'A5:4 B5:2 C6:4 E6:2', 'E6:4 D6:2 B5:6',
    'C6:4 B5:2 G5:4 E5:2', 'D5:4 G5:2 B5:4 D6:2', 'D6:2 B5:2 A5:2 F#5:4 A5:2', 'G5:12',
  ]);
  const canal2 = tune(12, 'D A Bm G D G A D G D Em Bm G D A D', [
    'F#5:6 A5:4 D6:2', 'C#6:6 A5:4 E5:2', 'D5:4 F#5:2 B5:6', 'G5:4 A5:2 B5:4 D6:2',
    'A5:6 F#5:4 D5:2', 'G5:4 B5:2 D6:6', 'C#6:4 B5:2 A5:4 E5:2', 'D5:12',
    'B5:6 D6:4 B5:2', 'A5:6 F#5:6', 'G5:4 B5:2 E6:6', 'D6:4 C#6:2 B5:6',
    'B5:4 D6:2 G6:6', 'F#6:4 E6:2 D6:4 A5:2', 'E6:4 C#6:2 A5:4 C#6:2', 'D6:12',
  ]);
  const canal3 = tune(12, 'Am G F G Am G F G C G Am Em F C G Am', [
    'E5:4 A5:2 C6:6', 'B5:4 G5:2 D5:6', 'C5:4 F5:2 A5:4 C6:2', 'B5:6 G5:4 D6:2',
    'C6:4 B5:2 A5:6', 'D6:4 B5:2 G5:6', 'A5:4 F5:2 C6:4 A5:2', 'B5:12',
    'E6:6 C6:4 G5:2', 'D6:6 B5:4 G5:2', 'C6:4 E6:2 A5:6', 'B5:4 G5:2 E5:6',
    'F5:4 A5:2 C6:4 F6:2', 'E6:4 D6:2 C6:6', 'D6:2 C6:2 B5:2 G5:4 B5:2', 'A5:12',
  ]);
  // 3장 불 꺼진 방송실 (4/4)
  const hall1 = tune(16, 'Em A Em D Em A Bm Em G D A Em G D Bm Em', [
    'E5:4 G5:4 B5:6 A5:2', 'C#6:6 A5:2 E5:8', 'G5:4 B5:4 E6:6 D6:2', 'D6:6 A5:2 F#5:8',
    'E5:4 G5:4 B5:4 D6:4', 'C#6:4 E6:4 A5:8', 'B5:6 F#5:2 D6:4 B5:4', 'E5:16',
    'D6:6 B5:2 G5:8', 'A5:6 D6:2 F#6:8', 'E6:4 C#6:4 A5:4 C#6:4', 'B5:12 G5:4',
    'B5:4 D6:4 G6:6 F#6:2', 'F#6:6 D6:2 A5:8', 'D6:4 B5:4 F#5:4 B5:4', 'E5:12 -:4',
  ]);
  const hall2 = tune(16, 'Am D Am G Am D Em Am C G D Am C G E Am', [
    'A5:6 C6:2 E6:4 C6:4', 'D6:4 A5:4 F#5:8', 'E5:4 A5:4 C6:6 B5:2', 'B5:6 G5:2 D5:8',
    'A5:6 C6:2 E6:4 G6:4', 'F#6:4 D6:4 A5:8', 'G5:4 B5:4 E6:6 D6:2', 'A5:16',
    'C6:6 E6:2 G6:8', 'D6:6 B5:2 G5:8', 'F#5:4 A5:4 D6:4 F#6:4', 'E6:12 C6:4',
    'E6:4 G6:4 E6:4 C6:4', 'D6:4 B5:4 G5:4 B5:4', 'G#5:4 B5:4 E6:8', 'A5:12 -:4',
  ]);
  const hall3 = tune(16, 'Bm G D A Bm G A Bm D A Em Bm D A F# Bm', [
    'B4:4 D5:4 F#5:8', 'G5:6 F#5:2 D5:8', 'F#5:4 A5:4 D6:6 C#6:2', 'C#6:6 A5:2 E5:8',
    'D5:4 F#5:4 B5:8', 'D6:6 B5:2 G5:8', 'A5:4 C#6:4 E6:4 C#6:4', 'B5:16',
    'F#6:6 D6:2 A5:8', 'E6:6 C#6:2 A5:8', 'G5:4 B5:4 E6:8', 'D6:6 C#6:2 B5:8',
    'A5:4 D6:4 F#6:8', 'E6:4 C#6:4 A5:4 C#6:4', 'A#5:4 C#6:4 F#6:8', 'B5:12 -:4',
  ]);
  // 4장 새벽 전의 옥상
  const roof1 = tune(16, 'D G D A D G A D Bm G D A G A D D', [
    'D5:2 F#5:2 A5:4 D6:6 A5:2', 'B5:4 G5:4 D6:8', 'A5:2 F#5:2 D5:4 F#5:4 A5:4', 'C#6:6 B5:2 A5:8',
    'D5:2 F#5:2 A5:4 F#6:6 E6:2', 'D6:4 B5:4 G5:4 B5:4', 'C#6:4 E6:4 A5:4 C#6:4', 'D6:16',
    'F#6:6 D6:2 B5:8', 'D6:6 B5:2 G5:8', 'A5:4 D6:4 F#6:4 A6:4', 'E6:12 C#6:4',
    'D6:4 B5:4 G5:4 B5:4', 'C#6:4 A5:4 C#6:4 E6:4', 'F#6:6 E6:2 D6:8', 'D6:12 -:4',
  ]);
  const roof2 = tune(12, 'D C G D D C A D G D C G G D A D', [
    'D5:2 F#5:2 A5:2 D6:4 A5:2', 'C6:4 G5:2 E5:6', 'G5:2 B5:2 D6:2 G6:4 D6:2', 'F#6:4 D6:2 A5:6',
    'D5:2 F#5:2 A5:2 D6:4 F#6:2', 'E6:4 C6:2 G5:6', 'A5:2 C#6:2 E6:2 C#6:4 A5:2', 'D6:12',
    'B5:4 D6:2 G6:6', 'F#6:4 E6:2 D6:6', 'E6:4 C6:2 G5:4 C6:2', 'D6:4 B5:2 G5:6',
    'G5:2 B5:2 D6:2 G6:4 B5:2', 'A5:4 F#5:2 D6:6', 'C#6:4 B5:2 A5:4 E6:2', 'D6:12',
  ]);
  const roof3 = tune(16, 'A G D A A G E A D A G D D A E A', [
    'A5:4 C#6:4 E6:6 C#6:2', 'D6:4 B5:4 G5:8', 'F#5:4 A5:4 D6:4 F#6:4', 'E6:12 C#6:4',
    'A5:4 C#6:4 E6:4 A6:4', 'G6:6 D6:2 B5:8', 'E6:4 B5:4 G#5:4 B5:4', 'A5:16',
    'F#6:6 A6:2 F#6:8', 'E6:6 C#6:2 A5:8', 'D6:4 B5:4 G5:4 B5:4', 'D6:12 A5:4',
    'A5:4 D6:4 F#6:6 E6:2', 'E6:4 C#6:4 A5:4 C#6:4', 'B5:4 E6:4 G#5:4 B5:4', 'A5:12 -:4',
  ]);
  // 보스
  const sponsorTune = tune(12, 'Dm Dm C C Dm Dm Am Am Bb F C Dm Bb C A A', [
    'D5:2 D5:2 F5:2 A5:4 G5:2', 'F5:2 E5:2 D5:2 A5:6', 'E5:2 E5:2 G5:2 C6:4 B5:2', 'G5:2 E5:2 C5:2 G5:6',
    'D5:2 F5:2 A5:2 D6:4 C6:2', 'A5:2 C6:2 A5:2 F5:6', 'E5:2 A5:2 C6:2 E6:4 D6:2', 'C6:2 B5:2 A5:2 E5:6',
    'D6:4 Bb5:2 F6:6', 'F6:2 C6:2 A5:2 C6:6', 'E6:4 C6:2 G5:6', 'A5:2 D6:2 F6:2 D6:6',
    'Bb5:2 D6:2 F6:2 D6:4 Bb5:2', 'C6:2 E6:2 G6:2 E6:4 C6:2', 'C#6:2 A5:2 C#6:2 E6:6', 'C#6:2 A5:2 E5:2 C#5:6',
  ]);
  // 서커스 원안3: 광대 행진곡과 재난 행진곡(둘 다 새로 지은 선율)
  const marchTune = tune(16, 'C C G G C C G C F F C C G G C C', [
    'G5:2 G5:1 G5:1 C6:4 E6:2 D6:2 C6:4', 'E6:2 E6:1 E6:1 G6:4 E6:2 C6:2 G5:4', 'D6:2 D6:1 D6:1 B5:4 D6:2 F6:2 D6:4', 'B5:4 G5:2 A5:2 B5:4 D6:4',
    'G5:2 G5:1 G5:1 C6:4 E6:2 F6:2 G6:4', 'A6:4 G6:4 E6:4 C6:4', 'D6:2 E6:2 F6:2 D6:2 B5:2 C6:2 D6:2 B5:2', 'C6:8 -:4 G5:4',
    'A5:4 C6:4 F6:6 E6:2', 'D6:2 C6:2 D6:2 F6:2 A6:8', 'G6:4 E6:4 C6:6 D6:2', 'E6:12 C6:4',
    'B5:2 C6:2 D6:4 G6:4 F6:4', 'E6:2 D6:2 B5:4 G5:4 B5:4', 'C6:2 E6:2 G6:4 E6:2 C6:2 G5:4', 'C6:4 G5:4 C6:4 -:4',
  ]);
  const disasterTune = tune(16, 'Am Am E E Am Am E Am Dm Dm Am Am E E Am E', [
    'A5:2 C6:2 E6:2 A6:2 G#6:2 A6:2 E6:4', 'F6:2 E6:2 D#6:2 E6:2 C6:2 E6:2 A5:4', 'B5:2 D6:2 G#5:2 B5:2 E6:4 F6:4', 'E6:2 D#6:2 E6:2 D#6:2 E6:2 D6:2 C6:2 B5:2',
    'A5:1 B5:1 C6:1 D6:1 E6:4 A6:4 E6:4', 'F6:2 F6:2 E6:2 E6:2 D6:2 D6:2 C6:2 C6:2', 'B5:2 E6:2 G#6:2 B6:2 A6:2 G#6:2 F6:2 D6:2', 'A6:6 G#6:2 A6:4 -:4',
    'D6:2 F6:2 A6:4 F6:2 D6:2 A5:4', 'D6:2 C#6:2 D6:2 F6:2 E6:2 D6:2 C#6:2 D6:2', 'C6:2 E6:2 A6:4 E6:2 C6:2 A5:4', 'C6:2 B5:2 C6:2 E6:2 D6:2 C6:2 B5:2 A5:2',
    'G#5:2 B5:2 E6:2 G#6:2 F6:4 D6:4', 'E6:1 F6:1 E6:1 F6:1 E6:1 F6:1 E6:1 F6:1 G#6:4 B6:4', 'A6:2 E6:2 C6:2 A5:2 E5:2 A5:2 C6:2 E6:2', 'G#6:4 E6:4 B5:4 G#5:4',
  ]);
  const gamblerTune = tune(16, 'Dm A Dm A Gm Dm A Dm F C Gm Dm Bb Gm A A', [
    'D5:3 F5:3 A5:2 D6:4 C#6:4', 'C#6:3 A5:3 E5:2 A5:8', 'F5:3 A5:3 D6:2 F6:4 E6:4', 'E6:3 C#6:3 A5:2 C#6:8',
    'D6:3 Bb5:3 G5:2 Bb5:4 D6:4', 'A5:3 F5:3 D5:2 F5:8', 'E5:2 G5:2 A#5:2 C#6:2 E6:8', 'D6:8 -:4 A5:4',
    'C6:6 A5:2 F5:8', 'E6:6 C6:2 G5:8', 'D6:6 Bb5:2 G5:8', 'F6:6 E6:2 D6:8',
    'D6:4 F6:4 Bb5:4 D6:4', 'Bb5:4 D6:4 G6:8', 'E6:4 C#6:4 A5:4 C#6:4', 'E6:12 -:4',
  ]);
  const gamerTune = tune(16, 'Em C G D Em C B B C D Em G C D B Em', [
    'E5:2 E5:2 B5:4 G5:2 E5:2 B5:4', 'C6:6 B5:2 G5:4 E5:4', 'D5:2 G5:2 B5:4 D6:4 B5:4', 'A5:6 F#5:2 D6:8',
    'E6:2 E6:2 B5:4 G6:4 F#6:4', 'E6:6 C6:2 G5:8', 'F#5:2 B5:2 D#6:4 F#6:4 D#6:4', 'B5:12 D#6:4',
    'G6:6 E6:2 C6:8', 'F#6:6 D6:2 A5:8', 'E6:4 B5:4 G5:4 B5:4', 'D6:6 G6:2 B5:8',
    'E6:4 G6:4 E6:4 C6:4', 'D6:4 F#6:4 D6:4 A5:4', 'D#6:4 B5:4 F#5:4 B5:4', 'E6:12 -:4',
  ]);
  const snsTune = tune(12, 'C G Am F C G F G Am Em F C Dm Am G G', [
    'G5:2 C6:2 E6:2 G6:4 E6:2', 'D6:4 B5:2 G5:6', 'C6:2 E6:2 A5:2 C6:4 E6:2', 'F6:4 C6:2 A5:6',
    'E6:2 G6:2 E6:2 C6:4 G5:2', 'B5:2 D6:2 G6:2 D6:6', 'A5:2 C6:2 F6:2 C6:4 A5:2', 'B5:6 D6:6',
    'E6:6 C6:4 A5:2', 'B5:6 G5:4 E5:2', 'F5:2 A5:2 C6:2 F6:6', 'E6:4 D6:2 C6:6',
    'D6:2 F6:2 A5:2 D6:4 F6:2', 'E6:4 C6:2 A5:6', 'D6:2 B5:2 G5:2 B5:4 D6:2', 'G6:6 -:6',
  ]);
  const magicTune = tune(12, 'Dm Dm A A Gm Gm A Dm Bb F Gm Dm Bb Gm A A', [
    'D5:4 A5:2 D6:4 F6:2', 'E6:2 D6:2 C#6:2 D6:6', 'C#6:4 A5:2 E5:4 G5:2', 'A5:2 G#5:2 A5:2 C#6:6',
    'D6:4 Bb5:2 G5:4 Bb5:2', 'D6:2 C#6:2 D6:2 G6:6', 'E6:4 C#6:2 A5:4 E6:2', 'D6:12',
    'F6:4 D6:2 Bb5:6', 'C6:4 A5:2 F5:6', 'Bb5:2 D6:2 G6:2 D6:6', 'F6:4 E6:2 D6:4 A5:2',
    'D6:4 F6:2 Bb5:4 D6:2', 'G6:4 D6:2 Bb5:6', 'A5:2 B5:2 C#6:2 E6:6', 'C#6:4 A5:2 E5:6',
  ]);
  // 테스트창 와일즈. 저음 류트가 3+3+2로 달리고 두 번째 여덟 마디에 피리가 붙는다.
  const ridgeBand = wet => ({
    sing(b,t,m,d) {
      b.fiddle(t,m,d*.91,.105,.13);
      if(wet) b.reed(t,m-12,d*.82,.032,-.16);
    },
    answer: (b,t,m,d) => b.flute(t,m,d*.85,.08,-.4),
    backing(b,t,c,i,spb,at) {
      const j=i%8, root=c.r+12, accent=j===0||j===3||j===6;
      if(!i) {
        b.drone(t,c.r,spb*15,.024);
        if(at.n%8===0) b.crash(t,.053);
      }
      if(accent) {
        b.frame(t,j===0 ? .41 : j===3 ? .23 : .29);
        b.lute(t,root+(j===3?7:0),.28,-.23,.26);
      } else if(i%2===0 || wet&&j===5) {
        b.lute(t,j===5?root+7:root,.15,.18,.16);
      }
      if(i===4||i===12) {
        strum(b,t,c,.054);
        b.tabor(t,.105);
      }
      if(wet) {
        if(j===0||i===14) b.timp(t,root,.21);
        if(j===2||j===7) b.tabor(t,.056);
        if(j===1||j===5) b.lute(t,c.v[(at.n+j)%3],.085,.4,.17);
      }
      if(at.fill&&i>=10) b.tabor(t,.045+(i-10)*.014);
      if(accent||wet&&i%2===0) b.tamb(t,.021);
    }
  });
  const ridgeRun = tune(16,'Dm Dm Bb A Dm Gm Bb A Dm C Bb Gm Dm Bb A A',[
    'D5:3 A4:1 D5:2 F5:2 E5:3 D5:1 A4:4',
    'D5:3 A4:1 D5:2 F5:2 G5:2 F5:2 E5:2 D5:2',
    'F5:4 D5:2 Bb4:2 F4:3 Bb4:1 D5:4',
    'E5:3 D5:1 C#5:2 A4:2 C#5:4 -:2 A4:2',
    'D5:3 A4:1 D5:2 F5:2 A5:4 G5:2 F5:2',
    'G5:3 F5:1 D5:2 Bb4:2 G4:2 Bb4:2 D5:4',
    'F5:3 D5:1 Bb4:2 D5:2 F5:4 G5:2 F5:2',
    'E5:4 C#5:4 A4:2 -:2 A4:2 C#5:2',
    'A5:4 F5:2 E5:2 D5:3 E5:1 F5:4',
    'G5:4 E5:2 D5:2 C5:3 D5:1 E5:4',
    'F5:3 D5:1 Bb4:4 D5:2 F5:2 G5:2 F5:2',
    'D5:4 Bb4:2 G4:2 A4:2 Bb4:2 D5:4',
    'F5:2 E5:2 D5:2 A4:2 D5:3 E5:1 F5:4',
    'Bb5:4 A5:2 F5:2 D5:4 Bb4:2 D5:2',
    'E5:3 F5:1 E5:2 C#5:2 A4:4 C#5:4',
    'E5:4 A5:2 G5:2 E5:2 C#5:2 -:2 A4:2'
  ]);
  const ridgeSquall = tune(16,'Dm Bb Gm A Dm C Bb A Gm Dm Bb A Dm Gm A A',[
    'D5:3 A4:1 D5:2 F5:2 A5:2 G5:1 F5:1 E5:2 D5:2',
    'Bb4:2 D5:1 F5:1 Bb5:2 A5:2 F5:3 D5:1 Bb4:2 D5:2',
    'G5:3 F5:1 D5:2 Bb4:2 G4:2 Bb4:1 D5:1 G5:2 F5:2',
    'E5:2 D5:1 C#5:1 A4:2 C#5:2 E5:3 F5:1 E5:2 C#5:2',
    'D5:2 F5:1 A5:1 D6:4 A5:3 G5:1 F5:2 E5:2',
    'C5:2 E5:1 G5:1 C6:4 G5:3 F5:1 E5:2 D5:2',
    'Bb4:2 D5:1 F5:1 Bb5:4 A5:2 F5:2 D5:2 Bb4:2',
    'C#5:3 E5:1 A5:4 -:2 A4:2 C#5:2 E5:2',
    'G5:4 D5:2 Bb4:2 G5:2 F5:1 E5:1 D5:2 Bb4:2',
    'F5:4 D5:2 A4:2 F5:2 E5:1 D5:1 A4:2 D5:2',
    'Bb5:3 A5:1 F5:2 D5:2 Bb4:2 D5:2 F5:2 D5:2',
    'A5:3 G5:1 E5:2 C#5:2 A4:4 C#5:2 E5:2',
    'D5:2 A4:1 D5:1 F5:2 E5:2 D5:2 F5:1 A5:1 D6:4',
    'Bb5:2 A5:1 G5:1 D5:2 Bb4:2 G4:2 Bb4:2 D5:2 G5:2',
    'A5:3 G5:1 F5:2 E5:2 C#5:2 E5:1 A5:1 G5:2 E5:2',
    'C#5:2 A4:2 C#5:2 E5:2 A5:3 -:1 E5:2 C#5:2'
  ]);
  const huntTune = tune(16, 'Dm Dm C C Dm Dm G A Bb C Dm Dm Bb C A A', [
    'D5:3 D5:1 F5:4 A5:4 G5:2 F5:2', 'D5:6 C5:2 D5:8', 'E5:3 E5:1 G5:4 C6:4 B5:2 G5:2', 'G5:6 E5:2 C5:8',
    'D5:3 D5:1 A5:4 D6:4 C6:2 A5:2', 'A5:6 F5:2 A5:8', 'B5:4 G5:4 D6:4 B5:4', 'C#6:8 A5:4 E5:4',
    'Bb5:6 D6:2 F6:8', 'E6:6 C6:2 G5:8', 'D6:3 D6:1 A5:4 D6:4 F6:4', 'D6:12 C6:2 A5:2',
    'Bb5:4 F5:4 Bb5:4 D6:4', 'C6:4 G5:4 C6:4 E6:4', 'C#6:6 A5:2 E6:8', 'C#6:4 A5:4 E5:4 C#5:4',
  ]);
  const cookTune = tune(16, 'F G Em Am F G C C F G Em Am F G C C', [
    'A5:4 C6:4 A5:4 F5:4', 'B5:4 D6:4 B5:8', 'G5:4 B5:4 E6:4 B5:4', 'C6:6 B5:2 A5:8',
    'F5:2 A5:2 C6:4 F6:4 C6:4', 'D6:4 B5:4 G5:8', 'E6:4 D6:4 C6:4 G5:4', 'C6:12 -:4',
    'C6:2 C6:2 A5:4 C6:2 C6:2 F6:4', 'D6:2 D6:2 B5:4 D6:2 D6:2 G6:4', 'E6:4 G6:4 E6:4 B5:4', 'A5:4 C6:4 E6:8',
    'C6:4 A5:4 F5:4 A5:4', 'B5:4 G5:4 D6:8', 'E6:6 G6:2 E6:4 C6:4', 'C6:12 -:4',
  ]);
  const aloneTune = tune(16, 'Dm C F Am Dm Am C Dm Dm C F Am Dm Am C Dm', [
    'D5:8 A5:8', 'G5:8 F5:4 E5:4', 'F5:8 A5:8', 'E5:16', 'D5:8 F5:8', 'A5:6 G5:2 E5:8', 'E5:8 G5:8', 'D5:16',
    'D5:8 A5:8', 'G5:8 F5:4 E5:4', 'F5:8 C6:8', 'A5:16', 'F5:8 D5:8', 'E5:6 G5:2 A5:8', 'G5:8 E5:8', 'D5:16',
  ]);

  const TRACKS = {
    gate: make('성벽의 춤', '시작 화면과 1장 첫째 방', 158, rampart1, tavern),
    gate2: make('바람 깃발', '1장 둘째 방', 164, rampart2, tavern),
    gate3: make('망루의 노래', '1장 셋째 방', 156, rampart3, tavern),
    locks: make('수로의 뱃노래', '2장 첫째 방', 122, canal1, river),
    locks2: make('갑문을 지나', '2장 둘째 방', 128, canal2, river),
    locks3: make('잠긴 다리', '2장 셋째 방', 118, canal3, river),
    studio: make('불 꺼진 연회장', '3장 첫째 방', 100, hall1, hall),
    studio2: make('촛불 하나', '3장 둘째 방', 104, hall2, hall),
    studio3: make('오래된 현', '3장 셋째 방', 96, hall3, hall),
    roof: make('새벽을 향해', '4장 첫째 방', 122, roof1, dawn),
    roof2: make('지붕 위의 춤', '4장 둘째 방', 172, roof2, dawn),
    roof3: make('동트기 전', '4장 셋째 방', 128, roof3, dawn),
    empty: make('텅 빈 방', '큰손이 나타나기 전', 72, aloneTune, alone),
    boss: make('결투', '따로 곡이 없는 보스', 190, sponsorTune, battle),
    sponsor: make('큰손의 결투', '큰손 후원 추랑이', 190, sponsorTune, battle),
    circus: make('광대 행진곡', '서커스 1페이즈', 122, marchTune, march),
    circus2: make('재난 행진곡', '서커스 2페이즈', 156, disasterTune, panic),
    gambler: make('주사위 결투', '겜블러', 134, gamblerTune, battle),
    gamer: make('기사의 도전', '게이머', 142, gamerTune, battle),
    sns1: make('광장의 소문', 'SNS 1페이즈', 184, snsTune, battle),
    sns2: make('광장의 소문 · 생중계', 'SNS 2페이즈', 196, snsTune, siege),
    magician: make('요술사의 원무', '마술사', 178, magicTune, battle),
    wildsHunt: make('말발굽', '와일즈 · 초원', 150, ridgeRun, ridgeBand(false)),
    wildsHunt3: make('맞장단', '와일즈 · 협공', 172, ridgeSquall, ridgeBand(true)),
    wildsHunt2: make('빗속의 추격', '와일즈 · 폭우', 166, ridgeSquall, ridgeBand(true)),
    hunt: make('사냥의 북', '와일즈 1페이즈', 134, huntTune, battle),
    hunt2: make('사냥의 북 · 폭풍', '와일즈 2페이즈', 146, huntTune, siege),
    bbq: make('화톳불 콧노래', '와일즈 고기 굽기', 120, cookTune, cookfire),
  };
  // 곡마다 들리는 크기 맞춤
  const LEVEL = { tavern: 1.55, river: 1.55, hall: 1.9, dawn: 1.6, battle: 1.35, siege: 1.2, cookfire: 1.5, alone: 1.3, march: 1.25, panic: 1.1 };
  const BANDS = { tavern, river, hall, dawn, battle, siege, cookfire, alone, march, panic };
  for (const track of Object.values(TRACKS)) track.level = LEVEL[Object.keys(BANDS).find((k) => BANDS[k] === track.band)];


  // n번째 16분음표를 t 시각에 예약. rage는 보스 2페이즈(하이햇이 빽빽해지고 선율이 위에 겹침).
  function schedule(band, track, n, t, spb, rage) {
    const len = track.steps || 16;   // 6/8 박자 곡은 한 마디가 12칸
    const i = n % len, bar = Math.floor(n / len) % 16, at16 = t + (i % 2 ? spb * track.swing : 0);
    track.play(band, at16, spb, bar, i);
    if (rage) track.rage(band, at16, bar, i);
  }

  // ---------- 이어서 연주하기 ----------
  // out에 연결된 악단 하나를 만들어, pump()를 부를 때마다 조금 앞까지 예약합니다.
  function player(ctx, out, id) {
    const track = TRACKS[id], gain = ctx.createGain();
    gain.gain.value = track.level || 1;   // 곡마다 음량 맞춤
    gain.connect(out);
    const band = makeBand(ctx, gain);
    band.delay.delayTime.value = 45 / track.bpm;   // 점8분음표 메아리
    let n = 0, next = ctx.currentTime + 0.06;
    const hunting=id==='wildsHunt'||id==='wildsHunt2'||id==='wildsHunt3';
    let encounter, swaps, pickup=0;
    function huntPart(m,t,step,chord,spb) {
      if(!m?.hunt || m.ending || m.stage==='draw') return;
      // 솔이 연 공명장에는 피리로 응답하고, 결전은 일곱 박으로 북을 엇갈린다.
      if(m.ally?.open && step%4===0){
        const pitch=chord.v[(m.ally.notes+step/4)%3];
        band.flute(t,pitch+12,spb*3,.092,.38);
        band.lute(t+spb,pitch,.08,-.36,spb*2);
      }
      if(m.finale && [0,3,5].includes(n%7)) band.tabor(t,.14);
      if(m.field?.returning && step%4===2) band.fiddle(t,chord.r+7,spb*2,.055,.45);
      if(m.duo) {
        const beat=step%8;
        const note=chord.v[m.duo.index];
        if(beat===0) band.fiddle(t,note,spb*3,.072,-.48);
        if(beat===3) band.flute(t,note+12,spb*3,.095,.48);
        if(beat===6) band.frame(t,.23);
        if(m.duo.buff && beat===7 && !m.cancelled) band.lute(t,note+7,.18,.22,.24);
      }
      if(encounter!==m) { encounter=m; swaps=m.swaps; pickup=0; }
      if(swaps!==m.swaps) {
        swaps=m.swaps;
        pickup=m.lock?6:4;
      }
      if(m.stage==='storm' || m.scene && !m.scene.film || m.phase) {
        if(step===0) band.drone(t,chord.r,spb*9,.066);
        band.huntRain(t,spb*4,.019+.048*m.weather,step%2 ? .52 : -.52);
        if(step%4===0) band.fiddle(t,chord.r+12,spb*4,.065,-.32);
      }
      if(!pickup || m.stage==='storm') return;
      // 무기 교체를 현재 마디의 화음으로 받는다.
      const note=chord.v[(pickup-1)%3];
      if(m.lock) {
        band.fiddle(t,note,spb*.84,.059,pickup%2 ? .46 : -.46);
        if(pickup===6 || pickup===3) band.tabor(t,.115);
      } else {
        band.lute(t,note+12,.16,.28,spb*3);
        if(pickup===1) band.frame(t,.21);
      }
      pickup--;
    }
    return {
      pump(ahead, rate, rage, layer) {
        if(hunting && window.RAG?.paused) return;
        const spb = 60 / (track.bpm * (rate || 1)) / 4;
        if (next < ctx.currentTime) next = ctx.currentTime + 0.02;   // 탭이 잠들었다 깨면 밀린 음은 건너뜀
        while (next < ctx.currentTime + ahead) {
          const len=track.steps||16, i=n%len, c=track.chords[Math.floor(n/len)%16];
          if(layer!=='intro') schedule(band,track,n,next,spb,rage);
          if(hunting) huntPart(window.RAG?.wx,next,i,c,spb);
          if(layer==='intro'||layer==='tension') {
            if(i%4===0) band.frame(next,layer==='intro' ? .14+.012*i : .19);
            if(i%4===2) band.lute(next,c.r+12,.13,-.43,.32);
            if(i===0) band.fiddle(next,c.r+19,spb*len*.88,.042,.35);
          } else if(layer==='storm') {
            if(i%4===2) band.fiddle(next,c.v[(i>>2)%3],spb*1.7,.049,-.42);
            if(i===3||i===11||i===15) band.frame(next,.17);
          } else if(layer==='loot') {
            band.lute(next,c.v[i%3]+12,.15,(i%3-1)*.35,.48);
            if(i%4===0) band.flute(next,c.v[2]+12,spb*3,.11,.28);
          }
          n++; next+=spb;
        }
      },
      stop() { gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04); setTimeout(() => gain.disconnect(), 400); },
    };
  }

  window.MUSIC = { TRACKS, makeBand, schedule, player, make, tune, strum };
})();
