class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  _ensure() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(m) {
    this.muted = m;
  }

  playTone(freq, dur = 0.08, type = 'triangle', gainVal = 0.06, slideTo = null) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  click() {
    this.playTone(540, 0.045, 'sine', 0.045, 720);
  }

  order() {
    this.playTone(360, 0.06, 'triangle', 0.05, 520);
  }

  build() {
    this.playTone(220, 0.14, 'sawtooth', 0.055, 340);
  }

  laser() {
    this.playTone(760, 0.09, 'sawtooth', 0.03, 210);
  }

  explosion() {
    this.playTone(130, 0.24, 'sawtooth', 0.07, 36);
  }

  ability() {
    this.playTone(260, 0.25, 'sine', 0.07, 680);
  }

  alert() {
    this.playTone(440, 0.12, 'square', 0.05, 300);
  }
}

export const sound = new SoundEngine();
