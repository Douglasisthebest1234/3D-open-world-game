'use strict';
/* =========================================================================
 * noise.js — Seeded random numbers, hashing and 2D simplex noise.
 * Everything procedural in Aetherwild derives from these primitives so a
 * world seed always reproduces exactly the same world.
 * ========================================================================= */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class RNG {
  constructor(seed) { this._r = mulberry32(seed >>> 0); }
  next() { return this._r(); }
  range(a, b) { return a + (b - a) * this._r(); }
  int(a, b) { return Math.floor(a + (b - a + 1) * this._r()); }
  pick(arr) { return arr[Math.floor(this._r() * arr.length)]; }
  chance(p) { return this._r() < p; }
  sign() { return this._r() < 0.5 ? -1 : 1; }
  weighted(list) {
    let total = 0;
    for (const e of list) total += e[1];
    let r = this._r() * total;
    for (const e of list) { r -= e[1]; if (r <= 0) return e[0]; }
    return list[list.length - 1][0];
  }
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this._r() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
}

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return h >>> 0;
}

function hashInts(a, b, c) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul((c | 0) + 0x3c6ef372, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function hash01(a, b, c) { return hashInts(a, b, c) / 4294967296; }

const SIMPLEX_GX = new Float32Array([1, -1, 1, -1, 1, -1, 0, 0]);
const SIMPLEX_GY = new Float32Array([1, 1, -1, -1, 0, 0, 1, -1]);

class Simplex {
  constructor(seed) {
    const rng = new RNG(seed);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      const t = p[i]; p[i] = p[j]; p[j] = t;
    }
    this.perm = new Uint8Array(512);
    this.pm8 = new Uint8Array(512);
    for (let i = 0; i < 512; i++) {
      this.perm[i] = p[i & 255];
      this.pm8[i] = this.perm[i] & 7;
    }
  }

  noise2(xin, yin) {
    const F2 = 0.3660254037844386, G2 = 0.21132486540518713;
    const perm = this.perm, pm = this.pm8, GX = SIMPLEX_GX, GY = SIMPLEX_GY;
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s), j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const x0 = xin - (i - t), y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0, j1 = 1 - i1;
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255;
    let n = 0;
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 > 0) {
      const g = pm[ii + perm[jj]];
      t0 *= t0; n += t0 * t0 * (GX[g] * x0 + GY[g] * y0);
    }
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 > 0) {
      const g = pm[ii + i1 + perm[jj + j1]];
      t1 *= t1; n += t1 * t1 * (GX[g] * x1 + GY[g] * y1);
    }
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 > 0) {
      const g = pm[ii + 1 + perm[jj + 1]];
      t2 *= t2; n += t2 * t2 * (GX[g] * x2 + GY[g] * y2);
    }
    return 70 * n;
  }
}

/* Fractal Brownian motion, normalised to roughly [-1, 1]. */
function fbm(n, x, y, octaves, lacunarity, gain) {
  const lac = lacunarity || 2.0, gn = gain || 0.5;
  let sum = 0, amp = 1, freq = 1, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += n.noise2(x * freq + o * 17.13, y * freq - o * 11.71) * amp;
    norm += amp; amp *= gn; freq *= lac;
  }
  return sum / norm;
}

/* Ridged multifractal noise in [0, 1] — sharp mountain ridges. */
function ridged(n, x, y, octaves) {
  let sum = 0, amp = 1, freq = 1, norm = 0, prev = 1;
  for (let o = 0; o < octaves; o++) {
    let v = 1 - Math.abs(n.noise2(x * freq + o * 31.7, y * freq + o * 7.3));
    v *= v;
    sum += v * amp * (0.5 + prev * 0.5);
    prev = v; norm += amp; amp *= 0.5; freq *= 2.03;
  }
  return sum / norm;
}
