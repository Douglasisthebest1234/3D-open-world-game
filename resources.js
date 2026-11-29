'use strict';
/* =========================================================================
 * resources.js — Definitions for every placeable natural object: trees,
 * plants, rocks, ores, gems and crystals.  Each entry describes its model,
 * which detail layer it lives in, how it is harvested and what it drops.
 *
 * drops: [itemId, min, max, chance]
 * tool: 'axe' | 'pickaxe' | 'any'      tier: minimum tool tier (0 = by hand)
 * ========================================================================= */

const VEG = {
  oak:          { model: 'oak', layer: 'major', kind: 'tree', hp: 8, tool: 'axe', tier: 0, drops: [['wood', 3, 5], ['apple', 0, 2, 0.4], ['seeds', 1, 1, 0.25]], collide: 0.45, scale: [0.85, 1.35], mat: 'veg', shadow: true, sink: 0.2 },
  birch:        { model: 'birch', layer: 'major', kind: 'tree', hp: 7, tool: 'axe', tier: 0, drops: [['wood', 3, 4], ['seeds', 1, 1, 0.2]], collide: 0.35, scale: [0.85, 1.3], mat: 'veg', shadow: true, sink: 0.2 },
  pine:         { model: 'pine', layer: 'major', kind: 'tree', hp: 8, tool: 'axe', tier: 0, drops: [['wood', 3, 5]], collide: 0.4, scale: [0.9, 1.5], mat: 'veg', shadow: true, sink: 0.2 },
  snow_pine:    { model: 'snow_pine', layer: 'major', kind: 'tree', hp: 8, tool: 'axe', tier: 0, drops: [['wood', 3, 5], ['frost_essence', 1, 1, 0.08]], collide: 0.4, scale: [0.9, 1.5], mat: 'veg', shadow: true, sink: 0.2 },
  palm:         { model: 'palm', layer: 'major', kind: 'tree', hp: 7, tool: 'axe', tier: 0, drops: [['wood', 2, 4], ['coconut', 1, 2, 0.6]], collide: 0.35, scale: [0.85, 1.2], mat: 'veg', shadow: true, sink: 0.2, minY: 0.6 },
  jungle_tree:  { model: 'jungle_tree', layer: 'major', kind: 'tree', hp: 12, tool: 'axe', tier: 0, drops: [['wood', 5, 8], ['fiber', 1, 3, 0.6]], collide: 0.65, scale: [0.85, 1.3], mat: 'veg', shadow: true, sink: 0.3 },
  cherry:       { model: 'cherry', layer: 'major', kind: 'tree', hp: 7, tool: 'axe', tier: 0, drops: [['wood', 3, 4], ['petals', 2, 4], ['seeds', 1, 1, 0.3]], collide: 0.35, scale: [0.9, 1.35], mat: 'veg', shadow: true, sink: 0.2 },
  willow:       { model: 'willow', layer: 'major', kind: 'tree', hp: 9, tool: 'axe', tier: 0, drops: [['wood', 4, 6], ['fiber', 1, 2]], collide: 0.45, scale: [0.9, 1.3], mat: 'veg', shadow: true, sink: 0.2, minY: -0.2 },
  dead_tree:    { model: 'dead_tree', layer: 'major', kind: 'tree', hp: 4, tool: 'axe', tier: 0, drops: [['wood', 2, 3]], collide: 0.3, scale: [0.8, 1.3], mat: 'stiff', shadow: true, sink: 0.2 },
  cactus:       { model: 'cactus', layer: 'major', kind: 'plant', hp: 4, tool: 'any', tier: 0, drops: [['cactus_fruit', 1, 2], ['fiber', 1, 2]], collide: 0.4, scale: [0.8, 1.4], mat: 'stiff', shadow: true, sink: 0.1 },
  giant_mushroom: { model: 'giant_mushroom', layer: 'major', kind: 'tree', hp: 6, tool: 'axe', tier: 0, drops: [['mushroom', 3, 5], ['spore_dust', 0, 1, 0.3]], collide: 0.5, scale: [0.8, 1.5], mat: 'stiff', shadow: true, sink: 0.1 },
  glow_mushroom: { model: 'glow_mushroom', layer: 'major', kind: 'tree', hp: 6, tool: 'axe', tier: 0, drops: [['glowcap', 2, 3], ['spore_dust', 1, 2]], collide: 0.5, scale: [0.8, 1.5], mat: 'glowStatic', shadow: true, sink: 0.1 },
  fae_tree:     { model: 'fae_tree', layer: 'major', kind: 'tree', hp: 8, tool: 'axe', tier: 0, drops: [['wood', 3, 4], ['fae_dust', 1, 2, 0.7]], collide: 0.4, scale: [0.9, 1.4], mat: 'glow', shadow: true, sink: 0.2 },
  crystal_spire: { model: 'crystal_spire', layer: 'major', kind: 'crystal', hp: 14, tool: 'pickaxe', tier: 4, drops: [['crystal_shard', 3, 5], ['prismatic_crystal', 1, 1, 0.5]], collide: 0.9, scale: [0.8, 1.4], mat: 'glowStatic', shadow: true, sink: 0.2 },
  boulder:      { model: 'boulder', layer: 'major', kind: 'rock', hp: 10, tool: 'pickaxe', tier: 0, drops: [['stone', 5, 8]], collide: 1.6, scale: [0.8, 1.4], mat: 'stiff', shadow: true, sink: 0.4 },
  sandstone_rock: { model: 'sandstone_rock', layer: 'major', kind: 'rock', hp: 6, tool: 'pickaxe', tier: 0, drops: [['stone', 3, 5]], collide: 0.8, scale: [0.8, 1.4], mat: 'stiff', shadow: true, sink: 0.2 },
  ice_rock:     { model: 'ice_rock', layer: 'major', kind: 'rock', hp: 6, tool: 'pickaxe', tier: 0, drops: [['stone', 2, 3], ['frost_essence', 1, 1, 0.2]], collide: 0.8, scale: [0.8, 1.5], mat: 'stiff', shadow: true, sink: 0.2 },
  obsidian_rock: { model: 'obsidian_rock', layer: 'major', kind: 'rock', hp: 10, tool: 'pickaxe', tier: 3, drops: [['obsidian', 1, 3], ['stone', 1, 2]], collide: 0.8, scale: [0.8, 1.4], mat: 'stiff', shadow: true, sink: 0.2 },
  iron_ore:     { model: 'iron_ore', layer: 'major', kind: 'ore', hp: 9, tool: 'pickaxe', tier: 2, drops: [['iron_ore', 2, 4], ['stone', 1, 2]], collide: 0.85, scale: [0.85, 1.2], mat: 'stiff', shadow: true, sink: 0.2 },
  gold_ore:     { model: 'gold_ore', layer: 'major', kind: 'ore', hp: 10, tool: 'pickaxe', tier: 2, drops: [['gold_ore', 1, 3], ['stone', 1, 2]], collide: 0.85, scale: [0.85, 1.2], mat: 'stiff', shadow: true, sink: 0.2 },
  gem_ruby:     { model: 'gem_ruby', layer: 'major', kind: 'ore', hp: 10, tool: 'pickaxe', tier: 3, drops: [['ruby', 1, 2], ['stone', 1, 1]], collide: 0.7, scale: [0.85, 1.2], mat: 'glowStatic', shadow: true, sink: 0.2 },
  gem_sapphire: { model: 'gem_sapphire', layer: 'major', kind: 'ore', hp: 10, tool: 'pickaxe', tier: 3, drops: [['sapphire', 1, 2], ['stone', 1, 1]], collide: 0.7, scale: [0.85, 1.2], mat: 'glowStatic', shadow: true, sink: 0.2 },
  gem_emerald:  { model: 'gem_emerald', layer: 'major', kind: 'ore', hp: 10, tool: 'pickaxe', tier: 3, drops: [['emerald', 1, 2], ['stone', 1, 1]], collide: 0.7, scale: [0.85, 1.2], mat: 'glowStatic', shadow: true, sink: 0.2 },
  gem_amethyst: { model: 'gem_amethyst', layer: 'major', kind: 'ore', hp: 10, tool: 'pickaxe', tier: 3, drops: [['amethyst', 1, 2], ['stone', 1, 1]], collide: 0.7, scale: [0.85, 1.2], mat: 'glowStatic', shadow: true, sink: 0.2 },
  crystal_node: { model: 'crystal_node', layer: 'major', kind: 'crystal', hp: 8, tool: 'pickaxe', tier: 3, drops: [['crystal_shard', 2, 3]], collide: 0.6, scale: [0.9, 1.3], mat: 'glowStatic', shadow: true, sink: 0.15 },
  ember_node:   { model: 'ember_node', layer: 'major', kind: 'ore', hp: 10, tool: 'pickaxe', tier: 3, drops: [['ember_stone', 1, 2], ['obsidian', 0, 1, 0.4]], collide: 0.85, scale: [0.85, 1.2], mat: 'glowStatic', shadow: true, sink: 0.2 },
  frost_node:   { model: 'frost_node', layer: 'major', kind: 'crystal', hp: 8, tool: 'pickaxe', tier: 3, drops: [['frost_essence', 1, 3]], collide: 0.6, scale: [0.9, 1.3], mat: 'glowStatic', shadow: true, sink: 0.15 },

  rock:         { model: 'rock', layer: 'detail', kind: 'rock', hp: 4, tool: 'pickaxe', tier: 0, drops: [['stone', 2, 3]], collide: 0, scale: [0.6, 1.2], mat: 'stiff', shadow: true, sink: 0.15 },
  beach_rock:   { model: 'beach_rock', layer: 'detail', kind: 'rock', hp: 4, tool: 'pickaxe', tier: 0, drops: [['stone', 2, 3]], collide: 0, scale: [0.6, 1.2], mat: 'stiff', shadow: true, sink: 0.15, minY: -0.5 },
  mossy_rock:   { model: 'mossy_rock', layer: 'detail', kind: 'rock', hp: 4, tool: 'pickaxe', tier: 0, drops: [['stone', 2, 3], ['fiber', 0, 1, 0.5]], collide: 0, scale: [0.6, 1.2], mat: 'stiff', shadow: true, sink: 0.15 },
  bush:         { model: 'bush', layer: 'detail', kind: 'plant', hp: 2, tool: 'any', tier: 0, drops: [['fiber', 1, 3], ['seeds', 1, 1, 0.2]], collide: 0, scale: [0.7, 1.3], mat: 'veg', shadow: true, sink: 0.1 },
  berry_bush:   { model: 'berry_bush', layer: 'detail', kind: 'plant', hp: 2, tool: 'any', tier: 0, drops: [['berries', 2, 4], ['fiber', 0, 1]], collide: 0, scale: [0.7, 1.2], mat: 'veg', shadow: true, sink: 0.1 },
  fern:         { model: 'fern', layer: 'detail', kind: 'plant', hp: 1, tool: 'any', tier: 0, drops: [['fiber', 1, 2]], collide: 0, scale: [0.7, 1.4], mat: 'veg', shadow: false, sink: 0.05 },
  reed:         { model: 'reed', layer: 'detail', kind: 'plant', hp: 1, tool: 'any', tier: 0, drops: [['fiber', 2, 3]], collide: 0, scale: [0.8, 1.3], mat: 'veg', shadow: false, sink: 0.05, minY: -0.8 },
  dry_shrub:    { model: 'dry_shrub', layer: 'detail', kind: 'plant', hp: 1, tool: 'any', tier: 0, drops: [['fiber', 1, 2], ['wood', 0, 1, 0.5]], collide: 0, scale: [0.7, 1.3], mat: 'stiff', shadow: false, sink: 0.05 },
  fallen_log:   { model: 'fallen_log', layer: 'detail', kind: 'tree', hp: 4, tool: 'axe', tier: 0, drops: [['wood', 2, 3], ['mushroom', 0, 1, 0.3]], collide: 0, scale: [0.8, 1.2], mat: 'stiff', shadow: true, sink: 0.1 },
  flower_patch: { model: 'flower_patch', layer: 'detail', kind: 'plant', hp: 1, tool: 'any', tier: 0, drops: [['petals', 1, 3], ['seeds', 1, 1, 0.15]], collide: 0, scale: [0.8, 1.3], mat: 'veg', shadow: false, sink: 0.02, palette: true },
  herb:         { model: 'herb', layer: 'detail', kind: 'plant', hp: 1, tool: 'any', tier: 0, drops: [['herb', 1, 2]], collide: 0, scale: [0.8, 1.3], mat: 'veg', shadow: false, sink: 0.02 },
  mushroom_small: { model: 'mushroom_small', layer: 'detail', kind: 'plant', hp: 1, tool: 'any', tier: 0, drops: [['mushroom', 1, 2]], collide: 0, scale: [0.8, 1.4], mat: 'stiff', shadow: false, sink: 0.02 },
  glowcap:      { model: 'glowcap', layer: 'detail', kind: 'plant', hp: 1, tool: 'any', tier: 0, drops: [['glowcap', 1, 2]], collide: 0, scale: [0.8, 1.4], mat: 'glowStatic', shadow: false, sink: 0.02 },
  moonpetal:    { model: 'moonpetal', layer: 'detail', kind: 'plant', hp: 1, tool: 'any', tier: 0, drops: [['moonpetal', 1, 1], ['fae_dust', 0, 1, 0.3]], collide: 0, scale: [0.9, 1.4], mat: 'glow', shadow: false, sink: 0.02 },
  shell_cluster: { model: 'shell_cluster', layer: 'detail', kind: 'plant', hp: 1, tool: 'any', tier: 0, drops: [['shell', 1, 2], ['pearl', 1, 1, 0.08]], collide: 0, scale: [0.9, 1.4], mat: 'stiff', shadow: false, sink: 0.02, minY: -0.3 },
  driftwood:    { model: 'driftwood', layer: 'detail', kind: 'tree', hp: 2, tool: 'any', tier: 0, drops: [['wood', 1, 2]], collide: 0, scale: [0.8, 1.3], mat: 'stiff', shadow: false, sink: 0.05, minY: -0.3 },
};

const VEG_IDS = Object.keys(VEG);
VEG_IDS.forEach((id, i) => { VEG[id].id = id; VEG[id].index = i; });
