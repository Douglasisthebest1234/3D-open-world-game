'use strict';
/* =========================================================================
 * inventory.js — Item database and the player's inventory, hotbar and
 * equipment slots.  Tools are used automatically for gathering; held items
 * determine combat; equipment grants stat bonuses.
 * ========================================================================= */

const ITEM_CATEGORIES = {
  resource: 'Resource', food: 'Food', tool: 'Tool', weapon: 'Weapon', equipment: 'Equipment',
  vehicle: 'Vehicle', gem: 'Gem', magic: 'Magical', treasure: 'Treasure', relic: 'Relic',
  artifact: 'Legendary Artifact', consumable: 'Consumable', block: 'Building Block',
};

const ITEMS = {
  wood:          { name: 'Wood', icon: '🪵', cat: 'resource', desc: 'Sturdy timber from felled trees.' },
  stone:         { name: 'Stone', icon: '🪨', cat: 'resource', desc: 'Rough stone for tools and masonry.' },
  fiber:         { name: 'Plant Fiber', icon: '🧵', cat: 'resource', desc: 'Tough strands for binding and weaving.' },
  petals:        { name: 'Flower Petals', icon: '🌸', cat: 'resource', desc: 'Fragrant petals in every colour of spring.' },
  herb:          { name: 'Wild Herb', icon: '🌿', cat: 'resource', desc: 'A medicinal herb used in remedies.' },
  seeds:         { name: 'Seeds', icon: '🌱', cat: 'resource', desc: 'Plant them in a farm plot to grow wheat.' },
  wheat:         { name: 'Wheat', icon: '🌾', cat: 'resource', desc: 'Golden grain, ready for baking.' },
  hide:          { name: 'Animal Hide', icon: '🟫', cat: 'resource', desc: 'Leather for armour and gear.' },
  feather:       { name: 'Feather', icon: '🪶', cat: 'resource', desc: 'Light and strong — perfect for gliders.' },
  shell:         { name: 'Seashell', icon: '🐚', cat: 'resource', desc: 'A pretty spiral shell from the shore.' },
  charcoal:      { name: 'Charcoal', icon: '⚫', cat: 'resource', desc: 'Fuel for smelting ores.' },
  iron_ore:      { name: 'Iron Ore', icon: '🟤', cat: 'resource', desc: 'Raw iron, smelt it at a forge.' },
  gold_ore:      { name: 'Gold Ore', icon: '🟡', cat: 'resource', desc: 'Glittering raw gold.' },
  iron_ingot:    { name: 'Iron Ingot', icon: '🔩', cat: 'resource', desc: 'Refined iron for advanced tools.' },
  gold_ingot:    { name: 'Gold Ingot', icon: '🧈', cat: 'resource', desc: 'A gleaming bar of pure gold.' },
  obsidian:      { name: 'Obsidian', icon: '⬛', cat: 'resource', desc: 'Volcanic glass, razor sharp.' },
  berries:       { name: 'Berries', icon: '🍓', cat: 'food', food: 8, desc: 'Sweet wild berries. Restores 8 health.' },
  apple:         { name: 'Apple', icon: '🍎', cat: 'food', food: 10, desc: 'Crisp and fresh. Restores 10 health.' },
  mushroom:      { name: 'Mushroom', icon: '🍄', cat: 'food', food: 6, desc: 'An earthy forest mushroom. Restores 6 health.' },
  cactus_fruit:  { name: 'Cactus Fruit', icon: '🌵', cat: 'food', food: 9, stamina: 10, desc: 'Juicy desert fruit.' },
  coconut:       { name: 'Coconut', icon: '🥥', cat: 'food', food: 12, stamina: 15, desc: 'Refreshing coconut water.' },
  fish:          { name: 'Raw Fish', icon: '🐟', cat: 'food', food: 5, desc: 'Better cooked over a campfire.' },
  cooked_fish:   { name: 'Grilled Fish', icon: '🍢', cat: 'food', food: 24, desc: 'Smoky and delicious. Restores 24 health.' },
  meat:          { name: 'Raw Meat', icon: '🥩', cat: 'food', food: 5, desc: 'Cook it at a campfire.' },
  cooked_meat:   { name: 'Roast Meat', icon: '🍖', cat: 'food', food: 30, desc: 'Hearty roast. Restores 30 health.' },
  bread:         { name: 'Bread', icon: '🍞', cat: 'food', food: 25, stamina: 20, desc: 'Freshly baked loaf.' },
  stew:          { name: 'Forest Stew', icon: '🍲', cat: 'food', food: 45, stamina: 40, desc: 'A warming stew of foraged goods.' },
  ruby:          { name: 'Ruby', icon: '💎', tint: '#e0213f', cat: 'gem', desc: 'A blood-red gemstone.' },
  sapphire:      { name: 'Sapphire', icon: '💎', tint: '#2463ff', cat: 'gem', desc: 'A gem as blue as the deep sea.' },
  emerald:       { name: 'Emerald', icon: '💎', tint: '#18c25a', cat: 'gem', desc: 'A vivid green gem.' },
  amethyst:      { name: 'Amethyst', icon: '💎', tint: '#9b45ff', cat: 'gem', desc: 'A violet crystal of calm.' },
  diamond:       { name: 'Diamond', icon: '💎', tint: '#b8fbff', cat: 'gem', desc: 'The hardest stone there is, found only in the deepest rock of the Deep.' },
  crystal_shard: { name: 'Crystal Shard', icon: '🔹', tint: '#6fe6ff', cat: 'magic', desc: 'A humming shard of living crystal.' },
  prismatic_crystal: { name: 'Prismatic Crystal', icon: '🔮', tint: '#d08cff', cat: 'magic', desc: 'Light bends into rainbows within.' },
  ember_stone:   { name: 'Ember Stone', icon: '🔥', cat: 'magic', desc: 'Warm to the touch, forever smouldering.' },
  frost_essence: { name: 'Frost Essence', icon: '❄️', cat: 'magic', desc: 'Captured winter, cold and bright.' },
  moonpetal:     { name: 'Moonpetal', icon: '🌙', cat: 'magic', desc: 'A flower that blooms in starlight.' },
  fae_dust:      { name: 'Fae Dust', icon: '✨', cat: 'magic', desc: 'Glittering dust left by fae creatures.' },
  glowcap:       { name: 'Glowcap', icon: '🍄', tint: '#38e0ff', cat: 'magic', desc: 'A luminous mushroom.' },
  spore_dust:    { name: 'Spore Dust', icon: '🟣', cat: 'magic', desc: 'Drifting spores of the deep fungal woods.' },
  aether_shard:  { name: 'Aether Shard', icon: '☁️', tint: '#9fe8ff', cat: 'magic', desc: 'A fragment of sky-stone that defies gravity.' },
  star_fragment: { name: 'Star Fragment', icon: '🌟', cat: 'magic', desc: 'A shard of a fallen star.' },
  pearl:         { name: 'Pearl', icon: '⚪', cat: 'treasure', desc: 'A lustrous pearl from the sea.' },
  gold_coin:     { name: 'Gold Coin', icon: '🪙', cat: 'treasure', stack: 999, desc: 'Currency accepted by merchants.' },
  jeweled_goblet:{ name: 'Jeweled Goblet', icon: '🏆', cat: 'treasure', desc: 'An ornate goblet of a forgotten court.' },
  ancient_relic: { name: 'Ancient Relic', icon: '🏺', cat: 'relic', desc: 'An artefact from a lost civilisation.' },
  relic_fragment:{ name: 'Relic Fragment', icon: '🗿', cat: 'relic', desc: 'A carved fragment, part of something greater.' },
  // Tools
  wooden_axe:    { name: 'Wooden Axe', icon: '🪓', tint: '#a07040', cat: 'tool', stack: 1, tool: { type: 'axe', tier: 1, dmg: 5 }, desc: 'Chops trees faster.' },
  stone_axe:     { name: 'Stone Axe', icon: '🪓', tint: '#9a9a9a', cat: 'tool', stack: 1, tool: { type: 'axe', tier: 2, dmg: 7 }, desc: 'A solid stone axe.' },
  iron_axe:      { name: 'Iron Axe', icon: '🪓', tint: '#c8c8d0', cat: 'tool', stack: 1, tool: { type: 'axe', tier: 3, dmg: 10 }, desc: 'Fells trees in a few swings.' },
  crystal_axe:   { name: 'Crystal Axe', icon: '🪓', tint: '#6fe6ff', cat: 'tool', stack: 1, tool: { type: 'axe', tier: 4, dmg: 15 }, desc: 'Cleaves through anything.' },
  wooden_pickaxe:{ name: 'Wooden Pickaxe', icon: '⛏️', tint: '#a07040', cat: 'tool', stack: 1, tool: { type: 'pickaxe', tier: 1, dmg: 4 }, desc: 'Breaks rocks.' },
  stone_pickaxe: { name: 'Stone Pickaxe', icon: '⛏️', tint: '#9a9a9a', cat: 'tool', stack: 1, tool: { type: 'pickaxe', tier: 2, dmg: 6 }, desc: 'Mines iron and gold ore.' },
  iron_pickaxe:  { name: 'Iron Pickaxe', icon: '⛏️', tint: '#c8c8d0', cat: 'tool', stack: 1, tool: { type: 'pickaxe', tier: 3, dmg: 9 }, desc: 'Mines gems, crystals and obsidian.' },
  crystal_pickaxe:{ name: 'Crystal Pickaxe', icon: '⛏️', tint: '#6fe6ff', cat: 'tool', stack: 1, tool: { type: 'pickaxe', tier: 4, dmg: 13 }, desc: 'Mines prismatic crystal spires.' },
  wooden_sword:  { name: 'Wooden Sword', icon: '🗡️', tint: '#a07040', cat: 'weapon', stack: 1, tool: { type: 'sword', tier: 1, dmg: 7 }, desc: 'Better than bare hands.' },
  stone_sword:   { name: 'Stone Sword', icon: '🗡️', tint: '#9a9a9a', cat: 'weapon', stack: 1, tool: { type: 'sword', tier: 2, dmg: 10 }, desc: 'A heavy stone blade.' },
  iron_sword:    { name: 'Iron Sword', icon: '🗡️', tint: '#c8c8d0', cat: 'weapon', stack: 1, tool: { type: 'sword', tier: 3, dmg: 16 }, desc: 'A finely balanced blade.' },
  diamond_pickaxe:{ name: 'Diamond Pickaxe', icon: '⛏️', tint: '#b8fbff', cat: 'tool', stack: 1, tool: { type: 'pickaxe', tier: 5, dmg: 15 }, desc: 'Mines anything, faster than any other pick.' },
  diamond_sword: { name: 'Diamond Blade', icon: '⚔️', tint: '#b8fbff', cat: 'weapon', stack: 1, tool: { type: 'sword', tier: 5, dmg: 32 }, desc: 'The finest blade in the realm.' },
  crystal_sword: { name: 'Crystal Blade', icon: '⚔️', tint: '#6fe6ff', cat: 'weapon', stack: 1, tool: { type: 'sword', tier: 4, dmg: 25 }, desc: 'Sings as it cuts the air.' },
  spark_staff:   { name: 'Spark Staff', icon: '🪄', tint: '#7af5ff', cat: 'weapon', stack: 1, tool: { type: 'staff', tier: 3, dmg: 18 }, desc: 'Hurls bolts of arcane energy (uses stamina).' },
  fishing_rod:   { name: 'Fishing Rod', icon: '🎣', cat: 'tool', stack: 1, tool: { type: 'rod', tier: 1, dmg: 2 }, desc: 'Hold it and press F near deep water to fish.' },
  // Equipment
  leather_armor: { name: 'Leather Armour', icon: '🧥', cat: 'equipment', stack: 1, equip: { slot: 'body', armor: 0.15 }, desc: 'Reduces damage taken by 15%.' },
  iron_armor:    { name: 'Iron Armour', icon: '🛡️', cat: 'equipment', stack: 1, equip: { slot: 'body', armor: 0.35 }, desc: 'Reduces damage taken by 35%.' },
  diamond_armor: { name: 'Diamond Armour', icon: '💠', tint: '#b8fbff', cat: 'equipment', stack: 1, equip: { slot: 'body', armor: 0.65 }, desc: 'Reduces damage taken by 65%.' },
  crystal_armor: { name: 'Crystal Armour', icon: '💠', cat: 'equipment', stack: 1, equip: { slot: 'body', armor: 0.55 }, desc: 'Reduces damage taken by 55%.' },
  explorer_boots:{ name: 'Explorer Boots', icon: '🥾', cat: 'equipment', stack: 1, equip: { slot: 'feet', speed: 0.15 }, desc: '+15% movement speed.' },
  climbing_gloves:{ name: 'Climbing Gloves', icon: '🧤', cat: 'equipment', stack: 1, equip: { slot: 'hands', climb: 0.5 }, desc: 'Climbing costs 50% less stamina.' },
  diving_mask:   { name: 'Diving Mask', icon: '🤿', cat: 'equipment', stack: 1, equip: { slot: 'head', oxygen: 25, swim: 0.4 }, desc: '+25s breath underwater, +40% swim speed.' },
  lantern:       { name: 'Glow Lantern', icon: '🕯️', cat: 'equipment', stack: 1, equip: { slot: 'trinket', light: 1 }, desc: 'Lights your way at night and underground.' },
  discovery_compass: { name: 'Compass of Discovery', icon: '🗺️', cat: 'equipment', stack: 1, equip: { slot: 'trinket', sense: 1, light: 0.4 }, desc: 'Reveals undiscovered landmarks on your compass and minimap.' },
  glider:        { name: 'Sky Glider', icon: '🪁', cat: 'equipment', stack: 1, equip: { slot: 'back', glide: 1 }, desc: 'Press or hold Space in mid-air to glide; C folds it. Updrafts carry you up.' },
  // Building blocks (placed in the Deep)
  torch:         { name: 'Torch', icon: '🔥', cat: 'block', desc: 'Right-click in the Deep to place it and light up the dark.' },
  stone_bricks:  { name: 'Stone Bricks', icon: '🧱', cat: 'block', desc: 'Neat dressed stone for underground halls.' },
  // Consumables
  bandage:       { name: 'Bandage', icon: '🩹', cat: 'consumable', stack: 20, food: 20, desc: 'Restores 20 health.' },
  healing_potion:{ name: 'Healing Potion', icon: '🧪', tint: '#ff4d6a', cat: 'consumable', stack: 10, food: 60, desc: 'Restores 60 health.' },
  stamina_potion:{ name: 'Stamina Tonic', icon: '🧪', tint: '#4de08a', cat: 'consumable', stack: 10, stamina: 100, buff: 'stamina', desc: 'Fully restores stamina and halves drain for 60s.' },
  // Vehicles
  boat:          { name: 'Wooden Boat', icon: '🛶', cat: 'vehicle', stack: 1, vehicle: 'boat', desc: 'Use near water to sail. Press E to disembark.' },
  skiff:         { name: 'Aether Skiff', icon: '🛸', cat: 'vehicle', stack: 1, vehicle: 'skiff', desc: 'A hovering craft that glides over land and sea.' },
  // Legendary artifacts
  sunstone_crown:    { name: 'Sunstone Crown', icon: '👑', cat: 'artifact', stack: 1, legendary: true, desc: 'Crown of the sun-priests, found atop an ancient temple.' },
  tidecaller_conch:  { name: 'Tidecaller Conch', icon: '🐚', tint: '#4fd0ff', cat: 'artifact', stack: 1, legendary: true, desc: 'It still echoes with the voice of the sea.' },
  heart_of_mountain: { name: 'Heart of the Mountain', icon: '💎', tint: '#ff8fe6', cat: 'artifact', stack: 1, legendary: true, desc: 'The crystalline heart of the Crystal Colossus.' },
  verdant_seed:      { name: 'Verdant Seed', icon: '🌰', tint: '#6fe06a', cat: 'artifact', stack: 1, legendary: true, desc: 'A seed from which the first forest grew.' },
  frostbound_lantern:{ name: 'Frostbound Lantern', icon: '🏮', tint: '#9fe8ff', cat: 'artifact', stack: 1, legendary: true, desc: 'An eternal winter flame, guarded by the Frost Wraith.' },
  ember_heart:       { name: 'Ember Heart', icon: '❤️‍🔥', cat: 'artifact', stack: 1, legendary: true, desc: 'The molten core of the Magma Titan.' },
  starfall_compass:  { name: 'Starfall Compass', icon: '🧭', tint: '#fff2a0', cat: 'artifact', stack: 1, legendary: true, desc: 'It points not north, but towards wonder.' },
  barrow_sigil:      { name: 'Barrow Sigil', icon: '💍', tint: '#7ff3ff', cat: 'artifact', stack: 1, legendary: true, desc: 'The signet of the Barrow King.' },
};
for (const id of Object.keys(ITEMS)) { ITEMS[id].id = id; if (!ITEMS[id].stack) ITEMS[id].stack = 99; }

