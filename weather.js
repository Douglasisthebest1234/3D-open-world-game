'use strict';
/* =========================================================================
 * weather.js — Dynamic weather: clear skies, overcast, rain, thunderstorms
 * with lightning, fog, snow, wind and sandstorms, plus rare events
 * (aurora, meteor showers, rainbows, petal storms).  Also drives ambient
 * biome particles: drifting leaves, petals, pollen, spores, sparkles, ash.
 * ========================================================================= */

const WEATHER_TYPES = {
  clear:  { name: 'Clear Skies', icon: '☀️', cloud: 0.12, dark: 0, precip: 0, wind: 0.35, fog: 1.0 },
  cloudy: { name: 'Overcast', icon: '☁️', cloud: 0.6, dark: 0.15, precip: 0, wind: 0.5, fog: 0.88 },
  rain:   { name: 'Rain', icon: '🌧️', cloud: 0.85, dark: 0.35, precip: 0.65, wind: 0.6, fog: 0.68 },
  storm:  { name: 'Thunderstorm', icon: '⛈️', cloud: 1, dark: 0.75, precip: 1, wind: 1.1, fog: 0.52, lightning: true },
  fog:    { name: 'Fog', icon: '🌫️', cloud: 0.45, dark: 0.1, precip: 0, wind: 0.15, fog: 0.28 },
  snow:   { name: 'Snowfall', icon: '🌨️', cloud: 0.8, dark: 0.25, precip: 0.8, wind: 0.4, fog: 0.6 },
  windy:  { name: 'Windy', icon: '🌬️', cloud: 0.3, dark: 0, precip: 0, wind: 1.3, fog: 0.95 },
};

const RARE_EVENTS = {
  aurora:        { name: 'Aurora Lights', icon: '🌌', night: true },
  meteor_shower: { name: 'Meteor Shower', icon: '☄️', night: true },
  rainbow:       { name: 'Rainbow', icon: '🌈', day: true },
  petal_storm:   { name: 'Petal Storm', icon: '🌸', day: true },
};

const PARTICLE_STYLES = {
  leaves:   { colors: [0x6fae3a, 0x9bc24a, 0xd8b43a, 0x5c9a32], size: 0.45, tex: 'leaf', fall: 0.6, count: 120, additive: false },
  petals:   { colors: [0xffffff, 0xffc2dc, 0xfff0a8, 0xff8fb8], size: 0.3, tex: 'leaf', fall: 0.4, count: 140, additive: false },
  blossom:  { colors: [0xffc2dc, 0xff9ec7, 0xfde0ec], size: 0.32, tex: 'leaf', fall: 0.45, count: 220, additive: false },
  pollen:   { colors: [0xfff6c0, 0xffffff], size: 0.12, tex: 'dot', fall: -0.05, count: 120, additive: true },
  spores:   { colors: [0xb48cff, 0x7af5ff, 0xff9be6], size: 0.2, tex: 'dot', fall: -0.15, count: 180, additive: true },
  sparkles: { colors: [0x7af5ff, 0xff7af0, 0xfff27a], size: 0.22, tex: 'dot', fall: -0.1, count: 200, additive: true },
  ash:      { colors: [0x3a3434, 0x5a5050, 0xff7a2a], size: 0.22, tex: 'dot', fall: 0.5, count: 220, additive: false },
  dust:     { colors: [0xd8b880, 0xc8a870], size: 0.18, tex: 'dot', fall: 0.1, count: 120, additive: false },
  snow:     { colors: [0xffffff], size: 0.22, tex: 'dot', fall: 0.9, count: 160, additive: false },
};

