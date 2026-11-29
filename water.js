'use strict';
/* =========================================================================
 * water.js — The global sea surface: animated waves, Fresnel sky reflection,
 * sun glints, shoreline transparency and fog.  The mesh follows the camera
 * on a snapped grid so the ocean appears infinite.
 * ========================================================================= */

class Water {
  constructor(game) {
    this.game = game;
    this.uniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color(0xffffff) },
      uSky: { value: new THREE.Color(0x7fb8ef) },
      uHorizon: { value: new THREE.Color(0xbfe0ff) },
      uDeep: { value: new THREE.Color(0x0f4f73) },
      uShallow: { value: new THREE.Color(0x2fa3b8) },
      uFogColor: { value: new THREE.Color() },
      uFogNear: { value: 100 },
      uFogFar: { value: 400 },
      uCam: { value: new THREE.Vector3() },
      uNight: { value: 0 },
      uWave: { value: 1 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: true,
      side: THREE.DoubleSide,
      vertexShader: `
        uniform float uTime; uniform float uWave;
        varying vec3 vWorld; varying float vFogDepth;
        float wave(vec2 p) {
          return (sin(p.x * 0.08 + uTime * 1.1) * 0.35 + sin(p.y * 0.11 + uTime * 0.9) * 0.3
            + sin((p.x + p.y) * 0.05 + uTime * 0.7) * 0.4 + sin((p.x - p.y) * 0.23 + uTime * 1.9) * 0.08) * uWave;
        }
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          wp.y += wave(wp.xz);
          vWorld = wp.xyz;
          vec4 mv = viewMatrix * wp;
          vFogDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uSky; uniform vec3 uHorizon;
        uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar;
        uniform vec3 uCam; uniform float uNight; uniform float uWave;
        varying vec3 vWorld; varying float vFogDepth;
        vec2 dwave(vec2 p) {
          float dx = cos(p.x * 0.08 + uTime * 1.1) * 0.028 + cos((p.x + p.y) * 0.05 + uTime * 0.7) * 0.02 + cos((p.x - p.y) * 0.23 + uTime * 1.9) * 0.0184;
          float dz = cos(p.y * 0.11 + uTime * 0.9) * 0.033 + cos((p.x + p.y) * 0.05 + uTime * 0.7) * 0.02 - cos((p.x - p.y) * 0.23 + uTime * 1.9) * 0.0184;
          dx += sin(p.x * 0.9 + p.y * 0.4 + uTime * 2.6) * 0.04 + sin(p.x * 1.7 - p.y * 1.3 + uTime * 3.1) * 0.025;
          dz += sin(p.y * 0.8 - p.x * 0.5 + uTime * 2.2) * 0.04 + sin(p.y * 1.9 + p.x * 1.1 + uTime * 3.4) * 0.025;
          return vec2(dx, dz) * uWave;
        }
        void main() {
          vec2 d = dwave(vWorld.xz);
          vec3 n = normalize(vec3(-d.x, 1.0, -d.y));
          vec3 v = normalize(uCam - vWorld);
          if (v.y < 0.0) n.y = -n.y;
          float fres = pow(1.0 - max(dot(n, v), 0.0), 3.0);
          fres = clamp(0.06 + fres * 0.94, 0.0, 1.0);
          vec3 r = reflect(-v, n);
          vec3 refl = mix(uHorizon, uSky, clamp(r.y * 1.8, 0.0, 1.0));
          float sparkle = sin(vWorld.x * 2.1 + uTime * 3.0) * sin(vWorld.z * 2.3 - uTime * 2.7);
          vec3 water = mix(uShallow, uDeep, clamp(fres * 1.4, 0.0, 1.0));
          vec3 col = mix(water, refl, fres * 0.8);
          float spec = pow(max(dot(r, uSunDir), 0.0), 180.0) * 3.0 + pow(max(dot(r, uSunDir), 0.0), 18.0) * 0.18;
          col += uSunColor * spec * (1.0 - uNight * 0.85);
          col += vec3(0.9) * smoothstep(0.92, 1.0, sparkle) * 0.06 * (1.0 - uNight);
          float alpha = mix(0.72, 0.96, fres);
          float f = smoothstep(uFogNear, uFogFar, vFogDepth);
          col = mix(col, uFogColor, f);
          gl_FragColor = vec4(col, alpha);
        }`,
    });
    const geo = new THREE.PlaneGeometry(3200, 3200, 160, 160);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.renderOrder = 2;
    this.mesh.frustumCulled = false;
    game.scene.add(this.mesh);
    this.level = CONFIG.WATER_LEVEL;
  }

  waveHeight(x, z) {
    const t = this.uniforms.uTime.value, w = this.uniforms.uWave.value;
    return this.level + (Math.sin(x * 0.08 + t * 1.1) * 0.35 + Math.sin(z * 0.11 + t * 0.9) * 0.3 +
      Math.sin((x + z) * 0.05 + t * 0.7) * 0.4 + Math.sin((x - z) * 0.23 + t * 1.9) * 0.08) * w;
  }

  update(dt, cam, sky, fog, weather) {
    const u = this.uniforms;
    u.uTime.value += dt;
    u.uWave.value = U.damp(u.uWave.value, weather ? 1 + weather.windStrength * 0.9 : 1, 0.5, dt);
    u.uCam.value.copy(cam.position);
    u.uSunDir.value.copy(sky.lightDir);
    u.uSunColor.value.copy(sky.sun.color).multiplyScalar(Math.min(1.2, sky.sun.intensity));
    u.uSky.value.copy(sky.uniforms.uTop.value);
    u.uHorizon.value.copy(sky.horizon);
    u.uNight.value = sky.night;
    const day = 1 - sky.night * 0.85;
    u.uDeep.value.setRGB(0.06 * day, 0.31 * day, 0.45 * day);
    u.uShallow.value.setRGB(0.18 * day, 0.62 * day, 0.7 * day);
    if (fog) { u.uFogColor.value.copy(fog.color); u.uFogNear.value = fog.near; u.uFogFar.value = fog.far; }
    const snap = 20;
    this.mesh.position.set(Math.round(cam.position.x / snap) * snap, this.level, Math.round(cam.position.z / snap) * snap);
  }
}
