// Procedural Web Audio API driving winter-arcade soundtrack + expressive cartoon SFX

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.noiseBuffer = null;

    this.muted = false;
    this.musicPlaying = false;
    this.stepIndex = 0;
    this.nextNoteTime = 0;
    this.schedulerTimer = null;

    // Continuous engine & snow scrape nodes
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.scrapeSource = null;
    this.scrapeFilter = null;
    this.scrapeGain = null;

    this.intensity = 0; // 0..1 based on speed/boost/combo
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.72;
    this.masterGain.connect(this.ctx.destination);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.28;
    this.musicGain.connect(this.masterGain);

    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.78;
    this.sfxGain.connect(this.masterGain);

    // Pre-generate 2 seconds of white noise for snares, snow scrape, wind & splats
    const sr = this.ctx.sampleRate;
    this.noiseBuffer = this.ctx.createBuffer(1, sr * 2, sr);
    const ch = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < ch.length; i++) {
      ch[i] = Math.random() * 2 - 1;
    }

    this._setupContinuousLayers();
  }

  _setupContinuousLayers() {
    const ctx = this.ctx;
    if (!ctx) return;

    // Rumbling diesel plow engine
    const engFilter = ctx.createBiquadFilter();
    engFilter.type = "lowpass";
    engFilter.frequency.value = 175;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.engineOsc1 = ctx.createOscillator();
    this.engineOsc1.type = "sawtooth";
    this.engineOsc1.frequency.value = 46;

    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = "triangle";
    this.engineOsc2.frequency.value = 92;

    this.engineOsc1.connect(engFilter);
    this.engineOsc2.connect(engFilter);
    engFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);

    this.engineOsc1.start();
    this.engineOsc2.start();

    // Crunchy snow plowing scrape layer
    this.scrapeSource = ctx.createBufferSource();
    this.scrapeSource.buffer = this.noiseBuffer;
    this.scrapeSource.loop = true;

    this.scrapeFilter = ctx.createBiquadFilter();
    this.scrapeFilter.type = "bandpass";
    this.scrapeFilter.frequency.value = 680;
    this.scrapeFilter.Q.value = 1.4;

    this.scrapeGain = ctx.createGain();
    this.scrapeGain.gain.value = 0.0;

    this.scrapeSource.connect(this.scrapeFilter);
    this.scrapeFilter.connect(this.scrapeGain);
    this.scrapeGain.connect(this.sfxGain);
    this.scrapeSource.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  updateContinuous(speedNorm, plowingAmount, boosting, active) {
    if (!this.ctx || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.scrapeGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    this.intensity = Math.min(1, speedNorm * 0.65 + (boosting ? 0.35 : 0));

    const baseFreq = 42 + speedNorm * 34 + (boosting ? 18 : 0);
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.99, now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.11 + speedNorm * 0.07 + (boosting ? 0.05 : 0), now, 0.06);

    const scrapeVol = Math.min(0.24, plowingAmount * 0.22);
    this.scrapeGain.gain.setTargetAtTime(scrapeVol, now, 0.04);
    this.scrapeFilter.frequency.setTargetAtTime(520 + speedNorm * 580 + plowingAmount * 350, now, 0.05);
  }

  startMusic() {
    this.init();
    if (!this.ctx || this.musicPlaying) return;
    this.musicPlaying = true;
    this.stepIndex = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.05;

    if (this.schedulerTimer) clearInterval(this.schedulerTimer);
    this.schedulerTimer = setInterval(() => this._scheduleMusic(), 30);
  }

  stopMusic() {
    this.musicPlaying = false;
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  _midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  _scheduleMusic() {
    if (!this.musicPlaying || !this.ctx) return;

    // Driving winter-arcade 16-step pattern (4 bars = 64 sixteenth steps)
    // Key: D minor pentatonic / Dorian winter-rock riff
    const bassPattern = [
      38, 0, 38, 38, 41, 0, 38, 0, 43, 0, 41, 0, 45, 0, 43, 41, // Bar 1 (Dm)
      34, 0, 34, 34, 38, 0, 34, 0, 41, 0, 38, 0, 41, 0, 38, 36, // Bar 2 (Bb)
      36, 0, 36, 36, 40, 0, 36, 0, 43, 0, 40, 0, 43, 0, 40, 38, // Bar 3 (C)
      33, 0, 33, 33, 36, 0, 38, 0, 40, 0, 43, 0, 45, 43, 40, 38, // Bar 4 (A7 -> Dm)
    ];

    const leadPattern = [
      62, 0, 65, 0, 69, 0, 67, 65, 62, 0, 60, 0, 62, 0, 0, 0,
      58, 0, 62, 0, 65, 0, 62, 0, 69, 0, 67, 0, 65, 0, 62, 0,
      60, 0, 64, 0, 67, 0, 64, 0, 72, 0, 69, 0, 67, 0, 64, 0,
      69, 0, 67, 65, 64, 0, 62, 0, 69, 0, 72, 0, 74, 0, 0, 0,
    ];

    const bpm = 136 + this.intensity * 14;
    const stepDur = 60 / bpm / 4;

    while (this.nextNoteTime < this.ctx.currentTime + 0.14) {
      const s = this.stepIndex % 64;
      const t = this.nextNoteTime;

      // Kick on 0, 4, 8, 12 + syncopated drive on 14
      const sub = s % 16;
      if (sub === 0 || sub === 4 || sub === 8 || sub === 12 || sub === 14) {
        this._musicKick(t, sub === 14 ? 0.55 : 0.9);
      }
      // Snare on 4 and 12
      if (sub === 4 || sub === 12) {
        this._musicSnare(t);
      }
      // Sleigh-bell shimmer on offbeat eighths (2, 6, 10, 14)
      if (sub % 4 === 2) {
        this._musicSleighBell(t);
      }
      // Driving synth bass
      const bassNote = bassPattern[s];
      if (bassNote > 0) {
        this._musicBass(t, this._midiToFreq(bassNote), stepDur * 1.45);
      }
      // Arcade winter lead
      const leadNote = leadPattern[s];
      if (leadNote > 0) {
        this._musicLead(t, this._midiToFreq(leadNote), stepDur * 1.65);
      }

      this.nextNoteTime += stepDur;
      this.stepIndex++;
    }
  }

  _musicKick(t, vel) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.11);
    g.gain.setValueAtTime(0.45 * vel, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  _musicSnare(t) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = 1100;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + 0.11);
  }

  _musicSleighBell(t) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 5400;
    bp.Q.value = 5.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.musicGain);
    src.start(t);
    src.stop(t + 0.075);
  }

  _musicBass(t, freq, dur) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(freq, t);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(520, t);
    filter.frequency.exponentialRampToValueAtTime(160, t + dur);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _musicLead(t, freq, dur) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(freq, t);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2200;
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.musicGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // --- EXPRESSIVE SOUND EFFECTS ---

  playMailboxHit(type, combo = 1) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const pitchBoost = Math.min(1.45, 1 + (combo - 1) * 0.06);

    // 1. Metallic cartoon CLANG + springy BOING
    const clang = ctx.createOscillator();
    const clangGain = ctx.createGain();
    clang.type = type === "postbox" ? "sawtooth" : "triangle";
    const startFreq = type === "postbox" ? 240 : type === "deluxe" ? 390 : 330;
    clang.frequency.setValueAtTime(startFreq * pitchBoost, t);
    clang.frequency.exponentialRampToValueAtTime(startFreq * 1.9 * pitchBoost, t + 0.08);
    clang.frequency.exponentialRampToValueAtTime(startFreq * 0.72 * pitchBoost, t + 0.24);
    clangGain.gain.setValueAtTime(0.36, t);
    clangGain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    clang.connect(clangGain);
    clangGain.connect(this.sfxGain);
    clang.start(t);
    clang.stop(t + 0.3);

    // 2. Wood/metal impact crunch
    const burst = ctx.createBufferSource();
    burst.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = type === "postbox" ? 900 : 1600;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.28, t);
    bg.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    burst.connect(bp);
    bp.connect(bg);
    bg.connect(this.sfxGain);
    burst.start(t);
    burst.stop(t + 0.1);

    // 3. Cheerful arcade point chime(s)
    const notes = type === "postbox" ? [587, 740, 880, 1174] : type === "deluxe" ? [587, 880] : [659, 880];
    notes.forEach((f, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      const st = t + idx * 0.055;
      o.frequency.setValueAtTime(f * pitchBoost, st);
      g.gain.setValueAtTime(0.22, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.16);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(st);
      o.stop(st + 0.18);
    });
  }

  playReinforcedHit() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // Brutal heavy steel THUD + dissonant metallic crunch!
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = "sawtooth";
    sub.frequency.setValueAtTime(140, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.32);
    subG.gain.setValueAtTime(0.55, t);
    subG.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    sub.connect(subG);
    subG.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 0.36);

    // Harsh metallic clang dissonance
    for (const freq of [195, 277, 415]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "square";
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * 0.78, t + 0.28);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.32);
    }

    // Sparks noise burst
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = "bandpass";
    hp.frequency.value = 2400;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.4, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(this.sfxGain);
    n.start(t);
    n.stop(t + 0.24);
  }

  playHomeownerSnowed() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // Comical snow-wave POOF!
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = "bandpass";
    lp.frequency.setValueAtTime(1200, t);
    lp.frequency.exponentialRampToValueAtTime(380, t + 0.22);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(this.sfxGain);
    n.start(t);
    n.stop(t + 0.26);

    // Playful cartoon "BRRR! / Wah-wah!" squeak as they scurry inside
    const v = ctx.createOscillator();
    const vg = ctx.createGain();
    v.type = "triangle";
    v.frequency.setValueAtTime(520, t + 0.04);
    v.frequency.linearRampToValueAtTime(640, t + 0.11);
    v.frequency.exponentialRampToValueAtTime(240, t + 0.32);
    vg.gain.setValueAtTime(0.24, t + 0.04);
    vg.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    v.connect(vg);
    vg.connect(this.sfxGain);
    v.start(t + 0.04);
    v.stop(t + 0.36);

    // Bonus chime
    [784, 1046].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      const st = t + 0.12 + i * 0.06;
      o.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.2, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.18);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(st);
      o.stop(st + 0.2);
    });
  }

  playSnowballThrow() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(340, t);
    o.frequency.exponentialRampToValueAtTime(760, t + 0.12);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g);
    g.connect(this.sfxGain);
    o.start(t);
    o.stop(t + 0.15);
  }

  playSnowballSplat() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(1400, t);
    lp.frequency.exponentialRampToValueAtTime(240, t + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.42, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    n.connect(lp);
    lp.connect(g);
    g.connect(this.sfxGain);
    n.start(t);
    n.stop(t + 0.2);

    const thump = ctx.createOscillator();
    const tg = ctx.createGain();
    thump.type = "sine";
    thump.frequency.setValueAtTime(190, t);
    thump.frequency.exponentialRampToValueAtTime(65, t + 0.12);
    tg.gain.setValueAtTime(0.35, t);
    tg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    thump.connect(tg);
    tg.connect(this.sfxGain);
    thump.start(t);
    thump.stop(t + 0.15);
  }

  playHorn() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Dual-tone angry truck air horn!
    for (const freq of [185, 233]) {
      const o = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = "sawtooth";
      o.frequency.setValueAtTime(freq, t);
      flt.type = "lowpass";
      flt.frequency.value = 1100;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.025);
      g.gain.setValueAtTime(0.18, t + 0.24);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      o.connect(flt);
      flt.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + 0.38);
    }
  }

  playSnowDriftPop() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(900, t);
    bp.frequency.exponentialRampToValueAtTime(320, t + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    n.start(t);
    n.stop(t + 0.22);

    const ding = ctx.createOscillator();
    const dg = ctx.createGain();
    ding.type = "sine";
    ding.frequency.setValueAtTime(740, t);
    ding.frequency.exponentialRampToValueAtTime(988, t + 0.1);
    dg.gain.setValueAtTime(0.12, t);
    dg.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    ding.connect(dg);
    dg.connect(this.sfxGain);
    ding.start(t);
    ding.stop(t + 0.14);
  }

  playRepair() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    [523, 659, 784, 1046].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "triangle";
      const st = t + i * 0.06;
      o.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.24, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.2);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(st);
      o.stop(st + 0.22);
    });
  }

  playWeatherShift() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(420, t);
    bp.frequency.exponentialRampToValueAtTime(1400, t + 0.35);
    bp.frequency.exponentialRampToValueAtTime(520, t + 0.7);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.75);
    n.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    n.start(t);
    n.stop(t + 0.78);
  }

  playCarHit() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // Heavy body impact crunch
    const thud = ctx.createOscillator();
    const thudG = ctx.createGain();
    thud.type = "sawtooth";
    thud.frequency.setValueAtTime(135, t);
    thud.frequency.exponentialRampToValueAtTime(36, t + 0.28);
    thudG.gain.setValueAtTime(0.48, t);
    thudG.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    thud.connect(thudG);
    thudG.connect(this.sfxGain);
    thud.start(t);
    thud.stop(t + 0.34);

    // Metallic crash burst
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1800;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.38, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(this.sfxGain);
    n.start(t);
    n.stop(t + 0.24);

    // Comical car-alarm double BEEP-BEEP as the car gets tossed aside!
    for (let i = 0; i < 2; i++) {
      const st = t + 0.08 + i * 0.16;
      for (const freq of [440, 554]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "square";
        o.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.11, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.11);
        o.connect(g);
        g.connect(this.sfxGain);
        o.start(st);
        o.stop(st + 0.12);
      }
    }
  }

  playCarBuried() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // Big heavy snow-wave WHOOSH-DUMP onto the car!
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = "bandpass";
    lp.frequency.setValueAtTime(1100, t);
    lp.frequency.exponentialRampToValueAtTime(260, t + 0.32);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.36, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(this.sfxGain);
    n.start(t);
    n.stop(t + 0.38);

    // Muffled little car-lock chirp + triumphant 3-note bonus chime!
    [523, 659, 988].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "triangle";
      const st = t + 0.08 + i * 0.065;
      o.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.24, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(st);
      o.stop(st + 0.24);
    });
  }
}
