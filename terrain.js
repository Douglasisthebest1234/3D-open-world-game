'use strict';
/* =========================================================================
 * terrain.js — The world height function, climate model and chunk mesh
 * generation.  Height combines continents, rivers, hills, ridged mountains,
 * terraced cliffs, ocean islands, desert dunes and landmark plateaus.
 * ========================================================================= */

const SAND_COLOR = new THREE.Color(0xe2d09a);
const WET_SAND = new THREE.Color(0xc4b384);
const DEEP_COLOR = new THREE.Color(0x2e5e6a);
const SNOW_COLOR = new THREE.Color(0xf4f7fb);
const MAP_WATER = new THREE.Color(0x3d8fc6);
const MAP_DEEP = new THREE.Color(0x1f5a8a);

class Terrain {
  constructor(seed) {
    this.seed = seed >>> 0;
    const r = new RNG(this.seed ^ 0x9e3779b9);
    const mk = () => new Simplex(Math.floor(r.next() * 4294967296));
    this.nWarp = mk(); this.nCont = mk(); this.nRiver = mk(); this.nHill = mk();
    this.nMount = mk(); this.nRidge = mk(); this.nCliff = mk(); this.nIsland = mk();
    this.nDetail = mk(); this.nTemp = mk(); this.nMoist = mk(); this.nMagic = mk();
    this.nVolc = mk(); this.nFlower = mk(); this.nColor = mk(); this.nDune = mk();
    this.landmarks = null;
    this._cl = { t: 0, m: 0, g: 0, v: 0, f: 0 };
    this._tc = new THREE.Color();
  }

  /* Height before landmark plateaus/volcanoes are applied. */
  rawHeight(x, z) {
    const wx = x + this.nWarp.noise2(x * 0.002, z * 0.002) * 60;
    const wz = z + this.nWarp.noise2(x * 0.002 + 31.7, z * 0.002 - 12.3) * 60;
    let c = fbm(this.nCont, wx * 0.00055, wz * 0.00055, 4);
    const d2 = x * x + z * z;
    c += 0.45 * Math.exp(-d2 / (700 * 700));
    const land = U.smoothstep(-0.12, 0.08, c);
    let h = -28 + land * 30 + c * 30 * land;

    const rv = Math.abs(fbm(this.nRiver, wx * 0.0011, wz * 0.0011, 3));
    const river = 1 - U.smoothstep(0.012, 0.05, rv);
    const valley = 1 - U.smoothstep(0.02, 0.2, rv);

    h += fbm(this.nHill, wx * 0.004, wz * 0.004, 4) * 10 * land;

    const mm = U.smoothstep(0.05, 0.45, fbm(this.nMount, wx * 0.0008, wz * 0.0008, 3) + c * 0.4) * land * (1 - valley * 0.85);
    if (mm > 0.001) {
      const rid = ridged(this.nRidge, wx * 0.0028, wz * 0.0028, 5);
      h += mm * (rid * rid * 170 + rid * 25);
    }

    const cl = U.smoothstep(0.25, 0.5, this.nCliff.noise2(x * 0.0015, z * 0.0015)) * land;
    if (cl > 0 && h > 6) {
      const step = 9, tt = h / step, fl = Math.floor(tt), fr = tt - fl;
      const ter = (fl + U.smoothstep(0.3, 0.7, fr)) * step;
      h = U.lerp(h, ter, cl * 0.85);
    }

    const ocean = 1 - land;
    if (ocean > 0.01) {
      const isl = fbm(this.nIsland, x * 0.0035, z * 0.0035, 3);
      if (isl > 0.22) h += (isl - 0.22) * 150 * ocean;
    }

    h += fbm(this.nDetail, x * 0.03, z * 0.03, 2) * 1.2;

    if (land > 0.4 && h > 2) h = U.lerp(h, 3 + (h - 3) * 0.4, valley * 0.55 * land);
    const rl = river * U.smoothstep(0.4, 0.85, land);
    if (rl > 0) h = U.lerp(h, Math.min(h, -2.4), rl);
    return h;
  }

  climate(x, z, h, out) {
    out = out || this._cl;
    const sp = Math.exp(-(x * x + z * z) / (520 * 520));
    let t = fbm(this.nTemp, x * 0.00045 + 100, z * 0.00045, 3) * 1.45;
    t = t * (1 - sp) + 0.12 * sp;
    t -= Math.max(0, h - 25) / 170;
    let m = fbm(this.nMoist, x * 0.0006 - 50, z * 0.0006 + 70, 3) * 1.45;
    m = m * (1 - sp) - 0.05 * sp;
    let g = fbm(this.nMagic, x * 0.0009, z * 0.0009, 2) * 1.25;
    g = g * (1 - sp) - 0.4 * sp;
    let v = fbm(this.nVolc, x * 0.0005 - 300, z * 0.0005 + 200, 2) * 1.2;
    v = v * (1 - sp) - 0.4 * sp;
    const f = fbm(this.nFlower, x * 0.0016, z * 0.0016, 2) * 1.3;
    out.t = t; out.m = m; out.g = g; out.v = v; out.f = f;
    return out;
  }

