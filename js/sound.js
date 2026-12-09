/* =========================================================
   SOUND ENGINE — synthesised live with Web Audio. No audio files.
   Palette: mechanical clicks, telemetry beeps, deep-space drone,
   a dissonant (minor-second) shimmer, and a slow phrygian pulse score.
   ========================================================= */
window.SFX = (() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master, fx, verbIn, amb, mus, noiseBuf;
  let enabled = false, started = false, timer = null;
  let nextTime = 0, step = 0, bar = 0, lastTick = 0;

  const BPM = 84, STEP = 60 / BPM / 4;
  // A-phrygian flavoured roots (A, A, B♭, A / F, G, A, A)
  const ROOTS = [55, 55, 58.27, 55, 43.65, 49, 55, 55];
  const BELLS = [880, 932.33, 1046.5, 1318.5, 1396.9, 1760];

  function init() {
    if (ctx) return true;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.knee.value = 12; comp.ratio.value = 4;
    comp.attack.value = 0.004; comp.release.value = 0.25;
    master.connect(comp); comp.connect(ctx.destination);

    fx = ctx.createGain(); fx.gain.value = 1; fx.connect(master);
    amb = ctx.createGain(); amb.gain.value = 0.0001; amb.connect(master);
    mus = ctx.createGain(); mus.gain.value = 0.85; mus.connect(master);

    const conv = ctx.createConvolver(); conv.buffer = impulse(4.5, 2.4);
    verbIn = ctx.createGain();
    const verbOut = ctx.createGain(); verbOut.gain.value = 0.6;
    verbIn.connect(conv); conv.connect(verbOut); verbOut.connect(master);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) ctx.suspend();
      else if (enabled) ctx.resume();
    });
    return true;
  }

  function impulse(sec, decay) {
    const rate = ctx.sampleRate, len = Math.floor(rate * sec);
    const buf = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const ch = buf.getChannelData(c);
      for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  const on = () => ctx && enabled && ctx.state === 'running';

  function noiseSrc() { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s; }

  function envGain(t, a, peak, d, dest) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(dest);
    return g;
  }

  function tone(type, f, t, a, peak, d, dest, f2) {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
    const g = envGain(t, a, peak, d, dest);
    o.connect(g); o.start(t); o.stop(t + a + d + 0.05);
    return o;
  }

  function burst(t, dur, peak, type, freq, q, dest) {
    const s = noiseSrc();
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q || 0.8;
    const g = envGain(t, 0.002, peak, dur, dest);
    s.connect(f); f.connect(g);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
    return { s, f, g };
  }

  /* ---------------- one-shots ---------------- */
  function click(v = 1) {
    if (!on()) return;
    const t = ctx.currentTime;
    burst(t, 0.018, 0.22 * v, 'bandpass', 2600 + Math.random() * 1600, 1.4, fx);
    tone('square', 1700 + Math.random() * 500, t, 0.001, 0.025 * v, 0.012, fx);
  }

  function tick() {
    if (!on()) return;
    const now = performance.now();
    if (now - lastTick < 42) return;
    lastTick = now;
    const t = ctx.currentTime;
    burst(t, 0.008, 0.07, 'highpass', 4500 + Math.random() * 2500, 0.7, fx);
  }

  function beep() {
    if (!on()) return;
    const t = ctx.currentTime;
    tone('sine', 1318.5, t, 0.004, 0.05, 0.06, fx);
    tone('sine', 1975.5, t + 0.085, 0.004, 0.045, 0.09, fx);
    const s = ctx.createGain(); s.gain.value = 0.25; s.connect(verbIn);
    tone('sine', 1975.5, t + 0.085, 0.004, 0.04, 0.09, s);
  }

  function thunk(v = 1) {
    if (!on()) return;
    const t = ctx.currentTime;
    tone('sine', 120, t, 0.004, 0.5 * v, 0.34, fx, 36);
    burst(t, 0.06, 0.25 * v, 'lowpass', 900, 0.7, fx);
    burst(t, 0.012, 0.18 * v, 'highpass', 5000, 0.7, fx);
    const s = ctx.createGain(); s.gain.value = 0.35; s.connect(verbIn);
    tone('sine', 90, t, 0.004, 0.25 * v, 0.3, s, 40);
  }

  function whoosh() {
    if (!on()) return;
    const t = ctx.currentTime;
    const src = noiseSrc();
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.6;
    f.frequency.setValueAtTime(320, t);
    f.frequency.exponentialRampToValueAtTime(3200, t + 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.32);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    let node = g;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.setValueAtTime(-0.7, t); p.pan.linearRampToValueAtTime(0.7, t + 0.85);
      g.connect(p); node = p;
    }
    node.connect(fx);
    const s = ctx.createGain(); s.gain.value = 0.4; node.connect(s); s.connect(verbIn);
    src.connect(f); f.connect(g);
    src.start(t, Math.random()); src.stop(t + 0.9);
  }

  function glitch() {
    if (!on()) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 7; i++) {
      const tt = t + i * 0.018 + Math.random() * 0.008;
      burst(tt, 0.006, 0.08 + Math.random() * 0.08, 'bandpass', 1500 + Math.random() * 5000, 2, fx);
    }
    tone('square', 220 + Math.random() * 400, t, 0.001, 0.02, 0.08, fx);
  }

  function ping(f) {
    if (!on()) return;
    const t = ctx.currentTime;
    const freq = f || BELLS[Math.floor(Math.random() * BELLS.length)] * 2;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 5.5;
    const lg = ctx.createGain(); lg.gain.value = freq * 0.006; lfo.connect(lg); lg.connect(o.frequency);
    const g = envGain(t, 0.02, 0.03, 3.2, verbIn);
    const dry = envGain(t, 0.02, 0.008, 1.2, fx);
    o.connect(g); o.connect(dry);
    o.start(t); lfo.start(t); o.stop(t + 3.4); lfo.stop(t + 3.4);
  }

  /* Enter: rising tension -> impact */
  function enter() {
    if (!on()) return;
    const t = ctx.currentTime;
    const src = noiseSrc();
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2.2;
    f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(5200, t + 1.25);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.2, t + 1.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.32);
    src.connect(f); f.connect(g); g.connect(fx); src.start(t); src.stop(t + 1.4);
    tone('sawtooth', 70, t, 1.1, 0.05, 0.2, fx, 280);
    // impact
    const ti = t + 1.28;
    tone('sine', 82, ti, 0.005, 0.85, 2.4, fx, 28);
    burst(ti, 0.5, 0.35, 'lowpass', 1400, 0.6, fx);
    const s = ctx.createGain(); s.gain.value = 0.6; s.connect(verbIn);
    burst(ti, 0.2, 0.4, 'bandpass', 2400, 0.6, s);
    tone('sine', 1760, ti + 0.02, 0.01, 0.03, 2.6, s);
    tone('sine', 1864.66, ti + 0.02, 0.01, 0.025, 2.6, s);
  }

  /* ---------------- ambient bed ---------------- */
  function startAmbient() {
    const t = ctx.currentTime;
    // resonant drone
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 210; lp.Q.value = 7;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06;
    const lfoG = ctx.createGain(); lfoG.gain.value = 110; lfo.connect(lfoG); lfoG.connect(lp.frequency);
    const dg = ctx.createGain(); dg.gain.value = 0.09; lp.connect(dg); dg.connect(amb);
    [55, 55.45, 82.6].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = i === 2 ? 'triangle' : 'sawtooth'; o.frequency.value = f;
      o.connect(lp); o.start(t);
    });
    lfo.start(t);
    // cosmic air
    const n = noiseSrc();
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.55;
    const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.045;
    const l2g = ctx.createGain(); l2g.gain.value = 520; lfo2.connect(l2g); l2g.connect(bp.frequency);
    const ng = ctx.createGain(); ng.gain.value = 0.022; n.connect(bp); bp.connect(ng); ng.connect(amb);
    n.start(t); lfo2.start(t);
    // dissonant shimmer (minor second, slow beating) -> mostly reverb
    const sg = ctx.createGain(); sg.gain.value = 0.0045;
    const trem = ctx.createOscillator(); trem.frequency.value = 0.11;
    const tg = ctx.createGain(); tg.gain.value = 0.0035; trem.connect(tg); tg.connect(sg.gain);
    [880, 932.33].forEach(f => { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; o.connect(sg); o.start(t); });
    trem.start(t);
    sg.connect(verbIn); sg.connect(amb);
    amb.gain.setTargetAtTime(1, t, 1.5);
  }

  /* ---------------- score: slow pulse + mechanical clock ---------------- */
  function playStep(s, b, t) {
    const root = ROOTS[b % ROOTS.length];
    // heartbeat kick (lub-dub)
    if (s === 0 || s === 3) tone('sine', s === 0 ? 72 : 64, t, 0.003, s === 0 ? 0.36 : 0.22, 0.28, mus, 38);
    // bass pulse
    if ([0, 6, 8, 11, 14].includes(s)) {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 4;
      f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(140, t + 0.2);
      f.connect(mus);
      const g = envGain(t, 0.004, s === 0 ? 0.16 : 0.11, 0.22, f);
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = root * 2;
      o.connect(g); o.start(t); o.stop(t + 0.3);
    }
    // mechanical clock clicks
    const accent = s % 4 === 2;
    if (accent || Math.random() < 0.55) {
      burst(t, accent ? 0.012 : 0.006, accent ? 0.09 : 0.03 + Math.random() * 0.03, 'bandpass', accent ? 3800 : 6500, 1.8, mus);
    }
    // ratchet every 4th bar
    if (b % 4 === 3 && s >= 12) {
      for (let k = 0; k < 2; k++) burst(t + k * STEP / 2, 0.005, 0.05, 'highpass', 5200, 0.7, mus);
    }
    // eerie bell, sparse
    if (s === 0 && b % 2 === 0) {
      const f = BELLS[(b / 2) % BELLS.length | 0] / (Math.random() < 0.5 ? 2 : 1);
      const sg = ctx.createGain(); sg.gain.value = 1; sg.connect(verbIn);
      tone('sine', f, t + STEP * 2, 0.008, 0.045, 2.4, sg);
      tone('sine', f * 2.76, t + STEP * 2, 0.004, 0.01, 0.8, sg); // inharmonic partial
    }
    // telemetry chatter
    if (s === 9 && Math.random() < 0.22) {
      for (let k = 0; k < 4 + (Math.random() * 4 | 0); k++) {
        tone('square', 2000 + Math.random() * 2400, t + k * 0.045, 0.001, 0.012, 0.025, mus);
      }
    }
  }

  function scheduler() {
    while (nextTime < ctx.currentTime + 0.14) {
      playStep(step, bar, nextTime);
      nextTime += STEP;
      if (++step === 16) { step = 0; bar++; }
    }
  }

  function startMusic() {
    if (timer) return;
    nextTime = ctx.currentTime + 0.08;
    timer = setInterval(scheduler, 25);
  }
  function stopMusic() { clearInterval(timer); timer = null; }

  /* ---------------- mobile unlock ----------------
     Must run synchronously inside a tap/click handler.
     iOS routes Web Audio through the ring/silent switch unless the page asks
     for "playback": iOS 17+ via navigator.audioSession, older iOS by keeping a
     silent <audio> element playing. A 1-sample buffer started inside the
     gesture is the classic WebKit unlock. */
  const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const SILENT = 'data:audio/wav;base64,UklGRrQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YZABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICA';
  let tag = null;
  function unlock() {
    try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) { /* not supported */ }
    if (IOS && !navigator.audioSession) {
      if (!tag) { tag = new Audio(SILENT); tag.loop = true; tag.setAttribute('playsinline', ''); tag.volume = 0.01; }
      const p = tag.play(); if (p && p.catch) p.catch(() => {});
    }
    try {
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      s.connect(ctx.destination); s.start(0);
    } catch (e) { /* ignore */ }
  }

  /* Returns a promise that resolves once audio is actually running. */
  function setEnabled(v) {
    if (!init()) return Promise.resolve(false);
    enabled = !!v;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    if (enabled) {
      unlock();
      master.gain.setTargetAtTime(0.9, t, 0.35);
      return ctx.resume().then(() => {
        if (!enabled) return false;
        if (!started) { started = true; startAmbient(); }
        startMusic();
        return true;
      }).catch(() => false);
    }
    master.gain.setTargetAtTime(0, t, 0.12);
    setTimeout(() => { if (!enabled) { stopMusic(); ctx.suspend(); if (tag) tag.pause(); } }, 700);
    return Promise.resolve(false);
  }

  return {
    init, setEnabled,
    isOn: () => enabled,
    state: () => (ctx ? ctx.state : 'none'),
    supported: () => !!AC,
    click, tick, beep, thunk, whoosh, glitch, ping, enter,
  };
})();