const ARTIFACT_IDS = Object.keys(ITEMS).filter((k) => ITEMS[k].cat === 'artifact');
const EQUIP_SLOTS = [
  ['head', 'Head', '🪖'], ['body', 'Body', '👕'], ['hands', 'Hands', '🧤'],
  ['feet', 'Feet', '👢'], ['back', 'Back', '🎒'], ['trinket', 'Trinket', '📿'],
];

class Inventory {
  constructor(game) {
    this.game = game;
    this.size = 36;
    this.slots = new Array(this.size).fill(null);
    this.equipment = { head: null, body: null, hands: null, feet: null, back: null, trinket: null };
    this.selected = 0;
    this.version = 0;
  }

  changed() { this.version++; if (this.game.ui) this.game.ui.inventoryDirty = true; }

  count(id) {
    let n = 0;
    for (const s of this.slots) if (s && s.id === id) n += s.n;
    for (const k in this.equipment) if (this.equipment[k] === id) n++;
    return n;
  }

  has(costs) {
    for (const [id, n] of costs) if (this.count(id) < n) return false;
    return true;
  }

  add(id, n, opts) {
    const def = ITEMS[id];
    if (!def || n <= 0) return 0;
    let left = n;
    for (const s of this.slots) {
      if (left <= 0) break;
      if (s && s.id === id && s.n < def.stack) {
        const k = Math.min(left, def.stack - s.n);
        s.n += k; left -= k;
      }
    }
    for (let i = 0; i < this.size && left > 0; i++) {
      if (!this.slots[i]) {
        const k = Math.min(left, def.stack);
        this.slots[i] = { id, n: k };
        left -= k;
      }
    }
    const added = n - left;
    if (added > 0) {
      this.changed();
      if (!opts || !opts.silent) this.game.ui.pickup(id, added);
      if (this.game.progression) this.game.progression.onItemGained(id, added, opts && opts.source);
    }
    if (left > 0) this.game.ui.toast('Inventory full!', 'warn');
    return added;
  }

