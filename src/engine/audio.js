/**
 * Procedural Web Audio API sound engine for LUDUS SANGUINIS.
 * Lazily initializes AudioContext on first user interaction.
 */

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this._ambienceActive = false;
    this._drumTimer = null;
    this._drumStep = 0;
    this._crowdSrc = null;
    this._crowdFilter = null;
    this._crowdGain = null;
    this._ambienceMaster = null;
    this._isBossAmbience = false;
    this._paused = false;
    this._currentFavor = 50;
  }

  ensureCtx() {
    if (this.muted) return null;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this._ambienceMaster && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this._ambienceMaster.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.04);
      } catch {
        // Ignore gain ramp errors
      }
    }
    return this.muted;
  }

  playClick() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  playHorn() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Deep curved Roman cornu brass triad with swell & harmonic warmth
    [116.54, 174.61, 233.08, 349.23].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 3 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq * 0.94, now);
      osc.frequency.linearRampToValueAtTime(freq, now + 0.16);
      osc.frequency.linearRampToValueAtTime(freq * 0.992, now + 1.15);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(680, now);
      filter.frequency.linearRampToValueAtTime(1050, now + 0.25);
      filter.frequency.exponentialRampToValueAtTime(420, now + 1.15);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.11 : idx === 3 ? 0.032 : 0.055, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.18);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.22);
    });
  }

  playSwordHit(heavy = false) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Metallic clash
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(heavy ? 240 : 480, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 70 : 140, now + (heavy ? 0.16 : 0.1));
    gain.gain.setValueAtTime(heavy ? 0.13 : 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.17 : 0.11));
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);

    // Low-end impact thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(125, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    thudGain.gain.setValueAtTime(heavy ? 0.16 : 0.09, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.125);
    thud.connect(thudGain).connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.13);

    // Impact noise burst
    this._noiseBurst(heavy ? 0.14 : 0.08, heavy ? 900 : 1800, heavy ? 0.11 : 0.07);
  }

  playShieldBlock() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.12);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);

    // Bright bronze clang harmonic
    const clang = ctx.createOscillator();
    const clangGain = ctx.createGain();
    clang.type = 'triangle';
    clang.frequency.setValueAtTime(760, now);
    clang.frequency.exponentialRampToValueAtTime(520, now + 0.14);
    clangGain.gain.setValueAtTime(0.06, now);
    clangGain.gain.exponentialRampToValueAtTime(0.001, now + 0.145);
    clang.connect(clangGain).connect(ctx.destination);
    clang.start(now);
    clang.stop(now + 0.15);
  }

  playNetCast() {
    this._noiseBurst(0.22, 2400, 0.08);
  }

  playChainStrike() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
    gain.gain.setValueAtTime(0.085, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
    this._noiseBurst(0.055, 2800, 0.06);
  }

  playChainBreak() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const snap = ctx.createOscillator();
    const sGain = ctx.createGain();
    snap.type = 'sawtooth';
    snap.frequency.setValueAtTime(640, now);
    snap.frequency.exponentialRampToValueAtTime(110, now + 0.22);
    sGain.gain.setValueAtTime(0.11, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    snap.connect(sGain).connect(ctx.destination);
    snap.start(now);
    snap.stop(now + 0.24);

    const ring = ctx.createOscillator();
    const rGain = ctx.createGain();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(1280, now);
    ring.frequency.exponentialRampToValueAtTime(680, now + 0.18);
    rGain.gain.setValueAtTime(0.075, now);
    rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.185);
    ring.connect(rGain).connect(ctx.destination);
    ring.start(now);
    ring.stop(now + 0.19);
    this._noiseBurst(0.18, 2200, 0.10);
  }

  playDodgeRoll() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(130, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.18);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.185);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
    this._noiseBurst(0.16, 1300, 0.065);
  }

  playShout(obeyed = true) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = obeyed ? 'triangle' : 'sawtooth';
    if (obeyed) {
      osc.frequency.setValueAtTime(392, now);
      osc.frequency.setValueAtTime(523.25, now + 0.07);
    } else {
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(145, now + 0.22);
    }
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playCrowdReaction(intensity = 0.6) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.78 + intensity * 0.25;
    const sampleRate = ctx.sampleRate;
    const len = Math.floor(sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      const t = i / len;
      const env = Math.min(1, t * 5) * (1 - t);
      data[i] = (last * 2.5 + white * 0.28) * env;
    }

    const baseVol = Math.min(0.16, 0.05 + intensity * 0.09);
    [480, 1150].forEach((cutoff, idx) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = idx === 0 ? 0.9 : 1.4;
      filter.frequency.setValueAtTime(cutoff, now);
      filter.frequency.linearRampToValueAtTime(cutoff * 1.25, now + dur * 0.35);
      const gain = ctx.createGain();
      gain.gain.value = idx === 0 ? baseVol : baseVol * 0.65;
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(now);
    });
  }

  startCombatAmbience(isBoss = false) {
    this.stopCombatAmbience();
    this._ambienceActive = true;
    this._isBossAmbience = !!isBoss;
    this._drumStep = 0;
    this._paused = false;

    const ctx = this.ensureCtx();
    if (ctx) {
      try {
        const master = ctx.createGain();
        master.gain.value = this.muted ? 0 : 1;
        master.connect(ctx.destination);
        this._ambienceMaster = master;

        const dur = 2.5;
        const sampleRate = ctx.sampleRate;
        const len = Math.floor(sampleRate * dur);
        const buf = ctx.createBuffer(1, len, sampleRate);
        const ch = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.025 * white) / 1.025;
          ch[i] = last * 3.0;
        }
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 0.85;
        filter.frequency.value = 440;

        const crowdGain = ctx.createGain();
        crowdGain.gain.value = 0.022;

        src.connect(filter).connect(crowdGain).connect(master);
        src.start();
        this._crowdSrc = src;
        this._crowdFilter = filter;
        this._crowdGain = crowdGain;
      } catch {
        // Ignore ambience audio failures
      }
    }

    const stepMs = isBoss ? 235 : 275;
    this._drumTimer = setInterval(() => {
      if (!this._ambienceActive) return;
      const c = this.ctx;
      if (this.muted || this._paused || !c || c.state !== 'running' || !this._ambienceMaster) return;

      const step = this._drumStep % 8;
      this._drumStep += 1;
      const now = c.currentTime;
      const favorBoost = 0.75 + (this._currentFavor / 100) * 0.45;

      try {
        if (step === 0 || step === 3 || step === 4) {
          // Deep Roman tympanum kick
          const osc = c.createOscillator();
          const gain = c.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(step === 0 ? 105 : 88, now);
          osc.frequency.exponentialRampToValueAtTime(42, now + 0.19);
          gain.gain.setValueAtTime((step === 0 ? 0.095 : 0.072) * favorBoost, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
          osc.connect(gain).connect(this._ambienceMaster);
          osc.start(now);
          osc.stop(now + 0.22);
        } else if (step === 2 || step === 6) {
          // Frame tom beat
          const osc = c.createOscillator();
          const gain = c.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(145, now);
          osc.frequency.exponentialRampToValueAtTime(68, now + 0.11);
          gain.gain.setValueAtTime(0.045 * favorBoost, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
          osc.connect(gain).connect(this._ambienceMaster);
          osc.start(now);
          osc.stop(now + 0.13);
        } else if (step === 5 || step === 7) {
          // Crisp bronze rim tick
          const osc = c.createOscillator();
          const gain = c.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(step === 7 ? 380 : 320, now);
          osc.frequency.exponentialRampToValueAtTime(180, now + 0.05);
          gain.gain.setValueAtTime(0.022 * favorBoost, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
          osc.connect(gain).connect(this._ambienceMaster);
          osc.start(now);
          osc.stop(now + 0.06);
        }
      } catch {
        // Ignore single beat failures
      }
    }, stepMs);
  }

  updateCombatIntensity(favor = 50, paused = false) {
    this._currentFavor = Math.max(0, Math.min(100, favor));
    this._paused = !!paused;
    if (!this._ambienceActive || !this.ctx || !this._crowdGain || !this._crowdFilter) return;
    try {
      const now = this.ctx.currentTime;
      const ratio = this._currentFavor / 100;
      const targetGain = (this.muted || this._paused) ? 0.008 : (0.016 + ratio * 0.048);
      const targetFreq = 380 + ratio * 540;
      this._crowdGain.gain.setTargetAtTime(targetGain, now, 0.18);
      this._crowdFilter.frequency.setTargetAtTime(targetFreq, now, 0.18);
    } catch {
      // Ignore param update errors
    }
  }

  stopCombatAmbience() {
    this._ambienceActive = false;
    if (this._drumTimer) {
      clearInterval(this._drumTimer);
      this._drumTimer = null;
    }
    if (this._crowdSrc) {
      try {
        this._crowdSrc.stop();
        this._crowdSrc.disconnect();
      } catch {
        // Already stopped
      }
      this._crowdSrc = null;
    }
    if (this._ambienceMaster) {
      try {
        this._ambienceMaster.disconnect();
      } catch {
        // Already disconnected
      }
      this._ambienceMaster = null;
    }
    this._crowdFilter = null;
    this._crowdGain = null;
  }

  playTrapTrigger(kind = 'spike') {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (kind === 'spike') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(840, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.14);
      gain.gain.setValueAtTime(0.095, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
      this._noiseBurst(0.11, 2400, 0.08);
    } else {
      // Fire vent blast
      this._noiseBurst(0.32, 520, 0.13);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.28);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.31);
    }
  }

  playBeastRoar(beastType = 'arena_lion') {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (beastType === 'arena_lion') {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.linearRampToValueAtTime(165, now + 0.10);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.42);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(0.002, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.46);
      this._noiseBurst(0.34, 420, 0.08);
    } else {
      // Crisp double war-hound bark/snarl
      [0, 0.11].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(290, now + offset);
        osc.frequency.exponentialRampToValueAtTime(135, now + offset + 0.08);
        gain.gain.setValueAtTime(0.08, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.1);
      });
    }
  }

  playDisarm(kind = 'weapon') {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (kind === 'shield') {
      [0, 0.1].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(idx === 0 ? 380 : 260, now + offset);
        osc.frequency.exponentialRampToValueAtTime(130, now + offset + 0.13);
        gain.gain.setValueAtTime(idx === 0 ? 0.11 : 0.06, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.15);
      });
      this._noiseBurst(0.11, 720, 0.08);
    } else {
      [0, 0.09].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(idx === 0 ? 1180 : 880, now + offset);
        osc.frequency.exponentialRampToValueAtTime(540, now + offset + 0.12);
        gain.gain.setValueAtTime(idx === 0 ? 0.095 : 0.055, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.13);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.14);
      });
      this._noiseBurst(0.09, 1450, 0.065);
    }
  }

  playWoodSmash() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
    this._noiseBurst(0.13, 2100, 0.12);
  }

  playPickup(kind = 'wine') {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (kind === 'land') {
      this._noiseBurst(0.08, 950, 0.05);
      return;
    }
    if (kind === 'crowd_chair' || kind === 'crowd_club') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(185, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.10);
      gain.gain.setValueAtTime(0.10, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
      return;
    }
    const notes = (kind === 'crowd_sword' || kind === 'dropped_weapon')
      ? [680, 1040]
      : kind === 'dropped_shield'
        ? [340, 510]
        : kind === 'fury_oil'
          ? [329.63, 493.88, 659.25]
          : kind === 'aegis_charm'
            ? [440, 659.25]
            : [392, 523.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.08, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.15);
    });
  }

  playContractComplete() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.09;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.095, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  playDeathBell() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(82, now + 1.1);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.25);
  }

  _noiseBurst(duration, cutoff, volume) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const len = Math.floor(sampleRate * duration);
    const buffer = ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
  }
}

export const audio = new SoundEngine();
