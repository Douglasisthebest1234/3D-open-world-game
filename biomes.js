'use strict';
/* =========================================================================
 * biomes.js — Biome definitions and climate-driven biome selection.
 * Each biome specifies ground colours, vegetation probabilities (per 4x4m
 * placement cell), wildlife, weather tendencies and ambient particles.
 * ========================================================================= */

const FLOWER_PALETTES = {
  meadow: [0xffffff, 0xffe066, 0xff8fb8, 0xa98bff, 0xff6b6b, 0x7ec8ff],
  spring: [0xffc2dc, 0xffffff, 0xff9ec7, 0xfff0a8],
  tropical: [0xff5e3a, 0xff2d87, 0xffc93c, 0xb14cff],
  cold: [0xffffff, 0xcfe8ff, 0xb9c6ff],
  desert: [0xff9f43, 0xffd166, 0xff6b9a],
  magic: [0x7af5ff, 0xff7af0, 0xb48cff, 0xfff27a],
  swamp: [0xfff5d6, 0xd9c2ff, 0xffe27a],
};

const BIOMES = {
  ocean: {
    name: 'Open Ocean', icon: '🌊', c0: 0x2f6f86, c1: 0x245a6e, rock: 0x5d6b6b, grass: null, grassDensity: 0,
    flowers: null, flowerDensity: 0, veg: [], wildlife: [], spawnRate: 0,
    weather: { clear: 5, cloudy: 3, rain: 2, storm: 1.2, fog: 1, windy: 2 }, precip: 'rain', particles: null,
    desc: 'Endless rolling waves stretching to the horizon.',
  },
  beach: {
    name: 'Sunlit Beach', icon: '🏖️', c0: 0xe8d7a0, c1: 0xdcc78c, rock: 0xb8a98a, grass: null, grassDensity: 0,
    flowers: null, flowerDensity: 0,
    veg: [['palm', 0.03], ['beach_rock', 0.015], ['shell_cluster', 0.025], ['driftwood', 0.012], ['dry_shrub', 0.006]],
    wildlife: [['turtle', 3]], spawnRate: 0.35,
    weather: { clear: 7, cloudy: 3, rain: 2, storm: 1, fog: 1, windy: 2 }, precip: 'rain', particles: null,
    desc: 'Warm sand where land meets sea.',
  },
  plains: {
    name: 'Grassland Plains', icon: '🌾', c0: 0x7cbf4a, c1: 0x6aad3e, rock: 0x8a8577, grass: 0x79c24a, grassDensity: 1,
    flowers: 'meadow', flowerDensity: 0.3,
    veg: [['oak', 0.012], ['birch', 0.005], ['bush', 0.022], ['berry_bush', 0.01], ['rock', 0.01], ['boulder', 0.003], ['flower_patch', 0.03], ['herb', 0.012], ['iron_ore', 0.0015]],
    wildlife: [['deer', 3], ['rabbit', 4], ['sheep', 3], ['fox', 1.5], ['wolf', 0.7], ['boar', 1]], spawnRate: 1.0,
    weather: { clear: 8, cloudy: 3, rain: 2, storm: 0.7, fog: 1, windy: 2 }, precip: 'rain', particles: 'pollen',
    desc: 'Rolling green hills under a vast spring sky.',
  },
  flower_fields: {
    name: 'Blossom Meadows', icon: '🌼', c0: 0x88c957, c1: 0x7aba4c, rock: 0x8a8577, grass: 0x84cc52, grassDensity: 0.9,
    flowers: 'meadow', flowerDensity: 1.0,
    veg: [['flower_patch', 0.12], ['oak', 0.004], ['bush', 0.01], ['herb', 0.02], ['rock', 0.005], ['berry_bush', 0.006]],
    wildlife: [['rabbit', 4], ['deer', 2], ['sheep', 2], ['fox', 1]], spawnRate: 0.9,
    weather: { clear: 9, cloudy: 3, rain: 2, storm: 0.4, fog: 0.8, windy: 2 }, precip: 'rain', particles: 'petals',
    desc: 'A sea of wildflowers humming with butterflies.',
  },
  cherry_grove: {
    name: 'Cherry Blossom Grove', icon: '🌸', c0: 0x8fcf60, c1: 0x9bd46c, rock: 0x8f8a80, grass: 0x8fd35e, grassDensity: 0.9,
    flowers: 'spring', flowerDensity: 0.5,
    veg: [['cherry', 0.085], ['flower_patch', 0.04], ['bush', 0.01], ['rock', 0.008], ['herb', 0.012], ['mossy_rock', 0.004]],
    wildlife: [['deer', 2], ['rabbit', 3], ['fox', 1.5]], spawnRate: 0.8,
    weather: { clear: 9, cloudy: 3, rain: 2, storm: 0.3, fog: 1, windy: 2 }, precip: 'rain', particles: 'blossom',
    desc: 'Pink petals drift between gnarled cherry trees.',
  },
  forest: {
    name: 'Verdant Forest', icon: '🌳', c0: 0x4e8a2f, c1: 0x3f7a28, rock: 0x7a7568, grass: 0x5aa339, grassDensity: 0.85,
    flowers: 'meadow', flowerDensity: 0.12,
    veg: [['oak', 0.12], ['birch', 0.055], ['pine', 0.03], ['bush', 0.045], ['berry_bush', 0.02], ['fern', 0.05], ['rock', 0.012], ['mossy_rock', 0.01], ['mushroom_small', 0.015], ['herb', 0.012], ['fallen_log', 0.006], ['iron_ore', 0.002]],
    wildlife: [['deer', 3], ['rabbit', 2], ['fox', 2], ['wolf', 1.2], ['bear', 0.8], ['boar', 1.5]], spawnRate: 1.1,
    weather: { clear: 6, cloudy: 3, rain: 3, storm: 1, fog: 2, windy: 1 }, precip: 'rain', particles: 'leaves',
    desc: 'Ancient oaks and birches whisper in the breeze.',
  },
  jungle: {
    name: 'Emerald Jungle', icon: '🌴', c0: 0x3c8a2a, c1: 0x2f7a22, rock: 0x6f6a58, grass: 0x46a032, grassDensity: 0.9,
    flowers: 'tropical', flowerDensity: 0.15,
    veg: [['jungle_tree', 0.11], ['palm', 0.02], ['fern', 0.12], ['bush', 0.05], ['berry_bush', 0.015], ['mossy_rock', 0.01], ['herb', 0.015], ['gem_emerald', 0.0015]],
    wildlife: [['monkey', 4], ['boar', 2], ['lizard', 1], ['frog', 1.5]], spawnRate: 1.0,
    weather: { clear: 4, cloudy: 3, rain: 5, storm: 2, fog: 2, windy: 1 }, precip: 'rain', particles: 'leaves',
    desc: 'Humid canopy alive with calls and colour.',
  },
  wetland: {
    name: 'Misty Wetlands', icon: '🪷', c0: 0x5c7d3a, c1: 0x4b6b30, rock: 0x6b6a5a, grass: 0x6b8f3c, grassDensity: 0.75,
    flowers: 'swamp', flowerDensity: 0.12,
    veg: [['willow', 0.05], ['reed', 0.08], ['bush', 0.02], ['mushroom_small', 0.02], ['herb', 0.02], ['mossy_rock', 0.01], ['dead_tree', 0.008]],
    wildlife: [['frog', 4], ['bog_lurker', 1.1], ['turtle', 1], ['deer', 1]], spawnRate: 1.0,
    weather: { clear: 4, cloudy: 3, rain: 3, storm: 1, fog: 5, windy: 1 }, precip: 'rain', particles: 'pollen',
    desc: 'Reeds and willows rise from fog-veiled pools.',
  },
  desert: {
    name: 'Golden Desert', icon: '🏜️', c0: 0xe3c07a, c1: 0xd6ad66, rock: 0xc08a55, grass: null, grassDensity: 0,
    flowers: 'desert', flowerDensity: 0.02,
    veg: [['cactus', 0.02], ['dry_shrub', 0.02], ['sandstone_rock', 0.014], ['dead_tree', 0.003], ['gold_ore', 0.002]],
    wildlife: [['lizard', 4], ['fox', 1]], spawnRate: 0.6,
    weather: { clear: 10, windy: 3, fog: 1.2, cloudy: 1 }, precip: 'none', particles: 'dust',
    desc: 'Rippling dunes under a blazing sun.',
  },
  mountains: {
    name: 'Highland Mountains', icon: '⛰️', c0: 0x7c8a6a, c1: 0x6d775f, rock: 0x8b8680, grass: 0x6f9a48, grassDensity: 0.4,
    flowers: 'cold', flowerDensity: 0.06,
    veg: [['pine', 0.035], ['boulder', 0.014], ['rock', 0.03], ['iron_ore', 0.01], ['gold_ore', 0.004], ['gem_ruby', 0.002], ['gem_sapphire', 0.002], ['bush', 0.01]],
    wildlife: [['wolf', 1.5], ['bear', 1], ['deer', 1], ['yeti', 0.25]], spawnRate: 0.7,
    weather: { clear: 5, cloudy: 4, rain: 2, storm: 1, fog: 3, windy: 3 }, precip: 'rain', particles: null,
    desc: 'Craggy peaks and windswept ridges.',
  },
  snowy_peaks: {
    name: 'Snowcapped Peaks', icon: '🏔️', c0: 0xf2f6fa, c1: 0xe1e9f2, rock: 0x8f939c, grass: null, grassDensity: 0,
    flowers: null, flowerDensity: 0,
    veg: [['snow_pine', 0.02], ['ice_rock', 0.025], ['frost_node', 0.006], ['gem_sapphire', 0.003], ['boulder', 0.006]],
    wildlife: [['yeti', 1.2], ['wolf', 0.6]], spawnRate: 0.45,
    weather: { clear: 4, cloudy: 3, snow: 4, storm: 0.6, fog: 2, windy: 3 }, precip: 'snow', particles: 'snow',
    desc: 'Frozen summits glittering above the clouds.',
  },
  taiga: {
    name: 'Frosted Taiga', icon: '🌲', c0: 0xdfe8e6, c1: 0xa9bfa6, rock: 0x7f8384, grass: 0x87a37a, grassDensity: 0.35,
    flowers: 'cold', flowerDensity: 0.05,
    veg: [['snow_pine', 0.09], ['pine', 0.045], ['rock', 0.015], ['berry_bush', 0.01], ['iron_ore', 0.004], ['boulder', 0.004]],
    wildlife: [['wolf', 2], ['deer', 1.5], ['fox', 1.5], ['bear', 0.8], ['rabbit', 1]], spawnRate: 0.9,
    weather: { clear: 5, cloudy: 3, snow: 3, fog: 2, windy: 2 }, precip: 'snow', particles: 'snow',
    desc: 'Snow-dusted conifers in a hushed boreal wood.',
  },
  tundra: {
    name: 'Frozen Tundra', icon: '❄️', c0: 0xcfd8d0, c1: 0xb8c4b4, rock: 0x8d918c, grass: 0xa7b48a, grassDensity: 0.25,
    flowers: 'cold', flowerDensity: 0.05,
    veg: [['ice_rock', 0.02], ['rock', 0.02], ['dry_shrub', 0.01], ['frost_node', 0.004], ['snow_pine', 0.006]],
    wildlife: [['penguin', 3], ['rabbit', 2], ['wolf', 1], ['fox', 1]], spawnRate: 0.7,
    weather: { clear: 5, cloudy: 3, snow: 4, fog: 2, windy: 3 }, precip: 'snow', particles: 'snow',
    desc: 'A pale, windswept plain beneath shimmering skies.',
  },
  volcanic: {
    name: 'Volcanic Wastes', icon: '🌋', c0: 0x3b3434, c1: 0x2b2626, rock: 0x4a4040, grass: null, grassDensity: 0,
    flowers: null, flowerDensity: 0,
    veg: [['obsidian_rock', 0.025], ['ember_node', 0.01], ['dead_tree', 0.01], ['rock', 0.02], ['iron_ore', 0.006]],
    wildlife: [['ember_salamander', 3], ['lizard', 1]], spawnRate: 0.6,
    weather: { clear: 3, fog: 4, storm: 1, cloudy: 2 }, precip: 'ash', particles: 'ash',
    desc: 'Smouldering black rock and rivers of fire.',
  },
  mushroom_forest: {
    name: 'Mushroom Forest', icon: '🍄', c0: 0x5b4f7a, c1: 0x4d4468, rock: 0x625b70, grass: 0x6a5f9a, grassDensity: 0.6,
    flowers: 'magic', flowerDensity: 0.1,
    veg: [['giant_mushroom', 0.05], ['glow_mushroom', 0.04], ['mushroom_small', 0.04], ['glowcap', 0.03], ['fern', 0.03], ['mossy_rock', 0.01]],
    wildlife: [['shroomling', 4], ['frog', 1], ['rabbit', 1]], spawnRate: 0.9,
    weather: { clear: 4, cloudy: 3, rain: 2, fog: 4 }, precip: 'rain', particles: 'spores',
    desc: 'Towering caps glow softly in violet gloom.',
  },
  fae_glade: {
    name: 'Fae Glade', icon: '✨', c0: 0x5fbf8a, c1: 0x4fae9a, rock: 0x7f8aa0, grass: 0x6fe0a8, grassDensity: 0.9,
    flowers: 'magic', flowerDensity: 0.45,
    veg: [['fae_tree', 0.07], ['moonpetal', 0.03], ['flower_patch', 0.04], ['bush', 0.012], ['crystal_node', 0.004]],
    wildlife: [['glimmerstag', 3], ['rabbit', 2], ['fox', 1]], spawnRate: 0.8,
    weather: { clear: 7, cloudy: 2, rain: 1.5, fog: 2 }, precip: 'rain', particles: 'sparkles',
    desc: 'An enchanted wood where light itself seems alive.',
  },
  crystal_highlands: {
    name: 'Crystal Highlands', icon: '💎', c0: 0x9aa6c4, c1: 0x8691b3, rock: 0x7d84a3, grass: 0x8fb3c9, grassDensity: 0.3,
    flowers: 'magic', flowerDensity: 0.05,
    veg: [['crystal_spire', 0.028], ['crystal_node', 0.02], ['gem_amethyst', 0.006], ['gem_sapphire', 0.004], ['ice_rock', 0.01], ['rock', 0.02]],
    wildlife: [['crystal_mite', 3], ['glimmerstag', 0.6]], spawnRate: 0.7,
    weather: { clear: 6, cloudy: 2, snow: 1, fog: 2, windy: 2 }, precip: 'snow', particles: 'sparkles',
    desc: 'Prismatic spires refract the sun into rainbows.',
  },
};

