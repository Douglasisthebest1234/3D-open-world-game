'use strict';
/* =========================================================================
 * world.js — Chunk streaming.  Chunks are generated around the player in
 * time-sliced steps (terrain + major vegetation, then near-field detail,
 * then grass) with LOD switching, frustum culling, shadow distance control,
 * harvested-resource persistence and exploration tracking.
 * ========================================================================= */

class Chunk {
  constructor(cx, cz) {
    this.cx = cx; this.cz = cz;
    this.key = U.key(cx, cz);
    this.group = new THREE.Group();
    this.group.position.set(cx * CONFIG.CHUNK_SIZE, 0, cz * CONFIG.CHUNK_SIZE);
    this.lod = null;
    this.terrainMesh = null;
    this.heights = null;
    this.res = 0;
    this.minH = 0; this.maxH = 0;
    this.placements = null;
    this.cellBiomes = null;
    this.major = [];
    this.detail = null;
    this.grass = null;
    this.nodesMajor = [];
    this.nodesDetail = [];
    this.box = new THREE.Box3();
    this.want = { lod: 'low', detail: false, grass: false };
    this.dist = 0;
    this.shadow = null;
  }
}

class World {
  constructor(game, terrain, landmarks, seed) {
    this.game = game;
    this.terrain = terrain;
    this.landmarks = landmarks;
    this.seed = seed >>> 0;
    this.root = new THREE.Group();
    game.scene.add(this.root);
    this.chunks = new Map();
    this.harvested = new Set();
    this.explored = new Set();
    this.mapCache = new Map();
    this.terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.center = { cx: NaN, cz: NaN, vd: NaN };
    this.queue = [];
    this.dummy = new THREE.Object3D();
    this.tmpColor = new THREE.Color();
    this.frustum = new THREE.Frustum();
    this.projMat = new THREE.Matrix4();
    this.exploreTimer = 0;
    this.grassGeo = makeGrassGeometry();
    const fg = makeFlowerGeometries();
    this.flowerStemGeo = fg.stem;
    this.flowerHeadGeo = fg.head;
  }

  chunkAt(x, z) {
    const S = CONFIG.CHUNK_SIZE;
    return this.chunks.get(U.key(Math.floor(x / S), Math.floor(z / S)));
  }

  groundHeight(x, z) {
    const S = CONFIG.CHUNK_SIZE;
    const cx = Math.floor(x / S), cz = Math.floor(z / S);
    const c = this.chunks.get(U.key(cx, cz));
    if (c && c.heights) return sampleHeightGrid(c.heights, c.res, x - cx * S, z - cz * S);
    return this.terrain.height(x, z);
  }

  update(dt, px, pz, camera) {
    const S = CONFIG.CHUNK_SIZE;
    const pcx = Math.floor(px / S), pcz = Math.floor(pz / S);
    const R = SETTINGS.viewDistance;
    if (pcx !== this.center.cx || pcz !== this.center.cz || R !== this.center.vd) {
      this.center.cx = pcx; this.center.cz = pcz; this.center.vd = R;
      this.refreshDesired(pcx, pcz, R);
    }
    const t0 = performance.now();
    const budget = this.game.state === 'menu' ? 9 : 6;
    let guard = 0;
    while (this.queue.length && performance.now() - t0 < budget && guard++ < 40) {
      const c = this.queue[0];
      if (!this.chunks.has(c.key)) { this.queue.shift(); continue; }
      const done = this.step(c);
      if (done) this.queue.shift();
    }
    // Culling + shadows.
    if (camera) {
      this.projMat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      this.frustum.setFromProjectionMatrix(this.projMat);
      for (const c of this.chunks.values()) {
        if (!c.terrainMesh) { c.group.visible = false; continue; }
        c.group.visible = this.frustum.intersectsBox(c.box);
        const sh = c.dist <= 2 && SETTINGS.shadows;
        if (sh !== c.shadow) {
          c.shadow = sh;
          for (const m of c.major) m.castShadow = sh && m.userData.shadow;
          if (c.detail) for (const m of c.detail) m.castShadow = sh && m.userData.shadow;
        }
      }
    }
    this.exploreTimer -= dt;
    if (this.exploreTimer <= 0 && this.game.state === 'playing' && !this.game.interior) {
      this.exploreTimer = 0.5;
      this.markExplored(pcx, pcz);
    }
  }

