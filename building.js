'use strict';
/* =========================================================================
 * building.js — Construction.  Blueprints describe procedural structures
 * (houses, walls, farms, bridges, towers, workshops, portals...).  Build
 * mode shows a placement ghost; structures persist in the save file, carry
 * colliders, and may act as crafting stations, beds, farms or portals.
 * ========================================================================= */

const WOOD_TONES = [0x8a5a34, 0x6b4428, 0xb08050, 0x6f8090, 0xd2c2a4];
const CLOTH = [0xc0392b, 0x2f6fb5, 0x3a9a4a, 0xd8a830, 0x8a4ab5];
const STONE_TONES = [0x9a958c, 0xd2b07a, 0x5f5c58, 0xb8c0c8];

const BLUEPRINTS = {
  campfire: {
    name: 'Campfire', icon: '🔥', cat: 'Utility', tech: 'basics', cost: [['wood', 4], ['stone', 3]], station: 'campfire', radius: 1.4,
    desc: 'Cooking station and respawn point. Heals you while nearby.',
    build(b, v) {
      for (let i = 0; i < 8; i++) { const a = i * 0.785; b.add(G.dodec(0.28), 0x8a8780, { x: Math.cos(a) * 0.9, z: Math.sin(a) * 0.9, y: 0.12, jitter: 0.05 }); }
      for (let i = 0; i < 4; i++) b.add(G.cyl(0.08, 0.1, 1.2, 5), 0x6b4428, { y: 0.35, ry: i * 0.785, rz: 1.1 });
      b.add(G.cone(0.38, 0.9, 6), 0xffa020, { y: 0.6, glow: true });
      b.add(G.cone(0.22, 0.6, 6), 0xffe080, { y: 0.55, glow: true });
      b.col(0, 0.2, 0, 0.9, 0.2, 0.9, 0, { walkable: false });
    },
  },
  workbench: {
    name: 'Workbench', icon: '🛠️', cat: 'Utility', tech: 'basics', cost: [['wood', 10]], station: 'workbench', radius: 1.4,
    desc: 'Unlocks advanced recipes when nearby.',
    build(b, v) {
      const w = WOOD_TONES[v % WOOD_TONES.length];
      b.box(2.2, 0.15, 1.1, w, { y: 0.95 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.12, 0.9, 0.12, w, { x: sx * 0.95, z: sz * 0.42, y: 0.45, solid: false });
      b.add(G.box(0.5, 0.06, 0.12), 0x8d8d92, { x: -0.5, y: 1.06 });
      b.add(G.box(0.08, 0.06, 0.5), 0x6b4428, { x: 0.4, y: 1.06, ry: 0.4 });
      b.add(G.box(0.3, 0.25, 0.3), 0x9a958c, { x: 0.7, y: 1.15 });
    },
  },
  mineshaft: {
    name: 'Mineshaft', icon: '⛏️', cat: 'Utility', tech: 'stoneworking', cost: [['wood', 12], ['stone', 6]], radius: 1.6, shaft: true,
    desc: 'Leads down into the Deep — a world of caves, ore veins and diamonds you can mine and build in. Build one underground to climb back up.',
    build(b, v) {
      const w = WOOD_TONES[v % WOOD_TONES.length];
      b.add(G.box(1.7, 0.06, 1.7), 0x14110e, { y: 0.03 });
      for (const s of [-1, 1]) {
        b.add(G.box(2.2, 0.18, 0.2), w, { y: 0.1, z: s * 0.95 });
        b.add(G.box(0.2, 0.18, 2.2), w, { y: 0.1, x: s * 0.95 });
        b.add(G.box(2.3, 0.16, 0.16), w, { y: 2.72, z: s * 1.0 });
      }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        b.add(G.box(0.18, 2.8, 0.18), w, { x: sx * 1.0, z: sz * 1.0, y: 1.4 });
        b.col(sx * 1.0, 1.4, sz * 1.0, 0.1, 1.4, 0.1, 0, { climbable: false });
      }
      b.add(G.box(0.16, 0.16, 2.3), w, { y: 2.86 });
      b.add(G.torus(0.28, 0.06, 5, 12), 0x5e4630, { y: 2.5 });
      b.add(G.cyl(0.02, 0.02, 1.85, 4), 0xd8c49a, { x: 0.28, y: 1.55 });
      b.add(G.cyl(0.18, 0.14, 0.3, 7), 0x6b4428, { x: 0.28, y: 0.6 });
      for (const s of [-1, 1]) b.add(G.box(0.06, 2.4, 0.06), w, { x: s * 0.25, y: 1.0, z: -0.7 });
      for (let r = 0; r < 6; r++) b.add(G.box(0.5, 0.05, 0.05), w, { y: 0.1 + r * 0.4, z: -0.7 });
      b.add(G.box(0.16, 0.2, 0.16), 0xffd27a, { x: 1.0, y: 2.25, z: 1.12, glow: true });
    },
  },
  wood_floor: {
    name: 'Wooden Floor', icon: '🟫', cat: 'Building', tech: 'basics', cost: [['wood', 4]], radius: 2, snap: 2,
    desc: 'A 4×4 m wooden platform.',
    build(b, v) {
      const w = WOOD_TONES[v % WOOD_TONES.length];
      for (let i = 0; i < 5; i++) b.add(G.box(0.78, 0.3, 4), w, { x: -1.6 + i * 0.8, y: 0.15, vary: 0.1 });
      b.add(G.box(4, 1.4, 4), 0x5a4030, { y: -0.7 });
      b.col(0, -0.4, 0, 2, 0.7, 2);
    },
  },
  wood_wall: {
    name: 'Wooden Wall', icon: '🧱', cat: 'Building', tech: 'basics', cost: [['wood', 4]], radius: 2, snap: 2, wall: true,
    desc: 'A 4 m wide, 3 m tall wall.',
    build(b, v) {
      const w = WOOD_TONES[v % WOOD_TONES.length];
      for (let i = 0; i < 5; i++) b.add(G.box(0.8, 3, 0.3), w, { x: -1.6 + i * 0.8, y: 1.5, vary: 0.1 });
      b.add(G.box(4.1, 0.2, 0.36), 0x5a4030, { y: 2.9 });
      b.add(G.box(4.1, 0.2, 0.36), 0x5a4030, { y: 0.2 });
      b.col(0, 1.5, 0, 2, 1.5, 0.15);
    },
  },
  fence: {
    name: 'Fence', icon: '🚧', cat: 'Building', tech: 'basics', cost: [['wood', 2]], radius: 2, snap: 2, wall: true,
    desc: 'A rustic 4 m fence section.',
    build(b, v) {
      const w = WOOD_TONES[v % WOOD_TONES.length];
      for (let i = 0; i < 3; i++) b.add(G.box(0.14, 1.2, 0.14), w, { x: -1.9 + i * 1.9, y: 0.6 });
      b.add(G.box(4, 0.1, 0.08), w, { y: 0.9 });
      b.add(G.box(4, 0.1, 0.08), w, { y: 0.5 });
      b.col(0, 0.6, 0, 2, 0.6, 0.1, 0, { climbable: true });
    },
  },
  stone_floor: {
    name: 'Stone Floor', icon: '⬜', cat: 'Building', tech: 'stoneworking', cost: [['stone', 4]], radius: 2, snap: 2,
    desc: 'A sturdy 4×4 m stone platform.',
    build(b, v) {
      const c = STONE_TONES[v % STONE_TONES.length];
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) b.add(G.box(1.96, 0.3, 1.96), c, { x: -1 + i * 2, z: -1 + j * 2, y: 0.15, vary: 0.08 });
      b.add(G.box(4, 1.4, 4), 0x6f6a62, { y: -0.7 });
      b.col(0, -0.4, 0, 2, 0.7, 2);
    },
  },
  flower_pot: {
    name: 'Flower Pot', icon: '🪴', cat: 'Decoration', tech: 'stoneworking', cost: [['stone', 1], ['petals', 2]], radius: 0.6,
    desc: 'A cheerful pot of spring flowers.',
    build(b, v) {
      b.add(G.cyl(0.32, 0.24, 0.5, 8), [0xb5603a, 0x5a7ab5, 0xe8e0d0, 0x3a8a5a][v % 4], { y: 0.25 });
      const cols = FLOWER_PALETTES.meadow;
      for (let i = 0; i < 6; i++) {
        b.add(G.cyl(0.015, 0.015, 0.4, 3), 0x4f9a36, { x: Math.cos(i) * 0.15, z: Math.sin(i) * 0.15, y: 0.65 });
        b.add(G.ico(0.08, 0), cols[(i + v) % cols.length], { x: Math.cos(i) * 0.15, z: Math.sin(i) * 0.15, y: 0.86 });
      }
      b.col(0, 0.25, 0, 0.3, 0.25, 0.3);
    },
  },
  farm_plot: {
    name: 'Farm Plot', icon: '🌱', cat: 'Utility', tech: 'agriculture', cost: [['wood', 2], ['seeds', 2]], radius: 2, snap: 2, farm: true,
    desc: 'Plant seeds and harvest wheat after a few in-game hours.',
    build(b, v) {
      b.add(G.box(4, 0.25, 4), 0x5a3e28, { y: 0.1 });
      for (let i = 0; i < 4; i++) b.add(G.box(3.6, 0.08, 0.4), 0x4a3220, { z: -1.5 + i, y: 0.25 });
      for (const s of [-1, 1]) { b.add(G.box(4.2, 0.3, 0.15), 0x6b4428, { z: s * 2.05, y: 0.15 }); b.add(G.box(0.15, 0.3, 4.2), 0x6b4428, { x: s * 2.05, y: 0.15 }); }
    },
  },
  forge: {
    name: 'Forge', icon: '⚒️', cat: 'Utility', tech: 'metallurgy', cost: [['stone', 15], ['wood', 5]], station: 'forge', radius: 1.6,
    desc: 'Smelt ores and craft metal gear.',
    build(b, v) {
      b.box(2.2, 1.2, 1.6, 0x77726b, { y: 0.6 });
      b.add(G.box(1.4, 0.2, 1.0), 0xff6a1a, { y: 1.22, glow: true });
      b.add(G.cyl(0.35, 0.45, 2.2, 8), 0x5f5c58, { x: 0.7, z: -0.5, y: 2.2 });
      b.box(0.8, 0.6, 0.4, 0x3a3a3e, { x: -1.6, y: 0.75 });
      b.add(G.box(0.6, 0.6, 0.3), 0x5a4a3a, { x: -1.6, y: 0.3 });
    },
  },
  lantern_post: {
    name: 'Lantern Post', icon: '🏮', cat: 'Decoration', tech: 'metallurgy', cost: [['wood', 2], ['glowcap', 1]], radius: 0.5,
    desc: 'A softly glowing lamp for dark nights.',
    build(b, v) {
      b.add(G.box(0.15, 2.6, 0.15), 0x3a3a3e, { y: 1.3 });
      b.add(G.box(0.6, 0.08, 0.08), 0x3a3a3e, { x: 0.25, y: 2.55 });
      b.add(G.box(0.3, 0.4, 0.3), [0xffd27a, 0x7af5ff, 0xff9be6, 0xb8ff7a][v % 4], { x: 0.45, y: 2.25, glow: true });
      b.col(0, 1.3, 0, 0.1, 1.3, 0.1);
    },
  },
  wood_stairs: {
    name: 'Wooden Stairs', icon: '🪜', cat: 'Building', tech: 'carpentry', cost: [['wood', 6]], radius: 2, snap: 2,
    desc: 'Climb 3 m up to the next floor.',
    build(b, v) {
      const w = WOOD_TONES[v % WOOD_TONES.length];
      for (let i = 0; i < 8; i++) b.box(3.6, 0.4 * (i + 1), 0.5, w, { z: 1.75 - i * 0.5, y: 0.2 * (i + 1), climb: false });
    },
  },
  small_house: {
    name: 'Cottage', icon: '🏠', cat: 'Building', tech: 'carpentry', cost: [['wood', 30], ['stone', 10]], radius: 3.8,
    desc: 'A cosy cottage with a bed and table.',
    build(b, v) {
      const st = [
        { wall: 0xf0e4c8, roof: 0xb5523a, wood: 0x7a5536, stone: 0xa8a294, trim: 0x6b4a2e },
        { wall: 0xe4dcf2, roof: 0x6a58c8, wood: 0x6b5a8a, stone: 0xa9a6c4, trim: 0x544680 },
        { wall: 0xdcc08e, roof: 0x3a7a4a, wood: 0x8a6340, stone: 0xd8b67a, trim: 0xb07a43 },
        { wall: 0x8a6a4a, roof: 0x4a5a7a, wood: 0x5e4630, stone: 0x9aa0a6, trim: 0x4a3a2a },
      ][v % 4];
      buildHouse(b, 6, 6, 3, st, {});
    },
  },
  bed: {
    name: 'Bed', icon: '🛏️', cat: 'Utility', tech: 'carpentry', cost: [['wood', 6], ['fiber', 6]], radius: 1.2, bed: true,
    desc: 'Sleep through the night and set your respawn point.',
    build(b, v) {
      b.box(1.2, 0.5, 2.2, 0x6b4428, { y: 0.25 });
      b.add(G.box(1.1, 0.15, 2.0), 0xf4f0e6, { y: 0.55 });
      b.add(G.box(1.12, 0.12, 1.3), CLOTH[v % CLOTH.length], { y: 0.66, z: 0.4 });
      b.add(G.box(0.8, 0.15, 0.4), 0xffffff, { y: 0.68, z: -0.75 });
      b.box(1.2, 1.0, 0.12, 0x6b4428, { y: 0.5, z: -1.1 });
    },
  },
  banner: {
    name: 'Banner', icon: '🚩', cat: 'Decoration', tech: 'carpentry', cost: [['wood', 2], ['fiber', 3]], radius: 0.5,
    desc: 'Show your colours. Press T to change them.',
    build(b, v) {
      b.add(G.cyl(0.06, 0.07, 3.6, 6), 0x6b4428, { y: 1.8 });
      b.add(G.box(1.0, 0.06, 0.06), 0x6b4428, { y: 3.45, x: 0.4 });
      b.add(G.box(0.9, 1.6, 0.04), CLOTH[v % CLOTH.length], { x: 0.45, y: 2.6 });
      b.add(G.box(0.3, 0.3, 0.05), 0xf4e8c0, { x: 0.45, y: 2.8 });
      b.col(0, 1.8, 0, 0.08, 1.8, 0.08);
    },
  },
  bridge: {
    name: 'Bridge', icon: '🌉', cat: 'Building', tech: 'carpentry', cost: [['wood', 16]], radius: 6, bridge: true, water: true,
    desc: 'A 12 m bridge to span rivers and ravines.',
    build(b, v) {
      const w = WOOD_TONES[v % WOOD_TONES.length];
      for (let i = 0; i < 15; i++) b.add(G.box(3, 0.25, 0.76), w, { z: -5.6 + i * 0.8, y: 0.12, vary: 0.12 });
      b.col(0, -0.2, 0, 1.5, 0.45, 6);
      for (const s of [-1, 1]) {
        b.add(G.box(0.12, 0.12, 12), w, { x: s * 1.45, y: 1.0 });
        for (let i = 0; i < 7; i++) b.add(G.box(0.12, 1.0, 0.12), w, { x: s * 1.45, z: -6 + i * 2, y: 0.5 });
        b.col(s * 1.45, 0.6, 0, 0.08, 0.6, 6, 0, { climbable: false });
        for (const e of [-1, 1]) b.add(G.box(0.3, 4, 0.3), 0x5a4030, { x: s * 1.3, z: e * 5.8, y: -1.9 });
      }
    },
  },
  tower: {
    name: 'Watchtower', icon: '🗼', cat: 'Building', tech: 'carpentry', cost: [['wood', 20], ['stone', 10]], radius: 2.6,
    desc: 'A tall lookout with a climbable ladder.',
    build(b, v) {
      const w = WOOD_TONES[v % WOOD_TONES.length];
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.35, 7, 0.35, w, { x: sx * 1.8, z: sz * 1.8, y: 3.5 });
      b.box(4.4, 0.3, 4.4, w, { y: 6.6 });
      for (const s of [-1, 1]) { b.box(4.4, 1, 0.12, w, { z: s * 2.15, y: 7.25, climb: false }); b.box(0.12, 1, 4.4, w, { x: s * 2.15, y: 7.25, climb: false }); }
      b.add(G.cone(3.6, 2.2, 4), 0x9a4a2a, { y: 9.6, ry: Math.PI / 4 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(G.box(0.15, 1.8, 0.15), w, { x: sx * 1.9, z: sz * 1.9, y: 8.4 });
      for (let i = 0; i < 12; i++) b.add(G.box(0.9, 0.08, 0.08), 0x5a4030, { z: 2.35, y: 0.4 + i * 0.55 });
      for (const sx of [-1, 1]) b.add(G.box(0.08, 6.8, 0.08), 0x5a4030, { x: sx * 0.45, z: 2.35, y: 3.4 });
      b.col(0, 3.3, 2.35, 0.5, 3.3, 0.1, 0, { climbable: true, walkable: false });
      b.box(3.4, 0.4, 3.4, STONE_TONES[0], { y: 0.2 });
    },
  },
  dock: {
    name: 'Dock', icon: '⚓', cat: 'Building', tech: 'navigation', cost: [['wood', 10]], radius: 4, water: true, dock: true,
    desc: 'A wooden pier over the water.',
    build(b, v) {
      const w = WOOD_TONES[v % WOOD_TONES.length];
      for (let i = 0; i < 10; i++) b.add(G.box(3, 0.2, 0.76), w, { z: -3.6 + i * 0.8, y: 0.9, vary: 0.12 });
      b.col(0, 0.6, 0, 1.5, 0.4, 4);
      for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) b.add(G.cyl(0.14, 0.14, 5, 6), 0x5a4030, { x: sx * 1.35, z: -3.5 + i * 3.5, y: -1.4 });
    },
  },
  stone_wall: {
    name: 'Stone Wall', icon: '🧱', cat: 'Building', tech: 'masonry', cost: [['stone', 6]], radius: 2, snap: 2, wall: true,
    desc: 'A heavy 4 m stone wall with battlements.',
    build(b, v) {
      const c = STONE_TONES[v % STONE_TONES.length];
      for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) b.add(G.box(1.0, 0.9, 0.6), c, { x: -1.5 + i + (r % 2) * 0.2, y: 0.45 + r * 0.9, vary: 0.1 });
      for (let i = 0; i < 3; i++) b.add(G.box(0.7, 0.6, 0.6), c, { x: -1.4 + i * 1.4, y: 3.9 });
      b.col(0, 1.8, 0, 2, 1.8, 0.3);
    },
  },
  statue: {
    name: 'Statue', icon: '🗽', cat: 'Decoration', tech: 'masonry', cost: [['stone', 12]], radius: 1.2,
    desc: 'A heroic statue of an explorer.',
    build(b, v) {
      const c = STONE_TONES[v % STONE_TONES.length];
      b.box(1.8, 1.0, 1.8, c, { y: 0.5 });
      b.add(G.box(0.7, 1.0, 0.4), c, { y: 2.5 });
      b.add(G.box(0.25, 1.0, 0.25), c, { x: -0.15, y: 1.5 }); b.add(G.box(0.25, 1.0, 0.25), c, { x: 0.15, y: 1.5 });
      b.add(G.sphere(0.28, 8, 6), c, { y: 3.3 });
      b.add(G.box(0.2, 0.9, 0.2), c, { x: 0.45, y: 3.2, rz: -0.4 });
      b.add(G.box(0.2, 0.8, 0.2), c, { x: -0.45, y: 2.5, rz: 0.2 });
      b.col(0, 1.8, 0, 0.6, 1.8, 0.4);
    },
  },
  workshop: {
    name: 'Workshop', icon: '🏭', cat: 'Utility', tech: 'masonry', cost: [['wood', 25], ['iron_ingot', 4], ['stone', 10]], station: 'workshop', radius: 3.4,
    desc: 'Counts as both a workbench and a forge.',
    build(b, v) {
      const w = WOOD_TONES[v % WOOD_TONES.length];
      b.box(6.6, 0.3, 5, STONE_TONES[0], { y: 0.15 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.3, 3.4, 0.3, w, { x: sx * 3.1, z: sz * 2.3, y: 2 });
      b.box(6.6, 3.4, 0.25, w, { z: -2.4, y: 2 });
      b.add(G.box(7.2, 0.25, 5.6), 0x7a4a2a, { y: 3.8, rx: 0.12 });
      b.box(2.2, 0.15, 1.0, w, { x: -1.6, z: -1.6, y: 1.1 });
      b.box(0.15, 0.95, 0.8, w, { x: -2.6, z: -1.6, y: 0.75, solid: false });
      b.box(1.6, 1.1, 1.2, 0x77726b, { x: 1.8, z: -1.6, y: 0.85 });
      b.add(G.box(1.0, 0.15, 0.7), 0xff6a1a, { x: 1.8, z: -1.6, y: 1.46, glow: true });
      b.box(0.7, 0.5, 0.35, 0x3a3a3e, { x: 0.2, z: 0.6, y: 0.85 });
      b.add(G.box(0.4, 0.5, 0.3), 0x5a4a3a, { x: 0.2, z: 0.6, y: 0.4 });
    },
  },
  beacon: {
    name: 'Beacon', icon: '🔦', cat: 'Utility', tech: 'exploration', cost: [['gold_ingot', 1], ['crystal_shard', 2], ['stone', 6]], radius: 1.2, beacon: true,
    desc: 'A pillar of light visible from afar, marked on your map and compass.',
    build(b, v) {
      b.box(1.6, 0.5, 1.6, 0x9a958c, { y: 0.25 });
      b.box(0.9, 2, 0.9, 0xb8b0a0, { y: 1.5 });
      b.add(G.oct(0.5), [0x7af5ff, 0xffd75a, 0xff7af0, 0x7aff9a][v % 4], { y: 3.1, sy: 1.5, glow: true });
    },
  },
  arcane_altar: {
    name: 'Arcane Altar', icon: '🔮', cat: 'Utility', tech: 'arcana', cost: [['stone', 10], ['crystal_shard', 4], ['fae_dust', 2]], station: 'altar', radius: 1.6,
    desc: 'Channel crystal magic into enchanted gear.',
    build(b, v) {
      b.box(2.4, 0.4, 2.4, 0x8a86a0, { y: 0.2 });
      b.box(1.4, 1.0, 1.4, 0xa9a6c4, { y: 0.9 });
      b.add(G.oct(0.4), 0x9b8cff, { y: 2.0, sy: 1.6, glow: true });
      for (let i = 0; i < 4; i++) b.add(G.oct(0.18), 0x6fe6ff, { x: Math.cos(i * 1.57) * 1.0, z: Math.sin(i * 1.57) * 1.0, y: 0.8, sy: 2, glow: true });
    },
  },
  portal_stone: {
    name: 'Portal Stone', icon: '🌀', cat: 'Utility', tech: 'ancient_lore', cost: [['stone', 10], ['crystal_shard', 4], ['aether_shard', 1]], radius: 1.6, portal: true,
    desc: 'Teleport between any portal stones you have built.',
    build(b, v) {
      b.box(3, 0.3, 3, 0x6f6a62, { y: 0.15 });
      for (const s of [-1, 1]) b.box(0.6, 4, 0.6, 0x8a8a90, { x: s * 1.2, y: 2.2 });
      b.box(3.2, 0.6, 0.7, 0x8a8a90, { y: 4.5 });
      b.add(G.torus(1.0, 0.12, 6, 20), 0x9fe8ff, { y: 2.3, glow: true });
      b.add(G.box(1.8, 2.8, 0.05), 0x5fb8ff, { y: 2.2, glow: true });
    },
  },
};
const BLUEPRINT_IDS = Object.keys(BLUEPRINTS);
for (const id of BLUEPRINT_IDS) BLUEPRINTS[id].id = id;

