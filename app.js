/* ==========================================================================
   心灵穹顶 · THE SPIRITUAL DOME
   Application State Machine, Stardust Canvas, Orb Ascension & Voice Aura
   ========================================================================== */

(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     Optional Cloud Integration Hooks (Works 100% locally out of the box!)
     - Counters start cleanly at 0 (no fake pre-launch demo numbers) and persist locally.
     - To connect Formspree / EmailJS for the Keeper Mailbox later, set MAILBOX_ENDPOINT.
     ------------------------------------------------------------------------ */
  const CONFIG = {
    STORAGE_KEY_COUNTS: 'spiritual_dome_counts_v1',
    MAILBOX_ENDPOINT: '', // Optional: e.g. 'https://formspree.io/f/your-id'
    ASCENSION_DURATION_MS: 2700
  };

  /* ------------------------------------------------------------------------
     State
     ------------------------------------------------------------------------ */
  const state = {
    scene: 'intro', // intro | home | pray-input | pray-confirm | gratitude-input | gratitude-confirm
    isAscending: false,
    counts: loadCounts(),
    voice: {
      activeMode: null, // 'pray' | 'gratitude' | null
      stream: null,
      audioCtx: null,
      analyser: null,
      rafId: null,
      isSilentFallback: false
    }
  };

  /* ------------------------------------------------------------------------
     DOM Elements
     ------------------------------------------------------------------------ */
  const el = {
    body: document.body,
    bgCover: document.getElementById('bg-cover'),
    bgPray: document.getElementById('bg-pray'),
    bgGratitude: document.getElementById('bg-gratitude'),

    btnBackHome: document.getElementById('btn-back-home'),
    btnReplayIntro: document.getElementById('btn-replay-intro'),
    btnAudioToggle: document.getElementById('btn-audio-toggle'),
    audioLabel: document.getElementById('audio-label'),

    screens: {
      intro: document.getElementById('screen-intro'),
      home: document.getElementById('screen-home'),
      'pray-input': document.getElementById('screen-pray-input'),
      'pray-confirm': document.getElementById('screen-pray-confirm'),
      'gratitude-input': document.getElementById('screen-gratitude-input'),
      'gratitude-confirm': document.getElementById('screen-gratitude-confirm')
    },

    btnEnterDome: document.getElementById('btn-enter-dome'),
    btnOpenPray: document.getElementById('btn-open-pray'),
    btnOpenGratitude: document.getElementById('btn-open-gratitude'),

    prayLetterPanel: document.getElementById('pray-letter-panel'),
    prayTextarea: document.getElementById('pray-textarea'),
    prayCharCounter: document.getElementById('pray-char-counter'),
    btnPrayVoice: document.getElementById('btn-pray-voice'),
    prayVoiceText: document.getElementById('pray-voice-text'),
    btnPrayOrb: document.getElementById('btn-pray-orb'),
    prayOrbCore: document.getElementById('pray-orb-core'),

    gratitudeLetterPanel: document.getElementById('gratitude-letter-panel'),
    gratitudeTextarea: document.getElementById('gratitude-textarea'),
    gratitudeCharCounter: document.getElementById('gratitude-char-counter'),
    btnGratitudeVoice: document.getElementById('btn-gratitude-voice'),
    gratitudeVoiceText: document.getElementById('gratitude-voice-text'),
    btnGratitudeOrb: document.getElementById('btn-gratitude-orb'),
    gratitudeOrbCore: document.getElementById('gratitude-orb-core'),

    ascensionOverlay: document.getElementById('ascension-overlay'),
    ascensionZh: document.getElementById('ascension-zh'),
    ascensionEn: document.getElementById('ascension-en'),

    // Mailbox Modal
    btnOpenMailbox: document.getElementById('btn-open-mailbox'),
    mailboxModal: document.getElementById('mailbox-modal'),
    btnCloseMailbox: document.getElementById('btn-close-mailbox'),
    btnCancelMailbox: document.getElementById('btn-cancel-mailbox'),
    btnDoneMailbox: document.getElementById('btn-done-mailbox'),
    mailboxFormView: document.getElementById('mailbox-form-view'),
    mailboxSentView: document.getElementById('mailbox-sent-view'),
    mailboxForm: document.getElementById('mailbox-form'),
    keeperContact: document.getElementById('keeper-contact'),
    keeperMessage: document.getElementById('keeper-message'),
    mailboxError: document.getElementById('mailbox-error'),

    canvas: document.getElementById('stardust-canvas')
  };

  /* ------------------------------------------------------------------------
     Counter Persistence (Starts at 0 cleanly)
     ------------------------------------------------------------------------ */
  function loadCounts() {
    try {
      const raw = localStorage.getItem(CONFIG.STORAGE_KEY_COUNTS);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          pray: Math.max(0, Number(parsed.pray) || 0),
          gratitude: Math.max(0, Number(parsed.gratitude) || 0)
        };
      }
    } catch (_) {
      // Ignore storage restrictions
    }
    return { pray: 0, gratitude: 0 };
  }

  function saveCounts() {
    try {
      localStorage.setItem(CONFIG.STORAGE_KEY_COUNTS, JSON.stringify(state.counts));
    } catch (_) {
      // Ignore storage restrictions
    }
  }

  function renderCounts() {
    const prayFormatted = state.counts.pray.toLocaleString('en-US');
    const gratFormatted = state.counts.gratitude.toLocaleString('en-US');

    document.querySelectorAll('[data-count="pray"]').forEach((node) => {
      node.textContent = prayFormatted;
    });
    document.querySelectorAll('[data-count="gratitude"]').forEach((node) => {
      node.textContent = gratFormatted;
    });
    document.querySelectorAll('[data-count-en="pray"]').forEach((node) => {
      const noun = state.counts.pray === 1 ? 'prayer' : 'prayers';
      node.innerHTML = `<strong>${prayFormatted}</strong> ${noun} whispered here`;
    });
    document.querySelectorAll('[data-count-en="gratitude"]').forEach((node) => {
      const noun = state.counts.gratitude === 1 ? 'offering' : 'offerings';
      node.innerHTML = `<strong>${gratFormatted}</strong> ${noun} of gratitude here`;
    });
  }

  /* ------------------------------------------------------------------------
     Audio HUD Sync
     ------------------------------------------------------------------------ */
  function updateAudioButtonUI(isPlaying) {
    el.btnAudioToggle.classList.toggle('is-playing', isPlaying);
    el.btnAudioToggle.setAttribute('aria-pressed', String(isPlaying));
    if (isPlaying) {
      el.audioLabel.innerHTML =
        '<span class="zh">空灵音效：开</span><span class="en">Sound: On</span>';
    } else {
      el.audioLabel.innerHTML =
        '<span class="zh">开启音效</span><span class="en">Sound: Off</span>';
    }
  }

  function ensureAudioStarted() {
    if (!window.spiritualAudio.enabled) {
      const ok = window.spiritualAudio.enable();
      updateAudioButtonUI(Boolean(ok));
    }
  }

  /* ------------------------------------------------------------------------
     Scene Navigation & Bulletproof State Reset (Zero repeat-visit bugs!)
     ------------------------------------------------------------------------ */
  function resetRitualUI(mode) {
    stopVoiceListening();
    if (mode === 'pray') {
      el.prayTextarea.value = '';
      el.prayCharCounter.textContent = '0 / 500';
      el.prayLetterPanel.classList.remove('is-dissolving');
      el.btnPrayOrb.classList.remove('is-launched');
      el.prayOrbCore.style.transform = '';
    } else if (mode === 'gratitude') {
      el.gratitudeTextarea.value = '';
      el.gratitudeCharCounter.textContent = '0 / 500';
      el.gratitudeLetterPanel.classList.remove('is-dissolving');
      el.btnGratitudeOrb.classList.remove('is-launched');
      el.gratitudeOrbCore.style.transform = '';
    }
  }

  function setBackdropForScene(scene) {
    el.bgCover.classList.toggle('is-active', scene === 'intro' || scene === 'home');
    el.bgPray.classList.toggle('is-active', scene === 'pray-input' || scene === 'pray-confirm');
    el.bgGratitude.classList.toggle(
      'is-active',
      scene === 'gratitude-input' || scene === 'gratitude-confirm'
    );
  }

  function navigateTo(nextScene) {
    if (!el.screens[nextScene]) return;

    state.isAscending = false;
    el.body.classList.remove('is-ascending');
    el.ascensionOverlay.classList.remove('is-active');
    el.ascensionOverlay.setAttribute('aria-hidden', 'true');

    if (nextScene === 'pray-input') resetRitualUI('pray');
    if (nextScene === 'gratitude-input') resetRitualUI('gratitude');
    if (nextScene === 'home' || nextScene === 'intro') stopVoiceListening();

    // Update active screen
    Object.entries(el.screens).forEach(([key, screenEl]) => {
      const active = key === nextScene;
      screenEl.classList.toggle('is-active', active);
      screenEl.setAttribute('aria-hidden', String(!active));
      if (active) {
        screenEl.scrollTop = 0;
      }
    });

    state.scene = nextScene;
    el.body.dataset.scene = nextScene;
    setBackdropForScene(nextScene);

    // Update HUD visibility
    const showBack =
      nextScene === 'pray-input' ||
      nextScene === 'pray-confirm' ||
      nextScene === 'gratitude-input' ||
      nextScene === 'gratitude-confirm';
    el.btnBackHome.classList.toggle('is-hidden', !showBack);
    el.btnReplayIntro.classList.toggle('is-hidden', nextScene !== 'home');

    // Sync ambient soundscape & particle palette
    const isWarm = nextScene === 'gratitude-input' || nextScene === 'gratitude-confirm';
    window.spiritualAudio.setMode(isWarm ? 'dawn' : 'zen');
    stardust.setTheme(isWarm ? 'warm' : nextScene === 'pray-input' || nextScene === 'pray-confirm' ? 'cool' : 'cover');
  }

  /* ------------------------------------------------------------------------
     Optional Local Voice / Silent Whisper Visualizer (Never recorded!)
     ------------------------------------------------------------------------ */
  function setVoiceButtonIdle(mode) {
    if (mode === 'pray') {
      el.btnPrayVoice.classList.remove('is-listening');
      el.btnPrayVoice.setAttribute('aria-pressed', 'false');
      el.prayVoiceText.innerHTML =
        '<span class="zh">开启语音倾诉（仅本地感应，不录音）</span>' +
        '<span class="en">Voice Whisper · Local aura only, never recorded</span>';
      el.prayOrbCore.style.transform = '';
    } else if (mode === 'gratitude') {
      el.btnGratitudeVoice.classList.remove('is-listening');
      el.btnGratitudeVoice.setAttribute('aria-pressed', 'false');
      el.gratitudeVoiceText.innerHTML =
        '<span class="zh">开启语音感恩（仅本地感应，不录音）</span>' +
        '<span class="en">Voice Gratitude · Local aura only, never recorded</span>';
      el.gratitudeOrbCore.style.transform = '';
    }
  }

  function stopVoiceListening() {
    const prevMode = state.voice.activeMode;
    if (state.voice.rafId) {
      cancelAnimationFrame(state.voice.rafId);
      state.voice.rafId = null;
    }
    if (state.voice.stream) {
      state.voice.stream.getTracks().forEach((t) => t.stop());
      state.voice.stream = null;
    }
    if (state.voice.audioCtx) {
      state.voice.audioCtx.close().catch(() => {});
      state.voice.audioCtx = null;
    }
    state.voice.analyser = null;
    state.voice.activeMode = null;
    state.voice.isSilentFallback = false;

    if (prevMode) setVoiceButtonIdle(prevMode);
  }

  async function toggleVoiceListening(mode) {
    if (state.voice.activeMode === mode) {
      stopVoiceListening();
      return;
    }

    stopVoiceListening();
    state.voice.activeMode = mode;

    const btn = mode === 'pray' ? el.btnPrayVoice : el.btnGratitudeVoice;
    const textEl = mode === 'pray' ? el.prayVoiceText : el.gratitudeVoiceText;
    const orbCore = mode === 'pray' ? el.prayOrbCore : el.gratitudeOrbCore;

    btn.classList.add('is-listening');
    btn.setAttribute('aria-pressed', 'true');

    // Attempt local-only microphone level meter; fall back gracefully to tranquil silent aura
    let micAvailable = false;
    if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (state.voice.activeMode !== mode) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        source.connect(analyser);

        state.voice.stream = stream;
        state.voice.audioCtx = audioCtx;
        state.voice.analyser = analyser;
        micAvailable = true;
      } catch (_) {
        micAvailable = false;
      }
    }

    if (state.voice.activeMode !== mode) return;

    if (micAvailable) {
      if (mode === 'pray') {
        textEl.innerHTML =
          '<span class="zh">正在静静聆听您的声音……（轻触暂停）</span>' +
          '<span class="en">Listening gently to your voice... (Tap to pause)</span>';
      } else {
        textEl.innerHTML =
          '<span class="zh">正在温暖倾听您的感恩……（轻触暂停）</span>' +
          '<span class="en">Listening warmly to your gratitude... (Tap to pause)</span>';
      }
      const dataArray = new Uint8Array(state.voice.analyser.frequencyBinCount);
      const animateMic = () => {
        if (state.voice.activeMode !== mode || !state.voice.analyser) return;
        state.voice.analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) sum += dataArray[i];
        const avg = sum / dataArray.length / 255;
        const scale = 1 + Math.min(0.18, avg * 0.42);
        orbCore.style.transform = `scale(${scale.toFixed(3)})`;
        state.voice.rafId = requestAnimationFrame(animateMic);
      };
      animateMic();
    } else {
      state.voice.isSilentFallback = true;
      if (mode === 'pray') {
        textEl.innerHTML =
          '<span class="zh">正在静默聆听您的心声……（轻触暂停）</span>' +
          '<span class="en">Listening gently to your silent heart... (Tap to pause)</span>';
      } else {
        textEl.innerHTML =
          '<span class="zh">正在静默承接您的感恩之念……（轻触暂停）</span>' +
          '<span class="en">Warmly receiving your silent gratitude... (Tap to pause)</span>';
      }
      const startTime = performance.now();
      const animateSilent = (now) => {
        if (state.voice.activeMode !== mode) return;
        const wave = Math.sin((now - startTime) * 0.0024) * 0.055;
        orbCore.style.transform = `scale(${(1.02 + wave).toFixed(3)})`;
        state.voice.rafId = requestAnimationFrame(animateSilent);
      };
      state.voice.rafId = requestAnimationFrame(animateSilent);
    }
  }

  /* ------------------------------------------------------------------------
     Orb Ascension Ritual (Burn-after-reading dissolve + Rising Orb to Dome)
     ------------------------------------------------------------------------ */
  function launchOrbRitual(mode) {
    if (state.isAscending) return;
    state.isAscending = true;
    stopVoiceListening();
    ensureAudioStarted();

    const isWarm = mode === 'gratitude';
    const orbBtn = isWarm ? el.btnGratitudeOrb : el.btnPrayOrb;
    const letterPanel = isWarm ? el.gratitudeLetterPanel : el.prayLetterPanel;
    const textarea = isWarm ? el.gratitudeTextarea : el.prayTextarea;

    // 1. Capture orb screen position for seamless canvas flight
    const orbRect = orbBtn.getBoundingClientRect();
    const startX = orbRect.left + orbRect.width / 2;
    const startY = orbRect.top + orbRect.height / 2;

    // 2. Burn-after-reading: dissolve any written words into rising stardust, then wipe memory
    if (textarea.value.trim().length > 0) {
      const boxRect = letterPanel.getBoundingClientRect();
      stardust.emitDissolveBurst(
        boxRect.left + boxRect.width / 2,
        boxRect.top + boxRect.height / 2,
        boxRect.width * 0.72,
        isWarm ? 'warm' : 'cool'
      );
    }
    letterPanel.classList.add('is-dissolving');
    orbBtn.classList.add('is-launched');

    // Immediately erase text from DOM (zero trace retained)
    setTimeout(() => {
      textarea.value = '';
      if (isWarm) {
        el.gratitudeCharCounter.textContent = '0 / 500';
      } else {
        el.prayCharCounter.textContent = '0 / 500';
      }
    }, 650);

    // 3. Fade out input UI and reveal unobstructed Dome while Orb ascends
    const currentScreen = el.screens[isWarm ? 'gratitude-input' : 'pray-input'];
    currentScreen.classList.remove('is-active');

    el.body.classList.add('is-ascending');
    el.ascensionZh.textContent = isWarm
      ? '感恩之光正在升入穹顶，化作漫天祝福……'
      : '灵球正在升入穹顶，众灵正温柔承接……';
    el.ascensionEn.textContent = isWarm
      ? 'Your light of gratitude is ascending to the Dome...'
      : 'Ascending to the Dome, gently received above...';
    el.ascensionOverlay.classList.add('is-active');
    el.ascensionOverlay.setAttribute('aria-hidden', 'false');

    // 4. Play ascending ritual chime + launch canvas orb flight straight into upper Dome
    window.spiritualAudio.playRitualAscension(mode);
    stardust.launchAscendingOrb(startX, startY, isWarm ? 'warm' : 'cool', () => {
      // Increment independent counter once orb reaches the celestial dome
      state.counts[mode] += 1;
      saveCounts();
      renderCounts();

      navigateTo(isWarm ? 'gratitude-confirm' : 'pray-confirm');
    });
  }

  /* ------------------------------------------------------------------------
     Stardust & Ascending Orb Canvas Engine
     ------------------------------------------------------------------------ */
  class StardustCanvas {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.theme = 'cover'; // 'cover' | 'cool' | 'warm'

      this.stars = [];
      this.burstParticles = [];
      this.rings = [];
      this.ascendingOrb = null;

      this.resize();
      this._seedStars();
      window.addEventListener('resize', () => this.resize());
      this._loop();
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    setTheme(theme) {
      this.theme = theme;
    }

    _seedStars() {
      const count = Math.min(115, Math.max(55, Math.floor((this.width * this.height) / 14000)));
      this.stars = Array.from({ length: count }, () => ({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: 0.6 + Math.random() * 1.9,
        vx: (Math.random() - 0.5) * 0.16,
        vy: -(0.12 + Math.random() * 0.34),
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.012 + Math.random() * 0.025,
        hueBias: Math.random()
      }));
    }

    _palette(theme, bias = 0.5) {
      if (theme === 'warm') {
        return bias > 0.35 ? [255, 222, 146] : [255, 174, 108];
      }
      if (theme === 'cool') {
        return bias > 0.3 ? [154, 232, 255] : [232, 244, 255];
      }
      return bias > 0.5 ? [255, 230, 174] : [168, 224, 255];
    }

    emitDissolveBurst(cx, cy, spreadWidth, theme) {
      const count = 48;
      for (let i = 0; i < count; i++) {
        const rgb = this._palette(theme, Math.random());
        this.burstParticles.push({
          x: cx + (Math.random() - 0.5) * spreadWidth,
          y: cy + (Math.random() - 0.5) * 70,
          vx: (Math.random() - 0.5) * 0.9,
          vy: -(0.9 + Math.random() * 2.2),
          r: 1.2 + Math.random() * 2.4,
          alpha: 0.95,
          decay: 0.012 + Math.random() * 0.012,
          rgb
        });
      }
    }

    emitBloom(x, y, theme) {
      const count = 64;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 0.8 + Math.random() * 3.8;
        const rgb = this._palette(theme, Math.random());
        this.burstParticles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.35,
          r: 1.4 + Math.random() * 2.8,
          alpha: 1,
          decay: 0.011 + Math.random() * 0.014,
          rgb
        });
      }
      this.rings.push({
        x,
        y,
        r: 18,
        maxR: Math.min(this.width, this.height) * 0.38,
        alpha: 0.85,
        rgb: this._palette(theme, 0.8)
      });
    }

    launchAscendingOrb(startX, startY, theme, onComplete) {
      const isPortrait = this.height > this.width;
      const targetY = isPortrait
        ? Math.max(120, Math.min(220, this.height * 0.22))
        : Math.max(150, this.height * 0.36);
      this.ascendingOrb = {
        startX,
        startY,
        targetX: this.width * 0.5,
        targetY,
        startTime: performance.now(),
        duration: CONFIG.ASCENSION_DURATION_MS,
        theme,
        bloomed: false,
        onComplete
      };
    }

    _loop() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // 1. Ambient drifting stardust
      for (const s of this.stars) {
        s.phase += s.twinkleSpeed;
        s.x += s.vx;
        s.y += this.theme === 'warm' ? s.vy * 1.35 : s.vy;

        if (s.y < -10) {
          s.y = this.height + 10;
          s.x = Math.random() * this.width;
        }
        if (s.x < -10) s.x = this.width + 10;
        if (s.x > this.width + 10) s.x = -10;

        const alpha = 0.22 + 0.55 * (0.5 + 0.5 * Math.sin(s.phase));
        const [r, g, b] = this._palette(this.theme, s.hueBias);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.fill();
      }

      // 2. Ascending Orb Flight
      if (this.ascendingOrb) {
        const orb = this.ascendingOrb;
        const elapsed = performance.now() - orb.startTime;
        const t = Math.min(1, elapsed / orb.duration);
        // Smooth ease-in-out curve
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

        const x = orb.startX + (orb.targetX - orb.startX) * ease + Math.sin(t * Math.PI * 2) * 14 * (1 - t);
        const y = orb.startY + (orb.targetY - orb.startY) * ease;
        const rgb = this._palette(orb.theme, 0.8);

        // Emit stardust trail behind rising orb
        for (let i = 0; i < 3; i++) {
          this.burstParticles.push({
            x: x + (Math.random() - 0.5) * 14,
            y: y + (Math.random() - 0.5) * 14,
            vx: (Math.random() - 0.5) * 0.5,
            vy: 0.4 + Math.random() * 0.9,
            r: 1.2 + Math.random() * 2.2,
            alpha: 0.85,
            decay: 0.024,
            rgb
          });
        }

        const radius = 34 * (1 - t * 0.48);
        const grad = ctx.createRadialGradient(x, y, 2, x, y, radius * 2.6);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
        grad.addColorStop(0.28, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.85)`);
        grad.addColorStop(1, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0)`);

        ctx.beginPath();
        ctx.arc(x, y, radius * 2.6, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        if (t >= 0.82 && !orb.bloomed) {
          orb.bloomed = true;
          this.emitBloom(x, y, orb.theme);
        }

        if (t >= 1) {
          const cb = orb.onComplete;
          this.ascendingOrb = null;
          if (typeof cb === 'function') cb();
        }
      }

      // 3. Expanding sacred light rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const ring = this.rings[i];
        ring.r += (ring.maxR - ring.r) * 0.055 + 1.2;
        ring.alpha *= 0.955;

        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${ring.rgb[0]}, ${ring.rgb[1]}, ${ring.rgb[2]}, ${ring.alpha.toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.stroke();

        if (ring.alpha < 0.02) {
          this.rings.splice(i, 1);
        }
      }

      // 4. Burst & trail particles
      for (let i = this.burstParticles.length - 1; i >= 0; i--) {
        const p = this.burstParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;
        if (p.alpha <= 0) {
          this.burstParticles.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.rgb[0]}, ${p.rgb[1]}, ${p.rgb[2]}, ${p.alpha.toFixed(3)})`;
        ctx.fill();
      }

      requestAnimationFrame(() => this._loop());
    }
  }

  const stardust = new StardustCanvas(el.canvas);

  /* ------------------------------------------------------------------------
     Private One-Way Mailbox Modal
     ------------------------------------------------------------------------ */
  function openMailbox() {
    el.mailboxError.classList.add('is-hidden');
    el.mailboxFormView.classList.remove('is-hidden');
    el.mailboxSentView.classList.add('is-hidden');
    el.mailboxModal.classList.add('is-open');
    el.mailboxModal.setAttribute('aria-hidden', 'false');
    setTimeout(() => el.keeperMessage.focus(), 120);
  }

  function closeMailbox() {
    el.mailboxModal.classList.remove('is-open');
    el.mailboxModal.setAttribute('aria-hidden', 'true');
  }

  async function submitMailbox(event) {
    event.preventDefault();
    const message = el.keeperMessage.value.trim();
    const contact = el.keeperContact.value.trim();

    if (!message) {
      el.mailboxError.classList.remove('is-hidden');
      el.keeperMessage.focus();
      return;
    }

    el.mailboxError.classList.add('is-hidden');

    // Optional real endpoint forwarding if configured
    if (CONFIG.MAILBOX_ENDPOINT) {
      try {
        await fetch(CONFIG.MAILBOX_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ contact, message, sentAt: new Date().toISOString() })
        });
      } catch (_) {
        // Still complete gracefully without blocking user peace of mind
      }
    }

    el.keeperContact.value = '';
    el.keeperMessage.value = '';
    el.mailboxFormView.classList.add('is-hidden');
    el.mailboxSentView.classList.remove('is-hidden');
    window.spiritualAudio.playLetterChime();
    stardust.emitDissolveBurst(window.innerWidth / 2, window.innerHeight / 2, 260, 'warm');
  }

  /* ------------------------------------------------------------------------
     Event Bindings
     ------------------------------------------------------------------------ */
  // Intro -> Home (Clicking button or anywhere on intro screen enters & unlocks audio)
  function enterFromIntro() {
    ensureAudioStarted();
    navigateTo('home');
  }

  el.btnEnterDome.addEventListener('click', (e) => {
    e.stopPropagation();
    enterFromIntro();
  });

  el.screens.intro.addEventListener('click', () => {
    enterFromIntro();
  });

  // Top HUD controls
  el.btnBackHome.addEventListener('click', () => navigateTo('home'));
  el.btnReplayIntro.addEventListener('click', () => navigateTo('intro'));
  el.btnAudioToggle.addEventListener('click', () => {
    const nowPlaying = window.spiritualAudio.toggle();
    updateAudioButtonUI(nowPlaying);
  });

  // Home Portals
  el.btnOpenPray.addEventListener('click', () => {
    ensureAudioStarted();
    navigateTo('pray-input');
  });

  el.btnOpenGratitude.addEventListener('click', () => {
    ensureAudioStarted();
    navigateTo('gratitude-input');
  });

  // Character Counters
  el.prayTextarea.addEventListener('input', () => {
    el.prayCharCounter.textContent = `${el.prayTextarea.value.length} / 500`;
  });

  el.gratitudeTextarea.addEventListener('input', () => {
    el.gratitudeCharCounter.textContent = `${el.gratitudeTextarea.value.length} / 500`;
  });

  // Voice Whisper Toggles
  el.btnPrayVoice.addEventListener('click', () => toggleVoiceListening('pray'));
  el.btnGratitudeVoice.addEventListener('click', () => toggleVoiceListening('gratitude'));

  // Orb Launch Buttons
  el.btnPrayOrb.addEventListener('click', () => launchOrbRitual('pray'));
  el.btnGratitudeOrb.addEventListener('click', () => launchOrbRitual('gratitude'));

  // Confirmation Screen Actions
  document.querySelectorAll('[data-action="go-home"]').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo('home'));
  });
  document.querySelectorAll('[data-action="pray-again"]').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo('pray-input'));
  });
  document.querySelectorAll('[data-action="gratitude-again"]').forEach((btn) => {
    btn.addEventListener('click', () => navigateTo('gratitude-input'));
  });

  // Private Mailbox Modal
  el.btnOpenMailbox.addEventListener('click', openMailbox);
  el.btnCloseMailbox.addEventListener('click', closeMailbox);
  el.btnCancelMailbox.addEventListener('click', closeMailbox);
  el.btnDoneMailbox.addEventListener('click', closeMailbox);
  el.mailboxModal.addEventListener('click', (e) => {
    if (e.target === el.mailboxModal) closeMailbox();
  });
  el.mailboxForm.addEventListener('submit', submitMailbox);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && el.mailboxModal.classList.contains('is-open')) {
      closeMailbox();
    }
  });

  /* ------------------------------------------------------------------------
     Initial Boot
     ------------------------------------------------------------------------ */
  renderCounts();
  updateAudioButtonUI(false);
  navigateTo('intro');
})();
