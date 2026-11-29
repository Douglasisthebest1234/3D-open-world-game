'use strict';
/* =========================================================================
 * models.js — Shared materials (wind sway + glow shaders), primitive
 * helpers, a PartBuilder for composing structures, and procedural
 * vegetation / rock / ore model factories.
 * ========================================================================= */

const WIND = { time: { value: 0 }, strength: { value: 1 } };
const GLOW = { value: 0.35 };
const MATS = {};

function patchMaterial(mat, opts) {
  const amp = opts.wind || 0;
  const glow = !!opts.glow;
  mat.onBeforeCompile = (shader) => {
    if (amp) {
      shader.uniforms.uTime = WIND.time;
      shader.uniforms.uWind = WIND.strength;
      shader.uniforms.uAmp = { value: amp };
      shader.vertexShader = 'uniform float uTime;\nuniform float uWind;\nuniform float uAmp;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 ip = vec3(0.0);
          #ifdef USE_INSTANCING
            ip = instanceMatrix[3].xyz;
          #endif
          vec3 wp = (modelMatrix * vec4(ip, 1.0)).xyz;
          float hh = max(position.y, 0.0);
          float sw = sin(uTime * 1.6 + wp.x * 0.13 + wp.z * 0.09) + 0.4 * sin(uTime * 3.7 + wp.z * 0.31 + wp.x * 0.2);
          float cw = cos(uTime * 1.2 + wp.x * 0.11 - wp.z * 0.07);
          transformed.x += sw * hh * hh * uAmp * uWind;
          transformed.z += cw * hh * hh * uAmp * uWind * 0.6;
        }`);
    }
    if (glow) {
      shader.uniforms.uGlow = GLOW;
      shader.fragmentShader = 'uniform float uGlow;\n' +
        shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float mx = max(vColor.r, max(vColor.g, vColor.b));
          float mn = min(vColor.r, min(vColor.g, vColor.b));
          totalEmissiveRadiance += vColor.rgb * clamp((mx - mn) * 2.2, 0.0, 1.0) * uGlow;
        }`);
    }
  };
  mat.customProgramCacheKey = () => 'aw_w' + amp + '_g' + glow;
  return mat;
}

function initMaterials() {
  if (MATS.veg) return;
  MATS.veg = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), { wind: 0.0045 });
  MATS.stiff = new THREE.MeshLambertMaterial({ vertexColors: true });
  MATS.glow = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), { wind: 0.003, glow: true });
  MATS.glowStatic = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), { glow: true });
  MATS.grass = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { wind: 0.22 });
  MATS.flower = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { wind: 0.18 });
  MATS.struct = new THREE.MeshLambertMaterial({ vertexColors: true });
  MATS.structGlow = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), { glow: true });
  MATS.char = new THREE.MeshLambertMaterial({ vertexColors: true });
  MATS.charGlow = patchMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }), { glow: true });
  MATS.ghostOk = new THREE.MeshBasicMaterial({ color: 0x66ff99, transparent: true, opacity: 0.38, depthWrite: false });
  MATS.ghostBad = new THREE.MeshBasicMaterial({ color: 0xff5566, transparent: true, opacity: 0.38, depthWrite: false });
  MATS.dark = new THREE.MeshBasicMaterial({ color: 0x050403 });
}

const G = {
  box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
  cyl: (rt, rb, h, seg) => new THREE.CylinderGeometry(rt, rb, h, seg || 7),
  cone: (r, h, seg) => new THREE.ConeGeometry(r, h, seg || 7),
  ico: (r, d) => new THREE.IcosahedronGeometry(r, d || 0),
  dodec: (r) => new THREE.DodecahedronGeometry(r, 0),
  oct: (r) => new THREE.OctahedronGeometry(r, 0),
  sphere: (r, w, h) => new THREE.SphereGeometry(r, w || 8, h || 6),
  hemi: (r, w) => new THREE.SphereGeometry(r, w || 10, 5, 0, Math.PI * 2, 0, Math.PI / 2),
  torus: (r, t, rs, ts, arc) => new THREE.TorusGeometry(r, t, rs || 6, ts || 16, arc || Math.PI * 2),
  plane: (w, h) => new THREE.PlaneGeometry(w, h),
};

function P(geo, color, o) { return { geo, color, o: o || {} }; }

/* -------------------------------------------------------------------------
 * PartBuilder: composes many primitives into merged meshes, tracking box
 * colliders and named points (chests, NPCs, lights...) in local space.
 * ------------------------------------------------------------------------- */
