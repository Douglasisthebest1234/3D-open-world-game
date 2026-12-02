'use strict';
/* =========================================================================
 * deep.js — "The Deep": a mineable block world that lies beneath the whole
 * surface.  A Mineshaft leads down to the spot directly below it; caves,
 * lava lakes and ore veins are generated from the world seed, and every
 * block can be mined or placed.  Edits are stored per chunk and saved.
 *
 * The Deep plugs into the existing systems as a special kind of interior
 * (game.interior with isDeep = true) and feeds solid block columns to the
 * collision world, so the player, creatures, the camera and projectiles
 * all collide with blocks without special cases.
 * ========================================================================= */

const DEEP = { BS: 1.25, H: 48, CS: 16, BASE: -2200, MESH_R: 2, KEEP_R: 6, REACH: 5.2 };
DEEP.TOP = DEEP.BASE + DEEP.H * DEEP.BS;

/* Block table.  hard = seconds to mine with power 1; tier = pickaxe tier required. */
const BLOCKS = [
  { id: 'air' },
  { id: 'dirt', name: 'Packed Earth', color: 0x7a5a3c, hard: 0.45, tool: 'any', tier: 0, dust: 'dust' },
  { id: 'gravel', name: 'Gravel', color: 0x8a8078, hard: 0.55, tool: 'any', tier: 0, drop: ['stone', 1, 1, 0.35], dust: 'dust' },
  { id: 'stone', name: 'Stone', color: 0x8a857c, hard: 1.2, drop: ['stone', 1, 1] },
  { id: 'deepstone', name: 'Deepstone', color: 0x5c5a6a, hard: 1.9, drop: ['stone', 1, 1] },
  { id: 'bedrock', name: 'Bedrock', color: 0x2e2c30 },
  { id: 'roof', name: 'Bedrock', color: 0x4a3a2c },
  { id: 'coal', name: 'Coal Ore', ore: 0x1e1c1a, hard: 1.4, drop: ['charcoal', 1, 2] },
  { id: 'iron', name: 'Iron Ore', ore: 0xd89a6a, hard: 1.8, tier: 2, drop: ['iron_ore', 1, 1] },
  { id: 'gold', name: 'Gold Ore', ore: 0xffd54a, hard: 2.1, tier: 2, drop: ['gold_ore', 1, 1] },
  { id: 'ruby', name: 'Ruby Ore', ore: 0xe0213f, hard: 2.4, tier: 3, drop: ['ruby', 1, 1], dust: 'crystal' },
  { id: 'sapphire', name: 'Sapphire Ore', ore: 0x2a6bff, hard: 2.4, tier: 3, drop: ['sapphire', 1, 1], dust: 'crystal' },
  { id: 'emerald', name: 'Emerald Ore', ore: 0x18c25a, hard: 2.4, tier: 3, drop: ['emerald', 1, 1], dust: 'crystal' },
  { id: 'amethyst', name: 'Amethyst Ore', ore: 0x9b45ff, hard: 2.4, tier: 3, drop: ['amethyst', 1, 1], dust: 'crystal' },
  { id: 'crystal', name: 'Crystal Cluster', ore: 0x6fe6ff, glowOre: true, light: [0.25, 0.75, 0.95, 6], hard: 2.2, tier: 3, drop: ['crystal_shard', 1, 2], dust: 'spark' },
  { id: 'diamond', name: 'Diamond Ore', ore: 0xc8fdff, glowOre: true, light: [0.45, 0.75, 0.8, 3.5], hard: 3.0, tier: 3, drop: ['diamond', 1, 1], dust: 'spark' },
  { id: 'cobble', name: 'Cobblestone', color: 0x9a958c, hard: 1.1, drop: ['stone', 1, 1] },
  { id: 'planks', name: 'Wooden Planks', color: 0xb0804c, hard: 0.9, tool: 'axe', tier: 0, drop: ['wood', 1, 1], dust: 'dust' },
  { id: 'bricks', name: 'Stone Bricks', color: 0xa8a29a, hard: 1.5, drop: ['stone_bricks', 1, 1] },
  { id: 'torch', name: 'Torch', deco: 'torch', hard: 0.05, tool: 'any', tier: 0, drop: ['torch', 1, 1], light: [1.0, 0.62, 0.3, 9], dust: 'fire' },
  { id: 'shroom', name: 'Glowcap', deco: 'shroom', hard: 0.1, tool: 'any', tier: 0, drop: ['glowcap', 1, 1], light: [0.2, 0.7, 0.9, 6], dust: 'spark' },
  { id: 'lava', name: 'Lava', fluid: true, color: 0xff6a1a, light: [1.0, 0.45, 0.15, 6] },
  { id: 'obsidian', name: 'Obsidian', color: 0x2a2238, hard: 4.0, tier: 3, drop: ['obsidian', 1, 1], dust: 'crystal' },
];
const BLK = {};
BLOCKS.forEach((b, i) => {
  BLK[b.id] = i;
  b.n = i;
  b.solid = i !== 0 && !b.deco && !b.fluid;
  if (b.hard === undefined) b.hard = Infinity;
  if (b.tool === undefined) b.tool = 'pickaxe';
  if (b.tier === undefined) b.tier = 1;
  if (!b.dust) b.dust = 'dust';
});

/* Inventory items that can be placed as blocks (right-click in the Deep). */
const PLACEABLE = { stone: 'cobble', wood: 'planks', stone_bricks: 'bricks', torch: 'torch', obsidian: 'obsidian' };
for (const id in PLACEABLE) if (ITEMS[id]) ITEMS[id].block = PLACEABLE[id];

/* Ore veins: [block, minDepth, maxDepth, cell chance, fill, salt].  Depth is
 * counted in blocks from the roof; rarer ores are tested first. */
