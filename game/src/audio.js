// Ember Isle — audio: every sound is synthesized with WebAudio, no files.
// A soft wind loop runs under everything; chops, pickups, crafts, howls and bites
// are short oscillator/noise bursts. Nothing plays before the first user gesture.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.windNodes = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.startWind();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.ctx) this.ctx.suspend();
    if (!this.muted && this.ctx) this.ctx.resume();
    return this.muted;
  }

  /** Looping filtered noise, quiet enough to sit under the game. */
  startWind() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * 0.5;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    this.windNodes = { gain };
  }

  blip(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(vol || 0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  chop() { this.blip(180, 0.09, 'square', 0.10, 90); }
  pickup() { this.blip(660, 0.12, 'sine', 0.12, 990); }
  craft() { this.blip(392, 0.14, 'triangle', 0.14, 523); this.blip(523, 0.18, 'triangle', 0.10, 784); }
  denied() { this.blip(140, 0.18, 'sawtooth', 0.08, 110); }
  eat() { this.blip(520, 0.1, 'sine', 0.10, 700); }
  hit() { this.blip(240, 0.1, 'square', 0.12, 120); }
  hurt() { this.blip(220, 0.25, 'sawtooth', 0.14, 70); }
  dawn() { this.blip(523, 0.5, 'sine', 0.08, 784); this.blip(659, 0.5, 'sine', 0.06, 880); }
  night() { this.blip(196, 0.7, 'sine', 0.10, 98); }
  howl() {
    // A rising-then-falling sine, the classic wolf howl shape.
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const t = ctx.currentTime;
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.linearRampToValueAtTime(880, t + 0.5);
    osc.frequency.linearRampToValueAtTime(540, t + 1.2);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.09, t + 0.3);
    gain.gain.linearRampToValueAtTime(0.0001, t + 1.25);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 1.3);
  }
}
