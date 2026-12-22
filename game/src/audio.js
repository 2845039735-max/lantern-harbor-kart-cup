// Synthesized WebAudio: engine hum, pickups, boosts, hits and fanfares.
// No audio files — everything is oscillators and filtered noise, offline.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === "suspended") this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }
  tone(freq, dur, type = "sine", vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }
  noise(dur, vol = 0.15, freq = 900) {
    if (!this.ctx || this.muted) return;
    const n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass"; filter.frequency.value = freq;
    const gain = this.ctx.createGain(); gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
  }
  startEngine() {
    this.ensure();
    if (!this.ctx || this.engineOsc) return;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineOsc.frequency.value = 70;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 520;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(filter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
  }
  setEngine(speedRatio, boosting) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(65 + speedRatio * 210 + (boosting ? 55 : 0), t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.035 + speedRatio * 0.05, t, 0.1);
  }
  stopEngine() {
    if (this.engineOsc) { try { this.engineOsc.stop(); } catch (e) { /* already stopped */ } }
    this.engineOsc = null; this.engineGain = null;
  }
  countdown(final) { this.tone(final ? 880 : 440, final ? 0.45 : 0.18, "square", 0.16); }
  pickup() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.14, "triangle", 0.2, null, i * 0.07)); }
  itemReady() { this.tone(1560, 0.2, "triangle", 0.18); }
  boost() { this.noise(0.5, 0.22, 1400); this.tone(300, 0.45, "sawtooth", 0.12, 900); }
  driftTier(tier) { this.tone(700 + tier * 260, 0.16, "triangle", 0.16); }
  hit() { this.noise(0.35, 0.28, 420); this.tone(220, 0.35, "square", 0.16, 70); }
  shieldPop() { this.tone(980, 0.25, "sine", 0.2, 420); }
  lap() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.18, "triangle", 0.18, null, i * 0.09)); }
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
      this.tone(f, 0.34, "triangle", 0.22, null, i * 0.16));
  }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
