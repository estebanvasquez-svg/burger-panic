/**
 * Retro Arcade Web Audio Synthesizer for Burger Panic Mobile
 * 100% Original Procedural Chiptune & Sound Effects Engine
 */
class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.initialized = false;
    this.bgmPlaying = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.nextStepTime = 0;
    this.bgmMasterGain = null;
    this.noiseBuffer = null;
    this.currentBgmStage = 1;
    this.distortionCurve = null;
    this.drumBuffers = {};
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();
      this.initialized = true;
      this.createNoiseBuffer();
      this.distortionCurve = this.makeDistortionCurve(55);
    } catch (e) {
      console.warn('Web Audio not supported', e);
    }
  }

  createNoiseBuffer() {
    if (!this.ctx) return;
    try {
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.1);
      this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }
    } catch (e) {
      console.warn('Could not create noise buffer', e);
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.bgmPlaying) {
      this.stopBGM();
    }
    return this.muted;
  }

  // Play step blip
  playStep() {
    if (this.muted || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.04);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  // Play retro jump sound
  playJump() {
    if (this.muted || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'square';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.12);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  // Pepper spray noise burst
  playPepper() {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.25);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3200, now);
      filter.frequency.exponentialRampToValueAtTime(600, now + 0.25);
      filter.Q.value = 3.0;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      noise.start(now);
    } catch (e) {
      console.warn('Audio playPepper warning:', e);
    }
  }

  // Blowtorch sustained flame roar
  playFlame() {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.12);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(800, now);
      filter.frequency.linearRampToValueAtTime(1400, now + 0.06);
      filter.frequency.exponentialRampToValueAtTime(400, now + 0.12);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.20, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
    } catch (e) {
      console.warn('Audio playFlame warning:', e);
    }
  }

  // Blowtorch pickup & pilot ignition click
  playIgnition() {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      // 1. Piezo spark click
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1600, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.04);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);

      // 2. Flare ignition whoosh
      this.playFlame();
    } catch (e) {
      console.warn('Audio playIgnition warning:', e);
    }
  }

  // Blowtorch fuel exhausted hiss and valve snap
  playGasEmpty() {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      // High hiss
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.08);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(2400, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);

      // Valve click
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(320, now + 0.06);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.09);
      oscGain.gain.setValueAtTime(0.18, now + 0.06);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(oscGain);
      oscGain.connect(this.ctx.destination);
      osc.start(now + 0.06);
      osc.stop(now + 0.09);
    } catch (e) {
      console.warn('Audio playGasEmpty warning:', e);
    }
  }

  // Authentic mechanical arcade microswitch click
  playArcadeClick() {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2200, now);
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.016);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.018);
    } catch (e) {}
  }

  // Boss claw attack hydraulic windup & warning charge (telegraph sound)
  playBossTelegraphClaw() {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      // High-pitched electrical warning chirp
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.linearRampToValueAtTime(1250, now + 0.22);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);

      // Hydraulic hiss
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.18);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200, now);
      filter.frequency.linearRampToValueAtTime(1100, now + 0.2);
      filter.Q.value = 2.5;
      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.12, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);
      noise.start(now);
    } catch (e) {}
  }

  // Boss furnace flame intake / charge (telegraph sound)
  playBossFlameCharge() {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.linearRampToValueAtTime(340, now + 0.32);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    } catch (e) {}
  }

  // Ingredient bounce / drop
  playDrop() {
    if (this.muted || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'square';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(90, now + 0.15);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  // Burger landing thud
  playLand() {
    if (this.muted || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const now = this.ctx.currentTime;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.12);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  // Enemy stunned
  playStun() {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.linearRampToValueAtTime(300, now + 0.08);
      osc.frequency.linearRampToValueAtTime(700, now + 0.16);

      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    } catch (e) {
      console.warn('Audio playStun warning:', e);
    }
  }

  // Enemy squashed / crushed
  playSquash() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [260, 390, 520, 650].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + i * 0.04;

      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.14, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.1);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.1);
    });
  }

  // Bonus item pickup
  playBonus() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [440, 554, 659, 880].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + i * 0.05;

      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.01, start + 0.08);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.08);
    });
  }

  // Extra Life / 1-UP Fanfare
  playLifeUp() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [330, 392, 659, 523, 587, 784, 1046.5]; // Triumphant ascending arpeggio
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + i * 0.06;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.22, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.12);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.12);
    });
  }

  // Star Earned Chime (Arcade victory chime)
  playStar() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + i * 0.08;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.16);
    });
  }

  // Player death
  playDie() {
    if (this.muted || !this.ctx) return;
    this.stopBGM();
    const now = this.ctx.currentTime;
    const notes = [400, 380, 360, 340, 320, 300, 260, 220, 180, 140];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const start = now + i * 0.07;

      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.18, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.09);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.09);
    });
  }

  // Stage clear fanfare
  playClear() {
    if (this.muted || !this.ctx) return;
    this.stopBGM();
    this.stopBGM();
    const now = this.ctx.currentTime;
    const melody = [
      { f: 523.25, d: 0.12 }, // C5
      { f: 523.25, d: 0.12 }, // C5
      { f: 523.25, d: 0.12 }, // C5
      { f: 659.25, d: 0.24 }, // E5
      { f: 783.99, d: 0.18 }, // G5
      { f: 659.25, d: 0.12 }, // E5
      { f: 783.99, d: 0.18 }, // G5
      { f: 1046.5, d: 0.40 }  // C6
    ];

    let t = now;
    melody.forEach((note) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(note.f, t);

      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.01, t + note.d);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + note.d);

      t += note.d + 0.03;
    });
  }

  // =========================================================================
  // DYNAMIC MULTI-STAGE SOUNDTRACK ENGINE (16 RICH, CONTINUOUS SOUNDTRACKS)
  // Stage 3: HEAVY METAL / HARD ROCK (Continuous Wall-of-Sound Overdrive Engine)
  // =========================================================================

  makeDistortionCurve(k = 55) {
    const n_samples = 22050;
    const curve = new Float32Array(n_samples);
    const deg = Math.PI / 180;
    for (let i = 0; i < n_samples; ++i) {
      const x = (i * 2) / n_samples - 1;
      curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  // =========================================================================
  // STAGE 3: HEAVY METAL / HARD ROCK SYNTHESIZER (BOSS KILOBURNER)
  // High-Energy, Zero-Silence, Full-Throttle Rock Engine
  // =========================================================================

  playRockGuitar(chordFreqs, time, dur, isPalmChug = false) {
    if (!this.bgmMasterGain || !this.ctx || !chordFreqs) return;
    try {
      if (!this.distortionCurve) this.distortionCurve = this.makeDistortionCurve(58);
      const shaper = this.ctx.createWaveShaper();
      shaper.curve = this.distortionCurve;
      shaper.oversample = '2x';

      // 4x12 Marshall Stack Cabinet Emulation Filter
      const cabinet = this.ctx.createBiquadFilter();
      cabinet.type = 'lowpass';
      cabinet.frequency.setValueAtTime(isPalmChug ? 2200 : 4200, time);
      cabinet.Q.setValueAtTime(2.2, time);

      const gain = this.ctx.createGain();
      // Loud, powerful rock guitar levels
      const peak = isPalmChug ? 0.16 : 0.24;
      gain.gain.setValueAtTime(peak, time);
      if (isPalmChug) {
        gain.gain.exponentialRampToValueAtTime(0.005, time + Math.min(dur, 0.088));
      } else {
        gain.gain.setValueAtTime(peak * 0.90, time + dur * 0.5);
        gain.gain.exponentialRampToValueAtTime(0.01, time + dur * 0.98);
      }

      shaper.connect(cabinet);
      cabinet.connect(gain);
      gain.connect(this.bgmMasterGain);

      const freqs = (Array.isArray(chordFreqs) ? chordFreqs : [chordFreqs]).map((f) => f * (this.bgmPitchMult || 1));
      freqs.forEach((freq) => {
        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        osc1.type = 'sawtooth';
        osc2.type = 'sawtooth';
        osc1.frequency.setValueAtTime(freq, time);
        osc2.frequency.setValueAtTime(freq * 1.007, time);

        osc1.connect(shaper);
        osc2.connect(shaper);

        osc1.start(time);
        osc2.start(time);
        const stopT = isPalmChug ? (time + Math.min(dur, 0.095)) : (time + dur);
        osc1.stop(stopT);
        osc2.stop(stopT);
      });
    } catch (e) {}
  }

  playRockSolo(freq, time, dur) {
    if (!this.bgmMasterGain || !this.ctx || !freq) return;
    freq = freq * (this.bgmPitchMult || 1);
    try {
      if (!this.distortionCurve) this.distortionCurve = this.makeDistortionCurve(65);
      const shaper = this.ctx.createWaveShaper();
      shaper.curve = this.distortionCurve;
      shaper.oversample = '2x';

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(5200, time);
      filter.Q.setValueAtTime(3.4, time);

      // Fast Rock Solo Vibrato LFO
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.setValueAtTime(6.4, time);
      lfoGain.gain.setValueAtTime(0, time);
      lfoGain.gain.setValueAtTime(freq * 0.026, time + 0.04);
      lfo.connect(lfoGain);

      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      lfoGain.connect(osc1.frequency);
      lfoGain.connect(osc2.frequency);
      lfo.start(time + 0.03);
      lfo.stop(time + dur);

      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 1.009, time);

      const gain = this.ctx.createGain();
      const peak = 0.20; // Searing rock lead presence
      gain.gain.setValueAtTime(peak, time);
      gain.gain.setValueAtTime(peak * 0.92, time + dur * 0.6);
      gain.gain.exponentialRampToValueAtTime(0.01, time + dur * 0.98);

      osc1.connect(shaper);
      osc2.connect(shaper);
      shaper.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmMasterGain);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur);
      osc2.stop(time + dur);
    } catch (e) {}
  }

  playRockBass(freq, time, dur) {
    if (!this.bgmMasterGain || !this.ctx || !freq) return;
    freq = freq * (this.bgmPitchMult || 1);
    try {
      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      sub.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      sub.frequency.setValueAtTime(freq * 0.5, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(950, time);
      filter.frequency.exponentialRampToValueAtTime(360, time + dur * 0.85);
      filter.Q.setValueAtTime(2.4, time);

      const peak = 0.24; // Punchy, driving bass
      gain.gain.setValueAtTime(peak, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + dur * 0.96);

      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmMasterGain);

      osc.start(time);
      sub.start(time);
      osc.stop(time + dur);
      sub.stop(time + dur);
    } catch (e) {}
  }

  playRockKick(time) {
    if (!this.bgmMasterGain || !this.ctx || this.bgmSuppressKick) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(180, time);
      osc.frequency.exponentialRampToValueAtTime(40, time + 0.08);

      gain.gain.setValueAtTime(0.32, time); // Heavy thump
      gain.gain.exponentialRampToValueAtTime(0.005, time + 0.12);

      osc.connect(gain);
      gain.connect(this.bgmMasterGain);
      osc.start(time);
      osc.stop(time + 0.13);
    } catch (e) {}
  }

  playRockSnare(time) {
    if (!this.bgmMasterGain || !this.ctx || this.bgmSuppressSnare) return;
    try {
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(230, time);
      osc.frequency.exponentialRampToValueAtTime(95, time + 0.07);
      oscGain.gain.setValueAtTime(0.20, time);
      oscGain.gain.exponentialRampToValueAtTime(0.005, time + 0.09);
      osc.connect(oscGain);
      oscGain.connect(this.bgmMasterGain);
      osc.start(time);
      osc.stop(time + 0.10);

      if (this.noiseBuffer) {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(1200, time);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.24, time); // Cracking rock snap
        gain.gain.exponentialRampToValueAtTime(0.005, time + 0.15);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.bgmMasterGain);
        noise.start(time);
        noise.stop(time + 0.16);
      }
    } catch (e) {}
  }

  playRockHiHat(time, accent = false) {
    if (!this.bgmMasterGain || !this.ctx || !this.noiseBuffer) return;
    try {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(7500, time);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(accent ? 0.14 : 0.08, time);
      gain.gain.exponentialRampToValueAtTime(0.005, time + (accent ? 0.07 : 0.04));
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmMasterGain);
      noise.start(time);
      noise.stop(time + 0.08);
    } catch (e) {}
  }

  playRockDrums(stepInBar, bar, time) {
    // Crash cymbal on beat 1 of every 4th bar
    if (stepInBar === 0 && bar % 4 === 0) {
      this.play16BitCrash(time);
    }
    // Driving snare on 4 and 12 (beats 2 and 4), plus ghost notes on 15
    if (stepInBar === 4 || stepInBar === 12) {
      this.playRockSnare(time);
    } else if (stepInBar === 15 && (bar % 2 === 1)) {
      this.playRockSnare(time);
    }
    // Driving double-kick pattern: 0, 3, 6, 8, 10, 14
    if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 8 || stepInBar === 10 || stepInBar === 14) {
      this.playRockKick(time);
    }
    // Continuous 16th-note sizzle hi-hat (accent on upbeats)
    this.playRockHiHat(time, stepInBar % 2 === 1);
  }

  // =========================================================================
  // ORGANIC CONCERT PIANO SYNTHESIZER (STAGES 1, 5, 7)
  // Warm, expressive acoustic piano timbre with zero harsh 8-bit sharpness,
  // no sub-bass rumble, and natural hammer dynamics
  // =========================================================================

  playPianoNote(freq, time, dur, velocity = 0.8) {
    if (!this.bgmMasterGain || !this.ctx || !freq) return;
    try {
      const fund = this.ctx.createOscillator();
      const overtone1 = this.ctx.createOscillator();
      const overtone2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      // Body tone: warm triangle wave
      fund.type = 'triangle';
      fund.frequency.setValueAtTime(freq, time);

      // Acoustic string harmonics with subtle natural detuning
      overtone1.type = 'sine';
      overtone1.frequency.setValueAtTime(freq * 2.0015, time); // Octave overtone

      overtone2.type = 'sine';
      overtone2.frequency.setValueAtTime(freq * 3.0025, time); // 12th harmonic chime

      // Soft soundboard lowpass filter (removes any digital harshness)
      filter.type = 'lowpass';
      const maxFilterFreq = Math.min(3500, freq * 4.0);
      const minFilterFreq = Math.max(650, freq * 1.5);
      filter.frequency.setValueAtTime(maxFilterFreq, time);
      filter.frequency.exponentialRampToValueAtTime(minFilterFreq, time + dur * 0.7);
      filter.Q.setValueAtTime(0.7, time);

      // Acoustic hammer velocity envelope
      const peakGain = 0.18 * velocity;
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(peakGain, time + 0.005); // Fast hammer attack
      gain.gain.exponentialRampToValueAtTime(peakGain * 0.58, time + 0.05); // Soundboard drop
      gain.gain.exponentialRampToValueAtTime(0.0001, time + dur); // Gentle decay

      // Harmonic balances
      const overGain1 = this.ctx.createGain();
      overGain1.gain.setValueAtTime(0.32, time);
      overtone1.connect(overGain1);
      overGain1.connect(filter);

      const overGain2 = this.ctx.createGain();
      overGain2.gain.setValueAtTime(0.14, time);
      overtone2.connect(overGain2);
      overGain2.connect(filter);

      fund.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmMasterGain);

      fund.start(time);
      overtone1.start(time);
      overtone2.start(time);

      fund.stop(time + dur + 0.06);
      overtone1.stop(time + dur + 0.06);
      overtone2.stop(time + dur + 0.06);
    } catch (e) {}
  }

  playPianoChord(chordFreqs, time, dur, velocity = 0.65) {
    if (!chordFreqs || !chordFreqs.length) return;
    chordFreqs.forEach((f, idx) => {
      this.playPianoNote(f, time + idx * 0.003, dur, velocity * (1 - idx * 0.04));
    });
  }

  // =========================================================================
  // CINEMATIC MATRIX SYNTHESIZERS (STAGE 5)
  // Lush layered strings & resonant cyber bass for "Clubbed to Death" & "Spybreak"
  // =========================================================================

  playMatrixStrings(freq, time, dur, velocity = 0.75) {
    if (!this.bgmMasterGain || !this.ctx || !freq) return;
    try {
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const osc3 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc3.type = 'triangle';

      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 1.004, time); // Lush detuning
      osc3.frequency.setValueAtTime(freq * 0.996, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, time);
      filter.frequency.exponentialRampToValueAtTime(3200, time + dur * 0.4);
      filter.frequency.exponentialRampToValueAtTime(1200, time + dur);
      filter.Q.setValueAtTime(1.4, time);

      const peak = 0.13 * velocity;
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(peak, time + 0.05); // String swell attack
      gain.gain.exponentialRampToValueAtTime(peak * 0.85, time + dur * 0.7);
      gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

      osc1.connect(filter);
      osc2.connect(filter);
      osc3.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmMasterGain);

      osc1.start(time);
      osc2.start(time);
      osc3.start(time);
      osc1.stop(time + dur + 0.05);
      osc2.stop(time + dur + 0.05);
      osc3.stop(time + dur + 0.05);
    } catch (e) {}
  }

  playMatrixBass(freq, time, dur, acid = false) {
    if (!this.bgmMasterGain || !this.ctx || !freq) return;
    try {
      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      sub.type = 'square';
      osc.frequency.setValueAtTime(freq, time);
      sub.frequency.setValueAtTime(freq * 0.5, time);

      filter.type = 'lowpass';
      if (acid) {
        filter.frequency.setValueAtTime(2800, time);
        filter.frequency.exponentialRampToValueAtTime(450, time + dur * 0.7);
        filter.Q.setValueAtTime(5.5, time); // Resonant 303 squelch
      } else {
        filter.frequency.setValueAtTime(1200, time);
        filter.frequency.exponentialRampToValueAtTime(320, time + dur * 0.85);
        filter.Q.setValueAtTime(2.2, time);
      }

      const peak = acid ? 0.18 : 0.19;
      gain.gain.setValueAtTime(peak, time);
      gain.gain.exponentialRampToValueAtTime(0.005, time + dur * 0.95);

      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmMasterGain);

      osc.start(time);
      sub.start(time);
      osc.stop(time + dur);
      sub.stop(time + dur);
    } catch (e) {}
  }

  // =========================================================================
  // REUSABLE 32-BAR CINEMATIC SUITE ENGINE (BLOCKBUSTER FILM SCORES)
  // 5-Phase Architecture: Intro (0-3) -> Theme A (4-11) -> Section B (12-19)
  //                       -> Grand Climax (20-27) -> Bridge/Outro (28-31)
  // =========================================================================

  playCinematicNote(inst, freq, time, dur, vel = 0.8) {
    if (!freq) return;
    switch (inst) {
      case 'strings': return this.playMatrixStrings(freq, time, dur, vel);
      case 'piano':   return this.playPianoNote(freq, time, dur, vel);
      case 'flute':   return this.playFluteTone(freq, time, dur);
      case 'bell':    return this.playBellPluck(freq, time, dur);
      case 'brass':   return this.play16BitBrassStabs([freq, freq * 0.5], time, dur);
      case 'lead':
      default:        return this.play16BitLead(freq, time, dur);
    }
  }

  playCinematicSuite(step, time, stepDur, cfg) {
    const spb = cfg.stepsPerBar || 16;
    const totalSteps = 32 * spb;
    const s = step % totalSteps;
    const bar = Math.floor(s / spb);
    const bStep = s % spb;

    const currChord = cfg.chords[bar % cfg.chords.length];
    const root = cfg.bassRoots[bar % cfg.bassRoots.length];

    // 1. CINEMATIC DRUMS
    if (spb === 12) {
      // 3/4 Waltz Drums (Bars 4..27)
      if (bar >= 4 && bar < 28) {
        if (bStep === 0 && (bar === 4 || bar === 12 || bar === 20)) this.play16BitCrash(time);
        if (bStep === 0) this.play16BitKick(time);
        if (bStep === 4 || bStep === 8) this.playRockHiHat(time, bStep === 4);
        if (bar >= 20 && bStep === 8) this.play16BitSnare(time);
      } else if (bar === 3 && bStep === 8) {
        this.play16BitSnare(time);
      }
    } else {
      // 4/4 Orchestral / Action Drums
      if (bar >= 4 && bar < 28) {
        if (bStep === 0 && (bar === 4 || bar === 12 || bar === 20 || bar === 24)) {
          this.play16BitCrash(time);
        }
        const ds = cfg.drumStyle || 'epic';
        if (ds === 'march' || ds === 'avengers') {
          if (bStep === 0 || bStep === 8) this.playRockKick(time);
          if (bStep === 4 || bStep === 12 || (bar >= 12 && (bStep === 14 || bStep === 15) && bar % 2 === 1)) {
            this.playRockSnare(time);
          }
          this.playRockHiHat(time, bStep % 2 === 0);
        } else if (ds === 'spy' || ds === 'jazz') {
          if (bStep === 0 || bStep === 10) this.play16BitKick(time);
          if (bStep === 4 || bStep === 12) this.play16BitSnare(time);
          this.playRockHiHat(time, bStep % 2 === 1);
        } else if (ds === 'pirate') {
          if (bStep === 0 || bStep === 6 || bStep === 8 || bStep === 14) this.playRockKick(time);
          if (bStep === 4 || bStep === 12) this.playRockSnare(time);
          this.playRockHiHat(time, bStep % 3 === 0);
        } else if (ds === 'tron') {
          if (bStep % 4 === 0) this.playRockKick(time);
          if (bStep === 4 || bStep === 12) this.playRockSnare(time);
          this.playRockHiHat(time, bStep % 2 === 1);
        } else if (ds === 'taiko' || ds === 'tribal') {
          if (bStep === 0 || bStep === 3 || bStep === 6 || bStep === 10) this.playRockKick(time);
          if (bStep === 8 || bStep === 12 || (bar >= 20 && bStep === 14)) this.playRockSnare(time);
          this.play16BitHiHat(time, bStep % 2 === 0);
        } else {
          // 'epic' / 'frozen' / 'jurassic'
          if (bStep === 0 || bStep === 8 || (bar >= 20 && bStep === 10)) this.playRockKick(time);
          if (bStep === 4 || bStep === 12) this.playRockSnare(time);
          this.playRockHiHat(time, bStep % 2 === 1);
        }
        if ((bar === 11 || bar === 19) && bStep >= 12) this.play16BitSnare(time);
      } else {
        // Intro (0-3) & Bridge (28-31): Keep light arcade pulse so the game stays lively
        if (bStep === 0 || bStep === 8) this.play16BitKick(time);
        if (bar === 3 && (bStep === 12 || bStep === 14)) this.play16BitSnare(time);
        this.play16BitHiHat(time, bStep % 2 === 1);
      }
    }

    // 2. HARMONY & ARPEGGIOS
    if (currChord) {
      if (bar < 4 || bar >= 28) {
        if (bStep === 0 || (spb === 16 && bStep === 8)) {
          this.playPianoChord(currChord, time, stepDur * 7.0, 0.65);
        }
        if (cfg.sparkles && bStep % 2 === 0) {
          const spNote = currChord[Math.floor(bStep / 2) % currChord.length] * 2;
          this.playBellPluck(spNote, time, stepDur * 2.2);
        }
      } else if (bar >= 20 && bar < 28) {
        if (bStep === 0 || (spb === 16 && bStep === 8)) {
          this.playPianoChord(currChord, time, stepDur * 6.5, 0.78);
        }
      } else {
        if (spb === 12) {
          if (bStep === 4 || bStep === 8) this.playPianoChord(currChord, time, stepDur * 3.0, 0.58);
        } else if (bStep % 2 === 0) {
          const arpNote = currChord[Math.floor(bStep / 2) % currChord.length];
          this.playPianoNote(arpNote, time, stepDur * 2.0, 0.48);
        }
      }
    }

    // 3. BASSLINE (100% Diatonic / Chord-Aligned — Zero Clashes)
    if (root && bar >= 4 && bar < 28) {
      const bs = cfg.bassStyle || 'pulse8';
      if (bs === 'synth16') {
        const oct = (bStep % 2 === 1) ? root * 2 : root;
        this.playMatrixBass(oct, time, stepDur * 0.92, bar >= 12 && bar < 20);
      } else if (bs === 'waltz') {
        if (bStep === 0) this.play16BitBass(root, time, stepDur * 3.8);
      } else if (bs === 'walking' && bStep % 4 === 0 && currChord) {
        // Walk along the actual chord tones so Major/Minor 3rds never clash
        const chordBass = [
          root,
          currChord[1] * 0.5,
          currChord[2] * 0.5,
          currChord[1] * 0.5
        ];
        this.play16BitBass(chordBass[Math.floor(bStep / 4)], time, stepDur * 3.6);
      } else if (bs === 'chromatic' && bStep % 2 === 0 && currChord) {
        // Clean spy groove using root, 5th, and chord tones (no harsh b2 clashes)
        const spyPattern = [root, root, currChord[1] * 0.5, currChord[2] * 0.5, root, root, root * 1.5, root * 2];
        this.playMatrixBass(spyPattern[Math.floor(bStep / 2)], time, stepDur * 1.8, bar >= 12 && bar < 20);
      } else if (bs === 'gallop' && bStep % 2 === 0) {
        this.playMatrixBass(bStep === 6 ? root * 1.5 : root, time, stepDur * 1.7, false);
      } else if (bStep % 2 === 0) {
        const note = (bStep === 4 || bStep === 12) ? root * 1.5 : root;
        this.playMatrixBass(note, time, stepDur * 1.85, false);
      }
    }

    // 4. OPTIONAL BRASS STABS (In-key chord voicings — octave up, never shifted a 5th)
    if (cfg.stabs && currChord && ((bar >= 12 && bar < 20 && (bStep === 2 || bStep === 6 || bStep === 9 || bStep === 13)) ||
        (bar >= 28 && bar < 31 && (bStep === 0 || bStep === 8)))) {
      this.play16BitBrassStabs(currChord.slice(0, 3).map(f => f * 2), time, stepDur * 2.2);
    }

    // 5. MELODY ACROSS ALL 5 PHASES
    const melEntry = cfg.melody[s];
    if (melEntry) {
      const freq = Array.isArray(melEntry) ? melEntry[0] : melEntry;
      const durMult = Array.isArray(melEntry) ? melEntry[1] : 3.2;
      const dur = stepDur * durMult;

      if (bar < 4 || bar >= 28) {
        this.playCinematicNote(cfg.leadIntro || 'piano', freq, time, dur, 0.78);
      } else if (bar < 12) {
        this.playCinematicNote(cfg.leadA || 'strings', freq, time, dur, 0.85);
      } else if (bar < 20) {
        this.playCinematicNote(cfg.leadB || 'lead', freq, time, dur, 0.88);
      } else {
        this.playCinematicNote(cfg.leadClimax || 'strings', freq, time, dur * 1.15, 0.95);
        this.playMatrixStrings(freq * 0.5, time, dur, 0.65);
        this.playPianoNote(freq, time, dur * 0.9, 0.82);
      }
    }
  }

  getMovieSuite(stageNum) {
    if (this._movieSuites && this._movieSuites[stageNum]) {
      return this._movieSuites[stageNum];
    }

    // Shared helper to repeat an 8-bar progression cleanly into 32 bars with bridge variation
    const expand32 = (barsA, barsB, barsBridge) => [
      ...barsA.slice(0, 4),
      ...barsA,
      ...barsB,
      ...barsA,
      ...(barsBridge || barsA.slice(0, 4))
    ];

    const F = [174.61, 261.63, 349.23, 440.00], Bb = [174.61, 233.08, 293.66, 349.23];
    const C = [196.00, 261.63, 329.63, 392.00], Dm = [146.83, 220.00, 293.66, 349.23];
    const Gm = [196.00, 233.08, 293.66, 392.00], Em = [164.81, 246.94, 329.63, 392.00];
    const Am = [220.00, 261.63, 329.63, 440.00], B7 = [246.94, 311.13, 369.99, 440.00];
    const G = [196.00, 293.66, 392.00, 493.88], D = [146.83, 220.00, 293.66, 369.99];
    const Fm = [174.61, 207.65, 261.63, 349.23], Db = [138.59, 207.65, 277.18, 349.23];
    const Eb = [155.56, 233.08, 311.13, 392.00], Cm = [130.81, 196.00, 233.08, 311.13];
    const Ab = [207.65, 261.63, 311.13, 415.30], A7 = [220.00, 277.18, 329.63, 392.00];
    const C7 = [130.81, 196.00, 233.08, 329.63], G7 = [196.00, 246.94, 293.66, 349.23];
    const E7 = [164.81, 207.65, 246.94, 293.66];

    this._movieSuites = {
      // STAGE 2: LA DESPENSA DE ESPECIAS -> INDIANA JONES (Raiders March & Marion's Theme)
      2: {
        drumStyle: 'march', bassStyle: 'pulse8', stabs: true,
        leadIntro: 'flute', leadA: 'brass', leadB: 'strings', leadClimax: 'brass',
        chords: expand32([F, Bb, C, F, Dm, Gm, C7, F], [Bb, C, Am, Dm, Gm, C7, F, C7], [Dm, Bb, Gm, C7]),
        bassRoots: expand32([87.31, 116.54, 130.81, 87.31, 73.42, 98.00, 130.81, 87.31], [116.54, 130.81, 110.00, 73.42, 98.00, 130.81, 87.31, 130.81]),
        melody: {
          // Intro (0-3)
          0: 349.23, 8: 440.00, 16: 392.00, 24: 349.23, 32: 293.66, 40: 349.23, 48: 392.00, 56: 523.25,
          // Theme A: Raiders March (4-11)
          64: 329.63, 68: 349.23, 70: 392.00, 72: [523.25, 5], 80: 293.66, 84: 329.63, 86: [349.23, 5],
          96: 392.00, 100: 440.00, 102: 493.88, 104: [698.46, 5], 112: 440.00, 116: 493.88, 118: 523.25, 122: 587.33, 124: 659.25,
          128: 329.63, 132: 349.23, 134: 392.00, 136: [523.25, 5], 144: 587.33, 148: 659.25, 150: [698.46, 5],
          160: 392.00, 164: 392.00, 168: 659.25, 172: 587.33, 176: 523.25, 180: 440.00, 184: [349.23, 6],
          // Section B: Marion's Lyrical Theme (12-19)
          192: 466.16, 198: 523.25, 200: 587.33, 208: 659.25, 214: 587.33, 216: 523.25,
          224: 440.00, 230: 523.25, 232: 698.46, 240: 659.25, 246: 587.33, 248: 523.25,
          256: 466.16, 262: 587.33, 264: 698.46, 272: 783.99, 278: 698.46, 280: 659.25,
          288: 587.33, 294: 523.25, 296: 440.00, 304: 523.25, 312: 587.33,
          // Grand Climax (20-27)
          320: 659.25, 324: 698.46, 326: 783.99, 328: [1046.50, 5], 336: 587.33, 340: 659.25, 342: [698.46, 5],
          352: 783.99, 356: 880.00, 358: 987.77, 360: [1396.91, 5], 368: 880.00, 372: 987.77, 374: 1046.50, 378: 1174.66, 380: 1318.51,
          384: 659.25, 388: 698.46, 390: 783.99, 392: [1046.50, 5], 400: 1174.66, 404: 1318.51, 406: [1396.91, 5],
          416: 783.99, 420: 783.99, 424: 1318.51, 428: 1174.66, 432: 1046.50, 436: 880.00, 440: [698.46, 6],
          // Outro (28-31)
          448: 587.33, 456: 523.25, 464: 466.16, 472: 440.00, 480: 392.00, 488: 349.23, 496: 329.63, 504: 349.23
        }
      },

      // STAGE 4: EL GRAN BISTRÓ GOURMET -> JAMES BOND 007 (Casino Royale / Skyfall)
      4: {
        drumStyle: 'spy', bassStyle: 'chromatic', stabs: true,
        leadIntro: 'piano', leadA: 'brass', leadB: 'strings', leadClimax: 'brass',
        chords: expand32([Em, Em, Am, B7, Em, C, Am, B7], [Am, Dm, G, C, Am, B7, Em, B7], [Em, C, Am, B7]),
        bassRoots: expand32([82.41, 82.41, 110.00, 123.47, 82.41, 65.41, 110.00, 123.47], [110.00, 73.42, 98.00, 65.41, 110.00, 123.47, 82.41, 123.47]),
        melody: {
          0: 329.63, 8: 349.23, 16: 369.99, 24: 349.23, 32: 329.63, 40: 392.00, 48: 493.88, 56: 466.16,
          // Theme A: Iconic 007 Motif (4-11)
          64: 493.88, 68: 523.25, 70: 554.37, 72: 523.25, 76: [493.88, 4],
          80: 493.88, 84: 523.25, 86: 554.37, 88: 523.25, 92: [493.88, 4],
          96: 659.25, 100: [622.25, 4], 104: [587.33, 4], 108: 493.88, 112: 392.00, 116: 369.99, 120: [329.63, 6],
          128: 493.88, 132: 523.25, 134: 554.37, 136: 523.25, 140: [493.88, 4],
          144: 659.25, 148: 783.99, 152: 739.99, 156: 659.25, 160: 587.33, 164: 523.25, 168: 493.88, 176: 440.00, 184: 493.88,
          // Section B: Skyfall Dramatic Strings (12-19)
          192: 440.00, 198: 523.25, 200: 659.25, 208: 587.33, 214: 523.25, 216: 493.88,
          224: 392.00, 230: 493.88, 232: 587.33, 240: 523.25, 248: 440.00,
          256: 523.25, 264: 659.25, 272: 783.99, 280: 739.99, 288: 659.25, 296: 587.33, 304: 493.88,
          // Grand Climax (20-27)
          320: 987.77, 324: 1046.50, 326: 1108.73, 328: 1046.50, 332: [987.77, 4],
          336: 987.77, 340: 1046.50, 342: 1108.73, 344: 1046.50, 348: [987.77, 4],
          352: 1318.51, 356: [1244.51, 4], 360: [1174.66, 4], 364: 987.77, 368: 783.99, 372: 739.99, 376: [659.25, 6],
          384: 659.25, 392: 783.99, 400: 987.77, 408: 1174.66, 416: 1318.51, 424: 1174.66, 432: 987.77, 440: 783.99,
          // Outro (28-31)
          448: 659.25, 456: 587.33, 464: 523.25, 472: 493.88, 480: 440.00, 488: 392.00, 496: 369.99, 504: 329.63
        }
      },

      // STAGE 6: LA ESTACIÓN DE CAFÉ & BARISTA -> LA LA LAND (City of Stars & Jazz Suite)
      6: {
        drumStyle: 'jazz', bassStyle: 'walking', stabs: false,
        leadIntro: 'piano', leadA: 'flute', leadB: 'piano', leadClimax: 'strings',
        chords: expand32([Gm, C7, F, Dm, Bb, C7, Dm, A7], [Bb, C7, Am, Dm, Gm, C7, F, A7], [Dm, Gm, C7, A7]),
        bassRoots: expand32([98.00, 130.81, 87.31, 73.42, 116.54, 130.81, 73.42, 110.00], [116.54, 130.81, 110.00, 73.42, 98.00, 130.81, 87.31, 110.00]),
        melody: {
          0: 293.66, 4: 329.63, 8: 349.23, 12: 440.00, 16: 392.00, 24: 349.23, 32: 329.63, 40: 293.66, 48: 440.00, 56: 392.00,
          // Theme A: City of Stars (4-11)
          64: 293.66, 68: 329.63, 70: 349.23, 72: [440.00, 4], 80: 392.00, 84: 349.23, 88: [329.63, 4],
          96: 293.66, 100: 329.63, 102: 349.23, 104: [523.25, 4], 112: 440.00, 116: 392.00, 120: [349.23, 4],
          128: 466.16, 132: 523.25, 136: 587.33, 144: 523.25, 148: 466.16, 152: 440.00,
          160: 392.00, 164: 440.00, 168: 466.16, 176: 440.00, 180: 392.00, 184: [349.23, 5],
          // Section B: Romantic Jazz Bridge (12-19)
          192: 587.33, 198: 659.25, 200: 698.46, 208: 783.99, 216: 698.46,
          224: 659.25, 232: 587.33, 240: 523.25, 248: 440.00,
          256: 466.16, 264: 523.25, 272: 587.33, 280: 698.46, 288: 659.25, 296: 587.33, 304: 523.25,
          // Grand Climax (20-27)
          320: 587.33, 324: 659.25, 326: 698.46, 328: [880.00, 5], 336: 783.99, 340: 698.46, 344: [659.25, 4],
          352: 587.33, 356: 659.25, 358: 698.46, 360: [1046.50, 5], 368: 880.00, 372: 783.99, 376: [698.46, 4],
          384: 932.33, 392: 1046.50, 400: 880.00, 408: 783.99, 416: 698.46, 424: 659.25, 432: 587.33, 440: 440.00,
          // Outro (28-31)
          448: 349.23, 456: 392.00, 464: 440.00, 472: 392.00, 480: 349.23, 488: 329.63, 496: 293.66
        }
      },

      // STAGE 8: EL ASADOR DEL CASTILLO -> EL SEÑOR DE LOS ANILLOS (Rohan & Gondor)
      8: {
        drumStyle: 'march', bassStyle: 'pulse8', stabs: true,
        leadIntro: 'flute', leadA: 'strings', leadB: 'brass', leadClimax: 'brass',
        chords: expand32([Dm, C, Bb, A7, Dm, F, C, Dm], [Bb, F, C, Dm, Gm, Dm, A7, Dm], [Dm, Bb, Gm, A7]),
        bassRoots: expand32([73.42, 65.41, 116.54, 110.00, 73.42, 87.31, 65.41, 73.42], [116.54, 87.31, 65.41, 73.42, 98.00, 73.42, 110.00, 73.42]),
        melody: {
          0: 293.66, 8: 329.63, 16: 349.23, 24: 392.00, 32: 440.00, 40: 392.00, 48: 349.23, 56: 329.63,
          // Theme A: Noble Rohan (4-11)
          64: 293.66, 68: 329.63, 72: 349.23, 76: 392.00, 80: [440.00, 6], 88: 392.00, 92: 349.23,
          96: 329.63, 100: 349.23, 104: 392.00, 112: [440.00, 5], 120: 523.25, 124: 440.00,
          128: 587.33, 134: 523.25, 136: 440.00, 144: 392.00, 152: 349.23, 160: 329.63, 168: 293.66, 176: 329.63, 184: 277.18,
          // Section B: Fellowship Brass Battle (12-19)
          192: 466.16, 198: 587.33, 200: 698.46, 208: 659.25, 216: 587.33, 224: 523.25, 232: 587.33, 240: 659.25, 248: 587.33,
          256: 783.99, 264: 698.46, 272: 587.33, 280: 523.25, 288: 440.00, 296: 523.25, 304: 587.33, 312: 659.25,
          // Grand Climax (20-27)
          320: 587.33, 324: 659.25, 328: 698.46, 332: 783.99, 336: [880.00, 6], 344: 783.99, 348: 698.46,
          352: 659.25, 356: 698.46, 360: 783.99, 368: [880.00, 5], 376: 1046.50, 380: 880.00,
          384: 1174.66, 392: 1046.50, 400: 880.00, 408: 783.99, 416: 698.46, 424: 659.25, 432: 587.33,
          // Outro (28-31)
          448: 440.00, 456: 392.00, 464: 349.23, 472: 329.63, 480: 293.66, 496: 293.66
        }
      },

      // STAGE 9: EL HORNO DEL DRAGÓN -> CÓMO ENTRENAR A TU DRAGÓN ("Test Drive")
      9: {
        drumStyle: 'epic', bassStyle: 'pulse8', stabs: true,
        leadIntro: 'flute', leadA: 'flute', leadB: 'strings', leadClimax: 'strings',
        chords: expand32([Am, F, C, G, Am, F, Dm, G], [F, G, Am, C, F, G, C, G], [Am, F, Dm, E7]),
        bassRoots: expand32([110.00, 87.31, 130.81, 98.00, 110.00, 87.31, 73.42, 98.00], [87.31, 98.00, 110.00, 130.81, 87.31, 98.00, 130.81, 98.00]),
        melody: {
          0: 440.00, 4: 523.25, 8: 659.25, 16: 587.33, 24: 523.25, 32: 440.00, 40: 523.25, 48: 392.00,
          // Theme A: Flight Ostinato (4-11)
          64: 523.25, 68: 587.33, 72: 659.25, 76: 783.99, 80: [880.00, 4], 88: 783.99, 92: 659.25,
          96: 523.25, 100: 587.33, 104: 659.25, 108: 783.99, 112: [1046.50, 5], 120: 987.77, 124: 783.99,
          128: 880.00, 134: 783.99, 136: 659.25, 144: 587.33, 152: 523.25, 160: 587.33, 168: 659.25, 176: 783.99,
          // Section B: Soaring Over Clouds (12-19)
          192: 698.46, 198: 783.99, 200: 880.00, 208: 987.77, 216: 1046.50,
          224: 987.77, 232: 880.00, 240: 783.99, 248: 659.25,
          256: 698.46, 264: 880.00, 272: 1046.50, 280: 1174.66, 288: 1046.50, 296: 987.77, 304: 783.99,
          // Grand Climax: Test Drive Anthem (20-27)
          320: 523.25, 324: 587.33, 328: 659.25, 332: 783.99, 336: [1046.50, 6], 344: 987.77, 348: 880.00,
          352: 783.99, 356: 880.00, 360: 1046.50, 368: [1174.66, 5], 376: 1046.50, 380: 987.77,
          384: 880.00, 392: 783.99, 400: 698.46, 408: 659.25, 416: 587.33, 424: 659.25, 432: 783.99, 440: 1046.50,
          // Outro (28-31)
          448: 880.00, 456: 783.99, 464: 698.46, 472: 659.25, 480: 587.33, 488: 523.25, 496: 440.00
        }
      },

      // STAGE 10: LA COCINA DE ALTA MAR -> PIRATAS DEL CARIBE ("He's a Pirate")
      10: {
        drumStyle: 'pirate', bassStyle: 'gallop', stabs: true,
        leadIntro: 'strings', leadA: 'strings', leadB: 'brass', leadClimax: 'brass',
        chords: expand32([Dm, Bb, C, Dm, Bb, F, C, Dm], [Gm, Dm, Bb, F, Gm, Dm, A7, Dm], [Dm, Bb, Gm, A7]),
        bassRoots: expand32([73.42, 116.54, 130.81, 73.42, 116.54, 87.31, 130.81, 73.42], [98.00, 73.42, 116.54, 87.31, 98.00, 73.42, 110.00, 73.42]),
        melody: {
          0: 220.00, 4: 261.63, 8: 293.66, 16: 329.63, 24: 349.23, 32: 392.00, 40: 329.63, 48: 293.66, 56: 261.63,
          // Theme A: He's a Pirate Motif (4-11)
          64: 220.00, 66: 261.63, 68: 293.66, 72: 293.66, 76: 293.66, 78: 329.63,
          80: 349.23, 84: 349.23, 88: 349.23, 92: 392.00,
          96: 329.63, 100: 329.63, 104: 293.66, 108: 261.63, 112: 261.63, 116: [293.66, 4],
          128: 220.00, 130: 261.63, 132: 293.66, 136: 293.66, 140: 293.66, 142: 349.23,
          144: 392.00, 148: 392.00, 152: 392.00, 156: 440.00,
          160: 466.16, 164: 466.16, 168: 440.00, 172: 392.00, 176: 440.00, 180: [293.66, 4],
          // Section B: High Seas Adventure (12-19)
          192: 587.33, 196: 659.25, 200: 698.46, 208: 698.46, 212: 783.99, 216: 659.25,
          224: 587.33, 228: 523.25, 232: 587.33, 240: 659.25, 248: 698.46,
          256: 783.99, 264: 880.00, 272: 932.33, 280: 880.00, 288: 783.99, 296: 698.46, 304: 659.25, 312: 554.37,
          // Grand Climax (20-27)
          320: 440.00, 322: 523.25, 324: 587.33, 328: 587.33, 332: 587.33, 334: 659.25,
          336: 698.46, 340: 698.46, 344: 698.46, 348: 783.99,
          352: 659.25, 356: 659.25, 360: 587.33, 364: 523.25, 368: 523.25, 372: [587.33, 4],
          384: 698.46, 388: 783.99, 392: 880.00, 400: 1046.50, 408: 932.33, 416: 880.00, 424: 783.99, 432: 698.46, 440: 587.33,
          // Outro (28-31)
          448: 587.33, 456: 523.25, 464: 466.16, 472: 440.00, 480: 392.00, 488: 349.23, 496: 329.63, 504: 293.66
        }
      },

      // STAGE 11: LA HELADERÍA BAJO CERO -> FROZEN ("Let It Go")
      11: {
        drumStyle: 'frozen', bassStyle: 'pulse8', stabs: false, sparkles: true,
        leadIntro: 'bell', leadA: 'piano', leadB: 'strings', leadClimax: 'strings',
        chords: expand32([Fm, Db, Eb, Cm, Fm, Db, Eb, Cm], [Ab, Eb, Fm, Db, Ab, Eb, Fm, Db], [Fm, Db, Eb, Ab]),
        bassRoots: expand32([87.31, 69.30, 77.78, 130.81, 87.31, 69.30, 77.78, 130.81], [103.83, 77.78, 87.31, 69.30, 103.83, 77.78, 87.31, 69.30]),
        melody: {
          // Intro: Crystalline Ice Bells (0-3)
          0: 698.46, 6: 622.25, 8: 523.25, 16: 554.37, 24: 622.25, 32: 698.46, 40: 830.61, 48: 783.99,
          // Theme A: "The snow glows white..." (4-11)
          64: 349.23, 68: 392.00, 72: [415.30, 4], 80: 311.13, 84: 311.13, 88: [466.16, 4],
          96: 415.30, 100: 349.23, 104: 349.23, 108: 349.23, 112: 349.23, 116: 392.00, 120: 415.30,
          128: 523.25, 134: 466.16, 136: 415.30, 144: 392.00, 148: 415.30, 152: 466.16,
          160: 523.25, 166: 554.37, 168: 622.25, 176: 698.46, 184: 622.25,
          // Section B: Pre-Chorus & "Let It Go" Hook (12-19)
          192: 698.46, 196: 783.99, 200: [830.61, 5], 208: 622.25, 212: 622.25, 216: [932.33, 5],
          224: 830.61, 228: 698.46, 232: 698.46, 240: 783.99, 248: 830.61,
          256: 830.61, 260: 932.33, 264: [1046.50, 5], 272: 932.33, 276: 830.61, 280: 783.99,
          288: 698.46, 294: 622.25, 296: 554.37, 304: 622.25, 312: 698.46,
          // Grand Climax: Soaring Ice Palace (20-27)
          320: 698.46, 324: 783.99, 328: [830.61, 5], 336: 622.25, 340: 1244.51, 344: [1046.50, 5],
          352: 932.33, 356: 830.61, 360: 830.61, 368: 932.33, 376: 1046.50,
          384: 1046.50, 390: 932.33, 392: 830.61, 400: 783.99, 408: 830.61, 416: 932.33, 424: 830.61, 432: 698.46, 440: 622.25,
          // Outro: Ice Crystals fading (28-31)
          448: 554.37, 456: 622.25, 464: 698.46, 472: 830.61, 480: 783.99, 488: 698.46, 496: 622.25
        }
      },

      // STAGE 12: LA PANADERÍA CRUJIENTE -> RATATOUILLE ("Le Festin" Waltz 3/4)
      12: {
        stepsPerBar: 12, drumStyle: 'waltz', bassStyle: 'waltz', stabs: false,
        leadIntro: 'piano', leadA: 'flute', leadB: 'strings', leadClimax: 'strings',
        chords: expand32([Eb, Cm, Ab, Bb, Eb, Gm, Fm, Bb], [Ab, Bb, Gm, Cm, Fm, Bb, Eb, Bb], [Eb, Cm, Ab, Bb]),
        bassRoots: expand32([77.78, 130.81, 103.83, 116.54, 77.78, 98.00, 87.31, 116.54], [103.83, 116.54, 98.00, 130.81, 87.31, 116.54, 77.78, 116.54]),
        melody: {
          // 12 steps per bar -> 32 bars = 384 steps!
          0: 392.00, 4: 466.16, 8: 622.25, 12: 587.33, 16: 523.25, 20: 466.16, 24: 415.30, 32: 392.00, 36: 349.23, 44: 466.16,
          // Theme A: Le Festin Parisian Waltz (bars 4-11 -> steps 48..143)
          48: 392.00, 52: 415.30, 56: 466.16, 60: [622.25, 4], 68: 587.33, 72: 523.25, 76: 466.16, 80: 415.30, 84: [392.00, 4],
          96: 466.16, 100: 523.25, 104: 587.33, 108: [698.46, 4], 116: 622.25, 120: 587.33, 124: 523.25, 128: 466.16, 132: [415.30, 4],
          // Section B (bars 12-19 -> steps 144..239)
          144: 622.25, 148: 698.46, 152: 830.61, 156: [783.99, 4], 164: 698.46, 168: 622.25, 172: 587.33, 176: 523.25, 180: [466.16, 4],
          192: 415.30, 196: 466.16, 200: 523.25, 204: [587.33, 4], 212: 622.25, 216: [698.46, 4], 228: 587.33, 232: 466.16,
          // Grand Climax (bars 20-27 -> steps 240..335)
          240: 783.99, 244: 830.61, 248: 932.33, 252: [1244.51, 5], 260: 1174.66, 264: 1046.50, 268: 932.33, 272: 830.61, 276: [783.99, 5],
          288: 932.33, 292: 1046.50, 296: 1174.66, 300: [1396.91, 5], 308: 1244.51, 312: 1174.66, 316: 1046.50, 320: 932.33, 324: [783.99, 5],
          // Outro (bars 28-31 -> steps 336..383)
          336: 622.25, 344: 587.33, 348: 523.25, 356: 466.16, 360: 415.30, 368: 392.00, 372: 349.23
        }
      },

      // STAGE 13: EL WOK DEL PANDA GOURMET -> KUNG FU PANDA ("Oogway Ascends" & "Hero")
      13: {
        drumStyle: 'taiko', bassStyle: 'pulse8', stabs: true, sparkles: true,
        leadIntro: 'flute', leadA: 'flute', leadB: 'brass', leadClimax: 'strings',
        chords: expand32([Cm, Ab, Bb, Eb, Fm, Cm, G7, Cm], [Ab, Bb, Cm, Eb, Fm, Cm, G7, Cm], [Cm, Ab, Fm, G7]),
        bassRoots: expand32([65.41, 103.83, 116.54, 77.78, 87.31, 65.41, 98.00, 65.41], [103.83, 116.54, 65.41, 77.78, 87.31, 65.41, 98.00, 65.41]),
        melody: {
          0: 392.00, 8: 311.13, 16: 349.23, 24: 392.00, 32: 466.16, 40: 523.25, 48: 466.16, 56: 392.00,
          // Theme A: Oogway Ascends Pentatonic (4-11)
          64: 392.00, 68: 311.13, 72: 349.23, 76: 392.00, 80: [466.16, 5], 88: 523.25, 92: 466.16,
          96: 392.00, 100: 349.23, 104: 311.13, 112: [261.63, 5], 120: 311.13, 124: 349.23,
          128: 392.00, 136: 466.16, 144: 523.25, 152: 622.25, 160: 523.25, 168: 466.16, 176: 392.00, 184: 349.23,
          // Section B: Dragon Warrior Taiko Battle (12-19)
          192: 523.25, 196: 622.25, 200: 698.46, 208: 783.99, 216: 698.46, 224: 622.25, 232: 523.25, 240: 466.16, 248: 523.25,
          256: 698.46, 264: 783.99, 272: 932.33, 280: 783.99, 288: 698.46, 296: 622.25, 304: 523.25,
          // Grand Climax (20-27)
          320: 783.99, 324: 622.25, 328: 698.46, 332: 783.99, 336: [932.33, 5], 344: 1046.50, 348: 932.33,
          352: 783.99, 356: 698.46, 360: 622.25, 368: [523.25, 5], 376: 622.25, 380: 698.46,
          384: 783.99, 392: 932.33, 400: 1046.50, 408: 1244.51, 416: 1046.50, 424: 932.33, 432: 783.99,
          // Outro (28-31)
          448: 622.25, 456: 523.25, 464: 466.16, 472: 392.00, 480: 349.23, 488: 311.13, 496: 261.63
        }
      },

      // STAGE 14: EL COMEDOR CÓSMICO -> TRON: LEGACY ("Derezzed" & "The Son of Flynn" - Daft Punk)
      14: {
        drumStyle: 'tron', bassStyle: 'synth16', stabs: false, sparkles: true,
        leadIntro: 'bell', leadA: 'lead', leadB: 'lead', leadClimax: 'strings',
        chords: expand32([Am, F, C, G, Dm, F, E7, Am], [F, G, Am, C, Dm, F, E7, Am], [Am, F, Dm, E7]),
        bassRoots: expand32([110.00, 87.31, 130.81, 98.00, 73.42, 87.31, 82.41, 110.00], [87.31, 98.00, 110.00, 130.81, 73.42, 87.31, 82.41, 110.00]),
        melody: {
          0: 440.00, 4: 523.25, 8: 659.25, 12: 880.00, 16: 698.46, 20: 523.25, 24: 440.00, 32: 523.25, 40: 659.25, 48: 783.99,
          // Theme A: Derezzed Grid Pulse (4-11)
          64: 440.00, 66: 523.25, 68: 659.25, 70: 880.00, 72: 783.99, 74: 659.25, 76: 587.33, 78: 523.25,
          80: 440.00, 84: 698.46, 88: 659.25, 92: 523.25, 96: 523.25, 100: 783.99, 104: 659.25, 108: 587.33,
          112: 493.88, 116: 587.33, 120: 783.99, 128: 587.33, 132: 698.46, 136: 880.00, 144: 698.46, 152: 659.25, 160: 659.25, 168: 587.33, 176: 523.25, 184: 440.00,
          // Section B: Light Cycle Chase (12-19)
          192: 698.46, 196: 880.00, 200: 1046.50, 208: 987.77, 212: 783.99, 216: 659.25,
          224: 880.00, 228: 987.77, 232: 1046.50, 240: 783.99, 248: 659.25,
          256: 587.33, 260: 698.46, 264: 880.00, 272: 1046.50, 280: 987.77, 288: 830.61, 296: 783.99, 304: 659.25,
          // Grand Climax: Son of Flynn Orchestral Synth (20-27)
          320: 880.00, 328: 1046.50, 336: 1318.51, 344: 1174.66, 352: 1046.50, 360: 987.77, 368: 880.00, 376: 783.99,
          384: 698.46, 392: 880.00, 400: 1046.50, 408: 1174.66, 416: 1318.51, 424: 1174.66, 432: 1046.50, 440: 880.00,
          // Outro (28-31)
          448: 659.25, 456: 587.33, 464: 523.25, 472: 440.00, 480: 523.25, 488: 440.00, 496: 329.63
        }
      },

      // STAGE 15: EL MESÓN JURÁSICO -> JURASSIC PARK ("Theme from Jurassic Park" - John Williams)
      15: {
        drumStyle: 'tribal', bassStyle: 'pulse8', stabs: false, sparkles: true,
        leadIntro: 'piano', leadA: 'brass', leadB: 'flute', leadClimax: 'strings',
        chords: expand32([Bb, Eb, Bb, F, Gm, Eb, Cm, F], [Eb, F, Bb, Gm, Cm, F, Bb, F], [Bb, Eb, Cm, F]),
        bassRoots: expand32([116.54, 77.78, 116.54, 87.31, 98.00, 77.78, 65.41, 87.31], [77.78, 87.31, 116.54, 98.00, 65.41, 87.31, 116.54, 87.31]),
        melody: {
          0: 466.16, 4: 440.00, 8: [466.16, 6], 16: 349.23, 24: 311.13, 32: 466.16, 36: 440.00, 40: [466.16, 6], 48: 349.23, 56: 311.13,
          // Theme A: Majestic Isla Nublar Motif (4-11)
          64: 466.16, 68: 440.00, 72: [466.16, 5], 80: 349.23, 88: 311.13,
          96: 466.16, 100: 440.00, 104: [466.16, 5], 112: 349.23, 120: 311.13,
          128: 466.16, 132: 440.00, 136: 440.00, 140: 466.16, 144: [523.25, 5], 152: 523.25, 156: 587.33,
          160: [622.25, 5], 168: 587.33, 172: 523.25, 176: 466.16, 184: 440.00,
          // Section B: Wonder of the Dinosaurs (12-19)
          192: 622.25, 198: 587.33, 200: 523.25, 208: 466.16, 216: 440.00,
          224: 587.33, 232: 523.25, 240: 466.16, 248: 392.00,
          256: 523.25, 264: 587.33, 272: 622.25, 280: 698.46, 288: 783.99, 296: 698.46, 304: 622.25, 312: 523.25,
          // Grand Climax: John Williams Crescendo (20-27)
          320: 932.33, 324: 880.00, 328: [932.33, 5], 336: 698.46, 344: 622.25,
          352: 932.33, 356: 880.00, 360: [932.33, 5], 368: 698.46, 376: 622.25,
          384: 932.33, 388: 880.00, 392: 880.00, 396: 932.33, 400: [1046.50, 5], 408: 1046.50, 412: 1174.66,
          416: [1244.51, 5], 424: 1174.66, 428: 1046.50, 432: 932.33, 440: 880.00,
          // Outro (28-31)
          448: 698.46, 456: 622.25, 464: 587.33, 472: 523.25, 480: 466.16, 496: 466.16
        }
      },

      // STAGE 16: EL BANQUETE IMPERIAL -> THE AVENGERS ("Main Theme / Portals" - Alan Silvestri)
      16: {
        drumStyle: 'avengers', bassStyle: 'pulse8', stabs: true,
        leadIntro: 'brass', leadA: 'brass', leadB: 'strings', leadClimax: 'brass',
        chords: expand32([Em, C, G, D, Am, Em, C, B7], [C, D, Em, G, Am, Em, C, B7], [Em, C, Am, B7]),
        bassRoots: expand32([82.41, 65.41, 98.00, 73.42, 110.00, 82.41, 65.41, 123.47], [65.41, 73.42, 82.41, 98.00, 110.00, 82.41, 65.41, 123.47]),
        melody: {
          0: 329.63, 16: 392.00, 24: 440.00, 32: 493.88, 48: 440.00, 56: 369.99,
          // Theme A: Avengers Assemble (4-11)
          64: 329.63, 68: 329.63, 72: 329.63, 76: [493.88, 5], 84: 440.00, 88: 392.00, 92: 369.99,
          96: [329.63, 6], 104: 392.00, 108: 440.00, 112: [493.88, 5], 120: 587.33, 124: 523.25,
          128: 493.88, 134: 440.00, 136: 392.00, 144: 329.63, 152: 392.00, 160: 440.00, 168: 493.88, 176: 523.25, 184: 493.88,
          // Section B: Portals Rising (12-19)
          192: 523.25, 200: 587.33, 208: 659.25, 216: 783.99, 224: 739.99, 232: 659.25, 240: 587.33, 248: 493.88,
          256: 440.00, 264: 523.25, 272: 659.25, 280: 783.99, 288: 739.99, 296: 659.25, 304: 622.25,
          // Grand Climax: Finale Heroic Brass (20-27)
          320: 659.25, 324: 659.25, 328: 659.25, 332: [987.77, 5], 340: 880.00, 344: 783.99, 348: 739.99,
          352: [659.25, 6], 360: 783.99, 364: 880.00, 368: [987.77, 5], 376: 1174.66, 380: 1046.50,
          384: 987.77, 392: 1174.66, 400: 1318.51, 408: 1174.66, 416: 987.77, 424: 880.00, 432: 783.99, 440: 739.99,
          // Outro (28-31)
          448: 659.25, 456: 587.33, 464: 523.25, 472: 493.88, 480: 440.00, 488: 392.00, 496: 329.63
        }
      }
    };

    return this._movieSuites[stageNum];
  }

  // =========================================================================
  // GENERAL 16-BIT MULTI-GENRE INSTRUMENT SUITE (STAGES 1, 2, 4-16)
  // Full-body, high-impact arcade instruments
  // =========================================================================

  play16BitLead(freq, time, dur) {
    if (!this.bgmMasterGain || !this.ctx || !freq) return;
    freq = freq * (this.bgmPitchMult || 1);
    try {
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc1.type = 'sawtooth';
      osc2.type = 'square';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 1.005, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(4200, time);
      filter.frequency.exponentialRampToValueAtTime(1600, time + dur * 0.85);

      if (dur > 0.12) {
        const lfo = this.ctx.createOscillator();
        const lfoGain = this.ctx.createGain();
        lfo.frequency.setValueAtTime(6.0, time);
        lfoGain.gain.setValueAtTime(0, time);
        lfoGain.gain.setValueAtTime(freq * 0.018, time + 0.05);

        lfo.connect(lfoGain);
        lfoGain.connect(osc1.frequency);
        lfoGain.connect(osc2.frequency);

        lfo.start(time + 0.04);
        lfo.stop(time + dur);
      }

      const peakGain = 0.18; // Full rich lead
      gain.gain.setValueAtTime(peakGain, time);
      gain.gain.setValueAtTime(peakGain * 0.90, time + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.01, time + dur * 0.95);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmMasterGain);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur);
      osc2.stop(time + dur);
    } catch (e) {}
  }

  play16BitBass(freq, time, dur) {
    if (!this.bgmMasterGain || !this.ctx || !freq) return;
    freq = freq * (this.bgmPitchMult || 1);
    try {
      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      sub.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      sub.frequency.setValueAtTime(freq * 0.5, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, time);
      filter.frequency.exponentialRampToValueAtTime(320, time + dur * 0.8);
      filter.Q.setValueAtTime(3.2, time);

      const peakGain = 0.22; // Solid bass foundation
      gain.gain.setValueAtTime(peakGain, time);
      gain.gain.exponentialRampToValueAtTime(0.01, time + dur * 0.95);

      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmMasterGain);

      osc.start(time);
      sub.start(time);
      osc.stop(time + dur);
      sub.stop(time + dur);
    } catch (e) {}
  }

  play16BitBrassStabs(chordFreqs, time, dur) {
    if (!this.bgmMasterGain || !this.ctx || !chordFreqs) return;
    try {
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, time);
      filter.frequency.exponentialRampToValueAtTime(900, time + dur);
      filter.Q.setValueAtTime(2.0, time);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.16, time); // Full chord presence
      gain.gain.exponentialRampToValueAtTime(0.01, time + dur);
      filter.connect(gain);
      gain.connect(this.bgmMasterGain);

      chordFreqs.forEach((f) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f * (this.bgmPitchMult || 1), time);
        osc.connect(filter);
        osc.start(time);
        osc.stop(time + dur);
      });
    } catch (e) {}
  }

  play16BitArp(freq, time, dur) {
    if (!this.bgmMasterGain || !this.ctx || !freq) return;
    freq = freq * (this.bgmPitchMult || 1);
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      gain.gain.setValueAtTime(0.14, time);
      gain.gain.exponentialRampToValueAtTime(0.005, time + dur);
      osc.connect(gain);
      gain.connect(this.bgmMasterGain);
      osc.start(time);
      osc.stop(time + dur);
    } catch (e) {}
  }

  playBellPluck(freq, time, dur) {
    if (!this.bgmMasterGain || !this.ctx || !freq) return;
    try {
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 2.76, time);

      gain.gain.setValueAtTime(0.16, time);
      gain.gain.exponentialRampToValueAtTime(0.005, time + dur);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.bgmMasterGain);

      osc1.start(time);
      osc2.start(time);
      osc1.stop(time + dur);
      osc2.stop(time + dur);
    } catch (e) {}
  }

  playFluteTone(freq, time, dur) {
    if (!this.bgmMasterGain || !this.ctx || !freq) return;
    try {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, time);

      gain.gain.setValueAtTime(0.04, time);
      gain.gain.linearRampToValueAtTime(0.18, time + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.01, time + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmMasterGain);

      osc.start(time);
      osc.stop(time + dur);
    } catch (e) {}
  }

  play16BitKick(time) {
    if (!this.bgmMasterGain || !this.ctx || this.bgmSuppressKick) return;
    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, time);
      osc.frequency.exponentialRampToValueAtTime(45, time + 0.08);
      gain.gain.setValueAtTime(0.30, time); // Punchy kick
      gain.gain.exponentialRampToValueAtTime(0.005, time + 0.12);
      osc.connect(gain);
      gain.connect(this.bgmMasterGain);
      osc.start(time);
      osc.stop(time + 0.13);
    } catch (e) {}
  }

  play16BitSnare(time) {
    if (!this.bgmMasterGain || !this.ctx || this.bgmSuppressSnare) return;
    try {
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(200, time);
      osc.frequency.exponentialRampToValueAtTime(80, time + 0.06);
      oscGain.gain.setValueAtTime(0.18, time);
      oscGain.gain.exponentialRampToValueAtTime(0.005, time + 0.08);
      osc.connect(oscGain);
      oscGain.connect(this.bgmMasterGain);
      osc.start(time);
      osc.stop(time + 0.09);

      if (this.noiseBuffer) {
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(1600, time);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.20, time); // Snappy snare
        gain.gain.exponentialRampToValueAtTime(0.005, time + 0.12);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.bgmMasterGain);
        noise.start(time);
        noise.stop(time + 0.13);
      }
    } catch (e) {}
  }

  play16BitHiHat(time, accent = false) {
    if (!this.bgmMasterGain || !this.ctx || !this.noiseBuffer) return;
    try {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(8000, time);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(accent ? 0.10 : 0.06, time);
      gain.gain.exponentialRampToValueAtTime(0.005, time + (accent ? 0.06 : 0.035));
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmMasterGain);
      noise.start(time);
      noise.stop(time + 0.07);
    } catch (e) {}
  }

  play16BitCrash(time) {
    if (!this.bgmMasterGain || !this.ctx || !this.noiseBuffer) return;
    try {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(5000, time);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.26, time);
      gain.gain.exponentialRampToValueAtTime(0.005, time + 0.45);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.bgmMasterGain);
      noise.start(time);
      noise.stop(time + 0.48);
    } catch (e) {}
  }

  // =========================================================================
  // SCHEDULER IMPLEMENTATIONS PER STAGE (ZERO SILENCES, CONTINUOUS GROOVE)
  // =========================================================================

  // STAGE 3: HEAVY METAL ROCK (Boss Kiloburner)
  scheduleRockBossStep(step, time, stepDur) {
    const totalSteps = 256; // 16 bars @ 16 steps = 256 steps
    const stepInPattern = step % totalSteps;
    const bar = Math.floor(stepInPattern / 16);
    const stepInBar = stepInPattern % 16;

    // 1. Rock Drums on every step
    this.playRockDrums(stepInBar, bar, time);

    // Power Chords:
    const E5 = [82.41, 123.47, 164.81];
    const G5 = [98.0, 146.83, 196.0];
    const A5 = [110.0, 164.81, 220.0];
    const C5 = [130.81, 196.0, 261.63];
    const D5 = [146.83, 220.0, 293.66];
    const Bb5 = [116.54, 174.61, 233.08];

    // 2. Rhythm Guitar Wall-of-Sound (EVERY single step plays - NO SILENCE)
    let chordToPlay = null;
    let isChug = false;

    if (bar < 4 || (bar >= 8 && bar < 12)) {
      // Verse / Riff Section: Heavy E-minor power chords + continuous driving chugs
      if (stepInBar === 0 || stepInBar === 6) {
        chordToPlay = E5;
      } else if (stepInBar === 8) {
        chordToPlay = G5;
      } else if (stepInBar === 11) {
        chordToPlay = A5;
      } else if (stepInBar === 14) {
        chordToPlay = (bar % 2 === 1) ? D5 : Bb5;
      } else {
        // Relentless 16th-note palm-muted chug
        chordToPlay = [82.41, 123.47];
        isChug = true;
      }
    } else if (bar >= 4 && bar < 8) {
      // Chorus / Driving Chord Changes
      const barChord = [C5, D5, E5, E5][bar - 4];
      if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10) {
        chordToPlay = barChord;
      } else {
        chordToPlay = barChord.slice(0, 2);
        isChug = true;
      }
    } else {
      // Climax Solo 2 Section (Bars 12-15): Hyper-speed riffing
      if (stepInBar === 0) chordToPlay = E5;
      else if (stepInBar === 4) chordToPlay = G5;
      else if (stepInBar === 8) chordToPlay = A5;
      else if (stepInBar === 12) chordToPlay = C5;
      else {
        chordToPlay = [82.41, 123.47];
        isChug = true;
      }
    }

    this.playRockGuitar(chordToPlay, time, isChug ? stepDur * 0.95 : stepDur * 2.5, isChug);

    // 3. Continuous 16th-note Distorted Galloping Bass (Plays on EVERY step!)
    const bassRoot = (bar < 4 || (bar >= 8 && bar < 12))
      ? 41.2
      : (bar < 8 ? [65.41, 73.42, 41.2, 41.2][bar - 4] : [41.2, 49.0, 55.0, 65.41][bar - 12]);
    // Octave gallop pattern on 16th notes
    const bassOctave = (stepInBar % 4 === 2) ? 2 : 1;
    this.playRockBass(bassRoot * bassOctave, time, stepDur * 0.98);

    // 4. Screaming Lead Guitar Solo & Riff Melody (Plays throughout battle!)
    const soloMelody = [
      // Bars 0-3: Heavy Rock Main Riff Hook
      329.63, 0, 329.63, 392.0, 0, 440.0, 0, 466.16, 440.0, 0, 392.0, 0, 329.63, 0, 293.66, 329.63,
      329.63, 0, 329.63, 392.0, 0, 440.0, 0, 587.33, 0, 493.88, 0, 440.0, 392.0, 0, 440.0, 0,
      329.63, 0, 329.63, 392.0, 0, 440.0, 0, 466.16, 440.0, 0, 392.0, 0, 329.63, 0, 293.66, 329.63,
      659.25, 0, 587.33, 0, 493.88, 0, 440.0, 0, 392.0, 440.0, 466.16, 440.0, 392.0, 0, 329.63, 0,

      // Bars 4-7: Searing High Solo 1
      659.25, 659.25, 783.99, 0, 880.0, 880.0, 783.99, 659.25, 0, 587.33, 587.33, 493.88, 0, 587.33, 659.25, 0,
      880.0, 0, 783.99, 880.0, 987.77, 0, 880.0, 783.99, 659.25, 0, 587.33, 493.88, 587.33, 659.25, 783.99, 0,
      1046.5, 0, 987.77, 0, 880.0, 0, 783.99, 0, 659.25, 0, 587.33, 0, 659.25, 783.99, 880.0, 0,
      987.77, 0, 880.0, 0, 783.99, 0, 659.25, 0, 587.33, 493.88, 440.0, 392.0, 440.0, 493.88, 587.33, 659.25,

      // Bars 8-11: Heavy Groove Metal Breakdown
      329.63, 329.63, 0, 329.63, 392.0, 0, 440.0, 0, 493.88, 0, 440.0, 392.0, 329.63, 0, 0, 0,
      329.63, 329.63, 0, 329.63, 392.0, 0, 587.33, 0, 523.25, 0, 440.0, 392.0, 440.0, 0, 0, 0,
      329.63, 329.63, 0, 329.63, 392.0, 0, 440.0, 0, 493.88, 0, 440.0, 392.0, 329.63, 0, 0, 0,
      783.99, 0, 659.25, 0, 587.33, 0, 493.88, 0, 440.0, 392.0, 329.63, 293.66, 329.63, 0, 0, 0,

      // Bars 12-15: Shred Climax
      659.25, 783.99, 880.0, 987.77, 1046.5, 987.77, 880.0, 783.99, 880.0, 987.77, 1046.5, 1174.66, 1318.51, 0, 0, 0,
      1318.51, 0, 1174.66, 0, 1046.5, 0, 987.77, 0, 880.0, 0, 783.99, 0, 659.25, 0, 587.33, 659.25,
      880.0, 0, 783.99, 0, 659.25, 0, 587.33, 0, 493.88, 0, 440.0, 0, 493.88, 587.33, 659.25, 783.99,
      880.0, 0, 783.99, 0, 659.25, 0, 587.33, 0, 493.88, 440.0, 392.0, 329.63, 329.63, 329.63, 329.63, 0
    ];
    const note = soloMelody[stepInPattern];
    if (note && note > 0) {
      this.playRockSolo(note, time, stepDur * 2.2);
    }
  }

  // STAGE 1: LA COCINA CLÁSICA (Concert Piano Ballad with Emotional Chorus - Tempo 100)
  scheduleStage1Step(step, time, stepDur) {
    const s = step % 256;              // 16 bars @ 16 steps = 256 steps
    const bar = Math.floor(s / 16);    // 0..15 (0..7: Verso, 8..15: Estribillo)
    const bStep = s % 16;              // 0..15

    // Harmonic Piano Chords (Gentle mid-register, no sub-bass rumble)
    // Verso: C -> Am -> F -> G -> C -> Em -> Dm -> G
    // Estribillo: F -> G -> Em -> Am -> Dm -> G -> C -> C
    const leftHandProgression = [
      // Bars 0-7: VERSO
      [130.81, 196.00, 261.63, 329.63], // C:  C3, G3, C4, E4
      [220.00, 261.63, 329.63, 440.00], // Am: A3, C4, E4, A4
      [174.61, 261.63, 349.23, 440.00], // F:  F3, C4, F4, A4
      [196.00, 246.94, 293.66, 392.00], // G:  G3, B3, D4, G4
      [130.81, 196.00, 261.63, 329.63], // C:  C3, G3, C4, E4
      [164.81, 246.94, 329.63, 392.00], // Em: E3, B3, E4, G4
      [146.83, 220.00, 293.66, 349.23], // Dm: D3, A3, D4, F4
      [196.00, 246.94, 293.66, 392.00], // G:  G3, B3, D4, G4

      // Bars 8-15: ESTRIBILLO (Chorus)
      [174.61, 261.63, 349.23, 440.00], // F:  F3, C4, F4, A4
      [196.00, 246.94, 293.66, 392.00], // G:  G3, B3, D4, G4
      [164.81, 246.94, 329.63, 392.00], // Em: E3, B3, E4, G4
      [220.00, 261.63, 329.63, 440.00], // Am: A3, C4, E4, A4
      [146.83, 220.00, 293.66, 349.23], // Dm: D3, A3, D4, F4
      [196.00, 246.94, 293.66, 392.00], // G:  G3, B3, D4, G4
      [130.81, 196.00, 261.63, 329.63], // C:  C3, G3, C4, E4
      [130.81, 196.00, 261.63, 523.25]  // C:  C3, G3, C4, C5 (Full warm resolution)
    ];

    const currentChord = leftHandProgression[bar];

    // Left hand: Flowing acoustic piano arpeggio on 8th notes
    if (bStep % 2 === 0) {
      const noteIdx = Math.floor(bStep / 2) % currentChord.length;
      const noteDur = (bStep === 0 || bStep === 8) ? stepDur * 3.8 : stepDur * 2.2;
      const velocity = (bStep === 0 || bStep === 8) ? 0.75 : 0.58;
      this.playPianoNote(currentChord[noteIdx], time, noteDur, velocity);
    }

    // Right hand: Expressive Piano Melody with Verse & Chorus (Estribillo)
    const melody = [
      // Bar 0 (C)
      659.25, 0, 783.99, 0, 659.25, 0, 587.33, 0, 523.25, 0, 587.33, 0, 659.25, 0, 0, 0,
      // Bar 1 (Am)
      880.00, 0, 783.99, 0, 659.25, 0, 523.25, 0, 587.33, 0, 0, 0, 659.25, 0, 0, 0,
      // Bar 2 (F)
      698.46, 0, 659.25, 0, 587.33, 0, 523.25, 0, 440.00, 0, 523.25, 0, 587.33, 0, 0, 0,
      // Bar 3 (G)
      783.99, 0, 0, 0, 659.25, 0, 587.33, 0, 523.25, 0, 493.88, 0, 523.25, 0, 0, 0,

      // Bar 4 (C)
      659.25, 0, 783.99, 0, 880.00, 0, 783.99, 0, 659.25, 0, 587.33, 0, 523.25, 0, 0, 0,
      // Bar 5 (Em)
      659.25, 0, 783.99, 0, 987.77, 0, 880.00, 0, 783.99, 0, 0, 0, 659.25, 0, 0, 0,
      // Bar 6 (Dm)
      587.33, 0, 659.25, 0, 698.46, 0, 783.99, 0, 880.00, 0, 783.99, 0, 698.46, 0, 0, 0,
      // Bar 7 (G turnaround into Chorus)
      783.99, 0, 880.00, 0, 987.77, 0, 0, 0, 1046.50, 0, 987.77, 0, 783.99, 0, 0, 0,

      // =====================================
      // BARS 8-15: ESTRIBILLO (CHORUS)
      // =====================================
      // Bar 8 (F - Chorus Theme)
      880.00, 0, 1046.50, 0, 987.77, 0, 880.00, 0, 783.99, 0, 880.00, 0, 1046.50, 0, 0, 0,
      // Bar 9 (G)
      987.77, 0, 783.99, 0, 880.00, 0, 987.77, 0, 1046.50, 0, 0, 0, 987.77, 0, 0, 0,
      // Bar 10 (Em)
      783.99, 0, 987.77, 0, 880.00, 0, 783.99, 0, 659.25, 0, 783.99, 0, 880.00, 0, 0, 0,
      // Bar 11 (Am - Emotional Climax)
      880.00, 0, 1046.50, 0, 1174.66, 0, 1046.50, 0, 880.00, 0, 0, 0, 783.99, 0, 0, 0,

      // Bar 12 (Dm)
      698.46, 0, 880.00, 0, 783.99, 0, 698.46, 0, 659.25, 0, 0, 0, 587.33, 0, 0, 0,
      // Bar 13 (G)
      783.99, 0, 880.00, 0, 783.99, 0, 659.25, 0, 587.33, 0, 0, 0, 493.88, 0, 0, 0,
      // Bar 14 (C)
      523.25, 0, 659.25, 0, 783.99, 0, 0, 0, 1046.50, 0, 0, 0, 783.99, 0, 0, 0,
      // Bar 15 (C - Warm Peaceful Close)
      659.25, 0, 587.33, 0, 523.25, 0, 0, 0, 523.25, 0, 0, 0, 0, 0, 0, 0
    ];

    const note = melody[s];
    if (note && note > 0) {
      const isChorus = bar >= 8;
      const velocity = isChorus ? 0.90 : 0.80;
      const dur = (s % 4 === 0) ? stepDur * 3.4 : stepDur * 2.2;
      this.playPianoNote(note, time, dur, velocity);
    }
  }

  // STAGE 2: LA DESPENSA DE ESPECIAS -> INDIANA JONES SUITE (32 Bars)
  scheduleStage2Step(step, time, stepDur) {
    this.playCinematicSuite(step, time, stepDur, this.getMovieSuite(2));
  }

  // STAGE 4: EL GRAN BISTRÓ GOURMET -> JAMES BOND 007 SUITE (32 Bars)
  scheduleStage4Step(step, time, stepDur) {
    this.playCinematicSuite(step, time, stepDur, this.getMovieSuite(4));
  }

  // STAGE 5: LA MARISQUERÍA DEL PULPO - "THE MATRIX SUITE" (Clubbed to Death & Spybreak!)
  // Full 32-Bar Cinematic Breakbeat & Orchestral Cyber-Suite (512 steps, ~76 seconds non-repeating loop)
  // - Phase 1 (Bars 0-3):   Digital Code Rain & Atmospheric Mystery (Piano + High Code Plucks)
  // - Phase 2 (Bars 4-11):  "Clubbed to Death" Theme (Big Beat Drums, Matrix Strings & Melodic Piano)
  // - Phase 3 (Bars 12-19): "Spybreak!" Lobby Shootout (Pumping Acid Bass, Rapid Synth Lead & Don Davis Brass Stabs)
  // - Phase 4 (Bars 20-27): Grand Climax (Full Orchestral Octaves, Power Chords & Drum Inversions)
  // - Phase 5 (Bars 28-31): Code Rain Deconstruction & Don Davis Polytonal Brass Bridge
  scheduleStage5Step(step, time, stepDur) {
    const s = step % 512;              // Full 32-bar cycle (512 steps)
    const bar = Math.floor(s / 16);    // 0..31
    const bStep = s % 16;              // 0..15

    // =========================================================================
    // 1. DRUMS & PERCUSSION (Big Beat / Trip-Hop / Cyber Action)
    // =========================================================================
    if (bar >= 4 && bar < 28) {
      if (bar < 12) {
        // Phase 2: Clubbed to Death Breakbeat
        if (bStep === 0 && bar === 4) this.play16BitCrash(time);
        if (bStep === 0 || bStep === 7 || bStep === 10) this.playRockKick(time);
        if (bStep === 4 || bStep === 12) this.playRockSnare(time);
        else if (bStep === 15 && bar % 2 === 1) this.playRockSnare(time); // Ghost snare
        this.playRockHiHat(time, bStep % 2 === 1);
        if (bar === 11 && bStep >= 12) this.playRockSnare(time); // Pre-drop snare roll
      } else if (bar < 20) {
        // Phase 3: Spybreak! Fast Heavy Breakbeat
        if (bStep === 0 && bar === 12) this.play16BitCrash(time);
        if (bStep === 0 || bStep === 3 || bStep === 6 || bStep === 8 || bStep === 10 || bStep === 14) {
          this.playRockKick(time);
        }
        if (bStep === 4 || bStep === 12) this.playRockSnare(time);
        else if (bStep === 15) this.playRockSnare(time);
        this.playRockHiHat(time, true);
        if (bar === 19 && bStep >= 10 && bStep % 2 === 0) this.playRockSnare(time);
      } else {
        // Phase 4: Epic Climax Drums
        if (bStep === 0 && (bar === 20 || bar === 24)) this.play16BitCrash(time);
        if (bStep === 0 || bStep === 6 || bStep === 8 || bStep === 10) this.playRockKick(time);
        if (bStep === 4 || bStep === 12 || bStep === 14) this.playRockSnare(time);
        this.playRockHiHat(time, bStep % 2 === 1);
      }
    } else {
      // Atmospheric Rain / Bridge Drums (Bars 0-3 and 28-31)
      if (bar === 3 && (bStep === 12 || bStep === 14)) this.playRockSnare(time);
      if (bar >= 28 && (bStep === 0 || bStep === 8)) this.playRockKick(time);
      if (bar >= 28) this.playRockHiHat(time, bStep % 4 === 2);
    }

    // =========================================================================
    // 2. GREEN DIGITAL RAIN / CYBER BELLS (Falling Code)
    // =========================================================================
    if (bar < 4 || bar >= 28) {
      // Trickling high frequencies like green matrix glyphs cascading down
      const rainPatterns = {
        0: [0, 1760.0, 0, 1479.98, 0, 1174.66, 0, 880.0],
        1: [0, 1864.66, 0, 1396.91, 0, 1174.66, 0, 932.33],
        2: [0, 1567.98, 0, 1174.66, 0, 932.33, 0, 783.99],
        3: [0, 1760.0, 0, 1318.51, 0, 1108.73, 0, 880.0]
      };
      const rainIdx = (bar < 4) ? (bar % 4) : ((bar - 28) % 4);
      const rainNotes = rainPatterns[rainIdx];
      if (rainNotes && bStep % 2 === 0) {
        const note = rainNotes[Math.floor(bStep / 2)];
        if (note > 0) this.playBellPluck(note, time, stepDur * 1.5);
      }
    }

    // =========================================================================
    // 3. BASSLINE
    // =========================================================================
    if (bar >= 4 && bar < 12) {
      // Clubbed to Death: Driving Dm -> Bb -> Gm -> A7 bassline
      const bassProg = [
        [146.83, 146.83, 146.83, 174.61, 146.83, 146.83, 220.0, 174.61], // Bar 4 (Dm)
        [116.54, 116.54, 116.54, 146.83, 116.54, 116.54, 174.61, 146.83], // Bar 5 (Bb)
        [98.00,  98.00,  98.00,  116.54, 98.00,  98.00,  146.83, 116.54], // Bar 6 (Gm)
        [110.00, 110.00, 110.00, 138.59, 110.00, 110.00, 164.81, 138.59], // Bar 7 (A7)
        [146.83, 146.83, 146.83, 174.61, 146.83, 146.83, 220.0, 174.61], // Bar 8 (Dm)
        [116.54, 116.54, 116.54, 146.83, 116.54, 116.54, 174.61, 146.83], // Bar 9 (Bb)
        [98.00,  98.00,  98.00,  116.54, 98.00,  98.00,  146.83, 116.54], // Bar 10 (Gm)
        [110.00, 138.59, 164.81, 196.00, 220.00, 277.18, 329.63, 440.00]  // Bar 11 (A build)
      ];
      if (bStep % 2 === 0) {
        const p = bassProg[bar - 4];
        this.playMatrixBass(p[Math.floor(bStep / 2)], time, stepDur * 1.8, false);
      }
    } else if (bar >= 12 && bar < 20) {
      // Spybreak! Acid 303 Espionage Riff in D
      const spyBass = [73.42, 73.42, 87.31, 98.0, 103.83, 110.0, 87.31, 73.42]; // D, D, F, G, G#, A, F, D
      if (bStep % 2 === 0) {
        this.playMatrixBass(spyBass[Math.floor(bStep / 2)], time, stepDur * 1.6, true);
      }
    } else if (bar >= 20 && bar < 28) {
      // Climax: Power Root Bass
      const climaxBassRoots = [146.83, 116.54, 98.00, 110.00, 146.83, 116.54, 98.00, 110.00];
      if (bStep % 2 === 0) {
        const root = climaxBassRoots[bar - 20];
        const octave = (bStep === 4 || bStep === 12) ? root * 2 : root;
        this.playMatrixBass(octave, time, stepDur * 1.9, false);
      }
    }

    // =========================================================================
    // 4. PIANO & ORCHESTRAL HARMONY CHORDS
    // =========================================================================
    const matrixChords = {
      0:  [146.83, 220.0, 293.66, 349.23], // Dm
      1:  [146.83, 233.08, 293.66, 349.23], // Bb/D
      2:  [146.83, 196.0, 233.08, 293.66], // Gm/D
      3:  [138.59, 220.0, 277.18, 329.63], // A7
      4:  [146.83, 220.0, 293.66, 349.23], // Dm
      5:  [116.54, 233.08, 293.66, 349.23], // Bb
      6:  [98.00,  196.0, 233.08, 293.66], // Gm
      7:  [110.00, 220.0, 277.18, 329.63], // A7
      8:  [146.83, 220.0, 293.66, 349.23], // Dm
      9:  [116.54, 233.08, 293.66, 349.23], // Bb
      10: [98.00,  196.0, 233.08, 293.66], // Gm
      11: [110.00, 220.0, 277.18, 329.63], // A7
      20: [146.83, 293.66, 349.23, 440.00, 587.33], // Dm Power
      21: [116.54, 233.08, 293.66, 349.23, 466.16], // Bb Power
      22: [98.00,  196.00, 233.08, 293.66, 392.00], // Gm Power
      23: [110.00, 220.00, 277.18, 329.63, 440.00], // A7 Power
      24: [146.83, 293.66, 349.23, 440.00, 587.33], // Dm
      25: [116.54, 233.08, 293.66, 349.23, 466.16], // Bb
      26: [98.00,  196.00, 233.08, 293.66, 392.00], // Gm
      27: [110.00, 220.00, 277.18, 329.63, 440.00]  // A7
    };

    if (matrixChords[bar]) {
      // Intro: Slow piano chords on beats 1 and 3
      if (bar < 4 && (bStep === 0 || bStep === 8)) {
        this.playPianoChord(matrixChords[bar], time, stepDur * 7.5, 0.70);
      }
      // Climax: Massive layered power chords on beats 1 and 3
      else if (bar >= 20 && bar < 28 && (bStep === 0 || bStep === 8)) {
        this.playPianoChord(matrixChords[bar], time, stepDur * 6.5, 0.88);
      }
    }

    // =========================================================================
    // 5. BRASS STABS & POLYTONAL SWELLS (Don Davis & Spybreak)
    // =========================================================================
    if (bar >= 12 && bar < 20) {
      // Spybreak Brass Stabs on offbeat syncopations (steps 2, 6, 9, 13)
      if (bStep === 2 || bStep === 6 || bStep === 9 || bStep === 13) {
        const brassStabs = [
          [293.66, 349.23, 440.00], // Dm stab (bar 12)
          [349.23, 440.00, 523.25], // F stab (bar 13)
          [392.00, 466.16, 587.33], // Gm stab (bar 14)
          [392.00, 466.16, 587.33], // Gm stab (bar 15)
          [293.66, 349.23, 440.00], // Dm stab (bar 16)
          [349.23, 440.00, 523.25], // F stab (bar 17)
          [466.16, 587.33, 698.46], // Bb stab (bar 18)
          [440.00, 554.37, 659.25]  // A major fanfare stab (bar 19)
        ];
        this.play16BitBrassStabs(brassStabs[bar - 12], time, stepDur * 2.5);
      }
    } else if (bar >= 28 && bar < 31) {
      // Consonance Horn Swells
      if (bStep === 0 || bStep === 8) {
        const polytonalHorns = [
          [293.66, 349.23, 440.00], // Dm (bar 28)
          [233.08, 293.66, 349.23], // Bb (bar 29)
          [277.18, 329.63, 440.00]  // A7 tension (bar 30)
        ];
        this.play16BitBrassStabs(polytonalHorns[bar - 28], time, stepDur * 6.5);
      }
    }

    // =========================================================================
    // 6. MELODIC LEAD & MATRIX STRINGS (Clubbed to Death & Spybreak Themes)
    // =========================================================================
    // Bars 4-11: CLUBBED TO DEATH - Main Theme
    if (bar >= 4 && bar < 12) {
      const ctdMelody = {
        // Bar 4 (Dm)
        64: 293.66, 68: 349.23, 70: 392.00, 72: 440.00, 76: 587.33,
        // Bar 5 (Bb)
        80: 523.25, 84: 466.16, 88: 440.00, 92: 392.00,
        // Bar 6 (Gm)
        96: 349.23, 100: 392.00, 102: 440.00, 104: 392.00, 108: 349.23,
        // Bar 7 (A7)
        112: 329.63, 118: 277.18, 120: 293.66, 124: 329.63,
        // Bar 8 (Dm)
        128: 587.33, 132: 698.46, 134: 659.25, 136: 587.33, 140: 523.25,
        // Bar 9 (Bb)
        144: 466.16, 148: 440.00, 152: 392.00, 156: 349.23,
        // Bar 10 (Gm)
        160: 392.00, 164: 440.00, 166: 466.16, 168: 440.00, 172: 392.00,
        // Bar 11 (A7)
        176: 440.00, 180: 493.88, 182: 554.37, 184: 587.33, 188: 659.25
      };
      const note = ctdMelody[s];
      if (note) {
        this.playMatrixStrings(note, time, stepDur * 3.6, 0.82);
        this.playPianoNote(note, time, stepDur * 2.8, 0.78);
      }
    }
    // Bars 12-19: SPYBREAK! - Espionage Action Synth Lead
    else if (bar >= 12 && bar < 20) {
      const spyMelody = {
        // Bars 12-13 (Dm)
        192: 440.00, 196: 523.25, 200: 587.33, 204: 698.46,
        208: 587.33, 212: 523.25, 216: 440.00,
        // Bars 14-15 (Gm / G#dim)
        224: 587.33, 228: 698.46, 232: 830.61, 236: 880.00,
        240: 783.99, 244: 698.46, 248: 587.33,
        // Bars 16-17 (Dm / F)
        256: 698.46, 260: 880.00, 264: 1046.50, 268: 1174.66,
        272: 1046.50, 276: 880.00, 280: 698.46,
        // Bars 18-19 (Bb / A)
        288: 830.61, 292: 880.00, 296: 932.33, 300: 880.00,
        304: 830.61, 308: 783.99, 312: 698.46, 316: 659.25
      };
      const note = spyMelody[s];
      if (note) {
        this.play16BitLead(note, time, stepDur * 2.8);
      }
    }
    // Bars 20-27: GRAND CLIMAX - Full Orchestral Octaves of Clubbed to Death
    else if (bar >= 20 && bar < 28) {
      const climaxMelody = {
        // Bar 20 (Dm)
        320: 587.33, 324: 698.46, 326: 783.99, 328: 880.00, 332: 1174.66,
        // Bar 21 (Bb)
        336: 1046.50, 340: 932.33, 344: 880.00, 348: 783.99,
        // Bar 22 (Gm)
        352: 698.46, 356: 783.99, 358: 880.00, 360: 783.99, 364: 698.46,
        // Bar 23 (A7)
        368: 659.25, 374: 554.37, 376: 587.33, 380: 659.25,
        // Bar 24 (Dm)
        384: 1174.66, 388: 1046.50, 390: 932.33, 392: 880.00, 396: 932.33,
        // Bar 25 (Bb)
        400: 1046.50, 404: 880.00, 408: 783.99, 412: 698.46,
        // Bar 26 (Gm)
        416: 783.99, 420: 880.00, 422: 932.33, 424: 880.00, 428: 783.99,
        // Bar 27 (A7)
        432: 698.46, 436: 659.25, 440: 587.33, 444: 554.37
      };
      const note = climaxMelody[s];
      if (note) {
        // Soaring Strings
        this.playMatrixStrings(note, time, stepDur * 3.8, 0.95);
        // Octave reinforcement
        if (note >= 587.33) {
          this.playMatrixStrings(note * 0.5, time, stepDur * 3.5, 0.70);
        }
        // Piano strike
        this.playPianoNote(note, time, stepDur * 2.8, 0.85);
      }
    }
  }

  // STAGE 6: LA ESTACIÓN DE CAFÉ & BARISTA -> LA LA LAND JAZZ SUITE (32 Bars)
  scheduleStage6Step(step, time, stepDur) {
    this.playCinematicSuite(step, time, stepDur, this.getMovieSuite(6));
  }

  // STAGE 7: LA PASTELERÍA FELINA (Sweet Confectionery Piano Romance with Chorus - Tempo 100)
  scheduleStage7Step(step, time, stepDur) {
    const s = step % 256;              // 16 bars @ 16 steps = 256 steps
    const bar = Math.floor(s / 16);    // 0..15 (0..7: Verso, 8..15: Estribillo)
    const bStep = s % 16;              // 0..15

    // Harmonic Piano Chords (F Major / D Minor pastry romance - gentle mid-register, no sub-bass)
    // Verso: F -> Dm -> Bb -> C -> F -> Dm -> Gm -> C7
    // Estribillo: Bb -> C -> Am -> Dm -> Gm -> C -> F -> F
    const leftHandProgression = [
      // Bars 0-7: VERSO
      [174.61, 261.63, 349.23, 440.00], // F:   F3, C4, F4, A4
      [146.83, 220.00, 293.66, 349.23], // Dm:  D3, A3, D4, F4
      [174.61, 233.08, 293.66, 349.23], // Bb:  F3, Bb3, D4, F4
      [130.81, 196.00, 261.63, 329.63], // C:   C3, G3, C4, E4
      [174.61, 261.63, 349.23, 440.00], // F:   F3, C4, F4, A4
      [146.83, 220.00, 293.66, 349.23], // Dm:  D3, A3, D4, F4
      [196.00, 233.08, 293.66, 392.00], // Gm:  G3, Bb3, D4, G4
      [130.81, 196.00, 233.08, 329.63], // C7:  C3, G3, Bb3, E4

      // Bars 8-15: ESTRIBILLO (Chorus)
      [174.61, 233.08, 349.23, 466.16], // Bb:  F3, Bb3, F4, Bb4
      [196.00, 261.63, 329.63, 523.25], // C:   G3, C4, E4, C5
      [220.00, 261.63, 329.63, 440.00], // Am:  A3, C4, E4, A4
      [146.83, 220.00, 293.66, 349.23], // Dm:  D3, A3, D4, F4
      [196.00, 233.08, 293.66, 392.00], // Gm:  G3, Bb3, D4, G4
      [196.00, 261.63, 329.63, 523.25], // C:   G3, C4, E4, C5
      [174.61, 261.63, 349.23, 440.00], // F:   F3, C4, F4, A4
      [174.61, 261.63, 349.23, 523.25]  // F:   F3, C4, F4, C5 (Tender resolution)
    ];

    const currentChord = leftHandProgression[bar];

    // Left hand: Flowing 8th-note pastry arpeggios
    if (bStep % 2 === 0) {
      const noteIdx = Math.floor(bStep / 2) % currentChord.length;
      const noteDur = (bStep === 0 || bStep === 8) ? stepDur * 3.6 : stepDur * 2.2;
      const velocity = (bStep === 0 || bStep === 8) ? 0.72 : 0.54;
      this.playPianoNote(currentChord[noteIdx], time, noteDur, velocity);
    }

    // Right hand: Expressive Parisian melody with Verse & Chorus (Estribillo)
    const melody = [
      // Bar 0 (F)
      440.00, 0, 523.25, 0, 698.46, 0, 659.25, 0, 587.33, 0, 523.25, 0, 440.00, 0, 0, 0,
      // Bar 1 (Dm)
      349.23, 0, 440.00, 0, 587.33, 0, 523.25, 0, 440.00, 0, 0, 0, 392.00, 0, 0, 0,
      // Bar 2 (Bb)
      293.66, 0, 349.23, 0, 466.16, 0, 440.00, 0, 392.00, 0, 349.23, 0, 392.00, 0, 0, 0,
      // Bar 3 (C)
      392.00, 0, 440.00, 0, 466.16, 0, 523.25, 0, 587.33, 0, 0, 0, 523.25, 0, 0, 0,

      // Bar 4 (F)
      523.25, 0, 587.33, 0, 698.46, 0, 783.99, 0, 880.00, 0, 783.99, 0, 698.46, 0, 0, 0,
      // Bar 5 (Dm)
      880.00, 0, 783.99, 0, 698.46, 0, 587.33, 0, 523.25, 0, 0, 0, 440.00, 0, 0, 0,
      // Bar 6 (Gm)
      392.00, 0, 466.16, 0, 587.33, 0, 698.46, 0, 659.25, 0, 587.33, 0, 523.25, 0, 0, 0,
      // Bar 7 (C7 turnaround into Chorus)
      783.99, 0, 698.46, 0, 659.25, 0, 783.99, 0, 880.00, 0, 0, 0, 932.33, 0, 0, 0,

      // =====================================
      // BARS 8-15: ESTRIBILLO (CHORUS)
      // =====================================
      // Bar 8 (Bb - Soaring Romance)
      880.00, 0, 932.33, 0, 1046.50, 0, 932.33, 0, 880.00, 0, 783.99, 0, 698.46, 0, 0, 0,
      // Bar 9 (C)
      783.99, 0, 880.00, 0, 932.33, 0, 880.00, 0, 783.99, 0, 659.25, 0, 587.33, 0, 0, 0,
      // Bar 10 (Am)
      698.46, 0, 783.99, 0, 880.00, 0, 783.99, 0, 698.46, 0, 659.25, 0, 587.33, 0, 0, 0,
      // Bar 11 (Dm)
      587.33, 0, 698.46, 0, 880.00, 0, 698.46, 0, 587.33, 0, 0, 0, 523.25, 0, 0, 0,

      // Bar 12 (Gm)
      783.99, 0, 880.00, 0, 932.33, 0, 880.00, 0, 783.99, 0, 698.46, 0, 587.33, 0, 0, 0,
      // Bar 13 (C)
      783.99, 0, 1046.50, 0, 932.33, 0, 880.00, 0, 783.99, 0, 0, 0, 659.25, 0, 0, 0,
      // Bar 14 (F)
      698.46, 0, 880.00, 0, 1046.50, 0, 0, 0, 880.00, 0, 0, 0, 698.46, 0, 0, 0,
      // Bar 15 (F - Tender Pastry Resolution)
      698.46, 0, 523.25, 0, 440.00, 0, 0, 0, 349.23, 0, 0, 0, 0, 0, 0, 0
    ];

    const note = melody[s];
    if (note && note > 0) {
      const isChorus = bar >= 8;
      const velocity = isChorus ? 0.90 : 0.80;
      const dur = (s % 4 === 0) ? stepDur * 3.4 : stepDur * 2.2;
      this.playPianoNote(note, time, dur, velocity);
    }
  }

  // STAGE 8: EL ASADOR DEL CASTILLO -> EL SEÑOR DE LOS ANILLOS SUITE (32 Bars)
  scheduleStage8Step(step, time, stepDur) {
    this.playCinematicSuite(step, time, stepDur, this.getMovieSuite(8));
  }

  // STAGE 9: EL HORNO DEL DRAGÓN -> CÓMO ENTRENAR A TU DRAGÓN SUITE (32 Bars)
  scheduleStage9Step(step, time, stepDur) {
    this.playCinematicSuite(step, time, stepDur, this.getMovieSuite(9));
  }

  // STAGE 10: LA COCINA DE ALTA MAR -> PIRATAS DEL CARIBE SUITE (32 Bars)
  scheduleStage10Step(step, time, stepDur) {
    this.playCinematicSuite(step, time, stepDur, this.getMovieSuite(10));
  }

  // STAGE 11: LA HELADERÍA BAJO CERO -> FROZEN ("LET IT GO") SUITE (32 Bars)
  scheduleStage11Step(step, time, stepDur) {
    this.playCinematicSuite(step, time, stepDur, this.getMovieSuite(11));
  }

  // STAGE 12: LA PANADERÍA CRUJIENTE -> RATATOUILLE ("LE FESTIN" 3/4) SUITE (32 Bars)
  scheduleStage12Step(step, time, stepDur) {
    this.playCinematicSuite(step, time, stepDur, this.getMovieSuite(12));
  }

  // STAGE 13: EL WOK DEL PANDA GOURMET -> KUNG FU PANDA SUITE (32 Bars)
  scheduleStage13Step(step, time, stepDur) {
    this.playCinematicSuite(step, time, stepDur, this.getMovieSuite(13));
  }

  // STAGE 14: EL COMEDOR CÓSMICO -> TRON: LEGACY SUITE (32 Bars)
  scheduleStage14Step(step, time, stepDur) {
    this.playCinematicSuite(step, time, stepDur, this.getMovieSuite(14));
  }

  // STAGE 15: EL MESÓN JURÁSICO -> JURASSIC PARK SUITE (32 Bars)
  scheduleStage15Step(step, time, stepDur) {
    this.playCinematicSuite(step, time, stepDur, this.getMovieSuite(15));
  }

  // STAGE 16: EL BANQUETE IMPERIAL -> THE AVENGERS SUITE (32 Bars)
  scheduleStage16Step(step, time, stepDur) {
    this.playCinematicSuite(step, time, stepDur, this.getMovieSuite(16));
  }

  // =========================================================================
  // STRUCTURED SONG ARRANGEMENT (INICIO -> VERSO -> ESTRIBILLO -> PUENTE)
  // Wraps Boss Rock Stage 3; all other stages use self-contained suites
  // =========================================================================

  applySongArrangement(stageNum, step, time) {
    const s = step % 512;
    const bar = Math.floor(s / 16); // 0..31
    const bStep = s % 16;           // 0..15

    this.bgmPitchMult = 1.0;
    this.bgmSuppressKick = false;
    this.bgmSuppressSnare = false;

    // Only Stage 3 (Boss Rock) uses the automatic arrangement wrapper
    if (stageNum !== 3) {
      return;
    }

    if (bar < 4) {
      // INICIO (Intro): melodic/harmonic intro before full drums enter
      if (bar < 2) {
        this.bgmSuppressKick = true;
        this.bgmSuppressSnare = true;
      } else if (bar === 2) {
        this.bgmSuppressSnare = true;
      } else if (bar === 3 && (bStep === 12 || bStep === 14)) {
        if (stageNum === 3) this.playRockSnare(time);
        else this.play16BitSnare(time);
      }
    } else if (bar < 12) {
      // VERSO: original stage arrangement
      if (bar === 4 && bStep === 0) {
        this.play16BitCrash(time);
      }
    } else if (bar < 24) {
      // ESTRIBILLO (Chorus): full energy with phrase crash accents
      if (bar % 4 === 0 && bStep === 0) {
        this.play16BitCrash(time);
      }
    } else {
      // PUENTE (Bridge): harmonic modulation (+5 semitones -> +7 turnaround)
      if (bar < 28) {
        this.bgmPitchMult = 1.33484; // +5 semitones (IV)
        if (bStep !== 0 && bStep !== 8) {
          this.bgmSuppressKick = true; // Half-time groove break
        }
      } else {
        this.bgmPitchMult = 1.49831; // +7 semitones (V turnaround)
        if (bar === 31 && (bStep === 8 || bStep === 10 || bStep === 12 || bStep === 14)) {
          if (stageNum === 3) this.playRockSnare(time);
          else this.play16BitSnare(time);
        }
      }
    }
  }

  // Master Step Scheduler dispatching to each stage's original track
  scheduleStageStep(stageNum, step, time, stepDur) {
    this.applySongArrangement(stageNum, step, time);
    switch (stageNum) {
      case 1:  return this.scheduleStage1Step(step, time, stepDur);
      case 2:  return this.scheduleStage2Step(step, time, stepDur);
      case 3:  return this.scheduleRockBossStep(step, time, stepDur); // KILOBURNER BOSS HEAVY METAL!
      case 4:  return this.scheduleStage4Step(step, time, stepDur);
      case 5:  return this.scheduleStage5Step(step, time, stepDur);
      case 6:  return this.scheduleStage6Step(step, time, stepDur);
      case 7:  return this.scheduleStage7Step(step, time, stepDur);
      case 8:  return this.scheduleStage8Step(step, time, stepDur);
      case 9:  return this.scheduleStage9Step(step, time, stepDur);
      case 10: return this.scheduleStage10Step(step, time, stepDur);
      case 11: return this.scheduleStage11Step(step, time, stepDur);
      case 12: return this.scheduleStage12Step(step, time, stepDur);
      case 13: return this.scheduleStage13Step(step, time, stepDur);
      case 14: return this.scheduleStage14Step(step, time, stepDur);
      case 15: return this.scheduleStage15Step(step, time, stepDur);
      case 16: return this.scheduleStage16Step(step, time, stepDur);
      case 17: return this.scheduleStage14Step(step, time, stepDur);
      default: return this.scheduleStage1Step(step, time, stepDur);
    }
  }

  // =========================================================================
  // BGM LIFECYCLE MANAGEMENT
  // =========================================================================

  startBGM(stageNumber = 1) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    this.stopBGM();
    this.bgmPlaying = true;
    this.bgmStep = 0;
    this.nextStepTime = this.ctx.currentTime + 0.05;
    this.currentBgmStage = Number(stageNumber) || 1;

    this.bgmMasterGain = this.ctx.createGain();
    // Loud, punchy arcade master levels (0.75 for Boss Rock, 0.68 for other stages)
    this.bgmMasterGain.gain.setValueAtTime(this.currentBgmStage === 3 ? 0.75 : 0.68, this.ctx.currentTime);
    this.bgmMasterGain.connect(this.ctx.destination);

    // Original Tempo definition per stage
    const STAGE_TEMPOS = {
      1: 100,  // Concert Piano Ballad with Chorus (Tempo 100)
      2: 126,  // Indiana Jones (Raiders March Suite)
      3: 172,  // KILOBURNER BOSS HEAVY METAL / HARD ROCK
      4: 118,  // James Bond 007 (Casino Royale / Skyfall Suite)
      5: 102,  // The Matrix Suite (Clubbed to Death & Spybreak Breakbeat)
      6: 112,  // La La Land (City of Stars & Jazz Suite)
      7: 100,  // Confectionery Piano Romance with Chorus (Tempo 100)
      8: 124,  // El Señor de los Anillos (Rohan & Gondor Suite)
      9: 132,  // Cómo Entrenar a tu Dragón ("Test Drive" Suite)
      10: 138, // Piratas del Caribe ("He's a Pirate" Suite)
      11: 122, // Frozen ("Let It Go" Ice Palace Suite)
      12: 136, // Ratatouille ("Le Festin" 3/4 Waltz Suite)
      13: 116, // Kung Fu Panda ("Oogway Ascends" & "Hero" Suite)
      14: 126, // TRON: Legacy ("Derezzed" & "The Son of Flynn" Suite)
      15: 112, // Jurassic Park ("Main Theme" Suite)
      16: 112, // The Avengers ("Main Theme / Portals" Suite)
      17: 126  // Hangar Industrial (TRON Synth Suite)
    };

    const bpm = STAGE_TEMPOS[this.currentBgmStage] || 150;
    const stepDuration = 60 / (bpm * 4); // 16th-note duration

    const scheduler = () => {
      if (!this.bgmPlaying || this.muted || !this.ctx) return;
      // Resynchronize immediately if time fell behind (e.g. tab switch or phone resume)
      if (this.nextStepTime < this.ctx.currentTime) {
        this.nextStepTime = this.ctx.currentTime + 0.02;
      }
      while (this.nextStepTime < this.ctx.currentTime + 0.16) {
        this.scheduleStageStep(this.currentBgmStage, this.bgmStep, this.nextStepTime, stepDuration);
        this.nextStepTime += stepDuration;
        this.bgmStep = (this.bgmStep + 1) % 1536; // LCM of 512, 256, and 384
      }
    };

    scheduler();
    this.bgmTimer = setInterval(scheduler, 32);
  }

  stopBGM() {
    this.bgmPlaying = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.bgmMasterGain && this.ctx) {
      try {
        this.bgmMasterGain.gain.setValueAtTime(0, this.ctx.currentTime);
        this.bgmMasterGain.disconnect();
      } catch (e) {}
      this.bgmMasterGain = null;
    }
  }
}

window.soundManager = new SoundManager();

// Global unlock listener ensuring audio starts on first user touch anywhere
const unlockAudioOnUserAction = () => {
  if (window.soundManager) {
    window.soundManager.init();
    window.soundManager.resume();
  }
};
['click', 'touchstart', 'touchend', 'pointerdown', 'keydown'].forEach(evt => {
  window.addEventListener(evt, unlockAudioOnUserAction, { passive: true });
});
