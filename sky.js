'use strict';
/* =========================================================================
 * sky.js — Atmospheric sky dome (sun, moon, stars), puffy drifting clouds,
 * sun / moon / hemisphere lighting with shadows, fog colouring, and the
 * full sunrise → day → sunset → dusk → night cycle.
 * ========================================================================= */

const SKY_KEYS = [
  { e: -0.4, top: 0x02040c, hor: 0x060b18, sun: 0x000000, fog: 0x060a16, amb: 0x1a2440, gnd: 0x0c1018, ambI: 0.2 },
  { e: -0.14, top: 0x0a1430, hor: 0x29284e, sun: 0xff6040, fog: 0x1c2240, amb: 0x2e3860, gnd: 0x141820, ambI: 0.26 },
  { e: 0.0, top: 0x2b4178, hor: 0xff9a5a, sun: 0xff8a3a, fog: 0xd48c6c, amb: 0x8a7a8a, gnd: 0x3a3a2a, ambI: 0.4 },
  { e: 0.12, top: 0x3d78c8, hor: 0xffc890, sun: 0xffc080, fog: 0xe6c6a6, amb: 0xb0b8c8, gnd: 0x4a5a32, ambI: 0.5 },
  { e: 0.3, top: 0x2f7fe0, hor: 0xb8dcff, sun: 0xfff2dc, fog: 0xbcdaf4, amb: 0xc8dcf0, gnd: 0x587a3a, ambI: 0.58 },
  { e: 1.01, top: 0x1f6fe0, hor: 0xa6d2ff, sun: 0xffffff, fog: 0xb2d4f4, amb: 0xd0e4f8, gnd: 0x5c7e3c, ambI: 0.62 },
];
SKY_KEYS.forEach((k) => { for (const f of ['top', 'hor', 'sun', 'fog', 'amb', 'gnd']) k[f] = new THREE.Color(k[f]); });

const STORM_GREY = new THREE.Color(0x7d8794);
const STORM_DARK = new THREE.Color(0x4a525c);

class Sky {
  constructor(game) {
    this.game = game;
    const scene = game.scene;
    this.uniforms = {
      uTop: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uBottom: { value: new THREE.Color(0x203040) },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonDir: { value: new THREE.Vector3(0, -1, 0) },
      uSunColor: { value: new THREE.Color() }, uNight: { value: 0 }, uTime: { value: 0 }, uFlash: { value: 0 }, uCloud: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww;
        }`,
      fragmentShader: `
        uniform vec3 uTop; uniform vec3 uHorizon; uniform vec3 uBottom; uniform vec3 uSunDir; uniform vec3 uMoonDir;
        uniform vec3 uSunColor; uniform float uNight; uniform float uTime; uniform float uFlash; uniform float uCloud;
        varying vec3 vDir;
        float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 col = mix(uHorizon, uTop, pow(max(h, 0.0), 0.5));
          col = mix(col, uBottom, smoothstep(0.0, -0.3, h));
          float sd = max(dot(d, uSunDir), 0.0);
          float clear = 1.0 - uCloud * 0.75;
          col += uSunColor * (pow(sd, 6.0) * 0.22 + pow(sd, 48.0) * 0.45) * clear;
          col += uSunColor * smoothstep(0.99955, 0.99975, sd) * 3.0 * clear;
          float low = 1.0 - smoothstep(0.0, 0.45, abs(uSunDir.y));
          col += uSunColor * pow(sd, 2.5) * 0.4 * low * (1.0 - smoothstep(0.0, 0.5, h));
          float md = max(dot(d, uMoonDir), 0.0);
          col += vec3(0.9, 0.93, 1.0) * smoothstep(0.99935, 0.9996, md) * uNight * clear * 1.6;
          col += vec3(0.25, 0.3, 0.45) * pow(md, 24.0) * 0.5 * uNight;
          if (uNight > 0.01 && h > 0.0) {
            vec3 cell = floor(d * 380.0);
            float s = hash(cell);
            vec3 f = fract(d * 380.0) - 0.5;
            float star = step(0.9972, s) * smoothstep(0.5, 0.0, length(f)) * (0.6 + 0.4 * sin(uTime * 2.3 + s * 120.0));
            col += vec3(star) * uNight * smoothstep(0.0, 0.25, h) * (1.0 - uCloud * 0.9) * 1.4;
            float band = exp(-pow((d.x * 0.6 + d.z * 0.8) * 3.0, 2.0)) * smoothstep(0.0, 0.6, h);
            col += vec3(0.12, 0.1, 0.18) * band * uNight * (1.0 - uCloud);
          }
          col += vec3(uFlash);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(4500, 32, 16), mat);
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    scene.add(this.dome);

