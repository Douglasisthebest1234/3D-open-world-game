'use strict';
/* =========================================================================
 * crafting.js — Recipes, crafting stations, and the technology tree.
 * Discoveries earn Knowledge Points (KP); technologies cost KP and require
 * a discovery milestone, and unlock recipes, structures and abilities.
 * ========================================================================= */

const STATION_NAMES = { workbench: 'Workbench', forge: 'Forge', altar: 'Arcane Altar', campfire: 'Campfire' };

const RECIPES = [
  { out: 'wooden_axe', n: 1, cost: [['wood', 5]], tech: 'basics', cat: 'Tools' },
  { out: 'wooden_pickaxe', n: 1, cost: [['wood', 6]], tech: 'basics', cat: 'Tools' },
  { out: 'wooden_sword', n: 1, cost: [['wood', 5], ['fiber', 1]], tech: 'basics', cat: 'Weapons' },
  { out: 'bandage', n: 2, cost: [['fiber', 4], ['herb', 1]], tech: 'basics', cat: 'Supplies' },
  { out: 'charcoal', n: 2, cost: [['wood', 3]], tech: 'basics', station: 'campfire', cat: 'Materials' },
  { out: 'cooked_fish', n: 1, cost: [['fish', 1]], tech: 'basics', station: 'campfire', cat: 'Food' },
  { out: 'cooked_meat', n: 1, cost: [['meat', 1]], tech: 'basics', station: 'campfire', cat: 'Food' },
  { out: 'torch', n: 4, cost: [['wood', 1], ['charcoal', 1]], tech: 'basics', cat: 'Building' },
  { out: 'stone_bricks', n: 4, cost: [['stone', 4]], tech: 'stoneworking', station: 'workbench', cat: 'Building' },
  { out: 'stone_axe', n: 1, cost: [['wood', 3], ['stone', 5], ['fiber', 2]], tech: 'stoneworking', station: 'workbench', cat: 'Tools' },
  { out: 'stone_pickaxe', n: 1, cost: [['wood', 3], ['stone', 6], ['fiber', 2]], tech: 'stoneworking', station: 'workbench', cat: 'Tools' },
  { out: 'stone_sword', n: 1, cost: [['wood', 2], ['stone', 6], ['fiber', 2]], tech: 'stoneworking', station: 'workbench', cat: 'Weapons' },
  { out: 'leather_armor', n: 1, cost: [['hide', 6], ['fiber', 4]], tech: 'stoneworking', station: 'workbench', cat: 'Equipment' },
  { out: 'healing_potion', n: 1, cost: [['herb', 3], ['berries', 3], ['petals', 2]], tech: 'herbalism', station: 'workbench', cat: 'Supplies' },
  { out: 'stamina_potion', n: 1, cost: [['mushroom', 2], ['petals', 3], ['herb', 1]], tech: 'herbalism', station: 'workbench', cat: 'Supplies' },
  { out: 'stew', n: 1, cost: [['mushroom', 2], ['meat', 1], ['herb', 1]], tech: 'herbalism', station: 'campfire', cat: 'Food' },
  { out: 'bread', n: 1, cost: [['wheat', 3]], tech: 'agriculture', station: 'campfire', cat: 'Food' },
  { out: 'fishing_rod', n: 1, cost: [['wood', 3], ['fiber', 6]], tech: 'navigation', station: 'workbench', cat: 'Tools' },
  { out: 'boat', n: 1, cost: [['wood', 24], ['fiber', 8]], tech: 'navigation', station: 'workbench', cat: 'Vehicles' },
  { out: 'explorer_boots', n: 1, cost: [['hide', 3], ['fiber', 4]], tech: 'exploration', station: 'workbench', cat: 'Equipment' },
  { out: 'iron_ingot', n: 1, cost: [['iron_ore', 2], ['charcoal', 1]], tech: 'metallurgy', station: 'forge', cat: 'Materials' },
  { out: 'gold_ingot', n: 1, cost: [['gold_ore', 2], ['charcoal', 1]], tech: 'metallurgy', station: 'forge', cat: 'Materials' },
  { out: 'iron_axe', n: 1, cost: [['iron_ingot', 3], ['wood', 2]], tech: 'metallurgy', station: 'forge', cat: 'Tools' },
  { out: 'iron_pickaxe', n: 1, cost: [['iron_ingot', 3], ['wood', 2]], tech: 'metallurgy', station: 'forge', cat: 'Tools' },
  { out: 'iron_sword', n: 1, cost: [['iron_ingot', 4], ['wood', 1]], tech: 'metallurgy', station: 'forge', cat: 'Weapons' },
  { out: 'iron_armor', n: 1, cost: [['iron_ingot', 8], ['hide', 2]], tech: 'metallurgy', station: 'forge', cat: 'Equipment' },
  { out: 'climbing_gloves', n: 1, cost: [['hide', 2], ['fiber', 3], ['iron_ingot', 1]], tech: 'metallurgy', station: 'workbench', cat: 'Equipment' },
  { out: 'lantern', n: 1, cost: [['iron_ingot', 1], ['glowcap', 2]], tech: 'metallurgy', station: 'workbench', cat: 'Equipment' },
  { out: 'discovery_compass', n: 1, cost: [['gold_ingot', 2], ['crystal_shard', 1], ['relic_fragment', 1]], tech: 'exploration', station: 'workbench', cat: 'Equipment' },
  { out: 'glider', n: 1, cost: [['wood', 8], ['fiber', 12], ['hide', 3]], tech: 'aeronautics', station: 'workbench', cat: 'Equipment' },
  { out: 'diving_mask', n: 1, cost: [['iron_ingot', 2], ['crystal_shard', 1], ['hide', 1]], tech: 'aquatics', station: 'workbench', cat: 'Equipment' },
  { out: 'spark_staff', n: 1, cost: [['wood', 3], ['crystal_shard', 5], ['fae_dust', 3]], tech: 'arcana', station: 'altar', cat: 'Weapons' },
  { out: 'crystal_axe', n: 1, cost: [['crystal_shard', 6], ['iron_ingot', 2]], tech: 'arcana', station: 'altar', cat: 'Tools' },
  { out: 'crystal_pickaxe', n: 1, cost: [['crystal_shard', 6], ['iron_ingot', 2]], tech: 'arcana', station: 'altar', cat: 'Tools' },
  { out: 'crystal_sword', n: 1, cost: [['crystal_shard', 8], ['iron_ingot', 2], ['amethyst', 1]], tech: 'arcana', station: 'altar', cat: 'Weapons' },
  { out: 'crystal_armor', n: 1, cost: [['crystal_shard', 10], ['prismatic_crystal', 2], ['iron_ingot', 4]], tech: 'aether', station: 'altar', cat: 'Equipment' },
  { out: 'diamond_pickaxe', n: 1, cost: [['diamond', 3], ['iron_ingot', 2], ['wood', 2]], tech: 'gemcutting', station: 'forge', cat: 'Tools' },
  { out: 'diamond_sword', n: 1, cost: [['diamond', 2], ['iron_ingot', 1], ['gold_ingot', 1]], tech: 'gemcutting', station: 'forge', cat: 'Weapons' },
  { out: 'diamond_armor', n: 1, cost: [['diamond', 6], ['iron_ingot', 4], ['hide', 2]], tech: 'gemcutting', station: 'forge', cat: 'Equipment' },
  { out: 'skiff', n: 1, cost: [['aether_shard', 6], ['iron_ingot', 6], ['crystal_shard', 4]], tech: 'aether', station: 'altar', cat: 'Vehicles' },
];
RECIPES.forEach((r, i) => { r.id = r.out + '_' + i; });

