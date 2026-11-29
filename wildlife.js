'use strict';
/* =========================================================================
 * wildlife.js — Creatures of Aetherwild.  Procedural creature models
 * (quadrupeds, bipeds, bugs, bats, wraiths...), AI behaviours (graze,
 * wander, flee, stalk, attack, boss attack patterns), villagers, and the
 * ambient life systems: bird flocks, butterflies, fish and fireflies.
 * ========================================================================= */

const SPECIES = {
  deer:      { name: 'Deer', icon: '🦌', type: 'passive', model: 'quad', p: { len: 1.5, h: 0.95, w: 0.45, bh: 0.6, color: 0xa86b3c, color2: 0xf0e0c8, head: 0.24, neck: 0.5, ears: 'deer', tail: 'short', antlers: true, snout: 0.26 }, speed: 2.2, run: 10, hp: 30, flee: 22, drops: [['meat', 1, 2], ['hide', 1, 2]] },
  rabbit:    { name: 'Rabbit', icon: '🐇', type: 'passive', model: 'quad', p: { len: 0.45, h: 0.14, w: 0.3, bh: 0.32, color: 0xc8b49a, color2: 0xf6f0e6, head: 0.15, neck: 0.05, ears: 'long', tail: 'puff', snout: 0.06 }, speed: 1.5, run: 8.5, hp: 8, flee: 14, hop: true, drops: [['meat', 1, 1], ['hide', 0, 1]] },
  sheep:     { name: 'Sheep', icon: '🐑', type: 'passive', model: 'quad', p: { len: 1.1, h: 0.5, w: 0.75, bh: 0.7, color: 0xf4f1ea, color2: 0xe8e2d8, legColor: 0x2a2622, headColor: 0x2a2622, head: 0.2, neck: 0.1, ears: 'side', tail: 'short', fluffy: true, snout: 0.14 }, speed: 1.2, run: 5, hp: 20, flee: 9, drops: [['meat', 1, 2], ['fiber', 2, 4]] },
  fox:       { name: 'Red Fox', icon: '🦊', type: 'passive', model: 'quad', p: { len: 0.9, h: 0.38, w: 0.3, bh: 0.32, color: 0xd9662a, color2: 0xfaf0e4, legColor: 0x3a2618, head: 0.18, neck: 0.12, ears: 'pointy', tail: 'bushy', snout: 0.2 }, speed: 2.2, run: 9.5, hp: 15, flee: 16, drops: [['hide', 1, 1]] },
  wolf:      { name: 'Grey Wolf', icon: '🐺', type: 'hostile', model: 'quad', p: { len: 1.3, h: 0.62, w: 0.42, bh: 0.5, color: 0x7a7a80, color2: 0xd8d8d8, head: 0.24, neck: 0.18, ears: 'pointy', tail: 'bushy', snout: 0.26 }, speed: 2.4, run: 8.2, hp: 36, dmg: 8, aggro: 18, nightAggro: 30, drops: [['meat', 1, 2], ['hide', 1, 2]] },
  bear:      { name: 'Brown Bear', icon: '🐻', type: 'neutral', model: 'quad', p: { len: 1.9, h: 0.78, w: 1.0, bh: 1.0, color: 0x5a3c24, color2: 0x4a3018, head: 0.36, neck: 0.15, ears: 'round', tail: 'short', snout: 0.22 }, speed: 1.6, run: 7, hp: 85, dmg: 16, aggro: 9, drops: [['meat', 2, 4], ['hide', 2, 3]] },
  boar:      { name: 'Wild Boar', icon: '🐗', type: 'neutral', model: 'quad', p: { len: 1.15, h: 0.42, w: 0.58, bh: 0.58, color: 0x5a4434, color2: 0x3a2c22, head: 0.26, neck: 0.05, ears: 'pointy', tail: 'short', snout: 0.24, tusks: true }, speed: 1.8, run: 8, hp: 30, dmg: 7, aggro: 6, drops: [['meat', 1, 3], ['hide', 1, 1]] },
  turtle:    { name: 'Sea Turtle', icon: '🐢', type: 'passive', model: 'turtle', p: { color: 0x6f9a4a, shell: 0x7a5a32 }, speed: 0.6, run: 1.4, hp: 20, flee: 4, drops: [['shell', 1, 2]] },
  penguin:   { name: 'Penguin', icon: '🐧', type: 'passive', model: 'penguin', p: {}, speed: 0.9, run: 2.6, hp: 12, flee: 8, drops: [['feather', 1, 2]] },
  frog:      { name: 'Marsh Frog', icon: '🐸', type: 'passive', model: 'frog', p: { color: 0x4fae3a }, speed: 0.8, run: 4, hp: 5, flee: 6, hop: true, swim: true, drops: [] },
  monkey:    { name: 'Canopy Monkey', icon: '🐒', type: 'passive', model: 'biped', p: { scale: 0.55, body: 0x8a5a3a, legs: 0x7a4a2a, skin: 0xe0b890, tail: true, headScale: 1.2 }, speed: 2.2, run: 7.5, hp: 15, flee: 12, drops: [['berries', 1, 2]] },
  lizard:    { name: 'Sand Lizard', icon: '🦎', type: 'passive', model: 'quad', p: { len: 0.8, h: 0.1, w: 0.22, bh: 0.14, color: 0xc0a050, color2: 0xd8c070, head: 0.11, neck: 0, ears: 'none', tail: 'long', snout: 0.14 }, speed: 2, run: 9, hp: 8, flee: 10, drops: [] },
  glimmerstag: { name: 'Glimmerstag', icon: '✨', type: 'passive', model: 'quad', p: { len: 1.6, h: 1.05, w: 0.45, bh: 0.62, color: 0xbfe8ff, color2: 0xffffff, head: 0.25, neck: 0.55, ears: 'deer', tail: 'short', antlers: true, glowAntlers: 0x7af5ff, snout: 0.26, glowSpots: 0xff9be6 }, speed: 2.4, run: 11, hp: 40, flee: 26, drops: [['fae_dust', 1, 3]] },
  shroomling: { name: 'Shroomling', icon: '🍄', type: 'passive', model: 'shroomling', p: {}, speed: 1.1, run: 4, hp: 12, flee: 8, drops: [['mushroom', 1, 2], ['spore_dust', 0, 1]] },
  yeti:      { name: 'Yeti', icon: '❄️', type: 'neutral', model: 'biped', p: { scale: 1.6, body: 0xeef2f5, legs: 0xdfe6ec, skin: 0x8aa0b8, furry: true }, speed: 1.8, run: 6.5, hp: 130, dmg: 20, aggro: 9, drops: [['hide', 3, 5], ['frost_essence', 1, 2]] },
  bog_lurker:{ name: 'Bog Lurker', icon: '🐊', type: 'hostile', model: 'quad', p: { len: 2.3, h: 0.24, w: 0.62, bh: 0.4, color: 0x4a5a32, color2: 0x7a8a5a, head: 0.3, neck: 0, ears: 'none', tail: 'long', snout: 0.65 }, speed: 1.3, run: 6, hp: 55, dmg: 12, aggro: 12, swim: true, drops: [['hide', 2, 3], ['meat', 1, 2]] },
  ember_salamander: { name: 'Ember Salamander', icon: '🔥', type: 'hostile', model: 'quad', p: { len: 1.2, h: 0.2, w: 0.36, bh: 0.26, color: 0x2a1a1a, color2: 0x4a2a1a, head: 0.16, neck: 0, ears: 'none', tail: 'long', snout: 0.16, glowSpots: 0xff6a1a }, speed: 1.8, run: 7, hp: 32, dmg: 10, aggro: 14, drops: [['ember_stone', 1, 1]] },
  crystal_mite: { name: 'Crystal Mite', icon: '🕷️', type: 'hostile', model: 'bug', p: { color: 0x5a5f80, crystal: 0x8ae8ff, size: 0.9 }, speed: 1.8, run: 7, hp: 26, dmg: 8, aggro: 14, drops: [['crystal_shard', 1, 2]] },
  cave_bat:  { name: 'Cave Bat', icon: '🦇', type: 'hostile', model: 'bat', p: { color: 0x3a3038 }, speed: 3, run: 7.5, hp: 10, dmg: 5, aggro: 15, flyer: true, drops: [] },
  barrow_wight: { name: 'Barrow Wight', icon: '💀', type: 'hostile', model: 'biped', p: { scale: 1.05, body: 0x4a4a52, legs: 0x3a3a40, skin: 0xc8d0d8, eyes: 0x7ff3ff, armor: true }, speed: 1.8, run: 5.2, hp: 42, dmg: 10, aggro: 18, drops: [['relic_fragment', 0, 1], ['gold_coin', 1, 4]] },
  rockback_beetle: { name: 'Rockback Beetle', icon: '🪲', type: 'neutral', model: 'bug', p: { color: 0x5a4a3a, crystal: 0x8a7a6a, size: 1.25, noGlow: true }, speed: 1.4, run: 5, hp: 36, dmg: 9, aggro: 5, drops: [['iron_ore', 1, 2], ['stone', 1, 2]] },
  songbird:  { name: 'Songbird', icon: '🐦', ambient: true },
  seagull:   { name: 'Seagull', icon: '🕊️', ambient: true },
  butterfly: { name: 'Butterfly', icon: '🦋', ambient: true },
  fish:      { name: 'River Fish', icon: '🐟', ambient: true },
  firefly:   { name: 'Firefly', icon: '✨', ambient: true },
  treant:    { name: 'Ancient Treant', icon: '🌳', type: 'boss', model: 'biped', p: { scale: 3.2, body: 0x5e4630, legs: 0x4e3a28, skin: 0x6e5238, leaves: 0x4f9a36, eyes: 0xffd75a }, speed: 2.2, run: 4.5, hp: 420, dmg: 18, aggro: 26, attacks: ['slam', 'thorns'], artifact: 'verdant_seed', drops: [['wood', 10, 15], ['seeds', 3, 5]] },
  crystal_colossus: { name: 'Crystal Colossus', icon: '💎', type: 'boss', model: 'biped', p: { scale: 2.8, body: 0x6b6f90, legs: 0x5a5e7a, skin: 0x7d82a8, crystals: 0x8ae8ff, eyes: 0xff8fe6 }, speed: 2, run: 4.2, hp: 480, dmg: 20, aggro: 24, attacks: ['slam', 'shards'], artifact: 'heart_of_mountain', drops: [['crystal_shard', 6, 10], ['prismatic_crystal', 1, 3]] },
  magma_titan: { name: 'Magma Titan', icon: '🌋', type: 'boss', model: 'biped', p: { scale: 3.4, body: 0x2a1a1a, legs: 0x221414, skin: 0x3a2020, lava: 0xff6a1a, eyes: 0xffd75a }, speed: 2, run: 4.6, hp: 560, dmg: 22, aggro: 30, attacks: ['slam', 'fireball'], artifact: 'ember_heart', drops: [['obsidian', 4, 7], ['ember_stone', 3, 5]] },
  frost_wraith: { name: 'Frost Wraith', icon: '👻', type: 'boss', model: 'wraith', p: { robe: 0xbfe0f5, glow: 0x9fe8ff }, speed: 2.6, run: 5.5, hp: 360, dmg: 16, aggro: 28, flyer: true, attacks: ['shards', 'slam'], artifact: 'frostbound_lantern', drops: [['frost_essence', 4, 7]] },
  barrow_king: { name: 'The Barrow King', icon: '👑', type: 'boss', model: 'biped', p: { scale: 2.2, body: 0x3a3a44, legs: 0x2a2a30, skin: 0xd8dce0, eyes: 0x7ff3ff, armor: true, crown: 0xe8c050 }, speed: 2, run: 5, hp: 450, dmg: 22, aggro: 22, attacks: ['slam', 'summon'], artifact: 'barrow_sigil', drops: [['gold_coin', 30, 60], ['relic_fragment', 2, 4]] },
  starwarden: { name: 'The Starwarden', icon: '🌠', type: 'boss', model: 'wraith', p: { robe: 0x2a2f6a, glow: 0xfff2a0, stars: true }, speed: 2.4, run: 5, hp: 500, dmg: 18, aggro: 30, flyer: true, attacks: ['starbolt', 'slam'], artifact: null, drops: [['star_fragment', 2, 3], ['gold_coin', 25, 40], ['aether_shard', 2, 4]] },
  villager:  { name: 'Villager', icon: '🧑', type: 'npc', model: 'biped', p: { scale: 0.95, body: 0x4a7ab5, legs: 0x5a4a3a, skin: 0xf0c8a0, hair: 0x5a3a22 }, speed: 1.1, run: 2, hp: 1000 },
};

