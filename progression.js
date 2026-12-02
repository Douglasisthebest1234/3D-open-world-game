'use strict';
/* =========================================================================
 * progression.js — Discovery journal, statistics, knowledge points, lore,
 * objectives, achievements and the end-game completion check.
 * ========================================================================= */

const LORE = [
  { title: 'The First Dawn', text: 'Before the mountains, before the seas, there was only the Aether — a sky without a world. The first sun-priests sang it into shape, and where their voices fell, the land rose up green.' },
  { title: 'Of the Sun-Priests', text: 'The sun-priests built their temples where the morning light struck first. Upon the highest altar they set the Sunstone Crown, so that the dawn would always know its way home.' },
  { title: 'The Verdant Seed', text: 'From a single seed grew the first forest, and from that forest every other. The eldest tree still guards it, though its bark has grown into the shape of a giant who does not sleep.' },
  { title: 'Song of the Tides', text: 'A queen of the coast once carried a conch that could call the tides. When her ship was lost in a storm, the sea kept it — but the sea, they say, is generous to the patient.' },
  { title: 'The Crystal Heart', text: 'Deep in the crystal caverns, the mountain dreamed itself a heart. Miners who heard it beating left their picks behind and never spoke of what guards it.' },
  { title: 'The Frost Vigil', text: 'At the cold shrines, a spirit keeps the Frostbound Lantern burning so that winter never forgets to end. It does not welcome visitors, but it respects the brave.' },
  { title: 'The Molten Titan', text: 'When the volcano last woke, its fire took a shape and walked. The Titan sleeps in the crater now, cradling an ember that has burned since the world was young.' },
  { title: 'Isles of the Sky', text: 'Not all the land agreed to stay on the ground. Here and there an island drifts among the clouds, held aloft by aether stone. Rising winds will carry the patient traveller up.' },
  { title: 'The Starfall Compass', text: 'A star once fell upon a sky-island and cooled into a compass. Its needle does not point north. It points to wherever wonder is waiting to be found.' },
  { title: 'The Barrow Kings', text: 'The old kings were buried beneath the hills with their gold and their grudges. The last of them still wears his sigil, and still believes the land is his.' },
  { title: 'Circles of Stone', text: 'The standing stones were raised to watch the stars. On clear nights, something from the stars watches back — and descends to test those who linger.' },
  { title: 'The Forgotten City', text: 'Its towers were once taller than the trees. Now only columns remain, and the wind reads the names carved on them aloud to no one.' },
  { title: 'The Fae Glades', text: 'Where the fae dance, the grass glows and the trees grow strange. Leave the glimmerstags in peace and the glade will leave you its dust.' },
  { title: 'Keepers of the Light', text: 'Lighthouse keepers swore an oath: no ship lost to the dark while their flame burns. Many lighthouses still burn, though their keepers are long gone.' },
  { title: 'The Mushroom Deep', text: 'Beneath the giant mushrooms the spores drift like snow. The shroomlings who live there are shy, curious, and very fond of visitors who walk softly.' },
  { title: 'The Last Inscription', text: 'Eight relics shaped this world: crown, seed, conch, heart, lantern, ember, compass and sigil. Gather them, and you will know Aetherwild as its makers knew it.' },
];

