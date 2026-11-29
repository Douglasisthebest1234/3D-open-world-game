'use strict';
/* =========================================================================
 * audio.js — Fully procedural sound.  WebAudio synthesises ambient nature
 * layers (wind, rain, surf, waterfalls, lava, birdsong, crickets, cave
 * drips), a gentle generative soundtrack, and every sound effect.  No audio
 * files are needed.
 * ========================================================================= */

const PENTA = [0, 2, 4, 7, 9];
const CHORDS = [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14], [2, 5, 9], [-5, -1, 2]];

class AudioSystem {
  constructor(game) {
    this.game = game;
    this.ctx = null;
    this.ready = false;
    this.layers = {};
    this.birdTimer = 2;
    this.cricketTimer = 0;
    this.dripTimer = 3;
    this.musicTimer = 2;
    this.chordIdx = 0;
    this.chordTimer = 0;
    this.envTimer = 0;
    this.nearOcean = 0;
    this.lastPlay = {};
  }

  init() {
    if (this.ready) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.music = c.createGain(); this.music.connect(this.master);
    this.amb = c.createGain(); this.amb.connect(this.master);
    // Shared reverb for music and birds.
    this.reverb = c.createConvolver();
    this.reverb.buffer = this.makeImpulse(2.6);
    this.reverbGain = c.createGain(); this.reverbGain.gain.value = 0.35;
    this.reverb.connect(this.reverbGain); this.reverbGain.connect(this.master);
    // Noise buffers.
    const len = c.sampleRate * 2;
    this.noise = c.createBuffer(1, len, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.brown = c.createBuffer(1, len, c.sampleRate);
    const bd = this.brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = last * 3.5; }
    this.buildLayers();
    this.applyVolumes();
    this.ready = true;
  }