  remove(id, n) {
    if (this.count(id) < n) return false;
    let left = n;
    for (let i = this.size - 1; i >= 0 && left > 0; i--) {
      const s = this.slots[i];
      if (s && s.id === id) {
        const k = Math.min(left, s.n);
        s.n -= k; left -= k;
        if (s.n <= 0) this.slots[i] = null;
      }
    }
    if (left > 0) {
      for (const k in this.equipment) if (left > 0 && this.equipment[k] === id) { this.equipment[k] = null; left--; }
    }
    this.changed();
    return true;
  }

  consume(costs) {
    if (!this.has(costs)) return false;
    for (const [id, n] of costs) this.remove(id, n);
    return true;
  }

  held() {
    const s = this.slots[this.selected];
    return s ? ITEMS[s.id] : null;
  }

  bestTool(type) {
    let best = null;
    for (const s of this.slots) {
      if (!s) continue;
      const t = ITEMS[s.id].tool;
      if (t && t.type === type && (!best || t.tier > best.tier)) best = t;
    }
    return best;
  }

  weapon() {
    const h = this.held();
    if (h && h.tool && (h.tool.type === 'sword' || h.tool.type === 'staff' || h.tool.type === 'axe' || h.tool.type === 'pickaxe')) return h.tool;
    return this.bestTool('sword');
  }