const ACHIEVEMENTS = [
  { id: 'first_steps', name: 'First Steps', icon: '👣', desc: 'Travel 100 m.', check: (p) => p.stats.distance >= 100 },
  { id: 'wanderer', name: 'Wanderer', icon: '🥾', desc: 'Travel 5 km.', check: (p) => p.stats.distance >= 5000 },
  { id: 'marathon', name: 'Long Road', icon: '🏃', desc: 'Travel 25 km.', check: (p) => p.stats.distance >= 25000 },
  { id: 'lumberjack', name: 'Lumberjack', icon: '🪓', desc: 'Gather 100 wood.', check: (p) => (p.stats.gathered.wood || 0) >= 100 },
  { id: 'stonecutter', name: 'Stonecutter', icon: '🪨', desc: 'Gather 100 stone.', check: (p) => (p.stats.gathered.stone || 0) >= 100 },
  { id: 'gem_hunter', name: 'Gem Hunter', icon: '💎', desc: 'Collect all four kinds of gemstone.', check: (p) => ['ruby', 'sapphire', 'emerald', 'amethyst'].every((g) => p.everHad.has(g)) },
  { id: 'architect', name: 'Architect', icon: '📐', desc: 'Build 10 structures.', check: (p) => p.stats.structuresBuilt >= 10 },
  { id: 'master_builder', name: 'Master Builder', icon: '🏗️', desc: 'Build 40 structures.', check: (p) => p.stats.structuresBuilt >= 40 },
  { id: 'homestead', name: 'Home Sweet Home', icon: '🏠', desc: 'Build a cottage.', check: (p) => p.flags.built_small_house },
  { id: 'farmer', name: 'Green Thumb', icon: '🌾', desc: 'Harvest 5 crops.', check: (p) => p.stats.cropsHarvested >= 5 },
  { id: 'artisan', name: 'Artisan', icon: '🛠️', desc: 'Craft 25 items.', check: (p) => p.stats.itemsCrafted >= 25 },
  { id: 'scholar', name: 'Scholar', icon: '📜', desc: 'Read 8 lore inscriptions.', check: (p) => p.lore.size >= 8 },
  { id: 'loremaster', name: 'Loremaster', icon: '📚', desc: 'Read every lore inscription.', check: (p) => p.lore.size >= LORE.length },
  { id: 'naturalist', name: 'Naturalist', icon: '🦋', desc: 'Encounter 15 species.', check: (p) => p.journalCreatures() >= 15 },
  { id: 'cartographer', name: 'Cartographer', icon: '🗺️', desc: 'Discover 10 landmarks.', check: (p) => p.landmarks.size >= 10 },
  { id: 'globetrotter', name: 'Globetrotter', icon: '🌍', desc: 'Discover every biome.', check: (p) => p.biomes.size >= BIOME_IDS.length },
  { id: 'treasure_hunter', name: 'Treasure Hunter', icon: '💰', desc: 'Open 10 chests.', check: (p) => p.stats.chestsOpened >= 10 },
  { id: 'spelunker', name: 'Spelunker', icon: '🕳️', desc: 'Venture underground.', check: (p) => p.flags.enteredInterior },
  { id: 'into_the_deep', name: 'Into the Deep', icon: '⛏️', desc: 'Descend a mineshaft into the Deep.', check: (p) => p.flags.enteredDeep },
  { id: 'diamonds', name: 'Diamonds!', icon: '💎', desc: 'Mine a diamond.', check: (p) => p.everHad.has('diamond') },
  { id: 'excavator', name: 'Excavator', icon: '🕳️', desc: 'Mine 250 blocks in the Deep.', check: (p) => (p.stats.blocksMined || 0) >= 250 },
  { id: 'giant_slayer', name: 'Giant Slayer', icon: '⚔️', desc: 'Defeat a guardian.', check: (p) => p.stats.bossesDefeated >= 1 },
  { id: 'legend', name: 'Living Legend', icon: '🏆', desc: 'Defeat all six kinds of guardian.', check: (p) => BOSS_IDS.every((b) => p.bossKinds.has(b)) },
  { id: 'sky_high', name: 'Head in the Clouds', icon: '☁️', desc: 'Reach an altitude of 150 m.', check: (p) => p.stats.maxHeight >= 150 },
  { id: 'deep_diver', name: 'Like a Fish', icon: '🏊', desc: 'Swim 500 m.', check: (p) => p.stats.distanceSwum >= 500 },
  { id: 'storm_chaser', name: 'Storm Chaser', icon: '⛈️', desc: 'Witness a thunderstorm.', check: (p) => p.flags.stormSeen },
  { id: 'stargazer', name: 'Stargazer', icon: '🌌', desc: 'Witness an aurora or a meteor shower.', check: (p) => p.rareWeather.has('aurora') || p.rareWeather.has('meteor_shower') },
  { id: 'angler', name: 'Angler', icon: '🎣', desc: 'Catch 10 fish.', check: (p) => p.stats.fishCaught >= 10 },
  { id: 'technologist', name: 'Technologist', icon: '💡', desc: 'Unlock 8 technologies.', check: (p) => p.game.crafting.unlocked.size >= 8 },
  { id: 'polymath', name: 'Polymath', icon: '🧠', desc: 'Unlock every technology.', check: (p) => p.game.crafting.unlocked.size >= TECH_IDS.length },
  { id: 'survivor', name: 'Survivor', icon: '🌙', desc: 'Survive 3 days.', check: (p) => p.game.day >= 4 },
  { id: 'explorer', name: 'Pathfinder', icon: '🧭', desc: 'Explore 10% of the realm.', check: (p) => p.explorationPct() >= 10 },
  { id: 'collector', name: 'Keeper of Relics', icon: '👑', desc: 'Collect all eight legendary artifacts.', check: (p) => p.artifacts.size >= ARTIFACT_IDS.length },
];