    this.sun = new THREE.DirectionalLight(0xffffff, 1.1);
    this.sun.castShadow = true;
    this.applyShadowSettings();
    scene.add(this.sun);
    scene.add(this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xd0e4f8, 0x587a3a, 0.6);
    scene.add(this.hemi);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.08);
    scene.add(this.ambient);

    this.sunDir = new THREE.Vector3();
    this.moonDir = new THREE.Vector3();
    this.lightDir = new THREE.Vector3();
    this.fogColor = new THREE.Color();
    this.horizon = new THREE.Color();
    this.tmp = new THREE.Color();
    this.night = 0;
    this.interiorMode = false;
    this.flash = 0;
    this.buildClouds();
  }

  applyShadowSettings() {
    const s = this.sun.shadow;
    const res = SETTINGS.shadowRes || 2048;
    if (s.mapSize.x !== res) {
      s.mapSize.set(res, res);
      if (s.map) { s.map.dispose(); s.map = null; }
    }
    s.camera.left = -75; s.camera.right = 75; s.camera.top = 75; s.camera.bottom = -75;
    s.camera.near = 1; s.camera.far = 700;
    s.bias = -0.0006;
    s.normalBias = 0.6;
    s.camera.updateProjectionMatrix();
    this.sun.castShadow = !!SETTINGS.shadows;
  }

  buildClouds() {
    this.cloudGroup = new THREE.Group();
    this.cloudMat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: 0x6a7280 });
    const rng = new RNG(9001);
    const geos = [];
    for (let v = 0; v < 6; v++) {
      const parts = [];
      const n = rng.int(5, 9);
      for (let i = 0; i < n; i++) {
        const r = rng.range(14, 28);
        parts.push(P(G.ico(r, 1), 0xdfe5ee, { x: rng.range(-45, 45), y: rng.range(0, 14), z: rng.range(-22, 22), sy: 0.55, jitter: 1.6, top: 0xffffff, vary: 0.02 }));
      }
      parts.push(P(G.ico(30, 1), 0xd6dce6, { y: 4, sx: 1.8, sy: 0.35, jitter: 2, top: 0xf4f6fa, vary: 0.02 }));
      geos.push(U.mergeParts(parts));
    }
    this.clouds = [];
    for (let i = 0; i < 40; i++) {
      const m = new THREE.Mesh(geos[i % geos.length], this.cloudMat);
      const a = rng.next() * Math.PI * 2, d = rng.range(100, 1500);
      m.position.set(Math.cos(a) * d, rng.range(210, 320), Math.sin(a) * d);
      m.rotation.y = rng.next() * Math.PI * 2;
      const s = rng.range(0.8, 1.7);
      m.scale.set(s, s * rng.range(0.8, 1.2), s);
      m.userData.order = rng.next();
      m.castShadow = false; m.receiveShadow = false;
      this.cloudGroup.add(m);
      this.clouds.push(m);
    }
    this.game.scene.add(this.cloudGroup);
  }

  static phaseName(h) {
    if (h < 5) return 'Night';
    if (h < 7) return 'Sunrise';
    if (h < 11) return 'Morning';
    if (h < 14) return 'Midday';
    if (h < 17) return 'Afternoon';
    if (h < 19) return 'Sunset';
    if (h < 20.5) return 'Dusk';
    return 'Night';
  }

  computeSunDir(hours, out) {
    const a = ((hours - 6) / 12) * Math.PI;
    out.set(Math.cos(a), Math.sin(a), 0.32).normalize();
    return out;
  }

  setInterior(on) {
    this.interiorMode = on;
    this.dome.visible = !on;
    this.cloudGroup.visible = !on && SETTINGS.clouds;
  }

  lerpKeys(e) {
    let i = 0;
    while (i < SKY_KEYS.length - 2 && e > SKY_KEYS[i + 1].e) i++;
    const a = SKY_KEYS[i], b = SKY_KEYS[i + 1];
    const t = U.clamp((e - a.e) / (b.e - a.e), 0, 1);
    return { a, b, t };
  }

  update(dt, hours, cam, focus, weather) {
    const u = this.uniforms;
    u.uTime.value += dt;
    this.flash = Math.max(0, this.flash - dt * 4);
    u.uFlash.value = this.flash * 0.6;
    if (this.interiorMode) {
      this.sun.intensity = 0;
      this.hemi.color.setHex(0x8a7a6a); this.hemi.groundColor.setHex(0x2a241e);
      this.hemi.intensity = 0.32;
      this.ambient.intensity = 0.1;
      this.fogColor.setHex(this.game.interior ? this.game.interior.style.fog : 0x0a0908);
      GLOW.value = 1.1;
      return;
    }
    this.computeSunDir(hours, this.sunDir);
    this.moonDir.copy(this.sunDir).multiplyScalar(-1);
    this.moonDir.z = 0.25; this.moonDir.normalize();
    const e = this.sunDir.y;
    const { a, b, t } = this.lerpKeys(e);
    const cloud = weather ? weather.cloudCover : 0;
    const storm = weather ? weather.darkness : 0;
    u.uTop.value.copy(a.top).lerp(b.top, t);
    u.uHorizon.value.copy(a.hor).lerp(b.hor, t);
    u.uSunColor.value.copy(a.sun).lerp(b.sun, t);
    if (cloud > 0) {
      const day = U.smoothstep(-0.1, 0.2, e);
      this.tmp.copy(STORM_GREY).lerp(STORM_DARK, storm).multiplyScalar(0.25 + 0.75 * day);
      u.uTop.value.lerp(this.tmp, cloud * 0.75);
      u.uHorizon.value.lerp(this.tmp, cloud * 0.6);
    }
    u.uCloud.value = cloud;
    this.night = 1 - U.smoothstep(-0.18, 0.04, e);
    u.uNight.value = this.night;
    u.uSunDir.value.copy(this.sunDir);
    u.uMoonDir.value.copy(this.moonDir);
    u.uBottom.value.copy(u.uHorizon.value).multiplyScalar(0.55);
    this.dome.position.copy(cam.position);

    // Fog colour follows the horizon.
    this.fogColor.copy(a.fog).lerp(b.fog, t);
    if (cloud > 0) this.fogColor.lerp(this.tmp, cloud * 0.6);
    this.horizon.copy(u.uHorizon.value);

    // Lighting.
    const dayI = U.smoothstep(-0.04, 0.22, e);
    const moonI = U.smoothstep(0.0, -0.2, e) * 0.22;
    const sunUp = e > -0.06;
    this.lightDir.copy(sunUp ? this.sunDir : this.moonDir);
    if (this.lightDir.y < 0.08) { this.lightDir.y = 0.08; this.lightDir.normalize(); }
    const dim = 1 - cloud * 0.55 - storm * 0.25;
    this.sun.intensity = (sunUp ? 1.15 * dayI : moonI) * dim + this.flash * 1.5;
    if (sunUp) this.sun.color.copy(u.uSunColor.value).lerp(this.tmp.setHex(0xffffff), 0.35);
    else this.sun.color.setHex(0x9fb4ff);
    this.hemi.color.copy(a.amb).lerp(b.amb, t);
    this.hemi.groundColor.copy(a.gnd).lerp(b.gnd, t);
    this.hemi.intensity = U.lerp(a.ambI, b.ambI, t) * (1 - cloud * 0.25) + this.flash;
    this.ambient.intensity = 0.06 + this.night * 0.05;
    const fx = Math.round(focus.x), fz = Math.round(focus.z), fy = Math.round(focus.y);
    this.sun.target.position.set(fx, fy, fz);
    this.sun.position.set(fx + this.lightDir.x * 300, fy + this.lightDir.y * 300, fz + this.lightDir.z * 300);
    this.sun.target.updateMatrixWorld();

    GLOW.value = 0.28 + this.night * 0.9;

    // Clouds.
    this.cloudGroup.visible = SETTINGS.clouds;
    if (SETTINGS.clouds) {
      const wx = weather ? weather.windX : 1, wz = weather ? weather.windZ : 0.3;
      const cover = 0.35 + cloud * 0.65;
      this.cloudMat.color.copy(u.uSunColor.value).lerp(this.tmp.setHex(0xffffff), 0.5 + dayI * 0.3).multiplyScalar(0.35 + dayI * 0.65);
      this.cloudMat.color.lerp(STORM_DARK, storm * 0.8);
      this.cloudMat.emissive.copy(u.uHorizon.value).lerp(this.tmp.setHex(0xffffff), 0.5).multiplyScalar((0.45 + 0.4 * dayI) * (1 - storm * 0.6));
      for (const c of this.clouds) {
        c.visible = c.userData.order < cover;
        c.position.x += wx * dt * 6;
        c.position.z += wz * dt * 6;
        const dx = c.position.x - cam.position.x, dz = c.position.z - cam.position.z;
        const R = 1600;
        if (dx > R) c.position.x -= R * 2; else if (dx < -R) c.position.x += R * 2;
        if (dz > R) c.position.z -= R * 2; else if (dz < -R) c.position.z += R * 2;
        c.position.y = U.lerp(c.position.y, 230 + c.userData.order * 90 - cloud * 60, dt * 0.2);
      }
    }
  }

  lightning() { this.flash = 1; }
}
