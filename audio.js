/* ==========================================================================
   心灵穹顶 · THE SPIRITUAL DOME
   Procedural Web Audio API Ethereal Soundscape Engine (Zero external MP3s!)
   - Mode 'zen' (Intro / Cover / Pray): 深谷颂钵与水滴 (Valley Singing Bowl & Water Drops)
   - Mode 'dawn' (Gratitude): 晨曦破晓与轻柔竖琴 (Morning Dawn & Soft Harp)
   ========================================================================== */

class SpiritualAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.delayNode = null;
    this.feedbackGain = null;
    this.wetGain = null;
    this.breezeNode = null;
    this.breezeGain = null;

    this.enabled = false;
    this.mode = 'zen'; // 'zen' | 'dawn'
    this.schedulerTimer = null;
    this.stepIndex = 0;

    // Pentatonic frequencies for ethereal resonance
    this.bowlFreqs = [174.61, 196.0, 220.0, 261.63, 293.66]; // F3, G3, A3, C4, D4
    this.dropFreqs = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]; // C5 major pentatonic
    this.harpFreqs = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0]; // D major pentatonic
  }

  _initContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(this.ctx.destination);

    // Algorithmic ethereal shimmer echo / reverb bus
    this.delayNode = this.ctx.createDelay(2.0);
    this.delayNode.delayTime.value = 0.58;

    this.feedbackGain = this.ctx.createGain();
    this.feedbackGain.gain.value = 0.44;

    const dampFilter = this.ctx.createBiquadFilter();
    dampFilter.type = 'lowpass';
    dampFilter.frequency.value = 2600;

    this.wetGain = this.ctx.createGain();
    this.wetGain.gain.value = 0.36;

    this.delayNode.connect(dampFilter);
    dampFilter.connect(this.feedbackGain);
    this.feedbackGain.connect(this.delayNode);
    dampFilter.connect(this.wetGain);
    this.wetGain.connect(this.masterGain);

    this._setupAmbientBreeze();
  }

  _setupAmbientBreeze() {
    if (!this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Soft pink-ish filtered noise for distant valley air
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.16;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.7;

    this.breezeGain = this.ctx.createGain();
    this.breezeGain.gain.value = 0.04;

    noise.connect(filter);
    filter.connect(this.breezeGain);
    this.breezeGain.connect(this.masterGain);
    noise.start();
    this.breezeNode = noise;
  }

  enable() {
    this._initContext();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    this.enabled = true;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.32, now, 0.8);

    this._startScheduler();
    return true;
  }

  disable() {
    this.enabled = false;
    if (this.schedulerTimer) {
      clearTimeout(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.45);
    }
  }

  toggle() {
    if (this.enabled) {
      this.disable();
    } else {
      this.enable();
    }
    return this.enabled;
  }

  setMode(newMode) {
    if (newMode !== 'zen' && newMode !== 'dawn') return;
    const changed = this.mode !== newMode;
    this.mode = newMode;

    if (this.enabled && changed) {
      // Gentle transitional note when entering the new sanctuary
      if (this.schedulerTimer) {
        clearTimeout(this.schedulerTimer);
        this.schedulerTimer = null;
      }
      if (this.mode === 'dawn') {
        this._playWarmPad(293.66, 6.5, 0.07);
        this._playHarpNote(587.33, 0.12);
      } else {
        this._playSingingBowl(220.0, 7.5, 0.12);
      }
      this._startScheduler();
    }
  }

  _startScheduler() {
    if (!this.enabled || !this.ctx) return;
    if (this.schedulerTimer) {
      clearTimeout(this.schedulerTimer);
      this.schedulerTimer = null;
    }

    const tick = () => {
      if (!this.enabled || !this.ctx) return;
      this.stepIndex += 1;

      if (this.mode === 'zen') {
        // Deep valley singing bowl + occasional crystalline water drop
        if (this.stepIndex % 2 === 1) {
          const bowlFreq = this.bowlFreqs[Math.floor(Math.random() * this.bowlFreqs.length)];
          this._playSingingBowl(bowlFreq, 7.5 + Math.random() * 2.5, 0.11);
        }
        if (Math.random() < 0.72) {
          const dropDelay = 600 + Math.random() * 1400;
          setTimeout(() => {
            if (this.enabled && this.mode === 'zen') {
              const dropFreq = this.dropFreqs[Math.floor(Math.random() * this.dropFreqs.length)];
              this._playWaterDrop(dropFreq, 0.065);
            }
          }, dropDelay);
        }
        this.schedulerTimer = setTimeout(tick, 3400 + Math.random() * 1800);
      } else {
        // Morning dawn warm pad + delicate harp arpeggio
        if (this.stepIndex % 3 === 1) {
          const roots = [293.66, 220.0, 246.94, 196.0]; // D, A, B, G
          const root = roots[Math.floor(Math.random() * roots.length)];
          this._playWarmPad(root, 7.0, 0.065);
        }
        const notesCount = 2 + Math.floor(Math.random() * 3);
        const startIdx = Math.floor(Math.random() * (this.harpFreqs.length - notesCount));
        for (let i = 0; i < notesCount; i++) {
          const freq = this.harpFreqs[startIdx + i];
          setTimeout(() => {
            if (this.enabled && this.mode === 'dawn') {
              this._playHarpNote(freq, 0.095);
            }
          }, i * 320 + Math.random() * 90);
        }
        this.schedulerTimer = setTimeout(tick, 2700 + Math.random() * 1400);
      }
    };

    // Trigger immediate gentle sound so user hears feedback right away
    if (this.mode === 'zen') {
      this._playSingingBowl(220.0, 7.2, 0.12);
    } else {
      this._playWarmPad(293.66, 6.5, 0.07);
      this._playHarpNote(587.33, 0.10);
    }

    this.schedulerTimer = setTimeout(tick, 2800);
  }

  _playSingingBowl(freq, duration = 7.0, peak = 0.12) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Fundamental + harmonic overtones with slight beating detune (Tibetan bowl signature)
    const partials = [
      { mult: 1, gain: 1.0, detune: 0 },
      { mult: 1, gain: 0.65, detune: 1.8 },
      { mult: 2.756, gain: 0.24, detune: -1.2 },
      { mult: 5.404, gain: 0.08, detune: 2.0 }
    ];

    partials.forEach((p) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * p.mult, now);
      osc.detune.setValueAtTime(p.detune, now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak * p.gain, now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(g);
      g.connect(this.masterGain);
      g.connect(this.delayNode);

      osc.start(now);
      osc.stop(now + duration + 0.1);
    });
  }

  _playWaterDrop(freq, peak = 0.07) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.92, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.07);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);

    osc.connect(g);
    g.connect(this.masterGain);
    g.connect(this.delayNode);

    osc.start(now);
    osc.stop(now + 0.7);
  }

  _playWarmPad(freq, duration = 6.5, peak = 0.065) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const intervals = [1, 1.5, 2]; // Root, 5th, octave

    intervals.forEach((mult, idx) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * mult, now);

      filter.type = 'lowpass';
      filter.frequency.value = 950;

      const amp = peak * (idx === 0 ? 1 : 0.45);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp, now + 1.8);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      g.connect(this.delayNode);

      osc.start(now);
      osc.stop(now + duration + 0.15);
    });
  }

  _playHarpNote(freq, peak = 0.095) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3200, now);
    filter.frequency.exponentialRampToValueAtTime(700, now + 2.2);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    g.connect(this.delayNode);

    osc.start(now);
    osc.stop(now + 2.7);
  }

  playRitualAscension(type = 'pray') {
    if (!this.enabled || !this.ctx) return;
    const notes =
      type === 'gratitude'
        ? [293.66, 369.99, 440.0, 587.33, 739.99, 880.0] // Radiant D major dawn bloom
        : [261.63, 329.63, 392.0, 523.25, 659.25];       // Serene C major crystal rise

    notes.forEach((freq, i) => {
      setTimeout(() => {
        if (!this.enabled) return;
        if (type === 'gratitude') {
          this._playHarpNote(freq, 0.12);
        } else {
          this._playSingingBowl(freq, 4.5, 0.085);
        }
      }, i * 240);
    });
  }

  playLetterChime() {
    if (!this.enabled || !this.ctx) return;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      setTimeout(() => this._playHarpNote(freq, 0.09), i * 160);
    });
  }
}

window.spiritualAudio = new SpiritualAudioEngine();