const JOURNAL_CREATURES = Object.keys(SPECIES).filter((k) => SPECIES[k].type !== 'boss' && SPECIES[k].type !== 'npc');
const BOSS_IDS = Object.keys(SPECIES).filter((k) => SPECIES[k].type === 'boss');
for (const id of Object.keys(SPECIES)) SPECIES[id].id = id;

/* ---------------------------------------------------------- model geometry */
const CREATURE_GEO = new Map();

function legGeo(w, len, color, foot) {
  const parts = [P(G.box(w, len, w), color, { y: -len / 2, vary: 0.05 })];
  if (foot) parts.push(P(G.box(w * 1.15, w * 0.6, w * 1.3), foot, { y: -len + w * 0.3, z: w * 0.1 }));
  return U.mergeParts(parts);
}

function quadGeo(sp) {
  const p = sp.p;
  const L = p.len, Wd = p.w, BH = p.bh;
  const body = [], glow = [], head = [];
  body.push(P(G.sphere(0.5, 10, 8), p.color, { sx: Wd, sy: BH, sz: L, y: BH * 0.5, vary: 0.05 }));
  body.push(P(G.sphere(0.5, 8, 6), p.color2, { sx: Wd * 0.82, sy: BH * 0.62, sz: L * 0.8, y: BH * 0.32 }));
  if (p.fluffy) {
    for (let i = 0; i < 10; i++) {
      const a = i * 0.63;
      body.push(P(G.ico(Wd * 0.32, 0), p.color, { x: Math.cos(a) * Wd * 0.35, y: BH * 0.55 + Math.sin(i * 1.7) * BH * 0.25, z: Math.sin(a) * L * 0.3, jitter: 0.03 }));
    }
  }
  const tailZ = -L * 0.48;
  if (p.tail === 'short') body.push(P(G.sphere(Wd * 0.15, 6, 4), p.color, { y: BH * 0.65, z: tailZ }));
  else if (p.tail === 'puff') body.push(P(G.sphere(Wd * 0.28, 6, 4), 0xffffff, { y: BH * 0.6, z: tailZ }));
  else if (p.tail === 'bushy') {
    body.push(P(G.cone(Wd * 0.32, L * 0.6, 7), p.color, { y: BH * 0.5, z: tailZ - L * 0.22, rx: -Math.PI / 2 - 0.4 }));
    body.push(P(G.sphere(Wd * 0.14, 6, 4), 0xffffff, { y: BH * 0.32, z: tailZ - L * 0.48 }));
  } else if (p.tail === 'long') body.push(P(G.cone(Wd * 0.3, L * 0.9, 6), p.color, { y: BH * 0.35, z: tailZ - L * 0.4, rx: -Math.PI / 2 }));
  if (p.neck > 0.05) body.push(P(G.cyl(Wd * 0.18, Wd * 0.25, p.neck + BH * 0.3, 7), p.color, { y: BH * 0.75 + p.neck * 0.35, z: L * 0.42, rx: 0.5 }));
  if (p.glowSpots) for (let i = 0; i < 8; i++) glow.push(P(G.sphere(Wd * 0.08, 5, 4), p.glowSpots, { x: (i % 2 ? 1 : -1) * Wd * 0.42, y: BH * 0.65, z: -L * 0.35 + i * L * 0.09 }));
  // Head (local to neck pivot, facing +z).
  const hr = p.head, hc = p.headColor || p.color;
  head.push(P(G.sphere(hr, 8, 6), hc, { z: hr * 0.4, vary: 0.04 }));
  if (p.snout > 0) head.push(P(G.box(hr * 0.9, hr * 0.8, p.snout), hc, { z: hr + p.snout / 2 - hr * 0.1, y: -hr * 0.2 }));
  if (p.snout > 0) head.push(P(G.sphere(hr * 0.18, 5, 4), 0x1a1414, { z: hr + p.snout - hr * 0.05, y: -hr * 0.05 }));
  for (const s of [-1, 1]) head.push(P(G.sphere(hr * 0.13, 5, 4), 0x111111, { x: s * hr * 0.6, y: hr * 0.25, z: hr * 0.75, vary: 0 }));
  for (const s of [-1, 1]) {
    if (p.ears === 'deer') head.push(P(G.cone(hr * 0.3, hr * 0.9, 5), hc, { x: s * hr * 0.7, y: hr * 0.6, rz: -s * 1.0 }));
    else if (p.ears === 'pointy') head.push(P(G.cone(hr * 0.28, hr * 0.8, 4), hc, { x: s * hr * 0.5, y: hr * 0.9, rz: -s * 0.25 }));
    else if (p.ears === 'round') head.push(P(G.sphere(hr * 0.28, 6, 4), hc, { x: s * hr * 0.65, y: hr * 0.75 }));
    else if (p.ears === 'long') head.push(P(G.box(hr * 0.35, hr * 2.0, hr * 0.15), p.color, { x: s * hr * 0.35, y: hr * 1.5, rz: -s * 0.15 }));
    else if (p.ears === 'side') head.push(P(G.box(hr * 0.9, hr * 0.25, hr * 0.4), hc, { x: s * hr * 1.0, y: hr * 0.2 }));
    if (p.antlers) {
      const target = p.glowAntlers ? glow : head;
      const ac = p.glowAntlers || 0xc9b088;
      const ab = p.glowAntlers ? glow : head;
      target.push(P(G.cyl(0.03, 0.045, 0.7, 4), ac, { x: s * hr * 0.4, y: hr + 0.3, rz: -s * 0.35 }));
      ab.push(P(G.cyl(0.025, 0.035, 0.35, 4), ac, { x: s * (hr * 0.4 + 0.22), y: hr + 0.5, z: 0.1, rz: -s * 1.1 }));
      ab.push(P(G.cyl(0.02, 0.03, 0.3, 4), ac, { x: s * (hr * 0.4 + 0.12), y: hr + 0.7, z: -0.05, rz: s * 0.4 }));
    }
    if (p.tusks) head.push(P(G.cone(0.03, 0.14, 4), 0xf4f0e0, { x: s * hr * 0.4, y: -hr * 0.3, z: hr + p.snout * 0.8, rx: -0.6 }));
  }
  const legW = Math.max(0.06, Wd * 0.22), legLen = p.h + BH * 0.15;
  return {
    body: U.mergeParts(body), glow: glow.length ? U.mergeParts(glow) : null, head: U.mergeParts(head),
    leg: legGeo(legW, legLen, p.legColor || p.color, 0x2a2018),
    headPos: [0, BH * 0.75 + p.neck * 0.7, L * 0.48 + p.neck * 0.25],
    legPos: [[Wd * 0.3, BH * 0.15, L * 0.3], [-Wd * 0.3, BH * 0.15, L * 0.3], [Wd * 0.3, BH * 0.15, -L * 0.3], [-Wd * 0.3, BH * 0.15, -L * 0.3]],
    bodyY: p.h,
  };
}