  refreshDesired(pcx, pcz, R) {
    const needed = new Set();
    for (let dz = -R; dz <= R; dz++) {
      for (let dx = -R; dx <= R; dx++) {
        if (dx * dx + dz * dz > (R + 0.5) * (R + 0.5)) continue;
        const cx = pcx + dx, cz = pcz + dz, key = U.key(cx, cz);
        needed.add(key);
        let c = this.chunks.get(key);
        if (!c) {
          c = new Chunk(cx, cz);
          this.chunks.set(key, c);
          this.root.add(c.group);
        }
        const d = Math.max(Math.abs(dx), Math.abs(dz));
        c.dist = d;
        c.want.lod = d <= CONFIG.HIGH_LOD_RADIUS ? 'high' : 'low';
        c.want.detail = d <= CONFIG.DETAIL_RADIUS;
        c.want.grass = d <= CONFIG.GRASS_RADIUS && SETTINGS.grassDensity > 0;
        if (!c.want.detail && c.detail) this.removeDetail(c);
        if (!c.want.grass && c.grass) this.removeGrass(c);
      }
    }
    for (const [key, c] of this.chunks) {
      if (!needed.has(key)) this.unloadChunk(c);
    }
    this.queue = Array.from(this.chunks.values()).filter((c) => this.needsWork(c));
    this.queue.sort((a, b) => a.dist - b.dist);
  }

  needsWork(c) {
    return !c.terrainMesh || c.lod !== c.want.lod || (c.want.detail && !c.detail) || (c.want.grass && !c.grass);
  }

  /* Perform one unit of work on a chunk; returns true when it is complete. */
  step(c) {
    if (!c.placements) this.generatePlacements(c);
    if (!c.terrainMesh || c.lod !== c.want.lod) {
      this.buildTerrain(c, c.want.lod);
      return !this.needsWork(c);
    }
    if (c.want.detail && !c.detail) {
      c.detail = this.buildVegLayer(c, 'detail', false);
      return !this.needsWork(c);
    }
    if (c.want.grass && !c.grass) {
      this.buildGrass(c);
      return !this.needsWork(c);
    }
    return true;
  }

  buildTerrain(c, lod) {
    const res = lod === 'high' ? CONFIG.RES_HIGH : CONFIG.RES_LOW;
    const data = this.terrain.buildChunk(c.cx, c.cz, res);
    if (c.terrainMesh) {
      c.group.remove(c.terrainMesh);
      c.terrainMesh.geometry.dispose();
    }
    const mesh = new THREE.Mesh(data.geometry, this.terrainMat);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    c.group.add(mesh);
    c.terrainMesh = mesh;
    c.heights = data.heights;
    c.res = data.res;
    c.minH = data.minH; c.maxH = data.maxH;
    c.lod = lod;
    const S = CONFIG.CHUNK_SIZE;
    c.box.min.set(c.cx * S, Math.min(data.minH - 4, -2), c.cz * S);
    c.box.max.set(c.cx * S + S, data.maxH + 16, c.cz * S + S);
    this.mapCache.set(c.key, data.map);
    for (const m of c.major) { c.group.remove(m); if (m.dispose) m.dispose(); }
    c.major = this.buildVegLayer(c, 'major', lod !== 'high');
    c.shadow = null;
  }

