'use strict';
/* =========================================================================
 * landmarks.js — Procedural points of interest.  The world is divided into
 * large cells; each cell deterministically may contain one landmark whose
 * type depends on the local biome.  Landmarks flatten the terrain beneath
 * them, carry colliders, chests, lore tablets, NPCs, bosses, artifacts and
 * entrances to underground interiors.
 * ========================================================================= */

const COLD_BIOMES = ['taiga', 'tundra', 'snowy_peaks', 'crystal_highlands'];

const LANDMARK_TYPES = {
  village:        { name: 'Village', icon: '🏘️', flatten: 46, discover: 60, weight: 3, biomes: ['plains', 'flower_fields', 'forest', 'cherry_grove', 'taiga', 'desert', 'jungle', 'tundra'] },
  castle:         { name: 'Castle', icon: '🏰', flatten: 46, discover: 65, weight: 1.6, biomes: ['plains', 'forest', 'mountains', 'taiga', 'flower_fields', 'cherry_grove', 'tundra'] },
  temple:         { name: 'Ancient Temple', icon: '🛕', flatten: 30, discover: 50, weight: 1.8, biomes: ['desert', 'jungle', 'wetland', 'plains', 'fae_glade'] },
  cave:           { name: 'Hidden Cave', icon: '🕳️', flatten: 12, discover: 22, weight: 1.8, interior: 'cave', biomes: ['forest', 'plains', 'mountains', 'taiga', 'jungle', 'tundra', 'mushroom_forest', 'cherry_grove', 'flower_fields', 'wetland'] },
  waterfall:      { name: 'Waterfall', icon: '💧', flatten: 30, discover: 55, weight: 1.5, biomes: ['forest', 'jungle', 'mountains', 'fae_glade', 'taiga', 'plains', 'cherry_grove', 'flower_fields', 'wetland'] },
  dungeon:        { name: 'Underground Dungeon', icon: '⚔️', flatten: 16, discover: 28, weight: 1.5, interior: 'dungeon', biomes: ['plains', 'forest', 'mountains', 'tundra', 'desert', 'wetland', 'taiga', 'volcanic', 'mushroom_forest'] },
  floating_island:{ name: 'Floating Island', icon: '☁️', flatten: 0, discover: 95, weight: 0, special: true },
  mine:           { name: 'Abandoned Mine', icon: '⛏️', flatten: 16, discover: 28, weight: 1.5, interior: 'mine', biomes: ['mountains', 'taiga', 'tundra', 'plains', 'desert', 'forest', 'snowy_peaks'] },
  giant_tree:     { name: 'Giant Tree', icon: '🌳', flatten: 30, discover: 80, weight: 1.3, biomes: ['forest', 'jungle', 'fae_glade', 'mushroom_forest', 'cherry_grove', 'plains'] },
  shrine:         { name: 'Ancient Shrine', icon: '⛩️', flatten: 14, discover: 30, weight: 2, biomes: ['plains', 'forest', 'taiga', 'tundra', 'snowy_peaks', 'cherry_grove', 'flower_fields', 'mountains', 'fae_glade', 'crystal_highlands', 'desert'] },
  ruins:          { name: 'Forgotten City', icon: '🏛️', flatten: 50, discover: 70, weight: 1.2, biomes: ['desert', 'plains', 'jungle', 'tundra', 'crystal_highlands', 'wetland', 'flower_fields'] },
  treasure:       { name: 'Treasure Site', icon: '💰', flatten: 8, discover: 14, weight: 1.4, biomes: 'land' },
  stone_circle:   { name: 'Stone Circle', icon: '🗿', flatten: 20, discover: 35, weight: 1.2, biomes: ['plains', 'tundra', 'flower_fields', 'fae_glade', 'mountains', 'taiga', 'crystal_highlands'] },
  crystal_cave:   { name: 'Crystal Cave', icon: '💎', flatten: 14, discover: 28, weight: 1.7, interior: 'crystal', biomes: ['crystal_highlands', 'mountains', 'snowy_peaks', 'tundra', 'fae_glade', 'taiga'] },
  lighthouse:     { name: 'Lighthouse', icon: '🗼', flatten: 12, discover: 70, weight: 3, biomes: ['beach'] },
  shipwreck:      { name: 'Shipwreck', icon: '⚓', flatten: 0, discover: 35, weight: 3, biomes: ['beach'] },
  volcano:        { name: 'Volcanic Crater', icon: '🌋', flatten: 0, discover: 130, weight: 0, special: true },
};
const LANDMARK_TYPE_IDS = Object.keys(LANDMARK_TYPES);
const LANDMARK_TYPE_ENTRIES = Object.entries(LANDMARK_TYPES);

/* ---------------------------------------------------------------- loot */
function rollLoot(tier, rng) {
  const out = [];
  const add = (id, a, b) => { const n = rng.int(a, b); if (n > 0) out.push([id, n]); };
  if (tier <= 1) {
    add('gold_coin', 3, 9);
    const pool = ['wood', 'stone', 'fiber', 'berries', 'apple', 'bandage', 'herb', 'seeds', 'iron_ore', 'bread'];
    for (let i = 0; i < 2; i++) add(rng.pick(pool), 2, 5);
    if (rng.chance(0.25)) add('relic_fragment', 1, 1);
  } else if (tier === 2) {
    add('gold_coin', 10, 22);
    add('iron_ingot', 1, 3);
    if (rng.chance(0.45)) add(rng.pick(['ruby', 'sapphire', 'emerald', 'amethyst']), 1, 2);
    if (rng.chance(0.6)) add('healing_potion', 1, 1);
    if (rng.chance(0.5)) add('relic_fragment', 1, 2);
    if (rng.chance(0.35)) add('pearl', 1, 2);
    add(rng.pick(['charcoal', 'hide', 'crystal_shard', 'gold_ore', 'stamina_potion']), 1, 3);
  } else {
    add('gold_coin', 22, 48);
    add(rng.pick(['ruby', 'sapphire', 'emerald', 'amethyst']), 1, 3);
    add('crystal_shard', 2, 4);
    add('relic_fragment', 1, 2);
    if (rng.chance(0.45)) add('jeweled_goblet', 1, 1);
    if (rng.chance(0.35)) add('ancient_relic', 1, 1);
    if (rng.chance(0.5)) add('healing_potion', 1, 2);
    if (rng.chance(0.3)) add('aether_shard', 1, 2);
    if (rng.chance(0.3)) add('gold_ingot', 1, 2);
  }
  return out;
}