function bipedGeo(sp) {
  const p = sp.p, s = p.scale || 1;
  const body = [], glow = [], head = [];
  const torsoW = 0.5 * s, torsoH = 0.72 * s, torsoD = 0.3 * s;
  body.push(P(G.box(torsoW, torsoH, torsoD), p.body, { y: torsoH / 2, vary: 0.06 }));
  body.push(P(G.box(torsoW * 1.04, 0.1 * s, torsoD * 1.04), p.legs, { y: 0.05 * s }));
  if (p.furry) for (let i = 0; i < 8; i++) body.push(P(G.ico(0.14 * s, 0), p.body, { x: (i % 3 - 1) * 0.18 * s, y: (0.2 + (i % 4) * 0.15) * s, z: (i % 2 ? 1 : -1) * 0.13 * s, jitter: 0.02 * s }));
  if (p.tail) body.push(P(G.cyl(0.03 * s, 0.05 * s, 0.9 * s, 4), p.body, { y: 0.1 * s, z: -0.35 * s, rx: -1.0 }));
  if (p.armor) {
    body.push(P(G.box(torsoW * 1.1, torsoH * 0.5, torsoD * 1.15), 0x6a6a74, { y: torsoH * 0.7 }));
    for (const sx of [-1, 1]) body.push(P(G.sphere(0.14 * s, 6, 4), 0x7a7a84, { x: sx * torsoW * 0.55, y: torsoH * 0.95, sy: 0.7 }));
  }
  if (p.leaves) for (let i = 0; i < 6; i++) body.push(P(G.ico(0.18 * s, 0), p.leaves, { x: (i % 2 ? 1 : -1) * torsoW * 0.55, y: torsoH * (0.6 + (i % 3) * 0.15), z: (i % 3 - 1) * 0.1 * s, jitter: 0.03 * s }));
  if (p.crystals) for (let i = 0; i < 7; i++) glow.push(P(G.oct(0.12 * s), p.crystals, { x: (i % 3 - 1) * 0.16 * s, y: torsoH * (0.5 + (i % 3) * 0.2), z: -torsoD * 0.6, sy: 2.2, rx: -0.5 }));
  if (p.lava) for (let i = 0; i < 6; i++) glow.push(P(G.box(0.05 * s, torsoH * 0.6, 0.02 * s), p.lava, { x: (i - 2.5) * 0.08 * s, y: torsoH * 0.5, z: torsoD * 0.51, rz: (i % 2 ? 0.3 : -0.3) }));
  const hr = 0.24 * s * (p.headScale || 1);
  head.push(P(G.sphere(hr, 10, 8), p.skin, { y: hr * 0.9, vary: 0.03 }));
  if (p.hair) head.push(P(G.hemi(hr * 1.06, 10), p.hair, { y: hr * 0.95, sy: 0.85 }));
  const eyeCol = p.eyes || 0x1a1410;
  const eyeTarget = p.eyes ? glow : head;
  for (const sx of [-1, 1]) eyeTarget.push(P(G.box(hr * 0.2, hr * 0.22, hr * 0.06), eyeCol, { x: sx * hr * 0.38, y: hr * 1.0, z: hr * 0.92, vary: 0 }));
  if (p.leaves) for (let i = 0; i < 6; i++) head.push(P(G.ico(hr * 0.55, 0), p.leaves, { x: Math.cos(i) * hr * 0.6, y: hr * 1.8, z: Math.sin(i) * hr * 0.6, jitter: hr * 0.1 }));
  if (p.crystals) for (let i = 0; i < 3; i++) glow.push(P(G.oct(hr * 0.3), p.crystals, { x: (i - 1) * hr * 0.5, y: hr * 2.0, sy: 2.4 }));
  if (p.crown) for (let i = 0; i < 6; i++) head.push(P(G.cone(hr * 0.15, hr * 0.5, 4), p.crown, { x: Math.cos(i * 1.05) * hr * 0.75, y: hr * 1.85, z: Math.sin(i * 1.05) * hr * 0.75 }));
  if (p.furry) head.push(P(G.sphere(hr * 1.1, 8, 6), p.body, { y: hr * 1.05, z: -hr * 0.15, sy: 0.9 }));
  const armW = 0.13 * s, armL = 0.68 * s * (p.tail ? 1.2 : 1);
  const arm = U.mergeParts([P(G.box(armW, armL, armW), p.body, { y: -armL / 2 }), P(G.sphere(armW * 0.7, 6, 4), p.skin, { y: -armL })]);
  const legL = 0.9 * s;
  return {
    body: U.mergeParts(body), glow: glow.length ? U.mergeParts(glow) : null, head: U.mergeParts(head),
    arm, leg: legGeo(0.16 * s, legL, p.legs, 0x2a2018),
    headPos: [0, torsoH, 0],
    armPos: [[torsoW / 2 + armW / 2, torsoH - 0.06 * s, 0], [-(torsoW / 2 + armW / 2), torsoH - 0.06 * s, 0]],
    legPos: [[0.13 * s, 0, 0], [-0.13 * s, 0, 0]],
    bodyY: legL,
  };
}

function specialGeo(sp) {
  const p = sp.p;
  const body = [], glow = [], head = [];
  const out = { legPos: [], bodyY: 0, headPos: [0, 0, 0] };
  if (sp.model === 'turtle') {
    body.push(P(G.hemi(0.5, 10), p.shell, { sy: 0.6, sz: 1.2, y: 0.12, vary: 0.1 }));
    body.push(P(G.cyl(0.5, 0.5, 0.08, 10), p.color, { y: 0.12, sz: 1.2 }));
    head.push(P(G.sphere(0.14, 6, 5), p.color, { z: 0.1 }));
    for (const s of [-1, 1]) head.push(P(G.sphere(0.03, 4, 3), 0x111111, { x: s * 0.08, y: 0.05, z: 0.2 }));
    out.headPos = [0, 0.16, 0.62];
    out.leg = legGeo(0.12, 0.12, p.color, null);
    out.legPos = [[0.32, 0.12, 0.35], [-0.32, 0.12, 0.35], [0.32, 0.12, -0.35], [-0.32, 0.12, -0.35]];
  } else if (sp.model === 'penguin') {
    body.push(P(G.sphere(0.3, 10, 8), 0x1f2228, { sy: 1.5, y: 0.45 }));
    body.push(P(G.sphere(0.25, 10, 8), 0xf6f6f2, { sy: 1.35, y: 0.42, z: 0.08 }));
    head.push(P(G.sphere(0.2, 8, 6), 0x1f2228, { y: 0.1 }));
    head.push(P(G.cone(0.06, 0.16, 5), 0xf0a020, { z: 0.22, y: 0.06, rx: Math.PI / 2 }));
    for (const s of [-1, 1]) head.push(P(G.sphere(0.03, 4, 3), 0xffffff, { x: s * 0.09, y: 0.14, z: 0.15 }));
    out.headPos = [0, 0.85, 0];
    out.arm = U.mergeParts([P(G.box(0.06, 0.38, 0.16), 0x1f2228, { y: -0.19 })]);
    out.armPos = [[0.3, 0.7, 0], [-0.3, 0.7, 0]];
    out.leg = legGeo(0.08, 0.06, 0xf0a020, 0xf0a020);
    out.legPos = [[0.1, 0.06, 0.05], [-0.1, 0.06, 0.05]];
  } else if (sp.model === 'frog') {
    body.push(P(G.sphere(0.2, 8, 6), p.color, { sy: 0.7, sz: 1.2, y: 0.14 }));
    body.push(P(G.sphere(0.16, 8, 6), 0xe8e8a0, { sy: 0.5, y: 0.1, z: 0.05 }));
    for (const s of [-1, 1]) {
      body.push(P(G.sphere(0.07, 6, 4), p.color, { x: s * 0.1, y: 0.26, z: 0.14 }));
      body.push(P(G.sphere(0.04, 5, 4), 0x111111, { x: s * 0.12, y: 0.29, z: 0.18 }));
      body.push(P(G.box(0.08, 0.06, 0.28), p.color, { x: s * 0.2, y: 0.06, z: -0.12 }));
    }
    head.push(P(G.sphere(0.01, 3, 2), p.color, {}));
    out.leg = legGeo(0.05, 0.1, p.color, null);
    out.legPos = [[0.12, 0.1, 0.15], [-0.12, 0.1, 0.15]];
  } else if (sp.model === 'shroomling') {
    body.push(P(G.cyl(0.14, 0.18, 0.4, 8), 0xf1e8d6, { y: 0.35 }));
    for (const s of [-1, 1]) body.push(P(G.box(0.05, 0.07, 0.03), 0x1a1410, { x: s * 0.06, y: 0.45, z: 0.15 }));
    head.push(P(G.hemi(0.36, 10), 0xd8352e, { sy: 0.65 }));
    for (let i = 0; i < 5; i++) head.push(P(G.sphere(0.05, 4, 3), 0xffffff, { x: Math.cos(i * 1.3) * 0.22, y: 0.14, z: Math.sin(i * 1.3) * 0.22 }));
    out.headPos = [0, 0.55, 0];
    out.leg = legGeo(0.07, 0.15, 0xe8dcc6, null);
    out.legPos = [[0.07, 0.15, 0], [-0.07, 0.15, 0]];
    out.bodyY = 0;
  } else if (sp.model === 'bug') {
    const s = p.size;
    body.push(P(G.sphere(0.45 * s, 10, 6), p.color, { sy: 0.45, sz: 1.3, y: 0.3 * s, vary: 0.08 }));
    head.push(P(G.sphere(0.22 * s, 8, 6), p.color, { sy: 0.7 }));
    for (const x of [-1, 1]) head.push(P(G.sphere(0.05 * s, 4, 3), 0xff3030, { x: x * 0.1 * s, y: 0.06 * s, z: 0.18 * s }));
    const crystalTarget = p.noGlow ? body : glow;
    for (let i = 0; i < 5; i++) crystalTarget.push(P(G.oct(0.1 * s), p.crystal, { x: (i % 2 ? 1 : -1) * 0.12 * s, y: 0.48 * s, z: (i - 2) * 0.14 * s, sy: 2, rx: -0.3 }));
    out.headPos = [0, 0.3 * s, 0.62 * s];
    out.leg = U.mergeParts([P(G.box(0.05 * s, 0.45 * s, 0.05 * s), p.color, { y: -0.2 * s })]);
    for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) out.legPos.push([sx * 0.38 * s, 0.32 * s, (i - 1) * 0.3 * s, sx]);
  } else if (sp.model === 'bat') {
    body.push(P(G.sphere(0.16, 8, 6), p.color, { sy: 1.2 }));
    for (const s of [-1, 1]) body.push(P(G.cone(0.05, 0.14, 4), p.color, { x: s * 0.07, y: 0.2 }));
    for (const s of [-1, 1]) glow.push(P(G.sphere(0.025, 4, 3), 0xff4040, { x: s * 0.06, y: 0.08, z: 0.13 }));
    head.push(P(G.sphere(0.01, 3, 2), p.color, {}));
    out.wing = U.mergeParts([P(G.box(0.5, 0.02, 0.3).translate(0.25, 0, 0), p.color, {})]);
    out.bodyY = 0;
  } else if (sp.model === 'wraith') {
    body.push(P(G.cone(0.9, 2.6, 10), p.robe, { y: -0.2, rx: Math.PI, vary: 0.08 }));
    body.push(P(G.cone(0.6, 1.6, 10), p.robe, { y: 1.6, vary: 0.06 }));
    head.push(P(G.sphere(0.42, 10, 8), p.robe, { y: 0.2 }));
    head.push(P(G.sphere(0.34, 10, 8), 0x0a0c14, { y: 0.18, z: 0.12 }));
    for (const s of [-1, 1]) glow.push(P(G.sphere(0.07, 5, 4), p.glow, { x: s * 0.13, y: 2.5, z: 0.42 }));
    for (let i = 0; i < 8; i++) glow.push(P(G.oct(0.16), p.glow, { x: Math.cos(i * 0.785) * 1.4, y: 1.0 + Math.sin(i * 2) * 0.4, z: Math.sin(i * 0.785) * 1.4, sy: 2 }));
    if (p.stars) for (let i = 0; i < 10; i++) glow.push(P(G.ico(0.07, 0), 0xffffff, { x: Math.cos(i) * 0.6, y: -0.5 + i * 0.2, z: Math.sin(i) * 0.6 + 0.3 }));
    out.headPos = [0, 2.3, 0];
    out.arm = U.mergeParts([P(G.cone(0.14, 1.2, 6), p.robe, { y: -0.6, rx: Math.PI })]);
    out.armPos = [[0.55, 1.9, 0], [-0.55, 1.9, 0]];
    out.bodyY = 1.4;
  }
  out.body = U.mergeParts(body);
  out.glow = glow.length ? U.mergeParts(glow) : null;
  out.head = U.mergeParts(head);
  return out;
}