const ORE_GEN = [
  ['diamond', 36, 46, 0.006, 0.35, 11],
  ['crystal', 28, 46, 0.012, 0.5, 12],
  ['ruby', 24, 46, 0.006, 0.35, 13],
  ['sapphire', 24, 46, 0.006, 0.35, 14],
  ['emerald', 24, 46, 0.006, 0.35, 15],
  ['amethyst', 24, 46, 0.006, 0.35, 16],
  ['obsidian', 40, 46, 0.01, 0.6, 17],
  ['gold', 18, 46, 0.022, 0.45, 18],
  ['iron', 6, 44, 0.045, 0.5, 19],
  ['coal', 3, 34, 0.06, 0.55, 20],
];

/* Quad corners per face, wound counter-clockwise seen from outside. */
const DEEP_FACES = [
  { d: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], shade: 0.82 },
  { d: [-1, 0, 0], c: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], shade: 0.82 },
  { d: [0, 1, 0], c: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], shade: 1.0 },
  { d: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], shade: 0.55 },
  { d: [0, 0, 1], c: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], shade: 0.7 },
  { d: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], shade: 0.7 },
];
const DEEP_AMBIENT = [0.05, 0.045, 0.04];

function deepHash(seed, x, y, z) {
  return hashInts(x + Math.imul(seed, 374761393), y ^ Math.imul(seed, 668265263), z + seed) / 4294967296;
}

/* Smooth 3-D value noise in [0, 1]. */
function deepNoise(seed, x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let u = x - xi, v = y - yi, w = z - zi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = deepHash(seed, xi, yi, zi), b = deepHash(seed, xi + 1, yi, zi);
  const c = deepHash(seed, xi, yi + 1, zi), d = deepHash(seed, xi + 1, yi + 1, zi);
  const e = deepHash(seed, xi, yi, zi + 1), f = deepHash(seed, xi + 1, yi, zi + 1);
  const g = deepHash(seed, xi, yi + 1, zi + 1), h = deepHash(seed, xi + 1, yi + 1, zi + 1);
  const x0 = a + (b - a) * u, x1 = c + (d - c) * u, x2 = e + (f - e) * u, x3 = g + (h - g) * u;
  const y0 = x0 + (x1 - x0) * v, y1 = x2 + (x3 - x2) * v;
  return y0 + (y1 - y0) * w;
}

let DEEP_MAT = null;
function deepMaterial() {
  if (DEEP_MAT) return DEEP_MAT;
  // Lambert lighting from the scene, plus baked block light as emissive.
  DEEP_MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
  DEEP_MAT.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 blight;\nvarying vec3 vBlight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlight = blight;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBlight;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vBlight;');
  };
  return DEEP_MAT;
}

const deepRGB = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

