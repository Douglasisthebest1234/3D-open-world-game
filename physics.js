'use strict';
/* =========================================================================
 * physics.js — Oriented-box collision world (structures, landmarks,
 * interiors) with a spatial hash, plus the interaction registry that powers
 * the "[E] Interact" prompts.
 * ========================================================================= */

class Collision {
  constructor() {
    this.cell = 16;
    this.grid = new Map();
    this.owners = new Map();
    this._seen = new Set();
    this._out = [];
  }

  addBox(owner, cx, cy, cz, hx, hy, hz, rot, opts) {
    rot = rot || 0;
    const c = Math.cos(rot), s = Math.sin(rot);
    const ex = Math.abs(c) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(c) * hz;
    const b = {
      cx, cy, cz, hx, hy, hz, rot, c, s, owner,
      top: cy + hy, bottom: cy - hy,
      minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez,
      climbable: !opts || opts.climbable !== false,
      walkable: !opts || opts.walkable !== false,
      data: opts && opts.data,
      cells: [],
    };
    const C = this.cell;
    for (let gx = Math.floor(b.minX / C); gx <= Math.floor(b.maxX / C); gx++) {
      for (let gz = Math.floor(b.minZ / C); gz <= Math.floor(b.maxZ / C); gz++) {
        const k = gx + ',' + gz;
        let arr = this.grid.get(k);
        if (!arr) { arr = []; this.grid.set(k, arr); }
        arr.push(b);
        b.cells.push(k);
      }
    }
    let list = this.owners.get(owner);
    if (!list) { list = []; this.owners.set(owner, list); }
    list.push(b);
    return b;
  }

  removeOwner(owner) {
    const list = this.owners.get(owner);
    if (!list) return;
    for (const b of list) {
      for (const k of b.cells) {
        const arr = this.grid.get(k);
        if (!arr) continue;
        const i = arr.indexOf(b);
        if (i >= 0) arr.splice(i, 1);
        if (!arr.length) this.grid.delete(k);
      }
    }
    this.owners.delete(owner);
  }

  clear() { this.grid.clear(); this.owners.clear(); }

  query(x, z, r) {
    const out = this._out; out.length = 0;
    const seen = this._seen; seen.clear();
    const C = this.cell;
    for (let gx = Math.floor((x - r) / C); gx <= Math.floor((x + r) / C); gx++) {
      for (let gz = Math.floor((z - r) / C); gz <= Math.floor((z + r) / C); gz++) {
        const arr = this.grid.get(gx + ',' + gz);
        if (!arr) continue;
        for (const b of arr) {
          if (seen.has(b)) continue;
          seen.add(b);
          if (x + r < b.minX || x - r > b.maxX || z + r < b.minZ || z - r > b.maxZ) continue;
          out.push(b);
        }
      }
    }
    // Extra solid boxes from a block world (the Deep), when one is active.
    if (this.provider) this.provider.collect(x, z, r, out);
    return out;
  }

  /* Highest walkable box top under (x,z) that is not above y + stepUp. */
  groundAt(x, z, y, stepUp, radius) {
    const r = radius || 0.25;
    let best = -Infinity;
    const list = this.query(x, z, r);
    for (const b of list) {
      if (!b.walkable) continue;
      if (b.top > y + stepUp) continue;
      const dx = x - b.cx, dz = z - b.cz;
      const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
      if (Math.abs(lx) <= b.hx + r && Math.abs(lz) <= b.hz + r) {
        if (b.top > best) best = b.top;
      }
    }
    return best;
  }

  /* Lowest box bottom above head height (for jumping into ceilings). */
  ceilingAt(x, z, yHead, radius) {
    let best = Infinity;
    const list = this.query(x, z, radius);
    for (const b of list) {
      if (b.bottom < yHead - 0.6) continue;
      const dx = x - b.cx, dz = z - b.cz;
      const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
      if (Math.abs(lx) <= b.hx && Math.abs(lz) <= b.hz && b.bottom < best) best = b.bottom;
    }
    return best;
  }

  /* Push a vertical cylinder out of all overlapping boxes. */
  resolve(pos, radius, height, stepUp, result) {
    result.hit = false; result.box = null; result.nx = 0; result.nz = 0;
    const list = this.query(pos.x, pos.z, radius + 0.5);
    for (let iter = 0; iter < 2; iter++) {
      for (const b of list) {
        if (b.top <= pos.y + stepUp) continue;
        if (b.bottom >= pos.y + height) continue;
        const dx = pos.x - b.cx, dz = pos.z - b.cz;
        let lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
        const qx = U.clamp(lx, -b.hx, b.hx), qz = U.clamp(lz, -b.hz, b.hz);
        let ddx = lx - qx, ddz = lz - qz;
        const d2 = ddx * ddx + ddz * ddz;
        if (d2 >= radius * radius) continue;
        let pnx, pnz, push;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          pnx = ddx / d; pnz = ddz / d; push = radius - d;
        } else {
          const px = b.hx - Math.abs(lx), pz = b.hz - Math.abs(lz);
          if (px < pz) { pnx = Math.sign(lx) || 1; pnz = 0; push = px + radius; }
          else { pnx = 0; pnz = Math.sign(lz) || 1; push = pz + radius; }
        }
        lx += pnx * push; lz += pnz * push;
        // Back to world space.
        const wnx = pnx * b.c + pnz * b.s, wnz = -pnx * b.s + pnz * b.c;
        pos.x = b.cx + lx * b.c + lz * b.s;
        pos.z = b.cz - lx * b.s + lz * b.c;
        result.hit = true; result.box = b; result.nx = wnx; result.nz = wnz;
      }
    }
    return result;
  }
}

/* -------------------------------------------------------------------------
 * Interaction registry
 * ------------------------------------------------------------------------- */
class Interactions {
  constructor() { this.items = new Map(); }
  add(obj) {
    obj.enabled = obj.enabled !== false;
    this.items.set(obj.id, obj);
    return obj;
  }
  remove(id) { this.items.delete(id); }
  removeOwner(owner) {
    for (const [id, o] of this.items) if (o.owner === owner) this.items.delete(id);
  }
  clear() { this.items.clear(); }
  position(o) {
    if (o.getPos) return o.getPos();
    return o;
  }
  nearest(px, py, pz, fx, fz) {
    let best = null, bestScore = Infinity;
    for (const o of this.items.values()) {
      if (!o.enabled) continue;
      if (o.condition && !o.condition()) continue;
      const p = this.position(o);
      const dx = p.x - px, dy = p.y - py, dz = p.z - pz;
      const r = o.r || 2.5;
      const d2 = dx * dx + dz * dz;
      if (d2 > r * r || Math.abs(dy) > (o.dy || 3.5)) continue;
      const d = Math.sqrt(d2) || 0.001;
      const facing = (dx * fx + dz * fz) / d;
      const score = d * (1.6 - facing * 0.6);
      if (score < bestScore) { bestScore = score; best = o; }
    }
    return best;
  }
}