  height(x, z) {
    let h = this.rawHeight(x, z);
    if (this.landmarks) h = this.landmarks.adjustHeight(x, z, h);
    if (h > 1.5) {
      const t = fbm(this.nTemp, x * 0.00045 + 100, z * 0.00045, 3) * 1.45;
      if (t > 0.3) {
        const m = fbm(this.nMoist, x * 0.0006 - 50, z * 0.0006 + 70, 3) * 1.45;
        const desert = U.smoothstep(0.3, 0.5, t) * U.smoothstep(0.05, -0.15, m) * U.smoothstep(1.5, 6, h);
        if (desert > 0) {
          const d = Math.abs(this.nDune.noise2(x * 0.011, z * 0.019) + 0.3 * this.nDune.noise2(x * 0.04, z * 0.03));
          h += (1 - Math.min(1, d)) * (1 - Math.min(1, d)) * 7 * desert;
        }
      }
    }
    return h;
  }

  sample(x, z) {
    const h = this.height(x, z);
    const cl = this.climate(x, z, h, {});
    return { h, cl, biome: pickBiome(h, cl) };
  }

  biomeAt(x, z, h) {
    if (h === undefined) h = this.height(x, z);
    return pickBiome(h, this.climate(x, z, h));
  }

  slopeAt(x, z) {
    const e = 1.2;
    const dx = this.height(x + e, z) - this.height(x - e, z);
    const dz = this.height(x, z + e) - this.height(x, z - e);
    const ny = 2 * e / Math.sqrt(dx * dx + dz * dz + 4 * e * e);
    return 1 - ny;
  }

  normalAt(x, z, out) {
    const e = 0.8;
    const dx = this.height(x - e, z) - this.height(x + e, z);
    const dz = this.height(x, z - e) - this.height(x, z + e);
    out.set(dx, 2 * e, dz).normalize();
    return out;
  }

  groundColor(x, z, h, ny, out) {
    const cl = this.climate(x, z, h);
    const b = pickBiome(h, cl);
    const n1 = this.nColor.noise2(x * 0.045, z * 0.045), n2 = this.nColor.noise2(x * 0.011 + 50, z * 0.011);
    out.copy(b.col0).lerp(b.col1, U.clamp(0.5 + n1 * 0.4 + n2 * 0.35, 0, 1));
    if (b.id === 'flower_fields' || b.id === 'cherry_grove') {
      const pk = U.smoothstep(0.35, 0.7, this.nColor.noise2(x * 0.08 + 9, z * 0.08));
      if (pk > 0) out.lerp(this._tc.setHex(b.id === 'cherry_grove' ? 0xf0b8cc : 0xe8e070), pk * 0.35);
    }
    if (b.id !== 'ocean' && b.id !== 'beach' && b.id !== 'wetland' && b.id !== 'volcanic' && h < 2.8) {
      out.lerp(SAND_COLOR, U.smoothstep(2.8, 1.0, h));
    }
    if (h < 0.4) {
      const t = U.smoothstep(0.4, -16, h);
      this._tc.copy(WET_SAND).lerp(DEEP_COLOR, t);
      out.lerp(this._tc, U.smoothstep(0.4, -0.6, h));
    }
    const rock = U.smoothstep(0.8, 0.6, ny);
    if (rock > 0) out.lerp(b.colRock, rock);
    if (b.id !== 'volcanic' && b.id !== 'desert') {
      const snowLine = 96 + cl.t * 50;
      if (h > snowLine) out.lerp(SNOW_COLOR, U.smoothstep(snowLine, snowLine + 12, h) * (1 - rock * 0.55));
    }
    return b;
  }

