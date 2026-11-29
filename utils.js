'use strict';
/* =========================================================================
 * utils.js — Math helpers, formatting, and geometry merging utilities.
 * ========================================================================= */

const U = {
  clamp(v, a, b) { return v < a ? a : v > b ? b : v; },
  lerp(a, b, t) { return a + (b - a) * t; },
  smoothstep(e0, e1, x) {
    let t = (x - e0) / (e1 - e0);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return t * t * (3 - 2 * t);
  },
  damp(a, b, lambda, dt) { return a + (b - a) * (1 - Math.exp(-lambda * dt)); },
  angleDelta(a, b) {
    let d = (b - a) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  },
  dampAngle(a, b, lambda, dt) { return a + U.angleDelta(a, b) * (1 - Math.exp(-lambda * dt)); },
  dist2(ax, az, bx, bz) { const dx = ax - bx, dz = az - bz; return dx * dx + dz * dz; },
  key(cx, cz) { return cx + ',' + cz; },
  el(id) { return document.getElementById(id); },
  escape(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  formatDuration(sec) {
    sec = Math.max(0, Math.floor(sec));
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
    return `${m}m ${String(s).padStart(2, '0')}s`;
  },
  formatClock(hours) {
    const h = Math.floor(hours) % 24, m = Math.floor((hours - Math.floor(hours)) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  },
  formatDistance(m) { return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(2)} km`; },
  formatDate(ts) {
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) + ' ' +
      d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  },
  parseSeed(str) {
    str = String(str === undefined || str === null ? '' : str).trim();
    if (!str) return U.randomSeed();
    if (/^-?\d+$/.test(str)) return (parseInt(str, 10) >>> 0) % 4294967296;
    return hashString(str);
  },
  randomSeed() { return Math.floor(Math.random() * 999999999) + 1; },
  heading(dx, dz) { return Math.atan2(dx, dz); },
};

/* Deterministic per-vertex hash used for jitter and colour variation. */
function vertexHash(x, y, z, salt) {
  return hash01(Math.round(x * 97), Math.round(y * 97), Math.round(z * 97) + (salt | 0));
}

/*
 * Merge a list of primitive parts into a single indexed BufferGeometry with
 * baked vertex colours.  Each part: { geo, color, o: { x,y,z, rx,ry,rz, s,sx,sy,sz,
 * m (Matrix4), jitter, vary, shade, top (gradient colour) } }.
 * opts.ao darkens the bottom of the whole model for a soft ambient occlusion look.
 */
U.mergeParts = function (parts, opts) {
  opts = opts || {};
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const p = new THREE.Vector3(), s = new THREE.Vector3();
  const prepared = [];
  let vCount = 0, iCount = 0;
  for (const part of parts) {
    const o = part.o || {};
    const g = part.geo.clone();
    if (o.jitter) {
      const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
        const j = o.jitter;
        pa.setXYZ(i,
          x + (vertexHash(x, y, z, 1) - 0.5) * 2 * j,
          y + (vertexHash(x, y, z, 2) - 0.5) * 2 * j,
          z + (vertexHash(x, y, z, 3) - 0.5) * 2 * j);
      }
      g.computeVertexNormals();
    }
    if (o.m) m.copy(o.m);
    else {
      e.set(o.rx || 0, o.ry || 0, o.rz || 0);
      q.setFromEuler(e);
      p.set(o.x || 0, o.y || 0, o.z || 0);
      const sc = o.s !== undefined ? o.s : 1;
      s.set(o.sx !== undefined ? o.sx : sc, o.sy !== undefined ? o.sy : sc, o.sz !== undefined ? o.sz : sc);
      m.compose(p, q, s);
    }
    g.applyMatrix4(m);
    const n = g.attributes.position.count;
    prepared.push({ g, n, color: new THREE.Color(part.color), top: o.top !== undefined ? new THREE.Color(o.top) : null, o });
    vCount += n;
    iCount += g.index ? g.index.count : n;
  }
  const pos = new Float32Array(vCount * 3), nor = new Float32Array(vCount * 3), col = new Float32Array(vCount * 3);
  const idx = vCount > 65000 ? new Uint32Array(iCount) : new Uint16Array(iCount);
  let vo = 0, io = 0;
  let gMinY = Infinity, gMaxY = -Infinity;
  for (const e2 of prepared) {
    const pa = e2.g.attributes.position.array;
    for (let i = 1; i < pa.length; i += 3) { if (pa[i] < gMinY) gMinY = pa[i]; if (pa[i] > gMaxY) gMaxY = pa[i]; }
  }
  const tmp = new THREE.Color();
  for (const e2 of prepared) {
    const pa = e2.g.attributes.position.array, na = e2.g.attributes.normal.array;
    pos.set(pa, vo * 3);
    nor.set(na, vo * 3);
    let minY = Infinity, maxY = -Infinity;
    if (e2.o.shade || e2.top) {
      for (let i = 1; i < pa.length; i += 3) { if (pa[i] < minY) minY = pa[i]; if (pa[i] > maxY) maxY = pa[i]; }
    }
    const vary = e2.o.vary !== undefined ? e2.o.vary : 0.06;
    for (let i = 0; i < e2.n; i++) {
      const x = pa[i * 3], y = pa[i * 3 + 1], z = pa[i * 3 + 2];
      tmp.copy(e2.color);
      if (e2.top) tmp.lerp(e2.top, U.clamp((y - minY) / Math.max(0.001, maxY - minY), 0, 1));
      let f = 1 + (vertexHash(x, y, z, 7) - 0.5) * 2 * vary;
      if (e2.o.shade) f *= 0.72 + 0.28 * U.clamp((y - minY) / Math.max(0.001, maxY - minY), 0, 1);
      if (opts.ao) f *= 0.78 + 0.22 * U.clamp((y - gMinY) / Math.max(0.001, gMaxY - gMinY), 0, 1);
      const k = (vo + i) * 3;
      col[k] = Math.min(1, tmp.r * f); col[k + 1] = Math.min(1, tmp.g * f); col[k + 2] = Math.min(1, tmp.b * f);
    }
    if (e2.g.index) {
      const ia = e2.g.index.array;
      for (let i = 0; i < ia.length; i++) idx[io + i] = ia[i] + vo;
      io += ia.length;
    } else {
      for (let i = 0; i < e2.n; i++) idx[io + i] = vo + i;
      io += e2.n;
    }
    vo += e2.n;
    e2.g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
};

/* Soft round sprite texture for particles. */
U.makeDotTexture = function (size, soft) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(soft ? 0.35 : 0.6, 'rgba(255,255,255,0.85)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  return tex;
};

/* Leaf / petal shaped sprite texture. */
U.makeLeafTexture = function () {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  ctx.translate(32, 32);
  ctx.rotate(0.6);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-24, 0); ctx.lineTo(24, 0); ctx.stroke();
  return new THREE.CanvasTexture(c);
};