class DeepWorld {
  constructor(game, x, z) {
    this.game = game;
    this.isDeep = true;
    this.owner = 'deep';
    this.style = { name: 'The Deep', fog: 0x0b0a0d };
    this.floorY = DEEP.BASE;
    this.H_CEIL = DEEP.H * DEEP.BS;
    this.nodes = [];
    this.seed = (game.seed ^ 0x5eed1234) >>> 0;
    this.lightIntensity = 0.9;
    this.lightDistance = 12;
    this.chunks = new Map();
    this.colCache = new Map();
    this.group = new THREE.Group();
    game.scene.add(this.group);
    this.lamps = [];
    this.lampsDirty = true;
    this.mine = null;
    this.target = null;
    this.hlTimer = 0;
    this.spawnT = 3;
    this.lavaT = 0;
    this.mapCanvas = document.createElement('canvas');
    this.mapCanvas.width = this.mapCanvas.height = 48;
    this.mapKey = '';
    this.mapTimer = 0;

    const hlGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(DEEP.BS * 1.02, DEEP.BS * 1.02, DEEP.BS * 1.02));
    this.hl = new THREE.LineSegments(hlGeo, new THREE.LineBasicMaterial({ color: 0xfff2c0, transparent: true, opacity: 0.8 }));
    this.hl.visible = false;
    this.crack = new THREE.Mesh(new THREE.BoxGeometry(DEEP.BS * 1.015, DEEP.BS * 1.015, DEEP.BS * 1.015),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }));
    this.crack.visible = false;
    this.group.add(this.hl, this.crack);

    game.collision.provider = this;
    this.entry = this.prepareArrival(x, z);
    // Build the area around the arrival point straight away (behind the fade).
    const CSm = DEEP.CS * DEEP.BS;
    const pcx = Math.floor(this.entry.x / CSm), pcz = Math.floor(this.entry.z / CSm);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) this.buildMesh(this.chunk(pcx + dx, pcz + dz));
  }

  /* ------------------------------------------------------------ data */
  chunk(cx, cz) {
    const key = cx + ',' + cz;
    let ch = this.chunks.get(key);
    if (ch) return ch;
    ch = { cx, cz, key, data: this.generate(cx, cz), mesh: null, dirty: false, sources: null, lamps: [] };
    const ed = this.game.deepEdits.get(key);
    if (ed) for (const [idx, id] of ed) ch.data[idx] = id;
    this.chunks.set(key, ch);
    return ch;
  }

  generate(cx, cz) {
    const { CS, H } = DEEP, seed = this.seed;
    const data = new Uint8Array(CS * CS * H);
    for (let lz = 0; lz < CS; lz++) {
      for (let lx = 0; lx < CS; lx++) {
        const i = cx * CS + lx, k = cz * CS + lz;
        const soil = 2 + Math.floor(deepNoise(seed ^ 0x51, i / 9, 0.5, k / 9) * 3);
        const slate = 23 + Math.floor(deepHash(seed, i, 7, k) * 3);
        const col = (lz * CS + lx) * H;
        for (let j = 0; j < H; j++) {
          const d = H - 1 - j;
          let id;
          if (j === 0 || (j === 1 && deepHash(seed, i, j, k) < 0.6) || (j === 2 && deepHash(seed, i, j, k) < 0.25)) id = BLK.bedrock;
          else if (d === 0 || (d === 1 && deepHash(seed, i, j, k) < 0.5)) id = BLK.roof;
          else {
            let air = false;
            if (d >= 3) {
              // Winding tunnels where two noise fields both cross their midpoint.
              const a = deepNoise(seed ^ 0xa1, i * 0.055, j * 0.11, k * 0.055) - 0.5;
              if (a < 0.06 && a > -0.06) {
                const b = deepNoise(seed ^ 0xb2, i * 0.055, j * 0.11, k * 0.055) - 0.5;
                if (b < 0.06 && b > -0.06) air = true;
              }
              // Larger caverns, more common with depth.
              if (!air && d >= 8 && deepNoise(seed ^ 0xc3, i * 0.045, j * 0.085, k * 0.045) > 0.83 - d * 0.0025) air = true;
            }
            if (air) id = j <= 3 ? BLK.lava : BLK.air;
            else if (d <= soil) id = deepHash(seed ^ 0x9, i, j, k) < 0.1 ? BLK.gravel : BLK.dirt;
            else {
              id = d >= slate ? BLK.deepstone : BLK.stone;
              if (d < 20 && deepHash(seed ^ 0x6, Math.floor(i / 3), Math.floor(j / 3), Math.floor(k / 3)) < 0.03 && deepHash(seed ^ 0x7, i, j, k) < 0.7) id = BLK.gravel;
              else {
                for (const o of ORE_GEN) {
                  if (d < o[1] || d > o[2]) continue;
                  if (deepHash(seed + o[5], Math.floor(i / 3), Math.floor(j / 3), Math.floor(k / 3)) < o[3] && deepHash(seed + o[5] * 7, i, j, k) < o[4]) { id = BLK[o[0]]; break; }
                }
              }
            }
          }
          data[col + j] = id;
        }
        // Glowcaps sprout on cave floors.
        for (let j = 3; j < H - 6; j++) {
          if (data[col + j] === BLK.air && BLOCKS[data[col + j - 1]].solid && deepHash(seed ^ 0x77, i, j, k) < 0.03) data[col + j] = BLK.shroom;
        }
      }
    }
    return data;
  }

  blockAt(i, j, k) {
    if (j < 0) return BLK.bedrock;
    if (j >= DEEP.H) return BLK.roof;
    const CS = DEEP.CS;
    const cx = Math.floor(i / CS), cz = Math.floor(k / CS);
    const ch = this.chunk(cx, cz);
    return ch.data[((k - cz * CS) * CS + (i - cx * CS)) * DEEP.H + j];
  }

  blockAtWorld(x, y, z) {
    const BS = DEEP.BS;
    return this.blockAt(Math.floor(x / BS), Math.floor((y - DEEP.BASE) / BS), Math.floor(z / BS));
  }

  isSolidAt(x, y, z) { return BLOCKS[this.blockAtWorld(x, y, z)].solid; }

  displayY(y) { return Math.round(y - DEEP.TOP); }

  /* Changes one block, records the edit and refreshes the affected meshes. */
  setBlock(i, j, k, id, deferred) {
    if (j < 0 || j >= DEEP.H) return;
    const { CS, H } = DEEP;
    const cx = Math.floor(i / CS), cz = Math.floor(k / CS);
    const lx = i - cx * CS, lz = k - cz * CS;
    const ch = this.chunk(cx, cz);
    const idx = (lz * CS + lx) * H + j;
    const old = ch.data[idx];
    if (old === id) return;
    ch.data[idx] = id;
    let ed = this.game.deepEdits.get(ch.key);
    if (!ed) { ed = new Map(); this.game.deepEdits.set(ch.key, ed); }
    ed.set(idx, id);
    this.colCache.delete(i + ',' + k);
    ch.sources = null;
    this.mapKey = '';
    const lit = BLOCKS[old].light || BLOCKS[id].light;
    // Rebuild loaded meshes now, or just flag them when `deferred` (bulk edits).
    const rebuild = (c) => { if (!c.mesh) return; if (deferred) c.dirty = true; else this.buildMesh(c); };
    rebuild(ch);
    if (lx === 0) rebuild(this.chunk(cx - 1, cz));
    if (lx === CS - 1) rebuild(this.chunk(cx + 1, cz));
    if (lz === 0) rebuild(this.chunk(cx, cz - 1));
    if (lz === CS - 1) rebuild(this.chunk(cx, cz + 1));
    if (lit) {
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const c = this.chunks.get((cx + dx) + ',' + (cz + dz));
        if (c && c.mesh && c !== ch) c.dirty = true;
      }
    }
  }

  /* ------------------------------------------------------------ collision */
  /* Called by Collision.query: solid block runs in each column near (x, z). */
  collect(x, z, r, out) {
    const BS = DEEP.BS;
    const i0 = Math.floor((x - r) / BS), i1 = Math.floor((x + r) / BS);
    const k0 = Math.floor((z - r) / BS), k1 = Math.floor((z + r) / BS);
    for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const runs = this.columnRuns(i, k);
      for (let n = 0; n < runs.length; n++) out.push(runs[n]);
    }
  }

  columnRuns(i, k) {
    const key = i + ',' + k;
    let runs = this.colCache.get(key);
    if (runs) return runs;
    const { CS, H, BS, BASE } = DEEP;
    const cx = Math.floor(i / CS), cz = Math.floor(k / CS);
    const ch = this.chunk(cx, cz);
    const base = ((k - cz * CS) * CS + (i - cx * CS)) * H;
    runs = [];
    const cxw = (i + 0.5) * BS, czw = (k + 0.5) * BS, h = BS / 2;
    const box = (bottom, top) => ({
      cx: cxw, cy: (top + bottom) / 2, cz: czw, hx: h, hy: (top - bottom) / 2, hz: h, rot: 0, c: 1, s: 0, owner: 'deep',
      top, bottom, minX: cxw - h, maxX: cxw + h, minZ: czw - h, maxZ: czw + h, climbable: false, walkable: true, cells: [],
    });
    let start = -1;
    for (let j = 0; j <= H; j++) {
      const s = j < H && BLOCKS[ch.data[base + j]].solid;
      if (s && start < 0) start = j;
      else if (!s && start >= 0) { runs.push(box(BASE + start * BS, BASE + j * BS)); start = -1; }
    }
    runs.push(box(DEEP.TOP, DEEP.TOP + 30));
    if (this.colCache.size > 30000) this.colCache.clear();
    this.colCache.set(key, runs);
    return runs;
  }

  /* ------------------------------------------------------------ arrival */
  prepareArrival(x, z) {
    const g = this.game, { BS, BASE, H } = DEEP;
    const shaft = g.building.structures.find((s) => s.type === 'mineshaft' && s.y < -1000 && Math.hypot(s.x - x, s.z - z) < 8);
    if (shaft) return { x: shaft.x + 2.2, y: shaft.y, z: shaft.z };
    // First visit below this spot: carve a small chamber and set up a shaft back to the surface.
    const ic = Math.floor(x / BS), kc = Math.floor(z / BS), j0 = H - 8;
    for (let di = -2; di <= 2; di++) for (let dk = -2; dk <= 2; dk++) {
      if (!BLOCKS[this.blockAt(ic + di, j0, kc + dk)].solid) this.setBlock(ic + di, j0, kc + dk, BLK.cobble, true);
      for (let dj = 1; dj <= 3; dj++) this.setBlock(ic + di, j0 + dj, kc + dk, BLK.air, true);
    }
    this.setBlock(ic + 2, j0 + 1, kc + 2, BLK.torch, true);
    const sx = (ic + 0.5) * BS, sy = BASE + (j0 + 1) * BS, sz = (kc + 0.5) * BS;
    g.building.placeFree('mineshaft', sx, sy, sz, 0);
    return { x: sx + 2.2, y: sy, z: sz };
  }

  /* ------------------------------------------------------------ meshing */
  computeSources(ch) {
    const { CS, H } = DEEP;
    const out = [];
    const d = ch.data;
    const open = (lx, j, lz) => lx < 0 || lz < 0 || lx >= CS || lz >= CS || j < 0 || j >= H || !BLOCKS[d[(lz * CS + lx) * H + j]].solid;
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const col = (lz * CS + lx) * H;
      for (let j = 0; j < H; j++) {
        const b = BLOCKS[d[col + j]];
        if (!b.light) continue;
        if (b.n === BLK.lava && (j + 1 >= H || d[col + j + 1] !== BLK.air || deepHash(this.seed, ch.cx * CS + lx, j, ch.cz * CS + lz) > 0.3)) continue;
        if (b.ore && !(open(lx + 1, j, lz) || open(lx - 1, j, lz) || open(lx, j + 1, lz) || open(lx, j - 1, lz) || open(lx, j, lz + 1) || open(lx, j, lz - 1))) continue;
        const L = b.light;
        out.push([lx + 0.5, j + 0.5, lz + 0.5, L[0], L[1], L[2], L[3], b.n]);
      }
    }
    ch.sources = out;
    return out;
  }

  lightGrid(ch) {
    const { CS, H } = DEEP, W = CS + 1, HH = H + 1;
    const grid = new Float32Array(W * HH * W * 3);
    for (let n = 0; n < grid.length; n += 3) { grid[n] = DEEP_AMBIENT[0]; grid[n + 1] = DEEP_AMBIENT[1]; grid[n + 2] = DEEP_AMBIENT[2]; }
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const nb = this.chunk(ch.cx + dx, ch.cz + dz);
      const src = nb.sources || this.computeSources(nb);
      for (const s of src) {
        const sx = s[0] + dx * CS, sy = s[1], sz = s[2] + dz * CS, R = s[6];
        const x0 = Math.max(0, Math.ceil(sx - R)), x1 = Math.min(CS, Math.floor(sx + R));
        const z0 = Math.max(0, Math.ceil(sz - R)), z1 = Math.min(CS, Math.floor(sz + R));
        const y0 = Math.max(0, Math.ceil(sy - R)), y1 = Math.min(H, Math.floor(sy + R));
        if (x0 > x1 || z0 > z1) continue;
        const R2 = R * R;
        for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
          const ddx = x - sx, ddy = y - sy, ddz = z - sz;
          const d2 = ddx * ddx + ddy * ddy + ddz * ddz;
          if (d2 >= R2) continue;
          let f = 1 - Math.sqrt(d2) / R; f *= f;
          const o = ((y * W + z) * W + x) * 3;
          grid[o] += s[3] * f; grid[o + 1] += s[4] * f; grid[o + 2] += s[5] * f;
        }
      }
    }
    return grid;
  }

  buildMesh(ch) {
    const { CS, H, BS } = DEEP, W = CS + 1;
    const light = this.lightGrid(ch);
    const pos = [], nor = [], col = [], lgt = [], idx = [];
    const data = ch.data;
    const bi = ch.cx * CS, bk = ch.cz * CS;
    const get = (lx, j, lz) => {
      if (j < 0) return BLK.bedrock;
      if (j >= H) return BLK.roof;
      if (lx >= 0 && lx < CS && lz >= 0 && lz < CS) return data[(lz * CS + lx) * H + j];
      return this.blockAt(bi + lx, j, bk + lz);
    };
    const corner = (x, y, z) => { const o = ((y * W + z) * W + x) * 3; return [light[o], light[o + 1], light[o + 2]]; };
    // Emit one quad given its 4 corner positions (block units), colour and per-corner light.
    const quad = (pts, n, rgb, lights) => {
      const v = pos.length / 3;
      for (let q = 0; q < 4; q++) {
        const p = pts[q];
        pos.push(p[0] * BS, p[1] * BS, p[2] * BS);
        nor.push(n[0], n[1], n[2]);
        col.push(rgb[0], rgb[1], rgb[2]);
        const L = lights[q];
        lgt.push(L[0], L[1], L[2]);
      }
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
    };
    const box = (lx, j, lz, lo, hi, hex, glow, shadeLight) => {
      const rgb = deepRGB(hex);
      for (const f of DEEP_FACES) {
        const pts = f.c.map((c) => [lx + lo[0] + c[0] * (hi[0] - lo[0]), j + lo[1] + c[1] * (hi[1] - lo[1]), lz + lo[2] + c[2] * (hi[2] - lo[2])]);
        const L = glow || shadeLight;
        quad(pts, f.d, [rgb[0] * f.shade, rgb[1] * f.shade, rgb[2] * f.shade], [L, L, L, L]);
      }
    };
    const lamps = [];
    for (let lz = 0; lz < CS; lz++) for (let lx = 0; lx < CS; lx++) {
      const colBase = (lz * CS + lx) * H;
      for (let j = 0; j < H; j++) {
        const id = data[colBase + j];
        if (id === BLK.air) continue;
        const b = BLOCKS[id];
        const i = bi + lx, k = bk + lz;
        if (b.deco) {
          const L = corner(lx, j, lz);
          const lit = [L[0] + 0.25, L[1] + 0.22, L[2] + 0.2];
          if (b.deco === 'torch') {
            box(lx, j, lz, [0.44, 0, 0.44], [0.56, 0.62, 0.56], 0x6b4a2e, null, lit);
            box(lx, j, lz, [0.4, 0.6, 0.4], [0.6, 0.82, 0.6], 0xffb347, [1.6, 1.1, 0.5]);
          } else {
            box(lx, j, lz, [0.44, 0, 0.44], [0.56, 0.32, 0.56], 0xe8e0d0, null, lit);
            box(lx, j, lz, [0.24, 0.3, 0.24], [0.76, 0.46, 0.76], 0x38e0ff, [0.35, 1.0, 1.2]);
          }
          lamps.push({ x: (i + 0.5) * BS, y: DEEP.BASE + (j + 0.7) * BS, z: (k + 0.5) * BS, color: b.deco === 'torch' ? 0xffa050 : 0x6fd8ff });
          continue;
        }
        if (b.fluid) {
          const rgb = deepRGB(b.color), glow = [1.1, 0.5, 0.15];
          const up = get(lx, j + 1, lz);
          if (up !== BLK.lava && !BLOCKS[up].solid) {
            const pts = DEEP_FACES[2].c.map((c) => [lx + c[0], j + c[1] * 0.85, lz + c[2]]);
            quad(pts, [0, 1, 0], rgb, [glow, glow, glow, glow]);
          }
          continue;
        }
        // Base colour: ores sit in stone or deepstone depending on depth.
        let baseHex = b.color;
        if (b.ore) baseHex = H - 1 - j >= 24 ? BLOCKS[BLK.deepstone].color : BLOCKS[BLK.stone].color;
        const base = deepRGB(baseHex);
        const vary = 0.9 + deepHash(this.seed ^ 0x33, i, j, k) * 0.2;
        for (let fi = 0; fi < 6; fi++) {
          const f = DEEP_FACES[fi];
          const nb = get(lx + f.d[0], j + f.d[1], lz + f.d[2]);
          if (BLOCKS[nb].solid) continue;
          const s = f.shade * vary;
          const pts = f.c.map((c) => [lx + c[0], j + c[1], lz + c[2]]);
          const lights = f.c.map((c) => corner(lx + c[0], j + c[1], lz + c[2]));
          quad(pts, f.d, [base[0] * s, base[1] * s, base[2] * s], lights);
          if (b.ore) {
            // Two small mineral "nubs" poking out of each exposed face.
            const orgb = deepRGB(b.ore);
            const na = f.d[0] ? 0 : f.d[1] ? 1 : 2;
            const glow = b.glowOre ? [b.light[0] * 1.6, b.light[1] * 1.6, b.light[2] * 1.6] : null;
            const avg = lights[0];
            for (let m = 0; m < 2; m++) {
              const h1 = deepHash(this.seed ^ (0x100 + fi * 7 + m), i, j, k), h2 = deepHash(this.seed ^ (0x200 + fi * 7 + m), i, j, k);
              const size = 0.18 + h1 * 0.12;
              const ctr = [0, 0, 0];
              let t = 0;
              for (let ax = 0; ax < 3; ax++) {
                if (ax === na) continue;
                ctr[ax] = 0.25 + (t === 0 ? h1 : h2) * 0.5;
                t++;
              }
              const npts = f.c.map((c) => {
                const p = [0, 0, 0];
                for (let ax = 0; ax < 3; ax++) p[ax] = ax === na ? c[ax] + f.d[ax] * 0.035 : ctr[ax] + (c[ax] - 0.5) * size;
                return [lx + p[0], j + p[1], lz + p[2]];
              });
              const ns = 0.85 + h2 * 0.3;
              const nl = glow || [avg[0] + 0.12, avg[1] + 0.12, avg[2] + 0.12];
              quad(npts, f.d, [orgb[0] * ns * f.shade, orgb[1] * ns * f.shade, orgb[2] * ns * f.shade], [nl, nl, nl, nl]);
            }
          }
        }
      }
    }
    ch.lamps = lamps;
    this.lampsDirty = true;
    if (ch.mesh) { this.group.remove(ch.mesh); ch.mesh.geometry.dispose(); ch.mesh = null; }
    ch.dirty = false;
    if (!pos.length) { ch.mesh = new THREE.Group(); this.group.add(ch.mesh); ch.mesh.geometry = { dispose() {} }; return; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('blight', new THREE.Float32BufferAttribute(lgt, 3));
    geo.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, deepMaterial());
    mesh.position.set(ch.cx * CS * BS, DEEP.BASE, ch.cz * CS * BS);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    this.group.add(mesh);
    ch.mesh = mesh;
  }

  get lights() {
    if (this.lampsDirty) {
      this.lampsDirty = false;
      this._lights = [];
      for (const ch of this.chunks.values()) if (ch.mesh) for (const l of ch.lamps) this._lights.push(l);
    }
    return this._lights;
  }

  /* Loads meshes around the player, nearest first, within a time budget. */
  stream() {
    const pl = this.game.player.pos, CSm = DEEP.CS * DEEP.BS, R = DEEP.MESH_R;
    const pcx = Math.floor(pl.x / CSm), pcz = Math.floor(pl.z / CSm);
    const want = [];
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dz * dz > R * R + 1) continue;
      want.push([dx * dx + dz * dz, pcx + dx, pcz + dz]);
    }
    want.sort((a, b) => a[0] - b[0]);
    const t0 = performance.now();
    for (const [, cx, cz] of want) {
      const ch = this.chunk(cx, cz);
      if (ch.mesh && !ch.dirty) continue;
      this.buildMesh(ch);
      if (performance.now() - t0 > 7) break;
    }
    // Unload far meshes and forget far data (edits are kept separately).
    let dropped = false;
    for (const [key, ch] of this.chunks) {
      const ddx = ch.cx - pcx, ddz = ch.cz - pcz, d2 = ddx * ddx + ddz * ddz;
      if (ch.mesh && d2 > (R + 1.5) * (R + 1.5)) {
        this.group.remove(ch.mesh); ch.mesh.geometry.dispose(); ch.mesh = null; this.lampsDirty = true;
      }
      if (!ch.mesh && d2 > DEEP.KEEP_R * DEEP.KEEP_R) { this.chunks.delete(key); dropped = true; }
    }
    if (dropped) this.colCache.clear();
  }

  /* ------------------------------------------------------------ mining */
  raycast(ox, oy, oz, dx, dy, dz, maxDist) {
    const { BS, BASE } = DEEP;
    const x = ox / BS, y = (oy - BASE) / BS, z = oz / BS;
    let i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
    const sx = Math.sign(dx), sy = Math.sign(dy), sz = Math.sign(dz);
    const tdx = sx ? Math.abs(1 / dx) : Infinity, tdy = sy ? Math.abs(1 / dy) : Infinity, tdz = sz ? Math.abs(1 / dz) : Infinity;
    let tmx = sx > 0 ? (i + 1 - x) * tdx : sx < 0 ? (x - i) * tdx : Infinity;
    let tmy = sy > 0 ? (j + 1 - y) * tdy : sy < 0 ? (y - j) * tdy : Infinity;
    let tmz = sz > 0 ? (k + 1 - z) * tdz : sz < 0 ? (z - k) * tdz : Infinity;
    let ni = 0, nj = 0, nk = 0, t = 0;
    const maxT = maxDist / BS;
    for (let n = 0; n < 96 && t <= maxT; n++) {
      if (n > 0) {
        const id = this.blockAt(i, j, k);
        if (id !== BLK.air && id !== BLK.lava) return { i, j, k, id, ni, nj, nk, dist: t * BS };
      }
      if (tmx < tmy && tmx < tmz) { i += sx; t = tmx; tmx += tdx; ni = -sx; nj = 0; nk = 0; }
      else if (tmy < tmz) { j += sy; t = tmy; tmy += tdy; ni = 0; nj = -sy; nk = 0; }
      else { k += sz; t = tmz; tmz += tdz; ni = 0; nj = 0; nk = -sz; }
    }
    return null;
  }

  /* The block under the crosshair, if it is within reach of the player. */
  viewTarget() {
    const g = this.game, cam = g.camera, pl = g.player;
    const dir = this._dir || (this._dir = new THREE.Vector3());
    cam.getWorldDirection(dir);
    const hit = this.raycast(cam.position.x, cam.position.y, cam.position.z, dir.x, dir.y, dir.z, cam.position.distanceTo(pl.pos) + DEEP.REACH + 1);
    if (!hit) return null;
    const { BS, BASE } = DEEP;
    const cx = (hit.i + 0.5) * BS, cy = BASE + (hit.j + 0.5) * BS, cz = (hit.k + 0.5) * BS;
    const ddx = cx - pl.pos.x, ddy = cy - (pl.pos.y + 1.1), ddz = cz - pl.pos.z;
    if (ddx * ddx + ddy * ddy + ddz * ddz > DEEP.REACH * DEEP.REACH) return null;
    hit.x = cx; hit.y = cy; hit.z = cz;
    return hit;
  }

  /* Hold F or the left mouse button to mine.  Returns true when the left
   * button belongs to mining (so the player does not also swing to attack). */
  updateMining(dt, input) {
    const g = this.game, pl = g.player, inv = g.inventory;
    const hit = this.viewTarget();
    this.target = hit;
    if (!hit) { this.mine = null; this.crack.visible = false; return false; }
    this.hl.position.set(hit.x, hit.y, hit.z);
    this.hl.visible = true;
    this.hlTimer = 0.12;
    const def = BLOCKS[hit.id];
    let ok = isFinite(def.hard), need = '', power = 1;
    if (ok) {
      if (def.tool === 'any') power = 2.2;
      else {
        const t = inv.bestTool(def.tool);
        const tier = t ? t.tier : 0;
        if (tier < def.tier) { ok = false; need = (TIER_TOOL_NAMES[def.tool] || [])[def.tier] || 'a better tool'; }
        else power = t ? 1 + t.tier * 0.75 : 0.7;
      }
    }
    if (!pl.prompt) {
      pl.prompt = ok ? { key: 'F', text: `Mine ${def.name}`, icon: '⛏️' }
        : { key: '', text: isFinite(def.hard) ? `${def.name} — requires ${need}` : `${def.name} — unbreakable`, icon: '🔒', warn: true };
    }
    const enemyNear = g.wildlife.animals.some((a) => !a.dead && !a._removed && a.interior && !a.npc &&
      Math.hypot(a.pos.x - pl.pos.x, a.pos.z - pl.pos.z) < 3.2 && Math.abs(a.pos.y - pl.pos.y) < 3);
    const leftMine = input.mouse.left && !enemyNear;
    if (!input.isDown('KeyF') && !leftMine) { this.mine = null; this.crack.visible = false; return !enemyNear; }
    if (!ok) {
      if (input.wasPressed('KeyF') || input.mouse.leftPressed) {
        g.ui.toast(isFinite(def.hard) ? `You need a ${need} to mine ${def.name}.` : 'This rock is too hard to break.', 'warn');
        g.audio.play('error');
      }
      return true;
    }
    const key = hit.i + ',' + hit.j + ',' + hit.k;
    if (!this.mine || this.mine.key !== key) this.mine = { key, t: 0, swing: 0 };
    const m = this.mine;
    m.t += dt * power;
    m.swing -= dt;
    pl.yaw = U.dampAngle(pl.yaw, Math.atan2(hit.x - pl.pos.x, hit.z - pl.pos.z), 12, dt);
    if (m.swing <= 0) {
      m.swing = 0.32;
      pl.playAction('gather', 0.3);
      g.audio.play(def.tool === 'any' ? 'gather' : 'mine', { volume: 0.8 });
      g.combat.burst(hit.x + hit.ni * 0.65, hit.y + hit.nj * 0.65, hit.z + hit.nk * 0.65, def.dust);
    }
    const prog = U.clamp(m.t / def.hard, 0, 1);
    pl.gatherTarget = { hp: def.hard - m.t, maxHp: def.hard };
    this.crack.position.copy(this.hl.position);
    this.crack.visible = def.solid;
    this.crack.material.opacity = prog * 0.5;
    if (m.t >= def.hard) { this.breakBlock(hit); this.mine = null; this.crack.visible = false; }
    return true;
  }

  breakBlock(hit) {
    const g = this.game, def = BLOCKS[hit.id];
    this.setBlock(hit.i, hit.j, hit.k, BLK.air);
    g.combat.burst(hit.x, hit.y, hit.z, def.dust);
    g.audio.play('gather');
    const P2 = g.progression;
    P2.stats.blocksMined = (P2.stats.blocksMined || 0) + 1;
    if (def.drop) {
      const [item, mn, mx, chance] = def.drop;
      if (chance === undefined || Math.random() < chance) {
        const n = mn + Math.floor(Math.random() * (mx - mn + 1));
        const added = g.inventory.add(item, n, { source: 'gather' });
        if (added < n) g.ui.toast('Your pack is full!', 'warn');
      }
    }
    if (hit.id === BLK.diamond) P2.flags.foundDiamond = true;
  }

  /* Right-click with a block item: place it against the targeted face. */
  placeHeld() {
    const g = this.game, pl = g.player, inv = g.inventory;
    const held = inv.held();
    if (!held || !held.block) return false;
    const hit = this.target || this.viewTarget();
    if (!hit) { g.ui.toast('Aim at a nearby surface to place a block.', 'info'); return false; }
    const i = hit.i + hit.ni, j = hit.j + hit.nj, k = hit.k + hit.nk;
    if (j < 1 || j > DEEP.H - 2) { g.audio.play('error'); return false; }
    const cur = this.blockAt(i, j, k);
    if (cur !== BLK.air && cur !== BLK.lava) { g.audio.play('error'); return false; }
    const id = BLK[held.block];
    if (BLOCKS[id].solid) {
      const { BS, BASE } = DEEP, r = pl.radius;
      const x0 = i * BS, x1 = x0 + BS, y0 = BASE + j * BS, y1 = y0 + BS, z0 = k * BS, z1 = z0 + BS;
      const p = pl.pos;
      if (p.x + r > x0 && p.x - r < x1 && p.z + r > z0 && p.z - r < z1 && p.y + pl.height > y0 && p.y < y1) {
        g.ui.toast('You are standing in the way.', 'info');
        return false;
      }
    }
    if (!inv.remove(held.id, 1)) return false;
    this.setBlock(i, j, k, id);
    g.audio.play('build', { volume: 0.6 });
    pl.playAction('build', 0.3);
    g.progression.stats.blocksPlaced = (g.progression.stats.blocksPlaced || 0) + 1;
    return true;
  }

  /* ------------------------------------------------------------ per frame */
  update(dt) {
    const g = this.game, pl = g.player;
    this.stream();
    // Darker than a regular cave: torches and glowing minerals matter.
    g.sky.hemi.intensity = 0.2;
    g.sky.ambient.intensity = 0.07;
    this.hlTimer -= dt;
    if (this.hlTimer <= 0) { this.hl.visible = false; this.crack.visible = false; }
    // Lava burns.
    if (this.blockAtWorld(pl.pos.x, pl.pos.y + 0.3, pl.pos.z) === BLK.lava && !pl.dead) {
      this.lavaT -= dt;
      if (this.lavaT <= 0) { this.lavaT = 0.5; pl.invuln = 0; pl.takeDamage(12, 'molten lava'); pl.vel.y = 8; pl.onGround = false; }
    } else this.lavaT = 0;
    this.updateCreatures(dt);
  }

  updateCreatures(dt) {
    this.spawnT -= dt;
    if (this.spawnT > 0) return;
    this.spawnT = 6;
    const g = this.game, pl = g.player.pos, { BS, BASE, H } = DEEP;
    const mine = g.wildlife.animals.filter((a) => a.owner === 'deep' && !a._removed);
    for (const a of mine) {
      if (Math.hypot(a.pos.x - pl.x, a.pos.z - pl.z) > 55 || Math.abs(a.pos.y - pl.y) > 30) g.wildlife.removeAnimal(a);
    }
    if (mine.filter((a) => !a._removed && !a.dead).length >= 4) return;
    const jp = Math.floor((pl.y - BASE) / BS);
    for (let t = 0; t < 8; t++) {
      const ang = Math.random() * Math.PI * 2, dist = 14 + Math.random() * 12;
      const i = Math.floor((pl.x + Math.cos(ang) * dist) / BS), k = Math.floor((pl.z + Math.sin(ang) * dist) / BS);
      for (let dj = -5; dj <= 5; dj++) {
        const j = jp + dj;
        if (j < 3 || j > H - 4) continue;
        if (!BLOCKS[this.blockAt(i, j - 1, k)].solid || this.blockAt(i, j, k) !== BLK.air || this.blockAt(i, j + 1, k) !== BLK.air) continue;
        const d = H - 1 - j;
        const big = this.blockAt(i, j + 2, k) === BLK.air;
        const sp = d < 16 ? (big ? 'cave_bat' : 'rockback_beetle') : d < 30 ? (big && Math.random() < 0.4 ? 'cave_bat' : 'rockback_beetle') : 'crystal_mite';
        g.wildlife.spawnAt(sp, (i + 0.5) * BS, BASE + j * BS, (k + 0.5) * BS, { owner: 'deep', interior: true });
        return;
      }
    }
  }

  /* Minimap: a slice of the Deep at the player's height. */
  drawMap(ctx, W, H) {
    const g = this.game, pl = g.player.pos, { BS, BASE } = DEEP;
    const N = 48;
    const ci = Math.floor(pl.x / BS), ck = Math.floor(pl.z / BS), jf = Math.floor((pl.y - BASE) / BS + 0.05);
    const key = ci + ',' + ck + ',' + jf;
    this.mapTimer -= 1 / 60;
    if (key !== this.mapKey || this.mapTimer <= 0) {
      this.mapKey = key; this.mapTimer = 1;
      const mctx = this.mapCanvas.getContext('2d');
      const img = mctx.createImageData(N, N);
      for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
        const i = ci - N / 2 + a, k = ck - N / 2 + b;
        const id0 = this.blockAt(i, jf, k), id1 = this.blockAt(i, jf + 1, k);
        let c;
        if (id0 === BLK.torch || id1 === BLK.torch) c = [255, 210, 122];
        else if (id0 === BLK.shroom || id1 === BLK.shroom) c = [56, 224, 255];
        else if (id0 === BLK.lava) c = [255, 106, 26];
        else if (!BLOCKS[id0].solid || !BLOCKS[id1].solid) c = BLOCKS[this.blockAt(i, jf - 1, k)].solid ? [139, 128, 113] : [74, 68, 60];
        else c = [22, 19, 15];
        const o = (b * N + a) * 4;
        img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
      }
      mctx.putImageData(img, 0, 0);
    }
    ctx.fillStyle = '#0c0a08'; ctx.fillRect(0, 0, W, H);
    const scale = W / 60;
    const px = BS * scale;
    ctx.imageSmoothingEnabled = false;
    const ox = W / 2 + ((ci - N / 2) - pl.x / BS) * px, oz = H / 2 + ((ck - N / 2) - pl.z / BS) * px;
    ctx.drawImage(this.mapCanvas, ox, oz, N * px, N * px);
    ctx.imageSmoothingEnabled = true;
    ctx.font = '14px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const s of g.building.structures) {
      if (s.y > -1000) continue;
      const sx = W / 2 + (s.x - pl.x) * scale, sy = H / 2 + (s.z - pl.z) * scale;
      if (s.type === 'mineshaft') {
        const dx = sx - W / 2, dy = sy - H / 2, d = Math.hypot(dx, dy), R = W / 2 - 12;
        ctx.fillText('⬆️', d > R ? W / 2 + dx / d * R : sx, d > R ? H / 2 + dy / d * R : sy);
      } else { ctx.fillStyle = '#ffe7a8'; ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3); }
    }
    for (const a of g.wildlife.animals) {
      if (!a.interior || a.dead) continue;
      ctx.fillStyle = '#ff8a6a';
      ctx.beginPath(); ctx.arc(W / 2 + (a.pos.x - pl.x) * scale, H / 2 + (a.pos.z - pl.z) * scale, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  dispose() {
    const g = this.game;
    g.scene.remove(this.group);
    for (const ch of this.chunks.values()) if (ch.mesh) ch.mesh.geometry.dispose();
    this.hl.geometry.dispose(); this.crack.geometry.dispose();
    this.chunks.clear();
    this.colCache.clear();
    if (g.collision.provider === this) g.collision.provider = null;
    g.wildlife.removeOwner('deep');
  }
}

/* Saved edits: [[cx, cz, [idx, id, idx, id, ...]], ...] */
function serializeDeepEdits(edits) {
  const out = [];
  for (const [key, m] of edits) {
    const [cx, cz] = key.split(',').map(Number);
    const flat = [];
    for (const [idx, id] of m) flat.push(idx, id);
    out.push([cx, cz, flat]);
  }
  return out;
}

function restoreDeepEdits(list) {
  const edits = new Map();
  for (const e of list || []) {
    if (!Array.isArray(e) || !Array.isArray(e[2])) continue;
    const m = new Map();
    for (let n = 0; n + 1 < e[2].length; n += 2) if (BLOCKS[e[2][n + 1]]) m.set(e[2][n], e[2][n + 1]);
    edits.set(e[0] + ',' + e[1], m);
  }
  return edits;
}