class Weather {
  constructor(game) {
    this.game = game;
    this.rng = new RNG(Date.now() & 0xffffff);
    this.type = 'clear';
    this.timer = 180;
    this.event = null;
    this.eventTimer = 0;
    this.cur = { cloud: 0.12, dark: 0, precip: 0, wind: 0.35, fog: 1 };
    this.cloudCover = 0.12; this.darkness = 0; this.windStrength = 0.35; this.fogFactor = 1;
    this.rain = 0; this.snow = 0; this.ash = 0; this.sand = 0;
    this.windAngle = 0.4;
    this.windX = 1; this.windZ = 0.3;
    this.lightningTimer = 5;
    this.prevType = 'clear';
    this.dotTex = U.makeDotTexture(32, false);
    this.leafTex = U.makeLeafTexture();
    this.buildPrecip();
    this.buildAmbient();
    this.buildEvents();
    this.ambientStyle = null;
  }

  buildPrecip() {
    const scene = this.game.scene;
    this.rainN = 3000;
    const rp = new Float32Array(this.rainN * 6);
    for (let i = 0; i < this.rainN; i++) {
      const x = this.rng.range(-40, 40), y = this.rng.range(0, 40), z = this.rng.range(-40, 40);
      rp.set([x, y, z, x, y - 0.9, z], i * 6);
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    this.rainMesh = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xaec4dc, transparent: true, opacity: 0.45, depthWrite: false }));
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    scene.add(this.rainMesh);

    this.snowN = 2500;
    const sp = new Float32Array(this.snowN * 3);
    for (let i = 0; i < this.snowN; i++) sp.set([this.rng.range(-40, 40), this.rng.range(0, 35), this.rng.range(-40, 40)], i * 3);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.snowMat = new THREE.PointsMaterial({ size: 0.28, map: this.dotTex, transparent: true, opacity: 0.9, depthWrite: false, color: 0xffffff });
    this.snowMesh = new THREE.Points(sg, this.snowMat);
    this.snowMesh.frustumCulled = false;
    this.snowMesh.visible = false;
    scene.add(this.snowMesh);
    this.origin = new THREE.Vector3();

    const boltGeo = new THREE.BufferGeometry();
    boltGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
    this.bolt = new THREE.Line(boltGeo, new THREE.LineBasicMaterial({ color: 0xf4f6ff, transparent: true, opacity: 1, fog: false }));
    this.bolt.frustumCulled = false;
    this.bolt.visible = false;
    this.boltTimer = 0;
    scene.add(this.bolt);
  }

  buildAmbient() {
    this.ambN = 240;
    const p = new Float32Array(this.ambN * 3), c = new Float32Array(this.ambN * 3);
    for (let i = 0; i < this.ambN; i++) p.set([this.rng.range(-30, 30), this.rng.range(0, 12), this.rng.range(-30, 30)], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.ambPhase = new Float32Array(this.ambN);
    for (let i = 0; i < this.ambN; i++) this.ambPhase[i] = this.rng.next() * 100;
    this.ambMat = new THREE.PointsMaterial({ size: 0.4, map: this.leafTex, vertexColors: true, transparent: true, depthWrite: false, alphaTest: 0.05 });
    this.ambMesh = new THREE.Points(g, this.ambMat);
    this.ambMesh.frustumCulled = false;
    this.ambMesh.visible = false;
    this.game.scene.add(this.ambMesh);
  }

  buildEvents() {
    const scene = this.game.scene;
    // Aurora curtains
    this.auroraMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
      vertexShader: `varying vec2 vUv; uniform float uTime;
        void main(){ vUv = uv; vec3 p = position; p.z += sin(p.x * 0.006 + uTime * 0.2) * 60.0 + sin(p.x * 0.017 - uTime * 0.35) * 20.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform float uTime; uniform float uAlpha;
        void main(){ float bands = 0.5 + 0.5 * sin(vUv.x * 60.0 + uTime * 0.8 + sin(vUv.x * 13.0 + uTime) * 2.0);
        float v = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.4, 1.0, vUv.y));
        vec3 col = mix(vec3(0.1, 1.0, 0.55), vec3(0.6, 0.3, 1.0), vUv.y);
        gl_FragColor = vec4(col * bands * v * uAlpha, 1.0); }`,
    });
    this.aurora = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1800, 260, 80, 1), this.auroraMat);
      m.position.set((i - 1) * 300, 520 + i * 40, -1300 - i * 150);
      m.rotation.y = (i - 1) * 0.25;
      m.frustumCulled = false;
      this.aurora.add(m);
    }
    this.aurora.visible = false;
    scene.add(this.aurora);
    // Rainbow
    this.rainbow = new THREE.Group();
    const cols = [0xff3b3b, 0xff9a2e, 0xffee3a, 0x4cff5a, 0x3ab8ff, 0x5a5aff, 0xb04cff];
    this.rainbowMats = [];
    cols.forEach((c, i) => {
      const mat = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide });
      this.rainbowMats.push(mat);
      const t = new THREE.Mesh(new THREE.TorusGeometry(640 - i * 14, 7, 4, 64, Math.PI), mat);
      t.frustumCulled = false;
      this.rainbow.add(t);
    });
    this.rainbow.visible = false;
    scene.add(this.rainbow);
    // Meteors
    this.meteors = [];
    for (let i = 0; i < 8; i++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xfff6d0, transparent: true, opacity: 0, fog: false }));
      l.frustumCulled = false;
      l.userData = { t: 1 + i * 0.7, dur: 1, sx: 0, sy: 0, sz: 0, dx: 0, dy: 0, dz: 0 };
      scene.add(l);
      this.meteors.push(l);
    }
  }

  reset(seed) {
    this.rng = new RNG(seed ^ 0x77ee);
    this.type = 'clear';
    this.event = null;
    this.timer = 200 + this.rng.next() * 120;
  }

  get info() { return WEATHER_TYPES[this.type]; }

  displayName() {
    if (this.event) return RARE_EVENTS[this.event].name;
    const b = this.biome;
    if (this.type === 'rain' && b && b.precip === 'snow') return 'Snowfall';
    if ((this.type === 'rain' || this.type === 'storm') && b && b.precip === 'none') return 'Dry Overcast';
    if ((this.type === 'windy' || this.type === 'fog') && b && b.id === 'desert') return 'Sandstorm';
    if (b && b.id === 'volcanic' && this.type === 'fog') return 'Ash Haze';
    return this.info.name;
  }

  displayIcon() {
    if (this.event) return RARE_EVENTS[this.event].icon;
    const b = this.biome;
    if (this.type === 'rain' && b && b.precip === 'snow') return '🌨️';
    if ((this.type === 'windy' || this.type === 'fog') && b && b.id === 'desert') return '🏜️';
    return this.info.icon;
  }

  chooseNext() {
    const b = this.biome || BIOMES.plains;
    const night = this.game.isNight();
    this.prevType = this.type;
    if (this.rng.chance(0.09)) {
      const opts = Object.entries(RARE_EVENTS).filter(([, e]) => (e.night ? night : true) && (e.day ? !night : true)).map(([id]) => [id, 1]);
      if (opts.length) {
        this.event = this.rng.weighted(opts);
        this.eventTimer = 120 + this.rng.next() * 80;
        this.type = this.event === 'petal_storm' ? 'windy' : 'clear';
        this.game.progression && this.game.progression.onRareWeather(this.event);
        return;
      }
    }
    this.type = this.rng.weighted(b.weatherList);
    this.timer = 150 + this.rng.next() * 220;
    if (this.type === 'storm' && this.game.progression) this.game.progression.flags.stormSeen = true;
    if ((this.prevType === 'rain' || this.prevType === 'storm') && this.type === 'clear' && !night && this.rng.chance(0.6)) {
      this.event = 'rainbow';
      this.eventTimer = 100;
      this.game.progression && this.game.progression.onRareWeather('rainbow');
    }
  }

  serialize() { return { type: this.type, timer: this.timer, event: this.event, eventTimer: this.eventTimer }; }
  restore(s) {
    if (!s) return;
    if (WEATHER_TYPES[s.type]) this.type = s.type;
    this.timer = s.timer || 120;
    this.event = s.event && RARE_EVENTS[s.event] ? s.event : null;
    this.eventTimer = s.eventTimer || 0;
  }

  forceType(t) { if (WEATHER_TYPES[t]) { this.type = t; this.timer = 240; this.event = null; } }

  update(dt, cam, biome, inInterior) {
    this.biome = biome;
    this.timer -= dt;
    if (this.event) {
      this.eventTimer -= dt;
      const ev = RARE_EVENTS[this.event];
      const night = this.game.isNight();
      if (this.eventTimer <= 0 || (ev.night && !night) || (ev.day && night)) { this.event = null; this.timer = Math.min(this.timer, 30); }
    }
    if (this.timer <= 0 && !this.event) this.chooseNext();
    const W = WEATHER_TYPES[this.type];
    const k = 1 - Math.exp(-dt / 7);
    for (const f of ['cloud', 'dark', 'precip', 'wind', 'fog']) this.cur[f] += (W[f] - this.cur[f]) * k;
    const b = biome || BIOMES.plains;
    let precipType = b.precip;
    if (this.type === 'snow') precipType = b.precip === 'none' ? 'none' : 'snow';
    let rainT = 0, snowT = 0;
    if (precipType === 'rain') rainT = this.cur.precip;
    else if (precipType === 'snow') snowT = this.cur.precip;
    const sandT = b.id === 'desert' && (this.type === 'windy' || this.type === 'fog') ? 1 : 0;
    this.rain = U.damp(this.rain, inInterior ? 0 : rainT, 1.5, dt);
    this.snow = U.damp(this.snow, inInterior ? 0 : snowT, 1.5, dt);
    this.sand = U.damp(this.sand, inInterior ? 0 : sandT, 1, dt);
    this.cloudCover = this.cur.cloud;
    this.darkness = this.cur.dark;
    this.windStrength = this.cur.wind + (this.event === 'petal_storm' ? 0.8 : 0);
    this.fogFactor = this.cur.fog * (1 - this.sand * 0.6);
    this.windAngle += Math.sin(performance.now() * 0.00005) * dt * 0.05;
    this.windX = Math.cos(this.windAngle) * (0.5 + this.windStrength);
    this.windZ = Math.sin(this.windAngle) * (0.5 + this.windStrength);
    WIND.strength.value = U.damp(WIND.strength.value, 0.6 + this.windStrength * 1.4, 0.8, dt);
    WIND.time.value += dt;

    this.updatePrecip(dt, cam, inInterior);
    this.updateAmbient(dt, cam, b, inInterior);
    this.updateEvents(dt, cam, inInterior);

    if (W.lightning && !inInterior && this.cur.precip > 0.6) {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 3 + this.rng.next() * 9;
        this.strike(cam);
      }
    }
    if (this.boltTimer > 0) {
      this.boltTimer -= dt;
      this.bolt.material.opacity = Math.max(0, this.boltTimer / 0.25);
      if (this.boltTimer <= 0) this.bolt.visible = false;
    }
  }

  strike(cam) {
    const a = this.rng.next() * Math.PI * 2, d = this.rng.range(90, 280);
    const x = cam.position.x + Math.cos(a) * d, z = cam.position.z + Math.sin(a) * d;
    const gy = this.game.terrain ? this.game.terrain.height(x, z) : 0;
    const p = this.bolt.geometry.attributes.position;
    let bx = x, bz = z;
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      p.setXYZ(i, bx, 240 - t * (240 - gy), bz);
      bx += this.rng.range(-6, 6); bz += this.rng.range(-6, 6);
    }
    p.needsUpdate = true;
    this.bolt.visible = true;
    this.boltTimer = 0.25;
    this.game.sky.lightning();
    this.game.audio.play('thunder', { delay: d / 260, volume: U.clamp(1.2 - d / 300, 0.3, 1) });
  }

  updatePrecip(dt, cam, inInterior) {
    const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
    const wx = this.windX * 3, wz = this.windZ * 3;
    if (this.rain > 0.02) {
      this.rainMesh.visible = true;
      const n = Math.floor(this.rainN * U.clamp(this.rain, 0, 1));
      this.rainMesh.geometry.setDrawRange(0, n * 2);
      const p = this.rainMesh.geometry.attributes.position.array;
      const fall = 32 * dt;
      for (let i = 0; i < n; i++) {
        const k = i * 6;
        let x = p[k] + wx * dt, y = p[k + 1] - fall, z = p[k + 2] + wz * dt;
        if (y < -2) { y += 42; x = this.rng.range(-40, 40); z = this.rng.range(-40, 40); }
        p[k] = x; p[k + 1] = y; p[k + 2] = z;
        p[k + 3] = x - wx * 0.03; p[k + 4] = y - 0.9; p[k + 5] = z - wz * 0.03;
      }
      this.rainMesh.geometry.attributes.position.needsUpdate = true;
      this.rainMesh.position.set(cx, cy - 15, cz);
      this.rainMesh.material.opacity = 0.25 + this.game.sky.night * -0.1 + 0.2 * (1 - this.game.sky.night);
    } else this.rainMesh.visible = false;
    if (this.snow > 0.02) {
      this.snowMesh.visible = true;
      const n = Math.floor(this.snowN * U.clamp(this.snow, 0, 1));
      this.snowMesh.geometry.setDrawRange(0, n);
      const p = this.snowMesh.geometry.attributes.position.array;
      const t = performance.now() * 0.001;
      for (let i = 0; i < n; i++) {
        const k = i * 3;
        p[k] += (wx * 0.6 + Math.sin(t + i) * 0.6) * dt;
        p[k + 1] -= (2.2 + (i % 5) * 0.3) * dt;
        p[k + 2] += (wz * 0.6 + Math.cos(t * 0.8 + i) * 0.6) * dt;
        if (p[k + 1] < -2) { p[k + 1] += 37; p[k] = this.rng.range(-40, 40); p[k + 2] = this.rng.range(-40, 40); }
        if (p[k] > 40) p[k] -= 80; else if (p[k] < -40) p[k] += 80;
        if (p[k + 2] > 40) p[k + 2] -= 80; else if (p[k + 2] < -40) p[k + 2] += 80;
      }
      this.snowMesh.geometry.attributes.position.needsUpdate = true;
      this.snowMesh.position.set(cx, cy - 12, cz);
    } else this.snowMesh.visible = false;
  }

  updateAmbient(dt, cam, biome, inInterior) {
    let style = biome.particles;
    if (this.event === 'petal_storm') style = 'blossom';
    if (inInterior) style = this.game.interior && this.game.interior.kind === 'crystal' ? 'sparkles' : 'dust';
    if (style === 'snow' && this.snow > 0.2) style = null;
    const S = style ? PARTICLE_STYLES[style] : null;
    if (!S) { this.ambMesh.visible = false; this.ambientStyle = null; return; }
    if (style !== this.ambientStyle) {
      this.ambientStyle = style;
      this.ambMat.map = S.tex === 'leaf' ? this.leafTex : this.dotTex;
      this.ambMat.size = S.size;
      this.ambMat.blending = S.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
      this.ambMat.needsUpdate = true;
      const c = this.ambMesh.geometry.attributes.color, tc = new THREE.Color();
      for (let i = 0; i < this.ambN; i++) { tc.setHex(S.colors[i % S.colors.length]); c.setXYZ(i, tc.r, tc.g, tc.b); }
      c.needsUpdate = true;
    }
    this.ambMesh.visible = true;
    const count = Math.min(this.ambN, Math.floor(S.count * (this.event === 'petal_storm' ? 1.1 : 1)));
    this.ambMesh.geometry.setDrawRange(0, count);
    const p = this.ambMesh.geometry.attributes.position.array;
    const t = performance.now() * 0.001;
    const wm = 0.6 + this.windStrength * 1.6;
    const ox = cam.position.x, oy = cam.position.y, oz = cam.position.z;
    if (!this.ambOrigin) this.ambOrigin = new THREE.Vector3(ox, oy, oz);
    const dx = ox - this.ambOrigin.x, dy = oy - this.ambOrigin.y, dz = oz - this.ambOrigin.z;
    this.ambOrigin.set(ox, oy, oz);
    for (let i = 0; i < count; i++) {
      const k = i * 3, ph = this.ambPhase[i];
      p[k] += (this.windX * wm + Math.sin(t * 0.9 + ph) * 0.7) * dt - dx;
      p[k + 1] += (-S.fall + Math.sin(t * 1.3 + ph * 2) * 0.35) * dt - dy;
      p[k + 2] += (this.windZ * wm + Math.cos(t * 0.7 + ph) * 0.7) * dt - dz;
      if (p[k] > 30) p[k] -= 60; else if (p[k] < -30) p[k] += 60;
      if (p[k + 2] > 30) p[k + 2] -= 60; else if (p[k + 2] < -30) p[k + 2] += 60;
      if (p[k + 1] < -6) p[k + 1] += 18; else if (p[k + 1] > 12) p[k + 1] -= 18;
    }
    this.ambMesh.geometry.attributes.position.needsUpdate = true;
    this.ambMesh.position.set(ox, oy, oz);
  }

  updateEvents(dt, cam, inInterior) {
    const night = this.game.sky.night;
    const showAurora = !inInterior && night > 0.3 && (this.event === 'aurora' || (this.biome && COLD_BIOMES.includes(this.biome.id) && this.type === 'clear'));
    this.auroraMat.uniforms.uTime.value += dt;
    const ta = showAurora ? night * 0.9 : 0;
    this.auroraMat.uniforms.uAlpha.value = U.damp(this.auroraMat.uniforms.uAlpha.value, ta, 0.5, dt);
    this.aurora.visible = this.auroraMat.uniforms.uAlpha.value > 0.01;
    this.aurora.position.set(cam.position.x, 0, cam.position.z);

    const showRain = !inInterior && this.event === 'rainbow' && night < 0.3;
    let ro = 0;
    for (const m of this.rainbowMats) { m.opacity = U.damp(m.opacity, showRain ? 0.13 : 0, 0.4, dt); ro = m.opacity; }
    this.rainbow.visible = ro > 0.005;
    if (this.rainbow.visible) {
      const sd = this.game.sky.sunDir;
      const ax = -sd.x, az = -sd.z, l = Math.hypot(ax, az) || 1;
      this.rainbow.position.set(cam.position.x + (ax / l) * 1300, -60, cam.position.z + (az / l) * 1300);
      this.rainbow.rotation.y = Math.atan2(ax, az);
    }

    const showMeteors = !inInterior && this.event === 'meteor_shower' && night > 0.5;
    for (const m of this.meteors) {
      const u = m.userData;
      u.t += dt;
      if (u.t > u.dur + 0.5) {
        if (!showMeteors) { m.material.opacity = 0; continue; }
        u.t = 0; u.dur = 0.6 + this.rng.next() * 0.8;
        const a = this.rng.next() * Math.PI * 2;
        u.sx = Math.cos(a) * 900; u.sz = Math.sin(a) * 900; u.sy = 600 + this.rng.next() * 300;
        const b = a + Math.PI * 0.6 + this.rng.range(-0.4, 0.4);
        u.dx = Math.cos(b) * 900; u.dz = Math.sin(b) * 900; u.dy = -260;
      }
      const t = U.clamp(u.t / u.dur, 0, 1);
      const p = m.geometry.attributes.position;
      const hx = cam.position.x + u.sx + u.dx * t, hy = u.sy + u.dy * t, hz = cam.position.z + u.sz + u.dz * t;
      const tt = Math.max(0, t - 0.12);
      p.setXYZ(0, hx, hy, hz);
      p.setXYZ(1, cam.position.x + u.sx + u.dx * tt, u.sy + u.dy * tt, cam.position.z + u.sz + u.dz * tt);
      p.needsUpdate = true;
      m.material.opacity = t < 1 ? Math.sin(t * Math.PI) : 0;
    }
  }
}