/* ---------------------------------------------------- shared FX textures */
const FX = {
  ready: false,
  init() {
    if (this.ready) return;
    this.ready = true;
    // Lava
    let c = document.createElement('canvas'); c.width = c.height = 128;
    let ctx = c.getContext('2d');
    ctx.fillStyle = '#7a1606'; ctx.fillRect(0, 0, 128, 128);
    const rng = new RNG(77);
    for (let i = 0; i < 70; i++) {
      const x = rng.range(0, 128), y = rng.range(0, 128), r = rng.range(6, 22);
      for (const ox of [-128, 0, 128]) for (const oy of [-128, 0, 128]) {
        const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        g.addColorStop(0, rng.chance(0.5) ? 'rgba(255,220,90,0.95)' : 'rgba(255,140,30,0.9)');
        g.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = g; ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
    this.lavaTex = new THREE.CanvasTexture(c);
    this.lavaTex.wrapS = this.lavaTex.wrapT = THREE.RepeatWrapping;
    this.lavaMat = new THREE.MeshBasicMaterial({ map: this.lavaTex });
    // Waterfall
    c = document.createElement('canvas'); c.width = 64; c.height = 256;
    ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(170,220,255,0.55)'; ctx.fillRect(0, 0, 64, 256);
    for (let i = 0; i < 90; i++) {
      const x = rng.range(0, 64), w = rng.range(1, 4), y = rng.range(0, 256), h = rng.range(20, 90);
      ctx.fillStyle = `rgba(255,255,255,${rng.range(0.3, 0.9).toFixed(2)})`;
      ctx.fillRect(x, y, w, h); ctx.fillRect(x, y - 256, w, h);
    }
    this.fallTex = new THREE.CanvasTexture(c);
    this.fallTex.wrapS = this.fallTex.wrapT = THREE.RepeatWrapping;
    this.fallMat = new THREE.MeshBasicMaterial({ map: this.fallTex, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
    // Light beam
    c = document.createElement('canvas'); c.width = 16; c.height = 128;
    ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.2, 'rgba(255,255,255,0.6)');
    g.addColorStop(0.8, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 16, 128);
    this.beamTex = new THREE.CanvasTexture(c);
    this.beamMat = new THREE.MeshBasicMaterial({ map: this.beamTex, color: 0x9fe8ff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.lightBeamMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.pondMat = new THREE.MeshLambertMaterial({ color: 0x3a9ccc, transparent: true, opacity: 0.78 });
    this.mistTex = U.makeDotTexture(64, true);
    // Chest geometry
    this.chestBase = U.mergeParts([
      P(G.box(1.1, 0.6, 0.7), 0x8a5a2b, { y: 0.3 }),
      P(G.box(1.14, 0.1, 0.74), 0xd9a93a, { y: 0.15 }),
      P(G.box(1.14, 0.1, 0.74), 0xd9a93a, { y: 0.5 }),
      P(G.box(0.16, 0.2, 0.06), 0xe8c050, { y: 0.52, z: 0.36 }),
    ]);
    this.chestLid = U.mergeParts([
      P(G.box(1.1, 0.28, 0.7), 0x96652f, { y: 0.14, z: 0.35 }),
      P(G.box(1.14, 0.08, 0.74), 0xd9a93a, { y: 0.14, z: 0.35 }),
    ]);
    this.artifactGeo = U.mergeParts([P(G.oct(0.35), 0xffd75a, { sy: 1.4 }), P(G.torus(0.5, 0.05, 4, 16), 0xfff0a0, { rx: Math.PI / 2 })]);
  },
  update(dt) {
    if (!this.ready) return;
    this.lavaTex.offset.x += dt * 0.02; this.lavaTex.offset.y += dt * 0.013;
    this.fallTex.offset.y += dt * 1.4;
    this.beamTex.offset.y -= dt * 0.3;
  },
};

/* ---------------------------------------------------------- style sets */
function landmarkStyle(desc) {
  const b = desc.biome;
  if (b === 'desert') return { wall: 0xdcc08e, roof: 0xc98f4f, wood: 0x8a6340, stone: 0xd8b67a, trim: 0xb07a43, flat: true, banner: 0x2f6fb5 };
  if (COLD_BIOMES.includes(b)) return { wall: 0x8a6a4a, roof: 0xeef3f7, wood: 0x5e4630, stone: 0x9aa0a6, trim: 0x4a3a2a, banner: 0x3f6fd0 };
  if (b === 'jungle' || b === 'wetland') return { wall: 0xb59a6a, roof: 0x7d8a3c, wood: 0x6a5236, stone: 0x8f9a7f, trim: 0x5a4630, banner: 0xd0802f, moss: true };
  if (b === 'cherry_grove') return { wall: 0xf3e9da, roof: 0xc8506a, wood: 0x5b3a2a, stone: 0xb0a898, trim: 0x4f3426, banner: 0xd94c7c };
  if (b === 'fae_glade' || b === 'mushroom_forest' || b === 'crystal_highlands') return { wall: 0xe4dcf2, roof: 0x6a58c8, wood: 0x6b5a8a, stone: 0xa9a6c4, trim: 0x544680, banner: 0x5fd6c8 };
  return { wall: 0xf0e4c8, roof: 0xb5523a, wood: 0x7a5536, stone: 0xa8a294, trim: 0x6b4a2e, banner: 0xc0392b };
}

/* ---------------------------------------------------------- parts */
function buildHouse(b, w, d, h, st, opts) {
  opts = opts || {};
  const t = 0.3, y0 = 0.3;
  b.box(w + 0.4, 2.4, d + 0.4, st.stone, { y: -0.9, climb: false });
  b.box(w, h, t, st.wall, { y: y0 + h / 2, z: -d / 2 + t / 2 });
  b.box(t, h, d, st.wall, { x: -w / 2 + t / 2, y: y0 + h / 2 });
  b.box(t, h, d, st.wall, { x: w / 2 - t / 2, y: y0 + h / 2 });
  const dw = 1.6, side = (w - dw) / 2;
  b.box(side, h, t, st.wall, { x: -w / 2 + side / 2, y: y0 + h / 2, z: d / 2 - t / 2 });
  b.box(side, h, t, st.wall, { x: w / 2 - side / 2, y: y0 + h / 2, z: d / 2 - t / 2 });
  b.box(dw, h - 2.3, t, st.wall, { y: y0 + 2.3 + (h - 2.3) / 2, z: d / 2 - t / 2, solid: false });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.36, h, 0.36, st.trim, { x: sx * w / 2, z: sz * d / 2, y: y0 + h / 2, solid: false });
  b.box(w + 0.1, 0.25, 0.36, st.trim, { y: y0 + h - 0.1, z: d / 2, solid: false });
  b.add(G.box(0.8, 0.8, 0.06), 0xffd27a, { x: -w / 4 - 0.3, y: y0 + 1.7, z: d / 2 + 0.02, glow: true });
  b.add(G.box(0.8, 0.8, 0.06), 0xffd27a, { x: w / 4 + 0.3, y: y0 + 1.7, z: d / 2 + 0.02, glow: true });
  b.add(G.box(0.06, 0.8, 0.8), 0xffd27a, { x: w / 2 + 0.02, y: y0 + 1.7, glow: true });
  b.add(G.box(0.06, 0.8, 0.8), 0xffd27a, { x: -w / 2 - 0.02, y: y0 + 1.7, glow: true });
  if (st.flat) {
    b.box(w + 0.6, 0.4, d + 0.6, st.trim, { y: y0 + h + 0.2 });
    b.box(w + 0.6, 0.5, 0.3, st.wall, { y: y0 + h + 0.65, z: d / 2 + 0.15, solid: false });
    b.box(w + 0.6, 0.5, 0.3, st.wall, { y: y0 + h + 0.65, z: -d / 2 - 0.15, solid: false });
  } else {
    const rh = Math.min(w, d) * 0.6;
    b.add(G.cone(1, rh, 4), st.roof, { y: y0 + h + rh / 2, ry: Math.PI / 4, sx: (w + 1.2) / 1.414, sz: (d + 1.2) / 1.414, vary: 0.06 });
    b.col(0, y0 + h + 0.2, 0, w / 2, 0.2, d / 2);
  }
  b.box(0.7, 2.2, 0.7, st.stone, { x: w / 4, y: y0 + h + 1.0, z: -d / 4, solid: false });
  b.box(1.1, 0.6, 2.0, st.wood, { x: -w / 2 + 0.85, y: y0 + 0.3, z: -d / 2 + 1.3 });
  b.add(G.box(1.0, 0.1, 1.4), 0xc65050, { x: -w / 2 + 0.85, y: y0 + 0.65, z: -d / 2 + 1.5 });
  b.box(1.0, 0.8, 1.0, st.wood, { x: w / 2 - 1.0, y: y0 + 0.4, z: -d / 2 + 1.0 });
  if (opts.chest) b.point('chest', 0, y0, -d / 2 + 0.9, { tier: opts.chest });
}

function addLoreTablet(b, x, z, ry, st, data) {
  b.box(1.4, 1.9, 0.35, st ? st.stone : 0x8f8a80, { x, z, y: 0.95, ry, climb: false });
  const s = b.sub(x, z, ry);
  for (let i = 0; i < 4; i++) s.add(G.box(0.9 - (i % 2) * 0.3, 0.07, 0.05), 0x7ff3ff, { y: 1.5 - i * 0.28, z: 0.19, glow: true });
  s.point('lore', 0, 0, 0.9, data || {});
}

function addTorch(b, x, y, z) {
  b.box(0.14, 1.6, 0.14, 0x5e4630, { x, y: y + 0.8, z, solid: false });
  b.add(G.ico(0.18, 0), 0xffa83a, { x, y: y + 1.75, z, glow: true });
}

function rockMound(b, rng, r, h, color, colorMoss) {
  for (let i = 0; i < 9; i++) {
    const a = rng.next() * Math.PI * 2, d = rng.range(0, r * 0.6);
    b.add(G.dodec(rng.range(r * 0.45, r * 0.7)), color, { x: Math.cos(a) * d, z: Math.sin(a) * d - r * 0.3, y: rng.range(h * 0.2, h * 0.6), jitter: 0.5, shade: true, vary: 0.1, sy: rng.range(0.6, 0.9) });
  }
  if (colorMoss) b.add(G.ico(r * 0.6, 0), colorMoss, { y: h * 0.95, z: -r * 0.3, sy: 0.3, jitter: 0.3 });
  b.col(0, h * 0.45, -r * 0.3, r * 0.75, h * 0.5, r * 0.65);
}

function caveOpening(b, w, h, z, color) {
  b.add(G.box(w, h, 0.2), 0x050403, { y: h / 2, z, vary: 0 });
  b.add(G.box(w + 1.2, 0.8, 1.4), color, { y: h + 0.3, z: z + 0.3, jitter: 0.2, shade: true });
  b.add(G.box(0.8, h + 0.4, 1.4), color, { x: -w / 2 - 0.3, y: h / 2, z: z + 0.3, jitter: 0.2 });
  b.add(G.box(0.8, h + 0.4, 1.4), color, { x: w / 2 + 0.3, y: h / 2, z: z + 0.3, jitter: 0.2 });
}

/* ---------------------------------------------------------- builders */
const LANDMARK_BUILDERS = {
  village(b, rng, d, ctx) {
    const st = ctx.style;
    // Well
    b.add(G.cyl(1.3, 1.4, 1.1, 10), st.stone, { y: 0.55 });
    b.add(G.cyl(1.0, 1.0, 0.1, 10), 0x1d4f6e, { y: 1.0 });
    b.col(0, 0.55, 0, 1.3, 0.55, 1.3);
    for (const sx of [-1, 1]) b.box(0.18, 2.4, 0.18, st.wood, { x: sx * 1.1, y: 1.2, solid: false });
    b.add(G.cone(1, 1.0, 4), st.roof, { y: 2.8, ry: Math.PI / 4, sx: 2.0, sz: 1.8 });
    // Houses
    const n = rng.int(4, 7);
    let chestHouse = rng.int(0, n - 1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng.range(-0.2, 0.2), R = rng.range(17, 30);
      const x = Math.cos(a) * R, z = Math.sin(a) * R;
      const ry = Math.atan2(-Math.cos(a), -Math.sin(a));
      buildHouse(b.sub(x, z, ry), rng.range(5, 7.5), rng.range(5, 7), rng.range(2.8, 3.4), st, { chest: i === chestHouse ? 1 : 0 });
      b.add(G.box(1.6, 0.06, R - 5), 0x9b7b55, { x: Math.cos(a) * (R / 2 + 1), z: Math.sin(a) * (R / 2 + 1), y: 0.03, ry: Math.atan2(Math.cos(a), Math.sin(a)), vary: 0.12 });
      const lx = Math.cos(a + 0.18) * (R - 4), lz = Math.sin(a + 0.18) * (R - 4);
      b.box(0.16, 2.4, 0.16, st.wood, { x: lx, z: lz, y: 1.2, solid: false });
      b.add(G.box(0.4, 0.45, 0.4), 0xffd27a, { x: lx, z: lz, y: 2.55, glow: true });
    }
    // Market stall
    const ms = b.sub(7, -6, rng.range(0, 6.28));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) ms.box(0.15, 2.5, 0.15, st.wood, { x: sx * 1.5, z: sz * 1, y: 1.25, solid: false });
    for (let k = 0; k < 4; k++) ms.add(G.box(0.8, 0.08, 2.4), k % 2 ? 0xf5f0e0 : st.banner, { x: -1.2 + k * 0.8, y: 2.55 });
    ms.box(3, 0.9, 1.2, st.wood, { y: 0.45 });
    ms.add(G.sphere(0.2, 6, 4), 0xe74c3c, { x: -0.6, y: 1.05 }).add(G.sphere(0.2, 6, 4), 0xf1c40f, { x: 0, y: 1.05 }).add(G.sphere(0.2, 6, 4), 0x27ae60, { x: 0.6, y: 1.05 });
    // Farm patch
    const fp = b.sub(-10, 8, rng.range(0, 6.28));
    fp.add(G.box(7, 0.1, 5), 0x6b4a2e, { y: 0.05 });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) fp.add(G.cone(0.18, 0.7, 4), r % 2 ? 0xd9b440 : 0x6fbf3a, { x: -2.8 + c * 1.1, z: -1.8 + r * 1.2, y: 0.4 });
    for (let k = 0; k < 6; k++) fp.box(0.1, 0.9, 0.1, st.wood, { x: -3.6 + k * 1.44, z: 2.7, y: 0.45, solid: false });
    fp.box(7.2, 0.1, 0.1, st.wood, { z: 2.7, y: 0.75, solid: false });
    // Villagers
    const nv = rng.int(3, 5);
    for (let i = 0; i < nv; i++) b.point('npc', rng.range(-12, 12), 0, rng.range(-12, 12), { kind: 'villager' });
    b.point('npc', 7, 0, -4.4, { kind: 'merchant' });
    b.point('npc', -3, 0, 3, { kind: 'elder' });
  },

  castle(b, rng, d, ctx) {
    const st = ctx.style;
    const L = 28, H = 9, T = 2, stone = st.stone, dark = 0x7c776d;
    b.add(G.box(L * 2 + 4, 0.3, L * 2 + 4), 0x8a8478, { y: 0.15 });
    b.box(L * 2, H, T, stone, { z: -L, y: H / 2 });
    b.box(T, H, L * 2, stone, { x: -L, y: H / 2 });
    b.box(T, H, L * 2, stone, { x: L, y: H / 2 });
    const gw = 6, seg = (L * 2 - gw) / 2;
    b.box(seg, H, T, stone, { x: -L + seg / 2, z: L, y: H / 2 });
    b.box(seg, H, T, stone, { x: L - seg / 2, z: L, y: H / 2 });
    b.box(gw, 3, T, stone, { z: L, y: H - 1.5 });
    for (let k = -L; k <= L; k += 2.5) {
      b.add(G.box(1, 1, T), dark, { x: k, z: -L, y: H + 0.5 });
      b.add(G.box(T, 1, 1), dark, { x: -L, z: k, y: H + 0.5 });
      b.add(G.box(T, 1, 1), dark, { x: L, z: k, y: H + 0.5 });
      if (Math.abs(k) > gw / 2) b.add(G.box(1, 1, T), dark, { x: k, z: L, y: H + 0.5 });
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.add(G.cyl(4, 4.3, 15, 12), stone, { x: sx * L, z: sz * L, y: 7.5, vary: 0.05 });
      b.add(G.cone(4.8, 6, 12), 0x3f5aa8, { x: sx * L, z: sz * L, y: 18 });
      b.col(sx * L, 7.5, sz * L, 3.6, 7.5, 3.6);
      b.add(G.box(0.12, 2, 1.2), st.banner, { x: sx * L + sx * 4.35, z: sz * L, y: 10 });
    }
    // Stairs to the walls
    for (let i = 0; i < 18; i++) b.box(2.4, (i + 1) * 0.5, 0.5, stone, { x: L - 2.6, z: L - 3 - i * 0.5, y: (i + 1) * 0.25 });
    // Keep
    const kp = b.sub(0, -10, 0);
    const kw = 16, kd = 14, kh = 12;
    kp.box(kw, kh, 1, stone, { z: -kd / 2, y: kh / 2 });
    kp.box(1, kh, kd, stone, { x: -kw / 2, y: kh / 2 });
    kp.box(1, kh, kd, stone, { x: kw / 2, y: kh / 2 });
    kp.box((kw - 3) / 2, kh, 1, stone, { x: -kw / 4 - 0.75, z: kd / 2, y: kh / 2 });
    kp.box((kw - 3) / 2, kh, 1, stone, { x: kw / 4 + 0.75, z: kd / 2, y: kh / 2 });
    kp.box(3, kh - 3.5, 1, stone, { z: kd / 2, y: 3.5 + (kh - 3.5) / 2, solid: false });
    kp.box(kw + 1, 0.6, kd + 1, dark, { y: kh + 0.3 });
    kp.add(G.cyl(2.5, 2.8, 8, 10), stone, { x: -4, z: -3, y: kh + 4 });
    kp.add(G.cone(3.2, 5, 10), 0x3f5aa8, { x: -4, z: -3, y: kh + 10.5 });
    kp.add(G.box(5, 0.1, 9), 0xa8302c, { y: 0.32, z: 1 });
    kp.box(2.2, 2.2, 1.4, 0xb89a3a, { z: -kd / 2 + 1.5, y: 1.1 });
    kp.add(G.box(1.6, 2.2, 0.3), 0xa8302c, { z: -kd / 2 + 0.9, y: 2.6 });
    addTorch(kp, -kw / 2 + 1, 0, 0); addTorch(kp, kw / 2 - 1, 0, 0);
    kp.point('chest', 3.5, 0.3, -kd / 2 + 1.2, { tier: 2 });
    addLoreTablet(kp, -4, 2, 0.5, st);
    addTorch(b, -4, 0, L + 1.5); addTorch(b, 4, 0, L + 1.5);
    b.add(G.box(1.2, 4, 0.12), st.banner, { x: -4.5, y: 5, z: L + 1.05 });
    b.add(G.box(1.2, 4, 0.12), st.banner, { x: 4.5, y: 5, z: L + 1.05 });
  },

  temple(b, rng, d, ctx) {
    const desert = d.biome === 'desert';
    const col = desert ? 0xd8b67a : d.biome === 'jungle' || d.biome === 'wetland' ? 0x8f9a7a : 0xa8a294;
    const col2 = desert ? 0xc9a368 : 0x7f8a6a;
    const sizes = [28, 23, 18, 13];
    sizes.forEach((s, i) => b.box(s, 2.5, s, i % 2 ? col2 : col, { y: i * 2.5 + 1.25 }));
    const topY = sizes.length * 2.5;
    const steps = Math.round(topY / 0.5);
    for (let i = 0; i < steps; i++) b.box(5, (i + 1) * 0.5, 0.45, col2, { z: 14.6 - i * 0.45, y: (i + 1) * 0.25, climb: false });
    // Top sanctum
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.9, 4.5, 0.9, col, { x: sx * 4.5, z: sz * 4.5, y: topY + 2.25 });
    b.box(11, 0.8, 11, col2, { y: topY + 4.9 });
    b.add(G.cone(6.5, 3, 4), col, { y: topY + 6.8, ry: Math.PI / 4 });
    b.box(1.6, 1.2, 1.6, 0x6b5a3a, { y: topY + 0.6 });
    b.point('pedestal', 0, topY + 1.2, 0, { artifact: 'sunstone_crown' });
    for (let k = 0; k < 4; k++) addTorch(b, (k < 2 ? -1 : 1) * 3.2, topY, (k % 2 ? -1 : 1) * 3.2);
    if (ctx.style.moss) {
      for (let k = 0; k < 14; k++) {
        const a = rng.next() * Math.PI * 2, r = rng.range(6, 13);
        b.add(G.ico(rng.range(0.8, 1.6), 0), 0x4f8a35, { x: Math.cos(a) * r, z: Math.sin(a) * r, y: rng.range(0.5, 8), sy: 0.5, jitter: 0.2 });
      }
    }
    addLoreTablet(b, 6, 17, 0, { stone: col });
    b.point('chest', -9, 2.5, 9, { tier: 2 });
  },

  cave(b, rng, d, ctx) {
    const rc = d.biome === 'mushroom_forest' ? 0x5f5870 : 0x7d7a72;
    rockMound(b, rng, 9, 8, rc, ctx.style.moss || d.biome === 'forest' ? 0x4f8a35 : null);
    caveOpening(b, 2.8, 3.2, 2.6, rc);
    b.point('entrance', 0, 0, 4.2, { kind: 'cave' });
  },

  dungeon(b, rng, d, ctx) {
    const st = ctx.style, c = 0x6f6a66;
    b.box(10, 0.6, 10, 0x5f5a56, { y: 0.3 });
    for (const sx of [-1, 1]) b.box(1.2, 5, 1.2, c, { x: sx * 2.2, y: 2.5 + 0.6 });
    b.box(6, 1.2, 1.6, c, { y: 6.2 });
    b.add(G.box(3.2, 4.2, 0.2), 0x050403, { y: 2.7, z: -0.3 });
    for (let i = 0; i < 6; i++) b.add(G.box(3.2, 0.3, 0.6), 0x4a4643, { y: 0.45 - i * 0.3, z: -0.8 - i * 0.6 });
    b.add(G.ico(0.4, 0), 0xe8e0d0, { y: 7.1 });
    addTorch(b, -3.6, 0.6, 2); addTorch(b, 3.6, 0.6, 2);
    for (let k = 0; k < 6; k++) b.add(G.box(rng.range(0.6, 1.2), rng.range(0.4, 1.4), rng.range(0.6, 1.2)), c, { x: rng.range(-6, 6), z: rng.range(-6, 6), y: 0.4, ry: rng.next() * 3, jitter: 0.1 });
    b.point('entrance', 0, 0.6, 1.6, { kind: 'dungeon' });
  },

  mine(b, rng, d, ctx) {
    const rc = 0x7f7a70, wood = 0x6b4a2e;
    rockMound(b, rng, 10, 9, rc, null);
    caveOpening(b, 3.4, 3.6, 2.4, rc);
    for (const sx of [-1, 1]) b.box(0.4, 4.2, 0.4, wood, { x: sx * 2.0, y: 2.1, z: 3.2 });
    b.box(4.8, 0.5, 0.5, wood, { y: 4.2, z: 3.2, solid: false });
    for (const sx of [-0.6, 0.6]) b.add(G.box(0.12, 0.1, 10), 0x6d6d72, { x: sx, y: 0.06, z: 7.5 });
    for (let k = 0; k < 10; k++) b.add(G.box(1.6, 0.08, 0.3), wood, { y: 0.03, z: 3 + k });
    const cart = b.sub(0, 9, 0);
    cart.box(1.4, 0.9, 2.0, 0x5a4a3a, { y: 0.75 });
    cart.add(G.ico(0.5, 0), 0x3a3a3a, { y: 1.3, sy: 0.5 });
    for (const sx of [-0.75, 0.75]) for (const sz of [-0.6, 0.6]) cart.add(G.cyl(0.25, 0.25, 0.12, 8), 0x333333, { x: sx, z: sz, y: 0.25, rz: Math.PI / 2 });
    b.box(0.15, 1.6, 0.15, wood, { x: 3.8, z: 6, y: 0.8, solid: false });
    b.add(G.box(1.4, 0.7, 0.1), 0x8a6a45, { x: 3.8, z: 6.05, y: 1.5 });
    b.add(G.ico(0.2, 0), 0xffb84a, { x: 2.2, y: 3.6, z: 3.6, glow: true });
    b.point('entrance', 0, 0, 4.0, { kind: 'mine' });
  },

  crystal_cave(b, rng, d, ctx) {
    const rc = 0x6b6f86;
    rockMound(b, rng, 9, 8, rc, null);
    caveOpening(b, 3, 3.4, 2.6, rc);
    const cols = [0x6fe6ff, 0xb08cff, 0x8ab8ff, 0xff8fe6];
    for (let i = 0; i < 16; i++) {
      const a = rng.range(-0.3, Math.PI + 0.3), r = rng.range(4, 9);
      b.add(G.oct(rng.range(0.4, 0.9)), cols[i % 4], { x: Math.cos(a) * r, z: Math.sin(a) * r * 0.6 + 2, y: rng.range(0.4, 3), sy: rng.range(2, 3.5), rz: rng.range(-0.5, 0.5), rx: rng.range(-0.4, 0.4), glow: true });
    }
    b.point('entrance', 0, 0, 4.2, { kind: 'crystal' });
  },

  waterfall(b, rng, d, ctx) {
    const H = rng.range(22, 32), rc = 0x7d7a72;
    for (let i = 0; i < 7; i++) {
      const x = -12 + i * 4;
      b.add(G.box(5.5, H + rng.range(-2, 3), 9), rc, { x, y: H / 2, z: -10, jitter: 0.6, shade: true, vary: 0.12 });
    }
    b.col(0, H / 2, -10, 15, H / 2, 4.5);
    b.add(G.box(30, 1.2, 10), 0x5b8a3a, { y: H + 0.4, z: -10, jitter: 0.4 });
    b.add(G.box(4.4, 0.25, 10), 0x3a8cc0, { y: H + 1.05, z: -10, vary: 0 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI + Math.PI * 0.05;
      b.add(G.dodec(rng.range(0.8, 1.5)), rc, { x: Math.cos(a) * 8.5, z: -3.5 + Math.sin(a) * 8.5, y: 0.3, jitter: 0.3, sy: 0.6 });
    }
    b.point('chest', 6, H + 1.0, -10, { tier: 2 });
    b.point('pond', 0, 0.12, 3.5, { r: 8 });
    b.point('fall', 0, H + 1, -5.4, { h: H + 1 });
  },

  floating_island(b, rng, d, ctx) {
    b.add(G.cyl(16, 15, 1.6, 18), 0x6fbf4a, { y: -0.8, jitter: 0.25, top: 0x86d35a });
    b.add(G.cone(15, 22, 14), 0x7a5a3a, { y: -12.6, rx: Math.PI, jitter: 1.0, shade: true, vary: 0.12 });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.3, r = rng.range(17, 22);
      b.add(G.dodec(rng.range(1.2, 2.6)), 0x8a6a45, { x: Math.cos(a) * r, z: Math.sin(a) * r, y: rng.range(-14, -4), jitter: 0.4 });
    }
    b.col(0, -1, 0, 11, 1, 11, 0);
    b.col(0, -1, 0, 11, 1, 11, Math.PI / 4);
    // Shrine on top
    b.box(6, 0.4, 6, 0xd8d0c0, { y: 0.2 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.5, 3.4, 0.5, 0xe8e0d0, { x: sx * 2.4, z: sz * 2.4, y: 2.1 });
    b.box(6, 0.4, 6, 0xd8d0c0, { y: 4, solid: false });
    b.box(1.2, 1.0, 1.2, 0xb0a898, { y: 0.9 });
    b.point('pedestal', 0, 1.4, 0, { artifact: 'starfall_compass' });
    b.point('chest', -7, 0, 5, { tier: 3 });
    b.point('trees', 0, 0, 0, { count: 5, r: 12 });
    b.point('descend', 14.5, 0, 0, {});
    b.point('updraft', 19.5, 0, 0, {});
  },

  giant_tree(b, rng, d, ctx) {
    const TH = 46;
    b.add(G.cyl(3.4, 5.2, TH, 14), 0x5e4630, { y: TH / 2, vary: 0.08, jitter: 0.25 });
    b.col(0, TH / 2, 0, 3.6, TH / 2, 3.6, 0);
    b.col(0, TH / 2, 0, 3.6, TH / 2, 3.6, Math.PI / 4);
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9;
      b.add(G.cone(1.6, 9, 6), 0x5e4630, { x: Math.cos(a) * 5.5, z: Math.sin(a) * 5.5, y: 1.2, rz: Math.cos(a) * 1.25, rx: -Math.sin(a) * 1.25, jitter: 0.2 });
    }
    for (let k = 0; k < 5; k++) {
      const a = k * 1.26 + 0.3;
      b.add(G.cyl(0.8, 1.4, 14, 8), 0x5e4630, { x: Math.cos(a) * 6, z: Math.sin(a) * 6, y: TH - 6, rz: Math.cos(a) * 1.0, rx: -Math.sin(a) * 1.0 });
    }
    const leaf = d.biome === 'fae_glade' ? [0x56e0c8, 0x7fd8ff] : d.biome === 'cherry_grove' ? [0xf7b2cf, 0xfac4dc] : d.biome === 'mushroom_forest' ? [0x6a5cff, 0x9b6cff] : [0x3f8a30, 0x4f9a36];
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9, r = k === 0 ? 0 : rng.range(8, 13);
      b.add(G.ico(rng.range(8, 12), 1), leaf[k % 2], { x: Math.cos(a) * r, z: Math.sin(a) * r, y: TH + rng.range(-2, 6), sy: 0.6, jitter: 1.0, shade: true });
    }
    for (let k = 0; k < 10; k++) {
      const a = k * 0.63, r = rng.range(8, 14);
      b.add(G.ico(0.5, 0), 0xffd75a, { x: Math.cos(a) * r, z: Math.sin(a) * r, y: TH - 4 + rng.range(-1, 2), glow: true });
    }
    b.box(10, 1, 10, 0x6b4a2e, { y: TH + 0.5 });
    b.point('chest', 2, TH + 1, 2, { tier: 3 });
    b.point('boss', 0, 0, 14, { species: 'treant' });
    addLoreTablet(b, -9, 9, -0.7, null);
  },

  shrine(b, rng, d, ctx) {
    const cold = d.cold;
    const stone = cold ? 0xb8c8d8 : 0xb0a898, gate = cold ? 0x7fb8e8 : 0xc8402c;
    b.box(9, 0.6, 9, stone, { y: 0.3 });
    b.box(6, 0.6, 6, stone, { y: 0.9 });
    for (let i = 0; i < 3; i++) b.box(3, 0.3 * (i + 1), 0.6, stone, { z: 4.8 + (2 - i) * 0.6, y: 0.15 * (i + 1), climb: false });
    for (const sx of [-1, 1]) b.box(0.5, 5, 0.5, gate, { x: sx * 2.6, z: 3.6, y: 3.1 });
    b.box(7.2, 0.5, 0.7, gate, { z: 3.6, y: 5.6, solid: false });
    b.box(6.0, 0.35, 0.5, gate, { z: 3.6, y: 4.8, solid: false });
    b.box(1.2, 3.6, 1.2, stone, { y: 3.0 });
    b.add(G.ico(0.6, 1), cold ? 0x9fe8ff : 0xffd75a, { y: 5.4, glow: true });
    for (const sx of [-1, 1]) {
      b.box(0.6, 1.4, 0.6, stone, { x: sx * 3.6, z: -3.6, y: 1.9, solid: false });
      b.add(G.box(0.4, 0.4, 0.4), 0xffd27a, { x: sx * 3.6, z: -3.6, y: 2.8, glow: true });
    }
    addLoreTablet(b, 0, -3, 0, { stone });
    if (cold) b.point('boss', 0, 1.2, 9, { species: 'frost_wraith' });
    else b.point('chest', 2.5, 1.2, -1.5, { tier: 1 });
  },

  ruins(b, rng, d, ctx) {
    const desert = d.biome === 'desert';
    const c1 = desert ? 0xd8c09a : 0xd8d0c0, c2 = desert ? 0xc4a878 : 0xb8b0a0;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      if (rng.chance(0.2)) continue;
      b.add(G.box(5.6, 0.4, 5.6), rng.chance(0.5) ? c1 : c2, { x: i * 6, z: j * 6, y: 0.1 + rng.range(-0.1, 0.1), ry: rng.range(-0.05, 0.05), vary: 0.08 });
    }
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2, r = k % 2 ? 22 : 30;
      const h = rng.chance(0.3) ? rng.range(1, 3) : rng.range(5, 9);
      b.add(G.cyl(0.8, 0.9, h, 10), c1, { x: Math.cos(a) * r, z: Math.sin(a) * r, y: h / 2, vary: 0.05 });
      b.col(Math.cos(a) * r, h / 2, Math.sin(a) * r, 0.7, h / 2, 0.7);
      if (h > 5 && rng.chance(0.5)) b.add(G.box(2, 0.6, 2), c2, { x: Math.cos(a) * r, z: Math.sin(a) * r, y: h + 0.3 });
    }
    for (let k = 0; k < 7; k++) {
      const x = rng.range(-36, 36), z = rng.range(-36, 36);
      if (Math.abs(x) < 10 && Math.abs(z) < 10) continue;
      const w = rng.range(4, 9), h = rng.range(2, 5), ry = rng.range(0, Math.PI);
      b.box(w, h, 1, c2, { x, z, y: h / 2, ry, jitter: 0.1 });
    }
    for (const sx of [-1, 1]) b.box(1.6, 8, 1.6, c1, { x: sx * 4, z: -14, y: 4 });
    b.box(10, 1.6, 1.8, c2, { z: -14, y: 8.8 });
    b.add(G.ico(2.2, 1), c2, { x: 12, z: 10, y: 1.4, jitter: 0.15 });
    b.add(G.box(1.4, 0.4, 0.4), 0x2a2622, { x: 12, z: 11.9, y: 1.8 });
    b.box(4, 1.2, 4, c2, { y: 0.6 });
    b.box(2, 3, 2, c1, { y: 2.7 });
    b.add(G.ico(0.8, 0), 0x7ff3ff, { y: 4.8, glow: true });
    addLoreTablet(b, -8, 6, 0.4, { stone: c1 });
    addLoreTablet(b, 18, -20, -0.9, { stone: c1 });
    b.point('chest', 0, 0, -18, { tier: 2 });
    b.point('chest', -24, 0, 18, { tier: 2 });
    if (ctx.style.moss) for (let k = 0; k < 20; k++) b.add(G.ico(rng.range(0.6, 1.4), 0), 0x4f8a35, { x: rng.range(-35, 35), z: rng.range(-35, 35), y: 0.4, sy: 0.4, jitter: 0.2 });
  },

  treasure(b, rng, d, ctx) {
    b.add(G.dodec(2.2), 0x8a6a45, { y: 0, sy: 0.35, jitter: 0.3 });
    b.add(G.box(2.6, 0.12, 0.35), 0xc0392b, { y: 0.62, ry: 0.78 });
    b.add(G.box(2.6, 0.12, 0.35), 0xc0392b, { y: 0.63, ry: -0.78 });
    b.add(G.box(0.08, 1.4, 0.08), 0x6b4a2e, { x: 1.6, y: 0.9, rz: 0.3 });
    b.add(G.box(0.4, 0.5, 0.06), 0x8d8d92, { x: 1.85, y: 0.2, rz: 0.3 });
    for (let k = 0; k < 6; k++) b.add(G.dodec(0.35), 0x9a958c, { x: Math.cos(k) * 3, z: Math.sin(k) * 3, y: 0.1, jitter: 0.08 });
    b.add(G.box(0.12, 1.2, 0.12), 0x6b4a2e, { x: -2.5, z: 2, y: 0.6 });
    b.add(G.box(0.9, 0.5, 0.08), 0xd9c7a0, { x: -2.5, z: 2.05, y: 1.1 });
    b.point('dig', 0, 0.4, 0, { tier: 3 });
  },

  stone_circle(b, rng, d, ctx) {
    const c = 0x8a8a8f;
    const n = 9;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, r = 9;
      b.box(1.3, 5.2, 0.9, c, { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 2.4, ry: -a + Math.PI / 2, jitter: 0.12 });
      b.add(G.box(0.3, 2.5, 0.05), 0x7ff3ff, { x: Math.cos(a) * (r - 0.47), z: Math.sin(a) * (r - 0.47), y: 2.6, ry: -a + Math.PI / 2, glow: true });
      if (k % 3 === 0) {
        const a2 = ((k + 0.5) / n) * Math.PI * 2;
        b.add(G.box(3.6, 0.7, 1.0), c, { x: Math.cos(a2) * r, z: Math.sin(a2) * r, y: 5.3, ry: -a2 + Math.PI / 2, jitter: 0.08 });
      }
    }
    b.box(3, 1, 2, 0x77777c, { y: 0.5 });
    b.add(G.box(2.4, 0.06, 1.4), 0x9fb8ff, { y: 1.03, glow: true });
    addLoreTablet(b, 0, -4, 0, { stone: c });
    b.point('nightboss', 0, 1, 3, { species: 'starwarden' });
  },

  lighthouse(b, rng, d, ctx) {
    const st = ctx.style;
    for (let i = 0; i < 6; i++) b.add(G.cyl(2.6 - i * 0.1, 2.7 - i * 0.1, 3.7, 14), i % 2 ? 0xf4f4f0 : 0xc0392b, { y: 1.85 + i * 3.7 });
    b.col(0, 11, 0, 2.3, 11, 2.3);
    b.box(6.8, 0.4, 6.8, 0x444444, { y: 22.4 });
    b.add(G.cyl(1.6, 1.6, 2.2, 10), 0xfff0a0, { y: 23.7, glow: true });
    b.add(G.cone(2.2, 2, 10), 0xc0392b, { y: 25.8 });
    b.add(G.box(1.3, 2.2, 0.2), 0x5e4630, { y: 1.1, z: 2.62 });
    buildHouse(b.sub(8, 2, -Math.PI / 2), 5.5, 5, 2.8, st, { chest: 2 });
    b.point('beam', 0, 23.7, 0, {});
  },

  shipwreck(b, rng, d, ctx) {
    const wood = 0x6b4a2e, dark = 0x4a3420;
    const hull = b.sub(0, 0, 0.3);
    hull.add(G.box(5, 1.2, 14), dark, { y: 0.4, rz: 0.35 });
    hull.add(G.box(0.4, 3, 14), wood, { x: -2.6, y: 1.6, rz: 0.35 });
    hull.add(G.box(0.4, 2.2, 10), wood, { x: 2.4, y: 2.4, z: -1.5, rz: 0.35 });
    hull.add(G.box(5, 3, 0.4), wood, { y: 1.8, z: -7, rz: 0.35 });
    hull.add(G.cone(2.5, 4, 4), dark, { y: 1.4, z: 8.5, rx: Math.PI / 2, rz: 0.35 });
    hull.add(G.cyl(0.25, 0.3, 9, 6), wood, { y: 5, z: -1, rz: 0.75 });
    hull.add(G.box(0.1, 4, 4), 0xd8d0c0, { x: -1.6, y: 6, z: -1, rz: 0.75 });
    hull.col(0, 1.2, 0, 3, 1.2, 7);
    for (let k = 0; k < 6; k++) {
      const x = rng.range(-8, 8), z = rng.range(-9, 9);
      if (Math.abs(x) < 4 && Math.abs(z) < 8) continue;
      if (k % 2) b.add(G.cyl(0.4, 0.4, 0.9, 8), 0x8a5a2b, { x, z, y: 0.3, rz: Math.PI / 2, ry: rng.next() * 3 });
      else b.add(G.box(0.9, 0.9, 0.9), 0x9a7040, { x, z, y: 0.35, ry: rng.next() * 3, rz: 0.2 });
    }
    b.point('chest', 5, 0.1, 3, { tier: 3, artifact: 'tidecaller_conch' });
  },

  volcano(b, rng, d, ctx) {
    for (let k = 0; k < 14; k++) {
      const a = rng.next() * Math.PI * 2, r = rng.range(10.5, 15);
      b.add(G.oct(rng.range(0.6, 1.4)), k % 3 ? 0x221d2a : 0xff6a1a, { x: Math.cos(a) * r, z: Math.sin(a) * r, y: rng.range(0.4, 1.5), sy: rng.range(1.5, 3), rx: rng.range(-0.3, 0.3), glow: k % 3 === 0 });
    }
    b.point('lava', 0, -0.6, 0, { r: 9.6 });
    b.point('boss', 12.5, 0, 0, { species: 'magma_titan' });
    b.point('smoke', 0, 0, 0, {});
  },
};