class PartBuilder {
  constructor() {
    this.parts = [];
    this.glowParts = [];
    this.cols = [];
    this.points = [];
    this.tf = { x: 0, z: 0, r: 0 };
  }
  sub(x, z, r) {
    const b = Object.create(PartBuilder.prototype);
    b.parts = this.parts; b.glowParts = this.glowParts; b.cols = this.cols; b.points = this.points;
    const t = this.tr(x, z);
    b.tf = { x: t[0], z: t[1], r: this.tf.r + (r || 0) };
    return b;
  }
  tr(x, z) {
    const c = Math.cos(this.tf.r), s = Math.sin(this.tf.r);
    return [this.tf.x + x * c + z * s, this.tf.z - x * s + z * c];
  }
  add(geo, color, o) {
    o = o || {};
    const t = this.tr(o.x || 0, o.z || 0);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0));
    const qr = new THREE.Quaternion().setFromAxisAngle(PartBuilder.UP, this.tf.r);
    qr.multiply(q);
    const sc = o.s !== undefined ? o.s : 1;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(t[0], o.y || 0, t[1]), qr,
      new THREE.Vector3(o.sx !== undefined ? o.sx : sc, o.sy !== undefined ? o.sy : sc, o.sz !== undefined ? o.sz : sc));
    const entry = { geo, color, o: { m, jitter: o.jitter, vary: o.vary, shade: o.shade, top: o.top } };
    (o.glow ? this.glowParts : this.parts).push(entry);
    return this;
  }
  box(w, h, d, color, o) {
    o = o || {};
    this.add(G.box(w, h, d), color, o);
    if (o.solid !== false) {
      this.col(o.x || 0, o.y || 0, o.z || 0, w / 2, h / 2, d / 2, o.ry || 0, o.climb === false ? { climbable: false } : null);
    }
    return this;
  }
  col(x, y, z, hx, hy, hz, ry, opts) {
    const t = this.tr(x, z);
    this.cols.push({ x: t[0], y, z: t[1], hx, hy, hz, r: this.tf.r + (ry || 0), opts: opts || null });
    return this;
  }
  point(name, x, y, z, data) {
    const t = this.tr(x, z);
    this.points.push({ name, x: t[0], y, z: t[1], r: this.tf.r, data: data || {} });
    return this;
  }
  build(mat, glowMat, shadows) {
    const group = new THREE.Group();
    if (this.parts.length) {
      const mesh = new THREE.Mesh(U.mergeParts(this.parts), mat || MATS.struct);
      mesh.castShadow = shadows !== false; mesh.receiveShadow = true;
      group.add(mesh);
      group.userData.main = mesh;
    }
    if (this.glowParts.length) {
      const gm = new THREE.Mesh(U.mergeParts(this.glowParts), glowMat || MATS.structGlow);
      gm.castShadow = false; gm.receiveShadow = false;
      group.add(gm);
    }
    return group;
  }
}
PartBuilder.UP = new THREE.Vector3(0, 1, 0);

/* Transform a local collider from a builder into world space and register it. */
function registerColliders(collision, owner, cols, ox, oy, oz, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  for (const b of cols) {
    const wx = ox + b.x * c + b.z * s, wz = oz - b.x * s + b.z * c;
    collision.addBox(owner, wx, oy + b.y, wz, b.hx, b.hy, b.hz, rot + b.r, b.opts || undefined);
  }
}

function localToWorld(px, pz, ox, oz, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return [ox + px * c + pz * s, oz - px * s + pz * c];
}

/* -------------------------------------------------------------------------
 * Vegetation and mineral model factories.  `lo` produces a cheaper version
 * for distant chunks.  All models are cached.
 * ------------------------------------------------------------------------- */
const MODEL_CACHE = new Map();

function getModel(id, lo, extra) {
  const key = id + (lo ? '_lo' : '') + (extra ? ':' + extra : '');
  let g = MODEL_CACHE.get(key);
  if (!g) {
    const fn = MODELS[id];
    g = fn(!!lo, extra);
    MODEL_CACHE.set(key, g);
  }
  return g;
}

function rockBase(color, r, lo) {
  return P(G.dodec(r), color, { y: r * 0.45, sy: 0.7, jitter: r * 0.16, shade: true, vary: 0.1 });
}

function crystalsOn(parts, colors, count, spread, height, seed) {
  const rng = new RNG(seed);
  for (let i = 0; i < count; i++) {
    const a = rng.next() * Math.PI * 2, d = rng.range(0.1, spread);
    parts.push(P(G.oct(rng.range(0.18, 0.32)), colors[i % colors.length], {
      x: Math.cos(a) * d, z: Math.sin(a) * d, y: height + rng.range(0, 0.3),
      sy: rng.range(1.8, 3.0), rx: rng.range(-0.4, 0.4), rz: rng.range(-0.4, 0.4), vary: 0.05,
    }));
  }
}