const BIOME_IDS = Object.keys(BIOMES);

function initBiomes() {
  for (const id of BIOME_IDS) {
    const b = BIOMES[id];
    b.id = id;
    b.col0 = new THREE.Color(b.c0);
    b.col1 = new THREE.Color(b.c1);
    b.colRock = new THREE.Color(b.rock);
    b.colGrass = b.grass ? new THREE.Color(b.grass) : null;
    let cum = 0;
    b.vegCum = b.veg.map(([vid, p]) => { cum += p; return [VEG[vid], cum]; });
    b.vegTotal = cum;
    b.weatherList = Object.entries(b.weather);
  }
}

/* Choose a biome from height and climate { t: temperature, m: moisture,
 * g: magic, v: volcanism, f: flower noise }. */
function pickBiome(h, cl) {
  if (h < -2.5) return BIOMES.ocean;
  if (h < 2.0 && cl.m < 0.45 && cl.v <= 0.42) return BIOMES.beach;
  if (cl.v > 0.42) return BIOMES.volcanic;
  if (cl.g > 0.38) {
    if (cl.t < -0.15) return BIOMES.crystal_highlands;
    if (cl.m > 0.05) return BIOMES.mushroom_forest;
    return BIOMES.fae_glade;
  }
  if (h > 112 || (h > 72 && cl.t < -0.1)) return BIOMES.snowy_peaks;
  if (h > 62) return BIOMES.mountains;
  if (cl.t < -0.32) return cl.m > -0.05 ? BIOMES.taiga : BIOMES.tundra;
  if (cl.t > 0.38) {
    if (cl.m < -0.02) return BIOMES.desert;
    if (cl.m > 0.22) return BIOMES.jungle;
  }
  if (cl.m > 0.42 && h < 22) return BIOMES.wetland;
  if (cl.m > 0.1) return BIOMES.forest;
  if (cl.f > 0.3) return BIOMES.flower_fields;
  if (cl.f < -0.34) return BIOMES.cherry_grove;
  return BIOMES.plains;
}