  generatePlacements(c) {
    const T = this.terrain, S = CONFIG.CHUNK_SIZE, x0 = c.cx * S, z0 = c.cz * S;
    const rng = new RNG(hashInts(c.cx, c.cz, this.seed ^ 0x7777));
    const cells = 16, cs = S / cells;
    const list = [];
    const biomes = new Array(cells * cells);
    for (let j = 0; j < cells; j++) {
      for (let i = 0; i < cells; i++) {
        const x = x0 + (i + 0.15 + rng.next() * 0.7) * cs;
        const z = z0 + (j + 0.15 + rng.next() * 0.7) * cs;
        const r1 = rng.next(), rr = rng.next(), rs = rng.next();
        const h = T.height(x, z);
        const b = T.biomeAt(x, z, h);
        biomes[j * cells + i] = b;
        if (!b.vegTotal || r1 > b.vegTotal) continue;
        let vt = null;
        for (const e of b.vegCum) if (r1 <= e[1]) { vt = e[0]; break; }
        if (!vt) continue;
        const minY = vt.minY !== undefined ? vt.minY : 0.5;
        if (h < minY) continue;
        if (this.landmarks.isExcluded(x, z)) continue;
        if (vt.layer === 'major' && (vt.kind === 'tree' || vt.kind === 'plant')) {
          if (T.slopeAt(x, z) > 0.33) continue;
        }
        list.push({ vt, x, z, y: h, rot: rr * Math.PI * 2, s: U.lerp(vt.scale[0], vt.scale[1], rs), idx: list.length, palette: b.flowers || 'meadow' });
      }
    }
    c.placements = list;
    c.cellBiomes = biomes;
  }

  buildVegLayer(c, layer, lo) {
    const S = CONFIG.CHUNK_SIZE, x0 = c.cx * S, z0 = c.cz * S;
    const groups = new Map();
    for (const p of c.placements) {
      if (p.vt.layer !== layer) continue;
      if (this.harvested.has(c.key + ':' + p.idx)) continue;
      const extra = p.vt.palette ? p.palette : undefined;
      const mk = p.vt.model + (extra ? ':' + extra : '');
      let ge = groups.get(mk);
      if (!ge) { ge = { vt: p.vt, items: [], extra }; groups.set(mk, ge); }
      ge.items.push(p);
    }
    const meshes = [];
    const nodes = layer === 'major' ? (c.nodesMajor = []) : (c.nodesDetail = []);
    const d = this.dummy, col = this.tmpColor;
    for (const ge of groups.values()) {
      const vt = ge.vt;
      const geo = getModel(vt.model, lo && layer === 'major', ge.extra);
      const im = new THREE.InstancedMesh(geo, MATS[vt.mat] || MATS.stiff, ge.items.length);
      im.frustumCulled = false;
      im.receiveShadow = true;
      im.castShadow = false;
      im.userData.shadow = !!vt.shadow;
      ge.items.forEach((p, i) => {
        d.position.set(p.x - x0, p.y - vt.sink * p.s, p.z - z0);
        d.rotation.set(0, p.rot, 0);
        d.scale.setScalar(p.s);
        d.updateMatrix();
        im.setMatrixAt(i, d.matrix);
        const v = 0.86 + hash01(p.idx, c.cx, c.cz) * 0.26;
        col.setRGB(v, v * (0.97 + hash01(c.cz, p.idx, 3) * 0.06), v);
        im.setColorAt(i, col);
        nodes.push({ key: c.key + ':' + p.idx, vt, x: p.x, y: p.y, z: p.z, hp: vt.hp, maxHp: vt.hp, mesh: im, index: i, chunk: c, scale: p.s, layer });
      });
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      c.group.add(im);
      meshes.push(im);
    }
    c.shadow = null;
    return meshes;
  }