const STATION_MATCH = { workbench: ['workbench', 'workshop'], forge: ['forge', 'workshop'], altar: ['arcane_altar'], campfire: ['campfire'] };

class Building {
  constructor(game) {
    this.game = game;
    this.root = new THREE.Group();
    game.scene.add(this.root);
    this.structures = [];
    this.meshes = new Map();
    this.active = false;
    this.bpIndex = 0;
    this.rotation = 0;
    this.variant = 0;
    this.snap = true;
    this.ghost = null;
    this.ghostKey = '';
    this.valid = false;
    this.reason = '';
    this.target = new THREE.Vector3();
    this.raycaster = new THREE.Raycaster();
    this.nextId = 1;
    this.geoCache = new Map();
  }

  available() { return BLUEPRINT_IDS.filter((id) => this.game.crafting.isUnlocked(BLUEPRINTS[id].tech)); }

  current() {
    const list = this.available();
    if (!list.length) return null;
    this.bpIndex = ((this.bpIndex % list.length) + list.length) % list.length;
    return BLUEPRINTS[list[this.bpIndex]];
  }

  setBlueprint(id) {
    const list = this.available();
    const i = list.indexOf(id);
    if (i >= 0) { this.bpIndex = i; this.refreshGhost(); }
  }

  toggle(on) {
    this.active = on === undefined ? !this.active : on;
    if (!this.active && this.ghost) { this.root.remove(this.ghost); this.ghost = null; this.ghostKey = ''; }
    if (this.active) this.refreshGhost();
    this.game.ui.updateBuildHint();
  }