  /* Build the mesh data for one chunk at the given resolution. */
  buildChunk(cx, cz, res) {
    const S = CONFIG.CHUNK_SIZE, step = S / res, x0 = cx * S, z0 = cz * S;
    const N = res + 1, E = res + 3;
    const ext = new Float32Array(E * E);
    for (let j = 0; j < E; j++) {
      for (let i = 0; i < E; i++) ext[j * E + i] = this.height(x0 + (i - 1) * step, z0 + (j - 1) * step);
    }
    const vc = N * N + 4 * N;
    const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), col = new Float32Array(vc * 3);
    const heights = new Float32Array(N * N);
    let minH = Infinity, maxH = -Infinity;
    const c = this._tc2 || (this._tc2 = new THREE.Color());
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const h = ext[(j + 1) * E + i + 1];
        let nx = ext[(j + 1) * E + i] - ext[(j + 1) * E + i + 2];
        let ny = 2 * step;
        let nz = ext[j * E + i + 1] - ext[(j + 2) * E + i + 1];
        const inv = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        nx *= inv; ny *= inv; nz *= inv;
        const v = j * N + i, k = v * 3;
        heights[v] = h;
        if (h < minH) minH = h;
        if (h > maxH) maxH = h;
        pos[k] = i * step; pos[k + 1] = h; pos[k + 2] = j * step;
        nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz;
        this.groundColor(x0 + i * step, z0 + j * step, h, ny, c);
        col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
      }
    }
    // Skirts hide cracks between chunks of different detail levels.
    const drop = step * 1.5 + 2;
    const edges = [];
    for (let i = 0; i < N; i++) edges.push(i);
    const edgeLists = [
      edges.map((i) => i),
      edges.map((i) => (N - 1) * N + i),
      edges.map((j) => j * N),
      edges.map((j) => j * N + N - 1),
    ];
    let sv = N * N;
    const skirtStart = [];
    for (const list of edgeLists) {
      skirtStart.push(sv);
      for (const v of list) {
        const k = v * 3, s = sv * 3;
        pos[s] = pos[k]; pos[s + 1] = pos[k + 1] - drop; pos[s + 2] = pos[k + 2];
        nor[s] = nor[k]; nor[s + 1] = nor[k + 1]; nor[s + 2] = nor[k + 2];
        col[s] = col[k] * 0.8; col[s + 1] = col[k + 1] * 0.8; col[s + 2] = col[k + 2] * 0.8;
        sv++;
      }
    }
    const idx = new Uint16Array(res * res * 6 + 4 * res * 12);
    let o = 0;
    for (let j = 0; j < res; j++) {
      for (let i = 0; i < res; i++) {
        const a = j * N + i, b = a + 1, cc = a + N, d = cc + 1;
        idx[o++] = a; idx[o++] = cc; idx[o++] = b;
        idx[o++] = b; idx[o++] = cc; idx[o++] = d;
      }
    }
    for (let e = 0; e < 4; e++) {
      const list = edgeLists[e], s0 = skirtStart[e];
      for (let k = 0; k < res; k++) {
        const v0 = list[k], v1 = list[k + 1], s1 = s0 + k, s2 = s0 + k + 1;
        idx[o++] = v0; idx[o++] = v1; idx[o++] = s1;
        idx[o++] = v1; idx[o++] = s2; idx[o++] = s1;
        idx[o++] = v0; idx[o++] = s1; idx[o++] = v1;
        idx[o++] = v1; idx[o++] = s1; idx[o++] = s2;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingSphere();

    // 8x8 thumbnail for minimap / world map.
    const map = new Uint8ClampedArray(8 * 8 * 4);
    for (let mj = 0; mj < 8; mj++) {
      for (let mi = 0; mi < 8; mi++) {
        const gi = Math.round((mi + 0.5) / 8 * res), gj = Math.round((mj + 0.5) / 8 * res);
        const v = gj * N + gi, k = v * 3, h = heights[v];
        c.setRGB(col[k], col[k + 1], col[k + 2]);
        if (h < 0) c.lerp(h < -10 ? MAP_DEEP : MAP_WATER, U.clamp(0.75 - h * 0.01, 0, 0.95));
        const shade = U.clamp(0.85 + (nor[k] - nor[k + 2]) * 0.5, 0.6, 1.2);
        const m = (mj * 8 + mi) * 4;
        map[m] = c.r * 255 * shade; map[m + 1] = c.g * 255 * shade; map[m + 2] = c.b * 255 * shade; map[m + 3] = 255;
      }
    }
    return { geometry: geo, heights, res, minH, maxH, map };
  }

  /* Map thumbnail for a chunk that is not loaded (sampled directly). */
  mapThumb(cx, cz) {
    const S = CONFIG.CHUNK_SIZE, map = new Uint8ClampedArray(8 * 8 * 4);
    const c = this._tc;
    for (let mj = 0; mj < 8; mj++) {
      for (let mi = 0; mi < 8; mi++) {
        const x = cx * S + (mi + 0.5) * 8, z = cz * S + (mj + 0.5) * 8;
        const h = this.height(x, z);
        this.groundColor(x, z, h, 0.95, c);
        if (h < 0) c.lerp(h < -10 ? MAP_DEEP : MAP_WATER, U.clamp(0.75 - h * 0.01, 0, 0.95));
        const m = (mj * 8 + mi) * 4;
        map[m] = c.r * 255; map[m + 1] = c.g * 255; map[m + 2] = c.b * 255; map[m + 3] = 255;
      }
    }
    return map;
  }
}

/* Interpolate a chunk height grid exactly as the rendered triangles do. */
function sampleHeightGrid(heights, res, lx, lz) {
  const step = CONFIG.CHUNK_SIZE / res;
  let fx = lx / step, fz = lz / step;
  let i = Math.floor(fx), j = Math.floor(fz);
  if (i >= res) i = res - 1; if (i < 0) i = 0;
  if (j >= res) j = res - 1; if (j < 0) j = 0;
  fx -= i; fz -= j;
  const N = res + 1;
  const ha = heights[j * N + i], hb = heights[j * N + i + 1], hc = heights[(j + 1) * N + i], hd = heights[(j + 1) * N + i + 1];
  if (fx + fz <= 1) return ha + (hb - ha) * fx + (hc - ha) * fz;
  return hd + (hc - hd) * (1 - fx) + (hb - hd) * (1 - fz);
}