const TECH = {
  basics:       { name: 'Survival Basics', icon: '🔥', cost: 0, desc: 'Wooden tools, campfires, workbenches and simple shelters.', req: null },
  stoneworking: { name: 'Stoneworking', icon: '🪨', cost: 2, desc: 'Stone tools, leather armour, stone bricks and the Mineshaft down into the Deep.', req: { type: 'item', id: 'stone', n: 5, text: 'Gather 5 stone' } },
  herbalism:    { name: 'Herbalism', icon: '🌿', cost: 2, desc: 'Healing potions, stamina tonics and hearty stews.', req: { type: 'item', id: 'herb', n: 3, text: 'Gather 3 herbs' } },
  agriculture:  { name: 'Agriculture', icon: '🌾', cost: 3, desc: 'Farm plots, fences and baking bread.', req: { type: 'item', id: 'seeds', n: 2, text: 'Collect 2 seeds' } },
  carpentry:    { name: 'Carpentry', icon: '🔨', cost: 3, desc: 'Houses, stairs, bridges, towers, beds and banners.', req: { type: 'stat', stat: 'structuresBuilt', n: 3, text: 'Build 3 structures' } },
  navigation:   { name: 'Navigation', icon: '⛵', cost: 3, desc: 'Boats, docks and fishing rods.', req: { type: 'biome', any: ['beach', 'ocean'], text: 'Discover a beach or the open ocean' } },
  exploration:  { name: 'Cartography', icon: '🗺️', cost: 3, desc: 'Explorer boots, beacons and the Compass of Discovery. Ability: Trailblazer (+10% speed).', req: { type: 'landmarks', n: 3, text: 'Discover 3 landmarks' }, ability: 'Trailblazer' },
  metallurgy:   { name: 'Metallurgy', icon: '⚒️', cost: 4, desc: 'Forges, iron tools, iron armour, lanterns and climbing gloves.', req: { type: 'item', id: 'iron_ore', n: 1, text: 'Find iron ore' }, prereq: ['stoneworking'] },
  masonry:      { name: 'Masonry', icon: '🏰', cost: 4, desc: 'Stone walls, statues and the workshop.', req: { type: 'landmarkType', any: ['castle', 'ruins', 'temple'], text: 'Discover a castle, temple or forgotten city' }, prereq: ['stoneworking'] },
  aquatics:     { name: 'Aquatics', icon: '🤿', cost: 3, desc: 'Diving masks. Ability: Strong Swimmer (+30% swim speed, +10s breath).', req: { type: 'stat', stat: 'distanceSwum', n: 150, text: 'Swim 150 m' }, ability: 'Strong Swimmer' },
  aeronautics:  { name: 'Aeronautics', icon: '🪁', cost: 5, desc: 'The Sky Glider. Ability: Featherfall (no fall damage).', req: { type: 'height', n: 110, text: 'Reach an altitude of 110 m' }, prereq: ['carpentry'], ability: 'Featherfall' },
  endurance:    { name: 'Endurance', icon: '🏃', cost: 4, desc: 'Ability: +40 maximum stamina.', req: { type: 'stat', stat: 'distance', n: 3000, text: 'Travel 3 km' }, ability: 'Endurance' },
  vitality:     { name: 'Vitality', icon: '❤️', cost: 5, desc: 'Ability: +40 maximum health.', req: { type: 'creatures', n: 8, text: 'Encounter 8 species' }, ability: 'Vitality' },
  gemcutting:   { name: 'Gemcutting', icon: '💎', cost: 5, desc: 'The Diamond Pickaxe, Diamond Blade and Diamond Armour.', req: { type: 'item', id: 'diamond', n: 1, text: 'Find a diamond deep underground' }, prereq: ['metallurgy'] },
  arcana:       { name: 'Arcana', icon: '🔮', cost: 6, desc: 'Arcane altars, the Spark Staff and crystal tools.', req: { type: 'item', id: 'crystal_shard', n: 1, text: 'Obtain a crystal shard' }, prereq: ['metallurgy'] },
  ancient_lore: { name: 'Ancient Lore', icon: '📜', cost: 6, desc: 'Portal stones. Ability: Treasure Sense (undiscovered landmarks appear on your compass).', req: { type: 'lore', n: 4, text: 'Read 4 lore inscriptions' }, ability: 'Treasure Sense' },
  aether:       { name: 'Aether Engineering', icon: '🛸', cost: 10, desc: 'The Aether Skiff and crystal armour. Ability: Aether Leap (double jump).', req: { type: 'item', id: 'aether_shard', n: 1, text: 'Obtain an aether shard' }, prereq: ['arcana'], ability: 'Aether Leap' },
};
const TECH_IDS = Object.keys(TECH);