  stat(name) {
    let v = 0;
    for (const k in this.equipment) {
      const id = this.equipment[k];
      if (id && ITEMS[id].equip && ITEMS[id].equip[name]) v += ITEMS[id].equip[name];
    }
    return v;
  }

  armor() { return Math.min(0.75, this.stat('armor')); }

  equipFromSlot(i) {
    const s = this.slots[i];
    if (!s) return false;
    const def = ITEMS[s.id];
    if (!def.equip) return false;
    const slot = def.equip.slot;
    const prev = this.equipment[slot];
    this.equipment[slot] = s.id;
    s.n--;
    if (s.n <= 0) this.slots[i] = null;
    if (prev) this.add(prev, 1, { silent: true });
    this.game.audio.play('equip');
    this.changed();
    return true;
  }

  unequip(slot) {
    const id = this.equipment[slot];
    if (!id) return false;
    if (this.slots.every((s) => s !== null) && !this.slots.some((s) => s && s.id === id && s.n < ITEMS[id].stack)) {
      this.game.ui.toast('No room to unequip.', 'warn');
      return false;
    }
    this.equipment[slot] = null;
    this.add(id, 1, { silent: true });
    this.game.audio.play('equip');
    this.changed();
    return true;
  }

  useSlot(i) {
    const s = this.slots[i];
    if (!s) return false;
    const def = ITEMS[s.id];
    const pl = this.game.player;
    if (def.equip) return this.equipFromSlot(i);
    if (def.vehicle) { this.game.vehicles.deploy(def.vehicle, i); return true; }
    if (def.food || def.stamina) {
      if (def.food && pl.health >= pl.maxHealth && !def.stamina) { this.game.ui.toast('You are already at full health.', 'info'); return false; }
      if (def.food) pl.heal(def.food);
      if (def.stamina) pl.stamina = Math.min(pl.maxStamina, pl.stamina + def.stamina);
      if (def.buff === 'stamina') pl.staminaBuff = 60;
      s.n--;
      if (s.n <= 0) this.slots[i] = null;
      this.game.audio.play(def.cat === 'consumable' ? 'drink' : 'eat');
      this.game.progression.stats.itemsConsumed++;
      this.changed();
      return true;
    }
    if (def.cat === 'artifact') { this.game.ui.toast(`${def.name}: ${def.desc}`, 'legend'); return false; }
    return false;
  }