const MODELS = {
  oak(lo) {
    const d = lo ? 0 : 1;
    const parts = [P(G.cyl(0.2, 0.34, 3.4, lo ? 5 : 7), 0x6e4b2e, { y: 1.7, vary: 0.1 })];
    if (!lo) {
      parts.push(P(G.cyl(0.07, 0.12, 1.6, 5), 0x6e4b2e, { x: 0.5, y: 2.7, rz: -0.8 }));
      parts.push(P(G.cyl(0.07, 0.11, 1.4, 5), 0x6e4b2e, { x: -0.45, y: 2.9, z: 0.1, rz: 0.75 }));
    }
    parts.push(P(G.ico(1.8, d), 0x4f9a36, { y: 4.5, jitter: 0.22, shade: true }));
    parts.push(P(G.ico(1.3, d), 0x5aab3e, { x: 1.2, y: 3.9, z: 0.3, jitter: 0.18, shade: true }));
    parts.push(P(G.ico(1.25, d), 0x468a30, { x: -1.1, y: 4.0, z: -0.4, jitter: 0.18, shade: true }));
    if (!lo) parts.push(P(G.ico(1.1, 1), 0x62b546, { x: 0.2, y: 5.6, z: 0.5, jitter: 0.18, shade: true }));
    return U.mergeParts(parts, { ao: true });
  },
  birch(lo) {
    const d = lo ? 0 : 1;
    const parts = [P(G.cyl(0.15, 0.22, 4.6, lo ? 5 : 7), 0xeeeae0, { y: 2.3, vary: 0.04 })];
    if (!lo) for (let i = 0; i < 6; i++) parts.push(P(G.box(0.16, 0.06, 0.06), 0x2a2622, { y: 0.6 + i * 0.65, ry: i * 1.3, z: 0.17 }));
    parts.push(P(G.ico(1.25, d), 0x8cc84b, { y: 4.9, sy: 1.3, jitter: 0.16, shade: true }));
    parts.push(P(G.ico(0.95, d), 0x9ad455, { x: 0.7, y: 4.2, jitter: 0.14, shade: true }));
    parts.push(P(G.ico(0.9, d), 0x7fbc42, { x: -0.6, y: 4.4, z: 0.4, jitter: 0.14, shade: true }));
    return U.mergeParts(parts, { ao: true });
  },
  pine(lo) {
    const seg = lo ? 6 : 8;
    const parts = [P(G.cyl(0.18, 0.3, 3, 6), 0x5e3f28, { y: 1.5 })];
    const tiers = [[2.1, 2.6, 2.5], [1.7, 2.3, 3.9], [1.2, 2.0, 5.2], [0.75, 1.6, 6.3]];
    tiers.forEach((t, i) => parts.push(P(G.cone(t[0], t[1], seg), i % 2 ? 0x3b7d45 : 0x2f6b3a, { y: t[2], ry: i * 0.4, jitter: lo ? 0 : 0.08, shade: true })));
    return U.mergeParts(parts, { ao: true });
  },
  snow_pine(lo) {
    const seg = lo ? 6 : 8;
    const parts = [P(G.cyl(0.18, 0.3, 3, 6), 0x5e3f28, { y: 1.5 })];
    const tiers = [[2.1, 2.6, 2.5], [1.7, 2.3, 3.9], [1.2, 2.0, 5.2], [0.75, 1.6, 6.3]];
    tiers.forEach((t, i) => {
      parts.push(P(G.cone(t[0], t[1], seg), 0x2c5e3c, { y: t[2], ry: i * 0.4, shade: true }));
      parts.push(P(G.cone(t[0] * 0.72, t[1] * 0.42, seg), 0xf3f7fa, { y: t[2] + t[1] * 0.32, ry: i * 0.4 + 0.2, vary: 0.03 }));
    });
    return U.mergeParts(parts, { ao: true });
  },
  palm(lo) {
    const parts = [];
    let x = 0;
    for (let i = 0; i < 6; i++) {
      x = 0.045 * i * i;
      parts.push(P(G.cyl(0.2 - i * 0.012, 0.24 - i * 0.012, 1.35, lo ? 5 : 7), i % 2 ? 0x9c7a50 : 0x8a6a44, { x, y: 0.65 + i * 1.28, rz: -0.06 * i }));
    }
    const topY = 0.65 + 6 * 1.28, topX = 0.045 * 36;
    const n = lo ? 6 : 8;
    for (let k = 0; k < n; k++) {
      const leaf = G.box(3.2, 0.06, 0.62).translate(1.6, 0, 0);
      parts.push(P(leaf, k % 2 ? 0x5fa83a : 0x4f9a30, { x: topX, y: topY, ry: (k / n) * Math.PI * 2, rz: -0.45, vary: 0.08 }));
    }
    for (let k = 0; k < 3; k++) parts.push(P(G.sphere(0.2, 6, 4), 0x6b4a22, { x: topX + Math.cos(k * 2.1) * 0.3, y: topY - 0.3, z: Math.sin(k * 2.1) * 0.3 }));
    return U.mergeParts(parts, { ao: true });
  },
  jungle_tree(lo) {
    const d = lo ? 0 : 1;
    const parts = [P(G.cyl(0.4, 0.65, 8.5, lo ? 6 : 8), 0x6a5236, { y: 4.25, vary: 0.08 })];
    for (let k = 0; k < 4; k++) parts.push(P(G.cone(0.35, 2.2, 5), 0x6a5236, { x: Math.cos(k * 1.57) * 0.6, z: Math.sin(k * 1.57) * 0.6, y: 0.8, rz: Math.cos(k * 1.57) * 0.5, rx: -Math.sin(k * 1.57) * 0.5 }));
    parts.push(P(G.ico(3.3, d), 0x2f7d2a, { y: 9.0, sy: 0.5, jitter: 0.3, shade: true }));
    parts.push(P(G.ico(2.3, d), 0x3a9032, { x: 1.8, y: 8.2, z: 0.6, sy: 0.55, jitter: 0.25, shade: true }));
    parts.push(P(G.ico(2.1, d), 0x2a7025, { x: -1.6, y: 8.4, z: -0.9, sy: 0.55, jitter: 0.25, shade: true }));
    if (!lo) for (let k = 0; k < 6; k++) parts.push(P(G.cyl(0.04, 0.04, 2.6, 3), 0x3f8a30, { x: Math.cos(k) * 2.2, z: Math.sin(k) * 2.2, y: 6.9 }));
    return U.mergeParts(parts, { ao: true });
  },
  cherry(lo) {
    const d = lo ? 0 : 1;
    const parts = [P(G.cyl(0.18, 0.3, 3.0, lo ? 5 : 7), 0x4f3426, { y: 1.5, rz: 0.05 })];
    if (!lo) {
      parts.push(P(G.cyl(0.06, 0.1, 1.8, 5), 0x4f3426, { x: 0.6, y: 2.7, rz: -0.9 }));
      parts.push(P(G.cyl(0.06, 0.1, 1.6, 5), 0x4f3426, { x: -0.55, y: 2.8, rz: 0.85 }));
    }
    parts.push(P(G.ico(1.7, d), 0xf7b2cf, { y: 3.9, sy: 0.8, jitter: 0.22, shade: true }));
    parts.push(P(G.ico(1.25, d), 0xfac4dc, { x: 1.35, y: 3.5, z: 0.2, sy: 0.8, jitter: 0.18, shade: true }));
    parts.push(P(G.ico(1.2, d), 0xf29cc0, { x: -1.3, y: 3.6, z: -0.3, sy: 0.8, jitter: 0.18, shade: true }));
    parts.push(P(G.ico(1.0, d), 0xfde0ec, { x: 0.1, y: 4.7, z: 0.6, jitter: 0.15, shade: true }));
    return U.mergeParts(parts, { ao: true });
  },
  willow(lo) {
    const d = lo ? 0 : 1;
    const parts = [P(G.cyl(0.25, 0.42, 4.0, 7), 0x5b4a33, { y: 2.0 })];
    parts.push(P(G.ico(2.2, d), 0x8fb64f, { y: 4.8, sy: 0.75, jitter: 0.25, shade: true }));
    const n = lo ? 6 : 12;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      parts.push(P(G.cone(0.35, 2.8, 4), 0x9cc25a, { x: Math.cos(a) * 1.8, z: Math.sin(a) * 1.8, y: 3.2, rx: Math.PI, vary: 0.1 }));
    }
    return U.mergeParts(parts, { ao: true });
  },
  dead_tree() {
    return U.mergeParts([
      P(G.cyl(0.14, 0.3, 4.2, 6), 0x7a6a5a, { y: 2.1 }),
      P(G.cyl(0.05, 0.09, 1.8, 4), 0x7a6a5a, { x: 0.55, y: 3.0, rz: -0.9 }),
      P(G.cyl(0.04, 0.08, 1.5, 4), 0x7a6a5a, { x: -0.5, y: 3.4, rz: 0.8 }),
      P(G.cyl(0.03, 0.06, 1.1, 4), 0x7a6a5a, { z: 0.4, y: 3.9, rx: 0.8 }),
    ], { ao: true });
  },
  cactus(lo) {
    const s = lo ? 6 : 8;
    return U.mergeParts([
      P(G.cyl(0.34, 0.4, 3.0, s), 0x4b8c3a, { y: 1.5, vary: 0.05 }),
      P(G.sphere(0.34, s, 4), 0x4b8c3a, { y: 3.0 }),
      P(G.cyl(0.18, 0.18, 0.7, s), 0x4b8c3a, { x: 0.6, y: 1.5, rz: Math.PI / 2 }),
      P(G.cyl(0.18, 0.2, 1.0, s), 0x56993f, { x: 0.92, y: 2.0 }),
      P(G.sphere(0.18, s, 4), 0x56993f, { x: 0.92, y: 2.5 }),
      P(G.cyl(0.16, 0.16, 0.6, s), 0x4b8c3a, { x: -0.55, y: 2.0, rz: Math.PI / 2 }),
      P(G.cyl(0.16, 0.18, 0.8, s), 0x56993f, { x: -0.82, y: 2.4 }),
      P(G.ico(0.14, 0), 0xff6fa8, { y: 3.35 }),
    ]);
  },
  giant_mushroom(lo) {
    const parts = [
      P(G.cyl(0.35, 0.55, 4.2, lo ? 6 : 9), 0xefe6d2, { y: 2.1 }),
      P(G.hemi(2.0, lo ? 8 : 12), 0xd8352e, { y: 4.0, sy: 0.6, vary: 0.05 }),
      P(G.cyl(1.95, 1.95, 0.12, lo ? 8 : 12), 0xf3d9c7, { y: 4.0 }),
    ];
    if (!lo) {
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4, th = 0.35 + (i % 3) * 0.3;
        parts.push(P(G.sphere(0.18, 5, 4), 0xffffff, { x: 2 * Math.sin(th) * Math.cos(a), y: 4.0 + 1.2 * Math.cos(th), z: 2 * Math.sin(th) * Math.sin(a) }));
      }
    }
    return U.mergeParts(parts);
  },
  glow_mushroom(lo) {
    const parts = [
      P(G.cyl(0.3, 0.5, 5.0, lo ? 6 : 9), 0xe8e2f5, { y: 2.5 }),
      P(G.hemi(2.3, lo ? 8 : 12), 0x6a5cff, { y: 4.9, sy: 0.55, top: 0x9b6cff }),
      P(G.cyl(2.25, 2.25, 0.12, lo ? 8 : 12), 0x3fd9ff, { y: 4.9 }),
    ];
    if (!lo) {
      for (let i = 0; i < 7; i++) {
        const a = i * 2.6, th = 0.4 + (i % 3) * 0.28;
        parts.push(P(G.sphere(0.16, 5, 4), 0x7ff3ff, { x: 2.3 * Math.sin(th) * Math.cos(a), y: 4.9 + 1.26 * Math.cos(th), z: 2.3 * Math.sin(th) * Math.sin(a) }));
      }
    }
    return U.mergeParts(parts);
  },
  fae_tree(lo) {
    const d = lo ? 0 : 1;
    const parts = [
      P(G.cyl(0.22, 0.38, 2.2, 6), 0x8a6bb8, { y: 1.1, rz: 0.12 }),
      P(G.cyl(0.18, 0.24, 2.2, 6), 0x8a6bb8, { x: 0.25, y: 3.0, rz: -0.18 }),
      P(G.ico(1.7, d), 0x56e0c8, { x: 0.3, y: 4.8, jitter: 0.2, shade: true }),
      P(G.ico(1.2, d), 0xff9be6, { x: 1.3, y: 4.2, z: 0.4, jitter: 0.16, shade: true }),
      P(G.ico(1.1, d), 0x7fd8ff, { x: -0.9, y: 4.4, z: -0.5, jitter: 0.16, shade: true }),
    ];
    if (!lo) for (let i = 0; i < 6; i++) parts.push(P(G.ico(0.12, 0), 0xfff3a0, { x: Math.cos(i) * 1.6, y: 3.4 + (i % 2) * 0.3, z: Math.sin(i) * 1.6 }));
    return U.mergeParts(parts, { ao: true });
  },
  crystal_spire() {
    const parts = [P(G.dodec(1.0), 0x6b6f86, { y: 0.3, sy: 0.5, jitter: 0.12 })];
    parts.push(P(G.oct(0.9), 0x9b8cff, { y: 3.0, sy: 3.6, vary: 0.05 }));
    const cols = [0x6fe6ff, 0xd08cff, 0x8ab8ff, 0xb08cff];
    for (let i = 0; i < 4; i++) {
      const a = i * 1.57 + 0.4;
      parts.push(P(G.oct(0.5), cols[i], { x: Math.cos(a) * 0.8, z: Math.sin(a) * 0.8, y: 1.6, sy: 2.6, rz: Math.cos(a) * 0.35, rx: -Math.sin(a) * 0.35, vary: 0.05 }));
    }
    return U.mergeParts(parts);
  },
  bush(lo) {
    return U.mergeParts([
      P(G.ico(0.8, 0), 0x4a8f33, { y: 0.55, jitter: 0.12, shade: true }),
      P(G.ico(0.6, 0), 0x56a03c, { x: 0.5, y: 0.45, z: 0.2, jitter: 0.1, shade: true }),
      P(G.ico(0.55, 0), 0x438530, { x: -0.45, y: 0.4, z: -0.2, jitter: 0.1, shade: true }),
    ]);
  },
  berry_bush() {
    const parts = [
      P(G.ico(0.8, 0), 0x3f8530, { y: 0.55, jitter: 0.12, shade: true }),
      P(G.ico(0.6, 0), 0x4a9437, { x: 0.5, y: 0.45, z: 0.2, jitter: 0.1, shade: true }),
    ];
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7, r = 0.7;
      parts.push(P(G.sphere(0.09, 5, 4), 0xd42a3c, { x: Math.cos(a) * r * 0.9, y: 0.5 + Math.sin(i * 1.7) * 0.35, z: Math.sin(a) * r * 0.9, vary: 0.02 }));
    }
    return U.mergeParts(parts);
  },
  fern() {
    const parts = [];
    for (let k = 0; k < 7; k++) {
      parts.push(P(G.box(1.25, 0.03, 0.28).translate(0.62, 0, 0), 0x3f8f3c, { y: 0.1, ry: (k / 7) * Math.PI * 2, rz: 0.55, top: 0x66b552 }));
    }
    return U.mergeParts(parts);
  },
  reed() {
    const parts = [];
    for (let k = 0; k < 6; k++) {
      const x = Math.cos(k * 2.3) * 0.3, z = Math.sin(k * 2.3) * 0.3, h = 1.5 + (k % 3) * 0.25;
      parts.push(P(G.cyl(0.025, 0.035, h, 3), 0x7a9a4a, { x, z, y: h / 2 }));
      if (k % 2 === 0) parts.push(P(G.cyl(0.06, 0.06, 0.32, 5), 0x6b4a2a, { x, z, y: h - 0.1 }));
    }
    return U.mergeParts(parts);
  },
  dry_shrub() {
    const parts = [];
    for (let k = 0; k < 7; k++) {
      parts.push(P(G.cyl(0.02, 0.04, 0.9, 3), 0x8a6a45, { x: Math.cos(k) * 0.12, z: Math.sin(k) * 0.12, y: 0.4, rz: Math.cos(k * 2.1) * 0.6, rx: Math.sin(k * 2.1) * 0.6 }));
    }
    parts.push(P(G.ico(0.3, 0), 0x9a8a55, { y: 0.45, jitter: 0.08 }));
    return U.mergeParts(parts);
  },
  fallen_log() {
    return U.mergeParts([
      P(G.cyl(0.34, 0.38, 3.6, 7), 0x6e4b2e, { y: 0.34, rz: Math.PI / 2 }),
      P(G.cyl(0.3, 0.3, 0.02, 7), 0xc9a777, { x: 1.81, y: 0.34, rz: Math.PI / 2 }),
      P(G.ico(0.45, 0), 0x5b8a3a, { x: -0.6, y: 0.62, sy: 0.4, jitter: 0.08 }),
    ]);
  },
  flower_patch(lo, palette) {
    const cols = FLOWER_PALETTES[palette] || FLOWER_PALETTES.meadow;
    const rng = new RNG(hashString(palette || 'meadow'));
    const parts = [];
    for (let i = 0; i < 8; i++) {
      const a = rng.next() * Math.PI * 2, d = rng.range(0.05, 0.65), x = Math.cos(a) * d, z = Math.sin(a) * d;
      const h = rng.range(0.3, 0.55);
      parts.push(P(G.cyl(0.018, 0.022, h, 3), 0x4f9a36, { x, z, y: h / 2 }));
      parts.push(P(G.ico(0.1, 0), cols[i % cols.length], { x, z, y: h + 0.04, sy: 0.7 }));
      parts.push(P(G.box(0.16, 0.02, 0.06), 0x5aab3e, { x: x + 0.05, z, y: h * 0.4, ry: a }));
    }
    return U.mergeParts(parts);
  },
  herb() {
    const parts = [];
    for (let k = 0; k < 6; k++) parts.push(P(G.box(0.5, 0.02, 0.16).translate(0.25, 0, 0), 0x6dbb4a, { y: 0.05, ry: k * 1.05, rz: 0.7, top: 0x8fd060 }));
    for (let k = 0; k < 3; k++) parts.push(P(G.ico(0.05, 0), 0xffffff, { x: Math.cos(k * 2) * 0.12, z: Math.sin(k * 2) * 0.12, y: 0.42 }));
    return U.mergeParts(parts);
  },
  mushroom_small() {
    const parts = [];
    const pos = [[0, 0, 1], [0.25, 0.15, 0.7], [-0.2, -0.18, 0.8]];
    pos.forEach((p, i) => {
      const s = p[2];
      parts.push(P(G.cyl(0.05 * s, 0.07 * s, 0.26 * s, 5), 0xeee0c8, { x: p[0], z: p[1], y: 0.13 * s }));
      parts.push(P(G.hemi(0.17 * s, 7), i === 1 ? 0xc9302c : 0xb5642e, { x: p[0], z: p[1], y: 0.25 * s, sy: 0.7 }));
    });
    return U.mergeParts(parts);
  },
  glowcap() {
    const parts = [];
    const pos = [[0, 0, 1], [0.22, 0.18, 0.75], [-0.2, -0.15, 0.85], [0.05, -0.28, 0.6]];
    pos.forEach((p) => {
      const s = p[2];
      parts.push(P(G.cyl(0.04 * s, 0.06 * s, 0.32 * s, 5), 0xd8e8ff, { x: p[0], z: p[1], y: 0.16 * s }));
      parts.push(P(G.hemi(0.16 * s, 7), 0x38e0ff, { x: p[0], z: p[1], y: 0.31 * s, sy: 0.75 }));
    });
    return U.mergeParts(parts);
  },
  moonpetal() {
    const parts = [P(G.cyl(0.02, 0.025, 0.5, 3), 0x5aa06a, { y: 0.25 })];
    for (let k = 0; k < 6; k++) parts.push(P(G.box(0.22, 0.02, 0.09).translate(0.11, 0, 0), 0xcfe6ff, { y: 0.52, ry: k * 1.047, rz: 0.35 }));
    parts.push(P(G.ico(0.06, 0), 0xfff6b0, { y: 0.55 }));
    return U.mergeParts(parts);
  },
  shell_cluster() {
    return U.mergeParts([
      P(G.cone(0.12, 0.25, 6), 0xf3d6c8, { y: 0.06, rz: Math.PI / 2 }),
      P(G.sphere(0.12, 6, 4), 0xffffff, { x: 0.25, y: 0.03, sy: 0.4 }),
      P(G.cone(0.1, 0.2, 5), 0xe8b4a0, { x: -0.2, z: 0.18, y: 0.05, rx: Math.PI / 2 }),
    ]);
  },
  driftwood() {
    return U.mergeParts([
      P(G.cyl(0.12, 0.16, 1.8, 5), 0xb8a68c, { y: 0.12, rz: Math.PI / 2, ry: 0.4 }),
      P(G.cyl(0.05, 0.07, 0.7, 4), 0xa8967c, { x: 0.3, y: 0.25, z: 0.2, rz: 1.0, ry: 1.2 }),
    ]);
  },
  rock() { return U.mergeParts([rockBase(0x8b8780, 0.9)]); },
  beach_rock() { return U.mergeParts([rockBase(0xb1a68f, 0.8)]); },
  boulder() {
    return U.mergeParts([
      P(G.dodec(1.8), 0x86827a, { y: 0.9, sy: 0.75, jitter: 0.3, shade: true, vary: 0.08 }),
      P(G.ico(1.25, 0), 0x5b8a3a, { y: 1.95, sy: 0.25, jitter: 0.1 }),
    ]);
  },
  mossy_rock() {
    return U.mergeParts([rockBase(0x7f7d74, 1.0), P(G.ico(0.75, 0), 0x5b8a3a, { y: 0.85, sy: 0.3, jitter: 0.08 })]);
  },
  sandstone_rock() {
    return U.mergeParts([
      P(G.box(1.6, 0.8, 1.3), 0xd3a46a, { y: 0.4, jitter: 0.12, vary: 0.08 }),
      P(G.box(1.2, 0.7, 1.0), 0xc99556, { y: 1.1, ry: 0.4, jitter: 0.1 }),
      P(G.box(0.7, 0.5, 0.6), 0xdcae78, { y: 1.65, ry: 0.9, jitter: 0.08 }),
    ]);
  },
  ice_rock() {
    return U.mergeParts([
      P(G.oct(1.0), 0xbfe6f5, { y: 0.8, sy: 1.3, jitter: 0.15, vary: 0.05 }),
      P(G.oct(0.6), 0xd8f2fb, { x: 0.7, y: 0.5, sy: 1.1, jitter: 0.1 }),
    ]);
  },
  obsidian_rock() {
    return U.mergeParts([
      P(G.dodec(1.0), 0x221d2a, { y: 0.6, sy: 0.8, jitter: 0.18, shade: true, vary: 0.12 }),
      P(G.oct(0.5), 0x2e2440, { x: 0.6, y: 0.8, sy: 1.6, rz: -0.3 }),
    ]);
  },
  iron_ore() {
    const parts = [rockBase(0x7d7a74, 1.0)];
    for (let i = 0; i < 7; i++) parts.push(P(G.box(0.22, 0.18, 0.22), 0xc9804e, { x: Math.cos(i * 0.9) * 0.6, y: 0.5 + (i % 3) * 0.12, z: Math.sin(i * 0.9) * 0.6, ry: i, rx: i * 0.7, vary: 0.1 }));
    return U.mergeParts(parts);
  },
  gold_ore() {
    const parts = [rockBase(0x77736b, 1.0)];
    for (let i = 0; i < 7; i++) parts.push(P(G.ico(0.14, 0), 0xf2c230, { x: Math.cos(i * 0.9) * 0.62, y: 0.5 + (i % 3) * 0.14, z: Math.sin(i * 0.9) * 0.62, vary: 0.05 }));
    return U.mergeParts(parts);
  },
  gem_ruby() { const p = [rockBase(0x6e6a64, 0.85)]; crystalsOn(p, [0xe0213f, 0xff4d6a], 5, 0.45, 0.85, 11); return U.mergeParts(p); },
  gem_sapphire() { const p = [rockBase(0x6e6a70, 0.85)]; crystalsOn(p, [0x2463ff, 0x4d8bff], 5, 0.45, 0.85, 12); return U.mergeParts(p); },
  gem_emerald() { const p = [rockBase(0x6a6e64, 0.85)]; crystalsOn(p, [0x18c25a, 0x4de08a], 5, 0.45, 0.85, 13); return U.mergeParts(p); },
  gem_amethyst() { const p = [rockBase(0x6c6876, 0.85)]; crystalsOn(p, [0x9b45ff, 0xc27aff], 5, 0.45, 0.85, 14); return U.mergeParts(p); },
  crystal_node() { const p = [rockBase(0x6b6f86, 0.6)]; crystalsOn(p, [0x6fe6ff, 0xb08cff, 0x8ab8ff], 7, 0.5, 0.6, 15); return U.mergeParts(p); },
  ember_node() {
    const parts = [rockBase(0x2b2424, 1.0)];
    for (let i = 0; i < 8; i++) parts.push(P(G.ico(0.16, 0), i % 2 ? 0xff6a1a : 0xffa21a, { x: Math.cos(i * 0.8) * 0.6, y: 0.55 + (i % 3) * 0.12, z: Math.sin(i * 0.8) * 0.6 }));
    return U.mergeParts(parts);
  },
  frost_node() { const p = [rockBase(0x9aa8b8, 0.7)]; crystalsOn(p, [0xaee8ff, 0xe4f7ff], 6, 0.5, 0.7, 16); return U.mergeParts(p); },
};