function getCreatureGeo(sp, variantKey) {
  const key = sp.id + (variantKey || '');
  let g = CREATURE_GEO.get(key);
  if (!g) {
    if (sp.model === 'quad') g = quadGeo(sp);
    else if (sp.model === 'biped') g = bipedGeo(sp);
    else g = specialGeo(sp);
    CREATURE_GEO.set(key, g);
  }
  return g;
}

function buildCreature(sp, variant) {
  const g = getCreatureGeo(sp, variant ? variant.key : '');
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = g.bodyY;
  root.add(body);
  const bm = new THREE.Mesh(g.body, MATS.char);
  bm.castShadow = true;
  body.add(bm);
  if (g.glow) body.add(new THREE.Mesh(g.glow, MATS.charGlow));
  const head = new THREE.Group();
  head.position.set(g.headPos[0], g.headPos[1], g.headPos[2]);
  const hm = new THREE.Mesh(g.head, MATS.char);
  hm.castShadow = true;
  head.add(hm);
  body.add(head);
  const legs = [], arms = [], wings = [];
  for (const lp of g.legPos) {
    const piv = new THREE.Group();
    piv.position.set(lp[0], sp.model === 'biped' || sp.model === 'penguin' || sp.model === 'shroomling' ? lp[1] : lp[1] + g.bodyY, lp[2]);
    if (lp[3]) piv.rotation.z = lp[3] * 0.9;
    const lm = new THREE.Mesh(g.leg, MATS.char);
    lm.castShadow = true;
    piv.add(lm);
    if (sp.model === 'biped') body.add(piv); else root.add(piv);
    legs.push(piv);
  }
  if (g.armPos && g.arm) {
    for (const ap of g.armPos) {
      const piv = new THREE.Group();
      piv.position.set(ap[0], ap[1], ap[2]);
      piv.add(new THREE.Mesh(g.arm, MATS.char));
      body.add(piv);
      arms.push(piv);
    }
  }
  if (g.wing) {
    for (const s of [1, -1]) {
      const piv = new THREE.Group();
      piv.scale.x = s;
      piv.add(new THREE.Mesh(g.wing, MATS.char));
      body.add(piv);
      wings.push(piv);
    }
  }
  return { root, body, head, legs, arms, wings };
}

/* ---------------------------------------------------------- animal */
let ANIMAL_ID = 1;

class Animal {
  constructor(sp, x, y, z, opts) {
    this.id = ANIMAL_ID++;
    this.sp = sp;
    this.model = buildCreature(sp, opts && opts.variant);
    this.root = this.model.root;
    this.pos = new THREE.Vector3(x, y, z);
    this.yaw = Math.random() * Math.PI * 2;
    this.targetYaw = this.yaw;
    this.speed = 0;
    this.targetSpeed = 0;
    this.hp = sp.hp;
    this.maxHp = sp.hp;
    this.state = 'idle';
    this.timer = Math.random() * 3;
    this.phase = Math.random() * 10;
    this.owner = (opts && opts.owner) || null;
    this.chunkKey = (opts && opts.chunkKey) || null;
    this.interior = !!(opts && opts.interior);
    this.isBoss = sp.type === 'boss';
    this.bossKey = opts && opts.bossKey;
    this.home = new THREE.Vector3(x, y, z);
    this.attackCd = 1;
    this.angry = 0;
    this.dead = false;
    this.deadTimer = 0;
    this.hurtTimer = 0;
    this.vy = 0;
    this.hopT = 0;
    this.special = null;
    this.specialTimer = 3;
    this.summoned = false;
    this.npc = opts && opts.npc;
    this.flyH = sp.flyer ? (this.isBoss ? 2.5 : 2.8) : 0;
    if (this.isBoss) this.root.scale.setScalar(1);
    this.root.position.copy(this.pos);
  }
}

/* ---------------------------------------------------------- manager */
class Wildlife {
  constructor(game) {
    this.game = game;
    this.root = new THREE.Group();
    game.scene.add(this.root);
    this.animals = [];
    this.spawned = new Set();
    this.spawnTimer = 0;
    this.encounterTimer = 0;
    this.tmpRes = { hit: false };
    this.tmpV = new THREE.Vector3();
    this.rng = new RNG(1234);
    this.buildAmbient();
    this.telegraphs = [];
  }

  /* ---- spawning ---- */
  spawnAt(speciesId, x, y, z, opts) {
    const sp = SPECIES[speciesId];
    if (!sp) return null;
    const a = new Animal(sp, x, y, z, opts || {});
    this.root.add(a.root);
    this.animals.push(a);
    return a;
  }

  spawnBoss(speciesId, x, y, z, bossKey, owner, interior) {
    for (const a of this.animals) if (a.bossKey === bossKey && !a.dead) return a;
    const a = this.spawnAt(speciesId, x, y, z, { owner, bossKey, interior: !!interior });
    return a;
  }

  spawnNPC(kind, x, z, owner, hx, hz, npcId) {
    const g = this.game;
    const rng = new RNG(hashString(npcId));
    const shirts = [0x4a7ab5, 0xb5524a, 0x5a9a4a, 0xc8a040, 0x8a5ab5, 0x4aa8a8];
    const hair = [0x5a3a22, 0x2a1a12, 0xc89a4a, 0x8a4a2a, 0xd8d0c8];
    const skin = [0xf0c8a0, 0xd8a878, 0xa8784a, 0x7a5232, 0xf6dcc0];
    const sp = Object.assign({}, SPECIES.villager);
    sp.p = Object.assign({}, sp.p, { body: kind === 'merchant' ? 0x7a3a8a : kind === 'elder' ? 0x6a6a7a : rng.pick(shirts), hair: kind === 'elder' ? 0xe8e8e8 : rng.pick(hair), skin: rng.pick(skin) });
    const variant = { key: ':' + sp.p.body + ':' + sp.p.hair + ':' + sp.p.skin };
    const y = g.terrain.height(x, z);
    const a = new Animal(sp, x, y, z, { owner, npc: { kind, id: npcId, hx, hz, name: npcName(rng, kind) }, variant });
    this.root.add(a.root);
    this.animals.push(a);
    g.interactions.add({
      id: 'npc:' + npcId, owner, r: 2.6, icon: '💬',
      label: kind === 'merchant' ? `Trade with ${a.npc.name}` : `Talk to ${a.npc.name}`,
      getPos: () => a.pos,
      action: () => { a.state = 'talk'; a.timer = 6; g.ui.showNPCDialog(a); },
    });
    return a;
  }

  removeOwner(owner) {
    for (const a of this.animals) if (a.owner === owner) this.removeAnimal(a, true);
    this.animals = this.animals.filter((a) => !a._removed);
  }