/* ---------------------------------------------------------- manager */
class LandmarkManager {
  constructor(game, terrain, seed) {
    this.game = game;
    this.terrain = terrain;
    this.seed = seed >>> 0;
    this.cache = new Map();
    this.loaded = new Map();
    this.root = new THREE.Group();
    game.scene.add(this.root);
    this.timer = 0;
    this.nearestWater = Infinity;
    this.nearestLava = Infinity;
    FX.init();
  }

  getCell(ix, iz) {
    const k = ix + ',' + iz;
    let d = this.cache.get(k);
    if (d === undefined) {
      d = this.computeCell(ix, iz);
      this.cache.set(k, d);
    }
    return d;
  }

  computeCell(ix, iz) {
    if (ix === 0 && iz === 0) return null;
    const C = CONFIG.LANDMARK_CELL, T = this.terrain;
    const rng = new RNG(hashInts(ix, iz, this.seed ^ 0x51ab));
    const id = `L${ix}_${iz}`;
    const ccx = (ix + 0.5) * C, ccz = (iz + 0.5) * C;
    const rawC = T.rawHeight(ccx, ccz), clC = T.climate(ccx, ccz, rawC, {});
    const roll = rng.next();
    if (clC.v > 0.36 && rawC > 3 && roll < 0.8) {
      const prof = 140 * Math.pow(1 - 24 / 150, 1.5);
      const rim = rawC + prof;
      return { id, type: 'volcano', x: ccx, z: ccz, y: rim - 26, base: rawC, rim, floor: rim - 26, rot: 0, seed: rng.int(1, 1e9), radius: 150, biome: 'volcanic', cold: false };
    }
    if (roll > 0.74) return null;
    if (rng.next() < 0.09) {
      const x = (ix + 0.25 + rng.next() * 0.5) * C, z = (iz + 0.25 + rng.next() * 0.5) * C;
      const raw = T.rawHeight(x, z);
      const b = pickBiome(raw, T.climate(x, z, raw, {}));
      return { id, type: 'floating_island', x, z, y: Math.max(raw, 0) + 75 + rng.next() * 35, rot: rng.next() * Math.PI * 2, seed: rng.int(1, 1e9), radius: 0, biome: b.id, cold: COLD_BIOMES.includes(b.id) };
    }
    for (let a = 0; a < 7; a++) {
      const x = (ix + 0.2 + rng.next() * 0.6) * C, z = (iz + 0.2 + rng.next() * 0.6) * C;
      const raw = T.rawHeight(x, z);
      const cl = T.climate(x, z, raw, {});
      const b = pickBiome(raw, cl);
      const cands = [];
      for (const [tid, t] of LANDMARK_TYPE_ENTRIES) {
        if (t.special) continue;
        if (t.biomes === 'land') { if (b.id === 'ocean' || b.id === 'beach') continue; }
        else if (!t.biomes.includes(b.id)) continue;
        if (tid === 'shipwreck') { if (raw < -0.6 || raw > 1.8) continue; }
        else if (tid === 'lighthouse') { if (raw < 0.4 || raw > 3.5) continue; }
        else if (raw < 2.5) continue;
        cands.push([tid, t.weight]);
      }
      if (!cands.length) continue;
      const type = rng.weighted(cands);
      const t = LANDMARK_TYPES[type];
      if (t.flatten > 0) {
        const r = t.flatten * 0.8;
        let bad = false;
        for (const [ox, oz] of [[r, 0], [-r, 0], [0, r], [0, -r]]) {
          const hh = T.rawHeight(x + ox, z + oz);
          if (Math.abs(hh - raw) > 26 || (hh < -1 && type !== 'lighthouse')) { bad = true; break; }
        }
        if (bad) continue;
      }
      let y = raw;
      if (type === 'lighthouse') y = Math.max(raw, 1.4);
      else if (type !== 'shipwreck') y = Math.max(raw, 2.6);
      return { id, type, x, z, y, rot: rng.next() * Math.PI * 2, seed: rng.int(1, 1e9), radius: t.flatten, biome: b.id, cold: COLD_BIOMES.includes(b.id) };
    }
    return null;
  }