  cycle(d) { this.bpIndex += d; this.refreshGhost(); this.game.audio.play('ui'); }
  rotate(fine) { this.rotation += fine ? Math.PI / 12 : Math.PI / 4; this.game.audio.play('ui'); }
  cycleVariant() { this.variant = (this.variant + 1) % 5; this.refreshGhost(); this.game.audio.play('ui'); }

  buildGroup(type, v, mat, glowMat) {
    const bp = BLUEPRINTS[type];
    const b = new PartBuilder();
    bp.build(b, v);
    return { group: b.build(mat, glowMat), builder: b };
  }

  refreshGhost() {
    const bp = this.current();
    if (!bp) return;
    const key = bp.id + ':' + this.variant;
    if (this.ghostKey === key && this.ghost) return;
    if (this.ghost) { this.root.remove(this.ghost); this.ghost.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
    const { group } = this.buildGroup(bp.id, this.variant, MATS.ghostOk, MATS.ghostOk);
    group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.renderOrder = 5; } });
    this.ghost = group;
    this.ghostKey = key;
    this.root.add(group);
    this.game.ui.updateBuildHint();
  }

  /* Ray from the camera through the screen centre, against terrain and structures. */
  computeTarget() {
    const g = this.game, cam = g.camera, pl = g.player;
    const origin = cam.position.clone();
    const dir = new THREE.Vector3();
    cam.getWorldDirection(dir);
    let hitT = -1;
    const maxT = 22;
    for (let t = 1; t < maxT; t += 0.25) {
      const x = origin.x + dir.x * t, y = origin.y + dir.y * t, z = origin.z + dir.z * t;
      if (g.interior && g.interior.isDeep) {
        if (g.interior.isSolidAt(x, y, z)) { hitT = t; break; }
        continue;
      }
      const gy = g.interior ? g.interior.floorY : Math.max(g.world.groundHeight(x, z), BLUEPRINTS[this.current().id].water ? 0 : -999);
      if (y <= gy) { hitT = t; break; }
    }
    this.raycaster.set(origin, dir);
    this.raycaster.far = maxT;
    const meshes = [];
    for (const m of this.meshes.values()) meshes.push(m);
    const hits = this.raycaster.intersectObjects(meshes, true);
    let p;
    if (hits.length && (hitT < 0 || hits[0].distance < hitT)) {
      p = hits[0].point;
      if (hits[0].face && hits[0].face.normal.y < 0.5) p.addScaledVector(dir, -0.3);
    } else if (hitT > 0) p = origin.addScaledVector(dir, hitT);
    else {
      p = pl.pos.clone().add(new THREE.Vector3(Math.sin(pl.yaw) * 5, 0, Math.cos(pl.yaw) * 5));
      p.y = g.getGround(p.x, p.z, pl.pos.y + 2);
    }
    const dx = p.x - pl.pos.x, dz = p.z - pl.pos.z, d = Math.hypot(dx, dz);
    if (d > 12) { p.x = pl.pos.x + dx / d * 12; p.z = pl.pos.z + dz / d * 12; p.y = g.getGround(p.x, p.z, pl.pos.y + 3); }
    return p;
  }

  update(dt) {
    const g = this.game;
    this.updateFarms();
    if (!this.active) return;
    const bp = this.current();
    if (!bp) return;
    this.refreshGhost();
    const p = this.computeTarget();
    let x = p.x, z = p.z;
    const sn = bp.snap && this.snap ? bp.snap : this.snap ? 0.5 : 0;
    if (sn) { x = Math.round(x / sn) * sn; z = Math.round(z / sn) * sn; }
    let y = g.interior ? g.interior.floorY : g.world.groundHeight(x, z);
    const b = g.collision.groundAt(x, z, p.y + 0.5, 1.0, 0.1);
    if (b > y && b <= p.y + 1.0) y = b;
    const rot = this.rotation;
    if (bp.bridge) {
      const ex = Math.sin(rot) * 6, ez = Math.cos(rot) * 6;
      y = Math.max(g.world.groundHeight(x + ex, z + ez), g.world.groundHeight(x - ex, z - ez), 0.4);
    }
    if (bp.dock) y = Math.max(y, 0);
    this.target.set(x, y, z);
    this.ghost.position.copy(this.target);
    this.ghost.rotation.y = rot;
    // Validation.
    this.reason = '';
    if (!g.inventory.has(bp.cost)) this.reason = 'Missing materials';
    else if (g.interior && !g.interior.isDeep) this.reason = 'Cannot build underground';
    else if (g.interior && (bp.portal || bp.beacon || bp.dock || bp.bridge || bp.water)) this.reason = 'Only on the surface';
    else if (g.interior && g.interior.isSolidAt(x, y + 0.6, z)) this.reason = 'Blocked by rock';
    else if (!g.interior && !bp.water && g.world.groundHeight(x, z) < -0.3 && b === -Infinity) this.reason = 'Cannot build on water';
    else {
      const pl = g.player.pos;
      const r = bp.radius || 1.5;
      if (Math.hypot(pl.x - x, pl.z - z) < r * 0.75 && Math.abs(pl.y - y) < 2.5 && !bp.wall && !BLUEPRINTS[bp.id].snap) this.reason = 'Too close to you';
      if (bp.wall) {
        const c = Math.cos(rot), s = Math.sin(rot);
        const dx = pl.x - x, dz = pl.z - z;
        const lx = dx * c - dz * s, lz = dx * s + dz * c;
        if (Math.abs(lx) < 2.4 && Math.abs(lz) < 0.7 && Math.abs(pl.y - y) < 3) this.reason = 'Too close to you';
      }
    }
    this.valid = !this.reason;
    const mat = this.valid ? MATS.ghostOk : MATS.ghostBad;
    this.ghost.traverse((o) => { if (o.isMesh) o.material = mat; });
  }

  place() {
    const g = this.game;
    const bp = this.current();
    if (!this.active || !bp) return false;
    if (!this.valid) { g.ui.toast(this.reason || 'Cannot place here', 'warn'); g.audio.play('error'); return false; }
    g.inventory.consume(bp.cost);
    const s = { id: this.nextId++, type: bp.id, x: this.target.x, y: this.target.y, z: this.target.z, rot: this.rotation, v: this.variant, data: {} };
    this.structures.push(s);
    this.spawn(s);
    g.audio.play('build');
    g.player.playAction('build', 0.5);
    g.progression.onBuild(bp.id);
    return true;
  }

  /* Adds a structure without cost (shafts set up automatically by the Deep). */
  placeFree(type, x, y, z, rot) {
    const s = { id: this.nextId++, type, x, y, z, rot: rot || 0, v: 0, data: {} };
    this.structures.push(s);
    this.spawn(s);
    return s;
  }

  spawn(s) {
    const g = this.game;
    const bp = BLUEPRINTS[s.type];
    if (!bp) return;
    const { group, builder } = this.buildGroup(s.type, s.v || 0);
    group.position.set(s.x, s.y, s.z);
    group.rotation.y = s.rot;
    group.userData.structureId = s.id;
    this.root.add(group);
    this.meshes.set(s.id, group);
    const owner = 'struct:' + s.id;
    registerColliders(g.collision, owner, builder.cols, s.x, s.y, s.z, s.rot);
    if (bp.farm) this.setupFarm(s, group);
    const st = bp.station;
    if (st || bp.bed || bp.portal || bp.farm || bp.shaft) {
      g.interactions.add({
        id: owner, owner, x: s.x, y: s.y, z: s.z, r: (bp.radius || 1.5) + 1.6, icon: bp.icon,
        get label() { return Building.labelFor(g, s); },
        action: () => this.interact(s),
      });
    }
  }

  static labelFor(g, s) {
    const bp = BLUEPRINTS[s.type];
    if (bp.farm) {
      const st = g.building.farmStage(s);
      if (st < 0) return 'Plant Seeds';
      if (st >= 1) return 'Harvest Wheat';
      return `Growing… ${Math.round(st * 100)}%`;
    }
    if (bp.shaft) return s.y < -1000 ? 'Climb to the Surface' : 'Descend into the Deep';
    if (bp.bed) return g.isNight() ? 'Sleep until morning' : 'Set respawn point';
    if (bp.portal) return 'Use Portal Stone';
    if (s.type === 'campfire') return 'Rest at campfire (craft / set respawn)';
    return `Use ${bp.name}`;
  }

  interact(s) {
    const g = this.game;
    const bp = BLUEPRINTS[s.type];
    if (bp.shaft) {
      if (s.y < -1000) g.exitDeep(s.x, s.z);
      else g.enterDeep(s.x, s.z);
      return;
    }
    if (bp.farm) {
      const st = this.farmStage(s);
      if (st < 0) {
        if (!g.inventory.remove('seeds', 1)) { g.ui.toast('You need seeds to plant.', 'warn'); return; }
        s.data.planted = g.worldHours;
        g.audio.play('plant');
        g.ui.toast('Seeds planted. Wheat will be ready in about 6 in-game hours.', 'info');
      } else if (st >= 1) {
        s.data.planted = null;
        const rng = new RNG(s.id * 31 + Math.floor(g.worldHours));
        g.inventory.add('wheat', rng.int(3, 5));
        g.inventory.add('seeds', rng.int(1, 2));
        g.audio.play('gather');
        g.progression.stats.cropsHarvested++;
        g.progression.flags.harvested = true;
      } else g.ui.toast('The crop is still growing.', 'info');
      this.updateFarmMesh(s);
      return;
    }
    if (bp.bed) {
      g.setSpawnPoint(s.x, s.y + 0.7, s.z + 1.5, 'bed');
      if (g.isNight()) g.sleep();
      return;
    }
    if (bp.portal) { g.ui.showPortals(s); return; }
    if (s.type === 'campfire') g.setSpawnPoint(s.x + 1.6, s.y, s.z, 'campfire');
    g.ui.openPanel('inventory', 'crafting');
  }

  setupFarm(s, group) {
    const crop = new THREE.Group();
    const geo = this.cropGeo || (this.cropGeo = U.mergeParts([
      P(G.cone(0.16, 0.9, 4), 0x6fbf3a, { y: 0.45, top: 0xd9b440 }),
      P(G.box(0.12, 0.25, 0.12), 0xe8c050, { y: 0.95 }),
    ]));
    const inst = new THREE.InstancedMesh(geo, MATS.veg, 24);
    const d = new THREE.Object3D();
    let k = 0;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      d.position.set(-1.5 + c * 0.6, 0.25, -1.5 + r);
      d.updateMatrix();
      inst.setMatrixAt(k++, d.matrix);
    }
    crop.add(inst);
    group.add(crop);
    group.userData.crop = crop;
    this.updateFarmMesh(s);
  }

  farmStage(s) {
    if (s.data.planted === null || s.data.planted === undefined) return -1;
    return U.clamp((this.game.worldHours - s.data.planted) / 6, 0, 1);
  }

  updateFarmMesh(s) {
    const group = this.meshes.get(s.id);
    if (!group || !group.userData.crop) return;
    const st = this.farmStage(s);
    const crop = group.userData.crop;
    crop.visible = st >= 0;
    const k = Math.max(0.05, st);
    crop.scale.set(1, k, 1);
  }

  updateFarms() {
    this.farmTimer = (this.farmTimer || 0) - 1 / 60;
    if (this.farmTimer > 0) return;
    this.farmTimer = 1;
    for (const s of this.structures) if (BLUEPRINTS[s.type] && BLUEPRINTS[s.type].farm) this.updateFarmMesh(s);
  }

  removeAt() {
    const g = this.game;
    if (!this.active) return;
    const cam = g.camera;
    const dir = new THREE.Vector3();
    cam.getWorldDirection(dir);
    this.raycaster.set(cam.position, dir);
    this.raycaster.far = 25;
    const hits = this.raycaster.intersectObjects(Array.from(this.meshes.values()), true);
    if (!hits.length) { g.ui.toast('Aim at one of your structures to deconstruct it.', 'info'); return; }
    let o = hits[0].object;
    while (o && o.userData.structureId === undefined) o = o.parent;
    if (!o) return;
    const id = o.userData.structureId;
    const s = this.structures.find((x) => x.id === id);
    if (!s) return;
    this.despawn(s);
    this.structures = this.structures.filter((x) => x !== s);
    for (const [item, n] of BLUEPRINTS[s.type].cost) { const r = Math.floor(n / 2); if (r > 0) g.inventory.add(item, r); }
    g.audio.play('chop');
    g.ui.toast(`Deconstructed ${BLUEPRINTS[s.type].name} (50% refunded)`, 'info');
  }

  despawn(s) {
    const g = this.game;
    const group = this.meshes.get(s.id);
    if (group) {
      this.root.remove(group);
      group.traverse((o) => { if (o.isMesh && o.geometry && o.geometry !== this.cropGeo) o.geometry.dispose(); if (o.isInstancedMesh && o.dispose) o.dispose(); });
    }
    this.meshes.delete(s.id);
    g.collision.removeOwner('struct:' + s.id);
    g.interactions.removeOwner('struct:' + s.id);
  }

  nearStation(type, r) {
    const pl = this.game.player.pos;
    const R = r || 7;
    const ok = STATION_MATCH[type] || [type];
    for (const s of this.structures) {
      if (ok.includes(s.type) && U.dist2(pl.x, pl.z, s.x, s.z) < R * R && Math.abs(pl.y - s.y) < 6) return true;
    }
    return false;
  }

  near(type, x, z, r) {
    for (const s of this.structures) if (s.type === type && U.dist2(x, z, s.x, s.z) < r * r) return s;
    return null;
  }

  portals() { return this.structures.filter((s) => s.type === 'portal_stone'); }
  beacons() { return this.structures.filter((s) => s.type === 'beacon'); }

  serialize() { return { next: this.nextId, list: this.structures.map((s) => ({ id: s.id, type: s.type, x: +s.x.toFixed(2), y: +s.y.toFixed(2), z: +s.z.toFixed(2), rot: +s.rot.toFixed(3), v: s.v, data: s.data })) }; }

  restore(d) {
    this.clear();
    if (!d) return;
    this.nextId = d.next || 1;
    for (const s of d.list || []) {
      if (!BLUEPRINTS[s.type]) continue;
      s.data = s.data || {};
      this.structures.push(s);
      this.spawn(s);
      this.nextId = Math.max(this.nextId, s.id + 1);
    }
  }

  clear() {
    for (const s of this.structures) this.despawn(s);
    this.structures = [];
    this.toggle(false);
  }

  dispose() {
    this.clear();
    this.game.scene.remove(this.root);
  }
}