  buildGrass(c) {
    const S = CONFIG.CHUNK_SIZE;
    const rng = new RNG(hashInts(c.cx, c.cz, this.seed ^ 0x4321));
    const cs = S / 16;
    const maxG = Math.floor(2600 * SETTINGS.grassDensity);
    const maxF = Math.floor(520 * SETTINGS.grassDensity);
    const gm = [], gc = [], fm = [], fc = [];
    const d = this.dummy, col = new THREE.Color();
    for (let n = 0; n < maxG; n++) {
      const lx = rng.next() * S, lz = rng.next() * S;
      const r = rng.next(), rr = rng.next(), rs = rng.next(), rh = rng.next();
      const b = c.cellBiomes[Math.min(15, Math.floor(lz / cs)) * 16 + Math.min(15, Math.floor(lx / cs))];
      if (!b.colGrass || r > b.grassDensity) continue;
      const h = sampleHeightGrid(c.heights, c.res, lx, lz);
      if (h < 0.35) continue;
      const h2 = sampleHeightGrid(c.heights, c.res, Math.min(S, lx + 1), lz);
      const h3 = sampleHeightGrid(c.heights, c.res, lx, Math.min(S, lz + 1));
      if (Math.abs(h2 - h) > 0.8 || Math.abs(h3 - h) > 0.8) continue;
      d.position.set(lx, h - 0.04, lz);
      d.rotation.set(0, rr * Math.PI * 2, 0);
      const s = 0.75 + rs * 0.6;
      d.scale.set(s, s * (0.8 + rh * 0.6), s);
      d.updateMatrix();
      gm.push(d.matrix.clone());
      col.copy(b.colGrass).multiplyScalar(0.82 + rh * 0.3);
      gc.push(col.r, col.g, col.b);
    }
    for (let n = 0; n < maxF; n++) {
      const lx = rng.next() * S, lz = rng.next() * S;
      const r = rng.next(), rr = rng.next(), rc = rng.next();
      const b = c.cellBiomes[Math.min(15, Math.floor(lz / cs)) * 16 + Math.min(15, Math.floor(lx / cs))];
      if (!b.flowers || r > b.flowerDensity) continue;
      const h = sampleHeightGrid(c.heights, c.res, lx, lz);
      if (h < 0.5) continue;
      d.position.set(lx, h - 0.02, lz);
      d.rotation.set(0, rr * Math.PI * 2, 0);
      d.scale.setScalar(0.8 + rc * 0.5);
      d.updateMatrix();
      fm.push(d.matrix.clone());
      const pal = FLOWER_PALETTES[b.flowers];
      col.setHex(pal[Math.floor(rc * pal.length) % pal.length]);
      fc.push(col.r, col.g, col.b);
    }
    const meshes = [];
    const make = (geo, mat, mats, cols) => {
      if (!mats.length) return;
      const im = new THREE.InstancedMesh(geo, mat, mats.length);
      im.frustumCulled = false;
      im.receiveShadow = true;
      for (let i = 0; i < mats.length; i++) {
        im.setMatrixAt(i, mats[i]);
        col.setRGB(cols[i * 3], cols[i * 3 + 1], cols[i * 3 + 2]);
        im.setColorAt(i, col);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      c.group.add(im);
      meshes.push(im);
    };
    make(this.grassGeo, MATS.grass, gm, gc);
    if (fm.length) {
      const stemCols = [];
      for (let i = 0; i < fm.length; i++) stemCols.push(0.32, 0.62, 0.26);
      make(this.flowerStemGeo, MATS.flower, fm, stemCols);
      make(this.flowerHeadGeo, MATS.flower, fm, fc);
    }
    c.grass = meshes;
  }

  removeDetail(c) {
    if (!c.detail) return;
    for (const m of c.detail) { c.group.remove(m); if (m.dispose) m.dispose(); }
    c.detail = null;
    c.nodesDetail = [];
  }

  removeGrass(c) {
    if (!c.grass) return;
    for (const m of c.grass) { c.group.remove(m); if (m.dispose) m.dispose(); }
    c.grass = null;
  }

  unloadChunk(c) {
    this.removeDetail(c);
    this.removeGrass(c);
    for (const m of c.major) { c.group.remove(m); if (m.dispose) m.dispose(); }
    c.major = [];
    c.nodesMajor = [];
    if (c.terrainMesh) { c.terrainMesh.geometry.dispose(); c.terrainMesh = null; }
    this.root.remove(c.group);
    this.chunks.delete(c.key);
    if (this.game.wildlife) this.game.wildlife.onChunkUnloaded(c.key);
  }

  /* Synchronously build chunks around a point (used when spawning). */
  forceLoad(x, z, radius) {
    const S = CONFIG.CHUNK_SIZE;
    const pcx = Math.floor(x / S), pcz = Math.floor(z / S);
    this.center.cx = NaN;
    this.refreshDesired(pcx, pcz, SETTINGS.viewDistance);
    this.center.cx = pcx; this.center.cz = pcz; this.center.vd = SETTINGS.viewDistance;
    for (const c of this.chunks.values()) {
      if (c.dist <= radius) { let g = 0; while (this.needsWork(c) && g++ < 5) this.step(c); }
    }
    this.queue = this.queue.filter((c) => this.needsWork(c));
  }

  nodesNear(x, z, r) {
    const out = [];
    const S = CONFIG.CHUNK_SIZE;
    const r2 = r * r;
    const g = this.game;
    if (g.interior) {
      for (const n of g.interior.nodes) if (!n.removed && U.dist2(x, z, n.x, n.z) < r2) out.push(n);
      return out;
    }
    for (let cx = Math.floor((x - r) / S); cx <= Math.floor((x + r) / S); cx++) {
      for (let cz = Math.floor((z - r) / S); cz <= Math.floor((z + r) / S); cz++) {
        const c = this.chunks.get(U.key(cx, cz));
        if (!c) continue;
        for (const n of c.nodesMajor) if (!n.removed && U.dist2(x, z, n.x, n.z) < r2 + n.vt.collide * n.vt.collide * n.scale) out.push(n);
        for (const n of c.nodesDetail) if (!n.removed && U.dist2(x, z, n.x, n.z) < r2) out.push(n);
      }
    }
    return out;
  }

  treesNear(x, z, r, out) {
    out.length = 0;
    const S = CONFIG.CHUNK_SIZE;
    for (let cx = Math.floor((x - r) / S); cx <= Math.floor((x + r) / S); cx++) {
      for (let cz = Math.floor((z - r) / S); cz <= Math.floor((z + r) / S); cz++) {
        const c = this.chunks.get(U.key(cx, cz));
        if (!c) continue;
        for (const n of c.nodesMajor) {
          if (n.removed || !n.vt.collide) continue;
          const rr = r + n.vt.collide * n.scale;
          if (U.dist2(x, z, n.x, n.z) < rr * rr) out.push(n);
        }
      }
    }
    return out;
  }

  harvest(node) {
    node.removed = true;
    this.harvested.add(node.key);
    if (node.interior) {
      node.mesh.visible = false;
      return;
    }
    const m = node.mesh;
    this.dummy.position.set(0, -1000, 0);
    this.dummy.scale.setScalar(0.0001);
    this.dummy.updateMatrix();
    m.setMatrixAt(node.index, this.dummy.matrix);
    m.instanceMatrix.needsUpdate = true;
    this.dummy.scale.setScalar(1);
  }

  markExplored(pcx, pcz) {
    const prog = this.game.progression;
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (dx * dx + dz * dz > 5) continue;
        const k = U.key(pcx + dx, pcz + dz);
        if (!this.explored.has(k)) {
          this.explored.add(k);
          if (prog) prog.onChunkExplored(pcx + dx, pcz + dz);
        }
      }
    }
  }

  getMapThumb(key) {
    let m = this.mapCache.get(key);
    if (!m) {
      const [cx, cz] = key.split(',').map(Number);
      m = this.terrain.mapThumb(cx, cz);
      this.mapCache.set(key, m);
    }
    return m;
  }

  dispose() {
    for (const c of Array.from(this.chunks.values())) this.unloadChunk(c);
    this.game.scene.remove(this.root);
    this.terrainMat.dispose();
  }
}
