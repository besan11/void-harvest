// VOID HARVEST — all sound is synthesised with WebAudio. No audio files,
// no network, nothing to load: every effect is an oscillator or a burst of
// filtered noise built at call time. The context is created lazily on the
// first user gesture (browsers block audio before that), and every method
// is a no-op until then, so headless screenshot runs stay silent.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicNodes = null;
    this.musicTimer = null;
  }

  // Call from a key/click handler. Safe to call repeatedly.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch (_err) {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  _tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise(dur, vol, filterFreq, type = 'lowpass') {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  // Pickup blip climbs a pentatonic ladder with the combo: the higher the
  // chain, the brighter the note. That is the whole combo feedback in one
  // sound.
  pickup(comboStep) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const freq = scale[Math.min(Math.max(comboStep, 0), scale.length - 1)];
    this._tone(freq, 0.14, 'sine', 0.22);
    this._tone(freq * 2, 0.09, 'triangle', 0.08);
  }

  hotPickup() {
    this._tone(1318.51, 0.16, 'sine', 0.24, 2093.0);
    this._tone(987.77, 0.12, 'triangle', 0.1);
  }

  shoot() {
    this._tone(880, 0.07, 'square', 0.06, 320);
  }

  explode(big) {
    this._noise(big ? 0.5 : 0.28, big ? 0.5 : 0.3, big ? 900 : 1600);
    this._tone(big ? 120 : 180, 0.3, 'sawtooth', 0.16, 40);
  }

  hurt() {
    this._noise(0.35, 0.42, 700);
    this._tone(220, 0.35, 'sawtooth', 0.22, 55);
  }

  powerup() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.16, 'triangle', 0.16), i * 55);
    });
  }

  bomb() {
    this._noise(0.9, 0.55, 500);
    this._tone(90, 0.8, 'sine', 0.4, 30);
  }

  waveClear() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.22, 'triangle', 0.18), i * 70);
    });
  }

  gameOver() {
    [392.0, 311.13, 233.08, 155.56].forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.5, 'triangle', 0.2), i * 180);
    });
  }

  // A slow two-note bass pulse under play. Cheap: one oscillator reused,
  // scheduled by a timer, killed on stop.
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    const notes = [55, 55, 65.41, 49];
    let step = 0;
    this.musicTimer = setInterval(() => {
      if (this.muted || !this.ctx) return;
      const freq = notes[step % notes.length];
      step++;
      this._tone(freq, 0.55, 'sine', 0.12);
      this._tone(freq * 2, 0.3, 'triangle', 0.03);
    }, 300);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