  removeAnimal(a, skipFilter) {
    a._removed = true;
    this.root.remove(a.root);
    if (!skipFilter) this.animals = this.animals.filter((x) => x !== a);
  }

  onChunkUnloaded(key) {
    if (!this.spawned.has(key)) return;
    this.spawned.delete(key);
    for (const a of this.animals) if (a.chunkKey === key && a.state !== 'chase') this.removeAnimal(a, true);
    this.animals = this.animals.filter((a) => !a._removed);
  }

  updateSpawns() {
    const g = this.game;
    if (g.interior) return;
    const S = CONFIG.CHUNK_SIZE, P2 = g.player.pos;
    const pcx = Math.floor(P2.x / S), pcz = Math.floor(P2.z / S);
    const R = CONFIG.WILDLIFE_RADIUS;
    let count = 0;
    for (const a of this.animals) if (a.chunkKey) count++;
    for (const key of Array.from(this.spawned)) {
      const [cx, cz] = key.split(',').map(Number);
      if (Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz)) > R + 1) this.onChunkUnloaded(key);
    }
    for (let dz = -R; dz <= R; dz++) {
      for (let dx = -R; dx <= R; dx++) {
        if (count >= CONFIG.MAX_ANIMALS) return;
        if (Math.abs(dx) <= 0 && Math.abs(dz) <= 0 && this.spawned.size > 0) { /* still allow own chunk */ }
        const cx = pcx + dx, cz = pcz + dz, key = U.key(cx, cz);
        if (this.spawned.has(key)) continue;
        const c = g.world.chunks.get(key);
        if (!c || !c.cellBiomes) continue;
        this.spawned.add(key);
        const rng = new RNG(hashInts(cx, cz, (g.seed ^ 0x2468) + g.day * 7));
        const biome = c.cellBiomes[8 * 16 + 8];
        if (!biome.wildlife.length) continue;
        const night = g.isNight();
        let n = Math.floor(biome.spawnRate * 1.3 + rng.next() * 1.2);
        if (Math.abs(dx) <= 1 && Math.abs(dz) <= 1 && rng.chance(0.5)) n = Math.max(0, n - 1);
        for (let i = 0; i < n && count < CONFIG.MAX_ANIMALS; i++) {
          const list = biome.wildlife.map(([id, w]) => [id, SPECIES[id].type === 'hostile' && night ? w * 1.8 : w]);
          const id = rng.weighted(list);
          const x = cx * S + rng.range(4, S - 4), z = cz * S + rng.range(4, S - 4);
          const y = g.terrain.height(x, z);
          const sp = SPECIES[id];
          if (y < 0.4 && !sp.swim) continue;
          if (g.landmarks.isExcluded(x, z)) continue;
          if (U.dist2(x, z, P2.x, P2.z) < 18 * 18) continue;
          const groupN = id === 'deer' || id === 'sheep' || id === 'penguin' || id === 'wolf' ? rng.int(1, 3) : 1;
          for (let k = 0; k < groupN; k++) {
            const ox = x + rng.range(-4, 4), oz = z + rng.range(-4, 4);
            this.spawnAt(id, ox, g.terrain.height(ox, oz), oz, { chunkKey: key });
            count++;
          }
        }
      }
    }
  }

  /* ---- combat ---- */
  hitAt(ox, oy, oz, fx, fz, range, dmg, arc) {
    let hits = 0;
    for (const a of this.animals) {
      if (a.dead || a.npc) continue;
      if (a.interior !== !!this.game.interior) continue;
      const dx = a.pos.x - ox, dz = a.pos.z - oz, dy = a.pos.y - oy;
      const reach = range + (a.isBoss ? 2.2 : 0.4) * a.root.scale.x;
      const d2 = dx * dx + dz * dz;
      if (d2 > reach * reach || Math.abs(dy) > (a.isBoss ? 8 : 3.5)) continue;
      const d = Math.sqrt(d2) || 0.01;
      if ((dx * fx + dz * fz) / d < (arc || 0.3) && d > 1.2) continue;
      this.damage(a, dmg, ox, oz);
      hits++;
    }
    return hits;
  }

  damage(a, dmg, fromX, fromZ) {
    const g = this.game;
    if (a.dead) return;
    a.hp -= dmg;
    a.hurtTimer = 0.25;
    g.audio.play('hit');
    g.ui.floatText(`-${Math.round(dmg)}`, a.pos.x, a.pos.y + (a.isBoss ? 5 : 1.5), a.pos.z, '#ffd0a0');
    if (!a.isBoss) {
      const dx = a.pos.x - fromX, dz = a.pos.z - fromZ, l = Math.hypot(dx, dz) || 1;
      a.pos.x += (dx / l) * 0.8; a.pos.z += (dz / l) * 0.8;
      a.vy = 3;
    }
    if (a.sp.type === 'passive') { a.state = 'flee'; a.timer = 6; }
    else { a.angry = 25; a.state = 'chase'; }
    if (a.isBoss) g.ui.setBoss(a);
    if (a.hp <= 0) this.kill(a);
  }

  kill(a) {
    const g = this.game;
    a.dead = true;
    a.deadTimer = a.isBoss ? 4 : 2;
    a.state = 'dead';
    g.progression.stats.creaturesDefeated++;
    const rng = new RNG(a.id * 7919);
    for (const [item, mn, mx] of a.sp.drops || []) {
      const n = rng.int(mn, mx);
      if (n > 0) g.inventory.add(item, n);
    }
    if (a.isBoss) {
      g.audio.play('victory');
      g.progression.defeatBoss(a.bossKey, a.sp);
      g.ui.setBoss(null);
    } else g.audio.play('creatureDie');
  }

  /* ---- update ---- */
  update(dt) {
    const g = this.game;
    const pl = g.player;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) { this.spawnTimer = 1; this.updateSpawns(); }
    this.encounterTimer -= dt;
    const doEncounter = this.encounterTimer <= 0;
    if (doEncounter) this.encounterTimer = 0.5;
    const inInt = !!g.interior;
    const night = g.isNight();
    let removed = false;
    for (const a of this.animals) {
      const visibleSet = a.interior === inInt;
      a.root.visible = visibleSet;
      if (!visibleSet) continue;
      const dx = pl.pos.x - a.pos.x, dz = pl.pos.z - a.pos.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      a.dist = dist;
      if (a.dead) {
        a.deadTimer -= dt;
        a.root.rotation.z = Math.min(Math.PI / 2, a.root.rotation.z + dt * 4);
        if (a.isBoss) a.root.position.y -= dt * 0.6;
        if (a.deadTimer <= 0) { this.removeAnimal(a, true); removed = true; }
        continue;
      }
      if (dist > 180 && !a.isBoss) { a.root.visible = false; continue; }
      if (doEncounter && dist < 24 && !a.npc) g.progression.encounter(a.sp.id);
      this.think(a, dt, dist, dx, dz, night);
      this.move(a, dt);
      this.animate(a, dt, dist);
    }
    if (removed) this.animals = this.animals.filter((a) => !a._removed);
    this.updateTelegraphs(dt);
    this.updateAmbient(dt);
  }

  think(a, dt, dist, dx, dz, night) {
    const g = this.game, sp = a.sp, pl = g.player;
    a.timer -= dt;
    a.attackCd -= dt;
    if (a.angry > 0) a.angry -= dt;
    const playerAlive = !pl.dead && g.state === 'playing';
    const toPlayer = Math.atan2(dx, dz);
    if (a.npc) {
      if (a.state === 'talk') {
        a.targetSpeed = 0; a.targetYaw = toPlayer;
        if (a.timer <= 0 || dist > 6) a.state = 'idle';
        return;
      }
      if (a.timer <= 0) {
        a.timer = 3 + Math.random() * 6;
        if (Math.random() < 0.45) { a.state = 'idle'; a.targetSpeed = 0; }
        else {
          a.state = 'wander';
          const tx = a.npc.hx + (Math.random() - 0.5) * 36, tz = a.npc.hz + (Math.random() - 0.5) * 36;
          a.targetYaw = Math.atan2(tx - a.pos.x, tz - a.pos.z);
          a.targetSpeed = sp.speed;
        }
      }
      if (dist < 3.5 && a.state === 'idle') a.targetYaw = toPlayer;
      return;
    }
    if (a.isBoss) { this.thinkBoss(a, dt, dist, toPlayer, playerAlive); return; }
    let mode = sp.type;
    if (mode === 'neutral' && a.angry > 0) mode = 'hostile';
    if (mode === 'passive') {
      let fr = sp.flee || 12;
      if (pl.crouching) fr *= 0.45;
      if (pl.sprinting) fr *= 1.4;
      if (playerAlive && dist < fr && a.state !== 'flee') { a.state = 'flee'; a.timer = 3 + Math.random() * 3; }
      if (a.state === 'flee') {
        a.targetYaw = toPlayer + Math.PI + Math.sin(performance.now() * 0.001 + a.id) * 0.5;
        a.targetSpeed = sp.run;
        if (a.timer <= 0 && dist > fr) { a.state = 'idle'; a.timer = 2; }
        return;
      }
    } else if (mode === 'hostile') {
      const aggro = (night && sp.nightAggro ? sp.nightAggro : sp.aggro || 12) * (pl.crouching ? 0.6 : 1);
      if (playerAlive && (dist < aggro || (a.state === 'chase' && dist < aggro * 2.2) || a.angry > 0)) {
        a.state = 'chase';
        a.targetYaw = toPlayer;
        const reach = 1.3 + (sp.p.len || 0.6) * 0.5;
        if (dist < reach) {
          a.targetSpeed = 0;
          if (a.attackCd <= 0 && Math.abs(pl.pos.y - a.pos.y) < 2.5) {
            a.attackCd = 1.4;
            a.lunge = 0.35;
            pl.takeDamage(sp.dmg || 5, sp.name);
          }
        } else a.targetSpeed = sp.run;
        return;
      } else if (a.state === 'chase') { a.state = 'idle'; a.timer = 2; }
    }
    if (a.timer <= 0) {
      a.timer = 2 + Math.random() * 6;
      const r = Math.random();
      if (r < 0.45) { a.state = 'idle'; a.targetSpeed = 0; }
      else if (r < 0.65 && a.sp.model === 'quad') { a.state = 'graze'; a.targetSpeed = 0; }
      else {
        a.state = 'wander';
        const hx = a.home.x - a.pos.x, hz = a.home.z - a.pos.z;
        const homeBias = Math.hypot(hx, hz) > 25 ? Math.atan2(hx, hz) : a.yaw + (Math.random() - 0.5) * 2.5;
        a.targetYaw = homeBias;
        a.targetSpeed = sp.speed;
      }
    }
  }

  thinkBoss(a, dt, dist, toPlayer, playerAlive) {
    const g = this.game, sp = a.sp, pl = g.player;
    const homeD = Math.hypot(a.home.x - a.pos.x, a.home.z - a.pos.z);
    const engaged = playerAlive && (dist < sp.aggro || (a.state === 'chase' && dist < sp.aggro * 2));
    if (engaged) {
      if (a.state !== 'chase') g.ui.setBoss(a);
      a.state = 'chase';
    } else if (a.state === 'chase') { a.state = 'return'; g.ui.setBoss(null); a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.25); }
    if (a.state === 'return') {
      a.targetYaw = Math.atan2(a.home.x - a.pos.x, a.home.z - a.pos.z);
      a.targetSpeed = homeD > 2 ? sp.speed : 0;
      if (homeD < 2) a.state = 'idle';
      return;
    }
    if (a.state !== 'chase') { a.targetSpeed = 0; return; }
    if (homeD > 45) { a.state = 'return'; g.ui.setBoss(null); return; }
    a.targetYaw = toPlayer;
    const enraged = a.hp < a.maxHp * 0.5;
    a.specialTimer -= dt * (enraged ? 1.5 : 1);
    if (a.special) {
      a.special.t -= dt;
      a.targetSpeed = 0;
      if (a.special.t <= 0) {
        const s = a.special; a.special = null;
        if (s.kind === 'slam') {
          g.audio.play('slam');
          g.player.shake(0.6);
          if (Math.hypot(pl.pos.x - s.x, pl.pos.z - s.z) < s.r && Math.abs(pl.pos.y - a.pos.y) < 4) pl.takeDamage(sp.dmg * 1.4, sp.name);
        }
      }
      return;
    }
    if (a.specialTimer <= 0) {
      a.specialTimer = 3.5 + Math.random() * 2.5;
      const atk = sp.attacks[Math.floor(Math.random() * sp.attacks.length)];
      if (atk === 'slam' && dist < 12) {
        a.special = { kind: 'slam', t: 1.1, x: pl.pos.x, z: pl.pos.z, r: 5.5 };
        this.addTelegraph(pl.pos.x, a.interior ? a.pos.y : g.getGround(pl.pos.x, pl.pos.z, pl.pos.y + 1), pl.pos.z, 5.5, 1.1);
        a.lunge = 1.0;
        return;
      }
      if (atk === 'summon' && !a.summoned && enraged) {
        a.summoned = true;
        for (let i = 0; i < 3; i++) this.spawnAt('barrow_wight', a.pos.x + Math.cos(i * 2.1) * 4, a.pos.y, a.pos.z + Math.sin(i * 2.1) * 4, { owner: a.owner, interior: a.interior });
        g.ui.toast('The Barrow King summons his guard!', 'warn');
        return;
      }
      const projKind = atk === 'fireball' ? 'fire' : atk === 'thorns' ? 'thorn' : atk === 'starbolt' ? 'star' : atk === 'shards' ? (sp.id === 'frost_wraith' ? 'ice' : 'crystal') : null;
      if (projKind) {
        const n = enraged ? 5 : 3;
        for (let i = 0; i < n; i++) {
          setTimeout(() => {
            if (a.dead) return;
            const sy = a.pos.y + 2.5 * a.root.scale.y + (sp.flyer ? 1.5 : 1.5);
            g.combat.spawnProjectile({ kind: projKind, x: a.pos.x, y: sy, z: a.pos.z, tx: pl.pos.x + (Math.random() - 0.5) * 2, ty: pl.pos.y + 1, tz: pl.pos.z + (Math.random() - 0.5) * 2, speed: 18, dmg: sp.dmg * 0.7, enemy: true, source: sp.name });
          }, i * 250);
        }
        a.lunge = 0.5;
        return;
      }
    }
    const reach = 3.4;
    if (dist < reach) {
      a.targetSpeed = 0;
      if (a.attackCd <= 0) { a.attackCd = 1.6; a.lunge = 0.5; pl.takeDamage(sp.dmg, sp.name); g.audio.play('slam'); }
    } else a.targetSpeed = enraged ? sp.run * 1.2 : sp.run;
  }

  move(a, dt) {
    const g = this.game, sp = a.sp;
    a.yaw = U.dampAngle(a.yaw, a.targetYaw, 4, dt);
    a.speed = U.damp(a.speed, a.targetSpeed, 4, dt);
    if (a.lunge > 0) a.lunge -= dt;
    if (a.hurtTimer > 0) a.hurtTimer -= dt;
    let hopping = sp.hop && a.speed > 0.3;
    let sp2 = a.speed;
    if (hopping) { a.hopT += dt * (a.speed > 3 ? 7 : 4); sp2 *= Math.max(0, Math.sin(a.hopT)) * 1.6; }
    const nx = a.pos.x + Math.sin(a.yaw) * sp2 * dt;
    const nz = a.pos.z + Math.cos(a.yaw) * sp2 * dt;
    let gy = g.interior && a.interior ? g.interior.floorY : g.terrain.height(nx, nz);
    if (!a.interior && !sp.swim && !sp.flyer && gy < 0.2 && a.speed > 0.1) {
      a.targetYaw = a.yaw + Math.PI * (0.6 + Math.random() * 0.4);
      a.speed = 0;
    } else if (!a.interior && !a.isBoss && Math.abs(gy - a.pos.y) > 2.5 && a.speed > 0.1 && !sp.flyer) {
      a.targetYaw = a.yaw + Math.PI;
      a.speed = 0;
    } else {
      a.pos.x = nx; a.pos.z = nz;
    }
    if (a.interior || a.isBoss || a.npc) {
      const r = a.isBoss ? 1.4 : 0.5;
      const save = a.pos.y;
      g.collision.resolve(a.pos, r, 1.5, 0.6, this.tmpRes);
      a.pos.y = save;
      if (a.interior && g.interior) {
        const b = g.collision.groundAt(a.pos.x, a.pos.z, a.pos.y + 0.6, 0.6);
        gy = Math.max(g.interior.floorY, b > -Infinity ? b : -Infinity);
      } else {
        gy = g.terrain.height(a.pos.x, a.pos.z);
        const b = g.collision.groundAt(a.pos.x, a.pos.z, a.pos.y + 0.6, 0.6);
        if (b > gy) gy = b;
      }
    } else gy = g.terrain.height(a.pos.x, a.pos.z);
    if (sp.swim && !a.interior && gy < -0.3) gy = Math.max(gy, -0.35);
    if (sp.flyer) {
      const target = gy + a.flyH + Math.sin(performance.now() * 0.002 + a.id) * 0.4;
      a.pos.y = U.damp(a.pos.y, target, 3, dt);
    } else if (a.vy > 0 || a.pos.y > gy + 0.05) {
      a.vy -= 20 * dt;
      a.pos.y += a.vy * dt;
      if (a.pos.y < gy) { a.pos.y = gy; a.vy = 0; }
    } else a.pos.y = gy;
    a.root.position.copy(a.pos);
    if (hopping) a.root.position.y += Math.max(0, Math.sin(a.hopT)) * (sp.id === 'frog' ? 0.35 : 0.3);
    a.root.rotation.y = a.yaw;
  }

  animate(a, dt, dist) {
    const m = a.model, sp = a.sp;
    if (dist > 90) return;
    const moving = a.speed > 0.2;
    a.phase += dt * (2 + a.speed * (sp.model === 'biped' ? 2.2 : 2.6) / Math.max(0.4, a.root.scale.x));
    const sw = Math.sin(a.phase);
    const amp = moving ? Math.min(0.9, 0.25 + a.speed * 0.09) : 0;
    if (sp.model === 'quad' || sp.model === 'turtle' || sp.model === 'bug') {
      for (let i = 0; i < m.legs.length; i++) {
        const ph = (i === 0 || i === 3 || i === 4) ? sw : -sw;
        m.legs[i].rotation.x = ph * amp;
      }
      m.body.position.y = (getCreatureGeo(sp).bodyY || 0) + (moving ? Math.abs(Math.cos(a.phase)) * 0.04 : Math.sin(performance.now() * 0.002 + a.id) * 0.01);
      let headX = 0;
      if (a.state === 'graze') headX = 0.9 + Math.sin(performance.now() * 0.003 + a.id) * 0.1;
      if (a.lunge > 0) headX = -0.4;
      m.head.rotation.x = U.damp(m.head.rotation.x, headX, 6, dt);
    } else if (sp.model === 'biped' || sp.model === 'penguin' || sp.model === 'shroomling') {
      if (m.legs.length >= 2) { m.legs[0].rotation.x = sw * amp; m.legs[1].rotation.x = -sw * amp; }
      if (sp.model === 'penguin') { m.root.rotation.z = moving ? sw * 0.15 : 0; }
      if (m.arms.length >= 2) {
        let ra = -sw * amp * 0.8, la = sw * amp * 0.8;
        if (a.lunge > 0) { ra = -2.2 * Math.min(1, a.lunge * 2); la = -2.2 * Math.min(1, a.lunge * 2); }
        if (a.special && a.special.kind === 'slam') { ra = la = -2.8; }
        m.arms[0].rotation.x = U.damp(m.arms[0].rotation.x, ra, 10, dt);
        m.arms[1].rotation.x = U.damp(m.arms[1].rotation.x, la, 10, dt);
        if (sp.model === 'penguin') { m.arms[0].rotation.z = 0.3 + Math.abs(sw) * 0.3 * (moving ? 1 : 0.2); m.arms[1].rotation.z = -m.arms[0].rotation.z; }
      }
      if (sp.model === 'shroomling') m.head.rotation.z = Math.sin(a.phase * 0.5) * 0.15;
      if (a.npc && a.state === 'talk') m.head.rotation.x = Math.sin(performance.now() * 0.004) * 0.08;
    } else if (sp.model === 'frog') {
      for (const l of m.legs) l.rotation.x = moving ? -0.6 : 0;
    } else if (sp.model === 'bat') {
      const f = Math.sin(performance.now() * 0.03 + a.id) * 0.9;
      m.wings[0].rotation.z = f; m.wings[1].rotation.z = f;
    } else if (sp.model === 'wraith') {
      m.body.position.y = 1.4 + Math.sin(performance.now() * 0.0015 + a.id) * 0.25;
      const raise = a.special ? -2.6 : a.lunge > 0 ? -1.8 : -0.3 + Math.sin(a.phase * 0.5) * 0.2;
      for (const arm of m.arms) arm.rotation.x = U.damp(arm.rotation.x, raise, 6, dt);
    }
    if (a.hurtTimer > 0) a.root.scale.setScalar(1 + Math.sin(a.hurtTimer * 40) * 0.05);
    else if (a.root.scale.x !== 1) a.root.scale.setScalar(1);
  }

  addTelegraph(x, y, z, r, t) {
    const geo = new THREE.RingGeometry(r * 0.92, r, 40);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff4030, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(geo, mat);
    ring.position.set(x, y + 0.15, z);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff6040, transparent: true, opacity: 0.18, depthWrite: false }));
    fill.position.copy(ring.position);
    fill.scale.setScalar(0.01);
    this.root.add(ring); this.root.add(fill);
    this.telegraphs.push({ ring, fill, t, max: t });
  }

  updateTelegraphs(dt) {
    for (const tg of this.telegraphs) {
      tg.t -= dt;
      const k = 1 - Math.max(0, tg.t) / tg.max;
      tg.fill.scale.setScalar(Math.max(0.01, k));
      tg.ring.material.opacity = 0.4 + Math.sin(k * 30) * 0.3;
      if (tg.t <= 0) {
        this.root.remove(tg.ring); this.root.remove(tg.fill);
        tg.ring.geometry.dispose(); tg.ring.material.dispose(); tg.fill.geometry.dispose(); tg.fill.material.dispose();
        tg.done = true;
      }
    }
    this.telegraphs = this.telegraphs.filter((t) => !t.done);
  }

  activeBoss() {
    for (const a of this.animals) if (a.isBoss && !a.dead && a.state === 'chase') return a;
    return null;
  }

  /* ---- ambient life ---- */
  buildAmbient() {
    const scene = this.game.scene;
    const dummyMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.ambMat = dummyMat;
    // Birds
    this.birdN = 24;
    const bodyGeo = U.mergeParts([P(G.sphere(0.18, 6, 4), 0xffffff, { sz: 2.0 }), P(G.cone(0.05, 0.12, 4), 0xf0a020, { z: 0.42, rx: Math.PI / 2 }), P(G.box(0.2, 0.02, 0.2), 0xffffff, { z: -0.38 })]);
    const wingGeo = U.mergeParts([P(G.box(0.6, 0.02, 0.26).translate(0.3, 0, 0), 0xffffff, {})]);
    this.birdBody = new THREE.InstancedMesh(bodyGeo, dummyMat, this.birdN);
    this.birdWL = new THREE.InstancedMesh(wingGeo, dummyMat, this.birdN);
    this.birdWR = new THREE.InstancedMesh(wingGeo, dummyMat, this.birdN);
    for (const m of [this.birdBody, this.birdWL, this.birdWR]) { m.frustumCulled = false; scene.add(m); }
    this.flocks = [];
    for (let f = 0; f < 3; f++) this.flocks.push({ cx: 0, cy: 50, cz: 0, a: Math.random() * 6, r: 30 + f * 15, speed: 0.15 + f * 0.05, init: false, seagull: false, color: new THREE.Color() });
    const birdColors = [0x6a4a3a, 0x3a5a9a, 0xd06030, 0x4a4a4a];
    const c = new THREE.Color();
    for (let i = 0; i < this.birdN; i++) {
      c.setHex(birdColors[i % birdColors.length]);
      this.birdBody.setColorAt(i, c); this.birdWL.setColorAt(i, c); this.birdWR.setColorAt(i, c);
    }
    // Butterflies
    this.bflyN = 30;
    const bw = U.mergeParts([P(G.box(0.22, 0.01, 0.2).translate(0.11, 0, 0.02), 0xffffff, {}), P(G.box(0.14, 0.01, 0.14).translate(0.08, 0, -0.12), 0xffffff, {})]);
    const bb = U.mergeParts([P(G.cyl(0.015, 0.015, 0.2, 4), 0x2a2420, { rx: Math.PI / 2 })]);
    this.bflyBody = new THREE.InstancedMesh(bb, dummyMat, this.bflyN);
    this.bflyWL = new THREE.InstancedMesh(bw, dummyMat, this.bflyN);
    this.bflyWR = new THREE.InstancedMesh(bw, dummyMat, this.bflyN);
    for (const m of [this.bflyBody, this.bflyWL, this.bflyWR]) { m.frustumCulled = false; scene.add(m); }
    const bcols = [0xff9a2e, 0x4fb8ff, 0xffe14d, 0xff7ad0, 0xffffff, 0xb48cff];
    this.bflies = [];
    for (let i = 0; i < this.bflyN; i++) {
      c.setHex(bcols[i % bcols.length]);
      this.bflyWL.setColorAt(i, c); this.bflyWR.setColorAt(i, c);
      this.bflyBody.setColorAt(i, c.setHex(0x2a2420));
      this.bflies.push({ x: 0, y: 0, z: 0, ax: 0, ay: 0, az: 0, ph: Math.random() * 10, init: false });
    }
    // Fish
    this.fishN = 14;
    const fg = U.mergeParts([P(G.sphere(0.2, 6, 4), 0xffffff, { sz: 2.2, sx: 0.6 }), P(G.cone(0.14, 0.25, 4), 0xffffff, { z: -0.52, rx: -Math.PI / 2, sx: 0.3 })]);
    this.fishMesh = new THREE.InstancedMesh(fg, dummyMat, this.fishN);
    this.fishMesh.frustumCulled = false;
    scene.add(this.fishMesh);
    const fcols = [0x8ab0c8, 0xd88a4a, 0xc8c8d0, 0x6a9a6a];
    this.fish = [];
    for (let i = 0; i < this.fishN; i++) {
      this.fishMesh.setColorAt(i, c.setHex(fcols[i % fcols.length]));
      this.fish.push({ x: 0, y: -2, z: 0, a: Math.random() * 6, cx: 0, cz: 0, r: 4 + Math.random() * 6, active: false, jump: 0, sp: 0.4 + Math.random() * 0.4 });
    }
    // Fireflies
    this.ffN = 70;
    const fp = new Float32Array(this.ffN * 3), fc = new Float32Array(this.ffN * 3);
    const ffg = new THREE.BufferGeometry();
    ffg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
    ffg.setAttribute('color', new THREE.BufferAttribute(fc, 3));
    this.ffMat = new THREE.PointsMaterial({ size: 0.35, map: U.makeDotTexture(32, true), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.fireflies = new THREE.Points(ffg, this.ffMat);
    this.fireflies.frustumCulled = false;
    this.ffData = [];
    for (let i = 0; i < this.ffN; i++) this.ffData.push({ x: (Math.random() - 0.5) * 40, y: Math.random() * 3, z: (Math.random() - 0.5) * 40, ph: Math.random() * 10 });
    scene.add(this.fireflies);
    this.mA = new THREE.Matrix4(); this.mB = new THREE.Matrix4(); this.mC = new THREE.Matrix4();
    this.q = new THREE.Quaternion(); this.eul = new THREE.Euler(); this.vS = new THREE.Vector3(1, 1, 1); this.vP = new THREE.Vector3();
    this.zero = new THREE.Matrix4().makeScale(0, 0, 0);
  }

  updateAmbient(dt) {
    const g = this.game, pl = g.player, T = g.terrain;
    const t = performance.now() * 0.001;
    const night = g.sky.night > 0.5;
    const inside = !!g.interior;
    const px = pl.pos.x, pz = pl.pos.z;
    const playing = g.state === 'playing' || g.state === 'menu';
    const focus = g.state === 'menu' ? g.camera.position : pl.pos;
    const fx = focus.x, fz = focus.z;
    // Birds
    const showBirds = !inside && !night && g.weather.rain < 0.6;
    let bi = 0;
    for (let f = 0; f < this.flocks.length; f++) {
      const fl = this.flocks[f];
      const per = this.birdN / this.flocks.length;
      if (!fl.init || U.dist2(fl.cx, fl.cz, fx, fz) > 400 * 400) {
        fl.init = true;
        const a = Math.random() * 6.28, d = 60 + Math.random() * 120;
        fl.cx = fx + Math.cos(a) * d; fl.cz = fz + Math.sin(a) * d;
        fl.seagull = T.height(fl.cx, fl.cz) < 1;
      }
      fl.a += dt * fl.speed;
      fl.cx += Math.cos(fl.a * 0.3 + f) * dt * 4; fl.cz += Math.sin(fl.a * 0.3 + f) * dt * 4;
      const gy = Math.max(0, T.height(fl.cx, fl.cz));
      fl.cy = U.damp(fl.cy, gy + 40 + f * 10, 0.5, dt);
      if (showBirds && playing && g.progression && U.dist2(fl.cx, fl.cz, px, pz) < 90 * 90) g.progression.encounter(fl.seagull ? 'seagull' : 'songbird');
      for (let k = 0; k < per; k++, bi++) {
        if (!showBirds) { this.birdBody.setMatrixAt(bi, this.zero); this.birdWL.setMatrixAt(bi, this.zero); this.birdWR.setMatrixAt(bi, this.zero); continue; }
        const ang = fl.a + k * 0.35;
        const x = fl.cx + Math.cos(ang) * (fl.r + k * 1.5), z = fl.cz + Math.sin(ang) * (fl.r + k * 1.5);
        const y = fl.cy + Math.sin(t * 0.7 + k) * 2;
        const heading = Math.atan2(-Math.sin(ang), Math.cos(ang));
        this.vP.set(x, y, z);
        this.eul.set(0, heading, Math.sin(t + k) * 0.2);
        this.q.setFromEuler(this.eul);
        this.mA.compose(this.vP, this.q, this.vS);
        this.birdBody.setMatrixAt(bi, this.mA);
        const flap = Math.sin(t * 9 + k * 1.3) * 0.7;
        this.mB.makeRotationZ(flap);
        this.mC.multiplyMatrices(this.mA, this.mB);
        this.birdWR.setMatrixAt(bi, this.mC);
        this.mB.makeRotationZ(Math.PI - flap);
        this.mC.multiplyMatrices(this.mA, this.mB);
        this.birdWL.setMatrixAt(bi, this.mC);
        if (fl.seagull) {
          const c = fl.color.setHex(0xf4f4f4);
          this.birdBody.setColorAt(bi, c); this.birdWL.setColorAt(bi, c); this.birdWR.setColorAt(bi, c);
        }
      }
    }
    for (const m of [this.birdBody, this.birdWL, this.birdWR]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }

    // Butterflies
    const biome = g.currentBiome || BIOMES.plains;
    const showB = !inside && !night && g.weather.rain < 0.3 && (biome.flowerDensity > 0.1 || biome.id === 'fae_glade');
    let anyB = false;
    for (let i = 0; i < this.bflyN; i++) {
      const b = this.bflies[i];
      if (!showB || i >= Math.floor(this.bflyN * Math.min(1, biome.flowerDensity + 0.3))) {
        this.bflyBody.setMatrixAt(i, this.zero); this.bflyWL.setMatrixAt(i, this.zero); this.bflyWR.setMatrixAt(i, this.zero);
        b.init = false;
        continue;
      }
      if (!b.init || U.dist2(b.ax, b.az, fx, fz) > 35 * 35) {
        b.init = true;
        b.ax = fx + (Math.random() - 0.5) * 50; b.az = fz + (Math.random() - 0.5) * 50;
        b.ay = Math.max(0.3, T.height(b.ax, b.az));
        b.x = b.ax; b.y = b.ay + 1; b.z = b.az;
      }
      b.ph += dt;
      b.x = b.ax + Math.sin(b.ph * 0.7 + i) * 3 + Math.sin(b.ph * 1.9) * 0.6;
      b.z = b.az + Math.cos(b.ph * 0.6 + i * 2) * 3 + Math.cos(b.ph * 2.3) * 0.6;
      b.y = b.ay + 0.8 + Math.sin(b.ph * 1.3 + i) * 0.5 + Math.abs(Math.sin(b.ph * 9)) * 0.1;
      const heading = Math.atan2(Math.cos(b.ph * 0.7 + i) * 0.7 * 3, -Math.sin(b.ph * 0.6 + i * 2) * 0.6 * 3);
      this.vP.set(b.x, b.y, b.z);
      this.eul.set(0, heading, 0); this.q.setFromEuler(this.eul);
      this.mA.compose(this.vP, this.q, this.vS);
      this.bflyBody.setMatrixAt(i, this.mA);
      const flap = Math.sin(b.ph * 22 + i) * 1.1;
      this.mB.makeRotationZ(flap); this.mC.multiplyMatrices(this.mA, this.mB); this.bflyWR.setMatrixAt(i, this.mC);
      this.mB.makeRotationZ(Math.PI - flap); this.mC.multiplyMatrices(this.mA, this.mB); this.bflyWL.setMatrixAt(i, this.mC);
      if (U.dist2(b.x, b.z, px, pz) < 15 * 15) anyB = true;
    }
    for (const m of [this.bflyBody, this.bflyWL, this.bflyWR]) m.instanceMatrix.needsUpdate = true;
    if (anyB && g.state === 'playing') g.progression.encounter('butterfly');

    // Fish
    let anyF = false;
    for (let i = 0; i < this.fishN; i++) {
      const f = this.fish[i];
      if (inside) { this.fishMesh.setMatrixAt(i, this.zero); continue; }
      if (!f.active || U.dist2(f.cx, f.cz, fx, fz) > 60 * 60) {
        f.active = false;
        const a = Math.random() * 6.28, d = 8 + Math.random() * 35;
        const cx = fx + Math.cos(a) * d, cz = fz + Math.sin(a) * d;
        if (T.height(cx, cz) < -2.5) { f.cx = cx; f.cz = cz; f.active = true; f.y = -1.4 - Math.random(); }
      }
      if (!f.active) { this.fishMesh.setMatrixAt(i, this.zero); continue; }
      f.a += dt * f.sp;
      const x = f.cx + Math.cos(f.a) * f.r, z = f.cz + Math.sin(f.a) * f.r;
      if (f.jump <= 0 && Math.random() < dt * 0.04) f.jump = 1;
      let y = f.y + Math.sin(t + i) * 0.2, pitch = 0;
      if (f.jump > 0) {
        f.jump -= dt * 1.2;
        const k = 1 - Math.max(0, f.jump);
        y = -0.5 + Math.sin(k * Math.PI) * 1.6;
        pitch = Math.cos(k * Math.PI) * 0.9;
        if (f.jump <= 0 && U.dist2(x, z, px, pz) < 50 * 50) g.audio.play('splashSmall', { volume: 0.3 });
      }
      this.vP.set(x, y, z);
      this.eul.set(-pitch, Math.atan2(-Math.sin(f.a), Math.cos(f.a)), 0, 'YXZ'); this.q.setFromEuler(this.eul);
      this.mA.compose(this.vP, this.q, this.vS);
      this.fishMesh.setMatrixAt(i, this.mA);
      if (U.dist2(x, z, px, pz) < 20 * 20) anyF = true;
    }
    this.fishMesh.instanceMatrix.needsUpdate = true;
    if (anyF && g.state === 'playing' && (pl.swimming || pl.pos.y < 6)) g.progression.encounter('fish');

    // Fireflies
    const ffBiomes = ['forest', 'wetland', 'fae_glade', 'plains', 'flower_fields', 'cherry_grove', 'jungle', 'mushroom_forest'];
    const showFF = !inside && g.sky.night > 0.45 && ffBiomes.includes(biome.id) && g.weather.rain < 0.4;
    this.fireflies.visible = showFF;
    if (showFF) {
      const p = this.fireflies.geometry.attributes.position.array, c = this.fireflies.geometry.attributes.color.array;
      for (let i = 0; i < this.ffN; i++) {
        const d = this.ffData[i];
        d.ph += dt;
        d.x += Math.sin(d.ph * 0.8 + i) * dt * 0.8; d.z += Math.cos(d.ph * 0.7 + i * 2) * dt * 0.8;
        if (d.x > 25) d.x -= 50; else if (d.x < -25) d.x += 50;
        if (d.z > 25) d.z -= 50; else if (d.z < -25) d.z += 50;
        const wx = fx + d.x, wz = fz + d.z;
        p[i * 3] = d.x; p[i * 3 + 2] = d.z;
        p[i * 3 + 1] = Math.max(0.2, T.height(wx, wz)) + 0.6 + d.y * 0.6 + Math.sin(d.ph) * 0.3 - (g.state === 'menu' ? 0 : 0);
        const blink = Math.max(0, Math.sin(d.ph * 2.2 + i)) ;
        c[i * 3] = 0.85 * blink; c[i * 3 + 1] = 1.0 * blink; c[i * 3 + 2] = 0.35 * blink;
      }
      this.fireflies.position.set(fx, 0, fz);
      this.fireflies.geometry.attributes.position.needsUpdate = true;
      this.fireflies.geometry.attributes.color.needsUpdate = true;
      if (g.state === 'playing') g.progression.encounter('firefly');
    }
  }

  clearAll() {
    for (const a of this.animals) this.root.remove(a.root);
    this.animals = [];
    this.spawned.clear();
    for (const tg of this.telegraphs) { this.root.remove(tg.ring); this.root.remove(tg.fill); }
    this.telegraphs = [];
  }

  dispose() {
    this.clearAll();
    this.game.scene.remove(this.root);
  }
}

const NPC_FIRST = ['Aldric', 'Mira', 'Tobin', 'Elsa', 'Rowan', 'Lysa', 'Bram', 'Wren', 'Corin', 'Ivy', 'Hale', 'Petra', 'Oswin', 'Nell', 'Fenn', 'Talia'];
function npcName(rng, kind) {
  const n = rng.pick(NPC_FIRST);
  if (kind === 'merchant') return `${n} the Merchant`;
  if (kind === 'elder') return `Elder ${n}`;
  return n;
}