  makeImpulse(sec) {
    const c = this.ctx, len = Math.floor(c.sampleRate * sec);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
    }
    return buf;
  }

  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(SETTINGS.masterVolume, t, 0.05);
    this.sfx.gain.setTargetAtTime(SETTINGS.sfxVolume, t, 0.05);
    this.music.gain.setTargetAtTime(SETTINGS.musicVolume * 0.6, t, 0.05);
    this.amb.gain.setTargetAtTime(SETTINGS.ambientVolume, t, 0.05);
  }

  loopNoise(buffer, filterType, freq, q) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = buffer; src.loop = true;
    src.loopStart = Math.random();
    const f = c.createBiquadFilter();
    f.type = filterType; f.frequency.value = freq; f.Q.value = q || 0.7;
    const g = c.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(this.amb);
    src.start(0, Math.random() * 1.5);
    return { src, f, g, level: 0 };
  }

  buildLayers() {
    this.layers.wind = this.loopNoise(this.noise, 'bandpass', 500, 0.6);
    this.layers.rain = this.loopNoise(this.noise, 'highpass', 1800, 0.5);
    this.layers.rainLow = this.loopNoise(this.brown, 'lowpass', 700, 0.5);
    this.layers.waves = this.loopNoise(this.brown, 'lowpass', 600, 0.6);
    this.layers.fall = this.loopNoise(this.noise, 'lowpass', 1100, 0.4);
    this.layers.lava = this.loopNoise(this.brown, 'lowpass', 220, 1);
    this.layers.cave = this.loopNoise(this.brown, 'lowpass', 160, 0.8);
    this.layers.water = this.loopNoise(this.brown, 'lowpass', 350, 0.5);
  }

  setLayer(name, target, dt, rate) {
    const L = this.layers[name];
    if (!L) return;
    L.level = U.damp(L.level, target, rate || 1.5, dt);
    L.g.gain.setTargetAtTime(L.level, this.ctx.currentTime, 0.1);
  }

  /* ------------------------------------------------------------ synth helpers */
  env(g, t, vol, a, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }

  tone(freq, dur, o) {
    o = o || {};
    const c = this.ctx, t = c.currentTime + (o.delay || 0);
    const osc = c.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + dur);
    if (o.detune) osc.detune.value = o.detune;
    const g = c.createGain();
    this.env(g, t, (o.vol || 0.3) * (o.volume !== undefined ? o.volume : 1), o.a || 0.005, dur);
    let node = osc;
    if (o.filter) {
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.filter;
      osc.connect(f); node = f;
    }
    node.connect(g);
    g.connect(o.bus || this.sfx);
    if (o.reverb) g.connect(this.reverb);
    osc.start(t); osc.stop(t + (o.a || 0.005) + dur + 0.05);
  }

  burst(dur, o) {
    o = o || {};
    const c = this.ctx, t = c.currentTime + (o.delay || 0);
    const src = c.createBufferSource();
    src.buffer = o.brown ? this.brown : this.noise;
    const f = c.createBiquadFilter();
    f.type = o.ft || 'bandpass';
    f.frequency.setValueAtTime(o.f || 1000, t);
    if (o.fTo) f.frequency.exponentialRampToValueAtTime(o.fTo, t + dur);
    f.Q.value = o.q || 1;
    const g = c.createGain();
    this.env(g, t, (o.vol || 0.3) * (o.volume !== undefined ? o.volume : 1), o.a || 0.003, dur);
    src.connect(f); f.connect(g); g.connect(o.bus || this.sfx);
    if (o.reverb) g.connect(this.reverb);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.1);
  }

  /* ------------------------------------------------------------ sound effects */
  play(name, opts) {
    if (!this.ready || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (this.lastPlay[name] && now - this.lastPlay[name] < 0.03) return;
    this.lastPlay[name] = now;
    const o = opts || {};
    const v = o.volume !== undefined ? o.volume : 1;
    const dl = o.delay || 0;
    const r = Math.random();
    switch (name) {
      case 'step': this.burst(0.07, { f: 300 + r * 300, q: 0.8, vol: 0.06 * v, ft: 'lowpass', delay: dl }); break;
      case 'stepWater': this.burst(0.12, { f: 900 + r * 500, q: 1.5, vol: 0.06 * v, delay: dl }); break;
      case 'stepSnow': this.burst(0.1, { f: 2200 + r * 800, q: 0.7, vol: 0.05 * v, ft: 'highpass', delay: dl }); break;
      case 'jump': this.burst(0.12, { f: 400, fTo: 900, q: 1, vol: 0.06 * v }); break;
      case 'land': this.burst(0.16, { f: 180, q: 0.8, vol: 0.18 * v, ft: 'lowpass', brown: true }); break;
      case 'swing': this.burst(0.18, { f: 700, fTo: 2400, q: 2, vol: 0.12 * v }); break;
      case 'chop':
        this.tone(170 + r * 30, 0.12, { type: 'triangle', vol: 0.25 * v, to: 90 });
        this.burst(0.08, { f: 1400, q: 2, vol: 0.18 * v });
        break;
      case 'mine':
        this.tone(1300 + r * 300, 0.18, { type: 'square', vol: 0.06 * v, filter: 3000 });
        this.tone(2600 + r * 400, 0.12, { type: 'sine', vol: 0.08 * v });
        this.burst(0.06, { f: 3000, q: 1.5, vol: 0.15 * v });
        break;
      case 'gather': this.burst(0.15, { f: 2000, fTo: 900, q: 1.2, vol: 0.1 * v }); this.tone(660, 0.1, { vol: 0.05 * v, delay: 0.05 }); break;
      case 'pickup': this.tone(880 + r * 60, 0.09, { vol: 0.08 * v }); this.tone(1320, 0.12, { vol: 0.06 * v, delay: 0.06 }); break;
      case 'hit': this.burst(0.1, { f: 600, q: 1, vol: 0.25 * v }); this.tone(140, 0.12, { type: 'triangle', vol: 0.2 * v, to: 70 }); break;
      case 'hurt': this.tone(220, 0.25, { type: 'sawtooth', vol: 0.12 * v, to: 110, filter: 900 }); this.burst(0.12, { f: 500, q: 1, vol: 0.18 * v }); break;
      case 'creatureDie': this.tone(320, 0.4, { type: 'triangle', vol: 0.12 * v, to: 90 }); break;
      case 'death':
        [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.7, { type: 'triangle', vol: 0.15 * v, delay: i * 0.25, reverb: true }));
        break;
      case 'eat': for (let i = 0; i < 3; i++) this.burst(0.06, { f: 700 + Math.random() * 400, q: 2, vol: 0.12 * v, delay: i * 0.12 }); break;
      case 'drink': for (let i = 0; i < 3; i++) this.tone(400 + i * 80, 0.1, { vol: 0.1 * v, to: 700 + i * 80, delay: i * 0.13 }); break;
      case 'equip': this.burst(0.12, { f: 1800, q: 3, vol: 0.12 * v }); this.tone(520, 0.1, { type: 'triangle', vol: 0.08 * v, delay: 0.04 }); break;
      case 'craft':
        this.tone(300, 0.08, { type: 'triangle', vol: 0.15 * v }); this.burst(0.06, { f: 2000, vol: 0.1 * v, delay: 0.1 });
        this.tone(660, 0.18, { vol: 0.1 * v, delay: 0.2 }); this.tone(990, 0.25, { vol: 0.08 * v, delay: 0.28, reverb: true });
        break;
      case 'build':
        for (let i = 0; i < 3; i++) { this.tone(180 - i * 10, 0.1, { type: 'triangle', vol: 0.2 * v, to: 100, delay: i * 0.13 }); this.burst(0.05, { f: 1200, vol: 0.1 * v, delay: i * 0.13 }); }
        break;
      case 'unlock':
        [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.35, { vol: 0.09 * v, delay: i * 0.08, reverb: true }));
        break;
      case 'discover':
        [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.7, { type: 'triangle', vol: 0.08 * v, delay: i * 0.12, reverb: true }));
        break;
      case 'achievement':
        [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.6, { vol: 0.08 * v, delay: i * 0.09, reverb: true }));
        this.tone(262, 1.2, { type: 'triangle', vol: 0.08 * v, reverb: true });
        break;
      case 'victory':
        [392, 494, 587, 784, 988].forEach((f, i) => this.tone(f, 0.8, { type: 'triangle', vol: 0.11 * v, delay: i * 0.14, reverb: true }));
        this.tone(196, 2, { type: 'sawtooth', vol: 0.05 * v, filter: 800, reverb: true });
        break;
      case 'chest':
        this.tone(200, 0.25, { type: 'triangle', vol: 0.15 * v, to: 330 });
        [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.3, { vol: 0.07 * v, delay: 0.2 + i * 0.07, reverb: true }));
        break;
      case 'dig': for (let i = 0; i < 3; i++) this.burst(0.15, { f: 300, q: 0.7, vol: 0.2 * v, ft: 'lowpass', brown: true, delay: i * 0.28 }); break;
      case 'ui': this.tone(1000, 0.04, { vol: 0.04 * v }); break;
      case 'error': this.tone(180, 0.15, { type: 'square', vol: 0.05 * v, filter: 800 }); this.tone(150, 0.2, { type: 'square', vol: 0.05 * v, filter: 800, delay: 0.1 }); break;
      case 'plant': this.burst(0.2, { f: 400, q: 0.6, vol: 0.12 * v, ft: 'lowpass', brown: true }); this.tone(880, 0.15, { vol: 0.05 * v, delay: 0.15 }); break;
      case 'splash': this.burst(0.5, { f: 1200, fTo: 400, q: 0.7, vol: 0.25 * v }); break;
      case 'splashSmall': this.burst(0.2, { f: 1600, fTo: 700, q: 0.9, vol: 0.12 * v }); break;
      case 'magic':
        this.tone(660, 0.3, { type: 'sine', vol: 0.1 * v, to: 1320, reverb: true });
        this.burst(0.25, { f: 4000, q: 4, vol: 0.06 * v });
        break;
      case 'enemyCast': this.tone(300, 0.4, { type: 'sawtooth', vol: 0.06 * v, to: 600, filter: 1500, reverb: true }); break;
      case 'slam':
        this.tone(70, 0.6, { type: 'sine', vol: 0.4 * v, to: 35 });
        this.burst(0.5, { f: 200, q: 0.5, vol: 0.35 * v, ft: 'lowpass', brown: true });
        break;
      case 'thunder': {
        const d = dl;
        this.burst(0.25, { f: 2000, q: 0.4, vol: 0.25 * v, ft: 'lowpass', delay: d });
        this.burst(2.8, { f: 260, fTo: 60, q: 0.4, vol: 0.55 * v, ft: 'lowpass', brown: true, delay: d + 0.05, a: 0.05 });
        break;
      }
      case 'portal':
        this.tone(220, 1.2, { vol: 0.12 * v, to: 880, reverb: true });
        this.tone(330, 1.2, { vol: 0.08 * v, to: 1320, delay: 0.1, reverb: true });
        break;
      case 'sleep': [523, 440, 392, 330].forEach((f, i) => this.tone(f, 0.8, { vol: 0.07 * v, delay: i * 0.3, reverb: true })); break;
      case 'bite': this.tone(1200, 0.06, { vol: 0.12 * v }); this.burst(0.2, { f: 1500, q: 1, vol: 0.15 * v, delay: 0.05 }); break;
      case 'cast': this.burst(0.3, { f: 900, fTo: 3000, q: 2, vol: 0.08 * v }); this.burst(0.2, { f: 1500, q: 1, vol: 0.1 * v, delay: 0.45 }); break;
      case 'glide': this.burst(0.5, { f: 600, fTo: 1200, q: 0.6, vol: 0.08 * v }); break;
      case 'trade': this.tone(1568, 0.1, { vol: 0.08 * v }); this.tone(2093, 0.15, { vol: 0.07 * v, delay: 0.08 }); break;
      case 'boat': this.burst(0.6, { f: 500, q: 0.6, vol: 0.15 * v, ft: 'lowpass', brown: true }); break;
      default: break;
    }
  }

  /* ------------------------------------------------------------ ambience */
  chirp(when, base, vol) {
    const n = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) {
      const f = base * (1 + Math.random() * 0.4);
      this.tone(f, 0.06 + Math.random() * 0.06, { vol, to: f * (Math.random() < 0.5 ? 1.4 : 0.75), delay: when + i * (0.08 + Math.random() * 0.06), bus: this.amb, reverb: true });
    }
  }

  update(dt) {
    if (!this.ready) return;
    const g = this.game;
    const menu = g.state === 'menu';
    const inside = !!g.interior;
    const night = g.sky ? g.sky.night : 0;
    const w = g.weather;
    const pl = g.player;
    const camY = g.camera.position.y;
    this.envTimer -= dt;
    if (this.envTimer <= 0 && g.terrain) {
      this.envTimer = 1;
      let ocean = 0;
      const p = menu ? g.camera.position : pl.pos;
      for (let i = 0; i < 8; i++) {
        const a = i * 0.785;
        if (g.terrain.height(p.x + Math.cos(a) * 30, p.z + Math.sin(a) * 30) < -1.5) ocean++;
      }
      this.nearOcean = ocean / 8;
    }
    const altitude = U.clamp((camY - 40) / 120, 0, 1);
    const windT = inside ? 0 : (0.05 + (w ? w.windStrength : 0.3) * 0.12 + altitude * 0.15);
    this.setLayer('wind', windT, dt);
    this.layers.wind.f.frequency.setTargetAtTime(380 + Math.sin(performance.now() * 0.0004) * 160 + altitude * 300, this.ctx.currentTime, 0.3);
    this.setLayer('rain', inside ? 0 : (w ? w.rain : 0) * 0.22, dt);
    this.setLayer('rainLow', inside ? 0 : (w ? w.rain : 0) * 0.25, dt);
    const waveLfo = 0.6 + 0.4 * Math.sin(performance.now() * 0.0007);
    this.setLayer('waves', inside ? 0 : this.nearOcean * 0.4 * waveLfo, dt, 3);
    const fallD = g.landmarks ? g.landmarks.nearestWater : Infinity;
    this.setLayer('fall', inside ? 0 : U.clamp(1 - fallD / 80, 0, 1) * 0.35, dt);
    const lavaD = g.landmarks ? g.landmarks.nearestLava : Infinity;
    this.setLayer('lava', inside ? 0 : U.clamp(1 - lavaD / 70, 0, 1) * 0.5, dt);
    this.setLayer('cave', inside ? 0.35 : 0, dt);
    this.setLayer('water', !menu && pl && pl.swimming && pl.underwater ? 0.4 : 0, dt, 4);

    // Birds by day, crickets by night, drips underground.
    const raining = w && w.rain > 0.3;
    if (!inside && night < 0.4 && !raining && camY < 160) {
      this.birdTimer -= dt;
      if (this.birdTimer <= 0) {
        this.birdTimer = 0.8 + Math.random() * 3.5;
        const seaside = this.nearOcean > 0.4;
        this.chirp(0, seaside ? 900 + Math.random() * 300 : 2200 + Math.random() * 2400, seaside ? 0.03 : 0.025);
      }
    }
    if (!inside && night > 0.5 && !raining) {
      this.cricketTimer -= dt;
      if (this.cricketTimer <= 0) {
        this.cricketTimer = 0.6 + Math.random() * 1.2;
        const f = 4200 + Math.random() * 600;
        for (let i = 0; i < 3; i++) this.tone(f, 0.03, { vol: 0.012, delay: i * 0.06, bus: this.amb, type: 'square', filter: 6000 });
      }
    }
    if (inside) {
      this.dripTimer -= dt;
      if (this.dripTimer <= 0) {
        this.dripTimer = 1 + Math.random() * 4;
        const f = 1200 + Math.random() * 1200;
        this.tone(f, 0.12, { vol: 0.05, to: f * 0.5, bus: this.amb, reverb: true });
      }
    }
    this.updateMusic(dt, night, inside, menu);
  }

  /* ------------------------------------------------------------ music */
  updateMusic(dt, night, inside, menu) {
    if (SETTINGS.musicVolume <= 0) return;
    const boss = this.game.wildlife && this.game.state === 'playing' && this.game.wildlife.activeBoss();
    this.chordTimer -= dt;
    const root = boss ? 146.8 : night > 0.5 || inside ? 196 : 261.6;
    if (this.chordTimer <= 0) {
      this.chordTimer = boss ? 4 : 8;
      this.chordIdx = (this.chordIdx + 1 + Math.floor(Math.random() * 2)) % CHORDS.length;
      const ch = CHORDS[this.chordIdx];
      for (const semi of ch) {
        const f = root * Math.pow(2, semi / 12) * 0.5;
        this.tone(f, boss ? 3.8 : 7.5, { type: boss ? 'sawtooth' : 'triangle', vol: boss ? 0.035 : 0.045, a: boss ? 0.3 : 1.8, bus: this.music, filter: boss ? 900 : 1400, reverb: true });
        this.tone(f * 1.002, boss ? 3.8 : 7.5, { type: 'sine', vol: 0.03, a: 2, bus: this.music, reverb: true });
      }
    }
    this.musicTimer -= dt;
    if (this.musicTimer <= 0) {
      const sparse = menu ? 0.6 : inside ? 1.6 : 1.1;
      this.musicTimer = (boss ? 0.25 : 0.45 + Math.random() * 1.4) * sparse;
      if (!boss && Math.random() < 0.3) return;
      const ch = CHORDS[this.chordIdx];
      const deg = Math.random() < 0.6 ? ch[Math.floor(Math.random() * ch.length)] : PENTA[Math.floor(Math.random() * PENTA.length)];
      const oct = Math.random() < 0.3 ? 2 : 1;
      const f = root * Math.pow(2, deg / 12) * oct;
      this.tone(f, boss ? 0.3 : 1.4, { type: boss ? 'square' : 'sine', vol: boss ? 0.02 : 0.05, a: 0.01, bus: this.music, filter: boss ? 1800 : undefined, reverb: true });
      if (!boss && Math.random() < 0.25) this.tone(f * 1.5, 1.6, { type: 'sine', vol: 0.025, delay: 0.18, bus: this.music, reverb: true });
    }
  }
}
