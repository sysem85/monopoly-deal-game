// Cheerful Cartoon Sound Effects (Web Audio API - zero external audio files)
window.MD_SOUND = (function () {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'sine', vol = 0.16, delay = 0, slideTo = null) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    isMuted: () => muted,
    toggleMute: () => {
      muted = !muted;
      return muted;
    },
    click() {
      tone(520, 0.07, 'triangle', 0.14, 0, 760);
    },
    draw() {
      tone(340, 0.09, 'sine', 0.12, 0, 580);
    },
    coin() {
      tone(987, 0.09, 'sine', 0.14, 0);
      tone(1318, 0.18, 'sine', 0.15, 0.07);
    },
    property() {
      tone(440, 0.1, 'triangle', 0.14, 0);
      tone(660, 0.14, 'triangle', 0.15, 0.08);
    },
    action() {
      tone(400, 0.1, 'sawtooth', 0.08, 0, 700);
      tone(620, 0.16, 'triangle', 0.14, 0.08, 880);
    },
    justSayNo() {
      tone(480, 0.12, 'square', 0.09, 0, 220);
      tone(280, 0.22, 'sawtooth', 0.1, 0.1, 170);
    },
    dealBreaker() {
      tone(220, 0.14, 'sawtooth', 0.12, 0, 140);
      tone(330, 0.14, 'sawtooth', 0.12, 0.12, 200);
      tone(523, 0.25, 'triangle', 0.16, 0.24, 784);
    },
    setComplete() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'triangle', 0.15, i * 0.08));
    },
    victory() {
      const notes = [523, 659, 784, 1046, 784, 1046, 1318];
      notes.forEach((f, i) => tone(f, i === notes.length - 1 ? 0.45 : 0.14, 'triangle', 0.17, i * 0.1));
    },
    emoji() {
      tone(660, 0.08, 'sine', 0.1, 0, 990);
    },
  };
})();