const TUTORIAL = [
  { text: 'Gather 8 wood — stand near a tree and press F', check: (p) => (p.stats.gathered.wood || 0) >= 8, prog: (p) => [p.stats.gathered.wood || 0, 8] },
  { text: 'Gather 5 stone from rocks', check: (p) => (p.stats.gathered.stone || 0) >= 5, prog: (p) => [p.stats.gathered.stone || 0, 5] },
  { text: 'Build a Workbench — press Q to enter build mode', check: (p) => p.flags.built_workbench },
  { text: 'Craft a wooden tool — press I, then open Crafting', check: (p) => p.everHad.has('wooden_axe') || p.everHad.has('wooden_pickaxe') || p.everHad.has('wooden_sword') },
  { text: 'Unlock a technology in the Technology tab', check: (p) => p.game.crafting.unlocked.size > 1 },
  { text: 'Discover a landmark — look for icons on your compass', check: (p) => p.landmarks.size >= 1 },
  { text: 'Build a Campfire and cook a meal', check: (p) => p.everHad.has('cooked_fish') || p.everHad.has('cooked_meat') || p.everHad.has('bread') || p.everHad.has('stew') },
  { text: 'Explore a cave, mine or dungeon', check: (p) => p.flags.enteredInterior },
  { text: 'Defeat a guardian', check: (p) => p.stats.bossesDefeated >= 1 },
  { text: 'Claim your first legendary artifact', check: (p) => p.artifacts.size >= 1 },
];

function freshStats() {
  return {
    playtime: 0, distance: 0, distanceSwum: 0, distanceGlided: 0, distanceSailed: 0, maxHeight: 0,
    gathered: {}, resourcesGathered: 0, structuresBuilt: 0, itemsCrafted: 0, creaturesDefeated: 0,
    bossesDefeated: 0, deaths: 0, chestsOpened: 0, itemsConsumed: 0, fishCaught: 0, cropsHarvested: 0,
    treasuresFound: 0, jumps: 0, tradesMade: 0,
  };
}

class Progression {
  constructor(game) {
    this.game = game;
    this.stats = freshStats();
    this.biomes = new Set();
    this.landmarks = new Map();
    this.landmarkTypes = new Set();
    this.creatures = new Set();
    this.bossKinds = new Set();
    this.lore = new Set();
    this.loreSources = {};
    this.artifacts = new Set();
    this.looted = new Set();
    this.defeated = new Set();
    this.everHad = new Set();
    this.rareWeather = new Set();
    this.flags = {};
    this.kp = 0;
    this.achievements = new Set();
    this.tutorialStep = 0;
    this.completed = false;
    this.exploredRealm = 0;
    this.checkTimer = 1;
    let n = 0;
    const R = CONFIG.REALM_RADIUS;
    for (let z = -R; z <= R; z++) for (let x = -R; x <= R; x++) if (x * x + z * z <= R * R) n++;
    this.realmChunks = n;
  }

  addKP(n, why) {
    this.kp += n;
    if (why) this.game.ui.floatKP(n, why);
  }

  journalCreatures() { let n = 0; for (const c of JOURNAL_CREATURES) if (this.creatures.has(c)) n++; return n; }
  explorationPct() { return Math.min(100, this.exploredRealm / this.realmChunks * 100); }

  journalPct() {
    const total = BIOME_IDS.length + JOURNAL_CREATURES.length + LORE.length;
    const have = this.biomes.size + this.journalCreatures() + this.lore.size;
    return have / total * 100;
  }

  /* ---- discovery hooks ---- */
  discoverLandmark(d) {
    if (this.landmarks.has(d.id)) return;
    const t = LANDMARK_TYPES[d.type];
    this.landmarks.set(d.id, { id: d.id, type: d.type, x: Math.round(d.x), z: Math.round(d.z), y: Math.round(d.y) });
    const newType = !this.landmarkTypes.has(d.type);
    this.landmarkTypes.add(d.type);
    this.addKP(newType ? 3 : 1, 'Landmark');
    this.game.audio.play('discover');
    this.game.ui.banner(newType ? 'New Landmark Discovered' : 'Landmark Discovered', `${t.icon} ${t.name}`, '🧭');
    this.check();
  }

  discoverBiome(id) {
    if (this.biomes.has(id)) return;
    this.biomes.add(id);
    const b = BIOMES[id];
    if (this.biomes.size > 1) {
      this.addKP(1, 'Biome');
      this.game.ui.toast(`New biome discovered: ${b.icon} ${b.name}`, 'discover');
      this.game.audio.play('discover');
    }
    this.check();
  }