  swap(a, b) {
    const t = this.slots[a];
    this.slots[a] = this.slots[b];
    this.slots[b] = t;
    if (this.slots[a] && this.slots[b] && this.slots[a].id === this.slots[b].id) {
      const def = ITEMS[this.slots[a].id];
      const k = Math.min(this.slots[a].n, def.stack - this.slots[b].n);
      this.slots[b].n += k; this.slots[a].n -= k;
      if (this.slots[a].n <= 0) this.slots[a] = null;
    }
    this.changed();
  }

  drop(i) {
    const s = this.slots[i];
    if (!s) return;
    this.slots[i] = null;
    this.game.ui.toast(`Discarded ${s.n}× ${ITEMS[s.id].name}`, 'info');
    this.changed();
  }

  serialize() { return { slots: this.slots.map((s) => (s ? [s.id, s.n] : null)), equipment: Object.assign({}, this.equipment), selected: this.selected }; }

  restore(d) {
    if (!d) return;
    this.slots = new Array(this.size).fill(null);
    (d.slots || []).forEach((s, i) => { if (s && ITEMS[s[0]] && i < this.size) this.slots[i] = { id: s[0], n: s[1] }; });
    for (const k in this.equipment) this.equipment[k] = d.equipment && ITEMS[d.equipment[k]] ? d.equipment[k] : null;
    this.selected = d.selected || 0;
    this.changed();
  }
}
