// ============================================================================
// audio.js — every sound is synthesized at runtime with the Web Audio API.
// No audio files. Positional sounds use PannerNodes + a generated reverb.
// ============================================================================

export class GameAudio {
  constructor() {
    this.ctx = null;
    this.loops = {};
    this.groanCount = 0;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = 0.85;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4;
    comp.attack.value = 0.003; comp.release.value = 0.2;
    this.master.connect(comp).connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.amb = ctx.createGain(); this.amb.gain.value = 0.5; this.amb.connect(this.master);

    // white noise buffer (2s)
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    // reverb impulse
    const rl = ctx.sampleRate * 2.4;
    const ir = ctx.createBuffer(2, rl, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const ch = ir.getChannelData(c);
      for (let i = 0; i < rl; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / rl, 3.2);
    }
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = ir;
    this.revIn = ctx.createGain(); this.revIn.gain.value = 0.45;
    this.revIn.connect(this.reverb).connect(this.master);
    if (this.pendingVol) this.setVolumes(this.pendingVol);
  }

  /** {master, sfx, amb} in 0..1 */
  setVolumes(v) {
    this.pendingVol = { ...(this.pendingVol || {}), ...v };
    if (!this.ctx) return;
    const p = this.pendingVol;
    if (p.master !== undefined) this.master.gain.value = 0.85 * p.master;
    if (p.sfx !== undefined) this.sfx.gain.value = p.sfx;
    if (p.amb !== undefined) this.amb.gain.value = 0.5 * p.amb;
  }

  get ok() { return !!this.ctx; }
  get now() { return this.ctx.currentTime; }