  encounter(id) {
    if (this.creatures.has(id) || this.game.state !== 'playing') return;
    const sp = SPECIES[id];
    if (!sp) return;
    this.creatures.add(id);
    if (sp.type === 'boss') return;
    this.addKP(1, 'Creature');
    this.game.ui.toast(`Journal: new creature — ${sp.icon} ${sp.name}`, 'discover');
    this.check();
  }

  readLore(sourceId, desc) {
    let idx = this.loreSources[sourceId];
    let fresh = false;
    if (idx === undefined) {
      idx = -1;
      for (let i = 0; i < LORE.length; i++) if (!this.lore.has(i)) { idx = i; break; }
      if (idx < 0) idx = Math.floor(hash01(hashString(sourceId), 3, 7) * LORE.length) % LORE.length;
      else fresh = true;
      this.loreSources[sourceId] = idx;
      if (fresh) {
        this.lore.add(idx);
        this.addKP(2, 'Lore');
        this.game.audio.play('discover');
      }
    }
    this.game.ui.showLore(LORE[idx], idx, fresh);
    this.check();
  }

  openChest(id, tier, artifact, msg) {
    const g = this.game;
    if (this.looted.has(id)) return;
    this.looted.add(id);
    this.stats.chestsOpened++;
    if (id.startsWith('dig:')) this.stats.treasuresFound++;
    const rng = new RNG(hashString(id) ^ g.seed);
    const loot = rollLoot(tier || 1, rng);
    for (const [item, n] of loot) g.inventory.add(item, n, { source: 'chest' });
    const parts = id.split(':');
    const L = g.landmarks && g.landmarks.loaded.get(parts[1]);
    if (L && L.desc.type === 'floating_island') g.inventory.add('aether_shard', rng.int(2, 3), { source: 'chest' });
    if (artifact) {
      if (!this.artifacts.has(artifact) && !g.inventory.count(artifact)) g.inventory.add(artifact, 1, { source: 'chest' });
      else g.inventory.add('star_fragment', 1, { source: 'chest' });
    }
    g.audio.play('chest');
    g.ui.toast(msg || 'You opened a chest!', 'good');
    this.check();
  }

  claimPedestal(id, artifact) {
    const g = this.game;
    if (this.looted.has(id)) return;
    this.looted.add(id);
    if (!this.artifacts.has(artifact) && !g.inventory.count(artifact)) g.inventory.add(artifact, 1, { source: 'pedestal' });
    else { g.inventory.add('star_fragment', 2); g.inventory.add('gold_coin', 30); g.ui.toast('The relic here was an echo of one you already hold.', 'info'); }
    this.check();
  }

  defeatBoss(key, sp) {
    const g = this.game;
    if (key) this.defeated.add(key);
    this.stats.bossesDefeated++;
    this.bossKinds.add(sp.id);
    this.addKP(5, 'Guardian');
    g.ui.banner('Guardian Defeated', `${sp.icon} ${sp.name}`, '⚔️');
    if (sp.artifact) {
      if (!this.artifacts.has(sp.artifact) && !g.inventory.count(sp.artifact)) g.inventory.add(sp.artifact, 1, { source: 'boss' });
      else g.inventory.add('star_fragment', 2);
    }
    this.check();
  }

  onItemGained(id, n, source) {
    const def = ITEMS[id];
    this.everHad.add(id);
    if (source === 'gather') {
      this.stats.gathered[id] = (this.stats.gathered[id] || 0) + n;
      this.stats.resourcesGathered += n;
    }
    if (def.cat === 'artifact' && !this.artifacts.has(id)) {
      this.artifacts.add(id);
      this.addKP(3, 'Artifact');
      this.game.audio.play('achievement');
      this.game.ui.banner('Legendary Artifact', `${def.icon} ${def.name}`, '✨', `${this.artifacts.size} / ${ARTIFACT_IDS.length} collected`);
    }
    this.checkSoon();
  }

  onCraft(id) { this.checkSoon(); }
  onBuild(type) { this.stats.structuresBuilt++; this.flags['built_' + type] = true; this.check(); }
  onTechUnlocked(id) { this.check(); }
  onRareWeather(ev) {
    if (!this.rareWeather.has(ev) && this.game.state === 'playing') this.game.ui.toast(`A rare sight: ${RARE_EVENTS[ev].icon} ${RARE_EVENTS[ev].name}`, 'discover');
    this.rareWeather.add(ev);
    this.checkSoon();
  }

  onChunkExplored(cx, cz) {
    const R = CONFIG.REALM_RADIUS;
    if (cx * cx + cz * cz <= R * R) this.exploredRealm++;
  }