  adjustHeight(x, z, h) {
    const C = CONFIG.LANDMARK_CELL;
    const d = this.getCell(Math.floor(x / C), Math.floor(z / C));
    if (!d) return h;
    const dx = x - d.x, dz = z - d.z;
    const r = d.radius;
    if (!r) return h;
    const d2 = dx * dx + dz * dz;
    if (d.type === 'volcano') {
      if (d2 >= 150 * 150) return h;
      const dist = Math.sqrt(d2);
      if (dist < 24) {
        if (dist < 9.5) return d.floor - 1.6;
        if (dist < 16) return d.floor;
        const t = (dist - 16) / 8;
        return d.floor + 26 * t * t * (3 - 2 * t);
      }
      const base = U.lerp(d.base, h, U.smoothstep(24, 80, dist));
      return base + 140 * Math.pow(1 - dist / 150, 1.5);
    }
    if (d2 > r * r * 1.5625) return h;
    const dist = Math.sqrt(d2);
    const m = 1 - U.smoothstep(r * 0.7, r * 1.25, dist);
    return U.lerp(h, d.y, m);
  }

  isExcluded(x, z) {
    const C = CONFIG.LANDMARK_CELL;
    const d = this.getCell(Math.floor(x / C), Math.floor(z / C));
    if (!d) return false;
    const d2 = U.dist2(x, z, d.x, d.z);
    if (d.type === 'volcano') return d2 < 34 * 34;
    if (d.type === 'floating_island') return false;
    const r = Math.max(d.radius, 14) * 1.05;
    return d2 < r * r;
  }

