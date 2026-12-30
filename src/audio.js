// Everything you hear is synthesised here: an original piece on the
// five notes of raga Durga (Sa Re Ma Pa Dha, here D E G A B) over a tanpura drone. It tightens with suspicion.
import { load, save } from './store.js';

const midi = n => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [[38, 57, 62, 64, 69], [38, 57, 62, 67, 71], [43, 55, 59, 62, 67], [45, 57, 62, 64, 69], [38, 59, 62, 67, 69], [40, 55, 59, 64, 71], [43, 55, 62, 67, 71], [45, 57, 62, 64, 69]];
const PLUCK = [0, 3, 1, 4, 2, 3, 1, 2, 4, 1, 3, 2, 0, 2, 4, 3];

export class Sound {
  constructor() { this.ctx = null; this.muted = load('muted') === '1'; this.level = 0; this.tension = 0; this.alarm = false; this.playing = false; this.last = {}; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 0.85;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; this.out.connect(comp).connect(c.destination);
    this.music = c.createGain(); this.music.gain.value = 1.5; this.music.connect(this.out);
    this.fx = c.createGain(); this.fx.gain.value = 1.3; this.fx.connect(this.out);
    const ir = c.createBuffer(2, c.sampleRate * 3.2, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2.8; }
    this.verb = c.createConvolver(); this.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = 0.5; this.verb.connect(vg).connect(this.out);
    this.wetM = c.createGain(); this.wetM.gain.value = 0.5; this.music.connect(this.wetM).connect(this.verb);
    this.wetF = c.createGain(); this.wetF.gain.value = 0.22; this.fx.connect(this.wetF).connect(this.verb);
    const nb = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.sea(); this.step = 0; this.nextT = c.currentTime + 0.1; this.timer = setInterval(() => this.schedule(), 60);
  }
  setMuted(m) { this.muted = m; save('muted', m ? '1' : '0'); if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.03); }
  suspend(on) { if (this.ctx) on ? this.ctx.suspend() : this.ctx.resume(); }

  tone({ f = 440, f2, type = 'sine', t = 0, a = 0.005, d = 0.2, g = 0.2, to, cut, q = 1, pan = 0 }) {
    const c = this.ctx; if (!c) return; const s = t || c.currentTime, o = c.createOscillator(), e = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, s); if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + a + d);
    e.gain.setValueAtTime(0.0001, s); e.gain.exponentialRampToValueAtTime(g, s + a); e.gain.exponentialRampToValueAtTime(0.0001, s + a + d);
    let n = o; if (cut) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(cut, s); l.Q.value = q; n.connect(l); n = l; }
    n.connect(e); let tail = e; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); e.connect(p); tail = p; } tail.connect(to || this.fx); o.start(s); o.stop(s + a + d + 0.05);
  }
  hiss({ t = 0, d = 0.2, g = 0.2, f = 1200, f2, type = 'bandpass', q = 1, to, a = 0.004 }) {
    const c = this.ctx; if (!c) return; const s = t || c.currentTime, b = c.createBufferSource(), l = c.createBiquadFilter(), e = c.createGain(); b.buffer = this.noise; b.loop = true; l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, s); if (f2) l.frequency.exponentialRampToValueAtTime(f2, s + d);
    e.gain.setValueAtTime(0.0001, s); e.gain.exponentialRampToValueAtTime(g, s + a); e.gain.exponentialRampToValueAtTime(0.0001, s + a + d); b.connect(l).connect(e).connect(to || this.fx); b.start(s, Math.random()); b.stop(s + a + d + 0.05);
  }
  // plucked string with a buzzing bridge; sitar notes slide up into pitch
  string(f, t, d, g, to, bend) {
    const c = this.ctx, o = c.createOscillator(), l = c.createBiquadFilter(), e = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(bend ? f * 0.944 : f, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
    l.type = 'bandpass'; l.Q.value = 1.6; l.frequency.setValueAtTime(f * 9, t); l.frequency.exponentialRampToValueAtTime(f * 2.2, t + d); e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(g, t + 0.006); e.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(l).connect(e).connect(to); o.start(t); o.stop(t + d + 0.05);
  }
  sea() { const c = this.ctx, b = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(), lf = c.createOscillator(), lg = c.createGain(); b.buffer = this.noise; b.loop = true; l.type = 'lowpass'; l.frequency.value = 420; g.gain.value = 0.035; lf.frequency.value = 0.11; lg.gain.value = 0.018; lf.connect(lg).connect(g.gain); b.connect(l).connect(g).connect(this.out); b.start(); lf.start(); }

  // ---- music: sixteenth-note look-ahead scheduler ----
  schedule() {
    const c = this.ctx; if (c.state !== 'running') return;
    if (this.nextT < c.currentTime - 0.3) this.nextT = c.currentTime + 0.05;
    while (this.nextT < c.currentTime + 0.18) { this.beat(this.step++, this.nextT); const bpm = 76 + this.level * 5 + (this.alarm ? 34 : this.tension * 10); this.nextT += 60 / bpm / 4; }
  }
  beat(n, t) {
    const s = n % 16, bar = Math.floor(n / 16), ch = CHORDS[(bar >> (this.alarm ? 0 : 1)) % 8], M = this.music, T = this.tension;
    if (s === 0 && (this.alarm || bar % 2 === 0)) {
      const len = this.alarm ? 2 : 6.4;
      for (const m of ch.slice(1)) for (const det of [-4, 5]) { const c = this.ctx, o = c.createOscillator(), l = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = midi(m); o.detune.value = det; l.type = 'lowpass'; l.frequency.setValueAtTime(260, t); l.frequency.linearRampToValueAtTime(620 + this.level * 130 + T * 900, t + len * 0.45); l.frequency.linearRampToValueAtTime(260, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.022, t + len * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.8); o.connect(l).connect(g).connect(M); o.start(t); o.stop(t + len + 0.9); }
      this.tone({ f: midi(ch[0]), type: 'triangle', t, a: 0.05, d: len, g: 0.2, to: M });
    }
    // tanpura: Pa, high Sa, high Sa, low Sa, turning for ever
    if (s % 4 === 0) this.string(midi([45, 50, 50, 38][s / 4]), t, 2.6, 0.05, M);
    if (!this.playing) { if (s % 8 === 4) this.tone({ f: midi(ch[1 + (bar * 3 + s) % 4] + 12), t, d: 1.8, g: 0.045, to: M, pan: Math.sin(n) * 0.6 }); return; }
    // glass plucks
    if (this.alarm || (s % 2 === 0 && (s % 4 === 0 || (n * 7) % 5 < 2 + this.level * 0.5))) { const m = ch[PLUCK[(n + bar * 3) % 16] % 4 + 1] + (s % 8 === 6 ? 24 : 12); this.string(midi(m), t, this.alarm ? 0.35 : 1.2, 0.06, M, true); }
    // heartbeat grows with level and suspicion
    if (s === 0 || s === 3 || (this.alarm && s % 4 === 0)) this.tone({ f: 92, f2: 38, t, d: 0.26, g: 0.24 + T * 0.25, to: M });
    // tabla: the ringing right-hand stroke
    if ([3, 6, 10, 11, 14].includes(s) && (this.level > 0 || s === 6 || s === 14)) this.tone({ f: s % 2 ? 330 : 294, f2: s % 2 ? 300 : 288, t, a: 0.002, d: 0.16, g: 0.045 + T * 0.04, to: M });
    if (this.level > 1 && s % 4 === 2) this.hiss({ t, d: 0.05, g: 0.025 + this.level * 0.006, f: 7000, type: 'highpass', to: M });
    if (this.level > 2 && s === 8) this.hiss({ t, d: 0.18, g: 0.05, f: 1800, q: 0.7, to: M });
    if (this.alarm) { this.tone({ f: midi(ch[0] + (s % 4 === 3 ? 12 : 0)), type: 'sawtooth', t, d: 0.13, g: 0.13, cut: 700, q: 5, to: M }); if (s % 8 === 0) { this.tone({ f: 587, f2: 440, type: 'sawtooth', t, a: 0.03, d: 0.5, g: 0.05, cut: 1500, to: M }); } }
    else if (T > 0.35 && s % 2 === 0) this.tone({ f: midi(ch[0] + 24 + (s % 4 ? 1 : 0)), type: 'triangle', t, d: 0.12, g: 0.06 * T, to: M });
  }

  gate(name, ms) { const n = performance.now(); if (n - (this.last[name] || 0) < ms) return false; this.last[name] = n; return true; }
  play(e) {
    if (!this.ctx) return; const pan = (e.x || 0) / 16, r = 0.96 + Math.random() * 0.08;
    switch (e.type) {
      case 'fire': if (e.from === 'player') { this.tone({ f: (880 + e.power * 240) * r, f2: 210, type: 'triangle', d: 0.1 + e.power * 0.16, g: 0.16 + e.power * 0.14, pan }); if (e.power > 0.8) { this.tone({ f: 1760 * r, d: 0.4, g: 0.05, pan }); this.hiss({ f: 3000, f2: 500, d: 0.16, g: 0.08 }); } } else if (this.gate('ff', 60)) this.tone({ f: (e.from === 'ally' ? 760 : 520) * r, f2: 190, d: 0.12, g: e.from === 'ally' ? 0.08 : 0.035, pan }); break;
      case 'bossHit': if (e.from === 'fleet' && !this.gate('fh', 80)) break; this.tone({ f: (170 + (e.power || 0) * 60) * r, f2: 60, type: 'square', d: 0.14, g: e.from === 'fleet' ? 0.03 : 0.08 + (e.power || 0) * 0.08, cut: 900, pan }); this.tone({ f: 1240 * r, d: 0.35, g: 0.02 + (e.power || 0) * 0.05, pan }); this.tone({ f: 1873 * r, d: 0.25, g: 0.012 + (e.power || 0) * 0.03, pan }); break;
      case 'bossFire': if (this.gate('bf', 45)) { this.tone({ f: 210 * r, f2: 70, type: 'sawtooth', d: 0.2, g: 0.13, cut: 1200, pan }); this.hiss({ f: 900, f2: 200, d: 0.16, g: 0.12 }); } break;
      case 'shipDown': for (let i = 0; i < 6; i++) this.tone({ f: 1500 + Math.random() * 3200, t: this.ctx.currentTime + i * 0.028, d: 0.2 + Math.random() * 0.4, g: 0.035, pan }); this.hiss({ f: 2600, f2: 300, d: 0.4, g: 0.2 }); this.tone({ f: 130, f2: 40, d: 0.3, g: 0.2, pan }); if (e.role === 'player') { this.tone({ f: 220, f2: 36, type: 'sawtooth', d: 1.8, g: 0.28, cut: 900 }); this.hiss({ f: 1500, f2: 80, d: 1.6, g: 0.35 }); } break;
      case 'playerHit': this.tone({ f: 320, f2: 80, type: 'square', d: 0.35, g: 0.2, cut: 1400 }); this.hiss({ f: 2200, f2: 300, d: 0.35, g: 0.28 }); break;
      case 'allyHit': this.tone({ f: 420, f2: 160, type: 'triangle', d: 0.2, g: 0.14, pan }); break;
      case 'flakBurst': this.hiss({ f: 1600, f2: 120, d: 0.4, g: 0.3 }); this.tone({ f: 120, f2: 40, d: 0.3, g: 0.26, pan }); break;
      case 'beamWarn': this.tone({ f: 180, f2: 1100, type: 'sawtooth', a: 0.7, d: 0.35, g: 0.09, cut: 1800, pan }); break;
      case 'beamFire': this.tone({ f: 75, f2: 48, type: 'sawtooth', d: 0.7, g: 0.32, cut: 700, pan }); this.hiss({ f: 700, f2: 2600, d: 0.6, g: 0.25 }); break;
      case 'charge': [74, 76, 81, 86].forEach((m, i) => this.tone({ f: midi(m), t: this.ctx.currentTime + i * 0.09, d: 0.9, g: 0.1 })); break;
      case 'wake': [62, 67, 69, 71, 74, 79, 86].forEach((m, i) => this.tone({ f: midi(m), type: i % 2 ? 'sine' : 'triangle', t: this.ctx.currentTime + i * 0.065, d: 1.5, g: 0.1 })); break;
      case 'eye': [50, 57, 62, 69, 74].forEach((m, i) => this.tone({ f: midi(m), t: this.ctx.currentTime + i * 0.16, a: 0.12, d: 1.8, g: 0.09 })); break;
      case 'phase': this.tone({ f: 60, f2: 190, type: 'sawtooth', a: 0.2, d: 0.9, g: 0.25, cut: 800 }); this.hiss({ f: 300, f2: 1800, d: 0.9, g: 0.22 }); break;
      case 'discovered': for (let i = 0; i < 4; i++) { const t = this.ctx.currentTime + i * 0.46; this.tone({ f: 392, f2: 740, type: 'sawtooth', t, a: 0.2, d: 0.24, g: 0.17, cut: 2300 }); this.tone({ f: 196, f2: 370, type: 'square', t, a: 0.2, d: 0.24, g: 0.09, cut: 1500 }); } this.tone({ f: 55, f2: 34, type: 'sawtooth', d: 1.8, g: 0.35, cut: 500 }); break;
      case 'bossDown': this.tone({ f: 293.7, type: 'triangle', d: 3.5, g: 0.2 }); this.tone({ f: 881, d: 2.6, g: 0.08 }); this.hiss({ f: 900, f2: 120, d: 2.8, g: 0.2 }); [50, 57, 62, 64, 67, 69, 71, 74].forEach((m, i) => this.tone({ f: midi(m), t: this.ctx.currentTime + 1 + i * 0.12, a: 0.03, d: 2.6, g: 0.09 })); break;
      case 'boom': if (this.gate('boom', 90)) { const f = midi([74, 76, 79, 81, 83][Math.random() * 5 | 0]); this.tone({ f, d: 1.4, g: 0.05 }); this.tone({ f: f * 2.76, d: 0.7, g: 0.018 }); } break;
      case 'thunder': this.hiss({ f: 260, f2: 60, type: 'lowpass', a: 0.15, d: 3, g: 0.3 }); break;
      case 'ui': this.tone({ f: 587, d: 0.25, g: 0.07 }); this.tone({ f: 880, d: 0.35, g: 0.05 }); break;
    }
  }
}
