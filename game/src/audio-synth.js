// WebAudio synthesis only — no audio files. Granite clicks, brush hiss,
// the low rumble of a sliding stone, score chimes and a soft clubhouse
// room tone. Everything is created lazily on the first user gesture so
// browsers never complain about autoplay.

export class ClubAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumble = null;
    this.brush = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  noiseBuffer(seconds = 1) {
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, rate * seconds, rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  // A short filtered noise burst: the workhorse for clicks and brushes.
  burst({ freq = 1800, q = 6, dur = 0.08, gain = 0.4, type = 'bandpass' }) {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(Math.max(0.1, dur));
    const filter = this.ctx.createBiquadFilter();
    filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  tone({ freq = 440, dur = 0.25, gain = 0.2, type = 'sine', slideTo = null, delay = 0 }) {
    if (!this.ensure() || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  click(power = 0.5) {
    // Granite on granite: a bright knock with a wooden body under it.
    this.burst({ freq: 2400 + power * 1600, q: 9, dur: 0.07, gain: 0.12 + power * 0.5 });
    this.tone({ freq: 190 + power * 90, dur: 0.09, gain: 0.1 + power * 0.22, type: 'triangle' });
  }

  release() {
    this.burst({ freq: 700, q: 2, dur: 0.18, gain: 0.16, type: 'lowpass' });
    this.tone({ freq: 132, dur: 0.3, gain: 0.08, type: 'sine', slideTo: 88 });
  }

  // Looping rumble while a stone slides; level follows its speed.
  setRumble(level) {
    if (!this.ensure()) return;
    if (level <= 0.01) {
      if (this.rumble) {
        try { this.rumble.src.stop(); } catch { /* already stopped */ }
        this.rumble = null;
      }
      return;
    }
    if (!this.rumble) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer(2); src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 240;
      const g = this.ctx.createGain(); g.gain.value = 0;
      src.connect(filter).connect(g).connect(this.master);
      src.start();
      this.rumble = { src, g };
    }
    const target = this.muted ? 0 : Math.min(0.16, level * 0.16);
    this.rumble.g.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  setBrush(on) {
    if (!this.ensure()) return;
    if (!on) {
      if (this.brush) {
        try { this.brush.src.stop(); } catch { /* already stopped */ }
        this.brush = null;
      }
      return;
    }
    if (this.brush) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(2); src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 3200; filter.Q.value = 0.8;
    const g = this.ctx.createGain(); g.gain.value = 0;
    src.connect(filter).connect(g).connect(this.master);
    src.start();
    g.gain.setTargetAtTime(this.muted ? 0 : 0.07, this.ctx.currentTime, 0.05);
    this.brush = { src, g };
  }

  score(points, mine) {
    const base = mine ? 523.25 : 392;
    for (let i = 0; i < Math.max(1, points); i++) {
      this.tone({ freq: base * Math.pow(1.122, i), dur: 0.42, gain: 0.16, delay: i * 0.13 });
    }
    if (points === 0) this.tone({ freq: 220, dur: 0.5, gain: 0.1, type: 'triangle' });
  }

  fanfare(win) {
    const notes = win ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 329.63, 261.63];
    notes.forEach((freq, i) => this.tone({ freq, dur: 0.6, gain: 0.18, delay: i * 0.17, type: 'triangle' }));
  }

  ui() { this.tone({ freq: 740, dur: 0.07, gain: 0.08, type: 'triangle' }); }
  denied() { this.tone({ freq: 164, dur: 0.22, gain: 0.14, type: 'square' }); }
}