class Crafting {
  constructor(game) {
    this.game = game;
    this.unlocked = new Set(['basics']);
  }

  isUnlocked(t) { return this.unlocked.has(t); }

  stationOk(r) {
    if (!r.station) return true;
    return this.game.building.nearStation(r.station);
  }

  canCraft(r) {
    return this.isUnlocked(r.tech) && this.stationOk(r) && this.game.inventory.has(r.cost);
  }

  craft(r, times) {
    const g = this.game;
    let made = 0;
    for (let i = 0; i < (times || 1); i++) {
      if (!this.canCraft(r)) break;
      g.inventory.consume(r.cost);
      g.inventory.add(r.out, r.n, { silent: true, source: 'craft' });
      made++;
    }
    if (made) {
      g.audio.play('craft');
      g.progression.stats.itemsCrafted += made;
      g.ui.toast(`Crafted ${made * r.n}× ${ITEMS[r.out].name}`, 'good');
      g.progression.onCraft(r.out);
    }
    return made;
  }

  reqProgress(t) {
    const g = this.game, P2 = g.progression, req = t.req;
    if (!req) return { met: true, text: 'Known from the start', pct: 1 };
    let cur = 0, need = req.n || 1;
    switch (req.type) {
      case 'item': cur = Math.max(g.inventory.count(req.id), P2.stats.gathered[req.id] || 0, P2.everHad.has(req.id) ? need : 0); break;
      case 'stat': cur = P2.stats[req.stat] || 0; break;
      case 'biome': cur = req.any.some((b) => P2.biomes.has(b)) ? 1 : 0; need = 1; break;
      case 'landmarks': cur = P2.landmarks.size; break;
      case 'landmarkType': cur = req.any.some((b) => P2.landmarkTypes.has(b)) ? 1 : 0; need = 1; break;
      case 'height': cur = Math.floor(P2.stats.maxHeight); break;
      case 'lore': cur = P2.lore.size; break;
      case 'creatures': cur = P2.creatures.size; break;
      default: break;
    }
    return { met: cur >= need, text: req.text, cur: Math.min(cur, need), need, pct: U.clamp(cur / need, 0, 1) };
  }

  techStatus(id) {
    const t = TECH[id];
    if (this.unlocked.has(id)) return 'unlocked';
    if (t.prereq && !t.prereq.every((p) => this.unlocked.has(p))) return 'locked';
    if (!this.reqProgress(t).met) return 'locked';
    return this.game.progression.kp >= t.cost ? 'available' : 'expensive';
  }

  unlockTech(id) {
    const g = this.game, t = TECH[id];
    if (this.techStatus(id) !== 'available') return false;
    g.progression.kp -= t.cost;
    this.unlocked.add(id);
    g.audio.play('unlock');
    g.ui.banner(`Technology Unlocked`, `${t.icon} ${t.name}`, '💡');
    g.progression.onTechUnlocked(id);
    g.player.refreshAbilities();
    return true;
  }

  hasAbility(name) {
    for (const id of this.unlocked) if (TECH[id].ability === name) return true;
    return false;
  }

  availableTechCount() { return TECH_IDS.filter((id) => this.techStatus(id) === 'available').length; }

  serialize() { return Array.from(this.unlocked); }
  restore(list) { this.unlocked = new Set(['basics', ...(list || []).filter((t) => TECH[t])]); }
}