  setListener(x, y, z, fx, fy, fz) {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      const t = this.now;
      l.positionX.setValueAtTime(x, t); l.positionY.setValueAtTime(y, t); l.positionZ.setValueAtTime(z, t);
      l.forwardX.setValueAtTime(fx, t); l.forwardY.setValueAtTime(fy, t); l.forwardZ.setValueAtTime(fz, t);
      l.upX.setValueAtTime(0, t); l.upY.setValueAtTime(1, t); l.upZ.setValueAtTime(0, t);
    } else {
      l.setPosition(x, y, z);
      l.setOrientation(fx, fy, fz, 0, 1, 0);
    }
  }

  /** Output chain: gain -> (panner) -> sfx, with optional reverb send. */
  out(pos, vol = 1, rev = 0.12, bus = null) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.value = vol;
    let tail = g;
    if (pos) {
      const p = ctx.createPanner();
      p.panningModel = 'equalpower';
      p.distanceModel = 'inverse';
      p.refDistance = 2.5; p.maxDistance = 80; p.rolloffFactor = 1.15;
      if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; }
      else p.setPosition(pos.x, pos.y, pos.z);
      g.connect(p); tail = p;
    }
    tail.connect(bus || this.sfx);
    if (rev > 0) { const s = ctx.createGain(); s.gain.value = rev; tail.connect(s).connect(this.revIn); }
    return g;
  }

  noise(dest, { t = 0, dur = 0.2, type = 'lowpass', f = 2000, f1 = null, q = 0.8, a = 0.002, peak = 1, rate = 1 } = {}) {
    const ctx = this.ctx, st = this.now + t;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf; src.playbackRate.value = rate; src.loop = true;
    const fl = ctx.createBiquadFilter();
    fl.type = type; fl.frequency.setValueAtTime(f, st); fl.Q.value = q;
    if (f1) fl.frequency.exponentialRampToValueAtTime(Math.max(20, f1), st + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, st);
    g.gain.exponentialRampToValueAtTime(peak, st + a);
    g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
    src.connect(fl).connect(g).connect(dest);
    src.start(st, Math.random() * 1.5); src.stop(st + dur + 0.05);
    return src;
  }

  tone(dest, { t = 0, type = 'sine', f = 440, f1 = null, dur = 0.2, a = 0.005, peak = 0.5, curve = 'exp', detune = 0 } = {}) {
    const ctx = this.ctx, st = this.now + t;
    const o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(f, st); o.detune.value = detune;
    if (f1) {
      if (curve === 'exp') o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), st + dur);
      else o.frequency.linearRampToValueAtTime(f1, st + dur);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, st);
    g.gain.exponentialRampToValueAtTime(peak, st + a);
    g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
    o.connect(g).connect(dest);
    o.start(st); o.stop(st + dur + 0.05);
    return o;
  }

  play(name, opts = {}) {
    if (!this.ctx) return;
    const pos = opts.pos || null;
    const v = opts.vol ?? 1;
    switch (name) {
      // ---------------- weapons ----------------
      case 'shot': {
        const k = opts.kind || 'pistol';
        const o = this.out(pos, v, 0.22);
        const P = {
          pistol: { n: 3200, d: 0.16, th: 140, td: 0.12, nv: 0.9 },
          rifle: { n: 2400, d: 0.22, th: 110, td: 0.16, nv: 1.0 },
          smg: { n: 3600, d: 0.11, th: 150, td: 0.08, nv: 0.75 },
          shotgun: { n: 1500, d: 0.38, th: 80, td: 0.25, nv: 1.2 },
          lmg: { n: 2000, d: 0.2, th: 95, td: 0.15, nv: 1.0 },
          sniper: { n: 1300, d: 0.7, th: 60, td: 0.4, nv: 1.3 },
          magnum: { n: 1900, d: 0.42, th: 85, td: 0.24, nv: 1.2 },
          thump: { n: 700, d: 0.24, th: 70, td: 0.3, nv: 0.8 },
        }[k] || { n: 3000, d: 0.15, th: 130, td: 0.1, nv: 0.9 };
        if (k === 'ray') {
          this.tone(o, { type: 'square', f: 1400, f1: 180, dur: 0.28, peak: 0.25 });
          this.tone(o, { type: 'sine', f: 2600, f1: 600, dur: 0.18, peak: 0.25 });
          this.noise(o, { type: 'bandpass', f: 4000, dur: 0.1, peak: 0.3 });
        } else if (k === 'flame') {
          this.noise(o, { type: 'lowpass', f: 1100 + Math.random() * 500, f1: 500, dur: 0.22, a: 0.03, peak: 0.42 });
        } else if (k === 'bolt') {
          this.noise(o, { type: 'bandpass', f: 2600, dur: 0.05, peak: 0.7, q: 2 });
          this.tone(o, { type: 'triangle', f: 340, f1: 90, dur: 0.16, peak: 0.5 });
        } else if (k === 'vortex') {
          this.tone(o, { type: 'sawtooth', f: 60, f1: 420, dur: 0.45, peak: 0.3 });
          this.tone(o, { type: 'sine', f: 900, f1: 70, dur: 0.6, peak: 0.45 });
          this.noise(o, { type: 'bandpass', f: 300, f1: 2400, dur: 0.5, peak: 0.3 });
        } else if (k === 'cryo') {
          this.noise(o, { type: 'highpass', f: 5000, f1: 1500, dur: 0.35, peak: 0.7 });
          this.tone(o, { type: 'sine', f: 3200, f1: 900, dur: 0.3, peak: 0.25 });
          this.tone(o, { type: 'triangle', f: 4800, f1: 4000, dur: 0.12, peak: 0.12, t: 0.04 });
        } else if (k === 'tesla') {
          for (let i = 0; i < 9; i++) this.noise(o, { t: i * 0.025 + Math.random() * 0.02, type: 'highpass', f: 2500 + Math.random() * 3000, dur: 0.04, peak: 0.8 });
          this.tone(o, { type: 'sawtooth', f: 120, f1: 60, dur: 0.45, peak: 0.35 });
          this.tone(o, { type: 'square', f: 880, f1: 1760, dur: 0.12, peak: 0.12 });
        } else {
          this.noise(o, { type: 'lowpass', f: P.n * 2, f1: P.n * 0.3, dur: P.d, peak: P.nv });
          this.noise(o, { type: 'bandpass', f: 900, dur: P.d * 0.6, peak: P.nv * 0.6, q: 1.2 });
          this.tone(o, { type: 'sine', f: P.th, f1: 35, dur: P.td + 0.08, peak: 0.9 });
          this.noise(o, { t: 0.0, type: 'highpass', f: 6000, dur: 0.03, peak: 0.5 });
        }
        if (opts.pap) {
          this.tone(o, { type: 'sawtooth', f: 2200, f1: 260, dur: 0.22, peak: 0.16 });
          this.tone(o, { type: 'sine', f: 3300, f1: 900, dur: 0.15, peak: 0.12, t: 0.01 });
        }
        break;
      }
      case 'vortexPull': { const o = this.out(pos, v, 0.4); this.tone(o, { type: 'sine', f: 48, f1: 110, dur: 2.9, a: 0.2, peak: 0.7, curve: 'lin' }); this.noise(o, { type: 'bandpass', f: 250, f1: 1800, dur: 2.9, a: 0.3, peak: 0.35, q: 2 }); break; }
      // ---------------- the train ----------------
      case 'trainChime': { const o = this.out(pos, v * 0.7, 0.4); [660, 523, 392].forEach((f, i) => this.tone(o, { t: i * 0.28, type: 'sine', f, dur: 0.5, peak: 0.35 })); break; }
      case 'trainRoll': { const o = this.out(pos, v, 0.35); this.noise(o, { type: 'lowpass', f: 260, dur: 0.75, a: 0.15, peak: 0.8 }); for (const t of [0.05, 0.17]) this.noise(o, { t, type: 'bandpass', f: 900, dur: 0.05, peak: 0.45, q: 2 }); break; }
      case 'trainBrake': { const o = this.out(pos, v * 0.6, 0.4); this.noise(o, { type: 'bandpass', f: 3400, f1: 1900, dur: 1.5, a: 0.2, peak: 0.35, q: 9 }); this.noise(o, { t: 1.4, type: 'highpass', f: 2500, dur: 0.6, peak: 0.4 }); break; }
      case 'trainDoors': { const o = this.out(pos, v * 0.6, 0.2); this.noise(o, { type: 'highpass', f: 1800, dur: 0.35, a: 0.05, peak: 0.4 }); this.tone(o, { t: 0.3, type: 'triangle', f: 120, f1: 60, dur: 0.12, peak: 0.6 }); break; }
      case 'dry': { const o = this.out(null, 0.5, 0); this.noise(o, { type: 'highpass', f: 3000, dur: 0.03, peak: 0.6 }); break; }
      case 'reload': {
        const o = this.out(null, 0.55, 0.05);
        const rt = opts.time || 1.5;
        this.noise(o, { t: 0.05, type: 'bandpass', f: 1800, q: 3, dur: 0.06, peak: 0.8 });
        this.noise(o, { t: rt * 0.45, type: 'bandpass', f: 1200, q: 2, dur: 0.08, peak: 0.9 });
        this.tone(o, { t: rt * 0.45, type: 'square', f: 400, f1: 200, dur: 0.04, peak: 0.12 });
        this.noise(o, { t: rt * 0.85, type: 'bandpass', f: 2500, q: 4, dur: 0.05, peak: 1 });
        this.noise(o, { t: rt * 0.9, type: 'bandpass', f: 1600, q: 4, dur: 0.05, peak: 0.8 });
        break;
      }
      case 'swap': { const o = this.out(null, 0.4, 0); this.noise(o, { type: 'bandpass', f: 1500, q: 2, dur: 0.12, peak: 0.6 }); this.noise(o, { t: 0.15, type: 'bandpass', f: 2600, q: 4, dur: 0.05, peak: 0.8 }); break; }
      case 'knife': {
        const o = this.out(null, 0.6, 0.05);
        this.noise(o, { type: 'bandpass', f: 800, f1: 3500, q: 1.5, dur: 0.18, peak: 0.7 });
        if (opts.hit) { this.tone(o, { t: 0.08, type: 'sine', f: 160, f1: 60, dur: 0.12, peak: 0.9 }); this.noise(o, { t: 0.08, type: 'lowpass', f: 900, dur: 0.12, peak: 0.8 }); }
        break;
      }
      case 'hit': { const o = this.out(null, 0.35, 0); this.noise(o, { type: 'highpass', f: 4500, dur: 0.035, peak: 0.9 }); break; }
      case 'head': { const o = this.out(null, 0.35, 0.02); this.tone(o, { type: 'triangle', f: 2100, f1: 1900, dur: 0.12, peak: 0.6 }); this.noise(o, { type: 'highpass', f: 5000, dur: 0.03, peak: 0.6 }); break; }
      case 'kill': { const o = this.out(null, 0.3, 0); this.tone(o, { type: 'sine', f: 520, f1: 300, dur: 0.12, peak: 0.4 }); break; }
      case 'splat': { const o = this.out(pos, v * 0.7, 0.1); this.noise(o, { type: 'lowpass', f: 1400, f1: 300, dur: 0.22, peak: 0.9 }); break; }

      // ---------------- zombies ----------------
      case 'groan': {
        if (this.groanCount > 6) return;
        this.groanCount++;
        setTimeout(() => this.groanCount--, 1400);
        const o = this.out(pos, v * 0.55, 0.25);
        const pitch = opts.pitch || 1;
        const dur = 0.7 + Math.random() * 0.8;
        const ctx = this.ctx, st = this.now;
        const src = ctx.createOscillator(); src.type = 'sawtooth';
        const base = (70 + Math.random() * 40) * pitch;
        src.frequency.setValueAtTime(base, st);
        src.frequency.linearRampToValueAtTime(base * (0.7 + Math.random() * 0.5), st + dur);
        const lfo = ctx.createOscillator(); lfo.frequency.value = 5 + Math.random() * 6;
        const lg = ctx.createGain(); lg.gain.value = base * 0.08; lfo.connect(lg).connect(src.frequency);
        const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 500 * pitch; f1.Q.value = 4;
        const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 1100 * pitch; f2.Q.value = 5;
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, st);
        g.gain.exponentialRampToValueAtTime(0.9, st + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
        src.connect(f1).connect(g); src.connect(f2).connect(g); g.connect(o);
        this.noise(o, { type: 'bandpass', f: 700 * pitch, q: 2, dur, peak: 0.25 });
        src.start(st); lfo.start(st); src.stop(st + dur + 0.1); lfo.stop(st + dur + 0.1);
        break;
      }
      case 'screech': {
        const o = this.out(pos, v * 0.5, 0.3);
        this.tone(o, { type: 'sawtooth', f: 600, f1: 1400, dur: 0.5, peak: 0.4, curve: 'lin' });
        this.noise(o, { type: 'bandpass', f: 2200, q: 3, dur: 0.5, peak: 0.5 });
        break;
      }
      case 'roar': {
        const o = this.out(pos, v * 0.9, 0.35);
        this.tone(o, { type: 'sawtooth', f: 55, f1: 38, dur: 1.2, peak: 0.6 });
        this.tone(o, { type: 'square', f: 82, f1: 50, dur: 1.0, peak: 0.25, detune: 15 });
        this.noise(o, { type: 'lowpass', f: 600, dur: 1.1, peak: 0.7 });
        break;
      }
      case 'swipe': { const o = this.out(pos, v * 0.6, 0.05); this.noise(o, { type: 'bandpass', f: 600, f1: 2000, q: 1, dur: 0.2, peak: 0.6 }); break; }
      case 'slam': {
        const o = this.out(pos, v, 0.3);
        this.tone(o, { type: 'sine', f: 90, f1: 25, dur: 0.6, peak: 1 });
        this.noise(o, { type: 'lowpass', f: 500, f1: 80, dur: 0.6, peak: 1 });
        break;
      }
      case 'spit': { const o = this.out(pos, v * 0.7, 0.1); this.noise(o, { type: 'bandpass', f: 1200, f1: 400, q: 2, dur: 0.3, peak: 0.8 }); this.tone(o, { type: 'sine', f: 300, f1: 120, dur: 0.2, peak: 0.4 }); break; }
      case 'acid': { const o = this.out(pos, v * 0.6, 0.1); this.noise(o, { type: 'highpass', f: 2500, dur: 0.8, peak: 0.6 }); break; }
      case 'plankTear': {
        const o = this.out(pos, v * 0.8, 0.2);
        this.noise(o, { type: 'bandpass', f: 700, q: 3, dur: 0.18, peak: 1 });
        this.noise(o, { t: 0.05, type: 'bandpass', f: 1800, q: 5, dur: 0.12, peak: 0.8 });
        this.tone(o, { type: 'triangle', f: 210, f1: 120, dur: 0.15, peak: 0.4 });
        break;
      }
      case 'plankRepair': {
        const o = this.out(pos, v * 0.7, 0.15);
        this.tone(o, { type: 'sine', f: 240, f1: 150, dur: 0.1, peak: 0.8 });
        this.noise(o, { type: 'bandpass', f: 1600, q: 3, dur: 0.06, peak: 0.8 });
        this.tone(o, { t: 0.15, type: 'sine', f: 260, f1: 160, dur: 0.1, peak: 0.6 });
        break;
      }

      // ---------------- player ----------------
      case 'hurt': {
        const o = this.out(null, v * 0.7, 0.05);
        this.tone(o, { type: 'sine', f: 110, f1: 50, dur: 0.25, peak: 0.9 });
        this.tone(o, { type: 'sawtooth', f: 180, f1: 120, dur: 0.22, peak: 0.12 });
        this.noise(o, { type: 'lowpass', f: 700, dur: 0.15, peak: 0.6 });
        break;
      }
      case 'heart': {
        const o = this.out(null, v * 0.8, 0);
        this.tone(o, { type: 'sine', f: 60, f1: 40, dur: 0.14, peak: 1 });
        this.tone(o, { t: 0.22, type: 'sine', f: 55, f1: 38, dur: 0.14, peak: 0.8 });
        break;
      }
      case 'step': { const o = this.out(null, v * 0.22, 0); this.noise(o, { type: 'lowpass', f: 400 + Math.random() * 300, dur: 0.09, peak: 0.8 }); break; }
      case 'land': { const o = this.out(null, v * 0.5, 0); this.noise(o, { type: 'lowpass', f: 500, dur: 0.15, peak: 1 }); this.tone(o, { type: 'sine', f: 80, f1: 40, dur: 0.12, peak: 0.6 }); break; }
      case 'slide': { const o = this.out(null, v * 0.4, 0); this.noise(o, { type: 'bandpass', f: 900, f1: 400, q: 0.8, dur: 0.6, peak: 0.6 }); break; }
      case 'down': {
        const o = this.out(null, 0.9, 0.4);
        this.tone(o, { type: 'sawtooth', f: 220, f1: 40, dur: 2.2, peak: 0.4, curve: 'lin' });
        this.tone(o, { type: 'sine', f: 110, f1: 30, dur: 2.5, peak: 0.6 });
        break;
      }

      // ---------------- economy / machines ----------------
      case 'buy': {
        const o = this.out(null, 0.5, 0.15);
        this.tone(o, { type: 'triangle', f: 1320, dur: 0.12, peak: 0.5 });
        this.tone(o, { t: 0.09, type: 'triangle', f: 1760, dur: 0.25, peak: 0.5 });
        this.noise(o, { type: 'highpass', f: 6000, dur: 0.15, peak: 0.3 });
        break;
      }
      case 'deny': { const o = this.out(null, 0.4, 0); this.tone(o, { type: 'square', f: 120, dur: 0.18, peak: 0.3 }); this.tone(o, { t: 0.2, type: 'square', f: 100, dur: 0.2, peak: 0.3 }); break; }
      case 'boxJingle': {
        const o = this.out(pos, 0.5, 0.35);
        const notes = [523, 659, 784, 1047, 784, 659, 587, 698, 880, 1175, 880, 698, 659, 784, 988, 1319];
        notes.forEach((n, i) => {
          this.tone(o, { t: i * 0.24, type: 'triangle', f: n, dur: 0.5, peak: 0.35 });
          this.tone(o, { t: i * 0.24, type: 'sine', f: n * 2, dur: 0.3, peak: 0.08 });
        });
        break;
      }
      case 'teddy': {
        const o = this.out(pos, 0.7, 0.5);
        [392, 370, 311, 233].forEach((n, i) => this.tone(o, { t: i * 0.3, type: 'triangle', f: n, dur: 0.6, peak: 0.4 }));
        this.tone(o, { t: 1.2, type: 'sawtooth', f: 90, f1: 45, dur: 1.5, peak: 0.3 });
        break;
      }
      case 'boxReady': { const o = this.out(pos, 0.5, 0.3); this.tone(o, { type: 'triangle', f: 1568, dur: 0.6, peak: 0.4 }); this.tone(o, { type: 'sine', f: 2093, dur: 0.8, peak: 0.2, t: 0.05 }); break; }
      case 'pap': {
        const o = this.out(pos, 0.7, 0.4);
        this.tone(o, { type: 'sawtooth', f: 60, f1: 120, dur: 3, peak: 0.25, curve: 'lin' });
        for (let i = 0; i < 10; i++) this.tone(o, { t: 0.2 + i * 0.27, type: 'square', f: 1800 + Math.random() * 900, f1: 300, dur: 0.14, peak: 0.12 });
        for (let i = 0; i < 6; i++) this.noise(o, { t: 0.4 + i * 0.4, type: 'bandpass', f: 300, q: 2, dur: 0.25, peak: 0.5 });
        this.tone(o, { t: 3.0, type: 'triangle', f: 1047, dur: 0.6, peak: 0.4 });
        this.tone(o, { t: 3.12, type: 'triangle', f: 1568, dur: 0.9, peak: 0.4 });
        break;
      }
      case 'perk': {
        const o = this.out(null, 0.6, 0.15);
        for (let i = 0; i < 4; i++) this.noise(o, { t: 0.2 + i * 0.28, type: 'bandpass', f: 400, q: 4, dur: 0.16, peak: 0.8 });
        [784, 988, 1175, 1568].forEach((n, i) => this.tone(o, { t: 1.4 + i * 0.1, type: 'triangle', f: n, dur: 0.35, peak: 0.3 }));
        break;
      }
      case 'armor': {
        const o = this.out(null, 0.6, 0.1);
        this.noise(o, { type: 'bandpass', f: 1200, q: 2, dur: 0.15, peak: 0.8 });
        this.tone(o, { t: 0.1, type: 'square', f: 300, f1: 600, dur: 0.15, peak: 0.15 });
        this.noise(o, { t: 0.25, type: 'bandpass', f: 2400, q: 4, dur: 0.08, peak: 0.8 });
        break;
      }
      case 'door': {
        const o = this.out(pos, 1, 0.4);
        this.noise(o, { type: 'lowpass', f: 900, f1: 120, dur: 1.4, peak: 1, a: 0.02 });
        this.tone(o, { type: 'sine', f: 70, f1: 35, dur: 1.0, peak: 0.6 });
        for (let i = 0; i < 6; i++) this.noise(o, { t: Math.random() * 0.9, type: 'bandpass', f: 600 + Math.random() * 1500, q: 3, dur: 0.1, peak: 0.6 });
        break;
      }
      case 'explosion': {
        const o = this.out(pos, v * 1.3, 0.5);
        this.noise(o, { type: 'lowpass', f: 3000, f1: 100, dur: 1.6, peak: 1, a: 0.003 });
        this.tone(o, { type: 'sine', f: 90, f1: 22, dur: 1.0, peak: 1 });
        this.noise(o, { t: 0.05, type: 'lowpass', f: 800, f1: 60, dur: 2.2, peak: 0.5, rate: 0.5 });
        break;
      }
      case 'gas': { const o = this.out(pos, v * 0.7, 0.2); this.noise(o, { type: 'highpass', f: 1800, f1: 3500, dur: 1.8, peak: 0.5, a: 0.1 }); break; }
      case 'shock': {
        const o = this.out(pos, v, 0.3);
        for (let i = 0; i < 14; i++) this.noise(o, { t: i * 0.035, type: 'highpass', f: 2000 + Math.random() * 4000, dur: 0.04, peak: 0.9 });
        this.tone(o, { type: 'sawtooth', f: 60, f1: 30, dur: 0.6, peak: 0.5 });
        this.tone(o, { type: 'square', f: 1200, f1: 200, dur: 0.4, peak: 0.15 });
        break;
      }
      case 'arm': { const o = this.out(pos, v * 0.5, 0.1); this.tone(o, { type: 'square', f: 1400, dur: 0.06, peak: 0.2 }); this.tone(o, { t: 0.12, type: 'square', f: 1400, dur: 0.06, peak: 0.2 }); this.tone(o, { t: 0.24, type: 'square', f: 1900, dur: 0.12, peak: 0.25 }); break; }
      case 'roundStart': {
        const o = this.out(null, 0.8, 0.6);
        [55, 58.3, 82.4, 110].forEach((f) => this.tone(o, { type: 'sawtooth', f, dur: 4.0, a: 0.3, peak: 0.12 }));
        this.tone(o, { type: 'sine', f: 41, dur: 4, a: 0.2, peak: 0.6 });
        [440, 466, 415].forEach((f, i) => this.tone(o, { t: 0.5 + i * 0.9, type: 'triangle', f, dur: 1.4, peak: 0.18 }));
        this.noise(o, { type: 'lowpass', f: 200, dur: 3.5, peak: 0.5, a: 0.4 });
        break;
      }
      case 'roundEnd': {
        const o = this.out(null, 0.7, 0.6);
        [220, 277, 330, 440].forEach((f, i) => this.tone(o, { t: i * 0.35, type: 'triangle', f, dur: 2.5, peak: 0.2 }));
        this.tone(o, { type: 'sawtooth', f: 55, dur: 3, a: 0.3, peak: 0.12 });
        break;
      }
      case 'surge': {
        const o = this.out(null, 1, 0.8);
        this.noise(o, { type: 'lowpass', f: 100, f1: 2000, dur: 2.5, a: 2.0, peak: 0.8 });
        this.tone(o, { type: 'sawtooth', f: 30, f1: 90, dur: 2.8, a: 1.5, peak: 0.4 });
        this.tone(o, { t: 2.3, type: 'sine', f: 50, f1: 25, dur: 1.5, peak: 1 });
        break;
      }
      case 'alarm': { const o = this.out(pos, v * 0.6, 0.3); this.tone(o, { type: 'square', f: 880, dur: 0.25, peak: 0.25 }); this.tone(o, { t: 0.3, type: 'square', f: 660, dur: 0.25, peak: 0.25 }); break; }
      case 'win': {
        const o = this.out(null, 0.8, 0.6);
        [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(o, { t: i * 0.18, type: 'triangle', f, dur: 1.8, peak: 0.25 }));
        break;
      }
      case 'lose': {
        const o = this.out(null, 0.8, 0.6);
        [330, 311, 294, 220, 110].forEach((f, i) => this.tone(o, { t: i * 0.4, type: 'sawtooth', f, dur: 1.4, peak: 0.12 }));
        break;
      }
      // ---------------- new systems ----------------
      case 'thunder': {
        const o = this.out(null, v, 0.8);
        this.noise(o, { type: 'lowpass', f: 1800, f1: 60, dur: 3.5, peak: 1, a: 0.01, rate: 0.6 });
        this.noise(o, { t: 0.15, type: 'lowpass', f: 400, f1: 50, dur: 4, peak: 0.8, rate: 0.4 });
        this.tone(o, { type: 'sine', f: 50, f1: 25, dur: 2.5, peak: 0.6 });
        break;
      }
      case 'glass': {
        const o = this.out(pos, v * 0.8, 0.25);
        for (let i = 0; i < 10; i++) this.tone(o, { t: Math.random() * 0.25, type: 'triangle', f: 2500 + Math.random() * 4000, dur: 0.12 + Math.random() * 0.2, peak: 0.15 });
        this.noise(o, { type: 'highpass', f: 3000, dur: 0.35, peak: 0.7 });
        break;
      }
      case 'powerup': { // a drop appears
        const o = this.out(pos, v * 0.6, 0.4);
        [880, 1109, 1319, 1760].forEach((f, i) => this.tone(o, { t: i * 0.07, type: 'sine', f, dur: 0.5, peak: 0.22 }));
        break;
      }
      case 'grab': { // power-up collected
        const o = this.out(null, 0.8, 0.5);
        [523, 784, 1047, 1568, 2093].forEach((f, i) => this.tone(o, { t: i * 0.06, type: 'triangle', f, dur: 0.6, peak: 0.25 }));
        this.tone(o, { type: 'sawtooth', f: 65, f1: 130, dur: 0.8, peak: 0.2 });
        break;
      }
      case 'nuke': {
        const o = this.out(null, 1.2, 0.9);
        this.noise(o, { type: 'lowpass', f: 4000, f1: 60, dur: 3.5, peak: 1, a: 0.01 });
        this.tone(o, { type: 'sine', f: 70, f1: 18, dur: 3, peak: 1 });
        this.tone(o, { t: 0.1, type: 'sawtooth', f: 40, f1: 20, dur: 2.5, peak: 0.4 });
        break;
      }
      case 'cursed': {
        const o = this.out(pos, 1, 0.6);
        [392, 370, 349, 330, 311].forEach((f, i) => this.tone(o, { t: i * 0.09, type: 'sawtooth', f, dur: 0.4, peak: 0.16 }));
        this.tone(o, { t: 0.4, type: 'sine', f: 60, f1: 30, dur: 1.4, peak: 0.8 });
        break;
      }
      case 'throw': { const o = this.out(null, 0.5, 0); this.noise(o, { type: 'bandpass', f: 500, f1: 1800, q: 1.2, dur: 0.25, peak: 0.6 }); break; }
      case 'clink': { const o = this.out(pos, v * 0.5, 0.15); this.tone(o, { type: 'triangle', f: 1900 + Math.random() * 600, dur: 0.12, peak: 0.35 }); break; }
      case 'siren': {
        const o = this.out(pos, v * 0.7, 0.3);
        for (let i = 0; i < 4; i++) this.tone(o, { t: i * 0.5, type: 'square', f: 700, f1: 1300, dur: 0.48, peak: 0.12, curve: 'lin' });
        break;
      }
      case 'turret': {
        const o = this.out(pos, v * 0.55, 0.15);
        this.noise(o, { type: 'lowpass', f: 5000, f1: 900, dur: 0.09, peak: 0.8 });
        this.tone(o, { type: 'sine', f: 160, f1: 40, dur: 0.1, peak: 0.5 });
        break;
      }
      case 'zap': { // electric fence tick
        const o = this.out(pos, v * 0.6, 0.15);
        for (let i = 0; i < 5; i++) this.noise(o, { t: i * 0.03, type: 'highpass', f: 3000 + Math.random() * 3000, dur: 0.035, peak: 0.7 });
        this.tone(o, { type: 'sawtooth', f: 120, dur: 0.2, peak: 0.2 });
        break;
      }
      case 'fire': { const o = this.out(pos, v * 0.7, 0.2); this.noise(o, { type: 'lowpass', f: 900, f1: 300, dur: 1.0, peak: 0.7, a: 0.05, rate: 0.7 }); break; }
      case 'lever': {
        const o = this.out(pos, v, 0.3);
        this.noise(o, { type: 'bandpass', f: 900, q: 3, dur: 0.1, peak: 1 });
        this.tone(o, { t: 0.08, type: 'square', f: 200, f1: 90, dur: 0.15, peak: 0.25 });
        this.noise(o, { t: 0.15, type: 'lowpass', f: 400, dur: 0.4, peak: 0.7 });
        break;
      }
      case 'powerOn': {
        const o = this.out(null, 1, 0.7);
        this.tone(o, { type: 'sawtooth', f: 30, f1: 120, dur: 2.5, peak: 0.35, curve: 'lin' });
        this.tone(o, { type: 'sine', f: 60, f1: 240, dur: 2.5, peak: 0.3, curve: 'lin' });
        for (let i = 0; i < 6; i++) this.noise(o, { t: 0.6 + i * 0.3, type: 'bandpass', f: 400 + i * 200, q: 4, dur: 0.2, peak: 0.6 });
        break;
      }
      case 'powerOff': {
        const o = this.out(null, 1, 0.7);
        this.tone(o, { type: 'sawtooth', f: 120, f1: 25, dur: 2, peak: 0.35, curve: 'lin' });
        this.noise(o, { type: 'lowpass', f: 600, f1: 60, dur: 1.5, peak: 0.6 });
        break;
      }
      case 'part': {
        const o = this.out(null, 0.7, 0.5);
        [659, 988, 1319].forEach((f, i) => this.tone(o, { t: i * 0.1, type: 'sine', f, dur: 0.8, peak: 0.25 }));
        this.noise(o, { type: 'highpass', f: 5000, dur: 0.6, peak: 0.25 });
        break;
      }
      case 'craft': {
        const o = this.out(null, 0.8, 0.5);
        for (let i = 0; i < 8; i++) this.noise(o, { t: i * 0.12, type: 'bandpass', f: 1200 + Math.random() * 1500, q: 4, dur: 0.07, peak: 0.8 });
        [523, 659, 784, 1047].forEach((f, i) => this.tone(o, { t: 1 + i * 0.09, type: 'triangle', f, dur: 0.7, peak: 0.25 }));
        break;
      }
      case 'skull': {
        const o = this.out(pos, v, 0.7);
        this.tone(o, { type: 'sine', f: 220, f1: 110, dur: 1.2, peak: 0.4 });
        this.tone(o, { type: 'triangle', f: 660, f1: 330, dur: 1.0, peak: 0.25 });
        this.noise(o, { type: 'bandpass', f: 800, q: 5, dur: 1, peak: 0.4 });
        break;
      }
      case 'secret': {
        const o = this.out(null, 1, 0.8);
        [262, 330, 392, 523, 659, 784, 1047].forEach((f, i) => this.tone(o, { t: i * 0.12, type: 'triangle', f, dur: 1.6, peak: 0.2 }));
        this.tone(o, { type: 'sawtooth', f: 55, dur: 3, a: 0.4, peak: 0.12 });
        break;
      }
      case 'scream': {
        const o = this.out(pos, v * 0.9, 0.5);
        this.tone(o, { type: 'sawtooth', f: 900, f1: 1900, dur: 1.1, peak: 0.35, curve: 'lin' });
        this.tone(o, { type: 'square', f: 1300, f1: 700, dur: 1.1, peak: 0.12, detune: 30 });
        this.noise(o, { type: 'bandpass', f: 3000, q: 2, dur: 1.1, peak: 0.6 });
        break;
      }
      case 'burst': { // exploder
        const o = this.out(pos, v, 0.4);
        this.noise(o, { type: 'lowpass', f: 1600, f1: 200, dur: 0.6, peak: 1 });
        this.tone(o, { type: 'sine', f: 120, f1: 30, dur: 0.5, peak: 0.9 });
        this.noise(o, { t: 0.1, type: 'highpass', f: 2500, dur: 0.8, peak: 0.4 });
        break;
      }
      case 'overlord': {
        const o = this.out(pos, v * 1.2, 0.7);
        this.tone(o, { type: 'sawtooth', f: 40, f1: 28, dur: 2.2, peak: 0.6 });
        this.tone(o, { type: 'square', f: 62, f1: 45, dur: 2, peak: 0.3, detune: 25 });
        this.tone(o, { type: 'sawtooth', f: 220, f1: 140, dur: 1.6, peak: 0.12 });
        this.noise(o, { type: 'lowpass', f: 700, dur: 2.2, peak: 0.8 });
        break;
      }
      case 'freeze': { const o = this.out(pos, v * 0.6, 0.3); this.noise(o, { type: 'highpass', f: 4000, f1: 8000, dur: 0.5, peak: 0.6 }); this.tone(o, { type: 'sine', f: 2400, f1: 3600, dur: 0.4, peak: 0.15 }); break; }
      case 'shatter': { const o = this.out(pos, v * 0.7, 0.3); for (let i = 0; i < 6; i++) this.tone(o, { t: Math.random() * 0.12, type: 'triangle', f: 3000 + Math.random() * 3000, dur: 0.15, peak: 0.2 }); this.noise(o, { type: 'highpass', f: 4000, dur: 0.25, peak: 0.6 }); break; }
      case 'click': { const o = this.out(null, 0.3, 0); this.noise(o, { type: 'highpass', f: 2000, dur: 0.02, peak: 0.8 }); break; }
      case 'revive': {
        const o = this.out(null, 0.7, 0.4);
        [392, 523, 659, 784].forEach((f, i) => this.tone(o, { t: i * 0.1, type: 'sine', f, dur: 0.7, peak: 0.25 }));
        break;
      }
      case 'streak': { const o = this.out(null, 0.5, 0.3); [988, 1319].forEach((f, i) => this.tone(o, { t: i * 0.08, type: 'square', f, dur: 0.15, peak: 0.12 })); break; }
      case 'locked': { const o = this.out(pos, v, 0.4); this.noise(o, { type: 'lowpass', f: 700, f1: 100, dur: 0.6, peak: 1 }); this.tone(o, { type: 'square', f: 140, f1: 70, dur: 0.3, peak: 0.25 }); this.noise(o, { t: 0.25, type: 'bandpass', f: 2200, q: 6, dur: 0.15, peak: 0.8 }); break; }
      case 'footsteps': { const o = this.out(pos, v, 0.2); for (let i = 0; i < 6; i++) this.noise(o, { t: i * 0.33, type: 'lowpass', f: 450, dur: 0.1, peak: 0.9 }); break; }
      // Commander UI
      case 'ui': { const o = this.out(null, 0.3, 0); this.tone(o, { type: 'sine', f: opts.f || 900, dur: 0.06, peak: 0.4 }); break; }
      case 'spawnCmd': { const o = this.out(null, 0.35, 0.2); this.tone(o, { type: 'sawtooth', f: 90, f1: 220, dur: 0.25, peak: 0.25 }); this.noise(o, { type: 'bandpass', f: 600, q: 2, dur: 0.25, peak: 0.4 }); break; }
      default: break;
    }
  }

  // ---------------- continuous loops ----------------
  startAmbient() {
    if (!this.ctx || this.loops.amb) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 320;
    const g = ctx.createGain(); g.gain.value = 0.25;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.08;
    const lg = ctx.createGain(); lg.gain.value = 0.15; lfo.connect(lg).connect(g.gain);
    src.connect(lp).connect(g).connect(this.amb);
    const d1 = ctx.createOscillator(); d1.type = 'sawtooth'; d1.frequency.value = 41.2;
    const d2 = ctx.createOscillator(); d2.type = 'sawtooth'; d2.frequency.value = 61.9;
    const dl = ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 140;
    const dg = ctx.createGain(); dg.gain.value = 0.06;
    d1.connect(dl); d2.connect(dl); dl.connect(dg).connect(this.amb);
    src.start(); lfo.start(); d1.start(); d2.start();
    this.loops.amb = { stop: () => { [src, lfo, d1, d2].forEach((n) => { try { n.stop(); } catch { /* */ } }); } };
  }

  /** Rain bed; returns {setVol, stop}. */
  startRain() {
    if (!this.ctx) return null;
    if (this.loops.rain) return this.loops.rain;
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    src.connect(hp).connect(lp).connect(g).connect(this.amb);
    src.start();
    const h = {
      setVol: (v) => g.gain.setTargetAtTime(Math.max(0.0001, v), this.now, 0.8),
      stop: () => { try { src.stop(); } catch { /* */ } this.loops.rain = null; },
    };
    this.loops.rain = h;
    return h;
  }

  /** Helicopter rotor loop with positional updates. */
  startHeli() {
    if (!this.ctx || this.loops.heli) return this.loops.heli;
    const ctx = this.ctx;
    const p = ctx.createPanner();
    p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 8; p.rolloffFactor = 0.8;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    p.connect(this.sfx);
    g.connect(p);
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
    const am = ctx.createGain(); am.gain.value = 0.5;
    const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 17;
    const lg = ctx.createGain(); lg.gain.value = 0.5; lfo.connect(lg).connect(am.gain);
    src.connect(lp).connect(am).connect(g);
    const whine = ctx.createOscillator(); whine.type = 'sawtooth'; whine.frequency.value = 420;
    const wg = ctx.createGain(); wg.gain.value = 0.03; whine.connect(wg).connect(g);
    src.start(); lfo.start(); whine.start();
    const h = {
      setPos: (x, y, z) => { if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); },
      setVol: (v) => g.gain.setTargetAtTime(Math.max(0.0001, v), this.now, 0.3),
      stop: () => { [src, lfo, whine].forEach((n) => { try { n.stop(); } catch { /* */ } }); this.loops.heli = null; },
    };
    this.loops.heli = h;
    return h;
  }

  stopAll() {
    for (const k of Object.keys(this.loops)) { this.loops[k]?.stop(); delete this.loops[k]; }
  }
}