/* -------------------------------------------------------------------------
 * Grass and decorative flower geometries for the near-field detail layer.
 * Grey-scale vertex colours are tinted per instance.
 * ------------------------------------------------------------------------- */
function makeGrassGeometry() {
  const blades = 5;
  const pos = [], col = [], nor = [];
  const rng = new RNG(4242);
  for (let b = 0; b < blades; b++) {
    const a = rng.next() * Math.PI * 2, r = rng.range(0, 0.18);
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
    const h = rng.range(0.45, 0.85), w = rng.range(0.06, 0.1);
    const ra = rng.next() * Math.PI;
    const cx = Math.cos(ra) * w, cz = Math.sin(ra) * w;
    const lean = rng.range(-0.15, 0.15);
    pos.push(bx - cx, 0, bz - cz, bx + cx, 0, bz + cz, bx + lean, h, bz + lean * 0.5);
    col.push(0.45, 0.45, 0.45, 0.5, 0.5, 0.5, 1.0, 1.0, 1.0);
    nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

function makeFlowerGeometries() {
  const stem = U.mergeParts([
    P(G.cyl(0.015, 0.02, 0.45, 3), 0x4f9a36, { y: 0.225 }),
    P(G.box(0.14, 0.015, 0.05), 0x5aab3e, { x: 0.05, y: 0.18 }),
  ]);
  const head = U.mergeParts([
    P(G.ico(0.085, 0), 0xffffff, { y: 0.47, sy: 0.6, vary: 0.02 }),
    P(G.ico(0.035, 0), 0xfff0a0, { y: 0.5, vary: 0 }),
  ]);
  return { stem, head };
}
