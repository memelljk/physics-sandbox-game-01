// audio.js — tiny synthesized sound effects for Pinisi Builder.
// WebAudio oscillators only: no audio files, no network. All sounds are
// created lazily on the first user gesture (browsers require that).

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    ensure() {
      if (!this.ctx) {
        try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    blip(freq, dur, type = 'sine', vol = 0.12, slide = 0) {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    },
    noise(dur = 0.15, vol = 0.1) {
      if (this.muted) return;
      const ctx = this.ensure();
      if (!ctx) return;
      const t = ctx.currentTime;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(g); g.connect(ctx.destination);
      src.start(t);
    },
    play(name, arg) {
      if (this.muted) return;
      if (name === 'wood') this.blip(180, 0.09, 'triangle', 0.1, -60);
      else if (name === 'drop') this.blip(320, 0.12, 'sine', 0.12, -180);
      else if (name === 'cloth') this.noise(0.18, 0.06);
      else if (name === 'splash') { this.noise(0.3, 0.12); this.blip(240, 0.2, 'sine', 0.06, -120); }
      else if (name === 'break') { this.noise(0.22, 0.16); this.blip(90, 0.18, 'square', 0.08, -40); }
      else if (name === 'thud') this.blip(70 + Math.min(60, arg || 0), 0.12, 'sine', 0.14, -30);
      else if (name === 'win') { this.blip(523, 0.14, 'triangle', 0.14); setTimeout(() => this.blip(659, 0.14, 'triangle', 0.14), 120); setTimeout(() => this.blip(784, 0.28, 'triangle', 0.16), 240); }
    },
  };
  return audio;
}