  nearby(x, z, R) {
    const C = CONFIG.LANDMARK_CELL, out = [];
    for (let ix = Math.floor((x - R) / C); ix <= Math.floor((x + R) / C); ix++) {
      for (let iz = Math.floor((z - R) / C); iz <= Math.floor((z + R) / C); iz++) {
        const d = this.getCell(ix, iz);
        if (d && U.dist2(x, z, d.x, d.z) < R * R) out.push(d);
      }
    }
    return out;
  }

  update(dt, px, pz) {
    const g = this.game;
    FX.update(dt);
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.5;
      const R = Math.max(420, SETTINGS.viewDistance * CONFIG.CHUNK_SIZE + 60);
      const want = this.nearby(px, pz, R);
      for (const d of want) if (!this.loaded.has(d.id)) this.load(d);
      for (const [id, L] of this.loaded) {
        if (U.dist2(px, pz, L.desc.x, L.desc.z) > (R + 180) * (R + 180)) this.unload(id);
      }
    }
    this.nearestWater = Infinity;
    this.nearestLava = Infinity;
    const night = g.isNight();
    for (const L of this.loaded.values()) {
      const d = L.desc;
      const dist = Math.sqrt(U.dist2(px, pz, d.x, d.z));
      if (g.state === 'playing' && !g.interior && g.progression && dist < LANDMARK_TYPES[d.type].discover) {
        if (d.type !== 'floating_island' || Math.abs(g.player.pos.y - d.y) < 140) g.progression.discoverLandmark(d);
      }
      if (L.fall) { this.nearestWater = Math.min(this.nearestWater, dist); L.mist.rotation.y += dt * 0.2; }
      if (L.lava) this.nearestLava = Math.min(this.nearestLava, dist);
      if (L.beam) { L.beam.visible = night; L.beam.rotation.y += dt * 0.8; }
      if (L.smoke) {
        const p = L.smoke.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          let y = p.getY(i) + dt * (3 + (i % 5));
          if (y > 60) y = 0;
          p.setY(i, y);
          p.setX(i, p.getX(i) + Math.sin(y * 0.1 + i) * dt * 0.8);
        }
        p.needsUpdate = true;
      }
      if (L.artifactMesh) { L.artifactMesh.rotation.y += dt * 1.2; L.artifactMesh.position.y = L.artifactBaseY + Math.sin(performance.now() * 0.002) * 0.15; }
      if (L.nightBoss && g.state === 'playing' && !g.interior) {
        const nb = L.nightBoss;
        if (night && !nb.spawned && !g.progression.defeated.has(nb.key) && dist < 140) {
          nb.spawned = true;
          g.wildlife.spawnBoss(nb.species, nb.x, nb.y, nb.z, nb.key, d.id);
          g.ui.banner('A presence stirs...', 'The Starwarden descends upon the stone circle', '🌠');
        } else if (!night && nb.spawned) {
          nb.spawned = false;
          g.wildlife.removeOwner(d.id, true);
        }
      }
    }
  }

  load(desc) {
    const g = this.game;
    const rng = new RNG(desc.seed);
    const b = new PartBuilder();
    const ctx = { style: landmarkStyle(desc) };
    LANDMARK_BUILDERS[desc.type](b, rng, desc, ctx);
    const group = b.build();
    group.position.set(desc.x, desc.y, desc.z);
    group.rotation.y = desc.rot;
    this.root.add(group);
    registerColliders(g.collision, desc.id, b.cols, desc.x, desc.y, desc.z, desc.rot);
    const L = { desc, group, chests: [] };
    this.loaded.set(desc.id, L);
    let chestN = 0, loreN = 0, npcN = 0;
    for (const p of b.points) {
      const [wx, wz] = localToWorld(p.x, p.z, desc.x, desc.z, desc.rot);
      const wy = desc.y + p.y;
      switch (p.name) {
        case 'chest': this.addChest(L, `chest:${desc.id}:${chestN++}`, p, wx, wy, wz, group); break;
        case 'lore': this.addLore(L, `lore:${desc.id}:${loreN++}`, wx, wy, wz); break;
        case 'npc': g.wildlife.spawnNPC(p.data.kind, wx, wz, desc.id, desc.x, desc.z, `${desc.id}:npc${npcN++}`); break;
        case 'boss': {
          const key = `boss:${desc.id}`;
          if (!g.progression || !g.progression.defeated.has(key)) {
            const gy = g.terrain.height(wx, wz);
            g.wildlife.spawnBoss(p.data.species, wx, Math.max(gy, wy), wz, key, desc.id);
          }
          break;
        }
        case 'nightboss': L.nightBoss = { species: p.data.species, x: wx, y: wy, z: wz, key: `boss:${desc.id}`, spawned: false }; break;
        case 'entrance':
          g.interactions.add({
            id: `ent:${desc.id}`, owner: desc.id, x: wx, y: wy, z: wz, r: 3.2,
            label: `Enter ${LANDMARK_TYPES[desc.type].name}`, icon: '🚪',
            action: () => g.enterInterior(desc, p.data.kind),
          });
          break;
        case 'pedestal': this.addPedestal(L, `pedestal:${desc.id}`, p, wx, wy, wz, group); break;
        case 'dig': this.addDig(L, `dig:${desc.id}`, p, wx, wy, wz, group); break;
        case 'pond': {
          const m = new THREE.Mesh(new THREE.CircleGeometry(p.data.r, 24), FX.pondMat);
          m.rotation.x = -Math.PI / 2; m.position.set(p.x, p.y, p.z);
          group.add(m);
          break;
        }
        case 'fall': {
          const h = p.data.h;
          const sheet = new THREE.Mesh(new THREE.PlaneGeometry(4.2, h, 1, 8), FX.fallMat);
          sheet.position.set(p.x, h / 2, p.z);
          group.add(sheet);
          const mistGeo = new THREE.BufferGeometry();
          const mp = new Float32Array(60 * 3);
          for (let i = 0; i < 60; i++) { mp[i * 3] = rng.range(-4, 4); mp[i * 3 + 1] = rng.range(0, 3); mp[i * 3 + 2] = p.z + rng.range(0, 5); }
          mistGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
          const mist = new THREE.Points(mistGeo, new THREE.PointsMaterial({ size: 2.4, map: FX.mistTex, transparent: true, opacity: 0.45, depthWrite: false, color: 0xffffff }));
          group.add(mist);
          L.fall = sheet; L.mist = mist;
          break;
        }
        case 'lava': {
          const m = new THREE.Mesh(new THREE.CircleGeometry(p.data.r, 28), FX.lavaMat);
          m.rotation.x = -Math.PI / 2; m.position.set(p.x, p.y, p.z);
          group.add(m);
          L.lava = { x: desc.x, z: desc.z, r: p.data.r, y: desc.y + p.y };
          break;
        }
        case 'smoke': {
          const sg = new THREE.BufferGeometry();
          const sp = new Float32Array(50 * 3);
          for (let i = 0; i < 50; i++) { sp[i * 3] = rng.range(-6, 6); sp[i * 3 + 1] = rng.range(0, 60); sp[i * 3 + 2] = rng.range(-6, 6); }
          sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
          L.smoke = new THREE.Points(sg, new THREE.PointsMaterial({ size: 14, map: FX.mistTex, transparent: true, opacity: 0.35, depthWrite: false, color: 0x55504c }));
          L.smoke.frustumCulled = false;
          group.add(L.smoke);
          break;
        }
        case 'beam': {
          const geo = new THREE.ConeGeometry(9, 60, 12, 1, true);
          geo.translate(0, -30, 0); geo.rotateZ(Math.PI / 2);
          const beam = new THREE.Mesh(geo, FX.lightBeamMat);
          const piv = new THREE.Group(); piv.position.set(p.x, p.y, p.z); piv.add(beam);
          group.add(piv);
          L.beam = piv;
          break;
        }
        case 'trees': {
          for (let i = 0; i < p.data.count; i++) {
            const a = rng.next() * Math.PI * 2, r = rng.range(6, p.data.r);
            const type = desc.cold ? 'snow_pine' : rng.pick(['oak', 'cherry', 'birch']);
            const t = new THREE.Mesh(getModel(type, false), MATS.veg);
            t.position.set(Math.cos(a) * r, -0.2, Math.sin(a) * r);
            t.rotation.y = rng.next() * 6;
            t.castShadow = true; t.userData.shared = true;
            group.add(t);
            const [tx, tz] = localToWorld(t.position.x, t.position.z, desc.x, desc.z, desc.rot);
            g.collision.addBox(desc.id, tx, desc.y + 2, tz, 0.4, 2, 0.4, 0);
          }
          break;
        }
        case 'updraft': {
          const gy = g.terrain.height(wx, wz);
          const h = desc.y - gy + 6;
          const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, h, 12, 1, true), FX.beamMat);
          beam.position.set(wx, gy + h / 2, wz);
          this.root.add(beam);
          L.updraftMesh = beam;
          const [lx, lz] = localToWorld(p.x - 7, p.z, desc.x, desc.z, desc.rot);
          g.interactions.add({
            id: `up:${desc.id}`, owner: desc.id, x: wx, y: gy, z: wz, r: 3, dy: 4,
            label: 'Ride the Updraft', icon: '🌬️',
            action: () => g.player.startLift(desc.y + 1.5, lx, lz),
          });
          break;
        }
        case 'descend': {
          const gy = g.terrain.height(wx, wz);
          const [ux, uz] = localToWorld(p.x + 5, p.z, desc.x, desc.z, desc.rot);
          const gyu = g.terrain.height(ux, uz);
          g.interactions.add({
            id: `down:${desc.id}`, owner: desc.id, x: wx, y: wy, z: wz, r: 3,
            label: 'Descend on the Wind', icon: '🍃',
            action: () => g.player.startLift(Math.max(gyu, 0) + 0.5, ux, uz),
          });
          break;
        }
        default: break;
      }
    }
  }

  addChest(L, id, p, wx, wy, wz, group) {
    const g = this.game;
    const base = new THREE.Mesh(FX.chestBase, MATS.struct);
    base.position.set(p.x, p.y, p.z);
    base.rotation.y = p.r;
    base.castShadow = true;
    const lid = new THREE.Mesh(FX.chestLid, MATS.struct);
    lid.position.set(0, 0.6, -0.35);
    base.add(lid);
    base.userData.shared = true; lid.userData.shared = true;
    group.add(base);
    const looted = g.progression && g.progression.looted.has(id);
    if (looted) lid.rotation.x = -1.9;
    g.collision.addBox(L.desc.id, wx, wy + 0.4, wz, 0.55, 0.4, 0.35, L.desc.rot + p.r);
    g.interactions.add({
      id, owner: L.desc.id, x: wx, y: wy, z: wz, r: 2.4, label: 'Open Chest', icon: '🧰',
      enabled: !looted,
      action: (obj) => {
        obj.enabled = false;
        lid.rotation.x = -1.9;
        g.progression.openChest(id, p.data.tier, p.data.artifact);
      },
    });
  }

  addLore(L, id, wx, wy, wz) {
    const g = this.game;
    g.interactions.add({
      id, owner: L.desc.id, x: wx, y: wy, z: wz, r: 2.6, label: 'Read Inscription', icon: '📜',
      action: () => g.progression.readLore(id, L.desc),
    });
  }

  addPedestal(L, id, p, wx, wy, wz, group) {
    const g = this.game;
    const art = p.data.artifact;
    const taken = g.progression && (g.progression.looted.has(id));
    if (taken) return;
    const m = new THREE.Mesh(FX.artifactGeo, MATS.structGlow);
    m.position.set(p.x, p.y + 0.8, p.z);
    m.userData.shared = true;
    group.add(m);
    L.artifactMesh = m; L.artifactBaseY = p.y + 0.8;
    g.interactions.add({
      id, owner: L.desc.id, x: wx, y: wy, z: wz, r: 2.8, label: 'Claim the Relic', icon: '✨',
      action: (obj) => {
        obj.enabled = false;
        m.visible = false;
        L.artifactMesh = null;
        g.progression.claimPedestal(id, art);
      },
    });
  }

  addDig(L, id, p, wx, wy, wz, group) {
    const g = this.game;
    if (g.progression && g.progression.looted.has(id)) return;
    g.interactions.add({
      id, owner: L.desc.id, x: wx, y: wy, z: wz, r: 3, label: 'Dig for Treasure', icon: '⛏️',
      action: (obj) => {
        obj.enabled = false;
        g.player.playAction('gather', 1.2);
        g.audio.play('dig');
        setTimeout(() => {
          const base = new THREE.Mesh(FX.chestBase, MATS.struct);
          base.position.set(p.x, p.y + 0.1, p.z);
          base.userData.shared = true;
          group.add(base);
          g.progression.openChest(id, p.data.tier, null, 'Buried treasure unearthed!');
        }, 900);
      },
    });
  }

  unload(id) {
    const L = this.loaded.get(id);
    if (!L) return;
    const g = this.game;
    this.root.remove(L.group);
    L.group.traverse((o) => {
      if (o.isMesh || o.isPoints) {
        if (!o.userData.shared && o.geometry) o.geometry.dispose();
        if (o.isPoints && o.material) o.material.dispose();
      }
    });
    if (L.updraftMesh) { this.root.remove(L.updraftMesh); L.updraftMesh.geometry.dispose(); }
    g.collision.removeOwner(id);
    g.interactions.removeOwner(id);
    g.wildlife.removeOwner(id, false);
    this.loaded.delete(id);
  }

  dispose() {
    for (const id of Array.from(this.loaded.keys())) this.unload(id);
    this.game.scene.remove(this.root);
  }
}