  /* ---- objectives / achievements ---- */
  objectives() {
    const out = [];
    const t = TUTORIAL[this.tutorialStep];
    if (t) {
      const pr = t.prog ? t.prog(this) : null;
      out.push({ text: t.text, done: false, cur: pr ? Math.min(pr[0], pr[1]) : null, need: pr ? pr[1] : null, main: true });
    }
    out.push({ text: 'Collect the legendary artifacts', cur: this.artifacts.size, need: ARTIFACT_IDS.length, done: this.artifacts.size >= ARTIFACT_IDS.length });
    out.push({ text: 'Discover every kind of landmark', cur: this.landmarkTypes.size, need: LANDMARK_TYPE_IDS.length, done: this.landmarkTypes.size >= LANDMARK_TYPE_IDS.length });
    out.push({ text: 'Complete the journal (biomes, creatures, lore)', cur: Math.floor(this.journalPct()), need: 100, pct: true, done: this.journalPct() >= 100 });
    const avail = this.game.crafting.availableTechCount();
    if (avail > 0) out.push({ text: `${avail} technolog${avail > 1 ? 'ies' : 'y'} ready to unlock (I → Technology)`, hint: true });
    return out;
  }

  checkSoon() { this.checkTimer = Math.min(this.checkTimer, 0.3); }

  update(dt) {
    this.stats.playtime += dt;
    this.checkTimer -= dt;
    if (this.checkTimer <= 0) { this.checkTimer = 2; this.check(); }
  }

  check() {
    const g = this.game;
    if (g.state !== 'playing') return;
    let guard = 0;
    while (TUTORIAL[this.tutorialStep] && TUTORIAL[this.tutorialStep].check(this) && guard++ < 20) {
      this.tutorialStep++;
      this.addKP(1, 'Objective');
      g.ui.toast('Objective complete! +1 Knowledge', 'good');
      g.audio.play('unlock');
    }
    for (const a of ACHIEVEMENTS) {
      if (this.achievements.has(a.id)) continue;
      if (a.check(this)) {
        this.achievements.add(a.id);
        this.addKP(1, 'Achievement');
        g.ui.achievement(a);
        g.audio.play('achievement');
      }
    }
    this.checkCompletion();
  }

  completionState() {
    return {
      journal: this.journalPct() >= 100,
      landmarks: LANDMARK_TYPE_IDS.every((t) => this.landmarkTypes.has(t)),
      artifacts: ARTIFACT_IDS.every((a) => this.artifacts.has(a)),
    };
  }

  checkCompletion() {
    if (this.completed) return;
    const s = this.completionState();
    if (s.journal && s.landmarks && s.artifacts) {
      this.completed = true;
      this.stats.completedAt = this.stats.playtime;
      this.game.ui.showCompletion();
    }
  }

  serialize() {
    return {
      stats: this.stats, biomes: [...this.biomes], landmarks: [...this.landmarks.values()], creatures: [...this.creatures],
      bossKinds: [...this.bossKinds], lore: [...this.lore], loreSources: this.loreSources, artifacts: [...this.artifacts],
      looted: [...this.looted], defeated: [...this.defeated], everHad: [...this.everHad], rareWeather: [...this.rareWeather],
      flags: this.flags, kp: this.kp, achievements: [...this.achievements], tutorialStep: this.tutorialStep,
      completed: this.completed, exploredRealm: this.exploredRealm,
    };
  }

  restore(d) {
    if (!d) return;
    this.stats = Object.assign(freshStats(), d.stats || {});
    this.stats.gathered = Object.assign({}, (d.stats && d.stats.gathered) || {});
    this.biomes = new Set((d.biomes || []).filter((b) => BIOMES[b]));
    this.landmarks = new Map((d.landmarks || []).filter((l) => LANDMARK_TYPES[l.type]).map((l) => [l.id, l]));
    this.landmarkTypes = new Set([...this.landmarks.values()].map((l) => l.type));
    this.creatures = new Set(d.creatures || []);
    this.bossKinds = new Set(d.bossKinds || []);
    this.lore = new Set(d.lore || []);
    this.loreSources = d.loreSources || {};
    this.artifacts = new Set((d.artifacts || []).filter((a) => ITEMS[a]));
    this.looted = new Set(d.looted || []);
    this.defeated = new Set(d.defeated || []);
    this.everHad = new Set(d.everHad || []);
    this.rareWeather = new Set(d.rareWeather || []);
    this.flags = d.flags || {};
    this.kp = d.kp || 0;
    this.achievements = new Set(d.achievements || []);
    this.tutorialStep = d.tutorialStep || 0;
    this.completed = !!d.completed;
    this.exploredRealm = d.exploredRealm || 0;
  }
}
